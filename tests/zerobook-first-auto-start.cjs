/* Opt-in first build of a new room: when it starts, when it must not, once per room, no retry. Fakes and fictional data only. */
"use strict";
const assert = require("node:assert/strict");
const { load, src } = require("./lib/policy-harness.cjs");
(async () => {
  let kv, builds, toasts, parts, result, key, host;
  const rows = n => Array.from({ length: n }, (_, i) => ({ ref: "r" + i, user: "u" + i, ai: "a" + i }));
  const world = {
    archiveTurns: r => r, isOoc: t => /^OOC/.test(t), archiveInterval: n => Math.max(1, Math.min(100, Math.floor(Number(n) || 20))), activeBuildRun: null, parentActionBusy: false,
    selectedApiKey: () => key, get: async (k, d) => kv[k] ?? d, set: async (k, v) => { kv[k] = v; }, now: () => 5, hostRoomId: () => host, panelOpen: () => false,
    initialSizing: async () => ({}), makeInitialJob: () => ({ parts: Array(parts).fill([]) }), showToast: (m, error = false) => toasts.push([m, error]),
    collectFullHistory: async (id, auto) => { builds.push([id, auto]); if (result instanceof Error) throw result; return result; }, refreshPanel: async () => {},
  };
  const ctx = load(world, ["autoStartFirstBuild", "firstStartKey"]).ctx;
  const cfg = (o = {}) => ({ autoFirstBuild: true, autoCards: true, summaryInterval: 20, apiProvider: "p", apiModels: { p: "m" }, ...o });
  const room = (n, o = {}) => ({ archiveLedger: { rows: rows(n) }, fullImport: {}, narrative: { text: "" }, ...o });
  const reset = () => { kv = {}; builds = []; toasts = []; parts = 1; key = "k"; host = "r1"; result = { complete: true, rebuilt: true, message: "완료" }; };
  const run = (r, c = cfg()) => ctx.autoStartFirstBuild("r1", r, c, {});

  reset(); let r = await run(room(20)); assert.equal(r.kind, "saved"); assert.deepEqual(builds, [["r1", true]], "starts once, marked automatic");
  assert.equal(await run(room(25)), null, "a room is tried only once"); assert.equal(builds.length, 1);
  // off / automatic summaries off / no key / anything already there
  for (const [r0, c] of [[room(20), cfg({ autoFirstBuild: false })], [room(20), cfg({ autoFirstBuild: undefined })], [room(20), cfg({ autoCards: false })], [room(20, { initialBuild: {} })], [room(20, { archiveDraft: {} })], [room(20, { fullImport: { completedAt: 1 } })], [room(20, { narrative: { text: "x" } })]]) {
    reset(); assert.equal(await run(r0, c), null); assert.equal(builds.length, 0); assert.deepEqual(kv, {});
  }
  reset(); key = ""; assert.equal(await run(room(20)), null); assert.equal(builds.length, 0, "no API key, no request");
  reset(); r = await run(room(19)); assert.equal(r.kind, "idle"); assert.match(r.message, /19\/20턴/); assert.deepEqual(kv, {}, "waiting does not use up the one try");
  reset(); r = room(20); r.archiveLedger.rows[3].user = "OOC: 설정"; assert.equal((await run(r)).kind, "idle", "OOC turns are not counted");
  reset(); parts = 2; r = await run(room(300)); assert.equal(r.kind, "blocked"); assert.match(r.message, /'전체 기억 만들기'/); assert.equal(builds.length, 0, "more than one request never starts by itself"); assert.deepEqual(kv, {});
  reset(); host = "r2"; assert.equal(await run(room(20)), null, "the room changed"); assert.equal(builds.length, 0);
  reset(); result = new Error("서버 오류"); r = await run(room(20)); assert.equal(r.kind, "error"); assert.equal(toasts.at(-1)[1], true); assert.match(toasts.at(-1)[0], /서버 오류/);
  assert.equal(await run(room(21)), null); assert.equal(builds.length, 1, "a failure is not retried");
  reset(); result = { paused: true }; assert.equal((await run(room(20))).kind, "idle");

  // getInitialJob: automatic never asks, and backs out where a person would have been asked.
  let asked = 0, saved = 0, jobParts = 1, stored;
  const w2 = { archiveTurns: x => x, isOoc: () => false, hostRoomId: () => "r1", now: () => 5, zlmConfirm: () => { asked++; return true; }, initialSizing: async () => ({}), makeInitialJob: () => ({ parts: Array(jobParts).fill([]) }), initialStartNotice: () => "", checkInitialSource: () => [],
    reconcileForSummary: async () => ({ room: stored }), getState: async () => ({ rooms: { r1: stored } }), saveState: async () => { saved++; } };
  const j = load(w2, ["getInitialJob"]).ctx;
  stored = room(20); assert.ok(await j.getInitialJob("r1", "api", "p/m", null, true)); assert.equal(asked, 0); assert.equal(saved, 1);
  stored = room(20); jobParts = 2; assert.equal(await j.getInitialJob("r1", "api", "p/m", null, true), null); assert.equal(asked, 0);
  stored = room(20, { fullImport: { completedAt: 1 } }); jobParts = 1; assert.equal(await j.getInitialJob("r1", "api", "p/m", null, true), null, "never rebuilds"); assert.equal(asked, 0); assert.equal(saved, 1);
  stored = room(20); assert.ok(await j.getInitialJob("r1", "api", "p/m")); assert.equal(asked, 1, "a manual start still asks");
  // A summary draft left behind no longer blocks a rebuild: it asks, and drops the draft only together with the new job.
  const draft = { format: "narrative-manual", createdAt: 7, refs: [], raw: "" };
  stored = room(20, { archiveDraft: draft }); asked = 0; assert.ok(await j.getInitialJob("r1", "api", "p/m")); assert.equal(asked, 2); assert.equal(stored.archiveDraft, null); assert.ok(stored.initialBuild);
  stored = room(20, { archiveDraft: draft }); assert.equal(await j.getInitialJob("r1", "api", "p/m", null, true), null); assert.equal(stored.archiveDraft, draft, "an automatic start leaves it alone");
  assert.match(src, /autoFirstBuild:false,/, "off by default");
  console.log("First auto start: opt-in, one request, once per room, no retry, manual start still asks");
})().catch(e => { console.error(e); process.exit(1); });
