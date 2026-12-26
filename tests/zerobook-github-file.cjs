// Zero Lab downloads: GitHub refusing an address for a moment must not end the installation, and a lasting refusal says why.
const assert = require("node:assert/strict"), vm = require("node:vm"), src = require("node:fs").readFileSync(__dirname + "/../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");
const at = src.indexOf("  async function githubFile("); assert(at > 0);
const code = src.slice(at, src.indexOf("\n  }", at) + 4);
const run = async (statuses, what = "프리셋 다운로드") => {
  const waits = [], asked = [], c = { Error, Object, Promise, setTimeout: (f, ms) => { waits.push(ms); f(); }, request: async o => { asked.push(o); return { status: statuses[asked.length - 1], responseText: "file" }; } };
  vm.createContext(c); vm.runInContext(code, c);
  let text = null, error = null; try { text = (await c.githubFile("https://example.test/a.json", what)).responseText; } catch (e) { error = e; }
  assert.ok(asked.every(o => o.method === "GET" && o.anonymous === true && o.url === "https://example.test/a.json"));
  return { text, error, waits, tries: asked.length };
};
(async () => {
  assert.deepEqual(await run([200]), { text: "file", error: null, waits: [], tries: 1 });
  assert.equal((await run([429, 200])).text, "file"); assert.equal((await run([503, 429, 200])).text, "file");
  const busy = await run([429, 429, 429, 200]); assert.equal(busy.tries, 3, "gives up after three"); assert.match(busy.error.message, /프리셋 다운로드 실패 \(HTTP 429\).*잠시 막았어요/); assert.equal(busy.error.zlmHttp, 429);
  assert.match((await run([500, 502, 503])).error.message, /HTTP 503.*불안정/);
  const none = await run([404, 200]); assert.equal(none.tries, 1, "a missing file is not asked for again"); assert.match(none.error.message, /실패 \(HTTP 404\)$/);
  // Every Zero Lab download goes through it.
  assert.equal(src.split("await githubFile(").length - 1, 4); assert.ok(!/await request\(\{method:"GET",url:(?:base|`\$\{ADDON_CATALOG_REPO)/.test(src));
  console.log("github file ok");
})().catch(e => { console.error(e); process.exitCode = 1; });
