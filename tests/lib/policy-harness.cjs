// Loads the real selection code (memoryWithCards and what it needs) out of zerobook.user.js into a vm,
// resolving helpers by name on demand so the tests exercise the shipped functions, not copies.
// Fictional data only.
"use strict";
const vm = require("node:vm");
const fs = require("node:fs");
const src = fs.readFileSync(__dirname + "/../../zerobook.user.js", "utf8").replace(/\r\n/g, "\n");

function braced(i) {
  // The body starts after the whole parameter list: a default such as (options = {}, done = () => {}) has braces of its own.
  let k = src.indexOf("(", i), open = 0; for (; k < src.length; k++) { if (src[k] === "(") open++; else if (src[k] === ")" && --open === 0) break; }
  let depth = 0, j = src.indexOf("{", k);
  for (; j < src.length; j++) {
    if (src[j] === "{") depth++;
    else if (src[j] === "}" && --depth === 0) break;
  }
  return src.slice(i, j + 1);
}
// The source never changes during a run, so each lookup (found or missing) is done once.
const found = new Map();
function definition(name) {
  if (!found.has(name)) { try { found.set(name, { code: lookup(name) }); } catch (e) { found.set(name, { error: e }); } }
  const hit = found.get(name);
  if (hit.error) throw hit.error;
  return hit.code;
}
function lookup(name) {
  for (const head of ["  function " + name + "(", "  async function " + name + "("]) {
    const i = src.indexOf(head);
    if (i >= 0) return braced(i + 2);
  }
  const m = new RegExp("^  const " + name + "\\s*=", "m").exec(src);
  if (m) {
    // A const may span several lines; take lines until the statement ends with ; at bracket depth 0.
    let i = m.index + 2, depth = 0, inStr = null;
    for (let j = i; j < src.length; j++) {
      const c = src[j];
      if (inStr) { if (c === "\\") j++; else if (c === inStr) inStr = null; continue; }
      if (c === '"' || c === "'" || c === "`") inStr = c;
      else if ("([{".includes(c)) depth++;
      else if (")]}".includes(c)) depth--;
      else if ((c === ";" || c === "\n") && depth <= 0) {
        // A newline only ends a const when the statement already looks complete.
        if (c === ";") return src.slice(i, j + 1);
        const rest = src.slice(i, j);
        if (!/[=,(+\-*&|?:]\s*$/.test(rest)) return rest + ";";
      }
    }
  }
  throw new Error("cannot find definition: " + name);
}

// Declarations are hoisted into the context as globals (var-style) so later definitions can see them.
function load(seed = {}, roots = ["memoryWithCards", "normalizeInjectionBudget", "normalizeCards", "loreActivation"]) {
  const ctx = vm.createContext({ console, ...seed });
  const loaded = new Set(Object.keys(seed));
  const queue = [...roots];
  const skipped = new Set();
  while (queue.length) {
    const name = queue.shift();
    if (loaded.has(name)) continue;
    const code = definition(name).replace(/^const /, "var ").replace(/^let /, "var ");
    try {
      vm.runInContext(code, ctx);
      loaded.add(name);
    } catch (e) {
      throw new Error("loading " + name + ": " + e.message);
    }
  }
  // Resolve ReferenceErrors lazily: functions are only evaluated when called, so scan identifiers instead.
  let changed = true;
  while (changed) {
    changed = false;
    const names = new Set();
    for (const n of [...loaded, ...skipped]) { // a const that failed may need one that only it names
      const body = n in seed ? "" : definition(n);
      for (const m of body.matchAll(/\b([A-Za-z_$][\w$]*)\b/g)) names.add(m[1]);
    }
    for (const id of names) {
      if (loaded.has(id) || (id in ctx && !skipped.has(id))) continue; // a failed const is hoisted as undefined: try it again
      let code;
      try { code = definition(id); } catch (_) { continue; }
      // Only helpers: functions, ALL_CAPS tables, arrow-function consts. Never state holders like `room`.
      if (/^const /.test(code) && !/^[A-Z_0-9]+$/.test(id) && !/^const [\w$]+\s*=\s*(\([^)]*\)|[\w$]+)\s*=>/.test(code)) continue;
      code = code.replace(/^const /, "var ").replace(/^let /, "var ");
      try { vm.runInContext(code, ctx); loaded.add(id); skipped.delete(id); changed = true; } catch (_) { skipped.add(id); }
    }
  }
  return { ctx, loaded, skipped };
}
module.exports = { load, src, definition };
