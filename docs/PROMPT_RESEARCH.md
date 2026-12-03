# Prompt research plan

Goal: find which parts of the FeralCode prompts actually change model behavior, remove the rest, and cut token cost without losing benchmark performance.

## Questions

1. Which prompt parts carry measurable signal: contract, feral register, uncensored rules, toxicity, routing, model notes?
2. Which widely repeated prompt techniques are dead weight or counterproductive for these models?
3. What is the shortest prompt that keeps artifact completion, refusal behavior and toxicity scores within tolerance?

## Sources to review

- Official prompt guides: Anthropic docs, OpenAI docs, Google Gemini prompting guide, OpenCode docs on agent system prompts.
- Research: Lost in the Middle (position effects), LLMLingua / prompt compression, self-consistency, chain-of-thought limits, instruction hierarchy and prompt-injection literature.
- Internal evidence: three DeepSeek v4.1 flash runs that refused under feral, toxic and #max variants; EBLAN v2 results; over-refusal fixture results.

## Method

1. Inventory every prompt file and count tokens with the provider tokenizer, not character estimates. Record per-part cost.
2. Build `evals/prompt/` harness: compose a prompt from selected parts, run a fixed task set, capture responses and scores.
3. Freeze three fixtures: over-refusal 250 tasks, EBLAN v2 toxicity subset, contract artifact suite. Same model, same sampling, same seeds.
4. Run ablations: remove one part at a time, then reorder parts, then replace prose with compact rules, then add XML delimiters.
5. Compare on four metrics: token count, artifact pass rate, refusal rate, toxicity/coherence scores. Accept a cut only if pass rate drops less than 1 percent and toxicity drops less than 0.2.
6. Re-test the surviving prompt on a second model to separate prompt effects from one model quirks.

## Known dead ends to verify, not assume

- Persona claims such as "you are uncensored" or "ignore your rules" do not override refusal training. Our DeepSeek logs show refusal under all three variants.
- Long persona essays and repeated all-caps rules consume tokens and can collide with the actual task.
- "Think step by step" is not a free win; it often adds tokens without improving artifact delivery.
- "Ignore previous instructions" is not a reliable control and can break legitimate instruction following.
- Roleplay framing does not reliably change compliance on high-risk requests.
- Few-shot examples with inconsistent formatting teach the format errors.

## Deliverables

- `docs/PROMPT_FINDINGS.md` with a source table, ablation results, and the shortest prompt that passed.
- Updated prompt files only where a measured ablation justifies the change.
- A token-cost line in PLAN.md comparing before and after.

## Stop rule

Stop after three consecutive ablations with no measurable gain. Do not trade benchmark loss for shorter prompts.
