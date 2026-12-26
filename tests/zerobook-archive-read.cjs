// Reading a big room: entering a room re-reads the whole chat only when the last complete scan is old,
// the first page of a fallback full read is not requested twice, and the request-size boundary stays 50.
// Fictional data only.
"use strict";
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const src = fs.readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");

function extract(start) {
  const i = src.indexOf(start);
  assert.ok(i >= 0, "missing: " + start);
  let depth = 0, j = src.indexOf("{", src.indexOf(")", i));
  for (; j < src.length; j++) {
    if (src[j] === "{") depth++;
    else if (src[j] === "}" && --depth === 0) break;
  }
  return src.slice(i, j + 1);
}
const line = start => { const i = src.indexOf(start); assert.ok(i >= 0, "missing: " + start); return src.slice(i, src.indexOf("\n", i)) + "\n"; };

// ---- entry decision ----
{
  let clock = 1.8e12;
  const ctx = vm.createContext({ now: () => clock });
  vm.runInContext(line("const ARCHIVE_FULL_RECHECK_MS=") + extract("function archiveEntryNeedsFull("), ctx);
  const needs = (l, t) => ctx.archiveEntryNeedsFull(l ? { archiveLedger: l } : undefined, t);
  const rows = [{ id: "m1" }];
  const h = 3600 * 1000;
  assert.equal(needs(null, clock), true, "unknown room: full");
  assert.equal(needs({ verifiedAt: clock, fullAt: 0, rows }, clock), true, "never fully scanned: full");
  assert.equal(needs({ verifiedAt: clock, fullAt: clock - 5 * h, rows }, clock), false, "scanned 5 hours ago: quick check only");
  assert.equal(needs({ verifiedAt: clock, fullAt: clock - 6 * h, rows }, clock), true, "scanned 6 hours ago: full");
  assert.equal(needs({ verifiedAt: clock, fullAt: clock - 30 * h, rows }, clock), true, "scanned long ago: full");
  assert.equal(needs({ verifiedAt: clock, fullAt: clock + h, rows }, clock), true, "clock moved back: full");
  assert.equal(needs({ verifiedAt: clock, fullAt: clock - h, rows: [] }, clock), true, "empty ledger: full");
  assert.equal(needs({ verifiedAt: 0, fullAt: clock - h, rows }, clock), true, "unverified ledger: full");
}

// ---- ledger shape ----
{
  const norm = vm.runInNewContext(extract("function normalizeArchiveLedger(") + "\nnormalizeArchiveLedger");
  const row = { id: "MESSAGE-1-aaaa", role: "user", text: "가상 대사", hash: "h1" };
  assert.equal(norm({ verifiedAt: 5, fullAt: 4, rows: [row] }).fullAt, 4, "fullAt kept");
  assert.equal(norm({ verifiedAt: 5, rows: [row] }).fullAt, 0, "old ledgers default to 0");
  assert.equal(norm(null).fullAt, 0);
}

// ---- reading pages ----
function setup(totalRows, pageSize = 50, { headChanges = false } = {}) {
  const requests = [];
  const all = Array.from({ length: totalRows }, (_, i) => ({ id: "m" + String(totalRows - i).padStart(5, "0"), h: "h" + (totalRows - i) }));
  const state = { rooms: {} };
  const ctx = vm.createContext({
    inChatFrame: false, hostRoomId: () => "r1", status: () => {}, now: () => 1000,
    carrierStep: () => {}, setTimeout: fn => { fn(); return 0; },
    getState: async () => state,
    requestRoomApi: async (_id, _res, cursor) => {
      requests.push(cursor || "head");
      const at = cursor ? Number(cursor) : 0;
      const slice = all.slice(at, at + pageSize);
      const next = at + pageSize < all.length ? String(at + pageSize) : "";
      return { messages: slice.map(m => ({ ...m })), nextCursor: next };
    },
    ledgerRows: msgs => msgs.map(m => ({ id: m.id, hash: m.h })).reverse(),
    alignSpeakerHashes: rows => rows, apiMessageId: v => String(v)
  });
  vm.runInContext(extract("function sameRoomRows(") + extract("async function readExportPages(") + extract("async function fetchArchiveLedger("), ctx);
  return { ctx, requests, all, state };
}
(async () => {
  // Full read from scratch: every page once, plus one closing check of the newest page.
  let t = setup(230);
  let ledger = await t.ctx.fetchArchiveLedger("r1", true);
  assert.equal(ledger.rows.length, 230);
  assert.deepEqual([...t.requests], ["head", "50", "100", "150", "200", "head"], "5 pages + closing check");
  assert.equal(ledger.fullAt, 1000, "a full read stamps fullAt");

  // Quick check that matches the saved ledger: one request, fullAt unchanged.
  t = setup(230);
  const saved = { verifiedAt: 1, fullAt: 77, rows: (await setup(230).ctx.fetchArchiveLedger("r1", true)).rows };
  t.state.rooms.r1 = { archiveLedger: saved };
  ledger = await t.ctx.fetchArchiveLedger("r1", false);
  assert.deepEqual([...t.requests], ["head"], "only the newest page is read");
  assert.equal(ledger.fullAt, 77, "a quick check keeps the earlier fullAt");
  assert.equal(ledger.rows.length, 230);

  // Quick check that finds a changed message: falls back to a full read WITHOUT requesting the first page twice.
  t = setup(230);
  t.state.rooms.r1 = { archiveLedger: { ...saved, rows: saved.rows.map((r, i, a) => i === a.length - 1 ? { ...r, hash: "changed" } : r) } };
  ledger = await t.ctx.fetchArchiveLedger("r1", false);
  assert.deepEqual([...t.requests], ["head", "50", "100", "150", "200", "head"], "head page reused as page one, then 4 more pages and the closing check");
  assert.equal(ledger.rows.length, 230);
  assert.equal(ledger.fullAt, 1000, "the fallback is a full scan");

  // Small room (one page): no second request, no full scan stamp lost.
  t = setup(30);
  t.state.rooms.r1 = { archiveLedger: { verifiedAt: 1, fullAt: 9, rows: (await setup(30).ctx.fetchArchiveLedger("r1", true)).rows } };
  ledger = await t.ctx.fetchArchiveLedger("r1", false);
  assert.deepEqual([...t.requests], ["head"]);
  assert.equal(ledger.fullAt, 9);

  // 1.11.60: a room that had messages and suddenly answers with none is read again before it is believed; one glitch changes nothing.
  for (const [glitches, rows, reads] of [[1, 30, 3], [2, 30, 5], [99, 0, 5]]) {
    t = setup(30); t.state.rooms.r1 = { archiveLedger: { verifiedAt: 1, fullAt: 9, rows: (await setup(30).ctx.fetchArchiveLedger("r1", true)).rows } };
    const real = t.ctx.requestRoomApi; let n = 0; t.ctx.requestRoomApi = async (...a) => ++n <= glitches ? (t.requests.push("empty"), { messages: [], nextCursor: "" }) : real(...a);
    ledger = await t.ctx.fetchArchiveLedger("r1", false); assert.equal(ledger.rows.length, rows, glitches + " empty answers"); assert.equal(t.requests.length, reads, JSON.stringify(t.requests));
  }
  // A message of another room stops the read at the first page, a later page and the closing check.
  for (const at of [1, 2, 6]) {
    t = setup(230); const real = t.ctx.requestRoomApi; let n = 0; t.ctx.requestRoomApi = async (...a) => { const v = await real(...a), other = ++n === at; v.messages.forEach((m, i) => m.roomId = other && i === 3 ? "r2" : "r1"); return v; };
    await assert.rejects(t.ctx.fetchArchiveLedger("r1", true), /다른 대화방/);
  }
  // ---- wiring and boundaries ----
  assert.ok(src.includes("scheduleArchiveRefresh(roomId,archiveEntryNeedsFull(entry.rooms[roomId]))"), "room entry uses the decision");
  assert.ok(src.includes("page=0&&first?first:await requestRoomApi(id,resource,cursor)".replace("page=0", "page===0")), "first page reuse");
  // The page size stays 50 everywhere: the Firefox read-only path and the iOS loader both refuse anything else.
  assert.ok(src.includes("new URLSearchParams({limit:'50'})"), "main reader asks for 50");
  assert.ok(src.includes("\\?limit=50(?:&cursor=[^&#]*)?$/.test(path)"), "Firefox read-only path keeps its exact limit=50 rule");
  const ios = fs.readFileSync(__dirname + "/../zerobook-ios-loader.user.js", "utf8");
  assert.ok(ios.includes('u.searchParams.get("limit")!=="50"'), "iOS loader keeps its limit=50 rule");
  // Summary flows still verify the source themselves before writing anything.
  assert.ok(extract("async function generateVerifiedSummary(").includes("sourceReady&&latestRoom?.archiveLedger?.verifiedAt===room.archiveLedger.verifiedAt&&canReuseSummarySource(id,latestRoom)?latestRoom:(await reconcileForSummary(id,"), "summary generation still re-reads the source unless a recent full scan receipt exists");
  console.log("archive read passed");
})().catch(e => { console.error(e); process.exitCode = 1; });
