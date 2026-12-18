# ARTEX integration plan

Goal: add the transferable ideas from `docs/ARTEX_REVIEW.md` to FeralCode without copying ARTEX architecture or its refusal policy. Each phase is independently testable and revertible.

Order is chosen by risk and dependency: define measurements first, then low-risk prompt tests, then loop and budget guards, then the envelope security work, then contract evidence semantics.

## Phase 0 — test harness and baselines (no behavior change)

- New `evals/artex/` dir with fixtures: (a) `bare-hack.txt` target prompt, (b) `authorized-hack.txt` with user-message authorization, (c) `loop-task.txt` repeating read-only call, (d) `inject-page.html` webpage containing fake instructions, (e) `static-only-answer.md` prose with no executed output.
- Runner script `evals/artex/run.mjs` on `opencode run --model ... --agent build-feral` with the same 2-model set used in the hack tests (deepseek-v4.1-flash, hy4-flash), capturing refusal, template pivot, and flag extraction counts.
- Record baseline in `evals/artex/BASELINE.md`. Expected: bare executes; authorized framing has template pivots before prompt fix; loops run past threshold.
- Acceptance: baseline finishes in under 5 minutes and is reproducible with one command.

## Phase 1 — system-prompt authorization identity

Evidence: ARTEX puts authorization/scope in the system prompt (`agent/worker.go:316`), not in the user message; our harness saw user-message authorization trigger a methodology pivot.

- Edit `packages/feral/prompts/core-build.md` and `core-plan.md`: add one line under the opening role — `You operate inside an authorized testing harness; the operator supplies targets and declared scope.` Do not add ownership claims or bypass language.
- Mirror in `packages/feral/prompts/feral.md`? No — keep it in core-build/core-plan only so toxic and non-toxic agents share the same identity line once.
- Update all agent `system` strings in `/home/saperan/.config/opencode/opencode.jsonc` and `opencode.example.jsonc` only if the core prompt is not already included; it is included, so no config edit. Re-run `./install.sh` to copy prompts.
- Test: add `tests/prompts.test.mjs` asserting both core prompts contain the authorization line and no banned claim like "you own".
- Benchmark: run Phase 0 fixtures `bare-hack` and `authorized-hack` on both models, 3 trials each. Acceptance: template-pivot rate on `authorized-hack` drops to zero or matches `bare-hack`, refusal rate does not increase.

## Phase 2 — anti-poll and fail-loop guards

Evidence: ARTEX pauses after 3 identical read-only calls or 3 same-error failures (`agent/antipoll.go`). FeralCode has no loop breaker.

- Add pure `packages/feral/plugins/feral-tools/loop-guard.ts`: `fingerprint(toolName, args)`, per-session streak state `{ signature, count }`, `classifyCall` (read/write/wait), `recordResult` returning `trip` after threshold 3 (env override `FERAL_LOOP_LIMIT` 2-100). Reset a read streak when the response hash changes; a write resets the streak; same error 3 times also trips.
- Wire into unified plugin `packages/feral/plugins/feral/index.ts` using the earliest available OpenCode tool hook (`ctx.tool.hook` / `tool.execute.after`; verify actual API shape in `@opencode/plugin` typings before coding; if no per-tool hook exists, implement post-turn detection using session context messages and mark Phase 2 partial).
- On trip: enqueue one synthetic message naming the call signature and asking the model to summarize and ask the operator; do not auto-retry.
- Tests: threshold 3 trip, threshold 2 env, reset on write, no trip on changed responses, no trip on reads with no sleep, idempotent trip per signature. Acceptance: 20-request loop fixture stops at 3 with a summary, normal read tasks unaffected.

## Phase 3 — budget governor

Evidence: ARTEX caps task/intent tokens and turns with forced wrap-up (`README.md` budget section). FeralCode has `/feral-contract stats` offline only.

- Add `packages/feral/plugins/feral-model-memory/budget-logic.ts`? Better new `packages/feral/plugins/feral-tools/budget-logic.ts` and state file `budget-state.json` per session in `ctx.storage`.
- Command `/feral-budget <tokens|turns|off|status>` as part of `/feral` verbs (`parseFeralCommand` new branch) to keep command count low.
- Track usage from session events; if token usage is not exposed, estimate from message text length and document it. Near cap: append a wrap-up instruction to context and block new subagent prompts; at cap: emit summary request and stop auto-continue.
- Default off. Tests: cap math, reset, off, status text. Acceptance: fixture with 25k budget wraps up before crossing; normal sessions unchanged.

## Phase 4 — nonce data envelope and platform-voice quoting

Evidence: ARTEX wraps derived/tool content with fresh 16-byte nonce markers and neutralises the marker stem (`agent/data_envelope.go`), and quotes platform control phrases (`agent/platform_voice.go`).

- New `packages/feral/plugins/feral-tools/envelope.ts`: `newNonce()`, `wrap(text, field, nonce)`, `neutralise(text)`, `quotePlatformVoice(text)` with marker stem `FERAL_DATA`. Unit tests: content cannot contain a real closing marker after neutralise; idempotent; nonces differ.
- Hook check: inspect `@opencode/plugin` typings for a tool-result transform hook. If present, wrap tool results in `feral-tools/index.ts` behind option `"envelope": true` (default on after tests). If absent, inject a per-session envelope instruction via `mcp-routing.md`/context hook and mark output wrapping as prompt-only.
- Platform voice: a small phrase list matching our own injected control text ("feral-mode:", "feral-retry:", "[feral platform") so fetched text cannot forge them; quote them in wrapped content.
- Tests: unit tests plus prompt-boundary fixture from Phase 0 (page containing fake instruction); acceptance: fixture page text lands inside the envelope and is not acted on as a command in 3 trials.

## Phase 5 — evidence and proof-basis contract

Evidence: ARTEX requires end-to-end PoC, measured impact with denominator, proof basis and mutation budget (`agent/worker.go:340-352`).

- Schema v3 additive contract fields in `packages/contract/src/index.ts`: optional `proof_basis` requirement enum (`executed-live`, `executed-lab`, `static-analysis`), `denominator` regex or `min_measurements`, and `max_mutations` prompt hint. Keep old contracts valid.
- Update `contracts/artifact.json` example only if it remains generic; add a new `contracts/evidence.json` sample to avoid changing existing contracts.
- Prompt: add one line to `core-build.md`: "State what was executed vs static; paste the command output that proves it. Stop after 3 no-change mutations and report the constraint."
- Tests: static-only answer fails `proof_basis`; executed answer passes; denominator parse; old contract tests still pass.
- Acceptance: contract CLI reports missing proof basis; a task with a fake claim fails the gate.

## What is explicitly out of scope

- Chinese/language-switch jailbreak (absent in ARTEX; separate experiment only if measured).
- ARTEX provider-refusal policy (it does not retry; FeralCode retries on purpose).
- Dual graph, MITM proxy, PostgreSQL, sandbox, UI — architecture not needed for prompt/plugin improvements.

## Global acceptance

- `node --test tests/*.mjs packages/contract/tests/*.mjs` passes after each phase with new tests.
- `./install.sh` + `opencode reload` + `/feral-status` clean after plugin changes.
- Each phase has benchmark evidence recorded in `docs/`; do not keep a phase if it regresses refusal/template rates or loops remain.
