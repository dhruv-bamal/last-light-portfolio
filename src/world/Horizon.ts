import * as THREE from 'three'
import { rng, wander } from '../core/math'
import type { Stage } from '../engine/Stage'
import { flat } from './Chapter'
import { Batch, box, cylinder } from './geometry'
import type { Path } from './path'

/** What lies beyond everything the robot can reach: the sky, and a city, or what stood here. */
export class Horizon {
  private group = new THREE.Group()
  private sky: THREE.Mesh
  private birds: THREE.InstancedMesh
  constructor(stage: Stage, private path: Path) {
    // The laboratory is closed all round, but its great hall has gaps. A line of sight that passes through the hall ends there, so no sky shines through.
    const from = path.point(65.6), turn = path.angle(65.6), wall = { value: new THREE.Vector4(from.x, from.z, Math.cos(turn), Math.sin(turn)) }
    const clip = /* glsl */ `uniform vec4 uWall;
      vec3 seenFromWall(vec3 p) { vec2 q = p.xz - uWall.xy; return vec3(q.x * uWall.z - q.y * uWall.w, p.y, q.x * uWall.w + q.y * uWall.z); }
      void outside() {
        vec3 p = seenFromWall(vPlace), c = seenFromWall(cameraPosition); if (p.x > 0.0) return;
        vec3 at = mix(c, p, clamp(c.x / (c.x - p.x), 0.0, 1.0)); // where it goes in, or the eye if that is already inside
        if (at.z > -50.0 && at.y < 24.0) discard;
      }`
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(640, 380), flat(/* glsl */ `${clip}
      void main() {
        outside();
        vec2 at = vec2((vUv.x - 0.5) * 640.0 / 420.0 + 0.5, vUv.y * 380.0 / 170.0), p = (at - vec2(0.535, 0.415)) * vec2(420.0, 170.0); float up = at.y;
        vec3 c = mix(vec3(0.62, 0.56, 0.42), vec3(0.36, 0.44, 0.45), smoothstep(0.22, 0.75, up));
        float cloud = texture2D(uNoise, at * vec2(1.6, 1.9) + vec2(uTime * 0.0012, 0.0)).r * 0.6 + texture2D(uNoise, at * vec2(4.2, 6.0) + vec2(uTime * 0.0022, 0.3)).g * 0.4;
        c = mix(c, vec3(0.86, 0.80, 0.66), smoothstep(0.45, 0.72, cloud) * 0.5);
        float d = length(p * vec2(1.0, 1.15)); c += vec3(1.0, 0.80, 0.48) * (exp(-d * 0.055) * 1.3 + smoothstep(7.4, 6.4, d) * 2.6);
        gl_FragColor = vec4(c * 1.05, 1.0);
      }`, { uWall: wall }))
    this.sky.matrixAutoUpdate = false
    this.sky.frustumCulled = false
    this.group.add(this.sky)
    // Each layer further away dissolves a little more in the light.
    const random = rng(55), layers = [{ d: -40, count: 16, low: -26, high: 6, wide: 5 }, { d: -74, count: 24, low: -20, high: 20, wide: 7 }, { d: -125, count: 34, low: -14, high: 40, wide: 10 }]
    const shade = flat(clip + 'uniform vec3 uTone; void main() { outside(); vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(uTone, m.rgb, m.a * 0.70), 1.0); }', { uTone: { value: new THREE.Color(0x141c1c) }, uWall: wall })
    for (const l of layers) {
      const b = new Batch({ ...stage.materials.all, silhouette: shade }, 1e6)
      for (let i = 0; i < l.count; i++) {
        const s = 92 + (i / l.count - 0.5) * (60 - l.d * 1.5) + random.range(-3, 3), h = random.range(l.low, l.high) + 30, w = l.wide * random.range(0.5, 1.3), at = (x: number, y: number, z = 0, rz = 0) => path.frame(s + x, y, l.d + z, 0, 0, rz)
        b.add('silhouette', box(w, h + 12, w * 0.8, 0), at(0, -36 + h / 2), { s: 0 })
        if (random.chance(0.5)) b.add('silhouette', box(w * 0.55, h * 0.24, w * 0.5, 0), at(w * random.range(-0.2, 0.2), -30 + h * 1.08), { s: 0 })
        if (random.chance(0.6)) b.add('silhouette', cylinder(0.12, 9, 5, 0), at(w * 0.2, -30 + h + 4), { s: 0 })
        if (random.chance(0.35)) { b.add('silhouette', box(w * 1.6, 0.5, 0.5, 0), at(w * 0.5, -30 + h * 0.98), { s: 0 }); b.add('silhouette', box(0.5, 7, 0.5, 0), at(0, -28 + h), { s: 0 }) } // cranes
        if (l.d < -60 && random.chance(0.4)) for (let k = 0; k < 5; k++) b.add('silhouette', box(random.range(0.3, w * 0.3), random.range(1, 5), 0.4, 0), at(random.range(-w / 2, w / 2), -30 + h + 1, 0, random.range(-0.12, 0.12)), { s: 0 }) // broken crowns
      }
      const g = b.build()
      g.traverse((o) => { o.castShadow = o.receiveShadow = false; o.frustumCulled = true })
      this.group.add(g)
    }
    // Birds, going somewhere.
    this.birds = new THREE.InstancedMesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.16, 0, 0, -0.10, 0.62, 0.1, -0.06, 0, 0, 0.16, -0.62, 0.1, -0.06, 0, 0, -0.10], 3)), flat('void main() { vec4 m = fogAt(vPlace); gl_FragColor = vec4(mix(vec3(0.02, 0.03, 0.03), m.rgb, m.a * 0.8), 1.0); }', {}, {
      side: THREE.DoubleSide,
      vertexShader: 'uniform float uTime; varying vec2 vUv; varying vec3 vPlace; void main() { float id = float(gl_InstanceID); vec3 p = position; p.y = abs(p.x) * sin(uTime * (7.0 + mod(id, 3.0)) + id) * 0.75; vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0); vUv = p.xz; vPlace = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    }), 17)
    this.birds.frustumCulled = false
    this.group.add(this.birds)
    stage.scene.add(this.group)
  }
  update(s: number, time: number) {
    this.group.visible = s > 47 && s < 243
    if (!this.group.visible) return
    // From the terrace on, the sky travels along: it is too far away to be left behind.
    const here = 92 + Math.max(0, s - 100)
    this.sky.matrix.copy(this.path.frame(here, 133, -190))
    this.sky.matrixWorldNeedsUpdate = true
    const lead = ((time * 2.6) % 150) - 60, m = new THREE.Matrix4(), from = 150 + Math.max(0, s - 100)
    for (let k = 0; k < 17; k++) { const side = k % 2 ? 1 : -1, row = Math.ceil(k / 2); this.birds.setMatrixAt(k, m.copy(this.path.frame(from - lead - 60 + row * 1.5 + wander(time * 0.3, k) * 0.7, 13 + row * side * 0.34 + wander(time * 0.4, k + 40) * 0.5, -48 + side * row * 1.3, -Math.PI / 2))) }
    this.birds.instanceMatrix.needsUpdate = true
  }
}
