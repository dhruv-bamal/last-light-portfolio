import * as THREE from 'three'
import { clamp, damp, rng, TAU, wander } from '../core/math'
import { fogGlsl, world } from '../engine/materials'

const fogUniforms = () => ({ ...world })
const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const

/** Soft round lights and flares, all drawn at once. Each keeps an index so its brightness can change. */
export class Glows {
  private place: number[] = []
  private tint: number[] = []
  private power!: THREE.InstancedBufferAttribute
  readonly level: number[] = []
  mesh: THREE.Mesh | null = null
  add(p: THREE.Vector3, size: number, color: THREE.ColorRepresentation, level = 1) {
    const c = new THREE.Color(color)
    this.place.push(p.x, p.y, p.z, size)
    this.tint.push(c.r, c.g, c.b)
    return this.level.push(level) - 1
  }
  build() {
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1) as unknown as THREE.InstancedBufferGeometry)
    g.instanceCount = this.level.length
    g.setAttribute('aPlace', new THREE.InstancedBufferAttribute(new Float32Array(this.place), 4))
    g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(this.tint), 3))
    g.setAttribute('aPower', this.power = new THREE.InstancedBufferAttribute(new Float32Array(this.level), 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute)
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...additive, uniforms: fogUniforms(),
      vertexShader: 'attribute vec4 aPlace; attribute vec3 aTint; attribute float aPower; varying vec2 vUv; varying vec3 vTint, vPlace; void main() { vUv = uv * 2.0 - 1.0; vTint = aTint * aPower; vPlace = aPlace.xyz; vec4 m = viewMatrix * vec4(aPlace.xyz, 1.0); m.xy += position.xy * aPlace.w; m.z += 0.12; gl_Position = projectionMatrix * m; }',
      fragmentShader: `${fogGlsl} varying vec2 vUv; varying vec3 vTint, vPlace; void main() { float r = length(vUv); float g = exp(-r * r * 26.0) * 1.6 + exp(-r * 5.5) * 0.36; gl_FragColor = vec4(vTint * g * smoothstep(1.0, 0.6, r) * (1.0 - fogAt(vPlace).a * 0.85), 1.0); }`,
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 4
    return this.mesh
  }
  update() { if (this.power) { (this.power.array as Float32Array).set(this.level); this.power.needsUpdate = true } }
}

/** A shaft of light in dusty air. Points down its own -y from the origin. */
export function beam(length: number, top: number, bottom: number, color: THREE.ColorRepresentation, power: number, flat = 1) {
  const g = new THREE.CylinderGeometry(top, bottom, length, 40, 12, true)
  g.translate(0, -length / 2, 0)
  if (flat !== 1) g.scale(1, 1, flat)
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    ...additive, side: THREE.DoubleSide, uniforms: { ...fogUniforms(), uTint: { value: new THREE.Color(color) }, uPower: { value: power }, uLength: { value: length } },
    vertexShader: 'varying vec3 vN, vE, vPlace; varying float vY; uniform float uLength; void main() { vY = -position.y / uLength; vec4 w = modelMatrix * vec4(position, 1.0); vPlace = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vE = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `${fogGlsl} varying vec3 vN, vE, vPlace; varying float vY; uniform vec3 uTint; uniform float uPower;
      void main() {
        float soft = pow(abs(dot(normalize(vN), normalize(vE))), 2.2);
        float dust = texture2D(uNoise, vec2(vPlace.x * 0.13 + uTime * 0.012, vPlace.y * 0.09 - uTime * 0.01)).r * texture2D(uNoise, vPlace.xy * 0.31 - uTime * 0.018).g * 3.2;
        float fade = smoothstep(0.0, 0.04, vY) * pow(max(1.0 - vY, 0.0), 1.35);
        gl_FragColor = vec4(uTint * uPower * soft * fade * (0.45 + dust) * smoothstep(0.6, 3.5, distance(cameraPosition, vPlace)), 1.0);
      }`,
  }))
  m.renderOrder = 3
  return m
}

/** Dust hanging in the air around the camera; it lights up near the robot's lamp. */
export class Dust {
  readonly points: THREE.Points
  readonly lamp = new THREE.Vector4(0, 0, 0, 0)
  readonly tint = { value: new THREE.Color(0x7f98a0) }
  constructor(count: number) {
    const r = rng(7), g = new THREE.BufferGeometry(), p = new Float32Array(count * 3), k = new Float32Array(count)
    for (let i = 0; i < count; i++) { p.set([r() * 34, r() * 14, r() * 26], i * 3); k[i] = r() }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(k, 1))
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      ...additive, uniforms: { ...fogUniforms(), uLamp: { value: this.lamp }, uTint: this.tint, uSize: { value: 1 }, uCentre: { value: new THREE.Vector3() } },
      vertexShader: /* glsl */ `attribute float aSeed; uniform float uTime, uSize; uniform vec3 uCentre; uniform vec4 uLamp; varying float vLight, vWarm;
        void main() {
          vec3 size = vec3(34.0, 14.0, 26.0), p = position;
          p += vec3(sin(uTime * 0.21 + aSeed * 40.0) * 0.9 + uTime * 0.05, sin(uTime * 0.13 + aSeed * 90.0) * 0.7 - uTime * 0.035, cos(uTime * 0.17 + aSeed * 60.0) * 0.9);
          p = mod(p - uCentre + size * 0.5, size) - size * 0.5 + uCentre;
          vec4 m = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m;
          float d = distance(p, uLamp.xyz); vWarm = uLamp.w * 2.2 / (1.0 + d * d * 1.4);
          vLight = (0.10 + 0.5 * pow(aSeed, 5.0)) * (0.6 + 0.4 * sin(uTime * (0.6 + aSeed) + aSeed * 100.0)) * smoothstep(0.5, 3.0, -m.z);
          gl_PointSize = uSize * (0.012 + aSeed * aSeed * 0.022) / -m.z;
        }`,
      fragmentShader: 'uniform vec3 uTint; varying float vLight, vWarm; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, r); gl_FragColor = vec4((uTint * vLight + vec3(1.0, 0.52, 0.2) * vWarm) * a, 1.0); }',
    }))
    this.points.frustumCulled = false
    this.points.renderOrder = 6
  }
  update(camera: THREE.PerspectiveCamera, centre: THREE.Vector3, height: number) {
    const u = (this.points.material as THREE.ShaderMaterial).uniforms
    ;(u.uCentre!.value as THREE.Vector3).copy(centre)
    u.uSize!.value = height / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
  }
}

type Kind = 'steam' | 'spark' | 'drop' | 'ring' | 'puff'
const KIND: Record<Kind, number> = { steam: 0, spark: 1, drop: 2, ring: 3, puff: 4 }
interface Mote { kind: Kind; p: THREE.Vector3; v: THREE.Vector3; age: number; life: number; size: number; tint: THREE.Color; floor: number }

/** Short-lived things: steam, sparks that bounce, falling drops and the rings they leave. */
export class Motes {
  private live: Mote[] = []
  readonly mesh: THREE.Mesh
  private a: THREE.InstancedBufferAttribute
  private b: THREE.InstancedBufferAttribute
  private c: THREE.InstancedBufferAttribute
  onDrop: (p: THREE.Vector3) => void = () => {}
  constructor(private max: number) {
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2) as unknown as THREE.InstancedBufferGeometry)
    const attribute = () => new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute
    g.setAttribute('aA', this.a = attribute())
    g.setAttribute('aB', this.b = attribute())
    g.setAttribute('aC', this.c = attribute())
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, uniforms: fogUniforms(),
      vertexShader: /* glsl */ `attribute vec4 aA, aB, aC; varying vec2 vUv; varying vec4 vTint; varying float vKind, vAge; varying vec3 vPlace;
        void main() {
          vUv = position.xy; vTint = aC; vKind = floor(aB.w + 0.01); vAge = fract(aB.w); vPlace = aA.xyz; vec3 p = aA.xyz;
          if (vKind == 3.0) p += vec3(position.x, 0.0, position.y) * aA.w; // rings lie on the floor
          vec4 m = viewMatrix * vec4(p, 1.0);
          if (vKind == 1.0 || vKind == 2.0) { vec3 v = mat3(viewMatrix) * aB.xyz; vec2 dir = length(v.xy) > 0.01 ? normalize(v.xy) : vec2(0.0, 1.0); m.xy += dir * position.y * (aA.w + length(v.xy) * 0.016) + vec2(-dir.y, dir.x) * position.x * aA.w; }
          else if (vKind != 3.0) { float a = aB.x; m.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * aA.w; }
          gl_Position = projectionMatrix * m;
        }`,
      fragmentShader: /* glsl */ `${fogGlsl} varying vec2 vUv; varying vec4 vTint; varying float vKind, vAge; varying vec3 vPlace;
        void main() {
          float r = length(vUv); if (r > 1.0) discard;
          if (vKind == 1.0 || vKind == 2.0) { float k = (1.0 - abs(vUv.x)) * smoothstep(1.0, 0.3, abs(vUv.y)); gl_FragColor = vec4(vTint.rgb * k * vTint.a, vKind == 2.0 ? k * 0.25 : 0.0); return; }
          if (vKind == 3.0) { float k = smoothstep(0.16, 0.0, abs(r - 0.82)); gl_FragColor = vec4(vTint.rgb * k * vTint.a, 0.0); return; }
          float n = texture2D(uNoise, vUv * 0.21 + vPlace.xy * 0.13 + vAge * 0.05).r * 0.6 + texture2D(uNoise, vUv * 0.55 - vAge * 0.12 + vPlace.zx * 0.2).g * 0.5;
          float k = smoothstep(1.0, 0.1, r) * smoothstep(0.34, 0.78, n) * vTint.a * smoothstep(1.0, 4.5, distance(cameraPosition, vPlace));
          vec4 mist = fogAt(vPlace); gl_FragColor = vec4(mix(vTint.rgb, mist.rgb, mist.a) * k, k);
        }`,
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 5
  }
  emit(kind: Kind, p: THREE.Vector3, v: THREE.Vector3, life: number, size: number, tint: THREE.ColorRepresentation, floor = -99) {
    if (this.live.length >= this.max) this.live.shift()
    this.live.push({ kind, p: p.clone(), v: v.clone(), age: 0, life, size, tint: new THREE.Color(tint), floor })
  }
  burst(p: THREE.Vector3, count: number, floor: number, tint: THREE.ColorRepresentation = 0xffb050) {
    for (let i = 0; i < count; i++) this.emit('spark', p, new THREE.Vector3((Math.random() - 0.5) * 5, Math.random() * 3.6 - 0.6, (Math.random() - 0.2) * 3.4), 0.35 + Math.random() * 0.9, 0.008 + Math.random() * 0.007, tint, floor)
  }
  update(dt: number) {
    const keep: Mote[] = [], ringsAt: THREE.Vector3[] = []
    for (const m of this.live) {
      m.age += dt
      if (m.age >= m.life) continue
      if (m.kind === 'spark' || m.kind === 'drop') {
        m.v.y -= (m.kind === 'drop' ? 14 : 11) * dt
        if (m.p.y + m.v.y * dt < m.floor) {
          if (m.kind === 'drop') { ringsAt.push(m.p.clone().setY(m.floor + 0.012)); continue }
          m.v.set(m.v.x * 0.6, Math.abs(m.v.y) * 0.38, m.v.z * 0.6)
        }
      } else if (m.kind !== 'ring') { m.v.multiplyScalar(Math.exp(-dt * (m.kind === 'puff' ? 2.6 : 0.7))); m.v.x += Math.sin(m.age * 2 + m.p.y) * 0.1 * dt }
      m.p.addScaledVector(m.v, dt)
      keep.push(m)
    }
    this.live = keep
    for (const p of ringsAt) { this.onDrop(p); this.emit('ring', p, new THREE.Vector3(), 0.9, 0.34, 0x9fc4cc); for (let i = 0; i < 3; i++) this.emit('spark', p, new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.9 + Math.random(), (Math.random() - 0.5) * 1.2), 0.22, 0.006, 0x4d666c, p.y) }
    const A = this.a.array as Float32Array, B = this.b.array as Float32Array, C = this.c.array as Float32Array
    this.live.forEach((m, i) => {
      const t = m.age / m.life, cloud = m.kind === 'steam' || m.kind === 'puff'
      const size = cloud ? m.size * (0.35 + t * (m.kind === 'puff' ? 1.1 : 2.2)) : m.kind === 'ring' ? m.size * (0.15 + t) : m.size
      const alpha = cloud ? Math.sin(Math.min(1, t * 1.05) * Math.PI) ** 0.8 * (m.kind === 'puff' ? 0.55 : 0.5) : m.kind === 'ring' ? (1 - t) ** 2 * 0.5 : m.kind === 'drop' ? 0.8 : (1 - t * t) * 9
      A.set([m.p.x, m.p.y, m.p.z, size], i * 4)
      B.set([cloud ? m.size * 9 + t * 0.7 : m.v.x, m.v.y, m.v.z, KIND[m.kind] + Math.min(0.99, t)], i * 4)
      C.set([m.tint.r, m.tint.g, m.tint.b, alpha], i * 4)
    })
    ;(this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = this.live.length
    this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true
  }
}

/** Loose cables, simulated as chains of points. The robot brushes them aside. */
export class Ropes {
  private ropes: { p: THREE.Vector3[]; q: THREE.Vector3[]; length: number; end: THREE.Vector3 | null; seed: number }[] = []
  mesh!: THREE.InstancedMesh
  private m = new THREE.Matrix4()
  private up = new THREE.Vector3(0, 1, 0)
  private turn = new THREE.Quaternion()
  private d = new THREE.Vector3()
  add(from: THREE.Vector3, length: number, pieces = 9, end: THREE.Vector3 | null = null) {
    const p = Array.from({ length: pieces + 1 }, (_, i) => end ? from.clone().lerp(end, i / pieces) : from.clone().add(new THREE.Vector3(0, (-length * i) / pieces, 0)))
    this.ropes.push({ p, q: p.map((v) => v.clone()), length: length / pieces, end, seed: this.ropes.length })
  }
  build(material: THREE.Material, radius = 0.022) {
    const g = new THREE.CylinderGeometry(radius, radius, 1, 7, 1, true).toNonIndexed(), n = g.getAttribute('position').count
    g.setAttribute('aWear', new THREE.BufferAttribute(new Float32Array(n), 1))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3))
    this.mesh = new THREE.InstancedMesh(g, material, this.ropes.reduce((t, r) => t + r.p.length - 1, 0))
    this.mesh.frustumCulled = false
    this.mesh.castShadow = true
    return this.mesh
  }
  /** The lowest point of a rope, for something that hangs from it. */
  tip(i: number) { const r = this.ropes[i]!; return r.p[r.p.length - 1]! }
  update(dt: number, time: number, robot: THREE.Vector3, speed: number, near: THREE.Vector3) {
    const h = Math.min(dt, 1 / 40)
    let k = 0
    for (const r of this.ropes) {
      const active = r.p[0]!.distanceToSquared(near) < 900
      if (active) {
        for (let i = 1; i < r.p.length; i++) {
          const p = r.p[i]!, q = r.q[i]!, vx = (p.x - q.x) * 0.988, vy = (p.y - q.y) * 0.988, vz = (p.z - q.z) * 0.988
          q.copy(p)
          p.x += vx + wander(time * 0.5, r.seed) * 0.35 * h * h
          p.y += vy - 9.8 * h * h
          p.z += vz + wander(time * 0.4, r.seed + 9) * 0.35 * h * h
          this.d.copy(p).sub(robot)
          const near2 = this.d.x * this.d.x + this.d.z * this.d.z
          if (near2 < 0.30 && this.d.y < 0.75 && this.d.y > -0.7) p.addScaledVector(this.d.setY(0).normalize(), (0.55 - Math.sqrt(near2)) * 0.35 + Math.abs(speed) * 0.001)
        }
        for (let pass = 0; pass < 5; pass++) for (let i = 1; i < r.p.length; i++) {
          const a = r.p[i - 1]!, b = r.p[i]!, pinnedB = r.end && i === r.p.length - 1
          this.d.copy(b).sub(a)
          const len = this.d.length() || 0.001, off = (len - r.length) / len
          if (i === 1) b.addScaledVector(this.d, -off); else if (pinnedB) a.addScaledVector(this.d, off); else { a.addScaledVector(this.d, off * 0.5); b.addScaledVector(this.d, -off * 0.5) }
          if (pinnedB) b.copy(r.end!)
        }
      }
      for (let i = 1; i < r.p.length; i++, k++) {
        const a = r.p[i - 1]!, b = r.p[i]!
        this.d.copy(b).sub(a)
        const len = this.d.length()
        this.turn.setFromUnitVectors(this.up, this.d.divideScalar(len || 1))
        this.mesh.setMatrixAt(k, this.m.compose(a.clone().add(b).multiplyScalar(0.5), this.turn, new THREE.Vector3(1, len * 1.03, 1)))
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/** Old displays. `kind` picks what they show: 0 trace, 1 bars, 2 grid, 3 noise. `power` below 1 tears and rolls. */
export function screen(w: number, h: number, color: THREE.ColorRepresentation, kind: number, seed = 0) {
  const material = new THREE.ShaderMaterial({
    uniforms: { ...fogUniforms(), uTint: { value: new THREE.Color(color) }, uPower: { value: 0 }, uKind: { value: kind }, uSeed: { value: seed }, uSize: { value: new THREE.Vector2(w, h) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vPlace; void main() { vUv = uv; vec4 p = modelMatrix * vec4(position, 1.0); vPlace = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: /* glsl */ `${fogGlsl} varying vec2 vUv; varying vec3 vPlace; uniform vec3 uTint; uniform float uPower, uKind, uSeed; uniform vec2 uSize;
      float n1(float x) { return texture2D(uNoise, vec2(x * 0.071 + uSeed * 0.13, uSeed * 0.37)).r; }
      float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec2 uv = vUv; float t = uTime + uSeed * 7.0, bad = 1.0 - uPower;
        float tear = step(0.90 - bad * 0.35, grain(vec2(floor(uv.y * 22.0), floor(t * 9.0)))) * (0.015 + bad * 0.16);
        uv.x += (grain(vec2(floor(t * 9.0), floor(uv.y * 22.0) + 3.0)) - 0.5) * tear * 2.0; uv.y = fract(uv.y + bad * bad * fract(t * 0.7) * step(0.02, bad));
        vec2 p = uv * uSize; float v = 0.0, edge = smoothstep(0.0, 0.03, uv.x) * smoothstep(0.0, 0.03, uv.y) * smoothstep(0.0, 0.03, 1.0 - uv.x) * smoothstep(0.0, 0.03, 1.0 - uv.y);
        if (uKind < 0.5) {
          float y = 0.5 + (n1(uv.x * 9.0 - t * 1.4) - 0.5) * 0.9 * smoothstep(0.0, 0.25, uv.x) ; v = smoothstep(0.035, 0.0, abs(uv.y - y)) + smoothstep(0.16, 0.0, abs(uv.y - y)) * 0.25;
          v += (step(0.96, fract(uv.x * 10.0)) + step(0.94, fract(uv.y * 6.0))) * 0.10; v *= 0.35 + 0.65 * smoothstep(0.0, 0.35, fract(uv.x - t * 0.16));
        } else if (uKind < 1.5) {
          float c = floor(uv.x * 16.0), hgt = 0.15 + n1(c * 3.7 + floor(t * 2.0 + c * 0.2) * 1.3) * 0.75; v = step(uv.y, hgt) * step(0.22, fract(uv.x * 16.0)) * step(0.25, fract(uv.y * 14.0)) * 0.75; v += step(abs(uv.y - hgt), 0.02) * 0.7;
        } else if (uKind < 2.5) {
          vec2 g = floor(uv * vec2(26.0, 14.0)), f = fract(uv * vec2(26.0, 14.0)); float line = grain(vec2(g.y + floor(t * 1.2), uSeed)); float word = step(0.30, grain(vec2(floor(g.x / 3.0), g.y + floor(t * 1.2))));
          v = step(g.x / 26.0, 0.25 + line * 0.7) * word * step(0.22, f.y) * step(f.y, 0.70) * step(0.12, f.x) * (0.45 + 0.5 * step(0.8, line)); // blocks standing in for text nobody can read any more
        } else { v = grain(floor(uv * vec2(150.0, 90.0)) + floor(t * 24.0)) * 0.42 + smoothstep(0.10, 0.0, abs(fract(uv.y + t * 0.23) - 0.5)) * 0.35; }
        v *= 0.80 + 0.20 * sin(vUv.y * uSize.y * 900.0); v = v * edge + 0.05 * edge;
        float on = uPower * (0.92 + 0.08 * sin(t * 47.0)) + step(0.0, uPower - 0.01) * bad * 0.15;
        vec3 c = uTint * v * on * 2.4 + vec3(0.010, 0.013, 0.015) * (0.6 + vUv.y);
        vec4 mist = fogAt(vPlace); gl_FragColor = vec4(mix(c, mist.rgb, mist.a), 1.0);
      }`,
  })
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), material)
}

/** Moths. They have been waiting a long time for a light. */
export class Moths {
  readonly mesh: THREE.InstancedMesh
  private at: { p: THREE.Vector3; v: THREE.Vector3; seed: number; home: THREE.Vector3 }[]
  private m = new THREE.Matrix4()
  constructor(homes: THREE.Vector3[]) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.055, 0.05, 0.03, 0.05, 0.045, -0.03, 0, 0, 0, 0.05, 0.045, -0.03, 0.012, 0.004, -0.045, 0, 0, 0, -0.05, 0.045, -0.03, -0.055, 0.05, 0.03, 0, 0, 0, -0.012, 0.004, -0.045, -0.05, 0.045, -0.03], 3))
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: world,
      vertexShader: 'uniform float uTime; varying float vL; varying vec3 vPlace; void main() { float seed = instanceMatrix[3][0] * 3.0 + float(gl_InstanceID); vec3 p = position; p.y *= sin(uTime * 34.0 + float(gl_InstanceID) * 2.0) * 1.1; vL = abs(position.x) * 14.0; vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0); vPlace = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${fogGlsl} varying float vL; varying vec3 vPlace; void main() { vec4 mist = fogAt(vPlace); gl_FragColor = vec4(mix(mix(vec3(0.20, 0.13, 0.07), vec3(0.95, 0.70, 0.42), vL), mist.rgb, mist.a), 1.0); }`,
    }), homes.length)
    this.mesh.frustumCulled = false
    this.at = homes.map((home, seed) => ({ p: home.clone(), v: new THREE.Vector3(), seed, home }))
  }
  update(dt: number, time: number, lamp: THREE.Vector3, power: number) {
    const want = new THREE.Vector3(), push = new THREE.Vector3(), look = new THREE.Quaternion(), e = new THREE.Euler()
    this.at.forEach((b, i) => {
      const drawn = power > 0.3 && b.p.distanceTo(lamp) < 7, a = time * (1.1 + b.seed * 0.13) + b.seed * 2.1, r = 0.55 + 0.35 * wander(time * 0.7, b.seed)
      want.copy(drawn ? lamp : b.home).add(push.set(Math.cos(a) * r, 0.42 + wander(time * 0.9, b.seed + 5) * 0.45, Math.sin(a) * r))
      b.v.addScaledVector(push.copy(want).sub(b.p), dt * 9).add(push.set(wander(time * 5, i) * 9 * dt, wander(time * 5.3, i + 30) * 9 * dt, wander(time * 4.7, i + 60) * 9 * dt)).multiplyScalar(Math.exp(-dt * 2.4)).clampLength(0, 5)
      b.p.addScaledVector(b.v, dt)
      look.setFromEuler(e.set(0, Math.atan2(b.v.x, b.v.z), 0))
      this.mesh.setMatrixAt(i, this.m.compose(b.p, look, new THREE.Vector3(1, 1, 1)))
    })
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/** A small map of stars, projected in light: the About terminal's display. */
export class Hologram {
  readonly group = new THREE.Group()
  readonly uniforms = { ...world, uPower: { value: 0 }, uTint: { value: new THREE.Color(0xffb765) } }
  private spin = new THREE.Group()
  constructor() {
    const r = rng(21), stars: number[] = [], lines: number[] = [], nodes: THREE.Vector3[] = []
    for (let i = 0; i < 46; i++) { const a = r() * TAU, y = r() * 2 - 1, q = Math.sqrt(1 - y * y), k = 0.55 + r() * 0.45; nodes.push(new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q).multiplyScalar(k * 0.62)) }
    nodes.forEach((n, i) => { stars.push(n.x, n.y, n.z); nodes.map((m, j) => ({ j, d: m.distanceTo(n) })).filter((x) => x.j > i).sort((x, y) => x.d - y.d).slice(0, 2).forEach(({ j }) => lines.push(n.x, n.y, n.z, nodes[j]!.x, nodes[j]!.y, nodes[j]!.z)) })
    for (let i = 0; i < 260; i++) { const a = r() * TAU, k = 0.70 + r() * 0.05; stars.push(Math.cos(a) * k, (r() - 0.5) * 0.02, Math.sin(a) * k) }
    const material = (points: boolean) => new THREE.ShaderMaterial({
      ...additive, uniforms: this.uniforms,
      vertexShader: `uniform float uTime, uPower; varying float vK; void main() { vec3 p = position * (0.4 + 0.6 * uPower); p.x += step(0.93 - (1.0 - uPower) * 0.5, fract(sin(floor(p.y * 26.0) + floor(uTime * 12.0)) * 437.5)) * (0.05 + (1.0 - uPower) * 0.35); vec4 m = modelViewMatrix * vec4(p, 1.0); vK = 0.65 + 0.35 * sin(p.y * 60.0 - uTime * 7.0); gl_Position = projectionMatrix * m; ${points ? 'gl_PointSize = 46.0 / -m.z * (0.7 + fract(position.x * 91.7));' : ''} }`,
      fragmentShader: `uniform vec3 uTint; uniform float uPower; varying float vK; void main() { float a = ${points ? 'smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)) * 1.3' : '0.42'}; gl_FragColor = vec4(uTint * a * vK * uPower, 1.0); }`,
    })
    const cloud = new THREE.BufferGeometry(), web = new THREE.BufferGeometry()
    cloud.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3))
    web.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3))
    this.spin.add(new THREE.Points(cloud, material(true)), new THREE.LineSegments(web, material(false)))
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.80, 0.10, 0.95, 40, 1, true), new THREE.ShaderMaterial({
      ...additive, side: THREE.DoubleSide, uniforms: this.uniforms,
      vertexShader: 'varying float vY; varying vec3 vN, vE; void main() { vY = position.y / 0.95 + 0.5; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vE = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform vec3 uTint; uniform float uPower, uTime; varying float vY; varying vec3 vN, vE; void main() { float k = pow(abs(dot(normalize(vN), normalize(vE))), 1.6) * pow(max(1.0 - vY, 0.0), 1.5); gl_FragColor = vec4(uTint * k * uPower * (0.24 + 0.05 * sin(vY * 70.0 - uTime * 9.0)), 1.0); }',
    }))
    cone.position.y = -0.62
    this.group.add(this.spin, cone)
    this.group.traverse((o) => { o.renderOrder = 5; o.frustumCulled = false })
  }
  update(power: number, dt: number) { this.uniforms.uPower.value = clamp(power, 0, 1.4); this.spin.children.forEach((o) => { o.rotation.y += dt * 0.35 }); this.spin.rotation.x = 0.52 + Math.sin(world.uTime.value * 0.4) * 0.06; this.spin.rotation.z = Math.sin(world.uTime.value * 0.3) * 0.14 - 0.16; this.group.visible = power > 0.01 }
}

/** Follows a value the way a dying lamp follows its current. */
export class Flicker {
  private value = 1
  private static calm = typeof matchMedia === 'undefined' ? undefined : matchMedia('(prefers-reduced-motion: reduce)')
  constructor(private seed: number, private bad: number) {}
  update(time: number, dt: number) {
    if (Flicker.calm?.matches) return 1 // whoever asked for less motion gets steady lights
    const n = wander(time * 1.3, this.seed), burst = n > 1 - this.bad * 1.4 ? (wander(time * 26, this.seed + 7) > 0 ? 1 : 0.08) : 1
    this.value = damp(this.value, burst * (0.95 + wander(time * 9, this.seed) * 0.05), 45, dt)
    return this.value
  }
}
