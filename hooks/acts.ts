import {
  AMBER, BROWN, CARDBOARD, CREAM, FRAME, PINK, SMOKE, blink, body, bothPaws, cheer, crouch, feet, glare, handsUp, head, keyboard,
  leftPaw, lookLeft, lookRight, lookUp, pose, rightPaw, screaming, smile, tuck, YELLOW, type Piece, type Shot,
} from './sprites.ts'

// Short scenes that play over whatever else is going on. All of them lie on
// one reel, so a single number tells the host and the float what to draw.
export const reel: (Shot & { next?: number })[] = []

// Add one take for each line. An act ends with its last shot, unless it
// goes on to another place on the reel.
function film(lines: string[], shoot: (line: string) => Shot[], onward?: (start: number) => number) {
  return lines.map(line => {
    const start = reel.length
    const take = shoot(line)
    take.forEach((shot, i) => reel.push({ ...shot, next: i < take.length - 1 ? start + i + 1 : onward?.(start) }))
    return start
  })
}

const DOUGH = '#d9a066'
const chocolate = (x: number, y: number, turn = 0, bites = 0) => ([
  [x, y, '▐', DOUGH], [x + 1, y, turn % 2 ? '∵' : '∴', BROWN, DOUGH], [x + 2, y, '▌', DOUGH],
] as Piece[]).slice(0, 3 - bites)

// Paws down and a blink. A cut in between goes unnoticed.
const settle = film([''], () => [pose(100, '^v^', smile, bothPaws), pose(120, '▇█▇', blink)])

// Up from behind the prompt, half a cell at a time. Anybody there? Hello!
const chest = '▗▟▙███▟▙▖' // the eyes and the arms below them, half a cell down
const arrive = film([''], () => [
  pose(600, '▄█▄', '', '', ''), pose(100, '▄█▄', '', '', crouch),
  pose(600, '<█<', '', '', lookLeft), pose(500, '>█>', '', '', lookRight), pose(120, '▇█▇', '', '', blink),
  pose(100, '▄█▄', '', crouch, chest), pose(100, '▄█▄', '', head, body), pose(100, '▄█▄', crouch, chest, ' ▝▀▀▀▀▀▘'),
  ...[0, 1, 2, 3].map(i => pose(170, '^v^', ' ▐^███^▌' + (i % 2 ? '▖' : '▗'), '▝▜█████▛▌', i % 2 ? feet : tuck)),
  pose(300, '^v^', smile),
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

const desk = { code: '', key: null, head, arms: body, blink: false, delay: 0 }
const videos = (delay: number, picture: string, compact: string, face: string, arms = body): Shot =>
  ({ ...pose(delay, compact, face, arms, keyboard), label: picture, work: { ...desk, title: 'cat videos', picture } })

// The boss has left. Check twice, then get comfortable.
const slack = film([''], () => [
  { ...pose(500, '<█<', lookLeft, body, keyboard), work: desk },
  { ...pose(500, '>█>', lookRight, body, keyboard), work: desk },
  videos(1300, '(=^.^=)', '^-^', cheer), videos(900, '(=-.-=)', '^-^', cheer),
  videos(1300, '(=^.^=)', '^-^', smile), videos(1100, '(=^o^=)', '^o^', ' ▐^█o█^▌', '▗▜█████▛▖'),
], start => start + 2)

// What Claude is busy with, besides typing. Every round has a blink in it, and
// only there may one kind of work give way to another.
const job = (title: string, compact: string) =>
  (delay: number, picture: string, face: string, arms = body, keys: Partial<typeof desk> & { secondKey?: number } = {}): Shot =>
    ({ ...pose(delay, compact, face, arms, keyboard), label: title, work: { ...desk, title, picture, ...keys } })

// Glasses on, page by page. The whole head turns with the lines.
const reading = job('reading', 'o-o')
const read = film([''], () => ['≡≡≡≡≡ │ ≡≡≡≡≡', '≡≡≡≡  │ ≡≡   ', '≡≡≡≡≡ │ ≡≡≡≡ '].flatMap(page => [
  reading(130, page, blink), reading(750, page, ' ▐O-O██▌'), reading(250, page, ' ▐█O-O█▌'), reading(750, page, ' ▐██O-O▌'),
  reading(120, page.slice(0, 5) + ' ╱      ', ' ▐█O-O█▌', rightPaw), reading(120, '      ╲ ' + page.slice(0, 5), ' ▐█O-O█▌', leftPaw),
]), start => start)

// A paw on the chin and eyes on the ceiling.
const thinking = job('thinking', '°_°')
const musings = ['hmm...', 'what if...', 'or maybe...', 'no, wait.', 'aha?', 'carry the one']
const ponder = (words: string) => [
  thinking(130, ' ', blink), thinking(450, '·', lookUp, leftPaw), thinking(450, '· ·', lookUp, leftPaw),
  thinking(450, '· · ·', lookUp, leftPaw), thinking(1100, words, head, leftPaw),
]
const thought = film([''], () => musings.flatMap(ponder), start => start)[0]!
const think = musings.map((_, i) => thought + i * ponder('').length)

// Hard hat on. Something is running, and nobody knows for how long.
const running = job('running', 'o_o')
const track = (at: number) => '░'.repeat(at) + '███' + '░'.repeat(9 - at)
const site = (delay: number, at: number, face: string, keys = {}): Shot =>
  ({ ...running(delay, track(at), ' ▗▟███▙▖', face, keys), tint: [YELLOW] })
const run = film([''], () => [
  site(130, 0, blink), site(200, 0, ' ▐>███<▌', { key: 1, secondKey: 5 }),
  ...Array.from({ length: 8 }, (_, i) => site(150, i + 1, i < 3 ? lookLeft : i < 5 ? head : lookRight)),
  site(130, 9, blink), site(200, 9, head),
  ...Array.from({ length: 8 }, (_, i) => site(150, 8 - i, i < 3 ? lookRight : i < 5 ? head : lookLeft)),
], start => start)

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
  settle, arrive, cookie, purr, picket, nope, scream, slack, caught, freeze, phew, crate: delivery, press, pop, stuffed, teamwork,
  alms, rich, read, think, run, report, sorry,
}
export type ActName = keyof typeof cues

export function actShot(phase: number) {
  return reel[phase] ?? reel[0]!
}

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
