import * as THREE from 'three'
import { type Recipe, TextureForge } from './textures'

// Most lamps are out, or do not reach most of the picture. Where a lamp adds nothing, its share of the work is skipped as well.
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin
  // Neither does one behind the surface. Known this early, its shadow need not be looked up either.
  .replace(/get(Point|Spot)LightInfo\( \w+, geometryPosition, directLight \);/g, '$& directLight.visible = directLight.visible && dot( geometryNormal, directLight.direction ) > 0.0;')
  .replaceAll('RE_Direct( directLight,', 'if ( directLight.visible ) RE_Direct( directLight,')

/** Shared by every surface, so light, fog and weather change everywhere at once. */
export const world = {
  uTime: { value: 0 },
  uNoise: { value: null as THREE.Texture | null },
  /** What every surface has when one comes close: which way it tilts (rg), how light it is (b), how rough (a). */
  uGrain: { value: null as THREE.Texture | null },
  uFogColor: { value: new THREE.Color(0x0c161b) },
  /** Added when looking towards the light in the fog. */
  uFogGlow: { value: new THREE.Color(0x000000) },
  uFogDir: { value: new THREE.Vector3(0, 0.3, -1).normalize() },
  /** Density, height where it starts to thin out, how fast it thins, strength of drifting banks. */
  uFog: { value: new THREE.Vector4(0.03, 0, 0.12, 0.5) },
  uReflection: { value: null as THREE.Texture | null },
  uReflect: { value: 0 },
  uResolution: { value: new THREE.Vector2(1, 1) },
  /** Where the robot is, and how hard its rings press the air down: grass and leaves make way. */
  uRobot: { value: new THREE.Vector4(0, -99, 0, 0) },
  /** Direction towards the main light and its colour, for leaves the light shines through. */
  uSun: { value: new THREE.Vector3(0, 1, 0) },
  uSunLight: { value: new THREE.Color(0, 0, 0) },
  /** How much stronger than a breeze the wind is. */
  uWind: { value: 0 },
  /** Rain: how hard it falls, and the height below which there is none. Then the two large rooms it stays out of: their middle, how far they reach along and across, their turn and their roof. */
  uRain: { value: new THREE.Vector2(0, 0) },
  uDry: { value: [new THREE.Vector4(0, 0, -1, -1), new THREE.Vector4(0, 0, -1, -1)] },
  uDryTurn: { value: [new THREE.Vector3(1, 0, -999), new THREE.Vector3(1, 0, -999)] },
}

export const fogGlsl = /* glsl */ `
uniform vec3 uFogColor, uFogGlow, uFogDir; uniform vec4 uFog; uniform float uTime; uniform sampler2D uNoise;
/** Exponential height fog, integrated along the ray, with slow banks drifting through it. */
vec4 fogAt(vec3 p) {
  vec3 ray = p - cameraPosition; float len = length(ray); vec3 dir = ray / max(len, 0.001);
  float fall = uFog.z, dy = dir.y * len;
  float base = exp(-max(cameraPosition.y - uFog.y, -4.0) * fall);
  float line = abs(dy) > 0.01 ? (1.0 - exp(-clamp(dy * fall, -6.0, 40.0))) / (dy * fall) : 1.0;
  float bank = texture2D(uNoise, p.xz * 0.021 + vec2(uTime * 0.004, p.y * 0.03)).r + texture2D(uNoise, vec2(p.x * 0.05 - uTime * 0.007, p.y * 0.06 + p.z * 0.05)).g - 1.0;
  float amount = 1.0 - exp(-uFog.x * len * base * line * (1.0 + bank * uFog.w * 2.0));
  vec3 c = uFogColor + uFogGlow * pow(max(dot(dir, uFogDir), 0.0), 6.0);
  return vec4(c, clamp(amount, 0.0, 1.0));
}`

const rainGlsl = /* glsl */ `
uniform vec2 uRain; uniform vec4 uDry[2]; uniform vec3 uDryTurn[2]; float rainy = 0.0;
float roofed(vec3 p, vec4 d, vec3 t) { vec2 v = p.xz - d.xy, q = abs(vec2(v.x * t.x - v.y * t.y, v.x * t.y + v.y * t.x)); return step(q.x, d.z) * step(q.y, d.w) * step(p.y, t.z); }
float rainAt(vec3 p) { return uRain.x * step(uRain.y, p.y) * (1.0 - roofed(p, uDry[0], uDryTurn[0])) * (1.0 - roofed(p, uDry[1], uDryTurn[1])); }`
/** Rings that drops leave on water: which way each one tilts the surface. */
const ringsGlsl = /* glsl */ `
float ringHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 rings(vec2 p, float t) {
  vec2 sum = vec2(0.0);
  for (int k = 0; k < 3; k++) {
    float f = float(k); vec2 g = p * (1.5 + f * 0.85) + f * 17.3, id = floor(g); float r = ringHash(id + f * 3.0), when = t * (0.9 + 0.5 * r) + r * 7.0, age = fract(when), n = floor(when);
    vec2 v = fract(g) - 0.3 - 0.4 * vec2(ringHash(id + n), ringHash(id + n + 3.1)); float d = length(v), front = d - age * 0.40;
    sum += v / max(d, 0.001) * sin(front * 52.0) * smoothstep(0.085, 0.0, abs(front)) * (1.0 - age) * (1.0 - age);
  }
  return sum;
}`

export interface Weather {
  /** Dust settled on whatever faces up, 0..1. */
  dust?: number
  /** Bare metal showing on edges, 0..1. */
  wear?: number
  /** Water lying on floors, 0..1. Floors also mirror the scene where they are wet. */
  wet?: number
  mirror?: boolean
  /** Where paint has come away in patches that never repeat, 0..1. */
  peel?: number
  /** How strongly the grain of the stuff shows up close, 0..1.6. */
  grain?: number
  /** How far rain and rust have run down it, 0..1. */
  runs?: number
  /** Nothing but water. */
  flood?: boolean
  /** A road: more of it stands under water. */
  street?: boolean
  /** Stone that was polished every night: it mirrors even where it is dry. */
  polish?: boolean
}

/** Occlusion, roughness and metalness come packed in one texture, so one look at it is enough for all three. */
const packed = {
  metal: THREE.ShaderChunk.metalnessmap_fragment.replace('texture2D( metalnessMap, vMetalnessMapUv )', 'texelRoughness'),
  occlusion: THREE.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv )', 'texelRoughness'),
}
if (!packed.metal.includes('texelRoughness') || !packed.occlusion.includes('texelRoughness')) throw new Error('three.js reads its maps differently now')

/** Adds the game's weathering and fog to a standard material. */
export function weather<T extends THREE.MeshStandardMaterial>(material: T, w: Weather = {}): T {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, world, { uWeather: { value: new THREE.Vector4(w.dust ?? 0, w.wear ?? 0, w.wet ?? 0, w.peel ?? 0) }, uClose: { value: new THREE.Vector2(w.grain ?? 0.8, w.runs ?? 0) } })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aWear; varying float vWear; varying vec3 vPlace, vUpward;')
      .replace('#include <fog_vertex>', /* glsl */ `
        vec4 place = vec4(transformed, 1.0); vec3 facing = objectNormal;
        #ifdef USE_INSTANCING
          place = instanceMatrix * place; facing = mat3(instanceMatrix) * facing;
        #endif
        vPlace = (modelMatrix * place).xyz; vUpward = mat3(modelMatrix) * facing; vWear = aWear;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `${w.flood ? '#define FLOOD\n' : ''}${w.street ? '#define STREET\n' : ''}${w.polish ? '#define POLISH\n' : ''}#include <common>\nvarying float vWear; varying vec3 vPlace, vUpward; uniform vec4 uWeather; uniform vec2 uClose; uniform sampler2D uGrain; float puddle = 0.0; vec4 grain = vec4(0.5);\n${w.mirror ? 'uniform sampler2D uReflection; uniform float uReflect; uniform vec2 uResolution;' + ringsGlsl : ''}\n${fogGlsl}${rainGlsl}`)
      .replace('#include <aomap_fragment>', packed.occlusion)
      .replace('#include <metalnessmap_fragment>', /* glsl */ `${packed.metal}
        {
          vec3 up = normalize(vUpward);
          vec4 wide = texture2D(uNoise, vPlace.xz * 0.045 + vPlace.y * 0.031), tight = texture2D(uNoise, vPlace.xy * 0.41 + vPlace.zx * 0.37);
          diffuseColor.rgb *= 0.74 + wide.g * 0.52; // no two stretches of wall age alike
          roughnessFactor = clamp(roughnessFactor + (wide.r - 0.5) * 0.25, 0.05, 1.0);
          #ifdef USE_MAP
            // Seen from close by, every surface has a grain of its own, finer than its pattern.
            grain = mix(texture2D(uGrain, vMapUv * 4.7), texture2D(uGrain, vMapUv.yx * 1.31 + 0.37), 0.42);
            diffuseColor.rgb *= 1.0 + (grain.b - 0.5) * 1.05 * uClose.x; roughnessFactor = clamp(roughnessFactor + (grain.a - 0.5) * 0.34 * uClose.x, 0.05, 1.0);
          #endif
          if (uClose.y > 0.0 && abs(up.y) < 0.6) {
            // Water found its way down here for years: dark where it ran, pale where it dried, brown below everything made of iron.
            float along = vPlace.x * 0.93 + vPlace.z * 1.07; vec4 thin = texture2D(uNoise, vec2(along * 0.61, vPlace.y * 0.022 + wide.g * 0.05)), broad = texture2D(uNoise, vec2(along * 0.115, vPlace.y * 0.031));
            float ran = smoothstep(0.50, 0.68, thin.b * 0.55 + broad.g * 0.5) * uClose.y, dried = smoothstep(0.60, 0.72, thin.r * 0.62 + broad.b * 0.42) * uClose.y;
            diffuseColor.rgb *= 1.0 - ran * 0.46; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.35 + vec3(0.040, 0.038, 0.032), dried * 0.55);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 0.80, 0.56), smoothstep(0.58, 0.72, broad.a * 0.35 + thin.a * 0.30 + broad.r * 0.42) * uClose.y * 0.7);
            roughnessFactor = clamp(roughnessFactor - ran * 0.14 + dried * 0.08, 0.05, 1.0);
          }
          if (uWeather.w > 0.0) {
            vec2 wall = vec2(vPlace.x * 0.95 + vPlace.z, vPlace.y * 0.9 + vPlace.x * 0.12);
            float a = texture2D(uNoise, wall * 0.13).r * 0.62 + texture2D(uNoise, wall * 0.71).g * 0.30 + (texture2D(uNoise, wall * 2.7).b - 0.5) * 0.10;
            float bare = smoothstep(0.572, 0.590, a) * uWeather.w, lip = smoothstep(0.548, 0.573, a) * uWeather.w - bare;
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.105, 0.052, 0.027), vec3(0.20, 0.115, 0.06), texture2D(uNoise, wall * 3.3).a), bare * 0.86) * (1.0 + lip * 0.22);
            roughnessFactor = mix(roughnessFactor, 0.92, bare); metalnessFactor *= 1.0 - bare * 0.8;
          }
          diffuseColor.rgb *= 1.0 + vWear * step(0.001, uWeather.y) * (tight.b - 0.40) * 0.9; // corners have been knocked against, here more and there less
          float worn = vWear * uWeather.y * smoothstep(0.36, 0.56, tight.g + vWear * 0.08);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.40, 0.37), worn * 0.75);
          roughnessFactor = mix(roughnessFactor, 0.34, worn); metalnessFactor = mix(metalnessFactor, 0.85, worn * 0.8);
          float settled = smoothstep(0.45, 0.95, up.y) * uWeather.x * smoothstep(0.25, 0.70, wide.r * 0.6 + tight.r * 0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.200, 0.185, 0.155), settled * 0.72);
          roughnessFactor = mix(roughnessFactor, 0.96, settled); metalnessFactor *= 1.0 - settled * 0.9;
          puddle = uWeather.z * smoothstep(0.92, 0.99, up.y) * smoothstep(0.50, 0.565, wide.r * 0.75 + wide.b * 0.25 + (tight.r - 0.5) * 0.05);
          #ifdef FLOOD
            puddle = 1.0;
          #endif
          #ifdef STREET
            puddle = uWeather.z * smoothstep(0.92, 0.99, up.y) * smoothstep(0.455, 0.535, wide.r * 0.70 + wide.b * 0.25 + (tight.r - 0.5) * 0.10 + 0.012);
          #endif
          float damp_ = uWeather.z * smoothstep(0.38, 0.55, wide.r * 0.75 + wide.b * 0.25);
          diffuseColor.rgb *= 1.0 - damp_ * 0.38 - puddle * 0.30;
          roughnessFactor = mix(mix(roughnessFactor, 0.26, damp_ * 0.7), 0.045, puddle);
          rainy = uRain.x > 0.001 ? rainAt(vPlace) : 0.0;
          if (rainy > 0.0) {
            // Everything out here is wet: darker, and with a skin of water that catches every light. Down walls it runs in streaks.
            float runs = texture2D(uNoise, vec2((vPlace.x + vPlace.z) * 0.9, vPlace.y * 0.045 + uTime * 0.012)).a, film = rainy * mix(0.35 + 0.65 * smoothstep(0.45, 0.62, runs), 1.0, smoothstep(0.3, 0.8, up.y));
            diffuseColor.rgb *= 1.0 - 0.34 * film; roughnessFactor = mix(roughnessFactor, min(roughnessFactor, mix(mix(0.62, 0.50, clamp(up.y, 0.0, 1.0)), 0.32, metalnessFactor)), film * 0.85);
          }
        }`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        #ifdef USE_NORMALMAP_TANGENTSPACE
          normal = normalize(normal + tbn * vec3((grain.rg - 0.5) * 0.95 * uClose.x, 0.0));
        #endif
        normal = normalize(mix(normal, nonPerturbedNormal, puddle * 0.97));`)
      .replace('#include <opaque_fragment>', /* glsl */ `
        ${w.mirror ? /* glsl */ `
        {
          vec2 at = gl_FragCoord.xy / uResolution; vec3 eye = normalize(vViewPosition);
          float ripple = texture2D(uNoise, vPlace.xz * 0.9 + uTime * 0.012).b - 0.5;
          #ifdef FLOOD
            ripple = (texture2D(uNoise, vPlace.xz * 0.11 + uTime * 0.010).g + texture2D(uNoise, vPlace.xz * vec2(0.23, 0.31) - uTime * 0.013).b - 1.0) * 3.2;
          #endif
          vec2 rain = vec2(0.0);
          if (rainy > 0.0) { rain = rings(vPlace.xz, uTime) * smoothstep(34.0, 8.0, length(vViewPosition)) * rainy; ripple += (rain.x + rain.y) * 2.2 * (1.0 - 0.6 * puddle); }
          at += (normal.xy - nonPerturbedNormal.xy) * 0.035 + ripple * 0.0035 * puddle + rain * vec2(0.010, 0.022) * (0.35 + 0.65 * puddle);
          float fresnel = 0.035 + 0.965 * pow(1.0 - clamp(dot(eye, normal), 0.0, 1.0), 5.0);
          #ifdef FLOOD
            fresnel = 0.20 + 0.80 * pow(1.0 - clamp(dot(eye, normal), 0.0, 1.0), 3.0); // dark water under bright air shows more sky than glass would
          #endif
          vec3 seen = textureLod(uReflection, vec2(at.x, 1.0 - at.y), mix(roughnessFactor * 7.0, 0.35, puddle)).rgb;
          float shine = mix(0.55 * (1.0 - roughnessFactor), 1.55, puddle);
          #ifdef POLISH
            seen = mix(textureLod(uReflection, vec2(at.x, 1.0 - at.y), 0.6 + roughnessFactor * 6.0).rgb, seen, puddle); fresnel = 0.075 + 0.925 * pow(1.0 - clamp(dot(eye, nonPerturbedNormal), 0.0, 1.0), 4.2); shine = mix(1.25 * (1.0 - roughnessFactor * 0.8), 1.4, puddle);
          #endif
          #ifdef FLOOD
            seen *= mix(vec3(0.34, 0.40, 0.31), vec3(0.58, 0.64, 0.68), step(0.001, uRain.x)); // it is green down there
          #endif
          if (rainy > 0.0) {
            // Rough and wet: every light is drawn out into a long streak towards the eye.
            float reach = mix(0.040, 0.010, puddle), lod = mix(2.0, 0.25, puddle); vec3 drawn = seen * 0.24;
            for (int i = 1; i < 5; i++) { float k = float(i) * reach, w = 0.095 * (1.25 - float(i) * 0.125); drawn += (textureLod(uReflection, vec2(at.x, 1.0 - at.y - k), lod + float(i) * 0.25).rgb + textureLod(uReflection, vec2(at.x, 1.0 - at.y + k), lod + float(i) * 0.25).rgb) * w; }
            seen = mix(seen, drawn, rainy); fresnel = mix(fresnel, 0.10 + 0.90 * pow(1.0 - clamp(dot(eye, nonPerturbedNormal), 0.0, 1.0), 3.2), rainy); shine = mix(shine, mix(0.62, 1.75, puddle), rainy);
            seen *= 0.75 + 0.5 * smoothstep(0.02, 0.30, max(seen.r, max(seen.g, seen.b))); // lights carry further than walls
            seen *= 1.0 + clamp(rain.x - rain.y, -0.6, 1.6) * 0.55;
          }
          outgoingLight += seen * uReflect * fresnel * shine;
        }` : ''}
        #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', 'vec4 mist = fogAt(vPlace); gl_FragColor.rgb = mix(gl_FragColor.rgb, mist.rgb, mist.a);')
  }
  material.customProgramCacheKey = () => `weather-${w.mirror ? 1 : 0}${w.flood ? 'f' : ''}${w.street ? 's' : ''}${w.polish ? 'p' : ''}`
  return material
}

export type MaterialName =
  | 'panel' | 'steel' | 'dark' | 'concrete' | 'floor' | 'enamel' | 'accent' | 'rubber' | 'moss' | 'grate' | 'silhouette' | 'leaf' | 'ground'
  | 'street' | 'paving' | 'brick' | 'bark' | 'wood' | 'turf' | 'water' | 'foliage' | 'grass' | 'cloth' | 'marble' | 'carpet' | 'ceiling' | 'metal' | 'hull' | 'trim' | 'pad'

/** The library: one material each, so everything made of the same stuff is drawn together. */
export class Materials {
  readonly all: Record<MaterialName, THREE.MeshStandardMaterial>
  /** Draws nothing but the depth of leaves. Crowns are hundreds of sprigs deep, and only the front ones are worth lighting. */
  private leaves: THREE.MeshStandardMaterial
  constructor(forge: TextureForge) {
    const from = (recipe: Recipe, options: THREE.MeshStandardMaterialParameters, w: Weather) => {
      const s = forge.get(recipe)
      return weather(new THREE.MeshStandardMaterial({
        map: s.map, normalMap: s.normalMap, roughnessMap: s.orm, metalnessMap: s.orm, aoMap: s.orm, roughness: 1, metalness: 1, vertexColors: true, ...options,
      }), w)
    }
    this.all = {
      panel: from('panel', { normalScale: new THREE.Vector2(1, 1) }, { dust: 0.6, wear: 0.8, peel: 1, grain: 0.9, runs: 0.55 }),
      steel: from('steel', {}, { dust: 0.55, wear: 1, grain: 0.9, runs: 0.3 }),
      dark: from('steel', { color: 0x6d7276 }, { dust: 0.8, wear: 0.7, grain: 0.9, runs: 0.3 }),
      concrete: from('concrete', {}, { dust: 0.7, wear: 0.15, grain: 1.25, runs: 0.9 }),
      ground: from('concrete', {}, { dust: 0.5, wear: 0.1, wet: 1, grain: 1.2 }),
      floor: from('floor', {}, { dust: 0.35, wet: 1, mirror: true, grain: 1.0 }),
      enamel: from('enamel', {}, { dust: 0.25, wear: 0.9, grain: 0.6, runs: 0.15 }),
      accent: from('enamel', { color: 0xb0512c }, { dust: 0.2, wear: 1, grain: 0.6, runs: 0.15 }),
      hull: from('paint', {}, { dust: 0.12, wear: 0.8, grain: 0.35 }),
      trim: from('paint', { color: 0xb8492a }, { dust: 0.12, wear: 0.9, grain: 0.35 }),
      pad: from('asphalt', { color: 0xd8c8b8, normalScale: new THREE.Vector2(0.55, 0.55) }, { dust: 0.7, grain: 1.0 }),
      rubber: from('rubber', {}, { dust: 0.7, grain: 0.8 }),
      moss: from('moss', { side: THREE.DoubleSide }, { grain: 0.5 }),
      leaf: from('moss', { side: THREE.DoubleSide }, { grain: 0.3 }),
      grate: from('steel', { alphaTest: 0.5, side: THREE.DoubleSide }, { dust: 0.3, wear: 0.4, grain: 0.6 }),
      silhouette: from('steel', { color: 0x1a1d1f }, { dust: 0.1, grain: 0.5 }),
      street: from('asphalt', {}, { wet: 1, mirror: true, street: true, grain: 1.0 }),
      paving: from('paving', { normalScale: new THREE.Vector2(1.1, 1.1) }, { wet: 1, mirror: true, grain: 1.1 }),
      brick: from('brick', {}, { dust: 0.2, grain: 1.15, runs: 0.55 }),
      bark: from('bark', { normalScale: new THREE.Vector2(1.4, 1.4) }, { grain: 0.9 }),
      wood: from('wood', {}, { dust: 0.15, wear: 0.1, grain: 0.9, runs: 0.3 }),
      turf: from('turf', {}, { grain: 1.1 }),
      marble: from('marble', {}, { dust: 0.22, wet: 0.5, mirror: true, polish: true, grain: 0.3 }),
      carpet: from('carpet', {}, { dust: 0.2, grain: 0.9 }),
      ceiling: from('ceiling', {}, { dust: 0.1, grain: 0.7 }),
      metal: from('metal', {}, { dust: 0.35, wear: 0.25, grain: 0.5, runs: 0.2 }),
      water: weather(new THREE.MeshStandardMaterial({ color: 0x0b1512, roughness: 0.06, metalness: 0, vertexColors: true }), { wet: 1, mirror: true, flood: true }),
      foliage: weather(new THREE.MeshStandardMaterial({ color: 0xc2c2c2, map: forge.sprig, alphaTest: 0.42, side: THREE.DoubleSide, envMapIntensity: 0.6, roughness: 0.95, metalness: 0, vertexColors: true }), { grain: 0 }),
      grass: weather(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85, metalness: 0, vertexColors: true }), {}),
      cloth: weather(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95, metalness: 0, vertexColors: true }), {}),
    }
    // An open grating: the holes are cut in the shader, so they stay sharp at any distance.
    const grate = this.all.grate, cut = grate.onBeforeCompile
    grate.onBeforeCompile = (shader, renderer) => {
      cut(shader, renderer)
      shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', /* glsl */ `
        { vec2 g = abs(fract(vMapUv * vec2(22.0, 9.0)) - 0.5); if (g.x < 0.33 && g.y < 0.42) discard; }`)
    }
    grate.customProgramCacheKey = () => 'grate'
    Materials.sway(this.all.leaf)
    const { map, alphaTest, side } = this.all.foliage, cutOut = this.leaves = weather(new THREE.MeshStandardMaterial({ map, alphaTest, side, vertexColors: true, colorWrite: false }), {})
    for (const m of [this.all.foliage, cutOut]) Materials.wind(m, 'foliage')
    const same = cutOut.onBeforeCompile
    cutOut.onBeforeCompile = (shader, renderer) => {
      same(shader, renderer)
      // Far away the holes between leaves would swallow the leaves; keep the crowns full.
      shader.fragmentShader = /* glsl */ `uniform sampler2D map; varying vec2 vMapUv;
        void main() { float a = texture2D(map, vMapUv).a; vec2 x = dFdx(vMapUv) * 512.0, y = dFdy(vMapUv) * 512.0; a *= 1.0 + max(0.0, 0.5 * log2(max(dot(x, x), dot(y, y)))) * 0.28; if (a < ${alphaTest.toFixed(2)}) discard; gl_FragColor = vec4(1.0); }`
    }
    cutOut.customProgramCacheKey = () => 'leaves'
    Object.assign(this.all.foliage, { depthFunc: THREE.EqualDepth, depthWrite: false })
    Materials.wind(this.all.grass, 'grass')
    Materials.wind(this.all.cloth, 'cloth')
    // Moss thins out towards the edge of each patch instead of ending in a line; `aWear` is the distance from its middle.
    const moss = this.all.moss, plain = moss.onBeforeCompile
    moss.onBeforeCompile = (shader, renderer) => {
      plain(shader, renderer)
      shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', 'if (vWear > 0.001 && texture2D(uNoise, vPlace.xz * 0.45).r * 0.55 + texture2D(uNoise, vPlace.xz * 1.9).g * 0.45 < 0.16 + vWear * 0.52) discard;')
    }
    moss.customProgramCacheKey = () => 'moss'
  }
  /** Leaves and grass move in the wind; `aWear` holds how far each point may travel. */
  private static sway(m: THREE.MeshStandardMaterial) {
    const base = m.onBeforeCompile
    m.onBeforeCompile = (shader, renderer) => {
      base(shader, renderer)
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { float w = aWear, t = uTime; transformed += vec3(sin(t * 1.3 + position.x * 1.1 + position.y * 0.6) + 0.45 * sin(t * 3.1 + position.x * 4.0), 0.12 * sin(t * 2.2 + position.x * 3.0), 0.7 * sin(t * 1.1 + position.x * 0.8 + 2.0)) * w * 0.10; }`)
    }
    m.customProgramCacheKey = () => 'sway'
  }
  /**
   * Things that live outdoors. Gusts cross the whole place, so everything leans together; the robot parts grass and sets leaves
   * trembling; thin things glow when the sun is behind them. `aWear` holds how far each point may travel.
   */
  private static wind(m: THREE.MeshStandardMaterial, kind: 'foliage' | 'grass' | 'cloth') {
    const base = m.onBeforeCompile
    m.onBeforeCompile = (shader, renderer) => {
      base(shader, renderer)
      shader.vertexShader = 'uniform float uTime, uWind; uniform vec4 uRobot; uniform sampler2D uNoise;\n' + shader.vertexShader.replace('#include <project_vertex>', /* glsl */ `
        vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        mvPosition = modelMatrix * mvPosition;
        {
          vec3 q = mvPosition.xyz; float w = aWear, t = uTime;
          float gust = textureLod(uNoise, vec2(q.x * 0.018 - t * 0.030, q.z * 0.018 + t * 0.006), 0.0).r, lull = smoothstep(0.30, 0.72, gust);
          ${kind === 'cloth'
    ? 'float a = t * 3.4 - q.x * 1.7 - q.y * 1.3; mvPosition.xyz += vec3(0.05 * sin(a * 0.7), 0.04 * sin(a), 0.22 * sin(a) + 0.10 * sin(a * 2.3 + q.y * 3.0)) * w * (0.35 + lull) + vec3(-0.30, 0.20, 0.06) * w * uWind * (0.5 + lull) + vec3(0.0, 0.10, 0.16) * w * uWind * sin(t * 9.0 - q.x * 2.6 - q.y * 2.0);'
    : 'mvPosition.xyz += vec3(-0.9 * lull + 0.28 * sin(t * 2.1 + q.x * 1.3 + q.y), 0.10 * sin(t * 2.7 + q.x * 2.0 + q.z), 0.30 * lull + 0.22 * sin(t * 1.7 + q.z * 1.4 + q.y * 0.7)) * w * 0.20 + 0.012 * w * vec3(sin(t * 9.0 + q.x * 21.0), sin(t * 8.0 + q.z * 17.0), sin(t * 10.0 + q.y * 19.0)) * lull + vec3(-0.34 - 0.30 * lull + 0.10 * sin(t * 5.3 + q.x * 1.9 + q.z), -0.10 - 0.08 * lull, 0.05 * sin(t * 6.1 + q.z * 2.3)) * w * uWind;'}
          vec2 away = q.xz - uRobot.xz; float far = length(away), low = smoothstep(2.6, 0.2, abs(q.y - uRobot.y - 0.3));
          float push = exp(-far * far * 1.6) * 0.42 * low + uRobot.w * exp(-far * 0.85) * (0.30 + 0.12 * sin(t * 17.0 - far * 6.0)) * smoothstep(5.0, 0.5, uRobot.y - q.y) * step(q.y, uRobot.y + 0.4);
          mvPosition.xz += away / max(far, 0.05) * push * min(w, 1.2); mvPosition.y -= push * w * 0.45;
        }
        mvPosition = viewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`)
      shader.fragmentShader = 'uniform vec3 uSun, uSunLight;\n' + shader.fragmentShader
        // Leaf normals point out of the crown whichever side is seen, so a crown is shaded like one soft shape.
        .replace('#include <normal_fragment_begin>', kind === 'cloth' ? '#include <normal_fragment_begin>' : 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <opaque_fragment>', /* glsl */ `
          { float through = pow(max(dot(normalize(vPlace - cameraPosition), uSun), 0.0), 3.0); outgoingLight += diffuseColor.rgb * uSunLight * (${kind === 'cloth' ? '0.10 + 0.35' : '0.10 + 0.75'} * through);
            ${kind === 'foliage' ? 'outgoingLight /= 1.0 + 0.95 * max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); /* sunlit leaves stay green instead of burning out */' : ''} }
          #include <opaque_fragment>`)
      // Which leaves are in front has already been settled by `leaves`, so here every pixel is painted exactly once.
      if (kind === 'foliage') { shader.vertexShader = `invariant gl_Position;\n${shader.vertexShader}`; shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', '') }
    }
    m.customProgramCacheKey = () => `wind-${kind}`
  }
  /** Everything with leaves needs this once: their depth goes in front of the leaves themselves, and after all solid things. */
  prepare(group: THREE.Object3D) {
    const crowns: THREE.Mesh[] = []
    group.traverse((o) => { if (o instanceof THREE.Mesh && o.material === this.all.foliage) crowns.push(o) })
    for (const o of crowns) {
      let depth: THREE.Mesh
      if (o instanceof THREE.InstancedMesh) { const twin = new THREE.InstancedMesh(o.geometry, this.leaves, 0); twin.instanceMatrix = o.instanceMatrix; twin.count = o.count; twin.boundingSphere = o.boundingSphere; depth = twin } else depth = new THREE.Mesh(o.geometry, this.leaves)
      depth.matrixAutoUpdate = false; depth.renderOrder = 1; o.renderOrder = 2
      o.add(depth)
    }
  }
  dispose() { for (const m of [...Object.values(this.all), this.leaves]) m.dispose() }
}
