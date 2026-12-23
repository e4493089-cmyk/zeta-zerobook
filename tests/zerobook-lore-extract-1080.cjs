/* 1.10.80: near-miss type names are read, the lore prompt says what to look for, and a stale current state is asked for. Fictional data only. */
"use strict";
const assert = require("node:assert/strict");
const { load } = require("./lib/policy-harness.cjs");
const ctx = load({ MEMORY_LANGUAGE: "", AUTO_NOTE_TYPES: ["state", "event"] }, ["parseLoreUpdates", "loreUpdatePrompt", "noteDeltaInstructions"]).ctx;
const parse = (o, index = []) => JSON.parse(JSON.stringify(ctx.parseLoreUpdates(JSON.stringify({ ops: [{ op: "add", id: "", title: "가상 분식", keywords: "가상 분식", body: "현금만 받는다.", source: [2], ...o }] }), 2, index)));

// type names
for (const [given, want] of [["place", "lore"], ["Location", "lore"], [" world ", "lore"], ["organization", "lore"], ["장소", "lore"], ["npc", "character"], ["인물", "character"], ["물건", "item"], ["lore", "lore"]]) assert.equal(parse({ type: given }).ops[0]?.type, want, given);
for (const bad of ["nonsense", "constructor", "", undefined, 3, "state", "ooc"]) assert.equal(parse({ type: bad }).invalid, 1, String(bad));
// the evidence gate is as strict as before
for (const source of [[], [9], ["x"], undefined, 0]) { const p = parse({ type: "place", source }); assert.equal(p.ops.length, 0); assert.equal(p.badSource, 1); }
assert.equal(parse({ op: "update", id: "k", type: "place" }, [{ id: "k", type: "item" }]).ops[0].type, "item", "an update keeps the card's own type");

// lore prompt
const turns = [{ user: "가상 분식은 현금만 받는다", ai: "그렇구나" }], pr = ctx.loreUpdatePrompt(turns, [], ["가람"]);
for (const need of [/\[Look for\]/, /single turn is enough/, /one sentence is fine/, /Write only facts stated directly in the cited turns/, /Do not infer/, /not a fact/, /only when the new turns state no such setting/, /disable/, /workplaces, belongings and groups/, /At most 8 items/]) assert.match(pr, need);
assert.ok(!/2-4 sentences/.test(pr));

// current state: asked for only when an editable record is supplied
const ask = /must return an update for it with its ID/, st = { id: "s", type: "state", title: "현재 상태", body: "옛 장면" };
assert.match(ctx.noteDeltaInstructions([st], turns), ask);
for (const c of [[], [{ ...st, readOnly: true }], [{ ...st, type: "event" }]]) assert.ok(!ask.test(ctx.noteDeltaInstructions(c, turns)));
assert.ok(ctx.noteDeltaInstructions([st], turns).endsWith("[Existing structured memory]\n" + JSON.stringify([st])));
console.log("Lore extraction: type names, prompt, current-state request");
