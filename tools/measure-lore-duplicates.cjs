#!/usr/bin/env node
// Measures how well two duplicate rules separate "same lorebook entry described again" from "different entry that
// looks alike", on generated fictional card pairs. Rule A is what ships now (exact signature, as appendLoreCards uses).
// Rule B is the candidate in docs/lorebook-memory-plan.md (same type + people/date guards + title/keyword overlap >= 0.6).
// This checks the RULES on synthetic pairs. It does not say how often a real model repeats entries in a real room.
"use strict";
const { load } = require("../tests/lib/policy-harness.cjs");
const ctx = load({}, ["loreSignature", "loreTerms", "normalizeLoreRules"]).ctx;

const norm = s => String(s || "").normalize("NFKC").trim().toLowerCase();
const tokens = c => new Set([...norm(c.title).split(/[\s·,/()]+/), ...ctx.loreTerms(c.keywords)].filter(t => t.length > 0));
function jaccard(a, b) { let i = 0; for (const x of a) if (b.has(x)) i++; const u = a.size + b.size - i; return u ? i / u : 0; }
function exact(a, b) { return ctx.loreSignature(a) === ctx.loreSignature(b); }
function candidate(a, b, threshold = 0.6) {
  if (a.type !== b.type) return false;
  const pa = a.people || [], pb = b.people || [];
  if (pa.length && pb.length && !pa.some(p => pb.includes(p))) return false; // different people: never a candidate
  if (norm(a.date) && norm(b.date) && norm(a.date) !== norm(b.date)) return false; // different dates: different event
  if (norm(a.title) === norm(b.title)) return true;
  return jaccard(tokens(a), tokens(b)) >= threshold;
}
const card = (type, title, body, keywords, extra = {}) => ({ type, title, body, keywords, date: "", rules: {}, people: [], ...extra });

// Same entry described again (a model re-running the analysis rarely repeats itself word for word).
const same = [];
const places = ["항구", "시장", "도서관", "언덕", "공방", "온실", "역", "광장", "다리", "정원"];
places.forEach((p, i) => {
  const base = card("place", p + " 거리", p + "는 오래된 건물이 모인 곳이다. 밤에는 등불이 켜진다.", p + ", 등불, 거리");
  same.push(["문장 다듬기", base, { ...base, body: p + "는 낡은 건물이 모여 있는 곳으로, 밤이면 등불을 켠다." }]);
  same.push(["키워드 순서·추가", base, { ...base, keywords: "등불, " + p + ", 거리, 밤" }]);
  same.push(["제목에 수식어", base, { ...base, title: p + " 거리 (옛 시가지)" }]);
  if (i % 2 === 0) same.push(["완전 동일", base, { ...base }]);
});

// Different entries that look alike. Any of these merged is a wrong merge.
const diff = [];
["민지", "도윤", "서아", "하준", "지우"].forEach((n, i) => {
  diff.push(["같은 분류·다른 날짜 사건", card("event", n + "의 출발", n + "가 첫 여행을 떠났다.", n + ", 여행", { date: "1일차", people: [n] }), card("event", n + "의 귀환", n + "가 여행에서 돌아왔다.", n + ", 여행", { date: "9일차", people: [n] })]);
  const m = ["지우", "서아", "하준", "도윤", "민지"][i];
  diff.push(["동명 호칭·다른 인물", card("character", "선생님", n + "의 스승. 엄격하다.", "선생님, 스승", { people: [n] }), card("character", "선생님", m + "의 스승. 다정하다.", "선생님, 스승", { people: [m] })]);
  diff.push(["같은 장소·다른 대상", card("place", "항구 " + n + "의 가게", "항구 모퉁이의 잡화점.", "항구, 가게"), card("place", "항구 창고", "항구 끝의 창고.", "항구, 창고")]);
  diff.push(["분류만 다름", card("place", "등불 " + n, "등불 거리의 한 곳.", "등불, 거리"), card("item", "등불 " + n, "등불 모양의 장식품.", "등불, 거리")]);
});

function score(rule) {
  const hit = same.filter(([, a, b]) => rule(a, b)).length;
  const wrong = diff.filter(([, a, b]) => rule(a, b));
  const by = {};
  for (const [k, a, b] of same) { by[k] = by[k] || [0, 0]; by[k][1]++; if (rule(a, b)) by[k][0]++; }
  return { hit, wrong, by };
}
const A = score(exact), B = score(candidate);
console.log("같은 항목 쌍 " + same.length + "개 / 닮았지만 다른 쌍 " + diff.length + "개 (가상 데이터)");
for (const [name, r] of [["현재(완전 일치)", A], ["후보(분류 + 겹침 0.6)", B]]) {
  console.log("\n" + name + ": 중복 잡음 " + r.hit + "/" + same.length + ", 오병합 " + r.wrong.length + "/" + diff.length);
  for (const [k, [h, n]] of Object.entries(r.by)) console.log("  " + k + ": " + h + "/" + n);
  for (const [k] of r.wrong) console.log("  오병합 예: " + k);
}
for (const t of [0.4, 0.5, 0.6, 0.7, 0.8]) {
  const r = score((a, b) => candidate(a, b, t));
  console.log("임계값 " + t + ": 잡음 " + r.hit + "/" + same.length + ", 오병합 " + r.wrong.length + "/" + diff.length);
}
