import { useEffect, useRef, useState } from 'react'
import { profile } from './content/portfolio'
import type { Game } from './Game'
import { getView, setView, useView } from './state/store'
import { Boot } from './ui/Boot'
import { Hud } from './ui/Hud'
import { Departed } from './ui/Contact'
import { Title } from './ui/Title'
import { Failed, Menu, panelOf, useLeaving } from './ui/Panels'

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null), [game, setGame] = useState<Game | null>(null), v = useView(), mute = useRef<(on: boolean) => void>(() => {})
  useEffect(() => {
    let gone = false, running: Game | null = null
    const touch = () => setView({ touch: true })
    if (matchMedia('(pointer: coarse)').matches) touch()
    addEventListener('touchstart', touch, { once: true, passive: true })
    // The 3D code is a separate download, so the page itself appears at once.
    // The lettering in the world is painted once, so its font has to be there first.
    Promise.all([import('./Game'), import('./audio/Sound'), document.fonts.load('500 40px "Barlow Condensed"').catch(() => {})]).then(async ([{ Game }, { Sound }]) => {
      if (gone) return
      // A finger only counts as a gesture once it is lifted, a mouse or key when it goes down.
      const gestures = ['pointerdown', 'pointerup', 'keydown'] as const, sound = new Sound(), unlock = () => { void sound.unlock().then((ok) => { if (ok) { setView({ audible: true }); for (const e of gestures) removeEventListener(e, unlock) } }) }
      for (const e of gestures) addEventListener(e, unlock)
      mute.current = (on) => sound.mute(on)
      sound.mute(getView().muted)
      const g = running = new Game(canvas.current!, sound)
      canvas.current!.addEventListener('webglcontextlost', (e) => { e.preventDefault(); g.dispose(); setView({ phase: 'failed', menu: false }) }, { once: true })
      await g.prepare()
      if (gone) return
      setGame(g)
      if (import.meta.env.DEV) Object.assign(window, { game: g, sound })
      g.start()
    }).catch((error: unknown) => { console.error(error); if (!gone) setView({ phase: 'failed' }) })
    return () => { gone = true; running?.dispose(); removeEventListener('touchstart', touch) }
  }, [])
  const boot = useLeaving(v.phase === 'boot' || v.phase === 'loading', 450), reading = useLeaving(v.phase === 'reading' && !v.menu, 480), menu = useLeaving(v.menu, 340), flight = useLeaving(v.phase === 'leaving' && !v.menu, 450), ended = useLeaving(v.phase === 'ended' && !v.menu, 420)
  if (v.phase === 'failed') return <Failed />
  const ready = game !== null && v.phase !== 'loading', Found = panelOf(v.reading)
  return (
    <main>
      <h1 className="sr">{profile.name}: Last Light, an interactive portfolio</h1>
      <canvas ref={canvas} role="img" aria-label="A small robot carrying a lantern, on its way through an abandoned world: a laboratory, an overgrown campus, the great computer underneath, a city in the rain, an office tower, an arena, a listening station above the clouds, and the last ship that never left. Everything it finds can also be read in the quick menu." />
      <Hud game={game} onMute={() => { mute.current(!v.muted); setView({ muted: !v.muted }) }} />
      {ready && <Title />}
      {boot && <Boot leaving={boot === 'leaving'} onSkip={() => game?.skipBoot()} />}
      {ready && reading && <Found leaving={reading === 'leaving'} onClose={() => game.close()} />}
      {ready && flight && <div className="boot flight" data-leaving={flight === 'leaving' || undefined} inert={flight === 'leaving'}><p className="sr" role="status">The robot has boarded the ship. It is taking off.</p><button type="button" className="skip" onClick={() => game.skipFlight()}>Skip<kbd>Enter</kbd></button></div>}
      {ready && ended && <Departed leaving={ended === 'leaving'} onBack={() => game.turnBack()} />}
      {menu && <Menu leaving={menu === 'leaving'} onClose={() => (game ? game.setMenu(false) : setView({ menu: false }))} />}
    </main>
  )
}
