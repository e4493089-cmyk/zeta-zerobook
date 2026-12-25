// Held short summaries: the lower quality floors and the manual "그래도 저장" path.
// Fictional data only.
"use strict";
const assert = require("node:assert/strict");
const vm = require("node:vm");
const src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");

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

// ---- quality floors ----
{
  const q = vm.runInNewContext(extract("function narrativeQuality(") + "\nnarrativeQuality");
  const check = (summary, baseChars, baseRefs, newRefs, max = 6000) => q("가".repeat(summary), baseChars, baseRefs, newRefs, max);
  // 80 short turns summarized for the first time: 387 chars used to be held (floor 400).
  let r = check(387, 0, 0, 80);
  assert.equal(r.summaryFloor, 240); assert.equal(r.qualitySuspect, false, "387 chars for 80 turns is accepted");
  // A previous 615-char summary shrinking to 387 chars used to be held (floor 400, now 307).
  r = check(387, 615, 40, 40);
  assert.equal(r.summaryFloor, 307); assert.equal(r.qualitySuspect, false);
  // Real loss is still caught: a 2,000-char summary cut to 600, and a very short result for a long history.
  r = check(600, 2000, 100, 20);
  assert.equal(r.summaryFloor, 1000); assert.equal(r.qualitySuspect, true, "a 70% cut is still held");
  r = check(100, 0, 0, 120);
  assert.equal(r.summaryFloor, 360); assert.equal(r.qualitySuspect, true, "100 chars for 120 turns is still held");
  // Small histories and small budgets stay unrestricted.
  assert.equal(check(10, 0, 0, 19).summaryFloor, 0);
  assert.equal(check(10, 400, 10, 10, 900).summaryFloor, 0);
}

// ---- accepting a held summary ----
function setup(roomExtra = {}, { confirmResult = true, commitFails = false, prefixFails = false } = {}) {
  const room = {
    narrative: { text: "이전 서사", refs: ["t1", "t2"], updatedAt: 11 }, summaryReviews: [], initialBuild: null, importBuild: null, archiveDraft: null, updatedAt: 0,
    ...roomExtra
  };
  room.summaryReviews = [{ id: "review-a", scope: "response", reason: "저장 보류 · 새 요약이 너무 짧아요 · 387자 / 최소 400자", raw: "", originalRaw: "", refs: ["t3", "t4"], importId: "", createdAt: 1, updatedAt: 1, deleted: false }, ...(roomExtra.summaryReviews || [])];
  const state = { rooms: { r1: room } }, log = { saves: [], status: [], confirms: [], commits: [] };
  const ctx = vm.createContext({
    hostRoomId: () => "r1", now: () => 1000, status: m => log.status.push(m),
    reconcileArchive: async () => {}, getState: async () => state, saveState: async (_s, why) => { log.saves.push(why); },
    getSettings: async () => ({ narrativeMax: 6000 }), narrativeTarget: () => 6000,
    narrativePrefix: () => { if (prefixFails) throw Error("대화 원문이 변경됐어요."); },
    parseNarrativeResult: raw => { const v = JSON.parse(raw); return { summary: v.summary.trim(), segment: String(v.segment || "").trim(), cards: [], updates: [] }; },
    zlmConfirm: m => { log.confirms.push(m); return confirmResult; },
    commitArchiveDraft: async (id, raw, apply, task, verified) => {
      log.commits.push({ id, raw, apply, verified, draft: JSON.parse(JSON.stringify(state.rooms[id].archiveDraft)) });
      if (commitFails) throw Error("저장 중 실패");
      state.rooms[id].archiveDraft = null; state.rooms[id].narrative = { text: JSON.parse(raw).summary, refs: ["t1", "t2", "t3", "t4"], updatedAt: 99 };
    }
  });
  vm.runInContext(extract("function normalizeSummaryReviews(") + extract("function pendingSummaryReviews(") + extract("async function acceptHeldSummary("), ctx);
  return { ctx, room, state, log };
}
const raw = JSON.stringify({ summary: "새 서사 요약 본문", segment: "새 구간 사건", cards: [], updates: [{ x: 1 }] });
(async () => {
  let t = setup();
  await t.ctx.acceptHeldSummary("r1", "review-a", raw);
  assert.equal(t.log.commits.length, 1);
  const d = t.log.commits[0].draft;
  assert.deepEqual([d.format, d.memoryVersion, d.baseText, d.baseVersion], ["narrative-api", 0, "이전 서사", 11], "draft is built on the current narrative, without memory updates");
  assert.deepEqual([...d.baseRefs], ["t1", "t2"]); assert.deepEqual([...d.refs], ["t3", "t4"]);
  assert.deepEqual([t.log.commits[0].apply, t.log.commits[0].verified], [false, 0], "committed without a second prompt, after re-reading the source");
  assert.equal(t.room.summaryReviews[0].deleted, true, "the held entry is resolved");
  assert.equal(t.room.summaryReviews[0].raw, "", "its text is cleared");
  assert.ok(t.log.confirms[0].includes("기억 노트 변경은 건너뛰어요") && t.log.confirms[0].includes("요약 이력"), "confirmation explains what is and is not saved");
  assert.match(t.log.status.at(-1), /보류된 요약을 저장했어요/);

  // Cancel: nothing is written.
  t = setup({}, { confirmResult: false });
  await t.ctx.acceptHeldSummary("r1", "review-a", raw);
  assert.equal(t.log.commits.length, 0); assert.equal(t.room.archiveDraft, null); assert.equal(t.room.summaryReviews[0].deleted, false);

  // A failed save removes the temporary draft and keeps the held entry.
  t = setup({}, { commitFails: true });
  await assert.rejects(t.ctx.acceptHeldSummary("r1", "review-a", raw), /저장 중 실패/);
  assert.equal(t.room.archiveDraft, null, "no leftover draft"); assert.equal(t.room.summaryReviews[0].deleted, false, "held entry kept");

  // Guards.
  await assert.rejects(setup({ initialBuild: { id: 1 } }).ctx.acceptHeldSummary("r1", "review-a", raw), /끝낸 뒤 저장/);
  await assert.rejects(setup({ archiveDraft: { format: "narrative-api" } }).ctx.acceptHeldSummary("r1", "review-a", raw), /끝낸 뒤 저장/);
  await assert.rejects(setup({}, { prefixFails: true }).ctx.acceptHeldSummary("r1", "review-a", raw), /원문이 변경/);
  await assert.rejects(setup().ctx.acceptHeldSummary("r1", "missing", raw), /저장할 수 있는 보류 요약이 아니에요/);
  const other = setup(); other.room.summaryReviews[0].reason = "구간 요약 형식 오류";
  await assert.rejects(other.ctx.acceptHeldSummary("r1", "review-a", raw), /저장할 수 있는 보류 요약이 아니에요/, "only the short-summary hold can be accepted");
  await assert.rejects(setup().ctx.acceptHeldSummary("r1", "review-a", JSON.stringify({ summary: "요약만", cards: [] })), /구간 요약/, "a response without a segment is refused");

  // ---- wiring ----
  assert.ok(src.includes('else if(/너무 짧아요/.test(r.reason))actions.append(mgButton("그래도 저장","summary-review-accept",r.id));'), "button only on the short-summary hold");
  assert.ok(src.includes('else if(action==="summary-review-accept"){await queueInRoom(()=>acceptHeldSummary(checkedRoom(),button.dataset.cardId,'), "click handler");
  assert.ok(src.includes('DIAG_ENUMS.action=["summary-review-accept",'), "diagnostic action name");
  assert.ok(extract("async function resolveSummaryReview(").includes("전체 응답은 새 기억으로 직접 저장할 수 없습니다."), "the old save path for other responses is unchanged");
  console.log("summary hold passed");
})().catch(e => { console.error(e); process.exitCode = 1; });
