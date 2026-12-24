import * as THREE from 'three'

const FACE = '"Barlow Condensed", sans-serif'
/** Every ship that ever stood here, and the only one that still does. Names from this world, and nobody else's. */
const SHIPS = ['First Light', 'Long Morning', 'High Tide', 'Harbour', 'Last Light']
/** The board over the walkway. Red channel: ordinary writing; green: what is lit in gold. */
export function departures(state: 'waiting' | 'boarding' | 'departed') {
  const e = document.createElement('canvas'); e.width = 1050; e.height = 690; const c = e.getContext('2d')!
  c.fillStyle = '#000'; c.fillRect(0, 0, e.width, e.height); c.textBaseline = 'alphabetic'
  c.fillStyle = '#00d000'; c.font = `600 104px ${FACE}`; c.fillText('Departures', 56, 126); c.fillStyle = '#500000'; c.fillRect(56, 160, 938, 4)
  SHIPS.forEach((name, i) => { const last = i === SHIPS.length - 1, y = 248 + i * 98; c.fillStyle = last ? '#00ff00' : '#780000'; c.font = `500 80px ${FACE}`; c.textAlign = 'left'; c.fillText(name, 56, y); c.textAlign = 'right'; c.fillText(last ? { waiting: 'Waiting', boarding: 'Boarding', departed: 'Departed' }[state] : 'Departed', 994, y) })
  const t = new THREE.CanvasTexture(e); t.anisotropy = 8; return t
}
/** The name on the hull, painted by hand a long time ago: it runs up the ship. */
export function lettering() {
  const e = document.createElement('canvas'); e.width = 256; e.height = 2048; const c = e.getContext('2d')!
  c.translate(128, 1024); c.rotate(-Math.PI / 2); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#2b2a2d'; c.font = `600 236px ${FACE}`; const text = 'LAST LIGHT', w = c.measureText(text).width; c.scale(Math.min(1.5, 1960 / w), 1); c.fillText(text, 0, 14); c.setTransform(1, 0, 0, 1, 0, 0)
  // Years of weather took some of it away.
  c.globalCompositeOperation = 'destination-out'; let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 900; i++) { c.fillStyle = `rgb(0 0 0 / ${r() * 0.55})`; c.beginPath(); c.arc(r() * 256, r() * 2048, r() ** 3 * 13 + 0.6, 0, 7); c.fill() }
  const t = new THREE.CanvasTexture(e); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t
}
