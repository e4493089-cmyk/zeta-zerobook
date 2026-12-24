#!/usr/bin/env node
// Measures keyword matching on labelled fictional sentences. Three rules are compared:
//   legacy   plain substring (what the old injection mode still does; its output must stay byte-identical)
//   current  termInText: Korean front-syllable edge, closed particle list, surname exception, Latin edges
//   stem     the proposal's idea: remove one longest particle from the text token, keep the body when it would
//            drop below 2 syllables, then compare whole tokens (no front-edge check beyond the token start)
// Then it shows what a "common word" cut (words in many recent turns) would change. Every sentence is invented
// by the author of this tool, so the numbers say which rule fails which kind of sentence, not how often it happens in a room.
"use strict";
const { load } = require("../tests/lib/policy-harness.cjs");
const ctx = load({}, ["termInText", "KO_PARTICLES", "KO_SURNAMES", "KO_SURNAMES2", "KO_PERSON_SUFFIX"]).ctx;
// [keyword, sentence, shouldMatch, isPerson, kind]
const C = [];
const add = (k, s, y, who, kind) => C.push([k, s, y, who === true, kind]);
for (const [k, y, n] of [
  ["민지", ["민지는 약초를 캤다", "민지와 함께 갔다", "김민지가 웃었다", "민지에게 말했다", "민지! 어디 가?", "그건 민지의 가게야"], ["자민지가 왔다", "민지아빠가 왔다", "한민지원자"]],
  ["도윤", ["도윤이 문을 열었다", "도윤한테 물었다", "도윤은 조용했다"], ["도윤리가 있다", "이도윤리학"]],
]) { y.forEach(s => add(k, s, true, true, "person")); n.forEach(s => add(k, s, false, true, "person-in-word")); }
for (const [k, y, n] of [
  ["시장", ["새벽 시장에 갔다", "시장은 열려 있었다", "시장에서 샀다"], ["전시장에 갔다", "대형시장터가 있다"]],
  ["사과", ["사과를 먹었다", "사과는 빨갛다"], ["인사과에 갔다", "사과문을 썼다"]],
  ["등불", ["등불을 띄웠다", "등불이 꺼졌다"], ["가로등불빛이 흔들렸다"]],
  ["항구", ["항구로 갔다", "항구는 조용하다"], ["항구적인 평화"]],
]) { y.forEach(s => add(k, s, true, false, "thing")); n.forEach(s => add(k, s, false, false, "thing-in-word")); }
for (const [k, y, n] of [["새벽 시장", ["새벽시장에 갔다", "새벽 시장은 붐볐다"], ["새벽 시장터"]]]) { y.forEach(s => add(k, s, true, false, "spacing")); n.forEach(s => add(k, s, false, false, "spacing")); }
add("Elara", "Elara smiled", true, true, "latin"); add("Elara", "Elarace smiled", false, true, "latin");
add("민지", "민지한복을 샀다", false, true, "person-in-word"); // Design choice, not a defect: a compound that merely starts with the keyword is another word (like 민지한복).
add("약초", "약초가게로 갔다", false, false, "compound-after");

// Cost check for the 2026-12 patch (new endings, kin/title suffixes, more surnames): sentences that must stay unmatched.
add("민지", "민지대장간에 갔다", false, true, "patch-cost"); add("도윤", "도윤형광등을 켰다", false, true, "patch-cost");
add("민지", "민지양념치킨을 먹었다", false, true, "patch-cost"); add("도윤", "도윤군대에 갔다", false, true, "patch-cost");
add("시장", "시장언니가 왔다", false, false, "patch-cost"); add("하나", "방하나를 빌렸다", false, true, "patch-cost");
add("폐업", "폐업했다니 놀랍다", false, false, "patch-cost"); add("폐업", "폐업도장을 찍었다", false, false, "patch-cost");
add("민지", "민지한테서 들었다", true, true, "patch-gain"); add("폐업", "가게가 폐업했대", true, false, "patch-gain");
add("민지", "민지언니가 불렀다", true, true, "patch-gain"); add("민지", "진민지가 웃었다", true, true, "patch-gain");
add("민지", "남궁민지가 들어왔다", true, true, "patch-gain"); add("민지", "민지뿐이었어", true, true, "patch-gain");
const legacy = (k, s) => s.normalize("NFKC").toLowerCase().includes(k.normalize("NFKC").toLowerCase());
// Same two passes as loreActivation(strict): exact spacing first, then spacing-free for keywords of 3+ syllables.
const current = (k, s, who) => { const h = s.normalize("NFKC").toLowerCase(), t = k.normalize("NFKC").toLowerCase(); if (ctx.termInText(h, t, false, who)) return true; return /^[가-힣]{3,}$/.test(t.replace(/[ \t]+/g, "")) && ctx.termInText(h, t, true, who); };
const PARTS = ["으로부터", "에게서", "한테서", "에게", "에서", "으로", "까지", "부터", "처럼", "보다", "이랑", "하고", "한테", "이", "가", "은", "는", "을", "를", "의", "도", "만", "와", "과", "에", "로", "야", "아"];
const stripOne = t => { if (/[a-z0-9]/i.test(t)) return t; for (const p of PARTS) if (t.length - p.length >= 2 && t.endsWith(p)) return t.slice(0, -p.length); return t; };
const stem = (k, s) => s.normalize("NFKC").toLowerCase().split(/[^가-힣a-z0-9]+/i).filter(Boolean).some(tok => stripOne(tok) === k.replace(/\s+/g, "").normalize("NFKC").toLowerCase() || tok === k.normalize("NFKC").toLowerCase());
const rules = { legacy: (k, s) => legacy(k, s), current: (k, s, w) => current(k, s, w), stem: (k, s) => stem(k, s) };
const tally = {};
for (const [name, f] of Object.entries(rules)) {
  const t = { missed: [], wrong: [] };
  for (const [k, s, y, w, kind] of C) { const got = f(k, s, w); if (y && !got) t.missed.push(`${k} / ${s}`); if (!y && got) t.wrong.push(`${k} / ${s}`); }
  tally[name] = t;
}
const pos = C.filter(c => c[2]).length, neg = C.length - pos;
console.log(`cases: ${C.length} (should match ${pos}, should not ${neg})`);
for (const [n, t] of Object.entries(tally)) {
  console.log(`\n[${n}] missed ${t.missed.length}/${pos}  false hits ${t.wrong.length}/${neg}`);
  t.missed.forEach(x => console.log("   missed:", x)); t.wrong.forEach(x => console.log("   false :", x));
}
// Common-word cut: a keyword present in many of the last N turns fires almost every turn.
const turns = Array.from({ length: 60 }, (_, i) => (i % 5 === 0 ? "민지와 새벽 시장에 갔다" : "집에서 이야기를 나눴다") + " " + (i % 3 === 0 ? "집으로 돌아왔다" : "밖은 어두웠다"));
const share = k => turns.filter(t => current(k, t, false)).length / turns.length;
console.log("\ncommon-word check on 60 invented turns:");
for (const k of ["집", "시장", "민지"]) { const sh = share(k); console.log(`  '${k}' appears in ${(sh * 100).toFixed(0)}% of turns -> ${sh >= 0.2 ? "would be cut by a 20% rule" : "kept"}`); }

// Counterexamples a reviewer (Gemini) ran against the current rule; reproduced here as a baseline before any change.
// [keyword, sentence, isPerson, expected]. "사과했다" is left out as a defect: the sentence really uses the word 사과.
const R = [
  ["폐업", "그 가게 폐업했대", false, true], ["폐업", "결국 폐업했잖아", false, true], ["폐업", "어제 폐업했더라", false, true],
  ["폐업", "폐업했거든", false, true], ["폐업", "폐업했구나", false, true], ["폐업", "폐업해도 돼", false, true], ["폐업", "폐업해야 해", false, true],
  ["민지", "민지언니가 불렀다", true, true], ["도윤", "도윤선배랑 밥 먹었다", true, true],
  ["민지", "진민지가 웃었다", true, true], ["도윤", "방도윤이 대답했다", true, true], ["민지", "남궁민지가 들어왔다", true, true],
  ["민지", "민지뿐이었어", true, true],
  ["시장", "배가 시장하다", false, false], ["하나", "왜 안하나 싶었다", true, false], ["나라", "한나라의 역사", true, false]
];
let bad = 0;
console.log("\nreviewer counterexamples against the current rule:");
for (const [k, s, w, want] of R) { const got = current(k, s, w); if (got !== want) { bad++; console.log(`  ${want ? "missed" : "false hit"}: ${k} / ${s}`); } }
console.log(`  ${bad}/${R.length} differ from what a reader expects (an excluded keyword that is missed also fails to block its card)`);
