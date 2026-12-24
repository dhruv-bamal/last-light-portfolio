import type { Mood } from '../../engine/Stage'
import { DECK, GATE7, RAVINE, TERRACE } from './layout'

/**
 * One long evening. The sun stands low behind the scene and a little to the right; the way turns, so its light comes from a
 * slightly different side in each stretch. It is taken higher than it looks, or the ground would be black.
 */
const sun = (az: number): [number, number, number] => [Math.sin(az) * 44, 17, -Math.cos(az) * 44]
const evening: Omit<Mood, 's'> = { fog: 0x7e4640, density: 0.0074, fall: 0.020, haze: 0.30, glow: 1.0, sky: 0xa79ad0, ground: 0x7a5048, ambient: 1.0, reflections: 0.52, key: 0xffa45c, keyPower: 1500, from: sun(0.25), angle: 0.52, exposure: 1.20, bloom: 0.40, shadow: 0x080618, light: 0xffeedc }
export const moods: Mood[] = [
  { ...evening, s: TERRACE.from + 3.5, density: 0.0100 },
  { ...evening, s: 765 },
  { ...evening, s: 777 },
  { ...evening, s: RAVINE.from + 1, from: sun(0.42) },
  { ...evening, s: 833, from: sun(0.42), sky: 0x9f94cc },
  { ...evening, s: DECK.to, from: sun(0.30), sky: 0x988ec8, exposure: 1.22 },
  { ...evening, s: GATE7, from: sun(0.30), sky: 0x988ec8 },
]
