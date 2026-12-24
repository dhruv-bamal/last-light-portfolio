import { useEffect, useState } from 'react'
import { profile } from '../content/portfolio'
import { useView } from '../state/store'

const SECONDS = 9
/** Whose world this is, written over it once the opening is through. It goes by itself, or as soon as there is something else to read. */
export function Title() {
  const { phase, menu } = useView(), [over, setOver] = useState(false), before = phase === 'loading' || phase === 'boot'
  useEffect(() => {
    if (over || before) return
    if (phase !== 'play' || menu) { setOver(true); return }
    const t = setTimeout(() => setOver(true), SECONDS * 1000)
    return () => clearTimeout(t)
  }, [phase, menu, over, before])
  return <div className="whose" data-on={(!before && !over) || undefined} aria-hidden={over || before}><p>{profile.name}</p><p>{profile.tagline}</p></div>
}
