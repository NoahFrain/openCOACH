/* gains.js — openCOACH training module (formerly openGAINS v8). State is persisted by Shell.
   Weights are stored in lb; fw()/fromDisp() convert at the edges for kg users. */
(function () {
  'use strict';
  const C = window.GCore;
  const Shell = window.Shell;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // weight display: stored lb -> user's unit (kg shown to 0.1)
  const fw = (x) => (x === '' || x == null) ? '' : String(Shell.unit() === 'kg' ? Math.round(Shell.toDisp(x) * 10) / 10 : Math.round(x * 100) / 100);
  const fromDisp = (v) => { const n = parseFloat(v); return isNaN(n) ? '' : Math.round(Shell.fromDisp(n) * 100) / 100; };
  const num = (v) => { const n = parseFloat(v); return isNaN(n) ? '' : n; };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const PALETTE = ['#9d86d1', '#c48cb3', '#7c9bc4', '#6bbf9b', '#d9b464', '#9e9db0', '#d97a82', '#6bb0b8', '#b8a8e0', '#b59d8a'];

  const ICONS = {
    train: '<svg viewBox="0 0 24 24"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/></svg>',
    meso: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2.5v3M16 2.5v3M3 9.5h18M8 14h3M13 14h3M8 17.5h5"/></svg>',
    prog: '<svg viewBox="0 0 24 24"><path d="M4 19h16M5 15l4.5-4.5 3.5 3 6-7"/><path d="M15.5 6.5H19V10"/></svg>',
    data: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="6" rx="7.5" ry="3"/><path d="M4.5 6v6c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3V6"/><path d="M4.5 12v6c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3v-6"/></svg>',
    swap: '<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3l4 4-4 4"/><path d="M20 7H8"/><path d="M8 21l-4-4 4-4"/><path d="M4 17h12"/></svg>',
    more: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>',
    fire: '<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21c-3.9 0-7-2.7-7-6.5 0-3 2-4.9 3.5-6.5.3 1.6 1.2 2.6 2.3 3C10.4 8 12 5 15 3c-.4 2.6.6 4.4 2 6 1.2 1.4 2 3 2 5.3C19 18.2 15.9 21 12 21z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/></svg>',
    trend: '<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19h16M5 15l4.5-4.5 3.5 3 6-7"/><path d="M15.5 6.5H19V10"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2.5L4.5 13.5H11l-1 8 8.5-11H12l1-8z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
  };
  const brandBar = (right) => Shell.topbar(right);

  // ---------- state ----------
  function fresh() {
    return { v: 1, settings: { unit: 'lb', trigger: 'exceed', dropBelow: false, rest: 120, warm: 'std' }, exercises: C.seedExercises(), mesos: [], activeMesoId: null, sessions: [], active: null, lastBackup: null,
      programs: [], wtemplates: [],   // your saved mesocycle templates / single-workout templates
      seedV: C.SEED_V, lbStored: true };
  }
  /** Normalize any stored or restored state to the current schema. */
  function migrate(j) {
    const m = Object.assign(fresh(), j);
    m.settings = Object.assign(fresh().settings, j.settings || {});
    // openGAINS (pre-openCOACH) kept a bodyweight list; Shell moves it into the shared weigh-ins
    m._legacyBW = Array.isArray(j.bw) && j.bw.length ? j.bw : null; delete m.bw;
    // openGAINS stored weights in the display unit; openCOACH stores lb
    if (!j.lbStored) {
      const K = 2.20462, cv = (w) => (w === '' || w == null) ? w : Math.round(+w * K * 100) / 100;
      if (j.settings && j.settings.unit === 'kg') {
        m.sessions.forEach(s => s.items.forEach(it => it.sets.forEach(st => { st.w = cv(st.w); })));
        if (m.active) m.active.items.forEach(it => it.sets.forEach(st => { st.w = cv(st.w); }));
        m.exercises.forEach(e => { e.inc = cv(e.inc); });
        if (m._legacyBW) m._legacyBW = m._legacyBW.map(e => ({ t: e.t, w: cv(e.w) }));
      }
      m.lbStored = true;
    }
    delete m.tutorialSeen;
    (m.exercises || []).forEach(e => { if (!e.type) e.type = C.inferType(e.name); if (!e.load) e.load = C.inferLoad(e.name, e.type); });
    // library additions from later builds, merged once so deleting one later sticks
    const have = new Set(m.exercises.map(e => e.name)), haveId = new Set(m.exercises.map(e => e.id)), seeds = C.seedExercises();
    for (let v = (j.seedV || 1) + 1; v <= C.SEED_V; v++) (C.SEED_ADDED[v] || []).forEach(n => { const e = seeds.find(x => x.name === n); if (e && !have.has(n) && !haveId.has(e.id)) m.exercises.push(e); });
    m.seedV = C.SEED_V;
    if (!Array.isArray(m.programs)) m.programs = [];
    if (!Array.isArray(m.wtemplates)) m.wtemplates = [];
    return m;
  }
  function load(j) {
    try { if (j && j.v) return migrate(j); } catch (e) { console.error(e); }
    return fresh();
  }
  let S = load(Shell.part('gains'));
  function save() { Shell.save(); }
  const ui = { tab: 'train', wiz: null, draft: null, wdraft: null, tk: 'prog', modal: null, scope: 'meso', pf: null, pw: null, exSel: '', openSess: null, histAll: false, tipHidden: false };
  let EX = {}; function reindex() { EX = Object.fromEntries(S.exercises.map(e => [e.id, e])); } reindex();
  const activeMeso = () => S.mesos.find(m => m.id === S.activeMesoId && !m.ended) || null;
  const prioOf = (m, muscle) => (m && m.prio && m.prio[muscle]) || 'N';
  // ---- weekly schedule: 'fixed' pins each training day to a weekday (day.dow 0=Sun..6=Sat); anything else is asynchronous
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const isFixed = (m) => !!(m && m.sched === 'fixed');
  const dkOf = (t) => window.MCore.dateKey(t);
  const dowOf = (dk) => new Date(dk + 'T12:00:00').getDay();
  /** Training-day facts for a date: scheduled days (fixed mode), whether a workout was logged/started, sessions per week. */
  function dayInfo(dk) {
    dk = dk || dkOf(Date.now());
    const m = activeMeso(), fixed = isFixed(m);
    const scheduled = fixed ? m.days.filter(d => d.dow === dowOf(dk)) : [];
    const trained = S.sessions.some(s => dkOf(s.start) === dk) || !!(S.active && dkOf(S.active.start) === dk);
    const perWeek = !m ? null : fixed ? new Set(m.days.map(d => d.dow).filter(x => Number.isInteger(x))).size || m.days.length : m.days.length;
    return { hasMeso: !!m, fixed, scheduled, trained, perWeek };
  }
  function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2200); }

  // ---------- helpers ----------
  const newest = () => [...S.sessions].sort((a, b) => b.start - a.start);
  /* a performance progression can use: at least one checked working/failure set with reps. A movement
     done only on a different machine (X sets) or only as drop/myo sets is skipped, so the next session
     reads the history before it. */
  const hasDone = (i) => i.sets.some(x => x.done && C.isWork(x) && +x.r > 0);
  /** Last time this movement was done in THIS workout (same meso + same day slot): "last week". Drives up/hold/down. */
  function sameDayPrev(exId, mesoId, dayId, pid) {
    for (const s of newest()) {
      if (s.mesoId !== mesoId || s.dayId !== dayId) continue;
      const it = (pid && s.items.find(i => i.exId === exId && i.pid === pid && hasDone(i))) || s.items.find(i => i.exId === exId && hasDone(i));
      if (it) return { it, s };
    }
    return null;
  }
  /** Most recent instance of the movement anywhere: progression's fallback when this workout has no last week. */
  function lastAny(exId) {
    for (const s of newest()) { const it = s.items.find(i => i.exId === exId && hasDone(i)); if (it) return { it, s }; }
    return null;
  }
  /** Newest-first, one entry per session the movement appears in, any workout / any meso. */
  function instances(exId, max) {
    const out = [];
    for (const s of newest()) {
      const sets = s.items.filter(i => i.exId === exId).flatMap(i => i.sets.filter(x => x.done));
      if (sets.length) out.push({ sets, s }); if (out.length >= max) break;
    }
    return out;
  }
  const bwAt = (t) => Shell.bwAt(t);
  const curBW = () => Shell.bwAt(Date.now());
  const loadOf = (ex) => (ex && ex.load) || 'ext';
  const TLBL = { W: 'W', D: 'D', M: 'M', F: 'F', X: 'X' };
  const setStr = (sets) => sets.filter(x => x.done && x.t !== 'W').map(x => (x.t ? x.t + ' ' : '') + fw(x.w) + '×' + x.r + (Number.isFinite(x.rir) ? ' (' + x.rir + ')' : '')).join(', ');
  const restOf = (ex) => (ex && Number.isFinite(ex.rest)) ? ex.rest : S.settings.rest;
  /** rest for a movement in the open workout: a quick-workout template's rest wins, then the exercise's, then the default */
  const itRest = (it) => (it && Number.isFinite(it.rest)) ? it.rest : restOf(it && EX[it.exId]);
  const mmss = (sec) => Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  function lastMeso() { return [...S.mesos].sort((x, y) => y.start - x.start)[0] || null; }
  const notIso = (e) => !C.isIso(e);
  /** direct sets, compound (credit-giving) sets and effective sets for a set of plan days */
  function planVol(days) {
    const dir = C.planVolume(days, EX), comp = C.planVolume(days, EX, notIso);
    return { dir, comp, eff: C.effectiveVolume(dir, comp) };
  }
  // ---------- personal movement ratings ----------
  /* Per exercise: the pump / joint answers you gave on it (older muscle-level answers count for every
     movement of that muscle that day) plus its e1RM series outside deload weeks. Cached until a
     session is added, removed or changed. */
  let rateCache = null, rateKey = '';
  function ratings() {
    const key = S.sessions.length + ':' + S.sessions.reduce((a, s) => a + (s.end || s.start || 0), 0);
    if (rateCache && rateKey === key) return rateCache;
    const mesoById = Object.fromEntries(S.mesos.map(m => [m.id, m]));
    const train = S.sessions.filter(s => { const m = mesoById[s.mesoId]; return !(m && s.week && C.isDeload(m, s.week)); });
    const fb = {};
    for (const s of S.sessions) for (const mu in (s.fb || {})) {
      const f = s.fb[mu]; if (!f || f.skip) continue;
      const add = (id, a) => { if (a && a.pump) (fb[id] || (fb[id] = [])).push({ t: s.start, pump: a.pump, joint: a.joint }); };
      if (f.mv) for (const id in f.mv) add(id, f.mv[id]);
      else if (f.pump) [...new Set(s.items.filter(it => EX[it.exId] && EX[it.exId].muscle === mu).map(it => it.exId))].forEach(id => add(id, f));
    }
    const out = {};
    for (const e of S.exercises) {
      const series = C.exerciseSeries(train, e.id, { mode: loadOf(e), bwAt });
      const r = C.moveRating({ fb: fb[e.id] || [], series });
      if (r) out[e.id] = r;
    }
    rateCache = out; rateKey = key; return out;
  }
  /** small tag for a movement's personal rating ('' when unrated / middling) */
  function rateTag(id) {
    const r = ratings()[id]; if (!r) return '';
    const tip = [r.pump != null ? 'pump ' + (['low', 'moderate', 'great'][Math.round(r.pump)]) : '', r.joint >= 0.75 ? 'joint pain' : '', r.pct != null ? (r.pct > 0 ? '+' : '') + r.pct + '%/wk' : ''].filter(Boolean).join(' · ');
    if (r.stall) return `<span class="src-tag" style="background:var(--warn-bg);color:var(--warn)" title="${esc(tip)}">Stalled</span>`;
    if (r.tier === 'good') return `<span class="src-tag usda" title="${esc(tip)}">Works for you</span>`;
    if (r.tier === 'poor') return `<span class="src-tag" style="background:var(--bad-bg);color:var(--bad)" title="${esc(tip)}">Poor fit</span>`;
    return '';
  }
  function lastRanges() {
    const out = {}; const m = lastMeso(); if (!m) return out;
    m.days.forEach(d => d.items.forEach(it => { out[it.exId] = { min: it.min, max: it.max }; }));
    return out;
  }
  /** One movement of a workout. m = its mesocycle, or null for a quick workout (dayId 'q:<template>'
   * then keys progression to the last time you ran that template; null dayId = no slot history). */
  function buildItem(m, week, exId, tmpl, dayId) {
    const ex = EX[exId], n = m ? C.plannedSets(tmpl.sets, prioOf(m, ex.muscle), week, m) : Math.max(1, +tmpl.sets || 3);
    const L = loadOf(ex), bw = curBW();
    const prev = dayId ? sameDayPrev(exId, m ? m.id : null, dayId, tmpl.pid) : null;
    // recommendation runs on load actually moved (bodyweight at the time of each session), then converts back
    const hist = instances(exId, 50).map(x => ({ sets: x.sets.map(st => Object.assign({}, st, { w: C.effW(st.w, L, bwAt(x.s.start)) })) }));
    let rec = (L === 'ext' || bw > 0) ? C.recommend(hist, { min: tmpl.min, max: tmpl.max }, { rir: 2, inc: ex.inc }) : null;
    if (rec && L !== 'ext') rec = Object.assign({}, rec, { w: C.fromEff(rec.w, L, bw, ex.inc) });
    // progression: improve on last week (this workout slot); with no last week, on the last session of this movement anywhere
    const other = prev ? null : lastAny(exId), ref = prev || other;
    const sg = C.suggest({ min: tmpl.min, max: tmpl.max }, ref && ref.it.sets, { n, rir: 2, deload: !!m && C.isDeload(m, week), trigger: S.settings.trigger, dropBelow: S.settings.dropBelow, inc: ex.inc, rec, load: L, bw, cross: !prev && !!other });
    // carry set types forward by position (e.g. last set as a drop set); drop/myo sets keep last week's numbers.
    // A different-machine set (X) is a one-off and comes back as a normal working set.
    const pw = prev ? prev.it.sets.filter(x => x.done && x.t !== 'W') : [];
    return { exId, pid: tmpl.pid || null, min: tmpl.min, max: tmpl.max, mode: sg.mode, from: sg.from, to: sg.to, cross: !prev && !!other, rng: !!sg.cross, base: tmpl.sets, note: '',
      rec: rec ? { w: rec.w, reps: rec.reps, n: rec.n } : null,
      prev: prev ? setStr(prev.it.sets) : other ? setStr(other.it.sets) : '',
      prevFrom: !prev && other ? other.s.name : '',
      // last comparable performance, for the week-over-week arrow (slot = same workout slot)
      last: ref ? { t: ref.s.start, name: ref.s.name, slot: !!prev, bw: bwAt(ref.s.start), sets: ref.it.sets.filter(x => x.done && x.t !== 'W' && x.t !== 'X').map(x => ({ w: x.w, r: x.r, rir: x.rir, t: x.t || '' })) } : null,
      rest: Number.isFinite(tmpl.rest) && tmpl.rest > 0 ? tmpl.rest : undefined,
      sets: sg.sets.map((st, j) => {
        const t = (pw[j] && pw[j].t !== 'X' && pw[j].t) || '', keep = (t === 'D' || t === 'M') && sg.mode !== 'deload';
        return { w: keep ? pw[j].w : st.w, r: keep ? pw[j].r : st.r, rir: '', done: false, t };
      }) };
  }
  /** Give each plan slot a stable id so a session item can find its slot even after swaps/reorders. */
  function ensurePids(m) { let ch = false; m.days.forEach(d => d.items.forEach(it => { if (!it.pid) { it.pid = C.uid(); ch = true; } })); return ch; }
  function shareOrDownload(name, text, mime) {
    if (window.Native) { window.Native.shareFile(name, text); S.lastBackup = Date.now(); save(); return; }
    const file = new File([text], name, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: name }).catch(() => { });
    } else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    }
    S.lastBackup = Date.now(); save();
  }
  // ---------- week over week ----------
  /** {prev, cur, cmp} for a movement in the open workout: last comparable performance vs. the sets checked off so far. */
  function wowOf(it) {
    const ex = EX[it.exId]; if (!ex || !it.last || !it.last.sets.length) return null;
    const L = loadOf(ex);
    const prev = C.perfSummary(it.last.sets, { mode: L, bw: it.last.bw });
    const cur = C.perfSummary(it.sets.filter(x => x.done && x.t !== 'X'), { mode: L, bw: curBW() });   // other-machine loads don't compare
    return { prev, cur, cmp: cur.n ? C.wowCompare(prev, cur) : null };
  }
  const ARW = { up: '▲', flat: '▶', down: '▼' };
  const WOW_LINES = ['▲ Ahead of last time', '▲ Past self: outlifted', '▲ New high water mark', '▲ The arrow goes up', '▲ Progressive overload, baby'];
  /** "last week" when it's the same workout slot about a week ago, otherwise the date */
  function lastLbl(last) { const d = (Date.now() - last.t) / 864e5; return last.slot && d >= 4 && d <= 10 ? 'last week' : dstr(last.t); }
  const cmpTxt = (c) => c.basis === 'e1' ? (c.dir === 'flat' ? 'level' : (c.pct > 0 ? '+' : '') + c.pct + '%') : (c.diff > 0 ? '+' : '') + c.diff + ' reps';
  /** Arrow pill on a workout card: live vs. last time once a set is checked off, before that the planned move. */
  function wowPill(it, i) {
    const ex = EX[it.exId]; if (!ex) return '';
    const w = wowOf(it), tap = `onclick="event.stopPropagation();G.wowOpen(${i})"`;
    if (it.sets.some(x => x.t === 'X') && !(w && w.cmp)) return `<span class="wow plan new" ${tap}>other machine</span>`;
    if (w && w.cmp) return `<span class="wow ${w.cmp.dir}" ${tap} title="vs ${esc(lastLbl(it.last))}">${ARW[w.cmp.dir]} ${cmpTxt(w.cmp)}</span>`;
    const asst = loadOf(ex) === 'assist', d = Math.abs((+it.to || 0) - (+it.from || 0));
    if (it.mode === 'up') return `<span class="wow plan up" ${tap}>▲ ${asst ? '−' + fw(d) + ' assist' : '+' + fw(d) + ' ' + Shell.uW()}</span>`;
    if (it.mode === 'down') return `<span class="wow plan down" ${tap}>▼ ${asst ? '+' + fw(d) + ' assist' : '−' + fw(d) + ' ' + Shell.uW()}</span>`;
    if (it.mode === 'hold') return `<span class="wow plan flat" ${tap}>▶ beat reps</span>`;
    if (it.mode === 'deload') return `<span class="wow plan flat" ${tap}>deload</span>`;
    return w ? '' : `<span class="wow plan new" ${tap}>new</span>`;
  }
  function wowSub(it) {
    const w = wowOf(it); if (!w) return 'First time on this one: today sets the baseline';
    return (w.cmp ? `${ARW[w.cmp.dir]} ${cmpTxt(w.cmp)} vs ${lastLbl(it.last)}` : `Last: ${setStr(it.last.sets.map(x => Object.assign({ done: true }, x)))}`) + ' · details & projection';
  }

  // ---------- templates ----------
  const findW = (id) => S.wtemplates.find(t => t.id === id) || C.WORKOUTS.find(t => t.id === id) || null;
  const findP = (id) => S.programs.find(t => t.id === id) || C.PROGRAMS.find(t => t.id === id) || null;
  const isMine = (t) => !!(t && (S.wtemplates.indexOf(t) >= 0 || S.programs.indexOf(t) >= 0));
  const daysOf = (p) => p.days.map(d => Array.isArray(d) ? { name: d[0], items: d[1] } : d);
  /** Template items -> plan items against the library. Built-ins re-add any seed exercise you had deleted. */
  function resolveItems(list) {
    const byName = Object.fromEntries(S.exercises.map(e => [e.name, e])); let seeds = null, added = false;
    const out = [];
    for (const raw of list || []) {
      let r = C.resolveItem(raw, byName);
      if (r && r.missing) {
        seeds = seeds || C.seedExercises(); const e = seeds.find(x => x.name === r.missing);
        if (!e) continue;
        const ne = Object.assign({}, e); if (EX[ne.id]) ne.id = 'x' + C.uid();
        S.exercises.push(ne); byName[ne.name] = ne; EX[ne.id] = ne; added = true; r = C.resolveItem(raw, byName);
      }
      if (r && r.exId && EX[r.exId]) out.push(r);
    }
    if (added) reindex();
    return out;
  }
  /** Display rows for a template without touching the library: {name, muscle, sets, min, max} */
  function itemRows(list) {
    const byName = Object.fromEntries(C.seedExercises().concat(S.exercises).map(e => [e.name, e]));
    return (list || []).map(raw => {
      if (Array.isArray(raw)) { const e = byName[raw[0]] || { min: 8, max: 12, muscle: '' }; return { name: raw[0], muscle: e.muscle, sets: raw[1], min: raw[2] || e.min, max: raw[3] || e.max }; }
      const e = EX[raw.exId]; return e ? { name: e.name, muscle: e.muscle, sets: raw.sets, min: raw.min, max: raw.max } : null;
    }).filter(Boolean);
  }
  const setsOf = (list) => (list || []).reduce((a, x) => a + (+(Array.isArray(x) ? x[1] : x.sets) || 0), 0);
  function wMeta(t) {
    const rows = itemRows(t.items), mins = C.estMinutes(rows, t.rest, () => S.settings.rest);
    return `${rows.length} exercises · ${setsOf(t.items)} sets · ~${mins} min${t.rest ? ' · ' + t.rest + 's rest' : ''}`;
  }
  function pMeta(p) { const d = daysOf(p); return `${d.length}×/week · ${p.weeks || 5} wk${p.deload === false ? '' : ' + deload'} · ~${Math.round(d.reduce((a, x) => a + setsOf(x.items), 0) / Math.max(1, d.length))} sets/day`; }
  const prioChips = (p) => { const ks = Object.keys(p.prio || {}).filter(k => p.prio[k] === 'P'); return ks.length ? `<div class="chips" style="margin-top:8px;align-items:center"><span class="xs dim" style="margin-right:2px">Priority</span>${ks.map(k => `<span class="chip P">${esc(k)}</span>`).join('')}</div>` : ''; };
  /** Snapshot plan items for a template: {exId, sets, min, max, rest?} */
  const tItems = (items, count) => items.filter(it => EX[it.exId]).map(it => { const o = { exId: it.exId, sets: Math.max(1, count ? count(it) : +it.sets || 3), min: it.min, max: it.max }; if (Number.isFinite(it.rest)) o.rest = it.rest; return o; });
  const dstr = (t) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const tstr = (t) => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

  // ---------- rest timer / wake lock ----------
  let timerEnd = 0, timerIv = null, wake = null;
  function startTimer(sec) { if (window.Native) window.Native.timerArm(sec); document.body.classList.add('has-timer'); timerBeeped = false; timerEnd = Date.now() + sec * 1000; clearInterval(timerIv); timerIv = setInterval(tickTimer, 250); tickTimer(); }
  function stopTimer() { if (window.Native) window.Native.timerDisarm(); clearInterval(timerIv); timerEnd = 0; $('#timer').innerHTML = ''; document.body.classList.remove('has-timer'); }
  function tickTimer() {
    const left = Math.ceil((timerEnd - Date.now()) / 1000), el = $('#timer');
    if (!timerEnd) return;
    const mm = Math.floor(Math.abs(left) / 60), ss = String(Math.abs(left) % 60).padStart(2, '0');
    el.innerHTML = `<div class="timer ${left <= 0 ? 'zero' : ''}"><span class="mut xs" style="text-transform:uppercase;letter-spacing:.08em">Rest</span><b>${left < 0 ? '+' : ''}${mm}:${ss}</b><span class="sp"></span><button class="sm" onclick="G.tAdd(30)">+30s</button><button class="sm ghost" onclick="G.tStop()">✕</button></div>`;
    if (left <= 0 && !timerBeeped) { timerBeeped = true; beep(); if (window.Native) window.Native.success(); }
    if (left < -60) stopTimer();
  }
  // short chime when rest is up (only audible while the app is open; iOS web apps can't vibrate)
  let actx = null, timerBeeped = false;
  function unlockAudio() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) { } }
  function beep() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.18].forEach(dt => { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.0001, actx.currentTime + dt); g.gain.exponentialRampToValueAtTime(0.25, actx.currentTime + dt + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dt + 0.15); o.connect(g).connect(actx.destination); o.start(actx.currentTime + dt); o.stop(actx.currentTime + dt + 0.16); });
    } catch (e) { }
  }
  async function lock() { if (window.Native) window.Native.keepAwake(true); try { if ('wakeLock' in navigator) wake = await navigator.wakeLock.request('screen'); } catch (e) { } }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.active) lock(); });

  // ---------- charts ----------
  let chartSeq = 0;
  function lineChart(series, o) {
    o = o || {}; const W = 340, H = 192, L = 36, R = 10, T = 10, B = 24;
    const pts = series.flatMap(s => s.pts); if (!pts.length) return '<div class="mut sm" style="padding:24px 0;text-align:center">No data yet</div>';
    let x0 = Math.min(...pts.map(p => p.x)), x1 = Math.max(...pts.map(p => p.x)), y0 = Math.min(...pts.map(p => p.y)), y1 = Math.max(...pts.map(p => p.y));
    if (x1 === x0) { x0 -= 0.5; x1 += 0.5; } const pad = Math.max((y1 - y0) * 0.14, y1 * 0.01 || 1); y0 -= pad; y1 += pad;
    const X = (x) => L + (x - x0) / (x1 - x0) * (W - L - R), Y = (y) => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
    const gid = 'og_g_' + (++chartSeq);
    let defs = '';
    let g = '';
    for (let i = 0; i <= 4; i++) {
      const v = y0 + (y1 - y0) * i / 4, y = Y(v);
      g += `<line x1="${L}" x2="${W - R}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" style="stroke:var(--line)" stroke-width="1" ${i ? 'stroke-dasharray="3 3"' : ''}/><text x="${L - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end">${(o.yFmt || (v => Math.round(v)))(v)}</text>`;
    }
    const xs = [...new Set(pts.map(p => p.x))].sort((a, b) => a - b); const step = Math.ceil(xs.length / 6);
    // edge labels anchor inward so the first/last date never clips past the plot edge
    xs.forEach((x, i) => {
      if (!(i % step === 0 || i === xs.length - 1)) return;
      const px = X(x), anc = px > W - R - 24 ? 'end' : px < L + 8 && xs.length > 1 ? 'start' : 'middle';
      g += `<text x="${(anc === 'end' ? Math.min(px + 4, W - 1) : px).toFixed(1)}" y="${H - 6}" text-anchor="${anc}">${o.xLab ? o.xLab(x) : x}</text>`;
    });
    series.forEach((s, si) => {
      const d = s.pts.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join(' ');
      if (series.length === 1 && s.pts.length > 1) {
        defs = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${s.color}" stop-opacity=".26"/><stop offset="100%" stop-color="${s.color}" stop-opacity="0"/></linearGradient></defs>`;
        const first = s.pts[0], last = s.pts[s.pts.length - 1], baseY = (H - B).toFixed(1);
        g += `<path d="${d} L${X(last.x).toFixed(1)} ${baseY} L${X(first.x).toFixed(1)} ${baseY} Z" fill="url(#${gid})"/>`;
      }
      g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`
        + s.pts.map(p => `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="3" fill="${s.color}" style="stroke:var(--card)" stroke-width="1.5"/>`).join('');
    });
    const leg = series.length > 1 ? `<div class="chips" style="margin-top:8px">${series.map(s => `<span class="chip"><i style="display:inline-block;width:7px;height:7px;border-radius:99px;background:${s.color};margin-right:5px"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img">${defs}${g}</svg>${leg}`;
  }

  // ---------- views ----------
  function viewTrain() {
    if (S.active) return viewSession();
    const m = activeMeso();
    let h = brandBar() + '<h1>Train</h1>';
    if (!m) return h + `<div class="card hero"><p style="margin-bottom:14px">No active mesocycle yet. Build a training block or start from a proven program. Just want to lift today? Quick workout lives on the Today tab.</p><div class="g2"><button class="pri" onclick="G.newMeso()">Create mesocycle</button><button onclick="G.tkGo('prog')">Browse programs</button></div>
      <button class="ghost sm" style="width:100%;margin-top:8px" onclick="Shell.go('more')">Restore a backup</button></div>`;
    const dl = C.isDeload(m, m.week);
    const wkSessions = S.sessions.filter(s => s.mesoId === m.id && s.week === m.week);
    const doneDays = new Set(wkSessions.map(s => s.dayId));
    const pct = Math.round(doneDays.size / m.days.length * 100);
    h += `<div class="card hero"><div class="row"><div class="sp"><div class="xs mut" style="text-transform:uppercase;letter-spacing:.08em;margin-bottom:2px">Active block</div><b style="font-size:17px">${esc(m.name)}</b></div><span class="chip ${dl ? '' : 'sel'} num">${dl ? 'Deload' : 'Week ' + m.week + ' / ' + m.weeks}</span></div>
      <div class="prog" style="margin:13px 0 9px"><i style="width:${pct}%"></i></div>
      <div class="row xs mut num"><span class="sp">${doneDays.size} of ${m.days.length} sessions completed${dl ? ' · deload (~half volume)' : ''}</span><span>${pct}%</span></div></div>`;
    h += '<h2>Sessions</h2>';
    m.days.forEach(d => {
      const done = doneDays.has(d.id), sets = d.items.reduce((a, it) => a + C.plannedSets(it.sets, prioOf(m, EX[it.exId] && EX[it.exId].muscle), m.week, m), 0);
      const wd = isFixed(m) && Number.isInteger(d.dow) ? `<span class="chip ${d.dow === new Date().getDay() ? 'sel' : ''}">${DOW[d.dow]}</span>` : '';
      h += `<div class="card row"><div class="sp"><b style="font-size:15px">${esc(d.name)}</b><div class="mut xs num" style="margin-top:3px">${d.items.length} exercises · ${sets} sets</div></div>${wd}${done ? '<span class="chip ok-chip">✓ Done</span>' : ''}<button class="${done ? 'sm' : 'pri sm'}" onclick="G.start('${d.id}')">${done ? 'Redo' : 'Start'}</button></div>`;
    });
    if (doneDays.size >= m.days.length) h += m.week < m.weeks ? `<button class="pri" style="width:100%;margin-top:6px" onclick="G.nextWeek()">Advance to Week ${m.week + 1} →</button>` : `<button class="pri" style="width:100%;margin-top:6px" onclick="G.endMeso()">Complete &amp; archive mesocycle</button>`;
    else if (m.week < m.weeks) h += `<button class="ghost" style="width:100%;margin-top:4px" onclick="G.nextWeek()">Skip to Week ${m.week + 1}</button>`;
    h += deloadBtn(m);
    return h;
  }
  /** "Deload early" (or undo it) under the week's sessions and on the Mesocycle card */
  function deloadBtn(m, cls) {
    if (m.early) return `<button class="ghost sm" style="width:100%;margin-top:4px" onclick="G.dlAsk()">Early deload · Week ${m.weeks} — change</button>`;
    if (C.isDeload(m, m.week)) return '';
    return `<button class="ghost sm" style="width:100%;margin-top:4px" onclick="G.dlAsk()">Beat up? Deload early</button>`;
  }

  function viewSession() {
    const a = S.active, m = S.mesos.find(x => x.id === a.mesoId);
    const dl = m && C.isDeload(m, a.week);
    const cnt = (f) => a.items.reduce((c, it) => c + it.sets.filter(st => st.t !== 'W' && f(st)).length, 0);
    const doneSets = cnt(st => st.done), totalSets = cnt(() => true);
    let h = brandBar(`<button class="sm ghost bad" onclick="G.discard()">Discard</button>`)
      + `<div class="row" style="margin-bottom:4px"><h1 class="sp" style="margin-bottom:0">${esc(a.name)}</h1><span class="chip sel num">${doneSets}/${totalSets} sets</span></div>`
      + `<div class="mut xs num" style="margin:0 2px 14px">${a.quick ? 'Quick workout' : 'Week ' + a.week + (dl ? ' · Deload' : '')} · Started ${tstr(a.start)}</div>`;
    // feedback goes on the last card for each muscle in this workout
    const lastRun = {}; a.items.forEach((it, i) => { const ex = EX[it.exId]; if (ex) lastRun[ex.muscle] = i; });
    // consecutive movements for the same muscle share one card; each keeps its own controls
    let curMu = null, lastI = -1;
    const close = () => { if (curMu === null) return; if (lastRun[curMu] === lastI) h += feedbackHTML(curMu); h += '</div>'; curMu = null; };
    const bw = curBW();
    a.items.forEach((it, i) => {
      const ex = EX[it.exId]; if (!ex) return;
      if (ex.muscle !== curMu) { close(); curMu = ex.muscle; h += `<div class="card grp"><span class="grp-lbl">${esc(ex.muscle)}</span>`; }
      else h += '<div class="mv-sep"></div>';
      lastI = i;
      const L = loadOf(ex), asst = L === 'assist';
      h += `<div class="mv"><div class="row" style="align-items:flex-start"><button class="ex-hd sp" title="History and details" onclick="G.exInfo(${i})"><span class="ex-l1"><b class="ex-nm">${esc(ex.name)}</b><span class="ex-chev" aria-hidden="true">›</span></span><span class="xs mut num" style="display:block;margin-top:3px">${it.min}–${it.max} reps${wowPill(it, i)}</span></button><button class="ico ghost" title="Swap exercise" onclick="G.swap(${i})">${ICONS.swap}</button><button class="ico ghost" title="More" aria-label="More options" onclick="G.more(${i})">${ICONS.more}</button></div>
        <div style="height:8px"></div>
        <div class="lbl"><span>Set</span><span>${asst ? 'Assist' : L === 'bw' ? '+' + Shell.uW() : Shell.uW()}</span><span>Reps</span><span>RIR</span><span>Done</span></div>`;
      let wn = 0;
      it.sets.forEach((st, j) => {
        const lab = st.t ? TLBL[st.t] : String(++wn);
        h += `<div class="setrow ${st.done ? 'done' : ''} ${st.t ? 't-' + st.t : ''}"><button class="n" title="Set type" onclick="G.stAsk(${i},${j})">${lab}</button>
          <input id="w_${i}_${j}" type="number" inputmode="decimal" step="any" value="${fw(st.w)}" placeholder="0" onfocus="Shell.fzIn(this)" onblur="Shell.fzOut(this)" oninput="G.sv(${i},${j},'w',this.value)">
          <input id="r_${i}_${j}" type="number" inputmode="numeric" value="${st.r === '' ? '' : st.r}" onfocus="Shell.fzIn(this)" onblur="Shell.fzOut(this)" oninput="G.sv(${i},${j},'r',this.value)">
          <input id="i_${i}_${j}" type="number" inputmode="numeric" min="0" max="10" value="${st.rir === '' || st.rir == null ? '' : st.rir}" placeholder="${st.t === 'W' ? '' : '–'}" onfocus="Shell.fzIn(this)" onblur="Shell.fzOut(this)" oninput="G.sv(${i},${j},'rir',this.value)">
          <button class="chk" onclick="G.chk(${i},${j})">${st.done ? '✓' : '○'}</button></div>`;
      });
      h += `<div class="row" style="margin-top:10px;gap:6px"><button class="sm" onclick="G.addSet(${i})">+ Set</button><button class="sm ghost" onclick="G.rmSet(${i})">− Set</button><input style="min-height:34px;padding:6px 10px;font-size:13px" placeholder="Exercise note…" value="${esc(it.note)}" oninput="G.note(${i},this.value)"></div>${mvFeedbackHTML(i)}</div>`;
    });
    close();
    if (!a.items.length) h += `<div class="card" style="text-align:center;padding:28px 16px"><b style="font-size:16px">Blank canvas.</b><div class="sm mut" style="margin:4px 0 16px">Add your first exercise and get after it.</div><button class="pri" onclick="G.sAdd()">+ Add exercise</button></div>`;
    else h += `<button class="ghost" style="width:100%;margin:0 0 12px" onclick="G.sAdd()">+ Add exercise</button>`;
    h += `<textarea rows="2" placeholder="Workout notes…" oninput="G.wnote(this.value)">${esc(a.note || '')}</textarea><div style="height:12px"></div>`
      + (a.quick && a.items.length ? `<div class="g2"><button onclick="G.wSaveAsk('session')">Save as template</button><button class="pri" onclick="G.finish()">Finish workout</button></div>` : `<button class="pri" style="width:100%" onclick="G.finish()">Finish workout</button>`);
    return h;
  }

  /** Plan items for one muscle in today's workout (what feedback adjusts). */
  function fbTargets(mu) {
    const a = S.active, m = S.mesos.find(x => x.id === a.mesoId), day = m && m.days.find(d => d.id === a.dayId);
    return { m, day, items: day ? day.items.filter(it => EX[it.exId] && EX[it.exId].muscle === mu) : [] };
  }
  /** Most sets this muscle may reach in today's workout plan: per-session cap, weekly ceiling, session size. */
  function fbRoom(m, mu, items) {
    const day = m.days.find(d => d.id === S.active.dayId);
    const weekSets = m.days.reduce((a, d) => a + d.items.reduce((b, it) => b + (EX[it.exId] && EX[it.exId].muscle === mu ? +it.sets || 0 : 0), 0), 0);
    const daySets = day ? day.items.reduce((a, it) => a + (+it.sets || 0), 0) : 0;
    return C.addRoom({ muscle: mu, prio: prioOf(m, mu), items, weekSets, daySets });
  }
  /** movements of a muscle in the open workout (what the per-movement questions ask about) */
  const fbExIds = (mu) => [...new Set(S.active.items.filter(it => EX[it.exId] && EX[it.exId].muscle === mu).map(it => it.exId))];
  /** Preview of what the answers do next week: {delta, changes:[{name, from, to}], capped} */
  function fbPreview(mu) {
    const a = S.active, f = (a.fb || {})[mu], { m, items } = fbTargets(mu);
    if (!m || !C.fbComplete(f, fbExIds(mu))) return null;
    const raw = C.volumeDelta(f, prioOf(m, mu));
    // at most one added set per muscle per week, however many sessions train it
    const weekly = raw > 0 && S.sessions.some(s => s.mesoId === m.id && s.week === a.week && s.fb && s.fb[mu] && s.fb[mu].delta > 0);
    const delta = weekly ? 0 : raw, copy = items.map(it => ({ sets: it.sets }));
    const ch = C.distributeSets(copy, delta, fbRoom(m, mu, items), C.fbPrefs(f, items));
    return { delta, weekly, changes: ch.map(c => ({ name: EX[items[c.i].exId].name, from: c.from, to: c.to })), capped: delta > 0 && !ch.length };
  }
  const fbQ = (k, val, act) => `<div class="fb-q"><div class="xs mut">${C.FB_Q[k].label}</div><div class="fb-opts">${C.FB_Q[k].opts.map(([v, l]) => `<button class="chip ${val === v ? 'sel' : ''}" onclick="${act(v)}">${l}</button>`).join('')}</div></div>`;
  /** Feedback runs for this muscle in the open workout: a mesocycle workout outside deload, muscle in today's plan. */
  function fbOn(mu) {
    const a = S.active, m = a && S.mesos.find(x => x.id === a.mesoId);
    return !!(m && !C.isDeload(m, a.week) && fbTargets(mu).items.length);
  }
  const fbOf = (mu) => (S.active.fb || {})[mu];
  const mvRated = (mu, exId) => { const f = fbOf(mu), mv = f && f.mv && f.mv[exId]; return !!(mv && mv.pump && mv.joint); };
  /** every set but warm-ups checked: for one movement (all its cards), or a whole muscle */
  const allDone = (sets) => sets.length > 0 && sets.every(st => st.done);
  const mvSetsDone = (exId) => allDone(S.active.items.filter(x => x.exId === exId).flatMap(x => x.sets.filter(st => st.t !== 'W')));
  const muSetsDone = (mu) => allDone(S.active.items.filter(x => EX[x.exId] && EX[x.exId].muscle === mu).flatMap(x => x.sets.filter(st => st.t !== 'W')));
  const muClosed = (mu) => { const f = fbOf(mu); return !!(f && f.closed && C.fbComplete(f, fbExIds(mu))); };
  /** The feedback pop-up to open for a muscle, or null. exId: the movement just finished (or tapped).
   * mode 'mv' = only that movement (editing it); 'mu' = the muscle questions (+ any movement still unrated).
   * Finishing a muscle's last movement asks that movement and the muscle in one sheet. */
  function fbPopFor(mu, exId, mode) {
    if (!S.active || !fbOn(mu)) return null;
    const f = fbOf(mu); if (f && f.skip) return null;
    const withMu = mode === 'mu' || (mode !== 'mv' && muSetsDone(mu) && !muClosed(mu));
    const ids = exId ? [exId] : [];
    if (withMu) fbExIds(mu).forEach(id => { if (!ids.includes(id) && !mvRated(mu, id) && mvSetsDone(id)) ids.push(id); });
    return ids.length || withMu ? { type: 'fbpop', mu, ids, withMu } : null;
  }
  /** One line under a movement once its last set is checked: rated (tap Edit) or a Rate button.
   * A movement listed twice is asked about once, under its last card. */
  function mvFeedbackHTML(i) {
    const a = S.active, it = a.items[i], ex = it && EX[it.exId];
    if (!ex || !fbOn(ex.muscle)) return '';
    const mu = ex.muscle, f = fbOf(mu);
    if (f && f.skip) return '';
    const same = a.items.map((x, k) => x.exId === it.exId ? k : -1).filter(k => k >= 0);
    if (same[same.length - 1] !== i) return '';
    const mv = (f && f.mv && f.mv[it.exId]) || {}, open = `G.fbPop('${esc(mu)}','${esc(it.exId)}'`;
    if (mv.pump && mv.joint) {
      const lbl = (k) => (C.FB_Q[k].opts.find(o => o[0] === mv[k]) || [])[1] || '';
      return `<div class="mvfb mvfb-min"><span class="xs mut sp">✓ Pump <b style="color:var(--tx2)">${esc(lbl('pump'))}</b> · Joint pain <b style="color:var(--tx2)">${esc(lbl('joint'))}</b></span><button class="sm ghost" onclick="${open},'mv')">Edit</button></div>`;
    }
    if (!mv.pump && !mv.joint && !mvSetsDone(it.exId)) return '';
    return `<div class="mvfb mvfb-min"><span class="xs mut sp">How did ${esc(ex.name)} feel?</span><button class="sm" onclick="${open})">Rate</button></div>`;
  }
  /** One line at the bottom of a muscle's card: rated (+ what it does next week), skipped, or a Rate button. */
  function feedbackHTML(mu) {
    if (!fbOn(mu)) return '';
    const f = fbOf(mu), open = `G.fbPop('${esc(mu)}','','mu')`;
    if (f && f.skip) return `<div class="fb fb-min"><span class="xs dim sp">Feedback skipped</span><button class="sm ghost" onclick="G.fbSkip('${esc(mu)}',false)">Rate ${esc(mu)}</button></div>`;
    if (muClosed(mu)) {
      const pv = fbPreview(mu), net = pv ? pv.changes.reduce((x, c) => x + c.to - c.from, 0) : 0;
      return `<div class="fb fb-min"><span class="xs mut sp">✓ ${esc(mu)} rated${pv ? ` · <b class="num" style="color:var(--tx2)">${net > 0 ? '+' + net : net < 0 ? net : '±0'} set${Math.abs(net) === 1 ? '' : 's'}</b> next week` : ''}</span><button class="sm ghost" onclick="${open}">Edit</button></div>`;
    }
    if (!muSetsDone(mu) && !(f && (f.sore || f.work))) return '';
    return `<div class="fb fb-min"><span class="xs mut sp">How did ${esc(mu)} feel overall?</span><button class="sm" onclick="${open}">Rate</button></div>`;
  }
  /** The feedback sheet: pump + joint pain for the movement(s), and soreness + workload for the muscle
   * when it was the muscle's last movement. Movement-only sheets close themselves once answered. */
  function fbPopHTML(q) {
    if (!S.active || !fbOn(q.mu)) return '';
    const mu = q.mu, f = fbOf(mu) || {}, ids = q.ids.filter(id => EX[id]);
    const one = ids.length === 1 && !q.withMu;
    const title = one ? `How did ${esc(EX[ids[0]].name)} feel?` : q.withMu && !ids.length ? `How did ${esc(mu)} feel overall?` : `${esc(mu)} feedback`;
    let b = `<div class="row" style="align-items:flex-start;margin-bottom:2px"><h1 class="sp" style="font-size:20px;margin-bottom:0">${title}</h1><button class="sm ghost" onclick="G.fbSkip('${esc(mu)}',true)">Skip ${esc(mu)}</button></div>`;
    ids.forEach(id => {
      const mv = (f.mv && f.mv[id]) || {};
      b += `<div class="mvfb" style="margin-top:12px">${one ? '' : `<b class="sm">${esc(EX[id].name)}</b>`}`
        + C.FB_MV.map(k => fbQ(k, mv[k], v => `G.fbm('${esc(mu)}','${esc(id)}','${k}','${v}')`)).join('') + '</div>';
    });
    if (q.withMu) {
      b += `<div class="mvfb" style="margin-top:12px">${ids.length ? `<b class="sm">${esc(mu)} overall</b>` : ''}` + C.FB_MU.map(k => fbQ(k, f[k], v => `G.fb('${esc(mu)}','${k}','${v}')`)).join('');
      const miss = fbExIds(mu).filter(id => !ids.includes(id) && !mvRated(mu, id));
      if (miss.length) b += `<div class="xs" style="color:var(--warn);margin-top:8px">Rate pump and joint pain on ${esc(miss.map(id => EX[id] ? EX[id].name : 'each movement').join(', '))} too (tap Rate under it).</div>`;
      const pv = fbPreview(mu);
      if (pv) {
        const txt = pv.weekly ? `${esc(mu)} already gained a set this week — holding.` : pv.capped ? `${esc(mu)} is at its session, weekly or workout-size limit — holding sets.`
          : pv.delta === 0 || !pv.changes.length ? (pv.delta < 0 ? 'Every movement is already at 1 set — holding.' : `Holding ${esc(mu)} sets next week.`)
          : pv.changes.map(c => `${esc(c.name)} ${c.from} → ${c.to}`).join(' · ');
        const cls = pv.delta > 0 && pv.changes.length ? 'up' : pv.delta < 0 && pv.changes.length ? 'dn' : 'hd';
        const net = pv.changes.reduce((x, c) => x + c.to - c.from, 0);
        b += `<div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><span class="badge ${cls} num">${net > 0 ? '+' + net : net < 0 ? net : '±0'} set${Math.abs(net) === 1 ? '' : 's'} next week</span><span class="xs mut num">${txt}</span></div>`
          + `<div class="xs dim" style="margin-top:4px">Applies to this workout's plan when you finish.</div>`;
      }
      b += '</div>';
    }
    const done = q.withMu ? C.fbComplete(fbOf(mu), fbExIds(mu)) : ids.every(id => mvRated(mu, id));
    b += `<div class="g2" style="margin-top:14px"><button class="ghost" onclick="G.closeModal()">Later</button><button class="ok" ${done ? '' : 'disabled'} onclick="G.fbPopDone()">Done</button></div>`;
    return `<div class="modal" onclick="if(event.target===this)G.closeModal()"><div class="sheet">${b}</div></div>`;
  }

  // --- mesocycle tab
  function viewMeso() {
    if (ui.wiz) return viewWiz();
    if (ui.draft) return viewDraft();
    const m = activeMeso();
    let h = brandBar() + '<h1>Mesocycle</h1>';
    if (!m) h += `<div class="card"><p style="margin-bottom:0">No active mesocycle.</p></div>`;
    else {
      h += `<div class="card hero"><div class="row"><b class="sp" style="font-size:17px">${esc(m.name)}</b><span class="chip sel num">Week ${m.week}/${m.weeks}</span></div>
        <div class="mut xs" style="margin:5px 0 11px">Started ${dstr(m.start)}${m.early ? ` · Deloading early in week ${m.weeks} (planned ${m.planWeeks})` : m.deload ? ' · Deload final week' : ''}</div>
        <div class="chips">${[...new Set(m.days.flatMap(d => d.items.map(i => EX[i.exId] && EX[i.exId].muscle)))].filter(Boolean).map(mu => `<span class="chip ${prioOf(m, mu)}">${esc(mu)} · ${{ P: 'Priority', N: 'Normal', M: 'Maintain' }[prioOf(m, mu)]}</span>`).join('')}</div>
        <div class="row" style="margin-top:14px"><button class="sm" onclick="G.editMeso()">Edit plan</button><button class="sm" onclick="G.nextWeek()">Next week</button><span class="sp"></span><button class="sm ghost bad" onclick="G.endMeso()">End</button></div>
        ${deloadBtn(m)}
        <button class="sm ghost" style="margin-top:6px;padding-left:4px" onclick="G.pSaveAsk('meso')">Save as program template</button></div>`;
      const fx = isFixed(m);
      h += `<h2>Schedule</h2><div class="card"><div class="seg" style="margin-bottom:10px"><button class="${fx ? 'on' : ''}" onclick="G.schedMode('fixed')">Fixed weekdays</button><button class="${fx ? '' : 'on'}" onclick="G.schedMode('async')">Asynchronous</button></div>`
        + (fx ? m.days.map(d => `<div class="row sm" style="padding:6px 0;border-top:1px solid var(--line)"><span class="sp" style="color:var(--tx2)">${esc(d.name)}</span><select style="width:auto;min-height:36px;padding:4px 10px" onchange="G.dow('${d.id}',this.value)"><option value="">—</option>${[1, 2, 3, 4, 5, 6, 0].map(k => `<option value="${k}" ${d.dow === k ? 'selected' : ''}>${DOW[k]}</option>`).join('')}</select></div>`).join('')
          + '<div class="xs mut" style="margin-top:8px">Today shows the workout pinned to today, or a rest day. Training/rest-day calories (Food → Plan &amp; Coach) follow this schedule.</div>'
          : '<div class="xs mut">Workouts run in order, whenever you train. Mark today as a training or rest day on the Today tab to switch between training- and rest-day calories.</div>')
        + '</div>';
      h += '<h2>Training days</h2>';
      m.days.forEach(d => {
        h += `<div class="card"><div class="row" style="margin-bottom:8px"><b class="sp">${esc(d.name)}</b><span class="xs dim num">${d.items.length} lifts</span><button class="sm ghost" title="Save this day as a single-workout template" onclick="G.wSaveAsk('day','${d.id}')">Save as workout</button></div>`
          + d.items.map(it => `<div class="row sm" style="padding:6px 0;border-top:1px solid var(--line)"><span class="sp" style="color:var(--tx2)">${esc(EX[it.exId] ? EX[it.exId].name : '?')}</span><span class="mut xs num">${it.sets} × ${it.min}–${it.max}</span></div>`).join('') + '</div>';
      });
    }
    h += `<button class="pri" style="width:100%;margin-top:6px" onclick="G.newMeso()">+ New mesocycle</button>`;
    const old = S.mesos.filter(x => x.ended);
    if (old.length) {
      h += '<h2>Archived</h2>';
      old.slice().reverse().forEach(x => { h += `<div class="card sm row"><b class="sp">${esc(x.name)}</b><span class="mut xs num">${dstr(x.start)} · ${S.sessions.filter(s => s.mesoId === x.id).length} sessions</span><button class="sm ghost" title="Leave this block out of the AI coach summary (a test or abandoned block). Its workouts stay in your history." onclick="G.aiHideMeso('${x.id}')">${x.aiHide ? 'Hidden from AI' : 'Hide from AI'}</button></div>`; });
      h += '<div class="xs dim" style="margin-top:4px">Hide test or abandoned blocks from the AI coach summary. Blocks with no workouts are left out automatically.</div>';
    }
    return h;
  }

  function viewDraft() {
    const d = ui.draft, muscles = [...new Set(d.days.flatMap(x => x.items.map(i => EX[i.exId] && EX[i.exId].muscle)))].filter(Boolean);
    const { dir, comp, eff: vol } = planVol(d.days);
    muscles.push(...Object.keys(vol).filter(mu => muscles.indexOf(mu) < 0 && vol[mu] > 0));
    // guided builds only list muscles you'll actually log sets for (or that are still short of a direct
    // target); credit-only rows like Maintain biceps fed by rows read as "—" and are just noise
    if (d.fromWiz) for (let i = muscles.length - 1; i >= 0; i--) {
      const mu = muscles[i];
      if (!(dir[mu] > 0) && !(C.directTarget(mu, d.prio[mu] || 'N', dir, comp) > 0)) muscles.splice(i, 1);
    }
    const perDay = d.days.map(x => x.items.reduce((a, it) => a + (+it.sets || 0), 0));
    let h = brandBar()
      + (d.fromWiz && !d.editing ? `<div class="row" style="margin:2px 0 4px"><button class="sm ghost" style="padding-left:4px" onclick="G.wizStep('${d.fromWiz === 'freestyle' ? 'free' : 'split'}')">‹ Back</button><span class="sp"></span><span class="mut xs">Step 4 of 4</span></div>` : '')
      + `<h1>${d.asTmpl ? (d.tmplId ? 'Edit program template' : 'New program template') : d.editing ? 'Edit mesocycle' : d.fromWiz ? 'Exercises' : 'New mesocycle'}</h1>`;
    h += `<div class="card"><input value="${esc(d.name)}" placeholder="${d.asTmpl ? 'Program name' : 'Mesocycle name'}" oninput="gui_d('name',this.value)">
      <div class="g2" style="margin-top:10px"><label class="xs mut">Weeks<select onchange="gui_d('weeks',+this.value)">${[3, 4, 5, 6, 7, 8].map(n => `<option ${n === d.weeks ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="xs mut">Deload final week<div class="row" style="min-height:44px;margin-top:4px"><input type="checkbox" ${d.deload ? 'checked' : ''} onchange="gui_d('deload',this.checked)"><span class="sm" style="color:var(--tx2)">Half volume</span></div></label></div></div>`;
    if (d.asTmpl) h += `<div class="card notice sm" style="padding:10px 13px">Building a <b>program template</b>. Saving files it under More → Libraries → Templates; nothing starts.</div>`;
    if (d.fromAI) h += `<div class="card notice sm" style="padding:10px 13px">Imported from your AI coach${d.editing ? ' onto the current block' : ''}. Check the weekly sets below (amber = short of target), adjust anything, then ${d.editing ? 'save' : 'start it'}.</div>`;
    if (d.fromTmpl && !d.asTmpl) h += `<div class="card notice sm" style="padding:10px 13px">Loaded <b>${esc(d.fromTmpl)}</b>. Swap anything you like, then start it.</div>`;
    if (!d.editing && !d.fromWiz && !d.fromTmpl && !d.tmplId) h += `<div class="card"><label class="xs mut">${d.asTmpl ? 'Start from' : 'Load template'}<select onchange="G.tmpl(this.value);this.selectedIndex=0"><option value="">Choose a program…</option>${S.programs.length ? `<optgroup label="Your programs">${S.programs.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</optgroup>` : ''}${[...new Set(C.PROGRAMS.map(p => p.group))].map(g => `<optgroup label="${esc(g)}">${C.PROGRAMS.filter(p => p.group === g).map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</optgroup>`).join('')}</select></label></div>`;
    h += prioWarn(d.prio);
    const nRepl = d.days.reduce((a, x) => a + x.items.filter(it => it.repl && EX[it.repl]).length, 0);
    if (nRepl && !d.editing) h += `<div class="card notice sm" style="padding:10px 13px">${nRepl} lift${nRepl === 1 ? '' : 's'} stalled last block, so ${nRepl === 1 ? 'it was' : 'they were'} swapped for an alternate (marked below). Tap <b>Keep</b> to bring the original back. Lifts that rate well for you (pump and progress) were picked first.</div>`;
    h += '<h2>Weekly sets</h2>';
    h += muscles.length ? `<div class="card">${muscles.slice().sort((x, y) => C.DAY_ORDER.indexOf(x) - C.DAY_ORDER.indexOf(y)).map(mu => {
      // direct sets vs direct target, judged on the effective total so compound credit still counts
      const p = d.prio[mu] || 'N', v = dir[mu] || 0, t = Math.max(0, C.directTarget(mu, p, dir, comp)), ind = Math.round(C.indirectSets(mu, dir, comp) * 2) / 2;
      const off = (vol[mu] || 0) - C.weeklyTarget(mu, p);
      return `<div class="row" style="padding:6px 0;border-bottom:1px solid var(--line)"><span class="sp sm">${esc(mu)}</span>
        ${ind ? `<span class="xs dim num" style="margin-right:6px">+${ind}</span>` : ''}<span class="sm num" style="width:52px;text-align:right;color:${Math.abs(off) <= 2 ? 'var(--mut)' : off < 0 ? 'var(--warn)' : 'var(--acc-hi)'}">${t || v ? v + ' / ' + t : '—'}</span>
        <button class="chip ${p}" style="min-height:30px;width:88px" onclick="G.cyc('${esc(mu)}')">${{ P: 'Priority', N: 'Normal', M: 'Maintain' }[p]}</button></div>`;
    }).join('')}<div class="xs mut" style="margin-top:10px">Direct weekly sets vs. target: the sets you'll actually log for that muscle. <span class="dim">+n</span> is credit from compound lifts that also train it (presses → triceps, rows and pulldowns → biceps and rear delts, squats, lunges and hinges → glutes) counted at half a set, which is why those targets look low. Isolation lifts (flyes, leg extensions, leg curls) give no credit. Amber means the day layout leaves it short — spread it across another day. Sets per session: <b class="num">${perDay.join(' / ')}</b>${Math.max(...perDay) > C.SESSION_MAX ? ' <span style="color:var(--warn)">— over ' + C.SESSION_MAX + ', consider another day</span>' : ''}.</div></div>` : '<div class="card mut sm">Add exercises below to calculate weekly volume.</div>';
    h += '<h2>Days</h2>';
    d.days.forEach((day, di) => {
      h += `<div class="card"><div class="row"><input value="${esc(day.name)}" oninput="gui_day(${di},this.value)"><button class="ico" title="Duplicate day" onclick="G.dupDay(${di})">⧉</button><button class="ico ghost bad" title="Delete day" onclick="G.delDay(${di})">✕</button></div>`;
      day.items.forEach((it, ii) => {
        const ex = EX[it.exId];
        const rp = it.repl && EX[it.repl];
        h += `<div style="padding:10px 0;border-top:1px solid var(--line);margin-top:10px"><div class="row"><b class="sp sm">${esc(ex ? ex.name : '?')} ${rateTag(it.exId)}</b><span class="chip">${esc(ex ? ex.muscle : '')}</span><button class="ico ghost" onclick="G.swapD(${di},${ii})">${ICONS.swap}</button><button class="ico ghost" onclick="G.up(${di},${ii})">↑</button><button class="ico ghost bad" onclick="G.delItem(${di},${ii})">✕</button></div>
          ${rp ? `<div class="row xs" style="margin-top:6px;gap:6px"><span class="sp mut">Replaces <b style="color:var(--tx2)">${esc(rp.name)}</b>, which stalled last block</span><button class="sm ghost" onclick="G.keepOld(${di},${ii})">Keep ${esc(rp.name.length > 18 ? 'original' : rp.name)}</button></div>` : ''}
          <div class="g3" style="margin-top:8px"><label class="xs mut">Sets<input type="number" inputmode="numeric" value="${it.sets}" oninput="G.it(${di},${ii},'sets',this.value)"></label><label class="xs mut">Min reps<input type="number" inputmode="numeric" value="${it.min}" oninput="G.it(${di},${ii},'min',this.value)"></label><label class="xs mut">Max reps<input type="number" inputmode="numeric" value="${it.max}" oninput="G.it(${di},${ii},'max',this.value)"></label></div></div>`;
      });
      h += `<button class="sm" style="margin-top:10px" onclick="G.addEx(${di})">+ Exercise</button></div>`;
    });
    if (d.asTmpl) h += `<button onclick="G.addDay()" style="width:100%">+ Add day</button><div class="g2" style="margin-top:12px"><button onclick="G.cancelDraft()">Cancel</button><button class="pri" onclick="G.pTmplSave()">Save template</button></div>`;
    else h += `<button onclick="G.addDay()" style="width:100%">+ Add day</button><div class="g2" style="margin-top:12px"><button onclick="G.cancelDraft()">Cancel</button><button class="pri" onclick="G.saveDraft()">${d.editing ? 'Save changes' : 'Start mesocycle'}</button></div>
      <button class="ghost sm" style="width:100%;margin-top:8px" onclick="G.pSaveAsk('draft')">Save as program template</button>`;
    return h;
  }

  const WARN = 'style="color:var(--warn);border-color:rgba(217,180,100,.35)"';
  /** Over the recommended number of Priority muscles: allowed, but say what it costs */
  function prioWarn(prio) {
    const n = C.prioCount(prio); if (n <= C.MAX_PRIO) return '';
    return `<div class="card sm" ${WARN}><b>${n} Priority muscles.</b> More than ${C.MAX_PRIO} pushes total volume and fatigue up and recovery has to be shared; each one tends to grow less. Fine for a short specialization block. Otherwise move one to Normal.</div>`;
  }
  const FREE_MAX = 5;   // muscle groups per freestyle day before the builder warns
  // ---------- new mesocycle wizard ----------
  const SPLITS = { full: 'Full Body', 'upper-lower': 'Upper / Lower', freestyle: 'Freestyle' };
  function wizHead(title, sub, back) {
    return brandBar() + `<div class="row" style="margin:2px 0 4px"><button class="sm ghost" style="padding-left:4px" onclick="G.wizStep('${back}')">‹ Back</button><span class="sp"></span><span class="mut xs">${esc(sub)}</span></div><h1>${esc(title)}</h1>`;
  }
  function viewWiz() {
    const w = ui.wiz;
    if (w.step === 'mode') return brandBar() + `<h1>New mesocycle</h1>
      <div class="card tap hero" onclick="G.wizMode('guided')"><div class="row"><div class="sp"><b style="font-size:16px">Guided setup</b><div class="mut sm" style="margin-top:3px">Days → priorities → split type. Builds the plan and set counts for you, then you fine-tune exercises.</div></div><span class="chev">›</span></div></div>
      <div class="card tap" onclick="G.tkGo('prog')"><div class="row"><div class="sp"><b style="font-size:16px">Start from a program</b><div class="mut sm" style="margin-top:3px">Upper/lower, PPL, bro split, glute builder, superhero… or one you saved. Load it, tweak it, go.</div></div><span class="chev">›</span></div></div>
      <div class="card tap" onclick="G.wizMode('custom')"><div class="row"><div class="sp"><b style="font-size:16px">Custom builder</b><div class="mut sm" style="margin-top:3px">Jump straight to the exercise builder and build every day yourself.</div></div><span class="chev">›</span></div></div>
      <button class="ghost" style="width:100%;margin-top:4px" onclick="G.cancelDraft()">Cancel</button>`;

    if (w.step === 'days') return wizHead('Training days per week', 'Step 1 of 4', 'mode')
      + `<div class="card"><div class="chips" style="gap:8px">${[1, 2, 3, 4, 5, 6, 7].map(n => `<button class="chip ${w.days === n ? 'sel' : ''} num" style="min-height:52px;min-width:54px;font-size:17px;font-weight:600" onclick="G.wizDays(${n})">${n}</button>`).join('')}</div>
      <div class="xs mut" style="margin-top:12px">Choose how many sessions you want each week. You can rename or reorder days later.</div></div>
      <button class="pri" style="width:100%" onclick="G.wizStep('prio')">Next: priorities ›</button>`;

    if (w.step === 'prio') {
      // preview the real generator (two passes, actual lift picks) so these match step 4
      const prev = lastMeso(), prefer = new Set(prev ? prev.days.flatMap(d => d.items.map(i => i.exId)) : []);
      const pv = planVol(C.generatePlan({ days: w.days, prio: w.prio, type: w.type === 'upper-lower' ? 'upper-lower' : 'full', exercises: S.exercises, prefer, ratings: ratings() }));
      const dt = pv.dir, np = C.prioCount(w.prio);
      const rows = C.DAY_ORDER.map(mu => {
        const p = w.prio[mu] || 'N', ind = C.indirectSets(mu, pv.dir, pv.comp);
        return `<div class="row" style="padding:7px 0;border-bottom:1px solid var(--line)"><span class="sp sm">${esc(mu)}</span>
          <span class="mut xs num" style="width:92px;text-align:right">${dt[mu] || 0} sets${ind ? `<span class="dim"> +${Math.round(ind * 2) / 2}</span>` : ''}</span>
          <button class="chip ${p}" style="min-height:32px;width:94px" onclick="G.wizPrio('${esc(mu)}')">${{ P: 'Priority', N: 'Normal', M: 'Maintain' }[p]}</button></div>`;
      }).join('');
      return wizHead('Muscle priority', 'Step 2 of 4', 'days')
        + `<div class="card">${rows}<div class="xs mut" style="margin-top:12px">Direct weekly sets per muscle; <span class="dim">+n</span> is credit from compound lifts (presses for triceps, rows and pulldowns for biceps and rear delts, squats, lunges and hinges for glutes) counted at half a set. Flyes, leg extensions and leg curls give none. Exact numbers for your split show on step 4. Maintain holds near minimum effective volume, Normal sits in the productive middle, Priority pushes toward the top of MAV. Priority: <b class="num" ${np > C.MAX_PRIO ? 'style="color:var(--warn)"' : ''}>${np}</b> (${C.MAX_PRIO} recommended).</div></div>${prioWarn(w.prio)}
        <button class="pri" style="width:100%" onclick="G.wizStep('split')">Next: split type ›</button>`;
    }

    if (w.step === 'split') return wizHead('Split type', 'Step 3 of 4', 'prio')
      + `<div class="card tap" onclick="G.wizSplit('full')"><div class="row"><div class="sp"><b>Full Body</b><div class="mut sm" style="margin-top:3px">Upper and lower every session, volume spread across your ${w.days} days in contiguous muscle clusters.</div></div><span class="chev">›</span></div></div>
      <div class="card tap" onclick="G.wizSplit('upper-lower')"><div class="row"><div class="sp"><b>Upper / Lower</b><div class="mut sm" style="margin-top:3px">${w.days % 2 ? `${Math.ceil(w.days / 2)} upper, ${w.days - Math.ceil(w.days / 2)} lower — odd day goes to upper.` : `${w.days / 2} upper, ${w.days / 2} lower.`}</div></div><span class="chev">›</span></div></div>
      <div class="card tap" onclick="G.wizSplit('freestyle')"><div class="row"><div class="sp"><b>Freestyle</b><div class="mut sm" style="margin-top:3px">Pick which muscle groups you want to train on each day. Each one trains on every day you pick it.</div></div><span class="chev">›</span></div></div>`;

    if (w.step === 'free') {
      const rows = w.free.map((day, di) => `<div class="card"><div class="row"><b class="sp">Day ${di + 1}</b><span class="mut xs num">${day.filter(Boolean).length} groups</span></div>
        ${day.map((mu, si) => `<div class="row" style="margin-top:8px"><select onchange="G.freeSet(${di},${si},this.value)"><option value="">— none —</option>${C.DAY_ORDER.filter(x => x === mu || !day.some((o, k) => k !== si && o === x)).map(x => `<option ${x === mu ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>${day.length > 1 ? `<button class="ico ghost bad" onclick="G.freeDel(${di},${si})">✕</button>` : ''}</div>`).join('')}
        ${day.length < C.DAY_ORDER.length ? `<button class="sm" style="margin-top:10px" onclick="G.freeAdd(${di})">+ Muscle group</button>` : ''}
        ${day.filter(Boolean).length > FREE_MAX ? `<div class="xs" style="color:var(--warn);margin-top:8px">${day.filter(Boolean).length} groups on one day: long session, and the ones at the end train tired. Consider moving one to another day.</div>` : ''}</div>`).join('');
      const empty = w.free.some(d => !d.filter(Boolean).length);
      return wizHead('Muscle groups per day', 'Step 3 of 4', 'split') + rows
        + '<div class="xs mut" style="margin:0 2px 12px">A group trains on every day you pick it. Its weekly sets are spread across those days; if it has fewer sets than days, each day gets one set.</div>'
        + (empty ? '<div class="card sm" style="color:var(--warn);border-color:rgba(217,180,100,.35)">Every day needs at least one muscle group.</div>' : '')
        + `<button class="pri" style="width:100%" ${empty ? 'disabled' : ''} onclick="G.wizGen()">Build plan ›</button>`;
    }
    return '';
  }

  // --- templates tab: whole programs (mesocycles) and single workouts
  /** More → Libraries → Templates (the page header comes from the shell) */
  function templatesHTML() {
    if (ui.wdraft) return viewWDraft();
    const k = ui.tk === 'work' ? 'work' : 'prog';
    let h = `<div class="seg"><button class="${k === 'prog' ? 'on' : ''}" onclick="gui_set('tk','prog')">Programs</button><button class="${k === 'work' ? 'on' : ''}" onclick="gui_set('tk','work')">Workouts</button></div>`;
    const groups = (list) => [...new Set(list.map(t => t.group))];
    if (k === 'work') {
      h += `<div class="xs mut" style="margin:0 2px 12px">Single sessions you can run any time, outside your mesocycle. Each one progresses from the last time you ran it.</div>
        <div class="g2" style="margin-bottom:4px"><button class="pri" onclick="G.qStart('')">Empty workout</button><button onclick="G.wNew()">+ New template</button></div>`;
      if (S.wtemplates.length) h += '<h2>Your workouts</h2>' + S.wtemplates.map(wCard).join('');
      groups(C.WORKOUTS).forEach(g => { h += `<h2>${esc(g)}</h2>` + C.WORKOUTS.filter(t => t.group === g).map(wCard).join(''); });
      return h;
    }
    h += `<div class="xs mut" style="margin:0 2px 12px">Complete training blocks. Load one into the builder, swap anything, then start it.</div>
      <button style="width:100%;margin-bottom:4px" onclick="G.pNew()">+ New program template</button>`;
    if (S.programs.length) h += '<h2>Your programs</h2>' + S.programs.map(pCard).join('');
    groups(C.PROGRAMS).forEach(g => { h += `<h2>${esc(g)}</h2>` + C.PROGRAMS.filter(p => p.group === g).map(pCard).join(''); });
    return h;
  }
  function wCard(t) {
    return `<div class="card tap" onclick="G.tPrev('work','${esc(t.id)}')"><div class="row"><div class="sp"><b>${esc(t.name)}</b><div class="xs mut num" style="margin-top:3px">${wMeta(t)}</div></div><button class="pri sm" onclick="event.stopPropagation();G.qStart('${esc(t.id)}')">Start</button></div>${t.tag ? `<div class="sm mut" style="margin-top:8px">${esc(t.tag)}</div>` : ''}</div>`;
  }
  function pCard(p) {
    return `<div class="card tap" onclick="G.tPrev('prog','${esc(p.id)}')"><div class="row" style="align-items:flex-start"><div class="sp"><b>${esc(p.name)}</b><div class="xs mut num" style="margin-top:3px">${pMeta(p)}</div></div><span class="chev">›</span></div>${p.tag ? `<div class="sm mut" style="margin-top:8px">${esc(p.tag)}</div>` : ''}${prioChips(p)}</div>`;
  }
  /** Single-workout template editor */
  function viewWDraft() {
    const w = ui.wdraft, sets = w.items.reduce((a, it) => a + (+it.sets || 0), 0);
    let h = `<h2 style="margin-top:4px">${w.id ? 'Edit workout' : 'New workout template'}</h2>`;
    h += `<div class="card"><input value="${esc(w.name)}" placeholder="Name (e.g. 30 min until the pool party)" maxlength="48" oninput="gui_wd('name',this.value)">
      <label class="xs mut" style="display:block;margin-top:10px">Rest between sets<select onchange="gui_wd('rest',this.value?+this.value:null)"><option value="">Each exercise's own (default ${mmss(S.settings.rest)})</option>${[30, 45, 60, 75, 90, 120, 150, 180].map(x => `<option value="${x}" ${w.rest === x ? 'selected' : ''}>${mmss(x)} for every set</option>`).join('')}</select></label>
      <div class="xs mut num" style="margin-top:10px">${w.items.length} exercises · ${sets} sets · ~${C.estMinutes(w.items, w.rest, (it) => restOf(EX[it.exId]))} min</div></div>`;
    h += '<h2>Exercises</h2><div class="card">';
    w.items.forEach((it, ii) => {
      const ex = EX[it.exId];
      h += `<div style="padding:10px 0;${ii ? 'border-top:1px solid var(--line);' : ''}"><div class="row"><b class="sp sm">${esc(ex ? ex.name : '?')}</b><span class="chip">${esc(ex ? ex.muscle : '')}</span><button class="ico ghost" onclick="G.wdSwap(${ii})">${ICONS.swap}</button><button class="ico ghost" onclick="G.wdUp(${ii})">↑</button><button class="ico ghost bad" onclick="G.wdDel(${ii})">✕</button></div>
        <div class="g3" style="margin-top:8px"><label class="xs mut">Sets<input type="number" inputmode="numeric" value="${it.sets}" oninput="G.wdIt(${ii},'sets',this.value)"></label><label class="xs mut">Min reps<input type="number" inputmode="numeric" value="${it.min}" oninput="G.wdIt(${ii},'min',this.value)"></label><label class="xs mut">Max reps<input type="number" inputmode="numeric" value="${it.max}" oninput="G.wdIt(${ii},'max',this.value)"></label></div></div>`;
    });
    if (!w.items.length) h += '<div class="sm mut" style="padding:4px 0 8px">No exercises yet.</div>';
    h += `<button class="sm" style="margin-top:10px" onclick="G.wdAdd()">+ Exercise</button></div>`;
    h += `<div class="g2" style="margin-top:6px"><button onclick="G.wdCancel()">Cancel</button><button class="pri" onclick="G.wdSave()">Save template</button></div>`
      + (w.id ? `<button class="ghost bad sm" style="width:100%;margin-top:8px" onclick="G.wDel('${esc(w.id)}')">Delete template</button>` : '');
    return h;
  }

  // --- progress tab
  function viewProg() {
    const m = activeMeso();
    let h = brandBar() + '<h1>Progress</h1>';
    const scope = m ? ui.scope : 'all';
    const sess = scope === 'meso' ? S.sessions.filter(s => s.mesoId === m.id) : S.sessions;
    if (m) h += `<div class="seg"><button class="${scope === 'meso' ? 'on' : ''}" onclick="gui_set('scope','meso')">This meso</button><button class="${scope === 'all' ? 'on' : ''}" onclick="gui_set('scope','all')">All time</button></div>`;
    const have = [...C.MUSCLES, 'Other'].filter(mu => S.exercises.some(e => e.muscle === mu && sess.some(s => s.items.some(i => i.exId === e.id))));
    // tier filter: Priority → Normal → Maintain → All. Until the user picks one, default to the first tier with logged lifts.
    const pf = !m ? 'all' : (ui.pf || ['P', 'N', 'M'].find(k => have.some(mu => prioOf(m, mu) === k)) || 'all');
    if (m) h += `<div class="seg">${[['P', 'Priority'], ['N', 'Normal'], ['M', 'Maintain'], ['all', 'All']].map(([k, l]) => `<button class="${pf === k ? 'on' : ''}" onclick="gui_set('pf','${k}')">${l}</button>`).join('')}</div>`;
    if (!sess.length) return h + '<div class="card mut sm">Log a workout to see progress, or restore a JSON backup in Data.</div>';
    const t0 = scope === 'meso' ? Math.min(m.start, ...sess.map(s => s.start)) : Math.min(...sess.map(s => s.start));
    const muscles = have.filter(mu => pf === 'all' || prioOf(m, mu) === pf);
    // chart: strength index
    const series = muscles.map((mu, i) => ({ name: mu, color: PALETTE[i % PALETTE.length], pts: C.muscleIndex(sess, S.exercises, mu, t0, bwAt) })).filter(s => s.pts.length);
    h += `<h2>Strength index <span class="xs dim" style="text-transform:none;letter-spacing:0">(est. 1RM · start = 100)</span></h2><div class="card">${lineChart(series, { yFmt: v => Math.round(v), xLab: x => scope === 'meso' ? 'W' + (x + 1) : dstr(t0 + x * C.WEEK) })}</div>`;
    // weekly sets
    if (m) {
      const wk = ui.pw || m.week;
      const inWk = s => s.mesoId === m.id && s.week === wk;
      const done = C.hardSetsByMuscle(S.sessions, EX, inWk), doneComp = C.hardSetsByMuscle(S.sessions, EX, inWk, notIso);
      const tgt = {}, tgtComp = {}; m.days.forEach(d => d.items.forEach(it => { const ex = EX[it.exId], mu = ex && ex.muscle; if (!mu) return; const n = C.plannedSets(it.sets, prioOf(m, mu), wk, m); tgt[mu] = (tgt[mu] || 0) + n; if (notIso(ex)) tgtComp[mu] = (tgtComp[mu] || 0) + n; }));
      const cred = (mu) => Math.round(C.indirectSets(mu, done, doneComp) * 2) / 2, credPlan = (mu) => Math.round(C.indirectSets(mu, tgt, tgtComp) * 2) / 2;
      const ms = Object.keys(tgt).filter(mu => pf === 'all' || prioOf(m, mu) === pf).sort((a, b) => C.MUSCLES.indexOf(a) - C.MUSCLES.indexOf(b));
      h += `<h2>Sets this week</h2><div class="card"><div class="row" style="margin-bottom:10px"><button class="ico" onclick="gui_pw(-1)">‹</button><b class="sp num" style="text-align:center">Week ${wk}${C.isDeload(m, wk) ? ' · Deload' : ''}</b><button class="ico" onclick="gui_pw(1)">›</button></div>`;
      // muscles with no direct work but planned compound credit get a row too
      const credOnly = Object.keys(C.OVERLAP).filter(mu => !tgt[mu] && credPlan(mu) >= 1 && (pf === 'all' || prioOf(m, mu) === pf));
      const all = ms.concat(credOnly).sort((a, b) => C.MUSCLES.indexOf(a) - C.MUSCLES.indexOf(b));
      all.forEach(mu => {
        const d = done[mu] || 0, t = tgt[mu] || 0, c = cred(mu);
        const crd = `<span class="xs dim num" style="width:38px;text-align:right">${c ? '+' + c : ''}</span>`;
        h += `<div class="row" style="padding:6px 0"><span style="width:94px" class="sm">${esc(mu)}</span><span class="chip ${prioOf(m, mu)}" style="width:24px;text-align:center;padding:2px 0">${prioOf(m, mu)}</span>`
          + (t ? `<div class="bar sp"><i style="width:${Math.min(100, d / t * 100)}%;background:${d >= t ? 'var(--ok)' : 'var(--acc)'}"></i></div>${crd}<span class="sm num mut" style="width:46px;text-align:right">${d}/${t}</span>`
            : `<span class="sp xs mut" style="padding-left:6px">via compounds</span>${crd}<span class="sm num mut" style="width:46px;text-align:right">—</span>`) + '</div>';
      });
      h += `<div class="xs mut" style="margin-top:8px">Direct sets logged vs. planned. <span class="dim">+n</span> is credit logged this week from compound lifts that also train the muscle, at half a set each (isolation lifts give none).</div></div>`;
    }
    // table
    h += '<h2>Muscle summary</h2><div class="card"><table><tr><th>Muscle</th><th>Tier</th><th>Index</th><th>Status</th></tr>';
    muscles.forEach(mu => {
      const pts = C.muscleIndex(sess, S.exercises, mu, t0, bwAt); if (!pts.length) return;
      const ch = pts[pts.length - 1].y - 100;
      const exs = S.exercises.filter(e => e.muscle === mu).map(e => C.exerciseSeries(sess, e.id, { mode: e.load, bwAt })).filter(a => a.length);
      const st = exs.filter(C.stalled).length;
      h += `<tr><td>${esc(mu)}</td><td><span class="chip ${m ? prioOf(m, mu) : ''}">${m ? prioOf(m, mu) : '–'}</span></td><td class="num" style="font-weight:600;color:${ch >= 0 ? 'var(--ok)' : 'var(--bad)'}">${ch >= 0 ? '+' : ''}${ch.toFixed(1)}%</td><td class="xs ${st ? '' : 'mut'}" style="${st ? 'color:var(--warn)' : ''}">${st ? '⚠ ' + st + ' stalled' : exs.length + (exs.length === 1 ? ' lift' : ' lifts')}</td></tr>`;
    });
    h += '</table></div>';
    // exercise detail
    const exWith = S.exercises.filter(e => C.exerciseSeries(sess, e.id, { mode: e.load, bwAt }).length).sort((a, b) => a.name.localeCompare(b.name));
    const sel = ui.exSel && exWith.find(e => e.id === ui.exSel) ? ui.exSel : (exWith[0] && exWith[0].id);
    if (sel) {
      const ser = C.exerciseSeries(sess, sel, { mode: EX[sel].load, bwAt });
      h += `<h2>Exercise trend</h2><div class="card"><select onchange="gui_set('exSel',this.value)">${exWith.map(e => `<option value="${e.id}" ${e.id === sel ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select><div style="height:10px"></div>`
        + lineChart([{ name: 'e1RM', color: PALETTE[0], pts: ser.map((p, i) => ({ x: i, y: Shell.toDisp(p.e1) })) }], { xLab: x => dstr(ser[x] ? ser[x].t : 0), yFmt: v => Math.round(v) });
      const rows = sess.filter(s => s.items.some(i => i.exId === sel)).sort((a, b) => b.start - a.start).slice(0, 6);
      h += '<table style="margin-top:10px">' + rows.map(s => `<tr><td class="mut xs" style="width:68px">${dstr(s.start)}</td><td class="sm num">${esc(setStr(s.items.filter(i => i.exId === sel).flatMap(i => i.sets)))}</td></tr>`).join('') + '</table>'
        + (loadOf(EX[sel]) !== 'ext' ? `<div class="xs dim" style="margin-top:8px">1RM uses bodyweight ${loadOf(EX[sel]) === 'assist' ? '− assistance' : '+ added load'}.</div>` : '') + '</div>';
    }
    return h;
  }

  // --- sections for the shell's More tab
  function settingsHTML() {
    return `<div class="card">
      <label class="xs mut">Default rest timer (s)<input type="number" inputmode="numeric" value="${S.settings.rest}" onchange="G.setting('rest',+this.value||0)"></label>
      <label class="xs mut" style="display:block;margin-top:10px">Increase weight when last set…<select onchange="G.setting('trigger',this.value)"><option value="exceed" ${S.settings.trigger === 'exceed' ? 'selected' : ''}>exceeds max reps (e.g. 13 on 8–12)</option><option value="hit" ${S.settings.trigger === 'hit' ? 'selected' : ''}>reaches max reps (12 on 8–12)</option></select></label>
      <label class="row" style="margin-top:12px;cursor:pointer"><input type="checkbox" ${S.settings.dropBelow ? 'checked' : ''} onchange="G.setting('dropBelow',this.checked)"><span class="sm" style="color:var(--tx2)">Drop one increment if last set falls below min reps</span></label>
      <label class="xs mut" style="display:block;margin-top:10px">Warm-up ramp<select onchange="G.setting('warm',this.value)">${Object.entries(C.WARMUP_SCHEMES).map(([k, v]) => `<option value="${k}" ${S.settings.warm === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label></div>`;
  }
  function historyHTML() {
    const list = [...S.sessions].sort((a, b) => b.start - a.start); const shown = ui.histAll ? list : list.slice(0, 15);
    let h = '<div class="card" style="padding:4px 15px">' + (shown.map(s => {
      const open = ui.openSess === s.id, n = s.items.reduce((a, i) => a + i.sets.filter(x => x.done && x.t !== 'W').length, 0);
      return `<div class="li" style="display:block"><div class="row" onclick="G.openS('${s.id}')"><div class="sp"><b>${esc(s.name)}</b>${s.quick ? ' <span class="chip" style="padding:1px 7px;font-size:11px">Quick</span>' : ''}<div class="mut xs num">${dstr(s.start)}${s.week ? ' · W' + s.week : ''} · ${n} sets</div></div><span class="chev">${open ? '▾' : '▸'}</span></div>
        ${open ? s.items.map(i => `<div class="sm" style="margin-top:8px"><b>${esc(EX[i.exId] ? EX[i.exId].name : '?')}</b><div class="mut xs num" style="margin-top:2px">${esc(setStr(i.sets))}${i.sets.some(x => x.t === 'W' && x.done) ? ` <span class="dim">+ ${i.sets.filter(x => x.t === 'W' && x.done).length} warm-up</span>` : ''}</div></div>`).join('')
          + (s.fb ? `<div class="xs mut" style="margin-top:8px">Feedback: ${Object.entries(s.fb).filter(([, f]) => !f.skip).map(([mu, f]) => esc(mu) + (f.delta ? ' ' + (f.delta > 0 ? '+' : '') + f.delta + ' sets' : ' held')).join(' · ') || 'skipped'}</div>` : '') + `<button class="sm bad" style="margin-top:10px" onclick="G.delSess('${s.id}')">Delete workout</button>` : ''}</div>`;
    }).join('') || '<div class="mut sm" style="padding:12px 0">No workouts logged yet.</div>') + '</div>';
    if (list.length > 15 && !ui.histAll) h += `<button class="ghost" style="width:100%" onclick="gui_set('histAll',true)">Show all ${list.length}</button>`;
    return h;
  }
  function libraryHTML() {
    return `<div class="card"><button class="sm pri" onclick="G.exEdit(null)">+ New exercise</button><div style="margin-top:8px">${[...C.MUSCLES, 'Other'].map(mu => { const l = S.exercises.filter(e => e.muscle === mu); return l.length ? `<div class="xs dim" style="margin-top:14px;text-transform:uppercase;letter-spacing:.08em;font-weight:600">${mu}</div>` + l.map(e => `<div class="li" onclick="G.exEdit('${e.id}')"><span class="sp sm">${esc(e.name)}</span><span class="mut xs num">${esc(e.type || 'Other')}${e.load === 'bw' ? ' · BW+' : e.load === 'assist' ? ' · Assist' : ''} · ${e.min}–${e.max} · +${fw(e.inc)}${Number.isFinite(e.rest) ? ' · ' + mmss(e.rest) : ''}</span></div>`).join('') : ''; }).join('')}</div></div>`;
  }
  /** Today-tab card: resume, next session this week, or set up a block. Every state but a workout in progress gets the quick-workout row. */
  function todayCard() {
    const html = todayCardInner();
    return S.active ? html : html.replace(/<\/div>$/, `<button class="qk-row" onclick="G.qOpen()"><span class="qk-ic">${ICONS.bolt}</span><span class="sp" style="text-align:left"><b class="sm">Quick workout</b><span class="xs mut" style="display:block;font-weight:400">From a template or build it as you go</span></span><span class="chev">›</span></button></div>`);
  }
  function todayCardInner() {
    if (S.active) {
      const a = S.active, done = a.items.reduce((c, it) => c + it.sets.filter(x => x.done && x.t !== 'W').length, 0), tot = a.items.reduce((c, it) => c + it.sets.filter(x => x.t !== 'W').length, 0);
      return `<div class="card hero"><div class="row"><div class="sp"><div class="xs mut" style="text-transform:uppercase;letter-spacing:.08em">Workout in progress</div><b style="font-size:17px">${esc(a.name)}</b><div class="xs mut num" style="margin-top:3px">${done}/${tot} sets · started ${tstr(a.start)}</div></div><button class="pri sm" onclick="G.go('train')">Resume</button></div></div>`;
    }
    const m = activeMeso();
    if (!m) return `<div class="card"><div class="row"><div class="sp"><div class="xs mut" style="text-transform:uppercase;letter-spacing:.08em">Training</div><b>No active training block</b><div class="xs mut" style="margin-top:3px">Build a mesocycle to get weights and volume planned for you.</div></div><button class="pri sm" onclick="G.newMeso()">Create</button></div></div>`;
    const doneDays = new Set(S.sessions.filter(s => s.mesoId === m.id && s.week === m.week).map(s => s.dayId));
    const next = m.days.find(d => !doneDays.has(d.id)), dl = C.isDeload(m, m.week);
    const todayDone = S.sessions.filter(s => C.fmtDate(s.start) === C.fmtDate(Date.now()));
    const head = `<div class="xs mut" style="text-transform:uppercase;letter-spacing:.08em">${esc(m.name)} · ${dl ? 'Deload' : 'Week ' + m.week + '/' + m.weeks} · ${doneDays.size}/${m.days.length} done</div>`;
    if (!next) return `<div class="card"><div class="row"><div class="sp">${head}<b>Week complete</b>${todayDone.length ? `<div class="xs mut" style="margin-top:3px">Trained today: ${esc(todayDone.map(s => s.name).join(', '))}</div>` : ''}</div><button class="pri sm" onclick="G.go('train')">${m.week < m.weeks ? 'Next week' : 'Finish block'}</button></div></div>`;
    let pick = next, label = 'Next';
    if (isFixed(m)) {
      const td = new Date().getDay(), todays = m.days.filter(d => d.dow === td && !doneDays.has(d.id));
      if (todays.length) { pick = todays[0]; label = 'Today'; }
      else {
        // rest day (or today's already done): point at the next pinned, unfinished workout this week
        const ahead = m.days.filter(d => Number.isInteger(d.dow) && !doneDays.has(d.id)).sort((a, b) => ((a.dow - td + 7) % 7) - ((b.dow - td + 7) % 7));
        const up = ahead[0] || next;
        const restTitle = m.days.some(d => d.dow === td) ? 'Done for today' : 'Rest day';
        return `<div class="card"><div class="row"><div class="sp">${head}<b style="font-size:16px">${restTitle}</b><div class="xs mut num" style="margin-top:3px">Up next: ${esc(up.name)}${Number.isInteger(up.dow) ? ' · ' + DOW[up.dow] : ''}${todayDone.length ? ' · trained today: ' + esc(todayDone.map(s => s.name).join(', ')) : ''}</div></div><button class="sm" onclick="G.start('${up.id}');G.go('train')">Start anyway</button></div></div>`;
      }
    }
    const sets = pick.items.reduce((a, it) => a + C.plannedSets(it.sets, prioOf(m, EX[it.exId] && EX[it.exId].muscle), m.week, m), 0);
    return `<div class="card"><div class="row"><div class="sp">${head}<b style="font-size:16px">${label}: ${esc(pick.name)}</b><div class="xs mut num" style="margin-top:3px">${pick.items.length} exercises · ${sets} sets${todayDone.length ? ' · trained today: ' + esc(todayDone.map(s => s.name).join(', ')) : ''}</div></div><button class="pri sm" onclick="G.start('${pick.id}');G.go('train')">Start</button></div></div>`;
  }

  // --- workout summary
  /** Snapshot of a finished session, built before `last` is stripped: totals, PRs, per-muscle and per-lift verdicts. */
  function buildSummary(a, fbNet) {
    const m = S.mesos.find(x => x.id === a.mesoId), bw = curBW(), prior = S.sessions;
    const lifts = [], mus = {};
    let sets = 0, vol = 0, prs = 0, firsts = 0;
    a.items.forEach(it => {
      const ex = EX[it.exId]; if (!ex) return;
      const L = loadOf(ex), done = it.sets.filter(x => x.done);
      const cur = C.perfSummary(done, { mode: L, bw }); if (!cur.n) return;
      sets += cur.n; vol += cur.vol;
      const hist = C.exerciseSeries(prior, it.exId, { mode: L, bwAt });
      const best = hist.length ? Math.max(...hist.map(p => p.e1)) : 0;
      const pr = !!(best > 0 && cur.e1 > best * 1.001), first = !hist.length;
      if (pr) prs++; if (first) firsts++;
      const prev = it.last && it.last.sets.length ? C.perfSummary(it.last.sets, { mode: L, bw: it.last.bw }) : null;
      const cmp = prev ? C.wowCompare(prev, cur) : null;
      let nxt = null;
      if (m && done.some(x => C.isWork(x) && x.r > 0)) {
        const nWork = Math.max(1, done.filter(x => x.t !== 'W').length), nextDl = !!(m.deload && a.week + 1 === m.weeks);
        nxt = C.suggest({ min: it.min, max: it.max }, done, { n: nextDl ? Math.max(1, Math.round(nWork / 2)) : nWork, rir: 2, deload: nextDl, trigger: S.settings.trigger, dropBelow: S.settings.dropBelow, inc: ex.inc, load: L, bw });
      }
      lifts.push({ name: ex.name, muscle: ex.muscle, L, top: cur.top, e1: cur.e1, n: cur.n, pr, first, cmp, nxt });
      const g = mus[ex.muscle] || (mus[ex.muscle] = { sets: 0, pcts: [], up: 0, down: 0, flat: 0 });
      g.sets += cur.n;
      if (cmp) { g[cmp.dir]++; if (cmp.basis === 'e1') g.pcts.push(cmp.pct); }
    });
    const muscles = Object.keys(mus).sort((x, y) => C.DAY_ORDER.indexOf(x) - C.DAY_ORDER.indexOf(y)).map(mu => {
      const g = mus[mu], pct = g.pcts.length ? Math.round(g.pcts.reduce((p, c) => p + c, 0) / g.pcts.length * 10) / 10 : null;
      const dir = pct != null ? (pct >= 0.5 ? 'up' : pct <= -0.5 ? 'down' : 'flat') : g.up > g.down ? 'up' : g.down > g.up ? 'down' : (g.flat ? 'flat' : null);
      return { mu, sets: g.sets, pct, dir, prio: m ? prioOf(m, mu) : '', delta: fbNet && fbNet[mu] != null ? fbNet[mu] : null };
    });
    let next = null;
    if (m) {
      const doneDays = new Set(prior.filter(x => x.mesoId === m.id && x.week === m.week).map(x => x.dayId)); doneDays.add(a.dayId);
      const nd = m.days.find(d => !doneDays.has(d.id)); next = nd ? nd.name : (m.week < m.weeks ? 'Week ' + (m.week + 1) : 'Block complete');
    }
    return { name: a.name, week: m ? a.week : null, deload: !!(m && C.isDeload(m, a.week)), dur: (a.end || Date.now()) - a.start, sets, vol, prs, firsts, lifts, muscles, next };
  }
  function summaryHTML(q) {
    const r = q.data, ARR = { up: '▲', flat: '▶', down: '▼' };
    const pc = (c) => !c ? '' : c.basis === 'e1' ? (c.dir === 'flat' ? 'level' : (c.pct > 0 ? '+' : '') + c.pct + '%') : (c.diff > 0 ? '+' : '') + c.diff + ' reps';
    const tile = (v, l) => `<div class="sum-t"><b class="num">${v}</b><span class="xs mut">${l}</span></div>`;
    const volD = Math.round(Shell.toDisp(r.vol));
    let h = `<div class="modal" onclick="if(event.target===this)G.closeSummary()"><div class="sheet sum"><div class="row" style="align-items:flex-start"><div class="sp"><div class="xs mut" style="text-transform:uppercase;letter-spacing:.08em">Workout complete${r.week ? ' · ' + (r.deload ? 'Deload' : 'Week ' + r.week) : ''}</div><h1 style="font-size:22px;margin:2px 0 0">${esc(r.name)}</h1></div><button class="ico ghost" aria-label="Close" onclick="G.closeSummary()">✕</button></div>`;
    h += `<div class="sum-tiles">${tile(C.fmtDur(r.dur), 'Duration')}${tile(r.sets, 'Hard sets')}${tile(volD >= 10000 ? (Math.round(volD / 100) / 10) + 'k' : volD.toLocaleString(), 'Volume (' + Shell.unit() + ')')}${tile(r.prs, r.prs === 1 ? 'PR' : 'PRs')}</div>`;
    if (r.prs) h += `<div class="sum-pr">🏆 ${r.prs === 1 ? 'New estimated 1RM PR' : r.prs + ' new estimated 1RM PRs'}: ${r.lifts.filter(l => l.pr).map(l => esc(l.name)).join(', ')}</div>`;
    else if (r.firsts && r.firsts === r.lifts.length) h += `<div class="sum-pr dim">Baselines set on ${r.firsts} ${r.firsts === 1 ? 'lift' : 'lifts'}. PRs start counting next time.</div>`;
    h += `<h2>Muscle groups</h2><div class="card" style="margin-bottom:0"><table><tr><th>Muscle</th><th style="text-align:right">Sets</th><th style="text-align:right">vs last</th><th style="text-align:right">Next wk</th></tr>`;
    r.muscles.forEach(g => {
      const vs = g.dir ? `<span class="wow ${g.dir}">${ARR[g.dir]} ${g.pct != null ? (g.dir === 'flat' ? 'level' : (g.pct > 0 ? '+' : '') + g.pct + '%') : ''}</span>` : '<span class="dim xs">new</span>';
      const nx = g.delta == null ? '<span class="dim xs">–</span>' : g.delta === 0 ? '<span class="mut xs">hold</span>' : `<b class="num" style="color:${g.delta > 0 ? 'var(--ok)' : 'var(--warn)'}">${g.delta > 0 ? '+' : ''}${g.delta} set${Math.abs(g.delta) === 1 ? '' : 's'}</b>`;
      h += `<tr><td>${g.prio ? `<span class="chip ${g.prio}" style="padding:1px 6px;margin-right:6px">${g.prio}</span>` : ''}${esc(g.mu)}</td><td class="num" style="text-align:right">${g.sets}</td><td style="text-align:right">${vs}</td><td style="text-align:right">${nx}</td></tr>`;
    });
    h += `</table><div class="xs dim" style="padding:6px 0 2px">vs last = average change in best estimated 1RM per lift. Next wk = set changes from your pump/soreness/workload ratings.</div></div>`;
    h += `<h2>Lifts</h2><div class="card" style="margin-bottom:0">`;
    r.lifts.forEach(l => {
      const top = l.top ? (l.L === 'bw' ? 'BW' + (l.top.w ? '+' + fw(l.top.w) : '') : l.L === 'assist' ? '−' + fw(l.top.w) : fw(l.top.w)) + ' × ' + l.top.r : '';
      const nx = l.nxt ? ({ up: '▲ ' + (l.L === 'assist' ? 'less assist ' : '') + fw(l.nxt.to), down: '▼ ' + fw(l.nxt.to), hold: '▶ beat the reps', deload: 'deload', rec: '' }[l.nxt.mode] || '') : '';
      h += `<div class="sum-l"><div class="sp"><div class="sm" style="font-weight:600">${esc(l.name)}${l.pr ? ' <span class="chip ok-chip" style="padding:1px 6px">PR</span>' : ''}</div><div class="xs mut num">${l.n} set${l.n === 1 ? "" : "s"} · top ${esc(top)}${l.e1 ? ' · e1RM ' + fw(Math.round(l.e1)) : ''}</div></div>
        <div style="text-align:right">${l.cmp ? `<span class="wow ${l.cmp.dir}">${ARR[l.cmp.dir]} ${pc(l.cmp)}</span>` : '<span class="dim xs">first time</span>'}${nx ? `<div class="xs mut num" style="margin-top:2px">next: ${esc(nx)}</div>` : ''}</div></div>`;
    });
    h += `</div>${r.next ? `<div class="sm mut" style="margin:14px 2px 0">Up next: <b style="color:var(--tx)">${esc(r.next)}</b></div>` : ''}<button class="pri" style="width:100%;margin-top:14px" onclick="G.closeSummary()">Done</button></div></div>`;
    return h;
  }
  function finishAskHTML(q) {
    return `<div class="modal" onclick="if(event.target===this)G.closeModal()"><div class="sheet"><h1 style="font-size:20px;margin-bottom:4px">Finish with ${q.open} unchecked set${q.open === 1 ? '' : 's'}?</h1><div class="sm mut" style="margin-bottom:14px">Unchecked sets are dropped from the log. Planned sets for next week don't change.</div>
      <button class="pri" style="width:100%" onclick="G.finish(true)">Finish workout</button><button class="ghost" style="width:100%;margin-top:8px" onclick="G.closeModal()">Keep training</button></div></div>`;
  }

  // exercise editor: pattern + compound/isolation, '' = follow the name
  const patLbl = (p) => C.PATTERN_LABELS[p] || 'Own pattern';
  function patOpts(e) {
    const g = C.guessPattern(e.name);
    return `<option value="">Auto: ${esc(g ? patLbl(g) : 'own pattern')}</option>` + Object.entries(C.PATTERN_LABELS).map(([k, l]) => `<option value="${k}" ${e.pat === k ? 'selected' : ''}>${esc(l)}</option>`).join('');
  }
  function isoOpts(e) {
    const auto = C.isIso({ name: e.name, pat: e.pat, id: 'x' }) ? 'Isolation' : 'Compound';
    const cur = typeof e.iso === 'boolean' ? (e.iso ? 'i' : 'c') : '';
    return `<option value="">Auto: ${auto}</option><option value="c" ${cur === 'c' ? 'selected' : ''}>Compound</option><option value="i" ${cur === 'i' ? 'selected' : ''}>Isolation</option>`;
  }

  // --- modals
  function modalHTML() {
    const q = ui.modal;
    if (q.type === 'summary') return summaryHTML(q);
    if (q.type === 'aiimp') return ui.aiimp ? aiImpHTML() : '';
    if (q.type === 'finishAsk') return finishAskHTML(q);
    if (q.type === 'stype') {
      const it = S.active && S.active.items[q.i], st = it && it.sets[q.j]; if (!st) return '';
      const sub = { '': 'Counts toward volume and drives progression', W: 'Not counted in volume, progression or 1RM', D: 'Counts toward volume; no rest timer; no progression', M: 'Counts toward volume; short rest; no progression', F: 'Taken to failure (0 RIR); drives progression', X: 'Another machine or station than usual. Counts toward volume; skipped for progression and 1RM, so next time builds on your other history' };
      return `<div class="modal" onclick="if(event.target===this)G.closeModal()"><div class="sheet"><div class="xs mut" style="text-transform:uppercase;letter-spacing:.08em;margin:0 2px 8px">${esc(EX[it.exId].name)} · set ${q.j + 1}</div>
        <div class="menu">${Object.entries(C.SET_TYPES).map(([k, l]) => `<button class="mi ${(st.t || '') === k ? 'on' : ''}" onclick="G.stSet(${q.i},${q.j},'${k}')"><span class="mi-ic st-ic t-${k || 'N'}">${k || '#'}</span><span class="sp" style="text-align:left">${l}<span class="xs mut" style="display:block;font-weight:400;margin-top:1px">${sub[k]}</span></span></button>`).join('')}</div>
        <button class="ghost" style="width:100%;margin-top:8px" onclick="G.closeModal()">Cancel</button></div></div>`;
    }
    if (q.type === 'fbpop') return fbPopHTML(q);
    if (q.type === 'exinfo') return exInfoHTML(q.i);
    if (q.type === 'rest') {
      const it = S.active && S.active.items[q.i], ex = it && EX[it.exId]; if (!ex) return '';
      const cur = Number.isFinite(ex.rest) ? ex.rest : null;
      return `<div class="modal" onclick="if(event.target===this)G.closeModal()"><div class="sheet"><h1 style="font-size:20px;margin-bottom:4px">Rest timer</h1><div class="sm mut" style="margin-bottom:12px">${esc(ex.name)} · saved for this exercise everywhere</div>
        <div class="chips" style="gap:8px">${[45, 60, 90, 120, 150, 180, 240, 300].map(sec => `<button class="chip num ${cur === sec ? 'sel' : ''}" style="min-height:42px;min-width:64px" onclick="G.restSet(${q.i},${sec})">${mmss(sec)}</button>`).join('')}</div>
        <div class="row" style="margin-top:12px"><input id="rest_c" type="number" inputmode="numeric" placeholder="Custom seconds" value="${cur != null && ![45, 60, 90, 120, 150, 180, 240, 300].includes(cur) ? cur : ''}"><button onclick="G.restSet(${q.i},+document.getElementById('rest_c').value)">Set</button></div>
        <div class="g2" style="margin-top:12px"><button onclick="G.restSet(${q.i},null)" ${cur == null ? 'disabled' : ''}>Use default (${mmss(S.settings.rest)})</button><button class="ghost" onclick="G.closeModal()">Close</button></div></div></div>`;
    }
    if (q.type === 'pick') {
      return `<div class="modal" onclick="if(event.target===this)G.closeModal()"><div class="sheet pick"><div class="pick-hd"><div class="row"><input id="pq" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Search exercises…" value="${esc(q.q)}" oninput="G.pq(this.value)" onkeydown="if(event.key==='Enter')this.blur()" style="flex:1"><button class="pri" onclick="G.exEdit(null,true)">＋</button></div>
        <div class="chips hscroll" id="pmc" style="margin-top:10px">${pickChips('m')}</div><div class="chips hscroll" id="ptc" style="margin-top:6px">${pickChips('t')}</div></div><div id="pl" class="pick-list">${pickList()}</div></div></div>`;
    }
    if (q.type === 'menu') {
      const it = S.active && S.active.items[q.i], ex = it && EX[it.exId]; if (!ex) return '';
      return `<div class="modal" onclick="if(event.target===this)G.closeModal()"><div class="sheet"><div class="xs mut" style="text-transform:uppercase;letter-spacing:.08em;margin:0 2px 8px">${esc(ex.name)}</div>
        <div class="menu">${ITEM_MENU.map(o => { const sub = typeof o.sub === 'function' ? o.sub(it, ex) : o.sub, off = o.off && o.off(it, ex); return `<button class="mi ${o.cls || ''}" ${off ? 'disabled' : ''} onclick="${o.act}(${q.i})"><span class="mi-ic">${o.icon}</span><span class="sp" style="text-align:left">${esc(o.label)}<span class="xs mut" style="display:block;font-weight:400;margin-top:1px">${esc(off || sub)}</span></span></button>`; }).join('')}</div>
        <button class="ghost" style="width:100%;margin-top:8px" onclick="G.closeModal()">Cancel</button></div></div>`;
    }
    if (q.type === 'wow') return wowHTML(q.i);
    if (q.type === 'quick') {
      const row = (t) => `<div class="li" onclick="G.qStart('${esc(t.id)}')"><div class="sp"><b class="sm">${esc(t.name)}</b><div class="xs mut num">${wMeta(t)}</div></div><span class="chip sel">Start</span></div>`;
      let b = `<div class="row" style="align-items:flex-start;margin-bottom:6px"><div class="sp"><h1 style="font-size:20px;margin-bottom:2px">Quick workout</h1><div class="sm mut">No block required. Doesn't touch your mesocycle.</div></div><button class="ico ghost" aria-label="Close" onclick="G.closeModal()">✕</button></div>
        <div class="li" onclick="G.qStart('')"><span class="qk-ic">${ICONS.bolt}</span><div class="sp"><b class="sm">Empty workout</b><div class="xs mut">Pick exercises as you go</div></div><span class="chev">›</span></div>`;
      if (S.wtemplates.length) b += '<div class="sec-h">Your workouts</div>' + S.wtemplates.map(row).join('');
      [...new Set(C.WORKOUTS.map(t => t.group))].forEach(g => { b += `<div class="sec-h">${esc(g)}</div>` + C.WORKOUTS.filter(t => t.group === g).map(row).join(''); });
      b += `<button class="ghost" style="width:100%;margin-top:10px" onclick="G.tkGo('work')">Browse &amp; edit templates ›</button>`;
      return `<div class="modal" onclick="if(event.target===this)G.closeModal()"><div class="sheet">${b}</div></div>`;
    }
    if (q.type === 'tprev') {
      const t = q.kind === 'prog' ? findP(q.id) : findW(q.id); if (!t) return '';
      const mine = isMine(t), list = (rows) => rows.map(r => `<div class="row sm" style="padding:6px 0;border-top:1px solid var(--line)"><span class="sp" style="color:var(--tx2)">${esc(r.name)}</span><span class="mut xs num">${r.sets} × ${r.min}–${r.max}</span></div>`).join('');
      let b = `<div class="row" style="align-items:flex-start"><div class="sp"><h1 style="font-size:20px;margin-bottom:2px">${esc(t.name)}</h1><div class="xs mut num">${q.kind === 'prog' ? pMeta(t) : wMeta(t)}</div></div><button class="ico ghost" aria-label="Close" onclick="G.closeModal()">✕</button></div>`
        + (t.tag ? `<div class="sm" style="color:var(--tx2);margin-top:10px">${esc(t.tag)}</div>` : '') + (q.kind === 'prog' ? prioChips(t) : '');
      if (q.kind === 'prog') {
        b += daysOf(t).map(d => `<div class="card" style="margin:12px 0 0;padding:11px 14px"><div class="row" style="margin-bottom:4px"><b class="sp sm">${esc(d.name)}</b><span class="xs dim num">${setsOf(d.items)} sets</span></div>${list(itemRows(d.items))}</div>`).join('');
        b += `<button class="pri" style="width:100%;margin-top:14px" onclick="G.progUse('${esc(t.id)}')">Use this program</button>`
          + (mine ? `<div class="g2" style="margin-top:8px"><button onclick="G.pEdit('${esc(t.id)}')">Edit</button><button class="bad" onclick="G.pDel('${esc(t.id)}')">Delete</button></div>` : '');
      } else {
        b += `<div class="card" style="margin:12px 0 0;padding:6px 14px">${list(itemRows(t.items)).replace('border-top:1px solid var(--line)', 'border-top:0')}</div>`
          + `<button class="pri" style="width:100%;margin-top:14px" onclick="G.qStart('${esc(t.id)}')">Start workout</button>`
          + `<div class="g2" style="margin-top:8px">${mine ? `<button onclick="G.wEdit('${esc(t.id)}')">Edit</button><button class="bad" onclick="G.wDel('${esc(t.id)}')">Delete</button>` : `<button onclick="G.wCustomize('${esc(t.id)}')">Customize a copy</button><button class="ghost" onclick="G.closeModal()">Close</button>`}</div>`;
      }
      return `<div class="modal" onclick="if(event.target===this)G.closeModal()"><div class="sheet ex-sheet">${b}</div></div>`;
    }
    if (q.type === 'tname') {
      const what = q.kind === 'prog' ? 'program' : 'workout';
      return `<div class="modal" onclick="if(event.target===this)G.closeModal()"><div class="sheet"><h1 style="font-size:20px;margin-bottom:4px">Save ${what} template</h1>
        <div class="sm mut" style="margin-bottom:12px">${q.kind === 'prog' ? 'Days, exercises, sets, rep ranges and priorities. Find it under Train → Templates → Programs.' : 'Exercises, sets and rep ranges. Run it any time from Quick workout.'}</div>
        <input id="tn_name" value="${esc(q.name || '')}" maxlength="48" placeholder="Name" onkeydown="if(event.key==='Enter')G.tnameSave()">
        <div class="g2" style="margin-top:12px"><button class="ghost" onclick="G.closeModal()">Cancel</button><button class="pri" onclick="G.tnameSave()">Save</button></div></div></div>`;
    }
    if (q.type === 'remove') {
      const a = S.active, it = a && a.items[q.i], ex = it && EX[it.exId]; if (!ex) return '';
      const m = S.mesos.find(x => x.id === a.mesoId), day = m && m.days.find(d => d.id === a.dayId), slot = planSlot(day, it);
      const done = it.sets.filter(s => s.done).length, only = day && day.items.length <= 1;
      return `<div class="modal" onclick="if(event.target===this)G.closeModal()"><div class="sheet"><h1 style="font-size:20px;margin-bottom:6px">Remove ${esc(ex.name)}?</h1>
        ${done ? `<div class="card sm" style="color:var(--warn);border-color:rgba(217,180,100,.35);background:var(--warn-bg);margin:8px 0">${done} logged set${done === 1 ? '' : 's'} on this movement will be discarded.</div>` : ''}
        <div class="menu" style="margin-top:10px">
          <button class="mi" onclick="G.rmDo(${q.i},false)"><span class="sp" style="text-align:left">This workout only<span class="xs mut" style="display:block;font-weight:400;margin-top:1px">${a.quick ? 'Drop it from this session.' : 'Skip it today. It stays in the plan for next week.'}</span></span></button>
          ${a.quick ? '' : `<button class="mi bad" ${slot && !only ? '' : 'disabled'} onclick="G.rmDo(${q.i},true)"><span class="sp" style="text-align:left">Remove from mesocycle<span class="xs mut" style="display:block;font-weight:400;margin-top:1px">${!slot ? 'Not part of this workout’s plan.' : only ? 'It’s the only movement in this workout.' : `Deletes it from ${esc(day.name)} for the rest of ${esc(m.name)} (−${slot.sets} ${esc(ex.muscle)} sets/week).`}</span></span></button>`}
        </div>
        <button class="ghost" style="width:100%;margin-top:8px" onclick="G.closeModal()">Cancel</button></div></div>`;
    }
    if (q.type === 'deload') {
      const m = activeMeso(); if (!m) return '';
      const opt = (wk, t, sub) => `<button class="mi" onclick="G.dlSet(${wk})"><span class="sp" style="text-align:left">${t}<span class="xs mut" style="display:block;font-weight:400;margin-top:1px">${sub}</span></span></button>`;
      const left = m.days.length - new Set(S.sessions.filter(s => s.mesoId === m.id && s.week === m.week).map(s => s.dayId)).size;
      let b = '';
      if (!C.isDeload(m, m.week)) b += opt(m.week, 'This week · Week ' + m.week, left ? `The ${left} session${left === 1 ? '' : 's'} left this week run at half the sets, same weights, RIR 4. Then the block ends.` : 'Every session this week is done; redoing one runs it as a deload.');
      if (m.week + 1 < (m.planWeeks || m.weeks) || (!m.deload && m.week + 1 <= m.weeks)) b += opt(m.week + 1, 'Next week · Week ' + (m.week + 1), 'Finish this week as planned, then deload.');
      if (m.early) b += `<button class="mi" onclick="G.dlUndo()"><span class="sp" style="text-align:left">Back to the plan<span class="xs mut" style="display:block;font-weight:400;margin-top:1px">${m.planWeeks} weeks${m.planDeload === false ? ', no deload' : ' with the deload in the final week'}</span></span></button>`;
      return `<div class="modal" onclick="if(event.target===this)G.closeModal()"><div class="sheet"><h1 style="font-size:20px;margin-bottom:4px">Deload early</h1>
        <div class="sm mut" style="margin-bottom:12px">Joints achy, performance sliding, sleep off? Pull the deload forward. The block ends after it and your next block starts fresh.</div>
        <div class="menu">${b}</div><button class="ghost" style="width:100%;margin-top:8px" onclick="G.closeModal()">Cancel</button></div></div>`;
    }
    if (q.type === 'missing') {
      return `<div class="modal" onclick="if(event.target===this)G.closeModal()"><div class="sheet"><h1 style="font-size:20px;margin-bottom:8px">Untrained muscle groups</h1>
        <p class="sm mut">These groups aren't assigned to any day yet:</p>
        <div class="chips" style="margin:10px 0">${q.list.map(m => `<span class="chip" style="color:var(--warn);border-color:rgba(217,180,100,.4);background:var(--warn-bg)">${esc(m)}</span>`).join('')}</div>
        <p class="sm mut">That's fine if intentional. Otherwise go back and add them to a day.</p>
        <div class="g2" style="margin-top:14px"><button class="pri" onclick="G.closeModal()">Go back</button><button onclick="G.wizGen(true)">Proceed anyway</button></div></div></div>`;
    }
    if (q.type === 'ex') {
      const e = q.ex;
      return `<div class="modal" onclick="if(event.target===this)G.closeModal()"><div class="sheet"><h1 style="font-size:20px;margin-bottom:12px">${q.id ? 'Edit' : 'New'} exercise</h1>
        <input id="e_name" value="${esc(e.name)}" placeholder="Name e.g. Cable Row (Cable)" style="margin-bottom:10px" oninput="G.exGuess(this.value)">
        <div class="g2" style="margin-bottom:10px"><label class="xs mut">Muscle<select id="e_mu">${[...C.MUSCLES, 'Other'].map(mu => `<option ${mu === e.muscle ? 'selected' : ''}>${mu}</option>`).join('')}</select></label>
        <label class="xs mut">Equipment<select id="e_type">${C.TYPES.map(t => `<option ${t === (e.type || 'Other') ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
        <div class="g3"><label class="xs mut">Min reps<input id="e_min" type="number" value="${e.min}"></label><label class="xs mut">Max reps<input id="e_max" type="number" value="${e.max}"></label><label class="xs mut">Step<input id="e_inc" type="number" step="any" value="${e.inc}"></label></div>
        <div class="g2" style="margin-top:10px"><label class="xs mut">Load<select id="e_load">${Object.entries(C.LOADS).map(([k, l]) => `<option value="${k}" ${k === (e.load || C.inferLoad(e.name, e.type)) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="xs mut">Rest (s)<input id="e_rest" type="number" inputmode="numeric" placeholder="Default ${S.settings.rest}" value="${Number.isFinite(e.rest) ? e.rest : ''}"></label></div>
        <div class="g2" style="margin-top:10px"><label class="xs mut">Pattern<select id="e_pat" onchange="G.exGuess(document.getElementById('e_name').value)">${patOpts(e)}</select></label>
        <label class="xs mut">Counts as<select id="e_iso">${isoOpts(e)}</select></label></div>
        <div class="xs dim" style="margin-top:6px">Pattern keeps the generator from doubling up a movement on one day. Isolation lifts give no half-set credit to other muscles (a fly isn't triceps work).</div>
        <div class="g2" style="margin-top:14px">${q.id ? '<button class="bad" onclick="G.exDel()">Delete</button>' : '<button onclick="G.closeModal()">Cancel</button>'}<button class="pri" onclick="G.exSave()">Save</button></div></div></div>`;
    }
    return '';
  }
  /** Exercise detail sheet opened by tapping the name on a workout card: today's guidance + history. */
  /** "Your rating" line for the exercise sheet */
  function rateLine(id) {
    const r = ratings()[id]; if (!r) return '';
    const bits = [r.pump != null ? 'pump ' + ['low', 'moderate', 'great'][Math.round(r.pump)] + ' (' + r.n + ' rating' + (r.n === 1 ? '' : 's') + ')' : '', r.joint >= 0.75 ? 'joint pain reported' : '', r.pct != null ? 'e1RM ' + (r.pct > 0 ? '+' : '') + r.pct + '%/week' : '', r.stall ? 'no new best in the last 3 sessions' : ''].filter(Boolean);
    return `<div class="row xs" style="margin-top:10px;gap:6px;flex-wrap:wrap"><span class="mut">Your rating <b class="num" style="color:var(--tx2)">${r.score}</b></span>${rateTag(id)}<span class="dim">${esc(bits.join(' · '))}</span></div>`;
  }
  function exInfoHTML(i) {
    const it = S.active && S.active.items[i], ex = it && EX[it.exId]; if (!ex) return '';
    const L = loadOf(ex), asst = L === 'assist', bw = curBW(), pre = asst ? 'assist ' : L === 'bw' ? '+' : '';
    const ar = (from, to) => asst ? `Assist ${fw(from)} → ${fw(to)}` : `${fw(from)} → ${fw(to)}`;
    const badge = { new: '<span class="badge hd">New — enter weight</span>', rec: `<span class="badge rc num">2 RIR rec · ${pre}${fw(it.to)} × ${it.rec ? it.rec.reps : it.min}</span>`, up: `<span class="badge up num">↑ ${ar(it.from, it.to)} · ${it.rng ? 'set for this rep range' : 'range exceeded'}</span>`, hold: `<span class="badge hd">${it.cross ? 'Beat last session' : 'Beat last week'}</span>`, down: `<span class="badge dn num">↓ ${ar(it.from, it.to)}${it.rng ? ' · set for this rep range' : ''}</span>`, deload: '<span class="badge dl">Deload</span>' }[it.mode] || '';
    const recLine = it.rec && it.mode !== 'rec' ? `<span class="xs mut num">2 RIR rec: ${pre}${fw(it.rec.w)} × ${it.rec.reps}</span>` : '';
    const recSrc = it.rec ? `<span class="xs dim num">from last ${it.rec.n} session${it.rec.n === 1 ? '' : 's'}</span>` : '';
    const kv = (k, v) => `<div class="ex-kv"><span class="xs mut">${k}</span><b class="num">${v}</b></div>`;
    // history: newest first, best e1RM on load actually moved
    const hist = instances(it.exId, 30).map(x => {
      const work = x.sets.filter(st => st.t !== 'W');
      const e1 = Math.round(Math.max(0, ...work.filter(C.isWork).map(st => C.e1rm(C.effW(st.w, L, bwAt(x.s.start)), st.r))) || 0);
      return { s: x.s, str: setStr(x.sets), e1, n: work.length };
    });
    const best = Math.max(0, ...hist.map(x => x.e1));
    const rows = hist.map(x => `<div class="ex-hist"><div class="row"><span class="sp sm"><b>${dstr(x.s.start)}</b> <span class="mut">· ${esc(x.s.name)}${x.s.week ? ' · W' + x.s.week : ''}</span></span>${x.e1 ? `<span class="xs num ${x.e1 === best ? 'ok-tx' : 'mut'}">e1RM ${fw(x.e1)}${x.e1 === best ? ' ★' : ''}</span>` : ''}</div><div class="xs mut num" style="margin-top:3px">${esc(x.str)}</div></div>`).join('');
    return `<div class="modal" onclick="if(event.target===this)G.closeModal()"><div class="sheet ex-sheet">
      <div class="row" style="align-items:flex-start"><div class="sp"><h1 style="font-size:20px;margin-bottom:2px">${esc(ex.name)}</h1><div class="sm mut">${esc(ex.muscle)} · ${esc(ex.type || 'Other')} · ${esc(C.LOADS[L] || L)}</div></div><button class="ico ghost" aria-label="Close" onclick="G.closeModal()">✕</button></div>
      <h2 style="margin-top:14px">Today</h2>
      <div class="card" style="margin-bottom:0">
        ${badge || recLine ? `<div class="row" style="flex-wrap:wrap;gap:6px;margin-bottom:10px">${badge}${recLine}${recSrc}</div>` : ''}
        <div class="ex-kvs">${kv('Rep range', it.min + '–' + it.max)}${kv('Sets', it.sets.filter(st => st.t !== 'W').length)}${kv('Rest', `<button class="link" onclick="G.restAsk(${i})">${mmss(itRest(it))}</button>`)}${L !== 'ext' ? kv('Bodyweight', bw > 0 ? fw(bw) + ' ' + Shell.uW() : '—') : ''}</div>
        ${it.prev ? `<div class="xs mut num" style="margin-top:10px">Last${it.prevFrom ? ' (' + esc(it.prevFrom) + ')' : ''}: ${esc(it.prev)}</div>` : ''}
        ${rateLine(it.exId)}
        ${L !== 'ext' && !(bw > 0) ? `<div class="card notice xs" style="margin:10px 0 0;padding:9px 11px"><div class="row" style="gap:6px"><span class="sp">Log bodyweight to track 1RM and get recommendations on ${asst ? 'assisted' : 'bodyweight'} lifts.</span><input id="bw_s_${i}" type="number" inputmode="decimal" step="any" placeholder="${Shell.uW()}" style="width:74px;min-height:34px;padding:4px 8px"><button class="sm" onclick="G.logBW('bw_s_${i}')">Save</button></div></div>` : ''}
      </div>
      <h2 style="margin-top:16px">History</h2>
      ${hist.length ? `<div class="ex-kvs" style="margin-bottom:8px">${kv('Sessions', hist.length + (hist.length >= 30 ? '+' : ''))}${kv('Best e1RM', best ? fw(best) : '—')}${kv('Last e1RM', hist[0].e1 ? fw(hist[0].e1) : '—')}</div>
        <div class="card" style="padding:4px 14px">${rows}</div>` : '<div class="sm mut" style="padding:6px 2px">No logged sets yet. Your first session sets the baseline.</div>'}
    </div></div>`;
  }
  /** Week-over-week sheet (⋯ → Week over week): last time vs. today, next prescription, e1RM trend projection. */
  function wowHTML(i) {
    const a = S.active, it = a && a.items[i], ex = it && EX[it.exId]; if (!ex) return '';
    const L = loadOf(ex), asst = L === 'assist', pre = asst ? 'assist ' : L === 'bw' ? '+' : '', bw = curBW();
    const m = a.mesoId ? S.mesos.find(x => x.id === a.mesoId) : null;
    const w = wowOf(it);
    let h = `<div class="row" style="align-items:flex-start"><div class="sp"><div class="xs mut" style="text-transform:uppercase;letter-spacing:.08em">Week over week</div><h1 style="font-size:20px;margin:2px 0 0">${esc(ex.name)}</h1><div class="sm mut">${it.min}–${it.max} reps${it.last ? ' · vs ' + esc(lastLbl(it.last)) + (it.last.slot ? '' : ' (' + esc(it.last.name) + ')') : ''}</div></div><button class="ico ghost" aria-label="Close" onclick="G.closeModal()">✕</button></div>`;
    if (!w) h += `<div class="card" style="margin:14px 0 0"><b>First time on this one.</b><div class="sm mut" style="margin-top:4px">Today sets the baseline. Next time, the arrows show up and start keeping score.</div></div>`;
    else {
      const { prev, cur, cmp } = w, has = cur.n > 0, planned = it.sets.filter(x => x.t !== 'W').length;
      const top = (t) => t ? pre + fw(t.w) + ' × ' + t.r : '—';
      const dv = (d, f, inv) => { if (!has || !Number.isFinite(d)) return ''; if (Math.abs(d) < 1e-9) return '<span class="xs mut">=</span>'; const good = inv ? d < 0 : d > 0; return `<span class="xs num ${good ? 'ok-tx' : 'bad-tx'}">${d > 0 ? '▲' : '▼'} ${f(Math.abs(d))}</span>`; };
      const vd = (x) => Math.round(Shell.toDisp(x)).toLocaleString(), e1d = (x) => Math.round(Shell.toDisp(x) * 10) / 10, caught = cur.n >= prev.n;
      const row = (k, p, c, d) => `<tr><td class="xs mut">${k}</td><td class="sm num">${p}</td><td class="sm num">${has ? c : '<span class="dim">—</span>'}</td><td style="text-align:right">${d}</td></tr>`;
      const verdict = !has ? `Check off a set and see how today stacks up.`
        : !cmp ? 'Not enough to compare yet.'
        : cmp.dir === 'up' ? `${ARW.up} Ahead of ${esc(lastLbl(it.last))} by ${cmpTxt(cmp)}${cmp.basis === 'e1' ? ' on estimated 1RM' : ''}. Keep cooking.`
        : cmp.dir === 'flat' ? `${ARW.flat} Level with ${esc(lastLbl(it.last))}. Steal the next set by a rep.`
        : `${ARW.down} ${cmpTxt(cmp).replace('-', '')} under ${esc(lastLbl(it.last))}. Bad sleep happens; it's one data point.`;
      h += `<div class="card wow-v ${has && cmp ? cmp.dir : ''}" style="margin:14px 0 0">${verdict}${has && cur.n < planned ? `<div class="xs mut" style="margin-top:4px">So far: ${cur.n} of ${planned} sets.</div>` : ''}</div>`;
      h += `<div class="card" style="margin:10px 0 0;padding:6px 12px"><table><tr><th></th><th>${esc(lastLbl(it.last))}</th><th>Today</th><th></th></tr>`
        + row('Best e1RM', prev.e1 ? e1d(prev.e1) : '—', cur.e1 ? e1d(cur.e1) : '—', prev.e1 && cur.e1 ? dv(cur.e1 - prev.e1, e1d) : '')
        + row('Top set', top(prev.top), top(cur.top), '')
        // totals only get a verdict once today has as many sets as last time (mid-workout they'd always read "down")
        + row('Hard sets', prev.n, cur.n, caught ? dv(cur.n - prev.n, x => x) : '')
        + row('Total reps', prev.reps, cur.reps, caught ? dv(cur.reps - prev.reps, x => x) : '')
        + row('Volume', vd(prev.vol), vd(cur.vol), caught ? dv(cur.vol - prev.vol, vd) : '')
        + `</table><div class="xs mut num" style="padding:6px 0 4px">Last: ${esc(setStr(it.last.sets.map(x => Object.assign({ done: true }, x))))}</div>`
        + (L !== 'ext' ? `<div class="xs dim" style="padding-bottom:4px">e1RM and volume use load moved (bodyweight ${asst ? '− assistance' : '+ added'}).</div>` : '') + '</div>';
    }
    // --- projection 1: next prescription in this slot
    h += '<h2 style="margin-top:16px">Projected</h2><div class="card" style="margin-bottom:0">';
    const doneSets = it.sets.filter(x => x.done), nWork = Math.max(1, it.sets.filter(x => x.t !== 'W').length);
    const nextLbl = m ? 'Next week in this workout' : a.tmpl ? 'Next time you run ' + esc(a.name) : 'Next time';
    if (doneSets.some(x => C.isWork(x) && x.r > 0)) {
      const nextDl = !!(m && m.deload && a.week + 1 === m.weeks);
      const sg = C.suggest({ min: it.min, max: it.max }, doneSets, { n: nextDl ? Math.max(1, Math.round(nWork / 2)) : nWork, rir: 2, deload: nextDl, trigger: S.settings.trigger, dropBelow: S.settings.dropBelow, inc: ex.inc, load: L, bw });
      const how = { up: asst ? '▲ less assistance' : '▲ weight goes up', hold: '▶ same weight, beat the reps', down: '▼ one step lighter', deload: 'deload week: same weight, half the sets' }[sg.mode] || '';
      h += `<div class="xs mut">${nextLbl}, if you finish like this</div><div class="num" style="font-size:16px;font-weight:600;margin-top:3px">${pre}${fw(sg.sets[0].w)} × ${sg.sets.map(x => x.r).join(', ')}</div><div class="xs mut" style="margin-top:2px">${how}</div>`;
    } else h += `<div class="xs mut">${nextLbl}</div><div class="sm" style="margin-top:3px">Check off a working set and this fills in with the next prescription.</div>`;
    // --- projection 2: e1RM trend, 4 weeks out
    const pts = instances(it.exId, 8).map(x => ({ t: x.s.start, e1: Math.max(0, ...x.sets.filter(C.isWork).map(st => C.e1rm(C.effW(st.w, L, bwAt(x.s.start)), st.r))) }));
    const curE1 = w && w.cur.e1; if (curE1 > 0) pts.unshift({ t: Date.now(), e1: curE1 });
    const tr = C.e1Trend(pts.slice().reverse());
    h += '<div style="height:1px;background:var(--line);margin:12px -15px"></div>';
    if (tr) {
      const mid = Math.round((it.min + it.max) / 2), e4 = tr.at(4), eff = C.weightFor(e4, mid, 2, ex.inc);
      const wt = L === 'ext' ? eff : bw > 0 ? C.fromEff(eff, L, bw, ex.inc) : null;
      h += `<div class="row"><div class="sp"><div class="xs mut">e1RM trend · last ${pts.length} sessions</div><div class="num" style="font-size:16px;font-weight:600;margin-top:3px;color:${tr.pct > 0.2 ? 'var(--ok)' : tr.pct < -0.2 ? 'var(--bad)' : 'var(--tx)'}">${tr.pct > 0 ? '+' : ''}${tr.pct}% / week</div></div><div style="text-align:right"><div class="xs mut">e1RM in 4 weeks</div><div class="num" style="font-size:16px;font-weight:600;margin-top:3px">${Math.round(Shell.toDisp(e4))} ${Shell.uW()}</div></div></div>`
        + sparkProj(pts.slice().reverse(), tr)
        + `<div class="xs mut num">${wt != null && wt > 0 ? `If the trend holds: about <b style="color:var(--tx2)">${pre}${fw(wt)} × ${mid}</b> at 2 RIR in 4 weeks. ` : ''}A straight line through your recent sessions, not a promise.</div>`;
    } else h += `<div class="xs mut">e1RM trend</div><div class="sm" style="margin-top:3px">Needs 3+ sessions over at least a week to project. You're at ${pts.length}.</div>`;
    return `<div class="modal" onclick="if(event.target===this)G.closeModal()"><div class="sheet ex-sheet">${h}</div></div>`;
  }
  /** Mini chart: logged e1RMs (solid) and the fitted trend 4 weeks forward (dashed). */
  function sparkProj(pts, tr) {
    const W = 320, H = 86, P = 8, t1 = pts[pts.length - 1].t, tEnd = t1 + 4 * C.WEEK, t0 = pts[0].t;
    const ys = pts.map(p => p.e1).concat([tr.at(4), tr.base]), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = Math.max((y1 - y0) * 0.15, y1 * 0.01);
    const X = (t) => P + (t - t0) / Math.max(1, tEnd - t0) * (W - 2 * P), Y = (y) => P + (1 - (y - (y0 - pad)) / ((y1 + pad) - (y0 - pad))) * (H - 2 * P);
    const col = tr.pct > 0.2 ? 'var(--ok)' : tr.pct < -0.2 ? 'var(--bad)' : 'var(--mut)';
    const d = pts.map((p, k) => (k ? 'L' : 'M') + X(p.t).toFixed(1) + ' ' + Y(p.e1).toFixed(1)).join(' ');
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="margin:10px 0 6px" role="img" aria-label="e1RM trend">
      <line x1="${X(t1).toFixed(1)}" x2="${X(t1).toFixed(1)}" y1="${P}" y2="${H - P}" style="stroke:var(--line)" stroke-dasharray="2 3"/>
      <path d="${d}" fill="none" stroke="var(--acc-hi)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M${X(t1).toFixed(1)} ${Y(tr.base).toFixed(1)} L${X(tEnd).toFixed(1)} ${Y(tr.at(4)).toFixed(1)}" fill="none" style="stroke:${col}" stroke-width="2" stroke-dasharray="5 4" stroke-linecap="round"/>
      ${pts.map(p => `<circle cx="${X(p.t).toFixed(1)}" cy="${Y(p.e1).toFixed(1)}" r="2.8" fill="var(--acc-hi)" style="stroke:var(--card)" stroke-width="1.4"/>`).join('')}
      <circle cx="${X(tEnd).toFixed(1)}" cy="${Y(tr.at(4)).toFixed(1)}" r="3.6" fill="var(--card)" style="stroke:${col}" stroke-width="2"/>
      <text x="${(X(tEnd) - 4).toFixed(1)}" y="${(Y(tr.at(4)) + (tr.pct >= 0 ? 14 : -7)).toFixed(1)}" text-anchor="end">+4 wk</text></svg>`;
  }
  function pickChips(k) {
    const q = ui.modal;
    return k === 'm' ? C.MUSCLES.map(mu => `<button class="chip ${q.muscle === mu ? 'sel' : ''}" onmousedown="event.preventDefault()" onclick="G.pm('${mu}')">${mu}</button>`).join('')
      : C.TYPES.map(t => `<button class="chip ${q.tf === t ? 'sel' : ''}" onmousedown="event.preventDefault()" onclick="G.pt('${t}')">${t}</button>`).join('');
  }
  /** Per-movement ⋯ menu. Add future actions here: {icon,label,sub,cls,act} where act(i) is a global handler. */
  const ITEM_MENU = [
    { icon: ICONS.trend, label: 'Week over week', act: 'G.wowOpen', sub: (it) => wowSub(it) },
    { icon: ICONS.fire, label: 'Add warm-up sets', act: 'G.warm',
      sub: () => (C.WARMUP_SCHEMES[S.settings.warm] || C.WARMUP_SCHEMES.std).label + ' of first working set',
      off: (it, ex) => loadOf(ex) !== 'ext' ? 'Not used on bodyweight or assisted lifts' : null },
    { icon: ICONS.clock, label: 'Rest timer', act: 'G.restAsk',
      sub: (it, ex) => Number.isFinite(it.rest) ? mmss(it.rest) + ' (this workout)' : Number.isFinite(ex.rest) ? mmss(ex.rest) + ' for this exercise' : mmss(S.settings.rest) + ' (default)' },
    { icon: ICONS.swap, label: 'Different machine today', act: 'G.otherMachine',
      sub: (it) => it.sets.some(x => x.t === 'X') ? 'On: tap to go back to your usual machine' : 'Another brand or station: counts as volume, not used for progression' },
    { icon: ICONS.trash, label: 'Skip / remove movement', sub: 'Drop it from today, or from the mesocycle', cls: 'bad', act: 'G.rmAsk' },
  ];
  /** The mesocycle plan slot a session item came from. */
  function planSlot(day, it) {
    if (!day) return null;
    return (it.pid && day.items.find(x => x.pid === it.pid)) || day.items.find(x => x.exId === it.exId) || null;
  }
  function pickList() {
    const q = ui.modal, s = (q.q || '').toLowerCase();
    return S.exercises.filter(e => (!q.muscle || e.muscle === q.muscle) && (!q.tf || (e.type || 'Other') === q.tf) && e.name.toLowerCase().includes(s)).map(e => `<div class="li" onclick="G.pick('${e.id}')"><span class="sp sm">${esc(e.name)} ${rateTag(e.id)}</span><span class="chip">${esc(e.type || 'Other')}</span><span class="chip">${esc(e.muscle)}</span></div>`).join('') || (s.trim() ? `<div class="li" onclick="G.exEdit(null,true)"><span class="sp sm">Create “${esc(q.q.trim())}”</span><span class="chev">›</span></div>` : '<div class="mut sm" style="padding:14px 2px">No match — tap ＋ to create it.</div>');
  }

  // ---------- AI coach summary (More → AI coach) ----------
  /** Plain-text training export for pasting into ChatGPT / Claude / Gemini: the current block as
   * set up, planned vs done, feedback, personal movement ratings. '' when there's nothing to say. */
  function aiSummary() {
    // no block running: describe the most recent archived one instead, so the AI still sees a plan
    const inAI = (x) => x.ended && !x.aiHide && S.sessions.some(s => s.mesoId === x.id);   // hidden or never trained: not worth the AI's attention
    const cur = activeMeso(), m = cur || [...S.mesos].filter(inAI).sort((a, b) => b.start - a.start)[0] || null, live = !!cur;
    const pace = C.trainingPace(S.sessions.filter(s => s.start > Date.now() - 56 * 864e5)), atPace = (n) => pace ? Math.round(n * pace.minPerSet / 5) * 5 : null;
    const u = Shell.unit(), L = [], pct = (x) => x == null ? 'n/a' : Math.round(x * 100) + '%';
    const recent = S.sessions.filter(s => s.start > Date.now() - 56 * 864e5);
    if (!cur && !m && !recent.length) return '';
    L.push('## TRAINING');
    const iso = (t) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const ds = (t) => t ? iso(t) + ' ' + DOW[new Date(t).getDay()] : '?';
    /** one line on when a block really ran vs what was planned */
    const spanLine = (x, live) => {
      const b = C.blockSpan(x, S.sessions.filter(s => s.mesoId === x.id), Date.now());
      const plan = `${b.planned} weeks planned${b.deload ? ' incl. deload' : ''}`;
      const ran = live ? `now in week ${b.reached}` : b.early ? `ENDED EARLY after week ${b.reached}${b.earlyDeload ? ' (deload pulled forward)' : ''}: ${b.reached === 1 ? 'only week 1 was run' : `only weeks 1-${b.reached} were run`}` : `ran all ${x.weeks} weeks`;
      return `${ds(b.start)} → ${live ? 'today' : ds(b.end)} (${b.calWeeks} calendar weeks), ${x.days.length} days/week, ${plan}, ${ran}; ${b.sessions} workouts logged${b.first ? `, first ${iso(b.first)}, last ${iso(b.last)}` : ''}`;
    };
    if (m) {
      const pr = (k) => Object.keys(m.prio || {}).filter(mu => m.prio[mu] === k);
      if (live) L.push(`Current mesocycle: "${m.name}", week ${m.week} of ${m.weeks}${C.isDeload(m, m.week) ? ' (deload week)' : ''}${m.early ? ` (deloading early; planned ${m.planWeeks} weeks)` : m.deload ? ', deload in the final week' : ', no deload planned'}.`);
      else L.push(`NO MESOCYCLE IS RUNNING right now (last one archived ${iso(m.ended)}; ${Math.round((Date.now() - m.ended) / 864e5)} days ago). Everything below the plan describes that most recent block, "${m.name}".`);
      L.push(`Dates: ${spanLine(m, live)}.`);
      L.push(`Schedule: ${m.days.length} days/week, ${isFixed(m) ? 'fixed weekdays' : 'asynchronous (days run in order whenever I train)'}. Default rest ${mmss(S.settings.rest)}. Progression: double progression in each rep range; RIR starts at ${m.startRIR ?? 3} and drops 1 per week.`);
      L.push(`Muscle priorities: Priority = ${pr('P').join(', ') || 'none'}; Maintain = ${pr('M').join(', ') || 'none'}; everything else Normal.`);
      L.push('', '### Plan (sets x rep range)');
      m.days.forEach(d => {
        const sets = d.items.reduce((a, it) => a + (+it.sets || 0), 0), min = C.estMinutes(d.items, null, (it) => restOf(EX[it.exId]));
        L.push(`${d.name}${isFixed(m) && Number.isInteger(d.dow) ? ' (' + DOW[d.dow] + ')' : ''}: ${sets} sets, ~${min} min planned${pace ? `, ~${atPace(sets)} min at my real pace` : ''}`);
        d.items.forEach(it => { const ex = EX[it.exId]; if (ex) L.push(`- ${ex.name} [${ex.muscle}]: ${it.sets} x ${it.min}-${it.max}`); });
      });
      const { dir, comp, eff } = planVol(m.days);
      L.push('', '### Weekly direct sets per muscle (effective incl. half credit from compounds) vs target');
      Object.keys(eff).sort((a, b) => C.DAY_ORDER.indexOf(a) - C.DAY_ORDER.indexOf(b)).forEach(mu => {
        L.push(`- ${mu} (${{ P: 'Priority', N: 'Normal', M: 'Maintain' }[prioOf(m, mu)]}): ${dir[mu] || 0} direct, ${eff[mu]} effective; target ${C.weeklyTarget(mu, prioOf(m, mu))} effective`);
      });
      // adherence
      const ad = C.mesoAdherence(m, S.sessions.filter(s => s.mesoId === m.id), EX);
      L.push('', `### Adherence ${live ? 'this block' : 'in that block'} (planned vs done)`);
      L.push(`Sessions completed: ${pct(ad.sessRate)} · working sets completed: ${pct(ad.setRate)} (finished weeks only; planned sets come from the current plan, so approximate)`);
      const wkDates = (x, wk) => { const t = S.sessions.filter(s => s.mesoId === x.id && s.week === wk).map(s => s.start).sort((a, b) => a - b); return t.length ? ` [${iso(t[0])}${t.length > 1 ? ' to ' + iso(t[t.length - 1]) : ''}]` : ' [no workouts]'; };
      ad.weeks.forEach(w => L.push(`- Week ${w.week}${w.deload ? ' (deload)' : ''}${w.partial ? (live ? ' (in progress)' : ' (block ended mid-week)') : ''}${wkDates(m, w.week)}: ${w.done}/${w.planned} sessions, ${w.sets}/${w.plannedSets} working sets`));
      const fullWks = ad.weeks.filter(w => !w.partial).length;
      if (fullWks) L.push('By training day (finished weeks):');
      else L.push('No finished weeks in this block yet.');
      if (fullWks) ad.days.forEach(d => {
        const plan = m.days.find(x => x.id === d.id), est = C.estMinutes(plan.items, null, (it) => restOf(EX[it.exId]));
        L.push(`- ${d.name}${Number.isInteger(d.dow) && isFixed(m) ? ' (' + DOW[d.dow] + ')' : ''}: done ${d.done}/${d.of} weeks, ${d.sets}/${d.plannedSets} sets${d.mins != null ? `, avg ${d.mins} min (planned ~${est})` : ''}${d.skipped ? `, ${d.skipped} movement${d.skipped === 1 ? '' : 's'} skipped` : ''}`);
      });
      // a young block says little: add the previous one's adherence
      const prev = live && fullWks < 2 && [...S.mesos].filter(x => inAI(x) && x.id !== m.id).sort((a, b) => b.start - a.start)[0];
      if (prev) {
        const pa = C.mesoAdherence(prev, S.sessions.filter(s => s.mesoId === prev.id), EX);
        L.push(`Previous block "${prev.name}": ${spanLine(prev)}. Over the weeks it actually ran: sessions ${pct(pa.sessRate)}, sets ${pct(pa.setRate)}.`);
        pa.weeks.forEach(w => L.push(`  - Week ${w.week}${w.deload ? ' (deload)' : ''}${w.partial ? ' (block ended mid-week)' : ''}${wkDates(prev, w.week)}: ${w.done}/${w.planned} sessions`));
        pa.days.filter(d => d.of).forEach(d => L.push(`- ${d.name}: done ${d.done}/${d.of} weeks${d.mins != null ? `, avg ${d.mins} min` : ''}${d.skipped ? `, ${d.skipped} movements skipped` : ''}`));
      }
      // feedback
      const fbS = S.sessions.filter(s => s.mesoId === m.id && s.fb), agg = {};
      fbS.forEach(s => Object.entries(s.fb).forEach(([mu, f]) => {
        const a = agg[mu] || (agg[mu] = { n: 0, skip: 0, still: 0, over: 0, easy: 0, joint: 0, lowPump: 0, greatPump: 0, net: 0 });
        if (!f || f.skip) { a.skip++; return; }
        const x = C.fbFlat(f); a.n++;
        if (x.sore === 'still') a.still++; if (x.work === 'over') a.over++; if (x.work === 'easy') a.easy++;
        if (x.joint && x.joint !== 'none') a.joint++; if (x.pump === 'low') a.lowPump++; if (x.pump === 'great') a.greatPump++;
        a.net += f.delta || 0;
      }));
      if (Object.keys(agg).length) {
        L.push('', `### Per-muscle feedback ${live ? 'this' : 'that'} block (count of workouts)`);
        Object.entries(agg).forEach(([mu, a]) => L.push(`- ${mu}: ${a.n} rated${a.skip ? `, ${a.skip} skipped` : ''}; still sore ${a.still}, workload too much ${a.over}, easy ${a.easy}, joint pain ${a.joint}, low pump ${a.lowPump}, great pump ${a.greatPump}; net set change ${a.net > 0 ? '+' : ''}${a.net}`));
      }
    }
    // block history with real dates, so an early-ended block isn't read as its full planned length
    const past = S.mesos.filter(x => inAI(x) && (!m || x.id !== m.id)).sort((a, b) => b.start - a.start).slice(0, 4);
    if (past.length) {
      L.push('', '### Past mesocycles (newest first; judge each only on the weeks it actually ran)');
      past.forEach(x => L.push(`- "${x.name}": ${spanLine(x)}`));
    }
    // dated workout log
    const log = S.sessions.filter(s => s.start).sort((a, b) => b.start - a.start).slice(0, 20);
    if (log.length) {
      const mz = Object.fromEntries(S.mesos.map(x => [x.id, x]));
      L.push('', '### Recent workouts (newest first)');
      log.forEach(s => {
        const x = mz[s.mesoId], sets = s.items.reduce((a, it) => a + it.sets.filter(st => st.done !== false && C.isHard(st)).length, 0);
        const min = C.sessionMins(s), off = min != null && min > C.MAX_PLAUSIBLE_MIN;
        L.push(`- ${ds(s.start)} · ${s.quick || !x ? 'quick workout' : `"${x.name}" wk ${s.week}${C.isDeload(x, s.week) ? ' (deload)' : ''}`} · ${s.name || ''} · ${sets} working sets${min != null ? ` · ${min} min${off ? ' (timer left running, ignore this duration)' : ''}` : ''}`);
      });
    }
    // other training outside the block
    const quick = recent.filter(s => s.quick).length, fq = C.trainingFrequency(S.sessions);
    L.push('', fq.since
      ? `Training frequency: ${fq.n} workouts since my first logged one on ${iso(fq.since)} (${fq.weeks} weeks), so ${fq.perWeek}/week${quick ? `; ${quick} were quick workouts outside a mesocycle` : ''}. Nothing before that date is in the app (not missed weeks).`
      : `Training frequency: ${fq.n} workouts in the last 8 weeks (${fq.perWeek}/week)${quick ? `, ${quick} of them quick workouts outside the mesocycle` : ''}.`);
    if (pace) L.push(`My real pace: about ${pace.minPerSet} min per working set (median of ${pace.n} workouts, rest and setup included; durations over ${C.MAX_PLAUSIBLE_MIN} min left out). Use it to size sessions.`);
    // movement ratings
    const R = ratings(), rated = Object.entries(R).filter(([id]) => EX[id] && S.sessions.some(s => s.start > Date.now() - 120 * 864e5 && s.items.some(i => i.exId === id)));
    const line = ([id, r]) => `- ${EX[id].name} [${EX[id].muscle}]: score ${r.score}${r.pump != null ? ', pump ' + ['low', 'moderate', 'great'][Math.round(r.pump)] : ''}${r.joint >= 0.75 ? ', joint pain' : ''}${r.pct != null ? `, e1RM ${r.pct > 0 ? '+' : ''}${r.pct}%/week${r.capped ? ' (display cap; the real change is larger)' : ''}` : ''}${r.s ? ` over ${r.s} sessions / ${r.days} days` : ''}${r.stall ? ', STALLED' : ''}`;
    const good = rated.filter(([, r]) => r.tier === 'good' && !r.stall), bad = rated.filter(([, r]) => r.stall || r.tier === 'poor');
    if (good.length || bad.length) {
      L.push('', `### My movement ratings (from my pump/joint feedback and e1RM trend; STALLED needs 4+ sessions over ${C.STALL_MIN_DAYS}+ days)`);
      if (good.length) { L.push('Working well:'); good.forEach(x => L.push(line(x))); }
      if (bad.length) { L.push('Stalled or poor fit:'); bad.forEach(x => L.push(line(x))); }
    }
    // recent lift performance
    if (m) {
      const ids = [...new Set(m.days.flatMap(d => d.items.map(it => it.exId)))].filter(id => EX[id]);
      const rows = ids.map(id => { const ex = EX[id], ser = C.exerciseSeries(S.sessions, id, { mode: loadOf(ex), bwAt }); return ser.length ? `- ${ex.name}: best e1RM ${Math.round(+fw(Math.max(...ser.map(p => p.e1))))} ${u}, last ${Math.round(+fw(ser[ser.length - 1].e1))} ${u} over ${ser.length} session${ser.length === 1 ? '' : 's'}${loadOf(ex) !== 'ext' ? ' (incl. bodyweight)' : ''}` : ''; }).filter(Boolean);
      if (rows.length) { L.push('', '### Estimated 1RM by lift (this block\'s lifts, all-time sessions)'); L.push(...rows); }
    }
    return L.join('\n');
  }

  /** library names grouped by muscle, appended to the AI summary so the AI uses names we can match */
  function aiLibrary() {
    return C.DAY_ORDER.map(mu => { const n = S.exercises.filter(e => e.muscle === mu).map(e => e.name); return n.length ? `${mu}: ${n.join('; ')}` : ''; }).filter(Boolean).join('\n');
  }

  // ---------- import a program from an AI reply ----------
  /* ui.aiimp = {step: 'paste'|'review', text, res: parseProgram result, err}. Review lists anything the
     names didn't match (Pick / Drop), loose matches, warnings and nutrition targets, then hands the plan
     to the normal builder: as a new block, or onto the current block via the Edit plan path. */
  function aiImpHTML() {
    const st = ui.aiimp, close = `<button class="ico ghost" aria-label="Close" onclick="G.aiImpClose()">✕</button>`;
    const head = (t) => `<div class="modal" onclick="if(event.target===this)G.aiImpClose()"><div class="sheet"><div class="row" style="margin-bottom:6px"><h1 class="sp" style="font-size:20px;margin:0">${t}</h1>${close}</div>`;
    if (st.step === 'paste') return head('Import AI reply')
      + `<div class="sm mut" style="margin-bottom:10px">Copy the AI's whole reply and paste it here. Its <span class="num">opencoach-notes</span> block (takeaways, photo review) goes to Notes from coach; an <span class="num">opencoach</span> program block opens for review.</div>
        <textarea id="aiimp_t" rows="9" placeholder="Paste the AI reply…" style="font-size:12px;font-family:ui-monospace,Menlo,monospace" oninput="G.aiImpText(this.value)">${esc(st.text || '')}</textarea>
        ${st.err ? `<div class="sm" style="color:var(--bad);margin-top:8px">${esc(st.err)}</div>` : ''}
        <div class="g2" style="margin-top:10px"><button onclick="G.aiImpPaste()">Paste from clipboard</button><button class="pri" onclick="G.aiImpRead()">Import</button></div></div></div>`;
    if (st.step === 'notes') {
      const n = st.notes, p = n.photo;
      return head('Coach notes saved')
        + `<div class="card" style="margin-bottom:10px">${n.notes.length ? `<ul class="sm" style="margin:0 0 0 18px;padding:0">${n.notes.map(x => `<li style="margin-top:3px">${esc(x)}</li>`).join('')}</ul>` : ''}
          ${p ? `<div class="xs" style="margin-top:${n.notes.length ? 8 : 0}px"><b>Photo review saved</b>${p.bf ? ' · body fat ' + esc(p.bf) : ''}${p.lagging && p.lagging.length ? ' · lagging: ' + esc(p.lagging.join(', ')) : ''}</div>` : ''}</div>
        <div class="xs mut">No program in this reply, so nothing else changes. These notes go out with your next summaries so the AI can build on them.</div>
        <div class="g2" style="margin-top:12px"><button onclick="G.aiImpClose();Shell.coachOpen()">Notes from coach</button><button class="pri" onclick="G.aiImpClose()">Done</button></div></div></div>`;
    }
    const r = st.res, p = r.plan, items = p.days.flatMap((d, di) => d.items.map((it, ii) => ({ it, di, ii, day: d.name })));
    const un = items.filter(x => !x.it.exId), fz = items.filter(x => x.it.exId && x.it.fuzzy), sets = items.reduce((a, x) => a + (x.it.exId ? x.it.sets : 0), 0);
    const m = activeMeso(), pr = Object.keys(p.prio).filter(k => p.prio[k] === 'P');
    let h = head('Review AI program');
    if (st.notes) h += `<div class="card notice xs" style="margin-bottom:10px;padding:9px 11px">✓ Coach notes saved${st.notes.photo ? ', with the photo review' : ''}: see <b>Notes from coach</b> on More.</div>`;
    h += `<div class="card" style="margin-bottom:10px"><b>${esc(p.name)}</b><div class="xs mut num" style="margin-top:3px">${p.days.length} day${p.days.length === 1 ? '' : 's'}/week · ${p.weeks} weeks${p.deload ? ' incl. deload' : ''} · ${sets} sets/week${pr.length ? ' · Priority: ' + esc(pr.join(', ')) : ''}</div>
      <div class="xs mut" style="margin-top:6px">${p.days.map(d => `${esc(d.name)} (${d.items.filter(i => i.exId).reduce((a, i) => a + i.sets, 0)})`).join(' · ')}</div></div>`;
    if (un.length) h += `<h2 style="margin-top:4px">Not in your library (${un.length})</h2><div class="card">${un.map(x => `<div class="row" style="padding:7px 0;border-bottom:1px solid var(--line)"><span class="sp sm">${esc(x.it.name)}<span class="xs mut" style="display:block">${esc(x.day)} · ${x.it.sets} x ${x.it.min}-${x.it.max}${x.it.muscle ? ' · ' + esc(x.it.muscle) : ''}</span></span><button class="sm" onclick="G.aiImpPick(${x.di},${x.ii})">Pick</button><button class="sm ghost bad" onclick="G.aiImpDrop(${x.di},${x.ii})">Drop</button></div>`).join('')}
      <div class="xs mut" style="margin-top:8px">Pick a library exercise (or create one with ＋ in the picker), or drop it.</div></div>`;
    if (fz.length) h += `<h2 style="margin-top:4px">Matched by name (${fz.length})</h2><div class="card">${fz.map(x => `<div class="row" style="padding:7px 0;border-bottom:1px solid var(--line)"><span class="sp xs"><span class="mut">${esc(x.it.name)} →</span> <b style="color:var(--tx2)">${esc(EX[x.it.exId].name)}</b></span><button class="sm ghost" onclick="G.aiImpPick(${x.di},${x.ii})">Change</button></div>`).join('')}</div>`;
    if (r.warnings.length) h += `<div class="card sm" ${WARN}>${r.warnings.map(w => '• ' + esc(w)).join('<br>')}</div>`;
    if (r.nutrition) { const n = r.nutrition; h += `<div class="card"><div class="row"><div class="sp"><b class="sm">Nutrition targets</b><div class="xs mut num" style="margin-top:3px">${n.kcal} kcal · ${n.p} g protein${n.c != null ? ' · ' + n.c + ' g carbs' : ''}${n.f != null ? ' · ' + n.f + ' g fat' : ''}</div></div><button class="sm" onclick="G.aiImpFood()">Review</button></div><div class="xs dim" style="margin-top:6px">Opens Food → Plan &amp; Coach as manual targets for you to confirm. Manual targets turn off automatic calorie coaching.</div></div>`; }
    const ok = !un.length && items.length;
    h += `<button class="pri" style="width:100%;margin-top:4px" ${ok ? '' : 'disabled'} onclick="G.aiImpUse('new')">Review as a new mesocycle</button>`;
    if (m) h += `<button style="width:100%;margin-top:8px" ${ok ? '' : 'disabled'} onclick="G.aiImpUse('current')">Apply to current block (week ${m.week})</button><div class="xs dim" style="margin-top:6px">Keeps your week, logs and progression; the same exercise on the same day keeps its history.</div>`;
    h += `<div class="xs dim" style="margin-top:8px">Either way it opens in the builder first. Nothing changes until you save.</div>`;
    return h + `<button class="ghost" style="width:100%;margin-top:8px" onclick="G.aiImpBack()">‹ Paste a different reply</button></div></div>`;
  }
  /** turn a parsed plan into a builder draft; 'current' maps days by position onto the active block */
  function aiDraft(p, mode) {
    const toItem = (it) => ({ exId: it.exId, sets: it.sets, min: it.min, max: it.max });
    const fixed = p.days.length && p.days.every(d => Number.isInteger(d.dow));
    if (mode === 'current') {
      const m = activeMeso(), d = Object.assign(clone(m), { editing: true, fromAI: true });
      d.days = p.days.map((x, k) => {
        const old = m.days[k], used = new Set();
        const items = x.items.map(it => { const o = old && old.items.find(oi => oi.exId === it.exId && !used.has(oi)); if (o) used.add(o); return Object.assign(toItem(it), o && o.pid ? { pid: o.pid } : {}); });
        const day = { id: old ? old.id : C.uid(), name: x.name, items };
        const dow = Number.isInteger(x.dow) ? x.dow : old && old.dow; if (Number.isInteger(dow)) day.dow = dow;
        return day;
      });
      if (p.weeks >= m.week) d.weeks = p.weeks;
      d.deload = p.deload; d.prio = clone(p.prio);
      if (fixed) d.sched = 'fixed';
      return d;
    }
    const d = newDraft(); d.name = p.name; d.weeks = p.weeks; d.deload = p.deload; d.prio = clone(p.prio); d.fromAI = true;
    d.days = p.days.map(x => Object.assign({ id: C.uid(), name: x.name, items: x.items.map(toItem) }, Number.isInteger(x.dow) ? { dow: x.dow } : {}));
    if (fixed) d.sched = 'fixed';
    return d;
  }

  // ---------- rep target follows the weight ----------
  /* Editing a set's weight re-solves its reps at the same effort as the plan (Epley at 2 RIR, load moved):
     plan 200 × 8, type 210 → 6. The anchor is taken before the first keystroke, so typing "2", "21", "210"
     never compounds. Only open working / failure sets; typed reps become the new anchor. */
  const autoReps = (s) => !s.done && (!s.t || s.t === 'F');
  function pinAnchor(it, s) {
    if (s.a || !autoReps(s)) return;
    if (+s.w > 0 && +s.r > 0) { s.a = { w: +s.w, r: +s.r }; return; }
    // no planned weight yet (new movement): fall back to the 2-RIR recommendation, then the last top set
    if (it.rec && it.rec.w > 0) { s.a = { w: it.rec.w, r: it.rec.reps }; return; }
    const top = it.last && C.perfSummary(it.last.sets, { mode: loadOf(EX[it.exId]), bw: it.last.bw }).top;
    if (top && top.w > 0 && top.r > 0) s.a = { w: top.w, r: top.r };
  }
  function reRep(i, k) {
    const it = S.active.items[i], s = it.sets[k]; if (!s || !s.a || !autoReps(s)) return;
    const r = C.repsFor(s.a.w, s.a.r, s.w, { mode: loadOf(EX[it.exId]), bw: curBW(), rir: Number.isFinite(s.rir) ? s.rir : s.t === 'F' ? 0 : 2 });
    if (r == null || r === s.r) return;
    s.r = r; const el = document.getElementById(`r_${i}_${k}`); if (el) { el.value = r; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  }

  // ---------- render (the shell draws the page; this module supplies its views) ----------
  function render() { Shell.render(); }
  const VIEWS = { train: () => viewTrain(), meso: () => viewMeso(), prog: () => viewProg() };
  function setTab(t) { ui.tab = VIEWS[t] ? t : 'train'; Shell.focus('train'); }

  // ---------- actions ----------
  window.gui_set = (k, v) => { ui[k] = v; render(); };
  window.gui_pw = (d) => { const m = activeMeso(); const w = (ui.pw || m.week) + d; ui.pw = Math.min(m.weeks, Math.max(1, w)); render(); };
  window.gui_d = (k, v) => { ui.draft[k] = v; if (k === 'weeks' || k === 'deload') { } };
  window.gui_day = (di, v) => { ui.draft.days[di].name = v; };
  window.gui_wd = (k, v) => { ui.wdraft[k] = v; if (k === 'rest') render(); };

  function newDraft() { return { id: C.uid(), name: 'Meso ' + (S.mesos.length + 1), start: Date.now(), weeks: 5, deload: true, startRIR: 3, week: 1, prio: {}, days: [{ id: C.uid(), name: 'Day 1', items: [] }] }; }
  const G = window.G = {
    go(t) { if (t === 'data') { Shell.go('more'); return; } ui.tab = VIEWS[t] ? t : 'train'; ui.modal = null; Shell.go('train'); },
    // --- session
    start(dayId) {
      const m = activeMeso(), d = m.days.find(x => x.id === dayId);
      ensurePids(m);
      S.active = { id: C.uid(), mesoId: m.id, week: m.week, dayId, name: d.name, start: Date.now(), note: '', items: d.items.filter(it => EX[it.exId]).map(it => buildItem(m, m.week, it.exId, it, dayId)) };
      save(); lock(); render(); window.scrollTo(0, 0);
    },
    sv(i, j, f, v) {
      const it = S.active.items[i], set = it.sets[j], old = set[f];
      if (f === 'w') pinAnchor(it, set);
      set[f] = f === 'w' ? fromDisp(v) : num(v);
      if (f === 'r') delete set.a;   // reps typed by hand: that's the target now (and the new anchor if the weight changes again)
      if (f === 'w') {
        reRep(i, j);
        it.sets.forEach((s, k) => { if (k > j && !s.done && (s.w === '' || s.w === old)) { pinAnchor(it, s); s.w = set.w; const el = document.getElementById(`w_${i}_${k}`); if (el) el.value = fw(set.w); reRep(i, k); } });
      }
      save();
    },
    chk(i, j) {
      const it = S.active.items[i], s = it.sets[j]; s.done = !s.done;
      if (s.done) {
        unlockAudio(); if (window.Native) window.Native.tap();
        if (s.w === '') s.w = 0; if (s.r === '') s.r = 0;
        // warm-ups rest short, drop sets go straight on, myo-rep clusters rest briefly
        const base = itRest(it), sec = s.t === 'W' ? Math.min(60, base) : s.t === 'D' ? 0 : s.t === 'M' ? 20 : base;
        if (sec > 0) startTimer(sec); else stopTimer();
        const work = it.sets.map((x, k) => C.isWork(x) ? k : -1).filter(k => k >= 0), lastW = work[work.length - 1];
        const am = S.mesos.find(m => m.id === S.active.mesoId);
        let said = false;
        if (j === lastW && C.isWork(s) && !(am && C.isDeload(am, S.active.week))) {
          const exceeded = S.settings.trigger === 'hit' ? s.r >= it.max : s.r > it.max;
          if (exceeded) { said = true; toast(loadOf(EX[it.exId]) === 'assist' ? '↑ Less assistance next time in this workout' : '↑ Weight goes up next time in this workout'); }
        }
        // first time this movement pulls ahead of last time today: say so (once)
        const w = !said && !it.wowHit && C.isWork(s) ? wowOf(it) : null;
        if (w && w.cmp && w.cmp.dir === 'up') { it.wowHit = true; toast(WOW_LINES[Math.floor(Math.random() * WOW_LINES.length)] + ' · ' + cmpTxt(w.cmp)); }
        // that was the movement's last set: pop up its feedback (with the muscle's, if it was the muscle's last movement)
        const ex = EX[it.exId];
        if (s.t !== 'W' && ex && !ui.modal && mvSetsDone(it.exId) && (!mvRated(ex.muscle, it.exId) || (muSetsDone(ex.muscle) && !muClosed(ex.muscle)))) {
          const q = fbPopFor(ex.muscle, it.exId); if (q) ui.modal = q;
        }
      }
      save(); render();
    },
    addSet(i) { const it = S.active.items[i], l = [...it.sets].reverse().find(x => x.t !== 'W') || it.sets[it.sets.length - 1] || { w: '', r: it.min }; it.sets.push({ w: l.w, r: l.r, rir: '', done: false, t: '' }); save(); render(); },
    // --- set types
    stAsk(i, j) { ui.modal = { type: 'stype', i, j }; render(); },
    stSet(i, j, t) {
      const it = S.active.items[i], st = it.sets[j]; ui.modal = null;
      // a different machine usually means the whole movement: mark every working set still open (or this one)
      if (t === 'X' && st.t !== 'X') {
        let n = 0; it.sets.forEach((x, k) => { if (k === j || (!x.done && (!x.t || x.t === 'F'))) { x.t = 'X'; n++; } });
        save(); render(); if (n > 1) toast(n + ' sets set to Different machine'); return;
      }
      st.t = t; if (t === 'F' && st.rir === '') st.rir = 0; save(); render();
    },
    /** ⋯ → Different machine today: toggles every non-warm-up set of this movement */
    otherMachine(i) {
      const it = S.active.items[i], on = !it.sets.some(x => x.t === 'X');
      it.sets.forEach(x => { if (on ? (x.t !== 'W' && x.t !== 'D' && x.t !== 'M') : x.t === 'X') x.t = on ? 'X' : ''; });
      ui.modal = null; save(); render(); toast(on ? 'Different machine: counts as volume, skipped for progression' : 'Back to your usual machine');
    },
    // --- warm-ups: replaces any unchecked warm-up sets with a fresh ramp to the first working set
    warm(i) {
      const it = S.active.items[i], ex = EX[it.exId];
      const first = it.sets.find(x => x.t !== 'W'), w = first ? +first.w || 0 : 0;
      ui.modal = null;
      if (!(w > 0)) { render(); toast('Enter a working weight first'); return; }
      const bar = ex.type === 'Barbell' ? 45 : 0; // lb
      const ramp = C.warmups(w, { inc: ex.inc, scheme: S.settings.warm, bar });
      if (!ramp.length) { render(); toast('Too light for a warm-up ramp'); return; }
      it.sets = ramp.map(x => ({ w: x.w, r: x.r, rir: '', done: false, t: 'W' })).concat(it.sets.filter(x => x.t !== 'W' || x.done));
      save(); render(); toast(`Added ${ramp.length} warm-up set${ramp.length === 1 ? '' : 's'}`);
    },
    // --- per-exercise rest
    restAsk(i) { ui.modal = { type: 'rest', i }; render(); },
    exInfo(i) { ui.modal = { type: 'exinfo', i }; render(); },
    restSet(i, sec) {
      const ex = EX[S.active.items[i].exId]; delete S.active.items[i].rest;
      if (sec == null) delete ex.rest; else if (sec > 0) ex.rest = Math.round(sec); else { toast('Enter seconds'); return; }
      ui.modal = null; save(); render(); toast(sec == null ? 'Using default rest' : 'Rest set to ' + mmss(ex.rest));
    },
    // --- per-muscle feedback
    fbm(mu, exId, k, v) {
      const a = S.active; a.fb = a.fb || {};
      const f = a.fb[mu] = Object.assign({}, a.fb[mu]); delete f.skip;
      f.mv = Object.assign({}, f.mv); f.mv[exId] = Object.assign({}, f.mv[exId], { [k]: v });
      // a movement-only sheet closes itself once both answers are in
      const q = ui.modal; if (q && q.type === 'fbpop' && !q.withMu && q.ids.every(id => mvRated(mu, id))) ui.modal = null;
      save(); render();
    },
    /** open the feedback sheet: from a Rate / Edit button, or right after a movement's last set */
    fbPop(mu, exId, mode) { const q = fbPopFor(mu, exId || '', mode); if (q) { ui.modal = q; render(); } },
    fb(mu, k, v) { const a = S.active; a.fb = a.fb || {}; const f = a.fb[mu] = Object.assign({}, a.fb[mu], { [k]: v }); delete f.skip; delete f.closed; save(); render(); },
    fbPopDone() {
      const q = ui.modal; ui.modal = null;
      if (q && q.type === 'fbpop' && q.withMu) { const f = fbOf(q.mu); if (f && C.fbComplete(f, fbExIds(q.mu))) f.closed = true; }
      save(); render();
    },
    fbSkip(mu, on) { const a = S.active; a.fb = a.fb || {}; if (on) a.fb[mu] = { skip: true }; else delete a.fb[mu]; if (ui.modal && ui.modal.type === 'fbpop') ui.modal = null; save(); render(); },
    // --- bodyweight (one entry per day; re-logging the same day replaces it)
    logBW(id) {
      const el = document.getElementById(id), w = fromDisp(el && el.value);
      if (!(w > 0)) { toast('Enter your bodyweight'); return; }
      Shell.logWeight(w);
      // rebuild untouched bodyweight/assisted lifts so recommendations pick up the new weight
      if (S.active) S.active.items.forEach((it, k) => { if (loadOf(EX[it.exId]) !== 'ext' && !it.sets.some(x => x.done)) { const m = S.mesos.find(x => x.id === S.active.mesoId); const nu = buildItem(m, S.active.week, it.exId, { sets: it.base, min: it.min, max: it.max, pid: it.pid }, S.active.dayId); nu.note = it.note; S.active.items[k] = nu; } });
      save(); render(); toast('Bodyweight logged');
    },
    rmSet(i) { const it = S.active.items[i]; if (it.sets.length > 1 && !it.sets[it.sets.length - 1].done) it.sets.pop(); save(); render(); },
    note(i, v) { S.active.items[i].note = v; save(); }, wnote(v) { S.active.note = v; save(); },
    swap(i) { ui.modal = { type: 'pick', mode: 'swap', i, q: '', muscle: EX[S.active.items[i].exId].muscle }; render(); },
    more(i) { ui.modal = { type: 'menu', i }; render(); },
    rmAsk(i) { ui.modal = { type: 'remove', i }; render(); },
    rmDo(i, perm) {
      const a = S.active, it = a.items[i]; if (!it) return;
      const name = EX[it.exId] ? EX[it.exId].name : 'Movement';
      if (perm) {
        const m = S.mesos.find(x => x.id === a.mesoId), day = m && m.days.find(d => d.id === a.dayId), slot = planSlot(day, it);
        if (slot && day.items.length > 1) day.items.splice(day.items.indexOf(slot), 1);
      }
      a.items.splice(i, 1); ui.modal = null; save(); render();
      toast(perm ? name + ' removed from mesocycle' : name + ' skipped');
    },
    finish(force) {
      const a = S.active, n = a.items.reduce((c, it) => c + it.sets.filter(s => s.done).length, 0);
      if (!n) { if (confirm('No completed sets. Discard this workout?')) G.discard(true); return; }
      const open = a.items.reduce((c, it) => c + it.sets.filter(s => !s.done).length, 0);
      if (open && !force) { ui.modal = { type: 'finishAsk', open }; render(); return; }
      ui.modal = null;
      // apply per-muscle feedback to this workout's plan for next week
      const fbNet = {};
      if (a.fb) Object.keys(a.fb).forEach(mu => {
        if (a.fb[mu] && a.fb[mu].skip) return;
        const pv = fbPreview(mu); if (!pv) return;
        fbNet[mu] = 0; if (!pv.changes.length) return;
        const { m: fm, items } = fbTargets(mu), ch = C.distributeSets(items, pv.delta, fbRoom(fm, mu, items), C.fbPrefs(a.fb[mu], items));
        const net = ch.reduce((x, c) => x + c.to - c.from, 0); fbNet[mu] = net;
        a.fb[mu].delta = net;
      });
      a.bw = curBW() || undefined; a.end = Date.now();
      const summary = buildSummary(a, fbNet);
      a.items.forEach(it => { it.sets = it.sets.filter(s => s.done); it.sets.forEach(s => delete s.a); delete it.last; delete it.wowHit; }); // `last` is a copy of older history
      a.items = a.items.filter(it => it.sets.length);
      S.sessions.push(a); S.active = null; stopTimer(); if (window.Native) window.Native.keepAwake(false); try { wake && wake.release(); } catch (e) { }
      ui.modal = { type: 'summary', data: summary };
      save(); if (window.Native && summary.prs) window.Native.success(); render(); window.scrollTo(0, 0);
    },
    closeSummary() { ui.modal = null; render(); },
    aiHideMeso(id) { const x = S.mesos.find(m => m.id === id); if (!x) return; x.aiHide = !x.aiHide; save(); render(); },
    discard(skip) { if (skip || confirm('Discard this workout?')) { S.active = null; stopTimer(); if (window.Native) window.Native.keepAwake(false); save(); render(); } },
    tAdd(s) { timerEnd += s * 1000; timerBeeped = false; if (window.Native) window.Native.timerArm(Math.ceil((timerEnd - Date.now()) / 1000)); tickTimer(); }, tStop: stopTimer,
    nextWeek() { const m = activeMeso(); if (m.week >= m.weeks) { G.endMeso(); return; } if (confirm('Advance to week ' + (m.week + 1) + '?')) { m.week++; ui.pw = null; save(); render(); } },
    dlAsk() { if (S.active) { toast('Finish or discard the workout in progress first'); return; } ui.modal = { type: 'deload' }; render(); },
    dlSet(wk) {
      const m = activeMeso(); if (!m) return;
      if (m.early) C.undoEarlyDeload(m);
      if (C.deloadEarly(m, wk)) toast(wk === m.week ? 'Deload starts now' : 'Deload set for week ' + wk);
      ui.modal = null; ui.pw = null; save(); render();
    },
    dlUndo() { const m = activeMeso(); if (m && C.undoEarlyDeload(m)) { if (m.week > m.weeks) m.week = m.weeks; toast('Back to the plan'); } ui.modal = null; save(); render(); },
    endMeso() { const m = activeMeso(); if (m && confirm('Archive "' + m.name + '"? Your logged data stays.')) { m.ended = Date.now(); S.activeMesoId = null; save(); render(); } },
    // --- builder
    newMeso() { ui.draft = null; ui.wizSaved = null; ui.wiz = { step: 'mode', days: 4, prio: {}, type: null, free: [] }; setTab('meso'); render(); window.scrollTo(0, 0); },
    wizMode(m) {
      if (m === 'custom') { ui.wiz = null; ui.draft = newDraft(); }
      else ui.wiz.step = 'days';
      render(); window.scrollTo(0, 0);
    },
    wizDays(n) { ui.wiz.days = n; render(); },
    wizStep(s) {
      if (s === 'mode' && ui.wiz && ui.wiz.step === 'mode') { G.cancelDraft(); return; }
      if (!ui.wiz) ui.wiz = ui.wizSaved ? Object.assign(clone(ui.wizSaved), { step: s }) : { step: s, days: (ui.draft && ui.draft.days.length) || 4, prio: (ui.draft && ui.draft.prio) || {}, type: null, free: [] };
      else ui.wiz.step = s;
      ui.draft = null; render(); window.scrollTo(0, 0);
    },
    wizPrio(mu) { G.setPrio(ui.wiz.prio, mu); },
    wizSplit(t) {
      const w = ui.wiz; w.type = t;
      if (t === 'freestyle') { w.free = Array.from({ length: w.days }, (_, i) => (w.free[i] && w.free[i].length) ? w.free[i] : ['', '', '']); w.step = 'free'; render(); window.scrollTo(0, 0); }
      else G.wizGen();
    },
    freeSet(di, si, v) { ui.wiz.free[di][si] = v; render(); },
    freeAdd(di) { const d = ui.wiz.free[di]; if (d.length < C.DAY_ORDER.length) d.push(''); render(); },
    freeDel(di, si) { const d = ui.wiz.free[di]; if (d.length > 1) d.splice(si, 1); render(); },
    wizGen(force) {
      const w = ui.wiz, prev = lastMeso();
      if (w.type === 'freestyle' && !force) {
        const miss = C.missingMuscles(w.free);
        if (miss.length) { ui.modal = { type: 'missing', list: miss }; render(); return; }
      }
      ui.modal = null;
      const prefer = new Set(prev ? prev.days.flatMap(d => d.items.map(i => i.exId)) : []);
      const days = C.generatePlan({ days: w.days, prio: w.prio, type: w.type, free: w.free, exercises: S.exercises, prefer, ranges: lastRanges(), ratings: ratings() });
      const d = newDraft();
      d.days = days; d.prio = clone(w.prio); d.fromWiz = w.type;
      d.name = SPLITS[w.type] + ' ' + w.days + 'd';
      ui.wizSaved = clone(w); ui.draft = d; ui.wiz = null; save(); render(); window.scrollTo(0, 0);
    },
    schedMode(mode) {
      const m = activeMeso(); if (!m) return;
      m.sched = mode === 'fixed' ? 'fixed' : 'async';
      // first switch to fixed: spread the days Mon/Tue/Thu/Fri-style so there's a sensible starting point
      if (m.sched === 'fixed' && !m.days.some(d => Number.isInteger(d.dow))) {
        const lay = { 1: [1], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6], 7: [0, 1, 2, 3, 4, 5, 6] }[Math.min(7, m.days.length)] || [];
        m.days.forEach((d, k) => { if (lay[k] != null) d.dow = lay[k]; });
      }
      save(); render();
    },
    dow(dayId, v) {
      const m = activeMeso(), d = m && m.days.find(x => x.id === dayId); if (!d) return;
      if (v === '') delete d.dow; else d.dow = +v;
      save(); render();
    },
    editMeso() { ui.draft = Object.assign(clone(activeMeso()), { editing: true }); render(); window.scrollTo(0, 0); },
    cancelDraft() { const back = ui.draft && ui.draft.asTmpl; ui.draft = null; ui.wiz = null; if (back) { ui.tk = 'prog'; Shell.more('templates'); } else render(); },
    cyc(mu) { G.setPrio(ui.draft.prio, mu); },
    setPrio(prio, mu) {
      const nx = C.nextPrio(prio, mu); prio[mu] = nx;
      if (nx === 'P' && C.prioCount(prio) === C.MAX_PRIO + 1) toast('Over ' + C.MAX_PRIO + ' Priority — allowed, see the note');
      render();
    },
    tmpl(id) {
      const p = id && (findP(id) || C.PROGRAMS.find(x => x.name === id)); if (!p) return; const d = ui.draft;
      d.days = daysOf(p).map(x => ({ id: C.uid(), name: x.name, items: resolveItems(x.items) })).filter(x => x.items.length);
      d.prio = clone(p.prio || {}); if (!d.name || /^Meso \d+$/.test(d.name)) d.name = p.name;
      save(); render();
    },
    addDay() { ui.draft.days.push({ id: C.uid(), name: 'Day ' + (ui.draft.days.length + 1), items: [] }); render(); },
    dupDay(di) { const d = clone(ui.draft.days[di]); d.id = C.uid(); d.name += ' (2)'; ui.draft.days.splice(di + 1, 0, d); render(); },
    delDay(di) { if (confirm('Remove this day?')) { ui.draft.days.splice(di, 1); render(); } },
    delItem(di, ii) { ui.draft.days[di].items.splice(ii, 1); render(); },
    keepOld(di, ii) { const it = ui.draft.days[di].items[ii]; if (it && it.repl && EX[it.repl]) { it.exId = it.repl; delete it.repl; render(); } },
    up(di, ii) { const l = ui.draft.days[di].items; if (ii > 0) { [l[ii - 1], l[ii]] = [l[ii], l[ii - 1]]; render(); } },
    it(di, ii, f, v) { ui.draft.days[di].items[ii][f] = Math.max(1, parseInt(v) || 1); },
    addEx(di) { ui.modal = { type: 'pick', mode: 'add', di, q: '', muscle: '' }; render(); },
    saveDraft() {
      const d = ui.draft; if (!d) return;
      if (!d.days.some(x => x.items.length)) { toast('Add at least one exercise'); return; }
      d.days = d.days.filter(x => x.items.length);
      const bad = d.days.flatMap(x => x.items).find(i => i.min > i.max); if (bad) { toast('Min reps must be ≤ max reps'); return; }
      const wasEditing = d.editing; delete d.editing; delete d.fromWiz; delete d.fromTmpl; delete d.fromAI;
      d.days.forEach(x => x.items.forEach(it => { delete it.repl; }));
      if (wasEditing) {
        const k = S.mesos.findIndex(m => m.id === d.id), was = S.mesos[k];
        if (d.early && (d.weeks !== was.weeks || d.deload !== was.deload)) { delete d.early; delete d.planWeeks; delete d.planDeload; }   // edited the length: that's the plan now
        S.mesos[k] = d; if (d.week > d.weeks) d.week = d.weeks;
      }
      else { const old = activeMeso(); if (old) old.ended = Date.now(); d.start = Date.now(); S.mesos.push(d); S.activeMesoId = d.id; }
      ui.draft = null; setTab(wasEditing ? 'meso' : 'train'); save(); render(); window.scrollTo(0, 0);
    },
    // --- picker / exercise editor
    pq(v) { ui.modal.q = v; $('#pl').innerHTML = pickList(); },
    // filter chips refresh in place so the search field keeps focus (and the keyboard stays up)
    pm(mu) { ui.modal.muscle = ui.modal.muscle === mu ? '' : mu; $('#pmc').innerHTML = pickChips('m'); $('#pl').innerHTML = pickList(); $('#pl').scrollTop = 0; },
    pt(t) { ui.modal.tf = ui.modal.tf === t ? '' : t; $('#ptc').innerHTML = pickChips('t'); $('#pl').innerHTML = pickList(); $('#pl').scrollTop = 0; },
    swapD(di, ii) { ui.modal = { type: 'pick', mode: 'dswap', di, ii, q: '', muscle: EX[ui.draft.days[di].items[ii].exId].muscle }; render(); },
    // --- import a program from an AI reply
    aiImport() { if (S.active) { toast('Finish or discard the workout in progress first'); return; } ui.draft = null; ui.wiz = null; ui.aiimp = { step: 'paste', text: '' }; ui.modal = { type: 'aiimp' }; setTab('meso'); render(); },
    aiImpText(v) { ui.aiimp.text = v; },
    async aiImpPaste() {
      try { const t = await navigator.clipboard.readText(); if (t) { ui.aiimp.text = t; ui.aiimp.err = ''; render(); return; } } catch (e) { }
      toast('Clipboard blocked: long-press the box and Paste');
    },
    aiImpRead() {
      const st = ui.aiimp, el = $('#aiimp_t'), t = (el && el.value) || st.text; st.text = t;
      // notes first (saved straight away; the same reply twice is kept once), then any program block
      st.notes = Shell.aiNotesImport ? Shell.aiNotesImport(t) : null;
      const ex = C.extractProgramBlock(t);
      if (ex.error) {
        if (st.notes) { st.step = 'notes'; st.err = ''; render(); return; }
        st.err = /No program block/.test(ex.error) ? 'Nothing to import: no opencoach-notes or opencoach block found. Ask the AI to end its answer with them.' : ex.error; render(); return;
      }
      const res = C.parseProgram(ex.obj, S.exercises);
      if (!res.plan.days.length) { st.err = 'The program block has no days with exercises.'; render(); return; }
      st.res = res; st.step = 'review'; st.err = ''; render();
    },
    aiImpBack() { ui.aiimp.step = 'paste'; render(); },
    aiImpClose() { ui.aiimp = null; ui.modal = null; render(); },
    aiImpPick(di, ii) { const it = ui.aiimp.res.plan.days[di].items[ii]; ui.modal = { type: 'pick', mode: 'aimatch', di, ii, q: it.exId ? '' : it.name.split(/\s+/).slice(-1)[0], muscle: it.muscle || '' }; render(); },
    aiImpDrop(di, ii) {
      const p = ui.aiimp.res.plan; p.days[di].items.splice(ii, 1);
      if (!p.days[di].items.length) p.days.splice(di, 1);
      render();
    },
    aiImpFood() { const n = ui.aiimp.res.nutrition; ui.modal = null; MACROS.proposeTargets(n); },
    aiImpUse(mode) {
      const p = ui.aiimp.res.plan;
      if (p.days.some(d => d.items.some(it => !EX[it.exId]))) { toast('Pick or drop the unmatched exercises first'); return; }
      ui.draft = aiDraft(p, mode); ui.aiimp = null; ui.modal = null; setTab('meso'); save(); render(); window.scrollTo(0, 0);
    },
    pick(exId) {
      const q = ui.modal, ex = EX[exId];
      if (q.mode === 'aimatch') {
        const it = ui.aiimp && ui.aiimp.res.plan.days[q.di].items[q.ii];
        if (it) { it.exId = exId; it.fuzzy = false; it.muscle = ex.muscle; }
        ui.modal = { type: 'aiimp' }; render(); return;
      }
      if (q.mode === 'add') ui.draft.days[q.di].items.push({ exId, sets: 3, min: ex.min, max: ex.max });
      else if (q.mode === 'dswap') ui.draft.days[q.di].items[q.ii].exId = exId; // keeps sets + rep range you set
      else if (q.mode === 'wadd') ui.wdraft.items.push({ exId, sets: 3, min: ex.min, max: ex.max });
      else if (q.mode === 'wswap') ui.wdraft.items[q.ii].exId = exId;
      else if (q.mode === 'sadd') {
        // a movement added mid-workout: this session only
        const a = S.active, m = S.mesos.find(x => x.id === a.mesoId) || null;
        const it = buildItem(m, a.week, exId, { sets: 3, min: ex.min, max: ex.max, rest: a.rest }, a.quick ? a.dayId : null);
        it.added = true; a.items.push(it); save();
        ui.modal = null; render();
        requestAnimationFrame(() => { const el = document.getElementById(`w_${a.items.length - 1}_0`); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
        return;
      }
      else {
        const a = S.active, m = S.mesos.find(x => x.id === a.mesoId) || null, old = a.items[q.i], oldId = old.exId;
        if (oldId !== exId) {
          a.items[q.i] = buildItem(m, a.week, exId, { sets: old.base || old.sets.length, min: old.min, max: old.max, pid: old.pid, rest: old.rest }, a.dayId);
          const day = m && m.days.find(d => d.id === a.dayId), t = planSlot(day, old);
          if (t && confirm('Also replace it in the mesocycle for future sessions?\n\nOK = permanent swap\nCancel = this workout only')) t.exId = exId;
          save();
        }
      }
      ui.modal = null; render();
    },
    closeModal() { ui.modal = ui.modal && ui.modal.mode === 'aimatch' && ui.aiimp ? { type: 'aiimp' } : null; render(); },
    exEdit(id, fromPick) {
      // creating from the picker: whatever was typed in the search becomes the name ("cable fly" → "Cable Fly")
      const typed = fromPick && ui.modal ? String(ui.modal.q || '').trim().replace(/\s+/g, ' ') : '';
      const name = typed && typed === typed.toLowerCase() ? typed.replace(/(^|[\s(/-])([a-z])/g, (_, p, c) => p + c.toUpperCase()) : typed;
      const ex = id ? clone(EX[id]) : { name, muscle: (ui.modal && ui.modal.muscle) || 'Chest', type: (ui.modal && ui.modal.tf) || (name ? C.inferType(name) : 'Other'), min: 8, max: 12, inc: 5 };
      ui.modal = { type: 'ex', id, ex, fromPick: !!fromPick, back: fromPick ? ui.modal : null }; render();
    },
    exSave() {
      const q = ui.modal, rest = parseInt($('#e_rest').value);
      const e = { name: $('#e_name').value.trim(), muscle: $('#e_mu').value, type: $('#e_type').value, min: +$('#e_min').value || 1, max: +$('#e_max').value || 1, inc: +$('#e_inc').value || 5, load: $('#e_load').value };
      if (rest > 0) e.rest = rest; else if (q.id) delete EX[q.id].rest;
      const pat = $('#e_pat').value, iso = $('#e_iso').value;
      if (pat) e.pat = pat; else if (q.id) delete EX[q.id].pat;
      if (iso) e.iso = iso === 'i'; else if (q.id) delete EX[q.id].iso;
      if (!e.name) { toast('Name required'); return; } if (e.min > e.max) { toast('Min reps must be ≤ max'); return; }
      if (q.id) Object.assign(EX[q.id], e); else S.exercises.push(Object.assign(e, { id: 'u' + C.uid() }));
      save(); reindex(); ui.modal = q.back || null; if (q.back) q.back.q = e.name; render();
    },
    /** live "Auto: …" labels while the name is typed */
    exGuess(name) {
      const ps = $('#e_pat'), is = $('#e_iso'); if (!ps || !is) return;
      const g = C.guessPattern(name), pat = ps.value || undefined;
      ps.options[0].text = 'Auto: ' + (g ? patLbl(g) : 'own pattern');
      is.options[0].text = 'Auto: ' + (C.isIso({ name, pat, id: 'x' }) ? 'Isolation' : 'Compound');
    },
    exDel() {
      const id = ui.modal.id; if (S.sessions.some(s => s.items.some(i => i.exId === id)) && !confirm('This exercise has logged history. Delete it anyway? (History rows will show "?")')) return;
      S.exercises = S.exercises.filter(e => e.id !== id); save(); ui.modal = null; render();
    },
    // --- quick workouts (outside the mesocycle)
    qOpen() { if (S.active) { toast('Finish or discard the workout in progress first'); G.go('train'); return; } ui.modal = { type: 'quick' }; render(); },
    /** id: a workout template id, or '' for an empty workout */
    qStart(id) {
      if (S.active) { ui.modal = null; toast('Finish or discard the workout in progress first'); G.go('train'); return; }
      const t = id ? findW(id) : null; if (id && !t) return;
      const key = t ? 'q:' + t.id : null, rest = t && t.rest > 0 ? t.rest : null;
      const items = t ? resolveItems(t.items).map(x => Object.assign(x, rest && !Number.isFinite(x.rest) ? { rest } : {})) : [];
      S.active = { id: C.uid(), mesoId: null, quick: true, tmpl: t ? t.id : null, week: null, dayId: key, name: t ? t.name : 'Quick workout', start: Date.now(), note: '', rest: rest || undefined,
        items: items.filter(x => EX[x.exId]).map(x => buildItem(null, null, x.exId, x, key)) };
      ui.modal = null; ui.tab = 'train'; ui.wiz = null; ui.draft = null; ui.wdraft = null; Shell.focus('train');
      save(); lock(); render(); window.scrollTo(0, 0);
    },
    sAdd() { ui.modal = { type: 'pick', mode: 'sadd', q: '', muscle: '' }; render(); },
    wowOpen(i) { ui.modal = { type: 'wow', i }; render(); },
    // --- templates tab
    tkGo(k) { ui.wiz = null; ui.draft = null; ui.wdraft = null; ui.modal = null; ui.tk = k; Shell.more('templates'); },
    tPrev(kind, id) { ui.modal = { type: 'tprev', kind, id }; render(); },
    progUse(id) {
      const p = findP(id); if (!p) return;
      const d = newDraft(); d.name = p.name; d.weeks = p.weeks || 5; d.deload = p.deload !== false; d.prio = clone(p.prio || {}); d.fromTmpl = p.name;
      d.days = daysOf(p).map(x => ({ id: C.uid(), name: x.name, items: resolveItems(x.items) })).filter(x => x.items.length);
      ui.modal = null; ui.wiz = null; ui.wdraft = null; ui.draft = d; setTab('meso'); save(); render(); window.scrollTo(0, 0);
    },
    /** program template builder: the mesocycle builder in template mode (Save template instead of Start) */
    pNew() { ui.modal = null; ui.wiz = null; ui.draft = Object.assign(newDraft(), { asTmpl: true, name: '', days: [{ id: C.uid(), name: 'Day 1', items: [] }] }); setTab('meso'); render(); window.scrollTo(0, 0); },
    pEdit(id) {
      const p = S.programs.find(x => x.id === id); if (!p) return;
      const d = Object.assign(newDraft(), { asTmpl: true, tmplId: id, name: p.name, weeks: p.weeks || 5, deload: p.deload !== false, prio: clone(p.prio || {}) });
      d.days = daysOf(p).map(x => ({ id: C.uid(), name: x.name, items: resolveItems(x.items) }));
      ui.modal = null; ui.wiz = null; ui.draft = d; setTab('meso'); render(); window.scrollTo(0, 0);
    },
    pTmplSave() {
      const d = ui.draft, name = (d.name || '').trim();
      if (!name) { toast('Give it a name'); return; }
      const days = d.days.map(x => ({ name: x.name, items: tItems(x.items) })).filter(x => x.items.length);
      if (!days.length) { toast('Add at least one exercise'); return; }
      if (d.days.some(x => x.items.some(i => i.min > i.max))) { toast('Min reps must be ≤ max reps'); return; }
      const p = { id: d.tmplId || 'p' + C.uid(), name, weeks: d.weeks, deload: !!d.deload, prio: clone(d.prio || {}), days };
      const k = S.programs.findIndex(x => x.id === d.tmplId);
      if (k >= 0) S.programs[k] = Object.assign({}, S.programs[k], p); else S.programs.push(Object.assign(p, { created: Date.now() }));
      ui.draft = null; ui.tk = 'prog'; save(); Shell.more('templates'); toast('Program template saved');
    },
    pDel(id) { const p = S.programs.find(x => x.id === id); if (p && confirm('Delete "' + p.name + '"?')) { S.programs = S.programs.filter(x => x !== p); ui.modal = null; save(); render(); } },
    /** src: 'meso' (the active block) | 'draft' (the builder) */
    pSaveAsk(src) { const m = src === 'draft' ? ui.draft : activeMeso(); if (!m) return; ui.modal = { type: 'tname', kind: 'prog', src, name: m.name }; render(); },
    /** src: 'session' (open quick workout) | 'day' (a mesocycle day, dayId) */
    wSaveAsk(src, dayId) {
      const m = activeMeso(), day = src === 'day' && m && m.days.find(d => d.id === dayId);
      ui.modal = { type: 'tname', kind: 'work', src, dayId, name: src === 'day' ? (day ? day.name : '') : (S.active && S.active.name !== 'Quick workout' ? S.active.name : '') }; render();
    },
    tnameSave() {
      const q = ui.modal, name = ($('#tn_name').value || '').trim(); if (!name) { toast('Give it a name'); return; }
      if (q.kind === 'prog') {
        const m = q.src === 'draft' ? ui.draft : activeMeso(); if (!m) return;
        const days = m.days.map(d => ({ name: d.name, items: tItems(d.items) })).filter(d => d.items.length);
        if (!days.length) { toast('Add some exercises first'); return; }
        S.programs.push({ id: 'p' + C.uid(), name, weeks: m.weeks, deload: !!m.deload, prio: clone(m.prio || {}), days, created: Date.now() });
        ui.modal = null; save(); render(); toast('Saved to Templates → Programs');
        return;
      }
      let items = [];
      if (q.src === 'session' && S.active) items = tItems(S.active.items, (it) => it.sets.filter(x => x.t !== 'W').length);
      else { const m = activeMeso(), day = m && m.days.find(d => d.id === q.dayId); if (day) items = tItems(day.items); }
      if (!items.length) { toast('Add some exercises first'); return; }
      const rs = [...new Set(items.map(x => x.rest))], t = { id: 'w' + C.uid(), name, items, created: Date.now() };
      if (rs.length === 1 && Number.isFinite(rs[0])) { t.rest = rs[0]; items.forEach(x => { delete x.rest; }); }
      S.wtemplates.push(t);
      // the open quick workout becomes this template's first run, so next time progresses from it
      if (q.src === 'session' && S.active && S.active.quick) Object.assign(S.active, { name, tmpl: t.id, dayId: 'q:' + t.id });
      ui.modal = null; save(); render(); toast('Saved to your workouts');
    },
    // --- workout template editor
    wNew() { ui.modal = null; ui.wdraft = { id: null, name: '', rest: null, items: [] }; ui.tk = 'work'; Shell.more('templates'); },
    wEdit(id) { const t = S.wtemplates.find(x => x.id === id); if (!t) return; ui.modal = null; ui.wdraft = { id, name: t.name, rest: t.rest || null, items: clone(t.items).filter(x => EX[x.exId]) }; ui.tk = 'work'; Shell.more('templates'); },
    wCustomize(id) { const t = findW(id); if (!t) return; ui.modal = null; ui.wdraft = { id: null, name: t.name + ' (mine)', rest: t.rest || null, items: resolveItems(t.items) }; ui.tk = 'work'; save(); Shell.more('templates'); },
    wDel(id) { const t = S.wtemplates.find(x => x.id === id); if (t && confirm('Delete "' + t.name + '"?')) { S.wtemplates = S.wtemplates.filter(x => x !== t); ui.modal = null; ui.wdraft = null; save(); render(); } },
    wdIt(ii, f, v) { ui.wdraft.items[ii][f] = Math.max(1, parseInt(v) || 1); },
    wdDel(ii) { ui.wdraft.items.splice(ii, 1); render(); },
    wdUp(ii) { const l = ui.wdraft.items; if (ii > 0) { [l[ii - 1], l[ii]] = [l[ii], l[ii - 1]]; render(); } },
    wdAdd() { ui.modal = { type: 'pick', mode: 'wadd', q: '', muscle: '' }; render(); },
    wdSwap(ii) { ui.modal = { type: 'pick', mode: 'wswap', ii, q: '', muscle: EX[ui.wdraft.items[ii].exId] ? EX[ui.wdraft.items[ii].exId].muscle : '' }; render(); },
    wdCancel() { ui.wdraft = null; render(); window.scrollTo(0, 0); },
    wdSave() {
      const w = ui.wdraft, name = (w.name || '').trim();
      if (!name) { toast('Give it a name'); return; } if (!w.items.length) { toast('Add at least one exercise'); return; }
      if (w.items.some(i => i.min > i.max)) { toast('Min reps must be ≤ max reps'); return; }
      const t = { id: w.id || 'w' + C.uid(), name, items: tItems(w.items) }; if (w.rest > 0) t.rest = w.rest;
      const k = S.wtemplates.findIndex(x => x.id === w.id);
      if (k >= 0) S.wtemplates[k] = Object.assign({}, S.wtemplates[k], t); else S.wtemplates.push(Object.assign(t, { created: Date.now() }));
      ui.wdraft = null; ui.tk = 'work'; save(); render(); window.scrollTo(0, 0); toast('Template saved');
    },
    // --- data
    expCSV() { shareOrDownload('opengains-' + new Date().toISOString().slice(0, 10) + '.csv', C.toCSV(S.sessions, EX, Object.fromEntries(S.mesos.map(m => [m.id, m])), 'lb', bwAt), 'text/csv'); render(); },
    setting(k, v) { S.settings[k] = v; save(); render(); },
    openS(id) { ui.openSess = ui.openSess === id ? null : id; render(); },
    delSess(id) { if (confirm('Delete this workout?')) { S.sessions = S.sessions.filter(s => s.id !== id); save(); render(); } },
  };

  if (S.active) lock();

  /** Module interface used by the shell */
  window.GAINS = {
    view() { reindex(); return (VIEWS[ui.tab] || VIEWS.train)(); },
    modal() { reindex(); return ui.modal ? modalHTML() : ''; },
    closeModal() { ui.modal = null; },
    busy() { return !!(ui.wiz || ui.draft); },
    get tab() { return ui.tab; },
    set tab(t) { ui.tab = VIEWS[t] ? t : 'train'; },
    state: () => S,
    replace(j) { S = load(j); S.active = null; reindex(); return S; },
    reset() { S = fresh(); reindex(); stopTimer(); },
    takeLegacyBW() { const l = S._legacyBW; delete S._legacyBW; return l || null; },
    hasData: () => !!(S.sessions.length || S.mesos.length),
    hasActiveMeso: () => !!activeMeso(),
    aiLibrary, aiImport: () => G.aiImport(),
    aiSummary,
    dayInfo,
    settingsHTML, historyHTML, libraryHTML, todayCard, templatesHTML,
    templateCount: () => C.PROGRAMS.length + C.WORKOUTS.length + S.programs.length + S.wtemplates.length,
  };
})();
