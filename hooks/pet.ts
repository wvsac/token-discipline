import type { Beneath, ClientModule } from 'claude-code'
import { ACTOR, type Look } from './actor.ts'
import { TICK_MS, later, motion } from './animation.ts'
import { artwork, GAP, type Frame } from './frame.ts'
import { GAUGE, depthOf, isMark } from './gauge.ts'

// A float of a single row looks for a gap between the words.
function gap(columns: number, text: readonly Beneath[]) {
  let best = { left: 0, columns: 0 }, run = 0
  for (let x = columns - 1; x >= 0; x--) {
    if (text.some(b => x < b.x + b.columns && x + 1 > b.x)) run = 0
    else if (++run > best.columns) best = { left: x, columns: run }
  }
  return best
}

// With three rows it stands clear of the text by going down behind the prompt,
// up to two rows of the three. If the desk would cover the last row even so, it
// stays away, which adds three. And from text right at its feet nothing helps, so
// the mascot stands in front of that.
function squeeze(columns: number, rows: number, room: number, text: readonly Beneath[]) {
  const foot = (width: number) => Math.max(0, ...text.filter(b => b.x + b.columns > columns - width).map(b => Math.min(rows, Math.ceil(b.y + b.rows))))
  const own = foot(GAP + ACTOR) % rows, all = room > GAP + ACTOR ? foot(room) : own
  return all < rows ? all : rows + own
}

// Petting is a hand going back and forth. Follow it to where it turns.
type Stroke = { edge: number, way: number, count: number }

function follow(x: number, stroke: Stroke = { edge: x, way: 0, count: 0 }): Stroke {
  const moved = x - stroke.edge, way = Math.sign(moved)
  if (way && way === stroke.way) return { ...stroke, edge: x }
  return Math.abs(moved) > 2 ? { edge: x, way, count: stroke.count + 1 } : stroke
}

type Props = Omit<Frame, 'floating' | 'look' | 'under'> & { room: number, away: boolean, isHeld: boolean, isAway: boolean, isGripped: boolean, isCovered: boolean, sent: boolean }
type State = {
  look?: Look
  press?: { x: number, y: number }
  stroke?: Stroke
  isDragging?: boolean
  depth?: number
  // The host's drawing on show, and how many ticks ago it arrived.
  tween?: { of: string, ticks: number }
  // How tightly the text has it squeezed, and the latest try to stand up again.
  duck?: { tightness: number, tries: number, isRising: boolean }
}

const pet: ClientModule<Props, State> = (props, surface) => {
  const { Box } = surface.elements
  const update = (edit: Partial<State>) => surface.setState({ ...surface.state, ...edit })
  const { duck, tween } = surface.state ?? {}
  // What you send is painted from edge to edge, whatever its length, and the
  // mascot stays in front of it. At any other time the same shape is a line of
  // text that ends at the very edge.
  const isBand = (b: Beneath) => props.sent && b.kind === 'conversation' && b.columns >= props.columns
  // The marks under the last row are no text. They outlast the grip for a moment.
  const marks = props.columns - GAUGE
  const heard = depthOf(surface.beneath, marks, props.rows) ?? (props.isCovered ? surface.state?.depth : undefined)
  const depth = props.isGripped || surface.state?.depth !== undefined ? heard : undefined
  const isText = (b: Beneath) => !isBand(b) && !(depth !== undefined && isMark(b, marks))
  const text = surface.beneath.filter(isText), small = props.rows < 3

  // Text scrolling by takes the room and gives it back several times a
  // second. Go down at once, but come up only after a quiet moment.
  const wanted = small || !props.room ? 0 : squeeze(props.columns, props.rows, props.room, text)
  const held = props.room ? duck?.tightness ?? 0 : 0
  if (duck && !props.room) update({ duck: undefined })
  else if (wanted > held || duck?.isRising && wanted === held) {
    update({ duck: { tightness: wanted, tries: duck?.tries ?? 0, isRising: false } })
  } else if (duck && wanted < held && !duck.isRising) {
    const tries = duck.tries + 1
    update({ duck: { ...duck, tries, isRising: true } })
    const cancel = surface.every(700, () => {
      cancel()
      const now = surface.state?.duck
      if (now?.isRising && now.tries === tries) update({ duck: undefined })
    })
  }
  const tightness = Math.max(wanted, held), top = tightness % props.rows
  const lane = small ? gap(props.columns, text) : tightness < props.rows ? { left: 0, columns: props.columns }
    : { left: props.columns - GAP - ACTOR, columns: GAP + ACTOR }
  const rows = Array.from({ length: props.rows - top }, (_, y) => surface.beneath.filter(b => b.y < top + y + 1 && b.y + b.rows > top + y))
  // The host cuts off what is behind a menu.
  const isCut = rows.every(row => row.some(b => b.kind === 'interface' && b.x + b.columns > props.columns - ACTOR))
  const slot = { ...lane, top, rows: rows.length, ...(isCut ? { columns: 0 } : {}) }
  const under = rows.map(row => row.some(isBand) ? 'band' : row.some(isText) ? 'text' : undefined)
  const size = small ? (slot.columns < 6 ? 3 : 5) : ACTOR
  const edge = slot.left + slot.columns - size

  // The float keeps hearing a held pointer past its own edges. Count from its
  // bottom right corner, the one the host knows the place of.
  // The host draws the mascot over the conversation as soon as it knows where the
  // last row is, and that can be told from here alone.
  const report = (x: number, y: number) => surface.post({ x: x - props.columns, y: y - props.rows, depth: depth ?? null })
  if (depth !== surface.state?.depth) {
    update({ depth })
    surface.post({ depth: depth ?? null })
  }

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
      if (e.button === 'left') {
        surface.post('grab')
        return update({ press: { x: e.x, y: e.y }, stroke: undefined })
      }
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
    if (state.press && !press) surface.post('drop')
    if (press && isPull && props.rows > 2) {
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
  if (props.isAway) {
    // A dialog may have dropped this drawing in mid-air.
    if (props.isHeld && !surface.state?.isDragging) surface.post('drop')
    return Box({ children: [] })
  }
  if (slot.columns < 5) return Box({ children: [] })
  // Fill in what moves until the host draws again, but never step ahead of it.
  // The crack and its sound belong together, on the host's own tick.
  const span = surface.isMotionReduced ? 0 : motion(props)
  const { strike, slide, mood, phase } = props
  const of = strike ? 'whip ' + strike.frame : slide ? 'desk ' + slide.frame : mood + phase
  if (span && tween?.of !== of) {
    update({ tween: { of, ticks: 0 } })
    const cancel = surface.every(TICK_MS, () => {
      const now = surface.state?.tween
      if (now?.of !== of || now.ticks + 1 >= span) return cancel()
      update({ tween: { of, ticks: now.ticks + 1 } })
    })
  }
  const { sprite, width, lines } = artwork(surface.elements, {
    ...later(props, span && tween?.of === of ? tween.ticks : 0), columns: slot.columns, under, floating: true, look: surface.state?.look,
  })
  return Box({ marginLeft: slot.left, marginTop: slot.top, width: slot.columns, height: slot.rows, justifyContent: 'flex-end',
    children: [
      Box({ width, flexDirection: 'column', children: lines.slice(0, slot.rows) }),
      Box({ width: size, marginLeft: GAP, flexDirection: 'column', children: sprite.slice(0, slot.rows) }),
    ],
  })
}

export default pet
