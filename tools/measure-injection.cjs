#!/usr/bin/env node
// Compares injection modes on a generated fictional room: how much text goes in, how long selection takes, and
// whether the memory a question needs is among what was injected. No real conversations. The room is synthetic, so the
// numbers show relative behaviour of the modes, not how a real story will go.
"use strict";
const { env } = require("../tests/lib/policy-run.cjs");
const { T, L } = require("../tests/lib/policy-fixture.cjs");
const ctx = env();
function rng(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const PEOPLE = ["민지", "도윤", "서아", "하준", "지우", "예린", "시우", "나연", "태오", "유나"];
const THINGS = ["은빛 열쇠", "푸른 지도", "낡은 시계", "붉은 반지", "검은 상자", "금빛 나침반", "하얀 편지", "작은 등대", "깨진 거울", "오래된 악보"];
const PLACES = ["항구", "시장", "도서관", "언덕", "공방", "온실", "역", "광장", "다리", "정원"];

function build(turns, seed = 7) {
  const r = rng(seed), cards = [], truth = [];
  const eventCount = Math.floor(turns / 4);
  cards.push(T("fx", "fixed", "세계 규칙", "마법은 새벽에만 쓸 수 있다.", { mode: "always", importance: 5 }));
  cards.push(T("st", "state", "현재 상태", "주인공은 항구 도시에서 지낸다.", { mode: "always", updatedAt: eventCount + 10 }));
  PEOPLE.forEach((p, i) => {
    cards.push(T("ch" + i, "character", p, p + "의 성격과 직업 설명. " + "가나다 ".repeat(20), { people: [p], keywords: p }));
    cards.push(T("rl" + i, "relation", p + "와 주인공", p + "와 주인공의 현재 관계 설명. " + "라마바 ".repeat(15), { people: [p], keywords: p }));
  });
  PLACES.forEach((pl, i) => cards.push(L("lo" + i, pl, pl + "에 대한 설정. " + "사아자 ".repeat(25), pl)));
  const lines = [];
  for (let e = 0; e < eventCount; e++) {
    const p = Math.floor(r() * PEOPLE.length), th = Math.floor(r() * THINGS.length), pl = Math.floor(r() * PLACES.length);
    const body = PEOPLE[p] + "가 " + PLACES[pl] + "에서 " + THINGS[th] + "에 얽힌 일을 겪었다 (사건 " + e + "). " + "차카타 ".repeat(12);
    cards.push(T("ev" + e, "event", PEOPLE[p] + "와 " + THINGS[th] + " " + e, body, { people: [PEOPLE[p]], keywords: THINGS[th], date: "", updatedAt: e + 1, sourceRefs: ["r" + e], importance: 2 + (e % 4) }));
    lines.push([e, "사건 " + e + ": " + PEOPLE[p] + "가 " + PLACES[pl] + "에서 " + THINGS[th] + " 일을 겪었다."]);
    if (e % 15 === 0) cards.push(T("th" + e, "thread", PEOPLE[p] + "의 " + THINGS[th] + " 문제", PEOPLE[p] + "가 " + THINGS[th] + "을 찾는 일은 아직 끝나지 않았다.", { life: "pending", people: [PEOPLE[p]], keywords: THINGS[th], updatedAt: e + 1, importance: 4 }));
    // Questions: a keyword question about this event, a person-only question about an open thread.
    truth.push({ kind: "keyword", q: PEOPLE[p] + "는 " + THINGS[th] + " 이야기를 꺼냈다", need: ["ev" + e], age: eventCount - e, person: PEOPLE[p] });
  }
  // A real summary keeps the recent third in some detail and compresses the rest; it is capped at 6,000 characters.
  const summary = lines.filter(([e]) => e >= eventCount * 0.67).map(x => x[1]).join(" ").slice(-6000);
  const room = { cards, turns: [], narrative: { text: summary, refs: [], stale: false } };
  const open = cards.filter(c => c.type === "thread");
  const sample = [];
  for (let i = 0; i < truth.length; i += Math.max(1, Math.floor(truth.length / 60))) sample.push(truth[i]);
  for (const t of open.slice(0, 20)) sample.push({ kind: "open-thread", q: t.people[0] + "가 조용히 웃었다", need: [t.id], age: 0, person: t.people[0] });
  return { room, sample, summary };
}
const MODES = {
  "기존 방식": null,
  "요약 중심": { preset: "custom", items: { narrative: "on", lore: "off", characters: "off", relations: "off", timeline: "off", state: "on", threads: "off", world: "off" } },
  "혼합형": { preset: "mixed" },
  "로어북 전용": { preset: "lore" }
};
function measure(turns, allowed) {
  const { room, sample, summary } = build(turns);
  const rows = [];
  for (const [name, budget] of Object.entries(MODES)) {
    let chars = [], hit = 0, keywordHit = 0, keywordN = 0, oldHit = 0, oldN = 0, openHit = 0, openN = 0, unrelated = 0, picks = 0, t0 = process.hrtime.bigint();
    for (const s of sample) {
      const r = ctx.memoryWithCards(room, s.q, allowed, "", {}, {}, budget);
      chars.push(r.text.length);
      const ids = new Set(r.picked.map(p => p.id));
      const found = s.need.every(id => ids.has(id) || (r.text.includes(id.replace(/^ev/, "사건 ") + ":") && summary.includes("사건 " + id.slice(2) + ":")));
      if (found) hit++;
      if (s.kind === "keyword") { keywordN++; if (found) keywordHit++; if (s.age > turns / 4 * 0.67) { oldN++; if (found) oldHit++; } }
      else { openN++; if (found) openHit++; }
      for (const p of r.picked) { if (/^(fx|st|narrative|al)/.test(p.id)) continue; picks++; const c = room.cards.find(x => x.id === p.id); if (c && c.people?.length && !c.people.includes(s.person)) unrelated++; }
    }
    const ms = Number(process.hrtime.bigint() - t0) / 1e6 / sample.length;
    chars.sort((a, b) => a - b);
    rows.push({ 방식: name, "평균 글자": Math.round(chars.reduce((a, b) => a + b, 0) / chars.length), "최대 글자": chars.at(-1), "평균 추정 토큰(대략)": ctx.estimateTokenRange(chars.reduce((a, b) => a + b, 0) / chars.length).join("~"), "전체 필요기억 포함": (hit / sample.length * 100).toFixed(0) + "%", "키워드 질문": (keywordHit / keywordN * 100).toFixed(0) + "%", "요약에서 빠진 오래된 사건": oldN ? (oldHit / oldN * 100).toFixed(0) + "%" : "-", "진행 중 사건(키워드 없음)": openN ? (openHit / openN * 100).toFixed(0) + "%" : "-", "다른 인물 기억 비율": picks ? (unrelated / picks * 100).toFixed(0) + "%" : "0%", "선택 ms/턴": ms.toFixed(2) });
  }
  return rows;
}
const out = [];
for (const [turns, allowed] of [[200, 6000], [1000, 6000], [2000, 6000], [2000, 10000], [2000, 20000]]) {
  const t = Date.now();
  console.log("\n## 가상 대화 " + turns + "턴 · 주입 한도 " + allowed + "자 (카드 약 " + Math.floor(turns / 4 + 40) + "개)");
  const rows = measure(turns, allowed);
  console.table(rows);
  out.push({ turns, allowed, rows });
}
if (process.argv.includes("--json")) require("fs").writeFileSync(process.argv[process.argv.indexOf("--json") + 1], JSON.stringify(out, null, 1));
