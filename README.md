# Explore the Abyss: raid sign-up board

A sign-up board for the guild's weekly raids, both at 20:30 server time (officers change it in the
Sheet's **Settings** tab):

| Night | Raid | Size | Tanks | Healers | DPS |
|---|---|---|---|---|---|
| Friday | Barrow Deeps | 10 | 2 | 3 | 5 |
| Sunday | Hyjal Summit | 20 | 3 | 5 | 12 |

Each raid shows its line-up by role (tanks, healers, melee DPS, ranged DPS) against those targets,
and, apart from it, who's on the bench, tentative or can't make it. People sign up with a status:
**I'm in**, **Late**, **Tentative**, **Bench** or **Can't make it**. Officers arrange the roster by
dragging names around in the Google Sheet, and can move a raid, change its time or swap it for the
other raid from there too. The board follows within a minute.

**Raid consumables** has a page of its own (`consumables.html`) showing what each class and spec
brings: flask, elixirs, Jujus, food, weapon buffs, potions and the rest, with the items that are new
in WoW Forever marked. The board's header links to it, and each raid's card links to your own list
("What to bring as a Restoration Shaman"). Every list has its own link to share, such as
`consumables.html#shaman-restoration`, and **Copy link** next to the spec's name copies it. Without
one, the page opens on the spec you last picked there, or the character you last signed up with.
Officers keep the lists in the Google Sheet.

- **The site** runs on GitHub Pages: the board (`index.html`, `app.js`), the consumables page
  (`consumables.html`, `consumables-page.js`, `consumables.js`), and what both share (`styles.css`,
  `config.js`, `fonts/`, `img/`).
- **The sign-ups** live in a Google Sheet you own. A small script (`apps-script/Code.gs`) inside the
  Sheet saves and reads them, so nobody needs an account or a login.

Until you paste the Sheet's URL into `config.js`, the board runs in **demo mode** with sample
sign-ups that are saved only in your own browser.

---

## Setup (about 10 minutes, once)

### 1. Make the Google Sheet

1. Create a new Google Sheet, e.g. "Abyss sign-ups". Use a personal Google account. Work or school
   accounts often aren't allowed to publish to "Anyone".
2. Open **Extensions → Apps Script**.
3. Delete the sample code, paste in everything from `apps-script/Code.gs`, and save.
4. In the toolbar, pick the function **setup** and press **Run**.
   Google asks for permission the first time: **Review permissions** → choose your account →
   **Advanced** → **Go to … (unsafe)** → **Allow**. ("Unsafe" only means Google hasn't reviewed
   your own script.) This creates the **Roster**, **Signups**, **Schedule**, **Consumables**,
   **Consumable items** and **Archive** tabs.
5. Click **Deploy → New deployment**. Click the gear next to "Select type" and choose **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Click **Deploy** and copy the **Web app URL**. It ends in `/exec`.

To check it works, open that URL with `?action=list` added to the end. You should see text that
starts with `{"ok":true`.

### 2. Put the site on GitHub Pages

1. Create a new **public** repository on GitHub, e.g. `abyss-board`. Free Pages needs a public repo.
2. **Add file → Upload files**, then drag in everything from this folder (including the `fonts`,
   `img` and `apps-script` folders). Commit.
3. Open `config.js` in the repo, click the pencil to edit, paste your Web app URL between the quotes
   of `apiUrl`, and commit.
4. **Settings → Pages** → Source: **Deploy from a branch** → Branch: **main**, folder **/ (root)** →
   **Save**.
5. After a minute or two the board is live at `https://YOUR-NAME.github.io/abyss-board/`.
   Share that link in Discord.

---

## The Sheet

| Tab | What it's for |
|---|---|
| **Roster** | Arranging the raids. Every raid of this week and next, in columns: **Tanks**, **Healers**, **Melee DPS**, **Ranged DPS**, then **Bench**, **Tentative** and **Can't make it**. Drag names between columns to move people (see below). |
| **Signups** | The data, one row per character per raid. Fix, edit or delete rows here. Technical columns (ID, timestamps, device) are hidden, Class, Role and Status have dropdowns, and the header has a filter. |
| **Schedule** | One row per raid, this week and next: move a raid, change its time, swap it for the other raid, add a message (see below). |
| **Settings** | When raids start (see below). |
| **Consumables** | What each class and spec brings to raids: a block per class, a column per spec (see below). |
| **Consumable items** | Every item once, with what it does, its type and a tick for new in Forever. |
| **Archive** | Past weeks. Every Monday, last week's sign-ups move here on their own, so Signups stays short. |
| **Dungeon archive** | Only in a Sheet that ran the dungeon nights before: those sign-ups, kept as they were. |

The **Sign-up board** menu (next to Help) has **Refresh roster**, in case it ever looks out of
date, and **Tidy up the tabs**, which reapplies the layout if something got messed up.

### Arrange the roster: drag names in the Roster tab

Each raid has a header with its headcount and what it still needs ("8 of 10 in. Needs a healer and
1 DPS."), then its columns. Open tank and healer spots are tinted. Names are in class colours, late
players are in italics with "(late)", and hovering a name shows its spec, status, note and when they
signed up.

- **Drag a name into Tanks, Healers, Melee DPS or Ranged DPS**, and that player is in the raid in
  that role.
- **Drag a name into Bench, Tentative or Can't make it**, and that's their status now. Their role
  stays as it was, so dragging them back puts them where they were.
- **Late players stay late** when you move them between roles. Delete "(late)" from the cell to mark
  someone on time, or type it after a name to mark them late.
- **Type a name into an empty cell** to add someone who told you in Discord. Someone who's already
  signed up for another raid brings their class and spec along. For someone new, add the class:
  `Leafa Druid`. Dragging a name into another raid's block adds them there too.
- **The order is yours.** Names stay in the cells you put them in; new sign-ups take the first free
  cell of their column.
- **Clearing a cell doesn't remove anyone.** To take someone off, delete their row in **Signups**,
  or drag them into Can't make it so everyone knows.
- Everyone who's in shows, even past the raid size: the header then says "13 in for 10 spots. Move
  the extras to Bench." Who sits out is up to the officers.
- **Every raid has 12 rows**, so each column holds 12 names: room for two groups on one night, such as
  two 10-man Barrow Deeps groups. When a column fills up, the raid gets more rows. `rosterRows` in
  `Code.gs` sets the number.

The board shows each move within a minute. If two officers drag at the very same moment, one move
can snap back; drag it again.

### Move a raid, change its time, or swap it

In **Schedule**, every raid of this week and next already has a row:

| Run        | Date            | Time  | Raid         | Message                                   |
|------------|-----------------|-------|--------------|-------------------------------------------|
| 2026-12-11 | Fri 11 Dec 2026 | 20:30 | Barrow Deeps | Summons from 20:15. Bring flasks and food. |
| 2026-12-13 | Sat 12 Dec 2026 | 19:30 | Hyjal Summit | Moved to Saturday for the realm event.    |
| 2026-12-18 | Fri 18 Dec 2026 | 20:30 | Hyjal Summit | Hyjal twice this week.                    |

- **Date** (double-click for a calendar) and **Time** move the raid. Everyone signed up moves with
  it, and sign-ups close at the new start time. Time is server time, typed like `20:00`, `20.30` or
  `8pm`.
- **Raid** swaps which raid runs that night, for that week only. Its size and role targets follow.
- **Message** appears at the top of that raid, on the board and in the Roster.
- A note in the corner confirms each change ("Hyjal Summit (Sunday 13 December) is now on Saturday
  12 December at 19:30…"), or says what it couldn't read.
- To undo, delete the row: the raid goes back to its regular night and time, and gets a fresh row
  on the next sign-up or when the Sheet is next opened.

### When raids start: the Settings tab

**Settings** has the start time for every raid, in server time:

| Setting | Value | What it does |
|---|---|---|
| Start time | 20:30 | When raids start, in server time (Europe/Berlin)… |

Change **Value** (typed like `20:30`, `20.30` or `8:30pm`) and:
- every raid in the Schedule that was at the old time moves to the new one, unless it has already
  started. A raid you gave another time in the Schedule keeps it;
- sign-ups close at the new time, and the Roster and the board show it, including the description
  under the board's title (the `{time}` in `config.js`'s tagline);
- a note in the corner says how many raids moved, or that it couldn't read the time.
- Leave **Run** as it is. It's the raid's regular night, and it's what links the sign-ups.
- **An extra raid:** add a row with its date in **Run** (and **Date**, or leave Date empty) and pick
  the **Raid**. It's open for sign-ups like any other.
- A raid moved more than two weeks ahead leaves the board until its week comes up.

**Fix or remove anyone's sign-up** in **Signups**: edit the row, or delete it. **Add someone by
hand** there too: Night (the raid's regular night, as in the Schedule's Run column), Character,
Class, Spec, Role and Status. Nobody can edit a row added by hand from the board, only from the Sheet.

### Raid consumables: the Consumables and Consumable items tabs

**Consumables** has a block for each class, with its specs side by side:

| Shaman | Elemental | Enhancement | Restoration |
|---|---|---|---|
| **Flask** | Flask of Supreme Power | Flask of Supreme Power or Flask of the Titans | Flask of Distilled Wisdom |
| **Elixirs** | Elixir of Nature Power | Elixir of the Grizzly or Elixir of the Mongoose | Greater Cleric’s Elixir |
|  | Greater Arcane Elixir |  | Greater Mageblood Elixir |
| **Jujus** |  | Juju Power |  |
| … |  |  |  |
| **Tip** |  | The stone goes on next to Windfury Weapon. … | Have Sage’s Tea before every boss. … |

- **One item per cell.** Write `Item A or Item B` when either will do; the board shows them side by
  side with "or" between.
- **A row without a group name belongs to the group above,** empty rows too. An empty row between
  groups keeps the tab easy to read and is there to type into; for more, insert a row inside the
  group.
- **Nice-to-haves:** add `(Optional)` after a name (`Rum (Optional)`). The page tags it Optional.
- **To take an item off,** clear its cell. To add a tip, type it in the spec's **Tip** row.
- The groups are **Flask**, **Elixirs**, **Jujus**, **Food**, **Weapon**, **Ammo**, **Potions**,
  **Also bring** and **Tip**. Keep the class and spec names as they are: the board matches them
  with `config.js`.
- Names take the spelling of the items tab as you type them ("flask of the titans" becomes "Flask of
  the Titans"), and a note in the corner points out a name the items tab doesn't have.
- **Short names work** when only one item fits: `Elixir of Phalanx` (without "the"),
  `Elixir of the Grizzly or Mongoose` (the start of the name next to it), `Free Action` (the only item
  that starts that way) or `Rum` (the only item with that word). The page shows the item's full
  name and what it does. Words that aren't an item, like `Stamina or Strength +20`, show as written.
- **Checked** at the top is the date the lists were last checked against the guides. The board
  shows it under the lists.

**Consumable items** has every item once: **Item**, **What it does** (shown under the name on the
board), **Type** and a **New in Forever** tick box, which puts a "New" tag on the item and lists it
under New in Forever beside the lists. To add an item, add a row here, then type its name in
Consumables. Renaming an item here renames it in Consumables too. When **What it does** says what the item
doesn't stack with, after a semicolon (`+30 Strength; doesn't stack with the Grizzly`), the page
puts that part on a highlighted line of its own.

The consumables page loads both tabs when it opens, and again every five minutes or when someone
comes back to it, so edits show up without a reload. **Tidy up the tabs** recolours them
after you've inserted or moved rows, and never moves anything.

If the page keeps showing the old lists, the web app is still on an older version of the script:
see **Updating the script** below, step 3.

`consumables.js` holds the lists a new Sheet starts with. The page also shows them in demo mode,
while the Sheet loads, and when the Sheet runs a script from before the Consumables tabs. Its
`rules` and `jujus` fill the boxes beside the lists. To start a tab over with these lists, delete
it and run **Tidy up the tabs**.

The lists were checked on 9 December 2026 against ConquestCapped's WoW Forever spec guides, Icy
Veins' Forever guides and Wowhead for the Jujus, and the Warcraft Wiki and Metaforge for what's new
in Forever. Guides still disagree on how big the Natural flasks' bonuses are, so the board says what
each one gives without numbers. Juju Power doesn't stack with Elixir of the Grizzly, nor Juju Might
with Firewater, so the lists say so. Once the guild knows which bosses use which magic, Juju Ember,
Juju Chill and the right protection potions are quick to add.

### How the board behaves

- Every upcoming raid is open, this week and next, and people can sign up for several at once.
  A raid closes when it starts: at the start time in the **Settings** tab (20:30 server time,
  Europe/Berlin) unless the Schedule gives it another. The Sheet enforces this too, so a wrong phone clock can't get around it.
- **I'm in** and **Late** count toward the raid. **Tentative**, **Bench** and **Can't make it** are
  listed under "Not in the line-up", so officers know where everyone stands. People change their
  own status later with **Change** on their sign-up.
- Tapping an open spot ("Open healer spot", or "3 open DPS spots") opens the sign-up with only that
  role's specs.
- The same character can't be on one raid twice. The same name with another class is fine, for alts.
- Only the browser that made a sign-up can change or un-sign it. If someone switches phones or
  clears their browser, fix their row in the Sheet.
- Links like `…/abyss-board/#2026-12-11` open that raid directly, even after it has been moved.
  Handy for Discord.
- People in other time zones also see the start time in their own time.
- **Sharing a line-up.** Under each raid's line-up, **Download as image** saves a picture of it to
  post in Discord or anywhere else: the raid, its date and start time, who's in by role with their
  specs, open spots, the bench, tentative and can't make it, any message from the Schedule, and
  where to sign up. On phones the button says **Share as image** and opens the share sheet, so it
  can go straight into the Discord app. **Copy for Discord** copies the same line-up as a message,
  ready to paste (it stays under Discord's 2,000 characters by dropping specs if it must).

---

## Changing things

| What | Where |
|---|---|
| Start time | The **Settings** tab in the Sheet (see above) |
| Title and tagline | `config.js`. `{time}` in the tagline becomes the start time. |
| Raids: nights, names, sizes and role targets | `apps-script/Code.gs` → `SETTINGS.raids`, and the same list in `config.js` → `raids` (shown before the Sheet answers) |
| Time zone, Roster title | `apps-script/Code.gs` → `SETTINGS` (and `timeZone` in `config.js`) |
| Rows per raid in the Roster | `apps-script/Code.gs` → `SETTINGS.rosterRows` (12; more appear when a column fills up) |
| Classes, specs, colours | `config.js` → `classes` |
| Raid consumables | The **Consumables** and **Consumable items** tabs (see above). `consumables.js` only sets what a new Sheet starts with. |
| Background art | `img/abyss-wide.webp` for landscape screens and `img/abyss-tall.webp` for phones (a crop centred on the giant). Replace them with files of the same names, or change the paths in `styles.css` (`body::before`). |
| Colours | `styles.css` → `:root`: the glass, the arcane blue for everything you can press, ember for notices and late, mint for "you're in", and a colour per status |

**Updating the script.** When `Code.gs` changes, in Apps Script:
1. Replace the code with the new `Code.gs` and save.
2. Run **setup** once: in the editor, or in the Sheet with **Sign-up board → Tidy up the tabs**.
   It restyles the tabs and builds the Roster; your sign-ups stay as they are. It also adds any tab
   the Sheet doesn't have yet, such as **Settings**, **Consumables** and **Consumable items**.
   Coming from the dungeon version, it also moves the Sheet over to raids: the dungeon sign-ups and
   the old Archive go to a **Dungeon archive** tab, Signups gets its Status column, the Schedule
   starts over with the raid nights, and the Roster replaces the Overview. (Reopening the Sheet, or
   the board's next refresh, does that part too.)
3. **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**.
   The URL stays the same. Without a new version, the board keeps using the old script.

## If something's wrong

- **"Can't reach the guild sheet."** Check that `apiUrl` ends in `/exec`, that the deployment is a
  **Web app** with access set to **Anyone**, and that the `?action=list` check above works.
- **The board says the sheet "still runs the dungeon version of its script".** The new `Code.gs`
  isn't live yet: follow **Updating the script** above, including the new version.
- **A change to `Code.gs` doesn't show up.** Make a new version (see above).
- **The Roster looks out of date.** Use **Sign-up board → Refresh roster**. If the menu is missing,
  reload the Sheet: it's added when the Sheet opens.
- **Anyone with the link can sign up**, the same as with a Discord post. If someone spams it,
  delete the rows in the Sheet. To start over with a fresh link, make a new deployment and
  update `config.js`.

The fonts are Marcellus and Alegreya Sans, both under the SIL Open Font License (see `fonts/`).
They're served from your own site, like the background art, so the board makes no calls to Google
Fonts or anywhere else.
