import * as THREE from 'three'
import { rng, smooth, TAU } from '../core/math'
import { fogGlsl, world } from '../engine/materials'
import type { Lamp } from '../engine/Stage'

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const
const hashGlsl = 'float hs(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }'
/** How high the clouds hang; towers disappear into them. */
export const cloud = { value: 80 }
/** Light behind the clouds, far away: 0 most of the time. */
export const flash = { value: 0 }

/**
 * What is seen through a window: a room with walls, a ceiling lamp and some furniture, worked out for every pixel from where the eye is.
 * There is no geometry behind the glass, yet the rooms move as one walks past.
 */
const roomGlsl = /* glsl */ `
  /** p: where the ray enters, in metres; size: the room; d: the ray, along, up and inwards. */
  vec3 room(vec2 p, vec3 size, vec3 d, float seed, vec3 hue, float level) {
    d.z = max(d.z, 0.02); vec3 a = max(abs(d), 1e-4);
    float tx = (d.x > 0.0 ? size.x - p.x : p.x) / a.x, ty = (d.y > 0.0 ? size.y - p.y : p.y) / a.y, tz = size.z / d.z, t = min(tx, min(ty, tz));
    vec3 q = vec3(p, 0.0) + d * t, lamp = vec3(size.x * (0.3 + 0.4 * hs(vec2(seed, 3.0))), size.y - 0.45, size.z * 0.45);
    float k = t == tz ? 0.50 + 0.25 * step(0.72, fract(q.x * 0.8 + seed)) : t == ty ? (d.y > 0.0 ? 0.62 : 0.20) : 0.36;
    if (t == tz) { float door = step(abs(q.x - size.x * hs(vec2(seed, 5.0))), 0.42) * step(q.y, 2.05); k *= 1.0 - 0.65 * door; k *= 1.0 - 0.4 * step(0.5, hs(vec2(seed, 6.0))) * step(fract(q.y * 2.4), 0.16) * step(q.x, size.x * 0.6); }
    float far = distance(q, lamp), light = 1.0 / (0.55 + far * far * 0.42);
    vec3 c = hue * k * light;
    // Something stands in the room, and hides what is behind it.
    float t2 = size.z * (0.35 + 0.3 * hs(vec2(seed, 8.0))) / d.z; vec2 f = p + d.xy * t2; float w = 0.55 + 0.5 * hs(vec2(seed, 9.0)), cell = floor(f.x / w), high = size.y * (0.12 + 0.52 * hs(vec2(cell, seed)) * step(0.35, hs(vec2(cell, seed + 2.0))));
    if (t2 < t && f.y < high) c = hue * 0.09 * light * (0.5 + 0.5 * step(high - 0.05, f.y));
    // The lamp itself, on its cord.
    float t3 = lamp.z / d.z; vec2 g = p + d.xy * t3 - lamp.xy; if (t3 < t) c += hue * 5.0 * smoothstep(0.17, 0.10, length(g * vec2(1.0, 1.7))) + hue * 0.35 * exp(-length(g) * 3.2);
    return c * level;
  }`

export interface House { m: THREE.Matrix4; w: number; h: number; d: number; /** 0 flats, 1 offices in bands, 2 glass, 3 works. */ style: 0 | 1 | 2 | 3; lit: number; wash: THREE.ColorRepresentation; washed: number; seed: number }
/** The city, drawn at once: towers with real rooms behind their lit windows, washed from below by whatever still shines in the street. */
export class Houses {
  readonly mesh: THREE.InstancedMesh
  /** Where power comes back from, how far it has come (x, z, reach), and how much more it lights. */
  readonly wave = { value: new THREE.Vector4(0, 0, -99, 0) }
  constructor(list: House[]) {
    const g = new THREE.BoxGeometry(1, 1, 1), size = new Float32Array(list.length * 4), look = new Float32Array(list.length * 2), wash = new Float32Array(list.length * 3), c = new THREE.Color()
    list.forEach((t, i) => { size.set([t.w, t.h, t.d, t.seed], i * 4); look.set([t.style, t.lit], i * 2); c.set(t.wash).multiplyScalar(t.washed).toArray(wash, i * 3) })
    g.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 4)); g.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 2)); g.setAttribute('aWash', new THREE.InstancedBufferAttribute(wash, 3))
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: { ...world, uCloud: cloud, uFlash: flash, uWave: this.wave },
      vertexShader: /* glsl */ `attribute vec4 aSize; attribute vec2 aLook; attribute vec3 aWash; varying vec3 vAt, vPlace, vN, vT, vWash; varying vec4 vOwn;
        void main() {
          vec3 p = position * aSize.xyz, along = cross(vec3(0.0, 1.0, 0.0), normal); vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0); vPlace = w.xyz;
          float wide = abs(normal.x) > 0.5 ? aSize.z : aSize.x; vAt = vec3(dot(p, along) + wide * 0.5, p.y + aSize.y * 0.5, wide); vOwn = vec4(aSize.w + abs(normal.x) * 17.0, aLook, aSize.y);
          vN = mat3(instanceMatrix) * normal; vT = mat3(instanceMatrix) * along; vWash = aWash; gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `${fogGlsl} ${hashGlsl} ${roomGlsl} varying vec3 vAt, vPlace, vN, vT, vWash; varying vec4 vOwn; uniform float uCloud, uFlash; uniform vec4 uWave;
        void main() {
          vec4 mist = fogAt(vPlace); vec3 e = normalize(vPlace - cameraPosition), n = normalize(vN); float seed = floor(vOwn.x * 97.0), style = vOwn.y; vec3 air = uFogColor;
          float old = texture2D(uNoise, vPlace.xy * 0.045 + vPlace.zx * 0.037).r, fine = texture2D(uNoise, vPlace.xy * 0.37 + vPlace.zx * 0.31).g;
          vec3 c;
          if (abs(n.y) > 0.5) c = vec3(0.05, 0.055, 0.06) * (0.5 + fine) * (air * 14.0 + 0.2);
          else {
            vec3 t = normalize(vT), d = vec3(dot(e, t), e.y, -dot(e, n));
            vec2 cell = style < 0.5 ? vec2(2.7, 3.2) : style < 1.5 ? vec2(3.0, 3.7) : style < 2.5 ? vec2(1.6, 3.9) : vec2(4.4, 4.2);
            vec4 open = style < 0.5 ? vec4(0.55, 0.95, 2.15, 2.60) : style < 1.5 ? vec4(0.05, 1.00, 2.95, 2.95) : style < 2.5 ? vec4(0.05, 0.14, 1.55, 3.80) : vec4(1.45, 1.4, 2.95, 2.5); // x0 y0 x1 y1
            float n0 = floor((vAt.z - 0.8) / cell.x), x = vAt.x - (vAt.z - n0 * cell.x) * 0.5, y = vAt.y; vec2 id = floor(vec2(x, y) / cell), p = vec2(x, y) - id * cell, wide = fwidth(vAt.xy); float px = max(wide.x, wide.y);
            float inside = step(0.0, id.x) * step(id.x, n0 - 1.0) * step(id.y, floor(vOwn.w / cell.y) - 2.0) * step(1.0, id.y);
            vec2 lo = smoothstep(open.xy - wide, open.xy + wide * 0.5, p), hi = smoothstep(open.zw + wide, open.zw - wide * 0.5, p); float hole = lo.x * lo.y * hi.x * hi.y * inside;
            // Concrete that has been wet for years: runs, patches, and a ledge at every floor.
            float run = texture2D(uNoise, vec2(vAt.x * 0.11 + seed * 0.13, vAt.y * 0.006)).b * 0.6 + texture2D(uNoise, vec2(vAt.x * 0.43, vAt.y * 0.012)).a * 0.4;
            vec3 wall = mix(vec3(0.060, 0.066, 0.072), vec3(0.105, 0.092, 0.080), hs(vec2(seed, 1.0))) * (0.45 + old * 0.9) * (0.55 + 0.65 * run) * (0.8 + fine * 0.4);
            if (style > 1.5 && style < 2.5) wall *= 0.45;
            float ledge = smoothstep(0.16, 0.10, p.y), lip = smoothstep(0.03 + wide.y, 0.0, abs(p.y - 0.15)); wall *= 1.0 + ledge * 0.35 + lip * 0.5; wall *= 1.0 - 0.45 * smoothstep(0.55, 0.0, cell.y - p.y) * step(0.05, ledge + 1.0);
            // Light on it: a little sky from above, and what the street sends up.
            float pool = texture2D(uNoise, vec2(vPlace.x + vPlace.z, vPlace.y * 0.6) * 0.021 + seed * 0.07).r; vec3 wash = vWash * (exp(-y * 0.075) * 1.1 + 0.05) * smoothstep(0.34, 0.66, pool); wash = mix(vec3(dot(wash, vec3(0.45, 0.45, 0.10))), wash, 0.62);
            float sky = 0.55 + 0.45 * n.z; c = wall * (air * 11.0 * sky + wash * 5.0 + uFlash * vec3(0.5, 0.6, 0.8));
            // Which rooms still have power.
            float group = style > 0.5 && style < 2.5 ? hs(vec2(floor(id.x / 4.0) + seed, id.y)) : hs(id + seed), pane = hs(id * 1.7 + seed + 3.0), reach = uWave.z - distance(vPlace.xz, uWave.xy) - vPlace.y * 0.3 - pane * 14.0;
            float lit = step(1.0 - vOwn.z - uWave.w * smoothstep(0.0, 4.0, reach), group * 0.85 + pane * 0.15); lit *= 0.80 + 0.20 * sin(uTime * (0.6 + pane) + pane * 60.0) * step(0.8, pane); lit += exp(-abs(reach - 1.5) * 0.5) * 0.7 * step(0.0, uWave.z) * step(0.45, pane) * uWave.w * 4.0;
            float warm = hs(vec2(seed + 5.0, floor(id.y / 3.0) + floor(id.x / 5.0))); vec3 hue = mix(vec3(1.35, 0.74, 0.30), vec3(1.15, 0.88, 0.58), hs(id + 9.0)); hue = mix(hue, vec3(0.50, 1.00, 1.02), step(0.86, warm));
            float blind = step(0.62, hs(id + seed + 21.0)) * smoothstep(open.y + (open.w - open.y) * (0.75 * hs(id + 5.0)) - 0.02, open.y + (open.w - open.y) * (0.75 * hs(id + 5.0)) + 0.02, p.y);
            vec3 span = vec3(style > 0.5 && style < 2.5 ? cell.x * 2.0 : cell.x, cell.y - 0.2, 3.6); vec2 q = vec2(style > 0.5 && style < 2.5 ? mod(x, span.x) : p.x, max(p.y - 0.15, 0.0));
            float away = smoothstep(0.10, 0.34, px); vec3 seen = vec3(0.0);
            if (away < 1.0 && lit > 0.02) { seen = room(q, span, d, floor(q.x * 0.0) + hs(id + seed) * 40.0, hue, lit); seen = mix(seen, hue * lit * 0.34 * (0.8 + 0.2 * sin(p.y * 60.0) * (1.0 - away)), blind); }
            seen = mix(seen, hue * lit * mix(0.36, 0.42, blind), away);
            // The glass in front of it: the sky, bent a little differently in every pane, and rain on it.
            vec3 r = reflect(e, normalize(n + (vec3(hs(id + 1.0), hs(id + 2.0), hs(id + 3.0)) - 0.5) * 0.05)); float shine = 0.05 + 0.95 * pow(1.0 - max(dot(-e, n), 0.0), 4.0);
            vec3 mirror = air * (1.3 + 3.0 * smoothstep(-0.05, 0.5, r.y)) + vWash * 0.30 * smoothstep(0.35, -0.10, r.y) * smoothstep(0.4, 0.7, texture2D(uNoise, r.xz * 0.35 + r.y * 0.2 + seed * 0.1).r);
            vec3 glass = vec3(0.003, 0.004, 0.005) + seen * 1.25 + mirror * (shine + (style > 1.5 && style < 2.5 ? 0.20 : 0.06)); glass *= step(0.05, hs(id + seed + 31.0)) * 0.85 + 0.15; // some have been broken
            float bar = style > 0.5 && style < 1.5 ? smoothstep(0.05 + wide.x, 0.03, abs(mod(p.x, 1.0) - 0.0)) : style < 0.5 ? smoothstep(0.035 + wide.x, 0.02, abs(p.x - 1.35)) : 0.0; glass *= 1.0 - bar * 0.85 * (1.0 - away);
            c = mix(c, glass, hole); mist.a *= 1.0 - 0.42 * hole * clamp(lit, 0.0, 1.0);
          }
          c = mix(c, mist.rgb, mist.a);
          float up = smoothstep(uCloud - 26.0, uCloud + 14.0, vPlace.y + (texture2D(uNoise, vPlace.xz * 0.006 + uTime * 0.004).r - 0.5) * 26.0); c = mix(c, air * (1.5 + uFlash * 6.0), up);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }), list.length)
    list.forEach((t, i) => this.mesh.setMatrixAt(i, t.m))
    this.mesh.computeBoundingSphere()
    this.mesh.castShadow = this.mesh.receiveShadow = false
  }
}

export interface Pane { m: THREE.Matrix4; w: number; h: number; deep?: number; hue?: THREE.ColorRepresentation; level?: number; /** 0 a room, 1 a blind, 2 a shop with shelves. */ kind?: 0 | 1 | 2 }
/** Windows close enough to look into. Each has a level of its own, so lights can be switched. */
export class Panes {
  readonly mesh: THREE.InstancedMesh
  readonly level: Float32Array
  private attribute: THREE.InstancedBufferAttribute
  constructor(list: Pane[]) {
    const g = new THREE.PlaneGeometry(1, 1), own = new Float32Array(list.length * 4), hue = new Float32Array(list.length * 4), c = new THREE.Color(), r = rng(list.length + 5)
    this.level = new Float32Array(list.map((p) => p.level ?? 0))
    list.forEach((p, i) => { own.set([p.w, p.h, p.deep ?? 3, Math.floor(r() * 90)], i * 4); c.set(p.hue ?? 0xffc27a); hue.set([c.r, c.g, c.b, p.kind ?? 0], i * 4) })
    g.setAttribute('aOwn', new THREE.InstancedBufferAttribute(own, 4)); g.setAttribute('aHue', new THREE.InstancedBufferAttribute(hue, 4))
    g.setAttribute('aLevel', this.attribute = new THREE.InstancedBufferAttribute(this.level, 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute)
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: { ...world, uFlash: flash },
      vertexShader: 'attribute vec4 aOwn, aHue; attribute float aLevel; varying vec2 vAt; varying vec3 vPlace, vN, vT; varying vec4 vOwn, vHue; varying float vLevel; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position.x * aOwn.x, position.y * aOwn.y, 0.0, 1.0); vPlace = w.xyz; vAt = (position.xy + 0.5) * aOwn.xy; vN = mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0); vT = mat3(instanceMatrix) * vec3(1.0, 0.0, 0.0); vOwn = aOwn; vHue = aHue; vLevel = aLevel; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */ `${fogGlsl} ${hashGlsl} ${roomGlsl} varying vec2 vAt; varying vec3 vPlace, vN, vT; varying vec4 vOwn, vHue; varying float vLevel; uniform float uFlash;
        void main() {
          vec4 mist = fogAt(vPlace); vec3 e = normalize(vPlace - cameraPosition), n = normalize(vN), t = normalize(vT);
          // Drops on the glass, and the tracks they leave, bend what is behind it.
          vec2 k = vAt * vec2(9.0, 1.3); float lane = floor(k.x), slide = fract(k.y + uTime * (0.10 + 0.25 * hs(vec2(lane, vOwn.w))) + hs(vec2(lane, 4.0)) * 9.0), track = step(0.62, hs(vec2(lane, vOwn.w + 7.0))) * smoothstep(0.5, 0.0, abs(fract(k.x) - 0.5 + 0.18 * sin(vAt.y * 7.0 + lane))) * smoothstep(0.0, 0.7, slide) * step(0.01, slide);
          vec2 g = vAt * 15.0, cell = floor(g); float r = hs(cell + vOwn.w); vec2 off = fract(g) - 0.5 - (vec2(r, hs(cell + 3.0)) - 0.5) * 0.6; float bead = step(0.55, r) * smoothstep(0.20 * r, 0.10 * r, length(off));
          vec3 d = normalize(vec3(dot(e, t) + track * 0.10 + off.x * bead * 1.2, e.y + off.y * bead * 1.6, max(-dot(e, n), 0.05)));
          vec3 c = vec3(0.004, 0.005, 0.006); float on = vLevel;
          if (on > 0.004) {
            if (vHue.w > 0.5 && vHue.w < 1.5) c += vHue.rgb * on * (0.40 + 0.14 * step(0.5, fract(vAt.y * 9.0))) * (0.55 + 0.45 * smoothstep(0.0, vOwn.y, vAt.y));
            else c += room(vAt, vec3(vOwn.xy, vOwn.z), d, vOwn.w, vHue.rgb, on * 1.5);
            if (vHue.w > 1.5) { float z = vOwn.z * 0.34 / d.z; vec2 q = vAt + d.xy * z; if (q.x > 0.0 && q.x < vOwn.x && q.y < vOwn.y * 0.82) { float shelf = step(fract(q.y / 0.52), 0.07), thing = hs(vec2(floor(q.x / 0.15), floor(q.y / 0.52) + vOwn.w)), high = 0.18 + thing * 0.62, f = fract(q.y / 0.52); if (shelf > 0.5) c *= 0.30; else if (f < high && thing > 0.22) c = mix(c, vHue.rgb * mix(vec3(0.9, 0.35, 0.2), vec3(0.3, 0.6, 0.55), fract(thing * 7.0)) * on * 0.30 * (0.5 + f), 0.85); } }
          }
          float shine = 0.06 + 0.94 * pow(1.0 - max(dot(-e, n), 0.0), 4.0); vec3 refl = reflect(e, n);
          c += uFogColor * (1.6 + 3.5 * smoothstep(-0.1, 0.5, refl.y) + uFlash * 6.0) * (shine + track * 0.25 + bead * 0.35);
          gl_FragColor = vec4(mix(c, mist.rgb, mist.a * (1.0 - 0.4 * clamp(on, 0.0, 1.0))), 1.0);
        }`,
    }), list.length)
    list.forEach((p, i) => this.mesh.setMatrixAt(i, p.m))
    this.mesh.computeBoundingSphere()
  }
  update() { this.attribute.needsUpdate = true }
}

/** The nearest lamps, for things too small to be lit one by one: rain, and the splashes it makes. */
export class LampLight {
  readonly uniforms = { uLampAt: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uLampHue: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) } }
  static glsl = /* glsl */ `uniform vec4 uLampAt[8]; uniform vec3 uLampHue[8];
    vec3 lamps(vec3 p) { vec3 c = vec3(0.0); for (int i = 0; i < 8; i++) { vec3 v = uLampAt[i].xyz - p; float d2 = dot(v, v), r = uLampAt[i].w; c += uLampHue[i] * smoothstep(r * r, 0.0, d2) / (0.6 + d2); } return c; }`
  update(all: readonly Lamp[], near: THREE.Vector3) {
    const list = all.filter((l) => l.power > 0.5).map((l) => ({ l, far: l.position.distanceTo(near) - l.range })).filter((x) => x.far < 14).sort((a, b) => a.far - b.far)
    for (let i = 0; i < 8; i++) {
      const l = list[i]?.l
      if (l) { this.uniforms.uLampAt.value[i]!.set(l.position.x, l.position.y, l.position.z, l.range); this.uniforms.uLampHue.value[i]!.set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.power * 0.055) } else this.uniforms.uLampHue.value[i]!.set(0, 0, 0)
    }
  }
}

/** A roof the rain does not get through: where its middle is, how far it reaches along and across, which way it is turned, and its height. */
export interface Cover { at: THREE.Vector3; half: [number, number]; turn: number }
const coverGlsl = /* glsl */ `uniform vec4 uCover[5]; uniform vec3 uCoverTurn[5];
  float dry(vec3 p) { float k = 0.0; for (int i = 0; i < 5; i++) { vec2 v = p.xz - uCover[i].xy, q = abs(vec2(v.x * uCoverTurn[i].x - v.y * uCoverTurn[i].y, v.x * uCoverTurn[i].y + v.y * uCoverTurn[i].x)); if (p.y < uCoverTurn[i].z && q.x < uCover[i].z && q.y < uCover[i].w) k = 1.0; } return k; }`
const coverUniforms = (covers: Cover[]) => ({
  uCover: { value: Array.from({ length: 5 }, (_, i) => { const c = covers[i]; return c ? new THREE.Vector4(c.at.x, c.at.z, c.half[0], c.half[1]) : new THREE.Vector4(0, 0, -1, -1) }) },
  uCoverTurn: { value: Array.from({ length: 5 }, (_, i) => { const c = covers[i]; return c ? new THREE.Vector3(Math.cos(c.turn), Math.sin(c.turn), c.at.y) : new THREE.Vector3(1, 0, -999) }) },
})

/** Rain, always around the camera. Every drop is lit by the lamps it falls past. */
export class Rain {
  readonly mesh: THREE.Mesh
  readonly level = { value: 0 }
  private centre = { value: new THREE.Vector3() }
  private pixel = { value: 0.001 }
  /** How far a roof reaches across the path. */
  cover(i: number, across: number) { ((this.mesh.material as THREE.ShaderMaterial).uniforms.uCover!.value as THREE.Vector4[])[i]!.w = across }
  constructor(count: number, light: LampLight, covers: Cover[]) {
    const g = new THREE.InstancedBufferGeometry(), r = rng(91), seed = new Float32Array(count * 4)
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3))
    for (let i = 0; i < count * 4; i++) seed[i] = r()
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = count
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...additive, side: THREE.DoubleSide, uniforms: { ...world, ...light.uniforms, ...coverUniforms(covers), uCentre: this.centre, uPixel: this.pixel, uLevel: this.level },
      vertexShader: /* glsl */ `attribute vec4 aSeed; uniform float uTime, uPixel, uLevel; uniform vec3 uCentre, uFogColor; varying vec3 vTint; varying vec2 vUv; ${LampLight.glsl} ${coverGlsl}
        void main() {
          vec3 box = vec3(36.0, 21.0, 30.0), v = vec3(-1.9, -15.0, 0.7) * (0.82 + 0.36 * aSeed.w), p = aSeed.xyz * box + v * uTime + vec3(sin(uTime * 0.4 + aSeed.x * 30.0) * 0.4, 0.0, 0.0);
          p = mod(p - uCentre + box * 0.5, box) - box * 0.5 + uCentre;
          vec4 a = viewMatrix * vec4(p, 1.0), b = viewMatrix * vec4(p - v * (0.020 + 0.016 * aSeed.w), 1.0); vec2 side = normalize(vec2(a.y - b.y, b.x - a.x));
          float far = -a.z, thin = 0.0055, wide = max(thin, far * uPixel * 0.62);
          vec4 m = mix(a, b, position.y); m.xy += side * position.x * wide * 2.0; gl_Position = projectionMatrix * m; vUv = vec2(position.x * 2.0, position.y);
          float edge = smoothstep(18.0, 13.0, length((p - uCentre).xz)) * smoothstep(1.2, 4.0, far) * smoothstep(10.5, 8.0, abs(p.y - uCentre.y));
          vTint = (uFogColor * 3.4 + vec3(0.010, 0.013, 0.016) + lamps(p)) * edge * (thin / wide) * uLevel * (0.4 + 0.8 * aSeed.z);
          if (dry(p) > 0.5) gl_Position = vec4(0.0, 0.0, -9.0, 1.0);
        }`,
      fragmentShader: 'varying vec3 vTint; varying vec2 vUv; void main() { gl_FragColor = vec4(vTint * (1.0 - vUv.x * vUv.x) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.55, vUv.y) * 1.7, 1.0); }',
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 6
  }
  update(camera: THREE.PerspectiveCamera, centre: THREE.Vector3, height: number, level: number) {
    // In front of the robot as well as behind it: the box sits between it and the lens.
    this.centre.value.copy(centre).lerp(camera.position, 0.28).setY(centre.y + 4.5)
    this.pixel.value = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / height
    this.level.value = level
    this.mesh.visible = level > 0.01
  }
}

/** Where drops hit the ground: a crown of smaller drops, for a fifth of a second. */
export class Splashes {
  readonly mesh: THREE.Mesh
  private at: THREE.InstancedBufferAttribute
  private next: number[]
  constructor(private count: number, light: LampLight) {
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0], 3))
    g.setAttribute('aAt', this.at = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute); g.instanceCount = count
    this.next = Array.from({ length: count }, () => Math.random() * 0.4)
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...additive, uniforms: { ...world, ...light.uniforms },
      vertexShader: /* glsl */ `attribute vec4 aAt; uniform float uTime; uniform vec3 uFogColor; varying vec2 vUv; varying float vAge; varying vec3 vTint; ${LampLight.glsl}
        void main() { vAge = clamp((uTime - aAt.w) / 0.24, 0.0, 1.0); vUv = position.xy; float k = 0.7 + 0.8 * fract(aAt.w * 91.7); vec4 m = viewMatrix * vec4(aAt.xyz, 1.0); m.xy += position.xy * vec2(0.075, 0.105) * k; gl_Position = projectionMatrix * m; vTint = (uFogColor * 3.0 + 0.012 + lamps(aAt.xyz + vec3(0.0, 0.1, 0.0)) * 1.3) * step(vAge, 0.999); }`,
      fragmentShader: /* glsl */ `varying vec2 vUv; varying float vAge; varying vec3 vTint;
        void main() { float a = 0.0; for (int i = 0; i < 5; i++) { float f = float(i) - 2.0; vec2 p = vec2(f * 0.40 * vAge, (1.6 - abs(f) * 0.22) * vAge * (1.0 - vAge) * 2.2 + 0.05); a += smoothstep(0.13, 0.03, length((vUv - p) * vec2(1.0, 1.35))); } gl_FragColor = vec4(vTint * a * (1.0 - vAge) * 2.4, 1.0); }`,
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 6
  }
  /** `place` finds somewhere for the next drop to land, or nothing if it stays dry there. */
  update(time: number, dt: number, level: number, place: (out: THREE.Vector3) => boolean) {
    this.mesh.visible = level > 0.01
    if (!this.mesh.visible) return
    const a = this.at.array as Float32Array, p = new THREE.Vector3()
    for (let i = 0; i < this.count * level; i++) {
      if ((this.next[i]! -= dt) > 0) continue
      this.next[i] = 0.24 + Math.random() * 0.12
      if (place(p)) a.set([p.x, p.y, p.z, time], i * 4)
    }
    this.at.needsUpdate = true
  }
}

type P3 = readonly [number, number]
/** Signs of bent glass tube. Every sign has its own power, and some have a bad contact. */
export class Neon {
  private p: number[] = []; private n: number[] = []; private t: number[] = []; private index: number[] = []
  readonly power = { value: new Float32Array(40) }
  private count = 0
  mesh!: THREE.Mesh
  /** Lines in metres, in the plane of `m`. Returns the number of the sign. */
  add(m: THREE.Matrix4, lines: (readonly P3[])[], color: THREE.ColorRepresentation, r = 0.028, into?: number) {
    const id = into ?? this.count++, c = new THREE.Color(color), normal = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3()
    for (const l of lines) {
      const curve = new THREE.CurvePath<THREE.Vector3>(), q = l.map(([x, y]) => new THREE.Vector3(x, y, 0))
      for (let i = 1; i < q.length; i++) curve.add(new THREE.LineCurve3(q[i - 1]!, q[i]!))
      const g = new THREE.TubeGeometry(curve, Math.max(2, (q.length - 1) * 3), r, 6, false), base = this.p.length / 3, a = g.getAttribute('position'), b = g.getAttribute('normal')
      for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(b, i).applyMatrix3(normal).normalize(); this.n.push(v.x, v.y, v.z); this.t.push(c.r, c.g, c.b, id) }
      for (const i of g.index!.array) this.index.push(base + i)
      g.dispose()
    }
    return id
  }
  build() {
    const g = new THREE.BufferGeometry()
    for (const [name, data, size] of [['position', this.p, 3], ['normal', this.n, 3], ['aTint', this.t, 4]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
    g.setIndex(this.index)
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...world, uPower: this.power },
      vertexShader: 'attribute vec4 aTint; uniform float uPower[40]; varying vec3 vTint, vN, vPlace; varying float vOn; void main() { vTint = aTint.rgb; vOn = uPower[int(aTint.w + 0.5)]; vN = normal; vPlace = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }',
      fragmentShader: `${fogGlsl} varying vec3 vTint, vN, vPlace; varying float vOn; void main() { vec3 e = normalize(cameraPosition - vPlace); float f = max(dot(normalize(vN), e), 0.0); vec4 m = fogAt(vPlace); vec3 dead = vec3(0.035, 0.038, 0.042) * (uFogColor * 12.0 + 0.4) + uFogColor * pow(1.0 - f, 3.0) * 3.0; vec3 live = vTint * 4.6 + vec3(1.0, 0.92, 0.85) * dot(vTint, vec3(0.5)) * f * f * 2.6; gl_FragColor = vec4(mix(dead, m.rgb, m.a) + live * vOn * (1.0 - m.a * 0.7), 1.0); }`,
    }))
    return this.mesh
  }
}
/** Shapes for signs. The writing belongs to nobody: it only looks as if it had once meant something. */
export const glyphs = (seed: number, count: number, size: number, down = true): P3[][] => {
  const r = rng(seed), out: P3[][] = []
  for (let k = 0; k < count; k++) {
    const x = down ? 0 : (k - (count - 1) / 2) * size * 1.25, y = down ? ((count - 1) / 2 - k) * size * 1.25 : 0, h = size / 2, at = (a: number, b: number): P3 => [x + a * h, y + b * h]
    const parts: (() => P3[])[] = [
      () => [at(-0.8, 0.8), at(0.8, 0.8)], () => [at(-0.8, 0), at(0.8, 0)], () => [at(-0.8, -0.8), at(0.8, -0.8)], () => [at(0, 0.95), at(0, -0.95)], () => [at(-0.75, 0.8), at(-0.75, -0.8)], () => [at(0.75, 0.8), at(0.75, -0.6), at(0.45, -0.85)],
      () => [at(-0.1, 0), at(-0.8, -0.9)], () => [at(0.1, 0), at(0.8, -0.9)], () => [at(-0.45, 0.4), at(0.45, 0.4), at(0.45, -0.35), at(-0.45, -0.35), at(-0.45, 0.4)], () => [at(-0.35, 1), at(-0.6, 0.55)],
    ]
    const pick = new Set<number>([Math.floor(r() * 3), 3 + Math.floor(r() * 3)])
    while (pick.size < 4) pick.add(Math.floor(r() * parts.length))
    for (const i of pick) out.push(parts[i]!())
  }
  return out
}
const arc = (x: number, y: number, r: number, a: number, b: number, n = 12): P3[] => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [x + Math.cos(t) * r, y + Math.sin(t) * r] })
export const pictures = {
  umbrella: (s: number): P3[][] => [arc(0, 0, s, 0, Math.PI, 16), [[-s, 0], [s, 0]], arc(0, 0, s * 0.45, 0, Math.PI, 10), [[0, s * 1.12], [0, -s * 0.75], ...arc(s * 0.18, -s * 0.75, s * 0.18, Math.PI, TAU, 6)]],
  bowl: (s: number): P3[][] => [[...arc(0, 0, s, Math.PI, TAU, 14), [-s, 0]], [[-s * 0.4, -s * 1.08], [s * 0.4, -s * 1.08]], ...[-0.45, 0, 0.45].map((x) => Array.from({ length: 9 }, (_, i): P3 => [x * s + Math.sin(i * 0.9) * s * 0.10, s * (0.22 + i * 0.09)])), [[s * 0.15, s * 0.05], [s * 1.15, s * 0.95]], [[s * 0.35, s * 0.05], [s * 1.3, s * 0.8]]],
  fish: (s: number): P3[][] => [[...arc(0, -s * 0.72, s * 1.05, Math.PI * 0.80, Math.PI * 0.20, 12), ...arc(0, s * 0.52, s * 1.05, -Math.PI * 0.20, -Math.PI * 0.80, 12), [-s * 0.86, -s * 0.1]], [[-s * 0.82, 0], [-s * 1.45, s * 0.42], [-s * 1.25, 0], [-s * 1.45, -s * 0.45], [-s * 0.82, -s * 0.12]], arc(s * 0.48, 0, s * 0.07, 0, TAU, 8), arc(s * 0.1, -s * 0.1, s * 0.3, -0.8, 0.8, 6)],
  key: (s: number): P3[][] => [arc(-s * 0.6, 0, s * 0.42, 0, TAU, 14), arc(-s * 0.6, 0, s * 0.16, 0, TAU, 8), [[-s * 0.18, 0], [s, 0], [s, -s * 0.35]], [[s * 0.65, 0], [s * 0.65, -s * 0.28]]],
  drop: (s: number): P3[][] => [[[0, s], ...arc(0, -s * 0.25, s * 0.62, Math.PI * 0.12, -Math.PI * 1.12, 16), [0, s]], arc(0, -s * 0.25, s * 0.36, -Math.PI * 0.45, -Math.PI * 0.05, 6)],
  arrow: (s: number): P3[][] => [[[-s, 0], [s, 0]], [[s * 0.45, s * 0.5], [s, 0], [s * 0.45, -s * 0.5]]],
  frame: (w: number, h: number): P3[][] => [[[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2]]],
}

/** An advertisement as tall as a house, made of light. Its projector is failing: slices slip, bands go missing. */
export function projection(parts: readonly THREE.BufferGeometry[], tint: THREE.ColorRepresentation) {
  const power = { value: 1 }, group = new THREE.Group(), uniforms = { ...world, uPower: power, uTint: { value: new THREE.Color(tint) } }
  const vertexShader = /* glsl */ `uniform float uTime, uPower; varying vec3 vN, vPlace; varying float vY; float h1(float x) { return fract(sin(x * 91.7) * 4371.3); }
    void main() { vY = position.y; vec3 p = position; float row = floor(p.y * 9.0), beat = floor(uTime * 7.0), bad = step(0.955 - (1.0 - uPower) * 0.3, h1(row + beat * 3.7)); p.x += bad * (h1(row + beat) - 0.5) * 0.30; vec4 w = modelMatrix * vec4(p, 1.0); vPlace = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`
  const depth = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }', colorWrite: false })
  const light = new THREE.ShaderMaterial({
    ...additive, uniforms, vertexShader, depthFunc: THREE.LessEqualDepth,
    fragmentShader: /* glsl */ `${fogGlsl} varying vec3 vN, vPlace; varying float vY; uniform float uPower; uniform vec3 uTint; float h1(float x) { return fract(sin(x * 91.7) * 4371.3); }
      void main() {
        vec3 e = normalize(cameraPosition - vPlace); float f = abs(dot(normalize(vN), e)), rim = pow(1.0 - f, 1.7), t = uTime;
        float line = 0.62 + 0.38 * sin(vPlace.y * 21.0 - t * 5.0) * smoothstep(0.16, 0.05, fwidth(vPlace.y)), roll = exp(-abs(fract(vY * 0.55 - t * 0.13) - 0.5) * 14.0);
        float gone = step(0.12, texture2D(uNoise, vec2(vY * 0.19, floor(t * 3.0) * 0.13)).r - 0.22) * (1.0 - 0.8 * step(0.93, h1(floor(vY * 5.0) + floor(t * 1.7) * 5.0)));
        float up = max(dot(normalize(vN), normalize(vec3(-0.4, 0.7, 0.6))), 0.0), k = 0.10 + rim * 0.95 + up * 0.20 + roll * 0.35;
        gl_FragColor = vec4(uTint * k * line * gone * uPower * (0.94 + 0.06 * sin(t * 47.0)) * (1.0 - fogAt(vPlace).a * 0.55), 1.0);
      }`,
  })
  for (const g of parts) for (const [m, order] of [[depth, 4], [light, 5]] as const) { const k = new THREE.Mesh(g, m); k.renderOrder = order; group.add(k) }
  return { group, power }
}

/** A wall of light that has lost some of its tiles. It shows pictures only: a sun over water, a fish, rain on a pond. */
export function hoarding(w: number, h: number, kind: 0 | 1 | 2, seed = 1) {
  const power = { value: 1 }, mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
    uniforms: { ...world, uPower: power, uKind: { value: kind }, uSeed: { value: seed }, uSize: { value: new THREE.Vector2(w, h) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vPlace; void main() { vUv = uv; vec4 p = modelMatrix * vec4(position, 1.0); vPlace = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: /* glsl */ `${fogGlsl} ${hashGlsl} varying vec2 vUv; varying vec3 vPlace; uniform float uPower, uKind, uSeed; uniform vec2 uSize;
      const vec3 CORAL = vec3(2.3, 0.46, 0.24), AMBER = vec3(2.2, 1.10, 0.32), TEAL = vec3(0.14, 0.85, 0.92), DEEP = vec3(0.02, 0.09, 0.14);
      vec3 sun(vec2 p, float t) { vec3 c = mix(DEEP, CORAL * 0.20, smoothstep(0.1, 0.9, p.y)); float d = length(p - vec2(uSize.x / uSize.y * 0.5, 0.55)), cut = step(0.32 * clamp(0.75 - p.y, 0.0, 1.0) * 2.2, fract(p.y * 17.0 - t * 0.25)); c = mix(c, mix(CORAL, AMBER, smoothstep(0.25, 0.85, p.y)), smoothstep(0.302, 0.292, d) * max(cut, step(0.55, p.y))); c += CORAL * 0.25 * exp(-d * 4.0);
        for (int i = 0; i < 4; i++) { float f = float(i), y = 0.36 - f * 0.085 + 0.028 * sin(p.x * (5.0 + f * 1.7) + t * (0.6 + f * 0.25) + f * 2.0); c = mix(c, mix(TEAL * 0.55, DEEP, f / 3.6), smoothstep(y + 0.006, y - 0.006, p.y)); c += TEAL * 0.6 * smoothstep(0.012, 0.0, abs(p.y - y)); } return c; }
      vec3 fish(vec2 p, float t) { vec3 c = mix(DEEP * 0.6, TEAL * 0.22, p.y); float a = uSize.x / uSize.y;
        for (int i = 0; i < 3; i++) { float f = float(i), dir = i == 1 ? -1.0 : 1.0, x = fract(t * (0.035 + f * 0.012) + f * 0.37) * (a + 1.4) - 0.7; if (dir < 0.0) x = a - x; vec2 q = (p - vec2(x, 0.25 + f * 0.26 + 0.04 * sin(t * 0.7 + f))) * vec2(dir, 1.0) / (0.75 + 0.35 * f); q.y += 0.03 * sin(q.x * 9.0 - t * 4.0) * smoothstep(0.2, -0.4, q.x);
          float body = length(vec2(q.x * 0.42, q.y * (1.0 + 0.35 * smoothstep(0.0, 0.3, q.x)))) - 0.105, tail = max(abs(q.y) - (-0.22 - q.x) * 0.75, max(q.x + 0.20, -0.42 - q.x)), fin = max(abs(q.x + 0.03 + q.y * 0.6) - 0.07, abs(q.y - 0.12) - 0.06), d = min(body, min(tail, fin)); vec3 skin = mix(CORAL, AMBER, smoothstep(-0.05, 0.10, q.y + 0.05 * sin(q.x * 22.0))); skin *= 0.65 + 0.35 * step(0.35, fract(q.x * 14.0 + floor(q.y * 22.0) * 0.5)); c = mix(c, skin, smoothstep(0.006, -0.006, d)); c += CORAL * 0.2 * exp(-max(d, 0.0) * 16.0); c = mix(c, vec3(0.0), smoothstep(0.018, 0.012, length(q - vec2(0.17, 0.02)))); }
        return c + TEAL * 0.35 * smoothstep(0.62, 0.75, texture2D(uNoise, p * 0.5 + vec2(t * 0.02, -t * 0.013)).r); }
      vec3 pond(vec2 p, float t) { vec3 c = DEEP * 1.4; for (int i = 0; i < 7; i++) { float f = float(i), age = fract(t * 0.22 + hs(vec2(f, 1.0))), n = floor(t * 0.22 + hs(vec2(f, 1.0))); vec2 at = vec2(hs(vec2(f, n)) * uSize.x / uSize.y, hs(vec2(n, f + 3.0))); float d = length(p - at); c += mix(TEAL, AMBER, step(0.7, hs(vec2(f, n + 5.0)))) * (smoothstep(0.016, 0.0, abs(d - age * 0.42)) + 0.6 * smoothstep(0.012, 0.0, abs(d - age * 0.28))) * (1.0 - age); } return c; }
      void main() {
        float t = uTime + uSeed * 31.0; vec2 grid = vec2(floor(uSize.x / 0.95 + 0.5), floor(uSize.y / 0.95 + 0.5)), tile = floor(vUv * grid), f = fract(vUv * grid); float r = hs(tile + uSeed * 7.0);
        vec2 uv = vUv; float slip = step(0.94, hs(vec2(tile.y, floor(t * 5.0)))); uv.x = fract(uv.x + slip * (hs(vec2(tile.y, floor(t * 9.0))) - 0.5) * 0.3); float stuck = step(0.86, r); vec2 p = vec2(uv.x * uSize.x / uSize.y, uv.y); float when = mix(t, 40.0 + r * 60.0, stuck);
        vec3 c = uKind < 0.5 ? sun(p, when) : uKind < 1.5 ? fish(p, when) : pond(p, when);
        float dead = step(0.075, fract(r * 13.7)) * (0.35 + 0.65 * step(0.10, fract(r * 5.3 + floor(t * 0.7) * 0.37 * step(0.9, fract(r * 3.1))))); c *= dead; c = mix(c, vec3(dot(c, vec3(0.3, 0.6, 0.1))) * vec3(0.4, 1.0, 1.1), step(0.93, fract(r * 23.1)) * 0.8);
        vec2 px = vUv * uSize * 28.0; float fine = smoothstep(0.55, 0.15, max(fwidth(px.x), fwidth(px.y))), dotted = mix(1.0, smoothstep(0.52, 0.28, length(fract(px) - 0.5)) * 1.7, fine), seam = smoothstep(0.0, 0.02, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
        c = c * dotted * uPower * (0.95 + 0.05 * sin(t * 39.0)) * seam + vec3(0.006, 0.007, 0.008); vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a * 0.72), 1.0);
      }`,
  }))
  return { mesh, power }
}

/** Night clouds, lit from below by a city that forgot to switch itself off. Far away, now and then, something flashes behind them. */
export function nightSky() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(700, 360), new THREE.ShaderMaterial({
    depthWrite: false, uniforms: { ...world, uFlash: flash },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `varying vec2 vUv; uniform sampler2D uNoise; uniform float uTime, uFlash; uniform vec3 uFogColor;
      void main() {
        vec2 p = vec2(vUv.x * 2.07, vUv.y); float up = smoothstep(0.36, 0.80, vUv.y), t = uTime * 0.0016;
        float a = texture2D(uNoise, p * vec2(1.5, 3.2) + vec2(t, 0.0)).r, b = texture2D(uNoise, p * vec2(3.4, 7.0) + vec2(t * 1.8, 0.2)).g, c = texture2D(uNoise, p * vec2(8.0, 15.0) + vec2(t * 2.6, 0.6)).b, k = a * 0.55 + b * 0.30 + c * 0.15;
        vec3 low = uFogColor * 1.75, high = uFogColor * 1.05; vec3 s = mix(low, high, up) * (0.62 + 0.95 * smoothstep(0.34, 0.66, k));
        s += vec3(0.052, 0.020, 0.010) * smoothstep(0.42, 0.70, a) * smoothstep(0.62, 0.36, vUv.y) * 1.2;
        s += vec3(0.10, 0.14, 0.20) * uFlash * smoothstep(0.40, 0.62, k) * exp(-abs(vUv.x - 0.56) * 5.0);
        gl_FragColor = vec4(s, 1.0);
      }`,
  }))
  mesh.frustumCulled = false
  mesh.renderOrder = -10
  return mesh
}
/** Soft, slow and rare: nothing that could hurt anyone's eyes. */
export const lightning = (time: number) => { const t = time % 23, one = (at: number, k: number) => k * smooth(at, at + 0.35, t) * smooth(at + 1.5, at + 0.5, t); return one(6, 0.55) + one(15.5, 0.35) }
