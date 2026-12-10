/*
 * Raid consumables by class and spec, for Barrow Deeps and Hyjal Summit.
 *
 * Officers edit the lists in the guild sheet: the Consumables tab says what each spec brings, the
 * Consumable items tab what each item does. The live consumables page loads them from there. This
 * file is the starting point those tabs are filled with, and what the page shows in demo mode, while
 * the sheet loads, or when the sheet runs an older script.
 *
 * items: [name, what it does, type, "new" if it's new in WoW Forever]
 * specs: what each spec brings, keyed "class:Spec" exactly as in config.js. Each group is a list
 *        of picks by item name; a pick in [brackets] means "one of these".
 *
 * The lists follow the officers' Consumables tab as of 9 December 2026: "(Optional)" after a name
 * marks a nice-to-have, and a pick no item matches ("Stamina or Strength +20") shows as written.
 * Items were checked against ConquestCapped's WoW Forever spec guides, Icy Veins' Forever guides and
 * Wowhead (the Jujus, and which of them stack), and the Warcraft Wiki and Metaforge (which items are
 * new in Forever). Guides disagree on the exact size of the Natural flask bonuses, so they're
 * described without numbers.
 */
window.BOARD_CONSUMABLES = {
  checked: "2026-12-09",
  intro: "What each class and spec brings to Barrow Deeps and Hyjal Summit. Items new in WoW Forever are marked.",

  rules: [
    "One flask at a time. It lasts 2 hours and stays on when you die.",
    "Forever has no battle and guardian elixirs: drink several next to your flask. Two for the same stat don’t add up, and only one +2% crit elixir counts.",
    "Elixirs end when you die, so drink them again after a wipe.",
    "One food buff at a time: eat for 10 seconds and it lasts 15 minutes, or 30 with the Gourmand Legacy talent. Dragonbreath Chili and drinks like Rumsey Rum stack on top.",
    "Potions share one 2-minute cooldown. Runes and healthstones each have their own.",
    "Stones and oils last 30 minutes, one per weapon. In Forever a poison and a stone can share a weapon.",
    "Natural flasks give their bonus only in Mount Hyjal and its raids, Barrow Deeps and Hyjal Summit.",
    "World buffs fall off when you enter a raid.",
    "Once we know which magic a boss uses, a matching protection potion is the cheapest help."
  ],

  jujus: [
    "Witch Doctor Mau’ari in Everlook trades Jujus for E’ko, which Winterspring’s creatures drop for everyone in the group. Keep her Cache of Mau’ari in your bags: you need it to collect E’ko and to use a Juju.",
    "Jujus bind to you, so get them before raid night.",
    "Juju Power doesn’t stack with the Grizzly, nor Juju Might with Firewater. Juju Power and Juju Might do stack.",
    "Juju Ember and Juju Chill add 15 Fire or Frost resistance, for bosses that need it."
  ],

  sources: [
    ["ConquestCapped", "https://conquestcapped.com/guides/wow-forever/raid-consumables/"],
    ["Icy Veins", "https://www.icy-veins.com/wow-forever/enhancement-shaman-melee-dps-pve-consumables-consumables"],
    ["Wowhead", "https://www.wowhead.com/forever/npc=10307/witch-doctor-mauari"],
    ["Warcraft Wiki", "https://warcraft.wiki.gg/wiki/Forever_alchemy_recipes"],
    ["Metaforge", "https://metaforge.app/wow-forever/database/consumables?sub=Elixirs"],
    ["RankedBoost", "https://rankedboost.com/world-of-warcraft/forever/buffs/consumables/"]
  ],

  // The Type column of the Consumable items tab, in the order the board lists what's new.
  types: ["Flask", "Elixir", "Juju", "Food", "Weapon", "Potion", "Ammo", "Other"],

  items: [
    ["Flask of the Titans", "+1,200 maximum health", "Flask"],
    ["Flask of Supreme Power", "+150 spell damage", "Flask"],
    ["Flask of Distilled Wisdom", "+2,000 maximum mana", "Flask"],
    ["Flask of Chromatic Resistance", "+25 to all resistances, for bosses that hit with magic", "Flask"],
    ["Flask of Natural Aggression", "Stamina, plus crit in Barrow Deeps and Hyjal Summit", "Flask", "new"],
    ["Flask of Natural Accuracy", "Stamina, plus hit in Barrow Deeps and Hyjal Summit", "Flask", "new"],
    ["Flask of Natural Precision", "Stamina, plus fewer dodged and parried attacks in Barrow Deeps and Hyjal Summit", "Flask", "new"],
    ["Flask of Natural Swiftness", "Stamina, plus haste in Barrow Deeps and Hyjal Summit", "Flask", "new"],
    ["Elixir of the Grizzly", "+25 Strength, +2% crit", "Elixir", "new"],
    ["Elixir of the Mongoose", "+25 Agility, +2% crit", "Elixir"],
    ["Elixir of Ferocity", "+18 Strength, +18 Agility", "Elixir", "new"],
    ["Elixir of Cunning", "+25 Agility, +25 Intellect", "Elixir", "new"],
    ["Elixir of Greater Agility", "+25 Agility, cheaper", "Elixir"],
    ["Winterfall Firewater", "+35 melee attack power", "Elixir"],
    ["Distilled Firewater", "+35 melee attack power", "Elixir", "new"],
    ["R.O.I.D.S.", "+25 Strength", "Elixir"],
    ["Ground Scorpok Assay", "+25 Agility", "Elixir"],
    ["Greater Arcane Elixir", "+35 spell damage", "Elixir"],
    ["Elixir of Shadow Power", "+40 Shadow damage", "Elixir"],
    ["Elixir of Nature Power", "+40 Nature damage", "Elixir", "new"],
    ["Elixir of the Owl", "+25 Intellect, +2% crit", "Elixir", "new"],
    ["Greater Mageblood Elixir", "20 mana every 5 sec", "Elixir", "new"],
    ["Greater Cleric’s Elixir", "+40 healing", "Elixir", "new"],
    ["Elixir of Sages", "+25 Spirit, +2% crit", "Elixir", "new"],
    ["Elixir of the Sages", "+18 Intellect, +18 Spirit", "Elixir"],
    ["Elixir of Greater Defense", "+450 armor", "Elixir"],
    ["Elixir of Fortitude", "+200 maximum health", "Elixir", "new"],
    ["Elixir of Greater Fortitude", "+400 maximum health", "Elixir", "new"],
    ["Elixir of the Phalanx", "+400 maximum health, +500 armor", "Elixir", "new"],
    ["Gift of Arthas", "+10 Shadow resistance, and attackers take more damage", "Elixir"],
    ["Juju Power", "+30 Strength; doesn’t stack with the Grizzly", "Juju"],
    ["Juju Might", "+40 attack power; doesn’t stack with Firewater", "Juju"],
    ["Juju Flurry", "+3% attack speed for 20 sec", "Juju"],
    ["Juju Guile", "+30 Intellect", "Juju"],
    ["Juju Escape", "+5% dodge for 10 sec", "Juju"],
    ["Juju Ember", "+15 Fire resistance", "Juju"],
    ["Juju Chill", "+15 Frost resistance", "Juju"],
    ["Smoked Desert Dumplings", "+20 Strength", "Food"],
    ["Bear Bruscitti", "+20 Strength", "Food"],
    ["Steaming Stag Steak", "+20 Strength", "Food"],
    ["Swiftstrike Steak", "+20 Agility", "Food", "new"],
    ["Grilled Squid", "+1% crit (no longer Agility in Forever)", "Food"],
    ["Mightfish Steak", "+40 attack power", "Food"],
    ["Poached Sunscale Salmon", "+40 attack power, cheaper", "Food"],
    ["Baked Salmon", "+28 spell damage", "Food"],
    ["Lobster Stew", "+28 spell damage", "Food"],
    ["Nightfin Soup", "+22 spell damage, cheaper", "Food"],
    ["Sage’s Tea", "Mana while you drink, then +44 healing", "Food"],
    ["Soaring Pamplona", "+20 Intellect", "Food"],
    ["Runn Tum Tuber Surprise", "+15 Intellect", "Food"],
    ["Dirge’s Kickin’ Chimaerok Chops", "+25 Stamina", "Food"],
    ["Savory Turtle Stew", "+20 Stamina", "Food"],
    ["Plated Armorfish", "+150 armor", "Food", "new"],
    ["Dragonbreath Chili", "You breathe fire at enemies you hit; stacks with food", "Food"],
    ["Rumsey Rum Black Label", "+15 Stamina; stacks with food", "Food"],
    ["Kreeg’s Stout Beatdown", "+25 Spirit, −5 Intellect; stacks with food", "Food"],
    ["Elemental Sharpening Stone", "+2% crit", "Weapon"],
    ["Dense Sharpening Stone", "+8 damage, for blades and polearms", "Weapon"],
    ["Dense Weightstone", "+8 damage, for maces and staves", "Weapon"],
    ["Brilliant Wizard Oil", "+36 spell damage and healing, +1% spell crit", "Weapon"],
    ["Brilliant Mana Oil", "15 mana every 5 sec, +30 healing", "Weapon"],
    ["Wizard Oil", "+24 spell damage and healing", "Weapon"],
    ["Lesser Mana Oil", "10 mana every 5 sec, +20 healing", "Weapon"],
    ["Instant Poison VI", "On the main hand", "Weapon"],
    ["Deadly Poison V", "On the off hand", "Weapon"],
    ["Major Spellstone", "+21 Shadow damage, +2% spell haste", "Weapon"],
    ["Major Firestone", "+21 Fire damage, +2% spell crit", "Weapon"],
    ["Scroll of Imbue Precision", "+1% crit, on a staff", "Weapon"],
    ["Scroll of Imbue Greater Flame", "+20 Fire damage, on a staff", "Weapon"],
    ["Scroll of Imbue Greater Frost", "+20 Frost damage, on a staff", "Weapon"],
    ["Mighty Rage Potion", "Rage, and +60 Strength for 20 sec", "Potion"],
    ["Major Frenzy Potion", "+80 attack power for 30 sec", "Potion", "new"],
    ["Major Spellblasting Potion", "+47 spell damage for 30 sec", "Potion", "new"],
    ["Major Mender’s Potion", "+88 healing for 30 sec", "Potion", "new"],
    ["Major Mana Potion", "1,350 to 2,250 mana", "Potion"],
    ["Major Healing Potion", "For emergencies", "Potion"],
    ["Major Rejuvenation Potion", "Health and mana", "Potion"],
    ["Greater Stoneshield Potion", "+2,000 armor for 2 min", "Potion"],
    ["Free Action Potion", "Immune to stuns and slows for 30 sec", "Potion"],
    ["Limited Invulnerability Potion", "Immune to physical attacks for 6 sec", "Potion"],
    ["Thorium Headed Arrows", "A full quiver every raid night", "Ammo"],
    ["Thorium Shells", "A full ammo pouch every raid night", "Ammo"],
    ["Swiftstrike Shot", "Made by Engineers", "Ammo"],
    ["Swiftfeather Arrows", "Made by Engineers", "Ammo"],
    ["Doomshot", "From dungeon bosses", "Ammo"],
    ["Miniature Cannon Balls", "From dungeon bosses", "Ammo"],
    ["Thistle Tea", "100 energy, 5-minute cooldown", "Other"],
    ["Dark Rune", "Mana for a little health, on its own cooldown", "Other"],
    ["Demonic Rune", "Mana for a little health, on its own cooldown", "Other"],
    ["Major Healthstone", "From a Warlock, on its own cooldown", "Other"],
    ["Goblin Sapper Charge", "Engineers: damage on packs, and some to you", "Other"],
    ["Dense Dynamite", "Engineers: damage on packs", "Other"],
    ["EZ-Thro Thorium Grenade", "Engineers: threat on packs", "Other", "new"],
    ["Ez-Thro Dynamite II", "Fire damage on packs; anyone can throw it", "Other"],
    ["Flash Powder", "For Vanish, unless you have Reagent Economy", "Other"],
    ["Heavy Runecloth Bandage", "Between pulls", "Other"],
    ["Mana Ruby", "Conjure one before each boss", "Other"],
    ["Arcane Powder", "For Arcane Brilliance", "Other"],
    ["Soul Shards", "A full stack for stones, Soulstone and summons", "Other"],
    ["Ankh", "For Reincarnation, unless a Legacy talent removes the cost", "Other"],
    ["Druid reagents", "For Rebirth and Gift of the Wild; keep a stack in your bags", "Other"]
  ],

  specs: {
    "druid:Balance": {
      flask: ["Flask of Supreme Power"],
      elixirs: ["Greater Arcane Elixir", "Elixir of Nature Power", "Elixir of the Owl", "Greater Mageblood Elixir"],
      food: [["Baked Salmon", "Nightfin Soup"]],
      weapon: ["Wizard Oil"],
      potions: ["Major Spellblasting Potion", "Major Mana Potion"],
      also: [["Dark Rune", "Demonic Rune"], ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"]
    },
    "druid:Feral (Bear)": {
      flask: [["Flask of the Titans", "Flask of Chromatic Resistance"]],
      elixirs: ["Elixir of the Phalanx", ["Elixir of the Grizzly", "Elixir of the Mongoose"]],
      jujus: ["Juju Power", ["Juju Might", "Winterfall Firewater"]],
      food: [["Dirge’s Kickin’ Chimaerok Chops", "Plated Armorfish"]],
      weapon: [["Dense Weightstone", "Dense Sharpening Stone"]],
      potions: ["Greater Stoneshield Potion", "Mighty Rage Potion", "Major Healing Potion", "Free Action Potion"],
      also: [["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"],
      note: "Plated Armorfish is for when you have no Stamina food. The grenade works in Bear Form."
    },
    "druid:Feral (Cat)": {
      flask: [["Flask of Natural Aggression", "Flask of the Titans"]],
      elixirs: [["Elixir of the Mongoose", "Elixir of the Grizzly"]],
      jujus: ["Juju Power", ["Juju Might", "Winterfall Firewater"]],
      food: [["Swiftstrike Steak", "Steaming Stag Steak", "Poached Sunscale Salmon"]],
      weapon: [["Dense Weightstone", "Dense Sharpening Stone"]],
      potions: [["Mighty Rage Potion", "Major Frenzy Potion"], "Major Mana Potion"],
      also: ["Thistle Tea", ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"],
      note: "New in Forever: cats can drink potions and elixirs and use Thistle Tea without leaving Cat Form."
    },
    "druid:Restoration": {
      flask: ["Flask of Distilled Wisdom"],
      elixirs: ["Greater Cleric’s Elixir", "Greater Mageblood Elixir", ["Elixir of Sages", "Elixir of the Owl"]],
      food: [["Sage’s Tea", "Runn Tum Tuber Surprise"]],
      weapon: [["Lesser Mana Oil", "Wizard Oil"]],
      potions: ["Major Mana Potion", "Major Mender’s Potion"],
      also: [["Dark Rune", "Demonic Rune"], ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"]
    },

    "hunter:Beast Mastery": {
      flask: ["Flask of Natural Aggression"],
      elixirs: ["Elixir of the Mongoose", "Elixir of Fortitude (Optional)"],
      food: ["Grilled Squid"],
      ammo: [["Swiftstrike Shot", "Swiftfeather Arrows", "Doomshot"]],
      potions: ["Major Frenzy Potion", "Major Mana Potion"],
      also: [["Dark Rune", "Demonic Rune"], ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"],
      note: "Your pet copies your food buff. Drink Major Frenzy Potion with Bestial Wrath."
    },
    "hunter:Marksmanship": {
      flask: ["Flask of Natural Aggression"],
      elixirs: ["Elixir of the Mongoose", "Elixir of Fortitude (Optional)"],
      food: ["Grilled Squid"],
      ammo: [["Swiftstrike Shot", "Swiftfeather Arrows", "Doomshot"]],
      potions: ["Major Frenzy Potion", "Major Mana Potion"],
      also: [["Dark Rune", "Demonic Rune"], ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"],
      note: "Drink Major Frenzy Potion with Rapid Fire."
    },
    "hunter:Survival": {
      flask: ["Flask of Natural Precision"],
      elixirs: ["Elixir of the Mongoose", "Elixir of Fortitude (Optional)"],
      jujus: [["Juju Might", "Winterfall Firewater"]],
      food: ["Grilled Squid"],
      weapon: ["Dense Sharpening Stone"],
      ammo: [["Thorium Headed Arrows", "Thorium Shells"]],
      potions: ["Major Frenzy Potion", "Major Mana Potion"],
      also: [["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"],
      note: "Survival fights in melee in Forever, so the stone and Natural Precision are for your melee weapon."
    },

    "mage:Arcane": {
      flask: ["Flask of Supreme Power"],
      elixirs: ["Greater Arcane Elixir", "Elixir of the Owl", "Greater Mageblood Elixir"],
      food: [["Baked Salmon", "Soaring Pamplona"]],
      weapon: [["Wizard Oil", "Scroll of Imbue Precision"]],
      potions: ["Major Mana Potion", "Major Spellblasting Potion"],
      also: [["Dark Rune", "Demonic Rune"], ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"],
      note: "Soaring Pamplona is for long fights where you run out of mana."
    },
    "mage:Fire": {
      flask: ["Flask of Supreme Power"],
      elixirs: ["Greater Arcane Elixir", "Elixir of the Owl", "Greater Mageblood Elixir"],
      food: [["Baked Salmon", "Nightfin Soup"]],
      weapon: [["Wizard Oil", "Scroll of Imbue Greater Flame"]],
      potions: ["Major Spellblasting Potion", "Major Mana Potion"],
      also: [["Dark Rune", "Demonic Rune"], ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"]
    },
    "mage:Frost": {
      flask: ["Flask of Supreme Power"],
      elixirs: ["Greater Arcane Elixir", "Elixir of the Owl", "Greater Mageblood Elixir"],
      food: [["Baked Salmon", "Soaring Pamplona"]],
      weapon: [["Wizard Oil", "Scroll of Imbue Greater Frost"]],
      potions: ["Major Spellblasting Potion", "Major Mana Potion"],
      also: [["Dark Rune", "Demonic Rune"], ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"]
    },

    "paladin:Holy": {
      flask: ["Flask of Distilled Wisdom"],
      elixirs: ["Greater Cleric’s Elixir", "Greater Mageblood Elixir"],
      food: [["Sage’s Tea", "Soaring Pamplona"]],
      weapon: [["Lesser Mana Oil", "Wizard Oil"]],
      potions: ["Major Mana Potion", "Major Mender’s Potion"],
      also: [["Dark Rune", "Demonic Rune"], ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"],
      note: "Drink Major Mender’s Potion in a burn phase."
    },
    "paladin:Protection": {
      flask: [["Flask of the Titans", "Flask of Supreme Power"]],
      elixirs: ["Greater Arcane Elixir", "Elixir of the Phalanx", "Elixir of the Mongoose"],
      jujus: ["Juju Power", ["Juju Might", "Winterfall Firewater"]],
      food: ["Baked Salmon", "Dragonbreath Chili (Optional)"],
      weapon: ["Wizard Oil"],
      potions: ["Greater Stoneshield Potion", "Major Mana Potion", "Free Action Potion"],
      also: [["Dark Rune", "Demonic Rune"], "Rumsey Rum Black Label", ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"],
      note: "Use Flask of Supreme Power on fights where threat is the problem."
    },
    "paladin:Retribution": {
      flask: [["Flask of Supreme Power", "Flask of Natural Precision"]],
      elixirs: [["Elixir of the Grizzly", "Elixir of the Mongoose"], "Greater Arcane Elixir"],
      jujus: ["Juju Power", ["Juju Might", "Winterfall Firewater"]],
      food: ["Dragonbreath Chili (Optional)"],
      weapon: ["Wizard Oil"],
      potions: [["Major Frenzy Potion", "Major Spellblasting Potion"], "Major Mana Potion"],
      also: [["Dark Rune", "Demonic Rune"], ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"]
    },

    "priest:Discipline": {
      flask: ["Flask of Distilled Wisdom"],
      elixirs: ["Greater Cleric’s Elixir", "Greater Mageblood Elixir", "Elixir of the Sages"],
      food: [["Sage’s Tea", "Soaring Pamplona"]],
      weapon: [["Lesser Mana Oil", "Wizard Oil"]],
      potions: ["Major Mana Potion", "Major Mender’s Potion"],
      also: [["Dark Rune", "Demonic Rune"], ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"]
    },
    "priest:Holy": {
      flask: ["Flask of Distilled Wisdom"],
      elixirs: ["Greater Cleric’s Elixir", "Greater Mageblood Elixir", "Elixir of the Sages"],
      food: [["Sage’s Tea", "Soaring Pamplona"]],
      weapon: [["Lesser Mana Oil", "Wizard Oil"]],
      potions: ["Major Mana Potion", "Major Mender’s Potion"],
      also: [["Dark Rune", "Demonic Rune"], "Kreeg’s Stout Beatdown", ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"],
      note: "Wizard Oil is for short fights."
    },
    "priest:Shadow": {
      flask: ["Flask of Supreme Power"],
      elixirs: ["Elixir of Shadow Power", "Greater Arcane Elixir", "Elixir of the Owl", "Greater Mageblood Elixir"],
      food: [["Baked Salmon", "Nightfin Soup"]],
      weapon: ["Wizard Oil"],
      potions: ["Major Spellblasting Potion", "Major Mana Potion"],
      also: [["Dark Rune", "Demonic Rune"], ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"]
    },

    "rogue:Assassination": {
      flask: ["Flask of Natural Accuracy"],
      elixirs: [["Elixir of the Mongoose", "Elixir of Ferocity"], "Ground Scorpok Assay"],
      jujus: ["Juju Power", ["Juju Might", "Winterfall Firewater"]],
      food: ["Grilled Squid"],
      weapon: ["Dense Sharpening Stone"],
      potions: ["Major Frenzy Potion", "Thistle Tea", "Major Healing Potion", "Limited Invulnerability Potion", "Free Action Potion"],
      also: ["Heavy Runecloth Bandage", ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"],
      note: "In Forever a poison and a stone can share a weapon, so use both."
    },
    "rogue:Combat": {
      flask: ["Flask of Natural Accuracy"],
      elixirs: ["Elixir of the Mongoose", "R.O.I.D.S."],
      jujus: ["Juju Power", ["Juju Might", "Winterfall Firewater"]],
      food: [["Grilled Squid", "Smoked Desert Dumplings"]],
      weapon: [["Dense Sharpening Stone", "Dense Weightstone"]],
      potions: ["Major Frenzy Potion", "Thistle Tea", "Free Action Potion"],
      also: [["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"],
      note: "Put a poison and a stone on both weapons: in Forever they stack. Natural Accuracy’s hit means you need less hit on your gear."
    },
    "rogue:Subtlety": {
      flask: ["Flask of Natural Accuracy"],
      elixirs: ["Elixir of the Mongoose", "R.O.I.D.S."],
      jujus: ["Juju Power", ["Juju Might", "Winterfall Firewater"]],
      food: [["Grilled Squid", "Smoked Desert Dumplings"]],
      weapon: [["Dense Sharpening Stone", "Dense Weightstone"]],
      potions: ["Major Frenzy Potion", "Thistle Tea", "Free Action Potion"],
      also: [["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"],
      note: "Put a poison and a stone on both weapons: in Forever they stack."
    },

    "shaman:Elemental": {
      flask: ["Flask of Supreme Power"],
      elixirs: ["Elixir of Nature Power", "Greater Arcane Elixir", "Elixir of the Owl", "Greater Mageblood Elixir"],
      food: [["Baked Salmon", "Nightfin Soup"]],
      weapon: ["Wizard Oil"],
      potions: ["Major Spellblasting Potion", "Major Mana Potion"],
      also: [["Dark Rune", "Demonic Rune"], ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"]
    },
    "shaman:Enhancement": {
      flask: [["Flask of Supreme Power", "Flask of the Titans"]],
      elixirs: [["Elixir of the Grizzly", "Elixir of the Mongoose"]],
      jujus: ["Juju Power", ["Juju Might", "Winterfall Firewater"]],
      food: [["Smoked Desert Dumplings", "Mightfish Steak"]],
      weapon: [["Dense Weightstone", "Dense Sharpening Stone"]],
      potions: ["Major Frenzy Potion", "Major Mana Potion"],
      also: [["Dark Rune", "Demonic Rune"], ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"],
      note: "The stone goes on next to Windfury Weapon. Take Flask of the Titans on new bosses where staying alive matters more."
    },
    "shaman:Restoration": {
      flask: ["Flask of Distilled Wisdom"],
      elixirs: ["Greater Cleric’s Elixir", "Greater Mageblood Elixir", ["Elixir of the Owl", "Elixir of Sages"]],
      food: [["Sage’s Tea", "Runn Tum Tuber Surprise"]],
      weapon: ["Lesser Mana Oil"],
      potions: ["Major Mana Potion", "Major Mender’s Potion"],
      also: [["Dark Rune", "Demonic Rune"], ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"],
      note: "Have Sage’s Tea before every boss. Save Major Mender’s Potion for short fights with heavy damage."
    },

    "warlock:Affliction": {
      flask: ["Flask of Supreme Power"],
      elixirs: ["Elixir of Shadow Power", "Greater Arcane Elixir", "Elixir of the Owl"],
      food: [["Baked Salmon", "Nightfin Soup"]],
      weapon: ["Major Spellstone", "Wizard Oil"],
      potions: ["Major Spellblasting Potion", "Major Mana Potion"],
      also: [["Dark Rune", "Demonic Rune"], ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"],
      note: "The oil goes on top of your spellstone."
    },
    "warlock:Demonology": {
      flask: ["Flask of Supreme Power"],
      elixirs: ["Greater Arcane Elixir", "Elixir of the Owl", "Elixir of Shadow Power"],
      food: [["Baked Salmon", "Lobster Stew"]],
      weapon: [["Major Spellstone", "Major Firestone"], "Wizard Oil"],
      potions: ["Major Spellblasting Potion", "Major Mana Potion"],
      also: [["Dark Rune", "Demonic Rune"], ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"],
      note: "Spellstone for a Shadow build, Firestone for Fire. The oil goes on top."
    },
    "warlock:Destruction": {
      flask: ["Flask of Supreme Power"],
      elixirs: ["Greater Arcane Elixir", "Elixir of the Owl", "Elixir of Shadow Power"],
      food: [["Baked Salmon", "Lobster Stew"]],
      weapon: [["Major Firestone", "Major Spellstone"], "Wizard Oil"],
      potions: ["Major Spellblasting Potion", "Major Mana Potion"],
      also: [["Dark Rune", "Demonic Rune"], ["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)"],
      note: "Firestone first, Spellstone if you have none. The oil goes on top."
    },

    "warrior:Arms": {
      flask: [["Flask of Natural Aggression", "Flask of Natural Accuracy", "Flask of the Titans"]],
      elixirs: ["Elixir of Fortitude (Optional)", "Elixir of the Mongoose"],
      jujus: ["Juju Power", ["Juju Might", "Winterfall Firewater"]],
      food: [["Smoked Desert Dumplings", "Bear Bruscitti", "Steaming Stag Steak"]],
      weapon: ["Dense Sharpening Stone"],
      potions: ["Mighty Rage Potion", "Major Healing Potion", "Free Action Potion"],
      also: [["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)", "Rumsey Rum Black Label (Optional)"],
      note: "Flask of the Titans is the pick for bosses where you take a lot of damage."
    },
    "warrior:Fury": {
      flask: [["Flask of Natural Aggression", "Flask of Natural Accuracy", "Flask of the Titans"]],
      elixirs: ["Elixir of Fortitude (Optional)", "Elixir of the Mongoose"],
      jujus: ["Juju Power", ["Juju Might", "Distilled Firewater", "Winterfall Firewater"]],
      food: [["Smoked Desert Dumplings", "Bear Bruscitti", "Steaming Stag Steak"]],
      weapon: [["Dense Sharpening Stone", "Dense Weightstone"]],
      potions: ["Mighty Rage Potion", "Major Healing Potion", "Free Action Potion"],
      also: [["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)", "Rumsey Rum Black Label (Optional)"],
      note: "Bring two stones, one for each weapon."
    },
    "warrior:Protection": {
      flask: [["Flask of the Titans", "Flask of Natural Precision"]],
      elixirs: ["Elixir of the Phalanx", "Elixir of the Mongoose"],
      jujus: ["Juju Power"],
      food: [["Stamina", "Strength +20"]],
      weapon: [["Dense Sharpening Stone", "Dense Weightstone"]],
      potions: ["Greater Stoneshield Potion", "Mighty Rage Potion", "Major Healing Potion", "Free Action Potion"],
      also: [["Goblin Sapper Charge", "Dense Dynamite", "EZ-Thro Thorium Grenade"], "Ez-Thro Dynamite II (Optional)", "Rumsey Rum Black Label"],
      note: "Natural Precision is the pick when you can’t get Flask of the Titans."
    }
  }
};
