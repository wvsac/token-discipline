import { expect, test } from 'claude-code/testing'
import { actor, idleFrame, nextIdlePhase } from '../hooks/actor.ts'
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
  for (const [roll, sign] of [[0, '<██<'], [0.5, '▌▗'], [0.999, 'z Z']] as const) {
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
      expect(story.length).toBeLessThan(12)
      phase = nextIdlePhase(phase)
    }
    expect(story.join('\n')).toContain(sign)
    expect(actor('idle', phase)).toEqual(actor('idle', 0))
  }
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
