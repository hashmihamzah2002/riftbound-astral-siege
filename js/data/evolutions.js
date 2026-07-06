/* ============================================================
   evolutions.js — the evolution recipe book (data-driven).

   HOW TO ADD A NEW EVOLUTION
   1. Define the evolved weapon in js/data/weapons.js (set
      evolved: true) and reference it from the base weapon's
      `evolvesTo`.
   2. Add a recipe here. weaponLv/passiveLv are optional and
      default to BALANCE.evolution (Lv 8 weapon + Lv 2 passive).
   The Evolution Codex, chests, and level-up cards pick it up
   automatically.
   ============================================================ */

const EVOLUTIONS = [
  {
    base: "starNeedle", passive: "chronoTome", result: "celestialBarrage",
    blurb: "Rapid-fire homing star bolts that pierce whole ranks and retarget instantly.",
  },
  {
    base: "cometCore", passive: "astralRing", result: "supernovaCore",
    blurb: "A colossal comet blast that leaves a burning astral field on the ground.",
  },
  {
    base: "orbitRelic", passive: "phaseBoots", result: "riftCyclone",
    blurb: "Six relics spin in a breathing storm around you, knocking creatures away.",
  },
  {
    base: "voidLightning", passive: "luckyStar", result: "judgmentStorm",
    blurb: "Lightning chains between creatures and strikes elites multiple times.",
  },
  {
    base: "phaseDaggers", passive: "twinPrism", result: "infiniteBlades",
    blurb: "Endless dagger streams pour out in four directions at once.",
  },
  {
    base: "gravityMine", passive: "expansionRune", result: "singularityWell",
    blurb: "Mines become black holes that drag enemies inward before erupting.",
  },
  {
    base: "astralFamiliar", passive: "soulBattery", result: "starboundLegion",
    blurb: "Four piercing constructs guard you and pulse healing light.",
  },
  {
    base: "solarLens", passive: "guardianPlate", result: "dawnAegis",
    blurb: "The beam becomes a rotating laser barrier that shreds and repels.",
  },
];
