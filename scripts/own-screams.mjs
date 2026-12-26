// Swap the rare screams for clips of your own. Reads any audio or video file
// that ffmpeg understands and writes to assets/local, which git ignores.
//
//   node scripts/own-screams.mjs clip.mp4              one clip for every loud part
//   node scripts/own-screams.mjs clip.mp4 0.6-2.6 4-6  or name the parts, in seconds
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { crack, encode, rate } from './synthesize.mjs'

const [file, ...parts] = process.argv.slice(2)
if (!file || parts.some(part => !/^[\d.]+-[\d.]+$/.test(part))) {
  console.error('Usage: node scripts/own-screams.mjs <audio or video file> [from-to in seconds ...]')
  process.exit(1)
}
const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vn', '-ac', '1', '-ar', String(rate), '-f', 'f32le', '-'],
  { maxBuffer: 2 ** 28 })
const sound = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))
const rms = part => Math.sqrt(part.reduce((sum, x) => sum + x * x, 0) / part.length)

// Loud stretches, joined across gaps shorter than 0.4 seconds.
function loudParts() {
  const step = 0.02, found = []
  for (let t = 0; (t + step) * rate <= sound.length; t += step) {
    if (rms(sound.subarray(t * rate, (t + step) * rate)) < 0.02) continue
    const last = found.at(-1)
    if (last && t - last[1] < 0.4) last[1] = t + step
    else found.push([t, t + step])
  }
  return found.filter(([from, to]) => to - from > 0.3)
}

const cuts = parts.length ? parts.map(part => part.split('-').map(Number)) : loudParts()
const folder = new URL('../assets/local/', import.meta.url)
mkdirSync(folder, { recursive: true })
cuts.forEach(([from, to], i) => {
  // The mouth stays open for 3.3 seconds at most. The whip cracks first.
  const lead = 0.05 * rate
  const voice = sound.slice(from * rate, Math.min(to, from + 3.2) * rate)
  const samples = new Float64Array(lead + voice.length + 0.045 * rate)
  crack(samples, 29 + 14 * i)
  const gain = 0.2 / rms(voice)
  voice.forEach((x, n) => {
    samples[lead + n] += gain * x * Math.min(1, n / (0.008 * rate), (voice.length - n) / (0.06 * rate))
  })
  const name = 'scream-' + (i + 1) + '.wav'
  writeFileSync(new URL(name, folder), encode(samples))
  console.log(name, from.toFixed(2) + '-' + to.toFixed(2) + ' s of the source,', Math.round(samples.length / rate * 1000) + ' ms')
})
if (!cuts.length) console.log('Nothing loud enough was found.')
