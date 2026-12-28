<script setup lang="ts">
import { computed } from 'vue'
import { useOcrStore } from '~/stores/useOcrStore'

const store = useOcrStore()

const naturalWidth = computed(() => store.imageSize.width)
const naturalHeight = computed(() => store.imageSize.height)

const viewBox = computed(() => {
  if (naturalWidth.value <= 0 || naturalHeight.value <= 0) return '0 0 1 1'
  return `0 0 ${naturalWidth.value} ${naturalHeight.value}`
})

const highlightRect = computed(() => {
  const block = store.activeBlock
  if (!block || naturalWidth.value <= 0 || naturalHeight.value <= 0) return null
  const { x0, y0, x1, y1 } = block.bbox
  return {
    x: x0,
    y: y0,
    width: Math.max(0, x1 - x0),
    height: Math.max(0, y1 - y0)
  }
})

const wrapperAspectStyle = computed(() => {
  if (naturalWidth.value <= 0 || naturalHeight.value <= 0) return {}
  return {
    aspectRatio: `${naturalWidth.value} / ${naturalHeight.value}`
  }
})

const transformStyle = computed(() => {
  const block = store.activeBlock
  if (
    store.matchType !== 'zoom' ||
    !block ||
    naturalWidth.value <= 0 ||
    naturalHeight.value <= 0
  ) {
    return {
      transform: 'scale(1) translate(0%, 0%)'
    }
  }

  const centerX = (block.bbox.x0 + block.bbox.x1) / 2
  const centerY = (block.bbox.y0 + block.bbox.y1) / 2
  const translateX = (0.5 - centerX / naturalWidth.value) * 100
  const translateY = (0.5 - centerY / naturalHeight.value) * 100

  return {
    transform: `scale(${store.currentZoomLevel}) translate(${translateX.toFixed(4)}%, ${translateY.toFixed(4)}%)`
  }
})
</script>

<template>
  <div class="relative flex h-full w-full items-center justify-center overflow-hidden bg-slate-100 p-4 dark:bg-slate-950">
    <p
      v-if="!store.imageUrl"
      class="text-sm text-slate-500 dark:text-slate-400"
    >
      No image loaded.
    </p>

    <div
      v-else
      class="relative inline-block max-h-[calc(100vh-5.5rem)] max-w-full origin-center transition-transform duration-300 ease-out"
      :style="[wrapperAspectStyle, transformStyle]"
    >
      <img
        :src="store.imageUrl"
        alt="Uploaded document preview"
        class="block h-full w-full select-none"
        draggable="false"
      >

      <svg
        v-if="naturalWidth > 0 && naturalHeight > 0"
        :viewBox="viewBox"
        preserveAspectRatio="none"
        class="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <rect
          v-if="highlightRect"
          :x="highlightRect.x"
          :y="highlightRect.y"
          :width="highlightRect.width"
          :height="highlightRect.height"
          fill="rgba(250, 204, 21, 0.30)"
          stroke="#eab308"
          stroke-width="2"
          vector-effect="non-scaling-stroke"
        />
      </svg>
    </div>
  </div>
</template>
