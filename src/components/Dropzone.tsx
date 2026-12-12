import { ClipboardPaste, FileImage, Sparkles } from "lucide-react"
import { useRef } from "react"
import { Button } from "@/components/motion/button"

type DropzoneProps = {
  onFile: (file: File) => void
  onPasteClipboard: () => void
  onSample: () => void
}

export function Dropzone({ onFile, onPasteClipboard, onSample }: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const touch = navigator.maxTouchPoints > 0
  const modifier = /Mac|iPhone|iPad/.test(navigator.platform) ? "Cmd+V" : "Ctrl+V"

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 items-center justify-center px-4 py-10">
      <div className="flex min-h-[26rem] w-full flex-col items-center justify-center rounded-3xl border-2 border-dashed border-border bg-card/40 p-8 text-center shadow-2xl shadow-black/20">
        <FileImage className="mb-5 size-11 text-primary" aria-hidden="true" />
        <h1 className="text-3xl font-semibold tracking-tight">Paste a screenshot</h1>
        <p className="mt-3 max-w-xl text-balance text-sm leading-6 text-muted-foreground">
          {touch
            ? "Tap Paste from clipboard or choose an image."
            : `Press ${modifier}, drop an image, or choose a file. Sensitive details are hidden on your device.`}
        </p>
        <div className="mt-7 flex w-full max-w-xl flex-col justify-center gap-3 sm:flex-row">
          <Button type="button" variant="primary" onClick={() => inputRef.current?.click()}>
            <FileImage className="size-4" aria-hidden="true" />
            Choose image
          </Button>
          <Button type="button" variant="secondary" onClick={onPasteClipboard}>
            <ClipboardPaste className="size-4" aria-hidden="true" />
            Paste from clipboard
          </Button>
          <Button type="button" variant="outline" onClick={onSample}>
            <Sparkles className="size-4" aria-hidden="true" />
            Try a sample UPI screenshot
          </Button>
        </div>
        <p className="mt-6 text-xs text-muted-foreground">Runs on your device. Nothing is uploaded.</p>
        <input
          ref={inputRef}
          data-testid="file-input"
          className="sr-only"
          type="file"
          aria-label="Choose image"
          accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            if (file) onFile(file)
            event.currentTarget.value = ""
          }}
        />
      </div>
    </section>
  )
}
