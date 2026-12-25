// 1.10.97: the people page, the three narrative pages, the merged tabs and the one-row card buttons. Fictional data only.
// Needs Playwright + Chromium.
const fs=require('fs'),pw=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
(async()=>{const b=await pw.chromium.launch();try{
 const file=path.join(root,fs.existsSync(path.join(root,'zerobook-beta.user.js'))?'zerobook-beta.user.js':'zerobook.user.js'),s=fs.readFileSync(file,'utf8');
 const p=await b.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message.slice(0,120)));
 await p.route('**/*',route=>route.request().isNavigationRequest()?route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>'}):route.abort());
 await p.goto('https://zeta-ai.io/ko/rooms/demo');
 await p.evaluate(()=>{let m=new Map();Object.assign(window,{GM_getValue:(k,v)=>m.get(k)??v,GM_setValue:(k,v)=>m.set(k,v),GM_deleteValue:k=>m.delete(k),GM_listValues:()=>[...m.keys()],GM_xmlhttpRequest:r=>{queueMicrotask(()=>r.onerror?.({status:0}));return {abort(){}}}})});
 await p.addScriptTag({content:s.replace('  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI','  window.testBook={renderServerOriginals,openPanel,refreshPanel,selectArchiveTab,getState,saveState,set,injectionHistoryKey,hostRoomId,hashText,managementCards};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",startBookUI')});
 await p.evaluate(async()=>{await window.testBook.openPanel();document.querySelectorAll('[role=dialog]').forEach(x=>{if(!x.closest('#zlm-overlay'))x.remove()});const d=document.getElementById('zlm-release-notes');if(d){d.close?.();d.remove()}});
 const card=(id,type,title,extra={})=>({id,type,title,body:title+' 설명',collection:'lore',mode:'auto',keywords:title,rules:{},updatedAt:1e12,createdAt:1e12,importance:3,sourceRefs:[],people:[],source:'lore-ai',...extra});
 const lore=[card('a','place','항구 거리',{updatedAt:1e12+9}),card('b','character','가람',{updatedAt:1e12+8}),card('c','item','은빛 열쇠',{updatedAt:1e12+7}),card('d','event','등불 축제',{updatedAt:1e12+6}),card('e','lore','마법 규칙',{keywords:'',mode:'off',updatedAt:1e12+5}),card('f','keyword','옛 노래',{stale:true,updatedAt:1e12+4})];
 const rec=(id,type,title,x={})=>({id,type,title,body:title+' 설명',collection:'memory',mode:'auto',keywords:'',rules:{},updatedAt:1e12,createdAt:1e12,importance:3,sourceRefs:[],people:[],source:'memory-manual',...x});
 const cards=[rec('p1','character','가람',{people:['가람'],body:'찻집 주인'}),rec('p2','speech','가람의 말투',{people:['가람'],body:'존댓말을 쓴다'}),rec('r1','relation','가람과 나루',{people:['가람','나루'],body:'오래된 친구'}),rec('r2','relation','나루와 다온',{people:['나루','다온'],body:'이웃'}),
  rec('k1','knowledge','열쇠의 위치',{knows:['나루'],notKnows:['가람']}),rec('k2','knowledge','편지의 주인',{knows:['다온']}),rec('w1','world','등불의 섬'),rec('i1','item','은빛 열쇠'),rec('s1','state','현재 상태',{mode:'always'}),
  rec('e1','event','축제 약속',{date:'3월 2일'}),rec('e2','milestone','첫 만남',{date:'3월 1일'}),rec('e3','episode','비 오는 날',{date:'3월 3일'}),rec('e4','spine','항구의 시작',{date:'2월 1일'}),rec('t1','thread','사라진 편지',{life:'active'}),rec('t2','thread','풀린 수수께끼',{life:'resolved',date:'3월 4일'}),
 // Put away or replaced: never in the timeline (1.10.100).
 rec('x1','event','치워 둔 사건',{availability:'archived',date:'3월 5일'}),rec('x2','thread','바뀐 떡밥',{life:'active',availability:'superseded',date:'3월 6일'})];
 // People who are described only in the lorebook (1.10.99).
 const book=(id,type,title,x={})=>rec(id,type,title,{collection:'lore',source:'lore-ai',keywords:title,...x});
 cards.push(book('l1','character','라온',{body:'등대지기'}),book('l2','character','나루',{body:'편지를 배달한다'}),book('l3','relation','라온과 가람',{people:['라온','가람'],body:'사촌'}),book('l4','relation','당사자 없는 관계'),book('l5','character','마을 사람들 (가람, 나루)'));
 await p.evaluate(async cards=>{const T=window.testBook,st=await T.getState(),id=T.hostRoomId();st.rooms[id]={...(st.rooms[id]||{}),cards};await T.saveState(st,'test');await T.refreshPanel();},cards);
 const all=s=>p.evaluate(s=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent).map(e=>e.innerText.replace(/\s+/g,' ').trim()),s);
 const tab=t=>p.evaluate(t=>window.testBook.selectArchiveTab(t),t);
 p.on('dialog',d=>d.accept());
 // A long list of saved turns scrolls; its rows are never squeezed to a line (1.10.116).
 await p.evaluate(()=>{const T=window.testBook;T.selectArchiveTab('engine');document.querySelectorAll('#zlm-story-tabs button')[2].click();T.renderServerOriginals(document.getElementById('zlm-engine-log'),[...Array(50)].map((_,i)=>({ref:'r'+i,user:'가상 질문 '+i,ai:'가상 답변'})),'demo');});
 assert.ok(await p.evaluate(()=>[...document.querySelectorAll('#zlm-engine-log>.zlm-raw-turn')].every(d=>d.getBoundingClientRect().height>=38)),'raw turn rows keep their height');
 await p.click('#zlm-story-tabs [data-lore-tab=summary]');
 for(const size of [{width:375,height:800},{width:1280,height:800}]){
  await p.setViewportSize(size);
  // People: everyone at a glance, then one person on one screen.
  await tab('people');
  assert.deepEqual(await all('#zlm-people-tabs [role=tab]'),['전체','가람','나루','다온','라온']);
  assert.deepEqual(await all('[data-person-card]'),['가 가람 기억 노트 찻집 주인 존댓말을 쓴다 관계 2 인지 기록 1 비밀·의심 0','나 나루 로어북 편지를 배달한다 관계 2 인지 기록 1 비밀·의심 0','다 다온 기억 노트 프로필 기록 없음 관계 1 인지 기록 1 비밀·의심 0','라 라온 로어북 등대지기 관계 1 인지 기록 0 비밀·의심 0']);
  const cols=await p.evaluate(()=>new Set([...document.querySelectorAll('[data-person-card]')].map(e=>Math.round(e.getBoundingClientRect().x))).size);assert.equal(cols,size.width<=820?1:2,'columns');
  assert.equal(await p.isVisible('#zlm-knowledge-list'),false);
  assert.equal(await p.evaluate(()=>document.getElementById('zlm-relation-box').open),false,'the drawing stays folded');
  await p.click('[data-person-card="가람"]');
  assert.equal(await p.inputValue('#zlm-person-manager-select').catch(()=>p.evaluate(()=>document.getElementById('zlm-person-manager-select').value)),'가람','the hidden select follows');
  assert.equal(await p.getAttribute('#zlm-people-tabs [data-lore-tab="가람"]','aria-selected'),'true');
  assert.deepEqual(await all('#zlm-person-records .zlm-info-card'),['인물 카드 가람 찻집 주인','호칭·말투 가람의 말투 존댓말을 쓴다']);
  assert.deepEqual(await all('#zlm-person-relations .zlm-info-card'),['↔ 나루 오래된 친구','로어북 ↔ 라온 사촌']);
  assert.deepEqual(await p.$$eval('#zlm-knowledge-list .zlm-state-wrap',l=>l.map(s=>s.dataset.state)),['unknown']);assert.deepEqual(await all('#zlm-knowledge-list .zlm-know-meta>span'),['확인된 인지자 나루','명시적으로 모르는 인물 가람']);
  assert.deepEqual(await all('#zlm-knowledge-filters button'),['전체 1','알고 있음 0','숨김·의심·오해 0','모름·미확인 1']);
  const [left,right]=await p.$$eval('#zlm-person-sheet>.zlm-sheet-col',l=>l.map(e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right]}));if(size.width>820){assert.ok(right[0]>=left[2]+17&&Math.abs(right[1]-left[1])<1,'two columns');const w=await p.$eval('#zlm-person-sheet',e=>[e.scrollWidth,e.clientWidth]);assert.ok(w[0]<=w[1],'the columns and their gap fit');}else assert.ok(right[1]>left[1]&&right[0]===left[0],'one column');
  assert.equal(await p.isVisible('#zlm-relation-box'),false);
  const box=async s=>p.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]},s);
  const t=await box('#zlm-person-records .zlm-person-title'),e=await box('#zlm-person-records .zlm-icon-only');assert.ok(e[0]>=t[2]-1&&e[1]<t[3],'the edit icon stays beside the title');
  assert.equal(await p.evaluate(()=>{const s=document.querySelector('#zlm-overlay .zlm-shell');return s.scrollWidth<=s.clientWidth+1}),true,'no sideways scroll');
  if(process.env.ZLM_SHOT)await p.screenshot({path:process.env.ZLM_SHOT+'-person-'+size.width+'.png'});
  // A lorebook card is marked, and its edit button opens it in the lorebook.
  await p.click('#zlm-people-tabs [data-lore-tab="라온"]');assert.deepEqual(await all('#zlm-person-records .zlm-info-card'),['인물 카드 · 로어북 라온 등대지기']);
  await p.click('#zlm-person-records .zlm-icon-only');await p.waitForSelector('#zlm-card-title',{state:'visible'});assert.equal(await p.inputValue('#zlm-card-title'),'라온');assert.equal(await p.getAttribute('[data-archive-tab=library]','aria-selected'),'true');
  await tab('people');await p.click('#zlm-people-tabs [data-lore-tab="가람"]');
  // The choice survives a refresh; a secret with no record for this person can still be reached.
  await p.evaluate(()=>window.testBook.refreshPanel());assert.equal(await p.getAttribute('#zlm-people-tabs [data-lore-tab="가람"]','aria-selected'),'true');
  await p.click('#zlm-knowledge-list .zlm-card-expand');assert.deepEqual(await all('#zlm-knowledge-list .zlm-state-trigger'),['모름','기록 없음']);
  await p.evaluate(()=>window.testBook.refreshPanel());assert.equal(await p.$$eval('#zlm-knowledge-list .zlm-state-wrap',l=>l.length),2,'the opened list stays open after a refresh');
  // The name sits in the middle of its chip.
  assert.ok(await p.$$eval('#zlm-people-tabs [role=tab]',l=>l.every(b=>{const r=document.createRange();r.selectNodeContents(b.firstChild);const t=r.getBoundingClientRect(),o=b.getBoundingClientRect();return Math.abs((t.left+t.right)-(o.left+o.right))<=2;})),'chip text is centred');
  await p.focus('#zlm-people-tabs [aria-selected=true]');await p.keyboard.press('ArrowRight');assert.equal(await p.getAttribute('#zlm-people-tabs [data-lore-tab="나루"]','aria-selected'),'true');
  await p.click('#zlm-people-tabs [role=tab]:first-child');
  // The drawing: a short label on each line, a click on a name opens that person, and only relations without two people are listed.
  assert.equal(await p.isVisible('#zlm-person-sheet'),false);await p.evaluate(()=>{document.getElementById('zlm-relation-box').open=true});
  assert.deepEqual((await p.$$eval('#zlm-relation-graph .zlm-graph-node text',l=>l.map(e=>e.textContent))).sort(),['가람','나루','다온','라온']);
  const labels=await p.$$eval('#zlm-relation-graph .zlm-graph-label text',l=>l.map(e=>e.textContent));assert.ok(labels.length>=3&&labels.every(t=>[...t].length<=8)&&labels.includes('사촌'),'labels '+labels);
  const overlap=await p.$$eval('#zlm-relation-graph .zlm-graph-label rect,#zlm-relation-graph .zlm-graph-node rect',l=>{const r=l.map(e=>e.getBoundingClientRect());return r.some((a,i)=>r.some((b,j)=>j>i&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1))});assert.equal(overlap,false,'nothing overlaps');
  assert.deepEqual(await all('#zlm-relation-graph .zlm-person-row>span'),(await all('#zlm-relation-graph .zlm-person-row>span')).filter(t=>t.endsWith('당사자 확인 필요')));
  if(process.env.ZLM_SHOT)await p.screenshot({path:process.env.ZLM_SHOT+'-people-'+size.width+'.png'});
  await p.click('#zlm-relation-graph .zlm-graph-node[aria-label^="라온"]');assert.equal(await p.getAttribute('#zlm-people-tabs [data-lore-tab="라온"]','aria-selected'),'true');assert.equal(await p.isVisible('#zlm-relation-box'),false);
  await p.click('#zlm-people-tabs [role=tab]:first-child');await p.evaluate(()=>{document.getElementById('zlm-relation-box').open=false});
  // Narrative: each event and each open thread is listed once.
  await tab('engine');assert.equal(await p.isVisible('#zlm-narrative-view'),true);assert.equal(await p.isVisible('#zlm-timeline'),false);
  await p.click('#zlm-story-tabs [data-lore-tab=timeline]');
  assert.deepEqual(await all('#zlm-open-threads .zlm-record-title'),['사라진 편지']);
  assert.deepEqual(await all('#zlm-timeline .zlm-record-title'),['2월 1일 · 핵심 서사 · 항구의 시작','3월 1일 · 이정표 · 첫 만남','3월 2일 · 사건 로그 · 축제 약속','3월 3일 · 날짜별 에피소드 · 비 오는 날','3월 4일 · 미해결 떡밥 · 풀린 수수께끼']);
  await p.click('#zlm-story-tabs [data-lore-tab=history]');assert.equal(await p.isVisible('#zlm-engine-log'),true);assert.equal(await p.isVisible('#zlm-timeline'),false);
  await p.click('#zlm-story-tabs [data-lore-tab=summary]');
  // The world tab is gone; the old name opens the note tab on that category.
  assert.equal(await p.$('[data-archive-tab=world]'),null);await tab('world');
  assert.equal(await p.getAttribute('[data-archive-tab=classified]','aria-selected'),'true');
  const shown=()=>p.evaluate(()=>[...document.querySelectorAll('#zlm-card-list [data-card-view-id]')].map(e=>e.dataset.cardViewId).sort().join());
  assert.equal(await shown(),'i1,w1');
  const count=await p.evaluate(()=>Object.fromEntries([...document.querySelectorAll('#zlm-note-tabs [role=tab]')].map(b=>[b.dataset.loreTab,Number(b.lastChild.textContent)])));
  assert.deepEqual(count,{all:17,people:6,world:2,event:8,state:1});
  await p.click('#zlm-note-tabs [data-lore-tab=all]');
  // A kind of note can still be found by its name.
  await p.fill('#zlm-card-search','이정표');await p.waitForFunction(()=>document.querySelectorAll('#zlm-card-list [data-card-view-id]').length===1);assert.equal(await shown(),'e2');await p.fill('#zlm-card-search','');await p.waitForFunction(()=>document.querySelectorAll('#zlm-card-list [data-card-view-id]').length>1);
  // Cards: the buttons are in one row and nothing is folded; the editor and the old nine-part memory take no space.
  assert.equal(await p.$('#zlm-card-list .zlm-readable-card details'),null);
  assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('[data-card-view-id=p1] .zlm-card-footer button')].map(b=>b.dataset.action)),['card-source','edit-card','delete-card']);
  assert.equal(await p.isVisible('#zlm-card-editor'),false);await p.click('[data-card-view-id=w1] [data-action=edit-card]');await p.waitForSelector('#zlm-card-title',{state:'visible'});assert.equal(await p.inputValue('#zlm-card-title'),'등불의 섬');
  await p.evaluate(()=>{document.getElementById('zlm-library-advanced').open=true});assert.equal(await p.isVisible('#zlm-memory'),false);assert.equal(await p.isVisible('[data-action=merge-exact]'),true);assert.equal(await p.isVisible('[data-action=find-similar]'),true);
  await p.click('[data-action=find-similar]');assert.ok((await p.textContent('#zlm-similar-results')).includes('병합'));
 }
 // Saving what a person knows works from the new row.
 await tab('people');await p.click('#zlm-people-tabs [data-lore-tab="가람"]');
 p.on('dialog',()=>errors.push('dialog'));
 const first='#zlm-knowledge-list .zlm-state-trigger',state=()=>p.$eval('#zlm-knowledge-list .zlm-state-wrap',e=>e.dataset.state),open=()=>p.$$eval('#zlm-knowledge-list .zlm-state-menu',l=>l.filter(e=>e.offsetParent).length);
 const settled=v=>p.waitForFunction(v=>{const w=document.querySelector('#zlm-knowledge-list .zlm-state-wrap');return w?.dataset.state===v&&!w.querySelector('.zlm-state-trigger').disabled},v,{timeout:5000});
 const cardNow=()=>p.evaluate(async()=>{const T=window.testBook,id=document.querySelector('#zlm-knowledge-list .zlm-state-trigger').dataset.knowledgeCard,c=(await T.getState()).rooms[T.hostRoomId()].cards.find(x=>x.id===id);return {knows:c.knows.includes('가람'),not:c.notKnows.includes('가람'),hiding:!!c.hiding?.includes('가람'),locked:!!c.locked};});
 // The menu: the present state is ticked, Escape and a press elsewhere close it, the panel itself stays, and a refresh keeps it open.
 await p.click(first);assert.deepEqual(await all('#zlm-knowledge-list .zlm-state-opt'),['알고 있음','알지만 숨김','의심 중','잘못 알고 있음','인지 미확인','모름 ✓','기록 없음']);
 assert.equal(await p.$eval('#zlm-knowledge-list .zlm-state-menu:not([hidden])',m=>{const r=m.getBoundingClientRect(),a=m.closest('.zlm-tab-content').getBoundingClientRect();return r.top>=a.top&&r.bottom<=a.bottom+1&&[[r.left+8,r.top+8],[r.right-8,r.bottom-8]].every(([x,y])=>m.contains(document.elementFromPoint(x,y)))}),true,'the whole menu can be seen');
 if(process.env.ZLM_SHOT)await p.screenshot({path:process.env.ZLM_SHOT+'-menu.png'});
 await p.keyboard.press('Escape');assert.equal(await open(),0);assert.equal(await p.isVisible('#zlm-overlay .zlm-shell'),true,'Escape closes only the menu');assert.equal(await p.$eval(first,e=>e===document.activeElement),true);
 await p.click(first);await p.click('#zlm-overlay .zlm-page-intro:visible');assert.equal(await open(),0);
 await p.click(first);await p.evaluate(()=>window.testBook.refreshPanel());assert.equal(await open(),1,'a refresh does not close it');
 await p.click('#zlm-knowledge-list .zlm-state-opt[data-value=known]:visible');await settled('known');
 assert.deepEqual(await cardNow(),{knows:true,not:false,hiding:false,locked:true});assert.equal(await p.getAttribute('#zlm-knowledge-list .zlm-lock-icon','title'),'AI 수정 잠금됨');
 // The filters show only their own states.
 await p.click('[data-knowledge-filter=unsure]');assert.equal(await p.$$eval('#zlm-knowledge-list .zlm-know-card',l=>l.length),0);assert.equal(await p.isVisible('#zlm-knowledge-list .zlm-card-expand'),false);
 await p.click('[data-knowledge-filter=known]');assert.equal(await p.$$eval('#zlm-knowledge-list .zlm-know-card',l=>l.length),1);await p.click('[data-knowledge-filter=all]');
 // The card changed elsewhere in the meantime: nothing is written and the choice goes back.
 await p.evaluate(async()=>{const T=window.testBook,st=await T.getState(),id=document.querySelector('#zlm-knowledge-list .zlm-state-trigger').dataset.knowledgeCard;st.rooms[T.hostRoomId()].cards.find(x=>x.id===id).body+=' 덧붙임';await T.saveState(st,'test');});
 await p.click(first);await p.click('#zlm-knowledge-list .zlm-state-opt[data-value=hiding]:visible');await settled('known');assert.equal((await cardNow()).hiding,false);assert.equal(await state(),'known');
 // Ten cards: the last one's menu opens upwards and is whole, on a phone too. States of every kind are counted once.
 await p.evaluate(async()=>{const T=window.testBook,st=await T.getState(),r=st.rooms[T.hostRoomId()],base=r.cards.find(c=>c.type==='knowledge');r.cards=[...r.cards,...['hiding','suspects','mistaken','uncertain','known','unknown','hiding','known'].map((k,i)=>({...base,id:'many'+i,title:'가상 비밀 '+i,body:'가상 내용 '.repeat(12),life:i===4?'resolved':'active',knows:['known','hiding'].includes(k)?['가람']:[],uncertain:['uncertain','suspects','mistaken'].includes(k)?['가람']:[],notKnows:k==='unknown'?['가람']:[],hiding:k==='hiding'?['가람']:[],suspects:k==='suspects'?['가람']:[],mistaken:k==='mistaken'?['가람']:[]}))];await T.saveState(st,'test');await T.refreshPanel();});
 assert.deepEqual(await all('#zlm-knowledge-filters button'),['전체 9','알고 있음 3','숨김·의심·오해 4','모름·미확인 2']);assert.deepEqual(await all('#zlm-knowledge-list .zlm-meta-chip.resolved'),['해결됨']);
 for(const size of [{width:1280,height:800},{width:375,height:800}]){
  await p.setViewportSize(size);await p.evaluate(()=>{const c=document.querySelector('#zlm-overlay .zlm-tab-content');c.scrollTop=c.scrollHeight});if(process.env.ZLM_SHOT&&size.width<400)await p.screenshot({path:process.env.ZLM_SHOT+'-many-'+size.width+'.png'});
  await p.evaluate(()=>[...document.querySelectorAll('#zlm-knowledge-list .zlm-state-trigger')].pop().click());
  assert.deepEqual(await p.$eval('#zlm-knowledge-list .zlm-state-menu:not([hidden])',m=>{const r=m.getBoundingClientRect(),a=m.closest('.zlm-tab-content').getBoundingClientRect();return [r.top>=a.top-1,r.bottom<=a.bottom+1,r.left>=a.left,r.right<=a.right]}),[true,true,true,true],'last menu '+size.width);
  if(process.env.ZLM_SHOT)await p.screenshot({path:process.env.ZLM_SHOT+'-last-'+size.width+'.png'});await p.keyboard.press('Escape');
  // An open menu outlives a refresh without pulling the page back to it; focus returns only when it was in the menu (1.10.106).
  const kept=await p.evaluate(async()=>{const c=document.querySelector('#zlm-overlay .zlm-tab-content'),open=()=>document.querySelector('#zlm-knowledge-list .zlm-state-menu:not([hidden])'),out={};
   c.scrollTop=0;document.querySelector('#zlm-knowledge-list .zlm-state-trigger').click();out.focused=!!open().contains(document.activeElement);c.scrollTop=c.scrollHeight;const at=c.scrollTop;
   await window.testBook.refreshPanel();out.far=[at>100,Math.abs(c.scrollTop-at)<=1,!!open(),!!open()?.contains(document.activeElement)];
   document.activeElement.blur();await window.testBook.refreshPanel();out.away=[Math.abs(c.scrollTop-at)<=1,!!open(),document.activeElement===document.body];return out;});
  assert.deepEqual(kept,{focused:true,far:[true,true,true,true],away:[true,true,true]},'menu after a refresh '+size.width);await p.evaluate(()=>document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})));assert.equal(await open(),0);
 }
 await p.setViewportSize({width:1280,height:800});await p.evaluate(async()=>{const T=window.testBook,st=await T.getState();st.rooms[T.hostRoomId()].cards=st.rooms[T.hostRoomId()].cards.filter(c=>!c.id.startsWith('many'));await T.saveState(st,'test');await T.refreshPanel();});
 // Two relation cards for one pair: the newest names the line, and with equal dates the locked one does (1.10.106).
 for(const [a,b,want] of [[{updatedAt:1000},{updatedAt:2000},'신뢰하는 동료'],[{updatedAt:2000},{updatedAt:1000},'서먹한 사이'],[{updatedAt:1000},{updatedAt:1000,locked:true},'신뢰하는 동료']]){
  await p.evaluate(async({a,b,rel})=>{const T=window.testBook,st=await T.getState(),r=st.rooms[T.hostRoomId()];r.cards=[...r.cards.filter(c=>!c.id.startsWith('pair')),{...rel,id:'pair1',title:'서먹한 사이',people:['가람','마루'],...a},{...rel,id:'pair2',title:'신뢰하는 동료',people:['마루','가람'],...b}];await T.saveState(st,'test');await T.refreshPanel();},{a,b,rel:rec('pair','relation','가상 관계')});
  await p.click('#zlm-people-tabs [role=tab]:first-child');await p.evaluate(()=>{document.getElementById('zlm-relation-box').open=true});
  const t=(await p.$$eval('#zlm-relation-graph .zlm-graph-label text',l=>l.map(e=>e.textContent))).filter(t=>/서먹한|신뢰하는/.test(t));assert.deepEqual(t,[want]);
 }
 await p.evaluate(async()=>{const T=window.testBook,st=await T.getState(),r=st.rooms[T.hostRoomId()];r.cards=r.cards.filter(c=>!c.id.startsWith('pair'));await T.saveState(st,'test');await T.refreshPanel();document.getElementById('zlm-relation-box').open=false;});await p.click('#zlm-people-tabs [data-lore-tab="가람"]');
 // Results waiting for review: the same fold as elsewhere, ten pixels apart.
 await p.evaluate(async()=>{const T=window.testBook,st=await T.getState(),r=st.rooms[T.hostRoomId()];r.summaryReviews=['a','b','c'].map(k=>({id:'review-'+k,scope:'updates',reason:'출처 확인 필요',raw:'{"title":"'+k+'"}',refs:['t1'],importId:'',createdAt:1e12,updatedAt:1e12,deleted:false}));await T.saveState(st,'test');await T.refreshPanel();const box=document.getElementById('zlm-summary-reviews');T.selectArchiveTab(box.closest('[data-archive-page]').dataset.archivePage);for(let e=box;e;e=e.parentElement?.closest('details'))e.open=true;});
 for(const width of [375,1280]){await p.setViewportSize({width,height:800});const gaps=await p.$$eval('#zlm-summary-review-list>details.zlm-compact-details',l=>l.slice(1).map((d,i)=>Math.round(d.getBoundingClientRect().top-l[i].getBoundingClientRect().bottom)));assert.deepEqual(gaps,[10,10]);if(process.env.ZLM_SHOT)await (await p.$('#zlm-summary-reviews')).screenshot({path:process.env.ZLM_SHOT+'-review-'+width+'.png'});}
 // A room that still has the old nine-part memory keeps its editor.
 await p.evaluate(async()=>{const T=window.testBook,st=await T.getState(),r=st.rooms[T.hostRoomId()];r.longMemory={...(r.longMemory||{}),blocks:{...(r.longMemory?.blocks||{}),currentSituation:'옛 기억'}};await T.saveState(st,'test');await T.refreshPanel();T.selectArchiveTab('classified');document.getElementById('zlm-library-advanced').open=true;});
 assert.equal(await p.isVisible('#zlm-memory'),true,'the old memory editor appears only where that memory exists');
 // Settings: one fold for the rare parts.
 await tab('settings');assert.equal(await p.isVisible('#zlm-semantic-enabled'),false);await p.click('#zlm-data-management>summary');for(const a of ['backup','export-chat','choose-chat-import','semantic-build','recover','copy-carrier-original'])assert.equal(await p.isVisible('[data-action='+a+']'),true,a);
 assert.deepEqual(errors,[]);console.log('people page, narrative pages, merged tabs and folds ok');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
