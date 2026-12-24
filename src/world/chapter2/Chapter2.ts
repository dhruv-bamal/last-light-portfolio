import * as THREE from 'three'
import { clamp, damp, lerp, rng, smooth, TAU, wander } from '../../core/math'
import type { Steps } from '../../core/steps'
import type { Stage } from '../../engine/Stage'
import type { Air } from '../../fx/Air'
import { beam, Flicker } from '../../fx/effects'
import { Crows, Leaves, Mist, Papers } from '../../fx/outdoors'
import { Chapter, flat, type OnCue } from '../Chapter'
import { type Card, cards, growTree, plant, tuft } from '../flora'
import { Batch, box, cylinder, lathe, plate, ring } from '../geometry'
import { HALF } from '../kit'
import type { Path } from '../path'
import { buildCampus, LAMPS, PLAZA, POLES, PROJECTOR, SCREEN, SQUARE, TOWER } from './build'
import { coursework } from './education'
import { ground, grove, HOLE, land, outside } from './land'
import { BOARD, DESK, GATE, HALL, PORCH, SLIDES, WATER } from './layout'
import { boardPicture, clockPicture, notePicture, slideStrip } from './slides'

const FIRST = { hour: 4, minute: 17 }

/** Chapter 2 as it lives: what the wind moves, what flies off, and what remembers its purpose when light comes back. */
export class Chapter2 extends Chapter {
  crows!: Crows
  leaves!: Leaves
  private boardWanted = 0
  private bell = -1
  private festival = -1
  private deskWanted = 0

  constructor(stage: Stage, path: Path, air: Air, cue: OnCue) {
    super(stage, path, air, cue, [47, 276]) // from before the first window of the gallery comes into view
  }
  *work(): Steps {
    const { stage, path } = this
    this.group.add((yield* buildCampus(stage.materials, path)))
    this.trees()
    yield
    this.bushes()
    yield
    this.meadow()
    yield
    this.weather()
    yield
    this.leaves = new Leaves(Math.round(150 * stage.quality.current.particles) + 40)
    this.crows = new Crows(this.perches(), (p) => this.cue('wings', p, 1))
    this.group.add(this.leaves.mesh, this.crows.mesh)
    stage.unmirrored.push(this.leaves.mesh)
    this.board()
    yield
    this.tower()
    yield
    this.water()
    yield
    this.theatre()
    yield
    this.ground()
    yield
    const campus = [...this.group.children]
    this.wayDown()
    yield
    // From inside the way down nothing of the campus can be seen any more, but the walls around us are still ours.
    const above = campus.flatMap((o) => o.children.some((k) => k.name.includes('|')) ? o.children.filter((k) => !k.name.endsWith('|9')) : [o])
    let hidden = false
    this.updaters.push((b) => { const out = b.s > 236; if (out !== hidden) { hidden = out; for (const o of above) o.visible = !out } })
    this.updaters.push((b) => {
      this.leaves.amount.value = damp(this.leaves.amount.value, smooth(99, 104, b.s) * (1 - smooth(161, 163, b.s) * smooth(188, 185.6, b.s)) * smooth(219, 215, b.s), 1.6, b.dt)
      this.leaves.light.value.copy(stage.hemi.color).multiplyScalar(stage.hemi.intensity * 0.6)
      this.leaves.update(b.body)
      this.crows.update(b.time, b.dt, b.body, Math.hypot(b.vs, b.vy))
    })
    this.finish()
  }

  private perches() {
    const r = rng(12)
    return ([
      [101.7, PORCH + 0.86, -3.05], [102.4, PORCH + 0.86, -3.05], [106.4, PORCH + 0.86, -3.05], [118.5, 0, -1.7], [119.2, 0, -2.3], [123.4, 0.92, -2.98], [129.9, 3.03, -2.72], [134.7, 0.92, -2.98],
      [137.6, 0.92, -2.3], [137.75, 0.98, -3.4], [137.6, 0.88, 3.6], [142.3, 0.65, -4.5], [144.6, 3.84, -3.95], [150.3, 4.63, -6.4], [151.1, 4.63, -6.3], [153.8, 4.63, -6.5], [156.6, 1.92, -1.5],
      [191.2, ground(191.2), -2.6], [203.2, 7.2, -11.4], [204, 7.2, -11.4], [207.5, 7.2, -11.4], [207.6, 0.86, -3.1], [209.8, 5.22, -3.75], [214.4, 0, -2.4],
      [TOWER.s - 1.9, 10.48, TOWER.d + 2.7], [TOWER.s - 1.1, 10.48, TOWER.d + 2.75], [TOWER.s + 0.9, 10.48, TOWER.d + 2.7], [TOWER.s + 2.1, 10.48, TOWER.d + 2.72], [TOWER.s + 2.6, 18.65, TOWER.d + 2.2], [TOWER.s - 1.6, 18.65, TOWER.d + 2.3],
    ] as const).map(([s, y, d]) => ({ p: this.at(s, y, d), heading: r.range(-1.6, 1.6) }))
  }

  private trees() {
    const { bark, foliage } = this.stage.materials.all, r = rng(404)
    const kinds = [
      growTree(3, { height: 11, spread: 1, trunk: 0.27, leaves: 1000, size: 1.2 }), growTree(18, { height: 13, spread: 0.92, trunk: 0.31, leaves: 1100, fork: 7, size: 1.2 }), growTree(29, { height: 9, spread: 1.12, trunk: 0.21, leaves: 840, size: 1.2 }),
      // The same trees seen from far away need a tenth of it.
      growTree(41, { height: 13, spread: 1.05, trunk: 0.30, leaves: 300, size: 2.4, fork: 4, simple: true }), growTree(57, { height: 16, spread: 0.9, trunk: 0.34, leaves: 330, size: 2.6, fork: 4, simple: true }),
    ]
    const places = grove(r, this.path)
    const tint = (w: number) => { const c = new THREE.Color(0xb4d67c); return w > 0.72 ? c.lerp(new THREE.Color(0xf0a040), (w - 0.72) * 2.8) : c.lerp(new THREE.Color(0x84b888), w * 0.9) }
    kinds.forEach((k, i) => {
      const list = places.filter((p) => p.kind === i).map((p) => ({ m: this.path.frame(p.s, p.y, p.d, p.turn ?? r() * TAU, 0, 0, p.size), s: p.s, tint: tint(p.warm) }))
      const wood = plant(k.wood, bark, list, 24, i < 3), crowns = plant(k.crown, foliage, list, 24, i < 3)
      this.group.add(...wood, ...crowns)
      // Nobody will miss the furthest rows in a puddle.
      if (i > 2) this.stage.unmirrored.push(...wood, ...crowns)
    })
  }

  /** Hedges nobody has cut, and whatever else found a place to grow. */
  private bushes() {
    const r = rng(515), make = (seed: number) => { const q = rng(seed), list: Card[] = []; for (let i = 0; i < 170; i++) { const a = q() * TAU, up = q() ** 0.7, wide = Math.sqrt(1 - up * up * 0.8) * q.range(0.55, 1), at = new THREE.Vector3(Math.cos(a) * wide * 0.95, 0.08 + up * 0.95, Math.sin(a) * wide * 0.75), out = at.clone().setY(at.y + 0.3).normalize(); list.push({ p: at, out, size: q.range(0.34, 0.62), shade: (0.30 + 0.62 * up) * q.range(0.8, 1.15), sway: 0.15 + up * 0.35, warm: q.chance(0.15) ? q() * 0.7 : 0 }) } return cards(list, q) }
    const kinds = [make(5), make(6)], lists: { m: THREE.Matrix4; s: number; tint: THREE.Color }[][] = [[], []]
    const put = (s: number, d: number, size: number, dark = 1) => lists[r.chance(0.5) ? 0 : 1]!.push({ m: this.path.frame(s, land(s, d) - 0.05, d, r() * TAU, 0, 0, [size * r.range(0.9, 1.4), size, size]), s, tint: new THREE.Color(r.pick([0xa9bf86, 0xb8c48a, 0x93ab82, 0xc2b27a])).multiplyScalar(dark) })
    for (let s = 112; s < 147; s += r.range(1.2, 2.6)) if (Math.abs(s - TOWER.s) > 3.4) put(s, r.range(-15.6, -14.6), r.range(0.8, 1.5))
    for (const [s, d, k] of [[116.9, -4.9, 0.8], [119.9, -6.8, 1.0], [122.0, -5.0, 0.6], [126.2, -5.2, 0.8], [133.1, -5.6, 0.7], [136.0, -5.3, 0.8], [140.3, -7.4, 1.1], [146.1, -5.0, 0.9], [188.4, -4.9, 1.0], [189.8, -6.2, 1.2], [192.4, -7.5, 1.0], [196.2, -8.8, 1.1], [214.9, -5.4, 0.9], [216.6, -6.6, 1.2], [104.1, -5.4, 1.1], [107.7, -5.6, 1.2], [101.9, -5.2, 1.0], [148.6, -10.4, 1.1], [154.6, -10.9, 1.0], [159.8, -10.4, 1.2]] as const) put(s, d, k)
    for (const [s, d, k] of [[116.2, 6.4, 0.6], [120.9, 6.9, 0.7], [137.6, 6.8, 0.6], [142.2, 6.6, 0.55], [145.6, 7.0, 0.8], [188.4, 6.8, 0.7], [194.2, 6.9, 0.55]] as const) put(s, d, k, 0.4)
    // What the windows look out on: undergrowth between the trunks, and a hedge where the ground meets the city.
    { const q = rng(516), wild = (s: number, d: number, size: number) => lists[q.chance(0.5) ? 0 : 1]!.push({ m: this.path.frame(s, land(s, d) - 0.08, d, q() * TAU, 0, 0, [size * q.range(1, 1.6), size, size]), s, tint: new THREE.Color(q.pick([0xa9bf86, 0xb8c48a, 0x93ab82])).multiplyScalar(0.9) })
      for (let i = 0; i < 34; i++) { const d = q.range(-48, -15); wild(q.range(87.5, 100 - d * 0.35), d, q.range(0.7, 1.1) - d * 0.012) }
      for (let s = 78; s < 136; s += q.range(2.2, 3.8)) { const d = q.range(-67, -61), size = q.range(1.7, 2.7); if (outside(this.path, s, d, 4)) wild(s, d, size) } }
    kinds.forEach((g, i) => { const meshes = plant(g, this.stage.materials.all.foliage, lists[i]!, 24, true); this.group.add(...meshes); this.stage.unmirrored.push(...meshes) })
  }

  private meadow() {
    const m = this.stage.materials.all.grass, r = rng(71), q = this.stage.quality.current.particles, tall = tuft(1, { blades: 20, height: 0.62, wide: 0.24 }), low = tuft(2, { blades: 16, height: 0.30, wide: 0.22 }), thin = tuft(4, { blades: 8, height: 0.58, wide: 0.26 }), flowers = tuft(3, { blades: 12, height: 0.52, wide: 0.26, flowers: true })
    const lists: Record<'tall' | 'low' | 'thin' | 'flowers', { m: THREE.Matrix4; s: number; tint?: THREE.Color }[]> = { tall: [], low: [], thin: [], flowers: [] }
    const patch = (s: number, d: number) => 0.5 + 0.5 * Math.sin(s * 0.62 + Math.sin(d * 0.9) * 1.3) * Math.sin(d * 0.71 + s * 0.23)
    const sow = (s0: number, s1: number, d0: number, d1: number, each: number, keep: (s: number, d: number) => boolean = () => true) => {
      for (let i = 0, n = (s1 - s0) * Math.abs(d1 - d0) * each * (0.35 + 0.65 * q); i < n; i++) {
        const s = r.range(s0, s1), d = r.range(d0, d1), k = patch(s, d)
        if (!keep(s, d) || r() > 0.35 + k) continue
        const kind = r.chance(0.05) && k > 0.4 ? 'flowers' : d < -7.5 ? 'thin' : k > 0.45 ? 'tall' : 'low', y = land(s, d)
        lists[kind].push({ m: this.path.frame(s, y, d, r() * TAU, 0, 0, r.range(0.7, 1.35)), s, tint: new THREE.Color().setHSL(r.range(0.12, 0.24), 0.30, r.range(0.72, 0.98)).multiplyScalar(d > 3.2 ? 0.42 : 1) })
      }
    }
    sow(99.6, 147, -9.5, -3.45, 7, (s) => s < 128 || s > 130.5); sow(99.6, 147, -16.5, -9.5, 2.4)
    sow(115.4, 146.6, 3.5, 7.5, 5, (s) => s < PLAZA[0] || s > PLAZA[1])
    sow(147, 160.8, -14, -10, 3.2)
    sow(187, 217, -6.2, -3.45, 7, (s) => s < 196 || s > 214); sow(187, 198, -14, -6, 3); sow(213.6, 218, -14, -4, 3); sow(198, 214, -18, -12.8, 2)
    sow(187, SQUARE[0], 3.5, 7.5, 5)
    { const w = rng(72); for (let i = 0, n = 620 * (0.35 + 0.65 * q); i < n; i++) { const d = -5.4 - 34 * w() ** 0.8, s = w.range(87, 99.4 - Math.min(0, d + 12) * 0.5); lists.thin.push({ m: this.path.frame(s, land(s, d), d, w() * TAU, 0, 0, w.range(0.9, 1.7)), s, tint: new THREE.Color().setHSL(w.range(0.14, 0.24), 0.30, w.range(0.72, 0.95)) }) } } // behind the laboratory
    // Between the flagstones, wherever nobody has walked for years.
    sow(115.5, 146.5, -3.1, -1.1, 0.9); sow(115.5, 146.5, 1.4, 3.1, 1.0); sow(187.5, 215, -3.1, -1.2, 0.8, (s) => s < 195.8 || s > 199); sow(187.5, 203.6, 1.4, 3.1, 1.0); sow(209, 215, 1.4, 3.1, 1.0)
    // Right on the robot's line, so it can be seen giving way.
    for (const [a, b, n] of [[116.4, 119.8, 12], [122.4, 127, 16], [131, 136.4, 18], [139, 145.6, 24], [189, 195, 14], [209.6, 214.8, 18]] as const) for (let i = 0; i < n; i++) { const s = r.range(a, b); lists.low.push({ m: this.path.frame(s, ground(s) - 0.01, r.range(-1.0, 1.3), r() * TAU, 0, 0, r.range(0.6, 1.05)), s, tint: new THREE.Color().setHSL(r.range(0.14, 0.23), 0.3, r.range(0.75, 0.95)) }) }
    // Last year's leaves, lying about until something moves the air.
    const fallen: { m: THREE.Matrix4; s: number; tint?: THREE.Color }[] = [], hues = [0x8a5a22, 0xa8742a, 0x6e5a28, 0x97702f, 0x7a3f1c].map((h) => new THREE.Color(h))
    for (const [a, b, n] of [[100, 108, 130], [115, 147, 620], [187, 215, 480]] as const) for (let i = 0; i < n * (0.4 + 0.6 * q); i++) {
      const s = r.range(a, b), d = r.chance(0.35) ? r.range(-3.1, -2.2) : r.range(-3.1, 7), y = s < 108 ? PORCH : ground(s)
      if (d > 3.1 && !(s < 108 || (s > PLAZA[0] && s < PLAZA[1]) || s > SQUARE[0])) continue
      fallen.push({ m: this.path.frame(s, y + 0.012, d, r() * TAU, 0, r.range(-0.2, 0.2), r.range(0.8, 1.7)), s, tint: r.pick(hues) })
    }
    const leaf = new THREE.BufferGeometry()
    for (const [name, data, size] of [['position', [-0.05, 0, 0, 0, 0.012, -0.024, 0.05, 0, 0, -0.05, 0, 0, 0.05, 0, 0, 0, 0.012, 0.024], 3], ['normal', Array(6).fill([0, 1, 0]).flat(), 3], ['color', Array(18).fill(1), 3], ['aWear', Array(6).fill(0.35), 1]] as const) leaf.setAttribute(name, new THREE.Float32BufferAttribute(data as number[], size))
    { const meshes = plant(leaf, m, fallen); this.group.add(...meshes); this.stage.unmirrored.push(...meshes) }
    for (const [g, l] of [[tall, lists.tall], [low, lists.low], [thin, lists.thin], [flowers, lists.flowers]] as const) { const meshes = plant(g, m, l, 12); this.group.add(...meshes); this.stage.unmirrored.push(...meshes) }
  }

  private weather() {
    const mist = new Mist()
    for (const [s, d, w, h, power, y] of [
      [108, -13, 40, 5, 0.46, 0], [128, -14.5, 52, 5.5, 0.50, 0], [118, -24, 60, 8, 0.55, 0.6], [142, -23, 60, 8, 0.55, 0.6], [130, -42, 100, 13, 0.6, 1], [110, -60, 120, 20, 0.6, 1],
      [153, -10.6, 26, 5, 0.6, -0.6], [158, -30, 60, 10, 0.6, 0.8], [200, -13.2, 44, 5, 0.5, 0], [206, -22, 60, 8, 0.55, 0.6], [204, -42, 100, 14, 0.6, 1],
      
    ] as const) this.group.add(mist.add(this.path.frame(s, y + h / 2 - 0.2, d), w, h, power * 0.55, s * 0.13 + d))
    this.stage.unmirrored.push(...mist.meshes)
    // The sun, where the crowns let it through.
    for (const [s, d, w, power, long] of [[104.5, -5.6, 0.7, 0.22, 15], [118.8, -7.4, 0.9, 0.26, 17], [124.2, -8.6, 0.7, 0.22, 16], [139.2, -7.8, 0.9, 0.26, 17], [144.2, -8.4, 0.7, 0.22, 16], [154.4, -8.8, 1.0, 0.24, 18], [191.8, -7.6, 0.9, 0.24, 17], [213.4, -9.4, 0.9, 0.24, 17]] as const) {
      const shaft = beam(long, w * 0.5, w * 1.7, 0xffdfa6, power, 0.7), tilt = new THREE.Group()
      shaft.rotation.set(-0.42, 0, -0.62)
      tilt.add(shaft)
      this.set(tilt, s + 5.4, long * 0.74, d - 3)
    }
  }

  private board() {
    const picture = new THREE.Mesh(new THREE.PlaneGeometry(2.62, 1.518), flat(/* glsl */ `uniform sampler2D uMap; uniform float uPower; uniform vec3 uSunLight;
      void main() {
        vec3 c = texture2D(uMap, vUv).rgb; vec2 q = vUv - vec2(0.5, 1.12);
        float day = 0.30 + 0.10 * vUv.y, tube = uPower * exp(-dot(q * vec2(0.9, 1.0), q * vec2(0.9, 1.0)) * 1.5) * 2.1;
        c *= uFogColor * day * 2.0 + vec3(1.0, 0.86, 0.62) * tube;
        vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a), 1.0);
      }`, { uMap: { value: boardPicture() }, uPower: { value: 0 } }))
    this.set(picture, BOARD, 1.74, -2.735)
    const power = (picture.material as THREE.ShaderMaterial).uniforms.uPower!, tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.1, 10).rotateZ(HALF), new THREE.MeshBasicMaterial())
    this.set(tube, BOARD, 2.60, -2.46)
    const light = this.lamp(BOARD, 2.45, -2.1, 0xffdca4, 11, 7, 2.2, 0.55), bracket = new Batch(this.stage.materials.all)
    bracket.add('dark', box(2.3, 0.05, 0.10, 0.01), this.path.frame(BOARD, 2.655, -2.47), { s: BOARD })
    for (const x of [-0.9, 0.9]) bracket.add('dark', box(0.03, 0.03, 0.30, 0), this.path.frame(BOARD + x, 2.69, -2.6, 0, -0.3), { s: BOARD })
    this.group.add(bracket.build())
    let on = 0
    const f = new Flicker(9, 0.25)
    this.updaters.push((b) => {
      on = damp(on, this.boardWanted, 1.8, b.dt)
      // A tube that has not been asked for years: it tries when a light comes near.
      const near = smooth(5, 1.8, Math.abs(b.s - BOARD)) * b.power * 0.45 * (wander(b.time * 11, 3) > 0.3 ? 1 : 0.1), k = Math.max(on * (on < 0.9 ? f.update(b.time, b.dt) : 1), near)
      power.value = k
      light.set(k)
      ;(tube.material as THREE.MeshBasicMaterial).color.setRGB(0.05 + 5.2 * k, 0.05 + 4.2 * k, 0.05 + 2.7 * k)
    })
    this.stations.push({
      id: 'degree', s: BOARD, target: this.at(BOARD, 2.1, -2.6),
      shot: (narrow) => narrow ? { position: this.at(BOARD, 1.0, 6.4), target: this.at(BOARD, 0.35, -2.7), fov: 34 } : { position: this.at(BOARD + 1.9, 1.62, 3.5), target: this.at(BOARD + 1.35, 1.66, -2.7), fov: 36 },
      wake: () => { this.boardWanted = 1; this.cue('board', this.at(BOARD, 2.6, -2.5), 1) },
      after: { begin: () => { if (this.bell < 0) this.bell = 0 }, shot: () => ({ position: this.at(BOARD + 0.4, 2.0, 9.5), target: this.at(TOWER.s, 8.6, TOWER.d), fov: 48 }), look: this.at(TOWER.s, TOWER.clock, TOWER.d), seconds: 9.5 },
    })
  }

  /** The clock has shown the same minute for years. Then it hears that somebody is reading again, and catches up. */
  private tower() {
    const T = TOWER, z = T.d + T.half + 0.06, dial = new THREE.Mesh(new THREE.CircleGeometry(T.radius + 0.02, 64), flat(/* glsl */ `uniform sampler2D uMap; uniform float uPower;
      void main() { vec2 p = vUv * 2.0 - 1.0; vec3 c = texture2D(uMap, vUv).rgb; float r = length(p);
        c *= uFogColor * 0.72 + vec3(1.0, 0.72, 0.36) * uPower * (1.75 - r * 0.75);
        vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a * (1.0 - 0.55 * uPower)), 1.0); }`, { uMap: { value: clockPicture() }, uPower: { value: 0 } }))
    this.set(dial, T.s, T.clock, z)
    const black = new THREE.MeshBasicMaterial({ color: 0x0b0906 }), hand = (long: number, wide: number, out: number) => {
      const pivot = new THREE.Group(), blade = new THREE.Mesh(plate([[-wide, -0.28], [wide, -0.28], [wide * 0.9, long * 0.7], [0, long], [-wide * 0.9, long * 0.7]], 0.03, 0), black), holder = new THREE.Group()
      pivot.add(blade); holder.add(pivot)
      this.set(holder, T.s, T.clock, z + out)
      return pivot
    }
    const hours = hand(0.98, 0.075, 0.05), minutes = hand(1.50, 0.05, 0.10), power = (dial.material as THREE.ShaderMaterial).uniforms.uPower!
    const face = this.lamp(T.s, T.clock, z + 1.4, 0xffb45c, 60, 16, 8.5, 0.55), top = this.lamp(T.s, 16.6, T.d, 0xffa850, 40, 12, 4, 1.0)
    // The bell itself, behind the arches.
    const bell = new Batch(this.stage.materials.all), swing = new THREE.Group()
    bell.add('accent', lathe([[0.02, -0.4], [0.40, -0.85], [0.66, -1.18], [0.70, -1.15], [0.50, -0.85], [0.42, -0.4], [0.30, -0.05], [0.02, 0]], 28), new THREE.Matrix4(), { s: 0, tint: 0xd09a50 })
    bell.add('dark', box(0.16, 0.16, 2.6), new THREE.Matrix4().setPosition(0, 0.08, 0), { s: 0 })
    swing.add(bell.build())
    const hang = new THREE.Group()
    hang.add(swing)
    this.set(hang, T.s, 17.8, T.d)
    const start = (FIRST.hour + FIRST.minute / 60) * 3600
    let shown = start, lit = 0, struck = 0, sway = 0
    const bulbs = LAMPS.map((s, i) => {
      const lamp = this.lamp(s, 3.42, -3.95, 0xffb765, 13, 8, 2.6, 1.0), glass = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.10, 0.34, 8), new THREE.MeshBasicMaterial())
      this.set(glass, s, 3.32, -3.95)
      return { lamp, glass, f: new Flicker(i * 7 + 2, 0.12) }
    })
    this.updaters.push((b) => {
      if (this.bell >= 0) this.bell += b.dt
      const t = this.bell, on = t < 0 ? 0 : smooth(0.5, 1.3, t) * (t < 1.7 ? (wander(t * 8, 4) > -0.2 ? 1 : 0.25) : 1), now = new Date(), real = (now.getHours() % 12) * 3600 + now.getMinutes() * 60 + now.getSeconds()
      lit = damp(lit, on, 6, b.dt)
      power.value = lit
      face.set(lit); top.set(lit * (t > 4 ? 1 : 0))
      if (t >= 0) {
        // Forward, never back, however long that takes; then it simply tells the time.
        const way = (((real - start) % 43200) + 43200) % 43200, k = smooth(1.2, 4.3, t)
        shown = k < 1 ? start + way * k : real
      }
      hours.rotation.z = -(shown / 43200) * TAU
      minutes.rotation.z = -((shown % 3600) / 3600) * TAU
      if (t > 4.4 + struck * 1.7 && struck < 3) { struck++; sway = 1; this.cue('bell', this.at(T.s, 16, T.d + 8), 1); this.crows.scare(this.at(T.s, 14, T.d), 9) }
      sway = Math.max(0, sway - b.dt * 0.12)
      swing.rotation.z = Math.sin(b.time * 3.6) * 0.34 * sway
      bulbs.forEach(({ lamp, glass, f }, i) => {
        // The last of the four never quite went out.
        const k = Math.max(i === 3 ? 0.35 * f.update(b.time, b.dt) : 0, t < 0 ? 0 : smooth(5.2 + i * 0.55, 5.5 + i * 0.55, t))
        lamp.set(k)
        ;(glass.material as THREE.MeshBasicMaterial).color.setRGB(0.10 + 4.4 * k, 0.11 + 2.6 * k, 0.10 + 1.1 * k)
      })
    })
  }

  private water() {
    const level = WATER.y, r = Math.random
    let above = true, wait = 0
    this.updaters.push((b) => {
      const over = b.s > WATER.from && b.s < WATER.to, high = b.y > level - 0.2
      if (over && above && !high && b.vy < 0) {
        this.cue('splash', b.body, 1)
        const at = b.body.clone().setY(level)
        for (let i = 0; i < 46; i++) { const a = r() * TAU, k = 0.8 + r() * 2.2; this.air.motes.emit('drop', at.clone().add(new THREE.Vector3(Math.cos(a) * 0.4, 0.05, Math.sin(a) * 0.4)), new THREE.Vector3(Math.cos(a) * k, 3 + r() * 4.2, Math.sin(a) * k), 2, 0.016 + r() * 0.014, 0x9fb0a4, level) }
        for (let i = 0; i < 4; i++) this.air.motes.emit('ring', at.clone().setY(level + 0.02), new THREE.Vector3(), 1.6 + i * 0.4, 1.3 + i * 0.9, 0x9fb8ac)
        for (let i = 0; i < 7; i++) this.air.motes.emit('puff', at.clone().add(new THREE.Vector3((r() - 0.5) * 1.2, 0.3, (r() - 0.5) * 1.2)), new THREE.Vector3((r() - 0.5) * 1.4, 1.2 + r(), (r() - 0.5) * 1.4), 1.1, 0.7, 0x8c9a90)
      }
      above = high
      // Water still finds its way down from the walkway, one drop after another.
      if (this.near(b, 153.6, 17) && (wait -= b.dt) < 0) { wait = 0.14 + r() * 0.5; const [s, y, d] = ([[150.1, 0.2, 1.2], [151.8, 0.2, -1.4], [155.0, 1.4, 1.3], [157.1, 1.4, 0.7], [148.2, 4.2, -5.8], [153.0, 4.2, -5.8], [147.1, -0.4, 0.8]] as const)[Math.floor(r() * 7)]!; this.air.motes.emit('drop', this.at(s + (r() - 0.5) * 0.2, y, d), new THREE.Vector3(), 3, 0.012, 0x9db0a8, level) }
    })
  }

  /** Somebody left the lecture on. It only waited for one more listener. */
  private theatre() {
    const S = SCREEN, P = PROJECTOR, count = coursework.length, strip = { value: slideStrip() as THREE.Texture }, u = { uMap: strip, uPower: { value: 0 }, uSlide: { value: 0 }, uShift: { value: 0 }, uActor: { value: new THREE.Vector4(0, -9, 1, 1) } }
    const picture = /* glsl */ `uniform sampler2D uMap; uniform float uPower, uSlide, uShift; uniform vec4 uActor;
      float box_(vec2 p, vec2 b, float e) { vec2 q = abs(p) - b; return smoothstep(e, -e, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0)); }
      /** The robot stands in the light like anything else would; its lens and tracks are easy to make out. */
      float actor(vec2 uv) { vec2 p = (uv - uActor.xy) * uActor.zw; float e = 0.03;
        return max(max(box_(p - vec2(0.0, 0.20), vec2(0.50, 0.17), e), box_(p - vec2(0.0, 0.62), vec2(0.21, 0.24), e)), max(box_(p - vec2(0.05, 1.10), vec2(0.22, 0.12), e), box_(p - vec2(0.0, 0.92), vec2(0.05, 0.12), e))); }
      vec3 slide(vec2 uv, float blur) {
        // Between two slides the next one drops into the light.
        float y = uv.y - uShift, gap = step(0.0, y) * step(y, 1.0); vec2 q = vec2(uv.x, 1.0 - (uSlide + 1.0 - clamp(y, 0.002, 0.998)) / ${count}.0);
        return textureLod(uMap, q, blur).rgb * gap; }`
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(S.w, S.h, 24, 12), flat(/* glsl */ `${picture}
      float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec2 uv = vUv, c = uv - 0.5; float fold = texture2D(uNoise, uv * vec2(0.9, 0.35)).r - 0.5, t = uTime;
        vec3 cloth = vec3(0.70, 0.66, 0.58) * (0.86 + 0.5 * fold) * (0.8 + 0.3 * texture2D(uNoise, uv * 1.7 + 0.3).g);
        cloth *= 1.0 - 0.45 * smoothstep(0.55, 0.75, texture2D(uNoise, uv * vec2(0.8, 0.5) + 0.61).r); // damp has drawn its own maps on it
        vec3 light = slide(uv + fold * 0.004, 0.0) * 1.15; float gate = step(0.0, uv.x) * smoothstep(0.86, 0.30, length(c * vec2(1.0, 0.82)));
        float dust = 1.0 - 0.5 * step(0.9985, grain(floor(uv * vec2(420.0, 236.0)) + floor(t * 9.0))) - 0.35 * smoothstep(0.0016, 0.0, abs(uv.x - 0.31 - 0.02 * sin(uv.y * 7.0 + floor(t * 2.0)))) * step(0.8, grain(vec2(floor(t * 3.0), 2.0)));
        vec3 col = cloth * (uFogColor * 0.55 + light * gate * dust * uPower * (1.0 - 0.94 * actor(uv)) * (0.97 + 0.03 * sin(t * 61.0)) * vec3(1.06, 1.0, 0.90));
        vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(col, m.rgb, m.a * (1.0 - 0.6 * uPower)), 1.0);
      }`, u))
    // It has sagged a little on one side.
    const g = screen.geometry.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < g.count; i++) g.setZ(i, Math.sin(g.getX(i) * 1.1) * 0.05 + Math.sin(g.getY(i) * 0.9 + g.getX(i) * 0.4) * 0.04)
    this.set(screen, S.s, S.y, S.d + 0.14)
    // The picture in the air: thin slices of the same slide, all the way to the lens.
    const slices = [10, 14, 20, 24][this.stage.quality.level]!, sheet = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), flat(/* glsl */ `${picture} varying float vT;
      void main() { vec2 c = vUv - 0.5; float smoke = texture2D(uNoise, vPlace.xy * 0.16 + vec2(uTime * 0.012, vPlace.z * 0.11)).r * texture2D(uNoise, vPlace.xy * 0.37 - uTime * 0.016 + vPlace.z * 0.2).g * 3.4;
        float edge = smoothstep(0.5, 0.42, abs(c.x)) * smoothstep(0.5, 0.42, abs(c.y)), behind = step(${(P.d / (P.d - S.d)).toFixed(3)}, vT);
        vec3 light = slide(vUv, 4.8) + 0.03;
        gl_FragColor = vec4(light * vec3(1.05, 0.96, 0.80) * edge * smoke * uPower * (0.055 / (0.10 + vT * 0.9)) * (1.0 - behind * actor(vUv)) * smoothstep(1.5, 6.0, distance(cameraPosition, vPlace)) * ${(20 / slices).toFixed(3)}, 1.0); }`, u, {
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'attribute float aT; varying vec2 vUv; varying vec3 vPlace; varying float vT; void main() { vUv = uv; vT = aT; vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.0); vPlace = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    }), slices), along = new Float32Array(slices)
    for (let i = 0; i < slices; i++) { const t = 0.03 + ((i + 0.5) / slices) * 0.93; along[i] = t; sheet.setMatrixAt(i, this.path.frame(S.s, lerp(P.y, S.y, t), lerp(P.d, S.d, t), 0, 0, 0, [S.w * t, S.h * t, 1])) }
    sheet.geometry.setAttribute('aT', new THREE.InstancedBufferAttribute(along, 1))
    sheet.frustumCulled = false
    sheet.renderOrder = 3
    this.group.add(sheet)
    this.stage.unmirrored.push(sheet)

    // The projector: a round tray of slides, a lamp house, and one good lens.
    const b0 = new Batch(this.stage.materials.all), tray = new Batch(this.stage.materials.all), F = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => this.path.frame(P.s + x, P.y + y, P.d + z, ry, rx, rz)
    b0.add('enamel', box(0.62, 0.34, 0.72, 0.04), F(0, -0.06, 0.42), { s: P.s, tint: 0x8e8a7c }); b0.add('dark', box(0.56, 0.10, 0.66, 0.02), F(0, 0.13, 0.42), { s: P.s })
    b0.add('dark', cylinder(0.105, 0.34, 24, 0.02), F(0, 0, 0.0, HALF), { s: P.s }); b0.add('steel', ring(0.115, 0.02, 0.05, 26), F(0, 0, -0.16, HALF), { s: P.s })
    for (let i = 0; i < 6; i++) b0.add('dark', box(0.02, 0.16, 0.4, 0), F(-0.32, -0.08, 0.28 + i * 0.05, 0, HALF), { s: P.s })
    b0.add('steel', cylinder(0.035, 1.5, 12), F(0, 0.98, 0.42), { s: P.s }); b0.add('steel', box(0.5, 0.05, 0.5, 0.01), F(0, 0.24, 0.42), { s: P.s }); b0.add('dark', box(0.7, 0.14, 0.7, 0.02), F(0, 1.62, 0.42), { s: P.s })
    this.group.add(b0.build())
    tray.add('dark', cylinder(0.33, 0.09, 40, 0.015), new THREE.Matrix4().setPosition(0, 0.045, 0), { s: 0 })
    for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; tray.add('enamel', box(0.10, 0.11, 0.012, 0), new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().setPosition(0.25, 0.10, 0)), { s: 0, tint: i % 7 ? 0xe8e2d0 : 0xc05a34 }) }
    const wheel = new THREE.Group(), seat = new THREE.Group()
    wheel.add(tray.build()); seat.add(wheel)
    this.set(seat, P.s, P.y + 0.18, P.d + 0.42)
    const lens = this.glows.add(this.at(P.s, P.y, P.d - 0.2), 1.5, 0xffe6bc, 0), glow = this.stage.addLamp(this.at(S.s, 3.6, S.d + 3.2), 0x8fc4c4, 0, 15), spill = this.stage.addLamp(this.at(P.s, P.y - 0.2, P.d - 1.0), 0xffdca8, 0, 6)
    let on = 0, wanted = 0, current = 0, turn = 0, changing = 0, next = 0
    this.updaters.push((b) => {
      const here = b.s > HALL.from - 1.4 && b.s < HALL.to + 1.2
      if (here && !wanted) { wanted = 1; this.cue('projector', this.at(P.s, P.y, P.d), 1) }
      if (!here && Math.abs(b.s - S.s) > 19) wanted = 0
      on = wanted ? Math.min(1, on + b.dt / 1.9) : Math.max(0, on - b.dt / 1.2)
      const lit = on < 1 ? smooth(0.35, 0.5, on) * (wander(b.time * 14, 6) > -0.2 ? 1 : 0.3) : 1
      // Which slide is in the light depends on where one stands.
      const place = clamp(Math.floor((b.s - SLIDES.from) / SLIDES.each), 0, count - 1)
      if (here && changing <= 0 && place !== current) { next = place; changing = 1; this.cue('slide', this.at(P.s, P.y, P.d), 1) }
      if (changing > 0) {
        const before = changing
        changing = Math.max(0, changing - b.dt / 0.55)
        if (before > 0.5 && changing <= 0.5) { turn += (next - current) * (TAU / 40); current = next }
        u.uShift.value = changing > 0.5 ? -smooth(1, 0.5, changing) * 1.02 : smooth(0, 0.5, changing) * 1.02
      } else u.uShift.value = 0
      wheel.rotation.y = damp(wheel.rotation.y, turn, 14, b.dt)
      u.uSlide.value = current
      u.uPower.value = lit * (0.96 + 0.04 * wander(b.time * 3, 8))
      this.glows.level[lens] = 1.7 * lit
      glow.power = 44 * lit * (1 - 0.7 * smooth(0, 0.5, Math.min(changing, 1 - changing) * (changing > 0 ? 2 : 0)))
      spill.power = 4 * lit
      this.caption = here && on > 0.4 ? coursework[current] || null : null
      // Where the robot's shape falls, in the picture's own measure.
      const t = P.d / (P.d - S.d), w = S.w * t, h = S.h * t, middle = lerp(P.y, S.y, t)
      u.uActor.value.set((b.s - S.s) / w + 0.5, (b.y - middle) / h + 0.5, w, h)
    })
    // The hole in the roof lets the morning in.
    const day = beam(11, 1.5, 2.3, 0xffe2b0, 0.55, 0.9), holder = new THREE.Group()
    day.rotation.set(-0.12, 0, -0.16)
    holder.add(day)
    this.set(holder, HOLE.s + 0.9, 9.4, HOLE.d - 0.6)
    this.stage.addLamp(this.at(HOLE.s, 6.6, HOLE.d + 0.6), 0xffe0b0, 30, 11)
    for (const s of [162, 186.8]) this.stage.addLamp(this.at(s, 3.4, 0.4), 0xe8e2cc, 14, 9)
    const r = rng(90), notes = new Papers(Array.from({ length: 34 }, () => { const s = r.range(163.8, 185), d = r.range(-1.4, 2.6); return { p: this.at(s, HALL.y + 0.016, d), floor: HALL.y } }).concat(Array.from({ length: 16 }, () => { const s = r.range(191, 203), d = r.range(-2.6, 2.4); return { p: this.at(s, ground(s) + 0.016, d), floor: ground(s) } })), notePicture())
    this.group.add(notes.mesh)
    this.stage.unmirrored.push(notes.mesh)
    this.updaters.push((b) => { if (b.s > 155 && b.s < 212) notes.update(b.time, b.dt, b.body, b.vs, b.flying) })
  }

  /** The festival nobody came back to take down. */
  private ground() {
    const r = rng(33), at = (s: number, y: number, d: number) => this.at(s, y, d), strings: { a: THREE.Vector3; b: THREE.Vector3; sag: number }[] = []
    for (let i = 1; i < POLES.length; i++) strings.push({ a: at(POLES[i - 1]!, ground(POLES[i - 1]!) + 5.15, -3.75), b: at(POLES[i]!, ground(POLES[i]!) + 5.15, -3.75), sag: 0.75 })
    strings.push({ a: at(POLES[1]!, 5.15, -3.75), b: at(199.4, 7.0, -11.4), sag: 0.9 }, { a: at(POLES[2]!, 5.15, -3.75), b: at(206, 7.0, -11.4), sag: 0.9 }, { a: at(POLES[3]!, 5.15, -3.75), b: at(212.6, 7.0, -11.4), sag: 0.9 })
    const wires = new Batch(this.stage.materials.all), bulbs: { p: THREE.Vector3; order: number }[] = [], hang = (s: { a: THREE.Vector3; b: THREE.Vector3; sag: number }, t: number) => s.a.clone().lerp(s.b, t).add(new THREE.Vector3(0, -4 * s.sag * t * (1 - t), 0))
    for (const s of strings) {
      const line = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => hang(s, i / 8))), g = new THREE.TubeGeometry(line, 14, 0.012, 5).toNonIndexed()
      wires.add('rubber', g, null, { s: 200 })
      const n = Math.round(s.a.distanceTo(s.b) / 0.82)
      for (let i = 1; i < n; i++) { const p = hang(s, i / n); bulbs.push({ p: p.setY(p.y - 0.11), order: p.distanceTo(at(DESK, 4, -3.75)) }) }
    }
    this.group.add(wires.build())
    const globe = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshBasicMaterial(), bulbs.length), off = new THREE.Color(0x857a66), hot = new THREE.Color(5.4, 2.9, 1.1), c = new THREE.Color(), glow = bulbs.map((b, i) => { globe.setMatrixAt(i, new THREE.Matrix4().setPosition(b.p)); globe.setColorAt(i, off); return this.glows.add(b.p, 0.95, 0xffa850, 0) })
    globe.frustumCulled = false
    this.group.add(globe)
    // Faded pennants on a cord, and what is left of the canopy.
    const cloth = this.stage.materials.all.cloth, colours = [0x7e4434, 0x3f5c58, 0xa99c7c, 0x946e38, 0x55516a].map((h) => new THREE.Color(h)), p: number[] = [], n: number[] = [], t: number[] = [], w: number[] = [], paint: number[] = []
    const vertex = (v: THREE.Vector3, normal: THREE.Vector3, k: number, tint: THREE.Color) => { p.push(v.x, v.y, v.z); n.push(normal.x, normal.y, normal.z); t.push(0, 0); w.push(k); paint.push(tint.r, tint.g, tint.b) }
    for (let i = 1; i < POLES.length; i++) {
      const s = { a: at(POLES[i - 1]!, ground(POLES[i - 1]!) + 4.5, -3.75), b: at(POLES[i]!, ground(POLES[i]!) + 4.5, -3.75), sag: 0.9 }, out = new THREE.Vector3(0, 0.1, 1)
      for (let k = 0; k < 13; k++) { if (r.chance(0.16)) continue; const a = hang(s, (k + 0.12) / 13), b = hang(s, (k + 0.88) / 13), tip = a.clone().lerp(b, 0.5).add(new THREE.Vector3(r.range(-0.03, 0.03), -r.range(0.30, 0.44), 0.02)), tint = colours[k % 5]!; vertex(a, out, 0, tint); vertex(tip, out, 0.55, tint); vertex(b, out, 0, tint) }
    }
    // The canopy: hung from the truss, eaten away from below.
    const across = 30, down = 12, tears = (x: number) => 0.40 + 0.42 * Math.abs(Math.sin(x * 9.1 + 1.3) * Math.sin(x * 4.3)) + 0.18 * Math.sin(x * 23)
    const spot = (i: number, j: number) => { const x = i / across, y = j / down, fall = y * tears(x) * 5.4; return { v: at(199.7 + x * 12.6, 6.86 - fall, -11.5 - 0.25 * Math.sin(x * 26) * y - 0.3 * y), k: y * tears(x) * 1.5 } }
    for (let i = 0; i < across; i++) for (let j = 0; j < down; j++) {
      if (r.chance(0.03 + 0.10 * (j / down))) continue
      const q = [spot(i, j), spot(i, j + 1), spot(i + 1, j + 1), spot(i, j), spot(i + 1, j + 1), spot(i + 1, j)], tint = new THREE.Color(Math.floor(i / 3) % 2 ? 0x9c927e : 0x6e4438).multiplyScalar(0.75 + 0.25 * r()), normal = new THREE.Vector3(Math.cos((i / across) * 26) * 0.5, 0, 1).normalize()
      for (const k of q) vertex(k.v, normal, k.k, tint)
    }
    const g = new THREE.BufferGeometry()
    for (const [name, data, size] of [['position', p, 3], ['normal', n, 3], ['uv', t, 2], ['aWear', w, 1], ['color', paint, 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
    const sheet = new THREE.Mesh(g, cloth)
    sheet.receiveShadow = true
    this.group.add(sheet)

    const lamp = this.lamp(DESK + 0.95, 1.35, -2.4, 0xffb765, 7, 6, 1.7, 1.0), warm = [193.4, 199.8, 206.4, 212.5].map((s) => ({ s, light: this.stage.addLamp(at(s, 4.3, -3.4), 0xffa552, 0, 11) })), stageLight = [202.6, 209.2].map((s) => this.stage.addLamp(at(s, 5.6, -9.6), 0xffb060, 0, 11))
    const stand = new Batch(this.stage.materials.all)
    stand.add('dark', cylinder(0.10, 0.03, 16), this.path.frame(DESK + 0.95, 0.82, -2.4), { s: DESK }); stand.add('steel', cylinder(0.011, 0.44, 8), this.path.frame(DESK + 0.95, 1.04, -2.4), { s: DESK }); stand.add('accent', lathe([[0.04, 0.14], [0.14, 0], [0.15, 0], [0.05, 0.15], [0.03, 0.16]], 22), this.path.frame(DESK + 0.95, 1.24, -2.4), { s: DESK })
    this.group.add(stand.build())
    const shade = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial())
    this.set(shade, DESK + 0.95, 1.26, -2.4)
    let desk = 0, lit = 0
    this.updaters.push((b) => {
      desk = damp(desk, this.deskWanted, 2.4, b.dt)
      const near = smooth(5, 1.8, Math.abs(b.s - DESK)) * b.power * 0.4 * (wander(b.time * 12, 13) > 0.2 ? 1 : 0.15), k = Math.max(desk, near)
      lamp.set(k)
      ;(shade.material as THREE.MeshBasicMaterial).color.setRGB(0.1 + 5 * k, 0.08 + 2.9 * k, 0.06 + 1.2 * k)
      if (this.festival >= 0) this.festival += b.dt
      const front = this.festival < 0 ? -1 : this.festival * 5.2
      let count = 0
      bulbs.forEach((bulb, i) => {
        const on = smooth(bulb.order, bulb.order + 0.6, front) * (i % 13 === 5 ? (wander(b.time * 9, i) > 0 ? 1 : 0.2) : 0.92 + 0.08 * Math.sin(b.time * 2 + i))
        if (front > bulb.order) count++
        globe.setColorAt(i, c.copy(off).lerp(hot, on))
        this.glows.level[glow[i]!] = 1.15 * on
      })
      if (count > lit) { if (count % 2 === 0) this.cue('bulb', bulbs[count % bulbs.length]!.p, 0.6 + 0.4 * r()); lit = count }
      globe.instanceColor!.needsUpdate = true
      for (const l of warm) l.light.power = 15 * smooth(Math.abs(l.s - DESK), Math.abs(l.s - DESK) + 3, front)
      for (const l of stageLight) l.power = 26 * smooth(14, 18, front)
    })
    this.stations.push({
      id: 'service', s: DESK, target: this.at(DESK + 0.95, 1.3, -2.4),
      shot: (narrow) => narrow ? { position: this.at(DESK, 0.9, 6.4), target: this.at(DESK, 0.1, -2.4), fov: 34 } : { position: this.at(DESK + 1.9, 1.5, 3.3), target: this.at(DESK + 1.35, 1.15, -2.4), fov: 38 },
      wake: () => { this.deskWanted = 1; this.cue('lamp', this.at(DESK + 1, 1.3, -2.4), 0.6) },
      after: { begin: () => { if (this.festival < 0) this.festival = 0 }, shot: (narrow) => narrow ? { position: this.at(200.4, 3.0, 14.5), target: this.at(200.4, 3.6, -6), fov: 50 } : { position: this.at(203.4, 3.0, 13.5), target: this.at(203.6, 3.3, -6), fov: 50 }, look: this.at(204, 6, -6), seconds: 7 },
    })
  }

  /** Under the lawn something is still running. */
  private wayDown() {
    const blue = 0x5fa4ff, gold = 0xffb04a, floor = (s: number) => lerp(0, -4.4, (s - 215.5) / 17.5)
    for (const [i, s] of [221.4, 225.6, 229.8, 234].entries()) {
      const l = this.lamp(s, 2.62, -1.4, blue, 12 + i * 5, 9, 2.0, 1.2), f = new Flicker(i * 3 + 40, 0.10), strip = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.10), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 3.2, 6.4) }))
      this.set(strip, s, 2.94, -1.4)
      this.updaters.push((b) => l.set(f.update(b.time, b.dt)))
    }
    this.lamp(232, floor(232) + 1.4, -1.6, gold, 26, 10, 5, 0.9)
    this.lamp(238, -3, -0.6, blue, 60, 16, 12, 1.0)
    // The first of thousands of small lights.
    const r = rng(61), n = 170, dots = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 0.022), new THREE.MeshBasicMaterial(), n), tint = [new THREE.Color(1.0, 2.4, 5.2), new THREE.Color(4.8, 2.4, 0.6)], c = new THREE.Color(), seeds: number[] = []
    for (let i = 0; i < n; i++) { const s = GATE + 2 + r() ** 0.7 * 19, y = floor(s) + 0.5 + Math.floor(r() * 9) * 0.21; dots.setMatrixAt(i, this.path.frame(s, y, -2.76)); dots.setColorAt(i, tint[r.chance(0.72) ? 0 : 1]!); seeds.push(r() * 40) }
    this.group.add(dots)
    let wait = 0
    this.updaters.push((b) => {
      if (b.s < 200) return
      for (let i = 0; i < n; i++) dots.setColorAt(i, c.copy(tint[i % 4 ? 0 : 1]!).multiplyScalar(wander(b.time * (0.8 + (i % 5) * 0.5), seeds[i]!) > -0.1 ? 1 : 0.06))
      dots.instanceColor!.needsUpdate = true
      if ((wait -= b.dt) < 0) { wait = 0.32; this.air.motes.emit('steam', this.at(222 + Math.random() * 10, floor(227) - 0.2, -2 + Math.random() * 3), new THREE.Vector3(-0.35, 0.35, 0), 4.5, 1.6, 0x2c4468) }
    })
  }
}
