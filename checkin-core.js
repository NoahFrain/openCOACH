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

  /* Progress photos. The app never stores or sends them: the user attaches them in the AI chat, the
     summary tells the AI they're there and what to review, and its reply comes back through Import as
     an ```opencoach-notes block (saved as "Notes from coach" and sent with later summaries). */
  const POSES = [
    { k: 'front', label: 'Front relaxed', cue: 'Feet hip-width, arms a hand-width from your sides, stand tall. Don\'t flex or suck in.' },
    { k: 'side', label: 'Side relaxed', cue: 'Left side to the camera, arms hanging slightly forward, natural posture (no leaning back).' },
    { k: 'back', label: 'Back relaxed', cue: 'Same stance as the front shot, facing the wall. Arms out a little so the lats aren\'t hidden.' },
    { k: 'fdb', label: 'Front double biceps', cue: 'Optional. Elbows at shoulder height, fists by your ears, flex everything. Shows arms, delts, abs.', opt: true },
    { k: 'bdb', label: 'Back double biceps', cue: 'Optional. Same from behind: spreads the back and shows detail through the lats, traps and rear delts.', opt: true },
  ];
  const PHOTO_TIPS = [
    ['Same everything', 'Same spot, same time (morning, before food, after the bathroom), same shorts. Consistency is what makes photos comparable.'],
    ['Light from the front', 'Face a window or put the main light above-front. No window behind you, no single bulb straight overhead (it fakes or hides definition).'],
    ['Camera at mid-torso', 'Phone at chest-to-navel height, upright, 2-3 m away, whole body head to feet. Use the timer or a stand, not a mirror selfie.'],
    ['No pump', 'Take them before training, so a pump doesn\'t flatter one check-in over the next.'],
  ];
  const NOTES_KEEP = 24;

  const label = (k, v) => {
    const q = Q[k]; if (!q || v == null || v === '') return null;
    if (q.scale) return v + '/5';
    const o = q.opts.find(x => x[0] === v); return o ? o[1] : String(v);
  };
  /** an answer set counts once anything is filled in (saying you're sending photos counts) */
  function hasAnswers(c) {
    return !!c && (QUESTIONS.some(q => c[q.k] != null && c[q.k] !== '') || !!(c.notes && c.notes.trim()) || c.photos === true);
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
      if (current.photos) L.push('- Progress photos: attached to this message (see CHECK-IN PHOTOS)');
      if (current.notes && current.notes.trim()) L.push(`- Notes: ${current.notes.trim()}`);
      const ph = photoText(current);
      if (ph) L.push('', ph);
    }
    return L.join('\n');
  }

  /** "## CHECK-IN PHOTOS": what to review, only when this check-in says photos are attached */
  function photoText(current) {
    if (!current || !current.photos) return '';
    return ['## CHECK-IN PHOTOS',
      `I'm attaching progress photos to this message: ${POSES.filter(p => !p.opt).map(p => p.label.toLowerCase()).join(', ')}, plus ${POSES.filter(p => p.opt).map(p => p.label.toLowerCase()).join(' / ')} if I took them. Review them as my coach:`,
      '- Body composition: where I carry fat and whether it is moving, checked against my weight trend and any earlier photo reviews below. Give a body-fat range and say how sure you are.',
      '- Muscle definition and development by muscle group, measured against my Priority muscles: what improved, what lags.',
      '- The photos themselves: lighting and posing, and exactly what to change so the next set compares cleanly with these.',
      'Be direct and specific, no flattery. Photos are a rough read, so weigh them against the scale trend and strength numbers. Put this review in the "photo" part of the opencoach-notes block.'].join('\n');
  }

  // ---------- notes from coach ----------
  const str = (v, n) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : typeof v === 'number' ? String(v) : '';
  const arr = (v, k, n) => (Array.isArray(v) ? v : typeof v === 'string' && v.trim() ? v.split(/;|\n/) : []).map(x => str(typeof x === 'string' ? x : x == null ? '' : String(x), n)).filter(Boolean).slice(0, k);
  /** validate and trim a parsed notes object -> {notes:[..], photo:{bf, bodyComp, definition, improved, lagging, lighting, posing}|null} or null */
  function cleanNotes(o) {
    if (!o || typeof o !== 'object') return null;
    const notes = arr(o.notes || o.takeaways, 8, 400);
    let photo = null;
    const p = o.photo || o.photos;
    if (p && typeof p === 'object' && !Array.isArray(p)) {
      photo = { bf: str(p.bf ?? p.bodyFat ?? p.bodyfat, 40), bodyComp: str(p.bodyComp ?? p.bodyComposition ?? p.composition, 700), definition: str(p.definition ?? p.muscleDefinition ?? p.muscle, 700),
        improved: arr(p.improved, 8, 60), lagging: arr(p.lagging ?? p.lags, 8, 60), lighting: str(p.lighting, 300), posing: str(p.posing ?? p.pose, 300) };
      if (!Object.values(photo).some(v => v && v.length)) photo = null;
    }
    return notes.length || photo ? { notes, photo } : null;
  }
  /** find the ```opencoach-notes block in an AI reply (or any fenced JSON with "notes"/"photo" and no "days") */
  function extractNotesBlock(text) {
    const t = String(text || '').replace(/[“”„″]/g, '"').replace(/[‘’′]/g, "'").replace(/\u00a0/g, ' ');
    const fence = /```[ \t]*([\w-]*)[^\n]*\n([\s\S]*?)```/g, cands = []; let m;
    while ((m = fence.exec(t))) {
      const tag = m[1].toLowerCase(), body = m[2];
      if (tag === 'opencoach-notes' || (/"(notes|photo)"\s*:/.test(body) && !/"days"\s*:/.test(body))) cands.push({ tag, body });
    }
    cands.sort((a, b) => (b.tag === 'opencoach-notes') - (a.tag === 'opencoach-notes'));
    for (const c of cands) {
      const i = c.body.indexOf('{'), j = c.body.lastIndexOf('}'); if (i < 0 || j <= i) continue;
      try { const r = cleanNotes(JSON.parse(c.body.slice(i, j + 1).replace(/,(\s*[}\]])/g, '$1'))); if (r) return r; } catch (e) { }
    }
    return null;
  }
  /** add an imported entry (newest last); the same reply imported twice is kept once; keeps NOTES_KEEP */
  function addNotes(list, entry, now) {
    const key = (e) => JSON.stringify([e.notes, e.photo]);
    const out = (list || []).filter(x => key(x) !== key(entry));
    out.push(Object.assign({}, entry, { t: now || Date.now() }));
    return out.slice(-NOTES_KEEP);
  }
  /** "## PREVIOUS COACH NOTES" for the summary: the last few entries, oldest first */
  function coachText(list, n) {
    const l = (list || []).slice(-(n || 4));
    if (!l.length) return '';
    const L = ['## PREVIOUS COACH NOTES (your earlier reviews, oldest first: build on them and say what changed)'];
    l.forEach(e => {
      L.push(`### ${dstr(e.t)}`);
      (e.notes || []).forEach(x => L.push('- ' + x));
      const p = e.photo; if (!p) return;
      if (p.bf) L.push(`- Photos, body fat estimate: ${p.bf}`);
      if (p.bodyComp) L.push(`- Photos, body composition: ${p.bodyComp}`);
      if (p.definition) L.push(`- Photos, definition: ${p.definition}`);
      if (p.improved && p.improved.length) L.push(`- Photos, improved: ${p.improved.join(', ')}`);
      if (p.lagging && p.lagging.length) L.push(`- Photos, lagging: ${p.lagging.join(', ')}`);
      if (p.lighting || p.posing) L.push(`- Photo setup to fix: ${[p.lighting && 'lighting: ' + p.lighting, p.posing && 'posing: ' + p.posing].filter(Boolean).join('; ')}`);
    });
    return L.join('\n');
  }
  /** most recent photo review (for the pose guide's "last time" tips) */
  const lastPhoto = (list) => { for (let i = (list || []).length - 1; i >= 0; i--) if (list[i].photo) return list[i]; return null; };

  const api = { QUESTIONS, STANDING, MAX_KEEP, POSES, PHOTO_TIPS, NOTES_KEEP, hasAnswers, addCheckin, prefill, trend, checkinText, photoText, cleanNotes, extractNotesBlock, addNotes, coachText, lastPhoto };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CkCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
