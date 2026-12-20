'use strict';

const assert = require('assert');
const U = require('../js/utils.js');

let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log('ok - ' + name);
  } catch (err) {
    failed += 1;
    console.error('FAIL - ' + name + ': ' + err.message);
  }
}

test('sumMeals somma vuota da zero', function () {
  assert.deepStrictEqual(U.sumMeals([]), { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
});

test('sumMeals somma e arrotonda le calorie', function () {
  const t = U.sumMeals([
    { calories: 500.4, protein: 30, carbs: 40.5, fat: 10, fiber: 5 },
    { calories: 300.4, protein: 20, carbs: 25.5, fat: 8, fiber: 3 },
  ]);
  assert.strictEqual(t.calories, 801);
  assert.strictEqual(t.protein, 50);
  assert.strictEqual(t.carbs, 66);
  assert.strictEqual(t.fat, 18);
  assert.strictEqual(t.fiber, 8);
});

test('sumMeals tollera valori mancanti o non numerici', function () {
  const t = U.sumMeals([{ calories: 'abc', protein: 10 }]);
  assert.strictEqual(t.calories, 0);
  assert.strictEqual(t.protein, 10);
});

test('workoutVolume calcola rep × peso', function () {
  assert.strictEqual(U.workoutVolume({ sets: [{ reps: 10, weight: 60 }, { reps: 8, weight: 80 }] }), 1240);
});

test('workoutVolume con serie vuote da zero', function () {
  assert.strictEqual(U.workoutVolume({ sets: [] }), 0);
  assert.strictEqual(U.workoutVolume({}), 0);
});

test('workoutTotalReps somma le ripetizioni', function () {
  assert.strictEqual(U.workoutTotalReps({ sets: [{ reps: 10 }, { reps: 8 }] }), 18);
});

test('maxWeight restituisce il peso massimo', function () {
  assert.strictEqual(U.maxWeight({ sets: [{ reps: 10, weight: 60 }, { reps: 8, weight: 82.5 }] }), 82.5);
});

test('shiftDate gestisce il cambio mese e anno', function () {
  assert.strictEqual(U.shiftDate('2026-12-20', -1), '2026-12-19');
  assert.strictEqual(U.shiftDate('2026-01-01', -1), '2025-12-31');
  assert.strictEqual(U.shiftDate('2026-12-31', 1), '2027-01-01');
});

test('todayStr ha formato YYYY-MM-DD', function () {
  assert.match(U.todayStr(), /^\d{4}-\d{2}-\d{2}$/);
});

test('lastNDates restituisce n date che terminano oggi', function () {
  const days = U.lastNDates(7);
  assert.strictEqual(days.length, 7);
  assert.strictEqual(days[6], U.todayStr());
});

test('defaultTargets contiene i target del piano Allenamento e Riposo', function () {
  const d = U.defaultTargets();
  assert.deepStrictEqual(d.allenamento, { calories: 2850, protein: 197, carbs: 302, fat: 92, fiber: 30 });
  assert.deepStrictEqual(d.riposo, { calories: 2435, protein: 188, carbs: 209, fat: 93, fiber: 30 });
});

test('normalizeTargets usa i default per valori mancanti', function () {
  const d = U.defaultTargets();
  assert.deepStrictEqual(U.normalizeTargets(null), d);
  const partial = U.normalizeTargets({ allenamento: { calories: 3000 } });
  assert.strictEqual(partial.allenamento.calories, 3000);
  assert.strictEqual(partial.allenamento.protein, d.allenamento.protein);
  assert.deepStrictEqual(partial.riposo, d.riposo);
});

test('resolveDayType: auto dipende dagli allenamenti del giorno', function () {
  assert.strictEqual(U.resolveDayType('auto', true), 'allenamento');
  assert.strictEqual(U.resolveDayType('auto', false), 'riposo');
  assert.strictEqual(U.resolveDayType('riposo', true), 'riposo');
  assert.strictEqual(U.resolveDayType('allenamento', false), 'allenamento');
});

test('scalePer100 scala i macro in base ai grammi', function () {
  const scaled = U.scalePer100({ calories: 200, protein: 20, carbs: 30, fat: 5, fiber: 3 }, 150);
  assert.deepStrictEqual(scaled, { calories: 300, protein: 30, carbs: 45, fat: 7.5, fiber: 4.5 });
});

test('scalePer100 con 0 grammi da zero', function () {
  const scaled = U.scalePer100({ calories: 200, protein: 20, carbs: 30, fat: 5, fiber: 3 }, 0);
  assert.deepStrictEqual(scaled, { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
});

test('scalePer100 arrotonda le calorie', function () {
  const scaled = U.scalePer100({ calories: 133, protein: 0, carbs: 0, fat: 0, fiber: 0 }, 33);
  assert.strictEqual(scaled.calories, 44);
});

test('normalizeWorkout migra i workouts legacy Forza', function () {
  const w = U.normalizeWorkout({ type: 'Forza', exercise: 'Panca', sets: [{ reps: 10, weight: 60 }] });
  assert.strictEqual(w.category, 'sala_pesi');
  assert.strictEqual(w.sets.length, 1);
});

test('normalizeWorkout migra i workouts legacy Cardio', function () {
  const w = U.normalizeWorkout({ type: 'Cardio', exercise: 'Run' });
  assert.strictEqual(w.category, 'corsa');
});

test('normalizeWorkout lascia invariato un workout moderno', function () {
  const w = { category: 'corsa', distanceKm: 5, durationMin: 25 };
  assert.strictEqual(U.normalizeWorkout(w), w);
});

test('calcPace calcola il ritmo min/km', function () {
  assert.strictEqual(U.calcPace(10, 50), 5);
  assert.strictEqual(U.calcPace(0, 50), null);
  assert.strictEqual(U.calcPace(10, 0), null);
});

test('formatPace formatta min:sec', function () {
  assert.strictEqual(U.formatPace(5.5333), '5:32');
  assert.strictEqual(U.formatPace(null), '-');
});

test('formatDuration formatta minuti e ore', function () {
  assert.strictEqual(U.formatDuration(45), '45 min');
  assert.strictEqual(U.formatDuration(75), '1h 15');
});

test('macroKcal converte i grammi in calorie stimate', function () {
  assert.deepStrictEqual(U.macroKcal({ protein: 100, carbs: 200, fat: 50 }), { protein: 400, carbs: 800, fat: 450 });
});

test('weeklyBuckets aggrega i workouts nella settimana corretta', function () {
  const buckets = U.weeklyBuckets([{ date: U.todayStr() }], 3, function () { return 1; });
  assert.strictEqual(buckets.length, 3);
  assert.strictEqual(buckets[2].value, 1);
  assert.strictEqual(buckets[0].value + buckets[1].value, 0);
});

test('movingAverage calcola la media mobile ordinata per data', function () {
  const entries = [
    { date: '2026-12-18', value: 96 },
    { date: '2026-12-20', value: 94 },
    { date: '2026-12-19', value: 95 },
  ];
  const avg = U.movingAverage(entries, 2);
  assert.deepStrictEqual(avg.map(function (e) { return e.date; }), ['2026-12-18', '2026-12-19', '2026-12-20']);
  assert.strictEqual(avg[0].value, 96);
  assert.strictEqual(avg[1].value, 95.5);
  assert.strictEqual(avg[2].value, 94.5);
});

test('movingAverage con finestra 1 restituisce i valori originali', function () {
  const entries = [{ date: '2026-12-20', value: 94.26 }];
  assert.strictEqual(U.movingAverage(entries, 1)[0].value, 94.3);
});

test('needsBackupReminder: senza backup il promemoria è sempre attivo', function () {
  assert.strictEqual(U.needsBackupReminder(null, '2026-12-20', 7), true);
});

test('needsBackupReminder: backup recente non richiede promemoria', function () {
  assert.strictEqual(U.needsBackupReminder('2026-12-19', '2026-12-20', 7), false);
});

test('needsBackupReminder: backup oltre la soglia richiede promemoria', function () {
  assert.strictEqual(U.needsBackupReminder('2026-12-12', '2026-12-20', 7), true);
  assert.strictEqual(U.needsBackupReminder('2026-12-13', '2026-12-20', 7), true);
  assert.strictEqual(U.needsBackupReminder('2026-12-14', '2026-12-20', 7), false);
});

test('workoutItems migra il formato legacy exercise+sets', function () {
  const items = U.workoutItems({ exercise: 'Panca', sets: [{ reps: 10, weight: 60 }] });
  assert.strictEqual(items.length, 1);
  assert.strictEqual(items[0].name, 'Panca');
  assert.strictEqual(items[0].sets.length, 1);
});

test('workoutVolume somma piu esercizi in un unico allenamento', function () {
  const w = {
    exercises: [
      { name: 'Panca inclinata', sets: [{ reps: 10, weight: 60 }] },
      { name: 'Sviluppatore', sets: [{ reps: 12, weight: 20 }, { reps: 10, weight: 20 }] },
    ],
  };
  assert.strictEqual(U.workoutVolume(w), 1040);
  assert.strictEqual(U.workoutTotalReps(w), 32);
  assert.strictEqual(U.maxWeight(w), 60);
});

test('setsVolume e setsMaxWeight funzionano su serie singole', function () {
  const sets = [{ reps: 8, weight: 80 }, { reps: 8, weight: 85 }];
  assert.strictEqual(U.setsVolume(sets), 1320);
  assert.strictEqual(U.setsMaxWeight(sets), 85);
});

test('currentWeekDates restituisce lun-dom della settimana corrente', function () {
  const days = U.currentWeekDates();
  assert.strictEqual(days.length, 7);
  assert.strictEqual(new Date(days[0] + 'T12:00:00').getDay(), 1);
  assert.strictEqual(new Date(days[6] + 'T12:00:00').getDay(), 0);
  assert.ok(days.indexOf(U.todayStr()) !== -1);
});

test('summarizeDay segnala allenamento e target proteine centrato', function () {
  const s = U.summarizeDay([{ calories: 2900, protein: 200 }], [{}], { calories: 2850, protein: 197 });
  assert.strictEqual(s.trained, true);
  assert.strictEqual(s.macroHit, true);
  assert.strictEqual(s.calories, 2900);
  assert.strictEqual(s.protein, 200);
});

test('summarizeDay: proteine al target esatto contano come centrato', function () {
  const s = U.summarizeDay([{ protein: 197 }], [], { calories: 2850, protein: 197 });
  assert.strictEqual(s.macroHit, true);
});

test('summarizeDay: proteine sotto target o target zero', function () {
  assert.strictEqual(U.summarizeDay([{ calories: 2000, protein: 150 }], [], { calories: 2850, protein: 197 }).macroHit, false);
  assert.strictEqual(U.summarizeDay([{ calories: 2000, protein: 150 }], [], { calories: 2850, protein: 0 }).macroHit, false);
  assert.strictEqual(U.summarizeDay([], [], { calories: 2850, protein: 197 }).trained, false);
});

test('personalBest restituisce la sessione con il peso massimo', function () {
  const best = U.personalBest([
    { date: '2026-12-01', maxWeight: 80 },
    { date: '2026-12-08', maxWeight: 100 },
    { date: '2026-12-15', maxWeight: 90 },
  ]);
  assert.strictEqual(best.maxWeight, 100);
  assert.strictEqual(best.date, '2026-12-08');
  assert.strictEqual(U.personalBest([]), null);
});

test('workoutStreak conta i giorni consecutivi allenati', function () {
  const today = U.todayStr();
  const yesterday = U.shiftDate(today, -1);
  const twoDays = U.shiftDate(today, -2);
  assert.strictEqual(U.workoutStreak(new Set([today, yesterday, twoDays]), today), 3);
  assert.strictEqual(U.workoutStreak(new Set([yesterday, twoDays]), today), 2);
  assert.strictEqual(U.workoutStreak(new Set([today]), today), 1);
  assert.strictEqual(U.workoutStreak(new Set(), today), 0);
  const gap = U.shiftDate(today, -3);
  assert.strictEqual(U.workoutStreak(new Set([today, gap]), today), 1);
});

test('toCsv escaped virgole e virgolette', function () {
  const csv = U.toCsv(['a', 'b'], [['1', 'x,y'], ['2', 'he said "hi"']]);
  assert.strictEqual(csv, '"a","b"\r\n"1","x,y"\r\n"2","he said ""hi"""');
});

test('summarizeDay include i carboidrati', function () {
  const s = U.summarizeDay([{ carbs: 300, protein: 200 }], [], { protein: 197 });
  assert.strictEqual(s.carbs, 300);
});

test('dailyLoad somma volume sala pesi e durata cardio', function () {
  assert.strictEqual(U.dailyLoad({ category: 'sala_pesi', exercises: [{ name: 'A', sets: [{ reps: 10, weight: 100 }] }] }), 1000);
  assert.strictEqual(U.dailyLoad({ category: 'bjj', durationMin: 90 }), 90);
  assert.strictEqual(U.dailyLoad({ category: 'corsa', durationMin: 40 }), 40);
});

test('acwr calcola il rapporto acuto/cronico', function () {
  const loads = {};
  for (let i = 0; i < 28; i++) loads[U.shiftDate('2026-12-20', -i)] = 100;
  assert.strictEqual(U.acwr(loads, '2026-12-20'), 1);
  const onlyAcute = {};
  for (let i = 0; i < 7; i++) onlyAcute[U.shiftDate('2026-12-20', -i)] = 700;
  assert.strictEqual(U.acwr(onlyAcute, '2026-12-20'), 4);
  assert.strictEqual(U.acwr({}, '2026-12-20'), null);
});

test('acwrStatus classifica i valori', function () {
  assert.strictEqual(U.acwrStatus(null), 'insufficient');
  assert.strictEqual(U.acwrStatus(0.5), 'low');
  assert.strictEqual(U.acwrStatus(1.0), 'optimal');
  assert.strictEqual(U.acwrStatus(1.4), 'high');
  assert.strictEqual(U.acwrStatus(1.8), 'veryhigh');
});

test('formatDateIT produce una stringa', function () {
  assert.ok(U.formatDateIT('2026-12-20').length > 0);
});

if (failed) {
  console.error(failed + ' test falliti');
  process.exit(1);
}
console.log('Tutti i test passerati.');
