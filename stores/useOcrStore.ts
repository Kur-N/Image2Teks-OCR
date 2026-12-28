import { defineStore } from 'pinia'
import type { MatchMode, OcrEngine, PreprocessingOptions, TextBlock } from '~/types/ocr'

export function defaultPreprocessingOptions(): PreprocessingOptions {
  return {
    grayscale: false,
    brightness: 100,
    contrast: 100,
    rotation: 0,
    adaptiveThreshold: false,
    removeLines: false,
    splitColumns: false,
    splitDivider: { topX: 0.5, bottomX: 0.5 }
  }
}

interface OcrState {
  rawImageUrl: string
  originalFile: File | null
  lastProcessedFile: File | null
  lastEngine: OcrEngine | null
  errorMessage: string | null
  imageUrl: string
  imageSize: { width: number; height: number }
  isProcessing: boolean
  progress: number
  ocrEngine: OcrEngine
  preprocessingOptions: PreprocessingOptions
  blocks: TextBlock[]
  activeBlockId: string | null
  isMatchingMode: boolean
  matchType: MatchMode
  initialZoomLevel: number
  currentZoomLevel: number
}

export const useOcrStore = defineStore('ocr', {
  state: (): OcrState => ({
    rawImageUrl: '',
    originalFile: null,
    lastProcessedFile: null,
    lastEngine: null,
    errorMessage: null,
    imageUrl: '',
    imageSize: { width: 0, height: 0 },
    isProcessing: false,
    progress: 0,
    ocrEngine: 'tesseract',
    preprocessingOptions: defaultPreprocessingOptions(),
    blocks: [],
    activeBlockId: null,
    isMatchingMode: false,
    matchType: 'highlight',
    initialZoomLevel: 2.0,
    currentZoomLevel: 1.0
  }),

  getters: {
    activeBlock(state): TextBlock | null {
      if (!state.activeBlockId) return null
      return state.blocks.find((block) => block.id === state.activeBlockId) ?? null
    },
    fullText(state): string {
      return state.blocks.map((block) => block.text).join('\n')
    }
  },

  actions: {
    setRawImage(url: string, file: File | null = null) {
      const isChanging = this.rawImageUrl !== url
      if (this.rawImageUrl && this.rawImageUrl.startsWith('blob:') && this.rawImageUrl !== url) {
        URL.revokeObjectURL(this.rawImageUrl)
      }
      this.rawImageUrl = url
      this.originalFile = file
      this.errorMessage = null
      if (isChanging) {
        this.blocks = []
        this.activeBlockId = null
        this.progress = 0
      }
    },

    setImage(url: string, width: number, height: number) {
      this.imageUrl = url
      this.imageSize = { width, height }
      this.blocks = []
      this.activeBlockId = null
      this.errorMessage = null
    },

    setError(message: string | null) {
      this.errorMessage = message
    },

    clearError() {
      this.errorMessage = null
    },

    setLastRequest(file: File | null, engine: OcrEngine | null) {
      this.lastProcessedFile = file
      this.lastEngine = engine
    },

    setOcrEngine(engine: OcrEngine) {
      this.ocrEngine = engine
    },

    updatePreprocessing(partial: Partial<PreprocessingOptions>) {
      this.preprocessingOptions = {
        ...this.preprocessingOptions,
        ...partial
      }
    },

    resetPreprocessing() {
      this.preprocessingOptions = defaultPreprocessingOptions()
    },

    setBlocks(blocks: TextBlock[]) {
      this.blocks = blocks
    },

    updateBlockText(id: string, newText: string) {
      const target = this.blocks.find((block) => block.id === id)
      if (target) {
        target.text = newText
      }
    },

    updateBlockValidation(
      id: string,
      isValidFormat: boolean,
      rawBook?: string,
      normalizedBook?: string
    ) {
      const target = this.blocks.find((block) => block.id === id)
      if (target) {
        target.isValidFormat = isValidFormat
        target.meta = {
          ...target.meta,
          rawBook,
          normalizedBook
        }
      }
    },

    setActiveBlock(id: string | null) {
      this.activeBlockId = id
      if (id !== null && this.isMatchingMode && this.matchType === 'zoom') {
        this.currentZoomLevel = this.initialZoomLevel
      }
    },

    toggleMatchingMode(status?: boolean) {
      this.isMatchingMode = typeof status === 'boolean' ? status : !this.isMatchingMode
    },

    setMatchType(type: MatchMode) {
      this.matchType = type
      if (type === 'highlight') {
        this.currentZoomLevel = 1.0
      } else if (type === 'zoom' && this.activeBlockId !== null) {
        this.currentZoomLevel = this.initialZoomLevel
      }
    },

    setZoomLevel(level: number) {
      const clamped = Math.min(5.0, Math.max(1.0, level))
      this.currentZoomLevel = Number(clamped.toFixed(2))
    },

    setProcessing(status: boolean) {
      this.isProcessing = status
      if (status) {
        this.errorMessage = null
      }
    },

    setProgress(progress: number) {
      this.progress = Math.min(100, Math.max(0, Math.round(progress)))
    }
  }
})
