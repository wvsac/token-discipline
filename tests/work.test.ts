import { expect, test } from 'claude-code/testing'
import { nextWorkPhase, startWorkPhase, workFrame } from '../hooks/work.ts'

function cycle() {
  const frames = []
  let phase = 0
  do {
    frames.push(workFrame(phase))
    phase = nextWorkPhase(phase)
    if (frames.length > 1000) throw new Error('Work animation did not loop')
  } while (phase !== 0)
  return frames
}

test('the first line keeps its original keystrokes, pauses and blink', () => {
  const frames = cycle().slice(0, 14)
  expect(frames.map(f => f.delay)).toEqual([
    300, 150, 100, 150, 250, 150, 200, 150, 100, 200, 150, 400, 150, 650,
  ])
  expect(frames.map(f => f.key)).toEqual([null, 1, 5, 2, 6, 1, null, 5, 0, 4, 1, null, null, null])
  expect(frames[0]).toMatchObject({ head: ' ▐▛███▜▌', arms: '▝▜█████▛▘', code: '' })
  expect(frames[12]).toMatchObject({ blink: true, code: 'find(bug)' })
})

test('the loop fits its lane and includes thinking, corrected typos and two-paw slams', () => {
  const frames = cycle()
  const lines = new Set<string>()
  let slams = 0, thoughts = 0, erases = 0
  for (const [i, frame] of frames.entries()) {
    expect(/^[ -~]{0,10}$/.test(frame.code)).toBe(true)
    expect(/[0-9<>?!]/.test(frame.code)).toBe(false)
    expect(frame.delay % 50).toBe(0)
    expect(frame.delay).toBeGreaterThanOrEqual(100)
    for (const row of [frame.head, frame.arms]) expect([...row].length).toBeLessThanOrEqual(9)
    if (frame.blink) lines.add(frame.code)
    if (frame.head.includes('o███O') && frame.arms === '▗▜█████▛▘') {
      expect(frame.key).toBe(null)
      expect(frame.delay).toBeGreaterThanOrEqual(400)
      thoughts++
    }
    if (frame.key !== null && frame.code.length < frames[i - 1]!.code.length) {
      expect(frame.code).toBe(frames[i - 1]!.code.slice(0, -1))
      expect(frame.key).toBe(6)
      erases++
    }
    if (frame.secondKey !== undefined) {
      expect(frames[i - 1]!.key).toBe(null)
      expect(frame).toMatchObject({ key: 1, secondKey: 5, arms: '▗▟█████▙▖' })
      slams++
    }
  }
  expect(lines.size).toBeGreaterThanOrEqual(20)
  expect(slams).toBeGreaterThan(1)
  expect(thoughts).toBeGreaterThan(1)
  expect(erases).toBeGreaterThan(2)
})

test('a face holds through its part of a line, and returns to calm only behind a blink', () => {
  const frames = cycle()
  const calm = frames[0]!.head
  let since = 0, brief = 0, changes = 0
  for (const [i, frame] of frames.entries()) {
    const last = frames[i - 1]
    if (last && frame.head !== last.head) {
      // A correction, a slam and a blink are meant to be short.
      const isMoment = (f: typeof frame) => f.blink || f.secondKey !== undefined || /^[▗ ]▐[O¬o]/.test(f.head)
      if (!isMoment(frame) && !isMoment(last)) {
        changes++
        if (since < 250) brief++
        // The eyes may wander, but a smile fades only while they are shut.
        if (last.head.includes('^')) expect(frame.blink).toBe(true)
      }
      since = 0
    }
    since += frame.delay
  }
  expect(calm).toBe(' ▐▛███▜▌')
  expect(brief).toBeLessThanOrEqual(changes / 4)
})

test('random starts pick a different story even after a mid-line interruption', () => {
  const rolls = Array.from({ length: 60 }, (_, i) => i / 60)
  const starts = [...new Set(rolls.map(roll => startWorkPhase(undefined, () => roll)))]
  expect(starts.length).toBeGreaterThanOrEqual(4)
  const frames = cycle()
  const rhythms = new Set<string>()
  const gestures = new Set<string>()
  for (const [i, start] of starts.entries()) {
    const end = starts[i + 1] ?? frames.length
    expect(workFrame(start)).toEqual(workFrame(0))
    const opening = frames.slice(start, start + 7)
    rhythms.add(opening.map(frame => frame.delay).join(','))
    gestures.add(opening.map(frame => frame.head + frame.arms).join(','))
    for (const previous of [start, start + 4, end - 1]) {
      const picks = rolls.map(roll => startWorkPhase(previous, () => roll))
      expect([...new Set(picks)]).toEqual(starts.filter(s => s !== start))
    }
  }
  expect(rhythms.size).toBeGreaterThan(2)
  expect(gestures.size).toBe(starts.length)
})
