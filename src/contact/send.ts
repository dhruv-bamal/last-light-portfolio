import type { Message } from './message'

/**
 * `sent` only ever means that the mail service has confirmed that it took the message.
 * `unconnected`: there is no server behind this page, or it has no key yet, so nothing was sent.
 * `failed`: nothing was confirmed. The message may be tried again; it carries the same number, so it cannot arrive twice.
 */
export type Outcome = 'sent' | 'unconnected' | 'busy' | 'refused' | 'failed'
/** What tells a person from a script: a field nobody sees, and how long the writing took. */
export interface Signs { trap: string; took: number }

const said: Outcome[] = ['unconnected', 'busy', 'refused', 'failed']
let last = { text: '', id: '' }

export async function send(message: Message, signs: Signs): Promise<Outcome> {
  const text = JSON.stringify(message)
  if (last.text !== text) last = { text, id: crypto.randomUUID() }
  const r = await fetch('/api/contact', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit', signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({ ...message, ...signs, id: last.id }),
  })
  const outcome = (await r.json().catch(() => null) as { outcome?: unknown } | null)?.outcome
  if (r.ok && outcome === 'sent') { last = { text: '', id: '' }; return 'sent' }
  // The firewall and a server without this function answer in their own words.
  return said.find((o) => o === outcome) ?? (r.status === 429 ? 'busy' : r.status === 404 ? 'unconnected' : 'failed')
}
