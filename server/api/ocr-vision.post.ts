import type { VisionNoteEntry } from '~/types/ocr'

interface VisionResponse {
  entries: VisionNoteEntry[]
  provider: string
  warning?: string
}

interface GenerateContentPart {
  text?: string
}

interface GenerateContentCandidate {
  content?: {
    parts?: GenerateContentPart[]
  }
}

interface GenerateContentResponse {
  candidates?: GenerateContentCandidate[]
}

function extractTextFromGenerateContent(response: GenerateContentResponse): string {
  const parts = response.candidates?.[0]?.content?.parts
  if (Array.isArray(parts)) {
    const textParts = parts
      .filter((part) => typeof part.text === 'string')
      .map((part) => part.text as string)
    if (textParts.length > 0) {
      return textParts.join('\n')
    }
  }
  return '[]'
}

const VISION_TIMEOUT_MS = 60_000
let requestCounter = 0

interface FetchErrorShape {
  name?: string
  statusCode?: number
  status?: number
  statusText?: string
  message?: string
  data?: unknown
  response?: { status?: number; statusText?: string; _data?: unknown }
  cause?: { code?: string; name?: string; message?: string }
}

function getUpstreamError(err: unknown): {
  statusCode: number
  statusMessage: string
  responseBody: unknown
} {
  const fetchErr = err as FetchErrorShape | null
  const status = fetchErr?.statusCode ?? fetchErr?.status ?? fetchErr?.response?.status
  const rawMessage = fetchErr?.message ?? fetchErr?.cause?.message ?? ''
  const errName = fetchErr?.name ?? fetchErr?.cause?.name ?? ''
  const errCode = fetchErr?.cause?.code ?? ''
  const responseBody = fetchErr?.data ?? fetchErr?.response?._data ?? null

  if (status === 429) {
    return {
      statusCode: 429,
      statusMessage: 'Vision API rate limit exceeded (HTTP 429). Please wait a moment and try again.',
      responseBody
    }
  }

  if (
    errName === 'AbortError' ||
    errName === 'TimeoutError' ||
    /timeout|aborted/i.test(rawMessage)
  ) {
    return {
      statusCode: 504,
      statusMessage: `Vision API request timed out after ${VISION_TIMEOUT_MS / 1000}s. Try cropping or reducing image size.`,
      responseBody
    }
  }

  if (
    !status ||
    ['ECONNREFUSED', 'ENOTFOUND', 'ECONNRESET', 'ETIMEDOUT'].includes(errCode) ||
    /fetch failed|network/i.test(rawMessage)
  ) {
    return {
      statusCode: 502,
      statusMessage: `Network error calling Vision API: ${rawMessage || errCode || 'Unable to reach endpoint.'}`,
      responseBody
    }
  }

  return {
    statusCode: status >= 400 ? status : 502,
    statusMessage: rawMessage || 'Failed to call Gemini Interactions API.',
    responseBody
  }
}

export default defineEventHandler(async (event): Promise<VisionResponse> => {
  const parts = await readMultipartFormData(event)
  if (!parts || parts.length === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Missing multipart FormData payload'
    })
  }

  const imagePart = parts.find((part) => part.name === 'image' && part.data?.length)
  const columnPart = parts.find((part) => part.name === 'column')
  const widthPart = parts.find((part) => part.name === 'width')
  const heightPart = parts.find((part) => part.name === 'height')

  if (!imagePart) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Missing image file in FormData'
    })
  }

  const requestId = ++requestCounter
  const column: 1 | 2 = columnPart?.data?.toString('utf8') === '2' ? 2 : 1
  const width = widthPart?.data?.toString('utf8') || 'unknown'
  const height = heightPart?.data?.toString('utf8') || 'unknown'
  const mimeType = imagePart.type || 'image/jpeg'
  const imageBytes = imagePart.data.length
  const imageBase64 = imagePart.data.toString('base64')

  const config = useRuntimeConfig(event)
  const apiKey = config.visionApiKey || ''

  if (apiKey) {
    const baseUrl = (
      config.visionApiUrl || 'https://generativelanguage.googleapis.com/v1beta/models'
    ).replace(/\/+$/, '')
    const model = config.visionModel || 'gemini-3.5-flash-lite'
    const endpoint = baseUrl.endsWith(':generateContent')
      ? baseUrl
      : `${baseUrl}/${model}:generateContent`

    const prompt = [
      'Extract all handwritten Indonesian Bible note rows from this ruled notebook image.',
      'Return ONLY a JSON array of objects with shape:',
      '[{ "column": 1 | 2, "no": "string", "date": "string", "reference": "Book Chapter:Verse", "bbox": { "x0": number, "y0": number, "x1": number, "y1": number } }]',
      'For bbox, return normalized coordinates in range 0 to 1000 relative to THIS image width and height (0,0 is top-left, 1000,1000 is bottom-right), tightly wrapping each row.',
      `Default column value to ${column} if single column.`
    ].join(' ')

    const startedAt = Date.now()
    console.info('[ocr-vision] Sending request', {
      requestId,
      column,
      model,
      endpoint,
      mimeType,
      dimensions: `${width}x${height}`,
      imageBytes,
      imageKB: Math.round(imageBytes / 1024),
      base64Length: imageBase64.length
    })

    const controller = new AbortController()
    const timeoutId = setTimeout(() => {
      controller.abort()
    }, VISION_TIMEOUT_MS)

    let response: GenerateContentResponse
    try {
      response = await $fetch<GenerateContentResponse>(endpoint, {
        method: 'POST',
        signal: controller.signal,
        retry: 0,
        headers: {
          'x-goog-api-key': apiKey,
          'Content-Type': 'application/json'
        },
        body: {
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: imageBase64
                  }
                }
              ]
            }
          ]
        }
      })
      console.info('[ocr-vision] Success', {
        requestId,
        column,
        model,
        elapsedMs: Date.now() - startedAt
      })
    } catch (err: unknown) {
      const mapped = getUpstreamError(err)
      const fetchErr = err as FetchErrorShape | null
      console.error('[ocr-vision] Gemini API error', {
        requestId,
        column,
        model,
        endpoint,
        elapsedMs: Date.now() - startedAt,
        abortedByTimeout: controller.signal.aborted,
        httpStatus: fetchErr?.statusCode ?? fetchErr?.status ?? fetchErr?.response?.status ?? null,
        mappedStatus: mapped.statusCode,
        errorMessage: mapped.statusMessage,
        responseBody: mapped.responseBody,
        cause: fetchErr?.cause ?? null
      })
      throw createError({
        statusCode: mapped.statusCode,
        statusMessage: mapped.statusMessage
      })
    } finally {
      clearTimeout(timeoutId)
    }

    const rawContent = extractTextFromGenerateContent(response)
    const jsonMatch = rawContent.match(/\[[\s\S]*\]/)
    let parsed: unknown = []
    try {
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : '[]')
    } catch {
      parsed = []
    }

    return {
      entries: Array.isArray(parsed)
        ? (parsed as VisionNoteEntry[]).map((item) => ({
            column: item.column === 2 ? 2 : column,
            no: item.no,
            date: item.date,
            reference: String(item.reference ?? '').trim(),
            bbox: item.bbox
          }))
        : [],
      provider: model
    }
  }

  return {
    entries: [
      {
        column,
        no: '1',
        date: '12/05',
        reference: 'Epesus 2:8-9'
      },
      {
        column,
        no: '2',
        date: '13/05',
        reference: 'Amsal 15:29, 33'
      },
      {
        column,
        no: '3',
        date: '14/05',
        reference: 'Mazmur 46:2-3'
      }
    ],
    provider: 'stub',
    warning: 'Set NUXT_VISION_API_KEY in .env to enable live Gemini Vision extraction.'
  }
})
