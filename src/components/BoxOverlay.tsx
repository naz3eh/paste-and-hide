import type { Finding, PiiType } from "@/core/types"

const singular: Record<PiiType, string> = {
  phone: "Phone number",
  email: "Email",
  aadhaar: "Aadhaar number",
  pan: "PAN number",
  upi: "UPI ID",
  card: "Card number",
  otp: "OTP",
  face: "Face",
  qr: "QR code",
  manual: "Manual box",
}

type BoxOverlayProps = {
  findings: Finding[]
  imageWidth: number
  imageHeight: number
  selectedManualId?: string
  onToggle: (id: string) => void
  onSelectManual: (id: string) => void
}

export function BoxOverlay({
  findings,
  imageWidth,
  imageHeight,
  selectedManualId,
  onToggle,
  onSelectManual,
}: BoxOverlayProps) {
  return (
    <>
      {findings.map((finding) => {
        const color = finding.enabled
          ? finding.type === "manual"
            ? "#a78bfa"
            : "#818cf8"
          : "#fbbf24"
        const label = singular[finding.type]
        return (
          <button
            key={finding.id}
            data-finding-box={finding.id}
            data-testid={`box-${finding.id}`}
            type="button"
            aria-pressed={finding.enabled}
            aria-label={`${label}, ${finding.enabled ? "hidden. Press to show." : "shown. Press to hide."}`}
            className="absolute z-10 min-h-2 min-w-2 rounded-sm border-2 bg-transparent outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white"
            style={{
              left: `${(finding.box.x / imageWidth) * 100}%`,
              top: `${(finding.box.y / imageHeight) * 100}%`,
              width: `${(finding.box.width / imageWidth) * 100}%`,
              height: `${(finding.box.height / imageHeight) * 100}%`,
              borderColor: color,
              borderStyle: finding.enabled ? "solid" : "dashed",
              boxShadow: selectedManualId === finding.id ? `0 0 0 2px ${color}` : undefined,
            }}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation()
              if (finding.type === "manual") onSelectManual(finding.id)
              onToggle(finding.id)
            }}
          />
        )
      })}
    </>
  )
}
