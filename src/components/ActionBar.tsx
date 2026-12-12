import { Copy, Download, RotateCcw, Undo2 } from "lucide-react"
import { Button } from "@/components/motion/button"

type ActionBarProps = {
  canUndo: boolean
  onCopy: () => void
  onDownload: () => void
  onStartOver: () => void
  onUndo: () => void
}

export function ActionBar({ canUndo, onCopy, onDownload, onStartOver, onUndo }: ActionBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="primary" onClick={onCopy}>
        <Copy className="size-4" aria-hidden="true" />
        Copy image
      </Button>
      <Button type="button" variant="secondary" onClick={onDownload}>
        <Download className="size-4" aria-hidden="true" />
        Download PNG
      </Button>
      <Button type="button" variant="outline" onClick={onStartOver}>
        <RotateCcw className="size-4" aria-hidden="true" />
        Start over
      </Button>
      <Button type="button" variant="ghost" disabled={!canUndo} onClick={onUndo}>
        <Undo2 className="size-4" aria-hidden="true" />
        Undo
      </Button>
    </div>
  )
}
