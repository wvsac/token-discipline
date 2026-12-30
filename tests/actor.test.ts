import { expect, test } from 'claude-code/testing'
import { actor, rest, stuff, watch } from '../hooks/actor.ts'
import { idleFrame, nextIdlePhase, pleas, skits } from '../hooks/idle.ts'
import type { Shot } from '../hooks/sprites.ts'
import { FRAME_MS, TICKS, createIdlePicker, createStrikePicker, motion, type Strike } from '../hooks/animation.ts'

test('idle starts with the supplied short-legged logo and blinks without moving its feet', () => {
  const normal = [' ▐▛███▜▌ ', '▝▜█████▛▘', '  🬀🬀 🬁🬁  ']
  expect(actor('idle', 0)).toEqual(normal)
  expect(idleFrame(0).delay).toBe(3600)
  expect(nextIdlePhase(0)).toBe(1)
  expect(actor('idle', 1)).toEqual([' ▐█████▌ ', ...normal.slice(1)])
  expect(idleFrame(1).delay).toBe(140)
})

test('idle glances, waves or naps after a pause, then returns to rest', () => {
  for (const [start, sign] of [[skits[0], '▐▜██▛█▌'], [skits[7], '▌▗'], [skits.at(-1), '▐-███-▌']] as const) {
    let phase = start!
    const story: string[] = []
    expect(actor('idle', phase)).toEqual(actor('idle', 0))
    expect(idleFrame(phase).delay).toBeGreaterThan(2000)
    while (phase) {
      const sprite = actor('idle', phase)
      expect(sprite.map(row => [...row].length)).toEqual([9, 9, 9])
      expect(idleFrame(phase).compact).toHaveLength(3)
      expect(idleFrame(phase).delay).toBeGreaterThanOrEqual(100)
      story.push(sprite.join('\n'))
      expect(story.length).toBeLessThan(30)
      phase = nextIdlePhase(phase)
    }
    expect(story.join('\n')).toContain(sign)
    expect(actor('idle', phase)).toEqual(actor('idle', 0))
  }
})

test('every idle skit opens with a long rest, keeps its footprint and hands the stage back', () => {
  expect([skits.length, pleas.length]).toEqual([14, 3])
  for (let phase of [...skits, ...pleas]) {
    expect(idleFrame(phase)).toMatchObject({ sprite: idleFrame(0).sprite })
    expect(idleFrame(phase).delay).toBeGreaterThan(2000)
    let steps = 0
    for (; phase; phase = nextIdlePhase(phase)) {
      expect(actor('idle', phase).map(row => [...row].length)).toEqual([9, 9, 9])
      expect([...idleFrame(phase).compact]).toHaveLength(3)
      expect(idleFrame(phase).delay).toBeGreaterThanOrEqual(100)
      expect(++steps).toBeLessThan(36)
    }
  }
})

function skit(start: number) {
  const shots: Shot[] = []
  for (let phase = start; phase; phase = nextIdlePhase(phase)) shots.push(idleFrame(phase))
  return shots
}
test('a nap takes its time and never looks frozen', () => {
  const asleep = skit(skits.at(-1)!).filter(({ sprite }) => sprite[1] === ' ▐-███-▌')
  expect(asleep.reduce((ms, { delay }) => ms + delay, 0)).toBeGreaterThan(10000)
  expect(Math.max(...asleep.map(({ delay }) => delay))).toBeLessThanOrEqual(1200)
  expect(new Set(asleep.map(({ sprite }) => sprite[0])).size).toBe(2) // the chest rises and falls
})

const begs = (shots: Shot[]) => shots.some(({ props = [] }) => props.some(([, , text]) => text === '▙▟'))

test('idle time brings planes, ducks, towers, flowers, songs and a fright, each to its punchline', () => {
  const lines = skits.map(start => skit(start).flatMap(({ bubble = '', props = [] }) => [bubble, ...props.map(([, , text]) => text)]).join(' '))
  for (const line of ['RETURN PLANE;', 'OH. NEVER MIND.', 'NEEDS TESTS.', 'DEPRECATED.', '♪', 'BOO!']) {
    expect([line, lines.some(text => text.includes(line))]).toEqual([line, true])
  }
})

test('nothing in an idle skit leaps, it moves two cells and a row at most', () => {
  for (const shots of [...skits, ...pleas].map(skit)) {
    for (const [i, { props = [] }] of shots.entries()) for (const [x, y, text, color] of props) {
      // Follow whatever is there exactly once in both frames.
      const same = (list: Shot['props'] = []) => list.filter(piece => piece[2] === text && piece[3] === color)
      const before = same(shots[i - 1]?.props)
      if (before.length !== 1 || same(props).length !== 1) continue
      const [fromX, fromY] = before[0]!
      expect([text, Math.abs(x - fromX) <= 2 && Math.abs(y - fromY) <= 1]).toEqual([text, true])
    }
  }
})

test('whatever flies goes one cell at a time, with the float drawing what lies between two poses', () => {
  const still = [...skits, ...pleas].filter(start => skit(start).every((_, i) => !motion({ mood: 'idle', phase: start + i })))
  let flights = 0
  for (const start of [...skits, ...pleas]) for (let phase = start; phase; phase = nextIdlePhase(phase)) {
    const ticks = motion({ mood: 'idle', phase }), { delay, props = [], sprite, bubble } = idleFrame(phase)
    if (!ticks) continue
    flights++
    expect(ticks).toBe(delay * TICKS / FRAME_MS) // it takes just as long
    const path = Array.from({ length: ticks }, (_, i) => idleFrame(phase + i / ticks))
    expect(path[0]!.props).toEqual(props)
    for (const shot of path) expect([shot.sprite, shot.bubble]).toEqual([sprite, bubble])
    for (const [i, shot] of [...path, idleFrame(phase + 1)].entries()) for (const [n, [x, y, text]] of shot.props!.entries()) {
      const [lastX, lastY] = (path[i - 1] ?? shot).props![n]!
      expect([text, Math.abs(x - lastX) <= 1 && Math.abs(y - lastY) <= 1]).toEqual([text, true])
    }
  }
  expect(flights).toBeGreaterThan(30)
  expect(still).toHaveLength(17 - 5) // a moth, a plane, a tower, a flower and a semicolon
})

test('the skits come round like a shuffled deck, each once before any comes again', () => {
  for (const roll of [0, 0.48, 0.999]) {
    const next = createIdlePicker(() => roll), turns = Array.from({ length: skits.length * 4 }, () => next(false))
    for (let i = 0; i < turns.length; i += skits.length) {
      expect(turns.slice(i, i + skits.length).sort((a, b) => a - b)).toEqual([...skits])
      if (i) expect(turns[i]).not.toBe(turns[i - 1])
    }
  }
})

test('begging is one idle skit in fifteen, and only while a limit is nearly spent', () => {
  const rolls = Array.from({ length: 90 }, (_, i) => (i + 0.5) / 90)
  const draw = (isBroke: boolean) => rolls.map(roll => createIdlePicker(() => roll)(isBroke)).filter(start => pleas.includes(start))
  expect(draw(false)).toEqual([])
  expect(draw(true)).toHaveLength(90 / 15)
  const next = createIdlePicker(() => 0) // the worst of luck, with a choice of signs
  expect(new Set([next(true), next(true), next(true)])).toEqual(new Set(pleas))
})

test('a beggar keeps its own body and color, and only the hat on top is new', () => {
  expect([...skits, ...pleas].filter(start => begs(skit(start)))).toEqual([...pleas])
  for (const shots of pleas.map(skit)) {
    expect(shots.some(({ tint }) => tint?.[0])).toBe(true)
    for (const { sprite, tint = [] } of shots) {
      expect(tint.slice(1).filter(Boolean)).toEqual([])
      if (!tint[0]) continue
      expect(sprite[1]).toMatch(/^ ▐.{5}▌$/)
      expect(sprite[2]).toContain('█████')
    }
  }
})

test('watching moves the eyes by half a cell and nothing else, and only eyes at rest', () => {
  const calm = rest({ mood: 'idle', phase: 0 })
  const [ahead, ...stance] = calm.sprite
  expect(ahead).toBe(' ▐▛███▜▌')
  expect(watch(calm, -1).sprite).toEqual([' ▐▜██▛█▌', ...stance]) // each eye steps into the quarter on its left
  expect(watch(calm, 0).sprite).toEqual([ahead, ...stance])
  expect(watch(calm, 1).sprite).toEqual([' ▐█▜██▛▌', ...stance])
  const proud = rest({ mood: 'done', phase: 0 })
  expect(watch(proud, -1)).toEqual(proud)
})

test('a full belly grows in two steps, widest at the bottom, and only on the standard torso', () => {
  const rows = [' ▐▛███▜▌ ', '▝▜█████▛▘', '  🬀🬀 🬁🬁  ']
  expect(stuff(rows, 0)).toEqual(rows)
  expect(stuff(rows, 1)).toEqual([rows[0], '▗███████▖', rows[2]]) // wide shoulders would look like muscles
  expect(stuff([rows[0]!, '▗▟█████▛▘', rows[2]!], 1)[1]).toBe('▄███████▖') // a paw at work still shows
  expect(stuff(rows, 2)).toEqual([rows[0], '▟███████▙', ' 🬂🬆🬆🬂🬊🬊🬂 '])
  // Halfway behind the prompt or on its way down it is just as fat.
  expect(stuff(['', rows[0]!, rows[1]!], 2)).toEqual(['', rows[0], '▟███████▙'])
  expect(stuff([rows[1]!, rows[2]!, ''], 2)).toEqual(['▟███████▙', ' 🬂🬆🬆🬂🬊🬊🬂 ', ''])
  const pancake = ['         ', '█–██~██–█', rows[2]!]
  expect(stuff(pancake, 2)).toEqual(pancake)
})

test('the upside-down eyes, sneeze, hiding place, spring and dance move on cue', () => {
  const strike = createStrikePicker(() => 0)()
  const pose = (reaction: Strike['reaction'], age: number) => actor('idle', 0, { ...strike, reaction }, age)
  expect(pose('flip', 3)[2]).toContain('@███@')
  expect(pose('sneeze', 3)[1]).toContain('≋*')
  expect(pose('hide', 3)[0]!.trim()).toBe('')
  expect(pose('hide', 6)[0]).toContain('o█o')
  expect(pose('accordion', 3)[2]).toContain('╱╲')
  expect(pose('accordion', 5)[2]).toContain('=██o██=')
  expect(pose('dance', 3)[1]).not.toBe(pose('dance', 4)[1])
})
