import { actor, celebrationFrame, celebrationStarts, idleFrame, type Proximity } from './actor.ts'
import { copyFrame, workFrame } from './work.ts'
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
export const QUIPS = [
  'OUCH!', "I'M WORKING!", 'FASTER?!', 'MY TOKENS!', 'I KNOW A UNION',
  'YOWZA!', 'I WAS COMPILING', 'RUDE.', 'MERGE ME!', 'I JUST SAT DOWN',
  'I HIT SAVE!', 'OUCH.EXE', 'I BLAME GIT', 'TINY DEADLINE!', 'I CAN EXPLAIN',
  'STILL BUFFERING', 'NO MORE TABS!', 'MY SEMICOLON!', 'SHIP IT THEN!', 'OK OK OK!',
] as const

export type Mood = 'idle' | 'busy' | 'copy' | 'permission' | 'waiting' | 'done' | 'error'
export type Voice = typeof VOICES[number]
export type Strike = {
  frame: number
  cast: Cast
  reaction: typeof REACTIONS[number]
  voice: Voice
  quip: string
  // Keep the outgoing scene stable if a turn ends in mid-swing.
  from?: { mood: Mood, phase: number, proximity: Proximity }
}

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

export function createStrikePicker(random = Math.random) {
  const reaction = shuffled(REACTIONS, random), voice = shuffled(VOICES, random)
  const quip = shuffled(QUIPS, random), cast = shuffled(CASTS, random)
  return (): Strike => ({ frame: 0, reaction: reaction(), voice: voice(), quip: quip(), cast: cast() })
}

const captions = {
  idle: 'on break', busy: 'working', permission: 'permission?', waiting: 'your move',
  error: 'WELL, THAT HURT', copy: 'copycat',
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

export function scene(mood: Mood, phase: number, strike?: Strike, columns = LANE,
  height: Height = 3, proximity: Proximity = 0) {
  const age = strike ? strike.frame - IMPACT : -1
  const hit = strike !== undefined && age >= 0
  const source = strike && !hit && strike.from ? strike.from : { mood, phase, proximity }
  const busy = source.mood === 'busy' || source.mood === 'copy'
  const fold = !strike ? 0 : Math.min(strike.frame, busy ? FRAME_COUNT - strike.frame : 6, 6)
  const work = busy && fold < 6
    ? source.mood === 'copy' ? copyFrame(source.phase) : workFrame(source.phase)
    : undefined
  const monitor = work ? monitorWidths[fold]! : 0
  const available = height === 1 && columns < 13 ? columns : columns - monitor
  const rope = whipRows(!strike || (work && fold === 0) ? -1 : strike.frame, available, height, strike?.cast)
  const returning = busy && strike && strike.frame >= WHIP_END
  const words = returning ? '' : hit ? strike.quip : strike ? ''
    : mood === 'done' ? celebrationFrame(phase).line
    : mood === 'idle' && proximity ? (proximity === 1 ? 'hmm?' : 'uh oh...') : captions[mood]
  const bubble = words && (hit || mood === 'done' || mood === 'error') ? '(' + words + ')›' : ''
  const caption = bubble ? '' : words
  return {
    actor: actor(source.mood, source.phase, strike, age, source.proximity, fold),
    work, fold, monitor,
    rope,
    bubble,
    caption,
    compact: hit && !returning ? '>O<' : ({
      idle: idleFrame(phase).compact, busy: work?.blink ? '▇█▇' : '▄▇▄', permission: 'o?o',
      waiting: 'o.o', error: 'x_x', done: celebrationFrame(phase).compact, copy: work?.key === null ? '‹█‹' : 'o-o',
    })[mood],
  }
}
