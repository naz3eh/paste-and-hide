import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"
import { VitePWA } from "vite-plugin-pwa"

type HeaderEntry = {
  source: string
  headers: Array<{ key: string; value: string }>
}

const vercel = JSON.parse(readFileSync("vercel.json", "utf8")) as {
  headers: HeaderEntry[]
}
const baseEntry = vercel.headers.find((entry) => entry.source === "/(.*)")
if (!baseEntry) throw new Error("Missing base headers in vercel.json")
const previewHeaders = Object.fromEntries(
  baseEntry.headers.map((header) => [header.key, header.value])
)
const csp = previewHeaders["Content-Security-Policy"]
const metaCsp = csp
  .split(";")
  .map((part) => part.trim())
  .filter((part) => part.length > 0 && !part.startsWith("frame-ancestors"))
  .join("; ")

function cspMetaPlugin(): Plugin {
  return {
    name: "pah-csp-meta",
    apply: "build",
    transformIndexHtml(html) {
      return html.replace(
        "<head>",
        `<head>\n    <meta http-equiv="Content-Security-Policy" content="${metaCsp}" />`
      )
    },
  }
}

function previewCacheHeaders(): Plugin {
  const vendor = vercel.headers.find((entry) => entry.source === "/vendor/(.*)")?.headers[0]?.value
  const sw = vercel.headers.find((entry) => entry.source === "/sw.js")?.headers[0]?.value
  return {
    name: "pah-preview-cache-headers",
    configurePreviewServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = request.url?.split("?")[0] ?? ""
        if (vendor && path.startsWith("/vendor/")) response.setHeader("Cache-Control", vendor)
        if (sw && path === "/sw.js") response.setHeader("Cache-Control", sw)
        next()
      })
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    cspMetaPlugin(),
    previewCacheHeaders(),
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      registerType: "autoUpdate",
      injectRegister: false,
      manifest: {
        name: "Paste & Hide",
        short_name: "Paste & Hide",
        description: "Hide sensitive details in a screenshot on your device. Nothing is uploaded.",
        display: "standalone",
        start_url: "/",
        scope: "/",
        background_color: "#09090d",
        theme_color: "#09090d",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "/icons/icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
        share_target: {
          action: "/share-target",
          method: "POST",
          enctype: "multipart/form-data",
          params: { files: [{ name: "screenshot", accept: ["image/*"] }] },
        },
      },
      injectManifest: {
        globPatterns: ["**/*.{js,css,html,svg,png,webmanifest,woff2,wasm,tflite,gz}"],
        globIgnores: [
          "vendor/tesseract-7.0.0/tesseract-core-*.wasm.js",
          "vendor/mediapipe-1.3.0/wasm/**",
        ],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
  preview: {
    headers: previewHeaders,
  },
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
})
