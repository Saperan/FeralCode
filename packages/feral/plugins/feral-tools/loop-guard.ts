export type LoopState = { signature: string; hash: string; count: number }

export const LOOP_DEFAULT = 3

export function loopLimit(env: Record<string, string | undefined> = process.env): number {
  const n = Number(env.FERAL_LOOP_LIMIT)
  return Number.isFinite(n) && n >= 2 && n <= 100 ? Math.trunc(n) : LOOP_DEFAULT
}

export function callSignature(tool: string, input: unknown): string {
  const keys = input && typeof input === "object" ? Object.keys(input as object).sort() : []
  const parts = keys.map((k) => k + "=" + String((input as any)[k]))
  return tool + "|" + parts.join("&")
}

const WRITE_TOOL = /^(?:write|edit|patch|apply_patch|create_file|insert|replace)$/i
const WRITE_INPUT = /(?:^|[;&|]\s*)(?:rm|mv|cp|dd|tee|sed\s+-i|touch|mkdir|chmod|chown)\b|>>?|\b(?:POST|PUT|PATCH|DELETE)\b/

export function classifyCall(tool: string, input: unknown): "write" | "read" {
  if (WRITE_TOOL.test(tool)) return "write"
  if (tool.toLowerCase() === "bash" || tool.toLowerCase() === "shell") {
    const cmd = String((input as any)?.command ?? (input as any)?.cmd ?? "")
    if (WRITE_INPUT.test(cmd)) return "write"
  }
  return "read"
}

export function responseHash(text: string): string {
  let h = 0
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0
  return String(h)
}

export function record(state: LoopState | null, signature: string, hash: string, kind: "read" | "write", limit: number): { state: LoopState | null; trip: boolean } {
  if (kind === "write") return { state: null, trip: false }
  if (state && state.signature === signature && state.hash === hash) {
    const count = state.count + 1
    return { state: { signature, hash, count }, trip: count >= limit }
  }
  return { state: { signature, hash, count: 1 }, trip: false }
}
