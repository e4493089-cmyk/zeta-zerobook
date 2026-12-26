// Runs the store on this computer with a database in memory and a pretend mailbox. Never deployed.
//   node store/local.mjs [port]
import {DatabaseSync} from "node:sqlite";
import {createServer} from "node:http";
import {pathToFileURL} from "node:url";
import worker from "./worker.mjs";

export function fakeD1(){
  const db=new DatabaseSync(":memory:");
  const wrap=(sql,args=[])=>({bind:(...a)=>wrap(sql,a),first:async()=>db.prepare(sql).get(...args)??null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>{const r=db.prepare(sql).run(...args);return {meta:{changes:Number(r.changes)}};},now:()=>db.prepare(sql).run(...args)});
  return {db,prepare:sql=>wrap(sql),batch:async list=>{db.exec("BEGIN");try{const r=list.map(s=>s.now());db.exec("COMMIT");return r;}catch(e){db.exec("ROLLBACK");throw e;}}};
}
const b64=b=>Buffer.from(b).toString("base64");
export async function localEnv(){
  return {DB:fakeD1(),RESEND_API_KEY:"local",REPORT_TO:"operator@example.invalid",REPORT_FROM:"store@example.invalid"};
}
export async function makeMaker(){
  const k=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]),raw=await crypto.subtle.exportKey("raw",k.publicKey);
  const id=Buffer.from(await crypto.subtle.digest("SHA-256",raw)).toString("hex").slice(0,12);
  return {id,pub:b64(raw),body:async(path,data,ts=Date.now())=>{const d=JSON.stringify(data);return {pub:b64(raw),ts,data:d,sig:b64(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},k.privateKey,new TextEncoder().encode(`zerolab-store/1\n${path}\n${ts}\n${d}`)))};}};
}
export const sample=(maker,nick,over={})=>({specVersion:1,id:`user.${maker}.pocket-letter`,version:"1.0.0",minEngine:1,name:"주머니 속 쪽지",icon:"✉️",description:"상대가 몰래 넣어 둔 짧은 쪽지를 써 줘요.",genres:["common","romance"],author:nick,license:"CC-BY-4.0",forkedFrom:null,targets:{modes:["one"],default:"one"},references:[{id:"recent",source:"turns.recent",count:8,maxChars:6000},{id:"people",source:"cards",types:["character","relation"],targetsOnly:true,maxChars:2000}],state:{},actions:[{id:"write",type:"generate",label:"쪽지 꺼내 보기"},{id:"copy",type:"copy",label:"복사"}],prompt:{system:"너는 역할극 속 인물이 남긴 짧은 쪽지를 쓰는 작가다. 자료에 있는 사실만 쓰고 플레이어의 행동을 정하지 않는다.",user:"[최근 대화]\n{{ref.recent}}\n\n[인물]\n{{ref.people}}\n\n[대상] {{targets}}\n세 문장 안으로 쪽지를 쓴다."},output:{mode:"json",schema:{text:{type:"text",max:400}}},template:{main:"<div class=\"note\"><p>{{output.text}}</p></div>"},styles:{css:".note{padding:20px;border:1px solid #ddd}"},resources:{},memory:{allowed:false},...over});

if(import.meta.url===pathToFileURL(process.argv[1]||"").href){
  const port=Number(process.argv[2])||8791,env=await localEnv(),mails=[],nick="가상 제작자",maker=await makeMaker(),real=globalThis.fetch;let next=0,last="";
  globalThis.fetch=async(u,o)=>{if(String(u)==="https://api.resend.com/emails"){mails.unshift({...JSON.parse(o.body),at:new Date()});return new Response("{}");}return real(u,o);};
  const esc=s=>String(s).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";"),call=(p,o)=>worker.fetch(new Request(`http://localhost:${port}${p}`,o),env);
  const css=`<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#F2F5F6;color:#26343D;font:15px/1.6 system-ui,"Malgun Gothic",sans-serif}main{max-width:640px;margin:0 auto;padding:24px 16px;display:grid;gap:14px}section{background:#fff;border:1px solid #DFE5E8;border-radius:16px;padding:18px}h1{font-size:20px;margin:0}h2{font-size:16px;margin:0 0 8px}p{margin:0 0 8px;color:#63727C}button{min-height:42px;padding:0 16px;border-radius:12px;border:0;background:#4A6274;color:#fff;font:inherit;font-weight:600;cursor:pointer}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;font-size:13px;margin:0}a{color:#3B5A82}li{margin:4px 0}form{display:inline}</style>`;
  const linkify=s=>esc(s).replace(/http:\/\/localhost:\d+\/[\w/-]+/g,u=>`<a href="${u}">${u}</a>`);
  const home=async()=>{
    const cat=JSON.parse((await (await call("/catalog")).json()).body),st=await (await call("/status",{method:"POST",body:JSON.stringify(await maker.body("/status",{}))})).json();
    const word={pending:"승인 기다리는 중 · 승인까지 최대 하루 걸려요",published:"공개됨",old:"옛 버전",rejected:"거절됨",withdrawn:"내림",revoked:"운영자가 내림"};
    return `<!doctype html><html lang="ko"><title>스토어 연습</title>${css}<main><h1>스토어 연습</h1><section><h2>1. 만든 사람</h2><p>${esc(last||"가상 모듈을 올려 보세요. 진짜 메일은 가지 않아요.")}</p><form method="post" action="/__up"><button>${next?"새 버전 올리기":"모듈 올리기"}</button></form> <form method="post" action="/__bad"><button>주소가 든 나쁜 모듈 올리기</button></form><ul>${st.versions.map(v=>`<li>v${v.version} · ${word[v.state]}${v.reason?" · "+esc(v.reason):""}</li>`).join("")}</ul></section><section><h2>2. 메일함 (${mails.length})</h2>${mails.length?`<ul>${mails.map((m,i)=>`<li><a href="/__mail/${mails.length-i}">${esc(m.subject)}</a></li>`).join("")}</ul>`:"<p>아직 온 메일이 없어요.</p>"}</section><section><h2>3. 다른 사람이 보는 스토어</h2>${cat.modules.length?`<ul>${cat.modules.map(x=>`<li>${esc(x.icon)} ${esc(x.name)} v${x.version} · ${esc(x.author)}</li>`).join("")}</ul>`:"<p>공개된 사용자 모듈이 없어요.</p>"}</section></main></html>`;
  };
  const up=async bad=>{
    const v=`1.${next}.0`,m=sample(maker.id,nick,{version:v,...(bad?{id:`user.${maker.id}.bad`,description:"자세한 내용은 https://example.invalid 에서"}:next?{description:`상대가 몰래 넣어 둔 짧은 쪽지를 써 줘요. 답장도 쓸 수 있어요(${next}).`}:{})});
    const r=await (await call("/submit",{method:"POST",body:JSON.stringify(await maker.body("/submit",{nick,agree:true,module:JSON.stringify(m)}))})).json();
    last=r.ok?`v${v} 올림. 승인까지 최대 하루 걸려요.`:r.messages?.join(" ")||r.message;if(r.ok&&!bad)next++;
  };
  createServer(async(q,s)=>{
    try{
      const chunks=[];for await(const c of q)chunks.push(c);const path=q.url.split("?")[0];let r;
      const page=h=>new Response(h,{headers:{"Content-Type":"text/html; charset=utf-8"}}),back=()=>new Response(null,{status:303,headers:{Location:"/__home"}});
      if(path==="/__home")r=page(await home());
      else if(q.method==="POST"&&(path==="/__up"||path==="/__bad")){await up(path==="/__bad");r=back();}
      else if(path.startsWith("/__mail/")){const m=mails[mails.length-Number(path.slice(8))];r=m?page(`<!doctype html><html lang="ko"><title>메일</title>${css}<main><p><a href="/__home">← 연습 화면</a></p><section><h2>${esc(m.subject)}</h2><p>받는 사람: 운영자 · 첨부: ${esc(m.attachments?.[0]?.filename||"없음")}</p><pre>${linkify(m.text)}</pre></section></main></html>`):back();}
      else r=await call(q.url,{method:q.method,headers:q.headers["content-type"]?{"content-type":q.headers["content-type"]}:{},body:chunks.length?Buffer.concat(chunks):undefined});
      s.writeHead(r.status,Object.fromEntries(r.headers));s.end(Buffer.from(await r.arrayBuffer()));
    }catch(e){s.writeHead(500);s.end(String(e));}
  }).listen(port,"127.0.0.1",()=>console.log(`store practice: http://localhost:${port}/__home`));
}
