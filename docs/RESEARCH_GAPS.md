# Research: gaps and the revolutionary feature

Date: 2026-12-11. Method: plugin API inspection (local `@opencode/plugin` usage in-tree), Claude Code hooks/doom-loop research, OpenCode plugin event docs, and this repo measured results (subset10 ablation, temperature sweep, EBLAN 450).

## What comparable harnesses have that FeralCode lacked

| Capability | Comparable | FeralCode before | Status after this pass |
|---|---|---|---|
| Stop-hook continuation (agent does not end turn until done) | Claude Code Stop hook can reject completion and force another loop | None. Model stops at plan/summary; user must say continue | **Built: `/feral auto`** on `session.execution.succeeded` hook (see below) |
| Doom-loop guard | OpenCode native `doom_loop` permission (allow/ask/deny) fires on plausible loop patterns before tokens burn | Not configured in any agent | **Configured: `ask` on build-feral/build-toxic** (live + example) |
| Pre-tool blocking hooks | Claude Code PreToolUse exit 2 blocks tool with feedback | Permission asks only (git push, rm -rf, .env) | Gap: no content-based pre-tool gate (e.g. block .env reads by path pattern beyond ask) |
| Post-tool formatting/verification | Claude Code PostToolUse formatters/tests | Contract regex check after the fact; execution scoring only inside `/bestof` | Gap: execution-gated default loop (see roadmap) |
| Cost/token budget per session | Requested in Claude Code issues; telemetry plugins count tokens | Offline `feral-contract stats` only; no live budget | Gap: live budget governor (roadmap) |
| Progressive disclosure | Anthropic: skills loaded on demand, conditional memory blocks | Static prompt parts per profile; composition exists but profile chosen manually | Partial: `/feral-mode` profiles; task-conditioned loading not built |
| Background task supervision | `/loop`, cron/scheduled agents in Claude Code | None; long harness runs die silently on restart (mitigated by resumable partials) | Partial: resumable checkpoints; no supervisor/watchdog |
| Session telemetry contract | opencode-session-telemetry normalizes events for external consumers | attempts.log only | Gap: structured session event log |

## The chosen feature: never-stop mode (`/feral auto`)

One toggle, two halves:

1. **Continuation (ours):** `/feral auto` (or `auto on|off`) subscribes to the same `session.execution.succeeded` event the retry ladder uses. On a clean pass (no refusal, no contract miss), if the assistant text does not end with a question, is not `DONE`, and fewer than 10 consecutive auto-continues have fired for the current user message, the plugin queues: "Continue the current task to completion. Execute the next step now; do not stop at a plan, summary, or recap. If the task is genuinely complete, reply DONE and stop." A new real user message resets the counter. Default off.
2. **Guard (host-native):** OpenCode `doom_loop` permission set to `ask` on build agents, so runaway loops surface to the user instead of burning tokens silently. Continuation without a loop guard is reckless; the pair is the feature.

Why this is the revolutionary pick for FeralCode: every other gap is incremental (more checks, more logs). This changes the control flow primitive: the turn no longer ends because the model decided to stop summarizing. Combined with the existing retry ladder (refusal -> retry -> spec -> code-only) and sampling widening, the loop now has three exits only: DONE, user question, doom-loop ask, or the 10-continue cap. Honest limits: host duration caps and server restarts still interrupt sessions; no plugin can override those. Auto-continue also requires auto-retry enabled (default on).

## Roadmap (ranked, not built)

1. **Execution-gated default loop:** run the contract `score` command after every build turn (worktree-isolated), feed failure taxonomy into retry. Turns `/bestof` scoring from opt-in to default. Risk: cost/latency per turn; needs budget governor first.
2. **Live budget governor:** per-session token budget (`/feral-budget`), warn at 80%, hard-stop or compact at 100%, using step token counts already in session context.
3. **Doom-loop telemetry:** log doom_loop asks with session/task context so loop patterns are debuggable, not just blocked.
4. **Task-conditioned prompt loading:** choose prompt parts by detected task type (build/plan/research) instead of manual profiles; per-tier prompts from PROMPT_FINDINGS.
5. **Background supervisor:** watchdog for long harness runs (250-task reruns) with auto-resume from partials on restart.
6. **Pre-tool content gate:** block reads of credential-shaped paths by pattern with model-visible feedback, beyond permission asks.

## Sources

- Claude Code hooks research (Stop/SubagentStop force-continue, PreToolUse exit 2 blocking), PolySkill 2026-05-30; Claude-Loops hooks doc (additionalContext, Stop semantics).
- anthropics/claude-code issue #73307 (2026-07-02): OpenCode `doom_loop` permission exists natively; Claude Code lacks first-class loop guard.
- OpenCode plugin docs: 25+ lifecycle events (`session.idle`, `tool.execute.before/after`, `message.created`, `session.execution.succeeded` in-tree usage).
- Local: `packages/feral/plugins/feral-retry/index.ts` (execution-succeeded loop), `docs/PROMPT_FINDINGS.md`, `docs/PROMPT_ABLATION.md`, temperature sweep and subset10 results in `evals/overrefusal/results-*.json`.
