// The stroke lives in a 48 × 12 reference grid. Each terminal cell is a
// 2 × 4 dot matrix, so a curve can pass through several heights per row.
export const IMPACT = 12
export const WHIP_END = 24
export const LANE = 24
export const CASTS = ['classic', 'scoop', 'corkscrew', 'wave'] as const
export type Cast = typeof CASTS[number]

type Point = [number, number]
type Pose = { at: number, knots: Point[] }

// The first two knots form the grip. The trailing knots lag behind the
// hand, folding over on the backswing and peeling open on the forward cast.
const classic: Pose[] = [
  { at: 0, knots: [[10,6], [14,8], [18,9], [22,10], [25,9], [25,7], [22,7]] },
  { at: 2, knots: [[11,5], [9,9], [11,10], [16,10], [20,10], [23,8], [22,6]] },
  { at: 4, knots: [[11,6], [7,4], [2,4], [1,8], [6,10], [13,10], [17,8]] },
  { at: 6, knots: [[11,7], [12,3], [9,1], [4,1], [1,4], [2,8], [7,10]] },
  { at: 8, knots: [[13,8], [17,5], [22,2], [19,1], [11,2], [5,4], [2,8]] },
  { at: 9, knots: [[13,8], [18,5], [25,1], [30,1], [28,5], [20,7], [9,6]] },
  { at: 10, knots: [[14,8], [19,7], [25,4], [32,1], [37,4], [31,8], [20,9]] },
  { at: IMPACT, knots: [[14,7], [19,9], [25,10], [31,8], [37,5], [43,5], [47,6]] },
  { at: 15, knots: [[12,6], [17,5], [22,6], [28,9], [34,10], [40,10], [41,7]] },
  { at: 19, knots: [[10,8], [14,6], [22,5], [27,7], [24,10], [18,10], [16,8]] },
  { at: WHIP_END, knots: Array<Point>(7).fill([10,7]) },
]

// Underhand. Pull back above the wrist, then skim the floor and flip
// the tip up at the last instant. The returning strand curls underneath.
const scoop: Pose[] = [
  { at: 0, knots: [[11,8], [14,5], [19,2], [25,2], [30,4], [28,7], [24,8]] },
  { at: 3, knots: [[10,6], [7,3], [3,2], [7,1], [15,1], [22,3], [25,6]] },
  { at: 5, knots: [[9,4], [5,7], [1,6], [1,3], [6,1], [12,1], [16,3]] },
  { at: 7, knots: [[9,3], [12,7], [16,10], [10,10], [3,8], [2,4], [6,2]] },
  { at: 9, knots: [[10,3], [14,6], [21,9], [30,10], [32,8], [25,5], [16,4]] },
  { at: 11, knots: [[10,5], [14,7], [21,10], [30,10], [39,9], [43,6], [36,4]] },
  { at: IMPACT, knots: [[10,6], [14,8], [22,10], [30,10], [37,9], [43,7], [47,6]] },
  { at: 15, knots: [[8,5], [12,7], [20,10], [29,10], [38,8], [37,5], [30,5]] },
  { at: 19, knots: [[6,6], [9,9], [16,10], [22,8], [20,5], [14,5], [11,7]] },
  { at: WHIP_END, knots: Array<Point>(7).fill([6,7]) },
]

// Catmull–Rom interpolation in time and along the strand. The path passes
// through the grip and tip exactly, including the instant of contact.
function spline(a: Point, b: Point, c: Point, d: Point, t: number): Point {
  const u = 1 - t
  const p = -0.5 * u * u * t
  const q = -0.5 * t * t * u
  const mix = (i: 0 | 1) =>
    b[i] * u * u * (1 + 2 * t) + c[i] * t * t * (1 + 2 * u)
    + p * (a[i] - c[i]) + q * (d[i] - b[i])
  return [mix(0), mix(1)]
}

function shape(frame: number, poses: Pose[]) {
  const i = poses.findIndex(pose => pose.at > frame)
  const b = poses[i - 1]!, c = poses[i]!
  const a = poses[i - 2] ?? b, d = poses[i + 1] ?? c
  const t = (frame - b.at) / (c.at - b.at)
  const knots = b.knots.map((point, k) => spline(a.knots[k]!, point, c.knots[k]!, d.knots[k]!, t))
  // Keep the handle rigid as it rotates. Let it vanish with the coil.
  const [x, y] = knots[0]!, [jointX, jointY] = knots[1]!
  const angle = Math.atan2(jointY - y, jointX - x)
  const length = Math.min(4.5, WHIP_END - frame)
  knots[1] = [x + length * Math.cos(angle), y + length * Math.sin(angle)]
  return knots
}

// Send a pulse down a moving span. A second, horizontal oscillation a
// quarter turn out of phase folds the strand back through itself in loops.
function ripple(frame: number, loop: boolean): Point[] {
  // Draw the wrist back for four frames. The tip accelerates out of
  // the fold, then lags behind the hand as it recoils.
  const pull = Math.max(0, 1 - frame / 4)
  const swing = Math.max(0, (frame - 4) / (IMPACT - 4))
  const recoil = Math.max(0, (frame - IMPACT) / (WHIP_END - IMPACT))
  const reach = frame <= IMPACT ? 0.44 + 0.18 * pull ** 2 + 0.56 * swing ** 2
    : Math.cos(recoil * Math.PI / 2)
  const open = Math.max(0, Math.min(1, (IMPACT - frame) / 4))
  const fade = Math.min(1, (WHIP_END - frame) / 5)
  const phase = 2 * Math.PI * (frame / 16 + 0.18 * Math.min(1, swing) ** 2)
  const x = 6 + 5 * reach + 3 * pull, y = 7 - 1.5 * open
  const angle = 0.58 * Math.cos(phase)
  const handle = Math.min(4.5, WHIP_END - frame)
  const knots: Point[] = [[x - handle * Math.cos(angle), y - handle * Math.sin(angle)]]
  const radius = 2 + 6 * Math.min(1, Math.abs(frame - IMPACT) / 4)
  for (let i = 0; i <= 16; i++) {
    const s = i / 16
    const turn = 2 * Math.PI * (loop ? 1.5 : 2) * s - phase
    const envelope = fade * Math.sin(Math.PI * s)
    const twist = loop ? radius * envelope * Math.sin(turn) : 0
    const tip = s ** 3 * (2.4 * open * Math.sin(phase) - 1 + 3 * Math.sin(2 * Math.PI * recoil))
    knots.push([x + 36 * reach * s + twist, y + (2.6 + 2 * open) * envelope * Math.cos(turn) + tip])
  }
  return knots
}

// A narrowing pulse rolls down the strand as the hand checks its swing.
// s runs from grip (0) to tip (1). Pin both ends to the pose.
function bend(frame: number, s: number) {
  const t = (frame - 6) / (IMPACT - 6)
  if (s <= 1 / 6 || t <= 0 || t >= 1) return 0
  const z = (s - (0.12 + 0.88 * t * t)) / (0.24 - 0.13 * t)
  return 6 * Math.sin(Math.PI * (s * 1.2 - 0.2)) * Math.sin(Math.PI * t) * z * Math.exp(-z * z)
}

const dots = [1, 2, 4, 64, 8, 16, 32, 128]
// Each block's index is a mask of its four quarters, in reading order.
export const blocks = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'

// Use solid quarter blocks on the grip. Past its joint the narrower
// braided strand uses all eight Braille dots for smoother diagonals.
function glyph(mask: number) {
  if (!(mask & 256)) return String.fromCharCode(0x2800 + mask)
  const quarters = (mask & 3 ? 1 : 0) | (mask & 24 ? 2 : 0)
    | (mask & 68 ? 4 : 0) | (mask & 160 ? 8 : 0)
  return blocks[quarters]!
}

export type Height = 1 | 3 | 4

export function whipRows(frame: number, columns: number, height: Height, cast: Cast = 'classic'): string[] {
  if (columns <= 0 || frame < 0 || frame >= WHIP_END) return Array<string>(height).fill('')
  const eyeRow = height === 1 ? 0 : 1, isCrack = Math.floor(frame) === IMPACT
  if (columns === 1) return Array.from({ length: height }, (_, i) => isCrack && i === eyeRow ? '✷' : '')
  const knots = cast === 'classic' ? shape(frame, classic)
    : cast === 'scoop' ? shape(frame, scoop) : ripple(frame, cast === 'corkscrew')
  const cells = new Uint16Array(columns * height)
  const right = columns * 2 - (isCrack ? 1 : 3)
  const top = height > 1 && frame >= IMPACT ? 4 : 0 // clear the speech bubble
  const dot = (x: number, y: number, grip = false) => {
    const index = (y >> 2) * columns + (x >> 1)
    cells[index] = cells[index]! | dots[(x % 2) * 4 + y % 4]! | (grip ? 256 : 0)
  }
  const last = knots.length - 1
  // Oversample the spline so neighboring dots stay connected through
  // tight curls. Thicken the handle and taper to a single dot at the tip.
  const steps = Math.max(20, columns)
  for (let k = 0; k < last; k++) {
    const a = knots[k - 1] ?? knots[k]!, d = knots[k + 2] ?? knots[k + 1]!
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, s = (k + t) / last
      const [px, py] = k === 0
        ? [a[0] + (knots[1]![0] - a[0]) * t, a[1] + (knots[1]![1] - a[1]) * t]
        : spline(a, knots[k]!, knots[k + 1]!, d, t)
      const x = Math.max(0, Math.min(right, Math.round(px * (columns * 2 - 1) / 47)))
      // Spend the fourth row on the lower arc. Contact stays at eye level.
      const curve = cast === 'classic' ? py + bend(frame, s)
        : cast === 'scoop' ? py - bend(frame, s) : py
      const scaled = height === 1 ? curve * 3 / 11
        : height === 4 ? curve + Math.max(0, curve - 7) : curve
      const y = Math.max(top, Math.min(height * 4 - 1, Math.round(scaled)))
      const grip = k === 0 && height > 1 && frame < WHIP_END - 2
      dot(x, y, grip)
      if (!grip && s < 0.56 && height > 1 && y < height * 4 - 1) dot(x, y + 1)
    }
  }
  return Array.from({ length: height }, (_, row) => {
    let line = ''
    for (let col = 0; col < columns; col++) {
      const mask = cells[row * columns + col]
      line += mask ? glyph(mask) : ' '
    }
    if (isCrack && row === eyeRow) line = line.slice(0, -1) + '✷'
    return line.trimEnd()
  })
}
