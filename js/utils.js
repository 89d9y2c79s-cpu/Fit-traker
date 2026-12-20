(function (root, factory) {
  const utils = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = utils;
  } else {
    root.FitUtils = utils;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function toDateStr(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function todayStr() {
    return toDateStr(new Date());
  }

  function shiftDate(dateStr, days) {
    const d = new Date(dateStr + 'T12:00:00');
    d.setDate(d.getDate() + days);
    return toDateStr(d);
  }

  function formatDateIT(dateStr) {
    const d = new Date(dateStr + 'T12:00:00');
    return d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  function num(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }

  function round1(v) {
    return Math.round(v * 10) / 10;
  }

  function sumMeals(meals) {
    const totals = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    for (const m of meals) {
      totals.calories += num(m.calories);
      totals.protein += num(m.protein);
      totals.carbs += num(m.carbs);
      totals.fat += num(m.fat);
      totals.fiber += num(m.fiber);
    }
    totals.calories = Math.round(totals.calories);
    totals.protein = round1(totals.protein);
    totals.carbs = round1(totals.carbs);
    totals.fat = round1(totals.fat);
    totals.fiber = round1(totals.fiber);
    return totals;
  }

  function workoutItems(w) {
    if (w && Array.isArray(w.exercises) && w.exercises.length) return w.exercises;
    if (w && (w.exercise || (w.sets && w.sets.length))) {
      return [{ name: w.exercise || '', sets: w.sets || [] }];
    }
    return [];
  }

  function setsVolume(sets) {
    let v = 0;
    for (const s of sets || []) v += num(s.reps) * num(s.weight);
    return Math.round(v);
  }

  function setsMaxWeight(sets) {
    let m = 0;
    for (const s of sets || []) m = Math.max(m, num(s.weight));
    return m;
  }

  function workoutVolume(w) {
    let v = 0;
    for (const it of workoutItems(w)) v += setsVolume(it.sets);
    return v;
  }

  function workoutTotalReps(w) {
    let r = 0;
    for (const it of workoutItems(w)) {
      for (const s of it.sets || []) r += num(s.reps);
    }
    return r;
  }

  function maxWeight(w) {
    let m = 0;
    for (const it of workoutItems(w)) m = Math.max(m, setsMaxWeight(it.sets));
    return m;
  }

  function scalePer100(values, grams) {
    const factor = num(grams) / 100;
    return {
      calories: Math.round(num(values.calories) * factor),
      protein: round1(num(values.protein) * factor),
      carbs: round1(num(values.carbs) * factor),
      fat: round1(num(values.fat) * factor),
      fiber: round1(num(values.fiber) * factor),
    };
  }

  function defaultTargets() {
    return {
      allenamento: { calories: 2850, protein: 197, carbs: 302, fat: 92, fiber: 30 },
      riposo: { calories: 2435, protein: 188, carbs: 209, fat: 93, fiber: 30 },
    };
  }

  function normalizeTarget(t, base) {
    if (!t || typeof t !== 'object') return Object.assign({}, base);
    return {
      calories: num(t.calories) || base.calories,
      protein: num(t.protein) || base.protein,
      carbs: num(t.carbs) || base.carbs,
      fat: num(t.fat) || base.fat,
      fiber: num(t.fiber) || base.fiber,
    };
  }

  function normalizeTargets(t) {
    const d = defaultTargets();
    const src = t && typeof t === 'object' ? t : {};
    return {
      allenamento: normalizeTarget(src.allenamento, d.allenamento),
      riposo: normalizeTarget(src.riposo, d.riposo),
    };
  }

  function resolveDayType(pref, hasWorkout) {
    if (pref === 'allenamento' || pref === 'riposo') return pref;
    return hasWorkout ? 'allenamento' : 'riposo';
  }

  function normalizeWorkout(w) {
    if (w && w.category) return w;
    const type = w && w.type;
    let category;
    if (type === 'Cardio') category = 'corsa';
    else if (type === 'Forza') category = 'sala_pesi';
    else category = w && w.sets && w.sets.length ? 'sala_pesi' : 'bjj';
    return Object.assign({}, w, {
      category: category,
      subtype: w.subtype || null,
      sets: (w && w.sets) || [],
      distanceKm: (w && w.distanceKm) || null,
      durationMin: (w && w.durationMin) || null,
    });
  }

  function calcPace(distanceKm, durationMin) {
    const d = num(distanceKm);
    const t = num(durationMin);
    if (d <= 0 || t <= 0) return null;
    return t / d;
  }

  function formatPace(minPerKm) {
    if (minPerKm === null || minPerKm === undefined || !isFinite(minPerKm)) return '-';
    const totalSec = Math.round(minPerKm * 60);
    return Math.floor(totalSec / 60) + ':' + String(totalSec % 60).padStart(2, '0');
  }

  function formatDuration(min) {
    const t = Math.round(num(min));
    if (t <= 0) return '0 min';
    const h = Math.floor(t / 60);
    const m = t % 60;
    return h > 0 ? h + 'h ' + String(m).padStart(2, '0') : m + ' min';
  }

  function macroKcal(totals) {
    return {
      protein: num(totals.protein) * 4,
      carbs: num(totals.carbs) * 4,
      fat: num(totals.fat) * 9,
    };
  }

  function weeklyBuckets(workouts, nWeeks, valueFn) {
    const buckets = [];
    const today = new Date();
    const dayOfWeek = (today.getDay() + 6) % 7;
    const thisMonday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - dayOfWeek);
    for (let i = nWeeks - 1; i >= 0; i--) {
      const start = new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() - i * 7);
      buckets.push({ start: toDateStr(start), label: start.getDate() + '/' + (start.getMonth() + 1), value: 0 });
    }
    for (const w of workouts) {
      const d = new Date(w.date + 'T12:00:00');
      if (isNaN(d.getTime())) continue;
      const dow = (d.getDay() + 6) % 7;
      const monday = toDateStr(new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow));
      const bucket = buckets.find(function (b) { return b.start === monday; });
      if (bucket) bucket.value += valueFn(w);
    }
    return buckets;
  }

  function movingAverage(entries, windowSize) {
    const sorted = entries.slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
    const w = Math.max(1, windowSize || 4);
    return sorted.map(function (entry, i) {
      const start = Math.max(0, i - w + 1);
      const slice = sorted.slice(start, i + 1);
      const avg = slice.reduce(function (s, e) { return s + num(e.value); }, 0) / slice.length;
      return { date: entry.date, value: round1(avg) };
    });
  }

  function dailyLoad(w) {
    let load = 0;
    if (w.category === 'sala_pesi') load += workoutVolume(w);
    if (w.category === 'bjj' || w.category === 'corsa') load += num(w.durationMin);
    return Math.round(load);
  }

  function acwr(loadsByDate, todayStr) {
    let acute = 0;
    for (let i = 0; i < 7; i++) acute += num(loadsByDate[shiftDate(todayStr, -i)]);
    let chronicSum = 0;
    for (let i = 0; i < 28; i++) chronicSum += num(loadsByDate[shiftDate(todayStr, -i)]);
    const chronicDaily = chronicSum / 28;
    if (chronicDaily <= 0) return null;
    return Math.round((acute / 7 / chronicDaily) * 100) / 100;
  }

  function acwrStatus(value) {
    if (value === null || value === undefined) return 'insufficient';
    if (value < 0.8) return 'low';
    if (value <= 1.3) return 'optimal';
    if (value <= 1.5) return 'high';
    return 'veryhigh';
  }

  function workoutStreak(trainedDates, todayStr) {
    const dates = new Set(trainedDates);
    const cursor = new Date(todayStr + 'T12:00:00');
    if (!dates.has(todayStr)) cursor.setDate(cursor.getDate() - 1);
    let streak = 0;
    while (dates.has(toDateStr(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  function toCsv(headers, rows) {
    const esc = function (v) {
      return '"' + String(v === null || v === undefined ? '' : v).replace(/"/g, '""') + '"';
    };
    return [headers.map(esc).join(',')]
      .concat(rows.map(function (r) { return r.map(esc).join(','); }))
      .join('\r\n');
  }

  function personalBest(sessions) {
    let best = null;
    for (const s of sessions || []) {
      if (!best || num(s.maxWeight) > num(best.maxWeight)) best = s;
    }
    return best;
  }

  function currentWeekDates() {
    const today = new Date();
    const dow = (today.getDay() + 6) % 7;
    const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - dow);
    const out = [];
    for (let i = 0; i < 7; i++) {
      out.push(toDateStr(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)));
    }
    return out;
  }

  function summarizeDay(meals, workouts, target) {
    const totals = sumMeals(meals || []);
    const t = target && typeof target === 'object' ? target : {};
    const targetProtein = num(t.protein);
    return {
      trained: (workouts || []).length > 0,
      calories: totals.calories,
      protein: totals.protein,
      carbs: totals.carbs,
      targetCalories: num(t.calories),
      targetProtein: targetProtein,
      macroHit: targetProtein > 0 && totals.protein >= targetProtein,
    };
  }

  function needsBackupReminder(lastBackupDateStr, todayStr, maxDays) {
    if (!lastBackupDateStr) return true;
    const a = new Date(lastBackupDateStr + 'T12:00:00');
    const b = new Date(todayStr + 'T12:00:00');
    if (isNaN(a.getTime()) || isNaN(b.getTime())) return true;
    const diffDays = Math.round((b - a) / 86400000);
    return diffDays >= (maxDays || 7);
  }

  function lastNDates(n) {
    const out = [];
    const today = todayStr();
    for (let i = n - 1; i >= 0; i--) out.push(shiftDate(today, -i));
    return out;
  }

  return {
    toDateStr,
    todayStr,
    shiftDate,
    formatDateIT,
    num,
    round1,
    sumMeals,
    workoutItems,
    setsVolume,
    setsMaxWeight,
    workoutVolume,
    workoutTotalReps,
    maxWeight,
    scalePer100,
    defaultTargets,
    normalizeTarget,
    normalizeTargets,
    resolveDayType,
    normalizeWorkout,
    calcPace,
    formatPace,
    formatDuration,
    macroKcal,
    weeklyBuckets,
    movingAverage,
    needsBackupReminder,
    currentWeekDates,
    summarizeDay,
    personalBest,
    workoutStreak,
    toCsv,
    dailyLoad,
    acwr,
    acwrStatus,
    toDateStr,
    lastNDates,
  };
});
