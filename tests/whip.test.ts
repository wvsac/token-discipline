import { expect, test } from 'claude-code/testing'
import { CASTS, IMPACT, LANE, WHIP_END, whipRows } from '../hooks/whip.ts'

const widths = [5, 6, 9, 13, 19, 24, 37, 80]
const heights = [1, 3, 4] as const
const frames = Array.from({ length: WHIP_END }, (_, i) => i)

test('a single remaining cell is reserved for impact', () => {
  for (const cast of CASTS) for (const frame of frames) {
    expect(whipRows(frame, 0, 1, cast)).toEqual([''])
    expect(whipRows(frame, 1, 1, cast)).toEqual([frame === IMPACT ? '✷' : ''])
  }
})

// Thousands of whips take a while on a busy computer.
test('all casts share one contact frame, leave room for speech and stay inside their lane', { timeoutMs: 20000 }, () => {
  expect([IMPACT, WHIP_END]).toEqual([12, 24])
  const faults: unknown[] = []
  for (const cast of CASTS) {
    for (const height of heights) for (const width of widths) {
      const hits: number[][] = []
      for (const frame of frames) {
        const rows = whipRows(frame, width, height, cast)
        const isFine = rows.length === height && rows.join('').trim() && !(height > 1 && frame >= IMPACT && rows[0])
          && rows.every(row => row === row.trimEnd() && row.length <= (frame === IMPACT ? width : width - 1))
        if (!isFine) faults.push([cast, height, width, frame])
        rows.forEach((row, y) => {
          for (let x = 0; x < row.length; x++) if (row[x] === '✷') hits.push([frame, y, x])
        })
      }
      expect(hits).toEqual([[IMPACT, height === 1 ? 0 : 1, width - 1]])
      expect(whipRows(WHIP_END, width, height, cast)).toEqual(Array(height).fill(''))
    }
  }
  expect(faults).toEqual([])
})

test('the four casts draw distinct curves through both extension and recoil', () => {
  expect(CASTS).toHaveLength(4)
  for (const height of heights) {
    for (const phase of [frames.slice(0, IMPACT), frames.slice(IMPACT + 1)]) {
      const seen = new Set<string>()
      for (const cast of CASTS) {
        const strip = phase.map(frame => whipRows(frame, LANE, height, cast))
        const drawings = new Set(strip.map(rows => rows.join('\n')))
        const fresh = [...drawings].filter(drawing => !seen.has(drawing))
        expect(fresh.length).toBeGreaterThanOrEqual(Math.ceil(phase.length / 2))
        for (const drawing of fresh) seen.add(drawing)
        if (height > 1) expect(strip.some(rows => rows.filter(Boolean).length > 1)).toBe(true)
      }
    }
  }
})

test('every cast pulls back, swings through three rows, then retracts', () => {
  for (const cast of CASTS) {
    const strip = frames.map(frame => whipRows(frame, LANE, 3, cast))
    const reach = strip.map(rows => Math.max(...rows.map(row => row.length)))
    const back = reach.indexOf(Math.min(...reach.slice(0, IMPACT)))
    expect(reach[back]).toBeLessThan(reach[0]!)
    expect(strip.some(rows => rows.every(Boolean))).toBe(true)
    expect(reach.slice(back, IMPACT + 1)).toEqual(reach.slice(back, IMPACT + 1).sort((a, b) => a - b))
    expect(reach.slice(IMPACT)).toEqual(reach.slice(IMPACT).sort((a, b) => b - a))
    expect(reach.at(-1)).toBeLessThan(reach[0]!)
  }
})

test('between two frames the whip moves on, and only the crack holds for a whole one', () => {
  const thirds = Array.from({ length: WHIP_END * 3 }, (_, i) => i / 3)
  for (const cast of CASTS) for (const height of heights) {
    const fine = thirds.map(frame => whipRows(frame, LANE, height, cast)), coarse = fine.filter((_, i) => i % 3 === 0)
    expect(thirds.filter((_, i) => fine[i]!.join('').includes('✷'))).toEqual([IMPACT, IMPACT + 1 / 3, IMPACT + 2 / 3])
    const count = (strip: string[][]) => new Set(strip.map(rows => rows.join('\n'))).size
    expect(count(fine)).toBeGreaterThan(count(coarse) * 2)
    const leap = (strip: string[][]) => {
      const reach = strip.map(rows => Math.max(...rows.map(row => row.length)))
      return Math.max(...reach.slice(1).map((x, i) => Math.abs(x - reach[i]!)))
    }
    expect(leap(fine)).toBeLessThan(leap(coarse))
    if (height > 1) expect(fine.slice(IMPACT * 3).some(rows => rows[0])).toBe(false) // room for speech
  }
})
