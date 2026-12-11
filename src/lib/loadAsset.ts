export async function loadAssetBlob(path: string): Promise<Blob> {
  const response = await fetch(path)
  if (!response.ok) throw new Error("Asset unavailable")
  return response.blob()
}
