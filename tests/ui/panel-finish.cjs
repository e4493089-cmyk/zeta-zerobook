// Finish of the ZeroBook panel as rendered: one border grey, three corner sizes, no text under 11.5px,
// no outline on buttons (the user's choice, also with the keyboard), no dark line around the selected one, and 16px fields on touch screens. Needs Playwright + Chromium.
const fs=require('fs'),pw=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),file=['zerobook-beta.user.js','zerobook.user.js'].map(x=>path.join(root,x)).find(x=>fs.existsSync(x));
(async()=>{const b=await pw.chromium.launch(),s=fs.readFileSync(file,'utf8');try{
for(const touch of [true,false]){
 const cx=await b.newContext({viewport:touch?{width:390,height:800}:{width:1280,height:800},hasTouch:touch,isMobile:touch}),p=await cx.newPage();
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body><button id="site">site</button></body></html>'}):r.abort());
 await p.goto('https://zeta-ai.io/ko/rooms/demo');
 await p.evaluate(()=>{const m=new Map();Object.assign(window,{GM_getValue:(k,v)=>m.get(k)??v,GM_setValue:(k,v)=>m.set(k,v),GM_deleteValue:k=>m.delete(k),GM_listValues:()=>[...m.keys()],GM_xmlhttpRequest:r=>{queueMicrotask(()=>r.onerror?.({status:0}));return {abort(){}}}})});
 await p.addScriptTag({content:s.replace('  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI','  window.testBook={openPanel,selectArchiveTab};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI')});
 const site=await p.evaluate(()=>getComputedStyle(document.querySelector('#site')).outlineStyle);
 await p.evaluate(async()=>{await window.testBook.openPanel();document.querySelectorAll('[role=dialog]').forEach(x=>{if(!x.closest('#zlm-overlay'))x.remove()})});
 const bad=await p.evaluate(async touch=>{
  const root=document.querySelector('#zlm-overlay'),out=new Set(),radii=['0px','6px','8px','12px','16px','999px','50%'];
  for(const tab of [...root.querySelectorAll('[data-archive-tab]')].map(x=>x.dataset.archiveTab)){
   window.testBook.selectArchiveTab(tab);root.querySelectorAll('details').forEach(d=>d.open=true);await new Promise(r=>requestAnimationFrame(r));
   for(const e of root.querySelectorAll('*')){if(!e.checkVisibility()||e.closest('svg'))continue;
    const c=getComputedStyle(e),n=tab+' '+e.tagName.toLowerCase()+(e.id?'#'+e.id:'.'+e.className);
    if(!radii.includes(c.borderTopLeftRadius)&&!String(e.className).includes('-track'))out.add(n+' radius '+c.borderTopLeftRadius);
    if([...e.childNodes].some(x=>x.nodeType===3&&x.data.trim())&&parseFloat(c.fontSize)<11.5)out.add(n+' text '+c.fontSize);
    const g=/^rgb\((\d+), (\d+), (\d+)\)$/.exec(c.borderTopColor);if(parseFloat(c.borderTopWidth)&&g&&g[1]===g[2]&&g[2]===g[3]&&+g[1]>200&&+g[1]<255)out.add(n+' neutral border '+c.borderTopColor);
    if(touch&&e.matches('input:not([type=checkbox]):not([type=radio]),select,textarea')&&parseFloat(c.fontSize)<16)out.add(n+' field '+c.fontSize);
   }
  }return [...out];},touch);
 assert.deepEqual(bad,[],(touch?'touch':'mouse')+': '+bad.slice(0,8).join(' | '));
 if(!touch){
  const ring=()=>p.evaluate(()=>{const e=document.activeElement,c=getComputedStyle(e);return {tag:e.tagName,inside:!!e.closest('#zlm-overlay'),style:c.outlineStyle,filter:c.filter}});
  await p.click('#zlm-overlay [data-archive-tab="engine"]');const mouse=await ring();
  assert.equal(mouse.inside,true,'the clicked tab must hold focus');assert.equal(mouse.style,'none','a mouse click must not draw a ring');
  await p.keyboard.press('Tab');const key=await ring();
  assert.equal(key.inside,true);assert.equal(key.style,'none','buttons carry no outline, by the user\'s choice');assert.match(key.filter,/brightness/,'keyboard focus still shades the button');
  const field=await p.evaluate(()=>{window.testBook.selectArchiveTab('usernote');const e=document.querySelector('#zlm-user-note');e.focus();return getComputedStyle(e).outlineStyle});assert.equal(field,'solid','a text field still shows where typing goes');
  const dark=await p.evaluate(()=>[...document.querySelectorAll('#zlm-overlay :is(.zlm-lore-tab[aria-selected=true],.zlm-kf-chip.active,.zlm-cs-chip[aria-pressed=true])')].map(e=>[e.textContent,getComputedStyle(e).borderTopColor]).filter(x=>x[1]!=='rgba(0, 0, 0, 0)'));assert.deepEqual(dark,[],'selected buttons have no dark line');
 }
 assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('#site')).outlineStyle),site,'the site itself must keep its own look');
 await cx.close();
}
console.log('panel finish ok');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
