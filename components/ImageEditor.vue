<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useOcrStore } from '~/stores/useOcrStore'
import { useImagePreprocess } from '~/composables/useImagePreprocess'
import { warpPerspective, type Quad } from '~/utils/perspectiveWarp'

const props = defineProps<{
  file: File
}>()

const emit = defineEmits<{
  (e: 'cancel'): void
  (e: 'confirm', editedFile: File): void
}>()

const HANDLE_LABELS = ['Top left', 'Top right', 'Bottom right', 'Bottom left'] as const

function defaultQuad(): Quad {
  return [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 }
  ]
}

const store = useOcrStore()
const { applyPreprocessing } = useImagePreprocess()

const previewCanvas = ref<HTMLCanvasElement | null>(null)
const isExporting = ref(false)
const previewZoom = ref(1.0)
const quad = ref<Quad>(defaultQuad())

const baseDisplaySize = ref({ width: 0, height: 0 })
const activeHandleIndex = ref<number | null>(null)
const activeSplitHandle = ref<'top' | 'bottom' | null>(null)

const TOOLTIPS = {
  preprocessing:
    'Optimizes photographed ruled notebook pages before OCR so text stands out clearly.',
  adaptiveThreshold:
    'Adjusts black-and-white contrast locally to reduce shadows and bleed-through text from the back page.',
  removeLines:
    "Detects and clears horizontal notebook lines so they don't cut through letters or numbers.",
  splitColumns:
    'Divides left and right columns along a movable/tilted line so OCR reads each column in order without mixing rows.'
} as const

let sourceImage: HTMLImageElement | null = null
let objectUrl = ''

const opts = computed(() => store.preprocessingOptions)

const isCustomQuad = computed(() => {
  const def = defaultQuad()
  return quad.value.some((pt, i) => {
    const d = def[i]!
    return Math.abs(pt.x - d.x) > 0.002 || Math.abs(pt.y - d.y) > 0.002
  })
})

const polygonPoints = computed(() =>
  quad.value.map((pt) => `${pt.x * 100},${pt.y * 100}`).join(' ')
)

const maskPath = computed(() => {
  const [tl, tr, br, bl] = quad.value
  return [
    'M 0 0 H 100 V 100 H 0 Z',
    `M ${tl.x * 100} ${tl.y * 100}`,
    `L ${tr.x * 100} ${tr.y * 100}`,
    `L ${br.x * 100} ${br.y * 100}`,
    `L ${bl.x * 100} ${bl.y * 100}`,
    'Z'
  ].join(' ')
})

const filterString = computed(() => {
  const parts: string[] = []
  if (opts.value.grayscale) parts.push('grayscale(100%)')
  parts.push(`brightness(${opts.value.brightness}%)`)
  parts.push(`contrast(${opts.value.contrast}%)`)
  return parts.join(' ')
})

const zoomedCanvasStyle = computed(() => {
  if (baseDisplaySize.value.width <= 0 || baseDisplaySize.value.height <= 0) {
    return {}
  }
  return {
    width: `${Math.round(baseDisplaySize.value.width * previewZoom.value)}px`,
    height: `${Math.round(baseDisplaySize.value.height * previewZoom.value)}px`
  }
})

function loadSourceImage(file: File) {
  if (objectUrl) {
    URL.revokeObjectURL(objectUrl)
    objectUrl = ''
  }
  sourceImage = null
  const nextUrl = URL.createObjectURL(file)
  objectUrl = nextUrl
  const img = new Image()
  img.onload = () => {
    if (objectUrl !== nextUrl) return
    sourceImage = img
    renderPreview()
  }
  img.onerror = () => {
    if (objectUrl === nextUrl) {
      URL.revokeObjectURL(nextUrl)
      objectUrl = ''
    }
  }
  img.src = nextUrl
}

function getRotatedDimensions(img: HTMLImageElement, deg: number): { width: number; height: number } {
  const normalized = ((deg % 360) + 360) % 360
  if (normalized === 90 || normalized === 270) {
    return { width: img.naturalHeight, height: img.naturalWidth }
  }
  return { width: img.naturalWidth, height: img.naturalHeight }
}

function drawTransformed(ctx: CanvasRenderingContext2D, img: HTMLImageElement, width: number, height: number) {
  ctx.save()
  ctx.clearRect(0, 0, width, height)
  ctx.filter = filterString.value
  ctx.translate(width / 2, height / 2)
  ctx.rotate((opts.value.rotation * Math.PI) / 180)
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2)
  ctx.restore()
}

function renderPreview() {
  const canvas = previewCanvas.value
  const img = sourceImage
  if (!canvas || !img) return

  const { width, height } = getRotatedDimensions(img, opts.value.rotation)
  const maxBufferDim = 1200
  const bufferScale = Math.min(1, maxBufferDim / Math.max(width, height))
  canvas.width = Math.max(1, Math.round(width * bufferScale))
  canvas.height = Math.max(1, Math.round(height * bufferScale))

  const displayMaxW = 760
  const displayMaxH = 420
  const displayScale = Math.min(1, displayMaxW / width, displayMaxH / height)
  baseDisplaySize.value = {
    width: Math.max(1, Math.round(width * displayScale)),
    height: Math.max(1, Math.round(height * displayScale))
  }

  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.save()
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.filter = filterString.value
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate((opts.value.rotation * Math.PI) / 180)
  ctx.drawImage(
    img,
    (-img.naturalWidth * bufferScale) / 2,
    (-img.naturalHeight * bufferScale) / 2,
    img.naturalWidth * bufferScale,
    img.naturalHeight * bufferScale
  )
  ctx.restore()

  if (opts.value.adaptiveThreshold || opts.value.removeLines) {
    applyPreprocessing(canvas, {
      adaptiveThreshold: opts.value.adaptiveThreshold,
      removeLines: opts.value.removeLines
    })
  }
}

function rotateLeft() {
  store.updatePreprocessing({ rotation: (opts.value.rotation + 270) % 360 })
  resetCrop()
}

function rotateRight() {
  store.updatePreprocessing({ rotation: (opts.value.rotation + 90) % 360 })
  resetCrop()
}

function resetCrop() {
  quad.value = defaultQuad()
}

function resetEdits() {
  previewZoom.value = 1.0
  resetCrop()
  store.resetPreprocessing()
}

function getNormalizedPoint(event: PointerEvent): { x: number; y: number } | null {
  const canvas = previewCanvas.value
  if (!canvas) return null
  const rect = canvas.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return null
  return {
    x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
    y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height))
  }
}

function startHandleDrag(index: number, event: PointerEvent) {
  event.preventDefault()
  event.stopPropagation()
  activeHandleIndex.value = index
  activeSplitHandle.value = null
  window.addEventListener('pointermove', onWindowPointerMove)
  window.addEventListener('pointerup', onWindowPointerUp)
}

function startSplitDrag(which: 'top' | 'bottom', event: PointerEvent) {
  event.preventDefault()
  event.stopPropagation()
  activeSplitHandle.value = which
  activeHandleIndex.value = null
  window.addEventListener('pointermove', onWindowPointerMove)
  window.addEventListener('pointerup', onWindowPointerUp)
}

function onWindowPointerMove(event: PointerEvent) {
  const pt = getNormalizedPoint(event)
  if (!pt) return

  if (activeSplitHandle.value) {
    const clampedX = Math.min(0.95, Math.max(0.05, pt.x))
    const current = opts.value.splitDivider
    store.updatePreprocessing({
      splitDivider: {
        topX: activeSplitHandle.value === 'top' ? clampedX : current.topX,
        bottomX: activeSplitHandle.value === 'bottom' ? clampedX : current.bottomX
      }
    })
    return
  }

  const idx = activeHandleIndex.value
  if (idx === null) return
  const next = [...quad.value] as Quad
  next[idx] = pt
  quad.value = next
}

function onWindowPointerUp() {
  activeHandleIndex.value = null
  activeSplitHandle.value = null
  window.removeEventListener('pointermove', onWindowPointerMove)
  window.removeEventListener('pointerup', onWindowPointerUp)
}

async function confirmAndExport() {
  const img = sourceImage
  if (!img || isExporting.value) return

  isExporting.value = true
  try {
    const full = getRotatedDimensions(img, opts.value.rotation)
    const workCanvas = document.createElement('canvas')
    workCanvas.width = full.width
    workCanvas.height = full.height
    const workCtx = workCanvas.getContext('2d')
    if (!workCtx) return
    drawTransformed(workCtx, img, full.width, full.height)

    let outCanvas = workCanvas
    if (isCustomQuad.value) {
      const pixelQuad: Quad = [
        { x: quad.value[0].x * full.width, y: quad.value[0].y * full.height },
        { x: quad.value[1].x * full.width, y: quad.value[1].y * full.height },
        { x: quad.value[2].x * full.width, y: quad.value[2].y * full.height },
        { x: quad.value[3].x * full.width, y: quad.value[3].y * full.height }
      ]
      outCanvas = warpPerspective(workCanvas, pixelQuad)
    }

    if (opts.value.adaptiveThreshold || opts.value.removeLines) {
      applyPreprocessing(outCanvas, {
        adaptiveThreshold: opts.value.adaptiveThreshold,
        removeLines: opts.value.removeLines
      })
    }

    const blob = await new Promise<Blob | null>((resolve) => {
      outCanvas.toBlob((result) => resolve(result), 'image/png')
    })

    // Release temporary canvas buffers promptly after export
    if (outCanvas !== workCanvas) {
      outCanvas.width = 0
      outCanvas.height = 0
    }
    workCanvas.width = 0
    workCanvas.height = 0

    if (!blob) return
    const baseName = props.file.name.replace(/\.[^.]+$/, '') || 'image'
    const editedFile = new File([blob], `${baseName}-edited.png`, { type: 'image/png' })
    emit('confirm', editedFile)
  } finally {
    isExporting.value = false
  }
}

watch(
  () => ({ ...store.preprocessingOptions }),
  () => {
    renderPreview()
  },
  { deep: true }
)

watch(
  () => props.file,
  (nextFile) => {
    resetEdits()
    loadSourceImage(nextFile)
  }
)

onMounted(() => {
  loadSourceImage(props.file)
})

onBeforeUnmount(() => {
  onWindowPointerUp()
  sourceImage = null
  if (objectUrl) {
    URL.revokeObjectURL(objectUrl)
    objectUrl = ''
  }
})
</script>

<template>
  <section class="rounded-xl bg-white p-5 shadow-sm dark:bg-slate-900">
    <div class="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
      <div>
        <h2 class="text-sm font-medium text-slate-900 dark:text-slate-100">
          Pre-OCR Image Editor
        </h2>
        <p class="text-xs text-slate-500 dark:text-slate-400">
          Drag corner handles to flatten tilted pages. Toggle preprocessing for ruled notebooks.
        </p>
      </div>

      <div class="flex items-center gap-2">
        <button
          type="button"
          class="rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          @click="emit('cancel')"
        >
          Cancel
        </button>
        <button
          type="button"
          :disabled="!isCustomQuad"
          class="rounded-md px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
          @click="resetCrop"
        >
          Reset Corners
        </button>
        <button
          type="button"
          class="rounded-md px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          @click="resetEdits"
        >
          Reset
        </button>
        <button
          type="button"
          :disabled="isExporting"
          class="rounded-md bg-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700 disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-600"
          @click="confirmAndExport"
        >
          {{ isExporting ? 'Processing...' : 'Process OCR' }}
        </button>
      </div>
    </div>

    <div class="mb-3 flex flex-wrap items-center gap-4 text-sm">
      <div class="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
        <button
          type="button"
          class="rounded-md px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700"
          @click="rotateLeft"
        >
          Rotate -90°
        </button>
        <button
          type="button"
          class="rounded-md px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700"
          @click="rotateRight"
        >
          Rotate +90°
        </button>
      </div>

      <label class="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
        <input
          type="checkbox"
          :checked="opts.grayscale"
          class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          @change="store.updatePreprocessing({ grayscale: ($event.target as HTMLInputElement).checked })"
        >
        Grayscale
      </label>

      <label class="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
        <span>Brightness {{ opts.brightness }}%</span>
        <input
          type="range"
          min="50"
          max="150"
          step="5"
          :value="opts.brightness"
          class="h-1.5 w-24 cursor-pointer accent-indigo-600 dark:accent-indigo-500"
          @input="store.updatePreprocessing({ brightness: Number(($event.target as HTMLInputElement).value) })"
        >
      </label>

      <label class="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
        <span>Contrast {{ opts.contrast }}%</span>
        <input
          type="range"
          min="50"
          max="180"
          step="5"
          :value="opts.contrast"
          class="h-1.5 w-24 cursor-pointer accent-indigo-600 dark:accent-indigo-500"
          @input="store.updatePreprocessing({ contrast: Number(($event.target as HTMLInputElement).value) })"
        >
      </label>

      <label class="ml-auto flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
        <span>Zoom {{ previewZoom.toFixed(1) }}x</span>
        <input
          v-model.number="previewZoom"
          type="range"
          min="1"
          max="4"
          step="0.1"
          class="h-1.5 w-24 cursor-pointer accent-indigo-600 dark:accent-indigo-500"
        >
      </label>
    </div>

    <div class="mb-4 flex flex-wrap items-center gap-5 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-950/60">
      <div class="inline-flex items-center gap-1.5">
        <span class="font-medium text-slate-500 dark:text-slate-400">Notebook Preprocessing</span>
        <span class="group relative inline-flex">
          <button
            type="button"
            :title="TOOLTIPS.preprocessing"
            :aria-label="TOOLTIPS.preprocessing"
            class="inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 text-[10px] font-semibold text-slate-500 hover:border-indigo-500 hover:text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-600 dark:text-slate-400 dark:hover:border-indigo-400 dark:hover:text-indigo-300"
          >
            ?
          </button>
          <span
            role="tooltip"
            class="pointer-events-none absolute bottom-full left-0 z-20 mb-2 hidden w-60 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-normal leading-snug text-slate-700 shadow-md group-hover:block group-focus-within:block dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {{ TOOLTIPS.preprocessing }}
          </span>
        </span>
      </div>

      <div class="inline-flex items-center gap-1.5">
        <label class="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            :checked="opts.adaptiveThreshold"
            class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            @change="store.updatePreprocessing({ adaptiveThreshold: ($event.target as HTMLInputElement).checked })"
          >
          Adaptive Threshold
        </label>
        <span class="group relative inline-flex">
          <button
            type="button"
            :title="TOOLTIPS.adaptiveThreshold"
            :aria-label="TOOLTIPS.adaptiveThreshold"
            class="inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 text-[10px] font-semibold text-slate-500 hover:border-indigo-500 hover:text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-600 dark:text-slate-400 dark:hover:border-indigo-400 dark:hover:text-indigo-300"
          >
            ?
          </button>
          <span
            role="tooltip"
            class="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden w-60 -translate-x-1/2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-normal leading-snug text-slate-700 shadow-md group-hover:block group-focus-within:block dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {{ TOOLTIPS.adaptiveThreshold }}
          </span>
        </span>
      </div>

      <div class="inline-flex items-center gap-1.5">
        <label class="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            :checked="opts.removeLines"
            class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            @change="store.updatePreprocessing({ removeLines: ($event.target as HTMLInputElement).checked })"
          >
          Remove Lines
        </label>
        <span class="group relative inline-flex">
          <button
            type="button"
            :title="TOOLTIPS.removeLines"
            :aria-label="TOOLTIPS.removeLines"
            class="inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 text-[10px] font-semibold text-slate-500 hover:border-indigo-500 hover:text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-600 dark:text-slate-400 dark:hover:border-indigo-400 dark:hover:text-indigo-300"
          >
            ?
          </button>
          <span
            role="tooltip"
            class="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden w-60 -translate-x-1/2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-normal leading-snug text-slate-700 shadow-md group-hover:block group-focus-within:block dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {{ TOOLTIPS.removeLines }}
          </span>
        </span>
      </div>

      <div class="inline-flex items-center gap-1.5">
        <label class="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            :checked="opts.splitColumns"
            class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            @change="store.updatePreprocessing({ splitColumns: ($event.target as HTMLInputElement).checked })"
          >
          Split 2 Columns
        </label>
        <span class="group relative inline-flex">
          <button
            type="button"
            :title="TOOLTIPS.splitColumns"
            :aria-label="TOOLTIPS.splitColumns"
            class="inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 text-[10px] font-semibold text-slate-500 hover:border-indigo-500 hover:text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-600 dark:text-slate-400 dark:hover:border-indigo-400 dark:hover:text-indigo-300"
          >
            ?
          </button>
          <span
            role="tooltip"
            class="pointer-events-none absolute bottom-full right-0 z-20 mb-2 hidden w-60 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-normal leading-snug text-slate-700 shadow-md group-hover:block group-focus-within:block dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {{ TOOLTIPS.splitColumns }}
          </span>
        </span>
      </div>
    </div>

    <div class="max-h-[480px] overflow-auto rounded-lg bg-slate-100 p-6 dark:bg-slate-950">
      <div class="flex min-w-full justify-center">
        <div
          class="relative inline-block shrink-0 select-none"
          :style="zoomedCanvasStyle"
        >
          <canvas
            ref="previewCanvas"
            class="block h-full w-full rounded"
          />

          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            class="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
            aria-hidden="true"
          >
            <path
              v-if="isCustomQuad"
              :d="maskPath"
              fill="rgba(15, 23, 42, 0.45)"
              fill-rule="evenodd"
            />
            <polygon
              :points="polygonPoints"
              fill="rgba(79, 70, 229, 0.08)"
              stroke="#4f46e5"
              stroke-width="2"
              vector-effect="non-scaling-stroke"
            />
            <line
              v-if="opts.splitColumns"
              :x1="opts.splitDivider.topX * 100"
              y1="0"
              :x2="opts.splitDivider.bottomX * 100"
              y2="100"
              stroke="#eab308"
              stroke-width="2"
              stroke-dasharray="4 3"
              vector-effect="non-scaling-stroke"
            />
          </svg>

          <template v-if="opts.splitColumns">
            <button
              type="button"
              aria-label="Top column split handle"
              class="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none rounded-full border-2 border-yellow-500 bg-white shadow-sm transition-transform hover:scale-125 focus:outline-none focus:ring-2 focus:ring-yellow-500"
              :style="{ left: `${opts.splitDivider.topX * 100}%`, top: '0%' }"
              @pointerdown="startSplitDrag('top', $event)"
            />
            <button
              type="button"
              aria-label="Bottom column split handle"
              class="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none rounded-full border-2 border-yellow-500 bg-white shadow-sm transition-transform hover:scale-125 focus:outline-none focus:ring-2 focus:ring-yellow-500"
              :style="{ left: `${opts.splitDivider.bottomX * 100}%`, top: '100%' }"
              @pointerdown="startSplitDrag('bottom', $event)"
            />
          </template>

          <button
            v-for="(corner, index) in quad"
            :key="index"
            type="button"
            :aria-label="`${HANDLE_LABELS[index]} crop handle`"
            class="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-full border-2 border-indigo-600 bg-white shadow-sm transition-transform hover:scale-125 focus:outline-none focus:ring-2 focus:ring-indigo-500 active:cursor-grabbing"
            :style="{
              left: `${corner.x * 100}%`,
              top: `${corner.y * 100}%`
            }"
            @pointerdown="startHandleDrag(index, $event)"
          />
        </div>
      </div>
    </div>
  </section>
</template>
