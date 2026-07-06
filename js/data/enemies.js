/* ============================================================
   enemies.js — the bestiary.

   HOW TO ADD A NEW ENEMY
   1. Add an entry with a unique id and a `behavior`:
      chase | rush | swarm | ranged | sentinel
      (behaviors live in js/systems/enemies.js — add one there
      for new movement/attack patterns).
   2. Give it hp/spd/dmg/xp/r and a shape:
      blob | tri | hex | spike | worm | sentinel
   3. Put it in a wave pool in js/data/waves.js and it spawns.

   All hp/dmg/spd/xp values are BASE values at minute 0 — the
   director scales them over time (see BALANCE.scaling).
   ============================================================ */

const ENEMIES = {

  drifter: {
    id: "drifter", name: "Drifter",
    hp: 10, spd: 55, dmg: 8, xp: 2, r: 13,
    behavior: "chase", shape: "blob",
    color: "#c058c0",
  },

  needleWisp: {
    id: "needleWisp", name: "Needle Wisp",
    hp: 7, spd: 150, dmg: 6, xp: 3, r: 9,
    behavior: "rush", shape: "tri",
    color: "#6ef0e0",
  },

  voidBrute: {
    id: "voidBrute", name: "Void Brute",
    hp: 65, spd: 36, dmg: 18, xp: 8, r: 24,
    behavior: "chase", shape: "hex",
    color: "#7a4fd0", knockResist: 0.75,
  },

  shardSpitter: {
    id: "shardSpitter", name: "Shard Spitter",
    hp: 24, spd: 60, dmg: 7, xp: 6, r: 13,
    behavior: "ranged", shape: "spike",
    color: "#f0a03c",
    // ranged behavior extras:
    fireCd: 2.7, projSpd: 170, projDmg: 10, keepMin: 240, keepMax: 340,
  },

  riftLeech: {
    id: "riftLeech", name: "Rift Leech",
    hp: 16, spd: 95, dmg: 7, xp: 4, r: 11,
    behavior: "swarm", shape: "worm",
    color: "#8ef05a",
    regen: 1.2,      // hp/sec self-repair
    leech: 3,        // heals itself when it bites you
  },

  astralSentinel: {
    id: "astralSentinel", name: "Astral Sentinel",
    hp: 320, spd: 44, dmg: 14, xp: 45, r: 32,
    behavior: "sentinel", shape: "sentinel",
    color: "#ffd75a", knockResist: 0.9,
    auraRadius: 130, auraDmg: 8, auraPeriod: 3.2,   // pulsing damage aura
    dropsChest: true, showHpBar: true,
  },
};

/* Elite variants: any normal enemy can spawn empowered (gold
   aura, big, tanky, drops a Relic Cache). */
const ELITE_MOD = {
  hpMul: 9, dmgMul: 1.5, xpMul: 6, sizeMul: 1.55, spdMul: 0.95,
  knockResist: 0.85,
};

/* ---- bosses ----
   Pattern loop (js/systems/enemies.js): chase → telegraph →
   dash → radial shard bursts → summon minions → repeat.
   Below enrageAt (fraction of HP) everything gets faster/meaner. */
const BOSSES = {

  riftMaw: {
    id: "riftMaw", name: "THE RIFT MAW",
    hp: 2400, spd: 62, dmg: 24, xp: 250, r: 50,
    behavior: "boss", shape: "boss",
    color: "#ff3b6b", knockResist: 1,
    showHpBar: true, dropsChest: true, bigChest: true,
    chaseT: 3.2, telegraphT: 0.9, dashSpd: 430, dashT: 0.9,
    burstCount: 16, burstWaves: 2, burstProjSpd: 190, burstProjDmg: 12,
    summon: { id: "riftLeech", n: 5 },
    enrageAt: 0.35,
  },

  riftMawPrime: {
    id: "riftMawPrime", name: "RIFT MAW PRIME",
    hp: 4600, spd: 70, dmg: 30, xp: 600, r: 60,
    behavior: "boss", shape: "boss",
    color: "#ff2255", knockResist: 1,
    showHpBar: true, dropsChest: true, bigChest: true,
    chaseT: 2.6, telegraphT: 0.8, dashSpd: 480, dashT: 1.0,
    burstCount: 24, burstWaves: 2, burstProjSpd: 210, burstProjDmg: 14,
    summon: { id: "needleWisp", n: 6 },
    enrageAt: 0.4,
  },
};
