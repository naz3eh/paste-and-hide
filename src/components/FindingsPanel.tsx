import { useState } from "react"
import { ChevronUp, Trash2 } from "lucide-react"
import type { Finding, PiiType, RedactionStyle } from "@/core/types"
import { piiTypes } from "@/core/types"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/motion/select"
import { Switch } from "@/components/motion/switch"

const groupNames: Record<PiiType, string> = {
  phone: "Phone numbers",
  email: "Emails",
  aadhaar: "Aadhaar numbers",
  pan: "PAN numbers",
  upi: "UPI IDs",
  card: "Card numbers",
  otp: "OTPs",
  face: "Faces",
  qr: "QR codes",
  manual: "Manual boxes",
}

type FindingsPanelProps = {
  findings: Finding[]
  onToggleFinding: (id: string) => void
  onToggleType: (type: PiiType, enabled: boolean) => void
  onFindingStyle: (id: string, style?: RedactionStyle) => void
  onDeleteManual: (id: string) => void
}

function FindingRow({
  finding,
  onToggleFinding,
  onFindingStyle,
  onDeleteManual,
}: {
  finding: Finding
} & Pick<FindingsPanelProps, "onToggleFinding" | "onFindingStyle" | "onDeleteManual">) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-background/60 p-2">
      <Switch
        checked={finding.enabled}
        onCheckedChange={() => onToggleFinding(finding.id)}
        ariaLabel={`${finding.label} visibility`}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-mono text-xs text-foreground">{finding.label}</span>
          {finding.checksum === "unverified" ? (
            <span
              className="rounded-full bg-amber-400/10 px-1.5 py-0.5 text-[10px] text-amber-200"
              title="The check digit did not match. Hidden anyway."
            >
              unverified
            </span>
          ) : null}
        </div>
      </div>
      <div className="w-24 shrink-0">
        <Select
          value={finding.styleOverride ?? "default"}
          onValueChange={(value) =>
            onFindingStyle(finding.id, value === "default" ? undefined : (value as RedactionStyle))
          }
        >
          <SelectTrigger className="h-8 min-h-8 text-[11px]">
            <SelectValue placeholder="Default" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="default">Default</SelectItem>
            <SelectItem value="blur">Blur</SelectItem>
            <SelectItem value="pixelate">Pixelate</SelectItem>
            <SelectItem value="solid">Solid bar</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {finding.type === "manual" ? (
        <button
          type="button"
          aria-label="Remove manual box"
          className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          onClick={() => onDeleteManual(finding.id)}
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  )
}

export function FindingsPanel({
  findings,
  onToggleFinding,
  onToggleType,
  onFindingStyle,
  onDeleteManual,
}: FindingsPanelProps) {
  const [expanded, setExpanded] = useState(false)
  const groups = piiTypes
    .map((type) => ({ type, items: findings.filter((finding) => finding.type === type) }))
    .filter((group) => group.items.length > 0)

  return (
    <aside className="fixed bottom-0 left-0 right-0 z-40 w-full overflow-hidden rounded-t-2xl border border-border bg-card/95 shadow-2xl shadow-black/40 lg:static lg:z-auto lg:max-h-[calc(100vh-9rem)] lg:w-96 lg:overflow-y-auto lg:rounded-2xl lg:shadow-none">
      <button
        type="button"
        data-testid="findings-sheet-handle"
        aria-expanded={expanded}
        className="flex min-h-11 w-full items-center justify-center gap-2 border-b border-border text-xs text-muted-foreground lg:hidden"
        onClick={() => setExpanded((value) => !value)}
      >
        <ChevronUp className={expanded ? "size-4 rotate-180" : "size-4"} aria-hidden="true" />
        Findings
      </button>
      <div className={`${expanded ? "max-h-[75vh]" : "max-h-40"} overflow-y-auto p-4 transition-[max-height] lg:max-h-none lg:overflow-visible`}>
        <h2 className="text-lg font-semibold">Found {findings.length}</h2>
        {findings.length === 0 ? (
          <p className="mt-4 text-sm leading-6 text-muted-foreground">Nothing sensitive found. Look again before you share.</p>
        ) : (
          <div className="mt-4 space-y-5">
            {groups.map((group) => {
              const allEnabled = group.items.every((finding) => finding.enabled)
              return (
                <section key={group.type}>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <h3 className="text-sm font-medium">{groupNames[group.type]}</h3>
                    <Switch
                      checked={allEnabled}
                      onCheckedChange={(checked) => onToggleType(group.type, checked)}
                      label="Hide all"
                    />
                  </div>
                  <div className="space-y-2">
                    {group.items.map((finding) => (
                      <FindingRow
                        key={finding.id}
                        finding={finding}
                        onToggleFinding={onToggleFinding}
                        onFindingStyle={onFindingStyle}
                        onDeleteManual={onDeleteManual}
                      />
                    ))}
                  </div>
                </section>
              )
            })}
          </div>
        )}
      </div>
    </aside>
  )
}
