import { actShot, cues } from '../hooks/acts.ts'

// A session opens with the mascot climbing on stage and a blink. Most tests
// begin after that, once it stands at rest.
let ms = actShot(cues.settle[0]! + 1).delay
for (let at: number | undefined = cues.arrive[0]; at !== undefined; at = actShot(at).next) ms += actShot(at).delay
export const ENTRANCE = ms

// Sunday noon, wherever the tests run. On weekdays after five the mascot has
// plans of its own.
export const SUNDAY = new Date(2026, 0, 4, 12).getTime()
