/*
 * Raid consumables by class and spec, for Barrow Deeps and Hyjal Summit.
 *
 * items: every consumable once, as [name, what it does, "new" if it's new in WoW Forever].
 * specs: what each spec brings, keyed "class:Spec" exactly as in config.js. Each group is a list
 *        of picks; a pick in [brackets] means "one of these".
 *
 * Checked on 9 December 2026 against ConquestCapped's WoW Forever spec guides (what each spec uses;
 * RankedBoost for the Hunters' flask), the Warcraft Wiki and Metaforge (which items are new in
 * Forever). Guides disagree on the exact
 * size of the Natural flask bonuses, so they're described without numbers.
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

  newInForever: [
    "Natural flasks: Aggression (crit), Accuracy (hit), Precision (fewer dodges and parries) and Swiftness (haste). The Stamina works anywhere; the bonus only in Mount Hyjal and its raids.",
    "Elixirs that last 30 minutes: the Grizzly, Ferocity, Cunning, the Phalanx, Greater Fortitude, the Owl, Sages, Greater Cleric’s, Greater Mageblood and Nature Power.",
    "Combat potions that last 30 seconds: Major Frenzy, Major Spellblasting and Major Mender’s.",
    "Food: Swiftstrike Steak (Agility) and Plated Armorfish (armor)."
  ],

  sources: [
    ["ConquestCapped", "https://conquestcapped.com/guides/wow-forever/raid-consumables/"],
    ["Warcraft Wiki", "https://warcraft.wiki.gg/wiki/Forever_alchemy_recipes"],
    ["Metaforge", "https://metaforge.app/wow-forever/database/consumables?sub=Elixirs"],
    ["RankedBoost", "https://rankedboost.com/world-of-warcraft/forever/buffs/consumables/"]
  ],

  items: {
    // flasks
    titans: ["Flask of the Titans", "+1,200 maximum health"],
    supreme: ["Flask of Supreme Power", "+150 spell damage"],
    wisdom: ["Flask of Distilled Wisdom", "+2,000 maximum mana"],
    chromatic: ["Flask of Chromatic Resistance", "+25 to all resistances, for bosses that hit with magic"],
    aggression: ["Flask of Natural Aggression", "Stamina, plus crit in Barrow Deeps and Hyjal Summit", "new"],
    accuracy: ["Flask of Natural Accuracy", "Stamina, plus hit in Barrow Deeps and Hyjal Summit", "new"],
    precision: ["Flask of Natural Precision", "Stamina, plus fewer dodged and parried attacks in Barrow Deeps and Hyjal Summit", "new"],

    // elixirs
    grizzly: ["Elixir of the Grizzly", "+25 Strength, +2% crit", "new"],
    mongoose: ["Elixir of the Mongoose", "+25 Agility, +2% crit"],
    ferocity: ["Elixir of Ferocity", "+18 Strength, +18 Agility", "new"],
    greaterAgility: ["Elixir of Greater Agility", "+25 Agility, cheaper"],
    firewater: ["Winterfall Firewater", "+35 melee attack power"],
    distilledFirewater: ["Distilled Firewater", "+35 melee attack power", "new"],
    jujuMight: ["Juju Might", "+40 attack power"],
    jujuPower: ["Juju Power", "+30 Strength"],
    roids: ["R.O.I.D.S.", "+25 Strength"],
    scorpok: ["Ground Scorpok Assay", "+25 Agility"],
    arcane: ["Greater Arcane Elixir", "+35 spell damage"],
    shadowPower: ["Elixir of Shadow Power", "+40 Shadow damage"],
    naturePower: ["Elixir of Nature Power", "+40 Nature damage", "new"],
    owl: ["Elixir of the Owl", "+25 Intellect, +2% crit", "new"],
    mageblood: ["Greater Mageblood Elixir", "20 mana every 5 sec", "new"],
    cleric: ["Greater Cleric’s Elixir", "+40 healing", "new"],
    sages: ["Elixir of Sages", "+25 Spirit, +2% crit", "new"],
    theSages: ["Elixir of the Sages", "+18 Intellect, +18 Spirit"],
    greaterDefense: ["Elixir of Greater Defense", "+450 armor"],
    fortitude: ["Elixir of Greater Fortitude", "+400 maximum health", "new"],
    phalanx: ["Elixir of the Phalanx", "+400 maximum health, +500 armor", "new"],
    arthas: ["Gift of Arthas", "+10 Shadow resistance, and attackers take more damage"],

    // food and drink
    dumplings: ["Smoked Desert Dumplings", "+20 Strength"],
    bruscitti: ["Bear Bruscitti", "+20 Strength"],
    stag: ["Steaming Stag Steak", "+20 Strength"],
    swiftstrike: ["Swiftstrike Steak", "+20 Agility", "new"],
    squid: ["Grilled Squid", "+1% crit (no longer Agility in Forever)"],
    mightfish: ["Mightfish Steak", "+40 attack power"],
    sunscale: ["Poached Sunscale Salmon", "+40 attack power, cheaper"],
    salmon: ["Baked Salmon", "+28 spell damage"],
    lobster: ["Lobster Stew", "+28 spell damage"],
    nightfin: ["Nightfin Soup", "+22 spell damage, cheaper"],
    tea: ["Sage’s Tea", "Mana while you drink, then +44 healing"],
    pamplona: ["Soaring Pamplona", "+20 Intellect"],
    tuber: ["Runn Tum Tuber Surprise", "+15 Intellect"],
    chops: ["Dirge’s Kickin’ Chimaerok Chops", "+25 Stamina"],
    turtle: ["Savory Turtle Stew", "+20 Stamina"],
    armorfish: ["Plated Armorfish", "+150 armor", "new"],
    chili: ["Dragonbreath Chili", "You breathe fire at enemies you hit; stacks with food"],
    rum: ["Rumsey Rum Black Label", "+15 Stamina; stacks with food"],
    stout: ["Kreeg’s Stout Beatdown", "+25 Spirit, −5 Intellect; stacks with food"],

    // weapon buffs
    elementalStone: ["Elemental Sharpening Stone", "+2% crit"],
    denseStone: ["Dense Sharpening Stone", "+8 damage, for blades and polearms"],
    denseWeight: ["Dense Weightstone", "+8 damage, for maces and staves"],
    wizardOil: ["Brilliant Wizard Oil", "+36 spell damage and healing, +1% spell crit"],
    manaOil: ["Brilliant Mana Oil", "15 mana every 5 sec, +30 healing"],
    instantPoison: ["Instant Poison VI", "On the main hand"],
    deadlyPoison: ["Deadly Poison V", "On the off hand"],
    spellstone: ["Major Spellstone", "+21 Shadow damage, +2% spell haste"],
    firestone: ["Major Firestone", "+21 Fire damage, +2% spell crit"],
    imbuePrecision: ["Scroll of Imbue Precision", "+1% crit, on a staff"],
    imbueFlame: ["Scroll of Imbue Greater Flame", "+20 Fire damage, on a staff"],
    imbueFrost: ["Scroll of Imbue Greater Frost", "+20 Frost damage, on a staff"],

    // potions
    mightyRage: ["Mighty Rage Potion", "Rage, and +60 Strength for 20 sec"],
    frenzy: ["Major Frenzy Potion", "+80 attack power for 30 sec", "new"],
    spellblasting: ["Major Spellblasting Potion", "+47 spell damage for 30 sec", "new"],
    menders: ["Major Mender’s Potion", "+88 healing for 30 sec", "new"],
    mana: ["Major Mana Potion", "1,350 to 2,250 mana"],
    healing: ["Major Healing Potion", "For emergencies"],
    rejuvenation: ["Major Rejuvenation Potion", "Health and mana"],
    stoneshield: ["Greater Stoneshield Potion", "+2,000 armor for 2 min"],
    freeAction: ["Free Action Potion", "Immune to stuns and slows for 30 sec"],
    invulnerability: ["Limited Invulnerability Potion", "Immune to physical attacks for 6 sec"],
    thistleTea: ["Thistle Tea", "100 energy, 5-minute cooldown"],

    // everything else
    runes: ["Dark Rune or Demonic Rune", "Mana for a little health, on its own cooldown"],
    healthstone: ["Major Healthstone", "From a Warlock, on its own cooldown"],
    sapper: ["Goblin Sapper Charge or Dense Dynamite", "Engineers: damage on packs"],
    grenade: ["EZ-Thro Thorium Grenade", "Engineers: threat on packs", "new"],
    ammoThorium: ["Thorium Headed Arrows or Thorium Shells", "A full quiver or pouch every raid night"],
    ammoDrop: ["Doomshot or Miniature Cannon Balls", "From dungeon bosses"],
    ammoCrafted: ["Swiftstrike Shot or Swiftfeather Arrows", "Made by Engineers"],
    flashPowder: ["Flash Powder", "For Vanish, unless you have Reagent Economy"],
    bandage: ["Heavy Runecloth Bandage", "Between pulls"],
    manaRuby: ["Mana Ruby", "Conjure one before each boss"],
    arcanePowder: ["Arcane Powder", "For Arcane Brilliance"],
    soulShards: ["Soul Shards", "A full stack for stones, Soulstone and summons"],
    ankh: ["Ankh", "For Reincarnation, unless a Legacy talent removes the cost"],
    druidReagents: ["Reagents for Rebirth and Gift of the Wild", "Keep a stack in your bags"]
  },

  specs: {
    "druid:Balance": {
      flask: ["supreme"],
      elixirs: ["arcane", "naturePower", "owl", "mageblood"],
      food: [["salmon", "nightfin"]],
      weapon: ["wizardOil"],
      potions: ["spellblasting", "mana"],
      also: ["runes", "druidReagents"]
    },
    "druid:Feral (Bear)": {
      flask: [["titans", "chromatic"]],
      elixirs: ["phalanx", ["grizzly", "mongoose"], "arthas"],
      food: [["chops", "armorfish"]],
      weapon: [["denseWeight", "denseStone"]],
      potions: ["stoneshield", "mightyRage", "healing", "freeAction"],
      also: ["healthstone", "grenade", "druidReagents"],
      note: "Plated Armorfish is for when you have no Stamina food. The grenade works in Bear Form."
    },
    "druid:Feral (Cat)": {
      flask: [["aggression", "titans"]],
      elixirs: [["mongoose", "grizzly"], "jujuPower", ["jujuMight", "firewater"]],
      food: [["swiftstrike", "stag", "sunscale"]],
      weapon: [["denseWeight", "denseStone"]],
      potions: [["mightyRage", "frenzy"], "mana"],
      also: ["thistleTea", "runes", "druidReagents"],
      note: "New in Forever: cats can drink potions and elixirs and use Thistle Tea without leaving Cat Form."
    },
    "druid:Restoration": {
      flask: ["wisdom"],
      elixirs: ["cleric", "mageblood", ["sages", "owl"]],
      food: [["tea", "tuber"]],
      weapon: [["manaOil", "wizardOil"]],
      potions: ["mana", "rejuvenation", "menders"],
      also: ["runes", "druidReagents"]
    },

    "hunter:Beast Mastery": {
      flask: ["aggression"],
      elixirs: [["mongoose", "greaterAgility"]],
      food: ["squid"],
      ammo: [["ammoCrafted", "ammoDrop"]],
      potions: ["frenzy", "mana"],
      also: ["runes"],
      note: "Your pet copies your food buff. Drink Major Frenzy Potion with Bestial Wrath."
    },
    "hunter:Marksmanship": {
      flask: ["aggression"],
      elixirs: [["mongoose", "greaterAgility"]],
      food: ["squid"],
      ammo: [["ammoCrafted", "ammoDrop"]],
      potions: ["frenzy", "mana"],
      also: ["runes"],
      note: "Drink Major Frenzy Potion with Rapid Fire."
    },
    "hunter:Survival": {
      flask: ["precision"],
      elixirs: ["mongoose", ["jujuMight", "firewater"]],
      food: ["squid"],
      weapon: [["elementalStone", "denseStone"]],
      ammo: ["ammoThorium"],
      potions: ["frenzy", "mana"],
      note: "Survival fights in melee in Forever, so the stone and Natural Precision are for your melee weapon."
    },

    "mage:Arcane": {
      flask: ["supreme"],
      elixirs: ["arcane", "owl", "mageblood"],
      food: [["salmon", "pamplona"]],
      weapon: [["wizardOil", "imbuePrecision"]],
      potions: ["mana", "spellblasting"],
      also: ["manaRuby", "runes", "arcanePowder"],
      note: "Soaring Pamplona is for long fights where you run out of mana."
    },
    "mage:Fire": {
      flask: ["supreme"],
      elixirs: ["arcane", "owl", "mageblood"],
      food: [["salmon", "nightfin"]],
      weapon: [["wizardOil", "imbueFlame"]],
      potions: ["spellblasting", "mana"],
      also: ["manaRuby", "runes", "arcanePowder"]
    },
    "mage:Frost": {
      flask: ["supreme"],
      elixirs: ["arcane", "owl", "mageblood"],
      food: [["salmon", "pamplona"]],
      weapon: [["wizardOil", "imbueFrost"]],
      potions: ["spellblasting", "mana"],
      also: ["manaRuby", "runes", "arcanePowder"]
    },

    "paladin:Holy": {
      flask: ["wisdom"],
      elixirs: ["cleric", "mageblood"],
      food: [["tea", "pamplona"]],
      weapon: [["manaOil", "wizardOil"]],
      potions: ["mana", "menders"],
      also: ["runes"],
      note: "Drink Major Mender’s Potion in a burn phase."
    },
    "paladin:Protection": {
      flask: [["titans", "supreme"]],
      elixirs: ["arcane", "greaterDefense", "arthas"],
      food: ["salmon", "chili"],
      weapon: ["wizardOil"],
      potions: ["stoneshield", "mana", "freeAction"],
      also: ["runes", "rum"],
      note: "Use Flask of Supreme Power on fights where threat is the problem."
    },
    "paladin:Retribution": {
      flask: [["supreme", "precision"]],
      elixirs: ["grizzly", "arcane", ["jujuMight", "firewater"]],
      food: ["chili"],
      weapon: ["wizardOil"],
      potions: [["frenzy", "spellblasting"], "mana"],
      also: ["runes"]
    },

    "priest:Discipline": {
      flask: ["wisdom"],
      elixirs: ["cleric", "mageblood", "theSages"],
      food: [["tea", "pamplona"]],
      weapon: [["manaOil", "wizardOil"]],
      potions: ["mana", "menders"],
      also: ["runes"]
    },
    "priest:Holy": {
      flask: ["wisdom"],
      elixirs: ["cleric", "mageblood", "theSages"],
      food: [["tea", "pamplona"]],
      weapon: [["manaOil", "wizardOil"]],
      potions: ["mana", "menders"],
      also: ["runes", "stout"],
      note: "Brilliant Wizard Oil is for short fights."
    },
    "priest:Shadow": {
      flask: ["supreme"],
      elixirs: ["shadowPower", "arcane", "owl", "mageblood"],
      food: [["salmon", "nightfin"]],
      weapon: ["wizardOil"],
      potions: ["spellblasting", "mana"],
      also: ["runes"]
    },

    "rogue:Assassination": {
      flask: ["accuracy"],
      elixirs: [["mongoose", "ferocity"], ["jujuMight", "firewater"], "scorpok"],
      food: ["squid"],
      weapon: ["instantPoison", "deadlyPoison", ["elementalStone", "denseStone"]],
      potions: ["frenzy", "thistleTea", "healing", "invulnerability", "freeAction"],
      also: ["flashPowder", "bandage"],
      note: "In Forever a poison and a stone can share a weapon, so use both."
    },
    "rogue:Combat": {
      flask: ["accuracy"],
      elixirs: ["mongoose", "roids", ["jujuMight", "firewater"]],
      food: [["squid", "dumplings"]],
      weapon: ["instantPoison", "deadlyPoison", ["elementalStone", "denseStone", "denseWeight"]],
      potions: ["frenzy", "thistleTea", "freeAction"],
      also: ["flashPowder"],
      note: "Put a poison and a stone on both weapons: in Forever they stack. Natural Accuracy’s hit means you need less hit on your gear."
    },
    "rogue:Subtlety": {
      flask: ["accuracy"],
      elixirs: ["mongoose", "roids", ["jujuMight", "firewater"]],
      food: [["squid", "dumplings"]],
      weapon: ["instantPoison", "deadlyPoison", ["elementalStone", "denseStone", "denseWeight"]],
      potions: ["frenzy", "thistleTea", "freeAction"],
      also: ["flashPowder"],
      note: "Put a poison and a stone on both weapons: in Forever they stack."
    },

    "shaman:Elemental": {
      flask: ["supreme"],
      elixirs: ["naturePower", "arcane", "owl", "mageblood"],
      food: [["salmon", "nightfin"]],
      weapon: ["wizardOil"],
      potions: ["spellblasting", "mana"],
      also: ["runes", "ankh"]
    },
    "shaman:Enhancement": {
      flask: [["supreme", "titans"]],
      elixirs: [["grizzly", "mongoose"]],
      food: [["dumplings", "mightfish"]],
      weapon: [["elementalStone", "denseWeight", "denseStone"]],
      potions: ["frenzy", "mana"],
      also: ["runes", "ankh"],
      note: "The stone goes on next to Windfury Weapon. Take Flask of the Titans on new bosses where staying alive matters more."
    },
    "shaman:Restoration": {
      flask: ["wisdom"],
      elixirs: ["cleric", "mageblood", ["owl", "sages"]],
      food: [["tea", "tuber"]],
      weapon: ["manaOil"],
      potions: ["mana", "menders"],
      also: ["runes", "ankh"],
      note: "Have Sage’s Tea before every boss. Save Major Mender’s Potion for short fights with heavy damage."
    },

    "warlock:Affliction": {
      flask: ["supreme"],
      elixirs: ["shadowPower", "arcane", "owl"],
      food: [["salmon", "nightfin"]],
      weapon: ["spellstone", "wizardOil"],
      potions: ["spellblasting", "mana"],
      also: ["healthstone", "runes", "soulShards"],
      note: "The oil goes on top of your spellstone."
    },
    "warlock:Demonology": {
      flask: ["supreme"],
      elixirs: ["arcane", "owl", "shadowPower"],
      food: [["salmon", "lobster"]],
      weapon: [["spellstone", "firestone"], "wizardOil"],
      potions: ["spellblasting", "mana"],
      also: ["healthstone", "runes", "soulShards"],
      note: "Spellstone for a Shadow build, Firestone for Fire. The oil goes on top."
    },
    "warlock:Destruction": {
      flask: ["supreme"],
      elixirs: ["arcane", "owl", "shadowPower"],
      food: [["salmon", "lobster"]],
      weapon: [["firestone", "spellstone"], "wizardOil"],
      potions: ["spellblasting", "mana"],
      also: ["healthstone", "runes", "soulShards"],
      note: "Firestone first, Spellstone if you have none. The oil goes on top."
    },

    "warrior:Arms": {
      flask: [["aggression", "accuracy", "titans"]],
      elixirs: ["grizzly", "mongoose", "firewater"],
      food: [["dumplings", "bruscitti", "stag"]],
      weapon: [["elementalStone", "denseStone"]],
      potions: ["mightyRage", "healing", "freeAction"],
      also: ["sapper"],
      note: "Flask of the Titans is the pick for bosses where you take a lot of damage."
    },
    "warrior:Fury": {
      flask: [["aggression", "accuracy", "titans"]],
      elixirs: ["grizzly", "mongoose", ["distilledFirewater", "firewater"]],
      food: [["dumplings", "bruscitti", "stag"]],
      weapon: ["elementalStone"],
      potions: ["mightyRage", "healing", "freeAction"],
      also: ["sapper"],
      note: "Bring two stones, one for each weapon."
    },
    "warrior:Protection": {
      flask: [["titans", "precision"]],
      elixirs: ["greaterDefense", "fortitude"],
      food: [["chops", "turtle"]],
      weapon: [["denseStone", "denseWeight"]],
      potions: ["stoneshield", "mightyRage", "healing", "freeAction"],
      also: ["rum", "healthstone", "grenade"],
      note: "Natural Precision is the pick when you can’t get Flask of the Titans."
    }
  }
};
