export function crossOriginResourceCount(): number {
  return performance
    .getEntriesByType("resource")
    .filter((entry) => {
      try {
        return new URL(entry.name, location.href).origin !== location.origin
      } catch {
        return false
      }
    }).length
}
