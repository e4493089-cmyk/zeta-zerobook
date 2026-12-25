const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const s=fs.readFileSync(__dirname+'/../zerobook.user.js','utf8').replace(/\r\n/g,'\n');
const start=s.indexOf('  async function handleClick(event)');
assert(start>=0);
const code=s.slice(start,s.indexOf('\n  }',start)+4);
async function check(action,change){
 let id='A',writes=[],errors=[],gate,unblock;
 const wait=new Promise(r=>gate=r),release=new Promise(r=>unblock=r);
 const pause=async phase=>{if(change===phase||change==="return"&&phase==="read"){gate();await release}};
 const rooms={A:{archiveDraft:{format:'mock'},cards:['A']},B:{archiveDraft:{format:'mock'},cards:['B']}};
 const noop=()=>{},ctx={roomGeneration:0,parentActionBusy:false,saveInFlight:null,hostRoomId:()=>id,roomIdFromUrl:()=>id,
  document:{getElementById:()=>({value:'raw-A'})},getState:async()=>{await pause('read');return {rooms}},
  archiveSerial:async f=>{await pause('queue');return f()},zlmConfirm:()=>true,zlmDelete:()=>true,
  saveState:async()=>writes.push('save'),commitArchiveDraft:async k=>writes.push(k),
  mergeExactDuplicates:()=>({removed:1,cards:[]}),captureMemoryRevision:noop,now:()=>1,
  get:async()=>{await pause('read');return null},carrierKey:x=>x,deleteRoom:async()=>writes.push(id),
  beginDiagAction:noop,finishDiagAction:(_,__,e)=>{if(e)errors.push(e.message)},memoryDiag:noop,diagReason:noop,diagDetail:noop,
  status:noop,refreshPanel:noop,updateSaveButtons:noop};
 vm.runInNewContext(code,ctx);
 const button={dataset:{action},hasAttribute:()=>false};
 const job=ctx.handleClick({target:{closest:()=>button}});
 if(change){await Promise.race([wait,job.then(()=>{throw Error('missing pause '+action)})]);id='B';ctx.roomGeneration++;if(change==='return'){id='A';ctx.roomGeneration++}unblock()}
 await job;
 assert(rooms.B.archiveDraft&&rooms.B.cards.length===1,action+' changed B');
 if(change){assert.deepEqual(writes,[],action+' wrote after navigation');assert.match(errors.join(' '),/대화방/);assert(rooms.A.archiveDraft&&rooms.A.cards.length===1)}
 else {assert.deepEqual(errors,[]);assert.equal(writes.length,1);if(action==='apply-engine')assert.equal(writes[0],'A')}
}
(async()=>{for(const action of ['discard-engine','merge-exact','apply-engine','delete-room']){
 await check(action,null);await check(action,'read');await check(action,'return');
 if(['discard-engine','apply-engine'].includes(action))await check(action,'queue');
}})().catch(e=>{console.error(e);process.exitCode=1});
