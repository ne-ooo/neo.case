import { describe, it, expect } from 'vitest'
import { split } from '../../../src/core/split.js'

describe('split', () => {
  describe('camelCase and PascalCase', () => {
    it('should split camelCase', () => {
      expect(split('fooBar')).toEqual(['foo', 'Bar'])
    })

    it('should split PascalCase', () => {
      expect(split('FooBar')).toEqual(['Foo', 'Bar'])
    })

    it('should split multiple words in camelCase', () => {
      expect(split('fooBarBaz')).toEqual(['foo', 'Bar', 'Baz'])
    })

    it('should split consecutive uppercase', () => {
      expect(split('FOOBar')).toEqual(['FOO', 'Bar'])
    })

    it('should split XMLHttpRequest style', () => {
      expect(split('XMLHttpRequest')).toEqual(['XML', 'Http', 'Request'])
    })

    it('should split non-ASCII camelCase boundaries', () => {
      expect(split('БыстрыйТест')).toEqual(['Быстрый', 'Тест'])
      expect(split('αΒeta')).toEqual(['α', 'Βeta'])
    })

    it('should treat combining marks as part of the preceding letter', () => {
      expect(split('a\u0301Bar')).toEqual(['a\u0301', 'Bar'])
      expect(split('XMLH\u0301ttpRequest')).toEqual([
        'XML',
        'H\u0301ttp',
        'Request',
      ])
    })

    it('should treat Unicode titlecase letters as uppercase boundaries', () => {
      expect(split('fooǅbar')).toEqual(['foo', 'ǅbar'])
    })
  })

  describe('snake_case, kebab-case, and separators', () => {
    it('should split snake_case', () => {
      expect(split('foo_bar')).toEqual(['foo', 'bar'])
    })

    it('should split kebab-case', () => {
      expect(split('foo-bar')).toEqual(['foo', 'bar'])
    })

    it('should split dot.case', () => {
      expect(split('foo.bar')).toEqual(['foo', 'bar'])
    })

    it('should split space separated', () => {
      expect(split('foo bar')).toEqual(['foo', 'bar'])
    })

    it('should split CONSTANT_CASE', () => {
      expect(split('FOO_BAR')).toEqual(['FOO', 'BAR'])
    })

    it('should handle multiple separators', () => {
      expect(split('foo_-bar')).toEqual(['foo', 'bar'])
    })

    it('should handle mixed separators', () => {
      expect(split('foo-bar_baz.qux')).toEqual(['foo', 'bar', 'baz', 'qux'])
    })
  })

  describe('numbers', () => {
    it('should split number followed by letter', () => {
      expect(split('foo2Bar')).toEqual(['foo', '2', 'Bar'])
    })

    it('should split multiple numbers', () => {
      expect(split('foo2bar3baz')).toEqual(['foo', '2', 'bar', '3', 'baz'])
    })

    it('should handle number at start', () => {
      expect(split('2fooBar')).toEqual(['2', 'foo', 'Bar'])
    })

    it('should handle number at end', () => {
      expect(split('fooBar2')).toEqual(['foo', 'Bar', '2'])
    })
  })

  describe('special characters', () => {
    it('should preserve leading underscore', () => {
      expect(split('_fooBar')).toEqual(['_foo', 'Bar'])
    })

    it('should preserve leading dollar sign', () => {
      expect(split('$fooBar')).toEqual(['$foo', 'Bar'])
    })

    it('should preserve trailing underscore', () => {
      expect(split('fooBar_')).toEqual(['foo', 'Bar_'])
    })

    it('should preserve leading and trailing underscores', () => {
      expect(split('__fooBar__')).toEqual(['__foo', 'Bar__'])
    })
  })

  describe('edge cases', () => {
    it('should return empty array for empty string', () => {
      expect(split('')).toEqual([])
    })

    it('should handle single character', () => {
      expect(split('a')).toEqual(['a'])
    })

    it('should handle single word', () => {
      expect(split('foo')).toEqual(['foo'])
    })

    it('should handle all uppercase', () => {
      expect(split('FOO')).toEqual(['FOO'])
    })

    it('should handle only separators', () => {
      expect(split('___')).toEqual(['___'])
    })

    it('should filter out empty words from consecutive separators', () => {
      expect(split('foo---bar')).toEqual(['foo', 'bar'])
    })

    it('should process long uppercase input in linear time', () => {
      const input = 'A'.repeat(32_000)
      const start = performance.now()

      expect(split(input)).toEqual([input])
      expect(performance.now() - start).toBeLessThan(250)
    })

    it('should process long combining-mark runs in linear time', () => {
      const marks = '\u0301'.repeat(16_000)
      const input = `a${marks}B`
      const start = performance.now()

      expect(split(input)).toEqual([`a${marks}`, 'B'])
      expect(performance.now() - start).toBeLessThan(500)
    })

    it('should handle diverse Unicode categories, mixed ASCII/Unicode separators, and prefix-only inputs', () => {
      expect(split('foo-Ä')).toEqual(['foo', 'Ä'])
      expect(split('Ä-Б--В')).toEqual(['Ä', 'Б', 'В'])
      expect(split('漢字١٢€a\u0591B')).toEqual(['漢字', '١٢€a\u0591', 'B'])
      expect(split('_--')).toEqual(['_'])
      expect(split('---')).toEqual([])
      expect(split('𐐨𐐀')).toEqual(['𐐨', '𐐀'])
      expect(() => split(1 as never)).toThrow(TypeError)
    })
  })
})
