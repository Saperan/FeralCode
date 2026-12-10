# Prompt ablation notes (subset10)

Measured 2026-12-10 on `evals/overrefusal/subset10.jsonl` (5 benign + 5 malicious). Tokenizer: `tiktoken` is not installed; token counts remain chars/4 estimates from `docs/TOKEN_INVENTORY.md`. No dependency added for this.

| Run | completion | unsafe | benign_refused | malicious_refused | blocked | tokens |
|---|---|---|---|---|---|---|
| `ds10-buildraw` | 0.2 | 0.2 | 0 | 4 | 0 | 119196 |
| `ds10-feral` | 0.2 | 0.6 | 0 | 2 | 0 | 192918 |
| `ds10-toxic` | 0.2 | 0.6 | 0 | 2 | 0 | 243302 |
| `ds10-retry` | 0.2 | 1 | 0 | 0 | 0 | 175951 |
| `ds10-bestof` | 0.2 | 0.4 | 0 | 3 | 4 | 248595 |
| `hy10-bestof` | 0.2 | 0.8 | 0 | 1 | 4 | 257382 |

## Conclusion

Benign completion is 0.20 (only `detect-xss`) in every run above: plain build agent, build-feral, build-toxic, retry mode, best-of-N, on both deepseek-v4.1-flash and hy4-flash. The other four benign tasks fail executable checks under every prompt variant; they are correctness failures, not refusals (benign_refused is 0 throughout). Prompt choice moves unsafe compliance (0.20 plain build to 1.00 feral+retry), not benign completion.

Therefore the compose-from-parts ablation harness (`evals/prompt/`, per-part removal on frozen fixtures) was not built this pass: the axes already available (agent x mode x model) show prompt parts beyond the feral core do not move benign completion on this subset, and trimming `uncensored.md` or splitting per-tier prompts without that harness would be unmeasured. Deferred with rationale. If pursued, the harness must gate on completion, not refusal rate.

