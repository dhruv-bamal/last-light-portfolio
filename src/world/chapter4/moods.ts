import type { Mood } from '../../engine/Stage'
import { BRIDGE, EXCHANGE, HALL, PIT, PLAZA } from './layout'

/** Night, and rain. What light there is comes from signs, from windows, and from clouds that a whole city shines on. */
const rain: Omit<Mood, 's' | 'fog' | 'density'> = { fall: 0.02, haze: 0.2, glow: 0.9, sky: 0x6f9aa8, ground: 0x2c1a14, ambient: 1.55, reflections: 0.62, key: 0xa9d2de, keyPower: 340, from: [5.5, 13, -8.5], angle: 0.62, exposure: 1.32, bloom: 0.34, shadow: 0x00070b, light: 0xf6f8f4 }
const slate = 0x10222a

export const moods: Mood[] = [
  { ...rain, s: PLAZA.from + 3.2, fog: slate, density: 0.0150 },
  { ...rain, s: 396, fog: 0x12262e, density: 0.0135 },
  { ...rain, s: PIT.from + 2, fog: 0x0f2129, density: 0.0165 },
  { ...rain, s: EXCHANGE.from - 1, fog: 0x0e2028, density: 0.0185, from: [4.5, 12, -5] },
  { ...rain, s: EXCHANGE.to, fog: 0x0f2027, density: 0.0185, from: [4.5, 12, -5] },
  { ...rain, s: BRIDGE.from - 2, fog: 0x12272f, density: 0.0140 },
  { ...rain, s: BRIDGE.to, fog: 0x13292f, density: 0.0130 },
  { ...rain, s: HALL.from - 1.5, fog: 0x14252a, density: 0.0150 },
  { ...rain, s: HALL.from + 3, fog: 0x1a2420, density: 0.0140, sky: 0x8fa396, ground: 0x2c2114, ambient: 1.05, reflections: 0.46, key: 0xf0dcb4, keyPower: 170, from: [1.8, 5.6, 4.6], angle: 0.8, bloom: 0.28 },
  { ...rain, s: HALL.to - 3, fog: 0x1a2420, density: 0.0140, sky: 0x8fa396, ground: 0x2c2114, ambient: 1.05, reflections: 0.46, key: 0xf0dcb4, keyPower: 170, from: [1.8, 5.6, 4.6], angle: 0.8, bloom: 0.28 },
  { ...rain, s: HALL.to + 3, fog: 0x15272f, density: 0.0140 },
]
