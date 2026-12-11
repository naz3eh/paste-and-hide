import { clampBox, nms } from "../core/geometry"
import type { Box } from "../core/types"

type FaceDetectorInstance = {
  detect(image: HTMLCanvasElement): {
    detections: Array<{
      boundingBox?: { originX: number; originY: number; width: number; height: number }
      categories: Array<{ score: number }>
    }>
  }
}

type Tile = {
  x: number
  y: number
  size: number
  whole?: boolean
}

let detectorPromise: Promise<FaceDetectorInstance> | undefined

async function getDetector(): Promise<FaceDetectorInstance> {
  detectorPromise ??= (async () => {
    const { FilesetResolver, FaceDetector } = await import("@mediapipe/tasks-vision")
    const fileset = await FilesetResolver.forVisionTasks("/vendor/mediapipe-1.3.0/wasm", false)
    return FaceDetector.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath: "/vendor/mediapipe-1.3.0/blaze_face_short_range.tflite",
        delegate: "CPU",
      },
      runningMode: "IMAGE",
      minDetectionConfidence: 0.5,
    }) as Promise<FaceDetectorInstance>
  })()
  return detectorPromise
}

function positions(length: number, size: number, stride: number): number[] {
  if (length <= size) return [0]
  const last = length - size
  const output: number[] = []
  for (let position = 0; position < last; position += stride) {
    output.push(Math.floor(position))
  }
  if (output[output.length - 1] !== last) output.push(last)
  return output
}

function buildTiles(width: number, height: number): Tile[] {
  const build = (strideScale: number) => {
    const tiles: Tile[] = []
    for (const baseSize of [384, 768]) {
      const size = Math.min(baseSize, width, height)
      if (size < 24) continue
      const stride = Math.max(1, Math.floor((size / 2) * strideScale))
      for (const y of positions(height, size, stride)) {
        for (const x of positions(width, size, stride)) {
          tiles.push({ x, y, size })
        }
      }
    }
    return tiles
  }

  let tiles = build(1)
  // Keep the scan bounded on very large images by widening the stride.
  if (tiles.length > 120) {
    const scale = Math.ceil(tiles.length / 120)
    tiles = build(scale).slice(0, 120)
  }
  return tiles
}

function expandFaceBox(box: Box, width: number, height: number): Box {
  const growX = box.width * 0.2
  const growY = box.height * 0.2
  return clampBox(
    {
      x: box.x - growX,
      y: box.y - growY,
      width: box.width + growX * 2,
      height: box.height + growY * 2,
    },
    width,
    height
  )
}

export async function findFaces(canvas: HTMLCanvasElement): Promise<Array<{ box: Box; score: number }>> {
  const detector = await getDetector()
  const scratch = document.createElement("canvas")
  const context = scratch.getContext("2d", { willReadFrequently: true })
  if (!context) throw new Error("Canvas unavailable")

  const tiles: Tile[] = [
    { x: 0, y: 0, size: Math.max(canvas.width, canvas.height), whole: true },
    ...buildTiles(canvas.width, canvas.height),
  ]
  const detections: Array<{ box: Box; score: number }> = []

  for (const tile of tiles) {
    const width = tile.whole ? canvas.width : Math.min(tile.size, canvas.width - tile.x)
    const height = tile.whole ? canvas.height : Math.min(tile.size, canvas.height - tile.y)
    if (width <= 0 || height <= 0) continue
    scratch.width = width
    scratch.height = height
    context.drawImage(canvas, tile.x, tile.y, width, height, 0, 0, width, height)
    const result = detector.detect(scratch)
    for (const detection of result.detections) {
      const boundingBox = detection.boundingBox
      if (!boundingBox) continue
      const box = {
        x: tile.x + boundingBox.originX,
        y: tile.y + boundingBox.originY,
        width: boundingBox.width,
        height: boundingBox.height,
      }
      if (box.width >= 24) {
        detections.push({ box, score: detection.categories[0]?.score ?? 0 })
      }
    }
    await new Promise((resolve) => setTimeout(resolve))
  }

  return nms(detections, 0.3).map((detection) => ({
    ...detection,
    box: expandFaceBox(detection.box, canvas.width, canvas.height),
  }))
}

export async function warmFaces(canvas: HTMLCanvasElement): Promise<void> {
  const detector = await getDetector()
  detector.detect(canvas)
}
