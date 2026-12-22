// Two tabs, a room switch or a reload while a full build advances: a change made from a stale copy of the job is refused,
// nothing is duplicated, nothing is lost, finished parts stay. Mock state only.
"use strict";
const assert = require("node:assert/strict"), vm = require("node:vm"), src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
function extract(start) {
  const i = src.indexOf(start); assert.ok(i >= 0, start);
  let k = src.indexOf("(", i), pd = 0; for (; k < src.length; k++) { if (src[k] === "(") pd++; else if (src[k] === ")" && --pd === 0) break; }
  let d = 0, j = src.indexOf("{", k); for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}" && --d === 0) break; }
  return src.slice(i, j + 1);
}
(async () => {
  let state = { rooms: { A: { initialBuild: { id: "j1", next: 2, updatedAt: 5, parts: [["a"], ["b"], ["c"], ["d"]] }, updatedAt: 1 }, B: { updatedAt: 1 } } }, host = "A", saves = 0, clock = 10;
  const c = { getState: async () => JSON.parse(JSON.stringify(state)), saveState: async s => { saves++; state = JSON.parse(JSON.stringify(s)); }, hostRoomId: () => host, now: () => ++clock };
  vm.createContext(c);
  vm.runInContext(extract("async function persistBuildChange("), c);
  const job0 = state.rooms.A.initialBuild;
  // tab 1 advances; tab 2 still holds the old copy and tries to change the plan
  const adv = await c.persistBuildChange("A", "initialBuild", job0, { ...job0, next: 3, updatedAt: 6 }, "tab1");
  assert.equal(adv.next, 3);
  await assert.rejects(c.persistBuildChange("A", "initialBuild", job0, { ...job0, parts: [["a"]], updatedAt: 7 }, "tab2"), /구축 진행 상태 변경/);
  assert.equal(state.rooms.A.initialBuild.next, 3, "the stale change did not overwrite the newer state");
  assert.equal(state.rooms.A.initialBuild.parts.length, 4, "no part lost or duplicated");
  // the room is switched while a request is running
  host = "B";
  await assert.rejects(c.persistBuildChange("A", "initialBuild", state.rooms.A.initialBuild, { ...state.rooms.A.initialBuild, next: 4 }, "switched"), /구축 진행 상태 변경/);
  assert.equal(state.rooms.A.initialBuild.next, 3, "a room switch never moves another room's build");
  assert.equal(state.rooms.B.initialBuild, undefined, "the other room is untouched");
  // the job was cancelled and removed by another tab
  host = "A"; delete state.rooms.A.initialBuild;
  await assert.rejects(c.persistBuildChange("A", "initialBuild", job0, { ...job0, next: 9 }, "late"), /구축 진행 상태 변경/);
  assert.equal(state.rooms.A.initialBuild, undefined, "a late response does not bring a cancelled build back");
  assert.equal(saves, 1, "only the one valid change was saved");
  console.log("concurrent build ok");
})().catch(e => { console.error(e); process.exit(1); });
