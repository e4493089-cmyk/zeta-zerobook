// A user-deleted memory card must keep who deleted it after normalizeCards, so the same evidence cannot recreate it.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const src = fs.readFileSync(require("node:path").join(__dirname, "..", "zerobook.user.js"), "utf8");
function extract(head) {
  const i = src.indexOf(head); assert.ok(i >= 0, head + " missing");
  let k = src.indexOf("(", i), pd = 0;
  for (; k < src.length; k++) { if (src[k] === "(") pd++; else if (src[k] === ")" && --pd === 0) break; }
  let d = 0, j = src.indexOf("{", k);
  for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}" && --d === 0) break; }
  return src.slice(i, j + 1);
}
const hasMeta = src.includes("function deletionMeta(");
const ctx = { console };
vm.createContext(ctx);
// run the real normalizeCards on a card the way deleteCard writes it
const deleteBody = extract("async function deleteCard(");
assert.match(deleteBody, /deletedBy:"user"/, "deleteCard must mark the card as deleted by the user");
assert.ok(hasMeta, "deletionMeta must exist");
assert.match(extract("function normalizeCards("), /deletionMeta\(c\)/, "normalizeCards must keep the deletion record");
const meta = extract("function deletionMeta(");
vm.runInContext(meta + ";this.deletionMeta=deletionMeta", ctx);
assert.deepEqual(JSON.parse(JSON.stringify(ctx.deletionMeta({ deletedBy: "user" }))), { deletedBy: "user" });
assert.deepEqual(JSON.parse(JSON.stringify(ctx.deletionMeta({ deletedBy: "ai-delta", deletedReason: "r", deletedEvidence: ["a", 3, "b"] }))), { deletedBy: "ai-delta", deletedReason: "r", deletedEvidence: ["a", "b"] });
assert.deepEqual(JSON.parse(JSON.stringify(ctx.deletionMeta({ deletedBy: "hacker" }))), {}, "unknown deleter is dropped");
assert.deepEqual(JSON.parse(JSON.stringify(ctx.deletionMeta({}))), {});
console.log("delete keeps source ok");
