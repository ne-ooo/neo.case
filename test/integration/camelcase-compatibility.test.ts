import { describe, expect, it, vi } from 'vitest'
import originalCamelCase from 'camelcase'
import neoCamelCaseDefault, { camelCase } from '../../src/index.js'
import type { CaseInput, CaseOptions } from '../../src/types.js'

const inputs: CaseInput[] = [
  'foo-bar',
  'FOOBar',
  'foo-BAR',
  'foo2bar',
  'Textures_3D',
  'foo_2_bar',
  'foo/bar',
  'foo$',
  '__foo__--bar',
  'fooÄBar',
  'БыстрыйТест',
  'αΒeta',
  'XMLHttpRequest',
  'IDs',
  ['__foo__', '--bar'],
]

const options: Array<CaseOptions | undefined> = [
  undefined,
  { pascalCase: true },
  { preserveConsecutiveUppercase: true },
  { capitalizeAfterNumber: false },
  {
    preserveConsecutiveUppercase: true,
    capitalizeAfterNumber: false,
  },
  { locale: false },
  { locale: 'tr-TR' },
]

describe('camelcase@9 compatibility', () => {
  it('provides camelCase as the default and named export', () => {
    expect(neoCamelCaseDefault).toBe(camelCase)
  })

  for (const input of inputs) {
    for (const option of options) {
      it(`matches camelcase for ${JSON.stringify(input)} with ${JSON.stringify(option ?? {})}`, () => {
        expect(camelCase(input, option)).toBe(originalCamelCase(input, option))
      })
    }
  }

  it.each([null, 42, {}])('matches invalid-input errors for %j', input => {
    const callNeo = () => camelCase(input as never)
    const callOriginal = () => originalCamelCase(input as never)

    expect(callNeo).toThrow(TypeError)
    expect(callNeo).toThrow('Expected the input to be `string | string[]`')
    expect(callOriginal).toThrow('Expected the input to be `string | string[]`')
  })

  it('corrects upstream supplementary-plane PascalCase capitalization', () => {
    expect(camelCase('𐐨word', { pascalCase: true })).toBe('𐐀word')
    expect(originalCamelCase('𐐨word', { pascalCase: true })).toBe('𐐨word')
  })

  it('matches camelcase@9 across seeded randomized ASCII, Unicode, and array inputs', () => {
    const asciiAlphabet = [
      'a', 'b', 'i', 'A', 'B', 'I', '0', '2',
      '-', '_', '.', ' ', '/', '$', '!', '\t',
    ]
    const unicodeAlphabet = [
      'a', 'A', '2', '-', '_', '.', ' ', '!',
      'Ä', 'ä', 'ß', 'Б', 'б', 'Α', 'α', '€',
    ]
    const optionSets: Array<CaseOptions | undefined> = [
      undefined,
      { pascalCase: true },
      { preserveConsecutiveUppercase: true },
      { capitalizeAfterNumber: false },
      { pascalCase: true, preserveConsecutiveUppercase: true },
      { preserveConsecutiveUppercase: true, capitalizeAfterNumber: false },
      { locale: false },
      { locale: 'tr-TR' },
    ]

    let seed = 42
    const nextInt = (max: number) => {
      seed = (seed * 1664525 + 1013904223) >>> 0
      return (seed >>> 16) % max
    }
    const buildString = (alphabet: string[], maxLen: number) => {
      const len = nextInt(maxLen + 1)
      let out = ''
      for (let i = 0; i < len; i++) out += alphabet[nextInt(alphabet.length)]
      return out
    }

    for (let i = 0; i < 200; i++) {
      const input = i % 5 === 0
        ? [buildString(asciiAlphabet, 8), buildString(asciiAlphabet, 8)]
        : i % 4 === 0
          ? buildString(unicodeAlphabet, 12)
          : buildString(asciiAlphabet, 16)
      for (const opt of optionSets) {
        expect(camelCase(input, opt)).toBe(originalCamelCase(input, opt))
      }
    }
  })

  it('falls back cleanly when the host default locale is Turkish or Greek', async () => {
    const origLower = String.prototype.toLocaleLowerCase
    const origUpper = String.prototype.toLocaleUpperCase

    for (const simulatedLocale of ['tr', 'el'] as const) {
      vi.resetModules()
      String.prototype.toLocaleLowerCase = function (locales?: string | string[]) {
        return origLower.call(this, locales === undefined ? simulatedLocale : locales)
      }
      String.prototype.toLocaleUpperCase = function (locales?: string | string[]) {
        return origUpper.call(this, locales === undefined ? simulatedLocale : locales)
      }

      try {
        const mod = await import('../../src/index.js')
        if (simulatedLocale === 'tr') {
          expect(mod.camelCase('I-bar')).toBe('ıBar')
          expect(mod.pascalCase('i-bar')).toBe('İBar')
          expect(mod.snakeCase('I-BAR')).toBe('ı_bar')
          expect(mod.constantCase('i-bar')).toBe('İ_BAR')
          expect(mod.titleCase('i-bar')).toBe('İ Bar')
          expect(mod.sentenceCase('i-BAR')).toBe('İ bar')
        } else {
          expect(mod.camelCase('foo-άbar')).toBe('fooΑbar')
          expect(mod.constantCase('άbar')).toBe('ΑBAR')
        }
      } finally {
        String.prototype.toLocaleLowerCase = origLower
        String.prototype.toLocaleUpperCase = origUpper
        vi.resetModules()
      }
    }
  })
})
