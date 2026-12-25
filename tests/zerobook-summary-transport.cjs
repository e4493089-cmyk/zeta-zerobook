const assert=require("node:assert/strict"),vm=require("node:vm"),s=require("node:fs").readFileSync(__dirname+"/../zerobook.user.js","utf8");
let now=0,task,req,aborted=false;
const c={URL,Date:{now:()=>now},INITIAL_MAX_OUTPUT_TOKENS:10000,runtimeDiag(){},diagnosticPerf(){},apiTransportError:k=>Error(k),buildPauseError:()=>Error("pause"),setTimeout:(f,ms)=>task={f,ms},clearTimeout(){},GM_xmlhttpRequest:r=>{req=r;return {abort(){aborted=true}}},GPT_API:"https://api.openai.com/v1",jsonOnly:"",gptToken:async()=>"mock",recordApiUsage(){},logApiResponseMeta(){},gptError:s=>Error(String(s)),annotateProviderError:e=>e};
vm.createContext(c);
for(const name of ["memoryApiProfile","buildPlan","shouldSplitBuild","request","summaryVariants","memoryRequest","askChatGPT"]){
 const i=s.search(new RegExp("^  (?:async )?function "+name+"\\(","m"));assert(i>=0,name);
 vm.runInContext(s.slice(i,s.indexOf("\n  }",i)+4),c);
}
(async()=>{
 const turns=Array.from({length:70},(_,i)=>({ref:i,user:"x",ai:"y"}));
 for(const [model,size] of [["chatgpt/gpt-5",36],["anthropic/claude",36],["gemini/gemini-3-flash",60],["gemini/gemini-3-pro",40]]){
  const parts=c.buildPlan(turns,"api",model);
  assert.equal(parts[0].length,size);assert.equal(parts.flat().join(),turns.map(t=>t.ref).join());
 }
 assert.equal(c.buildPlan([{user:"x",ai:"y".repeat(27000),ref:1}],"api","chatgpt/gpt-5").length,1);
 const options={memoryTask:true},d={url:"https://api.openai.com/v1/responses",timeout:600000};
 const p=c.memoryRequest(options,"ChatGPT",d);
 assert.equal(task.ms,1800000);assert.equal(req.timeout,3600000);
 now=1799000;req.onprogress({loaded:800});now=1800000;task.f();assert.equal(task.ms,299000);
 now=2098000;req.onprogress({loaded:800});now=2099000;task.f();await assert.rejects(p,/timeout/);assert(aborted);
 now=0;const q=c.memoryRequest(options,"Gemini",d);assert.equal(task.ms,900000);
 for(now=200000;now<1800000;now+=200000)req.onprogress({loaded:now});
 now=1800000;task.f();await assert.rejects(q,/timeout/);
 let calls=[],code=400,field="reasoning.effort";
 c.request=async r=>{calls.push(JSON.parse(r.data));return calls.length<=2?{status:code,responseText:JSON.stringify({error:{param:field,code:"unsupported_parameter"}})}:{status:200,responseText:'data: {"type":"response.output_text.delta","delta":"ok"}\ndata: {"type":"response.completed"}'}};
 assert.equal(await c.askChatGPT("x",true,"mock",options),"ok");
 assert.equal(calls.length,3);assert.equal(calls[0].reasoning.effort,"none");assert.equal(calls[1].reasoning.effort,"low");assert(!calls[2].reasoning);
 const first=(provider,model)=>c.summaryVariants(provider,{data:JSON.stringify({model}),url:"/models/"+model+":generateContent"})[0];
 for(const id of ["openai/gpt-6.2-sol","anthropic/claude-sonnet-5.5"])assert.equal(first("OpenRouter",id).reasoning.effort,"none");
 assert.equal(first("Claude","claude-sonnet-4").thinking.type,"disabled");
 assert.equal(first("Claude","claude-sonnet-5-5").thinking.type,"between_tools","the one model with its own way to turn thinking off");
 for(const said of ['To turn thinking off on this model, send "thinking": {"type": "between_tools"} instead of {"type": "disabled"}.','"thinking.type.disabled" is not supported for this model. Use "thinking.type.adaptive".']){
  const keep=c.request,seen=[];c.request=async r=>{const b=JSON.parse(r.data);seen.push(b);return b.thinking?{status:400,responseText:JSON.stringify({error:{type:"invalid_request_error",message:said}})}:{status:200};};
  assert.equal((await c.memoryRequest(options,"Claude",{url:"x",data:JSON.stringify({model:"claude-next"})})).status,200,said);assert.equal(seen.length,2);assert.equal(seen[1].output_config.effort,"low");c.request=keep;
 }
 assert.equal(first("OpenAI","gpt-5.1").reasoning_effort,"none");
 assert.equal(first("Gemini","gemini-2.5-pro").generationConfig.thinkingConfig.thinkingBudget,128);
 assert.equal(first("Vertex AI","gemini-3-flash").generationConfig.thinkingConfig.thinkingLevel,"MINIMAL");
 calls=[];field="model";await assert.rejects(c.askChatGPT("x",true,"mock",options),/400/);assert.equal(calls.length,1);
 calls=[];await assert.rejects(c.askChatGPT("x",true,"mock",{purpose:"addon"}),/400/);assert(!calls[0].reasoning);
})().catch(e=>{console.error(e);process.exitCode=1});
