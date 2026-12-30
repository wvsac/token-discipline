import type { ClientModule } from 'claude-code'
import { ACTOR } from './actor.ts'
import { TICK_MS } from './animation.ts'
import type { Still } from './flight.ts'
import { painter } from './frame.ts'
import { CREAM } from './sprites.ts'

// Plays the places a flying mascot passes until the host draws again. The region
// just holds them all and is blank Braille otherwise: the conversation under a
// client is wiped each time it moves by itself, so nothing may show through.
type Props = { beat: number, left: number, top: number, width: number, height: number, stills: readonly Still[], isHeld: boolean }
type State = { beat: number, tick: number, isHolding?: boolean }

const airborne: ClientModule<Props, State> = ({ beat, left, top, width, height, stills, isHeld }, surface) => {
  const { Box } = surface.elements, { text, paint } = painter(surface.elements, true)
  const state = surface.state?.beat === beat ? surface.state : { ...surface.state, beat, tick: 0 }
  if (state !== surface.state) {
    surface.setState(state)
    const cancel = surface.every(TICK_MS, () => {
      const now = surface.state
      if (now?.beat !== beat || now.tick >= stills.length - 1) return cancel()
      surface.setState({ ...now, tick: now.tick + 1 })
    })
  }
  // Caught in the air. The region moves along, but its place in the window is known.
  surface.onPointer(e => {
    const now = surface.state!, { x, y } = stills[now.tick]!, at = { x: left + e.x, y: top + e.y }
    if (e.type === 'down' && e.button === 'left' && at.x >= x && at.x < x + ACTOR && at.y >= y && at.y < y + 3) surface.setState({ ...now, isHolding: true })
    else if (!now.isHolding) return
    if (e.type === 'up' || e.type === 'move' && !e.button) {
      surface.setState({ ...now, isHolding: false })
      surface.post('drop')
    } else if (e.type === 'down' || e.type === 'move') surface.post(at)
  })
  if (isHeld && !state.isHolding) surface.post('drop') // drawn anew, and the hand is gone
  const { x, y, rows, say } = stills[state.tick]!, blank = (cells: number) => text('⠀'.repeat(cells))
  return Box({ width, height, flexDirection: 'column', children: Array.from({ length: height }, (_, i) => {
    const line = rows[top + i - y]
    if (!line) return blank(width)
    const cells = [paint(line)]
    let from = x, to = x + ACTOR
    if (say && top + i === y) {
      if (say.x < x) { cells.unshift(text(say.text, CREAM), blank(x - say.x - say.text.length)); from = say.x }
      else { cells.push(blank(say.x - to), text(say.text, CREAM)); to = say.x + say.text.length }
    }
    return Box({ children: [blank(from - left), ...cells, blank(left + width - to)] })
  }) })
}

export default airborne
