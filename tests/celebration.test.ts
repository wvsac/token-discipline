import { expect, mock, test, type Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import { celebrationFrame, celebrationStarts } from '../hooks/actor.ts'
import { ACTOR, createCelebrationPicker, scene } from '../hooks/animation.ts'
import { ENTRANCE, SUNDAY } from './entrance.ts'

test('all four gestures and twenty lines shuffle without repeats and settle on a held pose', () => {
  const pick = createCelebrationPicker(() => 0.6)
  let last = -1
  for (let cycle = 0; cycle < 2; cycle++) {
    const lines = new Set<string>()
    for (let round = 0; round < 5; round++) {
      const gestures = new Set<number>()
      for (let i = 0; i < 4; i++) {
        let phase = pick()
        const gesture = celebrationStarts.findIndex(starts => starts.includes(phase))
        expect(gesture).not.toBe(last)
        gestures.add(gesture)
        last = gesture
        const line = celebrationFrame(phase).line
        lines.add(line)
        const poses = new Set<string>()
        let duration = 0
        for (;;) {
          const frame = celebrationFrame(phase)
          const shot = scene('done', phase++)
          expect(shot.actor.map(row => [...row].length)).toEqual([ACTOR, ACTOR, ACTOR])
          expect(shot.compact).toHaveLength(3)
          expect(shot.bubble).toBe('(' + line + ')›')
          poses.add(shot.actor.join(''))
          if (!frame.delay) break
          duration += frame.delay
          expect(duration).toBeLessThan(2300)
        }
        expect(poses.size).toBeGreaterThan(2)
      }
      expect(gestures.size).toBe(4)
    }
    expect(lines.size).toBe(20)
  }
})

async function setup($: Engine, on: On) {
  const clock = mock.clock(on, { now: SUNDAY })
  mock.store(on)
  on('command.register', ($, e) => ({ value: { command: e.name } }))
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.info', () => ({ value: { platform: 'macos', transcriptPath: '' } }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  const props = { bodyColumns: 75, maxRows: 8, isCollapsed: false, isWorking: false,
    hasSurvey: false, scroll: { offset: 0, bodyRows: 8 }, view: {} }
  const ui = await $.ui.mount({
    component: 'AbovePrompt', plugin: 'token-discipline', surface: 'terminal', requestId: 'band',
    viewport: { columns: 80, rows: 24 }, props,
  })
  await clock.advance(ENTRANCE)
  const bubble = async () => (await ui.find({ type: 'Text', text: /\(.+\)›/ }))?.text.trim()
  let turn = 0
  const finish = (reason: 'answer' | 'error' | 'aborted', agentId?: string) => $.turn.complete({
    turnId: String(++turn), reason, agentId, answer: 'unchanged', durationMs: 42, isAborted: reason === 'aborted',
  })
  return { clock, ui, props, bubble, finish }
}

test('success lines change per turn and stay put through animation and resize until 2300 ms', async ($, on) => {
  const { clock, ui, props, bubble, finish } = await setup($, on)
  const lines: string[] = []
  for (let i = 0; i < 20; i++) {
    expect((await finish('answer')).text).toBe('unchanged')
    const line = await bubble()
    expect(line).toMatch(/^\(.{1,15}\)›$/)
    expect(line).not.toBe(lines.at(-1))
    lines.push(line!)
    if (i > 1) continue
    await clock.advance(350)
    await ui.redraw({ ...props, bodyColumns: 28 })
    expect(await bubble()).toBe(line)
    await ui.redraw(props)
    await clock.advance(1949)
    expect(await bubble()).toBe(line)
    await clock.advance(1)
    expect(await bubble()).toBeUndefined()
  }
  expect(lines).toContain('(TA-DA!)›')
})

test('subagent, aborted and failed turns never celebrate', async ($, on) => {
  const { clock, bubble, finish } = await setup($, on)
  await finish('answer', 'helper')
  expect(await bubble()).toBeUndefined()
  await finish('aborted')
  expect(await bubble()).toBeUndefined()
  await finish('error')
  expect(await bubble()).toBe('(WELL, THAT HURT)›')
  await clock.advance(2300)
  expect(await bubble()).toBeUndefined()
})
