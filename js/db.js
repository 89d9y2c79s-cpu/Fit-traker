(function (root) {
  'use strict';

  const DB_NAME = 'fit-traker';
  const DB_VERSION = 4;
  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (event) {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('meals')) {
          const meals = db.createObjectStore('meals', { keyPath: 'id' });
          meals.createIndex('date', 'date', { unique: false });
        }
        if (!db.objectStoreNames.contains('foods')) {
          const foods = db.createObjectStore('foods', { keyPath: 'id' });
          foods.createIndex('name', 'name', { unique: false });
        }
        if (!db.objectStoreNames.contains('workouts')) {
          const workouts = db.createObjectStore('workouts', { keyPath: 'id' });
          workouts.createIndex('date', 'date', { unique: false });
          workouts.createIndex('exercise', 'exercise', { unique: false });
        }
        if (!db.objectStoreNames.contains('exercises')) {
          const exercises = db.createObjectStore('exercises', { keyPath: 'id' });
          exercises.createIndex('name', 'name', { unique: false });
        }
        if (!db.objectStoreNames.contains('weights')) {
          const weights = db.createObjectStore('weights', { keyPath: 'id' });
          weights.createIndex('date', 'date', { unique: false });
        }
        if (!db.objectStoreNames.contains('templates')) {
          db.createObjectStore('templates', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    return dbPromise;
  }

  function tx(storeName, mode, fn) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        const transaction = db.transaction(storeName, mode);
        const store = transaction.objectStore(storeName);
        const result = fn(store);
        transaction.oncomplete = function () { resolve(result && result.result !== undefined ? result.result : result); };
        transaction.onerror = function () { reject(transaction.error); };
        transaction.onabort = function () { reject(transaction.error); };
      });
    });
  }

  function reqToPromise(req) {
    return new Promise(function (resolve, reject) {
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function getAll(storeName) {
    return openDB().then(function (db) {
      return reqToPromise(db.transaction(storeName, 'readonly').objectStore(storeName).getAll());
    });
  }

  function getByIndex(storeName, indexName, value) {
    return openDB().then(function (db) {
      const index = db.transaction(storeName, 'readonly').objectStore(storeName).index(indexName);
      return reqToPromise(index.getAll(value));
    });
  }

  function put(storeName, value) {
    return openDB().then(function (db) {
      return reqToPromise(db.transaction(storeName, 'readwrite').objectStore(storeName).put(value));
    });
  }

  function del(storeName, id) {
    return openDB().then(function (db) {
      return reqToPromise(db.transaction(storeName, 'readwrite').objectStore(storeName).delete(id));
    });
  }

  function clearStore(storeName) {
    return openDB().then(function (db) {
      return reqToPromise(db.transaction(storeName, 'readwrite').objectStore(storeName).clear());
    });
  }

  function uid() {
    if (self.crypto && self.crypto.randomUUID) return self.crypto.randomUUID();
    return 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
  }

  async function getTargets() {
    const row = await get('settings', 'targets');
    return row ? row.value : null;
  }

  async function saveTargets(targets) {
    await put('settings', { key: 'targets', value: targets });
  }

  function get(storeName, key) {
    return openDB().then(function (db) {
      return reqToPromise(db.transaction(storeName, 'readonly').objectStore(storeName).get(key));
    });
  }

  async function exportAll() {
    const [meals, foods, workouts, exercises, weights, templates, targets, prefRow] = await Promise.all([
      getAll('meals'),
      getAll('foods'),
      getAll('workouts'),
      getAll('exercises'),
      getAll('weights'),
      getAll('templates'),
      getTargets(),
      get('settings', 'dayTypePref'),
    ]);
    return {
      app: 'fit-traker',
      version: 3,
      exportedAt: new Date().toISOString(),
      meals: meals,
      foods: foods,
      workouts: workouts,
      exercises: exercises,
      weights: weights,
      templates: templates,
      targets: targets,
      dayTypePref: prefRow ? prefRow.value : 'auto',
    };
  }

  async function importAll(data, mode) {
    if (!data || data.app !== 'fit-traker') throw new Error('File non valido: non è un export di Fit-traker');
    if (mode === 'replace') {
      await Promise.all([clearStore('meals'), clearStore('foods'), clearStore('workouts'), clearStore('exercises'), clearStore('weights'), clearStore('templates')]);
    }
    for (const m of data.meals || []) await put('meals', m);
    for (const f of data.foods || []) await put('foods', f);
    for (const w of data.workouts || []) await put('workouts', w);
    for (const x of data.exercises || []) await put('exercises', x);
    for (const wt of data.weights || []) await put('weights', wt);
    for (const t of data.templates || []) await put('templates', t);
    if (data.targets) {
      await saveTargets(data.targets);
    } else if (data.dailyTarget) {
      await saveTargets({ allenamento: data.dailyTarget, riposo: data.dailyTarget });
    }
    if (data.dayTypePref) await put('settings', { key: 'dayTypePref', value: data.dayTypePref });
  }

  root.FitDB = {
    getAll: getAll,
    getByIndex: getByIndex,
    get: get,
    put: put,
    del: del,
    uid: uid,
    getTargets: getTargets,
    saveTargets: saveTargets,
    exportAll: exportAll,
    importAll: importAll,
  };
})(typeof self !== 'undefined' ? self : this);
