<script setup lang="ts">
import { useOcrStore } from '~/stores/useOcrStore'
import type { MatchMode } from '~/types/ocr'

const store = useOcrStore()

function exitMatchingMode() {
  store.toggleMatchingMode(false)
}

function selectMatchType(type: MatchMode) {
  store.setMatchType(type)
}

function onZoomInput(event: Event) {
  const input = event.target as HTMLInputElement
  const value = Number.parseFloat(input.value)
  if (!Number.isNaN(value)) {
    store.setZoomLevel(value)
  }
}
</script>

<template>
  <DashboardView v-if="!store.isMatchingMode" />

  <div
    v-else
    class="flex h-screen flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100"
  >
    <header class="grid h-14 shrink-0 grid-cols-3 items-center border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900">
      <div class="flex items-center">
        <button
          type="button"
          class="rounded-md px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-slate-300 dark:hover:bg-slate-800"
          @click="exitMatchingMode"
        >
          Exit
        </button>
      </div>

      <div class="flex justify-center">
        <div
          role="group"
          aria-label="Matching mode"
          class="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800"
        >
          <button
            type="button"
            class="rounded-md px-3 py-1 text-sm font-medium transition-colors"
            :class="
              store.matchType === 'highlight'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            "
            @click="selectMatchType('highlight')"
          >
            Highlight
          </button>
          <button
            type="button"
            class="rounded-md px-3 py-1 text-sm font-medium transition-colors"
            :class="
              store.matchType === 'zoom'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            "
            @click="selectMatchType('zoom')"
          >
            Zoom
          </button>
        </div>
      </div>

      <div class="flex items-center justify-end gap-2">
        <template v-if="store.matchType === 'zoom'">
          <label
            for="zoom-slider"
            class="text-xs font-medium text-slate-500 dark:text-slate-400"
          >
            {{ store.currentZoomLevel.toFixed(1) }}x
          </label>
          <input
            id="zoom-slider"
            type="range"
            min="1"
            max="5"
            step="0.1"
            :value="store.currentZoomLevel"
            class="h-1.5 w-28 cursor-pointer accent-indigo-600 dark:accent-indigo-500"
            @input="onZoomInput"
          >
        </template>
      </div>
    </header>

    <main class="grid min-h-0 flex-1 grid-cols-2 divide-x divide-slate-200 dark:divide-slate-800">
      <section class="min-h-0 overflow-hidden">
        <TextEditor />
      </section>
      <section class="min-h-0 overflow-hidden">
        <ImageMatcher />
      </section>
    </main>
  </div>
</template>
