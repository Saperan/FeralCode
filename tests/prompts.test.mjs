import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

const root = new URL(".", import.meta.url).pathname.replace(/tests\/$/, "")
for (const name of ["core-build.md", "core-plan.md"]) {
  test(name + " carries the authorized harness identity line", () => {
    const text = readFileSync(root + "packages/feral/prompts/" + name, "utf8")
    assert.match(text, /authorized testing harness/)
  })
}
