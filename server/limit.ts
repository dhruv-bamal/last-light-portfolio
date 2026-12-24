/** Says whether one more is allowed: at most `most` within `span` milliseconds for each key. */
export function limiter(most: number, span: number, now: () => number = Date.now, keep = 5000) {
  const seen = new Map<string, number[]>()
  return (key: string) => {
    const t = now(), recent = (seen.get(key) ?? []).filter((at) => t - at < span), allowed = recent.length < most
    if (allowed) recent.push(t)
    // Put back at the end, so that the ones not heard of for longest are forgotten first.
    seen.delete(key); seen.set(key, recent)
    if (seen.size > keep) seen.delete(seen.keys().next().value!)
    return allowed
  }
}
