import { actShot, crewShot } from './acts.ts'
import type { Mood, Strike } from './animation.ts'
import { idleFrame } from './idle.ts'
import {
  ACTOR, AMBER, CREAM, SMOKE, blink, body, bothPaws, cheer, crouch, feet, flinch, glare, handsUp, head, keyboard,
  lookLeft, lookRight, pose, screaming, smile, splay, tuck, type Shot, type Sprite,
} from './sprites.ts'
import { blocks } from './whip.ts'
import { copyFrame, workFrame, type Zeal } from './work.ts'

export { ACTOR, BODY, EYES } from './sprites.ts'
export type Look = -1 | 0 | 1
export type Belly = 0 | 1 | 2

// Who is on stage and how far into the scene. Plain data, since the float
// draws the same scene on its own side.
export type Cue = { mood: Mood, phase: number, pause?: number, helpers?: number, zeal?: Zeal, callee?: string }

const startled = ' ▐O█o█O▌'
const lowering = [keyboard, keyboard, '▗⣶⣶⣶⣶⣶⣶⣶▖', '▗⣤⣤⣤⣤⣤⣤⣤▖', ' ⣀⣀⣀⣀⣀⣀⣀ ', feet]

// Each curtain call ends in a held pose. The turn-result timer clears it.
const stepLeft = pose(150, '<^<', '▖▐^███^▌', '▐▜█████▙▖', '  🬀🬀  🬁🬀')
const stepRight = pose(150, '>^>', ' ▐^███^▌▗', '▗▟█████▛▌', ' 🬁🬀  🬁🬁')
const celebrations = [
  {
    lines: ['TA-DA!', 'BEHOLD!', 'LOOK, NO HANDS!', 'PURE MAGIC!', 'NAILED IT!'],
    poses: [
      pose(150, '^v^', smile, bothPaws, tuck),
      pose(300, '\\o/', cheer, body, feet),
      pose(150, '^-^', '▗▐^████▌▖', body, tuck),
      pose(0, '\\o/', cheer),
    ],
  },
  {
    lines: ['APPLAUSE?', 'THANK YOU!', 'I TAKE TIPS', 'ENCORE?', 'HOLD THE ROSES'],
    poses: [
      pose(200, '^v^', smile),
      pose(150, '-v-', blink, bothPaws, tuck),
      pose(400, '(_)', crouch, ' ▐-███-▌', tuck),
      pose(150, '-v-', blink),
      pose(0, '^v^', smile, bothPaws),
    ],
  },
  {
    lines: ['VICTORY DANCE!', 'TOKEN TANGO!', 'BOOGIE TIME!', 'BOOTS N CATS!', 'I GOT MOVES!'],
    poses: [stepLeft, stepRight, stepLeft, stepRight, stepLeft, pose(0, '^v^', cheer)],
  },
  {
    lines: ['WHEEE!', 'SOFT LANDING!', 'UP WE GO!', 'HIGH FIVE!', 'BOING!'],
    poses: [
      pose(150, 'v_v', crouch, '█^██v██^█', tuck),
      pose(200, '^o^', cheer, ' ▝▛▀▀▀▜▘', ''),
      pose(150, '^v^', smile, body, tuck),
      pose(200, '^o^', ' ▐^█o█^▌▗', '▝▜█████▛▌', ''),
      pose(0, '^v^', smile, body, feet),
    ],
  },
]

const finishes: (Shot & { line: string })[] = []
export const celebrationStarts = celebrations.map(({ lines, poses }) => lines.map(line => {
  const start = finishes.length
  for (const frame of poses) finishes.push({ ...frame, line })
  return start
}))

export function celebrationFrame(phase: number) {
  return finishes[phase] ?? finishes[0]!
}

// A short circuit. Sparks, a wisp of smoke, then a long sulk.
const failure: Shot[] = [
  { ...pose(150, 'x_x', ' ▐x█O█x▌', '▗▜█████▛▖', splay), props: [[-3, 1, '*', AMBER], [-1, 2, '*', CREAM]] },
  { ...pose(150, 'x_x', ' ▐@█o█@▌', body, tuck), props: [[-1, 1, '*', CREAM], [-5, 2, '·', AMBER]] },
  { ...pose(150, 'x_x', ' ▐x█O█x▌', '▗▜█████▛▖', splay), props: [[-4, 1, '·', AMBER], [-2, 2, '*', AMBER]] },
  { ...pose(250, 'x_x', ' ▐-█~█-▌', body, tuck), props: [[-2, 2, '░', SMOKE]] },
  { ...pose(250, 'x_x', ' ▐x█~█x▌', body, tuck), props: [[-2, 1, '░', SMOKE], [-1, 2, '░', SMOKE]] },
  pose(0, 'x_x', ' ▐x███x▌'),
]

// Eyes at rest follow a cursor nearby. A face that means something stays.
export function watch(shot: Shot, look?: Look): Shot {
  if (look === undefined) return shot
  const eyes = look < 0 ? lookLeft : look ? lookRight : head
  return { ...shot, sprite: shot.sprite.map(row => row === head ? eyes : row) as Sprite }
}

// Everything on stage while no whip is in the air.
export function rest({ mood, phase, pause, helpers = 0, zeal }: Cue): Shot {
  switch (mood) {
    case 'act':
    case 'slack':
    case 'press':
    case 'read':
    case 'think':
    case 'run':
    case 'type':
    case 'phone': return actShot(phase)
    case 'crew': return crewShot(phase, helpers)
    case 'copy':
    case 'busy': {
      const work = mood === 'copy' ? copyFrame(phase, zeal, pause) : workFrame(phase)
      const compact = mood === 'busy' ? work.blink ? '▇█▇' : '▄▇▄' : work.key === null ? '‹█‹' : 'o-o'
      return { ...pose(work.delay, compact, work.head, work.arms, keyboard), work, caption: work.title ?? 'working' }
    }
    case 'permission': return { ...pose(0, 'o?o', ' ▐o███o▌'), caption: 'permission?' }
    case 'waiting': return { ...pose(0, 'o.o', ' ▐o███o▌'), caption: 'your move' }
    case 'done': {
      const { line, ...shot } = celebrationFrame(phase)
      return { ...shot, bubble: line }
    }
    case 'error': return { ...failure[Math.min(phase, failure.length - 1)]!, bubble: 'WELL, THAT HURT' }
    case 'held': return pose(0, 'O!O', handsUp, body, splay)
    case 'idle': return idleFrame(phase)
  }
}

function reaction(kind: Strike['reaction'], age: number): Sprite {
  if (age === 0) return [flinch, body, splay]
  if (kind === 'scream') return screaming(age)
  if (age > 10) {
    const ending = endings[kind]
    return ending[Math.min((age - 11) >> 1, ending.length - 1)]!
  }
  switch (kind) {
    case 'jump':
      if (age === 1 || age === 6) return [crouch, '█>██O██<█', tuck]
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
      : [' ▐@█o█@▌', body, splay]
    case 'faint':
      if (age < 3) return [' ▐x█·█x▌', body, tuck]
      if (age < 8) return ['', '      z', '█x██_██x█']
      return ['', ' ▐-█o█-▌', feet]
    case 'flip':
      if (age < 3 || age === 7) return ['', ' ▝▜███▛▘', '  ▀▀▀▀▀']
      if (age < 7) return ['  ▗▖ ▗▖', bothPaws, ' ▐@███@▌']
      return [' ▐@█~█@▌', body, tuck]
    case 'sneeze':
      if (age < 3) return ['  ▐-█o█-▌', ' ▗▟████▙▖', tuck]
      if (age < 6) return ['▐>█<▌', '▝▜██▛▘ ≋*', ' 🬀🬀🬁🬁  ·']
      if (age < 8) return [' ▐>███<▌', '▝▜███▛▘ ·', feet]
      return [blink, body, feet]
    case 'hide':
      if (age < 3 || age > 8) return [' ▐o███o▌', body, '╭───────╮']
      return [age < 6 ? '' : '  ▐o█o▌', '╭───────╮', '╰───────╯']
    case 'accordion':
      if (age % 5 < 3) return ['', ' ▄▄▄▄▄▄▄', '█=██o██=█']
      return ['  ▐o█o▌', ' ▝▜███▛▘', '  ╱╲╱╲╱']
    case 'dance': return age % 4 < 2
      ? [' ▐^███^▌▗', '▗▟█████▛▌', ' 🬁🬀  🬁🬁']
      : ['▖▐^███^▌', '▐▜█████▙▖', '  🬀🬀  🬁🬀']
  }
}

// How each reaction gets back on its feet, two frames to a pose.
const endings: Record<Exclude<Strike['reaction'], 'scream'>, Sprite[]> = {
  jump: [[' ▐°███°▌', bothPaws, tuck], [' ▐-█o█-▌', bothPaws, feet], [' ▐-█o█-▌', body, feet]],
  shake: [[' ▐@███°▌', body, tuck], [' ▐°███@▌', body, feet], [glare, body, feet]],
  pancake: [[crouch, '█o█████o█', feet], [' ▐o███o▌', bothPaws, tuck], [' ▐o█-█o▌', body, feet]],
  panic: [[lookLeft, '▗▜█████▛▖', tuck], [lookRight, '▗▜█████▛▖', tuck], [' ▐O█-█O▌', body, feet]],
  faint: [[' ▐-███o▌', body, tuck], [' ▐o███-▌', body, tuck], [' ▐o█?█o▌', body, feet]],
  flip: [['▗▐@█-█@▌▖', body, tuck], ['▗▐-█-█-▌▖', body, feet], [' ▐-█-█-▌', body, feet]],
  sneeze: [[blink, '▝▜█████▛▌', feet], [' ▐-█.█-▌', '▝▜█████▛▌', feet], [' ▐-█.█-▌', body, feet]],
  hide: [['  ▐o█o▌', '╭───────╮', '╰───────╯'], [lookLeft, body, '╭───────╮'], [lookRight, body, feet]],
  accordion: [[' ▐o█o█o▌', body, '  ╱╲╱╲╱'], [' ▐o█o█o▌', bothPaws, tuck], [' ▐°█~█°▌', body, feet]],
  dance: [[crouch, ' ▐^███^▌', tuck], [blink, bothPaws, tuck], [smile, body, feet]],
}

// Lift the paws, lower the keys in quarter-cell steps, then brace. With no
// whip in the air a glance follows the desk instead. The blink halfway hides
// the change to or from the face that belongs to the desk.
function changingPose(fold: number, manner: 'scared' | 'sulking' | 'calm', face: string): Sprite {
  const far = { scared: handsUp, sulking: glare, calm: lookLeft }[manner]
  const near = manner === 'scared' ? lookLeft : face
  return [fold > 3 ? far : fold < 3 ? near : manner === 'scared' ? startled : blink, body, lowering[fold]!]
}

export function dress(shot: Shot, strike?: Strike, age = -1, fold = 0) {
  const { work } = shot
  let sprite = shot.sprite
  if (!strike) {
    if (fold) sprite = fold < 6 ? changingPose(fold, 'calm', shot.sprite[0]) : [head, body, feet]
  } else if (fold) {
    if (work && fold < 6) sprite = changingPose(fold, age >= 0 ? 'sulking' : 'scared', shot.sprite[0])
    else if (age >= 0) sprite = reaction(strike.reaction, age)
    else if (age >= -2) sprite = ['▗▐>███<▌▖', body, tuck]
    else if (work || age >= -5) sprite = [handsUp, body, feet]
  }
  // A sextant takes one terminal column but two UTF-16 code units.
  return sprite.map(row => row + ' '.repeat(ACTOR - [...row].length))
}

export function actor(mood: Mood, phase: number, strike?: Strike, age = -1) {
  return dress(rest({ mood, phase }), strike, age, strike ? 6 : 0)
}

// Cookies push the paws down half a cell, then the belly spreads under the arms
// and sags over the feet. The widest part is always the lowest, or it would pass
// for muscles. Only the standard torso stretches. A pancake stays a pancake.
const sag: Record<string, string> = { ' ': '🬂', '🬀': '🬆', '🬁': '🬊' }
const droop = (hand: string) => { const quarters = blocks.indexOf(hand); return blocks[quarters < 4 ? quarters << 2 : 12]! }
const spread = (hand: string) => blocks[blocks.indexOf(hand) | 12]!
export function stuff(rows: string[], belly: Belly) {
  const waist = rows.findIndex(row => /^.[▜▟]█{5}[▛▙].$/u.test(row))
  if (!belly || waist < 0) return rows
  const stretch = belly > 1 ? spread : droop
  return rows.map((row, y) => y === waist ? stretch(row[0]!) + '███████' + stretch(row[8]!)
    : belly > 1 && y === waist + 1 ? [...row].map((cell, x) => x && x < ACTOR - 1 ? sag[cell] ?? cell : cell).join('') : row)
}
