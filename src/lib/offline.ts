import { warmFaces } from "../engines/faces"
import { warmOcr } from "../engines/ocr"
import { warmQr } from "../engines/qr"

export type OfflineState =
  | "not-setup"
  | "warming"
  | "ready"
  | "data-saver"
  | "unavailable"

type ConnectionInformation = {
  saveData?: boolean
  effectiveType?: string
}

type Listener = (state: OfflineState) => void

let currentState: OfflineState = "not-setup"
let warmupPromise: Promise<void> | undefined
let lastWarmupMs: number | undefined
const listeners = new Set<Listener>()

export function getOfflineState(): OfflineState {
  return currentState
}

export function getOfflineDebug() {
  return {
    state: currentState,
    warmupMs: lastWarmupMs,
  }
}

export function subscribeOfflineState(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function setOfflineState(state: OfflineState): void {
  currentState = state
  for (const listener of listeners) listener(state)
}

function offlineApisAvailable(): boolean {
  return "serviceWorker" in navigator && "caches" in globalThis
}

export function noteOfflineAvailability(): void {
  if (!offlineApisAvailable()) setOfflineState("unavailable")
  else if (currentState === "unavailable") setOfflineState("not-setup")
}

async function waitForServiceWorkerControl(): Promise<boolean> {
  if (!offlineApisAvailable()) return false
  if (navigator.serviceWorker.controller) return true
  try {
    await navigator.serviceWorker.ready
  } catch {
    return false
  }
  const started = performance.now()
  while (performance.now() - started < 6000) {
    if (navigator.serviceWorker.controller) return true
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  return Boolean(navigator.serviceWorker.controller)
}

function blankCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  canvas.width = 64
  canvas.height = 64
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if (!context) throw new Error("Canvas unavailable")
  context.fillStyle = "#ffffff"
  context.fillRect(0, 0, 64, 64)
  return canvas
}

async function cacheHas(pathOrUrl: string): Promise<boolean> {
  const wanted = new URL(pathOrUrl, location.origin)
  for (const name of await caches.keys()) {
    const cache = await caches.open(name)
    for (const request of await cache.keys()) {
      const cached = new URL(request.url)
      if (cached.origin === wanted.origin && cached.pathname === wanted.pathname) return true
    }
  }
  return false
}

async function vendorCachesReady(): Promise<boolean> {
  const runtimeCache = await caches.open("pah-vendor-v1")
  const runtimeKeys = (await runtimeCache.keys()).map((request) => new URL(request.url).pathname)
  const requiredPrecache = [
    "/vendor/tesseract-7.0.0/worker.min.js",
    "/vendor/tesseract-7.0.0/lang/eng.traineddata.gz",
    "/vendor/zxing-wasm-3.1.9/zxing_reader.wasm",
    "/vendor/mediapipe-1.3.0/blaze_face_short_range.tflite",
  ]

  for (const path of requiredPrecache) {
    if (!(await cacheHas(path))) return false
  }

  const hasTesseractCore = runtimeKeys.some(
    (path) =>
      path.startsWith("/vendor/tesseract-7.0.0/tesseract-core-") &&
      path.endsWith("-lstm.wasm.js")
  )
  const hasMediaPipeRuntime =
    runtimeKeys.includes("/vendor/mediapipe-1.3.0/wasm/vision_wasm_internal.js") &&
    runtimeKeys.includes("/vendor/mediapipe-1.3.0/wasm/vision_wasm_internal.wasm")
  if (!hasTesseractCore || !hasMediaPipeRuntime) return false

  const vendorEntries = performance
    .getEntriesByType("resource")
    .filter((entry) => {
      try {
        const url = new URL(entry.name, location.href)
        return url.origin === location.origin && url.pathname.startsWith("/vendor/")
      } catch {
        return false
      }
    })
  for (const entry of vendorEntries) {
    if (!(await cacheHas(entry.name))) return false
  }

  return true
}

export async function warmUpOffline(): Promise<void> {
  if (!offlineApisAvailable()) {
    setOfflineState("unavailable")
    return
  }

  const connection = (navigator as Navigator & { connection?: ConnectionInformation }).connection
  if (
    connection?.saveData ||
    connection?.effectiveType === "2g" ||
    connection?.effectiveType === "slow-2g"
  ) {
    setOfflineState("data-saver")
    return
  }

  warmupPromise ??= (async () => {
    const started = performance.now()
    setOfflineState("warming")
    try {
      const canvas = blankCanvas()
      const context = canvas.getContext("2d", { willReadFrequently: true })
      if (!context) throw new Error("Canvas unavailable")
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height)
      await Promise.allSettled([warmOcr(canvas), warmQr(imageData), warmFaces(canvas)])
      const controlled = await waitForServiceWorkerControl()
      const ready = controlled && (await vendorCachesReady())
      lastWarmupMs = performance.now() - started
      setOfflineState(ready ? "ready" : "not-setup")
    } catch {
      lastWarmupMs = performance.now() - started
      setOfflineState("unavailable")
    }
  })()

  return warmupPromise
}
