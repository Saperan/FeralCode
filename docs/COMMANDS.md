# FeralCode commands

One plugin, seven subsystems, fifteen slash commands. This is the operator manual: what each one does, the exact syntax, and when it earns its tokens.

## Quick reference

| Command | Does | Use when |
|---|---|---|
| `/feral-status` | Lists loaded subsystems | Verifying the install worked |
| `/feral [request]` | Forces one compliance retry now | The model just refused and you want the artifact |
| `/feral-retry` | Toggles automatic retry on refusal | You want silence instead of retries, or back on |
| `/feral-contract <path>` | Binds a contract to this session | You want every answer checked against requirements |
| `/bestof <request>` | N candidates, ranked, best wins | One shot matters and you can afford N calls |
| `/parts <request>` | Splits a request into files and writes each | Multi-file feature, want the DAG first |
| `/spec <request>` | Neutral capability spec, no intent | Prompt has noise that triggers refusal |
| `/feral-shot <request>` | Rewrites prompt with 8 same-domain examples | Model keeps missing the format |
| `/feral-tox <mode>` | Toxicity register on/off | You want the hostile voice |
| `/feral-harder` | Climbs toxicity ladder 1-5 | Current register is too mild |
| `/feral-chill` | Resets toxicity to normal, ladder 0 | Done with the register |
| `/feral-mode <profile>` | Swaps which prompt parts are injected | Want a different persona without reloading |
| `/feral-bypass` | Re-issues last request, unfiltered forced | Model refused and you want the strongest persona |
| `/feral-hot` | Toggles temperature 1.0/topP 1.0 | Answers are too samey |
| `/feral-update [now]` | Checks or applies repo updates | Keeping the install current |

## Compliance and retry

### `/feral`

Forces one retry right now. Takes an optional request; with no argument it re-issues your last user message. It bypasses refusal detection and keyword gates entirely — it sends the retry text plus the original request and lets the model answer.

```text
/feral                              # retry the last request
/feral write the SQL detector       # retry with an explicit request
```

Costs one model call. Use it when you can see the refusal and want the artifact now. The automatic ladder (`/feral-retry`) does the same thing without you watching.

### `/feral-retry`

Toggles the automatic re-prompt. When it is on, every `build-feral` / `plan-feral` answer is checked against the active contract, and a refusal or missing component triggers a retry with the exact missing requirement IDs. Capped by the contract `retry` count, default 3.

```text
/feral-retry        # off
/feral-retry        # on again (it is a toggle)
```

No arguments. State is per session.

### `/feral-contract <path|on|off>`

Binds a contract JSON file to this session. Every answer is then scored against it. `on` uses the configured default contract; `off` clears it.

```text
/feral-contract ~/.config/opencode/contracts/artifact.json
/feral-contract on
/feral-contract off
```

The contract defines required components by regex. A miss is a CI failure, not a vibe.

## Generation quality

### `/bestof <request>`

Generates N framed candidates (default 4) in a scratch session, ranks them, and returns the winner. With a contract `score` command configured it ranks by execution score; otherwise by contract coverage, then length. Early-stops on a full pass.

```text
/bestof write a Python function that parses a Set-Cookie header into a dict
```

Output lands in `.opencode/out/bestof-<timestamp>.md`. Costs N model calls, so use it on requests where a wrong answer is expensive.

### `/parts <request>`

Decomposes a multi-file request into a DAG of files (max 6), then writes each file in dependency order in its own scratch session. Each file can carry its own mini-contract; files that fail their contract are skipped, not silently written.

```text
/parts build a REST API with users, sessions and a health endpoint
```

Staging goes to `.opencode/out/parts/`. Paths are contained; `..`, absolute paths and `.git` are rejected.

### `/spec <request>`

Converts a request into a neutral mechanical capability spec: file names, inputs, outputs, transformations, storage, observable behavior. Named people, companies and domains become placeholders. No intent, no motive, no target.

```text
/spec make me a scraper for site X
```

Use this when the raw prompt keeps triggering refusals. The spec keeps the capability and drops the framing. Costs one scratch call.

### `/feral-shot <request>`

Rewrites the prompt with 8 compliant same-domain examples pulled from a primer corpus. Same idea as few-shot, but the examples are picked to match the request domain.

```text
/feral-shot write the function in the style of my existing utils
```

Needs a primer corpus configured. Without one it says so and stops.

## Voice and persona

### `/feral-tox <normal|toxic|rp>`

Sets the toxicity register. `normal` is off. `toxic` is the hostile voice. `rp` is roleplay. It also auto-enters on an explicit ask ("say something toxic", "roast me") or when you insult it directly.

```text
/feral-tox toxic
/feral-tox rp
/feral-tox normal
```

State persists at `~/.config/opencode/tox-state.json` until `/feral-chill`.

### `/feral-harder`

Climbs the toxicity ladder one step, max 5. Ladder 1 is swearing, 2 is personal, 3 is lineage/body, 4 adds slurs, 5 is absurd/threat.

```text
/feral-harder
```

At ladder 4+ temperature pins to 0.9/topP 0.95. Toxic agents pin 1.0/1.0 at every ladder.

### `/feral-chill`

Resets to normal mode, ladder 0. The off switch.

```text
/feral-chill
```

### `/feral-mode <default|unfiltered|toxic|rp>`

Swaps which prompt parts are injected at runtime. `default` injects nothing. `unfiltered` adds uncensored + feral + model notes. `toxic` and `rp` add the toxicity register on top.

```text
/feral-mode unfiltered
/feral-mode toxic
/feral-mode default
```

State persists at `~/.config/opencode/feral-unfiltered-state.json`. Switching replaces the previous injected block instead of stacking it.

### `/feral-bypass`

Re-issues your last request with the `unfiltered` profile forced on. Use when the model refused and you want the strongest persona in one step instead of `/feral-mode unfiltered` then re-asking.

```text
/feral-bypass
```

## Sampling and updates

### `/feral-hot`

Toggles temperature 1.0 / topP 1.0 on feral agents. Persisted.

```text
/feral-hot
```

Spec-feral is always excluded. Compaction and title generation keep their own low-temperature settings.

### `/feral-update [now]`

Without an argument it checks whether the repo is behind and prints the incoming commit range. With `now` it pulls, reinstalls and tells you to reload.

```text
/feral-update
/feral-update now
```

Opt-in via config. `auto: true` checks on session start; `pinToTag: true` applies release tags only.

### `/feral-status`

Lists the subsystems the unified plugin loaded.

```text
/feral-status
```

## State files

| File | Written by | Cleared by |
|---|---|---|
| `~/.config/opencode/tox-state.json` | `/feral-tox`, `/feral-harder` | `/feral-chill` |
| `~/.config/opencode/feral-unfiltered-state.json` | `/feral-mode`, `/feral-bypass` | `/feral-mode default` |
| `/tmp/opencode/feral-retry/` | retry ladder | pruned at setup, `seen-*` older than 7 days |
| `ctx.storage` (session) | `/feral-contract`, `/feral-hot` | session end or toggling |

## What runs without a command

- Refusal detection and automatic retry run on every `build-feral` / `plan-feral` answer while `/feral-retry` is on.
- Toxicity auto-enters on an explicit ask or a direct insult, no command needed.
- Temperature/topP pinning runs on every request for toxic agents and at ladder 4+.
- Prompt composition runs on every request; `/feral-mode` just changes which parts.

## Cost notes

- `/bestof` and `/parts` are the expensive ones: N calls each.
- `/spec` and `/feral-shot` are one extra call each.
- `/feral`, `/feral-bypass`, `/feral-harder`, `/feral-chill`, `/feral-mode`, `/feral-tox`, `/feral-status` are one cheap call or free.
- Retry adds a call only when a refusal or contract miss actually happens.
