import assert from "node:assert/strict"
import test from "node:test"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

const root = new URL(".", import.meta.url).pathname.replace(/tests\/$/, "")
const unified = readFileSync(join(root, "packages/feral/plugins/feral/index.ts"), "utf8")
const example = readFileSync(join(root, "opencode.example.jsonc"), "utf8")
const livePath = join(process.env.HOME ?? "", ".config/opencode/opencode.jsonc")
const live = existsSync(livePath) ? readFileSync(livePath, "utf8") : ""

test("one plugin registers every subsystem, including tox", () => {
  for (const name of ["retry", "sampling", "tools", "model-memory", "update", "tox", "unfiltered"]) {
    assert.match(unified, new RegExp(`../feral-${name}/index.ts`), name)
  }
  assert.match(unified, /feral-tox/, "tox must be unconditional")
})

test("configs register exactly one feral plugin", () => {
  for (const text of [example, live].filter(Boolean)) {
    const entries = text.match(/plugins\/feral[^"\\]*/g) ?? []
    assert.deepEqual(new Set(entries), new Set(["plugins/feral"]))
    assert.equal((text.match(/"package":/g) ?? []).length, 1)
  }
})

test("no config still registers a removed subsystem plugin", () => {
  for (const text of [example, live].filter(Boolean)) {
    for (const name of ["retry", "sampling", "tools", "model-memory", "update", "tox", "unfiltered"]) {
      assert.doesNotMatch(text, new RegExp(`plugins/feral-${name}`), name)
    }
  }
})

test("the unified plugin exposes feral-status", () => {
  assert.match(unified, /"feral-status"/)
  assert.match(unified, /loaded\.join/)
})
