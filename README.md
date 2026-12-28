# Image2Teks — Hybrid OCR Web App

Aplikasi web **Image-to-Text (OCR)** berbasis **Nuxt 3 (`ssr: false`)** yang menggabungkan pemrosesan **client-side** dengan **Tesseract.js** (untuk teks cetak) dan **Gemini Vision API** (untuk catatan tulisan tangan buku bergaris, seperti daftar ayat Alkitab) melalui server proxy Nitro (`server/api/ocr-vision.post.ts`).

---

## 1. Fitur Utama

- **Dual OCR Engine**
  - **Tesseract (Printed):** Berjalan di Web Worker client-side tanpa memblokir UI, lengkap dengan indikator progres (`0–100%`).
  - **Vision LLM (Handwriting):** Mengekstrak baris catatan tulisan tangan menjadi JSON terstruktur (`column`, `no`, `date`, `reference`) lewat proxy server `/api/ocr-vision` dengan kompresi JPEG dan pengiriman paralel `FormData`.
- **Pre-OCR Image Editor & Notebook Preprocessing**
  - 4-point *perspective (quad) crop* untuk meluruskan foto miring.
  - Rotasi ±90°, grayscale, kecerahan (*brightness*), kontras (*contrast*), dan zoom preview `1x–4x`.
  - **Adaptive Threshold** — mengurangi bayangan dan teks tembus dari halaman belakang.
  - **Remove Lines** — menghapus garis horizontal buku agar tidak memotong huruf/angka.
  - **Split 2 Columns** — garis pembagi miring/geser (`topX`, `bottomX`) untuk memisahkan kolom kiri dan kanan sebelum dikirim ke OCR.
- **Matching Mode (Split-Screen)**
  - Editor teks per baris di kiri (sinkron dengan `activeBlockId`) dan preview gambar di kanan.
  - Mode **Highlight** (kotak sorotan SVG `<rect>`) dan mode **Zoom** otomatis dengan slider manual `1x–5x`.
- **Validasi Referensi Alkitab Indonesia**
  - Mendukung 66 kitab Alkitab Indonesia dengan *fuzzy matching* (Levenshtein distance) serta validasi regex format `pasal:ayat`.
  - Badge status langsung di `TextEditor.vue` (`Col`, tanggal, `Valid` / `Check format`, dan koreksi nama kitab).
- **Error Handling & Retry Flow**
  - Menyimpan cache hasil preprocessing/Blob terakhir sehingga saat gagal (timeout, HTTP 429, atau jaringan putus), pengguna dapat menekan **Retry** tanpa mengunggah atau memotong ulang gambar.

---

## 2. Tech Stack

| Layer | Teknologi |
| :--- | :--- |
| Framework | Nuxt 3 (`ssr: false`), Vue 3 (`<script setup lang="ts">`) |
| Bahasa | TypeScript (`strict: true`) |
| State Management | Pinia (`stores/useOcrStore.ts`) |
| Styling | Tailwind CSS (`@nuxtjs/tailwindcss`) |
| OCR (Printed) | `tesseract.js` (Web Worker) |
| OCR (Handwriting) | Gemini Vision API via Nitro route `server/api/ocr-vision.post.ts` |

---

## 3. Setup & Instalasi

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Konfigurasi environment variable:**
   Salin `.env.example` ke `.env` (atau buat file `.env` baru di root proyek):
   ```env
   NUXT_VISION_API_KEY=your_gemini_api_key
   # Opsional:
   NUXT_VISION_MODEL=
   NUXT_VISION_API_URL=https://generativelanguage.googleapis.com/v1beta/models
   ```
   > Tanpa `NUXT_VISION_API_KEY`, mode `Vision LLM (Handwriting)` tetap berjalan dengan data *stub* lokal untuk pengujian UI.

3. **Jalankan server development:**
   ```bash
   npm run dev
   ```

4. **Typecheck & build produksi:**
   ```bash
   npm run typecheck
   npm run build
   ```

---

## 4. Catatan Keamanan

- File `.env` sudah diabaikan oleh Git (`.gitignore`) — **jangan** pernah melakukan commit API key ke repositori.
- Semua pemanggilan ke Gemini Vision API dilakukan melalui server proxy Nitro (`server/api/ocr-vision.post.ts`) sehingga `NUXT_VISION_API_KEY` tidak terekspos ke kode browser client.

---

## 5. Known Issues / Catatan Bug

- `[Open]` **Highlight & Zoom alignment:** Posisi *highlight* dan target *zoom* dari teks yang dipilih ke preview gambar terkadang masih tidak sesuai (dijadwalkan untuk diperbaiki pada iterasi berikutnya).
