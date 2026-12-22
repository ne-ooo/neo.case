const UNICODE_MARK = /\p{M}/u

export type CaseLocale = string | readonly string[] | false | undefined

/**
 * True when the host default locale uses standard Unicode case mappings for
 * all ASCII characters (false only for Turkish/Azerbaijani default locales).
 */
export const IS_DEFAULT_LOCALE_ASCII_STANDARD =
  'I'.toLocaleLowerCase() === 'i' && 'i'.toLocaleUpperCase() === 'I'

/**
 * True when the host default locale matches default Unicode case mappings for
 * all code points (false for Turkish, Azerbaijani, Lithuanian, and Greek).
 */
export const IS_DEFAULT_LOCALE_UNICODE_STANDARD =
  IS_DEFAULT_LOCALE_ASCII_STANDARD
  && 'I\u0307'.toLocaleLowerCase() === 'i\u0307'
  && '\u00cc'.toLocaleLowerCase() === '\u00ec'
  && '\u03ac'.toLocaleUpperCase() === '\u0386'

/** Lowercase using the fast standard path whenever locale semantics match. */
export function toLowerCaseFast(input: string, locale: CaseLocale): string {
  return locale === false || (locale === undefined && IS_DEFAULT_LOCALE_UNICODE_STANDARD)
    ? input.toLowerCase()
    : input.toLocaleLowerCase(locale as string | string[] | undefined)
}

/** Uppercase using the fast standard path whenever locale semantics match. */
export function toUpperCaseFast(input: string, locale: CaseLocale): string {
  return locale === false || (locale === undefined && IS_DEFAULT_LOCALE_UNICODE_STANDARD)
    ? input.toUpperCase()
    : input.toLocaleUpperCase(locale as string | string[] | undefined)
}

/** Return the first code point and all combining marks that follow it. */
export function getInitialCharacterSequence(input: string): string {
  const len = input.length
  if (len <= 1) {
    return input
  }

  const firstCodeUnit = input.charCodeAt(0)
  if (firstCodeUnit < 0xD800 && input.charCodeAt(1) <= 0x7F) {
    return input.slice(0, 1)
  }

  let end = firstCodeUnit >= 0xD800
    && firstCodeUnit <= 0xDBFF
    && input.charCodeAt(1) >= 0xDC00
    && input.charCodeAt(1) <= 0xDFFF
    ? 2
    : 1

  while (end < len) {
    const codeUnit = input.charCodeAt(end)
    if (codeUnit <= 0x7F) {
      break
    }

    if (codeUnit >= 0x0300 && codeUnit <= 0x036F) {
      end += 1
      continue
    }

    const character = String.fromCodePoint(input.codePointAt(end)!)

    if (!UNICODE_MARK.test(character)) {
      break
    }

    end += character.length
  }

  return input.slice(0, end)
}
