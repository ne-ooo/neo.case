import { convertDelimited } from '../core/transform.js'
import type { CaseInput } from '../types.js'

/**
 * Convert to kebab-case
 *
 * @param input - String or array to convert
 * @returns kebab-case string
 *
 * @example
 * kebabCase('fooBar')         // 'foo-bar'
 * kebabCase('FooBar')         // 'foo-bar'
 * kebabCase('foo_bar')        // 'foo-bar'
 * kebabCase(['foo', 'bar'])   // 'foo-bar'
 */
export function kebabCase(input: CaseInput): string {
  return convertDelimited(input, '-', 0)
}
