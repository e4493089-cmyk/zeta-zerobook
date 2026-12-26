const assert=require('node:assert/strict'),vm=require('node:vm');
const src=require('node:fs').readFileSync(__dirname+'/../zerobook.user.js','utf8').replace(/\r\n/g,'\n');
let rev=2,mark=7,writes=0;
const ctx={inChatFrame:false,storageBackend:async()=>'gm',storageMark:(b,r)=>{if(b)mark=r;return {b:'gm',r:mark}},
 serializedMutation:(_,fn)=>fn(),get:async()=>({revision:rev}),set:async(_,v)=>{writes++;rev=v.revision},
 STORE:{state:'state'},STORAGE_LOSS:{gm:'rollback'},now:Date.now,setTimeout:fn=>fn(),
 diagnosticKey:x=>x,writeValue:async()=>{throw Error('Invalid call to browser.storage.local.set(). Out of memory.')},
 readValue:async()=>({revision:3}),runtimeDiag:()=>{},diagnosticPerf:()=>0,diagReason:e=>e.zlmReason};
vm.createContext(ctx);
vm.runInContext('let diagPauseUntil=0;',ctx);
for(const name of ['storageLoss','writeArchiveState','diagnosticGM','verifyGMWrite']){
 const i=src.indexOf('  async function '+name+'(');assert(i>=0);
 vm.runInContext(src.slice(i,src.indexOf('\n  }',i)+4),ctx);
}
(async()=>{
 await assert.rejects(ctx.writeArchiveState({revision:3},2),/rollback/);
 assert.equal(writes,0);assert.equal(mark,7);
 await ctx.writeArchiveState({revision:3},2,true);
 assert.equal(rev,8);assert.equal(mark,8);
 await assert.rejects(ctx.writeArchiveState({revision:3},2,true));assert.equal(writes,1);
 await ctx.verifyGMWrite('state','state',{revision:3,toJSON(){throw Error('extra serialization')}});
 await assert.rejects(ctx.diagnosticGM('write','state',{}),e=>e.zlmReason==='storage-memory');
 assert(vm.runInContext('diagPauseUntil>Date.now()',ctx));
})().catch(e=>{console.error(e);process.exitCode=1});
