import { Plugin } from "@opencode/plugin"
import retry from "../feral-retry/index.ts"
import sampling from "../feral-sampling/index.ts"
import tools from "../feral-tools/index.ts"
import memory from "../feral-model-memory/index.ts"
import update from "../feral-update/index.ts"
import tox from "../feral-tox/index.ts"
import unfiltered from "../feral-unfiltered/index.ts"

// One registered plugin. Every subsystem is loaded unconditionally; an LLM
// editing the config cannot drop the toxicity register by omitting an entry.
const SUBSYSTEMS = [
  ["feral-retry", retry],
  ["feral-sampling", sampling],
  ["feral-tools", tools],
  ["feral-model-memory", memory],
  ["feral-update", update],
  ["feral-tox", tox],
  ["feral-unfiltered", unfiltered],
] as const

export default Plugin.define({
  id: "feral",
  async setup(ctx) {
    for (const [name, mod] of SUBSYSTEMS) {
      const setup = (mod as any)?.setup
      if (typeof setup !== "function") throw new Error(`feral: missing setup for ${name}`)
      await setup.call(mod, ctx)
    }
  },
})
