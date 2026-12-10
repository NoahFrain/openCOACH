/* app.js — openCOACH page: tab bar, Today and More tabs, unified tutorial, backup/import, boot.
   Training views come from gains.js (window.GAINS / actions G.*), nutrition and body from
   macros.js (window.MACROS / actions M.*). Both persist through Shell (shell.js). */
(function () {
  'use strict';
  const Shell = window.Shell, GAINS = window.GAINS, MACROS = window.MACROS, MC = window.MCore;
  const BUILD = 'v1.19 · 2026-12-09';
  const TUTORIAL_V = 1; // bump to re-show the tutorial to everyone after a major feature
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const r1 = (x) => Math.round((+x || 0) * 10) / 10;
  const toast = Shell.toast;

  const SVG = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
  const TABS = [
    ['today', SVG('<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>'), 'Today'],
    ['train', SVG('<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>'), 'Train'],
    ['food', SVG('<path d="M4 6h16M4 12h16M4 18h10"/><circle cx="18.5" cy="18" r="2.5"/>'), 'Food'],
    ['body', SVG('<path d="M4 19h16M5 15l4.5-4.5 3.5 3 6-7"/><path d="M15.5 6.5H19V10"/>'), 'Body'],
    ['more', SVG('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'), 'More'],
  ];
  // sub-sections inside a tab, shown as a segmented control under the brand bar
  const SUB = { train: [['train', 'Workout'], ['meso', 'Mesocycle'], ['prog', 'Progress']], food: [['log', 'Log'], ['meals', 'Planner'], ['plan', 'Plan & Coach']] };
  const modOf = (tab) => tab === 'train' ? GAINS : MACROS;

  const ui = { tab: 'today', modal: null, tipHidden: false, morePage: null };

  // ---------- shell rendering ----------
  Shell.topbar = (right) => {
    let h = `<div class="topbar"><span class="brand"><i class="brand-dot"></i><span>open<b>COACH</b></span></span>${right || ''}</div>`;
    const subs = SUB[ui.tab], mod = subs && modOf(ui.tab);
    const inSession = ui.tab === 'train' && GAINS.state().active && GAINS.tab === 'train';
    if (subs && !mod.busy() && !inSession) h += `<div class="seg">${subs.map(([k, l]) => `<button class="${mod.tab === k ? 'on' : ''}" onclick="Shell.sub('${k}')">${l}</button>`).join('')}</div>`;
    return h;
  };
  // ---------- legal acceptance (Terms, Privacy, Health & Liability Waiver) ----------
  // Shown before anything else, including the tour and the paywall. Three unchecked boxes; Continue unlocks
  // once all are ticked. The record (version + time) lives in Shell.meta.legal and survives Erase / Restore.
  const CFG = window.OC_CONFIG || {}, LEGAL_V = +CFG.legalVersion || 1;
  const LEGAL = { terms: CFG.termsUrl || 'https://noahfrain.github.io/openCOACH/terms.html', privacy: CFG.privacyUrl || 'https://noahfrain.github.io/openCOACH/privacy.html', waiver: CFG.waiverUrl || 'https://noahfrain.github.io/openCOACH/waiver.html' };
  const legalOk = () => (+((Shell.meta.legal || {}).v) || 0) >= LEGAL_V;
  const extLink = (u, l) => `<a href="${u}" target="_blank" rel="noopener" onclick="if(window.Native){Native.open(this.href);return false}">${l}</a>`;
  function legalHTML() {
    const c = ui.legal || (ui.legal = { t: false, p: false, w: false }), all = c.t && c.p && c.w, upd = !!Shell.meta.legal;
    const box = (k, label, url, doc) => `<div class="card" style="padding:13px 15px">
      <label class="row" style="gap:12px;align-items:flex-start;cursor:pointer"><input type="checkbox" ${c[k] ? 'checked' : ''} onchange="Shell.legalTick('${k}',this.checked)" style="margin-top:2px;flex:none"><span class="sm" style="color:var(--tx)">${label}</span></label>
      <div class="xs" style="margin:6px 0 0 32px">${extLink(url, 'Read the ' + doc + ' ›')}</div></div>`;
    return `<h1 style="margin-top:18px">${upd ? 'Updated terms' : 'Before you start'}</h1>
      <p class="sm mut" style="margin:4px 2px 14px">${upd ? 'Our terms have changed. Review and accept them to keep using openCOACH.' : 'openCOACH gives you estimates for training and nutrition. Please read and accept the following to continue.'}</p>
      ${box('t', 'I am at least 13, and if I’m under 18 a parent or guardian agrees too. I have read and agree to the <b>Terms of Service</b>, including the <b>limitation of liability</b> and <b>binding individual arbitration with a class-action waiver</b>.', LEGAL.terms, 'Terms of Service')}
      ${box('p', 'I have read and agree to the <b>Privacy Policy</b>.', LEGAL.privacy, 'Privacy Policy')}
      ${box('w', 'I have read and agree to the <b>Health &amp; Liability Waiver</b>. I understand openCOACH is <b>not medical advice</b>, its numbers are <b>not guaranteed to be accurate</b>, and I exercise and change my diet <b>at my own risk</b>.', LEGAL.waiver, 'Health & Liability Waiver')}
      <button class="pri" style="width:100%;margin-top:6px" ${all ? '' : 'disabled'} onclick="Shell.legalAccept()">${all ? 'Agree and continue' : 'Check all three boxes to continue'}</button>
      <div class="xs dim" style="text-align:center;margin-top:12px">Talk to a doctor before starting a new training or diet program.</div>`;
  }
  Shell.legalTick = (k, on) => { (ui.legal || (ui.legal = {}))[k] = !!on; render(); };
  Shell.legalAccept = () => {
    const c = ui.legal || {}; if (!(c.t && c.p && c.w)) return;
    Shell.meta.legal = { v: LEGAL_V, at: new Date().toISOString() }; ui.legal = null; Shell.save(); render(); window.scrollTo(0, 0);
  };

  function render() {
    const y = window.scrollY;
    if (!legalOk()) {
      document.body.classList.add('paywall'); GAINS.closeModal(); MACROS.closeModal();
      $('#app').innerHTML = legalHTML(); $('#tabs').innerHTML = '';
      return;
    }
    // hard paywall (store apps with subscriptions configured): after the intro tour, nothing but the paywall
    const pw = window.Pro && Pro.locked() && !(ui.modal && ui.modal.type === 'tour');
    document.body.classList.toggle('paywall', !!pw);
    if (pw) {
      const appEl0 = $('#app'); GAINS.closeModal(); MACROS.closeModal();
      appEl0.innerHTML = Pro.paywallHTML(GAINS.hasData() || MACROS.hasData()); $('#tabs').innerHTML = '';
      return;
    }
    const v = ui.tab === 'train' ? GAINS.view() : ui.tab === 'food' ? MACROS.view() : ui.tab === 'body' ? MACROS.view('body') : ui.tab === 'more' ? viewMore() : viewToday();
    // A running barcode scanner owns a live <video>; rebuilding it would kill the camera mid-scan,
    // so lift the live node out and drop it back into the fresh markup.
    // hold the page height through the swap so the scroll position can't clamp and jump (iOS then
    // repaints fixed bars at the wrong offset for a moment)
    const appEl = $('#app'); appEl.style.minHeight = appEl.offsetHeight + 'px';
    const liveScan = document.querySelector('#app .scan-wrap');
    if (liveScan) liveScan.remove();
    const upd = Shell.updateReady ? `<div class="card notice sm row" style="margin-bottom:10px"><span class="sp"><b>New version ready.</b> Reload to update (your data stays).</span><button class="sm pri" onclick="Shell.reloadNow()">Reload</button></div>` : '';
    $('#app').innerHTML = upd + v + GAINS.modal() + MACROS.modal() + (ui.modal ? shellModal() : '');
    if (liveScan) { const slot = document.querySelector('#app .scan-wrap'); if (slot) slot.replaceWith(liveScan); }
    $('#tabs').innerHTML = TABS.map(([k, i, l]) => `<button class="${ui.tab === k ? 'on' : ''}" onclick="Shell.go('${k}')"><span class="ti">${i}</span>${l}</button>`).join('');
    window.scrollTo(0, y);
    appEl.style.minHeight = '';
    kbSync(); // the re-render may have removed the focused field without a focusout
  }
  Shell.render = render;
  /** Switch tab from a user tap: closes any open sheet (and the camera) first. */
  Shell.go = (tab) => {
    GAINS.closeModal(); MACROS.closeModal(); if (ui.modal && ui.modal.type !== 'tour') ui.modal = null;
    ui.tab = TABS.some(t => t[0] === tab) ? tab : 'today'; ui.morePage = null;
    render(); window.scrollTo(0, 0);
  };
  /** Open a page inside More (exercise library, food library, meal settings); null goes back. */
  Shell.more = (p) => { GAINS.closeModal(); MACROS.closeModal(); ui.tab = 'more'; ui.morePage = p || null; render(); window.scrollTo(0, 0); };
  /** A module moved itself to one of its own views; follow it without closing anything. */
  Shell.focus = (tab) => { ui.tab = tab; };
  Shell.sub = (k) => { const mod = modOf(ui.tab); mod.closeModal(); mod.tab = k; render(); window.scrollTo(0, 0); };

  // ---------- Today ----------
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone = () => !!(window.Native || window.navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
  function viewToday() {
    const now = new Date();
    let h = Shell.topbar() + `<h1 style="margin-bottom:2px">Today</h1><div class="mut xs" style="margin:0 2px 14px">${now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div>`;
    if (isIOS && !isStandalone() && !ui.tipHidden) h += `<div class="card notice sm row"><div class="sp"><b>Install openCOACH:</b> tap Share → <b>Add to Home Screen</b> for full-screen offline use.</div><button class="sm ghost" onclick="Shell.hideTip()">✕</button></div>`;
    const lots = GAINS.state().sessions.length >= 3 || Object.keys(MACROS.state().logs).length >= 5;
    if (lots && (!Shell.meta.lastBackup || Date.now() - Shell.meta.lastBackup > 14 * 864e5)) h += `<div class="card notice sm row"><span class="sp">No backup in 14+ days.</span><a href="#" onclick="Shell.go('more');return false">Back up now →</a></div>`;
    if (MACROS.checkInDue()) h += `<div class="card notice row"><div class="sp"><b class="sm">Weekly check-in ready</b><div class="xs mut">Review adaptive expenditure &amp; update targets</div></div><button class="pri sm" onclick="M.openCheckIn()">Check in</button></div>`;
    h += GAINS.todayCard() + MACROS.todayCard() + bodyCard();
    return h;
  }
  function bodyCard() {
    const tr = Shell.trend(), last = MACROS.weights().slice().sort((a, b) => b.date.localeCompare(a.date))[0];
    const u = Shell.uW(), d = (lb) => r1(Shell.toDisp(lb));
    const t = tr.length ? tr[tr.length - 1].trend : null, t7 = tr.length > 7 ? tr[tr.length - 8].trend : null;
    const today = last && last.date === MC.dateKey();
    return `<div class="card"><div class="row"><div class="sp"><div class="xs mut" style="text-transform:uppercase;letter-spacing:.08em">Bodyweight</div>
      ${t != null ? `<b class="num" style="font-size:16px">${d(t)} ${u}</b> <span class="xs mut">trend${t7 != null ? ` · ${t - t7 >= 0 ? '+' : ''}${d(t - t7)} ${u} (7d)` : ''}</span>` : '<b>No weigh-ins yet</b>'}
      <div class="xs mut" style="margin-top:3px">${today ? 'Weighed in today: ' + d(last.weightLb) + ' ' + u : 'Weigh in most mornings — it drives calorie coaching and bodyweight lifts'}</div></div>
      <button class="${today ? 'sm' : 'pri sm'}" onclick="M.openWeigh()">${today ? 'Edit' : 'Weigh in'}</button></div></div>`;
  }

  // ---------- More ----------
  const MORE_PAGES = {
    exercises: ['Exercise library', () => GAINS.libraryHTML()],
    foods: ['Food library', () => MACROS.libraryHTML(true)],
    meals: ['Meals', () => MACROS.mealSettingsHTML()],
    templates: ['Templates', () => GAINS.templatesHTML()],
    history: ['Workout history', () => GAINS.historyHTML()],
  };
  function viewMorePage(k) {
    const [title, body] = MORE_PAGES[k];
    return Shell.topbar() + `<div class="row" style="margin:2px 0 4px"><button class="sm ghost" style="padding-left:4px" onclick="Shell.more(null)">‹ More</button></div><h1>${title}</h1>` + body();
  }
  function viewMore() {
    if (ui.morePage && MORE_PAGES[ui.morePage]) return viewMorePage(ui.morePage);
    const g = GAINS.state(), m = MACROS.state(), days = Object.keys(m.logs).filter(k => (m.logs[k] || []).length).length;
    let h = Shell.topbar() + '<h1>More</h1>';
    h += `<div class="card hero"><b>Backup &amp; export</b><div class="mut xs num" style="margin:4px 0 12px">${g.sessions.length} workout${g.sessions.length === 1 ? '' : 's'} · ${days} food day${days === 1 ? '' : 's'} · ${m.weights.length} weigh-in${m.weights.length === 1 ? '' : 's'}${Shell.meta.lastBackup ? ' · Last backup ' + new Date(Shell.meta.lastBackup).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''}</div>
      <div class="g2"><button class="pri" onclick="Shell.backup()">Backup JSON</button><label class="btn">Restore / import<input type="file" accept=".json,application/json" style="display:none" onchange="Shell.restore(this)"></label></div>
      <div class="g3" style="margin-top:8px"><button class="sm" onclick="G.expCSV()">Workouts CSV</button><button class="sm" onclick="M.expDiaryCSV()">Food CSV</button><button class="sm" onclick="M.expBioCSV()">Body CSV</button></div>
      <div class="xs mut" style="margin-top:9px">Backup JSON holds everything. Restore also accepts openGAINS and openMACROS backups: each replaces only its own half, and bodyweight entries are merged.</div></div>`;
    h += aiCardHTML();
    if (window.Pro) h += Pro.moreHTML();
    const th = Shell.theme();
    h += `<h2>General</h2><div class="card"><div class="xs mut" style="margin-bottom:4px">Appearance</div><div class="seg theme-seg" style="margin-bottom:12px">${[['dark', 'Dark'], ['light', 'Light'], ['auto', 'Match phone']].map(([k, l]) => `<button class="${th === k ? 'on' : ''}" onclick="Shell.setTheme('${k}')">${l}</button>`).join('')}</div>${MACROS.unitsHTML()}<div class="xs dim" style="margin-top:8px">Weights are stored in lb; kg is converted for display.</div><button style="width:100%;margin-top:12px" onclick="Shell.startTour()">Replay tutorial</button></div>`;
    h += '<h2>Nutrition</h2>' + MACROS.nutritionSettingsHTML();
    h += '<h2>Training</h2>' + GAINS.settingsHTML();
    h += `<h2>Libraries</h2><div class="card" style="padding:2px 15px">
      <div class="li" onclick="Shell.more('exercises')"><div class="sp"><b class="sm">Exercise library</b><div class="xs mut num">${g.exercises.length} movements · add, edit, rep ranges, rest</div></div><span class="chev">›</span></div>
      <div class="li" onclick="Shell.more('foods')"><div class="sp"><b class="sm">Food library</b><div class="xs mut num">${MACROS.foodCount()} foods · add, edit, favorites</div></div><span class="chev">›</span></div>
      <div class="li" onclick="Shell.more('templates')"><div class="sp"><b class="sm">Templates</b><div class="xs mut num">${GAINS.templateCount()} programs &amp; workouts · build, edit, start</div></div><span class="chev">›</span></div>
      <div class="li" onclick="Shell.more('history')"><div class="sp"><b class="sm">Workout history</b><div class="xs mut num">${g.sessions.length} workout${g.sessions.length === 1 ? '' : 's'} logged · sets, feedback, delete</div></div><span class="chev">›</span></div></div>`;
    h += `<div style="height:10px"></div><button class="bad ghost" style="width:100%" onclick="Shell.reset()">Erase all data</button>
      <div class="xs dim" style="text-align:center;margin:16px 0 2px">${extLink(LEGAL.terms, 'Terms')} · ${extLink(LEGAL.privacy, 'Privacy')} · ${extLink(LEGAL.waiver, 'Health waiver')} · ${extLink('https://noahfrain.github.io/openCOACH/support.html', 'Support')}</div><div class="xs dim" style="text-align:center;margin:0 0 2px">Food data: ${extLink('https://www.opennutrition.app', 'OpenNutrition')} (ODbL), USDA FoodData Central, Open Food Facts contributors (ODbL)</div>${Shell.meta.legal && Shell.meta.legal.at ? `<div class="xs dim num" style="text-align:center;margin:0 0 2px">Accepted ${esc(new Date(Shell.meta.legal.at).toLocaleDateString())}</div>` : ''}<div class="xs dim num" style="text-align:center;margin:0 0 6px">openCOACH · build ${BUILD}${window.Native ? '' : ` · <a href="#" onclick="Shell.checkUpdate();return false">Check for update</a>`}</div>`;
    return h;
  }

  // ---------- AI coach summary ----------
  /* One text block for any chatbot: how to coach me, then the training and nutrition exports from
     each module. Nothing leaves the phone unless the user copies or shares it. */
  const AI_PROMPT = `You are my hypertrophy and nutrition coach. Below is an export from my tracking app, openCOACH: mesocycles with weekly sets per muscle (Priority / Normal / Maintain), double progression inside each rep range, RIR dropping 1 per week, per-workout feedback (pump, joint pain, soreness, workload), and adaptive calorie targets from my weight trend and intake.

All dates in the export are real calendar dates. A mesocycle marked ENDED EARLY only ran the weeks listed; never treat it as its full planned length. If there is a CHECK-IN or STANDING NOTES section, read it first. Never program against my standing notes (injuries, equipment, schedule, exercises I won't do), fit the plan to the days and minutes I said I have, and weigh sleep, stress, energy, motivation and hunger when deciding how hard to push.

Please:
1. ADHERENCE: compare what I planned with what I actually did, for training and for food. Tell me whether the setup itself is making it hard to stick to: days per week or which weekdays, session length vs. the time I actually spend, total sets, exercise choice, calorie or protein targets, number of meals. Point to the numbers that show it.
2. TRAINING CHANGES: as a coach, give concrete modifications: sets per muscle, split or days per week, exercise swaps (start with anything marked stalled or poor fit, and keep what works for me), rep ranges, session length, deload timing. Write them so I can type them into the app: per day, exercise, sets x rep range.
3. NUTRITION CHANGES, only if my intake adherence or weight trend calls for it.
4. Rank everything: the 3 changes with the biggest payoff first. Keep it short. If something important is missing, ask me before guessing.
5. When you recommend a program (or I ask for one), end your answer with it in this exact format so I can import it into the app. Use exercise names exactly as written in MY EXERCISE LIBRARY at the bottom; if you need one that isn't there, give a plain name and add "muscle". Reps are a range. "dow" (0=Sun..6=Sat) is optional. "nutrition" only if you're changing my targets. Valid JSON, no comments:
\`\`\`opencoach
{"name": "Upper/Lower v2", "weeks": 5, "deload": true,
 "prio": {"Chest": "P", "Calves": "M"},
 "days": [{"name": "Upper A", "dow": 1, "items": [
   {"ex": "Bench Press (Dumbbell)", "sets": 3, "reps": "8-12"},
   {"ex": "Lat Pulldown (Cable)", "sets": 3, "reps": "10-15"}]}],
 "nutrition": {"kcal": 2600, "protein": 190, "carbs": 280, "fat": 75}}
\`\`\`
Priorities: "P" (Priority), "M" (Maintain); muscles not listed are Normal. Weeks 3-8, the last one is the deload when "deload" is true. Write out every training day of the week.
6. Always finish with a short notes block (after the program block, if there is one). The app saves it as "Notes from coach" and sends it back to you with my next summary, so keep only what's worth remembering: "notes" is 3-6 one-line takeaways or instructions. Add "photo" only when I attached check-in photos. Valid JSON:
\`\`\`opencoach-notes
{"notes": ["Calories stay at 2600: weight trend is on pace", "Swap hack squat for pendulum squat on Lower A"],
 "photo": {"bf": "15-17%", "bodyComp": "Losing from the waist; lower back still holding", "definition": "Delts and upper chest sharper; quads flat", "improved": ["Side Delts"], "lagging": ["Calves"], "lighting": "Window behind you: face it instead", "posing": "Side shot leaned back; stand neutral"}}
\`\`\`
If there is a PREVIOUS COACH NOTES section, build on it rather than repeat it, and say what changed since then.

Reading the numbers:
- Compare each day's intake only with that same day's target; my targets can change inside the window.
- Training frequency counts from my first logged workout; weeks before it are not missed weeks.
- Size sessions with my real pace (min per working set), not the "planned" minutes. Ignore durations marked as a timer left running.
- Don't call a lift stalled or a poor fit on less data than the export shows for STALLED, and don't blame a dip on recovery if my feedback shows no soreness or excess workload.
- With fewer than 10 full days of food logs or a low-confidence expenditure estimate, don't change calories; say what data you need.
- If there is no CHECK-IN or STANDING NOTES section, ask me for days per week, minutes per session, injuries and equipment before writing a program. If you write one anyway, call it a draft.`;
  /* Check-in and standing notes live in Shell.meta.ai (backed up with everything else). A check-in
     saved today rides along with every copy today. */
  const aiMeta = () => { const a = Shell.meta.ai || (Shell.meta.ai = { notes: {}, checkins: [] }); if (!Array.isArray(a.coach)) a.coach = []; return a; };
  function todayCheckin() {
    const l = aiMeta().checkins, c = l[l.length - 1];
    return c && new Date(c.t).toDateString() === new Date().toDateString() ? c : null;
  }
  function aiText() {
    const tr = GAINS.aiSummary(), nu = MACROS.aiSummary();
    if (!tr && !nu) return '';
    const ck = CkCore.checkinText(todayCheckin(), aiMeta().checkins, aiMeta().notes)
      || '## CHECK-IN\nNone given today, and no standing notes. Ask me for days per week, minutes per session, injuries and equipment before writing a program.';
    const cn = CkCore.coachText(aiMeta().coach);
    return [AI_PROMPT, '', `--- openCOACH export, ${MC.dateKey()}, weights in ${Shell.unit()} ---`, '', ...(ck ? [ck, ''] : []), ...(cn ? [cn, ''] : []), tr || '## TRAINING\nNo mesocycle or workouts logged yet.', '', nu || '## NUTRITION\nNo goal or food logged yet.', '', '## MY EXERCISE LIBRARY (use these exact names in the program block)', GAINS.aiLibrary()].join('\n');
  }
  function aiCardHTML() {
    const ok = !!(GAINS.hasData() || MACROS.hasData());
    return `<div class="card"><div class="row" style="align-items:flex-start"><div class="sp"><b>AI coach summary</b><div class="xs mut" style="margin-top:3px">Copy your current program, diet setup and how well you've stuck to them, with coaching instructions, then paste into ChatGPT, Claude or Gemini.</div></div><button class="sm ghost" onclick="Shell.aiHelp()">How to use</button></div>
      <div class="g2" style="margin-top:12px"><button class="pri" ${ok ? '' : 'disabled'} onclick="Shell.aiCopy()">Copy summary</button><button ${ok ? '' : 'disabled'} onclick="Shell.aiPreview()">Preview</button></div>
      <button style="width:100%;margin-top:8px" onclick="Shell.aiImport()">Import AI reply</button>
      <div class="g2" style="margin-top:8px"><button class="sm" onclick="Shell.ckOpen()">Check-in${todayCheckin() ? ' ✓' : ''}</button><button class="sm" onclick="Shell.ckNotes()">Standing notes${Object.values(aiMeta().notes || {}).some(v => v && v.trim()) ? ' ✓' : ''}</button></div>
      <button class="sm" style="width:100%;margin-top:8px" onclick="Shell.coachOpen()">Notes from coach${aiMeta().coach.length ? ` <span class="num mut">(${aiMeta().coach.length})</span>` : ''}</button>
      ${(() => { const l = aiMeta().checkins, c = l[l.length - 1]; return c ? `<div class="xs dim" style="margin-top:6px">Last check-in ${esc(new Date(c.t).toLocaleDateString())}${todayCheckin() ? ': included in today\'s copies' : ''}</div>` : ''; })()}
      ${ok ? '' : '<div class="xs dim" style="margin-top:8px">Log a few workouts or food days first.</div>'}
      <div class="xs dim" style="margin-top:9px">Nothing is sent anywhere by the app. The text only leaves your phone if you paste or share it.</div></div>`;
  }
  /** pictogram for a check-in pose (front / side / back relaxed, front / back double biceps) */
  function poseSVG(k) {
    const side = k === 'side', back = k === 'back' || k === 'bdb', dbl = k === 'fdb' || k === 'bdb';
    const ln = (x1, y1, x2, y2, w) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${w}"/>`;
    let g = side ? `<circle cx="31" cy="12" r="7" stroke="none"/><rect x="25" y="21" width="11" height="36" rx="5" stroke="none"/>` + ln(31, 25, 33, 54, 5) + ln(29, 57, 28, 100, 6) + ln(32, 57, 33, 100, 6)
      : `<circle cx="30" cy="12" r="7" stroke="none"/><rect x="21" y="21" width="18" height="36" rx="6" stroke="none"/>` + ln(26, 57, 24, 100, 6) + ln(34, 57, 36, 100, 6)
        + (dbl ? ln(22, 25, 9, 25, 5) + ln(9, 25, 10, 9, 5) + ln(38, 25, 51, 25, 5) + ln(51, 25, 50, 9, 5) : ln(22, 25, 15, 54, 5) + ln(38, 25, 45, 54, 5));
    if (back) g += `<line class="spine" x1="30" y1="24" x2="30" y2="54" stroke-width="1.8"/>`;
    return `<svg viewBox="0 0 60 104" width="42" height="72" fill="currentColor" stroke="currentColor" stroke-linecap="round" aria-hidden="true">${g}</svg>`;
  }
  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch (e) { }
    try { // older WebViews: select a hidden textarea
      const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, t.length); const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch (e) { return false; }
  }
  Shell.aiCopy = async (direct) => {
    if (!direct && !todayCheckin()) { if (!aiText()) { toast('Nothing to summarize yet'); return; } ui.modal = { type: 'ai', view: 'ask' }; render(); return; }
    if (direct) { ui.modal = ui.modal && ui.modal.view === 'preview' ? ui.modal : null; render(); }
    const t = aiText(); if (!t) { toast('Nothing to summarize yet'); return; }
    if (await copyText(t)) toast('Copied. Paste it into your AI chat');
    else { ui.modal = { type: 'ai', view: 'preview' }; render(); toast('Copy blocked: select the text and copy it'); }
  };
  Shell.aiShare = () => {
    const t = aiText(); if (!t) return;
    if (navigator.share) navigator.share({ text: t, title: 'openCOACH summary' }).catch(() => { });
    else Shell.aiCopy(true);
  };
  // --- check-in form (ui.ck) and standing notes
  Shell.ckOpen = (thenCopy) => { const l = aiMeta().checkins, t = todayCheckin(); ui.ck = t ? JSON.parse(JSON.stringify(t)) : CkCore.prefill(l); ui.ck.c = ui.ck.c || {}; ui.ck.copy = !!thenCopy; ui.ck.open = {}; ui.modal = { type: 'ai', view: 'ck' }; render(); };
  Shell.ckSet = (k, v) => { ui.ck[k] = ui.ck[k] === v ? null : v; render(); };
  Shell.ckText = (k, v) => { ui.ck[k] = v; };
  Shell.ckCm = (k, v) => { ui.ck.c[k] = v; };
  Shell.ckCmOpen = (k) => { ui.ck.open[k] = true; render(); const el = document.getElementById('ckc_' + k); if (el) el.focus(); };
  Shell.ckSave = () => {
    const f = ui.ck, c = { c: {} };
    CkCore.QUESTIONS.forEach(q => { if (f[q.k] != null && f[q.k] !== '') c[q.k] = f[q.k]; const cm = f.c[q.k] && f.c[q.k].trim(); if (cm) c.c[q.k] = cm; });
    if (c.pain && c.pain !== 'none' && f.painWhere && f.painWhere.trim()) c.painWhere = f.painWhere.trim();
    if (f.notes && f.notes.trim()) c.notes = f.notes.trim();
    if (f.photos === true) c.photos = true;
    const copy = f.copy; ui.ck = null;
    if (!CkCore.hasAnswers(c)) { toast('Nothing filled in'); if (copy) Shell.aiCopy(true); else Shell.aiClose(); return; }
    aiMeta().checkins = CkCore.addCheckin(aiMeta().checkins, c); Shell.save();
    // photos: show the pose guide next; it copies from there
    if (c.photos) { ui.modal = { type: 'ai', view: 'photos', copy }; render(); return; }
    if (copy) Shell.aiCopy(true); else { ui.modal = null; render(); toast('Check-in saved: included in today\'s copies'); }
  };
  Shell.ckPhotos = (v) => { ui.ck.photos = ui.ck.photos === v ? null : v; render(); };
  Shell.photoGuide = () => { ui.modal = { type: 'ai', view: 'photos', copy: false, look: true }; render(); };
  Shell.photosDone = (copy) => { if (copy) Shell.aiCopy(true); else { ui.modal = null; render(); toast('Check-in saved: attach your photos when you paste the summary'); } };
  // --- notes from coach (ui.modal.view 'coach'): saved from AI replies by Import, sent back with each summary
  /** called by Import with the pasted reply: saves an opencoach-notes block if there is one -> the entry or null */
  Shell.aiNotesImport = (text) => {
    const e = CkCore.extractNotesBlock(text); if (!e) return null;
    aiMeta().coach = CkCore.addNotes(aiMeta().coach, e); Shell.save();
    return e;
  };
  Shell.coachOpen = () => { ui.modal = { type: 'ai', view: 'coach' }; render(); };
  Shell.coachDel = (t) => { if (!confirm('Delete this note? It also stops being sent with your summaries.')) return; aiMeta().coach = aiMeta().coach.filter(x => x.t !== t); Shell.save(); render(); };
  Shell.ckNotes = () => { ui.ckn = Object.assign({}, aiMeta().notes); ui.modal = { type: 'ai', view: 'notes', back: ui.modal && ui.modal.view === 'ck' ? 'ck' : null }; render(); };
  Shell.ckNote = (k, v) => { ui.ckn[k] = v; };
  Shell.ckNotesSave = () => {
    const n = {}; CkCore.STANDING.forEach(s => { const v = (ui.ckn[s.k] || '').trim(); if (v) n[s.k] = v; });
    aiMeta().notes = n; Shell.save(); const back = ui.modal.back; ui.ckn = null;
    ui.modal = back && ui.ck ? { type: 'ai', view: 'ck' } : null; render(); toast('Standing notes saved');
  };
  Shell.ckNotesBack = () => { const back = ui.modal.back; ui.ckn = null; ui.modal = back && ui.ck ? { type: 'ai', view: 'ck' } : null; render(); };
  Shell.aiPreview = () => { ui.modal = { type: 'ai', view: 'preview' }; render(); };
  Shell.aiHelp = () => { ui.modal = { type: 'ai', view: 'help' }; render(); };
  Shell.aiImport = () => { ui.modal = null; GAINS.aiImport(); };
  Shell.aiClose = () => { ui.modal = null; render(); };
  function aiModal() {
    const q = ui.modal, close = `<button class="ico ghost" aria-label="Close" onclick="Shell.aiClose()">✕</button>`;
    const sheet = (title, body) => `<div class="modal" onclick="if(event.target===this)Shell.aiClose()"><div class="sheet"><div class="row" style="margin-bottom:6px"><h1 class="sp" style="font-size:20px;margin:0">${title}</h1>${close}</div>${body}</div></div>`;
    if (q.view === 'ask') return sheet('Add a quick check-in?', `<div class="sm mut" style="margin-bottom:12px">About 30 seconds, like a check-in with a coach: sleep, stress, energy, motivation, hunger, time you have next block, pain, goal, plus any notes. It gives the AI the context your logs can't. Last answers are filled in.</div>
      <button class="pri" style="width:100%" onclick="Shell.ckOpen(true)">Check in, then copy</button>
      <button style="width:100%;margin-top:8px" onclick="Shell.aiCopy(true)">Copy without a check-in</button>
      <div class="xs dim" style="margin-top:10px">Standing notes (injuries, equipment, schedule) are included either way.</div>`);
    if (q.view === 'ck') {
      const f = ui.ck;
      const body = CkCore.QUESTIONS.map(qq => {
        const opts = qq.scale || qq.opts, cm = f.c[qq.k] || '', showCm = cm || f.open[qq.k];
        return `<div class="fb-q" style="margin-top:12px"><div class="row"><span class="xs mut sp">${esc(qq.label)}</span>${showCm ? '' : `<button class="xs ghost" style="min-height:24px;padding:0 4px" onclick="Shell.ckCmOpen('${qq.k}')">+ comment</button>`}</div>
          <div class="fb-opts" style="margin-top:4px">${opts.map(([v, l]) => `<button class="chip num ${f[qq.k] === v ? 'sel' : ''}" onclick="Shell.ckSet('${qq.k}',${typeof v === 'number' ? v : `'${v}'`})">${qq.scale ? v + (l ? ' <span class="xs" style="opacity:.7">' + esc(l) + '</span>' : '') : esc(l)}</button>`).join('')}</div>
          ${qq.where && f.pain && f.pain !== 'none' ? `<input style="margin-top:6px" placeholder="Where? e.g. left elbow on pressing" value="${esc(f.painWhere || '')}" oninput="Shell.ckText('painWhere',this.value)">` : ''}
          ${showCm ? `<input id="ckc_${qq.k}" style="margin-top:6px" placeholder="Comment (optional)" value="${esc(cm)}" oninput="Shell.ckCm('${qq.k}',this.value)">` : ''}</div>`;
      }).join('');
      const ph = `<div class="fb-q ckph" style="margin-top:12px;padding:10px 12px;border:1px solid var(--line);border-radius:12px"><div class="xs mut">Progress photos with this check-in?</div>
          <div class="fb-opts" style="margin-top:4px"><button class="chip ${f.photos === true ? 'sel' : ''}" onclick="Shell.ckPhotos(true)">Yes</button><button class="chip ${f.photos === false ? 'sel' : ''}" onclick="Shell.ckPhotos(false)">No</button></div>
          <div class="xs dim" style="margin-top:6px">${f.photos === true ? 'Next screen: the poses and how to take them. You attach the photos in your AI chat; the app never stores or sends them.' : 'The AI reviews body composition, definition and your photo setup, and the app keeps its notes for next time.'}</div></div>`;
      return sheet('Check-in', `<div class="xs mut">Tap what fits; skip anything. Tap again to clear.</div>${ph}${body}
        <div class="fb-q" style="margin-top:14px"><div class="xs mut">Anything else your coach should know?</div><textarea rows="3" style="margin-top:4px" placeholder="e.g. travel week 3, hate lunges, gym got a pendulum squat" oninput="Shell.ckText('notes',this.value)">${esc(f.notes || '')}</textarea></div>
        <button class="sm ghost" style="margin-top:8px;padding-left:2px" onclick="Shell.ckNotes()">Standing notes (injuries, equipment, schedule) ›</button>
        <button class="pri" style="width:100%;margin-top:10px" onclick="Shell.ckSave()">${f.photos === true ? 'Save · next: photo guide ›' : f.copy ? 'Save & copy summary' : 'Save check-in'}</button>`);
    }
    if (q.view === 'photos') {
      const lp = CkCore.lastPhoto(aiMeta().coach), fix = lp && [lp.photo.lighting, lp.photo.posing].filter(Boolean);
      return sheet('Check-in photos', `<div class="sm mut" style="margin-bottom:10px">Take these the same way every time, so each check-in compares with the last.</div>
        ${fix && fix.length ? `<div class="card notice xs" style="margin:0 0 10px;padding:9px 11px"><b>From your coach last time (${esc(new Date(lp.t).toLocaleDateString())}):</b> ${esc(fix.join(' · '))}</div>` : ''}
        <div class="poses">${CkCore.POSES.map(p => `<div class="pose"><div class="pose-fig">${poseSVG(p.k)}</div><div class="sp"><b class="sm">${esc(p.label)}</b>${p.opt ? ' <span class="chip" style="min-height:0;padding:1px 7px;font-size:11px">optional</span>' : ''}<div class="xs mut" style="margin-top:2px">${esc(p.cue)}</div></div></div>`).join('')}</div>
        <h2 style="margin-top:14px">Setup</h2>
        ${CkCore.PHOTO_TIPS.map(([t, d]) => `<div style="padding:7px 0;border-top:1px solid var(--line)"><b class="sm">${esc(t)}</b><div class="xs mut" style="margin-top:2px">${esc(d)}</div></div>`).join('')}
        <div class="card xs" style="margin:12px 0 0;padding:10px 12px"><b>Then:</b> paste the summary into your AI chat and attach the photos <b>in the same message</b>. When it replies, copy the reply and use <b>Import AI reply</b>: its photo review is saved to <b>Notes from coach</b> and sent with your next summary so it can compare.</div>
        <div class="xs dim" style="margin-top:8px">Photos stay on your phone and in the chat you choose. openCOACH never stores or uploads them.</div>
        ${q.look ? `<button class="pri" style="width:100%;margin-top:12px" onclick="Shell.aiClose()">Got it</button>` : `<button class="pri" style="width:100%;margin-top:12px" onclick="Shell.photosDone(${q.copy ? 'true' : 'false'})">${q.copy ? 'Copy summary' : 'Done'}</button>`}`);
    }
    if (q.view === 'coach') {
      const l = aiMeta().coach.slice().reverse(), ph = l.filter(e => e.photo);
      if (!l.length) return sheet('Notes from coach', `<div class="sm mut">Nothing yet. Copy your summary into ChatGPT, Claude or Gemini; its reply ends with a short <span class="num">opencoach-notes</span> block. Copy the reply, tap <b>Import AI reply</b> and paste: the takeaways land here, plus a photo review if you sent check-in photos.</div>
        <div class="sm mut" style="margin-top:8px">Every summary you copy afterwards includes the latest notes, so the AI builds on what it said last time.</div>
        <button style="width:100%;margin-top:12px" onclick="Shell.photoGuide()">How to take check-in photos</button>`);
      const tr = ph.filter(e => e.photo.bf).slice(0, 6).reverse();
      const row = (k, v) => v ? `<div class="xs" style="margin-top:5px"><span class="mut">${k}</span> ${esc(v)}</div>` : '';
      let h = '';
      if (ph.length) {
        const lagging = {}, improved = {};
        ph.slice(0, 4).forEach(e => { (e.photo.lagging || []).forEach(m => lagging[m] = (lagging[m] || 0) + 1); (e.photo.improved || []).forEach(m => improved[m] = (improved[m] || 0) + 1); });
        const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([m, n]) => esc(m) + (n > 1 ? ` <span class="dim">×${n}</span>` : '')).join(', ');
        h += `<h2 style="margin-top:6px">Photo trend</h2><div class="card" style="margin-bottom:10px">`
          + (tr.length ? `<div class="chips">${tr.map(e => `<span class="chip num">${esc(new Date(e.t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))} · ${esc(e.photo.bf)}</span>`).join('')}</div>` : '')
          + (Object.keys(improved).length ? `<div class="xs" style="margin-top:8px"><span class="mut">Improving</span> ${top(improved)}</div>` : '')
          + (Object.keys(lagging).length ? `<div class="xs" style="margin-top:4px"><span class="mut">Lagging</span> ${top(lagging)}</div>` : '')
          + `<div class="xs dim" style="margin-top:6px">From the last ${Math.min(4, ph.length)} photo review${ph.length === 1 ? '' : 's'}. AI estimates from photos are rough; your scale trend is the better number.</div></div>`;
      }
      h += '<h2>Notes</h2>' + l.map(e => {
        const p = e.photo;
        return `<div class="card" style="margin-bottom:10px"><div class="row"><b class="sm sp">${esc(new Date(e.t).toLocaleDateString())}</b>${p ? '<span class="chip" style="min-height:0;padding:1px 8px;font-size:11px">photo review</span>' : ''}<button class="ico ghost" aria-label="Delete" onclick="Shell.coachDel(${e.t})">✕</button></div>
          ${(e.notes || []).length ? `<ul class="sm" style="margin:6px 0 0 18px;padding:0">${e.notes.map(x => `<li style="margin-top:3px">${esc(x)}</li>`).join('')}</ul>` : ''}
          ${p ? `<div style="margin-top:8px;padding-top:6px;border-top:1px solid var(--line)">${row('Body fat', p.bf)}${row('Body composition', p.bodyComp)}${row('Definition', p.definition)}${row('Improved', (p.improved || []).join(', '))}${row('Lagging', (p.lagging || []).join(', '))}${row('Lighting', p.lighting)}${row('Posing', p.posing)}</div>` : ''}</div>`;
      }).join('');
      return sheet('Notes from coach', `<div class="xs mut" style="margin-bottom:8px">Saved from your imported AI replies. The 4 most recent go out with every summary so the AI can build on them.</div>${h}
        <button class="sm" style="width:100%;margin-top:4px" onclick="Shell.photoGuide()">How to take check-in photos</button>`);
    }
    if (q.view === 'notes') {
      const n = ui.ckn || {};
      return sheet('Standing notes', `<div class="sm mut" style="margin-bottom:6px">Saved and sent with every summary until you change them. The AI is told never to program against these.</div>
        ${CkCore.STANDING.map(st => `<label class="xs mut" style="display:block;margin-top:10px">${esc(st.label)}<textarea rows="2" style="margin-top:4px" placeholder="${esc(st.ph)}" oninput="Shell.ckNote('${st.k}',this.value)">${esc(n[st.k] || '')}</textarea></label>`).join('')}
        <div class="g2" style="margin-top:12px"><button onclick="Shell.ckNotesBack()">${q.back ? '‹ Back' : 'Cancel'}</button><button class="pri" onclick="Shell.ckNotesSave()">Save</button></div>`);
    }
    if (q.view === 'help') {
      const step = (n, t, d) => `<div class="row" style="align-items:flex-start;gap:12px;padding:10px 0;border-top:1px solid var(--line)"><span class="chip sel num" style="min-width:28px;text-align:center">${n}</span><div class="sp"><b class="sm">${t}</b><div class="xs mut" style="margin-top:3px">${d}</div></div></div>`;
      return `<div class="modal" onclick="if(event.target===this)Shell.aiClose()"><div class="sheet"><div class="row" style="margin-bottom:6px"><h1 class="sp" style="font-size:20px;margin:0">Using the AI coach summary</h1>${close}</div>
        <div class="sm mut" style="margin-bottom:8px">Get a second opinion on your setup from the AI you already use. Works best after 2 or more weeks of logging.</div>
        ${step(1, 'Copy', 'Tap <b>Copy summary</b>. It holds your check-in and standing notes, your current mesocycle (days, exercises, sets, rep ranges, priorities), your nutrition goal and targets, how much of the plan you actually did, your feedback, which lifts work for you and which stalled, and the last 28 days of food and weight.')}
        ${step(2, 'Check in (optional)', 'Copy asks for a 30-second check-in: sleep, stress, energy, motivation, hunger, days and minutes you have next block, pain, goal, and notes. Say yes to <b>progress photos</b> and you get the poses and setup to use; attach the photos in your AI chat. <b>Standing notes</b> (injuries, equipment, schedule, exercises you won’t do) are saved and sent every time. The AI sees trends across check-ins, like sleep 4→3→2.')}
        ${step(3, 'Paste', 'Open ChatGPT, Claude or Gemini, start a new chat and paste. The coaching instructions are already at the top, so you don’t need to type a question.')}
        ${step(4, 'Read the adherence part first', 'If it says the plan doesn’t fit your week (sessions running long, one day always skipped, weekend calories way off), fix that before adding volume.')}
        ${step(5, 'Push back and follow up', 'Ask "why?", tell it your schedule or equipment, or ask for a 4-day version. It only knows what is in the summary.')}
        ${step(6, 'Import the reply', 'Its answer ends with an <b>opencoach-notes</b> block (and an <b>opencoach</b> block when it gives you a program). Copy the reply, come back here, tap <b>Import AI reply</b> and paste. The notes, plus a photo review if you sent check-in photos, are saved to <b>Notes from coach</b> and sent with your next summary. A program is reviewed first: exercises it couldn’t match to your library get a Pick or Drop, then it opens in the builder as a new mesocycle or applied to your current block. Nothing changes until you save. No block? Ask it: “give me that as the opencoach block”.')}
        ${step(7, 'Repeat every block', 'Copy a fresh summary at the end of each mesocycle or after a weekly check-in, and compare.')}
        <div class="xs dim" style="margin-top:10px">AI suggestions are not medical advice and can be wrong. The summary includes training and diet data; only paste it into services you trust.</div>
        <button class="pri" style="width:100%;margin-top:12px" onclick="Shell.aiClose();Shell.aiCopy()">Copy summary</button></div></div>`;
    }
    const t = aiText();
    return `<div class="modal" onclick="if(event.target===this)Shell.aiClose()"><div class="sheet"><div class="row" style="margin-bottom:8px"><h1 class="sp" style="font-size:20px;margin:0">Summary preview</h1>${close}</div>
      <textarea readonly rows="16" style="font-size:12px;line-height:1.4;font-family:ui-monospace,Menlo,monospace" onfocus="this.select()">${esc(t)}</textarea>
      <div class="xs dim num" style="margin-top:6px">${t.length.toLocaleString()} characters</div>
      <div class="g2" style="margin-top:10px"><button class="pri" onclick="Shell.aiCopy()">Copy</button><button onclick="Shell.aiShare()">Share…</button></div></div></div>`;
  }

  // ---------- backup / import ----------
  function shareOrDownload(name, text, mime) {
    if (window.Native) { window.Native.shareFile(name, text); return; }
    const file = new File([text], name, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: name }).catch(() => { });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  }
  /** openGAINS kept its own bodyweight list; fold it into the weigh-ins without overwriting a scale entry. */
  function moveLegacyBW() {
    const l = GAINS.takeLegacyBW(); if (!l) return 0;
    const have = new Set(MACROS.weights().map(w => w.date)); let n = 0;
    l.forEach(e => { const dk = MC.dateKey(e.t); if (e.w > 0 && !have.has(dk)) { MACROS.upsertWeight(e.w, dk); have.add(dk); n++; } });
    return n;
  }
  Shell.backup = () => {
    const out = { app: 'openCOACH', v: 1, exported: Date.now(), gains: GAINS.state(), macros: MACROS.exportState(), shell: Object.assign({}, Shell.meta) };
    shareOrDownload('opencoach-backup-' + MC.dateKey() + '.json', JSON.stringify(out), 'application/json');
    Shell.meta.lastBackup = Date.now(); Shell.save(); render();
  };
  Shell.restore = (inp) => {
    const f = inp.files[0]; inp.value = ''; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const j = JSON.parse(rd.result); let msg;
        if (j && (j.app === 'openCOACH' || (j.gains && j.macros))) {
          if (!confirm('Restore this openCOACH backup?\n\nEverything on this device will be replaced.')) return;
          GAINS.replace(j.gains); MACROS.replace(j.macros); moveLegacyBW();
          Shell.meta = Object.assign({}, j.shell || {}, { legal: Shell.meta.legal || (j.shell || {}).legal }); msg = 'Backup restored';
        } else if (j && j.v && Array.isArray(j.exercises) && Array.isArray(j.sessions)) {
          const n = j.sessions.length;
          if (!confirm(`Import ${n} workout${n === 1 ? '' : 's'} from openGAINS?\n\nTraining data on this device is replaced. Nutrition is untouched; bodyweight is merged.`)) return;
          GAINS.replace(j); const b = moveLegacyBW();
          msg = `Imported ${n} workout${n === 1 ? '' : 's'}` + (b ? ` + ${b} bodyweight entr${b === 1 ? 'y' : 'ies'}` : '');
        } else if (j && j.v && Array.isArray(j.foods) && j.logs && typeof j.logs === 'object') {
          if (!confirm('Import this openMACROS backup?\n\nNutrition and body data on this device are replaced. Training is untouched; weigh-ins on dates the backup lacks are kept.')) return;
          const keep = MACROS.weights().slice(); MACROS.replace(j);
          const have = new Set(MACROS.weights().map(w => w.date));
          keep.forEach(w => { if (!have.has(w.date)) MACROS.weights().push(w); });
          msg = 'Imported openMACROS data';
        } else throw new Error('Not an openCOACH, openGAINS or openMACROS backup');
        MACROS.freezePast(); Shell.meta.tutorialSeen = TUTORIAL_V; Shell.save(); ui.modal = null; Shell.go('today'); toast(msg);
      } catch (e) { alert('Restore failed: ' + e.message); }
    };
    rd.readAsText(f);
  };
  Shell.reset = () => {
    if (!(confirm('Erase ALL openCOACH data on this device? Back up first if unsure.') && confirm('Really erase everything?'))) return;
    GAINS.reset(); MACROS.reset(); Shell.meta = { legal: Shell.meta.legal }; Shell.save(); Shell.startTour();
  };
  Shell.hideTip = () => { ui.tipHidden = true; render(); };

  // ---------- unified tutorial ----------
  const TI = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  function tourSteps() {
    const steps = [];
    if (isIOS && !isStandalone()) steps.push({
      tab: 'today', icon: TI('<path d="M12 3v12M8 7l4-4 4 4"/><rect x="4" y="11" width="16" height="10" rx="2.5"/>'),
      title: 'Install it first',
      body: 'Tap <b>Share</b> → <b>Add to Home Screen</b>, then open openCOACH from your home screen.',
      points: ['Runs full-screen, keeps the screen awake mid-workout, and works offline', 'Safari and the home-screen app keep <b>separate data</b>. Anything logged here won’t carry over'],
      next: 'Continue in Safari',
    });
    steps.push({
      tab: 'today', icon: TI('<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12.5l2.3 2.3 4.7-5"/>'),
      title: 'Welcome to openCOACH',
      body: 'Training, nutrition and bodyweight in one place. Each one feeds the others: your weigh-ins drive calorie coaching <i>and</i> your pull-up math.',
      demo: `<div class="g3 tour-loop"><div class="kpi"><div class="xs dim">Train</div><b class="sm">Log sets</b></div><div class="kpi"><div class="xs dim">Food</div><b class="sm">Log meals</b></div><div class="kpi"><div class="xs dim">Body</div><b class="sm">Weigh in</b></div></div>`,
      points: ['<b>Today</b> shows your next workout, today’s intake and your trend weight', 'The more consistently you log, the sharper the recommendations get'],
    });
    steps.push({
      tab: 'train', sub: 'meso', icon: TI('<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2.5v3M16 2.5v3M3 9.5h18M8 14h3M13 14h3M8 17.5h5"/>'),
      title: 'Build a training block',
      body: 'A mesocycle is 3–8 weeks, usually ending in a deload. <b>Guided setup</b> picks days, muscle priorities and split, then builds exercises and set counts.',
      demo: `<div class="card" style="margin:0;padding:10px 12px"><div class="row" style="padding:3px 0"><span class="sp sm">Back</span><span class="sm num mut">14 / 14</span><span class="chip P" style="margin-left:8px">Priority</span></div><div class="row" style="padding:3px 0"><span class="sp sm">Biceps</span><span class="sm num mut">10 / 10</span><span class="chip N" style="margin-left:8px">Normal</span></div></div>`,
      points: ['Priority muscles get the most weekly sets, Maintain the fewest', 'Edit, swap or reorder anything later under Train → Mesocycle'],
    });
    steps.push({
      tab: 'train', sub: 'train', icon: TI('<path d="M4 6h16M4 12h16M4 18h10"/><path d="M17 16.5l1.8 1.8 3.2-3.6"/>'),
      title: 'Logging a workout',
      body: 'Weights and reps come pre-filled. Adjust if needed, add RIR (reps in reserve) if you track it, then tap <b>○</b> to check the set off and start the rest timer.',
      demo: `<div class="card" style="margin:0;padding:10px 12px"><div class="setrow t-W"><span class="n">W</span><span class="kpi num sm" style="text-align:center;padding:8px 0">95</span><span class="kpi num sm" style="text-align:center;padding:8px 0">8</span><span class="kpi sm dim" style="text-align:center;padding:8px 0">–</span><span class="kpi sm" style="text-align:center;padding:8px 0">○</span></div><div class="setrow done"><span class="n">1</span><span class="kpi num sm" style="text-align:center;padding:8px 0">185</span><span class="kpi num sm" style="text-align:center;padding:8px 0">9</span><span class="kpi num sm" style="text-align:center;padding:8px 0">2</span><span class="kpi sm" style="text-align:center;padding:8px 0;color:var(--ok)">✓</span></div></div>`,
      points: ['Tap a <b>set number</b> to mark warm-up, drop, myo-reps or failure', '<b>⋯</b> on a movement: warm-up ramp, its own rest timer, or skip/remove it'],
    });
    steps.push({
      tab: 'train', sub: 'train', icon: TI('<path d="M4 19h16M5 15l4.5-4.5 3.5 3 6-7"/><path d="M15.5 6.5H19V10"/>'),
      title: 'Weights and volume adjust',
      body: 'Beat the top of the rep range on your last set and that lift’s weight goes up next week. After each muscle’s last set, rate pump, soreness, joints and workload to steer its set count.',
      demo: `<div class="row" style="gap:6px;flex-wrap:wrap"><span class="badge up num">↑ 185 → 200 · range exceeded</span><span class="badge rc num">2 RIR rec · 160 × 14</span><span class="badge up num">+1 set next week</span></div>`,
      points: ['First time in a workout? You get a 2 RIR recommendation from your last 6 sessions of that lift', 'Joint pain or still being sore always backs volume off'],
    });
    steps.push({
      tab: 'food', sub: 'log', icon: TI('<path d="M4 6h16M4 12h16M4 18h10"/><circle cx="18.5" cy="18" r="2.5"/>'),
      title: 'Logging food',
      body: 'Tap <b>+ Add</b> on any meal, or <b>Scan</b> a barcode from the top bar.',
      demo: `<div class="card" style="margin:0;padding:10px 12px"><div class="sec-h" style="padding-top:0">★ Favorites</div><div class="li"><div class="sp sm"><span class="fav">★</span> Chicken Breast (Cooked)</div><b class="sm num">186</b></div><div class="sec-h">Recent</div><div class="li"><div class="sp sm">Rolled Oats (Dry)</div><b class="sm num">150</b></div></div>`,
      points: ['Search your library, Open Food Facts, or USDA', '<b>Copy</b> meals from any earlier day, or use <b>Saved Meals</b>', '<b>Planner</b> splits your targets across meals and sizes the portions'],
    });
    steps.push({
      tab: 'food', sub: 'log', icon: TI('<path d="M4 19h16M5 15l4.5-4.5 3.5 3 6-7"/><path d="M15.5 6.5H19V10"/>'),
      title: 'Complete days drive coaching',
      body: 'Your expenditure is estimated from intake vs. weight trend, so only finished, fully logged days count.',
      demo: `<div class="card" style="margin:0;padding:10px 12px"><div class="row" style="gap:6px"><b class="sm">Coaching data</b><span class="chip ok-chip">Counted</span><span class="chip warn-chip">Partial</span></div><div class="xs mut" style="margin-top:4px">Bottom of each day on the Food log</div></div>`,
      points: ['Today never counts until it ends', 'Use <b>Mark complete</b> for a real low day, <b>Exclude</b> for a day you didn’t track'],
    });
    steps.push({
      tab: 'body', icon: TI('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 10a5 5 0 0 1 7 0M12 10l1.5-2"/>'),
      title: 'Weigh in, then check in',
      body: 'Weigh in most mornings. Daily noise is smoothed into a trend, and that trend is the bodyweight used everywhere in the app.',
      demo: `<div class="card notice row" style="margin:0"><div class="sp"><b class="sm">Weekly check-in ready</b><div class="xs mut">Review adaptive expenditure &amp; update targets</div></div><span class="chip sel">Check in</span></div>`,
      points: ['Every 7 days, review the update and <b>Apply</b> or <b>Keep current</b>', 'Pull-ups, dips and assisted machines use your trend weight for 1RM and progression'],
    });
    steps.push({
      tab: 'more', icon: TI('<ellipse cx="12" cy="6" rx="7.5" ry="3"/><path d="M4.5 6v12c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3V6"/><path d="M4.5 12c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3"/>'),
      title: 'Your data lives on this phone',
      body: 'No account needed. Back up from <b>More</b> so a reset or a new phone doesn’t cost you your history.',
      points: ['<b>Backup JSON</b> restores everything; CSVs are for spreadsheets', 'Coming from openGAINS or openMACROS? <b>Restore / import</b> takes their backups', '<b>AI coach summary</b> copies your plan and adherence for ChatGPT, Claude or Gemini', 'Replay this tour anytime from More'],
    });
    return steps;
  }
  function showStep(st) { ui.tab = st.tab; ui.morePage = null; if (st.sub) modOf(st.tab).tab = st.sub; }
  function shellModal() {
    if (ui.modal.type === 'ai') return aiModal();
    if (ui.modal.type !== 'tour') return '';
    const steps = tourSteps(), i = MC.clamp(ui.modal.i || 0, 0, steps.length - 1), st = steps[i], last = i === steps.length - 1;
    const cta = last ? (!MACROS.hasGoal() ? 'Set my nutrition goal' : !GAINS.hasActiveMeso() ? 'Build my first block' : 'Get started') : (st.next || 'Next');
    return `<div class="modal"><div class="sheet tour" ontouchstart="sui_tourT(event,0)" ontouchend="sui_tourT(event,1)">
      <div class="row" style="margin-bottom:4px"><span class="xs dim num sp">${i + 1} of ${steps.length}</span><button class="sm ghost" onclick="Shell.endTour(false)">Skip</button></div>
      <div class="tour-step" key="${i}">
        <div class="tour-ic">${st.icon}</div>
        <b class="tour-h">${st.title}</b>
        <p class="sm mut tour-p">${st.body}</p>
        ${st.demo ? `<div class="tour-demo" aria-hidden="true">${st.demo}</div>` : ''}
        ${st.points ? `<ul class="tour-pts">${st.points.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
      </div>
      <div class="tour-dots">${steps.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="g2"><button ${i === 0 ? 'disabled' : ''} onclick="Shell.tourStep(-1)">Back</button><button class="pri" onclick="${last ? 'Shell.endTour(true)' : 'Shell.tourStep(1)'}">${cta}</button></div>
    </div></div>`;
  }
  Shell.startTour = () => { GAINS.closeModal(); MACROS.closeModal(); ui.modal = { type: 'tour', i: 0 }; showStep(tourSteps()[0]); render(); window.scrollTo(0, 0); };
  Shell.tourStep = (d) => {
    if (!ui.modal || ui.modal.type !== 'tour') return;
    const steps = tourSteps(), i = MC.clamp((ui.modal.i || 0) + d, 0, steps.length - 1);
    if (i === ui.modal.i) return;
    ui.modal.i = i; showStep(steps[i]); render(); window.scrollTo(0, 0);
  };
  Shell.endTour = (cta) => { // Skip and finish both count as seen
    Shell.meta.tutorialSeen = TUTORIAL_V; Shell.save(); ui.modal = null;
    if (cta && !MACROS.hasGoal()) { M.startWiz(); return; }
    if (cta && !GAINS.hasActiveMeso()) { G.newMeso(); return; }
    Shell.go('today');
  };
  let tourX = null, tourY = null;
  window.sui_tourT = (e, end) => { // horizontal swipe between tour steps
    const t = e.changedTouches && e.changedTouches[0]; if (!t) return;
    if (!end) { tourX = t.clientX; tourY = t.clientY; return; }
    if (tourX == null) return;
    const dx = t.clientX - tourX, dy = t.clientY - tourY; tourX = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) Shell.tourStep(dx < 0 ? 1 : -1);
  };

  // ---------- boot ----------
  // iOS keyboard overlays fixed elements instead of resizing them; track the visible viewport so
  // bottom sheets shrink to the space above the keyboard.
  const vv = window.visualViewport;
  function fitVV() { if (!vv) return; const r = document.documentElement.style; r.setProperty('--vvh', vv.height + 'px'); r.setProperty('--vvt', vv.offsetTop + 'px'); }
  if (vv) { vv.addEventListener('resize', fitVV); vv.addEventListener('scroll', fitVV); fitVV(); }

  // Keyboard up → hide the tab bar and rest timer. On iOS, position:fixed bars follow the layout viewport
  // and get stranded mid-screen while the keyboard is open (or right after it closes).
  function typing(el) { return !!el && (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|file|range)$/.test(el.type))); }
  var kbT = null; // var/function: render() can run kbSync before boot reaches this line
  document.addEventListener('focusin', (e) => { if (typing(e.target)) { clearTimeout(kbT); document.body.classList.add('kb'); } });
  // Show the bars again once nothing is being typed in. Called on focusout, but also after every render,
  // tap and viewport change: when a re-render (select onchange, filters, sheets) replaces the focused
  // field, iOS/WebKit never fires focusout and the tab bar stayed hidden until the next text field.
  function kbSync(delay) {
    clearTimeout(kbT);
    if (!document.body.classList.contains('kb')) return;
    // focus moving input→input fires focusout then focusin; wait a beat before showing the bars again
    kbT = setTimeout(() => {
      if (typing(document.activeElement)) return;
      document.body.classList.remove('kb');
      window.scrollTo(window.scrollX, window.scrollY); // nudge iOS to re-anchor fixed elements
    }, delay == null ? 120 : delay);
  }
  document.addEventListener('focusout', () => kbSync());
  document.addEventListener('pointerdown', () => kbSync(250), true);
  if (vv) vv.addEventListener('resize', () => kbSync(150));

  Shell.applyTheme();
  if (window.matchMedia) { const mq = matchMedia('(prefers-color-scheme: light)'); const f = () => { if (Shell.theme() === 'auto') Shell.applyTheme(); }; mq.addEventListener ? mq.addEventListener('change', f) : mq.addListener && mq.addListener(f); }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
  // ---- updates (web/PWA only; the store apps ship their files inside the app) ----
  // iOS keeps a home-screen app alive in the background for days and never "navigates", so the browser's
  // own update check rarely runs. Check on every resume and every 30 min; when a new version takes over,
  // reload at a safe moment (app backgrounded) or offer a button now.
  if (!window.Native && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      const check = () => reg.update().catch(() => { });
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
      setInterval(check, 30 * 60e3);
    }).catch(() => { });
    let hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) { hadController = true; return; } // very first install, nothing to refresh
      Shell.updateReady = true;
      if (document.visibilityState === 'hidden') { location.reload(); return; }
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') location.reload(); }, { once: true });
      render();
    });
  }
  Shell.reloadNow = () => location.reload();
  Shell.checkUpdate = async () => {
    try {
      const reg = 'serviceWorker' in navigator && await navigator.serviceWorker.getRegistration();
      if (!reg) { location.reload(); return; }
      toast('Checking…'); await reg.update();
      setTimeout(() => { if (!Shell.updateReady && !reg.installing && !reg.waiting) toast('You\'re on the latest version'); }, 2500);
    } catch (e) { toast('Couldn\'t check (offline?)'); }
  };

  const moved = moveLegacyBW();
  MACROS.freezePast(); // finished days keep the targets they had
  // people arriving with data (legacy apps on this origin, or a restore) skip the first-run tour
  if (Shell.meta.tutorialSeen == null) Shell.meta.tutorialSeen = (GAINS.hasData() || MACROS.hasData()) ? TUTORIAL_V : 0;
  Shell.ready = true; Shell.save();
  if (GAINS.state().active) ui.tab = 'train'; // resume a workout in progress
  if ((+Shell.meta.tutorialSeen || 0) < TUTORIAL_V && !GAINS.state().active) { ui.modal = { type: 'tour', i: 0 }; showStep(tourSteps()[0]); }
  render();
  if (window.Pro) Pro.init();
  if (Shell.fromLegacy) toast('Brought over your openGAINS / openMACROS data' + (moved ? ` (+${moved} bodyweight)` : ''));
  window.__S = () => ({ gains: GAINS.state(), macros: MACROS.state(), shell: Shell.meta }); // debug hook for tests
})();
