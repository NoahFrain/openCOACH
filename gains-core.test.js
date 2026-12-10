const C = require('./gains-core.js');
const assert = require('assert');
const S = (w, r, rir) => ({ w, r, rir: rir ?? '', done: true });

// 1) recommend: single instance, 8 reps @ 180, RIR logged 2 -> e1 = 180*(1+10/30)=240; target 6-10 mid 8 +2 => 240/(1+10/30)=180
let r = C.recommend([{ sets: [S(180, 8, 2)] }], { min: 6, max: 10 }, { inc: 10 });
assert.strictEqual(r.w, 180); assert.strictEqual(r.reps, 8); assert.strictEqual(r.n, 1);

// 2) Same history, but 12-15 range: mid 13.5 -> 14 reps +2 = 16 -> 240/(1+16/30)=156.5 -> round to 10 = 160
r = C.recommend([{ sets: [S(180, 8, 2)] }], { min: 12, max: 15 }, { inc: 10 });
assert.strictEqual(r.reps, 14); assert.strictEqual(r.w, 160);

// 3) missing RIR assumes 1
r = C.recommend([{ sets: [S(180, 9)] }], { min: 6, max: 10 }, { inc: 5 }); // eff 10 -> same e1 240
assert.strictEqual(r.e1, 240);

// 4) only last 6 instances, newest weighted more
const inst = [300, 240, 240, 240, 240, 240, 9999].map(w => ({ sets: [S(w, 10, 0)] })); // 7th ignored
r = C.recommend(inst, { min: 8, max: 12 }, { inc: 0.01 });
const W = C.REC_WEIGHTS, e = [300, 240, 240, 240, 240, 240].map(w => w * (1 + 10 / 30));
const exp = e.reduce((a, v, i) => a + v * W[i], 0) / W.reduce((a, b) => a + b, 0);
assert.ok(Math.abs(r.e1 - exp) < 0.02, r.e1 + ' vs ' + exp); assert.strictEqual(r.n, 6);

// 5) best set per instance, bodyweight-only history -> null
assert.strictEqual(C.recommend([{ sets: [S(0, 12)] }], { min: 8, max: 12 }, {}), null);
r = C.recommend([{ sets: [S(100, 12, 0), S(100, 8, 0)] }], { min: 8, max: 12 }, { inc: 5 });
assert.strictEqual(r.e1, 140);

// 6) high reps past 20 still count (cap 30)
r = C.recommend([{ sets: [S(20, 22, 2)] }], { min: 12, max: 20 }, { inc: 2.5 });
assert.ok(r && r.w > 0);

// 7) suggest: no same-workout prev + rec -> mode rec
let sg = C.suggest({ min: 12, max: 15 }, null, { n: 3, rec: { w: 160, reps: 14 } });
assert.strictEqual(sg.mode, 'rec'); assert.deepStrictEqual(sg.sets[0], { w: 160, r: 14 });
// no prev, no rec -> new
assert.strictEqual(C.suggest({ min: 12, max: 15 }, null, { n: 3 }).mode, 'new');
// same-workout prev present -> double progression unchanged, rec ignored for prefill
sg = C.suggest({ min: 6, max: 10 }, [S(185, 8), S(185, 8), S(185, 11)], { n: 3, rir: 2, trigger: 'exceed', inc: 5, rec: { w: 100, reps: 8 } });
assert.strictEqual(sg.mode, 'up'); assert.strictEqual(sg.to, 200);

// ---------- v8 ----------
// set types: warm-ups and drop sets don't drive progression
sg = C.suggest({ min: 6, max: 10 }, [{ w: 95, r: 15, done: true, t: 'W' }, S(185, 8), S(185, 8), { w: 135, r: 14, done: true, t: 'D' }], { n: 3, rir: 2, trigger: 'exceed', inc: 5 });
assert.strictEqual(sg.mode, 'hold', 'drop set must not trigger an increase'); assert.strictEqual(sg.from, 185);
r = C.recommend([{ sets: [{ w: 300, r: 10, done: true, t: 'W' }, S(180, 8, 2)] }], { min: 6, max: 10 }, { inc: 10 });
assert.strictEqual(r.e1, 240, 'warm-up excluded from rec');
// failure set with blank RIR counts as 0 RIR
r = C.recommend([{ sets: [{ w: 180, r: 10, done: true, t: 'F', rir: '' }] }], { min: 6, max: 10 }, { inc: 10 });
assert.strictEqual(r.e1, 240);
// volume: warm-ups excluded, drop sets counted
const exById = { a: { muscle: 'Back' } };
assert.deepStrictEqual(C.hardSetsByMuscle([{ items: [{ exId: 'a', sets: [{ done: true, t: 'W' }, { done: true }, { done: true, t: 'D' }] }] }], exById), { Back: 2 });

// load model
assert.strictEqual(C.effW(25, 'bw', 180), 205); assert.strictEqual(C.effW(60, 'assist', 180), 120); assert.strictEqual(C.effW(60, 'assist', 0), 0);
assert.strictEqual(C.fromEff(130, 'assist', 180, 10), 50); assert.strictEqual(C.fromEff(198, 'bw', 180, 5), 20);
// weighted pull-ups: BW 180 +0 for 13 on 6-10 -> added load goes up
sg = C.suggest({ min: 6, max: 10 }, [S(0, 10), S(0, 11), S(0, 13)], { n: 3, rir: 2, trigger: 'exceed', inc: 5, load: 'bw', bw: 180 });
assert.strictEqual(sg.mode, 'up'); assert.ok(sg.to >= 5 && sg.to <= 20, 'added ' + sg.to);
// assisted pull-up: assist 60, beat range -> less assistance
sg = C.suggest({ min: 6, max: 10 }, [S(60, 11), S(60, 11), S(60, 12)], { n: 3, rir: 2, trigger: 'exceed', inc: 10, load: 'assist', bw: 180 });
assert.strictEqual(sg.mode, 'up'); assert.ok(sg.to < 60 && sg.to >= 40, 'assist ' + sg.to);
// assisted, no bodyweight: one step less assistance
sg = C.suggest({ min: 6, max: 10 }, [S(60, 12)], { n: 1, trigger: 'exceed', inc: 10, load: 'assist', bw: 0 });
assert.strictEqual(sg.to, 50);
// assisted, below range with dropBelow -> MORE assistance
sg = C.suggest({ min: 6, max: 10 }, [S(40, 4)], { n: 1, trigger: 'exceed', inc: 10, load: 'assist', bw: 180, dropBelow: true });
assert.strictEqual(sg.mode, 'down'); assert.strictEqual(sg.to, 50);
// analytics use effective load: bodyweight pull-ups at 0 added now produce an e1RM
const ser = C.exerciseSeries([{ start: 1, items: [{ exId: 'p', sets: [S(0, 10)] }] }], 'p', { mode: 'bw', bwAt: () => 180 });
assert.strictEqual(ser.length, 1); assert.strictEqual(ser[0].e1, 240);

// warm-ups
assert.deepStrictEqual(C.warmups(225, { inc: 5, bar: 45 }), [{ w: 110, r: 8 }, { w: 155, r: 4 }, { w: 190, r: 2 }]);
assert.deepStrictEqual(C.warmups(65, { inc: 5, bar: 45 }), [{ w: 45, r: 8 }, { w: 55, r: 2 }]); // bar floor, dedupe
assert.deepStrictEqual(C.warmups(20, { inc: 5 }), [{ w: 10, r: 8 }, { w: 15, r: 2 }]);
assert.deepStrictEqual(C.warmups(5, { inc: 5 }), []);

// feedback -> delta
const F = (pump, sore, joint, work) => ({ pump, sore, joint, work });
assert.strictEqual(C.volumeDelta(F('mod', 'early', 'none', 'good')), 0, 'moderate pump + good workload holds');
assert.strictEqual(C.volumeDelta(F('low', 'none', 'none', 'easy')), 1, 'never more than +1');
assert.strictEqual(C.volumeDelta(F('low', 'early', 'none', 'good')), 1);
assert.strictEqual(C.volumeDelta(F('mod', 'none', 'none', 'easy')), 1);
assert.strictEqual(C.volumeDelta(F('great', 'early', 'none', 'easy')), 0, 'great pump holds');
assert.strictEqual(C.volumeDelta(F('low', 'early', 'none', 'hard')), 0, 'pushed limits holds');
assert.strictEqual(C.volumeDelta(F('low', 'ontime', 'none', 'easy')), 0);
assert.strictEqual(C.volumeDelta(F('low', 'none', 'some', 'easy')), 0);
assert.strictEqual(C.volumeDelta(F('great', 'none', 'high', 'easy')), -1);
assert.strictEqual(C.volumeDelta(F('mod', 'still', 'none', 'good')), -1);
assert.strictEqual(C.volumeDelta(F('low', 'none', 'none', 'easy'), 'M'), 0, 'maintain never adds');
assert.strictEqual(C.volumeDelta({ pump: 'low' }), 0, 'incomplete answers do nothing');
// distribution: adds to fewest, cuts from most, respects cap and floor of 1
let its = [{ sets: 3 }, { sets: 2 }];
assert.deepStrictEqual(C.distributeSets(its, 2, 9), [{ i: 0, from: 3, to: 4 }, { i: 1, from: 2, to: 3 }]);
its = [{ sets: 4 }, { sets: 4 }]; assert.deepStrictEqual(C.distributeSets(its, 1, 8), []);
its = [{ sets: 1 }, { sets: 3 }]; assert.deepStrictEqual(C.distributeSets(its, -1), [{ i: 1, from: 3, to: 2 }]);
its = [{ sets: 1 }]; assert.deepStrictEqual(C.distributeSets(its, -1), []);

// CSV keeps original column order and appends new columns
assert.deepStrictEqual(C.CSV_COLS.slice(-4), ['Set Type', 'Load Type', 'Bodyweight', 'Effective Load']);
const csv = C.toCSV([{ start: 0, name: 'Pull', items: [{ exId: 'p', min: 6, max: 10, sets: [{ w: 25, r: 8, done: true, t: '' }] }] }], { p: { name: 'Pull Up', muscle: 'Back', load: 'bw' } }, {}, 'lb', () => 180);
assert.ok(csv.split('\n')[1].endsWith('Working,Bodyweight + added,180,205'), csv);

// ---------- volume model v9 ----------
// overlap: donor sets credit receivers at their fraction
assert.strictEqual(C.indirectSets('Biceps', { Back: 12 }), 6);
assert.strictEqual(C.indirectSets('Glutes', { Quads: 10, Hamstrings: 8 }), 9);
assert.strictEqual(C.indirectSets('Chest', { Back: 12 }), 0);
const dt = C.directTargets({});
assert.strictEqual(dt.Biceps, 4, 'biceps 10 effective - 6 from 12 back sets');
assert.strictEqual(dt.Triceps, 5, 'triceps 10 effective - 5 from 10 chest sets');
assert.strictEqual(dt.Glutes, 0, 'squats + hinges cover Normal glutes');
assert.ok(Object.values(dt).every(v => v !== 1), 'no lone weekly sets');
// Priority keeps direct work even when compounds would cover it
assert.ok(C.directTargets({ Glutes: 'P' }).Glutes >= Math.ceil(C.weeklyTarget('Glutes', 'P') * 0.4));
// a smaller donor means more direct work for the receiver
assert.ok(C.directTargets({ Back: 'M' }).Biceps > dt.Biceps);
// effective volume adds half of donor sets
assert.strictEqual(C.effectiveVolume({ Back: 12, Biceps: 4 }).Biceps, 10);
// all-Normal weekly direct total stays in a sane band
const tot = Object.values(dt).reduce((a, b) => a + b, 0);
assert.ok(tot >= 65 && tot <= 90, 'weekly direct total ' + tot);

// priority limit
assert.strictEqual(C.nextPrio({}, 'Chest'), 'P');
assert.strictEqual(C.nextPrio({ Chest: 'P', Back: 'P', Quads: 'P' }, 'Biceps'), 'P', 'no hard limit: a 4th priority is allowed (the UI warns)');
assert.strictEqual(C.nextPrio({ Chest: 'P', Back: 'P', Quads: 'P' }, 'Chest'), 'M');
assert.strictEqual(C.nextPrio({ Chest: 'M' }, 'Chest'), 'N');
assert.strictEqual(C.prioCount({ Chest: 'P', Back: 'N', Quads: 'P' }), 2);

// generated plans: sessions balanced and sized sensibly for 2-6 days
const lib = Object.keys(C.VOL).flatMap(m => [1, 2, 3, 4].map(i => ({ id: m + i, muscle: m, min: 8, max: 12 })));
const byId = Object.fromEntries(lib.map(e => [e.id, e]));
const PRIOS = [{}, { Chest: 'P', Back: 'P', 'Side Delts': 'P' }, { Quads: 'P', Hamstrings: 'P', Glutes: 'P' }];
for (const prio of PRIOS) for (const type of ['full', 'upper-lower']) for (let n = 2; n <= 6; n++) {
  const plan = C.generatePlan({ days: n, prio, type, exercises: lib });
  const per = plan.map(d => d.items.reduce((a, it) => a + it.sets, 0));
  const tag = type + ' ' + n + 'd ' + JSON.stringify(prio) + ' ' + per.join('/');
  assert.strictEqual(plan.length, n, tag);
  if (n >= 3) assert.ok(Math.max(...per) <= 32, 'session too big: ' + tag);
  if (type === 'full') assert.ok(Math.max(...per) - Math.min(...per) <= 4, 'unbalanced: ' + tag);
  // no muscle over its per-session cap in any day
  for (const d of plan) {
    const pm = {}; d.items.forEach(it => { const mu = byId[it.exId].muscle; pm[mu] = (pm[mu] || 0) + it.sets; });
    for (const mu in pm) assert.ok(pm[mu] <= C.sessionCap(mu, prio[mu] || 'N'), mu + ' over cap: ' + tag);
  }
}
// all-Normal 3-day full body: the old generator built 46/40/48
const p3 = C.generatePlan({ days: 3, prio: {}, type: 'full', exercises: lib }).map(d => d.items.reduce((a, it) => a + it.sets, 0));
assert.ok(Math.max(...p3) <= 28, '3-day full body ' + p3.join('/'));

// feedback room: per-session cap, weekly ceiling, session size
assert.strictEqual(C.addRoom({ muscle: 'Chest', prio: 'N', items: [{ sets: 3 }], weekSets: 10, daySets: 20 }), 6);
assert.strictEqual(C.addRoom({ muscle: 'Chest', prio: 'N', items: [{ sets: 3 }], weekSets: 16, daySets: 20 }), 3, 'weekly ceiling reached');
assert.strictEqual(C.addRoom({ muscle: 'Chest', prio: 'N', items: [{ sets: 3 }], weekSets: 10, daySets: 30 }), 3, 'session full');
assert.strictEqual(C.addRoom({ muscle: 'Chest', prio: 'P', items: [{ sets: 3 }], weekSets: 10, daySets: 20 }), 8, 'priority cap +2');
its = [{ sets: 3 }]; assert.deepStrictEqual(C.distributeSets(its, 1, C.addRoom({ muscle: 'Chest', prio: 'N', items: its, weekSets: 10, daySets: 30 })), []);
// generator exercise choice on the real library
{
  const real = C.seedExercises(), rb = Object.fromEntries(real.map(e => [e.id, e]));
  for (const prio of PRIOS) for (const type of ['full', 'upper-lower']) for (let n = 2; n <= 6; n++) {
    const plan = C.generatePlan({ days: n, prio, type, exercises: real });
    const tag = type + ' ' + n + 'd ' + JSON.stringify(prio);
    const all = plan.flatMap(d => d.items.map(it => rb[it.exId]));
    for (const d of plan) {
      const pats = d.items.map(it => rb[it.exId].muscle + '|' + C.patternOf(rb[it.exId]));
      assert.strictEqual(new Set(pats).size, pats.length, 'duplicate pattern in ' + d.name + ': ' + tag);
      if (/^Upper/.test(d.name)) {
        const mus = new Set(d.items.map(it => rb[it.exId].muscle));
        assert.ok(mus.has('Chest') && mus.has('Back'), d.name + ' needs a push and a pull: ' + tag);
      }
    }
    assert.ok(!all.some(e => e.load === 'assist'), 'assisted lift alongside bodyweight version: ' + tag);
    assert.ok(!all.some(e => /^Deadlift/.test(e.name)), 'deadlift auto-programmed: ' + tag);
    const ham = all.filter(e => e.muscle === 'Hamstrings');
    if (ham.length >= 2) assert.ok(ham.some(e => C.patternOf(e) === 'legcurl') && ham.some(e => C.patternOf(e) === 'hinge'), 'hamstrings need a hinge and a curl: ' + tag);
  }
  // used the assisted machine last meso: keep it, drop the bodyweight version
  const ap = real.find(e => e.name === 'Assisted Pull Up (Machine)');
  const plan = C.generatePlan({ days: 4, prio: {}, type: 'upper-lower', exercises: real, prefer: new Set([ap.id]) });
  const names = plan.flatMap(d => d.items.map(it => rb[it.exId].name));
  assert.ok(names.includes('Assisted Pull Up (Machine)') && !names.includes('Pull Up'), names.join(', '));
}
// pattern / isolation: editor overrides beat the name guess
assert.strictEqual(C.patternOf({ id: 'u1', name: 'Landmine Press' }), 'x:u1', 'unknown name is its own pattern');
assert.strictEqual(C.patternOf({ id: 'u1', name: 'Landmine Press', pat: 'incline' }), 'incline');
assert.strictEqual(C.isIso({ name: 'Landmine Press' }), false, 'unknown custom lift counts as compound');
assert.strictEqual(C.isIso({ name: 'Landmine Press', pat: 'fly' }), true);
assert.strictEqual(C.isIso({ name: 'Chest Fly (Cable)', iso: false }), false, 'checkbox wins over pattern');
assert.strictEqual(C.guessPattern('Pendlay Row'), 'row'); assert.strictEqual(C.guessPattern('Nordic Curl'), 'legcurl'); assert.strictEqual(C.guessPattern('Cable Crossover'), 'fly');
// credit only from compound donor sets; forearms still get credit from every curl
assert.strictEqual(C.indirectSets('Triceps', { Chest: 10 }, { Chest: 6 }), 3);
assert.strictEqual(C.indirectSets('Triceps', { Chest: 10 }), 5, 'no compound map: every set counts');
assert.strictEqual(C.indirectSets('Forearms', { Back: 8, Biceps: 8 }, { Back: 8, Biceps: 0 }), 4);
assert.strictEqual(C.effectiveVolume({ Chest: 10, Triceps: 4 }, { Chest: 6 }).Triceps, 7);
// same-day check is per muscle: a hamstring "curl" doesn't block a biceps curl
{
  const lib2 = C.seedExercises().concat([{ id: 'unordic', name: 'Nordic Curl', muscle: 'Hamstrings', type: 'Bodyweight', load: 'bw', min: 5, max: 10, inc: 5, pat: 'legcurl' }]);
  const rb2 = Object.fromEntries(lib2.map(e => [e.id, e]));
  for (const d of C.generatePlan({ days: 3, prio: {}, type: 'full', exercises: lib2 })) {
    const bi = d.items.filter(it => rb2[it.exId].muscle === 'Biceps');
    if (bi.length) assert.ok(bi.some(it => /Curl/.test(rb2[it.exId].name)), d.name);
  }
}
// pass 2: a plan with isolation donor sets gets more direct receiver work than credit-everything would give
{
  const real = C.seedExercises(), rb = Object.fromEntries(real.map(e => [e.id, e]));
  const plan = C.generatePlan({ days: 5, prio: {}, type: 'upper-lower', exercises: real });
  const dir = C.planVolume(plan, rb), comp = C.planVolume(plan, rb, e => !C.isIso(e)), eff = C.effectiveVolume(dir, comp);
  for (const mu of ['Triceps', 'Biceps', 'Glutes', 'Rear Delts']) assert.ok(eff[mu] >= C.weeklyTarget(mu, 'N') - 2, mu + ' effective ' + eff[mu]);
}
console.log('core v9: all tests passed');

// ---------- templates: every exercise name resolves against the seed library ----------
{
  const lib = C.seedExercises(), byName = Object.fromEntries(lib.map(e => [e.name, e]));
  for (const p of C.PROGRAMS) {
    assert.ok(p.id && p.name && p.group && p.tag, 'program meta ' + p.name);
    assert.ok(C.prioCount(p.prio) <= C.MAX_PRIO, 'too many priorities: ' + p.name);
    for (const [dn, items] of p.days) for (const it of items) assert.ok(byName[it[0]], `${p.name} / ${dn}: unknown exercise ${it[0]}`);
    // no day silly-big, and every program trains legs at least once (yes, even the superhero)
    const vol = C.planVolume(p.days.map(([, items]) => ({ items: items.map(it => ({ exId: byName[it[0]].id, sets: it[1] })) })), Object.fromEntries(lib.map(e => [e.id, e])));
    assert.ok(vol.Quads > 0 || vol.Glutes > 0, 'no legs: ' + p.name);
    p.days.forEach(([dn, items]) => assert.ok(items.reduce((a, it) => a + it[1], 0) <= 26, 'day too big: ' + p.name + ' / ' + dn));
  }
  assert.strictEqual(new Set(C.PROGRAMS.map(p => p.id)).size, C.PROGRAMS.length, 'program ids unique');
  for (const w of C.WORKOUTS) for (const it of w.items) assert.ok(byName[it[0]], `${w.name}: unknown exercise ${it[0]}`);
  assert.strictEqual(new Set(C.WORKOUTS.map(w => w.id)).size, C.WORKOUTS.length, 'workout ids unique');
  assert.ok(C.WORKOUTS.find(w => w.id === 'pool').rest === 45, 'pool party keeps rests short');
  // resolveItem: names -> plan items, rep range override, missing names reported
  const r1 = C.resolveItem(['Lateral Raise (Dumbbell)', 3, 15, 20], byName);
  assert.deepStrictEqual([r1.sets, r1.min, r1.max], [3, 15, 20]);
  const r2 = C.resolveItem(['Bench Press (Barbell)', 4], byName);
  assert.deepStrictEqual([r2.exId, r2.min, r2.max], [byName['Bench Press (Barbell)'].id, 6, 10]);
  assert.deepStrictEqual(C.resolveItem(['Nope Curl', 3], byName), { missing: 'Nope Curl' });
  assert.strictEqual(C.resolveItem({ exId: 'x1', sets: 2, min: 8, max: 12 }, byName).exId, 'x1');
  // ~40 s per set + rest, rounded to 5 min: 18 sets at 45 s rest ≈ 25 min
  assert.strictEqual(C.estMinutes([{ sets: 10 }, { sets: 8 }], 45), 25);
  assert.strictEqual(C.estMinutes([{ sets: 3 }], null, () => 120), 10);
  assert.strictEqual(C.TEMPLATES['Upper / Lower 4-day'].length, 4, 'legacy TEMPLATES shape');
}

// ---------- week over week ----------
{
  const D = (w, r, t) => ({ w, r, rir: '', done: true, t: t || '' });
  const last = C.perfSummary([D(185, 8), D(185, 8), D(185, 11), D(95, 12, 'W')], { mode: 'ext' });
  assert.strictEqual(last.n, 3, 'warm-ups are not hard sets');
  assert.strictEqual(last.reps, 27); assert.strictEqual(last.vol, 185 * 27);
  assert.deepStrictEqual(last.top, { w: 185, r: 11 });
  assert.ok(Math.abs(last.e1 - 185 * (1 + 11 / 30)) < 0.01);
  // drop sets count toward reps/volume but not e1RM
  const withDrop = C.perfSummary([D(185, 8), D(300, 1, 'D')], { mode: 'ext' });
  assert.ok(Math.abs(withDrop.e1 - 185 * (1 + 8 / 30)) < 0.01); assert.strictEqual(withDrop.n, 2);
  // up: 200x6 (e1 240) vs 185x11 (e1 252.8) is down ~5%; 200x9 is up
  let c = C.wowCompare(last, C.perfSummary([D(200, 6)], { mode: 'ext' }));
  assert.strictEqual(c.dir, 'down'); assert.strictEqual(c.basis, 'e1');
  c = C.wowCompare(last, C.perfSummary([D(200, 9)], { mode: 'ext' }));
  assert.strictEqual(c.dir, 'up'); assert.ok(c.pct > 0);
  c = C.wowCompare(last, C.perfSummary([D(185, 11)], { mode: 'ext' }));
  assert.strictEqual(c.dir, 'flat'); assert.strictEqual(c.pct, 0);
  assert.strictEqual(C.wowCompare(last, C.perfSummary([], { mode: 'ext' })), null, 'nothing done yet');
  // bodyweight lift with no weigh-ins: e1 is zero for assisted, falls back to reps on shared sets
  const a1 = C.perfSummary([D(40, 8), D(40, 7)], { mode: 'assist', bw: 0 }), a2 = C.perfSummary([D(40, 9)], { mode: 'assist', bw: 0 });
  c = C.wowCompare(a1, a2); assert.strictEqual(c.basis, 'reps'); assert.strictEqual(c.dir, 'up'); assert.strictEqual(c.diff, 1);
  // assisted with bodyweight: less assistance at the same reps is stronger
  c = C.wowCompare(C.perfSummary([D(50, 8)], { mode: 'assist', bw: 180 }), C.perfSummary([D(40, 8)], { mode: 'assist', bw: 180 }));
  assert.strictEqual(c.dir, 'up');
  // trend: +2/week for 4 weeks -> ~+2/wk, needs 3 points over a week
  const t0 = Date.UTC(2026, 10, 1), wk = C.WEEK;
  const tr = C.e1Trend([0, 1, 2, 3].map(i => ({ t: t0 + i * wk, e1: 200 + 2 * i })));
  assert.ok(Math.abs(tr.perWeek - 2) < 1e-6); assert.ok(Math.abs(tr.base - 206) < 1e-6); assert.ok(Math.abs(tr.at(4) - 214) < 1e-6);
  assert.strictEqual(C.e1Trend([{ t: t0, e1: 200 }, { t: t0 + 864e5, e1: 210 }]), null, 'two points: no trend');
  assert.strictEqual(C.e1Trend([0, 1, 2].map(i => ({ t: t0 + i * 864e5, e1: 200 + i }))), null, 'under a week: no trend');
  // a crazy jump is clamped to 5%/week
  const wild = C.e1Trend([0, 1, 2].map(i => ({ t: t0 + i * wk, e1: 100 + 50 * i })));
  assert.ok(Math.abs(wild.pct - 5) < 0.11, 'clamped ' + wild.pct);
  assert.strictEqual(C.weightFor(240, 8, 2, 5), 180);
}
console.log('templates + week-over-week: all tests passed');

// ---------- v1.15: early deload, split feedback, freestyle days, movement ratings ----------
{
  // early deload: shortens the block so this week (or a later one) is the deload; undo restores the plan
  const m = { weeks: 6, deload: true, week: 3 };
  assert.strictEqual(C.deloadEarly(m, 2), false, 'not in the past');
  assert.ok(C.deloadEarly(m, 3)); assert.strictEqual(m.weeks, 3); assert.ok(C.isDeload(m, 3)); assert.ok(!C.isDeload(m, 2));
  assert.strictEqual(C.rirFor(m, 3), 4);
  assert.ok(C.undoEarlyDeload(m)); assert.deepStrictEqual(m, { weeks: 6, deload: true, week: 3 });
  const nd = { weeks: 5, deload: false, week: 4 };
  assert.ok(C.deloadEarly(nd, 5), 'a block with no deload can add one'); assert.ok(C.isDeload(nd, 5));
  C.undoEarlyDeload(nd); assert.strictEqual(nd.deload, false);
  assert.strictEqual(C.deloadEarly({ weeks: 5, deload: true, week: 4 }, 5), false, 'already the scheduled deload');

  // split feedback: pump + joint per movement, soreness + workload per muscle
  const mv = (o) => Object.assign({ sore: 'early', work: 'good' }, o);
  assert.ok(!C.fbComplete(mv({ mv: { a: { pump: 'low', joint: 'none' } } }), ['a', 'b']), 'every movement needs answers');
  assert.ok(C.fbComplete(mv({ mv: { a: { pump: 'low', joint: 'none' }, b: { pump: 'mod', joint: 'none' } } }), ['a', 'b']));
  assert.ok(!C.fbComplete({ mv: { a: { pump: 'low', joint: 'none' } } }, ['a']), 'muscle questions too');
  assert.ok(C.fbComplete(F('low', 'early', 'none', 'good')), 'old flat answers still count');
  // pump averages across movements; joint pain takes the worst
  assert.deepStrictEqual(C.fbFlat(mv({ mv: { a: { pump: 'low', joint: 'none' }, b: { pump: 'low', joint: 'some' } } })), { pump: 'low', joint: 'some', sore: 'early', work: 'good' });
  assert.strictEqual(C.fbFlat(mv({ mv: { a: { pump: 'great', joint: 'none' }, b: { pump: 'great', joint: 'none' }, c: { pump: 'low', joint: 'none' } } })).pump, 'mod');
  assert.strictEqual(C.volumeDelta(mv({ mv: { a: { pump: 'low', joint: 'none' }, b: { pump: 'low', joint: 'none' } } })), 1);
  assert.strictEqual(C.volumeDelta(mv({ mv: { a: { pump: 'low', joint: 'none' }, b: { pump: 'low', joint: 'high' } } })), -1, 'one bad joint backs the muscle off');
  // cuts come off the movement that hurts; adds go to the better pump when set counts tie
  const its = [{ exId: 'a', sets: 3 }, { exId: 'b', sets: 2 }];
  const f = mv({ mv: { a: { pump: 'great', joint: 'none' }, b: { pump: 'low', joint: 'high' } } });
  assert.deepStrictEqual(C.distributeSets(its.map(x => ({ ...x })), -1, 0, C.fbPrefs(f, its)), [{ i: 1, from: 2, to: 1 }]);
  const tie = [{ exId: 'a', sets: 2 }, { exId: 'b', sets: 2 }];
  const g = mv({ mv: { a: { pump: 'low', joint: 'none' }, b: { pump: 'great', joint: 'none' } } });
  assert.deepStrictEqual(C.distributeSets(tie, 1, 9, C.fbPrefs(g, tie)), [{ i: 1, from: 2, to: 3 }]);

  // freestyle: a muscle trains on every day you picked; fewer sets than days -> one set each day
  const lib = Object.keys(C.VOL).flatMap(m => [1, 2, 3, 4].map(i => ({ id: m + i, muscle: m, min: 8, max: 12 })));
  const byId = Object.fromEntries(lib.map(e => [e.id, e]));
  const free = [['Chest', 'Forearms'], ['Back', 'Forearms'], ['Quads', 'Forearms'], ['Hamstrings', 'Forearms']];
  const plan = C.generatePlan({ days: 4, prio: { Forearms: 'M' }, type: 'freestyle', free, exercises: lib });
  const fa = plan.map(d => d.items.filter(it => byId[it.exId].muscle === 'Forearms').reduce((a, it) => a + it.sets, 0));
  assert.deepStrictEqual(fa, [1, 1, 1, 1], 'maintain forearms on 4 picked days: ' + fa.join('/'));
  const bi = C.generatePlan({ days: 4, prio: {}, type: 'freestyle', free: free.map(d => [d[0], 'Biceps']), exercises: lib })
    .map(d => d.items.filter(it => byId[it.exId].muscle === 'Biceps').reduce((a, it) => a + it.sets, 0));
  assert.ok(bi.every(n => n >= 1), 'biceps on every picked day: ' + bi.join('/'));

  // movement ratings
  const t0 = Date.UTC(2026, 9, 1), wk = C.WEEK;
  assert.strictEqual(C.moveRating({ fb: [{ t: t0, pump: 'great', joint: 'none' }], series: [] }), null, 'one rating is not enough');
  const good = C.moveRating({ fb: [0, 1, 2].map(i => ({ t: t0 + i * wk, pump: 'great', joint: 'none' })), series: [0, 1, 2, 3].map(i => ({ t: t0 + i * wk, e1: 200 + 4 * i })) });
  assert.strictEqual(good.tier, 'good'); assert.strictEqual(good.stall, false);
  const flat = C.moveRating({ fb: [], series: [0, 1, 2, 3, 4].map(i => ({ t: t0 + i * wk, e1: i ? 200 : 205 })) });
  assert.strictEqual(flat.stall, true, 'no gain in the last 3'); assert.notStrictEqual(flat.tier, 'good');
  const sore = C.moveRating({ fb: [0, 1, 2].map(i => ({ t: t0 + i * wk, pump: 'low', joint: 'high' })), series: [] });
  assert.strictEqual(sore.tier, 'poor');

  // generator: well-rated lifts lead; a stalled lift from last block is swapped for a same-pattern alternate
  const real = C.seedExercises(), rb = Object.fromEntries(real.map(e => [e.id, e]));
  const chest = real.filter(e => e.muscle === 'Chest' && C.patternOf(e) === 'flat');
  const [stalledEx, altPool] = [chest[0], chest.slice(1)];
  const base = C.generatePlan({ days: 4, prio: {}, type: 'upper-lower', exercises: real, prefer: new Set([stalledEx.id]) });
  assert.ok(base.some(d => d.items.some(it => it.exId === stalledEx.id)), "baseline keeps last block's lift");
  const ratings = { [stalledEx.id]: { tier: 'poor', stall: true } };
  const p2 = C.generatePlan({ days: 4, prio: {}, type: 'upper-lower', exercises: real, prefer: new Set([stalledEx.id]), ratings });
  const items = p2.flatMap(d => d.items);
  assert.ok(!items.some(it => it.exId === stalledEx.id), 'stalled lift swapped out');
  const rep = items.find(it => it.repl === stalledEx.id);
  assert.ok(rep && altPool.some(e => e.id === rep.exId), 'tagged replacement is a flat-press alternate: ' + (rep && rb[rep.exId].name));
  // a good rating pulls a lift to the front of its pattern
  const fav = chest[chest.length - 1];
  const p3 = C.generatePlan({ days: 4, prio: {}, type: 'upper-lower', exercises: real, ratings: { [fav.id]: { tier: 'good' } } });
  assert.ok(p3.some(d => d.items.some(it => it.exId === fav.id)), 'well-rated lift picked: ' + fav.name);
}
// adherence: planned vs done per week and per day
{
  const ex = { a: { muscle: 'Chest' }, b: { muscle: 'Back' } };
  const meso = { weeks: 5, deload: true, week: 3, prio: {}, days: [{ id: 'd1', name: 'Upper', items: [{ pid: 'p1', exId: 'a', sets: 3 }, { pid: 'p2', exId: 'b', sets: 3 }] }, { id: 'd2', name: 'Lower', items: [{ pid: 'p3', exId: 'b', sets: 4 }] }] };
  const S = (week, dayId, items, mins) => ({ week, dayId, start: 0, end: mins * 60000, items });
  const set = (n) => Array.from({ length: n }, () => ({ done: true, t: '' }));
  const ss = [S(1, 'd1', [{ pid: 'p1', exId: 'a', sets: set(3) }, { pid: 'p2', exId: 'b', sets: set(3) }], 60), S(1, 'd2', [{ pid: 'p3', exId: 'b', sets: set(4) }], 40),
    S(2, 'd1', [{ pid: 'p1', exId: 'a', sets: set(2) }], 30), S(3, 'd1', [{ pid: 'p1', exId: 'a', sets: set(3) }], 30)];
  const r = C.mesoAdherence(meso, ss, ex);
  assert.strictEqual(r.weeks.length, 3); assert.ok(r.weeks[2].partial, 'current week still open');
  assert.strictEqual(r.sessRate, 3 / 4, 'missed Lower in week 2');
  assert.strictEqual(r.setRate, 12 / 20);
  const up = r.days.find(d => d.id === 'd1'), lo = r.days.find(d => d.id === 'd2');
  assert.deepStrictEqual([up.done, up.of, up.skipped, up.mins], [2, 2, 1, 45]);
  assert.deepStrictEqual([lo.done, lo.of], [1, 2]);
}
// AI program import: find the block, match names, validate
{
  const lib = C.seedExercises(), id = (n) => lib.find(e => e.name === n).id;
  const reply = 'Here is your plan.\n\n\u201CSome intro\u201D\n```opencoach\n{\u201Cname\u201D: \u201CUL v2\u201D, "weeks": 12, "prio": {"chest": "Priority", "Calves": "maintain", "Wings": "P"},\n "days": [{"name": "Upper A", "dow": "Monday", "items": [\n  {"ex": "Bench Press (Barbell)", "sets": 3, "reps": "6–10"},\n  {"ex": "DB lateral raises", "sets": 14, "reps": "15"},\n  {"ex": "Zercher Carry", "muscle": "Hamstrings", "sets": 2, "reps": "8-12"},\n ]}, {"name": "Rest", "items": []}],\n "nutrition": {"kcal": 2600, "protein": 190},\n}\n```\nGood luck!';
  const ex = C.extractProgramBlock(reply);
  assert.ok(ex.obj, 'parsed despite curly quotes and trailing commas: ' + ex.error);
  const r = C.parseProgram(ex.obj, lib), d = r.plan.days;
  assert.strictEqual(r.plan.weeks, 8); assert.deepStrictEqual(r.plan.prio, { Chest: 'P', Calves: 'M' });
  assert.strictEqual(d.length, 1, 'empty day dropped'); assert.strictEqual(d[0].dow, 1);
  assert.deepStrictEqual([d[0].items[0].exId, d[0].items[0].min, d[0].items[0].max, d[0].items[0].fuzzy], [id('Bench Press (Barbell)'), 6, 10, false]);
  assert.strictEqual(d[0].items[1].exId, id('Lateral Raise (Dumbbell)'), 'fuzzy: DB lateral raises');
  assert.deepStrictEqual([d[0].items[1].sets, d[0].items[1].min, d[0].items[1].max, d[0].items[1].fuzzy], [10, 13, 17, true]);
  assert.strictEqual(d[0].items[2].exId, null, 'unknown lift left for the user'); assert.strictEqual(d[0].items[2].muscle, 'Hamstrings');
  assert.deepStrictEqual(r.nutrition, { kcal: 2600, p: 190, c: null, f: null, fiber: null });
  assert.ok(r.warnings.length >= 3);
  assert.ok(C.extractProgramBlock('no block here').error);
  assert.ok(/valid JSON/.test(C.extractProgramBlock('```opencoach\n{"days": [ {"name": }]}\n```').error));
  // equipment has to agree; plain names still find the library entry
  assert.strictEqual(C.matchExercise('Cable lateral raise', lib).ex.id, id('Lateral Raise (Cable)'));
  assert.strictEqual(C.matchExercise('lat pulldown', lib).ex.id, id('Lat Pulldown (Cable)'));
  assert.strictEqual(C.matchExercise('RDL', lib).ex.id, id('Romanian Deadlift (Barbell)'));
  assert.strictEqual(C.matchExercise('Underwater basket weaving', lib), null);
}
// block span: an archived block that stopped at week 3 of 6 is "early", with real dates
{
  const d0 = Date.UTC(2026, 8, 7), W = C.WEEK;
  const m = { start: d0, weeks: 6, deload: true, week: 3, ended: d0 + 2.5 * W };
  const ss = [1, 1, 2, 2, 3].map((wk, i) => ({ week: wk, start: d0 + (wk - 1) * W + i * 3600e3 }));
  const b = C.blockSpan(m, ss);
  assert.deepStrictEqual([b.planned, b.reached, b.early, b.calWeeks, b.sessions, b.trainedWeeks], [6, 3, true, 2.5, 5, 3]);
  assert.strictEqual(b.first, ss[0].start);
  assert.strictEqual(C.blockSpan({ start: d0, weeks: 5, week: 5, deload: true, ended: d0 + 5 * W }, []).early, false, 'ran to the end');
  const ed = C.blockSpan({ start: d0, weeks: 3, planWeeks: 6, early: true, deload: true, planDeload: true, week: 3, ended: d0 + 3 * W }, []);
  assert.deepStrictEqual([ed.planned, ed.early, ed.earlyDeload], [6, true, true]);
  assert.strictEqual(C.blockSpan({ start: d0, weeks: 5, week: 2 }, [], d0 + 1.5 * W).early, false, 'still running');
}
// e1RM trend reports when the ±5%/week cap was hit
{
  const d0 = Date.UTC(2026, 10, 1), W = C.WEEK;
  const crash = C.e1Trend([0, 1, 2, 3].map(i => ({ t: d0 + i * W, e1: 173 - 18 * i })));
  assert.strictEqual(crash.pct, -5); assert.strictEqual(crash.capped, true);
  assert.strictEqual(C.e1Trend([0, 1, 2, 3].map(i => ({ t: d0 + i * W, e1: 200 + 2 * i }))).capped, false);
}
// stall needs 4+ sessions spread over 2+ weeks
{
  const d0 = Date.UTC(2026, 10, 1), D = 864e5;
  const ser = (gap) => [0, 1, 2, 3, 4].map(i => ({ t: d0 + i * gap, e1: i ? 190 : 200 }));
  assert.strictEqual(C.moveRating({ fb: [], series: ser(2 * D) }).stall, false, '5 sessions in 8 days: too soon');
  const r = C.moveRating({ fb: [], series: ser(4 * D) });
  assert.strictEqual(r.stall, true, '5 sessions over 16 days'); assert.strictEqual(r.days, 16);
}
// real pace and frequency for the AI summary
{
  const d0 = Date.UTC(2026, 10, 18), D = 864e5, M = 60e3;
  const ses = (day, mins, n) => ({ start: d0 + day * D, end: d0 + day * D + mins * M, items: [{ sets: Array.from({ length: n }, () => ({ w: 100, r: 10, done: true })) }] });
  const ss = [ses(0, 69, 24), ses(1, 60, 19), ses(2, 62, 22), ses(4, 405, 23), ses(5, 81, 25), ses(9, 72, 24), ses(10, 185, 6)];
  const p = C.trainingPace(ss);
  assert.strictEqual(p.n, 5, 'drops the 405-min timer and the 6-set day');
  assert.ok(p.minPerSet > 2.8 && p.minPerSet < 3.3, 'median ~3 min/set, got ' + p.minPerSet);
  assert.strictEqual(C.trainingPace(ss.slice(3, 5)), null, 'needs 3 believable sessions');
  assert.strictEqual(C.sessionMins(ss[3]), 405);
  const now = d0 + 19 * D, f = C.trainingFrequency(ss, now);
  assert.strictEqual(f.since, d0); assert.strictEqual(f.weeks, 2.7); assert.strictEqual(f.perWeek, 2.6);
  const old = C.trainingFrequency([{ start: now - 50 * D }, { start: now - D }], now);
  assert.strictEqual(old.since, null); assert.strictEqual(old.weeks, 8);
}
// a program pasted without the ```opencoach fence (as Gemini sent it) still imports
{
  const reply = 'Missing Info\n * Any injuries?\n{"name": "Cut Upper/Lower 4d", "weeks": 5, "deload": true,\n "prio": {"Chest": "P"},\n "days": [{"name": "Upper A", "dow": 1, "items": [{"ex": "Chest Fly (Machine)", "sets": 3, "reps": "10-15"}]}],\n "nutrition": {"kcal": 2200, "protein": 180, "carbs": 220, "fat": 67}}\n';
  const ex = C.extractProgramBlock(reply);
  assert.ok(ex.obj, 'parsed'); assert.strictEqual(ex.obj.days[0].items[0].ex, 'Chest Fly (Machine)');
}
console.log('v1.15: all tests passed');
// v1.19: progression falls back to the last session anywhere; different-machine sets; reps follow the weight
{
  const S2 = (w, r, rir, t) => ({ w, r, rir: rir ?? '', done: true, t: t || '' });
  // same range from another workout: ordinary double progression (beat reps)
  let g = C.suggest({ min: 8, max: 12 }, [S2(100, 10), S2(100, 9)], { n: 2, rir: 2, trigger: 'exceed', inc: 5, cross: true });
  assert.strictEqual(g.mode, 'hold'); assert.deepStrictEqual(g.sets.map(x => [x.w, x.r]), [[100, 11], [100, 10]]); assert.ok(!g.cross);
  // 12-15 last session, 6-10 today: re-solve for 6 reps at 2 RIR (not capped at +10%)
  g = C.suggest({ min: 6, max: 10 }, [S2(100, 14, 1)], { n: 3, rir: 2, trigger: 'exceed', inc: 5, cross: true });
  // e1 = 100 * (1 + 15/30) = 150 -> 150 / (1 + 8/30) = 118.4 -> 120
  assert.strictEqual(g.mode, 'up'); assert.strictEqual(g.to, 120); assert.strictEqual(g.cross, true); assert.strictEqual(g.sets[0].r, 6);
  // 6-10 last session, 12-15 today: lighter
  g = C.suggest({ min: 12, max: 15 }, [S2(200, 8, 2)], { n: 3, rir: 2, inc: 5, cross: true });
  // e1 = 200 * (1 + 10/30) = 266.7 -> /(1 + 14/30) = 181.8 -> 180
  assert.strictEqual(g.mode, 'down'); assert.strictEqual(g.to, 180);
  // without cross the same history holds the weight (slot logic unchanged)
  assert.strictEqual(C.suggest({ min: 12, max: 15 }, [S2(200, 8, 2)], { n: 3, rir: 2, inc: 5 }).mode, 'hold');
  // different-machine sets: volume yes, progression / e1RM no
  assert.strictEqual(C.SET_TYPES.X, 'Different machine');
  assert.strictEqual(C.isWork({ t: 'X' }), false); assert.strictEqual(C.isHard({ t: 'X' }), true);
  g = C.suggest({ min: 8, max: 12 }, [S2(300, 15, 0, 'X')], { n: 2, rec: { w: 100, reps: 10 } });
  assert.strictEqual(g.mode, 'rec', 'X-only history is ignored');
  assert.strictEqual(C.recommend([{ sets: [S2(300, 15, 0, 'X')] }], { min: 8, max: 12 }, {}), null);
  const ps = C.perfSummary([S2(300, 15, 0, 'X'), S2(100, 10, 2)], {});
  assert.strictEqual(ps.n, 2); assert.strictEqual(Math.round(ps.e1), 133);
  // reps follow the weight at the same effort
  assert.strictEqual(C.repsFor(200, 8, 200), 8);
  assert.strictEqual(C.repsFor(200, 8, 210), 6);
  assert.strictEqual(C.repsFor(200, 8, 180), 12);
  assert.strictEqual(C.repsFor(200, 8, 2), 30, 'clamped');
  assert.strictEqual(C.repsFor(200, 8, 0), null); assert.strictEqual(C.repsFor(0, 8, 100), null);
  // bodyweight lift: 180 lb trend, +20 for 8 -> +45 asks for fewer reps
  assert.strictEqual(C.repsFor(20, 8, 45, { mode: 'bw', bw: 180 }), 4);
  // assisted: more assistance = lighter = more reps
  assert.ok(C.repsFor(50, 8, 70, { mode: 'assist', bw: 180 }) > 8);
}
console.log('v1.19: all tests passed');
