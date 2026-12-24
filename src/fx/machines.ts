import * as THREE from 'three'
import { rng, TAU } from '../core/math'
import { fogGlsl, world } from '../engine/materials'

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const
const hashGlsl = 'float hs(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }'

/**
 * Addresses on their way through a glass pipe. Each comes in as a long ribbon full of signs; under the press it becomes a capsule with six.
 * The ones that may not pass fall out through a chute.
 */
export class Letters {
  readonly mesh: THREE.InstancedMesh
  /** How far everything has travelled, and how bright it is. */
  readonly run = { value: 0 }
  readonly power = { value: 0 }
  constructor(readonly count: number, readonly gap: number, private o: { press: number; check: number; radius: number; drop: number; every: number }) {
    const g = new THREE.BoxGeometry(1, 0.20, 0.035, 48, 1, 1).translate(-0.5, 0, 0), own = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) own.set([i * gap, this.refused(i) ? 1 : 0, (i * 0.618) % 1], i * 3)
    g.setAttribute('aOwn', new THREE.InstancedBufferAttribute(own, 3))
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: { ...world, uRun: this.run, uPower: this.power, uSpan: { value: count * gap }, uPress: { value: o.press }, uCheck: { value: o.check }, uChute: { value: new THREE.Vector2(o.radius, o.drop) } },
      vertexShader: /* glsl */ `attribute vec3 aOwn; uniform float uRun, uSpan, uPress, uCheck; uniform vec2 uChute; varying vec2 vAt; varying vec3 vPlace, vOwn; varying float vLong, vGone;
        void main() {
          float head = mod(aOwn.x + uRun, uSpan), small = smoothstep(uPress - 0.35, uPress + 0.35, head) * (1.0 - aOwn.y); vLong = mix(2.7, 0.46, small); vAt = vec2(-position.x * vLong, position.y); vOwn = aOwn;
          float u = head + position.x * vLong, d = u - uCheck; vec3 p = vec3(u, position.y * mix(1.0, 1.55, small), position.z * mix(1.0, 7.0, small)); vGone = 0.0;
          if (aOwn.y > 0.5 && d > 0.0) { // out of the pipe, and down
            float R = uChute.x, q = R * 1.5708, a = min(d / R, 1.5708); vec2 c = vec2(uCheck + sin(a) * R, -(1.0 - cos(a)) * R - max(d - q, 0.0)); p.xy = c + vec2(sin(a), cos(a)) * position.y; vGone = smoothstep(uChute.y * 0.55, uChute.y, -c.y);
          }
          if (u < 0.0) p.y -= 9.0; vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0); vPlace = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; if (head > uSpan - 1.2) gl_Position = vec4(0.0, 0.0, -9.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `${fogGlsl} ${hashGlsl} varying vec2 vAt; varying vec3 vPlace, vOwn; varying float vLong, vGone; uniform float uPower, uRun, uSpan, uCheck;
        void main() {
          float head = mod(vOwn.x + uRun, uSpan), n = vLong < 0.6 ? 6.0 : 36.0, x = vAt.x / vLong * n, id = floor(x), f = fract(x), y = vAt.y / 0.10; float r = hs(vec2(id, vOwn.z * 91.0));
          vec2 cell = vec2(floor(f * 3.0), floor((y * 0.5 + 0.5) * 5.0)); float ink = step(0.42, hs(cell + r * 37.0)) * step(0.10, f) * step(f, 0.90) * step(abs(y), 0.72);
          float refused = vOwn.y * smoothstep(uCheck - 0.6, uCheck, head); vec3 hue = mix(mix(vec3(0.42, 1.55, 1.9), vec3(2.3, 1.25, 0.38), step(n, 7.0)), vec3(2.6, 0.42, 0.20), refused);
          float edge = smoothstep(0.72, 0.95, abs(y)); vec3 c = hue * (0.10 + ink * 1.55 + edge * 0.7) * uPower * (1.0 - vGone);
          vec4 m = fogAt(vPlace); gl_FragColor = vec4(c * (1.0 - m.a * 0.6), 1.0);
        }`,
      ...additive, side: THREE.DoubleSide,
    }), count)
    for (let i = 0; i < count; i++) this.mesh.setMatrixAt(i, new THREE.Matrix4())
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 4
  }
  refused(i: number) { return i % this.o.every === 1 }
  /** Moves everything on and says which letters have just passed a point. */
  update(dt: number, speed: number, passed: (i: number, at: 'check' | 'press' | 'end') => void, end: number) {
    const before = this.run.value, span = this.count * this.gap
    this.run.value = before + dt * speed
    for (let i = 0; i < this.count; i++) { const a = (i * this.gap + before) % span, b = a + dt * speed; for (const [k, x] of [['check', this.o.check], ['press', this.o.press], ['end', end]] as const) if (a < x && b >= x && !(k !== 'check' && this.refused(i))) passed(i, k) }
  }
}

/** Rows of a table, round a drum. Whatever arrives is written as one more row and stays bright for a while. */
export function drum(r: number, h: number, seed: number) {
  const power = { value: 0 }, turn = { value: 0 }, hit = { value: 9 }
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true), new THREE.ShaderMaterial({
    uniforms: { ...world, uPower: power, uTurn: turn, uHit: hit, uSeed: { value: seed }, uSize: { value: new THREE.Vector2(r * TAU, h) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vPlace, vN; void main() { vUv = uv; vN = mat3(modelMatrix) * normal; vec4 p = modelMatrix * vec4(position, 1.0); vPlace = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: /* glsl */ `${fogGlsl} ${hashGlsl} varying vec2 vUv; varying vec3 vPlace, vN; uniform float uPower, uTurn, uHit, uSeed; uniform vec2 uSize;
      void main() {
        vec2 p = vec2(fract(vUv.x + uTurn) * uSize.x, vUv.y * uSize.y); float rows = floor(uSize.y / 0.085), row = floor(p.y / 0.085), fy = fract(p.y / 0.085), col = floor(p.x / 0.62), fx = fract(p.x / 0.62), r = hs(vec2(row + uSeed * 7.0, col));
        float used = step(hs(vec2(row, uSeed)), 0.86), len = 0.25 + 0.6 * r, bar = step(0.05, fx) * step(fx, len) * step(0.28, fy) * step(fy, 0.72) * used, dash = step(0.22, fract(p.x / 0.05));
        float newest = exp(-abs(row - floor(rows * 0.5)) * 2.0) * exp(-uHit * 1.1); vec3 c = vec3(0.010, 0.016, 0.018) + mix(vec3(0.10, 0.62, 0.66), vec3(1.0, 0.56, 0.18), step(0.84, r)) * bar * dash * (0.55 + newest * 6.0) * uPower + vec3(1.6, 0.9, 0.3) * newest * 0.4 * uPower;
        vec3 e = normalize(cameraPosition - vPlace); float f = max(dot(normalize(vN), e), 0.0); c *= 0.25 + 0.75 * f; c += vec3(0.05, 0.10, 0.11) * pow(1.0 - f, 3.0) * (0.3 + uPower);
        vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a * 0.6), 1.0);
      }`,
  }))
  return { mesh, power, turn, hit }
}

/** One arrangement of the grains: where each one goes, and how golden it is there. */
export type Heap = { at: Float32Array; tone: Float32Array }
/** Records as points of light: one for each, and they can be told to sort themselves another way. */
export class Grains {
  readonly points: THREE.Points
  readonly power = { value: 0 }
  private from = { value: 0 }
  private to = { value: 0 }
  private way = { value: 1 }
  private size = { value: 1 }
  constructor(readonly count: number, heaps: readonly [Heap, Heap, Heap, Heap]) {
    const g = new THREE.BufferGeometry(), r = rng(8523), seed = new Float32Array(count * 4), tone = new Float32Array(count * 4)
    g.setAttribute('position', new THREE.BufferAttribute(heaps[0].at, 3))
    for (let i = 1; i < 4; i++) g.setAttribute(`a${i}`, new THREE.BufferAttribute(heaps[i as 1].at, 3))
    for (let i = 0; i < count; i++) { seed.set([r(), r(), r(), r()], i * 4); for (let j = 0; j < 4; j++) tone[i * 4 + j] = heaps[j as 0].tone[i]! }
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4)); g.setAttribute('aTone', new THREE.BufferAttribute(tone, 4))
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      ...additive, uniforms: { ...world, uPower: this.power, uFrom: this.from, uTo: this.to, uWay: this.way, uSize: this.size },
      vertexShader: /* glsl */ `${fogGlsl} attribute vec3 a1, a2, a3; attribute vec4 aSeed, aTone; uniform float uPower, uFrom, uTo, uWay, uSize; varying vec3 vTint;
        vec3 place(float i) { return i < 0.5 ? position : i < 1.5 ? a1 : i < 2.5 ? a2 : a3; }
        float tone(float i) { return i < 0.5 ? aTone.x : i < 1.5 ? aTone.y : i < 2.5 ? aTone.z : aTone.w; }
        void main() {
          float k = clamp(uWay * 1.7 - aSeed.x * 0.7, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k); float air = sin(k * 3.14159), t = uTime; vec3 a = place(uFrom), b = place(uTo), p = mix(a, b, k);
          // On the way they rise, swing round one another, and settle again.
          float turn = aSeed.y * 6.283 + k * 5.0; p += air * vec3(cos(turn) * (0.5 + aSeed.z), 0.7 + 1.4 * aSeed.w, sin(turn) * (0.4 + aSeed.z) * 0.7);
          float still = mix(uFrom < 0.5 ? 0.0 : 1.0, uTo < 0.5 ? 0.0 : 1.0, k); p += vec3(sin(t * 0.9 + aSeed.x * 40.0), cos(t * 0.7 + aSeed.y * 40.0), sin(t * 0.8 + aSeed.z * 40.0)) * mix(0.05, 0.012, still);
          vec4 w = modelMatrix * vec4(p, 1.0), m = viewMatrix * w; gl_Position = projectionMatrix * m; float gold = mix(tone(uFrom), tone(uTo), k), blink = 0.75 + 0.25 * sin(t * (1.0 + aSeed.w * 3.0) + aSeed.z * 60.0);
          vec3 hue = mix(vec3(0.10, 0.52, 0.55), vec3(2.9, 1.45, 0.40), gold); hue = mix(hue, vec3(1.7, 1.2, 0.6), air * 0.6); hue *= mix(0.35, 1.0, max(still, air)) * (0.55 + 0.8 * aSeed.x) * blink;
          vTint = hue * uPower * (1.0 - fogAt(w.xyz).a * 0.6); float px = uSize * (0.030 + 0.026 * aSeed.y) / -m.z; gl_PointSize = max(px, 1.6); vTint *= min(1.0, px * px / 2.56 + 0.25);
        }`,
      fragmentShader: 'varying vec3 vTint; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vTint * smoothstep(1.0, 0.25, r), 1.0); }',
    }))
    this.points.frustumCulled = false
    this.points.renderOrder = 6
  }
  sort(to: number) { this.from.value = this.to.value; this.to.value = to; this.way.value = 0 }
  get sorted() { return this.to.value }
  get done() { return this.way.value }
  update(dt: number, camera: THREE.PerspectiveCamera, height: number, seconds = 2.8) { this.way.value = Math.min(1, this.way.value + dt / seconds); this.size.value = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) }
}
