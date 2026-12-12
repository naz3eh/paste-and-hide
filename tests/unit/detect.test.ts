import { describe, expect, it } from "vitest"
import { detectInLine } from "../../src/core/detect"

function typesFor(line: string, previousLine?: string) {
  return detectInLine(line, previousLine).map((finding) => finding.type)
}

describe("detectInLine positive cases", () => {
  it.each([
    ["Call 98765 43210 now", "phone"],
    ["+91 98765 43210", "phone"],
    ["+91-9876543210", "phone"],
    ["09876543210", "phone"],
    ["91 98765 43210", "phone"],
    ["98765 4321O", "phone"],
    ["+44 20 7946 0958", "phone"],
    ["+14155550123", "phone"],
    ["(415) 555-0132", "phone"],
    ["name@gmail.com", "email"],
    ["billing@example.co.in", "email"],
    ["samplemerchant@okaxis", "upi"],
    ["9876543210@ybl", "upi"],
    ["Aadhaar 2345 6789 0124", "aadhaar"],
    ["234567890124", "aadhaar"],
    ["Aadhaar 2345 6789 0125", "aadhaar"],
    ["ABCDE1234F", "pan"],
    ["4111 1111 1111 1111", "card"],
    ["Card 4111-1111-1111-1112", "card"],
    ["378282246310005", "card"],
    ["482913 is your OTP for login", "otp"],
    ["Your verification code: 4829", "otp"],
    ["OTP:482913", "otp"],
    ["PIN 560001", "otp"],
  ])("%s is %s", (line, expected) => {
    expect(typesFor(line)).toContain(expected)
  })

  it("finds only the last two digit groups in a longer run", () => {
    const findings = detectInLine("Paid 500 98765 43210")
    const phone = findings.find((finding) => finding.type === "phone")
    expect(phone?.text).toBe("98765 43210")
  })

  it("marks a context backed Aadhaar checksum failure as unverified", () => {
    const finding = detectInLine("Aadhaar 2345 6789 0125").find((item) => item.type === "aadhaar")
    expect(finding?.checksum).toBe("unverified")
  })

  it("marks a valid Aadhaar checksum as valid", () => {
    const finding = detectInLine("Aadhaar 2345 6789 0124").find((item) => item.type === "aadhaar")
    expect(finding?.checksum).toBe("valid")
  })

  it("marks a context backed card checksum failure as unverified", () => {
    const finding = detectInLine("Card 4111-1111-1111-1112").find((item) => item.type === "card")
    expect(finding?.checksum).toBe("unverified")
  })

  it("covers only the digits in OTP:482913", () => {
    const finding = detectInLine("OTP:482913").find((item) => item.type === "otp")
    expect(finding?.start).toBe(4)
    expect(finding?.end).toBe(10)
  })

  it("uses a keyword on the previous line for a CVV", () => {
    expect(typesFor("123", "CVV")).toContain("otp")
  })
})

describe("detectInLine negative cases", () => {
  it.each([
    "Ref 412345678901",
    "11 Dec 2026, 10:42 AM",
    "Rs 1,250.00",
    "Order 123456",
    "Version 2.33.0",
    "@naz3eh",
    "abcde1234f",
    "4111111111111112",
    "4111 1111 1111 1112",
  ])("does not find sensitive data in %s", (line) => {
    expect(detectInLine(line)).toEqual([])
  })
})

describe("detection overlap and performance", () => {
  it("lets UPI win over phone", () => {
    const findings = detectInLine("9876543210@ybl")
    expect(findings).toHaveLength(1)
    expect(findings[0].type).toBe("upi")
  })

  it("lets card win over overlapping phone and OTP shapes", () => {
    const findings = detectInLine("OTP 4111 1111 1111 1111")
    expect(findings.some((finding) => finding.type === "card")).toBe(true)
    expect(findings.some((finding) => finding.type === "otp")).toBe(false)
  })

  it("handles a run of six groups", () => {
    expect(() => detectInLine("1234 5678 9012 3456 7890 1234")).not.toThrow()
  })

  it("handles a long line quickly", () => {
    const line = `x${"ab".repeat(1000)}`
    const started = performance.now()
    detectInLine(line)
    expect(performance.now() - started).toBeLessThan(50)
  })

  it("does not backtrack on five thousand digits", () => {
    const started = performance.now()
    expect(detectInLine("9".repeat(5000))).toEqual([])
    expect(performance.now() - started).toBeLessThan(50)
  })
})
