import * as THREE from 'three'
import { Robot, type RobotInput } from './actor/Robot'
import type { Sound } from './audio/Sound'
import { Controller, type Controls } from './core/Controller'
import { clamp, damp, lerp, smooth, wander } from './core/math'
import { advance, type Steps } from './core/steps'
import { CameraRig, type Shot } from './engine/CameraRig'
import { world } from './engine/materials'
import { Stage } from './engine/Stage'
import { Air } from './fx/Air'
import { getView, type Hint, setView } from './state/store'
import { BOOT, DEPART } from './timing'
import type { Beat, Chapter, OnCue, Station } from './world/Chapter'
import { Chapter1, moods as first } from './world/chapter1/Chapter1'
import { GALLERY } from './world/chapter1/build'
import { DOOR } from './world/chapter1/layout'
import { Chapter2 } from './world/chapter2/Chapter2'
import { moods as second } from './world/chapter2/moods'
import { Chapter3 } from './world/chapter3/Chapter3'
import { BASE, BENCH, CORE, DECK } from './world/chapter3/layout'
import { moods as third } from './world/chapter3/moods'
import { Chapter4 } from './world/chapter4/Chapter4'
import { STREET } from './world/chapter4/layout'
import { moods as fourth } from './world/chapter4/moods'
import { Chapter5 } from './world/chapter5/Chapter5'
import { LEVEL } from './world/chapter5/layout'
import { moods as fifth } from './world/chapter5/moods'
import { Chapter6 } from './world/chapter6/Chapter6'
import { FLOOR } from './world/chapter6/layout'
import { moods as sixth } from './world/chapter6/moods'
import { Chapter7 } from './world/chapter7/Chapter7'
import { A as RIDGE, B as RISE, C as PLATE, GREAT, TOWER7 } from './world/chapter7/layout'
import { moods as seventh } from './world/chapter7/moods'
import { Chapter8 } from './world/chapter8/Chapter8'
import { HIGH, PAD, SEAT, SHIP } from './world/chapter8/layout'
import { ALOFT, moods as eighth } from './world/chapter8/moods'
import { Horizon } from './world/Horizon'
import { blocks, BOUNDS, floors, framing, glossAt, lessons, lift, makePath, mirrorAt, outdoors, roofs, stage as stretch, START } from './world/level'
import { told } from './world/places'

const STEP = 1 / 120
const HANDS_OFF: Controls = { left: false, right: false, jump: false }, ABOARD: Controls = { left: false, right: true, jump: false }
const moods = [...first, ...second, ...third, ...fourth, ...fifth, ...sixth, ...seventh, ...eighth]
/** Things worth a glance: along, up, towards the camera, and from how near. */
const sights = [
  [2, 1.2, -4.2, 2.5], [8, 1.2, -3.8, 2.2], [10, 0.7, -3.6, 2.2], [22.4, 3.6, -1.5, 3], [25, 2.8, -12, 1.6], [31.6, 1.4, -4, 2], [84, GALLERY + 5, -2, 2.4], [90, GALLERY + 3, -30, 5],
  [103.6, 7, -30, 2.6], [112, 5, -17, 2], [131.6, 12, -21, 2], [142.4, 1, -4.4, 2], [153, -3, -3, 3], [174, 4.4, -16, 7], [181.8, 6, -6, 2.4], [206, 5, -11, 3], [217, -2, 2, 3],
  [250, 4, -20, 4], [270, BASE - 6, 0, 3], [276.4, DECK + 1, 3, 1.4], [298.8, DECK + 3.6, 0, 3], [324, CORE.y, CORE.d, 3], [337.6, CORE.y, CORE.d, 3], [BENCH + 3.4, DECK + 1.4, -3.6, 1.4], [378, DECK + 16, 0, 4],
  [388.6, STREET + 6, -14, 3], [394, STREET + 7, -40, 4], [408, STREET - 1.6, 0, 2], [418, STREET + 3, -4, 2.4], [430, STREET + 5.4, -4, 3], [441.4, STREET + 2.4, -4, 2.4], [450, STREET + 2.2, -5, 2.4], [461, STREET + 7, -8, 3], [474.6, STREET - 1.4, 2, 2.4], [488, STREET + 8, -24, 4], [499.6, STREET + 2.6, -4, 2.2], [513.6, STREET + 3, -4, 2.4], [526, STREET + 9, -16, 3],
  [541, STREET + 2.4, -6, 2.6], [549.4, STREET + 2.2, -9, 1.8], [562, STREET + 10, -10, 4], [576, LEVEL + 1.1, -4, 3], [588, LEVEL + 1.6, -9, 2.6], [602.6, LEVEL + 3.4, -9, 2.6], [618, LEVEL + 3.6, -9, 2.6], [630, LEVEL + 1.7, -6, 2.4],
  [644, LEVEL + 1, -3, 2], [656, FLOOR + 4, -4, 3], [672, FLOOR + 7, -7, 3], [686, FLOOR + 4, -3, 4], [704, FLOOR + 4, -10, 3], [728, FLOOR + 10, -12, 3], [738, LEVEL + 2, -8, 3],
  [750, LEVEL + 3, -40, 3], [757, LEVEL + 5, -11, 2.4], [775, LEVEL + 6, -14, 3], [TOWER7.s - 1.4, RIDGE + 22, TOWER7.d, 2.2], [799, RIDGE - 4, 2, 3], [806, RIDGE + 8, -40, 2], [816, RISE + 4, -4.4, 2.4], [832, RISE + 6, -21, 3], [851, PLATE + 14, GREAT.d, 3], [861, PLATE + 9, -40, 4],
  [878, RISE + 8, -30, 3], [893, RISE + 5, -12.6, 3], [904, RISE + 14, -8, 2.4], [913, PAD - 1, 0, 3], [921.4, RISE + 2.6, -2.5, 2], [928, HIGH + 12, -4, 2.4], [935, HIGH + 1, -4, 1.6], [SHIP.s, HIGH + 12, 0, 8.5],
] as const
/** From where on the second chapter, the third and so on can be seen. */
const GATES = [47, 225, 338, 508, 598, 694, 742]
/** Gives the page a turn. A page in the background draws no frames, but goes on loading. */
const turn = () => new Promise<void>((next) => { const id = setTimeout(next, 80); requestAnimationFrame(() => { clearTimeout(id); setTimeout(next) }) })
/** The same without waiting for the next frame: input and drawing go first, and then the work goes on at once. */
const channel = new MessageChannel()
const breath = () => new Promise<void>((next) => { channel.port1.onmessage = () => next(); channel.port2.postMessage(null) })
/** Runs the world: time, input, the robot, the camera, and what the page around it should show. */
export class Game {
  readonly stage: Stage
  robot!: Robot
  readonly controller: Controller
  readonly path = makePath()
  readonly chapters: Chapter[] = []
  /** What is still to be built. */
  private later: Steps | null = null
  private first!: Chapter1
  private last8: Chapter8 | null = null
  private stations: Station[] = []
  private horizon!: Horizon
  private air!: Air
  private rig: CameraRig
  private controls: Controls = { left: false, right: false, jump: false }
  private held = new Map<keyof Controls, Set<string>>([['left', new Set()], ['right', new Set()], ['jump', new Set()]])
  private time = 0
  private bootTime = 0
  private rest = 0
  private last = 0
  private frame = 0
  private awake = 0
  private giving = 0
  private givingFor = 0
  private falling = 0
  /** Eyes used to the dark: everything is too bright for a moment. */
  private dazzle = 0
  private indoors = 0
  /** Seconds since the ship began to leave. */
  private leaving = 0
  /** Darkness that lifts by itself, 1 to 0. Every cut happens behind it. */
  private veil = 0
  /** A cut waiting for the picture to go dark, and how dark it is. */
  private dip: { shot: Shot | null; then?: () => void } | null = null
  private dim = 0
  private learned = new Set<string>()
  private read = new Set<Station['id']>()
  /** Where the robot could share its light right now, and where it last did. */
  private near: Station | null = null
  private station: Station | null = null
  private shotFor = 0
  private shotLength = 0
  private calm = matchMedia('(prefers-reduced-motion: reduce)')
  private body = new THREE.Vector3()
  private core = new THREE.Vector3()
  private stopped = false
  private wind = 0
  private jumps = 0
  private bumps = 0

  constructor(canvas: HTMLCanvasElement, private sound: Sound) {
    this.stage = new Stage(canvas)
    this.controller = new Controller(blocks, BOUNDS, START)
    this.rig = new CameraRig(this.stage.camera, this.path, framing, roofs, stretch)
    this.rig.cut(this.controller)
    addEventListener('resize', this.resize)
    addEventListener('keydown', this.keydown)
    addEventListener('keyup', this.keyup)
    addEventListener('blur', this.release)
    document.addEventListener('visibilitychange', this.visibility)
  }
  /** Everything the first chapter needs. It is done in short pieces, so the page stays alive meanwhile. */
  async prepare() {
    const work = this.opening()
    for (let state = advance(work, 10); !this.stopped && state !== 'done'; state = advance(work, 10)) await (state === 'wait' ? turn() : breath())
    if (!this.stopped) this.later = this.onward()
  }
  private *opening(): Steps {
    const { stage, path } = this, cue = this.cue
    yield
    stage.reflect()
    yield
    const painted = stage.forge.work(true)
    yield* painted
    yield* this.sound.prepare()
    this.robot = new Robot(stage.materials)
    stage.scene.add(this.robot.object)
    yield
    this.air = new Air(stage, path, cue)
    yield
    this.horizon = new Horizon(stage, path)
    yield
    this.first = new Chapter1(stage, path, this.air, cue)
    yield* this.first.work()
    this.first.hallPower = 0
    this.chapters.push(this.first)
    this.stations.push(...this.first.stations)
    this.update(0)
    yield* stage.rehearse(stage.scene, stage.compile(stage.scene))
    stage.render(0, 0, this.body)
  }
  /** The chapters further along, made while the opening runs and the robot takes its first steps. */
  private *onward(): Steps {
    const { stage, path, air, cue } = this
    yield* stage.forge.work(false)
    let last: { chapter: Chapter; compiled: Promise<unknown> } | null = null
    const enter = function* (this: Game, { chapter, compiled }: NonNullable<typeof last>): Steps {
      yield* stage.rehearse(chapter.group, compiled)
      this.chapters.push(chapter)
      this.stations.push(...chapter.stations)
    }.bind(this)
    for (const Next of [Chapter2, Chapter3, Chapter4, Chapter5, Chapter6, Chapter7, Chapter8]) {
      const chapter: Chapter = new Next(stage, path, air, cue)
      if (chapter instanceof Chapter8) this.last8 = chapter
      yield* chapter.work()
      // While its shaders are being compiled, there is time for the next one.
      const compiled = stage.compile(chapter.group)
      if (last) yield* enter(last)
      last = { chapter, compiled }
    }
    if (last) yield* enter(last)
  }
  /** Whether the whole journey is ready. */
  get complete() { return this.later === null && this.chapters.length > 1 }
  start() {
    // The menu may have been opened or closed while all this was loading.
    this.sound.reading(getView().menu)
    setView({ phase: 'boot', boot: 0 })
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.loop)
  }
  dispose() {
    this.stopped = true
    cancelAnimationFrame(this.frame)
    removeEventListener('resize', this.resize)
    removeEventListener('keydown', this.keydown)
    removeEventListener('keyup', this.keyup)
    removeEventListener('blur', this.release)
    document.removeEventListener('visibilitychange', this.visibility)
    this.stage.dispose()
  }
  private resize = () => this.stage.resize()
  private visibility = () => { this.release(); this.last = performance.now(); this.sound.pause(document.hidden) }

  // ── Input ──
  /** `source` lets a finger and a key hold the same control without releasing each other. */
  press(control: keyof Controls, down: boolean, source: string) {
    const set = this.held.get(control)!
    if (down) set.add(source); else set.delete(source)
    this.controls[control] = set.size > 0
  }
  private release = () => { for (const [k, set] of this.held) { set.clear(); this.controls[k] = false } this.controller.release() }
  private static keys: Record<string, keyof Controls> = { ArrowLeft: 'left', ArrowRight: 'right', KeyA: 'left', KeyD: 'right', Space: 'jump', ArrowUp: 'jump', KeyW: 'jump' }
  private keydown = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const v = getView(), control = Game.keys[e.code]
    if (v.phase === 'boot' && !v.menu && (e.code === 'Enter' || e.code === 'Escape')) { e.preventDefault(); this.skipBoot(); return }
    if (v.phase === 'leaving' && !v.menu && (e.code === 'Enter' || e.code === 'Escape')) { e.preventDefault(); this.skipFlight(); return }
    // While something is being read, keys belong to the page. A focused button keeps its own Space and Enter.
    if (v.menu || v.phase === 'reading' || v.phase === 'leaving' || v.phase === 'ended' || v.phase === 'failed') return
    if (control === 'jump' && (e.target as HTMLElement).closest?.('button, a')) return
    if (control) { e.preventDefault(); if (!e.repeat) this.press(control, true, e.code) } else if (e.code === 'KeyE' && !e.repeat) this.interact()
  }
  private keyup = (e: KeyboardEvent) => { const control = Game.keys[e.code]; if (control) this.press(control, false, e.code) }

  /** Glides to a shot; for visitors who prefer less motion the picture dims and comes back there instead. */
  private frameShot(shot: Shot | null, seconds: number) {
    if (this.calm.matches) this.dip = { shot }; else this.rig.setShot(shot, seconds)
  }
  skipBoot() {
    if (getView().phase !== 'boot') return
    // The lamp, its eyes and the camera catch up in their own time, from however far they had come.
    this.veil = clamp(1 - (this.bootTime - (BOOT.lights - 0.3)))
    if (this.bootTime < BOOT.reveal) { this.robot.nod(); this.frameShot(null, 2) }
    this.bootTime = BOOT.control
    setView({ phase: 'play' })
  }
  interact() {
    const v = getView()
    if (v.phase !== 'play' || v.menu || !this.near) return
    const at = this.station = this.near
    this.release()
    this.controller.facing = this.controller.s < at.s + 0.2 ? 1 : -1
    if (at.quiet || this.read.has(at.id)) { this.read.add(at.id); if (at.quiet) at.wake(); this.open(at); return }
    this.givingFor = 0
    this.frameShot(this.shotOf(at), 2.3)
    this.sound.give()
    setView({ phase: 'giving', hint: null, energy: null })
  }
  private shotOf(at: Station) { return at.shot(this.stage.camera.aspect < 1) }
  private open(at: Station) {
    if (at.id === 'departure') { this.leave(); return }
    // Nothing is written there any more: it has light now, and that is all.
    if (!told(at.id)) { setView({ phase: 'play' }); this.done(at); return }
    this.frameShot(this.shotOf(at), 1.7)
    this.sound.reading(true)
    setView({ phase: 'reading', reading: at.id, hint: null, energy: null })
  }
  close() {
    if (getView().phase !== 'reading') return
    this.sound.reading(false)
    setView({ phase: 'play' })
    this.done(this.station)
  }
  private done(at: Station | null) {
    if (at && !at.after) this.read.add(at.id)
    if (!at?.after || this.read.has(at.id)) { this.frameShot(null, 2.2); return }
    // The first time, something larger wakes up as well. Watch it, or drive on.
    this.read.add(at.id)
    at.after.begin()
    this.robot.startle()
    this.frameShot(at.after.shot(this.stage.camera.aspect < 1), 3.2)
    this.shotFor = this.shotLength = at.after.seconds
  }
  setMenu(open: boolean) {
    if (getView().menu === open) return
    this.release()
    this.sound.reading(open || getView().phase === 'reading')
    setView({ menu: open })
  }
  /** The ship has its light. From here on everything runs by itself. */
  private leave() {
    this.leaving = 0
    this.release()
    this.robot.nod()
    this.frameShot(this.last8!.shot('hatch', this.stage.camera.aspect < 1), 1.9)
    setView({ phase: 'leaving', hint: null, energy: null })
  }
  private fly(dt: number) {
    const ship = this.last8!, before = this.leaving, t = this.leaving += dt, past = (k: number) => before < k && t >= k, narrow = this.stage.camera.aspect < 1
    ship.calm = this.calm.matches
    ship.t = t
    if (past(DEPART.arms)) this.frameShot(ship.shot('wide', narrow), 2.7)
    if (past(DEPART.aloft)) this.rig.setShot(ship.shot('aloft', narrow), 0) // nobody sees the cut: there is only haze
    if (past(DEPART.form) && getView().phase === 'leaving') setView({ phase: 'ended' })
  }
  /** Straight to the view above the clouds. */
  skipFlight() {
    if (getView().phase !== 'leaving' || this.leaving >= DEPART.aloft || this.dip?.then) return
    this.dip = { shot: this.last8!.shot('aloft', this.stage.camera.aspect < 1), then: () => { this.leaving = this.last8!.t = DEPART.aloft + 2; setView({ phase: 'ended' }) } }
  }
  /** Out of the last picture, back to where the ship stands. */
  turnBack() {
    if (getView().phase !== 'ended') return
    this.last8!.reset()
    this.read.delete('departure')
    this.controller.s = this.controller.prevS = 936
    this.controller.y = this.controller.prevY = HIGH
    this.controller.halt()
    this.controller.facing = 1
    this.rig.cut(this.controller)
    this.veil = 1
    setView({ phase: 'play' })
  }
  private cue: OnCue = (name, at, strength) => this.sound.cue(name, this.pan(at), strength)
  private pan(at: THREE.Vector3) { const v = at.clone().project(this.stage.camera); return { pan: clamp(v.x, -1, 1) * 0.7, distance: at.distanceTo(this.body) } }

  // ── Time ──
  private loop = (now: number) => {
    if (this.stopped) return
    this.frame = requestAnimationFrame(this.loop)
    const ms = now - this.last
    this.last = now
    const dt = Math.min(0.05, ms / 1000)
    const dark = getView().phase === 'boot' && this.bootTime < BOOT.lights - 0.35
    if (this.later) {
      // While the picture is still black there is time to spare. And nothing may be missing where the robot is about to be.
      const gate = GATES[this.chapters.length - 1] ?? Infinity
      if (advance(this.later, this.controller.s > gate - 14 ? 200 : dark ? 12 : 4) === 'done') this.later = null
    }
    this.update(dt)
    if (!dark) this.stage.render(this.time, dt, this.body)
    if (getView().phase === 'play' && !this.later) this.stage.quality.sample(ms)
  }
  /** Moves the world on and draws nothing; tests call it directly. */
  update(dt: number) {
    const { controller: c, first: lab, stage } = this, v = getView(), playing = v.phase === 'play' && !v.menu
    this.time += dt
    world.uTime.value = this.time
    this.rig.calm = this.calm.matches
    if (v.phase === 'boot') this.boot(dt)
    if (v.phase === 'giving') this.give(dt)
    if ((v.phase === 'leaving' || v.phase === 'ended') && !v.menu) this.fly(dt)
    const away = getView().phase === 'leaving' || getView().phase === 'ended', ship = away ? this.last8 : null

    // ── Physics, in even steps ──
    // When something opens it rolls to a stop; in the air it hangs there until you are back.
    const rolling = !playing && (v.phase === 'play' || v.phase === 'giving' || v.phase === 'reading') && c.grounded && c.vs !== 0
    // It takes its seat by itself, and turns to look back.
    const boarding = away && this.leaving < DEPART.hatch + 0.6, seat = boarding && c.s < SEAT - 0.32 ? ABOARD : HANDS_OFF
    if (boarding && seat === HANDS_OFF && Math.abs(c.vs) < 0.4) c.facing = -1
    if ((playing || rolling || boarding) && !this.falling) {
      this.rest += dt
      while (this.rest >= STEP) { this.rest -= STEP; if (lift.advance(c, playing ? this.controls : boarding ? seat : HANDS_OFF, STEP)) { this.falling = 0.0001; this.sound.fall(); break } }
    }
    this.veil = Math.max(0, this.veil - dt)
    if (this.dip) {
      this.dim = Math.min(1, this.dim + dt / 0.3)
      if (this.dim === 1) { this.dip.then?.(); this.rig.setShot(this.dip.shot, 0); this.dip = null; this.dim = 0; this.veil = 1 }
    }
    if (this.falling) {
      this.falling += dt
      // It goes back only once the picture is fully dark.
      if (this.falling > 0.3 && c.y < BOUNDS.floor(c.s) + 1) { c.respawn(); this.rest = 0; this.veil = 1; this.rig.cut(c); this.robot.startle(); this.sound.respawn() }
      if (this.falling > 0.6) this.falling = 0
    }
    const t = this.falling ? 1 : this.rest / STEP, s = lerp(c.prevS, c.s, t), y = lerp(c.prevY, c.y, t), moving = playing || rolling || boarding ? c.vs : 0
    lift.shown = lerp(lift.prevY, lift.y, this.falling ? 1 : t)
    if (playing) this.follow(s, dt)

    // ── Robot ──
    this.path.point(s, y, 0, this.body)
    this.robot.object.position.copy(this.body)
    // Behind the hatch nobody sees it any more.
    const inside = away && this.leaving > DEPART.hatch + 1.9
    this.robot.object.visible = !inside
    const input: RobotInput = {
      vx: moving, vy: c.vy, grounded: c.grounded, flying: c.flying && playing, energy: c.energy, facing: c.facing, slope: c.slope, heading: this.path.angle(s),
      look: this.lookAt(s, y), giving: this.giving, awake: this.awake,
    }
    this.robot.update(input, dt)
    this.robot.object.updateMatrixWorld(true)
    this.core.copy(this.robot.corePosition)
    if (c.jumps !== this.jumps) { this.jumps = c.jumps; this.sound.jump() }
    const landed = this.robot.events.landed
    if (landed) { this.sound.land(landed); this.rig.jolt(landed * 0.5) }

    let bumped: { along: number; up: number; speed: number } | null = null
    if (c.bumps !== this.bumps) {
      this.bumps = c.bumps
      bumped = c.bump
      const k = clamp(c.bump.speed / 6, 0.2, 1)
      this.sound.bump(k)
      this.robot.bump(k, c.bump.up > 0)
      this.rig.jolt(k * 0.35)
    }
    // After a skip, the lamp and its eyes come up on their own.
    if (v.phase !== 'boot' && v.phase !== 'loading') { this.awake = Math.min(1, this.awake + dt / 1.1); lab.hallPower = Math.min(1, lab.hallPower + dt / 0.6) }

    // ── World ──
    const wake = this.robot.power * smooth(0.1, 0.6, this.awake)
    const beat: Beat = { time: this.time, dt, s, y, vs: moving, vy: c.vy, grounded: c.grounded, flying: input.flying, landed, body: this.body, core: this.core, power: wake, camera: stage.camera, bumped }
    world.uRobot.value.set(this.body.x, y, this.body.z, damp(world.uRobot.value.w, input.flying ? 1 : 0, 5, dt))
    for (const chapter of this.chapters) chapter.update(beat)
    this.horizon.update(s, this.time)
    this.air.update(beat)
    this.rig.update({ s, y, vs: moving, vy: c.vy, grounded: c.grounded, flying: input.flying, facing: c.facing }, dt)
    this.robot.face(stage.camera)
    stage.core.position.copy(this.core).add(this.path.point(s, 0, 0.42).sub(this.path.point(s, 0, 0)))
    stage.core.intensity = (4.2 + this.giving * 3) * wake * (0.45 + 0.55 * c.energy) * (s > 76 ? 1.5 : 1) * (inside ? 0 : 1)
    const above = ship?.above ?? false, way = above ? ALOFT : stretch(s, y), risen = ship ? ship.ship.y - 12 - SHIP.foot : 0
    stage.floor = mirrorAt(s, y)
    stage.gloss = glossAt(s)
    const dark = lab.hallPower
    // Light follows the ship, once it is on its way.
    const heart = above ? ship!.ship : this.path.point(s, y + 0.6 + Math.max(0, risen), 0), shift = heart.clone().sub(this.path.point(s, y + 0.6, 0))
    stage.setMood(moods, way, heart, (along, up, out) => this.path.point(s + along, y + up, out).add(shift), { ambient: 0.35 + 0.65 * dark, key: dark })
    const g = stage.pipeline.grade, dead = this.falling && !this.veil ? smooth(0, 0.27, this.falling) : 0
    g.focus = ship && this.leaving > DEPART.arms ? Math.min(above ? 999 : 48, stage.camera.position.distanceTo(ship.ship)) : this.rig.distance
    g.glitch = this.calm.matches ? 0 : Math.max(dead * 0.8, this.falling ? this.veil * 0.6 : 0, v.phase === 'boot' ? this.bootGlitch() : 0)
    // Out of the last door for the first time in years: the light is too much, then it is only morning.
    this.indoors = s < DOOR - 1 ? Math.min(1, this.indoors + dt / 4) : this.indoors
    if (s > DOOR + 0.6 && s < DOOR + 4 && this.indoors > 0.5) { this.indoors = 0; this.dazzle = 1 }
    this.dazzle = Math.max(0, this.dazzle - dt / 2.6)
    g.exposure *= 1 + 1.5 * smooth(0, 0.8, this.dazzle)
    const white = 0.62 * smooth(1, 0.86, this.dazzle) * smooth(0, 0.86, this.dazzle)
    g.focusFront = lerp(3.2, 7.5, smooth(382, 385, way)) + (stage.camera.aspect < 1 ? 11 * smooth(534, 538, way) : 0) // a wet street is worth seeing up close, and so is a ceiling that fills half of an upright screen
    const haze = ship?.haze ?? 0, black = smooth(0, 1, Math.max(this.veil, this.dim))
    if (white > 0.01) g.fadeColor.setRGB(0.93, 0.87, 0.76); else if (haze > black) g.fadeColor.setRGB(0.80, 0.47, 0.29); else g.fadeColor.setRGB(0, 0, 0)
    g.fade = Math.max(white, haze, dead, black, v.phase === 'boot' || v.phase === 'loading' ? 1 - smooth(BOOT.lights - 0.3, BOOT.lights + 0.7, this.bootTime) : 0)

    this.wind = damp(this.wind, outdoors(way), 1.4, dt)
    setView({ caption: this.chapters.find((k) => k.caption)?.caption ?? null })
    this.sound.update({ speed: Math.abs(moving), grounded: c.grounded, flying: input.flying, energy: c.energy, place: way, wind: this.wind, awake: this.awake, lift: lift.moving && Math.abs(s - lift.s) < 8, roar: v.menu ? 0 : ship?.roar ?? 0 }, dt)
  }

  private boot(dt: number) {
    this.bootTime += dt
    const t = this.bootTime, before = t - dt
    if (before < BOOT.lights && t >= BOOT.lights) this.sound.cue('lamp', { pan: 0, distance: 3 }, 1)
    if (before < BOOT.wake && t >= BOOT.wake) this.sound.wake()
    if (before <= 0) this.rig.setShot({ position: this.path.point(1.9, 1.42, 3.1), target: this.path.point(0.1, 1.12, 0), fov: 30 }, 0)
    // At most three changes of light a second, and never to full white.
    const l = t - BOOT.lights
    this.first.hallPower = l < 0 ? 0 : l < 1.5 ? (wander(l * 2.9, 11) > -0.15 ? 0.8 * smooth(0, 0.4, l) : 0.12) : 1
    this.awake = smooth(BOOT.wake, BOOT.wake + 1.6, t)
    if (before < BOOT.reveal && t >= BOOT.reveal) { this.frameShot(null, 2.8); this.robot.nod() }
    setView({ boot: Math.floor(t * 5) / 5 })
    if (t >= BOOT.control) { this.awake = 1; this.first.hallPower = 1; setView({ phase: 'play' }) }
  }
  private bootGlitch() { const t = this.bootTime - BOOT.lights; return t < 0 ? 0 : 0.5 * smooth(0.9, 0, t) }

  private give(dt: number) {
    this.givingFor += dt
    const t = this.givingFor
    this.giving = smooth(0, 0.35, t) * smooth(2.5, 2.1, t)
    const at = this.station!
    this.air.give(smooth(0.3, 0.6, t) * smooth(2.4, 2.0, t), at.target)
    if (t - dt < 1.5 && t >= 1.5) at.wake()
    if (t > 2.6) { this.giving = 0; this.air.give(0); this.robot.nod(); this.open(at) }
  }
  /** Things that happen because of where the robot is. */
  private follow(s: number, dt: number) {
    const c = this.controller
    if (this.controls.left || this.controls.right) { if (Math.abs(c.vs) > 2) this.learned.add('move') }
    if (!c.grounded && !c.flying) this.learned.add('jump')
    if (c.flying) this.learned.add('fly')
    if (this.shotFor > 0) { this.shotFor -= dt; if (this.shotFor <= 0 || (this.shotFor < this.shotLength - 1.8 && (this.controls.left || this.controls.right))) { this.shotFor = 0; this.frameShot(null, 2.4) } }
    if (s > DOOR - 8.5) this.first.openDoor()
    this.near = c.grounded ? this.stations.find((k) => Math.abs(s - k.s) < (k.reach ?? 2.1) && Math.abs(c.y - (k.floor ?? c.y)) < 1) ?? null : null
    let hint: Hint = null
    const known = this.near !== null && this.read.has(this.near.id)
    if (this.near && !known && this.shotFor <= 0) hint = this.near.quiet ? 'look' : this.near.id === 'departure' ? 'board' : 'interact'
    else for (const l of lessons) if (s > l.from && s < l.to && (l.always || !this.learned.has(l.act))) hint = l.act
    if (this.near && known && this.shotFor <= 0 && Math.abs(c.vs) < 0.3) hint = 'read'
    setView({ hint, energy: c.flying || c.energy < 0.995 ? Math.round(c.energy * 25) / 25 : null })
  }
  private lookAt(s: number, y: number) {
    const v = getView()
    if ((v.phase === 'giving' || v.phase === 'reading') && this.station) return this.station.target
    const waiting = this.stations.find((k) => Math.abs(s - k.s) < 4 && !this.read.has(k.id))
    if (waiting) return waiting.target
    if (this.shotFor > 0 && this.station?.after) return this.station.after.look
    if (v.phase === 'leaving' || v.phase === 'ended') return this.path.point(941, HIGH + 1.7, 4)
    if (v.phase === 'boot') return this.bootTime > BOOT.wake + 1.0 ? this.path.point(1.5 + Math.sin(this.bootTime * 2.2) * 1.4, 1.35, 2.4) : null
    const notice = this.chapters.find((k) => k.notice)?.notice
    if (notice) return notice
    if (Math.abs(this.controller.vs) > 3) return null
    for (const [at, height, out, reach] of sights) if (Math.abs(s - at) < reach) return this.path.point(at, height, out)
    void y
    return null
  }
  /** Development only: puts the robot anywhere, awake. */
  debugPlace(s: number, y?: number) {
    const height = (k: (typeof floors)[number]) => lerp(k.top, k.topEnd ?? k.top, (s - k.from) / (k.to - k.from)), b = floors.filter((k) => s >= k.from && s <= k.to).map(height).sort((p, q) => q - p)[0]
    this.skipBoot()
    this.awake = this.first.hallPower = 1
    this.dazzle = this.indoors = 0
    this.shotFor = 0
    this.controller.s = this.controller.prevS = s
    this.controller.y = this.controller.prevY = y ?? b ?? 0
    this.controller.halt()
    lift.place(this.controller.y > STREET - 10)
    this.rig.cut(this.controller)
    this.veil = this.dim = 0
    this.dip = null
  }
}
