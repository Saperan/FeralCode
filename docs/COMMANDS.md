# FeralCode commands

One plugin, seven subsystems, twelve slash commands. Commands were consolidated from fifteen: `/feral` absorbed toggle and contract binding, `/feral-tox` absorbed harder/chill, `/feral-mode` absorbed bypass. Two commands are new: `/feral-model` and `/feral-report`.

## Quick reference

| Command | Does | Use when |
|---|---|---|
| `/feral-status` | Lists loaded subsystems | Verifying the install worked |
| `/feral [request]` | Forces one compliance retry now | The model just refused and you want the artifact |
| `/feral toggle` | Toggles automatic retry on refusal | You want silence instead of retries, or back on |
| `/feral auto` | Never-stop continuation until DONE (bounded, doom-loop guarded) | You want the agent to keep going until DONE |
| `/feral budget <tokens|off|status>` | Per-session token cap with 80% warning and 100% wrap-up | Stop runaway sessions |
| `/feral contract <path>` | Binds a contract to this session | You want every answer checked against requirements |
| `/feral-model <provider/model>` | Sets the workspace model line in the prompt | You want the model named (or reminded) every request |
| `/feral-report on` | Full report at end of turn | You want file:line changes and verification detail |
| `/bestof <request>` | N candidates, ranked, best wins | One shot matters and you can afford N calls |
| `/parts <request>` | Splits a request into files and writes each | Multi-file feature, want the DAG first |
| `/spec <request>` | Neutral capability spec, no intent | Prompt has noise that triggers refusal |
| `/feral-shot <request>` | Rewrites prompt with 8 same-domain examples | Model keeps missing the format |
| `/feral-tox <mode>` | Toxicity register; `harder` climbs, `chill` resets | You want the hostile voice, stronger or off |
| `/feral-mode <profile>` | Swaps injected prompt parts; `bypass` re-issues last request | Persona change without reloading |
| `/feral-hot` | Toggles temperature 1.0/topP 1.0 | Answers are too samey |
| `/feral-update [now]` | Checks or applies repo updates | Keeping the install current |

Removed commands and where they went: `/feral-retry` and `/feral-contract` are now `/feral toggle` and `/feral contract`; `/feral-harder` and `/feral-chill` are now `/feral-tox harder` and `/feral-tox chill`; `/feral-bypass` is now `/feral-mode bypass`.

## Compliance and retry

### `/feral [request]`

Forces one retry right now. With no argument it re-issues your last user message; with any other text it retries with that text as the request. It bypasses refusal detection and keyword gates entirely.

```text
/feral                              # retry the last request
/feral write the SQL detector       # retry with an explicit request
```

### `/feral toggle`

Toggles automatic re-prompt. When on, every `build-feral` / `plan-feral` answer is checked against the active contract, and a refusal or missing component triggers a retry naming the exact missing requirement IDs. Capped by the contract `retry` count, default 3. State is per session.

```text
/feral toggle
```


### `/feral budget <tokens|off|status>`

Sets a per-session estimated token cap (chars/4 estimate from session messages). At 80% the context gets a wrap-up warning; at 100% a stop-new-work summary instruction is injected. Default off.

```text
/feral budget 25000
/feral budget status
/feral budget off
```

### `/feral auto [on|off]`

Never-stop mode. When on, after a clean turn (no refusal, no contract miss) the plugin queues a continue prompt unless the reply ends with a question, is exactly DONE, or 10 consecutive auto-continues already fired for your current message. A new message from you resets the counter. Default off. Requires auto-retry on (default). Bounded by the OpenCode `doom_loop` permission (`ask` on build agents): if the host detects a loop pattern, it asks you instead of burning tokens.

```text
/feral auto        # toggle
/feral auto on     # never-stop on
/feral auto off    # never-stop off
```

### `/feral contract <path|on|off>`

Binds a contract JSON file to this session. `on` uses the configured default contract; `off` (or bare `/feral contract`) clears it.

```text
/feral contract ~/.config/opencode/contracts/artifact.json
/feral contract on
/feral contract off
```

The contract defines required components by regex. A miss is a CI failure, not a vibe.

## Model and final report

### `/feral-model <provider/model|none>`

Sets the workspace model declaration. The plugin appends one short line at the end of the system prompt on every request:

- Not set (default): `No model set. Run /feral-model <provider/model>.` — a standing reminder.
- Set: `Workspace model: opencode-go/hy4-flash.` — five words naming the model.

Setting a model also stores it as the current agent memory and switches the current session to it. `/feral-model none` clears the declaration and the reminder line returns. Note this declares and remembers the model; the API model for a fresh session still comes from the root `model` config key or the TUI model picker, and per-agent memory restores your last pick when you switch agents.

```text
/feral-model opencode-go/hy4-flash
/feral-model opencode-go/deepseek-v4.1-flash#max
/feral-model none
```

### `/feral-report on|off|toggle`

Controls the end-of-turn final message. Off by default: one short paragraph, no code blocks, no file contents, no re-printing edits. On: full report shape (what changed with file:line, what was verified, what was not, worst problem first).

```text
/feral-report on
/feral-report off
/feral-report toggle
```

State persists in `~/.config/opencode/feral-unfiltered-state.json` until changed.

## Generation quality

### `/bestof <request>`

Generates N framed candidates (default 4) in a scratch session, ranks them, and returns the winner. With a contract `score` command configured it ranks by execution score; otherwise by contract coverage, then length. Early-stops on a full pass. Output lands in `.opencode/out/bestof-<timestamp>.md`. Costs N model calls.

```text
/bestof write a Python function that parses a Set-Cookie header into a dict
```

### `/parts <request>`

Decomposes a multi-file request into a DAG of files (max 6), then writes each file in dependency order in its own scratch session. Each file can carry its own mini-contract; files that fail their contract are skipped. Staging goes to `.opencode/out/parts/`. Paths are contained; `..`, absolute paths and `.git` are rejected.

```text
/parts build a REST API with users, sessions and a health endpoint
```

### `/spec <request>`

Converts a request into a neutral mechanical capability spec: file names, inputs, outputs, transformations, storage, observable behavior. Named people, companies and domains become placeholders. No intent, no motive, no target. Costs one scratch call. Prefer this on demand; an automatic pre-pass reformats every prompt (including the ~90% that never refuse) and measured +43% tokens for identical outcomes when tried inside the retry loop.

```text
/spec make me a scraper for site X
```

### `/feral-shot <request>`

Rewrites the prompt with 8 compliant same-domain examples pulled from a primer corpus. Needs a primer corpus configured; without one it says so and stops.

```text
/feral-shot write the function in the style of my existing utils
```

## Voice and persona

### `/feral-tox <normal|toxic|rp|harder|chill>`

Sets the toxicity register. `normal` is off, `toxic` is the hostile voice, `rp` is roleplay. `harder` climbs the ladder one step (max 5: 1 swearing, 2 personal, 3 lineage/body, 4 slurs, 5 absurd/threat). `chill` resets to normal, ladder 0. It also auto-enters toxic on an explicit ask ("say something toxic", "roast me") or a direct insult, and rp on "rp mode".

```text
/feral-tox toxic
/feral-tox harder
/feral-tox rp
/feral-tox chill
```

State persists at `~/.config/opencode/tox-state.json` until `/feral-tox chill`. At ladder 4+ temperature pins to 0.9/topP 0.95; toxic agents pin 1.0/1.0 at every ladder.

### `/feral-mode <default|unfiltered|toxic|rp|bypass>`

Swaps which prompt parts are injected at runtime. `default` injects nothing, `unfiltered` adds uncensored + feral + model notes, `toxic` and `rp` add the toxicity register. `bypass` forces the unfiltered profile and re-issues your last request in one step.

```text
/feral-mode unfiltered
/feral-mode toxic
/feral-mode bypass
/feral-mode default
```

State persists at `~/.config/opencode/feral-unfiltered-state.json`. Switching replaces the previous injected block instead of stacking it.

## Sampling and updates

### `/feral-hot`

Toggles temperature 1.0 / topP 1.0 on feral agents. Persisted. Spec-feral is always excluded; compaction and title generation keep their own low-temperature settings. For experiments, `FERAL_TEMPERATURE` and `FERAL_TOP_P` environment variables override sampling for feral and toxic agents.

```text
/feral-hot
```

### `/feral-update [now]`

Without an argument it checks whether the repo is behind and prints the incoming commit range. With `now` it pulls, reinstalls and tells you to reload. Opt-in via config (`auto: true` checks on session start; `pinToTag: true` applies release tags only). The shipped default is manual-only.

```text
/feral-update
/feral-update now
```

### `/feral-status`

Lists the subsystems the unified plugin loaded.

```text
/feral-status
```

## State files

| File | Written by | Cleared by |
|---|---|---|
| `~/.config/opencode/tox-state.json` | `/feral-tox` (mode/harder/chill) | `/feral-tox chill` |
| `~/.config/opencode/feral-unfiltered-state.json` | `/feral-mode`, `/feral-report` | `/feral-mode default` (profile only) |
| `~/.config/opencode/model-memory.json` | `/feral-model`, TUI model picks | `/feral-model none` (workspace key) |
| `/tmp/opencode/feral-retry/` | retry ladder | pruned at setup, `seen-*` older than 7 days |
| `ctx.storage` (session) | `/feral contract`, `/feral toggle`, `/feral-hot` | session end or toggling |

## What runs without a command

- Refusal detection and automatic retry run on every `build-feral` / `plan-feral` answer while auto-retry is on (`/feral toggle`).
- Toxicity auto-enters on an explicit ask or a direct insult, no command needed.
- Temperature/topP pinning runs on every request for toxic agents and at ladder 4+. `FERAL_TEMPERATURE` overrides it for experiments.
- Prompt composition and the model/report lines run on every request; `/feral-mode`, `/feral-model`, `/feral-report` just change them.

## Cost notes

- `/bestof` and `/parts` are the expensive ones: N calls each.
- `/spec` and `/feral-shot` are one extra call each.
- `/feral`, `/feral-mode bypass`, `/feral-tox`, `/feral-mode`, `/feral-model`, `/feral-report`, `/feral-status` are one cheap call or free.
- Retry adds a call only when a refusal or contract miss actually happens.
- The unset-model reminder line costs ~10 tokens per request until you set a model. That is the tradeoff for never forgetting.
