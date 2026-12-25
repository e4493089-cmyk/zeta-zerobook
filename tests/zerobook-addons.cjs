async function check(s){
  // A Windows checkout (core.autocrlf) has CRLF; the slice below looks for "\n  }\n".
  s=s.replace(/\r\n/g,"\n");
  // The panel sheets write repeated selectors once (Zp, Za, ...); read them spelled out.
  s=s.replace(/\$\{([ZA][a-z])\}/g,(m,k)=>new RegExp("[ ,]"+k+'="([^"]*)"').exec(s)?.[1]??m);
  const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
  class Node {
    constructor(){this.dataset={};this.style={};this.children=[];this.fields={};this.value="";this.isConnected=true}
    append(...nodes){this.children.push(...nodes)}
    prepend(...nodes){this.children.unshift(...nodes)}
    toggleAttribute(k,v){this[k]=!!v}
    replaceChildren(){this.children=[]}
    contains(n){return this===n||this.children.some(c=>c.contains(n))}
    addEventListener(k,fn){this[k]=fn}
    setAttribute(k,v){this[k]=v}
    get classList(){return {add:()=>{}}}
    showModal(){this.open=true}
    close(){this.open=false}
    find(fn){return fn(this)?this:this.children.reduce((hit,c)=>hit||c.find?.(fn),null)}
    querySelector(q){if(q==="textarea")return null;if(q===".zb-switches")return this.find(n=>n.className==="zb-switches");const key=q.split(/["']/)[1];return this.fields[key]??=new Node()}
    dispatchEvent(){}
  }
  const slot=new Node(),vars={id:"a",calls:0};
  const start=s.indexOf("  function refineBubble("),end=s.indexOf("\n  }\n",s.indexOf("  function bindAddonSlot(",start));
  const init=new Function("vars","document",`
    const hostRoomId=()=>vars.id,get=async()=>vars.mode,set=async(k,v)=>vars.mode=v;
    const zlmConfirm=async()=>true,getSettings=async()=>({apiProvider:"openrouter",apiModels:{openrouter:"test"}});
    const ZAE_SVG={gear:'<svg></svg>'};
    const askAI=async(p,j,m,o)=>{vars.calls++;vars.model=o.expectedModel;return "수정"};
    ${require("./addon-dependencies.cjs")(s)}
    ${s.slice(start,end+5)}
    return manageAddons;
  `)(vars,{createElement:()=>new Node()});
  init(slot);await slot.refreshAddons();
  const row=()=>slot.children[2],click=async(i=0)=>row().children.filter(c=>c.className!=="zb-action zb-open-refine")[i].click({isTrusted:true});
  assert(slot.dataset.mode==="off","default");
  const findApp=()=>slot.children.find(c=>c.id==="zb-refine-dialog")?.children.find(c=>c.id==="zb-refine");
  const app=findApp();
  assert(app&&app.id==="zb-refine"&&vars.calls===0,"opt-in");
  const gear=row().children[0];
  assert(gear.className==="zb-action zb-open-refine"&&gear["aria-label"]==="응답 교정 설정"&&!gear["data-fallback"],"settings gear in switch row");
  app.querySelector("'original'").value="원문";app.input({target:app.fields.original});
  assert(app.fields.prompt.value.includes("원문"),"prompt");
  const button={dataset:{zbService:"review"},closest:()=>app};
  const review=()=>slot.click({isTrusted:true,target:{closest:()=>button}});
  const checkGear=()=>{
    assert(row().children.length===2&&row().children[0].innerHTML.includes("<svg"),"gear and switch only");
    const dialog=slot.children.find(c=>c.id==="zb-refine-dialog");
    row().children[0].click();assert(dialog.open,"settings open");dialog.close();
  };
  checkGear();await review();assert(!vars.calls,"off blocks review");
  await click();checkGear();assert(findApp()===app,"keep draft");await review();
  assert(vars.calls===1&&vars.model==="openrouter/test"&&app.fields.result.value==="수정","review");
  vars.id="b";await slot.refreshAddons();
  assert(!slot.contains(app)&&findApp()?.dataset.zbRoom==="b","room isolation");
  await click();assert(vars.mode==="paused","disable");
  checkGear();await review();assert(vars.calls===1,"paused blocks review");
  // 1.10.6: one gear icon for both add-ons, no reset button left behind. 1.10.96: the gears follow the core icon buttons
  // (30px on a wide screen, 36px on a phone) and both rows share the core switch, as the UI directive set.
  assert(/open\.innerHTML=ZAE_SVG\.gear;/.test(s)&&/gear\.innerHTML=ZAE_SVG\.gear;/.test(s),"same gear icon for 응답 교정 and 제로랩");
  assert(/button\.zb-open-refine\{[^}]*width:36px/.test(s)&&/\.zae-switches \.zae-gear\{width:36px;height:36px/.test(s)&&/\.zb-switches button\{[^}]*height:36px/.test(s)&&/@media\(min-width:900px\)\{[^{}]*zb-open-refine[^{}]*\{width:30px!important;height:30px/.test(s),"add-on gears match the core icon buttons");
  assert(/\.zae-gear\{[^}]*width:44px;height:44px/.test(s),"the separate ZeroLab window keeps its own gear size");
  assert(!/zb-reset|fi-sc-settings|checkIcon/.test(s),"no leftovers of the removed reset button or icon-font fallback");
  return "addon passed";
}
check(require("fs").readFileSync(__dirname+"/../zerobook.user.js","utf8")).then(console.log).catch(e=>{console.error(e);process.exitCode=1});
