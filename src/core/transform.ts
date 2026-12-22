import type { CaseInput, TransformOptions } from '../types.js'
import { normalizeCaseInput } from './normalize.js'
import {
  convertAsciiDelimited,
  split,
  type DelimitedMode,
} from './split.js'
import {
  IS_DEFAULT_LOCALE_ASCII_STANDARD,
  getInitialCharacterSequence,
  toLowerCaseFast,
  toUpperCaseFast,
  type CaseLocale,
} from './unicode.js'

function capitalize(input: string, locale: CaseLocale, lowercaseRest: boolean): string {
  const initialSequence = getInitialCharacterSequence(input)
  let rest = input.slice(initialSequence.length)

  if (lowercaseRest) {
    const lowercased = toLowerCaseFast(input, locale)
    const hasAsciiInitial = initialSequence.length === 1
      && initialSequence.charCodeAt(0) <= 0x7F

    if (hasAsciiInitial) {
      rest = lowercased.slice(1)
    } else {
      const lowercasedInitial = toLowerCaseFast(initialSequence, locale)
      rest = lowercased.startsWith(lowercasedInitial)
        ? lowercased.slice(lowercasedInitial.length)
        : toLowerCaseFast(rest, locale)
    }
  }

  return toUpperCaseFast(initialSequence, locale)
    + rest
}

/**
 * Transform words according to the requested case and separator.
 */
export function transform(
  words: readonly string[],
  options: TransformOptions
): string {
  if (words.length === 0) {
    return ''
  }

  const {
    case: caseType,
    separator,
    capitalizeFirst = false,
    capitalizeAll = false,
    locale,
  } = options
  let result = ''

  for (let index = 0; index < words.length; index++) {
    const word = words[index]!
    let transformed = word

    if (word.length > 0) {
      switch (caseType) {
        case 'lower':
          transformed = toLowerCaseFast(word, locale)
          break
        case 'upper':
          transformed = toUpperCaseFast(word, locale)
          break
        case 'capital':
          transformed = capitalize(word, locale, true)
          break
        case 'preserve':
          break
      }

      if (index === 0 && capitalizeFirst) {
        transformed = capitalize(transformed, locale, false)
      } else if (index > 0 && capitalizeAll) {
        transformed = capitalize(transformed, locale, false)
      }
    }

    if (index > 0) {
      result += separator
    }
    result += transformed
  }

  return result
}

/**
 * @internal Fused single-pass ASCII converter for delimited case functions
 * (`snakeCase`, `kebabCase`, `constantCase`, `dotCase`, `pathCase`,
 * `sentenceCase`, `titleCase`, `trainCase`), falling back to `split` +
 * `transform` for leading/trailing `_`/`$`, non-ASCII inputs, or non-standard
 * host locales.
 */
export function convertDelimited(
  input: CaseInput,
  separator: string,
  mode: DelimitedMode
): string {
  const str = normalizeCaseInput(input)
  if (str.length === 0) {
    return ''
  }

  if (IS_DEFAULT_LOCALE_ASCII_STANDARD) {
    const fast = convertAsciiDelimited(str, separator, mode)
    if (fast !== null) {
      return fast
    }
  }

  const words = split(str)
  if (mode === 0) return transform(words, { case: 'lower', separator })
  if (mode === 1) return transform(words, { case: 'upper', separator })
  if (mode === 2) return transform(words, { case: 'lower', separator, capitalizeFirst: true })
  return transform(words, { case: 'capital', separator })
}
