import type { Mood } from '../../engine/Stage'
import { BOWL, GALLERY, GATE6, TUNNEL, WAY_OUT } from './layout'

/** Night still stands above the roof; everything warm in here comes from the middle of the hall. */
const hall: Omit<Mood, 's'> = { fog: 0x1a1d1f, density: 0.0078, fall: 0.020, haze: 0.25, glow: 0.9, sky: 0x93a9b4, ground: 0x4a3d2a, ambient: 0.60, reflections: 0.46, key: 0xffc67c, keyPower: 150, from: [1.6, 9.0, -6.0], angle: 0.62, exposure: 1.24, bloom: 0.34, shadow: 0x02040a, light: 0xfff2dc }
const tunnel: Omit<Mood, 's'> = { ...hall, fog: 0x231c12, density: 0.0150, sky: 0xb8a688, ground: 0x5a4a34, ambient: 0.46, key: 0xffca84, keyPower: 74, from: [3.2, 2.7, 1.4], angle: 0.9 }
/** These change while the hall wakes up; `Chapter6` turns them. */
export const awake: { mood: Mood; asleep: Mood }[] = []
const turns = (m: Mood) => { awake.push({ mood: m, asleep: { ...m } }); return m }
export const moods: Mood[] = [
  { ...tunnel, s: TUNNEL.from + 3 },
  { ...tunnel, s: TUNNEL.to - 4 },
  turns({ ...hall, s: GALLERY.left - 1 }),
  turns({ ...hall, s: BOWL.s - 12 }),
  turns({ ...hall, s: BOWL.s, keyPower: 185 }),
  turns({ ...hall, s: BOWL.s + 12 }),
  turns({ ...hall, s: GALLERY.right - 1 }),
  { ...tunnel, s: WAY_OUT.from + 4, fog: 0x4a2616, density: 0.0125, sky: 0xe0a078, ground: 0x7a4a30, ambient: 0.62, key: 0xff9a50, keyPower: 120, from: [2.6, 3.0, -2.6], bloom: 0.40, light: 0xffeeda },
  { ...tunnel, s: GATE6 - 3, fog: 0x7a3a1c, density: 0.0165, sky: 0xffb07a, ground: 0x9a5a38, ambient: 0.70, key: 0xff9a50, keyPower: 170, from: [4.2, 2.6, -1.6], bloom: 0.46, light: 0xffeeda },
]
