import type { Shot } from './sprites.ts'

// Short scenes that play over whatever else is going on, and the scenes of
// work. All of them lie on one reel, so a single number tells the host and
// the float what to draw.
export const reel: (Shot & { next?: number })[] = []

// Add one take for each line. A take ends with its last shot, unless it goes
// on to another place on the reel.
export function film(lines: readonly string[], shoot: (line: string, take: number) => Shot[], onward?: (start: number) => number) {
  return lines.map((line, i) => {
    const start = reel.length
    const take = shoot(line, i)
    take.forEach((shot, i) => reel.push({ ...shot, next: i < take.length - 1 ? start + i + 1 : onward?.(start) }))
    return start
  })
}

export function actShot(phase: number) {
  return reel[phase] ?? reel[0]!
}
