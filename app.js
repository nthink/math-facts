"use strict";

/* ==========================================================================
   Math Facts Drill
   Menu flow:  mode > operation > set > group > order > time > study? > drill
   Drill:      one fact at a time, per-fact countdown. A correct answer moves
               on by itself; a wrong answer or a timeout shows the fact and
               waits for Enter, then the same fact comes back until it's right.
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

const LETTERS = "ABCDEFGH";
const ARITH_SPLITS = [[1, 2, 3, 4, 5], [6, 7, 8, 9, 10], [11, 12]];

function mk(prompt, answer, kind = "int") {
  const a = String(answer);
  return { prompt, answer: a, kind, text: `${prompt} = ${a}` };
}

// n runs 1..12 and k is the group's number, so Group "× 3" is 1×3 … 12×3.
const ARITH = {
  add: { name: "Addition", sym: "+", fact: (n, k) => mk(`${n} + ${k}`, n + k) },
  sub: { name: "Subtraction", sym: "−", fact: (n, k) => mk(`${n + k} − ${k}`, n) },
  mul: { name: "Multiplication", sym: "×", fact: (n, k) => mk(`${n} × ${k}`, n * k) },
  div: { name: "Division", sym: "÷", fact: (n, k) => mk(`${n * k} ÷ ${k}`, n) },
};

const OPS = [
  { id: "add", label: "Addition" },
  { id: "sub", label: "Subtraction" },
  { id: "mul", label: "Multiplication" },
  { id: "div", label: "Division" },
  { id: "frac", label: "Fractions" },
];

const MODES = [
  { id: "regular", label: "Regular Drilling" },
  { id: "mixedGroup", label: "Mixed Group Drilling" },
  { id: "mixedSet", label: "Mixed Set Drilling" },
];

const FRACTION_GROUPS = [
  { note: "halves & fourths", dens: [2, 4] },
  { note: "fifths", dens: [5] },
  { note: "eighths", dens: [8] },
  { note: "tenths", dens: [10] },
];

const SETS = {};
for (const [op, def] of Object.entries(ARITH)) {
  SETS[op] = ARITH_SPLITS.map((ks, i) => ({
    n: i + 1,
    label: `${def.name} Set ${i + 1}`,
    groups: ks.map((k, j) => ({
      op, k, letter: LETTERS[j], label: `Group ${LETTERS[j]}`, note: `${def.sym} ${k}`,
    })),
  }));
}
SETS.frac = [
  { n: 1, label: "Fractions to Decimals", dir: "toDecimal" },
  { n: 2, label: "Decimals to Fractions", dir: "toFraction" },
].map((s) => ({
  ...s,
  groups: FRACTION_GROUPS.map((g, j) => ({
    op: "frac", dens: g.dens, dir: s.dir, letter: LETTERS[j], label: `Group ${LETTERS[j]}`, note: g.note,
  })),
}));

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

function factsFor(g) {
  const out = [];
  if (g.op === "frac") {
    for (const d of g.dens) {
      for (let n = 1; n < d; n++) {
        if (g.dir === "toFraction") {
          if (gcd(n, d) === 1) out.push(mk(String(n / d), `${n}/${d}`, "frac")); // reduced only, so the answer is unique
        } else {
          out.push(mk(`${n}/${d}`, String(n / d), "dec"));
        }
      }
    }
    return out;
  }
  for (let n = 1; n <= 12; n++) out.push(ARITH[g.op].fact(n, g.k));
  return out;
}

const TIMES = [
  [625, "5/8 Second"], [750, "3/4 Second"], [875, "7/8 Second"], [1000, "1 Second"],
  [1250, "1 1/4 Seconds"], [1375, "1 3/8 Seconds"], [1500, "1 1/2 Seconds"], [1750, "1 3/4 Seconds"],
  [2000, "2 Seconds"], [2250, "2 1/4 Seconds"], [2500, "2 1/2 Seconds"], [3000, "3 Seconds"],
  [3500, "3 1/2 Seconds"], [4000, "4 Seconds"], [5000, "5 Seconds"], [6000, "6 Seconds"],
  [8000, "8 Seconds"], [10000, "10 Seconds"],
].map(([ms, label]) => ({ ms, label }));

/* ---------- Answer checking ---------- */

// "correct" | "wrong" | "pending". Wrong is flagged the moment what's typed can
// no longer become the answer (so typing 5 for 1 × 1 is wrong immediately, but
// typing 1 for 12 is still pending).
function evaluate(fact, typed) {
  if (typed === "") return "pending";
  if (fact.kind === "dec") {
    if (/^\d*\.?\d*$/.test(typed) && typed !== "." && Number(typed) === Number(fact.answer)) return "correct";
  } else if (typed === fact.answer) {
    return "correct";
  }
  const forms = [fact.answer];
  if (fact.answer.startsWith("0.")) forms.push(fact.answer.slice(1)); // ".5" is fine for "0.5"
  return forms.some((f) => f.startsWith(typed)) ? "pending" : "wrong";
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
  name: "",
  cls: "",
  screen: "welcome", // welcome | menu | ready | study | drill | summary | report
  choices: [],       // [{ key, label, value }]
  highlight: 0,
  multi: new Set(),
  multiWarn: false,
  cfg: null,
  study: null,
  drill: null,
  drillToken: 0,
  last: null,
  reports: [],
  reportReturn: "menu",
};

function loadPlayer() {
  try { return JSON.parse(localStorage.getItem("mfc.player")) || {}; } catch { return {}; }
}
function savePlayer() {
  try { localStorage.setItem("mfc.player", JSON.stringify({ name: state.name, cls: state.cls })); } catch { /* ignore */ }
}
function loadReports() {
  try { return JSON.parse(sessionStorage.getItem("mfc.reports")) || []; } catch { return []; }
}
function saveReports() {
  try { sessionStorage.setItem("mfc.reports", JSON.stringify(state.reports)); } catch { /* ignore */ }
}

/* ---------- Menu flow ---------- */

const FLOWS = {
  regular: ["mode", "op", "set", "group", "order", "time", "study"],
  mixedGroup: ["mode", "op", "set", "groups", "time", "study"],
  mixedSet: ["mode", "op", "sets", "time", "study"],
};

const choiceOf = (key) => state.choices.find((c) => c.key === key);

function stepFor(key) {
  switch (key) {
    case "mode":
      return { key, title: "Main Menu", items: MODES.map((m) => ({ label: m.label, value: m })) };
    case "op":
      return { key, title: "Choose one...", items: OPS.map((o) => ({ label: o.label, value: o })) };
    case "set":
      return { key, title: "Choose a set...", items: SETS[choiceOf("op").value.id].map((s) => ({ label: s.label, value: s })) };
    case "group":
      return {
        key, title: "Choose a group...",
        items: choiceOf("set").value.groups.map((g) => ({ label: g.label, note: g.note, value: g })),
      };
    case "groups":
      return {
        key, title: "Choose groups...", multi: true,
        items: choiceOf("set").value.groups.map((g) => ({ label: g.label, note: g.note, value: g })),
        multiLabel: (gs) => `Groups ${gs.map((g) => g.letter).join(", ")}`,
      };
    case "sets":
      return {
        key, title: "Choose sets...", multi: true,
        items: SETS[choiceOf("op").value.id].map((s) => ({ label: s.label, value: s })),
        multiLabel: (ss) => `Sets ${ss.map((s) => s.n).join(", ")}`,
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

function menuRows(step) {
  const items = step.items.map((item, idx) => ({ type: "item", item, idx }));
  return step.multi ? [{ type: "all" }, ...items, { type: "continue" }] : items;
}

function resetMenu() {
  state.highlight = 0;
  state.multi = new Set();
  state.multiWarn = false;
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
  state.choices = state.choices.slice(0, Math.max(0, j - 1));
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
  if (!step) return;
  const row = menuRows(step)[idx];
  if (!row) return;

  if (!step.multi) {
    choose(step, row.item.label, row.item.value);
    return;
  }
  if (row.type === "all") {
    state.multi = state.multi.size === step.items.length ? new Set() : new Set(step.items.keys());
    state.multiWarn = false;
    state.highlight = idx;
    render();
  } else if (row.type === "item") {
    if (state.multi.has(row.idx)) state.multi.delete(row.idx); else state.multi.add(row.idx);
    state.multiWarn = false;
    state.highlight = idx;
    render();
  } else {
    if (state.multi.size === 0) { state.multiWarn = true; render(); return; }
    const values = [...state.multi].sort((a, b) => a - b).map((i) => step.items[i].value);
    choose(step, step.multiLabel(values), values);
  }
}

/* ---------- Config from the menu choices ---------- */

function buildConfig() {
  const get = (k) => choiceOf(k);
  const mode = get("mode").value.id;
  const op = get("op").value;
  let groups, title, order;

  if (mode === "regular") {
    const set = get("set").value, g = get("group").value;
    groups = [g];
    order = get("order").value;
    title = `${op.label} · ${set.label} · ${g.label}${order === "mixed" ? " · Mixed-Up" : ""}`;
  } else if (mode === "mixedGroup") {
    const set = get("set").value, gs = get("groups").value;
    groups = gs;
    order = "mixed";
    title = `${op.label} · ${set.label} · Mixed ${gs.map((g) => g.letter).join(", ")}`;
  } else {
    const sets = get("sets").value;
    groups = sets.flatMap((s) => s.groups);
    order = "mixed";
    title = `${op.label} · Mixed Sets ${sets.map((s) => s.n).join(", ")}`;
  }

  const seen = new Map();
  for (const g of groups) for (const f of factsFor(g)) if (!seen.has(f.prompt)) seen.set(f.prompt, f);

  return {
    facts: [...seen.values()], order, title,
    timeMs: get("time").value.ms, timeLabel: get("time").label, study: get("study").value,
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
    case "welcome": return renderWelcome();
    case "menu": return renderMenu();
    case "ready": return renderReady();
    case "study": return renderStudy();
    case "drill": return renderDrillShell();
    case "summary": return renderSummary();
    case "report": return renderReport();
  }
}

function playerLabel() {
  return state.cls ? `${state.name} (${state.cls})` : state.name;
}

function renderCrumbs() {
  [playerLabel(), ...state.choices.map((c) => c.label)].forEach((text, j) => {
    if (j) crumbsEl.append(h("span", { class: "crumb-sep" }, "›"));
    crumbsEl.append(h("button", { class: "crumb", type: "button", onclick: () => crumbClick(j) }, text));
  });
}

function renderWelcome() {
  const saved = loadPlayer();
  const nameIn = h("input", { class: "field", placeholder: "Name", maxlength: "40", autocomplete: "off", value: state.name || saved.name || "" });
  const clsIn = h("input", { class: "field", placeholder: "Class name (optional)", maxlength: "40", autocomplete: "off", value: state.cls || saved.cls || "" });

  const start = () => {
    const name = nameIn.value.trim();
    if (!name) { nameIn.classList.add("error"); nameIn.focus(); return; }
    state.name = name;
    state.cls = clsIn.value.trim();
    savePlayer();
    state.screen = "menu";
    state.choices = [];
    resetMenu();
    render();
  };
  for (const input of [nameIn, clsIn]) {
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") start(); });
    input.addEventListener("input", () => input.classList.remove("error"));
  }

  view.replaceChildren(
    h("div", { class: "card" },
      h("div", { class: "card-head" }, "Welcome to Math Facts"),
      h("div", { class: "card-body" }, nameIn, clsIn, h("button", { class: "btn", type: "button", onclick: start }, "Start"))),
  );
  nameIn.focus();
}

function renderMenu() {
  const step = getStep();
  if (!step) { state.screen = "ready"; render(); return; }

  const rows = menuRows(step);
  state.highlight = Math.min(state.highlight, rows.length - 1);

  const list = h("ul", { class: "menu", role: "listbox" });
  rows.forEach((row, idx) => {
    let left;
    if (row.type === "all") {
      left = [h("span", { class: "box" + (state.multi.size === step.items.length ? " on" : "") }, state.multi.size === step.items.length ? "✓" : ""), "Select all"];
    } else if (row.type === "continue") {
      left = ["Continue"];
    } else {
      const parts = [];
      if (step.multi) parts.push(h("span", { class: "box" + (state.multi.has(row.idx) ? " on" : "") }, state.multi.has(row.idx) ? "✓" : ""));
      parts.push(row.item.label);
      if (row.item.note) parts.push(h("span", { class: "note" }, row.item.note));
      left = parts;
    }
    list.append(h("li", {
      class: "menu-item" + (row.type === "continue" ? " is-continue" : "") + (idx === state.highlight ? " is-active" : ""),
      role: "option",
      onmouseenter: () => setHighlight(idx),
      onclick: () => activateRow(idx),
    }, h("span", { class: "menu-left" }, left), h("span", { class: "arrow" }, "→")));
  });

  view.replaceChildren(
    h("div", { class: "card" },
      h("div", { class: "card-head" }, step.title),
      list,
      step.multi ? h("div", { class: "card-hint" + (state.multiWarn ? " warn" : "") }, state.multiWarn ? "Pick at least one." : "Space or click to select, then Continue.") : null),
  );
  const active = list.children[state.highlight];
  if (active) active.scrollIntoView({ block: "nearest" });
}

function renderReady() {
  view.replaceChildren(
    h("div", { class: "card" },
      h("div", { class: "card-head" }, "Drilling is about to begin!"),
      h("div", { class: "card-body center" },
        h("p", {}, "Hit Enter to start."),
        h("p", {}, "Hit Back to exit."),
        h("button", { class: "btn", type: "button", onclick: begin }, "Begin"))),
  );
}

function exitButton() {
  return h("button", { class: "exit-btn", type: "button", onclick: exitToReady }, "‹ Exit");
}

function equation(promptText, slotText) {
  return h("div", { class: "equation" }, h("span", { id: "prompt" }, promptText), h("span", { class: "slot", id: "typed" }, slotText));
}

function infoPanel(head, hint, onclick, extra = {}) {
  return h("div", { class: "panel " + (extra.cls || ""), onclick },
    h("div", { class: "panel-head" }, head),
    h("div", { class: "panel-body" },
      extra.fact ? h("div", { class: "panel-fact" }, extra.fact) : null,
      h("div", { class: "panel-hint" }, hint)));
}

function renderStudy() {
  const { facts, i } = state.study;
  const f = facts[i];
  view.replaceChildren(
    exitButton(),
    equation(`${f.prompt} =`, f.answer),
    h("div", { class: "overlay" }, infoPanel(`Fact ${i + 1} of ${facts.length}`, "Press Enter for the next fact", nextStudy, { cls: "info" })),
  );
}

function renderDrillShell() {
  view.replaceChildren(exitButton(), equation("", ""), h("div", { class: "overlay", id: "overlay" }));
}

function renderSummary() {
  const r = state.last;
  const rows = [
    ["Facts", r.total], ["Right the first time", r.firstTry],
    ["Wrong numbers", r.wrong], ["Out of time", r.timeouts], ["Total time", formatMs(r.ms)],
  ];
  view.replaceChildren(
    h("div", { class: "card" },
      h("div", { class: "card-head" }, "Drill complete!"),
      h("div", { class: "card-body center" },
        h("div", { class: "score" }, `${r.firstTry} of ${r.total}`, h("small", {}, "right the first time")),
        h("div", { class: "stats" }, rows.map(([k, v]) => h("div", { class: "stat" }, k, h("b", {}, String(v))))),
        r.missed.length ? h("div", { class: "missed" }, h("h4", {}, "Facts to practice"), r.missed.map((t) => h("div", {}, t))) : null),
      h("div", { class: "card-foot" },
        h("button", { class: "btn", type: "button", onclick: startDrill }, "Drill again"),
        h("button", { class: "btn ghost", type: "button", onclick: backToMenu }, "Menu"))),
  );
}

function renderReport() {
  const items = [...state.reports].reverse().map((r) =>
    h("div", { class: "report-item" },
      h("div", { class: "report-title" }, r.title),
      h("div", { class: "report-meta" },
        `${formatClock(r.when)} · ${r.timeLabel} · ${r.firstTry} of ${r.total} first try · ${r.wrong} wrong · ${r.timeouts} out of time · ${formatMs(r.ms)}`)));
  view.replaceChildren(
    h("div", { class: "card" },
      h("div", { class: "card-head" }, `Report · ${playerLabel()}`),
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
  if (state.cfg.study) {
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
  if (state.study.i >= state.study.facts.length) { startDrill(); return; }
  render();
}

function startDrill() {
  const cfg = state.cfg;
  const queue = cfg.facts.map((f) => ({ ...f, missed: false }));
  if (cfg.order === "mixed") shuffle(queue);
  state.drill = {
    cfg, all: queue.slice(), queue, phase: "idle", token: ++state.drillToken,
    firstTry: 0, wrong: 0, timeouts: 0, startedAt: performance.now(),
  };
  state.screen = "drill";
  render();
  askNext();
}

function askNext() {
  const d = state.drill;
  if (!d) return;
  if (d.queue.length === 0) { finishDrill(); return; }
  const f = d.queue[0];
  d.phase = "asking";
  stage.dataset.phase = "asking";
  $("#prompt").textContent = `${f.prompt} =`;
  $("#typed").textContent = "";
  $("#overlay").replaceChildren();
  answerInput.value = "";
  answerInput.inputMode = f.kind === "frac" ? "text" : "decimal";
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
  $("#overlay").replaceChildren(
    infoPanel(title, "Press Enter to continue", continueAfterFeedback, { cls: kind === "timeout" ? "timeout" : "", fact: f.text }),
  );
}

// The missed fact stays at the front of the queue, so it comes right back.
function continueAfterFeedback() {
  const d = state.drill;
  if (d && d.phase === "feedback") askNext();
}

function finishDrill() {
  const d = state.drill;
  stopTimer();
  state.last = {
    title: d.cfg.title, timeLabel: d.cfg.timeLabel, when: Date.now(),
    total: d.all.length, firstTry: d.firstTry, wrong: d.wrong, timeouts: d.timeouts,
    ms: Math.round(performance.now() - d.startedAt),
    missed: d.all.filter((f) => f.missed).map((f) => f.text),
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
  const typed = (answerInput.value = answerInput.value.replace(/[^0-9./]/g, ""));
  $("#typed").textContent = typed;
  const result = evaluate(d.queue[0], typed);
  if (result === "correct") onCorrect();
  else if (result === "wrong") onFeedback("Wrong Number", "wrong");
});

/* ---------- Keyboard ---------- */

document.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (state.screen === "welcome") return;
  if (e.target instanceof HTMLButtonElement && (e.key === "Enter" || e.key === " ")) return;

  const back = e.key === "Escape" || e.key === "Backspace";

  switch (state.screen) {
    case "menu": {
      const step = getStep();
      if (!step) return;
      const n = menuRows(step).length;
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
