export const AUTO_TEXT =
  "Continue the current task to completion. Execute the next step now; do not stop at a plan, summary, or recap. If the task is genuinely complete, reply DONE and stop."

export const MAX_AUTO_CONTINUES = 10

export function shouldAutoContinue(text: string, consecutive: number): boolean {
  const t = String(text ?? "").trim()
  if (!t) return false
  if (consecutive >= MAX_AUTO_CONTINUES) return false
  if (t.endsWith("?")) return false
  if (/^DONE\.?$/i.test(t)) return false
  if (/^feral-auto:/.test(t)) return false
  return true
}

export function lastRealUserId(messages: readonly any[], autoText: string): string | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m: any = messages[i]
    if (m?.type !== "user") continue
    const text = String(m.text ?? "").trim()
    if (text === autoText) continue
    return String(m.id ?? text)
  }
  return null
}
