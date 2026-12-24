import * as THREE from 'three'
import { type Materials, world } from '../engine/materials'
import { Batch, box, cable, circle, cylinder, lathe, plate, ring, sphere, tube } from '../world/geometry'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1))
const HALF = Math.PI / 2
/** Half the angle an eyelid covers. */
const LID = 0.80

/** The closed line a track runs along: the convex hull around its wheels, resampled into even steps. */
function trackLine(wheels: [x: number, y: number, r: number][], thick: number) {
  const points = wheels.flatMap(([x, y, r]) => circle(r + thick, 40, x, y)).sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o: number[], a: number[], b: number[]) => (a[0]! - o[0]!) * (b[1]! - o[1]!) - (a[1]! - o[1]!) * (b[0]! - o[0]!)
  const chain = (list: typeof points) => { const h: typeof points = []; for (const p of list) { while (h.length > 1 && cross(h[h.length - 2]!, h[h.length - 1]!, p) <= 0) h.pop(); h.push(p) } h.pop(); return h }
  const hull = [...chain(points), ...chain([...points].reverse())]
  const lengths = hull.map((p, i) => { const q = hull[(i + 1) % hull.length]!; return Math.hypot(q[0] - p[0], q[1] - p[1]) })
  const total = lengths.reduce((a, b) => a + b, 0)
  /** Position and direction at `u` metres along. */
  const sample = (u: number) => {
    let rest = ((u % total) + total) % total, i = 0
    while (rest > lengths[i]!) { rest -= lengths[i]!; i = (i + 1) % hull.length }
    const p = hull[i]!, q = hull[(i + 1) % hull.length]!, t = rest / (lengths[i]! || 1)
    return { x: p[0] + (q[0] - p[0]) * t, y: p[1] + (q[1] - p[1]) * t, angle: Math.atan2(q[1] - p[1], q[0] - p[0]) }
  }
  return { total, sample }
}
const WHEELS: [number, number, number][] = [[-0.36, 0.165, 0.125], [-0.17, 0.098, 0.078], [0.03, 0.098, 0.078], [0.22, 0.098, 0.078], [0.40, 0.20, 0.105]]
export const track = trackLine(WHEELS, 0.02)
export const LINKS = 34

/** A lens that looks back: rings of an iris that opens and closes around a pupil. */
export function eyeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uOpen: { value: 0.5 }, uPower: { value: 0 }, uTime: world.uTime, uTint: { value: new THREE.Color(1, 0.62, 0.24) }, uGaze: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vP; varying vec3 vN, vE; void main() { vP = position.xy; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vE = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
    fragmentShader: /* glsl */ `
      varying vec2 vP; varying vec3 vN, vE; uniform float uOpen, uPower, uTime; uniform vec3 uTint; uniform vec2 uGaze;
      void main() {
        vec2 p = vP - uGaze * 0.16; float r = length(p), a = atan(p.y, p.x);
        float pupil = mix(0.16, 0.46, uOpen);
        float blades = 0.78 + 0.22 * cos(a * 9.0 + r * 7.0), rings = 0.72 + 0.28 * cos(r * 46.0);
        float iris = smoothstep(pupil, pupil + 0.05, r) * smoothstep(0.90, 0.62, r) * blades * rings;
        float rim = smoothstep(0.045, 0.0, abs(r - pupil)) * 1.6 + smoothstep(0.03, 0.0, abs(r - 0.86)) * 0.35;
        float heart = smoothstep(0.075, 0.03, length(p)) * 1.4;
        vec3 c = uTint * (iris * 0.75 + rim + heart) * uPower * 1.25 + uTint * exp(-r * 2.4) * 0.35 * uPower;
        // Glass: a window's reflection high on the curve, and a cool edge.
        vec2 h = vP - vec2(-0.30, 0.36); float gleam = smoothstep(0.17, 0.12, length(h * vec2(1.0, 1.5)));
        c += vec3(0.75, 0.86, 0.92) * gleam * 0.50 + vec3(0.30, 0.42, 0.48) * pow(1.0 - max(dot(normalize(vN), normalize(vE)), 0.0), 3.0) * 0.6 + vec3(0.006, 0.008, 0.010);
        gl_FragColor = vec4(c, 1.0);
      }`,
  })
}
/** The light it carries: a filament that burns brighter with more charge. */
export function coreMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uPower: { value: 0 }, uCharge: { value: 1 }, uTime: world.uTime },
    vertexShader: 'varying vec3 vP; varying vec3 vN, vE; void main() { vP = position; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vE = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
    fragmentShader: /* glsl */ `
      varying vec3 vP; varying vec3 vN, vE; uniform float uPower, uCharge, uTime;
      void main() {
        float y = clamp(vP.y / 0.24 + 0.5, 0.0, 1.0), full = smoothstep(uCharge + 0.03, uCharge - 0.03, y);
        float coil = 0.55 + 0.45 * sin(vP.y * 190.0 + atan(vP.z, vP.x) + uTime * 2.0);
        float face = max(dot(normalize(vN), normalize(vE)), 0.0);
        vec3 c = mix(vec3(1.0, 0.36, 0.08), vec3(1.0, 0.80, 0.46), face * face) * (0.35 + coil * 0.9 + face * 1.2);
        gl_FragColor = vec4(c * uPower * mix(0.10, 2.3, full) + vec3(0.020, 0.013, 0.009), 1.0);
      }`,
  })
}
const hazeMaterial = (color: number, power: number) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uPower: { value: 0 }, uTint: { value: new THREE.Color(color) }, uTime: world.uTime, uScale: { value: power } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'varying vec2 vUv; uniform float uPower, uScale; uniform vec3 uTint; void main() { float r = length(vUv); gl_FragColor = vec4(uTint * uPower * uScale * (exp(-r * 5.0) * smoothstep(1.0, 0.55, r)), 1.0); }',
})

export interface RobotParts {
  root: THREE.Group; tilt: THREE.Group; pods: THREE.Group[]; wheels: THREE.Object3D[][]; links: THREE.InstancedMesh[]
  chassis: THREE.Group; torso: THREE.Group; core: THREE.Mesh; neck: THREE.Group; head: THREE.Group; ears: THREE.Group[]
  eyes: { mesh: THREE.Mesh; material: THREE.ShaderMaterial; upper: THREE.Object3D; lower: THREE.Object3D }[]
  arms: { shoulder: THREE.Group; elbow: THREE.Group; wrist: THREE.Group; fingers: THREE.Object3D[] }[]
  thrusters: { hinge: THREE.Group; ring: THREE.Group; glow: THREE.Mesh }[]
  coreMaterial: THREE.ShaderMaterial; halo: THREE.Mesh; lampAt: THREE.Object3D
}

/** Our own machine: a lamp-keeper. A lantern on tracks, one large eye and one small, and fins that say what it feels. Faces +x, about 1.3 m tall. */
export function buildRobot(materials: Materials): RobotParts {
  const part = (fill: (b: Batch) => void) => { const b = new Batch(materials.all); fill(b); return b.build() }
  const group = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g }
  const root = new THREE.Group(), tilt = group(root)

  // ── Tracks ──
  const pods: THREE.Group[] = [], wheels: THREE.Object3D[][] = [], links: THREE.InstancedMesh[] = []
  const link = box(0.069, 0.026, 0.19, 0.006), cleat = box(0.020, 0.022, 0.19, 0.005)
  cleat.translate(0, -0.020, 0)
  for (const side of [1, -1]) {
    const pod = group(tilt, 0, 0, side * 0.315)
    pods.push(pod)
    // A slab between the wheels, and a mudguard whose paint has mostly survived.
    pod.add(part((b) => {
      b.add('dark', plate([[-0.40, 0.10], [0.30, 0.055], [0.46, 0.19], [0.40, 0.255], [-0.38, 0.245]], 0.085), null)
      b.add('accent', plate([[-0.47, 0.315], [-0.42, 0.352], [0.42, 0.362], [0.555, 0.265], [0.535, 0.245], [0.41, 0.335], [-0.40, 0.326], [-0.455, 0.295]], 0.215, 0.006), at(0, 0.002, 0))
      for (const [x, y] of [[-0.27, 0.215], [-0.07, 0.20], [0.13, 0.20], [0.30, 0.225]] as const) b.add('steel', cylinder(0.017, 0.21, 10), at(x, y, 0, HALF))
      b.add('steel', box(0.30, 0.034, 0.012), at(-0.03, 0.17, side * 0.098, 0, 0, 0.02))
    }))
    wheels.push(WHEELS.map(([x, y, r], i) => {
      const w = group(pod, x, y, 0)
      w.add(part((b) => {
        b.add('dark', ring(r - 0.012, 0.024, 0.15, 22), at(0, 0, 0, HALF))
        b.add('steel', cylinder(r * 0.80, 0.045, 20, 0.008), at(0, 0, side * 0.055, HALF))
        b.add('steel', cylinder(r * 0.30, 0.062, 12, 0.006), at(0, 0, side * 0.060, HALF))
        const spokes = i === 0 || i === 4 ? 6 : 5
        for (let k = 0; k < spokes; k++) { const a = (k / spokes) * Math.PI * 2; b.add('dark', cylinder(r * 0.13, 0.012, 8, 0.003), at(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, side * 0.080, HALF)) }
      }))
      return w
    }))
    const mesh = new THREE.InstancedMesh(new Batch(materials.all).add('dark', link, null, { tint: 0x8a8580 }).add('dark', cleat, null, { tint: 0x8a8580 }).build().children.map((m) => (m as THREE.Mesh).geometry)[0]!, materials.all.dark, LINKS)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    pod.add(mesh)
    links.push(mesh)
  }

  // ── Hull ──
  const chassis = group(tilt, 0, 0.27, 0)
  chassis.add(part((b) => {
    b.add('dark', plate([[-0.34, -0.09], [0.30, -0.09], [0.38, 0.0], [0.33, 0.085], [-0.33, 0.085], [-0.38, 0.03]], 0.40, 0.014), null)
    b.add('enamel', plate([[-0.33, 0.0], [-0.30, 0.072], [0.27, 0.072], [0.335, 0.0], [0.27, -0.055], [-0.27, -0.055]], 0.425, 0.010), at(0, 0.022, 0))
    for (let k = 0; k < 5; k++) b.add('dark', box(0.012, 0.055, 0.44, 0.003), at(-0.20 + k * 0.030, 0.022, 0))
    b.add('steel', cylinder(0.155, 0.055, 26, 0.01), at(0.0, 0.11, 0))
    b.add('rubber', lathe([[0.120, 0.0], [0.140, 0.016], [0.118, 0.032], [0.140, 0.048], [0.118, 0.064], [0.138, 0.080], [0.115, 0.096]], 24), at(0, 0.125, 0))
    b.add('accent', box(0.026, 0.03, 0.18, 0.005), at(0.345, 0.03, 0))
    b.add('steel', tube([V(-0.30, 0.09, 0.14), V(-0.37, 0.15, 0.14), V(-0.34, 0.24, 0.10), V(-0.20, 0.26, 0.07)], 0.014, 8), null)
    b.add('rubber', tube([V(-0.28, 0.09, -0.12), V(-0.40, 0.17, -0.12), V(-0.33, 0.28, -0.10), V(-0.18, 0.30, -0.06)], 0.018, 8), null)
  }))

  // ── Lantern ──
  const torso = group(chassis, 0, 0.20, 0)
  torso.add(part((b) => {
    b.add('steel', lathe([[0, 0], [0.165, 0], [0.205, 0.022], [0.215, 0.040], [0.215, 0.066], [0.198, 0.080], [0.165, 0.080]], 34), null)
    b.add('enamel', lathe([[0.168, 0.375], [0.205, 0.378], [0.224, 0.394], [0.224, 0.428], [0.196, 0.462], [0.112, 0.496], [0, 0.500]], 34), null)
    b.add('accent', ring(0.219, 0.018, 0.018, 34), at(0, 0.436, 0))
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + 0.18
      b.add('steel', box(0.015, 0.31, 0.020, 0.004), at(Math.cos(a) * 0.199, 0.228, Math.sin(a) * 0.199, 0, -a, 0))
    }
    b.add('steel', ring(0.199, 0.014, 0.014, 34), at(0, 0.228, 0))
    // Its back and flanks are still shelled; the front is left open to let the light out.
    b.add('enamel', lathe([[0.226, 0.062], [0.236, 0.078], [0.243, 0.20], [0.243, 0.30], [0.234, 0.392], [0.222, 0.404]], 22, { from: HALF + 0.62, to: 3 * HALF - 0.62, soft: true }), null)
    b.add('dark', lathe([[0.222, 0.404], [0.230, 0.392], [0.237, 0.30], [0.237, 0.20], [0.230, 0.078], [0.222, 0.062]], 22, { from: HALF + 0.62, to: 3 * HALF - 0.62, soft: true }), null) // the inside of that shell
    b.add('dark', box(0.070, 0.20, 0.17, 0.014), at(-0.262, 0.235, 0))
    for (const y of [0.175, 0.215, 0.255, 0.295]) b.add('steel', box(0.012, 0.013, 0.13, 0.003), at(-0.302, y, 0))
    b.add('steel', cylinder(0.012, 0.31, 8), at(0.088, 0.228, 0.088)); b.add('steel', cylinder(0.012, 0.31, 8), at(0.088, 0.228, -0.088))
  }))
  const coreMat = coreMaterial()
  const core = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.13, 8, 20), coreMat)
  core.position.y = 0.228
  torso.add(core)
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.182, 0.182, 0.30, 32, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xffe2b8, transparent: true, opacity: 0.13, roughness: 0.12, metalness: 0, envMapIntensity: 2.2, depthWrite: false, side: THREE.DoubleSide }))
  glass.position.y = 0.228
  torso.add(glass)
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), hazeMaterial(0xff9a48, 0.62))
  halo.position.y = 0.228
  halo.renderOrder = 5
  torso.add(halo)

  // ── Head ──
  const neck = group(torso, 0.0, 0.49, 0)
  neck.add(part((b) => {
    b.add('steel', cylinder(0.052, 0.05, 16), at(0, 0.018, 0))
    b.add('rubber', lathe([[0.040, 0.03], [0.052, 0.042], [0.040, 0.054], [0.052, 0.066], [0.040, 0.078], [0.050, 0.090], [0.038, 0.10]], 16), null)
  }))
  const head = group(neck, 0.01, 0.10, 0)
  head.add(part((b) => {
    // A diver's helmet, longer than it is wide.
    const dome = lathe([[0.150, 0.0], [0.196, 0.014], [0.214, 0.052], [0.214, 0.112], [0.202, 0.168], [0.170, 0.214], [0.112, 0.246], [0.045, 0.257], [0, 0.258]], 34, { soft: true })
    b.add('enamel', dome, new THREE.Matrix4().makeScale(1.04, 0.94, 0.98))
    b.add('dark', lathe([[0, -0.016], [0.128, -0.016], [0.182, 0.0], [0.198, 0.020], [0.150, 0.028]], 30), new THREE.Matrix4().makeScale(1.04, 1, 0.98))
    b.add('accent', plate([[-0.215, 0.236], [-0.165, 0.258], [0.09, 0.262], [0.155, 0.238], [0.09, 0.246], [-0.16, 0.242]], 0.052, 0.005), at(0, -0.010, 0))
    b.add('steel', ring(0.216, 0.010, 0.014, 34), new THREE.Matrix4().makeScale(1.04, 1, 0.98).setPosition(0, 0.076, 0))
    for (const z of [1, -1]) {
      b.add('dark', cylinder(0.052, 0.036, 20, 0.008), at(-0.035, 0.105, z * 0.214, HALF))
      b.add('steel', cylinder(0.024, 0.05, 12, 0.005), at(-0.035, 0.105, z * 0.220, HALF))
    }
    b.add('rubber', cable(V(-0.17, 0.04, 0.10), V(-0.10, -0.12, 0.07), 0.05, 0.011), null)
    b.add('dark', box(0.05, 0.072, 0.10, 0.008), at(-0.214, 0.095, 0))
  }))
  const eyes: RobotParts['eyes'] = []
  for (const [x, y, z, r, length] of [[0.150, 0.112, 0.062, 0.098, 0.125], [0.170, 0.132, -0.112, 0.050, 0.075]] as const) {
    const eye = group(head, x, y, z)
    eye.rotation.y = z > 0 ? -0.10 : 0.16
    eye.add(part((b) => {
      b.add('dark', lathe([[r * 0.98, -length * 0.6], [r * 1.10, -length * 0.5], [r * 1.10, length * 0.42], [r * 1.18, length * 0.5], [r * 1.18, length * 0.78], [r * 1.09, length * 0.88], [r * 0.93, length * 0.88], [r * 0.90, length * 0.60]], 30), at(0, 0, 0, 0, 0, -HALF))
      b.add('accent', ring(r * 1.13, 0.010, 0.016, 30), at(length * 0.12, 0, 0, 0, 0, -HALF))
      if (r > 0.08) for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; b.add('steel', cylinder(0.006, 0.008, 6, 0.001), at(length * 0.895, Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02, 0, 0, -HALF)) }
    }))
    const material = eyeMaterial()
    // A shallow bowl of glass; its flat coordinates run from -1 to 1 for the iris shader.
    const lens = new THREE.SphereGeometry(1.35, 28, 12, 0, Math.PI * 2, 0, 0.835)
    lens.rotateX(HALF); lens.translate(0, 0, -0.906)
    const mesh = new THREE.Mesh(lens, material)
    mesh.scale.set(r * 0.93, r * 0.93, r * 0.55)
    mesh.rotation.y = HALF
    mesh.position.x = length * 0.60
    eye.add(mesh)
    const lid = (up: 1 | -1) => {
      const hinge = group(eye, length * 0.46, 0, 0)
      // Part of a ball that rolls over the lens, like the shutter of a welding mask.
      const ball = r * 1.38, arc = Array.from({ length: 13 }, (_, i): [number, number] => { const a = -1.12 + (i / 12) * 2.24; return [Math.cos(a) * ball, Math.sin(a) * ball] })
      hinge.add(part((b) => {
        b.add('enamel', lathe(arc, 14, { from: -LID, to: LID, soft: true }), at(0, 0, 0, HALF))
        b.add('dark', lathe([...arc].reverse().map(([x, y]) => [x * 0.975, y * 0.975] as [number, number]), 14, { from: -LID, to: LID, soft: true }), at(0, 0, 0, HALF))
        // A bright lip along the closing edge.
        b.add('accent', tube(arc.map(([x, y]) => V(Math.cos(-up * LID) * x, Math.sin(-up * LID) * x, -y)), r * 0.035, 6, 2), null)
      }))
      hinge.rotation.z = up * HALF
      return hinge
    }
    eyes.push({ mesh, material, upper: lid(1), lower: lid(-1) })
  }
  const lampAt = group(head, 0.27, 0.12, 0.03)
  const ears = [1, -1].map((z) => {
    const ear = group(head, -0.035, 0.105, z * 0.246)
    ear.add(part((b) => {
      b.add('enamel', plate([[-0.022, -0.028], [0.028, -0.024], [0.040, 0.08], [0.012, 0.235], [-0.012, 0.250], [-0.034, 0.10]], 0.020, 0.006), null)
      b.add('accent', plate([[0.013, 0.170], [0.004, 0.236], [-0.012, 0.248], [-0.022, 0.182]], 0.024, 0.005), null)
      b.add('steel', cylinder(0.030, 0.030, 14, 0.005), at(0, 0, 0, HALF))
    }))
    return ear
  })

  // ── Arms ──
  const arms = [1, -1].map((z) => {
    const shoulder = group(torso, 0.03, 0.40, z * 0.262)
    shoulder.add(part((b) => {
      b.add('dark', cylinder(0.044, 0.062, 18, 0.008), at(0, 0, 0, HALF))
      b.add('steel', box(0.034, 0.205, 0.030, 0.006), at(0, -0.10, z * 0.012))
      b.add('steel', cylinder(0.010, 0.16, 8), at(0.022, -0.09, z * 0.012))
    }))
    const elbow = group(shoulder, 0, -0.205, z * 0.012)
    elbow.add(part((b) => {
      b.add('dark', cylinder(0.030, 0.050, 16, 0.006), at(0, 0, 0, HALF))
      b.add('enamel', box(0.044, 0.150, 0.044, 0.010), at(0, -0.098, 0))
      b.add('accent', box(0.048, 0.018, 0.048, 0.004), at(0, -0.150, 0))
    }))
    const wrist = group(elbow, 0, -0.182, 0)
    wrist.add(part((b) => { b.add('dark', cylinder(0.024, 0.026, 14, 0.004), null) }))
    const fingers = [1, -1].map((f) => {
      const finger = group(wrist, f * 0.013, -0.010, 0)
      finger.add(part((b) => { b.add('steel', plate([[-0.008, 0], [0.008, 0], [0.013, -0.040], [f * 0.004, -0.078], [f * -0.006, -0.078], [-0.013, -0.040]], 0.022, 0.003), null) }))
      return finger
    })
    return { shoulder, elbow, wrist, fingers }
  })

  // ── Anti-gravity rings: folded against its back until it needs them ──
  const thrusters = [1, -1].map((z) => {
    const hinge = group(torso, -0.115, 0.335, z * 0.235)
    hinge.add(part((b) => { b.add('steel', cylinder(0.024, 0.075, 12, 0.005), at(0, 0, 0, HALF)); b.add('dark', box(0.030, 0.030, 0.13, 0.006), at(-0.02, 0, z * 0.075)) }))
    const spin = group(hinge, -0.02, 0, z * 0.215)
    spin.add(part((b) => {
      b.add('enamel', lathe([[0.090, -0.030], [0.112, -0.036], [0.127, -0.020], [0.129, 0.014], [0.118, 0.032], [0.096, 0.030], [0.088, 0.0], [0.090, -0.030]], 30), null)
      b.add('accent', ring(0.128, 0.008, 0.012, 30), at(0, -0.004, 0))
      for (let k = 0; k < 3; k++) b.add('steel', box(0.18, 0.012, 0.014, 0.003), at(0, 0.006, 0, 0, (k / 3) * Math.PI, 0))
      b.add('dark', sphere(0.030, 14, 10), null)
    }))
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), hazeMaterial(0xffb066, 3.4))
    glow.rotation.x = -HALF
    glow.position.y = -0.03
    glow.renderOrder = 5
    spin.add(glow)
    return { hinge, ring: spin, glow }
  })
  return { root, tilt, pods, wheels, links, chassis, torso, core, neck, head, ears, eyes, arms, thrusters, coreMaterial: coreMat, halo, lampAt }
}

/** Freezes a posed robot into a few meshes, for the ones that never woke up. */
export function freeze(root: THREE.Object3D) {
  root.updateMatrixWorld(true)
  const toLocal = root.matrixWorld.clone().invert(), byMaterial = new Map<THREE.Material, { g: THREE.BufferGeometry; m: THREE.Matrix4 }[]>()
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial) || o.material.transparent) return
    const list = byMaterial.get(o.material) ?? [], m = toLocal.clone().multiply(o.matrixWorld)
    if (o instanceof THREE.InstancedMesh) for (let i = 0; i < o.count; i++) { const k = new THREE.Matrix4(); o.getMatrixAt(i, k); list.push({ g: o.geometry, m: m.clone().multiply(k) }) }
    else list.push({ g: o.geometry, m })
    byMaterial.set(o.material, list)
  })
  return [...byMaterial].map(([material, list]) => {
    const g = new THREE.BufferGeometry()
    for (const name of ['position', 'normal', 'uv', 'color', 'aWear']) {
      const size = list[0]!.g.getAttribute(name).itemSize, data = new Float32Array(list.reduce((n, x) => n + x.g.getAttribute(name).count, 0) * size), v = new THREE.Vector3(), nm = new THREE.Matrix3()
      let o = 0
      for (const { g: from, m } of list) {
        const a = from.getAttribute(name) as THREE.BufferAttribute
        nm.getNormalMatrix(m)
        for (let i = 0; i < a.count; i++, o += size) {
          if (name === 'position') v.fromBufferAttribute(a, i).applyMatrix4(m).toArray(data, o)
          else if (name === 'normal') v.fromBufferAttribute(a, i).applyMatrix3(nm).normalize().toArray(data, o)
          else for (let k = 0; k < size; k++) data[o + k] = a.getComponent(i, k)
        }
      }
      g.setAttribute(name, new THREE.BufferAttribute(data, size))
    }
    return { material, geometry: g }
  })
}
