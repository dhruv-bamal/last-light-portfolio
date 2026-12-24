// Places the robot anywhere in the level without the page around it. Development only; never part of the build.
import '@fontsource/barlow-condensed/latin-500.css'
import { Sound } from '../src/audio/Sound'
import { advance } from '../src/core/steps'
import { Game } from '../src/Game'
import { getView, setView } from '../src/state/store'
await document.fonts.load('500 40px "Barlow Condensed"')
const t0 = performance.now(), game = new Game(document.querySelector('canvas')!, new Sound())
await game.prepare()
while (!game.complete) { if (advance(game['later']!, 50)) game['later'] = null; await new Promise((r) => setTimeout(r)) }
setView({ phase: 'boot' })
Object.assign(window, { game, getView, loaded: performance.now() - t0,
  /** Runs the world for a while at `s`, then draws one frame. */
  shot(s: number, seconds = 3, y?: number, hold: string[] = []) {
    game.debugPlace(s, y)
    for (const k of hold) game.press(k as 'left', true, 'dev')
    for (let i = 0; i < seconds * 60; i++) game.update(1 / 60)
    for (let i = 0; i < 40; i++) game.stage['assignLamps'](game['body'], 0.1)
    game.stage.render(game['time'], 1 / 60, game['body'])
    for (const k of hold) game.press(k as 'left', false, 'dev')
    const i = game.stage.renderer.info.render
    return `s=${game.controller.s.toFixed(1)} y=${game.controller.y.toFixed(1)} calls=${i.calls} tris=${i.triangles}`
  }, ready: true })
