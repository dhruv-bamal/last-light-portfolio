import type { Mood } from '../../engine/Stage'

const over: Mood['from'] = [2.6, 8.2, 5.4]
const deep = { fall: 0.012, haze: 0, glow: 0.8, ground: 0x1c1610, reflections: 0.42, key: 0xb9d2ff, from: over, angle: 0.72, exposure: 1.2, bloom: 0.32, shadow: 0x00040f, light: 0xf6f7ff }
const warm = { fall: 0.02, haze: 0, glow: 0.5, ground: 0x2a1c10, reflections: 0.40, key: 0xffd9a4, from: [1.6, 4.4, 3.8] as Mood['from'], angle: 0.8, exposure: 1.2, bloom: 0.28, shadow: 0x040408, light: 0xfff4e4 }

/** Blue from the machines, gold from whatever has just woken up. */
export const moods: Mood[] = [
  { ...deep, s: 243, fog: 0x0c1c36, density: 0.034, sky: 0x5a86c0, ambient: 0.46, keyPower: 40, from: [1.4, 3.0, 3.8] },
  { ...deep, s: 251, fog: 0x0e2a58, density: 0.0165, sky: 0x6f9fe6, ambient: 0.62, keyPower: 150 },
  { ...deep, s: 268, fog: 0x0e2a58, density: 0.0165, sky: 0x6f9fe6, ambient: 0.62, keyPower: 150 },
  { ...deep, s: 286, fog: 0x102a50, density: 0.0185, sky: 0x7aa2dc, ambient: 0.62, keyPower: 150 },
  { ...deep, s: 296, fog: 0x0e2446, density: 0.021, sky: 0x7aa2dc, ambient: 0.58, keyPower: 140 },
  { ...warm, s: 304, fog: 0x1a1a22, density: 0.020, sky: 0x8a93a6, ambient: 0.66, keyPower: 95, from: [1.8, 5.8, 4.6] },
  { ...warm, s: 317, fog: 0x161c2a, density: 0.021, sky: 0x8a93a6, ambient: 0.62, keyPower: 90, from: [1.8, 5.8, 4.6] },
  { ...deep, s: 325, fog: 0x0a2048, density: 0.0125, sky: 0x6a98e2, ambient: 0.60, keyPower: 170 },
  { ...deep, s: 337, fog: 0x0a2048, density: 0.0125, sky: 0x6a98e2, ambient: 0.60, keyPower: 170 },
  { ...deep, s: 345, fog: 0x121c2e, density: 0.021, sky: 0x86a0c4, ambient: 0.60, keyPower: 70, from: [1.6, 4.4, 3.8] },
  { ...warm, s: 358, fog: 0x1c1814, density: 0.020, sky: 0xa09078, ambient: 0.62, keyPower: 62 },
  { ...warm, s: 365, fog: 0x1a1a1c, density: 0.021, sky: 0x9a9488, ambient: 0.60, keyPower: 62 },
  ...[373, 381.6].map((s): Mood => ({ ...deep, s, fog: 0x22303e, density: 0.018, sky: 0x9ab0c8, ambient: 0.72, keyPower: 210, key: 0xc8dcf0, from: [3.4, 10, 2.6], light: 0xf4f8ff })),
]
