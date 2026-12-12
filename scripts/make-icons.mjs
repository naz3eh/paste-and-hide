import { mkdir } from "node:fs/promises"
import { chromium } from "@playwright/test"

const eyeOff = `<path d="M9 9l46 46" stroke="#818cf8" stroke-width="5" stroke-linecap="round"/><path d="M13 32c6-9 13-14 19-14 4 0 8 2 12 5M51 32c-6 9-13 14-19 14-4 0-8-2-12-5" fill="none" stroke="#818cf8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="32" r="5" fill="#818cf8"/>`
function pageFor(size, maskable) {
  const inset = maskable ? 10 : 0
  const iconScale = maskable ? 0.8 : 1
  return `<!doctype html><style>body{margin:0;width:${size}px;height:${size}px;background:#09090d;display:grid;place-items:center}svg{width:${size * iconScale}px;height:${size * iconScale}px;transform:translate(${inset}px,${inset}px) scale(1)}</style><svg xmlns="http://www.w3.org/2000/svg" viewBox="${inset} ${inset} ${64 - inset * 2} ${64 - inset * 2}"><rect x="${inset}" y="${inset}" width="${64 - inset * 2}" height="${64 - inset * 2}" rx="15" fill="#09090d"/>${eyeOff}</svg>`
}

await mkdir("public/icons", { recursive: true })
const browser = await chromium.launch()
for (const [file, size, maskable] of [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["icon-maskable-512.png", 512, true],
]) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 })
  await page.setContent(pageFor(size, maskable))
  await page.screenshot({ path: `public/icons/${file}`, omitBackground: false })
  await page.close()
}
await browser.close()
console.log("Wrote public/icons PNG files")
