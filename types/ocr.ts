export interface BoundingBox {
  x0: number
  y0: number
  x1: number
  y1: number
}

export interface Point {
  x: number
  y: number
}

export interface TextBlockMeta {
  no?: string
  date?: string
  rawBook?: string
  normalizedBook?: string
}

export interface TextBlock {
  id: string
  originalText: string
  text: string
  bbox: BoundingBox
  confidence?: number
  column?: 1 | 2
  meta?: TextBlockMeta
  isValidFormat?: boolean
}

export type MatchMode = 'highlight' | 'zoom'
export type OcrEngine = 'tesseract' | 'vision-llm'

export interface SplitDivider {
  topX: number    // normalized 0..1 along top edge
  bottomX: number // normalized 0..1 along bottom edge
}

export interface PreprocessingOptions {
  grayscale: boolean
  brightness: number
  contrast: number
  rotation: number
  adaptiveThreshold: boolean
  removeLines: boolean
  splitColumns: boolean
  splitDivider: SplitDivider
}

export interface VisionNoteEntry {
  column: 1 | 2
  no?: string
  date?: string
  reference: string
  bbox?: BoundingBox
}
