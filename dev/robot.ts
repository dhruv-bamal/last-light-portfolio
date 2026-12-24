// Turntable for looking at the robot on its own. Development only; never part of the build.
import * as THREE from 'three'
import { Robot, type RobotInput } from '../src/actor/Robot'
import { Materials, world } from '../src/engine/materials'
import { Pipeline } from '../src/engine/Pipeline'
import { TextureForge } from '../src/engine/textures'
import { Batch, box } from '../src/world/geometry'
const canvas = document.querySelector('canvas')!, renderer = new THREE.WebGLRenderer({ canvas, antialias: false })
renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
const forge = new TextureForge(renderer, 1024); world.uNoise.value = forge.noise.texture
const materials = new Materials(forge), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, innerWidth / innerHeight, 0.1, 200)
const env = new THREE.Scene(); env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p; void main(){vec3 d=normalize(p); float w=smoothstep(.3,.9,d.y)*.6+smoothstep(.75,.95,dot(d,normalize(vec3(-.5,.4,.8))))*4.; gl_FragColor=vec4(vec3(.25,.33,.38)*(.25+w)+vec3(.3,.15,.06)*smoothstep(0.,-1.,d.y)*.2,1.);}' })))
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, 0.02).texture; scene.environmentIntensity = 0.55
const key = new THREE.SpotLight(0xbfd8e6, 260, 30, 0.5, 0.6); key.position.set(4, 6, 5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; scene.add(key, key.target)
const rim = new THREE.PointLight(0x7fb6d8, 40, 20); rim.position.set(-3, 2.6, -3); scene.add(rim)
const core = new THREE.PointLight(0xff9a48, 3, 9); scene.add(core)
scene.add(new Batch(materials.all).add('floor', box(30, 0.2, 30), new THREE.Matrix4().makeTranslation(0, -0.1, 0)).build())
world.uFog.value.set(0.02, 0, 0.1, 0.5)
const robot = new Robot(materials); scene.add(robot.object)
const pipe = new Pipeline(renderer, { samples: 4, ao: true, bokeh: false, mirror: 0, bloomLevels: 6 }); pipe.resize(renderer.domElement.width, renderer.domElement.height)
const base: RobotInput = { vx: 0, vy: 0, grounded: true, flying: false, energy: 1, facing: 1, slope: 0, heading: 0, look: null, giving: 0, awake: 1 }
Object.assign(window, {
  shot(over: Partial<RobotInput>, cam = [0.6, 1.0, 4.4], at = [0, 0.62, 0], seconds = 1.2, y = 0) {
    robot.object.position.y = y
    for (let i = 0; i < seconds * 60; i++) robot.update({ ...base, ...over }, 1 / 60)
    camera.position.set(cam[0]!, cam[1]!, cam[2]!); camera.lookAt(at[0]!, at[1]!, at[2]!); camera.updateMatrixWorld(); robot.object.updateMatrixWorld(true); robot.face(camera)
    core.position.copy(robot.corePosition).add(new THREE.Vector3(0.25, 0.05, 0.3)); core.intensity = 3 * robot.power
    world.uTime.value += 0.1; pipe.grade.focus = 4.4; pipe.render(scene, camera, 1)
  }, ready: true,
})
