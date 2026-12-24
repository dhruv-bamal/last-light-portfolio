import * as THREE from 'three'
import { clamp, damp, lerp, rng, smooth, TAU, wander } from '../../core/math'
import type { Steps } from '../../core/steps'
import type { Stage } from '../../engine/Stage'
import type { Air } from '../../fx/Air'
import { hoarding, Houses, Panes, projection } from '../../fx/city'
import { display, glass, Lines } from '../../fx/data'
import { beam, Flicker } from '../../fx/effects'
import { Carousel, Chart, dash, Glazing, Monitors, Papers, Pools, Relief, Sheets, Troffers } from '../../fx/office'
import { type Beat, Chapter, flat, type OnCue } from '../Chapter'
import { skyline } from '../chapter4/build'
import { title } from '../chapter4/displays'
import { DOORS, STREET } from '../chapter4/layout'
import { Batch, box, cylinder, lathe, ring, sphere, tube } from '../geometry'
import { HALF } from '../kit'
import type { Path } from '../path'
import { BACK, beyond5, buildArchives, chairParts, COLD, GOLDEN, MINT, type Set5 } from './build'
import { door } from './door'
import { ARCHIVE, ATRIUM, CORRIDOR, GATE, GATES, LEVEL, OFFICE, ROOM } from './layout'
import { simulation } from './record'

const Y = STREET, L = LEVEL, SOFT = 0x9fe8d0

/** Chapter 5 as it lives: a tower full of offices whose lights still notice whoever walks by, and an archive that remembers one task it was given. */
export class Chapter5 extends Chapter {
  constructor(stage: Stage, path: Path, air: Air, cue: OnCue) {
    super(stage, path, air, cue, (b) => b.s > 508 && (b.s < 645.6 || door.open > 0))
  }
  *work(): Steps {
    const { stage, path } = this
    const set = yield* buildArchives(stage.materials, path)
    this.group.add(set.group)
    this.windows(path)
    yield
    const panes = new Glazing(set.glass)
    this.group.add(panes.mesh)
    stage.unmirrored.push(panes.mesh)
    this.rooms(set.rooms)
    yield
    this.lights(set.lights)
    yield
    this.screens(set.screens, this.group)
    const close = this.zone(556, 612)
    close.add(set.close.group)
    this.screens(set.close.screens, close)
    this.updaters.push((b) => { close.visible &&= b.camera.aspect >= 1 })
    this.paper(set.papers, this.group); this.paper(set.close.papers, close)
    this.doors()
    yield
    this.barriers()
    yield
    this.cleaner()
    yield
    this.watchers()
    yield
    this.hollow()
    yield
    this.desks()
    yield
    this.archive()
    yield
    this.gate()
    yield
    this.posts(5)
    this.finish()
  }

  // ── Small helpers ──
  private into<T extends THREE.Object3D>(g: THREE.Object3D, o: T, s: number, y: number, d: number, ry = 0, rx = 0, rz = 0) { o.applyMatrix4(this.path.frame(s, y, d, ry, rx, rz)); g.add(o); return o }
  private made(build: (b: Batch) => void) { const b = new Batch(this.stage.materials.all); build(b); return b.build() }
  /** The same, for things that move by themselves. */
  private loose(build: (b: Batch) => void) { const g = this.made(build); g.traverse((o) => { o.name = '' }); return g }
  private glowing(g: THREE.BufferGeometry) { const m = new THREE.MeshBasicMaterial(); return { mesh: new THREE.Mesh(g, m), color: m.color } }
  /** Part of the chapter that can only be seen from this stretch of the way. */
  private zone(from: number, to: number) { const g = new THREE.Group(); g.name = `zone ${from}`; this.group.add(g); this.updaters.push((b) => { g.visible = b.s > from && b.s < to }); return g }

  /** The city, one last time: from inside, through wet glass. */
  private windows(path: Path) {
    const far = this.zone(536, 639.2), more = new Houses(beyond5(path, skyline(path)))
    far.add(more.mesh)
    // One last advertisement, right across the street from the desks.
    this.into(far, hoarding(8.6, 5.0, 0, 3).mesh, 584.4, L + 2.6, -24.4)
  }
  private rooms(list: ConstructorParameters<typeof Panes>[0]) {
    const zone = this.zone(530, 592), panes = new Panes(list), own = Float32Array.from(panes.level), bad = list.map((_, i) => (i % 5 === 2 ? new Flicker(700 + i, 0.30) : null))
    zone.add(panes.mesh)
    this.updaters.push((b) => { if (!zone.visible) return; bad.forEach((f, i) => { if (f) panes.level[i] = own[i]! * f.update(b.time, b.dt) }); panes.update() })
  }

  /**
   * The lights are on a sensor. Whoever comes near switches them on, one after the other, and a few seconds later they forget again.
   * On the ground floor some never go out.
   */
  private lights(list: Set5['lights']) {
    const all = new Troffers(list), lamps = list.map((l) => (l.lamp ? this.lamp(l.s, l.y - 0.35, l.d + 0.4, COLD, l.room === 'lobby' ? 44 : 30, l.room === 'lobby' ? 10.5 : 8.6, 0, 0) : null))
    const state = list.map((l, i) => ({ wait: 0, on: 0, age: 9, f: new Flicker(300 + i * 3, l.bad), idle: l.room === 'lobby' ? 0.30 + 0.12 * (i % 3) : 0.035, dead: (l.room === 'office' && !l.lamp && i % 7 === 3) || (l.room === 'lobby' && !l.lamp && i % 5 === 1) }))
    const shine = list.map((l, i) => ({ l, i })).filter(({ l }) => !l.lamp && l.d > -9), pools = new Pools(shine.flatMap(({ l }) => { const lobby = l.room === 'lobby', floor = lobby ? Y : L, w = lobby ? 3.6 : 4.6, h = lobby ? 8.4 : 4.4; return [{ m: this.path.frame(l.s, l.y - (lobby ? 0.02 : 0.012), l.d, 0, HALF), w, h, kind: 0, hue: COLD }, { m: this.path.frame(l.s, floor + 0.022, l.d, 0, -HALF), w: w * 1.3, h: h * 1.2, kind: 1, hue: COLD }] }))
    pools.mesh.renderOrder = 3; this.group.add(all.mesh, pools.mesh)
    this.updaters.push((b) => {
      list.forEach((l, i) => {
        const k = state[i]!, height = Math.abs(b.y + 2 - l.y) < 4, near = height && Math.abs(l.s - b.s) < (l.room === 'lobby' ? 5.5 : 4.4) - Math.abs(l.d - 1.2) * 0.13
        if (near) { if (k.wait <= 0 && !k.dead) { k.age = 0; if (l.lamp) this.cue('tube', this.at(l.s, l.y, l.d), 0.7) } k.wait = 5 + (i % 4) * 0.8 } else k.wait -= b.dt
        k.age += b.dt
        // It takes a tube a moment: a first glow, a breath, then light.
        const start = k.age < 0.16 ? 0.32 : k.age < 0.34 ? 0.20 : 1, goal = k.dead ? 0 : k.wait > 0 ? start : k.idle
        k.on = damp(k.on, goal, k.wait > 0 ? 16 : 2.2, b.dt); const v = k.on * k.f.update(b.time, b.dt)
        all.level[i] = l.d > 14 && l.room !== 'lobby' ? v * 0.42 : v; lamps[i]?.set(v) // right above the lens they would only be a blur
      })
      shine.forEach(({ i }, n) => { pools.level[n * 2] = pools.level[n * 2 + 1] = all.level[i]! })
      all.update(); pools.update()
    })
  }
  /** Screens wake as well: some with what they showed last, some with nothing but noise. */
  private screens(list: Set5['screens'], parent: THREE.Object3D) {
    const all = new Monitors(list), r = rng(91), own = list.map((l, i) => ({ idle: l.level ?? (l.near ? (r.chance(0.16) ? 0.55 : 0) : r.chance(0.7) ? r.range(0.4, 0.95) : 0), wakes: l.near ? !r.chance(0.18) : false, reach: r.range(2.4, 6.0), delay: r() * 0.5, on: 0, seen: 0, f: new Flicker(i * 5 + 2, (l.kind ?? 0) > 9 ? 0.45 : r.chance(0.2) ? 0.35 : 0.03) }))
    parent.add(all.mesh)
    // The nearest rows shine on the desks they stand on.
    const spill = list.map((l) => (l.near && l.d > -6 && l.w < 1 && l.w > 0.4 ? this.glows.add(this.at(l.s, l.y - 0.06, l.d + 0.10), 1.15, MINT, 0) : -1))
    this.updaters.push((b) => {
      list.forEach((l, i) => {
        const k = own[i]!, near = l.near && Math.abs(b.y - l.y) < 4.2 && Math.abs(b.s - l.s) < k.reach; k.seen = near ? Math.min(1, k.seen + b.dt) : Math.max(0, k.seen - b.dt * 0.22)
        const goal = Math.max(k.idle, k.wakes && k.seen > k.delay ? 1 : 0); if (goal > 0.9 && k.on < 0.05 && l.d > -5 && near) this.cue('screen', this.at(l.s, l.y, l.d), 0.22)
        k.on = damp(k.on, goal, goal > k.on ? 5 : 1.4, b.dt); const v = k.on < 0.01 ? 0 : k.on * k.f.update(b.time, b.dt); all.level[i] = v; if (spill[i]! >= 0) this.glows.level[spill[i]!] = v * 0.085
      })
      all.update()
    })
  }
  private paper(list: Set5['papers'], parent: THREE.Object3D) {
    const all = new Papers(list); parent.add(all.mesh); this.stage.unmirrored.push(all.mesh)
    this.updaters.push((b) => { all.speed.value = damp(all.speed.value, b.grounded ? clamp(Math.abs(b.vs) / 4.5) : 0, 5, b.dt); all.lit(this.stage.lamps, b.body) })
  }

  // ── Ground floor ──
  /** The doors are the only ones in the city that still open for everyone. */
  private doors() {
    const zone = this.zone(508, 566), leaves = [-1, 1].map((e) => { const g = new THREE.Group(); g.add(this.loose((b) => { const one = (y: number, d: number) => new THREE.Matrix4().setPosition(0, y, d); for (const z of [-0.62, 0.62]) b.add('metal', box(0.07, 3.68, 0.07, 0.01), one(1.86, z), { s: 0 }); for (const y of [0.09, 3.66]) b.add('metal', box(0.07, 0.12, 1.3, 0.01), one(y, 0), { s: 0 }); b.add('metal', cylinder(0.022, 1.3, 10, 0), one(1.45, -e * 0.48), { s: 0 }) }), new THREE.Mesh(new THREE.PlaneGeometry(1.2, 3.5).rotateY(HALF).translate(0, 1.86, 0), glass(0xbfe4dc))); g.children[1]!.renderOrder = 7; zone.add(g); return { g, e } })
    let open = 0, was = false
    const base = this.path.frame(DOORS + 0.52, Y, 0), m = new THREE.Matrix4()
    for (const l of leaves) l.g.matrixAutoUpdate = false
    this.updaters.push((b) => {
      const want = b.s > DOORS - 7 && b.s < DOORS + 7
      if (want !== was) { was = want; if (Math.abs(b.s - DOORS) < 9) this.cue('glide', this.at(DOORS, Y + 1.6, 0), 1) }
      open = damp(open, want ? 1 : 0, 2.6, b.dt)
      for (const l of leaves) l.g.matrix.copy(base).multiply(m.makeTranslation(0, 0, l.e * (0.66 + 1.34 * open)))
    })
  }
  /** Three pairs of wings that used to ask for a card. One still opens, one is broken, one keeps trying. */
  private barriers() {
    const zone = this.zone(530, 572), wing = (long: number) => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(long, 0.72).rotateY(HALF).translate(0, 0.52, -long / 2), glass(0xcff0e4)); m.renderOrder = 7; g.add(m, this.loose((b) => { b.add('metal', box(0.02, 0.03, long, 0.004), new THREE.Matrix4().setPosition(0, 0.89, -long / 2), { s: 0 }); b.add('metal', box(0.05, 0.80, 0.05, 0.008), new THREE.Matrix4().setPosition(0, 0.52, 0), { s: 0 }) })); zone.add(g); g.matrixAutoUpdate = false; return g }
    const gate = wing(0.72), tired = wing(0.68), stuck = wing(0.68), m = new THREE.Matrix4()
    const lampAt = this.at(GATES, Y + 1.0, -1.12), glow = this.glows.add(lampAt, 0.5, MINT, 0)
    let open = 0, was = false
    this.updaters.push((b) => {
      const want = Math.abs(b.s - GATES) < 3.4; if (want !== was) { was = want; if (Math.abs(b.y - Y) < 3) this.cue('wing', this.at(GATES, Y + 0.6, -0.8), want ? 1 : 0.7) }
      open = damp(open, want ? 1 : 0, 9, b.dt); this.glows.level[glow] = 0.12 + open * 0.5
      const place = (g: THREE.Group, d: number, turn: number) => g.matrix.copy(this.path.frame(GATES, Y, d)).multiply(m.makeRotationY(turn))
      // The wing hangs on the post behind the way and reaches across it; it folds back along the post.
      place(gate, -0.98, Math.PI + open * 1.5); const try_ = Math.max(0, Math.sin(b.time * 1.7)) ** 6; place(tired, -2.6, Math.PI + 0.35 + 0.5 * try_ + 0.03 * wander(b.time * 9, 3) * try_); place(stuck, -4.2, Math.PI + 1.05)
    })
  }
  /** Somebody has to keep the floor clean. */
  private cleaner() {
    const zone = this.zone(530, 572), g = new THREE.Group(), eye = this.glowing(new THREE.TorusGeometry(0.115, 0.010, 6, 32).rotateX(HALF)); eye.mesh.position.y = 0.092
    g.add(this.loose((b) => { b.add('enamel', cylinder(0.19, 0.065, 32, 0.018), new THREE.Matrix4().setPosition(0, 0.055, 0), { s: 0, tint: 0xe4e8e2 }); b.add('dark', cylinder(0.075, 0.02, 24, 0.006), new THREE.Matrix4().setPosition(0, 0.095, 0), { s: 0 }); b.add('rubber', cylinder(0.175, 0.04, 28, 0.006), new THREE.Matrix4().setPosition(0, 0.024, 0), { s: 0 }) }), eye.mesh)
    const brush = this.loose((b) => { for (let i = 0; i < 9; i++) b.add('dark', box(0.10, 0.006, 0.008, 0), new THREE.Matrix4().makeRotationY((i / 9) * TAU).multiply(new THREE.Matrix4().setPosition(0.05, 0, 0)), { s: 0, tint: 0xd8dcd6 }) }); brush.position.set(0.13, 0.016, 0.13); g.add(brush); zone.add(g)
    let s = 549.4, d = -2.6, way = 0.6, wait = 0, startled = 0; const spot = this.glows.add(new THREE.Vector3(), 0.34, SOFT, 0)
    void spot
    this.updaters.push((b) => {
      if (!zone.visible) return
      const near = Math.hypot(s - b.s, d) < 2.3 && Math.abs(b.y - Y) < 2
      if (near) startled = Math.min(1.6, startled + b.dt * 3); else startled = Math.max(0, startled - b.dt)
      if (startled > 0.4) { const to = Math.atan2(-(0 - d), b.s - s); way += Math.atan2(Math.sin(to - way), Math.cos(to - way)) * Math.min(1, b.dt * 5) } // it stops, and looks up at whoever that is
      else if (wait > 0) { wait -= b.dt; way += b.dt * 1.9 } else { const ns = s + Math.cos(way) * b.dt * 0.42, nd = d - Math.sin(way) * b.dt * 0.42; if (ns < 548.2 || ns > 552.4 || nd > -1.35 || nd < -4.0) wait = 0.7 + (Math.abs(Math.sin(b.time * 7)) * 0.9); else { s = ns; d = nd; way += wander(b.time * 0.4, 8) * b.dt * 0.5 } }
      g.position.copy(this.at(s, Y, d)); g.rotation.y = way + this.path.angle(s); brush.rotation.y += b.dt * (startled > 0.4 ? 1 : 11)
      const k = startled > 0.4 ? 1.6 : 0.8 + 0.3 * Math.sin(b.time * 2.4); eye.color.setRGB(startled > 0.4 ? 2.6 * k : 0.5 * k, 1.5 * k, startled > 0.4 ? 0.5 * k : 1.3 * k)
    })
  }
  /** Cameras. Their lights are red, and they turn. */
  private watchers() {
    const list = [[545.15, Y + 4.55, -9.7], [581.6, L + 3.05, -5.9], [595.4, L + 3.05, -2.7], [624.6, L + 3.1, -4.9]] as const
    list.forEach(([s, y, d], i) => {
      const head = new THREE.Group(), zone = this.zone(s - 26, s + 26), at = this.at(s, y, d), led = this.glows.add(at.clone().add(new THREE.Vector3(0, 0.03, 0.12)), 0.42, 0xff3a20, 0); head.position.copy(at); head.rotation.order = 'YXZ'
      head.add(this.loose((b) => { b.add('enamel', box(0.12, 0.12, 0.30, 0.02), new THREE.Matrix4(), { s: 0, tint: 0xd8dcd6 }); b.add('dark', cylinder(0.045, 0.05, 18, 0.008), new THREE.Matrix4().makeRotationX(HALF).setPosition(0, 0, 0.165), { s: 0, tint: 0x30363a }) })); zone.add(head); zone.add(this.loose((b) => { b.add('metal', box(0.05, 0.26, 0.05, 0.008), this.path.frame(s, y + 0.18, d), { s }); b.add('metal', box(0.14, 0.03, 0.14, 0.006), this.path.frame(s, y + 0.31, d), { s }) }))
      let turn = 0, nod = 0
      this.updaters.push((b) => {
        const v = b.body.clone().setY(b.y + 0.7).sub(at), seen = v.length() < 13, to = seen ? Math.atan2(v.x, v.z) : this.path.angle(s) + Math.sin(b.time * 0.35 + i * 2) * 0.8, down = seen ? Math.atan2(-v.y, Math.hypot(v.x, v.z)) : 0.35
        turn += Math.atan2(Math.sin(to - turn), Math.cos(to - turn)) * (1 - Math.exp(-b.dt * 2.6)); nod = damp(nod, down, 2.6, b.dt); head.rotation.set(nod, turn, 0); this.glows.level[led] = zone.visible ? (seen ? 0.9 : 0.30 + 0.25 * Math.sin(b.time * 2 + i)) : 0
      })
    })
  }

  // ── The hollow ──
  /** A chart that nobody has switched off, a lift that nobody has called, and light from very high above. */
  private hollow() {
    const zone = this.zone(530, 592), C = { s: 562.2, y: Y + 5.6, d: -10.6, r: 4.1, h: 9.4 }, chart = new Chart(C.r, C.h)
    this.into(zone, chart.group, C.s, C.y, C.d)
    zone.add(this.made((b) => {
      const o = { s: C.s }, f = (x: number, y: number, z: number, rx = 0) => this.path.frame(C.s + x, C.y + y, C.d + z, 0, rx)
      b.add('dark', ring(C.r * 1.16, 0.50, 0.24, 72), f(0, -0.30, 0), o); b.add('metal', ring(C.r * 1.16, 0.20, 0.10, 72), f(0, -0.15, 0), o); b.add('dark', ring(C.r * 0.62, 0.16, 0.14, 48), f(0, -0.32, 0), o)
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3, x = Math.cos(a), z = Math.sin(a); b.add('dark', box(C.r * 0.56, 0.12, 0.14, 0.01), this.path.frame(C.s + x * C.r * 0.88, C.y - 0.32, C.d + z * C.r * 0.88, -a), o); if (i % 2 === 0) b.add('metal', tube([this.at(C.s + x * C.r * 1.16, C.y - 0.2, C.d + z * C.r * 1.16), this.at(C.s + x * C.r * 1.2, Y + 26.4, C.d + z * C.r * 1.2)], 0.022, 6, 2), null, o) }
    }))
    const shine = [this.lamp(C.s, C.y + 2.2, C.d + 4.6, SOFT, 58, 15, 0, 0), this.lamp(C.s - 1.4, C.y - 1.6, C.d + 5.0, SOFT, 30, 12, 0, 0)], f = new Flicker(51, 0.22)
    this.updaters.push((b) => { if (!zone.visible) return; const k = f.update(b.time, b.dt); chart.power.value = 0.35 + 0.55 * k; chart.update(b.dt); for (const l of shine) l.set(0.35 + 0.65 * k) })

    // Light from the roof: a tired, grey night sky.
    for (const [s, d, w, k] of [[557.2, -5.5, 1.7, 0.20], [564.4, -7.5, 2.3, 0.26], [568.2, -13, 1.6, 0.18]] as const) this.into(zone, beam(33, w * 0.7, w * 1.6, 0xa8ccd4, k), s, Y + 26, d, 0, 0.06, 0.05)

    // The lift goes up and down by itself.
    const V = { s: 556.0, d: -17.0 }, cabin = new THREE.Group(), lit = this.glowing(new THREE.PlaneGeometry(1.4, 1.4).rotateX(HALF))
    zone.add(this.made((b) => { const o = { s: V.s }; for (const x of [-0.95, 0.95]) for (const z of [-0.95, 0.95]) b.add('metal', box(0.10, 41, 0.10, 0.01), this.path.frame(V.s + x, Y + 6.4, V.d + z), o); for (let y = -12; y < 27; y += 2.5) for (const z of [-0.95, 0.95]) b.add('metal', box(1.9, 0.07, 0.07, 0.006), this.path.frame(V.s, Y + y, V.d + z), o) }))
    cabin.add(this.loose((b) => { const at = (x: number, y: number, z: number) => new THREE.Matrix4().setPosition(x, y, z); b.add('metal', box(1.74, 0.14, 1.74, 0.02), at(0, 0.0, 0), { s: 0 }); b.add('metal', box(1.74, 0.20, 1.74, 0.02), at(0, 2.5, 0), { s: 0 }); for (const x of [-0.82, 0.82]) for (const z of [-0.82, 0.82]) b.add('metal', box(0.07, 2.4, 0.07, 0.008), at(x, 1.25, z), { s: 0 }); b.add('metal', box(1.6, 0.9, 0.04, 0.01), at(0, 0.55, -0.80), { s: 0, tint: 0x9aa4a2 }) }))
    lit.mesh.position.y = 2.38; cabin.add(lit.mesh); const box_ = new THREE.Mesh(new THREE.BoxGeometry(1.66, 2.3, 1.66), glass(0xcfeee4)); box_.position.y = 1.25; box_.renderOrder = 7; cabin.add(box_); cabin.matrixAutoUpdate = false; zone.add(cabin)
    const ropes = this.loose((b) => { for (const x of [-0.2, 0.2]) b.add('dark', cylinder(0.018, 1, 6, 0), new THREE.Matrix4().setPosition(x, 0.5, 0), { s: 0 }) }); ropes.matrixAutoUpdate = false; zone.add(ropes)
    const stops = [1, 3, 0, 2, 4, -1], glare = this.lamp(V.s, Y, V.d + 1.7, COLD, 30, 9, 0, 0); let leg = 0, t = 0
    this.updaters.push((b) => {
      if (!zone.visible) return
      const from = Y + stops[leg]! * 5 + 0.1, to = Y + stops[(leg + 1) % stops.length]! * 5 + 0.1, long = Math.abs(to - from) / 1.5 + 1.2; t += b.dt; const y = lerp(from, to, smooth(0, long, t)); if (t > long + 3.6) { t = 0; leg = (leg + 1) % stops.length }
      cabin.matrix.copy(this.path.frame(V.s, y, V.d)); ropes.matrix.copy(this.path.frame(V.s, y + 2.6, V.d)).scale(new THREE.Vector3(1, Math.max(0.1, Y + 26.5 - y - 2.6), 1)); lit.color.setRGB(2.2, 2.6, 2.4); glare.light.position.copy(this.at(V.s, y + 1.6, V.d + 1.9))
    })
    // Loose current where the bridge tore off.
    let spark = 2; const torn = [this.at(ATRIUM.from + 0.4, Y - 0.5, -1.7), this.at(ATRIUM.to - 0.5, L - 0.5, 1.6), this.at(ROOM.from + 0.3, ROOM.y - 0.1, -1.75)]
    this.updaters.push((b) => { if (zone.visible && b.s > 545 && b.s < 576 && (spark -= b.dt) < 0) { spark = 2.4 + Math.random() * 4; const p = torn[Math.floor(Math.random() * 3)]!; this.air.motes.burst(p, 16, Y - 9, 0xffd0a0); this.cue('spark', p, 0.5) } })
  }

  // ── One floor up ──
  /** Chairs that are not quite still, a printer that has not given up, and a last bubble in the water. */
  private desks() {
    const zone = this.zone(552, 616), chairs = [[576.4, -1.72, 0.4], [580.9, -1.85, 2.2], [587.0, -1.70, -0.8], [593.4, -1.80, 1.4]] as const
    for (const [s, d, ry] of chairs) {
      const g = new THREE.Group(); g.add(this.loose((b) => chairParts((m, geo, x, y, z, tint, rx = 0) => b.add(m, geo, new THREE.Matrix4().makeRotationX(rx).setPosition(x, y, z), { s: 0, tint })))); g.position.copy(this.at(s, L, d)); zone.add(g)
      let turn = ry + this.path.angle(s), speed = 0
      this.updaters.push((b) => { if (Math.abs(b.s - s) < 1.0 && Math.abs(b.y - L) < 1.6) speed += b.vs * b.dt * (b.flying ? 3.2 : 1.9); speed *= Math.exp(-b.dt * 0.75); turn += speed * b.dt; g.rotation.y = turn })
    }
    // Every few seconds it finds one more page to print, and lets it fall.
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.297).rotateX(-HALF), new THREE.MeshStandardMaterial({ color: 0xd4d6cc, side: THREE.DoubleSide, roughness: 0.9 })), P = { s: 591.6, y: L + 0.98, d: -3.4 }; zone.add(sheet); let run = 0
    this.updaters.push((b) => { if (!zone.visible || b.s < 566) return; const was = run; run = (run + b.dt) % 7.5; if (was > run && Math.abs(b.s - P.s) < 12) this.cue('printer', this.at(P.s, P.y, P.d), 0.8); const out = smooth(0.4, 2.6, run), fall = smooth(2.7, 3.9, run); sheet.visible = run > 0.4 && run < 5.6; sheet.position.copy(this.at(P.s - 0.42 - out * 0.20 - fall * 0.62, P.y - 0.02 - out * 0.05 - fall * 0.90, P.d + fall * 0.35)); sheet.rotation.set(0.5 * Math.sin(fall * 5), HALF + this.path.angle(P.s) + fall * 1.4, 0.35 * out + 0.9 * Math.sin(fall * 3.1)) })
    // The cooler.
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.36, 28, 1, true), glass(0x9fd8f0)), water = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.128, 0.20, 28), new THREE.MeshStandardMaterial({ color: 0x1c3a44, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.72 })); bottle.renderOrder = 7; this.into(zone, bottle, 582.0, L + 1.18, -5.4); this.into(zone, water, 582.0, L + 1.10, -5.4)
    const bubble = this.glowing(new THREE.SphereGeometry(0.022, 10, 8)); bubble.color.setRGB(0.25, 0.42, 0.46); zone.add(bubble.mesh); let rise = 0; this.updaters.push((b) => { const was = rise; rise = (rise + b.dt) % 6.5; if (was > rise && Math.abs(b.s - 582) < 5) this.cue('drip', this.at(582, L + 1.1, -5.4), 0.6); bubble.mesh.visible = rise < 0.7; bubble.mesh.position.copy(this.at(582.02, L + 1.0 + rise * 0.28, -5.32)) })
    void OFFICE
  }

  // ── Deloitte Australia, Data Analytics Job Simulation: a virtual one, and not employment ──
  /**
   * Three records, three installations. A turning file that is read card by card; a machine made of light that reports to a dashboard;
   * a table whose cells are sorted into classes. None of them shows a figure, because none is known.
   */
  private archive() {
    const A = ARCHIVE, zone = this.zone(585, 999), mid = A.desk, M = simulation, one = (x: number, y: number, z: number, o: { rx?: number; ry?: number; rz?: number } = {}) => this.path.frame(mid + x, L + y, z, o.ry, o.rx, o.rz), iron = { s: mid }, r = rng(3107)
    const F = { x: -7.5, y: 0.66, d: -5.4 }, E = { x: 0, y: 1.78, d: -4.9 }, T = { x: 7.4, y: 0.86, d: -5.2, tilt: 0.30 }

    // ── The file ──
    const file = new Carousel(88, 0.34, 1.62, 0.96); this.into(zone, file.mesh, mid + F.x, L + F.y, F.d)
    const blade = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.72).translate(0.875, 0.86, 0), flat(/* glsl */ `uniform float uPower; void main() { float x = vUv.x, y = vUv.y, core = smoothstep(0.02, 0.0, abs(y - (0.98 - 0.10 * x))) * 0.0, sheet = smoothstep(0.0, 0.10, x) * smoothstep(1.0, 0.72, x) * smoothstep(0.0, 0.15, y); float dust = texture2D(uNoise, vPlace.xy * 0.6 + uTime * 0.02).r; gl_FragColor = vec4(vec3(0.40, 1.15, 0.92) * (sheet * (0.10 + 0.20 * dust) + core) * uPower * (1.0 - fogAt(vPlace).a), 1.0); }`, { uPower: { value: 0 } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); blade.renderOrder = 6
    this.into(zone, blade, mid + F.x, L + F.y, F.d, 0.75 - HALF); const bladePower = (blade.material as THREE.ShaderMaterial).uniforms.uPower!
    // ── The machine and its dashboard ──
    const ENGINE = 0.62 // turned a little, so that one sees into it
    const wheel: THREE.BufferGeometry[] = [], turned = (g: THREE.BufferGeometry, x: number, a = 0) => { const v = g.clone(); v.applyMatrix4(new THREE.Matrix4().makeRotationX(a).multiply(new THREE.Matrix4().makeRotationZ(HALF))).translate(x, 0, 0); return v }
    wheel.push(turned(new THREE.CylinderGeometry(0.085, 0.085, 2.3, 18), 0), turned(new THREE.CylinderGeometry(0.02, 0.24, 0.36, 24), -1.0)); for (const [x, q] of [[-0.62, 0.62], [-0.28, 0.56], [0.04, 0.50], [0.34, 0.42], [0.62, 0.52]] as const) { wheel.push(turned(new THREE.CylinderGeometry(q * 0.42, q * 0.42, 0.11, 28), x)); for (let i = 0; i < 16; i++) { const b = new THREE.BoxGeometry(0.10, q * 0.60, 0.018).toNonIndexed(); b.applyMatrix4(new THREE.Matrix4().makeRotationY(0.6)); b.translate(0, q * 0.70, 0); b.applyMatrix4(new THREE.Matrix4().makeRotationX((i / 16) * TAU)); b.translate(x, 0, 0); wheel.push(b) } }
    const merged = (list: THREE.BufferGeometry[]) => { const flatOnes = list.map((g) => (g.index ? g.toNonIndexed() : g)), n = flatOnes.reduce((t, g) => t + g.getAttribute('position').count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0; for (const g of flatOnes) { pos.set(g.getAttribute('position').array as Float32Array, o * 3); nor.set(g.getAttribute('normal').array as Float32Array, o * 3); o += g.getAttribute('position').count } return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('normal', new THREE.BufferAttribute(nor, 3)) }
    const rotor = projection([merged(wheel)], SOFT), shell = projection([merged([-0.80, -0.44, -0.10, 0.20, 0.48, 0.80].map((x) => { const g = new THREE.TorusGeometry(0.70, 0.022, 8, 56); g.rotateY(HALF); g.translate(x, 0, 0); return g }))], 0xffb870), engine = new THREE.Group(); engine.add(rotor.group, shell.group); this.into(zone, engine, mid + E.x, L + E.y, E.d, ENGINE)
    const cone = beam(1.0, 0.95, 0.42, SOFT, 0.0); this.into(zone, cone, mid, L + 1.95, E.d); const conePower = (cone.material as THREE.ShaderMaterial).uniforms.uPower!
    const pages = [dash(3.4, 1.95, 0, 1, 9), dash(1.9, 1.50, 1, 2), dash(1.9, 1.50, 3, 3), dash(1.15, 1.10, 4, 4), dash(1.15, 1.10, 2, 5)]
    ;([[0, 3.62, -6.90, 0], [-2.74, 3.55, -6.46, 0.46], [2.74, 3.55, -6.46, -0.46], [-2.74, 2.06, -6.42, 0.46], [2.74, 2.06, -6.42, -0.46]] as const).forEach(([x, y, z, ry], i) => this.into(zone, pages[i]!.mesh, mid + x, L + y, z, ry))
    const P = (x: number, y: number, z: number) => this.at(mid + x, L + y, z), wires = new Lines([[-0.80, -2.74, 2.85], [-0.44, -1.2, 2.75], [0.20, 0.4, 2.72], [0.48, 1.3, 2.75], [0.80, 2.74, 2.85]].map(([a, x, y], i) => ({ points: [P(a! * Math.cos(ENGINE), E.y + 0.72, E.d - a! * Math.sin(ENGINE)), P(a! * 1.2, E.y + 1.05, E.d - 0.35 - a! * 0.4), P(x! * 0.7, y! - 0.1, -6.0), P(x!, y!, Math.abs(x!) > 2 ? -6.42 : -6.85)], r: 0.012, speed: 1.3 + i * 0.12, every: 1.1, tint: i === 3 ? 0xffb450 : SOFT, soft: 1.4 })), 0.1, 6)
    zone.add(wires.mesh); wires.power.value = 0
    // ── The sorted table ──
    const table = new Relief(23, 13, 0.166, 0.80); this.into(zone, table.mesh, mid + T.x, L + T.y, T.d, 0, T.tilt); const line = this.glowing(new THREE.BoxGeometry(0.022, 0.022, 2.35)); const lineAt = new THREE.Group(); lineAt.add(line.mesh); this.into(zone, lineAt, mid + T.x, L + T.y, T.d, 0, T.tilt)

    // ── Words ──
    const tag = (text: string, w: number, h: number, x: number, y: number, z: number, accent: number, back = true) => { const d = display(w, h, title(text, w, h), { ink: 0xe4f4ec, accent, back: 0.9, seed: x + y }); this.into(zone, d.mesh, mid + x, L + y, z); if (back) zone.add(this.made((b) => { b.add('dark', box(w + 0.14, h + 0.14, 0.07, 0.015), one(x, y, z - 0.05), iron); for (const e of [-1, 1]) b.add('metal', cylinder(0.012, 7.2 - y, 6, 0), one(x + e * (w / 2 - 0.2), y + (7.2 - y) / 2, z - 0.05), iron) })); return d }
    const name = tag(M.title, 12.3, 0.78, 0, 6.28, -4.105, 0xdff6ec, false)
    // An upright screen is too narrow for that, so there the name stands in two lines.
    const lines = M.title.split(' – ').map((text, i) => tag(text, 6.2, 0.62, 0, 6.70 - i * 0.68, -4.02, 0xdff6ec, false)), board = this.made((b) => b.add('dark', box(6.5, 1.5, 0.10, 0.03), one(0, 6.36, -4.12), { ...iron, tint: 0x7a8482 })); zone.add(board)
    const kind = tag([M.kind, M.not].filter(Boolean).join(' – '), 7.3, 0.48, 0, 5.38, -4.08, 0xffb84e, false)
    const tags = [tag(M.records[0].name, 4.5, 0.34, F.x, 3.62, -4.9, 0xa8f0d8), tag(M.records[1].name, 4.5, 0.34, E.x, 4.84, -5.6, 0xa8f0d8), tag(M.records[2].name, 3.7, 0.34, T.x, 3.62, -4.9, 0xa8f0d8)]

    // ── Shelves on rails, and drawers that still open by themselves ──
    const shelf = (seed: number) => this.loose((b) => { const q = rng(seed), at = (x: number, y: number, z: number, rz = 0) => new THREE.Matrix4().makeRotationZ(rz).setPosition(x, y, z), o = { s: 0 }; for (const x of [-1.18, 1.18]) b.add('metal', box(0.05, 2.85, 0.56, 0.01), at(x, 1.50, 0), { ...o, tint: 0x9aa8a4 }); for (let i = 0; i < 6; i++) b.add('metal', box(2.36, 0.035, 0.54, 0.006), at(0, 0.10 + i * 0.56, 0), { ...o, tint: 0xb0bab6 }); b.add('dark', box(2.42, 0.10, 0.50, 0.01), at(0, 0.05, 0), o); for (let i = 0; i < 5; i++) for (let x = -1.10; x < 1.08;) { const box_ = q.chance(0.35), w = box_ ? 0.36 : 0.082; if (x + w > 1.14) break; if (q.chance(0.86)) b.add('enamel', box(w - 0.01, box_ ? 0.27 : 0.33, box_ ? 0.44 : 0.28, 0.008), at(x + w / 2, 0.125 + i * 0.56 + (box_ ? 0.135 : 0.165), 0.02, box_ ? 0 : q.chance(0.10) ? 0.12 : 0), { ...o, tint: box_ ? 0xa88862 : q.pick([0x4a6a66, 0x7a5444, 0x5a6478, 0xd8d4c8, 0x3c5450]) }); x += w }
      b.add('metal', ring(0.20, 0.035, 0.03, 28), new THREE.Matrix4().makeRotationZ(HALF).setPosition(1.24, 1.15, 0), o); for (let i = 0; i < 3; i++) b.add('metal', box(0.02, 0.36, 0.03, 0.004), new THREE.Matrix4().makeRotationX((i / 3) * Math.PI).setPosition(1.24, 1.15, 0), o) })
    const shelves = ([[-8.8, -10.95, -3.0], [-6.2, -10.95, -3.7], [8.8, 11.0, -3.0], [6.2, 11.0, -3.7]] as const).map(([from, to, d], i) => { const g = shelf(60 + i); g.matrixAutoUpdate = false; zone.add(g); return { g, from, to, d } })
    const cell = (b: number, c: number, j: number) => { const wide = (A.to - A.from) / 8; return { s: A.from + b * wide + 0.18 + (c + 0.5) * ((wide - 0.36) / 5), y: L + 0.42 + (j + 0.5) * 0.36 } }, drawers = Array.from({ length: 44 }, () => ({ ...cell(Math.floor(r() * 8), Math.floor(r() * 5), Math.floor(r() * 16)), at: r(), long: r.range(0.35, 0.62), seed: r() * 9 }))
    const front = box(0.525, 0.33, 0.72, 0.012).translate(0, 0, -0.36), count = front.getAttribute('position').count; front.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(0.62), 3)); const moving = new THREE.InstancedMesh(front, this.stage.materials.all.metal, drawers.length); moving.frustumCulled = false; moving.castShadow = true; zone.add(moving)
    const sheets = new Sheets(Array.from({ length: 170 }, (_, i) => { const k = drawers[i % drawers.length]!, to = i % 3; return { from: this.at(k.s, k.y + 0.1, BACK.archive + 0.5), delay: 0.05 + (i / 170) * 0.9 + k.at * 0.1, to: to === 0 ? this.at(mid + F.x + r.range(-1.2, 1.2), L + 1.2, F.d + r.range(-1, 1)) : to === 1 ? this.at(mid + r.range(-0.8, 0.8), L + E.y, E.d) : this.at(mid + T.x + r.range(-1.7, 1.7), L + 1.1, T.d + r.range(-0.9, 0.9)) } })); zone.add(sheets.mesh); this.stage.unmirrored.push(sheets.mesh)

    // ── Light ──
    const strips = Array.from({ length: 9 }, (_, i) => { const s = A.from + i * ((A.to - A.from) / 8), g = this.glowing(new THREE.BoxGeometry(0.05, 6.5, 0.02)); this.into(zone, g.mesh, s, L + 3.5, BACK.archive + 0.50); return { g, s, f: new Flicker(810 + i, i === 2 || i === 7 ? 0.4 : 0.04) } })
    const place = [this.lamp(mid + F.x, L + 2.9, F.d + 1.9, SOFT, 40, 10, 0, 0), this.lamp(mid, L + 2.6, E.d + 1.6, SOFT, 42, 10.5, 0, 0), this.lamp(mid + T.x, L + 2.9, T.d + 1.9, SOFT, 40, 10, 0, 0)], own = this.lamp(mid, L + 1.45, -1.9, 0xffb060, 9, 5, 0.9, 1.1), sign = this.lamp(mid, L + 5.4, -2.4, 0xffd8a0, 30, 11, 0, 0), wall = [-8.5, 8.5].map((x) => this.lamp(mid + x, L + 4.6, BACK.archive + 2.4, COLD, 46, 12, 0, 0)), warmth = this.lamp(mid, L + 4.8, BACK.archive + 2.2, COLD, 40, 11, 0, 0)
    const socket = this.glowing(sphere(0.095, 20, 14)); this.into(zone, socket.mesh, mid, L + 1.13, -2.33); zone.add(this.made((b) => b.add('steel', lathe([[0.10, 0], [0.13, 0.02], [0.10, 0.05]], 24), one(0, 1.06, -2.34, { rx: 0.18 }), iron)))

    let on = 0, wanted = 0, age = 0, open = -1, sweep = 0, said = false
    const m = new THREE.Matrix4(), hold = new THREE.Vector3()
    this.updaters.push((b) => {
      if (!zone.visible) return
      const here = smooth(A.from - 6, A.from + 3, b.s) * smooth(A.to + 14, A.to + 4, b.s); on = damp(on, wanted, 1.5, b.dt); if (wanted) age += b.dt; if (open >= 0) open += b.dt
      const which = Math.floor(Math.max(0, age - 4) / 8) % 3, reads = (i: number) => (age > 4 && which === i ? 1 : 0)
      this.caption = b.s > CORRIDOR.from || Math.abs(b.s - mid) > 9.5 || on < 0.6 ? null : M.records[which as 0].says || null
      // The words come up as one drives in; the second line at once, so that nobody takes this for a job.
      const near = b.s > A.from - 4; if (near && !said) { said = true; this.cue('screen', this.at(mid, L + 5, -4), 0.9) }
      if (near) { kind.power.value = Math.min(1, kind.power.value + b.dt / 0.9); if (kind.power.value > 0.4) name.power.value = Math.min(1, name.power.value + b.dt / 1.3) } const tall = b.camera.aspect < 1; name.mesh.visible = !tall; board.visible = tall; for (const l of lines) { l.mesh.visible = tall; l.power.value = name.power.value; l.level.value = 0.55 + 0.45 * on } name.level.value = 0.55 + 0.45 * on; kind.level.value = 0.85 + 0.15 * on; sign.set((0.30 + 0.25 * on) * name.power.value)
      tags.forEach((t, i) => { if (age > 1.6 + i * 0.7) t.power.value = Math.min(1, t.power.value + b.dt / 0.8); t.level.value = damp(t.level.value, 0.5 + 0.5 * reads(i), 3, b.dt) })
      // The file.
      file.power.value = Math.max(0.10 * here, on * smooth(1.0, 2.4, age)); file.update(b.dt, lerp(0.006, 0.055, on), () => { if (on > 0.5 && here > 0.5) this.cue('scan', this.at(mid + F.x, L + 1.6, F.d), 0.35) }); bladePower.value = on * smooth(1.4, 2.6, age)
      // The machine: a rotor that comes up to speed.
      shell.power.value = Math.max(0.16 * here * (0.6 + 0.4 * wander(b.time * 3, 4)), on * smooth(1.6, 3.2, age)); rotor.power.value = shell.power.value * 1.7; rotor.group.rotation.x += b.dt * lerp(0.2, 5.0, on * smooth(2, 7, age)); shell.group.rotation.x -= b.dt * 0.12; conePower.value = 0.30 * shell.power.value; wires.power.value = on * smooth(2.4, 3.6, age)
      pages.forEach((p, i) => { const w = smooth(1.9 + i * 0.45, 2.9 + i * 0.45, age); p.power.value = Math.max(i === 0 ? 0.22 * here : 0, w) })
      // The table: a line passes, and what it leaves behind is in order.
      table.power.value = Math.max(0.12 * here, on * smooth(1.8, 3.4, age)); if (age > 4) { const was = sweep; sweep = (sweep + b.dt / 11) % 1; if (was > sweep && here > 0.5) this.cue('grains', this.at(mid + T.x, L + 1.4, T.d), 0.35) } const k = smooth(0, 0.42, sweep); table.sweep.value = k; line.mesh.position.set((k * 1.25 - 0.5) * 23 * 0.166, 0.86, 0); line.mesh.visible = age > 4 && k > 0.001 && k < 0.80; line.color.setRGB(1.2, 3.0, 2.5); table.power.value *= 1 - 0.75 * smooth(0.90, 0.985, sweep) * (age > 4 ? 1 : 0) - (age > 4 ? 0.75 * smooth(0.06, 0, sweep) : 0)
      place.forEach((l, i) => l.set(on * smooth(1.2 + i * 0.5, 2.6 + i * 0.5, age) * (0.45 + 0.55 * reads(i))))
      // Shelves roll aside; drawers let go of what they hold.
      const roll = smooth(0.2, 3.4, age); shelves.forEach((v, i) => v.g.matrix.copy(this.path.frame(mid + lerp(v.from, v.to, smooth(0.08 * i, 0.76 + 0.08 * i, roll)), L + 0.01, v.d)))
      sheets.way.value = wanted ? clamp((age - 0.7) / 3.6, 0, 1.6) : 0; drawers.forEach((d, i) => { const first = smooth(0.4 + d.at * 1.6, 1.0 + d.at * 1.6, age) * smooth(4.6 + d.at * 2, 3.6 + d.at * 2, age), later = age > 6 ? Math.max(0, Math.sin(b.time * 0.22 + d.seed * 5)) ** 14 * 0.8 : 0; moving.setMatrixAt(i, m.copy(this.path.frame(d.s, d.y, BACK.archive + 0.062 + d.long * Math.max(first, later)))) }); moving.instanceMatrix.needsUpdate = true
      strips.forEach((v) => { const goal = open < 0 ? 0.045 * here + 0.12 * on : open > 0.35 + Math.abs(v.s - mid) * 0.14 ? 1 : 0.16, q = v.f.update(b.time, b.dt); hold.x = goal * q; v.g.color.setRGB(0.05 + 2.5 * hold.x, 0.06 + 3.0 * hold.x, 0.06 + 2.8 * hold.x) }); const lit = open < 0 ? 0.10 * here + 0.10 * on : smooth(0.4, 2.6, open); for (const l of wall) l.set(lit); warmth.set(open < 0 ? 0.12 * here + 0.12 * on : 0.12 + 0.88 * smooth(0.3, 1.4, open))
      const f = Math.max(on, here * 0.6 * (0.85 + 0.2 * Math.sin(b.time * 1.7))); own.set(f); socket.color.setRGB(0.3 + 5.2 * f, 0.2 + 2.7 * f, 0.1 + 0.9 * f)
    })
    this.stations.push({
      id: 'simulation', s: mid, target: this.at(mid, L + 1.12, -2.33), wake: () => { wanted = 1; this.cue('shelves', this.at(mid, L + 2, -3), 1); this.cue('drawer', this.at(mid - 5, L + 3, -9), 0.8) },
      shot: (narrow) => narrow ? { position: this.at(mid, L + 3.0, 10.6), target: this.at(mid, L + 1.4, E.d), fov: 40 } : { position: this.at(mid + 6.2, L + 3.4, 15.2), target: this.at(mid + 5.2, L + 3.1, E.d), fov: 45 },
      after: { begin: () => { open = 0; this.cue('core', this.at(mid, L + 4, -9), 0.5) }, look: this.at(mid, L + 4, -8), seconds: 5.8, shot: (narrow) => narrow ? { position: this.at(mid + 0.4, L + 3.6, 15), target: this.at(mid + 0.4, L + 3.0, -8), fov: 46 } : { position: this.at(mid - 2.6, L + 3.0, 13.6), target: this.at(mid + 0.4, L + 3.3, -8), fov: 47 } },
    })
  }

  // ── The way on ──
  /** Behind the next doors something is still shining. It is not the cold light of an office. */
  private gate() {
    const zone = this.zone(600, 999), h = CORRIDOR.ceil - L - 0.4, slit = this.glowing(new THREE.BoxGeometry(0.02, h, 0.045)); this.into(zone, slit.mesh, GATE - 0.02, L + h / 2, 0); const under = this.glowing(new THREE.BoxGeometry(0.02, 0.022, 4.4)); this.into(zone, under.mesh, GATE - 0.12, L + 0.014, 0)
    const lamp = this.lamp(GATE - 1.1, L + 1.3, 0.1, GOLDEN, 46, 9.5, 2.4, 0.75), fan = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.6), flat(`uniform float uPower; void main() { vec2 p = vec2(1.0 - vUv.x, vUv.y - 0.5); float a = abs(p.y) / max(p.x, 0.001), k = smoothstep(0.42, 0.06, a) * pow(1.0 - p.x, 1.6) * smoothstep(0.0, 0.02, p.x); float dust = texture2D(uNoise, vPlace.xz * 0.35 + uTime * 0.015).r * 1.5; gl_FragColor = vec4(vec3(1.0, 0.62, 0.24) * k * dust * 0.55 * uPower, 1.0); }`, { uPower: { value: 1 } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }))
    // One sheet of light lies on the floor, others stand in the dust above it.
    this.into(zone, fan, GATE - 3.24, L + 0.02, 0, 0, -HALF); const sheets = [0.8, 1.5, 2.2].map((y) => { const f = fan.clone(); f.matrix.identity(); f.matrix.decompose(f.position, f.quaternion, f.scale); return this.into(zone, f, GATE - 3.24, L + y, 0, 0, -HALF) }); for (const f of [fan, ...sheets]) f.renderOrder = 6; const power = (fan.material as THREE.ShaderMaterial).uniforms.uPower!
    this.updaters.push((b) => { if (!zone.visible) return; const v = (0.86 + 0.14 * wander(b.time * 0.8, 31)) * (1 - door.open * 0.55); slit.mesh.visible = under.mesh.visible = door.open < 0.02; slit.color.setRGB(7.5 * v, 4.4 * v, 1.5 * v); under.color.setRGB(3.4 * v, 1.9 * v, 0.6 * v); lamp.set(v); power.value = v })
  }
  override update(b: Beat) { super.update(b); if (!this.group.visible) this.caption = null }
}
