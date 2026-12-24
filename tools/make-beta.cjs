#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const root = path.resolve(__dirname, "..");
const BETA_VERSION = process.env.ZEROBOOK_BETA_VERSION || "1.10.114";
const BETA_IOS_VERSION = process.env.ZEROBOOK_BETA_IOS_VERSION || "1.2.2";

function buildBetaCore() {
  const srcPath = path.join(root, "zerobook.user.js");
  const outPath = path.join(root, "zerobook-beta.user.js");
  const src = fs.readFileSync(srcPath, "utf8");

  if (!/^\d+\.\d+\.\d+$/.test(BETA_VERSION)) throw new Error("BETA_VERSION must be a 3-part semver (e.g. 1.10.0)");
  const verMatch = src.match(/^(\/\/ @version\s+)(\d+\.\d+\.\d+)\s*$/m);
  if (!verMatch) throw new Error("Cannot locate @version in zerobook.user.js");

  let out = src;
  out = out.replace(/^(\/\/ @name\s+)제로북\s*$/m, "$1zerobook-beta");
  out = out.replace(/^(\/\/ @namespace\s+)https:\/\/zeta-ai\.io\/\s*$/m, "$1https://zeta-ai.io/zerobook-beta");
  out = out.replace(/^(\/\/ @version\s+)\d+\.\d+\.\d+\s*$/m, `$1${BETA_VERSION}`);
  out = out.replace(
    /^(\/\/ @updateURL\s+)https:\/\/raw\.githubusercontent\.com\/e4493089-cmyk\/zeta-zerobook\/main\/zerobook\.user\.js\s*$/m,
    "$1https://raw.githubusercontent.com/e4493089-cmyk/zeta-zerobook/beta/zerobook-beta.user.js"
  );
  out = out.replace(
    /^(\/\/ @downloadURL\s+)https:\/\/raw\.githubusercontent\.com\/e4493089-cmyk\/zeta-zerobook\/main\/zerobook\.user\.js\s*$/m,
    "$1https://raw.githubusercontent.com/e4493089-cmyk/zeta-zerobook/beta/zerobook-beta.user.js"
  );
  out = out.replace(
    /const ZEROBOOK_VERSION="\d+\.\d+\.\d+"\+EDITION\.versionSuffix;/,
    `const ZEROBOOK_VERSION="${BETA_VERSION}"+EDITION.versionSuffix;`
  );

  const editionRe = /\/\/ ZEROBOOK_EDITION_BEGIN[\s\S]*?\/\/ ZEROBOOK_EDITION_END/;
  if (!editionRe.test(out)) throw new Error("Missing ZEROBOOK_EDITION_BEGIN/END markers");
  const betaEdition = `// ZEROBOOK_EDITION_BEGIN
  const EDITION = Object.freeze({
    id: "beta",
    title: "zerobook-beta",
    versionSuffix: "",
    vaultName: "ZETA-Archive-Encrypted-Beta",
    bridge: "zeta-memory-frame-v2-beta",
    otherBridge: "zeta-memory-frame-v2",
    cloudSlotPrefix: "beta:",
    backupPrefix: "zeta-memory-beta-",
    catalogBranch: "beta"
  });
  // ZEROBOOK_EDITION_END`;
  out = out.replace(editionRe, betaEdition);

  // Guard checks
  if (!out.includes("// zerobook-ios-bridge-v1")) throw new Error("Lost zerobook-ios-bridge-v1 marker");
  if (!out.trimEnd().endsWith("// zerobook-core-end-v1")) throw new Error("Lost zerobook-core-end-v1 marker");
  if (/^\/\/ @namespace\s+https:\/\/zeta-ai\.io\/\s*$/m.test(out)) throw new Error("Stable @namespace leaked into beta");
  if (/indexedDB\.open\("ZETA-Archive-Encrypted"/.test(out)) throw new Error("Stable IndexedDB vault name leaked into beta");
  if (/main\/zerobook\.user\.js/.test(out)) throw new Error("Stable update/download URL leaked into beta");
  if (/zeta-memory-userscript/.test(out)) throw new Error("Old repo name zeta-memory-userscript leaked into beta");

  fs.writeFileSync(outPath, out, "utf8");
  execFileSync(process.execPath, ["--check", outPath], { stdio: "inherit" });
  return { outPath, version: BETA_VERSION, bytes: Buffer.byteLength(out) };
}

function buildBetaIosLoader() {
  const srcPath = path.join(root, "zerobook-ios-loader.user.js");
  const outPath = path.join(root, "zerobook-ios-loader-beta.user.js");
  const src = fs.readFileSync(srcPath, "utf8");

  if (!/^\d+\.\d+\.\d+$/.test(BETA_IOS_VERSION)) throw new Error("BETA_IOS_VERSION must be a 3-part semver");

  let out = src;
  out = out.replace(/^(\/\/ @name\s+)제로북 · iOS 로더\s*$/m, "$1zerobook-beta · iOS 로더");
  out = out.replace(/^(\/\/ @namespace\s+)https:\/\/zeta-ai\.io\/zerobook-ios-loader\s*$/m, "$1https://zeta-ai.io/zerobook-ios-loader-beta");
  out = out.replace(/^(\/\/ @version\s+)\d+\.\d+\.\d+\s*$/m, `$1${BETA_IOS_VERSION}`);
  out = out.replace(
    /^(\/\/ @updateURL\s+)https:\/\/raw\.githubusercontent\.com\/e4493089-cmyk\/zeta-zerobook\/main\/zerobook-ios-loader\.user\.js\s*$/m,
    "$1https://raw.githubusercontent.com/e4493089-cmyk/zeta-zerobook/beta/zerobook-ios-loader-beta.user.js"
  );
  out = out.replace(
    /^(\/\/ @downloadURL\s+)https:\/\/raw\.githubusercontent\.com\/e4493089-cmyk\/zeta-zerobook\/main\/zerobook-ios-loader\.user\.js\s*$/m,
    "$1https://raw.githubusercontent.com/e4493089-cmyk/zeta-zerobook/beta/zerobook-ios-loader-beta.user.js"
  );
  out = out.replace(
    'const SOURCE="https://raw.githubusercontent.com/e4493089-cmyk/zeta-zerobook/main/zerobook.user.js";',
    'const SOURCE="https://raw.githubusercontent.com/e4493089-cmyk/zeta-zerobook/beta/zerobook-beta.user.js";'
  );
  out = out.replace(
    'const CACHE="zerobook.ios.loader.runtime.v1"',
    'const CACHE="zerobook.ios.loader.beta.runtime.v1"'
  );
  out = out.replace(
    'if(!/^\\/\\/ @name\\s+제로북\\s*$/m.test(meta)||!/^\\/\\/ @namespace\\s+https:\\/\\/zeta-ai\\.io\\/\\s*$/m.test(meta)||!code.includes("__zetaLongMemoryV2Installed"))return "";',
    'if(!/^\\/\\/ @name\\s+zerobook-beta\\s*$/m.test(meta)||!/^\\/\\/ @namespace\\s+https:\\/\\/zeta-ai\\.io\\/zerobook-beta\\s*$/m.test(meta)||!code.includes("__zetaLongMemoryV2Installed"))return "";'
  );
  out = out.replace("제로북 iOS · 원본 업데이트 확인", "zerobook-beta iOS · 원본 업데이트 확인");

  if (out.includes("/main/zerobook.user.js")) throw new Error("Stable SOURCE leaked into beta iOS loader");
  if (out.includes('"zerobook.ios.loader.runtime.v1"')) throw new Error("Stable CACHE key leaked into beta iOS loader");

  fs.writeFileSync(outPath, out, "utf8");
  execFileSync(process.execPath, ["--check", outPath], { stdio: "inherit" });
  return { outPath, version: BETA_IOS_VERSION, bytes: Buffer.byteLength(out) };
}

const core = buildBetaCore();
const ios = buildBetaIosLoader();
console.log(`Built ${path.basename(core.outPath)} (${core.version}, ${core.bytes} bytes)`);
console.log(`Built ${path.basename(ios.outPath)} (${ios.version}, ${ios.bytes} bytes)`);
