import { describe, expect, it } from "vitest"
import { luhn, verhoeff } from "../../src/core/checksums"

describe("checksums", () => {
  it.each(["234567890124", "491200567347"])("accepts Verhoeff value %s", (digits) => {
    expect(verhoeff(digits)).toBe(true)
  })

  it.each(["412345678901", "919876543210", "987654321098"])(
    "rejects Verhoeff value %s",
    (digits) => {
      expect(verhoeff(digits)).toBe(false)
    }
  )

  it.each(["4111111111111111", "5555555555554444", "378282246310005", "4012888888881881"])(
    "accepts Luhn value %s",
    (digits) => {
      expect(luhn(digits)).toBe(true)
    }
  )

  it.each(["4111111111111112", "412345678901"])("rejects Luhn value %s", (digits) => {
    expect(luhn(digits)).toBe(false)
  })

  it("rejects empty and non digit input", () => {
    expect(luhn("")).toBe(false)
    expect(verhoeff("")).toBe(false)
    expect(luhn("4111x111")).toBe(false)
    expect(verhoeff("2345x789")).toBe(false)
  })
})
