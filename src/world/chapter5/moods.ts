import type { Mood } from '../../engine/Stage'
import { ARCHIVE, ATRIUM, CORRIDOR, GATE, LOBBY, OFFICE } from './layout'

/** Light that was chosen by a committee: cool, even, and most of it switched off. Outside it is still raining. */
const cold: Omit<Mood, 's'> = { fog: 0x16201f, density: 0.0125, fall: 0.012, haze: 0, glow: 0.7, sky: 0x9fb8b2, ground: 0x343c39, ambient: 0.62, reflections: 0.50, key: 0xdcefe6, keyPower: 110, from: [2.0, 4.6, 4.2], angle: 0.85, exposure: 1.24, bloom: 0.30, shadow: 0x000706, light: 0xf4faf6 }
export const moods: Mood[] = [
  { ...cold, s: LOBBY.from + 3 },
  { ...cold, s: LOBBY.to - 2 },
  { ...cold, s: ATRIUM.from + 5, fog: 0x14232a, density: 0.0115, sky: 0x8fb0bc, ambient: 0.74, key: 0xc4dfe8, keyPower: 230, from: [3.0, 12, 4.0], angle: 0.7, bloom: 0.34 },
  { ...cold, s: ATRIUM.to - 2, fog: 0x14232a, density: 0.0115, sky: 0x8fb0bc, ambient: 0.74, key: 0xc4dfe8, keyPower: 230, from: [3.0, 12, 4.0], angle: 0.7, bloom: 0.34 },
  { ...cold, s: OFFICE.from + 4, fog: 0x151e1e, ground: 0x6c7672, ambient: 0.58, keyPower: 62, from: [1.4, 3.0, 3.4], angle: 0.95 },
  { ...cold, s: OFFICE.to - 2, fog: 0x151e1e, ground: 0x6c7672, ambient: 0.58, keyPower: 62, from: [1.4, 3.0, 3.4], angle: 0.95 },
  { ...cold, s: ARCHIVE.from + 4, fog: 0x121c1b, density: 0.0135, ambient: 0.54, keyPower: 105, from: [2.0, 6.4, 5.0], angle: 0.8 },
  { ...cold, s: ARCHIVE.to - 2, fog: 0x121c1b, density: 0.0135, ambient: 0.54, keyPower: 105, from: [2.0, 6.4, 5.0], angle: 0.8 },
  { ...cold, s: CORRIDOR.from + 3, fog: 0x171c1a, ground: 0x646c66, ambient: 0.52, keyPower: 60, from: [1.4, 3.0, 3.4], angle: 0.95 },
  { ...cold, s: GATE - 2, fog: 0x2a2114, density: 0.0165, sky: 0xc8ac80, ground: 0x6a5230, ambient: 0.54, key: 0xffd9a0, keyPower: 66, from: [1.4, 3.0, 3.4], angle: 0.95, bloom: 0.36 },
]
