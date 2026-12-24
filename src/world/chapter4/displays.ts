import * as THREE from 'three'

type C = CanvasRenderingContext2D
const FACE = '"Barlow Condensed", sans-serif'
const canvas = (w: number, h: number) => { const e = document.createElement('canvas'); e.width = Math.round(w); e.height = Math.round(h); const c = e.getContext('2d')!; c.fillStyle = '#000'; c.fillRect(0, 0, e.width, e.height); c.textBaseline = 'alphabetic'; return [e, c] as const }
const done = (e: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(e); t.anisotropy = 8; return t }
function write(c: C, text: string, x: number, y: number, size: number, wide: number, align: CanvasTextAlign = 'center') { c.font = `500 ${size}px ${FACE}`; const w = c.measureText(text).width; if (w > wide) c.font = `500 ${(size * wide) / w}px ${FACE}`; c.textAlign = align; c.fillText(text, x, y) }

/** Letters for the front of a house, as large as fit. */
export function title(text: string, w: number, h: number) { const k = Math.min(200, 2048 / w), [e, c] = canvas(w * k, h * k); c.fillStyle = '#00ff00'; write(c, text, (w * k) / 2, h * k * 0.80, h * k * 0.96, w * k * 0.98); return done(e) }
/** A number and what it stands for. */
export function figure(big: string, small: string, w: number, h: number) { const k = Math.min(300, 1024 / w), [e, c] = canvas(w * k, h * k); c.fillStyle = '#00ff00'; write(c, big, (w * k) / 2, h * k * 0.56, h * k * 0.56, w * k * 0.92); c.fillStyle = '#ff0000'; write(c, small, (w * k) / 2, h * k * 0.90, h * k * 0.29, w * k * 0.92); return done(e) }
/** The face of an old weighing machine. */
export function dial() {
  const [e, c] = canvas(512, 512); c.fillStyle = '#d9cfb4'; c.beginPath(); c.arc(256, 256, 250, 0, 7); c.fill(); c.strokeStyle = c.fillStyle = '#2a211a'
  for (let i = 0; i <= 60; i++) { const a = Math.PI * (0.75 + (i / 60) * 1.5), long = i % 10 === 0 ? 46 : i % 5 === 0 ? 32 : 18; c.lineWidth = i % 10 === 0 ? 7 : 3; c.beginPath(); c.moveTo(256 + Math.cos(a) * 226, 256 + Math.sin(a) * 226); c.lineTo(256 + Math.cos(a) * (226 - long), 256 + Math.sin(a) * (226 - long)); c.stroke() }
  c.lineWidth = 5; c.beginPath(); c.arc(256, 256, 238, 0, 7); c.stroke()
  for (let i = 0; i < 700; i++) { c.fillStyle = `rgb(90 60 30 / ${Math.random() * 0.12})`; c.beginPath(); c.arc(Math.random() * 512, Math.random() * 512, Math.random() * 9, 0, 7); c.fill() }
  const t = done(e); t.colorSpace = THREE.SRGBColorSpace; return t
}
