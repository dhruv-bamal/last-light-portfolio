import * as THREE from 'three'
import { clamp, lerp, rng, smooth, wander } from '../../core/math'
import type { Steps } from '../../core/steps'
import { world } from '../../engine/materials'
import type { Stage } from '../../engine/Stage'
import type { Air } from '../../fx/Air'
import { display, type Line, Lines } from '../../fx/data'
import { beam, Flicker } from '../../fx/effects'
import { Crows, Mist } from '../../fx/outdoors'
import { AQUA, cloudSea, Dishes, evening, farMast, Gusts, heaven, type Hop, isle, Links, Racks, rock, scope, Waves } from '../../fx/signal'
import { Chapter, type OnCue } from '../Chapter'
import { figure, title } from '../chapter4/displays'
import { BOWL, GATE6 } from '../chapter6/layout'
import { plant, tuft } from '../flora'
import { sphere } from '../geometry'
import type { Path } from '../path'
import { buildStation, consoleScreen, LAB, type Set7, SHELTER, SIGNS } from './build'
import { firm, inside, land } from './land'
import { A, B, C, CLOUDS, DECK, GREAT, LEVEL7, POSTS, RAVINE, RELAYS, TOWER7, way } from './layout'
import { contribution, github, leetcode, linkedin } from './signals'

const L = LEVEL7, AMBER = 0xffb45e, GREEN = 0x9dffb0, RED = 0xff3a1c
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** What rises out of the clouds, near and far: along, towards the camera, half length, half depth, height above them, and the masts on it. */
const ISLES: [number, number, number, number, number, number[]][] = [
  [771, -84, 24, 13, 12, [-9]], [806, -68, 13, 9, 6.5, []], [829, -96, 22, 13, 14, [5]], [868, -76, 20, 12, 9, [9]], [908, -100, 27, 15, 16, [-10]], [738, -128, 30, 16, 20, [8]],
  [797, -150, 34, 18, 23, [-12]], [852, -164, 38, 18, 18, [14]], [905, -176, 42, 20, 27, []], [960, -150, 40, 20, 22, [-8]], [755, -212, 50, 22, 34, [16]], [826, -222, 56, 22, 30, []], [908, -228, 60, 22, 38, [-20]], [1005, -205, 60, 22, 33, [-6]],
]

/** Chapter 7 as it lives: a station that kept listening. Four desks still answer; the last one makes it speak again. */
export class Chapter7 extends Chapter {
  private set7!: Set7
  /** Where the sun stands, and the way the wind goes. */
  private sun = V(0, 0, -1)
  private wind = V(-1, 0, 0)
  /** Seconds since each desk was woken, and since the great dish began to move; below zero not yet. */
  private since = { github: -1, linkedin: -1, leetcode: -1, open: -1 }
  private began = -1
  /** Tops of the masts beyond the clouds, nearest first. */
  private tops: THREE.Vector3[] = []

  constructor(stage: Stage, path: Path, air: Air, cue: OnCue) {
    super(stage, path, air, cue, (b) => b.s > 694)
  }
  *work(): Steps {
    const { stage, path } = this
    const set = this.set7 = yield* buildStation(stage.materials, path), a = path.angle(738)
    // The same sun that was seen through the last windows of the arena.
    this.sun.set(-Math.sin(a) * Math.cos(0.4) + Math.cos(a) * Math.sin(0.4), 0.045, -Math.cos(a) * Math.cos(0.4) - Math.sin(a) * Math.sin(0.4)).normalize(); evening.uSunDir.value.copy(this.sun); evening.uCloudTop.value = CLOUDS
    const hall = this.at(BOWL.s, 0, BOWL.d); evening.uHall.value.set(hall.x, hall.z, BOWL.back + 1.6)
    this.group.add(set.shell, set.group)
    const gate = this.at(GATE6 + 0.4, 0, 0), along = this.at(GATE6 + 1.4, 0, 0).sub(gate), lens = V(0, 0, 0)
    this.updaters.push((b) => {
      for (const k of Object.keys(this.since) as (keyof typeof this.since)[]) if (this.since[k] >= 0) this.since[k] += b.dt
      if (this.began >= 0) this.began += b.dt
      // From inside there is nothing of it to see, so it may come and go exactly when the lens is in its plane.
      set.shell.visible = lens.copy(b.camera.position).sub(gate).dot(along) > 0
      const open = smooth(744, 753, b.s); world.uFogDir.value.set(0, 0.3, -1).lerp(V(this.sun.x, 0.10, this.sun.z), open).normalize(); world.uWind.value = open * (0.75 + 0.35 * wander(b.time * 0.33, 3))
      this.wind.copy(this.at(b.s - 1, 0, 0)).sub(this.at(b.s, 0, 0)).normalize()
    })
    this.sky()
    yield
    this.beyond()
    yield
    this.growth()
    yield
    this.weather()
    yield
    this.signs()
    yield
    this.exchange()
    yield
    this.relayTower()
    yield
    this.laboratory()
    yield
    this.dish()
    yield
    this.posts(7)
    this.finish()
  }

  // ── Small helpers ──
  private put<T extends THREE.Object3D>(o: T, s: number, y: number, d: number, ry = 0, rx = 0, rz = 0) { o.applyMatrix4(this.path.frame(s, y, d, ry, rx, rz)); this.group.add(o); return o }
  private glowing(g: THREE.BufferGeometry) { const m = new THREE.MeshBasicMaterial(); return { mesh: new THREE.Mesh(g, m), color: m.color } }
  private power(m: THREE.Mesh) { return (m.material as THREE.ShaderMaterial).uniforms.uPower! }
  private aim(from: THREE.Vector3, to: THREE.Vector3) { const v = to.clone().sub(from); return { az: Math.atan2(v.x, v.z), el: Math.atan2(v.y, Math.hypot(v.x, v.z)) } }

  /** The evening, the clouds below, and mist where they touch the rock. */
  private sky() {
    const { mesh: sky, floor } = heaven(this.stage.camera), sea = cloudSea(), mist = new Mist(); this.group.add(sky, sea); this.stage.unmirrored.push(sea)
    this.updaters.push((b) => { floor.value = smooth(721, 737, b.s) })
    for (const [s, y, d, w, h, p, seed] of [[802, L - 7.2, -4, 34, 11, 0.75, 0.2], [802, L - 6.4, -13, 44, 13, 0.8, 0.5], [802, L - 8.0, 6, 34, 9, 0.6, 0.8], [775, L - 6.5, -27, 60, 12, 0.7, 0.3], [832, L - 5.5, -32, 70, 13, 0.7, 0.6], [874, L - 5.0, -29, 60, 13, 0.7, 0.9]] as const) this.group.add(mist.add(this.path.frame(s, y + h / 2 - 3.5, d), w, h, p, seed))
    this.stage.unmirrored.push(...mist.meshes)
  }

  /** Other ridges, with other stations on them. They stopped at the same moment as this one. */
  private beyond() {
    const stone = rock(), r = rng(717), masts: THREE.Matrix4[] = []
    ISLES.forEach(([s, d, long, wide, high, posts], i) => {
      const g = new THREE.Mesh(isle(40 + i, long, wide, high + 4), stone), at = this.path.point(s, CLOUDS - 4, d), turn = r.range(-0.25, 0.25), top = CLOUDS + high; g.position.copy(at); g.rotation.y = turn; g.updateMatrix(); g.matrixAutoUpdate = false; this.group.add(g); this.stage.unmirrored.push(g)
      const on = (x: number, z: number) => V(x, 0, z).applyAxisAngle(V(0, 1, 0), turn).add(at).setY(top - 0.5)
      for (const x of posts) { const high2 = r.range(20, 34) * (d < -140 ? 1.2 : 1), foot = on(x, r.range(-2, 2)); masts.push(new THREE.Matrix4().makeRotationY(r() * 6).scale(V(high2, high2, high2)).setPosition(foot)); this.tops.push(foot.clone().setY(foot.y + high2 * 1.1)) }
      // Two or three dishes on each, turned to wherever the last signal came from.
      const count = i < 6 ? 3 : i < 10 ? 2 : 1; for (let k = 0; k < count; k++) { const radius = r.range(3.4, 5.6) * (i < 6 ? 1 : 1.5), x = lerp(-long * 0.42, long * 0.42, (k + 0.5) / count) + r.range(-1.5, 1.5); if (posts.some((p) => Math.abs(p - x) < radius)) continue; this.set7.mid.push({ p: on(x, r.range(1, wide * 0.3)), radius, high: radius * 1.35, az: r.pick([-1, 1]) * r.range(1.05, 2.0), el: r.range(0.15, 0.75), quick: r.range(0.6, 0.9) }) }
    })
    const one = farMast(), all = new THREE.InstancedMesh(one, this.stage.materials.all.dark, masts.length); masts.forEach((m, i) => all.setMatrixAt(i, m)); all.frustumCulled = false; this.group.add(all); this.stage.unmirrored.push(all)
    // Every mast has a lamp. They blink on their own until somebody asks; then the answer runs from one to the next.
    const from = this.at(GREAT.s, C + 14, GREAT.d), lights = this.tops.map((p, i) => { const far = p.distanceTo(from); return { red: this.glows.add(p, 2.2 + far * 0.022, RED, 0), white: this.glows.add(p, 4.5 + far * 0.05, AQUA, 0), at: 4.6 + (far - 60) / 34, beat: 0.34 + (i % 5) * 0.05, seed: i * 1.7 } })
    this.updaters.push((b) => {
      const g = this.began, linked = this.since.linkedin
      for (const [i, l] of lights.entries()) { const old = Math.max(0, Math.sin(b.time * l.beat * 6.28 + l.seed)) ** 7, t = g < 0 ? -1 : g - l.at, k = t < 0 ? 0 : 0.40 + 1.5 * Math.exp(-t * 1.6) + 0.35 * Math.max(0, Math.sin(b.time * 1.6 - l.at * 1.3)) ** 6, hop = linked < 0 ? -1 : linked - this.hopAt(i); this.glows.level[l.red] = 1.5 * old * (t < 0 ? 1 : 0.15); this.glows.level[l.white] = Math.max(k, hop < 0 ? 0 : 0.22 + 0.9 * Math.exp(-hop * 1.8)) }
    })
  }
  /** When a mast is reached by the links from the tower. */
  private hopAt(i: number) { return 0.5 + i * 0.26 }

  /** Dry grass all over the ridge, lying in the wind. */
  private growth() {
    const m = this.stage.materials.all.grass, r = rng(72), q = this.stage.quality.current.particles, tall = tuft(21, { blades: 20, height: 0.74, wide: 0.26 }), low = tuft(22, { blades: 16, height: 0.36, wide: 0.24 }), thin = tuft(24, { blades: 9, height: 0.66, wide: 0.28 }), lists = { tall: [], low: [], thin: [] } as Record<'tall' | 'low' | 'thin', { m: THREE.Matrix4; s: number; tint: THREE.Color }[]>
    const free = (s: number, d: number) => { if (!inside(s) || !firm(s, d, 0.25)) return false; const a = Math.abs(d); if (a < 2.62) return a > 2.3 && r.chance(0.3); if (s > SHELTER.from - 0.3 && s < SHELTER.to + 0.2 && d < -2.6 && d > -7.6) return false; if (s < 771.4 && d > -6.8) return false; if (s > LAB.from - 0.2 && s < LAB.to + 0.2 && d < -2.6 && d > -7.8) return false; if (s > DECK.from - DECK.ramp && s < DECK.to + DECK.ramp && a < 3.4) return false; return Math.hypot(s - GREAT.s, d - GREAT.d) > GREAT.radius * 0.53 && Math.hypot(s - TOWER7.s, d - TOWER7.d) > 1.9 }
    const plantOne = (s: number, d: number, kind: keyof typeof lists, size: number) => { const w = r.range(0.75, 1.15), t = new THREE.Color().setRGB(2.0 * w, 1.28 * w, 0.66 * w).lerp(new THREE.Color(1.1, 1.05, 0.55), r() * 0.45); lists[kind].push({ m: this.path.frame(s, land(s, d) - 0.03, d, r() * 6.28, 0, 0, size), s, tint: t }) }
    const count = Math.round(6400 * (0.45 + 0.55 * q))
    for (let i = 0; i < count; i++) { const s = r.range(747, 897), front = r.chance(0.36), d = front ? 2.3 + r() ** 1.35 * 13 : -2.3 - r() ** 1.25 * 22, clump = wander(s * 0.55 + d * 0.3, 81) + wander(d * 0.8 - s * 0.2, 82) * 0.7; if (!free(s, d) || clump < -0.35 + r() * 0.5 - (Math.abs(d) < 4 ? 0.35 : 0)) continue; const near = front && d > 6; plantOne(s, d, r.chance(0.42) ? 'tall' : r.chance(0.6) ? 'low' : 'thin', (near ? 0.75 : 1) * r.range(0.75, 1.35)) }
    // In front of the way it stands in islands, higher the nearer it is to the lens.
    for (let i = 0; i < Math.round(190 * (0.5 + 0.5 * q)); i++) { const s0 = r.range(772, 896), d0 = 3.4 + r() ** 0.8 * 10, wide = r.range(0.5, 1.5), many = Math.round(wide * 11); for (let k = 0; k < many; k++) { const a = r() * 6.28, o = Math.sqrt(r()) * wide, s = s0 + Math.cos(a) * o * 1.5, d = d0 + Math.sin(a) * o; if (free(s, d)) plantOne(s, d, r.chance(0.5) ? 'tall' : r.chance(0.5) ? 'thin' : 'low', r.range(0.8, 1.35) * (1.25 - 0.5 * (o / wide)) * (d < 6 ? 0.68 : 1)) } }
    // Along the edges of the way it is thickest, and it hangs over the rim of the cut.
    for (let s = 771.6; s < 897; s += 0.21) for (const e of [-1, 1]) { const d = e * r.range(2.5, 3.1); if (free(s, d) && r.chance(0.8)) plantOne(s + r.range(-0.1, 0.1), d, r.chance(0.5) ? 'low' : 'tall', r.range(0.7, 1.15)) }
    for (const [g, l] of [[tall, lists.tall], [low, lists.low], [thin, lists.thin]] as const) { const meshes = plant(g, m, l, 12); this.group.add(...meshes); this.stage.unmirrored.push(...meshes) }
  }

  /** What the wind carries, and who sits in it. */
  private weather() {
    const gusts = new Gusts(Math.round(520 * this.stage.quality.current.particles) + 160), crows = new Crows(this.set7.perches.map((p, i) => ({ p, heading: this.path.angle(800) + (i % 2 ? 1.2 : -0.6) })), (p) => this.cue('wings', p, 1)); this.group.add(gusts.mesh, crows.mesh); this.stage.unmirrored.push(gusts.mesh, crows.mesh); let next = 0
    this.updaters.push((b) => {
      gusts.amount.value = smooth(743, 751, b.s) * (0.8 + 0.2 * wander(b.time * 0.3, 8)); gusts.update(b.body, this.wind); crows.update(b.time, b.dt, b.body, b.vs)
      // Dust lifts off the ground wherever a gust goes over it.
      next -= b.dt; if (next < 0 && b.s > 747) { next = 0.22; const s = b.s + Math.random() * 20 - 7, d = Math.random() * 5 - 2.4, y = s > RAVINE.from && s < RAVINE.to ? null : way(s); if (y !== null) this.air.motes.emit('puff', this.at(s, y + 0.12, d), this.wind.clone().multiplyScalar(2.6 + Math.random() * 2.4).setY(0.25), 1.7, 0.42, 0x9a6a48) }
    })
  }

  /** The names over the four desks, and a small light on each desk that shows it still has power. */
  private signs() {
    const names = { github: github.name, linkedin: linkedin.name, leetcode: leetcode.name, open: contribution.entity?.title.replace(/ Contributions$/, '') ?? '' }, at = { github: L, linkedin: A, leetcode: B, open: C }
    for (const id of ['github', 'linkedin', 'leetcode', 'open'] as const) {
      const S = SIGNS[id], sign = display(S.w, S.h, title(names[id], S.w, S.h), { ink: 0xd8f4ff, accent: id === 'open' ? AMBER : AQUA, back: 0.7, seed: S.s }), desk = display(1.14, 0.62, title(names[id], 1.14, 0.62), { ink: 0xd8f4ff, accent: id === 'open' ? AMBER : AQUA, back: 1.6, seed: S.s + 4 }), bad = new Flicker(S.s | 0, 0.5); this.put(sign.mesh, S.s, S.y, S.d); desk.mesh.applyMatrix4(consoleScreen(this.path, POSTS[id], at[id])); this.group.add(desk.mesh)
      const glow = this.lamp(POSTS[id], at[id] + 1.75, -1.35, id === 'open' ? AMBER : AQUA, 15, 6, 0, 0), over = this.lamp(S.s, S.y - 0.1, S.d + 1.3, id === 'open' ? AMBER : 0xbfeaff, 22, 8, 0, 0)
      this.updaters.push((b) => { const t = this.since[id], v = bad.update(b.time, b.dt), k = t < 0 ? 0.30 * v : 1; sign.power.value = t < 0 ? 1 : clamp(0.2 + t / 0.9); sign.level.value = t < 0 ? 0.20 * v : 0.95 + 0.05 * Math.sin(b.time * 2.1); desk.power.value = 1; desk.level.value = t < 0 ? 0.42 + 0.22 * Math.sin(b.time * 2.4 + S.s) : 1; glow.set(t < 0 ? 0.35 + 0.12 * Math.sin(b.time * 2.4 + S.s) : 0.9); over.set(0.55 * k * k) })
    }
  }
  /** A desk that can be woken: how it is looked at, on wide and on upright screens. */
  private desk(id: 'github' | 'linkedin' | 'leetcode' | 'opensource', s: number, y: number, wide: [number, number, number, number, number, number, number], tall: [number, number, number, number, number, number, number], cue: () => void, after?: { begin: () => void; look: THREE.Vector3; seconds: number; wide: [number, number, number, number, number, number, number]; tall: [number, number, number, number, number, number, number] }) {
    const key = id === 'opensource' ? 'open' : id, shot = ([a, up, d, ta, tu, td, fov]: typeof wide) => ({ position: this.at(s + a, y + up, d), target: this.at(s + ta, y + tu, td), fov })
    this.stations.push({ id, s, reach: 2.2, target: this.at(s, y + 1.5, -2.2), wake: () => { if (this.since[key] < 0) { this.since[key] = 0; cue() } }, shot: (narrow) => shot(narrow ? tall : wide), ...(after ? { after: { begin: after.begin, look: after.look, seconds: after.seconds, shot: (narrow: boolean) => shot(narrow ? after.tall : after.wide) } } : {}) })
  }

  /** GitHub: everything that was ever sent here went through these racks. A line leaves the trunk, runs beside it, and comes back. */
  private exchange() {
    const racks = new Racks(this.set7.racks), own = this.set7.racks.map((_, i) => new Flicker(700 + i, 0.3)), at = (s: number, y: number) => this.at(s, L + y, -4.95), S = SHELTER, y0 = 2.38, lines: Line[] = [{ points: [this.at(POSTS.github, L + 1.0, -2.75), this.at(POSTS.github - 0.6, L + 0.32, -3.3), this.at(S.from + 1.3, L + 0.34, -4.3), at(S.from + 0.55, 1.0), at(S.from + 0.75, y0 - 0.1), at(S.from + 1.4, y0), at(S.to - 2.4, y0), at(S.to - 0.5, y0)], r: 0.030, tint: AQUA, speed: 4.5, every: 4.2 }]
    for (const [a, b, y, tint] of [[1.9, 5.0, 1.98, AMBER], [3.0, 8.9, 1.58, GREEN], [6.0, 8.1, 1.98, AMBER], [4.1, 6.6, 1.18, AQUA]] as const) lines.push({ points: [at(S.from + a, y0), at(S.from + a + 0.28, y0 - 0.05), at(S.from + a + 0.55, y + 0.05), at(S.from + a + 0.9, y), at(S.from + b - 0.9, y), at(S.from + b - 0.55, y + 0.05), at(S.from + b - 0.28, y0 - 0.05), at(S.from + b, y0)], r: 0.024, tint, speed: 3.6, every: 3.1 })
    const graph = new Lines(lines, 1, 8), knots = [[1.9, y0], [5.0, y0], [3.0, y0], [8.9, y0], [6.0, y0], [8.1, y0], [3.4, 1.98], [4.6, 1.58], [6.2, 1.58], [7.4, 1.58], [7.1, 1.98], [5.4, 1.18]] as const, beads = knots.map(([s, y]) => { const g = this.glowing(sphere(0.066, 14, 10)); this.put(g.mesh, S.from + s, L + y, -4.93); return { g, flare: this.glows.add(this.at(S.from + s, L + y, -4.85), 0.8, y === y0 ? AQUA : y === 1.58 ? GREEN : AMBER, 0), at: 1.2 + s * 0.13, hue: new THREE.Color(y === y0 ? AQUA : y === 1.58 ? GREEN : AMBER) } }); this.group.add(racks.mesh, graph.mesh)
    const inside7 = this.lamp(S.from + 5, L + 2.2, -4.2, 0x9fe6ff, 46, 9, 0, 0), warm = this.lamp(S.from + 1.6, L + 2.3, -4.6, 0xffb46a, 22, 7, 0, 0), bad = new Flicker(771, 0.35)
    this.updaters.push((b) => {
      const t = this.since.github; this.set7.racks.forEach((_, i) => { racks.level[i] = t < 0 ? (i === 6 ? 0.35 * own[i]!.update(b.time, b.dt) : 0) : smooth(0.4 + i * 0.13, 0.8 + i * 0.13, t) * (i === this.set7.racks.length - 1 ? 0.4 * own[i]!.update(b.time, b.dt) : 1) }); racks.update()
      graph.power.value = t < 0 ? 0.05 : 0.62; graph.front.value = t < 0 ? 999 : 2 + t * 9; for (const k of beads) { const v = t < 0 ? 0.03 : smooth(k.at, k.at + 0.25, t) * (0.75 + 0.25 * Math.sin(b.time * 2 + k.at * 9)); k.g.color.copy(k.hue).multiplyScalar(0.04 + 2.6 * v); this.glows.level[k.flare] = 0.55 * v }
      inside7.set(t < 0 ? 0.05 : 0.75 * smooth(0.4, 1.8, t)); warm.set(0.8 * bad.update(b.time, b.dt))
    })
    this.desk('github', POSTS.github, L, [2.9, 2.7, 9.2, 2.3, 2.0, -5, 43], [0, 3.6, 13.0, 0, -0.2, -5, 44], () => this.cue('patch', this.at(POSTS.github, L + 1.5, -4), 1))
  }

  /** LinkedIn: the tower finds the next one, and that one the next. */
  private relayTower() {
    const { drums, beacons } = this.set7, hops: Hop[] = [], order = this.tops.map((_, i) => i), near = (from: THREE.Vector3, list: number[]) => list.reduce((a, b) => (this.tops[b]!.distanceTo(from) < this.tops[a]!.distanceTo(from) ? b : a))
    // From the drums to the nearest masts, then outwards: each mast is reached from the closest one that already is.
    const done: number[] = []; for (const i of [...order].sort((p, q) => this.hopAt(p) - this.hopAt(q))) { const to = this.tops[i]!, from = done.length < 4 ? drums[done.length]! : this.tops[near(to, done)]!; hops.push({ a: from, b: to, at: Math.max(0, this.hopAt(i) - from.distanceTo(to) / 90) }); if (done.length > 5 && i % 3 === 0) { const other = near(to, done.filter((k) => k !== near(to, done))); hops.push({ a: this.tops[other]!, b: to, at: this.hopAt(i) + 0.4 }) } done.push(i) }
    const links = new Links(hops), lamps = beacons.map((p, i) => this.glows.add(p, i ? 1.6 : 3.4, RED, 0)), eyes = drums.map((p) => this.glows.add(p, 2.4, AQUA, 0)), foot = this.lamp(TOWER7.s - 1.6, A + 2.6, TOWER7.d + 3.2, 0xffa860, 60, 11, 0, 0), high = this.lamp(TOWER7.s, A + 15, TOWER7.d + 3, AQUA, 190, 17, 0, 0); this.group.add(links.mesh); this.stage.unmirrored.push(links.mesh)
    this.updaters.push((b) => {
      const t = this.since.linkedin; links.since.value = t; links.mesh.visible = t >= 0; const k = Math.max(0, Math.sin(b.time * 2.2)) ** 5; lamps.forEach((l, i) => { this.glows.level[l] = (i ? 0.9 : 1.6) * k }); eyes.forEach((e, i) => { this.glows.level[e] = t < 0 ? 0 : 0.5 * smooth(i * 0.18, i * 0.18 + 0.3, t) + 0.8 * Math.exp(-Math.max(0, t - i * 0.18) * 3) * (t > i * 0.18 ? 1 : 0) }); foot.set(0.6); high.set(t < 0 ? 0 : 0.7 * smooth(0, 1.2, t))
    })
    const s = POSTS.linkedin
    this.desk('linkedin', s, A, [3.4, 2.0, 11.5, 2.9, 5.0, -8, 52], [0.8, 4.4, 17, 0.8, -1.2, -8, 54], () => this.cue('link', this.at(TOWER7.s, A + 10, TOWER7.d), 1), { begin: () => { this.since.linkedin = Math.min(this.since.linkedin, 0.35); this.cue('link', this.at(TOWER7.s, A + 10, TOWER7.d), 0.8) }, look: this.at(TOWER7.s, A + 20, TOWER7.d), seconds: 6.5, wide: [-3.4, 4.2, 25, 6.0, 13.5, -30, 58], tall: [1, 5.0, 30, 5.0, 14.0, -30, 62] })
  }

  /** LeetCode: noise, until somebody finds what is in it. */
  private laboratory() {
    const s = POSTS.leetcode, mid = (LAB.from + LAB.to) / 2, big = scope(5.8, 2.24), z = LAB.back; this.put(big.mesh, mid, B + 1.95, z + 0.51)
    const sides = leetcode.figures.map(([value, what], i) => { const e = i ? 1 : -1, d = display(2.04, 1.54, figure(value, what, 2.04, 1.54), { ink: 0xc8fff0, accent: 0x9ff5df, back: 1.3, seed: 30 + i }); this.put(d.mesh, mid + e * 4.75 + Math.sin(-e * 0.22) * 0.07, B + 2.15, z + 0.60 + Math.cos(0.22) * 0.07, -e * 0.22); return d })
    const light = this.lamp(mid, B + 1.9, z + 1.9, 0x8ff0d8, 60, 9, 0, 0), wings = [-1, 1].map((e) => this.lamp(mid + e * 4.6, B + 2.1, z + 1.6, 0x8ff0d8, 26, 6, 0, 0)), warm = this.lamp(LAB.to - 1.8, B + 2.6, -4.6, 0xffb46a, 24, 7, 0, 0), bad = new Flicker(822, 0.25)
    this.updaters.push((b) => { const t = this.since.leetcode, k = t < 0 ? 0 : smooth(0.2, 2.6, t), idle = 0.42 + 0.10 * wander(b.time * 2.3, 6); big.solved.value = k; big.power.value = lerp(idle, 1.15, k); light.set(lerp(0.30 * idle * 2, 0.95, k)); sides.forEach((d, i) => { const u = t < 0 ? 0 : clamp((t - 1.5 - i * 0.5) / 0.9); d.power.value = u; d.level.value = 1; wings[i]!.set(0.8 * u) }); warm.set(0.7 * bad.update(b.time, b.dt)) })
    this.desk('leetcode', s, B, [3.0, 2.6, 9.6, 2.5, 2.1, -6, 45], [0, 3.6, 14.5, 0, -0.3, -6, 46], () => this.cue('tune', this.at(s, B + 1.9, -6), 1))
  }

  /** Open source: the way of one contribution, from desk to desk, and then out to everybody. */
  private dish() {
    const small = this.set7.near.length - 1, near = new Dishes(this.set7.near, this.stage.materials.all.enamel, { fine: true, gone: 0.10, seed: 5, shadow: true }), mid = new Dishes(this.set7.mid, this.stage.materials.all.enamel, { fine: false, gone: 0.05, seed: 9 }); this.group.add(near.group, mid.group); this.stage.unmirrored.push(mid.group)
    const s0 = POSTS.open, run = [this.at(s0, C + 0.55, -2.75), this.at(s0 + 0.9, C + 0.12, -3.05), ...RELAYS.map((s) => this.at(s, C + 0.12, -3.05)), this.at(RELAYS[2] + 0.8, C + 0.10, -3.4), this.at(RELAYS[2] + 0.6, C - 0.9, -5.4), this.at(GREAT.s + 2.2, land(GREAT.s + 2.2, -9) + 0.05, -9), this.at(GREAT.s, land(GREAT.s, GREAT.d) + 0.7, GREAT.d + GREAT.radius * 0.40), this.at(GREAT.s, land(GREAT.s, GREAT.d) + GREAT.high - GREAT.radius * 0.42, GREAT.d + GREAT.radius * 0.24)], line = new Lines([{ points: run, r: 0.055, tint: AMBER, speed: 7, every: 5 }], 1, 8); this.group.add(line.mesh)
    const relays = RELAYS.map((s, i) => { const d = display(2.6, 0.50, title(contribution.way[i]!, 2.6, 0.50), { ink: 0xfff0d8, accent: AMBER, back: 0.9, seed: 60 + i }); this.put(d.mesh, s, C + 2.20, -2.595); return { d, s, lamp: this.lamp(s, C + 1.9, -1.6, AMBER, 20, 6, 0, 0), at: 0.5 + i * 0.75, said: false } })
    const eye = this.glowing(sphere(0.30, 18, 12)), rings = new Waves(14, { start: 9.6, grow: 15, far: 130, pace: 0.13 }), stream = beam(1, 0.30, 1.0, AQUA, 0), crown = this.lamp(GREAT.s, C + 11, GREAT.d + 8, AMBER, 460, 26, 0, 0), under = this.lamp(GREAT.s - 3, C + 1.6, GREAT.d + 8, 0xffa860, 150, 15, 0, 0)
    this.group.add(eye.mesh, rings.mesh, stream); this.stage.unmirrored.push(rings.mesh, stream); stream.matrixAutoUpdate = false; (stream.material as THREE.ShaderMaterial).uniforms.uLength!.value = 1
    // Where they all turn: up, over the sun, and a little towards us.
    const to = Math.atan2(this.sun.x, this.sun.z) - Math.PI * 0.62, high = 0.80, aim = V(0, 0, 0), focus = V(0, 0, 0), q = new THREE.Quaternion(), down = V(0, -1, 0), size = V(1, 1, 1); let loud = 0, turned = false, called = false
    const turnTo = (d: Dishes, i: number, az: number, el: number) => { const w = d.want[i]!, n = d.now[i]!; w.az = n.az + Math.atan2(Math.sin(az - n.az), Math.cos(az - n.az)); w.el = el }
    this.updaters.push((b) => {
      const g = this.began, t = this.since.open
      // The smallest one has found something to follow.
      { const p = this.set7.near[small]!.p, k = this.aim(aim.copy(p).setY(p.y + 1.1), focus.copy(b.body).setY(b.body.y + 1)); if (Math.abs(b.s - 753.6) < 16) turnTo(near, small, k.az, clamp(k.el, 0.02, 1.2)) }
      if (g >= 1.4 && !turned) { turned = true; turnTo(near, 0, to, high); this.cue('dish', this.at(GREAT.s, C + 8, GREAT.d), 1) }
      if (g >= 4.2 && !called) { called = true; this.cue('answer', this.at(GREAT.s, C + 14, GREAT.d), 1) }
      if (g >= 4.4) { for (let i = 1; i < small; i++) if (g > 4.4 + i * 0.25) turnTo(near, i, to, high); this.set7.mid.forEach((d, i) => { if (g > 4.8 + d.p.distanceTo(b.body) / 40) turnTo(mid, i, to, high) }) }
      near.update(b.dt); mid.update(b.dt)
      const say = near.speed(0) > 0.03; loud -= b.dt; if (say && loud < 0 && g < 0) { loud = 5; this.cue('dish', this.at(GREAT.s, C + 8, GREAT.d), 0.4) }
      // Relay by relay, then down to the foot of the dish and up inside it.
      line.power.value = t < 0 ? 0.03 : 0.75; line.front.value = t < 0 ? 999 : g < 0 ? Math.min(11.4, 1.0 + t * 4.6) : 11.4 + g * 16
      for (const [i, r] of relays.entries()) { const u = t < 0 ? 0 : clamp((t - r.at) / 0.7); if (u > 0 && !r.said) { r.said = true; this.cue('pass', this.at(r.s, C + 2.2, -2.6), i) } r.d.power.value = u; r.d.level.value = 0.92 + 0.08 * Math.sin(b.time * 1.9 + i * 2); r.lamp.set(0.75 * u) }
      const k = g < 0 ? 0 : smooth(1.2, 2.2, g) * 0.35 + 0.65 * smooth(3.8, 4.6, g), pulse = 0.85 + 0.15 * Math.sin(b.time * 3.1); near.focus(0, focus); eye.mesh.position.copy(focus); eye.color.setRGB(0.06 + 2.6 * k * pulse, 0.07 + 4.0 * k * pulse, 0.08 + 4.6 * k * pulse); crown.set(0.10 + 0.55 * k); under.set(0.55 + 0.2 * k)
      const wayNow = near.way(0), on = g < 0 ? 0 : smooth(4.0, 5.2, g) * lerp(1, 0.42, smooth(14, 26, g)); rings.aim(aim.copy(this.set7.near[0]!.p).setY(this.set7.near[0]!.p.y + GREAT.high).addScaledVector(wayNow, 5), wayNow); rings.power.value = on * 0.85; rings.update(); stream.visible = on > 0.01; if (stream.visible) { stream.matrix.compose(focus, q.setFromUnitVectors(down, wayNow), size.set(5.5, 120, 5.5)); this.power(stream).value = 0.30 * on }
    })
    this.desk('opensource', s0, C, [4.6, 2.6, 12.0, 4.0, 2.7, -6, 47], [1.6, 4.0, 17.5, 1.6, 0.4, -6, 47], () => this.cue('patch', this.at(s0, C + 1.5, -2.4), 0.7), { begin: () => { this.began = 0; line.front.value = 11.4 }, look: this.at(GREAT.s, C + 16, GREAT.d), seconds: 12, wide: [-1.5, 3.4, 30, 9.0, 12.0, -30, 60], tall: [3.6, 4.4, 36, 7.0, 12.0, -30, 62] })
  }
}
