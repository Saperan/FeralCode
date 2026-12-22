export type BudgetArg = { kind: "tokens"; tokens: number } | { kind: "off" } | { kind: "status" }

export function parseBudgetArg(value: string): BudgetArg | null {
  const text = String(value ?? "").trim().toLowerCase()
  if (text === "status") return { kind: "status" }
  if (text === "off" || text === "none" || text === "0") return { kind: "off" }
  if (text.startsWith("tokens ")) {
    const n = Number(text.slice(7).trim())
    return Number.isFinite(n) && n > 0 ? { kind: "tokens", tokens: Math.trunc(n) } : null
  }
  const n = Number(text)
  return Number.isFinite(n) && n > 0 ? { kind: "tokens", tokens: Math.trunc(n) } : null
}

export function estimateTokens(text: string): number {
  return Math.ceil(String(text ?? "").length / 4)
}

export function budgetLine(estimated: number, limit: number | null): string | null {
  if (!limit || limit <= 0) return null
  if (estimated >= limit) return "[feral budget] cap reached (~" + estimated + "/" + limit + " tokens): stop opening new work and write a final summary now."
  if (estimated >= Math.floor(limit * 0.8)) return "[feral budget] near cap (~" + estimated + "/" + limit + " tokens): land current work and wrap up."
  return null
}

export function messagesText(messages: readonly any[]): string {
  return messages.map((m) => JSON.stringify(m ?? {})).join("")
} 
