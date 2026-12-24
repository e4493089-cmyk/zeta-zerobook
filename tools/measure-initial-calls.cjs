#!/usr/bin/env node
// Plans the first full summary for a controlled data set (fictional text, fixed average length) on each connection and
// prints calls, turns per request, input size, reserved output and what a simulated send loop would do (re-splits after
// an input overflow). It makes no network request. Usage: node tools/measure-initial-calls.cjs [avgChars=1200] [turns=10000]
"use strict";
const vm = require("node:vm"), path = require("node:path"), assert = require("node:assert/strict");
const src = require("node:fs").readFileSync(path.join(__dirname, "..", "zerobook.user.js"), "utf8").replace(/\r\n/g, "\n");
function extract(start) {
  const i = src.indexOf(start); assert.ok(i >= 0, "missing: " + start);
  const pre = src.slice(Math.max(0, i - 6), i), from = pre === "async " ? i - 6 : i;
  let k = src.indexOf("(", i), pd = 0; for (; k < src.length; k++) { if (src[k] === "(") pd++; else if (src[k] === ")" && --pd === 0) break; }
  let d = 0, j = src.indexOf("{", k); for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}" && --d === 0) break; }
  return src.slice(from, j + 1);
}
const line = re => { const m = src.match(re); assert.ok(m, "missing " + re); return m[0] + "\n"; };
const ctx = { console, now: () => Date.now() }; vm.createContext(ctx);
vm.runInContext(line(/^ *const INITIAL_MAX_OUTPUT_TOKENS.*$/m) + line(/^ *const modelMeta=new Map.*$/m) + line(/^ *const INITIAL_LADDER=.*$/m) + line(/^ *const INITIAL_FIXED_TOKENS=.*$/m) + line(/^ *const clone *=.*$/m) +
  ["initialChunkTurns", "memoryApiProfile", "modelIdRules", "validModelMeta", "modelCapacity", "initialOutputTokens", "initialCaps", "buildPlan", "buildCheckpoint", "recoverBuildPlan", "splitBuildPart", "adaptBuildPlan", "promptOverWindow", "singleTurnOverflow", "shouldSplitBuild", "makeInitialJob", "partInputChars", "initialBuildEstimate", "initialStartNotice"].map(n => extract("function " + n + "(")).join("\n") +
  "\nthis.uid=p=>p+'1';this.INITIAL_PROMPT_CHARS=INITIAL_PROMPT_CHARS;", ctx);
const avg = Number(process.argv[2]) || 1200, n = Number(process.argv[3]) || 10000;
const turns = Array.from({ length: n }, (_, i) => ({ ref: "t" + i, user: "가".repeat(Math.round(avg * .15)), ai: "나".repeat(avg - Math.round(avg * .15)) }));
const measured = turns.reduce((s, t) => s + t.user.length + t.ai.length, 0) / n;
const models = [["gemini/gemini-3.8-flash", "Gemini Flash"], ["gemini/gemini-4-carbon", "Gemini 4 Carbon"], ["anthropic/claude-opus-5-5", "Claude 5.5"], ["anthropic/claude-opus-5-6", "Claude Opus 5.6"], ["anthropic/claude-sonnet-5-6", "Claude Sonnet 5.6"],
  ["chatgpt/gpt-5", "ChatGPT GPT-5"], ["chatgpt/gpt-6.1-sol", "ChatGPT GPT-6.1 Sol"], ["chatgpt/gpt-6.2-sol", "ChatGPT GPT-6.2 Sol (미등록)"], ["openai/gpt-5", "OpenAI GPT-5"], ["openai/gpt-6.1-sol", "OpenAI GPT-6.1 Sol"], ["openai/gpt-6.9-unknown", "OpenAI 미등록"], ["gemini/gemini-4.999-unknown", "Gemini 미등록"], ["openrouter/vendor/model", "OpenRouter(메타 없음)"]];
const rows = [];
for (const [model, label] of models) {
  const parts = ctx.buildPlan(turns, "api", model, { large: true, chunkTurns: 0, narrativeMax: 6000 }), cap = ctx.modelCapacity(model), caps = ctx.initialCaps(model, 0, 6000);
  const by = new Map(turns.map(t => [t.ref, t]));
  let resplits = 0, sent = 0;
  for (const p of parts) { sent++; if (ctx.promptOverWindow("x".repeat(ctx.INITIAL_PROMPT_CHARS + p.reduce((s, r) => s + by.get(r).user.length + by.get(r).ai.length + 100, 0)), model, { large: true, narrativeMax: 6000 })) resplits++; }
  const inputChars = parts.reduce((s, p) => s + p.reduce((a, r) => a + by.get(r).user.length + by.get(r).ai.length + 100, 0), 0);
  rows.push({ 모델: label, 한도입력: cap.contextTokens, 출력예약: cap.outputTokens, 계획호출: parts.length, "구간당 턴": Math.round(n / parts.length), "구간당 입력(자)": Math.round(inputChars / parts.length + ctx.INITIAL_PROMPT_CHARS), "예상 입력 토큰(자=1)": inputChars + parts.length * ctx.INITIAL_PROMPT_CHARS, 모의전송: sent, 초과재분할: resplits });
}
console.log("평균 턴 길이 실측 " + measured.toFixed(1) + "자 · " + n.toLocaleString() + "턴 · 가상 데이터 · 네트워크 호출 없음");
console.table(rows);
