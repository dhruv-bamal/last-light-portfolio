import * as THREE from 'three'
import { Robot } from '../../actor/Robot'
import { freeze } from '../../actor/robotParts'
import { clamp, damp, lerp, rng, smooth, TAU, wander } from '../../core/math'
import type { Steps } from '../../core/steps'
import type { Shot } from '../../engine/CameraRig'
import { world } from '../../engine/materials'
import type { Stage } from '../../engine/Stage'
import type { Air } from '../../fx/Air'
import { cloud, type Cover, flash, hoarding, Houses, LampLight, lightning, Neon, nightSky, type Pane, Panes, pictures, projection, Rain, Splashes } from '../../fx/city'
import { display, glass, Lines } from '../../fx/data'
import { Flicker } from '../../fx/effects'
import { drum, Grains, type Heap, Letters } from '../../fx/machines'
import { type Beat, Chapter, type OnCue } from '../Chapter'
import { Batch, box, cylinder, lathe, plate, ring, tube } from '../geometry'
import { HALF } from '../kit'
import { floors, lift } from '../level'
import type { Path } from '../path'
import { AMBER, buildCity, CORAL, covers, fallenPanes, ICE, KERB, LAMPS, office, signs, skyline, slope, TEAL } from './build'
import { dial, figure, title } from './displays'
import { ATRIUM } from '../chapter5/layout'
import { AVENUE, BRIDGE, CANAL, CEIL, DOORS, EXCHANGE, FALLEN, HALL, PIT, SHAFT, STREET, TRAM } from './layout'
import { market, shortener } from './projects'

const Y = STREET

/** Chapter 4 as it lives: a city that kept its lights on, in the rain, and two places in it that remember what they were built for. */
export class Chapter4 extends Chapter {
  houses!: Houses
  panes!: Panes
  private city = new THREE.Group()
  /** The sky and the towers: they can still be seen through the windows of the next chapter. */
  private far = new THREE.Group()
  private tower!: THREE.Mesh
  private rain!: Rain
  private light = new LampLight()
  private rumbled = false

  constructor(stage: Stage, path: Path, air: Air, cue: OnCue) {
    super(stage, path, air, cue, (b) => b.s > 338 && b.s < 740)
  }
  *work(): Steps {
    const { stage, path } = this
    const { group, below, panes, drips } = yield* buildCity(stage.materials, path)
    this.group.add(this.city, this.far)
    this.city.add(group)
    below.name = 'below'
    this.group.add(below)
    this.houses = new Houses(skyline(path))
    this.tower = new Houses([office(path)]).mesh
    this.far.add(this.houses.mesh, this.tower)
    for (const f of fallenPanes) { const c = Math.cos(slope.tilt), s = Math.sin(slope.tilt); panes.push({ m: path.frame(FALLEN.from + f.u * c + 0.03 * s, Y + f.u * s - 0.03 * c, f.d).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-HALF, 0, slope.tilt, 'ZXY'))), w: f.w, h: f.h, deep: 3, hue: 0xffb870, level: f.lit ? 0.7 : 0, kind: f.lit ? 0 : 0 } satisfies Pane) }
    this.tramWindows(panes)
    yield
    this.panes = new Panes(panes)
    this.city.add(this.panes.mesh)
    this.sky()
    yield
    this.cage()
    yield
    this.shaft()
    yield
    this.lampsAndSigns()
    yield
    yield* this.advertisements()
    this.exchange()
    yield
    this.market()
    yield

    // ── Weather ──
    const roofs = covers(path), hall = roofs[0]!, q = stage.quality.current.particles, size = new THREE.Vector2()
    const dry = (i: 0 | 1, c: Cover) => { world.uDry.value[i]!.set(c.at.x, c.at.z, c.half[0], c.half[1]); world.uDryTurn.value[i]!.set(Math.cos(c.turn), Math.sin(c.turn), c.at.y) }
    dry(0, hall); dry(1, roofs[4]!)
    this.rain = new Rain(Math.round(5200 * q) + 500, this.light, roofs)
    const splashes = new Splashes(Math.round(150 * q) + 30, this.light), r = rng(3)
    this.city.add(this.rain.mesh, splashes.mesh)
    stage.unmirrored.push(this.rain.mesh, splashes.mesh)
    const ground = (s: number, d: number) => { if (s > PIT.from && s < PIT.to && d > -5.2) return s > TRAM.from && s < TRAM.to && Math.abs(d) < 1.2 ? TRAM.y : PIT.y; if (s > CANAL.from && s < CANAL.to) { if (Math.abs(d) > 1.7) return CANAL.y; const b = floors.find((f) => f.from <= s && f.to >= s && f.top > Y + 0.1); return b ? lerp(b.top, b.topEnd ?? b.top, (s - b.from) / (b.to - b.from)) : CANAL.y } if (s > FALLEN.from && s < FALLEN.to && d > -5.4 && d < 3.4) return Y + (s - FALLEN.from) / (FALLEN.to - FALLEN.from) * (BRIDGE.y - Y); return d < -3.7 ? Y + KERB : Y }
    let drip = 0
    this.updaters.push((b) => {
      const up = smooth(CEIL + 3, Y - 1, b.y), inside = smooth(HALL.from - 1, HALL.from + 1.5, b.s) * smooth(HALL.to + 1, HALL.to - 1.5, b.s)
      const above = b.y > CEIL - 7.5 || b.s > 391, within = smooth(DOORS - 1, DOORS + 1.5, b.s)
      this.city.visible = above && b.s < ATRIUM.to + 2.4 // until the windows of the lobby are out of sight
      this.far.visible = above; this.tower.visible = b.s < DOORS + 3.4
      below.visible = b.s > 362 && b.s < 416
      world.uRain.value.set(above && b.s < ATRIUM.to - 3 ? 1 : 0, Y - 6)
      cloud.value = 78
      flash.value = lightning(b.time) * up
      // The camera follows the robot in: from then on the roof reaches as far as the lens.
      this.rain.cover(4, 12.2 + 14 * within)
      // Whatever flashed is far away: the sound follows a few seconds later.
      const heard = lightning(b.time - 2.6) > 0.3; if (heard && !this.rumbled && up > 0.9) this.cue('thunder', this.at(b.s - 6, Y + 8, -14), 1); this.rumbled = heard
      this.light.update(stage.lamps, b.body)
      this.rain.update(b.camera, b.body, stage.renderer.getDrawingBufferSize(size).y, up * smooth(ATRIUM.from + 1, ATRIUM.from - 5, b.s))
      splashes.update(b.time, b.dt, up * (1 - 0.7 * inside), (out) => {
        const s = b.s + (Math.random() - 0.5) * 26, d = -6.5 + Math.random() * 15
        if (s < SHAFT.s + SHAFT.half + 0.9 || (s > HALL.from - 0.4 && s < HALL.to + 0.4) || (s > EXCHANGE.from && s < EXCHANGE.to && d < -4) || s > DOORS) return false
        out.copy(this.at(s, ground(s, d) + 0.012, d)); return true
      })
      // Water finds its way down from every ledge.
      if ((drip -= b.dt) < 0 && up > 0.5) { drip = 0.03; const p = drips[Math.floor(r() * drips.length)]!; if (p.distanceTo(b.body) < 17) this.air.motes.emit('drop', p, new THREE.Vector3(0, -0.4, 0), 2.2, 0.011, 0x8fb4bc, Y + (r() < 0.5 ? KERB : 0)) }
      this.panes.update()
    })
    this.posts(4)
    this.finish()
  }

  // ── Small helpers ──
  protected into<T extends THREE.Object3D>(g: THREE.Object3D, o: T, s: number, y: number, d: number, ry = 0, rx = 0, rz = 0) { o.applyMatrix4(this.path.frame(s, y, d, ry, rx, rz)); g.add(o); return o }
  protected made(build: (b: Batch) => void) { const b = new Batch(this.stage.materials.all); build(b); return b.build() }
  protected glowing(g: THREE.BufferGeometry) { const m = new THREE.MeshBasicMaterial(); return { mesh: new THREE.Mesh(g, m), color: m.color } }

  private sky() {
    const sky = nightSky()
    this.far.add(sky)
    this.stage.unmirrored.push(sky)
    this.updaters.push((b) => { const s = Math.max(380, b.s); sky.position.copy(this.path.point(s, Y + 58, -205)); sky.rotation.y = this.path.angle(s) * 0.6 })
  }
  /** The cage: a platform with rails, sides that come up when it moves, and a roof of mesh with a lamp under it. */
  private cage() {
    const S = SHAFT, w = S.half * 2, g = new THREE.Group(), sides = [new THREE.Group(), new THREE.Group()], one = (x: number, y: number, z: number, rx = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)).setPosition(x, y, z)
    g.applyMatrix4(this.path.frame(S.s, 0, 0))
    g.add(this.made((b) => {
      b.add('dark', box(w, 0.26, 6.2, 0.03), one(0, -0.145, 0), { s: 0 }); b.add('steel', box(w - 0.3, 0.012, 5.7, 0), one(0, -0.006, 0), { s: 0, tint: 0x7c868c })
      for (let i = 0; i < 13; i++) b.add('dark', box(w - 0.4, 0.012, 0.035, 0), one(0, 0.002, -2.6 + i * 0.43), { s: 0 })
      for (let i = 0; i < 12; i++) for (const d of [-2.95, 2.95]) b.add(i % 2 ? 'dark' : 'accent', box(0.46, 0.02, 0.20, 0), one(-S.half + 0.26 + i * 0.48, 0.0, d), { s: 0, tint: i % 2 ? 0xffffff : 0xd8a868 })
      for (const x of [-1, 1]) for (const z of [-1, 1]) { b.add('dark', box(0.14, 4.1, 0.14, 0.02), one(x * (S.half - 0.10), 2.05, z * 2.95), { s: 0 }); b.add('steel', cylinder(0.13, 0.16, 16, 0.02), one(x * (S.half + 0.02), 0.5, z * 3.16, HALF), { s: 0 }); b.add('steel', cylinder(0.13, 0.16, 16, 0.02), one(x * (S.half + 0.02), 3.6, z * 3.16, HALF), { s: 0 }) }
      for (const z of [-2.95, 2.95]) { b.add('dark', box(w, 0.16, 0.14, 0.02), one(0, 4.10, z), { s: 0 }); if (z < 0) for (const y of [0.55, 1.1]) b.add('dark', cylinder(0.03, w - 0.3, 8, 0), one(0, y, z, 0, HALF), { s: 0 }) }
      for (const x of [-S.half + 0.1, 0, S.half - 0.1]) b.add('dark', box(0.14, 0.16, 6.0, 0.02), one(x, 4.10, 0), { s: 0 }); b.add('grate', box(w - 0.1, 0.03, 5.9, 0), one(0, 4.19, 0), { s: 0 })
      b.add('dark', box(0.9, 0.30, 0.9, 0.05), one(0, 4.4, 0), { s: 0 }); b.add('panel', box(0.34, 0.5, 0.12, 0.03), one(1.9, 1.25, -2.84), { s: 0, tint: 0x8a9294 }); for (const x of [-0.12, 0.12]) b.add('steel', cylinder(0.018, 7, 8, 0), one(x, 8.0, 0), { s: 0 })
    }))
    sides.forEach((side, i) => {
      side.add(this.made((b) => { for (const y of [0.45, 1.05, 1.65]) b.add('accent', cylinder(0.035, 5.7, 10, 0), one(0, y, 0, HALF), { s: 0, tint: y === 1.05 ? 0xd8b070 : 0x9a9a9a }); for (const z of [-2.8, -1.4, 0, 1.4, 2.8]) b.add('dark', box(0.05, 1.7, 0.05, 0.01), one(0, 0.86, z), { s: 0 }) }))
      side.position.x = (i ? 1 : -1) * (S.half - 0.05); g.add(side)
    })
    const lamp = this.glowing(new THREE.BoxGeometry(1.0, 0.05, 0.16)), button = this.glowing(new THREE.CircleGeometry(0.05, 16)); lamp.mesh.position.set(0, 4.0, 0.4); button.mesh.position.set(1.9, 1.32, -2.77); g.add(lamp.mesh, button.mesh)
    const at = this.at(S.s, 0, 0.8), light = this.stage.addLamp(at.clone(), 0xffd9a0, 0, 9), wheel = this.made((b) => { b.add('dark', ring(0.95, 0.10, 0.14, 40), one(0, 0, 0, HALF), { s: 0 }); for (let i = 0; i < 6; i++) b.add('dark', box(1.8, 0.07, 0.05, 0.01), one(0, 0, 0, 0, (i / 6) * Math.PI), { s: 0 }); b.add('steel', cylinder(0.12, 0.4, 14, 0.02), one(0, 0, 0, HALF), { s: 0 }) }), axle = new THREE.Group()
    axle.applyMatrix4(this.path.frame(S.s, Y + 7.35, 0)); axle.add(wheel); this.city.add(axle)
    // Nothing in here is still: the batches move with their group.
    for (const o of [g, axle]) o.traverse((k) => { k.name = '' })
    this.group.add(g)
    let starts = lift.starts, stops = lift.stops, on = 0
    this.updaters.push((b) => {
      if (b.s > 402) { g.visible = false; return }
      g.visible = true
      const y = lift.y, shake = lift.moving ? Math.sin(b.time * 31) * 0.004 + Math.sin(b.time * 47) * 0.003 : 0
      g.position.y = lift.shown + shake
      sides.forEach((side, i) => { side.position.y = lerp(-1.78, 0.02, smooth(0, 1, lift.closed)); side.visible = lift.closed > 0.02; void i })
      on = Math.min(1, on + b.dt * (Math.abs(b.s - S.s) < 12 ? 1.4 : -1)); on = Math.max(0, on)
      const f = on * (0.93 + 0.07 * wander(b.time * 5, 3)); lamp.color.setRGB(5 * f, 3.4 * f, 1.7 * f); button.color.setRGB(lift.moving ? 0.4 : 4, lift.moving ? 3 : 1.2, 0.5)
      light.position.set(at.x, lift.shown + 3.6, at.z); light.power = 20 * f
      wheel.rotation.z = -lift.shown * 1.0
      if (lift.starts !== starts) { starts = lift.starts; this.cue('lift', this.at(S.s, y, 0), 1) }
      if (lift.stops !== stops) { stops = lift.stops; this.cue('arrive', this.at(S.s, y, 0), 1) }
    })
  }
  /** Small lamps in the shaft, passing by. */
  private shaft() {
    const g = new THREE.Group(), n = 4
    this.group.add(g)
    const list = Array.from({ length: n }, (_, i) => { const y = CEIL + 1.2 + i * 1.95, side = i % 2 ? 1 : -1, bar = this.glowing(new THREE.BoxGeometry(0.10, 0.8, 0.06)); this.into(g, bar.mesh, SHAFT.s + side * 2.5, y, -3.86); return { bar, lamp: this.lamp(SHAFT.s + side * 2.4, y, -3.3, i === 1 ? ICE : AMBER, 34, 9, 1.1, 1.3), f: new Flicker(300 + i * 9, i === 2 ? 0.4 : 0.05), y } })
    // Work lamps clamped to the walls of the cut.
    const cut = [[SHAFT.s - 5.6, CEIL + 4.3], [SHAFT.s + 6.2, CEIL + 4.6]].map(([s, y], i) => { const bar = this.glowing(new THREE.BoxGeometry(0.42, 0.10, 0.12)); this.into(g, bar.mesh, s!, y! + 1.6, 3.72); return { bar, lamp: this.lamp(s!, y! + 1.35, 4.5, i ? 0xffc080 : 0xbfe0e8, 46, 10, 1.6, 1.2) } })
    this.updaters.push((b) => { g.visible = b.s < 392; for (const [i, c] of cut.entries()) { const k = b.y > CEIL - 6 && b.s < 392 ? 0.94 + 0.06 * wander(b.time * 3, 60 + i) : 0; c.lamp.set(k); c.bar.color.setRGB(4 * k, (i ? 2.6 : 4) * k, (i ? 1.4 : 4.2) * k) } for (const l of list) { const k = b.y > CEIL - 9 && b.s < 392 ? l.f.update(b.time, b.dt) : 0; l.lamp.set(k); l.bar.color.setRGB(3.2 * k + 0.02, 2.0 * k + 0.02, 1.0 * k + 0.02) } })
  }

  private lampsAndSigns() {
    const boxes: ((b: Batch) => void)[] = []
    for (const [i, [s, y, d, color, power, bad]] of LAMPS.entries()) {
      const l = this.lamp(s, y, d, color, power, 13, 1.7, 1.5), head = this.glowing(new THREE.BoxGeometry(0.50, 0.03, 0.26)), f = new Flicker(500 + i * 7, bad ? 0.35 : 0.02), c = new THREE.Color(color); this.into(this.city, head.mesh, s, y + 0.215, d)
      this.updaters.push((b) => { const near = Math.abs(b.s - s) < 34, k = near ? f.update(b.time, b.dt) : 1; l.set(k); head.color.copy(c).multiplyScalar(0.2 + 6 * k) })
    }
    const neon = new Neon()
    for (const [i, n] of signs.entries()) {
      const id = neon.add(this.path.frame(n.s, n.y, n.d, n.ry), n.lines.map((l) => l.map(([x, y]) => [x, y] as const)), n.color, n.r ?? 0.030), f = new Flicker(700 + i * 11, n.bad ?? 0.015)
      if (n.box) boxes.push((b) => { const at = this.path.frame(n.s, n.y, n.d, n.ry), put = (g: THREE.BufferGeometry, x: number, y: number, z: number, m: 'dark' | 'panel' = 'dark') => b.add(m, g, at.clone().multiply(new THREE.Matrix4().setPosition(x, y, z)), { s: n.s }); put(box(n.box![0], n.box![1], 0.16, 0.03), 0, 0, -0.13); for (const y of [-0.38, 0.38]) put(box(0.06, 0.06, 1.3, 0), 0, y * n.box![1], -0.75) })
      const l = n.lamp ? this.lamp(n.s, n.y, n.d + 0.7, n.color, n.lamp, 9, 0, 0) : null, glow = this.glows.add(this.at(n.s, n.y, n.d + 0.15), 3.4, n.color, 0)
      this.updaters.push((b) => { const near = Math.abs(b.s - n.s) < 40, k = near ? f.update(b.time, b.dt) : 0.9; neon.power.value[id] = k; if (l) l.light.power = l.power * k; this.glows.level[glow] = 0.20 * k })
    }
    const mesh = neon.build()
    this.city.add(mesh, this.made((b) => boxes.forEach((f) => f(b))))
  }

  private tramWindows(panes: Pane[]) { const n = 5, long = TRAM.to - TRAM.from - 0.2; for (let i = 0; i < n; i++) for (const e of [1, -1]) panes.push({ m: this.path.frame(TRAM.from + 0.10 + ((i + 0.5) / n) * long, TRAM.y - 0.96, e * 1.27, e > 0 ? 0 : Math.PI), w: long / n - 0.1, h: 0.94, deep: 1.2, kind: 1, hue: 0xffa850, level: [0.7, 0.55, 0.0, 0.6, 0.35][i]! }) }

  /** What is still being advertised, to nobody. */
  private *advertisements(): Steps {
    // At the end of the avenue: a new model of something small, on tracks, with one large eye.
    const model = new Robot(this.stage.materials)
    yield
    for (let i = 0; i < 90; i++) model.update({ vx: 0, vy: 0, grounded: true, flying: false, energy: 1, facing: 1, slope: 0, heading: 0, look: new THREE.Vector3(4, 3, 6), giving: 0.75, awake: 1 }, 1 / 60)
    yield
    const big = projection(freeze(model.object).map((x) => x.geometry), new THREE.Color(0.16, 0.85, 0.92)), a = this.path.frame(AVENUE.s + 0.4, Y, -30), holder = new THREE.Group()
    holder.applyMatrix4(a.multiply(new THREE.Matrix4().makeScale(11, 11, 11)))
    holder.add(big.group)
    this.city.add(holder)
    yield
    const f = new Flicker(91, 0.22), glow = this.stage.addLamp(this.path.point(AVENUE.s, Y + 6, -10), TEAL, 0, 26)
    let flown = false
    this.updaters.push((b) => {
      const k = f.update(b.time, b.dt), on = 0.75 + 0.25 * k
      big.power.value = on * 0.62; glow.power = 90 * on
      big.group.rotation.y = Math.sin(b.time * 0.22) * 0.5
      if (!flown && b.s > SHAFT.s + 3.4 && b.y > Y - 0.5) { flown = true; this.notice = this.at(AVENUE.s, Y + 9, -28) } else if (this.notice && b.s > AVENUE.s + 5) this.notice = null
    })
    // Two walls of light: a sun that keeps setting, and rain on a pond.
    for (const [s, y, d, w, h, kind, ry, color] of [[471.5, Y + 17, -34, 17, 10.4, 0, 0.12, 0xff6a3a], [411.2, Y + 21.5, -7.6, 9.5, 6.6, 2, 0, TEAL], [527, Y + 14, -15, 11, 7.5, 1, -0.1, 0x46c8c0]] as const) {
      const h1 = hoarding(w, h, kind, s % 7), g = new THREE.Group(); g.add(h1.mesh, this.made((b) => { b.add('dark', box(w + 0.6, h + 0.6, 0.5, 0.05), new THREE.Matrix4().setPosition(0, 0, -0.32), { s: 0 }); for (let x = -w / 2 + 1; x < w / 2; x += 2.6) b.add('dark', box(0.16, h + 2.4, 0.16), new THREE.Matrix4().setPosition(x, -0.6, -0.9), { s: 0 }) }))
      this.into(this.city, g, s, y, d, ry)
      const l = this.stage.addLamp(this.at(s, y - 2, d + 6), color, 70, 22), fl = new Flicker(130 + s, 0.06)
      this.updaters.push((b) => { const k = fl.update(b.time, b.dt); h1.power.value = 0.85 * k; l.power = 70 * k })
    }
  }
  /** A picture that leaves room for the text: beside it, or below it on a tall screen. */
  private view(s: number, y: number, d: number, wide: number, fov = 38, side = 1) {
    return (narrow: boolean): Shot => {
      if (narrow) { const far = wide * 2.0; return { position: this.at(s, y + 0.8, d + far), target: this.at(s, y - far * 0.18, d), fov: 36 } }
      const far = (wide * 0.95) / Math.tan(THREE.MathUtils.degToRad(fov / 2)) / 1.78 / 1.12, aside = far * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * 1.78 * 0.33 * side
      return { position: this.at(s + aside * 1.25, y + 0.35, d + far), target: this.at(s + aside, y - 0.05, d), fov }
    }
  }
  private zone(from: number, to: number) { const g = new THREE.Group(); g.name = `zone ${from}`; this.city.add(g); this.updaters.push((b) => { g.visible = b.s > from && b.s < to }); return g }

  // ── URL Shortener API: a station that sends letters ──
  /**
   * Long addresses arrive as ribbons. They pass one gate for each step a request takes: one asks for the key and turns some away, one presses
   * what is left into a capsule with six signs, and the last keeps a row for each.
   */
  private exchange() {
    const E = EXCHANGE, zone = this.zone(392, 478), mid = 433, Z = -5.9, H = Y + 2.55, gate = (i: number) => E.first + i * E.each, x = (s: number) => s - mid, one = (s: number, y: number, z: number, o: { rx?: number; ry?: number; rz?: number } = {}) => this.path.frame(s, y, z, o.ry, o.rx, o.rz), base = E.from + 1.0, last = gate(5) - 1.35
    const steps = shortener.steps
    zone.add(this.made((b) => {
      const S = { s: mid }
      steps.forEach((_, i) => {
        const s = gate(i)
        if (i === 5) return
        b.add('panel', ring(0.98, 0.20, 0.62, 44), one(s, H, Z, { rz: HALF }), { ...S, tint: 0x6d7f84 }); for (const e of [-0.33, 0.33]) b.add('steel', ring(1.02, 0.10, 0.10, 44), one(s + e, H, Z, { rz: HALF }), S); for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; b.add('steel', cylinder(0.035, 0.72, 6, 0.005), one(s, H + Math.cos(a) * 0.90, Z + Math.sin(a) * 0.90, { rz: HALF }), S) }
        for (const z of [-0.6, 0.6]) b.add('dark', box(0.34, 1.7, 0.22, 0.03), one(s, Y + 0.85, Z + z), S); b.add('dark', box(0.9, 0.22, 1.9, 0.04), one(s, Y + 0.25, Z), S); b.add('dark', box(0.10, 1.3, 0.10), one(s, H + 1.55, Z), S); b.add('dark', box(2.62, 0.66, 0.14, 0.03), one(s, H + 1.75, Z + 0.55), S); for (const e of [-1, 1]) b.add('dark', box(0.06, 0.06, 0.6, 0), one(s + e * 0.8, H + 1.75, Z + 0.25), S)
      })
      // The horn everything is drawn into, and the pipes between the gates: collars, and hangers from the roof.
      b.add('panel', lathe([[0.46, 0], [0.50, 0.5], [0.72, 0.95], [1.15, 1.25], [1.19, 1.27], [1.15, 1.30], [0.68, 1.0], [0.44, 0.5], [0.42, 0]], 36), one(base + 1.15, H, Z, { rz: HALF }), { ...S, tint: 0x8a6f4a })
      for (let i = 0; i < 5; i++) for (const e of [1.15, 2.02, 2.9]) { const s = gate(i) + e; if (s > last) continue; b.add('steel', ring(0.47, 0.05, 0.10, 28), one(s, H, Z, { rz: HALF }), S); if (e === 2.02) b.add('dark', cylinder(0.025, 3.1, 6, 0), one(s, H + 2.0, Z), S) }
      // Client: the first gate has a desk in front of it. Routes: three stubs to choose from.
      for (const [k, a] of [-0.75, 0, 0.75].entries()) { const s = gate(1); b.add('steel', tube([new THREE.Vector3(0, 0.95, 0), new THREE.Vector3(a * 0.6, 1.25, 0), new THREE.Vector3(a, 1.42, 0)], 0.13, 10, 6), one(s, H - 0.05, Z), S); void k }
      // The press: a block between two pillars, over the fourth gate.
      { const s = gate(3) + 2.02; for (const z of [-0.78, 0.78]) b.add('steel', cylinder(0.09, 4.4, 14, 0.01), one(s, Y + 2.3, Z + z), S); b.add('panel', box(1.0, 0.5, 2.1, 0.05), one(s, H + 1.85, Z), { ...S, tint: 0x9a5a34 }); b.add('panel', box(1.0, 0.42, 2.1, 0.05), one(s, H - 0.95, Z), { ...S, tint: 0x6d7f84 }); b.add('dark', box(0.8, 1.5, 1.7, 0.04), one(s, Y + 0.8, Z), S) }
      // The chute, and where the refused ones end up.
      { const s = gate(2) + 1.05 + 0.75; b.add('steel', ring(0.44, 0.05, 0.9, 26), one(s, H - 1.05, Z), S); b.add('dark', box(1.3, 0.95, 1.3, 0.03), one(s, Y + 0.62, Z), S); b.add('silhouette', box(1.1, 0.02, 1.1, 0), one(s, Y + 1.10, Z), S) }
      // Three drums, one on the other: anyone who has ever drawn a database knows them.
      { const s = gate(5) + 0.35; for (let k = 0; k < 4; k++) { b.add('panel', cylinder(1.72, 0.20, 56, 0.05), one(s, Y + 0.45 + k * 1.42, Z - 0.5), { ...S, tint: 0x7a8c90 }); b.add('steel', ring(1.76, 0.06, 0.06, 56), one(s, Y + 0.45 + k * 1.42, Z - 0.5), S) } b.add('dark', cylinder(1.85, 0.4, 56, 0.05), one(s, Y + 0.2, Z - 0.5), S); b.add('panel', ring(0.66, 0.16, 0.5, 34), one(last + 0.12, H, Z, { rz: HALF }), { ...S, tint: 0x9a5a34 }); b.add('dark', box(2.9, 0.70, 0.14, 0.03), one(s, H + 2.95, Z + 0.9), S); for (const e of [-1, 1]) b.add('dark', cylinder(0.03, 1.0, 6, 0), one(s + e * 1.1, H + 3.7, Z + 0.85), S) }
      // The desk where light is asked for.
      b.add('dark', box(0.9, 0.9, 0.5, 0.04), one(E.desk, Y + 0.59, -3.35), S); b.add('panel', box(1.3, 0.12, 0.75, 0.04), one(E.desk, Y + 1.10, -3.3, { rx: 0.42 }), { ...S, tint: 0x6d7f84 }); b.add('steel', ring(0.17, 0.04, 0.06, 26), one(E.desk, Y + 1.17, -3.24, { rx: 0.42 }), S); for (const e of [-0.42, 0.42]) { b.add('steel', cylinder(0.03, 0.22, 8, 0), one(E.desk + e, Y + 1.24, -3.27, { rx: 0.42 }), S); b.add('accent', cylinder(0.055, 0.06, 12, 0.01), one(E.desk + e, Y + 1.34, -3.23, { rx: 0.42 }), S) }
      // Frame for the name over the street.
      b.add('dark', box(12.6, 1.62, 0.16, 0.04), one(mid, Y + 7.42, E.d - 0.02), S); for (let i = 0; i < 6; i++) b.add('dark', box(0.10, 0.10, 0.7, 0), one(mid - 5.5 + i * 2.2, Y + 8.4, E.d + 0.2), S)
    }))
    // Glass between the gates.
    const shell = glass(0xa8e8ec, { value: 0 }, AMBER); for (const [a, b] of [[base + 0.3, last]] as const) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, b - a, 30, 1, true).rotateZ(HALF), shell); m.renderOrder = 5; this.into(zone, m, (a + b) / 2, H, Z) }
    const letters = new Letters(6, 3.9, { press: gate(3) + 2.02 - base, check: gate(2) + 1.05 - base, radius: 0.75, drop: 2.0, every: 3 }); this.into(zone, letters.mesh, base, H, Z); this.stage.unmirrored.push(letters.mesh)
    // Names of the steps; each gate has a ring that lights up.
    const plates = steps.map((name, i) => { const s = i === 5 ? gate(5) + 0.35 : gate(i), wide = i === 5 ? 2.74 : 2.46, d = display(wide, 0.52, title(name, wide, 0.52), { accent: i === 2 ? 0xffd9a0 : 0xbdf4f0, back: 1.2, seed: i }); this.into(zone, d.mesh, s, i === 5 ? H + 2.95 : H + 1.75, i === 5 ? Z + 0.98 : Z + 0.63); return d })
    const halos = steps.slice(0, 5).map((_, i) => { const h = this.glowing(new THREE.TorusGeometry(0.86, 0.022, 8, 60).rotateY(HALF)); this.into(zone, h.mesh, gate(i) + 0.36, H, Z); return { ...h, k: 0, hue: new THREE.Color(i === 2 ? 0xffb060 : i === 3 ? AMBER : TEAL) } })
    const query = display(3.3, 0.36, title(shortener.check, 3.3, 0.36), { accent: 0xffc070, back: 1, seed: 8 }); this.into(zone, query.mesh, gate(4), Y + 1.24, Z + 0.86); zone.add(this.made((b) => b.add('dark', box(3.44, 0.50, 0.08, 0.02), one(gate(4), Y + 1.24, Z + 0.80), { s: mid })))
    const drums = [0, 1, 2].map((k) => { const d = drum(1.60, 1.22, k + 1); this.into(zone, d.mesh, gate(5) + 0.35, Y + 1.16 + k * 1.42, Z - 0.5); return d })
    const name = display(12.2, 1.28, title(shortener.title, 12.2, 1.28), { accent: 0x8ff0ea, back: 0.6, seed: 40 }); this.into(zone, name.mesh, mid, Y + 7.42, E.d + 0.08)
    // The key: a neon sign beside the gate that asks for it.
    const key = new Neon(), keyId = key.add(one(gate(2), H, Z + 1.12), pictures.key(0.42), AMBER, 0.026); zone.add(key.build())
    // The press itself, the socket on the desk, small lamps at the gate that decides.
    const head = this.made((b) => { b.add('steel', box(0.86, 0.34, 1.0, 0.04), new THREE.Matrix4(), { s: 0 }); b.add('steel', cylinder(0.17, 1.3, 18, 0.02), new THREE.Matrix4().setPosition(0, 0.8, 0), { s: 0, tint: 0xd0d4d6 }) }), press = new THREE.Group(); head.traverse((o) => { o.name = '' }); press.add(head); this.into(zone, press, gate(3) + 2.02, 0, Z)
    const socket = this.glowing(new THREE.SphereGeometry(0.11, 20, 14)); this.into(zone, socket.mesh, E.desk, Y + 1.19, -3.23)
    const yes = this.glowing(new THREE.SphereGeometry(0.07, 14, 10)), no = this.glowing(new THREE.SphereGeometry(0.07, 14, 10)); this.into(zone, yes.mesh, gate(2) - 0.22, H + 1.18, Z + 0.72); this.into(zone, no.mesh, gate(2) + 0.22, H + 1.18, Z + 0.72)
    const lamps = [this.lamp(gate(0) + 1.4, Y + 5.2, -5.2, ICE, 34, 11, 0, 0), this.lamp(gate(3) + 2.0, H + 0.4, Z + 1.7, AMBER, 30, 9, 0, 0), this.lamp(gate(5), Y + 3.4, -3.4, TEAL, 40, 10, 0, 0), this.lamp(E.desk, Y + 1.6, -2.7, AMBER, 12, 6, 1.1, 1.2), this.lamp(gate(2), Y + 5.0, -4.6, 0xffb878, 24, 10, 0, 0)], sign = this.lamp(mid, Y + 7.4, E.d + 2.2, TEAL, 60, 13, 0, 0)
    const lines = this.network(this.at(gate(5) + 0.35, Y + 6.6, Z - 0.5))
    let on = 0, wanted = 0, sent = -1, stamp = 9, no_ = 9, yes_ = 9
    this.updaters.push((b) => {
      if (b.s < 392 || b.s > 478) return
      on = damp(on, wanted, 1.6, b.dt)
      const breath = 0.16 + 0.05 * Math.sin(b.time * 0.9), k = Math.max(on, breath * smooth(EXCHANGE.from - 16, EXCHANGE.from - 4, b.s))
      letters.power.value = lerp(0.35, 1, on); stamp += b.dt; no_ += b.dt; yes_ += b.dt
      letters.update(b.dt, lerp(0.35, 1.9, on), (i, at) => {
        if (at === 'check') { if (letters.refused(i)) { no_ = 0; if (on > 0.3) this.cue('refuse', this.at(gate(2), H, Z), 0.8) } else yes_ = 0 }
        if (at === 'press') { stamp = 0; if (on > 0.3) { this.cue('press', this.at(gate(3) + 2, H, Z), 1); for (let j = 0; j < 5; j++) this.air.motes.emit('steam', this.at(gate(3) + 2 + (Math.random() - 0.5), H + 0.5, Z + 0.8), new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.5, 0.6), 1.4, 0.5, 0x4a5a5c) } }
        if (at === 'end') for (const d of drums) d.hit.value = 0
      }, last - base)
      plates.forEach((d, i) => { const s = i === 5 ? gate(5) + 0.35 : gate(i), near = Math.abs(b.s - s) < 6.5; if (near || on > 0.1 + i * 0.12) d.power.value = Math.min(1, d.power.value + b.dt / 0.8); d.level.value = damp(d.level.value, Math.max(on, near ? 0.9 : 0.35), 3, b.dt) })
      if (on > 0.5 || Math.abs(b.s - gate(4)) < 5) query.power.value = Math.min(1, query.power.value + b.dt / 0.8)
      if (b.s > EXCHANGE.from - 9 && !name.power.value) this.cue('neon', this.at(b.s + 6, Y + 5, -4), 1); if (b.s > EXCHANGE.from - 9) name.power.value = Math.min(1, name.power.value + b.dt / 1.3); name.level.value = 0.62 + 0.38 * on; sign.set(name.power.value * name.level.value)
      halos.forEach((h, i) => { h.k = damp(h.k, Math.max(on * 0.8, smooth(5, 2.5, Math.abs(b.s - gate(i))) * 0.6), 4, b.dt); const f = h.k * (0.7 + 0.3 * Math.sin(b.time * 2.4 - i * 1.1)); h.color.copy(h.hue).multiplyScalar(0.05 + 5 * f) })
      key.power.value[keyId] = 0.25 + 0.75 * Math.max(on, smooth(6, 3, Math.abs(b.s - gate(2))))
      yes.color.setRGB(0.05, 0.12 + 4.5 * on * Math.exp(-yes_ * 2.2), 0.10 + 2.6 * on * Math.exp(-yes_ * 2.2)); no.color.setRGB(0.15 + 6 * on * Math.exp(-no_ * 1.8), 0.05 + 0.8 * on * Math.exp(-no_ * 1.8), 0.04)
      const down = stamp < 0.12 ? stamp / 0.12 : Math.max(0, 1 - (stamp - 0.18) / 0.9); press.position.y = 0; press.children[0]!.position.y = H + lerp(1.05, 0.52, clamp(down)) ; press.children[0]!.updateMatrix()
      drums.forEach((d, i) => { d.hit.value += b.dt; d.power.value = 0.15 * k + on; d.turn.value += b.dt * (0.006 + 0.03 * on) * (i % 2 ? -1 : 1) })
      if (b.s < HALL.from) this.caption = on > 0.5 && Math.abs(b.s - E.desk) < 9 ? shortener.says || null : null
      const f = Math.max(on, 0.6 * breath * 4); lamps[0]!.set(0.55 + 0.45 * on); lamps[1]!.set(on * (0.5 + 1.6 * Math.exp(-stamp * 3))); lamps[2]!.set(0.35 + 0.65 * on); lamps[3]!.set(f * (0.8 + 0.2 * Math.sin(b.time * 2))); lamps[4]!.set(0.50 + 0.45 * on)
      socket.color.setRGB(0.3 + 5.5 * f, 0.2 + 3.0 * f, 0.1 + 1.0 * f)
      if (sent >= 0) { sent += b.dt; lines.front.value = sent * 26; lines.power.value = smooth(0, 0.6, sent); this.houses.wave.value.z = Math.max(-1, sent * 26 - 18) } 
    })
    const from = this.at(gate(5), Y, Z)
    this.stations.push({
      id: 'shortener', s: E.desk, target: this.at(E.desk, Y + 1.2, -3.2), wake: () => { wanted = 1; this.cue('machine', this.at(mid, H, Z), 1) },
      shot: (narrow) => narrow ? { position: this.at(434.6, Y + 3.2, 19), target: this.at(434.6, Y - 2.6, Z), fov: 42 } : { position: this.at(439.2, Y + 3.3, 11.5), target: this.at(438.2, Y + 3.0, Z), fov: 44 },
      after: { begin: () => { sent = 0; this.houses.wave.value.set(from.x, from.z, -1, 0.26); this.cue('send', from, 1) }, look: this.at(446, Y + 14, -26), seconds: 6.2, shot: (narrow) => narrow ? { position: this.at(434, Y + 4.5, 26), target: this.at(439, Y + 11, -20), fov: 52 } : { position: this.at(430, Y + 5.0, 21), target: this.at(439.5, Y + 12.5, -14), fov: 54 } },
    })
    void x
  }
  /** Short links on their way out: thin lines of light over the roofs, to windows all over the city. */
  private network(from: THREE.Vector3) {
    const r = rng(12), local = (s: number, y: number, d: number) => this.at(s, y, d), list = Array.from({ length: 24 }, (_, i) => {
      const s = lerp(388, 500, (i + 0.5) / 24) + r.range(-3, 3), far = i % 3 === 0, end = local(s, Y + (far ? r.range(22, 44) : r.range(9, 24)), far ? -r.range(30, 64) : -r.range(11.5, 14)), top = from.clone().lerp(end, 0.42); top.y = Math.max(from.y, end.y) + r.range(10, 24); top.add(this.at(440, 0, 5).sub(this.at(440, 0, 0)))
      return { points: Array.from({ length: 14 }, (_, k) => { const t = k / 13, a = from.clone().lerp(top, t), c = top.clone().lerp(end, t); return a.lerp(c, t) }), r: 0.07, speed: r.range(12, 19), every: r.range(7, 12), tint: i % 3 ? 0x6ff0e6 : AMBER, soft: 0.8 }
    }), net = new Lines(list, 0.1, 5)
    net.front.value = 0; net.power.value = 0
    this.city.add(net.mesh)
    this.updaters.push((b) => { net.mesh.visible = net.power.value > 0 && b.s < 530 })
    return net
  }

  // ── Blinkit Grocery Sales Analysis: a market that still counts ──
  /**
   * Its records lie about as specks of light, one for each. With some light they sort themselves: into a ring, by outlet; into a glass, by location;
   * on to the scales, by product. Then again.
   */
  private market() {
    const H = HALL, zone = this.zone(462, 999), mid = H.desk, M = market, Z = -5.4, one = (x: number, y: number, z: number, o: { rx?: number; ry?: number; rz?: number } = {}) => this.path.frame(mid + x, Y + y, z, o.ry, o.rx, o.rz), r = rng(8523), n = M.records
    const B = { x: -4.7, half: 2.25, pan: 0.92, y: 1.62, beam: 4.15 }, S = { x: 1.95, r: 0.86, y: 0.95, h: 3.6 }, R = { x: 5.60, y: 3.02, in: 1.16, out: 1.86 }
    // ── Where every grain goes ──
    const heap = (place: (i: number, put: (x: number, y: number, z: number, gold: number) => void) => void): Heap => { const at = new Float32Array(n * 3), tone = new Float32Array(n); for (let i = 0; i < n; i++) place(i, (x, y, z, gold) => { at.set([x, y, z], i * 3); tone[i] = gold }); return { at, tone } }, disc = (q: number) => { const a = r() * TAU, d = Math.sqrt(r()) * q; return [Math.cos(a) * d, Math.sin(a) * d] as const }
    const loose = heap((i, put) => { const k = r(); if (k < 0.42) { const s = Math.floor(r() * 8); put(-11 + s * 3.2 + 0.6 + (r() - 0.5) * 2.4, 1.02 + r() * r() * 0.35, -7.9 + (r() - 0.5) * 0.9, 0.3) } else if (k < 0.72) put((r() - 0.5) * 24, 0.03 + r() * 0.04, lerp(-7, 3.5, r()), 0.2); else put((r() - 0.5) * 25, 0.4 + r() * 5.6, lerp(-8.5, 3, r()), 0.1 * (i % 2)) })
    const rest = (put: (x: number, y: number, z: number, gold: number) => void, x: number) => { const a = r() * TAU, q = 2.0 + r() * 4.6; put(x + Math.cos(a) * q * 1.3, 4.86 + (r() - 0.5) * 0.35 + 0.22 * Math.sin(a * 3), Z - 0.4 + Math.sin(a) * q * 0.45, 0) }
    // A ring: the share of the first kind of outlet in gold, all others in the colour of the glass.
    const outlets = heap((i, put) => { const own = i < Math.round(n * M.outlet.part), t = own ? r() * M.outlet.part : M.outlet.part + 0.008 + r() * (1 - M.outlet.part - 0.016), a = HALF - t * TAU, q = Math.sqrt(lerp(R.in ** 2, R.out ** 2, r())); put(R.x + Math.cos(a) * q, R.y + Math.sin(a) * q, Z - 0.3 + (r() - 0.5) * 0.34, own ? 1 : 0) })
    // A glass as tall as all sales together, filled as far as the strongest tier of locations fills it.
    const places = heap((i, put) => { const own = i < Math.round(n * M.tier.part), [x, z] = disc(S.r - 0.08); if (own) put(S.x + x, S.y + r() * S.h * M.tier.part, Z + z, 1); else rest(put, S.x) })
    // Two pans: the two strongest categories. The scales tip, but only just.
    const tip = 0.055, products = heap((i, put) => { const a = Math.round(n * M.scale[0].part), b = a + Math.round(n * M.scale[1].part), side = i < a ? 0 : i < b ? 1 : 2; if (side === 2) { rest(put, B.x + 4); return } const [x, z] = disc(B.pan - 0.06), high = (1 - (Math.hypot(x, z) / B.pan) ** 2 * 0.55) * 1.35 * (M.scale[side as 0].part / M.scale[0].part); put(B.x + (side ? 1 : -1) * B.half + x, B.y + 0.10 + (side ? 1 : -1) * tip * B.half + r() * high, Z + z, side ? 0.82 : 1) })
    const grains = new Grains(n, [loose, outlets, places, products]); this.into(zone, grains.points, mid, Y, 0); this.stage.unmirrored.push(grains.points)

    // ── What was there before the light ──
    const iron = { s: mid }
    zone.add(this.made((b) => {
      // The scales.
      b.add('dark', cylinder(0.75, 0.18, 40, 0.05), one(B.x, 0.09, Z), iron); b.add('steel', lathe([[0, 0], [0.5, 0], [0.42, 0.16], [0.16, 0.4], [0.11, 0.9], [0.10, 3.2], [0.16, 3.5], [0.12, 3.8], [0.05, 4.35], [0, 4.4]], 26), one(B.x, 0.16, Z), { ...iron, tint: 0xc8a468 })
      b.add('steel', cylinder(0.13, 0.5, 18, 0.03), one(B.x, B.beam, Z, { rx: HALF }), { ...iron, tint: 0xc8a468 })
      // The tall glass: its feet, rings and marks.
      b.add('dark', cylinder(1.12, 0.22, 44, 0.05), one(S.x, 0.11, Z), iron); b.add('panel', cylinder(0.98, 0.6, 44, 0.05, 0.92), one(S.x, 0.5, Z), { ...iron, tint: 0x5f7d78 }); for (const y of [S.y - 0.06, S.y + S.h + 0.06]) b.add('steel', ring(S.r + 0.07, 0.09, 0.12, 44), one(S.x, y, Z), { ...iron, tint: 0xc8a468 }); b.add('steel', cylinder(S.r + 0.06, 0.08, 44, 0.02), one(S.x, S.y - 0.1, Z), { ...iron, tint: 0xc8a468 })
      for (const a of [0.4, 2.74, 3.9, 5.5]) b.add('steel', cylinder(0.025, S.h + 0.1, 8, 0), one(S.x + Math.cos(a) * (S.r + 0.08), S.y + S.h / 2, Z + Math.sin(a) * (S.r + 0.08)), { ...iron, tint: 0xc8a468 }); for (let i = 0; i <= 10; i++) b.add('steel', box(i % 5 ? 0.10 : 0.20, 0.014, 0.014, 0), one(S.x + S.r * 0.74, S.y + (S.h * i) / 10, Z + S.r * 0.74, { ry: -0.78 }), iron)
      // The ring's mount.
      for (const e of [-1, 1]) b.add('dark', tube([new THREE.Vector3(e * 1.5, 0, 0), new THREE.Vector3(e * 1.35, 0.9, 0), new THREE.Vector3(e * 0.95, 1.12, 0)], 0.05, 8, 6), one(R.x, 0, Z - 0.35), iron); b.add('dark', box(3.4, 0.12, 0.7, 0.03), one(R.x, 0.08, Z - 0.35), iron); for (const q of [R.in - 0.09, R.out + 0.09]) b.add('steel', ring(q, 0.045, 0.20, 72), one(R.x, R.y, Z - 0.3, { rx: HALF }), { ...iron, tint: 0xc8a468 })
      // The sorting pipes: five go in, two come out.
      b.add('dark', box(2.5, 0.16, 0.7, 0.03), one(-10.9, 1.15, Z), iron); for (const e of [-0.95, 0.95]) b.add('dark', box(0.12, 1.1, 0.5, 0.02), one(-10.9 + e, 0.56, Z), iron); b.add('panel', box(2.5, 0.5, 0.62, 0.05), one(-10.9, 3.15, Z), { ...iron, tint: 0x5f7d78 }); b.add('dark', box(2.7, 0.14, 0.7, 0.02), one(-10.9, 5.55, Z), iron)
      for (let i = 0; i < 5; i++) for (const y of [5.40, 3.46]) b.add('steel', ring(0.155, 0.04, 0.10, 18), one(-11.86 + i * 0.48, y, Z), { ...iron, tint: 0xc8a468 }); for (const e of [-0.6, 0.6]) for (const y of [2.84, 1.30]) b.add('steel', ring(0.25, 0.05, 0.12, 22), one(-10.9 + e, y, Z), { ...iron, tint: 0xc8a468 }); for (const e of [-1.28, 1.28]) b.add('dark', box(0.08, 4.5, 0.08), one(-10.9 + e, 3.3, Z - 0.2), iron)
      // A machine for weighing what nobody had weighed.
      b.add('panel', box(0.8, 1.5, 0.55, 0.06), one(-8.75, 0.78, Z + 0.1), { ...iron, tint: 0x9a4a34 }); b.add('panel', box(0.24, 1.0, 0.24, 0.04), one(-8.75, 1.9, Z), { ...iron, tint: 0x9a4a34 }); b.add('panel', cylinder(0.62, 0.30, 44, 0.05), one(-8.75, 2.75, Z, { rx: HALF }), { ...iron, tint: 0x9a4a34 }); b.add('steel', ring(0.56, 0.05, 0.05, 44), one(-8.75, 2.75, Z + 0.16, { rx: HALF }), { ...iron, tint: 0xc8a468 }); b.add('steel', box(1.0, 0.05, 0.7, 0.02), one(-8.75, 1.56, Z + 0.15), iron)
      // The name of the place, on two chains; small signs under what they belong to.
      b.add('dark', box(11.2, 1.10, 0.14, 0.04), one(0, 5.70, -3.70), iron); for (const e of [-4.6, 0, 4.6]) b.add('steel', cylinder(0.02, 2.9, 6, 0), one(e, 7.7, -3.70), iron)
      b.add('dark', box(0.55, 1.0, 0.5, 0.04), one(0, 0.5, -3.2), iron); b.add('steel', lathe([[0, 0], [0.30, 0], [0.34, 0.10], [0.22, 0.14], [0.16, 0.10], [0, 0.08]], 28), one(0, 1.0, -3.2), { ...iron, tint: 0xc8a468 })
    }))
    // The beam with its pans moves by itself.
    const beam = new THREE.Group(), pans = [new THREE.Group(), new THREE.Group()], plain = (g: THREE.Group) => { g.traverse((o) => { o.name = '' }); return g }
    beam.add(plain(this.made((b) => { b.add('steel', plate([[-B.half - 0.1, -0.03], [-1.1, -0.13], [0, -0.17], [1.1, -0.13], [B.half + 0.1, -0.03], [B.half + 0.1, 0.05], [1.0, 0.13], [0, 0.19], [-1.0, 0.13], [-B.half - 0.1, 0.05]], 0.12, 0.02), new THREE.Matrix4(), { s: 0, tint: 0xc8a468 }); b.add('steel', box(0.05, 0.7, 0.05, 0.01), new THREE.Matrix4().setPosition(0, 0.45, 0.02), { s: 0, tint: 0xc8a468 }) })))
    pans.forEach((p) => p.add(plain(this.made((b) => { b.add('steel', lathe([[0, -0.12], [0.5, -0.10], [B.pan, 0], [B.pan + 0.03, 0.05], [B.pan - 0.02, 0.05], [0.5, -0.06], [0, -0.08]], 40), new THREE.Matrix4(), { s: 0, tint: 0xc8a468 }); const top = new THREE.Vector3(0, B.beam - B.y, 0); for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.5; b.add('dark', tube([new THREE.Vector3(Math.cos(a) * B.pan, 0.04, Math.sin(a) * B.pan), top], 0.013, 5, 2), new THREE.Matrix4(), { s: 0 }) } }))))
    const scales = new THREE.Group(); scales.add(beam, ...pans); this.into(zone, scales, mid + B.x, Y, Z)
    // Glass.
    const pipe = glass(0xcfe6dc, { value: 0 }, AMBER), jar = new THREE.Mesh(new THREE.CylinderGeometry(S.r, S.r, S.h, 44, 1, true), pipe); jar.renderOrder = 7; this.into(zone, jar, mid + S.x, Y + S.y + S.h / 2, Z)
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 1.94, 16, 1, true), pipe); m.renderOrder = 7; this.into(zone, m, mid - 11.86 + i * 0.48, Y + 4.43, Z) } for (const e of [-0.6, 0.6]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.54, 20, 1, true), pipe); m.renderOrder = 7; this.into(zone, m, mid - 10.9 + e, Y + 2.07, Z) }
    const five = [0xffb450, 0x46d2c0, 0xe8d8a0, 0xff7a50, 0x9ad8f0], two = [0x46d2c0, 0xffb450], P = (x: number, y: number) => this.at(mid + x, Y + y, Z), flows = new Lines([...five.map((tint, i) => ({ points: [P(-11.86 + i * 0.48, 5.4), P(-11.86 + i * 0.48, 4.4), P(-11.86 + i * 0.48, 3.45)], r: 0.05, speed: 1.1 + i * 0.13, every: 0.7, tint, soft: 2 })), ...two.map((tint, i) => ({ points: [P(-11.5 + i * 1.2, 2.8), P(-11.5 + i * 1.2, 2.0), P(-11.5 + i * 1.2, 1.3)], r: 0.11, speed: 1.4, every: 0.6, tint, soft: 1.6 }))], 0.1, 8)
    zone.add(flows.mesh)
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.55, 48), new THREE.MeshStandardMaterial({ map: dial(), roughness: 0.7, emissive: 0xffffff, emissiveIntensity: 0 })), hand = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.46, 0.01).translate(0, 0.16, 0), new THREE.MeshBasicMaterial({ color: 0x1c0f0a })), dialAt = new THREE.Group(); (face.material as THREE.MeshStandardMaterial).emissiveMap = (face.material as THREE.MeshStandardMaterial).map; hand.position.z = 0.02; dialAt.add(face, hand); this.into(zone, dialAt, mid - 8.75, Y + 2.75, Z + 0.17)
    // Signs.
    const tag = (texture: THREE.Texture, w: number, h: number, x: number, y: number, z: number, accent = 0xffc070) => { const d = display(w, h, texture, { ink: 0xf0e2c4, accent, back: 1.1, seed: x }); this.into(zone, d.mesh, mid + x, Y + y, z); zone.add(this.made((b) => b.add('dark', box(w + 0.12, h + 0.12, 0.08, 0.02), one(x, y, z - 0.06), iron))); return d }
    const name = tag(title(M.title, 10.9, 0.88), 10.9, 0.88, 0, 5.70, -3.61), fat = [0, 1].map((i) => tag(title(M.fat[i as 0], 1.05, 0.30), 1.05, 0.30, -11.5 + i * 1.2, 0.86, Z + 0.42, two[i])), weights = tag(title(M.weights, 1.6, 0.26), 1.6, 0.30, -8.75, 3.66, Z + 0.20)
    const kinds = [tag(figure(M.outlet.says, M.outlet.name, 1.85, 0.92), 1.85, 0.92, R.x, R.y, Z + 0.02), tag(figure(M.tier.says, M.tier.name, 1.7, 0.80), 1.7, 0.80, S.x, 0.52, Z + 1.06), ...M.scale.map((k, i) => tag(figure(k.says, k.name, 1.72, 0.74), 1.72, 0.74, B.x + (i ? 1 : -1) * B.half, 0.82, Z + 0.62))]
    // Light.
    const socket = this.glowing(new THREE.SphereGeometry(0.12, 20, 14)); this.into(zone, socket.mesh, mid, Y + 1.16, -3.2)
    const place = [this.lamp(mid + R.x, Y + R.y, Z + 1.6, AMBER, 34, 10, 0, 0), this.lamp(mid + S.x, Y + 2.4, Z + 1.8, AMBER, 34, 10, 0, 0), this.lamp(mid + B.x, Y + 2.6, Z + 1.8, AMBER, 34, 10, 0, 0)], own = this.lamp(mid, Y + 1.7, -2.6, AMBER, 12, 6, 1.1, 1.2), sign = this.lamp(mid, Y + 5.2, -1.4, 0xffc890, 40, 14, 0, 0), sort = this.lamp(mid - 10.6, Y + 3.2, Z + 1.7, 0xd8e8c0, 18, 8, 0, 0)
    const bulbs = Array.from({ length: 8 }, (_, i) => { const s = H.from + 2 + i * 3.2, l = this.lamp(s, Y + 2.75, -7.3, 0xffb45e, 13, 6.5, 1.3, 1.5), k = this.glowing(new THREE.SphereGeometry(0.075, 14, 10)); this.into(zone, k.mesh, s, Y + 2.78, -7.3); return { s, l, k, on: i === 1 || i === 6 ? 0.5 : 0, f: new Flicker(900 + i, 0.03) } })
    zone.add(this.made((b) => bulbs.forEach((k) => { b.add('dark', cylinder(0.012, 3.4, 5, 0), one(k.s - mid, 4.55, -7.3), iron); b.add('dark', lathe([[0.03, 0.16], [0.24, 0], [0.25, 0.01], [0.04, 0.19]], 22), one(k.s - mid, 2.80, -7.3), iron) })))
    let on = 0, wanted = 0, open = -1, wait = 0, lean = 0, speed = 0
    const size = new THREE.Vector2()
    this.updaters.push((b) => {
      if (b.s < 462) return
      on = damp(on, wanted, 1.8, b.dt); const here = smooth(H.from - 8, H.from + 2, b.s)
      if (b.s > HALL.from) this.caption = grains.sorted && on > 0.5 && Math.abs(b.s - mid) < 9 ? M.says[grains.sorted - 1] || null : null
      if (wanted) { if (grains.sorted === 0) { grains.sort(1); wait = 7.5; this.cue('grains', this.at(mid + R.x, Y + 3, Z), 1) } else if ((wait -= b.dt) < 0) { wait = 7.5; const next = (grains.sorted % 3) + 1; grains.sort(next); this.cue('grains', this.at(mid + [0, R.x, S.x, B.x][next]!, Y + 3, Z), 0.7) } }
      grains.power.value = lerp(0.65 * here, 1, on); grains.update(b.dt, b.camera, this.stage.renderer.getDrawingBufferSize(size).y)
      const settled = smooth(0.62, 1, grains.done), now = grains.sorted, level = (i: number) => (now === i ? settled : 0)
      kinds.forEach((k, i) => { const w = i === 0 ? level(1) : i === 1 ? level(2) : level(3); if (wanted && w > 0) k.power.value = Math.min(1, k.power.value + b.dt / 0.9); k.level.value = damp(k.level.value, 0.30 + 0.70 * w, 3, b.dt) })
      place.forEach((l, i) => l.set(on * (0.12 + 0.88 * level(i + 1))))
      // The scales: they swing as the grains land, and come to rest a little to the left.
      const goal = now === 3 ? tip * settled : 0; speed += ((goal - lean) * 9 - speed * 1.5) * b.dt; if (now === 3 && settled > 0 && settled < 0.5) speed += Math.sin(b.time * 7) * b.dt * 0.25; lean += speed * b.dt
      beam.position.y = B.beam; beam.rotation.z = lean; pans.forEach((p, i) => { const e = i ? 1 : -1; p.position.set(e * B.half * Math.cos(lean), B.y + e * Math.sin(lean) * B.half, 0) })
      if (b.s > H.from - 5 && !name.power.value) this.cue('neon', this.at(b.s + 6, Y + 5, -4), 1); if (b.s > H.from - 5) name.power.value = Math.min(1, name.power.value + b.dt / 1.3); name.level.value = 0.62 + 0.38 * on; sign.set((0.45 * here + 0.4 * on) * name.power.value)
      const by = smooth(7, 3.5, Math.abs(b.s - (mid - 10))); for (const f of [...fat, weights]) { if (by > 0.2 || on > 0.4) f.power.value = Math.min(1, f.power.value + b.dt / 0.8); f.level.value = 0.45 + 0.55 * Math.max(on, by) } flows.power.value = damp(flows.power.value, Math.max(on, 0.25 + 0.6 * by), 2, b.dt); sort.set(0.2 + 0.7 * Math.max(on, by))
      const m = face.material as THREE.MeshStandardMaterial; m.emissiveIntensity = 0.08 + 0.30 * Math.max(on, by); hand.rotation.z = -2.2 + 4.0 * (0.5 + 0.5 * wander(b.time * (0.35 + on), 5))
      const f = Math.max(on, 0.6 * (0.85 + 0.2 * Math.sin(b.time * 1.7))); own.set(f); socket.color.setRGB(0.3 + 5.5 * f, 0.2 + 3.0 * f, 0.1 + 1.0 * f)
      if (open >= 0) open += b.dt
      for (const k of bulbs) { const goal = open < 0 ? (k.on === 0.5 ? 0.5 : 0) : open > 0.3 + Math.abs(k.s - mid) * 0.16 ? 1 : k.on; if (goal === 1 && k.on < 1 && k.on !== 0.999) { k.on = 1; this.cue('bulb', this.at(k.s, Y + 2.8, -7), 0.8) } const v = k.on * k.f.update(b.time, b.dt); k.l.set(v); k.k.color.setRGB(0.05 + 7 * v, 0.04 + 4.2 * v, 0.02 + 1.7 * v) }
    })
    this.stations.push({
      id: 'market', s: mid, target: this.at(mid, Y + 1.2, -3.2), wake: () => { wanted = 1; this.cue('scale', this.at(mid, Y + 3, Z), 1) },
      shot: (narrow) => narrow ? this.view(mid - 0.2, Y + 3.0, Z, 10.4)(true) : { position: this.at(mid + 6.0, Y + 3.3, 13.4), target: this.at(mid + 5.3, Y + 2.95, Z), fov: 45 },
      after: { begin: () => { open = 0 }, look: this.at(mid, Y + 4, -8), seconds: 5.6, shot: (narrow) => narrow ? { position: this.at(mid + 1.6, Y + 3.6, 16), target: this.at(mid + 1.6, Y + 2.2, -8), fov: 46 } : { position: this.at(mid - 2.5, Y + 3.0, 14.5), target: this.at(mid + 0.4, Y + 3.4, -8), fov: 46 } },
    })
    void CORAL
  }
  update(b: Beat) { super.update(b); if (!this.group.visible) world.uRain.value.x = 0 }
}
