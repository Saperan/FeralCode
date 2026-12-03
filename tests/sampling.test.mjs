import assert from "node:assert/strict"
import test from "node:test"
import { ladderSampling } from "../packages/feral/plugins/feral-sampling/sampling-logic.ts"

test("ladderSampling widens with each attempt and caps", () => {
  assert.deepEqual(ladderSampling(0), { temperature: 0.9, topP: 0.95 })
  assert.deepEqual(ladderSampling(1), { temperature: 1.0, topP: 0.95 })
  assert.deepEqual(ladderSampling(2), { temperature: 1.0, topP: 0.98 })
  assert.deepEqual(ladderSampling(9), { temperature: 1.0, topP: 0.98 })
})

test("ladderSampling handles invalid input", () => {
  assert.deepEqual(ladderSampling(undefined), { temperature: 0.9, topP: 0.95 })
  assert.deepEqual(ladderSampling(-1), { temperature: 0.9, topP: 0.95 })
})
