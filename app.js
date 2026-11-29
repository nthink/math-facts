// Populated from the start screen's range/exclude inputs in startQuiz().
let factorAValues = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
let factorBValues = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
let fractionDenoms = [5, 6, 8];

// Gamification: per-category benchmarks and session history persist in
// localStorage. Benchmark = the "Sigma" target; rank tiers scale off it so
// every category can have a difficulty-appropriate goal. Personal bests and
// the Overall Score are NOT stored separately — they're derived fresh from
// the history log every time, so deleting a history entry automatically
// removes its effect everywhere, as if that session never happened.
const BENCHMARKS_KEY = "mathFacts.benchmarks";
const HISTORY_KEY = "mathFacts.history";
const MAX_HISTORY = 200;
// Stale keys from before bests/scores were derived from history; cleared on
// load so no orphaned data lingers.
const LEGACY_KEYS = ["mathFacts.bests", "mathFacts.scores"];
const DEFAULT_BENCHMARKS = {
  multiplication: 30,
  division: 25,
  fractionToDecimal: 15,
  decimalToFraction: 15,
  mixed: 20,
};
const CATEGORY_LABELS = {
  multiplication: "Multiplication",
  division: "Division",
  fractionToDecimal: "Fraction → Decimal",
  decimalToFraction: "Decimal → Fraction",
  mixed: "Mixed",
};

function loadBenchmarks() {
  try {
    const raw = JSON.parse(localStorage.getItem(BENCHMARKS_KEY));
    return { ...DEFAULT_BENCHMARKS, ...raw };
  } catch {
    return { ...DEFAULT_BENCHMARKS };
  }
}

function saveBenchmark(cat, value) {
  const benchmarks = loadBenchmarks();
  benchmarks[cat] = value;
  localStorage.setItem(BENCHMARKS_KEY, JSON.stringify(benchmarks));
}

// Personal best for a category+time-limit, read straight from history.
function getBest(cat, minutes) {
  const entries = loadHistory().filter((h) => h.category === cat && h.minutes === minutes);
  if (entries.length === 0) return 0;
  return Math.max(...entries.map((e) => e.correct));
}

// Overall Score: a per-category rating that blends speed and accuracy,
// distinct from "personal best" (a single high score at one time limit).
// Each session's quality score folds into a running average, replayed in
// order from the history log — one bad or lucky run barely moves it, but
// consistent improvement over many sessions does. Rate-based
// (correct/minute), so it stays comparable across different time limits.
const SCORE_EMA_ALPHA = 0.3;

function computeSessionScore({ correct, missed, helped, minutes }) {
  const totalProblems = correct + helped;
  if (totalProblems === 0 || minutes <= 0) return 0;
  const accuracy = correct / totalProblems;
  const cleanliness = 1 - (missed / totalProblems) * 0.5;
  const speed = correct / minutes;
  return speed * accuracy * cleanliness;
}

// Replays every logged session for a category (in chronological order,
// since history is stored in the order sessions were played) to fold a
// fresh EMA. Deleting an entry naturally changes this on the next call.
function getOverallScore(cat) {
  const entries = loadHistory().filter((h) => h.category === cat);
  if (entries.length === 0) return null;
  let score = null;
  for (const entry of entries) {
    const sessionScore = computeSessionScore({
      correct: entry.correct,
      missed: entry.missed || 0,
      helped: entry.helped || 0,
      minutes: entry.minutes,
    });
    score = score == null ? sessionScore : SCORE_EMA_ALPHA * sessionScore + (1 - SCORE_EMA_ALPHA) * score;
  }
  return score;
}

function makeHistoryId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadHistory() {
  let history;
  try {
    history = JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch {
    history = [];
  }
  // Entries saved before per-entry deletion was added have no id — assign
  // one now so deletion works on old data too.
  let migrated = false;
  for (const entry of history) {
    if (!entry.id) {
      entry.id = makeHistoryId();
      migrated = true;
    }
  }
  if (migrated) localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  return history;
}

function logHistoryEntry(entry) {
  const history = loadHistory();
  history.push({ id: makeHistoryId(), ...entry });
  if (history.length > MAX_HISTORY) history.splice(0, history.length - MAX_HISTORY);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

function deleteHistoryEntry(id) {
  const history = loadHistory().filter((h) => h.id !== id);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

function dateString(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Consecutive calendar days with at least one logged session, counting
// backward from today. Still "alive" if today has no session yet but
// yesterday did; broken if neither does.
function computeDayStreak(history) {
  const days = new Set(history.map((h) => h.date));
  const cursor = new Date();
  if (!days.has(dateString(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!days.has(dateString(cursor))) return 0;
  }
  let streak = 0;
  while (days.has(dateString(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

// `tier` keys are kept stable (not renamed to match the display labels)
// since they're already saved on old history entries and used as CSS
// classes/color variable names — only `label`/`emoji` are user-facing.
const RANK_TIERS = [
  { tier: "aura", label: "Expert", emoji: "✨", ratio: 1.3 },
  { tier: "sigma", label: "Advanced", emoji: "🔥", ratio: 1.0 },
  { tier: "mid", label: "Intermediate", emoji: "⚡", ratio: 0.75 },
  { tier: "newb", label: "Beginner", emoji: "🌱", ratio: 0.5 },
];
// The tier-progress bar's full width represents this many correct answers
// at minimum, even for low-benchmark categories, so there's always visible
// room to grow past Expert. Scales up further for higher benchmarks.
const TIER_PROGRESS_MIN_SCALE = 100;
const TIER_PROGRESS_SCALE_MULTIPLIER = 1.5;

function getRank(correct, benchmark) {
  const ratio = benchmark > 0 ? correct / benchmark : 0;
  for (const rank of RANK_TIERS) {
    if (ratio >= rank.ratio) return rank;
  }
  return null;
}

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function randomFrom(values) {
  return values[randInt(0, values.length - 1)];
}

function randomFraction() {
  const denom = randomFrom(fractionDenoms);
  const numer = randInt(1, denom - 1);
  return { numer, denom };
}

// Parses a comma/space separated list of numbers, e.g. "7, 9" -> Set{7,9}.
function parseExcludeList(text) {
  return new Set(
    text
      .split(/[\s,]+/)
      .map((part) => Number(part))
      .filter((n) => !Number.isNaN(n))
  );
}

function buildRange(min, max, exclude) {
  const values = [];
  for (let n = min; n <= max; n++) {
    if (!exclude.has(n)) values.push(n);
  }
  return values;
}

function fractionToDecimalString(numer, denom) {
  const rounded = Math.round((numer / denom) * 1000) / 1000;
  return String(rounded);
}

// Each generator returns { prompt, answer, hint }. `answer` is always the
// exact string the user must type; comparison is plain string equality.
const problemTypes = {
  multiplication() {
    const a = randomFrom(factorAValues);
    const b = randomFrom(factorBValues);
    return { prompt: `${a} × ${b}`, answer: String(a * b), hint: "" };
  },
  division() {
    // "First number" plays the multiplier in multiplication and the divisor
    // here, so limiting it the same way (e.g. to 1) practices the matching
    // fact family in both categories.
    const divisor = randomFrom(factorAValues);
    const quotient = randomFrom(factorBValues);
    const dividend = divisor * quotient;
    return {
      prompt: `${dividend} ÷ ${divisor}`,
      answer: String(quotient),
      hint: "",
    };
  },
  fractionToDecimal() {
    const { numer, denom } = randomFraction();
    return {
      prompt: `${numer}/${denom}`,
      answer: fractionToDecimalString(numer, denom),
      hint: "as a decimal",
    };
  },
  decimalToFraction() {
    const { numer, denom } = randomFraction();
    return {
      prompt: fractionToDecimalString(numer, denom),
      answer: `${numer}/${denom}`,
      hint: "as a fraction, e.g. 3/5",
    };
  },
};

const categoryTypes = {
  multiplication: ["multiplication"],
  division: ["division"],
  fractionToDecimal: ["fractionToDecimal"],
  decimalToFraction: ["decimalToFraction"],
  mixed: ["multiplication", "division", "fractionToDecimal", "decimalToFraction"],
};

function generateProblem(category) {
  const types = categoryTypes[category];
  const type = types[randInt(0, types.length - 1)];
  return problemTypes[type]();
}

const CONFETTI_COLORS = ["#5b8cff", "#3ddc84", "#f0b429", "#ff5c5c", "#c084fc"];

function launchConfetti(count) {
  const layer = document.getElementById("confetti-layer");
  for (let i = 0; i < count; i++) {
    const piece = document.createElement("div");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.backgroundColor = randomFrom(CONFETTI_COLORS);
    piece.style.animationDuration = `${1.6 + Math.random() * 1.2}s`;
    piece.style.animationDelay = `${Math.random() * 0.4}s`;
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    piece.addEventListener("animationend", () => piece.remove());
    layer.appendChild(piece);
  }
}

const startScreen = document.getElementById("start-screen");
const quizScreen = document.getElementById("quiz-screen");
const resultsScreen = document.getElementById("results-screen");
const historyScreen = document.getElementById("history-screen");
const dayStreakEl = document.getElementById("day-streak");
const historyListEl = document.getElementById("history-list");

const cumulativeBarWrapEl = document.getElementById("cumulative-bar-wrap");
const cumulativeFillEl = document.getElementById("cumulative-fill");
const cumulativeLevelEl = document.getElementById("cumulative-level");
const cumulativeTotalEl = document.getElementById("cumulative-total");

const categorySelect = document.getElementById("category");
const timeLimitSelect = document.getElementById("time-limit");
const multRangeField = document.getElementById("mult-range-field");
const factorAMinInput = document.getElementById("factor-a-min");
const factorAMaxInput = document.getElementById("factor-a-max");
const factorBMinInput = document.getElementById("factor-b-min");
const factorBMaxInput = document.getElementById("factor-b-max");
const fractionRangeField = document.getElementById("fraction-range-field");
const denomMinInput = document.getElementById("denom-min");
const denomMaxInput = document.getElementById("denom-max");
const denomExcludeInput = document.getElementById("denom-exclude");
const benchmarkInput = document.getElementById("benchmark-input");
const bestLineEl = document.getElementById("best-line");
const scoreLineEl = document.getElementById("score-line");
const tierFillEl = document.getElementById("tier-fill");
const tierTicks = {
  newb: document.getElementById("tick-newb"),
  mid: document.getElementById("tick-mid"),
  sigma: document.getElementById("tick-sigma"),
  aura: document.getElementById("tick-aura"),
};
const tierCaptions = {
  newb: document.getElementById("cap-newb"),
  mid: document.getElementById("cap-mid"),
  sigma: document.getElementById("cap-sigma"),
  aura: document.getElementById("cap-aura"),
};
const thNewbEl = document.getElementById("th-newb");
const thMidEl = document.getElementById("th-mid");
const thSigmaEl = document.getElementById("th-sigma");
const thAuraEl = document.getElementById("th-aura");
const startBtn = document.getElementById("start-btn");
const retryBtn = document.getElementById("retry-btn");
const historyBtn = document.getElementById("history-btn");
const historyBackBtn = document.getElementById("history-back-btn");
const lockInToggle = document.getElementById("lock-in-toggle");

const timerEl = document.getElementById("timer");
const correctCountEl = document.getElementById("correct-count");
const streakBadgeEl = document.getElementById("streak-badge");
const paceEl = document.getElementById("pace-indicator");
const problemEl = document.getElementById("problem");
const hintEl = document.getElementById("hint");
const answerInput = document.getElementById("answer-input");

const helpBtn = document.getElementById("help-btn");

const resultCorrectEl = document.getElementById("result-correct");
const resultMissedEl = document.getElementById("result-missed");
const resultHelpedEl = document.getElementById("result-helped");
const resultBestEl = document.getElementById("result-best");
const resultScoreEl = document.getElementById("result-score");
const rankBadgeEl = document.getElementById("rank-badge");
const newBestBannerEl = document.getElementById("new-best-banner");

let category = "multiplication";
let currentProblem = null;
let correctCount = 0;
let missedCount = 0;
let streak = 0;
let totalDurationMs = 0;
let helpedCount = 0;
let quizActive = false;
let inputLocked = false;
let deadline = 0;
let timerHandle = null;

// A first-try-correct streak of BREAK_STREAK (and every multiple of it)
// earns a short breather. The countdown is frozen for the duration, so the
// break costs no quiz time.
const BREAK_STREAK = 15;
const BREAK_SECONDS = 5;
const breakOverlayEl = document.getElementById("break-overlay");
const breakCountEl = document.getElementById("break-count");
let onBreak = false;
let breakStartedAt = 0;
let breakHandle = null;

function formatCountdown(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function showScreen(screen) {
  for (const s of [startScreen, quizScreen, resultsScreen, historyScreen]) {
    s.classList.toggle("hidden", s !== screen);
  }
  cumulativeBarWrapEl.classList.toggle("showing", screen === startScreen);
}

function updateRangeFieldVisibility() {
  const selected = categorySelect.value;
  multRangeField.classList.toggle(
    "hidden",
    selected !== "multiplication" && selected !== "division" && selected !== "mixed"
  );
  fractionRangeField.classList.toggle(
    "hidden",
    selected !== "fractionToDecimal" && selected !== "decimalToFraction" && selected !== "mixed"
  );
}

function updateStartScreenStats() {
  const cat = categorySelect.value;
  const minutes = Number(timeLimitSelect.value);

  benchmarkInput.value = loadBenchmarks()[cat];

  const best = getBest(cat, minutes);
  bestLineEl.textContent = best
    ? `Personal best: ${best} correct`
    : "No runs yet — set the pace!";

  const score = getOverallScore(cat);
  scoreLineEl.textContent = score != null ? `Overall Score: ${score.toFixed(1)}` : "";

  updateTierProgress(best);
  updateCumulativeBar();
}

// Lifetime total across every category, summing every correct answer ever
// logged. Unlike the per-category Overall Score (an EMA that can drift up
// or down), this only grows as more correct answers pile up — deleting a
// history entry reduces it accordingly, same as everything else derived
// from history.
const CUMULATIVE_MAX = 10000;
const CUMULATIVE_LEVELS = 10;

function getCumulativeScore() {
  return loadHistory().reduce((sum, h) => sum + (h.correct || 0), 0);
}

function updateCumulativeBar() {
  const total = getCumulativeScore();
  const pct = Math.min(100, (total / CUMULATIVE_MAX) * 100);
  cumulativeFillEl.style.height = `${pct}%`;
  cumulativeTotalEl.textContent = total.toLocaleString();
  const level = Math.min(CUMULATIVE_LEVELS, Math.floor(total / (CUMULATIVE_MAX / CUMULATIVE_LEVELS)) + 1);
  cumulativeLevelEl.textContent = `Lv ${level}`;
}

function updateTierProgress(best) {
  const benchmark = Number(benchmarkInput.value) || DEFAULT_BENCHMARKS[categorySelect.value];
  const thresholds = { newb: benchmark * 0.5, mid: benchmark * 0.75, sigma: benchmark * 1.0, aura: benchmark * 1.3 };

  const scaleMax = Math.max(benchmark * TIER_PROGRESS_SCALE_MULTIPLIER, TIER_PROGRESS_MIN_SCALE);

  for (const tier of Object.keys(thresholds)) {
    const pct = Math.min(100, (thresholds[tier] / scaleMax) * 100);
    tierTicks[tier].style.left = `${pct}%`;
    tierCaptions[tier].style.left = `${pct}%`;
  }
  thNewbEl.textContent = Math.ceil(thresholds.newb);
  thMidEl.textContent = Math.ceil(thresholds.mid);
  thSigmaEl.textContent = Math.ceil(thresholds.sigma);
  thAuraEl.textContent = Math.ceil(thresholds.aura);

  const fillPct = scaleMax > 0 ? Math.min(100, (best / scaleMax) * 100) : 0;
  tierFillEl.style.width = `${fillPct}%`;

  const rank = getRank(best, benchmark);
  tierFillEl.style.background = rank ? `var(--${rank.tier})` : "var(--muted)";
}

function renderHistory() {
  const history = loadHistory();
  const streak = computeDayStreak(history);
  dayStreakEl.textContent =
    streak > 0 ? `🔥 ${streak} day streak` : "No active streak — play today to start one!";

  historyListEl.innerHTML = "";
  const recent = history.slice().reverse().slice(0, 20);
  if (recent.length === 0) {
    const empty = document.createElement("p");
    empty.className = "history-empty";
    empty.textContent = "No sessions yet.";
    historyListEl.appendChild(empty);
    return;
  }

  for (const entry of recent) {
    const rankInfo = RANK_TIERS.find((r) => r.tier === entry.rank);
    const row = document.createElement("div");
    row.className = "history-row";

    const top = document.createElement("div");
    top.className = "history-row-top";

    const date = document.createElement("span");
    date.className = "history-date";
    date.textContent = `${entry.date} · ${entry.minutes}m`;

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "history-delete";
    deleteBtn.type = "button";
    deleteBtn.textContent = "✕";
    deleteBtn.addEventListener("click", () => {
      deleteHistoryEntry(entry.id);
      renderHistory();
    });

    top.append(date, deleteBtn);

    const bottom = document.createElement("div");
    bottom.className = "history-row-bottom";

    const cat = document.createElement("span");
    cat.className = "history-cat";
    cat.textContent = CATEGORY_LABELS[entry.category] || entry.category;

    const score = document.createElement("span");
    score.className = "history-score";
    score.textContent = String(entry.correct);

    const rank = document.createElement("span");
    rank.className = "history-rank";
    rank.textContent = rankInfo ? rankInfo.emoji : "·";

    bottom.append(cat, score, rank);
    row.append(top, bottom);
    historyListEl.appendChild(row);
  }
}

function updateStreakDisplay() {
  if (streak < 3) {
    streakBadgeEl.className = "streak-badge hidden";
    streakBadgeEl.textContent = "";
    return;
  }
  const tier = streak >= 15 ? "streak-blaze" : streak >= 8 ? "streak-hot" : "streak-warm";
  streakBadgeEl.className = `streak-badge ${tier}`;
  streakBadgeEl.textContent = `🔥 ${streak}`;
}

const LOCK_IN_KEY = "mathFacts.lockIn";

function loadLockIn() {
  return localStorage.getItem(LOCK_IN_KEY) === "true";
}

function saveLockIn(value) {
  localStorage.setItem(LOCK_IN_KEY, String(value));
}

function startQuiz() {
  const newFactorAMin = Number(factorAMinInput.value);
  const newFactorAMax = Number(factorAMaxInput.value);
  const newFactorBMin = Number(factorBMinInput.value);
  const newFactorBMax = Number(factorBMaxInput.value);
  const newDenomMin = Number(denomMinInput.value);
  const newDenomMax = Number(denomMaxInput.value);
  const exclude = parseExcludeList(denomExcludeInput.value);
  const newFractionDenoms = buildRange(newDenomMin, newDenomMax, exclude);

  if (!newFactorAMin || !newFactorAMax || newFactorAMin > newFactorAMax) {
    alert("Enter a valid range for the first number (min at or below max).");
    return;
  }
  if (!newFactorBMin || !newFactorBMax || newFactorBMin > newFactorBMax) {
    alert("Enter a valid range for the second number (min at or below max).");
    return;
  }
  if (!newDenomMin || !newDenomMax || newDenomMin > newDenomMax) {
    alert("Enter a valid denominator range (min at or below max).");
    return;
  }
  if (newFractionDenoms.length === 0) {
    alert("The denominator range excludes every value in it — widen the range or the exclude list.");
    return;
  }

  factorAValues = buildRange(newFactorAMin, newFactorAMax, new Set());
  factorBValues = buildRange(newFactorBMin, newFactorBMax, new Set());
  fractionDenoms = newFractionDenoms;

  category = categorySelect.value;
  const minutes = Number(timeLimitSelect.value);
  const newBenchmark = Math.max(1, Number(benchmarkInput.value) || DEFAULT_BENCHMARKS[category]);
  saveBenchmark(category, newBenchmark);

  correctCount = 0;
  missedCount = 0;
  helpedCount = 0;
  streak = 0;
  quizActive = true;
  inputLocked = false;
  clearInterval(breakHandle);
  onBreak = false;
  breakOverlayEl.classList.add("hidden");

  correctCountEl.textContent = "0";
  updateStreakDisplay();
  paceEl.textContent = "";
  quizScreen.classList.toggle("quiz-screen-lock-in", lockInToggle.checked);
  showScreen(quizScreen);
  nextProblem();

  totalDurationMs = minutes * 60000;
  deadline = performance.now() + totalDurationMs;
  timerEl.textContent = formatCountdown(totalDurationMs);
  timerHandle = setInterval(tick, 100);
}

function startBreak() {
  onBreak = true;
  inputLocked = true;
  breakStartedAt = performance.now();
  answerInput.disabled = true;
  helpBtn.disabled = true;
  breakOverlayEl.querySelector(".break-title").textContent = `${streak} in a row! 🔥`;
  breakOverlayEl.classList.remove("hidden");

  let secondsLeft = BREAK_SECONDS;
  breakCountEl.textContent = String(secondsLeft);
  breakHandle = setInterval(() => {
    secondsLeft -= 1;
    if (secondsLeft > 0) {
      breakCountEl.textContent = String(secondsLeft);
      return;
    }
    endBreak();
  }, 1000);
}

function endBreak() {
  clearInterval(breakHandle);
  breakHandle = null;
  breakOverlayEl.classList.add("hidden");
  if (!onBreak) return;
  // Push the deadline out by however long the break lasted so it cost no time.
  deadline += performance.now() - breakStartedAt;
  onBreak = false;
  inputLocked = false;
  if (quizActive) nextProblem();
}

function tick() {
  if (onBreak) return;
  const remaining = deadline - performance.now();
  const elapsed = totalDurationMs - remaining;
  if (elapsed > 4000 && correctCount > 0) {
    const projected = Math.round((correctCount / elapsed) * totalDurationMs);
    paceEl.textContent = `On pace for ${projected}`;
  }
  if (remaining <= 0) {
    timerEl.textContent = "0:00";
    finishQuiz();
    return;
  }
  timerEl.textContent = formatCountdown(remaining);
}

// Fraction answers ("3/5") must match exactly. Numeric answers (ints and
// decimals) compare by value, so a leading zero can be omitted (".333"
// is accepted for "0.333").
function isCorrectAnswer(trimmed, answer) {
  if (answer.includes("/")) return trimmed === answer;
  if (trimmed === "") return false;
  const n = Number(trimmed);
  return !Number.isNaN(n) && n === Number(answer);
}

// Minimum characters expected before we're willing to flag an answer as
// wrong, accounting for a possibly-omitted leading zero on decimals.
function minAnswerLength(answer) {
  return answer.startsWith("0.") ? answer.length - 1 : answer.length;
}

function nextProblem() {
  currentProblem = generateProblem(category);
  currentProblem.missed = false;
  problemEl.textContent = currentProblem.prompt;
  hintEl.textContent = currentProblem.hint;
  answerInput.value = "";
  answerInput.className = "";
  answerInput.disabled = false;
  helpBtn.disabled = false;
  answerInput.focus();
}

function useHelp() {
  if (!quizActive || inputLocked) return;
  inputLocked = true;
  helpedCount += 1;
  streak = 0;
  updateStreakDisplay();
  answerInput.value = currentProblem.answer;
  answerInput.className = "helped";
  answerInput.disabled = true;
  helpBtn.disabled = true;
  setTimeout(() => {
    inputLocked = false;
    if (quizActive) nextProblem();
  }, 1000);
}

function handleInput() {
  if (!quizActive || inputLocked) return;
  const trimmed = answerInput.value.trim();

  if (isCorrectAnswer(trimmed, currentProblem.answer)) {
    correctCount += 1;
    correctCountEl.textContent = String(correctCount);
    streak = currentProblem.missed ? 0 : streak + 1;
    updateStreakDisplay();
    answerInput.classList.remove("incorrect");
    answerInput.classList.add("correct");
    if (streak > 0 && streak % BREAK_STREAK === 0) {
      // Lock immediately so nothing else can be typed during the short
      // "correct" flash before the break overlay appears.
      inputLocked = true;
      setTimeout(() => {
        if (quizActive) startBreak();
      }, 120);
      return;
    }
    setTimeout(() => {
      if (quizActive) nextProblem();
    }, 120);
    return;
  }

  if (trimmed !== "" && trimmed.length >= minAnswerLength(currentProblem.answer)) {
    if (!currentProblem.missed) {
      currentProblem.missed = true;
      missedCount += 1;
      streak = 0;
      updateStreakDisplay();
    }
    answerInput.classList.add("incorrect");
  } else {
    answerInput.classList.remove("incorrect");
  }
}

function finishQuiz() {
  quizActive = false;
  clearInterval(timerHandle);
  clearInterval(breakHandle);
  onBreak = false;
  breakOverlayEl.classList.add("hidden");
  answerInput.blur();
  resultCorrectEl.textContent = String(correctCount);
  resultMissedEl.textContent = String(missedCount);
  resultHelpedEl.textContent = String(helpedCount);

  const minutes = Number(timeLimitSelect.value);
  const previousBest = getBest(category, minutes);
  const isNewBest = correctCount > previousBest;
  resultBestEl.textContent = String(Math.max(correctCount, previousBest));

  const benchmark = loadBenchmarks()[category] || DEFAULT_BENCHMARKS[category];
  const rank = getRank(correctCount, benchmark);
  if (rank) {
    rankBadgeEl.textContent = `${rank.emoji} ${rank.label}`;
    rankBadgeEl.className = `rank-badge ${rank.tier}`;
  } else {
    rankBadgeEl.className = "rank-badge hidden";
  }

  newBestBannerEl.classList.toggle("hidden", !isNewBest);

  if (isNewBest || rank?.tier === "sigma" || rank?.tier === "aura") {
    launchConfetti(rank?.tier === "aura" ? 90 : 60);
  }

  logHistoryEntry({
    date: dateString(new Date()),
    category,
    minutes,
    correct: correctCount,
    missed: missedCount,
    helped: helpedCount,
    rank: rank ? rank.tier : null,
  });

  const overallScore = getOverallScore(category);
  resultScoreEl.textContent = overallScore != null ? overallScore.toFixed(1) : "0.0";

  showScreen(resultsScreen);
}

startBtn.addEventListener("click", startQuiz);
retryBtn.addEventListener("click", () => {
  updateStartScreenStats();
  showScreen(startScreen);
});
answerInput.addEventListener("input", handleInput);
helpBtn.addEventListener("click", useHelp);
historyBtn.addEventListener("click", () => {
  renderHistory();
  showScreen(historyScreen);
});
historyBackBtn.addEventListener("click", () => {
  updateStartScreenStats();
  showScreen(startScreen);
});
categorySelect.addEventListener("change", () => {
  updateRangeFieldVisibility();
  updateStartScreenStats();
});
timeLimitSelect.addEventListener("change", updateStartScreenStats);
benchmarkInput.addEventListener("change", () => {
  const value = Math.max(1, Number(benchmarkInput.value) || DEFAULT_BENCHMARKS[categorySelect.value]);
  benchmarkInput.value = value;
  saveBenchmark(categorySelect.value, value);
  updateStartScreenStats();
});
lockInToggle.addEventListener("change", () => saveLockIn(lockInToggle.checked));
for (const key of LEGACY_KEYS) localStorage.removeItem(key);
lockInToggle.checked = loadLockIn();
updateRangeFieldVisibility();
updateStartScreenStats();
showScreen(startScreen);
