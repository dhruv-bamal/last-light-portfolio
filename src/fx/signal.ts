import * as THREE from 'three'
import { damp, lerp, rng, TAU, wander } from '../core/math'
import { fogGlsl, world } from '../engine/materials'
import { merge } from '../world/flora'
import { box, cylinder, lathe, type P2, ring } from '../world/geometry'

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const
const PI = Math.PI, HALF = PI / 2
export const AQUA = 0x9fe6ff

/** One evening for everything that needs to know it: where the sun stands, seen from anywhere, and where the clouds lie. */
export const evening = { uSunDir: { value: new THREE.Vector3(0, 0.05, -1) }, uCloudTop: { value: 0 }, /** A round building stands in the clouds: its middle and how wide it is. There are none inside. */ uHall: { value: new THREE.Vector3(0, 0, 0) } }
const eveningGlsl = /* glsl */ `uniform vec3 uSunDir; uniform float uCloudTop; uniform vec3 uHall;
  /** The colour of the air in a direction, without any clouds. */
  vec3 air(vec3 dir) {
    float up = dir.y, d = acos(clamp(dot(dir, uSunDir), -1.0, 1.0)), side = clamp(dot(normalize(dir.xz), normalize(uSunDir.xz)) * 0.5 + 0.5, 0.0, 1.0);
    vec3 low = mix(vec3(0.54, 0.25, 0.27), vec3(1.0, 0.50, 0.17), pow(side, 11.0)), c = mix(low, mix(vec3(0.29, 0.155, 0.27), vec3(0.62, 0.24, 0.17), pow(side, 6.0)), smoothstep(0.01, 0.16, up));
    c = mix(c, vec3(0.105, 0.085, 0.175), smoothstep(0.10, 0.52, up)); c = mix(c, vec3(0.030, 0.034, 0.085), smoothstep(0.45, 0.95, up));
    return c + vec3(1.0, 0.50, 0.17) * (exp(-d * 7.0) * 0.50 + exp(-d * 24.0) * 0.8);
  }`

/** The whole sky, painted by direction around the eye. It is drawn last, only where nothing stands in front of it. */
export function heaven(lens: THREE.Camera) {
  /** How much of it a wet floor may show; inside the arena nothing, because the walls that hide it are not in the reflection. */
  const floor = { value: 0 }, seen = { value: 1 }
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(246, 48, 24), new THREE.ShaderMaterial({
    side: THREE.DoubleSide, depthWrite: true, uniforms: { ...world, ...evening, uSeen: seen },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }',
    fragmentShader: /* glsl */ `uniform float uTime, uSeen; uniform sampler2D uNoise; varying vec3 vDir; ${eveningGlsl}
      float bank(vec2 p) { return texture2D(uNoise, p * 0.045 + uTime * vec2(-0.00055, 0.0001)).r * 0.55 + texture2D(uNoise, p * 0.13 + uTime * vec2(-0.0012, 0.0002)).g * 0.29 + texture2D(uNoise, p * 0.41 - uTime * vec2(0.0022, 0.0)).b * 0.16; }
      void main() {
        vec3 dir = normalize(vDir); float up = dir.y, d = acos(clamp(dot(dir, uSunDir), -1.0, 1.0)); vec3 c = air(dir);
        // High clouds, seen from below: they run towards the horizon and are lit along their undersides.
        vec2 p = dir.xz / (max(up, 0.0) + 0.09), q = p * vec2(1.0, 1.35), to = normalize(uSunDir.xz) * 0.35; float here = bank(q), k = smoothstep(0.475, 0.60, here) * smoothstep(0.005, 0.07, up), relief = clamp((here - bank(q + to)) * 5.0 + 0.45, 0.0, 1.0);
        vec3 lit = mix(vec3(0.62, 0.25, 0.24), vec3(1.25, 0.55, 0.22), exp(-d * 1.5)), shade = mix(vec3(0.085, 0.060, 0.115), vec3(0.34, 0.135, 0.125), exp(-d * 1.8)); c = mix(c, mix(shade, lit, relief * (1.0 - 0.45 * smoothstep(0.58, 0.72, here))), k * 0.86);
        // Long thin veils close to the sun.
        float az = atan(dir.x, -dir.z), veil = texture2D(uNoise, vec2(az * 0.42 - uTime * 0.0011, up * 6.5)).r * 0.6 + texture2D(uNoise, vec2(az * 1.5 - uTime * 0.0019, up * 17.0)).g * 0.4, v = smoothstep(0.50, 0.66, veil) * smoothstep(0.0, 0.03, up) * smoothstep(0.30, 0.08, up); c = mix(c, vec3(0.36, 0.135, 0.12) + vec3(1.15, 0.50, 0.17) * exp(-d * 6.0), v * 0.66);
        c += vec3(1.0, 0.62, 0.26) * smoothstep(0.0285, 0.0268, d) * 6.0 * (1.0 - 0.55 * v) * smoothstep(-0.02, 0.01, up);
        vec2 g = dir.xz / (1.2 + up) * 190.0, cell = floor(g); float star = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5); c += vec3(0.75, 0.82, 1.0) * step(0.982, star) * smoothstep(0.42, 0.05, length(fract(g) - 0.5)) * smoothstep(0.30, 0.62, up) * (1.0 - k) * (0.30 + 0.20 * sin(uTime * (1.0 + star * 2.0) + star * 90.0));
        gl_FragColor = vec4(c * uSeen, 1.0);
      }`,
  }))
  mesh.frustumCulled = false; mesh.renderOrder = 5
  mesh.onBeforeRender = (_r, _s, camera) => { seen.value = camera === lens ? 1 : floor.value; (mesh.material as THREE.ShaderMaterial).uniformsNeedUpdate = true }
  return { mesh, floor }
}

/** A sea of clouds far below. Each ray looks for the first billow it meets, so near ones hide what is behind them. */
export function cloudSea() {
  const g = new THREE.CircleGeometry(243, 64).rotateX(-HALF), mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...world, ...evening }, vertexShader: 'varying vec3 vPlace; uniform float uCloudTop; void main() { vPlace = vec3(position.x + cameraPosition.x, uCloudTop, position.z + cameraPosition.z); gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0); }',
    fragmentShader: /* glsl */ `uniform float uTime; uniform sampler2D uNoise; varying vec3 vPlace; ${eveningGlsl}
      const float DEEP = 7.0;
      /** Heaped clouds: round on top, with sharp creases between them, and gaps where the deep shows. */
      float puff(float n) { return min(abs(n - 0.5) * 3.4, 1.0); }
      float billow(vec2 p, float lod) {
        vec2 q = p + (textureLod(uNoise, p * 0.012, lod).rg - 0.5) * 9.0; float cover = smoothstep(0.30, 0.62, textureLod(uNoise, q * 0.0062 + uTime * vec2(-0.0008, 0.0002), lod).r), a = puff(textureLod(uNoise, q * 0.0155 + uTime * vec2(-0.0014, 0.0003), lod).g), b = puff(textureLod(uNoise, q * 0.043 + uTime * vec2(-0.0026, 0.0007), lod).r), c = puff(textureLod(uNoise, q * 0.12 + uTime * vec2(-0.0046, 0.0012), lod).b);
        return clamp(cover * 0.46 + a * 0.34 + b * 0.17 + c * 0.07, 0.0, 1.0);
      }
      void main() {
        if (distance(vPlace.xz, uHall.xy) < uHall.z) discard;
        vec3 ray = vPlace - cameraPosition; float far = length(ray); vec3 dir = ray / far, p = vPlace; float lod = clamp(log2(far / 60.0), 0.0, 4.0), depth = min(DEEP / max(-dir.y, 0.05), 30.0), h = 1.0, before = 0.0, gap = 0.0, each = depth / 14.0;
        // A different start for every point: steps would be seen as lines.
        p += dir * each * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        // The first sample below the surface; between it and the one before, the surface is met where a straight line would meet it.
        for (int i = 0; i < 14; i++) { h = billow(p.xz, lod); gap = uCloudTop - p.y - DEEP * (1.0 - h); if (gap > 0.0) break; before = gap; p += dir * each; }
        p -= dir * each * clamp(gap / max(gap - before, 0.001), 0.0, 1.0); h = billow(p.xz, lod);
        vec2 to = normalize(uSunDir.xz); float e = 1.2 + far * 0.02, ahead = billow(p.xz + to * e, lod), across = billow(p.xz + vec2(-to.y, to.x) * e, lod), shadow = max(0.0, max(billow(p.xz + to * 5.0, lod), billow(p.xz + to * 11.0, lod)) - h);
        float face = clamp(0.46 + (h - ahead) * DEEP / e * 0.34 + (h - across) * DEEP / e * 0.06, 0.0, 1.0), sun = pow(max(dot(normalize(vec3(dir.x, 0.0, dir.z)), vec3(to.x, 0.0, to.y)), 0.0), 5.0);
        vec3 deep = mix(vec3(0.115, 0.070, 0.125), vec3(0.30, 0.125, 0.115), sun), lit = mix(vec3(0.60, 0.27, 0.24), vec3(1.30, 0.58, 0.24), sun);
        vec3 c = mix(deep, lit, face * (1.0 - 0.75 * smoothstep(0.0, 0.45, shadow)) * (0.35 + 0.65 * h)); c += vec3(1.0, 0.46, 0.16) * sun * pow(h, 3.0) * 0.30; c *= 0.55 + 0.45 * smoothstep(0.0, 0.55, h);
        c = mix(c, air(normalize(vec3(dir.x, 0.012, dir.z))), smoothstep(70.0, 236.0, far) * 0.93); gl_FragColor = vec4(c, 1.0);
      }`,
  }))
  mesh.frustumCulled = false; mesh.renderOrder = 4
  return mesh
}

/** Rock that rises out of the clouds, far enough away to need no texture: lit by the evening, and dissolving where the clouds begin. */
export const rock = () => new THREE.ShaderMaterial({
  uniforms: { ...world, ...evening }, vertexShader: 'varying vec3 vPlace, vN; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vPlace = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: /* glsl */ `${fogGlsl} uniform vec3 uSun, uSunLight; varying vec3 vPlace, vN; ${eveningGlsl}
    void main() {
      vec3 n = normalize(vN), dir = normalize(vPlace - cameraPosition); float strata = texture2D(uNoise, vec2((vPlace.x + vPlace.z) * 0.012, vPlace.y * 0.11)).r, grain = texture2D(uNoise, vPlace.xz * 0.05 + vPlace.y * 0.07).g;
      vec3 c = mix(vec3(0.050, 0.036, 0.034), vec3(0.105, 0.080, 0.050), smoothstep(0.55, 0.85, n.y)) * (0.55 + 0.9 * strata * grain * 2.0);
      c *= vec3(1.15, 0.85, 1.05) * (0.8 + 0.6 * n.y) + vec3(9.0, 4.2, 1.7) * pow(max(dot(n, normalize(vec3(uSunDir.x, 0.22, uSunDir.z))), 0.0), 1.2);
      vec4 m = fogAt(vPlace); float beside = acos(clamp(dot(dir, uSunDir), -1.0, 1.0)); c = mix(c, air(normalize(vec3(dir.x, max(dir.y, 0.01), dir.z))) * mix(vec3(0.50, 0.44, 0.62), vec3(0.98, 0.94, 0.90), exp(-beside * 3.2)), min(m.a * 1.05, 0.96));
      float rag = (texture2D(uNoise, vPlace.xz * 0.02 - uTime * 0.0016).r - 0.5) * 13.0 + (texture2D(uNoise, vPlace.xz * 0.07 - uTime * 0.003).g - 0.5) * 5.0, sink = smoothstep(uCloudTop + 4.5, uCloudTop - 1.0, vPlace.y + rag); float sun = pow(max(dot(normalize(vec3(dir.x, 0.0, dir.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0), 5.0);
      gl_FragColor = vec4(mix(c, mix(vec3(0.33, 0.155, 0.165), vec3(0.95, 0.42, 0.20), sun), sink), 1.0);
    }`,
})
/** A piece of ridge: long, broken, flat enough on top to build on. */
export function isle(seed: number, long: number, wide: number, high: number) {
  const p: number[] = [], around = 40, levels = [1, 0.985, 0.90, 0.72, 0.5, 0.25, 0], grid = levels.map((v, j) => Array.from({ length: around }, (_, i) => {
    const a = (i / around) * TAU, own = 1 + 0.16 * wander(i * 0.9, seed) + 0.10 * wander(i * 2.3, seed + 7), out = j === 0 ? 0 : (0.52 + 0.48 * (1 - v) ** 0.62) * own * (1 + (j > 1 ? 0.10 * wander(i * 1.7 + j * 3.1, seed + 3) : 0))
    return new THREE.Vector3(Math.cos(a) * long * out, v * high + (j === 1 ? 0.05 * high * wander(i * 0.8, seed + 2) : 0), Math.sin(a) * wide * out)
  }))
  for (let j = 1; j < levels.length; j++) for (let i = 0; i < around; i++) { const k = (i + 1) % around, a = grid[j - 1]![i]!, b = grid[j - 1]![k]!, c = grid[j]![k]!, d = grid[j]![i]!; for (const v of [a, b, c, a, c, d]) p.push(v.x, v.y, v.z) }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals()
  return g
}

// ── Dishes ──
const tinted = (g: THREE.BufferGeometry, tint: number) => { const c = new THREE.Color(tint), n = g.getAttribute('position').count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g }
const placed = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z))
/** A straight member between two points. */
export function strut(a: THREE.Vector3, b: THREE.Vector3, r: number, sides = 6) {
  const long = a.distanceTo(b), g = cylinder(r, long, sides, 0)
  return g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).divideScalar(long)), new THREE.Vector3(1, 1, 1)))
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** Depth of the bowl at a distance from its middle, for a dish one metre in radius. */
const curve = (r: number) => 0.11 + (r * r) / 3.1
const PALE = 0xd9d0c0, STEEL = 0x8b8a88, RUST = 0x8a5638
/** The bowl, its ribs and what hangs in its focus. It opens towards +y and turns around the origin. `gone` leaves out panels, as many years did. */
function bowlOf(fine: boolean, gone: number, seed: number) {
  const r = rng(seed), list: THREE.BufferGeometry[] = [], n = fine ? 24 : 12, rings = fine ? [0.07, 0.26, 0.47, 0.70, 0.985] : [0.07, 0.5, 0.985], gap = fine ? 0.006 : 0
  for (let j = 1; j < rings.length; j++) for (let i = 0; i < n; i++) {
    if (r.chance(gone * (j / rings.length) ** 1.5)) continue
    const a0 = (i / n) * TAU + gap, a1 = ((i + 1) / n) * TAU - gap, lo = rings[j - 1]! + gap, hi = rings[j]! - gap, steps = fine ? 2 : 2, profile: P2[] = Array.from({ length: steps + 1 }, (_, k) => { const q = lerp(lo, hi, k / steps); return [q, curve(q)] })
    const tint = new THREE.Color(PALE).multiplyScalar(r.range(0.82, 1.04)).lerp(new THREE.Color(RUST), r.chance(0.10) ? 0.35 : 0).getHex()
    list.push(tinted(lathe([...profile].reverse(), fine ? 2 : 2, { from: a0, to: a1, soft: true }), tint), tinted(lathe(profile.map(([x, y]) => [x, y - 0.012]), 2, { from: a0, to: a1, soft: true }), 0x9b958c))
    // The edge of each sheet, all around: seen from the side a dish is thin, but it is not nothing.
    if (fine) list.push(tinted(lathe([[hi, curve(hi) - 0.012], [hi, curve(hi)]], 2, { from: a0, to: a1 }), 0x8d877e), tinted(lathe([[lo, curve(lo)], [lo, curve(lo) - 0.012]], 2, { from: a0, to: a1 }), 0x8d877e))
  }
  // Ribs and rings behind it, and the hub that carries them.
  const ribs = fine ? 16 : 8
  for (let i = 0; i < ribs; i++) { const a = (i / ribs) * TAU, at = (q: number, y: number) => V(Math.cos(a) * q, y, Math.sin(a) * q); list.push(tinted(strut(at(0.12, -0.02), at(0.93, curve(0.93) - 0.03), fine ? 0.010 : 0.014, 5), STEEL)); if (fine) list.push(tinted(strut(at(0.12, 0.06), at(0.66, curve(0.66) - 0.03), 0.007, 4), STEEL), tinted(strut(at(0.40, 0.095), at(0.52, curve(0.52) - 0.02), 0.006, 4), STEEL)) }
  for (const q of fine ? [0.45, 0.72, 0.975] : [0.975]) list.push(tinted(placed(ring(q, 0.014, 0.022, fine ? 48 : 20, 0.003), 0, curve(q) - 0.028, 0), STEEL))
  list.push(tinted(placed(cylinder(0.15, 0.22, fine ? 20 : 10, 0.02, 0.19), 0, 0.02, 0), 0xa49d92), tinted(placed(box(0.16, 0.26, 0.42, 0.012), 0, -0.12, 0), 0x77736e))
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.785; list.push(tinted(strut(V(Math.cos(a) * 0.62, curve(0.62), Math.sin(a) * 0.62), V(Math.cos(a) * 0.055, 0.86, Math.sin(a) * 0.055), fine ? 0.009 : 0.013, 5), 0xc9c2b6)) }
  list.push(tinted(placed(cylinder(0.085, 0.09, fine ? 18 : 8, 0.01, 0.06), 0, 0.88, 0), 0xb9b2a6), tinted(placed(cylinder(0.035, 0.10, 12, 0.004), 0, 0.80, 0), 0x6a6662), tinted(placed(cylinder(0.055, 0.20, 12, 0.006, 0.035), 0, 0.20, 0), 0x9a948a))
  return merge(list)
}
/** The fork that turns, its motors, and a balcony around it. The bowl's axle is its origin. */
function yokeOf(fine: boolean) {
  const list = [tinted(placed(cylinder(0.27, 0.07, fine ? 28 : 12, 0.01), 0, -0.36, 0), 0x8f8a82), tinted(placed(box(0.40, 0.15, 0.34, 0.015), 0, -0.26, -0.02), 0x9f988c)]
  for (const x of [-1, 1]) list.push(tinted(placed(box(0.060, 0.40, 0.20, 0.010), x * 0.215, -0.14, 0), 0xaaa396), tinted(placed(cylinder(0.075, 0.075, 16, 0.008), x * 0.235, 0, 0, 0, 0, HALF), 0x6f6b66))
  if (fine) { list.push(tinted(placed(box(0.15, 0.13, 0.13, 0.01), 0, -0.13, -0.24), 0x7f7a72)); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, b = ((i + 1) / 14) * TAU, at = (q: number, y: number) => V(Math.cos(q) * 0.34, y, Math.sin(q) * 0.34); list.push(tinted(strut(at(a, -0.38), at(a, -0.27), 0.004, 4), STEEL), tinted(strut(at(a, -0.27), at(b, -0.27), 0.004, 4), STEEL)) } list.push(tinted(placed(ring(0.30, 0.10, 0.012, 28, 0.002), 0, -0.385, 0), 0x77736e)) }
  return merge(list)
}
const footOf = (fine: boolean) => merge([tinted(lathe([[0.36, 0], [0.36, 0.035], [0.27, 0.06], [0.205, 0.12], [0.165, 0.80], [0.185, 0.90], [0.25, 0.945], [0.25, 1]], fine ? 24 : 10), 0xb0a89a)])

export interface DishAt { /** Foot of the pedestal in the world. */ p: THREE.Vector3; radius: number; high: number; az: number; el: number; /** How quickly it turns, 1 for the small ones. */ quick?: number }
/**
 * Many dishes of one kind. `az` is the direction they look, as an angle around the world's y axis, and `el` how high above
 * the horizon. They follow what is asked of them at their own pace: heavy things start late and stop late.
 */
export class Dishes {
  readonly group = new THREE.Group()
  readonly want: { az: number; el: number }[]
  readonly now: { az: number; el: number; va: number; ve: number }[]
  private yokes: THREE.InstancedMesh
  private bowls: THREE.InstancedMesh
  private settled = false
  constructor(readonly list: DishAt[], material: THREE.Material, o: { fine: boolean; gone?: number; seed?: number; shadow?: boolean }) {
    const n = list.length, feet = new THREE.InstancedMesh(footOf(o.fine), material, n), m = new THREE.Matrix4(), white = new THREE.Color(1, 1, 1)
    this.yokes = new THREE.InstancedMesh(yokeOf(o.fine), material, n); this.bowls = new THREE.InstancedMesh(bowlOf(o.fine, o.gone ?? 0.1, o.seed ?? 5), material, n)
    list.forEach((d, i) => { const foot = d.high - 0.36 * d.radius; feet.setMatrixAt(i, m.makeScale(d.radius, foot, d.radius).setPosition(d.p)); for (const k of [feet, this.yokes, this.bowls]) k.setColorAt(i, white) })
    for (const k of [feet, this.yokes, this.bowls]) { k.castShadow = o.shadow ?? false; k.receiveShadow = o.shadow ?? false; k.frustumCulled = false; this.group.add(k) }
    this.want = list.map(({ az, el }) => ({ az, el })); this.now = list.map(({ az, el }) => ({ az, el, va: 0, ve: 0 }))
    this.update(0)
  }
  /** Where the focus of a dish is right now, and where it looks. */
  focus(i: number, out = new THREE.Vector3()) { const d = this.list[i]!, w = this.way(i); return out.copy(d.p).setY(d.p.y + d.high).addScaledVector(w, d.radius * 0.8) }
  way(i: number) { const { az, el } = this.now[i]!; return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)) }
  /** How fast it is turning, for its motors to be heard. */
  speed(i: number) { const k = this.now[i]!; return Math.abs(k.va) + Math.abs(k.ve) }
  update(dt: number) {
    let moving = false
    this.now.forEach((k, i) => {
      const w = this.want[i]!, top = 0.42 * (this.list[i]!.quick ?? 1), go = (from: number, to: number, v: number) => damp(v, Math.max(-top, Math.min(top, (to - from) * 1.1)), 1.8, dt)
      k.va = go(k.az, w.az, k.va); k.ve = go(k.el, w.el, k.ve); k.az += k.va * dt; k.el += k.ve * dt; if (Math.abs(k.va) + Math.abs(k.ve) > 0.0004) moving = true
    })
    if (!moving && this.settled) return
    this.settled = !moving && dt > 0
    const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), m = new THREE.Matrix4(), at = new THREE.Vector3(), size = new THREE.Vector3()
    this.list.forEach((d, i) => { const k = this.now[i]!; at.copy(d.p).setY(d.p.y + d.high); size.setScalar(d.radius); this.yokes.setMatrixAt(i, m.compose(at, q.setFromEuler(e.set(0, k.az, 0)), size)); this.bowls.setMatrixAt(i, m.compose(at, q.setFromEuler(e.set(HALF - k.el, k.az, 0)), size)) })
    this.yokes.instanceMatrix.needsUpdate = this.bowls.instanceMatrix.needsUpdate = true
  }
}

// ── What travels through the air ──
export interface Hop { a: THREE.Vector3; b: THREE.Vector3; /** Seconds after which it is found. */ at: number }
/** Straight links between two antennas: a thin thread of light, and packets that run along it. */
export class Links {
  readonly mesh: THREE.Mesh
  /** Seconds since the first one was found; below zero there is nothing. */
  readonly since = { value: -1 }
  constructor(list: Hop[], tint: THREE.ColorRepresentation = AQUA) {
    const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 4)
    list.forEach((l, i) => { a.set([l.a.x, l.a.y, l.a.z, l.at], i * 4); b.set([l.b.x, l.b.y, l.b.z, i * 0.37], i * 4) })
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = list.length
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...additive, side: THREE.DoubleSide, uniforms: { ...world, uSince: this.since, uTint: { value: new THREE.Color(tint) } },
      vertexShader: /* glsl */ `attribute vec4 aA, aB; uniform vec2 uResolution; varying vec4 vRun; varying vec3 vPlace;
        void main() { vec3 p = mix(aA.xyz, aB.xyz, position.x), way = normalize(aB.xyz - aA.xyz), eye = p - cameraPosition, side = normalize(cross(way, normalize(eye))); float w = 0.030 + length(eye) * 0.0021; vPlace = p + side * position.y * w; vRun = vec4(position.x * distance(aA.xyz, aB.xyz), position.y, aA.w, aB.w); gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0); }`,
      fragmentShader: /* glsl */ `${fogGlsl} varying vec4 vRun; varying vec3 vPlace; uniform float uSince; uniform vec3 uTint;
        void main() {
          float age = uSince - vRun.z; if (age < 0.0) discard; float front = age * 90.0, on = smoothstep(front, front - 6.0, vRun.x), core = exp(-vRun.y * vRun.y * 9.0), k = fract(vRun.x / 26.0 - uTime * 0.85 + vRun.w), packet = exp(-(1.0 - k) * 9.0) * smoothstep(1.0, 0.985, k) + exp(-abs(front - vRun.x) * 0.35) * smoothstep(3.0, 0.5, age);
          gl_FragColor = vec4(uTint * core * on * (0.16 + 1.5 * packet) * (1.0 - 0.75 * fogAt(vPlace).a), 1.0);
        }`,
    }))
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6
  }
}
/** Rings that leave a dish along the way it looks, growing as they go. */
export class Waves {
  readonly mesh: THREE.Mesh
  readonly power = { value: 0 }
  private from = { value: new THREE.Vector3() }
  private way = { value: new THREE.Vector3(0, 1, 0) }
  constructor(count: number, o: { start: number; grow: number; far: number; pace?: number; tint?: THREE.ColorRepresentation }) {
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.RingGeometry(0.90, 1, 72, 1) as unknown as THREE.InstancedBufferGeometry); g.instanceCount = count; g.setAttribute('aId', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => i / count), 1))
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...additive, side: THREE.DoubleSide, uniforms: { ...world, uPower: this.power, uFrom: this.from, uWay: this.way, uShape: { value: new THREE.Vector4(o.start, o.grow, o.far, o.pace ?? 0.22) }, uTint: { value: new THREE.Color(o.tint ?? AQUA) } },
      vertexShader: /* glsl */ `attribute float aId; uniform float uTime; uniform vec3 uFrom, uWay; uniform vec4 uShape; varying float vAge; varying vec3 vPlace;
        void main() { vAge = fract(uTime * uShape.w + aId); vec3 z = normalize(uWay), x = normalize(cross(vec3(0.0, 1.0, 0.02), z)), y = cross(z, x); float r = uShape.x + uShape.y * vAge; vPlace = uFrom + z * uShape.z * vAge + (x * position.x + y * position.y) * r; gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0); }`,
      fragmentShader: `${fogGlsl} varying float vAge; varying vec3 vPlace; uniform float uPower; uniform vec3 uTint; void main() { gl_FragColor = vec4(uTint * uPower * 0.55 * smoothstep(0.0, 0.10, vAge) * pow(1.0 - vAge, 1.7) * (1.0 - fogAt(vPlace).a * 0.7), 1.0); }`,
    }))
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6
  }
  aim(from: THREE.Vector3, way: THREE.Vector3) { this.from.value.copy(from); this.way.value.copy(way) }
  update() { this.mesh.visible = this.power.value > 0.01 }
}

// ── Screens ──
const plane = 'varying vec2 vUv; varying vec3 vPlace, vN; void main() { vUv = uv; vN = mat3(modelMatrix) * normal; vec4 p = modelMatrix * vec4(position, 1.0); vPlace = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }'
/** An old oscilloscope as large as a wall. Noise, until somebody finds what is in it: `solved` goes from 0 to 1. */
export function scope(w: number, h: number) {
  const power = { value: 0 }, solved = { value: 0 }, mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
    uniforms: { ...world, uPower: power, uSolved: solved, uSize: { value: new THREE.Vector2(w, h) }, uTint: { value: new THREE.Color(0x8ff0d8) } }, vertexShader: plane,
    fragmentShader: /* glsl */ `${fogGlsl} varying vec2 vUv; varying vec3 vPlace, vN; uniform float uPower, uSolved; uniform vec2 uSize; uniform vec3 uTint;
      float clean(float x) { return 0.30 * sin(x * 5.2 - uTime * 2.2) + 0.13 * sin(x * 10.4 - uTime * 4.4 + 0.6) + 0.05 * sin(x * 20.8 - uTime * 8.8); }
      float raw(float x, float k) { return (textureLod(uNoise, vec2(x * 0.21 + k * 0.31 + floor(uTime * 13.0) * 0.137, k * 0.37), 0.0).r - 0.5) * 2.3 + (textureLod(uNoise, vec2(x * 1.7 + floor(uTime * 13.0) * 0.21, k + 0.4), 0.0).g - 0.5) * 1.1; }
      void main() {
        vec2 at = vUv * uSize; float x = at.x, y = (vUv.y - 0.5) * 2.0, sweep = fract(uTime * 0.33) * (1.2) - 0.1, local = clamp(uSolved * 1.5 - vUv.x * 0.5, 0.0, 1.0), px = 0.012, c = 0.0;
        for (int i = 0; i < 4; i++) { float k = float(i), e = 0.004; float f0 = mix(raw(x, k), clean(x) * 1.45, smoothstep(0.0, 1.0, local)), f1 = mix(raw(x + e, k), clean(x + e) * 1.45, smoothstep(0.0, 1.0, local)), slope = (f1 - f0) / e * uSize.y * 0.5, dist = abs(y - f0) * uSize.y * 0.5 / sqrt(1.0 + slope * slope); c += (exp(-dist * dist / (px * px)) + 0.22 * exp(-dist / 0.07)) * (i == 0 ? 1.0 : 0.42 * (1.0 - local)); }
        vec2 g = abs(fract(at / 0.42 + 0.5) - 0.5) * 0.42; float lines = smoothstep(0.010, 0.002, min(g.x, g.y)) * 0.10 + smoothstep(0.012, 0.004, abs(at.y - uSize.y * 0.5)) * 0.10;
        vec2 q = abs(vUv - 0.5) * 2.0; float glass = 1.0 - 0.75 * pow(max(q.x, q.y), 8.0), trail = 0.65 + 0.7 * exp(-mod(sweep - vUv.x + 1.2, 1.2) * 3.0);
        vec3 col = uTint * (c * 1.6 * trail + lines + 0.020) * glass * uPower; col += vec3(0.006, 0.010, 0.010); vec3 e = normalize(cameraPosition - vPlace); col += (uFogColor * 1.1 + 0.004) * pow(1.0 - abs(dot(normalize(vN), e)), 3.0);
        vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(col, m.rgb, m.a * 0.6), 1.0);
      }`,
  }))
  return { mesh, power, solved }
}
/** The faces of racks: units, vents, and hundreds of small lamps that mean something to somebody. */
export class Racks {
  readonly mesh: THREE.InstancedMesh
  readonly level: Float32Array
  private attribute: THREE.InstancedBufferAttribute
  constructor(list: { m: THREE.Matrix4; w: number; h: number }[]) {
    const g = new THREE.PlaneGeometry(1, 1), n = list.length; this.level = new Float32Array(n)
    g.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l, i) => [l.w, l.h, i * 7.3])), 3)); g.setAttribute('aLevel', this.attribute = new THREE.InstancedBufferAttribute(this.level, 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute)
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: { ...world }, vertexShader: 'attribute vec3 aSize; attribute float aLevel; varying vec2 vAt; varying vec3 vPlace, vSize; varying float vLevel; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position.xy * aSize.xy, 0.0, 1.0); vPlace = w.xyz; vAt = (position.xy + 0.5) * aSize.xy; vSize = aSize; vLevel = aLevel; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */ `${fogGlsl} varying vec2 vAt; varying vec3 vPlace, vSize; varying float vLevel; float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        void main() {
          float U = 0.0889, unit = floor(vAt.y / U), kind = h1(vec2(unit, vSize.z)); vec2 in_ = vec2(vAt.x, mod(vAt.y, U)); float seam = smoothstep(0.004, 0.0015, min(in_.y, U - in_.y)), side = step(0.035, vAt.x) * step(vAt.x, vSize.x - 0.035);
          vec3 c = mix(vec3(0.020, 0.021, 0.022), vec3(0.036, 0.036, 0.035), kind) * (1.0 - 0.8 * seam); float vent = step(kind, 0.42) * step(0.5, fract(vAt.x / 0.018)) * step(0.02, in_.y) * step(in_.y, 0.07) * step(vAt.x, vSize.x * 0.72); c *= 1.0 - 0.7 * vent * side; c *= mix(0.4, 1.0, side) * (uFogColor * 2.0 + 0.6);
          // Two rows of lamps on the units that switch, one lonely lamp on the others.
          vec2 grid = vec2(0.030, 0.032), cell = floor(in_ / grid), q = in_ - (cell + 0.5) * grid; float port = step(0.55, kind) * step(0.10, vAt.x) * step(vAt.x, vSize.x - 0.12), lone = step(kind, 0.55) * step(abs(vAt.x - vSize.x + 0.075), 0.015); float id = h1(vec2(cell.x + unit * 31.0, cell.y + vSize.z)), beat = step(0.45, h1(vec2(floor(uTime * (3.0 + 7.0 * id)) + id * 90.0, id * 50.0)));
          float lamp = exp(-dot(q, q) * 42000.0) + 0.10 * exp(-dot(q, q) * 4200.0); float asleep = step(0.965, id) * (0.4 + 0.6 * step(0.5, fract(uTime * 0.35 + id * 7.0))) * 0.5, live = vLevel * mix(0.25, 1.0, beat);
          vec3 hue = id < 0.62 ? vec3(0.35, 1.0, 0.80) : id < 0.90 ? vec3(0.45, 0.85, 1.0) : vec3(1.0, 0.55, 0.16); c += hue * lamp * side * (port * max(live * step(0.25, id), asleep) * 3.4 + lone * max(vLevel, asleep) * 3.0);
          vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a), 1.0);
        }`,
    }), n)
    list.forEach((l, i) => this.mesh.setMatrixAt(i, l.m)); this.mesh.computeBoundingSphere()
  }
  update() { this.attribute.needsUpdate = true }
}

/**
 * Strong wind that can be seen: dust drawn out into streaks, seeds, and torn leaves that turn as they go. It comes in waves,
 * and all of it runs against whoever drives to the right.
 */
export class Gusts {
  readonly mesh: THREE.Mesh
  readonly amount = { value: 0 }
  private centre = { value: new THREE.Vector3() }
  private way = { value: new THREE.Vector3(-1, 0, 0) }
  constructor(count: number) {
    const r = rng(71), g = new THREE.InstancedBufferGeometry(), seed = Float32Array.from({ length: count * 4 }, () => r())
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = count
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...world, uAmount: this.amount, uCentre: this.centre, uWay: this.way },
      vertexShader: /* glsl */ `attribute vec4 aSeed; uniform float uTime, uAmount; uniform vec3 uCentre, uWay; uniform sampler2D uNoise; varying vec2 vAt; varying vec3 vPlace; varying vec4 vKind;
        void main() {
          vec3 size = vec3(46.0, 9.0, 26.0), away = vec3(-uWay.z, 0.0, uWay.x); float k = aSeed.w, leaf = step(0.80, k), t = uTime, pace = mix(9.0 + 7.0 * aSeed.x, 5.0 + 3.0 * aSeed.y, leaf);
          vec3 at = vec3(aSeed.x * size.x + t * pace, aSeed.y * size.y, aSeed.z * size.z), c = vec3(dot(uCentre, uWay), uCentre.y + 2.6, dot(uCentre, away)); at.y += sin(t * (1.1 + k) + aSeed.x * 40.0) * (0.35 + leaf * 0.4) + sin(at.x * 0.35 + aSeed.z * 9.0) * 0.4; at.z += sin(t * 0.8 + aSeed.y * 30.0) * 0.5;
          at = mod(at - c + size * 0.5, size) - size * 0.5 + c; vec3 p = uWay * at.x + away * at.z + vec3(0.0, at.y, 0.0), eye = normalize(p - cameraPosition);
          float gust = smoothstep(0.42, 0.66, textureLod(uNoise, vec2(at.x * 0.016 - t * 0.16, at.z * 0.02 + at.y * 0.02), 0.0).r), lean = 0.10 * cos(t * (1.1 + k) + aSeed.x * 40.0); vec3 run = normalize(uWay + vec3(0.0, lean, 0.0)), side = normalize(cross(run, eye));
          float spin = t * (5.0 + 6.0 * aSeed.y) + aSeed.z * 20.0, s = 0.040 + 0.035 * aSeed.y; vec3 streak = run * position.x * (0.16 + 0.34 * aSeed.y) * (0.5 + gust) + side * position.y * 0.0055, flake = (run * position.x * cos(spin) + vec3(0.0, 1.0, 0.0) * position.x * sin(spin)) * s + side * position.y * s * 0.45 * (0.35 + 0.65 * abs(cos(spin * 0.7)));
          vPlace = p + mix(streak, flake, leaf); vAt = position.xy; vec3 edge = 1.0 - smoothstep(vec3(0.36), vec3(0.5), abs(at - c) / size); vKind = vec4(leaf, mix(0.12 + 0.88 * gust, step(k * 5.0 - 4.0, 0.35 + gust), leaf) * uAmount * edge.x * edge.y * edge.z, aSeed.x, spin); gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
        }`,
      fragmentShader: /* glsl */ `${fogGlsl} uniform vec3 uSun, uSunLight; varying vec2 vAt; varying vec3 vPlace; varying vec4 vKind;
        void main() {
          vec3 view = normalize(vPlace - cameraPosition); float near = smoothstep(2.0, 5.0, distance(cameraPosition, vPlace)), through = pow(max(dot(view, uSun), 0.0), 2.0); vec4 m = fogAt(vPlace);
          if (vKind.x < 0.5) { float a = (1.0 - abs(vAt.y)) * smoothstep(1.0, 0.2, abs(vAt.x)) * vKind.y * near * (0.10 + 0.34 * through); gl_FragColor = vec4(uFogColor * 1.6 + uSunLight * 0.075, a); return; }
          if (dot(vAt, vAt) > 1.0 || vKind.y < 0.3) discard; vec3 c = mix(vec3(0.34, 0.17, 0.06), vec3(0.50, 0.33, 0.12), vKind.z) * (uFogColor * 1.2 + uSunLight * (0.05 + 0.16 * through) * (0.5 + 0.5 * abs(sin(vKind.w)))); gl_FragColor = vec4(mix(c, m.rgb, m.a), near);
        }`,
    }))
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6
  }
  update(centre: THREE.Vector3, way: THREE.Vector3) { this.centre.value.copy(centre); this.way.value.copy(way); this.mesh.visible = this.amount.value > 0.01 }
}
/** A mast for the far side of a valley: three legs and a zigzag, one metre wide at the foot for every ten of its height. */
export function farMast() {
  const list: THREE.BufferGeometry[] = [], at = (i: number, y: number) => { const a = (i / 3) * TAU, w = lerp(0.055, 0.012, y); return V(Math.cos(a) * w, y, Math.sin(a) * w) }, n = 15
  for (let i = 0; i < 3; i++) { list.push(strut(at(i, 0), at(i, 1), 0.0035, 4)); for (let j = 0; j < n; j++) list.push(strut(at(i, j / n), at((i + 1) % 3, (j + 1) / n), 0.0018, 3)) }
  for (const y of [0.55, 0.78, 0.93]) list.push(placed(cylinder(0.030, 0.008, 8, 0), 0, y, 0), placed(cylinder(0.022, 0.016, 10, 0), 0.028, y + 0.02, 0.012, HALF, 0.8))
  list.push(placed(cylinder(0.003, 0.12, 5, 0), 0, 1.05, 0))
  return tinted(merge(list), 0x6a4a40)
}
