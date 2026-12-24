// The board's title is always the plot name shown at the top of ZeroBook, and its generate button is small.
// Needs Playwright + Chromium. Fictional data only.
const path = require("node:path"), assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm"), { execFileSync } = require("node:child_process");
const pw = require("playwright");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
(async () => {
  // Where the name comes from: plot information first, then the page, then the saved room; never the "대화방 …" stand-in.
  const src = fs.readFileSync(path.join(__dirname, "..", "..", "zerobook-beta.user.js"), "utf8"), cut = n => src.match(new RegExp("\\n  (?:async )?function " + n + "\\([\\s\\S]*?\\n  \\}"))[0];
  const ctx = vm.createContext({ local: {}, remote: {}, api: null, roomParticipantList: x => x || [] });
  vm.runInContext("const currentRoomIdentity=()=>local,frameRoomIdentity=async()=>remote,requestPlotIdentity=async()=>api;" + cut("roomHeaderIdentity") + cut("roomPlotTitle"), ctx);
  const name = (local, remote, api, room) => { Object.assign(ctx, { local: { names: [], ...local }, remote: { names: [], ...remote }, api }); return ctx.roomPlotTitle(room, "room-A"); };
  assert.equal(await name({ title: "화면 이름" }, {}, { title: "가상 플롯", names: [] }, {}), "가상 플롯");
  assert.equal(await name({ title: "화면 이름" }, {}, null, { roomTitle: "저장 이름" }), "화면 이름");
  assert.equal(await name({}, {}, null, { roomTitle: "저장 이름" }), "저장 이름");
  assert.equal(await name({}, {}, null, {}), "");

  const b = await pw.chromium.launch();
  try {
    for (const width of [390, 1280]) {
      const p = await b.newPage({ viewport: { width, height: 844 } });
      await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
      const open = async title => p.evaluate(async title => {
        const w = ms => new Promise(r => setTimeout(r, ms)); H.plotTitle = title;
        await H.close?.(); await H.open("official.community-reaction"); await w(500);
        const box = e => e.getBoundingClientRect(), hd = document.querySelector(".zcb-app-header"), t = hd.querySelector(".zcb-brand-title"), g = hd.querySelector(".zcb-btn-write-top"), x = hd.querySelector(".zcb-icon-btn");
        return { text: t.textContent, cut: t.scrollWidth > t.clientWidth, gap: box(g).left - box(t).right, h: box(g).height, w: box(g).width, one: box(g).height < 40 && g.scrollWidth <= g.clientWidth + 1, x: box(x).right <= box(hd).right && box(x).left >= box(g).right, bar: box(hd).height };
      }, title);
      await p.evaluate(async () => { await H.boot(); await H.installAll(); await addonRawWrite("app.room-A.official.community-reaction.board", { workTitle: "연재 중인 웹소설", posts: [] }); });
      const m = await open("가상 플롯");
      assert.equal(m.text, "가상 플롯", "an old saved title does not win"); assert.equal(m.h, 32); assert.ok(m.w < 78 && m.one && m.x && !m.cut, JSON.stringify(m)); assert.equal(m.bar, 52);
      const long = await open("아주 길어서 한 줄에 다 들어가지 않는 가상의 플롯 이름을 여기에 적어 둔다 그리고 조금 더 길게");
      assert.ok(long.cut && long.gap >= 0 && long.one && long.x, "a long name is cut, the buttons stay: " + JSON.stringify(long));
      assert.equal((await open("")).text, "연재 중인 웹소설", "no name known: the saved one stays");
      await p.close();
    }
    console.log("board title ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
