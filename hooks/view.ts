import type { Elements } from 'claude-code'
import { ACTOR, IMPACT, LANE, scene, type Mood, type Strike } from './animation.ts'
import { BODY, EYES } from './actor.ts'
import type { Preferences } from './settings.ts'

const AMBER = '#f0a74c'
const CREAM = '#ffc67a'
const FRAME = '#8291a7'
const CODE = '#8edcba'
const DECK = '#3e495b'
// Claude Code reserves a single column for the focus bar of a button with a Box.
const FOCUS = 1

type View = {
  columns: number
  rows: number
  mood: Mood
  phase: number
  strike?: Strike
  prefs: Preferences
  onPress: () => void
}

export function draw({ Box, Button, Text }: Elements['terminal'], view: View) {
  const { columns, rows, mood, phase, strike, prefs, onPress } = view
  const silent = prefs.muted || !prefs.volume
  const text = (value: string, color?: string) =>
    Text({ wrap: 'truncate-end', ...(color ? { color } : { dimColor: true }), children: [value] })
  const paint = (row: string) => {
    // Leave the logo's quarter-block cutouts transparent. Only fill the
    // central rectangle behind a reaction, keeping its half-block edges.
    if (/^█[█▄▇]+█$/.test(row)) {
      return Text({ color: BODY, backgroundColor: EYES, children: [row] })
    }
    const face = /^([ ▐]*)([^ ▐▌]+)([ ▌]*)$/.exec(row)
    if (face && face[2]!.includes('█') && /[^▀-▟]/u.test(face[2]!)) {
      return Box({ children: [
        text(face[1]!, BODY),
        Text({ color: EYES, backgroundColor: BODY, children: [face[2]!.replaceAll('█', ' ')] }),
        text(face[3]!, BODY),
      ] })
    }
    return text(row, BODY)
  }

  const small = rows < 3 || columns < FOCUS + 18 + ACTOR
  const size = small ? (columns < 6 ? 3 : 5) : ACTOR
  const width = Math.min(LANE, columns - size - FOCUS)
  const { actor, rope, caption, bubble, compact, work } = scene(mood, phase, strike, width, small ? 1 : 3)
  const ink = strike?.frame === IMPACT ? '#ffebad' : AMBER
  const sprite = small ? [paint(size === 3 ? compact : '█' + compact + '█')] : actor.map(paint)
  if (work && !small) {
    const keys = actor[2]!.slice(1, -1)
    const keycaps = (value: string, color = '#bfcede') =>
      Text({ color, backgroundColor: DECK, children: [value] })
    const key = work.key
    const row = key === null ? [keycaps(keys)] : [
      keycaps(keys.slice(0, key)), keycaps('▀', BODY), keycaps(keys.slice(key + 1)),
    ]
    sprite[2] = Box({ children: [text('▐', DECK), ...row, text('▌', DECK)] })
  }
  // A Box child makes the sprite a clickable card. Avoid 'plain', which
  // would also print the focused shortcut to the left of the drawing.
  const button = Button({
    key: 'strike', label: 'Whip Claude', hotkey: prefs.key, onPress,
    children: [Box({ width: size, flexDirection: 'column', children: sprite })],
  })
  // Clip just the card's leading focus column. Keep the sprite's real
  // button and leave a blank cell between it and the caption.
  const mascot = Box({
    width: size, marginLeft: FOCUS, overflow: 'hidden', justifyContent: 'flex-end',
    children: [Box({ width: size + FOCUS, flexShrink: 0, children: [button] })],
  })

  // Keep the lane outside the press target. Only the mascot should react.
  const messages = [bubble, caption, !strike && silent ? 'muted' : '']
  const lines = rope.map((row, i) => {
    if (work && !small) {
      const gap = ' '.repeat(width - 16)
      if (i === 0) return text(gap + '╭─ working ────╮', FRAME)
      if (i === 2) return text(gap + (silent ? '╰─ muted ──────╯' : '╰──────────────╯'), FRAME)
      return Box({ children: [
        text(gap + '│ ', FRAME), text('› ', AMBER), text(work.code, CODE),
        text('▏', CREAM), text(' '.repeat(10 - work.code.length) + '│', FRAME),
      ] })
    }
    if (small) {
      if (work && width >= 13) {
        return text(('› ' + work.code + '▏').padEnd(13).padStart(width), CODE)
      }
      const message = bubble || caption
      const label = message.length <= width ? message : strike ? '!' : ''
      return row ? text(row.padEnd(width), ink) : text(label.padStart(width), strike ? CREAM : undefined)
    }
    if (!row) return text(messages[i]!.padStart(width), i === 0 && bubble ? CREAM : undefined)
    const parts = row.padEnd(width).split(/([▖-▟▀▄█▌▐]+)/u).filter(Boolean)
    return Box({ children: parts.map(part => text(part, /^[▖-▟▀▄█▌▐]/u.test(part) ? '#cf8151' : ink)) })
  })
  const lane = Box({ width, flexDirection: 'column', children: lines })
  return Box({ justifyContent: 'flex-end', children: width ? [lane, mascot] : [mascot] })
}
