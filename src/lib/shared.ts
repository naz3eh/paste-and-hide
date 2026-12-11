export async function readSharedImage(): Promise<Blob | null> {
  if (!new URLSearchParams(location.search).has("shared")) return null
  history.replaceState(null, "", "/")
  if (!("caches" in globalThis)) return null
  try {
    const cache = await caches.open("pah-share-v1")
    const response = await cache.match("/__shared__")
    await cache.delete("/__shared__")
    if (!response) return null
    return response.blob()
  } catch {
    return null
  }
}
