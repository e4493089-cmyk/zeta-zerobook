"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(root, "zerobook.user.js"), "utf8").replace(/\r\n/g, "\n");
const betaSrc = fs.readFileSync(path.join(root, "zerobook-beta.user.js"), "utf8").replace(/\r\n/g, "\n");

// 1. Verify Google Drive-only UI (no Cloudflare R2 select option in UI markup)
assert.ok(!src.includes('id="zlm-cloud-provider"'), "Removed provider select should not reappear in UI");
assert.ok(!src.includes("Cloudflare R2 (개인 Worker)"), "Cloudflare R2 UI option should stay removed");
assert.ok(src.includes('id="zlm-cloud-enabled"'), "Google Drive toggle switch must exist");
assert.ok(src.includes('data-action="cloud-help"'), "Google Drive ? help modal button must exist");
assert.ok(betaSrc.includes('data-action="cloud-help"'), "Beta build must include ? help modal button");

// 2. Verify Semantic Search moved into Injection Settings and Data Management 4-part order
const injIdx = src.indexOf("<h2>주입 설정</h2>");
const semIdx = src.indexOf('<details id="zlm-semantic-details">');
const dataIdx = src.indexOf('id="zlm-data-management"><h2>데이터 관리</h2>');
const backupIdx = src.indexOf('id="zlm-data-backup"><h3>백업 및 복원</h3>');
const carryIdx = src.indexOf('id="zlm-data-carry"><h3>다른 대화방의 기억 가져오기</h3>');
const cloudIdx = src.indexOf('<details id="zlm-cloud-details">');
const advIdx = src.indexOf('<details class="zlm-advanced" id="zlm-data-advanced">');

assert.ok(injIdx > 0 && semIdx > injIdx && semIdx < dataIdx, "Semantic Search must be inside Injection Settings before Data Management");
assert.ok(dataIdx > 0 && backupIdx > dataIdx, "Backup & Restore must be first in Data Management");
assert.ok(carryIdx > backupIdx, "Carry Room must follow Backup & Restore");
assert.ok(cloudIdx > carryIdx, "Google Drive Auto Backup must follow Carry Room");
assert.ok(advIdx > cloudIdx, "Advanced Settings must be last in Data Management");

// Google Drive & Advanced Settings must be collapsed by default (no open attribute)
assert.ok(!src.includes('<details id="zlm-cloud-details" open'), "Google Drive backup details must be collapsed by default");
assert.ok(!src.includes('<details class="zlm-advanced" id="zlm-data-advanced" open'), "Advanced settings details must be collapsed by default");

// 3. Verify SETTINGS_HELP dictionary completeness and tone
const helpMatch = src.match(/const SETTINGS_HELP=Object\.freeze\((\{[\s\S]*?\n  \})\);/);
assert.ok(helpMatch, "SETTINGS_HELP dictionary must exist");
const helpObj = vm.runInNewContext("(" + helpMatch[1] + ")");
// 1.10.8 (user choice): help icons only for the Google Drive backup fields.
const requiredKeys = ["cloud-endpoint", "cloud-token", "cloud-password", "cloud-auto"];
assert.deepEqual(Object.keys(helpObj).sort(), [...requiredKeys].sort(), "only the Google Drive help texts remain");
const helpCalls = (src.match(/function setupSettingsHelp\(overlay\)\{[\s\S]*?\n  \}(?=\n  function bindQuickSettings)/) || [""])[0];
assert.deepEqual([...helpCalls.matchAll(/wrapFieldLabel\("[^"]+","([a-z-]+)"\)/g)].map(m => m[1]), requiredKeys, "help icons are attached only to the Drive fields");
for (const k of requiredKeys) {
  assert.ok(helpObj[k], `Missing SETTINGS_HELP key: ${k}`);
  assert.ok(typeof helpObj[k].title === "string" && helpObj[k].title.length >= 2, `Invalid title for ${k}`);
  assert.ok(typeof helpObj[k].text === "string" && helpObj[k].text.length >= 20, `Help text too short for ${k}`);
  assert.ok(/요\.|세요\.|돼요\.|에요\.|예요\./.test(helpObj[k].text), `Help text for ${k} should use polite Korean (~해요/~돼요)`);
}

// 4. Verify circle-help SVG icon and dark-mode CSS rules exist
assert.ok(src.includes("help:'<circle cx=\"12\" cy=\"12\""), "Circle help SVG icon must exist in ZLM_ICON_PATHS");
assert.ok(src.includes("#zlm-help-popover"), "Help popover CSS must exist");
assert.ok(src.includes("@media(prefers-color-scheme:dark){#zlm-help-popover"), "Dark mode CSS for help popover must exist");

// 5. Verify setupSettingsHelp interaction behavior (single popover, no duplicate triggers, click does not toggle checkbox)
const fnMatch = src.match(/function setupSettingsHelp\(overlay\)\{[\s\S]*?\n  \}(?=\n  function bindQuickSettings)/);
assert.ok(fnMatch, "setupSettingsHelp function must exist");

function makeNode(tag, attrs = {}) {
  const listeners = new Map();
  const children = [];
  const classSet = new Set((attrs.className || "").split(/\s+/).filter(Boolean));
  const node = {
    tagName: tag.toUpperCase(),
    nodeType: 1,
    id: attrs.id || "",
    type: attrs.type || "",
    checked: !!attrs.checked,
    hidden: !!attrs.hidden,
    dataset: { ...(attrs.dataset || {}) },
    style: {},
    parentElement: null,
    children,
    childNodes: children,
    attributes: new Map(),
    textContent: attrs.textContent || "",
    innerHTML: "",
    classList: {
      add: (...cs) => cs.forEach(c => classSet.add(c)),
      contains: c => classSet.has(c)
    },
    get className() { return [...classSet].join(" "); },
    set className(v) { classSet.clear(); String(v || "").split(/\s+/).filter(Boolean).forEach(c => classSet.add(c)); },
    setAttribute(k, v) { this.attributes.set(k, String(v)); },
    getAttribute(k) { return this.attributes.get(k) ?? null; },
    append(...items) {
      for (const item of items) {
        if (typeof item === "string") continue;
        if (item.parentElement) {
          const i = item.parentElement.children.indexOf(item);
          if (i >= 0) item.parentElement.children.splice(i, 1);
        }
        item.parentElement = this;
        children.push(item);
      }
    },
    before(item) {
      if (!this.parentElement) return;
      const idx = this.parentElement.children.indexOf(this);
      item.parentElement = this.parentElement;
      this.parentElement.children.splice(idx, 0, item);
    },
    get firstChild() { return children[0] || null; },
    get nextElementSibling() {
      if (!this.parentElement) return null;
      const idx = this.parentElement.children.indexOf(this);
      return this.parentElement.children[idx + 1] || null;
    },
    contains(other) {
      if (other === this) return true;
      return children.some(c => c.contains?.(other));
    },
    closest(sel) {
      let cur = this;
      while (cur) {
        if (matches(cur, sel)) return cur;
        cur = cur.parentElement;
      }
      return null;
    },
    querySelector(sel) {
      for (const c of children) {
        if (matches(c, sel)) return c;
        const hit = c.querySelector?.(sel);
        if (hit) return hit;
      }
      return null;
    },
    getBoundingClientRect() {
      return { left: 20, top: 40, right: 42, bottom: 62, width: 22, height: 22 };
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type, event) {
      let cur = this;
      while (cur) {
        for (const fn of cur._listeners.get(type) || []) fn(event);
        if (event.stopped) break;
        cur = cur.parentElement;
      }
    },
    focus() {},
    _listeners: listeners
  };
  return node;
}

function matches(node, sel) {
  if (!node || node.nodeType !== 1) return false;
  if (sel.includes(",")) return sel.split(",").some(s => matches(node, s.trim()));
  if (sel.startsWith(":scope > ")) return matches(node, sel.slice(9));
  if (sel.includes(" > ")) {
    const [p, c] = sel.split(" > ").map(s => s.trim());
    return matches(node, c) && matches(node.parentElement, p);
  }
  if (sel.startsWith("#")) return node.id === sel.slice(1);
  if (sel.startsWith(".")) return node.classList.contains(sel.slice(1));
  if (sel === '[data-archive-page="settings"]') return node.dataset.archivePage === "settings";
  if (sel === "label") return node.tagName === "LABEL";
  if (sel === "span") return node.tagName === "SPAN";
  if (sel === "h3") return node.tagName === "H3";
  if (sel === "strong") return node.tagName === "STRONG";
  if (sel === "summary") return node.tagName === "SUMMARY";
  return false;
}

const docListeners = new Map();
const fakeDocument = {
  createElement: tag => makeNode(tag),
  addEventListener: (type, fn) => {
    if (!docListeners.has(type)) docListeners.set(type, []);
    docListeners.get(type).push(fn);
  },
  dispatch: (type, ev) => {
    for (const fn of docListeners.get(type) || []) fn(ev);
  }
};
const fakeWindow = {
  innerWidth: 320,
  innerHeight: 568,
  matchMedia: () => ({ matches: false }),
  addEventListener: () => {}
};

const overlay = makeNode("div", { id: "zlm-overlay" });
const settingsPage = makeNode("section", { dataset: { archivePage: "settings" } });
const label = makeNode("label", { className: "zlm-check" });
const checkbox = makeNode("input", { id: "zlm-cloud-auto", type: "checkbox", checked: false });
const span = makeNode("span", { textContent: "요약 완료 시 방별 자동 백업" });
label.append(checkbox, span);
label.addEventListener("click", ev => {
  if (!ev.defaultPrevented) checkbox.checked = !checkbox.checked;
});
const tokenLabel = makeNode("label", { className: "zlm-field" });
tokenLabel.append(makeNode("span", { textContent: "접근 토큰" }), makeNode("input", { id: "zlm-cloud-token", type: "password" }));
const apiLabel = makeNode("label", { className: "zlm-field" });
apiLabel.append(makeNode("span", { textContent: "API 키" }), makeNode("input", { id: "zlm-api-key", type: "password" }));
settingsPage.append(label, tokenLabel, apiLabel);
overlay.append(settingsPage);

const sandbox = vm.createContext({
  document: fakeDocument,
  window: fakeWindow,
  SETTINGS_HELP: helpObj,
  zlmIcon: () => "<svg></svg>",
  setTimeout,
  clearTimeout
});
vm.runInContext(fnMatch[0], sandbox);

sandbox.setupSettingsHelp(overlay);
// Calling twice must not duplicate triggers
sandbox.setupSettingsHelp(overlay);

const triggers = [];
(function walk(n) {
  if (n.classList?.contains("zlm-help-trigger")) triggers.push(n);
  for (const c of n.children || []) walk(c);
})(overlay);
assert.equal(triggers.length, 2, "Expected exactly 2 unique help triggers without duplicates");
assert.ok(!apiLabel.children.some(c => (c.children || []).some(x => x.classList?.contains("zlm-help-trigger"))), "no help icon outside Google Drive");

const pop = overlay.querySelector("#zlm-help-popover");
assert.ok(pop && pop.hidden === true, "Popover must start hidden");

// Clicking trigger inside checkbox label must open popover WITHOUT toggling checkbox
const clickEv = {
  target: triggers[0],
  defaultPrevented: false,
  stopped: false,
  preventDefault() { this.defaultPrevented = true; },
  stopPropagation() { this.stopped = true; }
};
triggers[0].dispatch("click", clickEv);
assert.equal(checkbox.checked, false, "Clicking help icon must NOT toggle checkbox");
assert.equal(pop.hidden, false, "Popover must open on help icon click");
assert.equal(triggers[0].getAttribute("aria-expanded"), "true");

// Viewport clamping check at 320px width
const popLeft = parseInt(pop.style.left, 10);
assert.ok(popLeft >= 12, "Popover left position must stay inside viewport padding");

// Clicking second trigger switches the single popover
const clickEv2 = {
  target: triggers[1],
  defaultPrevented: false,
  stopped: false,
  preventDefault() { this.defaultPrevented = true; },
  stopPropagation() { this.stopped = true; }
};
triggers[1].dispatch("click", clickEv2);
assert.equal(pop.hidden, false, "Popover must stay open for second trigger");
assert.equal(triggers[0].getAttribute("aria-expanded"), "false", "Previous trigger must be collapsed");
assert.equal(triggers[1].getAttribute("aria-expanded"), "true", "Active trigger must be expanded");

// Outside click closes popover
fakeDocument.dispatch("click", { target: overlay });
assert.equal(pop.hidden, true, "Outside click must close popover");
assert.equal(triggers[1].getAttribute("aria-expanded"), "false");

console.log("PASS zerobook-settings-help (Google Drive help only, 4-section Data Management, popover behavior)");
