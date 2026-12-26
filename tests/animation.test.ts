import { expect, test } from 'claude-code/testing'
import { CASTS, WHIP_END, whipRows } from '../hooks/whip.ts'
import { nextWorkPhase, workFrame } from '../hooks/work.ts'
import {
  ACTOR, FRAME_COUNT, FRAME_MS, IMPACT, LANE, QUIPS, REACTIONS, SLIDE_END, VOICES,
  holdFrames, scene, createScreamPicker, createStrikePicker, type Strike,
} from '../hooks/animation.ts'
import { actShot } from '../hooks/acts.ts'

const moods = ['idle', 'busy', 'permission', 'waiting', 'done', 'error'] as const
const ordered = createStrikePicker(() => 0)
const first = ordered()
const frames = Array.from({ length: FRAME_COUNT }, (_, i) => i)

test('a strike picks the pose, sound, punchline and cast independently', () => {
  const rolls = [0, 0.999, 0.1, 0.6]
  const next = createStrikePicker(() => rolls.shift()!)
  expect(next()).toEqual({
    frame: 0, reaction: 'jump', voice: 'boing', quip: 'FASTER?!', cast: 'corkscrew',
  })
  const choices = Array.from({ length: QUIPS.length }, createStrikePicker(() => 0))
  expect([...new Set(choices.map(s => s.reaction))]).toEqual(REACTIONS)
  expect([...new Set(choices.map(s => s.voice))]).toEqual([...VOICES])
  expect([...new Set(choices.map(s => s.cast))]).toEqual(CASTS)
  expect(new Set(choices.map(s => s.quip)).size).toBe(QUIPS.length)
  for (const strike of choices) {
    expect(scene('idle', 0, { ...strike, frame: IMPACT }).bubble.length).toBeLessThanOrEqual(18)
  }
})

test('a scream joins its second half on the reel with just as much breath as the clip has left', () => {
  const beats = (ms: number) => {
    const { sequel } = createScreamPicker(() => 0, [{ voice: 'test', ms }])()
    let count = 0
    for (let at: number | undefined = sequel; at !== undefined; at = actShot(at).next) if (actShot(at).label) count++
    return count
  }
  // The recoil of the whip covers the first 900 ms.
  expect([700, 900, 1400, 1560, 2400].map(beats)).toEqual([0, 0, 5, 7, 15])
  expect(beats(60000)).toBeLessThan(30)
})

test('no strike displays a number in any reaction or speech bubble', () => {
  const next = createStrikePicker(() => 0)
  for (const strike of Array.from({ length: QUIPS.length }, next)) {
    for (const frame of frames) {
      const shot = scene('idle', 0, { ...strike, frame })
      const text = [shot.bubble, shot.caption, shot.compact, ...shot.actor, ...shot.rope].join('')
      expect(/[×\d]/.test(text)).toBe(false)
    }
  }
})

test('every motion, voice, pose and quip gets a turn without back-to-back repeats', () => {
  for (const roll of [0, 0.48, 0.999]) {
    const strikes = Array.from({ length: 40 }, createStrikePicker(() => roll))
    for (const field of ['cast', 'voice', 'reaction', 'quip'] as const) {
      const values = strikes.map(s => s[field])
      const size = { cast: CASTS.length, voice: VOICES.length, reaction: REACTIONS.length, quip: QUIPS.length }[field]
      for (let i = 0; i < values.length; i += size) {
        expect(new Set(values.slice(i, i + size)).size).toBe(size)
        if (i) expect(values[i]).not.toBe(values[i - 1])
      }
    }
  }
})

test('the chosen motion persists through a resize', () => {
  for (const cast of CASTS) for (const height of [3, 1, 3] as const) {
    const strike = { ...first, cast, frame: 8 }
    expect(scene('busy', 0, strike, 18, height).rope).toEqual(whipRows(8, 18, height, cast))
  }
})

test('the whip extends, touches the actor exactly once, then retracts', () => {
  expect(FRAME_MS).toBeGreaterThanOrEqual(50)
  expect(FRAME_MS).toBeLessThanOrEqual(100)
  const shots = frames.map(frame => scene('busy', 1, { ...first, frame }))
  const reach = shots.map(s => Math.max(...s.rope.map(row => row.length)))
  expect(frames.filter(i => shots[i]!.rope.join('').includes('✷'))).toEqual([IMPACT])
  expect(reach[IMPACT]).toBe(LANE)
  expect(reach[FRAME_COUNT - 1]).toBe(0)
  for (const i of frames) {
    if (i !== IMPACT) expect(reach[i]).toBeLessThan(LANE)
    if (i < IMPACT || i >= WHIP_END) {
      expect(shots[i]!.bubble).toBe('')
    } else {
      expect(shots[i]!.rope[0]).toBe('')
      expect(shots[i]!.work).toBeUndefined()
      expect(shots[i]!.actor).not.toEqual(scene('busy', 1).actor)
      expect(shots[i]!.bubble).toContain(first.quip)
      expect(shots[i]!.compact).toBe('>O<')
    }
  }
})

test('the monitor, keys and paws fold away and return around the same paused code', () => {
  for (const width of [18, LANE]) {
    const shots = frames.map(frame => scene('busy', 4, { ...first, frame }, width))
    expect(shots[0]!.actor).toEqual(scene('busy', 4).actor)
    expect(shots[0]!.rope.join('')).toBe('')
    expect(shots.slice(0, 7).map(s => s.monitor)).toEqual([16, 16, 14, 10, 6, 2, 0])
    expect(shots.slice(WHIP_END).map(s => s.monitor)).toEqual([0, 2, 6, 10, 14, 16])
    expect(new Set(shots.slice(0, 6).map(s => s.actor[2])).size).toBe(5)
    for (const [frame, shot] of shots.entries()) {
      if (shot.work) expect(shot.work.code).toBe(workFrame(4).code)
      for (const row of shot.rope) expect(row.length + shot.monitor).toBeLessThanOrEqual(width)
      expect(holdFrames({ ...first, frame }, true)).toBe(1)
    }
  }
})

test('a part of a frame moves the whip and the monitor, the poses wait for the next whole one', () => {
  for (const mood of ['busy', 'idle'] as const) for (const frame of frames) for (const part of [1 / 3, 2 / 3]) {
    const whole = scene(mood, 4, { ...first, frame }), between = scene(mood, 4, { ...first, frame: frame + part })
    for (const key of ['actor', 'bubble', 'compact', 'fold'] as const) expect(between[key]).toEqual(whole[key])
    expect(between.work).toEqual(whole.work)
  }
  // On its way in, out or around a whip the monitor goes two cells at a time.
  const thirds = (last: number) => Array.from({ length: last * 3 + 1 }, (_, i) => i / 3)
  const from = { mood: 'busy', phase: 4 } as const
  for (const widths of [
    thirds(SLIDE_END).map(frame => scene('idle', 0, undefined, LANE, 3, { slide: { frame, from } }).monitor),
    thirds(SLIDE_END).map(frame => scene('busy', 4, undefined, LANE, 3, { slide: { frame } }).monitor).reverse(),
    thirds(6).map(frame => scene('busy', 4, { ...first, frame }).monitor),
  ]) {
    expect([widths[0], widths.at(-1)]).toEqual([16, 0])
    for (const [i, width] of widths.entries()) if (i) expect([width, widths[i - 1]! - width >= 0 && widths[i - 1]! - width <= 2]).toEqual([width, true])
  }
})

test('a turn ending in the wind-up preserves the outgoing frame and leaves the desk closed', () => {
  const from = { mood: 'busy', phase: 4 } as const
  for (const frame of frames) {
    const shot = scene('done', 0, { ...first, frame, from })
    if (frame < 6) expect(shot.work).toEqual(workFrame(4))
    else expect(shot.work).toBeUndefined()
  }
})

test('all moods and poses keep the same actor footprint and stay in the whip lane', () => {
  function check(shot: ReturnType<typeof scene>) {
    expect(shot.actor.map(row => [...row].length)).toEqual([ACTOR, ACTOR, ACTOR])
    expect(shot.compact).toHaveLength(3)
    expect(shot.rope).toHaveLength(3)
    for (const row of shot.rope) expect(row.length).toBeLessThanOrEqual(LANE)
  }
  for (const mood of moods) for (const phase of [0, 1]) check(scene(mood, phase))
  for (const reaction of REACTIONS) {
    for (const frame of frames) check(scene('idle', 0, { ...first, frame, reaction }))
  }
})

test('each reaction flinches immediately, has a distinct pose, then recovers in its own way', () => {
  const pose = (reaction: Strike['reaction'], age: number) =>
    scene('idle', 0, { ...first, reaction, frame: IMPACT + age }).actor.join('\n')
  const poses = (age: number) => REACTIONS.map(reaction => pose(reaction, age))
  expect(new Set(poses(0)).size).toBe(1)
  expect(poses(0)[0]).toContain('>█O█<')
  expect(new Set(poses(3)).size).toBe(REACTIONS.length)
  expect(pose('jump', 3).split('\n')[0]).toContain('>█O█<')
  expect(pose('shake', 3)).not.toBe(pose('shake', 4))
  expect(pose('faint', 3)).toContain('z')
  expect(pose('pancake', 3)).not.toBe(pose('pancake', 4))
  const recovered = poses(FRAME_COUNT - IMPACT - 1)
  expect(new Set(recovered).size).toBe(REACTIONS.length)
  // Back on both feet, whatever just happened.
  const feet = scene('idle', 0).actor[2]!
  expect(recovered.map(pose => pose.split('\n')[2])).toEqual(REACTIONS.map(() => feet))
})

test('work types in bursts with both paws, corrects a typo and pauses to blink', () => {
  const keys = new Set<number>()
  const code: string[] = []
  let phase = 0, blinks = 0
  do {
    const frame = workFrame(phase)
    const shot = scene('busy', phase)
    expect(shot.work).toEqual(frame)
    expect(frame.delay).toBeGreaterThanOrEqual(100)
    expect(frame.code.length).toBeLessThanOrEqual(10)
    expect(shot.actor.map(row => [...row].length)).toEqual([ACTOR, ACTOR, ACTOR])
    if (frame.key !== null) {
      expect(frame.key).toBeGreaterThanOrEqual(0)
      expect(frame.key).toBeLessThanOrEqual(6)
      keys.add(frame.key)
      code.push(frame.code)
      expect(shot.actor[1]).toBe(frame.secondKey !== undefined ? '▗▟█████▙▖' :
        frame.key < 3 ? '▗▟█████▛▘' : '▝▜█████▙▖')
    }
    if (frame.blink) {
      expect(frame.key).toBe(null)
      expect(shot.actor[0]).toBe(scene('idle', 1).actor[0])
      blinks++
    }
    phase = nextWorkPhase(phase)
    expect(phase).toBeLessThan(1000)
  } while (phase)
  expect(keys.size).toBeGreaterThan(3)
  expect(blinks).toBeGreaterThan(0)
  expect(code.join(' ')).toContain('fix(bag fix(ba fix(b fix(bu fix(bug fix(bug)')
})

test('idle blinks and waiting states are legible', () => {
  expect(scene('idle', 0).actor).not.toEqual(scene('idle', 1).actor)
  expect(scene('permission', 0).caption).toContain('permission')
  expect(scene('waiting', 0).caption).toContain('your move')
  expect(scene('done', 0).bubble).not.toBe(scene('error', 0).bubble)
  expect(new Set(moods.map(mood => scene(mood, 0).compact)).size).toBe(moods.length)
})

test('holding a pose skips only identical frames and preserves total duration', () => {
  for (const reaction of REACTIONS) {
    let frame = 0
    let updates = 0
    while (frame < FRAME_COUNT) {
      const current = { ...first, reaction, frame }
      const span = holdFrames(current)
      expect(span).toBeGreaterThan(0)
      for (let offset = 1; offset < span; offset++) {
        expect(scene('idle', 0, { ...current, frame: frame + offset })).toEqual(scene('idle', 0, current))
      }
      frame += span
      updates++
    }
    expect(frame).toBe(FRAME_COUNT)
    expect(updates).toBeLessThan(FRAME_COUNT)
  }
})
