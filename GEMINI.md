# GEMINI.md — Hybrid OCR Web App Rules

Nuxt 3 Image-to-Text (OCR) web app supporting both **printed text** (client-side Tesseract.js) and **handwritten ruled-notebook Bible notes** (preprocessing + Vision LLM JSON extraction + domain validation).

## Stack & Hard Constraints
- **Nuxt 3** SPA UI (`ssr: false` for pages). Lightweight Nitro API route allowed **only** for `server/api/ocr-vision.post.ts` to keep Vision LLM API keys secret.
- **TypeScript** (`strict: true`). No `any`. Use interfaces from `~/types/ocr.ts`.
- **Pinia** (`stores/useOcrStore.ts`). Centralize all state: images, `blocks`, `activeBlockId`, `isMatchingMode`, `matchType`, zoom levels, `ocrEngine`, and `preprocessingOptions`.
- **OCR Engines:**
  - `tesseract`: MUST run in a **Web Worker** (never block main thread). Report `progress` (0–100).
  - `vision-llm`: Send preprocessed image blob(s) to `/api/ocr-vision` expecting structured JSON.
- **Preprocessing:** Run Canvas 2D / OpenCV.js heavy loops (4-point perspective warp, adaptive threshold, morphological horizontal line removal, 2-column split) in a Web Worker when possible.
- **Tailwind CSS** (`@nuxtjs/tailwindcss`). Follow `DESIGN.md` tokens and global `unslop` rules.

## Structure
- `types/ocr.ts` — `BoundingBox`, `TextBlock`, `MatchMode`, `OcrEngine`, `PreprocessingOptions`
- `stores/useOcrStore.ts` — Central Pinia store
- `composables/useTesseract.ts` — Printed OCR worker + mapping to `TextBlock[]`
- `composables/useImagePreprocess.ts` — Perspective warp, adaptive threshold, line removal, 2-col split
- `composables/useVisionOcr.ts` — Vision LLM client adapter + Bible validation mapping
- `utils/bibleValidator.ts` — 66 Indonesian Bible books fuzzy matching + `pasal:ayat` regex
- `server/api/ocr-vision.post.ts` — Proxy route to Vision LLM
- `components/DashboardView.vue` — Drag-drop upload, engine selector, preview/edit flow
- `components/ImageEditor.vue` — 4-point tilted quad crop, filters, live zoom preview (1x–4x), preprocessing toggles
- `components/TextEditor.vue` — Left col, auto-resize line inputs, active sync, format validation badges
- `components/ImageMatcher.vue` — Right col, SVG bbox highlight + auto-zoom + 1x–5x slider
- `pages/index.vue` — Mode switcher (`DashboardView` vs Split-Screen)

## Coordinate & Rendering Rules
- Render `<img>` inside a CSS-transformed container (`scale()` & `translate()`) with an **SVG `<rect>`** overlay.
- Always compute `bbox`, quad crop handles, and zoom focus against **natural image dimensions** (`imageSize.width` x `imageSize.height`), never CSS rendered size.
- Use `<script setup lang="ts">`, keep components small and single-purpose.