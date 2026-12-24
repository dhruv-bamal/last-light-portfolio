/**
 * Helpers that take words out of the shared content. None of them ever stops the game: a sentence that was rewritten,
 * or removed, leaves a sign blank, and `npm run content` says which one.
 */
export const gaps: { where: string; what: string }[] = []
export const gap = (where: string, what: string) => { gaps.push({ where, what }); return '' }

/** Finds a wording in the content and returns its parts, or nothing. */
export function pick(where: string, what: string, texts: readonly string[], pattern: RegExp): string[] {
  for (const t of texts) { const m = t.match(pattern); if (m) return m.slice(1) }
  gap(where, what)
  return []
}
/** Puts any number of names on a fixed number of signs: signs without a name stay blank, and when there are too many names some share one. */
export const fit = (names: readonly string[], signs: number): string[] => names.length <= signs
  ? [...names, ...Array.from({ length: signs - names.length }, () => '')]
  : Array.from({ length: signs }, (_, i) => names.slice(Math.floor((i * names.length) / signs), Math.floor(((i + 1) * names.length) / signs)).join(', '))
