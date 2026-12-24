// Pure helpers shared by admin and student pages (no network, testable in node).

export const SUBJECTS = ['physics', 'chemistry', 'mathematics', 'biology'];
// The current Class 10 chapters. Heredity and the other dropped chapters are not here on purpose.
export const CHAPTERS = {
  physics: ['Light - Reflection and Refraction', 'Human Eye and Colourful World', 'Electricity', 'Magnetic Effects of Electric Current'],
  chemistry: ['Chemical Reactions and Equations', 'Acids, Bases and Salts', 'Metals and Non-metals', 'Carbon and its Compounds'],
  mathematics: ['Real Numbers', 'Polynomials', 'Pair of Linear Equations', 'Quadratic Equations', 'Arithmetic Progressions', 'Triangles', 'Coordinate Geometry', 'Introduction to Trigonometry', 'Some Applications of Trigonometry', 'Circles', 'Areas Related to Circles', 'Surface Areas and Volumes', 'Statistics', 'Probability'],
  biology: ['Life Processes', 'Control and Coordination', 'How do Organisms Reproduce', 'Our Environment'],
};
// Difficulty bands from the bank itself (scores bunch low, so fixed thirds would leave "hard" empty): easy = lower third, hard = upper third
export function bandCuts(scores) {
  const s = scores.filter((x) => x != null).sort((a, b) => a - b);
  return s.length ? [s[Math.floor(s.length / 3)], s[Math.floor((2 * s.length) / 3)]] : [33, 66];
}
export const bandOf = (d, [lo, hi]) => (d == null ? '' : d <= lo ? 'easy' : d <= hi ? 'medium' : 'hard');
// key: [name, what she does, timing]
export const STRATEGIES = {
  subject: ['Subject by subject', 'One subject at a time. Move on when done. No going back.', 'Alerts every 30 min'],
  timebox: ['Time-boxed subjects', 'Equal time per subject. Done early? Move on. Then time to return to marked questions.', '100 min split + 20 min'],
  three_round: ['Three-round sweep', 'Easy questions first across the paper, then moderate, then hard.', '50 + 45 + 25 min'],
  two_pass: ['Strongest first + two-pass', 'You pick the subject order. Skip and mark in pass 1, return in pass 2.', '80 + 40 min'],
  free: ['Free mode', 'No guidance. The plain exam and the total timer.', 'Total timer only'],
};
export const stratName = (k) => STRATEGIES[k]?.[0] ?? k;

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Escape first, then turn sqrt(x), x^2, x^{-3}, H_2O into readable markup.
// x^23 and C_12 take the whole number; letters take one character. -> and <=> become arrows.
export const fmt = (s) =>
  esc(s)
    .replace(/sqrt\(([^()]*)\)/g, '√($1)')
    .replace(/&lt;=&gt;/g, '⇌').replace(/-&gt;/g, '→')
    .replace(/\^\{([^}]+)\}|\^(-?\d+(?:\.\d+)?|-?\w)/g, (_, a, b) => `<sup>${a ?? b}</sup>`)
    .replace(/_\{([^}]+)\}|_(\d+|\w)/g, (_, a, b) => `<sub>${a ?? b}</sub>`)
    .replace(/\n/g, '<br>');

// Minimal RFC-4180 CSV parser: quoted fields, "" escapes, newlines inside quotes.
export function parseCSV(t) {
  const rows = [];
  let r = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; }
      else c += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { r.push(c); c = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && t[i + 1] === '\n') i++;
      r.push(c); c = ''; rows.push(r); r = [];
    } else c += ch;
  }
  if (c || r.length) { r.push(c); rows.push(r); }
  return rows.filter((x) => x.some((v) => v.trim()));
}

export const CSV_HEADER = 'subject,chapter,question,option_a,option_b,option_c,option_d,correct,solution,marks,image';

export const cap = (s) => s[0].toUpperCase() + s.slice(1);
// Date and time; the year only when it is not this year
export const when = (d) => {
  const t = new Date(d), y = t.getFullYear() !== new Date().getFullYear();
  return t.toLocaleString([], { day: 'numeric', month: 'short', ...(y ? { year: 'numeric' } : {}), hour: 'numeric', minute: '2-digit' });
};
// Stat tile; the result hero passes cls '' to drop the card frame
export const stat = (k, v, sub = '', cls = 'card') => `<div class="${cls} stat"><span class="lbl">${k}</span><span class="v">${v} <span class="u">${sub}</span></span></div>`;

// Which stage of a strategy the clock is in. Stage lengths are written for a 120-minute paper
// and scale if the test has a different duration. Timebox splits 100 min across the subjects in the test.
export function phaseOf(strategy, elapsedMs, durationMs, order = SUBJECTS) {
  const m = (Math.max(0, Math.min(elapsedMs, durationMs)) / durationMs) * 120;
  const toMs = (min) => (min / 120) * durationMs;
  const stage = (cuts, labels, lock) => {
    let i = cuts.findIndex((c) => m < c);
    if (i < 0) i = cuts.length - 1;
    return { idx: i, label: labels[i], lock: lock ? lock(i) : null, endsInMs: toMs(cuts[i]) - elapsedMs, final: i === cuts.length - 1 };
  };
  if (strategy === 'timebox')
    return stage([...order.map((_, i) => ((i + 1) * 100) / order.length), 120], [...order.map((s) => `${cap(s)} box`), 'Review marked and skipped'], (i) => order[i] ?? null);
  if (strategy === 'three_round')
    return stage([50, 95, 120], ['Round 1: easy questions', 'Round 2: moderate questions', 'Round 3: hard questions and review']);
  if (strategy === 'two_pass') return stage([80, 120], ['Pass 1: answer, skip, mark', 'Pass 2: skipped and marked']);
  if (strategy === 'subject') {
    const idx = Math.min(3, Math.floor(m / 30));
    return { idx, label: idx ? `${idx * 30} min used` : 'One subject at a time', lock: null, endsInMs: Infinity, final: true };
  }
  return { idx: 0, label: 'Free mode', lock: null, endsInMs: Infinity, final: true };
}

// Rows -> { ok: [question objects], errors: ['Row 3: ...'] }
export function readQuestions(csvText) {
  const rows = parseCSV(csvText.replace(/^﻿/, ''));
  if (!rows.length) return { ok: [], errors: ['File is empty'], warnings: [] };
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (name) => head.indexOf(name);
  const need = ['subject', 'question', 'option_a', 'option_b', 'option_c', 'option_d', 'correct'];
  const missing = need.filter((n) => col(n) < 0);
  if (missing.length) return { ok: [], errors: ['Missing columns: ' + missing.join(', ')], warnings: [] };
  const ok = [], errors = [], warnings = [];
  rows.slice(1).forEach((r, i) => {
    const g = (n) => (col(n) < 0 ? '' : (r[col(n)] ?? '').trim());
    const line = i + 2;
    const subj = SUBJECTS.find((s) => s.startsWith(g('subject').toLowerCase().slice(0, 3)) && g('subject').length >= 3);
    const options = ['a', 'b', 'c', 'd'].map((x) => g('option_' + x));
    const k = g('correct').toUpperCase();
    const correct = 'ABCD'.includes(k) && k.length === 1 ? 'ABCD'.indexOf(k) : Number(k) >= 1 && Number(k) <= 4 ? Number(k) - 1 : -1;
    const marks = g('marks') ? Number(g('marks')) : 4;
    if (!subj) errors.push(`Row ${line}: unknown subject "${g('subject')}"`);
    else if (!g('question')) errors.push(`Row ${line}: empty question`);
    else if (options.some((o) => !o)) errors.push(`Row ${line}: all 4 options are needed`);
    else if (correct < 0) errors.push(`Row ${line}: correct must be A, B, C or D`);
    else if (!Number.isFinite(marks) || marks <= 0) errors.push(`Row ${line}: bad marks`);
    else {
      ok.push({ row: line, subject: subj, chapter: g('chapter'), body: g('question'), options, marks, correct, solution: g('solution'), image: g('image') });
      if (!g('chapter')) warnings.push(`Row ${line}: no chapter (weak-chapter tracking needs it)`);
      if (new Set(options.map((o) => o.toLowerCase())).size < 4) warnings.push(`Row ${line}: two options are the same`);
    }
  });
  return { ok, errors, warnings };
}

/* ---------- exam palette ---------- */

// Exam-style palette states. AM = answered and marked: it is still scored.
export const STATE = { V: 'Not visited', S: 'Not answered', A: 'Answered', M: 'Marked, no answer', AM: 'Answered and marked' };
export const qStatus = (id, answers, marked, visited) => {
  const a = answers[id] != null, m = marked.includes(id);
  return a && m ? 'AM' : m ? 'M' : a ? 'A' : visited.includes(id) ? 'S' : 'V';
};
// Per subject counts for the submit summary: { subject: { A, AM, M, S, V } }
export function stateCounts(qs, answers, marked, visited) {
  const out = {};
  for (const q of qs) {
    const e = (out[q.subject] ??= { A: 0, AM: 0, M: 0, S: 0, V: 0 });
    e[qStatus(q.id, answers, marked, visited)]++;
  }
  return out;
}

// One question's outcome with timing. target = seconds a question should take (paper time / questions).
// Fast wrong answers are likely careless or guessed; slow ones cost time other questions needed.
export function attemptKind(chosen, correct, secs, target) {
  if (chosen == null) return secs >= target ? 'skipped_late' : 'skipped';
  if (chosen === correct) return secs > 1.5 * target ? 'correct_slow' : 'correct';
  return secs < 0.3 * target ? 'wrong_fast' : secs > 1.5 * target ? 'wrong_slow' : 'wrong';
}
export const KIND = {
  correct: 'Correct in time', correct_slow: 'Correct but slow', wrong_fast: 'Wrong and rushed',
  wrong: 'Wrong', wrong_slow: 'Wrong after a long time', skipped: 'Skipped quickly', skipped_late: 'Skipped after a long time',
};

// Average marks from guessing among k options left, with +marks / -neg.
export const guessValue = (k, marks, neg) => Math.round(((marks - (k - 1) * neg) / k) * 100) / 100;

/* ---------- analytics (used by student Progress and admin Report) ---------- */

export const verdictOf = (chosen, correct) => (chosen == null ? 'S' : chosen === correct ? 'C' : 'W');
export const pct = (a) => (a.max ? Math.round((a.score / a.max) * 100) : 0);

// Per chapter, weakest first. Skipped counts as not right.
export function chapterStats(rows, minTotal = 2) {
  const m = new Map();
  for (const r of rows) {
    const chapter = r.chapter || 'No chapter', k = r.subject + '|' + chapter;
    const e = m.get(k) ?? { subject: r.subject, chapter, right: 0, wrong: 0, skipped: 0, total: 0 };
    const v = verdictOf(r.chosen, r.correct);
    e.total++;
    if (v === 'C') e.right++; else if (v === 'W') e.wrong++; else e.skipped++;
    m.set(k, e);
  }
  return [...m.values()].filter((e) => e.total >= minTotal).map((e) => ({ ...e, acc: e.right / e.total }))
    .sort((a, b) => a.acc - b.acc || b.total - a.total);
}

// Average score % per attempt strategy
export function strategyStats(attempts) {
  const m = {};
  for (const a of attempts) {
    const e = (m[a.strategy] ??= { strategy: a.strategy, n: 0, sum: 0, best: 0 });
    e.n++; e.sum += pct(a); e.best = Math.max(e.best, pct(a));
  }
  return Object.values(m).map((e) => ({ strategy: e.strategy, n: e.n, avg: Math.round(e.sum / e.n), best: e.best })).sort((a, b) => b.avg - a.avg);
}

// Per subject: right/wrong/skipped, accuracy on attempted, seconds spent
export function subjectStats(rows, attempts) {
  const times = new Map(attempts.map((a) => [a.id, a.times || {}]));
  return SUBJECTS.map((s) => {
    const l = rows.filter((r) => r.subject === s);
    const c = l.filter((r) => verdictOf(r.chosen, r.correct) === 'C').length;
    const w = l.filter((r) => verdictOf(r.chosen, r.correct) === 'W').length;
    const secs = l.reduce((x, r) => x + (times.get(r.attempt_id)?.[r.question_id] || 0), 0);
    return { subject: s, total: l.length, right: c, wrong: w, skipped: l.length - c - w, acc: c + w ? Math.round((c / (c + w)) * 100) : null, secs, perQ: l.length ? Math.round(secs / l.length) : 0 };
  });
}

// Questions whose latest result is not correct, minus ones she re-did correctly in practice since then.
// cleared: { questionId: msTimestamp }
export function mistakes(rows, cleared = {}) {
  const last = new Map();
  for (const r of rows) {
    const p = last.get(r.question_id);
    if (!p || r.submitted_at > p.submitted_at) last.set(r.question_id, r);
  }
  return [...last.values()].filter((r) => verdictOf(r.chosen, r.correct) !== 'C' && !(cleared[r.question_id] > Date.parse(r.submitted_at)));
}

// Weekly (or any period) report data
export function periodReport(attempts, rows, sinceMs) {
  const at = attempts.filter((a) => Date.parse(a.submitted_at) >= sinceMs);
  const ids = new Set(at.map((a) => a.id));
  const pr = rows.filter((r) => ids.has(r.attempt_id));
  const flags = { fullscreen_exit: 0, tab_hidden: 0 };
  at.forEach((a) => (a.flags || []).forEach((f) => { if (f.type in flags) flags[f.type]++; }));
  const subs = subjectStats(pr, at).filter((s) => s.total);
  const pcts = at.map(pct);
  return {
    attempts: at, tests: at.length, avg: at.length ? Math.round(pcts.reduce((x, y) => x + y, 0) / at.length) : null,
    best: at.length ? Math.max(...pcts) : null, flags, subjects: subs,
    strongest: [...subs].filter((s) => s.acc != null).sort((a, b) => b.acc - a.acc)[0] ?? null,
    weakest: [...subs].filter((s) => s.acc != null).sort((a, b) => a.acc - b.acc)[0] ?? null,
    weak: chapterStats(pr, 2).slice(0, 5), strategies: strategyStats(at),
  };
}

// Small line chart as an SVG string. points: [{ label, value }] with value 0-100. Styled by .trend in style.css.
// w: viewBox width; use a wider one for full-width cards so labels stay the same size
// fit: scale the y axis to the scores shown instead of 0-100, so small changes are visible
export function trendSvg(points, w = 560, fit = false) {
  const h = fit ? 130 : 150;
  if (points.length < 2) return `<p class="muted">The trend appears after 2 tests.${points.length ? ` So far: ${points[0].value}%.` : ''}</p>`;
  const vs = points.map((p) => p.value), lo = fit ? Math.max(0, Math.min(...vs) - 10) : 0, hi = fit ? Math.min(100, Math.max(...vs) + 5) : 100;
  const L = 24, R = 24, T = 22, B = 28, x = (i) => L + (i * (w - L - R)) / (points.length - 1), y = (v) => T + ((hi - v) / (hi - lo || 1)) * (h - T - B);
  return `<svg class="trend${fit ? ' fit' : ''}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Score trend: ${esc(points.map((p) => `${p.label} ${p.value}%`).join(', '))}">
    <line class="axis" x1="${L}" y1="${y(lo)}" x2="${w - R}" y2="${y(lo)}"/>
    <polyline class="line" points="${points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')}"/>
    ${points.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.value)}" r="5"/><text class="val" x="${x(i)}" y="${y(p.value) - 10}" text-anchor="middle">${p.value}%</text><text class="x" x="${x(i)}" y="${h - 8}" text-anchor="middle">${esc(p.label)}</text>`).join('')}</svg>`;
}

// Stock-style area chart: smooth line, soft fill, light grid, last point called out
let areaN = 0;
export function areaSvg(points, w = 360, h = 170) {
  if (points.length < 2) return `<p class="muted">The trend appears after 2 tests.${points.length ? ` So far: ${points[0].value}%.` : ''}</p>`;
  const vs = points.map((p) => p.value), lo = Math.max(0, Math.floor((Math.min(...vs) - 8) / 10) * 10), hi = Math.min(100, Math.ceil((Math.max(...vs) + 4) / 10) * 10);
  const L = 34, R = 16, T = 22, B = 24, x = (i) => L + (i * (w - L - R)) / (points.length - 1), y = (v) => T + ((hi - v) / (hi - lo || 1)) * (h - T - B);
  const id = `ag${++areaN}`, P = points.map((p, i) => [x(i), y(p.value)]);
  const line = P.map(([px, py], i) => (i ? `C${(P[i - 1][0] + px) / 2},${P[i - 1][1]} ${(P[i - 1][0] + px) / 2},${py} ${px},${py}` : `M${px},${py}`)).join(' ');
  const ticks = [lo, (lo + hi) / 2, hi], step = Math.ceil(points.length / 5), [lx, ly] = P.at(-1);
  return `<svg class="area" viewBox="0 0 ${w} ${h}" role="img" aria-label="Score trend: ${esc(points.map((p) => `${p.label} ${p.value}%`).join(', '))}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1E4ED8" stop-opacity=".28"/><stop offset="1" stop-color="#1E4ED8" stop-opacity="0"/></linearGradient></defs>
    ${ticks.map((t) => `<line class="gr" x1="${L}" x2="${w - R}" y1="${y(t)}" y2="${y(t)}"/><text class="yl" x="${L - 6}" y="${y(t) + 4}" text-anchor="end">${t}%</text>`).join('')}
    <path d="${line} L${lx},${h - B} L${P[0][0]},${h - B} Z" fill="url(#${id})"/>
    <path class="ln" d="${line}"/>
    ${points.map((p, i) => (i % step === 0 || i === points.length - 1 ? `<text class="xl" x="${x(i)}" y="${h - 6}" text-anchor="${i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}">${esc(p.label)}</text>` : '')).join('')}
    <line class="gr" x1="${lx}" x2="${lx}" y1="${ly}" y2="${h - B}" stroke-dasharray="3 3"/>
    <circle class="dot" cx="${lx}" cy="${ly}" r="5"/>
    <text class="tag" x="${lx}" y="${ly - 11}" text-anchor="end">${points.at(-1).value}%</text></svg>`;
}

// Paper difficulty label (avg question difficulty, 1-100)
export const diffLabel = (d) => { const v = Math.round(d); return v <= 20 ? 'Easy' : v <= 40 ? 'Low-medium' : v <= 60 ? 'Medium' : 'Hard'; };

// Two smooth lines over tests: marks (left axis) and rating (right axis), each axis fitted to the data with padding
// (marks ±30, rating ±12, kept inside 0-240 / 0-100). A faint drop line ties every test to its date; dates are rotated.
// Each test gets a full-height tap column (.hit) so the nearest test is always the one picked. points: {label, marks, rating}
export function fitRange(vs, pad, unit, max) { // [lo, hi] with 4 round steps between them
  const a = Math.max(0, Math.min(...vs) - pad), b = Math.min(max, Math.max(...vs) + pad);
  let lo = Math.floor(a / unit) * unit;
  const step = [5, 10, 15, 20, 25, 30, 40, 50, 60].find((s) => s >= (b - lo) / 4 && s % (unit === 10 ? 10 : 5) === 0) ?? 60;
  const c = Math.max(0, Math.floor(((a + b) / 2 - 2 * step) / unit) * unit); // centre the data when the round steps leave slack
  if (c <= a && c + 4 * step >= b) lo = c;
  let hi = lo + 4 * step;
  if (hi > max) { hi = max; lo = Math.max(0, max - 4 * step); }
  return [lo, hi];
}
let dualN = 0;
export function dualSvg(points, w = 360, h = 230) {
  const L = 34, R = 40, T = 14, B = 52, n = points.length, cw = n < 2 ? w - L - R : (w - L - R) / (n - 1), id = `dg${++dualN}`;
  const x = (i) => (n < 2 ? (L + w - R) / 2 : L + i * cw), base = h - B, yy = (f) => T + (1 - f) * (base - T);
  const [mlo, mhi] = fitRange(points.map((p) => p.marks), 30, 10, 240), [rlo, rhi] = fitRange(points.map((p) => p.rating), 12, 5, 100);
  const my = (p) => yy((Math.min(mhi, Math.max(mlo, p.marks)) - mlo) / (mhi - mlo || 1)), ry = (p) => yy((Math.min(rhi, Math.max(rlo, p.rating)) - rlo) / (rhi - rlo || 1));
  const curve = (f) => { const P = points.map((p, i) => [x(i), f(p)]); return P.map(([px, py], i) => (i ? `C${(P[i - 1][0] + px) / 2},${P[i - 1][1]} ${(P[i - 1][0] + px) / 2},${py} ${px},${py}` : `M${px},${py}`)).join(' '); };
  const area = (f, c) => `<path d="${curve(f)} L${x(n - 1)},${base} L${x(0)},${base} Z" fill="url(#${id}${c})"/>`;
  const grad = (c, col) => `<linearGradient id="${id}${c}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="${c === 'm' ? .16 : .12}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient>`;
  const fs = [0, .25, .5, .75, 1];
  return `<svg class="area dual" viewBox="0 0 ${w} ${h}" role="img" aria-label="Marks and rating by test: ${esc(points.map((p) => `${p.title ?? p.label} marks ${p.marks}, rating ${Math.round(p.rating)}`).join('; '))}">
    <defs>${grad('m', '#1E4ED8')}${grad('r', '#D97706')}</defs>
    ${fs.map((f) => `<line class="gr" x1="${L}" x2="${w - R}" y1="${yy(f)}" y2="${yy(f)}"/><text class="yl" x="${L - 6}" y="${yy(f) + 4}" text-anchor="end">${Math.round(mlo + f * (mhi - mlo))}</text><text class="yl yr" x="${w - 6}" y="${yy(f) + 4}" text-anchor="end">${Math.round(rlo + f * (rhi - rlo))}</text>`).join('')}
    ${points.map((p, i) => `<line class="drop" x1="${x(i)}" x2="${x(i)}" y1="${Math.min(my(p), ry(p))}" y2="${base}"/>`).join('')}
    <line class="guide" x1="0" x2="0" y1="${T}" y2="${base}" visibility="hidden"/>
    ${n > 1 ? `${area(my, 'm')}${area(ry, 'r')}<path class="ln" d="${curve(my)}"/><path class="ln r" d="${curve(ry)}"/>` : ''}
    ${points.map((p, i) => `<circle class="dot" cx="${x(i)}" cy="${my(p)}" r="4"/><circle class="dot r" cx="${x(i)}" cy="${ry(p)}" r="4"/>`).join('')}
    ${points.map((p, i) => `<text class="xl" transform="rotate(-90 ${x(i) + 3.5} ${base + 8})" x="${x(i) + 3.5}" y="${base + 8}" text-anchor="end">${esc(p.label)}</text>`).join('')}
    ${points.map((p, i) => `<rect class="hit" data-i="${i}" data-x="${x(i)}" x="${n < 2 ? L : Math.max(L - 8, x(i) - cw / 2)}" y="0" width="${n < 2 ? w - L - R : Math.min(cw, x(i) - Math.max(L - 8, x(i) - cw / 2) + cw / 2)}" height="${h}"/>`).join('')}</svg>`;
}

// Seconds as m:ss
export const mmss = (sec) => { const s = Math.max(0, Math.round(sec || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
// 1 switch, 2 switches
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// Column chart as an SVG string. values: counts per column, labels: text under each column.
export function barsSvg(values, labels) {
  const w = 560, h = 130, T = 18, B = 22, bw = w / values.length, max = Math.max(1, ...values), y = (v) => T + (1 - v / max) * (h - T - B);
  return `<svg class="bars" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(values.map((v, i) => `${labels[i]}: ${v}`).join(', '))}">
    ${values.map((v, i) => `<rect class="${v ? '' : 'z'}" x="${i * bw + 5}" y="${v ? y(v) : h - B - 3}" width="${bw - 10}" height="${v ? h - B - y(v) : 3}" rx="3"/>${v ? `<text class="val" x="${i * bw + bw / 2}" y="${y(v) - 5}" text-anchor="middle">${v}</text>` : ''}<text class="x" x="${i * bw + bw / 2}" y="${h - 6}" text-anchor="middle">${esc(labels[i])}</text>`).join('')}</svg>`;
}

/* ---------- window, time boxes, OMR ---------- */

// When she can start. lastStart: latest start that still ends inside the window (2 min grace, as on the server).
export function windowOf(t, nowMs) {
  const start = Date.parse(t.start_at), end = t.end_at ? Date.parse(t.end_at) : null;
  const lastStart = end == null ? null : end - t.duration_min * 60000;
  return { start, end, lastStart, closed: lastStart != null && nowMs > lastStart + 120000 };
}

// The subject a time box holds her in: the scheduled one, or a later one if she finished early. null = all open.
export const boxSubject = (lock, order, done) => (lock ? order.slice(Math.max(0, order.indexOf(lock))).find((s) => !done.includes(s)) ?? null : null);

// OMR transfer sheet: paper numbers in columns of at most `rows`; a new column starts with each subject
export function omrColumns(qs, rows = 15) {
  const cols = [];
  qs.forEach((q, i) => {
    const c = cols.at(-1);
    if (!c || c.subject !== q.subject || c.items.length >= rows) cols.push({ subject: q.subject, items: [] });
    cols.at(-1).items.push({ n: i + 1, q });
  });
  return cols;
}

// Auto-pick one subject's questions for a target difficulty.
// pool: [{ id, chapter, d, used, rank }] (used = in another test; rank orders reused ones, lower first). counts: { chapter: n }.
// Only target ±8; aims for 40% lower third, 35% middle, 25% upper, then swaps within a chapter until the average is within ±1 (aims for ±0.5).
export function pickSubject({ pool, counts, target: T, reuse = false, rnd = Math.random }) {
  const W = 8, lo = T - W, inWin = (q) => q.d != null && q.d >= lo && q.d <= T + W, third = (q) => Math.min(2, Math.floor(((q.d - lo) * 3) / (2 * W)));
  const shuf = (a) => a.map((q) => [rnd(), q]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const n = Object.values(counts).reduce((a, b) => a + b, 0), quota = [Math.round(n * 0.4), Math.round(n * 0.35)];
  quota.push(n - quota[0] - quota[1]);
  const fresh = shuf(pool.filter((q) => !q.used && inWin(q))), old = pool.filter((q) => q.used && inWin(q)).sort((a, b) => a.rank - b.rank);
  const picked = [], short = [];
  for (const [ch, need] of shuf(Object.entries(counts))) {
    let left = fresh.filter((q) => q.chapter === ch);
    for (let k = 0; k < need; k++) {
      const q = [0, 1, 2].sort((a, b) => quota[b] - quota[a]).map((t) => left.find((x) => third(x) === t)).find(Boolean);
      if (!q) {
        const more = reuse ? old.filter((x) => x.chapter === ch).slice(0, need - k) : [];
        picked.push(...more); if (need - k - more.length) short.push([ch, need - k - more.length]); break;
      }
      quota[third(q)]--; picked.push(q); left = left.filter((x) => x !== q);
    }
  }
  const m = picked.length, sum = () => picked.reduce((a, q) => a + q.d, 0);
  for (let it = 0; it < 300 && m; it++) { // swap toward the target until within ±0.5 if the bank allows (±1 is the hard limit); among swaps that land there, pick at random
    const gap = sum() - T * m; if (Math.abs(gap) <= m / 2) break;
    const opts = [];
    picked.forEach((q, i) => fresh.forEach((c) => { if (c.chapter === q.chapter && !picked.includes(c)) { const g = Math.abs(gap - q.d + c.d); if (g < Math.abs(gap)) opts.push([g, i, c]); } }));
    if (!opts.length) break;
    const near = opts.filter((o) => o[0] <= m / 2), ok = near.length ? near : opts.filter((o) => o[0] <= m), [, i, c] = ok.length ? ok[Math.floor(rnd() * ok.length)] : opts.sort((a, b) => a[0] - b[0])[0];
    picked[i] = c;
  }
  return { ids: picked.map((q) => q.id), reused: picked.filter((q) => q.used).map((q) => q.id), avg: m ? sum() / m : null, short };
}

// One-off: 12 papers from what she got wrong or left (latest attempt counts). Papers 1-6: wrong spread evenly,
// topped up to 15 per subject with left ones nearest difficulty 17-19. Then the remaining left ones, max 60 a paper.
export function planPapers({ qs, uses, attempts, rnd = Math.random }) {
  const byTest = new Map(), last = new Map();
  uses.forEach((u) => byTest.set(u.test_id, [...(byTest.get(u.test_id) ?? []), u.question_id]));
  const key = new Map(qs.map((q) => [q.id, q.correct]));
  attempts.forEach((a) => (byTest.get(a.test_id) ?? []).forEach((id) => {
    const ch = a.answers?.[id];
    last.set(id, ch == null ? 'left' : ch === key.get(id) ? 'right' : 'wrong');
  }));
  const shuf = (a) => a.map((q) => [rnd(), q]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const far = (q) => (q.difficulty == null ? 1e9 : Math.max(0, 17 - q.difficulty, q.difficulty - 19));
  const papers = Array.from({ length: 6 }, () => []), rest = [], stats = { wrong: 0, left: 0, inBand: 0, outBand: 0 };
  SUBJECTS.forEach((s) => {
    const mine = qs.filter((q) => q.subject === s);
    const wrong = shuf(mine.filter((q) => last.get(q.id) === 'wrong'));
    const left = shuf(mine.filter((q) => last.get(q.id) === 'left')).sort((a, b) => far(a) - far(b));
    stats.wrong += wrong.length; stats.left += left.length;
    papers.forEach((p, i) => {
      const w = wrong.filter((_, k) => k % 6 === i), l = left.splice(0, Math.max(0, 15 - w.length));
      l.forEach((q) => stats[far(q) ? 'outBand' : 'inBand']++);
      p.push(...shuf([...w, ...l]).map((q) => q.id));
    });
    rest.push(...shuf(left));
  });
  const later = Array.from({ length: Math.ceil(rest.length / 60) }, () => []);
  rest.forEach((q, i) => later[i % later.length].push(q.id)); // rest is grouped by subject, so each paper gets an even share
  return { papers: [...papers, ...later], stats };
}
