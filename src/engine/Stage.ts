import * as THREE from 'three'
import { damp, smooth } from '../core/math'
import { type Steps, until } from '../core/steps'
import { Materials, world } from './materials'
import { Pipeline } from './Pipeline'
import { AdaptiveQuality, type Quality } from './quality'
import { TextureForge } from './textures'

/** A light somewhere in the world. Only the ones near the robot are given to the graphics card. */
export interface Lamp { position: THREE.Vector3; color: THREE.Color; power: number; range: number }

/** What the air and light are like at a point of the journey. */
export interface Mood {
  s: number
  fog: number; density: number; fall: number; glow: number
  sky: number; ground: number; ambient: number; reflections: number
  key: number; keyPower: number
  /** Where the main light hangs, from the robot: along, up, towards the camera. */
  from: [number, number, number]
  angle: number
  exposure: number; bloom: number; shadow: number; light: number
  /** How much the glow in the fog takes the colour of the light behind it. */
  haze?: number
}

const a = new THREE.Color(), b = new THREE.Color()
const REHEARSAL = 1
/** Brings everything that can be seen to its place. Whatever is hidden waits until it is shown again. */
function settle(o: THREE.Object3D, moved: boolean) {
  if (!o.visible) { o.matrixWorldNeedsUpdate = true; return }
  if (o.matrixAutoUpdate) o.updateMatrix()
  if (o.matrixWorldNeedsUpdate || moved) {
    if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix)
    o.matrixWorldNeedsUpdate = false
    moved = true
  }
  for (const child of o.children) settle(child, moved)
}
export class Stage {
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(34, 1, 0.3, 260)
  readonly forge: TextureForge
  readonly materials: Materials
  readonly pipeline: Pipeline
  readonly quality: AdaptiveQuality
  readonly key = new THREE.SpotLight(0xffffff, 0, 60, 0.5, 0.75, 1.1)
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 0)
  readonly core = new THREE.PointLight(0xff9040, 0, 11, 1.7)
  readonly lamps: Lamp[] = []
  private pool: { light: THREE.PointLight; lamp: Lamp | null; level: number }[] = []
  private environment: THREE.WebGLRenderTarget
  /** Sees only what is being rehearsed. */
  private understudy = new THREE.PerspectiveCamera()
  /** Height of the floor that mirrors the scene, and what must not appear in it. */
  floor = 0
  /** How strongly floors mirror, 0 to 1: it fades out before the mirror moves to another floor. */
  gloss = 1
  unmirrored: THREE.Object3D[] = []
  mirrorOn = true

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' })
    this.renderer.toneMapping = THREE.NoToneMapping
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.info.autoReset = false
    // Asking whether every program is all right makes the page wait for each of them.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV && location.pathname.startsWith('/dev/')
    this.quality = new AdaptiveQuality((q) => this.apply(q))
    const q = this.quality.current
    this.forge = new TextureForge(this.renderer, q.texture)
    world.uNoise.value = this.forge.noise.texture
    world.uGrain.value = this.forge.grain.texture
    this.materials = new Materials(this.forge)
    this.pipeline = new Pipeline(this.renderer, q)
    this.environment = this.makeEnvironment()
    this.scene.environment = this.environment.texture
    this.scene.matrixWorldAutoUpdate = false
    this.key.castShadow = true
    this.key.shadow.mapSize.set(q.shadow, q.shadow)
    this.key.shadow.bias = -0.00035
    this.key.shadow.normalBias = 0.03
    this.key.shadow.camera.near = 1
    this.scene.add(this.key, this.key.target, this.hemi, this.core)
    for (let i = 0; i < [3, 4, 6, 6][this.quality.level]!; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 10, 1.8)
      this.scene.add(light)
      this.pool.push({ light, lamp: null, level: 0 })
    }
    for (const light of [this.key, this.hemi, this.core, ...this.pool.map((p) => p.light)]) light.layers.enable(REHEARSAL)
    this.understudy.layers.set(REHEARSAL)
    this.resize()
  }
  /** Something for metal to reflect: a dim room with a few long lamps. */
  private makeEnvironment() {
    const room = new THREE.Scene()
    room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `varying vec3 p; void main() {
        vec3 d = normalize(p); float up = d.y * 0.5 + 0.5;
        vec3 c = mix(vec3(0.045, 0.040, 0.034), vec3(0.16, 0.20, 0.22), smoothstep(0.25, 0.85, up));
        float strip = smoothstep(0.06, 0.02, abs(d.x + 0.35)) * smoothstep(0.35, 0.6, d.y) + smoothstep(0.05, 0.015, abs(d.x - 0.45)) * smoothstep(0.5, 0.7, d.y);
        c += vec3(1.7, 2.0, 2.1) * strip + vec3(2.2, 2.5, 2.6) * smoothstep(0.90, 0.97, dot(d, normalize(vec3(-0.55, 0.45, 0.75)))) + vec3(1.1, 0.55, 0.22) * smoothstep(0.93, 0.98, dot(d, normalize(vec3(0.8, 0.05, 0.5))));
        gl_FragColor = vec4(c, 1.0); }`,
    })))
    const make = new THREE.PMREMGenerator(this.renderer), target = make.fromScene(room, 0.015)
    make.dispose()
    return target
  }
  /** Starts to compile what a part of the world needs, away from the page. */
  compile(part: THREE.Object3D) { return this.renderer.compileAsync(part, this.camera, this.scene) }
  /** Shows every piece of it to the graphics card once, a few at a time. Otherwise the first look at it would stutter. */
  *rehearse(part: THREE.Object3D, compiled: Promise<unknown>): Steps {
    yield* until(compiled)
    const all: THREE.Mesh[] = [], met = new Set<unknown>()
    part.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Points) all.push(o as THREE.Mesh) })
    const id = (o: THREE.Mesh) => (Array.isArray(o.material) ? o.material[0]! : o.material).id
    all.sort((a, b) => id(a) - id(b))
    for (let i = 0; i < all.length;) {
      const now: THREE.Mesh[] = []
      for (let size = 0, fresh = 0; i < all.length && now.length < 16 && size < 9e4 && fresh < 3; i++) { const o = all[i]!; now.push(o); size += o.geometry.getAttribute('position')?.count ?? 0; if (!met.has(o.material)) { met.add(o.material); fresh++ } }
      const hidden: THREE.Object3D[] = [], culled = now.filter((o) => o.frustumCulled)
      for (const o of now) { o.layers.enable(REHEARSAL); o.frustumCulled = false; for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) { hidden.push(p); p.visible = true } }
      this.pipeline.rehearse(this.scene, this.understudy)
      for (const o of now) o.layers.disable(REHEARSAL)
      for (const o of culled) o.frustumCulled = true
      for (const o of hidden) o.visible = false
      yield
      yield* this.settled()
    }
  }
  /** Until the graphics card has caught up. */
  private *settled(): Steps {
    const gl = this.renderer.getContext() as WebGL2RenderingContext, fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (!fence) return
    gl.flush()
    while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) yield 'wait'
    gl.deleteSync(fence)
  }
  addLamp(position: THREE.Vector3, color: THREE.ColorRepresentation, power: number, range: number) {
    const lamp: Lamp = { position, color: new THREE.Color(color), power, range }
    this.lamps.push(lamp)
    return lamp
  }
  private apply(q: Quality) {
    if (q.shadow !== this.key.shadow.mapSize.x) { this.key.shadow.mapSize.set(q.shadow, q.shadow); this.key.shadow.map?.dispose(); this.key.shadow.map = null }
    this.resize()
  }
  resize() {
    const q = this.quality.current, w = Math.max(1, innerWidth), h = Math.max(1, innerHeight)
    // Never more pixels than a little over full HD, however large the window.
    const ratio = Math.min(devicePixelRatio, q.dpr, Math.sqrt((2.4e6 * (q.dpr / 1.3) ** 2) / (w * h)))
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2())
    this.pipeline.resize(size.x, size.y, q)
    world.uResolution.value.copy(size)
    world.uReflection.value = this.pipeline.mirror?.texture ?? null
  }

  /** Blends the air and light between the two nearest moods. */
  setMood(moods: Mood[], s: number, robot: THREE.Vector3, place: (along: number, up: number, out: number) => THREE.Vector3, scale: { ambient: number; key: number }) {
    let i = moods.findIndex((m) => m.s > s)
    if (i < 0) i = moods.length
    const p = moods[Math.max(0, i - 1)]!, n = moods[Math.min(moods.length - 1, i)]!, t = p === n ? 0 : smooth(p.s, n.s, s)
    const mix = (x: number, y: number) => x + (y - x) * t, hue = (x: number, y: number) => a.set(x).lerp(b.set(y), t)
    world.uFogColor.value.copy(hue(p.fog, n.fog)).multiplyScalar(scale.ambient)
    const haze = mix(p.haze ?? 0, n.haze ?? 0)
    world.uFogGlow.value.copy(world.uFogColor.value).lerp(hue(p.key, n.key).multiplyScalar(0.55 * scale.ambient), haze).multiplyScalar(mix(p.glow, n.glow))
    world.uFog.value.set(mix(p.density, n.density), 0, mix(p.fall, n.fall), 0.45)
    this.hemi.color.copy(hue(p.sky, n.sky))
    this.hemi.groundColor.copy(hue(p.ground, n.ground))
    this.hemi.intensity = mix(p.ambient, n.ambient) * scale.ambient
    this.scene.environmentIntensity = mix(p.reflections, n.reflections) * scale.ambient
    this.key.color.copy(hue(p.key, n.key))
    // Moving the main light across the set would look like a moving sun, so it dips while it travels.
    // Under the open sky it is the same sun, only seen from another bend of the way.
    const travel = Math.min(p.keyPower, n.keyPower) < 300 && Math.hypot(p.from[0] - n.from[0], p.from[1] - n.from[1], p.from[2] - n.from[2]) > 6 ? 1 - Math.sin(t * Math.PI) : 1
    this.key.intensity = mix(p.keyPower, n.keyPower) * travel * scale.key
    this.key.angle = mix(p.angle, n.angle)
    this.key.position.copy(place(mix(p.from[0], n.from[0]), mix(p.from[1], n.from[1]), mix(p.from[2], n.from[2])))
    this.key.target.position.copy(robot)
    const far = this.key.position.distanceTo(robot), shadow = this.key.shadow.camera
    shadow.far = this.key.distance = far + 26
    shadow.near = Math.max(1, far - 26)
    shadow.updateProjectionMatrix()
    world.uSun.value.copy(this.key.position).sub(robot).divideScalar(far)
    world.uSunLight.value.copy(this.key.color).multiplyScalar((this.key.intensity / far ** 1.1) * 0.25)
    const g = this.pipeline.grade
    g.exposure = mix(p.exposure, n.exposure)
    g.bloom = mix(p.bloom, n.bloom)
    g.shadow.copy(hue(p.shadow, n.shadow))
    g.light.copy(hue(p.light, n.light))
  }

  private assignLamps(focus: THREE.Vector3, dt: number) {
    const want = this.lamps
      .map((lamp) => ({ lamp, score: lamp.power * lamp.range * smooth(30, 12, lamp.position.distanceTo(focus) - lamp.range * 0.5) }))
      .filter((l) => l.score > 0.05).sort((x, y) => y.score - x.score).slice(0, this.pool.length).map((l) => l.lamp)
    for (const slot of this.pool) {
      const keep = slot.lamp !== null && want.includes(slot.lamp)
      slot.level = damp(slot.level, keep ? 1 : 0, 9, dt)
      if (!keep && slot.level < 0.03) {
        slot.lamp = want.find((l) => !this.pool.some((o) => o.lamp === l)) ?? null
        slot.level = 0
      }
      if (slot.lamp) {
        slot.light.position.copy(slot.lamp.position)
        slot.light.color.copy(slot.lamp.color)
        slot.light.distance = slot.lamp.range
        slot.light.intensity = slot.lamp.power * slot.level
      } else slot.light.intensity = 0
    }
  }
  render(time: number, dt: number, focus: THREE.Vector3) {
    this.assignLamps(focus, dt)
    this.renderer.info.reset()
    // Once a frame, not once for every time the scene is drawn.
    settle(this.scene, false)
    const mirror = this.mirrorOn && this.pipeline.mirror !== null
    world.uReflect.value = mirror ? this.gloss : 0
    if (mirror) {
      // While the mirror itself is drawn, its texture must not be read.
      world.uReflection.value = null
      this.pipeline.renderMirror(this.scene, this.camera, this.floor, this.unmirrored)
      world.uReflection.value = this.pipeline.mirror!.texture
    }
    this.pipeline.render(this.scene, this.camera, time)
  }
  dispose() {
    this.pipeline.dispose()
    this.forge.dispose()
    this.materials.dispose()
    this.environment.dispose()
    this.scene.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Points) o.geometry.dispose() })
    this.renderer.dispose()
  }
}
