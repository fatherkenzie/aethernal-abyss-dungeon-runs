/*
 * Board settings. Edit, commit, and GitHub Pages picks up the change in a minute.
 */
window.BOARD_CONFIG = {
  // Paste your Apps Script web app URL here (it ends with /exec).
  // While this is empty the board runs in demo mode: sample sign-ups, saved in your browser only.
  apiUrl: "https://script.google.com/macros/s/AKfycbyyRyDdoN3MSjWGFVCVAKkFhKAggTuESbCFN5hQ8bMSBxumnSqqFV8Ln9NRDuWhdh6XTQ/exec",

  title: "Explore the Abyss",
  // {time} becomes the raids' start time, from the guild sheet's Settings tab.
  tagline: "Weekly raids: Barrow Deeps on Fridays and Hyjal Summit on Sundays, both at {time} server time.",

  // Shown before the sheet answers. After that the sheet wins: the start time comes from its
  // Settings tab, the raids and their sizes from the top of Code.gs.
  timeZone: "Europe/Berlin",
  startTime: "20:30",
  // day: 1 = Monday ... 7 = Sunday. tanks, healers and dps are the spots each raid aims to fill.
  raids: [
    { day: 5, name: "Barrow Deeps", size: 10, tanks: 2, healers: 3, dps: 5 },
    { day: 7, name: "Hyjal Summit", size: 20, tanks: 3, healers: 5, dps: 12 }
  ],

  // How often an open board checks for new sign-ups.
  refreshSeconds: 45,

  // Class colours follow the game. Shaman blue is lifted a little from #0070DD so names stay
  // readable on the dark background. Roles: tank, healer, melee, ranged.
  classes: [
    { id: "druid", name: "Druid", color: "#FF7C0A",
      specs: [["Balance", "ranged"], ["Feral (Bear)", "tank"], ["Feral (Cat)", "melee"], ["Restoration", "healer"]] },
    { id: "hunter", name: "Hunter", color: "#AAD372",
      specs: [["Beast Mastery", "ranged"], ["Marksmanship", "ranged"], ["Survival", "ranged"]] },
    { id: "mage", name: "Mage", color: "#3FC7EB",
      specs: [["Arcane", "ranged"], ["Fire", "ranged"], ["Frost", "ranged"]] },
    { id: "paladin", name: "Paladin", color: "#F48CBA",
      specs: [["Holy", "healer"], ["Protection", "tank"], ["Retribution", "melee"]] },
    { id: "priest", name: "Priest", color: "#FFFFFF",
      specs: [["Discipline", "healer"], ["Holy", "healer"], ["Shadow", "ranged"]] },
    { id: "rogue", name: "Rogue", color: "#FFF468",
      specs: [["Assassination", "melee"], ["Combat", "melee"], ["Subtlety", "melee"]] },
    { id: "shaman", name: "Shaman", color: "#3794EC",
      specs: [["Elemental", "ranged"], ["Enhancement", "melee"], ["Restoration", "healer"]] },
    { id: "warlock", name: "Warlock", color: "#8788EE",
      specs: [["Affliction", "ranged"], ["Demonology", "ranged"], ["Destruction", "ranged"]] },
    { id: "warrior", name: "Warrior", color: "#C69B6D",
      specs: [["Arms", "melee"], ["Fury", "melee"], ["Protection", "tank"]] }
  ]
};
