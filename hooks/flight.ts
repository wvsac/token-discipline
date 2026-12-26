import type { ClientModule } from 'claude-code'
import { ACTOR, FRAME_MS } from './animation.ts'
import { painter } from './frame.ts'
import { CREAM, body, crouch, feet, handsUp, lookRight, splay, tuck, type Sprite } from './sprites.ts'

// The mascot away from its corner, in the hand and on the way back. This
// layer covers the window but lies under the interface, so the mascot passes
// behind text. It hears no pointer. The float it left behind reports the hand.
type Spot = { x: number, y: number }
type Props = { columns: number, rows: number, home: Spot, hand?: Spot }
type Flight = Spot & { stage: 'hand' | 'fall' | 'floor' | 'walk', speed: number, beat: number, sway: number, home: Spot, goal: Spot }

function fly(flight: Flight): Flight | undefined {
  const { stage, x, y, speed, home, goal } = flight, beat = flight.beat + 1
  switch (stage) {
    case 'hand': {
      // Hand positions come in slower than frames. Glide between them.
      const glide = (from: number, to: number) => Math.abs(to - from) < 0.6 ? to : from + 0.5 * (to - from)
      const next = { x: glide(x, goal.x), y: glide(y, goal.y) }
      return { ...flight, ...next, beat, sway: Math.round(next.x) - Math.round(x) }
    }
    case 'fall': return y + speed < home.y ? { ...flight, y: y + speed, speed: speed + 0.5 }
      : { ...flight, stage: 'floor', y: home.y, beat: 0 }
    case 'floor': return beat < 26 ? { ...flight, y: home.y, beat } : { ...flight, stage: 'walk', beat: 0 }
    case 'walk': return x < home.x
      ? { ...flight, beat, y: home.y, x: Math.min(home.x, x + Math.max(2, (home.x - x) / 16)) } : undefined
  }
}

function tumble({ stage, beat, sway }: Flight): Sprite {
  switch (stage) {
    // The legs trail behind, then dangle.
    case 'hand': return [handsUp, body, sway > 0 ? ' 🬀🬀 🬁🬁' : sway < 0 ? '   🬀🬀 🬁🬁' : beat % 8 < 4 ? splay : tuck]
    case 'fall': return [handsUp, '▗▜█████▛▖', splay]
    case 'floor':
      if (beat < 4) return ['', '', '█x██_██x█']
      if (beat < 7) return [crouch, '█x██o██x█', tuck]
      return beat % 8 < 4 ? [' ▐@█o█°▌', body, tuck] : [' ▐°█o█@▌', body, feet]
    case 'walk': return [lookRight, body, beat % 4 < 2 ? ' 🬁🬀  🬁🬁' : '  🬀🬀  🬁🬀']
  }
}

const flight: ClientModule<Props, Flight> = ({ columns, rows, home, hand }, surface) => {
  const { Box } = surface.elements
  const now: Flight = surface.state ?? { ...home, stage: 'hand', speed: 0, beat: 0, sway: 0, home, goal: home }
  const goal = hand ? {
    // Hold it by the scruff, never out of the window or down behind the prompt.
    x: Math.max(0, Math.min(columns - ACTOR, hand.x - 4)), y: Math.max(0, Math.min(home.y, hand.y)),
  } : now.goal
  const stage = !hand && now.stage === 'hand' ? 'fall' : now.stage
  if (!surface.state) {
    const cancel = surface.every(FRAME_MS, () => {
      const next = surface.state && fly(surface.state)
      if (next) return surface.setState(next)
      cancel()
      surface.post('home')
    })
  }
  const isNews = stage !== now.stage || goal.x !== now.goal.x || goal.y !== now.goal.y || home.x !== now.home.x || home.y !== now.home.y
  if (!surface.state || isNews) surface.setState({ ...now, stage, goal, home })

  const { text, paint } = painter(surface.elements)
  const left = Math.round(now.x), top = Math.round(now.y)
  return Box({ width: columns, height: rows, children: [
    Box({ position: 'absolute', left, top, width: ACTOR, height: 3, flexDirection: 'column',
      children: tumble(now).map(row => paint(row + ' '.repeat(ACTOR - [...row].length))) }),
    ...(now.stage === 'floor' ? [Box({ position: 'absolute', top, left: left > 8 ? left - 8 : left + ACTOR + 1,
      children: [text(left > 8 ? '(OOF!)›' : '‹(OOF!)', CREAM)] })] : []),
  ] })
}

export default flight
