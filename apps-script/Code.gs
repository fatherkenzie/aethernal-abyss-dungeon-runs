/**
 * Explore the Abyss – raid sign-up board backend (Google Apps Script).
 *
 * This script lives inside your Google Sheet (Extensions > Apps Script) and is
 * published as a web app. The board on GitHub Pages reads and writes through it.
 *
 * First time:   run setup() once, then Deploy > New deployment > Web app,
 *               Execute as: Me, Who has access: Anyone. Copy the /exec URL.
 * After edits:  run setup() again, then Deploy > Manage deployments > Edit (pencil)
 *               > Version: New version > Deploy. The URL stays the same.
 *
 * Tabs:
 *   Roster   – every upcoming raid in columns: Tanks, Healers, Melee DPS, Ranged DPS, then Bench,
 *              Tentative and Can't make it. Drag a name into another column to change that
 *              player's role or status; the board follows within a minute.
 *   Signups  – the data, one row per character per raid. "Night" links a sign-up to its raid.
 *   Schedule – one row per raid, this week and next. Change Date or Time to move a raid (its
 *              sign-ups move with it), Raid to run another one that night, or add a Message.
 *              Delete a row to put that raid back to normal.
 *   Archive  – past weeks, moved out of Signups automatically.
 */

const SETTINGS = {
  title: 'Explore the Abyss',  // heading of the Roster tab
  timeZone: 'Europe/Berlin',   // realm/server time
  startTime: '20:00',          // regular start; each raid locks at its own start time
  // The weekly raids. day: 1 = Monday ... 7 = Sunday. The targets decide the open spots.
  raids: [
    { day: 5, name: 'Barrow Deeps', size: 10, tanks: 2, healers: 3, dps: 5 },
    { day: 7, name: 'Hyjal Summit', size: 20, tanks: 3, healers: 5, dps: 12 }
  ],
  maxDaysAhead: 14,            // how far ahead people can sign up
  maxPerNight: 60              // safety limit against accidental floods
};
const RAID_DAYS = SETTINGS.raids.map(function (r) { return r.day; });

const ROSTER_TAB = 'Roster';
const SIGNUPS_TAB = 'Signups';
const SCHEDULE_TAB = 'Schedule';
const ARCHIVE_TAB = 'Archive';
const DUNGEON_ARCHIVE_TAB = 'Dungeon archive';
const LEGACY_OVERVIEW_TAB = 'Overview';
const LEGACY_NIGHTS_TAB = 'Nights';

// Signups columns in sheet order. The script reads them by position; labels are for people.
const SIGNUP_COLUMNS = [
  { key: 'id', label: 'ID', width: 90, hidden: true, aliases: ['id'],
    note: 'Filled in by the board. Leave it empty for rows you add by hand.' },
  { key: 'date', label: 'Night', width: 100, aliases: ['date', 'night'],
    note: 'The raid\'s regular night, written like 2026-12-11. If the raid was moved, the Schedule tab has its new date.' },
  { key: 'name', label: 'Character', width: 140, aliases: ['name', 'character'] },
  { key: 'class', label: 'Class', width: 95, aliases: ['class'] },
  { key: 'spec', label: 'Spec', width: 120, aliases: ['spec'] },
  { key: 'role', label: 'Role', width: 85, aliases: ['role'],
    note: 'Tank, Healer, Melee or Ranged: the Roster column they sit in.' },
  { key: 'status', label: 'Status', width: 115, aliases: ['status'],
    note: 'I\'m in, Late, Tentative, Bench or Can\'t make it. Late still counts toward the raid; the others are listed apart.' },
  { key: 'note', label: 'Note', width: 260, aliases: ['note'] },
  { key: 'created', label: 'Signed up', width: 170, hidden: true, aliases: ['created', 'signed up'] },
  { key: 'updated', label: 'Changed', width: 170, hidden: true, aliases: ['updated', 'changed'] },
  { key: 'owner', label: 'Device', width: 120, hidden: true, aliases: ['owner', 'device'] }
];
const SIGNUP_KEYS = SIGNUP_COLUMNS.map(function (c) { return c.key; });

const SCHEDULE_COLUMNS = [
  { label: 'Run', width: 100, aliases: ['run'],
    note: 'The raid\'s regular night. Sign-ups are linked to it, so leave it as it is and change Date instead. ' +
      'To add an extra raid, put its date here in a new row and pick the Raid.' },
  { label: 'Date', width: 150, aliases: ['date'],
    note: 'Change this to move the raid to another day. Its sign-ups move with it. Double-click for a calendar. ' +
      'To put a raid back to its regular night and time, delete its row.' },
  { label: 'Time', width: 80, aliases: ['time'],
    note: 'Start time in server time, 24-hour, like 20:00. Sign-ups for this raid close at this time.' },
  { label: 'Raid', width: 160, aliases: ['raid'],
    note: 'Which raid runs that night. Pick another one to swap it for this week only.' },
  { label: 'Message', width: 340, aliases: ['message', 'note'],
    note: 'Optional. Shown at the top of this raid on the board.' }
];
const SCHEDULE_HELP = 'To move a raid, change its Date or Time. Its sign-ups move with it.';

// The Roster tab: column A (hidden) links each row to its raid, then one column per place a player can be.
const ROSTER_COLUMNS = [
  { kind: 'role', role: 'tank', label: 'Tanks', width: 150 },
  { kind: 'role', role: 'healer', label: 'Healers', width: 150 },
  { kind: 'role', role: 'melee', label: 'Melee DPS', width: 150 },
  { kind: 'role', role: 'ranged', label: 'Ranged DPS', width: 150 },
  { kind: 'status', status: 'bench', label: 'Bench', width: 140 },
  { kind: 'status', status: 'tentative', label: 'Tentative', width: 140 },
  { kind: 'status', status: 'absent', label: 'Can\'t make it', width: 140 }
];
const ROSTER_HELP = 'Drag a name to another column to change their role or status; the board follows within a minute. ' +
  'To take someone off, delete their row in Signups.';

const CLASS_NAMES = {
  druid: 'Druid', hunter: 'Hunter', mage: 'Mage', paladin: 'Paladin', priest: 'Priest',
  rogue: 'Rogue', shaman: 'Shaman', warlock: 'Warlock', warrior: 'Warrior'
};
const ROLE_NAMES = { tank: 'Tank', healer: 'Healer', melee: 'Melee', ranged: 'Ranged' };
const STATUS_NAMES = { in: 'I\'m in', late: 'Late', tentative: 'Tentative', bench: 'Bench', absent: 'Can\'t make it' };
const CLASSES = Object.keys(CLASS_NAMES);
const ROLES = Object.keys(ROLE_NAMES);
const STATUSES = Object.keys(STATUS_NAMES);
const LIMITS = { name: 24, spec: 24, note: 80, message: 200, datesPerRequest: 10, rangeDays: 42 };

// Colours for the sheet: the board's indigo and arcane blue, on a light page.
const LOOK = {
  dark: '#15142d', header: '#26244d', accent: '#8fb2ff', light: '#ecebfb', muted: '#b3add6',
  run: '#e7e5f8', head: '#f4f3fc', band: '#f6f5fd', white: '#ffffff', open: '#fff1e6', rule: '#b3add6',
  ink: '#1f1d3a', soft: '#6f6a92', ready: '#1e7d5a', needs: '#b0482f'
};
// Class colours, darkened so names stay readable on white.
const CLASS_INK = {
  druid: '#c25e00', hunter: '#4f7a24', mage: '#1d7fa6', paladin: '#b8417a', priest: '#5f5f5f',
  rogue: '#8f7c00', shaman: '#0b5fb8', warlock: '#5450c0', warrior: '#8a6a43'
};
const ROLE_INK = { tank: '#1f5fa8', healer: '#1e7d5a', melee: '#b23b2e', ranged: '#7a4fb0' };

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September',
  'October', 'November', 'December'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* ------------------------------------------------------------------ */
/* Entry points                                                         */
/* ------------------------------------------------------------------ */

/** Run from the editor (or the menu): creates and styles the tabs, then builds the Roster. */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const lock = lock_(10000);
  try {
    ensureTabs_();
    const signups = ss.getSheetByName(SIGNUPS_TAB);
    styleSignups_(signups);
    normalizeSignups_(signups);
    signups.setTabColor(LOOK.header);
    styleSchedule_(ss.getSheetByName(SCHEDULE_TAB));
    styleSignups_(ensureArchive_());
    styleRoster_(ensureRoster_());
    tidy_();
  } finally {
    if (lock) lock.releaseLock();
  }
  return 'Ready: Roster, Signups, Schedule and Archive are set up for raids.';
}

/** Adds the "Sign-up board" menu and brings the Roster up to date whenever the sheet is opened. */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Sign-up board')
    .addItem('Refresh roster', 'refreshRoster')
    .addItem('Tidy up the tabs', 'setup')
    .addToUi();
  try {
    maintain_();
  } catch (err) {
    console.error(err);
  }
}

/**
 * Officers work in the sheet: a drag in Roster moves a player, an edit in Signups or Schedule
 * changes the data. Either way the other tabs and the board follow.
 */
function onEdit(e) {
  const range = e && e.range;
  const name = range ? range.getSheet().getName() : '';
  try {
    if (name === ROSTER_TAB) {
      withLock_(function () { syncRoster_({ prefer: range }); });
    } else if (name === SIGNUPS_TAB) {
      // A Role or Status just typed in Signups wins over a Roster move of the same player.
      const skip = {};
      const left = range.getColumn();
      if (left <= 7 && left + range.getNumColumns() - 1 >= 6) {
        const first = range.getRow();
        readSignups_().forEach(function (s) {
          if (s.row >= first && s.row < first + range.getNumRows()) skip[s.id] = true;
        });
      }
      withLock_(function () { syncRoster_({ skipIds: skip }); });
    } else if (name === SCHEDULE_TAB) {
      try { explainScheduleEdit_(range); } catch (err) { console.error(err); }
      withLock_(function () { syncRoster_({}); });
    }
  } catch (err) {
    console.error(err);
  }
}

/** Menu: Sign-up board > Refresh roster */
function refreshRoster() {
  maintain_();
  SpreadsheetApp.getActiveSpreadsheet().toast('The roster is up to date.', 'Sign-up board', 3);
}

function doGet(e) {
  return respond_(function () {
    const p = (e && e.parameter) || {};
    const action = p.action || 'list';
    if (action !== 'list') throw fail_('bad_request', 'Unknown action.');
    try {
      if (needsMigration_()) withLock_(function () { ensureTabs_(); tidy_(); }, 10000);
      else pickUpRosterMoves_();
    } catch (err) {
      console.error(err);
    }
    return listPayload_(p.from, p.to, p.token);
  });
}

function doPost(e) {
  return respond_(function () {
    let body;
    try {
      body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    } catch (err) {
      throw fail_('bad_request', 'The request could not be read.');
    }
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(20000)) throw fail_('busy', 'The sheet is busy. Try again in a moment.');
    try {
      ensureTabs_();
      // Officers' moves in the Roster come first, so a sign-up never undoes them.
      let slots = {};
      try {
        const plan = planRoster_({});
        applyRoster_(plan);
        slots = plan.slots;
      } catch (err) {
        console.error(err);
      }
      let result;
      if (body.action === 'signup') result = signup_(body);
      else if (body.action === 'update') result = update_(body);
      else if (body.action === 'remove') result = remove_(body);
      else throw fail_('bad_request', 'Unknown action.');
      SpreadsheetApp.flush();
      afterWrite_(slots);
      const payload = listPayload_(body.from, body.to, body.token);
      payload.result = result;
      return payload;
    } finally {
      lock.releaseLock();
    }
  });
}

/* ------------------------------------------------------------------ */
/* Actions                                                              */
/* ------------------------------------------------------------------ */

/**
 * Raids whose (possibly moved) date falls in the range, with their sign-ups.
 * Sign-ups are linked to a raid by its key: the raid's regular night ("Night" in Signups).
 */
function listPayload_(from, to, token) {
  const range = range_(from, to);
  const owner = typeof token === 'string' && token ? ownerKey_(token.slice(0, 128)) : '';
  const runs = runsBetween_(range.from, range.to, readSchedule_());
  const keys = {};
  runs.forEach(function (r) { keys[r.key] = true; });
  const signups = readSignups_()
    .filter(function (r) { return keys[r.date]; })
    .map(function (r) {
      return {
        id: r.id, date: r.date, name: r.name, class: r.class, spec: r.spec, role: r.role, status: r.status,
        note: r.note, created: r.created, mine: !!owner && r.owner === owner,
        dungeons: [] // for boards from the dungeon days
      };
    });
  return {
    ok: true,
    now: nowKey_(),
    settings: {
      timeZone: SETTINGS.timeZone,
      startTime: SETTINGS.startTime,
      days: RAID_DAYS,
      raids: SETTINGS.raids.map(function (r) {
        return { day: r.day, name: r.name, size: r.size, tanks: r.tanks, healers: r.healers, dps: r.dps };
      })
    },
    runs: runs.map(publicRun_),
    signups: signups,
    // for boards from the dungeon days: the raid shows as the organiser's pick
    nights: runs.map(function (r) { return { date: r.key, dungeon: r.raid, message: r.message }; })
  };
}

function signup_(body) {
  const owner = ownerKey_(requireToken_(body.token));
  const player = cleanPlayer_(body, 'in');
  const keys = Array.isArray(body.dates) ? body.dates.slice(0, LIMITS.datesPerRequest) : [];
  if (!keys.length) throw fail_('invalid', 'Pick at least one night.');

  const rows = readSignups_();
  const schedule = readSchedule_();
  const sheet = tab_(SIGNUPS_TAB);
  const stamp = now_().toISOString();
  const created = [];
  const skipped = [];
  const seen = {};

  keys.forEach(function (raw) {
    const key = String(raw);
    if (seen[key]) return;
    seen[key] = true;

    const problem = nightProblem_(key, false, schedule);
    if (problem) { skipped.push({ date: key, reason: problem }); return; }

    // Only the exact same character twice on one raid is skipped.
    const sameRun = rows.filter(function (r) { return r.date === key; });
    if (sameRun.some(function (r) { return sameCharacter_(r, player); })) {
      skipped.push({ date: key, reason: 'duplicate' });
      return;
    }
    if (sameRun.length >= SETTINGS.maxPerNight) { skipped.push({ date: key, reason: 'full' }); return; }

    const id = Utilities.getUuid();
    sheet.appendRow(rowValues_({
      id: id, date: key, name: player.name, class: CLASS_NAMES[player.class], spec: player.spec,
      role: ROLE_NAMES[player.role], status: STATUS_NAMES[player.status], note: player.note,
      created: stamp, updated: stamp, owner: owner
    }));
    created.push({ id: id, date: key });
  });

  return { created: created, skipped: skipped };
}

function update_(body) {
  const owner = ownerKey_(requireToken_(body.token));
  const rows = readSignups_();
  const row = findRow_(rows, body.id);
  if (row.owner !== owner) throw notYours_();
  // A board from the dungeon days sends no status: keep the one on file.
  const player = cleanPlayer_(body, row.status);

  const problem = nightProblem_(row.date, true, readSchedule_());
  if (problem) throw fail_(problem, problemMessage_(problem));

  const clash = rows.some(function (r) {
    return r.date === row.date && r.id !== row.id && sameCharacter_(r, player);
  });
  if (clash) throw fail_('duplicate', player.name + ' is already signed up for that raid with that class.');

  const sheet = tab_(SIGNUPS_TAB);
  checkRowStillMatches_(sheet, row);
  const values = rowValues_({
    id: row.rawId, date: row.date, name: player.name, class: CLASS_NAMES[player.class], spec: player.spec,
    role: ROLE_NAMES[player.role], status: STATUS_NAMES[player.status], note: player.note,
    created: row.rawCreated, updated: now_().toISOString(), owner: owner
  });
  sheet.getRange(row.row, 1, 1, values.length).setValues([values]);
  return { updated: row.id };
}

function remove_(body) {
  const owner = ownerKey_(requireToken_(body.token));
  const rows = readSignups_();
  const row = findRow_(rows, body.id);
  if (row.owner !== owner) throw notYours_();

  const problem = nightProblem_(row.date, true, readSchedule_());
  if (problem) throw fail_(problem, problemMessage_(problem));

  const sheet = tab_(SIGNUPS_TAB);
  checkRowStillMatches_(sheet, row);
  sheet.deleteRow(row.row);
  return { removed: row.id };
}

/* ------------------------------------------------------------------ */
/* Raids and rules                                                      */
/* ------------------------------------------------------------------ */

/** The raid that normally runs on this date's weekday, if any. */
function regularRaid_(date) {
  return SETTINGS.raids.filter(function (r) { return r.day === isoDay_(date); })[0] || null;
}

/** Size and role targets for a raid name; an unknown raid gets a plain headcount. */
function raidInfo_(name) {
  const n = String(name || '').toLowerCase();
  return SETTINGS.raids.filter(function (r) { return r.name.toLowerCase() === n; })[0] || null;
}

/** A raid's actual date and time: its Schedule row if there is one, otherwise its regular night. */
function runOf_(r) {
  const regular = regularRaid_(r.key);
  return {
    key: r.key,
    date: r.date || r.key,
    time: r.time || SETTINGS.startTime,
    raid: r.raid || (regular ? regular.name : ''),
    message: r.message || ''
  };
}

/** What the board gets for a raid: when, which, how big and what it aims for per role. */
function publicRun_(run) {
  const info = raidInfo_(run.raid);
  return {
    key: run.key, date: run.date, time: run.time, raid: run.raid, message: run.message,
    size: info ? info.size : 0,
    tanks: info ? info.tanks : 0,
    healers: info ? info.healers : 0,
    dps: info ? info.dps : 0,
    dungeon: run.raid // for boards from the dungeon days
  };
}

/** The raid with this key, or null if there's no such raid. */
function runForKey_(key, schedule) {
  const row = schedule.filter(function (r) { return r.key === key; })[0];
  if (row) return runOf_(row);
  if (isDate_(key) && regularRaid_(key)) return runOf_({ key: key });
  return null;
}

/** Every raid whose actual date falls between from and to, in start-time order. */
function runsBetween_(from, to, schedule) {
  const byKey = {};
  schedule.forEach(function (r) { if (!byKey[r.key]) byKey[r.key] = r; });
  const out = [];
  Object.keys(byKey).forEach(function (k) {
    const run = runOf_(byKey[k]);
    if (run.date >= from && run.date <= to) out.push(run);
  });
  for (let d = from; d <= to; d = addDays_(d, 1)) {
    if (regularRaid_(d) && !byKey[d]) out.push(runOf_({ key: d }));
  }
  return out.sort(byRunTime_);
}

function byRunTime_(a, b) {
  const x = a.date + 'T' + a.time;
  const y = b.date + 'T' + b.time;
  if (x !== y) return x < y ? -1 : 1;
  return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
}

/** Returns '' when the raid can take this change, otherwise a reason code. */
function nightProblem_(key, existing, schedule) {
  if (!isDate_(key)) return 'invalid';
  const run = runForKey_(key, schedule);
  if (!run) return existing ? '' : 'not_a_run_day';
  if (nowKey_() >= run.date + 'T' + run.time) return 'locked';
  if (existing) return '';
  if (daysBetween_(nowKey_().slice(0, 10), run.date) > SETTINGS.maxDaysAhead) return 'too_far';
  return '';
}

/** Same name and same class: the same character, whoever's device it came from. */
function sameCharacter_(row, player) {
  return row.name.toLowerCase() === player.name.toLowerCase() && row.class === player.class;
}

function problemMessage_(code) {
  const messages = {
    locked: 'That raid has already started, so its sign-ups are locked.',
    too_far: 'Sign-ups open up to two weeks ahead.',
    not_a_run_day: 'There is no raid on that day.',
    invalid: 'That date is not valid.'
  };
  return messages[code] || 'That night cannot be changed.';
}

/** After an officer edits the Schedule: says in the sheet what the change did, or what went wrong. */
function explainScheduleEdit_(range) {
  const top = range.getRow();
  const rows = range.getNumRows();
  if (top + rows - 1 < 2) return; // the header row
  if (top < 2 || rows > 1) {
    scheduleToast_('Schedule updated. The board shows the changes within a minute.');
    return;
  }
  const sh = range.getSheet();
  const layout = scheduleLayout_(sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0]);
  if (layout.date === -1) return;
  const first = range.getColumn() - 1;
  const touches = function (c) { return c !== -1 && c >= first && c < first + range.getNumColumns(); };
  const row = readSchedule_().filter(function (r) { return r.row === top; })[0];
  if (touches(layout.key)) {
    // A new row on a night without a regular raid, and without sign-ups yet: an extra raid.
    if (row && !regularRaid_(row.key) && !readSignups_().some(function (x) { return x.date === row.key; })) {
      const extra = runOf_(row);
      scheduleToast_('Extra raid on ' + fmtLong_(extra.date) + ' at ' + extra.time +
        (extra.raid ? ': ' + extra.raid + '.' : '. Pick which raid in the Raid column.') +
        ' The board shows it within a minute.');
      return;
    }
    scheduleToast_('Run is the raid’s regular night and links its sign-ups. To move a raid, change its Date ' +
      'instead. Ctrl+Z (⌘Z on a Mac) undoes this edit.');
    return;
  }
  if (!row) return;
  const run = runOf_(row);
  if (touches(layout.raid)) {
    if (!run.raid) return;
    const info = raidInfo_(run.raid);
    scheduleToast_(info
      ? fmtLong_(run.date) + ' is now a ' + info.name + ' night, for ' + info.size + ' players.'
      : '“' + run.raid + '” isn’t one of the raids in the script’s settings, so the board shows a plain ' +
        'headcount for it, without open spots per role.');
    return;
  }
  if (!touches(layout.date) && !touches(layout.time)) return; // Message: the board shows it
  if (row.badDate) {
    scheduleToast_('Couldn’t read “' + row.badDate + '” as a date. Double-click the cell to pick one. ' +
      'Until then, the raid stays on ' + fmtLong_(run.key) + '.');
    return;
  }
  if (row.badTime) {
    scheduleToast_('Couldn’t read “' + row.badTime + '” as a time. Type it like 20:00. ' +
      'Until then, the raid starts at ' + run.time + '.');
    return;
  }

  const what = (run.raid || 'The raid') + ' (' + fmtLong_(run.key) + ')';
  let msg;
  if (run.date === run.key && run.time === SETTINGS.startTime) {
    msg = what + ' is back on its regular night, at ' + run.time + '.';
  } else {
    msg = what + ' is now ' + (run.date === run.key ? 'at ' : 'on ' + fmtLong_(run.date) + ' at ') +
      run.time + ' server time.';
    const n = readSignups_().filter(function (s) { return s.date === run.key; }).length;
    if (n) msg += n === 1 ? ' Its sign-up moves with it.' : ' Its ' + n + ' sign-ups move with it.';
  }
  const today = nowKey_().slice(0, 10);
  if (nowKey_() >= run.date + 'T' + run.time) {
    msg += ' That time has already passed, so sign-ups for this raid are closed.';
  } else if (run.date > addDays_(addDays_(today, 1 - isoDay_(today)), 13)) {
    msg += ' The board shows this week and next, so the raid appears there once its week comes up.';
  } else {
    msg += ' The board updates within a minute.';
  }
  scheduleToast_(msg);
}

function scheduleToast_(msg) {
  SpreadsheetApp.getActiveSpreadsheet().toast(msg, 'Schedule', 10);
}

/** fallbackStatus: what a request without a status means (new sign-ups: in; edits: unchanged). */
function cleanPlayer_(b, fallbackStatus) {
  const name = clean_(b.name, LIMITS.name);
  if (name.length < 2) throw fail_('invalid', 'Enter a character name.');
  const cls = String(b.class || '').toLowerCase();
  if (CLASSES.indexOf(cls) === -1) throw fail_('invalid', 'Pick a class.');
  const spec = clean_(b.spec, LIMITS.spec);
  const role = String(b.role || '').toLowerCase();
  if (!spec || ROLES.indexOf(role) === -1) throw fail_('invalid', 'Pick a spec.');
  const status = STATUSES.indexOf(String(b.status || '')) !== -1 ? String(b.status) : fallbackStatus;
  return { name: name, class: cls, spec: spec, role: role, status: status, note: clean_(b.note, LIMITS.note) };
}

/** Reads a status as people type it: "I'm in", "late", "Can’t make it", "absent"... */
function statusId_(text) {
  const t = toText_(text).toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ');
  if (!t) return 'in';
  if (t === 'late') return 'late';
  if (t === 'tentative' || t === 'maybe') return 'tentative';
  if (t === 'bench' || t === 'benched' || t === 'standby') return 'bench';
  if (t === 'cant make it' || t === 'absent' || t === 'absence' || t === 'out' || t === 'no') return 'absent';
  return 'in';
}

function requireToken_(token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{16,128}$/.test(token)) {
    throw fail_('invalid', 'This browser has no device key. Reload the page and try again.');
  }
  return token;
}

function notYours_() {
  return fail_('not_yours', 'This sign-up was made on another device. Change it there, or ask an officer to fix it in the sheet.');
}

/* ------------------------------------------------------------------ */
/* The Roster tab: drag names to move players                           */
/* ------------------------------------------------------------------ */

const ROLE_COLUMN = { tank: 0, healer: 1, melee: 2, ranged: 3 };
const STATUS_COLUMN = { bench: 4, tentative: 5, absent: 6 };

/** Which Roster column a sign-up belongs in (0-based, see ROSTER_COLUMNS). No role yet: Melee. */
function columnOf_(s) {
  if (STATUS_COLUMN[s.status] !== undefined) return STATUS_COLUMN[s.status];
  return ROLE_COLUMN[s.role] === undefined ? 2 : ROLE_COLUMN[s.role];
}

/** Where a name in a Roster column puts that player. */
function placementOf_(col, late, s) {
  const def = ROSTER_COLUMNS[col];
  if (def.kind === 'role') return { role: def.role, status: late ? 'late' : 'in' };
  return { role: s ? s.role : '', status: def.status };
}

/** "Kaja", "Kaja (late)", or "Kaja (Priest)" when two characters on one raid share a name. */
function rosterText_(s, peers) {
  const twin = peers.some(function (p) { return p !== s && p.name.toLowerCase() === s.name.toLowerCase(); });
  const bits = [];
  if (twin && CLASS_NAMES[s.class]) bits.push(CLASS_NAMES[s.class]);
  if (s.status === 'late') bits.push('late');
  return s.name + (bits.length ? ' (' + bits.join(', ') + ')' : '');
}

/** Reads a Roster cell: "Kaja", "Kaja (late)", "Kaja (Priest, late)" or "Kaja Priest". */
function parseRosterCell_(text) {
  let name = String(text).trim();
  let cls = '';
  let late = false;
  const m = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(name);
  if (m) {
    name = m[1];
    m[2].split(',').forEach(function (t) {
      const w = t.trim().toLowerCase();
      if (w === 'late') late = true;
      else if (CLASS_NAMES[w]) cls = w;
    });
  }
  const words = name.split(/\s+/);
  if (!cls && words.length > 1 && CLASS_NAMES[words[words.length - 1].toLowerCase()]) {
    cls = words.pop().toLowerCase();
    name = words.join(' ');
  }
  return { name: clean_(name, LIMITS.name), cls: cls, late: late };
}

/**
 * The hidden column A of each Roster row: which raid the row belongs to and what the script last
 * wrote in its cells, so a name nobody touched can be told apart from one an officer moved there.
 */
function rosterMarker_(text) {
  if (text.charAt(0) === '[') {
    try {
      const j = JSON.parse(text);
      if (Array.isArray(j) && isDate_(j[0])) return { key: j[0], cells: j.slice(1).map(String) };
    } catch (err) {
      // an officer typed into the hidden column: treat the row as one they added
    }
  }
  return { key: isDate_(text) ? text : '', cells: [] };
}

/**
 * Compares the Roster tab with Signups. A name that's somewhere the script didn't put it is an
 * officer's move: it says where that player should be now. Names left where they were drawn change
 * nothing, so an edit made in Signups is never undone by an older Roster.
 * Returns the changes, names officers typed that match nobody yet, and where everyone sits
 * ("slots"), so a redraw keeps the grid as officers arranged it.
 *   prefer:  a range that was just edited; its cells win when a name appears twice (after a copy).
 *   skipIds: sign-ups just edited in Signups; their row wins over the grid.
 */
function planRoster_(opts) {
  const signups = readSignups_();
  const plan = { changes: [], additions: [], slots: {}, signups: signups, values: null };
  const sh = tab_(ROSTER_TAB);
  if (!sh || sh.getLastRow() < 1) return plan;
  const values = sh.getDataRange().getValues();
  plan.values = values;
  const prefer = opts.prefer || null;
  const skip = opts.skipIds || {};

  // 1. Every name in the grid, with its raid and position. Marker rows start with "#"; rows an
  //    officer inserts have no marker and belong to the raid above.
  const cells = [];
  let key = '';
  let slot = 0;
  for (let i = 0; i < values.length; i++) {
    const a = toText_(values[i][0]);
    if (a.charAt(0) === '#') {
      key = isDate_(a.slice(1)) ? a.slice(1) : '';
      slot = 0;
      continue;
    }
    const drawn = rosterMarker_(a);
    if (drawn.key) key = drawn.key;
    if (!key) continue;
    for (let c = 0; c < ROSTER_COLUMNS.length; c++) {
      const text = toText_(values[i][c + 1]);
      if (!text) continue;
      cells.push({
        key: key, col: c, slot: slot, row: i + 1, column: c + 2,
        parsed: parseRosterCell_(text), same: text === (drawn.cells[c] || '')
      });
    }
    slot++;
  }

  // 2. Match names to that raid's sign-ups.
  const byRun = {};
  signups.forEach(function (s) { (byRun[s.date] = byRun[s.date] || []).push(s); });
  const found = {};
  cells.forEach(function (cell) {
    const p = cell.parsed;
    const list = (byRun[cell.key] || []).filter(function (s) {
      return s.name.toLowerCase() === p.name.toLowerCase() && (!p.cls || s.class === p.cls);
    });
    if (list.length === 1) (found[list[0].id] = found[list[0].id] || []).push(cell);
    else if (!list.length) cell.unknown = true; // more than one match: ambiguous, so leave it alone
  });

  // 3. Where each player should be: a moved copy wins over the old spot, the edited cell over both.
  const inPrefer = function (cell) {
    if (!prefer) return false;
    const r = prefer.getRow();
    const c = prefer.getColumn();
    return cell.row >= r && cell.row < r + prefer.getNumRows() && cell.column >= c && cell.column < c + prefer.getNumColumns();
  };
  signups.forEach(function (s) {
    const list = found[s.id];
    if (!list) return;
    const differs = function (cell) {
      const want = placementOf_(cell.col, cell.parsed.late, s);
      return want.role !== s.role || want.status !== s.status;
    };
    const moved = list.filter(function (cell) { return !cell.same; });
    const pick = moved.filter(inPrefer).pop() || moved.filter(differs)[0] || moved[0] || list[0];
    plan.slots[s.id] = { key: pick.key, col: pick.col, slot: pick.slot };
    if (pick.same || skip[s.id] || !differs(pick)) return;
    const want = placementOf_(pick.col, pick.parsed.late, s);
    plan.changes.push({ signup: s, role: want.role, status: want.status });
  });

  // 4. Names that match nobody: an officer adding a player by hand (once per name and raid).
  //    Only a single word counts as a name, so a remark typed into the grid adds nobody.
  const added = {};
  cells.forEach(function (cell) {
    const name = cell.parsed.name;
    if (!cell.unknown || cell.same || !/^\p{L}{2,24}$/u.test(name)) return;
    const id = cell.key + '|' + name.toLowerCase();
    if (added[id]) return;
    added[id] = true;
    plan.additions.push(cell);
  });
  return plan;
}

/** Writes a plan's changes to Signups. Returns how many sign-ups changed or were added. */
function applyRoster_(plan) {
  if (!plan.changes.length && !plan.additions.length) return 0;
  const sh = tab_(SIGNUPS_TAB);
  const stamp = now_().toISOString();
  let n = 0;
  plan.changes.forEach(function (ch) {
    const s = ch.signup;
    const here = sh.getRange(s.row, 1, 1, 3).getValues()[0];
    if (toText_(here[0]) !== s.rawId || toText_(here[2]) !== s.name) return; // the row moved meanwhile
    sh.getRange(s.row, 6, 1, 2).setValues([[ROLE_NAMES[ch.role] || '', STATUS_NAMES[ch.status]]]);
    sh.getRange(s.row, 10).setValue(stamp);
    n++;
  });
  plan.additions.forEach(function (cell) {
    const p = cell.parsed;
    // The same player on another raid lends class and spec.
    const donor = plan.signups.filter(function (s) {
      return s.name.toLowerCase() === p.name.toLowerCase() && (!p.cls || s.class === p.cls);
    }).sort(byCreated_).pop();
    const cls = p.cls || (donor ? donor.class : '');
    const place = placementOf_(cell.col, p.late, donor || { role: '' });
    const id = Utilities.getUuid();
    sh.appendRow(rowValues_({
      id: id, date: cell.key, name: p.name, class: CLASS_NAMES[cls] || '',
      spec: donor && donor.class === cls ? donor.spec : '', role: ROLE_NAMES[place.role] || '',
      status: STATUS_NAMES[place.status], note: '', created: stamp, updated: stamp, owner: ''
    }));
    plan.slots[id] = { key: cell.key, col: cell.col, slot: cell.slot };
    n++;
  });
  return n;
}

/** Applies the officers' moves, then redraws the Roster. Call it holding the lock. */
function syncRoster_(opts) {
  assignIds_();
  const plan = planRoster_(opts || {});
  applyRoster_(plan);
  buildRoster_(plan.slots);
}

/**
 * Polls from the board pick up drags that didn't fire an edit trigger, and redraw a Roster that
 * fell behind Signups (a deleted row, say).
 */
function pickUpRosterMoves_() {
  const plan = planRoster_({});
  const stale = plan.changes.length || plan.additions.length ||
    !rosterIsCurrent_(plan.values, rosterLayout_(plan.slots, plan.signups).rows);
  if (stale) withLock_(function () { syncRoster_({}); }, 1500);
}

/** Redraws the Roster tab. Everyone keeps the cell officers put them in (slots). */
function buildRoster_(slots) {
  const layout = rosterLayout_(slots || {}, readSignups_());
  paintRoster_(ensureRoster_(), layout.rows, layout.borders);
}

/** True when the grid already shows what a redraw would (the time of the last update aside). */
function rosterIsCurrent_(values, rows) {
  if (!values || values.length !== rows.length) return false;
  for (let i = 1; i < rows.length; i++) {
    for (let c = 0; c < rows[i].length; c++) {
      if (toText_(values[i][c]) !== toText_(rows[i][c].v)) return false;
    }
  }
  return true;
}

/**
 * What the Roster shows: one block per upcoming raid, this week and next. Kept cells first, then
 * new sign-ups in the first free cell of their column. Returns rows of cells ({ v, bg, fc, ... }).
 */
function rosterLayout_(slots, signups) {
  const today = nowKey_().slice(0, 10);
  const monday = addDays_(today, 1 - isoDay_(today));
  const runs = runsBetween_(today, addDays_(monday, 13), readSchedule_());
  const W = ROSTER_COLUMNS.length + 1;
  const rows = [];
  const borders = [];
  const blank = function () { return { v: '', bg: LOOK.white, fc: LOOK.ink, fw: 'normal', fs: 'normal', size: 10, note: '' }; };
  const row = function (marker, fill) {
    const cells = [];
    for (let i = 0; i < W; i++) cells.push(Object.assign(blank(), fill || {}));
    cells[0] = Object.assign(blank(), { v: marker });
    rows.push(cells);
    return cells;
  };

  let r = row('#', { bg: LOOK.dark });
  Object.assign(r[1], { v: SETTINGS.title + ': raid roster', fc: LOOK.light, fw: 'bold', size: 14 });
  Object.assign(r[6], { v: 'Updated ' + fmtStamp_(now_()), fc: LOOK.muted, size: 9 });
  r = row('#', { bg: LOOK.dark });
  Object.assign(r[1], { v: ROSTER_HELP, fc: LOOK.muted, size: 9 });

  runs.forEach(function (run) {
    const info = raidInfo_(run.raid);
    const entries = signups.filter(function (s) { return s.date === run.key; }).sort(byCreated_);
    const grid = ROSTER_COLUMNS.map(function () { return []; });
    const later = [];
    entries.forEach(function (s) {
      const col = columnOf_(s);
      const at = slots[s.id];
      if (at && at.key === run.key && at.col === col && !grid[col][at.slot]) grid[col][at.slot] = s;
      else later.push(s);
    });
    later.forEach(function (s) {
      const col = columnOf_(s);
      let i = 0;
      while (grid[col][i]) i++;
      grid[col][i] = s;
    });

    const inRaid = entries.filter(function (s) { return s.status === 'in' || s.status === 'late'; });
    const count = function (col) { return entries.filter(function (s) { return columnOf_(s) === col; }).length; };
    const tanks = count(0);
    const healers = count(1);
    const dps = count(2) + count(3);
    const height = Math.max(3, info ? Math.max(info.tanks, info.healers) : 0,
      grid.reduce(function (m, g) { return Math.max(m, g.length); }, 0)) + 1;

    row('#');
    const head = row('#' + run.key, { bg: LOOK.run });
    const moved = run.date !== run.key ? ' (moved from ' + fmtShort_(run.key) + ')' : '';
    Object.assign(head[1], { v: (run.raid || 'Raid') + ': ' + fmtLong_(run.date) + ', ' + run.time + moved, fw: 'bold', size: 12 });
    Object.assign(head[5], Object.assign({ fw: 'bold' }, headcount_(inRaid.length, info, {
      tank: info ? Math.max(0, info.tanks - tanks) : 0,
      healer: info ? Math.max(0, info.healers - healers) : 0,
      dps: info ? Math.max(0, info.dps - dps) : 0
    })));
    if (run.message) {
      const note = row('#' + run.key, { bg: LOOK.run });
      Object.assign(note[1], { v: run.message, fc: LOOK.soft, fs: 'italic' });
    }

    const labels = row('#' + run.key, { bg: LOOK.head, fw: 'bold', size: 9 });
    const targets = info ? [info.tanks, info.healers] : [0, 0];
    ROSTER_COLUMNS.forEach(function (def, c) {
      let text = def.label + ' ' + count(c);
      if (c < 2 && targets[c]) text += '/' + targets[c];
      Object.assign(labels[c + 1], { v: text, fc: def.kind === 'role' ? ROLE_INK[def.role] : LOOK.soft });
    });

    const first = rows.length + 1;
    for (let i = 0; i < height; i++) {
      const cells = row('');
      ROSTER_COLUMNS.forEach(function (def, c) {
        const s = grid[c][i];
        const cell = cells[c + 1];
        if (s) {
          Object.assign(cell, {
            v: rosterText_(s, entries), fc: CLASS_INK[s.class] || LOOK.ink, fs: s.status === 'late' ? 'italic' : 'normal',
            note: rosterNote_(s)
          });
        } else if (c < 2 && i < targets[c]) {
          cell.bg = LOOK.open; // an open tank or healer spot
        }
      });
      cells[0].v = JSON.stringify([run.key].concat(cells.slice(1).map(function (cell) { return cell.v; })));
    }
    borders.push([first - 1, height + 1]);
  });
  if (!runs.length) {
    r = row('#');
    Object.assign(r[1], { v: 'No raids in the next two weeks. The Schedule tab lists what\'s coming.', fc: LOOK.soft });
  }
  return { rows: rows, borders: borders };
}

/** Rows typed into Signups by hand get an ID, so the Roster can keep track of them. */
function assignIds_() {
  const sh = tab_(SIGNUPS_TAB);
  if (!sh || sh.getLastRow() < 2) return;
  const values = sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues();
  let changed = false;
  values.forEach(function (v) {
    if (!toText_(v[0]) && toText_(v[1]) && toText_(v[2])) { v[0] = Utilities.getUuid(); changed = true; }
  });
  if (changed) sh.getRange(2, 1, values.length, 1).setValues(values.map(function (v) { return [v[0]]; }));
}

function rosterNote_(s) {
  const parts = [((s.spec ? s.spec + ' ' : '') + (CLASS_NAMES[s.class] || '')).trim(), STATUS_NAMES[s.status]];
  if (s.note) parts.push('Note: ' + s.note);
  const when = fmtCreated_(s.created);
  if (when) parts.push('Signed up ' + when);
  return parts.filter(Boolean).join('\n');
}

/** Writes the Roster in a handful of bulk calls, so it stays quick. */
function paintRoster_(sh, rows, borders) {
  const W = ROSTER_COLUMNS.length + 1;
  if (sh.getMaxColumns() < W) sh.insertColumnsAfter(sh.getMaxColumns(), W - sh.getMaxColumns());
  if (sh.getMaxRows() < rows.length) sh.insertRowsAfter(sh.getMaxRows(), rows.length - sh.getMaxRows());
  const pick = function (k) { return rows.map(function (cells) { return cells.map(function (c) { return c[k]; }); }); };
  sh.clear();
  sh.clearNotes();
  const range = sh.getRange(1, 1, rows.length, W);
  range.setNumberFormat('@');
  range.setValues(pick('v').map(function (r) { return r.map(function (v) { return safe_(String(v)); }); }));
  range.setBackgrounds(pick('bg')).setFontColors(pick('fc')).setFontWeights(pick('fw'))
    .setFontStyles(pick('fs')).setFontSizes(pick('size')).setNotes(pick('note'));
  range.setVerticalAlignment('middle');
  // a line between the raid (left) and everyone else (right)
  borders.forEach(function (b) {
    sh.getRange(b[0], 6, b[1], 1).setBorder(null, true, null, null, null, null, LOOK.rule,
      SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
  });
  sh.setFrozenRows(2);
}

/** "5 of 10 in. Needs a tank and 3 DPS." in red, or in green once every spot is filled. */
function headcount_(n, info, needs) {
  if (!info) return { v: n + ' in', fc: LOOK.ink };
  const want = needsText_(needs);
  if (want) return { v: n + ' of ' + info.size + ' in. ' + want + '.', fc: LOOK.needs };
  if (n > info.size) return { v: n + ' in for ' + info.size + ' spots. Move the extras to Bench.', fc: LOOK.needs };
  return { v: n + ' of ' + info.size + ' in. Roster full.', fc: LOOK.ready };
}

function needsText_(needs) {
  const parts = [];
  if (needs.tank) parts.push(needs.tank === 1 ? 'a tank' : needs.tank + ' tanks');
  if (needs.healer) parts.push(needs.healer === 1 ? 'a healer' : needs.healer + ' healers');
  if (needs.dps) parts.push(needs.dps + ' DPS');
  if (!parts.length) return '';
  return 'Needs ' + (parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0]);
}

function byCreated_(a, b) {
  if (a.created === b.created) return 0;
  return a.created < b.created ? -1 : 1;
}

/* ------------------------------------------------------------------ */
/* Tidying: schedule, archive, tabs, styles                             */
/* ------------------------------------------------------------------ */

/** After a sign-up changes: tidy and redraw. A problem here never fails the sign-up itself. */
function afterWrite_(slots) {
  try { ensureSchedule_(); } catch (err) { console.error(err); }
  try { archivePast_(); } catch (err) { console.error(err); }
  try { buildRoster_(slots); } catch (err) { console.error(err); }
}

/** Fills in the Schedule, archives last week, applies Roster moves and redraws. Hold the lock. */
function tidy_() {
  try { ensureSchedule_(); } catch (err) { console.error(err); }
  try { archivePast_(); } catch (err) { console.error(err); }
  syncRoster_({});
}

/** For the menu and onOpen, which don't hold the lock yet. */
function maintain_() {
  withLock_(function () {
    // Opening the Sheet after pasting in a new version is enough: tabs are set up on their own.
    try { announceTabs_(ensureTabs_()); } catch (err) { console.error(err); }
    tidy_();
  }, 10000);
}

function announceTabs_(change) {
  const what = {
    raids: 'The board now runs raids. Earlier dungeon sign-ups are kept in the Dungeon archive tab. ' +
      'Drag names in the Roster tab to move players.',
    created: 'New Schedule tab, with a row for every raid this week and next. To move a raid, change its Date or Time.'
  }[change];
  if (what) SpreadsheetApp.getActiveSpreadsheet().toast(what, 'Sign-up board', 15);
}

/** Adds a Schedule row for every regular raid this week and next, so officers can just edit it. */
function ensureSchedule_() {
  const sh = tab_(SCHEDULE_TAB);
  if (!sh) return 0;
  const head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
  const layout = scheduleLayout_(head);
  if (!layout.hasRun) return 0;
  const have = {};
  readSchedule_().forEach(function (r) { have[r.key] = true; });
  const today = nowKey_().slice(0, 10);
  const monday = addDays_(today, 1 - isoDay_(today));
  const width = Math.max(head.length, SCHEDULE_COLUMNS.length);
  const add = [];
  for (let d = monday; d <= addDays_(monday, 13); d = addDays_(d, 1)) {
    const raid = regularRaid_(d);
    if (!raid || have[d]) continue;
    const row = [];
    for (let i = 0; i < width; i++) row.push('');
    row[layout.key] = d; // Run and Time are plain-text columns, so these stay as typed
    if (layout.date !== -1) row[layout.date] = dateCell_(d);
    if (layout.time !== -1) row[layout.time] = SETTINGS.startTime;
    if (layout.raid !== -1) row[layout.raid] = raid.name;
    add.push(row);
  }
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, width).setValues(add);
  return add.length;
}

/**
 * Moves sign-ups of raids from before this week's Monday into Archive, and drops old Schedule rows.
 * A raid counts as past only when both its regular night and its date are, so a mistyped date
 * (say, last year) can't archive a raid's sign-ups.
 */
function archivePast_() {
  const today = nowKey_().slice(0, 10);
  const cutoff = addDays_(today, 1 - isoDay_(today));
  const schedule = readSchedule_();
  const actual = {};
  schedule.forEach(function (r) { if (!actual[r.key]) actual[r.key] = r.date; });
  let moved = 0;

  const sh = tab_(SIGNUPS_TAB);
  if (sh) {
    const values = sh.getDataRange().getValues();
    if (values.length > 1) {
      const tz = sheetTimeZone_();
      const keep = [];
      const old = [];
      for (let i = 1; i < values.length; i++) {
        const key = toDate_(values[i][1], tz);
        const date = key ? actual[key] || key : '';
        if (key && key < cutoff && date < cutoff) old.push(values[i]);
        else keep.push(values[i]);
      }
      if (old.length) {
        const width = values[0].length;
        const ar = ensureArchive_();
        ar.getRange(ar.getLastRow() + 1, 1, old.length, width).setValues(old.map(cleanRow_));
        sh.getRange(2, 1, values.length - 1, width).clearContent();
        if (keep.length) sh.getRange(2, 1, keep.length, width).setValues(keep.map(cleanRow_));
        moved = old.length;
      }
    }
  }

  const sched = tab_(SCHEDULE_TAB);
  if (sched) {
    const values = sched.getDataRange().getValues();
    const gone = scheduleLayout_(values[0]).hasRun
      ? schedule.filter(function (r) { return r.key < cutoff && r.date < cutoff; }).map(function (r) { return r.row; })
      : [];
    if (gone.length) {
      const keep = values.slice(1).filter(function (v, i) { return gone.indexOf(i + 2) === -1; });
      const width = values[0].length;
      sched.getRange(2, 1, values.length - 1, width).clearContent();
      if (keep.length) sched.getRange(2, 1, keep.length, width).setValues(keep.map(cleanRow_));
    }
  }
  return moved;
}

function cleanRow_(row) {
  return row.map(function (v) { return isDateObject_(v) ? v : safe_(v === null || v === undefined ? '' : v); });
}

/** Creates missing tabs and moves an older dungeon setup over to raids. Returns what it changed. */
function ensureTabs_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let change = migrateToRaids_(ss) ? 'raids' : '';
  if (!ss.getSheetByName(SIGNUPS_TAB)) {
    const sheets = ss.getSheets();
    const blank = sheets.length === 1 && sheets[0].getLastRow() === 0 ? sheets[0] : null;
    const sh = blank ? blank.setName(SIGNUPS_TAB) : ss.insertSheet(SIGNUPS_TAB);
    sh.getRange('A:K').setNumberFormat('@'); // keep dates and names as plain text
    sh.getRange(1, 1, 1, SIGNUP_COLUMNS.length).setValues([labels_(SIGNUP_COLUMNS)]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  if (!ss.getSheetByName(SCHEDULE_TAB)) {
    const nights = ss.getSheetByName(LEGACY_NIGHTS_TAB);
    const sc = nights ? nights.setName(SCHEDULE_TAB) : ss.insertSheet(SCHEDULE_TAB);
    resetSchedule_(sc);
    if (!change) change = 'created';
  }
  // An older deployment that's still live re-creates an empty Nights tab. The Schedule replaced it.
  const stray = ss.getSheetByName(LEGACY_NIGHTS_TAB);
  if (stray && stray.getLastRow() <= 1) ss.deleteSheet(stray);
  return change;
}

/**
 * The board used to run daily dungeon nights. Raids replace them: the dungeon sign-ups and the old
 * archive move to "Dungeon archive", Signups gets a Status column, the Schedule starts over with
 * raid nights and the Overview becomes the Roster. Runs once, when it finds the old layout.
 */
function needsMigration_() {
  const su = tab_(SIGNUPS_TAB);
  return !!su && /^dungeons?$/i.test(toText_(su.getRange(1, 7).getValue()));
}

function migrateToRaids_(ss) {
  if (!needsMigration_()) return false;
  const su = ss.getSheetByName(SIGNUPS_TAB);
  const head = su.getRange(1, 1, 1, Math.max(SIGNUP_COLUMNS.length, su.getLastColumn())).getValues()[0];

  let old = ss.getSheetByName(DUNGEON_ARCHIVE_TAB);
  const archive = ss.getSheetByName(ARCHIVE_TAB);
  if (!old && archive) old = archive.setName(DUNGEON_ARCHIVE_TAB);
  if (!old) {
    old = ss.insertSheet(DUNGEON_ARCHIVE_TAB);
    old.getRange('A:K').setNumberFormat('@');
    old.getRange(1, 1, 1, head.length).setValues([head.map(toText_)]);
  }
  const values = su.getDataRange().getValues();
  if (values.length > 1) {
    old.getRange(old.getLastRow() + 1, 1, values.length - 1, values[0].length).setValues(values.slice(1).map(cleanRow_));
  }
  old.setTabColor('#9e9e9e');

  su.getRange(2, 1, Math.max(1, su.getMaxRows() - 1), Math.max(SIGNUP_COLUMNS.length, su.getLastColumn())).clearContent();
  su.getRange(1, 1, 1, SIGNUP_COLUMNS.length).setValues([labels_(SIGNUP_COLUMNS)]);
  styleSignups_(su);

  const sc = ss.getSheetByName(SCHEDULE_TAB) || ss.getSheetByName(LEGACY_NIGHTS_TAB);
  if (sc) resetSchedule_(sc.getName() === SCHEDULE_TAB ? sc : sc.setName(SCHEDULE_TAB));

  // The Overview was drawn from Signups, so there's nothing in it to keep. The Roster replaces it.
  const ov = ss.getSheetByName(LEGACY_OVERVIEW_TAB);
  if (ov) ss.deleteSheet(ov);
  ensureRoster_();
  return true;
}

/** An empty Schedule with raid columns; ensureSchedule_ fills in the raids. */
function resetSchedule_(sc) {
  sc.clear();
  sc.getRange('A:A').setNumberFormat('@');
  sc.getRange('C:C').setNumberFormat('@');
  sc.getRange(1, 1, 1, SCHEDULE_COLUMNS.length).setValues([labels_(SCHEDULE_COLUMNS)]);
  styleSchedule_(sc);
}

function ensureRoster_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(ROSTER_TAB);
  if (!sh) {
    sh = ss.insertSheet(ROSTER_TAB, 0);
    styleRoster_(sh);
  }
  return sh;
}

function ensureArchive_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let ar = ss.getSheetByName(ARCHIVE_TAB);
  if (!ar) {
    // before the Dungeon archive, if there is one
    const old = ss.getSheets().map(function (x) { return x.getName(); }).indexOf(DUNGEON_ARCHIVE_TAB);
    ar = old === -1 ? ss.insertSheet(ARCHIVE_TAB) : ss.insertSheet(ARCHIVE_TAB, old);
    ar.getRange('A:K').setNumberFormat('@');
    ar.getRange(1, 1, 1, SIGNUP_COLUMNS.length).setValues([labels_(SIGNUP_COLUMNS)]);
    styleHeader_(ar, SIGNUP_COLUMNS);
    hideColumns_(ar);
    ar.setTabColor('#9e9e9e');
  }
  return ar;
}

function styleRoster_(sh) {
  const want = ROSTER_COLUMNS.length + 1;
  if (sh.getMaxColumns() > want) sh.deleteColumns(want + 1, sh.getMaxColumns() - want);
  if (sh.getMaxColumns() < want) sh.insertColumnsAfter(sh.getMaxColumns(), want - sh.getMaxColumns());
  sh.setColumnWidth(1, 40);
  ROSTER_COLUMNS.forEach(function (def, i) { sh.setColumnWidth(i + 2, def.width); });
  sh.hideColumns(1);
  sh.setHiddenGridlines(false); // the grid helps aim a drag
  sh.setTabColor(LOOK.accent);
}

function styleSignups_(sh) {
  if (!sh) return;
  if (headerMatches_(sh, SIGNUP_COLUMNS)) {
    sh.getRange(1, 1, 1, SIGNUP_COLUMNS.length).setValues([labels_(SIGNUP_COLUMNS)]);
  }
  styleHeader_(sh, SIGNUP_COLUMNS);
  hideColumns_(sh);
  SIGNUP_COLUMNS.forEach(function (c, i) {
    sh.getRange(1, i + 1).setNote(c.note || '');
  });
  const rows = Math.max(1, sh.getMaxRows() - 1);
  const body = sh.getRange(2, 1, rows, SIGNUP_COLUMNS.length);
  sh.getBandings().forEach(function (b) { b.remove(); });
  body.applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, false, false)
    .setFirstRowColor(LOOK.white)
    .setSecondRowColor(LOOK.band);
  body.setVerticalAlignment('middle');
  sh.getRange(2, 4, rows, 1).setDataValidation(listRule_(CLASSES.map(function (k) { return CLASS_NAMES[k]; })));
  sh.getRange(2, 6, rows, 1).setDataValidation(listRule_(ROLES.map(function (k) { return ROLE_NAMES[k]; })));
  sh.getRange(2, 7, rows, 1).setDataValidation(listRule_(STATUSES.map(function (k) { return STATUS_NAMES[k]; })));
  if (!sh.getFilter()) sh.getRange(1, 1, sh.getMaxRows(), SIGNUP_COLUMNS.length).createFilter();
}

/** Only styles the standard layout (Run, Date, Time, Raid, Message), so a hand-made one is left alone. */
function styleSchedule_(sh) {
  if (!sh || !headerMatches_(sh, SCHEDULE_COLUMNS)) return;
  sh.getRange(1, 1, 1, SCHEDULE_COLUMNS.length).setValues([labels_(SCHEDULE_COLUMNS)]);
  styleHeader_(sh, SCHEDULE_COLUMNS);
  SCHEDULE_COLUMNS.forEach(function (c, i) { sh.getRange(1, i + 1).setNote(c.note); });
  const rows = Math.max(1, sh.getMaxRows() - 1);
  sh.getRange('A:A').setNumberFormat('@');
  sh.getRange('C:C').setNumberFormat('@');
  sh.getBandings().forEach(function (b) { b.remove(); });
  sh.getRange(2, 1, rows, SCHEDULE_COLUMNS.length).applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, false, false)
    .setFirstRowColor(LOOK.white)
    .setSecondRowColor(LOOK.band);
  sh.getRange(2, 1, rows, 1).setFontColor(LOOK.soft); // Run: for the script, not for editing
  sh.getRange(2, 2, rows, 1)
    .setNumberFormat('ddd d mmm yyyy')
    .setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(true)
      .setHelpText('Pick a date: double-click the cell for a calendar.').build());
  sh.getRange(2, 4, rows, 1).setDataValidation(listRule_(SETTINGS.raids.map(function (r) { return r.name; })));
  sh.getRange('F1').setValue(SCHEDULE_HELP).setFontColor(LOOK.soft).setVerticalAlignment('middle');
  sh.setColumnWidth(6, 400);
  sh.setTabColor(LOOK.accent);
}

/** Sign-ups typed by hand may say "warrior", "tank" or "maybe"; give them the dropdowns' spelling. */
function normalizeSignups_(sh) {
  if (!sh || sh.getLastRow() < 2) return;
  const range = sh.getRange(2, 4, sh.getLastRow() - 1, 4); // Class, Spec, Role, Status
  const values = range.getValues();
  let changed = false;
  values.forEach(function (row) {
    const cls = CLASS_NAMES[toText_(row[0]).toLowerCase()];
    if (cls && row[0] !== cls) { row[0] = cls; changed = true; }
    const role = ROLE_NAMES[toText_(row[2]).toLowerCase().split(/\s+/)[0]];
    if (role && row[2] !== role) { row[2] = role; changed = true; }
    const status = STATUS_NAMES[statusId_(row[3])];
    if (row[3] !== status) { row[3] = status; changed = true; }
  });
  if (changed) range.setValues(values.map(cleanRow_));
}

function styleHeader_(sh, columns) {
  sh.getRange(1, 1, 1, columns.length)
    .setBackground(LOOK.dark)
    .setFontColor(LOOK.light)
    .setFontWeight('bold')
    .setVerticalAlignment('middle');
  sh.setFrozenRows(1);
  sh.setRowHeight(1, 30);
  columns.forEach(function (c, i) { sh.setColumnWidth(i + 1, c.width); });
}

function hideColumns_(sh) {
  SIGNUP_COLUMNS.forEach(function (c, i) {
    if (c.hidden) sh.hideColumns(i + 1);
  });
}

/** Only relabel a header row we recognise, so hand-made layouts are left alone. */
function headerMatches_(sh, columns) {
  const head = sh.getRange(1, 1, 1, columns.length).getValues()[0];
  return columns.every(function (c, i) {
    const h = toText_(head[i]).toLowerCase();
    return c.aliases.indexOf(h) !== -1 || h === c.label.toLowerCase();
  });
}

function labels_(columns) {
  return columns.map(function (c) { return c.label; });
}

function listRule_(list) {
  return SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(true).build();
}

/** A real date cell at noon, so time zones can't shift it to another day. */
function dateCell_(key) {
  return new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)), 12));
}

/* ------------------------------------------------------------------ */
/* Sheet access                                                         */
/* ------------------------------------------------------------------ */

function readSignups_() {
  const sheet = tab_(SIGNUPS_TAB);
  if (!sheet) return [];
  const values = sheet.getDataRange().getValues();
  if (/^dungeons?$/i.test(toText_(values[0][6]))) return []; // dungeon sign-ups, waiting to be archived
  const tz = sheetTimeZone_();
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const v = values[i];
    const date = toDate_(v[1], tz);
    const name = toText_(v[2]);
    if (!date || !name) continue;
    const rawId = toText_(v[0]);
    const rawCreated = toText_(v[8]);
    rows.push({
      row: i + 1,
      rawId: rawId,
      id: rawId || 'row-' + (i + 1),
      date: date,
      name: name,
      class: toText_(v[3]).toLowerCase(),
      spec: toText_(v[4]),
      role: toText_(v[5]).toLowerCase().split(/\s+/)[0],
      status: statusId_(v[6]),
      note: toText_(v[7]),
      rawCreated: rawCreated,
      // Rows typed in by hand have no timestamp: keep them after the others, in sheet order.
      created: rawCreated || '~' + String(i + 1).padStart(6, '0'),
      updated: toText_(v[9]),
      owner: toText_(v[10])
    });
  }
  return rows;
}

/**
 * Schedule rows: { row, key, date, time, raid, message, badDate, badTime }. Empty Date and Time
 * cells mean the raid's regular night and start time; so do unreadable ones, which are kept in
 * badDate and badTime so officers can be told.
 */
function readSchedule_() {
  const sheet = tab_(SCHEDULE_TAB);
  if (!sheet) return [];
  const values = sheet.getDataRange().getValues();
  const tz = sheetTimeZone_();
  const c = scheduleLayout_(values[0]);
  if (!c.hasRun || c.dungeon !== -1) return []; // no Run column, or the dungeon-era layout

  const cell = function (v, at) { return at === -1 || v[at] === null || v[at] === undefined ? '' : v[at]; };
  const out = [];
  for (let i = 1; i < values.length; i++) {
    const v = values[i];
    const key = toDate_(cell(v, c.key), tz);
    if (!key) continue;
    const rawDate = cell(v, c.date);
    const rawTime = cell(v, c.time);
    const date = toDate_(rawDate, tz);
    const time = toTime_(rawTime, tz);
    out.push({
      row: i + 1,
      key: key,
      date: date || key,
      time: time || SETTINGS.startTime,
      raid: toText_(cell(v, c.raid)),
      message: toText_(cell(v, c.message)).slice(0, LIMITS.message),
      badDate: rawDate !== '' && !date ? toText_(rawDate).slice(0, 40) : '',
      badTime: rawTime !== '' && !time ? toText_(rawTime).slice(0, 40) : ''
    });
  }
  return out;
}

/** Where each Schedule column is (0-based, -1 if missing), found by header so columns can be moved. */
function scheduleLayout_(headRow) {
  const head = (headRow || []).map(function (h) { return toText_(h).toLowerCase(); });
  const find = function (names) {
    for (let i = 0; i < names.length; i++) {
      const at = head.indexOf(names[i]);
      if (at !== -1) return at;
    }
    return -1;
  };
  const run = head.indexOf('run');
  return { hasRun: run !== -1, key: run, date: find(['date']), time: find(['time']),
    raid: find(['raid']), dungeon: find(['dungeon']), message: find(['message', 'note']) };
}

function findRow_(rows, id) {
  const match = rows.filter(function (r) { return r.id === String(id || ''); })[0];
  if (!match) throw fail_('not_found', 'That sign-up no longer exists. It may have been removed in the sheet.');
  return match;
}

/** Guards against someone editing the sheet by hand at the same moment. */
function checkRowStillMatches_(sheet, row) {
  const current = toText_(sheet.getRange(row.row, 1).getValue());
  if (current !== row.rawId) throw fail_('busy', 'The sheet changed while saving. Try again.');
}

function rowValues_(obj) {
  return SIGNUP_KEYS.map(function (key) { return safe_(obj[key] === undefined ? '' : obj[key]); });
}

function tab_(name) {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
}

function sheetTimeZone_() {
  return SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone() || SETTINGS.timeZone;
}

/** The script lock, or null when it's busy (or not available in this context). */
function lock_(wait) {
  try {
    const lock = LockService.getScriptLock();
    return lock.tryLock(wait) ? lock : null;
  } catch (err) {
    return null;
  }
}

/** Runs fn holding the lock; skips it when the sheet is busy (the next poll or edit catches up). */
function withLock_(fn, wait) {
  const lock = lock_(wait || 5000);
  if (!lock) return false;
  try {
    fn();
    return true;
  } finally {
    lock.releaseLock();
  }
}

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

function respond_(fn) {
  let out;
  try {
    out = fn();
  } catch (err) {
    if (err && err.code) {
      out = { ok: false, code: err.code, error: err.message };
    } else {
      console.error(err);
      out = { ok: false, code: 'server', error: 'Something went wrong in the sheet script.' };
    }
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function fail_(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function now_() {
  return new Date();
}

/** Current server time as 'yyyy-MM-ddTHH:mm' in SETTINGS.timeZone. */
function nowKey_() {
  return Utilities.formatDate(now_(), SETTINGS.timeZone, "yyyy-MM-dd'T'HH:mm");
}

function range_(from, to) {
  const today = nowKey_().slice(0, 10);
  const monday = addDays_(today, 1 - isoDay_(today));
  const f = isDate_(from) ? from : monday;
  let t = isDate_(to) ? to : addDays_(monday, 13);
  if (t < f) t = f;
  if (daysBetween_(f, t) > LIMITS.rangeDays) t = addDays_(f, LIMITS.rangeDays);
  return { from: f, to: t };
}

function isDate_(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function isoDay_(date) {
  const d = new Date(date + 'T12:00:00Z').getUTCDay();
  return d === 0 ? 7 : d;
}

function addDays_(date, n) {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function daysBetween_(a, b) {
  return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
}

function fmtLong_(date) {
  return DAY_NAMES[isoDay_(date) - 1] + ' ' + Number(date.slice(8, 10)) + ' ' + MONTH_NAMES[Number(date.slice(5, 7)) - 1];
}

function fmtShort_(date) {
  return DAY_SHORT[isoDay_(date) - 1] + ' ' + Number(date.slice(8, 10)) + ' ' + MONTH_SHORT[Number(date.slice(5, 7)) - 1];
}

/** "Fri 20 Nov, 14:02" in server time. */
function fmtStamp_(date) {
  const k = Utilities.formatDate(date, SETTINGS.timeZone, "yyyy-MM-dd'T'HH:mm");
  return fmtShort_(k.slice(0, 10)) + ', ' + k.slice(11);
}

function fmtCreated_(iso) {
  if (!iso || iso.charAt(0) === '~') return '';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '' : fmtStamp_(d);
}

function isDateObject_(v) {
  return Object.prototype.toString.call(v) === '[object Date]';
}

function toText_(v) {
  if (v === null || v === undefined) return '';
  if (isDateObject_(v)) return isNaN(v.getTime()) ? '' : v.toISOString();
  return String(v).replace(/^'(?=[=+\-@])/, '').trim();
}

/** Accepts real date cells, 2026-11-27, 27.11.2026 and 27/11/2026. Returns 'yyyy-MM-dd' or ''. */
function toDate_(v, tz) {
  if (v === null || v === undefined || v === '') return '';
  if (isDateObject_(v)) return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  if (typeof v === 'number' && v > 20000 && v < 100000) { // a date serial number, days since 1899-12-30
    return new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000).toISOString().slice(0, 10);
  }
  const s = String(v).trim().replace(/^'/, '');
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return normDate_(m[1], m[2], m[3]);
  m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(s);
  if (m) return normDate_(m[3], m[2], m[1]);
  return '';
}

/** Accepts 20:00, 20.30, 8:05, 20, 20h, "20 Uhr", 8pm, 8:30 pm and time cells. Returns 'HH:mm' or ''. */
function toTime_(v, tz) {
  if (v === null || v === undefined || v === '') return '';
  if (isDateObject_(v)) return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, tz, 'HH:mm');
  if (typeof v === 'number' && v >= 0 && v < 1) {
    const mins = Math.round(v * 1440) % 1440;
    return pad2_(Math.floor(mins / 60)) + ':' + pad2_(mins % 60);
  }
  const s = String(v).trim().toLowerCase().replace(/^'/, '');
  const m = /^(\d{1,2})(?:[:.h](\d{2}))?\s*(uhr|h|am|pm|a\.m\.|p\.m\.)?$/.exec(s);
  if (!m) return '';
  let h = Number(m[1]);
  const min = Number(m[2] || 0);
  const half = m[3] ? m[3].charAt(0) : '';
  if (half === 'a' || half === 'p') {
    if (h < 1 || h > 12) return '';
    h = (h % 12) + (half === 'p' ? 12 : 0);
  }
  if (h > 23 || min > 59) return '';
  return pad2_(h) + ':' + pad2_(min);
}

function pad2_(n) {
  return (n < 10 ? '0' : '') + n;
}

function normDate_(y, mo, d) {
  const s = y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  return isDate_(s) ? s : '';
}

function clean_(v, max) {
  return String(v === undefined || v === null ? '' : v)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** Stops the sheet from treating text like "=..." as a formula. */
function safe_(v) {
  return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v;
}

/** The sheet only ever stores a hash of the device key, never the key itself. */
function ownerKey_(token) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(token), Utilities.Charset.UTF_8);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
    hex += (b < 16 ? '0' : '') + b.toString(16);
  }
  return 'h' + hex;
}
