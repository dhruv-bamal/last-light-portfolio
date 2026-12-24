import * as THREE from 'three'
import { clamp, damp, lerp, rng, smooth, wander } from '../../core/math'
import type { Steps } from '../../core/steps'
import type { Shot } from '../../engine/CameraRig'
import type { Lamp, Stage } from '../../engine/Stage'
import type { Air } from '../../fx/Air'
import { display } from '../../fx/data'
import { beam, Flicker } from '../../fx/effects'
import { Billows, fire, flare, plume, windows } from '../../fx/launch'
import { Mist } from '../../fx/outdoors'
import { isle, rock } from '../../fx/signal'
import { DEPART } from '../../timing'
import { Chapter, type OnCue } from '../Chapter'
import { plant, tuft } from '../flora'
import type { Path } from '../path'
import { BOARD, buildSite, type Set8 } from './build'
import { APRON, DUCT, EDGE, HIGH, LEVEL8, PAD, SHIP, TRENCH } from './layout'
import { CABIN, DOOR8, hull, on, PORTS } from './ship'
import { departures, lettering } from './signs'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const WARM = 0xffb765, WHITE = 0xffe6c4, RED = 0xff3a1c, FIRE = 0xff9a4a
/** How far it has risen, so many seconds after it let go. Slowly at first: it is heavy. */
const rise = (u: number) => (u < 0 ? 0 : 0.9 * u * u + 0.55 * u ** 3)

/** Chapter 8 as it lives: one ship that still waits. It needs a light, and somebody to fly with. */
export class Chapter8 extends Chapter {
  private set8!: Set8
  /** Seconds since the ship was given its light; below zero not yet. */
  private since = -1
  /** Seconds since the departure began, told by the game; below zero it stands. */
  t = -1
  /** Where the ship is: the middle of it, for the lens and the light. */
  readonly ship = V(0, 0, 0)
  /** No movement of the lens for whoever asked for less of it. */
  calm = false
  /** How loud the engines are, 0 to 1. */
  roar = 0
  private foot = V(0, 0, 0)
  private open = 0
  private wide: Shot = { position: V(0, 0, 0), target: V(0, 0, 0), fov: 50 }
  private high: Shot = { position: V(0, 0, 0), target: V(0, 0, 0), fov: 46 }
  private billows!: Billows
  private aloft = false

  constructor(stage: Stage, path: Path, air: Air, cue: OnCue) { super(stage, path, air, cue, (b) => b.s > 742) }
  *work(): Steps {
    const set = this.set8 = yield* buildSite(this.stage.materials, this.path)
    this.group.add(set.group, set.ship, ...set.arms.map((a) => a.group)); for (const a of set.arms) { a.group.matrixAutoUpdate = false; a.group.matrix.copy(a.at) }
    this.foot.copy(set.ship.position); this.ship.copy(this.foot).setY(this.foot.y + 12)
    yield
    this.floods()
    yield
    this.life()
    yield
    this.around()
    yield
    this.vessel()
    yield
    this.launch()
    yield
    this.stations.push({
      id: 'departure', s: 945.4, reach: 4.1, floor: HIGH, target: this.at(SHIP.s - hull(CABIN + DOOR8 + 0.55) - 0.1, HIGH + DOOR8 + 0.5, 0), wake: () => { if (this.since < 0) { this.since = 0; this.cue('release', this.at(SHIP.s, HIGH + 3, 0), 0.5) } },
      shot: (narrow) => ({ position: this.at(narrow ? 946.4 : 942.6, HIGH + (narrow ? 3.4 : 2.9), narrow ? 17 : 13.5), target: this.at(947.2, HIGH + (narrow ? 3.4 : 2.9), 0), fov: 44 }),
    })
    this.finish()
  }
  private put<T extends THREE.Object3D>(o: T, s: number, y: number, d: number, ry = 0, rx = 0, rz = 0) { o.applyMatrix4(this.path.frame(s, y, d, ry, rx, rz)); this.group.add(o); return o }

  // ── What the lens does while it leaves ──
  shot(which: 'hatch' | 'wide' | 'aloft', narrow: boolean): Shot {
    if (which === 'hatch') return { position: this.at(narrow ? 936.4 : 938.6, HIGH + 2.0, narrow ? 4.2 : 3.4), target: this.at(948.2, HIGH + 1.3, narrow ? 0.1 : -0.1), fov: narrow ? 31 : 34 }
    if (which === 'aloft') return this.high
    this.wide.position.copy(this.at(narrow ? 947 : 936.5, PAD + 2.6, narrow ? 40 : 33)); this.aim(0); this.wide.fov = narrow ? 44 : 56
    return this.wide
  }
  /** Looks at the ship, a little behind it: the lens cannot keep up. */
  private aim(lift: number) { const p = this.at(946.5, SHIP.foot + 11.5 + (this.calm ? 0 : lift * 0.86), 0); this.wide.target.copy(p) }
  /** Warm haze over the picture: out of the smoke, through the clouds. */
  get haze() { return smooth(DEPART.haze, DEPART.aloft - 0.15, this.t) * (1 - smooth(DEPART.aloft + 0.1, DEPART.aloft + 2.0, this.t)) }
  get above() { return this.aloft }
  /** Everything stands again as it stood before. */
  reset() {
    this.t = -1; this.since = -1; this.aloft = false; this.roar = 0; this.billows.clear(); fire.value.w = 0
    this.set8.ship.position.copy(this.foot); this.set8.ship.quaternion.copy(this.upright); this.ship.copy(this.foot).setY(this.foot.y + 12); for (const a of this.set8.arms) a.group.matrix.copy(a.at)
  }
  private upright = new THREE.Quaternion()

  /** Light for a site nobody works on. It comes on, mast by mast, when somebody arrives. */
  private floods() {
    const heads = this.set8.floods, down = V(0, -1, 0), aims = [[912, LEVEL8, -2], [936, PAD + 3, 0], [954, PAD + 4, 0], [962, PAD, -6]] as const, starts = [886, 893, 899, 905]
    const masts = starts.map((from, i) => {
      const own = heads.slice(i * 6, i * 6 + 6), mid = own.reduce((a, p) => a.add(p), V(0, 0, 0)).divideScalar(6), to = this.at(aims[i]![0], aims[i]![1], aims[i]![2]), way = to.clone().sub(mid), long = way.length(); way.divideScalar(long)
      const shaft = beam(long, 1.3, 8.5, WHITE, 0); shaft.quaternion.setFromUnitVectors(down, way); shaft.position.copy(mid); this.group.add(shaft); this.stage.unmirrored.push(shaft)
      const glows = own.map((p) => this.glows.add(p, 3.2, WHITE, 0)), light = this.stage.addLamp(to.clone().addScaledVector(way, -11), new THREE.Color(WHITE), 0, 30)
      return { from, glows, light, shaft: (shaft.material as THREE.ShaderMaterial).uniforms.uPower!, bad: new Flicker(810 + i, i === 1 ? 0.35 : 0.08), on: -1, at: mid }
    })
    this.updaters.push((b) => { for (const m of masts) { if (m.on < 0 && b.s > m.from) { m.on = 0; this.cue('flood', m.at, 1) } if (m.on >= 0) m.on += b.dt; const k = m.on < 0 ? 0 : (m.on < 1.1 ? 0.25 * smooth(0, 0.25, m.on) : lerp(0.25, 1, smooth(1.1, 2.6, m.on))) * m.bad.update(b.time, b.dt); m.glows.forEach((g, i) => { this.glows.level[g] = 1.25 * k * (i === 4 ? 0 : 1) }); m.light.power = 330 * k; m.shaft.value = 0.115 * k } })
  }

  /** Warning lights, small lamps, cold leaking out, and the board. */
  private life() {
    const { beacons, bulbs, vents } = this.set8, red = beacons.map((p, i) => ({ g: this.glows.add(p, 2.8 + (i > 2 ? 1.6 : 0), RED, 0), seed: i * 0.9 })), small = bulbs.map((p, i) => ({ g: this.glows.add(p, 0.9, WARM, 0), bad: new Flicker(830 + i, i % 3 === 1 ? 0.4 : 0.1) }))
    const along = [[909.4, LEVEL8 + 2.0, -0.8, 26], [917.6, LEVEL8 + 2.0, -0.8, 26], [927.6, LEVEL8 + 2.4, -0.8, 30], [934.6, HIGH + 2.8, -2.2, 40]].map(([s, y, d, p]) => this.stage.addLamp(this.at(s!, y!, d!), new THREE.Color(WARM), p!, 9))
    const tower = this.stage.addLamp(this.at(938, HIGH + 12, -2), new THREE.Color(WARM), 120, 17)
    let next = 0
    this.updaters.push((b) => {
      for (const r of red) this.glows.level[r.g] = 1.7 * Math.max(0, Math.sin(b.time * 2.0 + r.seed)) ** 6
      small.forEach((k, i) => { const v = k.bad.update(b.time, b.dt); this.glows.level[k.g] = 0.95 * v; if (along[i]) along[i].power = (i === 3 ? 40 : 27) * v }); tower.power = 120
      next -= b.dt; if (next < 0 && b.s > 878 && this.t < DEPART.haze) { next = 0.09; const p = vents[(Math.random() * vents.length) | 0]!, over = p.y > LEVEL8 + 8; if (this.t < DEPART.rise || over) this.air.motes.emit('steam', p, V(-0.5 - Math.random() * 0.9, over ? 0.7 : -0.35 - Math.random() * 0.5, (Math.random() - 0.3) * 0.8), 2.6, over ? 1.5 : 1.0, 0x8a7068) }
    })
    const states = { waiting: departures('waiting'), boarding: departures('boarding'), departed: departures('departed') }, board = display(BOARD.w, BOARD.h, states.waiting, { ink: 0xffb067, accent: 0xffd58e, back: 0.8, seed: 12 }), glow = this.lamp(BOARD.s, BOARD.y, BOARD.d + 1.2, 0xffbe74, 0, 7, 0, 0), bad = new Flicker(888, 0.22)
    this.put(board.mesh, BOARD.s, BOARD.y, BOARD.d); let up = -1, said: keyof typeof states = 'waiting'
    this.updaters.push((b) => {
      if (up < 0 && b.s > BOARD.s - 11) { up = 0; this.cue('board', this.at(BOARD.s, BOARD.y, BOARD.d), 1) } if (up >= 0) up += b.dt
      const now = this.t > DEPART.rise ? 'departed' : this.since >= 0 ? 'boarding' : 'waiting'; if (now !== said) { said = now; (board.mesh.material as THREE.ShaderMaterial).uniforms.uMap!.value = states[now] }
      board.power.value = up < 0 ? 0 : clamp(up / 1.3); board.level.value = 0.95 * bad.update(b.time, b.dt); glow.light.power = up < 0 ? 0 : 17 * board.level.value * clamp(up)
    })
  }

  /** Weeds in the joints, mist where the ground is missing, and more ridges beyond. */
  private around() {
    const r = rng(819), m = this.stage.materials.all.grass, low = tuft(25, { blades: 13, height: 0.34, wide: 0.20 }), thin = tuft(26, { blades: 8, height: 0.55, wide: 0.22 }), a: { m: THREE.Matrix4; s: number; tint: THREE.Color }[] = [], c: typeof a = []
    const add = (s: number, y: number, d: number) => { const w = r.range(0.75, 1.1); (r.chance(0.65) ? a : c).push({ m: this.path.frame(s, y - 0.02, d, r() * 6.28, 0, 0, r.range(0.5, 1.15)), s, tint: new THREE.Color().setRGB(1.9 * w, 1.24 * w, 0.62 * w) }) }
    const count = Math.round(260 * (0.5 + 0.5 * this.stage.quality.current.particles)), free = (s: number, d: number) => (s < DUCT.from - 0.2 || s > DUCT.to + 0.2) && Math.abs(d) > 1.6
    for (let i = 0; i < count; i++) { const s = r.range(APRON + 0.4, EDGE - 1), d = r.pick([-13, -8.4, -4.2, 4.2, 8.4, 13]) + r.range(-0.06, 0.06); if (free(s, d) && wander(s * 0.8 + d, 5) > -0.2) add(s, LEVEL8, d) }
    for (let i = 0; i < count * 0.5; i++) { const s = r.pick([891.6, 900.8, 904.6]) + r.range(-0.05, 0.05), d = r.range(-14, 16); if (free(s, d)) add(s, LEVEL8, d) }
    for (let i = 0; i < count * 0.8; i++) { const s = APRON + 0.4 + Math.abs(r.range(-1, 1)) * r() * 3, d = r.range(-16, 14); if (Math.abs(d) > 2.2) add(s, LEVEL8, d) }
    for (let i = 0; i < count; i++) { const d = -34 + Math.floor(r() * 9) * 6 + r.range(-0.08, 0.08), s = r.range(920, 990); if (s < TRENCH.from - 2 || s > TRENCH.to + 2) add(s, PAD, d) }
    for (const [g, l] of [[low, a], [thin, c]] as const) { const meshes = plant(g, m, l, 12); this.group.add(...meshes); this.stage.unmirrored.push(...meshes) }
    const mist = new Mist(); for (const [s, y, d, w, h, p, seed] of [[913, PAD - 6, -9, 26, 13, 0.7, 0.15], [913, PAD - 5, 8, 22, 9, 0.5, 0.4], [950, PAD - 5.5, -39.5, 74, 13, 0.75, 0.7], [992, PAD - 6, -46, 70, 15, 0.7, 0.25], [900, LEVEL8 - 8, -24, 40, 13, 0.7, 0.55]] as const) this.group.add(mist.add(this.path.frame(s, y + h / 2 - 3, d), w, h, p, seed)); this.stage.unmirrored.push(...mist.meshes)
    const stone = rock(), r2 = rng(829); for (const [i, [s, d, long, wide, high]] of ([[1006, -94, 40, 27, 6], [966, -94, 14, 11, 10], [1040, -66, 17, 11, 8], [932, -114, 16, 11, 14], [1062, -118, 30, 15, 19], [1090, -170, 46, 20, 27], [1120, -120, 40, 18, 14]] as const).entries()) { const g = new THREE.Mesh(isle(70 + i, long, wide, high + 4), stone); g.position.copy(this.path.point(s, i < 4 ? PAD - high - 2.2 : PAD - 11, d)); g.rotation.y = r2.range(-0.2, 0.2); g.updateMatrix(); g.matrixAutoUpdate = false; this.group.add(g); this.stage.unmirrored.push(g) }
  }

  /** Its windows, its name, its hatch, and a lamp inside. */
  private vessel() {
    const { ship, hatch } = this.set8, ports = windows(PORTS.length, WARM), q = new THREE.Quaternion(), z = V(0, 0, 1); this.upright.copy(ship.quaternion)
    PORTS.forEach(([a, y, r], i) => { const p = on(a, y, i === PORTS.length - 1 ? 0.075 : 0.05); ports.mesh.setMatrixAt(i, new THREE.Matrix4().compose(p, q.setFromUnitVectors(z, V(Math.cos(a), 0, Math.sin(a))), V(r, r, r))) }); ship.add(ports.mesh)
    // The name, on a strip bent like the hull. Paint takes the light the way the hull does.
    { const a0 = 1.62, a1 = 1.92, y0 = 5.7, y1 = 14.1, nx = 6, ny = 40, p: number[] = [], n: number[] = [], uv: number[] = [], index: number[] = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = lerp(a1, a0, i / nx), y = lerp(y0, y1, j / ny), v = on(a, y, 0.022); p.push(v.x, v.y, v.z); n.push(Math.cos(a), 0, Math.sin(a)); uv.push(i / nx, j / ny); if (i < nx && j < ny) { const k = j * (nx + 1) + i; index.push(k, k + 1, k + nx + 2, k, k + nx + 2, k + nx + 1) } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index)
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: lettering(), transparent: true, depthWrite: false, roughness: 0.6, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })); m.renderOrder = 1; m.receiveShadow = true; ship.add(m) }
    const eye = flare(WARM), inside = this.stage.addLamp(V(0, 0, 0), new THREE.Color(WARM), 0, 8), over = this.stage.addLamp(V(0, 0, 0), new THREE.Color(WARM), 0, 11); eye.mesh.position.set(-hull(CABIN + DOOR8 + 0.55) - 0.12, CABIN + DOOR8 + 0.55, 0); eye.size.value = 0.9; ship.add(eye.mesh)
    let heard = 0
    this.updaters.push((b) => {
      if (this.since >= 0) this.since += b.dt
      const t = this.since, shut = this.t >= DEPART.hatch, want = shut ? 0 : b.s > 936.5 || this.open > 0.02 ? 1 : 0; if (want !== heard) { heard = want; this.cue('hatch', this.at(947.5, HIGH + 1.2, 0), want ? 1 : 0.8) }
      this.open = damp(this.open, want, want ? 2.6 : 3.4, b.dt); if (want && this.open > 0.99) this.open = 1; hatch.rotation.y = -0.93 * smooth(0, 1, this.open)
      const pulse = 0.5 + 0.5 * Math.sin(b.time * 1.7); eye.power.value = t < 0 ? 0.35 + 0.5 * pulse : 1.5
      // The light runs up the ship, window by window, and arrives on the bridge.
      for (let i = 0; i < PORTS.length; i++) { const last = i === PORTS.length - 1, at = last ? 0 : i < 6 ? 0.25 + i * 0.16 : 1.4 + (i - 6) * 0.1; ports.level[i] = t < 0 ? (last ? 0.25 : i === 7 ? 0.10 + 0.05 * pulse : 0) : 1.1 * smooth(at, at + 0.3, t) + 0.8 * Math.exp(-Math.max(0, t - at) * 2.5) * (t > at ? 1 : 0) } ports.changed()
      inside.position.set(0, CABIN + 2.0, 0.5).applyMatrix4(ship.matrixWorld); inside.power = (t < 0 ? 9 : 20) * this.open; over.position.set(-4.4, CABIN + 3.2, 0.9).applyMatrix4(ship.matrixWorld); over.power = (t < 0 ? 6 + 6 * pulse : 24) * (this.t < DEPART.rise ? 1 : 0)
    })
  }

  /** Fire, steam, and up. */
  private launch() {
    const { ship, arms } = this.set8, flame = plume(), spark = flare(FIRE), billows = this.billows = new Billows(Math.round(170 + 170 * this.stage.quality.current.particles)), lamp: Lamp = this.stage.addLamp(V(0, 0, 0), new THREE.Color(FIRE), 0, 80), spin = new THREE.Matrix4(), wind = V(-0.5, 0, 0), r = rng(891), from = V(0, 0, 0), way = V(0, 0, 0)
    flame.group.position.y = -1.35; spark.mesh.position.y = -2.2; ship.add(flame.group, spark.mesh); this.group.add(billows.mesh); this.stage.unmirrored.push(billows.mesh)
    let owed = 0, before = -1
    const tail = V(0, 0, 0), right = this.at(951, 0, 0).sub(this.at(950, 0, 0)), front = this.at(950, 0, 1).sub(this.at(950, 0, 0)), start = V(0, 0, 0), climb = V(0, 0, 0), up = V(0, 1, 0), lean = new THREE.Quaternion(), nose = V(0, 0, 0)
    this.updaters.push((b) => {
      const t = this.t, past = (k: number) => before < k && t >= k
      if (t < 0) { flame.group.visible = spark.mesh.visible = false; lamp.power = 0; before = t; return }
      if (past(DEPART.arms)) this.cue('release', this.at(944, HIGH, 0), 1); if (past(DEPART.ignite)) this.cue('ignite', this.at(SHIP.s, PAD, 0), 1); if (past(DEPART.rise)) this.cue('rise', this.at(SHIP.s, PAD + 8, 0), 1)
      const burn = smooth(DEPART.ignite, DEPART.ignite + 1.3, t), flicker = this.calm ? 1 : 1 + 0.07 * wander(b.time * 9, 4), u = t - DEPART.rise
      if (t < DEPART.aloft) {
        const lift = rise(u); ship.position.copy(this.foot); ship.position.y += lift; if (!this.calm && burn > 0 && u < 2) ship.position.addScaledVector(right, 0.018 * burn * wander(b.time * 21, 3)); this.aim(lift)
        arms.forEach((a, i) => { const k = smooth(0, 2.0, t - DEPART.arms - a.after), back = i === 0 ? k : k * k * (3 - 2 * k); a.group.matrix.multiplyMatrices(a.at, spin.makeRotationY(a.turn * back)) })
        flame.long.value = lerp(6.4, 23, smooth(0.3, 3.4, u)) * (0.75 + 0.25 * burn); flame.power.value = burn * flicker; spark.power.value = 1.15 * burn * flicker; spark.size.value = 11 + 5 * smooth(0, 3, u)
        tail.set(0, -1.6, 0).applyMatrix4(ship.matrix); lamp.position.copy(tail).addScaledVector(front, 3.5); lamp.position.y = Math.max(PAD + 1.6, tail.y - 5); lamp.power = 2300 * burn * flicker * (1 - 0.6 * smooth(2, 5, u)); fire.value.set(tail.x, Math.max(PAD - 1, tail.y - 5 - 2 * smooth(0, 2, u)), tail.z, burn * flicker * (1 - 0.35 * smooth(1.5, 4.5, u)))
        billows.ground.value = PAD - 0.2
        // Water first, then fire: steam bursts out all round, and out of the back of the trench.
        const flood = smooth(DEPART.ignite - 0.9, DEPART.ignite + 0.4, t) * (1 - 0.75 * smooth(2.2, 4.4, u)), many = (20 + 52 * burn) * flood * this.stage.quality.current.particles; owed += many * b.dt
        while (owed > 1) { owed--; const a = r() * 6.283, back = r.chance(0.42); if (back) { from.copy(this.at(SHIP.s + r.range(-3.4, 3.4), PAD - 2 + r() * 2, -12 - r() * 22)); way.copy(front).multiplyScalar(-(5 + 7 * r())).addScaledVector(right, r.range(-3, 3)).setY(3 + 4 * r() * burn) } else { const e = 4.6 + r() * 2.5; from.copy(this.at(SHIP.s + Math.cos(a) * e, PAD + 0.7 + r() * 1.4, Math.sin(a) * e)); way.copy(right).multiplyScalar(Math.cos(a)).addScaledVector(front, Math.sin(a) * 0.72).multiplyScalar((6 + 13 * r()) * (0.35 + 0.65 * burn)).setY(0.4 + 1.5 * r()) } billows.emit(from, way, { life: 5.5 + r() * 3, size: 0.9 + 0.9 * r(), grow: 2.6 + 4.2 * r() ** 1.5, thick: 0.92 }) }
        if (u > 0.7) { owed += b.dt * 13; from.set(0, -flame.long.value * 0.72, 0).applyMatrix4(ship.matrix); if (from.y > PAD + 3 && r.chance(0.6)) billows.emit(from, way.set(r.range(-1.5, 1.5), -3, r.range(-1.5, 1.5)), { life: 5, size: 1.6, grow: 3.4, thick: 0.7 }) }
      } else {
        if (!this.aloft) this.goAloft(start, climb)
        // Far away now, and slower with every second, so that it never quite leaves the picture.
        const k = t - DEPART.aloft, on2 = 46 * (1 - Math.exp(-k / 17)); ship.position.copy(start).addScaledVector(climb, on2); nose.copy(climb); ship.quaternion.copy(lean.setFromUnitVectors(up, nose)).multiply(this.upright)
        flame.long.value = 17; flame.power.value = 1.0 * flicker; spark.power.value = 1.0 * flicker; spark.size.value = 15; tail.set(0, -4, 0).applyMatrix4(ship.matrix); lamp.position.copy(tail); lamp.power = 1500; fire.value.set(tail.x, tail.y, tail.z, 0.9 * flicker); billows.ground.value = -999
        owed += b.dt * 5.5 * (0.35 + Math.exp(-k / 14)); while (owed > 1) { owed--; from.set(r.range(-0.6, 0.6), -16 - r() * 3, r.range(-0.6, 0.6)).applyMatrix4(ship.matrix); billows.emit(from, way.copy(climb).multiplyScalar(-2.4).add(V(r.range(-0.5, 0.5), 0, r.range(-0.5, 0.5))), { life: 34, size: 1.2, grow: 3.6 + 1.6 * r(), thick: 0.85 }) }
      }
      flame.group.visible = spark.mesh.visible = burn > 0; ship.updateMatrixWorld(); this.ship.set(0, 11, 0).applyMatrix4(ship.matrix); this.roar = burn * (this.aloft ? 0.16 + 0.2 * Math.exp(-(t - DEPART.aloft) / 4) : 1 - 0.45 * smooth(2.4, 5.2, u))
      billows.update(b.dt, b.camera, wind); before = t
    })
  }
  /** Above the clouds: the ship is already small, and its way up still hangs in the air behind it. */
  private goAloft(start: THREE.Vector3, climb: THREE.Vector3) {
    this.aloft = true; this.billows.clear()
    this.cue('aloft', this.ship, 1)
    const r = rng(77), p = this.at(944, LEVEL8 + 76, -196), narrow = this.stage.camera.aspect < 1; start.copy(p); climb.copy(this.at(930, LEVEL8 + 122, -224)).sub(p).normalize()
    // One long bow, out of the clouds and up to the engines.
    const bow = new THREE.CubicBezierCurve3(this.at(1040, LEVEL8 - 26, -168), this.at(1002, LEVEL8 + 14, -176), this.at(958, LEVEL8 + 30, -188), p.clone().addScaledVector(climb, -15)), many = 120
    for (let i = 0; i < many; i++) { const k = 1 - (1 - i / (many - 1)) ** 1.15, age = (1 - k) * 15; this.billows.emit(bow.getPoint(k).add(V(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).multiplyScalar(0.5 + 2.4 * (1 - k))), V(r.range(-0.2, 0.2), -0.5, r.range(-0.2, 0.2)), { life: 60 + 20 * r(), size: 1.4 + 2.2 * (1 - k), grow: 3.0 + 3.4 * (1 - k), thick: 0.85, age }) }
    this.high.position.copy(this.at(narrow ? 926 : 902, LEVEL8 + 58, -78)); this.high.target.copy(this.at(narrow ? 944 : 905, LEVEL8 + (narrow ? 58 : 74), -196)); this.high.fov = narrow ? 44 : 50
  }
}
