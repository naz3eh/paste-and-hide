import type { OcrLine } from "../core/types"
import { buildLines } from "../core/lines"
import { recognizeLines } from "../engines/ocr"
import { findQrCodeDetails } from "../engines/qr"
import { decodeImage } from "./image"

declare global {
  interface Window {
    __PAH_DEBUG__?: Record<string, unknown>
  }
}

export function updatePahDebug(patch: Record<string, unknown>): void {
  if (import.meta.env.MODE !== "e2e") return
  window.__PAH_DEBUG__ = {
    ...(window.__PAH_DEBUG__ ?? {}),
    ...patch,
  }
}

export function canvasPixelHash(canvas: HTMLCanvasElement): string {
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if (!context) return "no-context"
  const data = context.getImageData(0, 0, canvas.width, canvas.height).data
  let hash = 2166136261
  const step = Math.max(4, Math.floor(data.length / 20000 / 4) * 4)
  for (let index = 0; index < data.length; index += step) {
    hash ^= data[index] ?? 0
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16)
}

export async function inspectImageBlob(blob: Blob): Promise<{
  width: number
  height: number
  text: string
  qrTexts: string[]
  qrCount: number
}> {
  const decoded = await decodeImage(blob)
  try {
    const context = decoded.canvas.getContext("2d", { willReadFrequently: true })
    if (!context) throw new Error("Canvas unavailable")
    const lines: OcrLine[] = buildLines(await recognizeLines(decoded.canvas))
    const imageData = context.getImageData(0, 0, decoded.width, decoded.height)
    const qrCodes = await findQrCodeDetails(imageData)
    return {
      width: decoded.width,
      height: decoded.height,
      text: lines.map((line) => line.text).join("\n"),
      qrTexts: qrCodes.map((code) => code.text),
      qrCount: qrCodes.length,
    }
  } finally {
    decoded.bitmap.close()
  }
}
