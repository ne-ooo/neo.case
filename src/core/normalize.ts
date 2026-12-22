import type { CaseInput } from '../types.js'

/** Normalize case-function input while preserving string input as-is. */
export function normalizeCaseInput(input: CaseInput): string {
  if (typeof input === 'string') {
    return input
  }

  if (!Array.isArray(input)) {
    throw new TypeError('Expected the input to be `string | string[]`')
  }

  const len = input.length
  let result = ''
  for (let index = 0; index < len; index++) {
    if (!(index in input)) continue
    const element = input[index]!
    const trimmed = element.trim()
    if (trimmed.length > 0) {
      result = result.length > 0 ? `${result}-${trimmed}` : trimmed
    }
  }
  return result
}
