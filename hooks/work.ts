// A silent, fictional coding loop. It never reads or sends terminal input.
type WorkFrame = {
  code: string
  key: number | null
  secondKey?: number
  head: string
  arms: string
  blink: boolean
  delay: number
}

const head = ' ▐▛███▜▌'
const closed = ' ▐█████▌'
const body = '▝▜█████▛▘'
const left = '▗▟█████▛▘'
const right = '▝▜█████▙▖'
const glanceLeft = ' ▐‹███‹▌'
const glanceRight = ' ▐›███›▌'

// Stage directions never appear in the terminal. '<' backspaces, '?' pauses
// for thought, and '!' winds up for a two-paw smash on the last character.
const stories = [
  {
    keys: [1, 5, 2, 6, 1, 5, 0, 4], faces: [head],
    rhythm: [150, 100, 150, 250, 150, 150, 100, 200],
    lines: ['find(bug)', 'fix(bag<<ug)', 'test(fix)', 'ship(it)!', 'oops()', 'undo()!'],
  },
  {
    // Caffeine kicks in halfway through each burst.
    keys: [0, 6, 1, 5, 2, 4], faces: [head, head, head, ' ▐O███O▌', ' ▐O███O▌', ' ▐O███O▌'],
    rhythm: [150, 100, 100, 100, 200, 100],
    lines: ['brew(java)', 'sip(tea<<<java)', 'buzz++', 'speed++!', 'spill()', 'dry(?keys)'],
  },
  {
    // A cat walks across the keys.
    keys: [0, 1, 2, 4, 5, 6, 5, 4, 2, 1], faces: [glanceLeft, glanceLeft, head, glanceRight, glanceRight],
    rhythm: [150, 100, 200, 250, 100, 150],
    lines: ['pet(cat)', 'purr++', 'cat.sit()', 'on(?keys)', 'zzzzzzzz!', 'esc()!'],
  },
  {
    keys: [6, 5, 4, 1, 2], faces: [head, head, ' ▐¬███¬▌', ' ▐¬███¬▌', head],
    rhythm: [150, 100, 100, 300, 150],
    lines: ['git init', 'git add .', 'git push!', 'panic()', 'git ?blame', 'itWasMe()'],
  },
  {
    keys: [2, 4, 2, 4, 1, 5], faces: [head, head, ' ▐^███^▌', ' ▐^███^▌'],
    rhythm: [150, 100, 150, 100, 100, 250],
    lines: ['fork(bun)', 'add(ham)', 'add(spam)', 'stack++', 'over?flow!', 'eat(stack)'],
  },
  {
    keys: [0, 2, 6, 4], faces: [' ▐o███O▌', ' ▐o███O▌', ' ▐O███o▌', ' ▐O███o▌'],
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
      let code = ''
      const rest = (delay: number, face = head, arms = body) => {
        frames.push({ code, key: null, head: face, arms, blink: face === closed, delay })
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
            head: ' ▐>█O█<▌', arms: '▗▟█████▙▖',
          })
        } else {
          const erase = ch === '<'
          code = erase ? code.slice(0, -1) : code + ch
          const key = erase ? 6 : keys[tap % keys.length]!
          const delay = erase ? 150 : rhythm[tap % rhythm.length]!
          const face = erase ? ' ▐¬███¬▌' : faces[tap % faces.length]!
          frames.push({ code, key, blink: false, head: face, arms: key < 3 ? left : right, delay })
          if (!erase && line[i + 1] === '<') rest(600, ' ▐¬███¬▌')
          else if (ch === '(') rest(200)
        }
        tap++
      }
      rest(400)
      rest(150, closed)
      rest(650)
    }
  }
  return { frames, starts }
}

const { frames, starts } = buildFrames()

// A new busy spell can begin after any keystroke. Exclude its whole story.
export function startWorkPhase(previous: number | undefined, random = Math.random): number {
  const phase = previous === undefined ? -1 : previous % frames.length
  const choices = starts.filter((start, i) => phase < start || phase >= (starts[i + 1] ?? frames.length))
  return choices[Math.floor(random() * choices.length)]!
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

export function copyFrame(phase: number): WorkFrame {
  const index = Math.ceil(phase / 2)
  const code = index ? letters[(index - 1) % letters.length]! : ''
  const key = phase % 2 ? [1, 5, 0, 4, 2, 6][index % 6]! : null
  const face = key === null ? glanceLeft : code.endsWith('!') ? ' ▐^███^▌' : head
  return { code, key, head: face, arms: key === null ? body : key < 3 ? left : right,
    delay: key === null ? 700 : 150, blink: false }
}
