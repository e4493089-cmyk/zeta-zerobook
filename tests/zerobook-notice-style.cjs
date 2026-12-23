// A ZeroBook notice (#zlm-notify .zbn) is styled only by the panel stylesheet, which used to be installed when the
// panel was first opened. A notice shown earlier (e.g. an auto-summary failure) rendered as bare text at the page
// bottom. zbNotify must install that stylesheet itself, before it creates the notice box. Fictional data only.
"use strict";
const assert = require("node:assert/strict");
const src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
const i = src.indexOf("function zbNotify(");
assert.ok(i >= 0, "zbNotify exists");
const body = src.slice(i, i + 3000);
const style = body.indexOf("ensurePanelStyle()"), box = body.indexOf('getElementById("zlm-notify")');
assert.ok(style >= 0, "zbNotify installs the panel stylesheet");
assert.ok(box > style, "the stylesheet is installed before the notice box is created");
assert.match(src, /#zlm-notify \.zbn\{/, "the notice rules exist in the panel sheet");
assert.ok(src.indexOf("#zlm-notify .zbn{") > src.indexOf("const panelSheets=[]"), "and that sheet is the panel sheet");
console.log("notice-style ok");
