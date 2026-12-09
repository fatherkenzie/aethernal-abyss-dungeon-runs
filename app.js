/* Explore the Abyss – raid sign-up board. Plain JavaScript, no build step. */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- */
  /* Settings and lookups                                               */
  /* ---------------------------------------------------------------- */

  const CFG = window.BOARD_CONFIG || {};
  const isDemo = !CFG.apiUrl;
  const settings = {
    timeZone: CFG.timeZone || 'Europe/Berlin',
    startTime: CFG.startTime || '20:00',
    raids: cleanRaids(CFG.raids),
  };
  const CLASSES = (CFG.classes || []).map(function (c) {
    return Object.assign({}, c, { specs: c.specs.map(function (s) { return { name: s[0], role: s[1] }; }) });
  });
  const ROLES = ['tank', 'healer', 'melee', 'ranged'];
  const ROLE_LABEL = { tank: 'Tank', healer: 'Healer', melee: 'Melee DPS', ranged: 'Ranged DPS' };
  const ROLE_TITLE = { tank: 'Tanks', healer: 'Healers', melee: 'Melee DPS', ranged: 'Ranged DPS' };
  const ROLE_ICON = { tank: 'i-tank', healer: 'i-healer', melee: 'i-melee', ranged: 'i-ranged' };
  const SLOT_WORD = { tank: 'tank', healer: 'healer', dps: 'DPS' };
  // In the order people pick them. "Going" means in the raid: in, or in but late.
  const STATUSES = [
    { id: 'in', label: 'I’m in', hint: 'Ready at the start' },
    { id: 'late', label: 'Late', hint: 'Joining after the start' },
    { id: 'tentative', label: 'Tentative', hint: 'Not sure yet' },
    { id: 'bench', label: 'Bench', hint: 'Happy to sit out if it’s full' },
    { id: 'absent', label: 'Can’t make it', hint: 'Letting the officers know' },
  ];
  const STATUS_IDS = STATUSES.map(function (s) { return s.id; });
  const DOW_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const DOW_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const MON_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MON_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const SKIP_REASON = {
    locked: 'already started',
    too_far: 'too far ahead',
    full: 'raid is full',
    not_a_run_day: 'no raid that day',
    invalid: 'not a valid raid',
  };

  /** The weekly raids, as the sheet (or config.js, until the sheet answers) describes them. */
  function cleanRaids(list) {
    const n = function (v) { return Math.max(0, Math.round(Number(v) || 0)); };
    return (Array.isArray(list) ? list : []).filter(function (r) {
      return r && r.name && Number(r.day) >= 1 && Number(r.day) <= 7;
    }).map(function (r) {
      return { day: Number(r.day), name: String(r.name), size: n(r.size), tanks: n(r.tanks), healers: n(r.healers), dps: n(r.dps) };
    });
  }

  function raidOn(date) {
    return settings.raids.find(function (r) { return r.day === isoDay(date); }) || null;
  }

  function raidNamed(name) {
    const t = String(name || '').toLowerCase();
    return settings.raids.find(function (r) { return r.name.toLowerCase() === t; }) || null;
  }

  function classById(id) {
    return CLASSES.find(function (c) { return c.id === id; }) ||
      { id: id, name: id ? id.charAt(0).toUpperCase() + id.slice(1) : '', color: '#c9bfa7', specs: [] };
  }

  function roleFor(entry) {
    if (ROLE_ICON[entry.role]) return entry.role;
    const spec = classById(entry.class).specs.find(function (s) {
      return s.name.toLowerCase() === String(entry.spec || '').toLowerCase();
    });
    return spec ? spec.role : 'melee';
  }

  function slotOf(role) { return role === 'tank' ? 'tank' : role === 'healer' ? 'healer' : 'dps'; }
  function isGoing(e) { return e.status === 'in' || e.status === 'late'; }

  /* ---------------------------------------------------------------- */
  /* Storage (may be unavailable, e.g. in some embedded previews)      */
  /* ---------------------------------------------------------------- */

  const PREFIX = 'abyss-board:';
  const memory = {};
  const store = {
    get: function (key, fallback) {
      try {
        const raw = localStorage.getItem(PREFIX + key);
        if (raw !== null) return JSON.parse(raw);
      } catch (e) { /* fall through to memory */ }
      return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : fallback;
    },
    set: function (key, value) {
      memory[key] = value;
      try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch (e) { /* memory only */ }
    },
  };

  /** A random key that marks sign-ups made in this browser as editable here. */
  function deviceToken() {
    let t = store.get('token', '');
    if (typeof t !== 'string' || !/^[A-Za-z0-9_-]{16,128}$/.test(t)) {
      const bytes = new Uint8Array(18);
      crypto.getRandomValues(bytes);
      t = btoa(String.fromCharCode.apply(null, bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      store.set('token', t);
    }
    return t;
  }

  /* ---------------------------------------------------------------- */
  /* Time (everything runs on server time)                              */
  /* ---------------------------------------------------------------- */

  const formatters = {};
  function zoneParts(ms, tz) {
    const f = formatters[tz] || (formatters[tz] = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }));
    const o = {};
    f.formatToParts(new Date(ms)).forEach(function (p) { o[p.type] = p.value; });
    return { date: o.year + '-' + o.month + '-' + o.day, time: o.hour + ':' + o.minute };
  }

  function nowKey() {
    const p = zoneParts(Date.now(), settings.timeZone);
    return p.date + 'T' + p.time;
  }
  function todayStr() { return nowKey().slice(0, 10); }
  function addDays(date, n) {
    const d = new Date(date + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function isoDay(date) {
    const d = new Date(date + 'T12:00:00Z').getUTCDay();
    return d === 0 ? 7 : d;
  }
  function mondayOf(date) { return addDays(date, 1 - isoDay(date)); }
  function daysBetween(a, b) {
    return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
  }
  /** A raid locks when it starts, at its own date and time. */
  function isLocked(run) { return nowKey() >= run.date + 'T' + run.time; }

  /** Milliseconds timestamp of a start in server time, daylight saving included. */
  function startMs(date, time) {
    const d = date.split('-').map(Number);
    const t = time.split(':').map(Number);
    const target = Date.UTC(d[0], d[1] - 1, d[2], t[0], t[1]);
    let guess = target;
    for (let i = 0; i < 3; i++) {
      const p = zoneParts(guess, settings.timeZone);
      const pd = p.date.split('-').map(Number);
      const pt = p.time.split(':').map(Number);
      const seen = Date.UTC(pd[0], pd[1] - 1, pd[2], pt[0], pt[1]);
      if (seen === target) break;
      guess += target - seen;
    }
    return guess;
  }

  const viewerTz = (function () {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; }
  })();

  /** "19:00 your time" for guildies outside the server's time zone. */
  function localStartHint(run) {
    if (!viewerTz || viewerTz === settings.timeZone) return '';
    const local = zoneParts(startMs(run.date, run.time), viewerTz);
    if (local.date === run.date && local.time === run.time) return '';
    const day = local.date === run.date ? '' : ' ' + DOW_SHORT[isoDay(local.date) - 1];
    return local.time + day + ' your time';
  }

  function zoneAbbrev(run) {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: settings.timeZone, timeZoneName: 'short' })
        .formatToParts(new Date(startMs(run.date, run.time)));
      const name = parts.find(function (p) { return p.type === 'timeZoneName'; });
      return name ? name.value : '';
    } catch (e) { return ''; }
  }

  function dom(date) { return Number(date.slice(8, 10)); }
  function mon(date) { return Number(date.slice(5, 7)) - 1; }
  function dayName(date) { return DOW_LONG[isoDay(date) - 1]; }
  function fmtShort(date) { return DOW_SHORT[isoDay(date) - 1] + ' ' + dom(date) + ' ' + MON_SHORT[mon(date)]; }
  function fmtLong(date) { return dayName(date) + ' ' + dom(date) + ' ' + MON_LONG[mon(date)]; }
  function fmtRange(a, b) {
    if (a === b) return dom(a) + ' ' + MON_SHORT[mon(a)];
    return mon(a) === mon(b)
      ? dom(a) + '–' + dom(b) + ' ' + MON_SHORT[mon(b)]
      : dom(a) + ' ' + MON_SHORT[mon(a)] + ' – ' + dom(b) + ' ' + MON_SHORT[mon(b)];
  }

  // Durations use no-break spaces so "in 9 h 45 min" never splits across lines.
  function untilText(run) {
    const S = ' ';
    const today = todayStr();
    if (run.date !== today) {
      const days = daysBetween(today, run.date);
      return days === 1 ? 'tomorrow' : 'in' + S + days + S + 'days';
    }
    const ms = startMs(run.date, run.time) - Date.now();
    if (ms <= 30000) return 'starting' + S + 'now';
    const min = Math.ceil(ms / 60000);
    if (min < 60) return 'in' + S + min + S + 'min';
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m ? 'in' + S + h + S + 'h' + S + m + S + 'min' : 'in' + S + h + S + 'h';
  }

  function agoText(ms) {
    const s = Math.round((Date.now() - ms) / 1000);
    if (s < 15) return 'just now';
    if (s < 60) return s + ' seconds ago';
    const m = Math.round(s / 60);
    if (m < 60) return m === 1 ? '1 minute ago' : m + ' minutes ago';
    return 'at ' + zoneParts(ms, viewerTz || settings.timeZone).time;
  }

  /* ---------------------------------------------------------------- */
  /* Raids                                                              */
  /* ---------------------------------------------------------------- */

  // A raid is known by its key, its regular night: sign-ups point at the key. Officers can move a
  // raid to another date and time in the sheet, or swap which raid runs, and its sign-ups move with it.
  function isDateStr(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
  function isTimeStr(s) { return typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s); }

  function makeRun(key, extra) {
    const r = extra || {};
    const regular = raidOn(key);
    const raid = r.raid ? String(r.raid) : regular ? regular.name : '';
    const info = raidNamed(raid);
    const num = function (v, fallback) { return typeof v === 'number' && v >= 0 ? v : fallback; };
    return {
      key: key,
      date: isDateStr(r.date) ? r.date : key,
      time: isTimeStr(r.time) ? r.time : settings.startTime,
      raid: raid,
      message: r.message ? String(r.message) : '',
      size: num(r.size, info ? info.size : 0),
      tanks: num(r.tanks, info ? info.tanks : 0),
      healers: num(r.healers, info ? info.healers : 0),
      dps: num(r.dps, info ? info.dps : 0),
    };
  }

  function byRunTime(a, b) {
    const x = a.date + 'T' + a.time;
    const y = b.date + 'T' + b.time;
    if (x !== y) return x < y ? -1 : 1;
    return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
  }

  /** The regular raids in a range, before the sheet first answers. */
  function defaultRuns(range) {
    const out = [];
    for (let d = range.from; d <= range.to; d = addDays(d, 1)) {
      if (raidOn(d)) out.push(makeRun(d));
    }
    return out;
  }

  /* ---------------------------------------------------------------- */
  /* Talking to the sheet (or the demo)                                 */
  /* ---------------------------------------------------------------- */

  function apiError(code, message) {
    const e = new Error(message);
    e.code = code;
    return e;
  }

  function liveApi(url) {
    async function call(method, payload) {
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 20000) : null;
      try {
        let res;
        if (method === 'GET') {
          const q = new URLSearchParams(Object.assign({}, payload, { _: String(Date.now()) }));
          res = await fetch(url + (url.indexOf('?') === -1 ? '?' : '&') + q.toString(), { signal: ctrl && ctrl.signal });
        } else {
          // text/plain keeps this a "simple" request, which Apps Script can answer across origins.
          res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload),
            signal: ctrl && ctrl.signal,
          });
        }
        if (!res.ok) throw apiError('network', 'The sheet answered with an error (' + res.status + ').');
        let data;
        try { data = await res.json(); } catch (e) {
          throw apiError('network', "The sheet's answer couldn't be read. Check the web app URL in config.js.");
        }
        if (!data || data.ok !== true) {
          throw apiError((data && data.code) || 'server', (data && data.error) || 'The sheet refused the request.');
        }
        return data;
      } catch (e) {
        if (e && e.code) throw e;
        throw apiError('network', e && e.name === 'AbortError'
          ? 'The sheet took too long to answer. Try again.'
          : "Can't reach the guild sheet. Check your connection, then try again.");
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    return {
      list: function (range) {
        return call('GET', { action: 'list', from: range.from, to: range.to, token: deviceToken() });
      },
      write: function (action, body, range) {
        return call('POST', Object.assign({ action: action, token: deviceToken(), from: range.from, to: range.to }, body));
      },
      consumables: function () {
        return call('GET', { action: 'consumables' });
      },
    };
  }

  /** Same answers as the sheet, kept in this browser. Used while config.js has no apiUrl. */
  function demoApi() {
    const KEY = 'demo-raids-v1';
    const monday = mondayOf(todayStr());
    let db = store.get(KEY, null);
    if (!db || db.monday !== monday || !Array.isArray(db.signups) || !Array.isArray(db.schedule)) {
      db = seedDemo(monday);
      store.set(KEY, db);
    }
    function save() { store.set(KEY, db); }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    function sameCharacter(a, b) { return a.name.toLowerCase() === b.name.toLowerCase() && a.class === b.class; }
    function cleanStatus(s, fallback) { return STATUS_IDS.indexOf(s) !== -1 ? s : fallback; }
    /** Like the sheet: Schedule rows move or swap raids; regular nights without a row keep theirs. */
    function runsIn(range) {
      const rows = {};
      db.schedule.forEach(function (r) { if (!rows[r.key]) rows[r.key] = makeRun(r.key, r); });
      const out = Object.keys(rows).map(function (k) { return rows[k]; })
        .filter(function (r) { return r.date >= range.from && r.date <= range.to; });
      defaultRuns(range).forEach(function (r) { if (!rows[r.key]) out.push(r); });
      return out.sort(byRunTime);
    }
    function runForKey(key) {
      const row = db.schedule.find(function (r) { return r.key === key; });
      if (row) return makeRun(key, row);
      return raidOn(key) ? makeRun(key) : null;
    }
    function payload(range) {
      const me = deviceToken();
      const runs = runsIn(range);
      const keys = {};
      runs.forEach(function (r) { keys[r.key] = true; });
      return {
        ok: true,
        now: nowKey(),
        settings: {
          timeZone: settings.timeZone, startTime: settings.startTime,
          days: settings.raids.map(function (r) { return r.day; }), raids: settings.raids,
        },
        runs: runs,
        signups: db.signups
          .filter(function (s) { return keys[s.date]; })
          .map(function (s) {
            const o = Object.assign({}, s, { mine: s.owner === me });
            delete o.owner;
            return o;
          }),
      };
    }
    function problem(key, existing) {
      if (!isDateStr(key)) return 'invalid';
      const run = runForKey(key);
      if (!run) return existing ? '' : 'not_a_run_day';
      if (isLocked(run)) return 'locked';
      if (!existing && daysBetween(todayStr(), run.date) > 14) return 'too_far';
      return '';
    }
    function find(id) {
      const s = db.signups.find(function (x) { return x.id === id; });
      if (!s) throw apiError('not_found', 'That sign-up no longer exists.');
      if (s.owner !== deviceToken()) throw apiError('not_yours', 'This sign-up was made on another device.');
      if (problem(s.date, true)) throw apiError('locked', 'That raid has already started, so its sign-ups are locked.');
      return s;
    }
    return {
      list: async function (range) {
        await sleep(300);
        return payload(range);
      },
      write: async function (action, body, range) {
        await sleep(450);
        let result;
        if (action === 'signup') {
          const created = [];
          const skipped = [];
          Array.from(new Set(body.dates || [])).forEach(function (date) {
            const p = problem(date, false);
            if (p) { skipped.push({ date: date, reason: p }); return; }
            if (db.signups.some(function (s) { return s.date === date && sameCharacter(s, body); })) {
              skipped.push({ date: date, reason: 'duplicate' });
              return;
            }
            const id = 'demo-' + Math.random().toString(36).slice(2, 10);
            db.signups.push({
              id: id, date: date, name: body.name, class: body.class, spec: body.spec, role: body.role,
              status: cleanStatus(body.status, 'in'), note: body.note, created: new Date().toISOString(), owner: deviceToken(),
            });
            created.push({ id: id, date: date });
          });
          result = { created: created, skipped: skipped };
        } else if (action === 'update') {
          const s = find(body.id);
          const clash = db.signups.some(function (x) { return x.date === s.date && x.id !== s.id && sameCharacter(x, body); });
          if (clash) throw apiError('duplicate', body.name + ' is already signed up for that raid with that class.');
          Object.assign(s, {
            name: body.name, class: body.class, spec: body.spec, role: body.role,
            status: cleanStatus(body.status, s.status), note: body.note,
          });
          result = { updated: s.id };
        } else if (action === 'remove') {
          const s = find(body.id);
          db.signups = db.signups.filter(function (x) { return x.id !== s.id; });
          result = { removed: s.id };
        }
        save();
        return Object.assign(payload(range), { result: result });
      },
      reset: function () {
        db = seedDemo(monday);
        save();
      },
    };
  }

  /** Sample sign-ups for this week's raids and next week's, with every status in use. */
  function seedDemo(monday) {
    let t = Date.parse(monday + 'T08:00:00Z') - 3 * 86400000;
    function d(n) { return addDays(monday, n); }
    const ROSTER = {
      Grokmar: ['warrior', 'Protection'], Thunderhoof: ['druid', 'Feral (Bear)'], Bonecrusher: ['paladin', 'Protection'],
      Ironhide: ['warrior', 'Protection'], Zaljira: ['shaman', 'Restoration'], Ashenveil: ['priest', 'Holy'],
      Mossbloom: ['druid', 'Restoration'], Lumen: ['paladin', 'Holy'], Kelthar: ['priest', 'Discipline'],
      Kaja: ['rogue', 'Combat'], Morrok: ['warrior', 'Fury'], Rekka: ['rogue', 'Assassination'],
      Tazgrim: ['shaman', 'Enhancement'], Sunblade: ['paladin', 'Retribution'], Vexley: ['mage', 'Frost'],
      Mortivane: ['warlock', 'Destruction'], Sylvra: ['hunter', 'Marksmanship'], Nyxa: ['mage', 'Fire'],
      Velka: ['hunter', 'Beast Mastery'], Drogath: ['warlock', 'Affliction'], Starfall: ['druid', 'Balance'],
      Umbra: ['priest', 'Shadow'],
    };
    function raid(n, list) {
      return list.map(function (row) {
        const who = ROSTER[row[0]];
        const role = classById(who[0]).specs.find(function (s) { return s.name === who[1]; }).role;
        t += 23 * 60000;
        return {
          id: 'seed-' + row[0].toLowerCase() + '-' + d(n), date: d(n), name: row[0], class: who[0], spec: who[1], role: role,
          status: row[1] || 'in', note: row[2] || '', created: new Date(t).toISOString(), owner: 'seed',
        };
      });
    }
    const signups = [].concat(
      // this Friday, Barrow Deeps: one healer and one DPS short
      raid(4, [
        ['Grokmar'], ['Thunderhoof', 'late', 'Done with work at 20:15'], ['Zaljira'], ['Ashenveil'], ['Kaja'], ['Vexley'],
        ['Mortivane'], ['Sylvra', 'tentative', 'Depends on the kids'], ['Morrok'], ['Rekka', 'bench', 'Happy to swap in'],
        ['Velka', 'absent', 'Away for the weekend'],
      ]),
      // this Sunday, Hyjal Summit
      raid(6, [
        ['Bonecrusher'], ['Ironhide'], ['Mossbloom'], ['Lumen'], ['Kelthar'], ['Zaljira'], ['Kaja'], ['Morrok'], ['Tazgrim'],
        ['Sunblade'], ['Vexley'], ['Nyxa'], ['Drogath'], ['Starfall'], ['Umbra', 'late', 'About half an hour late'],
        ['Sylvra'], ['Rekka', 'tentative'], ['Velka', 'absent'], ['Grokmar', 'bench', 'Can tank if needed'],
      ]),
      raid(11, [['Grokmar'], ['Ashenveil'], ['Kaja'], ['Nyxa', 'tentative']]),
      raid(13, [['Thunderhoof'], ['Mossbloom'], ['Drogath']])
    );
    return {
      monday: monday,
      signups: signups,
      // What officers set in the Schedule tab: a message, a raid moved to another day, a new start time.
      schedule: [
        { key: d(4), message: 'Summons from 19:45. Bring flasks and food.' },
        { key: d(11), date: d(12), message: 'Moved to Saturday: Friday clashes with the realm event.' },
        { key: d(13), time: '19:30', message: 'Earlier start this week: the realm restarts at 23:00.' },
      ],
    };
  }

  const api = isDemo ? demoApi() : liveApi(CFG.apiUrl);

  /* ---------------------------------------------------------------- */
  /* State and derived data                                             */
  /* ---------------------------------------------------------------- */

  const state = {
    signups: [],
    runs: [],
    runByKey: {},
    loaded: false,
    loading: false,
    legacy: false,
    error: null,
    lastSync: 0,
    week: 0,
    selected: null,
    touched: false,
    confirm: null,
    pending: {},
  };

  function loadRange() {
    const m0 = mondayOf(todayStr());
    return { from: m0, to: addDays(m0, 13) };
  }

  /** The raids on show: the sheet's once loaded, the regular nights until then. */
  function currentRuns() { return state.loaded ? state.runs : defaultRuns(loadRange()); }

  function findRun(key) {
    return state.runByKey[key] || currentRuns().find(function (r) { return r.key === key; }) || null;
  }
  function runFor(key) { return findRun(key) || makeRun(key); }

  /** This week and next, each with the raids that fall in it (by their actual date). */
  function weeks() {
    const m0 = mondayOf(todayStr());
    const runs = currentRuns();
    return [0, 1].map(function (i) {
      const monday = addDays(m0, i * 7);
      const sunday = addDays(monday, 6);
      return {
        index: i,
        monday: monday,
        runs: runs.filter(function (r) { return r.date >= monday && r.date <= sunday; }),
      };
    });
  }

  function weekOf(key) {
    return weeks().findIndex(function (w) { return w.runs.some(function (r) { return r.key === key; }); });
  }

  function defaultWeek() { return weeks()[0].runs.every(isLocked) ? 1 : 0; }
  function firstOpen(runs) {
    const run = runs.find(function (r) { return !isLocked(r); });
    return run ? run.key : null;
  }

  /** Keys in start order, for the sign-up request and the button label. */
  function sortedKeys(keys) {
    return Array.from(keys).map(runFor).sort(byRunTime).map(function (r) { return r.key; });
  }

  // Sign-up time first; ties keep the sheet's row order (the sort is stable).
  function byOrder(a, b) {
    if (a.created === b.created) return 0;
    return a.created < b.created ? -1 : 1;
  }

  function needsText(needs) {
    const parts = [];
    if (needs.tank) parts.push(needs.tank === 1 ? 'a tank' : needs.tank + ' tanks');
    if (needs.healer) parts.push(needs.healer === 1 ? 'a healer' : needs.healer + ' healers');
    if (needs.dps) parts.push(needs.dps + ' DPS');
    if (!parts.length) return '';
    const list = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0];
    return 'Needs ' + list;
  }

  /** Everyone going (in or late) sits in their role; the rest are listed apart, by status. */
  function raidModel(run) {
    const entries = state.signups.filter(function (s) { return s.date === run.key; }).sort(byOrder);
    const going = entries.filter(isGoing);
    const roles = { tank: [], healer: [], melee: [], ranged: [] };
    going.forEach(function (e) { (roles[e.role] || roles.melee).push(e); });
    const others = { bench: [], tentative: [], absent: [] };
    entries.forEach(function (e) { if (others[e.status]) others[e.status].push(e); });
    const dps = roles.melee.length + roles.ranged.length;
    const sized = run.size > 0;
    const locked = isLocked(run);
    return {
      key: run.key,
      date: run.date,
      time: run.time,
      raid: run.raid || 'Raid',
      size: run.size,
      targets: sized ? { tank: run.tanks, healer: run.healers, dps: run.dps } : null,
      needs: sized ? {
        tank: Math.max(0, run.tanks - roles.tank.length),
        healer: Math.max(0, run.healers - roles.healer.length),
        dps: Math.max(0, run.dps - dps),
      } : null,
      moved: run.date !== run.key,
      retimed: run.time !== settings.startTime,
      message: run.message,
      entries: entries,
      going: going,
      roles: roles,
      dpsCount: dps,
      others: others,
      phase: !locked ? 'open' : run.date === todayStr() ? 'started' : 'done',
      mine: entries.filter(function (e) { return e.mine; }),
    };
  }

  /** Your best news for a raid, across your characters: in beats late beats bench, and so on. */
  function myStatus(n) {
    const order = ['in', 'late', 'bench', 'tentative', 'absent'];
    const best = n.mine.slice().sort(function (a, b) { return order.indexOf(a.status) - order.indexOf(b.status); })[0];
    if (!best) return null;
    const text = {
      in: 'You’re in', late: 'You’re in, late', bench: 'You’re on the bench', tentative: 'You’re tentative',
      absent: 'You can’t make it',
    }[best.status];
    return { status: best.status, text: text };
  }

  /* ---------------------------------------------------------------- */
  /* Rendering                                                          */
  /* ---------------------------------------------------------------- */

  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const wide = window.matchMedia('(min-width: 960px)');

  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function icon(id, cls) {
    return '<svg class="ico' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#' + id + '"/></svg>';
  }

  function specText(e) {
    return [e.spec, e.class ? classById(e.class).name : ''].filter(Boolean).join(' ');
  }

  function slotHtml(member, slot) {
    if (!member) return '<span class="slot">' + icon(slot === 'dps' ? 'i-melee' : ROLE_ICON[slot]) + '</span>';
    return '<span class="slot is-filled" style="--c:' + esc(classById(member.class).color) + '">' + icon(ROLE_ICON[member.role]) + '</span>';
  }

  function nameList(entries) {
    const names = entries.map(function (e) {
      return '<span class="name" style="color:' + esc(classById(e.class).color) + '">' + esc(e.name) + '</span>';
    });
    return names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
  }

  /** "6 of 10 in", or how many went once it's over. */
  function headcount(n) {
    if (n.phase === 'done') return n.going.length ? n.going.length + ' went' : 'Nobody signed up';
    if (!n.entries.length) return 'No sign-ups yet';
    return n.size ? n.going.length + ' of ' + n.size + ' in' : n.going.length + ' in';
  }

  /** Tanks, healers and DPS against the raid's targets: 1/2, 2/3, 3/5. */
  function compHtml(n) {
    const t = n.targets;
    const items = [
      ['i-tank', n.roles.tank.length, t.tank, 'tanks'],
      ['i-healer', n.roles.healer.length, t.healer, 'healers'],
      ['i-melee', n.dpsCount, t.dps, 'DPS'],
    ];
    return '<span class="comp">' + items.map(function (x) {
      return '<span class="comp-item' + (x[1] >= x[2] ? ' is-met' : '') + '">' + icon(x[0]) +
        '<span aria-hidden="true">' + x[1] + '/' + x[2] + '</span><span class="vh">' + x[1] + ' of ' + x[2] + ' ' + x[3] + ',</span></span>';
    }).join('') + '</span>';
  }

  function whenHtml(n) {
    if (n.phase === 'open') return '<span class="when">' + esc(untilText(n)) + '</span>';
    if (n.phase === 'started') return '<span class="when">' + icon('i-lock') + 'Started</span>';
    return '<span class="when">Done</span>';
  }

  /** "Moved from Fri 11", "Starts 19:30" or both, when officers changed the raid in the sheet. */
  function changeFlag(n) {
    const S = ' '; // each part stays on one line; a narrow tile breaks after the comma
    const parts = [];
    if (n.moved) parts.push(['Moved', 'from', DOW_SHORT[isoDay(n.key) - 1], dom(n.key)].join(S));
    if (n.retimed) parts.push((parts.length ? 'starts' : 'Starts') + S + n.time);
    return parts.join(', ');
  }

  /** The same change, spelled out at the top of the raid's details. */
  function changeNotice(n) {
    const from = n.moved ? 'Moved from ' + fmtLong(n.key) : '';
    const at = n.retimed ? 'starts at ' + n.time + ' instead of ' + settings.startTime : '';
    if (from && at) return from + ', and ' + at + '.';
    if (from) return from + '.';
    return at ? 'This raid ' + at + '.' : '';
  }

  /** The overview stays lean: the raid, headcount, when, the role targets, changes and your status. */
  function tile(n, selected) {
    const today = n.date === todayStr();
    const chev = icon('i-chevron', 'chev');
    let inner;
    if (!state.loaded) {
      inner = '<span class="pick"><span class="pick-name">' + esc(n.raid) + '</span><span class="pick-meta is-placeholder">Loading</span></span>' +
        '<span class="when"></span>' + chev;
    } else {
      inner = '<span class="pick"><span class="pick-name">' + esc(n.raid) + '</span>' +
        '<span class="pick-meta">' + esc(headcount(n)) + '</span></span>' + whenHtml(n) + chev;
      let line = '';
      if (n.targets && n.phase !== 'done' && !state.legacy) line += compHtml(n);
      const change = n.phase === 'done' ? '' : changeFlag(n);
      if (change) line += '<span class="flag is-change">' + icon('i-clock') + esc(change) + '</span>';
      const me = n.phase === 'done' ? null : myStatus(n);
      if (me) line += '<span class="flag is-' + me.status + '">' + icon(isGoingStatus(me.status) ? 'i-check' : 'i-flag') + esc(me.text) + '</span>';
      if (line) inner += '<span class="line">' + line + '</span>';
    }
    return '<button class="night-head" type="button" data-action="toggle" data-key="' + n.key + '" data-focus="night-' + n.key +
      '" aria-expanded="' + selected + '" aria-controls="panel-' + n.key + '">' +
      '<span class="date"><span class="dow">' + (today ? 'Today' : DOW_SHORT[isoDay(n.date) - 1]) + '</span><span class="dom">' + dom(n.date) +
      '</span><span class="vh"> ' + MON_LONG[mon(n.date)] + ',</span></span>' + inner + '</button>';
  }

  function isGoingStatus(status) { return status === 'in' || status === 'late'; }

  function startLine(n) {
    const extra = [zoneAbbrev(n), localStartHint(n)].filter(Boolean).join(', ');
    return 'Starts at ' + n.time + ' server time' + (extra ? ' (' + extra + ')' : '') +
      (n.date === todayStr() ? ', ' + untilText(n) : '') + '.';
  }

  function statusTag(e) {
    if (e.status === 'in') return '';
    const label = STATUSES.find(function (s) { return s.id === e.status; }).label;
    return '<span class="status-tag is-' + e.status + '">' + esc(label) + '</span>';
  }

  function mineRow(n, e) {
    const cls = classById(e.class);
    const who = '<span class="mine-who"><span class="mine-name" style="color:' + esc(cls.color) + '">' + esc(e.name) + '</span>' +
      '<span class="mine-spec">' + esc(specText(e)) + '</span>' + statusTag(e) + '</span>';
    if (state.confirm === e.id) {
      const busy = !!state.pending[e.id];
      return '<li class="mine">' + who + '<span class="mine-confirm"><span>Un-sign ' + esc(e.name) + ' from ' + esc(n.raid) + '?</span>' +
        '<span class="mine-actions"><button class="btn btn-danger btn-sm" type="button" data-action="unsign-yes" data-id="' + esc(e.id) +
        '" data-focus="unsign-yes-' + esc(e.id) + '"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Un-signing…' : 'Un-sign') + '</button>' +
        '<button class="link-btn" type="button" data-action="unsign-no" data-id="' + esc(e.id) + '"' + (busy ? ' disabled' : '') + '>Keep</button></span></span></li>';
    }
    return '<li class="mine">' + who + '<span class="mine-actions">' +
      '<button class="link-btn" type="button" data-action="edit" data-id="' + esc(e.id) + '" data-focus="edit-' + esc(e.id) + '">' + icon('i-quill') + 'Change</button>' +
      '<button class="link-btn is-danger" type="button" data-action="unsign" data-id="' + esc(e.id) + '" data-focus="unsign-' + esc(e.id) + '">Un-sign</button>' +
      '</span></li>';
  }

  /** The highlighted card: when it starts, your status and the main action. */
  function cardHtml(n) {
    const me = myStatus(n);
    if (n.phase === 'done') return '<div class="card is-quiet"><p class="card-line">This raid is over.</p></div>';
    if (n.phase === 'started') {
      return '<div class="card is-quiet"><p class="card-line">' + icon('i-lock') + '<span>Started at ' + n.time +
        ' server time. Sign-ups are closed.</span></p>' +
        (me && isGoingStatus(me.status) ? '<p class="card-line is-in">' + icon('i-check') + '<span>You’re in as ' +
          nameList(n.mine.filter(isGoing)) + '.</span></p>' : '') + '</div>';
    }
    if (state.legacy) {
      return '<div class="card is-quiet"><p class="card-line">' + icon('i-lock') +
        '<span>Sign-ups open once the guild sheet is updated for raids.</span></p></div>';
    }
    let html = '<div class="card"><p class="card-line">' + icon('i-clock') + '<span>' + esc(startLine(n)) + '</span></p>';
    if (me) {
      html += '<p class="card-line is-' + me.status + '">' + icon(isGoingStatus(me.status) ? 'i-check' : 'i-flag') + '<span>' + esc(me.text) + '</span></p>' +
        '<ul class="mine-list">' + n.mine.map(function (e) { return mineRow(n, e); }).join('') + '</ul>' +
        '<button class="btn btn-secondary" type="button" data-action="signup" data-key="' + n.key + '" data-focus="signup-' + n.key +
        '">Sign up another character</button>';
    } else {
      html += '<button class="btn btn-primary" type="button" data-action="signup" data-key="' + n.key + '" data-focus="signup-' + n.key +
        '">Sign up for ' + esc(n.raid) + '</button>';
    }
    return html + bringLink(n) + '</div>';
  }

  /** "What to bring as a Restoration Shaman": your character on this raid, or the one you last signed up with. */
  function bringLink(n) {
    if (!CONS) return '';
    const e = n.mine.find(function (x) { return x.class && x.spec; }) || store.get('profile', null);
    const c = e && CLASSES.find(function (x) { return x.id === e.class; });
    const spec = c && c.specs.find(function (x) { return x.name === e.spec; });
    const who = spec ? ' as ' + (/^[AEIOU]/.test(spec.name) ? 'an ' : 'a ') + spec.name + ' ' + c.name : '';
    return '<a class="card-link" href="#consumables" data-action="consumes"' +
      (spec ? ' data-class="' + esc(c.id) + '" data-spec="' + esc(spec.name) + '"' : '') +
      ' data-focus="bring-' + n.key + '">' + icon('i-flask') + 'What to bring' + esc(who) + '</a>';
  }

  /** A player in a list. Lists grouped by status leave out the status tag. */
  function memberRow(e, grouped) {
    const cls = classById(e.class);
    const spec = specText(e);
    return '<li class="member' + (e.mine ? ' is-mine' : '') + '" style="--c:' + esc(cls.color) + '">' + slotHtml(e) +
      '<span class="member-main"><span class="member-line"><span class="member-name">' + esc(e.name) + '</span>' +
      (spec ? '<span class="member-spec">' + esc(spec) + '</span>' : '') + (grouped ? '' : statusTag(e)) +
      (e.mine ? '<span class="you">you</span>' : '') + '</span>' +
      (e.note ? '<span class="member-note">' + esc(e.note) + '</span>' : '') + '</span></li>';
  }

  /** An open spot is a shortcut: it opens the sign-up for that role. */
  function openSlotRow(n, slot, i, text) {
    return '<li class="member is-open"><button class="slot-btn" type="button" data-action="slot" data-key="' + n.key + '" data-role="' + slot +
      '" data-focus="slot-' + n.key + '-' + slot + '-' + i + '">' + slotHtml(null, slot) +
      '<span class="member-main">' + esc(text) + '<span class="vh">, sign up</span></span>' + icon('i-plus', 'slot-plus') + '</button></li>';
  }

  function roleHtml(n, role) {
    const list = n.roles[role];
    const target = n.targets && (role === 'tank' || role === 'healer') ? n.targets[role] : 0;
    const open = n.phase === 'open' && !state.legacy;
    let rows = list.map(function (e) { return memberRow(e, false); }).join('');
    if (open) {
      for (let i = list.length; i < target; i++) rows += openSlotRow(n, role, i, 'Open ' + SLOT_WORD[role] + ' spot');
    }
    if (!rows) rows = '<li class="member is-empty"><span class="member-main">' + (n.phase === 'done' ? 'Nobody.' : 'Nobody yet.') + '</span></li>';
    return '<section class="role is-' + role + '"><header class="role-head"><h3 class="role-title">' + ROLE_TITLE[role] + '</h3>' +
      '<span class="role-count">' + list.length + (target ? ' of ' + target : '') + '</span></header>' +
      '<ul class="roster">' + rows + '</ul></section>';
  }

  /** The line-up: tanks and healers against their spots, DPS split into melee and ranged. */
  function lineupHtml(n) {
    let head = '<header class="lineup-head"><h3 class="lineup-title">Line-up</h3><span class="lineup-count">' + esc(headcount(n)) + '</span>';
    if (n.needs && n.phase === 'open') {
      const needs = needsText(n.needs);
      if (needs) head += '<span class="lineup-needs is-needs">' + needs + '</span>';
      else if (n.going.length > n.size) {
        head += '<span class="lineup-needs is-over">More than ' + n.size + ' in: officers pick who sits out</span>';
      } else head += '<span class="lineup-needs is-ready">' + icon('i-check') + 'Full</span>';
    }
    head += '</header>';
    let dpsOpen = '';
    if (n.phase === 'open' && !state.legacy && n.needs && n.needs.dps) {
      const k = n.needs.dps;
      dpsOpen = '<ul class="roster dps-open">' + openSlotRow(n, 'dps', 0, k === 1 ? '1 open DPS spot' : k + ' open DPS spots') + '</ul>';
    }
    return '<div class="lineup">' + head + '<div class="roles">' + ROLES.map(function (r) { return roleHtml(n, r); }).join('') +
      dpsOpen + '</div></div>';
  }

  /** Bench, tentative and can't make it: in the know, not in the line-up. */
  function othersHtml(n) {
    const groups = [['bench', 'Bench'], ['tentative', 'Tentative'], ['absent', 'Can’t make it']]
      .filter(function (g) { return n.others[g[0]].length; });
    let html = '<section class="others"><h3 class="others-title">Not in the line-up</h3>';
    if (!groups.length) {
      html += '<p class="others-note">' + (n.phase === 'done' ? 'Nobody.' : 'Nobody on the bench, tentative or away so far.') + '</p>';
    } else {
      html += groups.map(function (g) {
        const list = n.others[g[0]];
        return '<div class="others-group"><p class="others-name">' + g[1] + ' <span class="others-n">' + list.length + '</span></p>' +
          '<ul class="roster">' + list.map(function (e) { return memberRow(e, true); }).join('') + '</ul></div>';
      }).join('');
    }
    return html + '</section>';
  }

  function panelHtml(n) {
    let html = '<section class="panel" id="panel-' + n.key + '" aria-label="' + esc(n.raid + ', ' + fmtLong(n.date)) + '">' +
      '<h2 class="panel-title">' + esc(n.raid) + ', ' + fmtLong(n.date) + '</h2>';
    const notes = [];
    const change = n.phase === 'done' ? '' : changeNotice(n);
    if (change) notes.push('<p class="notice">' + icon('i-clock') + '<span>' + esc(change) + '</span></p>');
    if (n.message) {
      notes.push('<p class="notice">' + icon('i-flag') + '<span><span class="vh">Officer note: </span>' + esc(n.message) + '</span></p>');
    }
    if (notes.length) html += '<div class="notices">' + notes.join('') + '</div>';
    if (state.loaded) html += '<div class="panel-grid">' + cardHtml(n) + lineupHtml(n) + othersHtml(n) + '</div>';
    return html + '</section>';
  }

  /** A week's dates run from its first raid to its last. */
  function weekRange(w) {
    if (!w.runs.length) return fmtRange(w.monday, addDays(w.monday, 6));
    return fmtRange(w.runs[0].date, w.runs[w.runs.length - 1].date);
  }

  function renderWeeks() {
    $('#weeks').innerHTML = weeks().map(function (w) {
      return '<button type="button" class="week-btn" aria-pressed="' + (state.week === w.index) + '" data-action="week" data-week="' + w.index +
        '" data-focus="week-' + w.index + '"><span class="week-name">' + (w.index === 0 ? 'This week' : 'Next week') + '</span>' +
        '<span class="week-dates">' + weekRange(w) + '</span></button>';
    }).join('');
  }

  function renderBoard() {
    const board = $('#board');
    const week = weeks()[state.week];
    const nights = week.runs.map(raidModel);
    const isWide = wide.matches;
    let html = '';
    if (!state.loaded && state.error) {
      html += '<div class="board-error"><p>' + esc(state.error.message) + '</p>' +
        '<button class="btn btn-secondary" type="button" data-action="retry" data-focus="retry">Try again</button></div>';
    }
    if (state.legacy) {
      html += '<div class="board-error is-update"><p>The guild sheet still runs the dungeon version of its script, so raid sign-ups ' +
        'can’t open yet. Officers: paste the new Code.gs into the sheet and deploy a new version (the README has the steps).</p></div>';
    }
    if (!nights.length) html += '<p class="board-empty">No raids are scheduled for this week.</p>';
    else html += '<ol class="nights' + (nights.length <= 3 ? ' is-few' : '') + '" style="--cols:' + nights.length + '">';
    nights.forEach(function (n) {
      const selected = state.selected === n.key;
      const cls = ['night', 'is-' + n.phase];
      if (n.date === todayStr()) cls.push('is-today');
      if (selected) cls.push('is-selected');
      html += '<li class="' + cls.join(' ') + '">' + tile(n, selected) + (selected && !isWide ? panelHtml(n) : '') + '</li>';
    });
    if (nights.length) html += '</ol>';
    const sel = nights.find(function (n) { return n.key === state.selected; });
    if (sel && isWide) html += panelHtml(sel);
    board.innerHTML = html;
    board.setAttribute('aria-busy', state.loaded ? 'false' : 'true');
  }

  function renderFooter() {
    let sync;
    if (isDemo) {
      sync = '<p class="sync is-demo">Demo mode: sample sign-ups, saved in this browser only. Add the sheet URL to config.js to go live. ' +
        '<button class="link-btn" type="button" data-action="reset-demo">Reset the demo</button></p>';
    } else if (state.error && state.loaded) {
      sync = '<p class="sync is-error">Couldn’t sync with the guild sheet. Showing sign-ups from ' + agoText(state.lastSync) + '. ' +
        '<button class="link-btn" type="button" data-action="retry">Try again</button></p>';
    } else if (state.loaded) {
      sync = '<p class="sync"><span class="dot" aria-hidden="true"></span>Synced with the guild sheet ' + agoText(state.lastSync) + '.</p>';
    } else {
      sync = '<p class="sync">Loading sign-ups…</p>';
    }
    $('#footer').innerHTML = sync +
      '<p>Sign-ups close when a raid starts. You can change or un-sign your own sign-ups from the device you used.</p>';
  }

  function render() {
    const active = document.activeElement;
    const key = active && active.getAttribute ? active.getAttribute('data-focus') : null;
    renderWeeks();
    renderBoard();
    renderFooter();
    $('#refresh').classList.toggle('is-spinning', state.loading);
    if (key) {
      const el = document.querySelector('[data-focus="' + key + '"]');
      if (el && el !== document.activeElement) el.focus({ preventScroll: true });
    }
  }

  /* ---------------------------------------------------------------- */
  /* Loading and saving                                                 */
  /* ---------------------------------------------------------------- */

  function apply(data) {
    const s = data.settings || {};
    // A sheet script from the dungeon days knows no raids; its nights and sign-ups don't fit the board.
    state.legacy = !Array.isArray(s.raids);
    if (!state.legacy) {
      settings.timeZone = s.timeZone || settings.timeZone;
      settings.startTime = s.startTime || settings.startTime;
      const raids = cleanRaids(s.raids);
      if (raids.length) settings.raids = raids;
    }
    state.signups = state.legacy ? [] : (data.signups || []).map(function (x) {
      return Object.assign({}, x, {
        role: roleFor(x),
        status: STATUS_IDS.indexOf(x.status) !== -1 ? x.status : 'in',
        created: x.created || '',
      });
    });
    state.runs = state.legacy || !Array.isArray(data.runs) ? defaultRuns(loadRange()) : data.runs
      .filter(function (r) { return r && isDateStr(r.key); })
      .map(function (r) { return makeRun(r.key, r); })
      .sort(byRunTime);
    state.runByKey = {};
    state.runs.forEach(function (r) { state.runByKey[r.key] = r; });
    const first = !state.loaded;
    state.loaded = true;
    state.lastSync = Date.now();
    state.error = null;
    if (first) {
      // A link (or a click before the first load) may point at a raid that has moved to another week.
      const wi = state.touched && state.selected ? weekOf(state.selected) : -1;
      if (wi !== -1) state.week = wi;
      else if (!state.touched || state.selected) {
        state.week = defaultWeek();
        state.selected = firstOpen(weeks()[state.week].runs);
      }
    }
    if (state.week > weeks().length - 1) state.week = 0;
  }

  let inflight = null;
  function refresh() {
    if (inflight) return inflight;
    state.loading = true;
    $('#refresh').classList.add('is-spinning');
    inflight = api.list(loadRange())
      .then(apply)
      .catch(function (err) { state.error = err; })
      .then(function () {
        inflight = null;
        state.loading = false;
        render();
        loadConsumables();
      });
    return inflight;
  }

  function errorText(err) {
    const known = {
      locked: 'That raid has already started, so its sign-ups are closed.',
      not_yours: 'This sign-up was made on another device. Change it there, or ask an officer to fix it in the sheet.',
      not_found: 'That sign-up no longer exists. The board has been refreshed.',
      busy: 'The sheet is busy. Try again in a moment.',
    };
    return known[err && err.code] || (err && err.message) || 'Something went wrong. Try again.';
  }

  function toast(text, kind) {
    const host = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' is-' + kind : '');
    el.textContent = text;
    host.appendChild(el);
    setTimeout(function () {
      el.classList.add('is-leaving');
      setTimeout(function () { el.remove(); }, 300);
    }, kind === 'error' ? 7000 : 4200);
  }

  /** "Barrow Deeps on Fri 11 Dec" */
  function raidAndDay(key) {
    const run = runFor(key);
    return (run.raid ? run.raid + ' on ' : '') + fmtShort(run.date);
  }

  async function removeSignup(id) {
    const entry = state.signups.find(function (s) { return s.id === id; });
    if (!entry) return false;
    state.pending[id] = true;
    render();
    try {
      apply(await api.write('remove', { id: id }, loadRange()));
      state.confirm = null;
      toast('Un-signed ' + entry.name + ' from ' + raidAndDay(entry.date) + '.');
      return true;
    } catch (err) {
      toast(errorText(err), 'error');
      if (err.code === 'not_found' || err.code === 'locked') refresh();
      return false;
    } finally {
      delete state.pending[id];
      render();
    }
  }

  /* ---------------------------------------------------------------- */
  /* Sign-up sheet                                                      */
  /* ---------------------------------------------------------------- */

  const sheet = $('#sheet');
  const form = $('#sheet-form');
  const sheetState = {
    mode: 'signup', id: null, key: null, role: null, cls: null, spec: null, status: 'in',
    nights: new Set(), busy: false, confirming: false, returnFocus: null,
  };

  /** With a role picked (from an open spot), only that role's specs are offered. */
  function specsFor(c) {
    return sheetState.role ? c.specs.filter(function (s) { return slotOf(s.role) === sheetState.role; }) : c.specs;
  }

  function renderSheetSub() {
    const sub = $('#sheet-sub');
    if (sheetState.mode === 'edit') sub.textContent = raidAndDay(sheetState.key);
    else if (sheetState.role) {
      sub.innerHTML = 'Showing ' + SLOT_WORD[sheetState.role] + ' specs. ' +
        '<button type="button" class="link-btn" data-sheet="all-roles">Show all roles</button>';
    } else sub.textContent = '';
  }

  function renderClassGrid() {
    const shown = CLASSES.filter(function (c) { return specsFor(c).length; });
    if (sheetState.cls && !shown.some(function (c) { return c.id === sheetState.cls; })) {
      sheetState.cls = null;
      sheetState.spec = null;
    }
    $('#f-class').innerHTML = shown.map(function (c) {
      return '<label class="chip chip-class" style="--c:' + esc(c.color) + '"><input type="radio" name="class" value="' + esc(c.id) + '"' +
        (sheetState.cls === c.id ? ' checked' : '') + '><span class="chip-face"><span class="chip-swatch" aria-hidden="true"></span>' +
        esc(c.name) + '</span></label>';
    }).join('');
  }

  function renderSpecGrid() {
    const c = CLASSES.find(function (x) { return x.id === sheetState.cls; });
    $('#spec-field').hidden = !c;
    if (!c) {
      $('#f-spec').innerHTML = '';
      return;
    }
    const specs = specsFor(c);
    if (!specs.some(function (s) { return s.name === sheetState.spec; })) sheetState.spec = specs.length === 1 ? specs[0].name : null;
    $('#f-spec').innerHTML = specs.map(function (s) {
      return '<label class="chip chip-spec"><input type="radio" name="spec" value="' + esc(s.name) + '"' +
        (sheetState.spec === s.name ? ' checked' : '') + '><span class="chip-face">' + icon(ROLE_ICON[s.role]) +
        '<span class="chip-text"><span>' + esc(s.name) + '</span><small>' + ROLE_LABEL[s.role] + '</small></span></span></label>';
    }).join('');
  }

  /** Every upcoming raid is open, by its actual date and time. Past raids simply aren't listed. */
  function renderNights() {
    Array.from(sheetState.nights).forEach(function (k) {
      const run = findRun(k);
      if (!run || isLocked(run)) sheetState.nights.delete(k);
    });
    const html = weeks().map(function (w) {
      const open = w.runs.filter(function (r) { return !isLocked(r); });
      if (!open.length) return '';
      return '<div class="nights-week"><p class="nights-week-name">' + (w.index === 0 ? 'This week' : 'Next week') + '</p>' +
        '<div class="nights-grid">' + open.map(function (r) {
          const mine = state.signups.some(function (s) { return s.date === r.key && s.mine; });
          const tonight = r.date === todayStr();
          const retimed = r.time !== settings.startTime;
          const note = mine ? 'You’re signed up' : tonight ? 'Tonight' : r.date !== r.key ? 'Moved' : '';
          const label = [(r.raid || 'Raid') + ', ' + fmtLong(r.date) + ' at ' + r.time];
          if (r.date !== r.key) label.push('moved from ' + dayName(r.key));
          if (note && note !== 'Moved') label.push(note);
          return '<label class="chip chip-night"><input type="checkbox" name="night" value="' + r.key + '"' +
            (sheetState.nights.has(r.key) ? ' checked' : '') + ' aria-label="' + esc(label.join(', ')) + '">' +
            '<span class="chip-face">' + icon('i-check', 'n-check') +
            '<span class="n-day">' + fmtShort(r.date) + (retimed ? ', ' + r.time : '') + '</span>' +
            '<span class="n-raid">' + esc(r.raid || 'Raid') + '</span>' +
            '<span class="n-note">' + (note || '&nbsp;') + '</span></span></label>';
        }).join('') + '</div></div>';
    }).join('');
    $('#f-nights').innerHTML = html || '<p class="field-hint">No raids are open for sign-ups right now.</p>';
  }

  function renderStatusGrid() {
    $('#f-status').innerHTML = STATUSES.map(function (s) {
      return '<label class="chip chip-status is-' + s.id + '"><input type="radio" name="status" value="' + s.id + '"' +
        (sheetState.status === s.id ? ' checked' : '') + '><span class="chip-face"><span class="status-dot" aria-hidden="true"></span>' +
        '<span class="chip-text"><span>' + s.label + '</span><small>' + s.hint + '</small></span></span></label>';
    }).join('');
  }

  function renderSheetFoot() {
    const busy = sheetState.busy;
    let html = '<p class="sheet-error" id="sheet-error" role="alert" hidden></p>';
    if (sheetState.mode === 'signup') {
      const picked = sortedKeys(sheetState.nights);
      let label;
      if (sheetState.status === 'absent') label = busy ? 'Sending…' : 'Let the officers know';
      else {
        label = busy ? 'Signing up…' : picked.length === 1 ? 'Sign up for ' + fmtShort(runFor(picked[0]).date)
          : picked.length > 1 ? 'Sign up for ' + picked.length + ' raids' : 'Sign up';
      }
      html += '<button type="submit" class="btn btn-primary"' + (busy ? ' disabled' : '') + '>' + label + '</button>' +
        '<button type="button" class="btn btn-ghost" data-close>Cancel</button>';
    } else if (sheetState.confirming) {
      html += '<p class="confirm-text">Un-sign ' + esc($('#f-name').value || 'this character') + ' from ' + esc(runFor(sheetState.key).raid || 'this raid') + '?</p>' +
        '<button type="button" class="btn btn-danger" data-sheet="unsign-yes"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Un-signing…' : 'Un-sign') + '</button>' +
        '<button type="button" class="btn btn-ghost" data-sheet="unsign-no"' + (busy ? ' disabled' : '') + '>Keep</button>';
    } else {
      html += '<button type="submit" class="btn btn-primary"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Saving…' : 'Save changes') + '</button>' +
        '<button type="button" class="btn btn-danger-ghost" data-sheet="unsign">Un-sign</button>' +
        '<button type="button" class="btn btn-ghost" data-close>Cancel</button>';
    }
    $('#sheet-foot').innerHTML = html;
  }

  function sheetError(text) {
    const el = $('#sheet-error');
    if (!el) return;
    el.textContent = text || '';
    el.hidden = !text;
  }

  function updateCounter() {
    $('#c-note').textContent = $('#f-note').value.length + ' / 80';
  }

  function setFieldError(field, text) {
    const el = $('#e-' + field);
    if (!el) return;
    el.textContent = text || '';
    el.hidden = !text;
  }

  function clearErrors() { ['name', 'class', 'spec', 'nights'].forEach(function (f) { setFieldError(f, ''); }); }

  function renderSheet() {
    renderSheetSub();
    renderClassGrid();
    renderSpecGrid();
    if (sheetState.mode === 'signup') renderNights();
    renderStatusGrid();
    renderSheetFoot();
    updateCounter();
  }

  function showSheet() {
    sheetState.returnFocus = document.activeElement && document.activeElement.getAttribute
      ? document.activeElement.getAttribute('data-focus') : null;
    if (!sheet.open) {
      if (typeof sheet.showModal === 'function') sheet.showModal();
      else sheet.setAttribute('open', '');
    }
    document.documentElement.classList.add('has-sheet');
    $('.sheet-body', sheet).scrollTop = 0;
    if (!$('#f-name').value) $('#f-name').focus();
  }

  function closeSheet() {
    if (sheet.open) {
      if (typeof sheet.close === 'function') sheet.close();
      else { sheet.removeAttribute('open'); onSheetClosed(); }
    }
  }

  function onSheetClosed() {
    document.documentElement.classList.remove('has-sheet');
    sheetState.busy = false;
    sheetState.confirming = false;
    const key = sheetState.returnFocus;
    const target = (key && document.querySelector('[data-focus="' + key + '"]')) ||
      (sheetState.key && document.querySelector('[data-focus="night-' + sheetState.key + '"]'));
    if (target) target.focus({ preventScroll: true });
  }

  function openSignup(key, role) {
    const profile = store.get('profile', {}) || {};
    const run = key ? findRun(key) : null;
    Object.assign(sheetState, { mode: 'signup', id: null, key: key || null, role: role || null, status: 'in', busy: false, confirming: false });
    $('#sheet-title').textContent = 'Sign up';
    $('#f-name').value = profile.name || '';
    $('#f-note').value = '';
    sheetState.cls = profile.class && classById(profile.class).specs.length ? profile.class : null;
    sheetState.spec = profile.spec || null;
    sheetState.nights = new Set(run && !isLocked(run) ? [key] : []);
    $('#nights-field').hidden = false;
    clearErrors();
    renderSheet();
    showSheet();
  }

  function openEdit(id) {
    const e = state.signups.find(function (s) { return s.id === id; });
    if (!e) return;
    Object.assign(sheetState, {
      mode: 'edit', id: id, key: e.date, role: null, busy: false, confirming: false,
      cls: e.class, spec: e.spec, status: e.status, nights: new Set(),
    });
    $('#sheet-title').textContent = 'Change sign-up';
    $('#f-name').value = e.name;
    $('#f-note').value = e.note || '';
    $('#nights-field').hidden = true;
    clearErrors();
    renderSheet();
    showSheet();
  }

  function readForm() {
    const c = CLASSES.find(function (x) { return x.id === sheetState.cls; });
    const spec = c && c.specs.find(function (s) { return s.name === sheetState.spec; });
    return {
      name: $('#f-name').value.replace(/\s+/g, ' ').trim(),
      class: c ? c.id : '',
      spec: spec ? spec.name : '',
      role: spec ? spec.role : '',
      status: sheetState.status,
      note: $('#f-note').value.replace(/\s+/g, ' ').trim(),
    };
  }

  function validate(data) {
    const errors = [];
    if (data.name.length < 2) errors.push(['name', 'Enter your character name.', '#f-name']);
    if (!data.class) errors.push(['class', 'Pick your class.', '#f-class input']);
    else if (!data.spec) errors.push(['spec', 'Pick your spec.', '#f-spec input']);
    if (sheetState.mode === 'signup' && !sheetState.nights.size) {
      errors.push(['nights', 'Pick at least one raid.', '#f-nights input']);
    }
    clearErrors();
    errors.forEach(function (e) { setFieldError(e[0], e[1]); });
    if (errors.length) {
      const first = $(errors[0][2]);
      if (first) first.focus();
      return false;
    }
    return true;
  }

  function skippedText(skipped, data) {
    return skipped.map(function (s) {
      const why = s.reason === 'duplicate'
        ? data.name + ' is already in as ' + classById(data.class).name
        : SKIP_REASON[s.reason] || 'not available';
      return fmtShort(runFor(s.date).date) + ' (' + why + ')';
    }).join(', ');
  }

  /** What a new sign-up adds, in words: "Signed up for Barrow Deeps on Fri 11 Dec, as late." */
  function signedUpText(created, status) {
    const what = created.length === 1 ? raidAndDay(created[0].date) : created.length + ' raids';
    if (status === 'absent') return 'The officers know you can’t make ' + what + '.';
    const how = { in: '', late: ', as late', tentative: ', as tentative', bench: ', for the bench' }[status] || '';
    return 'Signed up for ' + what + how + '.';
  }

  async function submitSheet() {
    if (sheetState.busy) return;
    const data = readForm();
    if (!validate(data)) return;
    sheetState.busy = true;
    renderSheetFoot();
    try {
      if (sheetState.mode === 'signup') {
        // Sign-ups name raids by their key, wherever the raid is now.
        const dates = sortedKeys(sheetState.nights);
        const res = await api.write('signup', Object.assign({ dates: dates }, data), loadRange());
        apply(res);
        const created = (res.result && res.result.created) || [];
        const skipped = (res.result && res.result.skipped) || [];
        if (!created.length) {
          sheetState.busy = false;
          renderNights();
          renderSheetFoot();
          sheetError('Nothing was added: ' + skippedText(skipped, data) + '.');
          render();
          return;
        }
        store.set('profile', { name: data.name, class: data.class, spec: data.spec });
        followProfile();
        closeSheet();
        let msg = signedUpText(created, data.status);
        if (skipped.length) msg += ' Skipped ' + skippedText(skipped, data) + '.';
        toast(msg);
      } else {
        apply(await api.write('update', Object.assign({ id: sheetState.id }, data), loadRange()));
        store.set('profile', { name: data.name, class: data.class, spec: data.spec });
        followProfile();
        closeSheet();
        toast('Changes saved.');
      }
      render();
    } catch (err) {
      sheetState.busy = false;
      renderSheetFoot();
      sheetError(errorText(err));
      if (err.code === 'locked' || err.code === 'not_found') refresh();
    }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    submitSheet();
  });

  form.addEventListener('change', function (e) {
    const t = e.target;
    if (t.name === 'class') {
      sheetState.cls = t.value;
      const remembered = store.get('profile', {}) || {};
      sheetState.spec = remembered.class === t.value ? remembered.spec : null;
      renderSpecGrid();
      setFieldError('class', '');
    } else if (t.name === 'spec') {
      sheetState.spec = t.value;
      setFieldError('spec', '');
    } else if (t.name === 'night') {
      if (t.checked) sheetState.nights.add(t.value);
      else sheetState.nights.delete(t.value);
      setFieldError('nights', '');
      renderSheetFoot();
    } else if (t.name === 'status') {
      sheetState.status = t.value;
      if (sheetState.mode === 'signup') renderSheetFoot();
    }
  });

  $('#f-name').addEventListener('input', function () { setFieldError('name', ''); });
  $('#f-note').addEventListener('input', updateCounter);

  sheet.addEventListener('click', async function (e) {
    if (e.target.closest('[data-close]')) {
      closeSheet();
      return;
    }
    const btn = e.target.closest('[data-sheet]');
    if (btn) {
      const what = btn.getAttribute('data-sheet');
      if (what === 'all-roles') {
        sheetState.role = null;
        renderSheetSub();
        renderClassGrid();
        renderSpecGrid();
        const first = $('#f-class input:checked') || $('#f-class input');
        if (first) first.focus();
      } else if (what === 'unsign') {
        sheetState.confirming = true;
        renderSheetFoot();
        const yes = $('[data-sheet="unsign-yes"]', sheet);
        if (yes) yes.focus();
      } else if (what === 'unsign-no') {
        sheetState.confirming = false;
        renderSheetFoot();
      } else if (what === 'unsign-yes') {
        sheetState.busy = true;
        renderSheetFoot();
        const ok = await removeSignup(sheetState.id);
        sheetState.busy = false;
        if (ok) closeSheet();
        else renderSheetFoot();
      }
      return;
    }
    if (e.target === sheet) {
      const r = sheet.getBoundingClientRect();
      const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      if (outside && !sheetState.busy) closeSheet();
    }
  });
  sheet.addEventListener('cancel', function (e) { if (sheetState.busy) e.preventDefault(); });
  sheet.addEventListener('close', onSheetClosed);

  /* ---------------------------------------------------------------- */
  /* Raid consumables (consumables.js, then the guild sheet)            */
  /* ---------------------------------------------------------------- */

  // What the board ships with. A live board swaps in the lists the officers keep in the sheet.
  const CONS_BASE = window.BOARD_CONSUMABLES && window.BOARD_CONSUMABLES.specs ? window.BOARD_CONSUMABLES : null;
  let CONS = CONS_BASE;
  let consIndex = indexItems(CONS && CONS.items);
  const CONS_GROUPS = [['flask', 'Flask'], ['elixirs', 'Elixirs'], ['jujus', 'Jujus'], ['food', 'Food'], ['weapon', 'Weapon'],
    ['ammo', 'Ammo'], ['potions', 'Potions'], ['also', 'Also bring']];
  const TYPE_PLURAL = { Flask: 'Flasks', Elixir: 'Elixirs', Juju: 'Jujus', Food: 'Food', Weapon: 'Weapon buffs',
    Potion: 'Potions', Ammo: 'Ammo', Other: 'Other' };
  // chosen: the spec came from someone's pick or sign-up, not just the first class in the list.
  // at: when the sheet last answered (0: not yet). The lists are asked for again now and then, so
  // officers' edits show up without a reload.
  const consState = { cls: null, spec: null, chosen: false, open: false, at: 0, loading: false, sig: '' };
  const CONS_EVERY = 5 * 60 * 1000;
  const shownHtml = {};

  /*
   * Officers can type names short: the board finds the item they mean, as the sheet script does.
   * In order: the exact name; the name without "the" and "of" ("Elixir of Phalanx"); the start of the
   * name next to it ("Elixir of the Grizzly or Mongoose"); the only item that starts with those words
   * ("Free Action"); the only item with that one word in its name ("Rum"). Anything else shows as typed.
   */
  const OPTIONAL = /\s*[(\[]\s*(optional|opt\.?)\s*[)\]]\s*$/i;

  /** Names match whatever the case, spacing or kind of apostrophe, as they do in the sheet script. */
  function itemKey(name) {
    return String(name || '').toLowerCase().replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').trim();
  }

  function looseKey(name) {
    return itemKey(name).replace(/\b(the|of)\b/g, ' ').replace(/\s+/g, ' ').trim();
  }

  /** "Rum (Optional)" is Rum, marked optional. */
  function splitOptional(name) {
    const s = String(name || '');
    const m = OPTIONAL.exec(s);
    return m ? { name: s.slice(0, m.index).trim(), optional: true } : { name: s.trim(), optional: false };
  }

  /** Items by name, as [name, what it does, type, "new"]. An older consumables.js keyed them by id. */
  function indexItems(items) {
    const idx = { exact: {}, loose: {}, word: {}, list: [] };
    const add = function (key, it) { if (!idx.exact[key]) idx.exact[key] = it; };
    if (Array.isArray(items)) {
      items.forEach(function (it) { if (Array.isArray(it) && it[0]) add(itemKey(it[0]), it); });
    } else if (items && typeof items === 'object') {
      Object.keys(items).forEach(function (id) {
        const it = items[id];
        if (!Array.isArray(it)) return;
        const item = [it[0], it[1], '', it[2]];
        add(itemKey(id), item);
        add(itemKey(it[0]), item);
      });
    }
    // Two items that read alike under a short name ("Elixir of Sages", "Elixir of the Sages") claim it
    // for neither.
    const claim = function (map, key, it) { map[key] = key in map && map[key] !== it ? null : it; };
    Object.keys(idx.exact).forEach(function (key) {
      const it = idx.exact[key];
      if (idx.list.indexOf(it) === -1) idx.list.push(it);
      claim(idx.loose, looseKey(it[0]), it);
      key.split(' ').forEach(function (w) { if (w.length > 2) claim(idx.word, w, it); });
    });
    return idx;
  }

  function findItem(name, others) {
    const key = itemKey(name);
    if (!key) return null;
    const idx = consIndex;
    const own = function (k) { return Object.prototype.hasOwnProperty.call(idx.exact, k) ? idx.exact[k] : null; };
    const loose = function (n) {
      const k = looseKey(n);
      return k && Object.prototype.hasOwnProperty.call(idx.loose, k) ? idx.loose[k] : null;
    };
    let hit = own(key) || loose(name);
    if (hit) return hit;
    (others || []).some(function (o) {
      const next = own(itemKey(o)) || loose(o);
      if (!next) return false;
      const words = next[0].split(' ');
      for (let cut = 1; cut < words.length && !hit; cut++) hit = own(itemKey(words.slice(0, words.length - cut).join(' ') + ' ' + name));
      return !!hit;
    });
    if (hit) return hit;
    const starts = idx.list.filter(function (it) { return itemKey(it[0]).indexOf(key + ' ') === 0; });
    if (starts.length === 1) return starts[0];
    if (key.indexOf(' ') === -1 && Object.prototype.hasOwnProperty.call(idx.word, key)) return idx.word[key];
    return null;
  }

  function aOrAn(word) { return /^[AEIOU]/.test(word) ? 'an' : 'a'; }

  /** Picks a class and spec, falling back to the class's first spec, and remembers it if asked. */
  function pickConsumes(cls, spec, remember) {
    const found = CLASSES.find(function (x) { return x.id === cls; });
    const c = found || CLASSES[0];
    if (!c) return;
    const s = c.specs.find(function (x) { return x.name === spec; }) || c.specs[0];
    consState.cls = c.id;
    consState.spec = s.name;
    consState.chosen = !!found;
    if (remember) store.set('consumes', { cls: c.id, spec: s.name });
  }

  function consItem(name, it, optional) {
    return '<span class="cons-item"><span class="cons-name">' + esc(it ? it[0] : name) +
      (it && it[3] === 'new' ? ' <span class="new-tag">New<span class="vh"> in Forever</span></span>' : '') +
      (optional ? ' <span class="opt-tag">Optional</span>' : '') + '</span>' +
      (it && it[1] ? '<span class="cons-effect">' + esc(it[1]) + '</span>' : '') + '</span>';
  }

  /**
   * A pick is one item, or [a, b] for "a or b". "(Optional)" after any of them marks the whole pick.
   * When none of the names is an item ("Stamina or Strength +20"), it reads as the officers typed it.
   */
  function consPick(pick) {
    const parts = (Array.isArray(pick) ? pick : [pick]).map(splitOptional);
    const optional = parts.some(function (p) { return p.optional; });
    const names = parts.map(function (p) { return p.name; }).filter(Boolean);
    const found = names.map(function (n) {
      return findItem(n, names.filter(function (o) { return o !== n; }));
    });
    const html = found.some(Boolean) ?
      names.map(function (n, i) { return consItem(n, found[i], optional && i === 0); }).join('<span class="cons-or">or</span>') :
      consItem(names.join(' or '), null, optional);
    return '<li class="cons-pick">' + html + '</li>';
  }

  function consListHtml() {
    const c = classById(consState.cls);
    const s = c.specs.find(function (x) { return x.name === consState.spec; });
    const data = CONS.specs[c.id + ':' + consState.spec];
    let html = '<div class="cons-spec-head" style="--c:' + esc(c.color) + '">' + (s ? icon(ROLE_ICON[s.role]) : '') +
      '<h3 class="cons-spec">' + esc(consState.spec + ' ' + c.name) + '</h3>' +
      (s ? '<span class="cons-role">' + ROLE_LABEL[s.role] + '</span>' : '') + '</div>';
    const groups = data ? CONS_GROUPS.filter(function (g) { return Array.isArray(data[g[0]]) && data[g[0]].length; }) : [];
    if (!groups.length && !(data && data.note)) return html + '<p class="cons-empty">Nothing is listed for this spec yet.</p>';
    html += '<dl class="cons-groups">' + groups.map(function (g) {
      return '<div class="cons-group"><dt class="cons-group-name">' + g[1] + '</dt><dd><ul class="cons-picks">' +
        data[g[0]].map(consPick).join('') + '</ul></dd></div>';
    }).join('') + '</dl>';
    if (data.note) html += '<p class="cons-note">' + icon('i-flag') + '<span>' + esc(data.note) + '</span></p>';
    return html;
  }

  /** "Flask of Natural Aggression" reads as "Natural Aggression" in a list of flasks. */
  function shortName(name, type) {
    const n = String(name);
    const t = String(type || '').toLowerCase();
    if (!t) return n;
    if (n.toLowerCase().indexOf(t + ' of ') === 0 && n.length > t.length + 4) return n.slice(t.length + 4);
    if (n.toLowerCase().slice(-(t.length + 1)) === ' ' + t && n.length > t.length + 1) return n.slice(0, -(t.length + 1));
    return n;
  }

  function andList(list) {
    return list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
  }

  /** The items marked new in Forever, by type: "Potions: Major Frenzy, Major Spellblasting and Major Mender’s." */
  function newInForever() {
    if (!Array.isArray(CONS.items)) return CONS.newInForever || [];
    const order = (CONS_BASE && CONS_BASE.types) || [];
    const rank = function (t) { const i = order.indexOf(t); return i === -1 ? order.length : i; };
    const byType = {};
    const types = [];
    CONS.items.forEach(function (it) {
      if (!Array.isArray(it) || it[3] !== 'new' || !it[0]) return;
      const type = it[2] || 'Other';
      if (!byType[type]) {
        byType[type] = [];
        types.push(type);
      }
      byType[type].push(shortName(it[0], type));
    });
    return types.map(function (t, i) { return [rank(t), i, t]; })
      .sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; })
      .map(function (x) { return (TYPE_PLURAL[x[2]] || x[2]) + ': ' + andList(byType[x[2]]) + '.'; });
  }

  function consAsideHtml() {
    const box = function (title, list) {
      return list && list.length ? '<section class="cons-box"><h3 class="cons-box-title">' + title + '</h3><ul class="cons-rules">' +
        list.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></section>' : '';
    };
    return box('How buffs stack in Forever', CONS.rules) + box('Jujus', CONS.jujus) + box('New in Forever', newInForever());
  }

  function consSourcesHtml() {
    const sources = (CONS.sources || []).map(function (x) {
      return '<a href="' + esc(x[1]) + '" target="_blank" rel="noopener">' + esc(x[0]) + '</a>';
    });
    const when = isDateStr(CONS.checked) ? 'Checked ' + dom(CONS.checked) + ' ' + MON_LONG[mon(CONS.checked)] + ' ' + CONS.checked.slice(0, 4) : '';
    return [when, sources.length ? 'Sources: ' + sources.join(', ') : ''].filter(Boolean).join('. ') + (when || sources.length ? '.' : '');
  }

  /** What the folded section says under its title. */
  function consSummary() {
    if (!consState.chosen) return 'Flasks, elixirs, Jujus and more for every class and spec';
    return 'What to bring as ' + aOrAn(consState.spec) + ' ' + consState.spec + ' ' + classById(consState.cls).name;
  }

  /** Writes HTML only when it changed, so a refresh from the sheet doesn't disturb what someone is reading. */
  function setHtml(id, html) {
    const el = document.getElementById(id);
    if (!el || shownHtml[id] === html) return;
    shownHtml[id] = html;
    el.innerHTML = html;
  }

  function renderConsSpecs() {
    const c = classById(consState.cls);
    $('#cons-specs').innerHTML = c.specs.map(function (s) {
      return '<label class="chip chip-spec"><input type="radio" name="cons-spec" value="' + esc(s.name) + '"' +
        (consState.spec === s.name ? ' checked' : '') + '><span class="chip-face">' + icon(ROLE_ICON[s.role]) +
        '<span class="chip-text"><span>' + esc(s.name) + '</span><small>' + ROLE_LABEL[s.role] + '</small></span></span></label>';
    }).join('');
  }

  /** The list for the picked spec, the boxes beside it, the sources and the folded summary. */
  function renderConsContent() {
    if (!CONS) return;
    setHtml('cons-list', consListHtml());
    setHtml('cons-aside', consAsideHtml());
    setHtml('cons-sources', consSourcesHtml());
    const sum = $('#cons-summary');
    if (sum) sum.textContent = consSummary();
  }

  function renderConsumables() {
    const root = $('#consumables');
    if (!root) return;
    if (!CONS || !CLASSES.length) {
      root.hidden = true;
      return;
    }
    if (!consState.cls) {
      const saved = store.get('consumes', null) || {};
      const profile = store.get('profile', null) || {};
      pickConsumes(saved.cls || profile.class, saved.cls ? saved.spec : profile.spec, false);
    }
    if (CONS.intro) $('#cons-intro').textContent = CONS.intro;
    $('#cons-classes').innerHTML = CLASSES.map(function (c) {
      return '<label class="chip chip-class" style="--c:' + esc(c.color) + '"><input type="radio" name="cons-class" value="' + esc(c.id) + '"' +
        (consState.cls === c.id ? ' checked' : '') + '><span class="chip-face"><span class="chip-swatch" aria-hidden="true"></span>' +
        esc(c.name) + '</span></label>';
    }).join('');
    renderConsSpecs();
    renderConsContent();
  }

  /** Folds the section away or opens it. Someone's own choice is remembered for their next visit. */
  function setConsOpen(open, remember) {
    consState.open = open;
    if (remember) store.set('consumes-open', open);
    const btn = $('#cons-toggle');
    const panel = $('#cons-panel');
    if (!btn || !panel) return;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    panel.hidden = !open;
    $('#consumables').classList.toggle('is-open', open);
  }

  /**
   * A live board asks the sheet for the officers' lists, and again every few minutes (or sooner when
   * someone opens the section), so their edits show up. Until the sheet answers, or while it runs an
   * older script, the board shows the lists it came with.
   */
  function loadConsumables(within) {
    if (!CONS_BASE || !api.consumables || consState.loading) return;
    if (consState.at && Date.now() - consState.at < (within || CONS_EVERY)) return;
    consState.loading = true;
    api.consumables().then(function (data) {
      consState.at = Date.now();
      const c = data && data.consumables;
      if (!c || !Array.isArray(c.items) || !c.specs || typeof c.specs !== 'object') return;
      const sig = JSON.stringify([c.items, c.specs, c.checked]);
      if (sig === consState.sig) return;
      consState.sig = sig;
      CONS = Object.assign({}, CONS_BASE, { items: c.items, specs: c.specs, checked: isDateStr(c.checked) ? c.checked : '' });
      consIndex = indexItems(CONS.items);
      renderConsContent();
    }).catch(function (err) {
      // Network trouble: try again with the next refresh.
      if (err && err.code === 'network') return;
      consState.at = Date.now();
      if (err && /unknown action/i.test(err.message || '')) {
        console.info('Raid consumables: the sheet’s web app runs an older version of the script, so the board shows the ' +
          'lists it came with. In the script editor: Deploy → Manage deployments → Edit → Version: New version → Deploy.');
      }
    }).then(function () {
      consState.loading = false;
    });
  }

  $('#consumables').addEventListener('change', function (e) {
    const t = e.target;
    if (t.name === 'cons-class') {
      pickConsumes(t.value, null, true);
      renderConsSpecs();
    } else if (t.name === 'cons-spec') {
      pickConsumes(consState.cls, t.value, true);
    } else return;
    renderConsContent();
  });

  /** Until someone picks a class here themselves, the list follows the character they last signed up with. */
  function followProfile() {
    if (!CONS || store.get('consumes', null)) return;
    const profile = store.get('profile', null) || {};
    if (profile.class === consState.cls && profile.spec === consState.spec) return;
    pickConsumes(profile.class, profile.spec, false);
    renderConsumables();
  }

  /** From a raid's card or the header: open the section, on that character's list if there is one. */
  function showConsumes(cls, spec) {
    if (cls) pickConsumes(cls, spec, true);
    renderConsumables();
    setConsOpen(true, true);
    loadConsumables(60 * 1000);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('#consumables').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    const target = $('#cons-toggle') || $('#cons-title');
    if (target) target.focus({ preventScroll: true });
  }

  /* ---------------------------------------------------------------- */
  /* Board interactions                                                 */
  /* ---------------------------------------------------------------- */

  function setHash(date) {
    try {
      history.replaceState(null, '', date ? '#' + date : location.pathname + location.search);
    } catch (e) { /* not allowed in some embeds */ }
  }

  document.addEventListener('click', function (e) {
    const t = e.target.closest('[data-action]');
    if (!t || sheet.contains(t)) return;
    const action = t.getAttribute('data-action');
    if (action === 'toggle') {
      const key = t.getAttribute('data-key');
      state.selected = state.selected === key ? null : key;
      state.touched = true;
      state.confirm = null;
      setHash(state.selected);
      render();
      if (state.selected && !wide.matches) {
        const li = t.closest('.night');
        if (li && li.getBoundingClientRect().top < 0) li.scrollIntoView({ block: 'start' });
      }
    } else if (action === 'week') {
      const i = Number(t.getAttribute('data-week'));
      if (state.week !== i) {
        state.week = i;
        state.selected = firstOpen(weeks()[i].runs);
        state.touched = true;
        state.confirm = null;
        setHash(state.selected);
        render();
      }
    } else if (action === 'signup') {
      openSignup(t.getAttribute('data-key'), null);
    } else if (action === 'slot') {
      openSignup(t.getAttribute('data-key'), t.getAttribute('data-role'));
    } else if (action === 'edit') {
      state.confirm = null;
      openEdit(t.getAttribute('data-id'));
    } else if (action === 'unsign') {
      state.confirm = t.getAttribute('data-id');
      render();
      const yes = document.querySelector('[data-focus="unsign-yes-' + state.confirm + '"]');
      if (yes) yes.focus();
    } else if (action === 'unsign-no') {
      const id = t.getAttribute('data-id');
      state.confirm = null;
      render();
      const back = document.querySelector('[data-focus="unsign-' + id + '"]');
      if (back) back.focus();
    } else if (action === 'unsign-yes') {
      removeSignup(t.getAttribute('data-id'));
    } else if (action === 'consumes') {
      e.preventDefault();
      showConsumes(t.getAttribute('data-class'), t.getAttribute('data-spec'));
    } else if (action === 'cons-toggle') {
      setConsOpen(!consState.open, true);
      if (consState.open) loadConsumables(60 * 1000);
    } else if (action === 'retry') {
      refresh();
    } else if (action === 'reset-demo' && api.reset) {
      api.reset();
      state.touched = false;
      state.loaded = false;
      refresh().then(function () { toast('Demo reset.'); });
    }
  });

  $('#refresh').addEventListener('click', function () { refresh(); });

  if (typeof wide.addEventListener === 'function') wide.addEventListener('change', render);
  else if (typeof wide.addListener === 'function') wide.addListener(render);

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && Date.now() - state.lastSync > 20000) refresh();
  });

  /* ---------------------------------------------------------------- */
  /* Start                                                              */
  /* ---------------------------------------------------------------- */

  function init() {
    if (CFG.title) {
      $('#title').textContent = CFG.title;
      document.title = CFG.title + ' raid sign-ups';
    }
    if (CFG.tagline !== undefined) $('#tagline').textContent = CFG.tagline;

    // Links name a raid by its key (#2026-12-11); where it is now is settled once the sheet answers.
    const hash = /^#(\d{4}-\d{2}-\d{2})$/.exec(location.hash);
    const wi = hash ? weekOf(hash[1]) : -1;
    if (hash) {
      state.selected = hash[1];
      state.touched = true;
      state.week = wi !== -1 ? wi : defaultWeek();
    } else {
      state.week = defaultWeek();
      state.selected = firstOpen(weeks()[state.week].runs);
    }
    render();
    renderConsumables();
    setConsOpen(location.hash === '#consumables' || store.get('consumes-open', false) === true, false);
    refresh();

    // Keep countdowns and locks current, and pick up other people's sign-ups.
    setInterval(function () { if (!sheet.open) render(); }, 30000);
    const every = Math.max(15, Number(CFG.refreshSeconds) || 45) * 1000;
    setInterval(function () {
      if (document.visibilityState === 'visible' && !sheet.open) refresh();
    }, every);
  }

  init();
})();
