import { describe, expect, it } from "vitest"
import { maskPreview } from "../../src/core/mask"

describe("maskPreview", () => {
  it("keeps at most two original characters", () => {
    const masked = maskPreview("phone", "9876543210")
    expect(masked.endsWith("10")).toBe(true)
    expect(masked).not.toContain("98765432")
    expect([...masked].filter((character) => character !== "•")).toHaveLength(2)
  })

  it("uses safe labels for non textual findings", () => {
    expect(maskPreview("qr", "secret content")).toBe("QR code")
    expect(maskPreview("face", "secret content")).toBe("Face")
    expect(maskPreview("manual", "secret content")).toBe("Manual box")
  })
})
