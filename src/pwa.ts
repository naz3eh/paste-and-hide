import { registerSW } from "virtual:pwa-register"
import { noteOfflineAvailability } from "./lib/offline"

export function registerAppServiceWorker(): void {
  noteOfflineAvailability()
  registerSW({ immediate: true })
}
