# PLAN.md — OCR Web App Roadmap

## v0.1.0 — Core Setup & OCR Engine
- [x] Init Nuxt 3 SPA (`ssr: false`), strict TS, Pinia, Tailwind CSS, `tesseract.js`
- [x] Create `types/ocr.ts` & `stores/useOcrStore.ts`
- [x] Build `composables/useTesseract.ts` (Web Worker + progress reporting)

## v0.2.0 — Dashboard Mode
- [x] Build `components/DashboardView.vue` (drag-drop upload, progress bar, plain text preview)
- [x] Wire button to enter Matching Mode (`toggleMatchingMode(true)`)

## v0.3.0 — Matching Mode (Split-Screen)
- [x] Build `components/TextEditor.vue` (left col, auto-resize line inputs, active sync)
- [x] Build `components/ImageMatcher.vue` (right col, SVG bbox highlight + auto-zoom + 1x–5x slider)
- [x] Integrate `pages/index.vue` (topbar toggle, `Highlight | Zoom` switch)

## v0.4.0 — QA & Polish
- [x] Verify Web Worker stability & zero console errors via `chrome-devtools` MCP
- [x] Verify SVG bbox alignment & zoom centering across screen sizes
- [x] Final UI polish with `unslop` rules

## v0.5.0 & v0.5.1 — Pre-OCR Image Editor & 4-Point Perspective Crop
- [x] Build `components/ImageEditor.vue` (live preview, 1x–4x zoom preview, rotate, grayscale, brightness/contrast)
- [x] Implement 4-point draggable quad crop (homography perspective warp) for tilted/non-rectangular documents

## v0.6.0 — Handwritten Bible Notes OCR Pipeline
- [x] Update `types/ocr.ts` & `stores/useOcrStore.ts` (`ocrEngine`, `preprocessingOptions`, `column`, `meta`, `isValidFormat`)
- [x] Create `utils/bibleValidator.ts` (66 Indonesian Bible books fuzzy matching + `pasal:ayat` regex validator)
- [x] Create `composables/useImagePreprocess.ts` (adaptive threshold, morphological horizontal line removal, 2-column split)
- [x] Create `server/api/ocr-vision.post.ts` & `composables/useVisionOcr.ts` (structured JSON output for handwritten notes)
- [x] Update `ImageEditor.vue` (preprocessing toggles + split-column guide) & `TextEditor.vue` (validation badges)