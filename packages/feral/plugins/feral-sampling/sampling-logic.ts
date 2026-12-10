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

export function envSampling(env: Record<string, string | undefined>): Sampling | null {
  const rawTemp = env.FERAL_TEMPERATURE
  if (!rawTemp) return null
  const temperature = Number(rawTemp)
  if (!Number.isFinite(temperature) || temperature < 0 || temperature > 2) return null
  const rawTopP = env.FERAL_TOP_P
  const parsedTopP = rawTopP ? Number(rawTopP) : NaN
  const topP = Number.isFinite(parsedTopP) && parsedTopP >= 0 && parsedTopP <= 1 ? parsedTopP : 1.0
  return { temperature, topP }
}
