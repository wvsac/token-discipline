import type { EngineInterface, On, SessionState, Timer } from 'claude-code'
import {
  ACTOR, FRAME_COUNT, FRAME_MS, IMPACT, LANE, holdFrames, createCelebrationPicker, createStrikePicker, type Mood, type Strike,
} from './animation.ts'
import { play } from './audio.ts'
import { celebrationFrame, idleFrame, nextIdlePhase, type Proximity } from './actor.ts'
import { copyFrame, nextCopyStart, nextWorkPhase, startWorkPhase, workFrame } from './work.ts'
import { change, defaults, preferences, savePreferences } from './settings.ts'
import { draw } from './view.ts'
import { GAP, isCompact } from './frame.ts'

let prefs = defaults
let ready = false
let visible = false
let floating = false
let session: SessionState = { status: 'idle' }
let working = false
let result: { mood: 'done' | 'error', start: number } | undefined
let nextCelebration = createCelebrationPicker()
let phase = 0
let lastWorkPhase: number | undefined
let copyStart = -1
let copy: { phase: number, target: number, pending: boolean } | undefined
let proximity: Proximity = 0
let relax: Timer | undefined
let watching = false
let pointerFailed = false
let strike: Strike | undefined
let nextStrike = createStrikePicker()
let tick: Timer | undefined
let clearResult: Timer | undefined
let audioWarning = false
let storeWarning = false

function mood(): Mood {
  if (session.status === 'waiting') return session.waitingFor === 'permission prompt' ? 'permission' : 'waiting'
  if (result) return result.mood
  return session.status === 'busy' || working ? 'busy' : 'idle'
}

function pose() {
  return copy ? { mood: 'copy' as const, phase: copy.phase } : { mood: mood(), phase }
}

function warnStore($: EngineInterface) {
  if (!storeWarning) $.ui.toast('Token Discipline could not save or load local data. Changes may be session-only.')
  storeWarning = true
}

function impact($: EngineInterface, hit: Strike) {
  if (!prefs.muted && prefs.volume) {
    const volume = prefs.volume
    const current = () => strike === hit && hit.frame <= IMPACT + 4 && !prefs.muted && prefs.volume === volume
    void play($, hit.voice, volume, current).catch(() => {
      if (!audioWarning) $.ui.toast('Token Discipline is silent. Check your audio output or use /whip mute.')
      audioWarning = true
    })
  }
}

function stopTick() {
  tick?.cancel()
  tick = undefined
}

// One timer advances whichever animation is visible.
// Redrawing (e.g. after a resize) never advances a frame or plays a sound.
function schedule($: EngineInterface) {
  if (tick || !visible || !prefs.enabled) return
  const state = mood()
  // BesidePrompt coalesces host renders at about 100 ms. Step two frames
  // at a time there so the impact is always drawn on its audio tick.
  const frames = strike ? Math.max(floating ? 2 : 1, holdFrames(strike, state === 'busy')) : 1
  const delay = strike ? FRAME_MS * frames
    : copy ? copy.pending ? 90 : copyFrame(copy.phase).delay
    : state === 'busy' ? workFrame(phase).delay
    : state === 'idle' ? idleFrame(phase).delay
    : state === 'done' ? celebrationFrame(phase).delay : 0
  if (!delay) return
  tick = $.clock.after(delay, () => {
    tick = undefined
    if (strike) {
      strike.frame += frames
      if (strike.frame === IMPACT) impact($, strike)
      if (strike.frame >= FRAME_COUNT) {
        strike = undefined
        if (mood() === 'idle') phase = 0
      }
    } else if (copy) {
      if (copy.pending) {
        copy.phase = copy.target === copyStart ? 0 : copy.target * 2 - 1
        copy.pending = false
      } else if (copy.phase % 2) copy.phase++
      else copy = undefined
    } else if (state === 'done') {
      phase++
    } else {
      phase = state === 'busy' ? nextWorkPhase(phase) : nextIdlePhase(phase)
      if (state === 'busy') lastWorkPhase = phase
    }
    $.ui.invalidate('ui.render')
    schedule($)
  })
}

function imitate($: EngineInterface, erase: boolean) {
  if (!ready || !visible || !prefs.enabled || strike || session.status === 'waiting') return
  if (result) {
    forgetResult()
    enterMood()
  }
  if (!copy) {
    copyStart = nextCopyStart(copyStart)
    copy = { phase: 0, target: copyStart, pending: false }
    $.ui.invalidate('ui.render')
  }
  copy.target = Math.max(copyStart, copy.target + (erase ? -1 : 1))
  // Rapid edits share a single pending beat. Don't queue or replay input.
  if (copy.pending) return
  copy.pending = true
  stopTick()
  schedule($)
}

function stopWatching() {
  watching = false
  relax?.cancel()
  relax = undefined
  proximity = 0
}

function pause() {
  visible = false
  copy = undefined
  strike = undefined
  phase = 0
  stopWatching()
  stopTick()
}

function enterMood() {
  copy = undefined
  const state = mood()
  phase = state === 'busy' ? startWorkPhase(lastWorkPhase) : state === 'done' ? result!.start : 0
  if (state === 'busy') lastWorkPhase = phase
  // An in-flight strike owns its timer through impact and recovery.
  if (!strike) stopTick()
}

function updateMood($: EngineInterface) {
  if (!visible) return
  enterMood()
  schedule($)
  $.ui.invalidate('ui.render')
}

function whip($: EngineInterface, gaze = proximity) {
  if (!prefs.enabled) return $.ui.toast('The mascot is off duty. Try /whip on.')
  if (!visible) return $.ui.toast('Show the mascot to use the whip.')
  if (strike) return // no queue, no overlap
  stopTick()
  strike = { ...nextStrike(), from: { ...pose(), proximity: gaze } }
  copy = undefined
  stopWatching()
  $.ui.invalidate('ui.render')
  schedule($)
}

function summary() {
  return ['Mascot ' + (prefs.enabled ? 'on' : 'off'),
    (prefs.muted ? 'muted ' : 'volume ') + prefs.volume + '%',
    floating ? 'click or /whip' : 'panel key ' + prefs.key].join(' · ')
}

function show(isWorking: boolean) {
  const previous = mood()
  working = isWorking
  if (!visible || previous !== mood()) enterMood()
  visible = true
}

function forgetResult() {
  result = undefined
  clearResult?.cancel()
  clearResult = undefined
}

export function register(on: On) {
  on('session.start', async ($, e, next) => {
    if (!e.isInteractive || e.surface !== 'terminal') return next(e)
    await $.command.register({
      name: 'whip', description: 'Crack the whip or configure the terminal mascot',
      argumentHint: '[on|off|mute|unmute|volume 0-100|key a-z|status|help]',
      immediate: true, isTerminalOnly: true,
    })
    const info = await $.session.info().catch(() => undefined)
    session = info?.state ?? session
    try {
      prefs = preferences(await $.store.get('preferences'))
      // Remove only the obsolete tally from older installs, once.
      if ((await $.store.keys()).includes('count')) await $.store.delete('count')
    } catch { warnStore($) }
    ready = true
    $.ui.invalidate('ui.render')
    return next(e)
  })

  // Forward the original edit immediately. Use only its numeric range to
  // distinguish taps, deletions and cursor moves. Never inspect the draft.
  on('prompt.edit', { origin: { kind: 'composer' } }, ($, e, next) => {
    const forwarded = next(e)
    if (e.start !== e.end || e.start === e.cursor) imitate($, e.start !== e.end)
    return forwarded
  })

  on('prompt.change', { origin: { kind: 'clear' } }, ($, e, next) => {
    if (copy) {
      copy = undefined
      stopTick()
      schedule($)
      $.ui.invalidate('ui.render')
    }
    return next(e)
  })

  on('command.run', { command: 'whip' }, async ($, e) => {
    const args = e.args.trim().toLowerCase()
    if (!args) whip($)
    else if (args === 'status') $.ui.toast(summary())
    else {
      const updated = change(args, prefs)
      if (updated) {
        prefs = { ...prefs, ...updated }
        if (!prefs.enabled) pause()
        $.ui.invalidate('ui.render')
        $.ui.toast(summary())
        try {
          await savePreferences($, updated)
        } catch { warnStore($) }
      } else {
        $.ui.toast('/whip · on/off/toggle · mute/unmute · volume 0–100 · key a–z · status', { timeoutMs: 6500 })
      }
    }
    return {} // no command text or hidden notes for the model
  })

  // The host adds a collapse mark to any nonempty AbovePrompt band.
  // Fullscreen lets a zero-width cell float above the prompt instead.
  on('ui.render', { component: 'BesidePrompt' }, ($, e, next) => {
    if (e.surface !== 'terminal' || !ready || !prefs.enabled) return next(e)
    const { floatColumns, floatRows, isWorking } = e.props
    const columns = Math.min(ACTOR + GAP + LANE, floatColumns - 1)
    if (columns < 5 || floatRows < 1) {
      pause()
      return next(e)
    }
    floating = true
    show(isWorking)
    schedule($)
    const rows = isCompact(columns, floatRows) || (e.viewport?.rows ?? 24) < 16 ? 1 : 3
    const { Box, Client } = $.ui.resolve(e)
    const props = { columns, rows, ...pose(), silent: prefs.muted || !prefs.volume,
      ...(strike ? { strike: { ...strike } } : {}) }
    return Box({ width: 0, height: 0, children: [
      Box({ position: 'absolute', anchor: 'above', right: 1, width: columns, height: rows, children: [
        Client({ key: 'pet', module: './pet.ts', width: columns, height: rows, props }),
      ] }),
    ] })
  })

  on('ui.message', { component: 'BesidePrompt', element: 'pet' }, ($, e) => {
    if (floating && e.surface === 'terminal' && e.data === 'strike') whip($, 2)
    return {}
  })

  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => {
    if (e.surface !== 'terminal' || !ready) return next(e)
    const { hasSurvey, isCollapsed, isWorking, bodyColumns, maxRows } = e.props
    if (e.viewport?.isFullscreen) {
      if (hasSurvey || isCollapsed) pause()
      return next(e)
    }
    floating = false
    if (!prefs.enabled || hasSurvey || bodyColumns < 5 || maxRows < 1) {
      pause()
      return next(e)
    }
    const rows = (e.viewport?.rows ?? 24) < 16 ? 1 : maxRows
    if (isCollapsed) pause()
    else {
      show(isWorking)
      if (!pointerFailed && !strike && !isCompact(bodyColumns, rows) && (mood() === 'idle' || mood() === 'busy')) {
        watching = true
      } else stopWatching()
      schedule($)
    }
    return draw($.ui.resolve(e), {
      columns: bodyColumns, rows, watching, proximity, ...pose(), strike, prefs,
      onPress: () => whip($),
    })
  })

  on('ui.message', { component: 'AbovePrompt', element: 'watch' }, ($, e) => {
    const zone = e.data
    if (!watching || e.surface !== 'terminal' || (zone !== 0 && zone !== 1 && zone !== 2)) return {}
    relax?.cancel()
    relax = undefined
    // Let the startled look linger as the cursor crosses onto the button.
    if (zone === 0 && proximity === 2) {
      relax = $.clock.after(750, () => {
        relax = undefined
        proximity = 0
        $.ui.invalidate('ui.render')
      })
    } else if (zone !== proximity) {
      proximity = zone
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
    const previous = mood()
    session = e
    if (e.status === 'busy') forgetResult()
    if (mood() !== previous) updateMood($)
    return next(e)
  })

  on('turn.complete', ($, e, next) => {
    if (!e.agentId && prefs.enabled && visible) {
      forgetResult()
      if (!e.isAborted && e.reason !== 'aborted') {
        result = e.reason === 'answer' ? { mood: 'done', start: nextCelebration() } : { mood: 'error', start: 0 }
        clearResult = $.clock.after(2300, () => {
          result = undefined
          clearResult = undefined
          updateMood($)
        })
      }
      updateMood($)
    }
    return next(e)
  })

  on('session.end', ($, e, next) => {
    pause()
    nextStrike = createStrikePicker()
    nextCelebration = createCelebrationPicker()
    lastWorkPhase = undefined
    copyStart = -1
    floating = false
    pointerFailed = false
    forgetResult()
    session = { status: 'idle' }
    working = false
    return next(e)
  })
}
