import { ACTOR, stuff, type Belly } from './actor.ts'
import { FRAME_MS, TICKS } from './animation.ts'
import { body, crouch, feet, handsUp, lookRight, splay, tuck, type Sprite } from './sprites.ts'

// The mascot away from its corner, in the hand, in the air and on the way home.
// Places are cells of the window. Time goes by in ticks, three to a frame, and
// speed is told in cells to a tick.
export type Spot = { x: number, y: number }
type Side = 'left' | 'right' | 'top' | 'floor'
export type Flight = Spot & {
  stage: 'hand' | 'air' | 'floor' | 'walk' | 'home'
  age: number // ticks since the stage began, or since it hit something
  speed: Spot
  goal: Spot // where the hand is
  turn: number // in quarters of a somersault
  hit?: Side
}
const GRAVITY = 0.055
const FASTEST = { x: 1.8, y: 0.9 }
const clamp = (value: number, most: number) => Math.max(-most, Math.min(most, value))

export const grab = (from: Spot): Flight => ({ ...from, stage: 'hand', age: 0, speed: { x: 0, y: 0 }, goal: from, turn: 0 })

// The hand is heard of about ten times a second. Spread each move over the time
// until the next one and a tick more, so that it never comes to a halt.
export function pull(flight: Flight, goal: Spot): Flight {
  const ticks = 2 * TICKS + 1
  return { ...grab(flight), age: flight.stage === 'hand' ? flight.age : 0, goal,
    speed: { x: clamp((goal.x - flight.x) / ticks, 3), y: clamp((goal.y - flight.y) / ticks, 1.5) } }
}

// It leaves the hand as fast as it was moving. Once it has caught up with a hand
// that holds still, it just drops.
export function release(flight: Flight): Flight {
  const { x, y, goal, speed } = flight
  return { ...flight, stage: 'air', age: 0, speed: {
    x: x === goal.x ? 0 : clamp(speed.x, FASTEST.x), y: y === goal.y ? 0 : clamp(speed.y, FASTEST.y) } }
}

// One tick later. The room ends at the right wall and on the floor, where home is.
export function fly(flight: Flight, right: number, home: Spot): Flight {
  const { stage, x, y, speed, goal, hit } = flight, age = flight.age + 1
  const glide = (from: number, to: number, by: number) => Math.abs(to - from) <= Math.abs(by) ? to : from + by
  if (hit) return age < 5 ? { ...flight, age } : { ...flight, age: 0, hit: undefined } // flat for a moment
  switch (stage) {
    case 'hand': return { ...flight, age, x: glide(x, goal.x, speed.x), y: glide(y, goal.y, speed.y) }
    case 'air': {
      const next = { ...flight, age, x: x + speed.x, y: y + speed.y, speed: { x: speed.x, y: Math.min(1.5, speed.y + GRAVITY) }, turn: flight.turn + speed.x / 7 }
      if (next.x < 0 || next.x > right) {
        return { ...next, age: 0, hit: next.x < 0 ? 'left' : 'right', x: next.x < 0 ? 0 : right, speed: { x: -speed.x * 0.7, y: next.speed.y } }
      }
      if (next.y < 0) return { ...next, age: 0, hit: 'top', y: 0, speed: { x: speed.x, y: -speed.y / 2 } }
      if (next.y < home.y) return next
      const isOver = speed.y < 0.45
      return { ...next, stage: isOver ? 'floor' : 'air', age: 0, y: home.y, turn: 0, ...(isOver ? {} : { hit: 'floor' as const }), speed: { x: speed.x * 0.6, y: -speed.y * 0.45 } }
    }
    case 'floor': return age < 26 * TICKS ? { ...flight, age, y: home.y } : { ...flight, stage: 'walk', age: 0 }
    case 'walk': {
      const next = x + Math.max(2, (home.x - x) / 16) / TICKS
      return next < home.x ? { ...flight, age, x: next, y: home.y } : { ...flight, ...home, stage: 'home', age: 0 }
    }
    case 'home': return flight
  }
}

// Over the head, by its side and upside down, a quarter at a time, to the right.
const somersault: Sprite[] = [
  [' ▐O█o█O▌', body, splay],
  [' ▗▐███O▌', '  ▐████▌', ' ▗▐███O▌'],
  ['  ▗▖ ▗▖', '▗▟█████▙▖', ' ▐O███O▌'],
  [' ▐O███▌▖', ' ▐████▌', ' ▐O███▌▖'],
]
const flat: Record<Side, Sprite> = {
  left: ['▐x██▙', '▐████▌', '▐x██▙'], right: ['    ▟██x▌', '   ▐████▌', '    ▟██x▌'],
  top: ['█x██_██x█', '', ''], floor: ['', '', '█x██_██x█'],
}

function look({ stage, age, x, goal, speed, turn, hit }: Flight): Sprite {
  if (hit) return flat[hit]
  const beat = Math.floor(age / TICKS)
  switch (stage) {
    // The legs trail behind, then dangle.
    case 'hand': return [handsUp, body, x === goal.x ? beat % 8 < 4 ? splay : tuck : speed.x > 0 ? ' 🬀🬀 🬁🬁' : '   🬀🬀 🬁🬁']
    case 'air': return Math.abs(speed.x) < 0.2 ? [handsUp, '▗▜█████▛▖', splay] : somersault[(Math.floor(turn) % 4 + 4) % 4]!
    case 'floor':
      if (beat < 4) return flat.floor
      if (beat < 7) return [crouch, '█x██o██x█', tuck]
      return beat % 8 < 4 ? [' ▐@█o█°▌', body, tuck] : [' ▐°█o█@▌', body, feet]
    default: return [lookRight, body, beat % 4 < 2 ? ' 🬁🬀  🬁🬁' : '  🬀🬀  🬁🬀']
  }
}

// What there is to see of it, and where.
export type Still = Spot & { rows: string[], say?: { x: number, text: string } }
export function still(flight: Flight, belly: Belly): Still {
  const x = Math.round(flight.x), y = Math.round(flight.y)
  const rows = stuff(look(flight).map(row => row + ' '.repeat(ACTOR - [...row].length)), belly)
  if (flight.stage !== 'floor') return { x, y, rows }
  return { x, y, rows, say: x > 8 ? { x: x - 8, text: '(OOF!)›' } : { x: x + ACTOR + 1, text: '‹(OOF!)' } }
}

// The host draws ten times a second. This is what happens until the next time.
export const STEP_MS = 2 * FRAME_MS
export function soar(flight: Flight, right: number, home: Spot, belly: Belly) {
  const stills: Still[] = []
  for (let tick = 0; tick < 2 * TICKS; tick++) stills.push(still(flight = fly(flight, right, home), belly))
  return { flight, stills }
}
