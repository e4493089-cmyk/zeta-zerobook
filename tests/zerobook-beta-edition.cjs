"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const coreSrc = fs.readFileSync(path.join(root, "zerobook.user.js"), "utf8").replace(/\r\n/g, "\n");
const betaSrc = fs.readFileSync(path.join(root, "zerobook-beta.user.js"), "utf8").replace(/\r\n/g, "\n");
const iosBetaSrc = fs.readFileSync(path.join(root, "zerobook-ios-loader-beta.user.js"), "utf8").replace(/\r\n/g, "\n");

// 1. Metadata & isolation checks on zerobook-beta.user.js
assert.match(betaSrc, /^\/\/ @name\s+zerobook-beta\s*$/m);
assert.match(betaSrc, /^\/\/ @namespace\s+https:\/\/zeta-ai\.io\/zerobook-beta\s*$/m);
assert.match(betaSrc, /^\/\/ @version\s+\d+\.\d+\.\d+\s*$/m);
assert.ok(!/^\/\/ @version\s+.*-beta/m.test(betaSrc), "beta @version must not carry a -beta suffix");
assert.match(betaSrc, /^\/\/ @connect\s+raw\.githubusercontent\.com\s*$/m);
// The store address is named in full: script managers do not all read "*.workers.dev".
for (const f of ["zerobook.user.js", "zerobook-ios-loader.user.js"]) assert.ok(require("node:fs").readFileSync(require("node:path").join(__dirname, "..", f), "utf8").includes("// @connect      " + new URL(/ZL_STORE="([^"]+)"/.exec(betaSrc)[1]).hostname), f);
assert.match(betaSrc, /^\/\/ @updateURL\s+.*\/beta\/zerobook-beta\.user\.js\s*$/m);
assert.match(betaSrc, /^\/\/ @downloadURL\s+.*\/beta\/zerobook-beta\.user\.js\s*$/m);
assert.ok(betaSrc.includes("// zerobook-ios-bridge-v1"), "beta core must preserve iOS bridge marker");
assert.ok(betaSrc.trimEnd().endsWith("// zerobook-core-end-v1"), "beta core must preserve end marker");
assert.ok(betaSrc.includes('vaultName: "ZETA-Archive-Encrypted-Beta"'));
assert.ok(betaSrc.includes('bridge: "zeta-memory-frame-v2-beta"'));
assert.ok(betaSrc.includes('otherBridge: "zeta-memory-frame-v2"'));
assert.ok(betaSrc.includes('cloudSlotPrefix: "beta:"'));
assert.ok(betaSrc.includes('backupPrefix: "zeta-memory-beta-"'));
assert.ok(!/indexedDB\.open\("ZETA-Archive-Encrypted"/.test(betaSrc), "stable vault name must not remain");

// 2. Stable source keeps stable defaults
assert.match(coreSrc, /^\/\/ @name\s+제로북\s*$/m);
assert.match(coreSrc, /^\/\/ @namespace\s+https:\/\/zeta-ai\.io\/\s*$/m);
assert.ok(coreSrc.includes('vaultName: "ZETA-Archive-Encrypted"'));
assert.ok(coreSrc.includes('bridge: "zeta-memory-frame-v2"'));

// 3. Beta iOS loader isolation & sourceVersion compatibility
assert.match(iosBetaSrc, /^\/\/ @name\s+zerobook-beta · iOS 로더\s*$/m);
assert.match(iosBetaSrc, /^\/\/ @namespace\s+https:\/\/zeta-ai\.io\/zerobook-ios-loader-beta\s*$/m);
assert.match(iosBetaSrc, /^\/\/ @version\s+\d+\.\d+\.\d+\s*$/m);
assert.ok(iosBetaSrc.includes("/beta/zerobook-beta.user.js"));
assert.ok(iosBetaSrc.includes("zerobook.ios.loader.beta.runtime.v1"));
{
  const fnMatch = iosBetaSrc.match(/function sourceVersion\(code\)\{[\s\S]*?\n  \}/);
  assert.ok(fnMatch, "sourceVersion not found in beta iOS loader");
  const ctx = vm.createContext({ MAX_SOURCE: 2 * 1024 * 1024 });
  vm.runInContext(fnMatch[0], ctx);
  assert.match(ctx.sourceVersion(betaSrc), /^\d+\.\d+\.\d+$/, "beta iOS loader must accept zerobook-beta core");
  assert.equal(ctx.sourceVersion(coreSrc), "", "beta iOS loader must reject stable core");
}

// 4. Diagnostic schema accepts beta edition, -beta scriptVersion, and addon events
{
  const schemaMatch = betaSrc.match(/\/\/ ZEROBOOK_REPORT_SCHEMA_BEGIN[\s\S]*?\/\/ ZEROBOOK_REPORT_SCHEMA_END/);
  assert.ok(schemaMatch, "report schema block not found");
  const ctx = vm.createContext({
    EDITION: { id: "beta", versionSuffix: "-beta.1" },
    document: { documentElement: null, querySelector: () => null, getElementById: () => null }
  });
  vm.runInContext(schemaMatch[0], ctx);
  const rec = ctx.diagnosticRecord({
    event: "edition-conflict",
    edition: "beta",
    reason: "edition-conflict",
    scriptVersion: "1.9.17-beta.1",
    api: "addon-catalog",
    renderMode: "iframe"
  });
  assert.equal(rec.event, "edition-conflict");
  assert.equal(rec.edition, "beta");
  assert.equal(rec.reason, "edition-conflict");
  assert.equal(rec.scriptVersion, "1.9.17-beta.1");
  assert.equal(rec.api, "addon-catalog");
  assert.equal(rec.renderMode, "iframe");
}

// 5. Edition conflict halts carrierFetch & prepareCarrier
assert.ok(betaSrc.includes('if(editionConflict)throw Object.assign(Error('), "carrierFetch must halt on editionConflict");
assert.ok(betaSrc.includes('if(editionConflict){if(capture){capture.outcome="blocked";capture.reason="edition-conflict";}return false;}'), "prepareCarrier must halt on editionConflict");

console.log("zerobook-beta-edition OK");
