export const LETTER = 1 << 0
export const UPPERCASE = 1 << 1
export const LOWERCASE = 1 << 2
export const NUMBER = 1 << 3
export const SEPARATOR = 1 << 4
const MARK = 1 << 5

const UNICODE_LETTER = /\p{L}/u
const UNICODE_UPPERCASE = /[\p{Lu}\p{Lt}]/u
const UNICODE_LOWERCASE = /\p{Ll}/u
const UNICODE_NUMBER = /\p{N}/u
const UNICODE_MARK = /\p{M}/u

/** 128-byte ASCII character classification table for O(1) lookup. */
export const ASCII_CHAR_TYPE = /* @__PURE__ */ (() => {
  const table = new Uint8Array(128)
  table[0x20] = SEPARATOR // space
  table[0x2D] = SEPARATOR // -
  table[0x2E] = SEPARATOR // .
  table[0x2F] = SEPARATOR // /
  table[0x5F] = SEPARATOR // _
  for (let c = 0x30; c <= 0x39; c++) table[c] = NUMBER
  for (let c = 0x41; c <= 0x5A; c++) table[c] = LETTER | UPPERCASE
  for (let c = 0x61; c <= 0x7A; c++) table[c] = LETTER | LOWERCASE
  return table
})()

function getCharacterWidth(input: string, index: number, end: number): number {
  const codeUnit = input.charCodeAt(index)

  return codeUnit >= 0xD800
    && codeUnit <= 0xDBFF
    && index + 1 < end
    && input.charCodeAt(index + 1) >= 0xDC00
    && input.charCodeAt(index + 1) <= 0xDFFF
    ? 2
    : 1
}

function getNonAsciiCharacterType(input: string, index: number, codeUnit: number): number {
  // Fast paths for exact Unicode blocks (verified against /\p{...}/u).
  if (codeUnit >= 0x0300 && codeUnit <= 0x036F) {
    return MARK
  }
  if (codeUnit >= 0x0410 && codeUnit <= 0x042F) {
    return LETTER | UPPERCASE
  }
  if (codeUnit >= 0x0430 && codeUnit <= 0x044F) {
    return LETTER | LOWERCASE
  }
  if (
    (codeUnit >= 0x00C0 && codeUnit <= 0x00D6)
    || (codeUnit >= 0x00D8 && codeUnit <= 0x00DE)
    || (codeUnit >= 0x0391 && codeUnit <= 0x03A1)
    || (codeUnit >= 0x03A3 && codeUnit <= 0x03AB)
  ) {
    return LETTER | UPPERCASE
  }
  if (
    (codeUnit >= 0x00DF && codeUnit <= 0x00F6)
    || (codeUnit >= 0x00F8 && codeUnit <= 0x00FF)
    || (codeUnit >= 0x03B1 && codeUnit <= 0x03CB)
  ) {
    return LETTER | LOWERCASE
  }

  const character = String.fromCodePoint(input.codePointAt(index)!)

  if (UNICODE_LETTER.test(character)) {
    if (UNICODE_UPPERCASE.test(character)) {
      return LETTER | UPPERCASE
    }
    if (UNICODE_LOWERCASE.test(character)) {
      return LETTER | LOWERCASE
    }

    return LETTER
  }

  if (UNICODE_NUMBER.test(character)) {
    return NUMBER
  }

  return UNICODE_MARK.test(character) ? MARK : 0
}

function getCharacterType(input: string, index: number, end: number): number {
  if (index >= end) {
    return 0
  }

  const codeUnit = input.charCodeAt(index)
  return codeUnit <= 0x7F
    ? ASCII_CHAR_TYPE[codeUnit]!
    : getNonAsciiCharacterType(input, index, codeUnit)
}

function getNextBoundaryType(
  input: string,
  index: number,
  end: number,
  type: number
): number {
  while ((type & MARK) !== 0) {
    index += getCharacterWidth(input, index, end)
    type = getCharacterType(input, index, end)
  }

  return type
}

export function isWordBoundary(
  previousType: number,
  currentType: number,
  nextType: number
): boolean {
  return (
    ((previousType & (LOWERCASE | NUMBER)) !== 0
      && (currentType & UPPERCASE) !== 0)
    || ((previousType & UPPERCASE) !== 0
      && (currentType & UPPERCASE) !== 0
      && (nextType & LOWERCASE) !== 0)
    || ((previousType & LETTER) !== 0
      && (currentType & NUMBER) !== 0)
    || ((previousType & NUMBER) !== 0
      && (currentType & LETTER) !== 0)
  )
}

/**
 * Split a string into words in one pass.
 *
 * Handles camelCase, PascalCase, acronyms, separators, Unicode case
 * boundaries, and letter/number boundaries without allocating intermediate
 * replacement strings.
 */
export function split(input: string): string[] {
  if (typeof input !== 'string') {
    throw new TypeError('Expected the input to be a string')
  }

  const len = input.length
  if (len === 0) {
    return []
  }

  let leadingEnd = 0

  while (
    leadingEnd < len
    && (input.charCodeAt(leadingEnd) === 0x5F
      || input.charCodeAt(leadingEnd) === 0x24)
  ) {
    leadingEnd++
  }

  let trailingStart = len

  while (
    trailingStart > 0
    && (input.charCodeAt(trailingStart - 1) === 0x5F
      || input.charCodeAt(trailingStart - 1) === 0x24)
  ) {
    trailingStart--
  }

  const leadingLength = leadingEnd
  const trailingLength = len - trailingStart

  if (
    leadingLength > 0
    && trailingLength > 0
    && leadingLength + trailingLength >= len
  ) {
    return [input]
  }

  const words: string[] = []
  let index = leadingEnd
  let wordStart = leadingEnd
  let previousType = 0
  let currentType = 0

  // Fast inline ASCII loop: avoids substring allocation and width/mark checks
  // until a non-ASCII code unit is encountered.
  if (index < trailingStart) {
    const firstCode = input.charCodeAt(index)
    if (firstCode <= 0x7F) {
      currentType = ASCII_CHAR_TYPE[firstCode]!
      while (index < trailingStart) {
        const nextIndex = index + 1
        if ((currentType & SEPARATOR) !== 0) {
          if (wordStart < index) {
            words.push(input.slice(wordStart, index))
          }
          wordStart = nextIndex
          previousType = 0
          index = nextIndex
          if (index >= trailingStart) break
          const c = input.charCodeAt(index)
          if (c > 0x7F) {
            currentType = getNonAsciiCharacterType(input, index, c)
            break
          }
          currentType = ASCII_CHAR_TYPE[c]!
          continue
        }

        let nextType = 0
        if (nextIndex < trailingStart) {
          const nextCode = input.charCodeAt(nextIndex)
          if (nextCode > 0x7F) {
            break
          }
          nextType = ASCII_CHAR_TYPE[nextCode]!
        }

        if (
          wordStart < index
          && isWordBoundary(previousType, currentType, nextType)
        ) {
          words.push(input.slice(wordStart, index))
          wordStart = index
        }

        previousType = currentType
        index = nextIndex
        currentType = nextType
      }
    } else {
      currentType = getNonAsciiCharacterType(input, index, firstCode)
    }
  }

  // General Unicode loop (handles surrogate pairs and combining marks).
  for (; index < trailingStart;) {
    const width = getCharacterWidth(input, index, trailingStart)
    const nextIndex = index + width

    if ((currentType & SEPARATOR) !== 0) {
      if (wordStart < index) {
        words.push(input.slice(wordStart, index))
      }

      wordStart = nextIndex
      previousType = 0
      index = nextIndex
      currentType = getCharacterType(input, index, trailingStart)
      continue
    }

    const nextType = getCharacterType(input, nextIndex, trailingStart)
    const needsBoundaryLookahead = (previousType & UPPERCASE) !== 0
      && (currentType & UPPERCASE) !== 0
    const nextBoundaryType = needsBoundaryLookahead
      ? getNextBoundaryType(input, nextIndex, trailingStart, nextType)
      : nextType

    if (
      wordStart < index
      && isWordBoundary(previousType, currentType, nextBoundaryType)
    ) {
      words.push(input.slice(wordStart, index))
      wordStart = index
    }

    if ((currentType & MARK) === 0) {
      previousType = currentType
    }
    index = nextIndex
    currentType = nextType
  }

  if (wordStart < trailingStart) {
    words.push(input.slice(wordStart, trailingStart))
  }

  if (words.length === 0) {
    return leadingLength > 0 || trailingLength > 0
      ? [input.slice(0, leadingEnd) + input.slice(trailingStart)]
      : []
  }

  if (leadingLength > 0) {
    words[0] = input.slice(0, leadingEnd) + words[0]!
  }
  if (trailingLength > 0) {
    const lastIndex = words.length - 1
    words[lastIndex] = words[lastIndex]! + input.slice(trailingStart)
  }

  return words
}

/** @internal Delimited case mode: 0=lower, 1=upper, 2=sentence, 3=title. */
export type DelimitedMode = 0 | 1 | 2 | 3

function formatDelimitedWord(
  str: string,
  start: number,
  end: number,
  mode: DelimitedMode,
  isFirstWord: boolean,
  wordRestUpper: boolean
): string {
  if (mode < 2 || (mode === 2 && !isFirstWord)) {
    return str.slice(start, end)
  }

  const fc = str.charCodeAt(start)
  const first = fc >= 0x61 && fc <= 0x7A
    ? String.fromCharCode(fc - 32)
    : str.charAt(start)
  if (end - start === 1) {
    return first
  }
  const rest = str.slice(start + 1, end)
  return first + (wordRestUpper ? rest.toLowerCase() : rest)
}

/**
 * @internal Fused single-pass ASCII delimited converter sharing
 * `ASCII_CHAR_TYPE` and `isWordBoundary`. Returns `null` when
 * leading/trailing `_`/`$` or non-ASCII characters require the general
 * `split()` + `transform()` pipeline.
 */
export function convertAsciiDelimited(
  str: string,
  separator: string,
  mode: DelimitedMode
): string | null {
  const len = str.length
  const c0 = str.charCodeAt(0)
  const cLast = str.charCodeAt(len - 1)
  if (
    c0 > 0x7F
    || cLast > 0x7F
    || c0 === 0x5F
    || c0 === 0x24
    || cLast === 0x5F
    || cLast === 0x24
  ) {
    return null
  }

  let out = ''
  let wordStart = 0
  let wordCount = 0
  let anyUpper = false
  let anyLower = false
  let wordRestUpper = false
  let prev = 0
  let curr = ASCII_CHAR_TYPE[c0]!

  for (let i = 0; i < len; i++) {
    const nextIdx = i + 1
    if (curr === SEPARATOR) {
      if (wordStart < i) {
        if (wordCount > 0) out += separator
        out += formatDelimitedWord(str, wordStart, i, mode, wordCount === 0, wordRestUpper)
        wordCount++
      }
      wordStart = nextIdx
      wordRestUpper = false
      prev = 0
      if (nextIdx >= len) break
      const nc = str.charCodeAt(nextIdx)
      if (nc > 0x7F) return null
      curr = ASCII_CHAR_TYPE[nc]!
      continue
    }

    let next = 0
    if (nextIdx < len) {
      const nc = str.charCodeAt(nextIdx)
      if (nc > 0x7F) return null
      next = ASCII_CHAR_TYPE[nc]!
    }

    if (wordStart < i && isWordBoundary(prev, curr, next)) {
      if (wordCount > 0) out += separator
      out += formatDelimitedWord(str, wordStart, i, mode, wordCount === 0, wordRestUpper)
      wordCount++
      wordStart = i
      wordRestUpper = false
    }

    if ((curr & UPPERCASE) !== 0) {
      anyUpper = true
      if (i > wordStart) wordRestUpper = true
    } else if ((curr & LOWERCASE) !== 0) {
      anyLower = true
    }

    prev = curr
    curr = next
  }

  if (wordStart < len) {
    if (wordCount > 0) out += separator
    out += formatDelimitedWord(str, wordStart, len, mode, wordCount === 0, wordRestUpper)
    wordCount++
  }

  if (mode === 0) return anyUpper ? out.toLowerCase() : out
  if (mode === 1) return anyLower ? out.toUpperCase() : out
  if (mode === 2) {
    return anyUpper && wordCount > 1
      ? out.charAt(0) + out.slice(1).toLowerCase()
      : out
  }
  return out
}
