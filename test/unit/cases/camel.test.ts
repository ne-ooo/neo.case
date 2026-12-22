import { describe, it, expect } from 'vitest'
import { camelCase } from '../../../src/cases/camel.js'

describe('camelCase', () => {
  describe('basic conversions', () => {
    it('should convert kebab-case to camelCase', () => {
      expect(camelCase('foo-bar')).toBe('fooBar')
    })

    it('should convert snake_case to camelCase', () => {
      expect(camelCase('foo_bar')).toBe('fooBar')
    })

    it('should convert PascalCase to camelCase', () => {
      expect(camelCase('FooBar')).toBe('fooBar')
    })

    it('should convert dot.case to camelCase', () => {
      expect(camelCase('foo.bar')).toBe('fooBar')
    })

    it('should convert space separated to camelCase', () => {
      expect(camelCase('foo bar')).toBe('fooBar')
    })

    it('should convert CONSTANT_CASE to camelCase', () => {
      expect(camelCase('FOO_BAR')).toBe('fooBar')
    })

    it('should handle already camelCase', () => {
      expect(camelCase('fooBar')).toBe('fooBar')
    })
  })

  describe('array input (backward compatible with camelcase package)', () => {
    it('should convert array to camelCase', () => {
      expect(camelCase(['foo', 'bar'])).toBe('fooBar')
    })

    it('should handle array with multiple elements', () => {
      expect(camelCase(['foo', 'bar', 'baz'])).toBe('fooBarBaz')
    })

    it('should trim and filter empty strings from array', () => {
      expect(camelCase(['  foo  ', '', 'bar'])).toBe('fooBar')
    })

    it('should handle leading underscores in array (backward compatible)', () => {
      expect(camelCase(['__foo__', '--bar'])).toBe('__fooBar')
    })
  })

  describe('pascalCase option (backward compatible)', () => {
    it('should convert to PascalCase when option is true', () => {
      expect(camelCase('foo-bar', { pascalCase: true })).toBe('FooBar')
    })

    it('should convert array to PascalCase when option is true', () => {
      expect(camelCase(['foo', 'bar'], { pascalCase: true })).toBe('FooBar')
    })
  })

  describe('camelcase@9 options', () => {
    it('should preserve consecutive uppercase characters', () => {
      expect(camelCase('foo-BAR', {
        preserveConsecutiveUppercase: true,
      })).toBe('fooBAR')
      expect(camelCase('XMLHttpRequest', {
        preserveConsecutiveUppercase: true,
      })).toBe('XMLHttpRequest')
    })

    it('should not capitalize after numbers when disabled', () => {
      expect(camelCase('foo2bar', {
        capitalizeAfterNumber: false,
      })).toBe('foo2bar')
      expect(camelCase('Textures_3D', {
        capitalizeAfterNumber: false,
      })).toBe('textures3D')
    })
  })

  describe('special characters', () => {
    it('should preserve leading underscore', () => {
      expect(camelCase('_foo-bar')).toBe('_fooBar')
    })

    it('should preserve leading dollar sign', () => {
      expect(camelCase('$foo-bar')).toBe('$fooBar')
    })

    it('should preserve multiple leading underscores', () => {
      expect(camelCase('__foo-bar')).toBe('__fooBar')
    })

    it('should not treat slash as a camelcase separator', () => {
      expect(camelCase('foo/bar')).toBe('foo/bar')
    })

    it('should preserve dollar signs outside the leading prefix', () => {
      expect(camelCase('foo$')).toBe('foo$')
      expect(camelCase('$foo$')).toBe('$foo$')
    })
  })

  describe('numbers', () => {
    it('should handle numbers in string', () => {
      // Default behavior: capitalize after numbers
      expect(camelCase('foo2bar')).toBe('foo2Bar')
    })

    it('should handle numbers with separators', () => {
      expect(camelCase('foo-2-bar')).toBe('foo2Bar')
    })
  })

  describe('edge cases', () => {
    it('should return empty string for empty input', () => {
      expect(camelCase('')).toBe('')
    })

    it('should return empty string for whitespace only', () => {
      expect(camelCase('   ')).toBe('')
    })

    it('should handle single character', () => {
      expect(camelCase('a')).toBe('a')
    })

    it('should handle single word', () => {
      expect(camelCase('foo')).toBe('foo')
    })

    it('should handle multiple separators', () => {
      expect(camelCase('foo---bar')).toBe('fooBar')
    })

    it('should handle mixed separators', () => {
      expect(camelCase('foo_-bar.baz')).toBe('fooBarBaz')
    })

    it('should process long alternating-case input in linear time', () => {
      const input = 'aA'.repeat(64_000)
      const start = performance.now()

      expect(camelCase(input)).toBe(input)
      expect(performance.now() - start).toBeLessThan(1_000)
    })

    it('should return leading special chars for only special chars', () => {
      expect(camelCase('___')).toBe('___')
    })
  })

  describe('Unicode support', () => {
    it('should handle Unicode characters', () => {
      expect(camelCase('розовый_пушистый')).toBe('розовыйПушистый')
    })

    it('should detect Unicode case boundaries', () => {
      expect(camelCase('fooÄBar')).toBe('fooÄbar')
      expect(camelCase('БыстрыйТест')).toBe('быстрыйТест')
      expect(camelCase('αΒeta')).toBe('αΒeta')
    })

    it('should capitalize supplementary-plane Unicode letters', () => {
      expect(camelCase('𐐨word', { pascalCase: true })).toBe('𐐀word')
    })

    it('should capitalize an initial base with its combining marks', () => {
      expect(camelCase('i\u0307\u0300', {
        pascalCase: true,
        locale: 'lt',
      })).toBe('I\u0300')
    })

    it('should match camelcase@9 on separator backtracking, numbers, whitespace, and locale edge cases', () => {
      // Separator runs before non-identifier chars, with and without `_` backtracking
      expect(camelCase('foo-!bar')).toBe('foo-!bar')
      expect(camelCase('foo _-!bar')).toBe('foo_-!bar')
      expect(camelCase('foo    __$bar')).toBe('foo_$bar')
      expect(camelCase('Foo-!Bar')).toBe('foo-!bar')
      expect(camelCase('Foo _-!Bar')).toBe('foo_-!bar')
      expect(camelCase('Foo    __$Bar')).toBe('foo_$bar')

      // Trailing separators, single-char edge cases, numbers followed by letter+separator
      expect(camelCase('foo---')).toBe('foo')
      expect(camelCase('---')).toBe('')
      expect(camelCase('_-')).toBe('_')
      expect(camelCase('A')).toBe('a')
      expect(camelCase('a', { pascalCase: true })).toBe('A')
      expect(camelCase('A', { pascalCase: true })).toBe('A')
      expect(camelCase('foo2a-bar')).toBe('foo2aBar')
      expect(camelCase('foo2')).toBe('foo2')
      expect(camelCase('foo-2bar')).toBe('foo2Bar')
      expect(camelCase('foo2Bar')).toBe('foo2Bar')
      expect(camelCase('foo-Bar')).toBe('fooBar')
      expect(camelCase('Foo2A-Bar')).toBe('foo2aBar')
      expect(camelCase('Foo2_Bar')).toBe('foo2Bar')
      expect(camelCase('FOO-BAR', { preserveConsecutiveUppercase: true })).toBe('FOOBAR')
      expect(camelCase('Foo-BAR', { preserveConsecutiveUppercase: true })).toBe('fooBAR')

      // Non-ASCII boundaries, Unicode whitespace, and locale single-char edge cases
      expect(camelCase('\u00a0foo-bar\u00a0')).toBe('fooBar')
      expect(camelCase('foo-Ä')).toBe('fooÄ')
      expect(camelCase('foo2Ä')).toBe('foo2Ä')
      expect(camelCase('FooÄ')).toBe('fooÄ')
      expect(camelCase('Ä')).toBe('ä')
      expect(camelCase('ä', { pascalCase: true })).toBe('Ä')
      expect(camelCase('fooǅbar')).toBe('fooǆbar')
      expect(camelCase('Über_2АБВ-тест', {
        capitalizeAfterNumber: false,
        preserveConsecutiveUppercase: true,
      })).toBe('über2АБВТест')
      expect(camelCase('_-', { locale: 'tr-TR' })).toBe('_')
      expect(camelCase('   ', { locale: 'tr-TR' })).toBe('')
      expect(camelCase('___', { locale: 'tr-TR' })).toBe('___')
      expect(camelCase('i', { locale: 'tr-TR', pascalCase: true })).toBe('İ')
      expect(camelCase('I', { locale: 'tr-TR' })).toBe('ı')
      expect(camelCase('foo-2-bar', { locale: 'tr-TR', capitalizeAfterNumber: false })).toBe('foo2Bar')

      // Sparse array inputs skip holes
      const sparse: string[] = []
      sparse[0] = 'foo'
      sparse[2] = 'bar'
      expect(camelCase(sparse)).toBe('fooBar')

      // Array normalization snapshots initial length like Array.prototype.map
      const mutating: string[] = ['placeholder']
      Object.defineProperty(mutating, 0, {
        enumerable: true,
        configurable: true,
        get() {
          mutating.push('bar')
          return 'foo'
        },
      })
      expect(camelCase(mutating)).toBe('foo')

      // Linear-time Unicode separator post-processing on unmatched runs
      const unmatched = `a${'-'.repeat(16_000)}€`
      const start = performance.now()
      expect(camelCase(unmatched)).toBe(unmatched)
      expect(camelCase(`a${' _'.repeat(8_000)}€`)).toBe('a_€')
      expect(performance.now() - start).toBeLessThan(200)
    })
  })
})
