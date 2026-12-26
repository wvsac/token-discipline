import { expect, test } from 'claude-code/testing'
import { actor, rest, stuff, watch } from '../hooks/actor.ts'
import { idleFrame, nextIdlePhase } from '../hooks/idle.ts'
import type { Shot } from '../hooks/sprites.ts'
import { createStrikePicker, type Strike } from '../hooks/animation.ts'

test('idle starts with the supplied short-legged logo and blinks without moving its feet', () => {
  const normal = [' ▐▛███▜▌ ', '▝▜█████▛▘', '  🬀🬀 🬁🬁  ']
  expect(actor('idle', 0)).toEqual(normal)
  expect(idleFrame(0).delay).toBe(3600)
  expect(nextIdlePhase(0)).toBe(1)
  expect(actor('idle', 1)).toEqual([' ▐█████▌ ', ...normal.slice(1)])
  expect(idleFrame(1).delay).toBe(140)
})

test('idle glances, waves or naps after a pause, then returns to rest', () => {
  for (const [roll, sign] of [[0, '▐▜██▛█▌'], [0.5, '▌▗'], [0.999, '▐-███-▌']] as const) {
    let phase = nextIdlePhase(1, () => roll)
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
  const openings = new Set<number>()
  for (let i = 0; i < 180; i++) {
    let phase = nextIdlePhase(1, () => i % 90 / 90, i >= 90)
    if (openings.has(phase)) continue
    openings.add(phase)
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
  expect(openings.size).toBe(14 + 3)
})

// Everything that one roll of the dice brings on.
function skit(roll: number, isBroke?: boolean) {
  const shots: Shot[] = []
  for (let phase = nextIdlePhase(1, () => roll, isBroke); phase; phase = nextIdlePhase(phase)) shots.push(idleFrame(phase))
  return shots
}
test('a nap takes its time and never looks frozen', () => {
  const asleep = skit(0.999).filter(({ sprite }) => sprite[1] === ' ▐-███-▌')
  expect(asleep.reduce((ms, { delay }) => ms + delay, 0)).toBeGreaterThan(10000)
  expect(Math.max(...asleep.map(({ delay }) => delay))).toBeLessThanOrEqual(1200)
  expect(new Set(asleep.map(({ sprite }) => sprite[0])).size).toBe(2) // the chest rises and falls
})

const rolls = Array.from({ length: 90 }, (_, i) => (i + 0.5) / 90)
const begs = (shots: Shot[]) => shots.some(({ props = [] }) => props.some(([, , text]) => text === '▙▟'))

test('idle time brings planes, ducks, towers, flowers, songs and a fright, each to its punchline', () => {
  const lines = rolls.map(roll => skit(roll).flatMap(({ bubble = '', props = [] }) => [bubble, ...props.map(([, , text]) => text)]).join(' '))
  for (const line of ['RETURN PLANE;', 'OH. NEVER MIND.', 'NEEDS TESTS.', 'DEPRECATED.', '♪', 'BOO!']) {
    expect([line, lines.some(text => text.includes(line))]).toEqual([line, true])
  }
})

test('nothing in an idle skit leaps, it moves two cells and a row at most', () => {
  for (const isBroke of [false, true]) for (const shots of rolls.map(roll => skit(roll, isBroke))) {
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

test('begging is one idle skit in fifteen, and only while a limit is nearly spent', () => {
  expect(rolls.filter(roll => begs(skit(roll)))).toEqual([])
  const pleas = rolls.map(roll => skit(roll, true)).filter(begs)
  expect(pleas).toHaveLength(90 / 15)
  expect(new Set(pleas.map(shots => JSON.stringify(shots))).size).toBe(3) // with a choice of signs
})

test('a beggar keeps its own body and color, and only the hat on top is new', () => {
  for (const shots of rolls.map(roll => skit(roll, true)).filter(begs)) {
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

test('a full belly grows in two steps, and only on the standard torso', () => {
  const rows = [' ▐▛███▜▌ ', '▝▜█████▛▘', '  🬀🬀 🬁🬁  ']
  expect(stuff(rows, 0)).toEqual(rows)
  expect(stuff(rows, 1)).toEqual([rows[0], '▝███████▘', rows[2]])
  expect(stuff(rows, 2)).toEqual([rows[0], '▟███████▙', ' 🬂🬆🬆🬂🬊🬊🬂 '])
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
