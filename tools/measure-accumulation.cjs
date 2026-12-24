#!/usr/bin/env node
// Measures what piles up in the chat when injection runs for many turns in a row. Zeta cannot edit earlier messages, so
// every injected block stays in the history: the SUM over turns is what the short-term memory pays, not one injection.
// Synthetic room, fictional data. Light turns (between full blocks) use lore-only selection as the real cycle does.
"use strict";
const { env } = require("../tests/lib/policy-run.cjs");
const { T, L } = require("../tests/lib/policy-fixture.cjs");
const ctx = env();
function rng(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const PEOPLE = ["민지", "도윤", "서아", "하준", "지우", "예린", "시우", "나연", "태오", "유나"];
const THINGS = ["은빛 열쇠", "푸른 지도", "낡은 시계", "붉은 반지", "검은 상자", "금빛 나침반", "하얀 편지", "작은 등대", "깨진 거울", "오래된 악보"];
const PLACES = ["항구", "시장", "도서관", "언덕", "공방", "온실", "역", "광장", "다리", "정원"];
function build(historyTurns, bigLore = 0) {
  const r = rng(7), cards = [], lines = [], ev = Math.floor(historyTurns / 4);
  cards.push(T("fx", "fixed", "세계 규칙", "마법은 새벽에만 쓸 수 있다.", { mode: "always", importance: 5 }));
  cards.push(T("st", "state", "현재 상태", "주인공은 항구 도시에서 지낸다.", { mode: "always", updatedAt: ev + 10 }));
  PEOPLE.forEach((p, i) => {
    cards.push(T("ch" + i, "character", p, p + "의 성격과 직업 설명. " + "가나다 ".repeat(20), { people: [p], keywords: p }));
    cards.push(T("rl" + i, "relation", p + "와 주인공", p + "와 주인공의 현재 관계 설명. " + "라마바 ".repeat(15), { people: [p], keywords: p }));
  });
  PLACES.forEach((pl, i) => cards.push(L("lo" + i, pl, pl + "에 대한 설정. " + "사아자 ".repeat(25), pl)));
  // Optional large lorebook: entries keyed on names and objects that come up often in the story.
  for (let i = 0; i < bigLore; i++) { const k = i % 2 ? THINGS[i % 10] : PEOPLE[i % 10]; cards.push(L("big" + i, k + " 설정 " + i, k + "에 대한 상세 설정. " + "가나다라 ".repeat(60), k, { importance: 1 + (i % 5) })); }
  for (let e = 0; e < ev; e++) {
    const p = Math.floor(r() * 10), th = Math.floor(r() * 10), pl = Math.floor(r() * 10);
    cards.push(T("ev" + e, "event", PEOPLE[p] + "와 " + THINGS[th] + " " + e, PEOPLE[p] + "가 " + PLACES[pl] + "에서 " + THINGS[th] + "에 얽힌 일을 겪었다 (사건 " + e + "). " + "차카타 ".repeat(12), { people: [PEOPLE[p]], keywords: THINGS[th], updatedAt: e + 1, sourceRefs: ["r" + e], importance: 2 + (e % 4) }));
    lines.push("사건 " + e + ": " + PEOPLE[p] + "가 " + PLACES[pl] + "에서 " + THINGS[th] + " 일을 겪었다.");
  }
  return { cards, turns: [], narrative: { text: lines.slice(-ev / 3 | 0).join(" ").slice(-6000), refs: [], stale: false } };
}
// A scene keeps the same person/place/thing in view for several turns (real stories do), then moves on.
function story(n, seed) {
  const r = rng(seed), out = []; let p = 0, pl = 0, th = 0, left = 0;
  for (let t = 0; t < n; t++) {
    if (left <= 0) { p = Math.floor(r() * 10); pl = Math.floor(r() * 10); th = Math.floor(r() * 10); left = 4 + Math.floor(r() * 8); }
    left--;
    out.push(PEOPLE[p] + "는 " + PLACES[pl] + "에서 " + (r() < 0.5 ? THINGS[th] + " 이야기를 꺼냈다" : "조용히 웃었다"));
  }
  return out;
}
const MODES = { "기존 방식": null, "혼합형": { preset: "mixed" }, "로어북 전용": { preset: "lore" } };
function run(room, queries, allowed, every, budget) {
  let total = 0, light = 0, full = 0, repeat = 0, seen = 0, peak = 0, retainedMap = {};
  let prev = new Set(), recent = [];
  queries.forEach((q, t) => {
    const isFull = every <= 1 || t % every === 0;
    const r = ctx.memoryWithCards(room, q, allowed, "", retainedMap, {}, budget, false, null, !isFull);
    total += r.text.length; peak = Math.max(peak, r.text.length);
    if (isFull) full += r.text.length; else light += r.text.length;
    const ids = r.picked.map(p => p.id);
    const win = new Set(recent.flat());
    for (const id of ids) { seen++; if (win.has(id)) repeat++; }
    recent.push(ids); if (recent.length > 5) recent.shift();
  });
  return { total, full, light, peak, repeatPct: seen ? Math.round(repeat / seen * 100) : 0, perTurn: Math.round(total / queries.length) };
}
const TURNS = 100, rows = [];
const BIG = Number((process.argv.find(a => a.startsWith("--lore=")) || "--lore=0").slice(7));
const room = build(1000, BIG), queries = story(TURNS, 11);
for (const allowed of [6000, 20000]) for (const every of [1, 10, 20]) for (const [name, budget] of Object.entries(MODES)) {
  const x = run(room, queries, allowed, every, budget);
  rows.push({ 한도: allowed, 주기: every === 1 ? "매턴 전체" : every + "턴마다", 방식: name, "100턴 누적 글자": x.total, "턴당 평균": x.perTurn, "최대 1회": x.peak, "전체 블록 합": x.full, "사이 턴 로어북 합": x.light, "최근 5턴 안 재주입 %": x.repeatPct });
}
console.log("\n## 가상 방(기억 카드 약 " + room.cards.length + "개) · 장면이 4~11턴 이어지는 가상 이야기 " + TURNS + "턴 연속 주입");
console.table(rows);
if (process.argv.includes("--json")) require("fs").writeFileSync(process.argv[process.argv.indexOf("--json") + 1], JSON.stringify(rows, null, 1));
