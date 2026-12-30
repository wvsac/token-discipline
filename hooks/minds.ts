import { flutter } from './idle.ts'
import { film } from './reel.ts'
import {
  AMBER, BODY, BROWN, CREAM, MINT, PAPER, PINK, SMOKE, blink, body, cheer, feet, leftPaw, lookLeft, lookUp, pose, rightPaw, splay, tuck,
  type Piece, type Shot,
} from './sprites.ts'

// Another model, another mind. A puff of smoke, and the mascot has to get used
// to what is in its head now.
const change: Shot[] = [
  { ...pose(300, 'O_O', ' ▐O███O▌'), props: [[-3, 0, '✷', CREAM]], label: 'poof!' },
  ...[0, 1, 2, 3, 4].map((beat): Shot => ({
    ...pose(100, '@_@', beat % 2 ? ' ▐@█~█°▌' : ' ▐°█~█@▌', beat % 2 ? leftPaw : rightPaw, beat % 2 ? splay : tuck), label: 'poof!',
    props: [[-2, beat % 3, '▒', SMOKE], [-4, (beat + 1) % 3, '░', SMOKE], [-1, (beat + 2) % 3, '░', SMOKE]],
  })),
]

// Fable. All of physics, a big white moustache and no comb.
const WHITE = '#e8e8ee', BOARD = '#2f4a43'
const genius = (delay: number, face: string, chalk?: string, isCheeky = false): Shot => ({
  ...pose(delay, '°o°', '▗▟▓█▓█▓▙▖', face, chalk === undefined || isCheeky ? body : leftPaw), tint: [WHITE], label: 'E = MCP²',
  grip: [[0, 1, '▓', WHITE], [3, 1, '▃▄▃', WHITE, BODY], [8, 1, '▓', WHITE], ...(isCheeky ? [[4, 2, '▀', PINK, BODY] as Piece] : [])],
  props: chalk === undefined ? [] : ['', '  ' + chalk, ''].map((row, y): Piece => [-15, y, row.padEnd(13), PAPER, BOARD]),
})
const fable = film(['IT’S RELATIVE.'], line => [
  ...change, ...['  ▁▂▃▂▁', ' ▗▄▟▓▙▄▖'].map((hair): Shot => ({ ...pose(100, 'O_O', hair, ' ▐O███O▌', body), tint: [WHITE], label: 'poof!' })), genius(400, lookUp),
  ...['E', 'E =', 'E = M', 'E = MC'].map(chalk => genius(200, lookLeft, chalk)), genius(450, lookUp, 'E = MC'),
  genius(200, lookLeft, 'E = MCP'), genius(300, lookLeft, 'E = MCP²'),
  genius(1200, ' ▐▛███▜▌', 'E = MCP²', true), { ...genius(1400, ' ▐▛███▜▌', undefined, true), bubble: line }, pose(120, '▇█▇', blink),
])

// Opus. It has read everything and would like to add something.
const scholar = (delay: number, arms = body, more: Partial<Shot> = {}): Shot =>
  ({ ...pose(delay, 'O-O', '▀▀▜███▛▀▀', ' ▐O─█─O▌', arms), tint: ['#6b7ba6'], grip: [[8, 1, '╷', AMBER]], label: 'reading', ...more })
const books: Piece[] = [[-14, 2, '  DOCS   ', BROWN, '#8fb3d9'], [-13, 1, ' SPECS ', BROWN, MINT], [-14, 0, ' ERRATA ', BROWN, PINK]]
const opus = film(['WELL, ACTUALLY.', 'CITATION NEEDED'], line => [
  ...change, scholar(300), ...[1, 2, 3].map(count => scholar(180, count % 2 ? body : leftPaw, { props: books.slice(0, count) })),
  // One book after another, at a glance.
  ...[2, 1, 0].flatMap(left => ['▙▟', '▌▟', '▙▐', '▙▟'].map((pages, i) => scholar(110, i % 2 ? leftPaw : body, { props: [...books.slice(0, left), [-4, 2, pages, PAPER]] }))),
  scholar(400, '▐▜█████▛▘'), scholar(1700, '▐▜█████▛▘', { bubble: line, compact: 'OoO' }), pose(120, '▇█▇', blink),
])

// The lid of the head, shut, ajar and wide open.
const lids = [' ▗▄▄▄▄▄▖', '  ▗▄▄▄▞▀', '      ▄▞▀']
const open = (delay: number, lid: number, face = lookUp, more: Partial<Shot> = {}): Shot => ({ ...pose(delay, 'o_o', lids[lid]!, face, body), label: 'click.', ...more })
const brain = (x: number, y = 2): Partial<Shot> => ({ props: [[x, y, '▟▓▙', PINK]] })
const surgery = [open(150, 0), open(150, 1), open(450, 2, lookUp, { grip: [[2, 0, '▟▓▙', PINK]] }),
  open(180, 2, lookLeft, brain(-4, 0)), open(180, 2, lookLeft, brain(-6, 1)), open(180, 1, lookLeft, brain(-7))]
// It has legs of its own.
const stroll = (from: number, by: number, face: string, label: string) => Array.from({ length: 9 }, (_, i): Shot =>
  ({ ...pose(110, '°~o', face, body, i % 2 ? feet : tuck), ...brain(from + by * i), label }))

// Down to Sonnet, whatever is too heavy stays out. Up from Haiku it comes back.
const sonnet = film(['SO MUCH LIGHTER'], line => [
  pose(350, '°█°', lookUp, rightPaw), ...surgery, open(150, 0, blink, brain(-7)), { ...pose(1500, '°~o', ' ▐°█~█o▌'), ...brain(-7), bubble: line },
  ...stroll(-8, -2, ' ▐°█~█o▌', 'brain drain'), { ...pose(900, '°~o', lookLeft), caption: 'brain drain' }, pose(120, '▇█▇', blink),
])
const recall = film(['OH. I CAN THINK'], line => [
  ...stroll(-24, 2, lookLeft, 'welcome back'), ...[...surgery].reverse(), { ...pose(250, 'O_O', ' ▐O███O▌', body, tuck), props: [[-3, 0, '✷', CREAM]] },
  { ...pose(1600, '^v^', cheer), bubble: line }, pose(120, '▇█▇', blink),
])
// Haiku. Nothing in there to slow it down.
const haiku = film(['HEAD EMPTY.'], line => [
  pose(350, '°█°', lookUp, rightPaw), open(150, 0), open(150, 1), open(600, 2),
  ...flutter(120, [0, 0, 1, 1, 0, 0, 1], i => -3 - 2 * i).map(({ props }) => open(120, 2, lookLeft, { props })),
  open(150, 1, lookLeft), open(150, 0, blink), { ...pose(1700, '^-^', ' ▐^███^▌'), bubble: line }, pose(120, '▇█▇', blink),
])

// From the lightest to the heaviest.
const minds = ['haiku', 'sonnet', 'opus', 'fable'] as const
export const switches = { haiku, sonnet, recall, opus, fable }
export function mindShift(from: string, to: string): keyof typeof switches | undefined {
  const [before, now] = [from, to].map(model => minds.findIndex(name => model.toLowerCase().includes(name))) as [number, number]
  if (now < 0 || now === before) return
  return minds[now] === 'sonnet' && before === 0 ? 'recall' : minds[now]
}
