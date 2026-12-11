import { createHash } from "node:crypto"
import { copyFile, mkdir, readFile, stat } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

const copies = [
  [
    "node_modules/tesseract.js/dist/worker.min.js",
    "public/vendor/tesseract-7.0.0/worker.min.js",
  ],
  [
    "node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js",
    "public/vendor/tesseract-7.0.0/tesseract-core-relaxedsimd-lstm.wasm.js",
  ],
  [
    "node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
    "public/vendor/tesseract-7.0.0/tesseract-core-simd-lstm.wasm.js",
  ],
  [
    "node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js",
    "public/vendor/tesseract-7.0.0/tesseract-core-lstm.wasm.js",
  ],
  [
    "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
    "public/vendor/tesseract-7.0.0/lang/eng.traineddata.gz",
  ],
  [
    "node_modules/zxing-wasm/dist/reader/zxing_reader.wasm",
    "public/vendor/zxing-wasm-3.1.9/zxing_reader.wasm",
  ],
  [
    "node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js",
    "public/vendor/mediapipe-1.3.0/wasm/vision_wasm_internal.js",
  ],
  [
    "node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm",
    "public/vendor/mediapipe-1.3.0/wasm/vision_wasm_internal.wasm",
  ],
]

const licenseCopies = [
  ["node_modules/tesseract.js/LICENSE.md", "licenses/tesseract.js-LICENSE.md"],
  ["node_modules/tesseract.js-core/LICENSE", "licenses/tesseract.js-core-LICENSE"],
  ["node_modules/zxing-wasm/LICENSE", "licenses/zxing-wasm-LICENSE"],
  ["node_modules/@mediapipe/tasks-vision/LICENSE", "licenses/mediapipe-tasks-vision-LICENSE"],
  ["node_modules/@mediapipe/tasks-vision/NOTICE", "licenses/mediapipe-tasks-vision-NOTICE"],
]

async function copyOne(relativeSource, relativeDestination) {
  const source = path.join(root, relativeSource)
  const destination = path.join(root, relativeDestination)
  try {
    await stat(source)
  } catch {
    throw new Error(`Missing vendor source file: ${relativeSource}. Run npm ci first.`)
  }
  await mkdir(path.dirname(destination), { recursive: true })
  await copyFile(source, destination)
}

for (const [source, destination] of [...copies, ...licenseCopies]) {
  await copyOne(source, destination)
}

const modelPath = path.join(
  root,
  "public/vendor/mediapipe-1.3.0/blaze_face_short_range.tflite"
)
const expectedHash =
  "b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f"
const model = await readFile(modelPath)
const actualHash = createHash("sha256").update(model).digest("hex")
if (actualHash !== expectedHash || model.byteLength !== 229746) {
  throw new Error(
    `BlazeFace model mismatch. Expected SHA-256 ${expectedHash} and 229746 bytes, got ${actualHash} and ${model.byteLength} bytes.`
  )
}

console.log(`Vendored ${copies.length} engine files and verified BlazeFace model.`)
