// First full summary planning with the model-based input limits: calls, request sizes and totals for turns of a
// controlled average length (300 / 1,200 / 2,000 / 3,000 characters) on every connection type, the chunk setting
// (auto, 30, 50, 100, 200, custom 5-1000), adaptive re-planning after a refused request, resume without re-sending.
// Fictional text only. The measured average length is printed so a wrong data set is visible.
"use strict";
const assert = require("node:assert/strict");
const vm = require("node:vm");
const src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
function extract(start) {
  const i = src.indexOf(start); assert.ok(i >= 0, "missing: " + start);
  const pre = src.slice(Math.max(0, i - 6), i), from = pre === "async " ? i - 6 : i;
  let k = src.indexOf("(", i), pd = 0; for (; k < src.length; k++) { if (src[k] === "(") pd++; else if (src[k] === ")" && --pd === 0) break; }
  let d = 0, j = src.indexOf("{", k); for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}" && --d === 0) break; }
  return src.slice(from, j + 1);
}
const line = re => { const m = src.match(re); assert.ok(m, "missing " + re); return m[0] + "\n"; };
const ctx = { console, now: () => Date.now() };
vm.createContext(ctx);
vm.runInContext(line(/^ *const INITIAL_MAX_OUTPUT_TOKENS.*$/m) + line(/^ *const modelMeta=new Map.*$/m) + line(/^ *const INITIAL_LADDER=.*$/m) + line(/^ *const INITIAL_FIXED_TOKENS=.*$/m) + line(/^ *const clone *=.*$/m) +
  ["initialChunkTurns", "memoryApiProfile", "modelIdRules", "modelCapacity", "initialOutputTokens", "initialCaps", "buildPlan", "buildCheckpoint", "recoverBuildPlan", "splitBuildPart", "adaptBuildPlan", "promptOverWindow", "singleTurnOverflow", "shouldSplitBuild", "makeInitialJob", "partInputChars", "initialBuildEstimate", "initialStartNotice"].map(n => extract("function " + n + "(")).join("\n") +
  "\nthis.uid=p=>p+'1';", ctx);

const models = [["gemini/gemini-3.5-flash-lite", "Gemini"], ["chatgpt/gpt-5", "ChatGPT 구독"], ["openai/gpt-5", "OpenAI API"], ["anthropic/claude-opus-5-5", "Claude 5.x"], ["anthropic/claude-sonnet-4-5", "Claude 4.x"], ["openrouter/vendor/model", "OpenRouter 기타"]];
const make = (n, len) => Array.from({ length: n }, (_, i) => ({ ref: "t" + i, user: "가".repeat(Math.round(len * .15)), ai: "나".repeat(len - Math.round(len * .15)) }));
const mean = list => list.reduce((s, t) => s + t.user.length + t.ai.length, 0) / list.length;
const FIXED = 9500;

// the setting normalizer
assert.equal(ctx.initialChunkTurns(0), 0); assert.equal(ctx.initialChunkTurns(""), 0); assert.equal(ctx.initialChunkTurns("abc"), 0);
assert.equal(ctx.initialChunkTurns(3), 5, "below the minimum becomes 5"); assert.equal(ctx.initialChunkTurns(5000), 1000); assert.equal(ctx.initialChunkTurns(100), 100);

// the wished size is really used: 100 turns are sent as 100 turns, not as 12
for (const [model, label] of models.slice(0, 4)) {
  for (const want of [30, 50, 100, 200]) {
    const list = make(400, want === 200 ? 500 : 1200);
    const parts = ctx.buildPlan(list, "api", model, { large: true, chunkTurns: want, narrativeMax: 6000 });
    assert.equal(parts[0].length, want, label + ": " + want + " turns per request are really sent");
    assert.equal(parts.flat().join("|"), list.map(t => t.ref).join("|"), label + ": nothing lost, order kept");
  }
}
// a wish bigger than the model can take is split further, only as much as needed
{
  const list = make(300, 3000), model = "chatgpt/gpt-5", caps = ctx.initialCaps(model, 1000, 6000);
  const parts = ctx.buildPlan(list, "api", model, { large: true, chunkTurns: 1000, narrativeMax: 6000 });
  assert.ok(parts.length > 1 && parts[0].length < 1000, "the wish is cut down to what fits");
  for (const p of parts) assert.ok(p.length * 3100 <= caps.hardChars + 3100, "no request is larger than the model limit");
}

// the table: calls, request sizes, totals, speed
const rows = [], t0all = Date.now();
const goals = { 100: 2, 1000: 20, 3000: 60, 5000: 100, 10000: 200 };
for (const len of [300, 1200, 2000, 3000]) {
  for (const n of [100, 1000, 3000, 5000, 10000]) {
    const list = make(n, len), avg = mean(list);
    assert.ok(Math.abs(avg - len) < 1, "the data set really averages " + len + " characters (" + avg + ")");
    for (const [model, label] of models) {
      const started = process.hrtime.bigint();
      const parts = ctx.buildPlan(list, "api", model, { large: true, chunkTurns: 0, narrativeMax: 6000 });
      const ms = Number(process.hrtime.bigint() - started) / 1e6, caps = ctx.initialCaps(model, 0, 6000);
      assert.equal(parts.flat().length, n); assert.equal(new Set(parts.flat()).size, n);
      const sizes = parts.map(p => p.length * (len + 100));
      assert.ok(Math.max(...sizes) <= caps.autoChars + len + 100, label + ": request stays inside the model limit");
      const total = sizes.reduce((a, b) => a + b, 0) + parts.length * FIXED;
      rows.push({ 평균: len, 턴: n, 모델: label, 호출: parts.length, "요청당 입력(자)": Math.round(total / parts.length), "총 입력(백만자)": Math.round(total / 1e5) / 10, "계획(ms)": Math.round(ms * 10) / 10 });
      // the optimisation goal for the common 1,200-character conversations on the four main connections
      if (len === 1200 && ["Gemini", "ChatGPT 구독", "OpenAI API", "Claude 5.x"].includes(label)) assert.ok(parts.length <= goals[n], label + " " + n + "턴 " + parts.length + "회 > 목표 " + goals[n] + "회");
    }
  }
}
console.table(rows.filter(r => r.평균 === 1200 || r.턴 === 10000));
console.log("전체 계획 시간 " + (Date.now() - t0all) + "ms");

// refused request: the failing part is halved, finished parts stay, later parts follow the smaller cap
{
  const model = "anthropic/claude-sonnet-4-5", list = make(400, 1500);
  const job0 = ctx.makeInitialJob(list, "api", model, { chunkTurns: 0, narrativeMax: 6000 });
  assert.ok(job0.large && job0.parts.length >= 3);
  const job = { ...job0, next: 1 }, input = ctx.partInputChars(job.parts[1].map(r => list.find(t => t.ref === r)));
  const next = ctx.adaptBuildPlan(job, list, input);
  assert.equal(next.parts.slice(0, 1).flat().join(), job.parts.slice(0, 1).flat().join(), "finished parts unchanged");
  assert.equal(next.parts.flat().join("|"), list.map(t => t.ref).join("|"), "nothing lost or duplicated after the adaptation");
  assert.equal(next.parts[1].length + next.parts[2].length, job.parts[1].length, "the refused part is split in two");
  assert.ok(next.charCap < input && next.charCap >= input * .5, "the new cap follows the refused size");
  for (const p of next.parts.slice(3)) assert.ok(p.length * 1600 <= next.charCap + 1600, "later parts follow the new cap");
  // resume without edits needs no new plan, and the plan with a cap is kept stable
  assert.equal(ctx.recoverBuildPlan({ ...next, mode: "api", model }, list), null);
  // input too large now: split; normal size: no split
  assert.equal(ctx.shouldSplitBuild("x", list.slice(0, 10), model, job0), false);
  assert.equal(ctx.shouldSplitBuild("x", make(60, 3000), "openrouter/vendor/model", { ...job0, large: true }), true);
}
// jobs saved before this change keep the plan they were made with
{
  const oldJob = { mode: "api", model: "chatgpt/gpt-5", parts: [["a"], ["b"]], next: 0 };
  const list = [{ ref: "a", user: "x", ai: "y" }, { ref: "b", user: "x", ai: "y" }];
  assert.equal(ctx.recoverBuildPlan(oldJob, list), null);
  assert.ok(!ctx.makeInitialJob(list, "manual", "manual-json").large, "manual jobs do not use the large plan");
}
// A server that only accepts requests up to a size smaller than planned: the loop (refuse -> adapt -> continue)
// wastes only a few requests, finished parts are never sent again and every turn is covered exactly once.
{
  const model = "chatgpt/gpt-5", list = make(3000, 1200), byRef = new Map(list.map(t => [t.ref, t]));
  for (const limit of [30000, 60000]) {
    let job = ctx.makeInitialJob(list, "api", model, { chunkTurns: 0, narrativeMax: 6000 }), refused = 0, accepted = 0, resent = 0;
    const done = new Set(), startParts = job.parts.length;
    while (job.next < job.parts.length) {
      const part = job.parts[job.next].map(r => byRef.get(r)), size = ctx.partInputChars(part);
      if (part.some(t => done.has(t.ref))) resent++;
      if (size > limit) { refused++; job = ctx.adaptBuildPlan(job, list, size); assert.ok(job, "a refused part can always be split"); continue; }
      accepted++; part.forEach(t => done.add(t.ref)); job = { ...job, next: job.next + 1 };
    }
    assert.equal(done.size, 3000, "every turn was sent"); assert.equal(resent, 0, "no finished part is sent again");
    assert.ok(refused <= 4, "limit " + limit + ": only " + refused + " refused requests (<=4)");
    console.log("서버 한도 " + limit + "자: 처음 계획 " + startParts + "구간 → 거절 " + refused + "회, 성공 " + accepted + "회");
  }
}
// the estimate shown before starting
{
  const list = make(1000, 1200), e = ctx.initialBuildEstimate(list, "chatgpt/gpt-5", 0, 6000);
  assert.equal(e.turns, 1000); assert.ok(e.calls >= 15 && e.calls <= 20); assert.ok(e.perRequest >= 50 && e.perRequest <= 70);
  assert.ok(e.inputChars > 1.2e6 && e.inputChars < 1.6e6); assert.ok(["낮음", "보통", "높음"].includes(e.risk));
  const g = ctx.initialBuildEstimate(list, "gemini/gemini-3.5-flash-lite", 0, 6000);
  assert.equal(g.risk, "낮음", "a 1M window with 160k characters is low risk"); assert.ok(g.calls < e.calls);
  const small = ctx.initialBuildEstimate(list, "openrouter/vendor/model", 200, 6000);
  assert.ok(small.calls > e.calls, "a small-window model needs more requests even when 200 turns are wished");
  assert.ok(ctx.initialBuildEstimate([{ ref: "x", user: "a", ai: "b".repeat(300000) }], "chatgpt/gpt-5", 0, 6000).error, "one turn larger than any request is reported, not cut");
}
// Stress: random refusals, random model limits and random stop/resume while building. Whatever happens, every turn is
// sent exactly once, in order, and the loop always ends (seeded, so a failure can be repeated).
{
  let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let round = 0; round < 60; round++) {
    const model = models[Math.floor(rnd() * models.length)][0], n = 50 + Math.floor(rnd() * 1500), len = [300, 1200, 3000][Math.floor(rnd() * 3)];
    const list = make(n, len), byRef = new Map(list.map(t => [t.ref, t])), limit = 8000 + Math.floor(rnd() * 150000);
    let job = ctx.makeInitialJob(list, "api", model, { chunkTurns: [0, 30, 100, 1000][Math.floor(rnd() * 4)], narrativeMax: 6000 }), steps = 0;
    const sent = [];
    while (job.next < job.parts.length) {
      assert.ok(++steps < 5000, "the loop must end (round " + round + ")");
      const part = job.parts[job.next].map(r => byRef.get(r)), size = ctx.partInputChars(part);
      if (size > limit || rnd() < .05) {
        if (part.length <= 1) { if (size > limit) { sent.push(...part.map(t => t.ref)); job = { ...job, next: job.next + 1 }; } continue; }
        job = ctx.adaptBuildPlan(job, list, size); continue;
      }
      sent.push(...job.parts[job.next]); job = { ...job, next: job.next + 1 };
      if (rnd() < .1) job = JSON.parse(JSON.stringify(job)); // stop and resume from the stored job
    }
    assert.equal(sent.join("|"), list.map(t => t.ref).join("|"), "round " + round + ": every turn sent once, in order");
  }
}
// The finished prompt, not only the conversation text, decides: a small conversation with a huge context block is split;
// a single turn that cannot fit is reported, never cut.
{
  const model = "openrouter/vendor/model", job = ctx.makeInitialJob(make(100, 1000), "api", model, { chunkTurns: 0, narrativeMax: 6000 });
  const part = make(10, 1000), window = Math.floor(128000 * .5 > 0 ? Math.min(128000, 200000) * .5 : 0);
  assert.equal(ctx.shouldSplitBuild("x".repeat(1000), part, model, job), false, "a normal prompt is not split");
  assert.equal(ctx.shouldSplitBuild("x".repeat(window + 5000), part, model, job), true, "a huge finished prompt is split although the turns are small");
  const one = make(1, 1000);
  assert.equal(ctx.singleTurnOverflow("x".repeat(1000), one, model, job), "");
  assert.match(ctx.singleTurnOverflow("x".repeat(window + 5000), one, model, job), /원문은 자르지 않았어요/);
  assert.equal(ctx.singleTurnOverflow("x".repeat(window + 5000), make(2, 1000), model, job), "", "several turns are split instead");
}
// The notice shown before a full build starts
{
  const model = "chatgpt/gpt-5", list = make(1000, 1200), job = ctx.makeInitialJob(list, "api", model, { chunkTurns: 0, narrativeMax: 6000 });
  const text = ctx.initialStartNotice(list, job, model);
  for (const part of ["전체 대화 1,000턴", "선택한 모델 chatgpt · gpt-5", "한 번에 약", "예상 요청", "예상 입력 약", "입력량 위험도", "요금은"]) assert.ok(text.includes(part), part);
  assert.ok(!/원|\$|달러/.test(text.replace("요금은 계정과 모델에 따라 달라서 계산하지 않았어요.", "")), "no invented price");
}
console.log("initial plan ok");
