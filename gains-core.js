/* core.js — pure logic (no DOM). Works in browser (window.Core) and node (module.exports). */
(function (root) {
  'use strict';

  const TYPES = ['Machine', 'Smith Machine', 'Cable', 'Barbell', 'Dumbbell', 'Bodyweight', 'Other'];
  const MUSCLES = ['Chest', 'Back', 'Traps', 'Side Delts', 'Rear Delts', 'Biceps', 'Triceps', 'Forearms',
    'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Abs'];

  // name | muscle | min-max | increment (lb)
  const SEED = `
Bench Press (Barbell)|Chest|6-10|5
Incline Bench Press (Barbell)|Chest|6-10|5
Bench Press (Dumbbell)|Chest|8-12|5
Incline Bench Press (Dumbbell)|Chest|8-12|5
Chest Press (Machine)|Chest|8-12|10
Chest Fly (Cable)|Chest|10-15|5
Chest Fly (Machine)|Chest|10-15|10
Chest Dip|Chest|8-12|5
Pull Up|Back|6-10|5
Chin Up|Back|6-10|5
Assisted Pull Up (Machine)|Back|6-10|10
Lat Pulldown (Cable)|Back|8-12|10
Bent Over Row (Barbell)|Back|6-10|5
Seated Row (Cable)|Back|8-12|10
Seated Row (Machine)|Back|8-12|10
Bent Over One Arm Row (Dumbbell)|Back|8-12|5
Chest Supported Row (Dumbbell)|Back|8-12|5
T Bar Row|Back|8-12|10
Straight Arm Pulldown (Cable)|Back|10-15|5
Deadlift (Barbell)|Back|4-8|5
Shrug (Dumbbell)|Traps|10-15|5
Shrug (Barbell)|Traps|10-15|10
Lateral Raise (Dumbbell)|Side Delts|12-20|2.5
Lateral Raise (Cable)|Side Delts|12-20|2.5
Lateral Raise (Machine)|Side Delts|12-20|5
Overhead Press (Barbell)|Side Delts|6-10|5
Shoulder Press (Dumbbell)|Side Delts|8-12|5
Shoulder Press (Machine)|Side Delts|8-12|10
Reverse Fly (Dumbbell)|Rear Delts|12-20|2.5
Reverse Fly (Cable)|Rear Delts|12-20|2.5
Reverse Fly (Machine)|Rear Delts|12-20|5
Face Pull (Cable)|Rear Delts|12-20|5
Bicep Curl (Dumbbell)|Biceps|8-12|5
Bicep Curl (Barbell)|Biceps|8-12|5
Bicep Curl (Cable)|Biceps|10-15|5
Hammer Curl (Dumbbell)|Biceps|8-12|5
Incline Bicep Curl (Dumbbell)|Biceps|10-15|2.5
Preacher Curl (Machine)|Biceps|10-15|5
Triceps Pushdown (Cable)|Triceps|10-15|5
Overhead Triceps Extension (Cable)|Triceps|10-15|5
Skullcrusher (Barbell)|Triceps|8-12|5
Triceps Extension (Dumbbell)|Triceps|10-15|5
Triceps Dip|Triceps|6-10|5
Assisted Dip (Machine)|Triceps|6-10|10
Close Grip Bench Press (Barbell)|Triceps|6-10|5
Wrist Curl (Dumbbell)|Forearms|12-20|2.5
Reverse Curl (Barbell)|Forearms|10-15|5
Squat (Barbell)|Quads|5-8|5
Squat (Smith Machine)|Quads|6-10|5
Front Squat (Barbell)|Quads|6-10|5
Hack Squat (Machine)|Quads|8-12|10
Leg Press|Quads|8-12|10
Leg Extension (Machine)|Quads|10-15|5
Bulgarian Split Squat (Dumbbell)|Quads|8-12|5
Romanian Deadlift (Barbell)|Hamstrings|6-10|5
Romanian Deadlift (Dumbbell)|Hamstrings|8-12|5
Lying Leg Curl (Machine)|Hamstrings|10-15|5
Seated Leg Curl (Machine)|Hamstrings|10-15|5
Hip Thrust (Barbell)|Glutes|8-12|10
Glute Kickback (Cable)|Glutes|10-15|5
Hip Abduction (Machine)|Glutes|12-20|10
Back Extension|Glutes|8-12|5
Standing Calf Raise (Machine)|Calves|10-15|10
Seated Calf Raise (Machine)|Calves|10-15|10
Calf Press (Machine)|Calves|10-15|10
Crunch (Cable)|Abs|10-15|5
Hanging Leg Raise|Abs|10-20|5
Crunch (Machine)|Abs|10-15|5
Ab Wheel|Abs|8-15|5`.trim().split('\n');
  // seed v3: library expansion (merged into existing libraries once; see SEED_ADDED)
  const SEED3 = `
Chest Fly (Dumbbell)|Chest|10-15|5
Incline Chest Fly (Dumbbell)|Chest|10-15|5
Incline Chest Fly (Cable)|Chest|10-15|5
Low to High Fly (Cable)|Chest|12-15|5
Push Up|Chest|8-20|5
Decline Bench Press (Barbell)|Chest|6-10|5
Bench Press (Smith Machine)|Chest|6-10|5
Incline Bench Press (Smith Machine)|Chest|6-10|5
Incline Chest Press (Machine)|Chest|8-12|10
Pendlay Row (Barbell)|Back|6-10|5
Meadows Row (Barbell)|Back|8-12|5
Chest Supported Row (Machine)|Back|8-12|10
Lat Pulldown (Machine)|Back|8-12|10
Close Grip Lat Pulldown (Cable)|Back|8-12|10
Single Arm Lat Pulldown (Cable)|Back|10-15|5
Neutral Grip Pull Up|Back|6-10|5
Inverted Row|Back|8-15|5
Pullover (Dumbbell)|Back|10-15|5
Pullover (Machine)|Back|10-15|10
Shrug (Cable)|Traps|10-15|5
Shrug (Machine)|Traps|10-15|10
Shrug (Smith Machine)|Traps|10-15|10
Seated Lateral Raise (Dumbbell)|Side Delts|12-20|2.5
Lean Away Lateral Raise (Cable)|Side Delts|12-20|2.5
Arnold Shoulder Press (Dumbbell)|Side Delts|8-12|5
Shoulder Press (Smith Machine)|Side Delts|6-10|5
Bent Over Rear Delt Raise (Dumbbell)|Rear Delts|12-20|2.5
Rear Delt Raise (Cable)|Rear Delts|12-20|2.5
Reverse Crossover (Cable)|Rear Delts|12-20|2.5
Preacher Curl (Dumbbell)|Biceps|10-15|2.5
Preacher Curl (Barbell)|Biceps|8-12|5
Bicep Curl (Machine)|Biceps|10-15|5
Hammer Curl (Cable)|Biceps|10-15|5
Concentration Curl (Dumbbell)|Biceps|10-15|2.5
Spider Curl (Dumbbell)|Biceps|10-15|2.5
Bayesian Curl (Cable)|Biceps|10-15|2.5
Rope Pushdown (Cable)|Triceps|10-15|5
Single Arm Pushdown (Cable)|Triceps|12-20|2.5
Triceps Extension (Machine)|Triceps|10-15|5
Skullcrusher (Dumbbell)|Triceps|10-15|5
Triceps Kickback (Dumbbell)|Triceps|12-20|2.5
JM Press (Barbell)|Triceps|6-10|5
Triceps Dip (Machine)|Triceps|8-12|10
Wrist Curl (Barbell)|Forearms|12-20|5
Wrist Curl (Cable)|Forearms|12-20|2.5
Reverse Wrist Curl (Dumbbell)|Forearms|12-20|2.5
Reverse Curl (Cable)|Forearms|10-15|5
Goblet Squat (Dumbbell)|Quads|8-15|5
Pendulum Squat (Machine)|Quads|8-12|10
Belt Squat (Machine)|Quads|8-12|10
Leg Press (Single Leg)|Quads|10-15|10
Walking Lunge (Dumbbell)|Quads|8-12|5
Reverse Lunge (Dumbbell)|Quads|8-12|5
Step Up (Dumbbell)|Quads|8-12|5
Split Squat (Smith Machine)|Quads|8-12|5
Sissy Squat|Quads|8-15|5
Stiff Leg Deadlift (Barbell)|Hamstrings|6-10|5
Romanian Deadlift (Smith Machine)|Hamstrings|8-12|5
Good Morning (Barbell)|Hamstrings|8-12|5
Standing Leg Curl (Machine)|Hamstrings|10-15|5
Nordic Curl|Hamstrings|4-8|5
Glute Ham Raise|Hamstrings|6-12|5
Hip Thrust (Machine)|Glutes|8-12|10
Hip Thrust (Smith Machine)|Glutes|8-12|10
Glute Bridge|Glutes|10-20|5
Glute Kickback (Machine)|Glutes|10-15|5
Hip Abduction (Cable)|Glutes|12-20|5
Reverse Hyperextension (Machine)|Glutes|10-15|10
Standing Calf Raise (Smith Machine)|Calves|10-15|10
Single Leg Calf Raise (Dumbbell)|Calves|10-15|5
Donkey Calf Raise (Machine)|Calves|10-15|10
Hanging Knee Raise|Abs|10-20|5
Lying Leg Raise|Abs|10-20|5
Decline Sit Up|Abs|10-20|5
Rollout (Barbell)|Abs|8-15|5`.trim().split('\n');
  SEED.push(...SEED3);

  const BW = ['pull up', 'chin up', 'chest dip', 'triceps dip', 'hanging leg raise', 'ab wheel', 'back extension', 'push up', 'sit up', 'bodyweight', 'nordic', 'glute bridge', 'plank', 'inverted row', 'pistol squat', 'muscle up', 'knee raise', 'lying leg raise', 'glute ham raise', 'sissy squat'];
  function inferType(name) {
    const n = String(name).toLowerCase();
    if (BW.some(b => n.includes(b)) && !/\((barbell|dumbbell|cable|machine|smith)/.test(n)) return 'Bodyweight';
    if (/\(smith/.test(n)) return 'Smith Machine';
    if (/\(cable\)|cable/.test(n)) return 'Cable';
    if (/\(machine\)|^leg press|machine/.test(n)) return 'Machine';
    if (/\(barbell\)|barbell/.test(n)) return 'Barbell';
    if (/\(dumbbell\)|dumbbell/.test(n)) return 'Dumbbell';
    return 'Other';
  }
  /** Load model. ext = the number you log is the load. bw = bodyweight + the added load you log.
   * assist = bodyweight − the assistance you log (assisted pull-up/dip machines). */
  const LOADS = { ext: 'External load', bw: 'Bodyweight + added', assist: 'Assisted (BW − assist)' };
  function inferLoad(name, type) {
    if (/assist/i.test(String(name))) return 'assist';
    return type === 'Bodyweight' ? 'bw' : 'ext';
  }
  /** Logged number -> load actually moved. Assist/bodyweight need bw > 0 to mean anything. */
  function effW(w, mode, bw) {
    w = +w || 0; bw = +bw || 0;
    if (mode === 'bw') return bw + w;
    if (mode === 'assist') return bw > 0 ? Math.max(0, bw - w) : 0;
    return w;
  }
  /** Load moved -> number to log, rounded to the exercise step, never negative. */
  function fromEff(e, mode, bw, inc) {
    const step = inc > 0 ? inc : 5; bw = +bw || 0;
    const raw = mode === 'bw' ? e - bw : mode === 'assist' ? bw - e : e;
    return Math.max(0, Math.round(Math.round(raw / step) * step * 100) / 100);
  }

  /** Set types. '' = normal working set. Warm-ups are not hard sets; drop/myo sets are hard sets
   * but don't drive load progression (they're done below the working weight by design).
   * X = done on a different machine / station than usual (another brand's leg extension or fly):
   * counts as volume, but its loads aren't comparable, so it never drives progression, the
   * recommendation or e1RM. The next session infers progression from the movement's other history. */
  const SET_TYPES = { '': 'Working', W: 'Warm-up', D: 'Drop set', M: 'Myo-reps', F: 'Failure', X: 'Different machine' };
  const isWork = (s) => !s.t || s.t === 'F';   // drives progression, recommendation, e1RM (X, D, M, W never do)
  const isHard = (s) => s.t !== 'W';            // counts toward weekly volume

  function uid() { return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4); }

  function seedExercises() {
    return SEED.map(l => {
      const [name, muscle, rng, inc] = l.split('|'); const [min, max] = rng.split('-').map(Number);
      const type = inferType(name);
      return { id: 'x' + name.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24), name, muscle, type, load: inferLoad(name, type), min, max, inc: Number(inc) };
    });
  }

  /** Seeds added after first release: merged into existing libraries once (by seed version). */
  const SEED_V = 3;
  const SEED_ADDED = { 2: ['Assisted Pull Up (Machine)', 'Assisted Dip (Machine)'], 3: SEED3.map(l => l.split('|')[0]) };

  // ---------- program templates (whole mesocycles) ----------
  /* Items are [exercise name, sets, min?, max?]; names must exist in SEED (tested). Rep ranges default
     to the library's. prio follows the mesocycle's Priority/Normal/Maintain map (max MAX_PRIO 'P'). */
  const PROGRAMS = [
    { id: 'ul4', group: 'Classics', name: 'Upper / Lower 4-day', tag: 'The reliable sedan of splits. Everything twice a week, gets you there every time.', weeks: 5, prio: {},
      days: [
        ['Upper A', [['Bench Press (Barbell)', 3], ['Seated Row (Cable)', 3], ['Incline Bench Press (Dumbbell)', 2], ['Lat Pulldown (Cable)', 3], ['Lateral Raise (Cable)', 3], ['Triceps Pushdown (Cable)', 3], ['Bicep Curl (Dumbbell)', 3]]],
        ['Lower A', [['Squat (Barbell)', 3], ['Romanian Deadlift (Barbell)', 3], ['Leg Extension (Machine)', 3], ['Lying Leg Curl (Machine)', 3], ['Standing Calf Raise (Machine)', 3], ['Crunch (Cable)', 3]]],
        ['Upper B', [['Overhead Press (Barbell)', 3], ['Pull Up', 3], ['Incline Bench Press (Barbell)', 3], ['Bent Over One Arm Row (Dumbbell)', 3], ['Lateral Raise (Dumbbell)', 3], ['Reverse Fly (Cable)', 3], ['Overhead Triceps Extension (Cable)', 3], ['Incline Bicep Curl (Dumbbell)', 3]]],
        ['Lower B', [['Hack Squat (Machine)', 3], ['Hip Thrust (Barbell)', 3], ['Leg Extension (Machine)', 2], ['Seated Leg Curl (Machine)', 3], ['Seated Calf Raise (Machine)', 3]]],
      ] },
    { id: 'ppl6', group: 'Classics', name: 'Push / Pull / Legs 6-day', tag: 'Everything twice a week, built on dumbbells, cables and machines so your joints stay friendly. Bring snacks.', weeks: 5, prio: {},
      days: [
        ['Push A', [['Incline Bench Press (Dumbbell)', 3], ['Chest Press (Machine)', 3], ['Shoulder Press (Dumbbell)', 3], ['Lateral Raise (Cable)', 3], ['Overhead Triceps Extension (Cable)', 3], ['Triceps Pushdown (Cable)', 2]]],
        ['Pull A', [['Lat Pulldown (Cable)', 3], ['Chest Supported Row (Dumbbell)', 3], ['Reverse Fly (Cable)', 3], ['Incline Bicep Curl (Dumbbell)', 3], ['Hammer Curl (Dumbbell)', 2], ['Shrug (Dumbbell)', 2]]],
        ['Legs A', [['Squat (Smith Machine)', 3], ['Romanian Deadlift (Dumbbell)', 3], ['Leg Extension (Machine)', 3], ['Lying Leg Curl (Machine)', 3], ['Standing Calf Raise (Machine)', 4], ['Crunch (Cable)', 3]]],
        ['Push B', [['Bench Press (Dumbbell)', 3], ['Chest Fly (Cable)', 3], ['Shoulder Press (Machine)', 2], ['Lateral Raise (Dumbbell)', 4], ['Triceps Extension (Dumbbell)', 3]]],
        ['Pull B', [['Pull Up', 3], ['Seated Row (Cable)', 3], ['Straight Arm Pulldown (Cable)', 2], ['Face Pull (Cable)', 3], ['Bicep Curl (Cable)', 3], ['Preacher Curl (Machine)', 2]]],
        ['Legs B', [['Hack Squat (Machine)', 3], ['Hip Thrust (Barbell)', 3], ['Bulgarian Split Squat (Dumbbell)', 2], ['Seated Leg Curl (Machine)', 3], ['Seated Calf Raise (Machine)', 4], ['Hanging Leg Raise', 3]]],
      ] },
    { id: 'ppl3', group: 'Classics', name: 'Push / Pull / Legs 3-day', tag: 'Each muscle once a week with real volume. A great on-ramp, or a busy-season maintenance block.', weeks: 5, prio: {},
      days: [
        ['Push', [['Bench Press (Barbell)', 3], ['Incline Bench Press (Dumbbell)', 3], ['Shoulder Press (Dumbbell)', 3], ['Lateral Raise (Cable)', 4], ['Triceps Pushdown (Cable)', 3], ['Overhead Triceps Extension (Cable)', 2]]],
        ['Pull', [['Pull Up', 3], ['Seated Row (Cable)', 3], ['Chest Supported Row (Dumbbell)', 3], ['Face Pull (Cable)', 3], ['Bicep Curl (Barbell)', 3], ['Hammer Curl (Dumbbell)', 2]]],
        ['Legs', [['Squat (Barbell)', 3], ['Romanian Deadlift (Barbell)', 3], ['Leg Press', 3], ['Lying Leg Curl (Machine)', 3], ['Standing Calf Raise (Machine)', 4], ['Hanging Leg Raise', 3]]],
      ] },
    { id: 'fb3', group: 'Classics', name: 'Full Body 3-day', tag: 'Hit everything three times a week. Efficient, effective, mildly sweaty.', weeks: 5, prio: {},
      days: [
        ['Full A', [['Squat (Barbell)', 3], ['Bench Press (Barbell)', 3], ['Lat Pulldown (Cable)', 3], ['Lateral Raise (Cable)', 3], ['Bicep Curl (Dumbbell)', 2], ['Triceps Pushdown (Cable)', 2]]],
        ['Full B', [['Romanian Deadlift (Barbell)', 3], ['Overhead Press (Barbell)', 3], ['Seated Row (Cable)', 3], ['Leg Extension (Machine)', 3], ['Standing Calf Raise (Machine)', 3]]],
        ['Full C', [['Leg Press', 3], ['Incline Bench Press (Dumbbell)', 3], ['Pull Up', 3], ['Lying Leg Curl (Machine)', 3], ['Lateral Raise (Dumbbell)', 3], ['Crunch (Cable)', 3]]],
      ] },
    { id: 'fb2', group: 'Classics', name: 'Minimalist 2-day', tag: 'Busy-life edition. Two full-body sessions that still move the needle.', weeks: 5, prio: {},
      days: [
        ['Full A', [['Squat (Barbell)', 3], ['Bench Press (Barbell)', 3], ['Lat Pulldown (Cable)', 3], ['Romanian Deadlift (Dumbbell)', 2], ['Lateral Raise (Dumbbell)', 3], ['Bicep Curl (Dumbbell)', 2], ['Triceps Pushdown (Cable)', 2]]],
        ['Full B', [['Leg Press', 3], ['Overhead Press (Barbell)', 3], ['Seated Row (Cable)', 3], ['Lying Leg Curl (Machine)', 3], ['Incline Bench Press (Dumbbell)', 2], ['Lateral Raise (Cable)', 2], ['Standing Calf Raise (Machine)', 3]]],
      ] },
    { id: 'bro5', group: 'Aesthetics', name: 'Bro Split 5-day', tag: 'One muscle a day, absolutely cooked. International Chest Day is Monday. Everyone knows this.', weeks: 5, prio: {},
      days: [
        ['Chest', [['Bench Press (Barbell)', 4], ['Incline Bench Press (Dumbbell)', 3], ['Chest Press (Machine)', 3], ['Chest Fly (Cable)', 3]]],
        ['Back', [['Pull Up', 3], ['Bent Over Row (Barbell)', 3], ['Lat Pulldown (Cable)', 3], ['Seated Row (Cable)', 3], ['Shrug (Dumbbell)', 3]]],
        ['Shoulders', [['Overhead Press (Barbell)', 3], ['Lateral Raise (Dumbbell)', 4], ['Lateral Raise (Cable)', 3], ['Reverse Fly (Cable)', 3], ['Face Pull (Cable)', 3]]],
        ['Legs', [['Squat (Barbell)', 4], ['Leg Press', 3], ['Romanian Deadlift (Barbell)', 3], ['Leg Extension (Machine)', 3], ['Lying Leg Curl (Machine)', 3], ['Standing Calf Raise (Machine)', 4]]],
        ['Arms', [['Close Grip Bench Press (Barbell)', 3], ['Bicep Curl (Barbell)', 3], ['Skullcrusher (Barbell)', 3], ['Incline Bicep Curl (Dumbbell)', 3], ['Triceps Pushdown (Cable)', 3], ['Hammer Curl (Dumbbell)', 3], ['Crunch (Cable)', 3]]],
      ] },
    { id: 'hero5', group: 'Aesthetics', name: 'Superhero 5-day', tag: 'Boulder shoulders, a V-taper you could land a plane on, upper chest for the costume, and legs so the cape hangs right.', weeks: 6,
      prio: { 'Side Delts': 'P', Back: 'P', Chest: 'P' },
      days: [
        ['Chest & Delts', [['Incline Bench Press (Barbell)', 4], ['Incline Bench Press (Dumbbell)', 3], ['Chest Fly (Cable)', 3], ['Lateral Raise (Dumbbell)', 4], ['Triceps Pushdown (Cable)', 3]]],
        ['Back Width', [['Pull Up', 4], ['Lat Pulldown (Cable)', 3], ['Chest Supported Row (Dumbbell)', 3], ['Face Pull (Cable)', 3], ['Bicep Curl (Cable)', 3]]],
        ['Legs', [['Squat (Barbell)', 4], ['Romanian Deadlift (Barbell)', 3], ['Leg Extension (Machine)', 3], ['Seated Leg Curl (Machine)', 3], ['Standing Calf Raise (Machine)', 4], ['Hanging Leg Raise', 3]]],
        ['Shoulders & Arms', [['Shoulder Press (Dumbbell)', 3], ['Lateral Raise (Cable)', 4], ['Reverse Fly (Cable)', 3], ['Incline Bicep Curl (Dumbbell)', 3], ['Overhead Triceps Extension (Cable)', 3], ['Hammer Curl (Dumbbell)', 2]]],
        ['Upper Pump', [['Bench Press (Dumbbell)', 3], ['Seated Row (Cable)', 3], ['Lateral Raise (Machine)', 4], ['Shrug (Dumbbell)', 3], ['Preacher Curl (Machine)', 2], ['Triceps Extension (Dumbbell)', 2]]],
      ] },
    { id: 'glute4', group: 'For the girls', name: 'Glute Builder 4-day', tag: 'Glutes three times a week, upper body twice. Built to pass the jeans test.', weeks: 5,
      prio: { Glutes: 'P', Hamstrings: 'P' },
      days: [
        ['Glutes & Hamstrings', [['Hip Thrust (Barbell)', 4], ['Romanian Deadlift (Barbell)', 3], ['Seated Leg Curl (Machine)', 3], ['Hip Abduction (Machine)', 3]]],
        ['Upper A', [['Lat Pulldown (Cable)', 3], ['Shoulder Press (Dumbbell)', 3], ['Seated Row (Cable)', 3], ['Lateral Raise (Dumbbell)', 3], ['Triceps Pushdown (Cable)', 2], ['Bicep Curl (Dumbbell)', 2]]],
        ['Glutes & Quads', [['Bulgarian Split Squat (Dumbbell)', 3], ['Squat (Smith Machine)', 3], ['Glute Kickback (Cable)', 3], ['Leg Extension (Machine)', 3], ['Standing Calf Raise (Machine)', 3]]],
        ['Upper B + Glutes', [['Incline Bench Press (Dumbbell)', 3], ['Chest Supported Row (Dumbbell)', 3], ['Lateral Raise (Cable)', 3], ['Face Pull (Cable)', 3], ['Hip Thrust (Barbell)', 3], ['Back Extension', 2]]],
      ] },
    { id: 'hourglass5', group: 'For the girls', name: 'Hourglass 5-day', tag: 'Wider shoulders and back, rounder glutes, and no heavy oblique work, so the waist stays snatched.', weeks: 5,
      prio: { Glutes: 'P', 'Side Delts': 'P', Back: 'P' },
      days: [
        ['Glutes', [['Hip Thrust (Barbell)', 4], ['Romanian Deadlift (Dumbbell)', 3], ['Hip Abduction (Machine)', 3], ['Lying Leg Curl (Machine)', 3], ['Standing Calf Raise (Machine)', 3]]],
        ['Back & Delts', [['Lat Pulldown (Cable)', 3], ['Seated Row (Cable)', 3], ['Shoulder Press (Dumbbell)', 3], ['Lateral Raise (Cable)', 4], ['Reverse Fly (Cable)', 2]]],
        ['Quads & Glutes', [['Squat (Smith Machine)', 3], ['Bulgarian Split Squat (Dumbbell)', 3], ['Glute Kickback (Cable)', 3], ['Leg Extension (Machine)', 3]]],
        ['Upper', [['Assisted Pull Up (Machine)', 3], ['Incline Bench Press (Dumbbell)', 3], ['Chest Supported Row (Dumbbell)', 3], ['Lateral Raise (Dumbbell)', 4], ['Triceps Pushdown (Cable)', 2], ['Bicep Curl (Cable)', 2]]],
        ['Glute Pump', [['Hip Thrust (Barbell)', 3], ['Back Extension', 3], ['Seated Leg Curl (Machine)', 3], ['Crunch (Cable)', 3]]],
      ] },
    { id: 'sculpt3', group: 'For the girls', name: 'Full Body Sculpt 3-day', tag: 'Three days, everything trained, with a little extra love for glutes and shoulders.', weeks: 5,
      prio: { Glutes: 'P' },
      days: [
        ['Sculpt A', [['Squat (Smith Machine)', 3], ['Hip Thrust (Barbell)', 3], ['Lat Pulldown (Cable)', 3], ['Shoulder Press (Dumbbell)', 3], ['Lateral Raise (Cable)', 2], ['Triceps Pushdown (Cable)', 2]]],
        ['Sculpt B', [['Romanian Deadlift (Dumbbell)', 3], ['Leg Press', 3], ['Incline Bench Press (Dumbbell)', 3], ['Seated Row (Cable)', 3], ['Hip Abduction (Machine)', 3], ['Bicep Curl (Dumbbell)', 2]]],
        ['Sculpt C', [['Bulgarian Split Squat (Dumbbell)', 3], ['Seated Leg Curl (Machine)', 3], ['Chest Supported Row (Dumbbell)', 3], ['Lateral Raise (Dumbbell)', 3], ['Glute Kickback (Cable)', 3], ['Crunch (Cable)', 2]]],
      ] },
  ];
  /** legacy shape: { name: [[day, items]] } */
  const TEMPLATES = Object.fromEntries(PROGRAMS.map(p => [p.name, p.days]));

  // ---------- single-workout templates (quick workouts, outside the mesocycle) ----------
  /* rest: seconds between sets for this workout (overrides the exercise default for the session). */
  const WORKOUTS = [
    { id: 'upper', group: 'Splits', name: 'Upper', tag: 'Chest, back, delts and arms in one tidy hour.',
      items: [['Bench Press (Dumbbell)', 3], ['Seated Row (Cable)', 3], ['Shoulder Press (Dumbbell)', 2], ['Lat Pulldown (Cable)', 3], ['Lateral Raise (Cable)', 3], ['Triceps Pushdown (Cable)', 2], ['Bicep Curl (Dumbbell)', 2]] },
    { id: 'lower', group: 'Splits', name: 'Lower', tag: 'Squat, hinge, curl, calves. Stairs will be a negotiation tomorrow.',
      items: [['Squat (Barbell)', 3], ['Romanian Deadlift (Barbell)', 3], ['Leg Press', 2], ['Lying Leg Curl (Machine)', 3], ['Standing Calf Raise (Machine)', 3], ['Crunch (Cable)', 2]] },
    { id: 'push', group: 'Splits', name: 'Push', tag: 'Chest, shoulders, triceps. The fun one.',
      items: [['Bench Press (Barbell)', 3], ['Incline Bench Press (Dumbbell)', 3], ['Shoulder Press (Machine)', 2], ['Lateral Raise (Dumbbell)', 3], ['Triceps Pushdown (Cable)', 3], ['Overhead Triceps Extension (Cable)', 2]] },
    { id: 'pull', group: 'Splits', name: 'Pull', tag: 'Back and biceps. Posture, but make it jacked.',
      items: [['Pull Up', 3], ['Seated Row (Cable)', 3], ['Chest Supported Row (Dumbbell)', 2], ['Face Pull (Cable)', 3], ['Bicep Curl (Barbell)', 3], ['Hammer Curl (Dumbbell)', 2]] },
    { id: 'legs', group: 'Splits', name: 'Legs (no skipping)', tag: 'Quads, hamstrings, glutes, calves. Friends don’t let friends skip it.',
      items: [['Hack Squat (Machine)', 3], ['Romanian Deadlift (Dumbbell)', 3], ['Leg Extension (Machine)', 3], ['Seated Leg Curl (Machine)', 3], ['Hip Thrust (Barbell)', 2], ['Seated Calf Raise (Machine)', 3]] },
    { id: 'pool', group: 'Short on time', name: 'Pool Party Pump', tag: '30 minutes until the pool party. Chest, delts, arms, abs: high reps, short rests, maximum pump, zero leg day.', rest: 45,
      items: [['Bench Press (Dumbbell)', 3, 12, 15], ['Chest Fly (Cable)', 2, 15, 20], ['Lateral Raise (Dumbbell)', 3, 15, 20], ['Bicep Curl (Cable)', 2, 12, 15], ['Triceps Pushdown (Cable)', 2, 12, 15], ['Crunch (Cable)', 2, 15, 20]] },
    { id: 'express', group: 'Short on time', name: 'Full Body Express', tag: 'Five lifts, about half an hour, every major muscle touched. For when the calendar wins.', rest: 75,
      items: [['Leg Press', 3], ['Bench Press (Dumbbell)', 3], ['Lat Pulldown (Cable)', 3], ['Romanian Deadlift (Dumbbell)', 2], ['Lateral Raise (Cable)', 2]] },
    { id: 'arms', group: 'Specials', name: 'Arm Farm', tag: 'Biceps, triceps, forearms. Sleeves are optional. Sleeves are, frankly, a problem.', rest: 60,
      items: [['Close Grip Bench Press (Barbell)', 3], ['Bicep Curl (Barbell)', 3], ['Overhead Triceps Extension (Cable)', 3], ['Incline Bicep Curl (Dumbbell)', 3], ['Triceps Pushdown (Cable)', 2], ['Hammer Curl (Dumbbell)', 2], ['Reverse Curl (Barbell)', 2]] },
    { id: 'glutes', group: 'Specials', name: 'Glute Day', tag: 'Thrust, split squat, hinge, abduct. Built to pass the jeans test.',
      items: [['Hip Thrust (Barbell)', 4], ['Bulgarian Split Squat (Dumbbell)', 3], ['Romanian Deadlift (Dumbbell)', 3], ['Hip Abduction (Machine)', 3], ['Glute Kickback (Cable)', 2]] },
    { id: 'hotel', group: 'Specials', name: 'Hotel Gym', tag: 'Dumbbells only. A rack of dumbbells and one sad treadmill is enough.', rest: 90,
      items: [['Bench Press (Dumbbell)', 3], ['Bent Over One Arm Row (Dumbbell)', 3], ['Bulgarian Split Squat (Dumbbell)', 3], ['Romanian Deadlift (Dumbbell)', 3], ['Shoulder Press (Dumbbell)', 2], ['Lateral Raise (Dumbbell)', 2], ['Bicep Curl (Dumbbell)', 2], ['Triceps Extension (Dumbbell)', 2]] },
  ];
  /** Rough session length in minutes: each working set ~40 s of work plus the rest after it. */
  function estMinutes(items, rest, restOf) {
    let s = 0;
    for (const it of items || []) { const r = Number.isFinite(rest) && rest > 0 ? rest : restOf ? restOf(it) : 120; s += (+it.sets || 0) * (40 + r); }
    return Math.max(5, Math.round(s / 60 / 5) * 5);
  }
  /** Template item -> plan item. Name-based items (built-ins) resolve against `byName`; missing
   * names are returned in `missing` so the caller can re-add them from the seed library. */
  function resolveItem(raw, byName) {
    if (Array.isArray(raw)) {
      const [name, sets, min, max] = raw, ex = byName[name];
      if (!ex) return { missing: name };
      return { exId: ex.id, sets: sets || 3, min: min || ex.min, max: max || ex.max };
    }
    return raw && raw.exId ? { exId: raw.exId, sets: raw.sets || 3, min: raw.min, max: raw.max } : null;
  }

  // ---------- math ----------
  const e1rm = (w, r) => (!(r > 0) || r > 20) ? 0 : (w > 0 ? w * (1 + r / 30) : 0);
  const roundTo = (x, inc) => inc > 0 ? Math.round(x / inc) * inc : x;
  const fix = (x) => Math.round(x * 100) / 100;
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

  /** Next working weight after the last set exceeded the range.
   * Solves Epley for the weight at which `min` reps would sit at `rir` reps in reserve, then
   * enforces >= +1 increment and <= +10%. */
  function bump(w, reps, min, rir, inc) {
    const step = inc > 0 ? inc : 5;
    if (!(w > 0)) return step; // bodyweight lift: start adding load
    const est = e1rm(w, reps);
    let nw = roundTo(est / (1 + (min + (rir || 0)) / 30), step);
    const cap = roundTo(w * 1.10, step);
    nw = Math.min(nw, Math.max(cap, w + step));
    return fix(Math.max(nw, w + step));
  }

  // ---------- mesocycle schedule ----------
  function isDeload(meso, week) { return !!meso.deload && week === meso.weeks; }
  /** Pull the deload forward to week `wk` (this week or a later one). The block is shortened so the
   * deload is its last week; the planned length is kept in `planWeeks` so it can be undone.
   * Mutates meso; returns false if wk is out of range. */
  function deloadEarly(meso, wk) {
    if (!meso || !(wk >= 1) || wk < (meso.week || 1)) return false;
    const plan = meso.planWeeks || meso.weeks;
    if (wk >= plan && meso.deload) return false;                 // that's already the scheduled deload
    if (!meso.planWeeks) meso.planWeeks = meso.weeks;
    meso.planDeload = meso.planDeload ?? !!meso.deload;
    meso.weeks = wk; meso.deload = true; meso.early = true;
    return true;
  }
  /** Back to the planned length (only while the block hasn't moved past where it would have stopped). */
  function undoEarlyDeload(meso) {
    if (!meso || !meso.early) return false;
    meso.weeks = meso.planWeeks || meso.weeks; meso.deload = meso.planDeload ?? true;
    delete meso.planWeeks; delete meso.planDeload; delete meso.early;
    return true;
  }
  function rirFor(meso, week) {
    if (isDeload(meso, week)) return 4;
    return Math.max(0, (meso.startRIR ?? 3) - (week - 1));
  }
  /** Sets are fixed for the meso (double progression only). Deload = ~half. */
  function plannedSets(base, prio, week, meso) {
    return isDeload(meso, week) ? Math.max(1, Math.round(base / 2)) : base;
  }

  // ---------- progression ----------
  /** prevSets: done sets from the last time this exercise was trained (or null).
   * item: {min,max}; ctx: {deload, rir, trigger:'exceed'|'hit', dropBelow, inc, n}
   * returns {sets:[{w,r}], mode:'new'|'up'|'hold'|'down'|'deload', from, to} */
  function suggest(item, prevSets, ctx) {
    const n = ctx.n, L = ctx.load || 'ext', bw = +ctx.bw || 0, step = ctx.inc > 0 ? ctx.inc : 5;
    const blank = (r) => Array.from({ length: n }, () => ({ w: L === 'ext' ? '' : 0, r }));
    const ps = (prevSets || []).filter(s => s.done && s.r > 0 && isWork(s));
    if (!ps.length) {
      // no history for this movement in this workout slot: fall back to the cross-workout recommendation
      if (ctx.rec && ctx.rec.w > 0) return { mode: 'rec', from: null, to: ctx.rec.w, sets: Array.from({ length: n }, () => ({ w: ctx.rec.w, r: ctx.rec.reps })) };
      return { sets: blank(item.min), mode: 'new' };
    }
    const last = ps[ps.length - 1], w = last.w;
    const rAt = (i) => ps[Math.min(i, ps.length - 1)].r;
    if (ctx.deload) {
      return { mode: 'deload', from: w, to: w, sets: Array.from({ length: n }, (_, i) => ({ w, r: clamp(rAt(i), item.min, item.max) })) };
    }
    // reference from another workout (no history in this slot): when its reps fall outside this slot's
    // range, re-solve the load for the bottom of this range at the target RIR instead of carrying the
    // weight across (6-10 pulldowns after 12-15 ones). Inside the range it's ordinary double progression.
    if (ctx.cross && (last.r < item.min || last.r > item.max) && (L !== 'assist' || bw > 0)) {
      const eff = last.r + (Number.isFinite(last.rir) ? last.rir : last.t === 'F' ? 0 : 1);
      const moved = effW(w, L, bw), e1 = moved * (1 + Math.min(eff, 30) / 30);
      if (e1 > 0) {
        const nw = fromEff(weightFor(e1, item.min, ctx.rir == null ? 2 : ctx.rir, step), L, bw, step);
        const heavier = L === 'assist' ? nw < w : nw > w, lighter = L === 'assist' ? nw > w : nw < w;
        return { mode: heavier ? 'up' : lighter ? 'down' : 'hold', from: w, to: nw, cross: true, sets: Array.from({ length: n }, () => ({ w: nw, r: item.min })) };
      }
    }
    const exceeded = ctx.trigger === 'hit' ? last.r >= item.max : last.r > item.max;
    if (exceeded) {
      const eff = last.r + (Number.isFinite(last.rir) ? last.rir : 0); // reps in reserve count as reps you could have done
      let nw;
      if (L === 'assist' && !(bw > 0)) nw = fix(Math.max(0, w - step));                 // no bodyweight: just take off one step of assistance
      else {
        // progress the load actually moved, then convert back to the number you log
        nw = fromEff(bump(effW(w, L, bw), eff, item.min, ctx.rir == null ? 2 : ctx.rir, step), L, bw, step);
        if (L === 'assist') nw = Math.min(nw, fix(Math.max(0, w - step)));             // always at least one step less assistance
        else nw = Math.max(nw, fix(w + step));                                          // always at least one step more load
      }
      if (L === 'assist' && w <= 0) return { mode: 'hold', from: w, to: w, sets: Array.from({ length: n }, () => ({ w, r: item.max })) }; // already unassisted
      return { mode: 'up', from: w, to: nw, sets: Array.from({ length: n }, () => ({ w: nw, r: item.min })) };
    }
    if (ctx.dropBelow && last.r < item.min && (w > 0 || L === 'assist')) {
      const nw = L === 'assist' ? fix(w + step) : fix(Math.max(0, w - step));
      return { mode: 'down', from: w, to: nw, sets: Array.from({ length: n }, () => ({ w: nw, r: item.min })) };
    }
    return { mode: 'hold', from: w, to: w, sets: Array.from({ length: n }, (_, i) => ({ w, r: clamp(rAt(i) + 1, item.min, item.max) })) };
  }

  // ---------- cross-workout recommendation ----------
  /* Recency weights for the last 6 instances of a movement, newest first. Gentle taper:
     newest carries ~22% of the estimate, oldest ~11%. */
  const REC_WEIGHTS = [1, 0.9, 0.8, 0.7, 0.6, 0.5];
  const REC_ASSUME_RIR = 1; // RIR assumed for sets logged without one
  /** Epley without the 20-rep cutoff (effective reps = reps + RIR can run past 20 on high-rep work); capped at 30. */
  const e1rmEff = (w, r) => (w > 0 && r > 0) ? w * (1 + Math.min(r, 30) / 30) : 0;
  /** instances: newest-first [{sets:[{w,r,rir,done}]}], one per session the movement appeared in, any workout/meso.
   * Each instance contributes its best set's e1RM (reps + logged RIR, or REC_ASSUME_RIR if blank).
   * Recency-weighted mean of the last 6 -> weight for the middle of item's range at `rir` reps in reserve.
   * returns {w, reps, e1, n} or null when there's no loaded history. */
  function recommend(instances, item, o) {
    o = o || {};
    const rir = o.rir == null ? 2 : o.rir, assume = o.assumeRir == null ? REC_ASSUME_RIR : o.assumeRir;
    const step = o.inc > 0 ? o.inc : 5;
    const e1s = [];
    for (const ins of instances || []) {
      const sets = (ins.sets || []).filter(s => s.done && s.w > 0 && s.r > 0 && isWork(s));
      if (!sets.length) continue;
      e1s.push(Math.max(...sets.map(s => e1rmEff(s.w, s.r + (Number.isFinite(s.rir) ? s.rir : s.t === 'F' ? 0 : assume)))));
      if (e1s.length === REC_WEIGHTS.length) break;
    }
    if (!e1s.length) return null;
    let num = 0, den = 0;
    e1s.forEach((v, i) => { num += v * REC_WEIGHTS[i]; den += REC_WEIGHTS[i]; });
    const e1 = num / den, reps = Math.round((item.min + item.max) / 2);
    const w = fix(roundTo(e1 / (1 + (reps + rir) / 30), step));
    return w > 0 ? { w, reps, e1: fix(e1), n: e1s.length } : null;
  }

  // ---------- week over week ----------
  /** Summary of one performance of a movement. o: {mode, bw} (load type + bodyweight then).
   * e1 = best working-set e1RM on load moved · top = heaviest working set (as logged) ·
   * reps / vol (load moved × reps) over hard sets · n = hard sets. */
  function perfSummary(sets, o) {
    o = o || {}; const L = o.mode || 'ext', bw = +o.bw || 0;
    const hard = (sets || []).filter(s => s.done !== false && isHard(s) && +s.r > 0), work = hard.filter(isWork);
    let e1 = 0, top = null;
    for (const s of work) {
      const v = e1rm(effW(s.w, L, bw), +s.r); if (v > e1) e1 = v;
      const m = effW(s.w, L, bw); if (!top || m > top.m || (m === top.m && +s.r > top.r)) top = { w: +s.w || 0, r: +s.r, m };
    }
    return { e1: fix(e1), top: top ? { w: top.w, r: top.r } : null, reps: hard.reduce((a, s) => a + (+s.r || 0), 0),
      vol: Math.round(hard.reduce((a, s) => a + effW(s.w, L, bw) * (+s.r || 0), 0)), n: hard.length, reps1: hard.map(s => +s.r || 0) };
  }
  /** Compare two summaries. Strength (best e1RM) when both have load; otherwise reps over the sets
   * both performances share (bodyweight work with no weigh-in). Within ±0.5% counts as level.
   * -> {dir: 'up'|'flat'|'down', basis: 'e1'|'reps', pct, diff} or null */
  function wowCompare(prev, cur) {
    if (!prev || !cur || !prev.n || !cur.n) return null;
    if (prev.e1 > 0 && cur.e1 > 0) {
      const pct = Math.round((cur.e1 / prev.e1 - 1) * 1000) / 10;
      return { dir: pct >= 0.5 ? 'up' : pct <= -0.5 ? 'down' : 'flat', basis: 'e1', pct, diff: fix(cur.e1 - prev.e1) };
    }
    const k = Math.min(prev.reps1.length, cur.reps1.length), sum = (a) => a.slice(0, k).reduce((x, y) => x + y, 0);
    const a = sum(prev.reps1), b = sum(cur.reps1); if (!a) return null;
    return { dir: b > a ? 'up' : b < a ? 'down' : 'flat', basis: 'reps', pct: Math.round((b / a - 1) * 1000) / 10, diff: b - a };
  }
  /** Least-squares e1RM trend over chronological points [{t, e1}] (needs 3+ points spanning 6+ days).
   * The weekly rate is clamped to ±5% so a lucky week can't project a world record.
   * -> {perWeek (e1 units), pct (% / week), base (fitted value at the last point), at(weeks)} */
  function e1Trend(pts) {
    pts = (pts || []).filter(p => p.e1 > 0).sort((a, b) => a.t - b.t);
    if (pts.length < 3 || pts[pts.length - 1].t - pts[0].t < 6 * 864e5) return null;
    const t0 = pts[pts.length - 1].t, xs = pts.map(p => (p.t - t0) / WEEK), ys = pts.map(p => p.e1);
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
    let num = 0, den = 0; xs.forEach((x, i) => { num += (x - mx) * (ys[i] - my); den += (x - mx) ** 2; });
    if (!den) return null;
    const base = my - (num / den) * mx;                                   // fitted value at the newest point (x = 0)
    const lim = base * 0.05, raw = num / den, perWeek = clamp(raw, -lim, lim);
    return { perWeek: fix(perWeek), pct: Math.round(perWeek / base * 1000) / 10, capped: Math.abs(raw) > lim, base: fix(base), at: (w) => fix(base + perWeek * w) };
  }
  /** Weight that puts `reps` reps at `rir` in reserve for a given e1RM (Epley inverse). */
  const weightFor = (e1, reps, rir, inc) => fix(roundTo(e1 / (1 + (reps + (rir || 0)) / 30), inc > 0 ? inc : 5));
  /** Reps to aim for at weight `w` when the plan said `ar` reps at `aw`: same effort (Epley, `rir` in
   * reserve), so going heavier asks for fewer reps and lighter for more. Load type aware (o: {mode, bw, rir}).
   * -> whole reps (1-30) or null when either load is unknown. */
  function repsFor(aw, ar, w, o) {
    o = o || {}; const L = o.mode || 'ext', bw = +o.bw || 0, R = o.rir == null ? 2 : +o.rir;
    const a = effW(aw, L, bw), b = effW(w, L, bw);
    if (!(a > 0) || !(b > 0) || !(+ar > 0)) return null;
    const e1 = a * (1 + (+ar + R) / 30);
    return clamp(Math.round(30 * (e1 / b - 1) - R), 1, 30);
  }


  // ---------- warm-up calculator ----------
  /* % of first working weight x reps. Ramps skip any step that rounds to a duplicate, to 0, or up to
     the working weight; barbell steps never go below the empty bar. */
  const WARMUP_SCHEMES = {
    std: { label: 'Standard · 50 / 70 / 85%', steps: [[0.5, 8], [0.7, 4], [0.85, 2]] },
    light: { label: 'Light · 60 / 80%', steps: [[0.6, 6], [0.8, 3]] },
    thorough: { label: 'Thorough · 40 / 55 / 70 / 85%', steps: [[0.4, 8], [0.55, 5], [0.7, 3], [0.85, 2]] },
  };
  function warmups(work, o) {
    o = o || {}; const step = o.inc > 0 ? o.inc : 5, bar = +o.bar || 0;
    const sch = (WARMUP_SCHEMES[o.scheme] || WARMUP_SCHEMES.std).steps, out = [];
    if (!(work > 0)) return out;
    for (const [p, r] of sch) {
      let w = Math.floor(work * p / step) * step;
      if (bar && w < bar) w = bar;
      w = fix(w);
      if (w <= 0 || w >= work || (out.length && w <= out[out.length - 1].w)) continue;
      out.push({ w, r });
    }
    return out;
  }

  // ---------- per-muscle volume feedback ----------
  /* RP-style. Answers per muscle after its last set in a workout:
     pump: low|mod|great · sore (since last time): none|early|ontime|still · joint: none|some|high · work: easy|good|hard|over
     -> change to that muscle's sets in that workout next week. */
  const FB_Q = {
    pump: { label: 'Pump', per: 'mv', opts: [['low', 'Low'], ['mod', 'Moderate'], ['great', 'Great']] },
    joint: { label: 'Joint pain', per: 'mv', opts: [['none', 'None'], ['some', 'Some'], ['high', 'A lot']] },
    sore: { label: 'Soreness since last time', per: 'mu', opts: [['none', 'Never sore'], ['early', 'Healed early'], ['ontime', 'Healed on time'], ['still', 'Still sore']] },
    work: { label: 'Workload', per: 'mu', opts: [['easy', 'Easy'], ['good', 'Good'], ['hard', 'Pushed limits'], ['over', 'Too much']] },
  };
  /* Pump and joint pain are asked per movement (f.mv[exId] = {pump, joint}); soreness and workload
     per muscle. Older sessions stored all four flat on the muscle; they still read the same. */
  const FB_MV = ['pump', 'joint'], FB_MU = ['sore', 'work'];
  const PUMP_S = { low: 0, mod: 1, great: 2 }, JOINT_S = { none: 0, some: 1, high: 2 };
  /** movement answers for a muscle's feedback: [{exId, pump, joint}] (flat legacy answers -> one entry) */
  function fbMoves(f) {
    if (!f) return [];
    if (f.mv) return Object.entries(f.mv).map(([exId, a]) => ({ exId, pump: a && a.pump, joint: a && a.joint }));
    return f.pump || f.joint ? [{ exId: null, pump: f.pump, joint: f.joint }] : [];
  }
  /** complete when soreness + workload are in and every movement in `exIds` has pump + joint
   * (without exIds: every movement answered so far, or the flat legacy pair) */
  function fbComplete(f, exIds) {
    if (!f || !f.sore || !f.work) return false;
    if (exIds && exIds.length) return exIds.every(id => f.mv && f.mv[id] && f.mv[id].pump && f.mv[id].joint);
    const mv = fbMoves(f);
    return mv.length > 0 && mv.every(a => a.pump && a.joint);
  }
  /** one muscle-level answer set: pump = mean over movements (rounded to the nearest level), joint = worst */
  function fbFlat(f) {
    const mv = fbMoves(f).filter(a => a.pump && a.joint);
    if (!mv.length) return { sore: f && f.sore, work: f && f.work };
    const p = mv.reduce((a, x) => a + PUMP_S[x.pump], 0) / mv.length, j = Math.max(...mv.map(x => JOINT_S[x.joint]));
    return { pump: p >= 1.5 ? 'great' : p <= 0.5 ? 'low' : 'mod', joint: ['none', 'some', 'high'][j], sore: f.sore, work: f.work };
  }
  /** -> -1 | 0 | 1 set. Adds only when the muscle is clearly under-stimulated AND fully recovered;
   * anything short of that holds. prio 'M' (maintain) never adds. */
  function volumeDelta(f, prio) {
    if (!fbComplete(f)) return 0;
    f = fbFlat(f);
    let d;
    if (f.joint === 'high' || f.work === 'over' || f.sore === 'still') d = -1;          // not recovering / hurting: back off
    else if (f.joint === 'some' || f.sore === 'ontime') d = 0;                          // at the edge of recovery: hold
    else if (f.pump === 'great' || f.work === 'hard') d = 0;                            // stimulus already high: hold
    else if (f.pump === 'low' || f.work === 'easy') d = 1;                              // under-dosed and recovered early
    else d = 0;                                                                          // moderate pump, good workload: working
    return prio === 'M' ? Math.min(0, d) : d;
  }
  /** per-item tie-breaks for distributeSets from movement answers: adds favour the best pump,
   * cuts come off the movement with joint pain first. items: [{exId}] */
  function fbPrefs(f, items) {
    const mv = (f && f.mv) || {};
    return {
      add: items.map(it => { const a = mv[it.exId]; return a && a.pump ? PUMP_S[a.pump] - (JOINT_S[a.joint] || 0) : 0; }),
      cut: items.map(it => { const a = mv[it.exId]; return a && a.joint ? JOINT_S[a.joint] : 0; }),
    };
  }
  /** Weekly ceiling of direct sets a muscle can grow to through feedback. */
  function weeklyCeiling(muscle, prio) {
    const v = VOL[muscle] || { p: 12 };
    return prio === 'M' ? weeklyTarget(muscle, 'M') : v.p + (prio === 'P' ? 4 : 0);
  }
  /** Largest set total this muscle's items in one workout may reach after feedback.
   * o: {muscle, prio, items (this workout), weekSets (muscle, whole week), daySets (all muscles, this workout)} */
  function addRoom(o) {
    const cur = o.items.reduce((a, it) => a + (+it.sets || 0), 0);
    const cap = sessionCap(o.muscle, o.prio);
    const byWeek = Math.max(0, weeklyCeiling(o.muscle, o.prio) - (o.weekSets || 0));
    const bySession = Math.max(0, SESSION_MAX - (o.daySets || 0));
    return Math.min(cap, cur + byWeek, cur + bySession);
  }
  /** Spread a set change across a muscle's plan items in one workout. Adds go to the item with the
   * fewest sets (up to `cap` total), cuts come off the item with the most (never below 1).
   * pref (optional, from fbPrefs): adds break ties toward the higher `add` score; cuts go first to the
   * item with the highest `cut` score (joint pain), then the most sets.
   * Mutates items; returns [{i, from, to}]. */
  function distributeSets(items, delta, cap, pref) {
    const ad = (pref && pref.add) || [], cu = (pref && pref.cut) || [];
    const ch = {}; let total = items.reduce((a, it) => a + (+it.sets || 0), 0);
    const note = (i, from) => { if (!(i in ch)) ch[i] = from; };
    for (let k = 0; k < Math.abs(delta); k++) {
      if (delta > 0) {
        if (cap && total >= cap) break;
        let bi = -1; items.forEach((it, i) => { if (bi < 0 || it.sets < items[bi].sets || (it.sets === items[bi].sets && (ad[i] || 0) > (ad[bi] || 0))) bi = i; });
        if (bi < 0) break; note(bi, items[bi].sets); items[bi].sets++; total++;
      } else {
        let bi = -1; items.forEach((it, i) => { if (it.sets > 1 && (bi < 0 || (cu[i] || 0) > (cu[bi] || 0) || ((cu[i] || 0) === (cu[bi] || 0) && it.sets > items[bi].sets))) bi = i; });
        if (bi < 0) break; note(bi, items[bi].sets); items[bi].sets--; total--;
      }
    }
    return Object.keys(ch).map(i => ({ i: +i, from: ch[i], to: items[i].sets })).filter(c => c.from !== c.to);
  }

  // ---------- volume model ----------
  /* Weekly targets are EFFECTIVE (fractional) sets: direct sets + half of the sets from compounds
     that also train the muscle (Remmert/Pelland 2025 count indirect work at 0.5). The planner turns
     them into DIRECT targets by subtracting the credit from donor muscles, so biceps on a plan with
     12 back sets need ~4 curls instead of 10.
     m = maintenance (~MEV), n = normal (productive middle), p = priority (upper MAV).
     cap = most direct sets worth doing for it in one session (~11 fractional sets/session is where
     extra sets stop showing a detectable benefit). freq = most sessions per week it recovers from. */
  const VOL = {
    'Chest': { m: 6, n: 10, p: 16, cap: 6, freq: 3 },
    'Back': { m: 6, n: 12, p: 18, cap: 7, freq: 3 },
    'Traps': { m: 2, n: 6, p: 12, cap: 5, freq: 3 },
    'Side Delts': { m: 4, n: 10, p: 16, cap: 6, freq: 4 },
    'Rear Delts': { m: 3, n: 8, p: 14, cap: 5, freq: 4 },
    'Biceps': { m: 4, n: 10, p: 14, cap: 5, freq: 3 },
    'Triceps': { m: 4, n: 10, p: 14, cap: 5, freq: 3 },
    'Forearms': { m: 0, n: 4, p: 8, cap: 4, freq: 4 },
    'Quads': { m: 6, n: 10, p: 16, cap: 6, freq: 3 },
    'Hamstrings': { m: 4, n: 8, p: 12, cap: 5, freq: 3 },
    'Glutes': { m: 3, n: 8, p: 14, cap: 5, freq: 3 },
    'Calves': { m: 4, n: 8, p: 14, cap: 5, freq: 4 },
    'Abs': { m: 0, n: 6, p: 12, cap: 5, freq: 4 },
  };
  /* Indirect credit: receiver <- [donor, fraction of each donor set]. Donors always come before their
     receivers in DAY_ORDER, so donor sets are known when the receiver's target is set. */
  const OVERLAP = {
    'Triceps': [['Chest', 0.5]],
    'Biceps': [['Back', 0.5]],
    'Rear Delts': [['Back', 0.5]],
    'Traps': [['Back', 0.25]],
    'Forearms': [['Back', 0.25], ['Biceps', 0.25, 'all']],   // curls do load the forearms: every biceps set counts
    'Glutes': [['Quads', 0.5], ['Hamstrings', 0.5]],
  };
  const MAX_PRIO = 3;                 // recommended Priority muscles per mesocycle (more is allowed, with a warning)
  const SESSION_MAX = 30;             // feedback never grows a session past this many working sets
  // minimum share of the effective target kept as direct work, so a Priority muscle still gets its own lifts
  const DIRECT_FLOOR = { P: 0.4, N: 0, M: 0 };
  const UPPER = ['Chest', 'Back', 'Traps', 'Side Delts', 'Rear Delts', 'Triceps', 'Biceps', 'Forearms'];
  const LOWER = ['Quads', 'Hamstrings', 'Glutes', 'Calves', 'Abs'];
  // order inside a session: heavy compound muscles first, then arms/calves/abs
  const DAY_ORDER = ['Chest', 'Back', 'Quads', 'Hamstrings', 'Glutes', 'Traps', 'Side Delts', 'Rear Delts', 'Triceps', 'Biceps', 'Forearms', 'Calves', 'Abs'];

  /** effective (fractional) weekly target */
  function weeklyTarget(muscle, prio) {
    const v = VOL[muscle]; if (!v) return prio === 'P' ? 12 : prio === 'M' ? 4 : 8;
    return prio === 'P' ? v.p : prio === 'M' ? v.m : v.n;
  }
  /** sets a muscle gets from other muscles' sets. direct: {muscle: sets}; comp: {muscle: compound sets}
   * (only compound sets give credit; without comp every donor set is treated as compound) */
  function indirectSets(muscle, direct, comp) {
    return (OVERLAP[muscle] || []).reduce((a, [d, f, all]) => a + f * (((all || !comp ? direct : comp) || {})[d] || 0), 0);
  }
  /** direct weekly sets needed once donor sets are credited */
  function directTarget(muscle, prio, direct, comp) {
    const eff = weeklyTarget(muscle, prio), floor = Math.ceil(eff * (DIRECT_FLOOR[prio] || 0));
    const d = Math.max(floor, Math.round(eff - indirectSets(muscle, direct, comp)));
    return d === 1 ? (prio === 'M' ? 0 : 2) : d;      // a lone weekly set isn't worth a slot
  }
  /** per-session direct cap; Priority muscles get two more sets */
  function sessionCap(muscle, prio) {
    return ((VOL[muscle] || { cap: 6 }).cap) + (prio === 'P' ? 2 : 0);
  }
  /** direct targets for every muscle (or just `only`), donors first. prio: {muscle:'P'|'N'|'M'} */
  function directTargets(prio, only) {
    const out = {}, keep = only ? new Set(only) : null;
    for (const mu of DAY_ORDER) { if (keep && !keep.has(mu)) continue; out[mu] = directTarget(mu, (prio && prio[mu]) || 'N', out); }
    return out;
  }
  /** direct + indirect sets per muscle */
  function effectiveVolume(direct, comp) {
    const out = {};
    for (const mu of new Set([...DAY_ORDER, ...Object.keys(direct || {})])) {
      const v = ((direct && direct[mu]) || 0) + indirectSets(mu, direct, comp);
      if (v) out[mu] = Math.round(v * 2) / 2;
    }
    return out;
  }
  /** next priority when the chip is tapped (N -> P -> M -> N). No hard limit: past MAX_PRIO the UI warns. */
  function nextPrio(prio, muscle) {
    const c = (prio && prio[muscle]) || 'N';
    return c === 'N' ? 'P' : c === 'P' ? 'M' : 'N';
  }
  const prioCount = (prio) => Object.values(prio || {}).filter(v => v === 'P').length;

  /** choose f of the candidate days: lightest resulting max load, then most even, then most spread out */
  function pickDays(idxs, f, dayLoad, add, n) {
    let best = null, bestKey = null;
    const combos = (start, acc) => {
      if (acc.length === f) {
        const loads = dayLoad.slice(); acc.forEach((di, k) => { loads[di] += add[k]; });
        const mx = Math.max(...acc.map(di => loads[di])), sum = acc.reduce((a, di) => a + dayLoad[di], 0);
        // spacing: smallest circular gap between chosen days (bigger is better recovery)
        let gap = n; if (acc.length > 1) for (let i = 0; i < acc.length; i++) { const g = ((acc[(i + 1) % acc.length] - acc[i]) + n) % n || n; gap = Math.min(gap, g); }
        const key = [mx, sum, -gap];
        if (!bestKey || key[0] < bestKey[0] || (key[0] === bestKey[0] && (key[1] < bestKey[1] || (key[1] === bestKey[1] && key[2] < bestKey[2])))) { best = acc.slice(); bestKey = key; }
        return;
      }
      for (let i = start; i < idxs.length; i++) { acc.push(idxs[i]); combos(i + 1, acc); acc.pop(); }
    };
    combos(0, []);
    return best || idxs.slice(0, f);
  }
  /** -> {names:[], load:[{muscle:sets}], targets:{muscle:direct}} */
  function buildSplit(days, prio, type, free, share) {
    const n = Math.max(1, Math.min(7, days)); let dayMuscles, names;
    if (type === 'freestyle') {
      dayMuscles = (free || []).slice(0, n).map(a => [...new Set((a || []).filter(Boolean))]);
      while (dayMuscles.length < n) dayMuscles.push([]);
      names = dayMuscles.map((a, i) => a.length ? a.slice(0, 3).join(' / ') + (a.length > 3 ? ' +' + (a.length - 3) : '') : 'Day ' + (i + 1));
    } else if (type === 'upper-lower') {
      const up = Math.ceil(n / 2); let u = up, l = n - up; const seq = [];
      while (u || l) { if (u) { seq.push('U'); u--; } if (l) { seq.push('L'); l--; } }
      dayMuscles = seq.map(s => s === 'U' ? UPPER.slice() : LOWER.slice());
      names = seq.map((s, i) => (s === 'U' ? 'Upper' : 'Lower') + ' ' + seq.slice(0, i + 1).filter(x => x === s).length);
    } else {
      dayMuscles = Array.from({ length: n }, () => [...UPPER, ...LOWER]);
      names = Array.from({ length: n }, (_, i) => 'Full Body ' + String.fromCharCode(65 + i));
    }
    const P = (mu) => (prio && prio[mu]) || 'N';
    const load = dayMuscles.map(() => ({}));
    const present = new Set(dayMuscles.flat());
    // 1) weekly direct totals, donors first so receivers get credit only for sets actually planned
    const plan = [], planned = {};
    for (const mu of DAY_ORDER.concat([...present].filter(m => DAY_ORDER.indexOf(m) < 0))) {
      if (!present.has(mu)) continue;
      const idxs = dayMuscles.map((a, i) => a.indexOf(mu) >= 0 ? i : -1).filter(i => i >= 0);
      const comp = {}; for (const k in planned) comp[k] = planned[k] * (share && share[k] != null ? share[k] : 1);
      const picked = type === 'freestyle';                       // you chose these days: train it on every one
      const wk = directTarget(mu, P(mu), planned, comp); if (!idxs.length || (wk <= 0 && !picked)) continue;
      const v = { freq: 3, ...VOL[mu], cap: sessionCap(mu, P(mu)) };
      let f = Math.max(1, Math.ceil(wk / 6));                  // ~6 sets a session, so a muscle lands on fewer days
      // anchors (chest/back up top, quads/hams below) go on every eligible day they can recover from, so no
      // upper day comes out push-only or pull-only and no lower day skips a squat or hinge
      if (ANCHORS.has(mu)) f = Math.max(f, Math.min(idxs.length, v.freq, Math.floor(wk / 2)));
      f = Math.min(f, v.freq, idxs.length);                    // respect recovery + days available
      f = Math.min(idxs.length, Math.max(f, Math.ceil(wk / v.cap))); // spread out rather than exceed cap
      if (picked) f = idxs.length;
      // per-session cap wins over the weekly target; fewer sets than days = one set on each day
      const total = Math.max(f, Math.min(wk, v.cap * f));
      planned[mu] = total; plan.push({ mu, idxs, f, total });
    }
    // 2) place the biggest blocks first, each on the lightest days, so sessions come out even
    const dayLoad = load.map(() => 0);
    plan.sort((a, b) => b.total - a.total || a.f - b.f || DAY_ORDER.indexOf(a.mu) - DAY_ORDER.indexOf(b.mu));
    for (const { mu, idxs, f, total } of plan) {
      const base = Math.floor(total / f), rem = total - base * f;
      const add = Array.from({ length: f }, (_, k) => base + (k < rem ? 1 : 0));
      const chosen = pickDays(idxs, f, dayLoad, add, n).slice().sort((a, b) => dayLoad[a] - dayLoad[b] || a - b);
      chosen.forEach((di, k) => { load[di][mu] = add[k]; dayLoad[di] += add[k]; });
    }
    // never hand back fewer days than asked for
    load.forEach((l, di) => {
      if (Object.keys(l).length) return;
      dayMuscles[di].slice().sort((a, b) => weeklyTarget(b, P(b)) - weeklyTarget(a, P(a)))
        .slice(0, 3).forEach(mu => { l[mu] = 3; });
    });
    return { names, load, targets: planned };
  }
  const ANCHORS = new Set(['Chest', 'Back', 'Quads', 'Hamstrings']);

  /* Movement patterns. The generator never puts two lifts of one pattern on the same day (no barbell
     squat + Smith squat, no two lateral raises) and rotates patterns across the week, so hamstrings get
     a hinge AND a curl, back gets a vertical pull AND a row. Unknown/custom lifts are their own pattern. */
  const PATTERNS = [
    [/pullover|straight arm/i, 'pullover'],
    [/assisted pull|pull ?up|chin ?up|pulldown/i, 'vpull'],
    [/row/i, 'row'],
    [/^deadlift/i, 'deadlift'],
    [/incline.*(press|bench)/i, 'incline'],
    [/fly|pec deck|crossover/i, 'fly'],
    [/close grip|triceps dip|assisted dip|jm press/i, 'tripress'],
    [/bench press|chest press|chest dip|push ?up/i, 'flat'],
    [/lateral raise/i, 'lateral'],
    [/overhead press|shoulder press/i, 'ohp'],
    [/face pull|reverse fly|rear delt/i, 'reardelt'],
    [/shrug/i, 'shrug'],
    [/hammer/i, 'hammer'],
    [/preacher/i, 'preacher'],
    [/incline.*curl/i, 'inclinecurl'],
    [/wrist curl/i, 'wrist'],
    [/reverse curl/i, 'revcurl'],
    [/leg curl|nordic|glute.?ham/i, 'legcurl'],
    [/curl/i, 'curl'],
    [/pushdown/i, 'pushdown'],
    [/overhead triceps|triceps extension/i, 'ohext'],
    [/skull/i, 'skull'],
    [/hack squat|leg press|pendulum|belt squat/i, 'machsquat'],
    [/split squat|lunge|step ?up/i, 'lunge'],
    [/squat/i, 'squat'],
    [/leg extension/i, 'legext'],
    [/romanian|rdl|stiff|good morning/i, 'hinge'],
    [/hip thrust|glute bridge/i, 'thrust'],
    [/abduct/i, 'abduct'],
    [/kickback/i, 'kickback'],
    [/back extension|hyperextension/i, 'backext'],
    [/seated calf/i, 'seatcalf'],
    [/calf/i, 'calf'],
    [/leg raise|knee raise/i, 'legraise'],
    [/crunch|sit ?up/i, 'crunch'],
    [/ab wheel|rollout/i, 'rollout'],
  ];
  /** guess from the name only (what the editor pre-fills) */
  function guessPattern(name) {
    const n = String(name || '');
    for (const [re, p] of PATTERNS) if (re.test(n)) return p;
    return '';
  }
  /** ex.pat (set in the exercise editor) wins over the name guess; no match = its own pattern */
  function patternOf(ex) {
    return (ex && ex.pat) || guessPattern(ex && ex.name) || 'x:' + ((ex && ex.id) || (ex && ex.name) || '');
  }
  /* Labels for the editor's Pattern picker, grouped by the muscle they usually train. */
  const PATTERN_LABELS = {
    flat: 'Flat press', incline: 'Incline press', fly: 'Fly', vpull: 'Vertical pull', row: 'Row', pullover: 'Pullover / straight-arm',
    deadlift: 'Deadlift', shrug: 'Shrug', lateral: 'Lateral raise', ohp: 'Overhead press', reardelt: 'Rear delt / face pull',
    curl: 'Curl', inclinecurl: 'Incline curl', hammer: 'Hammer curl', preacher: 'Preacher curl', pushdown: 'Pushdown',
    ohext: 'Overhead extension', skull: 'Skullcrusher', tripress: 'Close-grip press / dip', wrist: 'Wrist curl', revcurl: 'Reverse curl',
    squat: 'Squat', machsquat: 'Machine squat / leg press', lunge: 'Lunge / split squat', legext: 'Leg extension', hinge: 'Hinge (RDL)',
    legcurl: 'Leg curl', thrust: 'Hip thrust / bridge', abduct: 'Abduction', kickback: 'Kickback', backext: 'Back extension',
    calf: 'Calf raise', seatcalf: 'Seated calf raise', crunch: 'Crunch', legraise: 'Leg raise', rollout: 'Rollout',
  };
  /* Single-joint patterns. They train their own muscle fully but give no compound credit to another
     muscle (a fly isn't triceps work; a leg extension isn't glute work), and never lead a big muscle's day. */
  const ISO_PATTERNS = new Set(['fly', 'pullover', 'shrug', 'lateral', 'reardelt', 'curl', 'inclinecurl', 'hammer', 'preacher', 'pushdown',
    'ohext', 'skull', 'wrist', 'revcurl', 'legext', 'legcurl', 'abduct', 'kickback', 'calf', 'seatcalf', 'crunch', 'legraise']);
  /** ex.iso (editor checkbox) wins; otherwise from the pattern. Unknown custom lifts count as compound. */
  function isIso(ex) {
    if (ex && typeof ex.iso === 'boolean') return ex.iso;
    return ISO_PATTERNS.has(patternOf(ex));
  }
  /* Lifts the generator doesn't hand out on its own (still in the library, and kept if you used them
     last meso): conventional deadlifts are a lot of fatigue per hypertrophy set. */
  const GEN_SKIP = new Set(['deadlift']);

  /** Candidate list for a muscle: prefer-first, library order, assisted variants dropped when the
   * bodyweight version is also on offer (and vice versa if you used the assisted one last meso). */
  function genCandidates(list, prefer) {
    const has = (e) => !!(prefer && prefer.has(e.id));
    let out = list.filter(e => !GEN_SKIP.has(patternOf(e)) || has(e));
    const pairs = {};
    out.forEach(e => { const p = patternOf(e); (pairs[p] || (pairs[p] = [])).push(e); });
    out = out.filter(e => {
      const same = pairs[patternOf(e)];
      if (e.load === 'assist') return has(e) || !same.some(o => o.load === 'bw');
      if (e.load === 'bw') return !same.some(o => o.load === 'assist' && has(o)) || has(e);
      return true;
    });
    return out.length ? out : list.slice();
  }
  // muscles whose first lift of the day must be a compound when one is available (arms, delts, calves:
  // the isolation IS the main lift)
  const LEAD_COMPOUND = new Set(['Chest', 'Back', 'Quads', 'Glutes']);   // hamstrings: a leg curl is a fine main lift
  function lexLess(a, b) { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; }
  /** pick k distinct lifts for one muscle on one day: new pattern today first, then patterns this
   * muscle hasn't had this week, then lifts it hasn't had, then preferred / library order */
  function pickLifts(cands, k, dayPat, weekPat, weekEx, mu, bad) {
    const picked = [], lead = LEAD_COMPOUND.has(mu) && cands.some(e => !isIso(e)), dk = (p) => mu + '|' + p;
    for (let s = 0; s < k; s++) {
      let best = null, bestKey = null;
      cands.forEach((e, i) => {
        if (picked.includes(e)) return;
        const p = patternOf(e);
        // a movement that rates poorly for you (low pump, joint pain, stalled) only gets in when nothing else fits today
        const key = [dayPat.has(dk(p)) ? 1 : 0, lead && !picked.length && isIso(e) ? 1 : 0, bad && bad.has(e.id) ? 1 : 0, weekPat[p] || 0, weekEx[e.id] || 0, i];
        if (!bestKey || lexLess(key, bestKey)) { best = e; bestKey = key; }
      });
      if (!best || (bestKey[0] && picked.length)) break;   // ran out of distinct patterns: fewer, bigger slots
      picked.push(best); dayPat.add(dk(patternOf(best)));
      weekPat[patternOf(best)] = (weekPat[patternOf(best)] || 0) + 1; weekEx[best.id] = (weekEx[best.id] || 0) + 1;
    }
    return picked;
  }

  /** split a muscle's session sets into 2-4 set exercises */
  function chunkSets(total, maxEx) {
    if (total <= 0) return [];
    let n = total >= 14 ? 4 : total >= 9 ? 3 : total >= 5 ? 2 : 1;
    n = Math.min(n, Math.max(1, maxEx), total);
    const base = Math.floor(total / n), rem = total - base * n;
    return Array.from({ length: n }, (_, i) => base + (i < rem ? 1 : 0));
  }
  /** Build full day plans. exercises in library order (compound first per muscle).
   * prefer: Set of exIds used last meso. ranges: {exId:{min,max}} from last meso. */
  /* Two passes: credit depends on how many donor sets end up compound, which isn't known until lifts
     are picked. Pass 1 assumes all compound; pass 2 re-splits with the real compound share, so a fly
     or leg curl in the plan earns triceps / glutes a little more direct work. */
  function generatePlan(o) {
    const first = generateOnce(o);
    const exById = {}; for (const e of o.exercises) exById[e.id] = e;
    const dir = planVolume(first, exById), comp = planVolume(first, exById, e => !isIso(e)), share = {};
    for (const mu in dir) share[mu] = dir[mu] ? (comp[mu] || 0) / dir[mu] : 1;
    return Object.values(share).every(v => v === 1) ? first : generateOnce(o, share);
  }
  /* Candidate order for one muscle: lifts that rate well for you, then same-pattern alternates for a
     lift that stalled last block, then last block's lifts, then the library, then poor/stalled ones. */
  function rankOf(e, o, alt) {
    const r = o.ratings && o.ratings[e.id], prev = o.prefer && o.prefer.has(e.id);
    if (r && (r.stall || r.tier === 'poor')) return 4;
    if (r && r.tier === 'good') return 0;
    if (alt.has(e.id)) return 1;
    return prev ? 2 : 3;
  }
  function generateOnce(o, share) {
    const { names, load } = buildSplit(o.days, o.prio, o.type, o.free, share);
    const R = o.ratings || {}, bad = new Set(Object.keys(R).filter(id => R[id] && (R[id].stall || R[id].tier === 'poor')));
    const stalledPrev = o.exercises.filter(e => o.prefer && o.prefer.has(e.id) && R[e.id] && R[e.id].stall);
    const stallPat = new Set(stalledPrev.map(e => e.muscle + '|' + patternOf(e)));
    const alt = new Set(o.exercises.filter(e => !bad.has(e.id) && stallPat.has(e.muscle + '|' + patternOf(e))).map(e => e.id));
    const byMuscle = {};
    for (const e of o.exercises) (byMuscle[e.muscle] || (byMuscle[e.muscle] = [])).push(e);
    for (const mu in byMuscle) {
      byMuscle[mu] = byMuscle[mu].map((e, i) => [e, i]).sort((a, b) => rankOf(a[0], o, alt) - rankOf(b[0], o, alt) || a[1] - b[1]).map(x => x[0]);
      byMuscle[mu] = genCandidates(byMuscle[mu], o.prefer);
    }
    const TIER = { P: 0, N: 1, M: 2 }, weekPat = {}, weekEx = {};
    const tier = mu => TIER[(o.prio && o.prio[mu]) || 'N'];
    const days = load.map((l, di) => {
      const dayPat = new Set();
      return {
        id: uid(), name: names[di],
        items: Object.keys(l).sort((a, b) => tier(a) - tier(b) || DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b)).flatMap(mu => {
          const cands = byMuscle[mu] || []; if (!cands.length || !(l[mu] > 0)) return [];
          const wp = weekPat[mu] || (weekPat[mu] = {});
          const want = chunkSets(l[mu], cands.length).length;
          const lifts = pickLifts(cands, want, dayPat, wp, weekEx, mu, bad);
          return chunkSets(l[mu], lifts.length).map((sets, k) => {
            const ex = lifts[k], rg = (o.ranges && o.ranges[ex.id]) || ex;
            return { exId: ex.id, sets, min: rg.min, max: rg.max };
          });
        })
      };
    }).filter(d => d.items.length);
    // a lift that stalled last block and isn't in the new plan: tag the movement that took its place
    // (same muscle and pattern first, else any new lift for that muscle) so the builder can show it
    const used = new Set(days.flatMap(d => d.items.map(it => it.exId))), exById = {};
    for (const e of o.exercises) exById[e.id] = e;
    for (const s of stalledPrev) {
      if (used.has(s.id)) continue;
      const items = days.flatMap(d => d.items).filter(it => !it.repl && !(o.prefer && o.prefer.has(it.exId)) && exById[it.exId].muscle === s.muscle);
      const it = items.find(x => patternOf(exById[x.exId]) === patternOf(s)) || items[0];
      if (it) it.repl = s.id;
    }
    return days;
  }

  // ---------- movement ratings ----------
  /* Your own rating of a movement, from the pump / joint-pain answers you gave on it and how its
     estimated 1RM has moved. o: {fb: [{t, pump, joint}], series: [{t, e1}] chronological}.
     -> {score 0-100, tier 'good'|'ok'|'poor', pump 0-2, joint 0-2, pct %/week, stall, n, s} or null
     when there's nothing to go on (fewer than 2 ratings and fewer than 3 sessions). */
  const RATE_GOOD = 62, RATE_POOR = 38, STALL_MIN_DAYS = 14;
  function moveRating(o) {
    const fb = (o.fb || []).filter(x => x && x.pump).sort((a, b) => b.t - a.t).slice(0, REC_WEIGHTS.length);
    const ser = (o.series || []).filter(p => p.e1 > 0).slice(-8);
    if (fb.length < 2 && ser.length < 3) return null;
    const wavg = (k, map) => { let n = 0, d = 0; fb.forEach((x, i) => { if (x[k] in map) { n += map[x[k]] * REC_WEIGHTS[i]; d += REC_WEIGHTS[i]; } }); return d ? n / d : null; };
    const pump = fb.length ? wavg('pump', PUMP_S) : null, joint = fb.length ? wavg('joint', JOINT_S) : null;
    const tr = e1Trend(ser), pct = tr ? tr.pct : null;
    const days = ser.length ? Math.round((ser[ser.length - 1].t - ser[0].t) / 864e5) : 0;
    // not progressing: 4+ sessions over 2+ weeks, and the last 3 never beat the earlier best or the fitted
    // trend is flat / falling (4 sessions inside one high-frequency week is too little to call a stall)
    const stall = ser.length >= 4 && days >= STALL_MIN_DAYS && (stalled(ser.slice(-6)) || (pct != null && pct <= 0));
    let score = 50;
    if (pump != null) score += (pump - 1) * 20;
    if (joint != null) score -= joint * 15;
    if (pct != null) score += clamp(pct, -2, 3) * 6;
    if (stall) score -= 15;
    score = Math.round(clamp(score, 0, 100));
    const r2 = (v) => v == null ? null : Math.round(v * 100) / 100;
    return { score, tier: score >= RATE_GOOD ? 'good' : score <= RATE_POOR ? 'poor' : 'ok', pump: r2(pump), joint: r2(joint), pct, capped: !!(tr && tr.capped), stall, n: fb.length, s: ser.length, days };
  }
  /** muscle groups not picked on any freestyle day */
  function missingMuscles(free) {
    const picked = new Set((free || []).flat().filter(Boolean));
    return DAY_ORDER.filter(m => !picked.has(m));
  }
  /** weekly sets per muscle implied by a set of days */
  /** filter(ex): count only matching lifts (e.g. compound ones for credit) */
  function planVolume(days, exById, filter) {
    const out = {};
    for (const d of days) for (const it of d.items) {
      const ex = exById[it.exId]; if (!ex || (filter && !filter(ex))) continue;
      const mu = ex.muscle; if (mu) out[mu] = (out[mu] || 0) + (+it.sets || 0);
    }
    return out;
  }

  // ---------- analytics ----------
  /** o: {mode, bw} — mode from the exercise's load type, bw = bodyweight at the time */
  const bestE1 = (sets, o) => Math.max(0, ...sets.filter(s => s.done && isWork(s)).map(s => e1rm(o ? effW(s.w, o.mode, o.bw) : s.w, s.r)));

  function hardSetsByMuscle(sessions, exById, filter, exFilter) {
    const out = {};
    for (const s of sessions) {
      if (filter && !filter(s)) continue;
      for (const it of s.items) {
        const ex = exById[it.exId]; if (!ex || (exFilter && !exFilter(ex))) continue;
        const m = ex.muscle; if (!m) continue;
        const c = it.sets.filter(x => x.done && isHard(x)).length;
        out[m] = (out[m] || 0) + c;
      }
    }
    return out;
  }

  /** per exercise: [{t, e1}] best e1RM per session, chronological. o: {mode, bwAt(t)} */
  function exerciseSeries(sessions, exId, o) {
    o = o || {};
    return sessions.filter(s => s.items.some(i => i.exId === exId))
      .sort((a, b) => a.start - b.start)
      .map(s => { const lo = { mode: o.mode || 'ext', bw: o.bwAt ? o.bwAt(s.start) : 0 }; return { t: s.start, e1: Math.max(0, ...s.items.filter(i => i.exId === exId).map(i => bestE1(i.sets, lo))), week: s.week }; })
      .filter(p => p.e1 > 0);
  }

  const WEEK = 7 * 864e5;
  /** Muscle-group strength index: mean over exercises of (weekly best e1RM / first-seen e1RM) * 100. */
  function muscleIndex(sessions, exercises, muscle, t0, bwAt) {
    const exs = exercises.filter(e => e.muscle === muscle);
    const per = exs.map(e => exerciseSeries(sessions, e.id, { mode: e.load, bwAt })).filter(a => a.length);
    if (!per.length) return [];
    const tEnd = Math.max(...per.map(a => a[a.length - 1].t));
    const nb = Math.floor((tEnd - t0) / WEEK) + 1;
    const bins = [];
    for (let b = 0; b < nb; b++) {
      const vals = [];
      for (const a of per) {
        const base = a[0].e1;
        const inBin = a.filter(p => Math.floor((p.t - t0) / WEEK) === b);
        const upto = a.filter(p => Math.floor((p.t - t0) / WEEK) <= b);
        if (!upto.length) continue;
        const v = inBin.length ? Math.max(...inBin.map(p => p.e1)) : upto[upto.length - 1].e1;
        vals.push(v / base * 100);
      }
      if (vals.length) bins.push({ x: b, y: vals.reduce((p, c) => p + c, 0) / vals.length });
    }
    return bins;
  }

  /** true if the last 3 sessions of the exercise show no e1RM gain over the best of the earlier ones */
  function stalled(series) {
    if (series.length < 4) return false;
    const recent = series.slice(-3), prior = series.slice(0, -3);
    return Math.max(...recent.map(p => p.e1)) <= Math.max(...prior.map(p => p.e1)) * 1.0;
  }

  // ---------- adherence (AI coach summary) ----------
  /* Planned vs done for one mesocycle, from the current plan (feedback may have changed set counts
     along the way, so planned sets are approximate). sessions: this meso's finished sessions.
     -> {weeks: [{week, done, planned, sets, plannedSets, partial}], days: [{id, name, done, of, sets, plannedSets,
        mins, skipped}], sessRate, setRate} — rates over finished weeks only (current week if complete). */
  function mesoAdherence(meso, sessions, exById) {
    const mu = (it) => exById[it.exId] && exById[it.exId].muscle;
    const plannedFor = (d, wk) => d.items.reduce((a, it) => a + plannedSets(it.sets, meso.prio && meso.prio[mu(it)], wk, meso), 0);
    const hard = (s) => s.items.reduce((a, it) => a + it.sets.filter(x => x.done !== false && isHard(x)).length, 0);
    const weeks = [], last = Math.max(1, meso.week || 1);
    for (let wk = 1; wk <= last; wk++) {
      const ss = sessions.filter(s => s.week === wk), ids = new Set(ss.map(s => s.dayId));
      const done = meso.days.filter(d => ids.has(d.id)).length;
      weeks.push({ week: wk, done, planned: meso.days.length, sets: ss.reduce((a, s) => a + hard(s), 0),
        plannedSets: meso.days.reduce((a, d) => a + plannedFor(d, wk), 0), deload: isDeload(meso, wk), partial: wk === last && done < meso.days.length });
    }
    const full = weeks.filter(w => !w.partial);
    const days = meso.days.map(d => {
      const ss = sessions.filter(s => s.dayId === d.id && full.some(w => w.week === s.week));
      const byWk = {}; ss.forEach(s => { (byWk[s.week] = byWk[s.week] || []).push(s); });
      const one = Object.values(byWk).map(a => a[a.length - 1]);           // a redo counts once: the last one
      const pids = new Set(d.items.map(it => it.pid).filter(Boolean));
      const skipped = one.reduce((a, s) => a + [...pids].filter(pid => !s.items.some(it => it.pid === pid)).length, 0);
      const mins = one.map(sessionMins).filter(x => x != null && x <= MAX_PLAUSIBLE_MIN);
      return { id: d.id, name: d.name, dow: d.dow, done: one.length, of: full.length,
        sets: one.reduce((a, s) => a + hard(s), 0), plannedSets: one.reduce((a, s) => a + plannedFor(d, s.week), 0),
        mins: mins.length ? Math.round(mins.reduce((a, b) => a + b, 0) / mins.length) : null, skipped };
    });
    const sum = (a, k) => a.reduce((x, w) => x + w[k], 0);
    return { weeks, days,
      sessRate: full.length ? sum(full, 'done') / sum(full, 'planned') : null,
      setRate: full.length && sum(full, 'plannedSets') ? sum(full, 'sets') / sum(full, 'plannedSets') : null };
  }

  /* Session clock, for the AI summary. A workout left open for hours (timer never stopped) says nothing
     about how long training takes, so anything past MAX_PLAUSIBLE_MIN is flagged and left out. */
  const MAX_PLAUSIBLE_MIN = 180;
  const sessionMins = (s) => s && s.end > s.start ? Math.round((s.end - s.start) / 60000) : null;
  const hardSets = (s) => s.items.reduce((a, it) => a + it.sets.filter(x => x.done !== false && isHard(x)).length, 0);
  /** Median minutes per hard set over sessions with a believable clock (10-180 min, 5+ hard sets).
   * -> {minPerSet, n} | null with fewer than 3 such sessions. */
  function trainingPace(sessions) {
    const v = (sessions || []).map(s => { const m = sessionMins(s), n = hardSets(s); return m != null && m >= 10 && m <= MAX_PLAUSIBLE_MIN && n >= 5 ? m / n : null; })
      .filter(x => x != null).sort((a, b) => a - b);
    if (v.length < 3) return null;
    const mid = v.length >> 1, med = v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
    return { minPerSet: Math.round(med * 10) / 10, n: v.length };
  }
  /** Workouts per week over the last `days` (default 56), counted from the first workout when that's
   * inside the window, so someone who started 3 weeks ago isn't averaged over 8.
   * -> {n, weeks, perWeek, since (first workout's time, or null when the whole window counts)} */
  function trainingFrequency(sessions, now, days) {
    const t = now || Date.now(), from = t - (days || 56) * 864e5;
    const ss = (sessions || []).filter(s => s.start > from && s.start <= t).sort((a, b) => a.start - b.start);
    const first = ss.length ? ss[0].start : null, late = first != null && first - from > 7 * 864e5;
    const weeks = Math.max(1, (t - (late ? first : from)) / WEEK);
    return { n: ss.length, weeks: Math.round(weeks * 10) / 10, perWeek: Math.round(ss.length / weeks * 10) / 10, since: late ? first : null };
  }

  /** When a block actually ran, for the AI summary: planned length vs the week it reached, whether it
   * ended early, real dates. sessions: this meso's finished sessions. now: for a block still running. */
  function blockSpan(meso, sessions, now) {
    const ss = (sessions || []).filter(s => s.start).sort((a, b) => a.start - b.start);
    const planned = meso.planWeeks || meso.weeks, reached = Math.max(1, meso.week || 1);
    const end = meso.ended || null, to = end || now || Date.now();
    const doneWeeks = new Set(ss.map(s => s.week)).size;
    return { start: meso.start, end, first: ss.length ? ss[0].start : null, last: ss.length ? ss[ss.length - 1].start : null,
      planned, reached, deload: !!(meso.planDeload ?? meso.deload), early: !!end && (reached < meso.weeks || !!meso.early),
      earlyDeload: !!meso.early, calWeeks: Math.round((to - meso.start) / WEEK * 10) / 10, sessions: ss.length, trainedWeeks: doneWeeks };
  }

  // ---------- AI program import ----------
  /* The AI coach summary asks the AI to end with a ```opencoach JSON block. These read it back:
     extractProgramBlock finds and parses it (forgiving of curly quotes, trailing commas, stray text),
     matchExercise maps a free-text name onto the library, parseProgram validates and clamps the rest. */
  function extractProgramBlock(text) {
    const t = String(text || '').replace(/[“”„″]/g, '"').replace(/[‘’′]/g, "'").replace(/ /g, ' ');
    const cands = [];
    const fence = /```[ \t]*([\w-]*)[^\n]*\n([\s\S]*?)```/g; let mm;
    while ((mm = fence.exec(t))) cands.push({ tag: mm[1].toLowerCase(), body: mm[2] });
    cands.sort((a, b) => (b.tag === 'opencoach') - (a.tag === 'opencoach'));
    const i = t.indexOf('{'), j = t.lastIndexOf('}');
    if (i >= 0 && j > i) cands.push({ tag: '', body: t.slice(i, j + 1) });
    let lastErr = null;
    for (const c of cands) {
      if (!/"days"\s*:/.test(c.body)) continue;
      const b = c.body.slice(c.body.indexOf('{'), c.body.lastIndexOf('}') + 1).replace(/,(\s*[}\]])/g, '$1');
      try { const o = JSON.parse(b); if (o && Array.isArray(o.days)) return { obj: o }; lastErr = 'no "days" list'; }
      catch (e) { lastErr = e.message; }
    }
    return { error: lastErr ? 'The program block isn\'t valid JSON (' + lastErr + ').' : 'No program block found. Ask the AI to end its answer with the ```opencoach block.' };
  }
  const EQUIP = ['barbell', 'dumbbell', 'cable', 'machine', 'smith', 'ez', 'band', 'kettlebell', 'bodyweight'];
  const SYN = { db: 'dumbbell', dbs: 'dumbbell', dumbbells: 'dumbbell', bb: 'barbell', kb: 'kettlebell', ohp: 'overhead press', rdl: 'romanian deadlift', sldl: 'stiff leg deadlift',
    pulldowns: 'pulldown', 'pull-down': 'pulldown', 'pull-up': 'pull up', pullup: 'pull up', pullups: 'pull up', chinup: 'chin up', 'chin-up': 'chin up', curls: 'curl', raises: 'raise', rows: 'row',
    presses: 'press', flyes: 'fly', flys: 'fly', flies: 'fly', extensions: 'extension', 'tricep': 'triceps', bicep: 'bicep', biceps: 'bicep', lats: 'lat', pushdowns: 'pushdown', 'push-down': 'pushdown', squats: 'squat', lunges: 'lunge', machines: 'machine', cables: 'cable', 'e-z': 'ez', ups: 'up', pulls: 'pull', crushers: 'skullcrusher', crusher: 'skullcrusher', skull: '', skullcrushers: 'skullcrusher', weighted: '', flat: '', 't-bar': 't bar', tbar: 't bar', delt: '', delts: '', rear: 'reverse', chest_supported: '', grip: 'grip', ezbar: 'ez' };
  /* common gym names that share no words with the library entry */
  const ALIAS = { 'pec deck': 'Chest Fly (Machine)', 'pec fly': 'Chest Fly (Machine)', 'ez bar curl': 'Bicep Curl (Barbell)', 'ez curl': 'Bicep Curl (Barbell)', 'back squat': 'Squat (Barbell)',
    'flat bench': 'Bench Press (Barbell)', 'bench': 'Bench Press (Barbell)', 'rear delt fly': 'Reverse Fly (Dumbbell)', 'cable rear delt fly': 'Reverse Fly (Cable)', 'reverse pec deck': 'Reverse Fly (Machine)', 'rear delt machine': 'Reverse Fly (Machine)' };
  function nameTokens(s) {
    const w = String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[()\[\],./]/g, ' ').replace(/(\w)-(\w)/g, '$1 $2').split(/\s+/).filter(Boolean)
      .map(x => x in SYN ? SYN[x] : x).join(' ').split(/\s+/).filter(x => x && !['the', 'a', 'with', 'on', 'and', 'of'].includes(x));
    return w;
  }
  /** -> {ex, exact, score} | null. Exact name (case-insensitive) first; otherwise token overlap, with any
   * equipment named on both sides required to agree, and an optional muscle hint as a filter/tie-break. */
  function matchExercise(name, exercises, muscle) {
    const n = String(name || '').trim().toLowerCase(); if (!n) return null;
    const ex = exercises.find(e => e.name.toLowerCase() === n); if (ex) return { ex, exact: true, score: 1 };
    const key = nameTokens(name).join(' '), al = ALIAS[key] && exercises.find(e => e.name === ALIAS[key]);
    if (al) return { ex: al, exact: false, score: 0.9 };
    const tq = nameTokens(name), q = new Set(tq), eq = tq.filter(x => EQUIP.includes(x));
    let best = null;
    for (const e of exercises) {
      const te = nameTokens(e.name), es = new Set(te), ee = te.filter(x => EQUIP.includes(x));
      if (eq.length && ee.length && !eq.some(x => ee.includes(x))) continue;
      const core = [...q].filter(x => !EQUIP.includes(x)), ce = [...es].filter(x => !EQUIP.includes(x));
      const inter = core.filter(x => es.has(x)).length, uni = new Set([...core, ...ce]).size;
      if (!inter) continue;
      let sc = inter / uni + (eq.length && ee.length ? 0.15 : 0) - (eq.length && !ee.length ? 0.1 : 0);
      if (muscle && e.muscle.toLowerCase() === String(muscle).toLowerCase()) sc += 0.1; else if (muscle) sc -= 0.2;
      if (!best || sc > best.score) best = { ex: e, exact: false, score: Math.round(sc * 100) / 100 };
    }
    return best && best.score >= 0.55 ? best : null;
  }
  const DOWS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  /** obj (from extractProgramBlock) -> {plan: {name, weeks, deload, prio, days:[{name, dow, items:[{exId|null,
   * name, muscle, sets, min, max, fuzzy}]}]}, nutrition|null, warnings: []}. Unmatched items keep exId null. */
  function parseProgram(obj, exercises) {
    const warn = [], int = (v) => Math.round(+v);
    const plan = { name: String(obj.name || 'AI program').slice(0, 60), weeks: 5, deload: obj.deload !== false, prio: {}, days: [] };
    if (obj.weeks != null) { const w = int(obj.weeks); plan.weeks = clamp(w || 5, 3, 8); if (plan.weeks !== w) warn.push(`Weeks set to ${plan.weeks} (the app runs 3-8 week blocks).`); }
    for (const [k, v] of Object.entries(obj.prio || obj.priorities || {})) {
      const mu = DAY_ORDER.find(m => m.toLowerCase() === String(k).toLowerCase().replace(/s$/, '') || m.toLowerCase() === String(k).toLowerCase());
      const p = { p: 'P', priority: 'P', n: 'N', normal: 'N', m: 'M', maintain: 'M', maintenance: 'M' }[String(v).toLowerCase()];
      if (mu && p) { if (p !== 'N') plan.prio[mu] = p; } else warn.push(`Ignored priority "${k}: ${v}".`);
    }
    const days = (obj.days || []).slice(0, 7); if ((obj.days || []).length > 7) warn.push('Only the first 7 days were kept.');
    days.forEach((d, di) => {
      let dow = null;
      if (Number.isInteger(d.dow) && d.dow >= 0 && d.dow <= 6) dow = d.dow;
      else if (typeof d.dow === 'string' && DOWS.includes(d.dow.slice(0, 3).toLowerCase())) dow = DOWS.indexOf(d.dow.slice(0, 3).toLowerCase());
      const items = [];
      (d.items || d.exercises || []).slice(0, 15).forEach(it => {
        const nm = String(it.ex || it.exercise || it.name || '').trim(); if (!nm) return;
        let sets = int(it.sets); if (!(sets >= 1)) { sets = 3; warn.push(`${nm}: no set count, used 3.`); } else if (sets > 10) { warn.push(`${nm}: ${sets} sets capped at 10.`); sets = 10; }
        let min, max; const r = it.reps != null ? String(it.reps) : '';
        const rm = r.match(/(\d+)\s*(?:-|–|—|to)\s*(\d+)/);
        if (it.min != null && it.max != null) { min = int(it.min); max = int(it.max); }
        else if (rm) { min = +rm[1]; max = +rm[2]; }
        else if (/^\s*\d+\s*$/.test(r)) { const n = +r; min = Math.max(1, n - 2); max = n + 2; warn.push(`${nm}: single rep target ${n} turned into ${min}-${max} for double progression.`); }
        const m = matchExercise(nm, exercises, it.muscle);
        if (!(min >= 1 && max >= 1)) { min = m ? m.ex.min : 8; max = m ? m.ex.max : 12; }
        if (min > max) [min, max] = [max, min];
        min = clamp(min, 1, 50); max = clamp(max, min, 50);
        const mu = m ? m.ex.muscle : (DAY_ORDER.find(x => x.toLowerCase() === String(it.muscle || '').toLowerCase()) || null);
        items.push({ exId: m ? m.ex.id : null, name: nm, muscle: mu, sets, min, max, fuzzy: !!(m && !m.exact) });
      });
      if (items.length) plan.days.push({ name: String(d.name || 'Day ' + (di + 1)).slice(0, 40), dow, items });
      else warn.push(`Day "${d.name || di + 1}" had no exercises and was skipped.`);
    });
    let nutrition = null; const nu = obj.nutrition;
    if (nu && typeof nu === 'object') {
      const k = int(nu.kcal ?? nu.calories), p = int(nu.protein ?? nu.p), c = nu.carbs ?? nu.c, f = nu.fat ?? nu.f;
      if (k >= 1000 && k <= 6000 && p >= 40 && p <= 400) nutrition = { kcal: k, p, c: c != null ? int(c) : null, f: f != null ? int(f) : null, fiber: nu.fiber != null ? int(nu.fiber) : null };
      else warn.push('Ignored nutrition targets outside a sane range.');
    }
    return { plan, nutrition, warnings: warn };
  }

  // ---------- CSV ----------
  function csvCell(v) { v = String(v ?? ''); return /[",\n\r;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  const pad = (n) => String(n).padStart(2, '0');
  function fmtDate(t) { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  function fmtTime(t) { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
  function fmtDur(ms) { const m = Math.max(0, Math.round(ms / 60000)); const h = Math.floor(m / 60); return h ? `${h}h ${m % 60}m` : `${m}m`; }

  const CSV_COLS = ['Date', 'Time', 'Mesocycle', 'Week', 'Deload', 'Workout', 'Duration (min)', 'Exercise', 'Muscle',
    'Equipment', 'Rep Min', 'Rep Max', 'Set', 'Weight', 'Unit', 'Reps', 'RIR', 'Est 1RM', 'Volume', 'Exercise Note', 'Workout Note',
    'Set Type', 'Load Type', 'Bodyweight', 'Effective Load'];

  /** Every logged field, one row per completed set. */
  function toCSV(sessions, exById, mesoById, unit, bwAt) {
    const rows = [CSV_COLS.join(',')];
    for (const s of [...sessions].sort((a, b) => a.start - b.start)) {
      const meso = (mesoById && mesoById[s.mesoId]) || null;
      const dl = meso && s.week ? isDeload(meso, s.week) : false;
      const mins = Math.max(0, Math.round(((s.end || s.start) - s.start) / 60000));
      const bw = bwAt ? bwAt(s.start) : 0;
      for (const it of s.items) {
        const ex = exById[it.exId]; if (!ex) continue;
        const L = ex.load || 'ext';
        let k = 0;
        for (const st of it.sets) {
          if (!st.done) continue; k++;
          rows.push([fmtDate(s.start), fmtTime(s.start), meso ? meso.name : '', s.week || '', dl ? 'yes' : '',
            s.name, mins, ex.name, ex.muscle, ex.type || '', it.min || '', it.max || '', k,
            st.w || 0, unit || 'lb', st.r || 0, Number.isFinite(st.rir) ? st.rir : '',
            isWork(st) ? (Math.round(e1rm(effW(st.w, L, bw), st.r)) || '') : '', Math.round(effW(st.w, L, bw) * (st.r || 0)),
            k === 1 ? (it.note || '') : '', k === 1 && it === s.items[0] ? (s.note || '') : '',
            SET_TYPES[st.t || ''] || 'Working', LOADS[L] || '', L === 'ext' ? '' : (bw || ''), fix(effW(st.w, L, bw))].map(csvCell).join(','));
        }
      }
    }
    return rows.join('\n') + '\n';
  }

  const api = { blockSpan, trainingPace, trainingFrequency, sessionMins, MAX_PLAUSIBLE_MIN, STALL_MIN_DAYS, extractProgramBlock, matchExercise, parseProgram, mesoAdherence, deloadEarly, undoEarlyDeload, fbMoves, fbFlat, fbPrefs, FB_MV, FB_MU, moveRating, RATE_GOOD, RATE_POOR, patternOf, guessPattern, PATTERN_LABELS, ISO_PATTERNS, isIso, genCandidates, ANCHORS, LOADS, inferLoad, effW, fromEff, SET_TYPES, isWork, isHard, SEED_V, SEED_ADDED, WARMUP_SCHEMES, warmups, FB_Q, fbComplete, volumeDelta, distributeSets, weeklyCeiling, addRoom, sessionCap, SESSION_MAX, MAX_PRIO, OVERLAP, indirectSets, directTarget, directTargets, effectiveVolume, nextPrio, prioCount, clamp, TYPES, inferType, MUSCLES, VOL, UPPER, LOWER, DAY_ORDER, weeklyTarget, buildSplit, chunkSets, generatePlan, planVolume, missingMuscles, TEMPLATES, PROGRAMS, WORKOUTS, estMinutes, resolveItem, perfSummary, wowCompare, e1Trend, weightFor, repsFor, uid, seedExercises, e1rm, roundTo, bump, isDeload, rirFor, plannedSets, suggest, recommend, REC_WEIGHTS, bestE1, hardSetsByMuscle, exerciseSeries, muscleIndex, stalled, toCSV, CSV_COLS, fmtDate, fmtDur, WEEK };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
