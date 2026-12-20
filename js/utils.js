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

  function workoutVolume(w) {
    let v = 0;
    for (const s of w.sets || []) {
      v += num(s.reps) * num(s.weight);
    }
    return Math.round(v);
  }

  function workoutTotalReps(w) {
    let r = 0;
    for (const s of w.sets || []) r += num(s.reps);
    return r;
  }

  function maxWeight(w) {
    let m = 0;
    for (const s of w.sets || []) m = Math.max(m, num(s.weight));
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
    workoutVolume,
    workoutTotalReps,
    maxWeight,
    scalePer100,
    defaultTargets,
    normalizeTarget,
    normalizeTargets,
    resolveDayType,
    lastNDates,
  };
});
