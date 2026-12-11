import js from "@eslint/js"
import globals from "globals"
import reactHooks from "eslint-plugin-react-hooks"
import reactRefresh from "eslint-plugin-react-refresh"
import tseslint from "typescript-eslint"
import { defineConfig, globalIgnores } from "eslint/config"

const networkRestrictions = [
  "error",
  {
    name: "fetch",
    message: "Same-origin asset reads belong in src/lib/loadAsset.ts.",
  },
  {
    name: "XMLHttpRequest",
    message: "Network access is not allowed in application code.",
  },
  {
    name: "WebSocket",
    message: "Network access is not allowed in application code.",
  },
]

export default defineConfig([
  globalIgnores([
    "dist",
    "dist-e2e",
    "coverage",
    "public/vendor",
    "playwright-report",
    "test-results",
  ]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
  {
    files: [
      "vite.config.ts",
      "vitest.config.ts",
      "playwright.config.ts",
      "tests/e2e/**/*.ts",
    ],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
  },
  {
    files: ["src/components/motion/**/*.{ts,tsx}", "src/lib/hooks/**/*.ts", "src/lib/sound.tsx"],
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/refs": "off",
      "react-hooks/immutability": "off",
      "react-hooks/exhaustive-deps": "off",
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/lib/loadAsset.ts"],
    rules: {
      "no-restricted-globals": networkRestrictions,
      "no-restricted-syntax": [
        "error",
        {
          selector: "CallExpression[callee.object.name='navigator'][callee.property.name='sendBeacon']",
          message: "Network access is not allowed in application code.",
        },
      ],
    },
  },
  {
    files: ["src/core/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            "tesseract.js",
            "zxing-wasm",
            "@mediapipe/tasks-vision",
            "react",
          ],
        },
      ],
    },
  },
])
