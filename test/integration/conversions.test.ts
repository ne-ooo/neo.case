import { describe, it, expect } from 'vitest'
import {
  camelCase,
  pascalCase,
  snakeCase,
  kebabCase,
  constantCase,
  dotCase,
  pathCase,
  sentenceCase,
  titleCase,
  trainCase,
} from '../../src/index.js'

describe('Round-trip conversions', () => {
  it('should convert between camelCase and snake_case', () => {
    const input = 'fooBarBaz'
    const snake = snakeCase(input)      // 'foo_bar_baz'
    const camel = camelCase(snake)      // 'fooBarBaz'
    expect(camel).toBe(input)
  })

  it('should convert between camelCase and kebab-case', () => {
    const input = 'fooBarBaz'
    const kebab = kebabCase(input)      // 'foo-bar-baz'
    const camel = camelCase(kebab)      // 'fooBarBaz'
    expect(camel).toBe(input)
  })

  it('should convert between all cases', () => {
    const input = 'foo-bar-baz'

    const camel = camelCase(input)        // 'fooBarBaz'
    const pascal = pascalCase(camel)      // 'FooBarBaz'
    const snake = snakeCase(pascal)       // 'foo_bar_baz'
    const kebab = kebabCase(snake)        // 'foo-bar-baz'
    const constant = constantCase(kebab)  // 'FOO_BAR_BAZ'
    const dot = dotCase(constant)         // 'foo.bar.baz'
    const path = pathCase(dot)            // 'foo/bar/baz'

    expect(kebabCase(path)).toBe(input)
  })

  it('should handle complex conversions', () => {
    const input = 'XMLHttpRequest'

    const kebab = kebabCase(input)        // 'xml-http-request'
    const snake = snakeCase(kebab)        // 'xml_http_request'
    const pascal = pascalCase(snake)      // 'XmlHttpRequest'

    expect(pascal).toBe('XmlHttpRequest')
  })

  it('should preserve case through transformations', () => {
    const testCases = [
      { input: 'foo', cases: ['foo', 'Foo', 'foo', 'foo', 'FOO'] },
      { input: 'fooBar', cases: ['fooBar', 'FooBar', 'foo_bar', 'foo-bar', 'FOO_BAR'] },
      { input: 'foo-bar-baz', cases: ['fooBarBaz', 'FooBarBaz', 'foo_bar_baz', 'foo-bar-baz', 'FOO_BAR_BAZ'] },
    ]

    for (const { input, cases: expectedCases } of testCases) {
      expect(camelCase(input)).toBe(expectedCases[0])
      expect(pascalCase(input)).toBe(expectedCases[1])
      expect(snakeCase(input)).toBe(expectedCases[2])
      expect(kebabCase(input)).toBe(expectedCases[3])
      expect(constantCase(input)).toBe(expectedCases[4])
    }
  })
})

describe('Array input conversions', () => {
  it('should convert array to all cases', () => {
    const input = ['foo', 'bar', 'baz']

    expect(camelCase(input)).toBe('fooBarBaz')
    expect(pascalCase(input)).toBe('FooBarBaz')
    expect(snakeCase(input)).toBe('foo_bar_baz')
    expect(kebabCase(input)).toBe('foo-bar-baz')
    expect(constantCase(input)).toBe('FOO_BAR_BAZ')
    expect(dotCase(input)).toBe('foo.bar.baz')
    expect(pathCase(input)).toBe('foo/bar/baz')
    expect(sentenceCase(input)).toBe('Foo bar baz')
    expect(titleCase(input)).toBe('Foo Bar Baz')
    expect(trainCase(input)).toBe('Foo-Bar-Baz')
  })

  it('should trim array elements and remove empty elements', () => {
    const input = ['\tfoo\t', '', '\u2003bar\u00a0']

    expect(camelCase(input)).toBe('fooBar')
    expect(pascalCase(input)).toBe('FooBar')
    expect(snakeCase(input)).toBe('foo_bar')
    expect(kebabCase(input)).toBe('foo-bar')
    expect(constantCase(input)).toBe('FOO_BAR')
    expect(dotCase(input)).toBe('foo.bar')
    expect(pathCase(input)).toBe('foo/bar')
    expect(sentenceCase(input)).toBe('Foo bar')
    expect(titleCase(input)).toBe('Foo Bar')
    expect(trainCase(input)).toBe('Foo-Bar')
  })
})

describe('Special character handling', () => {
  it('should preserve leading underscores across cases', () => {
    const input = '__fooBar'

    expect(camelCase(input)).toBe('__fooBar')
    expect(snakeCase(input)).toBe('__foo_bar')
    expect(kebabCase(input)).toBe('__foo-bar')
  })

  it('should handle numbers consistently', () => {
    const input = 'foo2Bar'

    // camelCase capitalizes after numbers by default
    expect(camelCase(input)).toBe('foo2Bar')
    expect(snakeCase(input)).toBe('foo_2_bar')
    expect(kebabCase(input)).toBe('foo-2-bar')
    expect(constantCase(input)).toBe('FOO_2_BAR')
  })

  it('should handle single-character words, trailing separators, and Unicode across delimited cases', () => {
    expect(titleCase('a-b')).toBe('A B')
    expect(titleCase('aBar')).toBe('A Bar')
    expect(titleCase('foo-a')).toBe('Foo A')
    expect(titleCase('FOO-BAR')).toBe('Foo Bar')
    expect(titleCase('aFOO')).toBe('A Foo')
    expect(titleCase('foo-')).toBe('Foo')
    expect(titleCase('foo-Ä')).toBe('Foo Ä')
    expect(titleCase('_fooBar')).toBe('_foo Bar')
    expect(sentenceCase('foo-BAR')).toBe('Foo bar')
    expect(sentenceCase('_fooBar')).toBe('_foo bar')
    expect(sentenceCase('foo-Ä')).toBe('Foo ä')
    expect(constantCase('ÜberAlles')).toBe('ÜBER_ALLES')
    expect(snakeCase('foo-Ä')).toBe('foo_ä')
    expect(kebabCase('foo-')).toBe('foo')
    expect(snakeCase('foo-bar-Ä')).toBe('foo_bar_ä')
  })

  it('should reject invalid non-string, non-array inputs in delimited converters', () => {
    for (const invalid of [123, false, {}, { length: 1, 0: 'a' }]) {
      expect(() => snakeCase(invalid as never)).toThrow(TypeError)
      expect(() => kebabCase(invalid as never)).toThrow(TypeError)
      expect(() => constantCase(invalid as never)).toThrow(TypeError)
      expect(() => titleCase(invalid as never)).toThrow(TypeError)
    }
  })
})
