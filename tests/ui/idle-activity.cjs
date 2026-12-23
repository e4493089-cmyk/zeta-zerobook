// What the script does while nobody touches anything: timers fired, DOM observer callbacks, animation frames, storage reads
// and writes, network requests - with the panel closed and with it open. Needs Playwright + Chromium.
const fs=require('fs'), pw=require('playwright'), path=require('node:path'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
(async()=>{const b=await pw.chromium.launch();try{
for(const branch of [fs.existsSync(path.join(root,'zerobook-beta.user.js'))?'beta':'main']){
 const file=path.join(root,'zerobook'+(branch==='beta'?'-beta':'')+'.user.js'),s=fs.readFileSync(file,'utf8');
 const p=await b.newPage();
 await p.addInitScript(()=>{const c=window.__idle={timeouts:0,intervals:0,frames:0,mo:0,gmGet:0,gmSet:0,gmReq:0,fetch:0,xhr:0,listeners:0};
  const st=window.setTimeout;window.setTimeout=(f,t,...a)=>{c.timeouts++;return st(f,t,...a)};const si=window.setInterval;window.setInterval=(f,t,...a)=>si(function(){c.intervals++;return typeof f==='function'?f.apply(this,arguments):0},t,...a);
  const raf=window.requestAnimationFrame;window.requestAnimationFrame=f=>raf(t=>{c.frames++;f(t)});
  const MO=window.MutationObserver;window.MutationObserver=class extends MO{constructor(cb){super((...a)=>{c.mo++;return cb(...a)})}};
  const f0=window.fetch;window.fetch=(...a)=>{c.fetch++;return f0.apply(window,a)};const o0=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(...a){c.xhr++;return o0.apply(this,a)};
 });p.on('pageerror',e=>console.log('error',e.message.slice(0,90)));
 await p.route('**/*',route=>route.request().isNavigationRequest()?route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>'}):route.abort());
 await p.goto('https://zeta-ai.io/ko/rooms/demo');
 await p.evaluate(()=>{let m=new Map();Object.assign(window,{GM_getValue:(k,v)=>m.get(k)??v,GM_setValue:(k,v)=>m.set(k,v),GM_deleteValue:k=>m.delete(k),GM_listValues:()=>[...m.keys()],GM_xmlhttpRequest:r=>{queueMicrotask(()=>r.onerror?.({status:0}));return {abort(){}}}})});
 await p.addScriptTag({content:s.replace('  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI','  window.testBook={openPanel,selectArchiveTab,normalizeRoom,localBackupPayload,mergeRoomBackup,backupRestorePlan,mergeStates};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI')});
 await p.evaluate(async()=>{await window.testBook.openPanel();document.querySelectorAll('[role=dialog]').forEach(x=>{if(!x.closest('#zlm-overlay'))x.remove()})});
 console.log(branch,await p.evaluate(()=>[...document.querySelectorAll('[data-archive-tab]')].map(x=>x.dataset.archiveTab).join(',')));

 await p.evaluate(()=>{const d=document.getElementById('zlm-release-notes');if(d){d.close?.();d.remove()}});
 // storage / request counters wrap the userscript manager API after the stubs exist
 await p.evaluate(()=>{const c=window.__idle,g=window.GM_getValue,s=window.GM_setValue,r=window.GM_xmlhttpRequest;window.GM_getValue=(...a)=>{c.gmGet++;return g(...a)};window.GM_setValue=(...a)=>{c.gmSet++;return s(...a)};window.GM_xmlhttpRequest=(...a)=>{c.gmReq++;return r(...a)}});
 const snap=()=>p.evaluate(()=>({...window.__idle}));
 const measure=async(label,ms)=>{const a=await snap();await p.waitForTimeout(ms);const z=await snap();const d={};for(const k of Object.keys(a))d[k]=z[k]-a[k];const sec=ms/1000;console.log(label.padEnd(18),JSON.stringify(Object.fromEntries(Object.entries(d).map(([k,v])=>[k,Math.round(v/sec*10)/10]))),'per second');return d};
 await p.waitForTimeout(3000);
 const closed=await measure('panel closed',12000);
 await p.evaluate(async()=>{await window.testBook.openPanel();window.testBook.selectArchiveTab('overview')});await p.waitForTimeout(2000);
 const open=await measure('panel open',12000);
 assert.equal(closed.gmReq+closed.fetch+closed.xhr,0,'no network request while idle with the panel closed');
 assert.equal(open.gmReq+open.fetch+open.xhr,0,'no network request while idle with the panel open');
 assert.equal(closed.gmSet,0,'no storage write while idle (closed)');
 assert.equal(open.gmSet,0,'no storage write while idle (open)');
 assert.ok(closed.timeouts/12<=5,'few timers while idle (closed): '+closed.timeouts/12+'/s');
 assert.ok(open.timeouts/12<=10,'few timers while idle (open): '+open.timeouts/12+'/s');
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
