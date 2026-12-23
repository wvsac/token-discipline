import type { Mood, Strike } from './animation.ts'
import { workFrame } from './work.ts'

export const BODY = '#c8614e'
export const EYES = '#1a1a1a'
type Sprite = [string, string, string]

// Use the supplied terminal logo with upper sextants for shorter legs.
// Each sextant covers half the width and a third of the cell height.
const head = ' ▐▛███▜▌'
const body = '▝▜█████▛▘'
const feet = '  🬀🬀 🬁🬁'
export const ACTOR = body.length

const blink = ' ▐█████▌'
const flinch = ' ▐>█O█<▌'
const tuck = '  🬁🬀 🬁🬀'

function resting(mood: Mood, phase: number): Sprite {
  switch (mood) {
    case 'busy': {
      const frame = workFrame(phase)
      const arms = frame.key === null ? body : frame.key < 3 ? '▗▟█████▛▘' : '▝▜█████▙▖'
      return [frame.blink ? blink : head, arms, '▐⠿⠿⠿⠿⠿⠿⠿▌']
    }
    case 'permission':
    case 'waiting': return [' ▐o███o▌', body, feet]
    case 'done': return [' ▐^███^▌', '▗▜█████▛▖', tuck]
    case 'error': return [' ▐x███x▌', body, feet]
    case 'idle': return [phase ? blink : head, body, feet]
  }
}

function reaction(kind: Strike['reaction'], age: number): Sprite {
  if (age === 0) return [flinch, body, ' 🬁🬀   🬁🬀']
  if (age > 10) return [' ▐¬███¬▌', body, feet]
  switch (kind) {
    case 'jump':
      if (age === 1 || age === 6) return [' ▗▄▄▄▄▄▖', '█>██O██<█', tuck]
      if (age < 6) return [flinch, ' ▝▛▀▀▀▜▘', age < 4 ? '' : '   ▂▂▂']
      return [' ▐°███°▌', body, feet]
    case 'shake': return age % 2
      ? ['▐>█O█<▌', '▜█████▛▘', ' 🬀🬀 🬁🬁']
      : ['  ▐>█O█<▌', ' ▝▜█████▛', '   🬀🬀 🬁🬁']
    case 'pancake':
      if (age < 4 || age === 8) return ['', '█–██~██–█', feet]
      if (age < 7) return ['  █O█O█', ' ▝▜███▛▘', feet]
      return [' ▐o███o▌', body, feet]
    case 'panic': return age % 2
      ? [' ▐O█A█O▌', '▗▜█████▛▖', tuck]
      : [' ▐@█o█@▌', body, ' 🬁🬀   🬁🬀']
    case 'faint':
      if (age < 3) return [' ▐x█·█x▌', body, tuck]
      if (age < 8) return ['', '      z', '█x██_██x█']
      return ['', ' ▐-█o█-▌', feet]
  }
}

export function actor(mood: Mood, phase: number, strike?: Strike, age = -1) {
  const sprite = strike
    ? age >= 0 ? reaction(strike.reaction, age) : resting(mood === 'busy' ? 'idle' : mood, 0)
    : resting(mood, phase)
  // A sextant takes one terminal column but two UTF-16 code units.
  return sprite.map(row => row + ' '.repeat(ACTOR - [...row].length))
}
