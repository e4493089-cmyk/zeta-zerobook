// Every Zero Lab surface uses Pretendard (the user's rule). The font is declared once at document level as
// "ZLM Pretendard Variable" / PretendardVariable; shadow-DOM @font-face is ignored by browsers, so a preset that
// names another family first (SUIT, an undeclared "Pretendard Variable") silently falls back to the system font.
"use strict";
const assert = require("node:assert/strict"), fs = require("node:fs");
const root = __dirname + "/../";
// (the 웹소 and 러브잇 presets keep the typefaces of their own mockups; only the Zero Lab chrome is checked here)
for (const d of ["couple-tarot"]) {
  const css = JSON.stringify(JSON.parse(fs.readFileSync(root + "addons/" + d + "/preset.json", "utf8")));
  assert.ok(!/SUIT|Suit/i.test(css.replace(/ZLM Pretendard/g, "")), d + ": no SUIT font");
  const families = [...css.matchAll(/(?:font-family|--font-main):\s*(\\"[^,;]*)/g)].map(m => m[1]);
  assert.ok(families.length > 0, d + ": has a font declaration");
  for (const f of families) assert.ok(/^\\"ZLM Pretendard Variable\\"/.test(f), d + ": Pretendard must come first: " + f.slice(0, 70));
}
const src = fs.readFileSync(root + "zerobook.user.js", "utf8");
assert.ok(/@font-face\{font-family:"ZLM Pretendard Variable";/.test(src), "document-level ZLM Pretendard Variable");
assert.ok(/#zlm-zerolab-bar\{[^}]*font-family:"ZLM Pretendard Variable"/.test(src), "toolbar uses Pretendard");
assert.ok(/#zlm-zerolab-host\{font-family:"ZLM Pretendard Variable"/.test(src), "settings window / sheets host uses Pretendard");
assert.ok(/#zlm-button,#zlm-overlay,#zlm-toast,#zlm-notify\{font-family:"ZLM Pretendard Variable"/.test(src), "manager/overlay uses Pretendard");
// The tarot screen is a shadow tree: a font declared inside it is ignored, so it must use the document-level family of its design.
const tarot = src.split("\n").find(l => l.startsWith('root.innerHTML="  <style>') && l.includes("arc-body"));
assert.ok(tarot && !tarot.includes("@font-face"), "no unused @font-face in the tarot shadow tree");
assert.ok(/--font-main: 'ZLM SUIT Variable',/.test(tarot) && /@font-face\{font-family:"ZLM SUIT Variable";/.test(src), "tarot uses the document-level SUIT font");
console.log("zero lab fonts ok");
