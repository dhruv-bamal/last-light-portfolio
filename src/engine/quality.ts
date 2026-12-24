import type { Look } from './Pipeline'

export interface Quality extends Look { name: string; dpr: number; texture: number; shadow: number; particles: number }

const tiers: Quality[] = [
  { name: 'light', dpr: 1, texture: 512, shadow: 1024, particles: 0.35, samples: 0, ao: false, bokeh: false, mirror: 0, bloomLevels: 4 },
  { name: 'balanced', dpr: 1.1, texture: 512, shadow: 1024, particles: 0.6, samples: 2, ao: false, bokeh: false, mirror: 0.3, bloomLevels: 5 },
  { name: 'high', dpr: 1.2, texture: 1024, shadow: 1536, particles: 1, samples: 2, ao: true, bokeh: false, mirror: 0.35, bloomLevels: 5 },
  { name: 'cinema', dpr: 1.3, texture: 1024, shadow: 2048, particles: 1, samples: 2, ao: true, bokeh: true, mirror: 0.42, bloomLevels: 6 },
]

/** Before anything is taken out of the picture, it gets a little softer. That is hard to see, and needs nothing but new targets. */
const steps = [1, 0.9, 0.8]
/** Starts from what the device looks like, then only ever steps down when frames are slow, so it never flickers between looks. */
export class AdaptiveQuality {
  level: number
  private step = 0
  private samples = 0
  private total = 0
  private slow = 0
  constructor(private onChange: (q: Quality) => void) {
    const forced = new URLSearchParams(location.search).get('quality')
    const found = tiers.findIndex((t) => t.name === forced)
    // Brave answers with a random number of cores, so there it says nothing: it starts high, and the frames decide.
    const cores = 'brave' in navigator ? 8 : navigator.hardwareConcurrency || 4, touch = matchMedia('(pointer: coarse)').matches
    this.level = found >= 0 ? found : touch ? (cores >= 6 ? 1 : 0) : cores >= 8 ? 3 : cores > 4 ? 2 : 1
  }
  get current(): Quality { const t = tiers[this.level]!; return this.step ? { ...t, dpr: t.dpr * steps[this.step]! } : t }
  sample(ms: number) {
    if (ms > 250) return // a background tab or one stall, not a slow machine
    this.total += ms
    if (++this.samples < 90) return
    const average = this.total / this.samples
    this.samples = this.total = 0
    // Below 25 frames a second small steps would take half a minute.
    if (average > 40 && this.level) { this.level--; this.step = this.slow = 0; this.onChange(this.current); return }
    // A softer picture is hard to see, a stutter is not: that much is given up early. Effects only go when it is really slow.
    this.slow = average > (this.step < steps.length - 1 ? 18.4 : 21) ? this.slow + 1 : 0
    if (this.slow < 2 || (!this.level && this.step === steps.length - 1)) return
    this.slow = 0
    if (this.step < steps.length - 1) this.step++
    else { this.level--; this.step = 0 }
    this.onChange(this.current)
  }
}
