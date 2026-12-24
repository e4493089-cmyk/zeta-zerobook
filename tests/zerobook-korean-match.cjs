/* Keyword edges after the 2026-12 patch: spoken endings, kin/title suffixes, more surnames, and the sentences that
   must stay unmatched. Fictional names only. */
"use strict";
const assert = require("node:assert/strict");
const { load } = require("./lib/policy-harness.cjs");
const ctx = load({}, ["termInText", "KO_PARTICLES", "KO_SURNAMES", "KO_SURNAMES2", "KO_PERSON_SUFFIX"]).ctx;
const hit = (k, s, who = false) => ctx.termInText(s, k, false, who);
for (const s of ["그 가게 폐업했대", "결국 폐업했잖아", "어제 폐업했더라", "폐업했거든", "폐업했구나", "폐업해도 돼", "폐업해야 해", "폐업했다", "폐업해서"]) assert.ok(hit("폐업", s), s);
for (const s of ["민지언니가 불렀다", "민지선배랑 갔다", "진민지가 웃었다", "남궁민지가 들어왔다", "민지뿐이었어", "김민지는 갔다"]) assert.ok(hit("민지", s, true), s);
for (const [k, s, who] of [["민지", "민지대장간에 갔다", true], ["도윤", "도윤형광등을 켰다", true], ["민지", "민지양념치킨", true], ["도윤", "도윤군대에 갔다", true],
  ["시장", "시장언니가 왔다", false], ["하나", "방하나를 빌렸다", true], ["폐업", "폐업했다니 놀랍다", false], ["폐업", "폐업도장을 찍었다", false],
  ["민지", "자민지가 왔다", true], ["민지", "민지한복을 샀다", true], ["도윤", "도윤리가 있다", true], ["시장", "전시장에 갔다", false]]) assert.ok(!hit(k, s, who), s);
// The suffix list is for people only: a place named 시장 does not take 언니.
assert.ok(!hit("시장", "시장언니", false));
console.log("Korean keyword edges hold after the ending, suffix and surname additions");
