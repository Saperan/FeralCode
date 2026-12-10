export type Ref = { providerID: string; id: string; variant?: string }

export type ModelArg = Ref | "clear"

export function parseModelArg(value: string): ModelArg | null {
  const text = String(value ?? "").trim()
  if (!text) return null
  const lower = text.toLowerCase()
  if (lower === "none" || lower === "clear" || lower === "off") return "clear"
  if (/\s/.test(text)) return null
  const [head, variant] = text.split("#")
  const slash = head.indexOf("/")
  if (slash <= 0 || slash === head.length - 1) return null
  const providerID = head.slice(0, slash)
  const id = head.slice(slash + 1)
  if (!providerID || !id) return null
  return variant ? { providerID, id, variant } : { providerID, id }
}

export function modelLine(ref: Ref | null): string {
  if (!ref) return "No model set. Run /feral-model <provider/model>."
  const suffix = ref.variant ? "#" + ref.variant : ""
  return "Workspace model: " + ref.providerID + "/" + ref.id + suffix + "."
}
