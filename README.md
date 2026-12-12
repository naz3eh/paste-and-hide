# Paste & Hide

Paste a screenshot and hide phone numbers, emails, Aadhaar numbers, PAN numbers, UPI IDs, card numbers, OTPs, faces and QR codes on your device. Nothing is uploaded.

## What it hides

| Type | Rule |
| --- | --- |
| Phone numbers | India and international formats |
| Emails | Standard address text |
| Aadhaar | 12 digits with the Verhoeff check |
| PAN | Five letters, four digits, one letter |
| UPI IDs | handle@provider with no dot after the @ |
| Card numbers | 13 to 19 digits with the Luhn check |
| OTPs | 4 to 8 digits next to words like OTP, code or PIN |
| Faces | BlazeFace, tiled scan |
| QR codes | zxing-wasm, several per image |

Detection is best effort. Check the image before you share it.

## How it works

The image is decoded in the browser. OCR text becomes lines, the detectors run on each line, and matches map back to pixel boxes. QR detection and face detection run on the image at the same time. The canvas is redrawn from the untouched original each time a box, toggle or style changes, and the clean PNG goes to the clipboard or downloads as a new file.

You can switch every finding off or on, hide a whole type, draw manual boxes, undo manual box changes, hold the peek control to inspect the original, and use Blur, Pixelate or Solid bar globally or per finding.

## Privacy

There is no backend, account system, analytics, cookie use or storage API use. A strict Content Security Policy allows same-origin static files and the blob or data URLs the browser needs for workers and images. No request leaves the site with your image. The export is a fresh PNG drawn on a canvas, so metadata from the source file is gone.

You can verify this in your browser's network tab. You can also turn on airplane mode after the first visit and use the sample again.

Clipboard image writes differ by browser and version. Chromium was tested here. Safari, Firefox, iOS and Android clipboard behavior could not be tested in this environment. On a phone, use the Paste from clipboard button because there is no keyboard shortcut and the browser may show its own paste confirmation.

## Offline and phones

The service worker caches the app shell and engine files after one online visit. That visit downloads about 20 MB of engine files, depending on the browser's WebAssembly features. The offline badge only says Offline ready after the cache contents are checked.

Installing the PWA on Android with Chrome can make it appear in the system share sheet through Web Share Target. iOS Safari and iOS home-screen web apps do not support Web Share Target, so use Paste from clipboard or Choose image there.

## What it does not do

This is not a guarantee. It misses things, especially small, blurry or unusual text. Text recognition is English only. It does not find names, addresses, bank account numbers or API keys. Blur and pixelate can in principle be attacked, so use Solid bar for anything that matters. QR detection and face detection can fail on rotated, small or low-contrast images.

## Run locally

```bash
npm ci
npm run dev
```

`npm run vendor` runs automatically before development, builds and tests. It copies the local OCR, QR and face-engine assets into `public/vendor` and verifies the BlazeFace model hash.

Useful checks:

```bash
npm run lint
npm run typecheck
npm run test
npm run test:coverage
npm run build
npm run e2e
```

## Sample image

`public/sample/upi-sample.png` is synthetic. Every value in it is fake. Regenerate it with:

```bash
npm run make-sample
```

The script renders `scripts/sample-template.html` with Playwright and writes the QR codes with the `qrcode` dev dependency. `npm run make-icons` regenerates the PWA icons.

## Related tools

Paste & Hide is one more tool in a space that already has many. Others include:

- [Federico Sella Screenshot Redactor](https://federicosella.com/en/tools/screenshot-redactor/), a browser screenshot redactor
- [SimpleShot](https://getsimpleshot.com/redact-screenshot), a browser screenshot redaction page
- [FreeRedact](https://www.freeredact.com/redact-screenshot), a free redaction page
- [RedactPal](https://redactpal.com/), a screenshot redaction tool
- [Bluro](https://bluro.pro/screenshot-redactor), a browser image redaction tool
- [QuickImage by DeshKit](https://deshkit.com/quickimage/), an image utility with redaction
- [VaultSnip](https://vaultsnip.pages.dev/), a client-side screenshot tool
- [Redaktix](https://redaktix.com/), an image redaction tool
- [ForgePlug Smart Redactor](https://www.forgeplug.com/tools/smart-redactor), a browser redaction utility
- [Redacted](https://redacted.app/auto-redact-image), an automatic image redaction tool
- [Snapframe](https://getsnapframe.com/redact-sensitive-info-screenshot), a sensitive-info screenshot tool
- [clientside.sh Redact](https://clientside.sh/redact), a client-side redaction utility
- [Pixhide](https://pixhide.com/redact-image), an image hiding utility
- [MaskKaro](https://mask.flukytech.com/), focused on Aadhaar, PAN and UPI
- [AIxSAFE UPI screenshot tool](https://aixsafe.com/hide-upi-payment-screenshot/), focused on UPI screenshots
- [MaskAadhaar](https://www.maskaadhaar.com/), focused on Aadhaar masking
- [DocRedact.in](https://docredact.in/mask-aadhaar-online/), focused on document masking
- [ScreenMask](https://getscreenmask.com/), a browser extension
- [jay-m007/Redact](https://github.com/jay-m007/Redact), an open source project
- [kashish-aggarwal21/cleanshot](https://github.com/kashish-aggarwal21/cleanshot), an open source project
- [SYasJ/hushshot](https://github.com/SYasJ/hushshot), an open source project
- [QAInsights/achu](https://github.com/QAInsights/achu), an open source project
- [devabsnt/redact](https://github.com/devabsnt/redact), an open source project

## Built with

[tesseract.js](https://github.com/naptha/tesseract.js), [zxing-wasm](https://github.com/zxing-wasm/zxing-wasm), [MediaPipe Tasks Vision](https://developers.google.com/mediapipe), [vite-plugin-pwa](https://github.com/vite-pwa/vite-plugin-pwa), [Vite](https://vite.dev/), [React](https://react.dev/), [Tailwind CSS](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/) and public components from [beUI](https://beui.dev/).

Apache-2.0. See `LICENSE`, `NOTICE` and `THIRD_PARTY.md`.
