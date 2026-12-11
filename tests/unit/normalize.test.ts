import { describe, expect, it } from "vitest"
import { normalizeLine } from "../../src/core/normalize"

describe("normalizeLine", () => {
  it("keeps the same string length", () => {
    const input = "Call 98765 4321O or write Il|0 now"
    expect(normalizeLine(input)).toHaveLength(input.length)
  })

  it("normalizes look alikes only in tokens with at least three digits", () => {
    expect(normalizeLine("98765 4321O")).toBe("98765 43210")
    expect(normalizeLine("I2345")).toBe("12345")
    expect(normalizeLine("Rollno")).toBe("Rollno")
    expect(normalizeLine("I2")).toBe("I2")
    expect(normalizeLine("abI12")).toBe("abI12")
    expect(normalizeLine("abI123")).toBe("ab1123")
  })

  it("treats whitespace as the token boundary", () => {
    expect(normalizeLine("O123 I234 |345")).toBe("0123 1234 1345")
  })
})
