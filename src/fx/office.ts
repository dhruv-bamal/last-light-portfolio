import * as THREE from 'three'
import { rng, TAU } from '../core/math'
import { fogGlsl, world } from '../engine/materials'
import { flash } from './city'

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const
/** Laid over what is behind it: `rgb` is light of its own, `a` how much it covers. */
const over = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const
const hashGlsl = 'float hs(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }'
/** Glass that was struck once, at `p`: rays that go off in straight pieces, and short chords between them. x: how much of a crack, y: a hole. */
const crackGlsl = /* glsl */ `
  vec2 cracks(vec2 q, float seed, float size) {
    float R = length(q), a = atan(q.y, q.x) / 6.28318 + 0.5, px = max(fwidth(q.x), fwidth(q.y)) * 0.8 + 0.0005, n = 11.0, step_ = floor(log2(R / size * 9.0 + 1.0) * 2.2), turn = a * n + 0.42 * sin(a * 12.566 + seed * 40.0) + (hs(vec2(step_, seed * 9.0)) - 0.5) * 0.22, id = floor(turn), f = fract(turn), each = 6.28318 / n;
    float own = hs(vec2(mod(id, n), seed * 53.0)), next = hs(vec2(mod(id + 1.0, n), seed * 53.0)), wide = R * each, w = 0.0022 * size;
    float ray0 = step(R, size * (0.16 + 1.5 * own * own)) * f * wide, ray1 = step(R, size * (0.16 + 1.5 * next * next)) * (1.0 - f) * wide; ray0 = ray0 > 0.0 ? smoothstep(w + px, w * 0.3, ray0) * (0.35 + 0.65 * own) : 0.0; ray1 = ray1 > 0.0 ? smoothstep(w + px, w * 0.3, ray1) * (0.35 + 0.65 * next) : 0.0;
    float flat_ = R * cos((f - 0.5) * each) / cos(0.5 * each), ringed_ = 0.0; for (int i = 0; i < 4; i++) { float k = float(i), at = size * (0.045 + 0.075 * k * (0.6 + 0.5 * k)) * (0.75 + 0.5 * hs(vec2(mod(id, n) + k * 13.0, seed * 77.0))); ringed_ = max(ringed_, step(0.42 + 0.10 * k, hs(vec2(mod(id, n), k + seed * 31.0))) * smoothstep(w + px, w * 0.3, abs(flat_ - at)) * 0.8); }
    float faint = clamp(w * 3.0 / px, 0.35, 1.0), hit = smoothstep(0.035 * size, 0.010 * size, R) * 0.7, gone = step(hs(vec2(mod(id, n), 8.0 + seed)), 0.28) * step(flat_, size * (0.10 + 0.22 * hs(vec2(mod(id, n), 9.0 + seed)))) * step(0.03 * size, R);
    return vec2(max(max(max(ray0, ray1), ringed_) * faint * smoothstep(1.5 * size, 0.2 * size, R), hit), gone);
  }`
/** A flat thing in the world, drawn many times: `vAt` is metres from its lower left corner. */
const planeVertex = 'attribute vec4 aOwn; attribute vec3 aHue; attribute float aLevel; varying vec2 vAt; varying vec3 vPlace, vN, vHue; varying vec4 vOwn; varying float vLevel; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position.x * aOwn.x, position.y * aOwn.y, 0.0, 1.0); vPlace = w.xyz; vAt = (position.xy + 0.5) * aOwn.xy; vN = mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0); vOwn = aOwn; vHue = aHue; vLevel = aLevel; gl_Position = projectionMatrix * viewMatrix * w; }'

export interface Flat { m: THREE.Matrix4; w: number; h: number; kind?: number; hue?: THREE.ColorRepresentation; level?: number }
/** Many flat things of one kind, each with a level that can change every frame. */
class Flats {
  readonly mesh: THREE.InstancedMesh
  readonly level: Float32Array
  private attribute: THREE.InstancedBufferAttribute
  constructor(readonly list: Flat[], fragmentShader: string, extra: THREE.ShaderMaterialParameters = {}, hue: THREE.ColorRepresentation = 0xffffff) {
    const n = list.length, own = new Float32Array(n * 4), tint = new Float32Array(n * 3), c = new THREE.Color(), r = rng(n + 11), g = new THREE.PlaneGeometry(1, 1)
    this.level = new Float32Array(list.map((l) => l.level ?? 0))
    list.forEach((l, i) => { own.set([l.w, l.h, l.kind ?? 0, r()], i * 4); c.set(l.hue ?? hue).toArray(tint, i * 3) })
    g.setAttribute('aOwn', new THREE.InstancedBufferAttribute(own, 4)); g.setAttribute('aHue', new THREE.InstancedBufferAttribute(tint, 3))
    g.setAttribute('aLevel', this.attribute = new THREE.InstancedBufferAttribute(this.level, 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute)
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ uniforms: { ...world, uFlash: flash }, vertexShader: planeVertex, fragmentShader: `${fogGlsl} ${hashGlsl} varying vec2 vAt; varying vec3 vPlace, vN, vHue; varying vec4 vOwn; varying float vLevel; uniform float uFlash; ${fragmentShader}`, ...extra }), n)
    list.forEach((l, i) => this.mesh.setMatrixAt(i, l.m))
    this.mesh.computeBoundingSphere()
  }
  update() { this.attribute.needsUpdate = true }
}

/** Panes of glass. 0 clean, 1 with rain on the outside, 2 broken, 3 frosted in bands, so that a meeting stays private. */
export class Glazing extends Flats {
  constructor(list: Flat[]) {
    super(list, /* glsl */ `${crackGlsl}
      void main() {
        vec3 e = normalize(cameraPosition - vPlace), n = normalize(vN); if (dot(n, e) < 0.0) n = -n; float f = clamp(dot(n, e), 0.0, 1.0), kind = vOwn.z, seed = vOwn.w, rim = 0.045 + 0.955 * pow(1.0 - f, 4.5);
        vec3 r = reflect(-e, n); float dirt = texture2D(uNoise, vAt * 0.21 + seed * 3.1).r, smear = texture2D(uNoise, vAt * vec2(1.1, 0.33) + seed * 5.0).g, edge = min(min(vAt.x, vOwn.x - vAt.x), min(vAt.y, vOwn.y - vAt.y));
        // It mirrors rows of ceiling lights that are mostly off, and a room that is mostly empty.
        float lamp = smoothstep(0.10, 0.02, abs(fract(r.x * 1.3 + r.z * 0.5 + seed) - 0.5)) * smoothstep(0.20, 0.55, r.y) * smoothstep(0.95, 0.7, r.y);
        vec3 c = (uFogColor * 3.4 + vec3(0.20, 0.25, 0.25) * lamp) * rim * (0.7 + 0.6 * smear); float a = 0.03 + rim * 0.35 + 0.10 * smoothstep(0.52, 0.78, dirt) + 0.18 * smoothstep(0.10, 0.0, edge) * smear; c += uFogColor * 1.4 * smoothstep(0.52, 0.78, dirt) * 0.10;
        // The sheen of a big flat pane, where the light comes across it.
        c += uFogColor * 2.2 * smoothstep(0.35, 0.0, abs(fract((vAt.x + vAt.y * 0.55) * 0.17 + seed) - 0.5)) * 0.05;
        if (kind > 0.5 && kind < 1.5) {
          vec2 k = vAt * vec2(8.0, 0.9); float lane = floor(k.x), speed = 0.10 + 0.30 * hs(vec2(lane, seed * 91.0)), slide = fract(k.y + uTime * speed + hs(vec2(lane, 4.0)) * 9.0), bend = 0.20 * sin(vAt.y * 6.0 + lane * 2.0) + 0.10 * sin(vAt.y * 17.0 + lane);
          float track = step(0.45, hs(vec2(lane, seed * 71.0 + 7.0))) * smoothstep(0.22, 0.05, abs(fract(k.x) - 0.5 + bend * 0.6)) * smoothstep(0.02, 0.5, slide), head = step(0.45, hs(vec2(lane, seed * 71.0 + 7.0))) * smoothstep(0.30, 0.05, length(vec2(fract(k.x) - 0.5 + bend * 0.6, (slide - 0.03) * 9.0)));
          vec2 g = vAt * 13.0, cell = floor(g); float q = hs(cell + seed * 31.0); vec2 o = fract(g) - 0.5 - (vec2(q, hs(cell + 3.0)) - 0.5) * 0.6; float bead = step(0.50, q) * smoothstep(0.24 * q, 0.06 * q, length(o)) * (0.6 + 0.8 * smoothstep(0.1, -0.1, o.y));
          c += (uFogColor * 4.6 + vec3(0.012, 0.016, 0.018) + uFlash * vec3(0.10, 0.13, 0.17)) * (track * 0.30 + head * 1.3 + bead * 0.55); a += track * 0.10 + head * 0.25 + bead * 0.18;
        }
        if (kind > 1.5 && kind < 2.5) {
          vec2 k = cracks(vAt - vec2(0.2 + 0.6 * hs(vec2(seed * 40.0, 1.0)), 0.25 + 0.5 * hs(vec2(seed * 40.0, 2.0))) * vOwn.xy, seed, min(max(vOwn.x, vOwn.y), 2.4)); c += (uFogColor * 3.6 + 0.016) * k.x; a = max(a, k.x * 0.45);
          // A piece is gone altogether.
          c *= 1.0 - k.y * (1.0 - k.x); a *= 1.0 - k.y * (1.0 - k.x);
        }
        if (kind > 2.5) { float band = step(0.72, vAt.y) * step(vAt.y, 1.86), line = band * smoothstep(0.50, 0.44, abs(fract(vAt.y * 11.0) - 0.5)); c += uFogColor * 2.4 * line * (0.6 + 0.5 * smear); a = mix(a, 0.62, line * 0.8); }
        vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb * a, m.a), a);
      }`, { ...over, side: THREE.DoubleSide })
    this.mesh.renderOrder = 7
  }
}

/** What the screens show. Lines, bars and rows without a single word: nobody knows any more what was being measured. */
const screenGlsl = /* glsl */ `
  float wave(float x, float s) { return texture2D(uNoise, vec2(x * 0.043 + s * 0.37, s * 0.61)).r * 0.62 + texture2D(uNoise, vec2(x * 0.21 + s * 0.77, s * 0.23)).g * 0.38; }
  /** uv 0..1, size in metres. x: ink, y: accent. */
  vec2 traces(vec2 uv, vec2 size, float t, float s) {
    vec2 v = vec2(0.0); float px = max(fwidth(uv.y), 0.004);
    v.x += (smoothstep(0.02 + fwidth(uv.x) * 8.0, 0.0, abs(fract(uv.x * 8.0) - 0.5) - 0.0) + smoothstep(0.02 + px * 5.0, 0.0, abs(fract(uv.y * 5.0) - 0.5))) * 0.07;
    for (int i = 0; i < 3; i++) { float f = float(i), y = 0.20 + f * 0.27 + (wave(uv.x * 7.0 + t * (0.5 + f * 0.17), s + f) - 0.5) * 0.34, up = smoothstep(0.93, 1.0, wave(floor(uv.x * 40.0) * 0.37 + floor(t * 0.4), s + f + 5.0) * 1.5); y += up * 0.05; float k = smoothstep(px * 1.6 + 0.006, 0.0, abs(uv.y - y)), glow = exp(-abs(uv.y - y) * 34.0) * 0.20; if (i == 1) v.y += k + glow; else v.x += k * 0.85 + glow; v.x += step(uv.y, y) * step(y - 0.05, uv.y) * 0.03; }
    return v * smoothstep(0.0, 0.02, uv.x);
  }
  vec2 bars(vec2 uv, vec2 size, float t, float s) { float n = 14.0, id = floor(uv.x * n), h = 0.12 + 0.78 * wave(id * 3.1 + floor(t * 0.8 + hs(vec2(id, s)) * 3.0) * 0.9, s), f = fract(uv.x * n), k = step(0.18, f) * step(f, 0.82) * step(uv.y, h) * (0.35 + 0.45 * uv.y / h) + step(abs(uv.y - h), 0.012) * step(0.18, f) * step(f, 0.82) * 0.8; return h > 0.62 ? vec2(0.0, k) : vec2(k, 0.0); }
  vec2 rows(vec2 uv, vec2 size, float t, float s) { vec2 n = vec2(7.0, 15.0), q = vec2(uv.x, 1.0 - uv.y) * n, id = floor(q), f = fract(q); float scroll = floor(t * 0.7), r = hs(vec2(id.x, id.y + (id.y > 0.5 ? scroll : 0.0)) + s * 13.0), line = step(f.y, 0.06) * 0.16 + step(f.x, 0.02) * 0.10, word = step(0.12, f.x) * step(f.x, 0.20 + r * 0.68) * step(0.32, f.y) * step(f.y, 0.74); if (id.y < 0.5) return vec2(word * 0.9 + 0.10, 0.0); return r > 0.90 ? vec2(line, word) : vec2(line + word * 0.45, 0.0); }
  vec2 heat(vec2 uv, vec2 size, float t, float s) { vec2 n = vec2(18.0, 10.0), id = floor(uv * n), f = fract(uv * n); float v = wave(id.x * 0.9 + t * 0.35, s + id.y * 0.31) , k = step(0.10, f.x) * step(f.x, 0.90) * step(0.12, f.y) * step(f.y, 0.88); v = smoothstep(0.30, 0.75, v); return vec2(k * v * 0.6 * (1.0 - smoothstep(0.70, 0.86, v)), k * smoothstep(0.70, 0.86, v)); }
  vec2 ringed(vec2 uv, vec2 size, float t, float s) { vec2 p = (uv - 0.5) * size / size.y; float d = length(p), a = atan(p.y, p.x) / 6.28318 + 0.5, px = fwidth(d) + 0.004; vec2 v = vec2(0.0); for (int i = 0; i < 3; i++) { float f = float(i), q = 0.20 + f * 0.095, part = 0.30 + 0.6 * wave(t * 0.08 + f, s + f), on = step(fract(a + t * 0.02 * (f - 1.0)), part); v += (i == 0 ? vec2(0.0, 1.0) : vec2(0.8, 0.0)) * smoothstep(0.034 + px, 0.034, abs(d - q)) * (on * 0.9 + 0.08); } v.x += step(0.985, fract(a * 48.0)) * step(0.44, d) * step(d, 0.47) * 0.5; return v; }
  vec2 shown(float kind, vec2 uv, vec2 size, float t, float s) { return kind < 0.5 ? traces(uv, size, t, s) : kind < 1.5 ? bars(uv, size, t, s) : kind < 2.5 ? rows(uv, size, t, s) : kind < 3.5 ? heat(uv, size, t, s) : ringed(uv, size, t, s); }`

/** Every screen in the building. 0 traces, 1 bars, 2 a table, 3 a grid, 4 rings; add 10 for one that has been smashed. */
export class Monitors extends Flats {
  constructor(list: Flat[]) {
    super(list, /* glsl */ `${crackGlsl} ${screenGlsl}
      void main() {
        float broken = step(9.5, vOwn.z), kind = vOwn.z - broken * 10.0, s = vOwn.w * 40.0, t = uTime + s, on = clamp(vLevel, 0.0, 1.0), weak = 1.0 - on; vec2 uv = vAt / vOwn.xy, size = vOwn.xy;
        float row = floor(uv.y * 28.0), beat = floor(t * 11.0), slip = step(0.965 - weak * 0.55 - broken * 0.05, hs(vec2(row, beat))); uv.x += (hs(vec2(beat, row + 3.0)) - 0.5) * slip * (0.05 + weak * 0.35); uv.y = fract(uv.y + weak * weak * fract(t * 0.6) * step(0.04, on));
        vec2 v = shown(kind, uv, size, t, s); float edge = smoothstep(0.0, 0.03, uv.x) * smoothstep(0.0, 0.04, uv.y) * smoothstep(0.0, 0.03, 1.0 - uv.x) * smoothstep(0.0, 0.04, 1.0 - uv.y), scan = 0.88 + 0.12 * sin(vAt.y * 800.0) * smoothstep(0.004, 0.001, fwidth(vAt.y));
        vec3 c = (vHue * (v.x * 1.7 + 0.045) + vec3(2.6, 1.05, 0.34) * v.y) * edge * scan * on * (0.93 + 0.07 * sin(t * 41.0));
        if (broken > 0.5) {
          // The panel has bled out: black ink around the blow, dead columns, and cracks that catch the light.
          vec2 p = vec2(0.25 + 0.5 * hs(vec2(s, 1.0)), 0.3 + 0.4 * hs(vec2(s, 2.0))) * size, q = vAt - p; float R = length(q) / size.y, ink = smoothstep(0.42, 0.30, R + (texture2D(uNoise, vAt * 1.3 + s).g - 0.5) * 0.55);
          float col = floor(vAt.x / 0.011), bar_ = step(0.90, hs(vec2(col, s))) * step(0.35, hs(vec2(floor(col / 17.0), s + 2.0))); vec3 hue = hs(vec2(col, s + 5.0)) < 0.34 ? vec3(0.9, 0.12, 0.55) : hs(vec2(col, s + 5.0)) < 0.67 ? vec3(0.10, 0.75, 0.85) : vec3(0.85, 0.9, 0.85); c = mix(c * (0.55 + 0.45 * step(0.5, hs(vec2(floor(uv.y * 6.0), floor(t * 3.0))))), hue * 0.85 * on, bar_ * (1.0 - ink)); c *= 1.0 - ink * 0.97;
          c += (uFogColor * 4.0 + 0.01 + vHue * 0.30 * on) * cracks(q, vOwn.w, size.y * 1.3).x;
        }
        vec3 e = normalize(cameraPosition - vPlace); float f = abs(dot(normalize(vN), e)); c += vec3(0.0045, 0.006, 0.0065) + uFogColor * (0.35 + 2.6 * pow(1.0 - f, 3.0)) * (0.6 + 0.5 * smoothstep(0.2, 0.9, vAt.y / size.y + 0.4 * vAt.x / size.x - 0.2));
        vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a * (1.0 - 0.45 * on * clamp(v.x + v.y, 0.0, 1.0))), 1.0);
      }`, {}, 0xa8e8d4)
  }
}

/** Light panels in the ceiling. `kind` 1 is a long slit in stone instead of a square in a grid. */
export class Troffers extends Flats {
  constructor(list: Flat[]) {
    super(list, /* glsl */ `
      void main() {
        vec2 uv = vAt / vOwn.xy, q = abs(uv - 0.5) * 2.0; float slit = step(0.5, vOwn.z), on = vLevel, rib = 0.80 + 0.20 * smoothstep(0.10, 0.35, abs(fract(vAt.x / 0.10) - 0.5)) * smoothstep(0.02, 0.005, fwidth(vAt.x)), tube_ = 0.62 + 0.55 * exp(-pow(abs(abs(uv.y - 0.5) - 0.22) * 6.5, 2.0)); tube_ = mix(tube_, 1.0, slit); float frame = smoothstep(1.0, 0.94, max(q.x, q.y));
        float bugs = 1.0 - 0.35 * smoothstep(0.52, 0.70, texture2D(uNoise, vAt * 0.7 + vOwn.w * 3.0).r) * (1.0 - slit); vec3 cold = vec3(0.016, 0.018, 0.018) + uFogColor * 0.9; vec3 c = cold * frame + vHue * on * 3.1 * tube_ * rib * bugs * frame;
        // Only the ends of the tubes glow when it can no longer start.
        float ends = smoothstep(0.80, 1.0, q.x) * (1.0 - slit) * step(0.001, on) * smoothstep(0.35, 0.02, on); c += vec3(1.2, 0.45, 0.16) * ends * 0.5;
        vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a * (1.0 - 0.5 * clamp(on, 0.0, 1.0))), 1.0);
      }`, {}, 0xe4f4ec)
  }
}

/** What a light panel leaves on the ceiling around it and on the floor below, for the many that are too far away to be real lamps. */
export class Pools extends Flats {
  constructor(list: Flat[]) {
    super(list, /* glsl */ `
      void main() {
        vec2 q = (vAt / vOwn.xy - 0.5) * 2.0; float d = dot(q, q), k = max(0.0, 1.0 - d); k *= k; float up = step(0.5, vOwn.z); // 1: on the floor
        float worn = 0.65 + 0.7 * texture2D(uNoise, vPlace.xz * 0.31).r; gl_FragColor = vec4(vHue * k * vLevel * worn * mix(0.085, 0.030, up) * (1.0 - fogAt(vPlace).a), 1.0);
      }`, { ...additive }, 0xe4f4ec)
  }
}

/** Sheets of paper, everywhere. They stir when the robot rolls by, and fly when it flies. */
export class Papers {
  readonly mesh: THREE.InstancedMesh
  readonly speed = { value: 0 }
  constructor(list: { m: THREE.Matrix4; /** 0 lies still, 1 falls for ever, down to `deep` metres. */ falls?: number; deep?: number }[]) {
    const g = new THREE.PlaneGeometry(0.21, 0.297, 3, 4).rotateX(-Math.PI / 2), own = new Float32Array(list.length * 3), r = rng(77)
    list.forEach((l, i) => own.set([r(), l.falls ?? 0, l.deep ?? 1], i * 3)); g.setAttribute('aOwn', new THREE.InstancedBufferAttribute(own, 3))
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { ...world, uSpeed: this.speed, uLightAt: { value: this.lightAt }, uLight: { value: this.light } },
      vertexShader: /* glsl */ `attribute vec3 aOwn; uniform float uTime, uSpeed; uniform vec4 uRobot; varying vec2 vUv; varying vec3 vPlace, vN; varying float vSeed, vFade;
        mat3 turn(vec3 a) { vec3 s = sin(a), c = cos(a); return mat3(c.y, 0.0, -s.y, 0.0, 1.0, 0.0, s.y, 0.0, c.y) * mat3(1.0, 0.0, 0.0, 0.0, c.x, s.x, 0.0, -s.x, c.x) * mat3(c.z, s.z, 0.0, -s.z, c.z, 0.0, 0.0, 0.0, 1.0); }
        void main() {
          vUv = uv; vSeed = aOwn.x; vec3 p = position, at = instanceMatrix[3].xyz; mat3 own = mat3(instanceMatrix); float t = uTime, s = aOwn.x * 6.283; vec3 n = vec3(0.0, 1.0, 0.0); vFade = 1.0;
          p.y += (0.006 + 0.012 * aOwn.x) * (p.x * p.x * 90.0 + p.z * p.z * 30.0) * 0.5; // none of them is quite flat
          if (aOwn.y > 0.5) { // it has been falling since somebody dropped it
            float way = fract(t * (0.035 + 0.02 * aOwn.x) + aOwn.x * 13.0); at.y -= way * aOwn.z; at.x += sin(t * 0.9 + s) * 0.9 + sin(way * 9.0 + s) * 1.2; at.z += cos(t * 0.7 + s * 2.0) * 0.7; vFade = smoothstep(0.0, 0.06, way) * smoothstep(1.0, 0.92, way);
            vec3 a = vec3(0.9 * sin(t * 1.9 + s), t * (0.5 + aOwn.x) + s, 0.8 * cos(t * 1.6 + s * 3.0)); mat3 q = turn(a); p.y += 0.02 * sin(p.z * 14.0 + t * 5.0); p = q * p; n = q * n;
          } else {
            vec2 away = at.xz - uRobot.xz; float far = length(away), low = smoothstep(1.6, 0.2, abs(at.y - uRobot.y)), by = low * smoothstep(1.9, 0.3, far) * uSpeed, up = low * smoothstep(4.2, 0.6, far) * uRobot.w; vec2 dir = away / max(far, 0.1);
            float lift = by * 0.30 * (0.5 + aOwn.x) + up * (0.5 + 0.9 * aOwn.x) * (0.75 + 0.25 * sin(t * 7.0 + s)); at.y += lift; at.xz += dir * (by * 0.22 + up * 0.9) + vec2(sin(t * 3.0 + s), cos(t * 2.6 + s)) * lift * 0.22;
            vec3 a = vec3(sin(t * 5.0 + s) * lift * 1.5, lift * 2.0 * (aOwn.x - 0.5), cos(t * 4.3 + s) * lift * 1.6); mat3 q = turn(a); p.y += lift * 0.05 * sin(p.z * 16.0 + t * 11.0); p = own * (q * p); n = own * (q * n);
          }
          vec4 w = modelMatrix * vec4(at + p * step(0.02, vFade), 1.0); vPlace = w.xyz; vN = n; gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `${fogGlsl} ${hashGlsl} varying vec2 vUv; varying vec3 vPlace, vN; varying float vSeed, vFade; uniform vec3 uLightAt[4]; uniform vec4 uLight[4];
        void main() {
          vec3 n = normalize(vN); if (dot(n, cameraPosition - vPlace) < 0.0) n = -n; vec2 q = vec2(vUv.x, 1.0 - vUv.y); float line = floor(q.y * 26.0), word = step(0.12, q.x) * step(q.x, 0.30 + 0.58 * hs(vec2(line, vSeed * 50.0))) * step(0.10, q.y) * step(q.y, 0.88) * step(0.35, fract(q.y * 26.0)) * step(0.18, hs(vec2(line, vSeed * 50.0 + 3.0)));
          vec3 paper = vec3(0.60, 0.60, 0.54) * (0.72 + 0.35 * texture2D(uNoise, vUv * 0.6 + vSeed).r) * (1.0 - word * 0.42 * smoothstep(0.05, 0.015, fwidth(vUv.y))); vec3 l = uFogColor * 9.0 * (0.6 + 0.4 * n.y) + 0.050;
          for (int i = 0; i < 4; i++) { vec3 v = uLightAt[i] - vPlace; float d = dot(v, v); l += uLight[i].rgb * uLight[i].a * (0.25 + 0.75 * max(dot(n, normalize(v)), 0.0)) * smoothstep(64.0, 0.0, d) / (1.0 + d); }
          vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(paper * l, m.rgb, m.a), 1.0);
        }`,
    }), list.length)
    list.forEach((l, i) => this.mesh.setMatrixAt(i, l.m))
    this.mesh.frustumCulled = false
  }
  /** The nearest lamps, so that a sheet is as bright as the floor it lies on. */
  private lightAt = Array.from({ length: 4 }, () => new THREE.Vector3())
  private light = Array.from({ length: 4 }, () => new THREE.Vector4())
  lit(all: readonly { position: THREE.Vector3; color: THREE.Color; power: number; range: number }[], near: THREE.Vector3) {
    const list = all.filter((l) => l.power > 0.5).map((l) => ({ l, far: l.position.distanceTo(near) })).filter((x) => x.far < 14).sort((a, b) => a.far - b.far)
    for (let i = 0; i < 4; i++) { const l = list[i]?.l; if (l) { this.lightAt[i]!.copy(l.position); this.light[i]!.set(l.color.r, l.color.g, l.color.b, l.power * 0.32) } else this.light[i]!.w = 0 }
  }
}

/** A chart as tall as a house, hanging in the air: a ring of bars that still rise and fall, around a line that goes up and up. */
export class Chart {
  readonly group = new THREE.Group()
  readonly power = { value: 1 }
  constructor(r: number, h: number, n = 54, tint: THREE.ColorRepresentation = 0x9fe8d0) {
    const g = new THREE.BoxGeometry(1, 1, 1, 1, 24, 1).translate(0, 0.5, 0), own = new Float32Array(n * 2), wide = (TAU * r) / n * 0.62
    for (let i = 0; i < n; i++) own.set([i / n, h], i * 2)
    g.setAttribute('aOwn', new THREE.InstancedBufferAttribute(own, 2))
    const uniforms = { ...world, uPower: this.power, uTint: { value: new THREE.Color(tint) }, uHigh: { value: h } }
    const bars = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      ...additive, side: THREE.DoubleSide, uniforms,
      vertexShader: /* glsl */ `attribute vec2 aOwn; uniform float uTime, uPower; uniform sampler2D uNoise; varying vec3 vN, vPlace; varying float vY, vTop, vHot; ${hashGlsl}
        void main() {
          float id = aOwn.x * 54.0, v = textureLod(uNoise, vec2(aOwn.x * 1.7, uTime * 0.012), 0.0).r * 0.6 + textureLod(uNoise, vec2(aOwn.x * 5.0, uTime * 0.03 + 0.4), 0.0).g * 0.4; v = pow(smoothstep(0.22, 0.78, v), 1.4); float tall = (0.10 + 0.72 * v) * aOwn.y; vHot = smoothstep(0.62, 0.74, v);
          vec3 p = position; p.y *= tall; vY = p.y; vTop = tall; float row = floor(p.y * 5.0), beat = floor(uTime * 8.0), bad = step(0.965 - (1.0 - uPower) * 0.4, hs(vec2(row, beat))); p.x += bad * (hs(vec2(row + 1.0, beat)) - 0.5) * 1.6;
          vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0); vPlace = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `${fogGlsl} ${hashGlsl} varying vec3 vN, vPlace; varying float vY, vTop, vHot; uniform float uPower; uniform vec3 uTint;
        void main() {
          vec3 e = normalize(cameraPosition - vPlace); float rim = pow(1.0 - abs(dot(normalize(vN), e)), 1.5), cut = smoothstep(0.16, 0.24, fract(vY * 3.4)), top = smoothstep(0.16, 0.0, vTop - vY), line = 0.75 + 0.25 * sin(vPlace.y * 30.0 - uTime * 6.0) * smoothstep(0.12, 0.03, fwidth(vPlace.y)), gone = step(0.10, hs(vec2(floor(vY * 1.7), floor(uTime * 2.3 + vTop))));
          vec3 hue = mix(uTint, vec3(1.0, 0.50, 0.17) * 1.35, vHot); gl_FragColor = vec4(hue * (0.10 + 0.16 * vY / max(vTop, 0.1) + rim * 0.22 + top * 0.9) * mix(0.25, 1.0, cut) * line * gone * uPower * smoothstep(0.0, 0.5, vY + 0.1) * (1.0 - fogAt(vPlace).a * 0.6), 1.0);
        }`,
    }), n)
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; bars.setMatrixAt(i, new THREE.Matrix4().makeRotationY(-a + Math.PI / 2).setPosition(Math.cos(a) * r, 0, Math.sin(a) * r).scale(new THREE.Vector3(wide, 1, 0.16))) }
    bars.frustumCulled = false
    // Rings with marks, and the line that somebody had promised would never go down.
    const points: THREE.Vector3[] = Array.from({ length: 40 }, (_, i) => { const t = i / 39, a = t * TAU * 1.25 + 0.6; return new THREE.Vector3(Math.cos(a) * r * 0.62, 0.5 + t * h * 0.92 + Math.sin(i * 1.9) * 0.24, Math.sin(a) * r * 0.62) })
    const thin = new THREE.ShaderMaterial({
      ...additive, side: THREE.DoubleSide, uniforms, vertexShader: 'varying vec2 vUv; varying vec3 vPlace; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vPlace = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${fogGlsl} varying vec2 vUv; varying vec3 vPlace; uniform float uPower; uniform vec3 uTint; void main() { float run = exp(-fract(uTime * 0.09 - vUv.x) * 7.0); gl_FragColor = vec4(mix(uTint, vec3(1.3, 0.72, 0.30), run) * (0.30 + run * 2.2) * uPower * (1.0 - fogAt(vPlace).a * 0.6), 1.0); }`,
    })
    const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 220, 0.045, 6), thin)
    const rings = [0.02, h * 0.45, h * 0.9].map((y, i) => { const m = new THREE.Mesh(new THREE.RingGeometry(r * (1.12 + i * 0.05), r * (1.12 + i * 0.05) + 0.045, 96, 1), thin); m.rotation.x = -Math.PI / 2; m.position.y = y; return m })
    this.group.add(bars, line, ...rings)
    this.group.traverse((o) => { o.renderOrder = 5 })
  }
  update(dt: number) { this.group.rotation.y += dt * 0.055 }
}

/** Loose records in light: they leave their drawers, cross the hall, and take their place in one of the installations. */
export class Sheets {
  readonly mesh: THREE.InstancedMesh
  readonly way = { value: 0 }
  constructor(list: { from: THREE.Vector3; to: THREE.Vector3; delay: number }[]) {
    const g = new THREE.PlaneGeometry(0.30, 0.42), n = list.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4), r = rng(5)
    list.forEach((l, i) => { a.set([l.from.x, l.from.y, l.from.z, l.delay], i * 4); b.set([l.to.x, l.to.y, l.to.z, r()], i * 4) })
    g.setAttribute('aFrom', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aTo', new THREE.InstancedBufferAttribute(b, 4))
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      ...additive, side: THREE.DoubleSide, uniforms: { ...world, uWay: this.way },
      vertexShader: 'attribute vec4 aFrom, aTo; uniform float uWay, uTime; varying vec2 vUv; varying float vOn, vSeed; varying vec3 vPlace; void main() { vUv = uv; vSeed = aTo.w; float k = clamp((uWay - aFrom.w) / 0.42, 0.0, 1.0), q = k * k * (3.0 - 2.0 * k), air = sin(k * 3.14159), a = uTime * 2.0 * (0.6 + aTo.w) + aTo.w * 40.0; vOn = smoothstep(0.0, 0.12, k) * smoothstep(1.0, 0.86, k); vec3 p = mix(aFrom.xyz, aTo.xyz, q) + air * vec3(sin(aTo.w * 31.0) * 1.3, 1.0 + 1.6 * aTo.w, 0.9 * cos(aTo.w * 17.0)); vec3 o = position * mix(1.0, 0.5, q); float c = cos(a), s = sin(a); o = vec3(o.x * c, o.y, o.x * s); float c2 = cos(a * 0.6), s2 = sin(a * 0.6); o = vec3(o.x, o.y * c2 - o.z * s2, o.y * s2 + o.z * c2); vec4 w = vec4(p + o * step(0.001, vOn), 1.0); vPlace = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${fogGlsl} ${hashGlsl} varying vec2 vUv; varying float vOn, vSeed; varying vec3 vPlace; void main() { float line = floor(vUv.y * 9.0), word = step(0.12, vUv.x) * step(vUv.x, 0.25 + 0.6 * hs(vec2(line, vSeed * 40.0))) * step(0.35, fract(vUv.y * 9.0)); vec2 q = abs(vUv - 0.5) * 2.0; float edge = smoothstep(0.88, 1.0, max(q.x, q.y)); vec3 hue = mix(vec3(0.62, 1.5, 1.20), vec3(2.0, 0.95, 0.34), step(0.78, vSeed)); gl_FragColor = vec4(hue * (0.16 + word * 0.65 + edge * 0.8) * vOn * (1.0 - fogAt(vPlace).a * 0.6), 1.0); }`,
    }), n)
    for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, new THREE.Matrix4())
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7
  }
}

/** A turning file of records. A blade of light reads each one as it goes by; the ones that stand out are lifted and stay lit. */
export class Carousel {
  readonly mesh: THREE.InstancedMesh
  readonly turn = { value: 0 }
  readonly power = { value: 0 }
  constructor(readonly count: number, r0: number, r1: number, h: number) {
    const g = new THREE.PlaneGeometry(r1 - r0, h, 1, 1).translate((r0 + r1) / 2, h / 2, 0), own = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) own.set([i / count, this.found(i) ? 1 : 0, (i * 0.618) % 1], i * 3)
    g.setAttribute('aOwn', new THREE.InstancedBufferAttribute(own, 3))
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { ...world, uTurn: this.turn, uPower: this.power, uSize: { value: new THREE.Vector2(r1 - r0, h) } },
      vertexShader: /* glsl */ `attribute vec3 aOwn; uniform float uTurn, uPower; varying vec2 vUv; varying vec3 vPlace, vN, vOwn; varying float vNear, vUp;
        void main() {
          float k = fract(aOwn.x + uTurn), a = (k - 0.5) * 6.28318, near = exp(-(a - 0.75) * (a - 0.75) * 40.0); vNear = near; vUp = aOwn.y * smoothstep(0.74, 0.88, a) * smoothstep(3.0, 2.0, a) * uPower; vUv = uv; vOwn = aOwn;
          float q = a - 1.5708; vec3 p = position; p.y += near * 0.16 * uPower + vUp * 0.52; vec3 w = vec3(cos(q) * p.x, p.y, -sin(q) * p.x); vN = mat3(modelMatrix) * vec3(sin(q), 0.0, cos(q)); vec4 m = modelMatrix * vec4(w, 1.0); vPlace = m.xyz; gl_Position = projectionMatrix * viewMatrix * m;
        }`,
      fragmentShader: /* glsl */ `${fogGlsl} ${hashGlsl} varying vec2 vUv; varying vec3 vPlace, vN, vOwn; varying float vNear, vUp; uniform float uPower; uniform vec2 uSize;
        void main() {
          vec2 q = vec2(vUv.x, 1.0 - vUv.y); float line = floor(q.y * 15.0), f = fract(q.y * 15.0), word = step(0.08, q.x) * step(q.x, 0.22 + 0.66 * hs(vec2(line, vOwn.z * 90.0))) * step(0.36, f) * step(f, 0.78) * step(0.15, hs(vec2(line + 9.0, vOwn.z * 90.0))), head = step(q.y, 0.10); vec2 o = abs(vUv - 0.5) * 2.0; float edge = smoothstep(1.0 - 0.05, 1.0, max(o.x, o.y));
          vec3 e = normalize(cameraPosition - vPlace); float face = abs(dot(normalize(vN), e)), hot = max(vUp, vOwn.y * vNear); vec3 mint = vec3(0.42, 1.25, 0.98), gold = vec3(2.3, 1.02, 0.32), hue = mix(mint, gold, hot);
          vec3 c = vec3(0.030, 0.038, 0.037) * (0.5 + face) + uFogColor * 0.8; c += hue * (word * 0.42 + head * 0.26 + edge * 0.55) * (0.16 + 0.55 * face + vNear * 1.6 + vUp * 1.5) * uPower; c += vec3(0.8, 1.6, 1.35) * vNear * uPower * (0.10 + 0.6 * exp(-abs(q.y - fract(uTime * 0.9)) * 22.0));
          vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a * 0.7), 1.0);
        }`,
    }), count)
    for (let i = 0; i < count; i++) this.mesh.setMatrixAt(i, new THREE.Matrix4())
    this.mesh.frustumCulled = false
  }
  found(i: number) { return i % 11 === 4 }
  /** Turns it on, and says when a card that stands out passes the light. */
  update(dt: number, speed: number, passed: () => void) {
    const a = this.turn.value, b = a + dt * speed
    for (let i = 0; i < this.count; i++) if (this.found(i)) { const x = (i / this.count + a + 0.381) % 1; if (x + b - a >= 1) passed() } // where the blade stands: 0.75 of a radian round
    this.turn.value = b
  }
}

/** One page of the dashboard, in thin glass: what a machine reported, without a scale, because none is left. Kinds as on the screens. */
export function dash(w: number, h: number, kind: number, seed: number, bend = 0) {
  const power = { value: 0 }, g = new THREE.PlaneGeometry(w, h, 24, 1)
  if (bend) { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const a = p.getX(i) / bend; p.setXYZ(i, Math.sin(a) * bend, p.getY(i), (1 - Math.cos(a)) * bend) } g.computeVertexNormals() }
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    ...over, side: THREE.DoubleSide, uniforms: { ...world, uPower: power, uKind: { value: kind }, uSeed: { value: seed }, uSize: { value: new THREE.Vector2(w, h) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vPlace, vN; void main() { vUv = uv; vN = mat3(modelMatrix) * normal; vec4 p = modelMatrix * vec4(position, 1.0); vPlace = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: /* glsl */ `${fogGlsl} ${hashGlsl} varying vec2 vUv; varying vec3 vPlace, vN; uniform float uPower, uKind, uSeed; uniform vec2 uSize; ${screenGlsl}
      void main() {
        float wake = clamp(uPower, 0.0, 1.0), t = uTime + uSeed * 11.0; vec2 uv = vUv, q = abs(uv - 0.5) * 2.0; float slip = step(0.90 - (1.0 - wake) * 0.6, hs(vec2(floor(uv.y * 24.0), floor(t * 13.0)))) * (1.0 - wake) * step(0.01, wake); uv.x += slip * (hs(vec2(floor(t * 13.0), floor(uv.y * 24.0))) - 0.5) * 0.3;
        vec2 in_ = (uv - vec2(0.035, 0.07)) / vec2(0.93, 0.78), v = in_.x > 0.0 && in_.x < 1.0 && in_.y > 0.0 && in_.y < 1.0 ? shown(uKind, in_, uSize * vec2(0.93, 0.78), t, uSeed) : vec2(0.0); float written = smoothstep(vUv.x - 0.02, vUv.x + 0.04, wake * 1.1); v *= written;
        // A head that once said what this was, and a thin frame.
        float bx = min(vUv.x, 1.0 - vUv.x) * uSize.x, by = min(vUv.y, 1.0 - vUv.y) * uSize.y, frame = smoothstep(0.012, 0.004, min(bx, by)), corner = step(bx, 0.22) * step(by, 0.22) * smoothstep(0.030, 0.018, min(bx, by)); float head = step(0.90, uv.y) * step(uv.y, 0.945) * step(0.035, uv.x) * step(uv.x, 0.20 + 0.18 * hs(vec2(uSeed, 1.0))) * step(0.25, fract(uv.x * 40.0));
        vec3 mint = vec3(0.46, 1.36, 1.06), c = mint * (v.x * 1.5 + head * 0.7 + frame * 0.35 + corner * 0.9) + vec3(2.7, 1.12, 0.34) * v.y * 1.1; float edge = exp(-abs(wake * 1.1 - vUv.x) * 40.0) * step(0.001, wake) * step(wake, 0.95); c += mint * edge * 0.6; c *= smoothstep(0.0, 0.08, wake) * (0.95 + 0.05 * sin(t * 37.0));
        float f = abs(dot(normalize(vN), normalize(cameraPosition - vPlace))), a = 0.10 + 0.42 * wake + 0.3 * pow(1.0 - f, 3.0); c += uFogColor * 2.2 * pow(1.0 - f, 3.0) + mint * 0.012 * wake * (1.0 + 1.5 * vUv.y);
        vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb * a, m.a * 0.6), a);
      }`,
  }))
  mesh.renderOrder = 6
  return { mesh, power }
}

/**
 * A spreadsheet one could walk through: every cell is a column as high as its value. A line of light crosses the table and sorts what it passes
 * into three classes, by colour; whatever falls out of line with its neighbours is raised and marked.
 */
export class Relief {
  readonly mesh: THREE.InstancedMesh
  readonly power = { value: 0 }
  readonly sweep = { value: 0 }
  constructor(readonly nx: number, readonly nz: number, step: number, high: number) {
    const g = new THREE.BoxGeometry(step * 0.80, 1, step * 0.80).translate(0, 0.5, 0), r = rng(41), n = nx * nz, own = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) { const x = i % nx, z = Math.floor(i / nx), v = 0.30 + 0.34 * r() + 0.18 * Math.sin(x * 0.55 + z * 0.4), odd = r.chance(0.055); own.set([(x + 0.5) / nx, odd ? (r.chance(0.5) ? 0.08 : 1.0) : v, odd ? 1 : 0, r()], i * 4) }
    g.setAttribute('aOwn', new THREE.InstancedBufferAttribute(own, 4))
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: { ...world, uPower: this.power, uSweep: this.sweep, uHigh: { value: high } },
      vertexShader: /* glsl */ `attribute vec4 aOwn; uniform float uPower, uSweep, uHigh, uTime; varying vec3 vN, vPlace; varying vec4 vOwn; varying float vDone, vEdge, vY;
        void main() {
          float d = uSweep * 1.25 - aOwn.x; vDone = smoothstep(0.0, 0.10, d) * uPower; vEdge = exp(-d * d * 900.0) * step(0.001, uPower); vOwn = aOwn; float v = mix(0.10, aOwn.y, uPower), out_ = aOwn.z * vDone; v = mix(v, floor(v * 3.0) / 3.0 + 0.16, vDone * (1.0 - aOwn.z) * 0.75) + vEdge * 0.12;
          vec3 p = position; p.y *= max(v, 0.03) * uHigh; p.y += out_ * uHigh * (0.42 + 0.03 * sin(uTime * 2.0 + aOwn.w * 20.0)); vY = position.y; vN = mat3(modelMatrix) * mat3(instanceMatrix) * normal; vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0); vPlace = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `${fogGlsl} varying vec3 vN, vPlace; varying vec4 vOwn; varying float vDone, vEdge, vY; uniform float uPower;
        void main() {
          vec3 n = normalize(vN), e = normalize(cameraPosition - vPlace); float up = step(0.5, n.y), rim = pow(1.0 - max(dot(n, e), 0.0), 2.0), cls = floor(clamp(vOwn.y, 0.0, 0.99) * 3.0); vec3 low = vec3(0.22, 0.62, 0.95), mid = vec3(0.42, 1.25, 0.95), top = vec3(1.05, 1.35, 1.05), hue = cls < 0.5 ? low : cls < 1.5 ? mid : top; hue = mix(vec3(0.42, 0.62, 0.60), hue, vDone); hue = mix(hue, vec3(2.5, 1.0, 0.30), vOwn.z * vDone);
          vec3 c = vec3(0.020, 0.026, 0.026) + uFogColor * (0.5 + 0.8 * n.y); c += hue * (0.10 + 0.34 * up + 0.26 * vY * vY + rim * 0.12) * uPower * (0.75 + vOwn.z * vDone * 0.9) + vec3(0.9, 1.9, 1.6) * vEdge * (0.5 + 0.8 * up);
          vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a * 0.7), 1.0);
        }`,
    }), n)
    for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, new THREE.Matrix4().setPosition(((i % nx) - (nx - 1) / 2) * step, 0, (Math.floor(i / nx) - (nz - 1) / 2) * step))
    this.mesh.frustumCulled = false
  }
}
