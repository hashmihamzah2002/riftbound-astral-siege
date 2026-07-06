/* ============================================================
   weapons.js — every weapon in the game, base and evolved.

   HOW TO ADD A NEW WEAPON
   1. Add an entry below with a unique id.
   2. Pick a `behavior` (implemented in js/systems/weapons.js):
      needle | comet | orbit | lightning | daggers | mine |
      familiar | beam | aegis
      ...or add a new behavior function there.
   3. Give it `base` stats and an `up` array (one stat-delta row
      per level, level 2 → maxLevel). Card text is generated
      automatically from those rows.
   4. Optional: pair it in js/data/evolutions.js.
   Weapons appear in the upgrade pool automatically.

   Stat meanings (all optional except dmg/cd):
     dmg        damage per hit            cd      seconds between attacks
     count      projectiles/relics/strikes per attack (Twin Prism adds
                to this when countStat is true)
     speed      projectile speed          size    projectile/relic radius
     pierce     enemies a shot passes through
     blast      explosion radius          radius  orbit distance
     rotSpeed   orbit spin (rad/s)        hitCd   re-hit delay for contact weapons
     length/width   beam dimensions       range   familiar acquisition range
     knockback  impulse applied to enemies hit
     homing     turn rate for guided shots (rad/s)
   ============================================================ */

const WEAPONS = {

  /* --------------- BASE WEAPONS --------------- */

  starNeedle: {
    id: "starNeedle", name: "Star Needle", rarity: "common",
    desc: "Fires a swift astral bolt at the nearest creature. Dependable single-target damage.",
    behavior: "needle", maxLevel: 8, countStat: true, countLabel: "Bolts",
    base: { dmg: 12, cd: 1.0, count: 1, speed: 560, size: 6, pierce: 0 },
    up: [
      { dmg: 5 }, { count: 1 }, { cd: -0.15 }, { dmg: 7 },
      { count: 1 }, { pierce: 1 }, { dmg: 10, cd: -0.1 },
    ],
    visual: { color: "#6fd3ff", glyph: "star" },
    evolvesTo: "celestialBarrage",
  },

  cometCore: {
    id: "cometCore", name: "Comet Core", rarity: "uncommon",
    desc: "Launches a heavy comet that detonates on impact, splashing damage around the blast.",
    behavior: "comet", maxLevel: 8, countStat: true, countLabel: "Comets",
    base: { dmg: 26, cd: 2.7, count: 1, speed: 230, size: 11, blast: 70 },
    up: [
      { dmg: 8 }, { blast: 16 }, { cd: -0.3 }, { count: 1 },
      { dmg: 12 }, { blast: 20 }, { dmg: 14, cd: -0.3 },
    ],
    visual: { color: "#ff9d4d", glyph: "comet" },
    evolvesTo: "supernovaCore",
  },

  orbitRelic: {
    id: "orbitRelic", name: "Orbiting Relic", rarity: "common",
    desc: "Ancient relic shards circle you, grinding down anything they touch.",
    behavior: "orbit", maxLevel: 8, countStat: true, countLabel: "Relics",
    base: { dmg: 10, cd: 0, count: 2, radius: 80, rotSpeed: 2.6, size: 10, hitCd: 0.5, knockback: 40 },
    up: [
      { count: 1 }, { dmg: 5 }, { radius: 14 }, { count: 1 },
      { dmg: 6 }, { rotSpeed: 0.8 }, { count: 1, dmg: 6 },
    ],
    visual: { color: "#b46bff", glyph: "ring" },
    evolvesTo: "riftCyclone",
  },

  voidLightning: {
    id: "voidLightning", name: "Void Lightning", rarity: "rare",
    desc: "Unstable rift energy strikes random creatures on screen. Excellent burst damage.",
    behavior: "lightning", maxLevel: 8, countStat: true, countLabel: "Strikes",
    base: { dmg: 24, cd: 1.9, count: 2, blast: 44 },
    up: [
      { dmg: 8 }, { count: 1 }, { cd: -0.25 }, { dmg: 9 },
      { count: 1 }, { blast: 18 }, { dmg: 13, cd: -0.25 },
    ],
    visual: { color: "#f5ef6d", glyph: "bolt" },
    evolvesTo: "judgmentStorm",
  },

  phaseDaggers: {
    id: "phaseDaggers", name: "Phase Daggers", rarity: "common",
    desc: "Flings phase-forged blades in the direction you are moving. Rewards staying mobile.",
    behavior: "daggers", maxLevel: 8, countStat: true, countLabel: "Daggers",
    base: { dmg: 9, cd: 0.62, count: 2, speed: 680, size: 6, pierce: 1, spread: 0.10 },
    up: [
      { count: 1 }, { dmg: 4 }, { cd: -0.09 }, { count: 1 },
      { dmg: 5 }, { pierce: 1 }, { count: 1, cd: -0.09 },
    ],
    visual: { color: "#7df05a", glyph: "dagger" },
    evolvesTo: "infiniteBlades",
  },

  gravityMine: {
    id: "gravityMine", name: "Gravity Mine", rarity: "uncommon",
    desc: "Seeds unstable mines around you that detonate when creatures wander close.",
    behavior: "mine", maxLevel: 8, countStat: true, countLabel: "Mines",
    base: { dmg: 32, cd: 2.5, count: 1, blast: 92, arm: 0.7, fuse: 4.5, trigger: 60, size: 9 },
    up: [
      { dmg: 10 }, { blast: 18 }, { count: 1 }, { cd: -0.3 },
      { dmg: 14 }, { blast: 22 }, { count: 1, dmg: 12 },
    ],
    visual: { color: "#ff5b8d", glyph: "mine" },
    evolvesTo: "singularityWell",
  },

  astralFamiliar: {
    id: "astralFamiliar", name: "Astral Familiar", rarity: "epic",
    desc: "A summoned construct drifts beside you, sniping nearby creatures on its own.",
    behavior: "familiar", maxLevel: 8, countStat: false, countLabel: "Constructs",
    base: { dmg: 11, cd: 0.85, count: 1, range: 330, speed: 600, size: 5 },
    up: [
      { dmg: 5 }, { cd: -0.1 }, { dmg: 6 }, { count: 1 },
      { cd: -0.12 }, { dmg: 8 }, { count: 1 },
    ],
    visual: { color: "#5af0c8", glyph: "familiar" },
    evolvesTo: "starboundLegion",
  },

  solarLens: {
    id: "solarLens", name: "Solar Lens", rarity: "rare",
    desc: "Focuses starlight into a piercing ray that burns through every creature in a line.",
    behavior: "beam", maxLevel: 8, countStat: true, countLabel: "Beams",
    base: { dmg: 26, cd: 3.4, count: 1, length: 430, width: 22 },
    up: [
      { dmg: 9 }, { width: 8 }, { cd: -0.4 }, { count: 1 },
      { dmg: 12 }, { length: 90 }, { dmg: 16, cd: -0.4 },
    ],
    visual: { color: "#ffb347", glyph: "lens" },
    evolvesTo: "dawnAegis",
  },

  /* --------------- EVOLVED WEAPONS ---------------
     Evolved weapons replace their base weapon, keep global
     passive modifiers, and have genuinely new behavior. */

  celestialBarrage: {
    id: "celestialBarrage", name: "Celestial Barrage", rarity: "legendary", evolved: true,
    desc: "A relentless stream of homing star bolts that pierce through ranks of creatures, retargeting instantly.",
    behavior: "needle", maxLevel: 1, countStat: true, countLabel: "Bolts",
    base: { dmg: 24, cd: 0.17, count: 2, speed: 760, size: 7, pierce: 3, homing: 5.5 },
    up: [],
    visual: { color: "#cfe9ff", glyph: "star", evoGlow: true },
  },

  supernovaCore: {
    id: "supernovaCore", name: "Supernova Core", rarity: "legendary", evolved: true,
    desc: "A collapsing star that erupts into a massive blast and leaves a burning astral field behind.",
    behavior: "comet", maxLevel: 1, countStat: true, countLabel: "Comets",
    base: { dmg: 70, cd: 2.3, count: 1, speed: 210, size: 16, blast: 170, burnDps: 16, burnDur: 2.5, burnRadius: 120 },
    up: [],
    visual: { color: "#ffd75a", glyph: "comet", evoGlow: true },
  },

  riftCyclone: {
    id: "riftCyclone", name: "Rift Cyclone", rarity: "legendary", evolved: true,
    desc: "A storm of relics that expands and contracts around you, hurling creatures away on contact.",
    behavior: "orbit", maxLevel: 1, countStat: true, countLabel: "Relics",
    base: { dmg: 24, cd: 0, count: 6, oscMin: 55, oscMax: 170, oscPeriod: 2.1, rotSpeed: 5.0, size: 11, hitCd: 0.32, knockback: 150 },
    up: [],
    visual: { color: "#d9a1ff", glyph: "ring", evoGlow: true },
  },

  judgmentStorm: {
    id: "judgmentStorm", name: "Judgment Storm", rarity: "legendary", evolved: true,
    desc: "Lightning that chains from victim to victim — and returns to punish elites again and again.",
    behavior: "lightning", maxLevel: 1, countStat: true, countLabel: "Strikes",
    base: { dmg: 34, cd: 1.0, count: 3, blast: 52, chains: 4, chainRange: 190, falloff: 0.85 },
    up: [],
    visual: { color: "#fbf9c8", glyph: "bolt", evoGlow: true },
  },

  infiniteBlades: {
    id: "infiniteBlades", name: "Infinite Blades", rarity: "legendary", evolved: true,
    desc: "An unending torrent of daggers streaming in four directions as you move.",
    behavior: "daggers", maxLevel: 1, countStat: true, countLabel: "Daggers",
    base: { dmg: 15, cd: 0.15, count: 2, dirs: 4, speed: 800, size: 6, pierce: 2, spread: 0.14 },
    up: [],
    visual: { color: "#c8ffb0", glyph: "dagger", evoGlow: true },
  },

  singularityWell: {
    id: "singularityWell", name: "Singularity Well", rarity: "legendary", evolved: true,
    desc: "Mines collapse into black holes that drag creatures screaming into the core before detonating.",
    behavior: "mine", maxLevel: 1, countStat: true, countLabel: "Wells",
    base: { dmg: 80, cd: 2.6, count: 2, blast: 170, arm: 0.4, fuse: 5, trigger: 110, size: 11, pullRadius: 240, pullTime: 1.5, pullForce: 340 },
    up: [],
    visual: { color: "#ff8ab0", glyph: "mine", evoGlow: true },
  },

  starboundLegion: {
    id: "starboundLegion", name: "Starbound Legion", rarity: "legendary", evolved: true,
    desc: "A legion of constructs with piercing shots — and a guardian's pulse that mends your wounds.",
    behavior: "familiar", maxLevel: 1, countStat: false, countLabel: "Constructs",
    base: { dmg: 18, cd: 0.34, count: 4, range: 400, speed: 680, size: 6, pierce: 1, healEvery: 6, healAmt: 5 },
    up: [],
    visual: { color: "#a0ffe4", glyph: "familiar", evoGlow: true },
  },

  dawnAegis: {
    id: "dawnAegis", name: "Dawn Aegis", rarity: "legendary", evolved: true,
    desc: "Rotating blades of dawn-light form a burning barrier that shreds and repels attackers.",
    behavior: "aegis", maxLevel: 1, countStat: false, countLabel: "Beams",
    base: { dmg: 11, cd: 0, count: 3, length: 290, width: 24, rotSpeed: 1.7, hitCd: 0.16, knockback: 70 },
    up: [],
    visual: { color: "#ffe2a1", glyph: "lens", evoGlow: true },
  },
};

/* ---- helpers for describing upgrade rows on cards / codex ---- */

const STAT_LABELS = {
  dmg: "Damage", cd: "Cooldown", speed: "Proj. Speed", size: "Size",
  pierce: "Pierce", blast: "Blast Radius", radius: "Orbit Radius",
  rotSpeed: "Spin", length: "Beam Length", width: "Beam Width",
  range: "Range", knockback: "Knockback",
};

/** Human text for one upgrade row, e.g. "Damage +8 · Cooldown −0.3s". */
function describeUpgradeRow(def, row) {
  const parts = [];
  for (const key in row) {
    const v = row[key];
    if (key === "count") {
      parts.push("+" + v + " " + (def.countLabel || "Projectiles"));
    } else if (key === "cd") {
      parts.push("Cooldown " + (v < 0 ? "−" : "+") + Math.abs(v).toFixed(2).replace(/0$/, "") + "s");
    } else {
      const label = STAT_LABELS[key] || key;
      parts.push(label + (v < 0 ? " −" : " +") + Math.abs(v));
    }
  }
  return parts.join(" · ");
}
