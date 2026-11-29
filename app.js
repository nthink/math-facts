"use strict";

/* ==========================================================================
   Math Facts Drill
   Menu flow:
     Regular Drilling      op > set > group > order > time > study? > drill
     Mixed Group Drilling  op > set > group bundle > time > drill
   Drill: one fact at a time with a per-fact countdown. A correct answer moves
   on by itself; a wrong answer or a timeout shows the fact and waits for
   Enter, then the same fact comes back until it's right.

   Fact tables below were transcribed one fact at a time from the reference
   program. Subtraction Set 4 groups B-I follow the pattern of the groups on
   either side (A and J were checked directly).
   ========================================================================== */

const $ = (sel, root = document) => root.querySelector(sel);

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(kid));
  }
  return el;
}

/* ---------- Facts ---------- */

// A fact is a prompt plus an answer made of "slots". The player types digits
// only; they fill the slots in order. tpl is the answer's layout: a number is a
// slot (index into parts), a string is fixed text. bar puts an overbar on the
// last digit of the first slot (repeating decimals); promptBar does the same to
// the last digit of the prompt.
function fact(prompt, parts, tpl, opts = {}) {
  parts = parts.map(String);
  const answerText = tpl.map((t) => (typeof t === "number" ? parts[t] : t)).join("");
  return {
    prompt, parts, tpl, bar: !!opts.bar, promptBar: !!opts.promptBar,
    digits: parts.join(""), text: `${prompt} = ${answerText}`,
  };
}
const num = (prompt, n) => fact(prompt, [n], [0]);
const frac = (prompt, n, d) => fact(prompt, [n, d], [0, "/", 1]);

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const LETTERS = "ABCDEFGHIJK";

/* --- Addition / Subtraction / Multiplication / Division --- */

const add = (a, b) => num(`${a} + ${b}`, a + b);
const sub = (big, small) => num(`${big} − ${small}`, big - small);
const mul = (n, k) => num(`${n} × ${k}`, n * k);
const div = (n, k) => num(`${n * k} ÷ ${k}`, n);

// Groups are listed as facts directly so nothing is inferred at run time.
const ADD_SETS = [
  // Set 0: 0..3 + k, k = 0..4
  range(0, 4).map((k) => range(0, 3).map((a) => add(a, k))),
  // Set 1: every pair that adds to 8 or less, nine facts a group
  range(0, 4).map((k) => [
    ...range(0, 8 - k).map((a) => add(a, k)),
    ...range(0, k - 1).map((a) => add(a, 9 - k)),
  ]),
  range(1, 9).map((k) => range(1, 9).map((n) => add(k, n))),
  range(2, 11).map((k) => range(2, 11).map((n) => add(k, n))),
  range(3, 12).map((k) => range(3, 12).map((n) => add(k, n))),
];

const SUB_SETS = [
  range(0, 4).map((k) => [3, 2, 1, 0].map((a) => sub(a + k, k))),
  range(0, 4).map((k) => [
    ...range(0, 8 - k).reverse().map((a) => sub(a + k, k)),
    ...range(0, k - 1).map((i) => sub(9 - k + i, 9 - k)),
  ]),
  range(1, 9).map((k) => range(1, 9).map((n) => sub(k + n, k))),
  range(2, 11).map((k) => range(2, 11).map((n) => sub(k + n, k))),
  range(3, 12).map((k) => range(3, 12).map((n) => sub(k + n, k))),
];

const MUL_SETS = [
  range(1, 5).map((k) => range(1, 5).map((n) => mul(n, k))),
  range(1, 9).map((k) => range(1, 9).map((n) => mul(n, k))),
  range(2, 12).map((k) => range(2, 12).map((n) => mul(n, k))),
];

const DIV_SETS = [
  range(1, 5).map((k) => range(1, 5).map((n) => div(n, k))),
  range(1, 9).map((k) => range(1, 9).map((n) => div(n, k))),
  range(2, 12).map((k) => range(2, 12).map((n) => div(n, k))),
];

/* --- Fractions --- */

const REDUCE = [
  [[2, 6, 1, 3], [3, 6, 1, 2], [4, 6, 2, 3], [2, 8, 1, 4], [4, 8, 1, 2], [6, 8, 3, 4], [3, 9, 1, 3], [6, 9, 2, 3], [2, 10, 1, 5], [4, 10, 2, 5]],
  [[5, 10, 1, 2], [6, 10, 3, 5], [8, 10, 4, 5], [2, 12, 1, 6], [3, 12, 1, 4], [4, 12, 1, 3], [6, 12, 1, 2], [8, 12, 2, 3], [9, 12, 3, 4], [10, 12, 5, 6]],
  [[2, 14, 1, 7], [4, 14, 2, 7], [6, 14, 3, 7], [7, 14, 1, 2], [8, 14, 4, 7], [10, 14, 5, 7], [12, 14, 6, 7], [3, 15, 1, 5], [5, 15, 1, 3], [6, 15, 2, 5]],
  [[9, 15, 3, 5], [10, 15, 2, 3], [12, 15, 4, 5], [2, 16, 1, 8], [4, 16, 1, 4], [6, 16, 3, 8], [8, 16, 1, 2], [10, 16, 5, 8], [12, 16, 3, 4], [14, 16, 7, 8]],
].map((g) => g.map(([n, d, rn, rd]) => frac(`${n}/${d}`, rn, rd)));

// [fraction, decimal digits, repeating?]  (repeating: the last digit is barred)
const DECIMALS = [
  [["1/2", "5"], ["1/3", "33", 1], ["2/3", "66", 1], ["1/4", "25"], ["3/4", "75"]],
  [["1/5", "2"], ["2/5", "4"], ["3/5", "6"], ["4/5", "8"], ["1/6", "166", 1]],
  [["5/6", "833", 1], ["1/8", "125"], ["3/8", "375"], ["5/8", "625"], ["7/8", "875"]],
];

// [fraction, percent as whole / numerator / denominator]
const PERCENTS = [
  [["1/2", [50]], ["1/3", [33, 1, 3]], ["2/3", [66, 2, 3]], ["1/4", [25]], ["3/4", [75]]],
  [["1/5", [20]], ["2/5", [40]], ["3/5", [60]], ["4/5", [80]], ["1/6", [16, 2, 3]]],
  [["5/6", [83, 1, 3]], ["1/8", [12, 1, 2]], ["3/8", [37, 1, 2]], ["5/8", [62, 1, 2]], ["7/8", [87, 1, 2]]],
];

const pctText = (p) => (p.length === 1 ? `${p[0]}%` : `${p[0]} ${p[1]}/${p[2]}%`);
const pctTpl = (p) => (p.length === 1 ? [0, "%"] : [0, " ", 1, "/", 2, "%"]);
const fracParts = (s) => s.split("/");

const FRAC_SETS = [
  { label: "Reducing Fractions", groups: REDUCE },
  {
    label: "Fractions to Decimals",
    groups: DECIMALS.map((g) => g.map(([f, d, rep]) => fact(f, [d], [".", 0], { bar: !!rep }))),
  },
  {
    label: "Decimals to Fractions",
    groups: DECIMALS.map((g) => g.map(([f, d, rep]) => {
      const [n, dn] = fracParts(f);
      return fact(`0.${d}`, [n, dn], [0, "/", 1], { promptBar: !!rep });
    })),
  },
  {
    label: "Fractions to Percents",
    groups: PERCENTS.map((g) => g.map(([f, p]) => fact(f, p, pctTpl(p)))),
  },
  {
    label: "Percents to Fractions",
    groups: PERCENTS.map((g) => g.map(([f, p]) => {
      const [n, dn] = fracParts(f);
      return fact(pctText(p), [n, dn], [0, "/", 1]);
    })),
  },
];

/* --- Menu data --- */

const OPS = [
  { id: "add", label: "Addition", setName: "Addition Set", sets: ADD_SETS, firstSet: 0 },
  { id: "sub", label: "Subtraction", setName: "Subtraction Set", sets: SUB_SETS, firstSet: 0 },
  { id: "mul", label: "Multiplication", setName: "Multiplication Set", sets: MUL_SETS, firstSet: 1 },
  { id: "div", label: "Division", setName: "Division Set", sets: DIV_SETS, firstSet: 1 },
  { id: "frac", label: "Fractions" },
];

const MODES = [
  { id: "regular", label: "Regular Drilling" },
  { id: "mixedGroup", label: "Mixed Group Drilling" },
  { id: "scramble", label: "Scramble Game", note: "all sets mixed · 45 in a row" },
];

// Scramble Game rules.
const SCRAMBLE_GOAL = 45;   // correct in a row to pass
const SCRAMBLE_MISSES = 2;  // misses (wrong or out of time) before you're out

function makeGroups(groupFacts) {
  return groupFacts.map((facts, j) => {
    const first = facts[0].prompt, last = facts[facts.length - 1].prompt;
    return {
      letter: LETTERS[j], label: `Group ${LETTERS[j]}`, facts,
      range: `${first} … ${last}`,
      note: `${facts.length} facts · ${first} … ${last}`,
    };
  });
}

function makeSet(label, n, groupFacts) {
  const groups = makeGroups(groupFacts);
  return {
    n, label, groups,
    note: `Groups ${groups[0].letter}–${groups[groups.length - 1].letter}`,
  };
}

const SETS = {};
for (const op of OPS) {
  if (op.id === "frac") {
    SETS.frac = FRAC_SETS.map((s, i) => makeSet(s.label, i + 1, s.groups));
  } else {
    SETS[op.id] = op.sets.map((gf, i) => makeSet(`${op.setName} ${op.firstSet + i}`, op.firstSet + i, gf));
  }
}

// Mixed Group Drilling bundles, as the reference lists them: sets with 5+
// groups are cut into chunks of about four, with an "All Groups" row last.
function bundlesFor(groups) {
  const n = groups.length;
  const out = [];
  const k = Math.ceil(n / 4);
  if (k > 1) {
    const size = Math.round(n / k);
    for (let c = 0; c < k; c++) {
      const part = groups.slice(c * size, c === k - 1 ? n : (c + 1) * size);
      out.push({ label: `Mixed Groups ${part.map((g) => g.letter).join(", ")}`, groups: part });
    }
  }
  out.push({ label: `All Groups From ${groups[0].letter} to ${groups[n - 1].letter}`, groups });
  return out.map((b) => ({ ...b, note: `${b.groups.reduce((s, g) => s + g.facts.length, 0)} facts` }));
}

const TIMES = [
  [625, "5/8 Second"], [750, "3/4 Second"], [875, "7/8 Second"], [1000, "1 Second"],
  [1250, "1 1/4 Seconds"], [1375, "1 3/8 Seconds"], [1500, "1 1/2 Seconds"], [1750, "1 3/4 Seconds"],
  [2000, "2 Seconds"], [2250, "2 1/4 Seconds"], [2500, "2 1/2 Seconds"], [3000, "3 Seconds"],
  [3500, "3 1/2 Seconds"],
].map(([ms, label]) => ({ ms, label }));

/* ---------- Answer checking ---------- */

// "correct" | "wrong" | "pending". Only digits count. Wrong is flagged the moment
// what's typed can no longer become the answer.
function evaluate(f, typed) {
  if (typed === "") return "pending";
  if (typed === f.digits) return "correct";
  return f.digits.startsWith(typed) ? "pending" : "wrong";
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/* ---------- State ---------- */

const stage = $("#stage");
const view = $("#view");
const crumbsEl = $("#crumbs");
const timebarFill = $("#timebar-fill");
const reportBtn = $("#report-btn");
const fsBtn = $("#fs-btn");
const fsLabel = $("#fs-label");
const answerInput = $("#answer");

const state = {
  screen: "menu", // menu | ready | study | drill | summary | report
  choices: [],    // [{ key, label, value }]
  highlight: 0,
  studied: false,
  cfg: null,
  study: null,
  drill: null,
  drillToken: 0,
  last: null,
  reports: [],
  reportReturn: "menu",
};

function loadReports() {
  try { return JSON.parse(sessionStorage.getItem("mfc.reports")) || []; } catch { return []; }
}
function saveReports() {
  try { sessionStorage.setItem("mfc.reports", JSON.stringify(state.reports)); } catch { /* ignore */ }
}

/* ---------- Menu flow ---------- */

const FLOWS = {
  regular: ["mode", "op", "set", "group", "order", "time", "study"],
  mixedGroup: ["mode", "op", "set", "bundle", "time"],
  scramble: ["mode", "time"],
};

const choiceOf = (key) => state.choices.find((c) => c.key === key);

function stepFor(key) {
  switch (key) {
    case "mode":
      return { key, title: "Main Menu", items: MODES.map((m) => ({ label: m.label, note: m.note, value: m })) };
    case "op":
      return { key, title: "Choose one...", items: OPS.map((o) => ({ label: o.label, value: o })) };
    case "set":
      return {
        key, title: "Choose a set...",
        items: SETS[choiceOf("op").value.id].map((s) => ({ label: s.label, note: s.note, value: s })),
      };
    case "group":
      return {
        key, title: "Choose a group...",
        items: choiceOf("set").value.groups.map((g) => ({ label: g.label, note: g.note, value: g })),
      };
    case "bundle":
      return {
        key, title: "Choose a group...",
        items: bundlesFor(choiceOf("set").value.groups).map((b) => ({ label: b.label, note: b.note, value: b })),
      };
    case "order":
      return {
        key, title: "Choose one...",
        items: [{ label: "Normal Order", value: "normal" }, { label: "Mixed-Up Order", value: "mixed" }],
      };
    case "time":
      return { key, title: "Choose a time...", items: TIMES.map((t) => ({ label: t.label, value: t })) };
    case "study":
      return {
        key, title: "See the answers before starting?",
        items: [{ label: "No", value: false }, { label: "Yes", value: true }],
      };
    default:
      return null;
  }
}

function getStep() {
  if (state.choices.length === 0) return stepFor("mode");
  const key = FLOWS[state.choices[0].value.id][state.choices.length];
  return key ? stepFor(key) : null;
}

function resetMenu() {
  state.highlight = 0;
  state.studied = false;
}

function choose(step, label, value) {
  state.choices.push({ key: step.key, label, value });
  resetMenu();
  render();
}

function goBack() {
  if (state.screen === "ready") state.screen = "menu";
  if (state.choices.length) state.choices.pop();
  resetMenu();
  render();
}

function crumbClick(j) {
  state.choices = state.choices.slice(0, j);
  state.screen = "menu";
  resetMenu();
  render();
}

function setHighlight(i, scroll = false) {
  state.highlight = i;
  const rows = view.querySelectorAll(".menu-item");
  rows.forEach((li, idx) => li.classList.toggle("is-active", idx === i));
  if (scroll && rows[i]) rows[i].scrollIntoView({ block: "nearest" });
}

function activateRow(idx) {
  const step = getStep();
  const item = step && step.items[idx];
  if (item) choose(step, item.label, item.value);
}

/* ---------- Config from the menu choices ---------- */

function buildConfig() {
  const get = (k) => choiceOf(k);
  const mode = get("mode").value.id;
  if (mode === "scramble") {
    // Every fact from every Addition, Subtraction, Multiplication and Division set.
    const seen = new Map();
    for (const op of OPS) {
      if (!SETS[op.id] || op.id === "frac") continue;
      for (const s of SETS[op.id]) for (const g of s.groups) for (const f of g.facts) if (!seen.has(f.prompt)) seen.set(f.prompt, f);
    }
    return {
      game: true, facts: [...seen.values()], order: "mixed", study: false,
      title: "Scramble Game · all Addition, Subtraction, Multiplication & Division facts",
      rules: `Get ${SCRAMBLE_GOAL} right in a row to pass. ${SCRAMBLE_MISSES} misses and you're out.`,
      timeMs: get("time").value.ms, timeLabel: get("time").label,
    };
  }
  const op = get("op").value;
  const set = get("set").value;
  let groups, title, order, study = false;

  if (mode === "regular") {
    const g = get("group").value;
    groups = [g];
    order = get("order").value;
    study = get("study").value;
    title = `${op.label} · ${set.label} · ${g.label} · ${g.range}${order === "mixed" ? " · Mixed-Up" : ""}`;
  } else {
    const b = get("bundle").value;
    groups = b.groups;
    order = "mixed";
    title = `${op.label} · ${set.label} · ${b.label}`;
  }

  const seen = new Map();
  for (const g of groups) for (const f of g.facts) if (!seen.has(f.prompt)) seen.set(f.prompt, f);

  return {
    facts: [...seen.values()], order, title, study,
    timeMs: get("time").value.ms, timeLabel: get("time").label,
  };
}

/* ---------- Rendering ---------- */

function render() {
  const play = state.screen === "study" || state.screen === "drill";
  stage.dataset.mode = play ? "play" : "menu";
  stage.dataset.phase = state.screen === "study" ? "study" : "idle";
  if (!play) stopTimer();

  crumbsEl.replaceChildren();
  if (state.screen === "menu" || state.screen === "ready") renderCrumbs();

  reportBtn.disabled = state.reports.length === 0 || play;
  reportBtn.textContent = state.reports.length ? "Report" : "No current report";

  switch (state.screen) {
    case "menu": return renderMenu();
    case "ready": return renderReady();
    case "study": return renderStudy();
    case "drill": return renderDrillShell();
    case "summary": return renderSummary();
    case "report": return renderReport();
  }
}

function renderCrumbs() {
  if (state.choices.length === 0) return;
  ["Menu", ...state.choices.map((c) => c.label)].forEach((text, j) => {
    if (j) crumbsEl.append(h("span", { class: "crumb-sep" }, "›"));
    crumbsEl.append(h("button", { class: "crumb", type: "button", onclick: () => crumbClick(j === 0 ? 0 : j - 1) }, text));
  });
}

function renderMenu() {
  const step = getStep();
  if (!step) { state.screen = "ready"; render(); return; }

  state.highlight = Math.min(state.highlight, step.items.length - 1);

  const list = h("ul", { class: "menu", role: "listbox" });
  step.items.forEach((item, idx) => {
    list.append(h("li", {
      class: "menu-item" + (idx === state.highlight ? " is-active" : ""),
      role: "option",
      onmouseenter: () => setHighlight(idx),
      onclick: () => activateRow(idx),
    },
    h("span", { class: "menu-left" }, item.label, item.note ? h("span", { class: "note" }, item.note) : null),
    h("span", { class: "arrow" }, "→")));
  });

  view.replaceChildren(h("div", { class: "card" }, h("div", { class: "card-head" }, step.title), list));
  const active = list.children[state.highlight];
  if (active) active.scrollIntoView({ block: "nearest" });
}

function renderReady() {
  const cfg = buildConfig();
  view.replaceChildren(
    h("div", { class: "card" },
      h("div", { class: "card-head" }, "Drilling is about to begin!"),
      h("div", { class: "card-body center" },
        h("p", { class: "ready-what" }, cfg.title),
        h("p", {}, cfg.game ? cfg.rules : `${cfg.facts.length} facts · ${cfg.timeLabel} each`),
        cfg.game ? h("p", {}, `${cfg.facts.length} different facts · ${cfg.timeLabel} each`) : null,
        h("p", {}, "Hit Enter to start."),
        h("p", {}, "Hit Back to exit."),
        h("button", { class: "btn", type: "button", onclick: begin }, "Begin"))),
  );
}

function exitButton() {
  return h("button", { class: "exit-btn", type: "button", onclick: exitToReady }, "‹ Exit");
}

function drillTag() {
  return h("div", { class: "drill-tag" }, state.cfg ? state.cfg.title : "");
}

// A string with its last digit overbarred (repeating decimals).
function barLast(text) {
  return [text.slice(0, -1), h("span", { class: "bar" }, text.slice(-1))];
}

function promptNodes(f) {
  return f.promptBar ? barLast(f.prompt) : [f.prompt];
}

// The answer, with `typed` digits filling the slots in order.
function answerNodes(f, typed, full = false) {
  let rest = full ? f.digits : typed;
  let nextMarked = false;
  return f.tpl.map((t) => {
    if (typeof t === "string") return h("span", { class: "lit" }, t);
    const want = f.parts[t].length;
    const got = rest.slice(0, want);
    rest = rest.slice(want);
    const isNext = !full && !nextMarked && got.length < want;
    if (isNext) nextMarked = true;
    return h("span", { class: "slot" + (isNext ? " is-next" : ""), style: `--n:${want}` },
      f.bar && t === 0 && got.length === want ? barLast(got) : got);
  });
}

function paintEquation(eq, f, typed, full = false) {
  eq.replaceChildren(h("span", { class: "prompt" }, ...promptNodes(f)), h("span", { class: "lit" }, "="), ...answerNodes(f, typed, full));
}

function factNodes(f) {
  return [...promptNodes(f), " = ", ...answerNodes(f, "", true)];
}

function infoPanel(head, hint, onclick, extra = {}) {
  return h("div", { class: "panel " + (extra.cls || ""), onclick },
    h("div", { class: "panel-head" }, head),
    h("div", { class: "panel-body" },
      extra.fact ? h("div", { class: "panel-fact" }, ...factNodes(extra.fact)) : null,
      h("div", { class: "panel-hint" }, hint)));
}

function renderStudy() {
  const { facts, i } = state.study;
  const eq = h("div", { class: "equation", id: "eq" });
  paintEquation(eq, facts[i], "", true);
  view.replaceChildren(
    exitButton(), drillTag(), eq,
    h("div", { class: "overlay" }, infoPanel(`Fact ${i + 1} of ${facts.length}`, "Press Enter for the next fact", nextStudy, { cls: "info" })),
  );
}

function renderDrillShell() {
  view.replaceChildren(
    exitButton(), drillTag(),
    state.cfg.game ? h("div", { class: "hud", id: "hud" }) : null,
    h("div", { class: "equation", id: "eq" }), h("div", { class: "overlay", id: "overlay" }));
  updateHud();
}

function updateHud() {
  const d = state.drill, el = $("#hud");
  if (!d || !el) return;
  el.replaceChildren(
    h("span", {}, "In a row ", h("b", {}, `${d.streak} / ${SCRAMBLE_GOAL}`)),
    h("span", { class: "strikes" }, "Misses ",
      ...Array.from({ length: SCRAMBLE_MISSES }, (_, i) => h("i", { class: "strike" + (i < d.strikes ? " on" : "") }))));
}

const pickRandom = (list, avoid) => {
  let f;
  do { f = list[Math.floor(Math.random() * list.length)]; } while (list.length > 1 && avoid && f.prompt === avoid);
  return { ...f, missed: false };
};

function renderSummary() {
  const r = state.last;
  if (r.game) return renderGameSummary(r);
  const rows = [
    ["Facts", r.total], ["Right the first time", r.firstTry],
    ["Wrong numbers", r.wrong], ["Out of time", r.timeouts], ["Total time", formatMs(r.ms)],
  ];
  view.replaceChildren(
    h("div", { class: "card" },
      h("div", { class: "card-head" }, "Drill complete!"),
      h("div", { class: "card-body center" },
        h("div", { class: "ready-what" }, r.title),
        h("div", { class: "score" }, `${r.firstTry} of ${r.total}`, h("small", {}, "right the first time")),
        h("div", { class: "stats" }, rows.map(([k, v]) => h("div", { class: "stat" }, k, h("b", {}, String(v))))),
        r.missed.length ? h("div", { class: "missed" }, h("h4", {}, "Facts to practice"), r.missed.map((t) => h("div", {}, t))) : null),
      h("div", { class: "card-foot" },
        h("button", { class: "btn", type: "button", onclick: startDrill }, "Drill again"),
        h("button", { class: "btn ghost", type: "button", onclick: backToMenu }, "Menu"))),
  );
}

function renderGameSummary(r) {
  const rows = [
    ["Best run in a row", r.best], ["Right", r.firstTry], ["Misses", r.wrong + r.timeouts],
    ["Facts asked", r.total], ["Total time", formatMs(r.ms)],
  ];
  view.replaceChildren(
    h("div", { class: "card" },
      h("div", { class: "card-head" }, r.passed ? "You passed!" : `Out after ${SCRAMBLE_MISSES} misses`),
      h("div", { class: "card-body center" },
        h("div", { class: "ready-what" }, r.title),
        h("div", { class: "score" }, `${r.best} in a row`, h("small", {}, r.passed ? `${SCRAMBLE_GOAL} reached` : `${SCRAMBLE_GOAL} needed to pass`)),
        h("div", { class: "stats" }, rows.map(([k, v]) => h("div", { class: "stat" }, k, h("b", {}, String(v))))),
        r.missed.length ? h("div", { class: "missed" }, h("h4", {}, "Facts to practice"), r.missed.map((t) => h("div", {}, t))) : null),
      h("div", { class: "card-foot" },
        h("button", { class: "btn", type: "button", onclick: startDrill }, "Play again"),
        h("button", { class: "btn ghost", type: "button", onclick: backToMenu }, "Menu"))),
  );
}

function renderReport() {
  const items = [...state.reports].reverse().map((r) =>
    h("div", { class: "report-item" },
      h("div", { class: "report-title" }, r.title),
      h("div", { class: "report-meta" },
        r.game
          ? `${formatClock(r.when)} · ${r.timeLabel} · ${r.passed ? "Passed" : "Not passed"} · best ${r.best} in a row · ${r.wrong + r.timeouts} misses · ${formatMs(r.ms)}`
          : `${formatClock(r.when)} · ${r.timeLabel} · ${r.firstTry} of ${r.total} first try · ${r.wrong} wrong · ${r.timeouts} out of time · ${formatMs(r.ms)}`)));
  view.replaceChildren(
    h("div", { class: "card" },
      h("div", { class: "card-head" }, "Report"),
      h("div", { class: "report-list" }, items),
      h("div", { class: "card-foot" }, h("button", { class: "btn", type: "button", onclick: closeReport }, "Back"))),
  );
}

function formatMs(ms) {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function formatClock(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/* ---------- Study + drill ---------- */

function begin() {
  state.cfg = buildConfig();
  if (state.cfg.study && !state.studied) {
    state.study = { i: 0, facts: state.cfg.facts };
    state.screen = "study";
    render();
  } else {
    startDrill();
  }
}

function nextStudy() {
  if (state.screen !== "study") return;
  state.study.i += 1;
  if (state.study.i >= state.study.facts.length) {
    // After the last fact: the "about to begin" card, as in the reference.
    state.studied = true;
    state.study = null;
    state.screen = "ready";
    render();
    return;
  }
  render();
}

function startDrill() {
  const cfg = state.cfg;
  const queue = cfg.game ? [] : cfg.facts.map((f) => ({ ...f, missed: false }));
  if (cfg.order === "mixed") shuffle(queue);
  state.drill = {
    cfg, all: queue.slice(), queue, phase: "idle", token: ++state.drillToken,
    firstTry: 0, wrong: 0, timeouts: 0, startedAt: performance.now(),
    // Scramble Game
    streak: 0, best: 0, strikes: 0, asked: 0, missedList: [], last: "",
  };
  state.screen = "drill";
  render();
  askNext();
}

function askNext() {
  const d = state.drill;
  if (!d) return;
  if (d.cfg.game) {
    d.queue = [pickRandom(d.cfg.facts, d.last)];
    d.last = d.queue[0].prompt;
    d.asked += 1;
    updateHud();
  } else if (d.queue.length === 0) { finishDrill(); return; }
  const f = d.queue[0];
  d.phase = "asking";
  stage.dataset.phase = "asking";
  paintEquation($("#eq"), f, "");
  $("#overlay").replaceChildren();
  answerInput.value = "";
  answerInput.focus({ preventScroll: true });
  runTimer(d);
}

let rafId = 0;

function runTimer(d) {
  stopTimer();
  stage.dataset.timer = "on";
  const start = performance.now();
  const step = (now) => {
    if (state.drill !== d || d.phase !== "asking") return;
    const left = Math.max(0, Math.min(1, 1 - (now - start) / d.cfg.timeMs));
    timebarFill.style.transform = `scaleX(${left})`;
    if (left <= 0) { onFeedback("Out Of Time!", "timeout"); return; }
    rafId = requestAnimationFrame(step);
  };
  timebarFill.style.transform = "scaleX(1)";
  rafId = requestAnimationFrame(step);
}

function stopTimer() {
  cancelAnimationFrame(rafId);
  stage.dataset.timer = "off";
}

function onCorrect() {
  const d = state.drill;
  const f = d.queue[0];
  stopTimer();
  d.phase = "correct";
  stage.dataset.phase = "correct";
  if (!f.missed) d.firstTry += 1;
  d.queue.shift();
  if (d.cfg.game) {
    d.streak += 1;
    d.best = Math.max(d.best, d.streak);
    updateHud();
    if (d.streak >= SCRAMBLE_GOAL) { d.passed = true; finishDrill(); return; }
  }
  $("#overlay").replaceChildren(h("div", { class: "pill-correct" }, "✓ Correct!"));
  const token = d.token;
  setTimeout(() => {
    if (state.drill && state.drill.token === token && state.drill.phase === "correct") askNext();
  }, 650);
}

function onFeedback(title, kind) {
  const d = state.drill;
  const f = d.queue[0];
  stopTimer();
  d.phase = "feedback";
  stage.dataset.phase = "feedback";
  f.missed = true;
  if (kind === "wrong") d.wrong += 1; else d.timeouts += 1;
  let hint = "Press Enter to continue";
  if (d.cfg.game) {
    d.strikes += 1;
    d.streak = 0;
    d.missedList.push(f.text);
    updateHud();
    if (d.strikes >= SCRAMBLE_MISSES) hint = "Press Enter to see your result";
  }
  $("#overlay").replaceChildren(
    infoPanel(title, hint, continueAfterFeedback, { cls: kind === "timeout" ? "timeout" : "", fact: f }),
  );
}

// The missed fact stays at the front of the queue, so it comes right back.
function continueAfterFeedback() {
  const d = state.drill;
  if (!d || d.phase !== "feedback") return;
  if (d.cfg.game && d.strikes >= SCRAMBLE_MISSES) { finishDrill(); return; }
  askNext();
}

function finishDrill() {
  const d = state.drill;
  stopTimer();
  state.last = {
    title: d.cfg.title, timeLabel: d.cfg.timeLabel, when: Date.now(),
    total: d.cfg.game ? d.asked : d.all.length, firstTry: d.firstTry, wrong: d.wrong, timeouts: d.timeouts,
    ms: Math.round(performance.now() - d.startedAt),
    missed: d.cfg.game ? d.missedList : d.all.filter((f) => f.missed).map((f) => f.text),
    game: !!d.cfg.game, passed: !!d.passed, best: d.best,
  };
  state.reports.push(state.last);
  saveReports();
  state.drill = null;
  state.screen = "summary";
  render();
}

function exitToReady() {
  stopTimer();
  state.drill = null;
  state.study = null;
  state.screen = "ready";
  render();
}

function backToMenu() {
  state.choices = [];
  state.screen = "menu";
  resetMenu();
  render();
}

function openReport() {
  if (!state.reports.length || state.screen === "drill" || state.screen === "study") return;
  state.reportReturn = state.screen === "report" ? state.reportReturn : state.screen;
  state.screen = "report";
  render();
}

function closeReport() {
  state.screen = state.reportReturn || "menu";
  render();
}

answerInput.addEventListener("input", () => {
  const d = state.drill;
  if (!d || state.screen !== "drill" || d.phase !== "asking") { answerInput.value = ""; return; }
  const f = d.queue[0];
  const typed = (answerInput.value = answerInput.value.replace(/\D/g, "").slice(0, f.digits.length));
  paintEquation($("#eq"), f, typed);
  const result = evaluate(f, typed);
  if (result === "correct") onCorrect();
  else if (result === "wrong") onFeedback("Wrong Number", "wrong");
});

/* ---------- Keyboard ---------- */

document.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target instanceof HTMLButtonElement && (e.key === "Enter" || e.key === " ")) return;

  const back = e.key === "Escape" || e.key === "Backspace";

  switch (state.screen) {
    case "menu": {
      const step = getStep();
      if (!step) return;
      const n = step.items.length;
      if (e.key === "ArrowDown") { e.preventDefault(); setHighlight((state.highlight + 1) % n, true); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setHighlight((state.highlight - 1 + n) % n, true); }
      else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activateRow(state.highlight); }
      else if (back) { e.preventDefault(); goBack(); }
      break;
    }
    case "ready":
      if (e.key === "Enter") { e.preventDefault(); begin(); }
      else if (back) { e.preventDefault(); goBack(); }
      break;
    case "study":
      if (e.key === "Enter") { e.preventDefault(); nextStudy(); }
      else if (back) { e.preventDefault(); exitToReady(); }
      break;
    case "drill":
      if (e.key === "Enter") { e.preventDefault(); continueAfterFeedback(); }
      else if (e.key === "Escape") { e.preventDefault(); exitToReady(); }
      break;
    case "summary":
      if (e.key === "Enter") { e.preventDefault(); startDrill(); }
      else if (back) { e.preventDefault(); backToMenu(); }
      break;
    case "report":
      if (e.key === "Enter" || back) { e.preventDefault(); closeReport(); }
      break;
  }
});

/* ---------- Footer ---------- */

reportBtn.addEventListener("click", () => { reportBtn.blur(); openReport(); });

fsBtn.addEventListener("click", () => {
  fsBtn.blur();
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.();
});
document.addEventListener("fullscreenchange", () => {
  fsLabel.textContent = document.fullscreenElement ? "Exit Fullscreen" : "Go Fullscreen!";
});

// Tapping the stage during a drill brings the phone keyboard back.
stage.addEventListener("click", () => {
  if (state.screen === "drill") answerInput.focus({ preventScroll: true });
});

/* ---------- Boot ---------- */

state.reports = loadReports();
render();
