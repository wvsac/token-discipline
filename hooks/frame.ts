import type { Elements } from 'claude-code'
import { ACTOR, IMPACT, LANE, scene, type Extra, type Mood, type Strike } from './animation.ts'
import { AMBER, BODY, CODE, CREAM, EYES, FRAME, PINK, SMOKE, type Piece } from './sprites.ts'

const DECK = '#3e495b'
const KEYS = '#bfcede'
export const GAP = 1

export type Frame = Extra & {
  columns: number
  rows: number
  mood: Mood
  phase: number
  strike?: Strike
  silent: boolean
  floating?: boolean
}
type Kit = Pick<Elements['terminal'], 'Box' | 'Text'>

export function isCompact(columns: number, rows: number) {
  return rows < 3 || columns < GAP + 18 + ACTOR
}

export function painter({ Box, Text }: Kit, floating = false) {
  const text = (value: string, color?: string, backgroundColor?: string) => Text({
    wrap: 'truncate-end', ...(color ? { color } : { dimColor: true }), ...(backgroundColor ? { backgroundColor } : {}), children: [value],
  })
  const paint = (row: string) => {
    // Leave the logo's quarter-block cutouts transparent. Only fill the
    // central rectangle behind a reaction, keeping its half-block edges.
    if (/^█[█▄▇]+█$/.test(row)) {
      return Text({ color: BODY, backgroundColor: EYES, children: [row] })
    }
    const face = /^([ ▐▖▗]*)([^ ▐▌]+)([ ▌▗▖]*)$/.exec(row)
    if (face && face[2]!.includes('█') && /[^▀-▟]/u.test(face[2]!)) {
      return Box({ children: [
        text(face[1]!, BODY),
        Text({ color: EYES, backgroundColor: BODY, children: [face[2]!.replaceAll('█', ' ')] }),
        text(face[3]!, BODY),
      ] })
    }
    // A button shows its label in place of a blank card, hence the blank Braille.
    return text(floating || !row.trim() ? row.replaceAll(' ', '⠀') : row, BODY)
  }
  return { text, paint }
}

export function artwork(kit: Kit, view: Frame) {
  const { Box, Text } = kit
  const { columns, rows, mood, phase, strike, silent } = view
  const { text, paint } = painter(kit, view.floating)

  const small = isCompact(columns, rows)
  const size = small ? (columns < 6 ? 3 : 5) : ACTOR
  const width = Math.min(LANE, columns - size - GAP)
  const { actor, rope, caption, bubble, label, compact, work, fold, monitor, props, tint, grip } =
    scene(mood, phase, strike, width, small ? 1 : 3, view)
  const ink = strike && Math.floor(strike.frame) === IMPACT ? '#ffebad' : AMBER
  const sprite = small ? [paint(size === 3 ? compact : '█' + compact + '█')]
    : actor.map((row, i) => tint[i] ? text(row, tint[i]) : paint(row))
  if (!small) for (const [, y, value, color] of grip) sprite[y] = Box({ children: [text(value, color), paint(actor[y]!.slice(1))] })
  if (work && !small && fold <= 1) {
    const [deck, tone] = work.isHot ? ['#7a3b2e', '#ffb56b'] : [DECK, KEYS]
    const keys = actor[2]!.slice(1, -1)
    const keycaps = (value: string, color = tone) =>
      Text({ color, backgroundColor: deck, children: [value] })
    const key = fold ? null : work.key
    const row = key === null ? [keycaps(keys)] : [keycaps(keys.slice(0, key)), keycaps('▀', BODY)]
    if (key !== null) {
      if (work.secondKey !== undefined) {
        row.push(keycaps(keys.slice(key + 1, work.secondKey)), keycaps('▀', BODY))
      }
      row.push(keycaps(keys.slice((work.secondKey ?? key) + 1)))
    }
    sprite[2] = Box({ children: [text('▐', deck), ...row, text('▌', deck)] })
    if (work.isHot) {
      const puffs = phase % 2 ? '░▒' : '▒░'
      sprite[0] = Box({ children: [text(puffs[0]!, SMOKE), paint(actor[0]!.slice(1, -1)), text(puffs[1]!, SMOKE)] })
    }
  } else if (work && !small && fold < 5) {
    sprite[2] = text(actor[2]!, fold === 2 ? '#9aaabd' : FRAME)
  }
  const strand = (row: string, space: number) => row.padEnd(space).split(/([▖-▟▀▄█▌▐]+)/u)
    .filter(Boolean).map(part => text(part, /^[▖-▟▀▄█▌▐]/u.test(part) ? '#cf8151' : ink))

  // Lay the props and the words out from the mascot's side of the lane.
  // Whatever doesn't fit whole stays in the wings.
  const pieces: Piece[] = [...props, [-bubble.length, 0, bubble, CREAM], [-caption.length, 1, caption]]
  if (!strike && silent && !props.length) pieces.push([-5, 2, 'muted'])
  const lay = (y: number) => {
    const cells: ReturnType<typeof text>[] = []
    let at = 0
    // Spaces pass the mouse through a float. Blank Braille cells keep
    // the approach zone responsive, only in the last 16 free columns.
    const skip = (to: number) => {
      const free = Math.max(0, Math.min(to, width - 16) - at)
      if (to > at) cells.push(text(' '.repeat(free) + (view.floating && !strike ? '⠀' : ' ').repeat(to - at - free)))
    }
    const row = pieces.filter(piece => piece[1] === y && piece[2] && width + piece[0] >= 0).sort((a, b) => a[0] - b[0])
    for (const [x, , value, color, background] of row) {
      // Things in flight may cross. What is in the way hides a part of them.
      const start = Math.max(at, width + x), shown = [...value].slice(start - width - x)
      skip(start)
      cells.push(text(shown.join(''), color, background))
      at = start + shown.length
    }
    skip(width)
    return Box({ children: cells })
  }

  const picture = work?.picture && work.picture.padStart((14 + work.picture.length) >> 1).padEnd(14)
  // The moving monitor and the whip share the same fixed-width row.
  const lines = rope.map((row, i) => {
    if (work && !small) {
      const cells = strand(row, width - monitor)
      const border = '─'.repeat(monitor - 2)
      if (i === 0) {
        const title = '─ ' + (work.title ?? 'working') + ' '
        cells.push(text('╭' + (monitor === 16 ? title.padEnd(14, '─') : border) + '╮', FRAME))
      } else if (i === 2) {
        cells.push(text('╰' + (silent && monitor === 16 ? '─ muted ──────' : border) + '╯', FRAME))
      } else if (monitor === 16 && picture) {
        cells.push(text('│', FRAME), text(picture, CREAM), text('│', FRAME))
      } else if (monitor === 16) {
        cells.push(text('│ ', FRAME), text('› ', AMBER), text(work.code, CODE),
          work.isErasing ? text('▊', PINK) : text('▏', CREAM), text(' '.repeat(10 - work.code.length) + '│', FRAME))
      } else {
        const inside = monitor - 2
        // Wipe over the existing letters so they stay in the same cells.
        const code = (picture || (' › ' + work.code + '▏').padEnd(14)).slice(14 - inside)
        cells.push(text('│' + code + '│', FRAME))
      }
      return Box({ children: cells })
    }
    if (small) {
      if (work && width >= 13) {
        const length = Math.min(13, monitor)
        const code = (work.picture ?? '› ' + work.code + '▏').slice(-length).padEnd(length)
        return Box({ children: [...strand(row, width - length), text(code, CODE)] })
      }
      const message = [bubble, caption, label].find(Boolean) ?? ''
      const words = message.length <= width ? message : strike ? '!' : ''
      return row ? text(row.padEnd(width), ink) : text(words.padStart(width), strike ? CREAM : undefined)
    }
    return row ? Box({ children: strand(row, width) }) : lay(i)
  })
  return { lines, sprite, width, size }
}
