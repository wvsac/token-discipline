import type { ClientModule } from 'claude-code'

// Only the 16 cells beside the mascot listen, and only to tell whether a
// cursor is there. Where exactly stays local to this surface.
const proximity: ClientModule<{ width: number, away: boolean }, boolean> = ({ width, away }, surface) => {
  if (surface.isWindowFocused === away) surface.post(away ? 'back' : 'away')
  surface.onPointer(event => {
    if (event.type !== 'move' && event.type !== 'leave' && event.type !== 'enter') return
    const isNear = event.type !== 'leave' && event.x >= 0 && event.x < width && event.y >= 0 && event.y < 3
    if (isNear === (surface.state ?? false)) return
    surface.setState(isNear)
    surface.post(isNear ? 'near' : 'far')
  })
  return surface.elements.Box({ width, height: 3, children: [] })
}

export default proximity
