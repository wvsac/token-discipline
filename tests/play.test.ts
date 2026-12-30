import { expect, mock, test, type Engine, type EngineCall } from 'claude-code/testing'
import type { On, SessionMessage } from 'claude-code'
import { FRAME_COUNT, FRAME_MS } from '../hooks/animation.ts'
import { GAUGE, mark } from '../hooks/gauge.ts'
import { ENTRANCE, SUNDAY } from './entrance.ts'

const cycle = FRAME_COUNT * FRAME_MS
const message: SessionMessage = { role: 'user', text: 'hi', toolUses: [] }
const props = { maxColumns: 31, floatRows: 22, floatColumns: 95, isWorking: false, view: {} }

async function setup($: Engine, on: On, { opening = ENTRANCE, isWorking = false, now = SUNDAY, saved = {} } = {}) {
  const clock = mock.clock(on, { now })
  mock.store(on, saved)
  const hits: number[] = [], clips: string[] = []
  on('command.register', ($, e) => ({ value: { command: e.name } }))
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('session.info', () => ({ value: { platform: 'macos', transcriptPath: '' } }))
  on('session.state', ($, e) => ({ status: e.status }))
  on('session.measure', ($, e) => ({ changed: e.changed }))
  on('session.end', ($, e) => ({ sessionId: e.sessionId }))
  on('turn.start', ($, e) => ({ turnId: e.turnId }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  on('prompt.edit', ($, e) => ({ text: e.text + e.inputText, cursor: e.start + e.inputText.length }))
  on('prompt.change', ($, e) => ({ text: e.text }))
  on('audio.play', ($, e) => {
    hits.push(clock.now())
    clips.push(('asset' in e.clip && e.clip.asset) || '')
    return { value: undefined }
  })
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  const ui = await $.ui.mount({
    plugin: 'token-discipline', surface: 'terminal', component: 'BesidePrompt', requestId: 'side',
    viewport: { isFullscreen: true, columns: 95, rows: 28 }, props: { ...props, isWorking },
  })
  await clock.advance(opening)
  const see = (text: RegExp) => ui.find({ in: 'pet', type: 'Text', text })
  // The host and the float keep separate clocks. Move them together.
  async function wait(ms: number) {
    for (let t = 0; t < ms; t += FRAME_MS) {
      await clock.advance(FRAME_MS)
      await ui.advance(FRAME_MS)
    }
  }
  // At rest it looks straight ahead, alone on stage and without a word.
  async function rests() {
    const drawing = (await ui.findAll({ in: 'pet', type: 'Text' })).map(found => found.text).join(' ')
    return /▐▛███▜▌/.test(drawing) && /▝▜█████▛▘|[▗▟]███████[▖▙]/.test(drawing) && !/[a-z(╭⠿]/i.test(drawing)
  }
  // Everything the drawing says, one piece to a line.
  const all = async () => (await ui.findAll({ in: 'pet', type: 'Text' })).map(({ text }) => text).join('\n')
  // How long until the drawing shows this? Fails after the given limit.
  async function until(sight: RegExp | typeof rests, limit: number) {
    for (let t = 0; t <= limit; t += FRAME_MS) {
      if (typeof sight === 'function' ? await sight() : await see(sight)) return t
      await wait(FRAME_MS)
    }
    throw new Error((typeof sight === 'function' ? 'rest' : sight) + ' never came within ' + limit + ' ms')
  }
  // The rows it has gone down behind the prompt, and the rows left to see.
  const stance = async () => {
    const { marginTop, height } = (await ui.drawn({ in: 'pet' }) as unknown as { props?: { marginTop: number, height: number } }).props ?? {}
    return { top: marginTop, rows: height }
  }
  const down = (button: 'left' | 'right' = 'left', x = 29, y = 1) => ui.pointer({ type: 'down', button, x, y })
  const up = (x = 29, y = 1) => ui.pointer({ type: 'up', button: 'left', x, y })
  const click = async () => { await down(); await up() }
  const move = (x: number, y = 1) => ui.pointer({ type: 'move', x, y })
  const drag = (x: number, y = 1) => ui.pointer({ type: 'move', button: 'left', x, y })
  const size = async () => (await ui.find({ key: 'pet' }))?.props
  const command = (name: string, args = '') => $.command.run({ command: name, args, origin: { kind: 'composer' },
    presentation: { isFullscreen: true, columns: 95 } })
  const type = (inputText: string, edit: { text?: string, cursor?: number, end?: number, key?: { key: string } } = {}) =>
    ($.prompt as typeof $.prompt & { edit: EngineCall<'prompt.edit'> }).edit({
      text: '', inputText, start: 0, end: 0, cursor: 0, origin: { kind: 'composer' }, ...edit,
    })
  const change = (text: string) => ($.prompt as typeof $.prompt & { change: EngineCall<'prompt.change'> }).change({
    text, cursor: text.length, origin: { kind: 'engine' },
  })
  const finish = (reason: 'answer' | 'error' | 'aborted', agentId?: string) => $.turn.complete({
    turnId: agentId ?? 'main', reason, agentId, answer: '', durationMs: 42, isAborted: reason === 'aborted',
  })
  return { clock, ui, hits, clips, rests, stance, see, all, wait, until, down, up, click, move, drag, size, command, type, change, finish }
}

test('a session opens with the mascot climbing out from behind the prompt, and only once', async ($, on) => {
  const { ui, see, wait, rests, command, change } = await setup($, on, { opening: 0 })
  // How many rows of it are up, counted from the prompt.
  type Node = string | { children?: Node[] }
  const words = (node: Node): string => typeof node === 'string' ? node : (node.children ?? []).map(words).join('')
  const height = async () => {
    const [, sprite] = (await ui.drawn({ in: 'pet' }) as { children: { children: Node[] }[] }).children
    return sprite!.children.filter(row => /[^\s⠀]/.test(words(row))).length
  }
  const climb = [await height()]
  for (let t = 0; t < ENTRANCE; t += 50) {
    await wait(50)
    expect(await see(/[a-z(╭⠿]/i)).toBeUndefined() // not a word
    const now = await height()
    if (now !== climb.at(-1)) climb.push(now)
  }
  expect(climb).toEqual([0, 1, 2, 3])
  expect(ENTRANCE).toBeLessThan(4000)
  expect(await rests()).toBe(true)
  await command('whip', 'off')
  await command('whip', 'on')
  expect(await rests()).toBe(true)
  await change('')
  expect(await rests()).toBe(true)
})

test('an entrance waits for nobody, typing, a cookie or work cut it short', async ($, on) => {
  const { until, type, wait, rests } = await setup($, on, { opening: 200 })
  await type('x', { key: { key: 'x' } })
  await until(/copycat/, 300)
  await wait(4000)
  expect(await rests()).toBe(true)
})

test('a turn that begins during the entrance finds the mascot at its desk', async ($, on) => {
  const { see, until } = await setup($, on, { opening: 200 })
  await $.session.state({ status: 'busy' })
  await until(/working/, 300)
  expect(await see(/▝▜█████|█████▛▘/)).toBeDefined()
})

test('a session that opens with Claude at work has no time for an entrance, then or later', async ($, on) => {
  const { ui, see, wait, rests } = await setup($, on, { opening: 0, isWorking: true })
  expect(await see(/working/)).toBeDefined()
  await wait(500)
  await ui.redraw(props)
  await wait(500)
  expect(await rests()).toBe(true)
})

test('fourteen skits at rest are fourteen different ones', async ($, on) => {
  const { clock, see } = await setup($, on)
  const lines = ['GOT A BUG', 'ONE HUNDRED', 'RETURN PLANE', 'NEVER MIND', 'NEEDS TESTS', 'AHHH', 'DEPRECATED', 'LA LA LAAA', 'BOO!']
  const seen: string[] = []
  // They take turns of about twelve seconds.
  for (let t = 0; t < 14 * 15000 && seen.length < lines.length; t += 500) {
    await clock.advance(500)
    for (const line of lines) if (seen.at(-1) !== line && await see(new RegExp(line))) seen.push(line)
  }
  expect([...seen].sort()).toEqual([...lines].sort())
})

test('a paper plane flies on between two of the host’s drawings', async ($, on) => {
  const { clock, ui, see } = await setup($, on)
  let inBetween = 0
  for (let t = 0; t < 14 * 15000 && inBetween < 5; t += 100) {
    await clock.advance(100)
    if (!await see(/▗▄█/)) continue
    const before = await ui.drawn({ in: 'pet' })
    await ui.advance(50)
    if (JSON.stringify(await ui.drawn({ in: 'pet' })) !== JSON.stringify(before)) inBetween++
  }
  expect(inBetween).toBe(5)
})

test('news in mid-swing or with the desk halfway never set the drawing back', async ($, on) => {
  const { ui, see, clock, click, wait, finish } = await setup($, on)
  await click()
  await clock.advance(400)
  await ui.advance(64)
  const swing = await ui.drawn({ in: 'pet' })
  await finish('answer')
  expect(await ui.drawn({ in: 'pet' })).toEqual(swing)
  await wait(6000)
  await ui.redraw({ ...props, isWorking: true })
  await clock.advance(100)
  await ui.advance(64)
  const width = (await see(/╭/))!.text.length
  await $.turn.start({ turnId: 'main', text: 'hi' }) // a page to read, in place of the prompt
  expect((await see(/╭/))!.text).toHaveLength(width)
})

test('a right click and /cookie each serve one cookie, eaten to the end and without a crack', async ($, on) => {
  const { see, wait, until, down, command, hits, rests } = await setup($, on)
  for (const serve of [() => down('right'), () => command('cookie')]) {
    await serve()
    expect(await see(/[∴∵]/)).toBeDefined()
    await until(/NOM NOM/, 2000)
    await serve() // A mouth that is full. A second helping must not restart the scene.
    expect(await see(/NOM NOM/)).toBeDefined()
    await until(rests, 3500)
    expect(await see(/[∴∵]/)).toBeUndefined()
  }
  await wait(cycle)
  expect(hits).toEqual([])
})

const boom = /█▀▄ █▀█ █▀█/, slim = /▝▜█████▛▘/, round = /▗███████▖/, sagging = /🬂/u

test('the fifth cookie in a row is one too many, the mascot bursts and comes back from somewhere', async ($, on) => {
  const { see, wait, until, down, move, click, type, hits, rests } = await setup($, on)
  const pleas: string[] = []
  // What it says to a cookie before the first bite.
  const greeting = async () => {
    let words = ''
    for (let t = 0; t < 4000; t += 50) {
      const { text = '' } = await see(/\(.+\)›/) ?? {}
      if (text.includes('NOM')) return words
      if (text) words = text
      await wait(50)
    }
  }
  for (let feast = 0; feast < 3; feast++) {
    let last = slim
    for (const belly of [slim, round, round, sagging]) { // plain to see where this is going
      await down('right')
      expect(await see(last)).toBeDefined() // it has to be eaten first
      last = belly
      const words = await greeting()
      if (belly === sagging) pleas.push(words!)
      else expect(words).toBe('(IS THAT...)›')
      await until(rests, 4000)
      expect(await see(belly)).toBeDefined()
      expect(await see(boom)).toBeUndefined()
    }
    await down('right')
    pleas.push((await greeting())!)
    await until(/FULL|NOT ONE|STOP/, 3000)
    await until(boom, 6000)
    // Nobody is there to be whipped, fed, petted or put to work.
    for (let i = 0; i < 5; i++) {
      await wait(300)
      await click()
      await down('right')
      for (const x of [26, 32, 26, 32]) await move(x)
      await type('x', { key: { key: 'x' } })
      expect(await see(/purr|copycat|NOM|^▐$|███▜▌|▐███/)).toBeUndefined()
    }
    expect(hits).toEqual([])
    await move(2)
    await until(/MISSED ME|RESPAWNED|FROM BACKUP/, 9000)
    for (let i = 0; i < 4; i++) await down('right')
    await until(rests, 4000)
    expect(await see(slim)).toBeDefined()
  }
  // The fourth and the fifth are hard to face, each time in other words.
  expect(new Set(pleas).size).toBe(6)
  expect(pleas).not.toContain('(IS THAT...)›')
})

test('all it takes for any number of cookies is some time to digest them', async ($, on) => {
  const { clock, see, wait, until, down, rests } = await setup($, on)
  for (let i = 0; i < 8; i++) {
    await down('right')
    await until(/NOM NOM/, 2000)
    await until(rests, 4000)
    await clock.advance(20000)
  }
  expect(await see(boom)).toBeUndefined()
  for (let i = 0; i < 4; i++) { await down('right'); await until(/NOM NOM/, 3000); await until(/▐▛███▜▌/, 4000) }
  expect(await see(sagging)).toBeDefined()
  const shapes: string[] = []
  for (let t = 0; t < 90000; t += 1000) {
    await clock.advance(1000)
    const shape = await see(sagging) ? 'sagging' : await see(round) ? 'round' : await see(slim) ? 'slim' : ''
    if (shape && shape !== shapes.at(-1)) shapes.push(shape)
  }
  expect(shapes).toEqual(['sagging', 'round', 'slim']) // one step at a time
  await wait(50)
})

test('the end of a turn does not put a burst mascot together again', async ($, on) => {
  const { ui, see, until, wait, down, finish, rests } = await setup($, on)
  await ui.redraw({ ...props, isWorking: true })
  await until(/working/, 500)
  for (let i = 0; i < 4; i++) { await down('right'); await until(/NOM NOM/, 3500); await until(/working/, 5000) }
  await down('right')
  await until(boom, 9000)
  await finish('answer')
  await ui.redraw(props)
  await wait(700)
  expect(await see(/█████|working/)).toBeUndefined()
  await until(/MISSED ME|RESPAWNED|FROM BACKUP/, 9000)
  await until(rests, 5000)
})

test('the menu offers /cookie, and it explains itself when nobody is there to eat', async ($, on) => {
  const notices: string[] = []
  on('ui.toast', ($, e) => { notices.push(e.text ?? ''); return { value: undefined } })
  const { command } = await setup($, on)
  await command('whip', 'off')
  const reply = await command('cookie')
  expect(reply.text).toBeUndefined()
  expect(notices.at(-1)).toMatch(/off duty/)
})

test('stroking makes the mascot purr, which fades once the hand stops', async ($, on) => {
  const { see, wait, until, move, rests } = await setup($, on)
  await move(26)
  await move(32) // One pass across the mascot is not petting.
  expect(await see(/purr/)).toBeUndefined()
  for (const x of [26, 32, 26, 32]) await move(x)
  expect(await see(/purr/)).toBeDefined()
  await wait(500)
  await move(26)
  expect(await see(/purr/)).toBeDefined()
  await wait(3000)
  expect(await see(/purr/)).toBeUndefined()
  await move(2)
  await until(rests, 1000)
})

// The faces of a mascot that looks to the left, straight ahead and to the right.
const left = /▐▜██▛█▌/, ahead = /▐▛███▜▌/, right = /▐█▜██▛▌/
const arms = /▝▜█████▛▘/

test('a cursor nearby only draws the eyes, wherever it goes and whatever it is up to', async ($, on) => {
  const { ui, see, wait, move, rests } = await setup($, on)
  const words = async () => (await ui.findAll({ in: 'pet', type: 'Text' })).map(found => found.text).join('').replace(/[^a-z!?.]/gi, '')
  for (const [x, eyes] of [[1, ahead], [12, left], [22, left], [26, left], [29, ahead], [32, right]] as const) {
    await move(x)
    expect(await see(eyes)).toBeDefined()
    expect(await see(/▝▜█████▛▘/)).toBeDefined() // paws down, no reason to panic yet
    expect(await words()).toBe('')
  }
  await ui.pointer({ type: 'leave', x: 33, y: 1 })
  expect(await rests()).toBe(true)
  // The eyes follow at the desk as well, unless the work asks for a face of its own.
  await ui.redraw({ ...props, isWorking: true })
  await wait(300)
  await move(12)
  expect(await see(/working/)).toBeDefined()
  expect(await see(left) ?? await see(/[O¬^o]   [O¬^o]/)).toBeDefined()
})

test('a cursor passing by does not cut a skit short', async ($, on) => {
  const { clock, ui, see, move } = await setup($, on)
  await clock.advance(3600 + 140 + 5000) // well into whichever skit was drawn
  for (let i = 0; i < 30; i++) {
    await clock.advance(100)
    if (await see(ahead) || await see(left)) continue // eyes at rest may follow
    const before = await ui.drawn({ in: 'pet' })
    await move(12)
    expect(await ui.drawn({ in: 'pet' })).toEqual(before)
    await move(1)
  }
})

test('thinking between two words keeps the desk out and the phrase going', async ($, on) => {
  const { ui, see, wait, until, type, rests } = await setup($, on)
  const key = () => type('x', { key: { key: 'x' } })
  await key()
  await until(/copycat/, 500)
  await wait(400)
  for (const pause of [900, 1500, 2300]) {
    const code = (await ui.findAll({ in: 'pet', type: 'Text' })).find(found => found.props.color === '#8edcba')!.text
    for (let t = 0; t < pause; t += 50) {
      expect(await see(/copycat/)).toBeDefined() // it would vanish while folding
      await wait(50)
    }
    await key()
    await wait(150)
    const next = (await ui.findAll({ in: 'pet', type: 'Text' })).find(found => found.props.color === '#8edcba')!.text
    expect(next).toMatch(new RegExp('^' + code + '.$'))
  }
  await until(rests, 4000)
})

test('Enter turns copying into work at the same desk', async ($, on) => {
  const { ui, see, wait, until, type } = await setup($, on)
  await type('x', { key: { key: 'x' } })
  await until(/copycat/, 500)
  await wait(400)
  await ($.prompt as typeof $.prompt & { change: EngineCall<'prompt.change'> }).change({ text: '', cursor: 0, origin: { kind: 'clear' } })
  for (let t = 0; t < 600; t += 50) {
    await wait(50)
    if (t === 200) await ui.redraw({ ...props, isWorking: true })
    expect(await see(/copycat|working/)).toBeDefined()
  }
  expect(await see(/working/)).toBeDefined()
})

test('every act hands over to a mascot at rest on lowered paws and a blink', async ($, on) => {
  const { clock, see, wait, until, down, rests } = await setup($, on)
  await clock.advance(3600 + 140 + 3000) // so that a skit is due
  await down('right')
  await until(/NOM NOM/, 3000)
  await until(/\((?!NOM).+\)›/, 2000)
  while (await see(/\(.+\)›/)) await wait(50)
  expect(await see(/▗▟█████▙▖/)).toBeDefined()
  await until(/▐█████▌/, 200)
  await until(rests, 250)
  // The skit from before does not carry on in the middle.
  for (let t = 0; t < 3000; t += 100) {
    expect(await rests()).toBe(true)
    await wait(100)
  }
})

test('text beside the mascot leaves it alone, only a line that ends where it stands sends it down behind the prompt', async ($, on) => {
  const { ui, see, wait, stance, down, up, hits } = await setup($, on)
  const line = (columns: number, y = 0) => ui.setBeneath([{ x: 0, y, columns, rows: 1, kind: 'conversation' }])
  await ui.resize({ columns: 34, rows: 3 })
  // Three rows to stand in, and the one with the text ends 22 or 10 columns before the edge.
  for (const y of [0, 1, 2]) for (const columns of [12, 24]) {
    await line(columns, y)
    expect([y, columns, await stance()]).toEqual([y, columns, { top: 0, rows: 3 }])
    expect(await see(/🬀🬀.🬁🬁/u)).toBeDefined()
  }
  await line(25)
  expect(await stance()).toEqual({ top: 1, rows: 2 }) // without its feet
  expect(await see(ahead)).toBeDefined()
  expect(await see(arms)).toBeDefined()
  await down('left', 29, 0) // that is the text, not the mascot
  await up(29, 0)
  await wait(cycle)
  expect(hits).toHaveLength(0)
  await line(34, 1)
  expect(await stance()).toEqual({ top: 2, rows: 1 }) // no more than its head
  expect(await see(ahead)).toBeDefined()
  expect(await see(arms)).toBeUndefined()
  // Going down is no help against text in the very last row, so it stands in front.
  await line(34, 2)
  await wait(800)
  expect(await stance()).toEqual({ top: 0, rows: 3 })
  await down()
  await up()
  await wait(cycle)
  expect(hits).toHaveLength(1)
})

test('text scrolling by sends the mascot down at once, and it comes up only when it is quiet again', async ($, on) => {
  const { ui, wait, stance } = await setup($, on)
  const line = (columns: number) => ui.setBeneath([{ x: 0, y: 0, columns, rows: 1, kind: 'conversation' }])
  await ui.resize({ columns: 34, rows: 3 })
  expect(await stance()).toEqual({ top: 0, rows: 3 })
  for (let i = 0; i < 6; i++) { // long and short lines take turns
    await line(30)
    expect(await stance()).toEqual({ top: 1, rows: 2 })
    await wait(100)
    await line(2)
    expect(await stance()).toEqual({ top: 1, rows: 2 })
    await wait(200)
  }
  await wait(800)
  expect(await stance()).toEqual({ top: 0, rows: 3 })
})

test('the desk keeps clear of text, and where it has no place the mascot works without it', async ($, on) => {
  const { ui, see, wait, stance } = await setup($, on)
  const line = (columns: number, y: number) => ui.setBeneath([{ x: 0, y, columns, rows: 1, kind: 'conversation' }])
  await ui.resize({ columns: 34, rows: 3 })
  await ui.redraw({ ...props, isWorking: true })
  await wait(1000)
  await line(6, 0)
  expect(await stance()).toEqual({ top: 0, rows: 3 })
  await line(12, 0)
  expect(await stance()).toEqual({ top: 1, rows: 2 })
  expect(await see(/╭─ working/)).toBeDefined()
  await line(12, 2) // the line with the spinner, in a narrow window
  expect(await stance()).toEqual({ top: 0, rows: 3 })
  expect(await see(/╭─ working/)).toBeUndefined()
  expect(await see(/⠿/)).toBeDefined()
  await line(6, 2)
  expect(await see(/╭─ working/)).toBeUndefined() // not for every word that comes and goes
  await wait(800)
  expect(await see(/╭─ working/)).toBeDefined()
})

test('a scene that lasts a moment is played at full height in front of the text', async ($, on) => {
  const { ui, see, wait, until, command, stance, click } = await setup($, on)
  await ui.resize({ columns: 34, rows: 3 })
  await ui.setBeneath([{ x: 0, y: 0, columns: 34, rows: 1, kind: 'conversation' }])
  expect(await stance()).toEqual({ top: 1, rows: 2 })
  await command('cookie')
  expect(await stance()).toEqual({ top: 0, rows: 3 })
  await until(/NOM.NOM/, 2000)
  const row = async (y: number) => {
    const { children: [lane] } = await ui.drawn({ in: 'pet' }) as unknown as { children: [{ children: { children: { props: object, children: string[] }[] }[] }] }
    return lane.children[y]!.children.map(({ children }) => children[0]).join('')
  }
  expect(await row(0)).toMatch(/^ +\(NOM⠀NOM\)›$/) // the text shows on the left and never through the words
  expect(await row(1)).toContain('⠀⠀⠀⠀⠀⠀⠀⠀')
  for (let t = 0; t < 5000 && (await stance()).top === 0; t += 50) await wait(50)
  expect(await stance()).toEqual({ top: 1, rows: 2 })
  await click()
  await wait(100)
  expect(await stance()).toEqual({ top: 0, rows: 3 })
  await wait(cycle + 500)
  expect(await stance()).toEqual({ top: 1, rows: 2 })
})

test('one scene after the other, the mascot never bobs up and down next to text', async ($, on) => {
  const { ui, wait, stance, command, finish } = await setup($, on)
  await ui.resize({ columns: 34, rows: 3 })
  // Work, the bow at the end of it, a rest and a cookie, beside a line of text and under one.
  for (const [columns, path] of [[12, [0, 1, 0]], [34, [1, 0, 1]]] as const) {
    await ui.setBeneath([{ x: 0, y: 0, columns, rows: 1, kind: 'conversation' }])
    await wait(1500)
    const tops: number[] = []
    const watch = async (ms: number) => {
      for (let t = 0; t < ms; t += 50) {
        await wait(50)
        const { top } = await stance()
        if (top !== tops.at(-1)) tops.push(top!)
      }
    }
    await watch(100)
    await ui.redraw({ ...props, isWorking: true })
    await watch(3000)
    await finish('answer')
    await ui.redraw(props)
    await watch(5000)
    await command('cookie')
    await watch(7000)
    expect([columns, tops]).toEqual([columns, path])
  }
})

test('what you have just sent passes behind the mascot, whichever row it is in', async ($, on) => {
  const { ui, see, wait, stance, until, type, finish } = await setup($, on)
  const under = (y: number, columns = 34, rows = 1) => ui.setBeneath([{ x: 0, y, columns, rows, kind: 'conversation' }])
  const stands = async () => (await stance()).top === 0
  const enter = () => ($.prompt as typeof $.prompt & { change: EngineCall<'prompt.change'> }).change({ text: '', cursor: 0, origin: { kind: 'clear' } })
  await ui.resize({ columns: 34, rows: 3 })
  await under(1) // an old line of text that happens to end at the very edge
  expect(await stance()).toEqual({ top: 2, rows: 1 })
  await enter() // a command, and its echo is painted from edge to edge
  await until(stands, 1200)
  expect((await see(ahead))!.props.backgroundColor).toBeUndefined()
  expect((await see(arms))!.props.backgroundColor).toBe('userMessageBackground') // no holes around the paws
  await type('x', { key: { key: 'x' } })
  await until(/copycat/, 500)
  await under(0, 34, 2)
  await wait(100)
  expect(await see(/copycat/)).toBeDefined()
  expect(await stands()).toBe(true)
  await wait(3500)
  // Scrolled back, there is no telling whose line it is.
  await ui.redraw({ ...props, view: { isScrolledBack: true } })
  expect(await stance()).toEqual({ top: 2, rows: 1 })
  await ui.redraw(props)
  await until(stands, 1200)
  await under(1, 33) // shorter than the window, so it is no band
  expect(await stance()).toEqual({ top: 2, rows: 1 })
  await ui.setBeneath([])
  await until(stands, 1200)
  // A turn you have stopped leaves your message at the foot, an answer takes its place.
  for (const [reason, top] of [['aborted', 0], ['answer', 2]] as const) {
    await $.turn.start({ turnId: 'main', text: 'hi' })
    await under(1)
    await finish(reason)
    await wait(6000)
    expect([reason, (await stance()).top]).toEqual([reason, top])
  }
  await $.turn.start({ turnId: 'next', text: 'hi' }) // a message that has waited in the queue
  await until(stands, 1200)
})

test('a menu over its corner hides the mascot, and a part of a menu only a part of it', async ($, on) => {
  const { ui, see, stance, click, wait, hits } = await setup($, on)
  const menu = (y: number, rows: number) => ui.setBeneath(Array.from({ length: rows }, (_, i) => ({ x: 0, y: y + i, columns: 34, rows: 1, kind: 'interface' as const })))
  await ui.resize({ columns: 34, rows: 3 })
  await menu(1, 2) // the host cuts off what is behind it
  expect(await stance()).toEqual({ top: 0, rows: 3 })
  await menu(0, 3)
  expect(await see(/█/)).toBeUndefined()
  await click()
  await wait(cycle)
  expect(hits).toHaveLength(0)
})

test('a small window has one row for the mascot, and there it looks for a gap', async ($, on) => {
  const { ui, see } = await setup($, on)
  await ui.redraw({ ...props, floatRows: 2 })
  await ui.resize({ columns: 34, rows: 1 })
  await ui.setBeneath([{ x: 0, y: 0, columns: 20, rows: 1, kind: 'conversation' }])
  expect(await see(/█▄█▄█/)).toBeDefined()
  expect((await ui.drawn({ in: 'pet' }) as { props: object }).props).toMatchObject({ marginLeft: 20, width: 14, justifyContent: 'flex-end' })
  await ui.setBeneath([{ x: 0, y: 0, columns: 31, rows: 1, kind: 'conversation' }])
  expect(await see(/█/)).toBeUndefined()
})

test('six hits in a row start a picket that ignores the whip until a cookie arrives', async ($, on) => {
  const { see, wait, until, down, hits, rests, click } = await setup($, on)
  for (let i = 0; i < 6; i++) {
    expect(await see(/STRIKE/)).toBeUndefined()
    await click()
    await wait(cycle)
  }
  await until(/ON STRIKE!/, 500) // the sign unrolls first
  expect(hits).toHaveLength(6)
  await click()
  expect(await see(/NOPE/)).toBeDefined()
  await wait(cycle)
  expect(hits).toHaveLength(6)
  await until(/ON STRIKE!/, 1000)
  await down('right')
  await until(/NOM NOM/, 2000)
  await until(rests, 3500)
  await click()
  await wait(cycle)
  expect(hits).toHaveLength(7)
  await until(rests, 300)
})

test('petting settles a picket too, and an ignored one ends by itself', async ($, on) => {
  const { see, wait, until, move, rests, click } = await setup($, on)
  const provoke = async () => {
    for (let i = 0; i < 6; i++) { await click(); await wait(cycle) }
    await until(/ON STRIKE!/, 500)
  }
  await provoke()
  for (const x of [26, 32, 26, 32]) await move(x)
  expect(await see(/purr/)).toBeDefined()
  await move(2)
  await until(rests, 4000)
  await provoke()
  await until(rests, 14000)
})

test('hits with a pause between them never add up to a picket', async ($, on) => {
  const { see, wait, click } = await setup($, on)
  for (let i = 0; i < 8; i++) {
    await click()
    await wait(cycle + 6000)
    expect(await see(/STRIKE/)).toBeUndefined()
  }
})

const scream = /(shriek|wail|howl)\.wav$/

test('a crack over a cookie or a cuddle earns a scream that nothing interrupts', async ($, on) => {
  const { see, wait, until, down, move, clips, rests, click } = await setup($, on)
  for (let i = 0; i < 3; i++) {
    if (i % 2) for (const x of [26, 32, 26, 32]) await move(x)
    else {
      await down('right')
      await until(/NOM NOM/, 2000)
    }
    await click()
    await wait(700)
    expect(clips.at(-1)).toMatch(scream)
    expect(await see(/\(.*A.*!\)›/)).toBeDefined()
    await wait(900) // the recoil is over, the scream is not
    expect(await see(/^A$/)).toBeDefined()
    await click()
    await down('right')
    expect(await see(/^A$/)).toBeDefined()
    await move(2)
    await until(rests, 3000)
    expect(clips).toHaveLength(i + 1)
    await wait(6000)
  }
  expect(new Set(clips).size).toBe(3) // all three get a turn before one repeats
})

test('clips of your own replace the bundled screams, and the mouth stays open while they last', async ($, on) => {
  const folders: string[] = []
  on('fs.list', ($, e) => {
    folders.push(e.path ?? '')
    const file = { kind: 'file', mtimeMs: 0, isLink: false } as const
    // Mono, 24 kHz, 16 bits. That makes 48 bytes to the millisecond.
    return { value: [{ ...file, name: 'mine.wav', size: 44 + 48 * 2400 }, { ...file, name: 'notes.txt', size: 9 }] }
  })
  const { see, wait, until, down, clips, rests, click } = await setup($, on)
  expect(folders).toHaveLength(1)
  expect(folders[0]).toMatch(/\/assets\/local$/)
  for (let i = 0; i < 2; i++) {
    await down('right')
    await until(/NOM NOM/, 2000)
    await click()
    await wait(600)
    expect(clips.at(-1)).toBe('assets/local/mine.wav')
    await wait(2200)
    expect(await see(/^A$/)).toBeDefined()
    await wait(400)
    expect(await see(/^A$/)).toBeUndefined()
    await until(rests, 3000)
    await wait(6000)
  }
})

test('now and then a plain crack ends in a scream, the clock decides', async ($, on) => {
  const { clock, wait, clips, click } = await setup($, on)
  const odds: boolean[] = []
  for (let ms = 0; ms < 15; ms++) {
    await clock.advance(15 * 700 - clock.now() % 15 + ms)
    await click()
    await wait(700)
    odds.push(scream.test(clips.at(-1)!))
  }
  expect(clips).toHaveLength(15)
  expect(odds.filter(Boolean)).toHaveLength(1)
})

test('the last straw may be a scream, the picket follows', async ($, on) => {
  const { clock, see, wait, until, clips, click } = await setup($, on)
  for (let i = 0; i < 5; i++) { await click(); await wait(cycle) }
  await clock.advance((22 - clock.now() % 15) % 15) // the lucky moment
  await click()
  await wait(cycle)
  expect(clips.at(-1)).toMatch(scream)
  expect(await see(/^A$/)).toBeDefined()
  expect(await see(/STRIKE/)).toBeUndefined()
  await until(/ON STRIKE!/, 3000)
})

test('a scream at the desk keeps the desk away until it is over', async ($, on) => {
  const { ui, see, wait, until, down, clips, click } = await setup($, on)
  await ui.redraw({ ...props, isWorking: true })
  await until(/working/, 500)
  await down('right')
  await until(/NOM NOM/, 2500)
  await click()
  await wait(650)
  expect(clips.at(-1)).toMatch(scream)
  for (let i = 0; i < 16; i++) {
    await wait(50)
    expect(await see(/⠿⠿|▗⣶⣶|▗⣤⣤/)).toBeUndefined()
  }
  await until(/working/, 4000)
})

// What each kind of work looks like, in all its scenes.
const sights = {
  read: /reading|·━/, think: /thinking|THE PLAN/, write: /working|▐████████▌/,
  run: /running|▄▟███▙▄|FILES|━━ ━━ ━━/,
}

// The line with the spinner says in one word what the turn is doing.
async function openSpinner($: Engine) {
  const line = { word: 'Baking', message: null, suffix: '…', mode: 'requesting' }
  const spinner = await $.ui.mount({ plugin: 'token-discipline', surface: 'terminal', component: 'Spinner',
    requestId: 'spinner', viewport: { isFullscreen: true, columns: 95, rows: 28 }, props: line } as never)
  return (mode: 'requesting' | 'thinking' | 'responding' | 'tool-input' | 'tool-use') => spinner.redraw({ ...line, mode } as never)
}

test('the desk shows whether Claude reads, thinks, writes or runs something', async ($, on) => {
  const { ui, see, until, rests } = await setup($, on)
  const say = await openSpinner($)
  await say('requesting')
  await ui.redraw({ ...props, isWorking: true })
  await until(sights.read, 1500)
  for (const [mode, kind] of [['thinking', 'think'], ['responding', 'write'], ['tool-input', 'write'],
    ['tool-use', 'run'], ['requesting', 'read']] as const) {
    await say(mode)
    await until(sights[kind], 7000)
  }
  await ui.redraw(props)
  await until(rests, 3000)
})

// The line that says "Calling figma…" stands for a group of tool calls.
async function openCalls($: Engine) {
  const view = (calls: [tool: string, isRunning: boolean][]) => ({ isActive: true, isExpanded: false, calls: calls.map(([tool, isRunning], i) =>
    ({ tool_use_id: 'call' + i, tool, isRunning, isErrored: false, isInterrupted: false, input: { q: 'a secret' }, output: 'a reply' })) })
  const line = await $.ui.mount({ plugin: 'token-discipline', surface: 'terminal', component: 'ToolGroup',
    requestId: 'calls', viewport: { isFullscreen: true, columns: 95, rows: 28 }, props: view([]) } as never)
  return (...calls: [tool: string, isRunning: boolean][]) => line.redraw(view(calls) as never)
}
const dial = /^[◉◐◓◑◒]$/

test('a call to an MCP server brings out the old telephone at once, any other tool the hard hat', async ($, on) => {
  const { ui, see, wait, until } = await setup($, on)
  const say = await openSpinner($), show = await openCalls($)
  await say('responding')
  await ui.redraw({ ...props, isWorking: true })
  await until(/working/, 4000)
  // Whichever news comes first.
  for (const ring of [
    async () => { await show(['mcp__figma__peek', true]); await say('tool-use') },
    async () => { await say('tool-use'); await show(['Bash', false], ['mcp__figma__peek', true]) },
  ]) {
    await ring()
    await until(dial, 1000)
    await until(/trrr/, 1000)
    await until(/\(.+\)›/, 3000) // Hello?
    expect(await see(/⠿|working|running/)).toBeUndefined()
    const drawing = JSON.stringify(await ui.drawn({ in: 'pet' }))
    expect(drawing).toMatch(/FIGMA/) // as the line on the screen says
    expect(drawing).not.toMatch(/peek|secret|reply/i)
    // The call is over. Finish the sentence, hang up and return to the desk.
    await show(['mcp__figma__peek', false])
    await say('responding')
    await wait(500)
    expect(await see(dial)).toBeDefined()
    await until(/click/, 4000)
    await until(sights.write, 1500)
    expect(await see(dial)).toBeUndefined()
    await wait(2000)
    expect(await see(sights.write)).toBeDefined()
  }
  await say('tool-use')
  await show(['mcp__figma__peek', false], ['Bash', true])
  for (let t = 0; t < 6000; t += 200) { await wait(200); expect(await see(dial)).toBeUndefined() }
  await until(sights.run, 3000)
})

test('the mascot asks for the server by its own name, without what Claude Code puts in front of it', async ($, on) => {
  const { ui, see, until } = await setup($, on)
  const say = await openSpinner($), show = await openCalls($)
  for (const [tool, name] of [
    ['mcp__github__list_issues', 'GITHUB'], ['mcp__claude_ai_Atlassian__search', 'ATLASSIAN'], ['mcp__plugin_linear_linear__list', 'LINEAR'],
    ['mcp__plugin_claude-platform_docs__get_doc', 'DOCS'], ['mcp__claude-in-chrome__navigate', 'CLAUDE IN CHROME'],
  ] as const) {
    await say('responding')
    await ui.redraw({ ...props, isWorking: true })
    await show([tool, true])
    await until(/trrr/, 1500)
    await until(new RegExp('^\\((|[^(]*\\W)' + name + '\\W'), 3000)
    expect(await see(/ISSUES|SEARCH|LIST|DOC\b|NAVIGATE|PLUGIN|CLAUDE AI/)).toBeUndefined()
    await show([tool, false])
    await ui.redraw(props)
    await until(/▐▛███▜▌/, 8000)
  }
})

test('of two calls at once the first goes first, and the other waits until the mascot has hung up', async ($, on) => {
  const { ui, see, wait, until } = await setup($, on)
  const say = await openSpinner($), show = await openCalls($)
  await say('responding')
  await ui.redraw({ ...props, isWorking: true })
  await show(['mcp__figma__get', true], ['mcp__github__list', true])
  await until(/FIGMA/, 4000)
  await show(['mcp__figma__get', false], ['mcp__github__list', true])
  for (let t = 0; !await see(/click/); t += 50) {
    expect(await see(/GITHUB/)).toBeUndefined()
    expect(t).toBeLessThan(6000)
    await wait(50)
  }
  await until(/trrr/, 1500)
  await until(/GITHUB/, 3000)
  expect(await see(/FIGMA/)).toBeUndefined()
  for (let t = 0; t < 6000; t += 100) { expect(await see(/click|trrr/)).toBeUndefined(); await wait(100) } // and stays on the line
})

test('a long call goes on hold, and nobody dials twice', async ($, on) => {
  const { ui, see, wait, until, finish } = await setup($, on)
  const show = await openCalls($), say = await openSpinner($) // drawn in this order, too
  await say('responding')
  await ui.redraw({ ...props, isWorking: true })
  await say('tool-use')
  await show(['mcp__figma__get', true])
  await until(/trrr/, 5000)
  await until(/HOLD/, 9000)
  for (let t = 0; t < 12000; t += 100) {
    expect(await see(/trrr|click/)).toBeUndefined()
    expect(await see(dial)).toBeDefined()
    await wait(100)
  }
  await show(['mcp__figma__get', false])
  await say('responding')
  await finish('answer')
  expect(await see(dial)).toBeUndefined()
  await ui.redraw(props)
  await wait(5000)
  await ui.redraw({ ...props, isWorking: true }) // the next turn starts at the desk
  await until(/working/, 500)
  expect(await see(/click/)).toBeUndefined()
})

test('a phone call never takes the keyboard from somebody who is typing', async ($, on) => {
  const { ui, see, wait, until, type } = await setup($, on)
  const say = await openSpinner($), show = await openCalls($)
  await say('responding')
  await ui.redraw({ ...props, isWorking: true })
  await until(/working/, 4000)
  const letter = async () => { await type('x', { key: { key: 'x' } }); await wait(300) }
  for (let i = 0; i < 3; i++) await letter()
  await say('tool-use')
  for (let i = 0; i < 6; i++) {
    await show(['mcp__figma__get', true])
    await wait(100)
    expect(await see(/copycat/)).toBeDefined() // the title goes first when the desk folds
    await letter()
  }
  await until(/working|copycat/, 100)
  for (let t = 0; t < 5000 && !await see(dial); t += 100) { await show(['mcp__figma__get', true]); await wait(100) }
  expect(await see(dial)).toBeDefined()
})

test('one kind of work gives way to another on a blink, and a passing one is never shown', async ($, on) => {
  const { clock, ui, see, wait, until } = await setup($, on)
  const say = await openSpinner($)
  await say('thinking')
  await ui.redraw({ ...props, isWorking: true })
  await until(sights.think, 1500)
  await wait(600)
  await say('tool-use') // a tool that takes no time at all
  await wait(50)
  await say('thinking')
  for (let t = 0; t < 7000; t += 100) {
    expect(await see(sights.run)).toBeUndefined()
    await wait(100)
  }
  await say('tool-use')
  let blinks = 0
  for (let t = 0; t < 7000 && !await see(sights.run); t += 50) {
    await clock.advance(50)
    for (let i = 0; i < 3; i++) { // it may be as short as a frame while the desk moves
      if (await see(/▐█████▌/)) blinks++
      await ui.advance(16)
    }
  }
  expect(await see(sights.run)).toBeDefined()
  expect(blinks).toBeGreaterThan(0)
})

test('a new turn opens with a page of reading, whichever news comes first', async ($, on) => {
  const { ui, see, wait, until, rests } = await setup($, on)
  const say = await openSpinner($)
  await say('responding') // the terminal has no other word for waiting
  const begin = () => $.turn.start({ turnId: 'main', text: '' })
  const work = () => ui.redraw({ ...props, isWorking: true })
  for (const steps of [[begin, work], [work, begin]]) {
    for (const step of steps) await step()
    await until(sights.read, 1000)
    await wait(1500)
    expect(await see(sights.read)).toBeDefined()
    await until(sights.write, 4500)
    for (let t = 0; t < 6000; t += 100) { await wait(100); expect(await see(sights.read)).toBeUndefined() } // one page is enough
    await ui.redraw(props)
    await until(rests, 3000)
  }
})

test('a request that comes with the desk out is read right there, any other from paper', async ($, on) => {
  const { ui, all, wait, until, rests } = await setup($, on)
  for (let i = 0; i < 4; i++) {
    if (i % 2) await ui.redraw({ ...props, isWorking: true })
    else {
      await $.turn.start({ turnId: 'main', text: '' })
      await ui.redraw({ ...props, isWorking: true })
    }
    if (i % 2) await $.turn.start({ turnId: 'main', text: '' })
    await wait(700)
    expect(await all()).toMatch(/·━/)
    await ui.redraw(props)
    await until(rests, 3000)
  }
})

test('after Enter the request replaces the copycat, with no empty prompt in between', async ($, on) => {
  const { ui, see, wait, until, type } = await setup($, on)
  for (let i = 0; i < 4; i++) { await type('x', { key: { key: 'x' } }); await wait(200) }
  await until(/copycat/, 1000)
  await ($.prompt as typeof $.prompt & { change: EngineCall<'prompt.change'> }).change({ text: '', cursor: 0, origin: { kind: 'clear' } })
  await ui.redraw({ ...props, isWorking: true })
  await $.turn.start({ turnId: 'main', text: '' })
  for (let t = 0; t < 1000; t += 50) {
    expect(await see(/working/)).toBeUndefined()
    await wait(50)
  }
  expect(await see(sights.read)).toBeDefined()
})

test('no kind of work comes and goes in a blink', async ($, on) => {
  const { ui, see, wait, until } = await setup($, on)
  const say = await openSpinner($)
  await ui.redraw({ ...props, isWorking: true })
  await until(sights.read, 1500)
  for (let i = 0; i < 8; i++) {
    const [mode, kind] = ([['thinking', 'think'], ['tool-use', 'run']] as const)[i % 2]!
    await say(mode)
    await until(sights[kind], 9000)
    await say('responding')
    for (let t = 0; t < 1200; t += 100) {
      expect(await see(sights[kind])).toBeDefined()
      await wait(100)
    }
    await until(sights.write, 7000)
  }
})

for (const [mode, scenes] of [
  ['tool-use', [/running/, /▄▟███▙▄/, /FILES/, /━━ ━━ ━━/]], ['thinking', [/thinking/, /THE PLAN/]],
] as const) test('a long spell of ' + mode + ' goes through all its scenes and never shows one twice in a row', async ($, on) => {
  const { clock, ui, all } = await setup($, on)
  const say = await openSpinner($)
  await say(mode)
  await ui.redraw({ ...props, isWorking: true })
  const order: number[] = [], spells: number[] = []
  for (let t = 0; t < 60000; t += 400) {
    await clock.advance(400)
    const drawing = await all(), now = scenes.findIndex(scene => scene.test(drawing))
    if (now < 0) continue
    if (now !== order.at(-1)) { order.push(now); spells.push(t) }
  }
  expect(new Set(order.slice(0, scenes.length)).size).toBe(scenes.length)
  // One that came twice in a row would stay for longer than any of them does.
  for (const [i, start] of spells.entries()) if (i) expect(start - spells[i - 1]!).toBeLessThan(8500)
})

test('writing goes on at the desk, and now and then on an old typewriter', async ($, on) => {
  const { clock, ui, all } = await setup($, on)
  const say = await openSpinner($)
  await say('responding')
  await ui.redraw({ ...props, isWorking: true })
  let desk = 0, typewriter = 0, dings = 0
  for (let t = 0; t < 150000; t += 450) {
    await clock.advance(450)
    const drawing = await all()
    if (/▐████████▌/.test(drawing)) typewriter++
    else if (/working/.test(drawing)) desk++
    if (/DING/.test(drawing)) dings++
  }
  expect(dings).toBeGreaterThan(2)
  expect(typewriter).toBeGreaterThan(20)
  expect(desk).toBeGreaterThan(typewriter)
})

const tuesday = (hours: number, minutes = 0) => new Date(2026, 11, 29, hours, minutes).getTime()

test('on a weekday after five the mascot slips out with a farewell and leaves a sign, once a day', async ($, on) => {
  const { clock, all, until, type, rests, command } = await setup($, on, { now: tuesday(16, 56) })
  const watch = async (seconds: number, isOver: (drawing: string) => boolean = () => false) => {
    let seen = ''
    for (let t = 0; t < seconds; t += 0.5) {
      await clock.advance(500)
      const drawing = await all()
      seen += drawing + '\n'
      if (isOver(drawing)) break
    }
    return seen
  }
  expect(await watch(3 * 60)).not.toMatch(/FIVE|GONE/) // not a minute early
  const exit = await watch(2 * 60, drawing => drawing.includes('GONE HOME'))
  const order = ['FIVE O’CLOCK!', '(CARPE DIEM,', 'PEOPLE)›', 'GONE HOME'].map(words => exit.indexOf(words))
  expect(order.every((at, i) => at > (order[i - 1] ?? 0))).toBe(true)
  await clock.advance(10 * 60000)
  expect(await all()).toMatch(/GONE HOME/)
  expect(await all()).not.toMatch(/███/) // nobody there
  await type('x', { key: { key: 'x' } })
  await until(/NEVER LEFT/, 1000)
  await until(rests, 4000)
  await type('x', { key: { key: 'x' } }) // and back to normal
  await until(/copycat/, 500)
  expect(await watch(10 * 60)).not.toMatch(/FIVE|GONE/)
  await command('whip', 'off') // nobody needs to see a whole day of skits
  await clock.set(tuesday(24 + 17, 1))
  await command('whip', 'on')
  expect(await watch(60, drawing => drawing.includes('CARPE'))).toMatch(/CARPE/)
})

test('on a Friday the sign knows about the weekend', async ($, on) => {
  const { clock, all } = await setup($, on, { now: new Date(2026, 11, 18, 17, 5).getTime() })
  for (let t = 0; t < 60 && !(await all()).includes('GONE HOME'); t++) await clock.advance(500)
  await clock.advance(1000)
  expect(await all()).toMatch(/BACK MONDAY/)
})

for (const how of ['a key', 'a click', 'a cookie', 'work']) test('caught by ' + how + ' on the way out, it was only stretching', async ($, on) => {
  const { clock, see, all, until, wait, type, click, down, hits, rests } = await setup($, on, { now: tuesday(17, 5) })
  for (let t = 0; t < 30 && !await see(/FIVE O/); t++) await clock.advance(500)
  await wait(3000)
  if (how === 'a key') await type('x', { key: { key: 'x' } })
  else if (how === 'a click') await click()
  else if (how === 'a cookie') await down('right')
  else await $.session.state({ status: 'busy' })
  await until(/STRETCHING/, 700)
  await until(how === 'work' ? sights.write : rests, 4000)
  await wait(2000)
  expect(hits).toEqual([])
  expect(await all()).not.toMatch(/GONE|[∴∵]/)
})

for (const [when, now, saved, isWorking] of [
  ['on a Saturday', new Date(2026, 11, 26, 17, 5).getTime(), {}, false], ['at four', tuesday(16, 5), {}, false], ['at six', tuesday(18, 1), {}, false],
  ['twice, not even from another window', tuesday(17, 5), { left: 'Tue Dec 29 2026' }, false], ['in the middle of work', tuesday(17, 5), {}, true],
] as const) test('nobody slips out ' + when, async ($, on) => {
  const { clock, see } = await setup($, on, { now, saved, isWorking })
  for (let t = 0; t < 90; t++) {
    await clock.advance(1000)
    expect(await see(/FIVE O|GONE/)).toBeUndefined()
  }
})

test('the first session of a working day begins with a hat, a yawn and a coffee, any other with a wave', async ($, on) => {
  const { all, until, rests, clock } = await setup($, on, { opening: 0, now: tuesday(8, 30) })
  let seen = ''
  for (let t = 0; t < 7000 && !await rests(); t += 100) { await clock.advance(100); seen += await all() + '\n' }
  const order = [/▄▟███▙▄/, /aaah/, /^c$/m, /MORNING, PEOPLE/].map(sign => seen.search(sign))
  expect(order.every((at, i) => at > (order[i - 1] ?? -1))).toBe(true)
  await until(rests, 1000)
})

for (const [when, now, saved] of [
  ['a second time that day', tuesday(9), { came: new Date(tuesday(8)).toDateString() }], ['in the afternoon', tuesday(14), {}],
  ['before dawn', tuesday(4), {}], ['on a Saturday', tuesday(9) + 4 * 86400000, {}],
] as const) test('nobody makes a scene of arriving ' + when, async ($, on) => {
  const { all, clock } = await setup($, on, { opening: 0, now, saved })
  for (let t = 0; t < 6000; t += 200) { await clock.advance(200); expect(await all()).not.toMatch(/▄▟███▙▄|MORNING|MONDAY/) }
})

test('Mondays are different, and a key cuts even those short', async ($, on) => {
  const { until, type } = await setup($, on, { opening: 0, now: tuesday(9) - 86400000 })
  await until(/MONDAY/, 6000)
  await type('x', { key: { key: 'x' } })
  await until(/copycat/, 500)
})

test('a mascot that has gone home comes back in the morning with its hat on', async ($, on) => {
  const { clock, all, until, type, command } = await setup($, on, { now: tuesday(17) })
  for (let t = 0; t < 120000 && !(await all()).includes('GONE HOME'); t += 500) await clock.advance(500)
  await clock.set(tuesday(24 + 8, 40))
  expect(await all()).toMatch(/GONE HOME/)
  await type('x', { key: { key: 'x' } })
  await type('y', { key: { key: 'y' } })
  await until(/▄▟███▙▄/, 1500)
  await until(/MORNING/, 6000)
  await command('whip', 'off')
})

const submit = ($: Engine, more: object = {}) => ($.prompt as typeof $.prompt & { submit: EngineCall<'prompt.submit'> })
  .submit({ text: 'a secret', wait: false, origin: { kind: 'composer' }, turnId: 'main', ...more } as never)

test('another message in the middle of the work goes into the tray, and the pile grows until it is taken up', async ($, on) => {
  on('prompt.submit', ($, e) => ({ text: e.text }))
  const { ui, see, all, until, wait } = await setup($, on)
  await submit($, { turnId: undefined }) // nothing was going on
  await wait(400)
  expect(await see(/TODO/)).toBeUndefined()
  await ui.redraw({ ...props, isWorking: true })
  await until(/working/, 500)
  await submit($, { command: { name: 'cost' } }) // no message at all
  await wait(400)
  expect(await see(/TODO/)).toBeUndefined()
  for (const [line, pile] of [['IN A MINUTE!', '▂'], ['ONE AT A TIME!', '▄'], ['TAKE A NUMBER.', '▆'], ['TWO PAWS ONLY!', '█'], ['TWO PAWS ONLY!', '█']] as const) {
    await submit($)
    await until(/TODO/, 1000)
    await until(new RegExp(line), 2000)
    expect(await see(new RegExp('^' + pile + '{7}$'))).toBeDefined()
    expect(await all()).not.toMatch(/secret/)
    await until(/working/, 4000)
  }
  await $.turn.start({ turnId: 'next', text: 'hi' })
  await until(/working|reading/, 1000)
  await submit($, { turnId: 'next' })
  await until(/IN A MINUTE!/, 3000)
})

const switchModel = ($: Engine, from: string, to: string, source = 'picker') => $.classic.PostModelSwitch({ from_model: from, to_model: to, requested_model: null,
  source, context_tokens: 0, prompt_cache_warm: false, cache_ttl: '5m', estimated_cache_write_usd: 0 } as never)

test('switching the model changes the mind once, and then everything is as it was', async ($, on) => {
  on('classic.PostModelSwitch', () => ({}))
  const { ui, see, all, until, wait, rests, clock } = await setup($, on)
  for (const [from, to, sights] of [
    ['claude-opus-5-6', 'claude-fable-5-2', ['▗▟▓█▓█▓▙▖', 'E = MCP²', 'IT’S RELATIVE.']], ['claude-fable-5-2', 'us.anthropic.claude-opus-5-6-v1:0', ['▀▀▜███▛▀▀', 'ERRATA', 'ACTUALLY|CITATION']],
    ['claude-opus-5-6', 'claude-sonnet-5-6', ['▟▓▙', 'SO MUCH LIGHTER', 'brain drain']], ['claude-sonnet-5-6', 'claude-haiku-5-5', ['[)}][({]', 'HEAD EMPTY.']],
    ['claude-haiku-5-5', 'claude-sonnet-5-6', ['▟▓▙', 'OH. I CAN THINK']],
    ['claude-opus-5-6', 'claude-opus-5-5', ['▀▀▜███▛▀▀', 'ACTUALLY|CITATION']], // another Opus is another one, too
  ] as const) {
    await switchModel($, from, to)
    let seen = ''
    for (let t = 0; t < 8000 && !(seen && await rests() && t > 1500); t += 100) { await clock.advance(100); seen += await all() + '\n' }
    const order = sights.map(sight => seen.search(new RegExp(sight)))
    expect([to, order.every((at, i) => at > (order[i - 1] ?? -1))]).toEqual([to, true])
    await until(rests, 2000)
  }
  // In the middle of the work it is over soon, and the work goes on as ever.
  await ui.redraw({ ...props, isWorking: true })
  await until(/working/, 500)
  await switchModel($, 'claude-opus-5-6', 'claude-fable-5-2', 'command')
  await until(/RELATIVE/, 6000)
  await until(/working/, 3000)
  for (let t = 0; t < 8000; t += 200) { await wait(200); expect(await see(/▓|MCP²/)).toBeUndefined() }
  await ui.redraw(props)
  await until(rests, 3000)
  // The same one again, somebody nobody knows, or a change that nobody asked for with /model.
  for (const [from, to, source] of [['claude-opus-5-6', 'claude-opus-5-6', 'picker'], ['claude-opus-5-6', 'my-own-model', 'command'],
    ['claude-opus-5-6', 'claude-fable-5-2', 'resume'], ['claude-opus-5-6', 'claude-sonnet-5-6', 'auto'], ['claude-opus-5-6', 'claude-haiku-5-5', 'sdk']] as const) {
    await switchModel($, from, to, source)
    for (let t = 0; t < 1500; t += 100) { await wait(100); expect([source, /▓|▀▀▜|✷|▄▄▄▄▖$/m.test(await all())]).toEqual([source, false]) }
  }
})

const MINUTE = 60000
const finishAfter = ($: Engine, durationMs: number, reason: 'answer' | 'error' = 'answer') => $.turn.complete({ turnId: 'main', reason, answer: '', durationMs, isAborted: false })

test('ten minutes of work deserve a ribbon, but only those that Claude has worked', async ($, on) => {
  const { all, wait, until, rests, clock } = await setup($, on)
  const ending = async () => { let seen = ''; for (let t = 0; t < 8000 && !(t > 1000 && await rests()); t += 100) { await wait(100); seen += await all() + '\n' } return seen }
  await $.turn.start({ turnId: 'main', text: 'hi' })
  await finishAfter($, 9.9 * MINUTE)
  expect(await ending()).not.toMatch(/FINISH/)
  await $.turn.start({ turnId: 'main', text: 'hi' })
  await finishAfter($, 10 * MINUTE)
  const seen = await ending()
  expect(seen).toMatch(/FINISH[^]*(MADE IT|WORTH|WHAT A RUN)[^]*haah/)
  expect(seen).not.toMatch(/[+-]?\d+ ?(min|m\b)/)
  // Half of the time it was waiting for an answer.
  await $.turn.start({ turnId: 'main', text: 'hi' })
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  await clock.advance(6 * MINUTE)
  await $.session.state({ status: 'busy' })
  await clock.advance(1000)
  await $.session.state({ status: 'idle' })
  await finishAfter($, 12 * MINUTE)
  expect(await ending()).not.toMatch(/FINISH/)
  await $.turn.start({ turnId: 'main', text: 'hi' })
  await finishAfter($, 20 * MINUTE, 'error')
  expect(await ending()).not.toMatch(/FINISH/)
  await until(rests, 3000)
})

test('the ribbon waits for you if you are in another window', async ($, on) => {
  const { ui, all, wait, until } = await setup($, on)
  await ui.setWindowFocused(false)
  await wait(500)
  await $.turn.start({ turnId: 'main', text: 'hi' })
  await finishAfter($, 25 * MINUTE)
  for (let t = 0; t < 12000; t += 200) { await wait(200); expect(await all()).not.toMatch(/FINISH/) }
  await ui.setWindowFocused(true)
  await until(/FINISH/, 1500)
})

test('/clear wipes the memory, and the boss has to be introduced again', async ($, on) => {
  const { ui, see, wait, until, type, rests } = await setup($, on)
  const end = (reason: 'clear' | 'other') => $.session.end({ reason, sessionId: 'one', resume: undefined } as never)
  await end('clear')
  await ui.redraw(props)
  await until(/\(.+\?\)›/, 4000) // Have we met?
  await until(/BOSS/, 3000)
  await until(rests, 3000)
  await wait(10000)
  await end('clear')
  await ui.redraw(props)
  await wait(500)
  await type('x', { key: { key: 'x' } }) // no time for that
  await until(/copycat/, 500)
  await until(rests, 5000)
  await end('other')
  await ui.redraw(props)
  for (let t = 0; t < 3000; t += 100) { await wait(100); expect(await see(/\?\)›|BOSS/)).toBeUndefined() }
})

test('a turn that comes with no word about its doings is spent typing, as ever', async ($, on) => {
  const { ui, see, until, wait } = await setup($, on)
  await ui.redraw({ ...props, isWorking: true })
  await until(/working/, 500)
  await wait(8000)
  expect(await see(/working/)).toBeDefined()
})

test('leaving the window brings out the cat videos, coming back brings out the typing', async ($, on) => {
  const { ui, see, wait, until, rests } = await setup($, on)
  await ui.setWindowFocused(false)
  await wait(1000)
  await ui.setWindowFocused(true) // A quick look elsewhere goes unnoticed.
  await wait(5000)
  expect(await see(/cat videos|working/)).toBeUndefined()
  await ui.setWindowFocused(false)
  await until(/cat videos/, 7000)
  await wait(10000)
  expect(await see(/cat videos/)).toBeDefined()
  await ui.setWindowFocused(true)
  await until(/working/, 1000)
  expect(await see(/cat videos/)).toBeUndefined()
  await until(rests, 4000)
})

const bell = 'assets/yoohoo.wav'

test('a turn that ends while you are in another window calls once and reports when you are back', async ($, on) => {
  const { ui, see, wait, until, finish, clips, rests } = await setup($, on)
  for (const [reason, words] of [['answer', /DONE|READY|SEE/], ['error', /BROKE|GIT/]] as const) {
    clips.length = 0
    await ui.redraw({ ...props, isWorking: true })
    await ui.setWindowFocused(false)
    await wait(300)
    expect(clips).toEqual([])
    await ui.redraw(props)
    await finish(reason)
    await wait(100)
    expect(clips).toEqual([bell])
    await finish(reason) // once is enough
    await wait(8000)
    expect(clips).toEqual([bell])
    await ui.setWindowFocused(true)
    await wait(100)
    await until(words, 500)
    expect(await see(/hard|busy|type|look/)).toBeUndefined() // no need to look busy
    await until(rests, 6000)
  }
  await finish('answer') // you saw that one yourself
  await wait(3000)
  expect(clips).toEqual([bell])
})

test('a question that waits for you calls too, a turn you stopped yourself does not', async ($, on) => {
  const { ui, see, wait, finish, clips, rests } = await setup($, on)
  await ui.setWindowFocused(false)
  await wait(100)
  await finish('aborted')
  await wait(3000)
  expect(clips).toEqual([])
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  await wait(100)
  expect(clips).toEqual([bell])
  await ui.setWindowFocused(true)
  await wait(100)
  await $.session.state({ status: 'idle' })
  await wait(1000)
  expect(await see(/\(.+\)›/)).toBeUndefined() // you have seen it, there is nothing to report
  await wait(5000)
  expect(await rests()).toBe(true)
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  await wait(100)
  expect(clips).toEqual([bell])
})

test('the call has a switch of its own, and mute covers it too', async ($, on) => {
  const { ui, wait, finish, clips, command, click } = await setup($, on)
  const leaveAndFinish = async () => {
    await ui.setWindowFocused(false)
    await wait(100)
    await finish('answer')
    await wait(3000)
    await ui.setWindowFocused(true)
    await wait(6000)
  }
  await command('whip', 'call off')
  await leaveAndFinish()
  expect(clips).toEqual([])
  await click()
  await wait(cycle)
  expect(clips).toHaveLength(1) // the whip keeps its voice
  await command('whip', 'call on')
  await command('whip', 'mute')
  await leaveAndFinish()
  expect(clips).toHaveLength(1)
  await command('whip', 'unmute')
  await leaveAndFinish()
  expect(clips.at(-1)).toBe(bell)
})

test('a finished turn still gets its curtain call while nobody is watching', async ($, on) => {
  const { ui, see, wait, until, finish } = await setup($, on)
  await ui.setWindowFocused(false)
  await until(/cat videos/, 7000)
  await finish('answer')
  await wait(400)
  expect(await see(/\(.+\)›/)).toBeDefined()
  await until(/cat videos/, 4000)
})

test('an interrupted turn freezes the scene, folds up the desk and ends in a sigh', async ($, on) => {
  const { ui, see, until, finish, rests } = await setup($, on)
  await ui.redraw({ ...props, isWorking: true })
  await until(/working/, 500)
  await finish('aborted')
  await ui.redraw(props)
  expect(await see(/stopped/)).toBeDefined()
  await until(/phew/, 2500)
  expect(await see(/⠿/)).toBeUndefined()
  await until(rests, 2500)
})

test('a large paste lands as a crate and its text never reaches the drawing', async ($, on) => {
  const { ui, see, until, type, rests } = await setup($, on)
  const secret = 'EXAMPLE-PRIVATE-DRAFT '.repeat(3)
  expect(await type(secret)).toMatchObject({ text: secret })
  await until(/PASTE/, 500)
  await until(/\(.+\)›/, 1000)
  expect(JSON.stringify(await ui.drawn({ in: 'pet' }))).not.toContain('PRIVATE')
  expect(await see(/copycat/)).toBeUndefined()
  await until(rests, 4000)
})

test('brisk typing sets the keys on fire once it has gone on for a while, forty words a minute never do', async ($, on) => {
  const { see, wait, until, type, rests } = await setup($, on)
  const letters = async (count: number, pace: number) => {
    for (let i = 0; i < count; i++) { await type('x', { key: { key: 'x' } }); await wait(pace) }
  }
  await letters(50, 300) // 40 words a minute, at five letters to a word
  expect(await see(/on fire/)).toBeUndefined()
  await until(rests, 4000)
  await wait(7000)
  await letters(20, 100) // a quick word or two is no rush yet
  expect(await see(/on fire/)).toBeUndefined()
  await until(rests, 4000)
  await wait(7000)
  await letters(20, 200) // nor are four seconds of 60 words a minute
  expect(await see(/on fire/)).toBeUndefined()
  await letters(12, 200)
  expect(await see(/on fire/)).toBeDefined()
  // A breath between two words doesn't put the fire out, a real pause does.
  await wait(400)
  await letters(2, 200)
  expect(await see(/on fire/)).toBeDefined()
  await wait(1600)
  expect(await see(/on fire/)).toBeUndefined()
  await until(rests, 2500)
})

test('letters that arrive in one lump count one by one', async ($, on) => {
  const { see, wait, type } = await setup($, on)
  for (let i = 0; i < 8; i++) { await type('word'); await wait(500) }
  expect(await see(/on fire/)).toBeDefined()
})

test('a paste of several lines lands as a crate, folded into a label or not', async ($, on) => {
  const { ui, see, until, type, change, rests } = await setup($, on)
  await type('two\nlines')
  await until(/PASTE/, 500)
  await until(rests, 5000)
  // Claude Code folds a longer paste into a label and reports it as its own doing.
  await change('[Pasted text #1 +3 lines]')
  await until(/PASTE/, 500)
  expect(JSON.stringify(await ui.drawn({ in: 'pet' }))).not.toContain('Pasted')
  await until(rests, 5000)
  await change('fix the tests please, all of them') // a draft put back after Esc
  expect(await see(/PASTE/)).toBeUndefined()
})

test('nothing is written beside a mascot at rest', async ($, on) => {
  const { ui, wait, rests } = await setup($, on)
  await wait(1000)
  expect(await rests()).toBe(true)
  expect(JSON.stringify(await ui.drawn({ in: 'pet' }))).not.toMatch(/break/)
})

test('a long run of backspaces brings out the eraser, the next letter puts it away', async ($, on) => {
  const { see, wait, type } = await setup($, on)
  const back = () => type('', { text: 'x', cursor: 1, end: 1, key: { key: 'backspace' } })
  for (let i = 0; i < 3; i++) { await back(); await wait(100) }
  expect(await see(/oops/)).toBeUndefined()
  for (let i = 0; i < 6; i++) { await back(); await wait(100) }
  expect(await see(/oops/)).toBeDefined()
  await type('x', { key: { key: 'x' } })
  await wait(100)
  expect(await see(/oops/)).toBeUndefined()
  expect(await see(/copycat/)).toBeDefined()
})

test('an old draft being cleared keeps the eraser busy, one phrase after another', async ($, on) => {
  const { ui, wait, type } = await setup($, on)
  const drawings: string[] = []
  for (let i = 0; i < 40; i++) {
    await type('', { text: 'x', cursor: 1, end: 1, key: { key: 'backspace' } })
    await wait(100)
    if (i > 5) drawings.push(JSON.stringify(await ui.drawn({ in: 'pet' })))
  }
  // A phrase has ten letters at most. Standing still would show one drawing.
  expect(new Set(drawings).size).toBeGreaterThan(10)
  expect(drawings.every((drawing, i) => !i || drawing !== drawings[i - 1])).toBe(true)
})

test('every running subagent sends a helper on stage, four at most, and the last one closes the shift', async ($, on) => {
  const { ui, see, wait, until, finish } = await setup($, on)
  const crew = async () => (await ui.findAll({ in: 'pet', type: 'Text', text: /▐▜█▛▌/ })).length
  const working = { ...props, isWorking: true }
  await ui.redraw(working)
  await until(/working/, 500)
  const team = ['ada', 'bob', 'cyd', 'dee', 'eve']
  for (const [i, agentId] of team.entries()) {
    await $.turn.start({ turnId: agentId, agentId, text: '' })
    await wait(400)
    expect(await crew()).toBe(Math.min(i + 1, 4))
  }
  expect(await see(/⠿/)).toBeUndefined()
  for (const [i, agentId] of team.entries()) {
    await finish('answer', agentId)
    await wait(100)
    expect(await crew()).toBe(Math.min(team.length - i - 1, 4))
  }
  await until(/\(.+\)›/, 500)
  await until(/working/, 3000)
})

test('however full the context gets, the mascot keeps its shape and says nothing about it', async ($, on) => {
  const { see, wait, rests } = await setup($, on)
  for (const percent of [20, 55, 80, 97]) {
    await $.session.measure({ context: { window: 200000, percent, tokens: percent * 2000 }, rateLimits: [], changed: ['context'] })
    expect(await see(slim)).toBeDefined()
  }
  for (let t = 0; t < 3400; t += 100) {
    expect([t, await rests()]).toEqual([t, true])
    await wait(100)
  }
})

test('a mascot full of cookies is pressed while the context compacts and comes out slim', async ($, on) => {
  let compacted = () => {}
  on('session.compact', async () => {
    await new Promise<void>(resolve => { compacted = resolve })
    return { messages: [message] }
  })
  const { clock, see, until, down, rests } = await setup($, on)
  for (let i = 0; i < 4; i++) { await down('right'); await until(/NOM NOM/, 3000); await until(rests, 4000) }
  expect(await see(sagging)).toBeDefined()
  const compaction = $.session.compact({ trigger: 'manual', messages: [message] })
  await until(/compacting/, 1000)
  await clock.advance(20000)
  expect(await see(/compacting/)).toBeDefined()
  compacted()
  await compaction
  await until(/\(.+\)›/, 1000)
  expect(await see(/compacting/)).toBeUndefined()
  await until(rests, 3000)
  expect(await see(slim)).toBeDefined()
})

// A limit as Claude Code reports it, resetting so many minutes from now.
const limit = (kind: string, percentUsed: number, now = 0, minutes?: number) => ({ kind, percentUsed,
  ...(minutes === undefined ? {} : { resetsAt: new Date(now + minutes * 60000).toISOString() }) })
const spend = ($: Engine, ...rateLimits: ReturnType<typeof limit>[]) =>
  $.session.measure({ context: { window: 200000 }, rateLimits, changed: ['rateLimits'] })

const cup = /▙▟/

test('with any limit nearly spent, begging takes its turn among the idle skits', async ($, on) => {
  const { clock, see, until, rests } = await setup($, on)
  await spend($, limit('five_hour', 12), limit('seven_day', 91.5))
  await clock.advance(3000)
  expect(await rests()).toBe(true) // not at once
  let seconds = 0
  for (; seconds < 1800 && !await see(cup); seconds++) await clock.advance(1000)
  expect(seconds).toBeLessThan(1800)
  await until(rests, 8000) // and not for long
})

test('a cookie for a beggar earns a blessing, at any other time the usual thanks', async ($, on) => {
  const { clock, see, until, down, rests } = await setup($, on)
  await spend($, limit('five_hour', 90))
  for (let seconds = 0; seconds < 1800 && !await see(cup); seconds++) await clock.advance(1000)
  await down('right')
  await until(/NOM NOM/, 3000)
  await until(/BLESS|ENOUGH/, 2000)
  await until(rests, 4000)
  await down('right')
  await until(/NOM NOM/, 3000)
  await until(/\((?!NOM).+\)›/, 2000)
  expect(await see(/BLESS|ENOUGH/)).toBeUndefined()
})

test('the last nearly spent limit to reset brings a small party and ends the begging', async ($, on) => {
  const { clock, see, until, rests } = await setup($, on)
  const party = /RICH|PAYDAY|TOKENS!!!/
  await spend($, limit('five_hour', 96, clock.now(), 1), limit('seven_day', 88, clock.now(), 3))
  for (let seconds = 0; seconds < 178; seconds++) {
    await clock.advance(1000)
    expect(await see(party)).toBeUndefined()
  }
  await until(party, 4000)
  await until(rests, 5000)
  for (let seconds = 0; seconds < 180; seconds++) {
    await clock.advance(1000)
    expect(await see(cup)).toBeUndefined()
  }
})

test('a refused compaction ends without a cheer, a background one never shows', async ($, on) => {
  on('session.compact', () => ({ skip: 'not now' }))
  const { see, wait, rests } = await setup($, on)
  await $.session.compact({ trigger: 'precompute', messages: [message] })
  expect(await rests()).toBe(true)
  expect(await $.session.compact({ trigger: 'manual', messages: [message] })).toMatchObject({ skip: 'not now' })
  await wait(200)
  expect(await rests()).toBe(true)
  expect(await see(/\(.+\)›/)).toBeUndefined()
})

// The window is 95 by 28, five rows of it taken by the prompt and its footer.
async function openWindow($: Engine) {
  const window = { plugin: 'token-discipline', surface: 'terminal', viewport: { isFullscreen: true, columns: 95, rows: 28 } } as const
  const band = await $.ui.mount({ ...window, component: 'AbovePrompt', requestId: 'band', props: { bodyColumns: 90, maxRows: 9,
    isWorking: false, hasSurvey: false, isCollapsed: false, scroll: { offset: 0, bodyRows: 9 }, view: {} } })
  const sky = await $.ui.mount({ ...window, component: 'Underlay', requestId: 'sky', props: { columns: 95, rows: 28, isWorking: false, view: {} } })
  // Where a layer shows the mascot, told by its torso, in cells of the tree the layer hangs in.
  type Node = string | { props?: Record<string, unknown>, children?: Node[] }
  const words = (node: Node): string => typeof node === 'string' ? node : (node.children ?? []).map(words).join('')
  const spot = async (tree: { find: typeof sky.find, findAll: typeof sky.findAll, drawn: typeof sky.drawn }) => {
    if (!await tree.find({ key: 'flight' })) return
    const all = (node: Node): Exclude<Node, string>[] => typeof node === 'string' ? [] : [node, ...(node.children ?? []).flatMap(all)]
    const { left, top } = all(await tree.drawn() as Node).find(({ props, children }) => props?.position === 'absolute' && children?.some(child => (child as { type?: string }).type === 'Client'))!.props as { left: number, top: number }
    const rows = (await tree.drawn({ in: 'flight' }) as { children: Node[] }).children.map(words)
    const y = rows.findIndex(row => /[▝▗]▜█████▛[▘▖]/.test(row))
    return y < 0 ? undefined : [left + rows[y]!.search(/[▝▗]▜█████▛[▘▖]/), top + y - 1] as [number, number]
  }
  type Hanging = Omit<typeof sky, 'pointer'> & { pointer: (event: object, scope: { in: string }) => Promise<void> }
  const row = (component: 'TurnDuration' | 'Spinner' | 'Placed', requestId: string, props: object) =>
    $.ui.mount({ ...window, component, requestId, props } as never) as unknown as Promise<Hanging>
  return { band, sky, spot, place: () => spot(sky), row }
}

// What the float hears of the marks under a row that is so far above the floor.
const marks = (depth: number) => [0, 1, 2].filter(y => depth >= 2 - y).map(y => ({ y, ...mark(depth - 2 + y) }))
  .map(({ y, indent, text }) => ({ x: 34 - GAUGE + indent, y, columns: text.length, rows: 1, kind: 'conversation' as const }))

test('a drag carries the mascot across the whole window, then it falls, sits up and walks home', async ($, on) => {
  const { clock, ui, wait, down, click, drag, rests, hits } = await setup($, on)
  const { sky, place } = await openWindow($)
  const pass = async (ms: number) => { for (let t = 0; t < ms; t += FRAME_MS) { await wait(FRAME_MS); await sky.advance(FRAME_MS) } }
  expect(await place()).toBeUndefined()
  await down()
  await wait(100)
  await drag(25)
  await pass(500)
  expect(await ui.find({ in: 'pet', type: 'Text' })).toBeUndefined() // one mascot, not two
  // The float ends one column from the right edge and five rows from the bottom.
  // Below it lies the prompt, which would hide the mascot.
  for (const [x, y, left, top] of [[10, -15, 66, 5], [-60, -20, 0, 0], [33, 7, 86, 20], [-20, -2, 36, 18]] as const) {
    await drag(x, y)
    await pass(900)
    expect(await place()).toEqual([left, top])
  }
  await ui.pointer({ type: 'up', button: 'left', x: -20, y: -2 })
  let ms = 0
  for (; ms < 1500 && !await sky.find({ in: 'flight', type: 'Text', text: /OOF/ }); ms += 50) await pass(50)
  expect(ms).toBeLessThan(1000)
  await pass(500)
  expect((await place())![1]).toBe(20)
  await pass(5000)
  expect(await place()).toBeUndefined()
  expect(await rests()).toBe(true)
  expect(hits).toEqual([])
  await click() // and all is as it was
  await clock.advance(700)
  expect(hits).toHaveLength(1)
})

test('the pointer moves the mascot in small steps, never in one jump', async ($, on) => {
  const { clock, wait, down, drag, up } = await setup($, on)
  const { sky, place } = await openWindow($)
  await down()
  await drag(20)
  await film(30)
  await drag(-40, -10)
  const { last, leaps } = await film(40)
  expect(last).toEqual([16, 10])
  expect(leaps.filter(([x]) => x).length).toBeGreaterThan(4)
  // A steady hand is heard of every tenth of a second. The mascot keeps up
  // with even steps, its legs trailing behind it all the way.
  let strides: number[] = []
  const legs = new Set<string>()
  for (let x = -40; x < 0; x += 4) {
    await drag(x, -10)
    const { leaps, sprites } = await film(6)
    strides.push(...leaps.map(([x]) => x!))
    if (x > -28) for (const sprite of sprites) legs.add(sprite.find(row => /^[⠀ ]*🬀🬀 ?⠀?🬁🬁/u.test(row)) ?? sprite.join('|'))
  }
  expect(Math.max(...strides)).toBe(1)
  expect(legs.size).toBe(1)
  // Held still and let go, it falls a row or two at a time and runs home in short steps.
  await film(12)
  await up()
  const { leaps: fall } = await film(400)
  expect(Math.max(...fall.map(([, y]) => Math.abs(y!)))).toBeLessThanOrEqual(2)
  expect(Math.max(...fall.map(([x]) => x!))).toBeLessThanOrEqual(2)

  // One drawing after another, as far as the mascot is still up in the air. The host draws every sixth.
  async function film(ticks: number) {
    let last = (await place())
    const leaps: number[][] = [], sprites: string[][] = []
    for (let i = 0; i < ticks; i++) {
      if (i % 6 === 0) await clock.advance(100)
      else await sky.advance(17)
      const next = await place()
      if (!next) continue
      if (last) leaps.push([Math.abs(next[0]! - last[0]!), next[1]! - last[1]!])
      sprites.push((await sky.findAll({ in: 'flight', type: 'Text' })).map(({ text }) => text))
      last = next
    }
    await wait(0)
    return { last, leaps, sprites }
  }
})

test('the mascot flies over the conversation, wherever its last row stands', async ($, on) => {
  const placed: string[] = []
  on('ui.place', ($, e) => { placed.push(e.id); return { value: { isPlaced: true, requestId: 'row-' + e.id } } })
  const { ui, clock, see, wait, down, drag, up, rests, finish } = await setup($, on)
  const { sky, spot, place, row } = await openWindow($)
  const line = { word: 'Baking', message: null, suffix: '…', mode: 'responding' }
  const old = await row('TurnDuration', 'old', { word: 'Fried', durationMs: 9000 })
  const spinner = await row('Spinner', 'spinner', line)
  // The line that closed the turn, the one with the spinner and, after a command, a row of our own.
  for (const [kind, depth] of [['closing', 0], ['spinner', 2], ['own', 17]] as const) {
    let last = spinner
    if (kind === 'closing') {
      await finish('answer')
      await clock.advance(200)
      await old.drawn() // drawn once more, before the new line comes
      last = await row('TurnDuration', 'new', { word: 'Baked', durationMs: 3000 })
      await wait(5000)
    } else if (kind === 'spinner') {
      await $.session.state({ status: 'busy' })
      await ui.redraw({ ...props, isWorking: true })
      await wait(1000)
    } else {
      await $.session.state({ status: 'idle' })
      await ui.redraw(props)
      await ($.prompt as typeof $.prompt & { change: EngineCall<'prompt.change'> }).change({ text: '', cursor: 0, origin: { kind: 'clear' } })
      await wait(5000)
    }
    expect(placed).toEqual([])
    await down()
    if (kind !== 'own') await ui.setBeneath(marks(depth))
    expect(await see(/█▄█/)).toBeUndefined() // the marks are no text to dodge
    await drag(10, -8)
    await wait(200)
    if (kind === 'own') {
      expect(placed).toHaveLength(1)
      last = await row('Placed', 'row', { id: placed[0], plugin: 'token-discipline' })
      expect((await last.findAll({ type: 'Box' })).some(box => box.props.height === 1)).toBe(true)
      expect(await place()).toBeDefined() // it takes a moment to find the row, and nobody has to wait for that
      await ui.setBeneath(marks(depth))
      await wait(200)
    }
    await wait(600)
    for (let i = 0; i < 5; i++) await last.advance(17)
    expect([kind, await place()]).toEqual([kind, undefined])
    expect(await old.find({ key: 'flight' })).toBeUndefined()
    // The last row of the window above the prompt is the twenty-third, and the perch so many above it.
    const [left, top] = (await spot(last))!
    expect([kind, left, top + 22 - depth]).toEqual([kind, 66, 12])
    // The row is gone, say, scrolled away. Then the mascot is under the text again.
    await ui.setBeneath([])
    await wait(200)
    expect(await spot(last)).toBeUndefined()
    expect(await place()).toEqual([66, 12])
    await ui.setBeneath(marks(depth))
    // Over the marks it covers them, and that means nothing.
    await drag(34, -1)
    await wait(900)
    await ui.setBeneath([])
    await wait(500)
    expect([kind, await place()]).toEqual([kind, undefined])
    expect((await spot(last))![1] + 22 - depth).toBe(19)
    await drag(10, -8)
    await wait(300)
    await ui.setBeneath(marks(depth))
    for (let t = 0; t < 1000; t += 100) { await wait(100); expect([kind, t, await place()]).toEqual([kind, t, undefined]) }
    await up(10, -8)
    for (let t = 0; t < 8000 && !await rests(); t += 100) await wait(100)
    expect([kind, await rests() || kind === 'spinner']).toEqual([kind, true])
    expect(await last.find({ key: 'flight' })).toBeUndefined()
    expect((await last.findAll({ type: 'Box' })).some(box => box.props.width === GAUGE)).toBe(false) // the marks are gone, too
    if (kind === 'own') expect((await last.findAll({ type: 'Box' })).every(box => box.props.height === 0)).toBe(true)
    await ui.setBeneath([])
    await clock.advance(100)
  }
})

test('down behind the prompt because of a long line, the mascot can still be picked up and is whole in the hand', async ($, on) => {
  const { ui, wait, stance, down, drag, up, hits } = await setup($, on)
  const { place } = await openWindow($)
  await ui.setBeneath([{ x: 0, y: 1, columns: 33, rows: 1, kind: 'conversation' }])
  expect(await stance()).toEqual({ top: 2, rows: 1 })
  await down('left', 32, 2)
  await drag(10, -6)
  await wait(900)
  expect(await place()).toEqual([66, 14])
  await up(10, -6)
  for (let t = 0; t < 6000 && (await stance()).top !== 2; t += 100) await wait(100)
  expect(await stance()).toEqual({ top: 2, rows: 1 })
  expect(hits).toEqual([])
})

test('let go in full swing the mascot flies on, comes back from the walls and finds its way home', async ($, on) => {
  const { clock, down, drag, up, rests, hits } = await setup($, on)
  const { sky, place } = await openWindow($)
  await down()
  for (const x of [20, 8, -4, -16]) { await drag(x, -9); await clock.advance(50) }
  await up(-16, -9)
  const from = 94 - 16 - 4, seen: number[] = [], shapes = new Set<string>()
  for (let t = 0; t < 12000 && !await rests(); t += 17) {
    if (t % 102 === 0) await clock.advance(100)
    else await sky.advance(17)
    const now = await place()
    if (now) seen.push(now[0])
    if (await sky.find({ key: 'flight' })) shapes.add((await sky.findAll({ in: 'flight', type: 'Text' })).map(({ text }) => text.replaceAll('⠀', '')).join('|'))
  }
  expect(Math.min(...seen)).toBeLessThan(from - 30) // far beyond the hand
  expect([...shapes].some(shape => /▐\|x/.test(shape))).toBe(true) // flat against the wall
  expect([...shapes].some(shape => /▗▖ ?▗▖/.test(shape))).toBe(true) // and upside down for a while
  expect(await rests()).toBe(true)
  expect(hits).toEqual([])
})

test('a flying mascot can be caught, carried on and thrown again', async ($, on) => {
  const { ui, clock, wait, down, drag, up, rests, finish, hits } = await setup($, on)
  const { sky, spot, place, row } = await openWindow($)
  await finish('answer')
  const last = await row('TurnDuration', 'new', { word: 'Baked', durationMs: 3000 })
  await wait(5000)
  await down()
  await ui.setBeneath(marks(0))
  await drag(-20, -12)
  await wait(900)
  await up(-20, -12) // it drops from up there
  await clock.advance(200)
  const falling = (await spot(last))!
  // Around it the region is blank, but never empty. What shows through would blink.
  const cells = (await last.findAll({ in: 'flight', type: 'Text' })).filter(({ props }) => !props.backgroundColor).map(({ text }) => text)
  expect(cells.some(text => /^⠀+$/.test(text))).toBe(true)
  expect(cells.join('')).not.toContain(' ')
  await last.pointer({ type: 'down', button: 'left', x: 4, y: 1 }, { in: 'flight' })
  await wait(500)
  expect((await spot(last))![1]).toBeLessThanOrEqual(falling[1] + 2) // got it
  const { left, top } = (await last.find({ key: 'flight' }))!.props.props as { left: number, top: number }
  await last.pointer({ type: 'move', button: 'left', x: 40 - left, y: 5 - top }, { in: 'flight' })
  await wait(900)
  expect(await spot(last)).toEqual([36, 5 - 22])
  await wait(3000)
  expect(await spot(last)).toEqual([36, 5 - 22]) // for as long as the button is down
  await last.pointer({ type: 'up', button: 'left', x: 4, y: 0 }, { in: 'flight' })
  for (let t = 0; t < 8000 && !await rests(); t += 100) await wait(100)
  expect(await rests()).toBe(true)
  expect(await place()).toBeUndefined()
  expect(hits).toEqual([])
  expect(await sky.find({ key: 'flight' })).toBeUndefined()
})

test('grabbing the mascot never raises the whip, letting go without a pull does', async ($, on) => {
  const { ui, see, wait, down, up, drag, hits } = await setup($, on)
  const { sky } = await openWindow($)
  await down()
  for (let t = 0; t < 1500; t += 50) { // take your time
    expect(await see(/O o O|>███</)).toBeUndefined()
    await wait(50)
  }
  await drag(24)
  await wait(cycle)
  expect(await ui.find({ in: 'pet', type: 'Text' })).toBeUndefined() // up in the air
  await up(24)
  for (let t = 0; t < 6000; t += FRAME_MS) { await wait(FRAME_MS); await sky.advance(FRAME_MS) } // home again
  expect(hits).toEqual([])
  await down()
  await wait(300)
  expect(hits).toEqual([])
  await up()
  await wait(700)
  expect(hits).toHaveLength(1)
})

test('a full mascot is just as full in the hand', async ($, on) => {
  const { until, down, drag, rests } = await setup($, on)
  const { sky } = await openWindow($)
  for (let i = 0; i < 4; i++) { await down('right'); await until(/NOM NOM/, 3000); await until(rests, 4000) }
  await down()
  await drag(10)
  expect(await sky.find({ in: 'flight', type: 'Text', text: /▟███████▙/ })).toBeDefined()
  expect(await sky.find({ in: 'flight', type: 'Text', text: slim })).toBeUndefined()
})

test('a mascot in pieces cannot be picked up', async ($, on) => {
  const { until, down, drag, up, rests } = await setup($, on)
  const { place } = await openWindow($)
  for (let i = 0; i < 4; i++) { await down('right'); await until(/NOM NOM/, 3000); await until(rests, 4000) }
  await down('right')
  await until(boom, 9000)
  await down()
  await drag(10)
  await drag(2)
  expect(await place()).toBeUndefined()
  await up(2)
  await until(/MISSED ME|RESPAWNED|FROM BACKUP/, 9000)
  await until(rests, 4000)
})

test('without a layer over the window a pull does nothing at all', async ($, on) => {
  const { wait, down, up, drag, hits, rests } = await setup($, on)
  await down()
  await drag(10, -3)
  await wait(700)
  await up(10, -3)
  await wait(cycle)
  expect(hits).toEqual([])
  expect(await rests()).toBe(true)
})

test('a wobble during a press is still a click, and a hit cannot be taken back', async ($, on) => {
  const { wait, down, up, drag, hits } = await setup($, on)
  const { place } = await openWindow($)
  await down()
  await drag(28)
  await up(28)
  await wait(700)
  expect(hits).toHaveLength(1)
  await down()
  await drag(20)
  await wait(100)
  expect(await place()).toBeUndefined()
  await wait(cycle)
  expect(hits).toHaveLength(1)
})
