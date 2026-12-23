#!/usr/bin/env node
// Measures how well duplicate rules separate "same lorebook entry described again" from "different entry that
// looks alike", on generated fictional card pairs shaped like what the lorebook parser really produces:
// type is one of lore/character/relation/item/keyword/event/thread/quote (a place is type "lore"), people is empty,
// keywords never hold a character name, and keywords may be empty.
//   A  current rule: exact signature (what appendLoreCards uses)
//   B  v1 candidate: type + people/date guards + title/keyword token overlap >= 0.6 (first draft of the plan)
//   C  v2 candidate: type + date guard + title similarity AND (keyword overlap, or body overlap when keywords are empty)
// Two fixture groups: "own" (written by the rule's author, favourable) and "reviewer" (cases a reviewer supplied after
// finding B's weaknesses; C was shaped by them, so it is not an unseen test either). Neither says how often a real model
// repeats entries in a real room.
"use strict";
const { load } = require("../tests/lib/policy-harness.cjs");
const ctx = load({}, ["loreSignature", "loreTerms", "normalizeLoreRules"]).ctx;

const norm = s => String(s || "").normalize("NFKC").trim().toLowerCase();
const PUNCT = /[\s·,/()\[\]\-—:~"'「」]+/;
const compact = s => norm(s).replace(/[\s·,/()\[\]\-—:~"'「」]+/g, "");
const PARTICLES = ["에서", "으로", "의", "은", "는", "이", "가", "을", "를", "에", "로", "과", "와", "도"];
const stem = t => { for (const p of PARTICLES) if (t.length > p.length + 1 && t.endsWith(p)) return t.slice(0, -p.length); return t; };
const words = s => new Set(norm(s).split(PUNCT).filter(Boolean).map(stem));
const kwSet = k => new Set(ctx.loreTerms(k).flatMap(t => [compact(t), ...t.split(PUNCT).filter(Boolean).map(stem)]).filter(Boolean));
function jaccard(a, b) { let i = 0; for (const x of a) if (b.has(x)) i++; const u = a.size + b.size - i; return u ? i / u : 0; }
function bigrams(s) { const c = compact(s), out = new Map(); for (let i = 0; i < c.length - 1; i++) { const g = c.slice(i, i + 2); out.set(g, (out.get(g) || 0) + 1); } return out; }
function dice(a, b) { const x = bigrams(a), y = bigrams(b); let i = 0, n = 0, m = 0; for (const v of x.values()) n += v; for (const v of y.values()) m += v; for (const [g, v] of x) i += Math.min(v, y.get(g) || 0); return n + m ? 2 * i / (n + m) : 0; }
const digits = s => (String(s || "").match(/\d+/g) || []).join("-");

const exact = (a, b) => ctx.loreSignature(a) === ctx.loreSignature(b);
function v1(a, b, threshold = 0.6) {
  if (a.type !== b.type) return false;
  const pa = a.people || [], pb = b.people || [];
  if (pa.length && pb.length && !pa.some(p => pb.includes(p))) return false;
  if (norm(a.date) && norm(b.date) && norm(a.date) !== norm(b.date)) return false;
  if (norm(a.title) === norm(b.title)) return true;
  const t = s => new Set([...norm(s.title).split(/[\s·,/()]+/), ...ctx.loreTerms(s.keywords)].filter(Boolean));
  return jaccard(t(a), t(b)) >= threshold;
}
// v2: returns "candidate" or "" (never merges by itself; the plan shows candidates to the user).
function v2(a, b, o = {}) {
  const T = o.title ?? 0.6, K = o.kw ?? 0.34, B = o.body ?? 0.35;
  if (a.type !== b.type) return false;
  if (!compact(a.title) || !compact(b.title)) return false;                      // an empty title is never a match
  const pa = a.people || [], pb = b.people || [];
  if (pa.length !== pb.length && (pa.length === 0 || pb.length === 0) && (pa.length || pb.length)) return false; // people on one side only
  if (pa.length && pb.length && !pa.some(x => pb.some(y => x === y || x.includes(y) || y.includes(x)))) return false;
  const da = digits(a.date), db = digits(b.date);
  if (norm(a.date) || norm(b.date)) { if (!(da && db ? da === db : norm(a.date) === norm(b.date))) return false; } // one-sided or different date
  const titleSim = compact(a.title) === compact(b.title) ? 1 : Math.max(jaccard(words(a.title), words(b.title)), dice(a.title, b.title));
  if (titleSim < T) return false;
  const ka = kwSet(a.keywords), kb = kwSet(b.keywords);
  if (ka.size && kb.size) return jaccard(ka, kb) >= K;                             // both have keywords: they must overlap
  return dice(a.body, b.body) >= B;                                                // otherwise the text decides
}

const C = (type, title, body, keywords, extra = {}) => ({ type, title, body, keywords, date: "", rules: {}, people: [], ...extra });
const own = { same: [], diff: [] }, rev = { same: [], diff: [], gray: [] };

// own: re-described entries, shaped like real lorebook cards (type "lore", no names in keywords)
["항구", "시장", "도서관", "언덕", "공방", "온실", "역", "광장", "다리", "정원"].forEach((p, i) => {
  const base = C("lore", p + " 거리", p + "는 오래된 건물이 모인 곳이다. 밤에는 등불이 켜진다.", p + ", 등불, 거리");
  own.same.push(["문장 다듬기", base, { ...base, body: p + "는 낡은 건물이 모여 있는 곳으로, 밤이면 등불을 켠다." }]);
  own.same.push(["키워드 순서·추가", base, { ...base, keywords: "등불, " + p + ", 거리, 밤" }]);
  own.same.push(["제목 수식어", base, { ...base, title: p + " 거리 (옛 시가지)" }]);
  own.same.push(["키워드 비어 있음 + 제목 수식어", { ...base, keywords: "" }, { ...base, keywords: "", title: p + " 거리 (옛 시가지)", body: p + "는 낡은 건물이 모여 있는 곳으로, 밤이면 등불을 켠다." }]);
  if (i % 2 === 0) own.same.push(["완전 동일", base, { ...base }]);
});
["가", "나", "다", "라", "마"].forEach((n, i) => {
  own.diff.push(["같은 분류·다른 날짜 사건", C("event", "첫 여행 출발 " + n, "첫 여행을 떠났다.", "여행", { date: "1일차" }), C("event", "첫 여행 귀환 " + n, "여행에서 돌아왔다.", "여행", { date: "9일차" })]);
  own.diff.push(["같은 장소 이름·다른 대상", C("lore", "항구 잡화점 " + n, "항구 모퉁이의 잡화점. 낡은 간판.", "항구, 가게"), C("lore", "항구 창고 " + n, "항구 끝의 창고. 그물이 쌓여 있다.", "항구, 창고")]);
  own.diff.push(["분류만 다름", C("lore", "등불 " + n, "등불 거리의 한 곳.", "등불, 거리"), C("item", "등불 " + n, "등불 모양의 장식품.", "등불, 거리")]);
  own.diff.push(["제목 동일·다른 대상(키워드 있음)", C("item", "열쇠", "지하실 철문을 여는 열쇠.", "지하실, 철문"), C("item", "열쇠", "보석함을 여는 황동 열쇠.", "보석함, 황동")]);
});

// reviewer-supplied cases (Gemini 3차 검토 제시, fictional)
rev.same.push(["조사 차이(키워드 있음)", C("lore", "항구의 등대", "항구 끝에서 불을 밝히는 높은 탑.", "항구, 등대"), C("lore", "항구 등대", "항구 끝에 서서 불빛을 비추는 탑.", "항구등대, 불빛")]);
rev.same.push(["조사 차이(키워드 없음)", C("lore", "계약의 대가", "계약을 어기면 목소리를 잃는다.", ""), C("lore", "계약 대가", "계약을 어기면 목소리를 잃게 된다.", "")]);
rev.same.push(["합성어 띄어쓰기", C("lore", "붉은 달 여관", "붉은 달 아래 선 낡은 여관.", "붉은 달, 여관"), C("lore", "붉은달 여관", "붉은 달 밑에 서 있는 낡은 여관.", "붉은달여관")]);
rev.same.push(["키워드 없음 + 괄호 수식어", C("lore", "항구 거리", "항구 옆 오래된 거리.", ""), C("lore", "항구 거리 (옛 시가지)", "항구 옆의 오래된 거리다.", "")]);
rev.same.push(["구두점 표기", C("lore", "제3구역-지하수로", "제3구역 아래로 이어진 수로.", "수로"), C("lore", "[제3구역] 지하수로", "제3구역 밑으로 이어지는 수로.", "수로")]);
rev.same.push(["날짜 표기 차이", C("event", "수문 개방", "수문이 열렸다.", "수문", { date: "3일차" }), C("event", "수문 개방", "수문이 열렸다.", "수문", { date: "제3일" })]);
rev.same.push(["별칭·호칭 변경(어려움)", C("character", "강철의 기사 카엘", "북부를 지키는 기사.", "카엘, 기사단장"), C("character", "카엘 (북부 사령관)", "북부를 지키는 기사.", "사령관, 북부")]);
rev.diff.push(["빈 제목 둘", C("lore", "", "내용 가.", ""), C("lore", "", "내용 나.", "")]);
rev.diff.push(["제목 동일·키워드 배타(북문/남문)", C("character", "경비대장", "북문을 지키는 경비대장.", "북문"), C("character", "경비대장", "남문을 지키는 경비대장.", "남문")]);
rev.diff.push(["제목 동일·키워드 없음·다른 대상", C("item", "열쇠", "지하실 철문을 여는 열쇠.", ""), C("item", "열쇠", "보석함을 여는 황동 열쇠.", "")]);
rev.diff.push(["공통 키워드 과중(붉은/푸른 반지)", C("item", "붉은 반지", "불꽃을 다스리는 반지.", "반지, 유물, 고대"), C("item", "푸른 반지", "물결을 다스리는 반지.", "반지, 유물, 고대")]);
rev.diff.push(["한쪽만 날짜(시기별 상태)", C("lore", "중앙 광장", "시장이 서는 광장.", "광장"), C("lore", "중앙 광장 (봉쇄)", "병사가 막은 광장.", "광장", { date: "12일차" })]);
rev.diff.push(["people 있음 vs 없음(일반 호칭)", C("character", "선생님", "엄격한 스승.", "스승", { people: ["가"] }), C("character", "선생님", "다정한 스승.", "스승", { people: [] })]);
rev.gray.push(["같은 장소·상태만 바뀜(날짜 없음) — 갱신 후보가 맞을 수 있음", C("lore", "항구 거리", "상점이 늘어선 거리.", "항구, 거리, 상점"), C("lore", "항구 거리", "폐허가 된 거리.", "항구, 거리, 폐허")]);

function run(name, set) {
  console.log("\n== " + name + ": 같은 항목 " + set.same.length + "쌍 / 다른 항목 " + set.diff.length + "쌍" + (set.gray ? " / 판단 보류 " + set.gray.length + "쌍" : ""));
  for (const [label, rule] of [["A 현재(완전 일치)", exact], ["B v1 후보", (a, b) => v1(a, b)], ["C v2 후보", (a, b) => v2(a, b)]]) {
    const hit = set.same.filter(([, a, b]) => rule(a, b)), wrong = set.diff.filter(([, a, b]) => rule(a, b));
    const missed = set.same.filter(([, a, b]) => !rule(a, b)).map(x => x[0]);
    console.log(label + ": 잡음 " + hit.length + "/" + set.same.length + ", 오병합 " + wrong.length + "/" + set.diff.length +
      (set.gray ? ", 보류 후보 " + set.gray.filter(([, a, b]) => rule(a, b)).length + "/" + set.gray.length : ""));
    if (label.startsWith("C")) { if (missed.length) console.log("   놓침: " + [...new Set(missed)].join(" · ")); if (wrong.length) console.log("   오병합: " + [...new Set(wrong.map(x => x[0]))].join(" · ")); }
  }
}
run("own(실제 스키마로 재작성)", own);
run("reviewer(Gemini 제시 사례)", rev);
console.log("\nC 임계값 변화 (own + reviewer 합산):");
const all = { same: [...own.same, ...rev.same], diff: [...own.diff, ...rev.diff] };
for (const t of [0.5, 0.6, 0.7]) for (const k of [0.2, 0.34, 0.5]) {
  const hit = all.same.filter(([, a, b]) => v2(a, b, { title: t, kw: k })).length, bad = all.diff.filter(([, a, b]) => v2(a, b, { title: t, kw: k })).length;
  console.log("  제목 " + t + " · 키워드 " + k + ": 잡음 " + hit + "/" + all.same.length + ", 오병합 " + bad + "/" + all.diff.length);
}
