"use strict";
const assert = require("node:assert/strict");
const src = require("node:fs").readFileSync(__dirname+"/../zerobook.user.js","utf8").replace(/\r\n/g,"\n");
// Size measurement against v1.9.17 baseline (922,149 bytes, §12.2 reference target +8%)
const currentBytes = Buffer.byteLength(src, "utf8");
const deltaBytes = currentBytes - 922149;
const deltaPct = (deltaBytes / 922149) * 100;
// §12.2 makes +8% a goal, not a limit. beta.6 raised the runaway-growth guard to 20% (+17.4%),
// and 1.10.11–1.10.13 added three interactive Zero Lab apps (couple-journal, community-board,
// tarot-app) at ~+23%; this guard catches runaway growth and HANDOFF tracks the measured size.
// 1.10.20 added direct Claude, OpenAI and ChatGPT-subscription connections (~+26%); the user raised the guard to 27%.
// 1.10.26 added the injection cycle setting (~+0.35%); the user raised the guard to 28%.
console.log(`core size vs v1.9.17: +${deltaPct.toFixed(2)}% (${deltaBytes} bytes)`);
assert.ok(deltaPct < 28, `Unexpected core size bloat: ${deltaPct.toFixed(2)}% (${deltaBytes} bytes)`);
