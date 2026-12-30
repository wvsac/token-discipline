<sub><strong>Disclaimer.</strong> Token Discipline is an independent, unofficial mod for Claude Code, made for entertainment only. Anthropic has no affiliation with the project and does not sponsor or endorse it. The joke is about expecting Claude to finish a task the moment a user sends a prompt. The mod is not intended to mock, disparage or harm Anthropic, its employees or its products or services. All animations and sound effects are purely cosmetic and do not alter user prompts or interfere with Claude Code’s operation.</sub>

# Token Discipline

A tiny Claude Code pet that copies your typing, celebrates finished tasks, panics when you reach for the whip and forgives you for a cookie.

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
| Hand out a cookie | Right-click the mascot or type `/cookie` |
| Pet the mascot | Move the pointer back and forth over it |
| Carry or throw it | Press, drag it anywhere over the conversation and let go, in full swing if you like |
| Catch it | Press on the mascot while it is in the air |
| Mute or unmute | `/whip mute` · `/whip unmute` |
| Set volume (0–100) | `/whip volume 25` |
| Stop or resume the “yoo-hoo” | `/whip call off` · `/whip call on` |
| Hide or show | `/whip off` · `/whip on` |
| Check settings | `/whip status` |
| List commands | `/whip help` |

![The mascot is carried over the text of a conversation, thrown, turns a somersault, lands with an “OOF!” and walks home.](assets/throw.gif)

## At work

![The mascot reads a long printout, draws a plan, searches a haystack with a lens, digs through files, stamps crates, types on an old typewriter and loses its memory.](assets/work.gif)

It works along with Claude, and every kind of work has several scenes that take turns.

- Your request is read on the screen or from a long printout, with glasses on.
- Thinking takes a paw on the chin or a blackboard with a plan.
- Writing happens at the desk and now and then on an old typewriter.
- While a tool runs, it puts on a hard hat, searches a haystack with a lens, digs through files or stamps crates.
- Calls to MCP servers go through an old telephone, and it asks for every server by name.
- Another message in the middle of the work goes into its tray. The pile grows until Claude takes it up.
- Once Claude has worked on something for ten minutes, not counting the time it waited for you, there is a ribbon and confetti at the end.

## Moments

![The mascot comes in with a hat and a coffee, puts a note into its tray, runs through a finish line, becomes Einstein and then a know-it-all, and takes its brain out.](assets/moments.gif)

- Switch the model with `/model` and it has another mind for a few seconds. Fable turns it into Einstein and Opus into a know-it-all with a mortarboard. On the way down to Sonnet it takes its brain out, and with Haiku the head is empty. Then it goes back to what it was doing.
- On weekday mornings the first session of the day opens with a hat, a yawn and a coffee.
- On weekdays between five and six it tries to slip out of the office, once a day. A key or a click catches it on the stairs or calls it back from home.

## Reactions

![The mascot reads, thinks, phones Figma and works in a hard hat, purrs, bursts after one cookie too many and arrives anew in a box, goes on strike, watches cat videos and begs for tokens.](assets/play.gif)

- When Claude Code starts, it climbs out from behind the prompt, looks around and waves.
- When Claude finishes or needs an answer while you are in another window, it calls “yoo-hoo” once and reports when you are back.
- About one crack in fifteen ends in a long scream. A crack over a cookie or in the middle of petting always does. To use screams of your own, run `node scripts/own-screams.mjs clip.mp4` (needs ffmpeg). They stay in `assets/local`, which git ignores.
- Six cracks in a row start a strike. A cookie, some petting or a quiet moment ends it.
- Cookies make it fatter. The fourth in a row gets a groan, and the fifth is one too many. The mascot swells up, bursts and comes back from somewhere. With time to digest them it can eat as many as you like.
- Leave the window for a few seconds and the cat videos come on. Come back and it was working all along.
- Every subagent sends a helper on stage, up to four of them.
- Once a usage limit is 85% spent, it sometimes puts on an old hat and begs for tokens. When the limit resets, it celebrates.
- `/clear` wipes its memory. It takes a moment to remember you.
- Compaction puts it under a press.
- A few seconds of brisk typing set the keyboard on fire, a held Backspace brings out the eraser and a paste arrives in a crate.
- Press Esc to see it freeze.
- Left alone, it finds something to do. It fishes for bugs, explains them to a rubber duck, builds towers, sings and naps. Every skit gets its turn before any comes round again.

Petting, dragging and right-clicking work in fullscreen only, and everything moves more smoothly there. When a line of text ends right where it stands, it goes down behind the prompt and leaves the line readable. Where that doesn’t help it stands in front, and so it does for every short scene. The cat videos and the call need a terminal that reports focus.

## Privacy

The mascot reacts to events and to the rhythm of your typing. It never reads your prompts or Claude’s answers, and it sends nothing anywhere. On this computer it keeps your `/whip` settings and the days of its last morning and its last escape.

What Claude is doing it knows from two lines on the screen:

- The spinner line tells thinking, writing and running a tool apart. It doesn’t say which tool, so a detective with a lens doesn’t mean that Claude is searching for something.
- The line “Calling …” tells that an MCP call is under way and to which server, so the mascot can ask for it by name. Claude Code hands over the requests and replies behind that line as well, and the mod leaves them unread.
