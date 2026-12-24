import type { Mood } from '../../engine/Stage'
import { APRON } from './layout'

/** The same evening, an hour of gold: the sun has found a gap under the clouds, and stands beside the ship. */
const sun = (az: number, far = 1): [number, number, number] => [Math.sin(az) * 44 * far, 17 * far, -Math.cos(az) * 44 * far]
const golden: Omit<Mood, 's'> = { fog: 0x9a5c3e, density: 0.0056, fall: 0.020, haze: 0.42, glow: 1.12, sky: 0xb4a4cc, ground: 0x8c604a, ambient: 1.04, reflections: 0.62, key: 0xffb066, keyPower: 2500, from: sun(0.30, 1.35), angle: 0.62, exposure: 1.22, bloom: 0.44, shadow: 0x0a0716, light: 0xfff0dc }
/** Places beyond the end of the way, for light only: above the clouds. */
export const ALOFT = 1010
export const moods: Mood[] = [
  { ...golden, s: APRON - 6, density: 0.0066 },
  { ...golden, s: 915 },
  { ...golden, s: 951 },
  { ...golden, s: ALOFT, fog: 0x8a5040, density: 0.0022, fall: 0.012, exposure: 1.16, bloom: 0.48, sky: 0x8a90d0, ambient: 0.9 },
]
