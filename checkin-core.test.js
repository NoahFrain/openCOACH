// checkin-core.test.js — run with: node --test checkin-core.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('./checkin-core.js');

const day = (d) => Date.UTC(2026, 11, d, 15);

test('addCheckin: one per day, newest last, capped', () => {
  let l = K.addCheckin([], { sleep: 4 }, day(1));
  l = K.addCheckin(l, { sleep: 3 }, day(1) + 3600e3);
  assert.equal(l.length, 1); assert.equal(l[0].sleep, 3);
  for (let i = 2; i < 20; i++) l = K.addCheckin(l, { sleep: 2 }, day(i));
  assert.equal(l.length, K.MAX_KEEP); assert.equal(l[l.length - 1].t, day(19));
});

test('prefill copies answers, not comments or notes', () => {
  const f = K.prefill([{ t: 1, sleep: 4, pain: 'minor', painWhere: 'elbow', notes: 'travel', c: { sleep: 'baby' } }]);
  assert.deepEqual(f, { c: {}, sleep: 4, pain: 'minor', painWhere: 'elbow' });
  assert.deepEqual(K.prefill([]), { c: {} });
});

test('hasAnswers', () => {
  assert.equal(K.hasAnswers({ c: {} }), false);
  assert.equal(K.hasAnswers({ c: {}, notes: '  ' }), false);
  assert.equal(K.hasAnswers({ c: {}, notes: 'hi' }), true);
  assert.equal(K.hasAnswers({ c: {}, days: 4 }), true);
});

test('checkinText: standing notes, answers, trends, comments', () => {
  const hist = [{ t: day(1), sleep: 4 }, { t: day(8), sleep: 3 }, { t: day(15), sleep: 2, stress: 5, days: 4, mins: 60, pain: 'minor', painWhere: 'left elbow', goal: 'size', notes: 'Travel week 3', c: { sleep: 'new baby' } }];
  const t = K.checkinText(hist[2], hist, { injuries: 'left shoulder', equipment: '', avoid: 'no lunges' });
  assert.match(t, /## STANDING NOTES/);
  assert.match(t, /Injuries \/ things to work around: left shoulder/);
  assert.doesNotMatch(t, /Equipment/);
  assert.match(t, /## CHECK-IN \(2026-12-15\)/);
  assert.match(t, /Sleep: 2\/5; last check-ins 4→3→2 — "new baby"/);
  assert.match(t, /Life stress: 5\/5 \(5 = very stressed\)/);
  assert.match(t, /Days you can train next block: 4/);
  assert.match(t, /Minutes per session, realistically: 60/);
  assert.match(t, /Pain or injury: Minor \(left elbow\)/);
  assert.match(t, /Goal for the next block: More size/);
  assert.match(t, /Notes: Travel week 3/);
  assert.doesNotMatch(t, /Hunger/);
  assert.equal(K.checkinText(null, [], {}), '');
  assert.match(K.checkinText(null, [], { schedule: 'AM only' }), /Schedule limits: AM only/);
});

test('photos: flag counts as an answer, adds the review section', () => {
  assert.equal(K.hasAnswers({ c: {}, photos: true }), true);
  const t = K.checkinText({ t: day(9), photos: true, c: {} }, [], {});
  assert.match(t, /Progress photos: attached/);
  assert.match(t, /## CHECK-IN PHOTOS/);
  assert.match(t, /lighting and posing/);
  assert.equal(K.photoText({ sleep: 3 }), '');
  assert.doesNotMatch(K.checkinText({ t: day(9), sleep: 3, c: {} }, [], {}), /PHOTOS/);
});

test('extractNotesBlock: tagged block, curly quotes, trailing commas, no program confusion', () => {
  const reply = 'Here you go.\n```opencoach\n{"name":"X","days":[{"name":"A","items":[]}]}\n```\n```opencoach-notes\n{“notes”: [“Keep calories”, “Add a calf day”,],\n "photo": {"bf": "15-17%", "lagging": ["Calves"], "lighting": "face the window", "junk": 1}}\n```';
  const n = K.extractNotesBlock(reply);
  assert.deepEqual(n.notes, ['Keep calories', 'Add a calf day']);
  assert.equal(n.photo.bf, '15-17%'); assert.deepEqual(n.photo.lagging, ['Calves']); assert.equal(n.photo.lighting, 'face the window');
  assert.equal(n.photo.junk, undefined);
  assert.equal(K.extractNotesBlock('```opencoach\n{"name":"X","days":[]}\n```'), null);
  assert.equal(K.extractNotesBlock('no blocks'), null);
  // untagged fence with notes still reads; empty photo dropped
  const u = K.extractNotesBlock('```json\n{"notes": "one; two", "photo": {}}\n```');
  assert.deepEqual(u, { notes: ['one', 'two'], photo: null });
});

test('addNotes dedupes the same reply and caps; coachText oldest first with photo lines', () => {
  const e = { notes: ['a'], photo: { bf: '18%', bodyComp: '', definition: 'abs showing', improved: ['Chest'], lagging: [], lighting: 'too dark', posing: '' } };
  let l = K.addNotes([], e, day(1));
  l = K.addNotes(l, e, day(2));
  assert.equal(l.length, 1); assert.equal(l[0].t, day(2));
  l = K.addNotes(l, { notes: ['b'], photo: null }, day(3));
  for (let i = 0; i < 30; i++) l = K.addNotes(l, { notes: ['n' + i], photo: null }, day(4) + i);
  assert.equal(l.length, K.NOTES_KEEP);
  const t = K.coachText([{ t: day(2), ...e }, { t: day(3), notes: ['b'], photo: null }]);
  assert.match(t, /^## PREVIOUS COACH NOTES/);
  assert.ok(t.indexOf('2026-12-02') < t.indexOf('2026-12-03'));
  assert.match(t, /body fat estimate: 18%/); assert.match(t, /Photo setup to fix: lighting: too dark/);
  assert.equal(K.coachText([]), '');
  assert.equal(K.lastPhoto([{ t: 1, photo: { bf: 'x' } }, { t: 2, photo: null }]).t, 1);
});
