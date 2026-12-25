// The real full-build loop (collectFullHistory: plan, request, validate, save, next part) against a scripted mock server,
// with a fake clock so that long waits cost no time. Counts the requests that arrive for each way a request can end.
// Only the network and the archive reconcile step (which would read the Zeta API) are replaced. Needs Playwright + Chromium.
const fs=require('fs'),pw=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
(async()=>{const b=await pw.chromium.launch();try{
 const file=path.join(root,'zerobook-beta.user.js');let s=fs.readFileSync(file,'utf8');
 const seam='const room=verifiedRoom||(await reconcileForSummary(id)).room,turns=archiveTurns';
 assert.ok(s.includes(seam),'seam present');
 s=s.replace(seam,'const room=verifiedRoom||(await window.__testRoom(id)),turns=archiveTurns');
 const rec='function reconcileArchive(id,full=false,onProgress){';assert.ok(s.includes(rec));
 s=s.replace(rec,rec+'if(window.__testRoom)return getState().then(state=>({room:state.rooms[id],state}));');
 const startHook='  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI';
 assert.ok(s.includes(startHook));
 s=s.replace(startHook,'  window.testBook={storageBackend,requestBuildPause,modelCapacity,memoryApiProfile,collectFullHistory,getState,saveState,emptyState,normalizeRoom,set,get,STORE,getSettings};'+startHook);
 const p=await b.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message.slice(0,200)));p.on('dialog',d=>d.accept());
 await p.addInitScript(()=>{const real=Date.now.bind(Date);window.__off=0;Date.now=()=>real()+window.__off;});
 await p.route('**/*',route=>route.request().isNavigationRequest()?route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>'}):route.abort());
 await p.goto('https://zeta-ai.io/ko/rooms/demo');
 await p.evaluate(()=>{
  let m=new Map();window.__sent=[];window.__script=[];
  Object.assign(window,{GM_getValue:(k,v)=>m.get(k)??v,GM_setValue:(k,v)=>{if(window.__failWrites)throw new DOMException('disk full','QuotaExceededError');m.set(k,v)},GM_deleteValue:k=>m.delete(k),GM_listValues:()=>[...m.keys()],
   GM_xmlhttpRequest:r=>{
    if(!/api\.openai\.com\/v1\/chat\/completions/.test(r.url)){queueMicrotask(()=>r.onerror?.({status:0}));return {abort(){}};}
    // The separate lorebook tidy-up call (added after this test was written; its own 4,000 limit) is not a build part: counted apart.
    if(JSON.parse(r.data).max_completion_tokens===4000){window.__lore=(window.__lore||0)+1;queueMicrotask(()=>r.onload({status:200,responseText:JSON.stringify({choices:[{finish_reason:'stop',message:{content:'{"cards":[]}'}}],usage:{}}),responseHeaders:''}));return {abort(){}};}
    const i=window.__sent.length,step=window.__script[Math.min(i,window.__script.length-1)];window.__sent.push(step.kind);try{(window.__tokens=window.__tokens||[]).push(JSON.parse(r.data).max_completion_tokens);}catch(_){}(window.__heads=window.__heads||[]).push(String(r.data).slice(0,0)+(()=>{try{const j=JSON.parse(r.data);const m=j.messages?.at(-1)?.content||'';return m.length+' '+(/Recover missing structured memory/.test(m)?'RECOVER':/Summarize ONLY/.test(m)?'APPEND':'FULL')+' '+m.slice(0,60).replace(/\n/g,' ');}catch(_){return ''}})());
    if(step.kind==='hang'){window.__hung=r;return {abort(){queueMicrotask(()=>r.onabort?.({}))}};}
    queueMicrotask(()=>{
     window.__off+=step.takes||1000;
     if(step.kind==='ok')return r.onload({status:200,responseText:JSON.stringify({choices:[{finish_reason:'stop',message:{content:step.content()}}],usage:{}}),responseHeaders:''});
     if(step.kind==='network')return r.onerror({status:0,error:'net::ERR_CONNECTION_RESET'});
     if(step.kind==='timeout')return r.ontimeout({status:0});
     if(step.kind==='status')return r.onload({status:step.status,responseText:JSON.stringify({error:{message:'busy'}}),responseHeaders:''});
    });
    return {abort(){}};
   },
   __testRoom:async id=>(await window.testBook.getState()).rooms[id]});
 });
 await p.addScriptTag({content:s});
 // Says yes to ZeroBook's own questions, as the browser dialog handler above did.
 await p.evaluate(()=>{new MutationObserver(()=>document.querySelector('#zlm-confirm-foot .ok')?.click()).observe(document.body,{childList:true});});
 const good=`(()=>{let n=0;return ()=>{n++;return JSON.stringify({summary:'그는 오래전 약속을 떠올리며 길을 나섰다. '.repeat(40)+' 구간'+n,segment:'구간 '+n+'에서 그는 약속을 떠올리며 길을 나섰다. '.repeat(6)+' 고유'+n,cards:[{type:'event',title:'구간 '+n+' 약속',body:'그는 구간 '+n+'에서 약속을 떠올렸다.',date:'',keywords:'약속',source:[1]}],updates:[{id:'',type:'event',title:'구간 '+n+' 사건',body:'구간 '+n+'의 사건이 일어났다.',keywords:'사건',date:'',source:[1],people:[],knows:[],uncertain:[],life:'active',importance:3}]});};})()`;
 // seed (each run starts from a fresh room): 400 turns of ~1,200 characters, an OpenAI connection with a fake key
 await p.evaluate(()=>{window.__seed=async()=>{
  const T=window.testBook,rows=[];
  for(let i=0;i<400;i++){rows.push({id:'u'+i,role:'user',text:'질문 '+i+' '+'가'.repeat(180),hash:'hu'+i},{id:'a'+i,role:'assistant',text:'답변 '+i+' '+'나'.repeat(1000),hash:'ha'+i});}
  const st=T.emptyState('test');st.revision=(await T.getState()).revision||0;st.rooms.demo=T.normalizeRoom({archiveLedger:{verifiedAt:Date.now(),fullAt:Date.now(),rows}},'demo');
  await T.saveState(st,'시험');
  const cfg=await T.getSettings();await T.set(T.STORE.settings,{...cfg,apiProvider:'openai',apiModels:{...cfg.apiModels,openai:'gpt-5'}});
  await T.set(T.STORE.secrets,{openaiKey:'fake-test-key'});
 };});
 const run=async(label,script)=>{
  const out=await p.evaluate(async([script,goodSrc])=>{
   const ok=eval(goodSrc);window.__script=script.map(s=>({...s,content:ok}));window.__sent=[];window.__lore=0;
   const T=window.testBook;await window.__seed();
   let error='';try{await T.collectFullHistory('demo');}catch(e){error=String(e.message).slice(0,160);}
   const after=(await T.getState()).rooms.demo;
   return {sent:window.__sent.length,lore:window.__lore,kinds:[...new Set(window.__sent)].join('/'),error,next:after.initialBuild?.next,parts:after.initialBuild?.parts?.length};
  },[script,good]);
  console.log(label.padEnd(34),JSON.stringify(out));assert.ok(out.lore<=1,'at most one lorebook call');if(out.error)assert.equal(out.lore,0,'no lorebook call after a failed build');return out;
 };
 const secs=[20,60,145,300,599,600,900,1800];
 const r0=await run('정상(모든 구간 성공)',[{kind:'ok'}]);if(process.env.HEADS)console.log((await p.evaluate(()=>window.__heads)).slice(0,4));
 assert.ok(r0.sent>=2,'several parts were really sent ('+r0.sent+')');
 // the output limit in the request body is the one the plan and the settings estimate use
 if(true){const T=await p.evaluate(async()=>{const cap=window.testBook.modelCapacity('openai/gpt-5').outputTokens;return {cap,sent:[...new Set(window.__tokens)]};});
  console.log('request max_completion_tokens',JSON.stringify(T));assert.equal(T.sent.length,1);assert.equal(T.sent[0],T.cap,'body output limit equals modelCapacity');}
 const total=r0.sent;
 for(const sec of secs){
  const ms=sec*1000;
  // first part answers, second part ends without an answer: the loop must stop after exactly one try of that part
  const net=await run(sec+'초 뒤 연결 끊김',[{kind:'ok'},{kind:'network',takes:ms}]);
  assert.equal(net.sent,2,'no resend after a drop at '+sec+'s (sent '+net.sent+')');
  const to=await run(sec+'초 뒤 시간 초과',[{kind:'ok'},{kind:'timeout',takes:ms}]);
  assert.equal(to.sent,2,'no split-and-resend after a timeout at '+sec+'s (sent '+to.sent+')');
  assert.equal(to.next,1,'the finished part is kept, the failed one is not skipped');
 }
 const quick=await run('3초 뒤 연결 끊김(처음 한 번)',[{kind:'ok'},{kind:'network',takes:3000},{kind:'ok'}]);
 assert.ok(quick.sent>=3,'a connection that failed within seconds is retried once');
 const busy=await run('503이 계속됨',[{kind:'ok'},{kind:'status',status:503}]);
 assert.equal(busy.sent,4,'503: first part + 3 tries of the second');

 // --- compound situations on the same real loop ---------------------------------------------------------------------
 // 1) cancel while a slow answer is pending: nothing is resent, the finished part stays, and the next run continues there
 const cancel=await p.evaluate(async([goodSrc])=>{
  const ok=eval(goodSrc);window.__script=[{kind:'ok',content:ok},{kind:'hang'}];window.__sent=[];await window.__seed();
  const T=window.testBook;let error='';
  const job=T.collectFullHistory('demo').catch(e=>{error=String(e.message).slice(0,120)});
  for(let i=0;i<200&&window.__sent.length<2;i++)await new Promise(r=>setTimeout(r,10));
  const paused=T.requestBuildPause('initial','demo');
  await job;
  const mid=(await T.getState()).rooms.demo.initialBuild;
  const first={sent:window.__sent.length,paused,next:mid?.next,parts:mid?.parts?.length};
  // 2) "reload" (state lives in storage): run again with healthy answers; only the remaining parts are sent
  window.__script=[{kind:'ok',content:ok}];window.__sent=[];
  let err2='';try{await T.collectFullHistory('demo');}catch(e){err2=String(e.message).slice(0,120);}
  return {first,error,resumeSent:window.__sent.length,err2};
 },[good]);
 console.log('취소/이어하기',JSON.stringify(cancel));
 assert.equal(cancel.first.sent,2,'the cancelled part was sent once and not resent');assert.ok(cancel.first.paused);assert.equal(cancel.first.next,1,'the finished part is kept');
 assert.equal(cancel.resumeSent,cancel.first.parts-1,'resume sends only the parts that are left ('+cancel.resumeSent+' of '+cancel.first.parts+')');
 // 3) storage refuses a write (full): the error shows, the stored memory is the one before
 const full=await p.evaluate(async()=>{
  const T=window.testBook;await window.__seed();window.__backend=await T.storageBackend();const before=JSON.stringify((await T.getState()).rooms.demo.archiveLedger.rows.length);
  window.__failWrites=true;
  let err='';try{const st=await T.getState();st.rooms.demo.cards=[{id:'x',type:'event',title:'t',body:'b',source:'memory-ai',collection:'memory'}];await T.saveState(st,'시험');}catch(e){err=String(e.message).slice(0,60);}
  window.__failWrites=false;const after=await T.getState();
  return {backend:window.__backend,err,rows:JSON.stringify(after.rooms.demo.archiveLedger.rows.length)===before,cards:after.rooms.demo.cards.length};
 });
 console.log('저장 공간 부족',JSON.stringify(full));
 assert.ok(full.err,'a refused write is reported');assert.ok(full.rows,'the earlier conversation record is intact');assert.equal(full.cards,0,'the failed write left no half-saved memory');
 assert.deepEqual(errors,[],'no script errors');
 console.log('build loop timeouts ok');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
