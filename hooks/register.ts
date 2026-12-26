import type { EngineInterface, On, SessionState, Timer } from 'claude-code'
import {
  ACTOR, FRAME_COUNT, FRAME_MS, IMPACT, LANE, SLIDE_END, foldOf, hasDesk, holdFrames,
  createActPicker, createCelebrationPicker, createIdlePicker, createScreamPicker, createStrikePicker,
  SCREAMS, type Chore, type Clip, type Mood, type Slide, type Strike,
} from './animation.ts'
import { actShot, cues, stroke, type ActName } from './acts.ts'
import { play } from './audio.ts'
import { rest, type Belly, type Cue, type Look } from './actor.ts'
import { isBegging, nextIdlePhase } from './idle.ts'
import { LAST_PAUSE, copyEnd, nextCopyStart, nextWorkPhase, resumeWorkPhase, startWorkPhase } from './work.ts'
import { change as edited, defaults, preferences, savePreferences } from './settings.ts'
import { draw } from './view.ts'
import { GAP, isCompact } from './frame.ts'
import { blink } from './sprites.ts'

// Shorter insertions without a key are bursts of typing, not deliveries.
const CRATE = 8
// The hit in a row that breaks the camel's back.
const PATIENCE = 6
// Percent of a usage limit that leave next to nothing.
const PENNILESS = 85
// One crack in so many ends in a scream.
const RARE = 15

let prefs = defaults
let ready = false
let isNew = true
let visible = false
let floating = false
let session: SessionState = { status: 'idle' }
let working = false
let result: { mood: 'done' | 'error', start: number } | undefined
let nextCelebration = createCelebrationPicker()
let nextSkit = createIdlePicker()
// The kind of work on show, the one the spinner names by now, and a request
// that nobody has read yet.
let chore: Chore = 'busy'
let calling: Chore = 'busy'
let isUnread = false
let isOpening = false
let phase = 0
let lastWorkPhase: number | undefined
let copyStart = -1
let copy: { phase: number, target: number, pending: boolean, pause: number } | undefined
let typed = 0
let isHot = false
let wiped = 0
// A short scene over whatever else is going on.
let act: { name: ActName, phase: number } | undefined
let nextAct = createActPicker()
let slide: Slide | undefined
let held = false
let hand: { x: number, y: number } | undefined
let hasSky = false
let floor = 0
let grudge = 0
let calming: Timer | undefined
let away = false
let slacking = false
let hasCalled = false
let news: 'report' | 'sorry' | undefined
let drift: Timer | undefined
let pressed = false
let belly: Belly = 0
let isBroke = false
let payday: Timer | undefined
const helpers = new Set<string>()
let look: Look | undefined
let watching = false
let pointerFailed = false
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
const isChore = (state: Mood): state is Chore => ['busy', 'read', 'think', 'run'].includes(state)

function pose(): Cue {
  if (held) return { mood: 'held', phase: 0 }
  if (act) return { mood: 'act', phase: act.phase }
  if (copy) {
    const zeal = wiped > 4 ? 'wipe' : isHot ? 'hot' : undefined
    return { mood: 'copy', phase: copy.phase, pause: copy.pause, ...(zeal ? { zeal } : {}) }
  }
  const state = mood()
  return { mood: state, phase, ...(state === 'crew' ? { helpers: helpers.size } : {}) }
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
  if (tick || !visible || !prefs.enabled || held) return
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
        if (hasDesk(pose())) advance()
      }
    } else {
      advance()
      if (isQuick && floating) advance()
    }
    $.ui.invalidate('ui.render')
    schedule($)
  })
}

// Move whichever scene is on stage to its next pose.
function advance() {
  if (act) {
    const { name } = act, { next } = actShot(act.phase)
    shift(() => { act = next !== undefined ? { name, phase: next } : name === 'scream' ? protest() : undefined })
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
    // A new kind of work waits for a blink or an empty line. The blink that
    // opens a scene doesn't count, so each one stays for a full round.
    const isSeam = state === 'busy' && !shot.work!.code || !isOpening && shot.sprite.includes(blink)
    isOpening = false
    if (isChore(state) && isSeam && chore !== (isUnread ? 'read' : calling)) return shift(takeUp)
    switch (state) {
      case 'busy': lastWorkPhase = phase = nextWorkPhase(phase); break
      case 'idle': phase = phase === 1 ? nextSkit(isBroke) : nextIdlePhase(phase); break
      case 'slack':
      case 'press':
      case 'read':
      case 'think':
      case 'run': phase = actShot(phase).next ?? phase; break
      default: phase++
    }
  }
}

function recover() {
  shift(() => {
    strike = undefined
    act ??= protest() ?? (mood() === 'idle' ? { name: 'settle', phase: cues.settle[0]! + 1 } : undefined)
  })
  if (mood() === 'idle') phase = 0
}

function protest() {
  if (grudge < PATIENCE || session.status === 'waiting') return
  grudge = 0
  return { name: 'picket' as const, phase: nextAct.picket() }
}

// Coming on stage and coming to rest give way to anything.
const isPlaying = () => act !== undefined && !['settle', 'arrive'].includes(act.name)

// Every change of scene passes through here. The desk slides in when the
// new scene needs it and out when it doesn't, from wherever it stands.
function shift(edit: () => void) {
  const from = pose(), before = mood(), ending = result, last = act?.name
  edit()
  if (mood() !== before || result !== ending) enterMood(before)
  if (!isPlaying() && mood() !== 'idle') act = undefined // no time for that now
  let to = pose()
  const isOver = to.mood === 'idle' && from.mood !== 'idle'
  if (isOver) phase = 0
  if (strike || held || !visible || to.mood === 'permission' || to.mood === 'waiting') slide = undefined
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

// Put an act on over whatever else is going on.
function perform($: EngineInterface, name: ActName, at = nextAct[name]()) {
  if (!ready || !visible || !prefs.enabled || strike || held || act?.name === 'scream') return
  change($, () => {
    copy = undefined
    act = { name, phase: at }
  })
}

// Seven letters within a second and a half set the keys on fire. That is
// brisk typing, some 55 words a minute. A short stop between two words
// doesn't put it out.
function warm($: EngineInterface, letters: number) {
  typed += letters
  isHot ||= typed >= 7
  $.clock.after(1500, () => {
    typed -= letters
    if (typed < 2) isHot = false
  })
}

function imitate($: EngineInterface, erase: boolean, letters: number) {
  if (!ready || !visible || !prefs.enabled || strike || held || isPlaying() || session.status === 'waiting') return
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
  if (!isPlaying() && session.status !== 'waiting') perform($, 'crate')
}

function pause() {
  visible = false
  copy = undefined
  strike = undefined
  act = undefined
  slide = undefined
  held = false
  hand = undefined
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
}

function enterMood(before: Mood = 'idle') {
  copy = undefined
  isOpening = true
  const isAtWork = isChore(before)
  if (!isAtWork && isChore(mood())) takeUp()
  const state = mood()
  phase = state === 'busy' ? isAtWork && lastWorkPhase !== undefined ? resumeWorkPhase(lastWorkPhase) : startWorkPhase(lastWorkPhase)
    : state === 'done' ? result!.start
    : state in nextAct ? nextAct[state as ActName]() : 0
  if (state === 'busy') lastWorkPhase = phase
}

function whip($: EngineInterface) {
  if (!prefs.enabled) return $.ui.toast('The mascot is off duty. Try /whip on.')
  if (!visible) return $.ui.toast('Show the mascot to use the whip.')
  if (strike || held || act?.name === 'scream') return // no queue, no overlap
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
  if (act?.name === 'cookie') return // one at a time
  grudge = 0
  const on = pose()
  perform($, 'cookie', on.mood === 'idle' && isBegging(on.phase) ? nextAct.alms() : undefined)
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
  if (act?.name === 'cookie') return
  grudge = 0
  perform($, 'purr', stroke(act?.name === 'purr' ? act.phase : undefined, toRight))
}

// Carrying takes the layer over the whole window, which not every host has.
function carry($: EngineInterface, to: { x: number, y: number }) {
  if (!held) {
    if (!hasSky || !visible || strike) return
    change($, () => {
      held = true
      act = undefined
      copy = undefined
    })
  }
  hand = to
  $.ui.invalidate('ui.render')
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
  // Claude Code has just started. Make an entrance, unless there is work already.
  if (isNew && mood() === 'idle') act = { name: 'arrive', phase: nextAct.arrive() }
  isNew = false
}

function forgetResult() {
  result = undefined
  clearResult?.cancel()
  clearResult = undefined
}

// The part of the drawing both layouts share, as plain data.
function scenery() {
  return { ...pose(), belly, silent: prefs.muted || !prefs.volume,
    ...(strike ? { strike: { ...strike } } : {}), ...(slide ? { slide } : {}) }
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
    if (copy) change($, () => { copy = { phase: 0, target: copyStart, pending: false, pause: LAST_PAUSE } })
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
    const { floatColumns, floatRows, isWorking } = e.props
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
        Client({ key: 'pet', module: './pet.ts', width: columns, height: rows, props: { columns, rows, away, held, ...scenery() } }),
      ] }),
    ] })
  })

  on('ui.message', { component: 'BesidePrompt', element: 'pet' }, ($, e) => {
    if (!floating || e.surface !== 'terminal') return {}
    if (e.data && typeof e.data === 'object') carry($, e.data as { x: number, y: number })
    switch (e.data) {
      case 'strike': whip($); break
      case 'cookie': treat($); break
      case 'left':
      case 'right': pet($, e.data === 'right'); break
      case 'drop':
        if (hand) $.ui.invalidate('ui.render')
        hand = undefined
        break
      case 'away': leave($); break
      case 'back': comeBack($); break
    }
    return {}
  })

  // The one place that reaches across the window. Only a carried mascot needs it.
  on('ui.render', { component: 'Underlay' }, ($, e, next) => {
    hasSky = e.surface === 'terminal'
    if (e.surface !== 'terminal' || !held) return next(e)
    const { Box, Client } = $.ui.resolve(e)
    const { columns, rows } = e.props
    // The float ends one column from the right, right above the prompt.
    const corner = { x: columns - 1, y: floor }
    const props = { columns, rows, home: { x: corner.x - ACTOR, y: corner.y - 3 },
      ...(hand ? { hand: { x: corner.x + hand.x, y: corner.y + hand.y } } : {}) }
    return Box({ children: [Client({ key: 'flight', module: './flight.ts', width: columns, height: rows, props })] })
  })

  on('ui.message', { component: 'Underlay', element: 'flight' }, ($, e) => {
    if (held && e.data === 'home') change($, () => { held = false })
    return {}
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
    floating = held = false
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
  on('ui.render', { component: 'Spinner' }, ($, e, next) => {
    const { mode } = e.props
    calling = mode === 'requesting' ? 'read' : mode === 'thinking' ? 'think' : mode === 'tool-use' ? 'run' : 'busy'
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

  on('session.state', ($, e, next) => {
    change($, () => {
      session = e
      if (e.status === 'busy') {
        forgetResult()
        news = undefined
      }
      if (e.status === 'waiting') act = undefined
      if (e.status === 'idle') {
        helpers.clear()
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
      isUnread = true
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
    if (away && !isInterrupted) {
      news = e.reason === 'answer' ? 'report' : 'sorry'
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
          if (act && !['cookie', 'purr', 'picket'].includes(act.name)) act = undefined
          result = e.reason === 'answer' ? { mood: 'done', start: nextCelebration() } : { mood: 'error', start: 0 }
          clearResult = $.clock.after(2300, () => change($, forgetResult))
        }
      })
    }
    return next(e)
  })

  on('session.measure', ($, e, next) => {
    void budget($, e.rateLimits)
    const { percent } = e.context
    if (percent !== undefined) {
      const size: Belly = percent >= 75 ? 2 : percent >= 50 ? 1 : 0
      const isStuffed = size === 2 && belly < 2
      change($, () => { belly = size })
      // Let the curtain call end before the complaints begin.
      if (isStuffed) {
        $.clock.after(2600, () => { if (belly === 2 && pose().mood === 'idle') perform($, 'stuffed') })
      }
    }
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
        if (isSmaller) belly = 0
        if (isSmaller && isFree) act = { name: 'pop', phase: nextAct.pop() }
      })
    }
  })

  on('session.end', ($, e, next) => {
    pause()
    nextStrike = createStrikePicker()
    nextScream = createScreamPicker(Math.random, screams)
    nextCelebration = createCelebrationPicker()
    nextSkit = createIdlePicker()
    nextAct = createActPicker()
    lastWorkPhase = undefined
    copyStart = -1
    floating = false
    pointerFailed = false
    forgetResult()
    session = { status: 'idle' }
    working = false
    pressed = false
    belly = 0
    grudge = 0
    helpers.clear()
    return next(e)
  })
}
