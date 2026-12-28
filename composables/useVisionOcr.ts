import type { TextBlock, VisionNoteEntry } from '~/types/ocr'
import { useOcrStore } from '~/stores/useOcrStore'
import { validateBibleReference } from '~/utils/bibleValidator'
import { useImagePreprocess } from '~/composables/useImagePreprocess'

interface VisionApiResponse {
  entries: VisionNoteEntry[]
  provider: string
  warning?: string
}

interface CachedColumnBlob {
  column: 1 | 2
  blob: Blob
}

interface CachedVisionRequest {
  blobs: CachedColumnBlob[]
  imageWidth: number
  imageHeight: number
  splitColumns: boolean
}

let lastVisionRequest: CachedVisionRequest | null = null

function formatVisionError(err: unknown): string {
  const fetchErr = err as {
    statusCode?: number
    status?: number
    statusMessage?: string
    name?: string
    message?: string
    response?: { status?: number }
  }
  const status = fetchErr?.statusCode ?? fetchErr?.status ?? fetchErr?.response?.status
  if (status === 429) {
    return 'Rate limit exceeded (HTTP 429). Please wait a moment and click Retry.'
  }
  if (fetchErr?.name === 'AbortError' || fetchErr?.message?.toLowerCase().includes('timeout')) {
    return 'Request timed out. Click Retry to try again.'
  }
  return fetchErr?.statusMessage || fetchErr?.message || 'Vision OCR request failed.'
}

function loadFileToCanvas(file: File): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        URL.revokeObjectURL(url)
        reject(new Error('Failed to create 2D canvas context'))
        return
      }
      ctx.drawImage(img, 0, 0)
      URL.revokeObjectURL(url)
      resolve(canvas)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Failed to load image for Vision OCR'))
    }
    img.src = url
  })
}

async function uploadColumnBlob(
  blob: Blob,
  column: 1 | 2
): Promise<VisionApiResponse> {
  const formData = new FormData()
  formData.append('image', blob, `column-${column}.jpg`)
  formData.append('column', String(column))

  return $fetch<VisionApiResponse>('/api/ocr-vision', {
    method: 'POST',
    body: formData,
    timeout: 45000
  })
}

function mapEntriesToBlocks(
  entries: VisionNoteEntry[],
  imageWidth: number,
  imageHeight: number,
  splitColumns: boolean
): TextBlock[] {
  const count = Math.max(1, entries.length)
  return entries.map((entry, index): TextBlock => {
    const validation = validateBibleReference(entry.reference)
    const col: 1 | 2 = entry.column === 2 ? 2 : 1

    const colX0 = splitColumns ? (col === 1 ? 0 : Math.round(imageWidth / 2)) : 0
    const colX1 = splitColumns
      ? col === 1
        ? Math.round(imageWidth / 2)
        : imageWidth
      : imageWidth

    const rowHeight = imageHeight / count
    const fallbackBbox = {
      x0: colX0,
      y0: Math.round(index * rowHeight),
      x1: colX1,
      y1: Math.round((index + 1) * rowHeight)
    }

    return {
      id: `block-${index + 1}`,
      originalText: entry.reference,
      text: validation.normalizedReference,
      bbox: entry.bbox ?? fallbackBbox,
      column: col,
      isValidFormat: validation.isValidFormat,
      meta: {
        no: entry.no,
        date: entry.date,
        rawBook: validation.rawBook,
        normalizedBook: validation.normalizedBook
      }
    }
  })
}

export function useVisionOcr() {
  const store = useOcrStore()
  const { splitIntoTwoColumns, resizeAndCompressBlob } = useImagePreprocess()

  async function executeCachedRequest(
    cached: CachedVisionRequest
  ): Promise<string | undefined> {
    const responses = await Promise.all(
      cached.blobs.map((item) => uploadColumnBlob(item.blob, item.column))
    )

    const entries: VisionNoteEntry[] = []
    let warning: string | undefined
    for (const res of responses) {
      entries.push(...res.entries)
      if (!warning && res.warning) warning = res.warning
    }

    const blocks = mapEntriesToBlocks(
      entries,
      cached.imageWidth,
      cached.imageHeight,
      cached.splitColumns
    )
    store.setBlocks(blocks)
    store.setProgress(100)
    return warning
  }

  async function processImageWithVision(file: File): Promise<string | undefined> {
    if (store.imageUrl.startsWith('blob:')) {
      URL.revokeObjectURL(store.imageUrl)
    }

    const objectUrl = URL.createObjectURL(file)
    store.setLastRequest(file, 'vision-llm')
    store.setProcessing(true)
    store.setProgress(10)

    try {
      const canvas = await loadFileToCanvas(file)
      store.setImage(objectUrl, canvas.width, canvas.height)
      store.setProgress(25)

      let blobs: CachedColumnBlob[]
      if (store.preprocessingOptions.splitColumns) {
        const { topX, bottomX } = store.preprocessingOptions.splitDivider
        const { left, right } = splitIntoTwoColumns(canvas, topX, bottomX)
        const [leftBlob, rightBlob] = await Promise.all([
          resizeAndCompressBlob(left),
          resizeAndCompressBlob(right)
        ])
        blobs = [
          { column: 1, blob: leftBlob },
          { column: 2, blob: rightBlob }
        ]
      } else {
        const compressedBlob = await resizeAndCompressBlob(canvas)
        blobs = [{ column: 1, blob: compressedBlob }]
      }

      lastVisionRequest = {
        blobs,
        imageWidth: canvas.width,
        imageHeight: canvas.height,
        splitColumns: store.preprocessingOptions.splitColumns
      }

      store.setProgress(45)
      return await executeCachedRequest(lastVisionRequest)
    } catch (err) {
      store.setError(formatVisionError(err))
      return undefined
    } finally {
      store.setProcessing(false)
    }
  }

  async function retryLastRequest(): Promise<string | undefined> {
    if (!lastVisionRequest) {
      if (store.lastProcessedFile) {
        return processImageWithVision(store.lastProcessedFile)
      }
      store.setError('No previous request to retry.')
      return undefined
    }

    store.setProcessing(true)
    store.setProgress(45)

    try {
      return await executeCachedRequest(lastVisionRequest)
    } catch (err) {
      store.setError(formatVisionError(err))
      return undefined
    } finally {
      store.setProcessing(false)
    }
  }

  return {
    processImageWithVision,
    retryLastRequest
  }
}
