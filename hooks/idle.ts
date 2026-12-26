import {
  AMBER, BROWN, CARDBOARD, CODE, CREAM, FRAME, PINK, SMOKE, YELLOW, blink, body, bothPaws, cheer, crossEyed, crouch,
  feet, flinch, glare, head, leftPaw, lookLeft, lookRight, lookUp, pose, rightPaw, smile, splay, tuck, type Piece,
  type Shot,
} from './sprites.ts'

// What the mascot does with itself while nothing is going on.
const moth = (x: number, y: number, flap: number): Piece => [x, y, flap % 2 ? ')(' : '}{', '#9ecbff']
const flutter = (delay: number, rows: number[], x: (i: number) => number) =>
  rows.map((y, i): Shot => ({ ...pose(delay, '<█<', lookLeft), props: [moth(x(i), y, i)] }))
const rod = (length: number, hook = 'J', color = CREAM): Piece[] => [[-length, 1, '╭'.padEnd(length, '─'), FRAME], [-length, 2, hook, color]]
const PAPER = '#d6dbe3'
const mug = (y: number, steam?: number): Piece[] => [
  [-4, y, 'c', PAPER], [-3, y, '██', PAPER], ...(steam ? [[steam, 0, '~', SMOKE] as Piece] : []),
]

const plane = (x: number, y: number, isBack = false): Piece[] => isBack
  ? [[x, y, '█▄▖', PAPER], [x, y + 1, '▀█▀▀', PAPER]] : [[x + 1, y, '▗▄█', PAPER], [x, y + 1, '▀▀█▀', PAPER]]
const duck: Piece[] = [[-6, 1, '█▜', YELLOW], [-4, 1, '▄', '#e8863a'], [-9, 2, '▚▄███▘', YELLOW]]
// Three blocks, each on top of the last. Only the lowest one stays put.
const tower = (api = [-9, 1], ui = [-8, 0], count = 3) => ([
  [-9, 2, ' DATA ', BROWN, '#8fb3d9'], [api[0], api[1], ' API ', BROWN, CODE], [ui[0], ui[1], ' UI ', BROWN, PINK],
] as Piece[]).slice(0, count)
const LEAF = '#7fae6a'
const pot: Piece = [-8, 2, '▜██▛', '#a07855']
const plant = (color = LEAF): Piece[] => [pot, [-7, 1, '▗', color], [-6, 1, '▌', color]]
const blossom = (x: number, y: number, color = SMOKE): Piece => [x, y, '▚▞', color]
// Each note climbs away from the singer, a cell of the next one behind it.
const notes = (beat: number) => [0, 1, 2].filter(age => age <= beat)
  .map((age): Piece => [-2 - 2 * age, 2 - age, (beat - age) % 2 ? '♫' : '♪', [CREAM, AMBER, SMOKE][age]])
const sway = (beat: number): Shot => ({
  ...(beat % 2 ? pose(400, '-^-', ' ▐-█^█-▌▗', '▗▟█████▛▌', ' 🬁🬀  🬁🬁') : pose(400, '-^-', '▖▐-█^█-▌', '▐▜█████▙▖', '  🬀🬀  🬁🬀')),
  props: notes(beat),
})

// Fast asleep. The head rises and sinks by half a cell with every breath, and
// each snore drifts up and away over the next two.
const trail: Piece[] = [[-2, 1, 'z', SMOKE], [-4, 0, 'z', SMOKE], [-7, 0, 'Z', SMOKE]]
const doze = (breaths: number, words = '') => Array.from({ length: breaths * 2 }, (_, beat): Shot => ({
  ...pose(beat % 2 ? 1100 : 900, beat % 2 ? 'z.Z' : '-.z', beat % 2 ? '' : crouch, ' ▐-███-▌', tuck),
  props: trail.filter(([, y], age) => (beat + age) % 2 === 0 && !(words && y)), caption: words,
}))

// Pick a gesture once after a blink. All redraws between ticks, including
// resizes, use the same pose. Long rests keep the band quiet between bits.
const idle: Shot[] = [pose(3600), pose(140, '▇█▇', blink)]
const gestures: Shot[][] = [
  // Is the coast clear?
  [
    pose(2150), pose(450, '<█<', lookLeft), pose(160),
    pose(570, '>█>', lookRight), pose(120, '▇█▇', blink),
  ],
  // A moth drops by. Hold still, even if it tickles.
  [
    pose(2600),
    ...flutter(150, [1, 0, 0, 1, 2, 1, 1, 0], i => -18 + 2 * i),
    { ...pose(1300, '>▄<', crossEyed), props: [moth(-2, 0, 0)] },
    { ...pose(200, '>o<', ' ▐>█o█<▌', '▗▜█████▛▖', tuck), props: [moth(-4, 0, 1)] },
    ...flutter(100, [1, 1, 2, 1, 0, 0, 1], i => -6 - 2 * i),
    pose(120, '▇█▇', blink),
  ],
  // The line below is full of bugs. Bring a rod.
  [
    pose(2400),
    ...[2, 4, 6].map((length): Shot => ({ ...pose(100, '<█<', lookLeft), props: rod(length) })),
    { ...pose(1500, '<█<', lookLeft), props: rod(8) },
    { ...pose(140, '▇█▇', blink), props: rod(8) },
    { ...pose(1200, '<█<', lookLeft), props: rod(8) },
    { ...pose(250, 'O█O', ' ▐O███O▌', body, tuck), props: rod(8, 'Ж', CODE) },
    ...[7, 5, 3].map((length, i): Shot =>
      ({ ...pose(100, '>█<', ' ▐>███<▌', '▐▜█████▛▘', i % 2 ? feet : tuck), props: rod(length, 'Ж', CODE) })),
    { ...pose(1300, '^v^', cheer), props: [[-3, 1, 'Ж', CODE]], bubble: 'GOT A BUG!' },
    pose(100, '^v^', smile, bothPaws), pose(120, '▇█▇', blink),
  ],
  // Exercise. Counting is the hard part.
  [
    pose(2700),
    { ...pose(350, '>█<', ' ▐>███<▌', bothPaws, tuck), caption: 'and one...' },
    { ...pose(350, '>▄<', crouch, '█>█████<█', tuck), caption: 'and one...' },
    { ...pose(350, '>█<', ' ▐>███<▌', bothPaws, tuck), caption: 'and two...' },
    { ...pose(450, '>▄<', crouch, '█>█████<█', tuck), caption: 'and two...' },
    { ...pose(1300, '^v^', cheer), bubble: 'ONE HUNDRED!' },
    pose(100, '^v^', smile, bothPaws), pose(120, '▇█▇', blink),
  ],
  // A paper plane. Some calls do return.
  [
    pose(2500), pose(120, '▇█▇', blink),
    { ...pose(700, '<█<', lookLeft, leftPaw), props: plane(-5, 1) },
    { ...pose(250, '>█<', ' ▐>███<▌', body, tuck), props: plane(-4, 1) },
    ...Array.from({ length: 10 }, (_, i): Shot =>
      ({ ...pose(100, '<█<', lookLeft, i < 3 ? '▐▜█████▛▘' : body), props: plane(-5 - 2 * i, i < 2 ? 1 : 0) })),
    pose(1200, '<█<', lookLeft), pose(120, '▇█▇', blink), pose(500),
    ...Array.from({ length: 10 }, (_, i): Shot =>
      ({ ...(i < 5 ? pose(100, '<█<', lookLeft) : pose(100, 'O█O', ' ▐O███O▌')), props: plane(-24 + 2 * i, 0, true) })),
    { ...pose(250, '>o<', ' ▐>█o█<▌', body, splay), props: plane(-4, 0, true) },
    { ...pose(150, '@~@', ' ▐@█~█@▌', body, tuck), props: plane(-5, 1, true) },
    { ...pose(1600, '@~@', ' ▐@█~█@▌'), props: plane(-6, 1, true), bubble: 'RETURN PLANE;' },
    pose(120, '▇█▇', blink),
  ],
  // Explain the bug to a rubber duck. It has heard worse.
  [
    pose(2600), pose(120, '▇█▇', blink),
    { ...pose(600, '<█<', lookLeft), props: duck },
    { ...pose(1500, '<o<', lookLeft, leftPaw), props: duck, bubble: 'SO, THIS BUG...' },
    { ...pose(1000, '<█<', lookLeft), props: [...duck, [-13, 1, '...']] },
    { ...pose(1500, '°o°', lookUp, rightPaw), props: duck, bubble: 'AND THEN IT...' },
    { ...pose(1000, '<█<', lookLeft), props: [...duck, [-13, 1, '...']] },
    { ...pose(350, 'O!O', ' ▐O█o█O▌', bothPaws, tuck), props: duck },
    { ...pose(1700, '^v^', smile), props: duck, bubble: 'OH. NEVER MIND.' },
    { ...pose(1200, '^-^', smile), props: [...duck, [-15, 1, 'quack.']] },
    pose(120, '▇█▇', blink),
  ],
  // An architecture. It looks solid.
  [
    pose(2400), pose(150, 'v_v', crouch, ' ▐-███-▌', tuck),
    ...[1, 2, 3].map((count): Shot => ({ ...pose(500, '<█<', lookLeft, count % 2 ? leftPaw : body, count % 2 ? feet : tuck), props: tower(undefined, undefined, count) })),
    { ...pose(1200, '^v^', smile, bothPaws), props: tower() },
    ...[-9, -8, -9].map((x): Shot => ({ ...pose(150, 'o█o', ' ▐o███o▌'), props: tower(undefined, [x, 0]) })),
    ...([[[-9, 1], [-11, 0]], [[-9, 1], [-13, 1]], [[-11, 1], [-15, 2]], [[-13, 1], [-17, 2]], [[-15, 2], [-19, 2]]])
      .map(([api, ui]): Shot => ({ ...pose(100, 'O█O', ' ▐O███O▌', body, tuck), props: tower(api, ui) })),
    { ...pose(700, 'O█O', ' ▐O███O▌'), props: tower([-15, 2], [-20, 2]) },
    { ...pose(1700, '¬_¬', glare), props: tower([-15, 2], [-20, 2]), bubble: 'NEEDS TESTS.' },
    pose(120, '▇█▇', blink),
  ],
  // A little wave and a wink.
  [
    pose(3250), pose(170, '▄█▂', head, '▝▜█████▙▖'),
    pose(190, '▄█▀', ' ▐▛███▜▌▗', '▝▜█████▛▌', tuck),
    pose(160, '▄█▄', ' ▐▛████▌', body, tuck),
    pose(240, '▄█▀', ' ▐▛████▌▖', '▝▜█████▛▌', tuck),
  ],
  // Coffee. It kicks in quickly.
  [
    pose(2500),
    { ...pose(120, '<█<', lookLeft), props: mug(2) },
    { ...pose(600, '<█<', lookLeft), props: mug(1, -3) },
    { ...pose(600, '<█<', lookLeft), props: mug(1, -2) },
    { ...pose(700, '-o-', ' ▐-█o█-▌', '▐▜█████▛▘'), props: mug(0) },
    { ...pose(900, '^-^', smile), props: mug(1), bubble: 'AHHH...' },
    { ...pose(120, '^-^', smile), props: mug(2) },
    pose(150, 'O_O', ' ▐O███O▌', bothPaws, tuck), pose(150, 'O_O', ' ▐O███O▌'),
    pose(150, 'O_O', ' ▐O███O▌', bothPaws, tuck), pose(400, 'O_O', ' ▐O███O▌'), pose(120, '▇█▇', blink),
  ],
  // The bigger the bubble, the harder it pops.
  [
    pose(2600), pose(250, '-o-', ' ▐-█o█-▌'), pose(250, '---', ' ▐-█-█-▌'),
    { ...pose(300, '-o-', ' ▐-█o█-▌'), props: [[-1, 0, 'o', PINK]] },
    { ...pose(300, '-o-', ' ▐-█o█-▌'), props: [[-1, 0, 'O', PINK]] },
    { ...pose(450, '-O-', ' ▐o█O█o▌'), props: [[-2, 0, '▟▙', PINK], [-2, 1, '▜▛', PINK]] },
    { ...pose(1000, '>O<', crossEyed), props: [[-4, 0, '▗██▖', PINK], [-4, 1, '▝██▘', PINK]] },
    { ...pose(200, '>O<', flinch, body, splay), props: [[-4, 0, '\\', PINK], [-2, 0, '/', PINK], [-5, 1, '·', PINK], [-1, 1, '·', PINK]] },
    pose(900, '¬_¬', glare), pose(120, '▇█▇', blink),
  ],
  // Water it, love it, support it for as long as it lasts.
  [
    pose(2500), pose(120, '▇█▇', blink), { ...pose(500, '<█<', lookLeft), props: [pot] },
    ...['\'', '·', '\'', '·'].map((drop, i): Shot =>
      ({ ...pose(200, '<█<', lookLeft, leftPaw), props: [pot, [-4, 0, '▞█▌', FRAME], [-5, 1, drop, '#7fb8d8']], compact: i % 2 ? '<█<' : '-█-' })),
    { ...pose(700, '<█<', lookLeft), props: [pot, [-6, 1, '▖', LEAF]] },
    { ...pose(500, 'o█o', ' ▐o███o▌'), props: plant() },
    { ...pose(400, 'O█O', ' ▐O███O▌'), props: [...plant(), [-6, 0, '▖', PINK]] },
    { ...pose(1600, '^v^', cheer), props: [...plant(), blossom(-7, 0, PINK), [-3, 0, '♥', PINK]] },
    { ...pose(600, 'o█o', ' ▐o███o▌'), props: [...plant(), blossom(-7, 0)] },
    { ...pose(150, 'o█o', ' ▐o███o▌'), props: [...plant(SMOKE), blossom(-9, 1)] },
    { ...pose(1700, '¬_¬', glare), props: [...plant(SMOKE), blossom(-11, 2)], bubble: 'DEPRECATED.' },
    pose(120, '▇█▇', blink),
  ],
  // Hum along, get carried away, take a bow.
  [
    pose(2500), ...Array.from({ length: 9 }, (_, beat) => sway(beat)),
    { ...pose(1000, '^O^', ' ▐^█O█^▌', bothPaws, tuck), bubble: 'LA LA LAAA!' },
    pose(500, '(_)', crouch, ' ▐-███-▌', tuck), pose(500, '^v^', smile), pose(120, '▇█▇', blink),
  ],
  // Hide behind the prompt. Wait for it.
  [
    pose(2700), pose(120, '▄█▄', '', head, body), pose(120, '▄█▄', '', '', head), pose(1100, '▄█▄', '', '', ''),
    pose(700, '<█<', '', '', lookLeft), pose(700, '>█>', '', '', lookRight), pose(700, '▄█▄', '', '', ''),
    { ...pose(1400, '\\o/', '▗▐^█O█^▌▖'), bubble: 'BOO!' },
    { ...pose(900, '^v^', smile, bothPaws), caption: 'hehe.' }, pose(120, '▇█▇', blink),
  ],
  // Yawn, nod off, talk in its sleep, then remember the deadline.
  [
    pose(4100), pose(420, '-o-', ' ▐-█o█-▌', '▗▜█████▛▖'),
    pose(270, '-O-', ' ▐-█O█-▌', body, tuck),
    pose(550, '-_-', '', ' ▐-███-▌', tuck),
    ...doze(3), ...doze(1, 'five more tokens...'), ...doze(2),
    pose(230, 'o!o', ' ▐o█!█o▌', '▗▜█████▛▖', splay),
    pose(450, '<█<', lookLeft), pose(450, '>█>', lookRight), pose(120, '▇█▇', blink),
  ],
]

// A limit is nearly spent. The mascot sits down with an old hat and a tin cup
// and lets a piece of cardboard do the talking. Tint the hat and nothing else,
// or it stops looking like the same mascot.
const HAT = '#5f7f9c'
const cup = (x = -3): Piece => [x, 2, '▙▟', '#9aa7b5']
const board = (width = 14, ...words: string[]) => [0, 1].map((y): Piece => {
  const line = words[y] ?? ''
  return [-4 - width, y, line.padStart((14 + line.length) >> 1).padEnd(14).slice(0, width), BROWN, CARDBOARD]
})
const beg = (delay: number, props: Piece[], face = head, compact = 'o_o', arms = body): Shot =>
  ({ ...pose(delay, compact, '  ▄▟█▙▄', face, arms), tint: [HAT], props, label: 'spare tokens?' })
const sit = pose(120, 'v_v', crouch, ' ▐-███-▌', tuck)
const plea = (...story: Shot[]): Shot[] => [
  pose(2500), sit, beg(150, [cup()], blink, '-_-'), beg(100, [...board(5), cup()]), beg(100, [...board(10), cup()]),
  ...story, beg(100, [...board(10), cup()]), beg(100, [...board(5), cup()]), sit, pose(120, '▇█▇', blink),
]
const rattle = (...words: string[]) => plea(
  beg(1600, [...board(14, ...words), cup()]),
  ...[-4, -3, -4, -3].map((x, i) =>
    beg(150, [...board(14, ...words), cup(x)], i % 2 ? ' ▐o█_█o▌' : ' ▐o█-█o▌', 'o_o', i % 2 ? body : leftPaw)),
  beg(1500, [...board(14, ...words), cup()]), beg(140, [...board(14, ...words), cup()], blink, '-_-'),
)
const job = [...board(14, 'WILL CODE', 'FOR TOKENS'), cup()]
const appeals: Shot[][] = [
  rattle('SPARE TOKENS?', 'PLEASE...'),
  rattle('ANYTHING HELPS', 'EVEN HAIKU'),
  // Something rolls up. It isn't quite a token.
  plea(
    beg(1500, job),
    ...Array.from({ length: 16 }, (_, i) => beg(100, [...job, [i - 20, 2, ';', CREAM]], lookLeft, '<_<')),
    ...[-4, -2].map(x => beg(100, [...job, [x, 1, ';', CREAM]], ' ▐O█o█O▌', 'O_O')),
    beg(400, job, ' ▐O█o█O▌', 'O_O'), beg(120, [...board(), cup()], blink, '-_-'),
    beg(2000, [...board(14, 'A SEMICOLON.', 'THANKS, DEV.'), cup()], glare, '¬_¬'),
  ),
]
// Where each skit begins. The blink at 1 is the moment to pick one.
const film = (takes: Shot[][]): readonly number[] => takes.map(shots => idle.push(...shots) - shots.length)
export const skits = film(gestures), pleas = film(appeals)

export function nextIdlePhase(phase: number) {
  const next = phase + 1
  return next >= idle.length || skits.includes(next) || pleas.includes(next) ? 0 : next
}

// Moths, planes and petals go two cells from one pose to the next. If that is
// what happens here, tell where all the pieces land.
export function landing(phase: number) {
  const { delay, props = [] } = idleFrame(phase), next = idleFrame(nextIdlePhase(phase)).props ?? []
  const isSame = props.length === next.length && props.every(([, , text], i) => text.length === next[i]![2].length)
  return isSame && delay <= 150 && props.some(([x], i) => Math.abs(next[i]![0] - x) > 1) ? next : undefined
}

// A phase with a fraction is a moment on the way to the next pose.
export function idleFrame(phase: number): Shot {
  const at = Math.floor(phase), shot = idle[at] ?? idle[0]!, goal = phase > at ? landing(at) : undefined
  if (!goal) return shot
  const glide = (from: number, to: number) => from + Math.round((phase - at) * (to - from))
  return { ...shot, props: shot.props!.map(([x, y, ...look], i) => [glide(x, goal[i]![0]), glide(y, goal[i]![1]), ...look]) }
}

export const isBegging = (phase: number) => idleFrame(phase).tint !== undefined
