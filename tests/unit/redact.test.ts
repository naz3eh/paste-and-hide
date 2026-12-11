import { describe, expect, it } from "vitest"
import { blurRegion, pixelateRegion, solidRegion } from "../../src/core/redact"
import type { ImageDataLike } from "../../src/core/types"

function stripedImage(width = 32, height = 24): ImageDataLike {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4
      const light = (x + y) % 2 === 0
      data[index] = light ? 255 : 0
      data[index + 1] = light ? 255 : 0
      data[index + 2] = light ? 255 : 0
      data[index + 3] = 255
    }
  }
  return { width, height, data }
}

function clone(image: ImageDataLike): ImageDataLike {
  return { width: image.width, height: image.height, data: new Uint8ClampedArray(image.data) }
}

function outsideBoxIdentical(before: ImageDataLike, after: ImageDataLike, box: { x: number; y: number; width: number; height: number }): boolean {
  const x0 = Math.floor(box.x)
  const y0 = Math.floor(box.y)
  const x1 = Math.ceil(box.x + box.width)
  const y1 = Math.ceil(box.y + box.height)
  for (let y = 0; y < before.height; y += 1) {
    for (let x = 0; x < before.width; x += 1) {
      if (x >= x0 && x < x1 && y >= y0 && y < y1) continue
      const index = (y * before.width + x) * 4
      for (let channel = 0; channel < 4; channel += 1) {
        if (before.data[index + channel] !== after.data[index + channel]) return false
      }
    }
  }
  return true
}

function channelRange(image: ImageDataLike, box: { x: number; y: number; width: number; height: number }, channel: number) {
  let min = 255
  let max = 0
  for (let y = Math.floor(box.y); y < Math.ceil(box.y + box.height); y += 1) {
    for (let x = Math.floor(box.x); x < Math.ceil(box.x + box.width); x += 1) {
      const value = image.data[(y * image.width + x) * 4 + channel]
      min = Math.min(min, value)
      max = Math.max(max, value)
    }
  }
  return { min, max }
}

const box = { x: 8, y: 6, width: 16, height: 12 }

describe("redaction", () => {
  it.each([
    ["blur", blurRegion],
    ["pixelate", pixelateRegion],
    ["solid", solidRegion],
  ] as const)("%s changes a high contrast region and leaves outside pixels identical", (_name, apply) => {
    const before = stripedImage()
    const after = clone(before)
    apply(after, box)
    expect(after.data).not.toEqual(before.data)
    expect(outsideBoxIdentical(before, after, box)).toBe(true)
  })

  it("solid bar leaves exactly the fill color", () => {
    const image = stripedImage()
    solidRegion(image, box)
    const index = (10 * image.width + 10) * 4
    expect([...image.data.slice(index, index + 4)]).toEqual([11, 11, 15, 255])
  })

  it.each([
    ["blur", blurRegion],
    ["pixelate", pixelateRegion],
  ] as const)("%s stays inside the source channel range", (_name, apply) => {
    const before = stripedImage()
    const after = clone(before)
    apply(after, box)
    for (let channel = 0; channel < 3; channel += 1) {
      const source = channelRange(before, box, channel)
      const result = channelRange(after, box, channel)
      expect(result.min).toBeGreaterThanOrEqual(source.min)
      expect(result.max).toBeLessThanOrEqual(source.max)
    }
  })

  it("clamps boxes at image edges", () => {
    const image = stripedImage(12, 12)
    expect(() => solidRegion(image, { x: -5, y: -5, width: 30, height: 30 })).not.toThrow()
    expect(() => pixelateRegion(image, { x: -5, y: -5, width: 30, height: 30 })).not.toThrow()
    expect(() => blurRegion(image, { x: -5, y: -5, width: 30, height: 30 })).not.toThrow()
  })
})
