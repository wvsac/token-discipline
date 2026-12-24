import type { Beneath, ClientModule } from 'claude-code'
import { ACTOR } from './actor.ts'
import { FRAME_MS } from './animation.ts'
import { artwork, GAP, isCompact, type Frame } from './frame.ts'

// Find a contiguous gap in the right corner. Prefer all three rows, then
// a compact face on a single clear row. Never draw over reported output.
function layout(columns: number, rows: number, beneath: readonly Beneath[]) {
  function gap(top: number, height: number) {
    const occupied = beneath.filter(b => b.y < top + height && b.y + b.rows > top)
    let best = { left: 0, top, rows: height, columns: 0 }
    let run = 0
    for (let x = columns - 1; x >= 0; x--) {
      if (occupied.some(b => x < b.x + b.columns && x + 1 > b.x)) run = 0
      else if (++run > best.columns) best = { left: x, top, rows: height, columns: run }
    }
    return best
  }
  const full = gap(0, rows)
  if (!isCompact(full.columns, rows)) return full
  let best = gap(rows - 1, 1)
  for (let top = rows - 2; top >= 0; top--) {
    const candidate = gap(top, 1)
    if (candidate.columns > best.columns) best = candidate
  }
  return best
}

type Props = Pick<Frame, 'columns' | 'rows' | 'mood' | 'phase' | 'strike' | 'silent'>
type State = { zone: 0 | 1 | 2 | 3, frame?: number }

const pet: ClientModule<Props, State> = (props, surface) => {
  const { Box } = surface.elements
  const slot = layout(props.columns, props.rows, surface.beneath)
  const small = isCompact(slot.columns, slot.rows)
  const size = small ? (slot.columns < 6 ? 3 : 5) : ACTOR
  const edge = slot.left + slot.columns - size
  const watch = !small && !props.strike && ['idle', 'busy', 'copy'].includes(props.mood)

  // BesidePrompt floats have no native buttons or keyboard focus. Only a
  // left press within the sprite counts, even when the display moves.
  surface.onPointer(e => {
    const inside = e.type !== 'leave' && slot.columns >= 5 &&
      e.y >= slot.top && e.y < slot.top + slot.rows && e.x >= slot.left && e.x < edge + size
    const onPet = inside && e.x >= edge
    if (e.type === 'down' && e.button === 'left' && onPet && !props.strike) {
      surface.post('strike')
      return
    }
    const distance = edge - GAP - e.x
    const zone = !inside || !watch ? 0 : onPet ? 3 : distance <= 6 ? 2 : distance <= 16 ? 1 : 0
    if (zone !== (surface.state?.zone ?? 0)) surface.setState({ ...surface.state, zone })
  })
  if (slot.columns < 5) return Box({ children: [] })
  const zone = watch ? surface.state?.zone ?? 0 : 0
  // Host snapshots arrive every other frame. Fill the intervening pose
  // locally, leaving contact and audio together on the host's even tick.
  let strike = props.strike
  if (strike && !surface.isMotionReduced) {
    const frame = strike.frame
    if (surface.state?.frame === frame + 1) strike = { ...strike, frame: frame + 1 }
    else if (surface.state?.frame !== frame) {
      surface.setState({ zone: 0, frame })
      const cancel = surface.every(FRAME_MS, () => {
        cancel()
        if (surface.state?.frame === frame) surface.setState({ zone: 0, frame: frame + 1 })
      })
    }
  }
  const { sprite, width, lines } = artwork(surface.elements, {
    ...props, ...slot, strike, floating: true, proximity: zone === 3 ? 2 : zone, hovered: zone === 3,
  })
  return Box({ marginLeft: slot.left, marginTop: slot.top, width: slot.columns, height: slot.rows,
    children: [
      Box({ width, flexDirection: 'column', children: lines }),
      Box({ width: size, marginLeft: GAP, flexDirection: 'column', children: sprite }),
    ],
  })
}

export default pet
