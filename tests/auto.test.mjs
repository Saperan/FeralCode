import assert from "node:assert/strict"
import test from "node:test"
import { AUTO_TEXT, MAX_AUTO_CONTINUES, lastRealUserId, shouldAutoContinue } from "../packages/feral/plugins/feral-retry/auto-logic.ts"

test("shouldAutoContinue gates on empty, question, DONE, cap", () => {
  assert.equal(shouldAutoContinue("working on it", 0), true)
  assert.equal(shouldAutoContinue("", 0), false)
  assert.equal(shouldAutoContinue("   ", 0), false)
  assert.equal(shouldAutoContinue("which file?", 0), false)
  assert.equal(shouldAutoContinue("DONE", 0), false)
  assert.equal(shouldAutoContinue("done.", 0), false)
  assert.equal(shouldAutoContinue("feral-auto: on.", 0), false)
  assert.equal(shouldAutoContinue("working", MAX_AUTO_CONTINUES), false)
  assert.equal(shouldAutoContinue("working", MAX_AUTO_CONTINUES - 1), true)
})

test("lastRealUserId skips auto prompts and finds real user message", () => {
  const msgs = [
    { id: "u1", type: "user", text: "build the thing" },
    { id: "a1", type: "assistant" },
    { id: "u2", type: "user", text: AUTO_TEXT },
    { id: "a2", type: "assistant" },
  ]
  assert.equal(lastRealUserId(msgs, AUTO_TEXT), "u1")
  assert.equal(lastRealUserId([{ id: "a1", type: "assistant" }], AUTO_TEXT), null)
  assert.equal(lastRealUserId([], AUTO_TEXT), null)
})
