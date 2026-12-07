// checkin-core.js — AI coach check-in: questions, history, and the text block for the AI summary.
// Pure (no DOM); window.CkCore in the browser, module.exports in Node (checkin-core.test.js).
(function (root) {
  'use strict';

  /* Tap-to-answer questions. Scales are 1-5 where 5 is good, except stress (5 = very stressed), so
     each carries its own labels. Every question takes an optional one-line comment. */
  const SCALE = (lo, hi) => [[1, lo], [2, ''], [3, ''], [4, ''], [5, hi]];
  const QUESTIONS = [
    { k: 'sleep', label: 'Sleep', scale: SCALE('Poor', 'Great') },
    { k: 'stress', label: 'Life stress', scale: SCALE('Low', 'Very high') },
    { k: 'energy', label: 'Energy & recovery', scale: SCALE('Drained', 'Fresh') },
    { k: 'motivation', label: 'Motivation / enjoying the program', scale: SCALE('Dreading it', 'Loving it') },
    { k: 'hunger', label: 'Hunger & cravings', scale: SCALE('Constant', 'None') },
    { k: 'days', label: 'Days you can train next block', opts: [2, 3, 4, 5, 6, 7].map(n => [n, String(n)]) },
    { k: 'mins', label: 'Minutes per session, realistically', opts: [[30, '30'], [45, '45'], [60, '60'], [75, '75'], [90, '90+']] },
    { k: 'pain', label: 'Pain or injury', opts: [['none', 'None'], ['minor', 'Minor'], ['limiting', 'Limiting']], where: true },
    { k: 'goal', label: 'Goal for the next block', opts: [['size', 'More size'], ['strength', 'Strength'], ['cut', 'Lose fat'], ['maintain', 'Maintain'], ['same', 'Keep going']] },
  ];
  const Q = Object.fromEntries(QUESTIONS.map(q => [q.k, q]));
  /* Saved once, sent with every export until edited. */
  const STANDING = [
    { k: 'injuries', label: 'Injuries / things to work around', ph: 'e.g. left shoulder impingement, no overhead pressing' },
    { k: 'equipment', label: 'Equipment', ph: 'e.g. commercial gym, no pendulum squat; home: dumbbells to 50 lb' },
    { k: 'schedule', label: 'Schedule limits', ph: 'e.g. Mon-Thu only before 7am, travel every other week' },
    { k: 'avoid', label: 'Exercises I won\'t do / love', ph: 'e.g. no barbell back squat; love cable work' },
  ];
  const MAX_KEEP = 12;

  const label = (k, v) => {
    const q = Q[k]; if (!q || v == null || v === '') return null;
    if (q.scale) return v + '/5';
    const o = q.opts.find(x => x[0] === v); return o ? o[1] : String(v);
  };
  /** an answer set counts once anything is filled in */
  function hasAnswers(c) {
    return !!c && (QUESTIONS.some(q => c[q.k] != null && c[q.k] !== '') || !!(c.notes && c.notes.trim()));
  }
  /** add a check-in to history (newest last), dropping an earlier one from the same day; keeps MAX_KEEP */
  function addCheckin(list, c, now) {
    const t = now || Date.now(), day = new Date(t).toDateString();
    const out = (list || []).filter(x => new Date(x.t).toDateString() !== day);
    out.push(Object.assign({}, c, { t }));
    return out.slice(-MAX_KEEP);
  }
  /** a new form, prefilled from the last check-in's answers (not its comments or notes) */
  function prefill(list) {
    const last = (list || [])[list && list.length - 1], f = { c: {} };
    if (last) QUESTIONS.forEach(q => { if (last[q.k] != null) f[q.k] = last[q.k]; });
    if (last && last.painWhere && last.pain && last.pain !== 'none') f.painWhere = last.painWhere;
    return f;
  }
  /** scale values over the last few check-ins, oldest first: "4→3→2" (null with fewer than 2) */
  function trend(list, k, n) {
    const v = (list || []).slice(-(n || 4)).map(x => x[k]).filter(x => typeof x === 'number');
    return v.length >= 2 ? v.join('→') : null;
  }
  const dstr = (t) => new Date(t).toISOString().slice(0, 10);

  /** The "## CHECK-IN" block for the AI summary. current: this export's answers (or null when skipped);
   * history: saved check-ins (current already included when it was saved); notes: standing notes. */
  function checkinText(current, history, notes) {
    const L = [], st = STANDING.filter(s => notes && notes[s.k] && notes[s.k].trim());
    if (st.length) {
      L.push('## STANDING NOTES (always true for me; don\'t program against these)');
      st.forEach(s => L.push(`- ${s.label}: ${notes[s.k].trim()}`));
    }
    if (current && hasAnswers(current)) {
      if (L.length) L.push('');
      L.push(`## CHECK-IN (${dstr(current.t || Date.now())})`);
      QUESTIONS.forEach(q => {
        const v = label(q.k, current[q.k]), cm = current.c && current.c[q.k] && current.c[q.k].trim();
        if (v == null && !cm) return;
        const extra = q.where && current.pain && current.pain !== 'none' && current.painWhere ? ` (${current.painWhere.trim()})` : '';
        const tr = q.scale ? trend(history, q.k) : null;
        L.push(`- ${q.label}: ${v != null ? v : 'n/a'}${q.k === 'stress' ? ' (5 = very stressed)' : ''}${extra}${tr ? `; last check-ins ${tr}` : ''}${cm ? ` — "${cm}"` : ''}`);
      });
      if (current.notes && current.notes.trim()) L.push(`- Notes: ${current.notes.trim()}`);
    }
    return L.join('\n');
  }

  const api = { QUESTIONS, STANDING, MAX_KEEP, hasAnswers, addCheckin, prefill, trend, checkinText };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CkCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
