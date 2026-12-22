import { convertDelimited } from '../core/transform.js'
import type { CaseInput } from '../types.js'

/**
 * Convert to snake_case
 *
 * @param input - String or array to convert
 * @returns snake_case string
 *
 * @example
 * snakeCase('fooBar')         // 'foo_bar'
 * snakeCase('FooBar')         // 'foo_bar'
 * snakeCase('foo-bar')        // 'foo_bar'
 * snakeCase(['foo', 'bar'])   // 'foo_bar'
 */
export function snakeCase(input: CaseInput): string {
  return convertDelimited(input, '_', 0)
}
