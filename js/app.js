(function () {
  'use strict';

  const U = self.FitUtils;
  const DB = self.FitDB;
  const view = document.getElementById('view');

  const state = {
    foodDate: U.todayStr(),
    historyExercise: '',
    setCount: 3,
    workoutCategory: 'sala_pesi',
    workoutSubtype: 'spinta',
  };

  const CATEGORIES = {
    sala_pesi: { label: 'Sala pesi', icon: '🏋️' },
    bjj: { label: 'BJJ', icon: '🥋' },
    corsa: { label: 'Corsa', icon: '🏃' },
  };
  const SUBTYPES = { spinta: 'Spinta', tirata: 'Tirata', gambe_spalle: 'Gambe-Spalle' };

  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function notify(message, kind) {
    const old = view.querySelector('.notice');
    if (old) old.remove();
    const div = document.createElement('div');
    div.className = 'notice ' + (kind || 'ok');
    div.textContent = message;
    view.prepend(div);
    setTimeout(function () { div.remove(); }, 4000);
  }

  let tipEl = null;
  function ensureTooltip() {
    if (!tipEl) {
      tipEl = document.createElement('div');
      tipEl.className = 'chart-tooltip';
      document.body.appendChild(tipEl);
    }
    return tipEl;
  }
  function showTooltip(text, x, y) {
    const el = ensureTooltip();
    el.textContent = text;
    el.style.display = 'block';
    const w = el.offsetWidth;
    const left = Math.max(w / 2 + 8, Math.min(window.innerWidth - w / 2 - 8, x));
    el.style.left = left + 'px';
    el.style.top = Math.max(44, y) + 'px';
  }
  function hideTooltip() {
    if (tipEl) tipEl.style.display = 'none';
  }
  document.addEventListener('click', function (e) {
    const el = e.target.closest ? e.target.closest('[data-tip]') : null;
    if (el) {
      const rect = el.getBoundingClientRect();
      showTooltip(el.getAttribute('data-tip'), rect.left + rect.width / 2, rect.top - 8);
    } else {
      hideTooltip();
    }
  });

  function macroBar(label, value, target, unit) {
    const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0;
    const over = target > 0 && value > target;
    return '' +
      '<div class="row between"><span>' + esc(label) + '</span>' +
      '<span class="muted">' + esc(value) + ' / ' + esc(target) + ' ' + esc(unit) + '</span></div>' +
      '<div class="bar' + (over ? ' over' : '') + '"><div style="width:' + pct + '%"></div></div>';
  }

  function statHtml(value, label) {
    return '<div class="stat"><span class="stat-value">' + esc(value) + '</span><span class="stat-label">' + esc(label) + '</span></div>';
  }

  async function loadTargets() {
    const raw = await DB.getTargets();
    if (raw) return U.normalizeTargets(raw);
    const legacy = await DB.get('settings', 'dailyTarget');
    if (legacy && legacy.value) {
      return U.normalizeTargets({ allenamento: legacy.value, riposo: legacy.value });
    }
    return U.normalizeTargets(null);
  }

  async function loadDayTypePref() {
    const row = await DB.get('settings', 'dayTypePref');
    return row && row.value ? row.value : 'auto';
  }

  function dayTypeSelectHtml(pref) {
    const opts = [
      ['auto', 'Auto (in base all’allenamento)'],
      ['allenamento', 'Giorno allenamento'],
      ['riposo', 'Giorno riposo'],
    ];
    return '<select id="day-type-pref" style="max-width:230px">' + opts.map(function (o) {
      return '<option value="' + o[0] + '"' + (pref === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
    }).join('') + '</select>';
  }

  function bindDayTypeSelect() {
    const sel = view.querySelector('#day-type-pref');
    if (!sel) return;
    sel.addEventListener('change', async function () {
      await DB.put('settings', { key: 'dayTypePref', value: sel.value });
      const name = location.hash.replace('#/', '') || 'oggi';
      if (routes[name]) routes[name]();
    });
  }

  function calorieRing(consumed, target) {
    const pct = target > 0 ? Math.min(100, (consumed / target) * 100) : 0;
    const over = target > 0 && consumed > target;
    const stroke = over ? '#f87171' : 'url(#ringGradient)';
    const tip = 'Calorie: ' + consumed + ' / ' + target + ' kcal (' + Math.round(pct) + '%)';
    return '<div class="ring-hero" data-tip="' + esc(tip) + '" style="cursor:pointer">' +
      '<svg viewBox="0 0 42 42" role="img" aria-label="Calorie consumate rispetto al target">' +
      '<defs><linearGradient id="ringGradient" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="#34d399"/><stop offset="100%" stop-color="#14b8a6"/></linearGradient></defs>' +
      '<circle cx="21" cy="21" r="15.9155" fill="none" stroke="rgba(148,163,184,0.15)" stroke-width="3.5"/>' +
      '<circle cx="21" cy="21" r="15.9155" fill="none" stroke="' + stroke + '" stroke-width="3.5" stroke-linecap="round" ' +
      'stroke-dasharray="' + pct.toFixed(2) + ' ' + (100 - pct).toFixed(2) + '" transform="rotate(-90 21 21)"/>' +
      '</svg>' +
      '<div class="ring-hero-center"><span class="ring-value">' + esc(consumed) + '</span>' +
      '<span class="ring-unit">/ ' + esc(target) + ' kcal</span></div></div>';
  }

  function workoutTitle(w) {
    if (w.category === 'sala_pesi') {
      const names = U.workoutItems(w).map(function (i) { return i.name; }).filter(Boolean);
      const label = names.length > 2 ? names.slice(0, 2).join(' + ') + ' +' + (names.length - 2) : names.join(' + ');
      return '<strong>' + esc(label || 'Sala pesi') + '</strong> <span class="muted">· ' + esc(SUBTYPES[w.subtype] || 'Sala pesi') + '</span>';
    }
    if (w.category === 'corsa') return '<strong>🏃 Corsa</strong>';
    return '<strong>🥋 BJJ</strong>' + (w.exercise ? ' <span class="muted">· ' + esc(w.exercise) + '</span>' : '');
  }

  function workoutDetails(w) {
    if (w.category === 'sala_pesi') {
      const items = U.workoutItems(w);
      const setCount = items.reduce(function (s, i) { return s + (i.sets || []).length; }, 0);
      return '<div class="muted">' + items.length + ' esercizi · ' + setCount + ' serie · ' + U.workoutTotalReps(w) + ' rep · volume ' + U.workoutVolume(w) + ' kg' + (w.rpe ? ' · RPE ' + esc(w.rpe) : '') + '</div>';
    }
    if (w.category === 'corsa') {
      const pace = U.calcPace(w.distanceKm, w.durationMin);
      return '<div class="muted">' + esc(w.distanceKm) + ' km · ' + esc(U.formatDuration(w.durationMin)) + ' · ritmo ' + esc(U.formatPace(pace)) + ' /km' + (w.rpe ? ' · RPE ' + esc(w.rpe) : '') + '</div>';
    }
    return '<div class="muted">' + esc(U.formatDuration(w.durationMin)) + (w.rpe ? ' · RPE ' + esc(w.rpe) : '') + '</div>';
  }

  function macroDonutHtml(totals) {
    const mk = U.macroKcal(totals);
    const slices = [
      { label: 'Proteine', value: mk.protein, color: '#22c55e', grams: totals.protein },
      { label: 'Carboidrati', value: mk.carbs, color: '#38bdf8', grams: totals.carbs },
      { label: 'Grassi', value: mk.fat, color: '#f59e0b', grams: totals.fat },
    ];
    const total = slices.reduce(function (s, x) { return s + x.value; }, 0);
    if (total <= 0) return '<p class="muted">Inserisci dei pasti per vedere la ripartizione.</p>';
    let offset = 25;
    const arcs = slices.filter(function (s) { return s.value > 0; }).map(function (s) {
      const pct = (s.value / total) * 100;
      const arc = '<circle cx="21" cy="21" r="15.9155" fill="none" stroke="' + s.color + '" stroke-width="6" stroke-dasharray="' + pct.toFixed(2) + ' ' + (100 - pct).toFixed(2) + '" stroke-dashoffset="' + offset.toFixed(2) + '"/>';
      offset -= pct;
      return arc;
    }).join('');
    const legend = slices.map(function (s) {
      const pct = Math.round((s.value / total) * 100);
      const tip = s.label + ': ' + s.grams + ' g · ' + pct + '% · ~' + Math.round(s.value) + ' kcal';
      return '<div class="row between" style="margin:4px 0;cursor:pointer" data-tip="' + esc(tip) + '"><span><span style="color:' + s.color + '">●</span> ' + s.label + '</span><span class="muted">' + esc(s.grams) + ' g · ' + pct + '%</span></div>';
    }).join('');
    return '<div class="row" style="align-items:center;gap:18px">' +
      '<svg viewBox="0 0 42 42" style="width:130px;flex-shrink:0" role="img" aria-label="Ripartizione calorie macro">' + arcs +
      '<text x="21" y="20.5" text-anchor="middle" font-size="4.5" class="c-value" font-weight="700">' + esc(totals.calories) + '</text>' +
      '<text x="21" y="25.5" text-anchor="middle" font-size="3" class="c-label">kcal</text></svg>' +
      '<div style="flex:1">' + legend + '</div></div>';
  }

  function lineChart(points, valueLabel, secondPoints, secondLabel) {
    if (!points.length) return '<p class="muted">Nessun dato disponibile.</p>';
    const W = 600, H = 220, PL = 44, PR = 12, PT = 16, PB = 34;
    const values = points.map(function (p) { return p.value; })
      .concat(secondPoints ? secondPoints.map(function (p) { return p.value; }) : []);
    let min = Math.min.apply(null, values);
    let max = Math.max.apply(null, values);
    if (min === max) { min = Math.max(0, min - 1); max = max + 1; }
    const range = max - min || 1;
    const innerW = W - PL - PR;
    const innerH = H - PT - PB;
    function x(i) { return PL + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW); }
    function y(v) { return PT + innerH - ((v - min) / range) * innerH; }
    const coords = points.map(function (p, i) { return x(i).toFixed(1) + ',' + y(p.value).toFixed(1); }).join(' ');
    const secondCoords = secondPoints ? secondPoints.map(function (p, i) { return x(i).toFixed(1) + ',' + y(p.value).toFixed(1); }).join(' ') : '';
    const dots = points.map(function (p, i) {
      const tip = p.label + ' · ' + p.value + (valueLabel ? ' ' + valueLabel : '');
      return '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p.value).toFixed(1) + '" r="4" fill="#22c55e" pointer-events="none"></circle>' +
        '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p.value).toFixed(1) + '" r="12" fill="transparent" data-tip="' + esc(tip) + '" style="cursor:pointer"></circle>' +
        '<text x="' + x(i).toFixed(1) + '" y="' + (H - 12) + '" class="c-label" font-size="11" text-anchor="middle" pointer-events="none">' + esc(p.label) + '</text>' +
        '<text x="' + x(i).toFixed(1) + '" y="' + (y(p.value) - 9).toFixed(1) + '" class="c-value" font-size="11" text-anchor="middle" pointer-events="none">' + esc(p.value) + '</text>';
    }).join('');
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(valueLabel) + '">' +
      '<line x1="' + PL + '" y1="' + y(min) + '" x2="' + (W - PR) + '" y2="' + y(min) + '" class="c-axis" stroke-width="1"/>' +
      '<line x1="' + PL + '" y1="' + y(max) + '" x2="' + (W - PR) + '" y2="' + y(max) + '" class="c-axis" stroke-width="1"/>' +
      '<text x="4" y="' + (y(max) + 4) + '" class="c-label" font-size="11">' + esc(Math.round(max)) + '</text>' +
      '<text x="4" y="' + (y(min) + 4) + '" class="c-label" font-size="11">' + esc(Math.round(min)) + '</text>' +
      '<polyline points="' + coords + '" fill="none" stroke="#22c55e" stroke-width="2"/>' +
      (secondCoords ? '<polyline points="' + secondCoords + '" fill="none" stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="6,3"/>' : '') +
      (secondLabel ? '<text x="' + PL + '" y="12" font-size="11" fill="#22c55e">● ' + esc(valueLabel) + '</text>' +
        '<text x="' + (W - PR) + '" y="12" text-anchor="end" font-size="11" fill="#f59e0b">● ' + esc(secondLabel) + '</text>' : '') +
      dots + '</svg>';
  }

  function barChart(days, target, ariaLabel) {
    const W = 600, H = 180, PL = 40, PR = 10, PT = 14, PB = 30;
    const max = Math.max(target || 0, Math.max.apply(null, days.map(function (d) { return d.value; })) || 1) * 1.1;
    const innerW = W - PL - PR;
    const innerH = H - PT - PB;
    const slot = innerW / days.length;
    const bars = days.map(function (d, i) {
      const h = max > 0 ? (d.value / max) * innerH : 0;
      const x = PL + i * slot + slot * 0.15;
      const color = target && d.value > target ? '#ef4444' : '#22c55e';
      return '<rect x="' + x.toFixed(1) + '" y="' + (PT + innerH - h).toFixed(1) + '" width="' + (slot * 0.7).toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3" fill="' + color + '" data-tip="' + esc(d.label + ': ' + d.value) + '" style="cursor:pointer"/>' +
        '<text x="' + (x + slot * 0.35).toFixed(1) + '" y="' + (H - 10) + '" class="c-label" font-size="11" text-anchor="middle">' + esc(d.label) + '</text>';
    }).join('');
    const targetLine = target ? '<line x1="' + PL + '" y1="' + (PT + innerH - (target / max) * innerH).toFixed(1) + '" x2="' + (W - PR) + '" y2="' + (PT + innerH - (target / max) * innerH).toFixed(1) + '" class="c-target" stroke-dasharray="5,4" stroke-width="1"/>' : '';
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(ariaLabel || 'Grafico a barre') + '">' + targetLine + bars + '</svg>';
  }

  async function renderOggi() {
    const today = U.todayStr();
    const [meals, workouts, targets, pref, weightEntriesRaw, backupRow, allWorkoutsRaw, allMealsRaw] = await Promise.all([
      DB.getByIndex('meals', 'date', today),
      DB.getByIndex('workouts', 'date', today),
      loadTargets(),
      loadDayTypePref(),
      DB.getAll('weights'),
      DB.get('settings', 'lastBackupAt'),
      DB.getAll('workouts'),
      DB.getAll('meals'),
    ]);
    const lastBackup = backupRow ? backupRow.value : null;
    const trainedDates = new Set(allWorkoutsRaw.map(function (w) { return w.date; }));
    const streak = U.workoutStreak(trainedDates, today);
    const backupReminder = U.needsBackupReminder(lastBackup, today, 7)
      ? '<div class="notice ok row between"><div><strong>Backup consigliato</strong><div class="muted">Esporta una copia dei tuoi dati per non perderli.</div></div>' +
        '<a href="#/impostazioni"><button class="secondary small">Esporta</button></a></div>'
      : '';
    const weightEntries = weightEntriesRaw.sort(function (a, b) { return a.date.localeCompare(b.date); });
    const dayType = U.resolveDayType(pref, workouts.length > 0);
    const target = targets[dayType];
    const totals = U.sumMeals(meals);

    const dates = U.lastNDates(7);
    const allMeals = await Promise.all(dates.map(function (d) { return DB.getByIndex('meals', 'date', d); }));
    const week = dates.map(function (d, i) {
      return { label: U.formatDateIT(d).split(' ').pop(), value: U.sumMeals(allMeals[i]).calories };
    });

    const workoutsNorm = workouts.map(U.normalizeWorkout);
    let workoutHtml = '<p class="muted">Nessun allenamento registrato oggi.</p>';
    if (workoutsNorm.length) {
      workoutHtml = workoutsNorm.map(function (w) {
        return '<div class="list-item"><div>' + workoutTitle(w) + workoutDetails(w) + '</div></div>';
      }).join('');
    }

    let weightHtml = '';
    if (weightEntries.length) {
      const points = weightEntries.map(function (e) {
        return { label: U.formatDateIT(e.date).split(' ').pop(), value: e.value };
      });
      const avgPoints = U.movingAverage(weightEntries, 4).map(function (e) {
        return { label: U.formatDateIT(e.date).split(' ').pop(), value: e.value };
      });
      const latest = weightEntries[weightEntries.length - 1];
      const delta = U.round1(latest.value - weightEntries[0].value);
      const deltaClass = delta > 0 ? 'trend-up' : delta < 0 ? 'trend-down' : '';
      const arrow = delta > 0 ? '▲' : delta < 0 ? '▼' : '■';
      weightHtml = '<div class="row between" style="margin-bottom:8px"><span class="big">' + esc(latest.value) + ' kg</span>' +
        '<span><span class="trend ' + deltaClass + '">' + arrow + ' ' + esc(Math.abs(delta)) + ' kg</span> ' +
        '<span class="muted">dal ' + esc(U.formatDateIT(weightEntries[0].date)) + '</span></span></div>' +
        lineChart(points, 'Peso', avgPoints, 'Media mobile (4 pesate)');
    }
    weightHtml += '<form id="weight-form" class="row" style="margin-top:10px;gap:8px">' +
      '<input name="weight" type="number" min="30" max="300" step="0.1" required inputmode="decimal" placeholder="Peso in kg" style="max-width:150px">' +
      '<button type="submit" class="secondary small">Salva peso di oggi</button></form>';

    const weekDates = U.currentWeekDates();
    const WD_INITIALS = ['D', 'L', 'M', 'M', 'G', 'V', 'S'];
    const weekCells = [];
    let statTrainings = 0, statVolume = 0, statRunKm = 0, statBjjMin = 0;
    for (const d of weekDates) {
      const [dayMeals, dayWorkoutsRaw] = await Promise.all([
        DB.getByIndex('meals', 'date', d),
        DB.getByIndex('workouts', 'date', d),
      ]);
      const dayWorkouts = dayWorkoutsRaw.map(U.normalizeWorkout);
      const dt = U.resolveDayType(pref, dayWorkouts.length > 0);
      const summary = U.summarizeDay(dayMeals, dayWorkouts, targets[dt]);
      weekCells.push({
        date: d, trained: summary.trained, macroHit: summary.macroHit,
        isToday: d === today, calories: summary.calories, target: summary.targetCalories,
        protein: summary.protein, targetProtein: summary.targetProtein, carbs: summary.carbs,
      });
      for (const w of dayWorkouts) {
        statTrainings += 1;
        if (w.category === 'sala_pesi') statVolume += U.workoutVolume(w);
        if (w.category === 'corsa') statRunKm += U.num(w.distanceKm);
        if (w.category === 'bjj') statBjjMin += U.num(w.durationMin);
      }
    }
    const weekCaloriesAvg = Math.round(weekCells.reduce(function (s, c) { return s + c.calories; }, 0) / 7);
    const weekTargetAvg = Math.round(weekCells.reduce(function (s, c) { return s + c.target; }, 0) / 7);
    const weekAvgProtein = U.round1(weekCells.reduce(function (s, c) { return s + (c.protein || 0); }, 0) / 7);
    const weekAvgTargetProtein = U.round1(weekCells.reduce(function (s, c) { return s + (c.targetProtein || 0); }, 0) / 7);
    const avgCarbs = function (cells) {
      return cells.length ? U.round1(cells.reduce(function (s, c) { return s + (c.carbs || 0); }, 0) / cells.length) : 0;
    };
    const carbTrainingAvg = avgCarbs(weekCells.filter(function (c) { return c.trained; }));
    const carbRestAvg = avgCarbs(weekCells.filter(function (c) { return !c.trained; }));
    const weekCalendarHtml = '<div class="week-calendar">' + weekCells.map(function (c) {
      const d = new Date(c.date + 'T12:00:00');
      return '<a href="#/cibo" class="week-day' + (c.trained ? ' trained' : '') + (c.isToday ? ' today' : '') + '" data-food-date="' + c.date + '">' +
        (c.macroHit ? '<span class="macro-dot"></span>' : '') +
        '<span class="wd-label">' + WD_INITIALS[d.getDay()] + '</span>' +
        '<span class="wd-num">' + d.getDate() + '</span></a>';
    }).join('') + '</div>' +
    '<div class="week-legend"><span><span class="legend-box"></span>Allenato</span>' +
    '<span><span class="legend-dot"></span>Target proteine centrato</span></div>';
    const loadsByDate = {};
    for (const w of allWorkoutsRaw) {
      const wn = U.normalizeWorkout(w);
      loadsByDate[wn.date] = (loadsByDate[wn.date] || 0) + U.dailyLoad(wn);
    }
    const acwrValue = U.acwr(loadsByDate, today);
    const acwrState = U.acwrStatus(acwrValue);
    const ACWR_LABELS = { insufficient: 'Dati insufficienti', low: 'Sotto carico', optimal: 'Ottimale', high: 'Attenzione', veryhigh: 'Alto rischio' };
    const acwrHtml = '<div class="row between"><span class="big">' + (acwrValue === null ? '—' : esc(acwrValue)) + '</span>' +
      '<span class="pill acwr-' + acwrState + '">' + ACWR_LABELS[acwrState] + '</span></div>' +
      '<p class="muted" style="margin-top:8px">Rapporto carico ultimi 7 giorni / media 28 giorni (indice: kg sala pesi + minuti BJJ/corsa). Intervallo ottimale 0.8–1.3.</p>';

    const mealsByDate = {};
    for (const m of allMealsRaw) { (mealsByDate[m.date] = mealsByDate[m.date] || []).push(m); }
    const workoutsByDate = {};
    for (const w of allWorkoutsRaw) { (workoutsByDate[w.date] = workoutsByDate[w.date] || []).push(w); }
    const levelByDate = {};
    const allDates = new Set(Object.keys(mealsByDate).concat(Object.keys(workoutsByDate)));
    allDates.forEach(function (ds) {
      const dw = (workoutsByDate[ds] || []).map(U.normalizeWorkout);
      const dt = U.resolveDayType(pref, dw.length > 0);
      const tgt = targets[dt];
      const totals = U.sumMeals(mealsByDate[ds] || []);
      const trained = dw.length > 0;
      const hit = tgt.protein > 0 && totals.protein >= tgt.protein;
      levelByDate[ds] = { trained: trained, hit: hit };
    });
    const year = new Date().getFullYear();
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    const daysInYear = isLeap ? 366 : 365;
    const jan1 = new Date(year, 0, 1);
    const leadEmpty = (jan1.getDay() + 6) % 7;
    let heatmapCells = '';
    for (let i = 0; i < leadEmpty; i++) heatmapCells += '<span class="hm-cell empty"></span>';
    for (let i = 0; i < daysInYear; i++) {
      const d = new Date(year, 0, 1 + i);
      const ds = U.toDateStr(d);
      const info = levelByDate[ds];
      const level = info ? (info.trained ? 1 : 0) + (info.hit ? 1 : 0) : 0;
      const tip = info ? (ds + ' · ' + (info.trained ? 'allenato' : 'riposo') + (info.hit ? ' · proteine ✓' : '')) : ds;
      heatmapCells += '<span class="hm-cell l' + level + (ds === today ? ' today' : '') + '" data-tip="' + esc(tip) + '"></span>';
    }
    const heatmapHtml = '<div class="heatmap-scroll"><div class="heatmap">' + heatmapCells + '</div></div>' +
      '<div class="week-legend"><span>Meno</span><span class="hm-cell"></span><span class="hm-cell l1"></span><span class="hm-cell l2"></span><span>Più</span></div>';

    const weekStatsHtml = '<div class="stats-grid">' +
      statHtml(statTrainings, 'allenamenti') +
      statHtml(statVolume.toLocaleString('it-IT'), 'kg volume') +
      statHtml(U.round1(statRunKm), 'km corsa') +
      statHtml(Math.round(statBjjMin), 'min BJJ') +
      statHtml(carbTrainingAvg + ' g', 'carbo allerne') +
      statHtml(carbRestAvg + ' g', 'carbo riposo') +
      '</div><p class="muted" style="margin-top:10px">Calorie medie: <strong>' + weekCaloriesAvg +
      '</strong> · target medio <strong>' + weekTargetAvg + '</strong> kcal a giorno</p>' +
      macroBar('Proteine medie (settimana)', weekAvgProtein, weekAvgTargetProtein, 'g');

    view.innerHTML = '' +
      backupReminder +
      '<div class="hero-card">' +
        '<div class="hero-row">' +
          '<div><p class="hero-date">' + esc(U.formatDateIT(today)) + '</p>' +
          '<span class="pill">Target ' + (dayType === 'allenamento' ? 'Allenamento' : 'Riposo') + '</span>' +
          (streak > 0 ? '<span class="pill streak-pill">🔥 ' + streak + ' gg di fila</span>' : '') + '</div>' +
          calorieRing(totals.calories, target.calories) +
        '</div>' +
        dayTypeSelectHtml(pref) +
        '<div style="height:12px"></div>' +
        macroBar('Proteine', totals.protein, target.protein, 'g') +
        macroBar('Carboidrati', totals.carbs, target.carbs, 'g') +
        macroBar('Grassi', totals.fat, target.fat, 'g') +
      '</div>' +
      '<div class="card"><h3>Settimana</h3>' + weekCalendarHtml + '</div>' +
      '<div class="card"><h3>Questa settimana</h3>' + weekStatsHtml + '</div>' +
      '<div class="card"><h3>Carico di allenamento (ACWR)</h3>' + acwrHtml + '</div>' +
      '<div class="card"><h3>Costanza annuale</h3>' + heatmapHtml + '</div>' +
      '<div class="card"><h3>Ripartizione calorie dei macro</h3>' + macroDonutHtml(totals) + '</div>' +
      '<div class="card"><h3>Allenamento di oggi</h3>' + workoutHtml + '</div>' +
      '<div class="card"><h3>Peso corporeo</h3>' + weightHtml + '</div>' +
      '<div class="card"><h3>Calorie ultimi 7 giorni</h3>' + barChart(week, target.calories, 'Calorie ultimi 7 giorni') +
        '<p class="muted">Linea tratteggiata = target giornaliero.</p></div>' +
      '<div class="row wrap"><a href="#/cibo"><button>＋ Pasto</button></a> <a href="#/allenamento"><button class="secondary">＋ Allenamento</button></a></div>';
    bindDayTypeSelect();
    view.querySelector('#weight-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const value = U.num(e.target.weight.value);
      if (value <= 0) return;
      await DB.put('weights', { id: 'w-' + today, date: today, value: value, createdAt: new Date().toISOString() });
      renderOggi();
      notify('Peso salvato.');
    });
    view.querySelectorAll('[data-food-date]').forEach(function (cell) {
      cell.addEventListener('click', function (e) {
        e.preventDefault();
        state.foodDate = cell.dataset.foodDate;
        location.hash = '#/cibo';
      });
    });
  }

  async function renderCibo() {
    const date = state.foodDate;
    const [meals, foods, targets, pref, dayWorkouts] = await Promise.all([
      DB.getByIndex('meals', 'date', date),
      DB.getAll('foods'),
      loadTargets(),
      loadDayTypePref(),
      DB.getByIndex('workouts', 'date', date),
    ]);
    const dayType = U.resolveDayType(pref, dayWorkouts.length > 0);
    const target = targets[dayType];
    const totals = U.sumMeals(meals);
    foods.sort(function (a, b) { return a.name.localeCompare(b.name); });

    const mealItems = meals.length ? meals.map(function (m) {
      return '<div class="list-item"><div><strong>' + esc(m.name) + '</strong>' +
        (m.grams ? ' <span class="muted">' + esc(m.grams) + ' g</span>' : '') +
        '<div class="muted">' + esc(m.calories) + ' kcal · P ' + esc(m.protein) + ' · C ' + esc(m.carbs) + ' · G ' + esc(m.fat) + (m.fiber ? ' · Fibre ' + esc(m.fiber) : '') + '</div></div>' +
        '<button class="danger small" data-del-meal="' + esc(m.id) + '">✕</button></div>';
    }).join('') : '<p class="muted">Nessun pasto registrato in questa data.</p>';

    const foodItems = foods.length ? foods.map(function (f) {
      const ref = f.mode === 'per100' ? 'valori per 100 g' : (f.grams ? f.grams + ' g' : 'valori pasto');
      return '<div class="list-item"><div><strong>' + esc(f.name) + '</strong>' +
        '<div class="muted">' + esc(f.calories) + ' kcal · P ' + esc(f.protein) + ' · C ' + esc(f.carbs) + ' · G ' + esc(f.fat) + ' (' + ref + ')</div></div>' +
        '<div class="row"><button type="button" class="secondary small" data-use-food="' + esc(f.id) + '">Usa</button>' +
        '<button type="button" class="danger small" data-del-food="' + esc(f.id) + '">✕</button></div></div>';
    }).join('') : '<p class="muted">Nessun alimento salvato. Salva un pasto con il flag "salva tra gli alimenti".</p>';

    view.innerHTML = '' +
      '<h2>Diario alimentare</h2>' +
      '<div class="date-nav">' +
        '<button class="secondary small" data-date-shift="-1">←</button>' +
        '<input type="date" id="food-date" value="' + esc(date) + '" style="max-width:180px">' +
        '<button class="secondary small" data-date-shift="1">→</button>' +
      '</div>' +
      '<div class="card"><h3>Totali della giornata · target ' + (dayType === 'allenamento' ? 'Allenamento' : 'Riposo') + '</h3>' +
        dayTypeSelectHtml(pref) +
        '<div style="height:10px"></div>' +
        macroBar('Calorie', totals.calories, target.calories, 'kcal') +
        macroBar('Proteine', totals.protein, target.protein, 'g') +
        macroBar('Carboidrati', totals.carbs, target.carbs, 'g') +
        macroBar('Grassi', totals.fat, target.fat, 'g') +
        macroBar('Fibre', totals.fiber, target.fiber, 'g') +
      '</div>' +
      '<div class="card"><h3>Pasti (' + meals.length + ')</h3>' + mealItems + '</div>' +
      '<div class="card"><h3>Aggiungi pasto</h3>' +
        '<form id="meal-form">' +
          '<label>Nome alimento *</label><input name="name" required list="food-list" placeholder="Es. Petto di pollo">' +
          '<datalist id="food-list">' + foods.map(function (f) { return '<option value="' + esc(f.name) + '">'; }).join('') + '</datalist>' +
          '<label>Come inserisci i valori?</label><select name="mode" id="meal-mode">' +
            '<option value="per100">Valori etichetta per 100 g + quantità</option>' +
            '<option value="total">Valori totali del pasto</option>' +
          '</select>' +
          '<label id="grams-label">Quantità mangiata (grammi)</label><input name="grams" type="number" min="0" step="1" inputmode="numeric">' +
          '<p class="muted" id="mode-hint"></p>' +
          '<div class="grid-3">' +
            '<div><label data-macro-label="calories">Calorie</label><input name="calories" type="number" min="0" step="1" required inputmode="numeric"></div>' +
            '<div><label data-macro-label="protein">Proteine</label><input name="protein" type="number" min="0" step="0.1" required inputmode="decimal"></div>' +
            '<div><label data-macro-label="carbs">Carbo</label><input name="carbs" type="number" min="0" step="0.1" required inputmode="decimal"></div>' +
          '</div>' +
          '<div class="grid-3" style="margin-top:8px">' +
            '<div><label data-macro-label="fat">Grassi</label><input name="fat" type="number" min="0" step="0.1" required inputmode="decimal"></div>' +
            '<div><label data-macro-label="fiber">Fibre</label><input name="fiber" type="number" min="0" step="0.1" inputmode="decimal"></div>' +
          '</div>' +
          '<p class="muted" id="meal-preview" style="margin-top:8px"></p>' +
          '<label class="row" style="margin-top:10px"><input type="checkbox" name="saveFood" style="width:auto;margin-right:8px"> Salva tra gli alimenti per riuso rapido</label>' +
          '<button type="submit" style="margin-top:12px">Aggiungi pasto</button>' +
        '</form>' +
      '</div>' +
      '<div class="card"><h3>Alimenti salvati</h3>' + foodItems + '</div>';

    view.querySelector('#food-date').addEventListener('change', function (e) {
      state.foodDate = e.target.value || U.todayStr();
      renderCibo();
    });
    view.querySelectorAll('[data-date-shift]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.foodDate = U.shiftDate(state.foodDate, Number(btn.dataset.dateShift));
        renderCibo();
      });
    });
    view.querySelectorAll('[data-del-meal]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        await DB.del('meals', btn.dataset.delMeal);
        renderCibo();
      });
    });
    const form = view.querySelector('#meal-form');
    const MACRO_UNITS = { calories: 'kcal', protein: 'g', carbs: 'g', fat: 'g', fiber: 'g' };
    const MACRO_NAMES = { calories: 'Calorie', protein: 'Proteine', carbs: 'Carbo', fat: 'Grassi', fiber: 'Fibre' };

    function refreshMealPreview() {
      const preview = view.querySelector('#meal-preview');
      if (form.mode.value !== 'per100') { preview.textContent = ''; return; }
      const grams = U.num(form.grams.value);
      if (grams <= 0) { preview.textContent = ''; return; }
      const scaled = U.scalePer100({
        calories: form.calories.value, protein: form.protein.value, carbs: form.carbs.value,
        fat: form.fat.value, fiber: form.fiber.value,
      }, grams);
      preview.textContent = '= Pasto (' + grams + ' g): ' + scaled.calories + ' kcal · P ' + scaled.protein +
        ' · C ' + scaled.carbs + ' · G ' + scaled.fat + ' · Fibre ' + scaled.fiber;
    }

    function refreshMealForm() {
      const per100 = form.mode.value === 'per100';
      form.querySelectorAll('[data-macro-label]').forEach(function (label) {
        const key = label.dataset.macroLabel;
        label.textContent = MACRO_NAMES[key] + ' (' + MACRO_UNITS[key] + (per100 ? ' / 100 g' : '') + ')';
      });
      view.querySelector('#mode-hint').textContent = per100
        ? 'Inserisci i valori dell\'etichetta (per 100 g) e i grammi mangiati: i macro del pasto saranno calcolati automaticamente.'
        : 'Inserisci direttamente i macro totali del pasto. La quantità in grammi è facoltativa.';
      refreshMealPreview();
    }

    form.mode.addEventListener('change', refreshMealForm);
    form.addEventListener('input', refreshMealPreview);
    refreshMealForm();

    view.querySelectorAll('[data-use-food]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const food = foods.find(function (f) { return f.id === btn.dataset.useFood; });
        if (!food) return;
        form.mode.value = food.mode === 'per100' ? 'per100' : 'total';
        form.name.value = food.name;
        form.grams.value = food.grams || '';
        form.calories.value = food.calories;
        form.protein.value = food.protein;
        form.carbs.value = food.carbs;
        form.fat.value = food.fat;
        form.fiber.value = food.fiber || '';
        refreshMealForm();
        form.scrollIntoView({ behavior: 'smooth' });
      });
    });
    view.querySelectorAll('[data-del-food]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const food = foods.find(function (f) { return f.id === btn.dataset.delFood; });
        if (food && confirm('Eliminare "' + food.name + '" dagli alimenti salvati?')) {
          await DB.del('foods', food.id);
          renderCibo();
        }
      });
    });

    view.querySelector('#meal-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const form = e.target;
      const per100 = form.mode.value === 'per100';
      const grams = U.num(form.grams.value);
      if (per100 && grams <= 0) { notify('Inserisci i grammi mangiati per il calcolo automatico.', 'error'); return; }
      const raw = {
        calories: U.num(form.calories.value), protein: U.num(form.protein.value), carbs: U.num(form.carbs.value),
        fat: U.num(form.fat.value), fiber: U.num(form.fiber.value),
      };
      const macros = per100 ? U.scalePer100(raw, grams) : raw;
      const meal = {
        id: DB.uid(),
        date: state.foodDate,
        name: form.name.value.trim(),
        grams: grams,
        calories: macros.calories,
        protein: macros.protein,
        carbs: macros.carbs,
        fat: macros.fat,
        fiber: macros.fiber,
        createdAt: new Date().toISOString(),
      };
      if (!meal.name) return;
      await DB.put('meals', meal);
      if (form.saveFood.checked) {
        await DB.put('foods', {
          id: DB.uid(), name: meal.name, mode: per100 ? 'per100' : 'total', grams: grams,
          calories: raw.calories, protein: raw.protein, carbs: raw.carbs, fat: raw.fat, fiber: raw.fiber,
        });
      }
      renderCibo();
      notify('Pasto aggiunto.');
    });
    bindDayTypeSelect();
  }

  function setsEditorHtml(count, sets) {
    let rows = '';
    for (let i = 0; i < count; i++) {
      const s = sets && sets[i] ? sets[i] : { reps: 10, weight: 0 };
      rows += '<div class="set-row">' +
        '<div><label>Serie ' + (i + 1) + ' — rep</label><input data-set-reps type="number" min="0" step="1" value="' + esc(s.reps) + '" inputmode="numeric"></div>' +
        '<div><label>Peso (kg)</label><input data-set-weight type="number" min="0" step="0.5" value="' + esc(s.weight) + '" inputmode="decimal"></div>' +
        '<button type="button" class="danger small" data-remove-set>✕</button></div>';
    }
    return rows;
  }

  function exerciseBlockHtml(n, item) {
    const name = item && item.name ? item.name : '';
    const sets = item && item.sets && item.sets.length ? item.sets : null;
    return '<div class="exercise-block" data-ex-block>' +
      '<div class="row between" style="margin-bottom:6px"><label style="margin:0">Esercizio ' + n + '</label>' +
      '<button type="button" class="danger small" data-remove-exercise aria-label="Rimuovi esercizio">✕</button></div>' +
      '<input data-ex-name list="exercise-list" placeholder="Es. Panca inclinata" autocomplete="off" value="' + esc(name) + '">' +
      '<div class="sets-editor" style="margin-top:8px">' + setsEditorHtml(sets ? sets.length : 3, sets) + '</div>' +
      '<button type="button" class="secondary small" data-add-set style="margin-top:6px">＋ Aggiungi serie</button>' +
      '</div>';
  }

  function categoryFieldsHtml(savedExercises) {
    const cat = state.workoutCategory;
    if (cat === 'sala_pesi') {
      const saved = savedExercises.filter(function (x) { return x.category === 'sala_pesi'; });
      return '<label>Giorno di allenamento</label><select name="subtype">' +
          Object.keys(SUBTYPES).map(function (k) {
            return '<option value="' + k + '"' + (state.workoutSubtype === k ? ' selected' : '') + '>' + SUBTYPES[k] + '</option>';
          }).join('') + '</select>' +
        '<datalist id="exercise-list">' + saved.map(function (x) {
          return '<option value="' + esc(x.name) + '">' + esc(SUBTYPES[x.subtype] || '') + '</option>';
        }).join('') + '</datalist>' +
        '<div id="exercises-editor" style="margin-top:10px">' + exerciseBlockHtml(1) + '</div>' +
        '<button type="button" class="secondary small" id="add-exercise">＋ Aggiungi altro esercizio</button>' +
        '<label class="row" style="margin-top:10px"><input type="checkbox" name="saveExercise" style="width:auto;margin-right:8px"> Salva i nuovi esercizi tra i preferiti</label>';
    }
    if (cat === 'corsa') {
      return '<div class="grid-2">' +
          '<div><label>Distanza (km) *</label><input name="distanceKm" type="number" min="0" step="0.01" required inputmode="decimal" placeholder="Es. 5"></div>' +
          '<div><label>Tempo *</label><div class="row">' +
            '<input name="durationMin" type="number" min="0" step="1" required inputmode="numeric" placeholder="min">' +
            '<input name="durationSec" type="number" min="0" max="59" step="1" inputmode="numeric" placeholder="sec">' +
          '</div></div>' +
        '</div>' +
        '<p class="muted" id="pace-preview" style="margin-top:8px"></p>';
    }
    return '<label>Titolo sessione (facoltativo)</label><input name="sessionTitle" placeholder="Es. Sparring serale" autocomplete="off">' +
      '<label>Durata (minuti) *</label><input name="durationMin" type="number" min="0" step="1" required inputmode="numeric" placeholder="Es. 90">';
  }

  async function renderAllenamento() {
    const [workoutsRaw, savedExercises, templates] = await Promise.all([DB.getAll('workouts'), DB.getAll('exercises'), DB.getAll('templates')]);
    const workouts = workoutsRaw.map(U.normalizeWorkout);
    workouts.sort(function (a, b) { return (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || '')); });
    savedExercises.sort(function (a, b) { return a.name.localeCompare(b.name); });

    const weightWorkouts = workouts.filter(function (w) { return w.category === 'sala_pesi'; });
    const exerciseSessions = [];
    for (const w of weightWorkouts) {
      for (const item of U.workoutItems(w)) {
        if (!item.name) continue;
        exerciseSessions.push({
          date: w.date,
          name: item.name,
          sets: item.sets || [],
          volume: U.setsVolume(item.sets),
          maxWeight: U.setsMaxWeight(item.sets),
          rpe: w.rpe,
        });
      }
    }
    const historyExercises = Array.from(new Set(exerciseSessions.map(function (s) { return s.name; }))).sort();
    if (!state.historyExercise && historyExercises.length) state.historyExercise = historyExercises[0];

    const favItems = savedExercises.length ? savedExercises.map(function (x) {
      return '<div class="list-item"><div><strong>' + esc(x.name) + '</strong>' +
        '<div class="muted">' + esc(CATEGORIES[x.category] ? CATEGORIES[x.category].label : x.category) + (x.subtype ? ' · ' + esc(SUBTYPES[x.subtype] || x.subtype) : '') + '</div></div>' +
        '<div class="row"><button type="button" class="secondary small" data-use-exercise="' + esc(x.id) + '">Usa</button>' +
        '<button type="button" class="danger small" data-del-exercise="' + esc(x.id) + '">✕</button></div></div>';
    }).join('') : '<p class="muted">Nessun esercizio salvato. In un allenamento da sala pesi spunta "Salva esercizio tra i preferiti".</p>';

    const templateItems = templates.length ? templates.map(function (t) {
      return '<div class="list-item"><div><strong>' + esc(t.name) + '</strong>' +
        '<div class="muted">' + esc(SUBTYPES[t.subtype] || 'Sala pesi') + ' · ' + (t.items || []).length + ' esercizi</div></div>' +
        '<div class="row"><button type="button" class="secondary small" data-apply-template="' + esc(t.id) + '">Applica</button>' +
        '<button type="button" class="danger small" data-del-template="' + esc(t.id) + '">✕</button></div></div>';
    }).join('') : '<p class="muted">Nessun template salvato. Compila un allenamento e salvalo come template per il riuso rapido.</p>';

    const recent = workouts.slice(0, 20).map(function (w) {
      return '<div class="list-item"><div><div class="muted" style="font-size:0.8rem">' + esc(U.formatDateIT(w.date)) + '</div>' +
        workoutTitle(w) + workoutDetails(w) + (w.notes ? '<div class="muted">' + esc(w.notes) + '</div>' : '') + '</div>' +
        '<button class="danger small" data-del-workout="' + esc(w.id) + '">✕</button></div>';
    }).join('') || '<p class="muted">Nessun allenamento registrato.</p>';

    const historyWorkouts = exerciseSessions.filter(function (s) { return s.name === state.historyExercise; })
      .sort(function (a, b) { return a.date.localeCompare(b.date); });
    const historyPoints = historyWorkouts.map(function (s) {
      return { label: U.formatDateIT(s.date).split(' ').pop(), value: s.volume };
    });
    const historyMaxPoints = historyWorkouts.map(function (s) {
      return { label: U.formatDateIT(s.date).split(' ').pop(), value: s.maxWeight };
    });
    const historyTable = historyWorkouts.slice().reverse().map(function (s) {
      const setsText = s.sets.map(function (set, i) { return (i + 1) + '×' + set.reps + '@' + set.weight + 'kg'; }).join(' · ');
      return '<tr><td>' + esc(s.date) + '</td><td>' + esc(setsText) + '</td><td>' + s.maxWeight + ' kg</td><td>' + s.volume + ' kg</td><td>' + esc(s.rpe || '-') + '</td></tr>';
    }).join('');

    const pr = U.personalBest(historyWorkouts);
    const prHtml = pr ? '<div class="pr-banner"><span>🏆 Record personale</span><strong>' + esc(pr.maxWeight) + ' kg</strong><span class="muted">· ' + esc(U.formatDateIT(pr.date)) + '</span></div>' : '';

    const runWorkouts = workouts.filter(function (w) { return w.category === 'corsa'; })
      .sort(function (a, b) { return a.date.localeCompare(b.date); });
    const bjjWorkouts = workouts.filter(function (w) { return w.category === 'bjj'; })
      .sort(function (a, b) { return a.date.localeCompare(b.date); });
    const volumeWeeks = U.weeklyBuckets(weightWorkouts, 6, U.workoutVolume);
    const runPoints = runWorkouts.slice(-10).map(function (w) {
      return { label: U.formatDateIT(w.date).split(' ').pop(), value: U.round1(w.distanceKm) };
    });
    const bjjPoints = bjjWorkouts.slice(-10).map(function (w) {
      return { label: U.formatDateIT(w.date).split(' ').pop(), value: Math.round(w.durationMin) };
    });

    view.innerHTML = '' +
      '<h2>Allenamento</h2>' +
      '<div class="card"><h3>Nuovo allenamento</h3>' +
        '<form id="workout-form">' +
          '<label>Data</label><input name="date" type="date" value="' + U.todayStr() + '" required>' +
          '<label>Categoria</label><div class="grid-3" id="category-picker">' +
            Object.keys(CATEGORIES).map(function (c) {
              return '<button type="button" class="secondary small cat-btn' + (state.workoutCategory === c ? ' active' : '') + '" data-category="' + c + '">' + CATEGORIES[c].icon + ' ' + CATEGORIES[c].label + '</button>';
            }).join('') +
          '</div>' +
          '<div id="category-fields" style="margin-top:10px">' + categoryFieldsHtml(savedExercises) + '</div>' +
          '<label>RPE (1–10, facoltativo)</label><input name="rpe" type="number" min="1" max="10" step="0.5" inputmode="decimal">' +
          '<label>Note</label><textarea name="notes" rows="2"></textarea>' +
          '<button type="submit" style="margin-top:12px">Salva allenamento</button>' +
        '</form>' +
      '</div>' +
      '<div class="card"><h3>Template allenamenti</h3>' +
        '<div class="row" style="margin-bottom:10px"><input id="template-name" placeholder="Nome template (es. Spinta A)" style="flex:1">' +
        '<button type="button" class="secondary small" id="save-template-btn">Salva attuale</button></div>' +
        templateItems +
      '</div>' +
      '<div class="card"><h3>Andamento</h3>' +
        '<h4 class="muted">Sala pesi · volume settimanale (kg)</h4>' + barChart(volumeWeeks, null, 'Volume settimanale sala pesi') +
        '<h4 class="muted" style="margin-top:14px">Corsa · distanza per uscita (km)</h4>' + lineChart(runPoints, 'Distanza per uscita') +
        '<h4 class="muted" style="margin-top:14px">BJJ · durata per sessione (min)</h4>' + barChart(bjjPoints, null, 'Durata sessioni BJJ') +
      '</div>' +
      '<div class="card"><h3>Storico per esercizio (sala pesi)</h3>' +
        (historyExercises.length ?
          prHtml +
          '<select id="history-exercise">' + historyExercises.map(function (e) {
            return '<option value="' + esc(e) + '"' + (e === state.historyExercise ? ' selected' : '') + '>' + esc(e) + '</option>';
          }).join('') + '</select>' +
          '<div style="margin-top:10px">' + lineChart(historyPoints, 'Volume per sessione') + '</div>' +
          '<h4 class="muted" style="margin-top:14px">Peso massimo per sessione (kg)</h4>' + lineChart(historyMaxPoints, 'Peso massimo') +
          '<table style="margin-top:10px"><tr><th>Data</th><th>Serie</th><th>Max</th><th>Volume</th><th>RPE</th></tr>' + historyTable + '</table>'
          : '<p class="muted">Registra un allenamento da sala pesi per vedere lo storico.</p>') +
      '</div>' +
      '<div class="card"><h3>Esercizi preferiti</h3>' + favItems + '</div>' +
      '<div class="card"><h3>Registrati recentemente</h3>' + recent + '</div>';

    const form = view.querySelector('#workout-form');

    function collectExerciseItems() {
      const items = [];
      view.querySelectorAll('#exercises-editor [data-ex-block]').forEach(function (block) {
        const name = block.querySelector('[data-ex-name]').value.trim();
        const sets = Array.from(block.querySelectorAll('.set-row')).map(function (row) {
          return {
            reps: U.num(row.querySelector('[data-set-reps]').value),
            weight: U.num(row.querySelector('[data-set-weight]').value),
          };
        }).filter(function (s) { return s.reps > 0; });
        if (name && sets.length) items.push({ name: name, sets: sets });
      });
      return items;
    }

    function renumberExerciseBlocks() {
      const editor = view.querySelector('#exercises-editor');
      if (!editor) return;
      editor.querySelectorAll('[data-ex-block]').forEach(function (block, i) {
        const label = block.querySelector('label');
        if (label) label.textContent = 'Esercizio ' + (i + 1);
      });
    }

    function renumberSets(block) {
      block.querySelectorAll('.sets-editor .set-row').forEach(function (row, i) {
        const label = row.querySelector('label');
        if (label) label.textContent = 'Serie ' + (i + 1) + ' — rep';
      });
    }

    function bindCategoryFields() {
      const subtypeSel = form.querySelector('[name="subtype"]');
      if (subtypeSel) {
        subtypeSel.addEventListener('change', function () { state.workoutSubtype = subtypeSel.value; });
      }
      const editor = view.querySelector('#exercises-editor');
      if (!editor) return;
      editor.addEventListener('click', function (e) {
        const block = e.target.closest('[data-ex-block]');
        if (e.target.hasAttribute('data-add-set') && block) {
          block.querySelector('.sets-editor').insertAdjacentHTML('beforeend', setsEditorHtml(1));
          renumberSets(block);
        }
        if (e.target.hasAttribute('data-remove-set') && block) {
          e.target.closest('.set-row').remove();
          renumberSets(block);
        }
        if (e.target.hasAttribute('data-remove-exercise') && block) {
          if (editor.querySelectorAll('[data-ex-block]').length <= 1) {
            notify('Deve esserci almeno un esercizio.', 'error');
            return;
          }
          block.remove();
          renumberExerciseBlocks();
        }
      });
      const addExercise = view.querySelector('#add-exercise');
      if (addExercise) {
        addExercise.addEventListener('click', function () {
          editor.insertAdjacentHTML('beforeend', exerciseBlockHtml(editor.querySelectorAll('[data-ex-block]').length + 1));
          renumberExerciseBlocks();
        });
      }
    }
    bindCategoryFields();

    view.querySelectorAll('[data-category]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.workoutCategory = btn.dataset.category;
        view.querySelectorAll('[data-category]').forEach(function (b) {
          b.classList.toggle('active', b.dataset.category === state.workoutCategory);
        });
        view.querySelector('#category-fields').innerHTML = categoryFieldsHtml(savedExercises);
        bindCategoryFields();
      });
    });

    form.addEventListener('input', function () {
      if (state.workoutCategory !== 'corsa') return;
      const preview = view.querySelector('#pace-preview');
      if (!preview) return;
      const km = U.num(form.distanceKm.value);
      const min = U.num(form.durationMin.value) + U.num(form.durationSec.value) / 60;
      const pace = U.calcPace(km, min);
      preview.textContent = pace ? 'Ritmo: ' + U.formatPace(pace) + ' /km' : '';
    });

    const historySel = view.querySelector('#history-exercise');
    if (historySel) {
      historySel.addEventListener('change', function (e) {
        state.historyExercise = e.target.value;
        renderAllenamento();
      });
    }
    view.querySelectorAll('[data-del-workout]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (confirm('Eliminare questo allenamento?')) {
          await DB.del('workouts', btn.dataset.delWorkout);
          renderAllenamento();
        }
      });
    });
    view.querySelectorAll('[data-use-exercise]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const x = savedExercises.find(function (it) { return it.id === btn.dataset.useExercise; });
        if (!x) return;
        state.workoutCategory = x.category;
        if (x.subtype) state.workoutSubtype = x.subtype;
        renderAllenamento().then(function () {
          const f = view.querySelector('#workout-form');
          const nameInput = view.querySelector('#exercises-editor [data-ex-name]');
          if (nameInput) nameInput.value = x.name;
          if (f && f.subtype && x.subtype) f.subtype.value = x.subtype;
          if (f) f.scrollIntoView({ behavior: 'smooth' });
        });
      });
    });
    view.querySelectorAll('[data-del-exercise]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (confirm('Eliminare questo esercizio dai preferiti?')) {
          await DB.del('exercises', btn.dataset.delExercise);
          renderAllenamento();
        }
      });
    });

    view.querySelector('#save-template-btn').addEventListener('click', async function () {
      const nameInput = view.querySelector('#template-name');
      const name = nameInput.value.trim();
      if (state.workoutCategory !== 'sala_pesi') { notify('Passa a Sala pesi per salvare un template.', 'error'); return; }
      if (!name) { notify('Inserisci un nome per il template.', 'error'); return; }
      const items = collectExerciseItems();
      if (!items.length) { notify('Compila almeno un esercizio nel form.', 'error'); return; }
      await DB.put('templates', { id: DB.uid(), name: name, subtype: form.subtype.value, items: items, createdAt: new Date().toISOString() });
      nameInput.value = '';
      renderAllenamento();
      notify('Template salvato.');
    });
    view.querySelectorAll('[data-apply-template]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const t = templates.find(function (it) { return it.id === btn.dataset.applyTemplate; });
        if (!t) return;
        state.workoutCategory = 'sala_pesi';
        if (t.subtype) state.workoutSubtype = t.subtype;
        renderAllenamento().then(function () {
          const editor = view.querySelector('#exercises-editor');
          if (editor) {
            editor.innerHTML = (t.items || []).map(function (item, i) { return exerciseBlockHtml(i + 1, item); }).join('');
          }
          const f = view.querySelector('#workout-form');
          if (f) f.scrollIntoView({ behavior: 'smooth' });
          notify('Template "' + t.name + '" applicato.');
        });
      });
    });
    view.querySelectorAll('[data-del-template]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (confirm('Eliminare questo template?')) {
          await DB.del('templates', btn.dataset.delTemplate);
          renderAllenamento();
        }
      });
    });

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      const category = state.workoutCategory;
      const w = {
        id: DB.uid(),
        date: form.date.value,
        category: category,
        subtype: null,
        exercise: '',
        sets: [],
        distanceKm: null,
        durationMin: null,
        rpe: form.rpe.value ? U.num(form.rpe.value) : null,
        notes: form.notes.value.trim(),
        createdAt: new Date().toISOString(),
      };
      const newPrMessages = [];
      if (category === 'sala_pesi') {
        const items = collectExerciseItems();
        if (!items.length) { notify('Inserisci almeno un esercizio con almeno una serie.', 'error'); return; }
        w.subtype = form.subtype.value;
        w.exercises = items;
        const previousBest = {};
        for (const ow of workouts) {
          if (ow.category !== 'sala_pesi') continue;
          for (const it of U.workoutItems(ow)) {
            if (!it.name) continue;
            previousBest[it.name] = Math.max(previousBest[it.name] || 0, U.setsMaxWeight(it.sets));
          }
        }
        for (const item of items) {
          const mw = U.setsMaxWeight(item.sets);
          if (mw > (previousBest[item.name] || 0)) newPrMessages.push(item.name + ' (' + mw + ' kg)');
        }
        if (form.saveExercise && form.saveExercise.checked) {
          const known = savedExercises.map(function (x) { return x.name.toLowerCase(); });
          for (const item of items) {
            if (known.indexOf(item.name.toLowerCase()) === -1) {
              await DB.put('exercises', { id: DB.uid(), name: item.name, category: 'sala_pesi', subtype: w.subtype });
              known.push(item.name.toLowerCase());
            }
          }
        }
      } else if (category === 'corsa') {
        w.distanceKm = U.num(form.distanceKm.value);
        w.durationMin = U.num(form.durationMin.value) + U.num(form.durationSec.value) / 60;
        if (w.distanceKm <= 0 || w.durationMin <= 0) { notify('Inserisci distanza e tempo validi.', 'error'); return; }
      } else {
        w.durationMin = U.num(form.durationMin.value);
        w.exercise = form.sessionTitle ? form.sessionTitle.value.trim() : '';
        if (w.durationMin <= 0) { notify('Inserisci la durata della sessione.', 'error'); return; }
      }
      await DB.put('workouts', w);
      state.setCount = 3;
      renderAllenamento();
      notify('Allenamento salvato.' + (newPrMessages.length ? ' 🏆 Nuovo record: ' + newPrMessages.join(', ') : ''));
    });
  }

  async function renderImpostazioni() {
    const targets = await loadTargets();
    function targetFields(prefix, t) {
      return '<div class="grid-3">' +
        '<div><label>Calorie (kcal)</label><input name="' + prefix + '_calories" type="number" min="0" step="1" value="' + esc(t.calories) + '"></div>' +
        '<div><label>Proteine (g)</label><input name="' + prefix + '_protein" type="number" min="0" step="1" value="' + esc(t.protein) + '"></div>' +
        '<div><label>Carbo (g)</label><input name="' + prefix + '_carbs" type="number" min="0" step="1" value="' + esc(t.carbs) + '"></div>' +
        '<div><label>Grassi (g)</label><input name="' + prefix + '_fat" type="number" min="0" step="1" value="' + esc(t.fat) + '"></div>' +
        '<div><label>Fibre (g)</label><input name="' + prefix + '_fiber" type="number" min="0" step="1" value="' + esc(t.fiber) + '"></div>' +
        '</div>';
    }
    view.innerHTML = '' +
      '<h2>Impostazioni</h2>' +
      '<div class="card"><h3>Target nutrizionali giornalieri</h3>' +
        '<form id="target-form">' +
          '<p class="muted">Giorno allenamento</p>' + targetFields('allen', targets.allenamento) +
          '<p class="muted" style="margin-top:12px">Giorno riposo</p>' + targetFields('rip', targets.riposo) +
          '<button type="submit" style="margin-top:12px">Salva target</button>' +
        '</form>' +
      '</div>' +
      '<div class="card"><h3>Aspetto</h3>' +
        '<label>Tema</label><select id="theme-select">' +
          '<option value="dark">Scuro</option><option value="light">Chiaro</option>' +
        '</select>' +
      '</div>' +
      '<div class="card"><h3>Backup dei dati</h3>' +
        '<p class="muted">I dati sono salvati solo su questo dispositivo. Esporta regolarmente un backup.</p>' +
        '<div class="row wrap" style="margin-top:8px">' +
          '<button id="export-btn" class="secondary">Esporta JSON</button>' +
          '<label style="margin:0"><input type="file" id="import-file" accept="application/json" style="display:none"></label>' +
          '<button id="import-btn" class="secondary">Importa JSON</button>' +
        '</div>' +
        '<label>Modalità import</label><select id="import-mode"><option value="merge">Unione (non sovrascrive)</option><option value="replace">Sostituisci tutto</option></select>' +
      '</div>' +
      '<div class="card"><h3>Esporta CSV</h3>' +
        '<label>Dato da esportare</label><select id="csv-type">' +
          '<option value="meals">Pasti</option><option value="workouts">Allenamenti</option><option value="weights">Pesi</option>' +
        '</select>' +
        '<button type="button" id="csv-export-btn" class="secondary" style="margin-top:10px">Esporta CSV</button>' +
      '</div>' +
      '<div class="card"><h3>Installazione su iPhone</h3>' +
        '<p class="muted">Apri questo sito in Safari → Pulsante Condividi → “Aggiungi a Home”. L’app funzionerà anche offline.</p>' +
      '</div>';

    view.querySelector('#target-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const f = e.target;
      await DB.saveTargets({
        allenamento: {
          calories: U.num(f.allen_calories.value), protein: U.num(f.allen_protein.value), carbs: U.num(f.allen_carbs.value),
          fat: U.num(f.allen_fat.value), fiber: U.num(f.allen_fiber.value),
        },
        riposo: {
          calories: U.num(f.rip_calories.value), protein: U.num(f.rip_protein.value), carbs: U.num(f.rip_carbs.value),
          fat: U.num(f.rip_fat.value), fiber: U.num(f.rip_fiber.value),
        },
      });
      notify('Target salvati.');
    });

    const themeSel = view.querySelector('#theme-select');
    themeSel.value = localStorage.getItem('fit-traker-theme') || 'dark';
    themeSel.addEventListener('change', function () {
      localStorage.setItem('fit-traker-theme', themeSel.value);
      document.documentElement.setAttribute('data-theme', themeSel.value);
    });

    view.querySelector('#export-btn').addEventListener('click', async function () {
      const data = await DB.exportAll();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'fit-traker-backup-' + U.todayStr() + '.json';
      a.click();
      URL.revokeObjectURL(a.href);
      await DB.put('settings', { key: 'lastBackupAt', value: U.todayStr() });
      notify('Backup esportato.');
    });

    view.querySelector('#import-btn').addEventListener('click', function () {
      view.querySelector('#import-file').click();
    });
    view.querySelector('#import-file').addEventListener('change', async function (e) {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        const mode = view.querySelector('#import-mode').value;
        if (mode === 'replace' && !confirm('Sostituire TUTTI i dati locali con il backup?')) return;
        await DB.importAll(data, mode);
        notify('Import completato.');
      } catch (err) {
        notify('Import fallito: ' + err.message, 'error');
      }
      e.target.value = '';
    });

    view.querySelector('#csv-export-btn').addEventListener('click', async function () {
      const type = view.querySelector('#csv-type').value;
      let headers, rows, filename;
      if (type === 'workouts') {
        const ws = (await DB.getAll('workouts')).map(U.normalizeWorkout);
        ws.sort(function (a, b) { return a.date.localeCompare(b.date); });
        headers = ['data', 'categoria', 'sottotipo', 'esercizi', 'serie', 'volume_kg', 'rpe', 'note'];
        rows = ws.map(function (w) {
          const items = U.workoutItems(w);
          return [w.date, w.category, w.subtype || '',
            items.map(function (i) { return i.name; }).join('; '),
            items.map(function (i) { return (i.sets || []).map(function (s) { return s.reps + 'x' + s.weight; }).join(','); }).join(' | '),
            U.workoutVolume(w), w.rpe || '', w.notes || ''];
        });
        filename = 'fit-traker-allenamenti';
      } else if (type === 'weights') {
        const ws = await DB.getAll('weights');
        ws.sort(function (a, b) { return a.date.localeCompare(b.date); });
        headers = ['data', 'peso_kg'];
        rows = ws.map(function (w) { return [w.date, w.value]; });
        filename = 'fit-traker-pesi';
      } else {
        const ms = await DB.getAll('meals');
        ms.sort(function (a, b) { return a.date.localeCompare(b.date); });
        headers = ['data', 'alimento', 'grammi', 'calorie', 'proteine', 'carboidrati', 'grassi', 'fibre'];
        rows = ms.map(function (m) { return [m.date, m.name, m.grams, m.calories, m.protein, m.carbs, m.fat, m.fiber]; });
        filename = 'fit-traker-pasti';
      }
      const blob = new Blob(['\uFEFF' + U.toCsv(headers, rows)], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename + '-' + U.todayStr() + '.csv';
      a.click();
      URL.revokeObjectURL(a.href);
      notify('CSV esportato.');
    });
  }

  const routes = {
    oggi: renderOggi,
    cibo: renderCibo,
    allenamento: renderAllenamento,
    impostazioni: renderImpostazioni,
  };

  function router() {
    const name = location.hash.replace('#/', '') || 'oggi';
    const render = routes[name] || renderOggi;
    document.querySelectorAll('#tab-bar a').forEach(function (a) {
      a.classList.toggle('active', a.dataset.tab === name);
    });
    Promise.resolve(render()).catch(function (err) {
      view.innerHTML = '<div class="notice error">Errore: ' + esc(err.message) + '</div>';
    });
  }

  window.addEventListener('hashchange', router);
  router();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () { /* offline non disponibile */ });
    });
  }
})();
