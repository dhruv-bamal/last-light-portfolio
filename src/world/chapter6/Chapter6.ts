import * as THREE from 'three'
import { clamp, damp, lerp, rng, smooth, TAU, wander } from '../../core/math'
import type { Steps } from '../../core/steps'
import type { Stage } from '../../engine/Stage'
import type { Air } from '../../fx/Air'
import { band, Confetti, Crowd, gold, ribbon, Seats, spot, TALL, Trophy, wall } from '../../fx/arena'
import { Panes } from '../../fx/city'
import { display } from '../../fx/data'
import { beam, Flicker } from '../../fx/effects'
import { Glazing, Monitors, Pools, Troffers } from '../../fx/office'
import { Chapter, flat, type OnCue } from '../Chapter'
import { title } from '../chapter4/displays'
import { door } from '../chapter5/door'
import { GOLDEN } from '../chapter5/build'
import { LEVEL } from '../chapter5/layout'
import { Batch, box, cylinder, lathe, ring, sphere } from '../geometry'
import { HALF } from '../kit'
import type { Path } from '../path'
import { BACK6, banners, buildArena, leaf, SCREEN, type Set6, TEAM } from './build'
import { BOWL, FIRST, FLOOR, GATE6, HOLE, SECOND, STAGE, TUNNEL, WAY_OUT } from './layout'
import { awake } from './moods'
import { prize } from './prize'

const F = FLOOR, L = LEVEL, PI = Math.PI, C = BOWL.s, HONEY = 0xffc06a, MOON = 0xa8c8d8
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** Chapter 6 as it lives: a hall that was built for one evening, and the light that is still in the middle of it. */
export class Chapter6 extends Chapter {
  /** Everything behind the doors. */
  private hall = new THREE.Group()
  /** The middle of the bowl, at the height of the floor. */
  private middle!: THREE.Matrix4
  /** 0 asleep, 1 once the trophy stands, and 0..1 how far the hall has come after that. */
  private lit = 0
  private glory = 0
  /** Seconds since it was woken, and since the hall followed; below zero not yet. */
  private since = -1
  private began = -1

  constructor(stage: Stage, path: Path, air: Air, cue: OnCue) {
    super(stage, path, air, cue, (b) => b.s > 598 && b.s < 800)
  }
  *work(): Steps {
    const { stage, path } = this
    const set = yield* buildArena(stage.materials, path)
    this.middle = path.frame(C, F, BOWL.d)
    this.group.add(set.front, this.hall)
    this.hall.name = 'hall'; this.hall.add(set.group)
    this.updaters.push((b) => {
      this.hall.visible = b.s > 614 && b.s < 790
      if (this.since >= 0) this.since += b.dt
      if (this.began >= 0) this.began += b.dt
      this.lit = this.since < 0 ? 0 : smooth(1.2, 3.4, this.since); this.glory = this.began < 0 ? 0 : smooth(0, 5, this.began)
    })
    this.doors()
    yield
    this.passage()
    yield
    this.light()
    yield
    this.seats(set)
    yield
    this.screens(set)
    yield
    this.heads()
    yield
    this.watcher()
    yield
    this.runway()
    yield
    this.steps()
    yield
    this.trophy(set)
    yield
    this.cloth()
    yield
    this.outside(set)
    yield
    this.leave(set)
    yield
    this.finish()
  }

  /** From out on the terrace only the passage can still be seen. The bowl behind it does not need to be drawn any more. */
  private leave(set: Set6) {
    const bowl = new THREE.Group(), from = this.at(729, 0, 0), along = this.at(730, 0, 0).sub(from), box3 = new THREE.Box3(), p = V(0, 0, 0); bowl.name = 'bowl'
    const behind = (o: THREE.Object3D) => { box3.setFromObject(o); for (const x of [box3.min.x, box3.max.x]) for (const z of [box3.min.z, box3.max.z]) if (p.set(x, 0, z).sub(from).dot(along) > 0) return false; return true }
    for (const o of [...this.hall.children]) if (o !== set.group && o.name !== 'zone 704') bowl.add(o)
    for (const o of [...set.group.children]) if (behind(o)) bowl.add(o)
    this.hall.add(bowl); this.updaters.push((b) => { bowl.visible = b.s < 747.4 })
  }

  // ── Small helpers ──
  private into<T extends THREE.Object3D>(g: THREE.Object3D, o: T, s: number, y: number, d: number, ry = 0, rx = 0, rz = 0) { o.applyMatrix4(this.path.frame(s, y, d, ry, rx, rz)); g.add(o); return o }
  /** Placed from the middle of the bowl instead of along the way. */
  private round<T extends THREE.Object3D>(o: T, m?: THREE.Matrix4) { o.applyMatrix4(m ? this.middle.clone().multiply(m) : this.middle); this.hall.add(o); return o }
  private spot(x: number, y: number, z: number) { return V(x, y, z).applyMatrix4(this.middle) }
  private loose(build: (b: Batch) => void) { const b = new Batch(this.stage.materials.all); build(b); const g = b.build(); g.traverse((o) => { o.name = '' }); return g }
  private glowing(g: THREE.BufferGeometry) { const m = new THREE.MeshBasicMaterial(); return { mesh: new THREE.Mesh(g, m), color: m.color } }
  private zone(from: number, to: number) { const g = new THREE.Group(); g.name = `zone ${from}`; this.hall.add(g); this.updaters.push((b) => { g.visible = b.s > from && b.s < to }); return g }
  private power(m: THREE.Mesh) { return (m.material as THREE.ShaderMaterial).uniforms.uPower! }

  /** Two heavy leaves that slide into the walls when somebody comes, and let the gold out. */
  private doors() {
    const leaves = [-1, 1].map((e) => { const g = this.loose((b) => leaf((m, geo, x, y, z, tint, rz) => { b.add(m, geo, new THREE.Matrix4().makeRotationZ(rz ?? 0).setPosition(x, y, z), { s: 0, tint }) }, e)); g.matrixAutoUpdate = false; this.group.add(g); return { g, e } })
    let speed = 0, was = false
    this.updaters.push((b) => {
      const want = b.s > 628.6 && b.s < 645.5; if (want !== was) { was = want; this.cue('door', this.at(TUNNEL.from, L + 1.6, 0), 1) }
      speed = damp(speed, want ? (1 - door.open) * 1.1 + 0.12 : -(door.open * 1.1 + 0.12), 2.2, b.dt); door.open = clamp(door.open + speed * b.dt); if (door.open === 0 || door.open === 1) speed = 0
      for (const { g, e } of leaves) g.matrix.copy(this.path.frame(TUNNEL.from, L, e * (1.155 + door.open * 2.24)))
    })
  }

  /** The tunnel: a few tired lamps, and a line on the wall that still shows the way. */
  private passage() {
    const zone = this.zone(612, 704), marks = new Troffers(Array.from({ length: 14 }, (_, i) => ({ m: this.path.frame(638.1 + i * 1.1, L + 1.10, BACK6.tunnel + 0.075), w: 0.74, h: 0.05, kind: 1, hue: HONEY })))
    const spots = [640.4, 645.9, 651.4], tubes = new Troffers(spots.flatMap((s) => [-0.6, 5.4, 11.4].map((d) => ({ m: this.path.frame(s, TUNNEL.ceil - 0.43, d, HALF, HALF), w: 1.5, h: 0.16, kind: 1, hue: 0xffdcae })))), lamps = spots.map((s) => this.lamp(s, L + 2.8, -0.3, 0xffd2a0, 24, 8, 0, 0)), bad = spots.map((_, i) => new Flicker(910 + i, [0.10, 0.5, 0.04][i]!))
    const pools = new Pools(spots.flatMap((s) => [5.4, 11.4].map((d) => ({ m: this.path.frame(s, L + 0.02, d, 0, -HALF), w: 5, h: 6, kind: 1, hue: 0xffdcae })))); zone.add(marks.mesh, tubes.mesh, pools.mesh)
    // Light from the hall falls in, and the dust in it can be seen.
    const flood = beam(15, 1.9, 1.1, GOLDEN, 0.20, 0.62); this.into(zone, flood, 653.4, L + 1.7, 0, 0, 0, -HALF); const mouth = this.lamp(652.2, L + 2.4, -0.6, GOLDEN, 60, 11, 0, 0)
    this.updaters.push((b) => {
      if (!zone.visible) return
      marks.level.forEach((_, i) => { marks.level[i] = 0.16 + 1.1 * Math.max(0, Math.sin(b.time * 2.4 - i * 0.62)) ** 6 }); marks.update()
      bad.forEach((f, i) => { const v = f.update(b.time, b.dt) * [0.8, 0.45, 0.75][i]!; lamps[i]!.set(v); for (let j = 0; j < 3; j++) tubes.level[i * 3 + j] = v * (j ? 0.6 : 1); for (let j = 0; j < 2; j++) pools.level[i * 2 + j] = v }); tubes.update(); pools.update()
      const v = 0.8 + 0.2 * wander(b.time * 0.7, 41) + 0.5 * this.lit; mouth.set(v); this.power(flood).value = 0.17 * v
    })
  }

  /** What there is of light in the hall: the night through holes in the roof, and the gold from the middle. */
  private light() {
    const sky = new THREE.Mesh(new THREE.CircleGeometry(64, 48), flat('void main() { float c = texture2D(uNoise, vPlace.xz * 0.012 + uTime * 0.0016).r * 0.6 + texture2D(uNoise, vPlace.xz * 0.034 - uTime * 0.002).g * 0.4; gl_FragColor = vec4(mix(vec3(0.030, 0.050, 0.072), vec3(0.155, 0.195, 0.225), smoothstep(0.35, 0.72, c)), 1.0); }')); this.round(sky, new THREE.Matrix4().makeRotationX(HALF).setPosition(0, 34, 0)); this.updaters.push((b) => { sky.visible = b.s < 740 })
    const shafts = [[0, 28, 0, 28, 5.2, 7.0, 0, 0.15], [-20, 26.5, -13, 28, 2.2, 5.0, 0.22, 0.20], [6, 26.6, -23, 28, 2.4, 5.2, -0.10, 0.20], [21, 26.5, -12, 29, 2.0, 4.6, -0.24, 0.17]].map(([x, y, z, long, top, end, tilt, p]) => { const m = beam(long!, top!, end!, MOON, p!); this.round(m, new THREE.Matrix4().makeRotationZ(tilt!).setPosition(x!, y!, z!)); return { m, p: p! } })
    // A second shaft, from the trophy up through the roof. Nobody outside is left to see it.
    const up = beam(27, 1.25, 2.3, GOLDEN, 0); this.round(up, new THREE.Matrix4().makeRotationX(PI).setPosition(0, STAGE.y - F + 1.55 + 2.7 * TALL, 0))
    const high = this.lamp(C, F + 13, BOWL.d + 1, GOLDEN, 560, 64, 0, 0), low = this.lamp(C, F + 5.6, BOWL.d + 2.8, 0xffb858, 74, 12, 0, 0), cold = [this.lamp(C - 17, F + 9, -9, MOON, 170, 22, 0, 0), this.lamp(C + 15, F + 9, -9, MOON, 150, 22, 0, 0)], below = [709.6, 716.6, 722.0].map((s, i) => { const g = this.glowing(new THREE.CircleGeometry(0.085, 18)); this.into(this.hall, g.mesh, s, F - 1.75, -8.10); return { g, lamp: this.lamp(s, F - 1.9, -7.2, 0xff9a48, 30, 9, 1.5, 0), bad: new Flicker(980 + i, [0.05, 0.4, 0.05][i]!) } })
    gold.uGoldAt.value.copy(this.spot(0, 8.5, 0))
    this.updaters.push((b) => {
      if (!this.hall.visible) return
      const flick = 0.88 + 0.12 * wander(b.time * 1.1, 77), rest = 0.42 * flick * (1 - this.lit), k = rest + 0.62 * this.lit + 0.38 * this.glory; gold.uGold.value = k
      high.set(k); low.set(0.34 * flick * (1 - this.lit) + 0.9 * this.lit); for (const l of cold) l.set(0.8 - 0.35 * this.glory); for (const w of below) { const v = w.bad.update(b.time, b.dt); w.lamp.set(v); w.g.color.setRGB(0.1 + 4.5 * v, 0.06 + 2.4 * v, 0.03 + 0.8 * v) }
      shafts.forEach(({ m, p }) => { this.power(m).value = p * (0.9 + 0.1 * wander(b.time * 0.3, p * 90)) }); this.power(up).value = 0.34 * this.lit + 0.36 * this.glory
      for (const { mood, asleep } of awake) { mood.keyPower = asleep.keyPower * (1 + 0.55 * this.lit + 0.35 * this.glory); mood.ambient = asleep.ambient * (1 + 0.16 * this.glory); mood.bloom = asleep.bloom + 0.05 * this.lit; mood.haze = asleep.haze! + 0.25 * this.glory }
    })
  }

  /** Five thousand empty seats, and a small light in each. */
  private seats(set: Set6) {
    const seats = new Seats(set.seats), crowd = new Crowd(set.crowd, this.spot(0, 2, 0)), size = new THREE.Vector2(); this.hall.add(seats.mesh, crowd.points); this.stage.unmirrored.push(seats.mesh)
    const rooms = new Panes(set.rooms), own = Float32Array.from(rooms.level), bad = set.rooms.map((_, i) => (i % 6 === 1 ? new Flicker(930 + i, 0.3) : null)); this.hall.add(rooms.mesh); this.stage.unmirrored.push(rooms.mesh)
    this.updaters.push((b) => {
      if (!this.hall.visible) return
      crowd.points.visible = this.began >= 0; crowd.wave.value = Math.max(0, this.began - 0.7) * 11; crowd.level.value = 0.45 + 0.55 * smooth(30, 8, this.began); crowd.size.value = this.stage.renderer.getDrawingBufferSize(size).y / Math.tan(THREE.MathUtils.degToRad(b.camera.fov / 2))
      bad.forEach((f, i) => { if (f) rooms.level[i] = own[i]! * f.update(b.time, b.dt) }); rooms.update()
    })
  }

  /** Every screen in the hall says the same few words, all of them from the résumé. */
  private screens(set: Set6) {
    const S = SCREEN, big = wall(S.w, S.h, prize.place, prize.event); this.into(this.hall, big.mesh, C, S.y, S.d)
    const words = band(prize.shown), edge = ribbon(BOWL.upper - 0.06, 1.15, PI + 0.07, TAU - 0.07, words, { speed: 0.55, pitch: 0.085, dead: 0.06 }); this.round(edge.mesh, new THREE.Matrix4().setPosition(0, 10.45, 0))
    const board = ribbon(BOWL.floor - 0.13, 0.78, PI + 0.03, TAU - 0.03, words, { speed: -0.35, pitch: 0.06, dead: 0.30 }); this.round(board.mesh, new THREE.Matrix4().setPosition(0, 0.62, 0))
    // A ring of screens around the opening in the roof. One of its cables has given up.
    const halo = new THREE.Group(), ringed = ribbon(6.6, 1.5, 0, TAU, band([prize.place, prize.event]), { speed: 0.35, pitch: 0.075, out: true, dead: 0.05 }), steel = this.loose((b) => { const s = 0; for (const y of [-0.86, 0.86]) b.add('dark', ring(6.5, 0.34, 0.12, 72), new THREE.Matrix4().setPosition(0, y, 0), { s, tint: 0x8a9092 }); b.add('dark', lathe([[6.36, 0.8], [6.36, -0.8]], 72), new THREE.Matrix4(), { s, tint: 0x5a6062 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; if (i !== 1) b.add('steel', cylinder(0.022, 13, 6, 0), new THREE.Matrix4().setPosition(Math.cos(a) * 6.5, 7.3, Math.sin(a) * 6.5), { s }) } })
    halo.add(ringed.mesh, steel); this.round(halo, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.075, 0, -0.06)).setPosition(0, 17, 0))
    const pods = new Monitors(set.screens), own = set.screens.map((_, i) => ({ f: new Flicker(950 + i, 0.25), idle: i % 4 === 0 || i === set.screens.length - 1 ? 0.55 : 0.0 })); this.hall.add(pods.mesh)
    this.updaters.push((b) => {
      if (!this.hall.visible) return
      const g = this.began; big.power.value = g < 0 ? 0 : clamp((g - 1.0) / 2.4); edge.power.value = g < 0 ? 0 : clamp((g - 1.6) / 2.2); board.power.value = g < 0 ? 0 : clamp((g - 0.5) / 2.0); ringed.power.value = g < 0 ? 0 : clamp((g - 0.8) / 1.8)
      own.forEach((o, i) => { pods.level[i] = o.f.update(b.time, b.dt) * Math.max(o.idle, g < 0 ? 0 : smooth(0.4 + (i % 7) * 0.3, 1.2 + (i % 7) * 0.3, g)) }); pods.update()
    })
  }

  /** Moving lights under the roof. Two never stopped; the others were only waiting. */
  private heads() {
    const heads = Array.from({ length: 8 }, (_, i) => {
      const a = PI - 0.06 + (i / 7) * (PI + 0.12), from = this.spot(Math.cos(a) * 17.5, 24.7, Math.sin(a) * 17.5), body = this.loose((b) => { b.add('dark', cylinder(0.30, 0.62, 18, 0.05, 0.36), new THREE.Matrix4().setPosition(0, 0.1, 0), { s: 0, tint: 0x9a9ea0 }) }), cone = beam(1, 0.012, 0.062, i % 2 ? 0xffd9a0 : GOLDEN, 0), disc = spot(i % 2 ? 0xffdca8 : 0xffc068), lens = this.glows.add(from.clone(), 2.6, 0xffd090, 0)
      cone.matrixAutoUpdate = body.matrixAutoUpdate = disc.mesh.matrixAutoUpdate = false; this.hall.add(body, cone, disc.mesh); (cone.material as THREE.ShaderMaterial).uniforms.uLength!.value = 1
      return { a, from, body, cone, disc, lens, to: this.spot(Math.cos(a) * 9, 0, Math.sin(a) * 9 + 3), on: 0, idle: i === 2 || i === 5 ? 0.34 : 0, said: false }
    })
    const down = V(0, -1, 0), way = V(0, 0, 0), turn = new THREE.Quaternion(), goal = V(0, 0, 0), size = V(1, 1, 1), hit = V(0, 0, 0), one = V(1, 1, 1), m = new THREE.Matrix4(), back = this.middle.clone().invert(), cup = this.spot(0, 4.4, 0)
    this.updaters.push((b) => {
      if (!this.hall.visible) { for (const h of heads) this.glows.level[h.lens] = 0; return }
      heads.forEach((h, i) => {
        const g = this.began - 0.5 - i * 0.22, t = b.time * 0.16 + i * 1.9; if (g > 0 && !h.said) { h.said = true; this.cue('relay', h.from, 0.8) }
        // First they swing across the hall, then all of them find the trophy, and in the end they wander again.
        const meet = this.began < 0 ? 0 : smooth(2.4, 4.4, this.began) * smooth(13, 9, this.began); goal.copy(this.spot(Math.cos(h.a + wander(t, i) * 1.1) * (7 + 6 * wander(t * 0.8, i + 20)), 0, Math.sin(h.a + wander(t, i) * 1.1) * 8 + 3 * wander(t * 0.7, i + 40))).lerp(cup, meet)
        h.to.lerp(goal, 1 - Math.exp(-b.dt * (this.began >= 0 && this.began < 12 ? 2.2 : 0.7))); h.on = damp(h.on, g > 0 ? lerp(0.75, 1, meet) : h.idle, 5, b.dt)
        way.copy(h.to).sub(h.from); const long = way.length(); way.divideScalar(long); turn.setFromUnitVectors(down, way); h.body.matrix.compose(h.from, turn, one)
        const y = F + 0.03, reach = (y - h.from.y) / way.y; hit.copy(h.from).addScaledVector(way, reach); const local = goal.copy(hit).applyMatrix4(back), inside = Math.hypot(local.x, local.z) < STAGE.radius - 0.4; if (inside) hit.addScaledVector(way, -(STAGE.y - F) / -way.y)
        const far = reach * 1.06; h.cone.matrix.compose(h.from, turn, size.set(far, far, far)); this.power(h.cone).value = h.on * 0.16; const w = reach * 0.13; h.disc.mesh.matrix.copy(m.compose(hit, new THREE.Quaternion(), size.set(w / Math.max(0.5, -way.y), 1, w / Math.max(0.5, -way.y)))); h.disc.power.value = h.on * (inside && meet > 0.5 ? 0.10 : 0.26); this.glows.level[h.lens] = h.on * 1.5
      })
    })
  }

  /** A camera on four cables. It was left running, and here is something to film at last. */
  private watcher() {
    const body = this.loose((b) => { const o = { s: 0, tint: 0x8a9092 }; b.add('dark', box(0.52, 0.16, 0.52, 0.04), new THREE.Matrix4().setPosition(0, 0.34, 0), o); b.add('dark', cylinder(0.05, 0.30, 12, 0), new THREE.Matrix4().setPosition(0, 0.16, 0), o); for (const x of [-0.2, 0.2]) b.add('dark', box(0.03, 0.34, 0.10, 0.008), new THREE.Matrix4().setPosition(x, -0.04, 0), o); b.add('metal', box(0.44, 0.03, 0.10, 0.006), new THREE.Matrix4().setPosition(0, 0.12, 0), o) })
    const head = this.loose((b) => { const o = { s: 0, tint: 0xa8acaa }; b.add('dark', box(0.30, 0.24, 0.46, 0.03), new THREE.Matrix4(), o); b.add('dark', cylinder(0.095, 0.20, 22, 0.012, 0.115), new THREE.Matrix4().makeRotationX(HALF).setPosition(0, 0, 0.32), o); b.add('steel', cylinder(0.08, 0.01, 22, 0), new THREE.Matrix4().makeRotationX(HALF).setPosition(0, 0, 0.425), { s: 0, tint: 0x4a6a80 }) }), eye = this.glowing(sphere(0.022, 10, 8)); eye.mesh.position.set(0.10, 0.15, 0.20); head.add(eye.mesh)
    const rig = new THREE.Group(); rig.add(body, head); this.hall.add(rig); const wires = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 5, 1, true), new THREE.MeshBasicMaterial({ color: 0x20262a }), 4); wires.frustumCulled = false; this.hall.add(wires); this.stage.unmirrored.push(wires)
    const posts = [PI + 0.35, PI + 1.05, TAU - 1.05, TAU - 0.35].map((a) => this.spot(Math.cos(a) * 36.4, 21.5, Math.sin(a) * 36.4)), at = this.at(C - 9, F + 8.4, -7.5), want = V(0, 0, 0), top = V(0, 0, 0), d = V(0, 0, 0), q = new THREE.Quaternion(), up = V(0, 1, 0), m = new THREE.Matrix4(), look = V(0, 0, 0).copy(at)
    let hum = 0
    this.updaters.push((b) => {
      if (!this.hall.visible) return
      want.copy(this.at(clamp(b.s + 3.6, C - 21, C + 17), F + 7.4 + wander(b.time * 0.25, 3) * 0.5 + Math.max(0, b.y - F - 1) * 0.35, -7.0 + wander(b.time * 0.2, 9) * 0.8)); const before = at.distanceTo(want); at.lerp(want, 1 - Math.exp(-b.dt * 0.75)); hum += b.dt; if (before > 2.2 && hum > 2.4) { hum = 0; this.cue('servo', at, 0.9) }
      rig.position.copy(at); look.lerp(d.copy(b.body).setY(b.body.y + 0.8), 1 - Math.exp(-b.dt * 3)); d.copy(look).sub(at); rig.rotation.y = Math.atan2(d.x, d.z); head.position.y = -0.10; head.rotation.x = Math.atan2(-d.y, Math.hypot(d.x, d.z)); const on = Math.sin(b.time * 2.2) > -0.2; eye.color.setRGB(on ? 5 : 0.3, on ? 0.35 : 0.03, on ? 0.25 : 0.02)
      top.copy(at).setY(at.y + 0.42); posts.forEach((p, i) => { d.copy(p).sub(top); const long = d.length(); q.setFromUnitVectors(up, d.divideScalar(long)); wires.setMatrixAt(i, m.compose(want.copy(p).add(top).multiplyScalar(0.5), q, new THREE.Vector3(1, long, 1))) }); wires.instanceMatrix.needsUpdate = true
    })
  }

  /** Lamps in the floor along the way: each one notices the robot, and passes it on. */
  private runway() {
    const list = [...Array.from({ length: 10 }, (_, i) => 669.6 + i * 1.3), ...Array.from({ length: 5 }, (_, i) => STAGE.to + STAGE.ramp + 0.5 + i * 1.3)].filter((s) => s < HOLE.from - 0.3).flatMap((s) => [-1.62, 1.62].map((d) => ({ s, d })))
    const studs = new THREE.InstancedMesh(cylinder(0.085, 0.035, 16, 0.008), new THREE.MeshBasicMaterial(), list.length), color = new THREE.Color(), flares = list.map((l) => this.glows.add(this.at(l.s, F + 0.06, l.d), 0.95, HONEY, 0)), level = list.map(() => 0); studs.frustumCulled = false
    list.forEach((l, i) => studs.setMatrixAt(i, this.path.frame(l.s, F + 0.014, l.d))); this.hall.add(studs)
    this.updaters.push((b) => {
      if (!this.hall.visible) { for (const f of flares) this.glows.level[f] = 0; return }
      list.forEach((l, i) => { const ahead = l.s - b.s, near = b.y < F + 4 && ahead < 4.2 && ahead > -6 ? smooth(4.2, 2.6, ahead) * smooth(-6, -2, ahead) : 0, chase = this.lit * 0.55 * Math.max(0, Math.sin(b.time * 2.6 - (l.s < C ? l.s : 2 * C - l.s) * 0.75)) ** 4; level[i] = damp(level[i]!, Math.max(0.07, near, chase), 7, b.dt); const v = level[i]!; studs.setColorAt(i, color.setRGB(0.05 + 4.2 * v, 0.04 + 2.7 * v, 0.03 + 1.1 * v)); this.glows.level[flares[i]!] = v * 0.8 })
      studs.instanceColor!.needsUpdate = true
    })
  }

  /** Two screens beside the way, one for each step before the last. */
  private steps() {
    const signs = [FIRST, SECOND].map((s, i) => {
      const d = display(4.3, 0.70, title(prize.steps[i]!, 4.3, 0.70), { ink: 0xfff0d8, accent: 0xffc46a, back: 0.9, seed: i + 3 }); this.into(this.hall, d.mesh, s, F + 3.0, -3.42); const disc = spot(HONEY); this.into(this.hall, disc.mesh, s, F + 0.02, 0); return { d, disc, s, i, lamp: this.lamp(s, F + 2.4, -1.9, HONEY, 26, 7, 0, 0), age: -1 }
    })
    this.updaters.push((b) => {
      if (!this.hall.visible) return
      for (const k of signs) {
        if (k.age < 0 && Math.abs(b.s - k.s) < 1.7 && b.y < F + 4) { k.age = 0; this.cue('step', this.at(k.s, F + 3, -3.4), k.i) } if (k.age >= 0) k.age += b.dt
        const on = k.age < 0 ? 0 : 1; k.d.power.value = on ? Math.min(1, k.age / 0.7) : 0; k.d.level.value = 0.85 + 0.15 * Math.sin(b.time * 1.7 + k.i); k.lamp.set(on * smooth(0.1, 0.8, k.age))
        const q = k.age < 0 ? 0 : k.age / 1.5, w = 1.2 + 6.5 * smooth(0, 1, q); k.disc.mesh.scale.setScalar(w); k.disc.power.value = q > 0 && q < 1 ? 0.75 * (1 - q) ** 1.6 : 0
      }
    })
  }

  // ── The trophy ──
  private trophy(set: Set6) {
    const foot = STAGE.y - F + 1.55, cup = new Trophy(this.middle), size = new THREE.Vector2(), cupAt = new THREE.Matrix4().setPosition(0, foot, 0); cup.lift = foot
    this.round(cup.group, cupAt); this.hall.add(cup.dust)
    const text = ribbon(2.3, 0.40, 0, TAU, band([prize.event, prize.venue], 64), { speed: 0.42, pitch: 0.012, out: true, dead: 0, clear: true, tint: 0xffd08a }); this.round(text.mesh, new THREE.Matrix4().setPosition(0, foot + 1.02, 0)); text.mesh.renderOrder = 8
    const cone = beam(6.0, 0.62, 2.35, GOLDEN, 0); this.round(cone, new THREE.Matrix4().makeRotationX(PI).setPosition(0, STAGE.y - F + 1.1, 0))
    const disc = this.glowing(new THREE.CircleGeometry(0.56, 40).rotateX(-HALF)); this.round(disc.mesh, new THREE.Matrix4().setPosition(0, STAGE.y - F + 1.10, 0)); const rim = this.glowing(lathe([[7.03, 0.40], [7.03, 0.52]], 120)); this.round(rim.mesh)
    const flare = this.glows.add(this.spot(0, foot + 1.9 * TALL, 0), 13, GOLDEN, 0), fronts = [-3.4, 3.4].map((x) => this.lamp(C + x, F + 4.6, BOWL.d + 4.2, HONEY, 44, 9, 0, 0))
    const paper = new Confetti(set.confetti, (() => { const r = rng(23); return Array.from({ length: 900 }, () => { const a = r() * TAU, q = r() ** 0.6 * 15; return this.spot(Math.cos(a) * q, 0, Math.sin(a) * q * 0.9 + 1.5) }) })(), F + 0.9, 15); this.hall.add(paper.mesh); this.stage.unmirrored.push(paper.mesh)
    this.updaters.push((b) => {
      if (!this.hall.visible) { this.glows.level[flare] = 0; return }
      // What is left of it while nobody is there: a few slices, a flicker, enough to be seen from the gallery.
      const t = this.since, memory = 0.36 + 0.13 * wander(b.time * 1.7, 5) + 0.05 * wander(b.time * 7, 8); cup.size.value = this.stage.renderer.getDrawingBufferSize(size).y / Math.tan(THREE.MathUtils.degToRad(b.camera.fov / 2))
      cup.way.value = t < 0 ? 0 : clamp(t / 3.4); cup.dust.visible = t >= 0 && t < 3.6; cup.built.value = t < 0 ? 1 : t < 0.5 ? 1 - smooth(0, 0.4, t) : smooth(0.9, 3.5, t); cup.power.value = t < 0 ? memory : t < 0.5 ? memory : 0.55 + 0.45 * smooth(2.0, 3.8, t) - 0.02 * wander(b.time * 3, 6)
      cup.group.rotation.y += b.dt * lerp(0.10, 0.42, this.lit); text.power.value = this.lit; const k = Math.max(0.24 * (0.8 + 0.4 * memory), this.lit); this.power(cone).value = 0.20 * k; disc.color.setRGB(0.2 + 4.4 * k, 0.1 + 2.7 * k, 0.05 + 0.9 * k); const e = Math.max(0.18, this.lit * 0.8 + 0.25 * this.glory); rim.color.setRGB(3.6 * e, 2.1 * e, 0.75 * e)
      this.glows.level[flare] = 0.05 * k + 0.12 * this.lit; for (const l of fronts) l.set(this.lit * 0.75); paper.fall.value = this.began < 0 ? 0 : smooth(0.4, 1.4, this.began) * lerp(1, 0.07, smooth(9, 24, this.began))
    })
    const look = this.spot(0, foot + 1.8 * TALL, 0)
    // Over the table for two, once there is light again.
    const team = display(2.6, 0.42, title(prize.team, 2.6, 0.42), { ink: 0xfff0d8, accent: 0xffc46a, back: 0.9, seed: 9 }), desk = this.lamp(TEAM.s, STAGE.y + 1.9, TEAM.d + 0.5, HONEY, 16, 5, 0, 0); this.into(this.hall, team.mesh, TEAM.s - 0.44 * Math.sin(TEAM.ry), STAGE.y + 2.12, TEAM.d - 0.44 * Math.cos(TEAM.ry), TEAM.ry)
    this.updaters.push((b) => { const k = this.began < 0 ? smooth(3.6, 4.6, this.since) : 1; team.power.value = k; team.level.value = 0.9 + 0.1 * Math.sin(b.time * 1.3); desk.set(0.8 * k) })
    this.stations.push({
      id: 'award', s: C, reach: 2.6, target: look, wake: () => { if (this.since < 0) { this.since = 0; this.cue('gather', look, 1) } },
      shot: (narrow) => narrow ? { position: this.at(C, F + 3.7, 13.4), target: this.at(C, F - 0.9, BOWL.d), fov: 42 } : { position: this.at(C + 3.9, F + 3.3, 9.6), target: this.at(C + 3.1, F + 3.9, BOWL.d), fov: 42 },
      after: { begin: () => { this.began = 0; this.cue('glory', this.at(C, F + 6, -8), 1) }, look: this.at(C - 3, F + 9, -12), seconds: 9.5, shot: (narrow) => narrow ? { position: this.at(C, F + 7.0, 27), target: this.at(C, F + 8.6, -14), fov: 50 } : { position: this.at(C - 3.4, F + 5.4, 23), target: this.at(C + 0.3, F + 8.4, -14), fov: 56 } },
    })
  }

  /** Long banners from the edge of the upper stand. */
  private cloth() {
    const r = rng(616), made = new Batch(this.stage.materials.all)
    for (const { a, long, tint } of banners(r)) {
      const thread = tint === 0x8a6630 ? 0x4a2c1c : 0xc89a4c, piece = (flat: THREE.BufferGeometry, y: number, z: number, color: number) => { const g = flat.toNonIndexed(), p = g.getAttribute('position'), wear = new Float32Array(p.count); for (let i = 0; i < p.count; i++) wear[i] = clamp(-(p.getY(i) + y) / long) ** 1.3 * 0.9; g.setAttribute('aWear', new THREE.BufferAttribute(wear, 1)); made.add('cloth', g, this.middle.clone().multiply(new THREE.Matrix4().makeRotationY(-a)).multiply(new THREE.Matrix4().setPosition(BOWL.upper - 0.34 - z, 9.7 + y, 0)).multiply(new THREE.Matrix4().makeRotationY(-HALF)), { s: C + Math.cos(a) * 37, tint: color, layer: 'far' }) }
      piece(new THREE.PlaneGeometry(2.0, long, 4, 14), -long / 2, 0, tint); for (const x of [-0.84, 0.84]) piece(new THREE.PlaneGeometry(0.07, long * 0.98, 1, 14).translate(x, 0, 0), -long / 2, 0.03, thread); for (const [h, at] of [[0.20, 0.80], [0.06, 0.845], [0.06, 0.875]] as const) piece(new THREE.PlaneGeometry(1.6, h, 4, 1), -long * at, 0.035, thread)
      const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const q = (i / 10) * TAU + HALF, k = i % 2 ? 0.24 : 0.58; star[i ? 'lineTo' : 'moveTo'](Math.cos(q) * k, Math.sin(q) * k) } piece(new THREE.ShapeGeometry(star), -long * 0.33, 0.045, thread)
    }
    this.hall.add(made.build())
  }

  /** Evening behind the last openings, and the wind that comes with it. */
  private outside(set: Set6) {
    const zone = this.zone(704, 790), panes = new Glazing(set.glass); zone.add(panes.mesh); this.stage.unmirrored.push(panes.mesh)
    const n = 5, each = (GATE6 - WAY_OUT.from) / n, rays = Array.from({ length: n }, (_, i) => { const m = beam(9.5, 0.95, 1.5, 0xff9a50, 0.24, 0.5); this.into(zone, m, WAY_OUT.from + (i + 0.5) * each, L + 2.9, BACK6.out - 0.5, 0, -1.02); return m }), pools = new Pools(Array.from({ length: n }, (_, i) => ({ m: this.path.frame(WAY_OUT.from + (i + 0.5) * each, L + 0.02, 1.0, 0, -HALF), w: 3.4, h: 6.5, kind: 1, hue: 0xff9448, level: 5 }))); zone.add(pools.mesh); pools.update()
    const lamps = [[735.0, 34], [740.4, 44], [746.2, 100]].map(([s, p]) => this.lamp(s!, L + 2.5, s! > 745 ? 0.4 : -1.2, 0xff9048, p!, 11, 0, 0)), flood = beam(13, 1.6, 2.2, 0xffa050, 0.3, 0.7); this.into(zone, flood, GATE6 + 1, L + 1.8, 0, 0, 0, -HALF); let next = 0
    this.updaters.push((b) => {
      if (!zone.visible) return
      const v = 0.9 + 0.1 * wander(b.time * 0.4, 12); for (const l of lamps) l.set(v); rays.forEach((m, i) => { this.power(m).value = 0.22 * v * (0.8 + 0.2 * wander(b.time * 0.5, i)) }); this.power(flood).value = 0.30 * v
      next -= b.dt; if (next < 0 && b.s > 722) { next = 0.16; const from = this.at(GATE6 - 0.3 - Math.random() * 3, L + 0.1 + Math.random() * 1.6, -2.4 + Math.random() * 5), to = this.at(GATE6 - 12, L + 1, 0).sub(this.at(GATE6 - 1, L + 1, 0)).normalize().multiplyScalar(2.2 + Math.random() * 1.8); this.air.motes.emit(Math.random() < 0.6 ? 'puff' : 'spark', from, to, 2.2, Math.random() < 0.6 ? 0.36 : 0.008, 0x9a6a48) }
    })
  }
}
