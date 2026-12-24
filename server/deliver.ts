// The server side of the contact form. Imports end in .js because Node runs the compiled files as they are.
import { check, clean, type Message } from '../src/contact/message.js'
import type { Outcome } from '../src/contact/send.js'
import { profile } from '../src/content/portfolio.js'
import { limiter } from './limit.js'

export interface Settings {
  /** Without it nothing can be sent, and the form says so. */
  RESEND_API_KEY?: string
  /** Where messages arrive. With Resend's own sender this must be the address of the Resend account. */
  CONTACT_TO?: string
  /** Needs a domain that is verified at Resend. */
  CONTACT_FROM?: string
}
const SERVICE = 'https://api.resend.com/emails', SENDER = 'Last Light <onboarding@resend.dev>'
/** The longest message, with every character escaped, fits in here. */
const BYTES = 32_000
/** Nobody fills in three fields faster than this. */
const FASTEST = 1500
const PATIENCE = 8000
const STATUS: Record<Outcome, number> = { sent: 200, refused: 422, busy: 429, failed: 502, unconnected: 503 }

const MINUTE = 60_000
/** Kept in memory, so they start again with every new instance. The firewall rule in the README counts across all of them. */
const limits = { visitor: limiter(5, 10 * MINUTE), everyone: limiter(30, 60 * MINUTE) }

const answer = (outcome: Outcome, status = STATUS[outcome], headers = {}) => Response.json({ outcome }, { status, headers: { 'Cache-Control': 'no-store', ...headers } })

/** Vercel sets these itself, so a visitor cannot choose them. One household or phone has a whole /64 of IPv6 addresses. */
function visitor(headers: Headers) {
  const ip = headers.get('x-real-ip') ?? headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip
}
/** Browsers always say where a form was sent from. Other sites may not use this one. */
function fromHere(request: Request) {
  try { return new URL(request.headers.get('origin') ?? '').host === (request.headers.get('host') ?? new URL(request.url).host) } catch { return false }
}
async function read(request: Request): Promise<Record<string, unknown> | null> {
  if (!/^application\/json\b/i.test(request.headers.get('content-type') ?? '') || Number(request.headers.get('content-length') ?? 0) > BYTES) return null
  const text = await request.text()
  if (text.length > BYTES) return null
  try { const v: unknown = JSON.parse(text); return typeof v === 'object' && v !== null && !Array.isArray(v) ? v as Record<string, unknown> : null } catch { return null }
}

/** Plain text only: there is no HTML version, so nothing a visitor writes can become markup. */
export const letter = (m: Message, settings: Settings) => ({
  from: settings.CONTACT_FROM || SENDER,
  to: [settings.CONTACT_TO || profile.email.href.replace('mailto:', '')],
  subject: `Portfolio message from ${m.name}`,
  // Mail services do not take every address there is. It always stands in the text as well.
  ...(/^[\x21-\x7e]+$/.test(m.email) && { reply_to: m.email }),
  text: `${m.message}\n\n--\nName: ${m.name}\nEmail: ${m.email}\n\nSent with the contact form of your portfolio. The address was typed in by the visitor and has not been verified.`,
})

/** `sent` is only answered once Resend has taken the message and given it a number. */
async function post(m: Message, id: string, settings: Settings, call: typeof fetch): Promise<Outcome> {
  try {
    const r = await call(SERVICE, {
      method: 'POST', signal: AbortSignal.timeout(PATIENCE), body: JSON.stringify(letter(m, settings)),
      // The same message tried again within a day does not arrive twice.
      headers: { Authorization: `Bearer ${settings.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': `contact/${id}` },
    })
    const said = await r.json().catch(() => null) as { id?: unknown; name?: unknown } | null
    if (r.ok && typeof said?.id === 'string' && said.id) return 'sent'
    // Never the message, the address or the key. Resend's own explanation can contain an address, so only its short name is kept.
    console.error(`contact: Resend answered ${r.status} ${typeof said?.name === 'string' ? said.name.slice(0, 60) : ''}`)
    return r.status === 429 ? 'busy' : 'failed'
  } catch (e) {
    console.error(`contact: Resend could not be reached (${e instanceof Error ? e.name : 'unknown'})`)
    return 'failed'
  }
}

export async function deliver(request: Request, settings: Settings, call: typeof fetch = fetch, limit = limits): Promise<Response> {
  if (request.method !== 'POST') return answer('refused', 405, { Allow: 'POST' })
  if (!fromHere(request)) return answer('refused', 403)
  const sent = await read(request)
  if (!sent) return answer('refused', 400)
  // A field nobody sees was filled in, or it was written faster than anyone can write.
  if (sent.trap !== '' || typeof sent.took !== 'number' || !(sent.took >= FASTEST)) return answer('refused')
  const message = clean(sent), id = typeof sent.id === 'string' && /^[\da-f-]{36}$/i.test(sent.id) ? sent.id : null
  if (!id || Object.keys(check(message)).length) return answer('refused')
  if (!settings.RESEND_API_KEY) return answer('unconnected')
  if (!limit.visitor(visitor(request.headers)) || !limit.everyone('all')) return answer('busy')
  return answer(await post(message, id, settings, call))
}
