"use strict";
// The module store server: nothing is public without the operator's approval of that exact file. Fictional data only.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{pathToFileURL}=require("node:url");
const root=path.resolve(__dirname,".."),at=f=>pathToFileURL(path.join(root,f)).href;
(async()=>{
  const v=require("../tools/make-store-validator.cjs");
  assert.equal(fs.readFileSync(v.out,"utf8").replace(/\r\n/g,"\n"),v.build(),"run tools/make-store-validator.cjs");
  const worker=(await import(at("store/worker.mjs"))).default,L=await import(at("store/local.mjs"));
  const mails=[];let mailOk=true;const real=globalThis.fetch;
  globalThis.fetch=async(u,o)=>{assert.equal(String(u),"https://api.resend.com/emails");if(!mailOk)return new Response("",{status:500});mails.push(JSON.parse(o.body));return new Response("{}");};
  const err=console.error;console.error=()=>{};
  try{
    const world=async()=>{const env=await L.localEnv();mails.length=0;mailOk=true;
      const pub=(await (await worker.fetch(new Request("https://store.test/"),env)).json()).catalogKey,catalogPub=await crypto.subtle.importKey("raw",Buffer.from(pub,"base64"),{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
      const call=async(p,o)=>{const r=await worker.fetch(new Request(p.startsWith("http")?p:"https://store.test"+p,o),env),t=await r.text();let j;try{j=JSON.parse(t);}catch{}return {status:r.status,t,j,r};};
      const post=async(m,p,d,ts)=>call(p,{method:"POST",body:JSON.stringify(await m.body(p,d,ts))});
      const up=(m,over={},nick="가상이")=>post(m,"/submit",{nick,agree:true,module:JSON.stringify(L.sample(m.id,nick,over))});
      const links=(m=mails.at(-1))=>({r:/https:\S+\/review\/\S+/.exec(m.text)[0],a:/https:\S+\/decide\/\S+/.exec(m.text)[0]});
      const act=(u,action,reason="기타")=>call(u,{method:"POST",body:new URLSearchParams({action,reason})});
      const cat=async()=>{const {j}=await call("/catalog");assert.ok(await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},catalogPub,Buffer.from(j.sig,"base64"),new TextEncoder().encode(j.body)));return JSON.parse(j.body);};
      const st=async m=>(await post(m,"/status",{})).j.versions.map(x=>x.version+" "+x.state);
      return {env,call,post,up,links,act,cat,st};};
    {// nothing answers before the settings are complete; the secrets are made once
      const env=await L.localEnv(),{REPORT_TO,...part}=env,get=async(e,p)=>(await worker.fetch(new Request("https://store.test"+p),e));
      assert.equal((await get(part,"/catalog")).status,503);assert.equal((await (await get(part,"/")).json()).ready,false);assert.equal(env.DB.db.prepare("SELECT count(*) AS n FROM sqlite_master").get().n,0);
      const keys=await Promise.all([1,2,3].map(async()=>(await (await get(env,"/")).json()).catalogKey));assert.equal(new Set(keys).size,1);
      const again={...env,DB:{prepare:env.DB.prepare,batch:env.DB.batch}};assert.equal((await (await get(again,"/")).json()).catalogKey,keys[0],"a restarted server keeps its key");
    }
    {// a long history never hides what is still shared or waiting
      const {env,up,links,act,st,post}=await world(),A=await L.makeMaker();
      await up(A);await act(links().a,"approve");await up(A,{version:"1.1.0"});
      const add=env.DB.db.prepare("INSERT INTO versions (id,version,maker,nick,sha,raw,state,created,base) VALUES (?,?,?,'가상이','x','{}','old',1,'x')");for(let i=0;i<70;i++)add.run("user."+A.id+".other","0."+i+".0",A.id);
      const all=await st(A);assert.ok(all.includes("1.0.0 published")&&all.includes("1.1.0 pending"));assert.equal(all.length,52);assert.equal(all[0],"0.69.0 old");
      assert.equal((await post(await L.makeMaker(),"/status",{})).j.versions.length,0);
    }
    {// submit, look, approve, update, take down
      const {call,post,up,links,act,cat,st}=await world(),A=await L.makeMaker(),B=await L.makeMaker();
      assert.equal((await up(A)).j.state,"pending");assert.equal(mails.length,1);
      const l=links(),first=JSON.stringify(L.sample(A.id,"가상이"));
      assert.equal(mails[0].attachments[0].content,Buffer.from(first).toString("base64"));
      assert.ok(mails[0].text.includes("최근 대화 8개")&&mails[0].text.includes("인물 카드"));
      assert.deepEqual((await cat()).modules,[]);
      const sha=require("node:crypto").createHash("sha256").update(first).digest("hex");
      assert.equal((await call(`/m/${sha}.json`)).status,404,"not downloadable before approval");
      const rv=await call(l.r);assert.equal(rv.status,200);assert.ok(rv.r.headers.get("content-type").startsWith("text/plain")&&!rv.t.includes("/decide/")&&rv.t.includes("따르지 마세요"));
      // the read link cannot approve; opening the approve link changes nothing
      assert.equal((await act(l.r.replace("/review/","/decide/"),"approve")).status,404);assert.equal((await call(l.r,{method:"POST",body:new URLSearchParams({action:"approve"})})).status,404);
      assert.equal((await call(l.a.replace(/.$/,c=>c==="0"?"1":"0"))).status,404);
      assert.ok((await call(l.a)).t.includes("허락하고 공개하기"));await call(l.a,{method:"HEAD"});assert.deepEqual((await cat()).modules,[]);
      assert.ok((await act(l.a,"approve")).t.includes("이제 스토어에 보여요"));
      let c=await cat();assert.equal(c.modules.length,1);assert.equal(c.modules[0].sha256,sha);assert.equal((await call(`/m/${sha}.json`)).t,first);const d1=c.deploy;
      await act(l.a,"approve");await act(l.a,"reject");c=await cat();assert.equal(c.deploy,d1,"a second press does nothing");assert.equal(c.modules.length,1);
      // update: the old version stays until approval
      assert.equal((await up(A,{description:"새 설명"})).status,409,"same number, other content");
      await up(A,{version:"1.1.0",description:"새 설명"});assert.equal((await cat()).modules[0].version,"1.0.0");
      const l2=links(),t2=(await call(l2.r)).t;assert.ok(t2.includes("이전 버전 1.0.0")&&t2.includes("+ 새 설명"));
      await act(l2.a,"approve");c=await cat();assert.equal(c.modules.length,1);assert.equal(c.modules[0].version,"1.1.0");assert.ok(c.deploy>d1);
      assert.deepEqual(await st(A),["1.1.0 published","1.0.0 old"]);
      // reject shows the reason
      await up(A,{version:"1.2.0"});await act(links().a,"reject","제대로 동작하지 않아요.");
      assert.equal((await post(A,"/status",{})).j.versions[0].reason,"제대로 동작하지 않아요.");assert.equal((await cat()).modules[0].version,"1.1.0");
      // another maker can neither update nor withdraw it, nor take the name
      assert.equal((await post(B,"/submit",{nick:"다른이",agree:true,module:JSON.stringify(L.sample(A.id,"다른이",{version:"9.0.0"}))})).status,422);
      assert.equal((await post(B,"/withdraw",{id:L.sample(A.id,"x").id})).status,404);assert.equal((await up(B,{},"가 상 이")).status,409);
      // a report reaches the operator; taking down lists it as revoked
      const id=c.modules[0].id,n=mails.length;assert.equal((await call("/report",{method:"POST",body:JSON.stringify({id,reason:"베낀 모듈"})})).status,200);assert.equal(mails.length,n+1);
      for(let i=0;i<5;i++)await call("/report",{method:"POST",body:JSON.stringify({id,reason:"기타"})});assert.equal(mails.length,n+3,"three reports a day per module");assert.equal((await cat()).modules.length,1,"reports alone take nothing down");
      await act(l2.a,"takedown","다른 모듈이나 작품과 겹쳐요.");c=await cat();assert.deepEqual(c.modules,[]);assert.deepEqual(c.revoked,[{id,version:"1.1.0",reason:"다른 모듈이나 작품과 겹쳐요."}]);
      assert.equal((await call(l2.r)).status,404);
    }
    {// a newer upload replaces the waiting one; the first mail is dead
      const {up,links,act,cat,call,st,post}=await world(),A=await L.makeMaker();
      await up(A);const old=links();await up(A);assert.equal(mails.length,1,"the same file again sends nothing");
      await up(A,{description:"고침"});const now=links();assert.equal(mails.length,2);
      await act(old.a,"approve");assert.deepEqual((await cat()).modules,[]);assert.equal((await call(old.r)).status,404);
      await act(now.a,"approve");assert.equal((await cat()).modules[0].description,"고침");
      await post(A,"/withdraw",{id:L.sample(A.id,"x").id});const c=await cat();assert.deepEqual([c.modules,c.revoked],[[],[]]);assert.deepEqual(await st(A),["1.0.0 withdrawn"]);
    }
    {// signature, clock, consent
      const {call,post,up}=await world(),A=await L.makeMaker(),B=await L.makeMaker(),good=await A.body("/submit",{nick:"가상이",agree:true,module:JSON.stringify(L.sample(A.id,"가상이"))});
      const send=b=>call("/submit",{method:"POST",body:JSON.stringify(b)});
      assert.equal((await send({...good,data:good.data.replace("1.0.0","2.0.0")})).status,401);assert.equal((await send({...good,pub:B.pub})).status,401);
      assert.equal((await call("/withdraw",{method:"POST",body:JSON.stringify(good)})).status,401,"a signature is for one path");
      assert.equal((await post(A,"/submit",{},Date.now()-7e5)).status,401);assert.equal((await post(A,"/submit",{nick:"가상이",module:"{}"})).status,400);
      assert.equal((await call("/submit",{method:"POST",body:"x".repeat(1100000)})).status,413);assert.equal((await call("/submit",{method:"POST",body:"[]"})).status,400);
      for(const nick of ["제로북","공 식","ofﬁcial","a\u202eb"," 앞빈칸","가".repeat(21),""])assert.equal((await up(A,{},nick)).status,400,nick);
      assert.equal(mails.length,0);
    }
    {// rules
      const {up}=await world(),A=await L.makeMaker(),svg=x=>({resources:{pic:{type:"svg",inline:x}}}),ns='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1">';
      for(const bad of [{output:{mode:"json",fields:{text:{type:"text"}}}},{output:{mode:"json",schema:{}}},{id:"user.other.x"},{id:"official.x"},{app:{kind:"tarot-app"}},{name:"제로북 편지"},{author:"다른 사람"},{description:"문의 a@b.co"},{description:"010-1234-5678"},{description:"www.x.y"},{template:{main:"<script>1</script>"}},{styles:{css:"a{background:url(x)}"}},{resources:{pic:{type:"svg",src:"a.svg"}}},{resources:{pic:{type:"svg",sha256:"a"}}},svg(ns+'<image href="http://x.y"/></svg>'),{description:"보이지\u202e않음"},{prompt:{system:"sk-abcdefghijklmnopqrstu",user:"x"}},{version:"1"},{references:[null]}]){const r=await up(A,bad);assert.equal(r.status,422,JSON.stringify(bad));assert.ok(r.j.messages.length);}
      assert.equal(mails.length,0,"no mail for a refused file");
      assert.equal((await up(A,svg(ns+"<path d='M0 0'/></svg>"))).status,200);
    }
    {// daily limits, blocked maker
      const {up,env}=await world(),A=await L.makeMaker();
      for(let i=0;i<3;i++)assert.equal((await up(A,{version:`1.${i}.0`})).status,200);assert.equal((await up(A,{version:"1.9.0"})).status,429);
      for(let i=0;i<27;i++)assert.equal((await up(await L.makeMaker(),{},"사람"+i)).status,200);assert.equal((await up(await L.makeMaker(),{},"넘침")).status,429);
      env.DB.db.exec("UPDATE makers SET blocked=1");assert.equal((await up(A,{version:"2.0.0"})).status,403);
    }
    {// failed mail is sent again; one reminder after 12 hours
      const {up,env,st}=await world(),A=await L.makeMaker();mailOk=false;assert.equal((await up(A)).status,200);assert.deepEqual(await st(A),["1.0.0 pending"]);
      mailOk=true;await worker.scheduled({},env);assert.equal(mails.length,1);await worker.scheduled({},env);assert.equal(mails.length,1);
      env.DB.db.exec("UPDATE versions SET created=created-13*3600000");await worker.scheduled({},env);await worker.scheduled({},env);assert.equal(mails.length,2);assert.ok(mails[1].subject.includes("아직 기다리는 중"));
    }
    {// text from a module cannot become markup or a mail header
      const {up,links,call}=await world(),A=await L.makeMaker();await up(A,{name:"<b>굵게</b>\r\nBcc: x"});
      assert.ok(!/[\r\n]/.test(mails[0].subject));const pg=(await call(links().a));assert.ok(!pg.t.includes("<b>")&&pg.r.headers.get("content-security-policy").includes("default-src 'none'"));
    }
    {// "new" counts from the first publication; the three most received are marked, without numbers
      const {env,call,up,links,act,cat}=await world(),A=await L.makeMaker(),B=await L.makeMaker(),ids=[];
      for(const [m,slug] of [[A,"aa"],[A,"bb"],[A,"cc"],[B,"dd"]]){const id="user."+m.id+"."+slug;ids.push(id);assert.equal((await up(m,{id},m===A?"가상이":"나상이")).status,200);await act(links().a,"approve");}
      assert.ok((await cat()).modules.every(x=>x.hot===false),"nothing is popular before anyone received it");
      const sha=async id=>(await cat()).modules.find(x=>x.id===id).sha256,get=async(id,n,q="?get=1")=>{const s=await sha(id);for(let i=0;i<n;i++)assert.equal((await call("/m/"+s+".json"+q)).status,200);};
      await get(ids[0],9,"");await get(ids[1],2);await get(ids[2],3);await get(ids[3],4);await get(ids[0],1);
      const c=await cat();assert.deepEqual(c.modules.filter(x=>x.hot).map(x=>x.id).sort(),[ids[1],ids[2],ids[3]].sort(),"only three, and an uncounted download does not count");
      assert.ok(c.modules.every(x=>Object.keys(x).sort().join()==="author,description,first,genres,hot,icon,id,minEngine,name,sha256,updated,version"),"no numbers in the list");
      env.DB.db.exec("UPDATE versions SET decided=decided-5*86400000");const was=(await cat()).modules.find(x=>x.id===ids[3]).first;
      await up(B,{id:ids[3],version:"1.1.0"},"나상이");await act(links().a,"approve");const now=(await cat()).modules.find(x=>x.id===ids[3]);
      assert.equal(now.version,"1.1.0");assert.equal(now.first,was,"an update is not new again");assert.ok(now.updated>was&&now.hot,"and keeps its count");
      env.DB.db.exec("DROP TABLE gets");assert.equal((await call("/m/"+now.sha256+".json?get=1")).status,200,"a failed count does not stop a download");
    }
    console.log("module store ok");
  }finally{globalThis.fetch=real;console.error=err;}
})().catch(e=>{console.error(e);process.exitCode=1;});
