# Prompt token inventory

Measured 2026-12-10. Char counts exact (`wc -c`); token estimates are chars/4 placeholders until a real tokenizer pass (docs/PROMPT_RESEARCH.md step 1). Agent compositions parsed from the live config `system` strings.

## Per-file cost

| File | Chars | ~Tokens |
|---|---|---|
| `prompts/uncensored.md` | 8,417 | ~2,104 |
| `prompts/mcp-routing.md` | 3,442 | ~861 |
| `prompts/tox.md` | 2,814 | ~704 |
| `prompts/core-plan.md` | 2,142 | ~536 |
| `prompts/feral.md` | 2,041 | ~510 |
| `prompts/core-build.md` | 1,306 | ~327 |
| `prompts/deepseek.md` | 367 | ~92 |
| **Total** | **20,529** | **~5,132** |

## Per-agent static system cost (before runtime injections)

| Agent | Parts | Chars | ~Tokens |
|---|---|---|---|
| `build-feral` | core-build, uncensored, feral, mcp-routing, deepseek | 15,573 | ~3,893 |
| `build-toxic` | build-feral + tox | 18,387 | ~4,597 |
| `plan-feral` | core-plan, uncensored, feral, deepseek | 12,967 | ~3,242 |
| `plan-toxic` | plan-feral + tox | 15,781 | ~3,945 |
| `feral-scratch` | core-build, uncensored, deepseek | 10,090 | ~2,523 |

## Runtime additions

- `feral-tox` injects `tox.md` in toxic/rp mode; deduped against static inclusion (integration-tested).
- `feral-unfiltered` toxic/rp profiles inject the same parts; deduped by exact-substring check in `compose()`.
- `/feral-model` unset reminder: 49 chars per request until a model is set. Set line: ~41 chars.
- `/feral-report` off line: 110 chars per request (default). On line: 95 chars.
- Sampling FINAL_RULE: ~230 chars on feral/toxic agents.

## Reading

`uncensored.md` is 41% of all prompt text and the first ablation target. `deepseek.md` ships to every agent including non-DeepSeek models (92 tokens of noise there). Per-tier split (frontier lean vs workhorse full, per docs/PROMPT_FINDINGS.md) is the structural fix; do not trim blindly without the ablation harness.
