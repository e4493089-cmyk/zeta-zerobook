// Memory merge with the REAL normalisation and storage (no stand-in for normalizeCards): add / change / resolve / protected
// records / refused ids, then the per-person knowledge fields, evidence, importance and pin state survive normalise -> store ->
// read back -> backup file -> restore unchanged. Replaces the identity-stub checks of the older unit tests with a real flow.
// Needs Playwright + Chromium. Fictional data only.
const fs=require('fs'),pw=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
(async()=>{const b=await pw.chromium.launch();try{
 const s=fs.readFileSync(path.join(root,'zerobook-beta.user.js'),'utf8');
 const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message.slice(0,120)));
 await p.route('**/*',route=>route.request().isNavigationRequest()?route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>'}):route.abort());
 await p.goto('https://zeta-ai.io/ko/rooms/demo');
 await p.evaluate(()=>{let m=new Map();Object.assign(window,{GM_getValue:(k,v)=>m.get(k)??v,GM_setValue:(k,v)=>m.set(k,v),GM_deleteValue:k=>m.delete(k),GM_listValues:()=>[...m.keys()],GM_xmlhttpRequest:r=>{queueMicrotask(()=>r.onerror?.({status:0}));return {abort(){}}}})});
 const hook='  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI';assert.ok(s.includes(hook));
 await p.addScriptTag({content:s.replace(hook,'  window.testBook={normalizeCards,applyNoteUpdates,notePromptContext,normalizeRoom,emptyState,getState,saveState,localBackupPayload,mergeRoomBackup};'+hook)});
 const r=await p.evaluate(async()=>{
  const T=window.testBook,out={},id='room1';
  const card=(cid,title,extra={})=>({id:cid,type:'event',collection:'memory',source:'memory-ai',title,body:title+' 내용',date:'',keywords:title,people:[],knows:[],uncertain:[],notKnows:[],sourceRefs:['t1'],life:'active',importance:3,updatedAt:10,createdAt:10,...extra});
  const upd=o=>({id:'',type:'event',title:'',body:'',keywords:'',date:'',sourceRefs:['t9'],...o});
  const rich=card('k1','비밀 약속',{people:['하린','도윤'],knows:['하린'],notKnows:['도윤'],uncertain:['세아'],suspects:['세아'],mistaken:[],hiding:['하린'],knowledgeDetail:'하린이 도윤에게 숨김(2일차 밤 편지)',importance:5,life:'pending',sourceRefs:['t3','t7'],pinned:true,locked:true});
  const store=T.normalizeCards([card('a','지도 발견',{people:['하린']}),card('b','약속',{life:'pending',people:['도윤']}),card('c','사용자 수정',{source:'user'}),rich,card('e','하린',{type:'character',people:['하린']}),card('f','현재 상태',{type:'state'})]);
  const frozen=JSON.stringify(store);
  // add / change / resolve with the real merge
  let o=T.applyNoteUpdates(store,[upd({title:'새 만남',body:'새 인물이 나타났다',people:['세아']})],['a','b'],5,[]);
  out.addCount=o.length;out.untouched=['a','b','c','k1'].every(i=>JSON.stringify(o.find(x=>x.id===i))===JSON.stringify(store.find(x=>x.id===i)));
  o=T.applyNoteUpdates(store,[upd({id:'a',title:'지도 발견',body:'지도는 가짜였다',sourceRefs:['t1','t9']})],['a'],5,[]);out.changed=o.find(x=>x.id==='a').body;out.changedRefs=o.find(x=>x.id==='a').sourceRefs;
  o=T.applyNoteUpdates(store,[upd({id:'b',title:'약속',body:'약속을 지켰다',life:'resolved'})],['b'],5,[]);out.resolved=[o.find(x=>x.id==='b').life,o.length];
  // protected: user-written and pinned/locked records are not overwritten
  o=T.applyNoteUpdates(store,[upd({id:'c',title:'사용자 수정',body:'AI가 덮어씀'}),upd({id:'k1',title:'비밀 약속',body:'AI가 덮어씀'})],['c','k1'],5,[]);
  out.protectedBodies=[o.find(x=>x.id==='c').body,o.find(x=>x.id==='k1').body];
  // refused: unknown id, id not offered, type change
  const refuse=f=>{try{f();return 'accepted'}catch(e){return 'refused'}};
  out.refused=[refuse(()=>T.applyNoteUpdates(store,[upd({id:'zzz',body:'x'})],['a'],5,[])),refuse(()=>T.applyNoteUpdates(store,[upd({id:'b',body:'x'})],['a'],5,[])),refuse(()=>T.applyNoteUpdates(store,[upd({id:'a',type:'relation',body:'x'})],['a'],5,[]))];
  out.inputUntouched=JSON.stringify(store)===frozen;
  // delete rules: state / pinned records cannot be deleted; a plain record needs new evidence
  out.deleteBlocked=[refuse(()=>T.applyNoteUpdates(store,[upd({op:'delete',id:'f',title:'현재 상태',type:'state',body:'x'})],['f'],5,[])),T.applyNoteUpdates(store,[upd({op:'delete',id:'k1',title:'비밀 약속',body:'x'})],['k1'],5,[]).find(x=>x.id==='k1').deleted===true?'deleted':'kept'];
  // per-person knowledge, evidence, importance, pin: normalise -> store -> read -> backup -> restore
  const fields=['people','knows','notKnows','uncertain','suspects','mistaken','hiding','knowledgeDetail','importance','life','sourceRefs','pinned','locked','source'];
  const pick=c=>Object.fromEntries(fields.map(f=>[f,c?.[f]]));
  out.original=pick(store.find(x=>x.id==='k1'));
  let state=T.emptyState('test');state.rooms[id]=T.normalizeRoom({cards:store},id);
  await T.saveState(state,'시험');const read=await T.getState();
  out.stored=pick(read.rooms[id].cards.find(x=>x.id==='k1'));
  const file=JSON.parse(JSON.stringify(T.localBackupPayload(read,{apiProvider:'none',apiModels:{},summaryInterval:20})));
  out.inFile=pick(file.state.rooms[id].cards.find(x=>x.id==='k1'));
  const restored=T.mergeRoomBackup(T.emptyState('test'),{rooms:{[id]:T.normalizeRoom(file.state.rooms[id],id)}},id);
  out.restored=pick(restored.rooms[id].cards.find(x=>x.id==='k1'));
  // a second normalise pass changes nothing (idempotent)
  out.idempotent=JSON.stringify(T.normalizeCards(JSON.parse(JSON.stringify(read.rooms[id].cards))))===JSON.stringify(read.rooms[id].cards);
  return out;
 });
 assert.equal(r.addCount,7);assert.ok(r.untouched,'untouched records are identical after a merge');
 assert.equal(r.changed,'지도는 가짜였다');assert.ok(r.changedRefs.includes('t1')&&r.changedRefs.includes('t9'),'earlier and new evidence both kept');
 assert.deepEqual(r.resolved,['resolved',6]);
 assert.equal(r.protectedBodies[0],'사용자 수정 내용');assert.equal(r.protectedBodies[1],'비밀 약속 내용');
 assert.deepEqual(r.refused,['refused','refused','refused']);assert.ok(r.inputUntouched,'a merge never modifies the stored array');
 assert.deepEqual(r.deleteBlocked,['refused','kept'],'state records are refused; pinned records are silently left as they are');
 for(const k of ['stored','inFile','restored'])assert.deepEqual(r[k],r.original,k+' keeps every knowledge, evidence, importance and pin field');
 assert.ok(r.idempotent,'normalising twice changes nothing');
 assert.deepEqual(errs,[]);
 console.log('memory real flow ok');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
