import type { EngineInterface, On, SessionState, Timer } from 'claude-code'
import { FRAME_COUNT, FRAME_MS, IMPACT, holdFrames, createStrikePicker, type Mood, type Strike } from './animation.ts'
import { play } from './audio.ts'
import { nextWorkPhase, workFrame } from './work.ts'
import { change, defaults, preferences, savePreferences } from './settings.ts'
import { draw } from './view.ts'

let prefs = defaults
let ready = false
let visible = false
let session: SessionState = { status: 'idle' }
let working = false
let result: 'done' | 'error' | undefined
let phase = 0
let strike: Strike | undefined
let nextStrike = createStrikePicker()
let tick: Timer | undefined
let clearResult: Timer | undefined
let audioWarning = false
let storeWarning = false

function mood(): Mood {
  if (session.status === 'waiting') return session.waitingFor === 'permission prompt' ? 'permission' : 'waiting'
  if (result) return result
  return session.status === 'busy' || working ? 'busy' : 'idle'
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

// One timer runs a strike, a typing gesture or an idle blink.
// Redrawing (e.g. after a resize) never advances a frame or plays a sound.
function schedule($: EngineInterface) {
  if (tick || !visible || !prefs.enabled) return
  const state = mood()
  if (!strike && state !== 'busy' && state !== 'idle') return
  const frames = strike ? holdFrames(strike) : 1
  const delay = strike ? FRAME_MS * frames : state === 'busy' ? workFrame(phase).delay : phase ? 140 : 3600
  tick = $.clock.after(delay, () => {
    tick = undefined
    if (strike) {
      strike.frame += frames
      if (strike.frame === IMPACT) impact($, strike)
      if (strike.frame >= FRAME_COUNT) {
        strike = undefined
        if (mood() !== 'busy') phase = 0
      }
    } else {
      phase = state === 'busy' ? nextWorkPhase(phase) : phase ? 0 : 1
    }
    $.ui.invalidate('ui.render')
    schedule($)
  })
}

function pause() {
  visible = false
  strike = undefined
  phase = 0
  stopTick()
}

function updateMood($: EngineInterface) {
  if (strike || !visible) return
  phase = 0
  stopTick()
  schedule($)
  $.ui.invalidate('ui.render')
}

function whip($: EngineInterface) {
  if (!prefs.enabled) return $.ui.toast('The mascot is off duty. Try /whip on.')
  if (!visible) return $.ui.toast('Show the prompt panel to use the whip.')
  if (strike) return // no queue, no overlap
  stopTick()
  if (mood() !== 'busy') phase = 0
  strike = nextStrike()
  $.ui.invalidate('ui.render')
  schedule($)
}

function summary() {
  return ['Mascot ' + (prefs.enabled ? 'on' : 'off'),
    (prefs.muted ? 'muted ' : 'volume ') + prefs.volume + '%', 'panel key ' + prefs.key].join(' · ')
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

  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => {
    if (e.surface !== 'terminal' || !ready) return next(e)
    const { hasSurvey, isCollapsed, isWorking, bodyColumns, maxRows } = e.props
    if (!prefs.enabled || hasSurvey || bodyColumns < 5 || maxRows < 1) {
      pause()
      return next(e)
    }
    if (isCollapsed) pause()
    else {
      visible = true
      const previous = mood()
      working = isWorking
      if (!strike && previous !== mood()) {
        phase = 0
        stopTick()
      }
      schedule($)
    }
    return draw($.ui.resolve(e), {
      columns: bodyColumns, rows: (e.viewport?.rows ?? 24) < 16 ? 1 : maxRows,
      mood: mood(), phase, strike, prefs,
      onPress: () => whip($),
    })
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
      if (e.reason !== 'aborted') {
        result = e.reason === 'answer' ? 'done' : 'error'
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
    forgetResult()
    session = { status: 'idle' }
    working = false
    return next(e)
  })
}
