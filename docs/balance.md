# Balance

How the game's difficulty is measured, and what the measurements say: the targets,
the five play-style bots, what they found, and what has been tuned. The game
should be **safe early, then turn hard, with 80% of runs lost by day 40**.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md). What to tune
next is in [TODO.md](../TODO.md).

## Target

A run is **lost** when `isGameOver` (everyone dead, or the base fell). A day
is 4 turns, so day 14 is turn 56 and day 40 is turn 160 (week 6).

Measured on the **balanced bot** (below) over a fixed seed set: the risky
style should fall below the curve and the conservative style above it, so
the band brackets the targets. The two fixed points
are the ones decided; the rest of the curve is interpolated to give a
steadily rising loss rate (convex early, steepest in weeks 4 to 6):

| By day   | Runs lost (cumulative) |                                    |
| -------- | ---------------------- | ---------------------------------- |
| 7        | about 2%               | fixed point: week 1 is nearly safe |
| **14**   | **10%**                | fixed point                        |
| 21       | about 22%              |                                    |
| 28       | about 45%              |                                    |
| 35       | about 68%              |                                    |
| **40**   | **80%**                | fixed point                        |
| 49       | at least 93%           |                                    |
| 56       | at least 97%           |                                    |
| after 70 | under 2% still alive   |                                    |

**Winning** (alive at dawn on day 50, [narrative.md](narrative.md)) has no target
of its own: it follows from the day 49 row, about 7% of runs at most. The
report prints it; the current numbers are in [Play styles](#play-styles).

That puts the **median loss at about day 31** (week 5). The curve is not
"safe, then a cliff": about one run in ten is lost by the end of week 2, so
week 1 to 2 should be forgiving but not risk-free. Targets are for the
whole population, so the conservative style may last into weeks 6 to 7 and the
risky one may fall in week 2. A target with no number here is a preference,
not a rule. The tolerance on each fixed point is plus or minus 3 points on the
tuning seeds and plus or minus 5 on the holdout seeds.

**Causes of loss** (from `GameState.fallen`) should shift over time: early
losses should be rare and mostly mistakes (starvation, a lone fight), late
losses should be mostly the base overrun by a horde or raid, then infection
and attrition on missions. Starvation or thirst as the main late cause means
the economy is too tight, not that the game is hard in the intended way.

## The harness

`src/sim/harness/` plays whole runs through `resolveTurn` and the same instant
actions the store calls, so it plays the real rules. `scripts/balance.mjs` runs many
seeds in worker threads (`npm run balance`, options at the top of the script).

- **Repeatable:** seeds are `<prefix>-<n>`, so the same arguments replay the same
  runs. Tune on one prefix (`BASE`) and check on another (`HOLD`). Use at least 300
  seeds, and compare two variants on the same seeds.
- **Output:** the survival curve against the targets, the causes, the base falls by
  attacker, and the **defence capacity curve**: the average strength that arrived each
  week against the Static Defence and fight scores that met it (`GameState.baseAttacks`).
- **Stored results:** `balance/<style>.json` hold the current build's `BASE` runs.
  Re-run and replace them after any balance change.
- **What something is worth:** `--config` changes a style or switches a step off
  (`BOT_FEATURES`, `features.ts`), `--give` starts runs with facilities, `--supply` with
  items, `--all` makes a style use every system. `--threads 2` leaves the other cores free.
- **Bots see only what a player can:** no zombie counts before scouting, no loot
  before looting, the schedule only through the Watchtower.
- **Their limits:** none plans trades ahead, farms Wood on purpose or manages stress
  with relationships. New players do worse early and good ones better late, so tester
  reports are the real check.
- **A trap for bots and players:** a rest order does nothing to someone building or
  training, so they sink under 20 stamina and gain stress every turn. The bots take
  them off the job, and only send a party where the round trip leaves 20 stamina.

## Play styles

Five bots, each betting on one way to live. `src/sim/harness/styles.ts` lists
them, `core.ts` is what they share, and `telemetry.ts` counts what each run did
with every system. Balanced is the reference the targets are measured on.

| Style            | Bets on   | What it does                                                                                                                                       |
| ---------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Risky**        | raiding   | One stays home. Goes far, alone if need be, by car; weapons and medicine first; 50% alert risk; attacks hostile survivors; gambles in story events |
| **Balanced**     | nothing   | The plain routine: parties of 3, no scouting, trading or schedule                                                                                  |
| **Conservative** | its walls | Half stay home, trips of 3 turns at most, 15% alert risk, scouts, stays in before an attack. No trade, crafting, cars or power                     |
| **Trader**       | goods     | Generator and Workshop early, crafts weapons to sell, deals with every caravan; the best haggler trains Barter and never leaves                    |
| **Recruiter**    | people    | Scouts for signs of survivors, two parties of 2, trains Charm, heads for the radio tower, gives in story events                                    |

All but Balanced also treat bites (`treat.ts`) and look for food when it's short.

### Sweep (build 0.10.2-beta)

300 runs a style on `BASE` (`balance/*.json`); `HOLD` agrees within 7 points at
every day. No game number was changed for it.

| Lost by day      | 14  | 21  | 28  | 35  | 40  | 49  | Median | Won  |
| ---------------- | --- | --- | --- | --- | --- | --- | ------ | ---- |
| Target           | 10  | 22  | 45  | 68  | 80  | 93  | ~31    |      |
| **Risky**        | 18  | 41  | 64  | 84  | 92  | 100 | 24     | 0.3  |
| **Balanced**     | 10  | 30  | 48  | 63  | 74  | 95  | 30     | 4.7  |
| **Conservative** | 9   | 19  | 31  | 44  | 54  | 78  | 38     | 22.3 |
| **Trader**       | 11  | 24  | 41  | 60  | 74  | 92  | 32     | 8.0  |
| **Recruiter**    | 17  | 35  | 53  | 71  | 78  | 92  | 27     | 8.0  |

How differently they play, a run:

|                        | Risky | Balanced | Conservative | Trader    | Recruiter |
| ---------------------- | ----- | -------- | ------------ | --------- | --------- |
| Time away from base    | 33%   | 22%      | 26%          | 28%       | 33%       |
| Visits                 | 41    | 28       | 44           | 42        | 50        |
| Hordes alerted         | 2.5   | 1.5      | 0.6          | 1.4       | 2.2       |
| Survivors who joined   | 0.8   | 1.0      | 1.7          | 1.1       | 1.7       |
| Caravan deals / crafts | 0     | 0        | 0            | 1.5 / 2.3 | 0         |
| Meals cooked           | 0     | 0        | 3.9          | 5.9       | 8.2       |
| Bites per 100 days     | 0.47  | 0.47     | 0.09         | 0.25      | 0.38      |

### What it found

Changes in mean day lost are paired on the same 300 seeds, ± one standard error.
About 30 were tested, so one or two just past twice their error may be chance.

**1. An empty base beat a horde (fixed after this sweep).** A horde that found nobody
home moved on, so a bot that saw it on the Watchtower and walked out went from 7%
to 47% of runs won (Balanced, `BASE`; the Trader 11% to 37%, Conservative 35% to 50%). Now a
horde takes an empty base unless the Static Defence stops all of it
([events.md](events.md)); 1% of the 3,223 hordes in that test could have been stopped.

**2. Hordes end nearly every run.** 96% of base falls over both seed sets are
hordes; about 3% of raids fell a base. From week 6 a horde averages about 570 against
a capacity of 220 to 390, whatever the style.

**3. Defence and foresight are worth most** (given free, or switched off):

| Feature                               | Style        | Days                        |
| ------------------------------------- | ------------ | --------------------------- |
| Static Defence level 2, given         | Conservative | +9.1 ± 0.9                  |
| Watchtower, given                     | Conservative | +7.7 ± 0.8                  |
| Watchtower, given                     | Balanced     | +0.4 ± 0.1 (never reads it) |
| Sleeping Area level 2, given          | Conservative | +5.3 ± 1.1                  |
| Generator and Workshop, given         | Trader       | +5.1 ± 1.0                  |
| Generator and radio tower, given      | Recruiter    | +3.9 ± 0.8                  |
| Planning around attacks, off          | Conservative | −3.5 ± 0.6                  |
| Repairing the Static Defence, off     | Conservative | −2.5 ± 0.6                  |
| Trading, off                          | Trader       | −2.3 ± 0.7                  |
| Training, off                         | Balanced     | −2.3 ± 0.5                  |
| Asking neutral survivors to join, off | Recruiter    | −2.2 ± 0.5                  |
| Scouting, off                         | Recruiter    | −2.0 ± 0.7                  |
| Crafting, off                         | Trader       | −1.1 ± 0.4                  |

**4. No measurable effect:** arming up from storage, attacking hostile survivors, and
paying or gambling in story events. Cars looked slightly harmful to the Trader
(+2.0 ± 0.8 without them); not traced. Facilities are in the
[table below](#which-facilities-underperform).

**5. Most of the base is never built.** Outside starting packages, the Clinic
is reached in 16% of Balanced runs and 1% or fewer of the others, the Latrine in 16%
at most, and the Generator in 20% of Recruiter runs. The average Static Defence at the
end is level 1.1 to 1.6 of 10.

**6. Stress is the second killer** of individual survivors: 17 to 26% of deaths in
every style. **Bites** are rarer than the target in
[infection.md](infection.md), and treating them didn't change how long the Risky
style lasts (0.2 ± 0.4 days): 234 of Balanced's 286 untreated bites ended in exile, against
65 of Risky's 218.

**7. Weather:** 4.3 survivors lost per 1,000 survivor-turns in heat and in cold
snaps, against 3.1 in clear weather; rain, fog and storms are no worse than clear.

**8. Traits:** no single starting trait stood out from chance among the 89, but
each was in few seeds, so only a very large effect would have shown.

**Not covered:** special caches (0.4 visits a run at most), late facility levels,
relationships on their own, and anything after about week 8.

### Which facilities underperform

Build 0.10.2-beta, after the empty-base fix and **before** the facility buffs listed under
[What has been tuned](#what-has-been-tuned).

Three styles (Conservative, Trader, Recruiter), made to use every system
(`--all`), on the same seeds with and without each facility given free. The
change in mean day lost is pooled over the styles, ± one standard error
(clustered by seed). Power-dependent levels are compared with a Generator and 15 Gas Cans.

- **Normal game:** 150 seeds a style, stopped at day 50.
- **Same base:** 100 seeds a style, stopped at day 70. Every run starts with Static
  Defence 5, Well, Sleeping Area and Garden, builds nothing else, rests everyone
  idle, and trains only with 5 or more survivors and no attack in sight.

| Facility                   | Normal game | Same base      | Verdict                                             |
| -------------------------- | ----------- | -------------- | --------------------------------------------------- |
| Storage Area 1, 5          | 0.0, 0.0    | 0.0 (5)        | **no effect**: storage peaks at 292 of 1,000 kg     |
| Clinic 1                   | +0.2 ± 0.2  | +0.1 ± 0.2     | **no effect**: almost nobody dies of wounds         |
| Clinic 2                   | +0.3 ± 0.2  | +0.1 ± 0.2     | **no effect**                                       |
| Kitchen 1, cooking         | −0.4 ± 0.8  | **−1.8 ± 0.8** | **cooking costs more than it gives**                |
| Kitchen 1, no cooking      |             | +0.7 ± 0.3     | small: its stress relief works                      |
| Kitchen 2                  | −0.1 ± 0.9  | −0.6 ± 0.6     | no measurable gain                                  |
| Generator 1, on its own    | +0.8 ± 0.4  | −0.3 ± 0.4     | **weak for the highest price**; opens other things  |
| Generator 2                | −0.1 ± 0.2  |                | no measurable gain                                  |
| Garden 1                   | +1.3 ± 0.6  |                | fine                                                |
| Garden 3                   | +1.0 ± 0.6  | −1.5 ± 0.8     | **level 3 adds nothing** over level 1               |
| Latrine & Showers 1        | +0.6 ± 0.4  | +0.4 ± 0.5     | works (1.2 fewer stress deaths a run), saves no run |
| Latrine & Showers 2        | 0.0 ± 0.4   | −0.3 ± 0.6     | no measurable gain                                  |
| Dining Area 1              | +1.0 ± 0.5  | +0.6 ± 0.4     | small but cheap                                     |
| Dining Area 2              | +1.3 ± 0.5  | +0.7 ± 0.5     | adds nothing measurable over level 1                |
| Training Area 1            | −2.9 ± 0.9  | +0.7 ± 0.4     | **the bots' mistake**, not the facility             |
| Workshop 1                 | +1.4 ± 0.7  | +1.3 ± 0.6     | fine, best for the Trader                           |
| Workshop 2                 | +1.8 ± 0.7  | +1.2 ± 0.6     | adds nothing measurable over level 1                |
| Well 1                     | +3.0 ± 0.8  |                | strong                                              |
| Well 2                     | +2.8 ± 0.7  | −0.1 ± 0.6     | adds nothing measurable over level 1                |
| Sleeping Area 1            | +3.6 ± 0.6  |                | strong                                              |
| Sleeping Area 2            | +3.1 ± 0.7  | +0.8 ± 0.4     | ends stress deaths; little longer runs              |
| Watchtower 1               | +2.6 ± 0.4  | +0.6 ± 0.3     | good, for styles that plan around it                |
| Watchtower 2 (radio tower) | +7.7 ± 0.7  | +4.4 ± 0.6     | the strongest facility after the walls              |
| Static Defence 1, 3        | +4.0, +9.7  |                | strongest (± 0.7 each)                              |

- **Cooking** ties up a survivor, so visits fall from 83 to 62 a run for the
  Conservative style. The bot cooks whenever 8 ingredients are in storage; a
  player who cooks less would lose less.
- **Training:** the bots train at any group size and into an attack. Trained
  sensibly it is harmless or slightly good, and still not a strong pick.
- **The radio tower** is worth more here than in the sweep (+2.6) because it stands
  from day 1 with fuel; no style builds it in more than 15% of runs.
- **A discarded run:** the normal game was also played with level 10 walls. There a
  free facility let the bots move on to builds that ate the materials for wall
  repairs, so even a free Well looked harmful. That is why the second column
  fixes what gets built. The normal column can still hold a little of that.
- **Limits:** facilities are given free, so a price is never paid. About 45
  comparisons were made, so two or so just past twice their error may be chance.
  The storage peak is from 160 runs of two styles. Survival is the only measure: a
  facility can be worth having for comfort.

## Starting packages

A package's worth is the shift in mean survival day against the others, not its
price: a Scout's cars cost the most and it was below average. **Helping Hand is the
benchmark**, since one more survivor can't be tuned in parts. Measured in 0.7.7-beta
with that build's Conservative bot (300 seeds, about ±0.7 days a package), all ten were
within a day of it: Fortress +0.9, Green Thumb +0.5, Visionary +0.4, Warehouse +0.2,
Wilderness 0.0, Scout −0.4, Chef −0.6, Lab Site −0.7, Salt of the Earth −0.7.

- Extra materials are the fine adjustment, at about 0.1 day each.
- The Latrine & Showers, Workshop and Training Area are in no package: they
  unbalanced the comparison for the bot of that time.
- Not measured again since, so check them after a change to a facility they hold. Use
  `--package <id>`.

## What has been tuned

| Build  | Change                                                                         | Result                                                        |
| ------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| 0.5.0  | Wood costs cut by about a quarter                                              | Inside the noise                                              |
| 0.5.0  | Horde breather, up to 120 weaker in week 5                                     | Brought the reference bot near the target curve               |
| 0.5.0  | Horde ramp after the breather, +60 a week                                      | A cliff in the last weeks                                     |
| 0.7.1  | Ramp cut to +40 a week                                                         | Day 49 back inside its band, the earlier curve unchanged      |
| 0.8.1  | Static Defence repairs from Wood and Components only, at a quarter of the rate | +2.1 ± 0.5 days; repairs had blocked building on 48% of turns |
| 0.8.1  | Workshop crafts from Machine and Electronic Parts only                         | It had cost 6.3 days by using up the materials for walls      |
| 0.8.1  | Radio tower recruit chance 5% to 3%                                            | Still the strongest facility after the walls                  |
| 0.8.1  | Passive effects for the Clinic, Kitchen and Dining Area                        | Clinic still nothing; Kitchen and Dining Area small           |
| 0.10.3 | Generator floodlights, Clinic calming, free cooking, storage cut to 150 kg     | See below                                                     |

**The facility buffs in 0.10.3-beta** (bots replayed on the same seeds, before and after):

- With a Clinic, Kitchen and Generator (15 Gas Cans) given free, runs last
  4.8 ± 0.7 days longer (150 seeds each for Conservative, Trader and Recruiter).
- Played normally, the five styles barely move (+0.2 ± 0.1 days, 300 seeds each; share
  lost by days 14 and 40 within 2 points), because they rarely reach these facilities.
- Starting storage of 150 kg cost the bots nothing; 100 kg cost 1.6 ± 0.5 days and
  75 kg 3.6 ± 0.7. The typical base holds about 75 kg on day 14, so the Storage Area
  matters only to players who stockpile, and still doesn't pay for itself.

**Tried and dropped:** raising maximum stress by 1. Stress deaths went up, and the
Balanced bot fell below its day 40 band.

## Tuning rules

- Change few things at a time and re-run every style.
- Judge by distributions, never single runs: a seed can hand out a lucky Armory.
- Tests check rules. Don't pin balance numbers in them.
- Don't tune with survivor traits, unique weapons or per-seed luck.
- A change to attack strength changes what every item and facility is worth, so
  prices, supply rates and build costs come after it.
