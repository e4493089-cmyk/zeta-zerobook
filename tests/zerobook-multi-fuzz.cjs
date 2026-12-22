const assert=require('node:assert/strict'),vm=require('node:vm'),src=require('node:fs').readFileSync(__dirname+'/../zerobook.user.js','utf8');
const events=[],ctx={CARRIER_START:'<!-- ZETA_LOCAL_MEMORY_V1\n',CARRIER_END:'\nZETA_LOCAL_MEMORY_END -->',pluginPayload:()=>false,carrierAttachment:()=>false,hasCarrierMetadata:()=>false,journalTextTarget:x=>x,carrierStep:()=>{},memoryDiag:(id,event,data)=>events.push(data),set:async()=>{},now:()=>1};
vm.createContext(ctx);
for(const name of ['carrierEscapeComment','sameBubbleText','sameSpeaker','sameMultiCarrier','sameCarrierPart','carrierDifference','carrierTextDiff','verifyCarrierPart']){
 const i=src.search(new RegExp('^  (?:async )?function '+name+'\\(','m'));assert(i>=0);
 const line=src.slice(i,src.indexOf('\n',i));
 vm.runInContext(line.endsWith('}')?line:src.slice(i,src.indexOf('\n  }',i)+4),ctx);
}
(async()=>{
 assert(!ctx.carrierEscapeComment('a\n  @Alice: b\n\t@Bob: c').includes('@'));
// Property test: for 2-8 bubbles, losing leading whitespace on any bubble is accepted, while every
// other kind of change (text, order, speaker, missing bubble, edited memory block) is rejected.
let seed = 20261222;
const rnd = n => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed % n; };
const WS = [" ", "  ", "\n", "\n\n", "\t", " \n ", "\u00a0"], WORDS = ["안녕", "private", "그래", "hello", "비밀", "x1"];
const body = () => Array.from({ length: 1 + rnd(4) }, () => WORDS[rnd(WORDS.length)]).join(" ");
const block = ctx.CARRIER_START + "memory " + body() + ctx.CARRIER_END;
let accepted = 0, rejected = 0;
for (let round = 0; round < 400; round++) {
  const count = 2 + rnd(7);
  const parts = Array.from({ length: count }, (_, i) => ({ type: "TEXT", position: "LEFT", speakerName: "who" + i, text: (rnd(2) ? WS[rnd(WS.length)] : "") + body() }));
  const original = parts.map(p => p.text).join("\n"), journal = { original, layout: 6, parts };
  const sep = rnd(2) ? "\n" : "\n\n", expected = original + "\n\n" + block;
  // Each bubble either keeps its text or loses its leading whitespace; the memory block rides on the last one.
  const good = { contents: parts.map((p, i) => ({ ...p, text: (rnd(2) ? p.text.replace(/^[ \t\n\u00a0]+/, "") : p.text) + (i === count - 1 ? sep + block : "") })) };
  assert(ctx.sameCarrierPart(good, journal, expected), "whitespace-only loss must pass: round " + round + JSON.stringify(good.contents.map(c => c.text)));
  accepted++;
  const reject = (label, mutate) => { const v = structuredClone(good); mutate(v); assert(!ctx.sameCarrierPart(v, journal, expected), label + ": round " + round); rejected++; };
  const k = rnd(count);
  reject("body character changed", v => { const t = v.contents[k].text, pos = t.search(/\S/); v.contents[k].text = t.slice(0, pos) + (t[pos] === "Z" ? "Y" : "Z") + t.slice(pos + 1); });
  reject("body text appended", v => { v.contents[k].text = k === count - 1 ? v.contents[k].text.replace(sep + block, "!" + sep + block) : v.contents[k].text + "!"; });
  reject("speaker replaced", v => { v.contents[k].speakerName = "other"; });
  reject("bubble missing", v => { v.contents.splice(k, 1); });
  reject("bubbles reordered", v => { const a = k, b = (k + 1) % count; [v.contents[a], v.contents[b]] = [v.contents[b], v.contents[a]]; });
  reject("memory block edited", v => { v.contents.at(-1).text = v.contents.at(-1).text.replace("memory", "memorY"); });
  reject("memory block truncated", v => { v.contents.at(-1).text = v.contents.at(-1).text.slice(0, -8); });
  reject("middle whitespace changed", v => { const t = v.contents[k].text; const m = t.indexOf(" ", t.search(/\S/)); if (m < 0) { v.contents[k].text = t + " "; return; } v.contents[k].text = t.slice(0, m) + "  " + t.slice(m + 1); });
}
console.log("multi-bubble fuzz ok:", accepted, "accepted,", rejected, "rejected");
})().catch(e => { console.error(e); process.exit(1); });
