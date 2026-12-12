import { useRef, useState, type RefObject } from "react"
import { clampBox } from "@/core/geometry"
import type { Box, Finding } from "@/core/types"
import { LIMITS } from "@/config"
import { BoxOverlay } from "./BoxOverlay"

type StageProps = {
  width: number
  height: number
  canvasRef: RefObject<HTMLCanvasElement | null>
  findings: Finding[]
  selectedManualId?: string
  onToggle: (id: string) => void
  onSelectManual: (id: string) => void
  onAddManual: (box: Box) => void
}

type DragState = {
  pointerId: number
  startX: number
  startY: number
  currentX: number
  currentY: number
}

export function Stage({
  width,
  height,
  canvasRef,
  findings,
  selectedManualId,
  onToggle,
  onSelectManual,
  onAddManual,
}: StageProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<DragState | null>(null)

  const imagePoint = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    return {
      x: ((clientX - rect.left) / rect.width) * width,
      y: ((clientY - rect.top) / rect.height) * height,
    }
  }

  const draftBox = drag
    ? clampBox(
        {
          x: Math.min(drag.startX, drag.currentX),
          y: Math.min(drag.startY, drag.currentY),
          width: Math.abs(drag.currentX - drag.startX),
          height: Math.abs(drag.currentY - drag.startY),
        },
        width,
        height
      )
    : null

  return (
    <div
      ref={containerRef}
      data-testid="image-stage"
      className="relative w-full touch-none overflow-hidden rounded-xl border border-border bg-black/30 shadow-2xl shadow-black/30"
      style={{ aspectRatio: `${width} / ${height}` }}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        const point = imagePoint(event.clientX, event.clientY)
        event.currentTarget.setPointerCapture(event.pointerId)
        setDrag({ pointerId: event.pointerId, startX: point.x, startY: point.y, currentX: point.x, currentY: point.y })
      }}
      onPointerMove={(event) => {
        setDrag((current) => {
          if (!current || current.pointerId !== event.pointerId) return current
          const point = imagePoint(event.clientX, event.clientY)
          return { ...current, currentX: point.x, currentY: point.y }
        })
      }}
      onPointerUp={(event) => {
        if (!drag || drag.pointerId !== event.pointerId) return
        const point = imagePoint(event.clientX, event.clientY)
        const box = clampBox(
          {
            x: Math.min(drag.startX, point.x),
            y: Math.min(drag.startY, point.y),
            width: Math.abs(point.x - drag.startX),
            height: Math.abs(point.y - drag.startY),
          },
          width,
          height
        )
        setDrag(null)
        if (box.width >= LIMITS.minManualBoxPx && box.height >= LIMITS.minManualBoxPx) onAddManual(box)
      }}
      onPointerCancel={() => setDrag(null)}
    >
      <canvas ref={canvasRef} data-testid="redacted-canvas" className="block h-auto w-full" />
      <div className="pointer-events-none absolute inset-0">
        <div className="pointer-events-auto absolute inset-0">
          <BoxOverlay
            findings={findings}
            imageWidth={width}
            imageHeight={height}
            selectedManualId={selectedManualId}
            onToggle={onToggle}
            onSelectManual={onSelectManual}
          />
        </div>
      </div>
      {draftBox ? (
        <div
          className="pointer-events-none absolute z-20 rounded-sm border-2 border-violet-300 bg-violet-400/15"
          style={{
            left: `${(draftBox.x / width) * 100}%`,
            top: `${(draftBox.y / height) * 100}%`,
            width: `${(draftBox.width / width) * 100}%`,
            height: `${(draftBox.height / height) * 100}%`,
          }}
        />
      ) : null}
    </div>
  )
}
