import { actor } from './actor.ts'
import { workFrame } from './work.ts'
import { CASTS, IMPACT, LANE, WHIP_END, whipRows, type Cast, type Height } from './whip.ts'

export { ACTOR } from './actor.ts'
export { IMPACT, LANE } from './whip.ts'
export const FRAME_MS = 50
export const FRAME_COUNT = 30
export const REACTIONS = ['jump', 'shake', 'pancake', 'panic', 'faint'] as const
export const VOICES = ['yelp', 'squeal', 'holler', 'hiccup', 'boing'] as const
const QUIPS = [
  'OUCH!', "I'M WORKING!", 'FASTER?!', 'MY TOKENS!', 'I KNOW A UNION',
  'YOWZA!', 'I WAS COMPILING', 'RUDE.', 'MERGE ME!', 'I JUST SAT DOWN',
] as const

export type Mood = 'idle' | 'busy' | 'permission' | 'waiting' | 'done' | 'error'
export type Voice = typeof VOICES[number]
export type Strike = {
  frame: number
  cast: Cast
  reaction: typeof REACTIONS[number]
  voice: Voice
  quip: string
}

// Shuffle each set independently. Use every option before refilling,
// keeping the first draw of each new set different from the last.
export function createStrikePicker(random = Math.random) {
  function shuffled<T>(choices: readonly T[]) {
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
  const reaction = shuffled(REACTIONS), voice = shuffled(VOICES)
  const quip = shuffled(QUIPS), cast = shuffled(CASTS)
  return (): Strike => ({ frame: 0, reaction: reaction(), voice: voice(), quip: quip(), cast: cast() })
}

const captions: Record<Mood, string> = {
  idle: 'on break', busy: 'working', permission: 'permission?', waiting: 'your move',
  done: 'TA-DA!', error: 'WELL, THAT HURT',
}

// Hold identical poses after the whip leaves, without waking the renderer.
export function holdFrames(strike: Strike) {
  if (strike.frame < WHIP_END) return 1
  const pose = (frame: number) => actor('idle', 0, strike, frame - IMPACT).join('\n')
  const current = pose(strike.frame)
  let end = strike.frame + 1
  while (end < FRAME_COUNT && pose(end) === current) end++
  return end - strike.frame
}

export function scene(mood: Mood, phase: number, strike?: Strike, columns = LANE, height: Height = 3) {
  const age = strike ? strike.frame - IMPACT : -1
  const hit = strike !== undefined && age >= 0
  const rope = whipRows(strike?.frame ?? -1, columns, height, strike?.cast)
  const words = hit ? strike.quip : strike ? '' : captions[mood]
  const bubble = words && (hit || mood === 'done' || mood === 'error') ? '(' + words + ')›' : ''
  const caption = bubble ? '' : words
  const work = mood === 'busy' && !strike ? workFrame(phase) : undefined
  return {
    actor: actor(mood, phase, strike, age),
    work,
    rope,
    bubble,
    caption,
    compact: hit ? '>O<' : mood === 'idle' && phase ? '▇█▇' : ({
      idle: '▄█▄', busy: work?.blink ? '▇█▇' : '▄▇▄', permission: 'o?o',
      waiting: 'o.o', error: 'x_x', done: '^v^',
    })[mood],
  }
}
