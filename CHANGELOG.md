# CHANGELOG.md

All notable progress and architectural decisions are tracked here by milestone.

## [Unreleased]
- None.

## [0.6.0] - 2026-12-28
### Added
- Updated [types/ocr.ts](file:///c:/Users/USER/Documents/kur/project/image2teks/types/ocr.ts) and [stores/useOcrStore.ts](file:///c:/Users/USER/Documents/kur/project/image2teks/stores/useOcrStore.ts) with `ocrEngine`, `preprocessingOptions`, `column`, `meta`, `isValidFormat`, `setOcrEngine()`, and `updatePreprocessing()`.
- Created [utils/bibleValidator.ts](file:///c:/Users/USER/Documents/kur/project/image2teks/utils/bibleValidator.ts) with 66 official Indonesian Bible books, Levenshtein fuzzy matching (`normalizeBookName`), and `pasal:ayat` regex validation.
- Created [composables/useImagePreprocess.ts](file:///c:/Users/USER/Documents/kur/project/image2teks/composables/useImagePreprocess.ts) with `applyAdaptiveThreshold`, `removeHorizontalLines`, and `splitIntoTwoColumns`.
- Created [server/api/ocr-vision.post.ts](file:///c:/Users/USER/Documents/kur/project/image2teks/server/api/ocr-vision.post.ts) and [composables/useVisionOcr.ts](file:///c:/Users/USER/Documents/kur/project/image2teks/composables/useVisionOcr.ts) using Nuxt `runtimeConfig` (`visionApiKey`, `visionApiUrl`, `visionModel`) with structured fallback stub when unconfigured.
- Updated [components/DashboardView.vue](file:///c:/Users/USER/Documents/kur/project/image2teks/components/DashboardView.vue) (engine selector), [components/ImageEditor.vue](file:///c:/Users/USER/Documents/kur/project/image2teks/components/ImageEditor.vue) (preprocessing toggles + center split guide), and [components/TextEditor.vue](file:///c:/Users/USER/Documents/kur/project/image2teks/components/TextEditor.vue) (column, date, validation, and fuzzy-fix badges).

## [0.5.1] - 2026-12-28
### Added
- 4-point draggable perspective (quad) crop with client-side homography warp in `ImageEditor.vue`.
- Live preview and 1x–4x zoom preview inside the pre-OCR image editor.

## [0.4.0] - 2026-12-28
### Added
- Split-screen Matching Mode (`TextEditor.vue`, `ImageMatcher.vue`, `pages/index.vue`).
- Real-time SVG `<rect>` bbox highlight & auto-zoom with 1x–5x slider.
- Browser QA verification via `chrome-devtools` MCP and `unslop` UI polish.

## [0.2.0] - 2026-12-28
### Added
- `DashboardView.vue` with drag-and-drop upload, OCR progress bar, and plain text preview.

## [0.1.0] - 2026-12-28
### Added
- Nuxt 3 SPA (`ssr: false`), Pinia store, TypeScript contracts, and `useTesseract.ts` Web Worker.