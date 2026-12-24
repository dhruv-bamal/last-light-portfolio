import { afterEach, expect, it, vi } from 'vitest'
import { AdaptiveQuality } from '../src/engine/quality'

const start = (cores: number, o: { touch?: boolean; brave?: boolean } = {}) => {
  vi.stubGlobal('navigator', { hardwareConcurrency: cores, ...(o.brave && { brave: {} }) }); vi.stubGlobal('location', { search: '' }); vi.stubGlobal('matchMedia', () => ({ matches: !!o.touch }))
  const seen: string[] = [], q = new AdaptiveQuality((k) => seen.push(`${k.name} ${k.dpr.toFixed(2)}`))
  return { q, seen, run: (ms: number, seconds: number) => { for (let t = 0; t < seconds * 1000; t += ms) q.sample(ms) } }
}
afterEach(() => vi.unstubAllGlobals())

it('starts with the full picture on a computer that can show it, whatever Brave says about it', () => {
  expect(start(10).q.current.name).toBe('cinema')
  for (const cores of [2, 5, 7]) expect(start(cores, { brave: true }).q.current.name).toBe('cinema')
  expect(start(8, { touch: true }).q.current.name).toBe('balanced')
})
it('changes nothing while frames are on time', () => {
  for (const ms of [8.3, 16.7, 17.5]) { const { run, seen } = start(10); run(ms, 120); expect(seen).toEqual([]) }
})
it('first gets softer when frames are a little late, and keeps every effect', () => {
  const { run, seen } = start(10); run(20, 60); expect(seen).toEqual(['cinema 1.17', 'cinema 1.04'])
})
it('comes down within seconds on a machine that is far too slow, and stops at the lightest look', () => {
  const { run, seen, q } = start(10); run(60, 6); expect(seen).toEqual(['high 1.20']); run(60, 60); expect(q.current.name).toBe('light')
})
it('takes one long stall for what it is', () => {
  const { q, seen } = start(10); for (let i = 0; i < 900; i++) q.sample(i % 90 ? 16.7 : 900); expect(seen).toEqual([])
})
