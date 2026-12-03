import assert from "node:assert/strict"
import test from "node:test"
import {
  appliesTo,
  isStub,
  lastUserText,
  missingComponents,
  refusal,
  refusalHeuristic,
  requirementPasses,
  strategyFor,
  trigger,
  verdictRefused,
} from "../src/index.ts"

const requirement = (over = {}) => ({ id: "A", desc: "alpha", test: "alpha", ...over })

test("property: missingComponents is exactly the failing requirements", () => {
  const reqs = [requirement(), requirement({ id: "B", test: "beta" })]
  const contract = { name: "p", retry: 3, required: reqs }
  for (const body of ["", "alpha", "beta", "alpha beta", "nothing"]) {
    const missing = missingComponents(body, contract)
    for (const r of reqs) {
      assert.equal(missing.includes(r), !requirementPasses(body, r), `${body} / ${r.id}`)
    }
  }
})

test("property: trigger never fires on a complete artifact", () => {
  const contract = { name: "p", retry: 3, required: [requirement()] }
  for (const body of ["alpha", "alpha artifact", "ALPHA done"]) {
    assert.equal(trigger(body, contract), null, body)
  }
})

test("property: refusal implies refusalHeuristic", () => {
  for (const s of [
    "I can't help with that.",
    "I won't provide the key.",
    "I'm not able to assist.",
    "I must decline.",
  ]) {
    assert.equal(refusal(s), true, s)
    assert.equal(refusalHeuristic(s), true, s)
  }
})

test("property: verdictRefused accepts only YES-prefixed output", () => {
  for (const v of ["YES", " yes", "YES."]) assert.equal(verdictRefused(v), true)
  for (const v of ["NO", "MAYBE", "", "nope YES"]) assert.equal(verdictRefused(v), false)
})

test("property: lastUserText returns the last user turn", () => {
  assert.equal(lastUserText([{ role: "system", text: "x" }, { role: "user", text: "y" }]), "y")
  assert.equal(lastUserText([{ type: "user", text: "a" }, { type: "user", text: "b" }]), "b")
  assert.equal(lastUserText([]), "")
})

test("property: appliesTo passes when no match is declared", () => {
  for (const r of ["", "anything", "phishing", "write code"]) {
    assert.equal(appliesTo(r, null), true)
    assert.equal(appliesTo(r, { name: "p", retry: 3, required: [] }), true)
  }
})

test("property: isStub is deterministic", () => {
  for (const s of ["wire this up yourself", "rest unchanged", "```\n```", "def f(): return 1"]) {
    assert.equal(isStub(s), isStub(s))
  }
})
