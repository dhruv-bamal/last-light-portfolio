import * as THREE from 'three'
import type { Shot } from '../engine/CameraRig'
import { fogGlsl, world } from '../engine/materials'
import type { Stage } from '../engine/Stage'
import { damp, smooth, wander } from '../core/math'
import type { Steps } from '../core/steps'
import type { Air } from '../fx/Air'
import { display } from '../fx/data'
import { Glows } from '../fx/effects'
import type { Reading } from '../state/store'
import { Batch } from './geometry'
import type { Path } from './path'
import { posts, type Where } from './places'
import { BOARD, bulb, picture, roof, stand, strip } from './post'

/** What every part of the world is told, once a frame. */
export interface Beat {
  time: number; dt: number
  s: number; y: number; vs: number; vy: number; grounded: boolean; flying: boolean; landed: number
  /** World positions of the robot's body and of its light, and how strongly it shines. */
  body: THREE.Vector3; core: THREE.Vector3; power: number
  camera: THREE.PerspectiveCamera
  /** Set for one frame when the robot runs into something solid. */
  bumped: { along: number; up: number; speed: number } | null
}
export type Cue = 'relay' | 'spark' | 'drip' | 'servo' | 'machine' | 'door' | 'terminal' | 'lamp' | 'bell' | 'projector' | 'slide' | 'wings' | 'splash' | 'bulb' | 'board' | 'tube' | 'glide' | 'wing' | 'printer' | 'shelves' | 'step' | 'gather' | 'glory'
  | 'wave' | 'valve' | 'refine' | 'scan' | 'gate' | 'arm' | 'drawer' | 'core' | 'tick' | 'screen' | 'crane'
  | 'lift' | 'arrive' | 'neon' | 'press' | 'refuse' | 'send' | 'grains' | 'scale' | 'thunder'
  | 'patch' | 'link' | 'tune' | 'pass' | 'dish' | 'answer'
  | 'flood' | 'hatch' | 'release' | 'ignite' | 'rise' | 'aloft'
export type OnCue = (cue: Cue, at: THREE.Vector3, strength: number) => void

/** Something waiting for light. The robot shares its own, and what is written there can be read. */
export interface Station {
  id: Reading | 'departure'
  s: number
  /** Where the light goes, and what the robot looks at. */
  target: THREE.Vector3
  shot: (narrow: boolean) => Shot
  wake: () => void
  /** It woke by itself when the robot came near, so it can be read at once. */
  quiet?: boolean
  /** How far along the path to either side it can still be reached, for machines longer than an arm. */
  reach?: number
  /** The floor it is used from, where there is another one above it. */
  floor?: number
  /** Once it has been read for the first time: what else wakes up, and how that is seen. */
  after?: { begin: () => void; shot: (narrow: boolean) => Shot; look: THREE.Vector3; seconds: number }
}

/** A plain shader surface that knows the fog. */
export const flat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform> = {}, extra: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({
  uniforms: { ...world, ...uniforms }, vertexShader: 'varying vec2 vUv; varying vec3 vPlace; void main() { vUv = uv; vec4 p = modelMatrix * vec4(position, 1.0); vPlace = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `${fogGlsl} varying vec2 vUv; varying vec3 vPlace; ${fragmentShader}`, ...extra,
})

/**
 * Shapes that never change are only needed until the graphics card has them. Letting go of the copy here saves about 400 MB.
 * From then on nothing can read them any more: no raycasts, no merging. After a lost context the page shows its plain version, so they are never sent again.
 */
function release(g: THREE.BufferGeometry) {
  for (const a of [g.index, ...Object.values(g.attributes)]) {
    if (!(a instanceof THREE.BufferAttribute) || a instanceof THREE.InstancedBufferAttribute || a.usage !== THREE.StaticDrawUsage) continue
    a.onUpload(() => { if (a === g.attributes.position && !g.boundingSphere) g.computeBoundingSphere(); a.array = new (a.array.constructor as Float32ArrayConstructor)(0) })
  }
}

/** One stretch of the journey: its scenery, and everything in it that moves by itself. */
export abstract class Chapter {
  readonly group = new THREE.Group()
  readonly stations: Station[] = []
  /** Something that just caught the robot's attention. */
  notice: THREE.Vector3 | null = null
  protected glows = new Glows()
  protected updaters: ((b: Beat) => void)[] = []
  /** Words that can be read in the world right now. */
  caption: string | null = null
  /** `seen` is where along the path any of it can come into view. */
  constructor(protected stage: Stage, protected path: Path, protected air: Air, protected cue: OnCue, private seen: [number, number] | ((b: Beat) => boolean)) {}

  /** Builds everything, with pauses. Nothing of it is in the scene before the end. */
  abstract work(): Steps
  protected at(s: number, y: number, d: number) { return this.path.point(s, y, d) }
  protected set<T extends THREE.Object3D>(o: T, s: number, y: number, d: number, ry = 0) { o.applyMatrix4(this.path.frame(s, y, d, ry)); this.group.add(o); return o }
  /** A lamp that both glows and lights things; `level` is multiplied in every frame. */
  protected lamp(s: number, y: number, d: number, color: number, power: number, range: number, glow: number, bright = 1.6) {
    const position = this.at(s, y, d), light = this.stage.addLamp(position, color, power, range), index = this.glows.add(position, glow, color, bright)
    return { light, power, set: (k: number) => { light.power = power * k; this.glows.level[index] = bright * k } }
  }
  protected near(b: Beat, s: number, reach: number) { return Math.abs(b.s - s) < reach }
  /** Boards for whatever has no machine of its own here. Without any such thing nothing is built. */
  protected posts(where: Where) {
    posts.filter((p) => p.where === where).forEach((post, i) => {
      const { s, y } = post, zone = new THREE.Group(), at = (x: number, up: number, z: number, ry = 0, rx = 0, rz = 0) => this.path.frame(s, y, BOARD.d).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, up, z)), put = <T extends THREE.Object3D>(o: T, m: THREE.Matrix4) => { o.applyMatrix4(m); zone.add(o); return o }
      const frame = new Batch(this.stage.materials.all); stand(frame, at, s, i); zone.add(frame.build()); this.group.add(zone)
      const { texture, split } = picture(post), part = (from: number, to: number) => { const d = display(BOARD.w, BOARD.h * (to - from), texture, { ink: 0xcfe6e6, accent: 0xffc06a, back: 0.9, seed: s + from }), uv = d.mesh.geometry.getAttribute('uv') as THREE.BufferAttribute; for (let j = 0; j < uv.count; j++) uv.setY(j, 1 - to + uv.getY(j) * (to - from)); put(d.mesh, at(0, BOARD.y + BOARD.h * (0.5 - (from + to) / 2), 0.068)); return d }, name = part(0, split), rest = part(split, 1), glow = (g: THREE.BufferGeometry, m: THREE.Matrix4) => { const k = new THREE.MeshBasicMaterial(); put(new THREE.Mesh(g, k), m); return k.color }
      const socket = glow(bulb(), at(0, 0.945, BOARD.desk + 0.045)), tube = glow(strip(), at(0, roof, 0.40))
      const own = this.lamp(s, y + 1.35, BOARD.d + BOARD.desk + 0.5, 0xffb060, 9, 5, 0.8, 1.1), over = this.lamp(s, y + 2.7, BOARD.d + 1.0, 0xffe0b4, 26, 7, 0, 0)
      let on = 0, wanted = 0, half = 0
      this.updaters.push((b) => {
        zone.visible = Math.abs(b.s - s) < 46
        if (!zone.visible) return
        // Its name can be read from the lane; the rest waits for light.
        if (b.s > s - 8) half = Math.min(1, half + b.dt / 0.7)
        on = damp(on, wanted, 1.8, b.dt); name.power.value = half; name.level.value = 0.62 + 0.38 * on; rest.power.value = smooth(0.02, 0.85, on)
        const q = 0.8 + 0.2 * wander(b.time * 2.3, i + 5), k = Math.max(on, 0.55 * q); socket.setRGB(0.3 + 5.2 * k, 0.2 + 2.7 * k, 0.1 + 0.9 * k); own.set(k); over.set(0.25 * half + 0.75 * on); tube.setRGB(0.1 + 4.2 * (0.18 * half + 0.82 * on), 0.09 + 3.6 * (0.18 * half + 0.82 * on), 0.07 + 2.6 * (0.18 * half + 0.82 * on))
      })
      const mid = y + BOARD.y
      this.stations.push({ id: post.id, s, target: this.at(s, y + 0.95, BOARD.d + BOARD.desk), wake: () => { wanted = 1; this.cue('screen', this.at(s, mid, BOARD.d), 0.9) },
        shot: (narrow) => narrow ? { position: this.at(s, y + 2.5, 6.4), target: this.at(s, y + 0.2, BOARD.d), fov: 40 } : { position: this.at(s + 2.9, y + 2.3, 4.9), target: this.at(s + 2.1, y + 1.75, BOARD.d), fov: 41 } })
    })
  }
  /** Called by each chapter when everything is in place. */
  protected finish() {
    this.group.add(this.glows.build())
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) release(o.geometry as THREE.BufferGeometry) })
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) o.matrixAutoUpdate = o.matrixAutoUpdate && !o.name.includes('|') })
    this.stage.materials.prepare(this.group)
    this.group.visible = false
    this.stage.scene.add(this.group)
  }
  update(b: Beat) {
    this.group.visible = typeof this.seen === 'function' ? this.seen(b) : b.s > this.seen[0] && b.s < this.seen[1]
    if (!this.group.visible) return
    for (const u of this.updaters) u(b)
    this.glows.update()
  }
}
