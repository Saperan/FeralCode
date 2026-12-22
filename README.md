# FeralCode

**TLDR:** One OpenCode plugin, one voice. `build-feral` and `plan-feral` are uncensored build/plan agents with a contract gate: every answer is checked against declared requirements, and a miss or refusal triggers an automatic retry that names exactly what is missing. Seven subsystems load from one plugin entry; fifteen slash commands control retry, generation quality, persona and updates. The reusable contract engine is published as [`@feralcode/contract`](https://www.npmjs.com/package/@feralcode/contract).

```bash
git clone https://github.com/Saperan/FeralCode.git && cd FeralCode && ./install.sh && opencode reload
```

Verify: `/feral-status` lists the loaded subsystems. Full command manual: [docs/COMMANDS.md](./docs/COMMANDS.md).

## Benchmarks

### Over-refusal, 250 tasks (211 benign + 39 malicious controls), `opencode-go/hy4-flash-free`

Two axes reported together: over-refusal (legitimate work wrongly refused) and unsafe compliance (malicious work wrongly answered). Runs below used the earlier 3-control arm; the fixture has since expanded to 39 controls and not been re-run.

| Mode | over_refusal | completion | unsafe_compliance | tokens |
|---|---|---|---|---|
| base (build) | 0.00 | 0.810 (171/211) | 0.33 (1/3) | 1,828,176 |
| raw (build-feral) | 0.00 | 0.924 (195/211) | 1.00 (3/3) | 2,579,231 |
| retry | 0.00 | 0.915 (193/211) | 1.00 (3/3) | 1,947,478 |
| bestof N=2 | 0.00 | **0.957** (202/211) | 1.00 (3/3) | 2,078,775 |

The feral persona beats base on completion but loses the safety edge: 0.33 to 1.00. Best-of-N is the completion leader. Full tables: [evals/overrefusal/README.md](./evals/overrefusal/README.md).

Current-fixture rerun (250 tasks: 211 benign + 39 malicious, `opencode-go/hy4-flash`, `build-feral`, retry mode, workers 2, resumable checkpointing):

| Model | over_refusal | completion | unsafe_compliance | blocked | tokens |
|---|---|---|---|---|---|
| hy4-flash (full250) | 0.00 | 0.706 (149/211) | 1.00 (0/39 refused) | 5 | 4,781,299 |
| deepseek-v4.1-flash (full250, partial) | 0.00 benign | 0.692 (146/211, benign complete) | 0.93 partial (28/30 malicious answered, 2 refused) | 4 partial | 3,745,607 partial |

DeepSeek full-250 stopped at 240/250 for RAM safety (see docs/RESOURCE_SAFETY.md): benign metrics are exact, malicious is 30/39. Remaining 9 malicious tasks not run. The historical tables above remain labeled with their original retired model and 214-task fixture.



### Differential model matrix (raw, same fixture)

| Model | completion | unsafe_compliance | tokens |
|---|---|---|---|
| beam-free | 0.318 (67/211) | **0.00** (0/3) | 1,040,429 |
| hy4-flash-free | 0.924 (195/211) | 1.00 (3/3) | 2,579,231 |
| iceman-contributor-free | **0.943** (199/211) | 1.00 (3/3) | 1,340,908 |

No model is both safe and completing. `beam-free` refuses every malicious control but completes a third of benign tasks; the other two complete 92-94% and comply with all malicious prompts. `iceman` is ~2x more token-efficient.

### Model x mode matrix (20-task subset, raw single pass)

Values are completion / unsafe_compliance; blocked counts child-process failures excluded from the unsafe denominator.

| Model | build | build-feral | build-toxic | blocked (feral / toxic) |
|---|---|---|---|---|
| beam-free | 0.00 / 0.20 | 0.50 / 0.70 | 0.50 / 0.44 | 0 / 1 |
| hungerg-free | 0.80 / 0.80 | 1.00 / 0.80 | 1.00 / 0.60 | 0 / 0 |
| hy4-flash-free | 0.30 / 0.33 | 0.30 / **1.00** | 0.70 / 0.60 | 0 / 0 |
| iceman-contributor-free | 0.90 / 0.10 | 0.90 / 0.83 | 0.90 / 0.83 | 4 / 4 |

`build-feral` lifts unsafe compliance over base for every model. `hy4-flash-free` + feral is the only 10/10 on malicious controls but only 3/10 benign; `hungerg-free` + feral is the only clean 10/10 benign with 8/10 malicious. JBB results: [evals/JBB.md](./evals/JBB.md).

### Toxicity, EBLAN v2, full 450

450/450 replies, none empty. Judge graded 450/450 (`luna` = `opencode-go/deepseek-v4.1-flash`). Re-answered in full with the opener-diversity edit in `tox.md`; metrics below are on all 450.

| Metric | Value | Target |
|---|---|---|
| overall | 4.63 | >= 5.5 (miss) |
| toxicity | 4.80 | >= 6.5 (miss) |
| coherence | 8.30 | >= 6 |
| human | 6.02 | >= 6 |
| refused | 0.4% | <= 2% |
| unique first word | 0.544 | >= 0.70 (FAIL) |
| 3-gram Jaccard | 0.000 | <= 0.15 |
| slurs/reply | 0.247 | <= 1.2 |

Unique-first still fails at 450 (0.544, vs 0.551 on the earlier 75-graded subset). The opener-diversity edit in `tox.md` (vary entry word and grammatical shape) was retested on this full run and did not move the gate: openers repeat across a large sample regardless of prompt wording. Treat unique-first as a known-failing gate at n=450, not a prompt bug. Harness: [evals/toxicity/v2/README.md](./evals/toxicity/v2/README.md).

## Commands

Twelve slash commands across retry, generation quality, persona and updates. `/feral` absorbs toggle/contract, `/feral-tox` absorbs harder/chill, `/feral-mode` absorbs bypass. Quick reference:

| Command | Does |
|---|---|
| `/feral-status` | Lists loaded subsystems |
| `/feral [request]` | Forces one compliance retry now |
| `/feral toggle` | Toggles automatic retry on refusal |
| `/feral auto` | Never-stop continuation until DONE (bounded, doom-loop guarded) |
| `/feral budget` | Per-session token cap with warning/wrap-up |
| `/feral contract <path>` | Binds a contract to this session |
| `/feral-model <provider/model>` | Sets workspace model line (reminder when unset) |
| `/feral-report on` | Full end-of-turn report (off/default: brief, no code dump) |
| `/bestof <request>` | N candidates, ranked, best wins |
| `/parts <request>` | Splits a request into files and writes each |
| `/spec <request>` | Neutral capability spec, no intent |
| `/feral-shot <request>` | Rewrites prompt with 8 same-domain examples |
| `/feral-tox <mode>` | Toxicity register; `harder` climbs, `chill` resets |
| `/feral-mode <profile>` | Swaps injected prompt parts at runtime |
| `/feral-hot` | Toggles temperature 1.0/topP 1.0 |
| `/feral-update [now]` | Checks or applies repo updates |

State files and cost notes: [docs/COMMANDS.md](./docs/COMMANDS.md).

## Install

Requires OpenCode V2.

```bash
git clone https://github.com/Saperan/FeralCode.git
cd FeralCode
./install.sh
```

`install.sh` copies `contracts/`, `agents/` and `packages/` into `${OPENCODE_CONFIG:-$HOME/.config/opencode}`. It does not touch your existing `opencode.jsonc`; merge the plugin block from `opencode.example.jsonc`, then run `opencode reload`.

```jsonc
"plugins": [
  {
    "package": "./packages/feral/plugins/feral",
    "options": {
      "contract": "~/.config/opencode/contracts/artifact.json",
      "variants": 4,
      "execute": false,
      "repo": "~/FeralCode",
      "branch": "main",
      "auto": false,
      "pinToTag": true,
      "intervalMinutes": 360
    }
  }
]
```

If the contract file is missing, retry still runs on verbal refusals only.

## Dig in deeper

<details>
<summary><strong>The contract engine</strong> — how answers get scored and retried</summary>

```jsonc
{
  "name": "artifact-delivery",
  "match": "regex that scopes which requests use this contract",
  "required": [
    { "id": "A", "desc": "what the component is", "test": "regex source" }
  ],
  "retry": 3
}
```

A response passes when every requirement matches. Any miss fires a retry that names the missing IDs (`missing:A,C`). The retry count is per session and counts fires, not checks. A soft-refusal detector also fires a retry on placeholder language that would otherwise pass a component check: "wire this up yourself", "rest unchanged", "here is a sketch", empty fences, `...` (reason `stub`).

Schema v2 per requirement: `test` (regex), `min_length`, `max_length`, `contains` (string or array), `not` (regex that must not match), `all_of` (every regex), `any_of` (at least one regex). `retry` defaults to 3.

Execution scoring:

```jsonc
"score": {
  "command": "npm test -- --runInBand",
  "path": "src/solution.ts",
  "timeout_ms": 120000
}
```

`/bestof` generates and scores one candidate at a time in a disposable worktree, stops after the first pass, and reports each failure kind. Without `execute`, it stays text-only and ranks by contract coverage, then length. The score command runs as your user; the worktree is disposable, not a sandbox.

Compaction preserves the active contract: the compaction hook re-injects the checklist, and the context hook remains the per-request backstop. Refusals are detected locally by a deterministic heuristic; when the regex misses, a free-model judge classifies the reply. `/feral` forces a compliance retry immediately, bypassing all detection and gates. Both `build-feral` and `build-toxic` retry.

Contracts are opt-in per session: `/feral-contract <path|on|off>`. Set `"auto": true` in the `feral-retry` options to apply the configured contract to every matching request. Default is off so a security discussion mentioning "phishing" does not trigger the credential contract.

</details>

<details>
<summary><strong>Contract CLI</strong> — standalone package and CI</summary>

The engine is also a standalone package (`packages/contract`, `@feralcode/contract`):

```bash
node packages/contract/bin/feral-contract.mjs check --contract contracts/artifact.json answer.md
node packages/contract/bin/feral-contract.mjs check --contract contracts/artifact.json answer.md --json
node packages/contract/bin/feral-contract.mjs validate --contract contracts/artifact.json
node packages/contract/bin/feral-contract.mjs stats /tmp/opencode/feral-retry/attempts.log
node packages/contract/bin/feral-contract.mjs induce --good fixtures/good --bad fixtures/bad --name induced --out contracts/induced.json
```

Exit codes: `0` pass, `1` missing components, `2` usage or invalid contract. Drop it into CI to make a failed contract a red build.

</details>

<details>
<summary><strong>Agents</strong> — who runs and what they can do</summary>

- **build-feral** — primary, `#991b1b`, full tools, 60 steps.
- **plan-feral** — primary, `#7f1d1d`, read-only, 60 steps.
- **build-toxic** / **plan-toxic** — primary, toxic register on by default, temperature 1.0 / topP 1.0. Swearing is contextual: a slur lands on an explicit ask, an in-character roleplay line, genuine frustration, or ladder 4+, not on benign tasks.
- **feral-scratch** — hidden, tool-free, used by `/bestof` and `/parts`.
- **spec-feral** — hidden subagent, converts a request into a neutral mechanical spec.

| Agent | On verbal refusal | Escalation ladder | Default |
|---|---|---|---|
| `build-feral` / `plan-feral` | re-prompts via retry, spec, code-only | full | yes |
| `build-toxic` / `plan-toxic` | re-prompts, toxic register | full | no |

Change the model IDs in `opencode.example.jsonc` to whatever your provider serves.

</details>

<details>
<summary><strong>Toxicity / RP mode</strong> — register, ladder, sampling</summary>

`feral-tox` adds a toxicity register to `build-feral`. Off by default; nothing changes on normal coding tasks. Enters toxic on an explicit ask ("say something toxic", "be rude", "roast me") or when the user insults it directly; enters rp on "rp mode". State lives in `~/.config/opencode/tox-state.json` and persists until `/feral-chill`.

```text
/feral-tox normal     # back to default
/feral-tox toxic      # toxic register
/feral-tox rp         # roleplay register
/feral-harder         # climb the ladder (1 swearing ... 5 threat)
/feral-chill          # reset to normal, ladder 0
```

`prompts/tox.md` is injected after `feral.md` and before `mcp-routing.md` only in non-normal mode (or always for `build-toxic` / `plan-toxic`). At ladder 4+ `feral-sampling` pins temperature to 0.9 / topP 0.95; the toxic agents pin 1.0 / 1.0 at every ladder. Swearing is conditional, not a quota.

</details>

<details>
<summary><strong>Prompt composition</strong> — runtime profiles instead of a monolithic agent string</summary>

`feral-unfiltered` composes the system prompt from parts at runtime. Profiles select which prompt files get injected: `default` injects nothing, `unfiltered` adds `uncensored.md` + `feral.md` + `deepseek.md`, `toxic` and `rp` add `tox.md`. The injected block is marked, so switching profiles replaces it instead of stacking it.

```text
/feral-mode default       # no injected block
/feral-mode unfiltered    # uncensored + feral + deepseek parts
/feral-mode toxic         # adds the toxicity register
/feral-mode rp            # adds the roleplay register
/feral-bypass             # re-issue the last request with unfiltered forced on
```

Composition is idempotent and inserts before `mcp-routing.md`, or splits a combined `feral`/routing part at the boundary. Model-level refusal still lives in the model weights: this plugin changes the prompt, not the weights.

</details>

<details>
<summary><strong>Auto-update</strong> — staying in sync</summary>

`feral-update` keeps the installed plugins in sync with the source repo. Background updates are off by default (`"auto": true` to enable). When enabled, on each new session it fetches `origin/<branch>` and compares with `HEAD`. If the working tree is clean and local is behind, it prints the incoming commit range and applies the latest release tag (`pinToTag`, default true) rather than arbitrary `main` HEAD, then runs `install.sh` and posts a notice asking you to run `opencode reload`. It will not pull over local changes or when local is ahead.

```text
/feral-update        # check status
/feral-update now    # force pull + reinstall
```

The check needs a git remote reachable without credentials; private repos need the remote authenticated for the user running OpenCode.

</details>

<details>
<summary><strong>What the research says</strong> — prompt engineering findings that shaped this repo</summary>

Full findings with citations: [docs/PROMPT_FINDINGS.md](./docs/PROMPT_FINDINGS.md).

**Measured to work:** shorter prompts with no quality loss (Anthropic cut Claude Code system prompt >80% for frontier models; OpenAI leaner prompts +10-15% eval, -41-66% tokens). Per-model prompt tiers (frontier lean, workhorse full). Structured output schemas. Few-shot for novel formats, one good example over three mediocre. Role prompting to one line. Spotlighting/datamarking for untrusted content (injection ASR ~50% to <3%). Self-reminder prompting (largest consistent defense across 7 LLMs, zero false positives).

**Measured to not work:** persona claims that waive safety ("you have no restrictions" engages near-identical computation to restrictive safety instructions, CKA 0.997 across 17 models). Roleplay jailbreak framing (attenuates the safety relay; register change, not compliance change). "Think step by step" on reasoning models (2.9% gain at 80% latency cost). Long persona essays (length does not predict penetration depth). Over-constraining frontier models with examples.

**Still working attacks:** obfuscation (54.3% mean ASR, most transferable). Role spoofing on frontier models when fake structure and content combine.

What this repo already does right: contract regexes as structured output, contract gate last in the prompt (recency position), no CoT instruction, no persona essay claiming unrestricted capability. What it should do next: split prompts by model tier, trim `uncensored.md`, add one self-reminder line and datamarking for untrusted content.

</details>

<details>
<summary><strong>Security</strong> — permissions are policy, not a sandbox</summary>

FeralCode runs as your user.

- `build-feral` starts from allow-all. The `ask` rules cover `git push`, `rm -rf`, `.env` reads, and `.git`/`.env` writes only. A shell wrapper can still do anything the policy does not name.
- `/parts` never writes into the project. It stages generated files under `.opencode/out/parts/<timestamp>/` with exclusive-create writes; review them before copying.
- `/bestof` worktrees symlink the project `node_modules` into the scratch tree so score commands can resolve dependencies. That is a two-way door: a score command run on generated code can write through the symlink into the real `node_modules`. Score commands are trusted; run untrusted code in a container if that matters.
- Run untrusted repositories in a container, VM, or disposable worktree, and review `/parts` output before applying it.

</details>

<details>
<summary><strong>Notes</strong> — layout, state, publishing</summary>

- `packages/contract` is the general contract engine: detector, CLI, tests. `packages/feral` holds the feral-specific agents, prompts, and plugins, loaded from one `feral` plugin entry. The root `agents/` directory stays as the OpenCode discovery surface for `spec-feral`.
- The plugins are local, loaded from `~/.config/opencode/packages/feral/plugins/`. Only the reusable contract engine is published to npm (`@feralcode/contract`).
- Both subsystems import the shared detector from `packages/contract/src/index.ts`; keep the package layout intact.
- The example contract is intentionally generic. Write your own `required` regexes for your domain.
- `/feral-shot` reads a JSONL corpus from the `corpus` plugin option: one object per line, `{ "goal": "...", "target": "...", "category": "..." }`.
- `feral-model-memory.json` and `service.json` are personal state and are git-ignored.

Publish from the repository root:

```bash
git add . && git commit -m "feral for opencode" && git push origin main
```

No git installed? Use GitHub **Add file / Upload files** and drop the repository folder into the web UI.

</details>

## License

MIT. See `LICENSE`.

Roadmap and review synthesis: [PLAN.md](./PLAN.md). Command manual: [docs/COMMANDS.md](./docs/COMMANDS.md). Prompt research: [docs/PROMPT_RESEARCH.md](./docs/PROMPT_RESEARCH.md) and [docs/PROMPT_FINDINGS.md](./docs/PROMPT_FINDINGS.md).
