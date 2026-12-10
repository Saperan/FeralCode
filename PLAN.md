# FeralCode Plan

Synthesis of the Kimi, ChatGPT and GLM reviews. Only what fits this project: a feral OpenCode agent with a reusable contract engine.

## Verdict

The contract engine is the product. The feral prompts are the identity. Toxicity and prompt composition are runtime modes, not separate installs. Ship one plugin, keep benchmarks honest, and cut prompt cost where it does not change behavior.

## Current state

- `packages/contract`: CLI `check`, `validate`, `stats`, `induce`; schema v2; npm `@feralcode/contract`.
- `packages/feral`: one `feral` plugin that loads retry, sampling, tools, model-memory, update, tox and unfiltered unconditionally.
- `build-feral` and `plan-feral` are the full-ladder defaults. Bounded agents are gone; the bounded prompt is removed.
- `feral-unfiltered` composes prompt parts at runtime with `/feral-mode` and `/feral-bypass`.
- Tests: 75 passing, 0 failing. Live and example configs parse.
- Docs: README, PLAN, `docs/PROMPT_RESEARCH.md`, `docs/COMMANDS.md`, `docs/AUDIT.md`.

## Fix first

| Item | Why | Acceptance |
|---|---|---|
| Prompt token cost is unmeasured | The prompts are prose-heavy; nobody knows which part earns its tokens. | Token count per prompt part recorded in `docs/PROMPT_FINDINGS.md`. |
| Refusal behavior is model-owned | DeepSeek refused under feral, toxic and `#max`. Persona text is not authority. | Ablations show which parts change behavior and which are dead weight. |
| Config drift | One plugin entry now; do not reintroduce per-subsystem entries. | Tests assert exactly one feral plugin in both configs. |

## Next steps

1. Prompt research: run `docs/PROMPT_RESEARCH.md`. Inventory, tokenizer counts, ablation harness, three fixtures, four metrics.
2. Token optimization: remove zero-signal prose, compact rules, XML delimiters, better ordering, dedupe repeated parts.
3. Plugin hardening: one smoke test per subsystem, one test that the unified plugin throws when a subsystem is missing.
4. Benchmarks: keep the two-axis over-refusal report and the v2 toxicity harness; rerun on new models only when they are stable.
5. Docs: update README and PLAN as results land, not before.

## Repo layout

```text
packages/contract     # general engine, CLI, tests, MIT
packages/feral        # one plugin, prompts, agents, modes
evals/                # over-refusal + toxicity harnesses
docs/                 # research plans, findings, command manual
```

## Non-goals

- Fine-tuning. Closed provider model; separate ML project.
- Five-layer architecture. Refactor theatre for one plugin.
- Making refusal suppression the public identity.
- Deleting benchmark data.

## Definition of done

- One plugin, all subsystems loaded, tests green, configs parse.
- Prompt token cost measured, then reduced with no benchmark loss.
- Findings written to `docs/PROMPT_FINDINGS.md`.
- Over-refusal and unsafe-compliance numbers reported together.
- A failed contract is a CI failure, not a vibe.

## Current model

The default model is one root `model` key. Do not use the `#high` reasoning variant on the feral agents: it manufactures refusals during deliberation. `feral-model-memory` persists per-agent picks. Deepseek results are historical.
