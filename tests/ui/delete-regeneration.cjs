// A memory the AI deleted must stay deleted: it is created, deleted by a change-only update, normalised, stored, read back,
// backed up (local file and cloud payload), restored and asked for again with the same evidence. Real functions of the script,
// no stand-ins for normalisation or storage. Needs Playwright + Chromium. Fictional data only.
const fs=require('fs'), pw=require('playwright'), path=require('node:path'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
(async()=>{const b=await pw.chromium.launch();try{
for(const branch of [fs.existsSync(path.join(root,'zerobook-beta.user.js'))?'beta':'main']){
 const file=path.join(root,'zerobook'+(branch==='beta'?'-beta':'')+'.user.js'),s=fs.readFileSync(file,'utf8');
 const p=await b.newPage();p.on('pageerror',e=>console.log('error',e.message.slice(0,90)));
 await p.route('**/*',route=>route.request().isNavigationRequest()?route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>'}):route.abort());
 await p.goto('https://zeta-ai.io/ko/rooms/demo');
 await p.evaluate(()=>{let m=new Map();Object.assign(window,{GM_getValue:(k,v)=>m.get(k)??v,GM_setValue:(k,v)=>m.set(k,v),GM_deleteValue:k=>m.delete(k),GM_listValues:()=>[...m.keys()],GM_xmlhttpRequest:r=>{queueMicrotask(()=>r.onerror?.({status:0}));return {abort(){}}}})});
 await p.addScriptTag({content:s.replace('  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI','  window.testBook={openPanel,selectArchiveTab,normalizeRoom,localBackupPayload,mergeRoomBackup,backupRestorePlan,mergeStates,emptyState,cloudRoomPayload,restoredSettings,DEFAULT_SETTINGS,normalizeCards,applyNoteUpdates,notePromptContext,getState,saveState};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI')});
 await p.evaluate(async()=>{await window.testBook.openPanel();document.querySelectorAll('[role=dialog]').forEach(x=>{if(!x.closest('#zlm-overlay'))x.remove()})});
 console.log(branch,await p.evaluate(()=>[...document.querySelectorAll('[data-archive-tab]')].map(x=>x.dataset.archiveTab).join(',')));
 const result=await p.evaluate(async()=>{
  const T=window.testBook,out={},id='room1';
  const base={id:'c1',type:'event',collection:'memory',source:'memory-ai',title:'지도 발견',body:'하린이 지도를 찾았다',date:'',keywords:'지도',people:['하린'],knows:[],uncertain:[],notKnows:[],sourceRefs:['t1'],updatedAt:10,createdAt:10};
  const upd=(o)=>({id:'',type:'event',title:'지도 발견',body:'x',keywords:'지도',date:'',sourceRefs:['t9'],...o});
  // 1-2 create, delete by a change-only update (real merge)
  let cards=T.normalizeCards([base]);
  cards=T.applyNoteUpdates(cards,[upd({op:'delete',id:'c1',body:'그 일은 없었다고 확인됨'})],['c1'],20,[]);
  out.afterDelete=cards.find(c=>c.id==='c1');
  // 3 normalise again (what every load/save does)
  cards=T.normalizeCards(JSON.parse(JSON.stringify(cards)));
  out.afterNormalize=cards.find(c=>c.id==='c1');
  // 4-5 store and read back
  let state=T.emptyState('test');state.rooms[id]=T.normalizeRoom({cards},id);
  await T.saveState(state,'시험');const read=await T.getState();
  out.afterStore=read.rooms[id].cards.find(c=>c.id==='c1');
  // 6-7 same evidence asked again: must not come back; new evidence may
  const again=T.applyNoteUpdates(read.rooms[id].cards,[upd({body:'다시',sourceRefs:['t9']})],[],30,[]);
  out.sameEvidence=again.filter(c=>c.title==='지도 발견'&&!c.deleted).length;
  out.newEvidence=T.applyNoteUpdates(read.rooms[id].cards,[upd({body:'진짜 지도',sourceRefs:['t20']})],[],30,[]).filter(c=>c.title==='지도 발견'&&!c.deleted).length;
  // 8 backup file, cloud payload, restore into a fresh state, and again
  const settings={apiProvider:'none',apiModels:{},summaryInterval:20};
  const file=JSON.parse(JSON.stringify(T.localBackupPayload(read,settings)));
  out.inFile=file.state.rooms[id].cards.find(c=>c.id==='c1');
  const one=JSON.parse(JSON.stringify(T.localBackupPayload(read,settings,id)));
  out.inRoomFile=(one.state||one).rooms?.[id]?.cards?.find(c=>c.id==='c1');
  const cloud=JSON.parse(JSON.stringify(T.cloudRoomPayload(read,id)));
  out.inCloud=cloud.rooms?.[id]?.cards?.find(c=>c.id==='c1')||cloud.state?.rooms?.[id]?.cards?.find(c=>c.id==='c1');
  const fresh=T.emptyState('test');
  const restored=T.mergeRoomBackup(fresh,{rooms:{[id]:T.normalizeRoom(file.state.rooms[id],id)}},id);
  out.afterRestore=restored.rooms[id].cards.find(c=>c.id==='c1');
  out.restoredSame=T.applyNoteUpdates(restored.rooms[id].cards,[upd({body:'다시',sourceRefs:['t9']})],[],40,[]).filter(c=>c.title==='지도 발견'&&!c.deleted).length;
  // an older device that still has the live record must not bring it back over the deletion
  const older=T.emptyState('test');older.rooms[id]=T.normalizeRoom({cards:T.normalizeCards([base])},id);
  const merged=T.mergeStates(older,read);
  out.mergedOlder=merged.rooms[id].cards.find(c=>c.id==='c1');
  // the deleted record is not given to summary requests
  out.inPrompt=T.notePromptContext(read.rooms[id].cards,[{user:'지도 이야기',ai:'지도'}],true).some(c=>c.id==='c1');
  // settings that came with the latest changes survive a full backup and restore
  const cfg={...T.DEFAULT_SETTINGS,initialChunk:100,summaryInterval:33,narrativeMax:9000};
  const back=JSON.parse(JSON.stringify(T.localBackupPayload(read,cfg)));
  const rs=T.restoredSettings(T.DEFAULT_SETTINGS,back.settings,null);
  out.settings=[rs.initialChunk,rs.summaryInterval,rs.narrativeMax];
  return out;
 });
 const del=c=>c&&c.deleted===true&&c.deletedBy==='ai-delta'&&JSON.stringify(c.deletedEvidence)==='["t9"]'&&typeof c.deletedReason==='string'&&c.deletedReason.length>0;
 console.log(JSON.stringify({afterDelete:del(result.afterDelete),afterNormalize:del(result.afterNormalize),afterStore:del(result.afterStore),sameEvidence:result.sameEvidence,newEvidence:result.newEvidence,inFile:del(result.inFile),inRoomFile:del(result.inRoomFile),inCloud:del(result.inCloud),afterRestore:del(result.afterRestore),restoredSame:result.restoredSame,mergedOlder:result.mergedOlder?.deleted,inPrompt:result.inPrompt}));
 for(const k of ['afterDelete','afterNormalize','afterStore','inFile','afterRestore'])assert.ok(del(result[k]),k+' keeps who deleted it and on what evidence');
 assert.equal(result.sameEvidence,0,'same evidence does not recreate it');
 assert.equal(result.restoredSame,0,'same evidence does not recreate it after a restore');
 assert.equal(result.newEvidence,1,'new evidence may add it again');
 assert.equal(result.mergedOlder?.deleted,true,'an older device does not bring the record back');
 assert.deepEqual(result.settings,[100,33,9000],'new settings survive backup and restore');
 assert.equal(result.inPrompt,false,'a deleted record is not sent to summary requests');
 console.log('delete regeneration ok');
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
