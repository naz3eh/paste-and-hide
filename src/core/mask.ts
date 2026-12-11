import type { PiiType } from "./types"

export function maskPreview(type: PiiType, text: string): string {
  if (type === "qr") return "QR code"
  if (type === "face") return "Face"
  if (type === "manual") return "Manual box"
  const trimmed = text.trim()
  if (trimmed.length === 0) return "••"
  const visible = trimmed.slice(-2)
  return `${"•".repeat(Math.max(2, trimmed.length - visible.length))}${visible}`
}
