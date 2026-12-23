// Injection policy: item switches, presets, flexible lorebook share, strict Korean keyword matching, chained recall,
// the always-on share and the fail-closed rule. The legacy preset must stay byte-identical to the behaviour
// recorded before the policy existed (tests/golden/injection-legacy.json). Fictional data only.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { env, snapshot, makeRoom, QUERIES } = require("./lib/policy-run.cjs");
const { T, L } = require("./lib/policy-fixture.cjs");
const ctx = env();
const run = (room, q, budget, allowed = 6000, onlyLore = false, retained = {}) => ctx.memoryWithCards(room, q, allowed, "", retained, {}, budget, false, null, onlyLore);
const J = v => JSON.stringify(v);
const ids = r => r.picked.map(p => p.id);

// ---- the legacy preset is unchanged ----
{
  const golden = JSON.parse(fs.readFileSync(__dirname + "/golden/injection-legacy.json", "utf8"));
  const room = makeRoom(0);
  const now = { auto: snapshot(ctx, room, null), custom: snapshot(ctx, room, { mode: "custom" }), lore: snapshot(ctx, room, null, { onlyLore: true }), small: snapshot(ctx, room, null, { allowed: 900 }) };
  assert.equal(J(now), J(golden), "legacy output must match the recorded baseline exactly");
  assert.equal(J(snapshot(ctx, room, { preset: "legacy" })), J(golden.auto), "an explicit legacy preset equals no policy");
  assert.equal(J(snapshot(ctx, room, { preset: "nonsense", items: { narrative: "off" } })), J(golden.auto), "unknown preset falls back to legacy and ignores items");
  assert.equal(J(snapshot(ctx, room, { preset: "legacy", items: { narrative: "off", lore: "off" } })), J(golden.auto), "items are ignored unless the preset is custom");
}

// ---- normalisation ----
{
  const n = ctx.normalizeInjectionBudget;
  assert.equal(n(null).preset, "legacy");
  assert.equal(J(Object.values(n(null).items)), J(Array(8).fill("on")));
  assert.equal(n({ preset: "lore" }).items.narrative, "off");
  assert.equal(n({ preset: "custom", items: { narrative: "off", timeline: "related", state: "related", bogus: "off" } }).items.timeline, "related");
  assert.equal(n({ preset: "custom", items: { state: "related" } }).items.state, "on", "a level an item does not support is replaced by on");
  assert.equal(n({ chain: { depth: 9, max: 99 } }).chain.depth, 2);
  assert.equal(n({ chain: { depth: 9, max: 99 } }).chain.max, 12);
  assert.equal(n({ alwaysShare: 1 }).alwaysShare, 5);
  assert.equal(n({ alwaysShare: 500 }).alwaysShare, 100);
  assert.equal(J(n(n({ preset: "custom", items: { lore: "off" } }))), J(n({ preset: "custom", items: { lore: "off" } })), "normalising twice changes nothing");
  // Settings saved by an older version (no policy fields) read as legacy with the old caps and counts.
  const old = n({ mode: "custom", caps: { lore: 1234 }, counts: { lore: 3 } });
  assert.equal(old.preset, "legacy"); assert.equal(old.caps.lore, 1234); assert.equal(old.counts.lore, 3);
}

// ---- lorebook-only preset ----
{
  const room = makeRoom(0), lore = { preset: "lore" };
  for (const q of QUERIES) {
    const r = run(room, q, lore);
    assert.ok(!r.text.includes("요약: 주인공"), "no long-term summary text: " + q);
    assert.ok(!ids(r).includes("narrative"));
    assert.ok(r.skipped.some(s => s.reason === "주입 꺼짐 · 장기기억 요약"), "the summary is reported as switched off");
    assert.ok(ids(r).includes("fx1") && ids(r).includes("st1"), "fixed setting and current state stay on");
    assert.ok(ids(r).includes("al2"), "a card the user pinned stays always-on");
    assert.ok(!ids(r).includes("al1"), "an AI-chosen always card becomes related-only");
    assert.ok(ids(r).includes("th1"), "an unresolved event stays without a keyword");
    assert.ok(!r.picked.some(p => p.id === "th2" && p.reason === "진행 중 사건 유지"), "a resolved event is not kept without a reason");
  }
  assert.ok(ids(run(room, "민지와 새벽 시장에 가자", lore)).includes("lo1"), "a lorebook entry still fires on its keyword");
  assert.ok(ids(run(room, "민지와 새벽 시장에 가자", lore)).includes("ch1"), "a related note is recalled when the scene mentions it");
  assert.ok(!ids(run(room, "아무 일 없이 걷는다", lore)).includes("ch1"), "nothing unrelated is added");
  // Fail closed: with no summary switch, no keyword hit and no always-on card, nothing is injected (never the full summary).
  const bare = { cards: [L("a", "시장", "시장 설명", "새벽 시장")], turns: [], narrative: { text: "긴 요약 ".repeat(50), refs: [], stale: false } };
  const r = run(bare, "아무 말 없이 걷는다", lore);
  assert.equal(r.text, "", "nothing matched: empty selection");
  assert.ok(run(bare, "아무 말 없이 걷는다", null).text.includes("긴 요약"), "the legacy preset still injects the summary");
  // Collection is untouched by injection settings.
  assert.equal(room.cards.length, makeRoom(0).cards.length);
}

// ---- item switches ----
{
  const room = makeRoom(0), q = "민지와 새벽 시장에 가자";
  const off = (k, v = "off") => run(room, q, { preset: "custom", items: { [k]: v } });
  assert.ok(!ids(off("characters")).includes("ch1") && !ids(off("characters")).includes("kn1"));
  assert.ok(off("characters").skipped.some(s => s.id === "ch1" && s.reason === "주입 꺼짐 · 인물 카드"));
  assert.ok(ids(off("characters")).includes("rl1"), "other items are unaffected");
  assert.ok(!ids(off("relations")).includes("rl1"));
  assert.ok(!ids(off("timeline")).includes("ev1") && !ids(off("timeline")).includes("ev3"));
  assert.ok(!ids(off("lore")).includes("lo1"));
  assert.ok(!ids(off("state")).includes("fx1") && !ids(off("state")).includes("st1"));
  assert.ok(!ids(off("narrative")).includes("narrative"));
  assert.ok(!ids(off("world")).includes("pl1"));
  assert.ok(ids(run(room, q, { preset: "custom" })).includes("narrative"), "custom with every item on keeps the summary");
}

// ---- strict Korean keyword matching ----
{
  const card = (kw, rules = {}, type) => ({ id: "x", keywords: kw, rules, type });
  const hit = (kw, text, strict = true, rules, type) => ctx.loreActivation(card(kw, rules, type), text.normalize("NFKC").toLowerCase(), "", false, strict).ok;
  for (const t of ["민지는 웃었다", "민지와 걸었다", "민지가", "그 민지.", "민지", "민지네 집", "민지에게서 들었다"]) assert.ok(hit("민지", t), "matches: " + t);
  for (const t of ["자민지에 갔다", "민지아빠가 왔다", "민지원이 왔다", "정말민지"]) assert.ok(!hit("민지", t), "no match: " + t);
  // Spec change (1.10.66): a surname in front is allowed only for keywords of people cards.
  assert.ok(hit("민지", "김민지가 왔다", true, undefined, "character") && hit("민지", "김민지가 왔다", true, undefined, "relation"), "person card: surname allowed");
  assert.ok(!hit("민지", "김민지가 왔다") && !hit("민지", "김민지가 왔다", true, undefined, "lore"), "non-person card: no surname");
  assert.ok(!hit("시장", "전시장에 갔다", true, undefined, "lore") && !hit("시간", "장시간 기다렸다", true, undefined, "lore"), "common nouns are not matched through a surname");
  assert.ok(hit("시장", "시장에 갔다", true, undefined, "lore") && hit("시간", "시간이 없다", true, undefined, "lore"), "plain place and thing words still match");
  assert.ok(!hit("민지", "도장민지가 왔다", true, undefined, "character"), "a surname after another syllable stays blocked");
  assert.ok(hit("민지", "민지아빠가 왔다", false), "the legacy matcher still matches inside another word");
  assert.ok(!hit("민", "민주주의가 왔다") && !hit("민", "자민당이 왔다"), "a one-syllable keyword never fires inside another word");
  assert.ok(hit("문", "문을 열었다") && !hit("문", "문제가 생겼다"), "a one-syllable keyword needs a word edge");
  assert.ok(hit("alex", "Alex가 왔다") && hit("alex", "alex."), "latin key with edges");
  assert.ok(!hit("alex", "alexander came") && !hit("ex", "alex came"), "latin key inside another word");
  assert.ok(hit("새벽 시장", "새벽시장에서 만났다"), "spacing differences");
  assert.ok(hit("새벽 시장", "새벽 시장에서 만났다"));
  assert.ok(!hit("새벽 시장", "새벽시장터에서 만났다"), "compact form also needs a word edge");
  assert.ok(hit("민지", "민지는 폐업했다", true, { excluded: "폐업" }) === false, "excluded keyword still blocks");
  assert.ok(hit("민지", "민지는 문을 열었다", true, { required: "문" }), "required keyword still works");
}

// ---- chained recall ----
{
  const base = () => makeRoom(0);
  const lore = d => ({ preset: "lore", chain: { depth: d, max: 4 } });
  const q = "오늘은 등불 이야기를 해 줘";
  const on = run(base(), q, lore(1)), off = run(base(), q, lore(0));
  assert.ok(ids(on).includes("ev1") && ids(on).includes("ch1"), "the festival event pulls in the person it names");
  assert.ok(on.picked.find(p => p.id === "ch1").reason.startsWith("연결 · "));
  assert.ok(!ids(off).includes("ch1"), "chain depth 0 turns it off");
  assert.ok(ids(on).filter(id => id === "ch1").length === 1, "no card twice");
  // Count cap, cycles and depth.
  const ring = { cards: [T("a", "event", "에이", "비와 씨가 만났다. 케이", { keywords: "에이", links: ["b"] }), T("b", "character", "비", "비 설명", { links: ["c"], mode: "auto" }), T("c", "place", "씨", "씨 설명", { links: ["a", "b"] }), T("d", "item", "디", "디 설명", { links: ["a"] })], turns: [], narrative: { text: "", refs: [] } };
  for (const depth of [1, 2]) {
    const r = run(ring, "에이를 보았다", { preset: "lore", chain: { depth, max: 12 } });
    assert.equal(new Set(ids(r)).size, ids(r).length, "cycle: no repeats");
    assert.ok(ids(r).includes("b"));
  }
  assert.ok(!ids(run(ring, "에이를 보았다", { preset: "lore", chain: { depth: 1, max: 12 } })).includes("c"), "depth 1 stops at the first link");
  assert.ok(ids(run(ring, "에이를 보았다", { preset: "lore", chain: { depth: 2, max: 12 } })).includes("c"), "depth 2 follows one more");
  const many = { cards: [T("a", "event", "에이", "사건", { keywords: "에이", links: ["b1", "b2", "b3", "b4", "b5", "b6"] }), ...[1, 2, 3, 4, 5, 6].map(i => T("b" + i, "character", "비" + i, "비" + i + " 설명"))], turns: [], narrative: { text: "", refs: [] } };
  assert.equal(run(many, "에이를 보았다", { preset: "lore", chain: { depth: 1, max: 2 } }).picked.filter(p => p.reason.startsWith("연결")).length, 2, "the chain count cap holds");
  assert.ok(run(many, "에이를 보았다", { preset: "lore", chain: { depth: 1, max: 12 } }).picked.filter(p => p.reason.startsWith("연결")).length <= 3, "at most 3 links per source");
  // Chain never overrides a switched-off item.
  assert.ok(!ids(run(base(), q, { preset: "custom", items: { characters: "off" }, chain: { depth: 1, max: 4 } })).includes("ch1"));
  // The legacy preset never chains.
  assert.ok(!run(base(), q, null).picked.some(p => p.reason.startsWith("연결")));
  // links survive normalisation, capped and without self references.
  const norm = ctx.normalizeCards([{ id: "q", type: "event", title: "t", body: "b", collection: "memory", mode: "auto", updatedAt: 1, links: ["q", "z", "z", ...Array.from({ length: 20 }, (_, i) => "l" + i)] }])[0];
  assert.ok(norm.links.length === 8 && !norm.links.includes("q") && norm.links.filter(x => x === "z").length === 1);
  assert.ok(!("links" in ctx.normalizeCards([{ id: "q", type: "event", title: "t", body: "b", collection: "memory", mode: "auto", updatedAt: 1 }])[0]), "cards without links stay unchanged");
}

// ---- flexible lorebook share ----
{
  const room = makeRoom(40), q = "장소" + Array.from({ length: 40 }, (_, i) => i).join(" 장소");
  const chars = r => (r.sectionTexts.lore || "").length;
  const lore = run(room, q, { preset: "lore" }, 20000);
  assert.ok(lore.picked.filter(p => p.section === "lore").length > 10, "no fixed cap of 10 entries in automatic share");
  assert.ok(chars(lore) > 6000, "the lorebook is not held to 6,000 characters: " + chars(lore));
  const fixed = run(room, q, { preset: "lore", mode: "custom" }, 20000);
  assert.ok(chars(fixed) <= 6000 + 20, "an explicit custom allocation still limits it: " + chars(fixed));
  assert.ok(fixed.picked.filter(p => p.section === "lore").length <= 10, "custom count cap still applies");
  // With the summary on the lorebook shares the room instead of taking all of it.
  const mixed = run(room, q, { preset: "mixed" }, 4000), loreOnly = run(room, q, { preset: "lore" }, 4000);
  assert.ok(chars(loreOnly) >= chars(mixed), "lore-only gives the lorebook at least as much room as mixed");
  assert.ok(mixed.text.length <= 4000 && loreOnly.text.length <= 4000, "the total budget is never exceeded");
}

// ---- always-on share ----
{
  const cards = [T("fx", "fixed", "규칙", "규칙 내용", { mode: "always" })];
  for (let i = 0; i < 20; i++) cards.push(T("p" + i, "world", "상시" + i, "상시 설정 " + "가".repeat(280), { mode: "always", locked: i === 0, importance: 1 + (i % 5) }));
  const room = { cards, turns: [], narrative: { text: "", refs: [] } };
  const r = run(room, "무관한 말", { preset: "mixed", alwaysShare: 30 }, 6000);
  const pinned = r.picked.filter(p => p.section === "pinned");
  assert.ok(pinned.length > 0 && pinned.length < 20, "some always cards, not all: " + pinned.length);
  assert.ok((r.sectionTexts.pinned || "").length <= 1800 + 20, "always cards stay within their share: " + (r.sectionTexts.pinned || "").length);
  assert.ok(pinned.some(p => p.id === "p0"), "a user-pinned card is placed first");
  assert.ok(r.skipped.some(s => s.reason === "상시 기억 비율 초과"));
  const legacy = run(room, "무관한 말", null, 6000);
  assert.ok(legacy.picked.filter(p => p.section === "pinned").length > pinned.length, "legacy has no always share");
}

// ---- settings form markup ----
{
  const html = ctx.injectionPolicyHtml ? ctx.injectionPolicyHtml() : "";
  assert.ok(html.includes("zlm-injection-preset"), "form markup present");
  for (const k of Object.keys(ctx.INJECT_ITEMS)) assert.ok(html.includes('data-inject-item="' + k + '"'), "switch for " + k);
  for (const k of Object.keys(ctx.INJECTION_PRESETS)) assert.ok(html.includes('value="' + k + '"'), "preset " + k);
}
// ---- review findings (Gemini review of 6f235f9), each reproduced before it was fixed ----
{
  const R = cards => ({ cards, turns: [], narrative: { text: "", refs: [], stale: false } });
  const la = (k, t, rules = {}) => ctx.loreActivation({ id: "x", keywords: k, rules }, t, "", false, true).ok;
  // 3A: the pinned share is exactly the setting (no hidden 800-character floor)
  {
    const cards = []; for (let i = 0; i < 5; i++) cards.push(T("p" + i, "world", "상시" + i, "가".repeat(150), { mode: "always" }));
    const r = ctx.memoryWithCards(R(cards), "무관", 10000, "", {}, {}, { preset: "mixed", alwaysShare: 5 });
    assert.ok((r.sectionTexts.pinned || "").length <= 500, "5% of 10000 is at most 500 characters");
  }
  // 3B: a card the user locked is not pushed out by an imported old-room state card
  {
    const cards = [T("imp1", "state", "이전방 상태", "나".repeat(760), { mode: "always", importId: "old", importance: 1 }), T("lk1", "world", "사용자 고정", "다".repeat(200), { mode: "always", locked: true, importance: 5 })];
    const r = ctx.memoryWithCards(R(cards), "무관", 10000, "", {}, {}, { preset: "mixed", alwaysShare: 5 });
    assert.ok(ids(r).includes("lk1"), "locked card kept");
  }
  // 4A/4B: names do not match inside other words, 4C: common endings still match
  for (const [k, t] of [["민지", "도장민지가 왔다"], ["민지", "지하민지"], ["시장", "미술전시장에 갔다"], ["민지", "민지한복을 입었다"], ["민지", "민지해변에 갔다"], ["민지", "민지아들이 왔다"], ["문", "문하생이 왔다"], ["문", "문해력이 좋다"]])
    assert.ok(!la(k, t), "no match: " + k + " in " + t);
  for (const [k, t] of [["민지", "민지한테서 들었다"], ["민지", "민지인데 어떡해"], ["민지", "민지잖아"], ["민지", "민지라도 불러"], ["민지", "민지조차 몰랐다"], ["민지", "민지들은 갔다"], ["폐업", "가게가 폐업했다"], ["민지", "민지에게서 들었다"], ["민지", "민지님들은 오셨다"], ["민지", "민지인가 봐"], ["폐업", "가게가 폐업했으면 좋겠다"]])
    assert.ok(la(k, t), "match: " + k + " in " + t);
  assert.ok(ctx.loreActivation({ id: "p", type: "character", keywords: "민지", rules: {} }, "김민지가 웃었다", "", false, true).ok, "a people card still matches 김민지");
  // 5A: with the custom split a recalled lorebook entry still pulls its linked card
  {
    const room = R([L("lo1", "등불", "민지가 만든 등불", "등불", { links: ["ch1"] }), T("ch1", "character", "민지", "약초 가게 주인", { people: ["민지"] })]);
    const r = ctx.memoryWithCards(room, "등불이 예쁘다", 6000, "", {}, {}, { preset: "lore", mode: "custom", chain: { depth: 1, max: 4 } });
    assert.ok(ids(r).includes("ch1"), "linked card follows in custom split");
  }
  // 5B: links already queued by the scene do not use up the per-card limit
  {
    const room = R([T("ev1", "event", "축제", "축제에서 만났다", { keywords: "축제", links: ["c1", "c2", "c3", "c4"] }), ...["하나", "둘리", "셋째", "넷째"].map((n, i) => T("c" + (i + 1), "character", n, n + " 설명", { keywords: n, people: [n] }))]);
    const r = ctx.memoryWithCards(room, "축제에 하나 둘리 셋째가 왔다", 6000, "", {}, {}, { preset: "lore", chain: { depth: 1, max: 4 } });
    assert.ok(ids(r).includes("c4"), "the fourth link is still reached");
  }
  // 5C: a linked lorebook entry obeys its excluded keywords and its waiting time
  {
    const room = R([T("ev1", "event", "축제", "축제 이야기", { keywords: "축제", links: ["lo_ex"] }), L("lo_ex", "폐업가게", "비밀 가게", "가게", { rules: { excluded: "폐업" } })]);
    const budget = { preset: "lore", chain: { depth: 1, max: 4 } };
    assert.ok(!ids(ctx.memoryWithCards(room, "축제는 폐업했다", 6000, "", {}, {}, budget)).includes("lo_ex"), "excluded keyword blocks a link");
    assert.equal(ctx.memoryWithCards(room, "축제는 폐업했다", 6000, "", {}, {}, budget).skipped.filter(s => s.id === "lo_ex").length, 1, "a blocked link is listed once");
    assert.ok(ids(ctx.memoryWithCards(room, "축제 이야기", 6000, "", {}, {}, budget)).includes("lo_ex"), "without the excluded keyword the link works");
    const waiting = { lo_ex: { holding: false, cooldownUntil: 10, count: 1 } };
    assert.ok(!ids(ctx.memoryWithCards(room, "축제 이야기", 6000, "", waiting, {}, budget)).includes("lo_ex"), "waiting time blocks a link");
  }
}
console.log("injection policy ok");

// ---- between-blocks lorebook cap (1.10.66) ----
{
  const cards = Array.from({ length: 10 }, (_, i) => L("lc" + i, "카드" + i, "내용".repeat(40), "축제", { importance: 3 }));
  const room = { cards, turns: [], narrative: { text: "", refs: [] } };
  const light = (budget) => ctx.memoryWithCards(room, "축제 이야기", 6000, "", {}, {}, budget, false, null, true);
  const mixed = light({ preset: "mixed" });
  assert.equal(mixed.picked.length, 4, "new presets add at most 4 lorebook cards between blocks");
  assert.equal(mixed.skipped.filter(s => s.reason === "사이 턴 상한 초과").length, 6, "the rest are listed with the reason");
  assert.equal(light({ preset: "legacy" }).picked.length, 10, "legacy keeps adding every matched card");
  const locked = { cards: [...cards.slice(0, 5), L("lk", "고정", "x", "축제", { locked: true, importance: 1 })], turns: [], narrative: { text: "", refs: [] } };
  assert.ok(ctx.memoryWithCards(locked, "축제", 6000, "", {}, {}, { preset: "mixed" }, false, null, true).picked.some(p => p.id === "lk"), "a locked card is kept first");
}
// ---- between-blocks order (1.10.67): importance, then keyword hits, never newest-first ----
{
  const mk = (id, kw, extra) => L(id, id, "내용".repeat(30), kw, { createdAt: 100, updatedAt: 100, ...extra });
  const cards = [mk("old1", "축제"), mk("old2", "축제"), mk("old3", "축제"), mk("old4", "축제"), mk("new1", "축제", { createdAt: 900, updatedAt: 900 }), mk("two", "축제, 불꽃", { createdAt: 500, updatedAt: 500 })];
  const room = { cards, turns: [], narrative: { text: "", refs: [] } };
  const got = ctx.memoryWithCards(room, "축제 불꽃 구경", 6000, "", {}, {}, { preset: "mixed" }, false, null, true).picked.map(p => p.id);
  assert.ok(got.includes("two"), "more keyword hits ranks first");
  assert.ok(!got.includes("new1"), "a newly made card does not push older matching cards out");
  const legacy = ctx.memoryWithCards(room, "축제 불꽃 구경", 6000, "", {}, {}, { preset: "legacy" }, false, null, true).picked.map(p => p.id);
  assert.equal(legacy[0], "new1", "legacy keeps its newest-first order");
}
console.log("light cap ok");
