import { ShieldCheck } from "lucide-react"
import { MorphPopover, MorphPopoverContent, MorphPopoverTrigger } from "@/components/motion/popover-morph"
import { crossOriginResourceCount } from "@/lib/network"

export function StatusBadge() {
  const count = crossOriginResourceCount()
  return (
    <MorphPopover>
      <MorphPopoverTrigger>
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 text-xs font-medium text-emerald-200 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ShieldCheck className="size-4" aria-hidden="true" />
          On-device only, 0 uploads
        </button>
      </MorphPopoverTrigger>
      <MorphPopoverContent align="end" className="w-80 p-4">
        <h2 className="text-sm font-semibold">How you can check this</h2>
        <div className="mt-3 space-y-2 text-xs leading-5 text-muted-foreground">
          <p>This page makes no network requests with your image. A strict Content Security Policy blocks requests to other sites.</p>
          <p>Requests to other sites since you opened this page: {count}</p>
          <p>Turn on airplane mode and paste again. It still works.</p>
          <p>Open your browser's network tab to see for yourself.</p>
        </div>
      </MorphPopoverContent>
    </MorphPopover>
  )
}
