"use strict";
const { load } = require("./policy-harness.cjs");
const { makeRoom, QUERIES } = require("./policy-fixture.cjs");
function env(seed = {}) {
  const stubs = { visibleCards: r => r.cards.filter(c => !c.deleted), archiveFreshRefs: () => new Set(), clean: s => String(s || ""), now: () => 1, ...seed };
  return load(stubs, ["memoryWithCards", "normalizeInjectionBudget", "normalizeCards", "loreActivation", "injectionPolicyHtml", "INJECT_ITEMS", "INJECTION_PRESETS", "estimateTokenRange"]).ctx;
}
function snapshot(ctx, room, budget, options = {}) {
  return QUERIES.map(q => {
    const r = ctx.memoryWithCards(room, q, options.allowed || 6000, "", {}, {}, budget, false, null, !!options.onlyLore);
    return { q, text: r.text, picked: r.picked.map(p => [p.id, p.section, p.reason]), skipped: r.skipped.map(p => [p.id || p.title, p.reason]) };
  });
}
module.exports = { env, snapshot, makeRoom, QUERIES };
