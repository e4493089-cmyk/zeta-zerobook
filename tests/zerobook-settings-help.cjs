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

// 2. 1.10.97: the rarely used parts are flat blocks inside one closed fold after the injection settings, in a fixed order.
const injIdx = src.indexOf("<h2>주입 설정</h2>");
const dataIdx = src.indexOf('<details class="zlm-compact-details" id="zlm-data-management"><summary>고급 · 데이터 관리</summary>');
const backupIdx = src.indexOf('id="zlm-data-backup"><h3>파일 백업/복원 (전체·현재 방)</h3>');
const carryIdx = src.indexOf('id="zlm-data-carry"><h3>다른 대화방의 기억 가져오기</h3>');
const cloudIdx = src.indexOf('<div class="zlm-data-block" id="zlm-cloud-details">');
const semIdx = src.indexOf('<div class="zlm-data-block" id="zlm-semantic-details">');
const advIdx = src.indexOf('id="zlm-data-advanced">');

assert.ok(injIdx > 0 && dataIdx > injIdx, "the fold follows the injection settings and is closed by default");
assert.ok(backupIdx > dataIdx, "Backup & Restore must be first in the fold");
assert.ok(carryIdx > backupIdx, "Carry Room must follow Backup & Restore");
assert.ok(cloudIdx > carryIdx, "Google Drive Auto Backup must follow Carry Room");
assert.ok(semIdx > cloudIdx, "Semantic Search must follow Google Drive");
assert.ok(advIdx > semIdx, "Storage & recovery must be last");
for (const id of ["zlm-cloud-details", "zlm-semantic-details", "zlm-data-advanced"])
  assert.ok(!new RegExp('<details[^>]*id="' + id).test(src), id + " is not a fold inside the fold");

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

console.log("PASS zerobook-settings-help (Drive title guide only, one closed data fold in order, guide stays open)");
