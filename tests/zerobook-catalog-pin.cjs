// The store downloads each preset from raw.githubusercontent.com/<catalog.commit>/<file> and checks its SHA-256.
// If a preset changes after the commit the catalog points to, every install fails with "프리셋 SHA-256 해시 불일치".
// So the files AT the pinned commit must hash to what the catalog says (regenerate the catalog after the last
// preset change: node tools/addons-release.cjs, then commit it).
"use strict";
const assert = require("node:assert/strict"), crypto = require("node:crypto"), fs = require("node:fs"), cp = require("node:child_process");
const root = __dirname + "/..", cat = JSON.parse(fs.readFileSync(root + "/addons/catalog.json", "utf8"));
const sha = b => crypto.createHash("sha256").update(b).digest("hex");
const show = f => { try { return cp.execFileSync("git", ["show", cat.commit + ":" + f], { cwd: root, maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "ignore"] }); } catch (_) { return null; } };
if (show("addons/catalog.json") === null && show("zerobook.user.js") === null) { console.log("catalog pin: commit not in this checkout, skipped"); process.exit(0); }
const files = [...cat.presets.flatMap(p => [[p.file, p.sha256], ...Object.values(p.resources || {}).map(r => [r.file, r.sha256])]), ...Object.values(cat.icons || {}).map(i => [i.file, i.sha256])];
for (const [file, hash] of files) {
  const atPin = show(file); assert.ok(atPin, file + " exists at the pinned commit " + cat.commit.slice(0, 7));
  assert.equal(sha(atPin), hash, file + ": pinned-commit bytes match the catalog hash");
  assert.equal(sha(fs.readFileSync(root + "/" + file)), hash, file + ": working copy matches the catalog hash");
}
console.log("catalog pin ok (" + files.length + " files at " + cat.commit.slice(0, 7) + ")");
