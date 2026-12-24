import * as THREE from 'three'
import { damp, rng, wander } from '../core/math'
import type { Stage } from '../engine/Stage'
import type { Beat, OnCue } from '../world/Chapter'
import type { Path } from '../world/path'
import { Dust, Motes } from './effects'

const near = (at: THREE.Vector3, x: number, y: number, z: number) => at.clone().add(new THREE.Vector3((Math.random() - 0.5) * x, y, (Math.random() - 0.5) * z))
const drift = (x: number, y: number, z: number) => new THREE.Vector3((Math.random() - 0.5) * x, y, (Math.random() - 0.5) * z)

/** What hangs in the air everywhere: dust, sparks and puffs, and the light the robot gives away. */
export class Air {
  readonly motes: Motes
  private dust: Dust
  private stream = 0
  private target = new THREE.Vector3()
  private dots: THREE.Vector4[] = []
  private mesh: THREE.InstancedMesh

  constructor(private stage: Stage, private path: Path, cue: OnCue) {
    const q = stage.quality.current, count = 70, random = rng(4)
    this.motes = new Motes(Math.round(420 * q.particles) + 80)
    this.motes.onDrop = (p) => cue('drip', p, 0.5)
    this.dust = new Dust(Math.round(1500 * q.particles))
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.075, 0.075), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPower: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; vec4 m = viewMatrix * vec4(instanceMatrix[3].xyz, 1.0); m.xy += position.xy * instanceMatrix[0][0]; m.z += 0.3; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec2 vUv; uniform float uPower; void main() { gl_FragColor = vec4(vec3(1.0, 0.50, 0.16) * exp(-dot(vUv, vUv) * 6.0) * smoothstep(1.0, 0.7, length(vUv)) * uPower * 2.2, 1.0); }',
    }), count)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 7
    for (let i = 0; i < count; i++) this.dots.push(new THREE.Vector4(random(), random() - 0.5, random() - 0.5, 0.5 + random()))
    stage.unmirrored.push(this.dust.points, this.motes.mesh)
    stage.scene.add(this.motes.mesh, this.dust.points, this.mesh)
  }
  /** Light flowing from the robot into something, 0..1. */
  give(level: number, target?: THREE.Vector3) { this.stream = level; if (target) this.target.copy(target) }

  update(b: Beat) {
    const shade = b.s > 748 ? 0x7a5a44 : b.s > 231 ? 0x39424e : b.s > 74 ? 0x5e5a4c : 0x2c3334
    // Old ceilings and walls shed dust and flakes where they are struck.
    if (b.bumped) {
      const up = b.bumped.up > 0, at = b.body.clone().add(up ? new THREE.Vector3(0, 1.5, 0) : this.path.point(b.s + b.bumped.along * 0.6, 0.5, 0.2).sub(this.path.point(b.s, 0, 0))), n = 4 + Math.round(b.bumped.speed * 1.6)
      for (let i = 0; i < n; i++) this.motes.emit('puff', near(at, 0.9, 0, 0.7), drift(1.6, up ? -0.2 - Math.random() * 0.7 : Math.random() * 0.4, 1.2), 1.3, 0.34, shade)
    }
    if (b.landed > 0.15) for (let i = 0; i < 5 + b.landed * 8; i++) this.motes.emit('puff', near(b.body.clone().setY(b.y + 0.06), 0.9, 0, 0.7), drift(2.4, 0.25 + Math.random() * 0.35, 1.6), 1.1, 0.42, shade)
    if (b.flying && Math.random() < b.dt * 24) this.motes.emit('spark', near(b.body, 0.7, 0.6, 0.7), drift(0.6, -1.6 - Math.random(), 0.6), 0.5, 0.007, 0x9a4e1c)
    this.flow(b)
    this.motes.update(b.dt)
    this.dust.lamp.set(b.core.x, b.core.y, b.core.z, b.power)
    this.dust.tint.value.set(b.s > 744 ? 0xffb878 : b.s > 231 ? ((b.s > 300 && b.s < 320) || (b.s > 355 && b.s < 366) ? 0xe0b880 : 0x86a8dc) : b.s > 74 ? 0xe8d8a8 : 0x7f98a0)
    this.dust.update(b.camera, b.body, this.stage.renderer.getDrawingBufferSize(new THREE.Vector2()).y)
  }
  private flow(b: Beat) {
    const u = (this.mesh.material as THREE.ShaderMaterial).uniforms.uPower!, target = this.target, mid = b.core.clone().lerp(target, 0.5).add(new THREE.Vector3(0, 0.75, 0.2)), m = new THREE.Matrix4()
    u.value = damp(u.value as number, this.stream, 7, b.dt)
    this.mesh.visible = (u.value as number) > 0.01
    if (!this.mesh.visible) return
    this.dots.forEach((dot, i) => {
      dot.x = (dot.x + b.dt * 0.62 * dot.w) % 1
      const t = dot.x, a = b.core.clone().lerp(mid, t).lerp(mid.clone().lerp(target, t), t), w = Math.sin(t * Math.PI) * 0.34
      a.x += dot.y * w + wander(b.time * 1.6, i) * w * 0.25
      a.y += dot.z * w
      const size = (0.5 + dot.w) * Math.sin(t * Math.PI) ** 0.5
      this.mesh.setMatrixAt(i, m.makeScale(size, size, size).setPosition(a))
    })
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
