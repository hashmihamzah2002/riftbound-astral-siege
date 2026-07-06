/* ============================================================
   balance.js — every global tuning knob in one place.
   Change numbers here to rebalance the game without touching
   system code.
   ============================================================ */

const BALANCE = {
  // ---- arena ----
  arenaRadius: 2000,          // circular arena; player is clamped inside

  // ---- player base stats (before passives) ----
  player: {
    hp: 100,
    speed: 215,               // px/sec
    radius: 13,
    pickup: 70,               // shard vacuum radius
    iframes: 0.7,             // invulnerability after taking a hit (sec)
  },

  // ---- run structure ----
  runDuration: 1200,          // survive 20:00 to win
  startingWeapon: "starNeedle",
  maxWeapons: 6,
  maxPassives: 6,

  // ---- XP curve: shards needed to go from level L to L+1 ----
  // xpForLevel(L) = base + lin*(L-1) + quad*(L-1)^2
  xpCurve: { base: 9, lin: 6, quad: 1.35 },

  // ---- enemy scaling over time (m = minutes elapsed) ----
  scaling: {
    hpLin: 0.14, hpQuad: 0.011,   // hpMul  = 1 + 0.14m + 0.011m^2
    dmgLin: 0.05,                 // dmgMul = 1 + 0.05m
    spdLin: 0.016, spdCap: 0.32,  // spdMul = 1 + min(0.32, 0.016m)
    xpLin: 0.02,                  // shard values creep up so leveling keeps pace
  },

  // ---- entity caps (performance safety rails) ----
  caps: {
    enemies: 340,
    gems: 420,                // beyond this, new shard value merges into the nearest shard
    particles: 900,
    projectiles: 900,
  },

  // ---- combat ----
  cdFloor: 0.08,              // no weapon can fire faster than this
  orbitContactCd: 0.5,        // default re-hit delay for contact weapons

  // ---- pickups ----
  drops: {
    healthOrbChance: 0.012,   // per normal kill
    healthOrbHeal: 25,
    magnetChance: 0.003,      // per normal kill
    largeGemThreshold: 12,    // shard value that renders as a large shard
  },

  // ---- chests ----
  chest: {
    healFlat: 15,                 // every chest patches you up a little
    multiChance: 0.10,            // chance (scaled by luck) of a triple-reward chest
    multiCount: 3,
    bossRolls: 3,                 // boss chests always roll this many rewards
    gemFallback: 60,              // XP granted when there is nothing left to upgrade
  },

  // ---- evolution requirements (defaults; evolutions.js can override per pairing) ----
  evolution: { weaponLv: 8, passiveLv: 2 },
};

/** XP needed to advance FROM this level. */
function xpForLevel(level) {
  const c = BALANCE.xpCurve;
  const n = level - 1;
  return Math.floor(c.base + c.lin * n + c.quad * n * n);
}

/** Time-based enemy multipliers. */
function enemyScaling(timeSec) {
  const m = timeSec / 60;
  const s = BALANCE.scaling;
  return {
    hp: 1 + s.hpLin * m + s.hpQuad * m * m,
    dmg: 1 + s.dmgLin * m,
    spd: 1 + Math.min(s.spdCap, s.spdLin * m),
    xp: 1 + s.xpLin * m,
  };
}
