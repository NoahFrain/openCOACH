# openCOACH

Training, nutrition and bodyweight in one offline-first web app for iPhone and Android. Installs to the home screen, runs full-screen, works without a connection, and keeps all data on the device. No account, no server.

## Tabs

| Tab | What's there |
|---|---|
| **Today** | Next workout this week (or resume one in progress) with a *Quick workout* button, today's intake vs. targets, trend weight + weigh-in. Install tip, backup reminder and weekly check-in appear here |
| **Train** | Workout · Mesocycle · Progress. The sub-nav hides mid-workout and inside the mesocycle wizard |
| **Food** | Log · Planner · Plan & Coach |
| **Body** | Weigh-ins, trend weight, body composition, adaptive expenditure, intake history |
| **More** | Backup / restore, CSV exports, AI coach summary, appearance, units, Nutrition (sex, meals), training settings, Libraries (exercise library, food library, Templates and workout history, each on its own page), replay tutorial, erase all |

## Store apps (iOS / Android)

The same files ship as native apps through **Capacitor 8**. `npm run build` copies the web app into `www/`; `npx cap sync` puts it into `ios/` and `android/`. GitHub Actions builds both: no Mac needed. Full checklist, secrets and timeline: **[docs/LAUNCH.md](docs/LAUNCH.md)**.

```
npm ci            # once
npm test
npm run sync      # build www/ + copy into ios/ and android/
npm run assets    # regenerate icons/splash from assets/
npm run version:set -- 1.4.0
```

`native.js` is the only native-aware file. It does nothing on the web (`window.Native === null`); in the apps it adds a lock-screen rest-timer notification, haptics, keep-awake during workouts, share-sheet exports, system-bar styling, and mirrors every save to a JSON file in app storage (restored automatically if the WebView's storage is ever cleared). Callers guard with `if (window.Native)`.

## Files

```
index.html          page + all CSS
config.js           release settings: RevenueCat keys, entitlement, links
pro.js              subscriptions + paywall (window.Pro)
native.js           iOS/Android bridge (no-op on the web)
shell.js            storage, units, shared bodyweight (window.Shell). Loads before the modules
gains-core.js       training logic, pure (window.GCore / node module)
gains.js            training module: views + actions (window.GAINS, actions G.*)
macros-core.js      nutrition logic, pure (window.MCore / node module)
macros.js           nutrition + body module (window.MACROS, actions M.*)
food-search.js      on-device food search + catalog loaders, pure (window.FoodSearch / node module)
checkin-core.js     AI coach check-in questions, history and summary text, pure (window.CkCore / node module)
data/chains.js      curated chain-restaurant menus (window.CHAIN_MENUS), hand-copied from official pages
data/*.json         bundled catalog built by the "Food data" Action: opennutrition.json, usda.json
scripts/build-food-db.mjs / build-usda-db.mjs   build those two files
app.js              tab bar, Today, More, tutorial, backup/restore, boot
sw.js               offline cache (network-first, 2.5 s timeout)
vendor/             html5-qrcode (barcode fallback when BarcodeDetector is missing)
gains-core.test.js  node gains-core.test.js
macros-core.test.js node --test macros-core.test.js
food-search.test.js node --test food-search.test.js
checkin-core.test.js node --test checkin-core.test.js
```

Script order matters: `config → native → gains-core → macros-core → food-search → checkin-core → data/chains → shell → gains → macros → pro → app`.

## Architecture

- **Plain scripts, no framework, no build step.** Views are HTML strings; each render rebuilds the active tab and preserves scroll.
- **Two modules, one shell.**
  - Training actions live on `G.*`, nutrition and body actions on `M.*`.
  - Each module exposes a small interface (`view`, `modal`, `closeModal`, `busy`, `tab`, `state`, `replace`, `reset`, plus sections for Today and More). `app.js` composes the page from those.
  - A module's `render()` calls `Shell.render()`, which draws the active tab plus any open sheet.
  - A module moving itself to another of its views calls `Shell.focus()`. A tab tap calls `Shell.go()`, which closes open sheets and stops the camera.
- **Storage.** One `localStorage` key, `opencoach.v1`: `{ v, app, gains, macros, shell: { tutorialSeen, lastBackup, theme } }`. `Shell.save()` writes both modules.
- **Units.** Every weight is stored in **lb**. The unit setting (More → General, shared with tape measurements) changes display only. Training converts at the edges: `fw()` to display, `fromDisp()` when parsing input. Step sizes and the empty bar (45 lb) are lb-based, so kg users see converted steps (e.g. 2.3 kg).
- **One bodyweight.** The weigh-in log is the only bodyweight store. Training uses its smoothed trend (`Shell.bwAt(t)`: trend on or before that date, else the first day). That trend drives bodyweight and assisted lifts, 1RM, recommendations and the CSV. Logging bodyweight from a lift card writes today's weigh-in.

### Training state

```js
gains: {
  settings: { trigger, dropBelow, rest, warm },
  exercises: [ { id, name, muscle, type, load, min, max, inc, rest? } ],   // load: ext | bw | assist
  mesos: [ { id, name, start, weeks, deload, week, prio, sched?, days: [ { id, name, dow?, items: [ { pid, exId, sets, min, max } ] } ] } ],
  activeMesoId, active,                                                    // active = workout in progress
  sessions: [ { id, mesoId, week, dayId, name, start, end, note, bw, fb, quick?, tmpl?, items: [ { exId, pid, min, max, note, rest?, sets: [ { w, r, rir, done, t } ] } ] } ],
  programs:   [ { id, name, weeks, deload, prio, days: [ { name, items: [ { exId, sets, min, max } ] } ] } ],   // your mesocycle templates
  wtemplates: [ { id, name, rest?, items: [ { exId, sets, min, max, rest? } ] } ],                          // your single-workout templates
}
```

- **Quick workouts** have `mesoId: null`, `quick: true` and `dayId: 'q:<template id>'` (null for an empty workout), so progression keys to the last time you ran the same template.

- `mesos[].days[].items[]` is the **plan**; `sessions[].items[].sets[]` is the **log**.
- `prio` maps muscle → `'P'` priority, `'N'` normal, `'M'` maintain.
- Set type `t`: `''` working, `W` warm-up, `D` drop, `M` myo-reps, `F` failure.

### Nutrition state

```js
macros: {
  settings: { unit, waterUnit, showRemaining, waterGoalOz, cycle, cycleShift, meals: [names], split: { mode: 'even' | 'custom' | 'macro', pct: { meal: % }, mp: { meal: { p, c, f } } } },
  profile, goal, plan, lastCheckIn,                                         // goal.mode: lose | maintain | gain | manual
  planHist: [ { from: 'YYYY-MM-DD', plan, cycle: { on, shift } } ],        // every target change
  dayTgt:   { 'YYYY-MM-DD': { kcal, p, c, f, fiber, dayKind, dayShift } }, // targets frozen once a logged day ends
  mealPlan: { meal: [ { foodId, grams, lock } ] },                        // Planner template
  mealDone: { 'YYYY-MM-DD': { meal: true } },                             // Planner meals marked complete
  foods:   [ { id, name, cat, srvLabel, srvG, kcal, p, c, f, fiber, na, k, ca, fe, vitd, barcode?, source?, fav?, hidden? } ],  // per 100 g
  recipes: [ { id, name, servings, items: [ { foodId, grams } ] } ],
  dayType: { 'YYYY-MM-DD': 'T' | 'R' },                                   // manual training/rest marks
  logs:    { 'YYYY-MM-DD': [ { id, meal, foodId, grams, snap } | { id, meal, quick: true, name, kcal, p, c, f, fiber } ] },
  dayMeta: { 'YYYY-MM-DD': 'done' | 'skip' },
  water:   { 'YYYY-MM-DD': oz },
  weights: [ { id, date, weightLb, bf, waist, neck, chest, arms, hips, note } ],   // tape in inches
}
```

- `snap` is a frozen per-100 g copy of the food at log time, so editing or deleting a food never rewrites history.
- Deleting a food sets `hidden: true` so past entries and saved meals still resolve.
- Entries store the meal **name**. Renaming a meal (More → Nutrition → Meals) rewrites it across every day; removing one leaves past entries on their days, shown under the old name.
- **Locked targets.** `MACROS.dayPlan(dk)` (and `Shell.dayPlan`) returns today's plan for today and later. A past day uses its frozen `dayTgt` entry, or failing that the `planHist` entry in effect then (plan + training/rest split). Every target change (wizard, check-in, manual edit, split toggle) freezes all finished logged days first, as do boot, restore and midnight rollover. Re-marking a past day as training/rest re-freezes it with that day's own plan. The coaching day threshold and the Body 14-day chart use each day's own target.

## Training

### Mesocycle builder

- **Custom:** blank, or seeded from a template.
- **Guided:** four screens.
  1. **Days per week** (1–7).
  2. **Muscle priority:** Priority / Normal / Maintain per muscle, with weekly sets shown live.
  3. **Split type:** Full Body; Upper/Lower (an odd day goes to upper); or Freestyle (pick muscle groups per day, no limit per day: more than 5 shows a warning; anything left untrained triggers a prompt). In Freestyle a muscle trains on **every** day you pick it; if its weekly sets are fewer than those days, each day gets one set.
  4. **Exercises:** the generated plan, fully editable, with a weekly-sets panel flagging any muscle the layout caps. The panel shows **direct** sets vs. the direct target (the same numbers Progress counts); `+n` beside a muscle is its compound credit.

Within a day, priority muscles come first, and a muscle's exercises sit together.

**Exercise choice.** Every lift maps to a movement pattern (`patternOf`: vertical pull, row, flat press, incline press, fly, lateral raise, overhead press, squat, machine squat, lunge, hinge, leg curl, hip thrust, …; custom lifts are their own pattern).
- No two lifts of one pattern for the same muscle on the same day (no barbell squat + Smith squat, no two lateral raises). The check is per muscle, so a Nordic curl for hamstrings never blocks a biceps curl.
- Across the week a muscle rotates patterns before repeating one, so hamstrings get a hinge **and** a curl and back gets a vertical pull **and** a row.
- For chest, back, quads and glutes, an isolation lift never leads the muscle's day when a compound is available. Hamstrings can lead with a leg curl; arms, delts and calves lead with whatever fits.
- **Exercise editor → Pattern / Counts as.** Both default to *Auto* (guessed from the name: `guessPattern`, `ISO_PATTERNS`); set them for custom lifts the name doesn't explain. `ex.pat` and `ex.iso` override the guess everywhere: generator, credit, Progress. A name with no match is its own pattern and counts as compound.
- Anchors (chest, back, quads, hamstrings) go on every eligible day they can recover from, so no upper day is push-only or pull-only.
- Assisted variants are dropped when the bodyweight version is on offer, unless you used the assisted one last meso (then the bodyweight one is dropped). Conventional deadlifts aren't auto-programmed.

### Volume model

Targets are **effective weekly sets**: direct sets plus half of each set from a compound that also trains the muscle (fractional counting, as in Pelland/Remmert et al. 2025). The planner converts them to **direct** targets by subtracting that credit, so arms, rear delts, traps and glutes aren't double-dosed on top of presses, rows, squats and hinges.

| Receiver | Credit from |
|---|---|
| Triceps | Chest × 0.5 |
| Biceps, Rear Delts | Back × 0.5 |
| Traps | Back × 0.25 |
| Forearms | Back × 0.25, Biceps × 0.25 |
| Glutes | Quads × 0.5, Hamstrings × 0.5 |

**Only compound sets give credit.** A donor set counts toward another muscle only if the lift is compound (`isIso` false): presses credit triceps, rows and pulldowns credit biceps and rear delts, squats, lunges and hinges credit glutes. Flyes, pullovers, leg extensions and leg curls give none. The one exception is Forearms ← Biceps, where every curl counts. `indirectSets(muscle, direct, comp)` takes the compound-set map; without it every donor set counts (old behaviour).

Because credit depends on which lifts get picked, `generatePlan` runs twice: pass 1 assumes every donor set is compound, then pass 2 re-splits using the real compound share per donor, so a plan with flyes or leg curls gets a little more direct triceps or glute work. Wizard step 2 previews the generator itself, so its numbers match step 4 (to within the split's per-session caps).

| Priority | Effective weekly sets |
|---|---|
| Maintain | near the minimum effective floor |
| Normal | the productive middle (all-Normal ≈ 78 direct sets/week) |
| Priority | upper MAV; keeps at least 40% as direct work and +2 on the per-session cap |

- **3 Priority muscles recommended, no hard limit.** A fourth or more is allowed; step 2 and the builder show a warning (recovery gets shared, each grows less).
- A computed direct target of 1 becomes 2 (0 on Maintain); a lone weekly set isn't worth a slot.
- Each muscle has a per-session cap (5–7 direct sets; ~11 fractional sets/session is where extra sets stop showing a detectable benefit) and a weekly frequency cap.
- **Balancing:** weekly totals are set first (donors before receivers), then the biggest blocks are placed on the lightest eligible days, preferring the widest spacing. A 3-day all-Normal full body comes out 27 / 26 / 25 sets.
- The draft's weekly-sets panel shows effective sets vs. target and the sets per session, warning above 30.

Sets per muscle per day are split into movements:

| Sets that day | Movements |
|---|---|
| 1–4 | 1 |
| 5–8 | 2 |
| 9–13 | 3 |
| 14+ | 4 |

Set counts start flat and change only through feedback (below). The deload week halves them.

### Volume feedback (per workout)

- **Per movement**, in a pop-up the moment its last set is checked off: **Pump** (low / moderate / great) and **Joint pain** (none / some / a lot). The sheet closes itself once both are in; *Later* dismisses it and leaves a *Rate* button under the movement, and an answered movement shows one line (*Edit* reopens the sheet). Stored in `fb[muscle].mv[exId]`; they also feed that movement's personal rating.
- **Per muscle**, in the same pop-up as the muscle's last movement (whichever finishes the muscle's working sets): **Soreness since last time** (never sore / healed early / healed on time / still sore) and **Workload** (easy / good / pushed limits / too much), with any other movement still missing its pump / joint answers and the next-week set preview. *Done* closes it; the muscle's card then shows one line (*Edit* reopens).

For the set change, movement answers roll up (`fbFlat`): pump is the mean across movements, joint pain the worst. Cuts come off the movement that hurts first; adds go to the fewest-sets movement, ties to the better pump (`fbPrefs`). Older sessions with flat muscle-level answers read the same.

| Answers | Next week, this workout |
|---|---|
| Joint pain *a lot*, workload *too much*, or *still sore* | −1 set |
| Joint pain *some*, or *healed on time* | Hold |
| Great pump, or *pushed limits* | Hold |
| Low pump or *easy*, and never sore / healed early, no joint pain | +1 set |
| Otherwise (moderate pump, good workload) | Hold: it's working |

- Maintain-priority muscles never go up. Never more than +1.
- **At most one added set per muscle per week**, however many sessions train it.
- Adds go to that muscle's movement with the fewest sets and stop at the first of: the per-session cap, the weekly ceiling (Priority target; +4 for Priority muscles), or 30 working sets in that workout. Cuts come off the movement with the most sets, never below 1.
- The card previews the exact change ("Lat Pulldown 3 → 4"). It is applied when you tap **Finish workout**, so a discarded workout changes nothing.
- Hidden in deload weeks; can be skipped per muscle.
- `volumeDelta`, `addRoom` and `distributeSets` in `gains-core.js` hold the rules.

### Personal movement ratings

Every movement gets a rating from your own data (`moveRating` in `gains-core.js`): recency-weighted pump and joint-pain answers on it, plus its e1RM trend over the last 8 non-deload sessions. **Stalled** = 4+ sessions and the last 3 never beat the earlier best, or a flat/falling trend. Score ≥ 62 is *Works for you*, ≤ 38 *Poor fit*. Tags show in the exercise picker, the builder and the exercise sheet.

The guided builder uses them: well-rated lifts are picked first, poor or stalled ones only when nothing else fits that day, and a lift from last block that stalled is swapped for an alternate (same muscle and pattern first). The builder marks the swap with **Keep** to bring the original back.

### Early deload

Train → *Beat up? Deload early* (or the Mesocycle card): deload this week or next. The block is shortened so the deload is its last week (`deloadEarly`; the planned length stays in `planWeeks`), and *Back to the plan* undoes it.

### Progression: double progression

Keyed to the **movement in a specific workout**, week over week: the app improves on the last time that lift was done in the same workout slot (*last week*). Lat pulldowns at 6–10 in Workout 1 and at 12–15 in Workout 4 progress independently.

**No last week** (new block, first time in the slot, a swap, a quick workout): it improves on the **last session** of that movement anywhere instead. Inside this slot's range that's ordinary double progression (*Beat last session*); if the last session's reps fall outside this slot's range, the load is re-solved for the bottom of the range at 2 RIR from that set's e1RM, not capped at +10% (`suggest(..., { cross: true })`). The 2-RIR recommendation prefills only when the movement has no usable history at all.

| Last working set vs. range | Next week |
|---|---|
| Exceeds max | ↑ weight, reps reset to range minimum |
| Inside range | Hold weight, beat last week's reps |
| Below min | Hold, or ↓ one increment (optional setting) |
| Deload week | Hold weight, ~half the sets |

- **Which sets count:** only working and failure sets. Warm-ups, drop sets and myo-reps are ignored.
- **Size of the jump:** solved from estimated 1RM (Epley) for the weight at which the range minimum sits at the target RIR. It's clamped to at least one increment and at most one increment above +10%, then rounded to the exercise's step. Logged RIR on the triggering set feeds the estimate.
- **Worked example:** `185×8, 8, 11` on a 6–10 range → next week `200×6, 6, 6`. Log `200×8, 8, 9` → holds 200 and asks for `9, 9, 10`.

**Bodyweight and assisted lifts.** Each exercise has a load type:
- **External:** the number you log is the load.
- **Bodyweight + added:** pull-ups, dips. Log the added load (0 = bodyweight).
- **Assisted:** assisted pull-up and dip machines. Log the assistance.

Progression, recommendations and 1RM run on the load actually moved (using trend bodyweight on that date), then convert back to the number you log. On assisted lifts, "up" means less assistance. Without any weigh-ins, assisted lifts step assistance down one increment and get no recommendation.

### 2-RIR recommendation

Every movement with loaded history gets a recommended weight for the **middle of the target rep range at 2 RIR**:
1. Take the last 6 sessions the movement appeared in, in any workout or mesocycle (working and failure sets only).
2. For each, take the best set's estimated 1RM using reps + RIR. A set logged without RIR assumes 1; a failure set assumes 0.
3. Average them with recency weights `1.0, 0.9, 0.8, 0.7, 0.6, 0.5` (`REC_WEIGHTS` in `gains-core.js`).
4. Solve for the weight at mid-range reps + 2, rounded to the exercise's step.

If the workout slot has its own history, double progression prefills the weights and the recommendation shows as a reference line. Otherwise (first time in the slot, a new mesocycle, a swap) the recommendation prefills. The card's "Last" line shows this slot's previous sets, or the most recent sets anywhere with that workout's name in brackets.

### Logging a workout

- Set-by-set check-off with weight, reps and optional RIR.
- Rest timer, which chimes at zero while the app is open.
- Add/remove sets, notes per exercise and per workout, previous performance inline.
- The screen stays awake during a session.
- Consecutive movements for the same muscle share one card, labelled on its top border.
- Swapping an exercise mid-workout asks whether the swap is permanent or for this session only.
- **Progress → Sets this week:** direct sets logged vs. planned, plus `+n` compound credit logged that week. Muscles with no direct work (often Glutes, Forearms) get a *via compounds* row.
- **Workout summary** on Finish: duration, hard sets, volume (load moved × reps), and PR count (best estimated 1RM beating every earlier session of that lift; first sessions are baselines). Per muscle: sets, average e1RM change vs. last time, and the set change next week from feedback. Per lift: top set, e1RM, change vs. last time and next week's prescription. Finishing with unchecked sets asks in a sheet first.

**Set types.** Tap a set's number:

| Type | Volume | Progression / rec / 1RM | Rest after |
|---|---|---|---|
| Working (default) | ✓ | ✓ | exercise rest |
| Warm-up `W` | – | – | min(60 s, exercise rest) |
| Drop set `D` | ✓ | – | none |
| Myo-reps `M` | ✓ | – | 20 s |
| Failure `F` (RIR 0) | ✓ | ✓ | exercise rest |
| Different machine `X` | ✓ | – | exercise rest |

Types carry to the same position next week; drop and myo sets keep last week's numbers. The set counter excludes warm-ups.

**Different machine** (`X`, or ⋯ → *Different machine today*): for a leg extension or fly that isn't your usual one. Picking it on one set marks all of that movement's open working sets. Volume counts; progression, the recommendation, e1RM, PRs and week-over-week ignore it, and a performance with only `X` sets is skipped, so next session progresses from the history before it. `X` never carries forward.

**Reps follow the weight.** Changing an open working set's weight re-solves its reps at the same effort as the plan (`repsFor`: Epley at 2 RIR on load moved; 200 × 8 planned, type 210 → 6). Later sets that follow the weight change too. The anchor is taken before the first keystroke, so partial typing never compounds; typing reps yourself makes them the new anchor.

**⋯ menu** on each movement (add items to `ITEM_MENU` in `gains.js`):
- **Add warm-up sets:** ramp to the first working weight.
  - Presets in More → Training: Standard 50/70/85% (×8/4/2), Light 60/80%, Thorough 40/55/70/85%.
  - Rounded down to the exercise step, never below the empty bar on barbell lifts, duplicates dropped.
  - Re-running replaces unchecked warm-ups. Not offered on bodyweight or assisted lifts.
- **Rest timer:** per-exercise rest, also editable in the library. Blank means the default.
- **Skip / remove:** drop the movement from this workout only, or from the mesocycle plan (the weekly set loss is shown). Plan slots have a stable `pid`, so removals and permanent swaps hit the right slot.

### Week over week

Every movement on a workout card carries an arrow comparing it with the last time it was done in the same slot (or anywhere, if this slot is new):
- **Dashed** before any set is checked: the plan's move (`▲ +10 lb`, `▶ beat reps`, `▼ −5 lb`, `new`).
- **Solid** once a working set is checked: best e1RM so far vs. last time (`▲ +3.1%`, `▶ level`, `▼ 2.0%`). Bodyweight/assisted lifts without a weigh-in compare reps over the sets both share. Within ±0.5% is level. The first time a movement pulls ahead, a toast says so.

**⋯ → Week over week** (or tap the arrow) shows last time vs. today (best e1RM, top set, hard sets, total reps, volume; totals get a verdict only once today has as many sets), the next prescription if you finish like this (double progression on today's sets), and an e1RM trend: least squares over the last 8 sessions + today, clamped to ±5%/week, projected 4 weeks with the matching 2-RIR working weight. `perfSummary`, `wowCompare`, `e1Trend` in `gains-core.js`.

### Templates (More → Libraries → Templates)

- **Programs:** whole mesocycles. Built in: Upper/Lower 4-day, PPL 6-day, PPL 3-day, Full Body 3-day, Minimalist 2-day, Bro Split 5-day, Superhero 5-day (side delts/back/chest priority), and *For the girls*: Glute Builder 4-day, Hourglass 5-day, Full Body Sculpt 3-day. *Use this program* loads it (days, sets, rep ranges, priorities, weeks) into the builder to tweak and start. Make your own with *+ New program template* (the mesocycle builder in template mode: *Save template* instead of *Start*), edit it from its preview, or save one from Mesocycle or the builder (*Save as program template*). Also reachable from New mesocycle → *Start from a program*, and the custom builder's *Load template*.
- **Workouts:** single sessions outside the mesocycle. Built in: Upper, Lower, Push, Pull, Legs, Pool Party Pump (45 s rest, high reps), Full Body Express, Arm Farm, Glute Day, Hotel Gym. Make your own with *+ New template*, *Customize a copy*, *Save as template* during a quick workout, or *Save as workout* on a mesocycle day. A template's rest overrides each exercise's default for that session.
- Built-ins reference exercises by name (`PROGRAMS`, `WORKOUTS` in `gains-core.js`); a seed exercise you deleted is re-added when a template needs it.

### Quick workout

Today → training card → *Quick workout* opens the picker: an empty workout (build it as you go) or any workout template. Not tied to the mesocycle: no volume feedback, not counted in *Sets this week*, shown in history with a *Quick* chip. *+ Add exercise* works in every workout (this session only).

### Progress

- **Strength index by muscle:** estimated 1RM (load actually moved) indexed to the first session at 100.
- **Sets this week:** logged vs. target per muscle, scrubbable by week.
- **Muscle summary:** percentage change and stalled-lift flags.
- **Per exercise:** e1RM trend plus recent sessions.

Filterable by priority tier (Priority → Normal → Maintain → All; opens on the first tier with logged lifts) and by current mesocycle vs. all time.

## Nutrition and body

- **Goal and plan builder:** fat loss, maintenance or muscle gain.
  - Inputs: body stats with optional body fat %, target weight, weekly pace or target date, protein tier, carb/fat split.
  - Sex is asked once, on first setup; after that it's changed in More → Nutrition.
- **Manual targets:** enter calories, protein, carbs, fat and fiber yourself (wizard option, or *Enter targets manually* on Plan & Coach). Typing calories fills carbs; changing a macro updates calories. Check-ins are off in this mode; *Switch to a goal* turns coaching back on.
- **Planner** (Food → Planner): splits the day's targets (training/rest aware) across your meals with a split matrix (meals × kcal / protein / carbs / fat). *By calories*: one % per meal, macros follow. *By macro %*: protein, carbs and fat each get their own % per meal and the meal's calories follow (e.g. carbs around training). *By grams*: grams of protein, carbs and fat per meal (stored in `split.mg`), used as weights like the percentages, so each column is scaled to the day's target and training/rest days or a check-in keep your shape. Columns that don't add to 100% (or to the day's grams) are scaled; *Even* resets. `mealTargets(plan, meals, pct, { mode: 'macro', mp })` (grams pass `mg` as `mp`). *Fill* picks a protein, carb and fat source per meal (what you've logged in that meal most, then favorites, then sensible seeds; protein varies across meals) and `solveGrams` sizes them by non-negative least squares on kcal-weighted P/C/F error. Typing an amount locks it (*set*) and the rest re-solves around it; *Log to today* adds the meal to that day and marks it complete. **✓ Complete** sits on each meal on the Food log (tap again to reopen); it marks a meal done (logged or skipped). In the Planner it greys out showing what was actually logged vs. planned, its matrix row locks to what was eaten, and `openMealTargets` re-splits what's left of the day across the open meals in proportion to the shares you set (%, macro % or grams), per macro, floored at 0. The matrix stays collapsed to a one-line summary until you tap *Edit split* (*Done* or leaving the tab closes it), and hides entirely once every meal is complete. *Undo* reopens it. Stored per day in `mealDone`.
- **Adaptive expenditure and weekly check-in:** an EWMA weight trend (gaps linearly interpolated) plus rolling intake gives an adaptive TDEE. Every 7 days, review the proposed targets and **Apply** or **Keep current**.
- **Coaching days.** Only finished days feed the expenditure model.
  - A day counts when it's before today and either marked **complete** or logged at ≥ max(400 kcal, 50% of target).
  - **Exclude** removes a day regardless.
  - The status card at the bottom of each Log day shows and overrides this.
- **Logging:** + Add per meal.
  - **⋯ on each meal:** *Copy meal* / *Paste here* (an in-app clipboard: copy on one day, paste into any meal on any day), *Copy to another day…* (date + meal), *Copy from another day…* (into this meal), *Clear meal*.
  - **Pick several at once:** tap ＋ on any food to start a selection (rows then tick on tap); the sticky bar shows the running total; *Review* sets each amount (servings or grams) and the meal, then logs them all. Scanning while picking adds the scanned food to the selection.
  - Favorites, Recent and Frequent lists.
  - Quick Add, Saved Meals / recipes.
  - **Copy meals from another day:** pick any logged day (recent chips or a date), tick the meals to bring over, keep their meals or put everything into one. *Copy yesterday's meals* stays as a one-tap shortcut on an empty day.
  - Meals per day (1–8) and their names are set in More → Nutrition → Meals.
  - Water tracking; fiber, sodium, potassium, calcium, iron and vitamin D bars.
- **Food search (no key, works offline):** one search box over your library and a bundled catalog, ranked together.
  - **Chain menus** (`data/chains.js`): per-serving facts copied from each chain's nutrition page, with sizes (8 ct / 12 ct, small / large). Chick-fil-A and Chipotle so far (Chipotle per ingredient, plus typical bowls / burritos); add a chain by copying its block. Rows are listed most-ordered first, and that order ranks them.
  - **OpenNutrition** (`data/opennutrition.json`, ODbL): everyday, prepared and ~50 chains' restaurant foods. Credited in the search results and the More footer, as the license requires.
  - **USDA basics** (`data/usda.json`, public domain): Foundation Foods, SR Legacy and FNDDS survey foods. Ids match the old live USDA search, so earlier logs still line up.
  - Build both JSON files with Actions → **Food data** → Run workflow (it downloads the sources and commits the result). Without them, search still covers chain menus and your foods.
  - Search normalizes chain spellings (*chick fil a*, *Chick-fil-A®*, *CFA* → one word), stems plurals, matches prefixes and one- or two-letter typos, needs every word first and only then shows near misses. Favorites and frequent foods rank up.
  - **Open Food Facts** (no key) for packaged foods and UPC/EAN barcodes: press Search / Enter to add its results below the built-in ones.
  - Any food you log or scan is saved to your library for offline reuse.
- **Barcode and QR scanner:**
  - Uses the native `BarcodeDetector` where available, and lazy-loads the bundled `html5-qrcode` otherwise. Manual entry is also available.
  - Handles UPC/EAN codes, product URLs and JSON food QR codes. Barcode formats are normalized, so cached products match offline.
- **Body:**
  - Charts: scale vs. trend weight, adaptive expenditure, 14-day intake vs. target.
  - Measurements history, plus a US Navy body-fat estimator from tape measurements.

## AI coach summary (More)

A separate card on More. **Copy summary** puts one text block on the clipboard (Preview shows it, with Share): coaching instructions for the AI, then the training export (`GAINS.aiSummary`: current block as set up, weekly sets vs. target, planned vs. done per week and per training day with session length vs. planned, skipped movements, feedback counts per muscle, movement ratings, e1RM by lift, previous block's adherence while the current one is young) and the nutrition export (`MACROS.aiSummary`: goal and targets, meals, last 28 days of intake vs. target with hit rates and weekday/weekend split, weight trend vs. pace, adaptive expenditure). The instructions ask the AI to judge whether the setup itself is hurting adherence and to suggest coach-style training changes in a form you can type into the app. *How to use* walks through copy → paste → follow up → apply. Nothing is sent by the app. `mesoAdherence` (gains-core) and `intakeAdherence` (macros-core) are pure and tested.

### Check-in and standing notes

**Copy summary** first offers a ~30-second check-in (skippable; skipped automatically once you've checked in today): sleep, stress, energy, motivation, hunger (1-5), days and minutes you can train next block, pain (with where), goal for the next block, a comment on any question, and free notes. Answers prefill from last time. **Standing notes** (injuries, equipment, schedule, exercises you won't or love to do) are saved and sent with every export. Both go at the top of the summary as `## STANDING NOTES` / `## CHECK-IN`, with trends across check-ins (`sleep 4→3→2`), and the coaching instructions tell the AI never to program against standing notes and to fit the plan to the time you have. Stored in the backup under `shell.ai` (last 12 check-ins, one per day); logic in `checkin-core.js` (tested).

### Check-in photos and Notes from coach

The check-in starts with **Progress photos with this check-in?** *Yes* leads to a pose guide (front, side and back relaxed; optional front and back double biceps, each with a pictogram and cue) and setup tips (same spot, time and shorts; light from the front; camera at mid-torso; no pump), plus last time's lighting and posing feedback. The summary then gets a `## CHECK-IN PHOTOS` section asking the AI to review body composition (with a body-fat range), muscle definition against your priorities, and the lighting and posing. The user attaches the photos in the AI chat; the app never stores or uploads them.

Every summary asks the AI to finish with an ```` ```opencoach-notes ```` block: `notes` (3-6 takeaways) and, with photos, `photo` (`bf`, `bodyComp`, `definition`, `improved`, `lagging`, `lighting`, `posing`). **Import AI reply** saves it (the same reply twice is kept once; last 24 in `shell.ai.coach`) and still handles any program block; a reply with notes only shows what was saved. **Notes from coach** on the card shows a photo trend (body-fat estimates, muscles named improving / lagging over the last 4 reviews) and every entry, deletable. The 4 most recent go out with each summary as `## PREVIOUS COACH NOTES`, so the AI builds on them. Logic in `checkin-core.js` (`photoText`, `extractNotesBlock`, `addNotes`, `coachText`; tested).

### Import a program from the AI

The summary tells the AI to end any program it recommends with a ```` ```opencoach ```` JSON block (name, weeks, deload, prio, days with `ex` / `sets` / `reps` and optional `dow`, optional `nutrition`) and lists your exercise library so it uses exact names. **Import program from AI** on the card: paste the reply → `extractProgramBlock` finds and parses the block (forgiving of curly quotes, trailing commas, surrounding text) → `parseProgram` validates and clamps it (3-8 weeks, 1-10 sets, rep ranges; a single rep target becomes a ±2 range) and `matchExercise` maps names onto the library (exact, then common gym aliases, then token overlap with equipment required to agree). The review sheet lists exercises it couldn't match (Pick from the library or create one, or Drop), loose matches (Change) and warnings. It then opens in the normal builder, either as a **new mesocycle** or **applied to the current block** (days mapped by position, same exercise on the same day keeps its history). Nutrition targets, if included, open the manual-targets screen prefilled. Nothing is saved until you save in the builder or the targets screen.

## Backup and export

- **Backup JSON** (More): everything, in one file.
- **Restore** replaces everything with a backup's contents. It also accepts training-only and nutrition-only backup files:
  - Each replaces only its own half.
  - Weigh-ins on dates the file lacks are kept.
  - Bodyweight entries in a training file are merged into weigh-ins without overwriting a day that has one.
- **CSV exports:**
  - **Workouts:** one row per completed set: date, time, mesocycle, week, deload flag, workout, duration, exercise, muscle, equipment, rep range, set number, weight, unit, reps, RIR, est. 1RM, volume, notes, set type, load type, bodyweight, effective load.
  - **Food:** diary.
  - **Body:** weigh-ins and measurements.
- A reminder appears on Today after 14 days without a backup.

## Tutorial

8 steps (9 in iPhone Safari, which adds *Install it first*):
1. Welcome
2. Build a training block
3. Logging a workout
4. Weights and volume adjust
5. Logging food
6. Complete days drive coaching
7. Weigh in, then check in
8. Your data

Each step opens the tab it describes. The last button goes to goal setup if there's no nutrition goal, otherwise to building a first block.

Shown when `shell.tutorialSeen < TUTORIAL_V` (in `app.js`). Anyone arriving with existing data skips it. *Erase all data* shows it again; replay from More.

## Testing

```
node gains-core.test.js
node --test macros-core.test.js
```

## Deploying

Static files: upload the folder to any HTTPS host (e.g. GitHub Pages), open it in Safari or Chrome, and add it to the home screen. Bump `V` in `sw.js` and `BUILD` in `app.js` on each release.

## Changelog

### v1.20 — 2026-12-14
- **Feedback pop-up:** a movement's pump / joint pain now pops up as soon as its last set is checked. The muscle's last movement pops up with the muscle's soreness / workload in the same sheet.
- **New exercise from search:** whatever you typed in the exercise search pre-fills the new movement's name (and equipment); a "Create “…”" row appears when nothing matches.
- **Food search:** Chipotle menu added. Typing just a chain's name lists its menu first, entrées before sauces. Everyday staples (chicken breast, white rice, eggs…) outrank obscure matches on a generic word.

### v1.19 — 2026-12-09
- **Feedback per movement:** pump and joint pain pop up under each movement as soon as its last set is checked; soreness and workload stay on the muscle's last card.
- **Progression:** improves on last week in this workout; with no last week, on the last session of that movement anywhere (re-solved for this rep range when it differs) instead of the 2-RIR average.
- **Reps follow the weight:** change a set's weight and its rep target recalculates at the same effort.
- **Different machine set type (`X`):** counts as volume, skipped for progression, 1RM and PRs; next session progresses from your other history.
- **Check-in photos:** optional, with a pose guide and setup tips; the AI reviews body composition, definition, lighting and posing.
- **Notes from coach:** every AI reply ends with an `opencoach-notes` block; *Import AI reply* saves it, More shows the trend, and the latest notes ride along with each summary.

### v1.18 — 2026-12-07
- **AI summary dates:** every block now shows real start/end dates, planned vs. reached week and an **ENDED EARLY** flag (`blockSpan`); adherence weeks carry their dates; new *Past mesocycles* list and a dated *Recent workouts* log (last 20). The prompt tells the AI to judge an early-ended block only on the weeks it ran.
- **No block running:** the summary describes the most recently archived block (plan, adherence, feedback) and says plainly that nothing is running, instead of leaving the plan out.
- **Food logs:** partial days (same rule as the expenditure model: under max(400, 50% of target), or excluded by you) are left out of averages and hit rates and flagged `PARTIAL LOG`; the 28-day window starts at your first food log so earlier days aren't read as missed.

### v1.17 — 2026-12-07
- **AI coach check-in:** optional 30-second coach-style check-in when copying the summary (sleep, stress, energy, motivation, hunger, days/minutes available, pain, goal, comments, notes) with trends across check-ins.
- **Standing notes** (injuries, equipment, schedule, exercise likes/dislikes) sent with every export; the AI is told never to program against them.

### v1.16 — 2026-12-07
- **Import program from AI:** the AI coach summary now asks for an `opencoach` program block and lists your library; paste the reply back to review it, fix unmatched exercises, and open it in the builder as a new block or onto the current one. Suggested nutrition targets prefill the manual targets screen.

### v1.15 — 2026-12-07
- **Early deload:** pull the deload into this week or next; undo any time before the block ends.
- **No hard caps in setup:** more than 3 Priority muscles and more than 5 groups per Freestyle day are allowed, with warnings.
- **Freestyle honours every pick:** a muscle trains on every day you chose; fewer sets than days = one set each day.
- **Split feedback:** pump and joint pain per movement, soreness and workload per muscle.
- **AI coach summary** on More: copy your program, diet setup and adherence with coaching instructions for ChatGPT, Claude or Gemini; built-in how-to.
- **Personal movement ratings** from pump, joint pain and progression; the builder prefers lifts that work for you and swaps stalled ones for an alternate.

### v1.14 — 2026-12-04
- **Exercise library: 144 movements** (was 69). New chest, back, delt, arm, leg, glute, calf and ab variations; existing libraries get them merged once (seed v3), skipping any name or id already there. Pendulum and belt squats count as machine squats.
- **Food databases card removed** from More; data credits moved to the More footer.
- **USDA API key removed.** Basic USDA foods are bundled and Open Food Facts covers branded items and barcodes keylessly, so the optional key field, its live search and its barcode fallback are gone. Any saved key is dropped on load.
- **Progress:** tier filter reads Priority, Normal, Maintain, All and opens on Priority (first tier with logged lifts). Chart edge dates no longer clip on the right.
- **More → Libraries → Workout history** is its own page instead of a long list at the bottom of More.
- **Fix:** the tab bar could stay hidden after a dropdown or field was re-rendered while focused (iOS never fires focusout for removed elements). It now re-checks after every render, tap and keyboard resize.

### v1.12 — 2026-12-03
- **Food search rebuilt, no key needed:** one search box over your foods, curated chain menus, a bundled OpenNutrition catalog and USDA's basic foods, all on the device. "chick fil a grilled" now finds Grilled Nuggets (8 / 12 / 30 ct). Open Food Facts results join on Enter.
- Typo-, plural- and spelling-tolerant ranking (`food-search.js`), with tests.
- "Food data" GitHub Action builds `data/opennutrition.json` and `data/usda.json`.

### v1.10 — 2026-12-03
- **Planner split matrix:** spread the day by calories, macro % or grams, per meal.
- **Meal ⋯ menu** on the Log: copy / paste meals across meals and days, copy to or from another day, clear.
- **Multi-select:** the selection bar and the *Add N foods* button float as pills.
- **Tab bar on Today** sits at the same height as the other tabs (short pages now scroll by a hair so iOS anchors the bar the same way).

### v1.9 — 2026-12-03
- **Multi-select food logging:** tap ＋ on foods (local, online or scanned) to pick several, set each amount on one review screen, log them together.
- **Week-over-week arrows** on every exercise card, with a detail + projection sheet in the ⋯ menu.
- **Program templates:** 10 built-in mesocycles (classics, bro split, superhero, *For the girls*) plus your own, built from scratch or saved from a block. Under More → Libraries → Templates.
- **Quick workouts** from the Today card: built-in or saved workout templates, or from scratch; *+ Add exercise* mid-workout.
- **Floating tab bar**; long exercise names end in … before the swap button.

### v1.8 — 2026-11-29
- **Meal planner** (Food → Planner): per-meal targets (even or custom %), auto-filled food options with solved portions, lockable amounts, log a planned meal in one tap.
- **Manual nutrition targets** alongside the coached goals.
- **Locked historical targets:** changing your plan, check-in or training/rest split no longer rewrites past days.
- **Meals are configurable:** names and count (More → Nutrition → Meals).
- **Copy meals from any previous day**, per meal, into the same or another meal.
- **Sex asked once at setup**, then edited in More → Nutrition; the goal editor no longer asks.
- **More tidied:** exercise and food libraries moved to their own pages under Libraries.

### v1.4 — 2026-11-23
- **openCOACH Pro subscriptions:** hard paywall after the intro tour with a 7-day trial (annual / 6-month / monthly) via RevenueCat → StoreKit / Play Billing. Off on the web and in builds without keys (`config.js`). Offline grace, Restore, Manage, Export my data from the paywall. See `docs/SUBSCRIPTIONS.md`.

### v1.3 — 2026-11-23
- **Native apps:** Capacitor 8 iOS + Android projects, CI that builds both on every PR, TestFlight and Play release workflows, privacy and support pages, launch checklist (`docs/LAUNCH.md`).
- **Updates actually arrive:** the service worker skips GitHub Pages' 10-minute HTTP cache when filling and refreshing its cache, the app checks for a new version on every resume and every 30 min, and a new version reloads when the app is backgrounded or from a *Reload* banner. More shows the build and a *Check for update* link.

### v1.2 — 2026-11-23
- **Light / dark / match-phone theme** (More → General). Light is a soft off-white, not pure white. Set before first paint, so no flash.
- **Weekly schedule** (Train → Mesocycle → Schedule): *Fixed weekdays* pins each training day to a weekday; *Asynchronous* runs days in order whenever you train. In fixed mode Today shows today's workout or a rest day with what's next, and session cards show their weekday.
- **Training / rest-day nutrition** (Food → Plan & Coach): training days get +N kcal from carbs, rest days give it back so the weekly average equals the plan. Day type: manual mark → a workout logged/started that day → the fixed schedule → rest. Toggle on Today and on each Log day. `dayTargets` in `macros-core.js`; coaching math still uses the base plan.
- **Volume feedback collapses:** a **Done** button appears once all four questions are answered; the card folds to a one-line summary with **Edit**.
- **Set inputs clear on focus:** the prefilled number shows as a hint; leaving the box empty puts it back (`Shell.fzIn/fzOut`).
- **Tab bar no longer strands mid-screen on iOS:** tab bar and rest timer hide while the keyboard is up; renders hold page height so the scroll can't jump.
- **Scanner:** the live camera survives re-renders; clear messages for blocked permission / busy / missing camera; falls back to a back-camera id when `facingMode` is refused; new **Photo of barcode** option decodes a still image (works even when the live camera can't start).
- **Food search:** timeouts, one retry, readable errors (rate limit, overload, blocker/offline) instead of Safari's raw parse errors; Open Food Facts failures fall back to USDA when a key is saved. Barcode lookups distinguish "not found" from "couldn't reach".

### v1.0 — 2026-11-22
- Initial release: training and nutrition in one app with five tabs (Today, Train, Food, Body, More), one store, one backup and one tutorial
- Today tab: next workout / resume, intake vs. targets, trend weight + weigh-in, check-in and backup prompts
- Single bodyweight source (weigh-in trend) shared by nutrition coaching and bodyweight/assisted lifts
- All weights stored in lb; kg is display-only

## Notes and limits

- Data lives in `localStorage` on one device (~5 MB). Moving to IndexedDB is the next step before sync.
- No accounts or sync yet.
- Step sizes are lb-based, so kg users see converted steps.
- Estimated 1RM uses Epley and gets unreliable above ~15 reps.
- The rest timer can't alert when the phone is locked; iOS web apps can't vibrate.
- Volume landmarks and expenditure estimates are population models, not prescriptions.
