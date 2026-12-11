import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader"
import { clampBox } from "../core/geometry"
import type { Box } from "../core/types"

let modulePrepared = false

function prepareReader(): void {
  if (modulePrepared) return
  prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) =>
        path.endsWith(".wasm") ? "/vendor/zxing-wasm-3.1.9/zxing_reader.wasm" : prefix + path,
    },
    fireImmediately: false,
  })
  modulePrepared = true
}

export type QrCodeDetails = { box: Box; text: string }

export async function findQrCodeDetails(imageData: ImageData): Promise<QrCodeDetails[]> {
  prepareReader()
  const results = await readBarcodes(imageData, {
    formats: ["QRCode"],
    maxNumberOfSymbols: 16,
    tryHarder: true,
  })

  return results.map((result) => {
    const points = [
      result.position.topLeft,
      result.position.topRight,
      result.position.bottomLeft,
      result.position.bottomRight,
    ]
    const minX = Math.min(...points.map((point) => point.x))
    const maxX = Math.max(...points.map((point) => point.x))
    const minY = Math.min(...points.map((point) => point.y))
    const maxY = Math.max(...points.map((point) => point.y))
    const width = maxX - minX
    const height = maxY - minY
    const padding = Math.max(width, height) * 0.06
    const box = clampBox(
      {
        x: minX - padding,
        y: minY - padding,
        width: width + padding * 2,
        height: height + padding * 2,
      },
      imageData.width,
      imageData.height
    )
    return { box, text: result.text }
  })
}

export async function findQrCodes(imageData: ImageData): Promise<Box[]> {
  return (await findQrCodeDetails(imageData)).map((result) => result.box)
}

export async function warmQr(imageData: ImageData): Promise<void> {
  await findQrCodes(imageData).catch(() => undefined)
}
