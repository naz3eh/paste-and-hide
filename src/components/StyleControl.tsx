import type { RedactionStyle } from "@/core/types"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/motion/select"

type StyleControlProps = {
  value: RedactionStyle
  onChange: (style: RedactionStyle) => void
}

export function StyleControl({ value, onChange }: StyleControlProps) {
  return (
    <label className="flex items-center gap-2 text-xs text-muted-foreground">
      <span>Hide with</span>
      <Select value={value} onValueChange={(next) => onChange(next as RedactionStyle)}>
        <SelectTrigger className="min-w-32">
          <SelectValue placeholder="Blur" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="blur">Blur</SelectItem>
          <SelectItem value="pixelate">Pixelate</SelectItem>
          <SelectItem value="solid">Solid bar</SelectItem>
        </SelectContent>
      </Select>
    </label>
  )
}
