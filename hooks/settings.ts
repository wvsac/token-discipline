import type { EngineInterface } from 'claude-code'

export type Preferences = { enabled: boolean, muted: boolean, volume: number, key: string, call: boolean }
export const defaults: Preferences = { enabled: true, muted: false, volume: 35, key: 'w', call: true }

function isKey(value: unknown): value is string {
  // A digit could consume input at an empty prompt. Letters require band focus.
  return typeof value === 'string' && /^[a-z]$/.test(value)
}

function isVolume(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100
}

export function preferences(value: unknown): Preferences {
  const saved = (value && typeof value === 'object' ? value : {}) as Partial<Preferences>
  return {
    enabled: typeof saved.enabled === 'boolean' ? saved.enabled : defaults.enabled,
    muted: typeof saved.muted === 'boolean' ? saved.muted : defaults.muted,
    volume: isVolume(saved.volume) ? saved.volume : defaults.volume,
    key: isKey(saved.key) ? saved.key : defaults.key,
    call: typeof saved.call === 'boolean' ? saved.call : defaults.call,
  }
}

export function change(args: string, prefs: Preferences): Partial<Preferences> | undefined {
  switch (args) {
    case 'on': return { enabled: true }
    case 'off': return { enabled: false }
    case 'toggle': return { enabled: !prefs.enabled }
    case 'mute': return { muted: true }
    case 'unmute': return { muted: false }
    case 'call on': return { call: true }
    case 'call off': return { call: false }
  }
  const key = /^key +([a-z])$/.exec(args)?.[1]
  if (isKey(key)) return { key }
  const volume = Number(/^volume +(\d{1,3})$/.exec(args)?.[1])
  if (isVolume(volume)) return { volume }
}

// A store is shared across terminals. Retry just the changed preference.
export async function savePreferences($: EngineInterface, edit: Partial<Preferences>) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const held = await $.store.get('preferences', { isVersioned: true })
    const value = { ...preferences(held.value), ...edit }
    const saved = await $.store.set('preferences', value, { ifVersion: held.version })
    if (saved.isSet) return
  }
  throw new Error('Store still busy')
}
