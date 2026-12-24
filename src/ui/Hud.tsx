import { useEffect, useRef, useState } from 'react'
import { terminalUrl } from '../config'
import type { Game } from '../Game'
import { type Hint, setView, useView } from '../state/store'
import { ArrowIcon, LampIcon, MenuIcon, RiseIcon, SoundIcon, TerminalIcon } from './icons'

const spoken: Record<NonNullable<Hint>, [keys: string[], words: string]> = {
  move: [['←', '→'], 'Move'], jump: [['Space'], 'Jump'], fly: [['Hold', 'Space'], 'Fly'], interact: [['E'], 'Share light'], look: [['E'], 'Look closer'], read: [['E'], 'Read again'], board: [['E'], 'Give it your light'],
}

function Hold({ label, name, on, className, children }: { label: string; name: string; on: (down: boolean, source: string) => void; className: string; children: React.ReactNode }) {
  const [down, setDown] = useState(false)
  const set = (v: boolean, e: React.PointerEvent) => { setDown(v); on(v, `touch-${name}-${e.pointerId}`) }
  return (
    <button type="button" className={`pad ${className}`} data-down={down || undefined} aria-label={label}
      onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); set(true, e) }}
      onPointerUp={(e) => set(false, e)} onPointerCancel={(e) => set(false, e)} onLostPointerCapture={(e) => set(false, e)} onContextMenu={(e) => e.preventDefault()}
    >{children}</button>
  )
}

/** The corners are there from the first moment: nobody has to wait for the world to read the résumé. */
export function Hud({ game, onMute }: { game: Game | null; onMute: () => void }) {
  const v = useView(), playing = v.phase === 'play' && !v.menu, bar = useRef<HTMLDivElement>(null)
  // Keep the last hint in place while it fades out.
  const [shown, setShown] = useState<Hint>(null)
  useEffect(() => { if (v.hint) setShown(v.hint) }, [v.hint])
  useEffect(() => { if (bar.current && v.energy !== null) bar.current.style.transform = `scaleX(${v.energy})` }, [v.energy])
  const hint = shown ? spoken[shown] : null
  return (
    <>
      <div className="corner left">
        {terminalUrl && <a className="icon" href={terminalUrl} aria-label="Return to terminal" data-tip="Terminal"><TerminalIcon /></a>}
      </div>
      <div className="corner right">
        <button type="button" className="icon" onClick={onMute} aria-pressed={v.muted} aria-label="Mute sound" data-tip={v.muted ? 'Sound off' : 'Sound on'}><SoundIcon off={v.muted} /></button>
        <button type="button" className="icon named" onClick={() => (game ? game.setMenu(true) : setView({ menu: true }))} aria-label="Menu: projects, résumé, contact and everything else" aria-haspopup="dialog"><MenuIcon />Menu</button>
      </div>
      <div className="energy" data-on={(playing && v.energy !== null) || undefined} data-low={(v.energy ?? 1) < 0.25 || undefined} aria-hidden="true"><div ref={bar} /></div>
      {!v.touch && <p className="hint" data-on={(playing && v.hint !== null) || undefined} aria-hidden="true">{hint && <>{hint[0].map((k) => (k === 'Hold' ? <span key={k}>{k}</span> : <kbd key={k}>{k}</kbd>))}<span>{hint[1]}</span></>}</p>}
      {/* What the world is showing in large letters, for screen readers and for screens too narrow to see it. */}
      <p className="caption" role="status" data-long={(v.caption?.length ?? 0) > 60 || undefined} data-on={(playing && v.caption !== null) || undefined}>{v.caption ?? ''}</p>
      <p className="sr" role="status">{playing && v.hint ? `${spoken[v.hint][1]}: ${spoken[v.hint][0].join(' ')}` : ''}</p>
      {v.touch && (
        <div className="touch" data-on={playing || undefined}>
          <div className="pads">
            <Hold label="Move left" name="left" className="" on={(d, s) => game?.press('left', d, s)}><ArrowIcon back /></Hold>
            <Hold label="Move right" name="right" className={v.hint === 'move' ? 'glow' : ''} on={(d, s) => game?.press('right', d, s)}><ArrowIcon /></Hold>
          </div>
          <div className="pads">
            {(v.hint === 'interact' || v.hint === 'look' || v.hint === 'read' || v.hint === 'board') && <button type="button" className="pad glow wide" onClick={() => game?.interact()}><LampIcon /><span>{spoken[v.hint][1]}</span></button>}
            <Hold label="Jump, hold to fly" name="jump" className={`big ${v.hint === 'jump' || v.hint === 'fly' ? 'glow' : ''}`} on={(d, s) => game?.press('jump', d, s)}><RiseIcon />{(v.hint === 'jump' || v.hint === 'fly') && <span>{v.hint === 'fly' ? 'Hold to fly' : 'Jump'}</span>}</Hold>
          </div>
        </div>
      )}
    </>
  )
}
