export type Box = {
  x: number
  y: number
  width: number
  height: number
}

export const piiTypes = [
  "phone",
  "email",
  "aadhaar",
  "pan",
  "upi",
  "card",
  "otp",
  "face",
  "qr",
  "manual",
] as const

export type PiiType = (typeof piiTypes)[number]

export type RedactionStyle = "blur" | "pixelate" | "solid"

export type Finding = {
  id: string
  type: PiiType
  box: Box
  enabled: boolean
  source: "auto" | "manual"
  label: string
  checksum?: "valid" | "unverified"
  score?: number
  styleOverride?: RedactionStyle
}

export type OcrWord = {
  text: string
  confidence: number
  bbox: {
    x0: number
    y0: number
    x1: number
    y1: number
  }
}

export type OcrLineWord = OcrWord & {
  start: number
  end: number
}

export type OcrLine = {
  text: string
  words: OcrLineWord[]
  box: Box
}

export type DetectionSpan = {
  type: Exclude<PiiType, "face" | "qr" | "manual">
  start: number
  end: number
  text: string
  checksum?: "valid" | "unverified"
}

export type ImageDataLike = {
  width: number
  height: number
  data: Uint8ClampedArray
}
