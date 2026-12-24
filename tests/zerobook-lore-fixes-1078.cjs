/* 1.10.78: corrections are settled and OOC-safe, shrink limits, automatic start limits, recall reset, lorebook order.
   Real functions, fake model/storage, fictional data only. */
"use strict";
const assert = require("node:assert/strict");
const { load } = require("./lib/policy-harness.cjs");
const plain = v => JSON.parse(JSON.stringify(v));
const failures = [], test = async (name, fn) => { try { await fn(); } catch (e) { failures.push(name + ": " + e.message.split("\n")[0]); } };
const L = (id, body, keywords, x = {}) => ({ id, type: "lore", title: id, body, collection: "lore", mode: "auto", keywords, rules: {}, createdAt: 1, updatedAt: 1, importance: 3, sourceRefs: [], people: [], source: "lore-ai", ...x });
const row = (id, role, text) => ({ id, role, text, spoken: text, hash: id + "h" });
const talk = users => users.flatMap((u, i) => [row("u" + i, "user", u), row("m" + i, "ai", "대답 " + i)]);

(async () => {
  let kv = {}, state, asks = [], diag = [], answer = '{"ops":[]}', n = 0;
  const world = { uid: p => p + ++n, now: () => 7000, MEMORY_LANGUAGE: "", getState: async () => state, saveState: async () => {}, get: async (k, d) => kv[k] ?? d, set: async (k, v) => { kv[k] = plain(v); },
    hostRoomId: () => "r", summaryStep: () => {}, selectedApiKey: () => "k", memoryDiag: (id, e, d) => diag.push([e, d]), askAI: async p => { asks.push(p); return typeof answer === "function" ? answer(p) : answer; } };
  const ctx = load(world, ["autoLoreAfterSummary", "archiveTurns", "isOoc", "applyLoreUpdates", "parseLoreUpdates", "normalizeCards", "diagnosticRecord", "noteRecallPlan", "nextRecall", "memoryWithCards"]).ctx;
  const setup = (users, cards = [L("시장", "시장은 해 뜨기 전 한 시간만 열리고 상인들이 등불을 건다.", "시장")]) => {
    kv = {}; asks = []; diag = []; answer = '{"ops":[]}';
    state = { rooms: { r: { participantNames: [], longMemory: { blocks: [], content: "" }, turns: [], archiveLedger: { verifiedAt: 1, rows: talk(users) }, cards: ctx.normalizeCards(cards) } } };
    return ctx.archiveTurns(state.rooms.r.archiveLedger.rows);
  };
  const run = w => ctx.autoLoreAfterSummary("r", w, { autoCards: true }, {}, {});
  const OOC = "OOC: 사실은 시장은 낮에도 열려";
  const update = (body, source) => JSON.stringify({ ops: [{ op: "update", id: "시장", title: "시장", keywords: "시장", body, source }] });

  await test("an OOC correction inside the window is sent, in its real place", async () => {
    const t = setup(["시장에 가자", OOC, "빵을 사자"]); await run([t[0], t[2]]);
    assert.match(asks[0], /\[2턴\] 사용자: OOC: 사실은/); assert.match(asks[0], /\[3턴\] 사용자: 빵을 사자/); assert.match(asks[0], /\[Correction\]/);
  });
  await test("the OOC turn is not stored as a source, so deleting it keeps the card", async () => {
    const t = setup(["시장에 가자", OOC, "빵을 사자"]); answer = update("시장은 낮에도 열리고 상인들이 등불을 건다.", [2, 3]); await run([t[0], t[2]]);
    const c = state.rooms.r.cards[0]; assert.match(c.body, /낮에도/); assert.deepEqual(plain(c.sourceRefs), [t[2].ref]);
  });
  await test("an applied correction is not sent again, even when its own turn is in a later window", async () => {
    const t = setup(["시장에 가자", "사실은 시장은 낮에도 열려", "빵을 사자"]); answer = update("시장은 낮에도 열리고 상인들이 등불을 건다.", [2]); await run([t[0]]);
    answer = '{"ops":[]}'; await run([t[0]]); assert.doesNotMatch(asks[1], /사실은/); assert.doesNotMatch(asks[1], /\[Correction\]/);
    await run([t[1], t[2]]); assert.match(asks[2], /사실은/); assert.doesNotMatch(asks[2], /\[Correction\]/, "still read as story, no pressure to change");
  });
  await test("an unanswered correction gets one more try, then stops", async () => {
    const t = setup(["시장에 가자", OOC]); for (let i = 0; i < 3; i++) await run([t[0]]);
    assert.deepEqual(asks.map(a => /\[Correction\]/.test(a)), [true, true, false]);
  });
  await test("an edited correction is sent again", async () => {
    let t = setup(["시장에 가자", OOC]); await run([t[0]]); await run([t[0]]);
    Object.assign(state.rooms.r.archiveLedger.rows[2], { text: OOC + " 정말", spoken: OOC + " 정말", hash: "edited" }); t = ctx.archiveTurns(state.rooms.r.archiveLedger.rows);
    await run([t[0]]); assert.match(asks[2], /정말/);
  });
  await test("a failed request does not use up a try", async () => {
    const t = setup(["시장에 가자", OOC]); answer = "broken"; await run([t[0]]); assert.deepEqual(kv, {});
  });
  await test("shrink limit: half without a correction, 30% for the item citing one", () => {
    const at = (len, corr) => { const room = { cards: ctx.normalizeCards([L("a", "가".repeat(100), "a")]), longMemory: { blocks: [], content: "" }, participantNames: [], turns: [] };
      return ctx.applyLoreUpdates(room, [{ op: "update", id: "a", type: "lore", title: "a", keywords: "a", body: "나".repeat(len), sourceRefs: [1] }], ["t1", "t2"], 9, corr).summary; };
    assert.equal(at(49, new Set()).held, 1); assert.equal(at(50, new Set()).updated, 1); assert.equal(at(50, new Set()).shrunk, 1);
    assert.equal(at(30, new Set([1])).updated, 1); assert.equal(at(29, new Set([1])).held, 1);
    assert.equal(at(40, new Set([2])).held, 1, "a correction about something else does not loosen this card");
  });
  await test("rejected items are told and counted with allowed report fields", async () => {
    const t = setup(["시장에 가자"]); const add = source => ({ op: "add", type: "lore", title: "다리", keywords: "다리", body: "다리는 은색이다.", source });
    answer = JSON.stringify({ ops: [add([99]), add([]), { ...add([1]), body: "" }, { ...add([1]), title: "은빛 다리" }] });
    assert.match(await run([t[0]]), /추가 1장 · 형식·근거 오류로 제외 3장/);
    const [event, data] = diag[0]; const kept = plain(ctx.diagnosticRecord({ event, ...data }));
    assert.deepEqual(kept, { event: "classified-updated", turns: 1, count: 4, added: 1, changed: 0, skipped: 0, errors: 3, sourceRefCount: 2 });
  });

  // ---- recall state after deleting the message that recalled a card ----
  await test("recall: reset on the next send when the recalling message is gone", () => {
    const rows = k => ({ archiveLedger: { verifiedAt: 1, rows: talk(Array.from({ length: k }, (_, i) => "말 " + i)) } });
    const cards = ctx.normalizeCards([L("a", "본문", "시장", { retention: 3, rules: { cooldown: 2 } })]);
    const st = ctx.nextRecall(ctx.noteRecallPlan(rows(5), {}, true), [{ id: "a", reason: "발동 키워드 · 시장" }], cards, "시장");
    const live = (k, sending) => ctx.noteRecallPlan(rows(k), st, sending).active.a;
    assert.equal(live(5, true), undefined, "deleted or failed: same turn count at the next send"); assert.ok(live(5, false), "a reroll keeps it");
    assert.deepEqual([6, 7, 8, 9, 10].map(k => live(k, true)?.holding), [true, true, false, false, undefined], "normal turns: hold, wait, done");
    assert.equal(live(4, true), undefined);
  });

  // ---- lorebook order ----
  const room = cards => ({ cards: ctx.normalizeCards(cards), turns: [], longMemory: { blocks: {}, content: "" }, participantNames: [], narrative: { text: "", refs: [] } });
  const pick = (cards, held, limit, budget, only = false) => ctx.memoryWithCards(room(cards), "항구로 가자", limit, "", Object.fromEntries(held.map(i => [i, { holding: true }])), {}, budget, false, null, only).picked.map(p => p.id).join().split(",");
  const long = "가".repeat(300), mixed = { preset: "mixed" };
  await test("order: called now beats still held, even a newer or more important one", () => {
    const cards = [L("held", long, "등대", { updatedAt: 9, importance: 5 }), L("direct", long, "항구")];
    assert.deepEqual(pick(cards, ["held"], 420, mixed), ["direct"]); assert.deepEqual(pick(cards, ["held"], 2000, mixed), ["direct", "held"]);
    assert.deepEqual(pick(cards, ["held"], 420, { preset: "legacy" }), ["held"], "legacy is unchanged");
  });
  await test("order: a small held card does not take the room a large called card is waiting for", () => {
    const note = L("note", "나".repeat(150), "항구", { type: "event", collection: "memory", importance: 1 });
    assert.ok(pick([L("held", "다".repeat(120), "등대"), L("direct", long, "항구"), note], ["held"], 500, mixed).includes("direct"));
  });
  await test("order: held beats linked", () => {
    const cards = [L("direct", "항구에는 은빛다리가 있다.", "항구"), L("은빛다리", long, "다릿목", { type: "item", importance: 5 }), L("held", long, "등대", { importance: 1 })];
    assert.deepEqual(pick(cards, ["held"], 420, mixed), ["direct", "held"]); assert.deepEqual(pick(cards, ["held"], 3000, mixed), ["direct", "held", "은빛다리"]);
  });
  await test("order between blocks: four held cards do not push out the called one", () => {
    const cards = [..."1234"].map(i => L("h" + i, "본문 " + i, "등대", { importance: 5 })).concat(L("direct", "본문", "항구", { createdAt: 9 }));
    const got = pick(cards, ["h1", "h2", "h3", "h4"], 6000, mixed, true); assert.equal(got[0], "direct"); assert.equal(got.length, 4);
  });

  // ---- automatic first build ----
  let builds = 0, toasts = [];
  const aw = { archiveTurns: r => r, isOoc: () => false, archiveInterval: x => x, activeBuildRun: null, parentActionBusy: false, selectedApiKey: () => "k", get: async (k, d) => d, set: async () => {}, now: () => 1, hostRoomId: () => "r", panelOpen: () => false,
    initialSizing: async () => ({}), makeInitialJob: () => ({ parts: [[]] }), showToast: m => toasts.push(m), collectFullHistory: async () => { builds++; return { paused: true }; } };
  const auto = load(aw, ["autoStartFirstBuild", "firstStartKey", "partInputChars"]).ctx;
  const start = (k, chars, interval = 20) => { builds = 0; return auto.autoStartFirstBuild("r", { archiveLedger: { rows: Array.from({ length: k }, () => ({ user: "", ai: "가".repeat(chars) })) }, fullImport: {}, narrative: {} }, { autoFirstBuild: true, autoCards: true, summaryInterval: interval, apiProvider: "p", apiModels: { p: "m" } }, {}); };
  await test("automatic start: its own limit even when the model could take it all", async () => {
    assert.equal((await start(41, 10)).kind, "blocked"); assert.equal(builds, 0); await start(40, 10); assert.equal(builds, 1);
    await start(60, 10, 30); assert.equal(builds, 1); assert.equal((await start(20, 2501)).kind, "blocked"); await start(20, 2500); assert.equal(builds, 1);
    assert.match(toasts.at(-1), /일시정지/, "a stopped automatic start is told");
  });
  await test("automatic start: a plan that has to be split stops before any request; a manual one goes on", async () => {
    let calls = 0; const turns = [{ ref: "a", user: "u", ai: "a" }, { ref: "b", user: "u", ai: "a" }];
    const bw = { getSettings: async () => ({ apiProvider: "p", apiModels: { p: "m" } }), getSecrets: async () => ({}), selectedApiKey: () => "k", traceDiag: () => {}, hostRoomId: () => "r", now: () => 1, apiLabels: { p: "P" },
      getInitialJob: async () => ({ job: { model: "p/m", next: 0, parts: [["a", "b"]] }, turns }), initialPartTurns: (job, t) => t.filter(x => job.parts[job.next].includes(x.ref)), narrativeTarget: () => 1, notePromptContext: () => "", narrativePrompt: () => "p", initialNarrativeBase: () => "", combinedGuide: () => "",
      shouldSplitBuild: (p, part) => part.length > 1, adaptBuildPlan: job => ({ ...job, parts: [["a"], ["b"]] }), persistBuildChange: async (id, k, old, next) => next, partInputChars: () => 1, liveSummaryStatus: () => {}, singleTurnOverflow: () => { calls++; throw Object.assign(Error("stop"), { zlmPaused: true }); } };
    const b = load(bw, ["collectFullHistoryNow", "pausedBuildResult"]).ctx;
    assert.equal((await b.collectFullHistoryNow("r", { auto: true })).paused, true); assert.equal(calls, 0);
    await b.collectFullHistoryNow("r", { auto: false }); assert.equal(calls, 1);
  });

  for (const f of failures) console.log("FAIL " + f);
  assert.equal(failures.length, 0, failures.length + " failed");
  console.log("1.10.78 lore fixes ok");
})().catch(e => { console.error(e.message); process.exit(1); });
