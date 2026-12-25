// 1.11.31: the last 50 turns stay in the order of the conversation. An older turn read later used to get "now" as its time and moved
// behind the newest one, so the memory and Zero Lab took an old scene for the current one. Real code, fictional data only.
"use strict";
const assert = require("node:assert/strict"), fs = require("node:fs"), { load } = require("./lib/policy-harness.cjs");
const src = fs.readFileSync(__dirname + "/../zerobook.user.js", "utf8");
let clock = 1e6;
const line = src.split("\n").find(l => /^\s*room\.turns=.*completed\.slice\(-MAX_TURNS\)/.test(l));
assert.ok(line, "the line under test");
let keep = null; try { keep = load({}, ["keepTurnOrder"]).ctx.keepTurnOrder; } catch (_) {}
const verify = Function("room", "completed", "stamp", "keepTurnOrder", "const MAX_TURNS=50,previous=new Map(room.turns.map(t=>[t.turnId,t]));" + line);
const all = Array.from({ length: 80 }, (_, i) => ({ turnId: "t" + i, user: "말 " + i, ai: "답 " + i }));
assert.ok(src.includes('turns: uniqueBy(turns, "turnId").sort((a, b) => a.timestamp - b.timestamp)'), "a stored room is sorted by time");
const order = r => [...r.turns].sort((a, b) => a.timestamp - b.timestamp).map(t => Number(t.turnId.slice(1)));
const range = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
const see = (r, list) => { clock += 60000; verify(r, list, clock, keep); return order(r); };
// only the newest were known at first; the older ones are read later
let r = { turns: [] }; assert.deepEqual(see(r, all.slice(60, 70)), range(60, 70)); assert.deepEqual(see(r, all.slice(0, 70)), range(20, 70), "older turns stay before the newer ones");
// a deleted turn lets one older turn back into the window
const cut = all.slice(0, 70).filter(t => t.turnId !== "t65"); assert.deepEqual(see(r, cut), [...range(19, 65), ...range(66, 70)]);
assert.deepEqual(see(r, [...cut, all[70]]).slice(-2), [69, 70], "the next new turn is last");
// an order that is already wrong is put right, and known times are kept when they are fine
r = { turns: [{ ...all[0], timestamp: 9e6 }, { ...all[1], timestamp: 5 }, { ...all[2], timestamp: 6 }] }; assert.deepEqual(see(r, all.slice(0, 3)), [0, 1, 2]); assert.deepEqual(r.turns.slice(1).map(t => t.timestamp), [5, 6]);
// 1.11.33: the clock of the device may be ahead of the server; a new answer still comes last
const push = src.match(/else (room\.turns\.push\(\{ turnId, user, ai: aiText.*\);)/)[1], add = Function("room", "turnId", "user", "aiText", "timestamp", "now", push);
r = { turns: [] }; see(r, all.slice(0, 5)); add(r, "t5", "말", "답", clock - 300000, () => clock); assert.deepEqual(order(r), range(0, 6));
add(r, "t6", "말", "답", clock + 300000, () => clock); assert.equal(r.turns.at(-1).timestamp, clock + 300000, "a normal time is kept"); assert.deepEqual(order(r), range(0, 7));
const base = src.match(/const baseTime = (.*);/)[1], at = Function("prepend", "room", "existingOldest", "candidates", "now", "return " + base);
assert.ok(at(false, r, 0, [1, 2], () => clock) > clock + 300000); assert.ok(at(true, r, 1000, [1, 2], () => clock) < 1000);
console.log("recent order ok");
