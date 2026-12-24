import type { Mood, Strike } from './animation.ts'
import { copyFrame, workFrame } from './work.ts'

export const BODY = '#c8614e'
export const EYES = '#1a1a1a'
type Sprite = [string, string, string]
export type Proximity = 0 | 1 | 2

// Use the supplied terminal logo with upper sextants for shorter legs.
// Each sextant covers half the width and a third of the cell height.
const head = ' ▐▛███▜▌'
const body = '▝▜█████▛▘'
const feet = '  🬀🬀 🬁🬁'
export const ACTOR = body.length

const blink = ' ▐█████▌'
const flinch = ' ▐>█O█<▌'
const tuck = '  🬁🬀 🬁🬀'
const glance = ' ▐‹███‹▌'
const startled = ' ▐O█o█O▌'
const handsUp = '▗▐O█o█O▌▖'
const keyboard = '▐⠿⠿⠿⠿⠿⠿⠿▌'
const lowering = [keyboard, keyboard, '▗⣶⣶⣶⣶⣶⣶⣶▖', '▗⣤⣤⣤⣤⣤⣤⣤▖', ' ⣀⣀⣀⣀⣀⣀⣀ ', feet]

function pose(delay: number, compact = '▄█▄', face = head, arms = body, legs = feet) {
  const sprite: Sprite = [face, arms, legs]
  return { delay, compact, sprite }
}

// Pick a gesture once after a blink. All redraws between ticks, including
// resizes, use the same pose. Long rests keep the band quiet between bits.
const idle = [pose(3600), pose(140, '▇█▇', blink)]
const gestures = [
  // Is the coast clear?
  [
    pose(2150), pose(450, '<█<', ' ▐<██<█▌'), pose(160),
    pose(570, '>█>', ' ▐█>██>▌'), pose(120, '▇█▇', blink),
  ],
  // A little wave and a wink.
  [
    pose(3250), pose(170, '▄█▂', head, '▝▜█████▙▖'),
    pose(190, '▄█▀', ' ▐▛███▜▌▗', '▝▜█████▛▌', tuck),
    pose(160, '▄█▄', ' ▐▛████▌', body, tuck),
    pose(240, '▄█▀', ' ▐▛████▌▖', '▝▜█████▛▌', tuck),
  ],
  // Yawn, nod off, then remember the deadline.
  [
    pose(4100), pose(420, '-o-', ' ▐-█o█-▌', '▗▜█████▛▖'),
    pose(270, '-O-', ' ▐-█O█-▌', body, tuck),
    pose(550, '-_-', '', ' ▐-███-▌', tuck),
    pose(840, '-.z', '       z', ' ▐-███-▌', tuck),
    pose(810, 'z.Z', '      z Z', ' ▐-███-▌', tuck),
    pose(230, 'o!o', ' ▐o█!█o▌', '▗▜█████▛▖', ' 🬁🬀   🬁🬀'),
  ],
]
const starts = gestures.map(sequence => {
  const start = idle.length
  idle.push(...sequence)
  return start
})

export function idleFrame(phase: number) {
  return idle[phase] ?? idle[0]!
}

export function nextIdlePhase(phase: number, random = Math.random): number {
  if (phase === 1) return starts[Math.floor(random() * starts.length)]!
  const next = phase + 1
  return next >= idle.length || starts.includes(next) ? 0 : next
}

// Each curtain call ends in a held pose. The turn-result timer clears it.
const smile = ' ▐^███^▌'
const cheer = '▗▐^███^▌▖'
const stepLeft = pose(150, '<^<', '▖▐^███^▌', '▐▜█████▙▖', '  🬀🬀  🬁🬀')
const stepRight = pose(150, '>^>', ' ▐^███^▌▗', '▗▟█████▛▌', ' 🬁🬀  🬁🬁')
const celebrations = [
  {
    lines: ['TA-DA!', 'BEHOLD!', 'LOOK, NO HANDS!', 'PURE MAGIC!', 'NAILED IT!'],
    poses: [
      pose(150, '^v^', smile, '▗▟█████▙▖', tuck),
      pose(300, '\\o/', cheer, body, feet),
      pose(150, '^-^', '▗▐^████▌▖', body, tuck),
      pose(0, '\\o/', cheer),
    ],
  },
  {
    lines: ['APPLAUSE?', 'THANK YOU!', 'I TAKE TIPS', 'ENCORE?', 'HOLD THE ROSES'],
    poses: [
      pose(200, '^v^', smile),
      pose(150, '-v-', blink, '▗▟█████▙▖', tuck),
      pose(400, '(_)', ' ▗▄▄▄▄▄▖', ' ▐-███-▌', tuck),
      pose(150, '-v-', blink),
      pose(0, '^v^', smile, '▗▟█████▙▖'),
    ],
  },
  {
    lines: ['VICTORY DANCE!', 'TOKEN TANGO!', 'BOOGIE TIME!', 'BOOTS N CATS!', 'I GOT MOVES!'],
    poses: [stepLeft, stepRight, stepLeft, stepRight, stepLeft, pose(0, '^v^', cheer)],
  },
  {
    lines: ['WHEEE!', 'SOFT LANDING!', 'UP WE GO!', 'HIGH FIVE!', 'BOING!'],
    poses: [
      pose(150, 'v_v', ' ▗▄▄▄▄▄▖', '█^██v██^█', tuck),
      pose(200, '^o^', cheer, ' ▝▛▀▀▀▜▘', ''),
      pose(150, '^v^', smile, body, tuck),
      pose(200, '^o^', ' ▐^█o█^▌▗', '▝▜█████▛▌', ''),
      pose(0, '^v^', smile, body, feet),
    ],
  },
]

const finishes: (ReturnType<typeof pose> & { line: string })[] = []
export const celebrationStarts = celebrations.map(({ lines, poses }) => lines.map(line => {
  const start = finishes.length
  for (const frame of poses) finishes.push({ ...frame, line })
  return start
}))

export function celebrationFrame(phase: number) {
  return finishes[phase] ?? finishes[0]!
}

function resting(mood: Mood, phase: number, proximity: Proximity): Sprite {
  const watching = proximity === 2 ? startled : proximity === 1 ? glance : undefined
  switch (mood) {
    case 'copy':
    case 'busy': {
      const frame = mood === 'copy' ? copyFrame(phase) : workFrame(phase)
      return [watching ?? frame.head, frame.arms, keyboard]
    }
    case 'permission':
    case 'waiting': return [' ▐o███o▌', body, feet]
    case 'done': return celebrationFrame(phase).sprite
    case 'error': return [' ▐x███x▌', body, feet]
    case 'idle':
      if (proximity === 2) return [handsUp, body, tuck]
      return watching ? [watching, body, feet] : idleFrame(phase).sprite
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
    case 'flip':
      if (age < 3 || age === 7) return ['', ' ▝▜███▛▘', '  ▀▀▀▀▀']
      if (age < 7) return ['  ▗▖ ▗▖', '▗▟█████▙▖', ' ▐@███@▌']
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

// Lift the paws, lower the keys in quarter-cell steps, then brace.
// On the way back the eyes follow the keyboard up instead.
function changingPose(fold: number, returning: boolean): Sprite {
  const face = returning ? (fold >= 4 ? ' ▐¬███¬▌' : fold === 3 ? blink : glance)
    : fold < 3 ? glance : fold === 3 ? startled : handsUp
  return [face, body, lowering[fold]!]
}

export function actor(mood: Mood, phase: number, strike?: Strike, age = -1, proximity: Proximity = 0, fold = 6) {
  let sprite: Sprite
  if (!strike || !fold) sprite = resting(mood, phase, proximity)
  else if ((mood === 'busy' || mood === 'copy') && fold < 6) sprite = changingPose(fold, age >= 0)
  else if (age >= 0) sprite = reaction(strike.reaction, age)
  else if (age >= -2) sprite = ['▗▐>███<▌▖', body, tuck]
  else if (mood === 'busy' || mood === 'copy' || age >= -5) sprite = [handsUp, body, feet]
  else sprite = resting(mood, mood === 'done' ? phase : 0, proximity)
  // A sextant takes one terminal column but two UTF-16 code units.
  return sprite.map(row => row + ' '.repeat(ACTOR - [...row].length))
}
