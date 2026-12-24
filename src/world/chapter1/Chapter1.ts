import * as THREE from 'three'
import { freeze } from '../../actor/robotParts'
import { Robot } from '../../actor/Robot'
import { clamp, damp, lerp, rng, smooth, Spring, wander } from '../../core/math'
import type { Steps } from '../../core/steps'
import { fogGlsl, world } from '../../engine/materials'
import type { Mood, Stage } from '../../engine/Stage'
import type { Air } from '../../fx/Air'
import { beam, Flicker, Hologram, Moths, Ropes, screen } from '../../fx/effects'
import { Chapter, flat, type OnCue } from '../Chapter'
import { Batch, box, cylinder, lathe, plate, ring, sphere } from '../geometry'
import type { Path } from '../path'
import { buildSet, FAN, GALLERY, MACHINE, MONITORS, onMachine, ROWS, SPACING } from './build'
import { DOOR, TERMINAL } from './layout'

export const moods: Mood[] = [
  { s: -4, fog: 0x0a151a, density: 0.030, fall: 0.05, glow: 0.4, sky: 0x4f6f7a, ground: 0x0c0d0e, ambient: 0.36, reflections: 0.26, key: 0xcfe2e6, keyPower: 60, from: [0.9, 6.4, 2.6], angle: 0.42, exposure: 1.25, bloom: 0.20, shadow: 0x00060a, light: 0xfffaf0 },
  { s: 12, fog: 0x0b171d, density: 0.030, fall: 0.05, glow: 0.4, sky: 0x4a6b78, ground: 0x0c0d0e, ambient: 0.38, reflections: 0.27, key: 0xb9d6de, keyPower: 44, from: [2.4, 7.0, 4.6], angle: 0.52, exposure: 1.25, bloom: 0.20, shadow: 0x00070b, light: 0xfffaf0 },
  { s: 22, fog: 0x11181a, density: 0.022, fall: 0.03, glow: 0.4, sky: 0x5c6d6c, ground: 0x15110d, ambient: 0.32, reflections: 0.26, key: 0xe6dcc6, keyPower: 38, from: [1.6, 4.9, 3.4], angle: 0.72, exposure: 1.22, bloom: 0.20, shadow: 0x000608, light: 0xfff6ea },
  { s: 33, fog: 0x101c20, density: 0.022, fall: 0.04, glow: 0.4, sky: 0x55707a, ground: 0x120f0c, ambient: 0.32, reflections: 0.26, key: 0xd2dcdc, keyPower: 40, from: [1.6, 4.9, 3.6], angle: 0.72, exposure: 1.22, bloom: 0.20, shadow: 0x00070a, light: 0xfff8ee },
  { s: 44, fog: 0x12262d, density: 0.0125, fall: 0.03, glow: 0.8, sky: 0x54808e, ground: 0x0e1012, ambient: 0.42, reflections: 0.34, key: 0xb5d6e0, keyPower: 80, from: [3.5, 10, 6.5], angle: 0.52, exposure: 1.25, bloom: 0.22, shadow: 0x000a10, light: 0xfffaf2 },
  { s: 59, fog: 0x13282f, density: 0.0125, fall: 0.03, glow: 0.8, sky: 0x54808e, ground: 0x0e1012, ambient: 0.42, reflections: 0.34, key: 0xb5d6e0, keyPower: 80, from: [3.5, 10, 6.5], angle: 0.52, exposure: 1.25, bloom: 0.22, shadow: 0x000a10, light: 0xfffaf2 },
  { s: 69, fog: 0x1c363c, density: 0.021, fall: 0.055, glow: 0.8, sky: 0x6a8f98, ground: 0x101a1c, ambient: 0.48, reflections: 0.34, key: 0xbfdadf, keyPower: 80, from: [4, 10, 6], angle: 0.52, exposure: 1.22, bloom: 0.20, shadow: 0x000a0e, light: 0xfffaf0 },
  { s: 80, fog: 0x7d8a80, density: 0.0155, fall: 0.02, glow: 1.3, sky: 0xa9b8b0, ground: 0x2c2a20, ambient: 0.62, reflections: 0.42, key: 0xffe2b0, keyPower: 430, from: [5.5, 13, -21], angle: 0.42, exposure: 1.02, bloom: 0.20, shadow: 0x02080a, light: 0xfff4e2 },
  { s: 98, fog: 0x97a093, density: 0.0165, fall: 0.02, glow: 1.4, sky: 0xb4c0b4, ground: 0x302d22, ambient: 0.68, reflections: 0.44, key: 0xffe4b4, keyPower: 470, from: [5.5, 13, -21], angle: 0.42, exposure: 1.02, bloom: 0.24, shadow: 0x02080a, light: 0xfff4e0 },
]

/** Chapter 1 as it lives: the lamps, the machines that notice, and what the robot's light sets off. */
export class Chapter1 extends Chapter {
  private ropes = new Ropes()
  private moths!: Moths
  private hologram = new Hologram()
  /** 0 dead, 1 running. The robot's light is what moves it. */
  private terminal = 0
  private terminalWanted = 0
  private machine = 0
  private machineWanted = 0
  private doorOpen = 0
  private doorWanted = 0

  constructor(stage: Stage, path: Path, air: Air, cue: OnCue) {
    super(stage, path, air, cue, [-99, 113])
  }
  *work(): Steps {
    const { stage, path } = this
    const { materials } = stage
    this.group.add((yield* buildSet(materials, path)))
    this.sleepers()
    yield
    this.almost()
    yield
    this.lamps()
    yield
    this.workshop()
    yield
    this.hall()
    yield
    this.shaft()
    yield
    this.gallery()
    yield
    this.door()
    yield
    this.group.add(this.ropes.build(materials.all.rubber))
    this.moths = new Moths([[22, 3.2, -2], [24.5, 3.6, -1], [31, 3.4, -2.4], [31.4, 3.0, -1.6], [32.2, 3.6, -2], [56, 3.4, -3], [57, 3.0, -2.5]].map(([s, y, d]) => path.point(s!, y!, d)))
    this.group.add(this.moths.mesh)
    this.updaters.push((b) => this.moths.update(b.dt, b.time, b.core, b.power))
    stage.unmirrored.push(this.moths.mesh)
    this.stations.push({
      id: 'about', s: TERMINAL, target: this.at(TERMINAL, 1.95, -2.1),
      shot: (narrow) => { const s = TERMINAL + (narrow ? 0 : 1.5); return { position: this.at(s + 0.5, narrow ? 1.0 : 1.75, narrow ? 7.4 : 5.6), target: this.at(s, narrow ? 0.45 : 1.75, -2), fov: narrow ? 34 : 36 } },
      wake: () => { this.terminalWanted = 1; this.cue('terminal', this.at(TERMINAL, 1.4, -2), 1) },
      // What the terminal was wired to wakes up as well.
      after: {
        begin: () => { if (!this.machineWanted) { this.machineWanted = 1; this.cue('machine', this.at(MACHINE.s, 6, -14), 1) } },
        shot: () => ({ position: this.at(MACHINE.s + 3, 2.2, 13), target: this.at(MACHINE.s, 6.4, MACHINE.d), fov: 46 }), look: this.at(MACHINE.s, MACHINE.y, MACHINE.d), seconds: 7.5,
      },
    })
    this.finish()
  }

  /** Hundreds of others, exactly like it. None of them wakes. */
  private sleepers() {
    const model = new Robot(this.stage.materials)
    model.pose(0)
    const detailed = freeze(model.object), rough = this.rough(), random = rng(3), turn = -Math.PI / 2
    const places = (rows: readonly number[]) => rows.flatMap((d) => {
      const list: THREE.Matrix4[] = []
      for (let s = -14; s < 16.5; s += SPACING) {
        if (d === ROWS[0] && (Math.abs(s) < 0.1 || s === 6)) continue // one is missing
        const fallen = d === ROWS[0] && s === 10
        list.push(this.path.frame(s + (fallen ? 0.5 : 0), fallen ? 0.62 : 0.30, d + (fallen ? 0.9 : 0.05), turn + (random() - 0.5) * 0.14 + (fallen ? 0.6 : 0), 0, fallen ? -1.35 : 0, 0.98))
      }
      return list
    })
    const plant = (geometry: THREE.BufferGeometry, material: THREE.Material, list: THREE.Matrix4[], shadow: boolean) => {
      const mesh = new THREE.InstancedMesh(geometry, material, list.length)
      list.forEach((m, i) => mesh.setMatrixAt(i, m))
      mesh.castShadow = shadow
      mesh.receiveShadow = true
      mesh.computeBoundingSphere()
      this.group.add(mesh)
      // Out of sight behind the workshop wall, they need not be drawn at all.
      this.updaters.push((b) => { mesh.visible = b.s < 23 })
      return mesh
    }
    const front = places(ROWS.slice(0, 1)), rest = places(ROWS.slice(1))
    for (const { geometry, material } of detailed) this.stage.unmirrored.push(plant(geometry, material, front, false))
    plant(rough, this.stage.materials.all.enamel, rest, false)
  }
  /** One of them feels the light go by. It is not enough. */
  private almost() {
    const at = this.at(8.02, 1.17, -3.84), light = this.stage.addLamp(this.at(8, 1.2, -3.4), 0xffa050, 0, 3), glow = this.glows.add(at, 0.85, 0xffa858, 0)
    let felt = -1
    this.updaters.push((b) => {
      if (felt < 0 && Math.abs(b.s - 5.4) < 1.0 && b.power > 0.5) { felt = 0; this.cue('servo', at, 0.7) }
      if (felt < 0) return
      felt += b.dt
      const k = smooth(0.2, 1.1, felt) * smooth(4.2, 2.6, felt) * (wander(felt * 11, 5) > -0.25 ? 1 : 0.25)
      this.glows.level[glow] = 2.6 * k
      light.power = 2.6 * k
      this.notice = felt > 0.3 && felt < 4 && b.s < 11 ? at : null
      if (felt > 24 && Math.abs(b.s - 7.6) > 9) felt = -1
    })
  }
  /** The same machine in a few hundred triangles, for the rows further back. */
  private rough() {
    const b = new Batch(this.stage.materials.all), m = (x: number, y: number, z: number, rz = 0) => new THREE.Matrix4().makeRotationZ(rz).setPosition(x, y, z), dark = 0x33302e, red = 0x8a4a30
    for (const z of [0.315, -0.315]) {
      b.add('enamel', plate([[-0.48, 0.06], [-0.42, 0.0], [0.30, 0.0], [0.52, 0.16], [0.46, 0.30], [-0.40, 0.31]], 0.19, 0), m(0, 0, z), { tint: dark, s: 0 })
      b.add('enamel', box(1.0, 0.03, 0.21, 0), m(0.02, 0.34, z), { tint: red, s: 0 })
      b.add('enamel', plate([[-0.03, 0], [0.03, 0], [0.01, 0.24], [-0.02, 0.24]], 0.02, 0), m(-0.02, 0.97, z * 0.78, 1.0), { s: 0 })
    }
    b.add('enamel', box(0.66, 0.16, 0.42, 0), m(0, 0.27, 0), { s: 0 })
    b.add('enamel', lathe([[0, 0], [0.2, 0.0], [0.2, 0.3], [0.224, 0.32], [0.224, 0.38], [0.1, 0.44], [0, 0.44]], 12), m(0, 0.45, 0), { tint: 0x9a9588, s: 0 })
    b.add('enamel', lathe([[0, 0], [0.19, 0.01], [0.21, 0.1], [0.16, 0.2], [0, 0.25]], 12), m(0.02, 0.96, 0, -0.5), { s: 0 })
    b.add('enamel', cylinder(0.115, 0.16, 12, 0), m(0.16, 0.98, 0.06, Math.PI / 2 - 0.5), { tint: 0x5a564f, s: 0 })
    return (b.build().children[0] as THREE.Mesh).geometry
  }

  private lamps() {
    const { materials } = this.stage
    // The lamp above its cradle, on a long arm of wire. It is the only one still lit here.
    const swing = new THREE.Group(), fixture = new Batch(materials.all)
    fixture.add('dark', cylinder(0.018, 3.2, 6), new THREE.Matrix4().makeTranslation(0, -1.6, 0), { s: 0 })
    fixture.add('dark', lathe([[0, 0.06], [0.12, 0.06], [0.40, -0.13], [0.44, -0.14], [0.42, -0.10], [0.14, 0.10], [0.10, 0.18], [0.05, 0.22]], 28), new THREE.Matrix4().makeTranslation(0, -3.3, 0), { s: 0 })
    swing.add(fixture.build())
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.10, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }))
    bulb.position.y = -3.32
    const shaft = beam(4.9, 0.36, 2.1, 0xcfe4ea, 0.30)
    shaft.position.y = -3.4
    swing.add(bulb, shaft)
    this.set(swing, 0, 8.4, 0.1)
    const main = this.lamp(0, 4.9, 0.1, 0xd4e8ee, 15, 9, 2.4, 0.85), flick = new Flicker(2, 0.28), base = swing.quaternion.clone(), tilt = new THREE.Quaternion(), e = new THREE.Euler(), sway = new Spring(0, 9, 0.07), nudge = new Spring(0, 9, 0.07)
    this.updaters.push((b) => {
      if (b.bumped && Math.abs(b.s) < 1.3 && b.y > 2.5) { sway.kick((b.bumped.along || (b.s < 0 ? 1 : -1) * 0.6) * 0.5); nudge.kick(0.35) }
      swing.quaternion.copy(base).multiply(tilt.setFromEuler(e.set(Math.sin(b.time * 0.9) * 0.035 + nudge.update(0, b.dt), 0, Math.sin(b.time * 0.72 + 1) * 0.05 + sway.update(0, b.dt))))
      const k = flick.update(b.time, b.dt) * this.hallPower
      main.set(k)
      bulb.material.color.setRGB(6 * k, 6.6 * k, 6.9 * k)
      ;((shaft.material as THREE.ShaderMaterial).uniforms.uPower!.value as number) = 0.30 * k
    })
    // Far off among the rows, others come and go.
    for (const [s, d, on] of [[-9, -11, 1], [7, -14, 1], [-3, -21, 1], [12, -24, 1], [3, -34, 1], [-11, -37, 1], [11.5, -2.4, 0.55], [-6, -2.4, 0.5]] as const) {
      const f = new Flicker(s + 40, 0.42), l = this.lamp(s, 7.3, d, 0xa9cdd8, 9 * on, 13, 1.9, 0.8), c = beam(7.2, 0.35, 2.7, 0xa8ccd8, 0.12 * on)
      this.set(c, s, 7.3, d)
      const tube_ = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 0.12), new THREE.MeshBasicMaterial())
      this.set(tube_, s, 7.36, d)
      this.updaters.push((b) => { if (b.s > 48) return; const k = f.update(b.time, b.dt) * this.hallPower; l.set(k); (c.material as THREE.ShaderMaterial).uniforms.uPower!.value = 0.12 * on * k; (tube_.material as THREE.MeshBasicMaterial).color.setRGB(3.0 * k, 3.7 * k, 4.0 * k) })
    }
    // Standby lights on the cradles: hundreds of small red eyes.
    const random = rng(12)
    for (const d of ROWS.slice(0, 7)) for (let s = -14; s < 16.5; s += SPACING) {
      if (random() < 0.35) continue
      const i = this.glows.add(this.at(s + 0.28, 2.18, d - 0.5), 0.34, random() < 0.86 ? 0xff3a1c : 0xffa030, 0), seed = random() * 50, speed = 0.4 + random() * 1.4
      this.updaters.push((b) => { this.glows.level[i] = (b.s > 40 ? 0 : 1) * (Math.sin(b.time * speed + seed) > 0.2 ? 1.1 : 0.12) * this.hallPower })
    }
  }
  /** Brought up during the boot sequence. */
  hallPower = 1

  private workshop() {
    const { materials } = this.stage
    // Hanging lamps, one of them failing.
    for (const [s, d, bad, power] of [[20.9, -2.7, 0.10, 11], [31.5, -2.6, 0.45, 11]] as const) {
      const f = new Flicker(s, bad), l = this.lamp(s, 3.75, d, 0xffc88a, power, 8.5, 1.7, 1.0), c = beam(3.7, 0.24, 1.7, 0xffc68a, 0.17), b0 = new Batch(materials.all)
      b0.add('dark', cylinder(0.012, 1.5, 6), new THREE.Matrix4().makeTranslation(0, 0.85, 0), { s: 0 }).add('accent', lathe([[0, 0.05], [0.27, -0.05], [0.31, -0.07], [0.30, -0.04], [0.09, 0.14], [0.03, 0.18]], 24), new THREE.Matrix4(), { s: 0 })
      this.set(b0.build(), s, 3.82, d)
      this.set(c, s, 3.75, d)
      this.updaters.push((b) => { const k = f.update(b.time, b.dt); l.set(k); (c.material as THREE.ShaderMaterial).uniforms.uPower!.value = 0.17 * k })
    }
    // Displays wake as the robot's light passes, and doze off again behind it.
    for (const m of MONITORS) {
      const mesh = screen(m.w, m.h, m.color, m.kind, m.s % 7), u = (mesh.material as THREE.ShaderMaterial).uniforms, light = this.stage.addLamp(this.at(m.s, m.y, -4.7 + m.out + 0.45), m.color, 0, 3.2)
      this.set(mesh, m.s, m.y, -4.7 + m.out + 0.056, m.turn)
      let on = 0, was = false
      this.updaters.push((b) => {
        const close = this.near(b, m.s, 3.6) && b.power > 0.3
        if (close && !was) this.cue('relay', mesh.position, 0.5)
        was = close
        on = damp(on, close ? 1 : 0.0, close ? 3.4 : 0.5, b.dt)
        const k = on * (on < 0.9 ? 0.4 + 0.6 * (wander(b.time * 15, m.s) > -0.2 ? 1 : 0) : 1)
        u.uPower!.value = k
        light.power = 1.5 * k
      })
    }
    // The fan at the end of the tunnel, with daylight behind it.
    const blades = new Batch(materials.all)
    for (let k = 0; k < 5; k++) blades.add('dark', plate([[0.18, -0.10], [1.60, -0.42], [1.66, 0.34], [0.22, 0.20]], 0.04, 0.008), new THREE.Matrix4().makeRotationZ((k / 5) * Math.PI * 2).multiply(new THREE.Matrix4().makeRotationX(0.42)), { s: 0 })
    blades.add('steel', cylinder(0.26, 0.3, 20), new THREE.Matrix4().makeRotationX(Math.PI / 2), { s: 0 })
    const fan = blades.build()
    this.set(fan, FAN.s, FAN.y, FAN.d + 0.05)
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 5.6), flat('void main() { vec3 c = vec3(0.50, 0.80, 0.90) * (0.45 + 0.95 * vUv.y); vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a * 0.5), 1.0); }'))
    this.set(sky, FAN.s, 2.8, FAN.d - 1.2)
    const behind = this.lamp(FAN.s, 3.0, FAN.d + 1.6, 0xaedbe6, 26, 13, 3.2, 0.5)
    // Light broken by the blades, turning with them.
    const rays = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.62, 11, 80, 1, true), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { ...world, uSpin: { value: 0 } },
      vertexShader: 'varying vec3 vL, vPlace, vN; varying float vY; void main() { vL = position; vY = position.y / 11.0 + 0.5; vec4 p = modelMatrix * vec4(position, 1.0); vPlace = p.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `${fogGlsl} varying vec3 vL, vPlace, vN; varying float vY; uniform float uSpin; void main() { float a = atan(vL.z, vL.x) + uSpin; float gap = smoothstep(0.15, 0.6, abs(fract(a / 6.28318 * 5.0) - 0.5) * 2.0); float soft = pow(abs(dot(normalize(vN), normalize(cameraPosition - vPlace))), 0.8); float dust = texture2D(uNoise, vPlace.xy * 0.2 + uTime * 0.01).r * 1.6; gl_FragColor = vec4(vec3(0.55, 0.80, 0.88) * gap * soft * dust * pow(max(1.0 - vY, 0.0), 1.3) * 0.16, 1.0); }`,
    }))
    rays.rotation.x = Math.PI / 2
    rays.position.set(0, 0, 0)
    const rayHolder = new THREE.Group()
    rayHolder.add(rays)
    this.set(rayHolder, FAN.s, FAN.y - 0.3, FAN.d + 5.7)
    rays.renderOrder = 3
    const turn = fan.quaternion.clone(), spin = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1)
    this.updaters.push((b) => {
      const a = b.time * 0.62 + Math.sin(b.time * 0.31) * 0.3
      fan.quaternion.copy(turn).multiply(spin.setFromAxisAngle(z, -a))
      ;((rays.material as THREE.ShaderMaterial).uniforms.uSpin!.value as number) = -a
      behind.set(0.75 + 0.25 * Math.sin(a * 5))
    })
    this.arm()
    // A junction box that never stopped shorting.
    const box_ = this.at(27.6, 2.55, -4.3), flash = this.stage.addLamp(box_, 0xffb060, 0, 7), glow = this.glows.add(box_, 1.3, 0xffb868, 0)
    let next = 1, burn = 0
    this.updaters.push((b) => {
      if ((next -= b.dt) < 0 && this.near(b, 27.6, 16)) { next = Math.random() < 0.45 ? 0.08 + Math.random() * 0.15 : 1.2 + Math.random() * 3.2; burn = 1; this.air.motes.burst(box_, 9 + Math.floor(Math.random() * 14), 0); this.cue('spark', box_, 0.6) }
      burn = damp(burn, 0, 16, b.dt)
      flash.power = burn * 26
      this.glows.level[glow] = burn * 7
    })
    // Loose cables the robot has to push through.
    for (const [s, d, length] of [[19.6, 0.35, 4.4], [19.9, -0.35, 3.9], [22.6, 0.1, 4.6], [30.8, -0.5, 4.0], [32.6, 0.3, 4.5], [32.9, -0.2, 3.7], [33.0, 0.8, 4.2]] as const) this.ropes.add(this.at(s, 5.4, d), length, 11)
    for (const [s, d, length] of [[8.5, -0.4, 7.2], [13.4, 0.5, 7.6], [13.7, 0.1, 6.9], [46, -7, 9]] as const) this.ropes.add(this.at(s, 8.6, d), length, 12)
    for (const [s, d, to] of [[24.2, -1.2, 27], [40, -5.5, 45]] as const) this.ropes.add(this.at(s, 5.3, d), (to - s) * 1.25, 14, this.at(to, 5.3, d - 0.4))
    this.updaters.push((b) => this.ropes.update(b.dt, b.time, b.body, b.vs, b.body))
    // Water finds its way down.
    for (const [s, d, y, every] of [[9.6, 0.9, 8, 1.7], [15.2, -1.8, 8, 2.6], [23.4, 1.4, 5.3, 1.3], [33.6, 2.2, 5.3, 2.1], [39.4, 1.3, 11, 1.5], [47, -3.4, 12, 1.2], [58, 1.9, 12, 1.9], [82.2, -2.2, 9, 0.8], [85.5, -1.0, 9, 1.1]] as const) {
      let wait = Math.random() * every
      const from = this.at(s, y, d), floor = s > 76 ? GALLERY : 0
      this.updaters.push((b) => { if ((wait -= b.dt) < 0) { wait = every * (0.5 + Math.random()); if (this.near(b, s, 14)) this.air.motes.emit('drop', from, new THREE.Vector3(0, -1, 0), 4, 0.010, 0x9fc4cc, floor) } })
    }
  }
  /** A ceiling arm that remembers its work: it reaches for the robot, looks it over, and lets it go. */
  private arm() {
    const { materials } = this.stage, L1 = 1.25, L2 = 1.15, root = new THREE.Group(), upper = new THREE.Group(), lower = new THREE.Group(), head = new THREE.Group()
    const solid = (fill: (b: Batch) => void) => { const b = new Batch(materials.all); fill(b); return b.build() }, m = (x: number, y: number, z: number, rx = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)).setPosition(x, y, z)
    root.add(solid((b) => { b.add('dark', cylinder(0.26, 0.24, 24), m(0, -0.12, 0), { s: 0 }); b.add('steel', cylinder(0.17, 0.3, 20), m(0, -0.35, 0), { s: 0 }); b.add('accent', ring(0.27, 0.03, 0.06, 28), m(0, -0.18, 0), { s: 0 }) }))
    upper.position.y = -0.5
    upper.add(solid((b) => { b.add('dark', cylinder(0.15, 0.30, 22), m(0, 0, 0, Math.PI / 2), { s: 0 }); b.add('enamel', box(0.17, L1 - 0.12, 0.16, 0.03), m(0, -L1 / 2, 0), { s: 0 }); b.add('steel', cylinder(0.035, L1 * 0.8, 10), m(0.13, -L1 / 2, 0), { s: 0 }); b.add('accent', box(0.18, 0.08, 0.17), m(0, -L1 + 0.24, 0), { s: 0 }) }))
    lower.position.y = -L1
    lower.add(solid((b) => { b.add('dark', cylinder(0.12, 0.26, 20), m(0, 0, 0, Math.PI / 2), { s: 0 }); b.add('enamel', box(0.12, L2 - 0.1, 0.12, 0.025), m(0, -L2 / 2, 0), { s: 0 }); b.add('rubber', cylinder(0.022, L2 * 0.9, 8), m(-0.09, -L2 / 2, 0.02), { s: 0 }) }))
    head.position.y = -L2
    head.add(solid((b) => { b.add('dark', cylinder(0.09, 0.2, 18), m(0, 0, 0, Math.PI / 2), { s: 0 }); b.add('steel', lathe([[0, -0.14], [0.11, -0.23], [0.14, -0.24], [0.13, -0.22], [0.09, -0.08], [0.07, 0], [0, 0.02]], 24), m(0, -0.04, 0), { s: 0 }) }))
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.105, 24), new THREE.MeshBasicMaterial({ color: 0 }))
    lens.rotation.x = Math.PI / 2
    lens.position.y = -0.235
    const cone = beam(2.2, 0.10, 0.62, 0x9fe0e6, 0)
    cone.position.y = -0.25
    head.add(lens, cone)
    lower.add(head); upper.add(lower); root.add(upper)
    this.set(root, 22.4, 5.45, -1.5)
    const eye = this.stage.addLamp(new THREE.Vector3(), 0x9fe0e6, 0, 5), goal = new THREE.Vector2(0.4, -1.6), local = new THREE.Vector3()
    let awake = 0, twist = 0, lastSound = 0
    const twistBase = root.quaternion.clone(), q = new THREE.Quaternion(), yAxis = new THREE.Vector3(0, 1, 0)
    this.updaters.push((b) => {
      const close = this.near(b, 22.6, 4.2) && b.power > 0.3
      awake = damp(awake, close ? 1 : 0, close ? 2.2 : 0.9, b.dt)
      root.quaternion.copy(twistBase)
      root.updateMatrixWorld()
      root.worldToLocal(local.copy(b.body).setY(b.body.y + 0.75))
      // Turn the whole arm towards the robot, then solve the two joints in that plane.
      twist = damp(twist, Math.atan2(-local.z, local.x) * smooth(0, 0.4, awake), 3, b.dt)
      root.quaternion.multiply(q.setFromAxisAngle(yAxis, twist))
      const reach = Math.hypot(local.x, local.z), idle = Math.sin(b.time * 0.5) * 0.06
      // When the robot flies up, the arm draws back towards the wall to make room.
      const room = smooth(0.7, 1.7, b.y)
      goal.x = damp(goal.x, lerp(lerp(0.35 + idle, clamp(reach - 0.35, 0.2, 1.75), awake), 0.16, room), 3.4 + room * 5, b.dt)
      goal.y = damp(goal.y, lerp(-2.0, clamp(local.y + 1.35, -1.9, -0.9), awake) + Math.sin(b.time * 1.3) * 0.03, 3.4, b.dt)
      const d = clamp(goal.length(), 0.4, L1 + L2 - 0.02), a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), k = Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1)), aim = Math.atan2(goal.x, -goal.y)
      upper.rotation.z = aim + a
      lower.rotation.z = -(Math.PI - k)
      head.rotation.z = -(upper.rotation.z + lower.rotation.z) + lerp(0.1, clamp(Math.atan2(reach - goal.x, 1.2), -0.9, 0.9), awake)
      const power = smooth(0.15, 0.7, awake) * (awake < 0.8 ? (wander(b.time * 16, 8) > -0.1 ? 1 : 0.2) : 1)
      lens.material.color.setRGB(2.6 * power, 4.4 * power, 4.6 * power)
      ;((cone.material as THREE.ShaderMaterial).uniforms.uPower!.value as number) = 0.35 * power
      head.getWorldPosition(eye.position)
      eye.position.y -= 0.4
      eye.power = 3.2 * power
      if (close && b.time - lastSound > 0.9 && Math.abs(b.vs) > 0.5) { lastSound = b.time; this.cue('servo', eye.position, 0.5) }
    })
  }

  private hall() {
    const { materials } = this.stage, M = MACHINE
    // The inner ring, its claws, and the dark lens they hold.
    const inner = new Batch(materials.all), rot = (x: number, y: number, z: number, rz = 0, rx = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)).setPosition(x, y, z)
    inner.add('steel', lathe([[5.6, -0.5], [6.1, -0.5], [6.35, -0.25], [6.35, 0.25], [6.1, 0.5], [5.6, 0.5], [5.4, 0.25], [5.4, -0.25], [5.6, -0.5]], 90), rot(0, 0, 0, 0, Math.PI / 2), { s: 0 })
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2, spoke = new THREE.Matrix4().makeRotationZ(a)
      inner.add(k % 2 ? 'dark' : 'accent', plate([[3.7, -0.12], [5.7, -0.75], [5.7, 0.75], [3.7, 0.12]], 0.5, 0.05), spoke, { s: 0 })
      inner.add('dark', cylinder(0.22, 1.4, 14), spoke.clone().multiply(rot(4.7, 0, 0.1, 0, Math.PI / 2)), { s: 0 })
    }
    for (let k = 0; k < 36; k++) inner.add('dark', box(0.34, 0.16, 1.12, 0.02), new THREE.Matrix4().makeRotationZ((k / 36) * Math.PI * 2).multiply(rot(5.9, 0, 0)), { s: 0 })
    const wheel = inner.build()
    this.set(wheel, M.s, M.y, M.d)
    const lens = new THREE.Mesh(new THREE.CircleGeometry(5.2, 96), flat(/* glsl */ `uniform float uPower;
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p), a = atan(p.y, p.x), t = uTime;
        float pupil = mix(0.05, 0.30 + 0.02 * sin(t * 0.8), uPower);
        float fibre = texture2D(uNoise, vec2(a * 0.95, r * 0.35 - t * 0.012)).r * 0.75 + texture2D(uNoise, vec2(a * 2.86, r * 0.6 + t * 0.02)).g * 0.5;
        float iris = smoothstep(pupil, pupil + 0.12, r) * smoothstep(0.98, 0.45, r) * pow(fibre, 2.2) * 2.2;
        float rim = exp(-abs(r - pupil) * 26.0) * 1.5 + exp(-abs(r - 0.93) * 60.0) * 0.5;
        float sweep = smoothstep(0.0, 0.5, uPower * 1.5 - r);
        vec3 c = mix(vec3(1.0, 0.40, 0.10), vec3(1.0, 0.76, 0.42), smoothstep(0.7, 0.2, r)) * (iris + rim) * sweep * uPower * 0.85;
        c += vec3(0.010, 0.020, 0.024) * (1.0 - r * 0.7) + vec3(0.05, 0.10, 0.12) * smoothstep(0.05, 0.0, abs(length(p - vec2(-0.12, 0.16)) - 0.72)) * 0.5;
        vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a * (1.0 - 0.45 * uPower)), 1.0);
      }`, { uPower: { value: 0 } }))
    this.set(lens, M.s, M.y, M.d - 0.35)
    const lensPower = (lens.material as THREE.ShaderMaterial).uniforms.uPower!
    // A little sky finds its way in behind it, so its outline can always be read.
    const haze = new THREE.Mesh(new THREE.PlaneGeometry(58, 40), flat('void main() { vec2 p = vUv * 2.0 - 1.0; float n = texture2D(uNoise, vUv * 0.7 + uTime * 0.002).r; gl_FragColor = vec4(vec3(0.16, 0.30, 0.34) * exp(-dot(p, p) * 2.6) * smoothstep(1.0, 0.5, length(p)) * (0.35 + n) * 0.62, 1.0); }', {}, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
    haze.renderOrder = 2
    this.set(haze, M.s, M.y + 2, M.d - 8)
    // Lamps around the rim, lit one after another when it wakes.
    const rim: number[] = [], slots = 48, bulbs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.16, 0.1), new THREE.MeshBasicMaterial(), slots), dark = new THREE.Color(0x1a0e08), hot = new THREE.Color(5, 2.5, 0.95), c = new THREE.Color()
    for (let k = 0; k < slots; k++) {
      const a = (k / slots) * Math.PI * 2 + Math.PI / 48 + Math.PI / 2, x = Math.cos(a) * (M.r + 0.32), y = Math.sin(a) * (M.r + 0.32)
      bulbs.setMatrixAt(k, onMachine((...p) => this.path.frame(...p), x, y, 0.93, a + Math.PI / 2))
      bulbs.setColorAt(k, dark)
      rim.push(this.glows.add(new THREE.Vector3().setFromMatrixPosition(onMachine((...p) => this.path.frame(...p), x, y, 1.05)), 1.5, 0xff8a3a, 0))
    }
    bulbs.frustumCulled = false
    this.group.add(bulbs)
    const warm = [-1, 0, 1].map((k) => this.stage.addLamp(this.at(M.s + k * 5, k ? M.y - 3 : M.y + 2, M.d + 5), 0xff9a50, 0, 24)), wheelBase = wheel.quaternion.clone(), q = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1)
    let turn = 0.3, speed = 0
    this.updaters.push((b) => {
      this.machine = damp(this.machine, this.machineWanted, this.machineWanted ? 0.55 : 0.3, b.dt)
      const on = this.machine
      speed = damp(speed, on > 0.35 ? 0.22 : 0, 0.5, b.dt)
      turn += speed * b.dt
      wheel.quaternion.copy(wheelBase).multiply(q.setFromAxisAngle(z, turn))
      lensPower.value = smooth(0.30, 0.95, on) * (0.96 + wander(b.time * 2) * 0.04)
      for (let k = 0; k < slots; k++) {
        // Two lines of light climb the ring from the bottom and meet at the top.
        const up = 1 - Math.abs(((k / slots) * 2) % 2 - 1), lit = smooth(up * 0.75, up * 0.75 + 0.05, 1 - (1 - on) * 1.02) * (0.88 + 0.12 * Math.sin(b.time * 3 + k)) * clamp(on * 6)
        this.glows.level[rim[k]!] = lit * 1.5
        bulbs.setColorAt(k, c.copy(dark).lerp(hot, lit))
      }
      bulbs.instanceColor!.needsUpdate = true
      warm.forEach((l, k) => { l.power = 46 * smooth(0.25 + k * 0.08, 0.9, on) })
    })
    // Daylight, very far up.
    for (const [s, d, lean, width, power] of [[43, -21, 0.30, 1.4, 0.34], [47.4, -30, 0.34, 1.9, 0.30], [55.4, -19, 0.26, 1.3, 0.34], [60, -33, 0.32, 2.2, 0.28], [38, -36, 0.36, 2.0, 0.26]] as const) {
      const shaft = beam(36, width, width * 2.4, 0x9fd0de, power, 0.5), holder = new THREE.Group()
      shaft.rotation.z = lean
      holder.add(shaft)
      this.set(holder, s + 6, 26, d)
    }
    for (const [s, y, d, color] of [[42.4, 3.4, -5, 0x9fd0d8], [59.6, 3.6, -5.6, 0x9fd0d8], [45, 1.6, -8.4, 0xff7a3a]] as const) { const l = this.lamp(s, y, d, color, 9, 8, 1.1, 1.1), f = new Flicker(s, 0.15); this.updaters.push((b) => l.set(f.update(b.time, b.dt))) }

    // The About terminal: half dead, until someone brings it light.
    const face = screen(0.90, 0.30, 0xffb060, 2, 3.3), u = (face.material as THREE.ShaderMaterial).uniforms, holder = new THREE.Group()
    face.rotation.x = -0.96
    holder.add(face)
    this.set(holder, TERMINAL, 1.083, -1.905)
    this.hologram.group.scale.setScalar(1.05)
    this.set(this.hologram.group, TERMINAL, 2.38, -2.28)
    const light = this.lamp(TERMINAL, 2.2, -1.7, 0xffb060, 9, 9, 3.0, 0.42)
    this.updaters.push((b) => {
      this.terminal = damp(this.terminal, this.terminalWanted, 1.6, b.dt)
      const near = smooth(7, 2.2, Math.abs(b.s - TERMINAL)) * b.power, stutter = wander(b.time * 13, 21) > 0.15 ? 1 : 0.15
      // It senses the lamp before it is touched: a broken, stuttering picture.
      const k = Math.max(this.terminal, near * 0.36 * stutter)
      u.uPower!.value = Math.max(this.terminal, near * 0.6 * (stutter > 0.5 ? 1 : 0.4), 0.10 * stutter)
      this.hologram.update(k, b.dt)
      light.set(k)
    })
  }

  private shaft() {
    // Lamps that lead the eye down until there is nothing left to see.
    for (let k = 0; k < 7; k++) {
      const y = 9 - k * 5.2, s = k % 2 ? 66.2 : 73.4, l = this.lamp(s, y, -14.2, k % 3 === 1 ? 0xff8a48 : 0x9fd4dc, 16, 11, 1.8, 1.2), f = new Flicker(k * 5 + 1, 0.2)
      this.updaters.push((b) => l.set(f.update(b.time, b.dt)))
    }
    const down = beam(40, 2.4, 5.5, 0xa9d6de, 0.30), holder = new THREE.Group()
    down.rotation.z = 0.10
    holder.add(down)
    this.set(holder, 71.5, 21, -8)
    for (const [s, y, d, every] of [[35.6, -2.4, -1.6, 0.16], [66.5, -7, -6, 0.22], [73.8, -5, -8, 0.22]] as const) {
      let wait = 0
      const from = this.at(s, y, d)
      this.updaters.push((b) => {
        if (!this.near(b, s, 15) || (wait -= b.dt) > 0) return
        wait = every
        this.air.motes.emit('steam', from.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.5)), new THREE.Vector3((Math.random() - 0.5) * 0.3, 1.1 + Math.random() * 0.9, (Math.random() - 0.5) * 0.3), 3.6, s < 40 ? 0.75 : 1.7, s < 40 ? 0x3b3632 : 0x39545a)
      })
    }
    const pit = this.lamp(35.6, -3.2, -2.2, 0xff6a2c, 16, 8, 2.2, 0.7), f = new Flicker(77, 0.2)
    this.updaters.push((b) => pit.set(f.update(b.time, b.dt)))
    for (const [s, d, length] of [[66, -2.5, 12], [74.4, -3.2, 10], [67.2, -5, 14]] as const) this.ropes.add(this.at(s, 12, d), length, 13)
  }

  private gallery() {
    // Morning light through each window.
    for (let k = 0, s = 78.7; s < DOOR; s += 4.4, k++) {
      const g = new THREE.BufferGeometry(), w = 1.75, y0 = 0.7, y1 = 5.2, dx = -3.4, dy = -5.4, dz = 9
      const p: number[] = [], t: number[] = []
      // Six sheets side by side read as one solid shaft from any angle.
      for (let n = 0; n < 6; n++) { const x = -w + (n / 5) * 2 * w; const v = [[x, y0, 0, 0], [x, y1, 0, 0], [x + dx, y1 + dy, dz, 1], [x + dx, y0 + dy, dz, 1]] as const; for (const i of [0, 1, 2, 0, 2, 3]) { p.push(v[i]![0], v[i]![1], v[i]![2]); t.push(v[i]![3], n / 5) } }
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2))
      const sheet = new THREE.Mesh(g, flat(/* glsl */ `void main() { float dust = texture2D(uNoise, vPlace.xy * 0.11 + uTime * 0.006).r * texture2D(uNoise, vPlace.zy * 0.27 - uTime * 0.01).g * 3.4; gl_FragColor = vec4(vec3(1.0, 0.82, 0.54) * (0.3 + dust) * smoothstep(0.0, 0.05, vUv.x) * pow(max(1.0 - vUv.x, 0.0), 1.6) * 0.052 * smoothstep(1.0, 5.0, distance(cameraPosition, vPlace)), 1.0); }`, {}, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }))
      sheet.renderOrder = 3
      this.set(sheet, s, GALLERY, -4.4)
      if (k === 1) { const hole = beam(9, 1.5, 2.4, 0xffe0aa, 0.34, 0.8), h = new THREE.Group(); hole.rotation.x = -0.22; h.add(hole); this.set(h, 84, GALLERY + 8.4, -2.6) }
    }
    this.stage.addLamp(this.at(84, GALLERY + 4.6, -1.6), 0xffe2b4, 14, 9)
    // What is left of the glass.
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xc8d2c4, transparent: true, opacity: 0.20, roughness: 0.25, metalness: 0, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide }), panes: number[] = [], r = rng(8)
    for (let s = 76.5; s + 4.4 < DOOR + 1; s += 4.4) for (let c = 0; c < 4; c++) for (const y of [0.72, 1.78, 2.98, 4.18]) {
      if (r.chance(0.5)) continue
      const x0 = s + (4.4 * c) / 4 + (c ? 0.04 : 0.37), x1 = s + (4.4 * (c + 1)) / 4 - (c < 3 ? 0.04 : 0.37), h = y < 1 ? 1.0 : 1.14, a = [this.at(x0, GALLERY + y, -4.5), this.at(x1, GALLERY + y, -4.5), this.at(x1, GALLERY + y + h, -4.5), this.at(x0, GALLERY + y + h, -4.5)]
      const broken = r.chance(0.45), cut = r.range(0.25, 0.8), mid = broken ? a[0]!.clone().lerp(a[2]!, cut) : null
      const tris = mid ? [a[0]!, a[1]!, mid, a[0]!, mid, a[3]!] : [a[0]!, a[1]!, a[2]!, a[0]!, a[2]!, a[3]!]
      for (const v of tris) panes.push(v.x, v.y, v.z)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(panes, 3))
    g.computeVertexNormals()
    this.group.add(new THREE.Mesh(g, glass))
    // Loose paper and leaves on the wind.
    let gust = 0
    this.updaters.push((b) => {
      if ((gust -= b.dt) < 0 && b.s > 72 && b.s < 98) { gust = 0.7 + Math.random(); this.air.motes.emit('puff', this.at(b.s + 2 + Math.random() * 6, GALLERY + 0.25, -2 + Math.random() * 4), new THREE.Vector3(-0.5, 0.05, 0.4), 4, 1.3, 0x5a5a4a) }
    })
  }

  private door() {
    const { materials } = this.stage, leaves = [-1, 1].map((side) => {
      const b = new Batch(materials.all), g = new THREE.Group(), m = (x: number, y: number, z: number, rx = 0) => new THREE.Matrix4().makeRotationX(rx).setPosition(x, y, z)
      b.add('panel', box(0.42, 3.62, 2.02, 0.03), m(0, 1.81, side * 1.01), { s: 0, tint: 0xc4c8c0 })
      b.add('dark', box(0.52, 3.62, 0.18, 0.02), m(0, 1.81, side * 0.10), { s: 0 })
      for (const y of [0.35, 1.25, 2.15, 3.2]) b.add('steel', box(0.52, 0.14, 1.8, 0.02), m(0, y, side * 1.05), { s: 0 })
      for (let k = 0; k < 4; k++) b.add(k % 2 ? 'dark' : 'accent', box(0.53, 0.24, 0.12, 0.01), m(0, 0.6 + k * 0.62, side * 0.27, side * 0.5), { s: 0 })
      b.add('dark', sphere(0.12, 14, 10), m(-0.24, 1.75, side * 0.62), { s: 0 })
      g.add(b.build())
      this.set(g, DOOR + 0.6, GALLERY, 0)
      return { g, side, from: g.position.clone(), way: this.path.point(DOOR + 0.6, 0, side).sub(this.path.point(DOOR + 0.6, 0, 0)) }
    })
    const flood = this.stage.addLamp(this.at(DOOR + 1.6, GALLERY + 1.9, 0), 0xffe6b8, 0, 16), sign = this.lamp(DOOR - 0.5, GALLERY + 4.35, -1.9, 0xff5a2a, 5, 6, 1.0, 1.4), bloom = this.glows.add(this.at(DOOR + 1.4, GALLERY + 1.8, 0), 11, 0xffe2b0, 0)
    let moving = false
    this.updaters.push((b) => {
      if (this.doorWanted && !moving) { moving = true; this.cue('door', this.at(DOOR, GALLERY + 1.8, 0), 1); for (const l of leaves) this.air.motes.burst(l.from.clone().setY(GALLERY + 3.5), 14, GALLERY) }
      this.doorOpen = this.doorWanted ? Math.min(1, this.doorOpen + b.dt / 3.4) : Math.max(0, this.doorOpen - b.dt)
      const k = smooth(0.08, 1, this.doorOpen), jam = this.doorOpen > 0 && this.doorOpen < 1 ? wander(b.time * 30) * 0.006 : 0
      for (const l of leaves) l.g.position.copy(l.from).addScaledVector(l.way, k * 1.92 + jam)
      flood.power = 150 * k
      this.glows.level[bloom] = 2.0 * k
      sign.set(this.doorOpen >= 1 ? 0 : this.doorWanted ? (Math.sin(b.time * 9) > 0 ? 1.4 : 0.2) : 0.6 + 0.4 * Math.sin(b.time * 1.6))
    })
  }

  openDoor() { this.doorWanted = 1 }
}
