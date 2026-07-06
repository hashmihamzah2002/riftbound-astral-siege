/* ============================================================
   waves.js — the director's script for the whole 20-minute run:
   arena phases, continuous spawn segments, and timed events.

   HOW TO ADD / TUNE A WAVE
   - SEGMENTS: each entry starts at `t` (seconds) and lasts until
     the next entry. `rate` = enemies spawned per second.
     `pool` = spawn weights (higher = more common).
   - EVENTS: one-shot moments. Types:
       surge    { dur, mult }  — spawn rate multiplied for a while
       elite    { count }      — an Astral Sentinel + empowered elites breach in
       boss     { id }         — boss from BOSSES arrives
       collapse { dur, mult }  — surge + a full ring of enemies at once
   Warnings appear automatically via `text`.
   ============================================================ */

/* ---- arena phases (visual + music intensity) ---- */
const PHASES = [
  { t: 0,   name: "Stable Rift",     bg: "#10142a", accent: "#39d5ff", music: "calm" },
  { t: 300, name: "Fractured Rift",  bg: "#150f2e", accent: "#b46bff", music: "tense" },
  { t: 720, name: "Astral Collapse", bg: "#1d0c22", accent: "#ff5b8d", music: "collapse" },
];

/* ---- continuous spawning ---- */
const SEGMENTS = [
  { t: 0,    rate: 1.0,  pool: { drifter: 10 } },
  { t: 40,   rate: 1.35, pool: { drifter: 10, needleWisp: 4 } },
  { t: 95,   rate: 1.6,  pool: { drifter: 9, needleWisp: 6, riftLeech: 3 } },
  { t: 165,  rate: 1.9,  pool: { drifter: 8, needleWisp: 6, riftLeech: 5, shardSpitter: 3 } },
  { t: 245,  rate: 2.2,  pool: { drifter: 7, needleWisp: 6, riftLeech: 6, shardSpitter: 4, voidBrute: 2 } },
  { t: 330,  rate: 2.6,  pool: { drifter: 6, needleWisp: 6, riftLeech: 6, shardSpitter: 5, voidBrute: 3 } },
  { t: 420,  rate: 3.0,  pool: { drifter: 5, needleWisp: 6, riftLeech: 6, shardSpitter: 5, voidBrute: 4 } },
  { t: 480,  rate: 3.3,  pool: { drifter: 4, needleWisp: 6, riftLeech: 6, shardSpitter: 5, voidBrute: 4, astralSentinel: 0.25 } },
  { t: 540,  rate: 3.6,  pool: { drifter: 4, needleWisp: 6, riftLeech: 7, shardSpitter: 5, voidBrute: 5, astralSentinel: 0.3 } },
  { t: 660,  rate: 4.1,  pool: { drifter: 3, needleWisp: 6, riftLeech: 7, shardSpitter: 6, voidBrute: 5, astralSentinel: 0.35 } },
  { t: 780,  rate: 4.8,  pool: { drifter: 2, needleWisp: 7, riftLeech: 7, shardSpitter: 6, voidBrute: 6, astralSentinel: 0.5 } },
  { t: 900,  rate: 5.6,  pool: { needleWisp: 7, riftLeech: 8, shardSpitter: 6, voidBrute: 7, astralSentinel: 0.6 } },
  { t: 1020, rate: 6.4,  pool: { needleWisp: 8, riftLeech: 8, shardSpitter: 7, voidBrute: 8, astralSentinel: 0.8 } },
  { t: 1110, rate: 7.4,  pool: { needleWisp: 9, riftLeech: 9, shardSpitter: 7, voidBrute: 9, astralSentinel: 1 } },
];

/* ---- one-shot events ---- */
const EVENTS = [
  { t: 90,   type: "surge",    dur: 18, mult: 2.2, text: "RIFT SURGE" },
  { t: 185,  type: "elite",    count: 1,           text: "ELITE BREACH" },
  { t: 270,  type: "surge",    dur: 18, mult: 2.3, text: "RIFT SURGE" },
  { t: 345,  type: "elite",    count: 1,           text: "ELITE BREACH" },
  { t: 430,  type: "surge",    dur: 20, mult: 2.4, text: "RIFT SURGE" },
  { t: 500,  type: "elite",    count: 2,           text: "ELITE BREACH" },
  { t: 560,  type: "surge",    dur: 20, mult: 2.5, text: "RIFT SURGE" },
  { t: 600,  type: "boss",     id: "riftMaw",      text: "THE RIFT MAW BREACHES" },
  { t: 700,  type: "elite",    count: 2,           text: "ELITE BREACH" },
  { t: 760,  type: "surge",    dur: 20, mult: 2.6, text: "RIFT SURGE" },
  { t: 830,  type: "elite",    count: 2,           text: "ELITE BREACH" },
  { t: 890,  type: "surge",    dur: 22, mult: 2.7, text: "RIFT SURGE" },
  { t: 935,  type: "elite",    count: 3,           text: "ELITE BREACH" },
  { t: 975,  type: "collapse", dur: 25, mult: 3.0, text: "ASTRAL COLLAPSE" },
  { t: 1035, type: "elite",    count: 3,           text: "ELITE BREACH" },
  { t: 1080, type: "boss",     id: "riftMawPrime", text: "RIFT MAW PRIME — FINAL BREACH" },
  { t: 1145, type: "collapse", dur: 30, mult: 3.4, text: "ASTRAL COLLAPSE" },
];

/* ---- environmental hazards (phase 3): telegraphed astral storms ---- */
const HAZARD_CONF = {
  startT: 720,          // storms begin with Astral Collapse phase
  period: 8.5,          // seconds between storm groups
  countMin: 2, countMax: 4,
  radiusMin: 70, radiusMax: 115,
  telegraph: 1.3,       // warning time before a zone turns deadly
  activeDur: 2.4,
  dmg: 9, tick: 0.45,   // damage per tick while standing inside
  spawnDist: 480,       // storms appear within this range of the player
};

/* enemies eligible to spawn as empowered elites during Elite Breach */
const ELITE_POOL = ["voidBrute", "shardSpitter", "riftLeech", "needleWisp"];
