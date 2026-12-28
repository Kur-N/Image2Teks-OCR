import { PSM, createWorker, type Line, type Worker } from 'tesseract.js'
import type { TextBlock } from '~/types/ocr'
import { useOcrStore } from '~/stores/useOcrStore'

let activeWorker: Worker | null = null
const RECOGNIZE_TIMEOUT_MS = 60_000

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms / 1000}s.`))
    }, ms)

    promise.then(
      (value) => {
        window.clearTimeout(timer)
        resolve(value)
      },
      (err) => {
        window.clearTimeout(timer)
        reject(err)
      }
    )
  })
}

function readImageDimensions(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight })
    }
    img.onerror = () => {
      reject(new Error('Failed to load image dimensions'))
    }
    img.src = url
  })
}

function mapLinesToBlocks(lines: Line[]): TextBlock[] {
  return lines
    .map((line, index): TextBlock | null => {
      const cleaned = line.text.trim()
      if (!cleaned) return null
      return {
        id: `block-${index + 1}`,
        originalText: cleaned,
        text: cleaned,
        bbox: {
          x0: line.bbox.x0,
          y0: line.bbox.y0,
          x1: line.bbox.x1,
          y1: line.bbox.y1
        },
        confidence: line.confidence
      }
    })
    .filter((block): block is TextBlock => block !== null)
}

export function useTesseract() {
  const store = useOcrStore()

  async function processImage(file: File, lang = 'eng'): Promise<void> {
    if (store.imageUrl.startsWith('blob:')) {
      URL.revokeObjectURL(store.imageUrl)
    }

    const objectUrl = URL.createObjectURL(file)
    store.setLastRequest(file, 'tesseract')
    store.setProcessing(true)
    store.setProgress(0)

    try {
      const { width, height } = await readImageDimensions(objectUrl)
      store.setImage(objectUrl, width, height)

      if (activeWorker) {
        await activeWorker.terminate()
        activeWorker = null
      }

      const worker = await createWorker(lang, 1, {
        logger: (message) => {
          if (typeof message.progress === 'number') {
            store.setProgress(message.progress * 100)
          }
        },
        errorHandler: (err) => {
          console.error('[useTesseract] Worker error:', err)
        }
      })

      activeWorker = worker

      await worker.setParameters({
        tessedit_pageseg_mode: PSM.AUTO,
        preserve_interword_spaces: '1'
      })

      const result = await withTimeout(
        worker.recognize(objectUrl),
        RECOGNIZE_TIMEOUT_MS,
        'Tesseract OCR recognition'
      )
      const blocks = mapLinesToBlocks(result.data.lines ?? [])
      store.setBlocks(blocks)
      store.setProgress(100)
    } catch (err: unknown) {
      store.setProgress(0)
      const message =
        err instanceof Error
          ? err.message
          : 'Tesseract OCR worker failed to process the image.'
      store.setError(message)
      console.error('[useTesseract] Tesseract OCR failed:', err)
    } finally {
      if (activeWorker) {
        await activeWorker.terminate()
        activeWorker = null
      }
      store.setProcessing(false)
    }
  }

  async function terminateWorker(): Promise<void> {
    if (activeWorker) {
      await activeWorker.terminate()
      activeWorker = null
    }
  }

  return {
    processImage,
    terminateWorker
  }
}
