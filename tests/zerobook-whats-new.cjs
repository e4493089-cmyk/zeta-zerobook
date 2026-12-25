const assert=require("node:assert/strict"),fs=require("fs"),vm=require("vm");
const src=fs.readFileSync(__dirname+"/../zerobook.user.js","utf8");
const code=src.slice(src.indexOf("  // Keep release notes separate"),src.indexOf("  async function zbUpdateCheck()"));
const data=new Map();
let mounted=0,shown=0,lock=Promise.resolve();
const doc={body:{appendChild(){mounted++}},createElement(){return {style:{},setAttribute(){},appendChild(){},addEventListener(){},showModal(){shown++}}}};
function boot(v){
 const ctx={EDITION:{},document:doc,console,editionConflict:false,inChatFrame:false,hostRoomId:()=>"room",STORE:{settings:"settings"},ZEROBOOK_VERSION:v,ensurePanelStyle(){},
 get:async(k,d)=>data.get(k)??d,set:async(k,v)=>data.set(k,v),navigator:{locks:{request(){}}},requestBookLock:(l,k,o,f)=>lock=lock.then(f)};
 vm.runInNewContext(code+"\nthis.check=showInstalledRelease;",ctx);
 return ctx.check;
}
(async()=>{
 await boot("1.9.28")();assert.equal(shown,0);
 data.clear();data.set("settings",{});
 const first=boot("1.9.30");
 await Promise.all([first(),boot("1.9.30")()]);await first();await boot("1.9.30")();
 assert.equal(shown,1);await boot("1.9.29")();assert.equal(shown,1);
 await boot("1.9.31")();assert.equal(shown,2);assert.equal(shown,mounted);
 console.log("PASS release popup: first install, upgrade, rooms, reload, concurrent tabs, rollback");
})().catch(e=>{console.error(e);process.exitCode=1});
