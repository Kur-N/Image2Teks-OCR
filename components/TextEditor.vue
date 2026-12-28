<script setup lang="ts">
import { nextTick, onMounted, watch } from 'vue'
import { useOcrStore } from '~/stores/useOcrStore'
import { validateBibleReference } from '~/utils/bibleValidator'

const store = useOcrStore()

const textareaMap = new Map<string, HTMLTextAreaElement>()

function setTextareaRef(id: string, el: Element | { $el?: Element } | null) {
  if (el instanceof HTMLTextAreaElement) {
    textareaMap.set(id, el)
  } else {
    textareaMap.delete(id)
  }
}

function resizeTextarea(el: HTMLTextAreaElement) {
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}

function resizeAll() {
  textareaMap.forEach((el) => resizeTextarea(el))
}

function handleInput(id: string, event: Event) {
  const el = event.target as HTMLTextAreaElement
  store.updateBlockText(id, el.value)
  if (store.ocrEngine === 'vision-llm') {
    const res = validateBibleReference(el.value)
    store.updateBlockValidation(id, res.isValidFormat, res.rawBook, res.normalizedBook)
  }
  resizeTextarea(el)
}

function handleFocus(id: string) {
  store.setActiveBlock(id)
}

onMounted(() => {
  void nextTick(resizeAll)
})

watch(
  () => store.blocks.length,
  () => {
    void nextTick(resizeAll)
  }
)
</script>

<template>
  <div class="h-full overflow-y-auto bg-white p-4 dark:bg-slate-900">
    <div
      v-if="store.blocks.length === 0"
      class="flex h-full items-center justify-center text-sm text-slate-500 dark:text-slate-400"
    >
      No text blocks extracted.
    </div>

    <div
      v-else
      class="space-y-1"
    >
      <div
        v-for="(block, index) in store.blocks"
        :key="block.id"
        class="group flex items-start gap-3 rounded-r-md border-l-2 px-3 py-1.5 transition-colors"
        :class="
          store.activeBlockId === block.id
            ? 'border-indigo-600 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/40'
            : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/50'
        "
        @click="store.setActiveBlock(block.id)"
      >
        <span class="mt-0.5 w-7 shrink-0 select-none text-right font-mono text-xs text-slate-400 dark:text-slate-500">
          {{ block.meta?.no || index + 1 }}
        </span>

        <div class="min-w-0 flex-1 space-y-1">
          <textarea
            :ref="(el) => setTextareaRef(block.id, el)"
            :value="block.text"
            rows="1"
            class="w-full resize-none overflow-hidden bg-transparent font-sans text-sm leading-relaxed tracking-normal text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
            :aria-label="`Line ${index + 1}`"
            @focus="handleFocus(block.id)"
            @input="handleInput(block.id, $event)"
          />

          <div
            v-if="block.column || block.meta?.date || typeof block.isValidFormat === 'boolean'"
            class="flex flex-wrap items-center gap-1.5 text-[11px]"
          >
            <span
              v-if="block.column"
              class="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              Col {{ block.column }}
            </span>

            <span
              v-if="block.meta?.date"
              class="rounded bg-slate-100 px-1.5 py-0.5 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
            >
              {{ block.meta.date }}
            </span>

            <span
              v-if="block.isValidFormat === true"
              class="rounded bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              Valid
            </span>

            <span
              v-else-if="block.isValidFormat === false"
              class="rounded bg-amber-50 px-1.5 py-0.5 font-medium text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
            >
              Check format
            </span>

            <span
              v-if="block.meta?.rawBook && block.meta?.normalizedBook && block.meta.rawBook !== block.meta.normalizedBook"
              class="rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
            >
              {{ block.meta.rawBook }} → {{ block.meta.normalizedBook }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
