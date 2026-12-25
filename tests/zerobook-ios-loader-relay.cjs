// The iOS loader's page relay: a script nonce that appears late, and room data that only React's other copy holds.
const assert = require("node:assert/strict"), fs = require("fs"), vm = require("vm");
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert(i >= 0 && j > i, a); return s.slice(i, j); };
for (const file of ["zerobook-ios-loader.user.js", "zerobook-ios-loader-beta.user.js", "zerobook.user.js"]) {
  const src = fs.readFileSync(__dirname + "/../" + file, "utf8");
  // ---- which copy of the props ----
  const url = "https://frame.pingpong.ai/v2/index.html", find = fiber => { const c = { URL, location: { href: "https://zeta-ai.io/" }, document: { querySelectorAll: () => [{ src: url, __reactFiber$x: fiber }] } }; vm.runInNewContext(cut(src, "    function sceneRequest(", "    async function readScene(") + ";this.f=sceneRequest;", c); return c.f("a"); };
  const props = n => ({ roomId: "a", src: url, request: () => n });
  assert.equal(find({ memoizedProps: props(1) })(), 1, file); assert.equal(find({ memoizedProps: { roomId: "old" }, alternate: { memoizedProps: props(2) } })(), 2, file); assert.equal(find({ memoizedProps: { ...props(3), roomId: "b" } }), null, file);
  // ---- late nonce ----
  const part = cut(src, "    const inject=()=>{", src.includes("    const relay={page:relayPage") ? "    const relay={page:relayPage" : "    return {page:relayPage"), run = installed => {
    const added = [], on = {}, timers = []; let nonce = "";
    const c = { token: "t", installed: false, pageRelayBootstrap() {}, relayRoute() {}, resolveReady: v => { c.ready = v; }, setTimeout: f => timers.push(f), MutationObserver: class { observe() {} disconnect() {} },
      document: { readyState: "loading", head: { appendChild: s => added.push(s.nonce || "") }, createElement: () => ({ remove() {} }), querySelector: () => nonce ? { nonce } : null, addEventListener: (k, f) => { on[k] = f; }, removeEventListener: k => { delete on[k]; } } };
    vm.runInNewContext(part, c); assert.deepEqual(added, [""]); nonce = "n1"; if (installed) vm.runInContext("installed=true", c); on.DOMContentLoaded?.(); timers.forEach(f => f()); return [added, c.ready]; };
  assert.deepEqual(run(false), [["", "n1"], false], file + ": tried again with the nonce"); assert.deepEqual(run(true), [[""], true], file + ": already running, not added twice");
}
console.log("iOS loader relay: late nonce and alternate props ok");
