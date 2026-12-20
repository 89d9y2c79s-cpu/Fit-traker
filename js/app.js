(function () {
  'use strict';

  const U = self.FitUtils;
  const DB = self.FitDB;
  const view = document.getElementById('view');

  const state = {
    foodDate: U.todayStr(),
    historyExercise: '',
    setCount: 3,
  };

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

  function macroBar(label, value, target, unit) {
    const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0;
    const over = target > 0 && value > target;
    return '' +
      '<div class="row between"><span>' + esc(label) + '</span>' +
      '<span class="muted">' + esc(value) + ' / ' + esc(target) + ' ' + esc(unit) + '</span></div>' +
      '<div class="bar' + (over ? ' over' : '') + '"><div style="width:' + pct + '%"></div></div>';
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

  function lineChart(points, valueLabel) {
    if (!points.length) return '<p class="muted">Nessun dato disponibile.</p>';
    const W = 600, H = 220, PL = 44, PR = 12, PT = 16, PB = 34;
    const values = points.map(function (p) { return p.value; });
    let min = Math.min.apply(null, values);
    let max = Math.max.apply(null, values);
    if (min === max) { min = Math.max(0, min - 1); max = max + 1; }
    const range = max - min || 1;
    const innerW = W - PL - PR;
    const innerH = H - PT - PB;
    function x(i) { return PL + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW); }
    function y(v) { return PT + innerH - ((v - min) / range) * innerH; }
    const coords = points.map(function (p, i) { return x(i).toFixed(1) + ',' + y(p.value).toFixed(1); }).join(' ');
    const dots = points.map(function (p, i) {
      return '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(p.value).toFixed(1) + '" r="4" fill="#22c55e"></circle>' +
        '<text x="' + x(i).toFixed(1) + '" y="' + (H - 12) + '" fill="#94a3b8" font-size="11" text-anchor="middle">' + esc(p.label) + '</text>' +
        '<text x="' + x(i).toFixed(1) + '" y="' + (y(p.value) - 9).toFixed(1) + '" fill="#e2e8f0" font-size="11" text-anchor="middle">' + esc(p.value) + '</text>';
    }).join('');
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(valueLabel) + '">' +
      '<line x1="' + PL + '" y1="' + y(min) + '" x2="' + (W - PR) + '" y2="' + y(min) + '" stroke="#334155" stroke-width="1"/>' +
      '<line x1="' + PL + '" y1="' + y(max) + '" x2="' + (W - PR) + '" y2="' + y(max) + '" stroke="#334155" stroke-width="1"/>' +
      '<text x="4" y="' + (y(max) + 4) + '" fill="#94a3b8" font-size="11">' + esc(Math.round(max)) + '</text>' +
      '<text x="4" y="' + (y(min) + 4) + '" fill="#94a3b8" font-size="11">' + esc(Math.round(min)) + '</text>' +
      '<polyline points="' + coords + '" fill="none" stroke="#22c55e" stroke-width="2"/>' + dots + '</svg>';
  }

  function barChart7(days, target) {
    const W = 600, H = 180, PL = 40, PR = 10, PT = 14, PB = 30;
    const max = Math.max(target || 0, Math.max.apply(null, days.map(function (d) { return d.value; })) || 1) * 1.1;
    const innerW = W - PL - PR;
    const innerH = H - PT - PB;
    const slot = innerW / days.length;
    const bars = days.map(function (d, i) {
      const h = max > 0 ? (d.value / max) * innerH : 0;
      const x = PL + i * slot + slot * 0.15;
      const color = target && d.value > target ? '#ef4444' : '#22c55e';
      return '<rect x="' + x.toFixed(1) + '" y="' + (PT + innerH - h).toFixed(1) + '" width="' + (slot * 0.7).toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3" fill="' + color + '"/>' +
        '<text x="' + (x + slot * 0.35).toFixed(1) + '" y="' + (H - 10) + '" fill="#94a3b8" font-size="11" text-anchor="middle">' + esc(d.label) + '</text>';
    }).join('');
    const targetLine = target ? '<line x1="' + PL + '" y1="' + (PT + innerH - (target / max) * innerH).toFixed(1) + '" x2="' + (W - PR) + '" y2="' + (PT + innerH - (target / max) * innerH).toFixed(1) + '" stroke="#e2e8f0" stroke-dasharray="5,4" stroke-width="1"/>' : '';
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Calorie ultimi 7 giorni">' + targetLine + bars + '</svg>';
  }

  async function renderOggi() {
    const today = U.todayStr();
    const [meals, workouts, targets, pref] = await Promise.all([
      DB.getByIndex('meals', 'date', today),
      DB.getByIndex('workouts', 'date', today),
      loadTargets(),
      loadDayTypePref(),
    ]);
    const dayType = U.resolveDayType(pref, workouts.length > 0);
    const target = targets[dayType];
    const totals = U.sumMeals(meals);

    const dates = U.lastNDates(7);
    const allMeals = await Promise.all(dates.map(function (d) { return DB.getByIndex('meals', 'date', d); }));
    const week = dates.map(function (d, i) {
      return { label: U.formatDateIT(d).split(' ').pop(), value: U.sumMeals(allMeals[i]).calories };
    });

    let workoutHtml = '<p class="muted">Nessun allenamento registrato oggi.</p>';
    if (workouts.length) {
      workoutHtml = workouts.map(function (w) {
        return '<div class="list-item"><div><strong>' + esc(w.exercise) + '</strong> <span class="muted">' + esc(w.type) + '</span>' +
          '<div class="muted">' + w.sets.length + ' serie · ' + U.workoutTotalReps(w) + ' rep · ' + U.maxWeight(w) + ' kg max · RPE ' + esc(w.rpe || '-') + '</div></div>' +
          '<span class="accent">' + U.workoutVolume(w) + ' kg</span></div>';
      }).join('');
    }

    view.innerHTML = '' +
      '<h2>' + esc(U.formatDateIT(today)) + '</h2>' +
      '<div class="card"><h3>Macronutrienti oggi · target ' + (dayType === 'allenamento' ? 'Allenamento' : 'Riposo') + '</h3>' +
        dayTypeSelectHtml(pref) +
        '<div style="height:10px"></div>' +
        macroBar('Calorie', totals.calories, target.calories, 'kcal') +
        macroBar('Proteine', totals.protein, target.protein, 'g') +
        macroBar('Carboidrati', totals.carbs, target.carbs, 'g') +
        macroBar('Grassi', totals.fat, target.fat, 'g') +
      '</div>' +
      '<div class="card"><h3>Allenamento di oggi</h3>' + workoutHtml + '</div>' +
      '<div class="card"><h3>Calorie ultimi 7 giorni</h3>' + barChart7(week, target.calories) +
        '<p class="muted">Linea tratteggiata = target giornaliero.</p></div>' +
      '<div class="row wrap"><a href="#/cibo"><button>＋ Pasto</button></a> <a href="#/allenamento"><button class="secondary">＋ Allenamento</button></a></div>';
    bindDayTypeSelect();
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

  function setsEditorHtml(count) {
    let rows = '';
    for (let i = 0; i < count; i++) {
      rows += '<div class="set-row">' +
        '<div><label>Serie ' + (i + 1) + ' — rep</label><input data-set-reps type="number" min="0" step="1" value="10" inputmode="numeric"></div>' +
        '<div><label>Peso (kg)</label><input data-set-weight type="number" min="0" step="0.5" value="0" inputmode="decimal"></div>' +
        '<button type="button" class="danger small" data-remove-set>✕</button></div>';
    }
    return rows;
  }

  async function renderAllenamento() {
    const workouts = await DB.getAll('workouts');
    workouts.sort(function (a, b) { return (b.date + b.createdAt).localeCompare(a.date + a.createdAt); });
    const exercises = Array.from(new Set(workouts.map(function (w) { return w.exercise; }))).sort();
    if (!state.historyExercise && exercises.length) state.historyExercise = exercises[0];

    const recent = workouts.slice(0, 20).map(function (w) {
      const setsText = w.sets.map(function (s, i) { return (i + 1) + '×' + s.reps + ' @' + s.weight + 'kg'; }).join(', ');
      return '<div class="list-item"><div><strong>' + esc(U.formatDateIT(w.date)) + ' — ' + esc(w.exercise) + '</strong>' +
        '<div class="muted">' + esc(setsText) + (w.rpe ? ' · RPE ' + esc(w.rpe) : '') + (w.notes ? '<br>' + esc(w.notes) : '') + '</div></div>' +
        '<div style="text-align:right"><span class="accent">' + U.workoutVolume(w) + ' kg</span>' +
        '<div><button class="danger small" data-del-workout="' + esc(w.id) + '">✕</button></div></div></div>';
    }).join('') || '<p class="muted">Nessun allenamento registrato.</p>';

    const historyWorkouts = workouts.filter(function (w) { return w.exercise === state.historyExercise; })
      .sort(function (a, b) { return a.date.localeCompare(b.date); });
    const historyPoints = historyWorkouts.map(function (w) {
      return { label: U.formatDateIT(w.date).split(' ').pop(), value: U.workoutVolume(w) };
    });
    const historyTable = historyWorkouts.slice().reverse().map(function (w) {
      const setsText = w.sets.map(function (s, i) { return (i + 1) + '×' + s.reps + '@' + s.weight + 'kg'; }).join(' · ');
      return '<tr><td>' + esc(w.date) + '</td><td>' + esc(setsText) + '</td><td>' + U.maxWeight(w) + ' kg</td><td>' + U.workoutVolume(w) + ' kg</td><td>' + esc(w.rpe || '-') + '</td></tr>';
    }).join('');

    view.innerHTML = '' +
      '<h2>Allenamento</h2>' +
      '<div class="card"><h3>Nuovo allenamento</h3>' +
        '<form id="workout-form">' +
          '<div class="grid-2">' +
            '<div><label>Data</label><input name="date" type="date" value="' + U.todayStr() + '" required></div>' +
            '<div><label>Tipo</label><select name="type"><option value="Forza">Forza</option><option value="Cardio">Cardio</option><option value="Altro">Altro</option></select></div>' +
          '</div>' +
          '<label>Esercizio / attività *</label><input name="exercise" required list="exercise-list" placeholder="Es. Panca piana">' +
          '<datalist id="exercise-list">' + exercises.map(function (e) { return '<option value="' + esc(e) + '">'; }).join('') + '</datalist>' +
          '<label>Serie</label><div id="sets-editor">' + setsEditorHtml(state.setCount) + '</div>' +
          '<button type="button" class="secondary small" id="add-set">＋ Aggiungi serie</button>' +
          '<div class="grid-2" style="margin-top:10px">' +
            '<div><label>RPE (1–10)</label><input name="rpe" type="number" min="1" max="10" step="0.5" inputmode="decimal"></div>' +
          '</div>' +
          '<label>Note</label><textarea name="notes" rows="2"></textarea>' +
          '<button type="submit" style="margin-top:12px">Salva allenamento</button>' +
        '</form>' +
      '</div>' +
      '<div class="card"><h3>Storico per esercizio</h3>' +
        '<select id="history-exercise">' + exercises.map(function (e) {
          return '<option value="' + esc(e) + '"' + (e === state.historyExercise ? ' selected' : '') + '>' + esc(e) + '</option>';
        }).join('') + '</select>' +
        (exercises.length ? '<div style="margin-top:10px">' + lineChart(historyPoints, 'Volume per sessione (kg)') + '</div>' +
          '<table style="margin-top:10px"><tr><th>Data</th><th>Serie</th><th>Max</th><th>Volume</th><th>RPE</th></tr>' + historyTable + '</table>'
          : '<p class="muted">Registra un allenamento per vedere lo storico.</p>') +
      '</div>' +
      '<div class="card"><h3>Registrati recentemente</h3>' + recent + '</div>';

    view.querySelector('#add-set').addEventListener('click', function () {
      state.setCount += 1;
      view.querySelector('#sets-editor').insertAdjacentHTML('beforeend', setsEditorHtml(1).replace('Serie 1', 'Serie ' + state.setCount));
    });
    view.querySelector('#sets-editor').addEventListener('click', function (e) {
      if (e.target.hasAttribute('data-remove-set')) {
        e.target.closest('.set-row').remove();
      }
    });
    view.querySelector('#history-exercise').addEventListener('change', function (e) {
      state.historyExercise = e.target.value;
      renderAllenamento();
    });
    view.querySelectorAll('[data-del-workout]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (confirm('Eliminare questo allenamento?')) {
          await DB.del('workouts', btn.dataset.delWorkout);
          renderAllenamento();
        }
      });
    });
    view.querySelector('#workout-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const form = e.target;
      const sets = Array.from(view.querySelectorAll('#sets-editor .set-row')).map(function (row) {
        return {
          reps: U.num(row.querySelector('[data-set-reps]').value),
          weight: U.num(row.querySelector('[data-set-weight]').value),
        };
      }).filter(function (s) { return s.reps > 0; });
      if (!sets.length) { notify('Aggiungi almeno una serie con ripetizioni.', 'error'); return; }
      const exercise = form.exercise.value.trim();
      if (!exercise) return;
      await DB.put('workouts', {
        id: DB.uid(),
        date: form.date.value,
        type: form.type.value,
        exercise: exercise,
        sets: sets,
        rpe: form.rpe.value ? U.num(form.rpe.value) : null,
        notes: form.notes.value.trim(),
        createdAt: new Date().toISOString(),
      });
      state.setCount = 3;
      renderAllenamento();
      notify('Allenamento salvato.');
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
      '<div class="card"><h3>Backup dei dati</h3>' +
        '<p class="muted">I dati sono salvati solo su questo dispositivo. Esporta regolarmente un backup.</p>' +
        '<div class="row wrap" style="margin-top:8px">' +
          '<button id="export-btn" class="secondary">Esporta JSON</button>' +
          '<label style="margin:0"><input type="file" id="import-file" accept="application/json" style="display:none"></label>' +
          '<button id="import-btn" class="secondary">Importa JSON</button>' +
        '</div>' +
        '<label>Modalità import</label><select id="import-mode"><option value="merge">Unione (non sovrascrive)</option><option value="replace">Sostituisci tutto</option></select>' +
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

    view.querySelector('#export-btn').addEventListener('click', async function () {
      const data = await DB.exportAll();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'fit-traker-backup-' + U.todayStr() + '.json';
      a.click();
      URL.revokeObjectURL(a.href);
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
