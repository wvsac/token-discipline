<sub><strong>Disclaimer.</strong> Token Discipline is an independent, unofficial mod for Claude Code, made for entertainment only. Anthropic has no affiliation with the project and does not sponsor or endorse it. The joke is about expecting Claude to finish a task the moment a user sends a prompt. The mod is not intended to mock, disparage or harm Anthropic, its employees or its products or services. All animations and sound effects are purely cosmetic and do not alter user prompts or interfere with Claude Code’s operation.</sub>

# Token Discipline

A tiny Claude Code pet that copies your typing, celebrates finished tasks and panics when you reach for the whip.

![The mascot types, flips at the crack of the whip and dances.](assets/preview.gif)

## Install

```sh
git clone https://github.com/wvsac/token-discipline.git \
  "${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills/token-discipline"
```

## Update

```sh
git -C "${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills/token-discipline" pull --ff-only
```

Restart Claude Code to load the update.

## Controls

| Action | In Claude Code |
| --- | --- |
| Enable mouse controls | `/tui fullscreen` |
| Crack the whip | Click the mascot or type `/whip` |
| Mute or unmute | `/whip mute` · `/whip unmute` |
| Set volume (0–100) | `/whip volume 25` |
| Hide or show | `/whip off` · `/whip on` |
| Check settings | `/whip status` |
| List commands | `/whip help` |
