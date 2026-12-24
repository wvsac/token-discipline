import type { Elements } from 'claude-code'
import type { Preferences } from './settings.ts'
import { artwork, GAP, type Frame } from './frame.ts'

type View = Omit<Frame, 'silent'> & {
  watching: boolean
  prefs: Preferences
  onPress: () => void
}

// On the main screen only, Claude Code provides a focusable band.
export function draw(elements: Elements['terminal'], view: View) {
  const { Box, Button, Client } = elements
  const { prefs, onPress } = view
  const { lines, sprite, width, size, greeting } = artwork(elements, {
    ...view, silent: prefs.muted || !prefs.volume,
  })
  // A Box child makes the sprite a clickable card. Avoid 'plain', which
  // would also print the focused shortcut to the left of the drawing.
  const button = Button({
    key: 'strike', label: 'Whip Claude', hotkey: prefs.key, onPress,
    children: [Box({ width: size, flexDirection: 'column', children: sprite })],
  })
  // Clip just the card's leading focus column. Keep the sprite's real
  // button and leave a blank cell between it and the caption.
  const mascot = Box({
    width: size, marginLeft: GAP, overflow: 'hidden', justifyContent: 'flex-end',
    ...(view.watching ? { hover: { scope: 'mascot' } } : {}),
    children: [Box({ width: size + GAP, flexShrink: 0, children: [button] })],
  })

  if (view.watching) {
    // Nothing overlaps the button. Even its eyes remain a native click target.
    lines.push(Box({ position: 'absolute', top: 0, right: 0, width: 16, height: 3, children: [
      Client({ key: 'watch', module: './proximity.ts', width: 16, height: 3, props: { width: 16 } }),
    ] }))
    lines.push(Box({ position: 'absolute', top: 0, right: 0, display: 'none',
      hover: { scope: 'mascot', display: 'flex' },
      children: [greeting] }))
  }
  const lane = Box({ width, flexDirection: 'column', children: lines })
  return Box({ justifyContent: 'flex-end', children: width ? [lane, mascot] : [mascot] })
}
