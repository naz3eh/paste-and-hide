import { detectInLine } from "../core/detect"
import { buildLines, mapSpanToBox } from "../core/lines"
import { maskPreview } from "../core/mask"
import type { Finding, OcrLine, OcrWord, PiiType } from "../core/types"
import { LIMITS } from "../config"
import { fitCanvas } from "../lib/image"
import { findFaces } from "./faces"
import { recognizeLines } from "./ocr"
import { findQrCodes } from "./qr"

export type EngineName = "ocr" | "qr" | "faces"
export type EnginePhase = "started" | "done" | "error"

export type PipelineTimings = {
  ocrMs: number
  qrMs: number
  facesMs: number
  totalMs: number
}

export type PipelineResult = {
  findings: Finding[]
  timings: PipelineTimings
  errors: EngineName[]
  ocrLines: OcrLine[]
}

function ocrInputFor(canvas: HTMLCanvasElement): { canvas: HTMLCanvasElement; scale: number } {
  const longest = Math.max(canvas.width, canvas.height)
  const shortest = Math.min(canvas.width, canvas.height)
  let scale = Math.min(1, LIMITS.ocrMaxSidePx / longest)
  if (shortest < LIMITS.ocrUpscaleBelowPx) {
    scale = Math.min(2, LIMITS.ocrMaxSidePx / longest)
  }
  return {
    canvas: fitCanvas(canvas, canvas.width * scale, canvas.height * scale),
    scale,
  }
}

function scaleWords(lines: OcrWord[][], scale: number): OcrWord[][] {
  return lines.map((line) =>
    line.map((word) => ({
      ...word,
      bbox: {
        x0: word.bbox.x0 * scale,
        y0: word.bbox.y0 * scale,
        x1: word.bbox.x1 * scale,
        y1: word.bbox.y1 * scale,
      },
    }))
  )
}

function takeIds(findings: Finding[]): Finding[] {
  const counts = new Map<PiiType, number>()
  return findings.map((finding) => {
    const next = (counts.get(finding.type) ?? 0) + 1
    counts.set(finding.type, next)
    return { ...finding, id: `${finding.type}-${next}` }
  })
}

async function detectTextFindings(canvas: HTMLCanvasElement) {
  const ocrInput = ocrInputFor(canvas)
  const recognized = await recognizeLines(ocrInput.canvas)
  const inverseScale = 1 / ocrInput.scale
  const scaled = scaleWords(recognized, inverseScale)
  const lines = buildLines(scaled)
  const findings: Finding[] = []
  let previousLine: string | undefined

  for (const line of lines) {
    const spans = detectInLine(line.text, previousLine)
    for (const span of spans) {
      const rawText = line.text.slice(span.start, span.end)
      findings.push({
        id: "",
        type: span.type,
        box: mapSpanToBox(line, span.start, span.end, {
          width: canvas.width,
          height: canvas.height,
        }),
        enabled: true,
        source: "auto",
        label: maskPreview(span.type, rawText),
        checksum: span.checksum,
      })
    }
    previousLine = line.text
  }

  return { findings: takeIds(findings), lines }
}

export async function runPipeline(
  canvas: HTMLCanvasElement,
  onProgress?: (engine: EngineName | "all", phase: EnginePhase) => void,
  onFindings?: (findings: Finding[]) => void
): Promise<PipelineResult> {
  const started = performance.now()
  const timings: PipelineTimings = { ocrMs: 0, qrMs: 0, facesMs: 0, totalMs: 0 }
  const errors: EngineName[] = []
  const allFindings: Finding[] = []
  let ocrLines: OcrLine[] = []

  const emit = (findings: Finding[]) => {
    allFindings.push(...findings)
    onFindings?.(findings)
  }

  const ocrJob = (async () => {
    const engineStarted = performance.now()
    onProgress?.("ocr", "started")
    try {
      const result = await detectTextFindings(canvas)
      ocrLines = result.lines
      emit(result.findings)
      onProgress?.("ocr", "done")
    } catch {
      errors.push("ocr")
      onProgress?.("ocr", "error")
    } finally {
      timings.ocrMs = performance.now() - engineStarted
    }
  })()

  const qrJob = (async () => {
    const engineStarted = performance.now()
    onProgress?.("qr", "started")
    try {
      const context = canvas.getContext("2d", { willReadFrequently: true })
      if (!context) throw new Error("Canvas unavailable")
      const boxes = await findQrCodes(context.getImageData(0, 0, canvas.width, canvas.height))
      emit(
        takeIds(
          boxes.map((box) => ({
            id: "",
            type: "qr" as const,
            box,
            enabled: true,
            source: "auto" as const,
            label: "QR code",
          }))
        )
      )
      onProgress?.("qr", "done")
    } catch {
      errors.push("qr")
      onProgress?.("qr", "error")
    } finally {
      timings.qrMs = performance.now() - engineStarted
    }
  })()

  const faceJob = (async () => {
    const engineStarted = performance.now()
    onProgress?.("faces", "started")
    try {
      const detections = await findFaces(canvas)
      emit(
        takeIds(
          detections.map((detection) => ({
            id: "",
            type: "face" as const,
            box: detection.box,
            enabled: true,
            source: "auto" as const,
            label: "Face",
            score: detection.score,
          }))
        )
      )
      onProgress?.("faces", "done")
    } catch {
      errors.push("faces")
      onProgress?.("faces", "error")
    } finally {
      timings.facesMs = performance.now() - engineStarted
    }
  })()

  await Promise.all([ocrJob, qrJob, faceJob])
  timings.totalMs = performance.now() - started
  onProgress?.("all", "done")

  return {
    findings: allFindings,
    timings,
    errors,
    ocrLines,
  }
}
