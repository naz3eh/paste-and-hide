import { describe, expect, it } from "vitest"
import { buildLines, mapSpanToBox } from "../../src/core/lines"
import type { OcrWord } from "../../src/core/types"

function word(text: string, x0: number, x1: number, y0 = 10, y1 = 30): OcrWord {
  return { text, confidence: 95, bbox: { x0, y0, x1, y1 } }
}

describe("buildLines", () => {
  it("joins words with offsets in reading order", () => {
    const [line] = buildLines([[word("two", 40, 70), word("one", 0, 30), word("three", 80, 120)]])
    expect(line.text).toBe("one two three")
    expect(line.words.map((item) => [item.text, item.start, item.end])).toEqual([
      ["one", 0, 3],
      ["two", 4, 7],
      ["three", 8, 13],
    ])
  })
})

describe("mapSpanToBox", () => {
  it("maps a span inside one word proportionally", () => {
    const [line] = buildLines([[word("OTP:482913", 10, 110)]])
    const box = mapSpanToBox(line, 4, 10)
    expect(box.x).toBeCloseTo(10 + 100 * (4 / 10) - 5)
    expect(box.width).toBeCloseTo(60 + 10)
  })

  it("maps a span across three words", () => {
    const [line] = buildLines([[word("one", 0, 30), word("two", 40, 70), word("three", 80, 130)]])
    const box = mapSpanToBox(line, 0, 13)
    expect(box.x).toBe(-5)
    expect(box.width).toBe(140)
  })

  it("maps a span starting mid word", () => {
    const [line] = buildLines([[word("aa1234", 0, 60), word("next", 70, 110)]])
    const box = mapSpanToBox(line, 2, 6)
    expect(box.x).toBeCloseTo(15)
  })

  it("maps a span ending mid word", () => {
    const [line] = buildLines([[word("first", 0, 50), word("12345678", 60, 140)]])
    const box = mapSpanToBox(line, 6, 10)
    expect(box.width).toBeCloseTo(40 + 10)
  })

  it("clamps padding at the canvas edge", () => {
    const [line] = buildLines([[word("123456", 2, 62, 0, 20)]])
    const box = mapSpanToBox(line, 0, 6, { width: 100, height: 40 })
    expect(box.x).toBe(0)
    expect(box.y).toBe(0)
    expect(box.x + box.width).toBeLessThanOrEqual(100)
    expect(box.y + box.height).toBeLessThanOrEqual(40)
  })
})
