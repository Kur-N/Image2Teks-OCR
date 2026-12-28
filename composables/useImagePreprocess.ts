import type { PreprocessingOptions } from '~/types/ocr'

/**
 * Applies adaptive mean thresholding using an integral image to remove uneven shadows
 * and ink bleed-through from ruled notebook pages.
 */
export function applyAdaptiveThreshold(
  sourceCanvas: HTMLCanvasElement,
  windowSize = 25,
  bias = 12
): HTMLCanvasElement {
  const width = sourceCanvas.width
  const height = sourceCanvas.height
  const srcCtx = sourceCanvas.getContext('2d')
  if (!srcCtx || width <= 0 || height <= 0) return sourceCanvas

  const imgData = srcCtx.getImageData(0, 0, width, height)
  const data = imgData.data

  const gray = new Uint8Array(width * height)
  for (let i = 0; i < width * height; i++) {
    const idx = i * 4
    const r = data[idx] ?? 0
    const g = data[idx + 1] ?? 0
    const b = data[idx + 2] ?? 0
    gray[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b)
  }

  // Build integral image with 1px zero padding
  const stride = width + 1
  const integral = new Uint32Array(stride * (height + 1))
  for (let y = 1; y <= height; y++) {
    let rowSum = 0
    for (let x = 1; x <= width; x++) {
      rowSum += gray[(y - 1) * width + (x - 1)] ?? 0
      integral[y * stride + x] = (integral[(y - 1) * stride + x] ?? 0) + rowSum
    }
  }

  const half = Math.max(2, Math.floor(windowSize / 2))
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - half)
    const y1 = Math.min(height, y + half + 1)
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - half)
      const x1 = Math.min(width, x + half + 1)
      const area = (x1 - x0) * (y1 - y0)
      const sum =
        (integral[y1 * stride + x1] ?? 0) -
        (integral[y0 * stride + x1] ?? 0) -
        (integral[y1 * stride + x0] ?? 0) +
        (integral[y0 * stride + x0] ?? 0)
      const mean = sum / area
      const val = (gray[y * width + x] ?? 0) < mean - bias ? 0 : 255

      const idx = (y * width + x) * 4
      data[idx] = val
      data[idx + 1] = val
      data[idx + 2] = val
      data[idx + 3] = 255
    }
  }

  srcCtx.putImageData(imgData, 0, 0)
  return sourceCanvas
}

/**
 * Removes long horizontal notebook lines using a horizontal run-length morphological filter.
 * Pixels belonging to continuous dark horizontal segments longer than `minRunRatio * width`
 * are whitened while preserving shorter handwritten strokes crossing the line.
 */
export function removeHorizontalLines(
  sourceCanvas: HTMLCanvasElement,
  minRunRatio = 0.22
): HTMLCanvasElement {
  const width = sourceCanvas.width
  const height = sourceCanvas.height
  const srcCtx = sourceCanvas.getContext('2d')
  if (!srcCtx || width <= 0 || height <= 0) return sourceCanvas

  const imgData = srcCtx.getImageData(0, 0, width, height)
  const data = imgData.data
  const minRun = Math.max(24, Math.floor(width * minRunRatio))

  // Detect dark pixels (works on grayscale or thresholded images)
  const isDark = new Uint8Array(width * height)
  for (let i = 0; i < width * height; i++) {
    const idx = i * 4
    const lum =
      0.299 * (data[idx] ?? 255) +
      0.587 * (data[idx + 1] ?? 255) +
      0.114 * (data[idx + 2] ?? 255)
    if (lum < 185) isDark[i] = 1
  }

  // Mark pixels belonging to long horizontal runs
  const lineMask = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    let x = 0
    while (x < width) {
      if (isDark[y * width + x] === 1) {
        const start = x
        while (x < width && isDark[y * width + x] === 1) x++
        if (x - start >= minRun) {
          for (let lx = start; lx < x; lx++) {
            lineMask[y * width + lx] = 1
          }
        }
      } else {
        x++
      }
    }
  }

  // Erase line pixels unless surrounded vertically by dark ink (preserve vertical letter strokes)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x
      if (lineMask[p] !== 1) continue

      const above = y > 2 ? (isDark[(y - 2) * width + x] ?? 0) : 0
      const below = y < height - 3 ? (isDark[(y + 2) * width + x] ?? 0) : 0
      if (above === 1 && below === 1) continue

      const idx = p * 4
      data[idx] = 255
      data[idx + 1] = 255
      data[idx + 2] = 255
    }
  }

  srcCtx.putImageData(imgData, 0, 0)
  return sourceCanvas
}

export interface SplitColumnsResult {
  left: HTMLCanvasElement
  right: HTMLCanvasElement
  topX: number
  bottomX: number
}

/**
 * Splits a canvas into Column 1 (left) and Column 2 (right) along an angled line
 * defined by normalized topX and bottomX (0..1), clipping each side onto a clean white canvas.
 */
export function splitIntoTwoColumns(
  sourceCanvas: HTMLCanvasElement,
  topXRatio = 0.5,
  bottomXRatio = 0.5
): SplitColumnsResult {
  const width = sourceCanvas.width
  const height = sourceCanvas.height
  const topX = Math.max(1, Math.min(width - 1, Math.round(width * topXRatio)))
  const bottomX = Math.max(1, Math.min(width - 1, Math.round(width * bottomXRatio)))

  const leftWidth = Math.max(1, Math.max(topX, bottomX))
  const left = document.createElement('canvas')
  left.width = leftWidth
  left.height = height
  const leftCtx = left.getContext('2d')
  if (leftCtx) {
    leftCtx.fillStyle = '#ffffff'
    leftCtx.fillRect(0, 0, leftWidth, height)
    leftCtx.save()
    leftCtx.beginPath()
    leftCtx.moveTo(0, 0)
    leftCtx.lineTo(topX, 0)
    leftCtx.lineTo(bottomX, height)
    leftCtx.lineTo(0, height)
    leftCtx.closePath()
    leftCtx.clip()
    leftCtx.drawImage(sourceCanvas, 0, 0)
    leftCtx.restore()
  }

  const rightStartX = Math.min(topX, bottomX)
  const rightWidth = Math.max(1, width - rightStartX)
  const right = document.createElement('canvas')
  right.width = rightWidth
  right.height = height
  const rightCtx = right.getContext('2d')
  if (rightCtx) {
    rightCtx.fillStyle = '#ffffff'
    rightCtx.fillRect(0, 0, rightWidth, height)
    rightCtx.save()
    rightCtx.beginPath()
    rightCtx.moveTo(topX - rightStartX, 0)
    rightCtx.lineTo(rightWidth, 0)
    rightCtx.lineTo(rightWidth, height)
    rightCtx.lineTo(bottomX - rightStartX, height)
    rightCtx.closePath()
    rightCtx.clip()
    rightCtx.drawImage(sourceCanvas, -rightStartX, 0)
    rightCtx.restore()
  }

  return { left, right, topX, bottomX }
}

export function applyPreprocessing(
  canvas: HTMLCanvasElement,
  options: Pick<PreprocessingOptions, 'adaptiveThreshold' | 'removeLines'>
): HTMLCanvasElement {
  if (options.adaptiveThreshold) {
    applyAdaptiveThreshold(canvas)
  }
  if (options.removeLines) {
    removeHorizontalLines(canvas)
  }
  return canvas
}

/**
 * Resizes a canvas so its longest side does not exceed `maxDimension` (default 1600px)
 * and compresses it to a JPEG Blob (default quality 0.8) for fast uploads.
 */
export function resizeAndCompressBlob(
  sourceCanvas: HTMLCanvasElement,
  maxDimension = 1600,
  quality = 0.8
): Promise<Blob> {
  const srcW = sourceCanvas.width
  const srcH = sourceCanvas.height
  const longest = Math.max(srcW, srcH)
  const scale = longest > maxDimension ? maxDimension / longest : 1

  const targetCanvas =
    scale < 1 ? document.createElement('canvas') : sourceCanvas

  if (scale < 1) {
    targetCanvas.width = Math.max(1, Math.round(srcW * scale))
    targetCanvas.height = Math.max(1, Math.round(srcH * scale))
    const ctx = targetCanvas.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height)
      ctx.drawImage(sourceCanvas, 0, 0, targetCanvas.width, targetCanvas.height)
    }
  }

  return new Promise((resolve, reject) => {
    targetCanvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob)
        } else {
          reject(new Error('Failed to compress image to JPEG Blob'))
        }
      },
      'image/jpeg',
      quality
    )
  })
}

export function useImagePreprocess() {
  return {
    applyAdaptiveThreshold,
    removeHorizontalLines,
    splitIntoTwoColumns,
    applyPreprocessing,
    resizeAndCompressBlob
  }
}
