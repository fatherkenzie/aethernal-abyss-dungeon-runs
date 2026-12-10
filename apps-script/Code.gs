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
 *   Settings – the raids' start time. Change it there and the board, the Schedule and the
 *              sign-up deadline follow.
 *   Consumables      – what each spec brings to raids: one block per class, one column per spec,
 *                      one row per item. The board's "Raid consumables" section shows these lists.
 *   Consumable items – what each item does, and which are new in WoW Forever.
 *   Archive  – past weeks, moved out of Signups automatically.
 */

const SETTINGS = {
  title: 'Explore the Abyss',  // heading of the Roster tab
  timeZone: 'Europe/Berlin',   // realm/server time
  startTime: '20:30',          // regular start until the Settings tab says otherwise; each raid locks at its own start
  // The weekly raids. day: 1 = Monday ... 7 = Sunday. The targets decide the open spots.
  raids: [
    { day: 5, name: 'Barrow Deeps', size: 10, tanks: 2, healers: 3, dps: 5 },
    { day: 7, name: 'Hyjal Summit', size: 20, tanks: 3, healers: 5, dps: 12 }
  ],
  rosterRows: 12,              // rows per raid in the Roster tab at least; a column that fills up gets more
  maxDaysAhead: 14,            // how far ahead people can sign up
  maxPerNight: 60              // safety limit against accidental floods
};
const RAID_DAYS = SETTINGS.raids.map(function (r) { return r.day; });

const ROSTER_TAB = 'Roster';
const SIGNUPS_TAB = 'Signups';
const SCHEDULE_TAB = 'Schedule';
const SETTINGS_TAB = 'Settings';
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
    note: 'Start time in server time, 24-hour, like 20:30. Sign-ups for this raid close at this time. ' +
      'New rows get the start time from the Settings tab; change it here to move just this raid.' },
  { label: 'Raid', width: 160, aliases: ['raid'],
    note: 'Which raid runs that night. Pick another one to swap it for this week only.' },
  { label: 'Message', width: 340, aliases: ['message', 'note'],
    note: 'Optional. Shown at the top of this raid on the board.' }
];
const SCHEDULE_HELP = 'To move a raid, change its Date or Time. Its sign-ups move with it.';

// The Settings tab: what officers can change without touching this script. Each row: a setting, its value.
const SETTINGS_COLUMNS = [
  { label: 'Setting', width: 140 },
  { label: 'Value', width: 100 },
  { label: 'What it does', width: 560 }
];
const START_LABEL = /^(regular )?start( time)?:?$/i;
const START_HELP = 'When raids start, in server time (' + SETTINGS.timeZone + '), 24-hour like 20:30. Sign-ups ' +
  'close then. Change it and every raid in the Schedule at the old time moves too; to move just one raid, ' +
  'change its Time in the Schedule.';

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
  // The starting consumables are the last thing in this file, so without them the copy was cut short.
  if (typeof CONSUMABLES_SEED === 'undefined') {
    throw new Error('This Code.gs is incomplete: the end of the file is missing. Copy the whole file again ' +
      '(its last line is "// </consumables-seed>"), paste it over everything here, save, and run setup again.');
  }
  forgetSettings_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const lock = lock_(10000);
  try {
    ensureTabs_(true);
    const signups = ss.getSheetByName(SIGNUPS_TAB);
    styleSignups_(signups);
    normalizeSignups_(signups);
    signups.setTabColor(LOOK.header);
    styleSchedule_(ss.getSheetByName(SCHEDULE_TAB));
    styleSettings_(ss.getSheetByName(SETTINGS_TAB));
    styleSignups_(ensureArchive_());
    styleRoster_(ensureRoster_());
    styleConsumables_(ss.getSheetByName(CONSUMABLES_TAB));
    styleConsumableItems_(ss.getSheetByName(CONSUMABLE_ITEMS_TAB));
    tidy_();
  } finally {
    if (lock) lock.releaseLock();
  }
  return 'Ready: Roster, Signups, Schedule, Settings, Consumables and Archive are set up for raids.';
}

/** Adds the "Sign-up board" menu and brings the Roster up to date whenever the sheet is opened. */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Sign-up board')
    .addItem('Refresh roster', 'refreshRoster')
    .addItem('Tidy up the tabs', 'setup')
    .addToUi();
  forgetSettings_();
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
  forgetSettings_();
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
    } else if (name === SETTINGS_TAB) {
      explainSettingsEdit_(e);
    } else if (name === CONSUMABLES_TAB) {
      explainConsumablesEdit_(range);
    } else if (name === CONSUMABLE_ITEMS_TAB) {
      renameConsumable_(e);
    }
  } catch (err) {
    console.error(err);
  }
}

/** Menu: Sign-up board > Refresh roster */
function refreshRoster() {
  forgetSettings_();
  maintain_();
  SpreadsheetApp.getActiveSpreadsheet().toast('The roster is up to date.', 'Sign-up board', 3);
}

function doGet(e) {
  forgetSettings_();
  return respond_(function () {
    const p = (e && e.parameter) || {};
    const action = p.action || 'list';
    if (action === 'consumables') return { ok: true, consumables: consumablesPayload_() };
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
  forgetSettings_();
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
      startTime: startTime_(),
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
    time: r.time || startTime_(),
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
    scheduleToast_('Couldn’t read “' + row.badTime + '” as a time. Type it like 20:30. ' +
      'Until then, the raid starts at ' + run.time + '.');
    return;
  }

  const what = (run.raid || 'The raid') + ' (' + fmtLong_(run.key) + ')';
  let msg;
  if (run.date === run.key && run.time === startTime_()) {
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
    // Room for a second group's worth of people (two 10-man groups on one night, say), every tank and
    // healer spot, and always a free row below the longest column to drag or type into.
    const longest = grid.reduce(function (m, g) { return Math.max(m, g.length); }, 0);
    const height = Math.max(SETTINGS.rosterRows || 0, Math.max(3, info ? Math.max(info.tanks, info.healers) : 0, longest) + 1);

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
    created: 'New Schedule tab, with a row for every raid this week and next. To move a raid, change its Date or Time.',
    settings: 'New Settings tab, with the raids’ start time. Change it there and the board and the Schedule follow.',
    consumables: 'New tabs: Consumables, with what each class and spec brings to raids, and Consumable items, ' +
      'with what each item does. Edit them and the board follows.'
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
    if (layout.time !== -1) row[layout.time] = startTime_();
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

/**
 * Creates missing tabs and moves an older dungeon setup over to raids. Returns what it changed.
 * A problem with the consumables tabs never stands in the way of a sign-up; setup (strict) reports it.
 */
function ensureTabs_(strict) {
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
  try {
    if (ensureSettings_() && !change) change = 'settings';
  } catch (err) {
    if (strict) throw err;
    console.error(err);
  }
  try {
    if (ensureConsumables_() && !change) change = 'consumables';
  } catch (err) {
    if (strict) throw err;
    console.error(err);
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
/* Settings                                                             */
/* ------------------------------------------------------------------ */

// The start time as the Settings tab has it, read once per run of the script.
let startTimeCache_ = null;

/** A new run of the script (a request, an edit, the menu) reads the Settings tab afresh. */
function forgetSettings_() {
  startTimeCache_ = null;
}

/** The row of the Settings tab with the start time, as { row, raw, time } (time: '' if unreadable), or null. */
function startSetting_() {
  const sh = tab_(SETTINGS_TAB);
  if (!sh || sh.getLastRow() < 2) return null;
  const values = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
  for (let i = 0; i < values.length; i++) {
    if (START_LABEL.test(toText_(values[i][0]))) {
      return { row: i + 2, raw: values[i][1], time: toTime_(values[i][1], sheetTimeZone_()) };
    }
  }
  return null;
}

/** When raids start: the Settings tab's time, or SETTINGS.startTime without one (or with one it can't read). */
function startTime_() {
  if (startTimeCache_) return startTimeCache_;
  let t = '';
  try {
    const at = startSetting_();
    t = at ? at.time : '';
  } catch (err) {
    console.error(err);
  }
  startTimeCache_ = t || SETTINGS.startTime;
  return startTimeCache_;
}

/** Adds the Settings tab after the Schedule when it's missing, or empty. Returns true if it did. */
function ensureSettings_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SETTINGS_TAB);
  if (sh && sh.getLastRow() > 0) return false;
  if (!sh) {
    const names = ss.getSheets().map(function (x) { return x.getName(); });
    const after = names.indexOf(SCHEDULE_TAB);
    sh = ss.insertSheet(SETTINGS_TAB, after === -1 ? beforeArchives_(ss) : after + 1);
  }
  sh.getRange('B:B').setNumberFormat('@'); // a time stays as typed
  sh.getRange(1, 1, 2, SETTINGS_COLUMNS.length).setValues([
    labels_(SETTINGS_COLUMNS),
    ['Start time', SETTINGS.startTime, START_HELP]
  ]);
  styleSettings_(sh);
  forgetSettings_();
  return true;
}

function styleSettings_(sh) {
  if (!sh) return;
  styleHeader_(sh, SETTINGS_COLUMNS);
  sh.getRange('B:B').setNumberFormat('@');
  const rows = Math.max(1, sh.getMaxRows() - 1);
  sh.getRange(2, 1, rows, 1).setFontWeight('bold');
  sh.getRange(2, 3, rows, 1).setWrap(true).setFontColor(LOOK.soft);
  sh.getRange(2, 1, rows, SETTINGS_COLUMNS.length).setVerticalAlignment('top');
  sh.setTabColor(LOOK.accent);
}

/**
 * After an edit in Settings. A new start time moves every upcoming raid in the Schedule that was at
 * the old one (a raid an officer gave another time keeps it), and the toast says what changed.
 */
function explainSettingsEdit_(e) {
  const range = e && e.range;
  if (!range || range.getNumRows() !== 1 || range.getNumColumns() !== 1 || range.getColumn() !== 2) return;
  const at = startSetting_();
  if (!at || at.row !== range.getRow()) return;
  if (!at.time) {
    settingsToast_('Couldn’t read “' + toText_(at.raw).slice(0, 40) + '” as a time. Type it like 20:30. ' +
      'Until then, raids start at ' + SETTINGS.startTime + '.');
    return;
  }
  const before = toTime_(e.oldValue, sheetTimeZone_());
  let moved = 0;
  withLock_(function () {
    if (before && before !== at.time) moved = retimeSchedule_(before, at.time);
    syncRoster_({});
  });
  let msg = 'Raids now start at ' + at.time + ' server time, and sign-ups close then.';
  if (moved) {
    msg += ' ' + (moved === 1 ? 'One raid' : moved + ' raids') + ' in the Schedule moved from ' + before + ' to ' + at.time + '.';
  }
  msg += ' A raid with another Time in the Schedule keeps it. The board updates within a minute.';
  settingsToast_(msg);
}

/** Moves the Schedule's raids that haven't started yet from one start time to another. Returns how many. */
function retimeSchedule_(from, to) {
  const sh = tab_(SCHEDULE_TAB);
  if (!sh) return 0;
  const layout = scheduleLayout_(sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0]);
  if (layout.time === -1) return 0;
  const now = nowKey_();
  let count = 0;
  readSchedule_().forEach(function (r) {
    if (r.time !== from || now >= r.date + 'T' + r.time) return;
    sh.getRange(r.row, layout.time + 1).setValue(to);
    count++;
  });
  return count;
}

function settingsToast_(msg) {
  SpreadsheetApp.getActiveSpreadsheet().toast(msg, 'Settings', 10);
}

/* ------------------------------------------------------------------ */
/* Raid consumables                                                     */
/* ------------------------------------------------------------------ */

// Consumables: one block per class. Column A carries the class colour, B names the group (a row
// without one belongs to the group above), C onwards hold one spec each. Consumable items: what each item does.
const CONSUMABLES_TAB = 'Consumables';
const CONSUMABLE_ITEMS_TAB = 'Consumable items';
const CONSUMABLES_WIDTH = 6; // A–F: up to four specs per class
const CONSUMABLE_GROUPS = [
  { key: 'flask', label: 'Flask', aliases: ['flask', 'flasks'] },
  { key: 'elixirs', label: 'Elixirs', aliases: ['elixir', 'elixirs'] },
  { key: 'jujus', label: 'Jujus', aliases: ['juju', 'jujus'] },
  { key: 'food', label: 'Food', aliases: ['food', 'drink', 'food and drink'] },
  { key: 'weapon', label: 'Weapon', aliases: ['weapon', 'weapons', 'weapon buff', 'weapon buffs'] },
  { key: 'ammo', label: 'Ammo', aliases: ['ammo', 'ammunition'] },
  { key: 'potions', label: 'Potions', aliases: ['potion', 'potions'] },
  { key: 'also', label: 'Also bring', aliases: ['also', 'also bring', 'other', 'others'] },
  { key: 'note', label: 'Tip', aliases: ['tip', 'tips', 'note', 'notes'] }
];
const CONSUMABLES_HELP = [
  'One block per class and one column per spec. Keep those names as they are: the board matches them.',
  'Type one item per cell, or “Item A or Item B” when either will do. Add “(Optional)” after a name for nice-to-haves. A row without a group name belongs to the group above it.',
  'To add more, insert a row inside a group. Short names like “Mongoose” or “Free Action” work too. What each item does is in the Consumable items tab.'
];
const CONSUMABLE_ITEM_COLUMNS = [
  { label: 'Item', width: 250, aliases: ['item', 'name'],
    note: 'The name as the Consumables tab writes it. Rename an item here and the Consumables tab follows.' },
  { label: 'What it does', width: 420, aliases: ['what it does', 'effect'],
    note: 'Shown under the item\'s name on the board. Keep it short.' },
  { label: 'Type', width: 100, aliases: ['type'],
    note: 'Flask, Elixir, Juju, Food, Weapon, Potion, Ammo or Other. The board lists what\'s new in Forever by type.' },
  { label: 'New in Forever', width: 120, aliases: ['new in forever', 'new'],
    note: 'Tick the items that are new in WoW Forever. The board marks them New.' }
];
const CONSUMABLE_ITEMS_HELP = 'To add an item, add a row here, then type its name in the Consumables tab.';
const CHECKED_NOTE = 'When the lists were last checked against the guides. The board shows this date.';

/** What the board asks for: the lists as the officers keep them, or the starting lists if a tab is missing. */
function consumablesPayload_() {
  const lists = readConsumables_();
  const items = readConsumableItems_();
  return {
    checked: lists ? lists.checked : CONSUMABLES_SEED.checked,
    items: items || CONSUMABLES_SEED.items,
    specs: lists ? lists.specs : CONSUMABLES_SEED.specs
  };
}

/**
 * Fills in the two tabs with the starting lists when they're missing, or empty (a run that stopped
 * halfway leaves an empty tab). Returns true if it filled one.
 */
function ensureConsumables_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let made = false;
  let sh = ss.getSheetByName(CONSUMABLES_TAB);
  if (!sh || sh.getLastRow() === 0) {
    if (!sh) sh = ss.insertSheet(CONSUMABLES_TAB, beforeArchives_(ss));
    seedConsumables_(sh);
    styleConsumables_(sh);
    made = true;
  }
  let it = ss.getSheetByName(CONSUMABLE_ITEMS_TAB);
  if (!it || it.getLastRow() === 0) {
    if (!it) {
      const names = ss.getSheets().map(function (s) { return s.getName(); });
      it = ss.insertSheet(CONSUMABLE_ITEMS_TAB, names.indexOf(CONSUMABLES_TAB) + 1);
    }
    seedConsumableItems_(it);
    styleConsumableItems_(it);
    made = true;
  }
  return made;
}

/** New tabs go after the working tabs and before the archives. */
function beforeArchives_(ss) {
  const names = ss.getSheets().map(function (s) { return s.getName(); });
  const at = [ARCHIVE_TAB, DUNGEON_ARCHIVE_TAB].map(function (n) { return names.indexOf(n); })
    .filter(function (i) { return i !== -1; });
  return at.length ? Math.min.apply(null, at) : names.length;
}

/** The specs of each class, in the board's order: { druid: ['Balance', 'Feral (Bear)', ...], ... }. */
function consumableSpecs_() {
  const out = {};
  Object.keys(CONSUMABLES_SEED.specs).forEach(function (key) {
    const i = key.indexOf(':');
    const cls = key.slice(0, i);
    (out[cls] = out[cls] || []).push(key.slice(i + 1));
  });
  return out;
}

/** The starting lists: a title, how it works, then a block per class with a spare row in each group. */
function seedConsumables_(sh) {
  const blank = function () { return ['', '', '', '', '', '']; };
  const rows = [];
  const title = blank();
  title[1] = 'Raid consumables';
  title[4] = 'Checked';
  title[5] = dateCell_(CONSUMABLES_SEED.checked);
  rows.push(title);
  CONSUMABLES_HELP.forEach(function (t) {
    const row = blank();
    row[1] = t;
    rows.push(row);
  });
  const specs = consumableSpecs_();
  CLASSES.forEach(function (cls) {
    const names = specs[cls];
    if (!names) return;
    rows.push(blank());
    const head = blank();
    head[1] = CLASS_NAMES[cls];
    names.forEach(function (s, j) { head[2 + j] = s; });
    rows.push(head);
    CONSUMABLE_GROUPS.forEach(function (g) {
      const lists = names.map(function (s) {
        const d = CONSUMABLES_SEED.specs[cls + ':' + s] || {};
        if (g.key === 'note') return d.note ? [d.note] : [];
        return d[g.key] || [];
      });
      const longest = Math.max.apply(null, lists.map(function (l) { return l.length; }));
      if (g.key === 'ammo' && !longest) return; // only classes that use ammo get an Ammo row
      const count = Math.max(1, longest);
      for (let i = 0; i < count; i++) {
        const row = blank();
        if (i === 0) row[1] = g.label;
        lists.forEach(function (l, j) { if (l[i] !== undefined) row[2 + j] = safe_(pickText_(l[i])); });
        rows.push(row);
      }
      if (g.key !== 'note') rows.push(blank()); // room between groups, and an empty row to type into
    });
  });
  sh.getRange('B:F').setNumberFormat('@');
  sh.getRange(1, 6).setNumberFormat('d mmm yyyy'); // the Checked date
  sh.getRange(1, 1, rows.length, CONSUMABLES_WIDTH).setValues(rows);
}

function seedConsumableItems_(sh) {
  sh.getRange('A:C').setNumberFormat('@');
  const rows = [labels_(CONSUMABLE_ITEM_COLUMNS)].concat(CONSUMABLES_SEED.items.map(function (it) {
    return [safe_(it[0]), safe_(it[1]), it[2], it[3] === 'new'];
  }));
  sh.getRange(1, 1, rows.length, CONSUMABLE_ITEM_COLUMNS.length).setValues(rows);
}

/**
 * Colours the Consumables tab from what's in it, so rows officers inserted or moved fit in: a class
 * colour down column A, each group in its own band, tips in grey italics. Never moves anything.
 */
function styleConsumables_(sh) {
  if (!sh) return;
  if (sh.getMaxColumns() < CONSUMABLES_WIDTH) {
    sh.insertColumnsAfter(sh.getMaxColumns(), CONSUMABLES_WIDTH - sh.getMaxColumns());
  }
  const values = sh.getRange(1, 1, Math.max(1, sh.getLastRow()), CONSUMABLES_WIDTH).getValues();
  const layout = consumablesLayout_(values);
  const gaps = consumableGaps_(values, layout);
  const checked = checkedCell_(values);
  const bg = [];
  const ink = [];
  const weight = [];
  const style = [];
  let band = 0;
  layout.forEach(function (info, i) {
    if (info.kind === 'class') band = 0;
    else if (info.first) band++;
    const inBlock = !!info.cls && !gaps[i];
    const stripe = inBlock ? CLASS_INK[info.cls] : LOOK.white;
    const fill = info.kind === 'class' ? LOOK.run : inBlock && band % 2 === 0 ? LOOK.band : LOOK.white;
    const b = [stripe];
    const c = [stripe];
    const w = ['normal'];
    const s = ['normal'];
    for (let j = 1; j < CONSUMABLES_WIDTH; j++) {
      b.push(fill);
      let color = LOOK.ink;
      if (info.kind === 'class') color = j === 1 ? CLASS_INK[info.cls] : LOOK.ink;
      else if (j === 1) color = i === 0 ? LOOK.ink : LOOK.soft;
      else if (info.group === 'note') color = LOOK.soft;
      else if (!info.cls && !(checked && checked[0] === i && checked[1] === j)) color = LOOK.soft;
      c.push(color);
      w.push(info.kind === 'class' || (i === 0 && j === 1) ? 'bold' : 'normal');
      s.push(info.group === 'note' && j > 1 ? 'italic' : 'normal');
    }
    bg.push(b);
    ink.push(c);
    weight.push(w);
    style.push(s);
  });
  sh.getRange(1, 1, values.length, CONSUMABLES_WIDTH)
    .setBackgrounds(bg)
    .setFontColors(ink)
    .setFontWeights(weight)
    .setFontStyles(style)
    .setVerticalAlignment('top');
  sh.getRange(1, 3, values.length, CONSUMABLES_WIDTH - 2).setWrap(true);
  sh.getRange(1, 2).setFontSize(13);
  if (checked) {
    sh.getRange(checked[0] + 1, checked[1] + 1)
      .setNumberFormat('d mmm yyyy')
      .setNote(CHECKED_NOTE)
      .setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(true)
        .setHelpText('Double-click for a calendar.').build());
  }
  sh.setColumnWidth(1, 12);
  sh.setColumnWidth(2, 110);
  for (let j = 3; j <= CONSUMABLES_WIDTH; j++) sh.setColumnWidth(j, 220);
  sh.setTabColor(LOOK.accent);
}

/** Only styles the standard layout (Item, What it does, Type, New in Forever), so a hand-made one is left alone. */
function styleConsumableItems_(sh) {
  if (!sh || !headerMatches_(sh, CONSUMABLE_ITEM_COLUMNS)) return;
  const cols = CONSUMABLE_ITEM_COLUMNS.length;
  sh.getRange(1, 1, 1, cols).setValues([labels_(CONSUMABLE_ITEM_COLUMNS)]);
  styleHeader_(sh, CONSUMABLE_ITEM_COLUMNS);
  CONSUMABLE_ITEM_COLUMNS.forEach(function (c, i) { sh.getRange(1, i + 1).setNote(c.note); });
  sh.getRange('A:C').setNumberFormat('@');
  const rows = Math.max(1, sh.getMaxRows() - 1);
  sh.getBandings().forEach(function (b) { b.remove(); });
  sh.getRange(2, 1, rows, cols).applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, false, false)
    .setFirstRowColor(LOOK.white)
    .setSecondRowColor(LOOK.band);
  sh.getRange(2, 1, rows, cols).setVerticalAlignment('top');
  sh.getRange(2, 2, rows, 1).setWrap(true);
  // The dropdown and tick box reach a little past the last item, ready for the next one.
  const names = sh.getRange(1, 1, Math.max(1, sh.getLastRow()), 1).getValues();
  let last = 1;
  names.forEach(function (r, i) { if (toText_(r[0])) last = i + 1; });
  const reach = Math.min(rows, last - 1 + 40);
  sh.getRange(2, 3, reach, 1).setDataValidation(listRule_(CONSUMABLES_SEED.types));
  sh.getRange(2, 4, reach, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());
  sh.getRange('E1').setValue(CONSUMABLE_ITEMS_HELP).setFontColor(LOOK.soft).setVerticalAlignment('middle');
  sh.setColumnWidth(5, 420);
  if (!sh.getFilter()) sh.getRange(1, 1, sh.getMaxRows(), cols).createFilter();
  sh.setTabColor(LOOK.accent);
}

/**
 * What each row of the Consumables tab is. A class name in column B starts a block and its row names
 * the specs; a group name starts a group; an empty B continues the group above. Anything else in B
 * (the title, the help, a label the script doesn't know) belongs to no group.
 */
function consumablesLayout_(values) {
  let cls = '';
  let specs = [];
  let group = '';
  return values.map(function (row) {
    const label = toText_(row[1]);
    const id = classIdOf_(label);
    if (id) {
      cls = id;
      group = '';
      specs = row.slice(2).map(function (v) { return clean_(toText_(v), 40); });
      return { kind: 'class', cls: cls, specs: specs, group: '', first: false };
    }
    if (label) {
      group = groupKeyOf_(label);
      return { kind: group ? 'group' : 'other', cls: cls, specs: specs, group: group, first: !!group };
    }
    return { kind: cls && group ? 'group' : 'other', cls: cls, specs: specs, group: group, first: false };
  });
}

/** Empty rows between one class's last row and the next class: they get no colour. */
function consumableGaps_(values, layout) {
  const gaps = [];
  let boundary = true;
  for (let i = values.length - 1; i >= 0; i--) {
    if (layout[i].kind === 'class') {
      gaps[i] = false;
      boundary = true;
      continue;
    }
    const empty = values[i].every(function (v) { return toText_(v) === ''; });
    gaps[i] = empty && boundary;
    if (!empty) boundary = false;
  }
  return gaps;
}

function classIdOf_(text) {
  const t = String(text || '').trim().toLowerCase();
  if (!t) return '';
  for (let i = 0; i < CLASSES.length; i++) {
    if (t === CLASSES[i] || t === CLASS_NAMES[CLASSES[i]].toLowerCase()) return CLASSES[i];
  }
  return '';
}

function groupKeyOf_(text) {
  const t = String(text || '').trim().toLowerCase().replace(/:$/, '');
  for (let i = 0; i < CONSUMABLE_GROUPS.length; i++) {
    if (CONSUMABLE_GROUPS[i].aliases.indexOf(t) !== -1) return CONSUMABLE_GROUPS[i].key;
  }
  return '';
}

/** [row, column] (0-based) of the date next to "Checked" near the top, or null. */
function checkedCell_(values) {
  for (let i = 0; i < Math.min(5, values.length); i++) {
    for (let j = 0; j < values[i].length - 1; j++) {
      if (/^(last )?checked( on)?:?$/i.test(toText_(values[i][j]))) return [i, j + 1];
    }
  }
  return null;
}

/** The lists as the Consumables tab has them now, or null without the tab (or with an empty one). */
function readConsumables_() {
  const sh = tab_(CONSUMABLES_TAB);
  if (!sh || sh.getLastRow() === 0) return null;
  const values = sh.getDataRange().getValues();
  const layout = consumablesLayout_(values);
  const specs = {};
  layout.forEach(function (info, i) {
    if (!info.cls || !info.group) return;
    for (let c = 2; c < values[i].length; c++) {
      const spec = info.specs[c - 2];
      const text = clean_(toText_(values[i][c]), 300);
      if (!spec || !text) continue;
      const key = info.cls + ':' + spec;
      const entry = specs[key] || (specs[key] = {});
      if (info.group === 'note') entry.note = entry.note ? entry.note + ' ' + text : text;
      else (entry[info.group] = entry[info.group] || []).push(pickOf_(text));
    }
  });
  const at = checkedCell_(values);
  return { specs: specs, checked: at ? toDate_(values[at[0]][at[1]], sheetTimeZone_()) : '' };
}

/** Items as [name, what it does, type] plus "new" when ticked, or null without the tab (or with an empty one). */
function readConsumableItems_() {
  const sh = tab_(CONSUMABLE_ITEMS_TAB);
  if (!sh || sh.getLastRow() === 0) return null;
  const values = sh.getDataRange().getValues();
  const at = columnsOf_(values[0] || [], CONSUMABLE_ITEM_COLUMNS);
  const out = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const name = clean_(toText_(row[at[0]]), 80);
    if (!name) continue;
    const item = [name, clean_(toText_(row[at[1]]), 200), clean_(toText_(row[at[2]]), 30)];
    if (isTicked_(row[at[3]])) item.push('new');
    out.push(item);
  }
  return out;
}

/** Where each column is, found by its label; a column that isn't found keeps its usual place. */
function columnsOf_(head, columns) {
  const texts = head.map(function (h) { return toText_(h).toLowerCase(); });
  return columns.map(function (c, i) {
    const at = texts.findIndex(function (t) { return t === c.label.toLowerCase() || c.aliases.indexOf(t) !== -1; });
    return at === -1 ? i : at;
  });
}

function isTicked_(v) {
  return v === true || /^(yes|y|x|new|true|1|✓|✔)$/i.test(toText_(v));
}

/** "Dark Rune or Demonic Rune" is a choice of two; a single name is just itself. */
function pickOf_(text) {
  const names = splitPick_(text);
  return names.length === 1 ? names[0] : names;
}

function splitPick_(text) {
  return String(text).split(/\s+or\s+|\s*\/\s*/i).map(function (s) { return s.trim(); }).filter(Boolean);
}

function pickText_(pick) {
  return Array.isArray(pick) ? pick.join(' or ') : String(pick);
}

/** Names match whatever the case, spacing or kind of apostrophe. */
function itemKey_(name) {
  return String(name || '').toLowerCase().replace(/[’‘`´]/g, '\'').replace(/\s+/g, ' ').trim();
}

const OPTIONAL_MARK = /\s*[(\[]\s*(optional|opt\.?)\s*[)\]]\s*$/i;

/** "Rum (Optional)" is Rum, marked optional. */
function splitOptional_(name) {
  const s = String(name || '');
  const m = OPTIONAL_MARK.exec(s);
  return m ? { name: s.slice(0, m.index).trim(), optional: true } : { name: s.trim(), optional: false };
}

function looseKey_(name) {
  return itemKey_(name).replace(/\b(the|of)\b/g, ' ').replace(/\s+/g, ' ').trim();
}

/** The items by exact name, by name without "the" and "of", and by each word (when only one item has it). */
function itemIndex_(items) {
  const idx = { exact: {}, loose: {}, word: {}, list: [] };
  const claim = function (map, key, it) { map[key] = key in map && map[key] !== it ? null : it; };
  (items || []).forEach(function (it) {
    const key = itemKey_(it[0]);
    if (!key || idx.exact[key]) return;
    idx.exact[key] = it;
    idx.list.push(it);
    claim(idx.loose, looseKey_(it[0]), it);
    key.split(' ').forEach(function (w) { if (w.length > 2) claim(idx.word, w, it); });
  });
  return idx;
}

/**
 * The item a name in the Consumables tab means, as the board finds it: the exact name; the name
 * without "the" and "of" ("Elixir of Phalanx"); the start of the name next to it ("Elixir of the
 * Grizzly or Mongoose"); the only item that starts with those words ("Free Action"); the only item
 * with that one word in its name ("Rum"). exact says whether it was the first. Null if none.
 */
function findItem_(idx, name, others) {
  const key = itemKey_(name);
  if (!key) return null;
  const own = function (k) { return Object.prototype.hasOwnProperty.call(idx.exact, k) ? idx.exact[k] : null; };
  const loose = function (n) {
    const k = looseKey_(n);
    return k && Object.prototype.hasOwnProperty.call(idx.loose, k) ? idx.loose[k] : null;
  };
  if (own(key)) return { item: own(key), exact: true };
  let hit = loose(name);
  (others || []).some(function (o) {
    if (hit) return true;
    const next = own(itemKey_(o)) || loose(o);
    if (!next) return false;
    const words = next[0].split(' ');
    for (let cut = 1; cut < words.length && !hit; cut++) hit = own(itemKey_(words.slice(0, words.length - cut).join(' ') + ' ' + name));
    return !!hit;
  });
  if (!hit) {
    const starts = idx.list.filter(function (it) { return itemKey_(it[0]).indexOf(key + ' ') === 0; });
    if (starts.length === 1) hit = starts[0];
  }
  if (!hit && key.indexOf(' ') === -1 && Object.prototype.hasOwnProperty.call(idx.word, key)) hit = idx.word[key];
  return hit ? { item: hit, exact: false } : null;
}

/**
 * After an edit in Consumables: names typed differently from the items list ("flask of the titans",
 * "Sage's Tea") take its spelling, short names it can place ("Mongoose") stay as typed, and names it
 * doesn't know are pointed out. "(Optional)" after a name is kept.
 */
function explainConsumablesEdit_(range) {
  const sh = range.getSheet();
  const values = sh.getDataRange().getValues();
  const layout = consumablesLayout_(values);
  const idx = itemIndex_(readConsumableItems_() || CONSUMABLES_SEED.items);
  const unknown = [];
  const top = range.getRow();
  const left = range.getColumn();
  for (let r = top; r < top + range.getNumRows() && r <= values.length; r++) {
    const info = layout[r - 1];
    if (!info.cls || !info.group || info.group === 'note') continue;
    for (let c = Math.max(3, left); c < left + range.getNumColumns() && c <= values[r - 1].length; c++) {
      const text = toText_(values[r - 1][c - 1]);
      if (!text) continue;
      const parts = splitPick_(text).map(splitOptional_);
      const names = parts.map(function (p) { return p.name; });
      const found = names.map(function (n) {
        return findItem_(idx, n, names.filter(function (o) { return o !== n; }));
      });
      // "Stamina or Strength +20": nothing to look up, so nothing to point out either.
      if (!found.some(Boolean) && names.length > 1) continue;
      const tidy = parts.map(function (p, i) {
        const hit = found[i];
        if (!hit && p.name && unknown.indexOf(p.name) === -1) unknown.push(p.name);
        return (hit && hit.exact ? hit.item[0] : p.name) + (p.optional ? ' (Optional)' : '');
      }).join(' or ');
      if (tidy !== text) sh.getRange(r, c).setValue(safe_(tidy));
    }
  }
  if (!unknown.length) return;
  const list = unknown.slice(0, 3).map(function (n) { return '“' + n + '”'; }).join(', ') +
    (unknown.length > 3 ? ' and ' + (unknown.length - 3) + ' more' : '');
  SpreadsheetApp.getActiveSpreadsheet().toast('Not in the Consumable items tab: ' + list +
    '. Check the spelling, or add it there so the board can say what it does.', 'Consumables', 10);
}

/** Renaming an item in Consumable items renames it in the Consumables tab too. */
function renameConsumable_(e) {
  const range = e && e.range;
  if (!range || range.getNumRows() !== 1 || range.getNumColumns() !== 1 || range.getRow() < 2) return;
  const sh = range.getSheet();
  const head = sh.getRange(1, 1, 1, Math.max(CONSUMABLE_ITEM_COLUMNS.length, sh.getLastColumn())).getValues()[0];
  if (range.getColumn() !== columnsOf_(head, CONSUMABLE_ITEM_COLUMNS)[0] + 1) return;
  const before = clean_(toText_(e.oldValue), 80);
  const after = clean_(toText_(e.value), 80);
  if (!before || !after || itemKey_(before) === itemKey_(after)) return;
  const cons = tab_(CONSUMABLES_TAB);
  if (!cons) return;
  const values = cons.getDataRange().getValues();
  const layout = consumablesLayout_(values);
  let count = 0;
  layout.forEach(function (info, i) {
    if (!info.cls || !info.group || info.group === 'note') return;
    for (let c = 2; c < values[i].length; c++) {
      const text = toText_(values[i][c]);
      if (!text) continue;
      let hit = false;
      const names = splitPick_(text).map(function (n) {
        const p = splitOptional_(n);
        if (itemKey_(p.name) !== itemKey_(before)) return n;
        hit = true;
        count++;
        return after + (p.optional ? ' (Optional)' : '');
      });
      if (hit) cons.getRange(i + 1, c + 1).setValue(safe_(names.join(' or ')));
    }
  });
  if (count) {
    SpreadsheetApp.getActiveSpreadsheet().toast('Renamed in ' + count + (count === 1 ? ' place' : ' places') +
      ' on the Consumables tab.', 'Consumables', 5);
  }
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
      time: time || startTime_(),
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

/* ------------------------------------------------------------------ */
/* What the Consumables tabs start with                                 */
/* ------------------------------------------------------------------ */

// The same lists the board ships with in consumables.js. Once the tabs exist, officers edit them there.
// <consumables-seed>
const CONSUMABLES_SEED = {
  checked: '2026-12-09',
  types: ['Flask', 'Elixir', 'Juju', 'Food', 'Weapon', 'Potion', 'Ammo', 'Other'],
  items: [
    ['Flask of the Titans', '+1,200 maximum health', 'Flask'],
    ['Flask of Supreme Power', '+150 spell damage', 'Flask'],
    ['Flask of Distilled Wisdom', '+2,000 maximum mana', 'Flask'],
    ['Flask of Chromatic Resistance', '+25 to all resistances, for bosses that hit with magic', 'Flask'],
    ['Flask of Natural Aggression', 'Stamina, plus crit in Barrow Deeps and Hyjal Summit', 'Flask', 'new'],
    ['Flask of Natural Accuracy', 'Stamina, plus hit in Barrow Deeps and Hyjal Summit', 'Flask', 'new'],
    ['Flask of Natural Precision', 'Stamina, plus fewer dodged and parried attacks in Barrow Deeps and Hyjal Summit', 'Flask', 'new'],
    ['Flask of Natural Swiftness', 'Stamina, plus haste in Barrow Deeps and Hyjal Summit', 'Flask', 'new'],
    ['Elixir of the Grizzly', '+25 Strength, +2% crit', 'Elixir', 'new'],
    ['Elixir of the Mongoose', '+25 Agility, +2% crit', 'Elixir'],
    ['Elixir of Ferocity', '+18 Strength, +18 Agility', 'Elixir', 'new'],
    ['Elixir of Cunning', '+25 Agility, +25 Intellect', 'Elixir', 'new'],
    ['Elixir of Greater Agility', '+25 Agility, cheaper', 'Elixir'],
    ['Winterfall Firewater', '+35 melee attack power', 'Elixir'],
    ['Distilled Firewater', '+35 melee attack power', 'Elixir', 'new'],
    ['R.O.I.D.S.', '+25 Strength', 'Elixir'],
    ['Ground Scorpok Assay', '+25 Agility', 'Elixir'],
    ['Greater Arcane Elixir', '+35 spell damage', 'Elixir'],
    ['Elixir of Shadow Power', '+40 Shadow damage', 'Elixir'],
    ['Elixir of Nature Power', '+40 Nature damage', 'Elixir', 'new'],
    ['Elixir of the Owl', '+25 Intellect, +2% crit', 'Elixir', 'new'],
    ['Greater Mageblood Elixir', '20 mana every 5 sec', 'Elixir', 'new'],
    ['Greater Cleric’s Elixir', '+40 healing', 'Elixir', 'new'],
    ['Elixir of Sages', '+25 Spirit, +2% crit', 'Elixir', 'new'],
    ['Elixir of the Sages', '+18 Intellect, +18 Spirit', 'Elixir'],
    ['Elixir of Greater Defense', '+450 armor', 'Elixir'],
    ['Elixir of Fortitude', '+200 maximum health', 'Elixir', 'new'],
    ['Elixir of Greater Fortitude', '+400 maximum health', 'Elixir', 'new'],
    ['Elixir of the Phalanx', '+400 maximum health, +500 armor', 'Elixir', 'new'],
    ['Gift of Arthas', '+10 Shadow resistance, and attackers take more damage', 'Elixir'],
    ['Juju Power', '+30 Strength; doesn’t stack with the Grizzly', 'Juju'],
    ['Juju Might', '+40 attack power; doesn’t stack with Firewater', 'Juju'],
    ['Juju Flurry', '+3% attack speed for 20 sec', 'Juju'],
    ['Juju Guile', '+30 Intellect', 'Juju'],
    ['Juju Escape', '+5% dodge for 10 sec', 'Juju'],
    ['Juju Ember', '+15 Fire resistance', 'Juju'],
    ['Juju Chill', '+15 Frost resistance', 'Juju'],
    ['Smoked Desert Dumplings', '+20 Strength', 'Food'],
    ['Bear Bruscitti', '+20 Strength', 'Food'],
    ['Steaming Stag Steak', '+20 Strength', 'Food'],
    ['Swiftstrike Steak', '+20 Agility', 'Food', 'new'],
    ['Grilled Squid', '+1% crit (no longer Agility in Forever)', 'Food'],
    ['Mightfish Steak', '+40 attack power', 'Food'],
    ['Poached Sunscale Salmon', '+40 attack power, cheaper', 'Food'],
    ['Baked Salmon', '+28 spell damage', 'Food'],
    ['Lobster Stew', '+28 spell damage', 'Food'],
    ['Nightfin Soup', '+22 spell damage, cheaper', 'Food'],
    ['Sage’s Tea', 'Mana while you drink, then +44 healing', 'Food'],
    ['Soaring Pamplona', '+20 Intellect', 'Food'],
    ['Runn Tum Tuber Surprise', '+15 Intellect', 'Food'],
    ['Dirge’s Kickin’ Chimaerok Chops', '+25 Stamina', 'Food'],
    ['Savory Turtle Stew', '+20 Stamina', 'Food'],
    ['Plated Armorfish', '+150 armor', 'Food', 'new'],
    ['Dragonbreath Chili', 'You breathe fire at enemies you hit; stacks with food', 'Food'],
    ['Rumsey Rum Black Label', '+15 Stamina; stacks with food', 'Food'],
    ['Kreeg’s Stout Beatdown', '+25 Spirit, −5 Intellect; stacks with food', 'Food'],
    ['Elemental Sharpening Stone', '+2% crit', 'Weapon'],
    ['Dense Sharpening Stone', '+8 damage, for blades and polearms', 'Weapon'],
    ['Dense Weightstone', '+8 damage, for maces and staves', 'Weapon'],
    ['Brilliant Wizard Oil', '+36 spell damage and healing, +1% spell crit', 'Weapon'],
    ['Brilliant Mana Oil', '15 mana every 5 sec, +30 healing', 'Weapon'],
    ['Wizard Oil', '+24 spell damage and healing', 'Weapon'],
    ['Lesser Mana Oil', '10 mana every 5 sec, +20 healing', 'Weapon'],
    ['Instant Poison VI', 'On the main hand', 'Weapon'],
    ['Deadly Poison V', 'On the off hand', 'Weapon'],
    ['Major Spellstone', '+21 Shadow damage, +2% spell haste', 'Weapon'],
    ['Major Firestone', '+21 Fire damage, +2% spell crit', 'Weapon'],
    ['Scroll of Imbue Precision', '+1% crit, on a staff', 'Weapon'],
    ['Scroll of Imbue Greater Flame', '+20 Fire damage, on a staff', 'Weapon'],
    ['Scroll of Imbue Greater Frost', '+20 Frost damage, on a staff', 'Weapon'],
    ['Mighty Rage Potion', 'Rage, and +60 Strength for 20 sec', 'Potion'],
    ['Major Frenzy Potion', '+80 attack power for 30 sec', 'Potion', 'new'],
    ['Major Spellblasting Potion', '+47 spell damage for 30 sec', 'Potion', 'new'],
    ['Major Mender’s Potion', '+88 healing for 30 sec', 'Potion', 'new'],
    ['Major Mana Potion', '1,350 to 2,250 mana', 'Potion'],
    ['Major Healing Potion', 'For emergencies', 'Potion'],
    ['Major Rejuvenation Potion', 'Health and mana', 'Potion'],
    ['Greater Stoneshield Potion', '+2,000 armor for 2 min', 'Potion'],
    ['Free Action Potion', 'Immune to stuns and slows for 30 sec', 'Potion'],
    ['Limited Invulnerability Potion', 'Immune to physical attacks for 6 sec', 'Potion'],
    ['Thorium Headed Arrows', 'A full quiver every raid night', 'Ammo'],
    ['Thorium Shells', 'A full ammo pouch every raid night', 'Ammo'],
    ['Swiftstrike Shot', 'Made by Engineers', 'Ammo'],
    ['Swiftfeather Arrows', 'Made by Engineers', 'Ammo'],
    ['Doomshot', 'From dungeon bosses', 'Ammo'],
    ['Miniature Cannon Balls', 'From dungeon bosses', 'Ammo'],
    ['Thistle Tea', '100 energy, 5-minute cooldown', 'Other'],
    ['Dark Rune', 'Mana for a little health, on its own cooldown', 'Other'],
    ['Demonic Rune', 'Mana for a little health, on its own cooldown', 'Other'],
    ['Major Healthstone', 'From a Warlock, on its own cooldown', 'Other'],
    ['Goblin Sapper Charge', 'Engineers: damage on packs, and some to you', 'Other'],
    ['Dense Dynamite', 'Engineers: damage on packs', 'Other'],
    ['EZ-Thro Thorium Grenade', 'Engineers: threat on packs', 'Other', 'new'],
    ['Ez-Thro Dynamite II', 'Fire damage on packs; anyone can throw it', 'Other'],
    ['Flash Powder', 'For Vanish, unless you have Reagent Economy', 'Other'],
    ['Heavy Runecloth Bandage', 'Between pulls', 'Other'],
    ['Mana Ruby', 'Conjure one before each boss', 'Other'],
    ['Arcane Powder', 'For Arcane Brilliance', 'Other'],
    ['Soul Shards', 'A full stack for stones, Soulstone and summons', 'Other'],
    ['Ankh', 'For Reincarnation, unless a Legacy talent removes the cost', 'Other'],
    ['Druid reagents', 'For Rebirth and Gift of the Wild; keep a stack in your bags', 'Other']
  ],
  specs: {
    'druid:Balance': {
      flask: ['Flask of Supreme Power'],
      elixirs: ['Greater Arcane Elixir', 'Elixir of Nature Power', 'Elixir of the Owl', 'Greater Mageblood Elixir'],
      food: [['Baked Salmon', 'Nightfin Soup']],
      weapon: ['Wizard Oil'],
      potions: ['Major Spellblasting Potion', 'Major Mana Potion'],
      also: [['Dark Rune', 'Demonic Rune'], ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)']
    },
    'druid:Feral (Bear)': {
      flask: [['Flask of the Titans', 'Flask of Chromatic Resistance']],
      elixirs: ['Elixir of the Phalanx', ['Elixir of the Grizzly', 'Elixir of the Mongoose']],
      jujus: ['Juju Power', ['Juju Might', 'Winterfall Firewater']],
      food: [['Dirge’s Kickin’ Chimaerok Chops', 'Plated Armorfish']],
      weapon: [['Dense Weightstone', 'Dense Sharpening Stone']],
      potions: ['Greater Stoneshield Potion', 'Mighty Rage Potion', 'Major Healing Potion', 'Free Action Potion'],
      also: [['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)'],
      note: 'Plated Armorfish is for when you have no Stamina food. The grenade works in Bear Form.'
    },
    'druid:Feral (Cat)': {
      flask: [['Flask of Natural Aggression', 'Flask of the Titans']],
      elixirs: [['Elixir of the Mongoose', 'Elixir of the Grizzly']],
      jujus: ['Juju Power', ['Juju Might', 'Winterfall Firewater']],
      food: [['Swiftstrike Steak', 'Steaming Stag Steak', 'Poached Sunscale Salmon']],
      weapon: [['Dense Weightstone', 'Dense Sharpening Stone']],
      potions: [['Mighty Rage Potion', 'Major Frenzy Potion'], 'Major Mana Potion'],
      also: ['Thistle Tea', ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)'],
      note: 'New in Forever: cats can drink potions and elixirs and use Thistle Tea without leaving Cat Form.'
    },
    'druid:Restoration': {
      flask: ['Flask of Distilled Wisdom'],
      elixirs: ['Greater Cleric’s Elixir', 'Greater Mageblood Elixir', ['Elixir of Sages', 'Elixir of the Owl']],
      food: [['Sage’s Tea', 'Runn Tum Tuber Surprise']],
      weapon: [['Lesser Mana Oil', 'Wizard Oil']],
      potions: ['Major Mana Potion', 'Major Mender’s Potion'],
      also: [['Dark Rune', 'Demonic Rune'], ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)']
    },
    'hunter:Beast Mastery': {
      flask: ['Flask of Natural Aggression'],
      elixirs: ['Elixir of the Mongoose', 'Elixir of Fortitude (Optional)'],
      food: ['Grilled Squid'],
      ammo: [['Swiftstrike Shot', 'Swiftfeather Arrows', 'Doomshot']],
      potions: ['Major Frenzy Potion', 'Major Mana Potion'],
      also: [['Dark Rune', 'Demonic Rune'], ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)'],
      note: 'Your pet copies your food buff. Drink Major Frenzy Potion with Bestial Wrath.'
    },
    'hunter:Marksmanship': {
      flask: ['Flask of Natural Aggression'],
      elixirs: ['Elixir of the Mongoose', 'Elixir of Fortitude (Optional)'],
      food: ['Grilled Squid'],
      ammo: [['Swiftstrike Shot', 'Swiftfeather Arrows', 'Doomshot']],
      potions: ['Major Frenzy Potion', 'Major Mana Potion'],
      also: [['Dark Rune', 'Demonic Rune'], ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)'],
      note: 'Drink Major Frenzy Potion with Rapid Fire.'
    },
    'hunter:Survival': {
      flask: ['Flask of Natural Precision'],
      elixirs: ['Elixir of the Mongoose', 'Elixir of Fortitude (Optional)'],
      jujus: [['Juju Might', 'Winterfall Firewater']],
      food: ['Grilled Squid'],
      weapon: ['Dense Sharpening Stone'],
      ammo: [['Thorium Headed Arrows', 'Thorium Shells']],
      potions: ['Major Frenzy Potion', 'Major Mana Potion'],
      also: [['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)'],
      note: 'Survival fights in melee in Forever, so the stone and Natural Precision are for your melee weapon.'
    },
    'mage:Arcane': {
      flask: ['Flask of Supreme Power'],
      elixirs: ['Greater Arcane Elixir', 'Elixir of the Owl', 'Greater Mageblood Elixir'],
      food: [['Baked Salmon', 'Soaring Pamplona']],
      weapon: [['Wizard Oil', 'Scroll of Imbue Precision']],
      potions: ['Major Mana Potion', 'Major Spellblasting Potion'],
      also: [['Dark Rune', 'Demonic Rune'], ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)'],
      note: 'Soaring Pamplona is for long fights where you run out of mana.'
    },
    'mage:Fire': {
      flask: ['Flask of Supreme Power'],
      elixirs: ['Greater Arcane Elixir', 'Elixir of the Owl', 'Greater Mageblood Elixir'],
      food: [['Baked Salmon', 'Nightfin Soup']],
      weapon: [['Wizard Oil', 'Scroll of Imbue Greater Flame']],
      potions: ['Major Spellblasting Potion', 'Major Mana Potion'],
      also: [['Dark Rune', 'Demonic Rune'], ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)']
    },
    'mage:Frost': {
      flask: ['Flask of Supreme Power'],
      elixirs: ['Greater Arcane Elixir', 'Elixir of the Owl', 'Greater Mageblood Elixir'],
      food: [['Baked Salmon', 'Soaring Pamplona']],
      weapon: [['Wizard Oil', 'Scroll of Imbue Greater Frost']],
      potions: ['Major Spellblasting Potion', 'Major Mana Potion'],
      also: [['Dark Rune', 'Demonic Rune'], ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)']
    },
    'paladin:Holy': {
      flask: ['Flask of Distilled Wisdom'],
      elixirs: ['Greater Cleric’s Elixir', 'Greater Mageblood Elixir'],
      food: [['Sage’s Tea', 'Soaring Pamplona']],
      weapon: [['Lesser Mana Oil', 'Wizard Oil']],
      potions: ['Major Mana Potion', 'Major Mender’s Potion'],
      also: [['Dark Rune', 'Demonic Rune'], ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)'],
      note: 'Drink Major Mender’s Potion in a burn phase.'
    },
    'paladin:Protection': {
      flask: [['Flask of the Titans', 'Flask of Supreme Power']],
      elixirs: ['Greater Arcane Elixir', 'Elixir of the Phalanx', 'Elixir of the Mongoose'],
      jujus: ['Juju Power', ['Juju Might', 'Winterfall Firewater']],
      food: ['Baked Salmon', 'Dragonbreath Chili (Optional)'],
      weapon: ['Wizard Oil'],
      potions: ['Greater Stoneshield Potion', 'Major Mana Potion', 'Free Action Potion'],
      also: [['Dark Rune', 'Demonic Rune'], 'Rumsey Rum Black Label', ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)'],
      note: 'Use Flask of Supreme Power on fights where threat is the problem.'
    },
    'paladin:Retribution': {
      flask: [['Flask of Supreme Power', 'Flask of Natural Precision']],
      elixirs: [['Elixir of the Grizzly', 'Elixir of the Mongoose'], 'Greater Arcane Elixir'],
      jujus: ['Juju Power', ['Juju Might', 'Winterfall Firewater']],
      food: ['Dragonbreath Chili (Optional)'],
      weapon: ['Wizard Oil'],
      potions: [['Major Frenzy Potion', 'Major Spellblasting Potion'], 'Major Mana Potion'],
      also: [['Dark Rune', 'Demonic Rune'], ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)']
    },
    'priest:Discipline': {
      flask: ['Flask of Distilled Wisdom'],
      elixirs: ['Greater Cleric’s Elixir', 'Greater Mageblood Elixir', 'Elixir of the Sages'],
      food: [['Sage’s Tea', 'Soaring Pamplona']],
      weapon: [['Lesser Mana Oil', 'Wizard Oil']],
      potions: ['Major Mana Potion', 'Major Mender’s Potion'],
      also: [['Dark Rune', 'Demonic Rune'], ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)']
    },
    'priest:Holy': {
      flask: ['Flask of Distilled Wisdom'],
      elixirs: ['Greater Cleric’s Elixir', 'Greater Mageblood Elixir', 'Elixir of the Sages'],
      food: [['Sage’s Tea', 'Soaring Pamplona']],
      weapon: [['Lesser Mana Oil', 'Wizard Oil']],
      potions: ['Major Mana Potion', 'Major Mender’s Potion'],
      also: [['Dark Rune', 'Demonic Rune'], 'Kreeg’s Stout Beatdown', ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)'],
      note: 'Wizard Oil is for short fights.'
    },
    'priest:Shadow': {
      flask: ['Flask of Supreme Power'],
      elixirs: ['Elixir of Shadow Power', 'Greater Arcane Elixir', 'Elixir of the Owl', 'Greater Mageblood Elixir'],
      food: [['Baked Salmon', 'Nightfin Soup']],
      weapon: ['Wizard Oil'],
      potions: ['Major Spellblasting Potion', 'Major Mana Potion'],
      also: [['Dark Rune', 'Demonic Rune'], ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)']
    },
    'rogue:Assassination': {
      flask: ['Flask of Natural Accuracy'],
      elixirs: [['Elixir of the Mongoose', 'Elixir of Ferocity'], 'Ground Scorpok Assay'],
      jujus: ['Juju Power', ['Juju Might', 'Winterfall Firewater']],
      food: ['Grilled Squid'],
      weapon: ['Dense Sharpening Stone'],
      potions: ['Major Frenzy Potion', 'Thistle Tea', 'Major Healing Potion', 'Limited Invulnerability Potion', 'Free Action Potion'],
      also: ['Heavy Runecloth Bandage', ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)'],
      note: 'In Forever a poison and a stone can share a weapon, so use both.'
    },
    'rogue:Combat': {
      flask: ['Flask of Natural Accuracy'],
      elixirs: ['Elixir of the Mongoose', 'R.O.I.D.S.'],
      jujus: ['Juju Power', ['Juju Might', 'Winterfall Firewater']],
      food: [['Grilled Squid', 'Smoked Desert Dumplings']],
      weapon: [['Dense Sharpening Stone', 'Dense Weightstone']],
      potions: ['Major Frenzy Potion', 'Thistle Tea', 'Free Action Potion'],
      also: [['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)'],
      note: 'Put a poison and a stone on both weapons: in Forever they stack. Natural Accuracy’s hit means you need less hit on your gear.'
    },
    'rogue:Subtlety': {
      flask: ['Flask of Natural Accuracy'],
      elixirs: ['Elixir of the Mongoose', 'R.O.I.D.S.'],
      jujus: ['Juju Power', ['Juju Might', 'Winterfall Firewater']],
      food: [['Grilled Squid', 'Smoked Desert Dumplings']],
      weapon: [['Dense Sharpening Stone', 'Dense Weightstone']],
      potions: ['Major Frenzy Potion', 'Thistle Tea', 'Free Action Potion'],
      also: [['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)'],
      note: 'Put a poison and a stone on both weapons: in Forever they stack.'
    },
    'shaman:Elemental': {
      flask: ['Flask of Supreme Power'],
      elixirs: ['Elixir of Nature Power', 'Greater Arcane Elixir', 'Elixir of the Owl', 'Greater Mageblood Elixir'],
      food: [['Baked Salmon', 'Nightfin Soup']],
      weapon: ['Wizard Oil'],
      potions: ['Major Spellblasting Potion', 'Major Mana Potion'],
      also: [['Dark Rune', 'Demonic Rune'], ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)']
    },
    'shaman:Enhancement': {
      flask: [['Flask of Supreme Power', 'Flask of the Titans']],
      elixirs: [['Elixir of the Grizzly', 'Elixir of the Mongoose']],
      jujus: ['Juju Power', ['Juju Might', 'Winterfall Firewater']],
      food: [['Smoked Desert Dumplings', 'Mightfish Steak']],
      weapon: [['Dense Weightstone', 'Dense Sharpening Stone']],
      potions: ['Major Frenzy Potion', 'Major Mana Potion'],
      also: [['Dark Rune', 'Demonic Rune'], ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)'],
      note: 'The stone goes on next to Windfury Weapon. Take Flask of the Titans on new bosses where staying alive matters more.'
    },
    'shaman:Restoration': {
      flask: ['Flask of Distilled Wisdom'],
      elixirs: ['Greater Cleric’s Elixir', 'Greater Mageblood Elixir', ['Elixir of the Owl', 'Elixir of Sages']],
      food: [['Sage’s Tea', 'Runn Tum Tuber Surprise']],
      weapon: ['Lesser Mana Oil'],
      potions: ['Major Mana Potion', 'Major Mender’s Potion'],
      also: [['Dark Rune', 'Demonic Rune'], ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)'],
      note: 'Have Sage’s Tea before every boss. Save Major Mender’s Potion for short fights with heavy damage.'
    },
    'warlock:Affliction': {
      flask: ['Flask of Supreme Power'],
      elixirs: ['Elixir of Shadow Power', 'Greater Arcane Elixir', 'Elixir of the Owl'],
      food: [['Baked Salmon', 'Nightfin Soup']],
      weapon: ['Major Spellstone', 'Wizard Oil'],
      potions: ['Major Spellblasting Potion', 'Major Mana Potion'],
      also: [['Dark Rune', 'Demonic Rune'], ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)'],
      note: 'The oil goes on top of your spellstone.'
    },
    'warlock:Demonology': {
      flask: ['Flask of Supreme Power'],
      elixirs: ['Greater Arcane Elixir', 'Elixir of the Owl', 'Elixir of Shadow Power'],
      food: [['Baked Salmon', 'Lobster Stew']],
      weapon: [['Major Spellstone', 'Major Firestone'], 'Wizard Oil'],
      potions: ['Major Spellblasting Potion', 'Major Mana Potion'],
      also: [['Dark Rune', 'Demonic Rune'], ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)'],
      note: 'Spellstone for a Shadow build, Firestone for Fire. The oil goes on top.'
    },
    'warlock:Destruction': {
      flask: ['Flask of Supreme Power'],
      elixirs: ['Greater Arcane Elixir', 'Elixir of the Owl', 'Elixir of Shadow Power'],
      food: [['Baked Salmon', 'Lobster Stew']],
      weapon: [['Major Firestone', 'Major Spellstone'], 'Wizard Oil'],
      potions: ['Major Spellblasting Potion', 'Major Mana Potion'],
      also: [['Dark Rune', 'Demonic Rune'], ['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)'],
      note: 'Firestone first, Spellstone if you have none. The oil goes on top.'
    },
    'warrior:Arms': {
      flask: [['Flask of Natural Aggression', 'Flask of Natural Accuracy', 'Flask of the Titans']],
      elixirs: ['Elixir of Fortitude (Optional)', 'Elixir of the Mongoose'],
      jujus: ['Juju Power', ['Juju Might', 'Winterfall Firewater']],
      food: [['Smoked Desert Dumplings', 'Bear Bruscitti', 'Steaming Stag Steak']],
      weapon: ['Dense Sharpening Stone'],
      potions: ['Mighty Rage Potion', 'Major Healing Potion', 'Free Action Potion'],
      also: [['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)', 'Rumsey Rum Black Label (Optional)'],
      note: 'Flask of the Titans is the pick for bosses where you take a lot of damage.'
    },
    'warrior:Fury': {
      flask: [['Flask of Natural Aggression', 'Flask of Natural Accuracy', 'Flask of the Titans']],
      elixirs: ['Elixir of Fortitude (Optional)', 'Elixir of the Mongoose'],
      jujus: ['Juju Power', ['Juju Might', 'Distilled Firewater', 'Winterfall Firewater']],
      food: [['Smoked Desert Dumplings', 'Bear Bruscitti', 'Steaming Stag Steak']],
      weapon: [['Dense Sharpening Stone', 'Dense Weightstone']],
      potions: ['Mighty Rage Potion', 'Major Healing Potion', 'Free Action Potion'],
      also: [['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)', 'Rumsey Rum Black Label (Optional)'],
      note: 'Bring two stones, one for each weapon.'
    },
    'warrior:Protection': {
      flask: [['Flask of the Titans', 'Flask of Natural Precision']],
      elixirs: ['Elixir of the Phalanx', 'Elixir of the Mongoose'],
      jujus: ['Juju Power'],
      food: [['Stamina', 'Strength +20']],
      weapon: [['Dense Sharpening Stone', 'Dense Weightstone']],
      potions: ['Greater Stoneshield Potion', 'Mighty Rage Potion', 'Major Healing Potion', 'Free Action Potion'],
      also: [['Goblin Sapper Charge', 'Dense Dynamite', 'EZ-Thro Thorium Grenade'], 'Ez-Thro Dynamite II (Optional)', 'Rumsey Rum Black Label'],
      note: 'Natural Precision is the pick when you can’t get Flask of the Titans.'
    }
  }
};
// </consumables-seed>
