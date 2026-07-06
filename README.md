# Riftbound: Astral Siege

A complete 2D top-down **survival roguelite** for the browser. You are a Riftbound
survivor trapped in an unstable astral arena while corrupted creatures pour in from
dimensional rifts. Your relics attack on their own — you move, dodge, collect
Astral Shards, level up, craft a build from limited weapon/passive slots, evolve
relics into legendary forms, fight elites and bosses, and try to survive the full
**20-minute siege**.

Built with plain JavaScript + HTML5 Canvas. **Zero dependencies, zero build step,
no assets to download** — all art is procedural shapes/particles and all audio is
synthesized in code.

---

## How to run

**Option 1 (simplest):** double-click `index.html`. It opens and runs in any modern
browser (Chrome, Edge, Firefox).

**Option 2 (local server, if you prefer):**

```
# from this folder — pick whichever tool you have:
python -m http.server 8080        # then open http://localhost:8080
npx serve .                       # then open the printed URL
```

There is nothing to install and nothing to build.

> Note: progress (best time / best level / evolutions discovered / settings) is
> saved in the browser's localStorage. It persists per browser.

## Controls

| Action | Keys |
|---|---|
| Move | WASD or Arrow Keys |
| Pause / Evolution Codex | Esc or P |
| Choose upgrade card | Mouse, or ← → / 1 2 3 + Enter |
| Menus | Mouse, or Arrows + Enter · Esc = back |
| Debug overlay (FPS/entities) | F3 |

Weapons fire automatically — dodging is your job.

## The game in one paragraph

Enemies drop **Astral Shards**; collecting them levels you up and offers **3 upgrade
cards** (rarity-tinted, luck-weighted). You can carry at most **6 weapons and
6 passives**, so builds are real choices. Every base weapon has a hidden evolution:
raise it to **Lv 8** while carrying its paired passive at **Lv 2+**, then open a
**Relic Cache** (dropped by elites/bosses) or take the evolution card. The pause
screen's **Evolution Codex** shows every recipe and exactly what you're missing,
live. Survive Rift Surges, Elite Breaches, the Rift Maw at 10:00, the Astral
Collapse, and the final breach at 18:00 to win at 20:00.

### Evolution recipes

| Weapon (Lv 8) | + Passive (Lv 2) | = Evolution |
|---|---|---|
| Star Needle | Chrono Tome | Celestial Barrage |
| Comet Core | Astral Ring | Supernova Core |
| Orbiting Relic | Phase Boots | Rift Cyclone |
| Void Lightning | Lucky Star | Judgment Storm |
| Phase Daggers | Twin Prism | Infinite Blades |
| Gravity Mine | Expansion Rune | Singularity Well |
| Astral Familiar | Soul Battery | Starbound Legion |
| Solar Lens | Guardian Plate | Dawn Aegis |

---

## Project structure

```
index.html          page + all overlay screens + script load order
css/style.css       menu/card/codex styling
js/
  core/             engine services: utils & pooling & spatial grid, input,
                    save data, camera + screen shake, particles,
                    damage numbers, WebAudio synthesizer
  data/             ALL game content & tuning (see "extending" below):
                    balance.js, rarity.js, weapons.js, passives.js,
                    evolutions.js, enemies.js, waves.js
  systems/          gameplay logic: player, projectiles, pickups, hazards,
                    enemies + boss AI, spawn director, weapon behaviors,
                    passive aggregation, upgrade offers, evolution manager,
                    chest rewards
  ui/               HUD (canvas) + HTML screens: menus, level-up cards,
                    pause + Evolution Codex, chest reveal, end screen
  game.js           state machine + main loop + arena rendering
  main.js           boot
```

Design rule: **content lives in `js/data/`, logic lives in `js/systems/`.**
Rebalancing the game means editing data files only.

## Extending the game

**Add a weapon** — add an entry to `js/data/weapons.js` (the file header documents
every stat). Reuse an existing `behavior` (needle, comet, orbit, lightning,
daggers, mine, familiar, beam, aegis) or add a new behavior function to
`BEHAVIORS` in `js/systems/weapons.js`. It appears in the upgrade pool
automatically.

**Add a passive** — add an entry to `js/data/passives.js` with a `stat` key and
per-level `values`. New stat keys need one aggregation case in
`js/systems/passives.js` (`recompute()`) plus wherever the stat is consumed.

**Add an enemy** — add an entry to `js/data/enemies.js` (behaviors: chase, rush,
swarm, ranged, sentinel — or add one in `js/systems/enemies.js`), then put its id
in a spawn pool in `js/data/waves.js`.

**Add an evolution** — define the evolved weapon in `weapons.js`
(`evolved: true`), point the base weapon's `evolvesTo` at it, and add a recipe to
`js/data/evolutions.js`. The Codex, chests and level-up cards pick it up
automatically.

**Add/tune waves** — everything the director does is scripted in
`js/data/waves.js`: spawn segments (`SEGMENTS`), one-shot events (`EVENTS` —
surges, elite breaches, bosses, collapses), arena phases (`PHASES`) and the
phase-3 storm hazards (`HAZARD_CONF`).

**Tune balance** — `js/data/balance.js` holds the XP curve, enemy time-scaling,
player base stats, slot limits, entity caps, chest rules and the run length.

**Debug hooks** (open DevTools console during a run):

```js
game.debug.give("cometCore", 8)   // grant/level a weapon or passive
game.debug.give("astralRing", 2)
game.debug.xp(500)                // grant shards
game.debug.time(590)              // jump the clock (past events don't re-fire)
game.debug.killAll()              // clear non-boss enemies
game.debug.god()                  // toggle invulnerability
game.debug.chest(true)            // open a (big) relic cache
```

## Performance notes

Built to stay smooth with hundreds of entities: object pooling for enemies,
projectiles, particles, shards and damage numbers; a spatial hash grid for all
collision queries; hard entity caps with graceful degradation (excess shard value
merges into existing shards; excess particles are skipped); off-screen draw
culling; and per-frame allocations avoided in hot paths.

## Known limitations

- Single arena and two boss variants (the Rift Maw at 10:00, Rift Maw Prime at
  18:00) — more arenas/bosses are data-plus-one-behavior additions.
- Meta progression tracks records and discovered evolutions but has no permanent
  upgrade shop (by design, to keep runs pure; a natural extension point is a
  shard-currency shop on the main menu reading from `save.js`).
- Audio is intentionally synthesized (no audio files). Swapping in real music/SFX
  means replacing the generators in `js/core/audio.js` with sample playback.
- Balance favors readability and fun over perfect symmetry between builds.

---

*Designed and directed as an AI-assisted build (Claude Code) — architecture,
systems, tuning and testing done end-to-end in one project.*
