import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ACTOR, actor, BODY, EYES } from '../hooks/actor.ts'

// Preserve the supplied head and arms. Shorter feet must remain aligned
// at the same four positions inside the nine-column animation area.
const expected = [
  ' ▐▛███▜▌ ',
  '▝▜█████▛▘',
  '  🬀🬀 🬁🬁  ',
]
assert.equal(ACTOR, 9)
assert.deepEqual(actor('idle', 0), expected)
assert.deepEqual(actor('busy', 0).slice(0, 2), expected.slice(0, 2))
const svg = readFileSync(new URL('../assets/mascot-open.svg', import.meta.url), 'utf8')
for (const color of [BODY, EYES]) assert.ok(svg.includes('fill="' + color + '"'))
console.log('Verified the terminal logo with four one-third-height legs. Both colors match the SVG palette.')
