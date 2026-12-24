import * as THREE from 'three'
import { box, cylinder, ring, sphere, tube } from './geometry'
import type { Batch } from './geometry'
import type { Post } from './places'

type C = CanvasRenderingContext2D
const FACE = '"Barlow Condensed", sans-serif', TAU = Math.PI * 2
/** On a display, red is where the pale ink goes and green where the golden ink goes. */
const PALE = '#ff0000', GOLD = '#00ff00'
/** The board stands this far behind the lane; its picture is this large. */
export const BOARD = { d: -2.78, w: 2.62, h: 1.52, y: 1.98, desk: 0.60 }

/** Words broken over lines no wider than `wide`; what does not fit into `most` lines ends in an ellipsis. */
function lines(c: C, words: string, wide: number, most: number) {
  const out = words.split(' ').reduce<string[]>((l, w) => { const last = l[l.length - 1]; if (last !== undefined && c.measureText(`${last} ${w}`).width <= wide) l[l.length - 1] = `${last} ${w}`; else l.push(w); return l }, [])
  if (out.length <= most) return out
  let last = out[most - 1]!; while (last && c.measureText(`${last}…`).width > wide) last = last.slice(0, -1).trimEnd()
  return [...out.slice(0, most - 1), `${last}…`]
}
/** Writes in the largest of the sizes that needs no more than `most` lines. Returns where the next line would begin. */
function write(c: C, text: string, x: number, y: number, wide: number, sizes: readonly number[], most: number) {
  let size = sizes[0]!, found: string[] = []
  for (size of sizes) { c.font = `500 ${size}px ${FACE}`; found = lines(c, text, wide, most); if (!found.at(-1)?.endsWith('…')) break }
  for (const l of found) { y += size; c.fillText(l, x, y, wide) }
  return y
}
/** A small drawing for each kind of thing, in a square of 100. */
const signs: Record<string, (c: C) => void> = {
  project: (c) => { for (const e of [-1, 1]) { c.moveTo(50 + e * 22, 26); c.lineTo(50 + e * 44, 50); c.lineTo(50 + e * 22, 74) } c.moveTo(58, 18); c.lineTo(42, 82) },
  experience: (c) => { c.rect(10, 34, 80, 50); c.moveTo(36, 34); c.lineTo(36, 20); c.lineTo(64, 20); c.lineTo(64, 34); c.moveTo(10, 56); c.lineTo(42, 56); c.moveTo(58, 56); c.lineTo(90, 56); c.rect(42, 50, 16, 12) },
  achievement: (c) => { c.moveTo(80, 38); c.arc(50, 38, 30, 0, TAU); c.moveTo(34, 64); c.lineTo(28, 94); c.lineTo(50, 82); c.lineTo(72, 94); c.lineTo(66, 64) },
  opensource: (c) => { for (const [x, y] of [[26, 18], [26, 82], [74, 30]] as const) { c.moveTo(x + 11, y); c.arc(x, y, 11, 0, TAU) } c.moveTo(26, 29); c.lineTo(26, 71); c.moveTo(74, 41); c.bezierCurveTo(74, 62, 40, 50, 28, 70) },
  profile: (c) => { c.moveTo(68, 30); c.arc(50, 30, 18, 0, TAU); c.moveTo(14, 90); c.bezierCurveTo(16, 50, 84, 50, 86, 90); c.closePath() },
  skill: (c) => { c.rect(26, 26, 48, 48); for (const k of [36, 50, 64]) { c.moveTo(k, 10); c.lineTo(k, 26); c.moveTo(k, 74); c.lineTo(k, 90); c.moveTo(10, k); c.lineTo(26, k); c.moveTo(74, k); c.lineTo(90, k) } },
}
/** What stands on the board: the name of the thing, and beneath it what it is made of. `split` is where the one ends and the other begins, from the top. */
export function picture(post: Post) {
  const k = 400, W = Math.round(BOARD.w * k), H = Math.round(BOARD.h * k), e = document.createElement('canvas'); e.width = W; e.height = H
  const c = e.getContext('2d')!, edge = 58, wide = W - edge * 2, [first] = post.sheets, many = post.sheets.length > 1
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.textBaseline = 'alphabetic'
  c.save(); c.translate(W - edge - 96, 46); c.scale(0.96, 0.96); c.strokeStyle = PALE; c.lineWidth = 6; c.lineJoin = c.lineCap = 'round'; c.beginPath(); signs[first!.kind]?.(c); c.stroke(); c.restore()
  c.fillStyle = GOLD; let y = write(c, post.title, edge, 26, wide - 130, [112, 96, 82, 70, 60], 2) + 30
  const split = (y + 10) / H; c.fillStyle = '#006000'; c.fillRect(edge, y, wide, 4); y += 18
  c.fillStyle = PALE
  const names = many ? post.sheets.map((s) => s.title) : first!.skills.length ? first!.skills.map((s) => s.name) : first!.entries.map((x) => x.title)
  if (names.length) {
    const columns = names.length > 4 ? 2 : 1, rows = Math.ceil(names.length / columns), step = Math.min(74, (H - 40 - y) / rows)
    names.forEach((n, i) => { const x = edge + Math.floor(i / rows) * (wide / columns), at = y + (i % rows) * step; c.fillRect(x, at + step * 0.52, step * 0.16, step * 0.16); c.font = `500 ${step * 0.74}px ${FACE}`; c.fillText(lines(c, n, wide / columns - step * 0.7, 1)[0]!, x + step * 0.36, at + step * 0.84) })
  } else {
    y = write(c, first!.meta.join('  ·  '), edge, y, wide, [58, 50, 44, 38], 2)
    if (first!.date) y = write(c, first!.date, edge, y + 10, wide, [50], 1)
    const says = first!.says ?? first!.bullets[0], room = Math.floor((H - 34 - y - 22) / 46)
    if (says && room > 0) { c.fillStyle = '#a00000'; c.font = `500 46px ${FACE}`; lines(c, says, wide, Math.min(3, room)).forEach((l, i) => c.fillText(l, edge, y + 62 + i * 46)) }
  }
  const t = new THREE.CanvasTexture(e); t.anisotropy = 8
  return { texture: t, split }
}

/** The board itself: a frame on two feet with a small roof, cables that come up from the ground, and a desk with the socket that asks for light. */
export function stand(b: Batch, at: (x: number, y: number, z: number, ry?: number, rx?: number, rz?: number) => THREE.Matrix4, s: number, seed: number) {
  const B = BOARD, o = { s }, paint = [0x6d7f84, 0x8a6f4a, 0x5f7d78, 0x9a5a34][seed % 4]!, v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), top = B.y + B.h / 2 + 0.12
  for (const x of [-1.16, 1.16]) {
    b.add('dark', box(0.40, 0.14, 1.0, 0.03), at(x, 0.07, 0), o); b.add('steel', box(0.11, top + 0.16, 0.13, 0.015), at(x, (top + 0.16) / 2, -0.10), o)
    b.add('steel', tube([v(x, 0.12, -0.42), v(x, 0.62, -0.17)], 0.028, 7, 2), at(0, 0, 0), o); for (const z of [-0.38, 0.38]) b.add('steel', cylinder(0.032, 0.05, 6, 0.006), at(x + 0.11, 0.155, z), o)
  }
  b.add('dark', box(B.w + 0.26, B.h + 0.24, 0.12, 0.03), at(0, B.y, 0), o); b.add('panel', box(B.w + 0.34, 0.09, 0.16, 0.02), at(0, B.y - B.h / 2 - 0.13, 0.01), { ...o, tint: paint }); for (const e of [-1, 1]) b.add('panel', box(0.09, B.h + 0.34, 0.16, 0.02), at(e * (B.w / 2 + 0.14), B.y, 0.01), { ...o, tint: paint })
  // The roof keeps the rain off, and holds the lamp that shines down on the board.
  b.add('panel', box(B.w + 0.62, 0.07, 0.74, 0.02), at(0, top + 0.17, 0.14, 0, 0.13), { ...o, tint: paint }); b.add('dark', box(B.w - 0.3, 0.05, 0.10, 0.01), at(0, top + 0.06, 0.40), o); for (const x of [-1.0, 1.0]) b.add('steel', box(0.04, 0.04, 0.46, 0.006), at(x, top + 0.10, 0.18), o)
  b.add('dark', box(1.0, 0.5, 0.16, 0.02), at(0.35, 0.72, -0.10), o); for (let i = 0; i < 5; i++) b.add('steel', box(0.62, 0.018, 0.02, 0), at(0.35, 0.57 + i * 0.07, -0.01), o); b.add('accent', box(0.16, 0.16, 0.03, 0.01), at(-0.02, 0.84, -0.01), o)
  for (const [x, z] of [[0.05, 0], [0.22, -0.04], [0.62, 0.02]] as const) b.add('dark', tube([v(x, 0.50, -0.10 + z), v(x + 0.03, 0.22, -0.12 + z), v(x + 0.16, 0.05, -0.18 + z), v(x + 0.5, 0.03, -0.42 + z), v(x + 0.62, 0.01, -0.95)], 0.024, 6, 10), at(0, 0, 0), o)
  // The desk.
  b.add('dark', box(0.46, 0.80, 0.30, 0.03), at(0, 0.40, B.desk), o); b.add('panel', box(0.62, 0.09, 0.46, 0.03), at(0, 0.86, B.desk + 0.02, 0, 0.34), { ...o, tint: paint }); b.add('steel', ring(0.125, 0.03, 0.05, 26), at(0, 0.92, B.desk + 0.04, 0, 0.34), o); b.add('steel', box(0.30, 0.012, 0.02, 0), at(0, 0.60, B.desk + 0.152), o); b.add('dark', tube([v(0, 0.10, B.desk - 0.14), v(0.02, 0.03, B.desk - 0.32), v(0.05, 0.03, 0.08), v(0.05, 0.06, -0.08)], 0.03, 7, 8), at(0, 0, 0), o)
}
export const bulb = () => sphere(0.082, 18, 12)
export const strip = () => box(BOARD.w - 0.42, 0.018, 0.05, 0)
export const roof = BOARD.y + BOARD.h / 2 + 0.145
