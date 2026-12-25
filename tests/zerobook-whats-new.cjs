const assert=require("node:assert/strict"),fs=require("fs"),vm=require("vm");
const src=fs.readFileSync(__dirname+"/../zerobook.user.js","utf8");
const code=src.slice(src.indexOf("  let releaseNoticeBusy=false"),src.indexOf("  async function zbUpdateCheck()"));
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
 // 1.11.22: a first install has no old settings, so nothing is written that looks like an earlier version.
 const m=src.slice(src.indexOf("  async function migrateLegacy()"),src.indexOf("  function apiTransportError("));
 const migrate=async old=>{data.clear();shown=0;if(old)data.set("oldSettings",old);const c={DEFAULT_SETTINGS:{enabled:true,ongoingModel:"m"},STORE:{migrated:"migrated",settings:"settings",secrets:"secrets",oldSettings:"oldSettings",oldMemories:"a",oldConversations:"b"},get:async(k,d)=>data.get(k)??d,set:async(k,v)=>data.set(k,v),getState:async()=>({rooms:{}}),getSecrets:async()=>({})};
  vm.runInNewContext(m+"\nthis.go=migrateLegacy;",c);await c.go();await boot("1.9.40")();return [data.has("settings"),data.get("migrated"),shown];};
 assert.deepEqual(await migrate(),[false,true,0]);assert.deepEqual(await migrate({model:"old",enabled:false}),[true,true,1]);assert.equal(data.get("settings").ongoingModel,"old");
 console.log("PASS release popup: first install, upgrade, rooms, reload, concurrent tabs, rollback");
})().catch(e=>{console.error(e);process.exitCode=1});
