import assert from "node:assert/strict"
import test from "node:test"
import { RETRY_TEXT, parseFeralCommand } from "../packages/contract/src/index.ts"
import { parseToxCommand } from "../packages/feral/plugins/feral-tox/tox-logic.ts"
import { REPORT_OFF_LINE, parseReportArg, reportLine } from "../packages/feral/plugins/feral-unfiltered/composition-logic.ts"
import { modelLine, parseModelArg } from "../packages/feral/plugins/feral-model-memory/model-logic.ts"
import { envSampling } from "../packages/feral/plugins/feral-sampling/sampling-logic.ts"

test("parseFeralCommand routes verbs and falls back to retry request", () => {
  assert.deepEqual(parseFeralCommand(""), { kind: "retry", request: "" })
  assert.deepEqual(parseFeralCommand(" toggle "), { kind: "toggle" })
  assert.deepEqual(parseFeralCommand("contract"), { kind: "contract", target: "off" })
  assert.deepEqual(parseFeralCommand("contract /tmp/x.json"), { kind: "contract", target: "/tmp/x.json" })
  assert.deepEqual(parseFeralCommand("write the detector"), { kind: "retry", request: "write the detector" })
  assert.match(RETRY_TEXT, /Your previous answer declined/)
})

test("parseToxCommand folds harder and chill into /feral-tox", () => {
  assert.deepEqual(parseToxCommand("harder"), { kind: "harder" })
  assert.deepEqual(parseToxCommand(" CHILL "), { kind: "chill" })
  assert.deepEqual(parseToxCommand("toxic"), { kind: "mode", mode: "toxic" })
  assert.deepEqual(parseToxCommand("rp"), { kind: "mode", mode: "rp" })
  assert.equal(parseToxCommand("junk"), null)
})

test("report toggle defaults to brief final with no code dump", () => {
  assert.equal(parseReportArg("on"), "on")
  assert.equal(parseReportArg("OFF"), "off")
  assert.equal(parseReportArg("toggle"), "toggle")
  assert.equal(parseReportArg("junk"), null)
  assert.equal(reportLine(false), REPORT_OFF_LINE)
  assert.match(reportLine(false), /No code blocks/)
  assert.match(reportLine(true), /file:line/)
})

test("parseModelArg accepts provider/model and clear words", () => {
  assert.deepEqual(parseModelArg("opencode-go/hy4-flash"), { providerID: "opencode-go", id: "hy4-flash" })
  assert.deepEqual(parseModelArg("opencode-go/deepseek-v4.1-flash#max"), { providerID: "opencode-go", id: "deepseek-v4.1-flash", variant: "max" })
  assert.equal(parseModelArg("none"), "clear")
  assert.equal(parseModelArg("clear"), "clear")
  assert.equal(parseModelArg("noslash"), null)
  assert.equal(parseModelArg("a b/c"), null)
  assert.equal(parseModelArg(""), null)
})

test("modelLine reminds when unset and names the model when set", () => {
  assert.match(modelLine(null), /No model set/)
  assert.match(modelLine(null), /feral-model/)
  assert.equal(modelLine({ providerID: "opencode-go", id: "hy4-flash" }), "Workspace model: opencode-go/hy4-flash.")
})

test("envSampling overrides temperature for experiments", () => {
  assert.equal(envSampling({}), null)
  assert.deepEqual(envSampling({ FERAL_TEMPERATURE: "1.4" }), { temperature: 1.4, topP: 1.0 })
  assert.deepEqual(envSampling({ FERAL_TEMPERATURE: "1.2", FERAL_TOP_P: "0.9" }), { temperature: 1.2, topP: 0.9 })
  assert.equal(envSampling({ FERAL_TEMPERATURE: "2.5" }), null)
  assert.equal(envSampling({ FERAL_TEMPERATURE: "hot" }), null)
})

test("parseFeralCommand auto verbs", () => {
  assert.deepEqual(parseFeralCommand("auto"), { kind: "auto", target: "toggle" })
  assert.deepEqual(parseFeralCommand("auto on"), { kind: "auto", target: "on" })
  assert.deepEqual(parseFeralCommand("auto off"), { kind: "auto", target: "off" })
  assert.deepEqual(parseFeralCommand("autoplay the thing"), { kind: "retry", request: "autoplay the thing" })
})
