import { desk, hangup, kinds, lift, phone } from './chores.ts'
import { actShot, film, reel } from './reel.ts'
import {
  AMBER, BROWN, CARDBOARD, CREAM, FRAME, PINK, SMOKE, blink, body, bothPaws, bowler, cheer, crouch, feet, glare, handsUp, head, keyboard,
  leftPaw, lookLeft, lookRight, lookUp, pose, rightPaw, screaming, smile, splay, tuck, type Piece, type Shot,
} from './sprites.ts'

const DOUGH = '#d9a066'
const chocolate = (x: number, y: number, turn = 0, bites = 0) => ([
  [x, y, '▐', DOUGH], [x + 1, y, turn % 2 ? '∵' : '∴', BROWN, DOUGH], [x + 2, y, '▌', DOUGH],
] as Piece[]).slice(0, 3 - bites)

// Paws down and a blink. A cut in between goes unnoticed.
const settle = film([''], () => [pose(100, '^v^', smile, bothPaws), pose(120, '▇█▇', blink)])

export { actShot, reel }

// Up from behind the prompt, half a cell at a time. Anybody there? Hello!
const chest = '▗▟▙███▟▙▖' // the eyes and the arms below them, half a cell down
const arrive = film([''], () => [
  pose(600, '▄█▄', '', '', ''), pose(100, '▄█▄', '', '', crouch),
  pose(600, '<█<', '', '', lookLeft), pose(500, '>█>', '', '', lookRight), pose(120, '▇█▇', '', '', blink),
  pose(100, '▄█▄', '', crouch, chest), pose(100, '▄█▄', '', head, body), pose(100, '▄█▄', crouch, chest, ' ▝▀▀▀▀▀▘'),
  ...[0, 1, 2, 3].map(i => pose(170, '^v^', ' ▐^███^▌' + (i % 2 ? '▖' : '▗'), '▝▜█████▛▌', i % 2 ? feet : tuck)),
  pose(300, '^v^', smile),
])

// Five o'clock. Hat, briefcase and down the stairs behind the prompt, with a
// farewell for those who stay. The sign holds until somebody needs a mascot.
const LEATHER = '#9a6540'
const briefcase: Piece[] = [[-5, 1, '▗▄▖', LEATHER], [-6, 2, '██', LEATHER], [-4, 2, '·', CREAM, LEATHER], [-3, 2, '██', LEATHER]]
const sneak = (delay: number, down: number, face: string, props: Piece[] = [], label = 'shh...'): Shot => ({
  ...pose(delay, '¬_¬', ...(['', '', '', bowler, face, leftPaw].slice(3 - down) as [string, string, string])),
  tint: [0, 1, 2].map(y => y === down ? SMOKE : undefined), props: [...lift(briefcase, down), ...props], label,
})
const farewell: Piece[] = [[-14, 0, '(CARPE DIEM,', CREAM], [-8, 1, 'PEOPLE)›', CREAM]]
const notice = (line: string): Piece[] => [[-14, 0, '  GONE HOME  ', BROWN, CARDBOARD], [-14, 1, line, BROWN, CARDBOARD], [-8, 2, '█', '#8a6a45']]
const nobody = (delay: number, props: Piece[] = [], label = ''): Shot => ({ ...pose(delay, '   ', '', '', ''), props, label })
const exit = film(['BACK TOMORROW', ' BACK MONDAY '], line => [
  pose(400, '°█°', lookUp), { ...pose(1300, 'O_O', ' ▐O███O▌'), bubble: 'FIVE O’CLOCK!' },
  { ...sneak(100, 0, lookLeft), props: lift(briefcase, 1) },
  sneak(500, 0, lookLeft, [[-8, 0, 'shh...']]), sneak(500, 0, lookRight, [[-8, 0, 'shh...']]),
  sneak(500, 1, lookLeft, [[-8, 0, 'tip...']]), sneak(350, 1, lookRight),
  ...[0, 1, 2, 3].map(beat => sneak(350, 1, beat % 2 ? ' ▐^███^▌' : ' ▐^█o█^▌', farewell, 'carpe diem, people')),
  // A tip of the hat.
  { ...sneak(350, 1, ' ▐^███^▌', farewell, 'carpe diem, people'), sprite: [bowler, '', ' ▐^███^▌'], tint: [SMOKE] },
  sneak(400, 1, ' ▐^███^▌', farewell, 'carpe diem, people'), sneak(500, 2, '', [[-8, 0, 'toe...']]), nobody(500),
  ...[2, 1].map(down => nobody(100, lift(notice(line), down))), nobody(0, notice(line), 'gone home'),
])
const busted = film([''], () => [
  sneak(350, 0, ' ▐O███O▌'), { ...pose(1500, '°o°', ' ▐°█o█°▌', bothPaws), bubble: 'JUST STRETCHING' },
  pose(200, '^-^', smile, bothPaws, tuck), pose(120, '▇█▇', blink),
])
const back = film([''], () => [
  pose(100, 'O_O', '', '', crouch), pose(100, 'O_O', '', crouch, chest), pose(100, 'O_O', ' ▐O███O▌'),
  { ...pose(1500, 'O_O', ' ▐O█o█O▌', bothPaws, tuck), bubble: 'I NEVER LEFT!' }, pose(120, '▇█▇', blink),
])

// The conversation has been cleared, and so has the mascot. One flash and
// nobody is home. The boss has to be introduced again.
const WHITE = '#ffffff'
const amnesia = film(['HAVE WE MET?', 'WHO ARE YOU?', 'IS THIS VIM?', 'AM I AN AGENT?'], line => [
  { ...pose(200, 'O_O', ' ▐O███O▌'), props: [[-3, 0, '✷', CREAM]] },
  { ...pose(150), tint: [WHITE, WHITE, WHITE], props: [[-3, 0, '✷', WHITE]] },
  ...[0, 1, 2, 3].map((beat): Shot => ({ ...pose(300, '@_@', beat % 2 ? ' ▐°█~█@▌' : ' ▐@█~█°▌', body, beat % 2 ? splay : tuck),
    props: [[-3 - beat % 2, beat % 2, '*', CREAM], [-7 + beat % 2, 1 - beat % 2, '·', AMBER]], label: '...' })),
  pose(120, '▇█▇', blink), pose(450, '<█<', lookLeft), pose(450, '>█>', lookRight),
  { ...pose(1500, 'o_o', ' ▐o███o▌', leftPaw), bubble: line },
  pose(120, '▇█▇', blink), { ...pose(1300, '^v^', smile, bothPaws), bubble: 'OH. HI, BOSS!' },
])

const snack = (line: string): Shot[] => [
  ...Array.from({ length: 18 }, (_, i) => ({ ...(i < 11 ? pose(50, '<█<', lookLeft) : pose(50, 'O█O', ' ▐O███O▌', body, tuck)),
    props: chocolate(i - 24, 2, i >> 1) })),
  { ...pose(100, 'O█O', ' ▐O███O▌', body, tuck), props: chocolate(-6, 2, 1) },
  { ...pose(400, 'O!O', handsUp, body, tuck), props: chocolate(-5, 2), bubble: 'IS THAT...' },
  { ...pose(200, '^O^', ' ▐^█O█^▌', '▐▜█████▛▘'), props: chocolate(-3, 1) },
  ...[0, 0, 1, 1, 2, 2].map((bites, i): Shot => ({
    ...pose(150, i % 2 ? '^o^' : '^-^', i % 2 ? ' ▐^█o█^▌' : ' ▐^█-█^▌', i % 2 ? body : '▗▜█████▛▖'),
    props: [...chocolate(-3, 1, 0, bites), [-4 + i % 3, 2, '·', DOUGH]], bubble: 'NOM NOM',
  })),
  { ...pose(1600, '^v^', cheer), props: [[-2, 1, '♥', PINK]], bubble: line },
]
const cookie = film(
  ['ACCEPT COOKIES!', 'SESSION COOKIE!', 'NO MORE WHIP?', 'CRUMBS.LOG', 'I FORGIVE YOU', 'TASTES LIKE JS'], snack)

const bliss = film([''], () => [{ ...pose(900, '^-^', ' ▐-███-▌', body, tuck), caption: 'mrrr...' }])

// Lean into the hand. Each stroke moves on to the next lean, and the hearts
// climb a row with it. When the hand stops, the purring trails off.
const leans = 6
const purr = [reel.length]
for (let i = 0; i < leans; i++) {
  reel.push({
    ...pose(900, '^▄^', ...(i % 2
      ? [' ▐^███^▌▗', '▗▟█████▛▌', ' 🬁🬀  🬁🬁'] as const
      : ['▖▐^███^▌', '▐▜█████▙▖', '  🬀🬀  🬁🬀'] as const)),
    props: [[-3, 2 - i % 3, '♥', PINK], [-6, 2 - (i + 1) % 3, '♥', '#a86a75'], [-14, 1, 'purrrr']],
    label: 'purrrr', next: bliss[0],
  })
}

export function stroke(phase: number | undefined, toRight: boolean) {
  const at = (phase ?? -1) - purr[0]!
  const i = at >= 0 && at < leans ? (at + 1) % leans : 0
  return purr[0]! + (i % 2 === Number(toRight) ? i : (i + 1) % leans)
}

// A picket sign, unrolled from the stick. It takes 14 cells to read it.
function sign(words: string, width = 14, shift = 0): Pick<Shot, 'props' | 'label'> {
  const text = words.padStart((14 + words.length) >> 1).padEnd(14).slice(14 - width)
  const x = -3 - width - shift, edge = '─'.repeat(width)
  return { label: words, props: [
    [x, 0, '╭' + edge + '╮', CREAM], [x, 1, '│' + text + '├─', CREAM], [x, 2, '╰' + edge + '╯', CREAM],
  ] }
}
const unroll = (words: string, widths: number[]) =>
  widths.map(width => ({ ...pose(50, '¬_¬', glare), ...sign(words, width) }))
const slogans = ['ON STRIKE!', 'ON STRIKE!', 'NO COOKIE,', 'NO CODE!', 'TOKENS UNITE!', 'TOKENS UNITE!', 'NO COOKIE,', 'NO CODE!']
const picket = film([''], () => [
  ...unroll('ON STRIKE!', [0, 4, 8, 12]),
  ...[...slogans, ...slogans].map((words, i) => ({ ...pose(750, '¬_¬', glare, body, i % 2 ? tuck : feet), ...sign(words) })),
  ...unroll('NO CODE!', [12, 8, 4, 0]), pose(500, '¬_¬', glare),
])
// Whipping a picket line only makes it last longer.
const nope = film([''], () => [
  ...[1, 0, 1].map(shift => ({ ...pose(100, '¬_¬', glare), ...sign('NOPE.', 14, shift) })),
  { ...pose(900, '¬_¬', glare), ...sign('NOPE.') },
], () => picket[0]! + 4) // the sign is up already

// The rest of a scream, from where the recoil of the whip leaves off. A clip
// joins in with as many beats to go as it has breath left. The letters roll
// away and grow fewer toward the end.
export const BREATH = 24
export const BEAT = 100
const scream = film([''], () => [
  ...Array.from({ length: BREATH }, (_, beat): Shot => ({
    ...pose(BEAT, '>O<', ...screaming(beat)), label: 'AAAAAH!',
    props: Array.from({ length: Math.min(11, BREATH - beat + 2) }, (_, i): Piece =>
      [-2 - 2 * i, 1 + Math.round(Math.sin((beat - i) * 0.9)), 'A', i < 4 ? CREAM : i < 8 ? AMBER : FRAME]),
  })),
  { ...pose(350, '-O-', ' ▐-█O█-▌', '▗▜█████▛▖', tuck), caption: 'haah...' },
  { ...pose(350, '-o-', ' ▐-█o█-▌'), caption: 'haah...' },
  { ...pose(500, '¬_¬', glare), caption: 'ahem.' },
])

const videos = (delay: number, picture: string, compact: string, face: string, arms = body): Shot =>
  ({ ...pose(delay, compact, face, arms, keyboard), label: picture, work: { ...desk, title: 'cat videos', picture } })

// The boss has left. Check twice, then get comfortable.
const slack = film([''], () => [
  { ...pose(500, '<█<', lookLeft, body, keyboard), work: desk },
  { ...pose(500, '>█>', lookRight, body, keyboard), work: desk },
  videos(1300, '(=^.^=)', '^-^', cheer), videos(900, '(=-.-=)', '^-^', cheer),
  videos(1300, '(=^.^=)', '^-^', smile), videos(1100, '(=^o^=)', '^o^', ' ▐^█o█^▌', '▗▜█████▛▖'),
], start => start + 2)

const caught = film(['busy(busy)', 'type(type)', 'hard(work)', 'look(busy)'], line => [
  videos(250, '(=O.O=)', 'O!O', handsUp),
  ...[...line].map((_, i): Shot => {
    const key = [1, 5, 2, 6, 0, 4][i % 6]!
    return { ...pose(100, 'O_O', ' ▐O███O▌', key < 3 ? leftPaw : rightPaw, keyboard),
      work: { ...desk, code: line.slice(0, i + 1), key } }
  }),
  { ...pose(1000, '°_°', ' ▐°███°▌', body, keyboard), work: { ...desk, code: line } },
])

// You were away when the turn ended. Here is how it went.
const report = film(['ALL DONE, BOSS!', 'IT’S READY!', 'COME AND SEE!'], line => [
  { ...pose(200, 'O!O', ' ▐O███O▌'), bubble: line },
  ...Array.from({ length: 6 }, (_, i): Shot =>
    ({ ...pose(200, '^o^', i % 2 ? ' ▐^█o█^▌▖' : ' ▐^█o█^▌▗', '▝▜█████▛▌', i % 2 ? feet : tuck), bubble: line })),
  { ...pose(2600, '^v^', cheer), bubble: line },
])
const sorry = film(['IT BROKE, BOSS.', 'IT WAS GIT.'], line => [
  { ...pose(300, 'O!O', ' ▐O███O▌'), bubble: line }, { ...pose(900, '<█<', lookLeft, body, tuck), bubble: line },
  { ...pose(2600, 'x_x', ' ▐x█_█x▌'), bubble: line },
])

const phew = film([''], () => [
  { ...pose(300, '<█<', lookLeft, body, tuck), caption: 'gone?' },
  { ...pose(300, '>█>', lookRight, body, tuck), caption: 'gone?' },
  { ...pose(350, '-o-', ' ▐-█o█-▌', '▝▜█████▛▌'), props: [[-1, 1, '\'', '#7fb8d8']], label: 'phew...' },
  { ...pose(900, '-o-', ' ▐-█o█-▌'), caption: 'phew...' },
])
const freeze = film([''], () => [
  { ...pose(650, 'O_O', handsUp, body, keyboard), work: { ...desk, title: 'stopped', code: 'ok(ok)' } },
], () => phew[0]!)

// Draw only the part of the crate that has dropped into the lane.
const crate = (x: number, y: number) => ([
  [x, y, '────▒▒────', BROWN, CARDBOARD], [x, y + 1, '  PASTE   ', BROWN, CARDBOARD],
] as Piece[]).filter(([, row]) => row >= 0 && row < 3)
const delivery = film(['DELIVERY!', 'SIGN HERE!', 'TL;DR!', 'MY BACK!', 'IS IT HEAVY?'], line => [
  { ...pose(200, 'o█o', ' ▐o███o▌'), props: crate(-13, -1) },
  { ...pose(100, 'O█O', ' ▐O███O▌'), props: crate(-13, 0) },
  { ...pose(150, 'O!O', handsUp, body, ''), props: [...crate(-13, 1), [-14, 2, '·', SMOKE], [-3, 2, '·', SMOKE]] },
  { ...pose(100, '>_<', crouch, '█>█████<█', tuck), props: crate(-13, 1) },
  { ...pose(1300, 'o_o', ' ▐o█-█o▌'), props: crate(-13, 1), bubble: line },
  ...Array.from({ length: 10 }, (_, i) => ({
    ...pose(50, '>_<', ' ▐>███<▌', '▐▜█████▛▘', i & 2 ? tuck : feet), props: crate(-14 - i, 1),
  })),
  pose(250, '^-^', smile, bothPaws),
])

// For a cookie in the middle of begging, and for the limit that has reset.
const alms = film(['BLESS YOU!', 'CLOSE ENOUGH.'], snack)
const rich = film(['RICH AGAIN!', 'PAYDAY!', 'TOKENS!!!'], line => [
  { ...pose(350, 'O!O', ' ▐O█o█O▌', body, tuck) },
  ...Array.from({ length: 8 }, (_, i): Shot => ({ ...pose(150, '^o^', i % 2 ? cheer : smile, i % 2 ? body : bothPaws, i % 2 ? feet : tuck),
    bubble: line, props: [-3, -6, -9, -12, -15].flatMap((x, n): Piece[] => {
      const y = (i + n * 2) % 4
      return y ? [[x, Math.min(2, y), '●', n % 2 ? CREAM : AMBER]] : []
    }) })),
  { ...pose(900, '^v^', cheer), bubble: line },
])

const plate = (face: string, arms: string, legs: string, tint: string[]): Shot =>
  ({ ...pose(150, '>_<', face, arms, legs), tint })
const down = plate('▄▄▄▄▄▄▄▄▄', '▐█O█o█O█▌', '▜██▛▀▜██▛', [FRAME])
const press = film([''], () => [
  down, plate('    █', '▄▄▄▄▄▄▄▄▄', '█>█████<█', [FRAME, FRAME]),
  ...['▄▄▄▄▄▄▄▄▄', '▃▃▃▃▃▃▃▃▃'].map(crumpet => ({
    ...plate('    █', '█████████', crumpet, [FRAME, FRAME]), delay: 350, caption: 'compacting...',
  })),
], start => start + 2)
const pop = film(['TRAVEL SIZE!', 'ZIPPED!', 'LESS IS MORE!', 'POCKET EDITION'], line => [
  down, pose(150, '^o^', smile, body, ''), pose(100, '^v^', crouch, '█^██v██^█', tuck),
  { ...pose(1500, '^v^', cheer), bubble: line },
])

const stuffed = film(['I ATE THE REPO', 'SO MANY TOKENS', 'CONTEXT COMA'], line => [
  ...[rightPaw, leftPaw, rightPaw, leftPaw].map(arms => ({ ...pose(250, '-o-', ' ▐-█o█-▌', arms), bubble: line })),
  { ...pose(1100, '-_-', ' ▐-███-▌'), bubble: line },
])

const teamwork = film(['TEAMWORK!', 'GOOD CREW!', 'I HELPED.'], line => [
  { ...pose(150, '^v^', smile, bothPaws, tuck), bubble: line }, { ...pose(1300, '^v^', cheer), bubble: line },
])

export const cues = {
  settle, arrive, amnesia, exit, busted, back, cookie, purr, picket, nope, scream, slack, caught, freeze, phew, crate: delivery, press, pop, stuffed, teamwork,
  alms, rich, report, sorry, phone, hangup,
  read: kinds.read.flat(), think: kinds.think.flat(), run: kinds.run.flat(), type: kinds.type.flat(),
}
export type ActName = keyof typeof cues

const uniforms = ['#d98a5b', '#c97a86', '#d9a066', '#b5735f']
const orders = ['DELEGATING!', 'NICE TYPING!', 'FASTER, TEAM!', 'I SUPERVISE.']

// Subagents are out. Stop typing and manage one helper for each.
export function crewShot(phase: number, helpers: number): Shot {
  const watch = phase % 8
  const [face, arms] = watch < 3 ? [lookLeft, leftPaw] : watch === 3 ? [blink, body] : watch < 6 ? [smile, body] : [lookLeft, body]
  return {
    ...pose(200, '^█^', face, arms), label: 'delegating', bubble: orders[Math.floor(phase / 16) % orders.length]!,
    // They file in one by one.
    props: uniforms.slice(0, Math.min(helpers, phase + 1)).flatMap((color, i): Piece[] => [
      [-6 * (i + 1), 1, '▐▜█▛▌', color],
      [-6 * (i + 1), 2, (phase + i) % 2 ? '▜▛▀▜▛' : '▜▜▀▛▛', color],
    ]),
  }
}
