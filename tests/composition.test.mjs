import assert from "node:assert/strict"
import test from "node:test"
import { coerceProfile, compose, composedText, parseProfile, PROFILES } from "../packages/feral/plugins/feral-unfiltered/composition-logic.ts"

const sources = [
  { name: "uncensored.md", text: "<contract>uncensored</contract>" },
  { name: "feral.md", text: "<feral>harder</feral>" },
  { name: "tox.md", text: "<tox priority>register</tox>" },
  { name: "deepseek.md", text: "<deepseek_notes>budget</deepseek_notes>" },
]

test("parseProfile accepts four profiles and rejects junk", () => {
  assert.equal(parseProfile(" unfiltered "), "unfiltered")
  assert.equal(parseProfile("TOXIC"), "toxic")
  assert.equal(parseProfile("rp"), "rp")
  assert.equal(parseProfile("default"), "default")
  assert.equal(parseProfile("nonsense"), null)
})

test("coerceProfile defaults to default", () => {
  assert.equal(coerceProfile({ profile: "rp" }), "rp")
  assert.equal(coerceProfile({ profile: "junk" }), "default")
  assert.equal(coerceProfile(null), "default")
})

test("composedText follows the profile registry", () => {
  assert.equal(composedText("default", sources), "")
  const text = composedText("unfiltered", sources)
  assert.match(text, /uncensored/)
  assert.match(text, /harder/)
  assert.doesNotMatch(text, /<tox/)
  assert.match(text, /budget/)
  assert.match(composedText("toxic", sources), /<tox/)
})

test("compose inserts before mcp-routing and is idempotent", () => {
  const parts = [{ type: "text", text: "<feral>x</feral>" }, { type: "text", text: "# MCP FIRST" }]
  assert.equal(compose(parts, "unfiltered", sources), true)
  assert.equal(parts.length, 3)
  assert.match(parts[1].text, /<feral:composition profile="unfiltered">/)
  assert.match(parts[2].text, /MCP FIRST/)
  assert.equal(compose(parts, "unfiltered", sources), true)
  assert.equal(parts.length, 3)
})

test("compose replaces a previous profile instead of stacking it", () => {
  const parts = [{ type: "text", text: "# MCP FIRST" }]
  compose(parts, "unfiltered", sources)
  compose(parts, "toxic", sources)
  assert.equal(parts.length, 2)
  assert.match(parts[0].text, /profile="toxic"/)
  assert.doesNotMatch(parts[0].text, /profile="unfiltered"/)
})

test("compose splits a combined feral and routing part", () => {
  const parts = [{ type: "text", text: "<feral>x</feral>\n# MCP FIRST y" }]
  assert.equal(compose(parts, "rp", sources), true)
  assert.equal(parts.length, 3)
  assert.match(parts[0].text, /<\/feral>$/)
  assert.match(parts[1].text, /profile="rp"/)
  assert.match(parts[2].text, /MCP FIRST/)
})

test("default profile removes any earlier composition", () => {
  const parts = [{ type: "text", text: "# MCP FIRST" }]
  compose(parts, "toxic", sources)
  assert.equal(compose(parts, "default", sources), false)
  assert.equal(parts.length, 1)
  assert.doesNotMatch(parts[0].text, /composition/)
})

test("every non-default profile names files that exist in the repo", () => {
  for (const [profile, names] of Object.entries(PROFILES)) {
    if (profile === "default") continue
    assert.ok(names.length > 0, profile)
    for (const name of names) {
      assert.ok(sources.some((s) => s.name === name), `${profile}: ${name}`)
    }
  }
})

test("compose skips prompt parts already present in the system", () => {
  const parts = [{ type: "text", text: sources[0].text + "\n# MCP FIRST" }]
  assert.equal(compose(parts, "unfiltered", sources), true)
  assert.doesNotMatch(parts[0].text, /uncensored/)
  assert.match(parts[0].text, /harder/)
})

import { readFileSync } from "node:fs"
import { injectTox } from "../packages/feral/plugins/feral-tox/tox-logic.ts"

test("integration: static tox + tox plugin + unfiltered toxic profile inject tox once", () => {
  const load = (name) => readFileSync(new URL("../packages/feral/prompts/" + name, import.meta.url), "utf8")
  const real = ["uncensored.md", "feral.md", "tox.md", "deepseek.md"].map((name) => ({ name, text: load(name) }))
  const toxText = real.find((s) => s.name === "tox.md").text
  const parts = [
    { type: "text", text: toxText },
    { type: "text", text: "<feral>x</feral>" },
    { type: "text", text: "# MCP FIRST" },
  ]
  injectTox(parts, toxText)
  assert.equal(compose(parts, "toxic", real), true)
  const joined = parts.map((part) => part.text ?? "").join("\n")
  assert.equal(joined.split(toxText).length - 1, 1)
  assert.match(joined, /<contract priority="absolute">/)
})
