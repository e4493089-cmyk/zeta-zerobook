const assert=require("node:assert/strict"),vm=require("node:vm"),src=require("node:fs").readFileSync(__dirname+"/../zerobook.user.js","utf8");
const c={normalizeCards:x=>x,noteKind:()=>true,memoryAvailability:()=>"active",isLocked:x=>!!x.locked,loreTerms:x=>x?x.split(","):[],memoryNames:x=>x||[],memoryImportance:()=>3,now:()=>1,
 parseModelJson:JSON.parse,parseLoreJson:JSON.parse,singleState:x=>x,parseNarrativeResult:JSON.parse,repairApiCard:x=>x,parseNoteUpdates:x=>x,parseLoreCards:x=>x,noteKey:x=>x.title,noteDefaultMode:()=>"auto",
 narrativePrompt:()=>"rewrite",turnAppendBudget:()=>0};
vm.createContext(c);
vm.runInContext(["SECRET_CUE","PLAIN_WORD","sameWord","calledName","isNamed","foundOut"].map(n=>require("node:fs").readFileSync(__dirname+"/../zerobook.user.js","utf8").match(new RegExp("^  const "+n+"=.*$","m"))[0].replace("const ","var ")).join("\n"),c);
for(const name of ["noteTerms","factWords","sharedFacts","secretSentences","splitSecrets","noteScore","noteRank","correctionText","historyContext","relationTrace","nextRelationTrace","carryKnowledge","updateRisk","notePromptContext","applyNoteUpdates","prepareApiNarrative","turnPrompt"]){
 const i=src.indexOf("function "+name+"(");assert(i>=0,name);
 vm.runInContext(src.slice(i,src.indexOf("\n  }",i)+4),c);
}
const card=(i,type="event")=>({id:String(i),type,title:"기록"+i,body:"옛날 이야기",people:[],updatedAt:i,source:"memory-ai",sourceRefs:["a"],knows:[],notKnows:[],uncertain:[]});
const cards=Array.from({length:20},(_,i)=>card(i));cards[0].title="은빛팔찌";cards[1].locked=true;cards[2].type="fixed";
const snapshot=JSON.stringify(cards),turns=[{ref:"b",user:"정정할게. 은빛팔찌는 선물이야",ai:"확인"}];
const selected=c.notePromptContext(cards,turns,true);
assert(selected.some(x=>x.id==="0"));assert(selected.some(x=>x.id==="1"&&x.readOnly));assert(selected.some(x=>x.id==="2"));
assert(!selected.some(x=>x.id==="5"));assert(selected.some(x=>x.id==="19"));
assert.equal(JSON.stringify(cards),snapshot);assert.equal(c.turnPrompt("old",turns,500,false,[]),"rewrite","no room left: still rewritten (with room, see zerobook-correction-keeps-story-1101)");
assert.equal(c.correctionText([{user:'"정정할게"라고 말했어'}]),"");
const old={...card(22,"knowledge"),notKnows:["하나"],body:"하나는 비밀을 모른다"};
const update={...old,notKnows:[],knows:["하나"],body:"하나는 비밀을 안다",source:[1],sourceRefs:["b"]};
const review=ts=>c.prepareApiNarrative(JSON.stringify({summary:"서사",cards:[],updates:[update]}),["b"],6000,false,{cards:[old],context:[old],turns:ts}).parsed;
assert.equal(review([{user:"산책",ai:"저녁"}]).reviews.length,1);
assert.equal(review([{user:"하나가 비밀을 알게 됐다",ai:""}]).updates.length,1);
assert(c.updateRisk({...old,body:"길다".repeat(100)},{...old,body:"끝",source:[1]},[]));
let r=card(23,"relation");
for(let i=0;i<12;i++)r=c.applyNoteUpdates([r],[{...r,body:String(i)+"가".repeat(220),sourceRefs:["b"]}],["23"],i,turns.map(t=>({...t,user:"대화"})))[0];
assert.equal(r.relationTrace.length,8);assert.equal(r.relationTrace[0].length,48);assert.equal(r.relationTrace[3].length,180);
r=c.applyNoteUpdates([r],[{...r,body:"정정",sourceRefs:["b"]}],["23"],99,turns)[0];
assert(!r.relationTrace);
