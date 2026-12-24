import { describe, expect, it } from 'vitest'
import { check, clean, EMPTY, LIMITS } from '../src/contact/message'

const good = { name: 'Asha Rao', email: 'asha@example.com', message: 'Hello, I would like to talk about a role.' }
describe('a message from a visitor', () => {
  it('is accepted when all three things are there', () => { expect(check(clean(good))).toEqual({}) })
  it('says what is missing, one by one', () => {
    expect(Object.keys(check(EMPTY))).toEqual(['name', 'email', 'message'])
    expect(check(clean({ ...good, name: '   ' }))).toEqual({ name: 'Enter your name.' })
    expect(Object.keys(check(clean({ ...good, message: 'Hi' })))).toEqual(['message'])
  })
  it('knows a complete address from an incomplete one', () => {
    for (const email of ['a@b.co', 'first.last+jobs@mail.example.co.in', "o'neil@example.com", 'नमस्ते@उदाहरण.भारत']) expect(check(clean({ ...good, email })), email).toEqual({})
    for (const email of ['asha', 'asha@', '@example.com', 'asha@example', 'asha@example.', 'a b@example.com', 'a@b@example.com', 'a@example.com,b@example.com', 'Asha <asha@example.com>', `${'a'.repeat(250)}@example.com`]) expect(check(clean({ ...good, email })), email).toHaveProperty('email')
  })
  it('cannot smuggle a second line into anything that becomes a header', () => {
    const m = clean({ ...good, name: 'Asha\r\nBcc: everyone@example.com', email: 'asha@example.com\nBcc: everyone@example.com' })
    expect(m.name).toBe('Asha Bcc: everyone@example.com'); expect(m.email).not.toMatch(/[\r\n]/); expect(check(m)).toHaveProperty('email')
    expect(clean({ ...good, name: 'A\u2028B\u0000C\u202eD' }).name).toBe('A B C D')
  })
  it('keeps the paragraphs of a message, and nothing that is not text', () => {
    expect(clean({ ...good, message: ' One\r\n\r\nTwo\u0007\u0000\n\n\n\n\nThree ' }).message).toBe('One\n\nTwo\n\n\nThree')
    const script = '<script>alert(1)</script> & "quotes"'
    expect(clean({ ...good, message: script }).message).toBe(script) // plain text stays what it is; it is never used as markup
  })
  it('is limited in length', () => {
    expect(check(clean({ ...good, name: 'x'.repeat(LIMITS.name + 1), message: 'x'.repeat(LIMITS.message + 1) }))).toEqual({ name: expect.stringContaining('80'), message: expect.stringContaining('4001') })
  })
  it('survives anything else that is sent to it', () => {
    for (const v of [null, undefined, 7, 'text', [], { name: {}, email: ['a@b.co'], message: 12 }, Object.create(null)]) expect(clean(v)).toEqual(EMPTY)
  })
})
