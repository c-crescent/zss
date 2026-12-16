# Infection and bites

**Built** (since `SAVE_VERSION` 75). Wounds from the dead can turn a survivor. A bite starts a countdown the player
can slow, cut out or end, but never ignore. Numbers live in
`src/content/infection.ts` (`INFECTION_RULES`), the rules in `src/sim/infection/`.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules. Keep this file up to date when the system
changes.

## Goals

- **A wound that isn't just a number.** A bite adds a decision: spend scarce
  medicine, spend a limb (or a chunk of your health, if you have no Clinic),
  spend a friend, or gamble.
- **Rare but memorable.** A typical run should see a handful of bites, not one
  per fight. Every bite is a story the log can tell.
- **Fair and readable.** The countdown is always visible and exact. The player
  is never killed by a hidden roll they could not have answered.
- **Its own randomness.** Every roll uses the infection stream, never the turns
  stream, so bites change nothing else in a seed's run.

Not part of it: a cure you can buy or craft (only the Serum cures, see
[Treatment](#treatment)), and bites from the living (raids and hostile
survivors never infect).

## Vocabulary

| Term           | Meaning                                                                                                                          |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Bite**       | A roll made when a survivor takes damage from the dead. A hit starts the infection.                                              |
| **Incubation** | The number of turns from the bite to turning (1 turn = 6 hours, 4 = a day).                                                      |
| **Stage**      | Bitten, Feverish or Critical: a third of the incubation each.                                                                    |
| **Turned**     | The countdown ran out: the survivor is exiled and never seen again. Never say "turn" alone for it, since that means a game turn. |
| **Paused**     | Antibiotics have stopped the countdown for a while (`suppressedFor` in the code).                                                |

## State

`Human.infection` is `null` or an `Infection` (`humans/human.ts`):

| Field             | Meaning                                                                  |
| ----------------- | ------------------------------------------------------------------------ |
| `bittenAtTurn`    | `turnsElapsed` when the bite landed                                      |
| `incubation`      | Length in turns, rolled once at the bite                                 |
| `site`            | `arm`, `leg` or `body`: the cost of cutting it out, and how long is left |
| `cutAttempted`    | An improvised amputation has failed; only a Clinic can try again         |
| `cleanAttempted`  | Cleaning has failed; it can't be tried again for this bite               |
| `suppressedFor`   | Turns of pause left                                                      |
| `suppressedTotal` | Turns spent paused so far                                                |

Everything else is derived in `clock.ts`, so it can't drift:
`infectionClock` (elapsed = now − bitten − paused turns, and turns left),
`infectionStage`, `infectionProgress` (0 to 1, for the bar), `isSuppressed`
and `isTooSick` (Critical).

## When a bite can happen

Every place the dead hurt a survivor calls `rollBite` (`bite.ts`) right after
the damage lands.

| Damage source                      | Bite?                                                                                                                                  |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| A horde fight at a location        | One roll per survivor hurt, taking the damage and the bare-handed cost together, at the threat from **before** the fight (`combat.ts`) |
| A horde attack on the base         | One roll per unarmed defender hurt, at the attack's strength (`events/run.ts`)                                                         |
| A raid, or a hostile survivor      | **No**: they are living                                                                                                                |
| Hunger, thirst, stress, cold, etc. | No                                                                                                                                     |

Only a survivor who lost health, is still alive and isn't already infected
rolls.

### Bite chance

```
bite % = clamp( ( tierPoints × tierRisk
                + ⌊damage ÷ damagePerPoint⌋
                + closeQuarters
                − ⌊Endurance ÷ enduranceDivisor⌋
                + traits ) × plague,
                minChance, maxChance )
```

- `tierPoints`: the threat divided by `COMBAT_RULES.threatPerTier` (50), so a
  location's tier and a horde attack's strength share one scale.
- `closeQuarters`: only for bare-handed fighters at a location.
- `plague`: ×1.5 from a horde that carries plague (see horde traits in
  [encounters.md](encounters.md)).
- Endurance already lowers the damage; this is a second, smaller reward.

| Setting            | Value | Note                                     |
| ------------------ | ----- | ---------------------------------------- |
| `tierRisk`         | 6     | Moderate 12%, Many 18%, Overwhelming 30% |
| `damagePerPoint`   | 10    | A 30-damage hit adds 3                   |
| `closeQuarters`    | 7     |                                          |
| `enduranceDivisor` | 5     |                                          |
| `minChance`        | 1     | A bite is never impossible               |
| `maxChance`        | 35    | A horde can't make every wound a bite    |

The chance is rounded down, then a draw from 0 to 99 must be under it, so 1%
really is 1%. The stream is `infection/turn<n>/<humanId>`, drawn in this order:
the roll, then (on a hit) the site, then the incubation.

### What a bite does

1. **Site:** arm 35%, leg 35%, body 30%.
2. **Incubation:** 8 to 16 turns (2 to 4 days), plus ⌊Endurance ÷ 5⌋, changed by
   traits. A **body** bite then takes 30% off, never below 4 turns.
3. The log says so with the time left: "Ann was bitten on the leg. About 3 days."

## The countdown and its stages

`advanceInfections` (`advance.ts`) runs once a turn for every infected survivor,
wherever they are. A paused infection uses up a turn of its pause and the clock
doesn't move. The bite turn itself is elapsed 0.

| Stage        | Share        | Effects                                                                                                                                                       |
| ------------ | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bitten**   | first third  | No symptoms. The only stage a wound can still be cleaned in.                                                                                                  |
| **Feverish** | middle third | Fight score ×0.75; resting gives half the stamina. Each Friend or better at the same place gains 1 stress, once, when the fever starts.                       |
| **Critical** | last third   | Fight score 0; resting gives half the stamina. Can't go on a mission, build, cook, train or craft ("Ann is too sick."). A group already out keeps them along. |

- Someone about to turn Critical is taken off their base job the turn
  **before**, so no work happens in their first Critical turn.
- A Clinic's healing from rest doesn't work while Feverish or Critical (see
  [base.md](base.md)).

**Phase order** (`resolveTurn`): bites from a visit are rolled in
`resolveEncounters`, early in the turn; `advanceInfections` comes after
`removeDead`, so grief from an exile can't kill anyone until the next turn.
Horde attacks on the base bite in `runEvents`, at the start of the next turn, so
the player always gets to act on a fresh bite.

## Treatment

All in `treat.ts`, as instant actions with a `can…` check that gives the reason.
Medicine works on **whoever holds it** (through `applyMedicine`), so to treat
someone else, give them the item first. Rolls are draws from 0 to 99 under the
chance, on `infection/clean/<id>/turn<n>` and `infection/amputate/<id>/turn<n>`.

### Antiseptic: clean the wound

- Only in the Bitten stage, within 2 turns of the bite, and once per bite.
- Chance: 40 + Medicine + Luck, at most 95; then −15 for a body bite, and
  traits. At a base with a Clinic, the best Medicine skill there counts.
- Works: the infection is gone. Fails: the Antiseptic is used up and the
  infection has taken hold.
- It also heals as usual, and can be used at full health. A survivor who uses
  one to look after themselves rolls the same cleaning.

### Antibiotics: buy time

- At any stage: the countdown pauses for 8 turns (two days; traits change it,
  never below 4).
- Doses don't stack: a new one tops the pause back up, and is refused if it
  would add nothing.
- At most 24 turns (six days) of pause per infection; the last dose is cut
  short to fit.
- It never cures, doesn't heal, and is never used automatically. It's a rare
  find (`findWeight` 0.3 against 1 for other medicine).

### Serum: the only cure

- At any stage, Critical included, with no roll. Does nothing else, and is never
  used automatically.
- Only in a **Field Hospital** special cache, which always holds exactly one
  (`CacheDef.guaranteed`, `cacheOnly`; see
  [locations-and-missions.md](locations-and-missions.md)). Never in loot,
  caravans or starting kits.

### Amputation: cut it out

For any bite site, in the Bitten or Feverish stage, anywhere. Uses one Bandages
(their own, else base storage when at the base), whichever way it goes.

| Site     | Health lost | Trauma | Permanent loss         |
| -------- | ----------- | ------ | ---------------------- |
| **Arm**  | 40%         | +2     | 2 Strength             |
| **Leg**  | 40%         | +2     | 2 Speed                |
| **Body** | 60%         | +3     | 1 Strength and 1 Speed |

The shares are of current health, rounded up. Attributes never fall below 1, and
every stat shrinks to its new maximum. Traits change the health and trauma.

- **At a base with a Clinic:** always works, but needs at least 30 health.
- **Anywhere else:** a roll against 40 + their own Medicine + Luck, at most 90;
  then −15 for a body bite, and traits. The dialog shows the odds first.
  - **Works:** the price above plus 1 more trauma, never below 1 health.
  - **Botched:** the infection stays, and they lose 60% of their health and gain
    2 trauma. Only a Clinic can try again for this bite.

### Put them down

Any infected survivor, any stage, anywhere. They die ("Put down after a bite")
and their items stay where they are. Friends gain 1 trauma, Close Friends and
Partners 2, with no stress; half, rounded down, for those elsewhere
(`INFECTION_RULES.putDown`).

## Turning

When the countdown ends the survivor is **exiled**. They never attack anyone:
no damage, no further bites, no effect on the Static Defence.

- `removeSurvivor` (`deaths.ts`, shared with deaths) takes them out of missions,
  jobs and relationships. Their belongings stay where they were.
- The log reads "Ann was bitten, and has been exiled from {place}.", and the
  `fallen` record's cause is **"Exiled after a bite"**.
- Grief is the same as for any death (see Grief in [humans.md](humans.md)).

Sending a survivor away by choice, infected or not, is a separate action: see
**Exile** in [humans.md](humans.md).

The Run Summary lists everyone's fate, exiles and those put down included. A
survivor who dies of something else while infected counts under that cause.

## Traits

Several survivor traits change the bite chance, incubation, cleaning,
Antibiotics, the fever, amputation, or the stress of being near the sick. The
modifiers and where each is read are in [traits.md](traits.md).

## UI

See **Infection** in [ui-layout.md](ui-layout.md): the stage and time left on the
card, the infection bar and its buttons in the survivor's sheet, medicine
tooltips, and the warning on a visit.

## Balance targets

Tune by simulation, not by feel (the harness in [balance.md](balance.md) plays
whole runs). What to aim for:

- **Bites per run:** about 2 to 4 in a month of play for a group of around 8;
  never more than 1 in 4 wounds. The first simulation gives about 0.5 to 1 bite
  per 100 survivor-days (see the [simulation check](#simulation-check-before-building)).
- **Infected deaths** should be a minority of all deaths (under a third); starvation and
  fights should stay the main killers.
- **Turns that hurt someone** should be rare when the player treats, and
  common when they don't.
- Antibiotics: about 3 to 5 found per run in the first month; enough to be a
  real choice, never enough to hold off every bite.
- A run with a Clinic should be a safe-ish but expensive build, and one without
  it should still be survivable.

All numbers are in content; the designer can rebalance without touching logic.

## Simulation check (before building)

Before building, the bite formula was run against the real game: 150 seeds
over 28 days through `resolveTurn`, with a bot that visits nearby locations
(looting water and food first, fleeing fights it can't win), and a stocked base
so starvation didn't end the runs early. Every time a survivor's health dropped
in a fight, the formula was applied to that wound as an expected value (no dice,
so no noise). The test file was thrown away, and it hasn't been redone with real
bite rolls.

| Policy                         | Wounds per 100 survivor-days | Avg bite chance per wound | Expected bites per 100 survivor-days    |
| ------------------------------ | ---------------------------- | ------------------------- | --------------------------------------- |
| Visits unscouted places, flees | 5.7                          | 16.3%                     | 0.94                                    |
| Scouts first, avoids tier 4+   | 3.6                          | 12.6%                     | 0.46                                    |
| Visits unscouted, never flees  | not measured                 | 15.3%                     | 0.72 per run (about 4.7 wounds per run) |

What it showed, and what changed because of it (some numbers were raised again
in the early-game rebalance below):

- **Per-wound chance is in range** (11% to 16%): `tierRisk` stays at 4. At 3 or 2
  the bites per run fell 20% to 40%, which would be too rare for a group this
  small.
- **Mean damage per wound was about 25**, so the damage term adds about 2 points.
- **Bare-handed wounds were 31% to 38% of all wounds**, so the close-quarters
  bonus matters. Kept at 5.
- **The Endurance term did almost nothing at divisor 10** (mean Endurance skill
  about 14, so about 1 point off). Changed to **5**.
- **The 25% cap only bound on base horde attacks** (2% to 9% of wounds, hordes
  counted as threat tier 3 to 8). Left as it is. If it feels too safe late on, raise it with the
  weeks rather than raise the base risk.
- **Deaths:** the group lost about 1.2 survivors per run, against 0.3 to 0.7
  expected bites, so infection would be roughly a fifth to a third of all deaths
  (the target is under a third).
- **Per-run totals look low** (0.3 to 0.7 bites) only because the groups were
  small (about 1.8 survivors left of 3). At 8 survivors over 28 days the same rates give about 1 to 2
  bites, a little under the target of 2 to 4. Watch this when real groups are
  tested; the likeliest fix is `tierRisk` 5, not a lower cap.

Limits: the bot is no clever player; base hordes were rare because the Static
Defence was topped up daily (about 0.3 base wounds per run); wounds that killed
the survivor were counted as possible bites (a small overcount); and nothing
after the bite (cleaning, amputation, chain bites, turning) was simulated.

### Early-game rebalance (2026-12-03)

Early bites were too rare. A bot playthrough (120 seeds, 28 days, default
3-survivor group) found about 0.33 bites per run by day 7 (30% of runs) for a
player who visits the nearest places, and 0.08 (8%) for one who skips tier 4+.
Early bites are limited mostly by how few wounds there are (about 2 by day 7),
so raising the chance per wound only goes so far. `tierRisk` 4 → 6,
`closeQuarters` 5 → 10 (bare-handed fights are common early) and `maxChance`
25 → 35, then `closeQuarters` lowered to 7 (not re-simulated). Simulated at 10, with 200 seeds: about 0.47 bites by day 7 (35% of runs) for a
typical player, up from 0.33 (28%), and 0.09 (8%) for the careful one, up from
0.05 (5%). `tierRisk` 8 was tried first (0.54, 39%) and judged too strong. A raised `minChance` barely changed anything and was
left at 1. Getting careful players bitten would need a structural change (a
bite chance on any horde fight, not only on a wound).

## Decisions

- **Cure:** only the Serum, from a Field Hospital cache. No other pill.
- **Countdown:** exact time left, always shown.
- **Who treats:** the holder. No medic action.
- **End Turn:** no extra warning for Critical survivors; the bar, the stage and
  the log carry it.
- **Fight bites** use the horde's threat before the fight, not what's left.

## Open questions

1. **Is a body cut too cheap?** At a Clinic it is a certain cure for 60% of
   health, 3 trauma and a point each of Strength and Speed. If that makes
   Clinics too safe, raise the price or give the Clinic a Medicine roll.
2. **Are the numbers right?** The targets above were only checked against
   simulations made before or during the build. The feature audit in
   [balance.md](balance.md) didn't cover infection.

## Later

Ideas that aren't built:

- **Immunity:** a very rare survivor whose bite does not infect (hidden until
  tried). Today's immunity traits only change the odds and the countdown.
- **Concealed bites:** someone hides a bite for a turn or two, so the player sees
  the fever first.
- **Prosthetics:** a Workshop item that removes the amputation's attribute
  penalty.
- **Zombie types** with their own bite chances, beyond the plague horde trait.
