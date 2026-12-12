import type { Box } from "./types"

export function clampBox(box: Box, width: number, height: number): Box {
  const x = Math.min(Math.max(0, box.x), width)
  const y = Math.min(Math.max(0, box.y), height)
  const x1 = Math.min(Math.max(x, box.x + box.width), width)
  const y1 = Math.min(Math.max(y, box.y + box.height), height)
  return {
    x,
    y,
    width: Math.max(0, x1 - x),
    height: Math.max(0, y1 - y),
  }
}

export function padBox(
  box: Box,
  padding: number,
  bounds?: { width: number; height: number }
): Box {
  const padded = {
    x: box.x - padding,
    y: box.y - padding,
    width: box.width + padding * 2,
    height: box.height + padding * 2,
  }
  return bounds ? clampBox(padded, bounds.width, bounds.height) : padded
}

export function unionBox(a: Box, b: Box): Box {
  const x0 = Math.min(a.x, b.x)
  const y0 = Math.min(a.y, b.y)
  const x1 = Math.max(a.x + a.width, b.x + b.width)
  const y1 = Math.max(a.y + a.height, b.y + b.height)
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
}

export function iou(a: Box, b: Box): number {
  const x0 = Math.max(a.x, b.x)
  const y0 = Math.max(a.y, b.y)
  const x1 = Math.min(a.x + a.width, b.x + b.width)
  const y1 = Math.min(a.y + a.height, b.y + b.height)
  const intersection = Math.max(0, x1 - x0) * Math.max(0, y1 - y0)
  const union = a.width * a.height + b.width * b.height - intersection
  return union <= 0 ? 0 : intersection / union
}

export function nms<T extends { box: Box; score?: number }>(
  items: T[],
  threshold = 0.3
): T[] {
  const sorted = [...items].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
  const kept: T[] = []
  for (const item of sorted) {
    if (kept.every((other) => iou(item.box, other.box) <= threshold)) {
      kept.push(item)
    }
  }
  return kept
}

export function scaleBox(box: Box, scale: number): Box {
  return {
    x: box.x * scale,
    y: box.y * scale,
    width: box.width * scale,
    height: box.height * scale,
  }
}

export function containsPoint(box: Box, x: number, y: number): boolean {
  return x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height
}
