import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { stripTypeScriptTypes } from "node:module"
import { join } from "node:path"
import test from "node:test"

const root = new URL(".", import.meta.url).pathname.replace(/tests\/$/, "")

function tsFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name)
    return e.isDirectory() ? tsFiles(p) : e.name.endsWith(".ts") ? [p] : []
  })
}

test("every plugin and contract .ts file parses (Bun loader regression)", () => {
  const files = [...tsFiles(join(root, "packages/feral/plugins")), ...tsFiles(join(root, "packages/contract/src"))]
  assert.ok(files.length >= 15, `expected many ts files, got ${files.length}`)
  for (const f of files) {
    assert.doesNotThrow(() => stripTypeScriptTypes(readFileSync(f, "utf8")), f)
  }
})
