import { convertDelimited } from '../core/transform.js'
import type { CaseInput } from '../types.js'

/**
 * Convert to CONSTANT_CASE
 *
 * @param input - String or array to convert
 * @returns CONSTANT_CASE string
 *
 * @example
 * constantCase('fooBar')         // 'FOO_BAR'
 * constantCase('foo-bar')        // 'FOO_BAR'
 * constantCase(['foo', 'bar'])   // 'FOO_BAR'
 */
export function constantCase(input: CaseInput): string {
  return convertDelimited(input, '_', 1)
}
