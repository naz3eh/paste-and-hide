import { blurRegion, pixelateRegion, solidRegion } from "../core/redact"
import type { Finding, RedactionStyle } from "../core/types"
import { LIMITS } from "../config"

export type DecodedImage = {
  bitmap: ImageBitmap
  canvas: HTMLCanvasElement
  width: number
  height: number
  scaledDown: boolean
}

const acceptedTypes = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"])

export async function decodeImage(blob: Blob): Promise<DecodedImage> {
  if (blob.size > 40 * 1024 * 1024) {
    throw new Error("This file is not an image the browser can read.")
  }
  if (blob.type && !acceptedTypes.has(blob.type)) {
    throw new Error("This file is not an image the browser can read.")
  }

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" } as ImageBitmapOptions)
  } catch {
    throw new Error("This file is not an image the browser can read.")
  }

  const scale = Math.min(1, LIMITS.maxSidePx / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if (!context) {
    bitmap.close()
    throw new Error("Canvas unavailable")
  }
  context.drawImage(bitmap, 0, 0, width, height)

  let workingBitmap = bitmap
  if (scale < 1) {
    workingBitmap = await createImageBitmap(canvas)
    bitmap.close()
  }

  return {
    bitmap: workingBitmap,
    canvas,
    width,
    height,
    scaledDown: scale < 1,
  }
}

export function fitCanvas(
  source: HTMLCanvasElement | ImageBitmap,
  width: number,
  height: number
): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if (!context) throw new Error("Canvas unavailable")
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

function integerRegion(box: Finding["box"], width: number, height: number) {
  const x0 = Math.max(0, Math.floor(box.x))
  const y0 = Math.max(0, Math.floor(box.y))
  const x1 = Math.min(width, Math.ceil(box.x + box.width))
  const y1 = Math.min(height, Math.ceil(box.y + box.height))
  return { x0, y0, width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0) }
}

export function renderRedacted(
  bitmap: ImageBitmap,
  findings: Finding[],
  globalStyle: RedactionStyle,
  target?: HTMLCanvasElement
): HTMLCanvasElement {
  const canvas = target ?? document.createElement("canvas")
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if (!context) throw new Error("Canvas unavailable")
  context.drawImage(bitmap, 0, 0)

  for (const finding of findings) {
    if (!finding.enabled) continue
    const region = integerRegion(finding.box, bitmap.width, bitmap.height)
    if (region.width === 0 || region.height === 0) continue
    const imageData = context.getImageData(region.x0, region.y0, region.width, region.height)
    const localBox = {
      x: finding.box.x - region.x0,
      y: finding.box.y - region.y0,
      width: finding.box.width,
      height: finding.box.height,
    }
    const style = finding.styleOverride ?? globalStyle
    if (style === "solid") solidRegion(imageData, localBox)
    else if (style === "pixelate") pixelateRegion(imageData, localBox)
    else blurRegion(imageData, localBox)
    context.putImageData(imageData, region.x0, region.y0)
  }

  return canvas
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error("PNG encoding failed"))
    }, "image/png")
  })
}
