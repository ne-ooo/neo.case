import { convertDelimited } from '../core/transform.js'
import type { CaseInput } from '../types.js'

/**
 * Convert to dot.case
 *
 * @param input - String or array to convert
 * @returns dot.case string
 *
 * @example
 * dotCase('fooBar')         // 'foo.bar'
 * dotCase('foo-bar')        // 'foo.bar'
 * dotCase(['foo', 'bar'])   // 'foo.bar'
 */
export function dotCase(input: CaseInput): string {
  return convertDelimited(input, '.', 0)
}
