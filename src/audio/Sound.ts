import { clamp, damp, smooth } from '../core/math'
import { finish, type Steps } from '../core/steps'
import type { Cue } from '../world/Chapter'

export interface Heard { speed: number; grounded: boolean; flying: boolean; energy: number; place: number; wind: number; awake: number; lift: boolean; /** How hard the engines of a ship are working, 0 to 1. */ roar?: number }
export interface Where { pan: number; distance: number }

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12)
/** Chords the music wanders through, as notes; each stretch of the journey has its own. */
const harmony: { from: number; chords: number[][]; gap: number; level: number }[] = [
  { from: -99, chords: [[38, 53, 57, 64], [36, 52, 55, 62], [34, 53, 57, 60]], gap: 3.6, level: 0.75 },
  { from: 18, chords: [[41, 53, 57, 60, 64], [38, 53, 57, 62], [36, 52, 55, 60]], gap: 2.9, level: 0.8 },
  { from: 40, chords: [[34, 53, 58, 62, 65], [36, 55, 60, 64], [38, 57, 60, 65], [31, 55, 58, 62]], gap: 2.6, level: 1 },
  { from: 63, chords: [[31, 50, 55, 58], [34, 50, 53, 58], [29, 48, 53, 57]], gap: 3.8, level: 0.7 },
  { from: 76, chords: [[41, 57, 60, 65, 69], [36, 55, 60, 64, 67], [34, 58, 62, 65, 70], [38, 57, 62, 65, 69]], gap: 2.0, level: 1.1 },
  { from: 99, chords: [[41, 60, 64, 69, 72], [34, 58, 65, 69, 74], [36, 60, 64, 67, 74], [38, 60, 65, 69, 77]], gap: 2.3, level: 1 }, // morning on the campus
  { from: 147, chords: [[34, 53, 58, 65, 69], [31, 53, 58, 62, 69], [36, 55, 58, 65]], gap: 3.0, level: 0.8 }, // over the water
  { from: 161, chords: [[38, 53, 60, 64], [34, 53, 57, 64], [31, 50, 58, 65]], gap: 3.3, level: 0.75 }, // the theatre
  { from: 187, chords: [[41, 57, 60, 65, 72], [38, 57, 62, 65, 69], [34, 58, 62, 65, 74], [36, 58, 60, 64, 67]], gap: 1.8, level: 1.05 }, // what is left of the fair
  { from: 217, chords: [[33, 52, 57, 60], [29, 48, 57, 60], [31, 50, 55, 62]], gap: 3.8, level: 0.75 }, // the way down
  { from: 247, chords: [[33, 52, 59, 64, 71], [29, 53, 60, 64, 67], [36, 52, 59, 67, 71], [31, 50, 57, 62, 71]], gap: 1.9, level: 0.82 }, // the great hall wakes
  { from: 300, chords: [[38, 53, 57, 64], [33, 52, 57, 60], [34, 50, 57, 65]], gap: 2.5, level: 0.68 }, // the vault
  { from: 321, chords: [[33, 52, 57, 64, 71], [41, 53, 60, 64, 72], [36, 55, 59, 64, 74], [38, 54, 57, 66, 73]], gap: 2.1, level: 0.9 }, // the processor
  { from: 342, chords: [[41, 57, 60, 64, 72], [36, 55, 60, 64, 71], [38, 57, 60, 65, 69]], gap: 2.6, level: 0.85 }, // where people worked
  { from: 367, chords: [[33, 52, 57, 60, 67], [31, 50, 57, 62, 66], [29, 48, 57, 64, 67]], gap: 2.9, level: 0.78 }, // under the lift
  { from: 382, chords: [[38, 57, 60, 64, 69], [34, 57, 62, 65, 69], [31, 53, 58, 62, 69], [33, 55, 59, 62, 64]], gap: 2.7, level: 0.95 }, // rain on the avenue
  { from: 416, chords: [[33, 52, 59, 60, 67], [29, 57, 60, 64, 69], [36, 55, 59, 64, 71], [31, 50, 57, 59, 66]], gap: 2.1, level: 0.9 }, // the exchange
  { from: 447, chords: [[31, 50, 58, 62, 65], [29, 53, 57, 60, 67], [34, 53, 58, 62, 69]], gap: 3.2, level: 0.8 }, // over the fallen tower and the canal
  { from: 494, chords: [[41, 57, 60, 64, 69], [38, 53, 60, 65, 69], [34, 58, 62, 65, 72], [36, 58, 62, 64, 70]], gap: 1.9, level: 1.05 }, // the market
  { from: 522, chords: [[33, 52, 57, 60, 64], [29, 53, 57, 60, 64], [31, 50, 55, 59, 62]], gap: 3.4, level: 0.8 }, // in front of the archives
  { from: 536, chords: [[33, 52, 59, 64], [31, 50, 57, 62], [29, 48, 57, 64]], gap: 3.5, level: 0.72 }, // a lobby without anybody in it
  { from: 554, chords: [[29, 53, 60, 64, 67], [36, 55, 59, 64, 71], [33, 52, 60, 64, 71], [31, 50, 57, 62, 66]], gap: 2.6, level: 0.92 }, // the hollow
  { from: 571, chords: [[31, 50, 58, 62, 65], [34, 53, 57, 62, 65], [29, 53, 57, 60, 64]], gap: 3.2, level: 0.74 }, // forty desks
  { from: 597, chords: [[38, 57, 60, 64, 69], [34, 53, 60, 62, 69], [41, 57, 60, 64, 67], [36, 55, 62, 64, 67]], gap: 1.9, level: 0.92 }, // the archive
  { from: 624, chords: [[34, 58, 62, 65, 69], [41, 57, 60, 65, 72], [36, 55, 60, 64, 67]], gap: 1.8, level: 1 }, // something golden behind the next doors
  { from: 654, chords: [[38, 57, 62, 64, 69], [34, 58, 62, 65, 69], [29, 57, 60, 64, 67], [36, 55, 62, 64, 67]], gap: 2.3, level: 0.95 }, // an empty hall for thousands
  { from: 683, chords: [[41, 57, 60, 65, 69], [38, 57, 60, 65, 69], [34, 58, 62, 65, 74], [36, 58, 60, 64, 67]], gap: 1.7, level: 1.05 }, // the middle of it
  { from: 707, chords: [[34, 58, 62, 65, 69], [36, 55, 60, 64, 67], [38, 57, 60, 65, 69]], gap: 2.6, level: 0.85 }, // over the broken floor
  { from: 727, chords: [[41, 57, 60, 65, 72], [36, 55, 60, 67, 72], [38, 57, 62, 65, 69], [34, 58, 62, 65, 72]], gap: 1.9, level: 1.05 }, // evening, and wind
  { from: 750, chords: [[41, 60, 64, 67, 72], [38, 57, 64, 65, 72], [34, 58, 62, 65, 69], [36, 55, 62, 64, 67]], gap: 2.1, level: 1 }, // a station above the clouds
  { from: 780, chords: [[34, 57, 62, 65, 74], [41, 57, 60, 67, 72], [36, 55, 60, 64, 74]], gap: 2.3, level: 0.95 }, // under the tower
  { from: 794, chords: [[38, 57, 62, 64, 69], [31, 55, 58, 62, 69], [36, 55, 62, 64, 67]], gap: 3.0, level: 0.8 }, // over the cut
  { from: 813, chords: [[33, 52, 60, 64, 71], [29, 53, 60, 64, 69], [36, 55, 59, 64, 71]], gap: 2.2, level: 0.9 }, // where noise was taken apart
  { from: 834, chords: [[41, 57, 60, 65, 69], [38, 57, 62, 65, 72], [34, 58, 62, 65, 74], [36, 60, 64, 67, 72]], gap: 1.8, level: 1.05 }, // the great dish
  { from: 872, chords: [[38, 57, 62, 66, 69], [43, 59, 62, 66, 71], [35, 54, 62, 66, 69], [45, 57, 61, 64, 69]], gap: 2.2, level: 0.95 }, // where everybody left from
  { from: 912, chords: [[43, 59, 62, 66, 69], [38, 57, 62, 66, 74], [40, 59, 64, 67, 71], [45, 57, 62, 64, 73]], gap: 1.9, level: 1.05 }, // the one that is still here
  { from: 980, chords: [[38, 62, 66, 69, 76], [43, 59, 66, 71, 74], [47, 62, 66, 69, 73], [45, 61, 64, 69, 76]], gap: 1.6, level: 1.1 }, // above everything
]

/** Everything you hear is synthesised as you play; there are no recordings. */
export class Sound {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private bed!: GainNode
  private veil!: BiquadFilterNode
  private effects!: GainNode
  private wet!: GainNode
  private noise!: AudioBuffer
  private loops!: Record<'hum' | 'air' | 'wind' | 'leaves' | 'water' | 'reel' | 'fans' | 'coils' | 'rain' | 'roof' | 'neon' | 'tubes' | 'winch' | 'motor' | 'tracks' | 'hover' | 'crowd' | 'gale' | 'radio' | 'engine', GainNode>
  private motorTone!: OscillatorNode[]
  private hoverTone!: OscillatorNode
  private clatter!: OscillatorNode
  private muted = false
  private asked = false
  private quiet = false
  private nextNote = 0
  private nextChord = 0
  private chord = 0
  private nextBird = 4
  private nextPat = 0
  private lastServo = 0
  private lastArm = 0
  /** The projector runs from the moment somebody walks in. */
  private rolling = false
  /** The great hall, and later the processor in its well, once they are awake. */
  private hall = false
  private running = false
  /** Seconds since the arena came back, below zero not yet. */
  private cheer = -1
  /** The station has spoken, and is being answered. */
  private answered = false
  private nextCall = 3
  private work: Steps | null = null
  meter: AnalyserNode | null = null

  /** Opening the audio device takes a moment, so it happens while the page loads. It stays silent until `unlock`. */
  public *prepare(): Steps {
    if (this.work || this.ctx) return
    this.work = this.build()
    try { while (this.work && !this.work.next().done) yield } catch (error) { console.warn('No sound on this device.', error) }
    this.work = null
  }
  /** Browsers only allow sound after a key or a tap; this is called on each until it works. */
  async unlock() {
    try { if (this.work || !this.ctx) finish(this.work ?? this.build()) } catch (error) { console.warn('No sound on this device.', error) }
    this.work = null
    this.asked = true
    const c = this.ctx
    if (!c) return false
    if (c.state !== 'running') await c.resume().catch(() => {})
    return c.state === 'running'
  }
  mute(on: boolean) { this.muted = on; if (this.ctx) this.master.gain.setTargetAtTime(on ? 0 : 0.8, this.ctx.currentTime, 0.06) }
  pause(on: boolean) { if (this.ctx && this.asked) void (on ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}) }
  /** While something is being read, music and machines step back behind a curtain. */
  reading(on: boolean) {
    this.quiet = on
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.veil.frequency.setTargetAtTime(on ? 620 : 15000, t, 0.35)
    this.bed.gain.setTargetAtTime(on ? 0.55 : 1, t, 0.4)
  }

  private *build(): Steps {
    const c = new AudioContext({ latencyHint: 'interactive' }), gain = (v: number, to: AudioNode) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g }
    const limit = c.createDynamicsCompressor()
    limit.threshold.value = -9; limit.knee.value = 8; limit.ratio.value = 14; limit.attack.value = 0.003; limit.release.value = 0.2
    limit.connect(c.destination)
    if (import.meta.env.DEV) { this.meter = c.createAnalyser(); this.meter.fftSize = 2048; limit.connect(this.meter) }
    this.master = gain(this.muted ? 0 : 0.8, limit)
    this.veil = c.createBiquadFilter()
    this.veil.type = 'lowpass'; this.veil.frequency.value = 15000; this.veil.Q.value = 0.3
    this.veil.connect(this.master)
    this.bed = gain(1, this.veil)
    this.effects = gain(0.9, this.master)
    yield
    // A large, dark hall.
    const length = Math.floor(c.sampleRate * 3.2), hall = c.createBuffer(2, length, c.sampleRate), echo = c.createConvolver()
    for (let ch = 0; ch < 2; ch++) { const d = hall.getChannelData(ch); let low = 0; for (let i = 0; i < length; i++) { const t = i / length; low += ((Math.random() * 2 - 1) - low) * (0.55 - t * 0.45); d[i] = low * (1 - t) ** 2.6 * (i < c.sampleRate * 0.012 ? 0.2 : 1) } }
    yield
    echo.buffer = hall
    this.wet = gain(1, echo)
    echo.connect(gain(0.62, this.veil))
    this.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate)
    const n = this.noise.getChannelData(0)
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1

    yield
    const loop = (rate = 1) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 3); return s }
    const filter = (type: BiquadFilterType, f: number, q: number, to: AudioNode) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b }
    const tone = (type: OscillatorType, f: number, to: AudioNode) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o }
    const slow = (rate: number, depth: number, to: AudioParam) => { const g = c.createGain(); g.gain.value = depth; g.connect(to); tone('sine', rate, g) }

    // The building: mains hum, moving air, and wind from outside.
    const hum = gain(0, this.bed)
    tone('sine', 49, gain(0.5, hum)); tone('sine', 98.4, gain(0.20, hum)); tone('triangle', 147.2, gain(0.05, hum))
    const air = gain(0, this.bed), airTone = filter('lowpass', 190, 0.4, air)
    loop(0.5).connect(airTone); slow(0.07, 70, airTone.frequency)
    const wind = gain(0, this.bed), gust = filter('bandpass', 420, 0.8, wind)
    loop(0.8).connect(gust); slow(0.11, 190, gust.frequency); slow(0.17, 0.02, wind.gain)
    // Out in the open: leaves whenever a gust passes, water below the arcade, and the old projector turning.
    const leaves = gain(0, this.bed), rustle = gain(0.6, filter('bandpass', 4200, 0.5, leaves))
    loop(1.1).connect(rustle); slow(0.13, 0.28, rustle.gain); slow(0.31, 0.16, rustle.gain)
    const water = gain(0, this.bed), lap = gain(0.6, filter('bandpass', 640, 0.9, water))
    loop(0.7).connect(lap); slow(0.42, 0.25, lap.gain); slow(0.67, 0.18, lap.gain)
    const reel = gain(0, this.bed), teeth = gain(0.3, filter('bandpass', 1900, 1.6, reel)), beat = c.createGain()
    beat.gain.value = 0.3; beat.connect(teeth.gain)
    loop(1.2).connect(teeth); tone('square', 17, beat); tone('triangle', 118, gain(0.05, reel))
    yield
    // Below ground: thousands of small fans, and coils that sing a little, never quite in tune with each other.
    const fans = gain(0, this.bed), blow = filter('bandpass', 520, 0.6, fans)
    loop(0.9).connect(blow); slow(0.05, 120, blow.frequency); loop(1.4).connect(filter('bandpass', 2600, 3, gain(0.10, fans))); tone('triangle', 233, gain(0.018, fans)); tone('triangle', 234.1, gain(0.018, fans))
    const coils = gain(0, this.bed), sing = filter('lowpass', 420, 0.8, coils)
    tone('sawtooth', 55, gain(0.30, sing)); tone('sawtooth', 55.35, gain(0.30, sing)); tone('sine', 27.5, gain(0.7, coils)); tone('triangle', 165.2, gain(0.10, coils)); slow(0.09, 160, sing.frequency)
    // The city: rain on asphalt, the same rain on a tin roof over one's head, transformers behind the signs, and the winch of the lift.
    const rain = gain(0, this.bed), sheet = gain(0.8, filter('highpass', 1500, 0.4, filter('lowpass', 7600, 0.3, rain)))
    loop(1.0).connect(sheet); loop(0.63).connect(filter('bandpass', 820, 0.5, gain(0.5, rain))); slow(0.09, 0.14, sheet.gain); slow(0.23, 0.08, sheet.gain)
    const roof = gain(0, this.bed), tin = gain(0.8, filter('bandpass', 1150, 0.7, roof))
    loop(0.42).connect(tin); loop(0.5).connect(filter('lowpass', 300, 0.6, gain(0.9, roof))); slow(0.12, 0.16, tin.gain)
    const neon = gain(0, this.bed), buzz = filter('bandpass', 1300, 1.1, neon)
    tone('sawtooth', 100, gain(0.5, buzz)); tone('sawtooth', 100.7, gain(0.4, buzz)); tone('sine', 200, gain(0.10, neon)); slow(0.7, 0.004, neon.gain)
    // The offices: light that hums a little, one octave above the mains, and an air conditioning that nobody serviced.
    const tubes = gain(0, this.bed), thin = filter('bandpass', 2100, 2.4, tubes)
    tone('sawtooth', 100.2, gain(0.30, thin)); tone('sawtooth', 199.6, gain(0.12, thin)); loop(0.74).connect(filter('bandpass', 340, 0.7, gain(0.55, tubes))); slow(0.31, 0.10, thin.Q)
    yield
    // The arena: a murmur that is in the walls rather than in the seats.
    const crowd = gain(0, this.bed), many = gain(0.8, filter('bandpass', 620, 0.55, crowd))
    loop(0.66).connect(many); loop(1.15).connect(filter('bandpass', 1250, 0.8, gain(0.34, crowd))); loop(0.4).connect(filter('lowpass', 240, 0.5, gain(0.5, crowd))); slow(0.19, 0.22, many.gain); slow(0.43, 0.12, many.gain); crowd.connect(gain(0.8, this.wet))
    // The ridge: wind that finds a note in every strut of a tower, and what a receiver hears between two stations.
    const gale = gain(0, this.bed), low = gain(0.9, filter('lowpass', 260, 0.7, gale))
    loop(0.55).connect(low); slow(0.10, 0.35, low.gain); slow(0.23, 0.20, low.gain)
    for (const [f, q, level, rate] of [[610, 16, 0.55, 0.083], [905, 20, 0.36, 0.127], [1380, 24, 0.20, 0.171]] as const) { const v = gain(level * 0.5, gale), b = filter('bandpass', f, q, v); loop(1.0).connect(b); slow(rate, level * 0.45, v.gain); slow(rate * 1.7, f * 0.07, b.frequency) }
    const radio = gain(0, this.bed), between = gain(0.30, filter('bandpass', 1750, 1.3, radio)); loop(1.5).connect(between); slow(0.061, 0.24, between.gain); slow(0.37, 0.10, between.gain)
    { const v = gain(0.030, radio), o = tone('sine', 1240, v); slow(0.047, 0.026, v.gain); slow(0.071, 210, o.frequency); const w = gain(0.018, radio), k = tone('triangle', 466, w); slow(0.089, 0.017, w.gain); slow(5.1, 3, k.frequency); radio.connect(gain(0.6, this.wet)) }
    const winch = gain(0, this.effects), chain = c.createGain(), chainDepth = c.createGain()
    chainDepth.gain.value = 0.5; chainDepth.connect(chain.gain)
    tone('sawtooth', 41, gain(0.34, filter('lowpass', 260, 0.9, winch))); tone('triangle', 83.4, gain(0.24, winch)); tone('sine', 249, gain(0.05, winch))
    chain.gain.value = 0.4; chain.connect(filter('bandpass', 1700, 2.2, gain(0.5, winch))); loop(0.9).connect(chain); tone('square', 9, chainDepth); winch.connect(gain(0.4, this.wet))
    // The robot: two small motors, track links on the floor, and the hush of its rings.
    const motor = gain(0, this.effects), soft = filter('lowpass', 520, 0.7, motor)
    this.motorTone = [tone('sawtooth', 58, gain(0.4, soft)), tone('triangle', 117, gain(0.5, soft))]
    const tracks = gain(0, this.effects), links = c.createGain()
    links.gain.value = 0.35
    links.connect(filter('bandpass', 1500, 0.9, tracks))
    loop().connect(links)
    const clatterDepth = c.createGain()
    clatterDepth.gain.value = 0.5
    clatterDepth.connect(links.gain)
    this.clatter = tone('square', 8, clatterDepth)
    const hover = gain(0, this.effects)
    loop(1.3).connect(filter('bandpass', 900, 1.4, gain(0.55, hover)))
    this.hoverTone = tone('sine', 110, gain(0.5, hover))
    hover.connect(gain(0.25, this.wet))
    // Fire in a closed space: a floor of thunder, a crackle over it, and a tone too low to be called one.
    const engine = gain(0, this.bed); { loop(0.42).connect(gain(1.5, filter('lowpass', 105, 0.8, engine))); const mid = gain(0.55, filter('lowpass', 420, 0.6, engine)); loop(0.8).connect(mid); slow(3.3, 0.16, mid.gain); const crackle = gain(0.10, filter('bandpass', 1500, 0.7, engine)); loop(1.7).connect(crackle); slow(11.3, 0.07, crackle.gain); tone('sine', 34, gain(0.34, engine)); tone('sine', 51.5, gain(0.16, engine)); engine.connect(gain(0.35, this.wet)) }
    this.loops = { hum, air, wind, leaves, water, reel, fans, coils, rain, roof, neon, tubes, winch, motor, tracks, hover, crowd, gale, radio, engine }
    this.nextNote = c.currentTime + 1.2
    this.nextChord = c.currentTime + 0.4
    this.ctx = c
  }

  private out(at: Where, level: number, echo = 0.4) {
    const c = this.ctx!, pan = c.createStereoPanner(), g = c.createGain(), wet = c.createGain()
    pan.pan.value = clamp(at.pan, -0.8, 0.8)
    g.gain.value = level / (1 + Math.max(0, at.distance - 3) * 0.14)
    wet.gain.value = echo
    g.connect(pan); pan.connect(this.effects); pan.connect(wet); wet.connect(this.wet)
    return g
  }
  /** One note: `shape` is attack, hold and fade in seconds. */
  private tone(to: AudioNode, type: OscillatorType, from: number, end: number, level: number, shape: [number, number, number], t = this.ctx!.currentTime) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain(), [a, h, f] = shape
    o.type = type
    o.frequency.setValueAtTime(from, t)
    if (end !== from) o.frequency.exponentialRampToValueAtTime(end, t + a + h + f)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(level, t + a)
    g.gain.setValueAtTime(level, t + a + h)
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + h + f)
    o.connect(g); g.connect(to)
    o.start(t); o.stop(t + a + h + f + 0.05)
  }
  private hiss(to: AudioNode, type: BiquadFilterType, from: number, end: number, q: number, level: number, shape: [number, number, number], t = this.ctx!.currentTime) {
    const c = this.ctx!, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), [a, h, f] = shape
    s.buffer = this.noise; s.loop = true
    b.type = type; b.Q.value = q
    b.frequency.setValueAtTime(from, t)
    if (end !== from) b.frequency.exponentialRampToValueAtTime(end, t + a + h + f)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(level, t + a)
    g.gain.setValueAtTime(level, t + a + h)
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + h + f)
    s.connect(b); b.connect(g); g.connect(to)
    s.start(t, Math.random() * 3); s.stop(t + a + h + f + 0.05)
  }
  private get live() { return this.ctx?.state === 'running' && !this.muted }

  cue(cue: Cue, at: Where, strength: number) {
    if (!this.live || at.distance > 30) return
    const t = this.ctx!.currentTime, r = Math.random
    switch (cue) {
      case 'drip': { const o = this.out(at, 0.16 * strength, 0.9), f = 900 + r() * 900; this.tone(o, 'sine', f, f * 1.7, 0.6, [0.002, 0.005, 0.05]); break }
      case 'relay': { const o = this.out(at, 0.22 * strength); this.hiss(o, 'bandpass', 2600, 2200, 3, 0.8, [0.001, 0.004, 0.03]); this.tone(o, 'triangle', 1900, 1900, 0.10, [0.01, 0.05, 0.12], t + 0.05); break }
      case 'spark': { const o = this.out(at, 0.20 * strength, 0.5); for (let i = 0, d = 0; i < 5 + r() * 5; i++) { d += r() * 0.05; this.hiss(o, 'highpass', 2600 + r() * 3000, 2600, 0.7, 0.35 + r() * 0.6, [0.001, 0.004, 0.02 + r() * 0.03], t + d) } break }
      case 'servo': if (t - this.lastServo > 0.5) { this.lastServo = t; const o = this.out(at, 0.10 * strength, 0.6), f = 240 + r() * 160; this.tone(o, 'triangle', f, f * (r() < 0.5 ? 1.5 : 0.7), 0.7, [0.05, 0.12, 0.12]); this.hiss(o, 'bandpass', 1800, 1500, 5, 0.3, [0.04, 0.12, 0.1]) } break
      case 'lamp': { const o = this.out(at, 0.5, 0.9); this.hiss(o, 'lowpass', 900, 160, 1, 1, [0.002, 0.02, 0.18]); this.tone(o, 'sine', 100, 98, 0.18, [0.02, 0.5, 0.9]); this.hiss(o, 'bandpass', 3000, 2600, 4, 0.12, [0.01, 0.12, 0.4]); break }
      case 'terminal': { const o = this.out(at, 0.30, 0.8); [62, 69, 74, 77].forEach((n, i) => this.tone(o, 'triangle', midi(n), midi(n), 0.30, [0.01, 0.08, 1.3], t + i * 0.11)); this.hiss(o, 'bandpass', 400, 2400, 2, 0.25, [0.5, 0.05, 0.3]); break }
      case 'machine': {
        const o = this.out({ pan: at.pan, distance: 4 }, 0.5, 0.8)
        this.hiss(o, 'lowpass', 60, 240, 1.2, 0.9, [2.6, 1.5, 3.5]); this.tone(o, 'sine', 36, 49, 0.55, [2.2, 2, 3.5])
        ;[46, 53, 58, 62, 65, 70].forEach((n, i) => this.tone(o, 'triangle', midi(n), midi(n), 0.13, [1.4, 1.2, 4.2], t + 0.5 + i * 0.42))
        for (let i = 0; i < 9; i++) this.hiss(o, 'bandpass', 700 + i * 130, 500, 3, 0.35, [0.002, 0.012, 0.10], t + 0.4 + i * 0.26)
        break
      }
      case 'door': { const o = this.out(at, 1.05, 0.8); this.hiss(o, 'lowpass', 130, 95, 1.5, 1, [0.12, 2.9, 0.7]); this.hiss(o, 'bandpass', 620, 420, 7, 0.16, [0.3, 2.4, 0.5]); this.tone(o, 'sawtooth', 41, 38, 0.10, [0.2, 2.7, 0.4]); this.hiss(o, 'lowpass', 700, 90, 1, 1, [0.002, 0.03, 0.4], t + 3.4); break }
      // A bell as it was cast: the low hum outlasts the strike, and the third is minor.
      case 'bell': { const o = this.out(at, 1.5 * strength, 0.9); for (const [k, level, fade] of [[0.5, 0.20, 7], [1, 0.26, 5.5], [1.19, 0.16, 4.2], [1.5, 0.09, 3], [2, 0.16, 2.6], [2.74, 0.06, 1.5], [4.1, 0.04, 0.8]] as const) this.tone(o, 'sine', 146.8 * k, 146.6 * k, level, [0.004, 0.02, fade]); this.hiss(o, 'bandpass', 1700, 900, 2, 0.12, [0.001, 0.01, 0.10]); break }
      case 'projector': { this.rolling = true; const o = this.out(at, 0.42, 0.7); this.hiss(o, 'bandpass', 1500, 1200, 2, 0.9, [0.001, 0.01, 0.05]); this.tone(o, 'triangle', 38, 118, 0.35, [0.7, 0.3, 0.8]); for (let i = 0, d = 0.15; i < 12; i++) { this.hiss(o, 'bandpass', 2100, 1700, 3, 0.32, [0.001, 0.006, 0.03], t + d); d += 0.20 * 0.84 ** i + 0.03 } break }
      case 'slide': { const o = this.out(at, 0.34, 0.7); this.hiss(o, 'bandpass', 1300, 900, 2.5, 0.9, [0.001, 0.008, 0.05]); this.hiss(o, 'bandpass', 700, 1500, 3, 0.25, [0.04, 0.10, 0.08], t + 0.05); this.hiss(o, 'bandpass', 2300, 1600, 2.5, 0.8, [0.001, 0.006, 0.05], t + 0.26); break }
      case 'wings': { const o = this.out(at, 0.42 * strength, 0.6); for (let i = 0, d = 0; i < 9; i++) { this.hiss(o, 'bandpass', 900 + r() * 500, 420, 1.1, 0.7 * 0.84 ** i, [0.012, 0.01, 0.05], t + d); d += 0.075 + r() * 0.03 } if (r() < 0.35) for (let i = 0; i < 2; i++) { this.tone(o, 'sawtooth', 760, 560, 0.05, [0.02, 0.08, 0.10], t + 0.25 + i * 0.30); this.hiss(o, 'bandpass', 1500, 1100, 3, 0.22, [0.02, 0.08, 0.10], t + 0.25 + i * 0.30) } break }
      case 'splash': { const o = this.out(at, 0.5 * strength, 0.6); this.hiss(o, 'lowpass', 1600, 260, 0.8, 0.9, [0.004, 0.05, 0.45]); for (let i = 0; i < 6; i++) { const f = 700 + r() * 1100; this.tone(o, 'sine', f, f * 1.6, 0.14, [0.002, 0.004, 0.05], t + 0.12 + r() * 0.5) } break }
      case 'bulb': { const o = this.out(at, 0.13 * strength, 0.9), f = midi([77, 81, 84, 86, 89][Math.floor(r() * 5)]!); this.hiss(o, 'bandpass', 3600, 3000, 4, 0.4, [0.001, 0.003, 0.02]); this.tone(o, 'sine', f, f, 0.5, [0.004, 0.02, 0.9]); break }
      case 'board': { const o = this.out(at, 0.34, 0.6); for (const [d, k] of [[0, 1], [0.16, 0.5], [0.30, 0.8], [0.62, 1]] as const) { this.hiss(o, 'bandpass', 3000, 2500, 3, 0.7 * k, [0.001, 0.005, 0.03], t + d); this.tone(o, 'triangle', 100, 100, 0.22 * k, [0.004, 0.03, 0.05], t + d) } this.tone(o, 'sine', 100, 100, 0.20, [0.05, 1.2, 1.8], t + 0.62); this.hiss(o, 'highpass', 3400, 2600, 0.6, 0.12, [0.08, 0.10, 0.25], t + 0.2); break }
      // The Data Core. A wave of light: a deep breath, and relays closing further and further away.
      // A tube that starts: a click, a short flutter, a note that is hardly one.
      case 'tube': { const o = this.out(at, 0.15 * strength, 0.7); for (const [d, k] of [[0, 0.8], [0.09, 0.4], [0.17, 0.5], [0.33, 1]] as const) this.hiss(o, 'bandpass', 3800 + r() * 900, 3300, 5, 0.6 * k, [0.001, 0.003, 0.03], t + d); this.tone(o, 'triangle', 400, 400, 0.10, [0.04, 0.4, 0.9], t + 0.33); this.tone(o, 'sine', 100, 100, 0.25, [0.02, 0.3, 0.6], t + 0.33); break }
      // Two leaves of glass on rollers.
      case 'glide': { const o = this.out(at, 0.40 * strength, 0.7); this.hiss(o, 'bandpass', 420, 620, 2.4, 0.5, [0.18, 0.7, 0.5]); this.hiss(o, 'highpass', 3600, 2800, 0.6, 0.10, [0.25, 0.5, 0.5]); this.tone(o, 'sine', 74, 88, 0.30, [0.12, 0.7, 0.35]); this.hiss(o, 'lowpass', 500, 130, 1.2, 0.8, [0.002, 0.02, 0.18], t + 1.35); break }
      case 'wing': { const o = this.out(at, 0.30 * strength, 0.6); this.hiss(o, 'bandpass', 1400, 700, 3, 0.55, [0.01, 0.12, 0.10]); this.hiss(o, 'lowpass', 640, 150, 1.3, 0.9, [0.002, 0.012, 0.12], t + 0.24); if (strength > 0.9) [76, 83].forEach((n, i) => this.tone(o, 'sine', midi(n), midi(n), 0.26, [0.004, 0.05, 0.35], t + 0.02 + i * 0.10)); break }
      case 'printer': { const o = this.out(at, 0.20 * strength, 0.6); for (let i = 0; i < 7; i++) { this.hiss(o, 'bandpass', 900 + (i % 2) * 500, 1500 - (i % 2) * 500, 3, 0.55, [0.03, 0.14, 0.05], t + i * 0.27); this.tone(o, 'triangle', 210 + (i % 2) * 60, 230, 0.12, [0.03, 0.14, 0.05], t + i * 0.27) } this.hiss(o, 'highpass', 2400, 3800, 0.6, 0.28, [0.05, 0.12, 0.25], t + 2.2); break }
      // Tons of paper on rails, first unwilling, then not to be stopped.
      case 'shelves': { const o = this.out(at, 0.62 * strength, 0.8); this.hiss(o, 'lowpass', 700, 180, 1.2, 0.9, [0.002, 0.03, 0.2]); this.hiss(o, 'lowpass', 190, 260, 1.6, 0.9, [0.5, 2.0, 0.6], t + 0.1); this.hiss(o, 'bandpass', 950, 1250, 6, 0.12, [0.5, 1.8, 0.6], t + 0.2); this.tone(o, 'sawtooth', 38, 46, 0.12, [0.6, 1.8, 0.5], t + 0.1); for (let i = 0; i < 9; i++) this.hiss(o, 'bandpass', 640, 480, 4, 0.35, [0.001, 0.008, 0.06], t + 0.5 + i * 0.27); this.hiss(o, 'lowpass', 620, 100, 1.2, 1, [0.002, 0.03, 0.4], t + 3.1); break }
      case 'wave': {
        this.hall = true
        const o = this.out({ pan: at.pan, distance: 4 }, 0.44 * strength, 1)
        this.hiss(o, 'lowpass', 70, 420, 1, 0.8, [0.9, 0.8, 3.2]); this.tone(o, 'sine', 32, 55, 0.6, [0.7, 1.0, 3.0])
        for (let i = 0; i < 26; i++) this.hiss(o, 'bandpass', 2400 - i * 45, 1700, 4, 0.50 * 0.93 ** i, [0.001, 0.004, 0.035], t + 0.25 + i * 0.085 + r() * 0.05)
        ;[45, 52, 57, 64, 71, 76].forEach((n, i) => this.tone(o, 'triangle', midi(n), midi(n), 0.10, [0.9, 0.9, 3.6], t + 0.3 + i * 0.28))
        break
      }
      // Each valve has a note of its own, so driving past them plays a scale.
      case 'valve': { const o = this.out(at, 0.34, 0.85), f = midi([57, 60, 62, 64, 67, 69, 72][Math.floor(strength) % 7]!); this.hiss(o, 'bandpass', 1800, 1300, 3, 0.7, [0.001, 0.006, 0.04]); this.tone(o, 'sine', 62, 98, 0.45, [0.05, 0.25, 0.7]); this.tone(o, 'sine', f, f, 0.50, [0.03, 0.10, 1.8], t + 0.12); this.tone(o, 'sine', f * 2.76, f * 2.76, 0.10, [0.004, 0.02, 0.8], t + 0.12); break }
      case 'refine': { const o = this.out(at, 0.42, 0.7); this.tone(o, 'sawtooth', 30, 74, 0.14, [1.0, 1.2, 1.6]); this.hiss(o, 'bandpass', 380, 1500, 1.6, 0.35, [1.0, 1.0, 1.6]); for (let i = 0; i < 3; i++) { this.hiss(o, 'lowpass', 500, 140, 1, 0.8, [0.003, 0.02, 0.22], t + 0.35 + i * 0.5); this.tone(o, 'triangle', midi(57 + i * 5), midi(57 + i * 5), 0.20, [0.02, 0.1, 1.1], t + 0.38 + i * 0.5) } break }
      case 'scan': { const o = this.out(at, 0.26, 0.6); this.tone(o, 'triangle', 320, 960, 0.30, [0.05, 0.45, 0.2]); this.tone(o, 'triangle', 960, 320, 0.24, [0.05, 0.40, 0.2], t + 0.72); [76, 81].forEach((n, i) => this.tone(o, 'triangle', midi(n), midi(n), 0.34, [0.005, 0.06, 0.7], t + 1.32 + i * 0.12)); break }
      case 'gate': { const o = this.out(at, 0.85, 0.8); this.hiss(o, 'lowpass', 1400, 200, 1.2, 0.7, [0.002, 0.03, 0.2]); this.hiss(o, 'bandpass', 900, 380, 4, 0.40, [0.08, 0.35, 0.4], t + 0.04); this.tone(o, 'sawtooth', 48, 40, 0.14, [0.08, 0.4, 0.3], t + 0.04); for (const d of [0.52, 0.60, 0.72]) this.hiss(o, 'lowpass', 700, 130, 1.4, 0.9, [0.002, 0.015, 0.16], t + d); break }
      case 'arm': if (t - this.lastArm > 0.32) { this.lastArm = t; const o = this.out(at, 0.16 * strength, 0.6), f = 170 + r() * 60; this.tone(o, 'sawtooth', f, f * 1.7, 0.14, [0.03, 0.16, 0.14]); this.hiss(o, 'bandpass', 2300, 1900, 6, 0.40, [0.02, 0.18, 0.12]) } break
      case 'drawer': { const o = this.out(at, 0.42, 0.6); this.hiss(o, 'bandpass', 700, 1300, 2, 0.5, [0.03, 0.12, 0.08]); this.hiss(o, 'lowpass', 520, 130, 1.2, 1, [0.002, 0.012, 0.12], t + 0.20); this.tone(o, 'triangle', 196, 188, 0.22, [0.002, 0.02, 0.20], t + 0.20); break }
      case 'core': {
        this.running = true
        const o = this.out({ pan: at.pan * 0.5, distance: 4 }, 0.34, 1)
        this.tone(o, 'sine', 24, 55, 0.7, [2.6, 2.0, 3.6]); this.tone(o, 'sawtooth', 27, 55, 0.07, [2.8, 1.2, 3.0]); this.hiss(o, 'lowpass', 90, 900, 1.4, 0.55, [2.4, 0.6, 3.0])
        ;[45, 57, 64, 69, 71, 76, 81].forEach((n, i) => this.tone(o, 'triangle', midi(n), midi(n), 0.11, [1.0, 1.4, 4.4], t + 0.4 + i * 0.36))
        this.tone(o, 'sine', 52, 38, 0.8, [0.01, 0.12, 1.6], t + 2.5); this.hiss(o, 'lowpass', 420, 60, 0.8, 0.8, [0.005, 0.06, 1.1], t + 2.5)
        break
      }
      case 'tick': { const o = this.out(at, 0.10 * strength, 0.9), f = midi([76, 81, 83, 88][Math.floor(r() * 4)]!); this.tone(o, 'sine', f, f, 0.5, [0.003, 0.01, 0.35]); this.tone(o, 'sine', f, f, 0.25, [0.003, 0.01, 0.30], t + 0.11); break }
      case 'screen': { const o = this.out(at, 0.24, 0.6), f = midi([64, 69, 72, 76][Math.floor(strength) % 4]!); this.hiss(o, 'highpass', 3000, 5200, 0.7, 0.28, [0.002, 0.03, 0.16]); this.tone(o, 'sine', 70, 64, 0.4, [0.004, 0.05, 0.25]); this.tone(o, 'triangle', f, f, 0.24, [0.02, 0.10, 0.9], t + 0.10); break }
      case 'flood': { const o = this.out(at, 0.55 * strength, 0.9); this.hiss(o, 'lowpass', 1200, 170, 1, 1, [0.002, 0.03, 0.28]); this.tone(o, 'sine', 100, 99, 0.20, [0.05, 1.0, 1.6]); this.tone(o, 'triangle', 200, 199, 0.05, [0.3, 0.9, 1.4]); this.hiss(o, 'bandpass', 2600, 3400, 5, 0.10, [0.4, 0.5, 0.9]); break }
      case 'hatch': { const o = this.out({ pan: at.pan, distance: 4 }, 0.55 * strength, 0.7); this.hiss(o, 'bandpass', 2600, 900, 0.9, 0.50, [0.02, 0.18, 0.7]); this.hiss(o, 'lowpass', 340, 210, 1.4, 0.55, [0.08, 0.75, 0.3], t + 0.16); this.tone(o, 'sawtooth', 62, 48, 0.09, [0.08, 0.8, 0.2], t + 0.16); for (const d of [1.12, 1.22]) this.hiss(o, 'lowpass', 900, 120, 1.4, 0.9, [0.002, 0.02, 0.22], t + d); this.tone(o, 'sine', 66, 44, 0.55, [0.004, 0.05, 0.5], t + 1.12); break }
      case 'release': { const o = this.out({ pan: at.pan, distance: 5 }, 0.55 * strength, 0.9); for (const [d, k] of [[0, 1], [0.45, 0.8], [0.8, 0.9]] as const) { this.hiss(o, 'lowpass', 1500, 150, 1.3, 0.9 * k, [0.002, 0.03, 0.30], t + d); this.hiss(o, 'bandpass', 3200, 1300, 0.8, 0.35 * k, [0.01, 0.15, 0.9], t + d + 0.03) } this.tone(o, 'sawtooth', 39, 46, 0.10, [0.4, 1.8, 0.7], t + 0.2); break }
      case 'ignite': {
        // Water, a breath, and then the ground begins to speak.
        const o = this.out({ pan: 0, distance: 3 }, 0.75, 0.8); this.hiss(o, 'bandpass', 900, 2300, 0.6, 0.30, [0.5, 1.2, 1.8]); this.hiss(o, 'lowpass', 70, 420, 0.8, 1.0, [1.1, 0.6, 3.2]); this.tone(o, 'sine', 27, 45, 0.8, [1.0, 1.4, 2.6])
        ;[38, 50, 57, 62].forEach((n, i) => this.tone(o, i > 1 ? 'triangle' : 'sine', midi(n), midi(n), i > 1 ? 0.055 : 0.14, [1.6, 0.8, 2.4], t + 0.2)); break
      }
      case 'rise': {
        // It lets go, and everything that was held back all the way here opens up.
        const o = this.out({ pan: 0, distance: 3 }, 0.62, 1); this.hiss(o, 'lowpass', 300, 60, 0.8, 0.9, [0.02, 0.4, 2.6]); this.tone(o, 'sine', 58, 31, 0.8, [0.02, 0.3, 2.2])
        ;[[38, 57, 62, 66, 69], [43, 59, 62, 67, 71], [45, 61, 64, 69, 73], [50, 62, 66, 69, 74, 78]].forEach((c, i) => c.forEach((n) => { for (const e of [0.997, 1.003]) this.tone(o, 'triangle', midi(n) * e, midi(n) * e, i === 3 ? 0.075 : 0.060, [0.35, i === 3 ? 2.4 : 0.8, i === 3 ? 4.6 : 1.3], t + 0.15 + i * 1.45) }))
        for (let i = 0; i < 26; i++) { const n = [74, 78, 81, 86, 85, 90][Math.floor(r() * 6)]!, p = this.out({ pan: (r() - 0.5) * 1.6, distance: 5 }, 0.16, 1); this.tone(p, 'sine', midi(n), midi(n), 0.34, [0.004, 0.02, 1.3], t + 1.4 + i * 0.22 + r() * 0.1) } break
      }
      case 'aloft': { const o = this.out({ pan: 0, distance: 3 }, 0.5, 1); this.hiss(o, 'bandpass', 700, 300, 0.7, 0.35, [0.6, 0.6, 3.0]); [50, 62, 69, 74, 78, 81].forEach((n, i) => this.tone(o, i ? 'triangle' : 'sine', midi(n), midi(n), i ? 0.07 : 0.2, [0.9, 1.6, 4.5], t + i * 0.11)); this.nextChord = Math.min(this.nextChord, t + 3.2); break }
      case 'crane': { const o = this.out(at, 0.50, 0.9); this.hiss(o, 'lowpass', 900, 190, 1.2, 0.8, [0.002, 0.03, 0.25]); this.tone(o, 'sawtooth', 44, 52, 0.12, [0.3, 5.0, 0.9], t + 0.55); this.hiss(o, 'bandpass', 420, 380, 5, 0.16, [0.4, 4.8, 0.9], t + 0.55); this.hiss(o, 'lowpass', 620, 130, 1.2, 0.9, [0.002, 0.03, 0.3], t + 6.4); break }
      // The Engineering District. A cage that has waited a long time for somebody.
      case 'lift': { const o = this.out(at, 0.55, 0.7); for (const [d, k] of [[0, 1], [0.13, 0.6], [0.42, 0.9]] as const) { this.hiss(o, 'lowpass', 1100, 190, 1.4, 0.8 * k, [0.002, 0.02, 0.18], t + d); this.tone(o, 'triangle', 92, 70, 0.30 * k, [0.002, 0.02, 0.22], t + d) } this.hiss(o, 'bandpass', 1500, 2300, 5, 0.16, [0.05, 0.25, 0.2], t + 0.1); break }
      case 'arrive': { const o = this.out(at, 0.55, 0.8); this.hiss(o, 'lowpass', 900, 130, 1.2, 1, [0.002, 0.03, 0.28]); this.tone(o, 'sine', 58, 40, 0.5, [0.003, 0.05, 0.4]); [81, 76].forEach((n, i) => { this.tone(o, 'sine', midi(n), midi(n), 0.20, [0.004, 0.03, 1.4], t + 0.30 + i * 0.30); this.tone(o, 'sine', midi(n) * 2.76, midi(n) * 2.76, 0.04, [0.002, 0.01, 0.5], t + 0.30 + i * 0.30) }); break }
      case 'neon': { const o = this.out(at, 0.26 * strength, 0.6); for (const [d, k] of [[0, 0.6], [0.11, 0.4], [0.34, 0.9], [0.52, 1]] as const) { this.hiss(o, 'bandpass', 4200, 3600, 4, 0.55 * k, [0.001, 0.003, 0.03], t + d); this.tone(o, 'sawtooth', 100, 100, 0.07 * k, [0.004, 0.05, 0.05], t + d) } this.tone(o, 'triangle', 200, 200, 0.10, [0.06, 0.9, 1.4], t + 0.52); break }
      case 'press': { const o = this.out(at, 0.42 * strength, 0.5); this.hiss(o, 'highpass', 2400, 4200, 0.6, 0.16, [0.02, 0.05, 0.10]); this.tone(o, 'sine', 96, 44, 0.8, [0.002, 0.03, 0.26], t + 0.10); this.hiss(o, 'lowpass', 900, 160, 1.3, 0.8, [0.002, 0.02, 0.14], t + 0.10); this.tone(o, 'triangle', 620, 610, 0.09, [0.002, 0.01, 0.30], t + 0.11); break }
      case 'refuse': { const o = this.out(at, 0.24 * strength, 0.5); for (const d of [0, 0.17]) { this.tone(o, 'triangle', 175, 165, 0.45, [0.006, 0.07, 0.06], t + d); this.tone(o, 'square', 87, 83, 0.06, [0.006, 0.07, 0.06], t + d) } this.hiss(o, 'bandpass', 1500, 480, 2, 0.4, [0.05, 0.12, 0.22], t + 0.32); break }
      // Short links leaving over the roofs: small bells, each further away than the last.
      case 'send': { const o = this.out({ pan: at.pan, distance: 4 }, 0.40 * strength, 1); this.hiss(o, 'bandpass', 420, 2600, 1.2, 0.35, [0.7, 0.3, 1.4]); this.tone(o, 'sine', 49, 65, 0.5, [0.5, 0.5, 1.6]); for (let i = 0; i < 20; i++) { const n = [69, 72, 76, 79, 81, 84, 88][i % 7]! + (i > 11 ? 12 : 0), p = this.out({ pan: at.pan + (r() - 0.5) * 1.5, distance: 4 + i * 0.7 }, 0.15 * strength, 1); this.tone(p, 'sine', midi(n), midi(n), 0.42, [0.004, 0.02, 1.0], t + 0.35 + i * 0.115 + r() * 0.05) } break }
      // Thousands of grains, poured from one place into another.
      case 'grains': { const o = this.out(at, 0.20 * strength, 0.5); this.hiss(o, 'highpass', 2600, 4600, 0.5, 0.42, [0.5, 1.0, 1.1]); this.hiss(o, 'bandpass', 1500, 2400, 1.4, 0.30, [0.4, 0.9, 1.2]); for (let i = 0; i < 26; i++) { const f = 2300 + r() * 2600; this.tone(o, 'sine', f, f * 0.96, 0.10 + r() * 0.10, [0.001, 0.003, 0.04], t + 0.25 + r() * 1.9) } break }
      case 'scale': { const o = this.out({ pan: at.pan, distance: 4 }, 0.40 * strength, 0.9); this.tone(o, 'sawtooth', 210, 262, 0.035, [0.15, 0.35, 0.2]); this.hiss(o, 'bandpass', 900, 1300, 9, 0.35, [0.12, 0.35, 0.25]); for (const [d, n] of [[0.62, 79], [0.95, 74]] as const) for (const [k, level, fade] of [[1, 0.24, 2.6], [2.4, 0.10, 1.5], [3.9, 0.05, 0.8]] as const) this.tone(o, 'sine', midi(n) * k, midi(n) * k, level, [0.002, 0.01, fade], t + d); this.hiss(o, 'lowpass', 70, 260, 1, 0.6, [1.4, 0.8, 2.2]); [41, 53, 60, 65, 69].forEach((n, i) => this.tone(o, 'triangle', midi(n), midi(n), 0.11, [0.9, 1.0, 3.4], t + 0.8 + i * 0.24)); break }
      // The Arena. One step further: a lamp switches over, and two notes go up.
      case 'step': { const o = this.out(at, 0.34, 0.8), k = Math.floor(strength) * 5; this.hiss(o, 'lowpass', 900, 200, 1.2, 0.8, [0.002, 0.02, 0.16]); this.tone(o, 'sine', 60, 52, 0.5, [0.004, 0.05, 0.4]); [65, 72, 77].forEach((n, i) => this.tone(o, 'triangle', midi(n + k), midi(n + k), 0.22, [0.01, 0.06, 1.3], t + 0.06 + i * 0.13)); break }
      // Dust that comes together from all over the hall, higher and higher, and then it stands.
      case 'gather': {
        const o = this.out({ pan: at.pan, distance: 4 }, 0.42 * strength, 1)
        this.hiss(o, 'bandpass', 300, 3400, 1.3, 0.40, [2.8, 0.2, 0.9]); this.tone(o, 'sine', 41, 87, 0.45, [2.6, 0.3, 1.4])
        for (let i = 0; i < 30; i++) { const n = [65, 69, 72, 76, 79][i % 5]! + 12 * Math.floor(i / 12); this.tone(o, 'sine', midi(n), midi(n), 0.10, [0.004, 0.01, 0.6], t + 0.2 + 3.0 * (i / 30) ** 0.8 + r() * 0.05) }
        ;[53, 60, 65, 69, 72, 77].forEach((n) => this.tone(o, 'triangle', midi(n), midi(n), 0.13, [0.02, 0.5, 3.6], t + 3.35)); this.tone(o, 'sine', midi(89), midi(89), 0.16, [0.003, 0.02, 2.4], t + 3.35); this.tone(o, 'sine', 70, 44, 0.7, [0.004, 0.08, 1.0], t + 3.35)
        break
      }
      // Everything at once: breakers falling in one after another, a deep breath, and a chord that opens.
      case 'glory': {
        this.cheer = 0
        const o = this.out({ pan: 0, distance: 4 }, 0.40 * strength, 1)
        for (let i = 0; i < 8; i++) this.hiss(o, 'lowpass', 1000, 170, 1.3, 0.55, [0.002, 0.02, 0.16], t + 0.5 + i * 0.22); this.tone(o, 'sine', 36, 58, 0.6, [0.9, 1.4, 3.2]); this.hiss(o, 'lowpass', 90, 700, 0.9, 0.5, [1.4, 0.8, 3.4])
        ;[[41, 57, 60, 65], [46, 58, 62, 65], [48, 60, 64, 67], [53, 65, 69, 72, 77]].forEach((c, i) => c.forEach((n) => { this.tone(o, 'triangle', midi(n), midi(n), i === 3 ? 0.10 : 0.075, [0.12, i === 3 ? 1.6 : 0.6, i === 3 ? 4.2 : 1.1], t + 1.0 + i * 0.95); if (n > 55) this.tone(o, 'sawtooth', midi(n), midi(n), 0.012, [0.16, 0.5, i === 3 ? 3 : 0.7], t + 1.0 + i * 0.95) }))
        for (let i = 0; i < 16; i++) { const n = [77, 81, 84, 89, 93][Math.floor(r() * 5)]!, p = this.out({ pan: (r() - 0.5) * 1.5, distance: 5 }, 0.12, 1); this.tone(p, 'sine', midi(n), midi(n), 0.34, [0.004, 0.02, 1.0], t + 3.9 + r() * 3.6) }
        break
      }
      // The Network. Racks that find their work again: relays from left to right, and a line that is handed on.
      case 'patch': { const o = this.out({ pan: at.pan, distance: 4 }, 0.34 * strength, 0.7); this.tone(o, 'sine', 48, 98, 0.45, [0.4, 0.8, 1.6]); this.hiss(o, 'bandpass', 420, 900, 1.2, 0.26, [0.8, 1.0, 1.8]); for (let i = 0; i < 18; i++) this.hiss(o, 'bandpass', 2500 + (i % 4) * 330, 2200, 5, 0.42, [0.001, 0.004, 0.028], t + 0.25 + i * 0.075 + r() * 0.03); [57, 64, 69, 72, 76, 81].forEach((n, i) => this.tone(o, 'triangle', midi(n), midi(n), 0.17, [0.006, 0.05, 1.2], t + 0.55 + i * 0.17)); break }
      // From mast to mast: the same small call, each time further off.
      case 'link': { for (let i = 0; i < 12; i++) { const n = [77, 72, 79, 76, 81, 84][i % 6]!, p = this.out({ pan: clamp(at.pan * 0.4 + ((i * 0.618) % 1 - 0.5) * 1.5, -0.9, 0.9), distance: 4 + i * 1.5 }, 0.25 * strength, 1), d = t + 0.1 + i * 0.26; this.tone(p, 'sine', midi(n), midi(n), 0.42, [0.004, 0.05, 0.9], d); this.tone(p, 'sine', midi(n + 7), midi(n + 7), 0.18, [0.004, 0.03, 0.5], d + 0.09) } const o = this.out({ pan: at.pan, distance: 4 }, 0.30 * strength, 0.9); this.tone(o, 'sine', 55, 82, 0.5, [0.5, 1.2, 2.2]); this.hiss(o, 'bandpass', 900, 2600, 1.1, 0.16, [0.9, 0.7, 1.6]); break }
      // Static that is turned until there is a note in it.
      case 'tune': { const o = this.out({ pan: at.pan, distance: 4 }, 0.34 * strength, 0.7); this.hiss(o, 'bandpass', 900, 2100, 1.1, 0.62, [0.05, 0.9, 1.3]); this.tone(o, 'sine', 1900, 523, 0.13, [0.1, 1.2, 1.2]); this.tone(o, 'sine', 2350, 659, 0.08, [0.2, 1.1, 1.2]); [60, 64, 67, 72, 76].forEach((n, i) => this.tone(o, 'triangle', midi(n), midi(n), 0.17, [0.25, 0.7, 2.4], t + 1.5 + i * 0.12)); this.tone(o, 'sine', 65, 65, 0.4, [0.5, 1, 1.8], t + 1.3); break }
      case 'pass': { const o = this.out(at, 0.40, 0.8), k = [0, 4, 7][Math.floor(strength) % 3]!; this.hiss(o, 'lowpass', 1000, 220, 1.2, 0.7, [0.002, 0.02, 0.14]); [65, 72].forEach((n, i) => this.tone(o, 'triangle', midi(n + k), midi(n + k), 0.26, [0.008, 0.08, 1.3], t + 0.05 + i * 0.10)); this.tone(o, 'sine', 62, 55, 0.4, [0.004, 0.05, 0.35]); break }
      // Two hundred tons on a ring that was last greased a long time ago.
      case 'dish': { const o = this.out({ pan: at.pan, distance: 4 }, 0.50 * strength, 1); this.hiss(o, 'lowpass', 820, 140, 1.2, 0.9, [0.002, 0.04, 0.35]); this.tone(o, 'sawtooth', 33, 47, 0.13, [0.9, 2.4, 1.4], t + 0.15); this.tone(o, 'sine', 41, 55, 0.5, [0.8, 2.4, 1.6], t + 0.15); this.hiss(o, 'lowpass', 170, 240, 1.3, 0.7, [0.7, 2.4, 1.3], t + 0.15); this.tone(o, 'triangle', 311, 262, 0.05, [0.7, 0.8, 0.9], t + 0.7); this.hiss(o, 'bandpass', 1150, 820, 14, 0.30, [0.5, 1.0, 0.9], t + 0.8); this.hiss(o, 'lowpass', 640, 110, 1.2, 0.8, [0.003, 0.03, 0.4], t + 4.2); break }
      // It speaks. Then, from further and further away, all the others.
      case 'answer': {
        this.answered = true; this.nextCall = 7
        const o = this.out({ pan: 0, distance: 4 }, 0.40 * strength, 1); this.tone(o, 'sine', 43, 65, 0.6, [0.5, 1.6, 3.0]); this.hiss(o, 'bandpass', 500, 2800, 0.9, 0.26, [0.8, 0.8, 2.6])
        ;[[41, 57, 60, 65, 72], [46, 58, 62, 65, 74], [53, 60, 65, 69, 76, 81]].forEach((c, i) => c.forEach((n) => { this.tone(o, 'triangle', midi(n), midi(n), i === 2 ? 0.10 : 0.08, [0.10, i === 2 ? 2.0 : 0.9, i === 2 ? 4.6 : 1.4], t + 0.1 + i * 1.35) }))
        for (let i = 0; i < 22; i++) { const n = [77, 81, 84, 89, 88, 93][Math.floor(r() * 6)]!, p = this.out({ pan: (r() - 0.5) * 1.6, distance: 4 + i * 0.55 }, 0.19, 1), d = t + 1.2 + i * 0.27 + r() * 0.12; this.tone(p, 'sine', midi(n), midi(n), 0.36, [0.004, 0.05, 0.9], d); if (i % 2) this.tone(p, 'sine', midi(n), midi(n), 0.26, [0.004, 0.04, 0.7], d + 0.16) }
        break
      }
      // Far behind the houses. It arrives late, and it is never sudden.
      case 'thunder': { const o = this.out({ pan: at.pan, distance: 4 }, 0.42 * strength, 1); this.hiss(o, 'lowpass', 150, 62, 0.8, 0.9, [0.6, 0.6, 3.6]); for (let i = 0; i < 4; i++) this.hiss(o, 'lowpass', 220 - i * 30, 70, 0.9, 0.5, [0.18, 0.12, 0.9], t + 0.5 + i * 0.55 + r() * 0.3); this.tone(o, 'sine', 41, 30, 0.35, [0.7, 0.6, 2.4]); break }
    }
  }
  /** Its voice is only motors: a small rising question. */
  private chirp(notes: number[], level = 0.12) {
    if (!this.live) return
    const o = this.out({ pan: 0, distance: 2 }, level, 0.35), t = this.ctx!.currentTime
    notes.forEach((n, i) => { const f = midi(n), a = notes[i + 1]; this.tone(o, 'triangle', f, a ? midi((n + a) / 2) : f * 1.04, 0.8, [0.02, 0.05, 0.09], t + i * 0.13) })
  }
  wake() { if (!this.live) return; const o = this.out({ pan: 0, distance: 2 }, 0.4, 0.5); this.hiss(o, 'bandpass', 300, 1300, 3, 0.35, [0.8, 0.1, 0.4]); this.tone(o, 'sawtooth', 42, 88, 0.10, [0.9, 0.2, 0.4]); setTimeout(() => this.chirp([72, 79]), 1500) }
  give() { if (!this.live) return; const o = this.out({ pan: 0, distance: 2 }, 0.24, 0.9), t = this.ctx!.currentTime; for (let i = 0; i < 16; i++) { const n = [74, 77, 81, 84, 86][i % 5]! + (i > 9 ? 12 : 0); this.tone(o, 'sine', midi(n), midi(n), 0.16, [0.02, 0.03, 0.5], t + 0.3 + i * 0.10) } }
  jump() { if (!this.live) return; const o = this.out({ pan: 0, distance: 2 }, 0.26, 0.2); this.hiss(o, 'bandpass', 500, 1500, 1.4, 0.5, [0.004, 0.02, 0.12]); this.tone(o, 'triangle', 130, 250, 0.4, [0.005, 0.03, 0.12]) }
  land(k: number) { if (!this.live) return; const o = this.out({ pan: 0, distance: 2 }, 0.22 + k * 0.4, 0.4); this.hiss(o, 'lowpass', 520, 110, 0.8, 0.9, [0.002, 0.015, 0.14]); this.hiss(o, 'bandpass', 2300, 1700, 3, 0.22, [0.002, 0.01, 0.09]) }
  /** Metal against concrete: a dull knock and a rattle, without a note. */
  bump(k: number) { if (!this.live) return; const o = this.out({ pan: 0, distance: 2 }, 0.16 + k * 0.3, 0.5), t = this.ctx!.currentTime; this.hiss(o, 'lowpass', 900, 260, 0.8, 0.9, [0.002, 0.012, 0.09]); this.hiss(o, 'bandpass', 1900, 1500, 5, 0.45, [0.001, 0.006, 0.07]); for (let i = 0; i < 3; i++) this.hiss(o, 'bandpass', 3200 + i * 500, 3000, 4, 0.14 * k, [0.001, 0.004, 0.03], t + 0.05 + i * 0.045 + Math.random() * 0.02) }
  fall() { if (!this.live) return; const o = this.out({ pan: 0, distance: 2 }, 0.25, 0.7); this.hiss(o, 'bandpass', 1400, 260, 1.2, 0.8, [0.05, 0.1, 0.4]) }
  respawn() { this.chirp([67, 74], 0.10) }

  update(h: Heard, dt: number) {
    const c = this.ctx
    if (!c || c.state !== 'running') return
    const t = c.currentTime, set = (g: AudioParam, v: number, k = 0.08) => g.setTargetAtTime(v, t, k), inside = 1 - h.wind, hall = smooth(36, 44, h.place) * smooth(80, 70, h.place)
    const shown = this.quiet ? 0 : 1, theatre = smooth(161, 165, h.place) * smooth(189, 185, h.place), below = smooth(217, 228, h.place) * (1 - 0.45 * smooth(343, 350, h.place)) * smooth(385, 381.5, h.place)
    const rack = smooth(238, 252, h.place) * (1 - 0.45 * smooth(300, 304, h.place) * smooth(321, 318, h.place)) * (1 - 0.65 * smooth(341, 345, h.place)) * smooth(384, 381.5, h.place), core = smooth(306, 326, h.place) * smooth(352, 338, h.place)
    const tower = smooth(533.6, 537.5, h.place), arena = smooth(650, 657, h.place), ridge = smooth(744, 752, h.place), city = smooth(381.6, 385, h.place) * (1 - tower), hollow = smooth(552, 557, h.place) * smooth(573, 568, h.place), vault = smooth(596, 599, h.place) * smooth(625, 622, h.place), market = smooth(494.5, 498.5, h.place) * smooth(522.5, 518.5, h.place), signs = city * Math.max(0.35 * smooth(460, 450, h.place), smooth(386, 391, h.place) * smooth(402, 396, h.place), smooth(424, 430, h.place) * smooth(444, 438, h.place))
    set(this.loops.hum.gain, (0.055 * inside + 0.02) * (h.place > 40 ? 0.6 : 1) * (1 - 0.7 * theatre) + below * 0.07, 0.5)
    set(this.loops.air.gain, 0.16 * inside + hall * 0.14 + 0.05, 0.5)
    set(this.loops.wind.gain, h.wind * (0.20 - 0.10 * city) + smooth(60, 68, h.place) * inside * 0.10 * (1 - tower) + hollow * 0.075 + arena * smooth(724, 739, h.place) * (1 - 0.35 * ridge) * 0.10, 0.5)
    set(this.loops.gale.gain, ridge * (0.115 + 0.055 * smooth(780, 789, h.place) * smooth(816, 808, h.place)), 0.6)
    set(this.loops.engine.gain, 0.5 * (h.roar ?? 0) ** 1.4, 0.16)
    set(this.loops.radio.gain, ridge * (1 - smooth(884, 912, h.place)) * (0.050 + 0.045 * smooth(812, 818, h.place) * smooth(832, 827, h.place)), 0.6)
    set(this.loops.leaves.gain, h.wind * smooth(96, 104, h.place) * (1 - city) * 0.055, 0.6)
    set(this.loops.water.gain, Math.max(smooth(143, 150, h.place) * smooth(164, 159, h.place) * 0.16, smooth(462, 471, h.place) * smooth(497, 490, h.place) * 0.07), 0.4)
    set(this.loops.reel.gain, this.rolling ? theatre * 0.075 : 0, 0.5)
    set(this.loops.fans.gain, rack * (this.hall ? 0.055 : 0.024), 0.9)
    set(this.loops.coils.gain, core * (this.running ? 0.115 : 0.035), 0.9)
    set(this.loops.rain.gain, city * (1 - 0.82 * market) * 0.075 + tower * (1 - 0.8 * vault) * (1 - arena) * 0.010, 0.5)
    set(this.loops.roof.gain, market * 0.15 + tower * (1 - 0.85 * vault) * (1 - arena) * (0.030 + 0.030 * hollow), 0.5)
    set(this.loops.neon.gain, signs * 0.030, 0.6)
    set(this.loops.tubes.gain, tower * (1 - 0.6 * hollow) * (1 - 0.5 * vault) * (1 - arena) * 0.055, 0.6)
    if (this.cheer >= 0) this.cheer += dt
    // Asleep there is hardly anything; when the light comes back it rises like the last evening did, and settles.
    set(this.loops.crowd.gain, arena * smooth(731, 724, h.place) * (0.010 + (this.cheer < 0 ? 0 : 0.105 * smooth(0.2, 2.6, this.cheer) * smooth(11, 4.5, this.cheer) + 0.020 * smooth(4, 9, this.cheer))), 0.5)
    set(this.loops.winch.gain, h.lift ? 0.085 : 0, h.lift ? 0.25 : 0.12)
    const run = clamp(h.speed / 4.5)
    set(this.loops.motor.gain, (0.012 + run * 0.075) * h.awake * shown)
    this.motorTone.forEach((o, i) => set(o.frequency, (52 + run * 46) * (i ? 2.01 : 1)))
    set(this.loops.tracks.gain, h.grounded ? run * 0.085 * shown : 0, 0.04)
    set(this.clatter.frequency, 4 + h.speed * 6.5)
    set(this.loops.hover.gain, h.flying ? 0.16 : 0, h.flying ? 0.05 : 0.12)
    set(this.hoverTone.frequency, 92 + h.energy * 46, 0.1)
    this.music(h, t)
    // Single drops on whatever stands nearby: a car, a sill, the robot itself.
    if (city > 0.5 && t > this.nextPat) {
      this.nextPat = t + 0.10 + Math.random() * 0.34
      const metal = Math.random() < 0.4, f = metal ? 1700 + Math.random() * 1500 : 800 + Math.random() * 500, o = this.out({ pan: Math.random() * 1.4 - 0.7, distance: 4 }, (0.035 + Math.random() * 0.04) * (1 - 0.4 * market), 0.5)
      this.hiss(o, 'bandpass', f, f * 0.8, metal ? 6 : 2, 0.9, [0.001, 0.003, metal ? 0.05 : 0.025], t + 0.02)
      if (metal) this.tone(o, 'sine', f, f, 0.22, [0.001, 0.002, 0.07], t + 0.02)
    }
    // Somebody out there is still sending. Before they are answered it is only pieces; afterwards it is almost a tune.
    if (ridge > 0.5 && h.place < 905 && !this.quiet && (this.nextCall -= dt) < 0) {
      this.nextCall = this.answered ? 2.2 + Math.random() * 3.2 : 3.6 + Math.random() * 4.6
      const o = this.out({ pan: Math.random() * 1.6 - 0.8, distance: 9 }, this.answered ? 0.17 : 0.13, 1), kind = Math.random(), notes = harmony.filter((p) => h.place >= p.from).pop()!.chords[0]!, f = this.answered ? midi(notes[2 + Math.floor(Math.random() * 3)]! + 12) : 620 + Math.random() * 700
      if (kind < 0.55) for (let i = 0, d = 0; i < 4 + Math.random() * 5; i++) { const long = Math.random() < 0.4 ? 0.17 : 0.06; this.tone(o, 'sine', f, f, 0.36, [0.006, long, 0.05], t + 0.05 + d); d += long + 0.10 + (Math.random() < 0.2 ? 0.18 : 0) }
      else if (kind < 0.8) { this.tone(o, 'sine', f * 1.9, f * 0.8, 0.20, [0.4, 0.5, 0.8], t + 0.05); this.hiss(o, 'bandpass', 2300, 1200, 2, 0.30, [0.3, 0.4, 0.7], t + 0.05) }
      else [0, 4, 7].forEach((n, i) => this.tone(o, 'triangle', f * 2 ** (n / 12), f * 2 ** (n / 12), 0.28, [0.02, 0.16, 0.7], t + 0.05 + i * 0.24))
    }
    if (h.wind > 0.6 && ridge < 0.5 && city === 0 && (this.nextBird -= dt) < 0) {
      this.nextBird = 3.5 + Math.random() * 7
      const o = this.out({ pan: Math.random() * 1.4 - 0.7, distance: 9 }, 0.055, 1), f = 2300 + Math.random() * 1200
      for (let i = 0; i < 2 + Math.random() * 3; i++) this.tone(o, 'sine', f * (1 + Math.random() * 0.15), f * 0.85, 0.5, [0.01, 0.02, 0.06], t + i * 0.13)
    }
  }
  private swell = 1
  private music(h: Heard, t: number) {
    const part = harmony.filter((p) => h.place >= p.from).pop()!
    this.swell = damp(this.swell, part.level, 0.5, 1 / 60)
    if (t > this.nextChord - 0.1) {
      // A slow breath of strings under everything.
      this.chord = (this.chord + 1) % part.chords.length
      const notes = part.chords[this.chord]!, hold = part.gap * 2.6
      for (const [i, n] of notes.entries()) for (const cents of [-5, 6]) {
        const g = this.ctx!.createGain()
        g.gain.value = 1
        g.connect(this.bed); g.connect(this.wet)
        this.tone(g, i ? 'triangle' : 'sine', midi(n) * 2 ** (cents / 1200), midi(n) * 2 ** (cents / 1200), (i ? 0.013 : 0.05) * this.swell, [hold * 0.4, hold * 0.35, hold * 0.6], t + 0.1)
      }
      this.nextChord = t + hold
    }
    if (t > this.nextNote - 0.1) {
      // Now and then a note, as if someone were remembering a tune.
      const notes = part.chords[this.chord % part.chords.length]!, n = notes[1 + Math.floor(Math.random() * (notes.length - 1))]! + (Math.random() < 0.6 ? 12 : 24), f = midi(n), at = t + 0.1, level = (0.05 + Math.random() * 0.035) * this.swell
      const g = this.ctx!.createGain(), pan = this.ctx!.createStereoPanner(), wet = this.ctx!.createGain()
      pan.pan.value = Math.random() * 0.8 - 0.4
      wet.gain.value = 1.5
      g.connect(pan); pan.connect(this.bed); pan.connect(wet); wet.connect(this.wet)
      this.tone(g, 'sine', f, f, level, [0.008, 0.02, 2.4], at); this.tone(g, 'sine', f * 2.003, f * 2.003, level * 0.28, [0.004, 0.01, 0.9], at); this.tone(g, 'triangle', f * 4.01, f * 4.01, level * 0.05, [0.002, 0.005, 0.25], at)
      this.nextNote = t + part.gap * (Math.random() < 0.3 ? 0.5 : 0.8 + Math.random() * 0.9)
    }
  }
}
