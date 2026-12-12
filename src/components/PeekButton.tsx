import { Eye } from "lucide-react"
import { Button } from "@/components/motion/button"

type PeekButtonProps = {
  onPeekChange: (peeking: boolean) => void
}

export function PeekButton({ onPeekChange }: PeekButtonProps) {
  return (
    <Button
      type="button"
      variant="outline"
      title="Press and hold, or hold the P key"
      onPointerDown={() => onPeekChange(true)}
      onPointerUp={() => onPeekChange(false)}
      onPointerLeave={() => onPeekChange(false)}
      onPointerCancel={() => onPeekChange(false)}
    >
      <Eye className="size-4" aria-hidden="true" />
      Hold to peek
    </Button>
  )
}
