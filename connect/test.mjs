import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {bridge,vault} from "./connect.mjs";
if(vault.isAvailable())assert.equal(vault.decrypt(vault.encrypt("가상 자격 증명")),"가상 자격 증명");
let calls=0;
const pair=await bridge({listModels:async()=>[{slug:"test"}],streamResponse:async({input})=>{calls++;return {text:"수정 "+input}}},0);
try{
 const src=readFileSync(new URL("../zerobook.user.js",import.meta.url),"utf8");
 const diff=new Function(src.slice(src.indexOf("  function refineChanges("),src.indexOf("  function mountRefine("))+"return refineChanges")();
 for(const [a,b] of [["가\n나\n다","가\n수정\n다"],["","삽입"],["끝\n","끝"],["a\nb","b\na"],["반복\n반복","반복"]]){
   const parts=diff(a,b);
   assert.equal(parts.flatMap(p=>p.a??[p.same]).join("\n"),a);
   assert.equal(parts.flatMap(p=>p.b??[p.same]).join("\n"),b);
 }
 const endpoint="http://127.0.0.1:"+pair.server.address().port+"/refine";
 let body;
 const send=(bytes,origin="https://zeta-ai.io")=>fetch(endpoint,{method:"POST",headers:{Origin:origin,"Content-Type":"application/octet-stream"},body:bytes});
 const call=new Function("fetch",src.slice(src.indexOf("  async function connectRequest("),src.indexOf("  function mountRefine("))+"return connectRequest")((url,opt)=>{body=opt.body;return send(body)});
 const key=await crypto.subtle.importKey("raw",Buffer.from(pair.code,"hex"),"AES-GCM",false,["encrypt","decrypt"]);
 assert.deepEqual((await call(key,{action:"models"})).models,["test"]);
 assert.equal(calls,0);
 await assert.rejects(call(key,{action:"review",model:"bad",prompt:"원문"}));
 assert.equal((await call(key,{action:"review",model:"test",prompt:"원문"})).text,"수정 원문");
 assert.equal((await send(body)).status,403);
 assert.equal((await send(body,"https://example.org")).status,403);
 body[0]^=1;
 assert.equal((await send(body)).status,403);
 assert.equal(calls,1);
 // Replay memory must expire: 10,000 requests inside the window fill it, a later request after the window works again.
 {
   const real=Date.now;let offset=0;Date.now=()=>real()+offset;
   try{
     const aes=await crypto.subtle.importKey("raw",Buffer.from(pair.code,"hex"),"AES-GCM",false,["encrypt"]);
     const packet=async()=>{const iv=crypto.getRandomValues(new Uint8Array(12));
       const data=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:Buffer.from("zb-request")},aes,Buffer.from(JSON.stringify({action:"models",time:Date.now()})));
       return Buffer.concat([iv,Buffer.from(data)])};
     let ok=0;
     for(let i=0;i<10000;i+=40){
       const rows=await Promise.all(Array.from({length:40},async()=>(await send(await packet())).status));
       ok+=rows.filter(s=>s===200).length;
     }
     assert(ok>9000,"most requests inside the window are answered ("+ok+")");
     const full=(await send(await packet())).status;
     assert.equal(full,403,"the window is bounded");
     offset=61000;
     assert.equal((await send(await packet())).status,200,"old entries are forgotten after the window");
   }finally{Date.now=real}
 }
 console.log("Connect transport passed; Windows vault tested:",vault.isAvailable());
}finally{pair.server.closeAllConnections();pair.server.close()}
