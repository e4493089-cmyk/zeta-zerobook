// The ChatGPT subscription route must offer real models in its dropdown and must not default to a model it rejects.
const assert = require("assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "zerobook.user.js"), "utf8");
const line = src.match(/^\s*"chatgpt": \[(.*)\],$/m);
assert.ok(line, "chatgpt preset list exists");
const ids = [...line[1].matchAll(/\["([^"]+)"/g)].map(m => m[1]);
assert.ok(ids.length >= 4, "the dropdown offers several models");
assert.ok(!ids.includes("gpt-5"), "gpt-5 is no longer offered");
const def = src.match(/chatgpt:"([^"]+)"\}/)?.[1];
assert.ok(ids.includes(def), "the default model is one of the listed models: " + def);
console.log("chatgpt models ok");
