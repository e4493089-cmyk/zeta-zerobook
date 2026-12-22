// Optional offline smoke test (Playwright + Chromium). A memory block that stays visible in the chat must be counted;
// a hidden one, one inside an editor and plain text must not. Only a number is reported. Fictional data only.
const fs=require('fs'),path=require('node:path'),assert=require('node:assert/strict');
let pw;try{pw=require('playwright');}catch(_){pw=require(path.resolve(__dirname,'../../node_modules/playwright'));}
const s=fs.readFileSync(path.resolve(__dirname,'../../zerobook.user.js'),'utf8');
(async()=>{const b=await pw.chromium.launch();try{
 const p=await b.newPage();p.on('pageerror',e=>console.log('pageerror',e.message.slice(0,90)));
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>'}):r.abort());
 await p.goto('https://zeta-ai.io/ko/rooms/demo');
 await p.evaluate(()=>{let m=new Map();Object.assign(window,{GM_getValue:(k,v)=>m.get(k)??v,GM_setValue:(k,v)=>m.set(k,v),GM_deleteValue:k=>m.delete(k),GM_listValues:()=>[...m.keys()],GM_xmlhttpRequest:r=>{queueMicrotask(()=>r.onerror?.({status:0}));return {abort(){}}}})});
 const marker='  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI';
 assert(s.includes(marker));
 await p.addScriptTag({content:s.replace(marker,'  window.testBook={countExposedCarrier,diagnosticRecord};'+marker)});
 const r=await p.evaluate(()=>{
  document.body.innerHTML='<div id="a">답변 &lt;!-- ZETA_LOCAL_MEMORY_V1 [참고 전용]</div><div id="b" style="display:none">ZETA_LOCAL_MEMORY_V1 hidden</div><textarea>ZETA_LOCAL_MEMORY_V1 edit</textarea><div id="c">평범한 문장</div><div data-zlm-ooc-empty="1">ZETA_LOCAL_MEMORY_V1 masked</div>';
  const one=window.testBook.countExposedCarrier();
  document.getElementById('a').remove();
  return {one,none:window.testBook.countExposedCarrier()};
 });
 assert.deepEqual(r,{one:1,none:0});
 const rec=await p.evaluate(()=>window.testBook.diagnosticRecord({at:new Date().toISOString(),event:'carrier-exposed',count:2,maskStyle:true,text:'secret'}));
 assert.equal(rec.event,'carrier-exposed');assert.equal(rec.count,2);assert.equal(rec.maskStyle,true);assert.equal(rec.text,undefined,'no free text');
 console.log('carrier-exposed ok',JSON.stringify(r));
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
