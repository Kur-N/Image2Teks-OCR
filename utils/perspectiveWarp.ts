export interface QuadPoint {
  x: number
  y: number
}

export type Quad = [QuadPoint, QuadPoint, QuadPoint, QuadPoint]

function distance(a: QuadPoint, b: QuadPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

/**
 * Solves an 8x8 linear system A * x = b using Gaussian elimination with partial pivoting.
 */
function solveLinearSystem(matrix: number[][], rhs: number[]): number[] | null {
  const n = rhs.length
  const a = matrix.map((row, i) => [...row, rhs[i] ?? 0])

  for (let col = 0; col < n; col++) {
    let pivotRow = col
    let maxAbs = Math.abs(a[col]?.[col] ?? 0)

    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(a[row]?.[col] ?? 0)
      if (val > maxAbs) {
        maxAbs = val
        pivotRow = row
      }
    }

    if (maxAbs < 1e-10) {
      return null
    }

    if (pivotRow !== col) {
      const tmp = a[col]!
      a[col] = a[pivotRow]!
      a[pivotRow] = tmp
    }

    const pivotVal = a[col]![col]!
    for (let j = col; j <= n; j++) {
      a[col]![j] = a[col]![j]! / pivotVal
    }

    for (let row = 0; row < n; row++) {
      if (row === col) continue
      const factor = a[row]![col]!
      for (let j = col; j <= n; j++) {
        a[row]![j] = a[row]![j]! - factor * a[col]![j]!
      }
    }
  }

  return a.map((row) => row[n]!)
}

/**
 * Computes homography matrix mapping dst points -> src points (for inverse warping).
 * Returns [h0, h1, h2, h3, h4, h5, h6, h7] with h8 = 1.
 */
function computeHomography(dst: Quad, src: Quad): number[] | null {
  const matrix: number[][] = []
  const rhs: number[] = []

  for (let i = 0; i < 4; i++) {
    const u = dst[i].x
    const v = dst[i].y
    const x = src[i].x
    const y = src[i].y

    matrix.push([u, v, 1, 0, 0, 0, -u * x, -v * x])
    rhs.push(x)
    matrix.push([0, 0, 0, u, v, 1, -u * y, -v * y])
    rhs.push(y)
  }

  return solveLinearSystem(matrix, rhs)
}

/**
 * Warps a 4-point quad [TL, TR, BR, BL] from sourceCanvas into a straight rectangular canvas
 * using bilinear interpolation for crisp text edges.
 */
export function warpPerspective(sourceCanvas: HTMLCanvasElement, srcQuad: Quad): HTMLCanvasElement {
  const [tl, tr, br, bl] = srcQuad
  const outWidth = Math.max(1, Math.round(Math.max(distance(tl, tr), distance(bl, br))))
  const outHeight = Math.max(1, Math.round(Math.max(distance(tl, bl), distance(tr, br))))

  const outCanvas = document.createElement('canvas')
  outCanvas.width = outWidth
  outCanvas.height = outHeight

  const srcCtx = sourceCanvas.getContext('2d')
  const outCtx = outCanvas.getContext('2d')
  if (!srcCtx || !outCtx) return sourceCanvas

  const dstQuad: Quad = [
    { x: 0, y: 0 },
    { x: outWidth - 1, y: 0 },
    { x: outWidth - 1, y: outHeight - 1 },
    { x: 0, y: outHeight - 1 }
  ]

  const h = computeHomography(dstQuad, srcQuad)
  if (!h) return sourceCanvas

  const srcW = sourceCanvas.width
  const srcH = sourceCanvas.height
  const srcData = srcCtx.getImageData(0, 0, srcW, srcH).data
  const outImage = outCtx.createImageData(outWidth, outHeight)
  const outData = outImage.data

  const h0 = h[0]!
  const h1 = h[1]!
  const h2 = h[2]!
  const h3 = h[3]!
  const h4 = h[4]!
  const h5 = h[5]!
  const h6 = h[6]!
  const h7 = h[7]!

  for (let y = 0; y < outHeight; y++) {
    for (let x = 0; x < outWidth; x++) {
      const denom = h6 * x + h7 * y + 1
      const sx = (h0 * x + h1 * y + h2) / denom
      const sy = (h3 * x + h4 * y + h5) / denom
      const dstIdx = (y * outWidth + x) * 4

      if (sx < 0 || sy < 0 || sx >= srcW - 1 || sy >= srcH - 1) {
        outData[dstIdx] = 255
        outData[dstIdx + 1] = 255
        outData[dstIdx + 2] = 255
        outData[dstIdx + 3] = 255
        continue
      }

      const x0 = Math.floor(sx)
      const y0 = Math.floor(sy)
      const dx = sx - x0
      const dy = sy - y0
      const x1 = x0 + 1
      const y1 = y0 + 1

      const w00 = (1 - dx) * (1 - dy)
      const w10 = dx * (1 - dy)
      const w01 = (1 - dx) * dy
      const w11 = dx * dy

      const idx00 = (y0 * srcW + x0) * 4
      const idx10 = (y0 * srcW + x1) * 4
      const idx01 = (y1 * srcW + x0) * 4
      const idx11 = (y1 * srcW + x1) * 4

      for (let c = 0; c < 4; c++) {
        outData[dstIdx + c] = Math.round(
          (srcData[idx00 + c] ?? 0) * w00 +
          (srcData[idx10 + c] ?? 0) * w10 +
          (srcData[idx01 + c] ?? 0) * w01 +
          (srcData[idx11 + c] ?? 0) * w11
        )
      }
    }
  }

  outCtx.putImageData(outImage, 0, 0)
  return outCanvas
}
