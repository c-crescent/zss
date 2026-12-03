# Traits

**Built** (v0.4.0-beta, `SAVE_VERSION` 83). Innate survivor modifiers, rolled once and kept for life. The pool, kinds and numbers live in `src/content/humans/traits.ts`; this doc keeps the design reasons.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules. Survivor-facing basics are
also summarised in [humans.md](humans.md).

## Goals

- **Personality, not power.** Attributes say how good someone is; traits say
  what they are like. Two survivors with the same numbers should still feel
  different, and the recruit screen should have a real choice in it.
- **Mostly trade-offs.** A trait is a boon, a flaw or a mix. Nobody is all
  upside.
- **Permanent.** Rolled at creation, never added, removed or rerolled. No
  event, item, level or relationship changes them.
- **Cheap to extend.** A trait is a content entry. Systems read modifiers
  through one helper, so a new trait needs no new code unless it needs a new
  modifier kind.
- **Reuse what exists.** Every effect below uses a number or rule already in
  the game (needs, stress, trauma, rest, weather, teamwork, XP, barter).

## Not in scope

- Gaining or losing traits in play (injuries, phobias from trauma, mutations).
  The data shape leaves room for it later; nothing here depends on it.
- Traits for zombies or NPC non-members.
- Trait-locked orders or items (e.g. "only a Cook may…"). Traits only modify.

## State and generation

- `Human.traits: TraitId[]` (`human.ts`, `HumanSchema`, `generateHuman`).
  Stored ids only; everything else is derived from content.
- **Two traits per survivor, always.** The **boon-and-flaw guarantee**: the
  first is drawn from boons and mixed traits, the second from flaws and mixed
  traits, so every survivor has at least one trait that helps and at least one
  that costs (a mixed trait counts as both). It holds for every way a survivor
  is made: recruit candidates, radio recruits and joining NPCs. Draws are
  weighted by rarity (common 6, uncommon 3, rare 1) and retry past a trait
  whose `excludes` list names one already held. Two mixed traits can pair; two
  boons or two flaws never can. A content test fills each pool from many seeds
  and checks the guarantee, the exclusions and that every trait can be drawn.
- **Own derived stream.** Traits are rolled from `createRng((rng.state() ^ TRAITS_SALT) >>> 0)`
  in `generateHuman`, before the starting kit and with no draw from the
  survivor's main stream, so existing seeds keep their names, attributes and
  skills. Recruits, radio recruits and NPC joiners all go through
  `generateHuman`.
- Occupations stay as they are. A trait with `attributes` changes starting
  attributes at generation, like an occupation (baked in, clamped to 1–20).
  Everything else is a **live modifier** read each time it matters, so the
  card can show where a number came from.
- Adds a field to `GameState`'s humans: bump `SAVE_VERSION`.

## Content shape (`src/content/humans/traits.ts`)

```ts
interface TraitDef {
  name: string;
  description: string; // one plain sentence, shown on the card
  kind: 'boon' | 'flaw' | 'mixed';
  rarity: 'common' | 'uncommon' | 'rare';
  attributes?: Partial<Record<AttributeId, number>>; // baked at generation
  mods?: Partial<Record<TraitMod, number>>; // live, see below
  excludes?: TraitId[]; // never held together
}
```

Content tests: every key is real; `excludes` is symmetric; `mixed` has at
least one positive and one negative number; `boon`/`flaw` have only one sign;
89 entries exist; no trait's attribute change takes a _typical_ survivor
out of range.

## Modifier kinds (`TraitMod`)

Each is read through one sim helper, `traitMod(human, key)`, at one call site.

| Key                                    | Meaning                                                                     | Read in (today's code)                                          |
| -------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `maxHealth`, `maxStamina`, `carry`     | flat add to the max                                                         | `MAX_FORMULAS` (`formulas.ts`), shown in `working`              |
| `maxStress`, `maxTrauma`               | flat add to the max                                                         | `MAX_FORMULAS`                                                  |
| `hungerPerTurn`, `thirstPerTurn`       | flat add to the turn's loss, before the weapon share                        | `applyNeeds` → `needsDrain`                                     |
| `busyStamina`                          | flat add to the busy cost                                                   | `applyNeeds`                                                    |
| `restStamina`                          | flat add to the base gain, before facility multipliers                      | `restStamina` (`base/facilityEffects.ts`)                       |
| `restStress`                           | flat add to stress eased resting                                            | `applyNeeds`                                                    |
| `stressWhenLow`                        | flat add to the low-needs stress                                            | `stressFromLowNeeds`                                            |
| `xpPercent`                            | % on experience gained                                                      | `gainExperience`                                                |
| `skillPoints`                          | extra skill points per level                                                | `progression.ts`                                                |
| `medicinePercent`                      | % on health healed by medicine                                              | `medicineHealth`                                                |
| `skill:<id>`                           | flat add to a skill value                                                   | `skillValue` (see below)                                        |
| `fightPercent`                         | % on this survivor's fight score                                            | `fightScore`                                                    |
| `fleeFlat`                             | flat on the group's flee target, per member                                 | `fleeTarget`                                                    |
| `noNightFightPenalty`                  | 1 = ignores the night multiplier                                            | `fightScore`                                                    |
| `griefPercent`                         | % on grief this survivor takes                                              | `griefFor` (`grief.ts`)                                         |
| `bondPerTurn`                          | flat add to relationship gained towards others                              | `bondTogether`                                                  |
| `startingBond`                         | flat add to starting relationships towards them                             | `startingGroup`                                                 |
| `teamworkFlat`                         | flat add per relationship involving them                                    | `teamwork`                                                      |
| `ignoreRain`, `ignoreHeat`             | 1 = no weather penalty                                                      | `travelStaminaExtra`, `thirstExtra`                             |
| `biteChance`                           | flat points on the bite chance (min and max still apply)                    | `biteChance` (`infection/bite.ts`)                              |
| `feverPenalty`                         | % off the Feverish fight-score and rest penalties                           | `fightScore`, `applyNeeds` (`INFECTION_RULES.stages`)           |
| `antibioticTurns`                      | flat add to turns an Antibiotic pauses                                      | `applyAntibiotics` (`infection/treat.ts`)                       |
| `ignoreCloseQuarters`                  | 1 = no close-quarters bite points                                           | `biteChance`                                                    |
| `patientChance`                        | flat points on the clean and improvised-amputation chances for this patient | `cleanChance`, `amputationPlan`                                 |
| `infectedStress`                       | flat stress a turn while someone at their place is infected                 | `stressFromLowNeeds` phase (`needs.ts`), or `advanceInfections` |
| `amputationHealth`, `amputationTrauma` | % off the health share; flat trauma                                         | `amputationPlan` (`infection/treat.ts`)                         |
| `drivingStamina`                       | flat add to driving's stamina cost (min 0)                                  | `applyNeeds`                                                    |
| `mealStress`                           | flat extra stress eased by a meal                                           | `applyFoodRelief` (`eat.ts`)                                    |
| `showerTrauma`                         | flat extra trauma eased by a hot shower                                     | `takeShowers` (`base/showers.ts`)                               |
| `trainingAttribute`, `trainingXp`      | % points on the attribute chance; % on training experience                  | `attributeChance`, `applyNeeds`                                 |
| `incubationPercent`                    | % on infection incubation                                                   | `incubationTurns` (`infection/bite.ts`)                         |

## The pool (89)

Numbers are first guesses, sized against today's rules (thirst 7 a turn,
rest +15 stamina, max stress 3–7). Tune in play. **B** boon, **F** flaw,
**M** mixed. Rarity: ● common, ◐ uncommon, ○ rare.

### Body (17)

| #   | Trait           | K   | R   | Effect                                                      |
| --- | --------------- | --- | --- | ----------------------------------------------------------- |
| 1   | Athletic        | B   | ●   | Starts with +2 Speed; +5 max stamina                        |
| 2   | Tough           | B   | ●   | +10 max health                                              |
| 3   | Pack Mule       | B   | ●   | +4 kg carry                                                 |
| 4   | Camel           | B   | ◐   | Loses 1 less thirst a turn                                  |
| 5   | Fast Healer     | B   | ◐   | Medicine heals 20% more                                     |
| 6   | Weatherproof    | B   | ○   | No extra stamina from rain or thirst from heat              |
| 7   | Road Warrior    | B   | ◐   | Driving costs no stamina (and earns no experience from it)  |
| 8   | Pain Tolerant   | B   | ○   | An amputation costs them 25% less health and 1 less trauma  |
| 9   | Strong Immune   | B   | ◐   | Infection incubation 25% longer; 5 points less bite chance  |
| 10  | Frail           | F   | ●   | −10 max health                                              |
| 11  | Winded          | F   | ●   | −10 max stamina; busy work costs 1 more                     |
| 12  | Hearty Appetite | F   | ●   | Loses 1 more hunger a turn                                  |
| 13  | Thin-Skinned    | F   | ◐   | +2 thirst in heat; +1 stamina in rain                       |
| 14  | Carsick         | F   | ◐   | Driving costs 1 more stamina                                |
| 15  | Weak Immune     | F   | ◐   | Infection incubation 25% shorter; 5 points more bite chance |
| 16  | Heavy Sleeper   | M   | ◐   | Rest gives +5 stamina; −5 Awareness                         |
| 17  | Insomniac       | M   | ◐   | Rest gives −5 stamina; no night fight penalty               |

### Mind (12)

| #   | Trait               | K   | R   | Effect                                                                         |
| --- | ------------------- | --- | --- | ------------------------------------------------------------------------------ |
| 18  | Quick Learner       | B   | ●   | +15% experience                                                                |
| 19  | Calm                | B   | ●   | +1 max stress                                                                  |
| 20  | Stoic               | B   | ◐   | +1 max trauma                                                                  |
| 21  | Thick-Skinned       | B   | ◐   | Takes half the grief (rounded down)                                            |
| 22  | Disciplined         | B   | ◐   | +5% chance a training turn raises an attribute; +25% experience while training |
| 23  | Photographic Memory | B   | ○   | +2 skill points per level                                                      |
| 24  | Slow Learner        | F   | ●   | −15% experience                                                                |
| 25  | Anxious             | F   | ●   | −1 max stress                                                                  |
| 26  | Fragile Psyche      | F   | ◐   | −1 max trauma                                                                  |
| 27  | Sentimental         | M   | ◐   | Takes 50% more grief; +1 relationship gained a turn                            |
| 28  | Comfort Eater       | M   | ◐   | Meals ease 1 more stress; loses 1 more hunger a turn                           |
| 29  | Fastidious          | M   | ◐   | Hot showers ease 1 more trauma; −1 max stress                                  |

### Bites and fever (7)

| #   | Trait          | K   | R   | Effect                                                                                   |
| --- | -------------- | --- | --- | ---------------------------------------------------------------------------------------- |
| 30  | Fever-Proof    | B   | ○   | A fever costs them half the fight score and half the rest it normally would              |
| 31  | Good Responder | B   | ◐   | Antibiotics pause the countdown 4 turns longer (still within the 24-turn cap)            |
| 32  | Keeps Distance | B   | ◐   | Fighting bare-handed adds no close-quarters bite chance                                  |
| 33  | Easy Patient   | B   | ◐   | +10 points to the chance of cleaning their wound and of an improvised amputation on them |
| 34  | Allergic       | F   | ◐   | Antibiotics pause the countdown 4 turns shorter (at least 4)                             |
| 35  | Hypochondriac  | F   | ◐   | +1 stress a turn while anyone at their place is infected                                 |
| 36  | Bad Patient    | F   | ◐   | −10 points to the chance of cleaning their wound and of an improvised amputation on them |

### Home and base (8)

| #   | Trait          | K   | R   | Effect                                                                                                    |
| --- | -------------- | --- | --- | --------------------------------------------------------------------------------------------------------- |
| 37  | Quick Hands    | B   | ◐   | Builds, upgrades, demolitions and Workshop crafts they work on take 1 turn less (never under 1)           |
| 38  | Green Thumb    | B   | ○   | While at the base (the best one counts), a built Garden has a 25% chance each turn of one extra vegetable |
| 39  | Radio Voice    | B   | ○   | While at the base (the best one counts), the radio tower's recruit chance is 3 points higher              |
| 40  | Good Digestion | B   | ◐   | Food restores 15% more hunger and thirst to them, on top of the Dining Area                               |
| 41  | Slow Hands     | F   | ◐   | Builds, upgrades, demolitions and Workshop crafts they work on take 1 turn more                           |
| 42  | Picky Eater    | F   | ◐   | Food restores 15% less hunger and thirst to them                                                          |
| 43  | Homebody       | M   | ◐   | Resting at the base eases 1 more stress; busy work away from the base costs 1 more stamina                |
| 44  | Restless       | M   | ◐   | Resting at the base eases 1 less stress; busy work away from the base costs 1 less stamina                |

### Weapons (7)

| #   | Trait            | K   | R   | Effect                                                                                                                     |
| --- | ---------------- | --- | --- | -------------------------------------------------------------------------------------------------------------------------- |
| 45  | Edge Keeper      | B   | ◐   | Their equipped weapon loses 25% less durability in fights and base defence (rounded up, at least 1 when it would lose any) |
| 46  | Careful Armourer | B   | ◐   | Whetstone, Projectiles and Ammo they use restore 25% more durability                                                       |
| 47  | Chosen One       | B   | ○   | A Unique weapon in their hands has its special effect (luck, skill, healing, mending, bonus damage) 50% stronger           |
| 48  | Rough Hands      | F   | ◐   | Their equipped weapon loses 25% more durability                                                                            |
| 49  | Heavy Hitter     | M   | ◐   | Melee weapons deal 15% more damage; firearms deal 10% less                                                                 |
| 50  | Bare Knuckle     | M   | ◐   | Bare-handed fight score +15; −10% fight score with a weapon                                                                |
| 51  | Trigger Happy    | M   | ◐   | Firearms deal 10% more damage but wear 25% faster                                                                          |

### Quirks and drawbacks (12)

| #   | Trait             | K   | R   | Effect                                                                                         |
| --- | ----------------- | --- | --- | ---------------------------------------------------------------------------------------------- |
| 52  | Clumsy            | F   | ●   | −5 Reflexes; −5 Athletics                                                                      |
| 53  | Pushover          | F   | ●   | −10 Intimidate; −10 Barter                                                                     |
| 54  | Bad Back          | F   | ●   | −4 kg carry                                                                                    |
| 55  | Slow to Heal      | F   | ◐   | Medicine heals 20% less                                                                        |
| 56  | Jumpy             | F   | ◐   | +1 stress each turn a horde is alerted where they are                                          |
| 57  | Cold Fish         | F   | ◐   | Others gain no relationship towards them from sharing a place (they still gain towards others) |
| 58  | Workaholic        | M   | ◐   | Busy work costs 1 less stamina; rest gives 5 less                                              |
| 59  | Adrenaline Junkie | M   | ◐   | +10% fight score; +1 stress each turn they are idle                                            |
| 60  | Early Bird        | M   | ◐   | +5% fight score by day; −10% fight score by night                                              |
| 61  | Pack Rat          | M   | ◐   | +6 kg carry; starts with −2 Speed                                                              |
| 62  | Gambler           | M   | ◐   | Starts with +4 Luck and −3 Intelligence                                                        |
| 63  | Perfectionist     | M   | ◐   | +10 Engineering; builds, upgrades, demolitions and crafts they work on take 1 turn more        |

### People (8)

| #   | Trait            | K   | R   | Effect                                                     |
| --- | ---------------- | --- | --- | ---------------------------------------------------------- |
| 64  | Charismatic      | B   | ●   | +10 Charm                                                  |
| 65  | Well Liked       | B   | ◐   | Others start +10 towards them                              |
| 66  | Natural Leader   | B   | ○   | +1 teamwork on each relationship with them                 |
| 67  | Haggler          | B   | ◐   | +10 Barter                                                 |
| 68  | Bad Reputation   | F   | ◐   | Others start −10 towards them                              |
| 69  | Abrasive         | M   | ●   | −10 Charm; +10 Intimidate                                  |
| 70  | Loner            | M   | ◐   | Gains no relationship from sharing a place; takes no grief |
| 71  | Social Butterfly | M   | ◐   | +1 relationship gained a turn; takes 50% more grief        |

### Craft and skill (11)

| #   | Trait          | K   | R   | Effect                                   |
| --- | -------------- | --- | --- | ---------------------------------------- |
| 72  | Born Cook      | B   | ●   | +10 Cooking                              |
| 73  | Steady Hands   | B   | ●   | +10 Medicine                             |
| 74  | Quiet Steps    | B   | ●   | +10 Stealth                              |
| 75  | Eagle Eye      | B   | ◐   | +10 Awareness                            |
| 76  | Gearhead       | M   | ●   | +10 Engineering; −5 Charm                |
| 77  | Gun Nut        | M   | ●   | +10 Firearms; −5 Melee Weapons           |
| 78  | Bookworm       | M   | ●   | Starts with +2 Intelligence, −1 Strength |
| 79  | Squeamish      | F   | ●   | −10 Medicine                             |
| 80  | Heavy-Footed   | F   | ●   | −10 Stealth                              |
| 81  | Scatterbrained | F   | ◐   | Starts with −2 Intelligence              |
| 82  | Shaky Hands    | F   | ◐   | −10 Firearms; −10 Ranged Weapons         |

### Nerve and luck (7)

| #   | Trait     | K   | R   | Effect                                           |
| --- | --------- | --- | --- | ------------------------------------------------ |
| 83  | Brawler   | B   | ◐   | +10 Unarmed; +10 Melee Weapons                   |
| 84  | Lucky     | B   | ○   | Starts with +3 Luck                              |
| 85  | Jinxed    | F   | ◐   | Starts with −3 Luck                              |
| 86  | Reckless  | M   | ●   | +10% fight score; −10 on the group's flee target |
| 87  | Cautious  | M   | ●   | −10% fight score; +10 on the group's flee target |
| 88  | Pacifist  | M   | ◐   | +10 Medicine; −25% fight score                   |
| 89  | Night Owl | M   | ◐   | No night fight penalty; −5% fight score by day   |

**Exclusions** (never held together): Tough/Frail, Camel/Thin-Skinned,
Strong/Weak Immune, Heavy Sleeper/Insomniac, Road Warrior/Carsick,
Quick/Slow Learner, Calm/Anxious, Stoic/Fragile Psyche, Thick-Skinned/Sentimental,
Hearty Appetite/Comfort Eater, Fastidious/Calm (both move max stress),
Well Liked/Bad Reputation, Loner/Social Butterfly, Steady Hands/Squeamish, Good Responder/Allergic, Quick Hands/Slow Hands, Good Digestion/Picky Eater,
Homebody/Restless, Edge Keeper/Rough Hands, Heavy Hitter/Gun Nut,
Heavy Hitter/Trigger Happy, Trigger Happy/Shaky Hands, Pushover/Haggler,
Pushover/Abrasive, Bad Back/Pack Mule, Pack Rat/Pack Mule, Pack Rat/Bad Back,
Slow to Heal/Fast Healer, Cold Fish/Social Butterfly, Cold Fish/Natural Leader,
Workaholic/Winded, Adrenaline Junkie/Pacifist, Adrenaline Junkie/Cautious,
Early Bird/Night Owl, Early Bird/Insomniac, Gambler/Lucky, Gambler/Jinxed,
Gambler/Bookworm, Gambler/Scatterbrained, Perfectionist/Quick Hands,
Perfectionist/Slow Hands, Easy Patient/Bad Patient,
Quiet Steps/Heavy-Footed, Bookworm/Scatterbrained, Gun Nut/Shaky Hands,
Lucky/Jinxed, Reckless/Cautious, Insomniac/Night Owl, Pacifist/Brawler.

**How the new systems show up:** infection (Strong and Weak Immune, Pain
Tolerant, Steady Hands and Squeamish through the clean chance, Lucky through
it too, and the whole "Bites and fever" group, which touches the bite roll,
the clean window, Antibiotics, the Feverish stage, amputation and the stress
of being near the sick), grief (Thick-Skinned, Sentimental, Loner, Social Butterfly), the
Training Area (Disciplined, Lucky), weapons (the "Weapons" group: wear,
repair supplies, Unique weapons, damage by type, bare hands; and Gun Nut,
Brawler, Shaky Hands), building, upgrades, demolition and the
Workshop (Quick Hands, Slow Hands, Gearhead), the Garden (Green Thumb), the
Watchtower's radio (Radio Voice), the Dining Area (Good Digestion, Picky
Eater), life at the base against life on missions (Homebody, Restless), Latrine & Showers (Fastidious), meals and
the Dining Area (Comfort Eater), vehicles (Road Warrior, Carsick), scouts
(Eagle Eye), the Sleeping Area (Heavy Sleeper, Insomniac), the Clinic
(Steady Hands, Squeamish, Pacifist), the Kitchen (Born Cook), caravans
(Haggler), raids and hordes at the base (every fight trait), and weather
(Weatherproof, Thin-Skinned).

## How today's code shapes this

Found on the rescan; each changes the plan.

- **Skills.** `skillValue()` is the single raw read, and `effectiveSkill()`
  (`humans/weapons.ts`) adds an equipped weapon's `skillBonus` on top. Trait
  `skill:` mods go **inside `skillValue()`**, so max formulas, the bite roll,
  medicine and clean chance all honour them, and the weapon bonus still stacks
  after. The cap stays 100. Its `Pick<Human, …>` types (`Skilled`) gain
  `'traits'`; the compiler lists every caller.
- **Weather is per-run, not per-survivor.** `thirstExtra(draft)` and
  `travelStaminaExtra(draft)` take the game state. `ignoreRain`/`ignoreHeat`
  need a survivor argument added (Weatherproof, Thin-Skinned).
- **Needs already have a hook.** `needsDrain()` (Bird of Prey) multiplies the
  drain. Trait deltas are added to the base loss first, then the weapon's
  share applies. Camel plus Bird of Prey stacks, which is fine.
- **Rest has layers.** Base gain 15, then Sleeping Area ×2 (and ×1.2 at level
  2), then a fever halves it. Heavy Sleeper's +5 goes in the base gain, so the
  facility multiplies it too; a fever's halving still applies last.
- **Attributes move after creation.** The Training Area (level 2) can raise an
  attribute, and an amputation lowers one. Baked trait attributes (Athletic,
  Bookworm, Scatterbrained, Lucky, Jinxed) are only the starting point, so
  they can change later and the trait text says "starts with". The live mods
  never change.
- **Infection is real.** Bite chance and incubation both use Endurance, so
  traits that raise it already matter there. Strong and Weak Immune are no
  longer deferred. Infection stage already hits fight score and rest, so
  the order of `fightPercent` and `restStamina` is worth a test.
- **Grief is computed on the grieving side.** `griefFor` loops over the
  others, so `griefPercent` reads the one who grieves (Thick-Skinned,
  Sentimental, Loner, Social Butterfly), not the one lost.
- **Luck** is an attribute used flat in many rolls, and legendary weapons add
  to it (`effectiveLuck`). Lucky and Jinxed bake into the attribute.
- **Run reports and the journal.** The journal export and `FallenSurvivor`
  records should carry trait names, so balance reviews can say which traits
  survive longest. Add them to `report.ts` and the fallen entry.
- **Weapons have layers too.** Damage is the weapon's base through
  `damageAt` (day and trauma and age factors), plus the weapon-type skill; a
  fight then wears the weapon by the fight score. Damage traits go inside
  `damageAt`, fight-score traits in `baseFightScore`, and wear traits where
  durability is taken off, so the working shown on the card stays honest.
  Bare-handed fighting costs health, not durability, and adds close-quarters
  bite chance, so Bare Knuckle pairs naturally with Keeps Distance and
  against Pacifist. A Unique weapon's effects each have their own read site,
  so Chosen One touches five of them; build it last.
- **Cosmetics set the pattern.** `colourTag` and `thumbnail` were added to
  `Human` as type, `HumanSchema` and `generateHuman`, and nothing else.
  Follow that.

## What is not covered

- **Base-defence wear.** Wear traits (Careful, Rough Hands and the like) only
  change weapon wear in fights away; per-hit wear at the base is a flat 1.
- Trait attributes are baked in at generation and can drift later (Training
  Area, amputation); the live modifiers never change.

## UI (built)

- Built so far: chips with a tooltip (kind and description) on the survivor
  panel, recruit panel, package choice, NPC section and radio offer.
  Not built: list row and card chips, `working` lines in formula tooltips.
- **Survivor card, list row and panel (plan):** trait names as chips (boon green,
  flaw red, mixed neutral, using existing tokens); the description and exact
  numbers in a tooltip. Row shows them only on wide layouts.
- **Recruit panel:** traits are shown on each candidate; this is where they
  matter most.
- **Formula tooltips** (max health, carry, stress…) list the trait as its own
  line in `working`, so the tests that check `working` against `result` keep
  catching drift.
- Labels live in `src/ui/labels.ts`. Nothing is hidden from the player.

## Where it plugs in (code map)

1. `content/humans/traits.ts` (new) and its test; export from the content index.
   `SAVE_VERSION` is 82 today; this takes it to 83, with a minor version bump
   (`0.4.0-beta`).
2. `generateHuman` + `STREAMS.traits`: roll after existing draws; apply
   `attributes` after the occupation.
3. `traitMod()` in `src/sim/humans/traits.ts`; call it at the sites in the
   modifier table. Formulas first, then needs, then combat, then bonds/grief.
4. `HumanSchema`, `SAVE_VERSION`.
5. UI chips and recruit panel; `docs/humans.md`, `CHANGELOG.md` (a minor
   bump: a new system).

## Build order

1. Content + generation + save + display (traits exist, do nothing).
2. Max-stat, need and rest mods (the simplest sites).
3. Skill, XP and medicine mods.
4. Combat, bonds, grief, weather mods.
5. Infection mods (`incubationPercent`) and the report and journal additions.

Each step is shippable on its own.

## Decided

- **Two traits per survivor, always.**
- **The boon-and-flaw guarantee** (see State and generation).

## Open questions

- **Balance of the pool.** 36 boons, 27 flaws and 26 mixed: the second slot
  draws from 53 flaw-or-mixed traits and the first from 62 boon-or-mixed, so
  the pool is now close to even. Tune weights after a few playtests rather
  than now.
- **Starting-group balance.** With the guarantee no candidate is all upside,
  so rerolling weak sets isn't planned.
- **Training and weapons.** Legendary weapons and the Training Area both
  touch attributes and skills; whether trait skill bonuses should count toward
  weapon `skillBonus` caps is a call for step 3 of the build order.
