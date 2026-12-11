import { useEffect, useState } from "react"
import { AnimatedBadge, type AnimatedBadgeStatus } from "@/components/motion/animated-badge"
import { getOfflineState, subscribeOfflineState, type OfflineState } from "@/lib/offline"

const labels: Record<OfflineState, string> = {
  ready: "Offline ready",
  warming: "Getting ready for offline",
  "not-setup": "Offline: not set up yet",
  "data-saver": "Offline: not set up (data saver on)",
  unavailable: "Offline not available in this browser",
}

const statuses: Record<OfflineState, AnimatedBadgeStatus> = {
  ready: "success",
  warming: "loading",
  "not-setup": "neutral",
  "data-saver": "warning",
  unavailable: "danger",
}

export function OfflineBadge() {
  const [state, setState] = useState(getOfflineState())
  useEffect(() => subscribeOfflineState(setState), [])
  return (
    <AnimatedBadge status={statuses[state]} size="md" role="status">
      {labels[state]}
    </AnimatedBadge>
  )
}
