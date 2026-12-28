import {
  blink as closed, body, bothPaws, glare, head, leftPaw as left, lookLeft, lookRight, rightPaw as right, smile,
} from './sprites.ts'

// A silent, fictional coding loop. It never reads or sends terminal input.
export type WorkFrame = {
  code: string
  key: number | null
  secondKey?: number
  head: string
  arms: string
  blink: boolean
  delay: number
  title?: string // 'working' unless the window says otherwise
  picture?: string // shown in place of the code
  isHot?: boolean
  isErasing?: boolean
}

// Stage directions never appear in the terminal. '<' backspaces, '?' pauses
// for thought, and '!' winds up for a two-paw smash on the last character.
// The faces share a line between them, so that none of them flickers.
const stories = [
  {
    keys: [1, 5, 2, 6, 1, 5, 0, 4], faces: [head],
    rhythm: [150, 100, 150, 250, 150, 150, 100, 200],
    lines: ['find(bug)', 'fix(bag<<ug)', 'test(fix)', 'ship(it)!', 'oops()', 'undo()!'],
  },
  {
    // Caffeine kicks in halfway through each burst.
    keys: [0, 6, 1, 5, 2, 4], faces: [head, ' ▐O███O▌', ' ▐O███O▌'],
    rhythm: [150, 100, 100, 100, 200, 100],
    lines: ['brew(java)', 'sip(tea<<<java)', 'buzz++', 'speed++!', 'spill()', 'dry(?keys)'],
  },
  {
    // A cat walks across the keys. The eyes go along.
    keys: [0, 1, 2, 4, 5, 6, 5, 4, 2, 1], faces: [],
    rhythm: [150, 100, 200, 250, 100, 150],
    lines: ['pet(cat)', 'purr++', 'cat.sit()', 'on(?keys)', 'zzzzzzzz!', 'esc()!'],
  },
  {
    keys: [6, 5, 4, 1, 2], faces: [head, glare],
    rhythm: [150, 100, 100, 300, 150],
    lines: ['git init', 'git add .', 'git push!', 'panic()', 'git ?blame', 'itWasMe()'],
  },
  {
    keys: [2, 4, 2, 4, 1, 5], faces: [head, smile, smile],
    rhythm: [150, 100, 150, 100, 100, 250],
    lines: ['fork(bun)', 'add(ham)', 'add(spam)', 'stack++', 'over?flow!', 'eat(stack)'],
  },
  {
    keys: [0, 2, 6, 4], faces: [' ▐o███O▌', ' ▐O███o▌'],
    rhythm: [150, 100, 250, 150, 200, 150],
    lines: ['train(ai)', 'feed(pie)', 'loss++', 'eat(?loss)', 'loss--!', 'nap()'],
  },
]

function buildFrames() {
  const frames: WorkFrame[] = []
  const starts: number[] = []
  for (const { lines, rhythm, keys, faces } of stories) {
    starts.push(frames.length)
    let tap = 0
    for (const line of lines) {
      let code = '', face = head
      const rest = (delay: number, mien = face, arms = body) => {
        frames.push({ code, key: null, head: mien, arms, blink: mien === closed, delay })
      }
      rest(300)
      for (let i = 0; i < line.length; i++) {
        const ch = line[i]!
        if (ch === '?') {
          rest(500, ' ▐o███O▌', '▗▜█████▛▘')
          continue
        }
        if (ch === '!') break
        if (line[i + 1] === '!') {
          rest(200, '▗▐O███O▌▖')
          code += ch
          frames.push({
            code, key: 1, secondKey: 5, blink: false, delay: 200,
            head: ' ▐>█O█<▌', arms: bothPaws,
          })
        } else {
          const erase = ch === '<'
          code = erase ? code.slice(0, -1) : code + ch
          const key = erase ? 6 : keys[tap % keys.length]!
          const delay = erase ? 150 : rhythm[tap % rhythm.length]!
          face = faces[Math.floor(i / line.length * faces.length)] ?? (key < 2 ? lookLeft : key > 4 ? lookRight : head)
          frames.push({ code, key, blink: false, head: erase ? glare : face, arms: key < 3 ? left : right, delay })
          if (!erase && line[i + 1] === '<') rest(600, glare)
          else if (ch === '(') rest(200)
        }
        tap++
      }
      rest(400)
      rest(150, closed)
      rest(650, head)
    }
  }
  return { frames, starts }
}

const { frames, starts } = buildFrames()

export const isStoryStart = (phase: number) => starts.includes(phase % frames.length)

// A new busy spell can begin after any keystroke. Exclude its whole story.
export function startWorkPhase(previous: number | undefined, random = Math.random): number {
  const phase = previous === undefined ? -1 : previous % frames.length
  const choices = starts.filter((start, i) => phase < start || phase >= (starts[i + 1] ?? frames.length))
  return choices[Math.floor(random() * choices.length)]!
}

// Pick up a story after a break, at the first line that isn't written yet.
export function resumeWorkPhase(phase: number) {
  while (workFrame(phase).code) phase = nextWorkPhase(phase)
  return phase
}

export function workFrame(phase: number) {
  return frames[phase % frames.length]!
}

export function nextWorkPhase(phase: number) {
  return (phase + 1) % frames.length
}

// Each edit advances an imaginary typewriter by one letter. A batch or a
// paste is one beat, regardless of the actual text in the composer.
const echoes = ['me too!', 'tap tap', 'i can type', 'hi human!', 'copy that!', 'just like', 'you!', 'beep boop']
const letters: string[] = []
const echoStarts = echoes.map(line => {
  const start = letters.length
  for (let i = 1; i <= line.length; i++) letters.push(line.slice(0, i))
  return start
})

export function nextCopyStart(previous: number) {
  return echoStarts[(echoStarts.indexOf(previous) + 1) % echoStarts.length]!
}

export function copyEnd(start: number) {
  return echoStarts[echoStarts.indexOf(start) + 1] ?? letters.length
}

// A sprint heats the keys up. A long run of deletions calls for an eraser.
export type Zeal = 'hot' | 'wipe'

// Between two words the copycat stays at its desk. It peeks at your screen,
// blinks and gives up only after a longer silence.
const pauses = [{ face: head, delay: 350 }, { face: lookLeft, delay: 900 }, { face: closed, delay: 140 }, { face: head, delay: 1400 }]
export const LAST_PAUSE = pauses.length - 1

export function copyFrame(phase: number, zeal?: Zeal, pause = 0): WorkFrame {
  const index = Math.ceil(phase / 2)
  const code = index ? letters[(index - 1) % letters.length]! : ''
  const key = phase % 2 ? [1, 5, 0, 4, 2, 6][index % 6]! : null
  const rest = pauses[pause]!
  const face = (key !== null || !pause) && code.endsWith('!') ? smile : key === null ? rest.face : head
  const frame = { code, key, head: face, arms: key === null ? body : key < 3 ? left : right,
    delay: key === null ? rest.delay : 150, blink: false, title: 'copycat' }
  if (zeal === 'hot') return { ...frame, title: 'on fire!', head: ' ▐O███O▌', isHot: true }
  if (zeal === 'wipe') return { ...frame, title: 'oops...', head: glare, key: null, arms: phase % 2 ? right : body, isErasing: true }
  return frame
}
