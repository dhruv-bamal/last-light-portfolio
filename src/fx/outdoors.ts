import * as THREE from 'three'
import { damp, rng, TAU, wander } from '../core/math'
import { fogGlsl, world } from '../engine/materials'

/** Banks of morning fog standing between the layers of the place, thinning as the camera comes near. */
export class Mist {
  readonly meshes: THREE.Mesh[] = []
  add(m: THREE.Matrix4, w: number, h: number, power: number, seed: number) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...world, uAmount: { value: power }, uSeed: { value: seed }, uWide: { value: new THREE.Vector2(w, h) } },
      vertexShader: 'varying vec2 vUv; varying vec3 vPlace; void main() { vUv = uv; vec4 p = modelMatrix * vec4(position, 1.0); vPlace = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: /* glsl */ `${fogGlsl} varying vec2 vUv; varying vec3 vPlace; uniform float uAmount, uSeed; uniform vec2 uWide;
        void main() {
          vec2 p = vUv * uWide; float t = uTime;
          float n = texture2D(uNoise, p * vec2(0.020, 0.052) + vec2(uSeed + t * 0.0045, -t * 0.0016)).r * 0.62 + texture2D(uNoise, p * vec2(0.052, 0.115) + vec2(uSeed * 2.0 - t * 0.0075, t * 0.002)).g * 0.38;
          float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x) * smoothstep(0.0, 0.18, vUv.y) * pow(max(1.0 - vUv.y, 0.0), 1.25);
          float a = uAmount * edge * smoothstep(0.36, 0.72, n) * smoothstep(3.0, 11.0, distance(cameraPosition, vPlace));
          vec3 dir = normalize(vPlace - cameraPosition);
          gl_FragColor = vec4(uFogColor * 1.12 + uFogGlow * pow(max(dot(dir, uFogDir), 0.0), 6.0) * 1.2, a);
        }`,
    }))
    mesh.applyMatrix4(m)
    mesh.renderOrder = 2
    this.meshes.push(mesh)
    return mesh
  }
}

/** Leaves on the wind, always around the camera, never the same two in a row. */
export class Leaves {
  readonly mesh: THREE.Mesh
  readonly amount = { value: 0 }
  readonly light = { value: new THREE.Color(1, 1, 1) }
  private centre = { value: new THREE.Vector3() }
  constructor(count: number) {
    const r = rng(31), g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(count * 4), tint = new Float32Array(count * 3)
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 0, 0.42, 0.10, 0, -0.42, 0.10, 0, 0.42, 0.10, 1, 0, 0, 0, -0.42, 0.10], 3))
    for (let i = 0; i < count; i++) { seed.set([r(), r(), r(), r()], i * 4); const c = new THREE.Color(r.pick([0x8a5a22, 0xa8742a, 0x6e6a28, 0x97842f, 0x7a3f1c])); tint.set([c.r, c.g, c.b], i * 3) }
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4))
    g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3))
    g.instanceCount = count
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { ...world, uAmount: this.amount, uLight: this.light, uCentre: this.centre },
      vertexShader: /* glsl */ `attribute vec4 aSeed; attribute vec3 aTint; uniform float uTime, uAmount; uniform vec3 uCentre; varying vec3 vPlace, vTint, vN;
        mat3 turn(vec3 a) { vec3 c = cos(a), s = sin(a); return mat3(c.y * c.z, c.y * s.z, -s.y, s.x * s.y * c.z - c.x * s.z, s.x * s.y * s.z + c.x * c.z, s.x * c.y, c.x * s.y * c.z + s.x * s.z, c.x * s.y * s.z - s.x * c.z, c.x * c.y); }
        void main() {
          vec3 size = vec3(34.0, 11.0, 24.0), p = aSeed.xyz * size; float t = uTime, k = aSeed.w;
          p += vec3(-t * (0.55 + k * 0.6), -t * (0.42 + k * 0.35), t * 0.10) + vec3(sin(t * (0.7 + k) + k * 40.0) * 0.8, 0.0, cos(t * (0.6 + k * 0.7) + k * 70.0) * 0.6);
          p = mod(p - uCentre + size * 0.5, size) - size * 0.5 + uCentre;
          mat3 m = turn(vec3(t * (1.1 + k * 1.7) + k * 30.0, t * (0.8 + k) + k * 50.0, sin(t * 1.3 + k * 20.0) * 1.2));
          vN = m * vec3(0.0, 0.0, 1.0); vTint = aTint * (0.7 + 0.6 * k); vPlace = p + m * position * (0.045 + 0.035 * k) * step(k * 0.98, uAmount);
          gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
        }`,
      fragmentShader: /* glsl */ `${fogGlsl} uniform vec3 uLight, uSun, uSunLight; varying vec3 vPlace, vTint, vN;
        void main() { vec3 view = normalize(vPlace - cameraPosition); float lit = abs(dot(normalize(vN), uSun)); vec3 c = vTint * (uLight + uSunLight * (lit * 0.5 + 0.8 * pow(max(dot(view, uSun), 0.0), 3.0))); vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a), 1.0); }`,
    }))
    this.mesh.frustumCulled = false
  }
  update(centre: THREE.Vector3) { this.centre.value.copy(centre); this.mesh.visible = this.amount.value > 0.01 }
}

type Bird = { home: THREE.Vector3; p: THREE.Vector3; v: THREE.Vector3; heading: number; away: number; flap: number; seed: number; hop: number; fold: number; turn: number }
/** Crows. They sit where they like, look about, and leave when something comes too close. */
export class Crows {
  readonly mesh: THREE.InstancedMesh
  private birds: Bird[]
  private flap: THREE.InstancedBufferAttribute
  private m = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private e = new THREE.Euler(0, 0, 0, 'YXZ')
  constructor(homes: { p: THREE.Vector3; heading: number }[], private startled: (p: THREE.Vector3) => void) {
    const p: number[] = [], wing: number[] = [], n: number[] = []
    // Body, head, beak and tail from a few rings; the wings are flat and fold along the back.
    const rings: [number, number, number][] = [[-0.30, 0.02, 0.018], [-0.17, 0.035, 0.035], [-0.05, 0.045, 0.062], [0.05, 0.055, 0.066], [0.12, 0.085, 0.048], [0.165, 0.115, 0.038], [0.205, 0.120, 0.034], [0.235, 0.112, 0.014], [0.30, 0.100, 0.003]]
    const at = (i: number, k: number) => { const [z, y, r] = rings[i]!, a = (k / 7) * TAU; return [Math.cos(a) * r * (i === 0 ? 2.2 : 1), y + Math.sin(a) * r * (i === 0 ? 0.4 : 1), z, Math.cos(a), Math.sin(a)] as const }
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < 7; k++) for (const [a, b] of [[i - 1, k], [i - 1, k + 1], [i, k + 1], [i - 1, k], [i, k + 1], [i, k]] as const) { const v = at(a, b); p.push(v[0], v[1], v[2]); n.push(v[3], v[4], 0); wing.push(0) }
    for (const side of [1, -1]) for (const [x, z] of [[0, 0.09], [0, -0.13], [0.22, -0.16], [0, 0.09], [0.22, -0.16], [0.24, 0.11], [0.24, 0.11], [0.22, -0.16], [0.50, -0.20], [0.24, 0.11], [0.50, -0.20], [0.46, 0.0]] as const) { p.push(x * side, 0.085, z); n.push(0, 1, 0); wing.push(side) }
    for (const x of [-0.02, 0.02]) for (const [dx, y, z] of [[-0.004, 0, 0.02], [0.004, 0, 0.02], [0, 0.0, 0.0], [-0.004, -0.10, 0.02], [0.004, -0.10, 0.02], [0.0, 0.0, 0.02]] as const) { p.push(x + dx, y, z); n.push(0, 0.3, 1); wing.push(0) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1))
    g.setAttribute('aFlap', this.flap = new THREE.InstancedBufferAttribute(new Float32Array(homes.length * 2), 2).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute)
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: world,
      vertexShader: /* glsl */ `attribute float aWing; attribute vec2 aFlap; varying vec3 vPlace, vN;
        void main() { vec3 q = position; float open = aFlap.y;
          if (aWing != 0.0) { float a = aFlap.x * open, x = abs(q.x); vec2 bent = vec2(cos(a) * min(x, 0.23) + cos(a * 1.7) * max(x - 0.23, 0.0), sin(a) * min(x, 0.23) + sin(a * 1.7 - 0.3 * open) * max(x - 0.23, 0.0));
            vec3 wide = vec3(bent.x * aWing, q.y + bent.y, q.z), shut = vec3((0.045 + x * 0.05) * aWing, 0.095 - x * 0.13, q.z * 0.7 - x * 0.52 + 0.03); q = mix(shut, wide, open); }
          if (position.y < 0.0) q.y *= 1.0 - open * 0.8;
          vec4 w = modelMatrix * instanceMatrix * vec4(q, 1.0); vPlace = w.xyz; vN = mat3(modelMatrix) * mat3(instanceMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${fogGlsl} uniform vec3 uSun, uSunLight; varying vec3 vPlace, vN; void main() { vec3 n = normalize(vN); vec3 c = vec3(0.012, 0.014, 0.018) + uFogColor * (0.05 + 0.10 * max(n.y, 0.0)) + uSunLight * 0.035 * pow(max(dot(n, uSun), 0.0), 2.0); vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a), 1.0); }`,
    }), homes.length)
    this.mesh.frustumCulled = false
    this.birds = homes.map((h, seed) => ({ home: h.p.clone(), p: h.p.clone(), v: new THREE.Vector3(), heading: h.heading, away: 0, flap: 0, seed, hop: 0, fold: 0, turn: 0 }))
  }
  scare(from: THREE.Vector3, reach: number) { for (const b of this.birds) if (!b.away && b.p.distanceTo(from) < reach) this.leave(b, from) }
  private leave(b: Bird, from: THREE.Vector3) {
    b.away = 0.0001 + (b.seed % 4) * -0.13
    const side = b.p.x >= from.x ? 1 : -1
    b.v.set(side * (2.2 + (b.seed % 3)), 3.4 + (b.seed % 5) * 0.35, -1.6 - (b.seed % 4) * 0.8)
    if (b.seed % 2 === 0) this.startled(b.p)
  }
  update(time: number, dt: number, robot: THREE.Vector3, speed: number) {
    const one = new THREE.Vector3(1, 1, 1), flap = this.flap.array as Float32Array
    this.birds.forEach((b, i) => {
      if (!b.away) {
        if (b.p.distanceTo(robot) < 2.6 + Math.abs(speed) * 0.55) this.leave(b, robot)
        // Now and then it hops round to look the other way.
        const want = b.heading + wander(time * 0.23, b.seed) * 1.1
        if (Math.abs(want - b.turn) > 0.55 && b.hop <= 0) { b.hop = 1; b.turn = want }
        b.hop = Math.max(0, b.hop - dt * 4.5)
      } else {
        b.away += dt
        if (b.away > 0) {
          b.v.y = damp(b.v.y, 1.5 + wander(time * 0.6, b.seed) * 0.8, 0.8, dt)
          b.v.x = damp(b.v.x, Math.sign(b.v.x || 1) * 5.2, 0.6, dt)
          b.v.z += (-1.1 + wander(time * 0.5, b.seed + 20) * 1.4) * dt
          b.p.addScaledVector(b.v, dt)
        }
        // Gone for good while anyone is watching; back on its perch once the robot is far off.
        if (b.away > 16 && b.home.distanceTo(robot) > 26) { b.away = 0; b.p.copy(b.home); b.v.set(0, 0, 0) }
      }
      const flying = b.away > 0
      b.fold = damp(b.fold, flying ? 1 : 0, 14, dt)
      b.flap += dt * (15 + (b.seed % 4) * 1.6) * (b.away > 3 ? 0.62 : 1)
      const yaw = flying ? Math.atan2(b.v.x, b.v.z) : b.turn, peck = !flying && wander(time * 0.9, b.seed + 9) > 0.62 ? 0.5 : 0
      this.q.setFromEuler(this.e.set(flying ? -0.25 - b.v.y * 0.05 : -0.32 + peck, yaw, 0))
      this.mesh.setMatrixAt(i, this.m.compose(new THREE.Vector3(b.p.x, b.p.y + 0.10 + (flying ? Math.sin(b.flap) * -0.05 : Math.sin(b.hop * Math.PI) * 0.09), b.p.z), this.q, one))
      flap[i * 2] = Math.sin(b.flap) * 0.95 + 0.15; flap[i * 2 + 1] = b.fold
    })
    this.mesh.instanceMatrix.needsUpdate = true
    this.flap.needsUpdate = true
  }
}

/** Loose sheets of paper that lie about until the wind, or a robot, picks them up. */
export class Papers {
  readonly mesh: THREE.InstancedMesh
  private list: { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; floor: number; seed: number }[]
  constructor(at: { p: THREE.Vector3; floor: number }[], map: THREE.Texture) {
    const g = new THREE.PlaneGeometry(0.21, 0.297, 1, 3), p = g.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) p.setZ(i, (p.getY(i) * 3.2) ** 2 * 0.04)
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { ...world, uMap: { value: map } },
      vertexShader: 'varying vec2 vUv; varying vec3 vPlace, vN; void main() { vUv = uv; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vPlace = w.xyz; vN = mat3(modelMatrix) * mat3(instanceMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${fogGlsl} uniform sampler2D uMap; uniform vec3 uSun, uSunLight; varying vec2 vUv; varying vec3 vPlace, vN; void main() { float l = abs(dot(normalize(vN), uSun)); vec3 c = texture2D(uMap, vUv).rgb * (uFogColor * 0.9 + 0.03 + uSunLight * (0.10 + 0.22 * l)); vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(c, m.rgb, m.a), 1.0); }`,
    }), at.length)
    this.mesh.frustumCulled = false
    this.list = at.map((a, seed) => ({ p: a.p.clone(), v: new THREE.Vector3(), r: new THREE.Euler(-Math.PI / 2, 0, seed * 2.1), w: new THREE.Vector3(), floor: a.floor, seed }))
  }
  update(time: number, dt: number, robot: THREE.Vector3, speed: number, flying: boolean) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), d = new THREE.Vector3()
    this.list.forEach((k, i) => {
      d.copy(k.p).sub(robot)
      const far = Math.hypot(d.x, d.z), rush = far < 1.5 && Math.abs(d.y) < 1.4 ? (Math.abs(speed) * 0.34 + (flying ? 2.4 : 0)) * (1.5 - far) : 0, gust = Math.max(0, wander(time * 0.21, k.seed % 5) - 0.72) * 9
      if (rush || gust) { k.v.x += (d.x / (far + 0.2) * rush * 1.6 - gust * 0.5) * dt * 3; k.v.y += (rush * 2.6 + gust * 0.8) * dt * 3; k.v.z += (d.z / (far + 0.2)) * rush * dt * 3; k.w.x += (Math.sin(k.seed * 7) * (rush + gust)) * dt * 4; k.w.y += (Math.cos(k.seed * 5) * (rush + gust)) * dt * 4 }
      const low = k.p.y <= k.floor + 0.02
      k.v.y -= 1.5 * dt // paper falls slowly, and slides from side to side
      k.v.multiplyScalar(Math.exp(-dt * (low ? 6 : 1.5)))
      if (!low) k.v.x += Math.sin(time * 2.6 + k.seed) * 1.1 * dt
      k.p.addScaledVector(k.v, dt)
      if (k.p.y < k.floor + 0.015) { k.p.y = k.floor + 0.015; k.v.y = 0 }
      if (low && Math.abs(k.v.y) < 0.4) { k.w.multiplyScalar(Math.exp(-dt * 8)); k.r.x = damp(k.r.x, Math.round((k.r.x + Math.PI / 2) / Math.PI) * Math.PI - Math.PI / 2, 7, dt); k.r.y = damp(k.r.y, 0, 7, dt) } else { k.w.multiplyScalar(Math.exp(-dt * 0.8)); k.r.x += k.w.x * dt; k.r.y += k.w.y * dt * 0.6; k.r.z += k.w.y * dt }
      this.mesh.setMatrixAt(i, m.compose(k.p, q.setFromEuler(k.r), one))
    })
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
