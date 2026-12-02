# Changelog

All notable changes to ZSS. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the version
numbers follow [Semantic Versioning](https://semver.org/) (see
"Versioning" in [CLAUDE.md](CLAUDE.md)).

## [Unreleased]

Nothing yet. Add changes here as they're made; move them under a new version
heading when it's released.

## [0.2.0] - 2026-12-03

The starting point for version numbers. It sums up the game as it stands.

### Added

- Base: facilities with levels and upgrades, Static Defence and repair, Generator
  power, Kitchen cooking, Workshop crafting, Training Area, Clinic, Watchtower
  radio tower, Parking and Storage areas.
- **Demolition:** a builder can take down a built facility in its first-build
  time (less Engineering) for 50% of everything it cost, upgrades included.
- **Infection:** bites, a countdown, treatment and turning.
- Weapon tiers, legendary weapons, special locations, skill books and weighted loot.
- Meals restore stamina and ease stress; they last 18 turns and trade for 25% less.
- Weather, caravans (one deal per visit), horde attacks and raids.
- **Export logs** in the game menu: a JSON report of the run with the game
  version, seed, event log, the player's journal and the full state.
- **Run journal:** the game records what the player did, one sentence per action.
- The game version is shown in the game menu.

### Changed

- Workshop supplies make more per craft (Whetstone and Projectiles 4, Ammo 6).
- The horde cycle starts in week 2.
- The Trainee list shows each survivor's level and experience.

### Notes

- Save format version 79. Saves from older versions aren't loaded; a new run
  starts instead.
