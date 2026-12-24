import * as THREE from 'three'
import { rng } from '../../core/math'
import { fit } from '../words'
import { groups, type Machine, namesOf } from './skills'

type C = CanvasRenderingContext2D
const FACE = '"Barlow Condensed", sans-serif'
/** On a display, red is where the blue ink goes and green where the golden ink goes. */
const INK = '#ff0000', GOLD = '#00ff00'
const canvas = (w: number, h: number) => { const e = document.createElement('canvas'); e.width = w; e.height = h; const c = e.getContext('2d')!; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.textBaseline = 'alphabetic'; return [e, c] as const }
const texture = (e: HTMLCanvasElement, colour = false) => { const t = new THREE.CanvasTexture(e); if (colour) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
/** Writes as large as asked, or as large as fits. */
function write(c: C, text: string, x: number, y: number, size: number, wide: number, align: CanvasTextAlign = 'left') {
  c.font = `500 ${size}px ${FACE}`
  const w = c.measureText(text).width
  if (w > wide) c.font = `500 ${(size * wide) / w}px ${FACE}`
  c.textAlign = align
  c.fillText(text, x, y)
}

/** A panel with the name of a group and everything in it, 512 pixels a metre at most. */
export function board(m: Machine, w: number, h: number, columns: number) {
  const k = Math.min(400, 2048 / w), [e, c] = canvas(Math.round(w * k), Math.round(h * k)), { title, skills } = groups[m], rows = Math.max(1, Math.ceil(skills.length / columns)), edge = 0.16 * k, head = 0.46 * k, step = (h * k - edge * 1.6 - head) / rows, wide = (w * k - edge * 2) / columns
  c.fillStyle = GOLD; write(c, title, edge, edge + 0.27 * k, 0.36 * k, w * k - edge * 2)
  c.fillStyle = '#006000'; c.fillRect(edge, edge + 0.40 * k, w * k - edge * 2, Math.max(2, 0.012 * k))
  skills.forEach((s, i) => {
    const x = edge + Math.floor(i / rows) * wide, y = edge + head + (i % rows) * step + step * 0.72, size = Math.min(0.30 * k, step * 0.80)
    c.fillStyle = INK; c.fillRect(x, y - size * 0.46, size * 0.22, size * 0.22); write(c, s.name, x + size * 0.46, y, size, wide - size * 0.75)
  })
  return texture(e)
}
/** Name plates, one under the other in one picture; `uv` picks the one for a plate. */
export function plates(names: readonly string[], w: number, h: number, lines = 1) {
  const k = Math.min(360, 1024 / w), [e, c] = canvas(Math.round(w * k), Math.round(h * k * names.length)), H = h * k, W = w * k
  c.fillStyle = GOLD
  names.forEach((n, i) => {
    const words = n.split(' '), two = lines > 1 && words.length > 2, half = Math.ceil(words.length / 2), text = two ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [n], size = two ? H * 0.40 : H * 0.62
    text.forEach((t, j) => write(c, t, W / 2, i * H + (two ? H * (0.42 + j * 0.42) : H * 0.71), size, W * 0.92, 'center'))
  })
  const t = texture(e)
  return { texture: t, crop: (g: THREE.BufferGeometry, i: number) => { const uv = g.getAttribute('uv') as THREE.BufferAttribute; for (let j = 0; j < uv.count; j++) uv.setY(j, 1 - (i + 1 - uv.getY(j)) / names.length); return g } }
}
/** All names in one long line, to run around something round. Returns how long the line is compared to its height. */
export function band(m: Machine, high = 96) {
  const names = namesOf(m).length ? namesOf(m) : [' '], [, probe] = canvas(8, 8)
  probe.font = `500 ${high * 0.86}px ${FACE}`
  const gap = high * 1.5, wide = names.map((n) => probe.measureText(n).width), total = Math.ceil(wide.reduce((a, b) => a + b + gap, 0)), scale = Math.min(1, 4096 / total), [e, c] = canvas(Math.round(total * scale), Math.round(high * scale))
  c.scale(scale, scale); c.textAlign = 'left'; c.font = probe.font
  let x = gap / 2
  names.forEach((n, i) => { c.fillStyle = INK; c.fillText(n, x, high * 0.80); x += wide[i]!; c.fillStyle = GOLD; c.fillRect(x + gap / 2 - high * 0.09, high * 0.40, high * 0.18, high * 0.18); x += gap })
  const t = texture(e)
  t.wrapS = THREE.RepeatWrapping
  return { texture: t, ratio: total / high }
}

/** The wall above the bench: what a team left behind on it. The drawings on the cards are only shapes. */
export function wallPicture() {
  const [e, c] = canvas(1536, 820), r = rng(31), { title } = groups.practices, cards = fit(namesOf('practices'), 6), TAU = Math.PI * 2
  c.fillStyle = '#4c4a44'; c.fillRect(0, 0, 1536, 820)
  for (let i = 0; i < 9000; i++) { c.fillStyle = `rgb(${r.pick(['30 29 26', '112 108 98', '70 66 58'])} / ${0.10 + r() * 0.25})`; c.fillRect(r() * 1536, r() * 820, 1 + r() * 6, 1 + r() * 2) }
  c.strokeStyle = 'rgb(200 196 180 / 0.20)'; c.lineWidth = 3
  for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(r.range(0, 1536), r.range(100, 800)); c.bezierCurveTo(r() * 1536, r() * 820, r() * 1536, r() * 820, r() * 1536, r() * 820); c.stroke() }
  c.fillStyle = '#e9dfc4'; write(c, title, 70, 92, 78, 900)
  const sketch: ((w: number, h: number) => void)[] = [
    (w, h) => { for (let i = 0; i < 3; i++) { c.setLineDash(i ? [] : [10, 9]); c.strokeRect(i * w * 0.34, h * 0.25 - i * h * 0.12, w * 0.26, h * (0.5 + i * 0.12)) } c.setLineDash([]); for (let i = 0; i < 2; i++) { c.beginPath(); c.moveTo(w * (0.275 + i * 0.34), h * 0.5); c.lineTo(w * (0.325 + i * 0.34), h * 0.5); c.stroke() } },
    (w, h) => { c.beginPath(); c.moveTo(w * 0.05, h * 0.5); c.bezierCurveTo(w * 0.25, -h * 0.4, w * 0.20, h * 1.4, w * 0.42, h * 0.5); c.bezierCurveTo(w * 0.5, h * 0.2, w * 0.55, h * 0.75, w * 0.65, h * 0.5); c.lineTo(w * 0.95, h * 0.5); c.lineTo(w * 0.88, h * 0.36); c.moveTo(w * 0.95, h * 0.5); c.lineTo(w * 0.88, h * 0.64); c.stroke() },
    (w, h) => { for (const x of [0.32, 0.62]) { c.beginPath(); c.arc(w * x, h * 0.30, h * 0.17, 0, TAU); c.stroke(); c.beginPath(); c.arc(w * x, h * 0.92, h * 0.34, Math.PI, 0); c.stroke() } },
    (w, h) => { c.strokeRect(w * 0.30, h * 0.02, w * 0.55, h * 0.5); c.beginPath(); c.moveTo(w * 0.38, h * 0.40); c.lineTo(w * 0.5, h * 0.22); c.lineTo(w * 0.6, h * 0.32); c.lineTo(w * 0.76, h * 0.12); c.stroke(); c.beginPath(); c.arc(w * 0.17, h * 0.42, h * 0.12, 0, TAU); c.moveTo(w * 0.17, h * 0.54); c.lineTo(w * 0.17, h * 0.95); c.moveTo(w * 0.17, h * 0.66); c.lineTo(w * 0.30, h * 0.50); c.stroke() },
    (w, h) => { for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(w * 0.16, h * (0.08 + i * 0.16)); c.lineTo(w * [0.82, 0.66, 0.76, 0.42, 0.80, 0.58][i]!, h * (0.08 + i * 0.16)); c.stroke() } },
    (w, h) => { c.strokeRect(w * 0.10, h * 0.05, w * 0.62, h * 0.66); c.beginPath(); c.moveTo(w * 0.28, h * 0.90); c.lineTo(w * 0.54, h * 0.90); c.moveTo(w * 0.41, h * 0.71); c.lineTo(w * 0.41, h * 0.90); c.stroke(); c.strokeRect(w * 0.78, h * 0.36, w * 0.10, h * 0.5); c.beginPath(); c.moveTo(w * 0.28, h * 0.38); c.lineTo(w * 0.38, h * 0.52); c.lineTo(w * 0.56, h * 0.22); c.stroke() },
  ]
  cards.forEach((name, i) => {
    if (!name) return
    const w = 424, h = 286, x = 70 + (i % 3) * 482 + r.range(-10, 10), y = 146 + Math.floor(i / 3) * 330 + r.range(-8, 8)
    c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(r.range(-0.035, 0.035)); c.shadowColor = 'rgb(0 0 0 / 0.5)'; c.shadowBlur = 16; c.shadowOffsetY = 7
    c.fillStyle = ['#efe2b8', '#e2dccb', '#f0d9a4', '#d9ddd2', '#ecd3a8', '#e8e0c8'][i]!; c.fillRect(-w / 2, -h / 2, w, h); c.shadowColor = 'transparent'
    c.fillStyle = '#231d15'; write(c, name, 0, h / 2 - 34, 56, w - 44, 'center')
    c.translate(-w * 0.32, -h / 2 + 34); c.strokeStyle = '#8a3c1e'; c.lineWidth = 6; c.lineCap = c.lineJoin = 'round'; sketch[i]?.(w * 0.64, h * 0.46)
    c.restore()
    c.fillStyle = '#7d2f18'; c.beginPath(); c.arc(x + w / 2, y + 16, 9, 0, TAU); c.fill()
  })
  return texture(e, true)
}
/** Names stencilled on steel: white where there is paint. */
export function stencils(names: readonly string[], w: number, h: number) {
  const k = 200, [e, c] = canvas(w * k, h * k * names.length), r = rng(8)
  c.clearRect(0, 0, e.width, e.height)
  c.fillStyle = '#fff'
  names.forEach((n, i) => { write(c, n, w * k * 0.5, (i + 0.66) * h * k, h * k * 0.56, w * k * 0.92, 'center') })
  // Worn by weather and by being moved about.
  c.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 1500 * names.length; i++) { c.globalAlpha = r() * 0.7; c.fillRect(r() * w * k, r() * h * k * names.length, 1 + r() * 7, 1 + r() * 1.6) }
  return texture(e)
}
