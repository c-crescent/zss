# ZSS

A turn-based zombie-apocalypse survivor simulator that runs in the browser.
Manage a group of survivors and their needs, scavenge resources, and defend
your base. Each day has four turns: Dawn, Noon, Dusk and Dark.

## Getting started

Requires Node.js 22 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

## Scripts

| Command              | What it does                                                         |
| -------------------- | -------------------------------------------------------------------- |
| `npm run dev`        | Start the dev server with hot reload                                 |
| `npm run build`      | Build a production bundle into `dist/` (no typecheck)                |
| `npm run check`      | Format check, lint, typecheck and unit tests (run before committing) |
| `npm test`           | Unit tests (Vitest)                                                  |
| `npm run test:watch` | Unit tests in watch mode                                             |
| `npm run e2e`        | Browser tests (Playwright)                                           |
| `npm run format`     | Format all files with Prettier                                       |

First-time setup for browser tests:

```bash
npx playwright install --with-deps chromium
```

## Project layout

```
src/
  content/      Game data (survivor traits, items, horde traits, ...)
  sim/          Game rules: pure, deterministic, no UI (start with turn.ts)
  persistence/  Save slots in the browser's IndexedDB
  store/        Connects the simulation to the UI (Zustand)
  ui/           React components
e2e/            Playwright browser tests
```

The key idea: **all game logic lives in `src/sim`**, and a turn is the function
`resolveTurn(state) → newState`. It uses a seeded random number
generator, so the same seed always gives the same result.
That makes bugs reproducible and lets the rules be tested thousands of turns
at a time without a browser.

## Seeds

Every run has a seed, shown in the game menu (e.g. `K7M2-QX9D`). Start a new
game with the same seed to replay exactly the same run, or type any text as a
seed. Seeds are not case-sensitive.

## Where to change things

| To change...                                       | Edit                                                |
| -------------------------------------------------- | --------------------------------------------------- |
| Attributes (strength, speed, ...)                  | `src/content/humans/attributes.ts`                  |
| Skills and their linked attributes                 | `src/content/humans/skills.ts`                      |
| Limits, starting points, group size, age           | `src/content/humans/rules.ts`                       |
| Occupations and their attribute changes            | `src/content/humans/occupations.ts`                 |
| Relationship range and descriptions                | `src/content/humans/relationships.ts`               |
| Names, genders                                     | `src/content/humans/names.ts`, `genders.ts`         |
| Items, by category                                 | `src/content/items/` (`weapons.ts`, `food.ts`, ...) |
| Item categories and weapon types                   | `src/content/items/categories.ts`, `weaponTypes.ts` |
| Location types, place names, rules                 | `src/content/locations/`                            |
| Zombie tiers (tier, stealth chance), NPC attitudes | `src/content/locations/zombies.ts`, `npcs.ts`       |
| Mission kinds                                      | `src/content/missions.ts`                           |
| Facilities: cost, build time                       | `src/content/base/facilities.ts`                    |
| Base rules: slots, fortification, materials        | `src/content/base/rules.ts`                         |
| Combat: threat per tier, dice, flee skills         | `src/content/combat.ts`                             |
| Mission durations                                  | `src/sim/missions/schedule.ts`                      |
| Formulas (max health, XP, encumbrance)             | `src/sim/humans/formulas.ts`                        |
| What a human is made of                            | `src/sim/humans/human.ts`                           |
| How survivors are rolled                           | `src/sim/humans/generate.ts`                        |
| Horde attacks, raids and caravans                  | `src/content/events.ts`                             |
| Bites and infection                                | `src/content/infection.ts`                          |
| Survivor traits                                    | `src/content/humans/traits.ts`                      |
| Story text and milestones                          | `src/content/narrative.ts`                          |
| Story events                                       | `src/content/storyEvents.ts`                        |
| Weather                                            | `src/content/weather.ts`                            |
| Workshop recipes, cooking                          | `src/content/workshop.ts`, `cooking.ts`             |
| The How to play guide                              | `src/content/guide.ts`                              |
| Colours                                            | `src/index.css`                                     |

See [CLAUDE.md](CLAUDE.md) for the full conventions, which apply to human and
AI contributors alike.

## Tech stack

TypeScript, React, Vite, Zustand + Immer, Tailwind CSS, Radix UI, Zod, Dexie
(IndexedDB), Vitest, Playwright, ESLint, Prettier.
