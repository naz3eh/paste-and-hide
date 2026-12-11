import { clampBox, padBox, unionBox } from "./geometry"
import type { Box, OcrLine, OcrWord } from "./types"

function wordBox(word: OcrWord): Box {
  return {
    x: word.bbox.x0,
    y: word.bbox.y0,
    width: word.bbox.x1 - word.bbox.x0,
    height: word.bbox.y1 - word.bbox.y0,
  }
}

export function buildLines(lines: OcrWord[][]): OcrLine[] {
  return lines
    .map((lineWords) => [...lineWords].sort((a, b) => a.bbox.x0 - b.bbox.x0))
    .filter((lineWords) => lineWords.length > 0)
    .map((lineWords) => {
      let offset = 0
      const words = lineWords.map((word) => {
        const start = offset
        const end = start + word.text.length
        offset = end + 1
        return { ...word, start, end }
      })
      const text = words.map((word) => word.text).join(" ")
      const box = words.map(wordBox).reduce((acc, box) => unionBox(acc, box))
      return { text, words, box }
    })
}

export function mapSpanToBox(
  line: OcrLine,
  start: number,
  end: number,
  bounds?: { width: number; height: number }
): Box {
  const pieces: Box[] = []

  for (const word of line.words) {
    const overlapStart = Math.max(start, word.start)
    const overlapEnd = Math.min(end, word.end)
    if (overlapStart >= overlapEnd) continue

    const wordLength = Math.max(1, word.end - word.start)
    const fullWidth = word.bbox.x1 - word.bbox.x0
    const localStart = overlapStart - word.start
    const localEnd = overlapEnd - word.start
    const x0 = word.bbox.x0 + (fullWidth * localStart) / wordLength
    const x1 = word.bbox.x0 + (fullWidth * localEnd) / wordLength
    pieces.push({
      x: x0,
      y: word.bbox.y0,
      width: Math.max(0, x1 - x0),
      height: word.bbox.y1 - word.bbox.y0,
    })
  }

  if (pieces.length === 0) return { x: 0, y: 0, width: 0, height: 0 }
  const union = pieces.reduce((acc, box) => unionBox(acc, box))
  const padding = Math.max(3, Math.round(0.25 * union.height))
  const padded = padBox(union, padding)
  return bounds ? clampBox(padded, bounds.width, bounds.height) : padded
}
