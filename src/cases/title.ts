import { convertDelimited } from '../core/transform.js'
import type { CaseInput } from '../types.js'

/**
 * Convert to Title Case
 *
 * @param input - String or array to convert
 * @returns Title Case string
 *
 * @example
 * titleCase('fooBar')         // 'Foo Bar'
 * titleCase('foo-bar')        // 'Foo Bar'
 * titleCase(['foo', 'bar'])   // 'Foo Bar'
 */
export function titleCase(input: CaseInput): string {
  return convertDelimited(input, ' ', 3)
}
