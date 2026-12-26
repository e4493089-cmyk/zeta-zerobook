// Zero Lab: the whole backup (every room, one file) and the community cancel button.
// Needs Playwright + Chromium. Fictional data only.
const path = require("node:path"), assert = require("node:assert/strict"), { execFileSync } = require("node:child_process");
const pw = require("playwright");
if (!process.env.ZL_BUILT) execFileSync(process.execPath, [path.join(__dirname, "build-zerolab-harness.cjs")], { stdio: "ignore" });
(async () => {
  const b = await pw.chromium.launch(), errors = [];
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    p.on("pageerror", e => errors.push(e.message.slice(0, 160)));
    await p.goto("file://" + path.join(__dirname, "out", "zerolab.html").replace(/\\/g, "/"));
    await p.evaluate(async () => { await H.boot(); await H.installAll(); });
    await p.evaluate(async () => { window.__w = ms => new Promise(r => setTimeout(r, ms)); const c = n => ({ id: "c" + n, anonNum: n, text: "가상 댓글", likes: 0 }); await addonRawWrite("app.room-A.official.community-reaction.board", { posts: [{ id: "p1", title: "가상 글 하나", body: "본문", comments: [c(1)] }, { id: "p2", title: "가상 글 둘", body: "본문", comments: [] }] }); });
    // whole backup: everything comes back exactly, a broken file changes nothing, and other rooms are replaced too
    const bk = await p.evaluate(async () => {
      const app = (r, id, n) => "app." + r + "." + id + "." + n, rec = "record.room-B.user.sample.r1";
      await addonRawWrite(app("room-B", "official.community-reaction", "board"), { posts: [{ id: "z", title: "다른 방 글", body: "본문", comments: [] }] }); await addonRawWrite(app("room-A", "official.couple-tarot", "tarot"), { format: "arcana-v1", archive: [] }); await addonRawWrite(rec, { output: "가상" }); await addonRawWrite("memory.room-B", { items: [{ id: "m1", text: "가상 기억", status: "approved" }] });
      const put = (r, c) => mutateAddon(null, async tx => { await tx.stageWrite("room." + r, c); tx.manifest.rooms[r] = { bytes: 10 }; });
      await put("room-A", { genre: "common", records: [], appKeys: [app("room-A", "official.community-reaction", "board"), app("room-A", "official.couple-tarot", "tarot")] }); await put("room-B", { genre: "common", favorites: ["x"], records: [{ id: "r1", presetId: "user.sample", bytes: 5 }], appKeys: [app("room-B", "official.community-reaction", "board")] });
      const grab = async () => { let blob; const oc = URL.createObjectURL; URL.createObjectURL = x => { blob = x; return oc.call(URL, x); }; [...document.querySelectorAll(".zae-mgr button")].find(x => x.textContent === "전체 백업 내보내기").click(); await __w(400); URL.createObjectURL = oc; const o = JSON.parse(await blob.text()); delete o.exportedAt; return o; };
      const load = async (text, answer) => { const oi = HTMLInputElement.prototype.click; let inp; HTMLInputElement.prototype.click = function () { if (this.type === "file") inp = this; else oi.call(this); }; [...document.querySelectorAll(".zae-mgr button")].find(x => x.textContent === "전체 백업 불러오기").click(); HTMLInputElement.prototype.click = oi; const dt = new DataTransfer(); dt.items.add(new File([text], "b.json")); inp.files = dt.files; inp.onchange(); await __w(300); const bg = document.querySelector(".zl-sub-bg"), asked = !bg.hidden; if (asked) bg.querySelector(answer ? ".zl-sbtn.danger" : ".zl-sbtn").click(); await __w(600); return asked; };
      await addonEngineInst.openModal(); document.querySelector(".zae-mgr-tabs [data-tab=data]").click(); await __w(300);
      await storeMaker(); const first = await grab(); if (/jwk|"maker"/.test(JSON.stringify(first))) throw Error("the maker key must stay out of the backup");
      await addonRawWrite(app("room-A", "official.community-reaction", "board"), { posts: [] }); await put("room-C", { genre: "common", records: [], appKeys: [app("room-C", "official.love-it", "x")] }); await addonRawWrite(app("room-C", "official.love-it", "x"), { qa: [] });
      const changed = await grab();
      const askedBad = [await load("{", true), await load('{"format":"other","rooms":{}}', true), await load(JSON.stringify({ format: "zerolab-backup-v1", rooms: { a: { cfg: {}, records: [], apps: {} } } }), true), await load(JSON.stringify({ format: "zerolab-backup-v1", rooms: { a: { cfg: {}, records: {}, apps: { x: "text" } } } }), true)];
      const no = await load(JSON.stringify(first), false), after = await grab();
      // a write that fails half way puts the old data back
      const ow = window.H; const big = clone(first); big.rooms["room-A"].cfg.records = [{ id: "big", presetId: "user.sample" }]; big.rooms["room-A"].records["user.sample.big"] = { t: "가".repeat(4e6) }; const askedBig = await load(JSON.stringify(big), true), rolled = await grab();
      const yes = await load(JSON.stringify(first), true), back = await grab();
      return { rooms: Object.keys(first.rooms), first, back, askedBad, no, yes, askedBig, same: JSON.stringify(after) === JSON.stringify(changed), after, rolled: JSON.stringify(rolled) === JSON.stringify(changed), changed, gone: await addonRawRead(app("room-C", "official.love-it", "x")), pending: (await readAddonManifest()).pendingOp };
    });
    const norm = o => { const x = JSON.parse(JSON.stringify(o)); for (const r of Object.values(x.rooms)) for (const c of r.cfg.records || []) delete c.bytes; return x; };
    assert.ok(bk.rooms.includes("room-A") && bk.rooms.includes("room-B")); assert.deepEqual(bk.first.rooms["room-B"].records, { "user.sample.r1": { output: "가상" } }); assert.equal(bk.first.rooms["room-B"].memory.items.length, 1); assert.ok(bk.first.rooms["room-A"].apps["official.community-reaction.board"].posts.length === 2);
    assert.deepEqual(bk.askedBad, [false, false, false, false], "broken files are refused before asking"); assert.ok(bk.no && bk.same, JSON.stringify([bk.no, bk.same, bk.after, bk.changed]).slice(0, 1500)); assert.ok(bk.no && bk.same, "saying no changes nothing"); assert.ok(bk.askedBig && bk.rolled, "a failed restore puts everything back"); assert.ok(bk.yes); assert.deepEqual(norm(bk.back), norm(bk.first), "restored exactly"); assert.equal(bk.gone, null, "data that is not in the backup is gone"); assert.ok(!bk.pending);

    // community: the top button cancels, nothing is added, and it can run again
    const gen = await p.evaluate(async () => {
      document.querySelector(".zae-mgr-acts button:last-child").click(); await H.open("official.community-reaction"); await __w(300);
      const r = document.querySelector(".zcb-app"), top = () => [...r.querySelectorAll(".zcb-header-right button")].map(x => x.textContent || x.getAttribute("aria-label")), n = () => r.querySelectorAll(".zcb-post-row").length, btn = t => [...r.querySelectorAll(".zcb-header-right button")].find(x => x.textContent === t);
      H.nextPreset = "official.community-reaction"; H.setDelay(600);
      const before = [top(), n()]; btn("생성하기").click(); await __w(80); const during = top(); btn("취소").click(); await __w(900); const after = [top(), n()], toast = r.querySelector(".zcb-toast").textContent;
      H.setDelay(20); btn("생성하기").click(); await __w(500); return { before, during, after, toast, again: [top(), n()] };
    });
    assert.deepEqual(gen.before[0], ["생성하기", "닫기"]); assert.deepEqual(gen.during, ["취소", "닫기"]); assert.deepEqual(gen.after, gen.before); assert.match(gen.toast, /취소/); assert.ok(gen.again[1] > gen.before[1], "can run again"); assert.deepEqual(gen.again[0], gen.before[0]);
    assert.deepEqual(errors, []);
  } finally { await b.close(); }
  console.log("zero lab backup and cancel ok");
})().catch(e => { console.error(e); process.exit(1); });
