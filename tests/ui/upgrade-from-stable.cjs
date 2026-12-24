"use strict";
// Data written by the last stable release (1.9.54) opens unchanged in this source, in both stores,
// survives a save here, and can still be read by the old release. Made-up data only.
const fs = require("fs"), path = require("path"), assert = require("assert/strict"), { execFileSync } = require("child_process"), { chromium } = require("playwright");
const root = path.resolve(__dirname, "../.."), STABLE = "36a68b9";
const next = fs.readFileSync(path.join(root, "zerobook.user.js"), "utf8");
let stable; try { stable = execFileSync("git", ["show", STABLE + ":zerobook.user.js"], { cwd: root, maxBuffer: 1 << 26 }).toString("utf8"); } catch (_) { console.log("SKIP: stable commit " + STABLE + " is not in this clone"); process.exit(0); }
const HOOK = '  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI';
const expose = s => { assert.equal(s.split(HOOK).length, 2); return s.replace(HOOK, () => "  window.tb={getState,saveState,emptyState,getSettings,patchSettings,getSecrets,set,STORE,CARD_TYPES,switchArchiveStorage,storageBackend,readArchiveSnapshots,openPanel,selectArchiveTab};" + HOOK.trimStart()); };

(async () => {
  const b = await chromium.launch();
  try {
    for (const store of ["gm", "idb"]) {
      const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }), errors = [];
      let gm = {};
      await ctx.route("**/*", r => r.request().isNavigationRequest() ? r.fulfill({ contentType: "text/html", body: "<!doctype html><html><head><meta charset=utf-8></head><body></body></html>" }) : r.abort());
      const run = async (src, fn, arg) => {
        const p = await ctx.newPage(); p.on("pageerror", e => errors.push(String(e))); p.on("dialog", d => d.accept());
        await p.goto("https://zeta-ai.io/ko/rooms/room-up");
        await p.evaluate(gm => { const m = new Map(Object.entries(gm)); window.__gm = m; Object.assign(window, { GM_getValue: (k, v) => m.has(k) ? JSON.parse(m.get(k)) : v, GM_setValue: (k, v) => { m.set(k, JSON.stringify(v)); }, GM_deleteValue: k => { m.delete(k); }, GM_listValues: () => [...m.keys()], GM_xmlhttpRequest: r => { queueMicrotask(() => r.onerror?.({ status: 0 })); return { abort() {} }; } }); }, gm);
        await p.addScriptTag({ content: expose(src) }); await p.waitForFunction(() => window.tb); await p.waitForTimeout(400);
        const out = await p.evaluate(fn, arg); await p.waitForTimeout(100);
        gm = await p.evaluate(() => Object.fromEntries(window.__gm)); await p.close(); return out;
      };
      const read = async () => { const s = await tb.getState(); return JSON.parse(JSON.stringify({ rooms: s.rooms, tombstones: s.tombstones, deviceId: s.deviceId, settings: await tb.getSettings(), secrets: await tb.getSecrets(), snaps: (await tb.readArchiveSnapshots()).length, backend: await tb.storageBackend() })); };
      await run(stable, async store => {
        const s = await tb.getState(), T = 1790000000000, turns = Array.from({ length: 60 }, (_, i) => ({ turnId: "t" + i, user: "가상 질문 " + i, ai: "@가상 A: 가상 답변 " + i + "\n둘째 줄", timestamp: T + i * 1000, updatedAt: T + i * 1000 }));
        const ref = i => [{ id: "t" + i, hash: "h" + i }];
        const cards = Object.keys(tb.CARD_TYPES).flatMap((type, i) => ["lore", "memory"].map((collection, j) => ({ id: "c-" + type + j, type, collection, title: "가상 " + type + j, body: "가상 본문 " + i + "\n둘째 줄", locked: i % 2 === 0, importance: "high", keywords: "가상, 낱말" + i, people: ["가상 A", "가상 B"], knows: ["가상 A"], uncertain: ["가상 B"], suspects: ["가상 B"], notKnows: ["가상 C"], hiding: ["가상 A"], knowledgeDetail: "가상 경위", date: "첫날", source: collection === "memory" ? "memory-ai" : "manual", createdAt: T, updatedAt: T + i, sourceRefs: ref(i), links: ["c-relation0"], deleted: type === "place" && j === 1 })));
        const narrative = { text: "가상 서사 첫 문단.\n\n둘째 문단.", refs: ["t0", "t1"], manual: true, updatedAt: T, stale: false, last: { baseText: "이전 서사", baseRefs: ["t0"], refs: ["t1"] } };
        const segments = [{ id: "s1", text: "가상 구간", refs: ["t0", "t1"], level: 1, updatedAt: T }];
        for (const id of ["room-up", "room-two"]) s.rooms[id] = { roomId: id, roomName: "가상 방 " + id, roomTitle: "가상 제목", participantNames: ["가상 A", "가상 B"], displayName: "내 이름표", url: "https://zeta-ai.io/ko/rooms/" + id, cards, turns, segments, narrative, memoryHistory: [{ id: "m1", at: T, reason: "가상 갱신", narrative, cards: cards.filter(c => c.collection === "memory"), segments }], archiveLedger: { verifiedAt: T, fullAt: T, rows: turns.slice(0, 5).map((t, i) => ({ id: "l" + i, role: i % 2 ? "assistant" : "user", text: t.ai, spoken: t.ai, candidate: "", hash: "h" + i })) }, archiveCoverage: ["t0", "t1"], pendingSummary: [{ queueId: "q", timestamp: T, turns: turns.slice(50) }], longMemory: { content: "가상 옛 기억", updatedAt: T, blocks: { characters: "가상 인물" }, history: [{ versionId: "v1", content: "이전", updatedAt: T }] }, fullImport: { completedAt: T, found: 60, added: 60, model: "가상" }, updatedAt: T };
        s.tombstones = [{ id: "dead", updatedAt: T }];
        await tb.saveState(s, "가상");
        await tb.patchSettings(() => ({ apiProvider: "none", userNote: "가상 유저노트", carrierRooms: { "room-up": { enabled: true, preset: "legacy" }, "room-two": { enabled: false } } }));
        await tb.set(tb.STORE.secrets, { openRouterKey: "fake-key-a", geminiKey: "fake-key-b" });
        if (store === "idb") await tb.switchArchiveStorage("idb");
      }, store);
      const before = await run(stable, read);
      assert.equal(before.backend, store); assert.equal(before.rooms["room-up"].turns.length, 60); assert.ok(before.rooms["room-up"].cards.length > 20 && before.rooms["room-up"].memoryHistory.length === 1 && before.snaps > 0);
      // The first page after the update: the notice appears once, and nothing new starts by itself.
      const first = () => run(next, async () => { await new Promise(r => setTimeout(r, 1200)); const d = document.getElementById("zlm-release-notes"), bar = document.getElementById("zlm-zerolab-bar"); return { notice: !!d, bar: !!bar && bar.getClientRects().length > 0, auto: (await tb.getSettings()).autoFirstBuild, keys: [...window.__gm.keys()].filter(k => k.includes("installedRelease")) }; });
      assert.deepEqual(await first(), { notice: true, bar: false, auto: false, keys: ["zetaMemory.v2.installedRelease.main"] });
      assert.equal((await first()).notice, false, "the notice is shown once");
      // Everything the old release had is still there with the same value; the new one may only add fields.
      const lost = (a, z, at = "") => { if (a === null || typeof a !== "object") return Object.is(a, z) ? [] : [at + ": " + JSON.stringify(a)?.slice(0, 60) + " -> " + JSON.stringify(z)?.slice(0, 60)]; if (z === null || typeof z !== "object") return [at + " is gone"]; const l = Array.isArray(a) && a.length !== z.length ? [at + " length " + a.length + " -> " + z.length] : []; return l.concat(...Object.keys(a).map(k => lost(a[k], z[k], at + "/" + k))); };
      const opened = await run(next, read);
      assert.deepEqual(lost(before, opened), [], store + ": opened by the new version");
      const tabs = await run(next, async () => { await tb.openPanel(); const seen = []; for (const t of ["home", "people", "engine", "library", "classified", "settings"]) { tb.selectArchiveTab(t); await new Promise(r => setTimeout(r, 150)); seen.push(document.getElementById("zlm-overlay").innerText.length > 50); } const s = await tb.getState(); await tb.saveState(s, "가상 저장"); return seen; });
      assert.ok(tabs.every(Boolean));
      assert.deepEqual(lost(before, await run(next, read)), [], store + ": after a save by the new version");
      assert.deepEqual(lost(before, await run(stable, read)), [], store + ": read again by the old release");
      assert.deepEqual(errors, []); await ctx.close();
    }
    console.log("upgrade from stable ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
