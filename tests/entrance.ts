import { actShot, cues } from '../hooks/acts.ts'

// A session opens with the mascot climbing on stage and a blink. Most tests
// begin after that, once it stands at rest.
let ms = actShot(cues.settle[0]! + 1).delay
for (let at: number | undefined = cues.arrive[0]; at !== undefined; at = actShot(at).next) ms += actShot(at).delay
export const ENTRANCE = ms
