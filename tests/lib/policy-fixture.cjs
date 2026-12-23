// Deterministic fictional room used by the injection tests. No real conversation text.
"use strict";
const T = (id, type, title, body, extra = {}) => ({ id, type, title, body, collection: "memory", mode: "auto", keywords: "", updatedAt: 100, importance: 3, sourceRefs: [], people: [], ...extra });
const L = (id, title, body, keywords, extra = {}) => ({ id, type: "lore", title, body, collection: "lore", mode: "auto", keywords, rules: {}, updatedAt: 100, importance: 3, sourceRefs: [], people: [], ...extra });

function makeRoom(extraLore = 0) {
  const cards = [
    T("fx1", "fixed", "세계 규칙", "이 세계에서 마법은 새벽에만 쓸 수 있다.", { mode: "always", importance: 5 }),
    T("st1", "state", "현재 상태", "주인공은 항구 도시 하르벤에서 약초 가게를 돕고 있다.", { mode: "always", updatedAt: 300 }),
    T("ch1", "character", "민지", "약초 가게 주인. 침착하고 말수가 적다.", { people: ["민지"], keywords: "민지,약초 가게 주인" }),
    T("ch2", "character", "도윤", "항구 경비대원. 주인공에게 호의적이다.", { people: ["도윤"], keywords: "도윤,경비대원" }),
    T("rl1", "relation", "민지와 주인공", "민지는 주인공을 제자처럼 아끼지만 속마음은 드러내지 않는다.", { people: ["민지"], keywords: "민지" }),
    T("rl2", "relation", "도윤과 주인공", "도윤은 주인공의 안전을 신경 쓴다.", { people: ["도윤"], keywords: "도윤" }),
    T("ev1", "event", "항구 축제", "봄 항구 축제에서 주인공과 민지가 처음 등불을 띄웠다.", { date: "2024-04-02", people: ["민지"], keywords: "축제,등불", sourceRefs: ["r1"] }),
    T("ev2", "event", "폭풍 밤", "폭풍이 몰아친 밤 도윤이 주인공을 구했다.", { date: "2024-05-10", people: ["도윤"], keywords: "폭풍", sourceRefs: ["r2"] }),
    T("ev3", "event", "열쇠 분실", "민지가 창고 열쇠를 잃어버렸다고 털어놓았다.", { date: "2024-06-01", people: ["민지"], keywords: "열쇠,창고", sourceRefs: ["r3"], importance: 4 }),
    T("th1", "thread", "사라진 열쇠", "창고 열쇠의 행방은 아직 밝혀지지 않았다.", { life: "pending", keywords: "열쇠", people: ["민지"], importance: 4 }),
    T("th2", "thread", "끝난 약속", "도윤과의 순찰 약속은 지켜졌다.", { life: "resolved", keywords: "순찰", people: ["도윤"] }),
    T("kn1", "knowledge", "민지의 비밀", "민지는 열쇠가 어디 있는지 짐작하지만 아직 말하지 않았다.", { people: ["민지"], knows: ["민지"], notKnows: ["주인공"], keywords: "열쇠" }),
    T("pl1", "place", "하르벤 항구", "붉은 지붕의 항구 도시. 새벽 시장이 유명하다.", { keywords: "하르벤,항구" }),
    T("al1", "world", "상시 메모", "AI가 상시로 둔 설정 메모.", { mode: "always", importance: 2 }),
    T("al2", "world", "사용자 상시 메모", "사용자가 직접 고정한 설정 메모.", { mode: "always", locked: true, importance: 4 }),
    L("lo1", "새벽 시장", "새벽 시장은 해 뜨기 전 한 시간만 열린다.", "새벽 시장,시장"),
    L("lo2", "붉은 등불", "붉은 등불은 항구 축제의 상징이다.", "등불"),
    L("lo3", "민지 약초 가게", "가게 뒷문은 골목으로 이어진다.", "약초 가게", { rules: { excluded: "폐업" } }),
    L("lo4", "경비대 초소", "초소 열쇠함은 도윤만 연다.", "초소", { rules: { required: "도윤" } }),
    L("lo5", "미지", "다른 인물 미지에 대한 메모.", "미지"),
    L("lo6", "자민당 모임", "정치 모임 설정.", "자민당")
  ];
  for (let i = 0; i < extraLore; i++) cards.push(L("bulk" + i, "장소" + i, "장소" + i + "에 대한 설명. " + "가나다라마바사 ".repeat(30), "장소" + i + ",지명" + i, { importance: 1 + (i % 5) }));
  return { cards, turns: [], narrative: { text: "요약: 주인공은 하르벤에 도착해 민지의 가게를 돕는다. 축제와 폭풍을 거쳐 신뢰가 쌓였고 열쇠 분실이 남은 숙제다.", refs: [], stale: false } };
}
const QUERIES = ["민지와 새벽 시장에 가자", "오늘은 등불 이야기를 해 줘", "도윤이 초소에서 기다린대", "열쇠는 어디 있을까", "폭풍 밤이 생각나", "미지네 집에 갔다", "자민당 이야기는 그만하자", "아무 일 없이 걷는다", "김민지가 웃었다", "민지는 폐업 이야기를 꺼냈다"];
module.exports = { makeRoom, QUERIES, T, L };
