import type { OcrWord } from "../core/types"

let workerPromise: Promise<Tesseract.Worker> | undefined

async function getWorker(): Promise<Tesseract.Worker> {
  workerPromise ??= (async () => {
    const { createWorker, OEM, PSM } = await import("tesseract.js")
    const worker = await createWorker("eng", OEM.LSTM_ONLY, {
      workerPath: "/vendor/tesseract-7.0.0/worker.min.js",
      corePath: "/vendor/tesseract-7.0.0",
      langPath: "/vendor/tesseract-7.0.0/lang",
      workerBlobURL: false,
      cacheMethod: "none",
      gzip: true,
    })
    if (!worker) throw new Error("OCR worker unavailable")
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT })
    return worker
  })()
  return workerPromise
}

export async function recognizeLines(canvas: HTMLCanvasElement): Promise<OcrWord[][]> {
  const worker = await getWorker()
  const result = await worker.recognize(canvas, {}, { blocks: true })
  const lines: OcrWord[][] = []

  for (const block of result.data.blocks ?? []) {
    for (const paragraph of block.paragraphs ?? []) {
      for (const line of paragraph.lines ?? []) {
        const words = (line.words ?? [])
          .map((word) => ({
            text: word.text.trim(),
            confidence: word.confidence,
            bbox: {
              x0: word.bbox.x0,
              y0: word.bbox.y0,
              x1: word.bbox.x1,
              y1: word.bbox.y1,
            },
          }))
          .filter((word) => word.text.length > 0)
        if (words.length > 0) lines.push(words)
      }
    }
  }

  return lines
}

export async function warmOcr(canvas: HTMLCanvasElement): Promise<void> {
  await recognizeLines(canvas).catch(() => undefined)
}
