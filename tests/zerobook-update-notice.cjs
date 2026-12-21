// Update notice: reads only the remote @version line, checks at most every 8 hours,
// pops up at most 3 times a day and only in a chat room, includes the iOS loader,
// and shows a red "!" by the panel version. Fictional data only.
"use strict";
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const read = f => fs.readFileSync(__dirname + "/../" + f, "utf8").replace(/\r\n/g, "\n");
const src = read("zerobook.user.js");

function extract(s, start) {
  const i = s.indexOf(start);
  assert.ok(i >= 0, "missing: " + start);
  let depth = 0, j = s.indexOf("{", s.indexOf(")", i));
  for (; j < s.length; j++) {
    if (s[j] === "{") depth++;
    else if (s[j] === "}" && --depth === 0) break;
  }
  return s.slice(i, j + 1);
}
const line = (s, start) => { const i = s.indexOf(start); assert.ok(i >= 0, "missing: " + start); return s.slice(i, s.indexOf("\n", i)); };

function setup(s, { version = "1.2.3", edition = { id: "stable", title: "제로북", catalogBranch: "main" }, ios = false, remote = "1.2.4" } = {}) {
  const store = new Map(), calls = [], popups = [];
  let clock = 1e12, room = "room-a";
  const ctx = {
    EDITION: edition, ZEROBOOK_VERSION: version, inChatFrame: false,
    document: { getElementById: () => null, body: {} },
    now: () => clock, hostRoomId: () => room, setInterval: () => 1,
    get: async (k, f) => store.has(k) ? store.get(k) : f, set: async (k, v) => { store.set(k, JSON.parse(JSON.stringify(v))); },
    request: async o => { calls.push(o); return { status: 206, responseText: "// ==UserScript==\n// @name x\n// @version      " + remote + "\n" }; }
  };
  if (ios) ctx.__zerobookSceneV1 = null;
  vm.createContext(ctx);
  vm.runInContext(line(s, "const ZBU={") + line(s, "const zbNewer=") + extract(s, "function paintUpdateBadge(") + "function zbUpdatePopup(v){__popup(v)}" + extract(s, "async function zbUpdateCheck(") + ";globalThis.ZBU=ZBU;", ctx);
  ctx.__popup = v => popups.push(v);
  return { ctx, store, calls, popups, tick: ms => { clock += ms; }, leave: () => { room = ""; }, enter: () => { room = "room-a"; } };
}

(async () => {
  // Stable: newer version found, popup once, remote read with a small range request.
  const a = setup(src);
  await a.ctx.zbUpdateCheck();
  assert.equal(a.calls.length, 1, "first check reads the remote file");
  assert.equal(a.calls[0].url, "https://raw.githubusercontent.com/e4493089-cmyk/zeta-zerobook/main/zerobook.user.js", "stable reads the main branch file");
  assert.equal(a.calls[0].headers.Range, "bytes=0-4095", "only the header is requested");
  assert.equal(a.calls[0].anonymous, true, "no cookies");
  assert.deepEqual(a.popups, ["1.2.4"], "popup shows the new version");
  assert.equal(a.ctx.ZBU.latest, "1.2.4");

  // Same 8-hour window: no new request, no second popup.
  a.tick(60 * 60000); await a.ctx.zbUpdateCheck();
  assert.equal(a.calls.length, 1, "no re-check inside 8 hours");
  assert.equal(a.popups.length, 1, "no second popup inside 8 hours");

  // After 8 hours: re-check and popup again; at most 3 popups in 24 hours.
  for (let i = 0; i < 8; i++) { a.tick(3 * 3600000); await a.ctx.zbUpdateCheck(); }
  assert.equal(a.popups.length, 3, "3-hour steps over 25 hours: popups at 0h, 10h and 19h only");
  const perDay = (() => { const b = setup(src); return b; })();
  for (let i = 0; i < 24 * 4; i++) { await perDay.ctx.zbUpdateCheck(); perDay.tick(15 * 60000); }
  assert.ok(perDay.popups.length <= 3, "at most 3 popups a day, got " + perDay.popups.length);

  // Outside a chat room: no popup, but the badge state is still known.
  const c = setup(src); c.leave();
  await c.ctx.zbUpdateCheck();
  assert.equal(c.popups.length, 0, "no popup outside a chat room");
  assert.equal(c.ctx.ZBU.latest, "1.2.4");

  // Same or older remote version: nothing shown.
  for (const remote of ["1.2.3", "1.2.2", "1.1.9"]) {
    const d = setup(src, { remote }); await d.ctx.zbUpdateCheck();
    assert.equal(d.popups.length, 0, "no popup for remote " + remote);
    assert.equal(d.ctx.ZBU.latest, "", "no badge for remote " + remote);
  }
  // Numeric comparison, not string comparison.
  const e = setup(src, { version: "1.9.26", remote: "1.10.0" }); await e.ctx.zbUpdateCheck();
  assert.deepEqual(e.popups, ["1.10.0"], "1.10.0 is newer than 1.9.26");

  // iOS checks every 30 minutes and shares the result with the loader.
  const f = setup(src, { ios: true }); await f.ctx.zbUpdateCheck();
  assert.deepEqual(f.popups, ["1.2.4"]);
  assert.equal(f.store.get("zerobook.ios.loader.runtime.v1.notice").latest,"1.2.4");
  f.tick(1799999);await f.ctx.zbUpdateCheck();assert.equal(f.calls.length,1);
  f.tick(1);await f.ctx.zbUpdateCheck();assert.equal(f.calls.length,2);assert.equal(f.popups.length,1);

  // One timer survives repeated checks. A read marker is local to the edition.
  const dot = setup(src);
  let timers = 0;
  dot.ctx.setInterval = () => ++timers;
  dot.ctx.paintLauncherAlert = () => {};
  vm.runInContext(extract(src,"function readUpdateDot("),dot.ctx);
  await dot.ctx.zbUpdateCheck();
  assert.equal(dot.ctx.ZBU.unread,"1.2.4");
  dot.ctx.readUpdateDot();
  await Promise.resolve();
  assert.equal(dot.store.get(dot.ctx.ZBU.readKey),"1.2.4");
  for(let i=0;i<128;i++) await dot.ctx.zbUpdateCheck();
  assert.equal(dot.ctx.ZBU.unread,"");
  assert.equal(timers,1);
  assert.equal(dot.calls.length,1);

  // A broken remote answer does not throw and does not show anything.
  const g = setup(src); g.ctx.request = async () => { throw Error("network"); };
  await g.ctx.zbUpdateCheck();
  assert.equal(g.popups.length, 0);

  // Static wiring: room entry starts the check, panel header has the red "!" and hidden tip.
  assert.ok(extract(src, "async function onRoomChange(").includes("void zbUpdateCheck();"), "room entry checks for updates");
  assert.ok(src.includes('<span class="zlm-version">v${ZEROBOOK_VERSION}</span><span class="zlm-update-wrap" id="zlm-update-wrap" hidden><button type="button" aria-label="새 버전 있음">!</button>'), "red ! sits by the panel version");
  assert.ok(/zlm-update-wrap:hover \.zlm-update-tip,#zlm-overlay \.zlm-update-wrap\[data-open\] \.zlm-update-tip\{display:flex/.test(src), "tip shows on hover or tap");
  assert.ok(src.includes("background:#e5484d;color:#fff"), "badge is red");
  // The remote text is only matched for a version; it is never run or inserted.
  const check = extract(src, "async function zbUpdateCheck(");
  assert.ok(!/eval\(|new Function|innerHTML/.test(check), "remote text is never run or inserted");
  // The launcher dot is version-specific and independent of room warnings.
  const dots=setup(src), ctx=dots.ctx;
  const button={dataset:{},setAttribute(k,v){this[k]=v;}};
  ctx.document.getElementById=id=>id==="zlm-button"?{shadowRoot:{querySelector:()=>button}}:null;
  vm.runInContext("var launcherAlert=null;"+extract(src,"function paintLauncherAlert(")+extract(src,"function readUpdateDot("),ctx);
  await ctx.zbUpdateCheck();
  assert.equal(button.dataset.alert,"1");
  assert.match(button.title,/1\.2\.4/);
  ctx.launcherAlert={roomId:"room-a",message:"warning"};
  ctx.readUpdateDot();
  await Promise.resolve();
  assert.match(button.title,/warning/);
  ctx.launcherAlert=null;ctx.paintLauncherAlert();
  assert.equal(button.dataset.alert,undefined);
  ctx.ZBU.seen="";
  await ctx.zbUpdateCheck();
  assert.equal(button.dataset.alert,undefined);
  dots.tick(9*3600000);
  ctx.request=async()=>({status:206,responseText:"// @version 1.2.5\n"});
  await ctx.zbUpdateCheck();
  assert.match(button.title,/1\.2\.5/);
  ctx.readUpdateDot();
  ctx.ZBU.installed=true;ctx.paintLauncherAlert();
  assert.equal(button.dataset.alert,"1");
  ctx.readUpdateDot();
  assert.equal(button.dataset.alert,undefined);
  console.log("update notice passed");
})().catch(e => { console.error(e); process.exitCode = 1; });
