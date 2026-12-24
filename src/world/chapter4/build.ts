import * as THREE from 'three'
import { rng, smooth } from '../../core/math'
import type { Steps } from '../../core/steps'
import type { Materials } from '../../engine/materials'
import { type Cover, glyphs, type House, type Pane, pictures } from '../../fx/city'
import { box, cable, circle, cylinder, type P2, plate, ring, round, rubble, sphere, tube } from '../geometry'
import { FRONT, HALF, kit, type Kit, type Layer } from '../kit'
import type { Path } from '../path'
import { detail4 } from './detail'
import { AVENUE, BRIDGE, CANAL, CEIL, DOORS, EXCHANGE, FALLEN, HALL, PIT, PLAZA, SHAFT, STREET, TRAM } from './layout'

const Y = STREET
export const CORAL = 0xff5a36, AMBER = 0xffab4a, TEAL = 0x35d6c8, ICE = 0x9fdcff
/** The houses stand this far behind the path; the pavement before them is a hand higher than the road. */
export const WALL = -7.2
export const KERB = 0.14
/** Along the front of a shop or house: how wide a bay is, what is on the ground floor. */
interface Front { s0: number; s1: number; floors: number; d?: number; y?: number; bay?: number; tint?: number; ground?: 'shop' | 'shutter' | 'plain'; lit?: number; seed: number; balconies?: number }

/** A sign: where it hangs, what it shows, and what it does to the wall behind it. */
export interface Sign { s: number; y: number; d: number; ry: number; lines: (readonly (readonly [number, number])[])[]; color: number; r?: number; bad?: number; lamp?: number; box?: [number, number] }
const G = (seed: number, n: number, size: number, down = true) => glyphs(seed, n, size, down)
export const signs: Sign[] = [
  { s: 383.9, y: Y + 6.0, d: WALL + 0.72, ry: 0, lines: [...pictures.arrow(0.62)], color: TEAL, lamp: 20, box: [1.9, 1.0] },
  { s: 385.5, y: Y + 5.6, d: -5.9, ry: 0.35, lines: [...G(3, 4, 0.62), ...pictures.frame(1.0, 3.6)], color: CORAL, bad: 0.35, lamp: 34, box: [1.15, 3.75] },
  { s: 402.2, y: Y + 6.4, d: -5.8, ry: -0.30, lines: [...G(12, 5, 0.66), ...pictures.frame(1.05, 4.5)], color: AMBER, lamp: 36, box: [1.2, 4.7] },
  { s: 408.4, y: Y + 4.55, d: WALL + 0.62, ry: 0, lines: pictures.umbrella(0.62), color: CORAL, lamp: 30, bad: 0.12 },
  { s: 411.5, y: Y + 4.35, d: WALL + 0.60, ry: 0, lines: G(21, 4, 0.52, false), color: ICE, lamp: 16 },
  { s: 415.4, y: Y + 7.2, d: -5.9, ry: 0.32, lines: [...G(27, 3, 0.62), ...pictures.frame(1.0, 2.9)], color: TEAL, bad: 0.5, lamp: 26, box: [1.15, 3.05] },
  { s: 450.2, y: Y + 4.45, d: -4.72, ry: 0, lines: pictures.bowl(0.56), color: AMBER, lamp: 40 },
  { s: 447.2, y: Y + 7.4, d: -5.9, ry: 0.30, lines: [...G(33, 4, 0.58), ...pictures.frame(0.95, 3.4)], color: CORAL, lamp: 30, bad: 0.08, box: [1.1, 3.55] },
  { s: 487.6, y: Y + 9.2, d: -11.2, ry: 0, lines: pictures.fish(1.35), color: TEAL, lamp: 44, r: 0.045 },
  { s: 491.4, y: Y + 6.4, d: -9.4, ry: 0.28, lines: [...G(41, 5, 0.62), ...pictures.frame(1.0, 4.3)], color: AMBER, lamp: 30, box: [1.15, 4.45] },
  // Down the avenue, one behind the other, until the haze swallows them.
  ...([[-6.0, 7.6, -13, CORAL, 4, 0.72], [6.1, 9.4, -16, TEAL, 5, 0.72], [-6.1, 12.5, -21, AMBER, 5, 0.85], [6.0, 5.6, -24, CORAL, 3, 0.75], [-5.8, 6.4, -32, TEAL, 4, 0.95], [5.8, 13.5, -35, AMBER, 6, 1.0], [-5.6, 15, -48, CORAL, 6, 1.3], [5.6, 8, -52, ICE, 4, 1.2], [-5.4, 9, -68, AMBER, 5, 1.5], [5.4, 17, -74, CORAL, 6, 1.7]] as const).map(([x, y, z, color, n, size], i): Sign => ({ s: AVENUE.s + x, y: Y + y, d: z, ry: 0, lines: [...G(60 + i, n, size), ...pictures.frame(size * 1.6, size * 1.25 * n + size * 0.7)], color, r: 0.03 + size * 0.012, bad: i % 4 === 1 ? 0.3 : 0.02, box: [size * 1.8, size * 1.25 * n + size] })),
  { s: 464.6, y: Y + 8.6, d: -13.6, ry: 0.25, lines: [...G(52, 5, 0.9), ...pictures.frame(1.45, 6.2)], color: CORAL, lamp: 44, bad: 0.2, r: 0.04, box: [1.6, 6.4] },
]
/** Lanterns over the street and lamps on posts: along, up, towards the camera, colour, strength. */
export const LAMPS: [number, number, number, number, number, boolean][] = [
  [390.0, Y + 5.3, -3.0, AMBER, 60, false], [398.6, Y + 5.3, -3.0, ICE, 46, true], [415.8, Y + 5.3, -3.0, AMBER, 50, false], [448.0, Y + 5.3, -3.0, ICE, 46, true], [493.6, Y + 5.2, -3.2, AMBER, 60, false], [524.6, Y + 4.8, -3.0, ICE, 60, false], [530.6, Y + 4.8, -3.0, ICE, 60, false],
]

/** Every surface of the city that never moves. */
export function* buildCity(materials: Materials, path: Path): Steps<{ group: THREE.Group; below: THREE.Group; panes: Pane[]; drips: THREE.Vector3[] }> {
  const k = kit(materials, path, 4040), under = kit(materials, path, 4041), panes: Pane[] = [], drips: THREE.Vector3[] = []
  const { put, run, r, at, p, batch, debris } = k, flat = (y: number) => ({ open: true, y: () => y })
  const pane = (s: number, y: number, d: number, w: number, h: number, o: Partial<Pane> & { ry?: number } = {}) => { panes.push({ m: at(s, y, d, o.ry ?? 0), w, h, ...o }); return panes.length - 1 }

  shaft(under)
  yield
  // ───────────────────────── The road ─────────────────────────
  const road = (s0: number, s1: number, back = -3.55) => run('street', [[back, 0], [FRONT, 0]], s0, s1, flat(Y))
  const pavement = (s0: number, s1: number, back = WALL) => { run('concrete', bar(-3.9, -3.5, -0.22, KERB, 0.03), s0, s1, { y: () => Y, tint: 0x8c9194 }); run('floor', [[back, KERB], [-3.88, KERB]], s0, s1, { ...flat(Y), tint: 0x9aa0a2 }) }
  yield
  // It ends at the shaft: whatever covered the lift has long since fallen in, and the way up is open towards the front.
  road(PLAZA.from, PIT.from); put('concrete', box(0.3, 0.5, FRONT - 3.6, 0.03), PLAZA.from + 0.13, Y - 0.27, (FRONT + 3.6) / 2, { tint: 0x7c8286 })
  for (const [d, a] of [[8.4, 0.25], [11.4, -0.3]] as const) { put('accent', box(0.06, 0.24, 1.9, 0.02), PLAZA.from + 1.1, Y + 0.80, d, { ry: a, tint: 0xd8a868 }); for (const e of [-0.75, 0.75]) put('dark', box(0.05, 0.92, 0.05, 0.01), PLAZA.from + 1.1 + Math.sin(a) * e, Y + 0.46, d + Math.cos(a) * e, { ry: a }) }
  road(PIT.to, CANAL.from); road(CANAL.to, DOORS + 0.2)
  pavement(PLAZA.from - 6.6, AVENUE.s - AVENUE.half); pavement(AVENUE.s + AVENUE.half, PIT.from - 0.1); pavement(PIT.to + 0.2, EXCHANGE.from); pavement(EXCHANGE.to, FALLEN.from + 3)
  road(AVENUE.s - AVENUE.half, AVENUE.s + AVENUE.half, WALL - 2)
  yield
  // Tram rails run along the whole street; the robot follows them without knowing.
  for (const [a, b] of [[PLAZA.from + 0.1, PIT.from - 0.1], [PIT.to + 0.1, FALLEN.from + 0.6]] as const) for (const d of [-0.78, 0.72]) { run('steel', bar(d - 0.035, d + 0.035, -0.02, 0.016, 0.004), a, b, { y: () => Y, tint: 0xb8c0c4 }); run('rubber', bar(d + (d < 0 ? 0.04 : -0.10), d + (d < 0 ? 0.10 : -0.04), -0.02, 0.006, 0.001), a, b, { y: () => Y }) }
  for (const [s, turn] of [[PIT.from, 1], [PIT.to, -1]] as const) for (const d of [-0.78, 0.72]) batch.add('steel', tube([p(s - turn * 0.3, Y - 0.005, d), p(s + turn * 0.35, Y - 0.10, d), p(s + turn * 0.7, Y - 0.75 - d * 0.2, d + 0.2), p(s + turn * 0.62, Y - 1.4, d + 0.35)], 0.034, 6, 5), null, { s, tint: 0x9a8c80 })
  const paint = 0xaeb4b2
  for (let i = 0; i < 9; i++) if (i !== 4) put('enamel', box(0.62, 0.012, 2.6, 0), AVENUE.s - 5.3 + i * 1.32, Y + 0.004, -5.6, { tint: paint })
  for (const [a, b] of [[383, 403], [414, 454]] as const) for (let s = a; s < b - 1.6; s += 4.2) if (!r.chance(0.2)) put('enamel', box(1.9 - r() * 0.5, 0.012, 0.13, 0), s + 1, Y + 0.004, 3.1, { tint: paint })
  for (const [s, d] of [[385.6, 4.6], [396.8, 2.2], [418.4, 5.0], [430.4, 2.4], [443.6, 4.2], [497, 4.4], [526, 2.8]] as const) { put('steel', cylinder(0.36, 0.02, 24, 0.005), s, Y + 0.006, d, { tint: 0x6a6e70 }); put('dark', ring(0.38, 0.05, 0.03, 24), s, Y + 0.006, d) }
  debris(PLAZA.from + 1, 403, Y, -3.3, 6, 44, 0.06); debris(414.5, 454, Y, -3.3, 6, 60, 0.06); debris(522, 533, Y, -3, 6, 16, 0.05)

  yield
  // ───────────────────────── House fronts ─────────────────────────
  const facade = (f: Front) => {
    const d = f.d ?? WALL, y0 = f.y ?? Y, q = rng(f.seed), n = Math.max(1, Math.round((f.s1 - f.s0) / (f.bay ?? 2.6))), w = (f.s1 - f.s0) / n, H = 3.3, low = 3.9, tint = f.tint ?? 0x8a8f90, wall = (g: THREE.BufferGeometry, s: number, y: number, dd: number, o: { tint?: number; rz?: number } = {}) => put('concrete', g, s, y, dd, { tint, ...o })
    // Ground floor.
    const g = f.ground ?? 'plain'
    if (g === 'plain') for (let i = 0; i < n; i++) wall(box(w + 0.02, low, 0.5, 0.02), f.s0 + (i + 0.5) * w, y0 + low / 2, d - 0.1)
    else for (let i = 0; i < n; i++) {
      const s = f.s0 + (i + 0.5) * w
      wall(box(0.5, low, 0.6, 0.03), s - w / 2, y0 + low / 2, d - 0.05); if (i === n - 1) wall(box(0.5, low, 0.6, 0.03), s + w / 2, y0 + low / 2, d - 0.05)
      wall(box(w, 0.75, 0.55, 0.03), s, y0 + low - 0.36, d - 0.05); put('dark', box(w - 0.4, 0.5, 0.12), s, y0 + 0.36, d + 0.02)
      if (g === 'shutter' || q.chance(0.35)) { put('panel', box(w - 0.5, low - 0.8, 0.06, 0.01), s, y0 + (low - 0.8) / 2, d - 0.02, { tint: 0x5f6668 }); for (let y = 0.3; y < low - 0.9; y += 0.16) put('dark', box(w - 0.52, 0.03, 0.05, 0), s, y0 + y, d + 0.03, { tint: 0x9aa0a0 }) }
      else { pane(s, y0 + 1.86, d - 0.06, w - 0.56, 2.5, { kind: 2, deep: 3.2, hue: q.pick([0xffc890, 0xbfe8e0, 0xffd6a0]), level: q.chance(0.55) ? q.range(0.35, 0.9) : 0.0 }); for (const x of [-0.5, 0, 0.5]) put('dark', box(0.05, 2.56, 0.07, 0.01), s + x * (w - 0.54), y0 + 1.86, d - 0.02); put('dark', box(w - 0.5, 0.06, 0.08, 0.01), s, y0 + 2.52, d - 0.02) }
      if (g === 'shop' && q.chance(0.6)) { const c = q.pick([0x7a3428, 0x2f5a58, 0x6a5a3c]); batch.add('cloth', awning(w - 0.3, 1.15, 0.42, q), at(s, y0 + 3.15, d + 0.24), { s, tint: c }); for (const x of [-0.5, 0.5]) put('steel', cylinder(0.016, 1.2, 6, 0), s + x * (w - 0.4), y0 + 2.92, d + 0.78, { rx: 1.22 }); drips.push(p(s + q.range(-0.4, 0.4) * w, y0 + 2.70, d + 1.40)) }
    }
    wall(box(f.s1 - f.s0 + 0.3, 0.30, 0.85, 0.04), (f.s0 + f.s1) / 2, y0 + low + 0.10, d + 0.06); drips.push(p(q.range(f.s0, f.s1), y0 + low - 0.05, d + 0.48))
    for (let j = 0; j < f.floors; j++) {
      const y = y0 + low + 0.2 + j * H
      for (let i = 0; i < n; i++) {
        const s = f.s0 + (i + 0.5) * w, on = q.chance(f.lit ?? 0.3), wide = w * 0.62
        wall(box(w + 0.02, 0.95, 0.42, 0.02), s, y + 0.47, d - 0.06); wall(box(w + 0.02, 0.62, 0.42, 0.02), s, y + H - 0.31, d - 0.06); wall(box(w - wide, H - 1.5, 0.46, 0.02), s - w / 2, y + H / 2 + 0.16, d - 0.06); if (i === n - 1) wall(box((w - wide) / 2, H - 1.5, 0.46, 0.02), s + w / 2 - (w - wide) / 4, y + H / 2 + 0.16, d - 0.06)
        pane(s, y + 1.82, d - 0.20, wide, 1.76, { kind: q.chance(0.35) ? 1 : 0, hue: q.pick([0xffb768, 0xffcf96, 0xffa85a, 0xa8e0d8]), level: on ? q.range(0.45, 1.0) : 0, deep: 3.4 })
        put('dark', box(0.05, 1.76, 0.08, 0.01), s + (q.chance(0.5) ? 0 : wide * 0.16), y + 1.82, d - 0.16); put('dark', box(wide, 0.05, 0.08, 0.01), s, y + 2.30, d - 0.16); wall(box(wide + 0.2, 0.08, 0.30, 0.02), s, y + 0.97, d + 0.18)
        if (q.chance(f.balconies ?? 0.12)) { put('dark', box(w * 0.9, 0.10, 0.95, 0.02), s, y + 0.10, d + 0.62); for (let x = -0.42; x <= 0.43; x += 0.12) put('dark', box(0.025, 0.95, 0.025, 0), s + x * w, y + 0.62, d + 1.06); for (const h of [0.55, 1.10]) put('dark', box(w * 0.9, 0.045, 0.045, 0.01), s, y + h, d + 1.06); drips.push(p(s + q.range(-0.4, 0.4) * w, y, d + 1.08)) }
        else if (q.chance(0.30)) { const x = s + q.range(-0.2, 0.2) * w; put('panel', box(0.85, 0.62, 0.42, 0.03), x, y + 0.42, d + 0.36, { tint: 0x8a9294 }); put('dark', ring(0.22, 0.03, 0.03, 18), x - 0.12, y + 0.42, d + 0.58, { rx: HALF }); for (let b = 0; b < 4; b++) put('dark', box(0.40, 0.02, 0.02, 0), x - 0.12, y + 0.30 + b * 0.08, d + 0.585); put('steel', box(0.9, 0.04, 0.5, 0), x, y + 0.08, d + 0.34); if (q.chance(0.6)) drips.push(p(x, y + 0.08, d + 0.5)) }
      }
      if (j % 2 === 1) wall(box(f.s1 - f.s0 + 0.16, 0.16, 0.7, 0.03), (f.s0 + f.s1) / 2, y + H, d + 0.02)
    }
    const top = y0 + low + 0.2 + f.floors * H
    wall(box(f.s1 - f.s0 + 0.3, 0.5, 0.8, 0.05), (f.s0 + f.s1) / 2, top + 0.2, d)
    // What the weather and the wiring have added.
    for (let i = 0; i < 1 + (f.s1 - f.s0) / 7; i++) { const s = q.range(f.s0 + 0.4, f.s1 - 0.4); put('dark', cylinder(0.075, top - y0, 10, 0), s, (top + y0) / 2, d + 0.30); for (let y = y0 + 1; y < top; y += 2.2) put('steel', ring(0.085, 0.03, 0.06, 12), s, y, d + 0.30); drips.push(p(s, y0 + low + q.range(0, 2) * H, d + 0.40)) }
    return top
  }
  const corner = AVENUE.s - AVENUE.half, across = AVENUE.s + AVENUE.half
  facade({ s0: 375.8, s1: corner, floors: 3, seed: 1, ground: 'shop', tint: 0x7f8688, lit: 0.30 })
  yield
  facade({ s0: across, s1: 416.6, floors: 3, seed: 2, ground: 'shop', tint: 0x8d857c, lit: 0.36, balconies: 0.3 })
  yield
  facade({ s0: 445.8, s1: 454.8, floors: 3, seed: 9, ground: 'shutter', tint: 0x78807f, lit: 0.42, balconies: 0.25 })
  yield
  // The house the lift was built against: a blind wall that closes the street behind us.
  const end = SHAFT.s - SHAFT.half - 0.28
  put('concrete', box(0.6, 26, 18, 0.05), end - 0.3, Y + 12.7, -3.2, { tint: 0x7d8485 })
  for (let j = 0; j < 6; j++) for (const d of [-5.2, -1.6, 2.2]) { if (j === 0 && d > -4) continue; const y = Y + 2.6 + j * 3.3; panes.push({ m: at(end + 0.015, y, d, HALF), w: 1.5, h: 1.6, kind: j % 2 ? 1 : 0, hue: 0xffbc78, level: (j * 3 + d) % 4 > 2.4 ? 0.8 : 0, deep: 3 }); for (const e of [-0.8, 0.8]) put('dark', box(0.10, 1.75, 0.08), end + 0.04, y, d + e); for (const e of [-0.86, 0.86]) put('concrete', box(0.22, 0.10, 1.9, 0.02), end + 0.06, y + e, d, { tint: 0x7d8485 }) }
  for (const d of [-3.4, 0.2, 4.6]) { put('dark', cylinder(0.09, 24, 10, 0), end + 0.16, Y + 12, d); for (let y = 1; y < 24; y += 2.4) put('steel', ring(0.10, 0.03, 0.07, 12), end + 0.16, Y + y, d); drips.push(p(end + 0.3, Y + 5.5, d)) }
  for (let y = 1.0; y < 23; y += 0.42) put('dark', box(0.05, 0.04, 0.55, 0), end + 0.16, Y + y, -3.0, { tint: 0xa8a8a8 }); for (const d of [-3.3, -2.7]) put('dark', box(0.05, 22.6, 0.05, 0), end + 0.16, Y + 12, d, { tint: 0xa8a8a8 })

  headframe(k)
  yield
  beyond(k)
  yield
  lamps(k, drips)
  yield
  hole(k, drips)
  yield
  exchange(k, pane)
  yield
  kiosk(k, pane, drips)
  yield
  fallen(k, pane, drips)
  yield
  water(k, drips)
  yield
  market(k, pane)
  yield
  terrace(k, pane)
  yield

  yield
  // Wires over the street, and washing nobody took in.
  const wire = (s0: number, y0: number, d0: number, s1: number, y1: number, d1: number, sag: number, w = 0.018) => batch.add('dark', cable(p(s0, y0, d0), p(s1, y1, d1), sag, w, 5, 14), null, { s: (s0 + s1) / 2, tint: 0x555a5c })
  for (const [a, b, y, d0, d1, sag] of [[376, 390, 9.6, -6.6, -3, 0.9], [382.4, 402, 11, -2.2, -6.4, 1.6], [384, 401.4, 13.2, -7, -7, 2.0], [385.8, 401.4, 9.4, -7.2, -7.2, 1.2], [398.6, 415.8, 5.5, -3, -3, 0.9], [401, 417, 12.2, -6.4, -5, 1.3], [415.8, 432, 5.4, -3, -4.4, 0.7], [445, 455, 10.6, -6.4, -6.6, 0.8], [433, 448, 6.6, -4.2, -3, 0.6]] as const) { wire(a, Y + y, d0, b, Y + y - 0.4, d1, sag); if (sag > 0.85) wire(a, Y + y + 0.25, d0, b, Y + y - 0.2, d1, sag * 1.25, 0.012) }
  yield
  // Close to the lens: posts and cables that only cut across the picture.
  for (const [s, d, w] of [[389.6, 8.6, 0.11], [528.6, 8.8, 0.11]] as const) { put('silhouette', cylinder(w, 14, 12, 0), s, Y + 6, d, { layer: 'near' }); put('silhouette', cylinder(w * 1.5, 0.9, 12, 0.02), s, Y + 0.45, d, { layer: 'near' }) }
  for (const [a, b, y, d] of [[383, 396, 7.4, 6.8], [418, 432, 7.2, 7.4], [450, 463, 9.2, 8]] as const) batch.add('silhouette', cable(p(a, Y + y, d), p(b, Y + y - 0.4, d), 1.1, 0.035, 6, 16), null, { s: (a + b) / 2, layer: 'near' })

  yield
  yield* detail4(k, WALL)
  const group = yield* batch.pieces(), below = yield* under.batch.pieces()
  return { group, below, panes, drips }
}
const bar = (d0: number, d1: number, y0: number, y1: number, e = 0.02): P2[] => [[d0 + e, y1], [d1 - e, y1], [d1, y1 - e], [d1, y0 + e], [d1 - e, y0], [d0 + e, y0], [d0, y0 + e], [d0, y1 - e]]
type PaneAt = (s: number, y: number, d: number, w: number, h: number, o?: Partial<Pane> & { ry?: number }) => number

/** Canvas on a frame, sagging between its ribs, with a frayed front. */
/** Broken walls lie about as slabs, some with their steel still in them, more than as stones. */
function chunk(k: Kit, z: number, s: number, y: number, d: number, tint: number) {
  const { put, r } = k
  if (r.chance(0.25)) { put('concrete', rubble(z * 0.45, r), s, y, d, { ry: r() * 6, rz: r() * 2, tint }); return }
  const w = z * r.range(1.3, 2.2), h = Math.min(0.32, z * r.range(0.25, 0.45)), a = r() * 6, tilt = r.range(-0.5, 0.5)
  put('concrete', box(w, h, z * r.range(0.8, 1.5), 0.035), s, y + h * 0.3, d, { ry: a, rz: tilt, rx: r.range(-0.3, 0.3), tint })
  if (r.chance(0.35)) for (let i = 0; i < 2; i++) put('steel', cylinder(0.012, z * 1.2, 5, 0), s + Math.cos(a) * w * 0.5, y + h * 0.4 + Math.sin(tilt) * w * 0.5, d - Math.sin(a) * w * 0.5 + (i - 0.5) * 0.25 * z, { ry: a, rz: HALF + tilt + r.range(-0.2, 0.2), tint: 0x9a7a62 })
}
function awning(w: number, deep: number, drop: number, r: () => number) {
  const g = new THREE.PlaneGeometry(w, 1, 24, 8), a = g.getAttribute('position'), wear = new Float32Array(a.count)
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), t = 0.5 - a.getY(i), rib = Math.abs(Math.sin((x / w + 0.5) * Math.PI * 4))
    if (t < 0.86) a.setXYZ(i, x, -drop * (t / 0.86) - rib * 0.05 * Math.sin(t * 3.6), deep * (t / 0.86)); else { a.setXYZ(i, x, -drop - 0.20 - r() * 0.05, deep + 0.01); wear[i] = 0.35 }
  }
  g.computeVertexNormals()
  g.setAttribute('aWear', new THREE.BufferAttribute(wear, 1))
  return g
}

/** What a city keeps under its feet: earth, foundations, pipes, and a shaft through all of it. */
function shaft(k: Kit) {
  const { put, r, p, batch } = k, S = SHAFT, a = S.s - S.half - 0.55, b = S.s + S.half + 0.55, high = Y - CEIL, mid = (Y + CEIL) / 2, far: Layer = 'far'
  // The cut through the ground, on both sides.
  for (const [s0, s1] of [[a - 26, a], [b, PLAZA.to + 0.4]] as const) {
    put('concrete', box(s1 - s0, 1.5, 1.2, 0.02), (s0 + s1) / 2, Y - 0.78, 3.0, { tint: 0x6f7476, layer: far })
    for (let y = CEIL + 0.8, i = 0; y < Y - 1.6; i++) { const h = Math.min(r.range(1.0, 1.7), Y - 1.5 - y), deep = r.range(0, 0.25); for (let s = s0; s < s1;) { const w = Math.min(r.range(2.4, 5), s1 - s); put(i % 2 ? 'ground' : 'brick', box(w + 0.02, h + 0.03, 1, 0.02), s + w / 2, y + h / 2, 2.9 - deep - r() * 0.12, { tint: i % 2 ? 0x4a453f : 0x5a5552, layer: far }); s += w } y += h }
    put('concrete', box(s1 - s0, 0.8, 1.6, 0.03), (s0 + s1) / 2, CEIL + 0.42, 2.9, { tint: 0x777c80, layer: far })
    for (let i = 0; i < 30; i++) { const s = r.range(s0, s1), y = r.range(CEIL + 1, Y - 1.8); put('concrete', rubble(0.12 + r() * 0.3, r), s, y, 3.38, { ry: r() * 6, rz: r() * 6, tint: 0x6a645c, layer: far }) }
  }
  // Pipes cut open, some still running, and bundles of cable.
  for (const [s, y, q, t] of [[a - 1.9, CEIL + 5.2, 0.62, 0x6a7072], [b + 1.6, CEIL + 2.5, 0.85, 0x707678], [b + 4.6, CEIL + 4.9, 0.42, 0x7a5a48], [a - 4.4, CEIL + 2.4, 0.36, 0x7a5a48]] as const) { put('concrete', ring(q, 0.12, 0.5, 30), s, y, 3.55, { rx: HALF, tint: t, layer: far }); put('silhouette', cylinder(q - 0.02, 0.1, 30, 0), s, y, 3.42, { rx: HALF, layer: far }) }
  for (const [s, y] of [[a - 0.8, CEIL + 3.4], [b + 3.2, CEIL + 6.2], [b + 0.8, CEIL + 5.6]] as const) for (let i = 0; i < 7; i++) { const c = [Math.cos(i * 0.9) * 0.11 * (i ? 1 : 0), Math.sin(i * 0.9) * 0.11 * (i ? 1 : 0)] as const; put('rubber', cylinder(0.05, 0.5, 10, 0.01), s + c[0], y + c[1], 3.6, { rx: HALF, tint: [0xffffff, 0xb05a3a, 0x4a7a8a][i % 3]!, layer: far }) }
  // The shaft: concrete behind, ribs of steel, and the rails.
  put('concrete', box(b - a + 0.4, high + 1.2, 0.5, 0.02), S.s, mid - 0.3, -4.2, { tint: 0x7f868a }); for (const s of [a - 0.1, b + 0.1]) put('concrete', box(0.4, high + 0.4, 7.8, 0.02), s, mid - 0.2, -0.4, { tint: 0x737a7e })
  for (let y = CEIL + 0.7; y < Y - 0.5; y += 2.1) { put('dark', box(b - a, 0.24, 0.24), S.s, y, -3.85); for (const s of [a + 0.16, b - 0.16]) put('dark', box(0.22, 0.24, 7.2), s, y, -0.2) }
  for (const s of [S.s - S.half - 0.2, S.s + S.half + 0.2]) for (const d of [-3.35, 3.35]) { put('dark', box(0.30, high + 5.2, 0.30, 0.03), s, mid + 2.6, d); put('steel', box(0.08, high + 5.2, 0.06, 0), s + (s < S.s ? 0.19 : -0.19), mid + 2.6, d) }
  for (const [x, w, t] of [[-1.7, 0.10, 0x8a5a3a], [-1.42, 0.07, 0x6a7072], [1.6, 0.13, 0x6a7072]] as const) put('steel', cylinder(w, high, 12, 0), S.s + x, mid, -3.82, { tint: t })
  for (let i = 0; i < 5; i++) batch.add('rubber', cable(p(S.s - 0.9 + i * 0.12, Y - 0.6, -3.8), p(S.s - 0.7 + i * 0.16, CEIL - 0.2, -3.76), 0.2, 0.028, 5, 10), null, { s: S.s, tint: [0xffffff, 0xb05a3a, 0x4a7a8a][i % 3]! })
  // Around the hole in the street.
  for (const s of [a + 0.12, b - 0.12]) put('steel', box(0.5, 0.05, 7.4, 0.01), s, Y + 0.012, 0.05); for (const d of [-3.72, 3.72]) put('steel', box(b - a, 0.05, 0.5, 0.01), S.s, Y + 0.012, d)
}

/** The top of the lift: a tower of steel with a wheel in it, and a roof of glass. */
function headframe(k: Kit) {
  const { put } = k, S = SHAFT, top = Y + 6.0, e = S.half + 0.2
  for (const s of [S.s - e, S.s + e]) for (const d of [-3.35, 3.35]) put('dark', box(0.30, 1.8, 0.30, 0.03), s, Y + 5.4, d)
  for (const d of [-3.35, 3.35]) { put('dark', box(e * 2 + 0.5, 0.34, 0.30, 0.03), S.s, top + 0.2, d); for (const [x, t] of [[-1, 1], [1, -1]] as const) put('dark', box(0.12, 1.7, 0.12), S.s + x * 2.3, top - 0.55, d, { rz: t * 0.82 }) }
  for (const s of [S.s - e, S.s + e]) put('dark', box(0.30, 0.34, 7.0, 0.03), s, top + 0.2, 0)
  for (const x of [-0.7, 0.7]) put('dark', box(0.26, 0.36, 7.0, 0.03), S.s + x, top + 0.2, 0)
  put('panel', box(e * 2 + 1.6, 0.10, 8.6, 0.02), S.s, top + 2.05, 0, { rz: 0.05, tint: 0x6d7476 }); for (const s of [S.s - e, S.s + e]) for (const d of [-3.35, 3.35]) put('dark', box(0.16, 1.8, 0.16), s, top + 1.2, d)
}

/** The ground of the whole city, the avenue's pavements, and what was left standing on it. */
function beyond(k: Kit) {
  const { batch, r, put } = k, A = k.at(AVENUE.s, Y, 0), C = k.at((CANAL.from + CANAL.to) / 2, 0, 0), half = (CANAL.to - CANAL.from) / 2, s = AVENUE.s, far = { layer: 'far' as Layer }
  const sheet = (m: 'street' | 'water', f: THREE.Matrix4, x0: number, x1: number, y: number, z0: number, z1: number, at: number) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 1, 1).rotateX(-HALF).translate((x0 + x1) / 2, y, (z0 + z1) / 2).toNonIndexed(), p = g.getAttribute('position'), uv = g.getAttribute('uv'); for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i)); batch.add(m, g, f, { s: at, ...far }) }
  sheet('street', C, -230, -half - 0.4, Y - 0.03, -190, -15.5, 452); sheet('street', C, half + 0.4, 69.8, Y - 0.03, -190, -15.5, 500); sheet('street', C, 69.8, 180, Y - 0.03, -190, -32, 500); sheet('water', C, -half - 0.5, half + 0.5, CANAL.y - 0.004, -200, -15.5, 480)
  k.run('street', [[-17, -0.03], [WALL + 0.2, -0.03]], 360, CANAL.from, { open: true, y: () => Y, layer: 'far' }); k.run('street', [[-17, -0.03], [-9.0, -0.03]], CANAL.to + 0.5, DOORS + 17.6, { open: true, y: () => Y, layer: 'far' }) // both stop at the hollow of the tower
  for (const e of [-1, 1]) { batch.add('concrete', box(1.2, 5, 176, 0.05), C.clone().multiply(new THREE.Matrix4().setPosition(e * (half + 0.55), Y - 2.5, -104)), { s: 480, tint: 0x747a7c, ...far }); batch.add('floor', box(2.4, 0.16, 140, 0.03), A.clone().multiply(new THREE.Matrix4().setPosition(e * (AVENUE.half - 1.0), 0.06, -9 - 70)), { s, tint: 0x9aa0a2, ...far }) }
  for (let z = -14; z > -120; z -= 9) for (const e of [-1, 1]) { const m = (x: number, y: number, zz: number, rz = 0) => A.clone().multiply(new THREE.Matrix4().makeRotationZ(rz).setPosition(e * 5.6 + x, y, z + zz)); batch.add('dark', cylinder(0.07, 6.4, 8, 0), m(0, 3.2, 0), { s, ...far }); batch.add('dark', box(1.5, 0.08, 0.12, 0), m(-e * 0.7, 6.4, 0), { s, ...far }) }
  for (let z = -12; z > -110; z -= 5) batch.add('enamel', box(0.13, 0.012, 1.9, 0), A.clone().multiply(new THREE.Matrix4().setPosition(0, 0.0, z)), { s, tint: 0xaeb4b2, ...far })
  // Cars whose owners walked away.
  for (const [x, z, a, t] of [[-3.7, -12.5, 0.10, 0x6a2f28], [3.8, -19, -0.18, 0x5a6a6e], [-2.4, -30, 0.55, 0x8a8478], [4.2, -41, 0.06, 0x3f5a5a]] as const) car(k, A.clone().multiply(new THREE.Matrix4().makeRotationY(HALF + a).setPosition(x, 0, z)), t, s, r)
  car(k, k.at(446.2, Y, -2.75, 0.03), 0x7a6a4a, 446, r); car(k, k.at(388.6, Y, -2.7, Math.PI - 0.04), 0x4a6266, 388, r)
  void put
}
function car(k: Kit, m: THREE.Matrix4, tint: number, s: number, r: () => number) {
  const { batch } = k, one = (x: number, y: number, z: number, rx = 0) => m.clone().multiply(new THREE.Matrix4().makeRotationX(rx).setPosition(x, y, z)), flat = r() < 0.6 ? 0.05 : 0
  const body: P2[] = [[-2.05, 0.30], [-2.12, 0.62], [-1.98, 0.86], [-1.15, 0.95], [1.02, 0.95], [1.92, 0.80], [2.10, 0.60], [2.08, 0.30]], top: P2[] = [[-1.55, 0.92], [-1.02, 1.42], [0.28, 1.44], [1.04, 0.92]], pane: P2[] = [[-1.32, 0.97], [-0.95, 1.36], [0.22, 1.38], [0.80, 0.97]]
  batch.add('enamel', plate(body, 1.72, 0.07), one(0, -flat, 0), { s, tint }); batch.add('enamel', plate(top, 1.46, 0.09), one(0, -flat, 0), { s, tint }); for (const z of [-0.745, 0.745]) batch.add('rubber', plate(pane, 0.02, 0.004), one(0, -flat, z), { s, tint: 0x9ab0b8 }); for (const [x, y, rz] of [[0.70, 1.19, -0.60], [-1.33, 1.18, 0.76]] as const) batch.add('rubber', box(0.70, 0.03, 1.28, 0.01), one(x, y - flat, 0).multiply(new THREE.Matrix4().makeRotationZ(rz)), { s, tint: 0x9ab0b8 }); batch.add('dark', box(0.06, 0.46, 1.52, 0.01), one(-0.36, 1.18 - flat, 0), { s })
  for (const x of [-1.32, 1.34]) for (const z of [-0.80, 0.80]) { batch.add('rubber', cylinder(0.32, 0.22, 20, 0.04), one(x, 0.30, z, HALF), { s }); batch.add('steel', cylinder(0.17, 0.24, 14, 0.02), one(x, 0.30, z, HALF), { s }) }
  for (const x of [-2.10, 2.08]) batch.add('dark', box(0.10, 0.16, 1.74, 0.03), one(x, 0.38 - flat, 0), { s }); for (const z of [-0.62, 0.62]) batch.add('steel', box(0.05, 0.14, 0.30, 0.02), one(2.03, 0.66 - flat, z), { s })
}

function lamps(k: Kit, drips: THREE.Vector3[]) {
  const { put, batch, p } = k
  for (const [s, y, d] of LAMPS) {
    const foot = d < -3.5 ? Y + KERB : Y
    put('dark', cylinder(0.16, 0.7, 12, 0.03), s, foot + 0.35, d - 1.0); put('dark', cylinder(0.075, y - foot + 0.2, 12, 0.01, 0.055), s, (y + foot) / 2 + 0.1, d - 1.0)
    batch.add('dark', tube([p(s, y + 0.1, d - 1.0), p(s, y + 0.42, d - 0.85), p(s, y + 0.46, d - 0.4), p(s, y + 0.36, d)], 0.045, 8, 6), null, { s }); put('dark', box(0.62, 0.12, 0.34, 0.04), s, y + 0.28, d); put('steel', box(0.36, 0.05, 0.24, 0.01), s, y + 0.20, d)
    drips.push(p(s + 0.3, y + 0.2, d))
  }
}

/** Where the road fell in, and the tram that went with it. */
function hole(k: Kit, drips: THREE.Vector3[]) {
  const { put, run, torn, r, p, batch, debris } = k, P = PIT, T = TRAM, floor = P.y - 0.02
  torn(P.from, Y, -5.4, 9, 1, 6); torn(P.to, Y, -5.4, 9, -1, 6)
  run('water', [[-6.4, 0], [FRONT, 0]], P.from - 0.5, P.to + 0.5, { open: true, y: () => floor })
  // The wall under the pavement, with what used to run through it.
  run('concrete', bar(-6.6, -5.3, -5.5, -0.35, 0.05), P.from - 0.4, P.to + 0.4, { y: () => Y, tint: 0x747a7c }); run('concrete', bar(-7.3, -5.0, -0.35, KERB, 0.04), P.from - 0.1, P.to + 0.2, { y: () => Y, tint: 0x8c9194 }); run('floor', [[WALL, KERB + 0.004], [-5.05, KERB + 0.004]], P.from - 0.1, P.to + 0.2, { open: true, y: () => Y, tint: 0x9aa0a2 })
  for (const [s, y, q] of [[405.1, -1.45, 0.42], [411.9, -1.9, 0.30]] as const) { put('concrete', ring(q, 0.10, 1.1, 26), s, Y + y, -5.0, { rx: HALF, tint: 0x7c8284 }); put('silhouette', cylinder(q - 0.02, 0.2, 26, 0), s, Y + y, -5.2, { rx: HALF }) }
  for (let s = P.from + 0.2; s < P.to; s += 1.7) { put('dark', cylinder(0.03, 1.0, 8, 0), s, Y + 0.64, -5.2, { rz: r.range(-0.05, 0.05) }) } for (const y of [0.66, 1.12]) run('dark', round(-5.2, y, 0.025, 8), P.from + 0.2, P.to - 0.2, { round: true, y: () => Y })
  debris(P.from + 0.4, P.from + 1.9, floor, -4.5, 5, 30, 0.35); debris(P.to - 1.9, P.to - 0.3, floor, -4.5, 5, 30, 0.35); debris(P.from + 1, P.to - 1, floor, -4.6, -2.4, 24, 0.34)
  for (let i = 0; i < 5; i++) drips.push(p(r.range(P.from + 0.5, P.to - 0.5), Y - 0.3, -4.95))
  // The tram: a rounded shell with windows along it, half in the water.
  const mid = (T.from + T.to) / 2, long = T.to - T.from, body = 0x3f6a66, W = 1.28, y1 = T.y
  const section = (e: number): P2[] => { const c = 0.34, o: P2[] = [[-W + e, -2.55], [-W + e, -c]]; for (let i = 1; i <= 5; i++) { const a = (i / 5) * HALF; o.push([-W + e + c * (1 - Math.cos(a)), -c + c * Math.sin(a) - e]) } for (let i = 0; i <= 5; i++) { const a = (i / 5) * HALF; o.push([W - e - c * (1 - Math.sin(a)) - 0, -c + c * Math.cos(a) - e]) } o.push([W - e, -2.55]); return o }
  // Roof and lower half as one shell; the band of windows is left open.
  run('enamel', [...section(0).slice(1, 13)], T.from, T.to, { open: true, y: () => y1, tint: 0xb9b19c }); run('silhouette', bar(-W + 0.1, W - 0.1, -0.5, -0.12, 0.05), T.from + 0.05, T.to - 0.05, { y: () => y1 })
  for (const d of [-W, W]) { put('enamel', box(long, 1.05, 0.08, 0.03), mid, y1 - 2.02, d, { tint: body }); put('enamel', box(long, 0.10, 0.09, 0.02), mid, y1 - 1.44, d * 1.012, { tint: 0xc9b890 }); put('enamel', box(long, 0.22, 0.08, 0.02), mid, y1 - 0.40, d, { tint: 0xb9b19c }) }
  for (let i = 0; i <= 5; i++) for (const d of [-W, W]) put('enamel', box(i % 5 ? 0.10 : 0.26, 1.1, 0.09, 0.02), T.from + 0.10 + (i / 5) * (long - 0.2), y1 - 0.96, d, { tint: 0xb9b19c })
  for (const s of [T.from, T.to]) { put('enamel', box(0.10, 2.3, W * 2 - 0.1, 0.05), s, y1 - 1.45, 0, { tint: body }) }
  put('wood', box(long - 0.3, 0.06, W * 2 - 0.2, 0), mid, y1 - 2.35, 0, { tint: 0x6a5a48 }); for (let i = 0; i < 4; i++) { const s = T.from + 0.9 + i * 1.25; put('wood', box(0.42, 0.06, 0.95, 0.01), s, y1 - 1.90, -0.68, { tint: 0x9a7448 }); put('wood', box(0.06, 0.55, 0.95, 0.01), s - 0.2, y1 - 1.60, -0.68, { tint: 0x9a7448 }) }
  // On the roof: vents, ribs, and the arm that used to reach for the wire.
  for (const x of [-1.9, 1.7]) put('dark', box(1.1, 0.03, 0.9, 0.01), mid + x, y1 + 0.005, -0.1); for (let i = 1; i < 8; i++) put('enamel', box(0.04, 0.02, W * 2 - 0.7, 0), T.from + (i / 8) * long, y1 + 0.003, 0, { tint: 0xa8a08c })
  put('dark', box(0.8, 0.14, 0.5, 0.03), mid - 0.1, y1 + 0.05, -0.95); for (const [x, t] of [[-0.35, 0.95], [0.15, -0.7]] as const) put('steel', cylinder(0.022, 1.5, 6, 0), mid + x, y1 + 0.5, -0.95, { rz: t }); put('steel', box(0.06, 0.05, 0.9, 0.01), mid + 0.55, y1 + 0.95, -1.15, { ry: 0.3, rz: 0.4 })
  batch.add('rubber', cable(p(mid + 1.2, y1, -1.2), p(P.to + 0.2, Y + 3.8, -4.6), 1.2, 0.03, 6, 14), null, { s: mid })
}

/** The dispatch hall of the URL Shortener: its walls and roof. What works in it is part of the living chapter. */
function exchange(k: Kit, pane: PaneAt) {
  const { put, run, r, batch, p } = k, E = EXCHANGE, d0 = E.d, back = -11.4, mid = (E.from + E.to) / 2, long = E.to - E.from, high = 6.2
  run('floor', [[back, KERB], [-3.88, KERB]], E.from, E.to, { open: true, y: () => Y, tint: 0x8c9498 }); run('concrete', bar(-3.9, -3.5, -0.22, KERB, 0.03), E.from, E.to, { y: () => Y, tint: 0x8c9194 })
  run('panel', [[back, high], [back, 0]], E.from, E.to, { open: true, y: () => Y, tint: 0x4d5a60 })
  for (const s of [E.from, E.to]) { put('concrete', box(0.5, high + 1.4, d0 - back + 0.5, 0.04), s, Y + (high + 1.4) / 2, (d0 + back) / 2, { tint: 0x858b8c }); put('dark', box(0.62, high, 0.16), s, Y + high / 2, d0 + 0.3) }
  // Roof and the beam the name hangs on.
  put('concrete', box(long + 0.8, 0.45, d0 - back + 1.5, 0.05), mid, Y + high + 0.2, (d0 + back) / 2 + 0.55, { tint: 0x7f8687 }); put('dark', box(long + 1.2, 0.62, 0.34, 0.04), mid, Y + high + 0.1, d0 + 1.25); put('steel', box(long + 1.2, 0.07, 0.5, 0.01), mid, Y + high + 0.44, d0 + 1.25)
  put('concrete', box(long + 0.8, 1.7, 0.5, 0.05), mid, Y + high + 1.2, d0 - 0.4, { tint: 0x7a8182 }); put('concrete', box(long + 1.1, 0.24, 0.8, 0.04), mid, Y + high + 2.1, d0 - 0.4, { tint: 0x8a9092 })
  for (let i = 0; i < 7; i++) { const s = E.first - 2.02 + i * E.each; if (i > 0 && i < 6 || i === 6) { put('dark', cylinder(0.13, high, 14, 0.02), s, Y + high / 2, d0 + 0.05); put('dark', cylinder(0.21, 0.5, 14, 0.03), s, Y + 0.38, d0 + 0.05); put('dark', box(0.34, 0.16, 0.5, 0.03), s, Y + high - 0.2, d0 + 0.05) } put('dark', box(0.20, 0.34, d0 - back + 1.4, 0.02), s, Y + high - 0.18, (d0 + back) / 2 + 0.6) }
  // Pigeonholes to the ceiling, for letters nobody will send again.
  for (let s = E.from + 0.9; s < E.to - 1; s += 0.92) put('dark', box(0.05, 4.3, 0.42, 0), s, Y + 3.15, back + 0.24, { layer: 'far', tint: 0xb0b4b4 }); for (let y = 1.0; y < 5.4; y += 0.36) put('dark', box(long - 1.4, 0.035, 0.42, 0), mid, Y + y, back + 0.24, { layer: 'far', tint: 0xb0b4b4 })
  put('dark', box(long - 1.2, 0.9, 0.7, 0.02), mid, Y + 0.55, back + 0.40, { layer: 'far' })
  for (let i = 0; i < 90; i++) { const s = E.from + 0.98 + Math.floor(r() * 28) * 0.92 + r.range(0.12, 0.7), y = Y + 1.03 + Math.floor(r() * 12) * 0.36; put('wood', box(r.range(0.04, 0.14), 0.24, 0.3, 0.004), s, y + 0.13, back + 0.28, { layer: 'far', rz: r.range(-0.12, 0.12), tint: r.pick([0xc8b48c, 0xa89878, 0x8c7c62]) }) }
  // A row of small windows high up on the parapet's house, set back.
  for (let i = 0; i < 9; i++) pane(E.from + 2.2 + i * 2.95, Y + high + 4.2, d0 - 3.6, 1.9, 1.7, { level: i % 4 === 1 ? 0.8 : i === 6 ? 0.5 : 0, kind: i % 3 ? 0 : 1, hue: 0xffbf80 })
  put('concrete', box(long - 0.4, 3.6, 0.4, 0.04), mid, Y + high + 4.1, d0 - 3.82, { tint: 0x6f7678 }); put('concrete', box(long, 0.4, 0.9, 0.04), mid, Y + high + 6.0, d0 - 3.7, { tint: 0x7f8687 })
  for (const [s, y] of [[E.from + 1.4, 2.9], [E.to - 1.6, 2.4]] as const) { put('dark', cylinder(0.09, 3.4, 10, 0), s, Y + high + y - 0.3, d0 - 1.6); put('dark', box(1.6, 0.05, 0.05), s, Y + high + y + 1.0, d0 - 1.6) }
  batch.add('rubber', cable(p(E.from + 1.4, Y + high + 4.2, d0 - 1.6), p(E.to - 1.6, Y + high + 3.8, d0 - 1.6), 1.5, 0.02, 5, 20), null, { s: mid })
}

/** A place that sold soup. Its lamp is still on. */
function kiosk(k: Kit, pane: PaneAt, drips: THREE.Vector3[]) {
  const { put, batch, at, p } = k, s = 450.2, d = -5.1, w = 4.0, y = Y + KERB
  put('wood', box(w, 1.05, 0.5, 0.02), s, y + 0.52, d + 0.35, { tint: 0x7a5636 }); put('wood', box(w + 0.3, 0.07, 0.75, 0.02), s, y + 1.08, d + 0.42, { tint: 0xa8794a })
  for (const x of [-w / 2, w / 2]) { put('wood', box(0.14, 2.7, 0.14, 0.02), s + x, y + 1.35, d + 0.5, { tint: 0x6a4a30 }); put('panel', box(0.08, 2.6, 1.5, 0.01), s + x, y + 1.3, d - 0.35, { tint: 0x6f7674 }) }
  put('panel', box(w + 0.9, 0.09, 2.6, 0.02), s, y + 2.88, d + 0.2, { rx: 0.10, tint: 0x7a4a3a }); put('dark', box(w + 0.95, 0.12, 0.08, 0.01), s, y + 2.74, d + 1.50); drips.push(p(s - 1.6, y + 2.66, d + 1.52), p(s + 0.7, y + 2.66, d + 1.52), p(s + 2.1, y + 2.66, d + 1.52))
  pane(s, y + 1.98, d - 0.72, w - 0.1, 1.72, { kind: 2, hue: 0xffc078, level: 0.95, deep: 1.7 })
  // Short curtains, bowls, a pot.
  for (let i = 0; i < 5; i++) { const g = new THREE.PlaneGeometry(0.70, 0.62, 5, 5), a = g.getAttribute('position'), wear = new Float32Array(a.count); for (let j = 0; j < a.count; j++) wear[j] = (0.31 - a.getY(j)) * 0.55; g.setAttribute('aWear', new THREE.BufferAttribute(wear, 1)); batch.add('cloth', g, at(s - 1.55 + i * 0.78, y + 2.38, d + 0.62), { s, tint: 0x8a2f22 }) }
  for (const [x, z] of [[-1.3, 0.5], [-0.7, 0.42], [0.9, 0.5]] as const) put('enamel', cylinder(0.10, 0.09, 16, 0.01, 0.15), s + x, y + 1.16, d + z, { tint: 0xd8d0c0 }); put('steel', cylinder(0.26, 0.36, 22, 0.02), s + 0.1, y + 1.30, d + 0.15)
  for (const x of [-1.4, -0.5, 0.45, 1.35]) { put('steel', cylinder(0.03, 0.62, 8, 0), s + x, y + 0.32, d + 1.15); put('rubber', cylinder(0.19, 0.07, 18, 0.02), s + x, y + 0.65, d + 1.15, { tint: 0xa05a40 }); put('steel', cylinder(0.17, 0.02, 18, 0), s + x, y + 0.01, d + 1.15) }
}

/** A tower that lay down across the street. Its front is a ramp now, and on its side one can see into every room. */
function fallen(k: Kit, pane: PaneAt, drips: THREE.Vector3[]) {
  const { put, r, at, p, batch, debris } = k, F = FALLEN, rise = BRIDGE.y - Y, tilt = Math.atan2(rise, F.to - F.from), long = Math.hypot(rise, F.to - F.from), front = 3.4, rear = -5.6, thick = 3.6
  // Everything is laid out along the slope: u from its foot, v below its surface.
  const on = (u: number, v: number) => [F.from + u * Math.cos(tilt) + v * Math.sin(tilt), Y + u * Math.sin(tilt) - v * Math.cos(tilt)] as const
  const lay = (m: Parameters<typeof put>[0], g: THREE.BufferGeometry, u: number, v: number, d: number, tint?: number) => { const [s, y] = on(u, v); put(m, g, s, y, d, { rz: tilt, ...(tint !== undefined ? { tint } : {}) }) }
  const wide = front - rear, mid = (front + rear) / 2, story = 3.05, tone = 0x8e8a82, end = long + 0.05
  // The front that lies on top: strips of wall, and panes flush with them.
  for (let i = -1; i < 5; i++) {
    const u = i * story + 0.5, a = Math.max(-0.6, u - 0.55), b = Math.min(end, u + 0.75)
    if (b > a) lay('concrete', box(b - a, 0.34, wide, 0.02), (a + b) / 2, 0.17, mid, tone)
    const a2 = Math.max(0, u + 0.75), b2 = Math.min(end, u + story - 0.55)
    if (b2 - a2 < 0.3) continue
    for (let j = 0; j <= 4; j++) lay('concrete', box(b2 - a2 + 0.02, 0.34, 0.5, 0.02), (a2 + b2) / 2, 0.17, rear + 0.25 + j * ((wide - 0.5) / 4), tone)
    for (let j = 0; j < 4; j++) { const d = rear + 0.25 + (j + 0.5) * ((wide - 0.5) / 4), w = (wide - 0.5) / 4 - 0.5, [s, y] = on((a2 + b2) / 2, 0.055), lit = (i + j) % 3 === 0 || (i === 1 && j === 2); const m = at(s, y, d, 0, -HALF, 0).clone(); void m; lay('dark', box(b2 - a2, 0.05, 0.05, 0), (a2 + b2) / 2, 0.03, d); lay('dark', box(0.05, 0.05, w, 0), (a2 + b2) / 2 + 0.2, 0.03, d); fallenPanes.push({ u: (a2 + b2) / 2, d, w: b2 - a2, h: w, lit }) ; void s; void y }
  }
  // Its side, open towards us: floors have become walls.
  for (let i = -1; i < 5; i++) { const u = i * story + 0.5; if (u < -0.2 || u > end) continue; lay('concrete', box(0.26, thick - 0.3, wide - 0.2, 0.02), u, thick / 2 + 0.15, mid, 0x7c7870) }
  lay('concrete', box(end + 0.5, 0.30, wide - 0.1, 0.03), end / 2 - 0.2, thick, mid, 0x6e6a64); lay('concrete', box(end + 0.3, thick - 0.4, 0.25, 0.02), end / 2, thick / 2 + 0.1, rear + 0.3, 0x5a5854)
  for (let i = 0; i < 4; i++) { const u = i * story + 0.5 + story / 2; if (u > end) continue
    lay('wood', box(0.06, 0.9, 1.4, 0.01), u - story / 2 + 0.20, 1.4 + (i % 2) * 0.7, 2.2, 0x7a5a40); lay('wood', box(1.0, 0.06, 0.6, 0.01), u + 0.1, thick - 0.35, 2.4, 0x8a6a48); lay('steel', cylinder(0.03, 2.0, 8, 0), u + 0.8, 1.6, 2.9) }
  // What it rests on.
  for (let i = 0; i < 26; i++) { const s = r.range(F.from + 3.2, F.to + 0.2), high = Math.max(0, (s - F.from) * Math.tan(tilt) - thick / Math.cos(tilt)), z = 0.6 + r() * 0.8; for (let y = 0; y <= high + 0.4; y += 0.7) chunk(k, z, s + r.range(-0.3, 0.3), Y + y + 0.1, r.range(rear + 0.4, front - 0.3), 0x6c6964) }
  // Broken where it met the street and the bridge.
  for (let i = 0; i < 34; i++) { const d = r.range(rear - 1, front + 1.6), x = r.range(-1.9, 0.5) - (d > -1.3 && d < 1.3 ? 1.4 : 0), z = 0.25 + r() * 0.6; if (d > -1.2 && d < 1.2) { put('concrete', rubble(0.10, r), F.from + x * 0.5 - 0.3, Y + 0.03, d, { ry: r() * 6 }); continue } chunk(k, z, F.from + x, Y + z * 0.15, d, 0x8a8680) }
  for (let i = 0; i < 26; i++) { const d = i % 2 ? r.range(front - 0.4, front + 2.2) : r.range(rear - 2.4, rear - 0.2), s = r.range(F.from + 1, F.to + 0.6), z = 0.3 + r() * 0.75; chunk(k, z, s, Y + z * 0.18, d, 0x807c76) }
  for (let i = 0; i < 9; i++) { const [s, y] = on(end - 0.05, 0.3 + r() * 3), d = r.range(rear, front); if (Math.abs(d) < 1.6 && y > BRIDGE.y - 0.9) continue; batch.add('steel', tube([p(s, y, d), p(s + 0.5, y + 0.05, d + r.range(-0.2, 0.2)), p(s + 0.9 + r() * 0.5, y - 0.3 - r() * 0.5, d + r.range(-0.3, 0.3))], 0.02, 5, 4), null, { s, tint: 0x9a7a62 }) }
  // The stump it broke from, behind the street.
  const b0 = 456.4, b1 = 464.4, dd = -12.2
  for (let j = 0; j < 4; j++) { const y = Y + j * 3.3, w = (b1 - b0) - j * 0.9; put('concrete', box(w, 0.34, 5.2 - j * 0.4, 0.04), b0 + w / 2, y + 3.2, dd, { rz: j === 3 ? -0.10 : 0, tint: 0x7c7a74 }); for (let i = 0; i < 4 - (j > 2 ? 2 : 0); i++) put('concrete', box(0.4, 3.0, 0.4, 0.03), b0 + 0.4 + i * (w - 0.8) / 3, y + 1.6, dd + 2.0, { tint: 0x7c7a74 }); put('concrete', box(w - 0.3, 3.0, 0.2, 0.02), b0 + w / 2, y + 1.6, dd - 2.2, { tint: 0x5c5a56 }) }
  for (let i = 0; i < 16; i++) { const s = r.range(b0, b1 - 2.4), y = Y + 13.3; batch.add('steel', tube([p(s, y, dd + r.range(-2, 2)), p(s + 0.1, y + 0.6, dd + 1), p(s + r.range(-0.2, 0.9), y + 1.0 + r() * 0.7, dd + r.range(0, 2))], 0.025, 5, 4), null, { s, tint: 0x9a7a62 }) }
  drips.push(p(458, Y + 3.0, -9.8), p(461, Y + 6.3, -10), p(463, Y + 3.0, -9.8)); void pane; void debris
}
/** Panes that lie in the fallen front, for the chapter to place: along the slope, and how large. */
export const fallenPanes: { u: number; d: number; w: number; h: number; lit: boolean }[] = []
export const slope = { rise: BRIDGE.y - Y, tilt: Math.atan2(BRIDGE.y - Y, FALLEN.to - FALLEN.from), long: Math.hypot(BRIDGE.y - Y, FALLEN.to - FALLEN.from) }

/** The canal, its quays, and what is left of the bridge over it. */
function water(k: Kit, drips: THREE.Vector3[]) {
  const { put, run, r, p, batch, at } = k, C = CANAL, B = BRIDGE
  run('water', [[-16, 0], [FRONT, 0]], C.from - 0.3, C.to + 0.3, { open: true, y: () => C.y })
  for (const [s, e] of [[C.from - 0.45, 1], [C.to + 0.45, -1]] as const) { put('concrete', box(0.9, 5.2, FRONT + 17, 0.05), s, Y - 2.58, (FRONT - 17) / 2, { tint: 0x747a7c }); put('concrete', box(1.0, 0.24, FRONT + 17, 0.04), s + e * 0.04, Y - 0.06, (FRONT - 17) / 2, { tint: 0x8c9194 }); for (let d = -14; d < 8; d += 2.6) { put('dark', box(0.10, 1.2, 0.12), s + e * 0.48, Y - 1.0, d); put('dark', ring(0.13, 0.03, 0.05, 14), s + e * 0.54, Y - 0.7, d, { rz: HALF }) } }
  // The deck: two girders, cross beams, a grating and rails.
  const deck = (s0: number, s1: number, y: (s: number) => number) => {
    run('concrete', [[-1.75, -0.02], [1.75, -0.02], [1.75, -0.20], [-1.75, -0.20]] as P2[], s0, s1, { y, tint: 0x8a8f90 }); for (const d of [-1.72, 1.72]) { run('dark', bar(d - 0.10, d + 0.10, -0.62, 0.05, 0.02), s0, s1, { y }); run('dark', round(d, 1.12, 0.032, 8), s0, s1, { y, round: true }); run('dark', round(d, 0.62, 0.018, 6), s0, s1, { y, round: true }) }
    for (let s = s0 + 0.15; s < s1; s += 1.25) for (const d of [-1.72, 1.72]) put('dark', box(0.05, 1.1, 0.05, 0.01), s, y(s) + 0.56, d); for (let s = s0 + 0.5; s < s1; s += 1.9) put('dark', box(0.14, 0.30, 3.4), s, y(s) - 0.36, 0)
  }
  const level = () => B.y, down = (s: number) => B.y + ((HALL.y - B.y) * (s - B.to)) / (HALL.from - B.to)
  deck(B.from - 0.04, B.gap, level); deck(B.on, B.to, level); deck(B.to, HALL.from - 0.35, down)
  // Arches above the deck, torn apart in the middle.
  const arc = (s: number) => B.y + 5.2 * (1 - ((s - 475) / 10.5) ** 2)
  for (const d of [-2.15, 2.15]) for (const [a, b] of [[466.2, 471.6], [478.2, 485.0]] as const) { const pts = Array.from({ length: 8 }, (_, i) => { const s = a + ((b - a) * i) / 7; return p(s, arc(s), d) }); batch.add('dark', tube(pts, 0.17, 10, 4), null, { s: (a + b) / 2 }); for (let s = a + 0.5; s < b; s += 1.25) { const h = arc(s) - B.y; if (h > 0.4) put('dark', cylinder(0.035, h, 7, 0), s, B.y + h / 2, d) } }
  for (const [s, e] of [[B.gap, 1], [B.on, -1]] as const) { for (const d of [-1.72, 1.72]) { batch.add('dark', tube([p(s - e * 0.2, B.y + 1.12, d), p(s + e * 0.4, B.y + 1.0, d), p(s + e * 0.75, B.y + 0.45, d * 1.08)], 0.030, 6, 5), null, { s }); batch.add('dark', tube([p(s - e * 0.1, B.y - 0.25, d), p(s + e * 0.35, B.y - 0.35, d), p(s + e * 0.65, B.y - 0.85, d * 1.04)], 0.08, 6, 5), null, { s }) } for (const d of [-1.3, -1.0, 1.15, 1.45]) batch.add('steel', tube([p(s - e * 0.1, B.y - 0.1, d), p(s + e * 0.4, B.y - 0.16, d + 0.05), p(s + e * 0.75, B.y - 0.6, d)], 0.016, 5, 4), null, { s, tint: 0x9a7a62 }); drips.push(p(s + e * 0.02, B.y - 0.6, 1.7), p(s + e * 0.02, B.y - 0.6, -1.7)) }
  for (const s of [469.2, 481.0]) { for (const d of [-1.5, 1.5]) { put('concrete', box(0.75, B.y - C.y + 1.6, 0.75, 0.06), s, (B.y + C.y) / 2 - 1.2, d, { tint: 0x757b7c }) } put('concrete', box(1.0, 0.5, 4.2, 0.06), s, B.y - 0.85, 0, { tint: 0x7d8384 }); put('moss', box(0.80, 0.02, 0.80, 0), s, C.y + 0.35, 1.5) }
  // The piece that fell, sticking out of the water behind.
  put('concrete', box(3.8, 0.35, 3.2, 0.05), 474.4, C.y + 0.35, -4.4, { rz: 0.42, ry: 0.3, rx: 0.12, tint: 0x7d8384 }); for (const d of [-5.7, -3.0]) put('dark', box(4.0, 0.10, 0.10), 474.6, C.y + 1.15, d, { rz: 0.42, ry: 0.3 })
  // Boats that nobody untied.
  for (const [s, d, a, t] of [[487.9, -5.2, 0.15, 0x4a6a66], [469.6, -9.6, -0.35, 0x7a4a36]] as const) { const hull = plate([[-1.9, 0], [-1.5, -0.55], [1.6, -0.55], [2.3, 0.12], [2.2, 0.18], [-1.9, 0.10]], 1.3, 0.05); batch.add('enamel', hull, at(s, C.y + 0.42, d, a, 0.04, 0.03), { s, tint: t }); batch.add('wood', box(1.3, 0.75, 1.0, 0.04), at(s - 0.6, C.y + 0.85, d, a, 0.04, 0.03), { s, tint: 0xa89878 }); batch.add('dark', cylinder(0.03, 1.5, 6, 0), at(s + 0.7, C.y + 1.2, d, a, 0.04, 0.03), { s }) }
  // The far quay, where the market begins.
  run('street', [[-9.6, 0], [FRONT, 0]], C.to + 0.4, HALL.from, { open: true, y: () => Y }); void r; void circle
}

/** The market hall: iron, glass and tiles. */
function market(k: Kit, pane: PaneAt) {
  const { put, run, r, batch, at, p } = k, H = HALL, back = -9.6, front = 5.2, long = H.to - H.from, eaves = 6.2, crown = 9.4, n = 7, iron = 0x5f7d78
  run('floor', [[back, 0.004], [FRONT, 0.004]], H.from, H.to, { open: true, y: () => Y, tint: 0xb9b2a2 })
  const roof = (d: number) => eaves + (crown - eaves) * (1 - ((d - (front + back) / 2) / ((front - back) / 2)) ** 2)
  for (let i = 0; i <= n; i++) {
    const s = H.from + (i / n) * long, pts = Array.from({ length: 11 }, (_, j) => { const d = back + ((front - back) * j) / 10; return p(s, Y + roof(d), d) })
    batch.add('panel', tube(pts, 0.11, 8, 4), null, { s, tint: iron }); batch.add('panel', tube([p(s, Y + eaves, back), p(s, Y + eaves + 0.05, front)], 0.05, 6, 2), null, { s, tint: iron })
    for (let j = 1; j < 10; j++) { const d = back + ((front - back) * j) / 10; put('panel', cylinder(0.022, roof(d) - eaves, 6, 0), s, Y + (roof(d) + eaves) / 2, d, { tint: iron }) }
    put('panel', cylinder(0.13, eaves, 14, 0.02), s, Y + eaves / 2, back + 0.25, { tint: iron }); put('panel', cylinder(0.22, 0.7, 14, 0.04), s, Y + 0.35, back + 0.25, { tint: iron }); put('panel', cylinder(0.22, 0.26, 14, 0.05, 0.14), s, Y + eaves - 0.3, back + 0.25, { tint: iron })
  }
  for (const j of [0, 2, 4, 5, 6, 8, 10]) { const d = back + ((front - back) * j) / 10; run('panel', bar(d - 0.05, d + 0.05, roof(d) - 0.06, roof(d) + 0.08, 0.01), H.from, H.to, { y: () => Y, tint: iron }) }
  // A rail for hoists runs the length of the hall, just over head height for something that flies.
  const e0 = eaves + 0.01; run('panel', [[-0.10, e0 + 0.22], [0.10, e0 + 0.22], [0.10, e0 + 0.18], [0.03, e0 + 0.16], [0.03, e0 + 0.06], [0.10, e0 + 0.04], [0.10, e0], [-0.10, e0], [-0.10, e0 + 0.04], [-0.03, e0 + 0.06], [-0.03, e0 + 0.16], [-0.10, e0 + 0.18]] as P2[], H.from + 0.1, H.to - 0.1, { y: () => Y, tint: iron })
  // Behind: tiles below, tall windows above.
  run('brick', bar(back - 0.3, back, 0, 1.5, 0.02), H.from, H.to, { y: () => Y, tint: 0x9aa49c }); run('panel', bar(back - 0.32, back + 0.04, 1.5, 1.66, 0.02), H.from, H.to, { y: () => Y, tint: iron }); run('panel', bar(back - 0.32, back + 0.04, eaves - 0.2, eaves + 0.05, 0.02), H.from, H.to, { y: () => Y, tint: iron })
  for (let i = 0; i < n * 3; i++) { const s = H.from + ((i + 0.5) / (n * 3)) * long; put('panel', box(0.06, eaves - 1.6, 0.10, 0.01), s - long / (n * 6), Y + (eaves + 1.5) / 2, back - 0.1, { tint: iron }); if (i % 3 === 0) put('panel', box(long / n, 0.06, 0.10, 0.01), s + long / (n * 3), Y + 3.9, back - 0.1, { tint: iron }) }
  // Its two ends, with a wide way through each.
  for (const [s, e] of [[H.from, -1], [H.to, 1]] as const) {
    for (const [d0, d1] of [[back, -2.6], [2.6, front]] as const) { put('brick', box(0.5, 1.5, d1 - d0, 0.02), s, Y + 0.75, (d0 + d1) / 2, { tint: 0x9aa49c }); for (let d = d0 + 0.5; d < d1; d += 1.0) put('panel', box(0.08, eaves - 1.5, 0.06, 0.01), s, Y + (eaves + 1.5) / 2, d, { tint: iron }); put('panel', box(0.10, 0.06, d1 - d0, 0.01), s, Y + 3.6, (d0 + d1) / 2, { tint: iron }) }
    for (const d of [-2.6, 2.6]) put('panel', box(0.42, eaves, 0.34, 0.03), s, Y + eaves / 2, d, { tint: iron })
    put('panel', box(0.8, 0.42, 5.6, 0.04), s, Y + 3.8, 0, { tint: iron }); put('panel', box(0.5, eaves - 4.0, 5.2, 0.02), s, Y + (eaves + 4.0) / 2, 0, { tint: 0x46605c }); for (let i = 0; i < 9; i++) put(i % 2 ? 'dark' : 'accent', box(0.05, 0.16, 0.55), s + e * 0.42, Y + 3.72, -2.2 + i * 0.55, { tint: i % 2 ? 0xffffff : 0xd8a070 })
    for (let d = back + 1; d < front; d += 0.9) if (roof(d) - eaves > 0.4) put('panel', box(0.06, roof(d) - eaves, 0.05, 0), s, Y + (roof(d) + eaves) / 2, d, { tint: iron })
  }
  // Stalls along the back: tables, crates and what is left of the canvas.
  for (let i = 0; i < 8; i++) {
    const s = H.from + 2.0 + i * 3.2, d = back + 1.7, w = 2.7, q = rng(i * 7 + 3); if (Math.abs(s - H.desk) < 1.4) continue
    put('wood', box(w, 0.09, 1.3, 0.02), s, Y + 0.86, d, { rx: 0.16, tint: 0x8a6a48 }); for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [-0.5, 0.5]) put('wood', box(0.08, 0.82, 0.08, 0.01), s + x, Y + 0.41, d + z, { tint: 0x6a5038 })
    for (const x of [-w / 2, w / 2]) put('steel', cylinder(0.025, 2.7, 8, 0), s + x, Y + 1.35, d + 0.65); batch.add('cloth', awning(w + 0.2, 1.5, 0.35, q), at(s, Y + 2.95, d - 0.7), { s, tint: q.pick([0x7a3428, 0x3a5f58, 0x8a6a3a, 0x6a6458]) })
    for (let j = 0; j < 4; j++) crate(k, s - w / 2 + 0.38 + j * 0.64, Y + 1.0 + 0.02 * j, d + q.range(-0.05, 0.1), 0.56, 0.24, 0.9, 0.16)
    for (let j = 0; j < 3; j++) if (q.chance(0.7)) crate(k, s + q.range(-1.1, 1.1), Y + 0.17 + (q.chance(0.4) ? 0.30 : 0), d + 1.2 + q() * 0.3, 0.62, 0.28, 0.5, 0, q.range(-0.4, 0.4))
  }
  for (const [s, d, a] of [[498.4, -2.9, 0.2], [499.2, -3.3, -0.3], [517.6, -3.0, 0.4], [518.4, -2.7, -0.1], [518.0, -3.5, 0.1]] as const) { crate(k, s, Y + 0.17, d, 0.62, 0.30, 0.5, 0, a); if (a > 0.15) crate(k, s + 0.05, Y + 0.49, d, 0.62, 0.30, 0.5, 0, a + 0.3) }
  for (let i = 0; i < 40; i++) put('wood', box(r.range(0.1, 0.5), 0.012, r.range(0.03, 0.08), 0), r.range(H.from + 0.6, H.to - 0.6), Y + 0.014, r.range(-3.6, 4), { ry: r() * 6, tint: 0x9a7a54 })
  void pane
}
function crate(k: Kit, s: number, y: number, d: number, w: number, h: number, deep: number, rx = 0, ry = 0) {
  const { batch, at } = k, m = at(s, y, d, ry, rx), t = [0x9a7a54, 0x86683f, 0xa88a60][Math.floor(Math.abs(s * 7.3)) % 3]!, add = (g: THREE.BufferGeometry, x: number, yy: number, z: number) => batch.add('wood', g, m.clone().multiply(new THREE.Matrix4().setPosition(x, yy, z)), { s, tint: t })
  for (const z of [-1, 1]) for (let i = 0; i < 3; i++) add(box(w, h * 0.27, 0.018, 0.003), 0, -h / 2 + h * 0.17 + i * h * 0.33, z * deep / 2)
  for (const x of [-1, 1]) for (let i = 0; i < 3; i++) add(box(0.018, h * 0.27, deep, 0.003), x * w / 2, -h / 2 + h * 0.17 + i * h * 0.33, 0)
  add(box(w, 0.018, deep, 0.003), 0, -h / 2, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) add(box(0.05, h, 0.05, 0.005), x * (w / 2 - 0.03), 0, z * (deep / 2 - 0.03))
}

/** Beyond the market: a clean square in front of a tower of glass. Somebody still pays for the light in there. */
function terrace(k: Kit, pane: PaneAt) {
  const { put, run, r, batch, p } = k, D = DOORS, a = HALL.to + 0.4
  run('floor', [[-12, KERB], [-3.88, KERB]], a, D + 0.1, { open: true, y: () => Y, tint: 0xc4ccd0 }); run('concrete', bar(-3.9, -3.5, -0.22, KERB, 0.03), a, D, { y: () => Y, tint: 0xa8aeb2 })
  // Planters with trees that gave up.
  for (const s of [523.4, 527.7, 532]) { put('concrete', box(1.9, 0.62, 1.3, 0.05), s, Y + KERB + 0.31, -5.6, { tint: 0xa8aeb2 }); const base = p(s, Y + 0.7, -5.6); for (let i = 0; i < 9; i++) { const h = 1.1 + i * 0.32, t = i * 2.4, l = 1.5 - i * 0.10; batch.add('bark', tube([base.clone().add(new THREE.Vector3(0, h, 0)), base.clone().add(new THREE.Vector3(Math.cos(t) * l * 0.5, h + 0.35, Math.sin(t) * l * 0.4)), base.clone().add(new THREE.Vector3(Math.cos(t) * l, h + 1.0 + r() * 0.3, Math.sin(t) * l * 0.7))], 0.028 - i * 0.0018, 5, 5), null, { s, tint: 0x6a6460 }) } batch.add('bark', tube([base, base.clone().add(new THREE.Vector3(0.06, 1.8, 0)), base.clone().add(new THREE.Vector3(-0.05, 4.3, 0.05))], 0.06, 7, 6), null, { s, tint: 0x6a6460 }) }
  // The front of the tower crosses the way; a pair of doors stands in it.
  put('dark', box(0.5, 1.0, FRONT + 12, 0.03), D + 0.4, Y + 4.4, (FRONT - 12) / 2); put('dark', box(0.4, 26, 0.4, 0.03), D + 0.4, Y + 13, -2.4); put('dark', box(0.4, 26, 0.4, 0.03), D + 0.4, Y + 13, 2.4)
  for (let d = -11.4; d < -2.6; d += 1.5) put('dark', box(0.22, 26, 0.09, 0.01), D + 0.3, Y + 13, d); for (let d = 3.9; d < 9; d += 1.5) put('dark', box(0.22, 26, 0.09, 0.01), D + 0.3, Y + 13, d)
  for (let y = 8.3; y < 26; y += 3.9) put('dark', box(0.34, 0.30, FRONT + 12, 0.02), D + 0.36, Y + y, (FRONT - 12) / 2)
  put('steel', box(1.5, 0.12, 5.4, 0.03), D - 0.5, Y + 3.92, 0); put('steel', box(1.5, 0.03, 4.6, 0), D - 0.3, Y + 0.02, 0, { tint: 0x9aa4aa })
  void pane; void sphere; void smooth
}

/** Roofs the rain does not get through. The first is the one large dry room. */
export const covers = (path: Path): Cover[] => [
  { at: path.point((HALL.from + HALL.to) / 2, Y + 8.6, (FRONT - 9.6) / 2), half: [(HALL.to - HALL.from) / 2 + 0.2, (FRONT + 9.6) / 2], turn: path.angle((HALL.from + HALL.to) / 2) },
  { at: path.point((EXCHANGE.from + EXCHANGE.to) / 2, Y + 6.4, -7.4), half: [(EXCHANGE.to - EXCHANGE.from) / 2 + 0.3, 4.1], turn: path.angle((EXCHANGE.from + EXCHANGE.to) / 2) },
  { at: path.point(SHAFT.s, Y + 8.0, 0), half: [SHAFT.half + 1.0, 4.3], turn: path.angle(SHAFT.s) },
  { at: path.point(450.2, Y + 3.0, -4.9), half: [2.4, 1.4], turn: path.angle(450.2) },
  // The tower at the end. It is long, and only its beginning is ever seen together with rain.
  { at: path.point(DOORS + 17.6, Y + 90, 0), half: [17.4, 12.2], turn: path.angle(DOORS + 6) },
]

/** The tower of the next chapter, from its first floor up. What is below that is really there. */
export const office = (path: Path): House => ({ m: path.frame(DOORS + 14.9, Y + 5.6 + 43.2, 0), w: 28, h: 86.4, d: 23.6, style: 2, lit: 0.42, wash: 0x9fdcff, washed: 0.12, seed: 0.37 })

/** The towers beyond the street, along the avenue and the canal, and wherever else there is room. */
export function skyline(path: Path): House[] {
  const r = rng(77), out: House[] = [], turnOf = (m: THREE.Matrix4) => new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromRotationMatrix(m), 'YXZ').y
  const frames = { avenue: path.frame(AVENUE.s, Y, 0), canal: path.frame((CANAL.from + CANAL.to) / 2, Y, 0), wide: path.frame(452, Y, 0) }
  const inside = (f: THREE.Matrix4, v: THREE.Vector3) => v.clone().applyMatrix4(f.clone().invert())
  const add = (m: THREE.Matrix4, w: number, h: number, d: number, o: Partial<House> = {}) => { const wash = o.wash ?? r.pick([CORAL, AMBER, TEAL, CORAL, 0x4fa0b8]); out.push({ m: m.clone().multiply(new THREE.Matrix4().setPosition(0, h / 2, 0)), w, h, d, style: r.pick([0, 0, 1, 1, 2, 3] as const), lit: r.range(0.10, 0.26), washed: r.range(0.10, 0.26), seed: r(), ...o, wash }) }
  const local = (f: THREE.Matrix4, x: number, z: number, y = 0, ry = 0) => f.clone().multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z))
  // Directly behind the fronts.
  add(path.frame(380.6, Y, -14.0), 11.2, 38, 12.6, { style: 0, lit: 0.2, wash: CORAL, washed: 0.30 }); add(path.frame(408.8, Y, -14.4), 15.6, 30, 13, { style: 1, lit: 0.16, wash: AMBER, washed: 0.30 })
  add(path.frame(424, Y, -19), 13, 46, 11, { style: 1, lit: 0.17, wash: TEAL, washed: 0.26 }); add(path.frame(438.4, Y, -18), 12.6, 29, 11, { style: 0, lit: 0.24, wash: CORAL, washed: 0.22 }); add(path.frame(450.2, Y, -14), 9.2, 25, 12.4, { style: 0, lit: 0.26, wash: AMBER, washed: 0.30 })
  add(path.frame(500, Y, -23), 13, 34, 11, { style: 0, lit: 0.22, wash: AMBER, washed: 0.24 }); add(path.frame(515, Y, -25), 14, 47, 12, { style: 1, lit: 0.14, wash: TEAL, washed: 0.24 })
  add(path.frame(DOORS + 14.9, Y, 0), 28, 92, 23.6); out.pop() // the office tower stands here, and is a house of its own: `office`
  add(path.frame(534, Y, -30), 20, 74, 16, { style: 2, lit: 0.22, wash: 0x9fdcff, washed: 0.12 })
  // Both sides of the avenue and of the canal.
  for (const [f, half, z0, z1] of [[frames.avenue, AVENUE.half + 0.2, -20.5, -150], [frames.canal, (CANAL.to - CANAL.from) / 2 + 0.6, -18, -160]] as const) for (const e of [-1, 1]) for (let z = z0; z > z1;) { const deep = r.range(8, 15), wide = r.range(9, 14), h = r.range(20, 58) + (z < -70 ? 22 : 0); add(local(f, e * (half + wide / 2 + r() * 0.8), z - deep / 2), wide, h, deep, { washed: r.range(0.14, 0.42) * (z < -60 ? 0.6 : 1), lit: r.range(0.12, 0.30) }); if (r.chance(0.4)) add(local(f, e * (half + wide / 2), z - deep / 2, h), wide * 0.6, r.range(5, 14), deep * 0.6, { washed: 0.05 }); z -= deep + (r.chance(0.25) ? r.range(2, 6) : 0.2) }
  // Something closes each of them, far away in the haze.
  add(local(frames.avenue, 2, -168), 24, 120, 14, { style: 2, lit: 0.26, washed: 0.1 }); add(local(frames.canal, -5, -176), 30, 105, 14, { style: 1, lit: 0.2, washed: 0.1 })
  // Everywhere else.
  const line = Array.from({ length: 90 }, (_, i) => path.point(350 + i * 2.5, 0, 0)), own = turnOf(frames.wide)
  for (let i = 0, made = 0; i < 1400 && made < 120; i++) {
    const x = r.range(-150, 170), z = -24 - r() ** 1.3 * 150, w = r.range(8, 18), d = r.range(8, 16), m = local(frames.wide, x, z), at = new THREE.Vector3().setFromMatrixPosition(m), size = Math.hypot(w, d) / 2, v = at.clone().setY(0)
    if (line.some((q) => q.distanceTo(v) < 21 + size)) continue
    const a = inside(frames.avenue, at), c = inside(frames.canal, at)
    if ((Math.abs(a.x) < AVENUE.half + size + 1 && a.z < 0) || (Math.abs(c.x) < 14 + size && c.z < 0)) continue
    if (out.some((o) => { const q = new THREE.Vector3().setFromMatrixPosition(o.m); return Math.hypot(q.x - at.x, q.z - at.z) < size + Math.hypot(o.w, o.d) / 2 - 1.5 })) continue
    const h = r.range(22, 60) + Math.max(0, -z - 60) * 0.35
    add(m, w, h, d, { lit: r.range(0.08, 0.24), washed: r.range(0.05, 0.18) }); made++
    if (r.chance(0.35)) add(m.clone().multiply(new THREE.Matrix4().setPosition(r.range(-1, 1), h, 0)), w * 0.55, r.range(4, 16), d * 0.55, { washed: 0.03 })
  }
  void own
  // Nothing may stand in the way through the tower, nor between it and the lens.
  const inside_ = Array.from({ length: 28 }, (_, i) => 538 + i * 4).flatMap((s) => [-4, 12, 28, 44].map((d) => path.point(s, 0, d)))
  return out.filter((h) => { const q = new THREE.Vector3().setFromMatrixPosition(h.m).setY(0), size = Math.hypot(h.w, h.d) / 2; return inside_.every((p) => p.distanceTo(q) > size + 10) })
}
