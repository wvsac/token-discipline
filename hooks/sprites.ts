import type { WorkFrame } from './work.ts'

// Use the supplied terminal logo with upper sextants for shorter legs.
// Each sextant covers half the width and a third of the cell height.
export const head = ' ▐▛███▜▌'
export const body = '▝▜█████▛▘'
export const feet = '  🬀🬀 🬁🬁'
export const ACTOR = body.length

export const BODY = '#c8614e'
export const EYES = '#1a1a1a'
export const AMBER = '#f0a74c'
export const CREAM = '#ffc67a'
export const FRAME = '#8291a7'
export const CODE = '#8edcba'
export const PINK = '#f29bab'
export const SMOKE = '#8b8f94'
export const YELLOW = '#f2c14e'
export const BROWN = '#5b3a1e'
export const CARDBOARD = '#b5895a'
export const PAPER = '#d6dbe3'
export const MINT = '#7cc4b0'

// The eyes are holes in the logo, so a glance slides them by half a cell.
export const lookLeft = ' ▐▜██▛█▌'
export const lookRight = ' ▐█▜██▛▌'
export const lookUp = ' ▐▙███▟▌'
export const crossEyed = ' ▐█▜█▛█▌'
export const blink = ' ▐█████▌'
export const smile = ' ▐^███^▌'
export const flinch = ' ▐>█O█<▌'
export const glare = ' ▐¬███¬▌'
export const cheer = '▗▐^███^▌▖'
export const handsUp = '▗▐O█o█O▌▖'
export const crouch = ' ▗▄▄▄▄▄▖'
export const leftPaw = '▗▟█████▛▘'
export const rightPaw = '▝▜█████▙▖'
export const bothPaws = '▗▟█████▙▖'
export const bowler = ' ▄▟███▙▄'
export const tuck = '  🬁🬀 🬁🬀'
export const splay = ' 🬁🬀   🬁🬀'
export const keyboard = '▐⠿⠿⠿⠿⠿⠿⠿▌'

export type Sprite = [face: string, arms: string, legs: string]

// All mouth, and shaking with it.
export const screaming = (beat: number): Sprite => beat % 2
  ? ['▐O█▄█O▌▖', '▐█▇u▇█▌', ' 🬀🬀 🬁🬁']
  : [' ▗▐O█▄█O▌', '  ▐█▇u▇█▌', '   🬀🬀 🬁🬁']

// Something in the lane beside the mascot. Columns count back from its side,
// so -1 is the nearest cell and a narrow lane loses the far end first.
export type Piece = [x: number, y: number, text: string, color?: string, background?: string]

export type Shot = {
  delay: number // 0 holds the pose until something else happens
  compact: string // the face in three cells, for a one-row stage
  sprite: Sprite
  tint?: (string | undefined)[] // rows that belong to somebody else
  bubble?: string
  caption?: string
  label?: string // what a one-row stage says when the props do the talking
  props?: Piece[]
  grip?: Piece[] // in the left paw, over the first column of the sprite, x is 0
  work?: WorkFrame // set while the desk is out
}

export function pose(delay: number, compact = '▄█▄', face = head, arms = body, legs = feet): Shot {
  return { delay, compact, sprite: [face, arms, legs] }
}
