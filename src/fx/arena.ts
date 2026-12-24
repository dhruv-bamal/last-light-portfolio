import * as THREE from 'three'
import { rng, TAU } from '../core/math'
import { fogGlsl, world } from '../engine/materials'
import { lathe, type P2, plate, tube } from '../world/geometry'

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const
const hash = /* glsl */ `float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`
const plain = 'varying vec2 vUv; varying vec3 vPlace, vN; void main() { vUv = uv; vec4 p = modelMatrix * vec4(position, 1.0); vPlace = p.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * p; }'

/** The light of the trophy, for everything that is too much to be lit lamp by lamp: where it is, and how strong. */
export const gold = { uGoldAt: { value: new THREE.Vector3() }, uGold: { value: 0 } }

/** Thousands of empty seats, folded up. Lit in their own shader: a little from above, and from the middle by whatever still shines there. */
export class Seats {
  readonly mesh: THREE.InstancedMesh
  constructor(list: { m: THREE.Matrix4; tone: number }[]) {
    const back = new THREE.BoxGeometry(0.47, 0.56, 0.05).rotateX(-0.16).translate(0, 0.62, -0.10), pan = new THREE.BoxGeometry(0.43, 0.40, 0.06).rotateX(-0.30).translate(0, 0.46, 0.03), foot = new THREE.BoxGeometry(0.05, 0.30, 0.24).translate(0, 0.15, -0.04)
    const parts = [back, pan, foot].map((g) => g.toNonIndexed()), n = parts.reduce((t, g) => t + g.getAttribute('position').count, 0), g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), q = new Float32Array(n * 3); let o = 0
    for (const s of parts) { p.set(s.getAttribute('position').array as Float32Array, o * 3); q.set(s.getAttribute('normal').array as Float32Array, o * 3); o += s.getAttribute('position').count }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3))
    g.setAttribute('aTone', new THREE.InstancedBufferAttribute(Float32Array.from(list.map((l) => l.tone)), 1))
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: { ...world, ...gold },
      vertexShader: 'attribute float aTone; varying vec3 vPlace, vN; varying float vTone, vUp, vSide; void main() { vTone = aTone; vUp = position.y; vSide = position.x / 0.235; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vPlace = w.xyz; vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */ `${fogGlsl} varying vec3 vPlace, vN; varying float vTone, vUp, vSide; uniform vec3 uGoldAt; uniform float uGold;
        void main() {
          vec3 n = normalize(vN), l = uGoldAt - vPlace; float d = length(l), k = max(dot(n, l / d), 0.0) * 0.85 + 0.15, old = texture2D(uNoise, vPlace.xz * 0.37 + vPlace.y).r;
          vec3 base = mix(vec3(0.050, 0.055, 0.060), vec3(0.100, 0.034, 0.026), step(0.5, fract(vTone))) * (0.45 + 0.9 * old) * (0.72 + 0.6 * fract(vTone * 7.3)) + vec3(0.060, 0.056, 0.048) * smoothstep(0.35, 0.9, n.y) * old;
          vec3 c = base * (mix(vec3(0.10, 0.12, 0.13), vec3(0.46, 0.60, 0.68), n.y * 0.5 + 0.5) * 0.52 * smoothstep(-0.1, 0.75, vUp) + vec3(1.0, 0.62, 0.25) * uGold * k * 34.0 / (1.0 + d * d * 0.0062));
          // Shaped a little: hollow in the middle, a worn upper edge, and dark where one row stands in the shade of the next.
          c *= (0.42 + 0.58 * smoothstep(0.30, 0.84, vUp)) * (0.80 + 0.36 * vSide * vSide) * (1.0 + 0.55 * smoothstep(0.84, 0.90, vUp));
          vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a), 1.0);
        }`,
    }), list.length)
    list.forEach((l, i) => this.mesh.setMatrixAt(i, l.m))
    this.mesh.computeBoundingSphere()
  }
}

/** A small light in every seat. They were never meant to be seen all at once; when they are, it is almost as if somebody had come. */
export class Crowd {
  readonly points: THREE.Points
  /** How far from the middle the wave has come, and how bright the lights stay behind it. */
  readonly wave = { value: 0 }
  readonly level = { value: 0 }
  readonly size = { value: 800 }
  constructor(at: THREE.Vector3[], middle: THREE.Vector3) {
    const r = rng(66), g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(at.flatMap((p) => [p.x, p.y, p.z]), 3))
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(at.map(() => r()), 1))
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      ...additive, uniforms: { ...world, uWave: this.wave, uLevel: this.level, uSize: this.size, uMiddle: { value: middle } },
      vertexShader: /* glsl */ `attribute float aSeed; uniform float uTime, uWave, uLevel, uSize; uniform vec3 uMiddle; varying float vK;
        void main() {
          float far = distance(position.xz, uMiddle.xz) + (position.y - uMiddle.y) * 0.8, behind = uWave - far, on = step(aSeed, 0.62);
          float glow = smoothstep(0.0, 1.5, behind) * (0.24 + 0.42 * pow(0.5 + 0.5 * sin(uTime * (0.5 + aSeed * 1.7) + aSeed * 90.0), 3.0)) * uLevel;
          vK = on * (glow + 1.6 * smoothstep(0.0, 0.8, behind) * smoothstep(5.0, 0.8, behind));
          vec4 m = viewMatrix * vec4(position + vec3(0.0, 0.05 * sin(uTime * 1.3 + aSeed * 60.0), 0.0), 1.0); gl_Position = projectionMatrix * m; gl_PointSize = vK > 0.004 ? uSize * (0.10 + 0.07 * aSeed) / -m.z : 0.0;
        }`,
      fragmentShader: 'varying float vK; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.70, 0.34) * (exp(-r * r * 9.0) * 1.5 + exp(-r * 3.4) * 0.22) * smoothstep(1.0, 0.6, r) * vK, 1.0); }',
    }))
    this.points.frustumCulled = false; this.points.renderOrder = 4
  }
}

const FACE = '"Barlow Condensed", sans-serif'
const sheet = (w: number, h: number) => { const e = document.createElement('canvas'); e.width = w; e.height = h; const c = e.getContext('2d')!; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'; return [e, c] as const }
/** Words for a band of light, once around and joined to themselves. Returns the picture and how many times wider than high it is. */
export function band(given: readonly string[], high = 96) {
  const words = given.some(Boolean) ? given.filter(Boolean) : [' ']
  const [, probe] = sheet(8, 8), font = `500 ${high * 0.80}px ${FACE}`, gap = high * 1.1; probe.font = font
  const wide = words.reduce((t, w) => t + probe.measureText(w).width + gap * 2, 0), k = Math.min(1, 4096 / wide), [e, c] = sheet(Math.round(wide * k), high)
  c.scale(k, 1); c.font = font; let x = 0
  for (const w of words) { c.fillText(w, x + gap, high * 0.78); x += c.measureText(w).width + gap * 2; c.beginPath(); c.arc(x, high * 0.5, high * 0.09, 0, 7); c.fill(); if (x > wide - 1) { c.beginPath(); c.arc(0, high * 0.5, high * 0.09, 0, 7); c.fill() } }
  const t = new THREE.CanvasTexture(e); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8
  return { map: t, ratio: wide / high }
}

/** A band of small lamps bent around the hall, seen from the inside (or, with `out`, from the outside). Words run along it; dead modules stay dark. */
export function ribbon(radius: number, height: number, from: number, to: number, words: { map: THREE.Texture; ratio: number }, o: { speed?: number; pitch?: number; out?: boolean; dead?: number; tint?: THREE.ColorRepresentation; clear?: boolean } = {}) {
  const power = { value: 0 }, steps = Math.max(8, Math.round((to - from) * radius / 0.8)), side = o.out ? 1 : -1, g = new THREE.BufferGeometry(), p: number[] = [], n: number[] = [], uv: number[] = [], index: number[] = [], long = (to - from) * radius
  for (let i = 0; i <= steps; i++) { const a = from + ((to - from) * i) / steps, x = Math.cos(a), z = Math.sin(a); for (const y of [0, 1]) { p.push(x * radius, (y - 0.5) * height, z * radius); n.push(x * side, 0, z * side); uv.push(((i / steps) * long) / height * side * -1, y) } }
  for (let i = 0; i < steps; i++) { const a = i * 2; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index)
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...world, uMap: { value: words.map }, uRatio: { value: words.ratio }, uPower: power, uSpeed: { value: o.speed ?? 0.4 }, uRows: { value: Math.round(height / (o.pitch ?? 0.055)) }, uDead: { value: o.dead ?? 0.1 }, uTint: { value: new THREE.Color(o.tint ?? 0xffb648) } },
    vertexShader: plain, ...(o.clear ? additive : {}),
    fragmentShader: /* glsl */ `${fogGlsl} ${hash} varying vec2 vUv; varying vec3 vPlace, vN; uniform sampler2D uMap; uniform float uRatio, uPower, uSpeed, uRows, uDead; uniform vec3 uTint;
      void main() {
        if (dot(vN, cameraPosition - vPlace) < 0.0) discard;
        float t = uTime, module = floor(vUv.x / 1.5), bad = h1(vec2(module, 3.0)), on = smoothstep(bad * 0.7, bad * 0.7 + 0.3, uPower);
        vec2 led = (floor(vUv * uRows) + 0.5) / uRows, q = fract(vUv * uRows) - 0.5; float fine = smoothstep(0.75, 0.25, fwidth(vUv.y * uRows)), dot_ = mix(0.62, smoothstep(0.46, 0.22, length(q)) * 1.45, fine);
        float s = texture2D(uMap, vec2(led.x / uRatio + t * uSpeed / uRatio, led.y)).r, edge = smoothstep(0.02, 0.05, vUv.y) * smoothstep(0.02, 0.05, 1.0 - vUv.y);
        // What is left while the hall sleeps: a module here and there that has not been told.
        float idle = step(0.93, h1(vec2(module, 9.0))) * (0.35 + 0.65 * step(0.4, h1(vec2(floor(t * 5.0), module)))) * step(0.5, h1(vec2(floor(led.x * 9.0), floor(led.y * 6.0) + floor(t * 1.5)))) * 0.24;
        float k = (s * 1.0 + 0.030) * on * step(uDead, h1(vec2(module, 21.0))) + idle * (1.0 - uPower);
        vec3 c = uTint * k * dot_ * edge * 3.0 + ${o.clear ? 'vec3(0.0)' : 'vec3(0.006, 0.007, 0.008) * (0.6 + 0.6 * step(0.985, fract(vUv.x / 1.5)))'};
        vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, ${o.clear ? 'vec3(0.0)' : 'm.rgb'}, m.a * (1.0 - 0.55 * clamp(k, 0.0, 1.0))), 1.0);
      }`,
  }))
  return { mesh, power }
}

/** The large screen at the end of the hall. Asleep it is a wall of dead panels; awake it says one thing. */
export function wall(w: number, h: number, big: string, small: string) {
  const k = 2048 / w, [e, c] = sheet(2048, Math.round(h * k)), power = { value: 0 }
  const fit = (text: string, y: number, size: number) => { c.font = `500 ${size}px ${FACE}`; const wide = c.measureText(text).width; if (wide > 1880) c.font = `500 ${(size * 1880) / wide}px ${FACE}`; c.textAlign = 'center'; c.fillText(text, 1024, y) }
  fit(big, e.height * 0.62, e.height * 0.66); fit(small, e.height * 0.90, e.height * 0.21)
  const map = new THREE.CanvasTexture(e); map.anisotropy = 8
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
    uniforms: { ...world, uMap: { value: map }, uPower: power, uSize: { value: new THREE.Vector2(w, h) } }, vertexShader: plain,
    fragmentShader: /* glsl */ `${fogGlsl} ${hash} varying vec2 vUv; varying vec3 vPlace, vN; uniform sampler2D uMap; uniform float uPower; uniform vec2 uSize;
      void main() {
        vec2 p = vUv * uSize, tile = floor(p / 1.35), f = fract(p / 1.35); float t = uTime, a = h1(tile + 2.0), b = h1(tile * 1.7 + 11.0), rim = max(step(vUv.x, 0.06) + step(0.94, vUv.x), step(0.90, vUv.y)), on = smoothstep(a * 0.75, a * 0.75 + 0.12, uPower) * step(0.22 * rim, b);
        vec2 q = p - uSize * vec2(0.5, 0.42); float ang = atan(q.y, q.x), ray = smoothstep(0.1, 0.9, 0.5 + 0.5 * sin(ang * 22.0 + t * 0.22)) * smoothstep(1.02, 0.1, length(q / uSize)); float s = texture2D(uMap, vUv).r;
        vec3 c = (vec3(1.0, 0.66, 0.24) * (0.030 + 0.085 * ray) * (1.0 - s) + vec3(1.0, 0.80, 0.42) * s * 1.75) * on;
        // Asleep: some panels hiss, some hold one colour of the last picture.
        float hiss = step(0.90, b) * step(b, 0.96), hold = step(0.80, a) * step(a, 0.90); c += (vec3(0.10, 0.14, 0.16) * hiss * h1(floor(p * 9.0) + floor(t * 12.0)) + vec3(0.16, 0.088, 0.028) * hold * (0.6 + 0.4 * sin(t * 1.1 + a * 40.0))) * (1.0 - smoothstep(0.1, 0.6, uPower)) * 0.9;
        float line = 0.86 + 0.14 * sin(p.y * 60.0) * smoothstep(1.4, 0.5, fwidth(p.y * 60.0)); float seam = smoothstep(0.0, 0.018, f.x) * smoothstep(0.0, 0.018, f.y);
        c = c * line * mix(0.35, 1.0, seam) + vec3(0.006, 0.007, 0.009) * seam; vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a * (1.0 - 0.65 * on * (0.3 + 0.7 * s))), 1.0);
      }`,
  }))
  return { mesh, power }
}

const join = (list: THREE.BufferGeometry[]) => {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g)), n = parts.reduce((t, g) => t + g.getAttribute('position').count, 0), p = new Float32Array(n * 3), q = new Float32Array(n * 3); let o = 0
  for (const g of parts) { p.set(g.getAttribute('position').array as Float32Array, o * 3); q.set(g.getAttribute('normal').array as Float32Array, o * 3); o += g.getAttribute('position').count }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); return g
}
/** How much larger than the drawing below it stands on the stage. */
export const TALL = 1.4
/** A cup with two handles and a one on it, about 3.2 high, its foot at zero. */
function cup() {
  const outer: P2[] = [[0, 0], [0.86, 0], [0.86, 0.16], [0.78, 0.20], [0.78, 0.40], [0.70, 0.44], [0.46, 0.50], [0.26, 0.62], [0.17, 0.80], [0.15, 0.98], [0.24, 1.06], [0.26, 1.12], [0.24, 1.18], [0.17, 1.24], [0.20, 1.34], [0.42, 1.46], [0.68, 1.66], [0.86, 1.94], [0.96, 2.28], [1.00, 2.66], [1.02, 3.00], [1.09, 3.08], [1.10, 3.16], [1.04, 3.18], [0.96, 3.10]]
  const inner: P2[] = [[0.96, 3.10], [0.93, 2.66], [0.88, 2.30], [0.76, 1.98], [0.50, 1.74], [0, 1.66]], v = (x: number, y: number) => new THREE.Vector3(x, y, 0)
  const handle = [v(0.90, 2.92), v(1.22, 3.04), v(1.56, 2.92), v(1.68, 2.58), v(1.54, 2.20), v(1.22, 1.96), v(0.98, 1.92), v(0.76, 1.84)], curl = [v(1.54, 2.20), v(1.62, 2.02), v(1.52, 1.90), v(1.42, 1.98)]
  const flip = new THREE.Matrix4().makeRotationY(Math.PI), sides = [tube(handle, 0.075, 12, 8), tube(curl, 0.045, 10, 8)], one = plate([[-0.09, 0], [0.09, 0], [0.09, 0.92], [-0.02, 0.92], [-0.25, 0.75], [-0.25, 0.56], [-0.09, 0.67]], 0.10, 0.02)
  one.translate(0.03, 0, 0); const front = one.clone().applyMatrix4(new THREE.Matrix4().makeRotationX(0.13).setPosition(0, 2.02, 0.93)), behind = front.clone().applyMatrix4(flip)
  return join([lathe(outer, 72, { soft: true }), lathe(inner, 72, { soft: true }), ...sides, ...sides.map((g) => g.clone().applyMatrix4(flip)), front, behind]).scale(TALL, TALL, TALL)
}

/** The trophy: gold that is only light. It is put together out of dust, from the foot up, and slices of it slip while the projector is weak. */
export class Trophy {
  readonly group = new THREE.Group()
  /** 0 nothing, about 0.2 a memory of it, 1 all there. */
  readonly power = { value: 0 }
  /** How far up it has been put together, 0..1. */
  readonly built = { value: 0 }
  /** How far the dust has travelled, 0..1. */
  readonly way = { value: 0 }
  readonly dust: THREE.Points
  readonly size = { value: 800 }
  constructor(middle: THREE.Matrix4) {
    const g = cup(), uniforms = { ...world, uPower: this.power, uBuilt: this.built }
    const vertexShader = /* glsl */ `uniform float uTime, uPower; varying vec3 vN, vPlace; varying float vY; ${hash}
      void main() { vec3 p = position; vY = p.y / ${TALL.toFixed(2)}; float row = floor(vY * 11.0), beat = floor(uTime * 8.0), bad = step(0.985 - (1.0 - uPower) * 0.30, h1(vec2(row, beat))); p.x += bad * (h1(vec2(beat, row)) - 0.5) * (0.16 + 0.5 * (1.0 - uPower)); vec4 w = modelMatrix * vec4(p, 1.0); vPlace = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`
    const cut = /* glsl */ `float top = uBuilt * 3.5, there = step(vY, top + 0.10 * (h1(floor(vPlace.xz * 34.0)) - 0.5)); float slice = h1(vec2(floor(vY * 16.0), floor(uTime * 5.0) + 2.0)); if (there * step(slice, uPower * 1.15 + 0.10) < 0.5) discard;`
    const depth = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, vertexShader, side: THREE.DoubleSide, colorWrite: false, fragmentShader: `${hash} uniform float uTime, uPower, uBuilt; varying vec3 vN, vPlace; varying float vY; void main() { ${cut} gl_FragColor = vec4(0.0); }` }))
    const body = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms, vertexShader, side: THREE.DoubleSide, transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth,
      fragmentShader: /* glsl */ `${fogGlsl} ${hash} uniform float uPower, uBuilt; varying vec3 vN, vPlace; varying float vY;
        void main() {
          ${cut}
          vec3 v = normalize(cameraPosition - vPlace), n = normalize(vN); if (dot(n, v) < 0.0) n = -n; vec3 r = reflect(-v, n);
          // A studio that is not there, and that comes along with whoever looks: one large soft lamp, a narrow one opposite, a dark horizon, a warm floor. That is what makes gold look like gold.
          vec3 q = normalize(mat3(viewMatrix) * r); float side = q.x / max(0.25, sqrt(q.x * q.x + q.z * q.z));
          float big = smoothstep(-0.86, -0.70, side) * smoothstep(-0.18, -0.36, side) * smoothstep(-0.45, -0.05, q.y) * smoothstep(0.99, 0.80, q.y), thin = smoothstep(0.58, 0.66, side) * smoothstep(0.84, 0.76, side) * smoothstep(-0.6, -0.2, q.y), above = smoothstep(0.62, 0.95, q.y), dark = exp(-pow((q.y + 0.06) * 5.5, 2.0));
          float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0); vec3 room = mix(vec3(0.50, 0.205, 0.035), vec3(0.62, 0.36, 0.105), smoothstep(-0.7, 0.7, q.y)) * (1.0 - 0.72 * dark) * (0.55 + 0.45 * smoothstep(-0.9, 0.9, q.x * -0.6 + q.y));
          vec3 c = room + vec3(1.0, 0.80, 0.44) * big * 1.15 + vec3(1.0, 0.72, 0.32) * (thin * 0.95 + above * 0.55) + vec3(1.0, 0.62, 0.22) * rim * 0.75;
          float line = 0.91 + 0.09 * sin(vPlace.y * 96.0 - uTime * 5.0), sweep = exp(-abs(fract(uTime * 0.17) * 5.2 - 0.6 - vY) * 7.0) * 0.55, edge = exp(-abs(uBuilt * 3.5 - vY) * 10.0) * step(uBuilt, 0.995) * 3.5;
          c = c * line * (1.0 + sweep) * (0.25 + 1.05 * uPower) + vec3(1.0, 0.72, 0.34) * edge; vec4 m = fogAt(vPlace);
          gl_FragColor = vec4(mix(c, m.rgb, m.a * 0.4), (0.90 + 0.10 * rim) * (0.16 + 0.84 * uPower) + 0.4 * min(edge, 1.0));
        }`,
    }))
    depth.renderOrder = 6; body.renderOrder = 7; this.group.add(depth, body)
    // The dust it is made of: from all over the hall, up and in.
    const r = rng(91), count = 3000, from = new Float32Array(count * 3), to = new Float32Array(count * 3), seed = new Float32Array(count), p = g.getAttribute('position'), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
    for (let i = 0; i < count; i++) {
      const k = Math.floor(r() * (p.count / 3)) * 3; let u = r(), w = r(); if (u + w > 1) { u = 1 - u; w = 1 - w }
      a.fromBufferAttribute(p, k); b.fromBufferAttribute(p, k + 1).sub(a).multiplyScalar(u); c.fromBufferAttribute(p, k + 2).sub(a).multiplyScalar(w); a.add(b).add(c).toArray(to, i * 3)
      const q = r() * TAU, far = 3 + r() ** 0.7 * 17; from.set([Math.cos(q) * far, 0.1 + r() * 0.5, Math.sin(q) * far], i * 3); seed[i] = r()
    }
    const d = new THREE.BufferGeometry(); d.setAttribute('position', new THREE.BufferAttribute(from, 3)); d.setAttribute('aTo', new THREE.BufferAttribute(to, 3)); d.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    this.dust = new THREE.Points(d, new THREE.ShaderMaterial({
      ...additive, uniforms: { uTime: world.uTime, uWay: this.way, uSize: this.size, uLift: { value: 0 } },
      vertexShader: /* glsl */ `attribute vec3 aTo; attribute float aSeed; uniform float uTime, uWay, uSize, uLift; varying float vK;
        void main() {
          float start = aTo.y / ${(3.4 * TALL).toFixed(2)} * 0.42 + aSeed * 0.16, k = clamp((uWay - start) / 0.42, 0.0, 1.0), e = k * k * (3.0 - 2.0 * k), a = (1.0 - e) * (1.0 - e) * 3.4; vec3 to = aTo + vec3(0.0, uLift, 0.0), p = mix(position, to, e);
          float c = cos(a), s = sin(a); p.xz = mat2(c, s, -s, c) * p.xz; p.y += sin(e * 3.14159) * (0.8 + aSeed * 2.2); p += vec3(sin(uTime * 1.4 + aSeed * 70.0), cos(uTime * 1.1 + aSeed * 50.0), sin(uTime * 1.7 + aSeed * 30.0)) * 0.10 * (1.0 - e);
          vK = smoothstep(0.0, 0.10, k) * smoothstep(1.0, 0.90, k) * (0.5 + 0.8 * aSeed); vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = vK > 0.004 ? uSize * (0.030 + 0.045 * aSeed * aSeed) / -m.z : 0.0;
        }`,
      fragmentShader: 'varying float vK; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.64, 0.22) * exp(-r * r * 5.0) * smoothstep(1.0, 0.7, r) * vK * 2.4, 1.0); }',
    }))
    this.dust.applyMatrix4(middle); this.dust.frustumCulled = false; this.dust.renderOrder = 7
  }
  /** How high its foot hangs above the middle of the stage. */
  set lift(v: number) { (this.dust.material as THREE.ShaderMaterial).uniforms.uLift!.value = v }
}

/** Paper gold on the floor since the last evening. It makes way for the robot, and more comes down when there is a reason. */
export class Confetti {
  readonly mesh: THREE.InstancedMesh
  /** 0 none falls, 1 as much as there is. */
  readonly fall = { value: 0 }
  constructor(lying: THREE.Vector3[], falling: THREE.Vector3[], floor: number, height: number) {
    const all = [...lying, ...falling], r = rng(17), g = new THREE.PlaneGeometry(0.085, 0.05), own = new Float32Array(all.length * 4), tint = new Float32Array(all.length * 3), c = new THREE.Color()
    all.forEach((_, i) => { own.set([r(), r(), i < lying.length ? 0 : 1, 0.7 + r() * 0.8], i * 4); c.set(r.pick([0xffc04a, 0xffc04a, 0xe89a2c, 0xfff0d0, 0x5fc8c0])).toArray(tint, i * 3) })
    g.setAttribute('aOwn', new THREE.InstancedBufferAttribute(own, 4)); g.setAttribute('aHue', new THREE.InstancedBufferAttribute(tint, 3))
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { ...world, ...gold, uFall: this.fall, uFloor: { value: floor }, uHeight: { value: height } },
      vertexShader: /* glsl */ `attribute vec4 aOwn; attribute vec3 aHue; uniform float uTime, uFall, uFloor, uHeight; uniform vec4 uRobot; varying vec3 vPlace, vN, vHue;
        mat3 turn(vec3 a) { vec3 s = sin(a), c = cos(a); return mat3(c.z, s.z, 0.0, -s.z, c.z, 0.0, 0.0, 0.0, 1.0) * mat3(1.0, 0.0, 0.0, 0.0, c.x, s.x, 0.0, -s.x, c.x) * mat3(c.y, 0.0, -s.y, 0.0, 1.0, 0.0, s.y, 0.0, c.y); }
        void main() {
          vec3 at = instanceMatrix[3].xyz; float t = uTime, a = aOwn.x * 6.283, up = 0.0; vHue = aHue; vec3 spin = vec3(1.5708 + (aOwn.y - 0.5) * 0.5, a, (aOwn.x - 0.5) * 0.4); float size = 1.0;
          if (aOwn.z > 0.5) {
            float k = fract(t * 0.095 * aOwn.w + aOwn.x), live = step(aOwn.y, uFall); at.y = uFloor + (1.0 - k) * uHeight; at.x += sin(t * 1.1 + aOwn.y * 40.0) * 0.6; at.z += cos(t * 0.9 + aOwn.x * 50.0) * 0.6;
            spin = vec3(t * (2.0 + aOwn.y * 3.0) + a, t * 1.3 + aOwn.y * 9.0, t * (1.5 + aOwn.x * 2.0)); size = live * smoothstep(0.0, 0.03, k) * smoothstep(1.0, 0.985, k) * 1.25;
          } else {
            vec2 off = at.xz - uRobot.xz; float d = length(off), near = exp(-d * d * 1.1) * smoothstep(1.6, 0.0, abs(uRobot.y - at.y)), wind = uRobot.w * exp(-d * 0.9) * smoothstep(5.0, 0.0, uRobot.y - at.y); float w = near + wind;
            at.xz += off / max(d, 0.05) * (near * 0.42 + wind * 0.6); at.y += (near * 0.10 + wind * 0.55) * (0.5 + 0.5 * sin(t * 7.0 + a * 3.0)); spin += vec3(sin(t * 8.0 + a), t * 2.0, cos(t * 9.0 + a)) * w * 1.6;
          }
          mat3 m = turn(spin); vN = m * vec3(0.0, 0.0, 1.0); vPlace = at + m * (position * size * aOwn.w); gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
        }`,
      fragmentShader: /* glsl */ `${fogGlsl} varying vec3 vPlace, vN, vHue; uniform vec3 uGoldAt; uniform float uGold;
        void main() {
          vec3 n = normalize(vN), v = normalize(cameraPosition - vPlace); if (dot(n, v) < 0.0) n = -n; vec3 l = uGoldAt - vPlace; float d = length(l); l /= d;
          float lit = max(dot(n, l), 0.0) * 0.7 + 0.3, glint = pow(max(dot(n, normalize(l + v)), 0.0), 34.0); vec3 c = vHue * (vec3(0.055, 0.065, 0.070) * (0.5 + 0.5 * n.y) + vec3(1.0, 0.74, 0.40) * uGold * (lit * 1.5 + glint * 7.0) / (1.0 + d * d * 0.006));
          vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a), 1.0);
        }`,
    }), all.length)
    all.forEach((p, i) => this.mesh.setMatrixAt(i, new THREE.Matrix4().setPosition(p)))
    this.mesh.frustumCulled = false
  }
}

/** Where a beam meets the floor. */
export const spot = (color: THREE.ColorRepresentation) => {
  const power = { value: 0 }, mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    ...additive, uniforms: { ...world, uPower: power, uTint: { value: new THREE.Color(color) } }, vertexShader: plain, polygonOffset: true, polygonOffsetFactor: -2,
    fragmentShader: `${fogGlsl} varying vec2 vUv; varying vec3 vPlace, vN; uniform float uPower; uniform vec3 uTint; void main() { float r = length(vUv - 0.5) * 2.0, k = smoothstep(1.0, 0.55, r) * (0.75 + 0.25 * r) * (0.6 + 0.8 * texture2D(uNoise, vPlace.xz * 0.3).r); gl_FragColor = vec4(uTint * k * uPower * (1.0 - fogAt(vPlace).a), 1.0); }`,
  }))
  mesh.renderOrder = 3
  return { mesh, power }
}
