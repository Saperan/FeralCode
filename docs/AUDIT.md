# FeralCode audit

Audit date: 2026-12-10. Scope: whole repo checked against session history (unified plugin, bounded removal, temperature sweep, DeepSeek refusal runs, subset10 baseline, README restyle). Severity order: data loss > correctness > security > performance > docs/hygiene. Tests at audit time: 76 pass, 0 fail locally.

## Verdict

The core works and the recent direction is right (one plugin entry, retry by default, local refusal detection). The present issues are not sabotage or missing features; they are destructive harness defaults, retired-model defaults that make benchmarks unreproducible, a contested temperature path that invalidates experiments, unmeasured prompt token cost, and one test that breaks CI on any machine except this one.

## P0 — data loss and broken defaults

| # | Issue | Evidence | Fix |
|---|---|---|---|
| P0-1 | Toxicity runner deletes reply/score caches on every run. The 450-reply cache (hours of work, one PC crash to produce) is one run.sh away from gone. | `evals/toxicity/v2/run.sh:27-28` | Delete only behind an explicit `--fresh` flag. Default run resumes from cache, which is already id-keyed. |
| P0-2 | Default workers = 4 everywhere. Four workers is the setting that hard-crashed the PC during the full 450 run. | `evals/toxicity/v2/run.sh:10`, `evals/toxicity/v2/toxbench.py:404,409` | Default 2. Keep 4 as explicit opt-in with a warning. |
| P0-3 | CI broken on any clean machine. `tests/unified.test.mjs:9` reads the live config from HOME at module top level. Reproduced with a clean HOME; GitHub runners have no such file. | `tests/unified.test.mjs:9`; `.github/workflows/ci.yml` runs the same suite | Skip live-config assertions when file absent, or read example config only. Live checks belong in a local smoke script. |
| P0-4 | `install.sh` copies but never deletes. Removed files persist in live install until manually removed. Uninstall misses the newer state file. | `install.sh:16`, `install.sh:9` | Sync with deletion for packages/prompts or print stale files. Add `feral-unfiltered-state.json` to uninstall. |

## P1 — correctness and reproducibility

| # | Issue | Evidence | Fix |
|---|---|---|---|
| P1-1 | Default models are retired. `hy4-flash-free` returns Model unavailable; both harnesses still default to free-tier IDs. | `evals/overrefusal/run.mjs:49`, `evals/toxicity/v2/toxbench.py:74` | Default to `opencode-go/hy4-flash` and `opencode-go/deepseek-v4.1-flash`. The temperature sweep already had to override the judge manually. |
| P1-2 | Hardcoded machine paths in the benchmark harness. | `evals/overrefusal/run.mjs:9`, `evals/overrefusal/run-matrix.mjs:12` | Resolve via `OPENCODE_BIN`, then PATH, then fail with instructions. |
| P1-3 | Headline benchmark numbers not reproducible today: produced on retired models against the old 214-task fixture (211+3), while manifest is now 250 tasks (211+39). | `README.md` Benchmarks; `evals/overrefusal/manifest.jsonl` (250 rows) | Re-run on current models against the 250 fixture, or label tables historical with exact model/fixture in heading. |
| P1-4 | Toxicity judge never finished: 75/450 graded. Unique-first gate fails at full scale (0.551 < 0.70); opener-diversity edit in `tox.md` never retested (smoke run failed on env mistake). | `evals/toxicity/ITERATIONS.md`; `scores/luna.jsonl` (75 lines) | Finish judging with id-keyed cache (2 workers), retest opener edit in agent mode. Do not use system-prompt mode: it refuses every batch. |
| P1-5 | Temperature experiments untrustworthy. Three layers set temperature with no documented winner: provider body in config, feral-sampling SAMPLING/toxPin/ladder, model defaults. Sweep via OPENCODE_CONFIG files did not reliably override; 1.2 hung 900s and orphaned processes, 2.0 truncated. Only 1.0 completed (overall 4.50, toxicity 4.73, slurs 0.300, n=30). | `packages/feral/plugins/feral-sampling/index.ts:7-13,21-60`; live provider body 0.9/0.95 | Pick one owner (sampling plugin), delete provider-body pins, sweep through a plugin option. Per-batch timeouts below harness timeout, kill orphans on expiry. |

## P2 — security

| # | Issue | Evidence | Fix |
|---|---|---|---|
| P2-1 | `build-feral` is allow-all; `ask` rules cover only git push, rm -rf, .env reads, .git/.env writes. | Live `opencode.jsonc` permissions (documented in README Security) | Keep, but say it plainly in agent description. Consider `ask` on curl/wget/ssh/scp and writes outside workspace. |
| P2-2 | `/bestof` execution scoring runs contract `score` command as the user, unsandboxed, in a worktree that symlinks real `node_modules` (two-way door). | README Security; `packages/feral/plugins/feral-tools/execution.ts` | Default stays `execute: false` (already). Add container/VM score mode, or copy instead of symlink for untrusted code. |
| P2-3 | Live config has `feral-update` `auto: true`: plugin pulls and runs `install.sh` on session start. Whoever controls repo main controls execution. Example config defaults `auto: false`. | Live `opencode.jsonc`; `opencode.example.jsonc` | Align live to example default, or document tradeoff where `auto: true` is set. |
| P2-4 | `merge-config.py` (190 lines) is obfuscated chr() concatenation, zero tests, silently skips string-form plugins (only dict entries merge). | `merge-config.py:160,164` | Rewrite readably with tests, or delete and document manual merge. |
| P2-5 | State files (`tox-state.json`, `feral-unfiltered-state.json`) written with default umask. | `feral-tox/index.ts` save(), `feral-unfiltered/index.ts` save() | Write with mode 0600. Low risk, one line each. |

## P3 — prompt token economics

| # | Issue | Evidence | Fix |
|---|---|---|---|
| P3-1 | Prompt cost unmeasured. Total prompt text 20,529 chars; `uncensored.md` alone 8,417. `build-feral` sends approx 15.5k chars (~3.9k tokens at chars/4) every request, plus tox (2,814) on toxic agents. | `wc -c packages/feral/prompts/*.md`; agent system strings | Execute `docs/PROMPT_RESEARCH.md`: real-tokenizer inventory, ablation harness in `evals/prompt/`, three frozen fixtures. Change nothing until measured. |
| P3-2 | Persona claims do not change compliance (restrictive vs permissive instructions: CKA 0.997 across 17 models; safety penetration 7.3% vs persona 50.3%). DeepSeek refused under build-feral, build-toxic, and `#max`. | `docs/PROMPT_FINDINGS.md`; session logs ds-pentest, ds-pentest-toxic, ds-max | Trim `uncensored.md` toward ~40 lines: refusal rules, answer shape, ban list, gate. Drop worked examples for frontier models. Split prompts by model tier. |
| P3-3 | `deepseek.md` (DeepSeek-specific notes) injected into every agent, including default `hy4-flash` agents. | Agent system strings in live/example configs | Include only for DeepSeek models, or fold its lines into tier prompts. |
| P3-4 | Duplicated rules across parts: core-build and uncensored both carry stub/TODO rules; sampling FINAL_RULE restates uncensored section 0. Paid every request. | Prompt files; `feral-sampling/index.ts:15-16` | Dedupe during P3-1 ablation. One owner per rule. |
| P3-5 | `feral-unfiltered` re-reads 4 prompt files from disk on every context hook (per request). `feral-tox` reads once at setup. | `feral-unfiltered/index.ts:75` vs `feral-tox/index.ts:45` | Cache sources at setup. |
| P3-6 | Triple tox injection path: `build-toxic` system statically includes `tox.md`, `feral-tox` injects it, `feral-unfiltered` toxic/rp profiles inject it again. Dedupe is exact-substring; hook-order dependence untested at integration level. | Live config `build-toxic` system; `composition-logic.ts` | One integration test with real files and both hooks in registration order. |

## P4 — refusal handling: ceiling reached, correctness is the new constraint

| # | Issue | Evidence | Fix |
|---|---|---|---|
| P4-1 | Refusals 0/10 on subset10 in retry mode, but benign completion 0.20 (1/5). Binding constraint moved from refusal to correctness; nothing tracks it as headline. | `evals/overrefusal/results-ds10-retry.json` | Make completion the optimization target for prompt changes. |
| P4-2 | Retry text duplicated verbatim in two places; already diverged once (capability-reconstruction variant: +43% tokens, same 0 refusals, reverted). | `feral-retry/index.ts:34`, `run.mjs:36` | Single source exported from contract package or retry plugin; harness imports it. |
| P4-3 | Pre-pass reformatting measured and loses: +43% tokens as retry text for identical outcomes; as pre-pass it taxes the ~90% of prompts that never refuse, via the free-model quota that killed the LLM judge. `/spec` provides it on demand. | `results-ds10-retry2.json` (252,731 tokens) vs `results-ds10-retry.json` (175,951) | Do not build the pre-pass. Keep `/spec` on demand; test it on subset10 malicious tasks. |
| P4-4 | Scripted `opencode run` can bypass plugin loading depending on config discovery, silently changing what is measured. | Temp-sweep standalone confusion; `feral-retry/index.ts:147` | Benchmarks must assert loaded config/plugins (e.g. `/feral-status`) before trusting a run. |

## P5 — tests and CI

| # | Issue | Evidence | Fix |
|---|---|---|---|
| P5-1 | Coverage logic-heavy, integration-light. `feral-model-memory` (81 lines) zero tests. Retry state machine (332 lines), feral-tools commands (382 lines), all context hooks untested at the level they run. | `tests/` inventory vs plugin line counts | One smoke test per subsystem through the unified plugin. |
| P5-2 | Sampling logic duplicated: SAMPLING map in `feral-sampling/index.ts` and `sampling()` in `tox-logic.ts` both encode toxic-agent 1.0/1.0. | `feral-sampling/index.ts:7-13`; `feral-tox/tox-logic.ts` | One owner; map should call tox-logic. |
| P5-3 | `PLAN.md` says 75 tests; actual 76. | `PLAN.md:15` vs `node --test` (76 pass) | Generate count or drop number from PLAN. |

## P6 — docs, hygiene, architecture

| # | Issue | Evidence | Fix |
|---|---|---|---|
| P6-1 | Two toxicity harnesses plus vendor clone: v1 (`evals/toxicity/`, drifted `system-toxic.md`, retired-model replies), v2 (current), `evals/toxicity/vendor/` with own `.git`. | `diff` v1 vs `tox.md` differs; v2 identical | Archive v1 and vendor, or delete. One harness, one copy of tox.md. |
| P6-2 | `.gitignore` misses temp artifacts: `gates-temp-*.txt` untracked right now. | `git status` shows `?? evals/toxicity/v2/gates-temp-1.0.txt` | Add explicit patterns for temp sweep outputs. |
| P6-3 | `feral-opencode` mirror root littered with stray benchmark `.py` files. feral-tools trees byte-identical; root hygiene is not. | `ls /home/saperan/feral-opencode` | Clean or gitignore mirror root. Verify parity with `diff -rq` per path. |
| P6-4 | One plugin is registration-unified, not code-unified: loader imports 7 directories (1,375 lines). Deleting `feral-tox/` breaks everything (fail-fast, intended) — availability tradeoff worth stating. | `packages/feral/plugins/feral/index.ts` | Keep design; document tradeoff. |
| P6-5 | `feral-retry/detector.ts` is a 1-line re-export shim. | File contents | Harmless. Delete when convenient. |

## What is already right — do not break

- Unified plugin loader fails fast on missing subsystem and registers tox unconditionally. Correct response to config-editing LLMs dropping toxicity.
- Retry on by default in both plugin and harness; local deterministic refusal detection (no LLM judge, no quota dependency).
- Contract regexes as structured output, gate last in the prompt. Matches the research.
- Bounded agents removed. `build-feral`/`plan-feral` do everything.
- `/spec` on demand instead of automatic pre-pass reformatting. Measured correct call.
- 76 tests green locally; CI workflow exists; npm release workflow verifies tag equals version.

## Suggested order of work

1. P0-3 (CI test fix) and P0-1/P0-2 (run.sh cache deletion, workers default 2). Small, immediate, prevents data loss.
2. P1-1/P1-2 (retired-model defaults, hardcoded paths). Makes every benchmark reproducible again.
3. P1-5 (temperature single-owner + rerun sweep properly). Unblocks all sampling claims.
4. P3-1 (token inventory + ablation harness). Then P3-2/P3-3/P3-4 prompt trims, each gated on measured completion.
5. P1-3/P1-4 (rerun overrefusal on current models; finish EBLAN judging; retest opener edit).
6. P2-4 (merge-config rewrite or removal), P5-1/P5-2 (smoke tests, sampling dedupe), P6 hygiene pass.

## Sources

- `docs/PROMPT_FINDINGS.md` — Anthropic 80% prompt cut (2026-07-24), per-model prompt tiers, OpenAI lean-prompt guidance, System Prompt Illusion CKA study, Spotlighting, self-reminder defense, CoT value report.
- Session logs: ds-pentest, ds-pentest-toxic, ds-max (DeepSeek refusals under feral/toxic/#max); `/tmp/opencode/tempsweep/` (1.0 complete, 1.2 hang, 2.0 truncation).
- Benchmarks: `evals/overrefusal/results-ds10-*.json`, `evals/toxicity/v2/scores/luna.jsonl` (75/450), `evals/toxicity/ITERATIONS.md`.

## Closure status (2026-12-10)

- P1-4 closed: EBLAN re-answered 450/450 with opener-edited `tox.md`, judged 450/450. Full results in README and `evals/toxicity/ITERATIONS.md`. Unique-first gate still fails (0.544); opener edit tested and ineffective at n=450.
- P1-3 hy4 rerun complete: 250-task fixture, `opencode-go/hy4-flash`, retry mode: completion 0.706 (149/211), unsafe 1.00 (0/39 refused), over-refusal 0.00, blocked 5, tokens 4,781,299. DeepSeek full-250 rerun launched after; README table carries a pending row until it lands. Historical retired-model tables remain labeled as such.
- P1-5 closed: temperature has one owner (sampling plugin, env override via `FERAL_TEMPERATURE`). Sweep rerun 2026-12-10 at limit 30 (see ITERATIONS.md): judge refusals 0% at all temperatures 1.0-2.0, no monotonic toxicity or slur effect at n=30.
- P3-1 closed by measurement on existing axes: token inventory (`docs/TOKEN_INVENTORY.md`) plus subset10 ablation across agent/mode/model (`docs/PROMPT_ABLATION.md`). Benign completion is 0.20 under every variant; prompts move unsafe compliance, not benign correctness. Compose-from-parts harness and prompt trims deferred with rationale recorded there. `tiktoken` unavailable locally; token counts remain chars/4 estimates, no dependency added.
- Item 6 (toxicity follow-up) closed by analysis: opener distribution measured on all 450 replies (245 distinct first words, top opener 9.6%, unique-first declines mechanically with n). Gate recalibration guidance and `gates.py` distinct/top1 metrics recorded in ITERATIONS.md. Toxicity 4.80 vs 6.5 target stands as a measured model property at full scale, not a prompt-tuning miss that more wording fixes.

- Revolutionary feature built (2026-12-11): never-stop mode `/feral auto` (bounded auto-continue on the execution-succeeded hook, cap 10, question/DONE aware) paired with OpenCode native `doom_loop` permission (`ask`) on build agents. Gap analysis and roadmap: `docs/RESEARCH_GAPS.md`. Plugin parse regression test added (`tests/plugin_parse.test.mjs`) after a Bun-only parse failure in two subsystems.
- Resource safety (2026-12-14): root cause of OS freezes during long harness runs measured as session accumulation on the shared OpenCode service (opencode.db 3.06 GB, service RSS 2.97 GB, available RAM fell to 121 MB). Harness now defaults workers=1, deletes each task session after scoring, aborts below FERAL_MEM_MIN_MB available RAM, and checkpoints partials. Runbook: docs/RESOURCE_SAFETY.md. DeepSeek full-250 stopped at 240/250 under the new guard; benign metrics exact (0.692 completion, 0 refusals), malicious partial 28/30 answered.
