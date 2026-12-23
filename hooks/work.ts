// A silent, fictional coding loop. It never reads or sends terminal input.
type WorkFrame = {
  code: string
  key: number | null
  blink: boolean
  delay: number
}

function buildFrames() {
  const frames: WorkFrame[] = []
  const keys = [1, 5, 2, 6, 1, 5, 0, 4]
  const rhythm = [150, 100, 150, 250, 150, 150, 100, 200]
  let tap = 0
  for (const line of ['find(bug)', 'fix(bag<<ug)', 'test(fix)', 'ship(it)', 'oops()', 'undo()']) {
    let code = ''
    const rest = (delay: number, blink = false) => frames.push({ code, key: null, blink, delay })
    rest(300)
    for (const ch of line) {
      // The mascot sometimes types "bag", thinks, and backspaces twice.
      const erase = ch === '<'
      code = erase ? code.slice(0, -1) : code + ch
      const key = erase ? 6 : keys[tap % keys.length]!
      const delay = erase ? 150 : rhythm[tap % rhythm.length]!
      frames.push({ code, key, blink: false, delay })
      tap++
      if (code === 'fix(bag') rest(600)
      else if (ch === '(') rest(200)
    }
    rest(400)
    rest(150, true)
    rest(650)
  }
  return frames
}

const frames = buildFrames()

export function workFrame(phase: number) {
  return frames[phase % frames.length]!
}

export function nextWorkPhase(phase: number) {
  return (phase + 1) % frames.length
}
