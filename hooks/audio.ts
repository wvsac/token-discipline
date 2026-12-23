import type { EngineInterface } from 'claude-code'
import type { Voice } from './animation.ts'

// All clips start at the crack. A single playback call keeps the voice and
// transient together, even on a desktop with high output latency.
export async function play($: EngineInterface, voice: Voice, volume: number, current: () => boolean) {
  if (!volume) return
  // A workspace can attach or detach after startup.
  const { platform, isHosted, isWorkspaceRemote } = await $.session.info()
  if (isHosted || isWorkspaceRemote || !current()) return
  const gain = volume / 100
  const asset = 'assets/' + voice + '.wav'
  if (platform === 'macos') {
    await $.audio.play({ asset }, { gain })
    return
  }
  if (platform !== 'linux') return

  // Linux terminals skip $.audio.play. Never use a shell, inherit the TTY,
  // change the system volume or look up a player in a project's PATH.
  const path = $.plugin.root + '/' + asset
  // PulseAudio expresses amplitude on a cubic scale.
  const choices = [
    ['/usr/bin/pw-play', '--volume=' + gain, path],
    ['/usr/bin/paplay', '--volume=' + Math.round(Math.cbrt(gain) * 65536), '--latency-msec=40', path],
  ]
  for (const argv of choices) {
    if (!current()) return
    try {
      const result = await $.process.run(argv, { timeoutMs: 1800, env: { LC_ALL: 'C' } })
      if (result.exitCode === 0) return
    } catch {
      // An absent executable can reject instead of returning a status.
    }
  }
  throw new Error('No working Linux audio player')
}
