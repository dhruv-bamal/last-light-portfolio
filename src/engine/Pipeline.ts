import * as THREE from 'three'
import { noiseGlsl } from './glsl'

const vertexShader = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const head = 'precision highp float; varying vec2 vUv;\n'
const depthGlsl = /* glsl */ `
uniform sampler2D uDepth; uniform vec2 uClip; // near, far
float viewZ(vec2 uv) { float d = texture2D(uDepth, uv).x; return uClip.x * uClip.y / (uClip.y - d * (uClip.y - uClip.x)); }`

const shaders = {
  /** Contact shadow: how much of the hemisphere above each point is blocked nearby. */
  ao: /* glsl */ `${head}${depthGlsl}${noiseGlsl}
    uniform vec2 uTan, uTexel; uniform float uFrame;
    vec3 place(vec2 uv) { float z = viewZ(uv); return vec3((uv * 2.0 - 1.0) * uTan * z, -z); }
    void main() {
      vec3 p = place(vUv);
      if (-p.z > 60.0) { gl_FragColor = vec4(1.0); return; }
      vec3 l = p - place(vUv - vec2(uTexel.x, 0.0)), r = place(vUv + vec2(uTexel.x, 0.0)) - p, d = p - place(vUv - vec2(0.0, uTexel.y)), u = place(vUv + vec2(0.0, uTexel.y)) - p;
      vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
      float spin = h21(gl_FragCoord.xy) * 6.2831, sum = 0.0;
      const float REACH = 0.85;
      for (int i = 0; i < 12; i++) {
        float t = (float(i) + 0.5) / 12.0, a = spin + float(i) * 2.399963;
        vec2 at = vUv + vec2(cos(a), sin(a)) * sqrt(t) * REACH / (-p.z) / uTan * 0.5;
        vec3 v = place(at) - p; float len2 = dot(v, v), cosine = dot(v, n) / sqrt(len2 + 0.0001);
        sum += max(cosine - 0.10, 0.0) * smoothstep(REACH * REACH * 2.2, 0.0, len2);
      }
      gl_FragColor = vec4(vec3(clamp(1.0 - sum / 12.0 * 3.0, 0.0, 1.0)), 1.0);
    }`,
  aoBlur: /* glsl */ `${head}${depthGlsl}
    uniform sampler2D uMap; uniform vec2 uStep;
    void main() {
      float z = viewZ(vUv), sum = 0.0, all = 0.0;
      for (int i = -3; i <= 3; i++) { vec2 at = vUv + uStep * float(i) * 1.5; float w = exp(-abs(viewZ(at) - z) * 3.0) * (4.0 - abs(float(i))); sum += texture2D(uMap, at).r * w; all += w; }
      gl_FragColor = vec4(vec3(sum / all), 1.0);
    }`,
  resolve: /* glsl */ `${head}
    uniform sampler2D uMap, uAo; uniform float uAoAmount;
    void main() {
      vec3 c = max(texture2D(uMap, vUv).rgb, 0.0);
      float ao = mix(1.0, texture2D(uAo, vUv).r, uAoAmount), l = dot(c, vec3(0.3, 0.6, 0.1));
      gl_FragColor = vec4(min(c * mix(ao, 1.0, smoothstep(0.25, 1.4, l)), 60.0), 1.0); // lamps and screens are not shaded
    }`,
  /** Half-size colour with the blur each pixel should get: negative in front of the focus, positive behind it. */
  focus: /* glsl */ `${head}${depthGlsl}
    uniform sampler2D uMap; uniform vec4 uFocus; // distance, clear range in front, clear range behind, strength
    void main() {
      float z = viewZ(vUv), d = z - uFocus.x;
      float coc = d < 0.0 ? -smoothstep(uFocus.y, uFocus.y + 4.5, -d) : smoothstep(uFocus.z, uFocus.z + 60.0, d) * 0.26;
      gl_FragColor = vec4(min(texture2D(uMap, vUv).rgb, 12.0), coc * uFocus.w);
    }`,
  /** Spreads the blur of near objects over their surroundings, so silhouettes in front get soft edges. */
  near: /* glsl */ `${head}
    uniform sampler2D uMap; uniform vec2 uTexel;
    void main() { float m = 0.0; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) m = min(m, texture2D(uMap, vUv + vec2(float(x), float(y)) * uTexel * 3.2).a); gl_FragColor = vec4(-m, 0.0, 0.0, 1.0); }`,
  bokeh: /* glsl */ `${head}${noiseGlsl}
    uniform sampler2D uMap, uNear; uniform vec2 uTexel;
    void main() {
      vec4 centre = texture2D(uMap, vUv); float near = texture2D(uNear, vUv).r, size = max(max(centre.a, 0.0), near);
      if (size < 0.002 && centre.a > -0.002) { gl_FragColor = vec4(centre.rgb, 0.0); return; } // in focus, and most of every picture is
      vec3 sum = centre.rgb; float all = 1.0, cover = 0.0, spin = h21(gl_FragCoord.xy) * 1.2;
      for (int i = 1; i < 34; i++) {
        float t = sqrt(float(i) / 33.0), a = float(i) * 2.399963 + spin;
        vec4 s = texture2D(uMap, vUv + vec2(cos(a), sin(a)) * t * size * 17.0 * uTexel);
        float reaches = s.a < 0.0 ? smoothstep(t * size - 0.12, t * size + 0.02, -s.a) : smoothstep(0.0, 0.1, s.a + 0.02) * step(centre.a - 0.12, s.a + 0.001);
        float w = max(reaches, 0.001); sum += s.rgb * w; all += w; if (s.a < 0.0) cover += reaches;
      }
      gl_FragColor = vec4(sum / all, clamp(max(centre.a * 3.2, max(-centre.a * 3.0, cover / 33.0 * 2.6)), 0.0, 1.0));
    }`,
  down: /* glsl */ `${head}
    uniform sampler2D uMap; uniform vec2 uTexel; uniform float uFirst;
    vec3 tap(vec2 o) { vec3 c = texture2D(uMap, vUv + o * uTexel).rgb; return uFirst > 0.5 ? c / (1.0 + max(c.r, max(c.g, c.b)) * 0.12) : c; }
    void main() {
      vec3 c = tap(vec2(0.0)) * 0.125;
      c += (tap(vec2(-2, 2)) + tap(vec2(2, 2)) + tap(vec2(-2, -2)) + tap(vec2(2, -2))) * 0.03125;
      c += (tap(vec2(0, 2)) + tap(vec2(-2, 0)) + tap(vec2(2, 0)) + tap(vec2(0, -2))) * 0.0625;
      c += (tap(vec2(-1, 1)) + tap(vec2(1, 1)) + tap(vec2(-1, -1)) + tap(vec2(1, -1))) * 0.125;
      gl_FragColor = vec4(max(c, 0.0), 1.0);
    }`,
  up: /* glsl */ `${head}
    uniform sampler2D uMap, uAdd; uniform vec2 uTexel; uniform float uSpread;
    void main() {
      vec3 c = texture2D(uMap, vUv).rgb * 4.0; vec2 t = uTexel;
      c += (texture2D(uMap, vUv + vec2(t.x, 0)).rgb + texture2D(uMap, vUv - vec2(t.x, 0)).rgb + texture2D(uMap, vUv + vec2(0, t.y)).rgb + texture2D(uMap, vUv - vec2(0, t.y)).rgb) * 2.0;
      c += texture2D(uMap, vUv + t).rgb + texture2D(uMap, vUv - t).rgb + texture2D(uMap, vUv + vec2(t.x, -t.y)).rgb + texture2D(uMap, vUv + vec2(-t.x, t.y)).rgb;
      gl_FragColor = vec4(mix(texture2D(uAdd, vUv).rgb, c / 16.0, uSpread), 1.0);
    }`,
  final: /* glsl */ `${head}${noiseGlsl}
    uniform sampler2D uMap, uBloom, uBokeh; uniform vec2 uTexel;
    uniform float uTime, uBloomAmount, uBokehAmount, uExposure, uGrain, uVignette, uFringe, uFade, uGlitch;
    uniform vec3 uShadow, uLight, uFadeColor;
    vec3 film(vec3 c) { // ACES, fitted by Stephen Hill
      c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
      c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
      return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
    }
    vec3 scene(vec2 uv) { vec3 c = texture2D(uMap, uv).rgb; if (uBokehAmount > 0.0) { vec4 b = texture2D(uBokeh, uv); c = mix(c, b.rgb, b.a * uBokehAmount); } return c; }
    void main() {
      vec2 uv = vUv, off = uv - 0.5;
      if (uGlitch > 0.001) { // torn bands, for the boot and for respawning
        float row = floor(uv.y * 34.0 + floor(uTime * 11.0) * 3.0), k = h21(vec2(row, floor(uTime * 11.0)));
        uv.x += (k - 0.5) * step(1.0 - uGlitch * 0.6, h21(vec2(row, 7.0 + floor(uTime * 11.0)))) * 0.16 * uGlitch;
      }
      float edge = dot(off, off);
      vec2 split = off * edge * uFringe + vec2(uGlitch * 0.006, 0.0);
      vec3 c = vec3(scene(uv + split).r, scene(uv).g, scene(uv - split).b);
      c += texture2D(uBloom, uv).rgb * uBloomAmount;
      c *= uExposure * mix(1.0, smoothstep(1.05, 0.12, edge * 2.1), uVignette);
      c = film(c);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(c * uLight, c + uShadow * (1.0 - l) * (1.0 - l), 0.5 * (1.0 - l)); c = mix(vec3(l), c, 1.06);
      c = mix(c, uFadeColor, uFade);
      c = mix(c * 12.92, 1.055 * pow(max(c, 0.0031308), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      c += (h21(gl_FragCoord.xy + fract(uTime) * 917.0) - 0.5) * uGrain * (1.15 - l);
      gl_FragColor = vec4(c, 1.0);
    }`,
} as const
type Pass = keyof typeof shaders

export interface Look { samples: number; ao: boolean; bokeh: boolean; mirror: number; bloomLevels: number }

/** Renders the scene in high dynamic range and develops it like film. */
export class Pipeline {
  readonly grade = {
    exposure: 1.15, bloom: 0.15, vignette: 0.85, grain: 0.035, fringe: 0.012, fade: 0, glitch: 0,
    shadow: new THREE.Color(0.0, 0.012, 0.020), light: new THREE.Color(1.02, 1.0, 0.965), fadeColor: new THREE.Color(0, 0, 0),
    focus: 12, focusFront: 3.2, focusBack: 9, blur: 1,
  }
  private quad = new THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>(new THREE.PlaneGeometry(2, 2))
  private quadScene = new THREE.Scene()
  private flat = new THREE.Camera()
  private materials = {} as Record<Pass, THREE.ShaderMaterial>
  private main!: THREE.WebGLRenderTarget
  private lit!: THREE.WebGLRenderTarget
  private half: THREE.WebGLRenderTarget[] = []
  private ao: THREE.WebGLRenderTarget[] = []
  private nearMap!: THREE.WebGLRenderTarget
  private downs: THREE.WebGLRenderTarget[] = []
  private ups: THREE.WebGLRenderTarget[] = []
  private white: THREE.DataTexture
  mirror: THREE.WebGLRenderTarget | null = null
  private mirrorCamera = new THREE.PerspectiveCamera()
  /** The same formats as the picture and its mirror, in a few pixels. */
  private tiny: THREE.WebGLRenderTarget[] = []
  private width = 1
  private height = 1

  constructor(private renderer: THREE.WebGLRenderer, public look: Look) {
    this.quad.frustumCulled = false
    this.quadScene.add(this.quad)
    this.white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
    this.white.needsUpdate = true
    for (const name of Object.keys(shaders) as Pass[]) {
      const uniforms: Record<string, THREE.IUniform> = {}
      for (const [, type, list] of shaders[name].matchAll(/uniform (\w+) ([^;]+);/g)) {
        for (const u of list!.split(',')) uniforms[u.trim()] = { value: type === 'vec2' ? new THREE.Vector2() : type === 'vec3' ? new THREE.Vector3() : type === 'vec4' ? new THREE.Vector4() : type === 'float' ? 0 : null }
      }
      this.materials[name] = new THREE.ShaderMaterial({ vertexShader, fragmentShader: shaders[name], uniforms, depthTest: false, depthWrite: false })
    }
  }

  private target(w: number, h: number, type: THREE.TextureDataType = THREE.HalfFloatType, extra: THREE.RenderTargetOptions = {}) {
    return new THREE.WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...extra })
  }
  private free() {
    for (const t of [this.main, this.lit, this.nearMap, this.mirror, ...this.tiny, ...this.half, ...this.ao, ...this.downs, ...this.ups]) t?.dispose()
    this.main?.depthTexture?.dispose()
    this.tiny[0]?.depthTexture?.dispose()
  }
  resize(width: number, height: number, look = this.look) {
    this.free()
    this.look = look
    this.width = width
    this.height = height
    const depthTexture = new THREE.DepthTexture(width, height, THREE.UnsignedIntType)
    this.main = this.target(width, height, THREE.HalfFloatType, { depthBuffer: true, samples: look.samples, depthTexture })
    this.tiny = [this.target(4, 4, THREE.HalfFloatType, { depthBuffer: true, samples: look.samples, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }), ...(look.mirror ? [this.target(4, 4, THREE.HalfFloatType, { depthBuffer: true })] : [])]
    this.lit = this.target(width, height)
    this.half = look.bokeh ? [0, 1].map(() => this.target(width / 2, height / 2)) : []
    this.ao = look.ao ? [0, 1].map(() => this.target(width / 2, height / 2, THREE.UnsignedByteType)) : []
    this.nearMap = this.target(width / 16, height / 16, THREE.HalfFloatType)
    this.downs = []
    this.ups = []
    for (let i = 0; i < look.bloomLevels; i++) {
      const by = 2 ** (i + 1)
      this.downs.push(this.target(width / by, height / by))
      if (i < look.bloomLevels - 1) this.ups.push(this.target(width / by, height / by))
    }
    this.mirror = look.mirror ? this.target(width * look.mirror, height * look.mirror, THREE.HalfFloatType, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) : null
  }
  private pass(name: Pass, to: THREE.WebGLRenderTarget | null, set: Record<string, unknown>) {
    const m = this.materials[name]
    for (const [key, value] of Object.entries(set)) {
      const u = m.uniforms[key]!
      if (Array.isArray(value)) (u.value as THREE.Vector2).fromArray(value as number[])
      else if (value instanceof THREE.Color) (u.value as THREE.Vector3).set(value.r, value.g, value.b)
      else u.value = value
    }
    this.quad.material = m
    this.renderer.setRenderTarget(to)
    this.renderer.render(this.quadScene, this.flat)
  }
  private texel(t: THREE.WebGLRenderTarget) { return [1 / t.width, 1 / t.height] }

  /** Draws the world upside down through the floor at `y`, for wet floors to reflect. */
  renderMirror(scene: THREE.Scene, camera: THREE.PerspectiveCamera, y: number, hide: THREE.Object3D[]) {
    if (!this.mirror) return
    const m = this.mirrorCamera
    m.copy(camera, false)
    m.matrixAutoUpdate = false
    const flip = new THREE.Matrix4().makeTranslation(0, 2 * y, 0).multiply(new THREE.Matrix4().makeScale(1, -1, 1))
    // A mirrored camera has a left-handed basis; flipping its own y as well restores the winding, and the shader flips it back.
    m.matrixWorld.copy(flip).multiply(camera.matrixWorld).multiply(new THREE.Matrix4().makeScale(1, -1, 1))
    m.matrixWorldInverse.copy(m.matrixWorld).invert()
    m.matrixWorldAutoUpdate = false
    m.projectionMatrix.copy(camera.projectionMatrix)
    m.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
    // Clip everything below the floor by bending the near plane onto it (Lengyel's oblique projection).
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y + 0.02).applyMatrix4(m.matrixWorldInverse)
    const clip = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant), p = m.projectionMatrix.elements
    const q = new THREE.Vector4((Math.sign(clip.x) + p[8]!) / p[0]!, (Math.sign(clip.y) + p[9]!) / p[5]!, -1, (1 + p[10]!) / p[14]!)
    clip.multiplyScalar(2 / clip.dot(q))
    p[2] = clip.x; p[6] = clip.y; p[10] = clip.z + 1; p[14] = clip.w
    const hidden = hide.filter((o) => o.visible)
    for (const o of hidden) o.visible = false
    const r = this.renderer, shadows = r.shadowMap.autoUpdate, to = this.mirror
    // A floor never reaches above the horizon, so nothing further from the lower edge than that is ever looked up. Blurred and rippled lookups go a little further.
    const e = camera.matrixWorld.elements, ahead = Math.hypot(e[8]!, e[10]!), horizon = ahead < 0.01 ? 1 : ((-(e[4]! * e[8]! + e[6]! * e[10]!) / ahead ** 2) * camera.projectionMatrix.elements[5]!) * 0.5 + 0.5
    const from = Math.floor(THREE.MathUtils.clamp(1 - horizon - 0.12, 0, 0.9) * to.height)
    r.shadowMap.autoUpdate = false
    to.scissorTest = false
    r.setRenderTarget(to)
    r.clear()
    to.scissor.set(0, from, to.width, to.height - from)
    to.scissorTest = true
    r.setRenderTarget(to)
    r.autoClear = false
    r.render(scene, m)
    r.autoClear = true
    r.shadowMap.autoUpdate = shadows
    for (const o of hidden) o.visible = true
  }

  /** Draws into a few pixels nobody sees, so that the graphics card has everything ready. */
  rehearse(scene: THREE.Scene, camera: THREE.Camera) {
    const r = this.renderer
    for (const [i, to] of this.tiny.entries()) { const shadows = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = i === 0; r.setRenderTarget(to); r.render(scene, camera); r.shadowMap.autoUpdate = shadows }
    r.setRenderTarget(null)
  }
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, time: number) {
    const { grade: g, look } = this
    this.renderer.setRenderTarget(this.main)
    this.renderer.render(scene, camera)
    const uDepth = this.main.depthTexture, uClip = [camera.near, camera.far]
    if (look.ao) {
      const [a, b] = this.ao as [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget], tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      this.pass('ao', a, { uDepth, uClip, uTan: [tan * camera.aspect, tan], uTexel: [1 / this.width, 1 / this.height] })
      this.pass('aoBlur', b, { uDepth, uClip, uMap: a.texture, uStep: [1 / a.width, 0] })
      this.pass('aoBlur', a, { uDepth, uClip, uMap: b.texture, uStep: [0, 1 / a.height] })
    }
    this.pass('resolve', this.lit, { uMap: this.main.texture, uAo: look.ao ? this.ao[0]!.texture : this.white, uAoAmount: look.ao ? 0.9 : 0 })
    const bokeh = look.bokeh && g.blur > 0.01
    if (bokeh) {
      const [a, b] = this.half as [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget]
      this.pass('focus', a, { uDepth, uClip, uMap: this.lit.texture, uFocus: [g.focus, g.focusFront, g.focusBack, g.blur] })
      this.pass('near', this.nearMap, { uMap: a.texture, uTexel: this.texel(this.nearMap).map((v) => v / 3) })
      this.pass('bokeh', b, { uMap: a.texture, uNear: this.nearMap.texture, uTexel: this.texel(a) })
    }
    let from = this.lit
    for (const [i, to] of this.downs.entries()) {
      this.pass('down', to, { uMap: from.texture, uTexel: this.texel(from), uFirst: i ? 0 : 1 })
      from = to
    }
    for (let i = this.ups.length - 1; i >= 0; i--) {
      this.pass('up', this.ups[i]!, { uMap: from.texture, uAdd: this.downs[i]!.texture, uTexel: this.texel(from), uSpread: 0.68 })
      from = this.ups[i]!
    }
    this.pass('final', null, {
      uMap: this.lit.texture, uBloom: from.texture, uBokeh: bokeh ? this.half[1]!.texture : null, uBokehAmount: bokeh ? 1 : 0, uTime: time % 100,
      uBloomAmount: g.bloom, uExposure: g.exposure, uGrain: g.grain, uVignette: g.vignette, uFringe: g.fringe, uFade: g.fade, uGlitch: g.glitch,
      uShadow: g.shadow, uLight: g.light, uFadeColor: g.fadeColor,
    })
  }
  dispose() {
    this.free()
    for (const m of Object.values(this.materials)) m.dispose()
    this.quad.geometry.dispose()
    this.white.dispose()
  }
}
