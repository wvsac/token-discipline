import { expect, test } from 'claude-code/testing'
import type { Beneath } from 'claude-code'
import { ACTOR } from '../hooks/actor.ts'
import { fly, grab, pull, release, still, type Flight } from '../hooks/flight.ts'
import { GAUGE, depthOf, mark } from '../hooks/gauge.ts'

const home = { x: 100, y: 20 }, right = 101
// Follow a flight from tick to tick until it is home.
function follow(flight: Flight, most = 1200) {
  const path = [flight]
  while (path.at(-1)!.stage !== 'home' && path.length < most) path.push(fly(path.at(-1)!, right, home))
  return path
}
const hold = (flight: Flight, ticks: number) => { for (let i = 0; i < ticks; i++) flight = fly(flight, right, home); return flight }

test('the mascot follows the hand without a jump and holds still where the hand does', () => {
  let flight = pull(grab(home), { x: 60, y: 4 }), last = flight
  for (let i = 0; i < 40; i++) {
    flight = fly(flight, right, home)
    expect(Math.abs(flight.x - last.x)).toBeLessThanOrEqual(3)
    expect(Math.abs(flight.y - last.y)).toBeLessThanOrEqual(1.5)
    last = flight
  }
  expect(flight).toMatchObject({ x: 60, y: 4, stage: 'hand' })
})

test('let go at rest it drops straight down, bounces a little, lies there for a while and walks home', () => {
  const path = follow(release(hold(pull(grab(home), { x: 40, y: 2 }), 60)))
  const air = path.filter(({ stage }) => stage === 'air')
  expect(new Set(air.map(({ x }) => x))).toEqual(new Set([40]))
  expect(air.some(({ hit }) => hit === 'floor')).toBe(true)
  expect([...new Set(path.map(({ stage }) => stage))]).toEqual(['air', 'floor', 'walk', 'home'])
  expect(path.filter(({ stage }) => stage === 'floor').length).toBeGreaterThan(60)
  expect(path.at(-1)).toMatchObject(home)
})

test('thrown it keeps the speed of the hand, turns somersaults and comes back from the wall', () => {
  // The hand is still moving to the left when it opens.
  const path = follow(release(hold(pull(grab(home), { x: 70, y: 12 }), 4)))
  const air = path.filter(({ stage }) => stage === 'air')
  expect(air[1]!.x).toBeLessThan(air[0]!.x)
  expect(Math.min(...air.map(({ x }) => x))).toBe(0)
  const wall = air.findIndex(({ hit }) => hit === 'left')
  expect(air[wall + 12]!.x).toBeGreaterThan(0)
  expect(new Set(air.slice(0, wall).map(flight => still(flight, 0).rows.join('\n'))).size).toBeGreaterThanOrEqual(4)
})

test('whichever way it is thrown, it stays inside the window, never leaps and is home within ten seconds', () => {
  const faults: unknown[] = [] // thousands of places, so look at them all at once
  for (const x of [0, 30, 90, right]) for (const y of [0, 9, 20]) for (const dx of [-90, -20, 0, 35, 90]) for (const dy of [-18, 0, 12]) {
    const start = { ...grab(home), x, y, goal: { x, y } }
    const path = follow(release(hold(pull(start, { x: Math.max(0, Math.min(right, x + dx)), y: Math.max(0, Math.min(home.y, y + dy)) }), 2)))
    if (path.at(-1)!.stage !== 'home' || path.length >= 600) faults.push([x, y, dx, dy, path.length])
    for (const [i, now] of path.entries()) {
      const seen = still(now, 0), last = path[i - 1] ?? now
      if (seen.rows.length !== 3 || seen.rows.some(row => [...row].length !== ACTOR) || seen.x < 0 || seen.x > right || seen.y < 0 || seen.y > home.y
        || Math.abs(now.x - last.x) > 3 || Math.abs(now.y - last.y) > 1.5) faults.push([x, y, dx, dy, i, now, last])
    }
  }
  expect(faults).toEqual([])
})

test('the words of a landing always find room beside it', () => {
  for (const x of [0, 5, 60, right]) {
    const path = follow(release({ ...grab(home), x, y: 10, goal: { x, y: 10 } }))
    const words = path.map(flight => still(flight, 0)).filter(({ say }) => say)
    expect(words.length).toBeGreaterThan(60)
    for (const { x, say } of words) expect(say!.x >= 0 && say!.x + say!.text.length <= right + ACTOR && (say!.x + say!.text.length < x || say!.x > x + ACTOR)).toBe(true)
  }
})

// What the float hears of the rows below a perch, one shape to a line.
const heard = (depth: number, rows = 3, left = 0): Beneath[] => Array.from({ length: rows }, (_, y) => ({ y, row: depth - (rows - 1 - y) }))
  .filter(({ row }) => row >= 0).map(({ y, row }) => ({ x: left + mark(row).indent, y, columns: mark(row).text.length, rows: 1, kind: 'conversation' }))

test('the invisible marks under a perch tell how high it hangs, in any window and among other text', () => {
  const line = (y: number, columns: number): Beneath => ({ x: 0, y, columns, rows: 1, kind: 'conversation' })
  for (let depth = 0; depth < 144; depth++) {
    expect(depthOf(heard(depth, 3, 9), 9, 3)).toBe(depth)
    expect(depthOf([line(0, 34), ...heard(depth, 3, 9).slice(-1)], 9, 3)).toBe(depth)
    // A long line below the perch swallows the mark that lies on it.
    if (depth) expect(depthOf([...heard(depth, 3, 9).filter(({ y }) => y < 2), line(2, 30)], 9, 3)).toBe(depth)
  }
  expect(depthOf([], 9, 3)).toBeUndefined()
  expect(depthOf([line(0, 34), line(1, 12), line(2, 3)], 9, 3)).toBeUndefined()
  for (let row = 0; row < 144; row++) {
    const { indent, text } = mark(row)
    expect(indent + text.length).toBeLessThanOrEqual(GAUGE)
    expect(text).toMatch(/^⠀+$/) // nothing to be seen
  }
})
