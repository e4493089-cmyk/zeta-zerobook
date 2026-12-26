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
    // 1.11.24: a title that only swaps a word or two is not shown again. When nothing else came, it is kept rather than lost.
    const p = await b.newPage(); await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
    await p.evaluate(async () => { await H.boot(); await H.installAll(); H.connected = true; });
    const old = "가상 나루 이 바보 같은 등대지기 눈치 왜 이렇게 없냐", KEY = "app.room-A.official.community-reaction.board";
    const run = async titles => p.evaluate(async ({ titles, old, KEY }) => {
      const w = ms => new Promise(r => setTimeout(r, ms)), mk = t => ({ title: t, body: "가상 본문", comments: [] });
      await H.close?.(); await addonRawWrite(KEY, { posts: [{ id: "o1", ...mk(old) }, { id: "o2", ...mk("3화 등대 장면 다시 본 후기") }] });
      ANSWERS["official.community-reaction"] = { posts: titles.map(mk) }; H.nextPreset = "official.community-reaction";
      await H.open("official.community-reaction"); await w(300); document.querySelector(".zcb-btn-write-top").click(); await w(700);
      return (await addonRawRead(KEY)).posts.map(x => x.title);
    }, { titles, old, KEY });
    const near = "가상 나루 이 바보 등대지기 눈치 왜 이렇게 없냐", fresh = "오늘 최고 장면은 우산 씌워 준 거", kept = [old, "3화 등대 장면 다시 본 후기"];
    assert.deepEqual(await run([near, fresh]), [fresh, ...kept], "the near copy is left out");
    assert.deepEqual(await run([fresh, "오늘 최고 장면은 우산 같이 씌워 준 거"]), [fresh, ...kept], "also within one batch");
    assert.deepEqual(await run(["4화 등대 장면 다시 본 후기", fresh]), ["4화 등대 장면 다시 본 후기", fresh, ...kept], "another chapter is another title");
    assert.deepEqual(await run([near]), [near, ...kept], "the only post is kept");
    // 1.11.26, seen live: only titles that are already there. It asks once more, and then says why nothing came.
    const twice = async (...answers) => p.evaluate(async ({ answers, old, KEY }) => {
      const w = ms => new Promise(r => setTimeout(r, ms)), mk = t => ({ title: t, body: "가상 본문", comments: [] });
      await H.close?.(); document.getElementById("zlm-notify")?.replaceChildren(); await addonRawWrite(KEY, { posts: [{ id: "o1", ...mk(old) }] });
      ANSWERS["official.community-reaction"] = answers.map(t => ({ posts: t.map(mk) })); H.nextPreset = "official.community-reaction"; const before = H.asked || 0;
      await H.open("official.community-reaction"); await w(300); document.querySelector(".zcb-btn-write-top").click(); await w(1100);
      return { titles: (await addonRawRead(KEY)).posts.map(x => x.title), asked: H.asked - before, said: document.getElementById("zlm-notify")?.textContent || "", ready: document.querySelector(".zcb-btn-write-top").textContent };
    }, { answers, old, KEY });
    let t = await twice([old], [fresh]); assert.deepEqual([t.titles, t.asked, t.said], [[fresh, old], 2, ""]);
    t = await twice([], [fresh]); assert.deepEqual([t.titles, t.asked], [[fresh, old], 2]);
    t = await twice([old], [old]); assert.deepEqual([t.titles, t.asked, t.ready], [[old], 2, "생성하기"]); assert.match(t.said, /이미 있는 글만 나왔어요/);
    t = await twice([], []); assert.equal(t.asked, 2); assert.match(t.said, /새 글을 쓰지 않았어요/);
    t = await twice([fresh]); assert.equal(t.asked, 1, "no extra request when a post came");
    // 1.11.49, seen live: a model sends the bare list, without {"posts":…}. Its posts were thrown away and asked for again.
    const raw = async (...answers) => p.evaluate(async ({ answers, old, KEY }) => {
      const w = ms => new Promise(r => setTimeout(r, ms));
      await H.close?.(); document.getElementById("zlm-notify")?.replaceChildren(); await addonRawWrite(KEY, { posts: [{ id: "o1", title: old, body: "가상 본문", comments: [] }] });
      ANSWERS["official.community-reaction"] = answers; H.nextPreset = "official.community-reaction"; const before = H.asked || 0;
      await H.open("official.community-reaction"); await w(300); document.querySelector(".zcb-btn-write-top").click(); await w(900);
      const posts = (await addonRawRead(KEY)).posts; return { titles: posts.map(x => x.title), comments: posts[0].comments.length, body: posts[0].body, asked: H.asked - before, said: document.getElementById("zlm-notify")?.textContent || "" };
    }, { answers, old, KEY });
    const post = { title: fresh, body: "가상 본문", comments: [{ anonNum: 1, parentIndex: -1, text: "가상 댓글" }] }, second = { title: "등대 불빛 다시 켜진 거 봤냐", body: "가상 본문", comments: [] };
    for (const [shape, titles] of [[[post, second], [fresh, second.title]], [[post], [fresh]], [[{ posts: [post] }], [fresh]], [{ post }, [fresh]], [post, [fresh]]]) {
      const got = await raw(JSON.stringify(shape)); assert.deepEqual([got.titles, got.comments, got.asked, got.said], [[...titles, old], 1, 1, ""], JSON.stringify(shape).slice(0, 40));
    }
    // Small slips are repaired in a bare list too, as they already were in an object: a real line break inside a text, a comma before the end.
    const slip = await raw(JSON.stringify([{ ...post, body: "첫 줄@둘째 줄" }]).replace("@", "\n").replace(/\]$/, ",]")); assert.deepEqual([slip.titles, slip.body, slip.asked], [[fresh, old], "첫 줄\n둘째 줄", 1]);
    // An empty list still means nothing came, and a cut answer is still refused.
    t = await raw("[]", "[]"); assert.equal(t.asked, 2); assert.match(t.said, /새 글을 쓰지 않았어요/);
    t = await raw(JSON.stringify([post]).slice(0, -30)); assert.deepEqual([t.titles, t.asked], [[old], 1]); assert.match(t.said, /형식이 맞지 않아/);
    console.log("board title ok");
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exit(1); });
