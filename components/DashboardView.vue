<script setup lang="ts">
import { computed, ref } from 'vue'
import { useOcrStore } from '~/stores/useOcrStore'
import { useTesseract } from '~/composables/useTesseract'
import { useVisionOcr } from '~/composables/useVisionOcr'
import type { OcrEngine } from '~/types/ocr'

const store = useOcrStore()
const { processImage } = useTesseract()
const { processImageWithVision, retryLastRequest } = useVisionOcr()

const fileInput = ref<HTMLInputElement | null>(null)
const isDragging = ref(false)
const noticeMessage = ref('')
const copied = ref(false)
const pendingFile = ref<File | null>(null)

const hasResults = computed(() => store.blocks.length > 0)
const canRetry = computed(() => Boolean(store.lastProcessedFile && store.lastEngine))

function selectEngine(engine: OcrEngine) {
  store.setOcrEngine(engine)
}

function openFilePicker() {
  if (store.isProcessing) return
  fileInput.value?.click()
}

function handleFile(file: File | undefined) {
  if (!file) return
  if (!file.type.startsWith('image/')) {
    store.setError('Please select a valid image file (PNG, JPG, WebP, etc.).')
    return
  }

  store.clearError()
  noticeMessage.value = ''
  const rawUrl = URL.createObjectURL(file)
  store.setRawImage(rawUrl, file)
  pendingFile.value = file
}

async function processEditedImage(editedFile: File) {
  pendingFile.value = null
  store.clearError()
  noticeMessage.value = ''
  if (store.ocrEngine === 'vision-llm') {
    const warning = await processImageWithVision(editedFile)
    if (warning) noticeMessage.value = warning
  } else {
    await processImage(editedFile)
  }
}

async function handleRetry() {
  if (store.isProcessing) return
  noticeMessage.value = ''
  if (store.lastEngine === 'vision-llm') {
    const warning = await retryLastRequest()
    if (warning) noticeMessage.value = warning
  } else if (store.lastProcessedFile) {
    await processImage(store.lastProcessedFile)
  }
}

function cancelEdit() {
  pendingFile.value = null
  store.setRawImage('', null)
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  handleFile(file)
  input.value = ''
}

function onDragOver(event: DragEvent) {
  event.preventDefault()
  if (!store.isProcessing) {
    isDragging.value = true
  }
}

function onDragLeave() {
  isDragging.value = false
}

function onDrop(event: DragEvent) {
  event.preventDefault()
  isDragging.value = false
  if (store.isProcessing) return
  const file = event.dataTransfer?.files?.[0]
  handleFile(file)
}

async function copyAllText() {
  if (!store.fullText) return
  try {
    await navigator.clipboard.writeText(store.fullText)
    copied.value = true
    window.setTimeout(() => {
      copied.value = false
    }, 1500)
  } catch {
    store.setError('Clipboard copy failed.')
  }
}

function enterMatchingMode() {
  if (!hasResults.value) return
  store.toggleMatchingMode(true)
}
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
    <header class="h-14 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div class="mx-auto flex h-full max-w-4xl items-center justify-between px-6">
        <div class="flex items-center gap-2">
          <span class="text-sm font-medium tracking-tight">Image2Teks</span>
          <span class="text-xs text-slate-500 dark:text-slate-400">Hybrid OCR</span>
        </div>

        <button
          v-if="hasResults"
          type="button"
          class="inline-flex items-center rounded-md bg-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:bg-indigo-500 dark:hover:bg-indigo-600 dark:focus:ring-offset-slate-900"
          @click="enterMatchingMode"
        >
          Match Mode
        </button>
      </div>
    </header>

    <main class="mx-auto max-w-4xl space-y-6 p-6">
      <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white px-4 py-3 shadow-sm dark:bg-slate-900">
        <div>
          <p class="text-sm font-medium text-slate-900 dark:text-slate-100">
            OCR Engine
          </p>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            {{
              store.ocrEngine === 'tesseract'
                ? 'Local Web Worker best for printed text.'
                : 'Vision LLM proxy with Indonesian Bible reference validation.'
            }}
          </p>
        </div>

        <div
          role="group"
          aria-label="OCR engine"
          class="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800"
        >
          <button
            type="button"
            class="rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
            :class="
              store.ocrEngine === 'tesseract'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            "
            @click="selectEngine('tesseract')"
          >
            Tesseract (Printed)
          </button>
          <button
            type="button"
            class="rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
            :class="
              store.ocrEngine === 'vision-llm'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            "
            @click="selectEngine('vision-llm')"
          >
            Vision LLM (Handwriting)
          </button>
        </div>
      </div>

      <ImageEditor
        v-if="pendingFile && !store.isProcessing"
        :file="pendingFile"
        @cancel="cancelEdit"
        @confirm="processEditedImage"
      />

      <section
        v-else
        role="button"
        tabindex="0"
        class="flex min-h-[240px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed bg-white px-6 py-10 text-center transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:bg-slate-900 dark:focus:ring-offset-slate-950"
        :class="[
          isDragging
            ? 'border-indigo-600 bg-indigo-50/40 dark:border-indigo-500 dark:bg-indigo-950/30'
            : 'border-slate-300 hover:border-slate-400 dark:border-slate-700 dark:hover:border-slate-600',
          store.isProcessing ? 'cursor-wait opacity-80' : ''
        ]"
        @click="openFilePicker"
        @keydown.enter.prevent="openFilePicker"
        @keydown.space.prevent="openFilePicker"
        @dragover="onDragOver"
        @dragleave="onDragLeave"
        @drop="onDrop"
      >
        <input
          ref="fileInput"
          type="file"
          accept="image/*"
          class="hidden"
          :disabled="store.isProcessing"
          @change="onFileChange"
        >

        <div class="space-y-2">
          <p class="text-sm font-medium text-slate-900 dark:text-slate-100">
            {{ store.isProcessing ? 'Extracting text from image...' : 'Drop an image here or click to browse' }}
          </p>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Supports PNG, JPG, and WebP. Crop, rotate, and preprocess before running OCR.
          </p>
        </div>

        <div
          v-if="store.isProcessing"
          class="mt-6 w-full max-w-sm space-y-2"
        >
          <div class="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              class="h-full bg-indigo-600 transition-all duration-150 ease-out dark:bg-indigo-500"
              :style="{ width: `${store.progress}%` }"
            />
          </div>
          <p class="text-xs font-medium text-slate-500 dark:text-slate-400">
            {{ store.progress }}%
          </p>
        </div>
      </section>

      <p
        v-if="noticeMessage"
        role="status"
        class="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
      >
        {{ noticeMessage }}
      </p>

      <div
        v-if="store.errorMessage"
        role="alert"
        class="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300"
      >
        <p class="min-w-0 flex-1">
          {{ store.errorMessage }}
        </p>

        <div class="flex shrink-0 items-center gap-2">
          <button
            v-if="canRetry"
            type="button"
            :disabled="store.isProcessing"
            class="rounded-md bg-red-600 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-red-500 dark:hover:bg-red-600"
            @click="handleRetry"
          >
            {{ store.isProcessing ? 'Retrying...' : 'Retry' }}
          </button>
          <button
            type="button"
            aria-label="Dismiss error"
            class="rounded-md px-2 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-900/40"
            @click="store.clearError()"
          >
            Dismiss
          </button>
        </div>
      </div>

      <section
        v-if="hasResults"
        class="rounded-xl bg-white p-6 shadow-sm dark:bg-slate-900"
      >
        <div class="mb-4 flex items-center justify-between gap-4 border-b border-slate-200 pb-3 dark:border-slate-800">
          <div>
            <h2 class="text-sm font-medium text-slate-900 dark:text-slate-100">
              Extracted Text
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              {{ store.blocks.length }} {{ store.blocks.length === 1 ? 'line' : 'lines' }} detected
            </p>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              class="rounded-md px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              @click="copyAllText"
            >
              {{ copied ? 'Copied' : 'Copy all' }}
            </button>
            <button
              type="button"
              class="rounded-md bg-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600"
              @click="enterMatchingMode"
            >
              Enter Matching Mode
            </button>
          </div>
        </div>

        <pre class="max-h-[420px] overflow-y-auto whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-slate-800 dark:text-slate-200">{{ store.fullText }}</pre>
      </section>
    </main>
  </div>
</template>
