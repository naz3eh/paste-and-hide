import { useCallback, useEffect, useRef, useState } from "react"
import { ActionBar } from "@/components/ActionBar"
import { Dropzone } from "@/components/Dropzone"
import { FindingsPanel } from "@/components/FindingsPanel"
import { OfflineBadge } from "@/components/OfflineBadge"
import { PeekButton } from "@/components/PeekButton"
import { SiteFooter } from "@/components/SiteFooter"
import { Stage } from "@/components/Stage"
import { StatusBadge } from "@/components/StatusBadge"
import { StyleControl } from "@/components/StyleControl"
import { findingsReducer, initialFindingsState, type FindingsAction, type FindingsState } from "@/core/state"
import type { Box, PiiType, RedactionStyle } from "@/core/types"
import { runPipeline, type EngineName, type EnginePhase, type PipelineResult } from "@/engines/pipeline"
import { clipboardImageWriteSupported, readImageFromClipboard, writePngToClipboard } from "@/lib/clipboard"
import { canvasPixelHash, inspectImageBlob, updatePahDebug } from "@/lib/debug"
import { canvasToPngBlob, decodeImage, renderRedacted, type DecodedImage } from "@/lib/image"
import { loadAssetBlob } from "@/lib/loadAsset"
import { getOfflineDebug, warmUpOffline } from "@/lib/offline"
import { readSharedImage } from "@/lib/shared"

const engineNames: EngineName[] = ["ocr", "qr", "faces"]
const engineIdle: Record<EngineName, EnginePhase | "idle"> = { ocr: "idle", qr: "idle", faces: "idle" }
const progressText: Record<EngineName, string> = {
  ocr: "Reading text",
  qr: "Looking for QR codes",
  faces: "Looking for faces",
}

function editableTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest("input, textarea, select, [contenteditable='true']"))
}

export default function App() {
  const modifier = /Mac|iPhone|iPad/.test(navigator.platform) ? "Cmd+C" : "Ctrl+C"
  const initialClipboardText = `Press Copy image or ${modifier} to put the clean image on your clipboard`
  const [session, setSession] = useState<DecodedImage | null>(null)
  const sessionRef = useRef<DecodedImage | null>(null)
  const [findingsState, setFindingsState] = useState<FindingsState>(initialFindingsState)
  const findingsRef = useRef<FindingsState>(initialFindingsState)
  const [enginePhases, setEnginePhases] = useState(engineIdle)
  const [processing, setProcessing] = useState(false)
  const [clipboardStatus, setClipboardStatus] = useState(initialClipboardText)
  const [notices, setNotices] = useState<string[]>([])
  const [pageError, setPageError] = useState("")
  const [pipelineResult, setPipelineResult] = useState<PipelineResult | null>(null)
  const [peeking, setPeeking] = useState(false)
  const [selectedManualId, setSelectedManualId] = useState<string | undefined>()
  const [isSample, setIsSample] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const clipboardTimerRef = useRef<number | undefined>(undefined)
  const copyRef = useRef<(statusMode: "initial" | "edit") => void>(() => undefined)

  const copyCurrent = useCallback((statusMode: "initial" | "edit") => {
    const activeSession = sessionRef.current
    if (!activeSession) return
    const state = findingsRef.current
    const pngPromise = (async () => {
      const rendered = renderRedacted(activeSession.bitmap, state.findings, state.globalStyle)
      return canvasToPngBlob(rendered)
    })()
    try {
      void writePngToClipboard(pngPromise)
        .then(() => {
          setClipboardStatus(
            statusMode === "initial" ? "Copied clean image to clipboard" : "Clipboard is up to date"
          )
        })
        .catch(() => {
          setClipboardStatus("Clipboard is out of date, press Copy image")
        })
    } catch {
      setClipboardStatus("Clipboard is out of date, press Copy image")
    }
  }, [])

  useEffect(() => {
    copyRef.current = copyCurrent
  }, [copyCurrent])

  const scheduleClipboardRewrite = useCallback(() => {
    if (!clipboardImageWriteSupported()) return
    window.clearTimeout(clipboardTimerRef.current)
    clipboardTimerRef.current = window.setTimeout(() => copyRef.current("edit"), 150)
  }, [])

  const commit = useCallback(
    (action: FindingsAction, rewrite = true) => {
      const next = findingsReducer(findingsRef.current, action)
      findingsRef.current = next
      setFindingsState(next)
      if (rewrite) scheduleClipboardRewrite()
    },
    [scheduleClipboardRewrite]
  )

  const processBlob = useCallback(
    (blob: Blob, sample = false) => {
      if (!clipboardImageWriteSupported()) {
        setClipboardStatus("Clipboard is out of date, press Copy image")
      }
      setPageError("")
      setProcessing(true)
      setIsSample(sample)
      setPipelineResult(null)
      setNotices([])
      setEnginePhases(engineIdle)
      const pngPromise = (async () => {
        const decoded = await decodeImage(blob)
        sessionRef.current?.bitmap.close()
        sessionRef.current = decoded
        setSession(decoded)
        commit({ type: "reset" }, false)
        setNotices(
          decoded.scaledDown ? ["Large image scaled down to 6000 px for speed"] : []
        )
        const result = await runPipeline(
          decoded.canvas,
          (engine, phase) => {
            if (engine !== "all") setEnginePhases((current) => ({ ...current, [engine]: phase }))
          },
          (found) => {
            const current = findingsRef.current
            const next = { ...current, findings: [...current.findings, ...found] }
            findingsRef.current = next
            setFindingsState(next)
          }
        )
        commit({ type: "set-findings", findings: result.findings }, false)
        setPipelineResult(result)
        const engineNotices: string[] = []
        if (result.errors.includes("qr")) engineNotices.push("QR detection is unavailable")
        if (result.errors.includes("faces")) engineNotices.push("Face detection is unavailable")
        if (decoded.scaledDown) engineNotices.push("Large image scaled down to 6000 px for speed")
        setNotices(engineNotices)
        setProcessing(false)
        void warmUpOffline()
        const rendered = renderRedacted(decoded.bitmap, result.findings, findingsRef.current.globalStyle)
        return canvasToPngBlob(rendered)
      })()

      pngPromise.catch((error: unknown) => {
        setProcessing(false)
        setPageError(error instanceof Error ? error.message : "This file is not an image the browser can read.")
      })

      if (clipboardImageWriteSupported()) {
        try {
          void writePngToClipboard(pngPromise)
            .then(() => setClipboardStatus("Copied clean image to clipboard"))
            .catch(() => setClipboardStatus("Clipboard is out of date, press Copy image"))
        } catch {
          setClipboardStatus("Clipboard is out of date, press Copy image")
        }
      }
    },
    [commit]
  )

  useEffect(() => {
    const timer = window.setTimeout(() => void warmUpOffline(), 4000)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    void readSharedImage().then((blob) => {
      if (!blob) return
      processBlob(blob)
    })
  }, [processBlob])

  useEffect(() => {
    const activeSession = sessionRef.current
    const canvas = canvasRef.current
    if (!activeSession || !canvas) return
    const frame = requestAnimationFrame(() => {
      renderRedacted(
        activeSession.bitmap,
        peeking ? [] : findingsState.findings,
        findingsState.globalStyle,
        canvas
      )
      if (import.meta.env.MODE === "e2e") {
        updatePahDebug({ renderedHash: canvasPixelHash(canvas) })
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [findingsState, peeking, session])

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (editableTarget(event.target)) return
      const file = Array.from(event.clipboardData?.files ?? []).find((item) => item.type.startsWith("image/"))
      if (!file) return
      event.preventDefault()
      processBlob(file)
    }
    const onDrop = (event: DragEvent) => {
      event.preventDefault()
      const file = Array.from(event.dataTransfer?.files ?? []).find((item) => item.type.startsWith("image/"))
      if (file) processBlob(file)
    }
    const onDragOver = (event: DragEvent) => event.preventDefault()
    window.addEventListener("paste", onPaste)
    window.addEventListener("drop", onDrop)
    window.addEventListener("dragover", onDragOver)
    return () => {
      window.removeEventListener("paste", onPaste)
      window.removeEventListener("drop", onDrop)
      window.removeEventListener("dragover", onDragOver)
    }
  })

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (editableTarget(event.target)) return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "c") {
        if (!window.getSelection()?.toString() && sessionRef.current) {
          event.preventDefault()
          copyCurrent("edit")
        }
        return
      }
      if (event.key.toLowerCase() === "p" && sessionRef.current) setPeeking(true)
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault()
        commit({ type: "undo-manual" })
        return
      }
      if ((event.key === "Delete" || event.key === "Backspace") && selectedManualId) {
        event.preventDefault()
        commit({ type: "delete-manual", id: selectedManualId })
      }
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "p") setPeeking(false)
    }
    window.addEventListener("keydown", onKeyDown)
    window.addEventListener("keyup", onKeyUp)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("keyup", onKeyUp)
    }
  })

  useEffect(() => {
    if (import.meta.env.MODE !== "e2e") return
    updatePahDebug({
      findings: findingsState.findings,
      timings: pipelineResult?.timings,
      ocrLines: pipelineResult?.ocrLines,
      errors: pipelineResult?.errors,
      offline: getOfflineDebug,
      originalHash: session ? canvasPixelHash(session.canvas) : undefined,
      inspectImage: inspectImageBlob,
    })
  })

  const activeProgress = engineNames.filter(
    (engine) => enginePhases[engine] === "started" || enginePhases[engine] === "idle"
  )
  const showProgress = processing && engineNames.some((engine) => enginePhases[engine] !== "done")

  const startOver = () => {
    window.clearTimeout(clipboardTimerRef.current)
    sessionRef.current?.bitmap.close()
    sessionRef.current = null
    setSession(null)
    findingsRef.current = { ...initialFindingsState, globalStyle: findingsRef.current.globalStyle }
    setFindingsState(findingsRef.current)
    setPipelineResult(null)
    setNotices([])
    setPageError("")
    setProcessing(false)
    setEnginePhases(engineIdle)
    setSelectedManualId(undefined)
    setClipboardStatus(initialClipboardText)
  }

  const downloadPng = async () => {
    const activeSession = sessionRef.current
    if (!activeSession) return
    const rendered = renderRedacted(activeSession.bitmap, findingsRef.current.findings, findingsRef.current.globalStyle)
    const blob = await canvasToPngBlob(rendered)
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    const stamp = new Date()
    const pad = (value: number) => String(value).padStart(2, "0")
    anchor.download = `paste-and-hide-${stamp.getFullYear()}${pad(stamp.getMonth() + 1)}${pad(stamp.getDate())}-${pad(stamp.getHours())}${pad(stamp.getMinutes())}${pad(stamp.getSeconds())}.png`
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const choosePaste = () => {
    void readImageFromClipboard()
      .then((blob) => processBlob(blob))
      .catch((error: unknown) => setPageError(error instanceof Error ? error.message : "No image on the clipboard."))
  }

  const chooseSample = () => {
    void loadAssetBlob("/sample/upi-sample.png")
      .then((blob) => processBlob(blob, true))
      .catch(() => setPageError("The sample could not be loaded."))
  }

  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="text-lg font-semibold tracking-tight">Paste &amp; Hide</div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge />
            <OfflineBadge />
          </div>
        </div>
      </header>

      {session ? (
        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-5">
          {showProgress ? (
            <div className="mb-4 rounded-xl border border-border bg-card/60 p-3" role="status">
              <div className="h-1 overflow-hidden rounded-full bg-muted">
                <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {activeProgress.map((engine) => (
                  <span key={engine}>{progressText[engine]}</span>
                ))}
              </div>
            </div>
          ) : null}

          {!processing && pipelineResult ? (
            <div className="mb-3 text-sm font-medium text-emerald-200" role="status">Done</div>
          ) : null}

          {notices.map((notice) => (
            <div key={notice} className="mb-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-100" role="status">
              {notice}
            </div>
          ))}
          {pageError ? (
            <div className="mb-3 rounded-xl border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-100" role="alert">
              {pageError}
            </div>
          ) : null}

          <div className="flex flex-1 flex-col gap-5 pb-56 lg:flex-row lg:pb-0">
            <section className="min-w-0 flex-1">
              <Stage
                width={session.width}
                height={session.height}
                canvasRef={canvasRef}
                findings={findingsState.findings}
                selectedManualId={selectedManualId}
                onToggle={(id) => commit({ type: "toggle-finding", id })}
                onSelectManual={setSelectedManualId}
                onAddManual={(box: Box) => commit({ type: "add-manual", box })}
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">Detection is best effort. Check the image before you share it.</p>
                {isSample ? <p className="text-xs text-muted-foreground">Synthetic image. Every value in it is fake.</p> : null}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Drag anywhere on the image to hide something else.</p>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <StyleControl
                  value={findingsState.globalStyle}
                  onChange={(style: RedactionStyle) => commit({ type: "set-global-style", style })}
                />
                <PeekButton onPeekChange={setPeeking} />
              </div>
              <p className="mt-3 min-h-5 text-sm text-muted-foreground" role="status" aria-live="polite">
                {clipboardStatus}
              </p>
              <div className="mt-3">
                <ActionBar
                  canUndo={findingsState.manualUndo.length > 0}
                  onCopy={() => copyCurrent("edit")}
                  onDownload={() => void downloadPng()}
                  onStartOver={startOver}
                  onUndo={() => commit({ type: "undo-manual" })}
                />
              </div>
            </section>
            <FindingsPanel
              findings={findingsState.findings}
              onToggleFinding={(id) => commit({ type: "toggle-finding", id })}
              onToggleType={(type: PiiType, enabled) => commit({ type: "toggle-type", piiType: type, enabled })}
              onFindingStyle={(id, style) => commit({ type: "set-finding-style", id, style })}
              onDeleteManual={(id) => commit({ type: "delete-manual", id })}
            />
          </div>
        </main>
      ) : (
        <main className="flex flex-1 flex-col">
          {pageError ? (
            <div className="mx-auto mt-4 w-full max-w-3xl rounded-xl border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-100" role="alert">
              {pageError}
            </div>
          ) : null}
          <Dropzone onFile={(file) => processBlob(file)} onPasteClipboard={choosePaste} onSample={chooseSample} />
        </main>
      )}

      <SiteFooter />
    </div>
  )
}
