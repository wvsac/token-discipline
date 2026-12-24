import type { ClientModule } from 'claude-code'

// Only the 16 cells beside the mascot listen. Keep pointer coordinates
// local to this surface and post only when crossing a distance threshold.
const proximity: ClientModule<{ width: number }, number> = ({ width }, surface) => {
  surface.onPointer(event => {
    if (event.type !== 'move' && event.type !== 'leave' && event.type !== 'enter') return
    const gap = width - event.x
    const outside = event.type === 'leave' || gap < 1 || gap > width || event.y < 0 || event.y >= 3
    const zone = outside ? 0 : gap <= 6 ? 2 : 1
    if (zone === (surface.state ?? 0)) return
    surface.setState(zone)
    surface.post(zone)
  })
  return surface.elements.Box({ width, height: 3, children: [] })
}

export default proximity
