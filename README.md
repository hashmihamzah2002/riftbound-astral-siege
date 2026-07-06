# Riftbound: Astral Siege

**A complete 2D survival roguelite for the browser — hold an unstable astral arena
against dimensional rifts for 20 minutes.**

### ▶ [Play it now](https://hashmihamzah2002.github.io/riftbound-astral-siege/) — no install, runs in any modern browser

![Gameplay — four evolved weapons against an Astral Collapse wave](screenshots/riftbound.gif)

Your relics attack on their own; **you** move, dodge, and make the build decisions.
Collect Astral Shards, level up, choose from rarity-tiered upgrade cards, and craft
a build inside hard limits (6 weapon slots, 6 passive slots). Max a weapon while
carrying its paired passive and it **evolves** into a legendary form with brand-new
behavior. Survive Rift Surges, Elite Breaches, two boss fights, and the Astral
Collapse to seal the rift at 20:00.

| Mid-run combat | Boss fight — The Rift Maw (enraged) |
|---|---|
| ![Combat](screenshots/gameplay.jpg) | ![Boss](screenshots/boss.jpg) |

## Highlights

- **8 base weapons, 8 evolutions** — each with genuinely distinct behavior: homing
  bolt streams, exploding comets with burning fields, breathing orbital storms,
  chaining lightning, directional dagger torrents, black-hole mines, a healing
  construct legion, and a rotating laser barrier.
- **10 passives** that aggregate into global modifiers (damage, cooldown, area,
  projectile count, luck, armor, XP…), so every item interacts with every weapon.
- **Evolution Codex** on the pause screen: live status for all 8 recipes
  (Ready / Missing item / Level too low / Already evolved), updating in real time.
- **A scripted 20-minute director**: escalating spawn segments, timed events with
  warnings, elite variants, two bosses with multi-pattern AI (chase → telegraphed
  dash → radial bursts → summons → enrage), and phase-3 storm hazards.
- **Full game shell**: main menu, how-to-play, settings (volumes, screen shake,
  damage numbers, auto-pause, high-contrast mode), pause, chest rewards, detailed
  game-over/victory summaries, and persistent records.

## Controls

| Action | Keys |
|---|---|
| Move | WASD or Arrow Keys |
| Pause / Evolution Codex | Esc or P |
| Choose upgrade card | Mouse, or ← → / 1 2 3 + Enter |
| Menus | Mouse, or Arrows + Enter · Esc = back |
| Debug overlay (FPS/entities) | F3 |

## Run it locally

No dependencies, no build step:

```
git clone https://github.com/hashmihamzah2002/riftbound-astral-siege.git
```

…then **double-click `index.html`**, or serve the folder if you prefer
(`python -m http.server 8080`). Records and settings persist in localStorage.

## Technical notes

Written in **vanilla JavaScript + HTML5 Canvas — zero dependencies, zero
frameworks, zero asset files**. Things worth a look:

- **Performance under load** — object pooling for enemies/projectiles/particles/
  shards/combat text, a spatial hash grid for all collision queries, hard entity
  caps with graceful degradation (overflow shard value merges into existing
  shards), and off-screen culling. Holds 60 FPS with 300+ live entities.
- **Data-driven content** — every weapon, passive, enemy, evolution recipe, wave
  segment, event, and balance constant lives in `js/data/` as plain declarative
  objects. Rebalancing or adding content never touches system code.
- **Procedural everything** — all art is runtime-drawn shapes/particles (including
  the icon set), the parallax starfield derives from a hash function (nothing
  stored), and all SFX/music are synthesized with WebAudio (graceful silence if
  audio is unavailable).
- **Clean separation** — 33 small modules: `core/` engine services, `data/`
  content, `systems/` gameplay logic, `ui/` screens, one state machine in
  `game.js`.

```
index.html            page + overlay screens + script load order
css/style.css         menu / card / codex styling
js/core/              utils & pooling & spatial grid, input, save, camera,
                      particles, damage numbers, WebAudio synth
js/data/              balance, rarity, weapons, passives, evolutions,
                      enemies, waves          ← all tuning lives here
js/systems/           player, projectiles, pickups, hazards, enemies + boss AI,
                      spawn director, weapon behaviors, passives, upgrades,
                      evolutions, chests
js/ui/                HUD, screens, menus, level-up cards, pause + codex,
                      chest reveal, end screen
js/game.js  main.js   state machine + main loop, boot
```

## Extending the game

Each data file documents its own schema. In short:

- **New weapon** → entry in `js/data/weapons.js`; reuse a behavior (`needle`,
  `comet`, `orbit`, `lightning`, `daggers`, `mine`, `familiar`, `beam`, `aegis`)
  or add one to `BEHAVIORS` in `js/systems/weapons.js`.
- **New passive** → entry in `js/data/passives.js` (+ one aggregation case in
  `js/systems/passives.js` if it introduces a new stat).
- **New enemy** → entry in `js/data/enemies.js`, then add it to a spawn pool in
  `js/data/waves.js`.
- **New evolution** → evolved weapon def + recipe in `js/data/evolutions.js`;
  the Codex, chests, and cards pick it up automatically.
- **Pacing/balance** → `js/data/waves.js` and `js/data/balance.js`.

Console debug hooks for testing (`window.game.debug`): `give(id, lv)`, `xp(n)`,
`time(sec)`, `killAll()`, `god()`, `chest(big)`.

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

## How this was built

I designed and directed this project end-to-end using **Claude Code** (Anthropic's
AI coding agent) as the implementation partner: I owned the product decisions —
scope, game design requirements, systems, quality bar, and acceptance testing —
and drove an AI-assisted build through planning, milestone checkpoints, automated
in-browser playtesting, and iteration. The result is a shipped, playable game
with clean, documented, extensible architecture.

## License

[MIT](LICENSE) © 2026 Hamzah Hashmi
