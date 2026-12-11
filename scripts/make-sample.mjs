import { readFile, mkdir } from "node:fs/promises"
import { chromium } from "@playwright/test"
import QRCode from "qrcode"

const fixture = JSON.parse(await readFile("tests/fixtures/sample-values.json", "utf8"))
const qrValues = fixture.sensitive.filter((item) => item.type === "qr").map((item) => item.value)
if (qrValues.length !== 2) throw new Error("sample-values.json must contain two qr values")

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1080, height: 2340 }, deviceScaleFactor: 1 })
await page.goto(new URL("./sample-template.html", import.meta.url).href)
await page.evaluate(async ([one, two]) => {
  document.querySelector("#qr-one").src = one
  document.querySelector("#qr-two").src = two
}, await Promise.all(qrValues.map((value) => QRCode.toDataURL(value, { margin: 1, width: 280 }))))
await page.evaluate(() => document.fonts.ready)
await page.waitForTimeout(200)
await mkdir("public/sample", { recursive: true })
await page.screenshot({ path: "public/sample/upi-sample.png", fullPage: false })
await browser.close()
console.log("Wrote public/sample/upi-sample.png")
