import type { Mood } from '../../engine/Stage'
import { GATE, HALL } from './layout'

/** The same low sun for the whole campus: ahead and a little behind the scene, so everything has a bright edge. */
const sun: Mood['from'] = [21, 25, -19]
const morning = { fall: 0.045, haze: 0.45, glow: 1.5, sky: 0xb7c3bd, ground: 0x45402c, ambient: 1.0, reflections: 0.5, key: 0xffdba6, keyPower: 900, from: sun, angle: 0.5, exposure: 1.10, bloom: 0.24, shadow: 0x02090c, light: 0xfff4e2 }
const inside = { fall: 0.02, glow: 0.5, sky: 0x6d8084, ground: 0x2a2018, ambient: 0.95, reflections: 0.40, key: 0xe6dfc6, keyPower: 60, from: [1.8, 6.2, 4.4] as Mood['from'], angle: 0.75, exposure: 1.25, bloom: 0.24, shadow: 0x00080a, light: 0xfff6ea }

export const moods: Mood[] = [
  { ...morning, s: 106, fog: 0x9aa7a2, density: 0.0115 },
  { ...morning, s: 128, fog: 0x9ba8a3, density: 0.0125 },
  { ...morning, s: 146, fog: 0x95a39c, density: 0.013 },
  { ...morning, s: 157, fog: 0x8a9992, density: 0.017, ambient: 0.9 },
  { ...inside, s: HALL.from + 2.5, fog: 0x2a3636, density: 0.012 },
  { ...inside, s: HALL.to - 7, fog: 0x2e3835, density: 0.012 },
  { ...morning, s: 188.5, fog: 0xa3a596, density: 0.0115, key: 0xffd49a, keyPower: 960 },
  { ...morning, s: 210, fog: 0xa09f90, density: 0.0125, key: 0xffcf92, keyPower: 900 },
  { s: GATE + 3.5, fog: 0x0c1522, density: 0.030, fall: 0.02, glow: 0.6, sky: 0x4a6a92, ground: 0x0c0f16, ambient: 0.42, reflections: 0.34, key: 0xa8c8ec, keyPower: 34, from: [1.4, 3.2, 3.8], angle: 0.8, exposure: 1.15, bloom: 0.26, shadow: 0x00040e, light: 0xf6f8ff },
  { s: GATE + 12, fog: 0x12263f, density: 0.036, fall: 0.02, glow: 0.8, sky: 0x5a86c0, ground: 0x10141e, ambient: 0.5, reflections: 0.36, key: 0xa8c8ec, keyPower: 34, from: [1.4, 3.2, 3.8], angle: 0.8, exposure: 1.15, bloom: 0.28, shadow: 0x00040e, light: 0xf6f8ff },
]
