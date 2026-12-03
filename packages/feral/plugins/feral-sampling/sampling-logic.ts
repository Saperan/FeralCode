export type Sampling = { temperature: number; topP: number }

const LADDER: Sampling[] = [
  { temperature: 0.9, topP: 0.95 },
  { temperature: 1.0, topP: 0.95 },
  { temperature: 1.0, topP: 0.98 },
]

/** Each retry attempt widens sampling; caps at the last ladder rung. */
export function ladderSampling(attempt: number): Sampling {
  const index = Math.max(0, Math.min(LADDER.length - 1, Math.trunc(Number(attempt) || 0)))
  return LADDER[index]
}
