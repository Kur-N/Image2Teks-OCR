# DATA_CONTRACT.md — Types & Pinia State Flow

Dokumen ini adalah kontrak data tunggal (*single source of truth*) untuk aplikasi web **Hybrid OCR** menggunakan Nuxt 3 (`ssr: false` untuk UI, Nitro API route ringan untuk Vision LLM), TypeScript, dan Pinia. Mendukung teks cetak (Tesseract.js) maupun tulisan tangan buku bergaris 2 kolom (daftar ayat Alkitab).

## 1. TypeScript Interfaces (`types/ocr.ts`)

```ts
// types/ocr.ts

export interface BoundingBox {
  x0: number // koordinat kiri (px gambar asli)
  y0: number // koordinat atas (px gambar asli)
  x1: number // koordinat kanan (px gambar asli)
  y1: number // koordinat bawah (px gambar asli)
}

export interface Point {
  x: number
  y: number
}

export interface TextBlockMeta {
  no?: string             // Nomor urut baris (misal: "1")
  date?: string           // Tanggal catatan (misal: "12/05")
  rawBook?: string        // Ejaan asli hasil OCR (misal: "Epesus")
  normalizedBook?: string // Hasil fuzzy matching (misal: "Efesus")
}

export interface TextBlock {
  id: string              // ID unik per baris/blok (misal: "block-1")
  originalText: string    // Teks asli hasil OCR
  text: string            // Teks yang diedit/dinormalisasi pengguna
  bbox: BoundingBox       // Koordinat posisi di gambar asli
  confidence?: number     // Tingkat akurasi OCR (opsional)
  column?: 1 | 2          // Kolom kiri (1) atau kanan (2)
  meta?: TextBlockMeta    // Metadata catatan ayat Alkitab (opsional)
  isValidFormat?: boolean // Hasil validasi regex format pasal:ayat
}

export type MatchMode = 'highlight' | 'zoom'
export type OcrEngine = 'tesseract' | 'vision-llm'

export interface PreprocessingOptions {
  grayscale: boolean
  brightness: number         // default: 100
  contrast: number           // default: 100
  rotation: number           // 0 | 90 | 180 | 270
  adaptiveThreshold: boolean // kurangi bayangan & teks tembus halaman belakang
  removeLines: boolean       // hapus garis horizontal buku (morphological)
  splitColumns: boolean      // pisah kolom kiri-kanan sebelum OCR
}
```

## 2. Pinia Store (`stores/useOcrStore.ts`)

### State

| Property | Tipe | Default | Keterangan |
| :--- | :--- | :--- | :--- |
| `rawImageUrl` | `string` | `''` | Gambar asli sebelum diedit/di-warp |
| `imageUrl` | `string` | `''` | Gambar hasil preprocessing/crop yang diproses OCR |
| `imageSize` | `{ width: number; height: number }` | `{ width: 0, height: 0 }` | Dimensi asli gambar aktif (acuan skala zoom/highlight) |
| `isProcessing` | `boolean` | `false` | Loading state saat proses OCR berjalan |
| `progress` | `number` | `0` | Persentase proses OCR (`0–100`) |
| `ocrEngine` | `OcrEngine` | `'tesseract'` | Pilihan mesin: `'tesseract'` (cetak) atau `'vision-llm'` (tulisan tangan) |
| `preprocessingOptions` | `PreprocessingOptions` | `{ grayscale: false, brightness: 100, contrast: 100, rotation: 0, adaptiveThreshold: false, removeLines: false, splitColumns: false }` | Opsi filter & preprocessing di `ImageEditor.vue` |
| `blocks` | `TextBlock[]` | `[]` | Daftar baris/blok hasil ekstraksi OCR |
| `activeBlockId` | `string \| null` | `null` | ID blok yang sedang diketik/difokus di editor |
| `isMatchingMode` | `boolean` | `false` | Toggle keluar-masuk mode pencocokan (split-screen) |
| `matchType` | `MatchMode` | `'highlight'` | Sub-mode pencocokan: `'highlight' \| 'zoom'` |
| `initialZoomLevel` | `number` | `2.0` | Zoom awal otomatis saat masuk mode zoom / pindah blok |
| `currentZoomLevel` | `number` | `1.0` | Zoom aktif manual pengguna (`1.0–5.0`) |

### Getters
- `activeBlock(state): TextBlock | null` — Mengembalikan `TextBlock` yang cocok dengan `activeBlockId`.
- `fullText(state): string` — Gabungan seluruh teks (`blocks.map(b => b.text).join('\n')`).

### Actions
- `setRawImage(url: string)` — Menyimpan gambar asli sebelum masuk `ImageEditor.vue`.
- `setImage(url: string, width: number, height: number)` — Menyimpan gambar hasil preprocessing beserta dimensi aslinya, mereset `blocks` & `activeBlockId`.
- `setOcrEngine(engine: OcrEngine)` — Berpindah antara `'tesseract'` dan `'vision-llm'`.
- `updatePreprocessing(partial: Partial<PreprocessingOptions>)` — Memperbarui opsi filter/preprocessing secara reaktif.
- `setBlocks(blocks: TextBlock[])` — Menyimpan array hasil OCR (dari Web Worker Tesseract atau Vision LLM).
- `updateBlockText(id: string, newText: string)` — Memperbarui `text` pada blok tertentu saat diketik di editor.
- `setActiveBlock(id: string | null)` — Mengatur blok aktif; otomatis menerapkan `initialZoomLevel` jika `isMatchingMode && matchType === 'zoom'`.
- `toggleMatchingMode(status?: boolean)` — Masuk/keluar mode pencocokan (split-screen).
- `setMatchType(type: MatchMode)` — Berpindah antara `'highlight'` (zoom `1.0`) dan `'zoom'` (`initialZoomLevel`).
- `setZoomLevel(level: number)` — Mengatur zoom manual, dibatasi `1.0–5.0`.

## 3. Alur Sinkronisasi & Pipeline (Sync Flow)
1. **Upload:** Pengguna mengunggah gambar -> `setRawImage()`.
2. **Pre-OCR Editor (`ImageEditor.vue`):** 4-point perspective crop (quad warp), rotasi, filter kontras/grayscale, adaptive threshold, hapus garis buku, & panduan split 2 kolom -> menghasilkan gambar bersih -> `setImage()`.
3. **Ekstraksi OCR:**
   - **`tesseract`:** Berjalan di Web Worker (`useTesseract.ts`) -> melaporkan `progress` -> memanggil `setBlocks()`.
   - **`vision-llm`:** Mengirim gambar bersih ke `/api/ocr-vision` (`useVisionOcr.ts`) -> menerima JSON `[{ column, no, date, reference }]` -> validasi & *fuzzy matching* via `utils/bibleValidator.ts` -> memanggil `setBlocks()`.
4. **Mode Pencocokan:** Fokus/edit baris `i` di `TextEditor.vue` -> memperbarui `activeBlockId` -> `ImageMatcher.vue` menampilkan SVG `<rect>` highlight atau auto-zoom ke `bbox`.