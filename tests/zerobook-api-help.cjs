"use strict";
const assert=require("node:assert/strict"),vm=require("node:vm");
const src=require("node:fs").readFileSync("zerobook-beta.user.js","utf8");
class El {
  constructor(tag){this.tag=tag;this.style={};this.children=[];this.events={};}
  append(...nodes){this.children.push(...nodes);}
  prepend(node){this.children.unshift(node);}
  get firstChild(){return this.children[0];}
  setAttribute(k,v){this[k]=v;}
  addEventListener(k,f){this.events[k]=f;}
  removeEventListener(k){delete this.events[k];}
  attachShadow(){return this.shadow=new El("shadow");}
  remove(){this.removed=true;}
  focus(){} select(){}
  dispatchEvent(e){this.oninput?.({target:this});}
  all(){return [this,...this.children.flatMap(n=>n.all())];}
}
const ids={},doc=new El("doc"),writes=[],login="https://example.invalid/login",script="function doPost(){}";
let layer,toast;
doc.body={append(el){layer=el;}};
doc.getElementById=id=>ids[id]??=new El("input");
doc.createElement=t=>new El(t);
const input=id=>doc.getElementById("zlm-"+id),provider=input("api-provider");
const clip={writeText:async s=>writes.push(s),readText:async()=>{throw Error("denied");}};
const ctx=vm.createContext({document:doc,Event,navigator:{clipboard:clip},inChatFrame:false,
  request:async()=>({status:200,responseText:script}),EDITION:{},gptLoginUrl:async()=>login,showToast:t=>toast=t});
const part=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i);return src.slice(i,j);};
vm.runInContext(part("function openCloudHelpModal()","async function saveCloudForm()")+
  part("async function handleClick(event)",'if(action==="cloud-gen-token")')+"}",ctx);
const click=action=>ctx.handleClick({target:{closest:()=>({dataset:{action}})},preventDefault(){},stopPropagation(){}});
const tags=t=>layer.shadow.all().filter(n=>n.tag===t);
(async()=>{
  for(const [id,title,count] of [["openrouter","OpenRouter",4],["gemini","Gemini API",3],["vertex","Vertex AI",3],["anthropic","Claude API",4],["openai","OpenAI API",3],["chatgpt","ChatGPT 구독 로그인",4]]){
    provider.value=id;
    await click("api-help");
    assert.equal(tags("h2")[0].textContent,title+" 사용법");
    assert.equal(tags("li").length,count);
    if(id!=="chatgpt"){
      const [a]=tags("a");
      assert.equal(a.target,"_blank");assert.equal(a.rel,"noopener noreferrer");
      assert.equal(tags("button").length,1);
      tags("button")[0].events.click();assert.ok(layer.removed);
    }
  }
  const copy=tags("button")[0];
  await copy.events.click();assert.equal(copy.textContent,"복사 완료!");
  assert.equal(input("gpt-paste-row").hidden,false);
  doc.events.keydown({key:"Escape"});assert.ok(layer.removed);
  await click("cloud-help");
  assert.equal(tags("h2")[0].textContent,"Google Drive 백업 설정 방법");
  assert.equal(tags("li").length,4);
  layer.events.click({composedPath:()=>[tags("li")[0],layer]});assert.ok(!layer.removed);
  await tags("button")[0].events.click();
  assert.deepEqual(writes,[login,script]);
  clip.writeText=async()=>{throw Error("blocked");};
  for(const [action,value] of [["cloud-help",script],["api-help",login]]){
    await click(action);await tags("button")[0].events.click();
    const [box]=tags("textarea");assert.ok(box.readOnly&&!box.hidden);assert.equal(box.value,value);
    layer.events.click({composedPath:()=>[layer]});assert.ok(layer.removed);
  }
  for(const action of ["api-paste","gpt-paste"]){
    toast="";await click(action);assert.equal(toast,"길게 눌러 직접 붙여 넣으세요");
  }
  clip.readText=async()=>" sample ";await click("api-paste");assert.equal(input("api-key").value,"sample");
  let primary;
  ctx.overlay={querySelector:q=>q==="#zlm-gpt-paste"?input("gpt-paste"):{classList:{toggle:(k,v)=>primary=v}}};
  ctx.GPT_REDIRECT="http://127.0.0.1:1455/auth/callback";
  vm.runInContext(part('overlay.querySelector("#zlm-gpt-paste").oninput=',"overlay.addEventListener"),ctx);
  for(const suffix of ["?code=test","x?code=test",""]){
    clip.readText=async()=>ctx.GPT_REDIRECT+suffix;await click("gpt-paste");assert.equal(primary,suffix.startsWith("?"));
  }
  assert.deepEqual(writes,[login,script]);
})().catch(e=>{console.error(e);process.exitCode=1;});
