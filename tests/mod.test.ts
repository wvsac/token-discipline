import { test, expect, mock, type Engine } from 'claude-code/testing'
import type { On, SessionInfo } from 'claude-code'
import { FRAME_MS, FRAME_COUNT, IMPACT } from '../hooks/animation.ts'

const impactTime = FRAME_MS * IMPACT
const cycle = FRAME_MS * FRAME_COUNT
const band = {
  component: 'AbovePrompt', plugin: 'token-discipline', surface: 'terminal', requestId: 'band',
  viewport: { columns: 80, rows: 24 },
  props: { bodyColumns: 75, maxRows: 8, isCollapsed: false, isWorking: false,
    hasSurvey: false, scroll: { offset: 0, bodyRows: 8 }, view: {} },
} as const

function host(on: On, info: Partial<SessionInfo> = {}) {
  const clock = mock.clock(on)
  const notices: string[] = []
  on('command.register', ($, e) => {
    expect(e).toMatchObject({ name: 'whip', immediate: true, isTerminalOnly: true })
    return { value: { command: e.name } }
  })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.info', () => ({ value: { platform: 'macos', transcriptPath: '', ...info } }))
  on('ui.toast', ($, e) => { notices.push(e.text ?? ''); return { value: undefined } })
  return { clock, notices }
}

async function start($: Engine) {
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
}

function command($: Engine, args = '') {
  return $.command.run({ command: 'whip', args, origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 80 } })
}

test('macOS dispatches one bundled clip on the flinch frame, even on repeated presses', async ($, on) => {
  const { clock } = host(on)
  mock.store(on, { preferences: { volume: 42, key: 'p' } })
  const hits: number[] = []
  on('audio.play', ($, e) => {
    hits.push(clock.now())
    expect(e.clip.asset).toMatch(/^assets\/(boing|holler|hiccup|squeal|yelp)\.wav$/)
    expect(e.gain).toBe(0.42)
    return { value: undefined }
  })
  await start($)
  const ui = await $.ui.mount(band)
  expect(await ui.find({ key: 'strike' })).toMatchObject({ props: { hotkey: 'p' } })
  await ui.press({ key: 'strike' })
  await clock.advance(impactTime - 1)
  await ui.press({ key: 'strike' })
  expect(hits).toHaveLength(0)
  expect(await ui.find({ type: 'Text', text: /✷/ })).toBeUndefined()
  await clock.advance(1)
  expect(hits).toEqual([impactTime])
  expect(await ui.find({ type: 'Text', text: /✷/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /> O </ })).toBeDefined()
  await clock.advance(cycle)
  expect(await ui.find({ type: 'Text', text: /▝▜█████▛▘/ })).toBeDefined()
  expect(hits).toHaveLength(1)
})

test('startup removes a legacy tally, then strikes never save or display one', async ($, on) => {
  const { clock, notices } = host(on)
  const reads: string[] = []
  const writes: string[] = []
  on('store.keys', () => ({ value: ['count', 'preferences'] }))
  on('store.get', ($, e) => {
    reads.push(e.key)
    return { value: e.key === 'count' ? 8742 : { volume: 42, key: 'p' } }
  })
  on('store.set', ($, e) => { writes.push('set ' + e.key); return { value: undefined } })
  on('store.delete', ($, e) => { writes.push('delete ' + e.key); return { value: undefined } })
  on('audio.play', () => ({ value: undefined }))
  await start($)
  expect(writes.splice(0)).toEqual(['delete count'])
  const tally = /[×\d]|\b(count|hits|whips)\b/i
  for (const maxRows of [8, 1]) {
    const ui = await $.ui.mount({ ...band, props: { ...band.props, maxRows } })
    expect(await ui.find({ type: 'Text', text: tally })).toBeUndefined()
    await ui.press({ key: 'strike' })
    await clock.advance(impactTime)
    expect(await ui.find({ type: 'Text', text: /✷/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: tally })).toBeUndefined()
    await clock.advance(cycle - impactTime)
    expect(await ui.find({ type: 'Text', text: tally })).toBeUndefined()
    await command($, 'status')
    expect(notices.at(-1)).toBe('Mascot on · volume 42% · panel key p')
    await ui.unmount()
  }
  expect(reads).toEqual(['preferences'])
  expect(writes).toEqual([])
})

test('Ubuntu uses PipeWire, falls back to PulseAudio, never takes the terminal', async ($, on) => {
  const { clock, notices } = host(on, { platform: 'linux' })
  mock.store(on, { preferences: { volume: 50 } })
  const calls: string[][] = []
  on('process.run', ($, e) => {
    calls.push([...e.argv])
    expect(e.init).toEqual({ timeoutMs: 1800, env: { LC_ALL: 'C' } })
    if (calls.length === 2) return { deny: 'missing' }
    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  await start($)
  const ui = await $.ui.mount(band)
  for (let i = 0; i < 2; i++) {
    await ui.press({ key: 'strike' })
    await clock.advance(cycle)
  }
  expect(calls).toHaveLength(3)
  expect(calls[0]!.slice(0, 2)).toEqual(['/usr/bin/pw-play', '--volume=0.5'])
  expect(calls[0]![2]).toMatch(/^\/.*assets\/[a-z]+\.wav$/)
  expect(calls[1]![0]).toBe('/usr/bin/pw-play')
  expect(calls[2]).toEqual(['/usr/bin/paplay', '--volume=52016', '--latency-msec=40', calls[1]![2]])
  expect(notices).toEqual([])
})

test('missing Linux audio reports once and both strikes still animate', async ($, on) => {
  const { clock, notices } = host(on, { platform: 'linux' })
  mock.store(on)
  on('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: 'no output', isStdoutTruncated: false, isStderrTruncated: false } }))
  await start($)
  const ui = await $.ui.mount(band)
  for (let i = 0; i < 2; i++) {
    await command($)
    await clock.advance(impactTime)
    expect(await ui.find({ type: 'Text', text: /✷/ })).toBeDefined()
    await clock.advance(cycle - impactTime)
  }
  expect(notices).toHaveLength(1)
  expect(notices[0]).toContain('silent')
  expect(await ui.find({ type: 'Text', text: /▝▜█████▛▘/ })).toBeDefined()
})

test('settings persist locally, invalid input is inert, commands add no model text', async ($, on) => {
  const { clock, notices } = host(on)
  mock.store(on)
  const history = mock.session(on)
  let sounds = 0
  on('audio.play', () => { sounds++; return { value: undefined } })
  await start($)
  const ui = await $.ui.mount(band)
  for (const args of ['key r', 'volume 59', 'mute', 'volume 101', 'key 3', 'status']) {
    const reply = await command($, args)
    expect(reply.text).toBeUndefined()
    expect(reply.context).toBeUndefined()
  }
  expect(notices.at(-1)).toBe('Mascot on · muted 59% · panel key r')
  expect(await ui.find({ key: 'strike' })).toMatchObject({ props: { hotkey: 'r' } })
  await command($)
  await clock.advance(impactTime)
  expect(await ui.find({ type: 'Text', text: /✷/ })).toBeDefined()
  await clock.advance(cycle - impactTime)
  await command($, 'unmute')
  await command($, 'volume 0')
  await command($)
  await clock.advance(impactTime)
  expect(await ui.find({ type: 'Text', text: /✷/ })).toBeDefined()
  await clock.advance(cycle - impactTime)
  expect(sounds).toBe(0)
  expect(history.appended()).toEqual([])
})

test('disabling during wind-up stops the timer and saves the disabled state', async ($, on) => {
  const { clock } = host(on)
  const saved = new Map<string, unknown>()
  on('store.keys', () => ({ value: [...saved.keys()] }))
  const deletions: string[] = []
  on('store.delete', ($, e) => { deletions.push(e.key); return { value: undefined } })
  on('store.get', ($, e) => ({ value: saved.get(e.key), version: saved.has(e.key) ? 1 : 0 }))
  on('store.set', ($, e) => {
    saved.set(e.key, e.value)
    return { value: { isSet: true, version: 1 } }
  })
  let sounds = 0
  on('audio.play', () => { sounds++; return { value: undefined } })
  await start($)
  const ui = await $.ui.mount(band)
  await command($)
  await clock.advance(100)
  await command($, 'off')
  await clock.advance(cycle * 2)
  expect(sounds).toBe(0)
  expect(deletions).toEqual([])
  expect(saved.get('preferences')).toMatchObject({ enabled: false })
  expect([...saved.keys()]).toEqual(['preferences'])
  expect(await ui.find({ key: 'strike' })).toBeUndefined()
  await command($, 'on')
  expect(await ui.find({ key: 'strike' })).toBeDefined()
})

test('a concurrent key change preserves the other session’s mute setting', async ($, on) => {
  host(on)
  let saved: unknown
  let version = 0
  on('store.keys', () => ({ value: [] }))
  on('store.get', () => ({ value: saved, version }))
  on('store.set', ($, e) => {
    expect(e.key).toBe('preferences')
    expect(e.ifVersion).toBe(version)
    if (version === 0) {
      saved = { muted: true }
      return { value: { isSet: false, version: ++version } }
    }
    saved = e.value
    return { value: { isSet: true, version: ++version } }
  })
  await start($)
  const ui = await $.ui.mount(band)
  await command($, 'key z')
  expect(version).toBe(2)
  expect(saved).toMatchObject({ muted: true, key: 'z' })
  expect(await ui.find({ key: 'strike' })).toMatchObject({ props: { hotkey: 'z' } })
})

test('a terminal that attaches to a remote workspace after startup stays silent', async ($, on) => {
  const info = { isWorkspaceRemote: false }
  const { clock } = host(on, info)
  mock.store(on)
  let sounds = 0
  on('audio.play', () => { sounds++; return { value: undefined } })
  await start($)
  const ui = await $.ui.mount(band)
  info.isWorkspaceRemote = true
  await ui.press({ key: 'strike' })
  await clock.advance(impactTime)
  expect(await ui.find({ type: 'Text', text: /✷/ })).toBeDefined()
  await clock.advance(cycle - impactTime)
  expect(sounds).toBe(0)
  expect(await ui.find({ type: 'Text', text: /▝▜█████▛▘/ })).toBeDefined()
})

test('typing pauses for a mascot press, resumes the same line and stops at idle', async ($, on) => {
  const { clock } = host(on)
  mock.store(on)
  const history = mock.session(on)
  const hits: number[] = []
  on('audio.play', () => { hits.push(clock.now()); return { value: undefined } })
  await start($)
  const ui = await $.ui.mount(band)
  await ui.redraw({ ...band.props, isWorking: true })
  expect(await ui.find({ type: 'Text', text: /working/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /⠿/ })).toBeDefined()
  await clock.advance(300)
  expect(await ui.find({ type: 'Text', text: 'f' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '▀' })).toBeDefined()
  expect(hits).toHaveLength(0)
  await ui.press({ key: 'strike' })
  expect(await ui.find({ type: 'Text', text: /⠿/ })).toBeUndefined()
  await clock.advance(cycle)
  expect(await ui.find({ type: 'Text', text: 'f' })).toBeDefined()
  await clock.advance(150)
  expect(await ui.find({ type: 'Text', text: 'fi' })).toBeDefined()
  await clock.advance(30000)
  expect(hits).toEqual([300 + impactTime])
  expect(history.appended()).toEqual([])
  await ui.redraw(band.props)
  expect(await ui.find({ type: 'Text', text: /🬀🬀 🬁🬁/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /⠿/ })).toBeUndefined()
  await clock.advance(3600)
  expect(await ui.find({ type: 'Text', text: /▐█████▌/ })).toBeDefined()
})

test('the mascot remains clickable while its leading hover and focus bar is clipped', async ($, on) => {
  const { clock } = host(on)
  mock.store(on, { preferences: { muted: true } })
  await start($)
  const ui = await $.ui.mount(band)
  for (const bodyColumns of [75, 28, 27, 16, 5]) {
    await ui.redraw({ ...band.props, bodyColumns })
    const size = bodyColumns >= 28 ? 9 : bodyColumns >= 6 ? 5 : 3
    const clip = (await ui.findAll({ type: 'Box' })).find(box => box.props.overflow === 'hidden')
    expect(clip?.props).toMatchObject({ width: size, justifyContent: 'flex-end' })
    expect(clip?.children[0]).toMatchObject({ props: { width: size + 1, flexShrink: 0 } })
    const buttons = await ui.findAll({ type: 'Button' })
    expect(buttons).toHaveLength(1)
    const button = buttons[0]!
    expect(button.key).toBe('strike')
    expect(button.props.plain).toBeUndefined()
    expect(button.children).toHaveLength(1)
    const content = JSON.stringify(button.children)
    expect(content).toContain(bodyColumns >= 28 ? '▝▜█████▛▘' : '▄█▄')
    expect(content).not.toContain('on break')
    expect(await ui.find({ type: 'Text', text: /Whip/ })).toBeUndefined()
    await ui.press({ key: 'strike' })
    await clock.advance(impactTime)
    expect(await ui.find({ type: 'Text', text: /✷/ })).toBeDefined()
    await clock.advance(cycle - impactTime)
  }
})

test('busy, permission, completion and errors pass through without model calls', async ($, on) => {
  const { clock } = host(on)
  mock.store(on)
  on('session.state', ($, e) => ({ status: e.status }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  await start($)
  const ui = await $.ui.mount(band)
  await $.session.state({ status: 'busy' })
  expect(await ui.find({ type: 'Text', text: /working/ })).toBeDefined()
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  expect(await ui.find({ type: 'Text', text: /permission\?/ })).toBeDefined()
  await $.session.state({ status: 'idle' })
  for (const reason of ['answer', 'error'] as const) {
    const result = await $.turn.complete({ turnId: 't', reason, answer: 'unaltered', durationMs: 4, isAborted: false })
    expect(result.text).toBe('unaltered')
    expect(await ui.find({ type: 'Text', text: reason === 'answer' ? /TA-DA!/ : /HURT/ })).toBeDefined()
    await clock.advance(2300)
    expect(await ui.find({ type: 'Text', text: /▝▜█████▛▘/ })).toBeDefined()
  }
})

test('narrow layouts shrink the actor, yield to surveys and refuse hidden strikes', async ($, on) => {
  const { clock } = host(on)
  mock.store(on)
  let sounds = 0
  on('audio.play', () => { sounds++; return { value: undefined } })
  await start($)
  const small = await $.ui.mount({ ...band, props: { ...band.props, maxRows: 1, bodyColumns: 20 } })
  expect(await small.find({ type: 'Text', text: /█▄█▄█/ })).toBeDefined()
  await small.unmount()
  const survey = await $.ui.mount({ ...band, props: { ...band.props, hasSurvey: true } })
  expect(await survey.find({ key: 'strike' })).toBeUndefined()
  await survey.unmount()
  await $.ui.mount({ ...band, props: { ...band.props, isCollapsed: true } })
  await command($)
  await clock.advance(cycle)
  expect(sounds).toBe(0)
})

test('a late PipeWire failure cannot trigger a second player after recovery', async ($, on) => {
  const { clock } = host(on, { platform: 'linux' })
  mock.store(on)
  const players: string[] = []
  on('process.run', async ($, e) => {
    players.push(e.argv[0]!)
    await clock.sleep(1800)
    return { deny: 'timed out' }
  })
  await start($)
  const ui = await $.ui.mount(band)
  await ui.press({ key: 'strike' })
  await clock.advance(cycle)
  expect(await ui.find({ type: 'Text', text: /▝▜█████▛▘/ })).toBeDefined()
  await clock.advance(2000)
  expect(players).toEqual(['/usr/bin/pw-play'])
})

test('the supplied three-line logo retains its spacing and transparent cutouts', async ($, on) => {
  host(on)
  mock.store(on)
  await start($)
  for (const bodyColumns of [75, 36]) {
    const ui = await $.ui.mount({ ...band, props: { ...band.props, bodyColumns } })
    for (const text of [' ▐▛███▜▌ ', '▝▜█████▛▘', '  🬀🬀 🬁🬁  ']) {
      const row = await ui.find({ type: 'Text', text })
      expect(row).toMatchObject({ props: { color: '#c8614e' } })
      expect(row?.props.backgroundColor).toBeUndefined()
    }
    await ui.unmount()
  }
})

test('resizing during work keeps the same impact, then resumes working', async ($, on) => {
  const { clock } = host(on)
  mock.store(on)
  const history = mock.session(on)
  const hits: number[] = []
  on('audio.play', () => { hits.push(clock.now()); return { value: undefined } })
  await start($)
  const working = { ...band.props, isWorking: true }
  const wide = await $.ui.mount({ ...band, props: working })
  await wide.press({ key: 'strike' })
  await clock.advance(impactTime - FRAME_MS)
  await wide.unmount()
  const short = await $.ui.mount({ ...band, props: { ...working, maxRows: 3, bodyColumns: 39 } })
  await clock.advance(FRAME_MS)
  expect(await short.find({ type: 'Text', text: /✷/ })).toBeDefined()
  await short.unmount()
  const tiny = await $.ui.mount({ ...band, props: { ...working, maxRows: 1, bodyColumns: 27 } })
  expect(await tiny.find({ type: 'Text', text: /✷/ })).toBeDefined()
  await clock.advance(cycle)
  expect(await tiny.find({ type: 'Text', text: /› .*▏/ })).toBeDefined()
  expect(hits).toEqual([impactTime])
  expect(history.appended()).toEqual([])
})
