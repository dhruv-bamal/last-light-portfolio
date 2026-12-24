import * as THREE from 'three'
import { rng } from '../../core/math'
import { coursework, degree } from './education'

type Draw = (c: CanvasRenderingContext2D) => void
const TAU = Math.PI * 2
const line = (c: CanvasRenderingContext2D, ...p: number[]) => { c.beginPath(); c.moveTo(p[0]!, p[1]!); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!); c.stroke() }
const dot = (c: CanvasRenderingContext2D, x: number, y: number, r: number, full = false) => { c.beginPath(); c.arc(x, y, r, 0, TAU); if (full) c.fill(); else c.stroke() }
const arrow = (c: CanvasRenderingContext2D, x: number, y: number, a: number, s = 12) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(a - 0.45) * s, y - Math.sin(a - 0.45) * s); c.lineTo(x - Math.cos(a + 0.45) * s, y - Math.sin(a + 0.45) * s); c.closePath(); c.fill() }

/** One drawing for each subject, as a lecturer would have made it, in a space 440 wide and 300 high. */
export const drawings: Record<string, Draw> = {
  'Data Structures and Algorithms': (c) => {
    const at = [[220, 30], [120, 100], [320, 100], [70, 170], [170, 170], [270, 170], [370, 170]] as const
    for (let i = 1; i < 7; i++) { const [x, y] = at[i]!, [u, v] = at[(i - 1) >> 1]!; line(c, u, v + 20, x, y - 20) }
    at.forEach(([x, y], i) => { dot(c, x, y, 20); if (i === 0 || i === 2 || i === 5) { c.globalAlpha = 0.9; dot(c, x, y, 12, true); c.globalAlpha = 1 } })
    for (let i = 0; i < 7; i++) { c.strokeRect(38 + i * 52, 232, 52, 46); if (i === 0 || i === 2 || i === 5) c.fillRect(48 + i * 52, 242, 32, 26) }
  },
  'Object-Oriented Programming': (c) => {
    const box = (x: number, y: number, w: number) => { c.strokeRect(x, y, w, 96); line(c, x, y + 30, x + w, y + 30); line(c, x, y + 62, x + w, y + 62); c.fillRect(x + 14, y + 11, w * 0.5, 8); for (const k of [42, 52, 72, 82]) { c.globalAlpha = 0.6; c.fillRect(x + 14, y + k - 2, w * (k % 20 ? 0.6 : 0.42), 4) } c.globalAlpha = 1 }
    box(145, 4, 150); box(20, 190, 150); box(270, 190, 150)
    line(c, 220, 128, 220, 156); line(c, 95, 190, 95, 156, 345, 156, 345, 190); c.beginPath(); c.moveTo(220, 102); c.lineTo(234, 126); c.lineTo(206, 126); c.closePath(); c.stroke()
  },
  'Database Management Systems': (c) => {
    const table = (x: number, y: number, rows: number) => { c.strokeRect(x, y, 158, 30 + rows * 28); c.globalAlpha = 0.85; c.fillRect(x, y, 158, 30); c.globalAlpha = 1; for (let i = 1; i <= rows; i++) { line(c, x, y + 30 + i * 28, x + 158, y + 30 + i * 28) } line(c, x + 48, y + 30, x + 48, y + 30 + rows * 28); for (let i = 0; i < rows; i++) { c.globalAlpha = 0.55; c.fillRect(x + 12, y + 41 + i * 28, 24, 6); c.fillRect(x + 60, y + 41 + i * 28, 48 + ((i * 37) % 40), 6); c.globalAlpha = 1 } }
    table(12, 20, 4); table(270, 122, 4)
    line(c, 170, 92, 220, 92, 220, 194, 270, 194); dot(c, 170, 92, 6, true); line(c, 252, 194, 270, 184); line(c, 252, 194, 270, 204)
  },
  'Operating Systems': (c) => {
    for (const [r, w] of [[34, 0], [74, 0.42], [112, 0.24], [146, 0]] as const) { dot(c, 220, 150, r); if (w) { c.globalAlpha = w * 0.5; c.lineWidth = 20; dot(c, 220, 150, r + 17); c.lineWidth = 4; c.globalAlpha = 1 } }
    dot(c, 220, 150, 20, true)
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; line(c, 220 + Math.cos(a) * 112, 150 + Math.sin(a) * 112, 220 + Math.cos(a) * (i % 3 ? 124 : 146), 150 + Math.sin(a) * (i % 3 ? 124 : 146)) }
    for (const s of [-1, 1]) { line(c, 220 + s * 160, 110, 220 + s * 200, 110); line(c, 220 + s * 160, 150, 220 + s * 200, 150); line(c, 220 + s * 160, 190, 220 + s * 200, 190); arrow(c, 220 + s * 154, 150, s > 0 ? Math.PI : 0) }
  },
  'Computer Networks': (c) => {
    const n = [[60, 60], [200, 34], [360, 70], [120, 160], [260, 150], [400, 190], [60, 256], [210, 262], [330, 264]] as const, e = [[0, 1], [1, 2], [0, 3], [1, 4], [2, 4], [2, 5], [3, 4], [3, 6], [3, 7], [4, 8], [5, 8], [7, 8]] as const
    for (const [a, b] of e) line(c, n[a]![0], n[a]![1], n[b]![0], n[b]![1])
    n.forEach(([x, y], i) => { c.save(); c.globalCompositeOperation = 'destination-out'; dot(c, x, y, 18, true); c.restore(); dot(c, x, y, 18); if ([0, 3, 4, 8].includes(i)) dot(c, x, y, 10, true) })
    for (const [a, b, t] of [[0, 3, 0.5], [3, 4, 0.55], [4, 8, 0.5]] as const) { const x = n[a]![0] + (n[b]![0] - n[a]![0]) * t, y = n[a]![1] + (n[b]![1] - n[a]![1]) * t; c.fillRect(x - 12, y - 8, 24, 16) }
  },
  'Software Engineering': (c) => {
    line(c, 20, 210, 420, 210); for (const x of [40, 130, 300, 400]) dot(c, x, 210, 13, true)
    c.beginPath(); c.moveTo(130, 210); c.bezierCurveTo(160, 210, 150, 120, 190, 120); c.lineTo(250, 120); c.bezierCurveTo(290, 120, 270, 210, 300, 210); c.stroke(); for (const x of [195, 245]) dot(c, x, 120, 13, true)
    c.beginPath(); c.moveTo(195, 120); c.bezierCurveTo(215, 120, 215, 46, 240, 46); c.lineTo(350, 46); c.stroke(); for (const x of [262, 330]) dot(c, x, 46, 13)
    arrow(c, 432, 210, 0, 18); for (const x of [40, 130, 300, 400]) { c.globalAlpha = 0.5; c.fillRect(x - 18, 240, 36, 6); c.fillRect(x - 12, 254, 24, 6); c.globalAlpha = 1 }
  },
}
/** For any subject without a drawing of its own: a page of notes with something underlined. */
const sketch: Draw = (c) => { c.strokeRect(90, 10, 260, 280); for (let i = 0; i < 7; i++) { c.globalAlpha = i % 3 ? 0.55 : 0.95; c.fillRect(120, 46 + i * 32, [150, 200, 176, 120, 196, 160, 90][i]!, 7) } c.globalAlpha = 1; line(c, 120, 64, 236, 64); dot(c, 300, 240, 22); line(c, 288, 240, 297, 250, 314, 230) }
const canvas = (w: number, h: number) => { const e = document.createElement('canvas'); e.width = w; e.height = h; return [e, e.getContext('2d')!] as const }
const texture = (e: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
/** Breaks words over lines no wider than `wide`. */
const wrap = (c: CanvasRenderingContext2D, words: string, wide: number) => words.split(' ').reduce<string[]>((l, w) => { const last = l[l.length - 1]; if (last !== undefined && c.measureText(`${last} ${w}`).width <= wide) l[l.length - 1] = `${last} ${w}`; else l.push(w); return l }, [])

export const SLIDE = { w: 1024, h: 576 }
/** All slides under each other in one picture. The shader decides which one is in the light. */
export function slideStrip() {
  const { w, h } = SLIDE, [e, c] = canvas(w, h * coursework.length)
  coursework.forEach((name, i) => {
    c.save()
    c.translate(0, i * h)
    const g = c.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, w * 0.62)
    g.addColorStop(0, '#1d4a50'); g.addColorStop(1, '#0f2b31')
    c.fillStyle = g; c.fillRect(0, 0, w, h)
    const [pic, d] = canvas(1000, 680)
    d.scale(2, 2); d.translate(30, 20); d.strokeStyle = d.fillStyle = '#f2e6c8'; d.lineWidth = 4; d.lineJoin = d.lineCap = 'round'
    ;(drawings[name] ?? sketch)(d)
    c.drawImage(pic, 512, 118, 500, 340)
    c.fillStyle = '#fbf1d8'; c.font = '500 78px "Barlow Condensed", sans-serif'; c.textBaseline = 'alphabetic'
    const text = wrap(c, name, 430), top = h / 2 - (text.length - 1) * 41 + 24
    text.forEach((t, j) => c.fillText(t, 66, top + j * 82))
    c.fillRect(68, top - 92, 64, 5)
    c.restore()
  })
  return texture(e)
}

const paper = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, turn: number, tint: string, draw: () => void) => {
  c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(turn)
  c.shadowColor = 'rgb(0 0 0 / 0.45)'; c.shadowBlur = 14; c.shadowOffsetY = 6; c.fillStyle = tint; c.fillRect(-w / 2, -h / 2, w, h); c.shadowColor = 'transparent'
  c.translate(-w / 2, -h / 2); draw(); c.restore()
}
const pin = (c: CanvasRenderingContext2D, x: number, y: number, tint: string) => { c.fillStyle = 'rgb(0 0 0 / 0.35)'; c.beginPath(); c.arc(x + 3, y + 5, 8, 0, TAU); c.fill(); c.fillStyle = tint; c.beginPath(); c.arc(x, y, 8, 0, TAU); c.fill(); c.fillStyle = 'rgb(255 255 255 / 0.5)'; c.beginPath(); c.arc(x - 2.5, y - 2.5, 2.4, 0, TAU); c.fill() }
/** The notice board: one sheet that still matters, among others nobody will ever read again. */
export function boardPicture() {
  const [e, c] = canvas(1536, 890), r = rng(77)
  c.fillStyle = '#6d4c30'; c.fillRect(0, 0, 1536, 890)
  for (let i = 0; i < 16000; i++) { c.fillStyle = `rgb(${r.pick(['60 38 22', '146 106 68', '96 66 42', '44 28 18'])} / ${0.25 + r() * 0.4})`; c.fillRect(r() * 1536, r() * 890, 1 + r() * 5, 1 + r() * 4) }
  const scribble = (w: number, h: number, dense = 26) => { c.fillStyle = 'rgb(60 52 44 / 0.42)'; c.fillRect(w * 0.14, h * 0.12, w * (0.3 + r() * 0.35), 11); for (let y = h * 0.26; y < h * 0.86; y += dense) c.fillRect(w * 0.14, y, w * (0.35 + r() * 0.38), 5) }
  for (const [x, y, w, h, t, tint] of [[70, 70, 250, 330, -0.05, '#cfc3a4'], [96, 468, 300, 230, 0.04, '#b9b59c'], [1200, 80, 262, 350, 0.06, '#d2c8ae'], [1236, 500, 220, 290, -0.07, '#c3a98a'], [300, 320, 170, 220, 0.09, '#bfc0ae'], [1070, 600, 200, 190, 0.05, '#cbbf9f']] as const) { paper(c, x, y, w, h, t, tint, () => scribble(w, h)); pin(c, x + w / 2, y + 18, r.pick(['#8f3a20', '#3f5a52', '#b98a34'])) }
  paper(c, 420, 74, 700, 742, -0.012, '#efe7d2', () => {
    c.fillStyle = '#26211b'; c.textBaseline = 'alphabetic'
    c.font = '500 64px "Barlow Condensed", sans-serif'; let y = 128
    for (const l of wrap(c, degree.title, 580)) { c.fillText(l, 60, y); y += 66 }
    c.fillStyle = '#8f3a20'; c.fillRect(60, y - 26, 90, 6); y += 44
    c.fillStyle = '#26211b'; c.font = '500 46px "Barlow Condensed", sans-serif'
    for (const l of wrap(c, degree.subtitle ?? '', 580)) { c.fillText(l, 60, y); y += 54 }
    c.fillStyle = '#5a5145'; c.font = '500 44px "Barlow Condensed", sans-serif'; c.fillText(degree.date ?? '', 60, y + 22)
  })
  pin(c, 450, 104, '#8f3a20'); pin(c, 1090, 96, '#8f3a20')
  const damp_ = c.createLinearGradient(0, 520, 0, 890); damp_.addColorStop(0, 'rgb(30 24 14 / 0)'); damp_.addColorStop(1, 'rgb(30 24 14 / 0.42)'); c.fillStyle = damp_; c.fillRect(0, 0, 1536, 890)
  return texture(e)
}
/** A page of somebody's notes, too washed out to read. */
export function notePicture() {
  const [e, c] = canvas(210, 297), r = rng(5)
  c.fillStyle = '#e6dfca'; c.fillRect(0, 0, 210, 297); c.fillStyle = 'rgb(70 74 90 / 0.4)'
  for (let y = 30; y < 270; y += 13) c.fillRect(22, y, r.range(70, 168), 3)
  return texture(e)
}
export function clockPicture() {
  const [e, c] = canvas(512, 512)
  c.fillStyle = '#e9dfc4'; c.fillRect(0, 0, 512, 512); c.translate(256, 256); c.fillStyle = '#241d16'
  for (let i = 0; i < 60; i++) { c.save(); c.rotate((i / 60) * TAU); const big = i % 5 === 0; c.fillRect(big ? -7 : -2, -242, big ? 14 : 4, big ? 44 : 16); c.restore() }
  c.lineWidth = 5; c.strokeStyle = '#241d16'; c.beginPath(); c.arc(0, 0, 186, 0, TAU); c.stroke()
  c.beginPath(); c.arc(0, 0, 250, 0, TAU); c.stroke()
  return texture(e)
}
