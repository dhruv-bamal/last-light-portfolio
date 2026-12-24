import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import contact from '../api/contact'
import { deliver, letter, type Settings } from '../server/deliver'
import { limiter } from '../server/limit'
import { send } from '../src/contact/send'

const good = { name: 'Asha Rao', email: 'asha@example.com', message: 'Hello, I would like to talk about a role.', trap: '', took: 9000, id: '3f0c2f3e-8f0e-4b53-9f0e-0d3c1f6a7b10' }
const settings: Settings = { RESEND_API_KEY: 'test-key-of-nobody', CONTACT_TO: 'owner@example.com' }
const request = (body: unknown = good, headers: Record<string, string> = {}, method = 'POST') => new Request('https://last-light.example/api/contact', {
  method, headers: { origin: 'https://last-light.example', 'content-type': 'application/json', 'x-real-ip': '203.0.113.7', ...headers }, ...(method === 'POST' && { body: typeof body === 'string' ? body : JSON.stringify(body) }),
})
const open = () => ({ visitor: limiter(100, 1e6), everyone: limiter(100, 1e6) })
/** Stands in for Resend and remembers what it was given. */
function service(status = 200, body: unknown = { id: 'e-1' }) {
  const calls: { url: string; headers: Record<string, string>; mail: Record<string, unknown> }[] = []
  const call = (async (url: string, init: RequestInit) => { calls.push({ url, headers: init.headers as Record<string, string>, mail: JSON.parse(init.body as string) as Record<string, unknown> }); return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }) }) as unknown as typeof fetch
  return { calls, call }
}
const outcome = async (r: Response) => [r.status, ((await r.json()) as { outcome: string }).outcome]
let logged: string[]
beforeEach(() => { logged = []; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => void logged.push(a.join(' '))) })
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('the server behind the contact form', () => {
  it('hands a good message to Resend, once, and answers `sent` when Resend has confirmed it', async () => {
    const s = service()
    expect(await outcome(await deliver(request(), settings, s.call, open()))).toEqual([200, 'sent'])
    expect(s.calls).toHaveLength(1)
    const { url, headers, mail } = s.calls[0]!
    expect(url).toBe('https://api.resend.com/emails'); expect(headers.Authorization).toBe('Bearer test-key-of-nobody'); expect(headers['Idempotency-Key']).toBe(`contact/${good.id}`)
    expect(mail).toMatchObject({ to: ['owner@example.com'], reply_to: good.email, subject: 'Portfolio message from Asha Rao' })
    expect(mail.text).toContain(good.message); expect(mail).not.toHaveProperty('html')
  })
  it('never says `sent` when that is not certain', async () => {
    for (const [status, body, says] of [[500, {}, 'failed'], [401, { name: 'invalid_api_key' }, 'failed'], [403, { name: 'validation_error' }, 'failed'], [409, {}, 'failed'], [429, {}, 'busy'], [200, {}, 'failed'], [200, '<html>', 'failed'], [200, { id: '' }, 'failed']] as const)
      expect((await outcome(await deliver(request(), settings, service(status, body).call, open())))[1], `${status} ${JSON.stringify(body)}`).toBe(says)
    const gone = (async () => { throw new TypeError('fetch failed') }) as unknown as typeof fetch
    expect(await outcome(await deliver(request(), settings, gone, open()))).toEqual([502, 'failed'])
  })
  it('says that it is not connected while there is no key, and calls nobody', async () => {
    const s = service()
    expect(await outcome(await deliver(request(), {}, s.call, open()))).toEqual([503, 'unconnected']); expect(s.calls).toHaveLength(0)
  })
  it('refuses scripts, other sites and anything that is not a message, without calling Resend', async () => {
    const s = service(), no = async (r: Request) => (await outcome(await deliver(r, settings, s.call, open())))
    expect(await no(request(good, {}, 'GET'))).toEqual([405, 'refused'])
    for (const origin of ['https://elsewhere.example', 'null', '', 'https://last-light.example.evil.example']) expect(await no(request(good, { origin })), origin).toEqual([403, 'refused'])
    for (const type of ['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data']) expect(await no(request(good, { 'content-type': type })), type).toEqual([400, 'refused'])
    for (const body of ['', '{', 'null', '[]', '"text"', '7', `{"name":"${'x'.repeat(40_000)}"}`]) expect(await no(request(body)), body.slice(0, 20)).toEqual([400, 'refused'])
    for (const change of [{ trap: 'https://spam.example' }, { trap: undefined }, { took: 200 }, { took: undefined }, { took: '9000' }, { took: null }, { id: undefined }, { id: 'x\r\nEvil: 1' }, { name: '' }, { email: 'nobody' }, { message: 'Hi' }, { message: 'x'.repeat(4001) }, { name: { a: 1 } }])
      expect(await no(request({ ...good, ...change })), JSON.stringify(change).slice(0, 60)).toEqual([422, 'refused'])
    expect(s.calls).toHaveLength(0)
  })
  it('checks again what the page has checked: nobody can add a recipient, a header or markup', async () => {
    const s = service()
    await deliver(request({ ...good, name: 'Asha\r\nBcc: all@example.com', message: '<img src=x onerror=alert(1)> & a line', to: 'victim@example.com', from: 'bank@example.com', html: '<b>x</b>', bcc: 'victim@example.com' }), settings, s.call, open())
    const mail = s.calls[0]!.mail
    expect(Object.keys(mail).sort()).toEqual(['from', 'reply_to', 'subject', 'text', 'to'])
    expect(mail.subject).toBe('Portfolio message from Asha Bcc: all@example.com'); expect(mail.to).toEqual(['owner@example.com']); expect(mail.from).toContain('onboarding@resend.dev')
    expect(mail.text).toContain('<img src=x onerror=alert(1)> & a line')
  })
  it('accepts an address that mail services may not, and keeps it in the text', () => {
    const mail = letter({ name: 'A', email: 'नमस्ते@उदाहरण.भारत', message: 'Hello there' }, {})
    expect(mail).not.toHaveProperty('reply_to'); expect(mail.text).toContain('नमस्ते@उदाहरण.भारत'); expect(mail.to[0]).toMatch(/^[^\s:]+@[^\s:]+$/)
  })
  it('lets the longest message through, whatever it is written in', async () => {
    for (const c of ['x', 'न', '"', '🙂']) expect((await outcome(await deliver(request({ ...good, message: c.repeat(c === '🙂' ? 2000 : 4000) }), settings, service().call, open())))[1], c).toBe('sent')
  })
  it('limits each visitor and all of them together', async () => {
    const s = service(), limit = { visitor: limiter(5, 1e6), everyone: limiter(8, 1e6) }, from = async (ip: string) => (await outcome(await deliver(request(good, { 'x-real-ip': ip }), settings, s.call, limit)))[1]
    const one: unknown[] = []; for (let i = 0; i < 7; i++) one.push(await from('203.0.113.7'))
    expect(one).toEqual(['sent', 'sent', 'sent', 'sent', 'sent', 'busy', 'busy'])
    const others: unknown[] = []; for (let i = 0; i < 5; i++) others.push(await from(`198.51.100.${i}`))
    expect(others).toEqual(['sent', 'sent', 'sent', 'busy', 'busy']); expect(s.calls).toHaveLength(8)
  })
  it('sees one IPv6 connection as one visitor', async () => {
    const limit = { visitor: limiter(1, 1e6), everyone: limiter(9, 1e6) }, from = async (ip: string) => (await outcome(await deliver(request(good, { 'x-real-ip': ip }), settings, service().call, limit)))[1]
    expect([await from('2001:db8:1:2:aaaa::1'), await from('2001:db8:1:2:bbbb::9'), await from('2001:db8:1:3::1')]).toEqual(['sent', 'busy', 'sent'])
  })
  it('forgets a visitor when the time is over, and does not grow without end', () => {
    let t = 0; const ok = limiter(2, 100, () => t, 3)
    expect([ok('a'), ok('a'), ok('a')]).toEqual([true, true, false]); t = 99; expect(ok('a')).toBe(false); t = 101; expect(ok('a')).toBe(true)
    for (const k of ['b', 'c', 'd', 'e']) ok(k)
    expect(ok('a') && ok('a')).toBe(true) // forgotten, because three newer ones came in between
  })
  it('writes neither the message, the visitor nor the key into the logs', async () => {
    await deliver(request(), settings, service(403, { name: 'validation_error', message: 'You can only send testing emails to owner@example.com' }).call, open())
    expect(logged).toEqual(['contact: Resend answered 403 validation_error'])
    const failing = (async () => { throw new Error('asha@example.com test-key-of-nobody') }) as unknown as typeof fetch
    await deliver(request(), settings, failing, open()); expect(logged.join(' ')).not.toMatch(/asha|owner|test-key|Hello/i)
  })
  it('is what Vercel runs, and keeps the key out of everything the page can load', async () => {
    expect(await outcome(await contact.fetch(request(good, {}, 'GET')))).toEqual([405, 'refused'])
    const files = (readdirSync('src', { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => readFileSync(`src/${f}`, 'utf8'))
    for (const f of files) expect(f).not.toMatch(/RESEND|CONTACT_TO|api\.resend|server\/(deliver|limit)|\bre_[A-Za-z0-9]{8,}/)
    expect(readFileSync('server/deliver.ts', 'utf8')).not.toMatch(/\bre_[A-Za-z0-9]{8,}/)
  })
})

describe('the page side of it', () => {
  const m = { name: good.name, email: good.email, message: good.message }, signs = { trap: '', took: 9000 }
  const answers = (...list: (Response | Error)[]) => { const bodies: Record<string, unknown>[] = []; vi.stubGlobal('fetch', async (_: string, init: RequestInit) => { bodies.push(JSON.parse(init.body as string) as Record<string, unknown>); const a = list.shift()!; if (a instanceof Error) throw a; return a }); return bodies }
  const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status })
  it('believes `sent` only from the function itself', async () => {
    answers(json({ outcome: 'sent' })); expect(await send(m, signs)).toBe('sent')
    for (const [r, says] of [[json({ outcome: 'sent' }, 502), 'failed'], [new Response('<!doctype html>'), 'failed'], [json({}), 'failed'], [json({ outcome: 'hacked' }), 'failed'], [new Response('Too many', { status: 429 }), 'busy'], [new Response('Not found', { status: 404 }), 'unconnected'], [json({ outcome: 'unconnected' }, 503), 'unconnected'], [json({ outcome: 'refused' }, 422), 'refused']] as [Response, string][]) { answers(r); expect(await send(m, signs)).toBe(says) }
  })
  it('gives a message that is tried again the same number, and a new one a new number', async () => {
    const bodies = answers(json({ outcome: 'failed' }, 502), new TypeError('offline'), json({ outcome: 'sent' }), json({ outcome: 'sent' }), json({ outcome: 'failed' }, 502))
    await send(m, signs); await expect(send(m, signs)).rejects.toThrow('offline'); await send(m, signs); await send(m, signs); await send({ ...m, message: 'Something else entirely.' }, signs)
    const ids = bodies.map((b) => b.id); expect(ids[1]).toBe(ids[0]); expect(ids[2]).toBe(ids[0]); expect(new Set(ids).size).toBe(3)
  })
})
