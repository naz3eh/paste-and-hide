export function clipboardImageWriteSupported(): boolean {
  return typeof ClipboardItem !== "undefined" && Boolean(navigator.clipboard?.write)
}

export function writePngToClipboard(blobPromise: Promise<Blob>): Promise<void> {
  if (!clipboardImageWriteSupported()) {
    return Promise.reject(new Error("Clipboard image write unavailable"))
  }
  const item = new ClipboardItem({ "image/png": blobPromise })
  return navigator.clipboard.write([item])
}

export async function readImageFromClipboard(): Promise<Blob> {
  if (!navigator.clipboard?.read) {
    throw new Error("No image on the clipboard.")
  }
  const items = await navigator.clipboard.read()
  for (const item of items) {
    const type = item.types.find((candidate) => candidate.startsWith("image/"))
    if (type) return item.getType(type)
  }
  throw new Error("No image on the clipboard.")
}
