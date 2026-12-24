import * as THREE from 'three'
import { clamp, damp, lerp, rng, smooth, TAU, wander } from '../../core/math'
import type { Steps } from '../../core/steps'
import type { Shot } from '../../engine/CameraRig'
import { fogGlsl, world } from '../../engine/materials'
import type { Stage } from '../../engine/Stage'
import type { Air } from '../../fx/Air'
import { Bits, BLUE, display, glass, GOLD, type Line, Lines, Towers } from '../../fx/data'
import { beam, Flicker, screen } from '../../fx/effects'
import { Chapter, flat, type OnCue } from '../Chapter'
import { Batch, box, cylinder, lathe, plate, ring } from '../geometry'
import { HALF } from '../kit'
import type { Path } from '../path'
import { buildCore, CRATE, CRATES, DRAWER, DRAWERS, RADIUS, screenAt, towers, VALVE_D, valveAt } from './build'
import { band, board, plates, stencils, wallPicture } from './displays'
import { BASE, BENCH, CORE, DECK, DOCK, ISLAND, LOCK, MOUTH, REFINERY, SCREENS, SHAFT, VALVES, VAULT, WELL } from './layout'
import { fit } from '../words'
import { groups, type Machine, namesOf, spoken } from './skills'

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const
const hot = (k: number, out: THREE.Color) => out.setRGB(0.05 + 6.2 * k, 0.03 + 2.9 * k, 0.02 + 0.75 * k)
const cold = (k: number, out: THREE.Color) => out.setRGB(0.02 + 1.4 * k, 0.04 + 3.1 * k, 0.08 + 6.6 * k)

/** Chapter 3 as it lives: a computer the size of a town, asleep, and what happens in it when somebody carrying a light comes by. */
export class Chapter3 extends Chapter {
  private hall!: Towers
  private well!: Towers
  private coreWanted = 0
  private words: { machine: Machine; from: number; to: number; on: () => boolean }[] = []

  constructor(stage: Stage, path: Path, air: Air, cue: OnCue) {
    super(stage, path, air, cue, (b) => b.s > 225 && b.s < 392 && (b.y < DECK + 21 || b.s < 391.5))
  }
  *work(): Steps {
    const { stage, path } = this
    const still = yield* buildCore(stage.materials, path), solid = still.children.filter((o) => o.castShadow), deep = still.children.filter((o) => o.name.includes('|far|'))
    this.group.add(still)
    // On the ramp the last daylight still lies on the floor. Nothing down here may cut a piece out of it, by its shadow or by standing in its reflection.
    let whole = true
    this.updaters.push((b) => {
      const on = b.s > 230
      if (on === whole) return
      whole = on
      for (const o of solid) o.castShadow = on
      stage.unmirrored = on ? stage.unmirrored.filter((o) => o !== this.hall.mesh && !deep.includes(o)) : [...stage.unmirrored, this.hall.mesh, ...deep]
    })
    this.corridor()
    yield
    this.greatHall()
    yield
    this.valves()
    yield
    this.refinery()
    yield
    this.lock()
    yield
    this.vault()
    yield
    this.processor()
    yield
    this.interfaces()
    yield
    this.bench()
    yield
    this.dock()
    yield
    const bits = new Bits(Math.round(900 * stage.quality.current.particles)), size = new THREE.Vector2()
    this.group.add(bits.points)
    stage.unmirrored.push(bits.points)
    this.updaters.push((b) => {
      const thick = smooth(243, 250, b.s) * (1 - 0.75 * smooth(299, 302, b.s) * smooth(321, 318, b.s)) * (1 - 0.8 * smooth(341, 344, b.s))
      bits.update(b.camera, b.body, stage.renderer.getDrawingBufferSize(size).y, thick * (0.55 + 0.45 * this.hall.waves[0]!.w) * smooth(DECK + 14, DECK + 4, b.y))
      const here = this.words.find((w) => b.s > w.from && b.s < w.to && w.on())
      this.caption = here ? spoken(here.machine) || null : null
    })
    this.posts(3)
    this.finish()
  }

  // ── Small helpers ──
  /** Things that only exist while the robot is in this part; walls hide them before they are taken away. */
  private zone(from: number, to: number) { const g = new THREE.Group(); g.name = `${from}-${to}`; this.group.add(g); this.updaters.push((b) => { g.visible = b.s > from && b.s < to }); return g }
  private into<T extends THREE.Object3D>(g: THREE.Group, o: T, s: number, y: number, d: number, ry = 0, rx = 0, rz = 0) { o.applyMatrix4(this.path.frame(s, y, d, ry, rx, rz)); g.add(o); return o }
  private made(build: (b: Batch) => void) { const b = new Batch(this.stage.materials.all); build(b); return b.build() }
  private glowing(g: THREE.BufferGeometry) { const m = new THREE.MeshBasicMaterial(); return { mesh: new THREE.Mesh(g, m), color: m.color } }
  /** A picture of a machine that leaves room for its text: beside it, or below it on a tall screen. */
  private view(s: number, y: number, d: number, wide: number, fov = 38) {
    return (narrow: boolean): Shot => {
      if (narrow) { const far = wide * 2.25; return { position: this.at(s, y + 0.5, d + far), target: this.at(s, y - far * 0.19, d), fov: 34 } }
      const far = (wide * 0.95) / Math.tan(THREE.MathUtils.degToRad(fov / 2)) / 1.78 / 1.12, aside = far * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * 1.78 * 0.33
      return { position: this.at(s + aside * 1.25, y + 0.35, d + far), target: this.at(s + aside, y - 0.05, d), fov }
    }
  }
  private reading(id: Machine, s: number, reach: number, target: THREE.Vector3, shot: (narrow: boolean) => Shot) { this.stations.push({ id, s, target, shot, reach, quiet: true, wake: () => { this.hurry = id } }) }
  /** Somebody is reading: whatever this machine has not shown yet comes on now, one part after another. */
  private hurry: Machine | null = null
  private wave(i: 0 | 1, from: THREE.Vector3, level: number) { this.hall.wake(i, from, level); this.well.wake(i, from, level) }

  // ── The way in ──
  private corridor() {
    const zone = this.zone(200, 262), strips = [241.9, 245.0]
    for (const [i, s] of strips.entries()) {
      const l = this.lamp(s, BASE + 2.9, -1.2, BLUE, 13, 9, 1.8, 1.0), f = new Flicker(70 + i * 5, 0.16), bar = this.glowing(new THREE.BoxGeometry(1.3, 0.05, 0.10))
      this.into(zone, bar.mesh, s, BASE + 3.02, -1.2)
      this.updaters.push((b) => { if (b.s < 262) { const k = f.update(b.time, b.dt); l.set(k); cold(k, bar.color) } })
    }
    // Three thick lines of data, all the way from the lawn to the lock.
    const run = (d: number, y: number, s0: number, s1: number) => Array.from({ length: Math.ceil((s1 - s0) / 2) + 1 }, (_, i) => { const s = Math.min(s1, s0 + i * 2); return this.at(s, y - 0.05 * Math.abs(Math.sin(s * 0.8)), d) })
    const main = new Lines([
      { points: run(-4.25, BASE + 0.62, 246.4, 281), r: 0.13, speed: 9, every: 9 }, { points: run(-4.25, BASE + 1.02, 246.4, 281), r: 0.10, speed: 13, every: 13, tint: GOLD }, { points: run(-4.55, BASE + 0.80, 246.4, 281), r: 0.09, speed: -7, every: 7 },
      { points: run(-2.72, BASE + 1.42, 240, 247.4), r: 0.07, speed: 9, every: 6 }, { points: run(-2.72, BASE + 1.18, 240, 247.4), r: 0.05, speed: 12, every: 8, tint: GOLD },
    ], 0.7, 9)
    this.group.add(main.mesh)
    this.updaters.push((b) => { main.power.value = damp(main.power.value, 0.35 + 0.65 * this.hall.waves[0]!.w, 1.2, b.dt); main.mesh.visible = b.s < 300 })
  }

  // ── The great hall ──
  private greatHall() {
    const { hall, well } = towers(this.path), zone = this.zone(221, 312), r = rng(44)
    this.hall = new Towers(hall, 3)
    this.well = new Towers(well, 9)
    zone.add(this.hall.mesh)
    this.updaters.push((b) => { this.hall.update(b.dt, 23); this.well.update(b.dt, 13) })
    // Long lamps under the roof, running away from us.
    const tubes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.10, 11), flat('uniform float uPower; void main() { vec4 m = fogAt(vPlace); float run = smoothstep(0.0, 6.0, uPower * 90.0 - distance(vPlace.xz, cameraPosition.xz) * 0.8); gl_FragColor = vec4(mix(vec3(0.7, 1.9, 4.6) * (0.03 + run), m.rgb, m.a * 0.80), 1.0); }', { uPower: { value: 0 } }), 7 * 5)
    let n = 0
    for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) tubes.setMatrixAt(n++, this.path.frame(253.2 + i * 6.4, 17.3, -11 - j * 14.5))
    tubes.frustumCulled = false
    zone.add(tubes)
    const roof = (tubes.material as THREE.ShaderMaterial).uniforms.uPower!
    // Cables slung from tower to tower, and light that travels in them.
    const slung: Line[] = Array.from({ length: Math.round(15 * (0.5 + 0.5 * this.stage.quality.current.particles)) }, (_, i) => {
      const s = 251 + r() * 38, d = -9 - r() * 30, e = Math.min(296, s + r.range(5, 15)), y = r.range(-2, 10), y2 = y + r.range(-5, 4), sag = r.range(0.8, 2.6)
      return { points: Array.from({ length: 9 }, (_, k) => { const t = k / 8; return this.at(lerp(s, e, t), lerp(y, y2, t) - sag * 4 * t * (1 - t), lerp(d, d - 6 + (i % 3) * 5, t)) }), r: r.range(0.05, 0.10), speed: r.range(6, 15) * (r.chance(0.3) ? -1 : 1), every: r.range(10, 22), tint: r.chance(0.3) ? GOLD : BLUE }
    })
    const web = new Lines(slung, 0.2, 6)
    zone.add(web.mesh)
    const fill = [[250.5, BASE + 4.5, -5.5, 80, 20], [262, BASE + 5.5, -7, 90, 22], [274, DECK + 6, -7, 100, 22], [279, DECK + 5, -5, 60, 16], [294, DECK + 5.6, -5, 70, 18]].map(([s, y, d, p, range]) => ({ s: s!, l: this.stage.addLamp(this.at(s!, y!, d!), 0x6aa6ff, 0, range!), p: p! }))
    // Far below, where the shaft ends, something is still warm.
    const deep = this.lamp((SHAFT.from + SHAFT.to) / 2, BASE - 7.5, -1, GOLD, 70, 15, 9, 0.55)
    let seen = false
    this.updaters.push((b) => {
      if (!seen && b.s > MOUTH - 1.2) { seen = true; this.wave(0, this.at(MOUTH + 1, 0, -6), 1); this.cue('wave', this.at(MOUTH + 8, 2, -14), 1); this.notice = this.at(MOUTH + 12, 5, -22) }
      if (this.notice && b.s > MOUTH + 9) this.notice = null
      if (b.s > 313) return
      const on = clamp((this.hall.waves[0]!.z - 6) / 45)
      roof.value = damp(roof.value as number, seen ? 1 : 0, 0.7, b.dt)
      web.power.value = damp(web.power.value, seen ? 1 : 0.05, 0.8, b.dt)
      for (const f of fill) f.l.power = f.p * on * (0.92 + 0.08 * wander(b.time * 0.8, f.s))
      deep.set(0.75 + 0.25 * wander(b.time * 0.9, 5))
    })
  }

  // ── Programming languages: seven valves ──
  private valves() {
    const zone = this.zone(221, 300), group = groups.languages, name = plates(fit(namesOf('languages'), VALVES.count), 1.36, 0.46), envelope = lathe([[0.27, 0], [0.33, 0.10], [0.345, 0.45], [0.345, 1.02], [0.32, 1.26], [0.24, 1.46], [0.12, 1.58], [0.045, 1.62], [0.03, 1.72], [0, 1.73]], 30, { soft: true })
    const wire = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.11, -0.42], [-0.11, 0.30], [-0.055, 0.40], [0, 0.30], [0, -0.30], [0.055, -0.40], [0.11, -0.30], [0.11, 0.42]].map(([x, y]) => new THREE.Vector3(x, y, 0.02))), 60, 0.013, 6)
    const title = display(5.2, 0.66, plates([group.title], 5.2, 0.66).texture, { back: 1.2 })
    this.into(zone, title.mesh, valveAt(3), BASE + 4.52, -3.10)
    zone.add(this.made((b) => { b.add('dark', box(5.44, 0.86, 0.12, 0.03), this.path.frame(valveAt(3), BASE + 4.52, -3.18), { s: 259 }); for (const x of [-2.2, 2.2]) b.add('steel', cylinder(0.02, 0.5, 6, 0), this.path.frame(valveAt(3) + x, BASE + 4.1, -3.15), { s: 259 }) }))
    let lit = 0, soon = 0
    const list = Array.from({ length: VALVES.count }, (_, i) => {
      const s = valveAt(i), d = VALVE_D, power = { value: 0 }, shell = new THREE.Mesh(envelope, glass(0xa8ccff, power)), heat = this.glowing(wire), plate_ = display(1.34, 0.44, name.texture, { back: 1.4, seed: i })
      shell.renderOrder = 4
      name.crop(plate_.mesh.geometry, i)
      this.into(zone, shell, s, BASE + 0.99, d - 0.12); this.into(zone, heat.mesh, s, BASE + 1.66, d + 0.02); this.into(zone, plate_.mesh, s, BASE + 0.585, d + 0.385, 0, -0.56)
      const cap = new Lines([{ points: [this.at(s + 0.22, BASE + 3.62, d - 0.62), this.at(s + 0.10, BASE + 3.30, d - 0.4), this.at(s + 0.02, BASE + 3.05, d - 0.14), this.at(s, BASE + 2.8, d - 0.12)], r: 0.036, speed: 2.4, every: 1.6, soft: 2.5, tint: GOLD }], 0.2, 7)
      zone.add(cap.mesh)
      return { s, heat, shell: power, sign: plate_.power, lamp: this.lamp(s, BASE + 1.66, d + 0.35, 0xffa040, 9, 5.5, 2.3, 0.9), cap, on: 0, wanted: 0, f: new Flicker(i * 11 + 3, 0.05) }
    })
    this.updaters.push((b) => {
      if (b.s > 301) return
      if (this.hurry === 'languages' && lit < list.length && (soon -= b.dt) < 0) { soon = 0.24; const v = list.find((x) => !x.wanted)!; v.wanted = 1; this.cue('valve', this.at(v.s, BASE + 1.6, VALVE_D), lit++) }
      list.forEach((v, i) => {
        // Each one lights as it is passed, and stays lit.
        if (!v.wanted && b.s > v.s - 1.65) { v.wanted = 1; lit++; if (b.s < v.s + 1) this.cue('valve', this.at(v.s, BASE + 1.6, VALVE_D), i) }
        v.on = v.wanted ? Math.min(1, v.on + b.dt / 0.85) : 0
        const strike = v.on < 0.35 ? (wander(b.time * 13, i) > 0 ? 0.7 : 0.15) * smooth(0, 0.1, v.on) : smooth(0.3, 1, v.on), k = strike * v.f.update(b.time, b.dt)
        hot(k * (0.8 + 0.6 * Math.exp(-Math.max(0, v.on - 0.4) * 5)), v.heat.color)
        v.shell.value = k; v.sign.value = smooth(0.15, 0.9, v.on); v.lamp.set(k); v.cap.power.value = k
      })
      title.power.value = damp(title.power.value, lit ? 1 : 0, 2.4, b.dt)
    })
    this.reading('languages', valveAt(3), 5.6, this.at(valveAt(3), BASE + 1.8, VALVE_D), (narrow) => narrow ? this.view(valveAt(3), BASE + 2.0, VALVE_D, 8)(true) : { position: this.at(267.5, BASE + 2.7, 7.5), target: this.at(263.9, BASE + 1.95, VALVE_D), fov: 45 })
    this.words.push({ machine: 'languages', from: valveAt(0) - 1, to: valveAt(6) + 1.6, on: () => lit > 0 })
  }

  // ── Python and analytics: raw data in, clean columns out ──
  private refinery() {
    const zone = this.zone(262, 304), S = REFINERY.s, q = this.stage.quality.current.particles, count = Math.round(1500 * (0.35 + 0.65 * q)), r = rng(7), seeds = new Float32Array(count * 4)
    for (let i = 0; i < seeds.length; i++) seeds[i] = r()
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1) as unknown as THREE.InstancedBufferGeometry), power = { value: 0 }
    g.instanceCount = count
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4))
    const flow = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...additive, uniforms: { ...world, uPower: power },
      // The three rings each put something right: the first throws out what makes no sense, the second fills what is missing, the third puts it all in rows.
      vertexShader: /* glsl */ `attribute vec4 aSeed; uniform float uTime, uPower; varying vec2 vUv; varying vec3 vTint, vPlace;
        float wave(float a, float b) { return sin(a * 1.7 + b * 40.0) * 0.6 + sin(a * 2.9 + b * 70.0) * 0.4; }
        void main() {
          vUv = uv; float t = fract(aSeed.x + uTime * 0.052), x = mix(-4.35, 4.0, t), clean = smoothstep(-2.85, -2.35, x), full = smoothstep(-0.25, 0.25, x), rows = smoothstep(2.2, 3.0, x);
          float lane = floor(aSeed.y * 8.0), deep = floor(aSeed.z * 4.0), mess = 1.0 - 0.45 * clean - 0.30 * full;
          vec3 raw = vec3(0.0, wave(uTime * 0.9 + t * 9.0, aSeed.y) * 0.92, wave(uTime * 0.8 + t * 7.0, aSeed.z) * 0.92) * mess * mix(0.35, 1.0, smoothstep(-4.35, -3.6, x));
          raw.y += (1.0 - smoothstep(-4.35, -3.9, x)) * 0.9;
          vec3 grid = vec3(0.0, (lane - 3.5) * 0.235, (deep - 1.5) * 0.30), p = mix(raw, grid, clean * 0.35 + full * 0.35 + rows * 0.30); p.x = mix(x, floor(x * 5.0) / 5.0 + 0.1, rows * 0.85);
          float bad = step(0.84, aSeed.w), lost = step(aSeed.w, 0.18), after = max(0.0, x + 2.6), show = 1.0;
          if (bad > 0.5) { p.y -= after * after * 1.5; p.z += after * 0.5 * (aSeed.z - 0.5); show *= smoothstep(1.35, 0.7, after); }
          if (lost > 0.5) show *= smoothstep(-0.1, 0.1, x);
          vec3 dull = mix(vec3(0.20, 0.42, 0.95), vec3(0.85, 0.45, 0.22), step(0.55, aSeed.y)) * 0.8, blue = vec3(0.34, 0.95, 2.7), gold = vec3(2.8, 1.35, 0.34);
          vTint = mix(mix(dull, blue, clean), gold, max(rows, lost * (0.5 + 0.5 * full))); if (bad > 0.5) vTint = vec3(1.7, 0.42, 0.16);
          float flash = exp(-abs(x + 2.6) * 7.0) + exp(-abs(x) * 7.0) + exp(-abs(x - 2.6) * 7.0);
          vTint *= uPower * show * (1.0 + flash * 1.4) * smoothstep(0.0, 0.03, t) * smoothstep(1.0, 0.985, t) * (0.6 + 0.4 * sin(uTime * 5.0 + aSeed.w * 50.0));
          vec4 w = modelMatrix * vec4(p, 1.0); vPlace = w.xyz; vec4 m = viewMatrix * w; float size = mix(0.036 + aSeed.w * 0.05, 0.075, rows), turn = (aSeed.z * 6.3 + uTime * (aSeed.y - 0.5) * 3.0) * (1.0 - clean);
          m.xy += mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * size; gl_Position = projectionMatrix * m;
        }`,
      fragmentShader: `${fogGlsl} varying vec2 vUv; varying vec3 vTint, vPlace; void main() { vec2 p = abs(vUv - 0.5); gl_FragColor = vec4(vTint * smoothstep(0.5, 0.38, max(p.x, p.y)) * (1.0 - fogAt(vPlace).a * 0.7), 1.0); }`,
    }))
    flow.frustumCulled = false
    flow.renderOrder = 5
    this.into(zone, flow, S, DECK + 2.25, -5.1)
    this.stage.unmirrored.push(flow)
    const rings = [283.9, 286.5, 289.1].map((s, i) => { const o = this.glowing(new THREE.TorusGeometry(1.27, 0.022, 6, 64).rotateY(HALF)), wheel = this.made((b) => { for (let a = 0; a < 10; a++) b.add('steel', box(0.30, 0.10, 0.16, 0.02), new THREE.Matrix4().makeRotationX((a / 10) * TAU).multiply(new THREE.Matrix4().setPosition(0, 1.40, 0)), { s: 0, tint: 0xc8b48c }) }), seat = new THREE.Group(); seat.add(wheel); this.into(zone, o.mesh, s, DECK + 2.25, -5.1); this.into(zone, seat, s, DECK + 2.25, -5.1); return { o, wheel, i } })
    // The columns at its end. How high they stand only shows that something is being counted.
    const bars = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.115, 0.115, 2.7, 16, 1, true), new THREE.ShaderMaterial({
      ...additive, side: THREE.DoubleSide, uniforms: { ...world, uPower: power },
      vertexShader: 'varying vec2 vUv; varying vec3 vPlace, vN; varying float vId; void main() { vUv = uv; vId = float(gl_InstanceID); vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vPlace = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${fogGlsl} varying vec2 vUv; varying vec3 vPlace, vN; varying float vId; uniform float uPower;
        void main() { float n = texture2D(uNoise, vec2(vId * 0.137 + 0.05, uTime * 0.012 + vId * 0.31)).r, top = mix(0.02, clamp((n - 0.28) * 1.9, 0.10, 0.94), smoothstep(0.35, 1.0, uPower)), face = abs(dot(normalize(vN), normalize(cameraPosition - vPlace)));
          float cell = step(0.22, fract(vUv.y * 22.0)), body = step(vUv.y, top) * cell * (0.35 + 0.65 * vUv.y / max(top, 0.05)), lid = smoothstep(0.022, 0.0, abs(vUv.y - top)), drop = smoothstep(0.03, 0.0, abs(vUv.y - (1.0 - fract(uTime * 0.7 + vId * 0.37)))) * step(top, vUv.y);
          vec3 c = vec3(2.4, 1.15, 0.30) * (body * 0.42 * face + lid * 1.6 + drop * 0.7) * uPower + vec3(0.10, 0.16, 0.24) * pow(1.0 - face, 2.5);
          gl_FragColor = vec4(c * (1.0 - fogAt(vPlace).a * 0.7), 1.0); }`,
    }), 8)
    for (let i = 0; i < 8; i++) bars.setMatrixAt(i, this.path.frame(290.06 + i * 0.27, DECK + 2.26, -4.6))
    bars.frustumCulled = false
    bars.renderOrder = 4
    zone.add(bars)
    const sign = display(6.3, 2.0, board('analytics', 6.3, 2.0, 2), { seed: 2 })
    this.into(zone, sign.mesh, S, DECK + 5.32, -3.36)
    zone.add(this.made((b) => { b.add('dark', box(6.54, 2.24, 0.14, 0.03), this.path.frame(S, DECK + 5.32, -3.45), { s: S }) }))
    const lamps = [this.lamp(S - 1.3, DECK + 2.3, -3.6, BLUE, 20, 9, 3.4, 0.35), this.lamp(S + 4.4, DECK + 2.0, -3.7, GOLD, 16, 8, 2.6, 0.4)]
    let on = 0, wanted = 0
    this.updaters.push((b) => {
      if (b.s < 262 || b.s > 304) return
      if (!wanted && b.s > S - 7) { wanted = 1; this.cue('refine', this.at(S, DECK + 2, -5), 1) }
      on = wanted ? Math.min(1, on + b.dt / 2.2) : 0
      power.value = on
      rings.forEach(({ o, wheel, i }) => { const k = smooth(0.1 + i * 0.22, 0.4 + i * 0.22, on) * (0.85 + 0.15 * Math.sin(b.time * 6 + i * 2)); (i === 2 ? hot : cold)(k * 0.8, o.color); wheel.rotation.x += b.dt * on * (i % 2 ? -0.7 : 0.55) })
      sign.power.value = smooth(0.15, 0.8, on)
      lamps[0]!.set(on * (0.9 + 0.1 * wander(b.time * 3, 2))); lamps[1]!.set(smooth(0.5, 1, on))
    })
    this.reading('analytics', S, 4.4, this.at(S, DECK + 2.4, -5), (narrow) => narrow ? this.view(S, DECK + 3.4, -4.6, 7.4)(true) : { position: this.at(S + 5.2, DECK + 3.0, 10.6), target: this.at(S + 4.4, DECK + 3.1, -4.6), fov: 42 })
    this.words.push({ machine: 'analytics', from: REFINERY.from, to: REFINERY.to, on: () => on > 0.3 })
  }

  // ── Backend engineering: nothing passes that has not been checked ──
  private lock() {
    const zone = this.zone(262, 326), L = LOCK, mid = (L.from + L.to) / 2, y = DECK + 1.35, blades: THREE.Object3D[] = [], n = 9, R = L.r + 0.06
    const wheel = new THREE.Group(), half = Math.PI / n
    // One blade: from its hinge on the ring to a little past the middle, and round to the next hinge.
    const tip = (a: number, k: number): [number, number] => [Math.cos(a) * k - R, Math.sin(a) * k], shape = plate([[0, 0], tip(half * 0.9, R * 1.02), tip(half * 2.3, R * 1.0), tip(half * 2.4, R * 0.55), tip(half * 3.2, 0.16), [-R - 0.10, -0.05], [-R * 0.5, -0.10]], 0.07, 0.014)
    const blade = this.made((b) => { b.add('steel', shape, new THREE.Matrix4(), { s: 0, tint: 0x98a4b2 }); b.add('accent', box(R * 0.62, 0.07, 0.085, 0.01), new THREE.Matrix4().makeRotationZ(0.02).setPosition(-R * 0.52, 0.03, 0), { s: 0, tint: 0xd8a060 }) })
    for (let i = 0; i < n; i++) { const hinge = new THREE.Group(), leaf = i ? blade.clone() : blade, a = (i / n) * TAU; hinge.position.set(Math.cos(a) * R, Math.sin(a) * R, (i - n / 2) * 0.018); hinge.rotation.z = a; leaf.traverse((o) => { o.matrixAutoUpdate = true }); hinge.add(leaf); wheel.add(hinge); blades.push(leaf) }
    this.into(zone, wheel, mid, y, 0, HALF)
    const lights = Array.from({ length: 6 }, (_, i) => { const a = Math.PI * (0.10 + (i / 5) * 0.80), o = this.glowing(new THREE.SphereGeometry(0.085, 14, 10)); this.into(zone, o.mesh, L.from - 0.16, y + Math.sin(a) * (R + 0.42), Math.cos(a) * (R + 0.42)); return { ...o, glow: this.glows.add(this.at(L.from - 0.2, y + Math.sin(a) * (R + 0.42), Math.cos(a) * (R + 0.42)), 0.9, GOLD, 0) } })
    const sign = display(4.4, 2.44, board('backend', 4.4, 2.44, 1), { seed: 4 })
    this.into(zone, sign.mesh, 294.7, DECK + 2.62, -3.18)
    // Requests go in on the blue line, answers come back on the golden one.
    const pipes = new Lines([
      { points: [292.6, 294.6, 296.6, 298.2].map((s) => this.at(s, DECK + 0.55, -3.9)), r: 0.12, speed: 5, every: 2.6, soft: 2 }, { points: [292.6, 294.6, 296.6, 298.2].map((s) => this.at(s, DECK + 0.92, -3.9)), r: 0.12, speed: -5, every: 3.1, soft: 2, tint: GOLD },
      { points: [this.at(292.2, DECK + 0.55, -7.0), this.at(292.4, DECK + 0.55, -5.4), this.at(292.6, DECK + 0.55, -3.9)], r: 0.12, speed: 5, every: 2.6, soft: 2 }, { points: [this.at(292.2, DECK + 0.92, -7.0), this.at(292.4, DECK + 0.92, -5.4), this.at(292.6, DECK + 0.92, -3.9)], r: 0.12, speed: -5, every: 3.1, soft: 2, tint: GOLD },
      { points: [this.at(297.95, DECK + 0.62, -3.55), ...Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1 - i / 16); return this.at(297.88, y + Math.sin(a) * 3.12, Math.cos(a) * 3.12) }), this.at(297.88, y + 2.62, 0)], r: 0.055, speed: 3, every: 1.9, soft: 2 },
    ], 1, 10)
    zone.add(pipes.mesh)
    const scan = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.5), flat(/* glsl */ `uniform float uPower; uniform vec3 uTone; void main() { vec2 p = (vUv - 0.5) * vec2(5.2, 3.5), g = abs(fract(p * 4.0) - 0.5); float line = smoothstep(0.46, 0.5, max(g.x, g.y)), rim = smoothstep(0.5, 0.44, abs(vUv.x - 0.5)) * smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
      gl_FragColor = vec4(uTone * (line * 0.75 + 0.10 + smoothstep(0.04, 0.0, abs(vUv.y - fract(uTime * 1.7)))) * rim * uPower, 1.0); }`, { uPower: { value: 0 }, uTone: { value: new THREE.Color(0.5, 1.4, 3.6) } }, { ...additive, side: THREE.DoubleSide }))
    scan.renderOrder = 6
    scan.matrixAutoUpdate = false
    zone.add(scan)
    this.stage.unmirrored.push(scan)
    const lamp = this.lamp(L.from - 0.8, DECK + 3.5, 0.2, BLUE, 26, 9, 2.4, 0.6), su = (scan.material as THREE.ShaderMaterial).uniforms, blue = new THREE.Color(BLUE), gold = new THREE.Color(GOLD)
    let t = -1, open = 0, speed = 0, told = false
    this.updaters.push((b) => {
      if (b.s < 262 || b.s > 326) return
      if (t < 0 && b.s > L.from - 9.5) { t = 0; this.cue('scan', this.at(L.from, y, 0), 1) }
      if (t >= 0) t += b.dt
      sign.power.value = t < 0 ? 0 : smooth(0, 0.9, t)
      pipes.power.value = damp(pipes.power.value, t < 0 ? 0.12 : 1, 2, b.dt)
      // The light goes to meet the robot, passes through it, and comes back with an answer.
      const go = smooth(0.05, 0.75, t) * smooth(1.45, 0.75, t), at = lerp(L.from - 0.3, Math.max(b.s - 0.4, L.from - 9), go)
      scan.matrix.copy(this.path.frame(at, DECK + 1.75, 0, HALF)); scan.matrixWorldNeedsUpdate = true
      su.uPower!.value = t < 0 ? 0 : smooth(0, 0.12, t) * smooth(1.5, 1.35, t) * 0.8
      ;(su.uTone!.value as THREE.Color).copy(blue).lerp(gold, smooth(0.7, 0.85, t)).multiplyScalar(2.4)
      lights.forEach((l, i) => { const k = t < 0 ? 0.06 : smooth(0.75 + i * 0.09, 0.85 + i * 0.09, t); hot(k * 0.34, l.color); this.glows.level[l.glow] = k * 0.8 })
      if (t > 1.3 && !told) { told = true; this.cue('gate', this.at(mid, y, 0), 1) }
      // Heavy blades: slow to start, and they knock against their stops.
      if (told) { speed += (1.12 - open) * 34 * b.dt - speed * 6.2 * b.dt; open += speed * b.dt; if (open > 1.12) { open = 1.12; speed *= -0.25 } }
      for (const k of blades) k.rotation.z = -open
      lamp.set(t < 0 ? 0.3 : 0.45 + 0.55 * smooth(1.2, 1.6, t))
      ;(lamp.light.color as THREE.Color).copy(blue).lerp(gold, smooth(0.9, 1.4, t))
    })
    this.reading('backend', 294.6, 2.6, this.at(294.7, DECK + 2.6, -3.2), (narrow) => narrow ? this.view(294.7, DECK + 2.4, -3.2, 5)(true) : { position: this.at(297.0, DECK + 2.5, 5.6), target: this.at(296.7, DECK + 2.35, -3.2), fov: 40 })
    this.words.push({ machine: 'backend', from: REFINERY.to, to: L.to, on: () => t > 0.3 })
  }

  // ── Databases: the archive still knows where everything is ──
  private vault() {
    const zone = this.zone(290, 344), W = DRAWER, name = plates(fit(namesOf('databases'), DRAWERS.length), W.w - 0.14, W.h - 0.14, 2)
    const drawer = this.made((b) => {
      b.add('enamel', box(W.w, W.h, 0.08, 0.02), new THREE.Matrix4(), { s: 0, tint: 0x56616c }); b.add('dark', box(W.w - 0.12, 0.05, 0.86, 0), new THREE.Matrix4().setPosition(0, -W.h / 2 + 0.05, -0.45), { s: 0 }); for (const x of [-1, 1]) b.add('dark', box(0.03, W.h - 0.14, 0.86, 0), new THREE.Matrix4().setPosition(x * (W.w / 2 - 0.08), -0.02, -0.45), { s: 0 })
      b.add('steel', box(0.62, 0.045, 0.05, 0.012), new THREE.Matrix4().setPosition(0, -W.h / 2 + 0.03, 0.075), { s: 0 }); for (let i = 0; i < 13; i++) b.add('enamel', box(0.012, W.h - 0.22, 0.62, 0), new THREE.Matrix4().makeRotationY(HALF).setPosition(-W.w / 2 + 0.20 + i * 0.155, 0.0, -0.42), { s: 0, tint: i % 4 ? 0xcfc6a8 : 0xc87a40 })
    })
    const list = DRAWERS.map(([s, y], i) => {
      const body = i ? drawer.clone() : drawer, seat = new THREE.Group(), face = display(W.w - 0.14, W.h - 0.14, name.texture, { back: 0.7, seed: i + 10 })
      name.crop(face.mesh.geometry, i); face.mesh.position.z = 0.046; body.traverse((o) => { o.matrixAutoUpdate = true }); body.add(face.mesh); seat.add(body)
      this.into(zone, seat, s, DECK + y, W.d)
      const inside = this.glowing(new THREE.BoxGeometry(W.w - 0.2, 0.02, 0.5)); inside.mesh.position.set(0, W.h / 2 - 0.10, -0.40); body.add(inside.mesh)
      return { s, y, body, sign: face.power, inside, out: 0, speed: 0, wanted: 0, glow: this.glows.add(this.at(s, DECK + y + 0.2, W.d + 0.3), 2.2, GOLD, 0) }
    })
    // Rows that belong together are joined: right angles only, the way one draws it.
    const D = W.d + 0.80, joins = new Lines(DRAWERS.slice(1).map(([s, y], i) => { const [a, h] = DRAWERS[i]!, m = (a + W.w / 2 + s - W.w / 2) / 2, p = [[a + W.w / 2 - 0.12, h], [m - 0.05, h], [m, h + Math.sign(y - h) * 0.05], [m, y - Math.sign(y - h) * 0.05], [m + 0.05, y], [s - W.w / 2 + 0.12, y]]; return { points: p.map(([x, v]) => this.at(x!, DECK + v!, D - 0.06)), r: 0.030, speed: 2.2, every: 1.5, soft: 2.2, tint: i % 2 ? BLUE : GOLD } }), 0.3, 8)
    zone.add(joins.mesh)
    const title = display(6.6, 0.70, plates([groups.databases.title], 6.6, 0.70).texture, { back: 1.2, seed: 6 })
    this.into(zone, title.mesh, 310.6, DECK + 5.62, -2.92)
    zone.add(this.made((b) => { b.add('dark', box(6.86, 0.92, 0.12, 0.03), this.path.frame(310.6, DECK + 5.62, -3.0), { s: 310 }); for (const x of [-2.9, 2.9]) b.add('steel', cylinder(0.022, 0.8, 6, 0), this.path.frame(310.6 + x, DECK + 6.42, -3.0), { s: 310 }) }))
    // The arm that used to fetch them.
    const mast = new THREE.Group(), head = new THREE.Group(), fingers: THREE.Object3D[] = []
    mast.add(this.made((b) => { b.add('dark', box(0.20, 6.1, 0.16, 0.02), new THREE.Matrix4().setPosition(0, 3.2, 0), { s: 0 }); b.add('steel', box(0.06, 6.0, 0.05, 0), new THREE.Matrix4().setPosition(0, 3.2, 0.10), { s: 0 }); for (const y of [0.16, 6.24]) b.add('accent', box(0.62, 0.22, 0.34, 0.03), new THREE.Matrix4().setPosition(0, y, 0), { s: 0, tint: 0xc08a50 }) }))
    head.add(this.made((b) => { b.add('enamel', box(0.52, 0.42, 0.30, 0.05), new THREE.Matrix4().setPosition(0, 0, 0.10), { s: 0, tint: 0x8c98a4 }); b.add('steel', cylinder(0.05, 0.75, 12), new THREE.Matrix4().makeRotationX(HALF).setPosition(0, 0, -0.28), { s: 0 }); b.add('dark', cylinder(0.11, 0.05, 18, 0.01), new THREE.Matrix4().makeRotationX(HALF).setPosition(0, 0.06, 0.27), { s: 0 }) }))
    for (const side of [-1, 1]) { const f = this.made((b) => { b.add('steel', box(0.05, 0.10, 0.34, 0.01), new THREE.Matrix4().setPosition(0, 0, -0.70), { s: 0 }) }); f.position.x = side * 0.13; f.traverse((o) => { o.matrixAutoUpdate = true }); head.add(f); fingers.push(f) }
    const eye = this.glowing(new THREE.CircleGeometry(0.075, 18)); eye.mesh.position.set(0, 0.06, 0.30); head.add(eye.mesh)
    mast.add(head)
    zone.add(mast)
    mast.matrixAutoUpdate = head.matrixAutoUpdate = true
    const lamps = [this.lamp(305.6, DECK + 5.9, -1.6, 0xffc47a, 30, 11, 3.0, 0.7), this.lamp(310.8, DECK + 5.9, -1.6, 0xffc47a, 30, 11, 3.0, 0.7), this.lamp(316, DECK + 5.9, -1.6, 0xffc47a, 30, 11, 3.0, 0.7)], bulbs = [305.6, 310.8, 316].map((s) => { const o = this.glowing(new THREE.CylinderGeometry(0.16, 0.20, 0.10, 20)); this.into(zone, o.mesh, s, DECK + 5.98, -1.6); return o })
    zone.add(this.made((b) => { for (const s of [305.6, 310.8, 316]) { b.add('dark', cylinder(0.02, 0.6, 8, 0), this.path.frame(s, DECK + 6.42, -1.6), { s }); b.add('accent', lathe([[0.09, 0.15], [0.33, 0], [0.34, 0], [0.10, 0.17], [0.05, 0.18]], 26), this.path.frame(s, DECK + 5.98, -1.6), { s, tint: 0x6a7884 }) } }))
    let place = VAULT.from - 0.4, high = 3.2, reach = 0, found = 0, next = 0, light = 0, soon = 0
    const beat = [0, 0, 0]
    this.updaters.push((b) => {
      if (b.s < 290 || b.s > 344) return
      const here = b.s > L_IN
      light = damp(light, here ? 1 : 0, 2.4, b.dt)
      lamps.forEach((l, i) => { const k = b.s > [L_IN, 304.6, 310][i]! || beat[i]! > 0 ? 1 : 0; if (k && !beat[i]) this.cue('relay', this.at(305.6 + i * 5.2, DECK + 5.9, -1.6), 1.6); beat[i] = Math.max(beat[i]!, k ? Math.min(1, beat[i]! + b.dt / 0.5) : 0); const on = beat[i]! < 0.6 ? (wander(b.time * 17, i) > 0 ? 0.8 : 0.1) * (beat[i]! > 0 ? 1 : 0) : 1; l.set(on); hot(on * 0.9, bulbs[i]!.color) })
      // It fetches the drawer the robot is heading for.
      if (this.hurry === 'databases' && next < list.length && (soon -= b.dt) < 0) { soon = 0.42; list[next]!.wanted = 1; next++ }
      while (next < list.length && b.s > list[next]!.s - 2.7) { list[next]!.wanted = 1; next++ }
      const goal = list[clamp(next - 1, 0, list.length - 1)]!, side = goal.s + W.w / 2 + 0.13, target = next ? { s: side, y: goal.y } : { s: VAULT.from - 0.4, y: 3.2 }
      place = damp(place, target.s, 5.5, b.dt); high = damp(high, target.y, 6.5, b.dt)
      const there = next > 0 && Math.abs(place - side) < 0.22 && Math.abs(high - goal.y) < 0.16
      if (Math.abs(place - target.s) > 0.6) this.cue('arm', this.at(place, DECK + high, W.d + 1), 0.7)
      list.forEach((d, i) => {
        if (d.wanted && (there || i < next - 1) && d.wanted < 2) { d.wanted = 2; found++; if (Math.abs(b.s - d.s) < 6) this.cue('drawer', this.at(d.s, DECK + d.y, W.d), 1) }
        const want = d.wanted === 2 ? 0.62 : 0
        d.speed += (want - d.out) * 60 * b.dt - d.speed * 9 * b.dt; d.out = clamp(d.out + d.speed * b.dt, 0, 0.72)
        d.body.position.z = d.out
        const k = smooth(0.05, 0.5, d.out); d.sign.value = damp(d.sign.value, k, 5, b.dt); hot(k * 0.35, d.inside.color); this.glows.level[d.glow] = k * 0.40
      })
      reach = damp(reach, there ? 0.30 + goal.out * 0.5 : 0, 8, b.dt)
      mast.position.copy(this.at(place, DECK, W.d + 1.07)); mast.rotation.y = this.path.angle(place)
      head.position.set(0, high, reach * 0.4 - 0.1); fingers.forEach((f, i) => { f.position.x = (i ? 1 : -1) * lerp(0.17, 0.09, smooth(0, 0.4, reach)) })
      hot(light * (0.5 + 0.5 * smooth(0.1, 0.4, reach)), eye.color)
      joins.power.value = damp(joins.power.value, found >= list.length ? 1 : 0, 1.6, b.dt)
      title.power.value = damp(title.power.value, here ? 1 : 0, 2.2, b.dt)
    })
    this.reading('databases', 310.6, 5.6, this.at(310.6, DECK + 2.6, W.d), (narrow) => narrow ? this.view(310.6, DECK + 3.4, W.d, 8.2)(true) : { position: this.at(316.0, DECK + 3.0, 10.2), target: this.at(315.0, DECK + 3.05, W.d), fov: 44 })
    this.words.push({ machine: 'databases', from: VAULT.from, to: VAULT.to, on: () => light > 0.5 })
  }

  // ── The processor: what all of this was for ──
  private processor() {
    const zone = this.zone(297, 358), C = CORE, centre = this.at(C.s, C.y, C.d), power = { value: 0.1 }, tone = { value: new THREE.Color() }, r = rng(77), ink = { value: 0 }
    zone.add(this.well.mesh)
    // A lattice of thoughts, or whatever a machine has instead.
    const nodes: THREE.Vector3[] = [], lines: number[] = [], seed: number[] = [], dots: number[] = [], kind: number[] = []
    for (let i = 0; i < 230; i++) { const k = i < 150 ? 1 : 0.55, y = 1 - (2 * ((i % 150) + 0.5)) / (i < 150 ? 150 : 80), q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996; nodes.push(new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q).multiplyScalar(2.25 * k * r.range(0.93, 1.07))) }
    nodes.forEach((p, i) => { dots.push(p.x, p.y, p.z); kind.push(r()); nodes.map((m, j) => ({ j, d: m.distanceTo(p) })).filter((x) => x.j > i).sort((x, y) => x.d - y.d).slice(0, 3).forEach(({ j }) => { const m = nodes[j]!, s = r(); lines.push(p.x, p.y, p.z, m.x, m.y, m.z); seed.push(s, 0, s, 1) }) })
    const web = new THREE.BufferGeometry(), cloud = new THREE.BufferGeometry(), shared = { ...world, uPower: power, uTone: tone, uSize: { value: 900 } }
    web.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)); web.setAttribute('aRun', new THREE.Float32BufferAttribute(seed, 2)); cloud.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3)); cloud.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1))
    const lattice = new THREE.Group(), breathe = 'vec3 p = position * (1.0 + 0.04 * sin(uTime * 1.3 + position.y * 2.0) * uPower);'
    lattice.add(
      new THREE.LineSegments(web, new THREE.ShaderMaterial({ ...additive, uniforms: shared, vertexShader: `attribute vec2 aRun; uniform float uTime, uPower; varying vec2 vRun; void main() { vRun = aRun; ${breathe} gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`, fragmentShader: 'uniform vec3 uTone; uniform float uTime, uPower; varying vec2 vRun; void main() { float k = fract(uTime * (0.25 + vRun.x * 0.7) + vRun.x * 9.0); float run = exp(-abs(vRun.y - k) * 9.0); gl_FragColor = vec4(uTone * (0.10 + run * 1.5 * uPower) * (0.25 + 0.75 * uPower), 1.0); }' })),
      new THREE.Points(cloud, new THREE.ShaderMaterial({ ...additive, uniforms: shared, vertexShader: `attribute float aKind; uniform float uTime, uPower, uSize; varying float vK; void main() { ${breathe} vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; vK = 0.35 + 0.65 * sin(uTime * (1.0 + aKind * 4.0) + aKind * 50.0); gl_PointSize = uSize * (0.05 + 0.10 * aKind) / -m.z; }`, fragmentShader: 'uniform vec3 uTone; uniform float uPower; varying float vK; void main() { float a = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uTone * smoothstep(0.5, 0.0, a) * (0.2 + vK * 2.2 * uPower), 1.0); }' })),
    )
    lattice.traverse((o) => { o.frustumCulled = false; o.renderOrder = 5 })
    const holder = new THREE.Group()
    holder.add(lattice)
    this.into(zone, holder, C.s, C.y, C.d)
    const heart = this.glows.add(centre, 9, 0xffffff, 0), halo = this.glows.add(centre, 26, BLUE, 0)
    // Three rings in each other, hung like a compass so that nothing could ever disturb them.
    const inlay = [0, 1, 2].map(() => new THREE.MeshBasicMaterial()), gimbals = [3.35, 4.05, 4.75].map((rad, i) => {
      const o = new THREE.Group()
      o.add(this.made((b) => {
        b.add('steel', ring(rad, 0.16, 0.42 - i * 0.05, 96, 0.03), new THREE.Matrix4(), { s: 0, tint: 0x9aa8ba })
        for (let a = 0; a < 16; a++) b.add('dark', box(0.26, 0.50 - i * 0.05, 0.34, 0.03), new THREE.Matrix4().makeRotationY((a / 16) * TAU).multiply(new THREE.Matrix4().setPosition(rad, 0, 0)), { s: 0 })
        for (const a of [0, Math.PI]) b.add('accent', cylinder(0.13, 0.62, 16, 0.02), new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeRotationZ(HALF)).setPosition(Math.cos(a) * (rad + 0.34), 0, 0), { s: 0, tint: 0xd09a50 })
      }), ...[-1, 1].map((e) => { const m = new THREE.Mesh(new THREE.TorusGeometry(rad + e * 0.085, 0.022, 6, 110).rotateX(HALF), inlay[i]!); return m }))
      o.traverse((m) => { m.matrixAutoUpdate = true })
      const seat = new THREE.Group(); seat.add(o); this.into(zone, seat, C.s, C.y, C.d)
      return o
    })
    // Everything it knows of, running round it in letters as tall as a door handle is high.
    const words = band('exposure', 110), high = 0.86, turns = Math.max(1, Math.round((TAU * 6.1) / high / words.ratio)), rad = (turns * high * words.ratio) / TAU, text = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, high, 120, 1, true), flat(/* glsl */ `uniform sampler2D uMap; uniform float uPower, uTurn; uniform vec3 uMiddle;
      void main() {
        float front = smoothstep(-0.2, 0.35, dot(normalize(vPlace.xz - uMiddle.xz), normalize(cameraPosition.xz - uMiddle.xz))); vec2 uv = vec2(vUv.x * ${turns.toFixed(1)} + uTurn, vUv.y);
        vec4 s = texture2D(uMap, uv), soft = textureLod(uMap, uv, 3.5); float edge = smoothstep(0.045, 0.0, min(vUv.y, 1.0 - vUv.y));
        vec3 c = (vec3(0.75, 1.55, 3.1) * (s.r * 1.6 + soft.r * 0.35) + vec3(3.0, 1.5, 0.4) * s.g * 1.5) * front + vec3(0.25, 0.65, 1.7) * (0.020 + edge * 0.30) * (0.35 + 0.65 * front);
        gl_FragColor = vec4(c * uPower * (1.0 - fogAt(vPlace).a * 0.45), front * 0.80 * min(1.0, uPower)); }`, { uMap: { value: words.texture }, uPower: ink, uTurn: { value: 0 }, uMiddle: { value: centre } }, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide }))
    text.renderOrder = 7
    text.frustumCulled = false
    this.into(zone, text, C.s, C.y - 0.1, C.d, Math.PI)
    const turning = (text.material as THREE.ShaderMaterial).uniforms.uTurn!
    // Lines from the well's wall into the core, at every height.
    const feed: Line[] = []
    for (let i = 0; i < 16; i++) { const a = Math.PI + 0.12 + ((i * 0.618) % 1) * (Math.PI - 0.24), h = -20 + ((i * 7) % 16) * 2.6, c = Math.cos(a), z = Math.sin(a), q = (k: number, y: number) => this.at(C.s + c * k, C.y + y, C.d + z * k); feed.push({ points: [q(RADIUS - 0.6, h), q(RADIUS * 0.72, h * 0.72 + 0.6), q(RADIUS * 0.45, h * 0.36), q(2.6, h * 0.10)].map((p) => p), r: 0.085, speed: 11, every: 15, soft: 0.8, tint: i % 3 ? BLUE : GOLD }) }
    const veins = new Lines(feed, 0.3, 7)
    zone.add(veins.mesh)
    // Rings of light on the balconies, lit from the core outwards.
    const levels = Array.from({ length: 16 }, (_, k) => k - 8), hoops = new THREE.InstancedMesh(new THREE.TorusGeometry(RADIUS - 1.62, 0.05, 5, 110, Math.PI + 1.36).rotateX(HALF).rotateY(Math.PI + 0.68), flat('uniform float uFar; varying float vH; void main() { vec4 m = fogAt(vPlace); float d = uFar - vH; vec3 c = vec3(0.45, 1.30, 3.6) * (0.05 + smoothstep(0.0, 2.0, d)) + vec3(3.4, 1.7, 0.5) * exp(-abs(d - 1.0) * 0.6) * step(0.0, uFar); gl_FragColor = vec4(mix(c, m.rgb, m.a * 0.55), 1.0); }', { uFar: { value: -9 }, uFrom: { value: C.y } }, { vertexShader: 'uniform float uFrom; varying vec2 vUv; varying vec3 vPlace; varying float vH; void main() { vUv = uv; vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.0); vPlace = p.xyz; vH = abs(p.y - uFrom); gl_Position = projectionMatrix * viewMatrix * p; }' }), levels.length)
    levels.forEach((k, i) => hoops.setMatrixAt(i, this.path.frame(C.s, DECK - 1.2 + k * 5.4 - 0.10, C.d)))
    hoops.frustumCulled = false
    zone.add(hoops)
    const far = (hoops.material as THREE.ShaderMaterial).uniforms.uFar!
    const lamp = this.stage.addLamp(this.at(C.s, C.y, C.d + 5.4), BLUE, 60, 30), rim = [this.stage.addLamp(this.at(C.s - 7, DECK + 4.6, -5), 0x5a98ff, 40, 17), this.stage.addLamp(this.at(C.s + 7, DECK + 4.6, -5), 0x5a98ff, 40, 17)], below = this.stage.addLamp(this.at(C.s, DECK - 6, 3), GOLD, 40, 13)
    const shaft = beam(34, 1.1, 2.2, 0x8fc0ff, 0.0, 1), shaftPower = (shaft.material as THREE.ShaderMaterial).uniforms.uPower!
    this.into(zone, shaft, C.s, C.y + 34, C.d)
    // The console on the island.
    const knob = this.glowing(new THREE.SphereGeometry(0.105, 20, 14)), spot = this.lamp(C.s, DECK + 1.35, -1.9, GOLD, 5, 5, 1.2, 0.7)
    this.into(zone, knob.mesh, C.s, ISLAND.y + 1.12, -2.10)
    let on = 0, spin = 0, turn = 0, ripple = -9, wait = 0
    this.updaters.push((b) => {
      if (b.s < 297 || b.s > 358) return
      on = damp(on, this.coreWanted, 1.1, b.dt)
      const near = smooth(9, 2, Math.abs(b.s - C.s)), asleep = 0.10 + 0.10 * near + 0.04 * Math.sin(b.time * 0.9), level = Math.max(asleep, on * (0.94 + 0.06 * Math.sin(b.time * 2.1)))
      power.value = level
      tone.value.setRGB(lerp(0.30, 1.25, on * 0.55), lerp(0.75, 1.35, on), lerp(2.0, 2.5, on))
      ink.value = Math.max(0.34 * smooth(319, 325, b.s) * (0.85 + 0.15 * wander(b.time * 2, 3)), on * 1.15)
      spin = damp(spin, on, 0.6, b.dt)
      lattice.rotation.y += b.dt * (0.04 + 0.35 * spin); lattice.rotation.x = 0.2 + 0.12 * Math.sin(b.time * 0.3)
      turning.value = ((turning.value as number) + b.dt * (0.004 + 0.016 * spin)) % 1
      turn += b.dt * spin
      // Asleep they hang as they stopped; awake they find each other again.
      const still = [[0.42, 0.3, 0.5], [1.05, 1.2, -0.35], [0.18, 2.1, 0.16]] as const
      gimbals.forEach((g, i) => { const [x, y, z] = still[i]!; g.rotation.set(x + turn * (0.42 - i * 0.10) + 0.02 * Math.sin(b.time * 0.5 + i), y + turn * (0.22 + i * 0.13) * (i % 2 ? -1 : 1), z + 0.25 * Math.sin(turn * 0.6 + i)) })
      inlay.forEach((m, i) => { const k = Math.max(0.06 + 0.05 * near, smooth(0.2 + i * 0.2, 0.5 + i * 0.2, on)); if (i === 1) hot(k * 0.8, m.color); else cold(k * 0.75, m.color) })
      this.glows.level[heart] = 0.10 * asleep + on * 0.9; this.glows.level[halo] = 0.12 + on * 0.42
      lamp.power = 45 + 330 * on; lamp.color.setRGB(lerp(0.12, 0.45, on), lerp(0.36, 0.55, on), 1)
      for (const l of rim) l.power = 34 + 46 * on
      below.power = 34 + 50 * on
      veins.power.value = 0.10 + on * 0.95
      shaftPower.value = 0.05 + on * 0.55
      if (this.coreWanted && ripple < 0) ripple = 0
      if (ripple >= 0) ripple = Math.min(90, ripple + b.dt * 14)
      far.value = ripple
      hot(Math.max(0.25 + 0.2 * Math.sin(b.time * 3), on * 0.8), knob.color); spot.set(0.5 + 0.5 * on)
      if (on > 0.6 && (wait -= b.dt) < 0) { wait = 0.5 + Math.random() * 0.8; this.cue('tick', this.at(C.s + (Math.random() - 0.5) * 16, C.y, C.d), 0.6) }
    })
    this.stations.push({
      id: 'exposure', s: C.s, target: this.at(C.s, ISLAND.y + 1.2, -2.1),
      shot: (narrow) => narrow ? { position: this.at(C.s, DECK + 3.4, 13.5), target: this.at(C.s, DECK - 2.4, -14), fov: 42 } : { position: this.at(C.s + 4.6, DECK + 2.6, 10.5), target: this.at(C.s + 5.4, DECK + 3.7, -14), fov: 46 },
      wake: () => { this.coreWanted = 1; this.cue('core', centre, 1); this.well.wake(0, centre, 1); this.hall.wake(0, centre, 1) },
      after: { begin: () => { this.well.wake(1, centre, 0.8); this.cue('wave', centre, 1) }, shot: (narrow) => narrow ? { position: this.at(C.s, DECK + 1.2, 13), target: this.at(C.s, DECK + 7.5, C.d), fov: 52 } : { position: this.at(C.s - 2.4, DECK + 0.9, 11.5), target: this.at(C.s, DECK + 6.4, C.d), fov: 60 }, look: centre, seconds: 7 },
    })
    this.words.push({ machine: 'exposure', from: WELL.from - 1, to: WELL.to, on: () => true })
  }

  // ── Frontend: four screens, each a step further ──
  private interfaces() {
    const zone = this.zone(319, 372), W = -4.75 + 0.515, n = SCREENS.count, name = plates(fit(namesOf('frontend'), n), 2.2, 0.56)
    const list = Array.from({ length: n }, (_, i) => {
      const s = screenAt(i), power = { value: 0 }, built = { value: 0 }, face = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 2.62), flat(PAGE, { uPower: power, uBuilt: built, uKind: { value: i } })), plate_ = display(2.24, 0.57, name.texture, { back: 1.1, seed: i + 20 })
      name.crop(plate_.mesh.geometry, i)
      this.into(zone, face, s, DECK + 2.78, W); this.into(zone, plate_.mesh, s, DECK + 1.02, W)
      return { s, power, built, sign: plate_.power, wanted: 0, lamp: this.lamp(s, DECK + 2.7, W + 0.9, i % 2 ? 0xffc070 : 0x74b0ff, 9, 6, 3.6, 0.16) }
    })
    const title = display(5.6, 0.52, plates([groups.frontend.title], 5.6, 0.52).texture, { back: 1.1, seed: 25 }), mid = (screenAt(0) + screenAt(n - 1)) / 2
    this.into(zone, title.mesh, mid, DECK + 4.60, W + 0.02)
    let soon = 0
    this.updaters.push((b) => {
      if (b.s < 319 || b.s > 372) return
      const late = list.findIndex((v) => !v.wanted)
      if (this.hurry === 'frontend' && late >= 0 && (soon -= b.dt) < 0) { soon = 0.3; list[late]!.wanted = 1; this.cue('screen', this.at(list[late]!.s, DECK + 2.8, W), late) }
      list.forEach((v, i) => {
        if (!v.wanted && b.s > v.s - 2.4) { v.wanted = 1; this.cue('screen', this.at(v.s, DECK + 2.8, W), i) }
        v.power.value = v.wanted ? Math.min(1, v.power.value + b.dt / 0.55) : 0
        if (v.power.value > 0.5) v.built.value += b.dt
        v.sign.value = smooth(0.2, 1, v.power.value); v.lamp.set(smooth(0, 1, v.power.value) * (0.94 + 0.06 * wander(b.time * 5, i)))
      })
      title.power.value = damp(title.power.value, list[0]!.wanted, 2.4, b.dt)
    })
    this.reading('frontend', mid, 4.6, this.at(mid, DECK + 2.6, W), (narrow) => narrow ? this.view(mid, DECK + 2.9, W, 6.4)(true) : { position: this.at(mid + 4.9, DECK + 2.6, 11.6), target: this.at(mid + 4.25, DECK + 2.35, W), fov: 43 })
    this.words.push({ machine: 'frontend', from: SCREENS.from - 0.6, to: SCREENS.from + n * SCREENS.each + 0.8, on: () => list[0]!.wanted > 0 })
  }

  // ── Working practices: people worked here ──
  private bench() {
    const zone = this.zone(326, 382), s = BENCH, top = DECK + 0.86, W = -4.75, power = { value: 0 }
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 2.72), flat(/* glsl */ `uniform sampler2D uMap; uniform float uPower;
      void main() { vec3 c = texture2D(uMap, vUv).rgb; vec2 q = (vUv - vec2(0.5, 0.80)) * vec2(1.15, 0.95); float cone = exp(-dot(q, q) * 1.7);
        c *= uFogColor * 1.6 + vec3(0.05, 0.055, 0.06) + vec3(1.0, 0.76, 0.44) * uPower * cone * 1.9; vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a), 1.0); }`, { uMap: { value: wallPicture() }, uPower: power }))
    this.into(zone, wall, s, DECK + 2.96, W + 0.09)
    // Two shades over the bench, and one small screen that was never switched off.
    const bulbs = [s - 1.35, s + 1.35].map((x) => { const o = this.glowing(new THREE.SphereGeometry(0.075, 16, 12)); this.into(zone, o.mesh, x, DECK + 4.40, -3.35); return o })
    zone.add(this.made((b) => { for (const x of [s - 1.35, s + 1.35]) { b.add('dark', cylinder(0.012, 0.3, 6, 0), this.path.frame(x, DECK + 4.70, -3.35), { s: x }); b.add('accent', lathe([[0.06, 0.17], [0.33, 0], [0.34, 0], [0.07, 0.19], [0.04, 0.20]], 28), this.path.frame(x, DECK + 4.38, -3.35), { s: x, tint: 0x5f7a80 }) } }))
    const lamps = [this.lamp(s - 1.35, DECK + 4.15, -2.9, 0xffbe78, 24, 9, 2.2, 0.8), this.lamp(s + 1.35, DECK + 4.15, -2.9, 0xffbe78, 24, 9, 2.2, 0.8)], cones = [s - 1.35, s + 1.35].map((x) => { const c = beam(3.4, 0.30, 1.6, 0xffc684, 0), h = new THREE.Group(); h.add(c); this.into(zone, h, x, DECK + 4.36, -3.35); return (c.material as THREE.ShaderMaterial).uniforms.uPower! })
    const tv = screen(0.62, 0.38, 0x8fd0ff, 2, 12), tvPower = (tv.material as THREE.ShaderMaterial).uniforms.uPower!
    this.into(zone, tv, s + 0.62 - 0.026, top + 0.29, -3.75 + 0.128, -0.12)
    const shaft = new THREE.Group(); shaft.add(this.made((b) => { b.add('steel', cylinder(0.012, 0.12, 8, 0), new THREE.Matrix4().makeRotationZ(HALF), { s: 0 }); for (let i = 0; i < 3; i++) b.add('accent', box(0.012, 0.24, 0.045, 0.004), new THREE.Matrix4().makeRotationX((i / 3) * TAU).multiply(new THREE.Matrix4().setPosition(0.05, 0.12, 0)), { s: 0 }) })); shaft.traverse((o) => { o.matrixAutoUpdate = true })
    const seat = new THREE.Group(); seat.add(shaft); this.into(zone, seat, s - 1.30, top + 0.075, -3.69)
    const blink = this.glowing(new THREE.BoxGeometry(0.03, 0.02, 0.03)); this.into(zone, blink.mesh, s - 0.42, top + 0.07, -3.55)
    let on = 0, wanted = 0
    this.updaters.push((b) => {
      if (b.s < 326 || b.s > 382) return
      if (!wanted && b.s > s - 3.6) { wanted = 1; this.cue('lamp', this.at(s, DECK + 3.4, -3), 0.6) }
      on = wanted ? Math.min(1, on + b.dt / 0.8) : 0
      const k = on < 0.45 ? (wander(b.time * 15, 4) > 0.1 ? 0.7 : 0.1) * smooth(0, 0.1, on) : smooth(0.4, 0.9, on)
      power.value = k; bulbs.forEach((o) => hot(k, o.color)); lamps.forEach((l) => l.set(k)); cones.forEach((c) => { c.value = 0.42 * k })
      tvPower.value = 0.5 + 0.45 * k; cold(Math.sin(b.time * 5) > 0.3 ? 0.9 : 0.04, blink.color)
      shaft.rotation.x += b.dt * (2 + 12 * on)
    })
    this.reading('practices', s, 2.8, this.at(s, DECK + 2.6, W), (narrow) => narrow ? this.view(s, DECK + 2.7, W, 5.4)(true) : { position: this.at(s + 3.6, DECK + 2.4, 7.4), target: this.at(s + 3.05, DECK + 2.25, W), fov: 38 })
    this.words.push({ machine: 'practices', from: s - 3.6, to: s + 3.8, on: () => on > 0.4 })
  }

  // ── Tools and deployment: from here things go out into the world ──
  private dock() {
    const zone = this.zone(338, 999), names = fit(namesOf('tools'), CRATES.length), C = CRATE, art = stencils(names, 2.06, 0.5), label = box(2.12, 0.56, 0.04, 0.012), list = CRATES.map(([s, row, turn], i) => {
      const power = { value: 0 }, g = new THREE.PlaneGeometry(2.06, 0.5), uv = g.getAttribute('uv') as THREE.BufferAttribute
      for (let j = 0; j < uv.count; j++) uv.setY(j, 1 - (i + 1 - uv.getY(j)) / names.length)
      const sign = new THREE.Mesh(g, flat('uniform sampler2D uMap; uniform float uPower; void main() { float a = texture2D(uMap, vUv).a; if (a < 0.12) discard; vec4 m = fogAt(vPlace); vec3 c = vec3(0.92, 0.87, 0.74) * (uFogColor * 2.2 + 0.05 + 0.62 * uPower); gl_FragColor = vec4(mix(c, m.rgb, m.a) , a); }', { uMap: { value: art }, uPower: power }, { transparent: true, depthWrite: false }))
      const y = DECK + row * C.h + C.h / 2 + 0.02, lamp = this.glowing(new THREE.BoxGeometry(0.16, 0.07, 0.05))
      this.into(zone, sign, s + turn * 0.8, y - 0.04, C.at + C.d / 2 + 0.054, turn); this.into(zone, lamp.mesh, s + C.w / 2 - 0.28, y + 0.44, C.at + C.d / 2 + 0.01, turn)
      return { s, power, lamp, on: 0, wanted: 0, order: i, glow: this.glows.add(this.at(s + C.w / 2 - 0.28, y + 0.42, C.at + C.d / 2 + 0.1), 0.7, GOLD, 0) }
    })
    zone.add(this.made((b) => CRATES.forEach(([s, row, turn]) => { const y = DECK + row * C.h + C.h / 2 - 0.02; b.add('enamel', label, this.path.frame(s + turn * 0.8, y, C.at + C.d / 2 + 0.03, turn), { s, tint: 0x323c46 }); for (const x of [-0.98, 0.98]) b.add('steel', cylinder(0.022, 0.03, 8, 0), this.path.frame(s + x, y, C.at + C.d / 2 + 0.055, turn, HALF), { s }) })))
    const title = display(5.0, 0.60, plates([groups.tools.title], 5.0, 0.60).texture, { back: 1.2, seed: 31 }), mid = 371.62
    this.into(zone, title.mesh, mid, DECK + 3.62, C.at + 0.62)
    zone.add(this.made((b) => { b.add('dark', box(5.24, 0.82, 0.12, 0.03), this.path.frame(mid, DECK + 3.62, C.at + 0.54), { s: mid }); for (const x of [-2, 2]) b.add('steel', cylinder(0.02, 3.0, 6, 0), this.path.frame(mid + x, DECK + 5.4, C.at + 0.54), { s: mid }) }))
    // The crane still has one container on its hook.
    const trolley = new THREE.Group(), hook = new THREE.Group()
    trolley.add(this.made((b) => { b.add('dark', box(1.7, 0.30, 3.0, 0.04), new THREE.Matrix4().setPosition(0, 0.36, 0), { s: 0 }); for (const x of [-0.6, 0.6]) for (const z of [-1.3, 1.3]) b.add('steel', cylinder(0.16, 0.10, 18, 0.02), new THREE.Matrix4().makeRotationX(HALF).setPosition(x, 0.16, z), { s: 0 }); b.add('accent', cylinder(0.26, 1.1, 20, 0.03), new THREE.Matrix4().makeRotationX(HALF).setPosition(0, 0.02, 0), { s: 0, tint: 0xc08a50 }) }))
    hook.add(this.made((b) => {
      b.add('enamel', box(C.w - 0.1, C.h - 0.1, C.d - 0.1, 0.02), new THREE.Matrix4(), { s: 0, tint: 0xa87a3c }); for (const x of [-1, 1]) for (const z of [-1, 1]) b.add('dark', box(0.12, C.h, 0.12, 0.015), new THREE.Matrix4().setPosition(x * (C.w / 2 - 0.06), 0, z * (C.d / 2 - 0.06)), { s: 0 }); for (const h of [-1, 1]) for (const z of [-1, 1]) b.add('dark', box(C.w, 0.11, 0.11, 0.015), new THREE.Matrix4().setPosition(0, h * (C.h / 2 - 0.055), z * (C.d / 2 - 0.055)), { s: 0 })
      for (let i = 0; i < 9; i++) b.add('enamel', box(0.13, C.h - 0.22, 0.05, 0.015), new THREE.Matrix4().setPosition(-C.w / 2 + 0.26 + i * 0.26, 0, C.d / 2 - 0.045), { s: 0, tint: 0xa87a3c }); b.add('steel', box(0.5, 0.18, 0.2, 0.03), new THREE.Matrix4().setPosition(0, C.h / 2 + 0.62, 0), { s: 0 })
      for (const x of [-1, 1]) b.add('steel', cylinder(0.014, 1.30, 6, 0), new THREE.Matrix4().makeRotationZ(x * 1.12).setPosition(x * 0.6, C.h / 2 + 0.30, 0), { s: 0 })
    }))
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 6), new THREE.MeshBasicMaterial({ color: 0x0b0d10 }))
    trolley.add(hook, rope)
    trolley.traverse((o) => { o.matrixAutoUpdate = true })
    zone.add(trolley)
    // Grey light, and a little rain, come down the lift shaft: somewhere up there is a sky.
    const L = DOCK.lift + 1.4, day = beam(26, 2.1, 3.4, 0xb4c8dc, 0.30, 1), shine = (day.material as THREE.ShaderMaterial).uniforms.uPower!, holder = new THREE.Group()
    holder.add(day); this.into(zone, holder, L, DECK + 25, 0)
    const sky = this.stage.addLamp(this.at(L, DECK + 7.5, 0), 0xbcd0e4, 120, 17), back = this.stage.addLamp(this.at(371.6, DECK + 5.2, -1.4), 0xffc88a, 0, 11), side = this.stage.addLamp(this.at(385.5, DECK + 4.6, -2), 0x7ab0ff, 34, 12)
    let t = -1, wait = 0, drop = 0
    this.updaters.push((b) => {
      if (b.s < 338) return
      shine.value = 0.30 * smooth(DECK + 14, DECK + 3, b.y)
      if (t < 0 && b.s > 366.6) { t = 0; this.cue('crane', this.at(377, DECK + 6, -4), 1) }
      if (t >= 0) t += b.dt
      list.forEach((c) => {
        if (t > 0.15 + c.order * 0.16 && !c.wanted) { c.wanted = 1; this.cue('relay', this.at(c.s, DECK + 1, C.at + 1), 1.2) }
        c.on = damp(c.on, c.wanted, 6, b.dt); c.power.value = c.on; hot(c.on * (0.8 + 0.2 * Math.sin(b.time * 4 + c.order)), c.lamp.color); this.glows.level[c.glow] = c.on * 0.8
      })
      title.power.value = damp(title.power.value, t > 0 ? 1 : 0, 2.4, b.dt)
      back.power = damp(back.power, t > 0 ? 34 : 0, 2.4, b.dt)
      // To the shaft, and up.
      const trip = t < 0 ? 0 : smooth(0.6, 6.5, t), sway = Math.sin(b.time * 1.7) * 0.035 * (1 + 2 * smooth(0, 0.3, trip) * smooth(1, 0.7, trip)), place = lerp(383.6, 387.4, trip), low = lerp(2.4, 1.7, trip)
      trolley.position.copy(this.at(place, DECK + 7.2, -4.3)); trolley.rotation.y = this.path.angle(place)
      hook.position.set(sway * 3, -low - 0.7, 0); hook.rotation.z = -sway; rope.scale.y = low - 0.35; rope.position.set(sway * 1.2, -low / 2 + 0.05, 0); rope.rotation.z = sway * 0.8
      if ((drop -= b.dt) < 0 && b.s > 360) { drop = 0.045 + Math.random() * 0.06; const s = L + (Math.random() - 0.5) * 5.2, d = (Math.random() - 0.5) * 5.6; this.air.motes.emit('drop', this.at(s, DECK + 11, d), new THREE.Vector3(0, -9, 0), 1.6, 0.010, 0x9fb4c8, DECK + 0.05) }
      sky.power = 120 * (0.95 + 0.05 * wander(b.time * 0.5, 2)) * (1 - 0.85 * smooth(DECK + 0.3, DECK + 2.8, b.y)); side.power = 34
      if ((wait -= b.dt) < 0 && b.s > 362) { wait = 0.9; this.air.motes.emit('steam', this.at(L + (Math.random() - 0.5) * 7, DECK + 0.2, -3 + Math.random() * 5), new THREE.Vector3(0.15, 0.30, 0), 5, 1.6, 0x4a5c70) }
    })
    this.reading('tools', mid, 3.4, this.at(mid, DECK + 1.6, C.at + 1), (narrow) => narrow ? this.view(mid, DECK + 2.2, C.at + 0.9, 8)(true) : { position: this.at(374.5, DECK + 2.2, 9.6), target: this.at(375.05, DECK + 2.0, C.at + 0.9), fov: 41 })
    this.words.push({ machine: 'tools', from: DOCK.from, to: DOCK.lift - 1, on: () => t > 0.3 })
  }
}
const L_IN = LOCK.to + 0.4

/** Four pages: an outline, the same with colour and form, the same made of parts that come and go, and a set of pages one can turn. */
const PAGE = /* glsl */ `uniform float uPower, uBuilt, uKind;
  float rect(vec2 p, vec2 a, vec2 b, float r) { vec2 c = (a + b) * 0.5, h = (b - a) * 0.5 - r, q = abs(p - c) - h; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  float late(float i) { return clamp(uBuilt * 1.6 - i * 0.55, 0.0, 1.0); }
  float ease(float x) { return 1.0 - pow(1.0 - x, 3.0); }
  const vec3 B = vec3(0.32, 0.85, 2.3), G = vec3(2.5, 1.25, 0.34), W = vec3(1.4, 1.6, 1.9);
  /** The parts of a page: where each one is. */
  void part(int i, out vec2 a, out vec2 b) {
    if (i == 0) { a = vec2(0.10, 2.22); b = vec2(2.14, 2.50); } else if (i == 1) { a = vec2(0.10, 1.40); b = vec2(1.36, 2.10); } else if (i == 2) { a = vec2(1.48, 1.40); b = vec2(2.14, 2.10); }
    else if (i == 3) { a = vec2(0.10, 0.72); b = vec2(0.70, 1.28); } else if (i == 4) { a = vec2(0.82, 0.72); b = vec2(1.42, 1.28); } else if (i == 5) { a = vec2(1.54, 0.72); b = vec2(2.14, 1.28); } else { a = vec2(0.10, 0.12); b = vec2(2.14, 0.60); }
  }
  vec3 page(vec2 p, float style, float e) {
    vec3 c = vec3(0.0);
    for (int i = 0; i < 7; i++) {
      vec2 a, b; part(i, a, b); float k = ease(late(float(i))), f = float(i);
      if (style < 0.5) { // only the skeleton: every box is drawn round, line by line, with its lines of text
        float d = abs(rect(p, a, b, 0.0)), way = clamp((p.x - a.x) / (b.x - a.x) * 0.5 + (b.y - p.y) / (b.y - a.y) * 0.5, 0.0, 1.0);
        c += B * smoothstep(0.011 + e, 0.004, d) * step(way, k) * 1.3;
        vec2 q = p - a; float row = floor((b.y - p.y - 0.06) / 0.10), len = 0.5 + 0.45 * fract(sin(row * 12.9 + f * 7.1) * 43.7); if (rect(p, a + 0.06, b - 0.06, 0.0) < 0.0 && fract((b.y - p.y - 0.06) / 0.10) < 0.24 && q.x < 0.06 + (b.x - a.x - 0.12) * len) c += B * 0.32 * step(0.6, k);
      } else { // the same boxes, but now with colour, soft corners and room to breathe
        vec2 grow = (1.0 - k) * vec2(0.0, 0.16); float hover = style < 1.5 ? 0.012 * sin(uTime * 1.4 + f) : 0.0, d = rect(p, a - grow + hover, b - grow + hover, 0.075), on = k;
        if (style > 1.5) { float turn = floor(uTime * 0.55 + f * 0.37); on *= i > 2 && i < 6 ? smoothstep(0.0, 0.25, fract(uTime * 0.55 + f * 0.37)) * (0.35 + 0.65 * step(0.35, fract(sin(turn * 7.7 + f * 3.1) * 91.7))) : 1.0; }
        vec3 tone = i == 1 ? mix(B * 0.55, G * 0.75, clamp((p.y - a.y) / 0.7 + sin(p.x * 3.0 + uTime * 0.5) * 0.12, 0.0, 1.0)) : i == 2 || i == 4 ? G * 0.42 : i == 6 ? B * 0.15 : B * (0.20 + 0.10 * f / 6.0);
        c = mix(c, tone, smoothstep(e, -e, d) * on); c += tone * exp(-max(d, 0.0) * 26.0) * 0.12 * on;
        if (i != 1) { float line = rect(p, vec2(a.x + 0.09, a.y + 0.12), vec2(a.x + 0.09 + (b.x - a.x - 0.18) * 0.62, a.y + 0.165), 0.02); c = mix(c, W * 0.75, smoothstep(e, -e, line) * on); float line2 = rect(p, vec2(a.x + 0.09, a.y + 0.21), vec2(b.x - 0.10, a.y + 0.25), 0.02); if (i > 2) c = mix(c, W * 0.40, smoothstep(e, -e, line2) * on); }
      }
    }
    return c;
  }
  void main() {
    vec2 p = vUv * vec2(2.24, 2.62); float e = max(fwidth(p.x) * 0.9, 0.004); vec3 c = vec3(0.0);
    if (uKind < 2.5) c = page(p, uKind, e);
    else { // several pages, one after another, and the bar on top that says which
      float t = uTime * 0.32, at = floor(t), k = smoothstep(0.70, 1.0, fract(t)); vec2 q = p; q.x += k * 2.24; float n = at; if (q.x > 2.24) { q.x -= 2.24; n += 1.0; }
      if (q.y < 2.16) { vec2 z = vec2(q.x, q.y * 1.13); c = page(z, 1.0, e) * mix(vec3(1.0), vec3(1.25, 0.95, 0.60), mod(n, 3.0) * 0.5); c *= smoothstep(2.16, 2.12, q.y); }
      else { c = vec3(0.0); for (int i = 0; i < 3; i++) { float f = float(i), d = rect(p, vec2(0.10 + f * 0.70, 2.26), vec2(0.72 + f * 0.70, 2.48), 0.09), on = mod(n + step(0.5, k), 3.0) == f ? 1.0 : 0.0; c += mix(B * 0.22, G * 0.8, on) * smoothstep(e, -e, d); } }
      c *= late(0.0);
    }
    float grain = 0.90 + 0.10 * sin(vUv.y * 620.0) * smoothstep(0.02, 0.006, fwidth(p.y)); vec2 v = abs(vUv - 0.5) * 2.0; float on = smoothstep(0.0, 0.25, uPower) * (0.97 + 0.03 * sin(uTime * 41.0)), open = smoothstep(uPower * 1.3, uPower * 1.3 - 0.1, v.y);
    c = c * grain * on * open * 0.72 + vec3(0.006, 0.010, 0.016) + vec3(0.03, 0.07, 0.15) * on * (1.0 - 0.5 * length(v)) * 0.5 + vec3(0.8, 1.8, 3.6) * smoothstep(0.03, 0.0, abs(v.y - uPower * 1.3)) * step(0.01, uPower) * step(uPower, 0.85);
    vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a * 0.6), 1.0);
  }`
