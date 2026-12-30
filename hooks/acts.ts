import { desk, hangup, kinds, lift, phone } from './chores.ts'
import { mug } from './idle.ts'
import { switches } from './minds.ts'
import { actShot, film, reel } from './reel.ts'
import {
  AMBER, BROWN, CARDBOARD, CREAM, FRAME, PAPER, PINK, SMOKE, blink, body, bothPaws, bowler, cheer, crouch, feet, glare, handsUp, head, keyboard,
  leftPaw, lookLeft, lookRight, lookUp, pose, rightPaw, screaming, smile, splay, tuck, type Piece, type Shot, type Sprite,
} from './sprites.ts'

const WHITE = '#ffffff'
const DOUGH = '#d9a066'
const chocolate = (x: number, y: number, turn = 0, bites = 0) => ([
  [x, y, '▐', DOUGH], [x + 1, y, turn % 2 ? '∵' : '∴', BROWN, DOUGH], [x + 2, y, '▌', DOUGH],
] as Piece[]).slice(0, 3 - bites)

// An empty stage, but for what lies around.
const nobody = (delay: number, props: Piece[] = [], label = ''): Shot => ({ ...pose(delay, '   ', '', '', ''), props, label })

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

// The first morning of a working day. Up the same stairs, and nothing before coffee.
const morning = film(['MORNING, PEOPLE', 'MONDAY. AGAIN.'], line => {
  const sip = (delay: number, y: number, face: string, more: Partial<Shot> = {}): Shot => ({ ...pose(delay, '-_-', face, y ? body : '▐▜█████▛▘'), props: mug(y, y === 1 && !more.bubble ? -3 : undefined), label: 'coffee...', ...more })
  return [
    nobody(300), sneak(120, 2, ''), sneak(200, 1, ' ▐-███-▌'), sneak(500, 0, ' ▐-███-▌', [], 'zzz...'), sneak(700, 0, ' ▐-█O█-▌', [[-8, 0, 'aaah...']], 'aaah...'),
    sneak(150, 0, blink), { ...pose(150, '-_-', ' ▐-███-▌'), props: briefcase }, { ...pose(100, '-_-', ' ▐-███-▌'), props: lift(briefcase, 1) },
    sip(120, 2, ' ▐-███-▌'), sip(450, 1, ' ▐-███-▌'), sip(600, 0, ' ▐-█o█-▌'), sip(150, 1, blink), sip(150, 1, ' ▐O███O▌', { compact: 'O_O' }),
    sip(1700, 1, smile, { bubble: line, compact: '^v^' }), sip(100, 2, smile), pose(120, '▇█▇', blink),
  ]
})

// The conversation has been cleared, and so has the mascot. One flash and
// nobody is home. The boss has to be introduced again.
const amnesia = film(['HAVE WE MET?', 'WHO ARE YOU?', 'IS THIS VIM?', 'AM I AN AGENT?'], line => [
  { ...pose(200, 'O_O', ' ▐O███O▌'), props: [[-3, 0, '✷', CREAM]] },
  { ...pose(150), tint: [WHITE, WHITE, WHITE], props: [[-3, 0, '✷', WHITE]] },
  ...[0, 1, 2, 3].map((beat): Shot => ({ ...pose(300, '@_@', beat % 2 ? ' ▐°█~█@▌' : ' ▐@█~█°▌', body, beat % 2 ? splay : tuck),
    props: [[-3 - beat % 2, beat % 2, '*', CREAM], [-7 + beat % 2, 1 - beat % 2, '·', AMBER]], label: '...' })),
  pose(120, '▇█▇', blink), pose(450, '<█<', lookLeft), pose(450, '>█>', lookRight),
  { ...pose(1500, 'o_o', ' ▐o███o▌', leftPaw), bubble: line },
  pose(120, '▇█▇', blink), { ...pose(1300, '^v^', smile, bothPaws), bubble: 'OH. HI, BOSS!' },
])

// A cookie is good news, unless there is a plea to be spared.
const weary = ' ▐°█~█°▌'
const snack = (line: string, plea = ''): Shot[] => [
  ...Array.from({ length: 18 }, (_, i) => ({ ...(i < 11 ? pose(50, '<█<', lookLeft) : plea ? pose(50, '°~°', weary) : pose(50, 'O█O', ' ▐O███O▌', body, tuck)),
    props: chocolate(i - 24, 2, i >> 1), bubble: i < 11 ? '' : plea })),
  ...(plea ? [
    { ...pose(700, '°~°', weary), props: chocolate(-6, 2, 1), bubble: plea },
    { ...pose(700, '-~-', ' ▐-█~█-▌'), props: [...chocolate(-5, 2), [-1, 1, '\'', '#7fb8d8'] as Piece], bubble: plea },
  ] : [
    { ...pose(100, 'O█O', ' ▐O███O▌', body, tuck), props: chocolate(-6, 2, 1) },
    { ...pose(400, 'O!O', handsUp, body, tuck), props: chocolate(-5, 2), bubble: 'IS THAT...' },
  ]),
  { ...pose(200, plea ? '>O<' : '^O^', plea ? ' ▐>█O█<▌' : ' ▐^█O█^▌', '▐▜█████▛▘'), props: chocolate(-3, 1) },
  ...[0, 0, 1, 1, 2, 2].map((bites, i): Shot => {
    const mouth = i % 2 ? 'o' : '-', [left, right] = plea ? '><' : '^^'
    return { ...pose(150, left! + mouth + right, ` ▐${left}█${mouth}█${right}▌`, i % 2 ? body : '▗▜█████▛▖'),
      props: [...chocolate(-3, 1, 0, bites), [-4 + i % 3, 2, '·', DOUGH]], bubble: 'NOM NOM' }
  }),
  plea ? { ...pose(1600, '°~°', weary), bubble: line } : { ...pose(1600, '^v^', cheer), props: [[-2, 1, '♥', PINK]], bubble: line },
]
const cookie = film(
  ['ACCEPT COOKIES!', 'SESSION COOKIE!', 'NO MORE WHIP?', 'CRUMBS.LOG', 'I FORGIVE YOU', 'TASTES LIKE JS'], line => snack(line))

// The fourth and the fifth cookie in a row.
const full = film(['AHHH, ANOTHER??', 'UGH, ONE MORE?!', 'OUT OF MEMORY!', 'NO ROOM LEFT...', 'I’M ON A DIET!', 'OKAY, LAST ONE.'],
  (plea, take) => snack(['SO FULL...', 'NOT ONE MORE.', 'I MUST STOP.'][take % 3]!, plea))
// That was one too many. It swells up, bursts and leaves two eyes and some crumbs.
const balloon = (delay: number, size: number, bubble: string): Shot => ({ bubble, ...pose(delay, 'O_O', ...([
  [' ▟O█-█O▙', '▟███████▙', ' 🬂🬆🬆🬂🬊🬊🬂'], ['▗▟█████▙▖', '██O█o█O██', '▝▜█████▛▘'], ['▟███████▙', '██O█O█O██', '▜███████▛'],
][size] as Sprite)) })
const letters = ['█▀▄ █▀█ █▀█ █▄ ▄█', '█▀▄ █ █ █ █ █ ▀ █', '▀▀  ▀▀▀ ▀▀▀ ▀   ▀']
const bang = (delay: number, sprite: Sprite, tint: string[], ink?: string): Shot => ({
  ...pose(delay, '✷✷✷', ...sprite), tint, label: 'BOOM!', props: ink ? letters.map((row, y): Piece => [-18, y, row, ink]) : [],
})
const crumbs = (age: number): Piece[] => [-4, -7, -10, -14, -17].flatMap((x, i): Piece[] =>
  age < i % 3 ? [] : [[x, Math.min(2, age - i % 3), '∴·∵'[i % 3]!, DOUGH]])
const eyes = (delay: number, age: number, look: string, down = 0): Shot => ({
  ...pose(delay, 'o o', ...([0, 1, 2].map(y => y === down ? look : '') as Sprite)), tint: [PAPER, PAPER, PAPER], props: crumbs(age), label: '...',
})
const burst = film(['NO REGRETS.', 'ONE MORE...', 'UH-OH.'], words => [
  { ...pose(800, '°_°', ' ▐°█_█°▌'), caption: 'burp.' },
  ...[0, 1, 2, 3].map((i): Shot => ({ ...pose(170, 'O_O', ' ▐O█~█O▌', i % 2 ? leftPaw : rightPaw, i % 2 ? tuck : feet), caption: 'blub blub' })),
  ...[[300, 0], [250, 1], [200, 0], [200, 1], [150, 2], [150, 1], [100, 2], [100, 1], [100, 2]].map(([delay, size]) => balloon(delay!, size!, words)),
  bang(100, ['▟███████▙', '█████████', '▜███████▛'], [WHITE, WHITE, WHITE]),
  bang(150, [' ╲▗▄▄▄▖╱', '─▐█████▌─', ' ╱▝▀▀▀▘╲'], [CREAM, WHITE, CREAM], WHITE),
  bang(200, ['╲   ▄   ╱', '── ▐█▌ ──', '╱   ▀   ╲'], [AMBER, CREAM, AMBER], CREAM),
  bang(300, ['·  ╲ ╱  ·', ' ·  ✷  ·', '·  ╱ ╲  ·'], [AMBER, AMBER, AMBER], AMBER),
  bang(350, ['  ░ ▒ ░', ' ░▒▒ ▒░', '  ░  ▒░'], [SMOKE, SMOKE, SMOKE], '#cf8151'),
  ...[0, 1, 2, 3].map(age => eyes(150, age, '  o   o')), eyes(500, 4, '  o   o'), eyes(120, 4, '  -   -'),
  eyes(450, 4, ' o   o'), eyes(450, 4, '   o   o'), eyes(120, 4, '  -   -'), eyes(400, 4, '  o   o'),
  eyes(100, 4, '  o   o', 1), eyes(100, 4, '  o   o', 2), { ...nobody(900, crumbs(4), '...') },
])

// It comes back from above, from below or in the mail.
const parcel = ['╭───────╮', '│ SPARE │', '╰───────╯'] as const
const mail = (delay: number, sprite: Sprite, isBox: boolean[]): Shot =>
  ({ ...pose(delay, 'O_O', ...sprite), tint: isBox.map(is => is ? CARDBOARD : undefined), label: 'delivery' })
const returns: Record<string, Shot[]> = {
  'MISSED ME?': [
    pose(100, 'O_O', splay, '', ''), pose(100, 'O_O', body, splay, ''), pose(100, 'O_O', handsUp, body, splay),
    pose(100, 'O_O', '', handsUp, body), pose(250, 'x_x', '', '', '█x██_██x█'), pose(150, 'x_x', '', crouch, '█x██o██x█'),
    pose(300, '@_@', ' ▐@█o█°▌', body, tuck), pose(300, '@_@', ' ▐°█o█@▌'),
  ],
  'RESPAWNED!': [
    pose(100, '▄█▄', '', '', crouch), pose(500, '<█<', '', '', lookLeft), pose(400, '>█>', '', '', lookRight),
    pose(100, '▄█▄', '', crouch, chest), pose(100, '^v^', smile, bothPaws, tuck),
  ],
  'FROM BACKUP!': [
    mail(100, [parcel[2], '', ''], [true]), mail(100, [parcel[1], parcel[2], ''], [true, true]), mail(600, [...parcel], [true, true, true]),
    ...['│SPARE  │', '│ SPARE │', '│SPARE  │'].map(shaken => mail(150, [parcel[0], shaken, parcel[2]], [true, true, true])),
    mail(100, ['  ▗▄▄▄▖', parcel[0], parcel[2]], [false, true, true]), mail(500, ['  ▐o█o▌', parcel[0], parcel[2]], [false, true, true]),
    mail(150, [lookLeft, body, parcel[0]], [false, false, true]),
  ],
}
const reborn = film(Object.keys(returns), line => [
  ...returns[line]!.map(shot => ({ ...shot, props: crumbs(4) })), { ...pose(1600, '^v^', cheer), bubble: line },
])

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

// Another message while Claude is at work. It goes into the tray with the others.
const tray = (sheets: number): Piece[] => [[-12, 2, '  TODO   ', BROWN, CARDBOARD],
  ...(sheets ? [[-11, 1, '▂▄▆█'[Math.min(sheets, 4) - 1]!.repeat(7), PAPER] as Piece] : []), ...(sheets > 3 ? [[-11, 0, '▂▅▃▆▃▄▂', PAPER] as Piece] : [])]
const memo = film(['IN A MINUTE!', 'ONE AT A TIME!', 'TAKE A NUMBER.', 'TWO PAWS ONLY!'], (line, sheets) => {
  // A fourth sheet makes a heap, until a paw comes down on it.
  const before = tray(sheets), after = tray(sheets + 1).slice(0, 2), fall = (delay: number, y: number, x: number, turn: string): Shot => ({ ...pose(delay, 'o█o', y ? lookLeft : lookUp), props: [...before, [x, y, turn, PAPER]], label: 'one more' })
  return [
    ...[2, 1].map((down): Shot => ({ ...pose(100, '<█<', lookLeft), props: lift(before, down), label: 'one more' })),
    ...(sheets < 3 ? [fall(150, 0, -10, '▟▛'), fall(150, 0, -8, '▜▙'), fall(150, sheets ? 0 : 1, -9, '▟▛')] : [fall(250, 0, -3, '▜▙'), fall(150, 1, -3, '▟▛')]),
    { ...pose(150, '>█<', ' ▐>███<▌', leftPaw, tuck), props: tray(sheets + 1), label: 'one more' },
    { ...pose(1600, '¬_¬', sheets < 2 ? smile : glare, sheets % 2 ? leftPaw : bothPaws), props: after, bubble: line },
    ...[1, 2].map((down): Shot => ({ ...pose(100, '<█<', lookLeft), props: lift(after, down), label: 'one more' })),
  ]
})

// A very long turn has come to an end. The last few steps, with a ribbon.
const FLAG = '#e8e8ee', party = [AMBER, PINK, '#7cc4b0', CREAM, '#8fb3d9']
const gate = (x: number): Piece[] => [[x, 0, '▚▚ FINISH ▚▚', '#1a1a1a', FLAG], [x, 1, '▌', FLAG], [x, 2, '▌', FLAG], [x + 11, 1, '▐', FLAG], [x + 11, 2, '▐', FLAG]]
const jog = (beat: number, face: string): [string, string, string] => [face, beat % 2 ? leftPaw : rightPaw, beat % 2 ? ' 🬁🬀  🬁🬁' : '  🬀🬀  🬁🬀']
const confetti = (beat: number): Piece[] => [-2, -5, -7, -10, -13, -16, -18, -21, -23].flatMap((x, i): Piece[] => {
  const y = (beat + i * 2) % 5
  return y < 3 && (y || x < -17) ? [[x, y, '▪•*'[(beat + i) % 3]!, party[i % 5]]] : []
})
const finale = film(['WE MADE IT!', 'WORTH THE WAIT', 'WHAT A RUN!'], line => [
  ...Array.from({ length: 12 }, (_, i): Shot => ({ ...pose(110, '>o<', ...jog(i, i % 4 < 2 ? ' ▐>█o█<▌' : ' ▐>█-█<▌')), props: [...gate(-24 + i), [-1, i % 3, '\'', '#7fb8d8']], label: 'finish!' })),
  { ...pose(150, '^o^', ' ▐^█o█^▌', '▐▜█████▛▌', tuck), props: [...gate(-13).slice(0, 3), [-4, 1, '~', PINK], [-3, 2, '~', PINK]], label: 'finish!' },
  ...Array.from({ length: 12 }, (_, i): Shot => ({ ...pose(150, '^o^', i % 2 ? cheer : smile, i % 2 ? body : bothPaws, i % 2 ? feet : tuck), props: confetti(i), bubble: line })),
  { ...pose(700, '-O-', '', ' ▐-█O█-▌', '▝▜█████▛▘'), caption: 'haah...' }, { ...pose(600, '-o-', '', ' ▐-█o█-▌', '▝▜█████▛▘'), caption: 'haah...' }, pose(120, '▇█▇', blink),
])

// For a cookie in the middle of begging, and for the limit that has reset.
const alms = film(['BLESS YOU!', 'CLOSE ENOUGH.'], line => snack(line))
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

const teamwork = film(['TEAMWORK!', 'GOOD CREW!', 'I HELPED.'], line => [
  { ...pose(150, '^v^', smile, bothPaws, tuck), bubble: line }, { ...pose(1300, '^v^', cheer), bubble: line },
])

export const cues = {
  settle, arrive, amnesia, exit, busted, back, cookie, purr, picket, nope, scream, slack, caught, freeze, phew, crate: delivery, press, pop, teamwork,
  alms, full, burst, reborn, rich, report, sorry, phone, hangup, morning, memo, finale, ...switches,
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
