"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(root, "zerobook.user.js"), "utf8").replace(/\r\n/g, "\n");
const betaSrc = fs.readFileSync(path.join(root, "zerobook-beta.user.js"), "utf8").replace(/\r\n/g, "\n");

// 1. Verify Google Drive-only UI (no Cloudflare R2 select option in UI markup)
assert.ok(!src.includes('id="zlm-cloud-provider"'), "Removed provider select should not reappear in UI");
assert.ok(!src.includes("Cloudflare R2 (개인 Worker)"), "Cloudflare R2 UI option should stay removed");
assert.ok(src.includes('id="zlm-cloud-enabled"'), "Google Drive toggle switch must exist");
assert.ok(src.includes('data-action="cloud-help"'), "Google Drive ? help modal button must exist");
assert.ok(betaSrc.includes('data-action="cloud-help"'), "Beta build must include ? help modal button");

// 2. Verify Semantic Search moved into Injection Settings and Data Management 4-part order
const injIdx = src.indexOf("<h2>주입 설정</h2>");
const semIdx = src.indexOf('<details id="zlm-semantic-details">');
const dataIdx = src.indexOf('id="zlm-data-management"><h2>데이터 관리</h2>');
const backupIdx = src.indexOf('id="zlm-data-backup"><h3>백업 및 복원</h3>');
const carryIdx = src.indexOf('id="zlm-data-carry"><h3>다른 대화방의 기억 가져오기</h3>');
const cloudIdx = src.indexOf('<details id="zlm-cloud-details">');
const advIdx = src.indexOf('<details class="zlm-advanced" id="zlm-data-advanced">');

assert.ok(injIdx > 0 && semIdx > injIdx && semIdx < dataIdx, "Semantic Search must be inside Injection Settings before Data Management");
assert.ok(dataIdx > 0 && backupIdx > dataIdx, "Backup & Restore must be first in Data Management");
assert.ok(carryIdx > backupIdx, "Carry Room must follow Backup & Restore");
assert.ok(cloudIdx > carryIdx, "Google Drive Auto Backup must follow Carry Room");
assert.ok(advIdx > cloudIdx, "Advanced Settings must be last in Data Management");

// Google Drive & Advanced Settings must be collapsed by default (no open attribute)
assert.ok(!src.includes('<details id="zlm-cloud-details" open'), "Google Drive backup details must be collapsed by default");
assert.ok(!src.includes('<details class="zlm-advanced" id="zlm-data-advanced" open'), "Advanced settings details must be collapsed by default");

// 3. 1.10.9 (user choice): no per-field help icons or popover; only the Google Drive title ? stays.
for (const gone of ["SETTINGS_HELP", "setupSettingsHelp", "zlm-help-trigger", "zlm-help-popover"])
  assert.ok(!src.includes(gone), gone + " is removed");
assert.ok(/data-action="cloud-help"[^>]*>\$\{zlmIcon\("help"\)\}<\/button>/.test(src), "Google Drive title keeps its ? guide button");
assert.ok(src.includes("#zlm-overlay .zlm-summary-title{display:inline-flex"), "title and ? stay on one line");

// 4. Google Drive guide: clicks inside the shadow root must not close it; the script is copied, not linked.
const modal = (src.match(/function openHelpModal\(guide\)\{[\s\S]*?\n  \}\n/) || [""])[0];
assert.ok(modal, "openCloudHelpModal exists");
assert.ok(modal.includes("e.composedPath()[0]===layer") && !modal.includes("e.target===layer"), "only a backdrop click closes the guide");
assert.ok(modal.includes('"백업 코드 복사"') && !modal.includes("백업 코드 보기"), "backup code is copied, not opened");
assert.ok(/cloud\/google-drive-backup\.gs/.test(modal) && modal.includes("navigator.clipboard.writeText(code)"), "copies the Apps Script source");
assert.ok(modal.includes("codeBox.hidden=false"), "shows the code to copy by hand when the clipboard is refused");

console.log("PASS zerobook-settings-help (Drive title guide only, 4-section Data Management, guide stays open)");
