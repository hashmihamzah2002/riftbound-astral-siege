/* ============================================================
   passives.js — every passive ability.

   HOW TO ADD A NEW PASSIVE
   1. Add an entry with a unique id and a `stat` key.
   2. `values` holds the TOTAL effect at each level (index 0 =
      level 1). 5 entries = max level 5.
   3. If it's a brand-new stat, aggregate it in
      js/systems/passives.js (recompute()) and consume it where
      relevant (player, weapons, upgrades...).
   4. Optional: pair it with a weapon in js/data/evolutions.js.

   stat keys handled by the game:
     dmg     +% weapon damage        cd      −% weapon cooldowns
     speed   +% move speed           pickup  +% shard vacuum radius
     maxhp   +flat max health        proj    +projectiles (countStat weapons)
     luck    +% rarity/chest luck    armor   flat damage reduction per hit
     area    +% effect size          xp      +% shard XP (also heals on level-up)
   ============================================================ */

const PASSIVES = {

  chronoTome: {
    id: "chronoTome", name: "Chrono Tome", rarity: "uncommon",
    desc: "Pages torn from a dead timeline. Your relics recover faster.",
    stat: "cd", maxLevel: 5,
    values: [0.06, 0.12, 0.18, 0.24, 0.30],
    fmt: (v) => "−" + Math.round(v * 100) + "% weapon cooldowns",
    visual: { color: "#66e3ff", glyph: "tome" },
  },

  astralRing: {
    id: "astralRing", name: "Astral Ring", rarity: "common",
    desc: "A band of compressed starlight. All damage you deal is amplified.",
    stat: "dmg", maxLevel: 5,
    values: [0.08, 0.16, 0.24, 0.32, 0.40],
    fmt: (v) => "+" + Math.round(v * 100) + "% damage",
    visual: { color: "#ff8a5c", glyph: "damage" },
  },

  phaseBoots: {
    id: "phaseBoots", name: "Phase Boots", rarity: "common",
    desc: "Step halfway out of reality. Move faster between the blows.",
    stat: "speed", maxLevel: 5,
    values: [0.07, 0.14, 0.21, 0.28, 0.35],
    fmt: (v) => "+" + Math.round(v * 100) + "% move speed",
    visual: { color: "#5af07a", glyph: "boots" },
  },

  shardMagnet: {
    id: "shardMagnet", name: "Shard Magnet", rarity: "common",
    desc: "Astral shards ache to return to you from farther away.",
    stat: "pickup", maxLevel: 5,
    values: [0.25, 0.50, 0.80, 1.15, 1.55],
    fmt: (v) => "+" + Math.round(v * 100) + "% pickup radius",
    visual: { color: "#39d5ff", glyph: "magnet" },
  },

  vitalSigil: {
    id: "vitalSigil", name: "Vital Sigil", rarity: "common",
    desc: "A living glyph burned into your skin. You can simply endure more.",
    stat: "maxhp", maxLevel: 5,
    values: [20, 40, 60, 85, 110],
    fmt: (v) => "+" + v + " max health",
    visual: { color: "#ff5b8d", glyph: "heart" },
  },

  twinPrism: {
    id: "twinPrism", name: "Twin Prism", rarity: "epic",
    desc: "Splits your attacks through a fractured lens. Extra projectiles for most weapons.",
    stat: "proj", maxLevel: 5,
    values: [1, 1, 2, 2, 3],
    fmt: (v) => "+" + v + " projectile" + (v > 1 ? "s" : ""),
    visual: { color: "#b46bff", glyph: "prism" },
  },

  luckyStar: {
    id: "luckyStar", name: "Lucky Star", rarity: "uncommon",
    desc: "A star that fell for you. Rarer upgrades, richer caches.",
    stat: "luck", maxLevel: 5,
    values: [0.15, 0.30, 0.45, 0.60, 0.80],
    fmt: (v) => "+" + Math.round(v * 100) + "% luck",
    visual: { color: "#ffd75a", glyph: "clover" },
  },

  guardianPlate: {
    id: "guardianPlate", name: "Guardian Plate", rarity: "uncommon",
    desc: "Armor folded from a sentinel's husk. Flat damage shaved off every hit.",
    stat: "armor", maxLevel: 5,
    values: [2, 4, 6, 8, 11],
    fmt: (v) => "+" + v + " armor",
    visual: { color: "#aab6cc", glyph: "shield" },
  },

  expansionRune: {
    id: "expansionRune", name: "Expansion Rune", rarity: "uncommon",
    desc: "Everything you conjure grows wider, longer, larger.",
    stat: "area", maxLevel: 5,
    values: [0.10, 0.20, 0.30, 0.42, 0.55],
    fmt: (v) => "+" + Math.round(v * 100) + "% effect area",
    visual: { color: "#ff9d4d", glyph: "rune" },
  },

  soulBattery: {
    id: "soulBattery", name: "Soul Battery", rarity: "rare",
    desc: "Stores a spark of every kill. More XP, and each level-up mends you.",
    stat: "xp", maxLevel: 5,
    values: [0.08, 0.16, 0.24, 0.32, 0.42],
    fmt: (v, lv) => "+" + Math.round(v * 100) + "% XP · heal " + (lv * 2) + " on level-up",
    visual: { color: "#8ef05a", glyph: "battery" },
  },
};
