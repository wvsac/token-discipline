import { film } from './reel.ts'
import {
  AMBER, BROWN, CARDBOARD, CREAM, FRAME, MINT, PAPER, PINK, SMOKE, YELLOW, blink, body, bothPaws, bowler, cheer, feet, glare, head,
  keyboard, leftPaw, lookLeft, lookRight, lookUp, pose, rightPaw, smile, tuck, type Piece, type Shot,
} from './sprites.ts'

// What Claude is busy with, besides typing. The line with the spinner tells
// thinking, writing and running a tool apart and no more than that, so every
// kind of work has several scenes to show for it. Each opens on a blink. Only
// there and at its end may one kind of work give way to another.
export const desk = { code: '', key: null, head, arms: body, blink: false, delay: 0 }
const job = (title: string, compact: string) =>
  (delay: number, picture: string, face: string, arms = body, keys: Partial<typeof desk> & { secondKey?: number } = {}): Shot =>
    ({ ...pose(delay, compact, face, arms, keyboard), label: title, work: { ...desk, title, picture, ...keys } })

const INK = '#3a3f47'
const STEEL = '#9aa7b5'
// Big things come up through the floor and leave the same way.
export const lift = (props: Piece[], down: number) =>
  props.map(([x, y, ...look]): Piece => [x, y + down, ...look]).filter(([, y]) => y >= 0 && y < 3)
const come = (shot: Shot) => [2, 1].map((down): Shot => ({ ...shot, delay: 100, props: lift(shot.props!, down) }))
const go = (shot: Shot) => come(shot).reverse()

// Glasses on. The whole head turns with the lines.
const glasses = [' ▐O-O██▌', ' ▐█O-O█▌', ' ▐██O-O▌']
const reading = job('reading', 'o-o')
const page = film(['≡≡≡≡≡ │ ≡≡≡≡≡', '≡≡≡≡  │ ≡≡   ', '≡≡≡≡≡ │ ≡≡≡≡ '], text => [
  reading(130, text, blink), reading(750, text, glasses[0]!), reading(250, text, glasses[1]!), reading(750, text, glasses[2]!),
  reading(120, text.slice(0, 5) + ' ╱      ', glasses[1]!, rightPaw), reading(120, '      ╲ ' + text.slice(0, 5), glasses[1]!, leftPaw),
])

// A request can be a long one. It comes out of the printer in one piece.
const print = ['━━━━ ━━━ ', '━━ ━━━━━ ', '━━━━━━ ━ ', '         ', '━━━ ━━━━ ', '━━━━━ ━━ ']
const sheet = (top: number) => [0, 1, 2].map((y): Piece => [-14, y, '·' + print[(top + y) % print.length] + '·', INK, PAPER])
const peruse = (delay: number, face: string, props: Piece[]): Shot => ({ ...pose(delay, 'o-o', face), props, label: 'reading' })
const printout = film(['ON IT!', 'GOT IT!', 'SAY NO MORE.'], words => [
  peruse(130, blink, []), ...come(peruse(100, lookLeft, sheet(0))),
  ...[0, 1, 2, 3].flatMap(top => glasses.map(face => peruse(250, face, sheet(top)))),
  ...[1, 2].map(up => peruse(100, lookUp, lift(sheet(3), -up))),
  { ...pose(1000, '^v^', cheer), bubble: words, label: 'reading' },
])

// A paw on the chin and eyes on the ceiling.
const thinking = job('thinking', '°_°')
const ponder = (words: string) => [
  thinking(130, ' ', blink), thinking(450, '·', lookUp, leftPaw), thinking(450, '· ·', lookUp, leftPaw),
  thinking(450, '· · ·', lookUp, leftPaw), thinking(1100, words, head, leftPaw),
]
const musing = film(['hmm...|what if...', 'or maybe...|no, wait.', 'aha?|carry the one'], words => words.split('|').flatMap(ponder))

// The plan is sound but for one step in the middle.
const BOARD = '#2f4a43'
const board = (text: string) => [['    THE PLAN', AMBER], [text, PAPER], ['  ~~~ ~~   ~~~ ', '#6d8f84']].map(([row, color], y): Piece =>
  [-18, y, row!.padEnd(16), color, BOARD])
const plan = film(['IN|MAGIC|OUT', 'BUG|COFFEE|FIX', 'IDEA|LUCK|APP'], line => {
  const [from, trick, to] = line.split('|') as [string, string, string], { length } = trick
  const all = (middle: string) => from + ' →' + middle.padEnd(length) + '→ ' + to
  const indent = ' '.repeat((16 - all(trick).length) >> 1)
  const chalk = (delay: number, text: string, face = lookLeft, arms = leftPaw, compact = '°_°'): Shot =>
    ({ ...pose(delay, compact, face, arms), props: board(indent + text), label: 'thinking' })
  return [
    { ...chalk(130, '', blink, body), props: [] }, ...come(chalk(100, '', lookLeft, body)),
    chalk(350, from), chalk(250, from + ' →', lookLeft, body), chalk(300, from + ' →' + '?'.repeat(length)),
    chalk(250, from + ' →' + '?'.repeat(length) + '→', lookLeft, body), chalk(400, all('?'.repeat(length))),
    chalk(1000, all('?'.repeat(length)), lookUp), chalk(300, all(''), glare, body),
    ...[...trick].map((_, i) => chalk(140, all(trick.slice(0, i + 1)), lookLeft, i % 2 ? body : leftPaw)),
    chalk(1300, all(trick), cheer, body, '^v^'), ...go(chalk(100, all(trick), smile, body)),
  ]
})

// Hard hat on. Something is running, and nobody knows for how long.
const running = job('running', 'o_o')
const track = (at: number) => '░'.repeat(at) + '███' + '░'.repeat(9 - at)
const site = (delay: number, at: number, face: string, keys = {}): Shot =>
  ({ ...running(delay, track(at), ' ▗▟███▙▖', face, keys), tint: [YELLOW] })
const hat = film([''], () => [
  site(130, 0, blink), site(200, 0, ' ▐>███<▌', { key: 1, secondKey: 5 }),
  ...Array.from({ length: 8 }, (_, i) => site(150, i + 1, i < 3 ? lookLeft : i < 5 ? head : lookRight)),
  site(130, 9, blink), site(200, 9, head),
  ...Array.from({ length: 8 }, (_, i) => site(150, 8 - i, i < 3 ? lookRight : i < 5 ? head : lookLeft)),
])

// A detective with a big lens. Without it the haystack is nothing but specks.
const lens = film(['needle', ' typo ', 'my key'], found => {
  const stack = 'hay' + found + 'hayhayhay'
  const search = (delay: number, x: number, face: string, compact = 'o_O', more: Partial<Shot> = {}): Shot => ({
    ...pose(delay, compact, bowler, face, leftPaw), tint: ['#a07855'], label: 'searching', props: [
      [x - 1, 0, '╭──────╮', STEEL],
      [-18, 1, '·'.repeat(17 + x), '#8a7a45'], [x - 1, 1, '│', STEEL], [x, 1, stack.slice(18 + x, 24 + x), x === -15 ? PAPER : YELLOW],
      [x + 6, 1, '│', STEEL], [x + 7, 1, '·'.repeat(-7 - x), '#8a7a45'],
      [x - 1, 2, '╰──────╯' + '━'.repeat(-7 - x), STEEL],
    ], ...more,
  })
  const squint = ' ▐O███-▌'
  return [
    search(130, -7, blink, '▇█▇'),
    ...[-7, -8, -9, -10, -9, -8, -9, -10, -11, -12, -13, -14].map((x, i) => search(i === 4 || i === 6 ? 450 : 200, x, squint)),
    search(500, -15, ' ▐O█o█O▌', 'O!O'), search(1300, -15, ' ▐^███^▌', '^v^', { bubble: 'AHA!' }),
  ]
})

// It must be in one of these files.
const carton: Piece[] = [[-10, 1, '▚▄▄▄▄▄▄▞', CARDBOARD], [-10, 2, ' FILES  ', BROWN, CARDBOARD]]
const toss: [number, number][] = [[-8, 0], [-10, 0], [-12, 0], [-14, 1], [-16, 1]]
const files = film(['THIS ONE!', 'KNEW IT.', 'IT WAS ON TOP.'], words => {
  const rummage = (beat: number): Shot => {
    const landed = Math.max(0, Math.min(4, Math.floor((beat - 1) / 4)))
    return {
      ...pose(100, '>_<', beat % 8 < 4 ? lookLeft : glare, beat % 4 < 2 ? leftPaw : rightPaw, beat % 4 < 2 ? tuck : feet), label: 'searching',
      props: [...carton, ...[0, 1, 2, 3].flatMap((n): Piece[] => {
        const spot = toss[beat - 4 * n]
        return spot ? [[...spot, beat % 2 ? '▟▛' : '▜▙', PAPER]] : []
      }), ...(landed ? [[-18, 2, ['▂▂▂', '▂▃▃▂', '▃▄▃▄▂', '▄▅▄▅▃▂'][landed - 1]!, PAPER] as Piece] : [])],
    }
  }
  const found: Shot = { ...rummage(17), ...pose(1300, '^v^', smile, leftPaw), bubble: words, grip: [[0, 0, '█', PAPER]] }
  return [
    { ...pose(130, '▇█▇', blink), label: 'searching' }, ...come({ ...rummage(0), ...pose(100, '<█<', lookLeft), props: carton }),
    ...Array.from({ length: 18 }, (_, beat) => rummage(beat)), found, ...go({ ...found, bubble: '', grip: [] }),
  ]
})

// The factory never stops. Whatever comes along gets a stamp.
const belt = film([' OK |SHIP| OK |OOPS| OK |LGTM| OK ', 'LGTM| OK |MEH.| OK |SHIP| OK | OK '], labels => {
  const goods = labels.split('|'), pace = 7
  return [{ ...pose(130, '▇█▇', blink), label: 'packing' }, ...Array.from({ length: 48 }, (_, beat): Shot => {
    const props: Piece[] = [[-24, 2, 6], [-18, 2, 18]].map(([x, y, length]) =>
      [x!, y!, Array.from({ length: length! }, (_, i) => (x! + 24 + i + beat) % 3 ? '━' : ' ').join(''), FRAME])
    const strike = beat % pace
    for (const [n, label] of goods.entries()) {
      const age = beat - n * pace, x = -1 - age
      if (age < 0 || x < -24) continue
      props.push(age < 5 ? [Math.max(-4, x) - Math.max(0, age - 3), 1, '    '.slice(0, age + 1), BROWN, CARDBOARD]
        : [x, 1, label, INK, /OOPS|MEH/.test(label) ? PINK : MINT])
    }
    props.push([-5, 0, strike === 4 ? '████' : '▀▀▀▀', SMOKE])
    const oops = /OOPS|MEH/.test(goods[Math.floor(beat / pace) - 1] ?? '') && strike < 4
    return { ...pose(100, strike === 4 ? '>_<' : 'o_o', strike === 4 ? ' ▐>███<▌' : oops ? ' ▐O███O▌' : strike > 1 && strike < 4 ? lookLeft : head,
      strike === 4 ? bothPaws : strike === 2 || strike === 3 ? leftPaw : body, strike === 4 ? tuck : feet), props, label: 'packing' }
  })]
})

// Now and then a text deserves a real machine.
const IRON = '#4a5a6a'
const machine = (x: number, text: string, key = -1): Piece[] => [
  [x + 1, 0, text.padEnd(8), INK, PAPER], [x, 1, '▐████████▌', STEEL], [-14, 2, '▟', IRON],
  [-13, 2, Array.from({ length: 8 }, (_, i) => i === key ? '⠒' : '⠿').join(''), PAPER, IRON], [-5, 2, '▙', IRON],
]
const typewriter = film(['it was a|dark and| stormy | build. ', 'dear dev|it works|dont ask|how. bye', 'all work| and no | play...|all work'], text => {
  const type = (delay: number, x: number, words: string, face = lookLeft, arms = body, key?: number, compact = 'o_o'): Shot =>
    ({ ...pose(delay, compact, face, arms), props: machine(x, words, key), label: 'typing' })
  return [
    { ...type(130, -10, '', blink), props: [] }, ...come(type(100, -10, '')), type(300, -10, ''),
    ...text.split('|').flatMap((line, n, { length }) => [
      ...[...line].map((_, i) => type(i % 3 === 2 ? 180 : 120, -11 - i, line.slice(0, i + 1), i < 5 ? lookLeft : head, i % 2 ? body : leftPaw, (i * 3 + n) % 8)),
      { ...type(500, -18, line, ' ▐^███^▌', rightPaw, -1, '^-^'), bubble: 'DING!' },
      ...(n < length - 1 ? [type(130, -18, line, blink, rightPaw, -1, '▇█▇'), ...[-16, -14, -12].map(x => type(100, x, '', lookRight, rightPaw)), type(250, -10, '')] : []),
    ]),
    ...go(type(100, -18, text.slice(-8), smile)),
  ]
})

export const kinds = { read: [page, printout], think: [musing, plan], run: [hat, lens, files, belt], type: [typewriter] }

// An MCP server is on the line. The old telephone comes up through the floor,
// and what is left of it with the handset off is two rows high.
const telephone = (dial = '◉', down = 0, isBusy = false) => lift([
  ...(isBusy ? [] : [[-13, 0, '▛▀▀▀▀▀▜', MINT] as Piece]), [-12, 1, '▙▄▄▄▟', MINT],
  [-13, 2, '▟██', MINT], [-10, 2, dial, PAPER, MINT], [-9, 2, '██▙', MINT],
], down)
const talk = (delay: number, beat: number, compact: string, face: string, more: Partial<Shot> = {}, dial?: string): Shot => ({
  ...pose(delay, compact, face, leftPaw), label: 'calling...', ...more,
  grip: [[0, 0, '▛', MINT], [0, 1, '▙', MINT], [0, 2, '~', MINT]],
  props: [...telephone(dial, 0, true), ...[-5, -3, -1].map((x, i): Piece => [x, 2, (i + beat) % 2 ? '-' : '~', MINT]), ...more.props ?? []],
})
const beside = (delay: number, down: number, more: Partial<Shot> = {}): Shot =>
  ({ ...pose(delay, '<█<', lookLeft, down ? body : leftPaw), props: telephone('◉', down), label: 'calling...', ...more })
const greeting = [
  beside(100, 2), beside(100, 1), beside(350, 0),
  ...[...'◐◓◑◒◐◓◑◒'].map((dial, i) => talk(110, i >> 2, '<█<', lookLeft, { props: [[-12, 0, 'trrr...']] }, dial)),
  ...[0, 1, 2, 3].map(beat => talk(350, beat, '°█°', lookUp, { props: beat % 2 ? [] : [[-13, 0, 'ring ring']] })),
]
const chat = (beats: number, bubble: string) => Array.from({ length: beats }, (_, beat) =>
  talk(280, beat, beat % 2 ? '°-°' : '°o°', beat % 2 ? ' ▐°█-█°▌' : ' ▐°█o█°▌', { bubble }))
// The scenes are the same for everybody. The name comes in when they are drawn,
// and a long one leaves no room for manners.
export function address(line: string, callee: string | undefined, room: number) {
  const name = callee || 'SERVER', said = line.replace('@', name)
  return said.length <= room || !line.includes('@') ? said : name.length < room ? name + '?' : name.slice(0, room - 2) + '…?'
}
export const phone = film(['HELLO, @?', '@, IT’S ME!', 'IS THIS @?', '@, PLEASE!', 'GET ME @!'], line => [
  ...greeting, ...chat(5, line), talk(600, 0, '°-°', ' ▐°█-█°▌', { caption: 'mhm.' }),
  // On hold, with music, for as long as it takes.
  talk(130, 1, '▇█▇', blink),
  ...Array.from({ length: 6 }, (_, beat) => talk(400, beat, '-^-', ' ▐-█^█-▌', {
    props: ([[-2, 1, '♪', CREAM], [-4, 0, '♫', AMBER], [-7, 0, '♪', SMOKE]] as Piece[]).filter((_, age) => (beat + age) % 2 === 0) })),
  talk(130, 1, '▇█▇', blink),
  ...chat(5, 'YES, I’LL HOLD.'), talk(600, 0, '°█°', lookUp),
], start => start + greeting.length + 6)
export const hangup = film([''], () => [beside(350, 0, { caption: 'click.' }), beside(100, 1), beside(100, 2)])
