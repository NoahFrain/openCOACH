/* macros.js — openCOACH nutrition + body module (formerly openMACROS v2.2). State is persisted by Shell.
   Owns the weigh-in log, which is the single bodyweight source for the whole app. */
(function () {
  'use strict';
  const C = window.MCore;
  const Shell = window.Shell;
  const SV = 2; // state schema version
  const MKEYS = ['waist', 'neck', 'chest', 'arms', 'hips']; // tape measurements, stored in inches
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const r0 = (x) => Math.round(+x || 0);
  const r1 = (x) => Math.round((+x || 0) * 10) / 10;
  const r2 = (x) => Math.round((+x || 0) * 100) / 100;
  const clone = (o) => JSON.parse(JSON.stringify(o));

  const ICONS = {
    dots: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>',
    copy: '<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
    paste: '<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4.5" width="14" height="16.5" rx="2.5"/><path d="M9 4.5V3.5h6v1M9 12h6M9 16h4"/></svg>',
    send: '<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="13" height="15" rx="2.5"/><path d="M3.5 9.5h13M8 3v4M12 3v4M15 15h6M18.5 12.5L21 15l-2.5 2.5"/></svg>',
    fetch: '<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="7.5" y="5" width="13" height="15" rx="2.5"/><path d="M7.5 9.5h13M12 3v4M16 3v4M2.5 15h6M6 12.5L8.5 15 6 17.5"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
    log: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/><circle cx="18.5" cy="18" r="2.5"/></svg>',
    plan: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 3.5V6M12 18v2.5M3.5 12H6M18 12h2.5"/></svg>',
    body: '<svg viewBox="0 0 24 24"><path d="M4 19h16M5 15l4.5-4.5 3.5 3 6-7"/><path d="M15.5 6.5H19V10"/></svg>',
    data: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="6" rx="7.5" ry="3"/><path d="M4.5 6v6c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3V6"/><path d="M4.5 12v6c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3v-6"/></svg>',
    scan: '<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/><path d="M7 12h10"/></svg>',
  };
  const brandBar = (right) => Shell.topbar(right ? `<div class="row" style="gap:6px">${right}</div>` : '');

  // ---------- state ----------
  function fresh() {
    return {
      v: SV,
      settings: { unit: 'lb', waterUnit: 'oz', showRemaining: true, waterGoalOz: 96, cycle: false, cycleShift: 250, meals: C.MEALS.slice(), split: { mode: 'even', pct: {}, mp: {}, mg: {} } },
      profile: { sex: 'male', age: 30, heightIn: 70, startWeightLb: 180, bfPct: '', activity: 'moderate' },
      goal: null,
      plan: null,
      lastCheckIn: null,
      foods: C.seedFoods(),
      recipes: [],
      logs: {},
      water: {},
      weights: [],
      dayMeta: {},
      dayType: {},   // 'YYYY-MM-DD': 'T' training | 'R' rest — manual marks; unmarked days follow the training schedule
      planHist: [],  // [{ from, plan, cycle }] — every target change, so past days keep the targets they had
      dayTgt: {},    // 'YYYY-MM-DD': targets frozen once a logged day is over
      mealPlan: {},  // meal name → [{ foodId, grams, lock }] — the Planner's template
      mealDone: {},  // 'YYYY-MM-DD': { meal: true } — meals marked complete in the Planner
      lastBackup: null,
    };
  }
  /** Normalize any stored/restored state to the current schema */
  function migrate(j) {
    const base = fresh();
    const m = Object.assign(base, j);
    m.settings = Object.assign(fresh().settings, j.settings || {});
    delete m.settings.usdaKey; // optional USDA key removed: basic foods are bundled, branded items come from Open Food Facts
    m.profile = Object.assign(fresh().profile, j.profile || {});
    m.dayMeta = j.dayMeta || {};
    m.dayType = j.dayType || {};
    m.settings.meals = C.mealList(m.settings);
    m.settings.split = Object.assign({ mode: 'even', pct: {}, mp: {}, mg: {} }, m.settings.split || {});
    if (!m.settings.split.mp || typeof m.settings.split.mp !== 'object') m.settings.split.mp = {};
    if (!m.settings.split.mg || typeof m.settings.split.mg !== 'object') m.settings.split.mg = {};
    m.planHist = Array.isArray(j.planHist) ? j.planHist.filter(h => h && typeof h.from === 'string' && h.plan).sort((a, b) => a.from.localeCompare(b.from)) : [];
    // before history existed every day showed the current plan; start the history from it
    if (m.plan && !m.planHist.length) m.planHist = [{ from: '', plan: m.plan, cycle: { on: !!m.settings.cycle, shift: m.settings.cycleShift } }];
    m.dayTgt = (j.dayTgt && typeof j.dayTgt === 'object') ? j.dayTgt : {};
    m.mealPlan = (j.mealPlan && typeof j.mealPlan === 'object') ? j.mealPlan : {};
    m.mealDone = (j.mealDone && typeof j.mealDone === 'object') ? j.mealDone : {};
    delete m.tutorialSeen;
    m.foods = Array.isArray(j.foods) ? j.foods : C.seedFoods();
    // New seed foods from later builds appear without touching user edits
    const have = new Set(m.foods.map(f => f.id));
    for (const f of C.seedFoods()) if (!have.has(f.id)) m.foods.push(f);
    if ((+j.v || 1) < 2) {
      // v1 → v2: freeze nutrients onto entries; convert tape measurements to inches
      const byId = Object.fromEntries(m.foods.map(f => [f.id, f]));
      for (const dk in m.logs) for (const e of (m.logs[dk] || [])) {
        if (!e.quick && !e.snap && byId[e.foodId]) e.snap = C.snapFood(byId[e.foodId]);
      }
      if (m.settings.unit === 'kg') for (const w of m.weights) for (const k of MKEYS) if (+w[k] > 0) w[k] = r2(w[k] / C.CM_PER_IN);
    }
    m.v = SV;
    return m;
  }
  function load(j) {
    try { if (j && j.v) return migrate(j); } catch (e) { console.error(e); }
    return fresh();
  }
  let S = load(Shell.part('macros'));
  function save() { Shell.save(); }

  // FOOD indexes every food, including soft-deleted (hidden) ones, so old entries & recipes still resolve
  let FOOD = {};
  function reindex() { FOOD = Object.fromEntries(S.foods.map(f => [f.id, f])); }
  reindex();
  const visibleFoods = () => S.foods.filter(f => !f.hidden);

  // ---------- Bundled food catalog: curated chain menus + OpenNutrition + USDA basics. On-device, no key ----------
  // data/*.json are built by the "Food data" GitHub Action; until they exist, search runs on chains + your library.
  const FS = window.FoodSearch;
  const BUNDLES = ['data/opennutrition.json', 'data/usda.json'];
  const CATALOG = { chains: FS ? FS.chainFoods(window.CHAIN_MENUS || []) : [], lists: {}, index: null, loading: false, loaded: false };
  function catalogIndex() {
    if (!FS) return [];
    if (!CATALOG.index) CATALOG.index = FS.catalogIndex(CATALOG.chains, ...Object.values(CATALOG.lists));
    return CATALOG.index;
  }
  function loadCatalog() {
    if (!FS || CATALOG.loading || CATALOG.loaded) return;
    CATALOG.loading = true;
    Promise.all(BUNDLES.map(u => fetch(u).then(r => (r.ok ? r.json() : null)).catch(() => null))).then(list => {
      list.forEach((j, i) => { if (j && Array.isArray(j.rows)) CATALOG.lists[BUNDLES[i]] = FS.bundleFoods(j); });
      CATALOG.index = null; CATALOG.loaded = true; CATALOG.loading = false;
      if (ui.modal && ui.modal.type === 'add' && (ui.modal.q || '').trim() && $('#fl')) $('#fl').innerHTML = foodPickList();
    });
  }
  /** your library, ranked by the same scorer: favorites and foods you log often float up */
  function localIndex() {
    const rf = C.recentFoods(S.logs, { limit: 30 }), rec = new Set(rf.recent), freq = new Set(rf.frequent);
    return FS.makeIndex(visibleFoods(), { text: (f) => f.alt || '', brand: (f) => f.brand || '', boost: (f) => 4 + (f.fav ? 6 : 0) + (freq.has(f.id) ? 3 : 0) + (rec.has(f.id) ? 2 : 0) });
  }
  const coachOpts = () => ({ dayMeta: S.dayMeta, planKcal: S.plan ? S.plan.kcal : 0, planKcalFor: basePlanKcal });
  const meals = () => S.settings.meals;
  /** A JS string literal safe inside a double-quoted HTML attribute (meal names are user text) */
  const js = (s) => esc(JSON.stringify(String(s ?? '')));

  // ---------- targets by date (locked history) ----------
  const cycleNow = () => ({ on: !!S.settings.cycle, shift: S.settings.cycleShift });
  function basePlanKcal(dk) { const e = dk < C.dateKey() ? C.planAt(S.planHist, dk) : null; const p = e ? e.plan : S.plan; return p ? +p.kcal || 0 : 0; }
  /** Targets as computed now: today and later use the current plan; past days use the plan and
   *  training/rest settings that were in effect on that day. */
  function computeDayPlan(dk) {
    const past = dk < C.dateKey(), e = past ? C.planAt(S.planHist, dk) : null;
    const plan = e ? e.plan : S.plan; if (!plan) return null;
    const cyc = e && e.cycle ? e.cycle : cycleNow();
    return C.dayTargets(plan, { on: cyc.on, shift: cyc.shift, trainDays: Shell.trainDaysPerWeek(), kind: cyc.on ? Shell.dayKind(dk) : null });
  }
  const slimPlan = (p) => ({ kcal: p.kcal, p: p.p, c: p.c, f: p.f, fiber: p.fiber, dayKind: p.dayKind || null, dayShift: p.dayShift || 0 });
  /** Targets for a date. A finished day with food logged is frozen, so later plan, schedule or
   *  training/rest changes never rewrite it. */
  function dayPlan(dk) {
    dk = dk || C.dateKey();
    if (dk < C.dateKey() && S.dayTgt[dk]) return Object.assign({}, S.dayTgt[dk]);
    return computeDayPlan(dk);
  }
  /** Freeze every finished day that has food logged and no frozen targets yet. */
  function freezePast() {
    if (!S.plan && !S.planHist.length) return 0;
    const td = C.dateKey(); let n = 0;
    for (const dk in S.logs) {
      if (dk >= td || S.dayTgt[dk] || !(S.logs[dk] || []).length) continue;
      const p = computeDayPlan(dk); if (p) { S.dayTgt[dk] = slimPlan(p); n++; }
    }
    return n;
  }
  /** Every target change goes through here: lock the past first, then apply from today on. */
  function setPlan(plan) {
    freezePast();
    S.plan = plan;
    S.planHist = C.recordPlan(S.planHist, C.dateKey(), plan, cycleNow());
  }
  const dispL = (inch) => +inch > 0 ? r1(C.fromIn(+inch, S.settings.unit)) : '';
  const OZ_PER_ML = 1 / 29.5735;
  const waterStep = () => S.settings.waterUnit === 'ml' ? 250 * OZ_PER_ML : 8;

  const ui = {
    tab: 'log',
    date: C.dateKey(),
    pdate: C.dateKey(), // planner day
    microsOpen: false,
    wiz: null,
    modal: null,
    foodCat: '',
    foodQ: '',
    tipHidden: false,
  };

  function toast(t) {
    const d = document.createElement('div'); d.className = 'toast'; d.textContent = t;
    document.body.appendChild(d); setTimeout(() => d.remove(), 2400);
  }
  const uW = () => S.settings.unit === 'kg' ? 'kg' : 'lb';
  const uL = () => S.settings.unit === 'kg' ? 'cm' : 'in';
  const dispW = (lb) => lb == null || lb === '' ? '–' : r1(C.fromLb(lb, S.settings.unit));
  const dstr = (dk) => new Date(C.parseDateKey(dk)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const defaultMeal = () => C.defaultMealFor(meals(), new Date().getHours());
  /** Meal names to show for a day: the user's meals, plus any no-longer-listed meal that has entries */
  const dayMeals = (entries) => { const l = meals().slice(); for (const e of entries || []) if (e.meal && !l.includes(e.meal)) l.push(e.meal); return l; };
  const mealOpts = (cur) => dayMeals(cur && !meals().includes(cur) ? [{ meal: cur }] : []).map(x => `<option value="${esc(x)}" ${x === cur ? 'selected' : ''}>${esc(x)}</option>`).join('');
  const dayLabel = (dk) => {
    const td = C.dateKey();
    if (dk === td) return 'Today · ' + dstr(dk);
    if (dk === C.addDays(td, -1)) return 'Yesterday · ' + dstr(dk);
    if (dk === C.addDays(td, 1)) return 'Tomorrow · ' + dstr(dk);
    return new Date(C.parseDateKey(dk)).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  };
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

  // ---------- Online Food DBs (Open Food Facts + USDA FoodData Central) ----------
  function cacheOnlineFood(food) {
    if (!food) return null;
    const existing = S.foods.find(f => f.id === food.id || (food.barcode && C.sameBarcode(f.barcode, food.barcode)));
    if (existing) {
      if (existing.hidden) { existing.hidden = false; save(); }
      return existing;
    }
    S.foods.unshift(food);
    save(); reindex();
    return food;
  }
  const findLocalBarcode = (cands) => S.foods.find(f => f.barcode && cands.some(c => C.sameBarcode(f.barcode, c)));

  /** fetch → JSON with a timeout and errors a person can act on (Safari's raw messages are useless). */
  async function fetchJSON(url, label, ms) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const to = setTimeout(() => { if (ctl) ctl.abort(); }, ms || 15000);
    let res;
    try { res = await fetch(url, ctl ? { signal: ctl.signal, cache: 'no-store' } : { cache: 'no-store' }); }
    catch (e) {
      const why = e && e.name === 'AbortError' ? `${label} didn't respond in time`
        : navigator.onLine === false ? 'You\'re offline' : `Couldn't reach ${label}. Check your connection, or turn off any content blocker / VPN for this site`;
      throw Object.assign(new Error(why), { net: true });
    } finally { clearTimeout(to); }
    if (res.status === 429) throw Object.assign(new Error(`${label} rate limit (about 10 searches a minute). Wait a minute and retry`), { code: 429 });
    if (res.status === 401 || res.status === 403) throw Object.assign(new Error(`${label} refused the request (${res.status})`), { code: res.status });
    if (!res.ok) throw Object.assign(new Error(`${label} is overloaded right now (${res.status}). Try again shortly`), { code: res.status });
    const txt = await res.text();
    try { return JSON.parse(txt); } catch (e) { throw new Error(`${label} sent back a busy page instead of data. Try again shortly`); }
  }
  const OFF_FIELDS = 'code,product_name,product_name_en,brands,serving_size,serving_quantity,nutriments';

  // Open Food Facts needs no key. Full-text search only exists on the legacy /cgi/search.pl endpoint,
  // which is rate-limited (~10/min) and slow under load, so: one retry on a transient failure, then give up.
  async function searchOFF(query) {
    const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=24&fields=${OFF_FIELDS}`;
    let data;
    try { data = await fetchJSON(url, 'Open Food Facts', 15000); }
    catch (e) {
      if (e.code === 429 || e.code === 401 || e.code === 403) throw e;
      await new Promise(r => setTimeout(r, 1200));
      data = await fetchJSON(url + '&_r=1', 'Open Food Facts', 20000);
    }
    return (data.products || []).map(C.parseOFFProduct).filter(Boolean);
  }

  async function lookupBarcodeOFF(code) {
    const data = await fetchJSON(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF_FIELDS}`, 'Open Food Facts', 12000)
      .catch(e => { if (e.net || e.code === 429 || e.code >= 500) throw e; return null; }); // 404 = not in the database
    if (!data || data.status !== 1 || !data.product) return null;
    return C.parseOFFProduct(data.product);
  }

  async function lookupBarcodeAny(code) {
    // Normalize: UPC-A (12), EAN-13, GTIN-14 and UPC-E all match the same cached product
    const cands = C.barcodeCandidates(code);
    const local = findLocalBarcode(cands);
    if (local) { if (local.hidden) { local.hidden = false; save(); } return { food: local, from: 'Local' }; }
    let netErr = null;
    for (const c of cands.slice(0, 2)) {
      try {
        const off = await lookupBarcodeOFF(c);
        if (off) { if (!off.barcode) off.barcode = c; return { food: cacheOnlineFood(off), from: 'Open Food Facts' }; }
      } catch (e) { netErr = e; break; } // network failure — don't retry other forms
    }
    return netErr ? { err: netErr.message } : null;
  }

  // ---------- Camera Barcode / QR Scanner (Native BarcodeDetector + iOS Fallback) ----------
  let scanStream = null, scanTimer = null, html5Scanner = null, scanBusy = false;
  // Every stop bumps the session; an async start that resumes under a stale session tears itself down
  let scanSession = 0;

  function stopScanner() {
    scanSession++;
    scanBusy = false;
    if (scanTimer) { clearInterval(scanTimer); scanTimer = null; }
    if (scanStream) { try { scanStream.getTracks().forEach(t => t.stop()); } catch (e) { } scanStream = null; }
    if (html5Scanner) {
      const inst = html5Scanner; html5Scanner = null;
      try { inst.stop().then(() => inst.clear()).catch(() => { }); } catch (e) { }
    }
  }

  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      if (window.Html5Qrcode) { resolve(); return; }
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) { existing.addEventListener('load', resolve); existing.addEventListener('error', reject); return; }
      const s = document.createElement('script'); s.src = src; s.async = true;
      s.onload = () => resolve(); s.onerror = () => reject(new Error('Could not load scanner library (offline?)'));
      document.head.appendChild(s);
    });
  }

  /** Turn getUserMedia / html5-qrcode failures into something a person can fix. */
  function camErr(e) {
    const n = (e && e.name) || '', msg = String((e && e.message) || e || '');
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (n === 'NotAllowedError' || n === 'PermissionDeniedError' || /permission|denied|not allowed/i.test(msg))
      return ios ? 'Camera access is blocked. On iPhone: Settings → Apps → Safari → Camera → Ask/Allow, then close and reopen the app. Or use Photo below.' : 'Camera access is blocked for this site. Allow it in the browser\'s site settings, or use Photo below.';
    if (n === 'NotFoundError' || /no camera|not found/i.test(msg)) return 'No camera found. Use Photo or type the barcode below.';
    if (n === 'NotReadableError' || /in use|could not start/i.test(msg)) return 'The camera is busy in another app. Close it and try again, or use Photo below.';
    if (/secure|https/i.test(msg)) return 'The live camera needs the app served over HTTPS. Use Photo or type the barcode below.';
    return 'Live camera couldn\'t start (' + (msg || n || 'unknown') + '). Use Photo or type the barcode below.';
  }

  /** Decode a barcode/QR from a still photo: works everywhere, including when the live camera won't start. */
  async function decodePhoto(file) {
    if ('BarcodeDetector' in window) {
      try {
        const bmp = await createImageBitmap(file);
        const codes = await new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'qr_code'] }).detect(bmp);
        if (codes && codes.length && codes[0].rawValue) return codes[0].rawValue;
      } catch (e) { }
    }
    await loadScriptOnce('vendor/html5-qrcode.min.js');
    const inst = new window.Html5Qrcode('scan_file_tmp', { verbose: false });
    try { const r = await inst.scanFileV2(file, false); return r && r.decodedText; }
    finally { try { inst.clear(); } catch (e) { } }
  }

  async function startScanner() {
    stopScanner();
    const my = scanSession;
    const alive = () => my === scanSession && ui.modal && ui.modal.type === 'scan';
    const setSt = (msg) => { if (alive() && $('#scan_status')) $('#scan_status').textContent = msg; };

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setSt(window.isSecureContext === false ? 'The live camera needs HTTPS. Use Photo or type the barcode below.' : 'Live camera isn\'t available in this browser. Use Photo or type the barcode below.');
      return;
    }

    // Path 1: Native BarcodeDetector (Chrome / Android / Edge)
    if ('BarcodeDetector' in window) {
      try {
        const detector = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'qr_code'] });
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        if (!alive()) { stream.getTracks().forEach(t => t.stop()); return; } // sheet closed during permission prompt
        scanStream = stream;
        const vid = $('#scan_vid');
        if (!vid) { stopScanner(); return; }
        vid.srcObject = scanStream;
        await vid.play();
        if (!alive()) return;
        setSt('Point camera at a food barcode or QR code');
        scanTimer = setInterval(async () => {
          if (scanBusy || !vid || vid.readyState < 2) return;
          try {
            const codes = await detector.detect(vid);
            if (codes && codes.length && codes[0].rawValue) {
              scanBusy = true;
              M.handleScan(codes[0].rawValue);
            }
          } catch (e) { }
        }, 220);
        return;
      } catch (e) {
        if (!alive()) return;
        stopScanner();
        if (e && (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError')) { if ($('#scan_status')) $('#scan_status').textContent = camErr(e); return; }
        return startScannerFallback(scanSession); // continue under the new session
      }
    }
    return startScannerFallback(my);
  }

  // Path 2: iOS Safari / Firefox — bundled html5-qrcode (vendor/, precached by the service worker, works offline)
  async function startScannerFallback(my) {
    const alive = () => my === scanSession && ui.modal && ui.modal.type === 'scan';
    const setSt = (msg) => { if (alive() && $('#scan_status')) $('#scan_status').textContent = msg; };
    setSt('Starting camera…');
    let inst = null;
    try {
      await loadScriptOnce('vendor/html5-qrcode.min.js');
      if (!alive()) return;
      const box = $('#scan_fallback');
      if (!box || !window.Html5Qrcode) return;
      if ($('#scan_vid')) $('#scan_vid').style.display = 'none';
      const F = window.Html5QrcodeSupportedFormats;
      const cfg = { verbose: false, experimentalFeatures: { useBarCodeDetectorIfSupported: true } };
      if (F) cfg.formatsToSupport = [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.QR_CODE];
      inst = new window.Html5Qrcode('scan_fallback', cfg);
      html5Scanner = inst;
      const onCode = (decoded) => {
        if (scanBusy || !decoded || !alive()) return;
        scanBusy = true;
        M.handleScan(decoded);
      };
      const qcfg = { fps: 12, qrbox: (w, h) => ({ width: Math.max(60, Math.round(w * 0.78)), height: Math.max(60, Math.round(Math.min(h * 0.5, w * 0.45))) }) };
      try { await inst.start({ facingMode: 'environment' }, qcfg, onCode, () => { }); }
      catch (e1) {
        if (!alive() || /permission|denied|NotAllowed/i.test(String(e1 && (e1.name || '') + (e1.message || e1)))) throw e1;
        // some devices refuse the facingMode constraint: pick the back camera by id instead
        const cams = await window.Html5Qrcode.getCameras();
        if (!cams || !cams.length) throw e1;
        const back = cams.find(c => /back|rear|environment/i.test(c.label)) || cams[cams.length - 1];
        await inst.start(back.id, qcfg, onCode, () => { });
      }
      if (!alive()) { inst.stop().then(() => inst.clear()).catch(() => { }); return; } // closed while starting
      const wrap = document.querySelector('.scan-wrap'); if (wrap) wrap.classList.add('h5'); // html5-qrcode draws its own frame
      setSt('Point camera at a food barcode or QR code');
    } catch (e) {
      if (!alive()) { if (inst) inst.stop().catch(() => { }); return; }
      stopScanner();
      if ($('#scan_status')) $('#scan_status').textContent = camErr(e);
    }
  }

  // ---------- charts ----------
  let chartSeq = 0;
  function lineChart(series, o) {
    o = o || {}; const W = 340, H = 186, L = 40, R = 16, T = 10, B = 24;
    const pts = series.flatMap(s => s.pts);
    if (!pts.length) return '<div class="mut sm" style="padding:24px 0;text-align:center">Log entries to see trend</div>';
    let x0 = Math.min(...pts.map(p => p.x)), x1 = Math.max(...pts.map(p => p.x)), y0 = Math.min(...pts.map(p => p.y)), y1 = Math.max(...pts.map(p => p.y));
    if (x1 === x0) { x0 -= 0.5; x1 += 0.5; }
    const pad = Math.max((y1 - y0) * 0.16, y1 * 0.008 || 1); y0 -= pad; y1 += pad;
    const X = (x) => L + (x - x0) / (x1 - x0) * (W - L - R), Y = (y) => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
    const gid = 'om_g_' + (++chartSeq);
    let defs = '', g = '';
    for (let i = 0; i <= 4; i++) {
      const v = y0 + (y1 - y0) * i / 4, y = Y(v);
      g += `<line x1="${L}" x2="${W - R}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" style="stroke:var(--line)" stroke-width="1" ${i ? 'stroke-dasharray="3 3"' : ''}/><text x="${L - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end">${(o.yFmt || (v => r1(v)))(v)}</text>`;
    }
    const xs = [...new Set(pts.map(p => p.x))].sort((a, b) => a - b); const step = Math.max(1, Math.ceil(xs.length / 5));
    xs.forEach((x, i) => { if (i % step === 0 || i === xs.length - 1) { const anc = i === xs.length - 1 ? 'end' : (i === 0 ? 'start' : 'middle'); g += `<text x="${X(x).toFixed(1)}" y="${H - 6}" text-anchor="${anc}">${o.xLab ? o.xLab(x) : x}</text>`; } });
    series.forEach(s => {
      if (!s.pts.length) return;
      const d = s.pts.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join(' ');
      if (s.area && s.pts.length > 1) {
        defs = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${s.color}" stop-opacity=".26"/><stop offset="100%" stop-color="${s.color}" stop-opacity="0"/></linearGradient></defs>`;
        const first = s.pts[0], last = s.pts[s.pts.length - 1], baseY = (H - B).toFixed(1);
        g += `<path d="${d} L${X(last.x).toFixed(1)} ${baseY} L${X(first.x).toFixed(1)} ${baseY} Z" fill="url(#${gid})"/>`;
      }
      g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2.2}" ${s.dash ? 'stroke-dasharray="4 3"' : ''} stroke-linecap="round" stroke-linejoin="round" opacity="${s.opacity || 1}"/>`;
      if (s.dots !== false) {
        g += s.pts.map(p => `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${s.dotR || 2.8}" fill="${s.color}" style="stroke:var(--card)" stroke-width="1.3"/>`).join('');
      }
    });
    const leg = series.length > 1 ? `<div class="chips" style="margin-top:8px">${series.map(s => `<span class="chip"><i style="display:inline-block;width:7px;height:7px;border-radius:99px;background:${s.color};margin-right:5px"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img">${defs}${g}</svg>${leg}`;
  }

  function barChart(items, target) {
    if (!items.length) return '<div class="mut sm" style="padding:20px 0;text-align:center">No intake logged yet</div>';
    const W = 340, H = 156, L = 38, R = 8, T = 10, B = 24;
    const maxV = Math.max(target || 0, ...items.map(i => i.val), 500) * 1.12;
    const Y = (v) => T + (1 - v / maxV) * (H - T - B);
    const bw = Math.max(8, Math.min(20, (W - L - R) / items.length - 4));
    const step = (W - L - R) / items.length;
    let g = '';
    for (let i = 0; i <= 3; i++) {
      const v = maxV * i / 3, y = Y(v);
      g += `<line x1="${L}" x2="${W - R}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" style="stroke:var(--line)" stroke-width="1" ${i ? 'stroke-dasharray="3 3"' : ''}/><text x="${L - 5}" y="${(y + 3).toFixed(1)}" text-anchor="end">${r0(v)}</text>`;
    }
    items.forEach((it, i) => {
      const x = L + i * step + (step - bw) / 2, y = Y(it.val), h = Math.max(0, (H - B) - y);
      const tg = it.tgt || target; // each day is judged against its own (locked) target
      const col = tg && Math.abs(it.val - tg) <= tg * 0.08 ? '#6bbf9b' : (tg && it.val > tg * 1.12 ? '#d9b464' : '#8b74bd');
      g += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${col}" opacity="${it.val > 0 ? '.9' : '.2'}"/>`;
      if (i % Math.max(1, Math.ceil(items.length / 5)) === 0 || i === items.length - 1) {
        g += `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${esc(it.label)}</text>`;
      }
    });
    if (target > 0) {
      const ty = Y(target).toFixed(1);
      g += `<line x1="${L}" x2="${W - R}" y1="${ty}" y2="${ty}" stroke="#b7a5e0" stroke-width="1.4" stroke-dasharray="4 3"/>`;
    }
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img">${g}</svg>`;
  }

  // ---------- views ----------
  function viewLog() {
    const dk = ui.date;
    const entries = S.logs[dk] || [];
    const tot = C.dayTotals(entries, FOOD);
    const plan = dayPlan(dk);
    const remMode = S.settings.showRemaining && !!plan;
    const checkDue = checkInDue();

    let h = brandBar(`<button class="sm" onclick="M.openScan(${js(defaultMeal())})" title="Scan barcode or QR">${ICONS.scan} Scan</button>` + (plan ? `<button class="sm ghost" onclick="M.toggleRem()">${remMode ? 'Remaining' : 'Consumed'}</button>` : ''));
    h += `<div class="row" style="margin-bottom:12px"><button class="ico" onclick="M.shiftDay(-1)">‹</button><div class="sp" style="text-align:center"><b style="font-size:16px">${esc(dayLabel(dk))}</b></div><button class="ico" onclick="M.shiftDay(1)">›</button></div>`;

    if (checkDue) {
      h += `<div class="card notice row"><div class="sp"><b class="sm">Weekly check-in ready</b><div class="xs mut">Review adaptive expenditure &amp; update targets</div></div><button class="pri sm" onclick="M.openCheckIn()">Check in</button></div>`;
    }

    if (plan) {
      const kcalDisp = remMode ? r0(plan.kcal - tot.kcal) : r0(tot.kcal);
      const kcalPct = C.clamp((tot.kcal / Math.max(1, plan.kcal)) * 100, 0, 100);
      const over = tot.kcal > plan.kcal * 1.04;
      h += `<div class="card hero">
        <div class="row" style="align-items:flex-end">
          <div class="sp">
            <div class="xs mut" style="text-transform:uppercase;letter-spacing:.08em">${remMode ? 'Calories remaining' : 'Calories consumed'}${plan.dayKind ? ` · ${plan.dayKind === 'train' ? 'Training' : 'Rest'} day` : ''}</div>
            <div class="num" style="font-size:32px;font-weight:700;line-height:1.1;margin-top:3px;color:${over ? 'var(--warn)' : 'var(--tx)'}">${kcalDisp} <span class="sm mut" style="font-weight:500">/ ${plan.kcal} kcal</span></div>
          </div>
          <span class="chip sel num">${r0(tot.kcal)} in</span>
        </div>
        <div class="prog" style="margin:12px 0 14px"><i style="width:${kcalPct}%;${over ? 'background:var(--warn)' : ''}"></i></div>
        <div class="g3">
          ${macroBox('Protein', tot.p, plan.p, 'var(--p-col)', remMode)}
          ${macroBox('Carbs', tot.c, plan.c, 'var(--c-col)', remMode)}
          ${macroBox('Fat', tot.f, plan.f, 'var(--f-col)', remMode)}
        </div>
        ${plan.dayKind ? dayKindSwitch(dk) : ''}
      </div>`;
    } else {
      h += `<div class="card hero"><div class="row"><div class="sp"><b style="font-size:17px">Set your nutrition goal</b><div class="sm mut" style="margin-top:3px">Get an adaptive calorie &amp; macro plan based on your body stats, goal, and timeline.</div></div><button class="pri sm" onclick="M.startWiz()">Set goal</button></div>
        <div class="g4" style="margin-top:12px">
          <div class="kpi"><div class="k-lbl">Kcal</div><div class="k-val">${r0(tot.kcal)}</div></div>
          <div class="kpi"><div class="k-lbl">Prot</div><div class="k-val">${r0(tot.p)}g</div></div>
          <div class="kpi"><div class="k-lbl">Carb</div><div class="k-val">${r0(tot.c)}g</div></div>
          <div class="kpi"><div class="k-lbl">Fat</div><div class="k-val">${r0(tot.f)}g</div></div>
        </div></div>`;
    }

    const wOz = S.water[dk] || 0;
    const isMl = S.settings.waterUnit === 'ml';
    const wDisp = isMl ? Math.round(wOz * 29.5735) : r0(wOz);
    const wGoal = isMl ? Math.round(S.settings.waterGoalOz * 29.5735) : S.settings.waterGoalOz;
    const MT = C.microTargets(S.profile.sex);
    const fibTarget = (plan && plan.fiber) || MT.fiber.target;
    h += `<div class="card" style="padding:12px 15px">
      <div class="row" style="cursor:pointer" onclick="mui_toggleMicros()">
        <div class="sp"><b class="sm">Micronutrients &amp; Water</b><div class="xs mut num" style="margin-top:2px">Fiber ${r0(tot.fiber)}/${fibTarget}g · Water ${wDisp}/${wGoal} ${S.settings.waterUnit}</div></div>
        <button class="sm" onclick="event.stopPropagation();M.addWater(1)">+${isMl ? '250ml' : '8oz'}</button>
        <span class="chev">${ui.microsOpen ? '▾' : '▸'}</span>
      </div>`;
    if (ui.microsOpen) {
      h += `<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--line)">`;
      Object.entries(MT).forEach(([k, meta]) => {
        const tgt = k === 'fiber' ? fibTarget : meta.target;
        const val = tot[k] || 0;
        const pct = C.clamp((val / tgt) * 100, 0, 100);
        const col = meta.cap ? (val > tgt ? 'var(--warn)' : 'var(--acc)') : (val >= tgt ? 'var(--ok)' : 'var(--acc)');
        h += `<div class="row" style="padding:5px 0"><span class="xs" style="width:76px;color:var(--tx2)">${meta.label}</span><div class="bar sp"><i style="width:${pct}%;background:${col}"></i></div><span class="xs num mut" style="width:94px;text-align:right">${k === 'fe' || k === 'vitd' ? r1(val) : r0(val)} / ${tgt}${meta.unit}</span></div>`;
      });
      h += `<div class="row" style="margin-top:8px"><button class="sm ghost" onclick="M.addWater(-1)">−${isMl ? '250ml' : '8oz'} water</button></div></div>`;
    }
    h += '</div>';

    dayMeals(entries).forEach(meal => {
      const mItems = entries.filter(e => e.meal === meal);
      if (!mItems.length && !meals().includes(meal)) return;
      const mt = C.dayTotals(mItems, FOOD);
      // complete / reopen lives here: the planner re-splits the rest of the day around completed meals
      const done = isMealDone(dk, meal), canDone = meals().includes(meal) && !!plan;
      const doneBtn = !canDone ? '' : done
        ? `<button class="chip ok-chip" style="padding:1px 8px;margin-left:6px;min-height:24px" title="Tap to reopen this meal" onclick="M.pDone(${js(meal)},false,${js(dk)})">✓ Completed</button>`
        : `<button class="chip" style="padding:1px 8px;margin-left:6px;min-height:24px" title="Mark this meal eaten; the planner re-splits the rest of the day" onclick="M.pDone(${js(meal)},true,${js(dk)})">✓ Complete</button>`;
      h += `<div class="card">
        <div class="row" style="margin-bottom:${mItems.length ? '8px' : '0'}">
          <div class="sp"><b style="font-size:15px">${esc(meal)}</b>${doneBtn}${mItems.length ? `<div class="xs mut num" style="margin-top:2px">${r0(mt.kcal)} kcal · P ${r0(mt.p)} · C ${r0(mt.c)} · F ${r0(mt.f)}</div>` : ''}</div>
          <button class="ico ghost" aria-label="${esc(meal)} options" onclick="M.mealMenu(${js(meal)})">${ICONS.dots}</button><button class="sm" onclick="M.openAdd(${js(meal)})">+ Add</button>
        </div>`;
      mItems.forEach(e => {
        const n = C.entryNutrients(e, FOOD);
        const title = C.entryName(e, FOOD);
        const sub = e.quick ? 'Quick entry' : `${r0(e.grams)}g · P ${r0(n.p)} · C ${r0(n.c)} · F ${r0(n.f)}`;
        h += `<div class="li" onclick="M.editEntry('${e.id}')"><div class="sp"><div class="sm" style="color:var(--tx)">${esc(title)}</div><div class="xs mut num">${esc(sub)}</div></div><b class="sm num">${r0(n.kcal)}</b></div>`;
      });
      h += '</div>';
    });

    h += coachDayCard(dk, tot.kcal, entries.length);

    const yEntries = S.logs[C.addDays(dk, -1)] || [];
    if (!entries.length && yEntries.length) h += `<button style="width:100%;margin-bottom:8px" onclick="M.copyYesterday()">Copy yesterday's meals (${yEntries.length} item${yEntries.length === 1 ? '' : 's'})</button>`;
    if (copySources(dk).length) h += `<button class="ghost" style="width:100%" onclick="M.openCopy()">Copy meals from another day…</button>`;
    return h;
  }

  // Whether this day feeds the adaptive expenditure model, with a manual override
  function coachDayCard(dk, kcal, n) {
    const meta = S.dayMeta[dk];
    if (!n && !meta) return '';
    const st = C.coachDayStatus(dk, kcal, coachOpts());
    const minK = r0(Math.max(400, basePlanKcal(dk) * 0.5));
    const txt = {
      open: meta === 'done' ? 'Marked complete — counts once the day ends' : meta === 'skip' ? 'Excluded from coaching' : 'Day in progress — not used until it ends',
      auto: 'Counts toward adaptive expenditure',
      partial: `Looks partial (under ${minK} kcal) — excluded. Mark complete if this was a full day.`,
      done: 'Marked complete — counts toward coaching',
      skip: 'Excluded from coaching',
      empty: 'Nothing logged — not used',
    }[st];
    const chip = { auto: 'ok-chip', done: 'ok-chip', partial: 'warn-chip', skip: 'warn-chip' }[st] || '';
    const btns = [
      meta !== 'done' ? `<button class="sm" onclick="M.dayMeta('done')">Mark complete</button>` : '',
      meta !== 'skip' ? `<button class="sm ghost" onclick="M.dayMeta('skip')">Exclude</button>` : '',
      meta ? `<button class="sm ghost" onclick="M.dayMeta('')">Auto</button>` : '',
    ].join('');
    return `<div class="card" style="padding:11px 14px"><div class="row" style="flex-wrap:wrap;gap:8px"><div class="sp" style="min-width:160px"><div class="row" style="gap:6px"><b class="sm">Coaching data</b><span class="chip ${chip}">${{ open: 'Open', auto: 'Counted', partial: 'Partial', done: 'Complete', skip: 'Excluded', empty: 'Empty' }[st]}</span></div><div class="xs mut" style="margin-top:3px">${txt}</div></div><div class="row" style="gap:4px">${btns}</div></div></div>`;
  }

  function macroBox(label, val, target, color, remMode) {
    const shown = remMode ? r0(target - val) : r0(val);
    const pct = C.clamp((val / Math.max(1, target)) * 100, 0, 100);
    return `<div class="macro-box"><div class="m-head"><span class="mut">${label}</span><span class="dim num">${target}g</span></div><div class="m-val" style="color:${shown < 0 ? 'var(--warn)' : 'var(--tx)'}">${shown}g</div><div class="bar" style="margin-top:6px"><i style="width:${pct}%;background:${color}"></i></div></div>`;
  }

  /** Training / rest toggle for a date. Tapping the active side clears the manual mark (back to auto). */
  function dayKindSwitch(dk) {
    const k = (dayPlan(dk) || {}).dayKind || Shell.dayKind(dk), mark = S.dayType[dk];
    const auto = !mark ? '<span class="xs dim">auto</span>' : `<button class="sm ghost" style="min-height:32px;padding:4px 8px" onclick="M.setDayType('${dk}','')">Reset</button>`;
    return `<div class="row" style="margin-top:12px;gap:6px"><div class="seg sp" style="margin:0"><button class="${k === 'train' ? 'on' : ''}" onclick="M.setDayType('${dk}','T')">Training day</button><button class="${k === 'rest' ? 'on' : ''}" onclick="M.setDayType('${dk}','R')">Rest day</button></div>${auto}</div>`;
  }
  function cycleCardHTML() {
    const p = S.plan; if (!p) return '';
    const on = !!S.settings.cycle, n = Shell.trainDaysPerWeek(), info = window.GAINS.dayInfo();
    let h = `<h2>Training &amp; rest days</h2><div class="card"><div class="row"><div class="sp"><b class="sm">Separate training / rest-day targets</b><div class="xs mut" style="margin-top:2px">More carbs on training days, fewer on rest days. Weekly average stays at ${p.kcal} kcal.</div></div><input type="checkbox" ${on ? 'checked' : ''} onchange="M.cycleSet('on',this.checked)"></div>`;
    if (on) {
      const T = C.dayTargets(p, { on: true, shift: S.settings.cycleShift, trainDays: n, kind: 'train' }), R = C.dayTargets(p, { on: true, shift: S.settings.cycleShift, trainDays: n, kind: 'rest' });
      h += `<label class="xs mut" style="display:block;margin-top:12px">Extra kcal on training days<input type="number" inputmode="numeric" step="25" value="${S.settings.cycleShift}" onchange="M.cycleSet('shift',this.value)"></label>
        <div class="g2" style="margin-top:10px">
          <div class="macro-box"><div class="xs mut">Training day</div><b class="num">${T.kcal} kcal</b><div class="xs mut num">P ${T.p} · C ${T.c} · F ${T.f}</div></div>
          <div class="macro-box"><div class="xs mut">Rest day</div><b class="num">${R.kcal} kcal</b><div class="xs mut num">P ${R.p} · C ${R.c} · F ${R.f}</div></div>
        </div>
        <div class="xs mut" style="margin-top:8px">${!info.hasMeso ? `No active training block: assuming ${n} training days a week. Mark each day on Today.` : info.fixed ? `Following your fixed schedule (${n} training days/week). Override any day on Today or the Log.` : `Asynchronous block (${n} sessions/week): mark each day as training or rest on Today. Logging a workout marks the day automatically.`}</div>`;
    }
    return h + '</div>';
  }

  // ---------- Plan & Coaching Tab ----------
  function viewPlan() {
    if (ui.wiz) return viewWiz();
    const g = S.goal, p = S.plan;
    const exp = C.estimateExpenditure(S.profile, S.weights, S.logs, FOOD, coachOpts());
    let h = brandBar() + '<h1>Plan &amp; Coach</h1>';

    if (!g || !p) {
      h += `<div class="card hero"><b style="font-size:17px">No active nutrition plan</b><p class="sm" style="margin-top:6px">Configure your body metrics, goal (cut, maintain, or lean bulk), target timeline, and macro preference. openCOACH will adapt your calories as your weigh-ins and food logs come in.</p><button class="pri" style="width:100%" onclick="M.startWiz()">Create nutrition plan</button><button class="ghost sm" style="width:100%;margin-top:8px" onclick="M.startManual()">I already have targets: enter them manually</button></div>`;
    } else {
      const modeName = { lose: 'Fat Loss (Cut)', maintain: 'Dynamic Maintenance', gain: 'Muscle Gain (Bulk)', manual: 'Manual targets' }[g.mode] || g.mode;
      const confPct = Math.round(exp.confidence * 100);
      if (g.mode === 'manual') h += `<div class="card hero">
        <div class="row"><div class="sp"><div class="xs mut" style="text-transform:uppercase;letter-spacing:.08em">Active targets</div><b style="font-size:17px">${modeName}</b></div><span class="chip sel num">${p.kcal} kcal</span></div>
        <div class="g4" style="margin:12px 0">
          <div class="kpi"><div class="k-lbl">Protein</div><div class="k-val" style="color:var(--p-col)">${p.p}g</div></div>
          <div class="kpi"><div class="k-lbl">Carbs</div><div class="k-val" style="color:var(--c-col)">${p.c}g</div></div>
          <div class="kpi"><div class="k-lbl">Fat</div><div class="k-val" style="color:var(--f-col)">${p.f}g</div></div>
          <div class="kpi"><div class="k-lbl">Fiber</div><div class="k-val">${p.fiber}g</div></div>
        </div>
        <div class="row xs mut num" style="margin-bottom:12px"><span class="sp">Estimated expenditure: <b style="color:var(--tx)">${exp.tdee} kcal/d</b></span><span>Adaptive ${confPct}%</span></div>
        <div class="xs mut" style="margin:-4px 0 12px">You set these. Weekly check-ins are off; switch to a goal any time to get adaptive updates.</div>
        <div class="g2"><button class="pri" onclick="M.startManual()">Edit targets</button><button onclick="M.startWiz(true)">Switch to a goal</button></div>
      </div>`;
      else h += `<div class="card hero">
        <div class="row"><div class="sp"><div class="xs mut" style="text-transform:uppercase;letter-spacing:.08em">Active goal</div><b style="font-size:17px">${modeName}</b></div><span class="chip sel num">${p.kcal} kcal</span></div>
        <div class="g3" style="margin:12px 0">
          <div class="kpi"><div class="k-lbl">Protein</div><div class="k-val" style="color:var(--p-col)">${p.p}g</div></div>
          <div class="kpi"><div class="k-lbl">Carbs</div><div class="k-val" style="color:var(--c-col)">${p.c}g</div></div>
          <div class="kpi"><div class="k-lbl">Fat</div><div class="k-val" style="color:var(--f-col)">${p.f}g</div></div>
        </div>
        <div class="row xs mut num" style="margin-bottom:4px"><span class="sp">Estimated expenditure: <b style="color:var(--tx)">${exp.tdee} kcal/d</b></span><span>Adaptive ${confPct}%</span></div>
        <div class="row xs mut num" style="margin-bottom:12px"><span class="sp">Target: ${g.targetWeightLb ? dispW(g.targetWeightLb) + ' ' + uW() : 'Hold current'} (${p.rateLbWk >= 0 ? '+' : ''}${dispW(p.rateLbWk)} ${uW()}/wk)</span><span>${p.etaDate ? 'ETA ' + dstr(p.etaDate) : (g.targetDate ? 'By ' + dstr(g.targetDate) : 'Ongoing')}</span></div>
        <div class="g2"><button class="pri" onclick="M.openCheckIn()">Weekly check-in</button><button onclick="M.startWiz(true)">Edit goal</button></div>
        <button class="ghost sm" style="width:100%;margin-top:8px" onclick="M.startManual()">Enter targets manually</button>
      </div>`;
    }

    h += cycleCardHTML();
    h += `<h2>Saved Meals &amp; Recipes</h2><div class="card">`;
    if (!S.recipes.length) {
      h += `<div class="mut sm" style="margin-bottom:10px">Save frequently eaten meals or recipes to log multi-ingredient dishes in one tap.</div>`;
    } else {
      S.recipes.forEach(rc => {
        const t = C.recipeTotals(rc, FOOD).perServing;
        h += `<div class="li" onclick="M.openRecipe('${rc.id}')"><div class="sp"><b class="sm">${esc(rc.name)}</b><div class="xs mut num">${rc.items.length} items · ${rc.servings} srv · ${r0(t.kcal)} kcal/srv (P ${r0(t.p)} · C ${r0(t.c)} · F ${r0(t.f)})</div></div><button class="sm" onclick="event.stopPropagation();M.quickLogRecipe('${rc.id}')">+ Log</button></div>`;
      });
    }
    h += `<button class="sm" style="margin-top:${S.recipes.length ? '10px' : '0'}" onclick="M.openRecipe(null)">+ New meal / recipe</button></div>`;
    return h;
  }

  // ---------- Meal planner ----------
  /** A meal's planned foods with grams solved for its target (locked amounts kept). */
  function plannerMeal(meal, tgt) {
    const all = S.mealPlan[meal] || [], items = all.filter(it => it && FOOD[it.foodId]);
    if (items.length !== all.length) S.mealPlan[meal] = items;
    const foods = items.map(it => FOOD[it.foodId]);
    const sol = items.length ? C.solveGrams(foods, tgt, { fixed: items.map(it => it.lock ? +it.grams || 0 : null) }) : { grams: [], tot: { kcal: 0, p: 0, c: 0, f: 0 } };
    return { items, foods, grams: sol.grams, tot: sol.tot };
  }
  const offBy = (got, want) => { const d = r0(got - want); return Math.abs(d) <= Math.max(3, want * 0.06) ? '' : ` <span style="color:var(--warn)">(${d > 0 ? '+' : ''}${d})</span>`; };
  /** Per-meal targets under the current split. split.mode: 'even' | 'custom' (by calories, pct per meal)
   *  | 'macro' (mp: {meal: {p, c, f}} %) | 'grams' (mg: {meal: {p, c, f}} grams). Grams are weights like
   *  the percentages: each column is scaled to the day's target, so a training/rest-day or check-in
   *  change keeps the shape you set. */
  function mealTgts(plan, ml) {
    const sp = S.settings.split, byM = sp.mode === 'macro' || sp.mode === 'grams';
    return C.mealTargets(plan, ml, sp.mode === 'custom' ? sp.pct : {}, byM ? { mode: 'macro', mp: sp.mode === 'grams' ? sp.mg : sp.mp } : null);
  }
  const pc1 = (x) => Math.round(x * 10) / 10;
  /** logged totals for one meal on one day */
  const mealLogged = (dk, meal) => C.dayTotals((S.logs[dk] || []).filter(e => e.meal === meal), FOOD);
  const isMealDone = (dk, meal) => !!(S.mealDone[dk] && S.mealDone[dk][meal]);
  /** Planner targets for a day: completed meals carry what was logged, open meals split the rest. */
  function plannerTgts(dk, plan, ml) {
    return C.openMealTargets(mealTgts(plan, ml), ml.map(meal => isMealDone(dk, meal) ? mealLogged(dk, meal) : null), plan);
  }
  /** The split matrix: meals × kcal / P / C / F. By calories: one % per meal, macros follow. By macro: a % per
   *  macro per meal, calories follow. By grams: grams per macro per meal, calories follow (columns are scaled to
   *  the day target). at = plannerTgts(): completed meals show what was eaten and lock; open meals show what
   *  they get now that the rest of the day is re-split by the shares you set. */
  function splitMatrixHTML(plan, ml, mt, at) {
    const sp = S.settings.split, mode = sp.mode === 'grams' ? 'grams' : sp.mode === 'macro' ? 'macro' : 'cal', byM = mode !== 'cal';
    const src = mode === 'grams' ? sp.mg : sp.mp;
    const inp = (v, act, max) => `<input type="number" inputmode="decimal" step="any" min="0" max="${max}" value="${v}" onfocus="Shell.fzIn(this)" onblur="Shell.fzOut(this)" onchange="${act}">`;
    const tot = (k) => byM ? ml.reduce((a, x) => a + (+((src[x] || {})[k]) || 0), 0) : sp.mode === 'custom' ? ml.reduce((a, x) => a + (+sp.pct[x] || 0), 0) : 100;
    const gOff = (k) => Math.abs(tot(k) - (+plan[k] || 0)) > Math.max(2, (+plan[k] || 0) * 0.02);
    const totCell = (v, sub) => `<td class="num"><b class="${Math.abs(v - 100) < 0.6 ? '' : 'warn-tx'}">${pc1(v)}%</b><div class="mx-sub">${sub}</div></td>`;
    const gTotCell = (k) => `<td class="num"><b class="${gOff(k) ? 'warn-tx' : ''}">${r0(tot(k))}g</b><div class="mx-sub">of ${plan[k]}g</div></td>`;
    const nDone = at.filter(t => t.done).length;
    let h = `<div class="seg" style="margin-bottom:10px"><button class="${mode === 'cal' ? 'on' : ''}" onclick="M.pSplit('cal')">By calories</button><button class="${mode === 'macro' ? 'on' : ''}" onclick="M.pSplit('macro')">By macro %</button><button class="${mode === 'grams' ? 'on' : ''}" onclick="M.pSplit('grams')">By grams</button></div>
      <div class="mx-wrap"><table class="mx"><tr><th>Meal</th><th>Kcal</th><th>Protein</th><th>Carbs</th><th>Fat</th></tr>`;
    ml.forEach((x, i) => {
      const t = at[i] || mt[i];
      if (t.done) { // eaten: what was logged, nothing to edit
        h += `<tr class="mx-done"><td class="mx-meal">✓ ${esc(x)}</td><td class="num"><b>${t.kcal}</b><div class="mx-sub">eaten</div></td>`
          + ['p', 'c', 'f'].map(k => `<td class="num"><b>${t[k]}g</b><div class="mx-sub">eaten</div></td>`).join('') + '</tr>';
        return;
      }
      const g = (k, v) => `<div class="mx-sub">${mode === 'grams' && !nDone && r0(t[k]) === r0(v) ? '&nbsp;' : t[k] + 'g'}</div>`;
      if (byM) {
        const v = (k) => { const c = (src[x] || {})[k]; return c == null ? 0 : c; };
        h += `<tr><td class="mx-meal">${esc(x)}</td><td class="num"><b>${t.kcal}</b><div class="mx-sub">${pc1(t.share * 100)}%</div></td>`
          + ['p', 'c', 'f'].map(k => `<td>${inp(v(k), mode === 'grams' ? `M.pMg(${js(x)},'${k}',this.value)` : `M.pMp(${js(x)},'${k}',this.value)`, mode === 'grams' ? 1000 : 100)}${g(k, v(k))}</td>`).join('') + '</tr>';
      } else {
        const v = sp.mode === 'custom' ? (+sp.pct[x] || 0) : pc1(mt[i].share * 100);
        h += `<tr><td class="mx-meal">${esc(x)}</td><td>${inp(v, `M.pPct(${js(x)},this.value)`, 100)}<div class="mx-sub">${t.kcal}</div></td><td class="num mut">${t.p}g</td><td class="num mut">${t.c}g</td><td class="num mut">${t.f}g</td></tr>`;
      }
    });
    if (mode === 'grams') h += `<tr class="mx-tot"><td class="mx-meal">Total</td><td class="num"><b>${plan.kcal}</b><div class="mx-sub">kcal</div></td>${gTotCell('p')}${gTotCell('c')}${gTotCell('f')}</tr>`;
    else h += byM ? `<tr class="mx-tot"><td class="mx-meal">Total</td><td class="num"><b>${plan.kcal}</b><div class="mx-sub">kcal</div></td>${totCell(tot('p'), plan.p + 'g')}${totCell(tot('c'), plan.c + 'g')}${totCell(tot('f'), plan.f + 'g')}</tr>`
      : `<tr class="mx-tot"><td class="mx-meal">Total</td>${totCell(tot('k'), plan.kcal)}<td class="num mut">${plan.p}g</td><td class="num mut">${plan.c}g</td><td class="num mut">${plan.f}g</td></tr>`;
    h += '</table></div>';
    const off = mode === 'grams' ? ['p', 'c', 'f'].some(gOff) : byM ? ['p', 'c', 'f'].some(k => Math.abs(tot(k) - 100) >= 0.6) : Math.abs(tot('k') - 100) >= 0.6;
    const note = mode === 'grams' ? 'Grams of each macro per meal; calories follow.' : byM ? 'Percent of each macro per meal; calories follow. E.g. more carbs around training, less fat right before it.' : 'Percent of the day’s calories per meal; protein, carbs and fat follow.';
    const offTx = mode === 'grams' ? ' <span class="warn-tx">Columns that don’t add up to the day’s target are scaled to it.</span>' : ' <span class="warn-tx">Columns that don’t add to 100% are scaled.</span>';
    h += `<div class="row" style="margin-top:8px;gap:8px"><div class="xs mut sp">${note}${nDone ? ' Completed meals show what you ate; open meals split what’s left in the same proportions.' : ''}${off ? offTx : ''}</div><button class="sm ghost" onclick="M.pEven()">Even</button></div>`;
    return h;
  }
  function viewPlanner() {
    const dk = ui.pdate, plan = dayPlan(dk);
    let h = brandBar() + '<h1>Meal planner</h1>';
    h += `<div class="row" style="margin-bottom:12px"><button class="ico" onclick="M.pShift(-1)">‹</button><div class="sp" style="text-align:center"><b style="font-size:16px">${esc(dayLabel(dk))}</b></div><button class="ico" onclick="M.pShift(1)">›</button></div>`;
    if (!plan) return h + `<div class="card hero"><b style="font-size:17px">Set targets to plan meals</b><p class="sm" style="margin-top:6px">The planner splits your daily calories and macros across your meals, then sizes portions of the foods you pick to hit each one.</p><div class="g2"><button class="pri" onclick="M.startWiz()">Set a goal</button><button onclick="M.startManual()">Enter targets</button></div></div>`;
    const ml = meals(), sp = S.settings.split, custom = sp.mode !== 'even';
    const mt = mealTgts(plan, ml), at = plannerTgts(dk, plan, ml), nDone = at.filter(t => t.done).length;
    const rows = ml.map((meal, i) => at[i].done ? { items: [], tot: at[i] } : plannerMeal(meal, at[i]));
    const sum = C.sumNutrients(rows.map(r => r.tot));
    h += `<div class="card hero">
      <div class="row"><div class="sp"><div class="xs mut" style="text-transform:uppercase;letter-spacing:.08em">Day target${plan.dayKind ? ` · ${plan.dayKind === 'train' ? 'Training' : 'Rest'} day` : ''}</div><b class="num" style="font-size:20px">${plan.kcal} kcal</b> <span class="xs mut num">P ${plan.p} · C ${plan.c} · F ${plan.f}</span></div></div>
      <div class="xs mut num" style="margin-top:6px">${nDone ? 'Eaten + planned' : 'Planned'}: <b style="color:var(--tx)">${r0(sum.kcal)} kcal</b>${offBy(sum.kcal, plan.kcal)} · P ${r0(sum.p)}${offBy(sum.p, plan.p)} · C ${r0(sum.c)}${offBy(sum.c, plan.c)} · F ${r0(sum.f)}${offBy(sum.f, plan.f)}</div>
      ${nDone === ml.length ? `<div class="xs mut" style="margin-top:12px">All ${ml.length} meals complete. Undo one below or reopen it on the Food log to re-split the day.</div>`
        : ui.splitOpen ? `<div class="row" style="margin:12px 0 6px"><span class="xs mut sp">Split across meals</span><button class="sm pri" onclick="M.pSplitEdit(false)">Done</button></div>
      ${splitMatrixHTML(plan, ml, mt, at)}
      <div class="g2" style="margin-top:12px"><button onclick="M.pFillAll()">Fill all meals</button><button class="ghost" onclick="M.pClearAll()">Clear plan</button></div>`
        : `<div class="row" style="margin-top:12px;gap:8px"><div class="xs mut sp">Split: <b style="color:var(--tx2)">${{ grams: 'By grams', macro: 'By macro %', custom: 'By calories', even: 'Even' }[sp.mode] || 'Even'}</b>${nDone ? ` · ${nDone} of ${ml.length} meals complete` : ''}</div><button class="sm" onclick="M.pSplitEdit(true)">Edit split</button></div>
      <div class="g2" style="margin-top:12px"><button onclick="M.pFillAll()">Fill all meals</button><button class="ghost" onclick="M.pClearAll()">Clear plan</button></div>`}
    </div>`;
    ml.forEach((meal, i) => {
      const t = at[i], r = rows[i], logged = mealLogged(dk, meal);
      if (t.done) {
        const o = mt[i];
        h += `<div class="card meal-done"><div class="row"><div class="sp"><b style="font-size:15px">${esc(meal)}</b> <span class="chip ok-chip" style="padding:1px 7px;margin-left:4px">✓ Completed</span>
          <div class="sm num" style="margin-top:6px;color:var(--tx2)">${logged.kcal > 0 ? `<b>${r0(logged.kcal)} kcal</b> · P ${r0(logged.p)} · C ${r0(logged.c)} · F ${r0(logged.f)}` : 'Nothing logged · skipped'}</div>
          <div class="xs dim num" style="margin-top:2px">Planned ${o.kcal} kcal · P ${o.p} · C ${o.c} · F ${o.f}${logged.kcal > 0 ? ` · ${r0(logged.kcal - o.kcal) >= 0 ? '+' : ''}${r0(logged.kcal - o.kcal)} kcal` : ''}</div></div>
          <button class="sm ghost" onclick="M.pDone(${js(meal)},false)">Undo</button></div></div>`;
        return;
      }
      h += `<div class="card"><div class="row" style="margin-bottom:${r.items.length ? '6px' : '0'}"><div class="sp"><b style="font-size:15px">${esc(meal)}</b><div class="xs mut num" style="margin-top:2px">Target ${t.kcal} kcal · P ${t.p} · C ${t.c} · F ${t.f}${custom && !nDone ? ` · ${pc1(t.share * 100)}%` : ''}${nDone && t.kcal !== mt[i].kcal ? ` <span class="dim">(was ${mt[i].kcal})</span>` : ''}</div></div>
        ${t.kcal > 0 ? `<button class="sm" onclick="M.pFill(${js(meal)})">${r.items.length ? 'Refill' : 'Fill'}</button>` : ''}</div>`;
      r.items.forEach((it, idx) => {
        const f = r.foods[idx], g = r.grams[idx], n = C.foodNutrients(f, g);
        h += `<div class="row" style="padding:7px 0;border-bottom:1px solid var(--line);gap:6px"><div class="sp" style="cursor:pointer;min-width:0" onclick="M.pSwap(${js(meal)},${idx})"><div class="sm" style="color:var(--tx);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(f.name)}</div><div class="xs mut num">${r0(n.kcal)} kcal · P ${r0(n.p)} · C ${r0(n.c)} · F ${r0(n.f)}</div></div>
          <input type="number" inputmode="decimal" style="width:68px;min-height:34px;padding:4px 6px;text-align:center" value="${g}" onfocus="Shell.fzIn(this)" onblur="Shell.fzOut(this)" onchange="M.pGrams(${js(meal)},${idx},this.value)"><span class="xs mut">g</span>
          <button class="chip ${it.lock ? 'sel' : ''}" title="${it.lock ? 'Amount set by you; tap to let the planner size it' : 'Sized by the planner'}" onclick="M.pLock(${js(meal)},${idx})">${it.lock ? 'set' : 'auto'}</button>
          <button class="ico ghost bad" onclick="M.pDel(${js(meal)},${idx})">✕</button></div>`;
      });
      if (r.items.length) h += `<div class="xs mut num" style="margin-top:8px">Planned ${r0(r.tot.kcal)} kcal${offBy(r.tot.kcal, t.kcal)} · P ${r0(r.tot.p)}${offBy(r.tot.p, t.p)} · C ${r0(r.tot.c)}${offBy(r.tot.c, t.c)} · F ${r0(r.tot.f)}${offBy(r.tot.f, t.f)}</div>`;
      else if (t.kcal > 0) h += `<div class="xs mut" style="margin-top:6px">Tap <b>Fill</b> for a protein, carb and fat source sized to this meal, or add foods yourself.</div>`;
      if (logged.kcal > 0) h += `<div class="xs dim num" style="margin-top:4px">Already logged here: ${r0(logged.kcal)} kcal · P ${r0(logged.p)} · C ${r0(logged.c)} · F ${r0(logged.f)}. Mark it complete on the Food log and the rest of the day re-splits around it.</div>`;
      h += `<div class="row" style="margin-top:10px;gap:6px"><button class="sm" onclick="M.pAdd(${js(meal)})">+ Food</button><span class="sp"></span>${r.items.length ? `<button class="sm pri" onclick="M.pLog(${js(meal)})">Log to ${esc(dk === C.dateKey() ? 'today' : dstr(dk))}</button>` : ''}</div></div>`;
    });
    h += `<div class="xs mut" style="margin:2px 2px 8px">Amounts are solved from your targets each time they change. Type an amount to set it yourself; the rest of the meal adjusts around it. Logging a meal from here marks it complete; what you actually ate is then subtracted and the remaining meals are resized. Meals you log by hand are marked complete from the Food log.</div>`;
    return h;
  }

  // ---------- Guided Goal Wizard ----------
  const sexHTML = (v, on) => `<label class="xs mut">Sex<select onchange="${on}"><option value="male" ${v !== 'female' ? 'selected' : ''}>Male</option><option value="female" ${v === 'female' ? 'selected' : ''}>Female</option></select></label>`;
  const manNote = (t) => { const sum = r0(t.p * 4 + t.c * 4 + t.f * 9), d = r0(t.kcal - sum); return `Protein + carbs + fat = <b style="color:var(--tx)">${sum} kcal</b>` + (Math.abs(d) > 30 ? ` · <span style="color:var(--warn)">${d > 0 ? '+' : ''}${d} vs. your calories</span>` : ''); };
  const rateLabel = (w) => `${w.ratePctWk}% BW/wk (${r1(C.fromLb(w.startWeightLb * w.ratePctWk / 100, S.settings.unit))} ${uW()}/wk)`;
  const wizPlan = () => C.wizardPlan(ui.wiz, S.weights, S.logs, FOOD, Object.assign({ logWeight: ui.wiz.logWeight }, coachOpts()));
  function viewWiz() {
    const w = ui.wiz;
    const head = (title, step, back) => brandBar() + `<div class="row" style="margin:2px 0 4px"><button class="sm ghost" style="padding-left:4px" onclick="M.wizBack('${back}')">‹ Back</button><span class="sp"></span><span class="mut xs">${step}</span></div><h1>${title}</h1>`;

    if (w.step === 'mode') {
      return head('What is your goal?', 'Step 1 of 3', 'cancel')
        + `<div class="card tap ${w.mode === 'lose' ? 'hero' : ''}" onclick="M.wizSet('mode','lose','body')"><div class="row"><div class="sp"><b>Fat Loss (Cut)</b><div class="sm mut" style="margin-top:3px">Controlled calorie deficit with high protein to preserve lean mass.</div></div><span class="chev">›</span></div></div>`
        + `<div class="card tap ${w.mode === 'maintain' ? 'hero' : ''}" onclick="M.wizSet('mode','maintain','body')"><div class="row"><div class="sp"><b>Dynamic Maintenance</b><div class="sm mut" style="margin-top:3px">Hold your target weight while expenditure adapts automatically.</div></div><span class="chev">›</span></div></div>`
        + `<div class="card tap ${w.mode === 'gain' ? 'hero' : ''}" onclick="M.wizSet('mode','gain','body')"><div class="row"><div class="sp"><b>Muscle Gain (Lean Bulk)</b><div class="sm mut" style="margin-top:3px">Modest surplus calibrated to limit excess fat gain.</div></div><span class="chev">›</span></div></div>`
        + `<div class="card tap ${w.mode === 'manual' ? 'hero' : ''}" onclick="M.wizSet('mode','manual','manual')"><div class="row"><div class="sp"><b>Manual targets</b><div class="sm mut" style="margin-top:3px">Enter your own calories and macros, e.g. from a coach. No automatic adjustments.</div></div><span class="chev">›</span></div></div>`;
    }

    if (w.step === 'manual') {
      const t = w.man;
      return head('Your targets', 'Daily', w.direct ? 'cancel' : 'mode')
        + (w.fromAI ? `<div class="card notice sm" style="padding:10px 13px">Filled in from your AI coach. Check them, then save. Manual targets stay fixed: weekly check-ins stop adjusting calories until you switch back to a goal.</div>` : '')
        + (w.first ? `<div class="card">${sexHTML(w.sex, "M.wizF('sex',this.value)")}</div>` : '')
        + `<div class="card">
          <label class="xs mut">Calories (kcal)<input id="mt_k" type="number" inputmode="numeric" value="${t.kcal}" oninput="M.manF('kcal',this.value)"></label>
          <div class="g3" style="margin-top:10px">
            <label class="xs mut">Protein (g)<input id="mt_p" type="number" inputmode="numeric" value="${t.p}" oninput="M.manF('p',this.value)"></label>
            <label class="xs mut">Carbs (g)<input id="mt_c" type="number" inputmode="numeric" value="${t.c}" oninput="M.manF('c',this.value)"></label>
            <label class="xs mut">Fat (g)<input id="mt_f" type="number" inputmode="numeric" value="${t.f}" oninput="M.manF('f',this.value)"></label>
          </div>
          <label class="xs mut" style="display:block;margin-top:10px">Fiber (g)<input type="number" inputmode="numeric" value="${t.fiber}" oninput="M.manF('fiber',this.value)"></label>
          <div id="mt_note" class="xs mut num" style="margin-top:10px">${manNote(t)}</div>
        </div>
        <div class="xs mut" style="margin:0 2px 12px">Typing calories fills in carbs; changing a macro updates calories. Training / rest-day splits and the Planner use these targets too.</div>
        <button class="pri" style="width:100%" onclick="M.saveManual()">Save targets</button>`;
    }

    if (w.step === 'body') {
      const dispCurW = r1(C.fromLb(w.startWeightLb, S.settings.unit));
      const dispTgtW = r1(C.fromLb(w.targetWeightLb, S.settings.unit));
      const dispH = S.settings.unit === 'kg' ? r0(w.heightIn * C.CM_PER_IN) : r1(w.heightIn);
      return head('Body stats & timeline', 'Step 2 of 3', 'mode')
        + `<div class="card">
          <div class="g2" style="margin-bottom:10px">
            ${w.first ? sexHTML(w.sex, "M.wizF('sex',this.value)") : ''}
            <label class="xs mut">Age<input type="number" inputmode="numeric" value="${w.age}" oninput="M.wizF('age',+this.value)"></label>
            ${w.first ? '' : `<div class="xs dim" style="align-self:end;padding-bottom:12px">Sex: ${w.sex === 'female' ? 'Female' : 'Male'} · change in More</div>`}
          </div>
          <div class="g3" style="margin-bottom:10px">
            <label class="xs mut">Height (${uL()})<input type="number" step="any" value="${dispH}" oninput="M.wizHeight(this.value)"></label>
            <label class="xs mut">Weight (${uW()})<input type="number" step="any" value="${dispCurW}" oninput="M.wizWeight('startWeightLb',this.value)"></label>
            <label class="xs mut">Body fat %<input type="number" step="any" placeholder="opt" value="${w.bfPct}" oninput="M.wizF('bfPct',this.value===''?'':+this.value)"></label>
          </div>
          <label class="xs mut">Activity level<select onchange="M.wizF('activity',this.value)">${C.ACTIVITY.map(a => `<option value="${a.k}" ${w.activity === a.k ? 'selected' : ''}>${a.label} — ${a.desc}</option>`).join('')}</select></label>
        </div>
        <div class="card">
          <div class="g2" style="margin-bottom:10px">
            <label class="xs mut">Target weight (${uW()})<input type="number" step="any" value="${dispTgtW}" oninput="M.wizWeight('targetWeightLb',this.value)"></label>
            <label class="xs mut">Target date (optional)<input id="wiz_date" type="date" value="${w.targetDate || ''}" onchange="M.wizDate(this.value)"></label>
          </div>
          ${w.mode !== 'maintain' ? `<label class="xs mut">Weekly pace: <b id="wiz_rate" style="color:var(--acc-hi)">${rateLabel(w)}</b>
            <input type="range" min="0.2" max="1.25" step="0.05" value="${w.ratePctWk}" style="padding:0;min-height:30px;accent-color:var(--acc)" oninput="M.wizRate(+this.value)" onchange="M.reRender()">
          </label>` : '<div class="xs mut">Dynamic Maintenance keeps you within ±1.5% of your target weight.</div>'}
        </div>
        <button class="pri" style="width:100%" onclick="M.wizGo('macros')">Next: macro targets ›</button>`;
    }

    if (w.step === 'macros') {
      const { plan: prev, exp } = wizPlan();
      return head('Macros & preview', 'Step 3 of 3', 'body')
        + `<div class="card">
          <label class="xs mut" style="margin-bottom:10px">Protein intake<select onchange="M.wizF('protTier',this.value);M.reRender()">${Object.entries(C.PROT_TIERS).map(([k, v]) => `<option value="${k}" ${w.protTier === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>
          <label class="xs mut">Carb / fat preference<select onchange="M.wizF('split',this.value);M.reRender()">${Object.entries(C.SPLITS).map(([k, v]) => `<option value="${k}" ${w.split === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>
        </div>
        <div class="card hero">
          <div class="row"><b class="sp">Initial daily plan</b><span class="chip sel num">TDEE ~${prev.tdee}</span></div>
          <div class="num" style="font-size:28px;font-weight:700;margin:8px 0 12px">${prev.kcal} <span class="sm mut">kcal / day</span></div>
          <div class="g3">
            <div class="kpi"><div class="k-lbl">Protein</div><div class="k-val" style="color:var(--p-col)">${prev.p}g</div></div>
            <div class="kpi"><div class="k-lbl">Carbs</div><div class="k-val" style="color:var(--c-col)">${prev.c}g</div></div>
            <div class="kpi"><div class="k-lbl">Fat</div><div class="k-val" style="color:var(--f-col)">${prev.f}g</div></div>
          </div>
          <div class="xs mut num" style="margin-top:10px">Fiber target: ${prev.fiber}g/day${prev.etaDate ? ' · Projected ETA: ' + dstr(prev.etaDate) + ' (' + prev.weeksToGoal + ' wks)' : ''}</div>
          <div class="xs mut" style="margin-top:4px">${exp.confidence > 0 ? `TDEE adjusted from your food logs and weigh-ins (${Math.round(exp.confidence * 100)}% adaptive).` : 'TDEE estimated from the stats you entered.'}</div>
        </div>
        <button class="pri" style="width:100%" onclick="M.saveWiz()">Start plan</button>`;
    }
    return '';
  }

  // ---------- Body Comp & Analytics Tab ----------
  function viewBody() {
    const tr = C.trendWeights(S.weights);
    const exp = C.estimateExpenditure(S.profile, S.weights, S.logs, FOOD, coachOpts());
    const sortedW = S.weights.slice().sort((a, b) => b.date.localeCompare(a.date));
    const latest = sortedW[0] || null;
    const latestTrend = tr.length ? tr[tr.length - 1].trend : null;
    const prev7Trend = tr.length > 7 ? tr[tr.length - 8].trend : null;
    const delta7 = (latestTrend != null && prev7Trend != null) ? r1(C.fromLb(latestTrend - prev7Trend, S.settings.unit)) : null;
    const latestBf = C.latestBodyFat(S.profile, S.weights) || null;
    const comp = C.bodyComp(latestTrend ? C.fromLb(latestTrend, S.settings.unit) : null, latestBf);

    let h = brandBar(`<button class="pri sm" onclick="M.openWeigh()">+ Weigh-in</button>`) + '<h1>Body &amp; Trends</h1>';

    h += `<div class="g2" style="margin-bottom:10px">
      <div class="kpi"><div class="k-lbl">Trend Weight</div><div class="k-val">${latestTrend ? dispW(latestTrend) + ' ' + uW() : '–'}</div><div class="k-sub">${delta7 != null ? (delta7 >= 0 ? '+' : '') + delta7 + ' ' + uW() + ' (7d)' : 'Log weigh-ins'}</div></div>
      <div class="kpi"><div class="k-lbl">Scale Weight</div><div class="k-val">${latest ? dispW(latest.weightLb) + ' ' + uW() : '–'}</div><div class="k-sub">${latest ? dstr(latest.date) : 'No entries yet'}</div></div>
      <div class="kpi"><div class="k-lbl">Body Fat / LBM</div><div class="k-val">${latestBf ? latestBf + '%' : '–'}</div><div class="k-sub">${comp.lbm ? 'Lean: ' + comp.lbm + ' ' + uW() : 'Add BF% or tape'}</div></div>
      <div class="kpi"><div class="k-lbl">Expenditure</div><div class="k-val">${exp.tdee} kcal</div><div class="k-sub">Adaptive ${Math.round(exp.confidence * 100)}%</div></div>
    </div>`;

    const sliceTr = tr.slice(-35);
    const scalePts = sliceTr.map((d, i) => d.scale != null ? { x: i, y: C.fromLb(d.scale, S.settings.unit) } : null).filter(Boolean);
    const trendPts = sliceTr.map((d, i) => ({ x: i, y: C.fromLb(d.trend, S.settings.unit) }));
    h += `<h2>Weight trend <span class="xs dim" style="text-transform:none;letter-spacing:0">(scale vs. smoothed trend)</span></h2><div class="card">`
      + lineChart([
        { name: 'Scale', color: '#626070', width: 1.5, dash: true, opacity: 0.75, dotR: 2.3, pts: scalePts },
        { name: 'Trend', color: '#b7a5e0', width: 2.4, dots: false, pts: trendPts },
      ], { xLab: i => sliceTr[i] ? dstr(sliceTr[i].date) : '', yFmt: v => r1(v) }) + '</div>';

    const sliceExp = exp.series.slice(-30);
    h += `<h2>Adaptive expenditure <span class="xs dim" style="text-transform:none;letter-spacing:0">(estimated kcal/day)</span></h2><div class="card">`
      + lineChart([{ name: 'TDEE', color: '#9d86d1', area: true, dots: false, pts: sliceExp.map((d, i) => ({ x: i, y: d.tdee })) }], { xLab: i => sliceExp[i] ? dstr(sliceExp[i].date) : '', yFmt: v => r0(v) }) + '</div>';

    const bars = [];
    for (let i = 13; i >= 0; i--) {
      const dk = C.addDays(C.dateKey(), -i);
      const t = C.dayTotals(S.logs[dk], FOOD);
      bars.push({ label: dstr(dk).replace(' ', '\u00a0'), val: r0(t.kcal), tgt: (dayPlan(dk) || {}).kcal || 0 });
    }
    h += `<h2>14-day intake vs. target</h2><div class="card">` + barChart(bars, S.plan ? S.plan.kcal : 0) + '</div>';

    h += `<h2>Measurements history</h2><div class="card" style="padding:4px 15px">`;
    if (!sortedW.length) h += `<div class="mut sm" style="padding:12px 0">No weigh-ins logged yet.</div>`;
    else {
      sortedW.slice(0, 12).forEach(w => {
        const extras = [w.bf ? w.bf + '% BF' : '', w.waist ? 'Waist ' + dispL(w.waist) + uL() : '', w.chest ? 'Chest ' + dispL(w.chest) + uL() : '', w.arms ? 'Arms ' + dispL(w.arms) + uL() : ''].filter(Boolean).join(' · ');
        h += `<div class="li" onclick="M.openWeigh('${w.id}')"><div class="sp"><b class="sm num">${dispW(w.weightLb)} ${uW()}</b><div class="xs mut">${dstr(w.date)}${extras ? ' · ' + esc(extras) : ''}</div></div><button class="sm ghost bad" onclick="event.stopPropagation();M.delWeigh('${w.id}')">✕</button></div>`;
      });
    }
    h += '</div>';
    return h;
  }

  // ---------- sections for the shell's More tab ----------
  function unitsHTML() {
    return `<div class="g2">
        <label class="xs mut">Weight / length units<select onchange="M.setting('unit',this.value)"><option value="lb" ${S.settings.unit === 'lb' ? 'selected' : ''}>lb / in</option><option value="kg" ${S.settings.unit === 'kg' ? 'selected' : ''}>kg / cm</option></select></label>
        <label class="xs mut">Water unit<select onchange="M.setting('waterUnit',this.value)"><option value="oz" ${S.settings.waterUnit === 'oz' ? 'selected' : ''}>oz</option><option value="ml" ${S.settings.waterUnit === 'ml' ? 'selected' : ''}>ml</option></select></label>
      </div>
      <label class="xs mut" style="display:block;margin-top:10px">Daily water goal (${S.settings.waterUnit})<input type="number" inputmode="numeric" value="${S.settings.waterUnit === 'ml' ? Math.round(S.settings.waterGoalOz * 29.5735) : S.settings.waterGoalOz}" onchange="M.setWaterGoal(this.value)"></label>`;
  }
  /** More → Nutrition: profile sex (asked once at setup) and the meals row */
  function nutritionSettingsHTML() {
    const ml = meals();
    return `<div class="card">${sexHTML(S.profile.sex, 'M.setSex(this.value)')}<div class="xs dim" style="margin-top:6px">Used for calorie floors, micronutrient targets and the body-fat estimate.</div>
      <div class="li" style="margin-top:8px;border-top:1px solid var(--line)" onclick="Shell.more('meals')"><div class="sp"><b class="sm">Meals</b><div class="xs mut">${ml.length} a day · ${esc(ml.join(', '))}</div></div><span class="chev">›</span></div></div>`;
  }
  function mealSettingsHTML() {
    const ml = meals();
    let h = `<div class="card"><div class="row"><b class="sp">Meals per day</b><button class="ico" ${ml.length <= 1 ? 'disabled' : ''} onclick="M.mealCount(-1)">−</button><b class="num" style="width:28px;text-align:center">${ml.length}</b><button class="ico" ${ml.length >= C.MAX_MEALS ? 'disabled' : ''} onclick="M.mealCount(1)">+</button></div></div>`;
    h += `<div class="card" style="padding:6px 15px">` + ml.map((x, i) => `<div class="row" style="padding:7px 0;border-bottom:${i < ml.length - 1 ? '1px solid var(--line)' : '0'}">
        <input value="${esc(x)}" maxlength="24" onchange="M.mealName(${i},this.value)" onkeydown="if(event.key==='Enter')this.blur()">
        <button class="ico ghost" ${i === 0 ? 'disabled' : ''} onclick="M.mealMove(${i},-1)" title="Move up">↑</button>
        <button class="ico ghost bad" ${ml.length <= 1 ? 'disabled' : ''} onclick="M.mealDel(${i})" title="Remove">✕</button></div>`).join('') + '</div>';
    h += `<div class="xs mut" style="margin:0 2px 12px">Renaming a meal renames it everywhere, past days included. Removing one keeps anything already logged to it: those entries still show on their days.</div>`;
    h += `<button class="ghost" style="width:100%" onclick="M.mealsReset()">Reset to Breakfast, Lunch, Dinner, Snacks</button>`;
    return h;
  }
  function libraryHTML(full) {
    return `<div class="card">
      <div class="row" style="margin-bottom:10px"><input placeholder="Filter foods…" value="${esc(ui.foodQ)}" oninput="mui_foodQ(this.value)"><button class="sm pri" onclick="M.openFoodEdit(null)">+ Food</button></div>
      <div class="chips" style="margin-bottom:10px">${['', ...C.CATS].map(c => `<button class="chip ${ui.foodCat === c ? 'sel' : ''}" onclick="mui_foodCat('${c}')">${c || 'All'}</button>`).join('')}</div>
      <div id="lib_list" ${full ? '' : 'style="max-height:320px;overflow:auto"'}>${libListHTML(full)}</div>
    </div>`;
  }
  /** Today-tab card: intake vs. targets, or goal setup */
  function todayCard() {
    const dk = C.dateKey(), tot = C.dayTotals(S.logs[dk] || [], FOOD), plan = dayPlan(dk);
    if (!plan) return `<div class="card"><div class="row"><div class="sp"><div class="xs mut" style="text-transform:uppercase;letter-spacing:.08em">Nutrition</div><b>Set your nutrition goal</b><div class="xs mut num" style="margin-top:3px">${r0(tot.kcal)} kcal logged today</div></div><button class="pri sm" onclick="M.startWiz();Shell.go('food')">Set goal</button></div></div>`;
    const pct = C.clamp((tot.kcal / Math.max(1, plan.kcal)) * 100, 0, 100), over = tot.kcal > plan.kcal * 1.04;
    return `<div class="card"><div class="row" style="align-items:flex-end"><div class="sp"><div class="xs mut" style="text-transform:uppercase;letter-spacing:.08em">Nutrition today</div>
        <div class="num" style="font-size:24px;font-weight:700;line-height:1.15;margin-top:3px;color:${over ? 'var(--warn)' : 'var(--tx)'}">${r0(tot.kcal)} <span class="sm mut" style="font-weight:500">/ ${plan.kcal} kcal</span></div></div>
        <button class="pri sm" onclick="M.logToday()">Log food</button></div>
      <div class="prog" style="margin:10px 0 12px"><i style="width:${pct}%;${over ? 'background:var(--warn)' : ''}"></i></div>
      <div class="g3">${macroBox('Protein', tot.p, plan.p, 'var(--p-col)', false)}${macroBox('Carbs', tot.c, plan.c, 'var(--c-col)', false)}${macroBox('Fat', tot.f, plan.f, 'var(--f-col)', false)}</div>${plan.dayKind ? dayKindSwitch(dk) : ''}</div>`;
  }
  const checkInDue = () => !!(S.goal && S.plan && S.goal.mode !== 'manual' && (!S.lastCheckIn || Date.now() - S.lastCheckIn >= 7 * 86400000));

  function libListHTML(full) {
    const q = ui.foodQ.toLowerCase(), lim = full ? 300 : 80;
    const flist = visibleFoods().filter(f => (!ui.foodCat || f.cat === ui.foodCat) && (!q || f.name.toLowerCase().includes(q)));
    const rows = flist.slice(0, lim).map(f => `<div class="li" onclick="M.openFoodEdit('${f.id}')"><div class="sp"><div class="sm">${f.fav ? '<span class="fav">★</span> ' : ''}${esc(f.name)}</div><div class="xs mut num">${f.kcal} kcal / 100g · P ${f.p} · C ${f.c} · F ${f.f}${f.barcode ? ' · ' + esc(f.barcode) : ''}</div></div>${f.source ? `<span class="src-tag ${f.source === 'USDA' ? 'usda' : ''}">${esc(f.source)}</span>` : `<span class="chip">${esc(f.cat)}</span>`}</div>`).join('');
    return (rows || '<div class="mut sm" style="padding:10px 0">No matching foods.</div>') + (flist.length > lim ? `<div class="xs dim" style="padding:8px 2px">Showing ${lim} of ${flist.length} — refine the filter.</div>` : '');
  }

  // ---------- Modals ----------
  function modalHTML() {
    const m = ui.modal;
    if (m.type === 'scan') {
      return `<div class="modal" onclick="if(event.target===this)M.closeModal()"><div class="sheet">
        <div class="row" style="margin-bottom:10px"><b class="sp" style="font-size:17px">Scan Barcode / QR</b>
          <select style="width:auto;min-height:34px;padding:4px 8px;font-size:13px" onchange="M.scanMeal(this.value)">${mealOpts(m.meal)}</select>
          <button class="sm ghost" onclick="M.closeModal()">Close</button></div>
        <div class="scan-wrap">
          <video id="scan_vid" playsinline muted></video>
          <div id="scan_fallback" style="width:100%"></div>
          <div class="scan-frame"></div>
          <div class="scan-line"></div>
        </div>
        <div id="scan_status" class="xs mut" style="text-align:center;margin-bottom:12px">Starting camera…</div>
        <div id="scan_file_tmp" style="display:none"></div>
        <label class="btn" style="width:100%;margin-bottom:8px">📷 Photo of barcode<input type="file" accept="image/*" capture="environment" style="display:none" onchange="M.scanPhoto(this)"></label>
        <div class="row" style="gap:6px">
          <input id="scan_manual" placeholder="Or type barcode / paste QR…" onkeydown="if(event.key==='Enter')M.manualScan()">
          <button class="pri sm" onclick="M.manualScan()">Lookup</button>
        </div>
        ${m.qrText ? `<div class="card notice sm" style="margin-top:10px"><div class="xs mut" style="margin-bottom:4px">Decoded QR text:</div><div style="word-break:break-all;margin-bottom:8px">${esc(m.qrText)}</div><button class="sm" onclick="M.searchFromQR()">Search food databases</button></div>` : ''}
      </div></div>`;
    }

    if (m.type === 'add') {
      const sub = m.sub || 'foods';
      const src = m.src || 'local';
      let body = `<div class="row" style="margin-bottom:10px"><b class="sp" style="font-size:17px">Add to ${esc(m.meal)}</b><button class="sm" onclick="M.openScan(${js(m.meal)})">${ICONS.scan} Scan</button><button class="sm ghost" onclick="M.closeModal()">Close</button></div>
        <div class="seg"><button class="${sub === 'foods' ? 'on' : ''}" onclick="M.addSub('foods')">Foods</button><button class="${sub === 'meals' ? 'on' : ''}" onclick="M.addSub('meals')">Saved Meals</button><button class="${sub === 'quick' ? 'on' : ''}" onclick="M.addSub('quick')">Quick Add</button></div>`;
      if (sub === 'foods' && m.review && selOf().length) return `<div class="modal" onclick="if(event.target===this)M.closeModal()"><div class="sheet">${selReviewHTML()}</div></div>`;
      if (sub === 'foods') {
        if (m.picked && !FOOD[m.picked]) {
          body += `<div class="card notice sm">This food no longer exists in your library and the entry has no saved nutrition.</div>
            ${m.editId ? `<button class="bad" style="width:100%" onclick="M.delEntry('${m.editId}')">Delete entry</button>` : `<button style="width:100%" onclick="M.unpickFood()">Pick another food</button>`}`;
        } else if (m.picked) {
          const f = FOOD[m.picked];
          const grams = m.unitMode === 'srv' ? (m.qty * f.srvG) : m.qty;
          const n = C.foodNutrients(f, grams);
          body += `<div class="card hero"><div class="row"><b class="sp">${esc(f.name)}</b><button class="star ${f.fav ? 'on' : ''}" title="Favorite" onclick="M.toggleFav('${f.id}')">${f.fav ? '★' : '☆'}</button><button class="sm ghost" onclick="M.unpickFood()">Change</button></div>
            ${m.editId ? `<div style="margin-top:10px"><label class="xs mut">Meal<select onchange="M.setMeal(this.value)">${mealOpts(m.meal)}</select></label></div>` : ''}
            <div class="g2" style="margin:10px 0"><label class="xs mut">Amount<input id="a_qty" type="number" step="any" inputmode="decimal" value="${m.qty}" oninput="M.setQty(this.value)"></label>
            <label class="xs mut">Unit<select onchange="M.setUnitMode(this.value)"><option value="srv" ${m.unitMode === 'srv' ? 'selected' : ''}>${esc(f.srvLabel)} (${f.srvG}g)</option><option value="g" ${m.unitMode === 'g' ? 'selected' : ''}>Grams (g)</option></select></label></div>
            <div id="a_prev" class="g4">
              <div class="kpi"><div class="k-lbl">Kcal</div><div class="k-val">${r0(n.kcal)}</div></div>
              <div class="kpi"><div class="k-lbl">Prot</div><div class="k-val" style="color:var(--p-col)">${r1(n.p)}g</div></div>
              <div class="kpi"><div class="k-lbl">Carb</div><div class="k-val" style="color:var(--c-col)">${r1(n.c)}g</div></div>
              <div class="kpi"><div class="k-lbl">Fat</div><div class="k-val" style="color:var(--f-col)">${r1(n.f)}g</div></div>
            </div>
            <button class="pri" style="width:100%;margin-top:12px" onclick="M.commitFood()">${m.editId ? 'Update entry' : 'Add to ' + esc(m.meal)}</button>
            ${m.editId ? `<button class="bad ghost" style="width:100%;margin-top:6px" onclick="M.delEntry('${m.editId}')">Delete entry</button>` : ''}</div>`;
        } else {
          // One search box: your library + bundled restaurants/common foods as you type; Enter adds Open Food Facts
          loadCatalog();
          body += `<div class="row" style="margin-bottom:8px;gap:6px">
              <input id="fq" type="search" enterkeyhint="search" autocomplete="off" placeholder="Search foods, restaurants, brands…" value="${esc(m.q || '')}" oninput="M.fq(this.value)" onkeydown="if(event.key==='Enter'){this.blur();M.runOnlineSearch()}">
              <button class="sm" title="New food" onclick="M.openFoodEdit(null,true)">＋</button>
            </div>`;
          if (!m.editId && !selOf().length) body += `<div class="xs dim" style="margin:-2px 2px 8px">Tap <b class="msel-hint">+</b> to pick several foods and log them together.</div>`;
          body += `<div class="chips" style="margin-bottom:8px">${C.CATS.map(c => `<button class="chip ${m.cat === c ? 'sel' : ''}" onclick="M.fcat('${c}')">${c}</button>`).join('')}</div><div id="fl">${foodPickList()}</div>`;
          body += `<div id="msel_wrap" class="msel-stick">${selBarHTML()}</div>`;
        }
      } else if (sub === 'meals') {
        body += S.recipes.length ? S.recipes.map(rc => {
          const t = C.recipeTotals(rc, FOOD).perServing;
          return `<div class="li" onclick="M.logRecipe('${rc.id}',${js(m.meal)})"><div class="sp"><b class="sm">${esc(rc.name)}</b><div class="xs mut num">${r0(t.kcal)} kcal · P ${r0(t.p)} · C ${r0(t.c)} · F ${r0(t.f)}</div></div><span class="chip sel">+ Log</span></div>`;
        }).join('') : `<div class="mut sm" style="padding:14px 0">No saved meals yet. Create one on the Plan tab.</div>`;
      } else {
        body += `<input id="q_name" placeholder="Label (e.g. Restaurant lunch)" value="${esc(m.qName || '')}" style="margin-bottom:8px">
          <div class="g2" style="margin-bottom:8px"><label class="xs mut">Calories<input id="q_kcal" type="number" inputmode="numeric" value="${m.qKcal || ''}"></label><label class="xs mut">Protein (g)<input id="q_p" type="number" inputmode="decimal" value="${m.qP || ''}"></label></div>
          ${m.editId ? `<div style="margin-bottom:8px"><label class="xs mut">Meal<select onchange="M.setMeal(this.value)">${mealOpts(m.meal)}</select></label></div>` : ''}
          <div class="g3" style="margin-bottom:12px"><label class="xs mut">Carbs (g)<input id="q_c" type="number" inputmode="decimal" value="${m.qC || ''}"></label><label class="xs mut">Fat (g)<input id="q_f" type="number" inputmode="decimal" value="${m.qF || ''}"></label><label class="xs mut">Fiber (g)<input id="q_fib" type="number" inputmode="decimal" value="${m.qFib || ''}"></label></div>
          <button class="pri" style="width:100%" onclick="M.commitQuick()">${m.editId ? 'Update entry' : 'Add to ' + esc(m.meal)}</button>
          ${m.editId ? `<button class="bad ghost" style="width:100%;margin-top:6px" onclick="M.delEntry('${m.editId}')">Delete entry</button>` : ''}`;
      }
      return `<div class="modal" onclick="if(event.target===this)M.closeModal()"><div class="sheet">${body}</div></div>`;
    }

    if (m.type === 'checkin') {
      const ci = C.weeklyCheckIn(S.profile, S.goal, S.weights, S.logs, FOOD, S.plan, coachOpts());
      const sign = ci.diffKcal > 0 ? '+' : '';
      return `<div class="modal" onclick="if(event.target===this)M.closeModal()"><div class="sheet">
        <div class="row" style="margin-bottom:10px"><b class="sp" style="font-size:19px">Weekly Check-In</b><span class="chip sel num">TDEE ${ci.exp.tdee}</span></div>
        <p class="sm">${esc(ci.reason)}</p>
        <div class="card hero">
          <div class="row" style="margin-bottom:10px"><span class="xs mut">Proposed daily target</span><span class="sp"></span><span class="badge ${ci.diffKcal > 0 ? 'up' : ci.diffKcal < 0 ? 'dl' : 'hd'} num">${ci.diffKcal === 0 ? 'No change' : sign + ci.diffKcal + ' kcal'}</span></div>
          <div class="num" style="font-size:28px;font-weight:700;margin-bottom:10px">${ci.proposed.kcal} <span class="sm mut">kcal (was ${ci.prevKcal})</span></div>
          <div class="g3">
            <div class="kpi"><div class="k-lbl">Protein</div><div class="k-val" style="color:var(--p-col)">${ci.proposed.p}g</div></div>
            <div class="kpi"><div class="k-lbl">Carbs</div><div class="k-val" style="color:var(--c-col)">${ci.proposed.c}g</div></div>
            <div class="kpi"><div class="k-lbl">Fat</div><div class="k-val" style="color:var(--f-col)">${ci.proposed.f}g</div></div>
          </div>
        </div>
        <div class="g2"><button onclick="M.keepCheckIn()">Keep current</button><button class="pri" onclick="M.applyCheckIn()">Apply update</button></div>
      </div></div>`;
    }

    if (m.type === 'weigh') {
      const w = m.entry;
      return `<div class="modal" onclick="if(event.target===this)M.closeModal()"><div class="sheet">
        <b style="font-size:19px;display:block;margin-bottom:12px">${m.id ? 'Edit' : 'Log'} weigh-in &amp; body comp</b>
        <div class="g2" style="margin-bottom:10px">
          <label class="xs mut">Date<input id="w_date" type="date" value="${esc(w.date)}"></label>
          <label class="xs mut">Weight (${uW()})<input id="w_wt" type="number" step="any" inputmode="decimal" value="${w.weightDisp}"></label>
        </div>
        <div class="g3" style="margin-bottom:10px">
          <label class="xs mut">Body fat %<input id="w_bf" type="number" step="any" inputmode="decimal" placeholder="opt" value="${w.bf}"></label>
          <label class="xs mut">Waist (${uL()})<input id="w_waist" type="number" step="any" inputmode="decimal" value="${w.waist}"></label>
          <label class="xs mut">Neck (${uL()})<input id="w_neck" type="number" step="any" inputmode="decimal" value="${w.neck}"></label>
        </div>
        <div class="g3" style="margin-bottom:10px">
          <label class="xs mut">Chest (${uL()})<input id="w_chest" type="number" step="any" inputmode="decimal" value="${w.chest}"></label>
          <label class="xs mut">Arms (${uL()})<input id="w_arms" type="number" step="any" inputmode="decimal" value="${w.arms}"></label>
          <label class="xs mut">Hips (${uL()})<input id="w_hips" type="number" step="any" inputmode="decimal" value="${w.hips}"></label>
        </div>
        <button class="sm" style="width:100%;margin-bottom:10px" onclick="M.calcNavy()">Estimate BF% from waist &amp; neck (US Navy)</button>
        <input id="w_note" placeholder="Optional note…" value="${esc(w.note || '')}" style="margin-bottom:12px">
        <div class="g2"><button onclick="M.closeModal()">Cancel</button><button class="pri" onclick="M.saveWeigh()">Save</button></div>
      </div></div>`;
    }

    if (m.type === 'foodEdit') {
      const f = m.food;
      return `<div class="modal" onclick="if(event.target===this)M.closeModal()"><div class="sheet">
        <b style="font-size:19px;display:block;margin-bottom:10px">${m.id ? 'Edit' : 'New'} food (per 100g)</b>
        ${m.id ? '<div class="xs mut" style="margin:-4px 0 10px">Edits apply to future logs only — past entries keep the values they were logged with.</div>' : ''}
        <input id="fe_name" placeholder="Food name" value="${esc(f.name)}" style="margin-bottom:8px">
        <div class="g3" style="margin-bottom:8px">
          <label class="xs mut">Category<select id="fe_cat">${C.CATS.map(c => `<option ${c === f.cat ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
          <label class="xs mut">Serving label<input id="fe_sl" value="${esc(f.srvLabel)}"></label>
          <label class="xs mut">Serving (g)<input id="fe_sg" type="number" step="any" value="${f.srvG}"></label>
        </div>
        <div class="g4" style="margin-bottom:8px">
          <label class="xs mut">Kcal<input id="fe_kcal" type="number" step="any" value="${f.kcal}"></label>
          <label class="xs mut">Prot<input id="fe_p" type="number" step="any" value="${f.p}"></label>
          <label class="xs mut">Carb<input id="fe_c" type="number" step="any" value="${f.c}"></label>
          <label class="xs mut">Fat<input id="fe_f" type="number" step="any" value="${f.f}"></label>
        </div>
        <div class="g3" style="margin-bottom:12px">
          <label class="xs mut">Fiber (g)<input id="fe_fib" type="number" step="any" value="${f.fiber}"></label>
          <label class="xs mut">Sodium (mg)<input id="fe_na" type="number" step="any" value="${f.na}"></label>
          <label class="xs mut">Potassium (mg)<input id="fe_k" type="number" step="any" value="${f.k}"></label>
        </div>
        <div class="g3" style="margin:-4px 0 12px">
          <label class="xs mut">Calcium (mg)<input id="fe_ca" type="number" step="any" value="${f.ca || 0}"></label>
          <label class="xs mut">Iron (mg)<input id="fe_fe" type="number" step="any" value="${f.fe || 0}"></label>
          <label class="xs mut">Vitamin D (mcg)<input id="fe_vd" type="number" step="any" value="${f.vitd || 0}"></label>
        </div>
        <div class="g2">${m.id ? '<button class="bad" onclick="M.delFood()">Delete</button>' : '<button onclick="M.closeModal()">Cancel</button>'}<button class="pri" onclick="M.saveFood()">Save</button></div>
      </div></div>`;
    }

    if (m.type === 'recipe') {
      const rc = m.rc, tot = C.recipeTotals(rc, FOOD).perServing;
      return `<div class="modal" onclick="if(event.target===this)M.closeModal()"><div class="sheet">
        <b style="font-size:19px;display:block;margin-bottom:10px">${m.id ? 'Edit' : 'New'} saved meal</b>
        <div class="g2" style="margin-bottom:10px">
          <label class="xs mut">Meal name<input value="${esc(rc.name)}" placeholder="e.g. Post-Workout Bowl" oninput="M.rcField('name',this.value)"></label>
          <label class="xs mut">Servings<input type="number" min="1" value="${rc.servings}" oninput="M.rcField('servings',Math.max(1,+this.value||1))"></label>
        </div>
        <div id="rc_tot" class="xs mut num" style="margin-bottom:10px">${rcTotHTML(rc)}</div>
        <div class="card" style="padding:8px 12px">
          ${rc.items.map((it, idx) => {
            const f = FOOD[it.foodId];
            return `<div class="row" style="padding:6px 0;border-bottom:1px solid var(--line)"><span class="sp sm">${esc(f ? f.name : '?')}</span><input type="number" style="width:74px;min-height:34px;padding:4px 6px;text-align:center" value="${it.grams}" oninput="M.rcGrams(${idx},this.value)"><span class="xs mut">g</span><button class="ico ghost bad" onclick="M.rcDelItem(${idx})">✕</button></div>`;
          }).join('') || '<div class="mut xs" style="padding:8px 0">Add ingredients below</div>'}
          <input id="rc_q" placeholder="Search foods to add…" value="${esc(m.rq || '')}" style="margin-top:8px" oninput="M.rcQ(this.value)">
          <div id="rc_hits">${rcHitsHTML()}</div>
        </div>
        <div class="g2" style="margin-top:12px">${m.id ? '<button class="bad" onclick="M.delRecipe()">Delete</button>' : '<button onclick="M.closeModal()">Cancel</button>'}<button class="pri" onclick="M.saveRecipe()">Save meal</button></div>
      </div></div>`;
    }

    if (m.type === 'mealmenu') {
      const items = (S.logs[ui.date] || []).filter(e => e.meal === m.meal), n = items.length, cl = ui.clip, t = C.dayTotals(items, FOOD);
      const mi = (icon, label, sub, act, o) => `<button class="mi ${(o && o.cls) || ''}" ${o && o.off ? 'disabled' : ''} onclick="${act}"><span class="mi-ic">${icon}</span><span class="sp" style="text-align:left">${label}<span class="xs mut" style="display:block;font-weight:400;margin-top:1px">${sub}</span></span></button>`;
      const clipWhat = cl ? `${esc(cl.meal)} · ${esc(cl.dk === ui.date ? 'this day' : dstr(cl.dk))} · ${cl.items.length} item${cl.items.length === 1 ? '' : 's'}` : '';
      return `<div class="modal" onclick="if(event.target===this)M.closeModal()"><div class="sheet"><div class="xs mut" style="text-transform:uppercase;letter-spacing:.08em;margin:0 2px 2px">${esc(dayLabel(ui.date))}</div>
        <div class="row" style="margin:0 2px 10px"><b class="sp" style="font-size:17px">${esc(m.meal)}</b>${n ? `<span class="xs mut num">${n} item${n === 1 ? '' : 's'} · ${r0(t.kcal)} kcal</span>` : ''}</div>
        <div class="menu">
          ${mi(ICONS.copy, 'Copy meal', n ? 'Then open ⋯ on any meal, any day, and paste' : 'Nothing logged here yet', `M.mealCopy(${js(m.meal)})`, { off: !n })}
          ${mi(ICONS.paste, cl ? 'Paste here' : 'Paste', cl ? clipWhat : 'Copy a meal first', `M.mealPaste(${js(m.meal)})`, { off: !cl })}
          ${mi(ICONS.send, 'Copy to another day…', n ? 'Pick a date and meal to send it to' : 'Nothing logged here yet', `M.mealToAsk(${js(m.meal)})`, { off: !n })}
          ${mi(ICONS.fetch, 'Copy from another day…', 'Bring meals from a past day into ' + esc(m.meal), `M.openCopy(${js(m.meal)})`, { off: !copySources(ui.date).length })}
          ${mi(ICONS.trash, 'Clear meal', n ? `Delete the ${n} item${n === 1 ? '' : 's'} in ${esc(m.meal)}` : 'Already empty', `M.mealClear(${js(m.meal)})`, { off: !n, cls: 'bad' })}
        </div><button class="ghost" style="width:100%;margin-top:8px" onclick="M.closeModal()">Cancel</button></div></div>`;
    }
    if (m.type === 'mealto') {
      const items = (S.logs[ui.date] || []).filter(e => e.meal === m.meal), quick = [[1, 'Tomorrow'], [-1, 'Yesterday'], [7, 'Next week']];
      const there = (S.logs[m.dk] || []).filter(e => e.meal === m.into).length;
      return `<div class="modal" onclick="if(event.target===this)M.closeModal()"><div class="sheet">
        <div class="row" style="margin-bottom:10px"><b class="sp" style="font-size:17px">Copy ${esc(m.meal)} to…</b><button class="sm ghost" onclick="M.closeModal()">Close</button></div>
        <div class="chips" style="margin-bottom:10px">${quick.map(([d, l]) => { const k = C.addDays(ui.date, d); return `<button class="chip ${m.dk === k ? 'sel' : ''}" onclick="M.mealToF('dk','${k}')">${l}</button>`; }).join('')}</div>
        <div class="g2"><label class="xs mut">Date<input type="date" value="${esc(m.dk)}" onchange="M.mealToF('dk',this.value)"></label>
        <label class="xs mut">Meal<select onchange="M.mealToF('into',this.value)">${mealOpts(m.into)}</select></label></div>
        <div class="xs mut num" style="margin-top:10px">${items.length} item${items.length === 1 ? '' : 's'} → ${esc(m.into)} on ${esc(dayLabel(m.dk))}${there ? ` (adds to the ${there} already there)` : ''}</div>
        <button class="pri" style="width:100%;margin-top:12px" onclick="M.mealToGo()">Copy ${items.length} item${items.length === 1 ? '' : 's'}</button></div></div>`;
    }
    if (m.type === 'copy') {
      const src = S.logs[m.src] || [], into = m.into || '';
      const srcMeals = dayMeals(src).filter(x => src.some(e => e.meal === x));
      const chosen = src.filter(e => m.sel[e.meal] !== false);
      const chips = copySources(ui.date).slice(0, 10).map(dk => `<button class="chip ${dk === m.src ? 'sel' : ''}" onclick="M.copyF('src','${dk}')">${esc(shortDay(dk))}</button>`).join('');
      return `<div class="modal" onclick="if(event.target===this)M.closeModal()"><div class="sheet">
        <div class="row" style="margin-bottom:10px"><b class="sp" style="font-size:17px">Copy to ${esc(dayLabel(ui.date))}</b><button class="sm ghost" onclick="M.closeModal()">Close</button></div>
        <div class="xs mut" style="margin-bottom:6px">From</div>
        <div class="chips hscroll" style="margin-bottom:8px">${chips}</div>
        <label class="xs mut">Or pick a date<input type="date" value="${esc(m.src)}" max="${C.dateKey()}" onchange="M.copyF('src',this.value)"></label>
        <div class="card" style="padding:4px 15px;margin-top:12px">${srcMeals.length ? srcMeals.map(x => {
          const it = src.filter(e => e.meal === x), t = C.dayTotals(it, FOOD), on = m.sel[x] !== false;
          return `<label class="li" style="cursor:pointer"><input type="checkbox" ${on ? 'checked' : ''} onchange="M.copyMeal(${js(x)},this.checked)"><div class="sp"><b class="sm">${esc(x)}</b><div class="xs mut num">${it.length} item${it.length === 1 ? '' : 's'} · ${r0(t.kcal)} kcal · ${esc(it.map(e => C.entryName(e, FOOD)).slice(0, 3).join(', '))}${it.length > 3 ? '…' : ''}</div></div></label>`;
        }).join('') : `<div class="mut sm" style="padding:12px 0">Nothing logged on ${esc(dstr(m.src))}.</div>`}</div>
        <label class="xs mut">Into<select onchange="M.copyF('into',this.value)"><option value="" ${!into ? 'selected' : ''}>Same meals</option>${meals().map(x => `<option value="${esc(x)}" ${x === into ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
        <button class="pri" style="width:100%;margin-top:12px" ${chosen.length ? '' : 'disabled'} onclick="M.copyGo()">Copy ${chosen.length} item${chosen.length === 1 ? '' : 's'}</button>
      </div></div>`;
    }

    if (m.type === 'pfood') { // planner: add or swap a food in a meal
      const q = (m.q || '').toLowerCase().trim();
      const list = visibleFoods().filter(f => (!m.role || C.foodRole(f) === m.role) && (!q || f.name.toLowerCase().includes(q)))
        .sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || (q ? (a.name.toLowerCase().startsWith(q) ? 0 : 1) - (b.name.toLowerCase().startsWith(q) ? 0 : 1) : 0)).slice(0, 60);
      return `<div class="modal" onclick="if(event.target===this)M.closeModal()"><div class="sheet">
        <div class="row" style="margin-bottom:10px"><b class="sp" style="font-size:17px">${m.idx == null ? 'Add to' : 'Swap in'} ${esc(m.meal)}</b><button class="sm ghost" onclick="M.closeModal()">Close</button></div>
        <input id="pf_q" placeholder="Search your foods…" value="${esc(m.q || '')}" oninput="M.pfQ(this.value)" style="margin-bottom:8px">
        <div class="chips" style="margin-bottom:8px">${[['', 'All'], ['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fats']].map(([k, l]) => `<button class="chip ${(m.role || '') === k ? 'sel' : ''}" onclick="M.pfRole('${k}')">${l}</button>`).join('')}</div>
        <div id="pf_list">${pfListHTML(list)}</div>
        <div class="xs dim" style="margin-top:8px">Only your library is listed. Foods you find or scan on the Log tab are saved here automatically.</div>
      </div></div>`;
    }
    return '';
  }
  function pfListHTML(list) {
    return list.map(f => `<div class="li" onclick="M.pfPick('${f.id}')"><div class="sp"><div class="sm">${f.fav ? '<span class="fav">★</span> ' : ''}${esc(f.name)}</div><div class="xs mut num">per 100 g: ${r0(f.kcal)} kcal · P ${r1(f.p)} · C ${r1(f.c)} · F ${r1(f.f)}</div></div></div>`).join('') || '<div class="mut sm" style="padding:12px 0">No matching foods.</div>';
  }
  function copySources(dk) { return Object.keys(S.logs).filter(k => k !== dk && (S.logs[k] || []).length).sort((a, b) => (a < dk) === (b < dk) ? b.localeCompare(a) : (a < dk ? -1 : 1)); }
  const shortDay = (dk) => dk === C.addDays(ui.date, -1) ? (ui.date === C.dateKey() ? 'Yesterday' : 'Day before') : new Date(C.parseDateKey(dk)).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

  const rcTotHTML = (rc) => { const t = C.recipeTotals(rc, FOOD).perServing; return `Per serving: <b style="color:var(--tx)">${r0(t.kcal)} kcal</b> · P ${r0(t.p)}g · C ${r0(t.c)}g · F ${r0(t.f)}g`; };
  function rcHitsHTML() {
    const q = ((ui.modal && ui.modal.rq) || '').toLowerCase().trim();
    if (!q) return '<div class="xs dim" style="padding:6px 2px">Type to find an ingredient</div>';
    const hits = visibleFoods().filter(f => f.name.toLowerCase().includes(q)).slice(0, 12);
    return hits.map(f => `<div class="li" onclick="M.rcAddItem('${f.id}')"><div class="sp sm">${esc(f.name)}</div><span class="xs mut">${f.srvG}g</span><span class="chip sel">+</span></div>`).join('') || '<div class="xs mut" style="padding:6px 2px">No local match — add it via the Log tab search or Data → + Food.</div>';
  }

  function foodRow(f) {
    const n = C.foodNutrients(f, f.srvG), m = ui.modal, multi = m && m.type === 'add' && !m.editId, on = multi && selIdx(f.id) >= 0;
    return `<div class="li${on ? ' li-on' : ''}" data-fid="${f.id}" onclick="M.pickFood('${f.id}')"><div class="sp"><div class="sm">${f.fav ? '<span class="fav">★</span> ' : ''}${esc(f.name)}</div><div class="xs mut num">${esc(f.srvLabel)} · P ${r0(n.p)} · C ${r0(n.c)} · F ${r0(n.f)}</div></div><b class="sm num">${r0(n.kcal)}</b>${multi ? selBtn(on, `M.selToggle('${f.id}')`) : ''}</div>`;
  }
  // ---------- multi-select: tick several foods, set amounts on one screen, log them together ----------
  const selOf = () => (ui.modal && ui.modal.sel) || [];
  const selIdx = (id) => selOf().findIndex(x => x.id === id);
  const selBtn = (on, act) => `<button class="msel${on ? ' on' : ''}" aria-label="${on ? 'Unselect' : 'Select'}" onclick="event.stopPropagation();${act}">${on ? '✓' : '+'}</button>`;
  const selGrams = (x) => { const f = FOOD[x.id]; return f ? (x.unitMode === 'g' ? x.qty : x.qty * f.srvG) : 0; };
  function selTotals() {
    const t = { kcal: 0, p: 0, c: 0, f: 0 };
    selOf().forEach(x => { const f = FOOD[x.id]; if (!f) return; const n = C.foodNutrients(f, selGrams(x)); t.kcal += n.kcal; t.p += n.p; t.c += n.c; t.f += n.f; });
    return t;
  }
  const PLATE = ['on the plate', 'in the cart', 'lined up', 'ready to log'];
  function selBarHTML() {
    const sel = selOf(); if (!sel.length) return '';
    const t = selTotals();
    return `<div class="msel-bar"><div class="sp"><b class="sm num">${sel.length} food${sel.length === 1 ? '' : 's'} ${PLATE[(sel.length - 1) % PLATE.length]}</b><div class="xs mut num">${r0(t.kcal)} kcal · P ${r0(t.p)} · C ${r0(t.c)} · F ${r0(t.f)}</div></div>
      <button class="sm ghost" onclick="M.selClear()">Clear</button><button class="pri sm" onclick="M.selReview()">Review ›</button></div>`;
  }
  function selReviewHTML() {
    const m = ui.modal, sel = selOf(), t = selTotals();
    let h = `<div class="row" style="margin-bottom:10px"><button class="sm ghost" style="padding-left:4px" onclick="M.selBack()">‹ Keep picking</button><span class="sp"></span><button class="sm ghost" onclick="M.closeModal()">Close</button></div>
      <h1 style="font-size:20px;margin-bottom:10px">${sel.length} food${sel.length === 1 ? '' : 's'} for ${esc(m.meal)}</h1>`;
    h += sel.map((x, k) => {
      const f = FOOD[x.id]; if (!f) return '';
      const n = C.foodNutrients(f, selGrams(x));
      return `<div class="msel-row"><div class="row"><b class="sp sm">${esc(f.name)}</b><button class="ico ghost bad" aria-label="Remove" onclick="M.selRemove(${k})">✕</button></div>
        <div class="row" style="gap:8px;margin-top:6px"><input type="number" step="any" inputmode="decimal" value="${x.qty}" style="width:84px" onfocus="Shell.fzIn(this)" onblur="Shell.fzOut(this)" oninput="M.selQty(${k},this.value)">
        <select style="flex:1" onchange="M.selUnit(${k},this.value)"><option value="srv" ${x.unitMode !== 'g' ? 'selected' : ''}>× ${esc(f.srvLabel)}${String(f.srvLabel).includes(f.srvG + 'g') || String(f.srvLabel).includes(f.srvG + ' g') ? '' : ' (' + f.srvG + 'g)'}</option><option value="g" ${x.unitMode === 'g' ? 'selected' : ''}>grams</option></select></div>
        <div class="xs mut num" id="msn_${k}" style="margin-top:6px">${selLine(n)}</div></div>`;
    }).join('');
    h += `<div class="g4" id="ms_tot" style="margin:12px 0">${selKpis(t)}</div>
      <label class="xs mut">Log to<select onchange="M.setMeal(this.value);Shell.render()">${mealOpts(m.meal)}</select></label>
      <div class="msel-bar msel-go"><button class="pri" style="flex:1" onclick="M.selCommit()">Add ${sel.length} food${sel.length === 1 ? '' : 's'} to ${esc(m.meal)}</button></div>`;
    return h;
  }
  const selLine = (n) => `${r0(n.kcal)} kcal · P ${r1(n.p)} · C ${r1(n.c)} · F ${r1(n.f)}`;
  const selKpis = (t) => `<div class="kpi"><div class="k-lbl">Kcal</div><div class="k-val">${r0(t.kcal)}</div></div><div class="kpi"><div class="k-lbl">Prot</div><div class="k-val" style="color:var(--p-col)">${r0(t.p)}g</div></div><div class="kpi"><div class="k-lbl">Carb</div><div class="k-val" style="color:var(--c-col)">${r0(t.c)}g</div></div><div class="kpi"><div class="k-lbl">Fat</div><div class="k-val" style="color:var(--f-col)">${r0(t.f)}g</div></div>`;
  /** refresh one food row and the selection bar without re-rendering (keeps the keyboard and scroll) */
  function selRefresh(id) {
    const f = FOOD[id]; document.querySelectorAll(`#fl .li[data-fid="${id}"]`).forEach(el => { if (f) el.outerHTML = foodRow(f); });
    const ol = document.querySelectorAll('#fl .li[data-oidx]'); ol.forEach(el => { const k = +el.dataset.oidx, o = ui.modal.online && ui.modal.online[k]; if (o) el.outerHTML = onlineRow(o, k); });
    const b = $('#msel_wrap'); if (b) b.innerHTML = selBarHTML(); else render();
  }
  function foodPickList() {
    const m = ui.modal, q = (m.q || '').toLowerCase().trim();
    // Empty search: Favorites → Recent → Frequent → everything else (deduped)
    if (!q && !m.cat) {
      const rf = C.recentFoods(S.logs);
      const ok = (f) => f && !f.hidden;
      const used = new Set();
      const sec = (title, list) => {
        list = list.filter(f => ok(f) && !used.has(f.id));
        list.forEach(f => used.add(f.id));
        return list.length ? `<div class="sec-h">${title}</div>` + list.map(foodRow).join('') : '';
      };
      const out = sec('★ Favorites', visibleFoods().filter(f => f.fav))
        + sec('Recent', rf.recent.map(id => FOOD[id]))
        + sec('Frequent', rf.frequent.map(id => FOOD[id]));
      return out + sec(out ? 'All foods' : 'Foods', visibleFoods().slice(0, 40));
    }
    if (!FS) { // search module missing (shouldn't happen): plain substring match
      return visibleFoods().filter(f => (!m.cat || f.cat === m.cat) && f.name.toLowerCase().includes(q)).slice(0, 45).map(foodRow).join('')
        || '<div class="mut sm" style="padding:12px 0">No match.</div>';
    }
    const qq = (m.q || '').trim();
    let local = qq ? FS.search(localIndex(), qq, { limit: 25, min: 0 }).map(h => h.f) : visibleFoods().slice(0, 60);
    if (m.cat) local = local.filter(f => f.cat === m.cat);
    if (!qq) return local.map(foodRow).join('') || '<div class="mut sm" style="padding:12px 0">No foods in this category yet.</div>';
    const shown = (id) => FOOD[id] && !FOOD[id].hidden; // already in the library → it's listed under "Your foods"
    const cat = m.cat ? [] : FS.search(catalogIndex(), qq, { limit: 40 }).map(h => h.f).filter(f => !shown(f.id));
    const seen = new Set(cat.map(f => f.id));
    const remote = m.remoteQ === qq ? (m.remote || []).filter(f => !shown(f.id) && !seen.has(f.id)) : [];
    m.online = cat.concat(remote); // rows below index into this
    let h = '';
    if (local.length) h += `<div class="sec-h">Your foods</div>` + local.map(foodRow).join('');
    if (cat.length) h += `<div class="sec-h">Restaurants &amp; common foods</div>` + cat.map((f, i) => onlineRow(f, i)).join('');
    if (!m.cat) {
      if (m.loading && m.remoteQ === qq) h += '<div class="mut sm" style="padding:14px 0;text-align:center">Searching Open Food Facts…</div>';
      else if (m.remoteQ === qq) {
        if (remote.length) h += `<div class="sec-h">Packaged foods · Open Food Facts</div>` + remote.map((f, i) => onlineRow(f, cat.length + i)).join('');
        else if (m.err) h += `<div class="card notice sm" style="color:var(--warn);margin-top:8px">${esc(m.err)}</div>`;
      } else h += `<div class="li" onclick="M.runOnlineSearch()"><div class="sp"><div class="sm">Search packaged foods for “${esc(qq)}”</div><div class="xs mut">Open Food Facts · free, no key</div></div><span class="chev">›</span></div>`;
    }
    if (!local.length && !cat.length && !remote.length && CATALOG.loading) h = '<div class="mut sm" style="padding:12px 0">Loading food catalog…</div>' + h;
    else if (!local.length && !cat.length && !(m.remoteQ === qq)) h = `<div class="mut sm" style="padding:10px 0 4px">No match in your foods or the built-in catalog.</div>` + h;
    if (cat.length || remote.length) h += `<div class="xs dim" style="padding:12px 2px 4px">Food data: chain nutrition pages, <a href="https://www.opennutrition.app" target="_blank" rel="noopener" onclick="if(window.Native){Native.open(this.href);return false}">OpenNutrition</a> (ODbL), USDA FoodData Central, Open Food Facts contributors.</div>`;
    return h;
  }
  function refreshPick() { if ($('#fl')) $('#fl').innerHTML = foodPickList(); else render(); }

  const SRC_CLS = { USDA: 'usda', OpenNutrition: 'on', Menu: 'menu' };
  /** a catalog or online result, shown per serving like your own foods; picking or ticking it saves it to the library */
  function onlineRow(f, idx) {
    const m = ui.modal, multi = m && m.type === 'add' && !m.editId, lid = m && m.olid && m.olid[f.id], on = multi && !!lid && selIdx(lid) >= 0;
    const n = C.foodNutrients(f, f.srvG);
    const tag = f.source === 'Menu' ? (f.brand || 'Menu') : f.source;
    return `<div class="li${on ? ' li-on' : ''}" data-oidx="${idx}" onclick="M.pickOnline(${idx})"><div class="sp"><div class="sm">${esc(f.brand ? f.name.replace(' (' + f.brand + ')', '') : f.name)}</div><div class="xs mut num">${esc(f.srvLabel)}${/^\d+ ?g$/.test(f.srvLabel || '') ? '' : ` (${f.srvG} g)`} · P ${r0(n.p)} · C ${r0(n.c)} · F ${r0(n.f)}</div></div><span class="src-tag ${SRC_CLS[f.source] || ''}">${esc(tag)}</span><b class="sm num">${r0(n.kcal)}</b>${multi ? selBtn(on, `M.selOnline(${idx})`) : ''}</div>`;
  }

  // ---------- render (the shell draws the page; this module supplies its views) ----------
  function render() { Shell.render(); }
  const VIEWS = { log: () => viewLog(), meals: () => viewPlanner(), plan: () => viewPlan(), body: () => viewBody() };
  // log/plan sit under the Food tab, body under the Body tab
  function setTab(t) { ui.splitOpen = false; ui.tab = VIEWS[t] ? t : 'log'; Shell.focus(ui.tab === 'body' ? 'body' : 'food'); }

  window.mui_toggleMicros = () => { ui.microsOpen = !ui.microsOpen; render(); };
  window.mui_foodQ = (v) => { ui.foodQ = v; const el = $('#lib_list'); if (el) el.innerHTML = libListHTML(!el.style.maxHeight); else render(); }; // keep keyboard up
  window.mui_foodCat = (c) => { ui.foodCat = c; render(); };

  /** Manual-target form values, starting from a plan (or sensible numbers when there's none) */
  function manFrom(p) {
    p = p || {}; const kcal = r0(p.kcal || 2200), pr = r0(p.p || 160), f = r0(p.f || 70);
    return { kcal, p: pr, c: r0(p.c != null ? p.c : Math.max(0, (kcal - pr * 4 - f * 9) / 4)), f, fiber: r0(p.fiber || 30) };
  }
  /** Copy entries into the open Log day: same meal, or all into `into`. New ids; nutrients stay frozen. */
  /** Add copies of entries to a day and meal: new ids, nutrients stay frozen as logged. */
  function pasteInto(dk, meal, list) {
    S.logs[dk] = (S.logs[dk] || []).concat(list.map(e => Object.assign(clone(e), { id: C.uid(), meal })));
    save();
  }
  function copyEntries(list, into) {
    if (!list.length) { toast('Nothing to copy'); return; }
    S.logs[ui.date] = (S.logs[ui.date] || []).concat(list.map(e => Object.assign(clone(e), { id: C.uid() }, into ? { meal: into } : {})));
    save(); ui.modal = null; toast(`Copied ${list.length} item${list.length === 1 ? '' : 's'}`); render();
  }
  /** Rename a meal everywhere: every logged entry, the planner template and its custom share. */
  function renameMeal(from, to) {
    for (const dk in S.logs) for (const e of S.logs[dk] || []) if (e.meal === from) e.meal = to;
    if (S.mealPlan[from]) { S.mealPlan[to] = (S.mealPlan[to] || []).concat(S.mealPlan[from]); delete S.mealPlan[from]; }
    for (const dk in S.mealDone) if (S.mealDone[dk][from]) { S.mealDone[dk][to] = true; delete S.mealDone[dk][from]; }
    const pct = S.settings.split.pct; if (from in pct) { pct[to] = (+pct[to] || 0) + (+pct[from] || 0); delete pct[from]; }
    const mp = S.settings.split.mp || {}; if (mp[from]) { if (!mp[to]) mp[to] = mp[from]; delete mp[from]; }
    const mg = S.settings.split.mg || {}; if (mg[from]) { if (!mg[to]) mg[to] = mg[from]; delete mg[from]; }
  }

  // ---------- actions ----------
  const M = window.M = {
    go(t) { stopScanner(); ui.modal = null; ui.wiz = null; if (t === 'data') { Shell.go('more'); return; } ui.tab = VIEWS[t] ? t : 'log'; Shell.go(ui.tab === 'body' ? 'body' : 'food'); },
    logToday() { ui.date = C.dateKey(); ui.tab = 'log'; Shell.go('food'); },
    reRender: render,
    shiftDay(d) { ui.date = C.addDays(ui.date, d); render(); },
    toggleRem() { S.settings.showRemaining = !S.settings.showRemaining; save(); render(); },
    addWater(dir) { S.water[ui.date] = Math.max(0, r2((S.water[ui.date] || 0) + dir * waterStep())); save(); render(); },
    setDayType(dk, v) {
      if (v) S.dayType[dk] = v; else delete S.dayType[dk];
      // an explicit change to a finished day re-locks it with that day's own plan, not today's
      if (dk < C.dateKey()) { delete S.dayTgt[dk]; if ((S.logs[dk] || []).length) { const p = computeDayPlan(dk); if (p) S.dayTgt[dk] = slimPlan(p); } }
      save(); render();
    },
    cycleSet(k, v) {
      let on = !!S.settings.cycle, shift = S.settings.cycleShift;
      if (k === 'on') on = !!v;
      else { const n = Math.round(+v); if (!(n >= 0 && n <= 1000)) { toast('Enter 0–1000 kcal'); render(); return; } shift = n; }
      freezePast(); // past days keep the split they had
      S.settings.cycle = on; S.settings.cycleShift = shift;
      if (S.plan) S.planHist = C.recordPlan(S.planHist, C.dateKey(), S.plan, cycleNow());
      save(); render();
    },
    dayMeta(v) { if (v) S.dayMeta[ui.date] = v; else delete S.dayMeta[ui.date]; save(); render(); },
    setMeal(v) { if (ui.modal) ui.modal.meal = v; },
    toggleFav(id) { const f = FOOD[id]; if (!f) return; f.fav = !f.fav; save(); render(); },
    copyYesterday() {
      const yk = C.addDays(ui.date, -1), prev = S.logs[yk] || [];
      if (!prev.length) { toast('Nothing logged yesterday'); return; }
      copyEntries(prev, '');
    },
    // --- Copy meals from any other day (into: a meal to put everything in, from a meal's ⋯ menu)
    openCopy(into) {
      const src = copySources(ui.date)[0]; if (!src) { toast('No other days logged yet'); return; }
      ui.modal = { type: 'copy', src, sel: {}, into: into || '' }; render();
    },
    // --- per-meal ⋯ menu: an in-app clipboard for meals, plus copy to / from other days
    mealMenu(meal) { ui.modal = { type: 'mealmenu', meal }; render(); },
    mealCopy(meal) {
      const items = (S.logs[ui.date] || []).filter(e => e.meal === meal); if (!items.length) return;
      ui.clip = { dk: ui.date, meal, items: clone(items) }; ui.modal = null; render();
      toast(`Copied ${meal}: ⋯ → Paste on any meal`);
    },
    mealPaste(meal) {
      const cl = ui.clip; if (!cl) return;
      pasteInto(ui.date, meal, cl.items); ui.modal = null; render();
      toast(`Pasted ${cl.items.length} item${cl.items.length === 1 ? '' : 's'} into ${meal}`);
    },
    mealToAsk(meal) { ui.modal = { type: 'mealto', meal, dk: C.addDays(ui.date, 1), into: meal }; render(); },
    mealToF(k, v) { if (!ui.modal || !v) return; ui.modal[k] = v; render(); },
    mealToGo() {
      const m = ui.modal, items = (S.logs[ui.date] || []).filter(e => e.meal === m.meal); if (!items.length) return;
      if (m.dk === ui.date && m.into === m.meal && !confirm('That copies the meal onto itself (doubling it). Go ahead?')) return;
      pasteInto(m.dk, m.into, items); ui.modal = null; render();
      toast(`Copied ${m.meal} to ${m.into} · ${dstr(m.dk)}`);
    },
    mealClear(meal) {
      const n = (S.logs[ui.date] || []).filter(e => e.meal === meal).length;
      if (!n || !confirm(`Delete the ${n} item${n === 1 ? '' : 's'} in ${meal}?`)) return;
      S.logs[ui.date] = S.logs[ui.date].filter(e => e.meal !== meal); ui.modal = null; save(); render(); toast(meal + ' cleared');
    },
    copyF(k, v) { if (!ui.modal) return; if (k === 'src') { if (!v) return; ui.modal.sel = {}; } ui.modal[k] = v; render(); },
    copyMeal(meal, on) { if (!ui.modal) return; ui.modal.sel[meal] = !!on; render(); },
    copyGo() { const m = ui.modal; copyEntries((S.logs[m.src] || []).filter(e => m.sel[e.meal] !== false), m.into); },

    // --- Meal settings (More → Nutrition → Meals)
    setSex(v) { S.profile.sex = v === 'female' ? 'female' : 'male'; save(); toast('Saved'); render(); },
    mealName(i, v) {
      const ml = meals(), old = ml[i], name = String(v || '').trim().slice(0, 24);
      if (!name || name === old) { render(); return; }
      if (ml.includes(name)) { toast('There\'s already a meal called ' + name); render(); return; }
      const clash = Object.values(S.logs).some(l => (l || []).some(e => e.meal === name));
      if (clash && !confirm(`Some past entries are already filed under "${name}". Merge "${old}" into it?`)) { render(); return; }
      renameMeal(old, name); ml[i] = name; save(); render();
    },
    mealCount(d) {
      const ml = meals();
      if (d > 0 && ml.length < C.MAX_MEALS) { let n = ml.length + 1; while (ml.includes('Meal ' + n)) n++; ml.push('Meal ' + n); }
      else if (d < 0 && ml.length > 1) M.mealDel(ml.length - 1, true);
      save(); render();
    },
    mealMove(i, d) { const ml = meals(), j = i + d; if (j < 0 || j >= ml.length) return; [ml[i], ml[j]] = [ml[j], ml[i]]; save(); render(); },
    mealDel(i, quiet) {
      const ml = meals(); if (ml.length <= 1) return;
      const name = ml[i];
      if (!quiet && !confirm(`Remove "${name}" from your meals? Anything already logged to it stays on its day.`)) return;
      ml.splice(i, 1); delete S.mealPlan[name]; delete S.settings.split.pct[name]; if (S.settings.split.mp) delete S.settings.split.mp[name]; if (S.settings.split.mg) delete S.settings.split.mg[name];
      save(); render();
    },
    mealsReset() {
      if (!confirm('Go back to Breakfast, Lunch, Dinner and Snacks? Past entries keep the meal names they were logged with.')) return;
      S.settings.meals = C.MEALS.slice(); save(); render();
    },

    // --- Manual targets
    startManual() {
      setTab('plan');
      ui.wiz = { step: 'manual', mode: 'manual', direct: true, first: !S.goal, sex: S.profile.sex, man: manFrom(S.plan) };
      render(); window.scrollTo(0, 0);
    },
    manF(k, v) {
      const t = ui.wiz && ui.wiz.man; if (!t) return;
      t[k] = Math.max(0, Math.round(parseFloat(v) || 0));
      if (k === 'kcal') { t.c = Math.max(0, Math.round((t.kcal - t.p * 4 - t.f * 9) / 4)); const el = $('#mt_c'); if (el) el.value = t.c; }
      else if (k !== 'fiber') { t.kcal = r0(t.p * 4 + t.c * 4 + t.f * 9); const el = $('#mt_k'); if (el) el.value = t.kcal; }
      const n = $('#mt_note'); if (n) n.innerHTML = manNote(t);
    },
    saveManual() {
      const w = ui.wiz, t = w.man;
      if (!(t.kcal >= 800 && t.kcal <= 8000)) { toast('Calories should be between 800 and 8000'); return; }
      if (!(t.p > 0)) { toast('Enter a protein target'); return; }
      if (w.first) S.profile.sex = w.sex === 'female' ? 'female' : 'male';
      const exp = C.estimateExpenditure(S.profile, S.weights, S.logs, FOOD, coachOpts());
      setPlan({ kcal: t.kcal, p: t.p, c: t.c, f: t.f, fiber: t.fiber || 30, tdee: exp.tdee, dailyDelta: 0, rateLbWk: 0, weeksToGoal: null, etaDate: null, manual: true, updatedAt: Date.now() });
      S.goal = { mode: 'manual', startedAt: Date.now() };
      ui.wiz = null; setTab('log'); save(); toast('Targets saved'); render(); window.scrollTo(0, 0);
    },

    // --- Meal planner
    pShift(d) { ui.pdate = C.addDays(ui.pdate, d); render(); },
    /** the split matrix only shows while you're editing it */
    pSplitEdit(on) { ui.splitOpen = !!on; render(); },
    /** 'cal' | 'macro' | 'grams'. Switching starts from the current targets so nothing jumps. */
    pSplit(mode) {
      const sp = S.settings.split, ml = meals();
      if (mode === 'grams') {
        if (sp.mode !== 'grams') {
          const plan = dayPlan(ui.pdate), mt = plan ? mealTgts(plan, ml) : null;
          if (mt && !ml.every(x => sp.mg[x])) ml.forEach((x, i) => { sp.mg[x] = { p: mt[i].p, c: mt[i].c, f: mt[i].f }; });
        }
        sp.mode = 'grams';
      } else if (mode === 'macro') {
        if (sp.mode !== 'macro') {
          const plan = dayPlan(ui.pdate), mt = plan ? mealTgts(plan, ml) : ml.map(() => ({ share: 1 / ml.length }));
          if (!ml.every(x => sp.mp[x])) ml.forEach((x, i) => { const v = pc1(mt[i].share * 100); sp.mp[x] = { p: v, c: v, f: v }; });
        }
        sp.mode = 'macro';
      } else sp.mode = ml.some(x => +sp.pct[x] > 0) ? 'custom' : 'even';
      save(); render();
    },
    pPct(meal, v) {
      const sp = S.settings.split, ml = meals();
      if (sp.mode !== 'custom') { ml.forEach(x => { sp.pct[x] = pc1(100 / ml.length); }); sp.mode = 'custom'; } // even → editable numbers
      sp.pct[meal] = C.clamp(pc1(+v || 0), 0, 100); save(); render();
    },
    pMg(meal, k, v) { const mg = S.settings.split.mg; mg[meal] = Object.assign({ p: 0, c: 0, f: 0 }, mg[meal]); mg[meal][k] = C.clamp(r0(+v || 0), 0, 1000); save(); render(); },
    pMp(meal, k, v) { const mp = S.settings.split.mp; mp[meal] = Object.assign({ p: 0, c: 0, f: 0 }, mp[meal]); mp[meal][k] = C.clamp(pc1(+v || 0), 0, 100); save(); render(); },
    pEven() {
      const sp = S.settings.split, ml = meals(), v = pc1(100 / ml.length);
      if (sp.mode === 'grams') { const plan = dayPlan(ui.pdate) || {}, g = (k) => r0((+plan[k] || 0) / ml.length); ml.forEach(x => { sp.mg[x] = { p: g('p'), c: g('c'), f: g('f') }; }); }
      else if (sp.mode === 'macro') ml.forEach(x => { sp.mp[x] = { p: v, c: v, f: v }; }); else { sp.pct = {}; sp.mode = 'even'; }
      save(); render();
    },
    pFill(meal, avoid) {
      if (!avoid) { avoid = new Set(); for (const k in S.mealPlan) if (k !== meal) (S.mealPlan[k] || []).forEach(it => avoid.add(it.foodId)); }
      const s = C.suggestFoods(visibleFoods(), S.logs, meal, { avoid });
      const items = ['p', 'c', 'f'].map(r => s[r]).filter(Boolean).map(id => ({ foodId: id, grams: 0, lock: false }));
      if (!items.length) { toast('Add some foods to your library first'); return; }
      items.forEach(it => avoid.add(it.foodId));
      S.mealPlan[meal] = items; save(); render();
    },
    pFillAll() {
      const ml = meals(), empty = ml.filter(x => !(S.mealPlan[x] || []).length);
      const todo = empty.length ? empty : (confirm('Every meal already has foods. Replace them all with new picks?') ? ml : []);
      if (!todo.length) return;
      const plan = dayPlan(ui.pdate), sp = S.settings.split, mt = plan ? plannerTgts(ui.pdate, plan, ml) : [];
      const avoid = new Set(); for (const k in S.mealPlan) if (!todo.includes(k)) (S.mealPlan[k] || []).forEach(it => avoid.add(it.foodId));
      todo.forEach(x => { const t = mt[ml.indexOf(x)]; if (!t || (!t.done && t.kcal > 0)) M.pFill(x, avoid); });
    },
    pClearAll() { if (!confirm('Clear every meal in the planner?')) return; S.mealPlan = {}; save(); render(); },
    pDel(meal, idx) { (S.mealPlan[meal] || []).splice(idx, 1); save(); render(); },
    pGrams(meal, idx, v) {
      const it = (S.mealPlan[meal] || [])[idx]; if (!it) return;
      const g = parseFloat(v);
      if (v === '' || !(g >= 0)) { it.lock = false; } else { it.grams = r1(g); it.lock = true; }
      save(); render();
    },
    pLock(meal, idx) {
      const it = (S.mealPlan[meal] || [])[idx]; if (!it) return;
      if (it.lock) it.lock = false;
      else { // keep the amount it's showing now
        const plan = dayPlan(ui.pdate), ml = meals(), sp = S.settings.split;
        const t = plan ? plannerTgts(ui.pdate, plan, ml)[ml.indexOf(meal)] : null;
        it.grams = t ? plannerMeal(meal, t).grams[idx] : it.grams; it.lock = true;
      }
      save(); render();
    },
    pAdd(meal) { ui.modal = { type: 'pfood', meal, idx: null, q: '', role: '' }; render(); },
    pSwap(meal, idx) { const it = (S.mealPlan[meal] || [])[idx], f = it && FOOD[it.foodId]; ui.modal = { type: 'pfood', meal, idx, q: '', role: f ? C.foodRole(f) : '' }; render(); },
    pfQ(v) {
      const m = ui.modal; m.q = v; const q = v.toLowerCase().trim(), el = $('#pf_list'); if (!el) { render(); return; }
      el.innerHTML = pfListHTML(visibleFoods().filter(f => (!m.role || C.foodRole(f) === m.role) && (!q || f.name.toLowerCase().includes(q))).sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0)).slice(0, 60));
    },
    pfRole(r) { ui.modal.role = r; render(); },
    pfPick(id) {
      const m = ui.modal, list = S.mealPlan[m.meal] || (S.mealPlan[m.meal] = []);
      if (m.idx == null) list.push({ foodId: id, grams: 0, lock: false });
      else if (list[m.idx]) list[m.idx] = { foodId: id, grams: 0, lock: false };
      ui.modal = null; save(); render();
    },
    pLog(meal) {
      const plan = dayPlan(ui.pdate), ml = meals(), sp = S.settings.split; if (!plan) return;
      const t = plannerTgts(ui.pdate, plan, ml)[ml.indexOf(meal)], r = plannerMeal(meal, t);
      const list = S.logs[ui.pdate] || (S.logs[ui.pdate] = []); let n = 0;
      r.items.forEach((it, i) => { const g = r.grams[i], f = r.foods[i]; if (g > 0) { list.push({ id: C.uid(), meal, foodId: f.id, grams: r1(g), snap: C.snapFood(f) }); n++; } });
      if (n) (S.mealDone[ui.pdate] || (S.mealDone[ui.pdate] = {}))[meal] = true;
      save(); toast(n ? `Logged ${n} item${n === 1 ? '' : 's'} · ${meal} complete` : 'Nothing to log'); render();
    },
    /** mark a meal complete (on = true) or reopen it; dk defaults to the planner's day */
    pDone(meal, on, dk) {
      dk = dk || ui.pdate;
      if (on) (S.mealDone[dk] || (S.mealDone[dk] = {}))[meal] = true;
      else if (S.mealDone[dk]) { delete S.mealDone[dk][meal]; if (!Object.keys(S.mealDone[dk]).length) delete S.mealDone[dk]; }
      save(); render();
    },

    // --- Scanner
    openScan(meal) {
      stopScanner();
      const sel = ui.modal && ui.modal.type === 'add' && ui.modal.sel && ui.modal.sel.length ? ui.modal.sel : null;
      ui.modal = { type: 'scan', meal: meal || defaultMeal(), qrText: '', sel };
      render();
      setTimeout(startScanner, 60);
    },
    scanMeal(m) { if (ui.modal) ui.modal.meal = m; },
    async scanPhoto(el) {
      const file = el && el.files && el.files[0]; if (!file) return;
      const st = $('#scan_status'); if (st) st.textContent = 'Reading photo…';
      try {
        const code = await decodePhoto(file);
        if (code) { scanBusy = true; M.handleScan(code); }
        else if ($('#scan_status')) $('#scan_status').textContent = 'No barcode found in that photo. Get closer, fill the frame, avoid glare.';
      } catch (e) { if ($('#scan_status')) $('#scan_status').textContent = 'No barcode found in that photo. Get closer, fill the frame, avoid glare.'; }
      el.value = '';
    },
    manualScan() { const v = ($('#scan_manual')?.value || '').trim(); if (v) M.handleScan(v); },
    async handleScan(raw) {
      const meal = (ui.modal && ui.modal.meal) || defaultMeal(), sel = (ui.modal && ui.modal.sel) || null;
      // picking several: the scanned food joins the selection instead of opening on its own
      const found = (food, msg) => {
        if (sel) { if (!sel.some(x => x.id === food.id)) sel.push({ id: food.id, qty: 1, unitMode: 'srv' }); ui.modal = { type: 'add', meal, sub: 'foods', src: 'local', q: '', cat: '', sel }; toast('Added ' + food.name.slice(0, 28) + ' to your picks'); }
        else { ui.modal = { type: 'add', meal, sub: 'foods', src: 'local', picked: food.id, qty: 1, unitMode: 'srv' }; toast(msg); }
        render();
      };
      const parsed = C.parseScanPayload(raw);
      if (parsed.kind === 'empty') { scanBusy = false; return; }
      stopScanner();

      if (parsed.kind === 'food') {
        found(cacheOnlineFood(parsed.food), 'Imported food from QR'); return;
      }
      if (parsed.kind === 'barcode') {
        if ($('#scan_status')) $('#scan_status').textContent = `Looking up ${parsed.code}…`;
        const hit = await lookupBarcodeAny(parsed.code);
        if (hit && hit.food) found(hit.food, `Found in ${hit.from}`);
        else {
          const why = hit && hit.err ? `Couldn't look up ${parsed.code}: ${hit.err}` : `No match for barcode ${parsed.code}. Try searching by product name or add a custom food.`;
          toast(hit && hit.err ? 'Lookup failed' : `Barcode ${parsed.code} not found`);
          ui.modal = { type: 'add', meal, sub: 'foods', src: 'off', q: parsed.code, remoteQ: parsed.code, remote: [], online: [], err: why, sel: sel || undefined };
          render();
        }
        return;
      }
      // Plain text QR
      if (ui.modal && ui.modal.type === 'scan') {
        ui.modal.qrText = parsed.text;
        render();
      }
    },
    searchFromQR() {
      const q = ui.modal?.qrText || '', meal = ui.modal?.meal || defaultMeal();
      ui.modal = { type: 'add', meal, sub: 'foods', src: 'off', q, online: [] };
      render();
      M.runOnlineSearch();
    },

    // --- Add / Edit Food Entry
    openAdd(meal) { stopScanner(); loadCatalog(); ui.modal = { type: 'add', meal, sub: 'foods', src: 'local', q: '', cat: '', picked: null, qty: 1, unitMode: 'srv', online: [], loading: false, err: '' }; render(); },
    addSub(s) { ui.modal.sub = s; ui.modal.picked = null; ui.modal.review = false; render(); },
    setAddSrc(src) { ui.modal.src = src; ui.modal.err = ''; render(); }, // kept for old callers; search is unified now
    fq(v) { ui.modal.q = v; clearTimeout(M._fqT); M._fqT = setTimeout(() => { if (ui.modal && ui.modal.type === 'add' && $('#fl')) $('#fl').innerHTML = foodPickList(); }, 90); }, // debounced: the catalog is ~25k foods
    fcat(c) { ui.modal.cat = ui.modal.cat === c ? '' : c; render(); },
    /** Open Food Facts (keyless) for packaged foods; everything else is in the bundled catalog. */
    async runOnlineSearch() {
      const m = ui.modal; if (!m) return;
      const q = (m.q || '').trim(); if (!q) { toast('Enter a search term'); return; }
      m.loading = true; m.err = ''; m.remote = []; m.remoteQ = q; m.cat = ''; refreshPick();
      const [off] = await Promise.allSettled([searchOFF(q)]);
      if (ui.modal !== m || m.remoteQ !== q) return; // closed or searched again meanwhile
      m.remote = off.status === 'fulfilled' ? off.value : [];
      if (!m.remote.length) m.err = off.status === 'rejected' ? (off.reason && off.reason.message) || 'Online search failed (check connection)' : 'No packaged-food matches on Open Food Facts.';
      m.loading = false; refreshPick();
    },
    pickOnline(idx) {
      const f = ui.modal?.online?.[idx]; if (!f) return;
      if (selOf().length && !ui.modal.editId) { M.selOnline(idx); return; }
      const saved = cacheOnlineFood(f);
      ui.modal.picked = saved.id; ui.modal.qty = 1; ui.modal.unitMode = 'srv';
      toast('Saved to local library'); render();
    },
    pickFood(id) {
      // while picking several, a tap on the row ticks it instead of opening it
      if (selOf().length && !ui.modal.editId) { M.selToggle(id); return; }
      ui.modal.picked = id; ui.modal.qty = 1; ui.modal.unitMode = 'srv'; render();
    },
    selToggle(id) {
      const m = ui.modal; if (!m || !FOOD[id]) return; m.sel = m.sel || [];
      const k = selIdx(id); if (k >= 0) m.sel.splice(k, 1); else { m.sel.push({ id, qty: 1, unitMode: 'srv' }); if (window.Native) window.Native.tap(); }
      selRefresh(id);
    },
    selOnline(idx) {
      const f = ui.modal?.online?.[idx]; if (!f) return;
      const m = ui.modal; m.olid = m.olid || {};
      if (!m.olid[f.id]) m.olid[f.id] = cacheOnlineFood(f).id;
      M.selToggle(m.olid[f.id]);
    },
    selClear() { ui.modal.sel = []; ui.modal.review = false; render(); },
    selReview() { if (!selOf().length) return; ui.modal.review = true; render(); const sh = document.querySelector('.sheet'); if (sh) sh.scrollTop = 0; },
    selBack() { ui.modal.review = false; render(); },
    selRemove(k) { ui.modal.sel.splice(k, 1); if (!ui.modal.sel.length) ui.modal.review = false; render(); },
    selQty(k, v) {
      const x = selOf()[k], f = x && FOOD[x.id]; if (!f) return;
      x.qty = Math.max(0, parseFloat(v) || 0);
      const el = $('#msn_' + k); if (el) el.textContent = selLine(C.foodNutrients(f, selGrams(x)));
      const tt = $('#ms_tot'); if (tt) tt.innerHTML = selKpis(selTotals());
    },
    selUnit(k, u) {
      const x = selOf()[k], f = x && FOOD[x.id]; if (!f || x.unitMode === u) return;
      x.qty = u === 'g' ? r0(x.qty * f.srvG) : r1(x.qty / Math.max(1, f.srvG)); x.unitMode = u; render();
    },
    selCommit() {
      const m = ui.modal, list = S.logs[ui.date] || (S.logs[ui.date] = []); let n = 0;
      selOf().forEach(x => { const f = FOOD[x.id], g = selGrams(x); if (f && g > 0) { list.push({ id: C.uid(), meal: m.meal, foodId: f.id, grams: r1(g), snap: C.snapFood(f) }); n++; } });
      if (!n) { toast('Enter an amount > 0'); return; }
      save(); ui.modal = null; render(); toast(`Logged ${n} food${n === 1 ? '' : 's'} to ${m.meal}`);
    },
    unpickFood() { ui.modal.picked = null; render(); },
    setQty(v) {
      ui.modal.qty = Math.max(0, parseFloat(v) || 0);
      const f = FOOD[ui.modal.picked], grams = ui.modal.unitMode === 'srv' ? ui.modal.qty * f.srvG : ui.modal.qty;
      const n = C.foodNutrients(f, grams), el = $('#a_prev');
      if (el) el.innerHTML = `<div class="kpi"><div class="k-lbl">Kcal</div><div class="k-val">${r0(n.kcal)}</div></div><div class="kpi"><div class="k-lbl">Prot</div><div class="k-val" style="color:var(--p-col)">${r1(n.p)}g</div></div><div class="kpi"><div class="k-lbl">Carb</div><div class="k-val" style="color:var(--c-col)">${r1(n.c)}g</div></div><div class="kpi"><div class="k-lbl">Fat</div><div class="k-val" style="color:var(--f-col)">${r1(n.f)}g</div></div>`;
    },
    setUnitMode(u) {
      const f = FOOD[ui.modal.picked];
      ui.modal.qty = u === 'g' ? r0(ui.modal.qty * f.srvG) : r1(ui.modal.qty / Math.max(1, f.srvG));
      ui.modal.unitMode = u; render();
    },
    commitFood() {
      const m = ui.modal, f = FOOD[m.picked]; if (!f) return;
      const grams = m.unitMode === 'srv' ? m.qty * f.srvG : m.qty;
      if (!(grams > 0)) { toast('Enter an amount > 0'); return; }
      const list = S.logs[ui.date] || (S.logs[ui.date] = []);
      if (m.editId) { const ex = list.find(e => e.id === m.editId); if (ex) Object.assign(ex, { meal: m.meal, foodId: f.id, grams: r1(grams), snap: C.snapFood(f) }); }
      else list.push({ id: C.uid(), meal: m.meal, foodId: f.id, grams: r1(grams), snap: C.snapFood(f) });
      save(); ui.modal = null; render();
    },
    commitQuick() {
      const m = ui.modal, kcal = +$('#q_kcal').value || 0, p = +$('#q_p').value || 0, c = +$('#q_c').value || 0, f = +$('#q_f').value || 0, fiber = +$('#q_fib').value || 0;
      const calcKcal = kcal || r0(p * 4 + c * 4 + f * 9);
      if (!(calcKcal > 0)) { toast('Enter calories or macros'); return; }
      const name = $('#q_name').value.trim() || 'Quick Add';
      const list = S.logs[ui.date] || (S.logs[ui.date] = []);
      if (m.editId) { const ex = list.find(e => e.id === m.editId); if (ex) Object.assign(ex, { meal: m.meal, name, kcal: calcKcal, p, c, f, fiber }); }
      else list.push({ id: C.uid(), meal: m.meal, quick: true, name, kcal: calcKcal, p, c, f, fiber });
      save(); ui.modal = null; render();
    },
    editEntry(id) {
      const e = (S.logs[ui.date] || []).find(x => x.id === id); if (!e) return;
      // Entry whose food was hard-deleted in an older build: rebuild a hidden food from its snapshot
      if (!e.quick && !FOOD[e.foodId] && e.snap) { S.foods.push(Object.assign({ id: e.foodId, cat: 'Other', srvLabel: '100 g', srvG: 100, hidden: true }, e.snap)); save(); reindex(); }
      if (e.quick) ui.modal = { type: 'add', meal: e.meal, sub: 'quick', editId: id, qName: e.name, qKcal: e.kcal, qP: e.p, qC: e.c, qF: e.f, qFib: e.fiber };
      else ui.modal = { type: 'add', meal: e.meal, sub: 'foods', src: 'local', editId: id, picked: e.foodId, qty: e.grams, unitMode: 'g' };
      render();
    },
    delEntry(id) { S.logs[ui.date] = (S.logs[ui.date] || []).filter(x => x.id !== id); save(); ui.modal = null; render(); },
    logRecipe(rcId, meal) {
      const rc = S.recipes.find(r => r.id === rcId); if (!rc) return;
      const list = S.logs[ui.date] || (S.logs[ui.date] = []);
      const div = Math.max(1, rc.servings || 1);
      rc.items.forEach(it => { const f = FOOD[it.foodId]; if (f) list.push({ id: C.uid(), meal: meal || defaultMeal(), foodId: it.foodId, grams: r1(it.grams / div), snap: C.snapFood(f) }); });
      save(); ui.modal = null; toast(`Logged ${rc.name}`); render();
    },
    quickLogRecipe(rcId) { M.logRecipe(rcId, defaultMeal()); setTab('log'); render(); },

    // --- Goal Wizard & Weekly Check-In
    startWiz(editing) {
      const latestW = S.weights.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
      const baseW = latestW ? latestW.weightLb : S.profile.startWeightLb;
      const baseBf = C.latestBodyFat(S.profile, S.weights);
      const g = S.goal || {};
      setTab('plan');
      ui.wiz = {
        step: 'mode', first: !S.goal,
        mode: g.mode && g.mode !== 'manual' ? g.mode : 'lose',
        sex: S.profile.sex, age: S.profile.age, heightIn: S.profile.heightIn,
        startWeightLb: baseW, bfPct: baseBf, bfSince: S.profile.bfSince || '', logWeight: false, activity: S.profile.activity,
        targetWeightLb: g.targetWeightLb || r1(baseW * 0.92),
        ratePctWk: g.ratePctWk || 0.75,
        targetDate: g.targetDate || '',
        protTier: g.protTier || 'high',
        split: g.split || 'balanced',
      };
      render(); window.scrollTo(0, 0);
    },
    wizSet(k, v, next) {
      ui.wiz[k] = v;
      if (k === 'mode' && v === 'manual') { if (!ui.wiz.man) ui.wiz.man = manFrom(S.plan); ui.wiz.step = next; render(); window.scrollTo(0, 0); return; }
      if (k === 'mode') {
        if (v === 'lose') { ui.wiz.ratePctWk = 0.75; if (ui.wiz.targetWeightLb >= ui.wiz.startWeightLb) ui.wiz.targetWeightLb = r1(ui.wiz.startWeightLb * 0.92); }
        else if (v === 'gain') { ui.wiz.ratePctWk = 0.25; if (ui.wiz.targetWeightLb <= ui.wiz.startWeightLb) ui.wiz.targetWeightLb = r1(ui.wiz.startWeightLb * 1.06); }
        else { ui.wiz.ratePctWk = 0; ui.wiz.targetWeightLb = ui.wiz.startWeightLb; }
      }
      ui.wiz.step = next; render(); window.scrollTo(0, 0);
    },
    wizBack(to) { if (to === 'cancel') ui.wiz = null; else ui.wiz.step = to; render(); window.scrollTo(0, 0); },
    wizGo(to) { ui.wiz.step = to; render(); window.scrollTo(0, 0); },
    wizF(k, v) { ui.wiz[k] = v; if (k === 'bfPct') ui.wiz.logWeight = true; },
    wizHeight(v) { const n = parseFloat(v); if (n > 0) ui.wiz.heightIn = S.settings.unit === 'kg' ? n / C.CM_PER_IN : n; },
    wizWeight(k, v) { const n = parseFloat(v); if (n > 0) { ui.wiz[k] = C.toLb(n, S.settings.unit); if (k === 'startWeightLb') ui.wiz.logWeight = true; } },
    wizRate(v) { // live label only — a full render mid-drag would replace the slider and kill the gesture
      ui.wiz.ratePctWk = v; ui.wiz.targetDate = '';
      const l = $('#wiz_rate'); if (l) l.textContent = rateLabel(ui.wiz);
      const d = $('#wiz_date'); if (d) d.value = '';
    },
    wizDate(dk) {
      ui.wiz.targetDate = dk;
      if (dk && ui.wiz.mode !== 'maintain' && ui.wiz.targetWeightLb > 0) {
        const days = C.daysBetween(C.dateKey(), dk), diff = Math.abs(ui.wiz.targetWeightLb - ui.wiz.startWeightLb);
        if (days >= 7 && diff > 0.2) ui.wiz.ratePctWk = Math.round(C.clamp(((diff / (days / 7)) / ui.wiz.startWeightLb) * 100, 0.2, 1.25) * 100) / 100;
      }
      render();
    },
    saveWiz() {
      const w = ui.wiz, res = wizPlan(); // computed before S changes, so it matches the preview
      S.profile = res.profile;
      S.goal = { mode: w.mode, targetWeightLb: w.targetWeightLb, ratePctWk: w.ratePctWk, targetDate: w.targetDate, protTier: w.protTier, split: w.split, startedAt: Date.now() };
      S.weights = res.weights.map(x => x.id ? x : Object.assign({ id: C.uid() }, x));
      setPlan(res.plan);
      S.lastCheckIn = Date.now();
      ui.wiz = null; setTab('log'); save(); toast('Nutrition plan ready'); render(); window.scrollTo(0, 0);
    },
    openCheckIn() { if (!S.goal) { M.startWiz(); return; } if (S.goal.mode === 'manual') { M.startManual(); return; } ui.modal = { type: 'checkin' }; render(); },
    keepCheckIn() { S.lastCheckIn = Date.now(); save(); ui.modal = null; toast('Targets unchanged'); render(); },
    applyCheckIn() {
      const ci = C.weeklyCheckIn(S.profile, S.goal, S.weights, S.logs, FOOD, S.plan, coachOpts());
      setPlan(ci.proposed); S.lastCheckIn = Date.now();
      save(); ui.modal = null; toast(`Updated to ${ci.proposed.kcal} kcal/day`); render();
    },

    // --- Weigh-ins & Body Comp
    openWeigh(id) {
      const ex = id ? S.weights.find(x => x.id === id) : null;
      const last = S.weights.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
      const w = ex ? { date: ex.date, weightDisp: dispW(ex.weightLb), bf: ex.bf || '', waist: dispL(ex.waist), neck: dispL(ex.neck), chest: dispL(ex.chest), arms: dispL(ex.arms), hips: dispL(ex.hips), note: ex.note || '' }
        : { date: ui.date <= C.dateKey() ? ui.date : C.dateKey(), weightDisp: last ? dispW(last.weightLb) : dispW(S.profile.startWeightLb), bf: '', waist: dispL(last?.waist), neck: dispL(last?.neck), chest: '', arms: '', hips: dispL(last?.hips), note: '' };
      ui.modal = { type: 'weigh', id: id || null, entry: w }; render();
    },
    calcNavy() {
      const waist = C.toIn(parseFloat($('#w_waist').value) || 0, S.settings.unit);
      const neck = C.toIn(parseFloat($('#w_neck').value) || 0, S.settings.unit);
      const hip = C.toIn(parseFloat($('#w_hips').value) || 0, S.settings.unit);
      const bf = C.navyBodyFat({ sex: S.profile.sex, heightIn: S.profile.heightIn, waistIn: waist, neckIn: neck, hipIn: hip });
      if (bf == null) { toast('Enter waist & neck' + (S.profile.sex === 'female' ? ' & hips' : '')); return; }
      $('#w_bf').value = bf; toast(`Estimated ${bf}% body fat`);
    },
    saveWeigh() {
      const inch = (sel) => { const v = parseFloat($(sel).value); return v > 0 ? r2(C.toIn(v, S.settings.unit)) : ''; };
      const wt = parseFloat($('#w_wt').value);
      if (!(wt > 0)) { toast('Enter a valid weight'); return; }
      const obj = {
        id: ui.modal.id || C.uid(), date: $('#w_date').value || C.dateKey(),
        weightLb: r1(C.toLb(wt, S.settings.unit)),
        bf: $('#w_bf').value ? r1(parseFloat($('#w_bf').value)) : '',
        // tape measurements stored in inches regardless of display unit
        waist: inch('#w_waist'), neck: inch('#w_neck'), chest: inch('#w_chest'), arms: inch('#w_arms'), hips: inch('#w_hips'),
        note: $('#w_note').value.trim(),
      };
      if (ui.modal.id) { const idx = S.weights.findIndex(x => x.id === ui.modal.id); if (idx >= 0) S.weights[idx] = obj; }
      else S.weights.push(obj);
      save(); ui.modal = null; toast('Weigh-in saved'); render();
    },
    delWeigh(id) { if (confirm('Delete this weigh-in?')) { S.weights = S.weights.filter(x => x.id !== id); save(); render(); } },

    // --- Recipes / Custom Foods
    openRecipe(id) {
      const rc = id ? clone(S.recipes.find(r => r.id === id)) : { id: C.uid(), name: '', servings: 1, items: [] };
      ui.modal = { type: 'recipe', id: id || null, rc }; render();
    },
    rcField(k, v) { ui.modal.rc[k] = v; const t = $('#rc_tot'); if (t) t.innerHTML = rcTotHTML(ui.modal.rc); },
    rcQ(v) { ui.modal.rq = v; const el = $('#rc_hits'); if (el) el.innerHTML = rcHitsHTML(); },
    rcAddItem(fid) {
      const f = FOOD[fid]; if (!f) return;
      ui.modal.rc.items.push({ foodId: fid, grams: f.srvG }); ui.modal.rq = ''; render();
    },
    rcGrams(i, v) { ui.modal.rc.items[i].grams = Math.max(0, parseFloat(v) || 0); const t = $('#rc_tot'); if (t) t.innerHTML = rcTotHTML(ui.modal.rc); },
    rcDelItem(i) { ui.modal.rc.items.splice(i, 1); render(); },
    saveRecipe() {
      const rc = ui.modal.rc;
      if (!rc.name.trim()) { toast('Enter a meal name'); return; }
      if (!rc.items.length) { toast('Add at least one ingredient'); return; }
      if (ui.modal.id) { const idx = S.recipes.findIndex(r => r.id === ui.modal.id); if (idx >= 0) S.recipes[idx] = rc; }
      else S.recipes.push(rc);
      save(); ui.modal = null; toast('Meal saved'); render();
    },
    delRecipe() { S.recipes = S.recipes.filter(r => r.id !== ui.modal.id); save(); ui.modal = null; render(); },

    openFoodEdit(id, fromAdd) {
      const f = id ? clone(FOOD[id]) : { name: '', cat: 'Other', srvLabel: '100 g', srvG: 100, kcal: 0, p: 0, c: 0, f: 0, fiber: 0, na: 0, k: 0, ca: 0, fe: 0, vitd: 0 };
      ui.modal = { type: 'foodEdit', id: id || null, food: f, back: fromAdd ? ui.modal : null }; render();
    },
    saveFood() {
      const name = $('#fe_name').value.trim(); if (!name) { toast('Name required'); return; }
      const f = {
        id: ui.modal.id || ('u_' + C.uid()), name, cat: $('#fe_cat').value, srvLabel: $('#fe_sl').value.trim() || '100 g',
        srvG: Math.max(1, +$('#fe_sg').value || 100), kcal: +$('#fe_kcal').value || 0, p: +$('#fe_p').value || 0, c: +$('#fe_c').value || 0, f: +$('#fe_f').value || 0,
        fiber: +$('#fe_fib').value || 0, na: +$('#fe_na').value || 0, k: +$('#fe_k').value || 0, ca: +$('#fe_ca').value || 0, fe: +$('#fe_fe').value || 0, vitd: +$('#fe_vd').value || 0,
      };
      if (ui.modal.id) Object.assign(FOOD[ui.modal.id], f); else S.foods.push(f);
      save(); reindex();
      ui.modal = ui.modal.back || null;
      if (ui.modal) { ui.modal.picked = f.id; ui.modal.qty = 1; ui.modal.unitMode = 'srv'; }
      toast('Food saved'); render();
    },
    delFood() { // soft delete: hidden from lists, still resolvable by past entries and saved meals
      if (!confirm('Remove this food from your library? Past logs keep their values.')) return;
      const f = FOOD[ui.modal.id]; if (f) { f.hidden = true; f.fav = false; }
      save(); ui.modal = null; toast('Food removed'); render();
    },
    closeModal() { stopScanner(); ui.modal = null; render(); },

    // --- Data / Settings
    setting(k, v) { S.settings[k] = v; save(); render(); },
    setWaterGoal(v) { const n = +v || 0; S.settings.waterGoalOz = S.settings.waterUnit === 'ml' ? r0(n / 29.5735) : r0(n); save(); render(); },
    expDiaryCSV() { shareOrDownload('openmacros-diary-' + C.dateKey() + '.csv', C.diaryToCSV(S.logs, FOOD), 'text/csv'); render(); },
    expBioCSV() { shareOrDownload('openmacros-body-' + C.dateKey() + '.csv', C.biometricsToCSV(S.weights, S.settings.unit), 'text/csv'); render(); },
  };

  // Midnight rollover: a home-screen app resumed the next morning should log to the new day
  let lastToday = C.dateKey();
  function checkRollover() {
    const t = C.dateKey();
    if (t === lastToday) return;
    if (freezePast()) save(); // the day that just ended keeps its targets
    if (ui.pdate === lastToday) ui.pdate = t;
    if (ui.date === lastToday) { ui.date = t; if (!ui.modal) render(); } // don't tear down an open sheet/scanner
    lastToday = t;
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkRollover(); });
  window.addEventListener('pageshow', checkRollover);
  setInterval(checkRollover, 60000);


  /** Single bodyweight source: add or replace today's (or `dk`'s) scale weight, keeping tape/BF on that entry. */
  function upsertWeight(lb, dk) {
    dk = dk || C.dateKey();
    const ex = S.weights.find(w => w.date === dk);
    if (ex) ex.weightLb = r1(lb); else S.weights.push({ id: C.uid(), date: dk, weightLb: r1(lb), bf: '', note: '' });
  }

  /** Module interface used by the shell */
  /** Plain-text nutrition export for the AI coach card: goal and targets as set up, last 28 days of
   * intake vs target, weight trend vs goal pace, adaptive expenditure. '' with nothing logged or set. */
  function aiSummary() {
    const u = S.settings.unit === 'kg' ? 'kg' : 'lb', W = (lb) => u === 'kg' ? C.round1(lb / C.LB_PER_KG) : C.round1(lb), L = [];
    const today = C.dateKey(), days = Array.from({ length: 28 }, (_, i) => C.addDays(today, -28 + i));
    if (!S.goal && !S.plan && !days.some(dk => (S.logs[dk] || []).length) && !S.weights.length) return '';
    L.push('## NUTRITION');
    const g = S.goal, p = S.plan;
    if (g) {
      const mode = { lose: 'Fat loss', maintain: 'Maintenance', gain: 'Muscle gain', manual: 'Manual targets (no coaching)' }[g.mode] || g.mode;
      L.push(`Goal: ${mode}${g.targetWeightLb ? `, target weight ${W(g.targetWeightLb)} ${u}` : ''}${g.ratePctWk ? `, pace ${g.ratePctWk}% bodyweight/week` : ''}${g.targetDate ? `, by ${g.targetDate}` : ''}${g.protTier && C.PROT_TIERS[g.protTier] ? `, protein ${C.PROT_TIERS[g.protTier].label}` : ''}${g.split && C.SPLITS[g.split] ? `, ${C.SPLITS[g.split].label} split` : ''}.`);
    } else L.push('Goal: not set.');
    if (p) L.push(`Daily targets: ${C.round0(p.kcal)} kcal, ${C.round0(p.p)} g protein, ${C.round0(p.c)} g carbs, ${C.round0(p.f)} g fat${p.fiber ? `, ${C.round0(p.fiber)} g fiber` : ''}.`);
    if (S.settings.cycle) L.push(`Training/rest-day calories on: training days +${S.settings.cycleShift} kcal (from carbs), rest days give it back.`);
    const ml = C.mealList(S.settings);
    L.push(`Meals per day: ${(ml || []).length} (${(ml || []).join(', ')}); planner split by ${({ even: 'even calories', custom: 'calorie %', macro: 'macro %', grams: 'grams' })[S.settings.split && S.settings.split.mode] || 'even calories'}.`);
    const prof = S.profile || {};
    L.push(`Me: ${prof.sex || '?'}, ${prof.age || '?'} y, ${prof.heightIn ? Math.floor(prof.heightIn / 12) + "'" + Math.round(prof.heightIn % 12) + '"' : '?'}, activity ${prof.activity || '?'}.`);
    // intake adherence
    // same rule as the expenditure model: a finished day under max(400, 50% of target) is partial
    // (or the user excluded it), so it stays out of the averages and is flagged in the log
    const co = coachOpts();
    const rows = days.map(dk => {
      const t = C.dayTotals(S.logs[dk] || [], FOOD), pl = dayPlan(dk) || {}, st = C.coachDayStatus(dk, t.kcal, co);
      return { dk, kcal: t.kcal, p: t.p, tK: pl.kcal, tP: pl.p, st, logged: st === 'auto' || st === 'done', kind: pl.dayKind };
    });
    const firstLog = Object.keys(S.logs).filter(dk => (S.logs[dk] || []).length).sort()[0];
    const win = firstLog && firstLog > days[0] ? rows.filter(r => r.dk >= firstLog) : rows;
    const ad = C.intakeAdherence(win), pc = (x) => x == null ? 'n/a' : Math.round(x * 100) + '%', sgn = (x) => (x > 0 ? '+' : '') + x;
    const part = win.filter(r => r.st === 'partial'), excl = win.filter(r => r.st === 'skip');
    L.push('', '### Last 28 days: intake vs target');
    if (firstLog && firstLog > days[0]) L.push(`I started logging food in the app on ${firstLog}; days before that are not in the app (not missed days), so the window below starts there (${win.length} days).`);
    if (ad) {
      L.push(`Full days logged: ${ad.logged}/${ad.n}${part.length ? `; ${part.length} more day${part.length === 1 ? ' was' : 's were'} only partly logged (under half the target) and ${part.length === 1 ? 'is' : 'are'} left out of these numbers and the expenditure estimate` : ''}${excl.length ? `; ${excl.length} excluded by me` : ''}. Average on full days: ${ad.avgK} kcal vs ${ad.avgTK ?? 'n/a'} target on those same days${ad.avgTK ? ` (${sgn(ad.avgK - ad.avgTK)} kcal)` : ''}, ${ad.avgP} g protein vs ${ad.avgTP ?? 'n/a'}${ad.avgTP ? ` (${sgn(ad.avgP - ad.avgTP)} g)` : ''}.`);
      const tks = [...new Set(win.filter(r => r.tK).map(r => C.round0(r.tK)))];
      if (tks.length > 1) L.push(`My calorie target changed inside this window (${tks.join(' → ')} kcal). Judge each day against its own target in the log below, not against today's.`);
      L.push(`Calories within ±10% of target: ${pc(ad.kHit)} of days (${ad.over} over, ${ad.under} under). Protein at 90%+ of target: ${pc(ad.pHit)}.`);
      if (ad.wkdK != null && ad.wkeK != null) L.push(`Mon-Thu average ${ad.wkdK} kcal vs Fri-Sun ${ad.wkeK} kcal.`);
      const unl = win.filter(r => !r.logged && r.st !== 'partial').map(r => new Date(r.dk + 'T12:00:00').getDay()), dn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const cnt = {}; unl.forEach(d => { cnt[d] = (cnt[d] || 0) + 1; });
      const worst = Object.entries(cnt).sort((a, b) => b[1] - a[1]).filter(([, n]) => n >= 2).slice(0, 3);
      if (worst.length) L.push(`Most-missed logging days: ${worst.map(([d, n]) => dn[d] + ' (' + n + ')').join(', ')}.`);
      L.push('Daily log (date: kcal / protein g; target kcal / protein; T=training R=rest):');
      // counted as full, but well short of target: say so, so the AI doesn't read it as a real restrict day
      const low = (r) => r.logged && r.st !== 'done' && r.tK > 0 && r.kcal < r.tK * 0.7 ? ' (LOW: may be an incomplete log)' : '';
      win.forEach(r => L.push(`- ${r.dk}: ${r.logged ? C.round0(r.kcal) + ' / ' + C.round0(r.p) + low(r) : r.st === 'partial' ? C.round0(r.kcal) + ' / ' + C.round0(r.p) + ' (PARTIAL LOG, not a real intake)' : r.st === 'skip' ? 'excluded' : 'not logged'}${r.tK ? `; ${C.round0(r.tK)} / ${C.round0(r.tP)}` : ''}${r.kind ? (r.kind === 'train' ? ' T' : ' R') : ''}`));
    } else L.push('Nothing logged.');
    // weight trend + expenditure
    const tr = C.trendWeights(S.weights);
    if (tr.length) {
      // compare with 4 weeks back, or with the first trend point when weigh-ins started more recently (1 week minimum)
      const last = tr[tr.length - 1], ago = tr.filter(x => x.date <= C.addDays(last.date, -28)).slice(-1)[0] || (C.daysBetween(tr[0].date, last.date) >= 7 ? tr[0] : null);
      const wks = ago ? C.daysBetween(ago.date, last.date) / 7 : 0, rate = ago ? W((last.trend - ago.trend) / wks) : 0;
      L.push('', '### Bodyweight');
      L.push(`Trend weight ${W(last.trend)} ${u} (${last.date})${ago ? `; ${W(ago.trend)} ${u} on ${ago.date} (${Math.round(wks * 10) / 10} weeks earlier), so ${rate > 0 ? '+' : ''}${rate} ${u}/week (${rate > 0 ? '+' : ''}${Math.round(rate / W(last.trend) * 1000) / 10}% bodyweight/week)` : '; under a week of weigh-ins, no rate yet'}. Weigh-ins in the last 28 days: ${S.weights.filter(w => w.date >= days[0]).length}.`);
      try {
        const exp = C.estimateExpenditure(S.profile, S.weights, S.logs, FOOD, coachOpts());
        L.push(`Adaptive expenditure estimate: ${C.round0(exp.tdee)} kcal/day (confidence ${Math.round((exp.confidence || 0) * 100)}%).`);
      } catch (e) { }
    }
    return L.join('\n');
  }
  window.MACROS = {
    aiSummary,
    /** AI-suggested targets -> the manual-targets screen, prefilled, for the user to confirm */
    proposeTargets(t) {
      if (!t) return;
      const man = manFrom({ kcal: t.kcal, p: t.p, c: t.c != null ? t.c : undefined, f: t.f != null ? t.f : undefined, fiber: t.fiber || (S.plan && S.plan.fiber) });
      if (t.c == null) man.c = r0(Math.max(0, (man.kcal - man.p * 4 - man.f * 9) / 4));
      M.startManual(); ui.wiz.man = man; ui.wiz.fromAI = true; render(); window.scrollTo(0, 0);
    },
    view(force) { reindex(); if (force) return VIEWS[force](); if (!VIEWS[ui.tab] || ui.tab === 'body') ui.tab = 'log'; return VIEWS[ui.tab](); },
    modal() { reindex(); return ui.modal ? modalHTML() : ''; },
    closeModal() { stopScanner(); ui.modal = null; ui.splitOpen = false; }, // leaving the tab also closes the split editor
    busy() { return !!ui.wiz; },
    get tab() { return ui.tab; },
    set tab(t) { ui.tab = VIEWS[t] ? t : 'log'; },
    state: () => S,
    exportState() { return clone(S); },
    replace(j) { S = load(j); reindex(); ui.date = ui.pdate = C.dateKey(); return S; },
    reset() { S = fresh(); reindex(); ui.date = ui.pdate = C.dateKey(); },
    unit: () => S.settings.unit === 'kg' ? 'kg' : 'lb',
    plan: () => S.plan,
    dayPlan, freezePast,
    cycle: () => ({ on: !!S.settings.cycle, shift: S.settings.cycleShift }),
    dayType: (dk) => S.dayType[dk] || '',
    dayKindSwitch,
    weights: () => S.weights,
    upsertWeight,
    hasData: () => !!(Object.keys(S.logs).length || S.weights.length || S.goal),
    hasGoal: () => !!S.goal,
    checkInDue, todayCard, unitsHTML, libraryHTML, nutritionSettingsHTML, mealSettingsHTML,
    foodCount: () => visibleFoods().length,
  };
})();
