// Original sound design. Run with Node to rebuild the bundled WAVs offline.
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const rate = 24000
const perMs = rate / 1000
const tau = 2 * Math.PI

// Each pitch gesture traces [milliseconds, Hz, loudness, mouth position].
// The mouth moves through oo (0), ah (1) and ee (2).
const voices = {
  // Short "yip" with a buoyant, much longer "PEE!"
  yelp: {
    seed: 41, vibrato: 0.015,
    notes: [
      [38, 365, 0, 1.6], [60, 469, 0.88, 1.8], [108, 580, 0.82, 1.9],
      [138, 530, 0, 1.9], [179, 530, 0, 1.4], [206, 697, 1, 1.7],
      [254, 799, 0.83, 2], [361, 760, 0.69, 2], [430, 873, 0.47, 2],
      [464, 930, 0, 2],
    ],
  },
  // A breathy giggle in three little bursts.
  squeal: {
    seed: 103, vibrato: 0.023,
    notes: [
      [48, 584, 0, 1.5], [72, 754, 0.89, 1.9], [116, 666, 0.68, 2],
      [145, 590, 0, 2], [182, 638, 0, 1.6], [210, 816, 0.98, 1.85],
      [252, 737, 0.73, 2], [288, 663, 0, 2], [334, 697, 0, 1.6],
      [355, 841, 0.9, 1.9], [406, 933, 0.8, 2], [474, 879, 0.62, 2],
      [544, 1003, 0, 2],
    ],
  },
  // A round, low "woo" leaps up into a bright falsetto "HOO!"
  holler: {
    seed: 67, vibrato: 0.018,
    notes: [
      [47, 252, 0, 0], [92, 384, 0.87, 0.3], [161, 497, 0.94, 0.25],
      [225, 444, 0.76, 0.08], [272, 383, 0, 0], [319, 443, 0, 0.24],
      [355, 660, 1, 0.48], [418, 773, 0.93, 0.18], [545, 735, 0.79, 0.04],
      [657, 820, 0.71, 0.15], [752, 916, 0, 0.1],
    ],
  },
  // A hiccup that turns into a syncopated belly laugh.
  hiccup: {
    seed: 11, vibrato: 0.012,
    notes: [
      [40, 290, 0, 0], [61, 425, 0.92, 0.2], [104, 626, 0.76, 1.7],
      [116, 680, 0, 2], [218, 350, 0, 1.3], [250, 516, 1, 1.1],
      [316, 405, 0.59, 1], [339, 356, 0, 1], [375, 418, 0, 1.4],
      [410, 609, 0.92, 1.18], [462, 500, 0.65, 1.25], [501, 422, 0, 1.3],
      [555, 483, 0, 1.4], [589, 734, 0.83, 1.26], [661, 651, 0.64, 1.3],
      [730, 794, 0, 1.7],
    ],
  },
  // A springy rebound that finishes on a tiny upward squeak.
  boing: {
    seed: 86, vibrato: 0.038,
    notes: [
      [34, 610, 0, 0.3], [62, 261, 1, 0.12], [101, 316, 0.91, 0.18],
      [186, 765, 0.85, 1.23], [272, 451, 0.72, 0.4], [351, 831, 0.78, 1.5],
      [415, 626, 0.6, 1], [494, 782, 0, 1.4], [550, 690, 0, 1],
      [579, 882, 0.69, 1.8], [649, 1026, 0, 2],
    ],
  },
}

// Emphasize harmonics near two moving vowel resonances. Keep some of the
// fundamental even when a pitch swoops far above the lower resonance.
function vowel(phase, hz, mouth) {
  const low = 840 - 405 * Math.abs(mouth - 1)
  const high = 930 + 500 * mouth + 590 * Math.max(0, mouth - 1)
  let sum = 0, power = 0
  for (let h = 1; h <= 16 && h * hz < 5000; h++) {
    const f = h * hz
    // Fade partials as they cross the cutoff during a pitch bend.
    const fade = Math.min(1, (5000 - f) / 1250)
    const lowPeak = Math.exp(-(((f - low) / 315) ** 2))
    const highPeak = Math.exp(-(((f - high) / 470) ** 2))
    const weight = fade * (0.25 + lowPeak + 0.74 * highPeak) / h
    sum += weight * Math.sin(h * phase)
    power += weight * weight
  }
  return sum / Math.sqrt(power)
}

// A soft, filtered puff just before each vowel separates the laughs.
function breath(samples, onset, seed) {
  let prev = 0, band = 0
  for (let i = 0; i < 38 * perMs; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const noise = seed / 2147483648 - 1
    band = 0.58 * band + noise - prev
    prev = noise
    const envelope = Math.sin(Math.PI * i / (38 * perMs)) ** 2
    samples[(onset - 17) * perMs + i] += 0.088 * band * envelope
  }
}

function renderVoice(samples, { notes, vibrato, seed }) {
  let phase = 0
  for (let n = 1; n < notes.length; n++) {
    const [start, pitch, gain, mouth] = notes[n - 1]
    const [end, target, volume, shape] = notes[n]
    if (gain === 0 && volume > 0) breath(samples, start, seed + n)
    for (let i = start * perMs; i < end * perMs; i++) {
      const t = i / rate
      const u = (i / perMs - start) / (end - start)
      const ease = u * u * (3 - 2 * u)
      const flutter = Math.sin(tau * (7.5 + seed / 75) * t) + 0.16 * Math.sin(tau * 31 * t)
      const hz = pitch * (target / pitch) ** ease * (1 + vibrato * flutter)
      phase += tau * hz / rate
      const tone = vowel(phase, hz, mouth + ease * (shape - mouth))
      samples[i] += 0.39 * (gain + ease * (volume - gain)) * tone
    }
  }
}

function crack(samples, seed) {
  const bend = 0.82 + seed / 250
  let prev = 0
  for (let i = 0; i < 0.11 * rate; i++) {
    const t = i / rate
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const noise = seed / 2147483648 - 1
    const snap = (noise + prev) * 0.6
    prev = noise
    // A fast falling chirp, a percussive thump and a second pop off the wall.
    const tip = Math.sin(tau * bend * (3200 * t - 51000 * t * t))
    const body = Math.sin(tau * (151 * t + 0.52 * (1 - Math.exp(-440 * t))))
    const pop = Math.max(0, t - 0.013 * bend)
    samples[i] = Math.min(1, t * 3600) * (
      (snap + 0.47 * tip) * Math.exp(-157 * t) + 0.41 * body * Math.exp(-72 * t)
      + 0.45 * snap * Math.min(1, pop * 2800) * Math.exp(-113 * pop)
    )
  }
}

export function synthesize(name) {
  const voice = voices[name]
  const samples = new Float64Array((voice.notes.at(-1)[0] + 45) * perMs)
  crack(samples, voice.seed)
  renderVoice(samples, voice)

  const bytes = Buffer.alloc(44 + samples.length * 2)
  bytes.write('RIFF')
  bytes.writeUInt32LE(bytes.length - 8, 4)
  bytes.write('WAVEfmt ', 8)
  bytes.writeUInt32LE(16, 16)
  bytes.writeUInt16LE(1, 20)
  bytes.writeUInt16LE(1, 22)
  bytes.writeUInt32LE(rate, 24)
  bytes.writeUInt32LE(rate * 2, 28)
  bytes.writeUInt16LE(2, 32)
  bytes.writeUInt16LE(16, 34)
  bytes.write('data', 36)
  bytes.writeUInt32LE(samples.length * 2, 40)
  // Soft limit the crack. A quiet reflection rounds off the vocal tail.
  for (let i = 0; i < samples.length; i++) {
    const mixed = samples[i] + 0.075 * (samples[i - perMs * 42] ?? 0)
    bytes.writeInt16LE(Math.round(28600 * Math.tanh(mixed)), 44 + 2 * i)
  }
  return bytes
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const name of Object.keys(voices)) {
    writeFileSync(new URL('../assets/' + name + '.wav', import.meta.url), synthesize(name))
  }
}
