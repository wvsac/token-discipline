import type { Beneath, ClientModule } from 'claude-code'
import { ACTOR, rest, type Look } from './actor.ts'
import { actShot } from './acts.ts'
import { FRAME_MS, SLIDE_END } from './animation.ts'
import { artwork, GAP, isCompact, type Frame } from './frame.ts'

// Find a contiguous gap in the right corner. Prefer all three rows, then
// a compact face on a single clear row, the same one as before if it can.
// Never draw over reported output.
function layout(columns: number, rows: number, beneath: readonly Beneath[], isDucked: boolean, last?: number) {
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
  const hasRoom = !isCompact(full.columns, rows)
  if (hasRoom && !isDucked) return { ...full, hasRoom }
  let best = gap(last ?? rows - 1, 1)
  if (last !== undefined && best.columns > 5) return { ...best, hasRoom }
  for (let top = rows - 1; top >= 0; top--) {
    const candidate = gap(top, 1)
    if (candidate.columns > best.columns) best = candidate
  }
  return { ...best, hasRoom }
}

// Petting is a hand going back and forth. Follow it to where it turns.
type Stroke = { edge: number, way: number, count: number }

function follow(x: number, stroke: Stroke = { edge: x, way: 0, count: 0 }): Stroke {
  const moved = x - stroke.edge, way = Math.sign(moved)
  if (way && way === stroke.way) return { ...stroke, edge: x }
  return Math.abs(moved) > 2 ? { edge: x, way, count: stroke.count + 1 } : stroke
}

type Props = Omit<Frame, 'floating' | 'look'> & { away: boolean, held: boolean }
type State = {
  look?: Look
  press?: { x: number, y: number }
  stroke?: Stroke
  isDragging?: boolean
  // The host's frame on show, and whether it is time for the one after it.
  tween?: { of: number, isDue: boolean }
  // Squeezed into one row, which one, and the latest try to stand up again.
  duck?: { top: number, tries: number, isRising: boolean }
}

const pet: ClientModule<Props, State> = (props, surface) => {
  const { Box } = surface.elements
  const update = (edit: Partial<State>) => surface.setState({ ...surface.state, ...edit })
  const { duck, tween } = surface.state ?? {}
  const slot = layout(props.columns, props.rows, surface.beneath, duck !== undefined, duck?.top)
  const small = isCompact(slot.columns, slot.rows)
  const size = small ? (slot.columns < 6 ? 3 : 5) : ACTOR
  const edge = slot.left + slot.columns - size

  // Text scrolling by takes the room and gives it back several times a
  // second. Duck at once, but stand up only after a quiet moment.
  if (props.rows > 2) {
    if (!slot.hasRoom && (!duck || duck.isRising || duck.top !== slot.top)) {
      update({ duck: { top: slot.top, tries: duck?.tries ?? 0, isRising: false } })
    } else if (slot.hasRoom && duck && !duck.isRising) {
      const tries = duck.tries + 1
      update({ duck: { ...duck, tries, isRising: true } })
      const cancel = surface.every(700, () => {
        cancel()
        const now = surface.state?.duck
        if (now?.isRising && now.tries === tries) update({ duck: undefined })
      })
    }
  }

  // The float keeps hearing a held pointer past its own edges. Count from its
  // bottom right corner, the one the host knows the place of.
  const report = (x: number, y: number) => surface.post({ x: x - props.columns, y: y - props.rows })

  // BesidePrompt floats have no native buttons or keyboard focus. Only a
  // press within the sprite counts, even when the display moves.
  surface.onPointer(e => {
    const state = surface.state ?? {}
    const { stroke } = state
    if (state.isDragging) {
      if (e.type === 'move' && e.button) return report(e.x, e.y)
      if (e.type !== 'up' && e.type !== 'move') return
      surface.post('drop')
      return update({ isDragging: false })
    }
    const inside = e.type !== 'leave' && slot.columns >= 5 &&
      e.y >= slot.top && e.y < slot.top + slot.rows && e.x >= slot.left && e.x < edge + size
    const onPet = inside && e.x >= edge
    if (e.type === 'down' && onPet && !props.strike) {
      if (e.button === 'right') return surface.post('cookie')
      if (e.button === 'left') return update({ press: { x: e.x, y: e.y }, stroke: undefined })
    }
    // A press can become a click or a pull. Crossing into the next cell is
    // only a wobble, and the whip waits for the button to come up.
    const isPull = state.press !== undefined && (Math.abs(e.x - state.press.x) > 2 || Math.abs(e.y - state.press.y) > 1)
    if (e.type === 'up' && state.press) {
      if (!isPull) surface.post('strike')
      return update({ press: undefined })
    }
    // The button can come up where nobody reports it.
    const press = e.type === 'move' && !e.button ? undefined : state.press
    if (press && isPull && !small) {
      const isDragging = !surface.isMotionReduced && !props.strike
      if (isDragging) report(e.x, e.y)
      return update({ press: undefined, isDragging })
    }

    // A cursor may be here to strike, to stroke or just passing. Watch it.
    const distance = edge - GAP - e.x
    const look = !inside || distance > 16 ? undefined
      : onPet ? Math.sign(Math.trunc((e.x - edge - 4) / 2)) as Look : -1
    const next: State = { ...state, press, look }
    if (e.type === 'move' && inside && distance <= 6 && !press && !small) {
      const { count, way } = next.stroke = follow(e.x, stroke)
      if (count > (stroke?.count ?? 0)) {
        if (count > 2) surface.post(way > 0 ? 'right' : 'left')
        const cancel = surface.every(1200, () => {
          cancel()
          if (surface.state?.stroke?.count === count) update({ stroke: undefined })
        })
      }
    }
    if ((['look', 'press', 'stroke'] as const).some(key => next[key] !== state[key])) surface.setState(next)
  })

  if (surface.isWindowFocused === props.away) surface.post(props.away ? 'back' : 'away')
  if (props.held) {
    // A dialog may have dropped this drawing in mid-air.
    if (!surface.state?.isDragging) surface.post('drop')
    return Box({ children: [] })
  }
  if (slot.columns < 5) return Box({ children: [] })
  // Host snapshots arrive every other frame. Fill the intervening pose
  // locally, leaving contact and audio together on the host's even tick.
  let { strike, slide, phase } = props
  const beat = strike ? strike.frame : slide ? 100 + slide.frame : rest(props).delay === FRAME_MS ? 1000 + phase : undefined
  if (beat !== undefined && !surface.isMotionReduced) {
    if (tween?.of !== beat) {
      update({ tween: { of: beat, isDue: false } })
      const cancel = surface.every(FRAME_MS, () => {
        cancel()
        if (surface.state?.tween?.of === beat) update({ tween: { of: beat, isDue: true } })
      })
    } else if (tween.isDue) {
      if (strike) strike = { ...strike, frame: strike.frame + 1 }
      else if (slide) slide = { ...slide, frame: Math.min(SLIDE_END, slide.frame + 1) }
      else phase = actShot(phase).next ?? phase
    }
  }
  const { sprite, width, lines } = artwork(surface.elements, {
    ...props, ...slot, strike, slide, phase, floating: true, look: surface.state?.look,
  })
  return Box({ marginLeft: slot.left, marginTop: slot.top, width: slot.columns, height: slot.rows,
    children: [
      Box({ width, flexDirection: 'column', children: lines }),
      Box({ width: size, marginLeft: GAP, flexDirection: 'column', children: sprite }),
    ],
  })
}

export default pet
