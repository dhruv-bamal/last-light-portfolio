import { useEffect, useState } from 'react'
import { BOOT } from '../timing'
import { useView } from '../state/store'

const lines: [at: number, text: string][] = [[0.3, 'signal'], [0.7, 'power cell 2%'], [1.1, 'clock 00:00:00'], [1.4, 'left track ok'], [1.6, 'right track ok'], [1.9, 'optics no response'], [2.3, 'optics retry'], [2.6, 'lamp ok']]
const junk = '▖▗▘▙▚▛▜▝▞▟_/\\|·'
/** The start of every visit: a machine finding out what still works. */
export function Boot({ onSkip, leaving }: { onSkip: () => void; leaving: boolean }) {
  const v = useView(), [tick, setTick] = useState(0), calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  useEffect(() => { if (calm) return; const t = setInterval(() => setTick((n) => n + 1), 90); return () => clearInterval(t) }, [calm])
  const loading = v.phase === 'loading', t = loading ? 0.31 : v.boot
  return (
    <div className="boot" data-leaving={leaving || undefined} inert={leaving}>
      <div className="diagnostics" data-gone={t > BOOT.lights || undefined} aria-hidden="true">
        {lines.filter(([at]) => t >= at).map(([at, text], i) => (
          <p key={at}>{[...text].map((c, k) => { const settled = (t - at) * 26 > k * 1.2, noise = Math.sin((tick + 1) * (k * 7.3 + i * 13.7 + 1)) ; return calm || (settled && noise < 0.985) || c === ' ' ? c : junk[Math.abs(Math.floor(noise * 97)) % junk.length] }).join('')}</p>
        ))}
      </div>
      <p className="sr" role="status">{loading ? 'Loading' : ''}</p>
      {!loading && <button type="button" className="skip" onClick={onSkip}>Skip<kbd>Enter</kbd></button>}
      {!loading && !v.audible && <p className="aside">{v.touch ? 'Tap for sound' : 'Press any key for sound'}</p>}
    </div>
  )
}
