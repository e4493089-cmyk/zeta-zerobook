"use strict";
// Capture actual app requests immediately before provider dispatch. No network or private data.
const assert=require("node:assert/strict"), fs=require("node:fs"), vm=require("node:vm");
const src=fs.readFileSync("zerobook-beta.user.js","utf8").replace(/\r\n/g,"\n");
function part(start,end){
  const a=src.indexOf(start), b=src.indexOf(end,a);
  assert.ok(a>=0&&b>a,start);
  return src.slice(a,b);
}
const room={turns:[{user:"FIRST_TURN",ai:"REPEATED_LINE"},{user:"NEXT_TURN",ai:"REPEATED_LINE"}],
  narrative:{text:"STORY_MARKER"},cards:[
    {type:"character",title:"Alice",body:"PERSON_MARKER",people:["Alice"]},
    {type:"relation",title:"Bond",body:"BOND_MARKER",people:["Alice"]},
    {type:"character",title:"Other",body:"OTHER_MARKER",people:["Other"]},
    {type:"character",title:"Alice",body:"STALE_MARKER",stale:true}
  ]};
const requests=[];
const ctx=vm.createContext({
  CARD_TYPES:{character:"Character",relation:"Relationship"},ADDON_LIMITS:{promptChars:40000},
  clean:x=>x, isOoc:()=>false, visibleCards:r=>r.cards, memoryAvailability:()=>"active",
  normalizeNarrative:n=>n, rid:"test", getState:async()=>({rooms:{test:room}}),
  AbortController,partners:[],ui:{records:[]},busy:{replaceChildren(){}},SP(){},B(){},parseModelJson:JSON.parse,parseLoreJson:JSON.parse,
  askAI:async(user,json,model,opt)=>{assert.equal(opt.purpose,"addon");requests.push(opt.systemPrompt+"\n"+user);return "{}";}
});
vm.runInContext(require("./addon-dependencies.cjs")(src)+part("const ADDON_REF_CARD_TYPES=","const ADDON_AI_GUIDE=")+
  part("function addonRefOnce(","// Crash-safe, multi-tab")+
  part("const runAi=async(k,ins,o)=>","if(isTA){\nconst deckRec")+
  part("function buildAddonPrompt(","async function requestGeneration(")+"\nthis.run=runAi;",ctx);
function count(text,token,n){assert.equal(text.split(token).length-1,n,token);}
async function run(k,scope="all"){
  const size=requests.length;
  await ctx.run(k,{question:"TEST_QUESTION",target:"Alice",origQuestion:"FIRST_QUESTION",origSummary:"SUMMARY_MARKER",followQuestion:"FOLLOW_MARKER",cardsJson:"DRAW_MARKER",auxCards:"AUX_MARKER"},
    {scope,tgs:["Alice"],tg:"Alice",c:"Alice",u:"Reader",strip:ctx.preset.app.kind==="community-board"});
  assert.equal(requests.length,size+1);
  return requests.at(-1);
}
(async()=>{
  for(const name of ["community-reaction","love-it","couple-tarot"]){
    ctx.preset=require("../addons/"+name+"/preset.json");
    ctx.app=ctx.preset.app;ctx.isTA=name==="couple-tarot";ctx.PR=ctx.app.prompts;
    for(const k of Object.keys(ctx.PR)){
      const text=await run(k), expected=k==="recommendSpread"?0:1;
      for(const marker of ["STORY_MARKER","PERSON_MARKER","BOND_MARKER","FIRST_TURN","NEXT_TURN"])count(text,marker,expected);
      count(text,"REPEATED_LINE",expected*2); // genuine repeated dialogue must survive
      count(text,"STALE_MARKER",0);
      if(name==="couple-tarot"){
        count(text,"OTHER_MARKER",0);
        if(k==="reading"||k==="recommendSpread")count(text,"TEST_QUESTION",1);
        if(k==="reading"||k==="daily")count(text,"DRAW_MARKER",1);
        if(k==="followup")for(const m of ["FIRST_QUESTION","FOLLOW_MARKER","SUMMARY_MARKER","AUX_MARKER"])count(text,m,1);
      }
    }
  }
  // Two clicks before storage resolves must not start two billable requests.
  const before=requests.length;
  const pair=await Promise.allSettled([ctx.run("daily",{},{}),ctx.run("daily",{},{})]);
  assert.equal(requests.length-before,1,"overlapping app requests");
  assert.equal(pair[0].status,"fulfilled");
  assert.equal(pair[1].status,"rejected");
  const pending=ctx.run("reading",{},{});
  ctx.ui.abortCtrl.abort();
  await assert.rejects(pending,{name:"AbortError"});
  assert.equal(requests.length-before,1,"cancelled during storage read");
  for(const k of ["reading","followup","daily"]){
    const a=await run(k,"recent"), b=await run(k,"narrative");
    count(a,"STORY_MARKER",0);count(a,"FIRST_TURN",1);count(a,"PERSON_MARKER",0);
    count(b,"STORY_MARKER",1);count(b,"FIRST_TURN",0);count(b,"PERSON_MARKER",1);
    assert.equal(await run(k),await run(k));
  }
  // Only a room with several characters names the one who answers.
  count(await run("daily"),"이번 상대는",0);ctx.partners=["Alice","Other"];count(await run("daily"),"이번 상대는 Alice 한 명",1);ctx.partners=[];
  const custom={...ctx.preset,id:"user.test",prompt:{system:"S {{ref.narrative}}",user:"U {{ref.narrative}} {{ref.recent}} {{ref.recent}}"}};
  ctx.preset=custom;
  const app=await run("reading");
  count(app,"STORY_MARKER",1);count(app,"FIRST_TURN",1);
  const build=()=>ctx.buildAddonPrompt(custom,room,["Alice"],{},new Set(),{},{});
  const preview=build(),send=build();
  assert.deepEqual(preview,send);
  count(send.system+send.user,"STORY_MARKER",1);count(send.user,"FIRST_TURN",1);
  console.log("PASS per-request references");
})().catch(e=>{console.error(e);process.exitCode=1});
