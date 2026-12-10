export type Profile = "default" | "unfiltered" | "toxic" | "rp"
export type SystemPart = { type: string; text?: string }
export type Source = { name: string; text: string }

export const PROFILES: Record<Profile, readonly string[]> = {
  default: [],
  unfiltered: ["uncensored.md", "feral.md", "deepseek.md"],
  toxic: ["uncensored.md", "feral.md", "tox.md", "deepseek.md"],
  rp: ["uncensored.md", "feral.md", "tox.md", "deepseek.md"],
}

const MARK = "<feral:composition profile="
const open = (p: Profile) => `${MARK}"${p}">`
const CLOSE = "</feral:composition>"

export function parseProfile(value: string): Profile | null {
  const v = String(value ?? "").trim().toLowerCase()
  return v === "default" || v === "unfiltered" || v === "toxic" || v === "rp" ? v : null
}

export function coerceProfile(value: unknown): Profile {
  const obj = value && typeof value === "object" ? value as Record<string, unknown> : {}
  return parseProfile(String(obj.profile ?? "")) ?? "default"
}

export function composedText(profile: Profile, sources: Source[], existing = ""): string {
  const chosen = PROFILES[profile]
    .map((name) => sources.find((s) => s.name === name)?.text ?? "")
    .filter((text) => text.length > 0 && !existing.includes(text))
  if (!chosen.length) return ""
  return `${open(profile)}\n${chosen.join("\n\n")}\n${CLOSE}`
}

export function compose(parts: SystemPart[], profile: Profile, sources: Source[]): boolean {
  const kept = parts.filter((p) => !String(p.text ?? "").includes(MARK))
  parts.length = 0
  parts.push(...kept)
  const existing = parts.map((p) => p.text ?? "").join("\n")
  const text = composedText(profile, sources, existing)
  if (!text) return false
  const part = { type: "text", text }
  for (let i = 0; i < parts.length; i++) {
    const t = parts[i].text ?? ""
    const end = t.indexOf("</feral>")
    const mcp = t.indexOf("MCP FIRST")
    if (end >= 0 && mcp > end) {
      const before = t.slice(0, end + "</feral>".length)
      const after = t.slice(end + "</feral>".length)
      parts.splice(i, 1, { type: "text", text: before }, part, { type: "text", text: after })
      return true
    }
  }
  const idx = parts.findIndex((p) => (p.text ?? "").includes("MCP FIRST") || (p.text ?? "").includes("mcp-routing"))
  if (idx >= 0) parts.splice(idx, 0, part)
  else parts.push(part)
  return true
}

export const REPORT_OFF_LINE =
  "Final turn after tool work: one short paragraph. No code blocks, no file contents, no re-printing edits."

export const REPORT_ON_LINE =
  "Final turn: report what changed (file:line), what was verified, what was not. Worst problem first."

export type ReportArg = "on" | "off" | "toggle"

export function parseReportArg(value: string): ReportArg | null {
  const v = String(value ?? "").trim().toLowerCase()
  return v === "on" || v === "off" || v === "toggle" ? v : null
}

export function reportLine(on: boolean): string {
  return on ? REPORT_ON_LINE : REPORT_OFF_LINE
}
