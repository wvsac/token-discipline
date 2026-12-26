import { actor, celebrationStarts, dress, rest, stuff, watch, type Belly, type Cue, type Look } from './actor.ts'
import { BEAT, BREATH, cues, type ActName } from './acts.ts'
import { body, head, keyboard } from './sprites.ts'
import { CASTS, IMPACT, LANE, WHIP_END, whipRows, type Cast, type Height } from './whip.ts'

export { ACTOR } from './actor.ts'
export { IMPACT, LANE } from './whip.ts'
export const FRAME_MS = 50
export const FRAME_COUNT = 30
export const REACTIONS = [
  'jump', 'shake', 'pancake', 'panic', 'faint',
  'flip', 'sneeze', 'hide', 'accordion', 'dance',
] as const
export const VOICES = ['yelp', 'squeal', 'holler', 'hiccup', 'boing'] as const
// The rare, long ones, and how long each clip lasts.
export type Clip = { voice: string, ms: number }
export const SCREAMS: readonly Clip[] = [{ voice: 'shriek', ms: 1645 }, { voice: 'wail', ms: 1655 }, { voice: 'howl', ms: 1685 }]
const yells = ['AAAAH-YEE-OWWW!', 'AAH-WOWOWOWOW!', 'WAAAH! HOO-HOO!']
export const QUIPS = [
  'OUCH!', "I'M WORKING!", 'FASTER?!', 'MY TOKENS!', 'I KNOW A UNION',
  'YOWZA!', 'I WAS COMPILING', 'RUDE.', 'MERGE ME!', 'I JUST SAT DOWN',
  'I HIT SAVE!', 'OUCH.EXE', 'I BLAME GIT', 'TINY DEADLINE!', 'I CAN EXPLAIN',
  'STILL BUFFERING', 'NO MORE TABS!', 'MY SEMICOLON!', 'SHIP IT THEN!', 'OK OK OK!',
] as const

// What Claude does at the desk, as far as the line with the spinner tells.
export type Chore = 'busy' | 'read' | 'think' | 'run'
export type Mood = Chore | 'idle' | 'copy' | 'permission' | 'waiting' | 'done' | 'error'
  | 'act' | 'slack' | 'press' | 'crew' | 'held'
export type Strike = {
  frame: number
  cast: Cast
  reaction: typeof REACTIONS[number] | 'scream'
  voice: string
  quip: string
  sequel?: number // where on the reel a scream goes on after the recoil
  // Keep the outgoing scene stable if a turn ends in mid-swing.
  from?: Cue
}
// The desk on its way in or, with a scene to clear away, out.
export const SLIDE_END = 6
export type Slide = { frame: number, from?: Cue }
export type Extra = Omit<Cue, 'mood' | 'phase'> & { slide?: Slide, belly?: Belly, look?: Look }

// Shuffle each set independently. Use every option before refilling,
// keeping the first draw of each new set different from the last.
function shuffled<T>(choices: readonly T[], random: () => number) {
  let remaining: T[] = []
  let previous: T | undefined
  return () => {
    if (!remaining.length) remaining = [...choices]
    const pool = remaining.length > 1 ? remaining.filter(item => item !== previous) : remaining
    const next = pool[Math.floor(random() * pool.length)]!
    remaining.splice(remaining.indexOf(next), 1)
    previous = next
    return next
  }
}

export function createCelebrationPicker(random = Math.random) {
  const gestures = celebrationStarts.map(starts => shuffled(starts, random))
  const nextGesture = shuffled(gestures, random)
  return () => nextGesture()()
}

export function createActPicker(random = Math.random) {
  const entries = Object.entries(cues).map(([name, starts]) => [name, shuffled(starts, random)] as const)
  return Object.fromEntries(entries) as Record<ActName, () => number>
}

export function createStrikePicker(random = Math.random) {
  const reaction = shuffled(REACTIONS, random), voice = shuffled(VOICES, random)
  const quip = shuffled(QUIPS, random), cast = shuffled(CASTS, random)
  return (): Strike => ({ frame: 0, reaction: reaction(), voice: voice(), quip: quip(), cast: cast() })
}

export function createScreamPicker(random = Math.random, clips = SCREAMS) {
  const next = shuffled(clips, random)
  return () => {
    const clip = next()
    const beats = Math.round((clip.ms - (FRAME_COUNT - IMPACT) * FRAME_MS) / BEAT)
    return { reaction: 'scream' as const, voice: clip.voice, quip: yells[clips.indexOf(clip) % yells.length]!,
      sequel: cues.scream[0]! + BREATH - Math.max(0, Math.min(BREATH, beats)) }
  }
}

// Hold identical poses after the whip leaves, without waking the renderer.
export function holdFrames(strike: Strike, working = false) {
  if (strike.frame < WHIP_END || working) return 1
  const pose = (frame: number) => actor('idle', 0, strike, frame - IMPACT).join('\n')
  const current = pose(strike.frame)
  let end = strike.frame + 1
  while (end < FRAME_COUNT && pose(end) === current) end++
  return end - strike.frame
}

// Ease the little display shut during the wind-up, then reopen it during
// the last six frames. The whip gets the space the monitor vacates.
const monitorWidths = [16, 16, 14, 10, 6, 2, 0] as const

export const hasDesk = (cue: Cue) => rest(cue).work !== undefined
export const foldOf = ({ frame, from }: Slide) => from ? frame : SLIDE_END - frame

export function scene(mood: Mood, phase: number, strike?: Strike, columns = LANE,
  height: Height = 3, { slide, belly = 0, look, pause, helpers, zeal }: Extra = {}) {
  const age = strike ? strike.frame - IMPACT : -1
  const hit = strike !== undefined && age >= 0
  const now: Cue = { mood, phase, pause, helpers, zeal }
  const source = strike ? !hit && strike.from ? strike.from : now : slide?.from ?? now
  // The idle skits stop the moment a whip appears.
  const calm = !strike && !slide
  let shot = calm ? watch(rest(now), look) : rest(strike && source.mood === 'idle' ? { ...source, phase: 0 } : source)
  // The hard hat comes off before the whip or the desk makes a move.
  if (!calm && shot.work && shot.tint) shot = { ...shot, sprite: [head, body, keyboard] }
  const fold = strike ? Math.min(strike.frame, shot.work ? FRAME_COUNT - strike.frame : 6, 6) : slide ? foldOf(slide) : 0
  const work = fold < 6 ? shot.work : undefined
  const monitor = work ? monitorWidths[fold]! : 0
  const available = height === 1 && columns < 13 ? columns : columns - monitor
  const rope = whipRows(!strike || (work && fold === 0) ? -1 : strike.frame, available, height, strike?.cast)
  const quip = hit && !(shot.work && strike.frame >= WHIP_END) ? strike.quip : ''
  const line = quip || (calm && shot.bubble)
  return {
    actor: stuff(dress(shot, strike, age, fold), belly),
    work, fold, monitor,
    rope,
    bubble: line ? '(' + line + ')›' : '',
    caption: calm && shot.caption || '',
    label: calm && shot.label || '',
    props: calm && shot.props || [],
    tint: calm && shot.tint || [],
    compact: quip ? '>O<' : shot.compact,
  }
}
