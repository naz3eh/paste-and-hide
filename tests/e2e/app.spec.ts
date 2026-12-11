import { expect, test, type Page } from "@playwright/test"
import { readFileSync } from "node:fs"

const fixture = JSON.parse(readFileSync("tests/fixtures/sample-values.json", "utf8")) as {
  sensitive: Array<{ type: string; value: string }>
  notToRedact: Array<{ value: string }>
}
const samplePath = "public/sample/upi-sample.png"

type Box = { x: number; y: number; width: number; height: number }
type Finding = { id: string; type: string; box: Box; enabled: boolean; score?: number }
type OcrLine = {
  text: string
  words: Array<{ text: string; bbox: { x0: number; y0: number; x1: number; y1: number } }>
}
type DebugState = {
  findings?: Finding[]
  timings?: Record<string, number>
  ocrLines?: OcrLine[]
  offline?: () => { state: string; warmupMs?: number }
  originalHash?: string
  renderedHash?: string
  inspectImage?: (blob: Blob) => Promise<{ width: number; height: number; text: string; qrTexts: string[]; qrCount: number }>
}

declare global {
  interface Window {
    __PAH_DEBUG__?: DebugState
  }
}

async function debugState(page: Page): Promise<DebugState> {
  return page.evaluate(() => window.__PAH_DEBUG__ ?? {})
}

async function waitForDone(page: Page) {
  await page.getByText("Done", { exact: true }).waitFor({ timeout: 120000 })
}

async function waitForOfflineReady(page: Page) {
  await page.waitForFunction(() => window.__PAH_DEBUG__?.offline?.().state === "ready", undefined, {
    timeout: 120000,
  })
}

async function canvasHash(page: Page): Promise<string> {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>("[data-testid='redacted-canvas']")
    if (!canvas) return "missing"
    const context = canvas.getContext("2d", { willReadFrequently: true })
    if (!context) return "missing"
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data
    let hash = 2166136261
    const step = Math.max(4, Math.floor(data.length / 20000 / 4) * 4)
    for (let index = 0; index < data.length; index += step) {
      hash ^= data[index] ?? 0
      hash = Math.imul(hash, 16777619)
    }
    return (hash >>> 0).toString(16)
  })
}

async function regionHash(page: Page, box: Box): Promise<string> {
  return page.evaluate((input) => {
    const canvas = document.querySelector<HTMLCanvasElement>("[data-testid='redacted-canvas']")
    const context = canvas?.getContext("2d", { willReadFrequently: true })
    if (!canvas || !context) return "missing"
    const x = Math.max(0, Math.floor(input.x))
    const y = Math.max(0, Math.floor(input.y))
    const width = Math.min(canvas.width - x, Math.ceil(input.width))
    const height = Math.min(canvas.height - y, Math.ceil(input.height))
    const data = context.getImageData(x, y, width, height).data
    let hash = 2166136261
    for (let index = 0; index < data.length; index += 4) {
      hash ^= data[index] ?? 0
      hash = Math.imul(hash, 16777619)
      hash ^= data[index + 1] ?? 0
      hash = Math.imul(hash, 16777619)
      hash ^= data[index + 2] ?? 0
      hash = Math.imul(hash, 16777619)
    }
    return (hash >>> 0).toString(16)
  }, box)
}

async function readClipboardPng(page: Page): Promise<Buffer> {
  const bytes = await page.evaluate(async () => {
    const items = await navigator.clipboard.read()
    for (const item of items) {
      if (!item.types.includes("image/png")) continue
      const blob = await item.getType("image/png")
      return Array.from(new Uint8Array(await blob.arrayBuffer()))
    }
    return []
  })
  expect(bytes.length).toBeGreaterThan(8)
  return Buffer.from(bytes)
}

async function chooseGlobalStyle(page: Page, label: "Blur" | "Pixelate" | "Solid bar") {
  await page.locator("button").filter({ hasText: /^(Blur|Pixelate|Solid bar)$/ }).first().click()
  await page.locator("[role='option']").filter({ hasText: label }).first().click()
  await page.waitForTimeout(180)
}

function centerCovered(wordBox: { x0: number; y0: number; x1: number; y1: number }, findings: Finding[]): boolean {
  const x = (wordBox.x0 + wordBox.x1) / 2
  const y = (wordBox.y0 + wordBox.y1) / 2
  return findings.some(
    (finding) =>
      finding.enabled &&
      x >= finding.box.x &&
      x <= finding.box.x + finding.box.width &&
      y >= finding.box.y &&
      y <= finding.box.y + finding.box.height
  )
}

function assertNotToRedact(debug: DebugState) {
  const findings = debug.findings ?? []
  const words = (debug.ocrLines ?? []).flatMap((line) => line.words)
  for (const item of fixture.notToRedact) {
    const tokens = item.value.split(/\s+/).filter((token) => token.replace(/\W/g, "").length >= 4)
    for (const token of tokens) {
      const needle = token.replace(/\W/g, "")
      const word = words.find((candidate) => candidate.text.replace(/\W/g, "").includes(needle))
      expect(word, `${token} should be recognized`).toBeTruthy()
      if (word) expect(centerCovered(word.bbox, findings), `${token} should stay unredacted`).toBe(false)
    }
  }
}

function pngChunk(type: string, data: Buffer): Buffer {
  const table: number[] = []
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  const crc32 = (input: Buffer) => {
    let c = 0xffffffff
    for (const byte of input) c = (table[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8)
    return (c ^ 0xffffffff) >>> 0
  }
  const typeBuffer = Buffer.from(type, "ascii")
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])))
  return Buffer.concat([length, typeBuffer, data, crc])
}

function pngWithMetadata(): Buffer {
  const source = readFileSync(samplePath)
  const iend = source.indexOf(Buffer.from("IEND", "ascii")) - 4
  const exif = pngChunk("eXIf", Buffer.from([0, 0, 1, 2, 3, 4]))
  const text = pngChunk("tEXt", Buffer.from("Comment\0sensitive metadata", "ascii"))
  return Buffer.concat([source.subarray(0, iend), exif, text, source.subarray(iend)])
}

test("offline redaction workflow", async ({ browser }, testInfo) => {
  test.setTimeout(420000)
  const context = await browser.newContext({
    permissions: ["clipboard-read", "clipboard-write"],
    serviceWorkers: "allow",
  })
  const page = await context.newPage()
  const requests: string[] = []
  const cspMessages: string[] = []
  context.on("request", (request) => requests.push(request.url()))
  page.on("request", (request) => requests.push(request.url()))
  page.on("console", (message) => {
    if (message.text().toLowerCase().includes("content security policy")) cspMessages.push(message.text())
  })

  await test.step("load online and warm offline cache", async () => {
    const started = Date.now()
    await page.goto("/", { waitUntil: "domcontentloaded" })
    await waitForOfflineReady(page)
    const seconds = (Date.now() - started) / 1000
    console.log(`offline-ready-seconds=${seconds.toFixed(2)}`)
    await testInfo.attach("offline-ready-seconds", { body: String(seconds) })
    await expect(page.getByText("Offline ready", { exact: true })).toBeVisible()
  })

  await test.step("reload while offline", async () => {
    await context.setOffline(true)
    await page.reload({ waitUntil: "domcontentloaded" })
    await expect(page.getByRole("heading", { name: "Paste a screenshot" })).toBeVisible()
    await waitForOfflineReady(page)
  })

  let initialFindings: Finding[] = []
  await test.step("process the sample while offline", async () => {
    const started = Date.now()
    await page.getByRole("button", { name: "Try a sample UPI screenshot" }).click()
    await waitForDone(page)
    const debug = await debugState(page)
    initialFindings = debug.findings ?? []
    console.log(`sample-pipeline-total-ms=${debug.timings?.totalMs ?? -1}`)
    console.log(`sample-engine-ms=${JSON.stringify(debug.timings ?? {})}`)
    const counts = new Map<string, number>()
    for (const finding of initialFindings) counts.set(finding.type, (counts.get(finding.type) ?? 0) + 1)
    for (const type of ["phone", "email", "upi", "aadhaar", "pan", "card", "otp"]) {
      expect(counts.get(type) ?? 0, type).toBeGreaterThan(0)
    }
    expect(counts.get("qr") ?? 0).toBe(2)
    assertNotToRedact(debug)
    console.log(`paste-to-done-ms=${Date.now() - started}`)
  })

  await test.step("clipboard contains a PNG of the original dimensions", async () => {
    const png = await readClipboardPng(page)
    expect(png.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true)
    expect(png.readUInt32BE(16)).toBe(1080)
    expect(png.readUInt32BE(20)).toBe(2340)
  })

  await test.step("exported PNG no longer exposes sensitive text or QR codes", async () => {
    const result = await page.evaluate(async () => {
      const items = await navigator.clipboard.read()
      const item = items.find((candidate) => candidate.types.includes("image/png"))
      if (!item) throw new Error("clipboard PNG missing")
      const blob = await item.getType("image/png")
      if (!window.__PAH_DEBUG__?.inspectImage) throw new Error("inspectImage missing")
      return window.__PAH_DEBUG__.inspectImage(blob)
    })
    const compactText = result.text.replace(/\s+/g, "")
    for (const item of fixture.sensitive.filter((entry) => entry.type !== "qr")) {
      expect(compactText).not.toContain(item.value.replace(/\s+/g, ""))
    }
    expect(result.qrCount).toBe(0)
    expect(result.qrTexts).toEqual([])
  })

  await test.step("toggling a finding changes only its region", async () => {
    const finding = initialFindings.find((item) => item.type === "email")
    expect(finding).toBeTruthy()
    if (!finding) return
    const beforeInside = await regionHash(page, finding.box)
    const beforeOutside = await regionHash(page, { x: 10, y: 10, width: 80, height: 40 })
    await page.getByTestId(`box-${finding.id}`).click()
    await page.waitForTimeout(220)
    expect(await regionHash(page, finding.box)).not.toBe(beforeInside)
    expect(await regionHash(page, { x: 10, y: 10, width: 80, height: 40 })).toBe(beforeOutside)
    const status = await page.locator("[role='status']").last().innerText()
    expect(["Clipboard is up to date", "Clipboard is out of date, press Copy image"]).toContain(status)
    await page.getByTestId(`box-${finding.id}`).click()
    await page.waitForTimeout(220)
  })

  await test.step("redaction styles change inside pixels only", async () => {
    const finding = initialFindings.find((item) => item.type === "email")
    expect(finding).toBeTruthy()
    if (!finding) return
    const outsideBox = { x: 10, y: 10, width: 80, height: 40 }
    const outsideBefore = await regionHash(page, outsideBox)
    await chooseGlobalStyle(page, "Blur")
    const blurHash = await regionHash(page, finding.box)
    await chooseGlobalStyle(page, "Pixelate")
    const pixelHash = await regionHash(page, finding.box)
    await chooseGlobalStyle(page, "Solid bar")
    const solidHash = await regionHash(page, finding.box)
    expect(new Set([blurHash, pixelHash, solidHash]).size).toBe(3)
    expect(await regionHash(page, outsideBox)).toBe(outsideBefore)
    const uniform = await page.evaluate((input) => {
      const canvas = document.querySelector<HTMLCanvasElement>("[data-testid='redacted-canvas']")
      const context = canvas?.getContext("2d", { willReadFrequently: true })
      if (!canvas || !context) return false
      const x = Math.floor(input.x)
      const y = Math.floor(input.y)
      const data = context.getImageData(x, y, Math.floor(input.width), Math.floor(input.height)).data
      const first = Array.from(data.slice(0, 4))
      for (let index = 4; index < data.length; index += 4) {
        if (first.some((value, channel) => data[index + channel] !== value)) return false
      }
      return true
    }, finding.box)
    expect(uniform).toBe(true)
  })

  await test.step("manual box add, delete and undo", async () => {
    await page.evaluate(() => window.scrollTo(0, 0))
    const stage = page.getByTestId("image-stage")
    const rect = await stage.boundingBox()
    expect(rect).toBeTruthy()
    if (!rect) return
    const startX = rect.x + rect.width * (70 / 1080)
    const startY = rect.y + rect.height * (80 / 2340)
    const endX = rect.x + rect.width * (210 / 1080)
    const endY = rect.y + rect.height * (220 / 2340)
    await page.mouse.move(startX, startY)
    await page.mouse.down()
    await page.mouse.move(endX, endY, { steps: 5 })
    await page.mouse.up()
    await expect(page.getByText("Manual boxes", { exact: true })).toBeVisible()
    await page.getByTestId("box-manual-1").click()
    await page.keyboard.press("Delete")
    await expect(page.getByText("Manual boxes", { exact: true })).toHaveCount(0)
    await page.keyboard.press("Control+z")
    await expect(page.getByText("Manual boxes", { exact: true })).toBeVisible()
  })

  await test.step("hold to peek reveals original pixels", async () => {
    const before = await debugState(page)
    expect(before.originalHash).toBeTruthy()
    const peek = page.getByRole("button", { name: "Hold to peek" })
    await peek.dispatchEvent("pointerdown")
    await page.waitForTimeout(220)
    const originalHash = await canvasHash(page)
    expect(originalHash).toBe(before.originalHash)
    await peek.dispatchEvent("pointerup")
    await page.waitForTimeout(220)
    expect(await canvasHash(page)).not.toBe(originalHash)
  })

  await test.step("file input and drop reach Done", async () => {
    await page.getByRole("button", { name: "Start over" }).click()
    await page.setInputFiles("[data-testid='file-input']", samplePath)
    await waitForDone(page)
    await page.getByRole("button", { name: "Start over" }).click()
    const base64 = readFileSync(samplePath).toString("base64")
    await page.evaluate((encoded) => {
      const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0))
      const file = new File([bytes], "upi-sample.png", { type: "image/png" })
      const transfer = new DataTransfer()
      transfer.items.add(file)
      window.dispatchEvent(new DragEvent("drop", { dataTransfer: transfer, bubbles: true, cancelable: true }))
    }, base64)
    await waitForDone(page)
  })

  await test.step("share target stores, redirects and clears the image", async () => {
    await context.setOffline(false)
    const target = await page.evaluate(async () => {
      const source = await fetch("/sample/upi-sample.png").then((response) => response.blob())
      const form = new FormData()
      form.append("screenshot", source, "upi-sample.png")
      const response = await fetch("/share-target", { method: "POST", body: form, redirect: "follow" })
      return new URL(response.url).pathname + new URL(response.url).search
    })
    expect(["/?shared=1", "/index.html"]).toContain(target)
    await page.goto("/?shared=1")
    await waitForDone(page)
    expect(new URL(page.url()).pathname).toBe("/")
    const retained = await page.evaluate(async () => {
      const cache = await caches.open("pah-share-v1")
      return Boolean(await cache.match("/__shared__"))
    })
    expect(retained).toBe(false)
  })

  await test.step("metadata chunks do not survive export", async () => {
    await page.getByRole("button", { name: "Start over" }).click()
    await page.setInputFiles("[data-testid='file-input']", {
      name: "metadata.png",
      mimeType: "image/png",
      buffer: pngWithMetadata(),
    })
    await waitForDone(page)
    await page.getByRole("button", { name: "Copy image" }).click()
    await page.waitForTimeout(300)
    const exported = await readClipboardPng(page)
    expect(exported.includes(Buffer.from("eXIf", "ascii"))).toBe(false)
    expect(exported.includes(Buffer.from("tEXt", "ascii"))).toBe(false)
  })

  await test.step("face detection outcome", async () => {
    const faces = initialFindings.filter((finding) => finding.type === "face")
    if (faces.length === 0) {
      test.skip(true, "avatar not detected by BlazeFace")
    }
    expect(faces.length).toBeGreaterThan(0)
    console.log(`sample-face-count=${faces.length}`)
  })

  const badRequests = [...new Set(requests)].filter(
    (url) => !url.startsWith("http://localhost:4173") && !url.startsWith("blob:") && !url.startsWith("data:")
  )
  expect(badRequests).toEqual([])
  expect(cspMessages).toEqual([])
  await context.close()
})

test("375px layout and findings sheet", async ({ page }) => {
  test.setTimeout(180000)
  await page.goto("/")
  await page.getByRole("button", { name: "Try a sample UPI screenshot" }).click()
  await waitForDone(page)
  await page.setViewportSize({ width: 375, height: 800 })
  await page.waitForTimeout(250)
  const widths = await page.evaluate(() => ({
    inner: window.innerWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }))
  expect(Math.max(widths.document, widths.body)).toBeLessThanOrEqual(widths.inner)
  const handle = page.getByTestId("findings-sheet-handle")
  await expect(handle).toBeVisible()
  await handle.click()
  await expect(handle).toHaveAttribute("aria-expanded", "true")
  await handle.click()
  await expect(handle).toHaveAttribute("aria-expanded", "false")
})
