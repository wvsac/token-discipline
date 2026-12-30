import type { Elements, EngineInterface, On, SessionState, Timer } from 'claude-code'
import {
  ACTOR, FRAME_COUNT, FRAME_MS, IMPACT, LANE, SLIDE_END, foldOf, hasDesk, holdFrames,
  createActPicker, createCelebrationPicker, createIdlePicker, createScreamPicker, createStrikePicker, createWritingPicker,
  SCREAMS, type Chore, type Clip, type Mood, type Slide, type Strike,
} from './animation.ts'
import { actShot, cues, stroke, type ActName } from './acts.ts'
import { mindShift } from './minds.ts'
import { play } from './audio.ts'
import { rest, type Belly, type Cue, type Look } from './actor.ts'
import { isBegging, nextIdlePhase } from './idle.ts'
import { LAST_PAUSE, copyEnd, isStoryStart, nextCopyStart, nextWorkPhase, resumeWorkPhase, startWorkPhase } from './work.ts'
import { change as edited, defaults, preferences, savePreferences } from './settings.ts'
import { STEP_MS, grab, pull, release, soar, type Flight, type Spot, type Still } from './flight.ts'
import { GAUGE, mark } from './gauge.ts'
import { draw } from './view.ts'
import { GAP, WIDE, isCompact } from './frame.ts'
import { blink, type Shot } from './sprites.ts'

// Shorter insertions without a key are bursts of typing, not deliveries.
const CRATE = 8
// The hit in a row that breaks the camel's back.
const PATIENCE = 6
// The cookie in the belly that is one too many, and how long it takes to digest one.
const ENOUGH = 5
const DIGESTION = 20000
// Percent of a usage limit that leave next to nothing.
const PENNILESS = 85
// One crack in so many ends in a scream.
const RARE = 15
// A turn that Claude has worked on for so long is a long one.
const MARATHON = 10 * 60000

let prefs = defaults
let ready = false
let entrance: { name: ActName, phase?: number } | undefined = { name: 'arrive' }
let visible = false
let floating = false
let session: SessionState = { status: 'idle' }
let working = false
let result: { mood: 'done' | 'error', start: number } | undefined
let nextCelebration = createCelebrationPicker()
let nextSkit = createIdlePicker()
let nextWriting = createWritingPicker()
// The kind of work on show, the one the spinner names by now, and a request
// that nobody has read yet.
let chore: Chore = 'busy'
let calling: Chore = 'busy'
let isUnread = false
let isOpening = false
// The MCP server on the line that says so, and the one the mascot talks to.
let dialed = ''
let callee = ''
let phase = 0
let lastWorkPhase: number | undefined
let copyStart = -1
let copy: { phase: number, target: number, pending: boolean, pause: number } | undefined
let typed = 0
let isHot = false
let cooling: Timer | undefined
let wiped = 0
// A short scene over whatever else is going on.
let act: { name: ActName, phase: number } | undefined
let nextAct = createActPicker()
let slide: Slide | undefined
// The mascot away from its corner, what there is to see of it until the next
// step, and the window it moves in.
let flight: Flight | undefined
let holder: 'pet' | 'flight' = 'pet' // the drawing that hears the hand
let stills: Still[] = []
let beat = 0
let flying: Timer | undefined
let sky: { columns: number, rows: number } | undefined
let floor = 0
// Somebody has a grip on it. The rows of the conversation cover each other from
// the last one up, so it takes the last one to draw over them all: the line with
// the spinner, the line that closed the turn or a row of our own. Then the float
// tells how high above the floor that is.
let isGripped = false
let depth: number | undefined
// Steps for which the marks that tell it may be hidden by the mascot itself.
let cover = 0
let closing = ''
let isClosing = false
const closed = new Set<string>()
let own = ''
let owns = 0
let grudge = 0
let calming: Timer | undefined
let cookies = 0
let digesting: Timer | undefined
let away = false
let slacking = false
let hasCalled = false
let news: 'report' | 'sorry' | 'finale' | undefined
let drift: Timer | undefined
let pressed = false
let isBroke = false
let payday: Timer | undefined
const helpers = new Set<string>()
// Messages in the tray, and how long Claude has waited for you in this turn.
let memos = 0
let waited = 0
let askedAt: number | undefined
let look: Look | undefined
let watching = false
let pointerFailed = false
// You have sent something, and there is no answer below it yet.
let isSent = false
let strike: Strike | undefined
let nextStrike = createStrikePicker()
let screams = SCREAMS
let nextScream = createScreamPicker()
let tick: Timer | undefined
let clearResult: Timer | undefined
let audioWarning = false
let storeWarning = false

function mood(): Mood {
  if (session.status === 'waiting') return session.waitingFor === 'permission prompt' ? 'permission' : 'waiting'
  if (pressed) return 'press'
  if (result) return result.mood
  if (slacking) return 'slack'
  if (session.status !== 'busy' && !working) return 'idle'
  return helpers.size ? 'crew' : chore
}
// mcp__figma__get, mcp__claude_ai_Atlassian__search, mcp__plugin_linear_linear__list
const serverOf = (tool: string) =>
  tool.split('__')[1]!.replace(/^(claude_ai|plugin_[^_]+)_/, '').replace(/[_-]+/g, ' ').toUpperCase()
const isChore = (state: Mood): state is Chore => ['busy', 'type', 'read', 'think', 'run', 'phone'].includes(state)

function pose(): Cue {
  if (flight) return { mood: 'held', phase: 0 }
  if (act) return { mood: 'act', phase: act.phase }
  if (copy) {
    const zeal = wiped > 4 ? 'wipe' : isHot ? 'hot' : undefined
    return { mood: 'copy', phase: copy.phase, pause: copy.pause, ...(zeal ? { zeal } : {}) }
  }
  const state = mood()
  return { mood: state, phase, ...(state === 'crew' ? { helpers: helpers.size } : state === 'phone' ? { callee } : {}) }
}

// Screams of your own, cut by scripts/own-screams.mjs. Git ignores them.
async function ownScreams($: EngineInterface): Promise<readonly Clip[]> {
  const files = await $.fs.list($.plugin.root + '/assets/local').catch(() => [])
  const clips = files.filter(file => file.kind === 'file' && file.name.endsWith('.wav'))
    // Mono, 24 kHz, 16 bits. That makes 48 bytes to the millisecond.
    .map(({ name, size }) => ({ voice: 'local/' + name.slice(0, -4), ms: (size - 44) / 48 }))
  return clips.length ? clips : SCREAMS
}

function warnStore($: EngineInterface) {
  if (!storeWarning) $.ui.toast('Token Discipline could not save or load local data. Changes may be session-only.')
  storeWarning = true
}

// A clip that starts late is worse than none.
function sound($: EngineInterface, voice: string, isCurrent: () => boolean) {
  const { volume } = prefs
  if (prefs.muted || !volume) return
  void play($, voice, volume, () => isCurrent() && !prefs.muted && prefs.volume === volume).catch(() => {
    if (!audioWarning) $.ui.toast('Token Discipline is silent. Check your audio output or use /whip mute.')
    audioWarning = true
  })
}

function impact($: EngineInterface, hit: Strike) {
  grudge++
  calming?.cancel()
  calming = $.clock.after(6000, () => { grudge = 0 })
  sound($, hit.voice, () => strike === hit && hit.frame <= IMPACT + 4)
}

function stopTick() {
  tick?.cancel()
  tick = undefined
}

// One timer advances whichever animation is visible.
// Redrawing (e.g. after a resize) never advances a frame or plays a sound.
function schedule($: EngineInterface) {
  if (tick || !visible || !prefs.enabled || flight) return
  // BesidePrompt coalesces host renders at about 100 ms. Step two frames
  // at a time there so the impact is always drawn on its audio tick.
  const step = floating ? 2 : 1
  const frames = strike ? Math.max(step, holdFrames(strike, hasDesk(pose()))) : step
  const pace = rest(pose()).delay, isQuick = pace === FRAME_MS
  const delay = strike || slide ? FRAME_MS * frames
    : copy?.pending && !act ? 90 : isQuick ? FRAME_MS * step : pace
  if (!delay) return
  tick = $.clock.after(delay, () => {
    tick = undefined
    if (strike) {
      strike.frame += frames
      if (strike.frame === IMPACT) {
        impact($, strike)
        if (strike.sequel !== undefined) act = { name: 'scream', phase: strike.sequel }
      }
      if (strike.frame >= FRAME_COUNT) recover()
    } else if (slide) {
      slide = { ...slide, frame: slide.frame + frames }
      if (slide.frame > SLIDE_END) {
        slide = undefined
        // Pulling up the desk took the place of the first pause at it.
        if (hasDesk(pose())) advance($)
      }
    } else {
      advance($)
      if (isQuick && floating) advance($)
    }
    $.ui.invalidate('ui.render')
    schedule($)
  })
}

// Move whichever scene is on stage to its next pose.
function advance($: EngineInterface) {
  if (act) {
    const { name } = act, { next } = actShot(act.phase)
    shift(() => { act = next !== undefined ? { name, phase: next } : sequel(name) })
  } else if (copy) {
    if (copy.pending) {
      copy.phase = copy.target === copyStart ? 0 : copy.target * 2 - 1
      copy.pending = false
      copy.pause = 0
    } else if (copy.phase % 2) copy.phase++
    else if (copy.pause < LAST_PAUSE) copy.pause++
    else shift(() => { copy = undefined })
  } else {
    const state = mood(), shot = rest(pose())
    if (isChore(state)) return work(state, shot)
    switch (state) {
      case 'idle':
        if (phase === 1) void slipOut($).catch(() => {}) // no store, no escape
        phase = phase === 1 ? nextSkit(isBroke) : nextIdlePhase(phase)
        break
      case 'slack':
      case 'press': phase = actShot(phase).next ?? phase; break
      default: phase++
    }
  }
}

function work(state: Chore, shot: Shot) {
  const next = state === 'busy' ? nextWorkPhase(phase) : actShot(phase).next
  const isOver = next === undefined || state === 'busy' && isStoryStart(next)
  // A new kind of work waits for the end of a scene, a blink or an empty line.
  // The blink that opens a scene doesn't count, so each one stays for a while.
  const isSeam = isOver || (state === 'busy' ? !shot.work!.code : !isOpening && shot.sprite.includes(blink))
  isOpening = false
  const wanted = isUnread ? 'read' : calling
  const suits = chore === wanted && (chore !== 'phone' || callee === dialed) || wanted === 'busy' && chore === 'type'
  if (!isSeam || suits && !isOver) phase = next!
  else shift(() => {
    if (state === 'phone') act = { name: 'hangup', phase: nextAct.hangup() }
    takeUp()
    if (chore === 'busy') chore = nextWriting()
    // The same again, but in another scene.
    if (chore === state) phase = state === 'busy' ? next! : nextAct[state]()
  })
  if (mood() === 'busy') lastWorkPhase = phase
}

function recover() {
  shift(() => {
    strike = undefined
    act ??= protest() ?? (mood() === 'idle' ? { name: 'settle', phase: cues.settle[0]! + 1 } : undefined)
  })
  if (mood() === 'idle') phase = 0
}

// What an act leads to once it is over.
function sequel(name: ActName): typeof act {
  if (name === 'scream') return protest()
  if (name === 'cookie' && cookies >= ENOUGH) return { name: 'burst', phase: nextAct.burst() }
  if (name !== 'burst') return
  cookies = 0
  return { name: 'reborn', phase: nextAct.reborn() }
}

function protest() {
  if (grudge < PATIENCE || session.status === 'waiting') return
  grudge = 0
  return { name: 'picket' as const, phase: nextAct.picket() }
}

// Coming on stage, to its senses and to rest give way to anything.
const isPlaying = () => act !== undefined && !['settle', 'arrive', 'amnesia', 'morning'].includes(act.name)

// Too loud to listen, or in pieces.
const isOut = () => act !== undefined && ['scream', 'burst', 'reborn'].includes(act.name)

// Every change of scene passes through here. The desk slides in when the
// new scene needs it and out when it doesn't, from wherever it stands.
function shift(edit: () => void) {
  const from = pose(), before = mood(), ending = result, last = act?.name
  const isAtDesk = slide ? foldOf(slide) < 4 : hasDesk(from)
  edit()
  if (mood() !== before || result !== ending) enterMood(before, isAtDesk)
  if (!isPlaying() && mood() !== 'idle') act = undefined // no time for that now
  if (act?.name === 'exit' && (isChore(mood()) || mood() === 'crew')) act = excuse()
  let to = pose()
  const isOver = to.mood === 'idle' && from.mood !== 'idle'
  if (isOver) phase = 0
  if (strike || flight || !visible || to.mood === 'permission' || to.mood === 'waiting') slide = undefined
  else if (hasDesk(from) !== hasDesk(to)) {
    const fold = slide ? foldOf(slide) : hasDesk(from) ? 0 : SLIDE_END
    slide = hasDesk(to) ? { frame: Math.max(1, SLIDE_END - fold) } : { frame: Math.max(1, fold), from }
  } else if (isOver && !slide && last !== 'settle') {
    // Come to rest on a blink, with raised paws lowered first.
    act = { name: 'settle', phase: cues.settle[0]! + Number(!rest(from).sprite[0].startsWith('▗')) }
  }
  to = pose()
  // An in-flight strike owns its timer through impact and recovery.
  if (!strike && (to.mood !== from.mood || to.phase !== from.phase)) stopTick()
}

function change($: EngineInterface, edit: () => void) {
  shift(edit)
  if (!visible) return
  schedule($)
  $.ui.invalidate('ui.render')
}

// Some things happen once a day and in one window only. The first to ask gets it.
async function claim($: EngineInterface, key: string, day: string) {
  const held = await $.store.get(key, { isVersioned: true })
  return held.value !== day && (await $.store.set(key, day, { ifVersion: held.version })).isSet
}

// On weekdays between five and six the mascot tries to slip out of the office.
let lastEscape = ''
async function slipOut($: EngineInterface) {
  const now = new Date(await $.clock.now()), today = now.toDateString()
  if (today === lastEscape || now.getHours() !== 17 || now.getDay() % 6 === 0) return
  const isFree = () => !act && !copy && !strike && mood() === 'idle'
  if (!isFree()) return // the next blink will do
  if (await claim($, 'left', today) && isFree()) perform($, 'exit', cues.exit[Number(now.getDay() === 5)])
  lastEscape = today
}

// And on weekday mornings it comes in with a hat and a yawn.
async function morning($: EngineInterface) {
  const now = new Date(await $.clock.now()), hour = now.getHours()
  if (hour < 6 || hour > 11 || now.getDay() % 6 === 0 || !await claim($, 'came', now.toDateString())) return
  return { name: 'morning' as const, phase: cues.morning[Number(now.getDay() === 1)] }
}

// Caught on the stairs, or called back from home.
function excuse(): { name: ActName, phase: number } {
  const name = actShot(act!.phase).delay ? 'busted' : 'back'
  return { name, phase: nextAct[name]() }
}
function catchOut($: EngineInterface) {
  if (act?.name !== 'exit') return false
  const { name, phase } = excuse()
  if (name === 'busted') perform($, name, phase)
  // It may well be the next day by now.
  else void morning($).catch(() => undefined).then(scene => { if (act?.name === 'exit') perform($, scene?.name ?? name, scene?.phase ?? phase) })
  return true
}

// Put an act on over whatever else is going on.
function perform($: EngineInterface, name: ActName, at = nextAct[name]()) {
  if (!ready || !visible || !prefs.enabled || strike || flight || isOut()) return
  change($, () => {
    copy = undefined
    act = { name, phase: at }
  })
}

// Thirty letters within seven seconds set the keys on fire. That is brisk
// typing, some 50 words a minute, kept up for a whole sentence. A short stop
// between two words doesn't put it out, a second and a half without a key does.
function warm($: EngineInterface, letters: number) {
  typed += letters
  isHot ||= typed >= 30
  $.clock.after(7000, () => { typed -= letters })
  cooling?.cancel()
  cooling = $.clock.after(1500, () => { isHot = false })
}

function imitate($: EngineInterface, erase: boolean, letters: number) {
  if (catchOut($)) return
  if (!ready || !visible || !prefs.enabled || strike || flight || isPlaying() || session.status === 'waiting') return
  if (result) shift(forgetResult)
  if (!copy) {
    copyStart = nextCopyStart(copyStart)
    wiped = 0
    change($, () => {
      act = undefined
      copy = { phase: 0, target: copyStart, pending: false, pause: 0 }
    })
  }
  if (erase) wiped++
  else {
    wiped = 0
    warm($, letters)
  }
  if (erase && copy!.target === copyStart) {
    // Nothing left to rub out. Start at the end of another phrase.
    copyStart = nextCopyStart(copyStart)
    copy!.target = copyEnd(copyStart)
  }
  copy!.target += erase ? -1 : 1
  // Rapid edits share a single pending beat. Don't queue or replay input.
  if (copy!.pending) return
  copy!.pending = true
  if (slide) return // the desk arrives on this beat
  stopTick()
  schedule($)
}

function stopWatching() {
  watching = false
  look = undefined
}

function stopSlacking() {
  drift?.cancel()
  drift = undefined
  away = slacking = false
}

function deliver($: EngineInterface) {
  if (catchOut($)) return
  if (!isPlaying() && session.status !== 'waiting') perform($, 'crate')
}

function pause() {
  visible = false
  copy = undefined
  strike = undefined
  act = undefined
  slide = undefined
  ground()
  phase = 0
  stopWatching()
  stopSlacking()
  stopTick()
}

// The terminal has one word for waiting and for writing. So every request is
// read first, for a page, and then the spinner has its say.
function takeUp() {
  chore = isUnread ? 'read' : calling
  isUnread = false
  callee = dialed
}

function enterMood(before: Mood = 'idle', isAtDesk = false) {
  copy = undefined
  isOpening = true
  const isAtWork = isChore(before)
  if (!isAtWork && isChore(mood())) takeUp()
  const state = mood()
  phase = state === 'busy' ? isAtWork && lastWorkPhase !== undefined ? resumeWorkPhase(lastWorkPhase) : startWorkPhase(lastWorkPhase)
    : state === 'done' ? result!.start
    : state in nextAct ? nextAct[state as ActName]() : 0
  // Read right there if the desk is out already, and from paper otherwise.
  if (state === 'read' && hasDesk({ mood: state, phase }) !== isAtDesk) phase = nextAct.read()
  if (state === 'busy') lastWorkPhase = phase
}

function whip($: EngineInterface) {
  if (!prefs.enabled) return $.ui.toast('The mascot is off duty. Try /whip on.')
  if (!visible) return $.ui.toast('Show the mascot to use the whip.')
  if (strike || flight || isOut() || catchOut($)) return // no queue, no overlap
  if (act?.name === 'picket') return perform($, 'picket', nextAct.nope())
  stopTick()
  const hit: Strike = strike = { ...nextStrike(), from: pose() }
  if (act?.name === 'cookie' || act?.name === 'purr') Object.assign(hit, nextScream()) // betrayed!
  // The clock makes a fair die, and one that a test can load.
  else void $.clock.now().then(now => {
    if (strike === hit && hit.frame < IMPACT && now % RARE === 7) Object.assign(hit, nextScream())
  }, () => {})
  copy = undefined
  act = undefined
  slide = undefined
  stopWatching()
  $.ui.invalidate('ui.render')
  schedule($)
}

function treat($: EngineInterface) {
  if (!prefs.enabled) return $.ui.toast('The mascot is off duty. Try /whip on.')
  if (!visible) return $.ui.toast('Show the mascot to hand out a cookie.')
  if (strike || flight || isOut() || act?.name === 'cookie' || catchOut($)) return // one at a time
  grudge = 0
  const on = pose(), isAlms = on.mood === 'idle' && isBegging(on.phase)
  perform($, 'cookie', ++cookies >= ENOUGH - 1 ? nextAct.full() : isAlms ? nextAct.alms() : undefined)
  digest($)
}

function digest($: EngineInterface) {
  digesting?.cancel()
  digesting = $.clock.after(DIGESTION, () => {
    if (cookies) change($, () => { cookies-- })
    if (cookies) digest($)
  })
}

// A cookie goes to the belly once it is eaten.
function belly(): Belly {
  const eaten = cookies - Number(act?.name === 'cookie')
  return eaten > 3 ? 2 : eaten > 1 ? 1 : 0
}

// Money is short while any limit is nearly spent, until the last of those
// has reset. Begging joins the idle skits for as long.
async function budget($: EngineInterface, limits: readonly { percentUsed: number, resetsAt?: string }[]) {
  const spent = limits.filter(limit => limit.percentUsed >= PENNILESS)
  payday?.cancel()
  payday = undefined
  settleUp($, spent.length > 0)
  const reset = Math.max(...spent.map(limit => Date.parse(limit.resetsAt ?? '')))
  if (!(reset > 0)) return
  const wait = reset - await $.clock.now()
  if (isBroke) payday = $.clock.after(Math.max(0, wait), () => settleUp($, false))
}

function settleUp($: EngineInterface, isShort: boolean) {
  const isPayday = isBroke && !isShort
  isBroke = isShort
  if (isPayday && !isPlaying() && mood() === 'idle') perform($, 'rich')
}

function pet($: EngineInterface, toRight: boolean) {
  if (act?.name === 'cookie' || catchOut($)) return
  grudge = 0
  perform($, 'purr', stroke(act?.name === 'purr' ? act.phase : undefined, toRight))
}

const home = () => ({ x: sky!.columns - 1 - ACTOR, y: floor - 3 })

// Carrying takes a layer over the whole window, which not every host has. The hand
// is at a cell of the window.
function carry($: EngineInterface, hand: Spot) {
  if (!flight) {
    if (!sky || !visible || strike || isOut() || catchOut($)) return
    change($, () => {
      flight = grab(home())
      act = undefined
      copy = undefined
    })
    if (!perch()) void $.ui.place({ id: own = 'perch-' + ++owns }).catch(() => {}) // no row, no view from above
    wing($)
  }
  // Hold it by the scruff, never out of the window or down behind the prompt.
  const { columns } = sky!, within = (value: number, most: number) => Math.max(0, Math.min(most, value))
  flight = pull(flight!, { x: within(hand.x - 4, columns - ACTOR), y: within(hand.y, home().y) })
}

function letGo() {
  if (flight?.stage === 'hand') flight = release(flight)
  isGripped = flight !== undefined
}

function wing($: EngineInterface) {
  if (flight?.stage === 'home') return change($, ground)
  const next = soar(flight!, sky!.columns - ACTOR, home(), belly())
  flight = next.flight
  stills = next.stills
  cover = stills.some(({ x, y }) => x + ACTOR > sky!.columns - 1 - GAUGE && y + 3 > floor - 3) ? 4 : Math.max(0, cover - 1)
  beat++
  $.ui.invalidate('ui.render')
  flying = $.clock.after(STEP_MS, () => wing($))
}

function ground() {
  flying?.cancel()
  flying = undefined
  flight = undefined
  depth = undefined
  cover = 0
  isGripped = false
}

// The last row of the conversation, as far as anybody knows.
const perch = () => session.status === 'busy' || working ? 'spinner' : closing || own

type Kit = Pick<Elements['terminal'], 'Box' | 'Text' | 'Client'>
// The layer with the mascot, for a tree that starts at the given row of the window.
function layer({ Box, Client }: Kit, row: number) {
  const words = stills.flatMap(({ say }) => say ? [say] : [])
  const left = Math.min(...stills.map(({ x }) => x), ...words.map(({ x }) => x)), top = Math.min(...stills.map(({ y }) => y))
  const width = Math.max(...stills.map(({ x }) => x + ACTOR), ...words.map(({ x, text }) => x + text.length)) - left
  const height = Math.max(...stills.map(({ y }) => y)) + 3 - top
  return Box({ position: 'absolute', left, top: top - row, width, height, children: [
    Client({ key: 'flight', module: './airborne.ts', width, height, props: { beat, left, top, width, height, stills, isHeld: flight?.stage === 'hand' && holder === 'flight' } })] })
}

function hang<T>(kit: Kit, line: T) {
  const { columns, rows } = sky!, { Box, Text } = kit
  return Box({ children: [line as never,
    Box({ position: 'absolute', left: columns - 1 - GAUGE, top: 0, width: GAUGE, height: rows, flexDirection: 'column',
      children: Array.from({ length: rows }, (_, row) => mark(row)).map(({ indent, text }) => Box({ marginLeft: indent, children: [Text({ children: [text] })] })) }),
    ...(flight && depth !== undefined ? [layer(kit, floor - 1 - depth)] : [])] })
}

// The boss has switched windows. Wait a moment, then relax.
function leave($: EngineInterface) {
  if (away) return
  away = true
  drift = $.clock.after(4000, () => {
    drift = undefined
    change($, () => { slacking = true })
  })
  $.ui.invalidate('ui.render')
}

function comeBack($: EngineInterface) {
  const isCaught = pose().mood === 'slack' && !strike
  change($, () => {
    stopSlacking()
    const name = news && mood() === 'idle' && !strike && !isPlaying() ? news : isCaught ? 'caught' : undefined
    if (name) act = { name, phase: nextAct[name]() }
    news = undefined
    hasCalled = false
  })
}

// Something waits for the boss, who is in another window. Call once and leave
// it at that until the next absence.
function call($: EngineInterface) {
  if (!ready || !prefs.enabled || !prefs.call || !away || hasCalled) return
  hasCalled = true
  sound($, 'yoohoo', () => away)
}

function summary() {
  return ['Mascot ' + (prefs.enabled ? 'on' : 'off'),
    (prefs.muted ? 'muted ' : 'volume ') + prefs.volume + '%', ...(prefs.call ? [] : ['no calls']),
    floating ? 'click or /whip' : 'panel key ' + prefs.key].join(' · ')
}

function show(isWorking: boolean) {
  if (visible) {
    if (working !== isWorking) shift(() => { working = isWorking })
    return
  }
  working = isWorking
  enterMood()
  visible = true
  // Claude Code has just started, or forgotten everything. Unless there is work
  // already, that calls for a scene.
  if (entrance && mood() === 'idle') act = { name: entrance.name, phase: entrance.phase ?? nextAct[entrance.name]() }
  entrance = undefined
}

function forgetResult() {
  result = undefined
  clearResult?.cancel()
  clearResult = undefined
}

// The part of the drawing both layouts share, as plain data.
function scenery() {
  return { ...pose(), belly: belly(), silent: prefs.muted || !prefs.volume,
    ...(strike ? { strike: { ...strike } } : {}), ...(slide ? { slide } : {}) }
}

// How many columns of its corner should be free of text. What lasts a moment is
// worth covering some, and that is every act but the blink between two scenes.
function room() {
  if (strike || act && act.name !== 'settle') return 0
  return slide || !act && pose().mood !== 'idle' ? WIDE : GAP + ACTOR
}

export function register(on: On) {
  on('session.start', async ($, e, next) => {
    if (!e.isInteractive || e.surface !== 'terminal') return next(e)
    await $.command.register({
      name: 'whip', description: 'Crack the whip or configure the terminal mascot',
      argumentHint: '[on|off|mute|unmute|volume 0-100|call on|off|key a-z|status|help]',
      immediate: true, isTerminalOnly: true,
    })
    await $.command.register({
      name: 'cookie', description: 'Give the terminal mascot a cookie', immediate: true, isTerminalOnly: true,
    })
    const info = await $.session.info().catch(() => undefined)
    session = info?.state ?? session
    nextScream = createScreamPicker(Math.random, screams = await ownScreams($))
    try {
      prefs = preferences(await $.store.get('preferences'))
      // Remove only the obsolete tally from older installs, once.
      if ((await $.store.keys()).includes('count')) await $.store.delete('count')
      if (entrance?.name === 'arrive') entrance = await morning($) ?? entrance
    } catch { warnStore($) }
    ready = true
    $.ui.invalidate('ui.render')
    return next(e)
  })

  // Forward the original edit immediately. Use only its numeric range, its
  // length and whether one key made it. Never inspect the draft.
  on('prompt.edit', { origin: { kind: 'composer' } }, ($, e, next) => {
    const forwarded = next(e)
    const { length } = e.inputText
    if (!e.key && length >= CRATE) deliver($)
    else if (e.start !== e.end || e.start === e.cursor) imitate($, e.start !== e.end, length)
    return forwarded
  })

  // Claude Code folds a long paste into a label such as [Pasted text #1] and
  // reports that as a change of its own. Look for the closing bracket at the
  // caret and at nothing else.
  on('prompt.change', { origin: { kind: 'engine' } }, ($, e, next) => {
    if (e.text[e.cursor - 1] === ']') deliver($)
    return next(e)
  })

  // Enter empties the box just before the work begins. Clear the monitor, but
  // keep the desk out for it.
  on('prompt.change', { origin: { kind: 'clear' } }, ($, e, next) => {
    closing = own = ''
    change($, () => {
      isSent = true
      if (copy) copy = { phase: 0, target: copyStart, pending: false, pause: LAST_PAUSE }
    })
    return next(e)
  })

  on('command.run', { command: 'whip' }, async ($, e) => {
    const args = e.args.trim().toLowerCase()
    if (!args) whip($)
    else if (args === 'status') $.ui.toast(summary())
    else {
      const updated = edited(args, prefs)
      if (updated) {
        prefs = { ...prefs, ...updated }
        if (!prefs.enabled) pause()
        $.ui.invalidate('ui.render')
        $.ui.toast(summary())
        try {
          await savePreferences($, updated)
        } catch { warnStore($) }
      } else {
        $.ui.toast('/whip · on/off/toggle · mute/unmute · volume 0–100 · call on/off · key a–z · status', { timeoutMs: 6500 })
      }
    }
    return {} // no command text or hidden notes for the model
  })

  on('command.run', { command: 'cookie' }, $ => {
    treat($)
    return {}
  })

  // The host adds a collapse mark to any nonempty AbovePrompt band.
  // Fullscreen lets a zero-width cell float above the prompt instead.
  on('ui.render', { component: 'BesidePrompt' }, ($, e, next) => {
    if (e.surface !== 'terminal' || !ready || !prefs.enabled) return next(e)
    const { floatColumns, floatRows, isWorking, view } = e.props
    if (floatColumns < 6 || floatRows < 1) {
      pause()
      return next(e)
    }
    floating = true
    show(isWorking)
    schedule($)
    const columns = Math.min(ACTOR + GAP + LANE, floatColumns - 1)
    const rows = isCompact(columns, floatRows) || (e.viewport?.rows ?? 24) < 16 ? 1 : 3
    const { Box, Client } = $.ui.resolve(e)
    return Box({ width: 0, height: 0, children: [
      Box({ position: 'absolute', anchor: 'above', right: 1, width: columns, height: rows, children: [
        Client({ key: 'pet', module: './pet.ts', width: columns, height: rows,
          props: { columns, rows, room: room(), away, isHeld: flight?.stage === 'hand' && holder === 'pet', isAway: flight !== undefined, isGripped, isCovered: cover > 0, sent: isSent && !view.isScrolledBack, ...scenery() } }),
      ] }),
    ] })
  })

  on('ui.message', { component: 'BesidePrompt', element: 'pet' }, ($, e) => {
    if (!floating || e.surface !== 'terminal') return {}
    if (e.data && typeof e.data === 'object') {
      const { x, y, depth: seen } = e.data as { x?: number, y?: number, depth: number | null }
      depth = isGripped ? seen ?? undefined : undefined
      // The float ends one column from the right, right above the prompt.
      if (sky && x !== undefined && y !== undefined) {
        holder = 'pet'
        carry($, { x: sky.columns - 1 + x, y: floor + y })
      }
    }
    switch (e.data) {
      case 'grab':
        isGripped = sky !== undefined
        $.ui.invalidate('ui.render')
        break
      case 'strike':
        isGripped = false
        whip($)
        break
      case 'cookie': treat($); break
      case 'left':
      case 'right': pet($, e.data === 'right'); break
      case 'drop': letGo(); break
      case 'away': leave($); break
      case 'back': comeBack($); break
    }
    return {}
  })

  // The layer over the conversation hangs on whichever row is the last one.
  on('ui.render', { component: 'TurnDuration' }, async ($, e, next) => {
    if (isClosing && !closed.has(e.requestId)) {
      closing = e.requestId
      isClosing = false
    }
    closed.add(e.requestId)
    const line = await next(e)
    return e.surface === 'terminal' && isGripped && perch() === e.requestId ? hang($.ui.resolve(e), line) : line
  })
  on('ui.render', { component: 'Placed' }, ($, e, next) => {
    if (e.surface !== 'terminal' || e.props.plugin !== $.plugin.name) return next(e)
    const kit = $.ui.resolve(e)
    return isGripped && perch() === e.props.id ? hang(kit, kit.Box({ height: 1, children: [] })) : kit.Box({ height: 0, children: [] })
  })

  // Caught on the fly, by the drawing itself.
  on('ui.message', { element: 'flight' }, ($, e) => {
    if (e.data === 'drop') letGo()
    else if (flight) {
      holder = 'flight'
      carry($, e.data as Spot)
    }
    return {}
  })

  // Until that is found, and where it can't be, the mascot flies under the text.
  on('ui.render', { component: 'Underlay' }, ($, e, next) => {
    if (e.surface !== 'terminal') return next(e)
    sky = { columns: e.props.columns, rows: e.props.rows }
    if (!flight || depth !== undefined) return next(e)
    const kit = $.ui.resolve(e)
    return kit.Box({ children: [layer(kit, 0)] })
  })

  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => {
    if (e.surface !== 'terminal' || !ready) return next(e)
    const { hasSurvey, isCollapsed, isWorking, bodyColumns, maxRows } = e.props
    if (e.viewport?.isFullscreen) {
      // Half the window at most belongs to the prompt and what sits on it.
      // The rows it leaves tell where the transcript ends.
      floor = Math.ceil(e.viewport.rows / 2) + maxRows
      if (hasSurvey || isCollapsed) pause()
      return next(e)
    }
    floating = false
    ground()
    if (!prefs.enabled || hasSurvey || bodyColumns < 5 || maxRows < 1) {
      pause()
      return next(e)
    }
    const rows = (e.viewport?.rows ?? 24) < 16 ? 1 : maxRows
    if (isCollapsed) pause()
    else {
      show(isWorking)
      if (!pointerFailed && !strike && !isPlaying() && !isCompact(bodyColumns, rows) && (isChore(mood()) || ['idle', 'slack'].includes(mood()))) {
        watching = true
      } else stopWatching()
      schedule($)
    }
    return draw($.ui.resolve(e), {
      columns: bodyColumns, rows, watching, away, look, ...scenery(), prefs,
      onPress: () => whip($),
    })
  })

  // The spinner tells reading a request from thinking, writing and running a
  // tool. It doesn't say which tool or on what, and nothing else is asked.
  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    const { mode } = e.props
    calling = mode === 'requesting' ? 'read' : mode === 'thinking' ? 'think' : mode !== 'tool-use' ? 'busy' : calling === 'phone' ? 'phone' : 'run'
    const line = await next(e)
    return e.surface === 'terminal' && isGripped && perch() === 'spinner' ? hang($.ui.resolve(e), line) : line
  })

  // The line that says "Calling figma…". Take the name of the server from it.
  // What the call is for and what comes of it is nobody's business here, so
  // that part of the event stays unread.
  const onCall = { component: 'ToolGroup', surface: 'terminal', props: { calls: { tool: /^mcp__/, isRunning: true } } } as const
  on('ui.render', onCall, ($, e, next) => {
    calling = 'phone'
    dialed = serverOf(e.props.calls.find(({ tool, isRunning }) => isRunning && tool.startsWith('mcp__'))!.tool)
    // No need to wait for a blink. The desk on its way out covers the change.
    if (isChore(mood()) && chore !== 'phone' && !copy) {
      change($, () => {
        isUnread = false
        takeUp()
      })
    }
    return next(e)
  })

  on('ui.message', { component: 'AbovePrompt', element: 'watch' }, ($, e) => {
    if (!watching || e.surface !== 'terminal') return {}
    switch (e.data) {
      case 'away': leave($); break
      case 'back': comeBack($); break
      case 'near':
      case 'far':
        look = e.data === 'near' ? -1 : undefined
        $.ui.invalidate('ui.render')
    }
    return {}
  })

  on('ui.fault', { element: 'watch' }, ($, e, next) => {
    pointerFailed = true
    stopWatching()
    return next(e)
  })

  // Typed over a running turn. That it is one more is all there is to know.
  on('prompt.submit', { origin: { kind: 'composer' } }, ($, e, next) => {
    if (e.turnId && !e.command && !e.isMeta) {
      memos = Math.min(memos + 1, cues.memo.length)
      if (!isPlaying() && session.status !== 'waiting') perform($, 'memo', cues.memo[memos - 1])
    }
    return next(e)
  })

  // Once for each /model, typed or picked, and never for a change by itself. The
  // picker is still on its way out, so give it a moment.
  on('classic.PostModelSwitch', ($, e, next) => {
    const name = ['command', 'picker'].includes(e.source) ? mindShift(e.from_model, e.to_model) : undefined
    if (name) $.clock.after(400, () => perform($, name))
    return next(e)
  })

  on('session.state', ($, e, next) => {
    void $.clock.now().then(now => {
      if (e.status === 'waiting') askedAt ??= now
      else if (askedAt !== undefined) {
        waited += now - askedAt
        askedAt = undefined
      }
    }, () => {})
    change($, () => {
      session = e
      if (e.status === 'busy') {
        forgetResult()
        news = undefined
      }
      if (e.status === 'waiting') act = undefined
      if (e.status === 'idle') {
        helpers.clear()
        memos = 0
        calling = 'busy'
        isUnread = false
      }
    })
    if (e.status === 'waiting') call($)
    return next(e)
  })

  on('turn.start', ($, e, next) => {
    const { agentId } = e
    if (agentId) change($, () => { helpers.add(agentId) })
    else {
      isUnread = isSent = true
      closing = own = ''
      memos = waited = 0
      // The work may have begun a moment ago. Nothing is typed yet, so the
      // request can take the place of the empty prompt.
      const now = pose()
      if (now.mood === 'busy' && !rest(now).work!.code) change($, takeUp)
    }
    return next(e)
  })

  on('turn.complete', ($, e, next) => {
    const { agentId } = e
    if (agentId) {
      const isManaging = pose().mood === 'crew'
      change($, () => {
        helpers.delete(agentId)
        if (isManaging && !helpers.size) act = { name: 'teamwork', phase: nextAct.teamwork() }
      })
      return next(e)
    }
    const isInterrupted = e.isAborted || e.reason === 'aborted'
    if (e.reason === 'answer') isSent = false
    isClosing = true
    const isMarathon = e.reason === 'answer' && e.durationMs - waited >= MARATHON
    if (away && !isInterrupted) {
      news = isMarathon ? 'finale' : e.reason === 'answer' ? 'report' : 'sorry'
      call($)
    }
    if (prefs.enabled && visible) {
      change($, () => {
        const scare = hasDesk(pose()) ? 'freeze' : 'phew'
        forgetResult()
        if (isInterrupted) {
          if (!isPlaying()) act = { name: scare, phase: nextAct[scare]() }
        } else {
          // Only what the person started outlasts the end of a turn.
          if (act && !['cookie', 'purr', 'picket', 'burst', 'reborn'].includes(act.name)) act = undefined
          // A ribbon for a long run. Nobody needs one behind your back.
          if (isMarathon && !away && !act) act = { name: 'finale', phase: nextAct.finale() }
          else {
            result = e.reason === 'answer' ? { mood: 'done', start: nextCelebration() } : { mood: 'error', start: 0 }
            clearResult = $.clock.after(2300, () => change($, forgetResult))
          }
        }
      })
    }
    return next(e)
  })

  on('session.measure', ($, e, next) => {
    void budget($, e.rateLimits)
    return next(e)
  })

  on('session.compact', async ($, e, next) => {
    if (e.agentId || e.trigger === 'precompute') return next(e)
    let isSmaller = false
    change($, () => { pressed = true })
    try {
      const outcome = await next(e)
      isSmaller = outcome.skip === undefined
      return outcome
    } finally {
      const isFree = pose().mood === 'press' && !strike
      change($, () => {
        pressed = false
        if (isSmaller) cookies = 0
        if (isSmaller && isFree) act = { name: 'pop', phase: nextAct.pop() }
      })
    }
  })

  on('session.end', ($, e, next) => {
    pause()
    if (e.reason === 'clear') entrance = { name: 'amnesia' }
    closing = own = ''
    isClosing = false
    closed.clear()
    nextStrike = createStrikePicker()
    nextScream = createScreamPicker(Math.random, screams)
    nextCelebration = createCelebrationPicker()
    nextSkit = createIdlePicker()
    nextWriting = createWritingPicker()
    nextAct = createActPicker()
    lastWorkPhase = undefined
    copyStart = -1
    floating = false
    pointerFailed = false
    forgetResult()
    session = { status: 'idle' }
    working = false
    pressed = false
    cookies = memos = 0
    grudge = 0
    helpers.clear()
    return next(e)
  })
}
