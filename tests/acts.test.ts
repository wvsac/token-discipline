import { expect, test } from 'claude-code/testing'
import { ACTOR, LANE, createActPicker, createStrikePicker, motion, scene } from '../hooks/animation.ts'
import { actShot, cues, reel, stroke, type ActName } from '../hooks/acts.ts'
import { idleFrame } from '../hooks/idle.ts'
import { artwork, type Frame } from '../hooks/frame.ts'

const names = Object.keys(cues) as ActName[]
const looping = ['slack', 'press', 'read', 'think', 'run']

// Follow an act to its end, or once around its loop.
function play(start: number) {
  const seen: number[] = []
  let at: number | undefined = start
  while (at !== undefined && !seen.includes(at)) {
    seen.push(at)
    at = actShot(at).next
  }
  return { shots: seen.map(actShot), loops: at !== undefined }
}

test('every act stays in the footprint, off the digits and above the host’s redraw rate', () => {
  for (const shot of reel) {
    expect(shot.sprite.map(row => [...row].length <= ACTOR)).toEqual([true, true, true])
    expect([...shot.compact]).toHaveLength(3)
    expect([50, 100].includes(shot.delay) || shot.delay > 100).toBe(true)
    expect((shot.bubble ?? '').length).toBeLessThanOrEqual(15)
    expect([...shot.work?.picture ?? ''].length).toBeLessThanOrEqual(14)
    expect((shot.work?.title ?? '').length).toBeLessThanOrEqual(10)
    const words = [shot.bubble, shot.caption, shot.label, shot.work?.code, shot.work?.picture, ...(shot.props ?? []).map(p => p[2])]
    expect(/\d/.test(words.join(' '))).toBe(false)
  }
})

test('fast frames come in pairs, since the host only redraws every other one', () => {
  for (const name of names) for (const start of cues[name]) {
    let run = 0
    for (const { delay } of play(start).shots) {
      if (delay === 50) run++
      else {
        expect([name, run % 2]).toEqual([name, 0])
        run = 0
      }
    }
    expect([name, run]).toEqual([name, 0]) // and a slower frame always follows
  }
})

test('nothing on the reel leaps more than two cells from one frame to the next', () => {
  // Follow whatever keeps its look, a cookie, a crate or a sign, along its row.
  for (const name of ['cookie', 'crate'] as const) for (const start of cues[name]) {
    const { shots } = play(start)
    const spot = ({ props = [] }: typeof shots[number]) => props.find(([, , , , background]) => background)
    for (const [i, shot] of shots.entries()) {
      const [here, last] = [spot(shot), i ? spot(shots[i - 1]!) : undefined]
      if (here && last) expect([name, i, Math.abs(here[0] - last[0]) <= 2]).toEqual([name, i, true])
    }
  }
})

test('only the cats, the press and the work go round forever, everything else ends in good time', () => {
  for (const name of names) for (const start of cues[name]) {
    const { shots, loops } = play(start)
    expect([name, loops]).toEqual([name, looping.includes(name)])
    const length = shots.reduce((sum, shot) => sum + shot.delay, 0)
    if (!loops) expect(length).toBeLessThanOrEqual(['picket', 'nope'].includes(name) ? 14000 : 5500)
  }
})

test('props, bubble and caption never cover each other', () => {
  const faults: [number, string][] = []
  for (const [index, shot] of [...reel, ...Array.from({ length: 400 }, (_, i) => idleFrame(i))].entries()) {
    const taken = new Set<string>()
    const pieces = [...(shot.props ?? []).map(([x, y, text]) => [x, y, text] as const)]
    if (shot.bubble) pieces.push([-shot.bubble.length - 3, 0, '(' + shot.bubble + ')›'])
    if (shot.caption) pieces.push([-shot.caption.length, 1, shot.caption])
    for (const [x, y, text] of pieces) for (let i = 0; i < [...text].length; i++) {
      const spot = x + i + ',' + y
      if (x + i < -LANE || x + i >= 0 || ![0, 1, 2].includes(y) || taken.has(spot)) faults.push([index, spot])
      taken.add(spot)
    }
  }
  expect(faults).toEqual([])
})

// A tree of plain props is enough to measure what a row will occupy.
const plain = { Box: (p: object) => p, Text: (p: object) => p } as unknown as Parameters<typeof artwork>[0]
function width(node: unknown): number {
  if (typeof node === 'string') return [...node].length
  return ((node as { children?: unknown[] }).children ?? []).reduce<number>((sum, child) => sum + width(child), 0)
}

test('every row of every scene fills its lane exactly, wide or narrow, so nothing shifts the mascot', () => {
  const view = { rows: 3, silent: false, floating: true } as const
  const check = (frame: Pick<Frame, 'mood' | 'phase'> & Partial<Frame>) => {
    for (const columns of [28, 31, 34]) {
      const art = artwork(plain, { ...view, columns, ...frame }), lane = columns - 10
      expect([...art.lines, ...art.sprite].map(width)).toEqual([lane, lane, lane, ACTOR, ACTOR, ACTOR])
    }
  }
  for (const phase of reel.keys()) check({ mood: 'act', phase })
  for (let phase = 0; phase < 400; phase++) {
    check({ mood: 'idle', phase })
    if (motion({ mood: 'idle', phase })) check({ mood: 'idle', phase: phase + 0.5 }) // things may cross on the way
  }
  for (let phase = 0; phase < 60; phase++) {
    check({ mood: 'crew', phase, helpers: 1 + phase % 5 })
    check({ mood: 'copy', phase, zeal: phase % 2 ? 'hot' : 'wipe' })
  }
  for (const frame of Array.from({ length: 16 }, (_, i) => 1 + i / 3)) {
    for (const mood of ['read', 'think', 'run'] as const) for (let phase = cues[mood][0]!; phase < cues[mood][0]! + (frame % 1 ? 3 : 20); phase++) {
      const from = { mood, phase }
      check({ mood: 'idle', phase: 0, slide: { frame, from } })
      check({ ...from, strike: { ...createStrikePicker()(), frame, from } })
    }
    check({ mood: 'busy', phase: 4, slide: { frame } })
    check({ mood: 'idle', phase: 0, slide: { frame, from: { mood: 'busy', phase: 4 } } })
  }
})

test('the card of the mascot is never blank, or the button would show its label instead', () => {
  const words = (node: unknown): string => typeof node === 'string' ? node
    : ((node as { children?: unknown[] }).children ?? []).map(words).join('')
  const isBlank = (mood: 'act' | 'idle', phase: number) =>
    !/\S/.test(artwork(plain, { rows: 3, columns: 34, silent: false, mood, phase }).sprite.map(words).join(''))
  expect([...reel.keys()].filter(phase => isBlank('act', phase))).toEqual([])
  expect(Array.from({ length: 400 }, (_, i) => i).filter(phase => isBlank('idle', phase))).toEqual([])
})

test('cookies, crates and curtain calls come with changing lines', () => {
  const pick = createActPicker(() => 0.4)
  for (const name of ['cookie', 'crate', 'caught', 'pop'] as const) {
    const starts = cues[name].map(() => pick[name]())
    expect(new Set(starts).size).toBe(cues[name].length)
    expect(cues[name].length).toBeGreaterThan(2)
    expect(pick[name]()).not.toBe(starts.at(-1))
  }
})

test('the desk opens and closes through the same steps', () => {
  const from = { mood: 'busy', phase: 4 } as const
  const opening = [1, 2, 3, 4, 5, 6].map(frame => scene('busy', 4, undefined, LANE, 3, { slide: { frame } }))
  const closing = [1, 2, 3, 4, 5, 6].map(frame => scene('idle', 0, undefined, LANE, 3, { slide: { frame, from } }))
  expect(opening.map(s => s.monitor)).toEqual([2, 6, 10, 14, 16, 16])
  expect(closing.map(s => s.monitor)).toEqual([16, 14, 10, 6, 2, 0])
  expect(opening.at(-1)!.actor).toEqual(scene('busy', 4).actor)
  expect(closing.at(-1)!.actor).toEqual(scene('idle', 0).actor)
  // Words wait until there is room for them.
  expect(closing.map(s => s.caption + s.bubble).join('')).toBe('')
})

test('a monitor with a picture on it never falls back to the code prompt', () => {
  for (const { work } of ['read', 'think', 'run'].flatMap(name => cues[name as ActName]).flatMap(start => play(start).shots)) {
    expect(work?.title).toMatch(/^(reading|thinking|running)$/)
    expect(work?.picture).toBeTruthy()
  }
})

test('petting leans the way the hand moves, and every stroke shows a new pose', () => {
  let phase = stroke(undefined, true)
  for (let i = 0; i < 14; i++) {
    const toRight = i % 2 === 0
    const [face, arms] = actShot(phase).sprite
    expect(toRight ? face.endsWith('▗') && arms.endsWith('▌') : face.startsWith('▖') && arms.startsWith('▐')).toBe(true)
    const next = stroke(phase, !toRight)
    expect(actShot(next)).not.toEqual(actShot(phase))
    phase = next
  }
  // Two strokes the same way, say after a lost event, still lean correctly.
  expect(actShot(stroke(phase, true)).sprite).toEqual(actShot(stroke(undefined, true)).sprite)
})
