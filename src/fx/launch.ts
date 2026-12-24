import * as THREE from 'three'
import { rng } from '../core/math'
import { fogGlsl, world } from '../engine/materials'
import { evening } from './signal'

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const
/** The one fire everything around it is lit by: where it burns, and how strongly. */
export const fire = { value: new THREE.Vector4(0, 0, 0, 0) }

interface Puff { p: THREE.Vector3; v: THREE.Vector3; age: number; life: number; size: number; grow: number; seed: number; thick: number; far: number }
/** Heavy steam: heaps that roll over the ground, slow down, swell and rise. Lit by the evening from one side and by the fire from the other. */
export class Billows {
  readonly mesh: THREE.Mesh
  private live: Puff[] = []
  private a: THREE.InstancedBufferAttribute
  private b: THREE.InstancedBufferAttribute
  private r = rng(88)
  /** Nothing of it is seen below this height. */
  readonly ground = { value: -999 }
  constructor(private max: number) {
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.CircleGeometry(1, 14) as unknown as THREE.InstancedBufferGeometry)
    const attribute = () => new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute
    g.setAttribute('aA', this.a = attribute()); g.setAttribute('aB', this.b = attribute()); g.instanceCount = 0
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { ...world, ...evening, uFire: fire, uGround: this.ground },
      vertexShader: /* glsl */ `attribute vec4 aA, aB; varying vec2 vAt, vTurn; varying vec4 vOwn; varying vec3 vPlace, vHeart;
        void main() {
          float a = aB.x * 6.28 + aB.y * (aB.x - 0.5) * 1.4; vTurn = vec2(cos(a), sin(a)); vAt = mat2(vTurn.x, vTurn.y, -vTurn.y, vTurn.x) * position.xy; vOwn = aB; vHeart = aA.xyz;
          vec4 m = viewMatrix * vec4(aA.xyz, 1.0); m.xy += position.xy * aA.w; vPlace = (inverse(viewMatrix) * m).xyz; vOwn.w = aA.w; gl_Position = projectionMatrix * m;
        }`,
      fragmentShader: /* glsl */ `${fogGlsl} uniform vec3 uSunDir; uniform vec4 uFire; uniform float uGround; varying vec2 vAt, vTurn; varying vec4 vOwn; varying vec3 vPlace, vHeart;
        float heap(vec2 q) { vec3 a = texture2D(uNoise, q).rgb; return a.r * 0.50 + texture2D(uNoise, q * 2.3 + a.gb * 0.05).g * 0.32 + texture2D(uNoise, q * 5.9 - a.br * 0.04).b * 0.18; }
        void main() {
          float r = length(vAt); float grain = 0.075 + vOwn.w * 0.034; vec2 q = vAt * grain + vOwn.x * vec2(7.3, 3.1) + vec2(0.0, vOwn.y * 0.012); float n = heap(q);
          float body = smoothstep(0.98, 0.56, r * 1.18 + (0.5 - n) * 2.1); if (body < 0.004) discard;
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), side = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), out3 = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]), rel = (vPlace - vHeart) / vOwn.w, nn = normalize(rel + out3 * sqrt(max(1.0 - r * r, 0.05)));
          // Every heap throws its shadow on the next: brighter where it thins out towards the light.
          vec3 to = uFire.xyz - vPlace; float far2 = dot(to, to); to /= sqrt(far2); vec3 high = normalize(uSunDir + vec3(0.0, 0.55, 0.0)); mat2 own = mat2(vTurn.x, vTurn.y, -vTurn.y, vTurn.x);
          float sunny = clamp(0.5 + (n - heap(q + own * vec2(dot(side, high), dot(up, high)) * 0.030)) * 6.5, 0.0, 1.0), fiery = clamp(0.5 + (n - heap(q + own * vec2(dot(side, to), dot(up, to)) * 0.030)) * 6.5, 0.0, 1.0);
          vec3 ray = normalize(vPlace - cameraPosition); float through = pow(max(dot(ray, uSunDir), 0.0), 5.0), thin = 1.0 - smoothstep(0.1, 0.8, body), face = clamp(dot(nn, high) * 0.55 + 0.45, 0.0, 1.0);
          vec3 c = vec3(0.075, 0.050, 0.075) + vec3(0.17, 0.125, 0.185) * (0.5 + 0.5 * nn.y) * (0.15 + 1.45 * n) * (0.55 + 0.9 * sunny) + vec3(1.22, 0.64, 0.33) * face * sunny * (0.35 + 0.65 * face) + vec3(1.5, 0.72, 0.28) * (through * 0.8 + 0.05) * thin;
          c += vec3(3.0, 1.22, 0.34) * uFire.w * (0.16 + 0.84 * fiery * clamp(dot(nn, to) * 0.6 + 0.5, 0.0, 1.0)) * 70.0 / (70.0 + far2);
          float a = body * vOwn.z * smoothstep(uGround - 0.4, uGround + 1.6, vPlace.y) * smoothstep(3.0, 13.0, distance(cameraPosition, vPlace));
          vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a * 0.6) * a, a);
        }`,
    }))
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false
  }
  clear() { this.live = []; this.mesh.visible = false }
  emit(p: THREE.Vector3, v: THREE.Vector3, o: { life: number; size: number; grow: number; thick?: number; age?: number }) {
    if (this.live.length >= this.max) this.live.shift()
    this.live.push({ p: p.clone(), v: v.clone(), age: o.age ?? 0, life: o.life, size: o.size, grow: o.grow, seed: this.r(), thick: o.thick ?? 0.8, far: 0 })
  }
  update(dt: number, camera: THREE.Camera, wind: THREE.Vector3) {
    const keep: Puff[] = []
    for (const m of this.live) {
      m.age += dt; if (m.age >= m.life) continue
      const slow = Math.exp(-dt * 0.95); m.v.multiplyScalar(slow); m.v.y += (0.75 + 0.5 * m.seed) * dt * Math.min(1, m.age / 1.6); m.v.addScaledVector(wind, dt * 0.35)
      m.p.addScaledVector(m.v, dt); m.far = m.p.distanceToSquared(camera.position); keep.push(m)
    }
    // The furthest first, so that near heaps cover what is behind them.
    this.live = keep.sort((a, b) => b.far - a.far)
    const A = this.a.array as Float32Array, B = this.b.array as Float32Array
    this.live.forEach((m, i) => { const t = m.age / m.life, size = m.size + m.grow * (1 - Math.exp(-m.age * 0.55)); A.set([m.p.x, m.p.y, m.p.z, size], i * 4); B.set([m.seed, m.age, m.thick * Math.min(1, m.age / 0.28) * (1 - t ** 2.4), 0], i * 4) })
    ;(this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = this.live.length; this.mesh.visible = this.live.length > 0
    this.a.needsUpdate = this.b.needsUpdate = true
  }
}

/** Fire out of the engines, down its own -y: a white core, and a wide coat of flame round it. */
export function plume() {
  const power = { value: 0 }, long = { value: 6 }, group = new THREE.Group()
  const coat = (top: number, bottom: number, core: boolean) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, 1, 40, 24, true).translate(0, -0.5, 0), new THREE.ShaderMaterial({
      ...additive, side: THREE.DoubleSide, uniforms: { ...world, uPower: power, uLong: long },
      vertexShader: /* glsl */ `uniform float uLong, uTime; varying float vY; varying vec3 vN, vE, vPlace; varying vec2 vRound;
        void main() { vY = -position.y; float swell = ${core ? '1.0 - 0.55 * vY' : '1.0 + 0.75 * sin(min(vY * 2.6, 1.57)) - 1.35 * vY * vY'}; vec3 p = vec3(position.x * swell, position.y * uLong ${core ? '* 0.62' : ''}, position.z * swell); vRound = vec2(atan(position.x, position.z) / 6.2832, vY * uLong);
          vec4 w = modelMatrix * vec4(p, 1.0); vPlace = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vE = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `${fogGlsl} uniform float uPower, uLong; varying float vY; varying vec3 vN, vE, vPlace; varying vec2 vRound;
        void main() {
          float soft = pow(abs(dot(normalize(vN), normalize(vE))), ${core ? '1.2' : '1.9'}), flow = texture2D(uNoise, vec2(vRound.x * 2.0, vRound.y * 0.045 - uTime * 1.9)).r * 0.6 + texture2D(uNoise, vec2(vRound.x * 4.0, vRound.y * 0.11 - uTime * 3.1)).g * 0.4;
          float end = pow(max(1.0 - vY, 0.0), ${core ? '1.1' : '1.5'}) * smoothstep(0.0, 0.02, vY), rags = smoothstep(vY * 0.62, vY * 0.62 + 0.28, flow + 0.14);
          ${core ? 'float knots = 0.50 + 0.62 * pow(abs(cos(vRound.y * 1.05)), 4.0); vec3 c = mix(vec3(6.4, 5.0, 3.4), vec3(4.6, 2.2, 0.75), smoothstep(0.1, 0.9, vY)) * knots;' : 'vec3 c = mix(vec3(3.6, 1.75, 0.62), vec3(1.7, 0.42, 0.12), smoothstep(0.05, 0.8, vY)) * (0.12 + 3.2 * flow * flow);'}
          gl_FragColor = vec4(c * soft * end * rags * uPower * (1.0 - fogAt(vPlace).a * 0.7), 1.0);
        }`,
    }))
    m.frustumCulled = false; m.renderOrder = 7; group.add(m)
  }
  coat(1.75, 2.1, false); coat(1.05, 1.0, true)
  return { group, power, long }
}

/** A light so strong that it spreads over the picture. Always turned to the lens. */
export function flare(color: THREE.ColorRepresentation) {
  const power = { value: 0 }, size = { value: 1 }, mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    ...additive, depthTest: true, uniforms: { ...world, uTint: { value: new THREE.Color(color) }, uPower: power, uSize: size },
    vertexShader: 'uniform float uSize; varying vec2 vAt; varying vec3 vPlace; void main() { vAt = position.xy; vec4 w = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); vPlace = w.xyz; vec4 m = viewMatrix * w; m.xyz *= 1.0 - min(2.5 / length(m.xyz), 0.2); m.xy += position.xy * uSize; gl_Position = projectionMatrix * m; }',
    fragmentShader: `${fogGlsl} uniform vec3 uTint; uniform float uPower; varying vec2 vAt; varying vec3 vPlace; void main() { float r = length(vAt); gl_FragColor = vec4(uTint * uPower * (exp(-r * r * 34.0) * 1.5 + exp(-r * 5.0) * 0.32) * smoothstep(1.0, 0.55, r) * (1.0 - fogAt(vPlace).a * 0.5), 1.0); }`,
  }))
  mesh.frustumCulled = false; mesh.renderOrder = 8
  return { mesh, power, size }
}

/** Round windows with somebody's light behind them: warm in the middle, darker where the wall is thick. */
export function windows(count: number, tint: THREE.ColorRepresentation) {
  const level = new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage), g = new THREE.CircleGeometry(1, 24); g.setAttribute('aLevel', level)
  const mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...world, uTint: { value: new THREE.Color(tint) } },
    vertexShader: 'attribute float aLevel; varying float vLevel; varying vec2 vAt; varying vec3 vPlace, vN; void main() { vLevel = aLevel; vAt = position.xy; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vPlace = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0)); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `${fogGlsl} uniform vec3 uTint; varying float vLevel; varying vec2 vAt; varying vec3 vPlace, vN;
      void main() {
        vec3 e = normalize(cameraPosition - vPlace); float r = length(vAt - e.xy * 0.16), rim = pow(1.0 - abs(dot(normalize(vN), e)), 3.0);
        vec3 c = vec3(0.020, 0.021, 0.026) + vec3(0.40, 0.21, 0.13) * rim + vec3(0.30, 0.16, 0.09) * smoothstep(0.35, 0.9, vAt.x * 0.4 + vAt.y) + uTint * vLevel * (smoothstep(1.05, 0.25, r) * 2.0 + 0.5);
        vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a * (1.0 - 0.5 * min(vLevel, 1.0))), 1.0);
      }`,
  }), count)
  mesh.frustumCulled = false
  return { mesh, level: level.array as Float32Array, changed: () => { level.needsUpdate = true } }
}
