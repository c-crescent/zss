# Humans

Survivors' attributes, skills, statistic maximums, experience, recruitment and relationships.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules. Keep this file up to date when the system
changes.

Every character is a human. Zombies aren't characters: they're hordes, with a size and
traits (see [encounters.md](encounters.md)).

- Humans: data in `src/content/humans/` (attributes, skills, names,
  genders, occupations, and all limits in `rules.ts`). Model in
  `src/sim/humans/human.ts`, generation in `generate.ts`, calculated values
  such as max health in `formulas.ts` (all set by the designer).
- **All statistic maximums are formulas**, each written once in
  `MAX_FORMULAS` (`src/sim/humans/formulas.ts`) together with its
  player-facing explanation (`formula`, `working`, `result`). The card's
  tooltips show these with the survivor's real numbers; a test evaluates
  each `working` string to make sure it matches `result`. Never hard-code a
  max; read it with `statMax(human, stat)`.
- **Experience and levels** (`src/sim/humans/progression.ts`; numbers in
  `src/content/progression.ts`): every point of stamina spent while busy
  (fighting costs double: `fightingStaminaMultiplier`) is gained as
  experience (`gainExperience`, in `applyNeeds`). Every 100 XP is a level
  (extra carries over) worth 15 skill points (`skillPointsPerLevel`). `spendSkillPoints()` (instant)
  adds 1 trained point per skill point, up to `roomInSkill()` (max trained
  points = skill max 100 − attribute max 20 = 80). After any turn where someone levelled up, the
  store queues them in `survivorPanel` (`levelUp: true`) and the survivor
  panel opens for each in turn, with skill points at the top. Unspent
  points are kept and can be spent whenever the survivor's panel is opened.
- **Random survivors' levels** (another survivor met at a location, a radio
  recruit; `randomSurvivorLevels` in `formulas.ts`, week-1 range in
  `PROGRESSION_RULES.randomSurvivorLevel`): they roll a level from a range that
  grows by one a week, the top first, then the bottom (week 1: 1–2, week 2: 1–3,
  week 3: 2–3, week 4: 2–4, week 5: 3–4...), using the week the location appears
  or the radio call comes. Each level above 1 gives the usual skill points
  (15, plus a trait's bonus), spent at random on skills with room, before their
  starting kit is picked so their weapon fits (`generateHuman`'s `week`
  argument; the starting group and the starting-package survivors stay level 1).
  They arrive with no unspent points and no experience.
- **Attributes** (1–20): Strength, Speed, Intelligence, Perception,
  Mental, each with exactly 3 skills (a content test checks), and Luck,
  with none. 15 skills in all (`src/content/humans/skills.ts`). Intelligence's
  are Cooking (used in the Kitchen: see [base.md](base.md)), Engineering and
  Medicine (each point heals 1 more health whenever the survivor uses
  medicine: see [survival.md](survival.md)). (Cooking replaced Electronics, which did nothing.)
- **Skill value = linked attribute + trained points**, capped at 100 (so only
  an attribute of 20 with all 80 trained points reaches 100). A trait's bonus
  goes on top of the cap (see [traits.md](traits.md)).
  `Human.trainedSkills` stores only the points (0–80; every skill starts
  at 0). New humans get boosts: each number in
  `HUMAN_RULES.skills.startingSpread` (15, 15, 10, 10, 5, 5) goes to a
  different random skill. Always read a skill through `skillValue()`,
  never `trainedSkills` directly, when you need its value.
- **Occupations** (`src/content/humans/occupations.ts`) change starting
  attributes by a net **+3** (e.g. +2/+1, or four +1s and a −1). A content
  test enforces the total. `rollAttributes()` shares out
  `HUMAN_RULES.attributes.startingSpread` (15, 12, 10, 8, 5), shuffled,
  between the five attributes other than Luck; Luck is anything from 1 to 20 (an equipped weapon's `luckBonus` can take it past 20; see [items.md](items.md)). Then it adds the occupation's changes, keeping each within 1–20.
- **Current formulas** (`MAX_FORMULAS`): Health = 50 + 2 × Strength,
  Hunger = 100 − 2 × Strength, Thirst = 100 − Strength, Stamina = 50 +
  Endurance, Carry = 5 + Strength (kg), Stress = 3 + ⌈Mental ÷ 5⌉,
  Trauma = 3 + ⌈Endurance ÷ 10⌉.
- **Starting a run (recruitment):** first a story pop-up (`StoryDialog`, entry `intro` in `src/content/narrative.ts`; `recruit.storyRead` in the store). `recruitCandidates(seed)` rolls 3
  rounds of 3 candidates (`HUMAN_RULES.recruitment`; ids `r1c1`…, own
  streams `survivors/r1c1`…, all different names). The player picks one per
  round in `RecruitPanel` (store `recruit`, `beginRecruitment`,
  `recruitSurvivor`; it can't be closed). After the last pick comes a
  fourth step, "Choose your supplies" (`PackageChoice`): one of 3 starting
  packages for the base, each card showing its exact contents (see
  [base.md](base.md)); `chooseStartingPackage` starts the run with
  `newGame(seed, picks, package)` → `startingGroup()` renames them h1–h3 in
  pick order (a Helping hand survivor becomes h4) and only then rolls their
  relationships. The New game dialog and a first launch with no save both
  start this flow; `startNewGame(seed)` skips it (default group: first
  candidate each round; the first package on offer), mainly for tests.
- **Relationships:** 0–100 points, one-way (A → B), each starting at a
  random 0–29 (own random stream per direction). At the end of each
  turn, survivors in the same place (`placeOf`: the base, a group
  travelling together, or the same location) gain +1 towards each other,
  both ways, up to 100 (`bondTogether`, `src/sim/bonds.ts`). **Charm** speeds
  this up in both directions (`charmBonus`): every 20 points of Charm, in the
  one warming or the one warmed to, adds +1 to what they gain towards the
  other (also for the Mess Hall's meal bonus). **Intimidate** is the price of
  its Discipline (see [survival.md](survival.md)): every 10 points takes 1 off
  what the others gain towards that survivor (never below 0). Tiers
  (Distant, Acquaintance, Friend, Close Friend, Partners) are in
  `src/content/humans/relationships.ts`; read one with `relationshipTier()`.
  **Teamwork** (`teamwork()`, `src/sim/encounters/chances.ts`): on a visit,
  every relationship between group members adds its tier's `teamwork`
  (Distant 0 … Partners 4; a pair counts both ways) to the group fight score
  and flee target, and takes it off the alert chance. A **Mess Hall** (Dining
  Area level 2) adds +1 towards everyone else at the base each time a survivor
  eats or drinks there (`bondOverMeal`, see [base.md](base.md)).
- **Grief** (`src/sim/grief.ts`, numbers in `GRIEF_RULES`,
  `src/content/humans/relationships.ts`): when a survivor is lost (any death,
  turning and exile, or being put down), everyone who felt **Friend or
  better** towards them takes trauma and stress by that tier (`GRIEF_RULES.loss`:
  Friend +1/+1, Close Friend and Partners +2 trauma/+1 stress; putting
  down uses `INFECTION_RULES.putDown`, trauma only). Those at the same place
  (`placeOf`) feel all of it; those elsewhere `awayShare` (half), rounded
  down, straight away (so a Friend away feels nothing). It's applied in
  `removeSurvivor` (`deaths.ts`), before relationships to the lost are
  cleared, and capped at each stat's maximum. **No chains in one turn:**
  `removeDead` finds everyone dead before removing anyone, and
  `advanceInfections` runs after `removeDead`, so grief that brings someone
  to their stress or trauma limit kills them at the next turn's death check,
  leaving the player a turn to act. Grief from deaths in an attack (at the
  start of a turn) likewise waits for the next check.
- **Renaming** (cosmetic): `renameHuman()` (instant, `src/sim/rename.ts`) gives
  a survivor any free-text name (trimmed, 1–`HUMAN_RULES.maxNameLength` (30)
  characters, not another survivor's, ignoring capitals). It's stored as the
  whole `info.firstName` with an empty `lastName`, and `fullName()` trims, so
  always build a display name with `fullName()`, never `first + last`. Refused
  once the game is over. The survivor panel's pencil (`RenameSurvivor`) opens
  the form, like the base's.
- **Exile** (voluntary): `exileHuman()` (instant, `src/sim/exile.ts`) sends a
  survivor away for good, from the panel's **Exile** button after a confirm
  dialog (`exileGrief()` previews who will be shaken). Refused for the last
  survivor and once the game is over. It goes through `removeSurvivor` with
  the default loss table, so grief is **exactly as for a turning exile**:
  belongings stay where they were, they come off missions, jobs and
  relationships, the `fallen` cause is **"Exiled"** (`EXILE_CAUSE`, beside
  "Exiled after a bite") and the log reads "{name} was exiled from {place}."
  (`danger`).
- **Infection** (`Human.infection`, [infection.md](infection.md)): `null`, or a bite's countdown
  (`bittenAtTurn`, `incubation`, `site`, `cutAttempted`, `suppressedFor`, `suppressedTotal`). Stage and time
  left are derived (`src/sim/infection/clock.ts`). When it runs out the survivor is exiled (`removeSurvivor`).
- **Colour tags** (opt-in, cosmetic): `Human.colourTag` is one of the 20
  `COLOUR_TAGS` (`src/content/humans/colourTags.ts`) or null; every survivor
  starts untagged. `setColourTag()` (instant, `src/sim/colourTag.ts`) sets or
  clears it; several survivors may share a colour, and it is refused once
  the game is over. See [ui-layout.md](ui-layout.md) for where it shows.
- **Thumbnails** (opt-in, cosmetic): `Human.thumbnail` is a small picture (an
  32×32 PNG data URL, `THUMBNAIL_RULES` in `src/content/humans/thumbnails.ts`)
  or null. The UI shrinks a picture file the player chooses (`src/ui/thumbnail.ts`:
  middle square, scaled) and `setThumbnail()` (instant, `src/sim/thumbnail.ts`)
  gives it to a survivor and adds it to the game's shared library,
  `GameState.thumbnails` (saved with the game; up to 24, a full library drops the
  oldest picture nobody uses). Any survivor can reuse a library picture;
  clearing a survivor's picture keeps it in the library; `removeThumbnail()`
  deletes it from the library and from every survivor using it.

## Traits

Every survivor has two innate traits (a boon slot and a flaw slot), rolled at generation and never changed. See [traits.md](traits.md); `traitMod(human, key)` reads their live modifiers.
