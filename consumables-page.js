/* Explore the Abyss – the raid consumables page. Plain JavaScript, no build step. */
(function () {
  'use strict';

  /*
   * What each class and spec brings, from consumables.js and then from the guild sheet's Consumables
   * and Consumable items tabs. A link names a spec (consumables.html#shaman-restoration), so a list
   * can be shared on its own. The sign-up board links here with each player's own spec.
   */

  const CFG = window.BOARD_CONFIG || {};
  const CLASSES = (CFG.classes || []).map(function (c) {
    return Object.assign({}, c, { specs: c.specs.map(function (s) { return { name: s[0], role: s[1] }; }) });
  });
  const ROLE_LABEL = { tank: 'Tank', healer: 'Healer', melee: 'Melee DPS', ranged: 'Ranged DPS' };
  const ROLE_ICON = { tank: 'i-tank', healer: 'i-healer', melee: 'i-melee', ranged: 'i-ranged' };
  const MON_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  /* ---------------------------------------------------------------- */
  /* Helpers (as on the board, whose storage this page shares)          */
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

  const $ = function (sel, root) { return (root || document).querySelector(sel); };

  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function icon(id, cls) {
    return '<svg class="ico' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#' + id + '"/></svg>';
  }

  function isDateStr(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }

  function classById(id) {
    return CLASSES.find(function (c) { return c.id === id; }) ||
      { id: id, name: id ? id.charAt(0).toUpperCase() + id.slice(1) : '', color: '#c9bfa7', specs: [] };
  }

  function aOrAn(word) { return /^[AEIOU]/.test(word) ? 'an' : 'a'; }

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

  /** The sheet's lists, or an error with a code: "network" for trouble getting there. */
  async function fetchConsumables() {
    const url = CFG.apiUrl;
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 20000) : null;
    const fail = function (code, message) { const err = new Error(message); err.code = code; return err; };
    try {
      let res;
      try {
        res = await fetch(url + (url.indexOf('?') === -1 ? '?' : '&') + 'action=consumables&_=' + Date.now(),
          { signal: ctrl && ctrl.signal });
      } catch (e) {
        throw fail('network', "Can't reach the guild sheet.");
      }
      if (!res.ok) throw fail('network', 'The sheet answered with an error (' + res.status + ').');
      let data;
      try { data = await res.json(); } catch (e) { throw fail('network', "The sheet's answer couldn't be read."); }
      if (!data || data.ok !== true) throw fail((data && data.code) || 'server', (data && data.error) || 'The sheet refused the request.');
      return data;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /* ---------------------------------------------------------------- */
  /* The lists                                                          */
  /* ---------------------------------------------------------------- */

  // What the page ships with. A live page swaps in the lists the officers keep in the sheet.
  const CONS_BASE = window.BOARD_CONSUMABLES && window.BOARD_CONSUMABLES.specs ? window.BOARD_CONSUMABLES : null;
  let CONS = CONS_BASE;
  let consIndex = indexItems(CONS && CONS.items);
  const CONS_GROUPS = [['flask', 'Flask'], ['elixirs', 'Elixirs'], ['jujus', 'Jujus'], ['food', 'Food'], ['weapon', 'Weapon'],
    ['ammo', 'Ammo'], ['potions', 'Potions'], ['also', 'Also bring']];
  const TYPE_PLURAL = { Flask: 'Flasks', Elixir: 'Elixirs', Juju: 'Jujus', Food: 'Food', Weapon: 'Weapon buffs',
    Potion: 'Potions', Ammo: 'Ammo', Other: 'Other' };
  // at: when the sheet last answered (0: not yet). The lists are asked for again now and then, so
  // officers' edits show up without a reload.
  const consState = { cls: null, spec: null, at: 0, loading: false, sig: '' };
  const CONS_EVERY = 5 * 60 * 1000;
  const shownHtml = {};

  /*
   * Officers can type names short: the page finds the item they mean, as the sheet script does.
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

  // "+30 Strength; doesn't stack with the Grizzly": the part about what it doesn't stack with gets a
  // line of its own, so nobody drinks two buffs where only one counts.
  const NO_STACK = /\b(doesn[’']?t|does not|don[’']?t|do not|won[’']?t|will not|can[’']?t|cannot)\s+stack\b/i;

  function effectHtml(text) {
    const parts = String(text || '').split(/\s*;\s*/).filter(Boolean);
    const warn = parts.filter(function (p) { return NO_STACK.test(p); });
    const rest = parts.filter(function (p) { return !NO_STACK.test(p); });
    return (rest.length ? '<span class="cons-effect">' + esc(rest.join('; ')) + '</span>' : '') +
      warn.map(function (p) {
        return '<span class="cons-warn">' + icon('i-alert') + '<span>' + esc(p.charAt(0).toUpperCase() + p.slice(1)) + '</span></span>';
      }).join('');
  }

  function consItem(name, it, optional) {
    return '<span class="cons-item"><span class="cons-name">' + esc(it ? it[0] : name) +
      (it && it[3] === 'new' ? ' <span class="new-tag">New<span class="vh"> in Forever</span></span>' : '') +
      (optional ? ' <span class="opt-tag">Optional</span>' : '') + '</span>' +
      (it && it[1] ? effectHtml(it[1]) : '') + '</span>';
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
      '<h2 class="cons-spec">' + esc(consState.spec + ' ' + c.name) + '</h2>' +
      (s ? '<span class="cons-role">' + ROLE_LABEL[s.role] + '</span>' : '') +
      '<button class="link-btn cons-share" type="button" data-action="share">' + icon('i-link') + shareLabel() + '</button></div>';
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
      return list && list.length ? '<section class="cons-box"><h2 class="cons-box-title">' + title + '</h2><ul class="cons-rules">' +
        list.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></section>' : '';
    };
    return box('How buffs stack in Forever', CONS.rules) + box('Jujus', CONS.jujus) + box('New in Forever', newInForever());
  }

  function consSourcesHtml() {
    const sources = (CONS.sources || []).map(function (x) {
      return '<a href="' + esc(x[1]) + '" target="_blank" rel="noopener">' + esc(x[0]) + '</a>';
    });
    const day = CONS.checked;
    const when = isDateStr(day) ? 'Checked ' + Number(day.slice(8, 10)) + ' ' + MON_LONG[Number(day.slice(5, 7)) - 1] + ' ' + day.slice(0, 4) : '';
    return [when, sources.length ? 'Sources: ' + sources.join(', ') : ''].filter(Boolean).join('. ') + (when || sources.length ? '.' : '');
  }

  /** Writes HTML only when it changed, so a refresh from the sheet doesn't disturb what someone is reading. */
  function setHtml(id, html) {
    const el = document.getElementById(id);
    if (!el || shownHtml[id] === html) return;
    shownHtml[id] = html;
    el.innerHTML = html;
  }

  /* ---------------------------------------------------------------- */
  /* Which list: the link, then someone's own pick, then their character */
  /* ---------------------------------------------------------------- */

  /** "shaman-restoration", "druid-feral-bear": how a link names a spec. */
  function slugOf(cls, spec) {
    return (cls + '-' + spec).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  /** The class and spec a link names, or null. */
  function fromHash() {
    const want = decodeURIComponent(location.hash.replace(/^#/, '')).toLowerCase();
    if (!want) return null;
    for (let i = 0; i < CLASSES.length; i++) {
      const c = CLASSES[i];
      for (let j = 0; j < c.specs.length; j++) {
        if (slugOf(c.id, c.specs[j].name) === want) return { cls: c.id, spec: c.specs[j].name };
      }
      if (want === c.id) return { cls: c.id, spec: null };
    }
    return null;
  }

  /** Picks a class and spec, falling back to the class's first spec. */
  function pickConsumes(cls, spec) {
    const c = CLASSES.find(function (x) { return x.id === cls; }) || CLASSES[0];
    if (!c) return;
    const s = c.specs.find(function (x) { return x.name === spec; }) || c.specs[0];
    consState.cls = c.id;
    consState.spec = s.name;
  }

  /** The address names the list on screen, so it can be copied as it is. */
  function showInAddress() {
    try {
      history.replaceState(null, '', '#' + slugOf(consState.cls, consState.spec));
    } catch (e) { /* some embedded previews don't allow it */ }
  }

  function pageUrl() {
    return location.href.replace(/#.*$/, '') + '#' + slugOf(consState.cls, consState.spec);
  }

  /** On phones the system's share sheet; elsewhere the link goes on the clipboard. */
  function canShare() {
    return typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;
  }

  function shareLabel() { return canShare() ? 'Share this list' : 'Copy link'; }

  function shareList() {
    const what = consState.spec + ' ' + classById(consState.cls).name;
    const url = pageUrl();
    showInAddress();
    if (canShare()) {
      navigator.share({ title: 'What to bring as ' + aOrAn(what) + ' ' + what, url: url }).catch(function () { /* closed */ });
      return;
    }
    const copied = function () { toast('Link to the ' + what + ' list copied.'); };
    const failed = function () { toast('Couldn’t copy the link. It’s in the address bar: copy it from there.', 'error'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(copied, failed);
    else failed();
  }

  /* ---------------------------------------------------------------- */
  /* Drawing                                                            */
  /* ---------------------------------------------------------------- */

  function renderConsSpecs() {
    const c = classById(consState.cls);
    $('#cons-specs').innerHTML = c.specs.map(function (s) {
      return '<label class="chip chip-spec"><input type="radio" name="cons-spec" value="' + esc(s.name) + '"' +
        (consState.spec === s.name ? ' checked' : '') + '><span class="chip-face">' + icon(ROLE_ICON[s.role]) +
        '<span class="chip-text"><span>' + esc(s.name) + '</span><small>' + ROLE_LABEL[s.role] + '</small></span></span></label>';
    }).join('');
  }

  /** The list for the picked spec, the boxes beside it and the sources. */
  function renderConsContent() {
    if (!CONS) return;
    setHtml('cons-list', consListHtml());
    setHtml('cons-aside', consAsideHtml());
    setHtml('cons-sources', consSourcesHtml());
    document.title = consState.spec + ' ' + classById(consState.cls).name + ' raid consumables';
  }

  function renderClasses() {
    $('#cons-classes').innerHTML = CLASSES.map(function (c) {
      return '<label class="chip chip-class" style="--c:' + esc(c.color) + '"><input type="radio" name="cons-class" value="' + esc(c.id) + '"' +
        (consState.cls === c.id ? ' checked' : '') + '><span class="chip-face"><span class="chip-swatch" aria-hidden="true"></span>' +
        esc(c.name) + '</span></label>';
    }).join('');
  }

  function renderAll() {
    renderClasses();
    renderConsSpecs();
    renderConsContent();
  }

  /* ---------------------------------------------------------------- */
  /* The sheet                                                          */
  /* ---------------------------------------------------------------- */

  /**
   * A live page asks the sheet for the officers' lists, and again every few minutes, so their edits
   * show up without a reload. Until the sheet answers, or while it runs an older script, the page
   * shows the lists it came with.
   */
  function loadConsumables(within) {
    if (!CONS_BASE || !CFG.apiUrl || consState.loading) return;
    if (consState.at && Date.now() - consState.at < (within || CONS_EVERY)) return;
    consState.loading = true;
    fetchConsumables().then(function (data) {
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
      // Network trouble: try again with the next round.
      if (err && err.code === 'network') return;
      consState.at = Date.now();
      if (err && /unknown action/i.test(err.message || '')) {
        console.info('Raid consumables: the sheet’s web app runs an older version of the script, so the page shows the ' +
          'lists it came with. In the script editor: Deploy → Manage deployments → Edit → Version: New version → Deploy.');
      }
    }).then(function () {
      consState.loading = false;
    });
  }

  /* ---------------------------------------------------------------- */
  /* Start                                                              */
  /* ---------------------------------------------------------------- */

  $('#consumables').addEventListener('change', function (e) {
    const t = e.target;
    if (t.name === 'cons-class') {
      pickConsumes(t.value, null);
      renderConsSpecs();
    } else if (t.name === 'cons-spec') {
      pickConsumes(consState.cls, t.value);
    } else return;
    store.set('consumes', { cls: consState.cls, spec: consState.spec });
    showInAddress();
    renderConsContent();
  });

  $('#consumables').addEventListener('click', function (e) {
    const t = e.target.closest('[data-action="share"]');
    if (t) shareList();
  });

  // Someone follows a second link, or goes back to one.
  window.addEventListener('hashchange', function () {
    const want = fromHash();
    if (!want || (want.cls === consState.cls && (want.spec || consState.spec) === consState.spec)) return;
    pickConsumes(want.cls, want.spec);
    renderAll();
  });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') loadConsumables(60 * 1000);
  });

  function init() {
    const root = $('#consumables');
    if (!CONS || !CLASSES.length) {
      root.innerHTML = '<p class="cons-empty">The lists are missing: consumables.js or config.js didn’t load.</p>';
      return;
    }
    if (CFG.title) {
      $('#back-link').lastChild.textContent = CFG.title + ' raid sign-ups';
    }
    if (CONS.intro) $('#cons-intro').textContent = CONS.intro;
    // A link's spec first; then what someone last picked here; then the character they last signed up with.
    const linked = fromHash();
    const saved = store.get('consumes', null) || {};
    const profile = store.get('profile', null) || {};
    if (linked) pickConsumes(linked.cls, linked.spec);
    else if (saved.cls) pickConsumes(saved.cls, saved.spec);
    else pickConsumes(profile.class, profile.spec);
    if (linked) showInAddress();
    renderAll();
    loadConsumables();
    setInterval(function () { if (document.visibilityState === 'visible') loadConsumables(); }, 60 * 1000);
  }

  init();
})();
