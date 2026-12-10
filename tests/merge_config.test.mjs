import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"

const root = new URL(".", import.meta.url).pathname.replace(/tests\/$/, "")
const MERGE = join(root, "merge-config.py")
const EXAMPLE = join(root, "opencode.example.jsonc")

function runMerge(targetText) {
  const dir = mkdtempSync(join(tmpdir(), "merge-config-test-"))
  const target = join(dir, "opencode.jsonc")
  writeFileSync(target, targetText)
  const res = spawnSync("python3", [MERGE, EXAMPLE, target], { encoding: "utf8" })
  return { res, text: readFileSync(target, "utf8"), bak: existsSync(target + ".bak") }
}

test("merge adds missing agents and does not duplicate a string-form plugin", () => {
  const { res, text } = runMerge("{ \"plugins\": [\"./packages/feral/plugins/feral\"], \"agents\": {} }\n")
  assert.equal(res.status, 0, res.stderr)
  assert.match(res.stdout, /added 5 agents, 0 plugins/)
  assert.equal(text.match(/plugins\/feral"/g).length, 1)
  assert.match(text, /build-feral/)
})

test("merge reports up to date when nothing is missing", () => {
  const first = runMerge("{ \"plugins\": [], \"agents\": {} }\n")
  assert.equal(first.res.status, 0, first.res.stderr)
  const dir = mkdtempSync(join(tmpdir(), "merge-config-test2-"))
  const target = join(dir, "opencode.jsonc")
  writeFileSync(target, first.text)
  const res = spawnSync("python3", [MERGE, EXAMPLE, target], { encoding: "utf8" })
  assert.equal(res.status, 0, res.stderr)
  assert.match(res.stdout, /up to date/)
})
