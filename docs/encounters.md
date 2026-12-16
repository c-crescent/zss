# Encounters

Looting, horde fights and other survivors met on visits.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules. Keep this file up to date when the system
changes.

- **Looting and hordes** (`src/sim/encounters/`; numbers in
  `src/content/combat.ts` and the zombie tiers' `tier` / `stealthChance`):
  `dropAllOf()` (instant, no alert roll) moves every stack of one item when the visit is quiet (`visitIsQuiet`: alert chance 0%); `lootAllOf()` ("Take all similar", always offered while looting is allowed) takes every stack of the same category as the item (all the food, all the medicine, ...): no roll on a quiet visit, otherwise one alert roll per stack taken, as if Take had been pressed on each, stopping at the first alert; `lootStack()` (instant) moves items to a survivor on site, then rolls a
  d100 against `alertChance()` = max(tier `minAlertChance`, (100% − tier stealth chance) − average
  Stealth − teamwork − luck − dark). A bigger horde has a higher floor (Few 2% up to Overwhelming 20%), so stealth alone can't make a big site silent. On an alert, `Mission.encounter = { threat: 50 × tier }`; looting
  and leaving are blocked. Each turn the player picks a `Tactic` per mission
  (store `tactics`, passed to `resolveTurn(state, orders, tactics)`; default
  fight). `resolveEncounters()` (turn phase): flee = d100 below
  `fleeTarget()` (average Athletics; Reflexes is for dodging only)
  escapes home; otherwise fight: threat −= `partyFightScore()` (each
  survivor's equipped weapon: damage + its skill, or bare hands = Unarmed +
  Strength with none equipped). Fighting wears weapons only by the damage the horde could absorb
  (`min(threat, group score)`), shared out by each fighter's part of the group's
  score (rounded up, so no group wears more than its score; a lone fighter or a
  horde stronger than the group wears the full score, as before); one with less left still hits at full strength, then breaks
  (0) and the next usable weapon is equipped (`wearWeapons`). Fighting
  bare-handed costs that same share in health instead, never below 1;
  already at 1, it kills them (their blows still count); at 0 the horde is wiped
  out (zombies → none). Leftover threat is split evenly as damage: d100
  below `dodgeTarget()` (own Reflexes + own Luck) avoids it, Endurance reduces it, any damage adds 1 trauma.
  The location's sheet names anyone who **could die** if the group fights this turn (`mightDie()`:
  the blow they'd take without dodging, `blowDamage()`, after the cost of fighting bare-handed, is all the health they have).
  **Bites:** anyone who lost health in the fight (bare-handed cost and damage together) gets one bite roll
  afterwards (`rollBite`, [infection.md](infection.md)), using the horde's threat from before the fight.
  **Luck:** every survivor-driven roll adds Luck flat. The group's checks
  (alert chance, flee target, persuading and intimidating an NPC) add the
  average Luck of everyone there (`groupLuck`); personal rolls (a dodge, a
  cook's meal) add the survivor's own Luck. (Not Luck-based: the world's
  own rolls, such as event schedules, loot and caravan stock.) All rolls use the turn stream (`GameState.rng`), so they're repeatable.
- **Horde traits** (`src/content/locations/hordeTraits.ts`: `HORDE_TRAITS` and the numbers in
  `HORDE_TRAIT_RULES`; rules in `src/sim/encounters/horde.ts`): what sets one horde apart from
  another of its size. A horde at a location rolls 0 to 2 of them when the location is made
  (`Location.hidden.traits`, from its own stream `hordeTraits/loc/<id>`, so nothing else about the
  location moves; chance by zombie tier: Few 20% up to Overwhelming 70%, a second trait 30% of the
  time, never two of a kind, never Siege); they show on the location once scouted
  (`HordeTraitChips`) and go when the horde is wiped out. The formulas take an optional `Foe`
  (`{ traits, weather, base? }`, `foeAt(state, location)`), so the numbers on screen match the
  rolls. The ten (each also has an effect on the base, see [events.md](events.md)):
  **Runners** (flee target −25); **Brutes** (weapon wear ×2); **Screamers** (each fight turn a
  chance of +50 threat, 30% less 1 per average Stealth, at least 5%); **Plague carriers** (bite
  chance ×1.5, the infection itself normal: `Wound.plague`); **Night stalkers** (the dark's alert bonus becomes a
  penalty, and fight scores ×0.9 more at night); **Armoured** (bare hands do 0, a weapon under 20
  damage does half); **Swarmers** (Endurance counts half, dodge target −20); **Lurkers** (the alert
  chance never drops under 20% less 1 per 4 average Awareness, min 5%, so the site is never
  "quiet"); **Weather-bound** (flee target +15 in rain, fight scores ×0.9 in a heat wave); and
  **Siege**, only at the base. Armour, night stalkers and weather-bound change `fightScore`; the
  weapon wear, swarmers and screamers rules are in `combat.ts`.
- **Sickness** (`fightScore`, [infection.md](infection.md)): after the dark rule, a Feverish survivor's
  fight score is ×0.75 (rounded) and a Critical one's is 0, so they add nothing to a fight or to the base's
  defence. A Critical survivor can't be sent on a mission (`canAssign`), but a group already out keeps them.
- **Dark** (the `night` time slot; `COMBAT_RULES.night`, `isNight(turn)` in `chances.ts`): in the
  night time slot (`getClock(turnsElapsed).slot`) it is easier to sneak and
  flee but harder to fight. The alert chance is 10 percentage points lower
  (`stealthBonus`), the flee target 10 higher (`fleeBonus`, so 10 points more
  chance), and every survivor's fight score is multiplied by 0.9 and rounded
  (`fightMultiplier`; the group's score sums the rounded scores, teamwork is
  unchanged). The turn used is the one being resolved (`draft.turnsElapsed`
  in a turn; the current `turnsElapsed` for looting and for the numbers on
  screen), so `fightScore`, `partyFightScore`, `fleeTarget` and `alertChance`
  all take `turn`. It applies everywhere a fight score is used: encounters,
  weapon wear and bare-handed health cost (they follow the score), the base's
  fortification (`totalFortification`) and horde attacks and raids on the
  base. The Worked formulas show "dark" when it applies, and the horde panel
  says so.
- **Other survivors** (`src/sim/encounters/recruitNpc.ts`; numbers in
  `NPC_RULES`, `src/content/locations/npcs.ts`): a location's `npc` shows in
  the location panel during a visit. NPCs are rolled with `generateHuman`,
  so they carry their own starting items, with food dated from the week the
  location appears (`turn` argument). A friendly one offers to join
  (`acceptNpc`, or `declineNpc`); a neutral one can be asked once
  (`persuadeNpc`: d100 on the turn stream below `persuadeChance()` = the
  group's best Charm + its average Luck, at most 100). Hostile ones never
  join, but can be scared off (`intimidateNpc`: d100 below
  `intimidateChance()` = best Intimidate + average Luck, divided by
  1 + `intimidateLevelPenalty` (0.25) × (their level − 1), so a level 5
  hostile halves it). While a hostile
  one is there, nothing can be looted (`lootBlock`, used by `canLoot` and
  the Take button) and the group can't leave (`canLeave`).
  On a good roll they leave quietly (with their things). On a failed one
  **they attack**: the visit gets an encounter marked `hostile` whose threat is
  their own fight score times `hostileThreatMultiplier` (2), and they stay.
  The group can also skip the scare and **attack on purpose** (`attackNpc`,
  the Attack button): the same fight starts at once, and everyone in the
  visiting group takes `attackStress` +1 stress and `attackTrauma` +1 trauma
  (up to their maximums).
  It resolves like a horde fight (`resolveEncounters`: fight or flee each
  turn, the leftover threat dealt as damage with dodge and Endurance), except
  there are no horde traits (`encounterFoe`), the zombie tier is left alone
  and nobody is bitten (only the dead infect). Beating them (threat down
  to 0) removes them and **drops everything they carry** into the location's
  items, to loot as usual (`defeatHostile`). Fleeing leaves them at the
  location, still blocking it. Turned down or refused
  sets `Npc.declined` (no more offers). Joining (`canRecruitNpc`: not during
  an alert, and only with a free base survivor slot) adds them to
  `GameState.humans` and the visit's `humanIds` (no party-size cap; they
  travel home with the group), keeping their id (`npc-<location>`) and
  inventory, and rolls relationships both ways (`relationships/<a>/<b>`
  streams). Joining also builds bonds, both ways, up to 100 and on top of the
  starting ones: +5 (`NPC_RULES.partyRelationshipBonus`) with everyone in the
  visiting group (not survivors who stayed home), and +20
  (`persuadeRelationshipBonus`) instead with whoever's Charm won a neutral
  survivor over (the group's best; the first on a tie).
  (Survivors can also come to the base by answering a radio tower's call:
  see Radio tower in [base.md](base.md).)
