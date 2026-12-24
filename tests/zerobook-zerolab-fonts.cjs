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
// Since 1.10.85 the shell and all three apps share one font list (the user's token); the project's own Pretendard comes before
// the installed one, because Windows has no Pretendard and would fall through to the system font.
assert.ok(/--zl-font:-apple-system,BlinkMacSystemFont,"ZLM Pretendard Variable","Pretendard Variable",/.test(src), "shared font token");
assert.ok(/#zlm-zerolab-bar\{[^}]*font-family:var\(--zl-font\)/.test(src), "toolbar uses the shared font");
assert.ok(/#zlm-zerolab-host\{font-family:var\(--zl-font\)/.test(src), "settings window / sheets host uses the shared font");
assert.ok(/#zlm-button,#zlm-overlay,#zlm-toast,#zlm-notify\{font-family:"ZLM Pretendard Variable"/.test(src), "manager/overlay uses Pretendard");
// Both screens are shadow trees: a font declared inside them is ignored, so they must use the document-level list.
for (const [name, line] of [["tarot", 'root.innerHTML="<style>'], ["love-it", 'rootUI.innerHTML="<style>']]) {
  const app = src.split("\n").find(l => l.startsWith(line)), css = app?.slice(0, app.indexOf("</style>")) || "";
  assert.ok(css.length > 5000 && !css.includes("@font-face"), "no unused @font-face in the " + name + " shadow tree");
  assert.ok(/--font-(?:main|ui):var\(--zl-font\)/.test(css) && !/SUIT|Gowoon/.test(css), name + " uses the shared font");
  assert.ok(!/gradient\(/.test(css), name + ": no gradients");
}
// The user's design rules: nothing under 11px and no browser confirm boxes in the Zero Lab block.
const block = src.slice(src.indexOf("ZEROBOOK_ADDON_ENGINE_BEGIN"), src.indexOf("ZEROBOOK_ADDON_ENGINE_END")), community = JSON.parse(fs.readFileSync(root + "addons/community-reaction/preset.json", "utf8")).styles.css;
assert.ok(block.length > 300000);
for (const [name, css] of [["engine block", block], ["community", community]]) {
  assert.deepEqual([...css.matchAll(/font-size:\s*([\d.]+)px/g)].map(m => +m[1]).filter(x => x < 11), [], name + ": text under 11px");
  assert.ok(!/(?<![\w.])(?:window\.)?confirm\(/.test(css), name + ": browser confirm");
}
console.log("zero lab fonts ok");
