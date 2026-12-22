import { convertDelimited } from '../core/transform.js'
import type { CaseInput } from '../types.js'

/**
 * Convert to Sentence case
 *
 * @param input - String or array to convert
 * @returns Sentence case string
 *
 * @example
 * sentenceCase('fooBar')         // 'Foo bar'
 * sentenceCase('foo-bar')        // 'Foo bar'
 * sentenceCase(['foo', 'bar'])   // 'Foo bar'
 */
export function sentenceCase(input: CaseInput): string {
  return convertDelimited(input, ' ', 2)
}
