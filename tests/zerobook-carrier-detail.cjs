// Diagnostic reports of failed memory injections only said "source-changed-or-mismatch": which part differed (bubble
// count, position, speaker, text, ...) was shown in the app but never written to the report, so reports could not be
// told apart. The difference kind (an enum, no text) must be recorded with both carrier-error paths. Fictional data only.
"use strict";
const assert = require("node:assert/strict");
const src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
assert.match(src, /memoryDiag\(roomId,"multi-write-error",\{reason:diagReason\(e\),detailCode:diagDetail\(e\),\.\.\.\(e\.carrierDifference\?\{detailCode:e\.carrierDifference\}:\{\}\)\}\)/, "multi-write-error carries the difference kind");
assert.match(src, /memoryDiag\(roomId,"carrier-error",\{kind:operation,reason:diagReason\(e\),detailCode:diagDetail\(e\),\.\.\.\(e\.carrierDifference\?\{detailCode:e\.carrierDifference\}:\{\}\)\}\)/, "carrier-error carries the difference kind");
const enums = src.match(/DIAG_ENUMS\.detailCode=\[([^\]]*)\]/)[1];
for (const k of ["parts", "position", "speaker", "text", "metadata", "type", "missing"]) assert.ok(enums.includes('"' + k + '"'), "allowed detailCode: " + k);
console.log("carrier-detail ok");
// A changed answer before a send names which part differs, so the report shows why (fixed list only).
assert.match(src, /throw Object\.assign\(Error\("답변이 변경되었습니다\. 자동 덮어쓰기 중단"\),\{carrierDifference:difference\}\)/);
