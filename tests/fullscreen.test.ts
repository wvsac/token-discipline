import { expect, mock, test, type Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import { FRAME_COUNT, FRAME_MS, IMPACT } from '../hooks/animation.ts'
import { ENTRANCE, SUNDAY } from './entrance.ts'

const terminal = {
  plugin: 'token-discipline', surface: 'terminal',
  viewport: { isFullscreen: true, columns: 95, rows: 28 },
} as const
const props = { maxColumns: 31, floatRows: 22, floatColumns: 95, isWorking: false, view: {} }
const impact = FRAME_MS * IMPACT

async function setup($: Engine, on: On) {
  const clock = mock.clock(on, { now: SUNDAY })
  mock.store(on)
  const hits: number[] = []
  on('command.register', ($, e) => ({ value: { command: e.name } }))
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.info', () => ({ value: { platform: 'macos', transcriptPath: '' } }))
  const now = () => clock.now() - SUNDAY - ENTRANCE
  on('audio.play', () => { hits.push(now()); return { value: undefined } })
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  const ui = await $.ui.mount({ ...terminal, component: 'BesidePrompt', requestId: 'side', props })
  const find = (text: RegExp) => ui.find({ in: 'pet', type: 'Text', text })
  await clock.advance(ENTRANCE)
  return { clock, now, ui, hits, find }
}

test('fullscreen leaves the collapsible band empty and takes no prompt columns', async ($, on) => {
  const { ui, find } = await setup($, on)
  const band = await $.ui.mount({ ...terminal, component: 'AbovePrompt', requestId: 'band', props: {
    bodyColumns: 90, maxRows: 8, isWorking: false, hasSurvey: false, isCollapsed: false,
    scroll: { offset: 0, bodyRows: 8 }, view: {},
  } })
  expect(await band.find({ type: 'Box' })).toBeUndefined()
  const boxes = await ui.findAll({ type: 'Box' })
  expect(boxes.some(b => b.props.width === 0 && b.props.height === 0)).toBe(true)
  expect(boxes.some(b => b.props.position === 'absolute' && b.props.anchor === 'above' && b.props.right === 1)).toBe(true)
  expect(await ui.find({ key: 'pet' })).toMatchObject({ props: { width: 34, height: 3 } })
  expect(await ui.find({ in: 'pet', type: 'Button' })).toBeUndefined()
  expect(await find(/\[-\]/)).toBeUndefined()
  expect(await find(/▝▜█████▛▘/)).toBeDefined()
})

test('a left press on the floating mascot and /whip each trigger one synchronized strike', async ($, on) => {
  const { ui, find, clock, now, hits } = await setup($, on)
  await ui.pointer({ type: 'move', x: 10, y: 1 })
  expect(await find(/▐▜██▛█▌/)).toBeDefined()
  await ui.pointer({ type: 'move', x: 22, y: 1 })
  expect(await find(/▐▜██▛█▌/)).toBeDefined()
  expect(await find(/O o O/)).toBeUndefined() // nobody has raised a whip yet
  await ui.pointer({ type: 'down', button: 'left', x: 24, y: 1 })
  await ui.pointer({ type: 'up', button: 'left', x: 24, y: 1 })
  await clock.advance(impact)
  expect(hits).toHaveLength(0)
  await ui.pointer({ type: 'down', button: 'left', x: 25, y: 0 })
  await ui.pointer({ type: 'up', button: 'left', x: 25, y: 0 })
  await clock.advance(impact)
  expect(await find(/✷/)).toBeDefined()
  await clock.advance(FRAME_COUNT * FRAME_MS - impact)
  await ui.redraw({ ...props, isWorking: true })
  await clock.advance(300) // the desk slides in first
  expect(await find(/⠿/)).toBeDefined()
  const second = now()
  await $.command.run({ command: 'whip', args: '', origin: { kind: 'composer' },
    presentation: { isFullscreen: true, columns: 95 } })
  await clock.advance(impact)
  expect(await find(/✷/)).toBeDefined()
  expect(hits).toEqual([impact * 2, second + impact])
})

test('a float yields to conversation text and recovers after clearing or resizing', async ($, on) => {
  const { ui, find, hits, clock } = await setup($, on)
  await ui.resize({ columns: 34, rows: 3 })
  await ui.setBeneath([{ x: 0, y: 0, columns: 34, rows: 3, kind: 'conversation' }])
  expect(await ui.find({ in: 'pet', type: 'Text' })).toBeUndefined()
  await ui.pointer({ type: 'down', button: 'left', x: 33, y: 1 })
  await ui.pointer({ type: 'up', button: 'left', x: 33, y: 1 })
  await clock.advance(impact)
  expect(hits).toHaveLength(0)
  await ui.setBeneath([])
  expect(await find(/▄█▄/)).toBeDefined() // it peeps out first
  await ui.advance(700)
  expect(await find(/▝▜█████▛▘/)).toBeDefined()
  await ui.redraw({ ...props, floatColumns: 22 })
  expect(await find(/▄█▄/)).toBeDefined()
  await ui.redraw(props)
  await ui.advance(700)
  expect(await find(/▝▜█████▛▘/)).toBeDefined()
})

test('the client draws intermediate poses without triggering a second impact', async ($, on) => {
  const { ui, clock, hits, find } = await setup($, on)
  await ui.redraw({ ...props, isWorking: true })
  await ui.pointer({ type: 'down', button: 'left', x: 29, y: 1 })
  await ui.pointer({ type: 'up', button: 'left', x: 29, y: 1 })
  const start = await ui.drawn({ in: 'pet' })
  await ui.advance(FRAME_MS)
  expect(await ui.drawn({ in: 'pet' })).not.toEqual(start)
  await clock.advance(impact)
  expect(await find(/✷/)).toBeDefined()
  await ui.advance(FRAME_MS)
  expect(await find(/✷/)).toBeUndefined()
  await clock.advance(FRAME_COUNT * FRAME_MS - impact)
  await ui.advance(2000)
  expect(await find(/working/)).toBeDefined()
  expect(hits).toEqual([impact])
})

test('the float fills in what lies between two of the host’s drawings, but leaves the crack to the host', async ($, on) => {
  const { ui, clock, hits, find } = await setup($, on)
  await ui.pointer({ type: 'down', button: 'left', x: 29, y: 1 })
  await ui.pointer({ type: 'up', button: 'left', x: 29, y: 1 })
  await clock.advance(impact - 100) // the last drawing before the crack
  const seen = new Set<string>()
  for (let i = 0; i < 5; i++) {
    await ui.advance(16)
    seen.add(JSON.stringify(await ui.drawn({ in: 'pet' })))
  }
  expect(seen.size).toBe(5)
  for (let i = 0; i < 40; i++) { // a host that takes its time
    await ui.advance(16)
    expect(await find(/✷|OUCH|▐>   O   <▌/)).toBeUndefined()
  }
  expect(hits).toHaveLength(0)
  await clock.advance(100)
  expect(await find(/✷/)).toBeDefined()
  expect(hits).toHaveLength(1)
  await clock.advance(FRAME_COUNT * FRAME_MS)
  await ui.setMotionReduced(true)
  await ui.pointer({ type: 'down', button: 'left', x: 29, y: 1 })
  await ui.pointer({ type: 'up', button: 'left', x: 29, y: 1 })
  await clock.advance(200)
  const still = await ui.drawn({ in: 'pet' })
  await ui.advance(80)
  expect(await ui.drawn({ in: 'pet' })).toEqual(still) // nothing extra for those who ask for less
})
