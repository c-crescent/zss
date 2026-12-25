# What's new

New things and changes in each version of ZSS, newest first.

<!--
For developers: write for players, in plain words. State what changed, not
advice on how to play. Put changes under
"Unreleased" as they're made, then rename it to the new version when it's
bumped (see "Versioning" in CLAUDE.md). This file is shown in the game menu
(What's new), so keep to headings, short paragraphs and "- " lists.
-->

## 0.10.3-beta - 2026-12-26

### Changed

- The base starts with room for 150 kg of items instead of 1,000 kg, and each level of the **Storage Area** adds 50 kg instead of 200 kg. Items already stored in a run stay, even over the limit.
- **Generator:** while the power is on, floodlights add 50 to the base's defence against hordes and raids, as long as someone is home.
- **Clinic:** a survivor at the base whose stress is full uses a healing medicine instead of dying, if there is one. It eases 3 stress, or 6 with a level 2 Clinic.
- **Kitchen:** cooking no longer takes up the cook's turn. The base still cooks one meal a turn, and the cook can rest, work or leave on a trip as well.
- A horde that finds nobody at the base now takes it, and the run is over, unless the Static Defence stops all of the horde. Before, it only damaged the Static Defence and moved on. Raiders still take an empty base whatever its Static Defence.

## 0.10.2-beta - 2026-12-16

### Changed

- A trait's skill bonus no longer counts towards the skill maximum of 100: it goes on top, and leaves as much room for training as without it.

## 0.10.1-beta - 2026-12-16

### Added

- **Story events**: on some mornings between the parts of the story, something happens at the base and the player chooses what to do about it. Each answer shows what it costs, what it does, or its chance of working, which comes from two skills of one survivor. Which events come depends on the seed.
- Some answers are remembered: people from a story event can come back days later, and one of them may ask to join.
- Day 50 has two endings: **Take the seats** ends the run as a win, and **Stay** wins it and plays on. The victory screen tells the ending, with what became of the people from the story events.
- **Story** in the game menu also has the events so far, with what was chosen.

### Fixed

- On the narrowest phones, the lines of a story no longer cover each other.

### Changed

- A trait's tooltip gives its exact numbers.
- When a hostile survivor stops the group from looting or leaving, the messages say they can be attacked as well as scared off.

## 0.10.0-beta - 2026-12-16

### Added

- A run can be **won**: it is won if anyone is alive at dawn on day 50. A victory screen shows how the run went, and the run can be continued or a new one started.
- A part of the story is told at dawn every ten days, from day 10 to day 50.
- The game over screen and the copied summary say if the run was won before everyone died.
- **Story** in the game menu shows every part of the story told so far in a run, with buttons to go between them.
- Each part of the story has its own picture.
- Choosing survivors and supplies for a new run says what it takes to win.
- The day in the header is stamped once a run is won.
- The guide has a section on winning.

### Changed

- A run from an earlier version that is already past day 50 counts as won.

## 0.9.1-beta - 2026-12-16

### Added

- A **How to play** button beside the game menu opens a guide to the game, in six parts: the base, survivors, what to do, exploring, fighting and threats. It can also be opened while choosing survivors and supplies for a new run.
- A survivor's card names the weapon they have equipped, in the colour of its tier, and shows its durability.

### Changed

- A survivor's sheet has their heartbeat beside their name in a slim band along the top, with their level, XP, load and weapon in a strip under it.
- On a wide screen that sheet has three columns: attributes and skills on the left, condition and traits in the middle, and what they carry and who they know on the right. Each column scrolls by itself.
- On a wide screen the base's window gives most of its space to storage, with items two across. Jobs are above the rooms beside it, each side scrolls by itself, and the house is in a band along the top.
- In lists of who can do a job, a survivor with something else to do is marked (busy) or (resting) instead of with an asterisk, and one carrying too much to travel shows their load.
- On a touch screen, tapping an item a survivor carries opens its details, with a button to eat, use, equip or study it. With a mouse it is still one click.

### Fixed

- The Well's description says how often it really gives water: three turns out of four, and more when it rains or storms.
- Explanations can be read on phones and tablets. A tap on a trait, a number or a greyed-out button shows what it means or why it can't be used, and holding a button shows what it does without pressing it.

## 0.9.0-beta - 2026-12-16

### Added

- A **story pop-up** opens when a new run begins, before you choose your survivors and supplies.
- Every location, facility and weapon has its own drawing, and so do the big moments: a horde at the door, a stranger, a caravan, the graves.
- Each survivor has a **heartbeat** that quickens with stress, a bite, injuries or a fight, and slows while they rest.
- When a group faces a horde, the location's window names anyone who could die in the fight.

### Changed

- **A new look** for the whole game: an inked horror comic in black, bone and red, with new lettering.
- The locations, the base and the survivors are on screen together on phones too, upright or sideways. The Locations and Survivors tabs are gone.
- Scout and Visit run along the bottom of a location under the mouse; on a touch screen they are in its window. Its zombies, items and the time until it is replaced are in its window; a location with less than a day left says so on the board.
- The base is a tile beside the survivors that shows the most pressing news. Its window has three parts: rooms, jobs and storage.
- A survivor's load, stress, trauma and weapon durability are in their window instead of on their card. So are the buttons for a colour tag or a picture.
- The list of who can be sent shows each survivor's health and stamina.
- Long lists always show their scrollbar, and an arrow where there is more to see.
- The game's name is in the middle of the header.
- **End turn** is always red, and shows how many survivors are idle.

## 0.8.1-beta - 2026-12-09

### Changed

- Repairing the Static Defence is much cheaper and uses only Wood and Components: 100 points cost 3 of each, and no Machine or Electronic Parts. A repair that runs out of materials now stops by itself, with a message, instead of staying in the build queue and holding up other projects.
- Crafting at the Workshop now uses only Machine and Electronic Parts, so it no longer takes the Wood and Components that building and repairs need. Weapons and supplies cost fewer parts than before.
- The Parking Area is gone: the Storage Area now also gives room for 2 more vehicles with each level. Existing runs keep what they had: a built Parking Area becomes Storage Area levels, and one still being built is cancelled with its materials returned. The Warehouse Package starts with a Storage Area only.
- The radio tower brings a survivor on 3 turns in 100 instead of 5.
- The Clinic now heals survivors who rest at the base: 3 health on each rest, and from level 2 it also eases 1 trauma.
- The Kitchen now eases stress without anyone cooking: any food eaten at the base eases 1 stress per Kitchen level. It also keeps stored food from spoiling at level 1 (the power must be on), where it used to need level 2.
- The Dining Area now raises the stress that meals ease by 20% (rounded up) as well as the stamina they restore.

## 0.8.0-beta - 2026-12-09

### Saves

- Runs now carry over to new versions of the game, instead of a new game starting after an update. Saves from 0.7.3-beta onward are kept.
- When a run is carried over, a message says so, and that new runs may start a little differently.
- If a save is from a version too old to carry over, the message says so, and the old save can still be downloaded.
- Exported run reports say whether the run was carried over from an older version, and from which one.

## 0.7.7-beta - 2026-12-09

### Changed

- Starting packages are better matched, so none is clearly the best or worst pick, and each is now built around what it is about. The Scout Package brings two cars, six Gas Cans, eight foods and three weapons. The Wilderness Package adds repair supplies, eight medicines and three field guides. The Chef Package adds a Dining Area and 17 ready meals. The Lab Site Package brings a Clinic and ten Gas Cans for its Generator. The Salt of the Earth Package brings 25 Water Bottles. The Fortress Package now has Static Defence at level 1 and four weapons, and the Green Thumb and Salt of the Earth packages start with their Garden and Well at level 2. The Warehouse and Visionary packages keep their large piles of construction materials.

### Fixed

- The list for assigning a builder to a project already under way now shows the time each survivor would need to finish it, not the time for the whole project.

## 0.7.6-beta - 2026-12-08

### Fixed

- Weapons no longer wear faster the more people fight. A fight away from the base now wears weapons only by the damage the horde could actually take, shared between the group by how much each one contributed, instead of every survivor's weapon losing their full score. Bare-handed fighters lose health by the same share.

## 0.7.5-beta - 2026-12-05

### Fixed

- Picking a survivor for a scout or visit no longer opens the location window as well.

### Changed

- A **Restore all** button at the right of Statistics in a survivor's panel fills health, hunger and thirst in one click, each the same way as clicking it on its own.
- Clicking health on a survivor's card or in their panel now uses medicine until they are fully healed, picking so as to waste as little as possible, the same way hunger and thirst do with food.
- Take all similar takes everything of the same kind (all the food, all the medicine, and so on) and is always offered at a location. Where zombies are still around, each stack taken risks alerting the horde just like taking it by hand, and taking stops once the horde is alerted.
- The base card now has a Base heading above it, like the survivor and location lists.
- Base and location cards open their window when clicked anywhere on them; the Open base and Open location buttons are gone. A location nobody is visiting opens an overview of what's known about it. A horde alert still shows on the location card as a message.

## 0.7.4-beta - 2026-12-05

### Changed

- Built facilities are listed one per row in the base panel, and the ↑ button now reads Upgrade. The Build a facility window also has an Upgrade button on built facilities that can go up a level.
- The Store items menu stays open after you pick a category, so you can store several in a row.

### Added

- Hovering a survivor's health, stamina, hunger, thirst, stress or trauma now also says how to recover it.
- The survivor list's quick view shows an encumbrance bar for each survivor.
- The location panel shows how much each survivor in your group is carrying against what they can carry, and the weight of each item stack they hold.
- A banner drops in from the top for a few seconds when a turn ends, showing the new day and time.
- Arrows beside a survivor's detail panel, and the left and right arrow keys, step to the previous or next survivor.

## 0.7.3-beta - 2026-12-04

### Changed

- The Well now gives water three turns out of four, a quarter less than before. While it rains or storms it also collects an extra Water Bottle every turn, so bad weather keeps the base in water.

## 0.7.2-beta - 2026-12-04

### Added

- Three new kinds of weather join Rain and Heat, and the same kind never comes twice in a row.
- **Cold snap:** everyone gets hungrier, the Garden stops growing, the Generator burns more fuel, stored food keeps and the dead are slower to flee from. A base without power suffers badly: resting restores half the stamina, survivors there gain stress every other turn (unless the base has a Sleeping Area), and the tired lose 1 health a turn.
- **Storm:** a short spell that covers every sound. The base loses power, the radio tower gets no calls, vehicles wear faster, and lightning may strike survivors away from the base.
- **Fog:** a long spell that makes sneaking and fleeing easier. Vehicles can't be driven, the Watchtower sees only 2 turns ahead and scouts notice half as much.

### Changed

- Rain covers noise, so a horde is less likely to be alerted, and a Well collects an extra Water Bottle.
- Heat makes food spoil faster, halves what the Garden gives and makes rest restore less stamina.

## 0.7.1-beta - 2026-12-04

### Added

- You can exile a survivor from their panel, after a confirm prompt. They leave the group for good and their belongings stay where they are. Those close to them grieve as for any loss. The last survivor can't be exiled.

### Changed

- Hordes close in less sharply in the late game. After the quieter middle weeks they still grow stronger every week, but more gently, so a well-defended base can hold out further into the endgame before a horde or raid finally breaks through.

## 0.7.0-beta - 2026-12-04

### Added

- Raids now come from ten kinds of raiders: Bandits, Looters, Marauders, Snipers, Arsonists, Ambushers, Night raiders, Fanatics, Mercenaries and Bikers. Each has its own strength and trick, and the Watchtower shows which are coming (except Ambushers, who come unseen). Looters steal from storage, Snipers shoot over the wall, Arsonists burn the Static Defence, and so on.
- You can attack a hostile survivor instead of trying to scare them off. The fight starts at once, and everyone in the group takes 1 stress and 1 trauma.

### Changed

- Raids start 25% stronger than before.
- Item weights were reviewed against real life. Handguns are lighter too: the Compact Pistol and Flare Gun (0.5 kg), Service Pistol (0.7 kg), Pistol (0.8 kg), Revolver (0.9 kg), Magnum Revolver (1.3 kg) and 1st Amendment (2 kg). The Crowbar (now 1.5 kg) and Tire Iron (0.9 kg) are lighter. The Watermelon (5 kg), Bag of Oranges (1.5 kg) and Potatoes (1 kg) are heavier, and the Military Ration is lighter (0.5 kg).
- Resting no longer eases stress by itself, or when stamina goes over its limit. A resting survivor at the base still eases 1 stress with a level 2 Sleeping Area and 1 with a Latrine & Showers. Resting still restores stamina. Homebody and Restless now change how much stamina a rest at the base restores, by 5.
- The Garden grows much less: level 1 now feeds about 2 survivors, level 2 about 5 and level 3 about 8, instead of a vegetable a turn for every level.
- Hostile survivors are harder to scare off the higher their level. When the attempt fails they now attack instead of drawing a bigger horde: you have to beat them or flee, and beating them makes them drop everything they carry.
- Survivors you meet at locations and at the radio now come with levels, more of them as the weeks go by (level 1 to 2 in week 1, 1 to 3 in week 2, 2 to 3 in week 3, and so on), with their skill points already spent.
- Locations hold more loot the more dangerous they are: a location with no zombies holds far less than one overrun by a horde. Across the map the average is about the same.
- Gas Cans turn up about twice as often in locations. Other supplies and skill items turn up at about the same rate as before.
- Survivors you have ordered to rest are now marked with an asterisk in every survivor picker and listed after the free ones, like survivors who are busy. Picking one cancels their rest.

## 0.6.2-beta - 2026-12-03

### Changed

- Repairing the Static Defence uses a quarter less Wood. The Repair tooltip shows what a full turn of repair costs.
- Locations no longer all change at the start of each week. Each has its own timer: a location nobody goes to for 3 days is replaced by a new one, and an empty location (no items and no survivors) is replaced once the group is home from it. The map always keeps one location of every distance and every horde size.
- A hostile survivor at a location now stops your group from taking anything there or leaving until they are scared off.
- Experience, stats, durability, skills, relationships and chances are shown as whole numbers.

## 0.6.1-beta - 2026-12-03

### Changed

- **Barter brings rare goods:** the best barterer at the base draws more out of a caravan: for every 20 points of Barter, one extra rare item (a strong weapon, or a Serum from Barter 40), up to three.
- **Intimidate keeps order:** at the base, survivors are sometimes spared the stress of low needs, more often the more intimidating the others are. The price: others warm to an intimidating survivor more slowly.
- **Charm brings people together:** a charming survivor warms to others faster, and others warm to them faster. Every 20 points of Charm adds 1 to the bond gained each turn.

## 0.6.0-beta - 2026-12-03

### Changed

- **Hordes are no longer all alike:** a horde, at a location or attacking the base, can now stand out. There are ten kinds: runners, brutes, screamers, plague carriers, night stalkers, armoured, swarmers, lurkers, weather-bound and (at the base only) sieges that come in waves. Each changes how a fight, a flight, a sneak or a defence goes. A location's traits show once it is scouted, and the Watchtower shows an attack's, apart from lurkers, which come with no warning.

## 0.5.0-beta - 2026-12-03

### New

- **Three more upgrades:** the Workshop, Dining Area and Generator now have a second level. The **Forge** (Workshop, needs a Generator) makes every craft a turn quicker and supplies 50% more plentiful. The **Mess Hall** (Dining Area) brings survivors closer: whenever someone eats or drinks at the base, they grow a little fonder of everyone else there, which helps them fight together but makes a loss hurt more. The **efficient engine** (Generator) makes each Gas Can last 3 days instead of 2.

### Changed

- **Cheaper Wood-heavy buildings:** Static Defence, Watchtower, Sleeping Area, Parking Area and Dining Area need a little less Wood to build.
- **A breather in the middle weeks:** horde attacks on the base are a little weaker in weeks 3 to 5, after that they grow faster than before.

## 0.4.1-beta - 2026-12-03

### Changed

- **Raids are more frequent:** from day 15 a raid now comes about every two weeks on average, instead of about every three and a half. It is still random, so some stretches are quiet and others have two close together.
- **Weapon repair supplies are easier to find:** Whetstones, Projectiles and Ammo turn up about 30% more often.
- **Weapon damage rebalanced:** early weapons hit harder, and each tier now adds more than the one before it, so the climb to the best weapons is steeper. Tier 4 weapons hit about 20% harder on average, and unique weapons were raised to stay on top. Weapon prices rose with their damage, so trade values are higher.
- **Safer saves:** the game keeps a backup of your save, refreshed every ten minutes. If your save can't be read (for example after an update), it is no longer thrown away silently: the backup is loaded if there is one, you're told what happened, and the unreadable save can be downloaded.
- **Stronger repair supplies:** Whetstones, Projectiles and Ammo now restore twice as much durability, enough to fully mend most weapons in two uses.
- **Steeper late game:** horde sizes at locations now grow faster week by week, horde attacks on the base grow faster, and raids get much stronger every week after week 4.

- **Bigger hordes are harder to sneak past:** the chance of alerting a horde can no longer drop to nothing at a location with zombies. The more zombies there are, the higher the lowest it can go, from 2% for a few up to 20% for an overwhelming horde. Cleared locations stay silent.

## 0.4.0-beta - 2026-12-03

### New

- **Traits:** every survivor now has two innate traits, one that helps and one
  that costs (some do both). They are fixed for life and shown on the survivor
  panel and on recruits before you choose. Traits change things like health,
  stamina, hunger, thirst, stress, fighting, fleeing, bites and fever, how
  fast they learn, build, craft and repair, how others feel about them, and
  how hard grief hits.
- **Take all similar / Move all similar / Give all similar:** the item pop-ups
  have a button to move every stack of that item at once. At the base it's
  always there. On a visit it appears when nothing can alert the horde (none
  there, cleared out, or no chance of being heard).

## 0.3.0-beta - 2026-12-03

The game is now in beta.

### New

- **Grief:** when a survivor dies, is exiled or is put down, everyone who was
  a Friend or closer to them gains trauma, and, except when someone is put
  down, stress. Those somewhere else at
  the time feel half as much. Someone pushed to their limit by grief holds on
  until the next turn.
- **Latrine & Showers** can now be built. Survivors resting at the base ease
  1 more stress, and the Garden gives its first harvest 2 days sooner.
  - At level 2 (needs a Generator, and works while the power is on), survivors
    resting at the base take a hot shower that eases 1 trauma, at most once
    every 2 days each. Each shower uses a Water Bottle from base storage.
- **Survivor cards** show the equipped weapon and its durability, or
  "Bare-handed".
- A survivor's **Resting** status now has its own colour, different from Idle.
- Hovering a revealed **zombie density** shows the strength of its horde.

### Changed

- **Eat or drink until full** wastes less. For thirst, survivors drink before
  eating salad vegetables, and the other way round for hunger. They pick items
  that fit what's missing, and stop a few points short instead of opening an
  item that would mostly go to waste.
- Survivors can have many more names, including hyphenated first and last
  names. The same seed now gives survivors different names than before.

## 0.2.2 - 2026-12-03

### New

- **Eat or drink until full in one click:** clicking a survivor's hunger or
  thirst, on their card or in their details, uses up their food (and the
  base's, when they're home) until that need is full, the food closest to
  spoiling first.

### Changes

- **Facility descriptions** now cover everything each facility does: the
  Clinic's help with bites and amputations, how far the Watchtower sees,
  meals' stamina and stress relief from the Kitchen and Dining Area, the
  Generator's switch, and what repairing Static Defence uses.

- **Wilderness Package** now gives 6 weapons, 6 medicines and 6 foods, up
  from 3 of each.
- **Vehicles are worth half as much** when trading with caravans, both to buy
  and to sell.
- **The Pontique Firebolt (muscle car)** is now the cheapest car, priced for how
  little it can drive before it needs fuel.

## 0.2.1 - 2026-12-03

### Changes

- **Bites are more common, especially early on.** A wound from a bigger horde
  is more likely to become a bite than before, and a wound from fighting
  bare-handed more likely still.

## 0.2.0 - 2026-12-03

The first numbered version. This sums up the game as it stood.

### New

- **Infection.** A wound from the dead can turn into a bite. A bitten survivor
  has a few days before they turn, and you can clean the wound, slow it with
  Antibiotics, cut it out, cure it with a rare Serum, or put them down.
- **Demolition.** Tear down a facility you no longer want. It takes as long as
  building it did, and you get back half of everything it cost, upgrades
  included.
- **Better meals.** Fine and Excellent Meals now restore stamina and ease
  stress, and all meals keep for 4 days.
- **Legendary weapons and special locations,** with weapon tiers, skill books
  and smarter loot.
- **A full base to build:** levels and upgrades, the Static Defence, a
  Generator, Kitchen, Workshop, Training Area, Clinic, radio tower, and parking
  and storage.
- **Weather, caravans, horde attacks and raids.** Caravans make one deal, then
  move on.
- **Export logs** (in this menu) saves a file of your run, including what
  happened and what you did, so you can send it in for review.

### Changes

- The Workshop makes more supplies per craft: 4 Whetstones or Projectiles, or 6
  Ammo.
- The first horde attack waits until the second week.
- When picking a trainee, you can see each survivor's level and experience.
- Meals sell for a little less to caravans.

### Good to know

- Saves from before this version can't be loaded. A new run starts instead.
