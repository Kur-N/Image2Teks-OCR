export const INDONESIAN_BIBLE_BOOKS: readonly string[] = [
  // Perjanjian Lama (39)
  'Kejadian',
  'Keluaran',
  'Imamat',
  'Bilangan',
  'Ulangan',
  'Yosua',
  'Hakim-Hakim',
  'Rut',
  '1 Samuel',
  '2 Samuel',
  '1 Raja-Raja',
  '2 Raja-Raja',
  '1 Tawarikh',
  '2 Tawarikh',
  'Ezra',
  'Nehemia',
  'Ester',
  'Ayub',
  'Mazmur',
  'Amsal',
  'Pengkhotbah',
  'Kidung Agung',
  'Yesaya',
  'Yeremia',
  'Ratapan',
  'Yehezkiel',
  'Daniel',
  'Hosea',
  'Yoel',
  'Amos',
  'Obaja',
  'Yunus',
  'Mikha',
  'Nahum',
  'Habakuk',
  'Zefanya',
  'Hagai',
  'Zakharia',
  'Maleakhi',
  // Perjanjian Baru (27)
  'Matius',
  'Markus',
  'Lukas',
  'Yohanes',
  'Kisah Para Rasul',
  'Roma',
  '1 Korintus',
  '2 Korintus',
  'Galatia',
  'Efesus',
  'Filipi',
  'Kolose',
  '1 Tesalonika',
  '2 Tesalonika',
  '1 Timotius',
  '2 Timotius',
  'Titus',
  'Filemon',
  'Ibrani',
  'Yakobus',
  '1 Petrus',
  '2 Petrus',
  '1 Yohanes',
  '2 Yohanes',
  '3 Yohanes',
  'Yudas',
  'Wahyu'
] as const

const BOOK_ALIASES: Record<string, string> = {
  kej: 'Kejadian',
  kel: 'Keluaran',
  im: 'Imamat',
  bil: 'Bilangan',
  ul: 'Ulangan',
  yos: 'Yosua',
  hak: 'Hakim-Hakim',
  '1 sam': '1 Samuel',
  '2 sam': '2 Samuel',
  '1 raj': '1 Raja-Raja',
  '2 raj': '2 Raja-Raja',
  '1 taw': '1 Tawarikh',
  '2 taw': '2 Tawarikh',
  neh: 'Nehemia',
  est: 'Ester',
  mzm: 'Mazmur',
  ams: 'Amsal',
  pkh: 'Pengkhotbah',
  kid: 'Kidung Agung',
  yes: 'Yesaya',
  yer: 'Yeremia',
  rat: 'Ratapan',
  yeh: 'Yehezkiel',
  dan: 'Daniel',
  hos: 'Hosea',
  mat: 'Matius',
  mrk: 'Markus',
  luk: 'Lukas',
  yoh: 'Yohanes',
  kis: 'Kisah Para Rasul',
  kpr: 'Kisah Para Rasul',
  rm: 'Roma',
  '1 kor': '1 Korintus',
  '2 kor': '2 Korintus',
  gal: 'Galatia',
  ef: 'Efesus',
  epesus: 'Efesus',
  flp: 'Filipi',
  fil: 'Filipi',
  kol: 'Kolose',
  '1 tes': '1 Tesalonika',
  '2 tes': '2 Tesalonika',
  '1 tim': '1 Timotius',
  '2 tim': '2 Timotius',
  tit: 'Titus',
  flm: 'Filemon',
  ibr: 'Ibrani',
  yak: 'Yakobus',
  '1 ptr': '1 Petrus',
  '2 ptr': '2 Petrus',
  '1 yoh': '1 Yohanes',
  '2 yoh': '2 Yohanes',
  '3 yoh': '3 Yohanes',
  yud: 'Yudas',
  why: 'Wahyu'
}

export function levenshteinDistance(a: string, b: string): number {
  const s = a.toLowerCase()
  const t = b.toLowerCase()
  const m = s.length
  const n = t.length

  if (m === 0) return n
  if (n === 0) return m

  const prev = new Array<number>(n + 1)
  const curr = new Array<number>(n + 1)

  for (let j = 0; j <= n; j++) prev[j] = j

  for (let i = 1; i <= m; i++) {
    curr[0] = i
    for (let j = 1; j <= n; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1
      curr[j] = Math.min(
        (prev[j] ?? 0) + 1,
        (curr[j - 1] ?? 0) + 1,
        (prev[j - 1] ?? 0) + cost
      )
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j] ?? 0
  }

  return prev[n] ?? m
}

export interface BookMatchResult {
  rawBook: string
  normalizedBook: string | null
  distance: number
}

export function normalizeBookName(rawInput: string): BookMatchResult {
  const cleaned = rawInput.trim().replace(/\.$/, '')
  if (!cleaned) {
    return { rawBook: rawInput, normalizedBook: null, distance: Infinity }
  }

  const lower = cleaned.toLowerCase()

  const exact = INDONESIAN_BIBLE_BOOKS.find((b) => b.toLowerCase() === lower)
  if (exact) {
    return { rawBook: cleaned, normalizedBook: exact, distance: 0 }
  }

  const alias = BOOK_ALIASES[lower]
  if (alias) {
    return { rawBook: cleaned, normalizedBook: alias, distance: 0 }
  }

  let bestBook: string | null = null
  let bestDistance = Infinity

  for (const book of INDONESIAN_BIBLE_BOOKS) {
    const dist = levenshteinDistance(lower, book.toLowerCase())
    if (dist < bestDistance) {
      bestDistance = dist
      bestBook = book
    }
  }

  const maxAllowed = Math.max(2, Math.floor(cleaned.length * 0.35))
  if (bestBook && bestDistance <= maxAllowed) {
    return { rawBook: cleaned, normalizedBook: bestBook, distance: bestDistance }
  }

  return { rawBook: cleaned, normalizedBook: null, distance: bestDistance }
}

// Matches e.g.:
// "Amsal 15:29, 33"
// "Mazmur 46:2-3"
// "1 Korintus 13:4-8, 13"
// "Kisah Para Rasul 2:1-4"
// "Yohanes 3:16"
const REFERENCE_REGEX =
  /^((?:[1-3]\s+)?[A-Za-z][A-Za-z\s-]*?)\s+(\d{1,3}:\d{1,3}(?:\s*[-–]\s*\d{1,3})?(?:\s*,\s*\d{1,3}(?:\s*[-–]\s*\d{1,3})?)*)$/

export interface BibleValidationResult {
  isValidFormat: boolean
  rawBook?: string
  normalizedBook?: string
  versePart?: string
  normalizedReference: string
}

export function validateBibleReference(text: string): BibleValidationResult {
  const trimmed = text.trim()
  const match = REFERENCE_REGEX.exec(trimmed)
  if (!match) {
    return {
      isValidFormat: false,
      normalizedReference: trimmed
    }
  }

  const rawBook = (match[1] ?? '').trim()
  const versePart = (match[2] ?? '').replace(/\s+/g, ' ').replace(/–/g, '-').trim()
  const bookMatch = normalizeBookName(rawBook)

  if (!bookMatch.normalizedBook) {
    return {
      isValidFormat: false,
      rawBook,
      versePart,
      normalizedReference: trimmed
    }
  }

  return {
    isValidFormat: true,
    rawBook,
    normalizedBook: bookMatch.normalizedBook,
    versePart,
    normalizedReference: `${bookMatch.normalizedBook} ${versePart}`
  }
}
