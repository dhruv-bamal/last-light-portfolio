import { describe, expect, it } from 'vitest'
import { rng } from '../src/core/math'
import { type Block, Controller, type Controls, TUNING } from '../src/core/Controller'
import { DOOR } from '../src/world/chapter1/layout'
import { END as CAMPUS, WATER } from '../src/world/chapter2/layout'
import { BASE, DECK, DOCK } from '../src/world/chapter3/layout'
import { BRIDGE, DOORS, PIT, PLAZA, SHAFT, STREET, TRAM } from '../src/world/chapter4/layout'
import { ATRIUM, GATE, LEVEL, ROOM, SPAN } from '../src/world/chapter5/layout'
import { FLOOR, GATE6, HOLE, STAIRS, TRUSS, WRECK } from '../src/world/chapter6/layout'
import { A, GATE7, PYLON, RAVINE, SPAN as FOOTBRIDGE } from '../src/world/chapter7/layout'
import { BOUNDS, END, START, blocks, chapters, floors, lessons, lift, solids } from '../src/world/level'

const DT = 1 / 120
const none: Controls = { left: false, right: false, jump: false }
const flat: Block[] = [{ from: -50, to: 50, top: 0, bottom: -5 }]
const make = (b = flat, start = { s: 0, y: 0 }) => new Controller(b, { min: -100, max: 200, floor: () => -9 }, start)
const run = (c: Controller, seconds: number, input: (t: number) => Controls) => { for (let t = 0; t < seconds; t += DT) if (c.step(input(t), DT)) c.respawn() }

/** How high a floor is at `s`; some of them slope. */
const top = (b: Block, s: number) => b.top + ((b.topEnd ?? b.top) - b.top) * Math.min(1, Math.max(0, (s - b.from) / (b.to - b.from)))
const highest = (list: Block[], s: number) => Math.max(...list.filter((b) => s >= b.from && s <= b.to).map((b) => top(b, s)))

describe('movement', () => {
  it('reaches full speed quickly and stops quickly', () => {
    const c = make()
    run(c, 0.4, () => ({ ...none, right: true }))
    expect(c.vs).toBeCloseTo(4.5, 1)
    run(c, 0.3, () => none)
    expect(c.vs).toBe(0)
    expect(c.facing).toBe(1)
  })
  it('jumps the moment the key goes down, whatever happens next', () => {
    const c = make()
    c.step({ ...none, jump: true }, DT)
    expect(c.grounded).toBe(false)
    expect(c.vy).toBeGreaterThan(8)
  })
  it('a tap clears about a metre and a half and never burns energy', () => {
    const c = make()
    let top = 0
    run(c, 1, (t) => { top = Math.max(top, c.y); return { ...none, jump: t < 0.08 } })
    expect(top).toBeGreaterThan(1.4)
    expect(top).toBeLessThan(1.8)
    expect(c.energy).toBe(1)
    expect(c.grounded).toBe(true)
  })
  it('holding flies, runs out, and recharges by itself on the ground', () => {
    const c = make()
    let top = 0
    run(c, 4.2, () => { top = Math.max(top, c.y); return { ...none, jump: true } })
    expect(top).toBeGreaterThan(5)
    expect(c.energy).toBe(0)
    run(c, 4, () => none)
    expect(c.grounded).toBe(true)
    expect(c.energy).toBe(1)
  })
  it('still jumps a moment after leaving an edge, and a moment before landing', () => {
    const c = make([{ from: -5, to: 2, top: 0, bottom: -5 }, { from: 2.36, to: 30, top: -3, bottom: -5 }], { s: 2.2, y: 0 })
    while (c.grounded) c.step({ ...none, right: true }, DT)
    run(c, 0.08, () => ({ ...none, right: true }))
    c.step({ ...none, right: true, jump: true }, DT)
    expect(c.vy).toBeGreaterThan(8)
    const d = make(flat, { s: 0, y: 0 })
    d.step({ ...none, jump: true }, DT)
    while (d.vy > 0 || d.y > 0.25) d.step(none, DT)
    d.step({ ...none, jump: true }, DT)
    run(d, 0.12, () => ({ ...none, jump: true }))
    expect(d.jumps).toBe(2)
  })
  it('walls stop it, low steps do not, and just missing a ledge still counts', () => {
    const wall = make([...flat, { from: 3, to: 6, top: 2, bottom: 0 }])
    run(wall, 2, () => ({ ...none, right: true }))
    expect(wall.s).toBeGreaterThan(3 - TUNING.base - 0.05) // its tracks touch the wall, and do not enter it
    expect(wall.s).toBeLessThan(3 - TUNING.base + 0.001)
    const step = make([...flat, { from: 3, to: 6, top: 0.28, bottom: 0 }])
    run(step, 1, () => ({ ...none, right: true }))
    expect(step.y).toBeCloseTo(0.28, 3)
    const ledge = make([...flat, { from: 3, to: 9, top: 1.75, bottom: 0 }], { s: 1.2, y: 0 })
    run(ledge, 1.2, (t) => ({ ...none, right: true, jump: t < 0.1 }))
    expect(ledge.y).toBeCloseTo(1.75, 2)
  })
  it('passes up through one-way platforms and stands on them', () => {
    const c = make([...flat, { from: -2, to: 2, top: 1.1, bottom: 1.0, oneWay: true }])
    run(c, 1.2, (t) => ({ ...none, jump: t < 0.08 }))
    expect(c.y).toBeCloseTo(1.1, 3)
  })
})

describe('walls and ceilings', () => {
  const room: Block[] = [...flat, { from: -50, to: 50, top: 40, bottom: 4 }, { from: 6, to: 7, top: 40, bottom: 3.6 }, { from: 14, to: 15, top: 40, bottom: 0 }]
  /** Where any part of it is inside something solid, and how deep. */
  const inside = (c: Controller, list: Block[]) => Math.max(0, ...list.flatMap((b) => ([[TUNING.base, 0.31, TUNING.baseHeight], [TUNING.body, TUNING.baseHeight, TUNING.height]] as const).map(([half, low, high]) => Math.min(c.s + half - b.from, b.to - (c.s - half), b.top - (c.y + low), c.y + high - b.bottom))))
  it('flying up stops at the ceiling, and hovering there does not shake', () => {
    const c = make(room)
    run(c, 2, () => ({ ...none, jump: true }))
    expect(c.y + TUNING.height).toBeCloseTo(4, 2)
    const seen = new Set<string>()
    run(c, 0.5, () => { seen.add(c.y.toFixed(2)); return { ...none, jump: true } })
    expect(seen.size).toBe(1)
    expect(c.bumps).toBe(1)
    run(c, 3, () => none)
    expect(c.grounded).toBe(true)
  })
  it('ducks under a low beam while flying, and a wall still stops it', () => {
    const c = make(room, { s: 0, y: 0 })
    let deepest = 0
    run(c, 3.4, () => { deepest = Math.max(deepest, inside(c, room.slice(1))); return { ...none, right: true, jump: true } })
    expect(c.s).toBeGreaterThan(7)
    run(c, 4, () => { deepest = Math.max(deepest, inside(c, room.slice(1))); return { ...none, right: true, jump: true } })
    expect(c.s).toBeLessThan(14 - TUNING.body + 0.01)
    expect(deepest).toBeLessThan(0.05)
  })
  it.each([[1, -6.9, 104], [2, 101, CAMPUS], [3, 236, 380], [4, PLAZA.from + 0.8, DOORS], [5, DOORS + 0.8, GATE], [6, GATE + 0.8, GATE6 - 0.8], [7, GATE6 + 0.8, GATE7 - 0.8], [8, GATE7 + 0.8, END]])('however wildly it is flown through chapter %i, it never enters anything solid and is never stuck', (chapter, first, last) => {
    const r = rng(7), own = chapters[chapter - 1]!.floors
    let deepest = 0, where = '', peak = 0, edge = 0
    // Brought back, it must be able to stay: falling again at once would be a loop nobody gets out of.
    let since = -9; const fell = (c: Controller, t: number) => { expect(t - since, `falls again at once at ${c.s.toFixed(2)}, ${c.y.toFixed(2)}`).toBeGreaterThan(0.3); since = t; c.respawn() }
    for (let flight = 0; flight < 60; flight++) {
      since = -9
      const b = r.pick(own.filter((f) => f.to - f.from > 2)), s = r.range(Math.max(b.from + 0.7, first), Math.min(b.to - 0.7, last)), c = new Controller(blocks, BOUNDS, { s, y: highest(own, s) })
      lift.place(chapter > 3)
      let input = { ...none }, next = 0
      for (let t = 0; t < 25; t += DT) {
        if (t >= next) { const way = r(); input = { left: way < 0.4, right: way >= 0.4 && way < 0.9, jump: r() < 0.7 }; next = t + r.range(0.1, 2.2) }
        if (lift.advance(c, input, DT)) fell(c, t)
        const k = inside(c, [...solids, ...lift.blocks.slice(1)])
        edge = Math.max(edge, inside(c, floors.filter((f) => f.topEnd === undefined)))
        peak = Math.max(peak, c.y)
        if (k > deepest) { deepest = k; where = `s ${c.s.toFixed(2)} y ${c.y.toFixed(2)}` }
      }
      const from = c.s
      const back = from > (first + last) / 2 && !(chapter === 3 && c.y > 0) // up on the street the way leads on to the right
      const height = c.y
      for (let t = 0; t < 4; t += DT) if (lift.advance(c, { left: back, right: !back, jump: t % 1 < 0.1 }, DT)) fell(c, 25 + t)
      expect(Math.abs(c.s - from) > 1 || Math.abs(c.y - height) > 3 || c.falls > 0, `stuck at ${from}`).toBe(true)
    }
    expect(peak).toBeGreaterThan(6)
    expect(deepest, where).toBeLessThan(0.15) // a track may brush a corner while it is eased past
    expect(edge).toBeLessThan(0.25) // tracks brush the edge they are rolling off
  }, 30_000)
})

/** Plays the way a visitor would: go right, hop at edges, hold to cross what a hop cannot. */
function play(sloppy: number, start: { s: number; y: number }, end: number) {
  const c = new Controller(blocks, BOUNDS, start)
  lift.place(start.y > 10)
  let time = 0, lowest = 1, hold = 0, goal: Block | undefined
  const topAhead = (s: number) => Math.max(-99, ...floors.filter((b) => s > b.from && s < b.to && top(b, s) < c.y + 3).map((b) => top(b, s)))
  while (c.s < end && time < 290) {
    const ahead = topAhead(c.s + 0.95 + sloppy), climbing = floors.some((b) => b.topEnd !== undefined && c.s + 0.95 + sloppy > b.from && c.s + 0.95 + sloppy < b.to && ahead === top(b, c.s + 0.95 + sloppy) && Math.abs(ahead - c.y) < 0.7)
    if (c.grounded && !climbing && Math.abs(ahead - c.y) > 0.75 - 0.44 * +(ahead > c.y) && (ahead > c.y || ahead < c.y - 2.5)) {
      goal = floors.filter((b) => b.from > c.s + 0.4 && b.from < c.s + 12).sort((a, b) => a.from - b.from)[0]
      // Where the hint says so, or the far side is far away, it keeps the key down.
      hold = (goal && goal.from - c.s > 3.6) || lessons.some((l) => l.act === 'fly' && c.s > l.from && c.s < l.to) ? 9 : 0.06
    }
    // Let go once above the landing.
    if (!c.grounded && hold > 1 && goal && c.s > goal.from + 0.2 && c.y > goal.top + 0.1) hold = 0
    const input = { left: false, right: true, jump: hold > 0 }
    hold -= DT
    if (lift.advance(c, input, DT)) c.respawn()
    lowest = Math.min(lowest, c.energy)
    time += DT
  }
  return { time, lowest, falls: c.falls, s: c.s }
}

const run2 = (c: Controller, seconds: number, input: Controls) => { for (let t = 0; t < seconds; t += DT) if (lift.advance(c, input, DT)) c.respawn() }

describe('the way through', () => {
  it.each([0, 0.25, -0.25])('chapter 1 can be finished without falling, with energy to spare (reaction %s)', (sloppy) => {
    const r = play(sloppy, START, DOOR)
    expect(r.s).toBeGreaterThanOrEqual(DOOR)
    expect(r.falls).toBe(0)
    expect(r.lowest).toBeGreaterThan(1 / 3) // even taking off again the moment it lands
    expect(r.time).toBeLessThan(40)
  })
  it.each([0, 0.25, -0.25])('all chapters can be finished in one go without falling (reaction %s)', (sloppy) => {
    const r = play(sloppy, START, END)
    expect(r.s).toBeGreaterThanOrEqual(END)
    expect(r.falls).toBe(0)
    expect(r.lowest).toBeGreaterThan(1 / 3)
    expect(r.time).toBeLessThan(250)
  })
  it('joins the chapters without a step or a hole', () => {
    for (let s = DOOR - 3; s < WATER.from - 0.2; s += 0.05) {
      const here = floors.filter((b) => s >= b.from && s <= b.to).map((b) => top(b, s)), next = floors.filter((b) => s + 0.05 >= b.from && s + 0.05 <= b.to).map((b) => top(b, s + 0.05))
      expect(here.length, `hole at ${s.toFixed(2)}`).toBeGreaterThan(0)
      if (s > DOOR - 1 && s < 118) expect(Math.abs(Math.max(...here) - Math.max(...next)), `step at ${s.toFixed(2)}`).toBeLessThan(0.05)
    }
  })
  it('falling puts it straight back on firm ground, from every gap', () => {
    for (const [gap, s, y] of [[35.6, 31.6, 0], [66, 62, 0], [74.2, 70.5, 1], [WATER.from, 145, 0], [153, 150.7, 0.75], [158, 156, 1.9], [269.6, 265.5, BASE], [274.1, 271.8, -4.15], [324.6, 319.5, DECK], [337, 331, DECK], [PIT.from, 400, STREET], [TRAM.to, 408, TRAM.y], [BRIDGE.gap, 470, BRIDGE.y], [ATRIUM.from, 549, STREET], [SPAN.to, 556.6, STREET + 0.2], [ROOM.to, 563.6, ROOM.y], [STAIRS.gap[0], 655, LEVEL], [HOLE.from, 704, FLOOR], [TRUSS.to, TRUSS.from + 1, TRUSS.y], [WRECK.to, WRECK.from + 1, WRECK.y], [RAVINE.from, 789, A], [FOOTBRIDGE.to, FOOTBRIDGE.from + 1, FOOTBRIDGE.y0 + 0.2], [PYLON.to, PYLON.from + 0.9, PYLON.y]] as const) {
      const c = new Controller(blocks, BOUNDS, { s, y })
      let falls = 0
      for (let i = 0; i < 120 * 6 && !falls; i++) if (c.step({ ...none, right: true }, DT)) { c.respawn(); falls++ }
      expect(falls, `gap at ${gap}`).toBe(1)
      expect(blocks.some((b) => c.s > b.from + 0.6 && c.s < b.to - 0.6 && Math.abs(top(b, c.s) - c.y) < 0.01), `gap at ${gap}`).toBe(true)
      expect(c.energy).toBe(1)
      for (let i = 0; i < 60; i++) c.step(none, DT)
      expect(c.grounded).toBe(true)
    }
  })
  it('the lift takes it up and lets it out, whatever it does on the way', () => {
    const r = rng(5)
    for (let ride = 0; ride < 40; ride++) {
      const c = new Controller(blocks, BOUNDS, { s: SHAFT.s - 7, y: DECK }), drive = { ...none, right: true }
      lift.place(false)
      let t = 0, input = drive, next = 0, arrived = 0
      for (; t < 14 && !arrived; t += DT) {
        if (lift.moving && t >= next) { input = { left: r.chance(0.4), right: r.chance(0.4), jump: r.chance(0.5) }; next = t + r.range(0.1, 0.8) }
        expect(lift.advance(c, input, DT)).toBe(false)
        if (lift.moving) { expect(c.y).toBeGreaterThan(lift.y - 0.01); expect(c.y + TUNING.height).toBeLessThan(lift.y + 4.05); expect(Math.abs(c.s - SHAFT.s)).toBeLessThan(SHAFT.half - TUNING.body + 0.1) }
        if (lift.y === STREET) arrived = t
      }
      expect(arrived, `ride ${ride}`).toBeGreaterThan(3)
      expect(arrived).toBeLessThan(9)
      run2(c, 1.2, none); expect(lift.y).toBe(STREET) // it waits until the robot has left
      run2(c, 2.5, drive); expect(c.s).toBeGreaterThan(PLAZA.from + 1); expect(c.y).toBeCloseTo(STREET, 2)
      if (ride > 4) continue
      while (c.s > SHAFT.s + 1) lift.advance(c, { ...none, left: true }, DT)
      run2(c, 9, none)
      expect(c.y, 'and back down').toBeCloseTo(DECK, 2)
    }
  })
  it('has firm ground everywhere: nowhere it can stand counts as fallen, on whichever floor it is', () => {
    const low: string[] = []
    for (const b of [...floors, ...solids, ...lift.blocks.slice(0, 1)]) for (let s = Math.max(b.from, BOUNDS.min); s <= Math.min(b.to, BOUNDS.max); s += 0.05) if (top(b, s) < BOUNDS.floor(s) + 1) { low.push(`${b.from}..${b.to} at ${s.toFixed(2)}: stands at ${top(b, s).toFixed(2)}, falls below ${BOUNDS.floor(s).toFixed(2)}`); break }
    expect(low).toEqual([])
  })
  it('can ride back down and look at all of the dock, on both sides of the lift, and up again', () => {
    for (const jump of [false, true]) {
      const c = new Controller(blocks, BOUNDS, { s: PLAZA.from + 5, y: STREET }), go = (input: Partial<Controls>, seconds: number, until: () => boolean = () => false) => { for (let t = 0; t < seconds && !until(); t += DT) expect(lift.advance(c, { ...none, ...input, jump: jump && !lift.moving && t % 1.2 < 0.5 && !!(input.left || input.right) }, DT), `fell at ${c.s.toFixed(2)}, ${c.y.toFixed(2)}`).toBe(false) }
      lift.place(true)
      go({ left: true }, 9, () => lift.moving); go({}, 9, () => !lift.moving && lift.y === DECK); expect(c.y).toBeCloseTo(DECK, 1)
      go({ right: true }, 7); expect(c.s, 'the far wall').toBeGreaterThan(DOCK.to - 1.2); expect(c.s).toBeLessThan(DOCK.to)
      lift.place(false); go({ left: true }, 9, () => c.s < SHAFT.s && (jump || lift.moving)); if (jump) continue // it may just as well have flown through the cage
      go({}, 9, () => !lift.moving && lift.y === STREET); expect(c.y).toBeCloseTo(STREET, 1)
      expect(c.falls).toBe(0)
    }
  })
  it('is never caught falling at the same place for ever, even if a level is wrong about how deep that is', () => {
    const c = new Controller([{ from: 0, to: 60, top: 0, bottom: -1 }], { min: 0, max: 60, floor: (s) => (s > 40 ? 5 : -9) }, { s: 5, y: 0 })
    for (let i = 0; i < 120 * 12; i++) if (c.step({ ...none, right: i < 120 * 9, left: i >= 120 * 9 }, DT)) c.respawn()
    expect(c.falls).toBeLessThan(12)
    expect(c.s).toBeLessThan(40)
    expect(c.grounded).toBe(true)
  })
  it('never lets it leave the world', () => {
    const c = new Controller(blocks, BOUNDS, START)
    for (let i = 0; i < 120 * 8; i++) c.step({ ...none, left: true }, DT)
    expect(c.s).toBeGreaterThan(-7.62 + TUNING.base - 0.05)
    expect(c.s).toBeLessThan(-6.9)
  })
})
