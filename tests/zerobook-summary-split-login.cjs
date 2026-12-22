const assert=require("node:assert/strict"),vm=require("node:vm"),src=require("node:fs").readFileSync(__dirname+"/../zerobook.user.js","utf8");
const logs=[],noop=()=>{},ctx={URL,URLSearchParams,Error,hostRoomId:()=>"r",summaryStep:noop,endSummaryTask:noop,traceDiag:noop,memoryDiag:noop,showToast:noop,getSecrets:noop,selectedApiKey:noop,archiveInterval:noop,archiveTurns:x=>x,isOoc:()=>false,narrativeTarget:()=>6000,notePromptContext:()=>[],noteVersion:()=>1,combinedGuide:noop,memoryApiProfile:()=>({}),apiLabels:{},now:()=>1,saveState:noop,appendSummaryReviews:noop,runtimeDiag:(event,data)=>logs.push({event,...data})};
vm.createContext(ctx);
for(const f of ["regularChunk","generateVerifiedSummary","narrativePrefix","requestMayHaveBeenGenerated","splitSlowRequest","gptLoginFinish","loginDiag","gptForm"]){
 const i=src.search(new RegExp("^  (?:async )?function "+f+"\\(","m"));assert(i>=0);
 vm.runInContext(src.slice(i,src.indexOf("\n  }",i)+4),ctx);
}
async function run(review,slow,fail=false){
 const all=["a","b","c"].map(ref=>({ref})),room={fullImport:{},archiveLedger:{rows:all},narrative:{text:"",refs:[],updatedAt:0}},calls=[];
 Object.assign(ctx,{getSettings:()=>({apiProvider:"gemini",apiModels:{gemini:"m"},reviewCards:review}),getState:()=>({rooms:{r:room}}),reconcileForSummary:()=>({room}),reconcileArchive:()=>({room}),summaryEligibility:()=>({kind:"ready",n:room.narrative,turns:all.slice(room.narrative.refs.length)}),turnPrompt:()=>"x".repeat(slow?20000:41051),
 validatedNarrativeRequest:async(id,prompt,refs)=>{
 calls.push(refs.join(""));
 if(slow&&calls.length===1)throw Object.assign(Error("timeout"),{zlmWaitMs:180004,zlmReason:"timeout"});
 if(fail&&refs[0]==="c")throw Error("stop");
 return {raw:"ok",parsed:{reviews:[],updates:[]}};
 },commitArchiveDraft:()=>{room.narrative={text:"saved",refs:room.narrative.refs.concat(room.archiveDraft.refs),updatedAt:1};room.archiveDraft=null;}});
 const job=ctx.generateVerifiedSummary("r",room,true,{},false);
 if(fail)await assert.rejects(job,/앞 2턴/);else await job;
 assert.deepEqual(calls,slow?["abc","ab","c"]:review?["ab"]:["ab","c"]);
 assert.equal(room.narrative.refs.join(""),review?"":fail?"ab":"abc");
}
(async()=>{
 assert.equal(ctx.regularChunk([1,2,3],"gemini",24000,false).length,2);
 assert.equal(ctx.regularChunk([1,2,3],"claude",24000,false).length,3);
 const late={zlmWaitMs:1039000,zlmReason:"timeout"};
 // Deliberate spec change (billing): a request that waited 10+ minutes with no HTTP answer may already be generated, so it is never split and resent.
 assert(!ctx.splitSlowRequest(late,[1,2],"short",false));
 assert(!ctx.splitSlowRequest(late,[1,2],"x".repeat(60000),false));
 assert(ctx.splitSlowRequest({zlmWaitMs:300000,zlmReason:"timeout"},[1,2],"x".repeat(60000),false),"a request cut after a few minutes may still be split");
 assert(!ctx.splitSlowRequest(late,[1],"short",false));
 assert(!ctx.splitSlowRequest(late,[1,2],"short",true));
 assert(!ctx.splitSlowRequest({...late,zlmReason:"request-aborted"},[1,2],"short",false));
 await run(false,false);await run(false,true);await run(true,false);await run(false,false,true);
 let pending={state:"test",clientId:"a",verifier:"private"};
 Object.assign(ctx,{GPT_PENDING:"p",GPT_AUTH:"x",GPT_API:"x",GPT_REDIRECT:"x",get:()=>pending,set:(_,v)=>pending=v,request:()=>({status:400,responseText:'{"error":"invalid_grant"}'})});
 await assert.rejects(ctx.gptLoginFinish("http://localhost/?code=private&state=test"),/만료.*새로 열린 주소/);
 assert.equal(pending,null);assert.equal(logs[0].loginStage,"exchange");assert.equal(logs[0].loginFailure,"expired");assert.equal(logs[0].status,400);assert(!JSON.stringify(logs).includes("private"));
})().catch(e=>{console.error(e);process.exitCode=1});

{
 const nodes={},start=src.indexOf("function paintApiAvailability(");
 assert(start>0);
 const ui={document:{getElementById:id=>nodes[id]??={}},room:{narrative:{text:"saved",refs:Array(409).fill("ref"),stale:true}},pendingCount:3,build:null,fullImport:{}};
 vm.runInNewContext(src.slice(start,src.indexOf("\n    paintApiAvailability(false)",start)),ui);
 ui.paintApiAvailability(true);
 assert.equal(nodes["zlm-resume-summary"].hidden,false);
 assert.match(nodes["zlm-home-step-desc"].textContent,/409턴/);
 assert.equal(nodes["zlm-home-summarize"].hidden,true);
 ui.room.narrative.stale=false;ui.paintApiAvailability(true);
 assert.equal(nodes["zlm-resume-summary"].hidden,true);
 assert.equal(nodes["zlm-home-summarize"].hidden,false);
 ui.room.narrative.stale=true;ui.room.initialBuild={};ui.paintApiAvailability(true);
 assert.equal(nodes["zlm-resume-summary"].hidden,true);
}
