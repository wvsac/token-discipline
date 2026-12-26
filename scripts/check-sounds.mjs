// Offline verification only. No audio device or Claude Code installation needed.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { synthesize } from './synthesize.mjs'
import { SCREAMS, VOICES } from '../hooks/animation.ts'

const bursts = { yelp: 2, squeal: 3, holler: 2, hiccup: 4, boing: 2, yoohoo: 2, shriek: 3, wail: 1, howl: 4 }
const cracks = new Set()
for (const name of [...VOICES, 'yoohoo', ...SCREAMS.map(clip => clip.voice)]) {
  const wav = readFileSync(new URL('../assets/' + name + '.wav', import.meta.url))
  const expected = synthesize(name)
  assert.equal(wav.length, expected.length, name)
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
  assert.equal(wav.readUInt32LE(4), wav.length - 8)
  assert.equal(wav.toString('ascii', 8, 16), 'WAVEfmt ')
  assert.equal(wav.readUInt32LE(16), 16)
  assert.equal(wav.readUInt16LE(20), 1) // PCM
  assert.equal(wav.readUInt16LE(22), 1) // mono
  assert.equal(wav.readUInt32LE(24), 24000)
  assert.equal(wav.readUInt32LE(28), 48000)
  assert.equal(wav.readUInt16LE(32), 2)
  assert.equal(wav.readUInt16LE(34), 16)
  assert.equal(wav.toString('ascii', 36, 40), 'data')
  assert.equal(wav.readUInt32LE(40), wav.length - 44)

  const pcm = []
  for (let i = 44; i < wav.length; i += 2) {
    const sample = wav.readInt16LE(i)
    // Allow a one-unit rounding difference between platform math libraries.
    assert.ok(Math.abs(sample - expected.readInt16LE(i)) <= 1, name + ' needs regeneration')
    pcm.push(sample / 32768)
  }
  const ms = pcm.length / 24
  function rms(start, end) {
    const part = pcm.slice(start * 24, end * 24)
    return Math.sqrt(part.reduce((sum, n) => sum + n * n, 0) / part.length)
  }
  // The animation goes by the length on record to know when to close its mouth.
  const scream = SCREAMS.find(clip => clip.voice === name)
  assert.ok(scream ? ms === scream.ms : ms >= 300 && ms <= 850, name + ' duration')
  assert.ok(pcm.every(x => Math.abs(x) < 0.9), name + ' overload')
  assert.ok(name === 'yoohoo' ? rms(0, 1) < 0.02 : rms(0, 1) > 0.2, name + ' crack')
  assert.ok(rms(100, ms) > 0.05, name + ' missing voice')
  assert.ok(rms(ms - 2, ms) === 0, name + ' abrupt end')
  // Quiet gaps between the vowel bursts must survive the slapback echo.
  let heard = 0, sounding = false
  for (let t = 50; t <= ms - 10; t += 10) {
    const level = rms(t, t + 10)
    if (!sounding && level > 0.1) { sounding = true; heard++ }
    if (level < 0.04) sounding = false
  }
  assert.equal(heard, bursts[name], name + ' rhythm')
  cracks.add(wav.subarray(44, 44 + 48 * 20).toString('base64'))
  console.log(name + '.wav passed (' + ms + ' ms)')
}
assert.equal(cracks.size, Object.keys(bursts).length, 'Every clip should have a different crack')
