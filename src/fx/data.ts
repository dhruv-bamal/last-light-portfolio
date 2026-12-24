import * as THREE from 'three'
import { rng } from '../core/math'
import { fogGlsl, world } from '../engine/materials'

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const
const hashGlsl = 'float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }'
export const BLUE = 0x5fa4ff, GOLD = 0xffb04a

export interface Tower { m: THREE.Matrix4; w: number; h: number; d: number }
/**
 * Halls full of machines, drawn at once. Every face is a stack of units with their own little lights; from far away the lights melt into
 * a glow instead of flickering. Waves of waking light run through them from wherever they were started.
 */
export class Towers {
  readonly mesh: THREE.InstancedMesh
  /** Where a wave began (x, z), how far it has come, and how bright everything is behind it. */
  readonly waves = [new THREE.Vector4(0, 0, -99, 0), new THREE.Vector4(0, 0, -99, 0)]
  readonly idle = { value: 0.10 }
  constructor(list: Tower[], seed = 1) {
    const g = new THREE.BoxGeometry(1, 1, 1), size = new Float32Array(list.length * 4), r = rng(seed)
    list.forEach((t, i) => size.set([t.w, t.h, t.d, r()], i * 4))
    g.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 4))
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: { ...world, uWave: { value: this.waves }, uIdle: this.idle },
      vertexShader: /* glsl */ `attribute vec4 aSize; varying vec2 vAt; varying vec3 vPlace, vFace; varying vec4 vOwn;
        void main() {
          vec3 p = position * aSize.xyz; vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0); vPlace = w.xyz; vFace = normal;
          vAt = vec2(abs(normal.x) > 0.5 ? p.z * sign(normal.x) + 40.0 : p.x + 20.0, abs(normal.y) > 0.5 ? p.z : w.y + 60.0); vOwn = vec4(aSize.w, aSize.y * 0.5 - p.y, instanceMatrix[3].xz);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `${fogGlsl} ${hashGlsl} varying vec2 vAt; varying vec3 vPlace, vFace; varying vec4 vOwn; uniform vec4 uWave[2]; uniform float uIdle;
        void main() {
          vec4 mist = fogAt(vPlace); float seed = floor(vOwn.x * 977.0) + (abs(vFace.x) > 0.5 ? 31.0 : 0.0), t = uTime;
          vec2 q = vAt, wide = fwidth(q); float px = max(wide.x, wide.y);
          // Cabinets side by side, and units one above the other.
          float col = floor(q.x / 0.86), fx = fract(q.x / 0.86) * 0.86, tall = 0.30, unit = floor(q.y / tall), fy = fract(q.y / tall) * tall;
          float kind = h1(vec2(col * 3.1 + seed, unit)), group = h1(vec2(col + seed * 1.7, floor(unit / 7.0)));
          float post = 1.0 - smoothstep(0.035, 0.035 + px, min(fx, 0.86 - fx)), gap = 1.0 - smoothstep(0.012, 0.012 + px, min(fy, tall - fy));
          float near = smoothstep(0.10, 0.02, px);
          vec3 metal = vec3(0.020, 0.026, 0.036) * (0.7 + 0.6 * kind * near) * (abs(vFace.x) > 0.5 ? 0.55 : 1.0);
          metal = mix(metal, vec3(0.050, 0.060, 0.074), post * 0.8) * (1.0 - gap * 0.7 * near);
          metal *= 0.8 + 0.6 * texture2D(uNoise, vPlace.xy * 0.21 + vPlace.zx * 0.13).g;
          if (vFace.y > 0.5) metal = vec3(0.045, 0.052, 0.062) * (0.6 + 0.8 * texture2D(uNoise, vPlace.xz * 0.35).r);
          vec3 c = metal * (uFogColor * 9.0 + 0.35);
          // Has the light come this far yet?
          float reach = 0.0, crest = 0.0;
          for (int i = 0; i < 2; i++) { float far = distance(vPlace.xz, uWave[i].xy) + abs(vPlace.y + 3.0) * 0.55 + vOwn.x * 7.0 + group * 3.0, d = uWave[i].z - far; reach = max(reach, uWave[i].w * smoothstep(0.0, 2.5, d)); crest += exp(-abs(d - 1.0) * 0.55) * step(0.0, uWave[i].z) * uWave[i].w; }
          float on = max(uIdle * step(0.72, group), reach);
          // The lights themselves: some units are full of them, some have a few, some only a bar.
          float full = step(0.62, kind), few = step(0.30, kind) * (1.0 - full), bar = step(kind, 0.055);
          vec2 cell = vec2(0.078, 0.10), id = floor(vec2(fx, fy) / cell), f = abs(fract(vec2(fx, fy) / cell) - 0.5);
          float r = h1(id + vec2(col * 13.0 + seed, unit * 7.0)), beat = floor(t * (1.0 + 5.0 * h1(vec2(unit, col + seed))) + r * 9.0);
          float lit = step(full > 0.5 ? 0.42 : 0.86, r) * (0.25 + 0.75 * step(0.32, h1(vec2(beat, r * 91.0)))) * (full + few);
          float dot_ = smoothstep(0.40, 0.40 - max(0.10, px * 7.0), f.x) * smoothstep(0.32, 0.32 - max(0.10, px * 7.0), f.y);
          float inside = step(0.07, fx) * step(fx, 0.79) * step(0.05, fy) * step(fy, 0.25);
          // Seen from far away: the same light, spread out, breathing instead of blinking.
          float away = smoothstep(0.030, 0.075, px), mass = (full * 0.20 + few * 0.045) * (0.55 + 0.9 * h1(vec2(col + seed, unit + floor(t * 1.4 + kind * 8.0))));
          float light = mix(lit * dot_ * inside, mass, away) * (1.0 - post);
          vec3 hue = mix(vec3(0.30, 0.86, 2.7), vec3(2.9, 1.25, 0.26), step(0.80, h1(vec2(unit * 1.3 + seed, floor(col * 0.5)))));
          hue = mix(hue, vec3(1.5, 1.9, 2.6), step(0.965, r) * (1.0 - away));
          float strip = bar * smoothstep(0.045 + px, 0.0, abs(fy - 0.15)) * step(0.10, fx) * step(fx, 0.76);
          c += (hue * light * 1.35 + vec3(0.35, 1.0, 3.0) * strip * 1.2) * step(abs(vFace.y), 0.5) * on * (1.0 + crest * 1.6);
          c += vec3(0.10, 0.26, 0.72) * crest * 0.35 * step(abs(vFace.y), 0.5) * (0.4 + kind);
          gl_FragColor = vec4(mix(c, mist.rgb, mist.a * (1.0 - 0.45 * clamp(light * on, 0.0, 1.0))), 1.0);
        }`,
    }), list.length)
    list.forEach((t, i) => this.mesh.setMatrixAt(i, t.m))
    this.mesh.computeBoundingSphere()
    this.mesh.castShadow = this.mesh.receiveShadow = false
  }
  /** Starts a wave of light at a place. */
  wake(i: 0 | 1, from: THREE.Vector3, level: number) { this.waves[i]!.set(from.x, from.z, 0, level) }
  update(dt: number, speed = 15) { for (const w of this.waves) if (w.z > -1) w.z = Math.min(400, w.z + dt * speed) }
}

export interface Line { points: THREE.Vector3[]; r: number; tint?: THREE.ColorRepresentation; /** Metres a second; negative runs back. */ speed?: number; /** Metres between two pulses. */ every?: number; soft?: number }
/** Cables and glass pipes with light running through them. One set shares its power. */
export class Lines {
  readonly mesh: THREE.Mesh
  readonly power = { value: 0 }
  /** How far along the light has come, in metres; far away means everywhere. */
  readonly front = { value: 999 }
  constructor(list: Line[], glass = 0, sides = 7) {
    const p: number[] = [], n: number[] = [], a: number[] = [], t: number[] = [], index: number[] = [], r = rng(list.length * 7 + 3)
    for (const l of list) {
      const curve = new THREE.CatmullRomCurve3(l.points, false, 'centripetal'), length = curve.getLength(), steps = Math.max(2, Math.min(160, Math.round(length / 0.45))), g = new THREE.TubeGeometry(curve, steps, l.r, sides, false), base = p.length / 3, tint = new THREE.Color(l.tint ?? BLUE), seed = r() * 50
      p.push(...(g.getAttribute('position').array as Float32Array)); n.push(...(g.getAttribute('normal').array as Float32Array))
      const uv = g.getAttribute('uv')
      for (let i = 0; i < uv.count; i++) { a.push(uv.getX(i) * length, l.speed ?? 5, l.every ?? 6, seed); t.push(tint.r, tint.g, tint.b, l.soft ?? 1) }
      for (const i of g.index!.array) index.push(base + i)
    }
    const g = new THREE.BufferGeometry()
    for (const [name, data, size] of [['position', p, 3], ['normal', n, 3], ['aRun', a, 4], ['aTint', t, 4]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
    g.setIndex(index)
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...world, uPower: this.power, uFront: this.front, uGlass: { value: glass } },
      vertexShader: 'attribute vec4 aRun, aTint; varying vec4 vRun, vTint; varying vec3 vPlace, vN; void main() { vRun = aRun; vTint = aTint; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vPlace = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */ `${fogGlsl} varying vec4 vRun, vTint; varying vec3 vPlace, vN; uniform float uPower, uFront, uGlass;
        void main() {
          vec3 e = normalize(cameraPosition - vPlace), n = normalize(vN); float face = max(dot(n, e), 0.0), rim = pow(1.0 - face, 3.0);
          float k = vRun.x / vRun.z - uTime * vRun.y / vRun.z + vRun.w; if (vRun.y < 0.0) k = -k;
          float c = 1.0 - fract(k), c2 = 1.0 - fract(k * 1.7 + 0.37); // a bright head with a long tail
          float run = exp(-c * vRun.z * 0.9 * vTint.a) * smoothstep(0.0, 0.03, c) + 0.55 * exp(-c2 * vRun.z * 1.4 * vTint.a) * smoothstep(0.0, 0.03, c2);
          float here = uPower * smoothstep(0.0, 1.5, uFront - vRun.x);
          vec3 dark = mix(vec3(0.016, 0.018, 0.022), vec3(0.020, 0.032, 0.048), uGlass) * (0.35 + 0.65 * (n.y * 0.5 + 0.5)) * (uFogColor * 12.0 + 0.5) + vec3(0.10, 0.16, 0.24) * rim * (0.35 + uGlass);
          vec3 light = vTint.rgb * (run * 5.2 + 0.16) * here * (0.45 + 0.55 * mix(1.0, face, uGlass));
          vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(dark, m.rgb, m.a) + light * (1.0 - m.a * 0.72), 1.0);
        }`,
    }))
    this.mesh.castShadow = false
  }
}

/** What is left of whatever is being computed: small squares of light on their way up. They fill the air around the camera. */
export class Bits {
  readonly points: THREE.Points
  readonly level = { value: 0 }
  private centre = new THREE.Vector3()
  private size = { value: 1 }
  constructor(count: number) {
    const r = rng(19), g = new THREE.BufferGeometry(), p = new Float32Array(count * 3), k = new Float32Array(count * 2)
    for (let i = 0; i < count; i++) { p.set([r() * 44, r() * 26, r() * 40], i * 3); k.set([r(), r()], i * 2) }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(k, 2))
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      ...additive, uniforms: { ...world, uLevel: this.level, uCentre: { value: this.centre }, uSize: this.size },
      vertexShader: /* glsl */ `attribute vec2 aSeed; uniform float uTime, uSize, uLevel; uniform vec3 uCentre; varying vec3 vTint;
        void main() {
          vec3 size = vec3(44.0, 26.0, 40.0), p = position; float gold = step(0.82, aSeed.y);
          p += vec3(sin(uTime * 0.17 + aSeed.x * 40.0) * 0.5, uTime * (0.18 + aSeed.x * aSeed.x * 0.9), cos(uTime * 0.13 + aSeed.y * 40.0) * 0.5);
          p = mod(p - uCentre + size * 0.5, size) - size * 0.5 + uCentre; vec4 m = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m;
          float edge = smoothstep(20.0, 12.0, length((p - uCentre).xz)) * smoothstep(13.0, 9.0, abs(p.y - uCentre.y)), blink = 0.55 + 0.45 * sin(uTime * (1.0 + aSeed.y * 4.0) + aSeed.x * 80.0);
          vTint = mix(vec3(0.34, 0.85, 2.2), vec3(2.3, 1.1, 0.30), gold) * uLevel * edge * blink * (0.25 + 0.75 * aSeed.x) * smoothstep(3.0, 9.0, -m.z);
          gl_PointSize = max(1.5, uSize * (0.018 + aSeed.y * 0.030) / -m.z);
        }`,
      fragmentShader: 'varying vec3 vTint; void main() { vec2 p = abs(gl_PointCoord - 0.5); gl_FragColor = vec4(vTint * smoothstep(0.5, 0.34, max(p.x, p.y)), 1.0); }',
    }))
    this.points.frustumCulled = false
    this.points.renderOrder = 6
  }
  update(camera: THREE.PerspectiveCamera, centre: THREE.Vector3, height: number, level: number) {
    this.centre.copy(centre).y += 3
    this.size.value = height / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    this.level.value = level
    this.points.visible = level > 0.01
  }
}

/** A lit sign or an old display. The picture holds blue writing in its red channel and golden writing in its green one. */
export function display(w: number, h: number, picture: THREE.Texture, o: { ink?: THREE.ColorRepresentation; accent?: THREE.ColorRepresentation; back?: number; seed?: number } = {}) {
  const power = { value: 0 }, level = { value: 1 }, mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
    uniforms: { ...world, uMap: { value: picture }, uPower: power, uLevel: level, uInk: { value: new THREE.Color(o.ink ?? 0x9cc8ff) }, uAccent: { value: new THREE.Color(o.accent ?? 0xffc070) }, uBack: { value: o.back ?? 1 }, uSeed: { value: o.seed ?? 0 }, uTall: { value: h } },
    vertexShader: 'varying vec2 vUv; varying vec3 vPlace, vN; void main() { vUv = uv; vN = mat3(modelMatrix) * normal; vec4 p = modelMatrix * vec4(position, 1.0); vPlace = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: /* glsl */ `${fogGlsl} ${hashGlsl} varying vec2 vUv; varying vec3 vPlace, vN; uniform sampler2D uMap; uniform vec3 uInk, uAccent; uniform float uPower, uLevel, uBack, uSeed, uTall;
      void main() {
        float t = uTime + uSeed * 9.0, wake = clamp(uPower, 0.0, 1.0), start = 1.0 - wake, row = 1.0 - vUv.y; vec2 uv = vUv;
        // While it warms up lines slip sideways, and the picture is written from the top.
        float slip = step(0.86 - start * 0.5, h1(vec2(floor(uv.y * 26.0), floor(t * 14.0)))) * start * step(0.001, uPower);
        uv.x += (h1(vec2(floor(t * 14.0), floor(uv.y * 26.0))) - 0.5) * slip * 0.12;
        float written = smoothstep(row - 0.02, row + 0.05, wake * 1.12), edge = exp(-abs(wake * 1.12 - row) * 26.0) * step(0.001, uPower) * step(wake, 0.96);
        vec4 s = texture2D(uMap, uv); vec4 soft = textureLod(uMap, uv, 4.5);
        float line = 0.86 + 0.14 * sin(vUv.y * uTall * 230.0) * smoothstep(0.02, 0.006, fwidth(vUv.y * uTall));
        vec3 ink = (uInk * (s.r * 1.75 + soft.r * 0.30) + uAccent * (s.g * 2.1 + soft.g * 0.34)) * line * written * (0.96 + 0.04 * sin(t * 33.0)) * uLevel;
        vec2 q = abs(vUv - 0.5) * 2.0; float glass = 1.0 - 0.6 * pow(max(q.x, q.y), 6.0);
        vec3 c = vec3(0.0055, 0.0085, 0.0135) * uBack * (1.0 + (1.0 - row) * 1.5) + uInk * 0.013 * wake * glass * uBack + ink * step(0.001, uPower) + uInk * edge * 0.5;
        vec3 e = normalize(cameraPosition - vPlace); c += vec3(0.05, 0.075, 0.11) * uBack * pow(1.0 - abs(dot(normalize(vN), e)), 3.0);
        vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a * (1.0 - 0.6 * clamp(s.r + s.g, 0.0, 1.0) * wake)), 1.0);
      }`,
  }))
  /** `power` switches it on, line by line; `level` only dims it. */
  return { mesh, power, level }
}

/** Thin glass: only its edges and what shines through it are seen. */
export const glass = (tint: THREE.ColorRepresentation = 0xa8ccff, power = { value: 0 }, warm: THREE.ColorRepresentation = GOLD) => new THREE.ShaderMaterial({
  ...additive, side: THREE.DoubleSide, uniforms: { ...world, uTint: { value: new THREE.Color(tint) }, uWarm: { value: new THREE.Color(warm) }, uPower: power },
  vertexShader: 'varying vec3 vN, vPlace; varying float vY; void main() { vY = position.y; vec4 p = vec4(position, 1.0); vec3 n = normal;\n#ifdef USE_INSTANCING\np = instanceMatrix * p; n = mat3(instanceMatrix) * n;\n#endif\nvec4 w = modelMatrix * p; vPlace = w.xyz; vN = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: /* glsl */ `${fogGlsl} varying vec3 vN, vPlace; varying float vY; uniform vec3 uTint, uWarm; uniform float uPower;
    void main() {
      vec3 e = normalize(cameraPosition - vPlace), n = normalize(vN); if (dot(n, e) < 0.0) n = -n; float rim = pow(1.0 - max(dot(n, e), 0.0), 2.6);
      vec3 from = normalize(vec3(-0.45, 0.62, 0.64)); float shine = pow(max(dot(reflect(-e, n), from), 0.0), 90.0) * 1.6 + smoothstep(0.86, 0.93, dot(n, normalize(vec3(-0.75, 0.05, 0.66)))) * 0.05;
      float smudge = 0.6 + 0.8 * texture2D(uNoise, vPlace.xy * 0.9).g;
      gl_FragColor = vec4((uTint * (rim * 0.34 + shine) * smudge + uWarm * uPower * (rim * 0.55 + 0.05)) * (1.0 - fogAt(vPlace).a), 1.0);
    }`,
})
