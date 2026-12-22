import { Plugin } from "@opencode/plugin"
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { lastUserText } from "../../../contract/src/index.ts"
import {
  DEFAULT,
  autoEnter,
  chill,
  coerceState,
  effectiveState,
  harder,
  injectTox,
  TOXIC_AGENTS,
  parseMode,
  parseToxCommand,
  setMode,
  type State,
} from "./tox-logic.ts"

const FILE = join(process.env.HOME ?? "", ".config", "opencode", "tox-state.json")
const TOX = new URL("../../prompts/tox.md", import.meta.url)

function load(): State {
  try {
    return coerceState(JSON.parse(readFileSync(FILE, "utf8")))
  } catch {
    return { ...DEFAULT }
  }
}

function save(state: State): void {
  writeFileSync(FILE, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 })
}

function toxText(): string {
  try {
    return readFileSync(TOX, "utf8")
  } catch {
    return ""
  }
}

export default Plugin.define({
  id: "feral.tox",
  async setup(ctx) {
    let state = load()
    const prompt = toxText()

    await ctx.command.transform((editor) => {
            editor.add({
        name: "feral-tox",
        description: "Toxicity register: /feral-tox toxic|rp|normal sets mode; /feral-tox harder climbs the ladder; /feral-tox chill resets",
        execute: async ({ sessionID, prompt }: any) => {
          const cmd = parseToxCommand(String(prompt?.text ?? ""))
          if (!cmd) return
          if (cmd.kind === "harder") {
            state = harder(state)
            save(state)
          } else if (cmd.kind === "chill") {
            state = chill()
            save(state)
          } else {
            state = setMode(cmd.mode)
            save(state)
          }
          await ctx.session.synthetic({
            sessionID,
            text: `feral-tox: ${state.mode}, ladder ${state.ladder}.`,
            description: "feral-tox",
            resume: true,
          })
        },
      })
    })

    await ctx.session.hook("context", (event) => {
      const agent = String(event.agent ?? "")
      const forced = TOXIC_AGENTS.has(agent)
      if (agent !== "build-feral" && !forced) return
      if (state.mode === "normal" && !forced) {
        const entered = autoEnter(lastUserText(event.messages as any[]))
        if (entered) {
          state = setMode(entered)
          save(state)
        }
      }
      if (effectiveState(state, agent).mode === "normal" && !forced) return
      if (!prompt) return
      injectTox(event.system as any, prompt)
    })
  },
})
