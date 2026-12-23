# Traits

Innate survivor modifiers, rolled once and kept for life. The 89 traits, with their kinds, rarities, numbers and exclusions, are in `src/content/humans/traits.ts` (`TRAITS`); this doc has the design and how traits fit the other rules.

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md), which holds
the architecture and coding rules.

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

## Content shape (`src/content/humans/traits.ts`)

`TraitDef`: `attributes` are baked in at generation; `skills` and `mods` are live.

Content tests: every key is real; `excludes` is symmetric; `mixed` has at
least one positive and one negative number; `boon`/`flaw` have only one sign;
89 entries exist; no trait's attribute change takes a _typical_ survivor
out of range.

## Modifiers

`mods` keys are listed in `TRAIT_MODS`. Each is read through one sim helper,
`traitMod(human, key)`, where its rule applies: search for the key to find it. What a
key means in words is in `src/ui/traitText.ts`, which the compiler keeps complete.
Skill bonuses are in `skills`, read by `traitSkill()`.

## How it fits the rules

- **Skills.** `skillValue()` is the single raw read, and `effectiveSkill()`
  (`humans/weapons.ts`) adds an equipped weapon's `skillBonus` on top. Trait
  skill bonuses go **inside `skillValue()`**, so max formulas, the bite roll,
  medicine and clean chance all honour them, and the weapon bonus still stacks
  after. The cap stays 100 for attribute, training and weapon together; a
  trait's bonus doesn't count towards it and goes on top (so 110 is possible), while
  a trait's penalty counts before it.
- **Rest has layers.** Base gain 15, then Sleeping Area ×2 (and ×1.2 at level
  2), then a fever halves it. Heavy Sleeper's +5 goes in the base gain, so the
  facility multiplies it too; a fever's halving still applies last.
- **Attributes move after creation.** The Training Area (level 2) can raise an
  attribute, and an amputation lowers one. Baked trait attributes (Athletic,
  Bookworm, Scatterbrained, Lucky, Jinxed) are only the starting point, so
  they can change later and the trait text says "starts with". The live mods
  never change.
- **Grief is computed on the grieving side.** `griefFor` loops over the
  others, so `griefPercent` reads the one who grieves (Thick-Skinned,
  Sentimental, Loner, Social Butterfly), not the one lost.
- **Luck** is an attribute used flat in many rolls, and some Unique weapons add
  to it (`effectiveLuck`). Lucky and Jinxed bake into the attribute.
- **Weapons have layers too.** Damage is the weapon's base through
  `damageAt` (day and trauma and age factors), plus the weapon-type skill; a
  fight then wears the weapon by the fight score. Damage traits go inside
  `damageAt`, fight-score traits in `baseFightScore`, and wear traits where
  durability is taken off, so the working shown on the card stays honest.
  Bare-handed fighting costs health, not durability, and adds close-quarters
  bite chance, so Bare Knuckle pairs naturally with Keeps Distance and
  against Pacifist. A Unique weapon's effects each have their own read site,
  so Chosen One touches five of them.

## What is not covered

- **Base-defence wear.** Wear traits (Careful, Rough Hands and the like) only
  change weapon wear in fights away; per-hit wear at the base is a flat 1.

## UI

- Traits are chips (`TraitTags`: boon green, flaw red, mixed amber) on the
  survivor panel, recruit panel, package choice, NPC section and radio offer.
- A chip's tooltip gives the kind, the description and the **exact numbers**, a
  line for each change (`traitEffects`, `src/ui/traitText.ts`). The wording is
  kept there per modifier, so a new `TraitMod` needs a line (the compiler asks).
- That is the only place for the numbers. Cards and list rows don't show
  traits, and formula tooltips keep one combined "+ traits" term.
- Labels live in `src/ui/labels.ts`. Nothing is hidden from the player.
