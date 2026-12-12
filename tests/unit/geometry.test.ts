import { describe, expect, it } from "vitest"
import { clampBox, containsPoint, iou, nms, padBox, scaleBox, unionBox } from "../../src/core/geometry"

describe("geometry", () => {
  const a = { x: 10, y: 10, width: 20, height: 10 }
  const b = { x: 20, y: 15, width: 20, height: 10 }

  it("pads and clamps boxes", () => {
    expect(padBox(a, 5)).toEqual({ x: 5, y: 5, width: 30, height: 20 })
    expect(clampBox({ x: -5, y: -5, width: 20, height: 20 }, 10, 10)).toEqual({
      x: 0,
      y: 0,
      width: 10,
      height: 10,
    })
  })

  it("unions boxes", () => {
    expect(unionBox(a, b)).toEqual({ x: 10, y: 10, width: 30, height: 15 })
  })

  it("computes intersection over union", () => {
    expect(iou(a, b)).toBeCloseTo(50 / 350)
    expect(iou(a, { x: 100, y: 100, width: 5, height: 5 })).toBe(0)
  })

  it("runs non maximum suppression by score", () => {
    const kept = nms([
      { box: a, score: 0.4, name: "low" },
      { box: { ...a, x: 11 }, score: 0.9, name: "high" },
      { box: { x: 100, y: 100, width: 10, height: 10 }, score: 0.2, name: "far" },
    ])
    expect(kept.map((item) => item.name)).toEqual(["high", "far"])
  })

  it("scales boxes and tests points", () => {
    expect(scaleBox(a, 2)).toEqual({ x: 20, y: 20, width: 40, height: 20 })
    expect(containsPoint(a, 10, 10)).toBe(true)
    expect(containsPoint(a, 30, 10)).toBe(false)
  })
})
