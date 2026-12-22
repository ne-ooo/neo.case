import type { CaseInput, CaseOptions } from '../types.js'
import { normalizeCaseInput } from '../core/normalize.js'
import {
  IS_DEFAULT_LOCALE_ASCII_STANDARD,
  IS_DEFAULT_LOCALE_UNICODE_STANDARD,
  getInitialCharacterSequence,
  toLowerCaseFast,
  toUpperCaseFast,
  type CaseLocale,
} from '../core/unicode.js'

// Derived from camelcase@9 by Sindre Sorhus (MIT). See LICENSE.
// This compatibility implementation is intentionally separate from the
// general-purpose splitter: camelcase does not treat `/` as a separator and
// has specific rules for numbers and acronyms.
const UPPERCASE = /[\p{Lu}]/u
const LOWERCASE = /[\p{Ll}]/u
const LEADING_CAPITAL = /^[\p{Lu}](?![\p{Lu}])/u
const SEPARATORS = /[_.\- ]+/
const IDENTIFIER = /([\p{Alpha}\p{N}_]|$)/u

const LEADING_SEPARATORS = new RegExp(`^${SEPARATORS.source}`)
const IDENTIFIER_AT = /[\p{Alpha}\p{N}_]/uy
const NUMBERS_AND_IDENTIFIER = new RegExp(
  String.raw`\d+${IDENTIFIER.source}`,
  'gu'
)

const ASCII_SCRATCH = /* @__PURE__ */ new Uint8Array(512)
/** @internal Shared sentinel avoiding default-options allocation across camelCase/pascalCase. */
export const EMPTY_OPTIONS: CaseOptions = {}

type ChangeCase = (input: string) => string

function isAsciiWhitespace(code: number): boolean {
  return code === 0x20 || (code >= 0x09 && code <= 0x0D)
}

function isCamelSeparator(code: number): boolean {
  return code === 0x5F || code === 0x2E || code === 0x2D || code === 0x20
}

function isAsciiAlpha(code: number): boolean {
  return (code >= 0x61 && code <= 0x7A) || (code >= 0x41 && code <= 0x5A)
}

function isAsciiDigit(code: number): boolean {
  return code >= 0x30 && code <= 0x39
}

function isAsciiIdentifier(code: number): boolean {
  return isAsciiAlpha(code) || isAsciiDigit(code) || code === 0x5F
}

function decodeAscii(buf: Uint8Array, start: number, len: number): string {
  if (len <= 32) {
    let out = ''
    const end = start + len
    for (let i = start; i < end; i++) {
      out += String.fromCharCode(buf[i]!)
    }
    return out
  }

  let out = ''
  for (let i = 0; i < len; i += 1024) {
    const chunkEnd = i + 1024 < len ? i + 1024 : len
    out += String.fromCharCode.apply(
      null,
      buf.subarray(start + i, start + chunkEnd) as unknown as number[]
    )
  }
  return out
}

function convertAsciiWithUpper(
  value: string,
  prefixStart: number,
  prefixEnd: number,
  end: number,
  pascalCase: boolean,
  preserveConsecutiveUppercase: boolean,
  capitalizeAfterNumber: boolean
): string | null {
  const bodyLen = end - prefixEnd
  const buf = bodyLen <= 256 ? ASCII_SCRATCH : new Uint8Array(bodyLen * 2)

  // Stage 1: ASCII preserveCamelCase into byte buffer.
  let outLen = 0
  let isLastCharLower = false
  let isLastCharUpper = false
  let isLastLastCharUpper = false

  for (let i = prefixEnd; i < end; i++) {
    const c = value.charCodeAt(i)
    if (c > 0x7F) return null

    const isLastLastCharPreserved = outLen > 2 ? buf[outLen - 3] === 0x2D : true
    const isUpper = c >= 0x41 && c <= 0x5A
    const isLower = c >= 0x61 && c <= 0x7A

    if (isLastCharLower && isUpper) {
      buf[outLen++] = 0x2D
      isLastCharLower = false
      isLastLastCharUpper = isLastCharUpper
      isLastCharUpper = true
    } else if (
      isLastCharUpper
      && isLastLastCharUpper
      && isLower
      && (!isLastLastCharPreserved || preserveConsecutiveUppercase)
    ) {
      const prev = buf[outLen - 1]!
      buf[outLen - 1] = 0x2D
      buf[outLen++] = prev
      isLastLastCharUpper = isLastCharUpper
      isLastCharUpper = false
      isLastCharLower = true
    } else {
      isLastCharLower = isLower
      isLastLastCharUpper = isLastCharUpper
      isLastCharUpper = isUpper
    }

    buf[outLen++] = c
  }

  // Stage 2: strip leading separators.
  let bufStart = 0
  while (bufStart < outLen && isCamelSeparator(buf[bufStart]!)) {
    bufStart++
  }

  // Stage 3: case normalization.
  if (capitalizeAfterNumber) {
    if (preserveConsecutiveUppercase) {
      if (bufStart < outLen) {
        const b0 = buf[bufStart]!
        if (b0 >= 0x41 && b0 <= 0x5A) {
          const nextIsUpper = bufStart + 1 < outLen
            && buf[bufStart + 1]! >= 0x41
            && buf[bufStart + 1]! <= 0x5A
          if (!nextIsUpper) {
            buf[bufStart] = b0 + 32
          }
        }
      }
    } else {
      for (let i = bufStart; i < outLen; i++) {
        const b = buf[i]!
        if (b >= 0x41 && b <= 0x5A) {
          buf[i] = b + 32
        }
      }
    }
  } else {
    let previousWasNumber = false
    let previousWasUppercase = false
    for (let i = bufStart; i < outLen; i++) {
      const b = buf[i]!
      const isUpper = b >= 0x41 && b <= 0x5A
      const nextIsUpper = i + 1 < outLen
        && buf[i + 1]! >= 0x41
        && buf[i + 1]! <= 0x5A

      if (previousWasNumber && isAsciiAlpha(b)) {
        previousWasNumber = false
        previousWasUppercase = isUpper
      } else if (
        preserveConsecutiveUppercase
        && isUpper
        && (previousWasUppercase || nextIsUpper)
      ) {
        previousWasUppercase = true
      } else if (isAsciiDigit(b)) {
        previousWasNumber = true
        previousWasUppercase = false
      } else if (isCamelSeparator(b)) {
        previousWasUppercase = false
      } else {
        if (isUpper) buf[i] = b + 32
        previousWasNumber = false
        previousWasUppercase = false
      }
    }
  }

  // Stage 4: PascalCase initial capitalization.
  if (pascalCase && bufStart < outLen) {
    const b0 = buf[bufStart]!
    if (b0 >= 0x61 && b0 <= 0x7A) {
      buf[bufStart] = b0 - 32
    }
  }

  // Stage 5a: postProcess NUMBERS_AND_IDENTIFIER (when capitalizeAfterNumber).
  if (capitalizeAfterNumber) {
    for (let i = bufStart; i < outLen;) {
      if (isAsciiDigit(buf[i]!)) {
        while (i < outLen && isAsciiDigit(buf[i]!)) i++
        if (i < outLen) {
          const id = buf[i]!
          if (id >= 0x61 && id <= 0x7A) {
            const after = i + 1 < outLen ? buf[i + 1]! : -1
            if (after === -1 || !isCamelSeparator(after)) {
              buf[i] = id - 32
            }
            i++
          } else if (isAsciiIdentifier(id)) {
            i++
          }
        }
      } else {
        i++
      }
    }
  }

  // Stage 5b: postProcess SEPARATORS_AND_IDENTIFIER in-place.
  let write = bufStart
  for (let read = bufStart; read < outLen;) {
    const b = buf[read]!
    if (isCamelSeparator(b)) {
      let j = read + 1
      while (j < outLen && isCamelSeparator(buf[j]!)) j++
      if (j === outLen) {
        break
      }
      const next = buf[j]!
      if (isAsciiIdentifier(next)) {
        buf[write++] = next >= 0x61 && next <= 0x7A ? next - 32 : next
        read = j + 1
      } else {
        // `_` is in both SEPARATORS and IDENTIFIER, so the regex backtracks to
        // the last `_` after `read` and collapses `[read..k]` into `_`.
        let lastUnderscore = -1
        for (let k = j - 1; k > read; k--) {
          if (buf[k] === 0x5F) {
            lastUnderscore = k
            break
          }
        }
        if (lastUnderscore !== -1) {
          buf[write++] = 0x5F
          read = lastUnderscore + 1
        }
        while (read < j) {
          buf[write++] = buf[read++]!
        }
      }
    } else {
      buf[write++] = b
      read++
    }
  }

  const body = decodeAscii(buf, bufStart, write - bufStart)
  return prefixEnd > prefixStart
    ? value.slice(prefixStart, prefixEnd) + body
    : body
}

function convertCamelCaseAscii(
  value: string,
  pascalCase: boolean,
  preserveConsecutiveUppercase: boolean,
  capitalizeAfterNumber: boolean
): string | null {
  const rawLen = value.length
  let start = 0
  while (start < rawLen) {
    const c = value.charCodeAt(start)
    if (c > 0x7F) return null
    if (!isAsciiWhitespace(c)) break
    start++
  }

  let end = rawLen
  while (end > start) {
    const c = value.charCodeAt(end - 1)
    if (c > 0x7F) return null
    if (!isAsciiWhitespace(c)) break
    end--
  }

  if (start >= end) {
    return ''
  }

  let prefixEnd = start
  while (
    prefixEnd < end
    && (value.charCodeAt(prefixEnd) === 0x5F || value.charCodeAt(prefixEnd) === 0x24)
  ) {
    prefixEnd++
  }

  if (prefixEnd >= end) {
    return start === 0 && end === rawLen ? value : value.slice(start, end)
  }

  if (end - prefixEnd === 1) {
    const c = value.charCodeAt(prefixEnd)
    if (c > 0x7F) return null
    const prefix = prefixEnd > start ? value.slice(start, prefixEnd) : ''
    if (isCamelSeparator(c)) {
      return prefix
    }
    if (pascalCase) {
      return c >= 0x61 && c <= 0x7A
        ? prefix + String.fromCharCode(c - 32)
        : prefix + value.charAt(prefixEnd)
    }
    return c >= 0x41 && c <= 0x5A
      ? prefix + String.fromCharCode(c + 32)
      : prefix + value.charAt(prefixEnd)
  }

  // Fast lowercase/separator scan: handles lowercase ASCII strings in a single
  // slice-based pass without touching the byte buffer. Falls through to
  // convertAsciiWithUpper if any ASCII uppercase letter is seen, or returns
  // null on any non-ASCII code unit.
  let bodyStart = prefixEnd
  while (bodyStart < end && isCamelSeparator(value.charCodeAt(bodyStart))) {
    bodyStart++
  }

  let out = ''
  let runStart = bodyStart

  for (let i = bodyStart; i < end;) {
    const c = value.charCodeAt(i)
    if (c > 0x7F) return null
    if (c >= 0x41 && c <= 0x5A) {
      return convertAsciiWithUpper(
        value,
        start,
        prefixEnd,
        end,
        pascalCase,
        preserveConsecutiveUppercase,
        capitalizeAfterNumber
      )
    }

    if (pascalCase && i === bodyStart && c >= 0x61 && c <= 0x7A) {
      out += String.fromCharCode(c - 32)
      i++
      runStart = i
      continue
    }

    if (isCamelSeparator(c)) {
      let j = i + 1
      while (j < end && isCamelSeparator(value.charCodeAt(j))) j++
      if (j === end) {
        if (runStart < i) out += value.slice(runStart, i)
        runStart = end
        break
      }

      const next = value.charCodeAt(j)
      if (next > 0x7F) return null
      if (next >= 0x41 && next <= 0x5A) {
        return convertAsciiWithUpper(
          value,
          start,
          prefixEnd,
          end,
          pascalCase,
          preserveConsecutiveUppercase,
          capitalizeAfterNumber
        )
      }

      if (next >= 0x61 && next <= 0x7A) {
        if (runStart < i) out += value.slice(runStart, i)
        out += String.fromCharCode(next - 32)
        i = j + 1
        runStart = i
      } else if (isAsciiDigit(next)) {
        if (runStart < i) out += value.slice(runStart, i)
        i = j
        runStart = j
      } else {
        let lastUnderscore = -1
        for (let k = j - 1; k > i; k--) {
          if (value.charCodeAt(k) === 0x5F) {
            lastUnderscore = k
            break
          }
        }
        if (lastUnderscore !== -1) {
          if (runStart < i) out += value.slice(runStart, i)
          out += '_'
          runStart = lastUnderscore + 1
        }
        i = j
      }
      continue
    }

    if (capitalizeAfterNumber && isAsciiDigit(c)) {
      let j = i + 1
      while (j < end && isAsciiDigit(value.charCodeAt(j))) j++
      if (j < end) {
        const next = value.charCodeAt(j)
        if (next > 0x7F) return null
        if (next >= 0x41 && next <= 0x5A) {
          return convertAsciiWithUpper(
            value,
            start,
            prefixEnd,
            end,
            pascalCase,
            preserveConsecutiveUppercase,
            capitalizeAfterNumber
          )
        }
        if (next >= 0x61 && next <= 0x7A) {
          const after = j + 1 < end ? value.charCodeAt(j + 1) : -1
          if (after === -1 || !isCamelSeparator(after)) {
            if (runStart < j) out += value.slice(runStart, j)
            out += String.fromCharCode(next - 32)
            i = j + 1
            runStart = i
            continue
          }
          i = j + 1
          continue
        }
      }
      i = j
      continue
    }

    i++
  }

  const prefix = prefixEnd > start ? value.slice(start, prefixEnd) : ''
  if (out.length === 0) {
    if (runStart >= end) return prefix
    if (prefix.length === 0 && runStart === 0 && end === rawLen) return value
    return prefix + value.slice(runStart, end)
  }

  return runStart < end
    ? prefix + out + value.slice(runStart, end)
    : prefix + out
}

function classifyStandardCase(code: number): number {
  // Returns: 1 = uppercase (\p{Lu}, toUpper===c, toLower!==c),
  //          2 = lowercase (\p{Ll}, toLower===c, toUpper!==c),
  //          3 = non-cased ASCII (neither upper nor lower),
  //          0 = unknown (fallback to regex + locale case check).
  if (code <= 0x7F) {
    if (code >= 0x41 && code <= 0x5A) return 1
    if (code >= 0x61 && code <= 0x7A) return 2
    return 3
  }
  if (code >= 0x0410 && code <= 0x042F) return 1
  if (code >= 0x0430 && code <= 0x044F) return 2
  if (
    (code >= 0x00C0 && code <= 0x00D6)
    || (code >= 0x00D8 && code <= 0x00DE)
    || (code >= 0x0391 && code <= 0x03A1)
    || (code >= 0x03A3 && code <= 0x03AB)
  ) {
    return 1
  }
  if (
    (code >= 0x00DF && code <= 0x00F6)
    || (code >= 0x00F8 && code <= 0x00FF)
    || (code >= 0x03B1 && code <= 0x03CB)
  ) {
    return 2
  }
  return 0
}

function preserveCamelCase(
  input: string,
  toLowerCase: ChangeCase,
  toUpperCase: ChangeCase,
  preserveConsecutiveUppercase: boolean,
  useStandardClassifier: boolean
): string {
  let result: string[] | undefined
  let isLastCharLower = false
  let isLastCharUpper = false
  let isLastLastCharUpper = false
  let isLastLastCharPreserved = false

  for (let index = 0; index < input.length; index++) {
    const code = input.charCodeAt(index)
    const character = input[index]!

    // Was the character three positions back an inserted separator?
    const outputLength = result?.length ?? index
    isLastLastCharPreserved = outputLength > 2
      ? (result?.[outputLength - 3] ?? input[index - 3]) === '-'
      : true

    const fastKind = useStandardClassifier ? classifyStandardCase(code) : 0

    if (
      isLastCharLower
      && (fastKind === 1 || (fastKind === 0 && UPPERCASE.test(character)))
    ) {
      result ??= input.slice(0, index).split('')
      result.push('-')
      isLastCharLower = false
      isLastLastCharUpper = isLastCharUpper
      isLastCharUpper = true
    } else if (
      isLastCharUpper
      && isLastLastCharUpper
      && (fastKind === 2 || (fastKind === 0 && LOWERCASE.test(character)))
      && (!isLastLastCharPreserved || preserveConsecutiveUppercase)
    ) {
      result ??= input.slice(0, index).split('')
      const previousCharacter = result.pop()!
      result.push('-', previousCharacter)
      isLastLastCharUpper = isLastCharUpper
      isLastCharUpper = false
      isLastCharLower = true
    } else if (fastKind !== 0) {
      isLastCharLower = fastKind === 2
      isLastLastCharUpper = isLastCharUpper
      isLastCharUpper = fastKind === 1
    } else if (useStandardClassifier) {
      const lower = toLowerCase(character)
      const upper = toUpperCase(character)
      isLastCharLower = lower === character && upper !== character
      isLastLastCharUpper = isLastCharUpper
      isLastCharUpper = upper === character && lower !== character
    } else {
      isLastCharLower = toLowerCase(character) === character
        && toUpperCase(character) !== character
      isLastLastCharUpper = isLastCharUpper
      isLastCharUpper = toUpperCase(character) === character
        && toLowerCase(character) !== character
    }

    result?.push(character)
  }

  return result?.join('') ?? input
}

function preserveLeadingConsecutiveUppercase(
  input: string,
  toLowerCase: ChangeCase
): string {
  return input.replace(LEADING_CAPITAL, match => toLowerCase(match))
}

function processWithCasePreservation(
  input: string,
  toLowerCase: ChangeCase,
  preserveConsecutiveUppercase: boolean
): string {
  let result = ''
  let previousWasNumber = false
  let previousWasUppercase = false
  const characters = [...input]

  for (let index = 0; index < characters.length; index++) {
    const character = characters[index]!
    const isUpperCase = UPPERCASE.test(character)
    const nextCharIsUpperCase = index + 1 < characters.length
      && UPPERCASE.test(characters[index + 1]!)

    if (previousWasNumber && /[\p{Alpha}]/u.test(character)) {
      result += character
      previousWasNumber = false
      previousWasUppercase = isUpperCase
    } else if (
      preserveConsecutiveUppercase
      && isUpperCase
      && (previousWasUppercase || nextCharIsUpperCase)
    ) {
      result += character
      previousWasUppercase = true
    } else if (/\d/.test(character)) {
      result += character
      previousWasNumber = true
      previousWasUppercase = false
    } else if (SEPARATORS.test(character)) {
      result += character
      previousWasUppercase = false
    } else {
      result += toLowerCase(character)
      previousWasNumber = false
      previousWasUppercase = false
    }
  }

  return result
}

function replaceSeparatorsLinear(input: string, toUpperCase: ChangeCase): string {
  const len = input.length
  let out = ''
  let runStart = 0

  for (let i = 0; i < len;) {
    if (isCamelSeparator(input.charCodeAt(i))) {
      let j = i + 1
      while (j < len && isCamelSeparator(input.charCodeAt(j))) j++

      if (j === len) {
        if (runStart < i) out += input.slice(runStart, i)
        out += toUpperCase('')
        runStart = len
        break
      }

      IDENTIFIER_AT.lastIndex = j
      const match = IDENTIFIER_AT.exec(input)
      if (match !== null) {
        if (runStart < i) out += input.slice(runStart, i)
        out += toUpperCase(match[0])
        i = j + match[0].length
        runStart = i
      } else {
        let lastUnderscore = -1
        for (let k = j - 1; k > i; k--) {
          if (input.charCodeAt(k) === 0x5F) {
            lastUnderscore = k
            break
          }
        }
        if (lastUnderscore !== -1) {
          if (runStart < i) out += input.slice(runStart, i)
          out += toUpperCase('_')
          runStart = lastUnderscore + 1
        }
        i = j
      }
      continue
    }
    i++
  }

  if (runStart === 0) return input
  return runStart < len ? out + input.slice(runStart) : out
}

function postProcess(
  input: string,
  toUpperCase: ChangeCase,
  capitalizeAfterNumber: boolean
): string {
  const afterNumbers = capitalizeAfterNumber
    ? input.replaceAll(
        NUMBERS_AND_IDENTIFIER,
        (match: string, identifier: string, offset: number, string: string) => {
          const nextCharacter = string.charAt(offset + match.length)

          if (SEPARATORS.test(nextCharacter)) {
            return match
          }

          return identifier
            ? match.slice(0, -identifier.length) + toUpperCase(identifier)
            : match
        }
      )
    : input

  return replaceSeparatorsLinear(afterNumbers, toUpperCase)
}

/**
 * Convert a string or array of strings to camelCase.
 *
 * Behavior and options are compatible with camelcase@9, except that PascalCase
 * output corrects supplementary-plane and combining-sequence capitalization.
 */
export function camelCase(
  input: CaseInput,
  options: CaseOptions = EMPTY_OPTIONS
): string {
  return convertCamelCase(input, options, false)
}

/** @internal Used by pascalCase to avoid creating a second options object. */
export function convertToPascalCase(
  input: CaseInput,
  options: Omit<CaseOptions, 'pascalCase'> = EMPTY_OPTIONS
): string {
  return convertCamelCase(input, options, true)
}

function convertCamelCase(
  input: CaseInput,
  options: CaseOptions | Omit<CaseOptions, 'pascalCase'>,
  forcePascalCase: boolean
): string {
  if (!(typeof input === 'string' || Array.isArray(input))) {
    throw new TypeError('Expected the input to be `string | string[]`')
  }

  let pascalCase = forcePascalCase
  let preserveConsecutiveUppercase = false
  let capitalizeAfterNumber = true
  let locale: CaseLocale = undefined

  if (options !== EMPTY_OPTIONS && options != null) {
    const normalizedOptions = {
      pascalCase: false,
      preserveConsecutiveUppercase: false,
      capitalizeAfterNumber: true,
      ...options,
    }
    pascalCase = forcePascalCase || Boolean(normalizedOptions.pascalCase)
    preserveConsecutiveUppercase = Boolean(normalizedOptions.preserveConsecutiveUppercase)
    capitalizeAfterNumber = Boolean(normalizedOptions.capitalizeAfterNumber)
    locale = normalizedOptions.locale
  }

  const normalizedInput = normalizeCaseInput(input)

  if (
    locale === false
    || (locale === undefined && IS_DEFAULT_LOCALE_ASCII_STANDARD)
  ) {
    const asciiResult = convertCamelCaseAscii(
      normalizedInput,
      pascalCase,
      preserveConsecutiveUppercase,
      capitalizeAfterNumber
    )
    if (asciiResult !== null) {
      return asciiResult
    }
  }

  let value = normalizedInput.trim()

  if (value.length === 0) {
    return ''
  }

  let leadingPrefixLength = 0

  while (
    value.charCodeAt(leadingPrefixLength) === 0x5F
    || value.charCodeAt(leadingPrefixLength) === 0x24
  ) {
    leadingPrefixLength++
  }

  const leadingPrefix = value.slice(0, leadingPrefixLength)
  value = value.slice(leadingPrefixLength)

  if (value.length === 0) {
    return leadingPrefix
  }

  const useStandardUnicode = locale === false
    || (locale === undefined && IS_DEFAULT_LOCALE_UNICODE_STANDARD)
  const toLowerCase: ChangeCase = useStandardUnicode
    ? (string: string) => string.toLowerCase()
    : (string: string) => toLowerCaseFast(string, locale)
  const toUpperCase: ChangeCase = useStandardUnicode
    ? (string: string) => string.toUpperCase()
    : (string: string) => toUpperCaseFast(string, locale)

  if (value.length === 1) {
    if (SEPARATORS.test(value)) {
      return leadingPrefix
    }

    return leadingPrefix + (pascalCase
      ? toUpperCase(value)
      : toLowerCase(value))
  }

  const lowercaseValue = toLowerCase(value)
  const hasUppercase = value !== lowercaseValue

  if (hasUppercase) {
    value = preserveCamelCase(
      value,
      toLowerCase,
      toUpperCase,
      preserveConsecutiveUppercase,
      useStandardUnicode
    )
  }

  const lengthBeforeLeadingSeparators = value.length
  value = value.replace(LEADING_SEPARATORS, '')
  const lowercaseWithoutLeadingSeparators = hasUppercase
    ? ''
    : lowercaseValue.slice(lengthBeforeLeadingSeparators - value.length)

  if (capitalizeAfterNumber) {
    value = preserveConsecutiveUppercase
      ? preserveLeadingConsecutiveUppercase(value, toLowerCase)
      : hasUppercase
        ? toLowerCase(value)
        : lowercaseWithoutLeadingSeparators
  } else {
    value = processWithCasePreservation(
      value,
      toLowerCase,
      preserveConsecutiveUppercase
    )
  }

  if (pascalCase && value.length > 0) {
    const initialSequence = getInitialCharacterSequence(value)
    value = toUpperCase(initialSequence) + value.slice(initialSequence.length)
  }

  return leadingPrefix + postProcess(
    value,
    toUpperCase,
    capitalizeAfterNumber
  )
}
