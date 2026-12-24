import type { Elements } from 'claude-code'
import { ACTOR, IMPACT, LANE, scene, type Mood, type Strike } from './animation.ts'
import { BODY, EYES, type Proximity } from './actor.ts'

const AMBER = '#f0a74c'
const CREAM = '#ffc67a'
const FRAME = '#8291a7'
const CODE = '#8edcba'
const DECK = '#3e495b'
export const GAP = 1

export type Frame = {
  columns: number
  rows: number
  mood: Mood
  phase: number
  proximity: Proximity
  strike?: Strike
  silent: boolean
  floating?: boolean
  hovered?: boolean
}

export function isCompact(columns: number, rows: number) {
  return rows < 3 || columns < GAP + 18 + ACTOR
}

export function artwork({ Box, Text }: Pick<Elements['terminal'], 'Box' | 'Text'>, view: Frame) {
  const { columns, rows, mood, phase, strike, silent } = view
  const text = (value: string, color?: string) =>
    Text({ wrap: 'truncate-end', ...(color ? { color } : { dimColor: true }), children: [value] })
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
    return text(view.floating ? row.replaceAll(' ', '⠀') : row, BODY)
  }

  const small = isCompact(columns, rows)
  const size = small ? (columns < 6 ? 3 : 5) : ACTOR
  const width = Math.min(LANE, columns - size - GAP)
  const { actor, rope, caption, bubble, compact, work, fold, monitor } =
    scene(mood, phase, strike, width, small ? 1 : 3, view.proximity)
  const ink = strike?.frame === IMPACT ? '#ffebad' : AMBER
  const sprite = small ? [paint(size === 3 ? compact : '█' + compact + '█')] : actor.map(paint)
  if (work && !small && fold <= 1) {
    const keys = actor[2]!.slice(1, -1)
    const keycaps = (value: string, color = '#bfcede') =>
      Text({ color, backgroundColor: DECK, children: [value] })
    const key = fold ? null : work.key
    const row = key === null ? [keycaps(keys)] : [keycaps(keys.slice(0, key)), keycaps('▀', BODY)]
    if (key !== null) {
      if (work.secondKey !== undefined) {
        row.push(keycaps(keys.slice(key + 1, work.secondKey)), keycaps('▀', BODY))
      }
      row.push(keycaps(keys.slice((work.secondKey ?? key) + 1)))
    }
    sprite[2] = Box({ children: [text('▐', DECK), ...row, text('▌', DECK)] })
  } else if (work && !small && fold < 5) {
    sprite[2] = text(actor[2]!, fold === 2 ? '#9aaabd' : FRAME)
  }
  const strand = (row: string, space: number) => row.padEnd(space).split(/([▖-▟▀▄█▌▐]+)/u)
    .filter(Boolean).map(part => text(part, /^[▖-▟▀▄█▌▐]/u.test(part) ? '#cf8151' : ink))

  // The moving monitor and the whip share the same fixed-width row.
  const messages = [bubble, caption, !strike && silent ? 'muted' : '']
  const lines = rope.map((row, i) => {
    if (work && !small) {
      const cells = strand(row, width - monitor)
      const border = '─'.repeat(monitor - 2)
      if (i === 0) {
        const title = view.proximity === 2 ? '─ faster?! ───'
          : mood === 'copy' ? '─ copycat ────' : '─ working ────'
        cells.push(text('╭' + (monitor === 16 ? title : border) + '╮', FRAME))
      } else if (i === 2) {
        cells.push(text('╰' + (silent && monitor === 16 ? '─ muted ──────' : border) + '╯', FRAME))
      } else if (monitor === 16) {
        cells.push(text('│ ', FRAME), text('› ', AMBER), text(work.code, CODE),
          text('▏', CREAM), text(' '.repeat(10 - work.code.length) + '│', FRAME))
      } else {
        const inside = monitor - 2
        // Wipe over the existing letters so they stay in the same cells.
        const code = (' › ' + work.code + '▏').padEnd(14).slice(14 - inside)
        cells.push(text('│' + code + '│', FRAME))
      }
      return Box({ children: cells })
    }
    if (small) {
      if (work && width >= 13) {
        const length = Math.min(13, monitor)
        const code = ('› ' + work.code + '▏').slice(-length).padEnd(length)
        return Box({ children: [...strand(row, width - length), text(code, CODE)] })
      }
      const message = bubble || caption
      const label = message.length <= width ? message : strike ? '!' : ''
      return row ? text(row.padEnd(width), ink) : text(label.padStart(width), strike ? CREAM : undefined)
    }
    if (!row) {
      // Spaces pass the mouse through a float. Blank Braille cells keep
      // the approach zone responsive, only in the last 16 free columns.
      const label = messages[i]!
      const pad = view.floating && !strike ? '⠀' : ' '
      return text(label.padStart(16, pad).padStart(width), i === 0 && bubble ? CREAM : undefined)
    }
    return Box({ children: strand(row, width) })
  })
  const greeting = text(work ? "╭─ I'M BUSY! ──╮" : '(EASY, BOSS!)›', CREAM)
  if (view.hovered && !small) {
    lines[0] = Box({ width, justifyContent: 'flex-end', children: [greeting] })
  }
  return { lines, sprite, width, size, greeting }
}
