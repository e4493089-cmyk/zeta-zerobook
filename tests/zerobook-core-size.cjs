"use strict";
// Size guards, measured in two parts (tools/size-report.cjs prints the full table):
//  1) ZeroBook core = the userscript WITHOUT the Zero Lab engine block. Limit: +60% over v1.9.17 (922,149 B). The user lifted the old +28% on 2026-12-26: features come first, this only catches a runaway build.
//  2) Zero Lab = the ZEROBOOK_ADDON_ENGINE_BEGIN..END block, with its own limits (proposed 1.10.62, see docs/SIZE_POLICY.md).
// The whole-file size is still recorded and printed, as is the change from the last release (docs/size-baseline.json) and
// the latest stable. Before 1.10.62 the 28% limit was applied to the whole file, which no longer fits now that Zero Lab
// is ~400 KB of the file; the limit itself was not changed, only what it is measured on.
const assert = require("node:assert/strict");
const R = require("../tools/size-report.cjs");
const text = R.readSource(""), m = R.measure(text);
assert.ok(m.parts, "Zero Lab sections could not be measured: " + m.note);
const corePct = (m.core - R.V1917) / R.V1917 * 100;
console.log(`whole file: ${m.total} B (${R.pct(m.total, R.V1917)} vs v1.9.17, informational)`);
console.log(`core: ${m.core} B ${R.pct(m.core, R.V1917)} vs v1.9.17 (limit +60%) | Zero Lab: ${m.engine} B`);
assert.ok(corePct < 60, `Core size bloat (Zero Lab excluded): ${corePct.toFixed(2)}% (${m.core - R.V1917} bytes over v1.9.17)`);

// Zero Lab limits: about twice the size at 1.11.53 (user, 2026-12-26: size is not to hold work back).
const LIMITS = { engine: 900000, parts: { "공통 CSS(설정창·툴바·스토어)": 60000, "공통 UI(설정창·툴바·스토어)": 90000, "사용자 스토어": 40000, "타로": 220000, "웹소 커뮤니티": 80000, "러브잇": 220000, "엔진·뷰어(검증·저장·설치·실행·공통 뷰어)": 240000 } };
assert.ok(m.engine <= LIMITS.engine, `Zero Lab engine ${m.engine} B is over its limit ${LIMITS.engine} B`);
for (const [k, lim] of Object.entries(LIMITS.parts)) { assert.ok(k in m.parts, "missing section " + k); assert.ok(m.parts[k] <= lim, `Zero Lab section "${k}" ${m.parts[k]} B is over its limit ${lim} B`); }
assert.deepEqual(Object.keys(m.parts).sort(), Object.keys(LIMITS.parts).sort(), "every Zero Lab section has a limit");

// Moving core code into the Zero Lab block would pass the core limit without making anything smaller: flag a large swap.
const base = R.loadBaseline();
if (base) {
  const dCore = m.core - base.core, dEngine = m.engine - base.engine;
  console.log(`since release ${base.label}: whole ${m.total - base.total >= 0 ? "+" : ""}${m.total - base.total} B | core ${dCore >= 0 ? "+" : ""}${dCore} B | Zero Lab ${dEngine >= 0 ? "+" : ""}${dEngine} B`);
  assert.ok(!(dCore <= -8192 && dEngine >= 8192), `Core shrank by ${-dCore} B while Zero Lab grew by ${dEngine} B: this looks like core code moved into the Zero Lab block. If that is intended, get the user's approval first.`);
}
const stable = R.stableRef();
if (stable) console.log(`latest stable (${stable.version}): whole ${stable.total} B, core ${stable.core} B -> beta core ${R.pct(m.core, stable.core)}`);
else console.log("latest stable: origin/main not available here, comparison skipped");
console.log("core size ok");
