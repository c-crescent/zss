/**
 * THE GUIDE ("How to play")
 *
 * What the player can look up from the header's ? button. Hand-edited: change
 * the text here, nothing else needs to change. Parts are tabs, in the order
 * below; each has sections, most useful first.
 *
 * - `points` is a plain list, `steps` a numbered one. **Bold** works in both.
 * - `catalogue` adds a list the game already has the words for (facilities,
 *   weather, ...), so a new facility shows up by itself.
 * - Take numbers from the rules (`${...}`) instead of typing them, so
 *   rebalancing can't leave the guide wrong.
 * - A turn is 6 hours; say "turn", since that's the button the player presses.
 */
import { BASE_RULES, FACILITY_EFFECTS } from './base';
import { COMBAT_RULES } from './combat';
import { EVENT_RULES } from './events';
import { INFECTION_RULES } from './infection';
import { LOCATION_RULES } from './locations';
import { MISSION_KINDS } from './missions';
import { ENDINGS, MILESTONES, WIN_DAY } from './narrative';
import { PROGRESSION_RULES } from './progression';
import { STORY_EVENT_RULES } from './storyEvents';
import { SURVIVAL_RULES } from './survival';

export type GuideCatalogue = 'facilities' | 'needs' | 'skills' | 'hordeTraits' | 'weather';

export interface GuideSection {
  title: string;
  points?: readonly string[];
  steps?: readonly string[];
  catalogue?: GuideCatalogue;
}

export interface GuidePart {
  id: string;
  /** The tab: short, so every tab fits on a phone. */
  label: string;
  sections: readonly GuideSection[];
}

const REST = SURVIVAL_RULES.restStaminaGain;
const BUSY = SURVIVAL_RULES.busyStaminaCost;
const LOW = SURVIVAL_RULES.lowStatThreshold;

export const GUIDE: readonly GuidePart[] = [
  {
    id: 'base',
    label: 'Base',
    sections: [
      {
        title: 'What the base is for',
        points: [
          'Survivors who aren’t out on a trip are at the base. It’s where they rest, build, cook, craft and train.',
          'Click the base’s tile to open it. It has three parts: **Rooms** (facilities), **Jobs** and **Storage**.',
          `It starts with room for ${BASE_RULES.startingSurvivorSlots} survivors, ${BASE_RULES.facilitySlots} facilities, ${BASE_RULES.storageCapacityKg} kg of items and ${BASE_RULES.startingParkingSpaces} vehicles.`,
          'If an attack breaks through, the base falls and the run is over.',
        ],
      },
      {
        title: 'Building',
        points: [
          'Facilities cost **materials**: Wood, Components, Machine Parts and Electronic Parts. They are paid when the work starts.',
          'Work only moves forward while **one builder** is assigned and at the base. A high Engineering skill makes it faster.',
          'Upgrades cost half the materials, and the facility keeps working meanwhile.',
          `Cancelling a build gives everything back. Demolishing a finished facility gives back ${BASE_RULES.demolishRefundShare * 100}%.`,
        ],
      },
      {
        title: 'Defending it',
        points: [
          'The base’s defence is its **Static Defence** plus the fight score of everyone at home.',
          'An attack wears down the Static Defence first, then the defenders’ weapons. Defenders without a weapon lose health.',
          `A **Generator** that’s running adds ${FACILITY_EFFECTS.generator.floodlightFight} with its floodlights, as long as someone is home.`,
          'Damage to the Static Defence stays until a builder **repairs** it with Wood and Components.',
        ],
      },
      {
        title: 'Jobs',
        points: [
          '**Cooking** (Kitchen) turns 1 or 2 foods into a meal. With 2, a good cook may make a better meal as well. It’s one meal a turn, and the cook can still do anything else.',
          '**Crafting** (Workshop) makes weapons, and the supplies that repair them, from Machine and Electronic Parts.',
          '**Training** (Training Area) earns experience quickly but is very tiring.',
          'Someone building, crafting or training can’t be sent out or rest until it’s done or you take them off it.',
        ],
      },
      { title: 'Every facility', catalogue: 'facilities' },
    ],
  },
  {
    id: 'survivors',
    label: 'Survivors',
    sections: [
      {
        title: 'Staying alive',
        points: [
          'Health, stamina, hunger and thirst are best **full**. Stress and trauma are best **empty**.',
          'A survivor dies when health, hunger or thirst reaches 0, or when stress or trauma is full.',
          `With a **Clinic**, someone at the base whose stress is full uses a healing medicine instead of dying. It eases ${FACILITY_EFFECTS.clinic.calmStressPerLevel} stress for each Clinic level.`,
          `Every turn costs ${SURVIVAL_RULES.hungerPerTurn} hunger and ${SURVIVAL_RULES.thirstPerTurn} thirst, so water runs out long before food does.`,
          `If health, stamina, hunger or thirst is under ${LOW} when a turn ends, they gain stress.`,
          `They eat and drink by themselves at ${SURVIVAL_RULES.eatAtOrBelow} or less, and use medicine under ${SURVIVAL_RULES.healBelow} health, if there is any to use.`,
        ],
      },
      { title: 'How to recover each need', catalogue: 'needs' },
      {
        title: 'Work and rest',
        points: [
          `Travelling, scouting and building cost ${BUSY} stamina a turn. Fighting costs ${BUSY * SURVIVAL_RULES.fightingStaminaMultiplier}.`,
          `**Rest** gives back ${REST} stamina a turn. An idle survivor recovers nothing, so give everyone something to do.`,
          '**Auto-Rest**, in the game menu, rests everyone idle each time you end the turn.',
          'Away from the base, a group can only rest where there are no zombies and nobody hostile.',
        ],
      },
      {
        title: 'Weapons and carrying',
        points: [
          'A survivor fights with their **equipped** weapon. Choose another weapon in their items to switch.',
          'Weapons wear out as they’re used. Whetstones repair melee weapons, Projectiles ranged ones and Ammo firearms.',
          'Strength sets how much they can carry. Someone carrying too much can’t travel, or flee from a fight.',
          'At the base, items can be moved between survivors and storage.',
        ],
      },
      {
        title: 'Getting better',
        points: [
          `Stamina spent on work, travel and fighting becomes experience. Every ${PROGRESSION_RULES.experiencePerLevel} is a level, worth ${PROGRESSION_RULES.skillPointsPerLevel} skill points to spend as you like.`,
          'Books and manuals each add 1 point to a skill.',
          'Every survivor has two **traits** for life, which help or hinder them in their own way.',
        ],
      },
      {
        title: 'Friends and grief',
        points: [
          'Survivors who spend time in the same place grow closer. Friends work better together on trips.',
          'When someone is lost, their friends gain trauma and stress.',
        ],
      },
      { title: 'Attributes and skills', catalogue: 'skills' },
    ],
  },
  {
    id: 'todo',
    label: 'What to do',
    sections: [
      {
        title: 'The aim',
        points: [
          'Keep your group alive for as long as you can. The run ends when nobody is left.',
          'Attacks keep getting stronger, so use the quiet first week to prepare.',
        ],
      },
      {
        title: 'Your first day',
        steps: [
          'Open the base and see what’s in storage. Share out weapons, food and water.',
          'Start a facility and give it a builder. A **Well** is a good first choice, because thirst is the first thing to kill.',
          '**Scout** a nearby location with one survivor to learn what’s there.',
          'Or **Visit** one with two or three. Bring water, food and a medicine.',
          'Rest anyone left over, then press **End turn**.',
        ],
      },
      {
        title: 'Winning',
        points: [
          `You win if anyone is still alive at dawn on **day ${WIN_DAY}**. If everyone dies before then, the run is lost.`,
          `Then you choose. **${ENDINGS.seats.label}** ends the run there. **${ENDINGS.stay.label}** plays on for as long as anyone is alive, and attacks keep getting stronger.`,
          `Part of the story is told every ${MILESTONES[0].day} days on the way there. **Story** in the game menu has all of it so far, to read again.`,
        ],
      },
      {
        title: 'Story events',
        points: [
          'On some mornings something happens at the base, and you choose what to do about it.',
          `An answer shows what it costs and does, or its chance of working. The chance comes from two skills together, and goes up to ${STORY_EVENT_RULES.maxChance}% at most. Whoever at the base is best at both does it.`,
          'Costs come from base storage, and effects are for everyone at the base.',
          'Some answers lead to another event days later. Now and then someone asks to join: open the base to welcome them or turn them away.',
          'One answer is always free. No answer kills anyone or starts an attack.',
        ],
      },
      {
        title: 'Finding out more',
        points: [
          'Most names, numbers and greyed-out buttons explain themselves: point at one with a mouse, or tap it on a touch screen.',
          'On a touch screen, hold a button that works to read about it without pressing it.',
          'On a touch screen, tapping an item a survivor carries opens its details, with a button to use it.',
        ],
      },
      {
        title: 'Every turn',
        steps: [
          'Check the cards for anyone low on health, stamina, hunger or thirst.',
          'Look at the base’s tile: it shows the most urgent news.',
          'If a group is at a location, take what you need and decide whether to stay.',
          'Make sure building work has a builder.',
          'Send out whoever is rested, and rest whoever isn’t.',
          'End the turn. The button says how many survivors are idle.',
        ],
      },
      {
        title: 'The first weeks',
        points: [
          `**Before day ${EVENT_RULES.horde.startDay}:** get water running and build the Static Defence. The first horde can come from that day on.`,
          `**Before day ${EVENT_RULES.raid.startDay}:** add food, better rest and a Watchtower. Raids can start then, and raiders take a base with nobody in it.`,
          '**After that:** keep raising and repairing the Static Defence, and keep enough fighters at home.',
        ],
      },
      {
        title: 'Common mistakes',
        points: [
          'Letting builders and trainees work until they’re exhausted. They don’t rest until you take them off the job.',
          'Sending a tired survivor on a long trip. They need stamina for the way home too.',
          'Filling bags so full that the group can’t run.',
          'Looting on after the alert chance gets high. You can leave at any time before the horde notices.',
        ],
      },
    ],
  },
  {
    id: 'exploring',
    label: 'Exploring',
    sections: [
      {
        title: 'Locations',
        points: [
          `There are always ${LOCATION_RULES.count} ordinary locations, ${LOCATION_RULES.distance.min} to ${LOCATION_RULES.distance.max} turns away on foot.`,
          `One is replaced once it’s empty, or after ${LOCATION_RULES.refreshAfterDays} days without a visit.`,
          'The more zombies a place has, the more there is to find.',
          'From the second week, an **Unknown Place** may appear: far away and well guarded, with a large store of one kind of item.',
        ],
      },
      {
        title: 'Scout or visit',
        points: [
          `**Scout:** ${MISSION_KINDS.scout.maxSurvivors} survivor goes, looks and comes back. You then know the zombies, the items and whether anyone is there.`,
          `**Visit:** up to ${MISSION_KINDS.visit.maxSurvivors} survivors go, and stay until you tell them to leave. Nobody can join them later.`,
          'Scouts bring nothing home, but a sharp-eyed one (Awareness) may find extra items for the next visit.',
        ],
      },
      {
        title: 'Taking things quietly',
        points: [
          'Each time you take something there is a chance the zombies notice. The **alert chance** is shown before you take it.',
          'Stealth, Luck and friendship in the group lower it. So do darkness, rain, storms and fog.',
          'Once they notice, the group can’t loot or leave: they must fight or flee.',
        ],
      },
      {
        title: 'Other survivors',
        points: [
          '**Friendly** survivors offer to join. **Neutral** ones can be asked once, using the group’s best Charm.',
          '**Hostile** ones block the way: nothing can be taken and the group can’t leave. Scare them off with Intimidate, or attack.',
          'A new member needs a free place at the base.',
        ],
      },
      {
        title: 'Vehicles',
        points: [
          'A vehicle halves travel time and saves a lot of stamina. One is enough for the group while its durability lasts.',
          'Every turn of driving wears it down. A **Gas Can** refuels it.',
          'Vehicles that don’t fit in the base’s parking are left behind.',
        ],
      },
    ],
  },
  {
    id: 'fighting',
    label: 'Fighting',
    sections: [
      {
        title: 'Fight or flee',
        points: [
          'A horde has a **threat** number. Each turn you fight, the group’s **fight score** comes off it. At 0 the horde is gone.',
          'Any threat left over is dealt to the group as damage.',
          '**Flee** uses the group’s Athletics and Luck. If it works they head home; if not, they have to fight that turn.',
          'The location’s window names anyone who could die if they fight.',
        ],
      },
      {
        title: 'Fight score',
        points: [
          'Each survivor adds their weapon’s damage and their skill with it. Without a weapon it’s Unarmed and Strength.',
          'Friends fighting together add a little more.',
          `In the **Dark**, fight scores are ${Math.round((1 - COMBAT_RULES.night.fightMultiplier) * 100)}% lower, but sneaking and fleeing are easier.`,
        ],
      },
      {
        title: 'Getting hurt',
        points: [
          'Reflexes and Luck may dodge a blow. Endurance softens it.',
          'Any damage also adds 1 trauma. Fighting bare-handed costs health as well.',
        ],
      },
      {
        title: 'Bites',
        points: [
          'Anyone the dead hurt may be **bitten**. A countdown then runs through three stages: Bitten, Feverish and Critical. At the end they are lost.',
          `**Antiseptic** can stop a fresh bite, but only in the first ${INFECTION_RULES.clean.windowTurns} turns.`,
          '**Antibiotics** pause the countdown. They don’t cure it.',
          '**Amputation** can end it before the Critical stage, at a lasting cost. It needs Bandages, and is only safe with a Clinic.',
          'A **Serum** cures it at any stage, and is very rare.',
        ],
      },
      { title: 'Kinds of horde', catalogue: 'hordeTraits' },
    ],
  },
  {
    id: 'world',
    label: 'Threats',
    sections: [
      {
        title: 'Time',
        points: [
          'Each turn is 6 hours. A day has four: Dawn, Noon, Dusk and Dark.',
          'Food spoils with time. Bottled water never does.',
        ],
      },
      {
        title: 'Attacks on the base',
        points: [
          `**Hordes** come about once every two weeks, from day ${EVENT_RULES.horde.startDay}. Each week makes them stronger.`,
          `**Raids** can come from day ${EVENT_RULES.raid.startDay}. Raiders are weaker than a horde.`,
          '**An empty base** falls to any raid, and to a horde unless its Static Defence stops all of it. Then the run is over, even for survivors who are away.',
          `A **Watchtower** shows most of them ${EVENT_RULES.warning.turnsAhead} turns ahead. Without one there is no warning.`,
        ],
      },
      {
        title: 'Caravans',
        points: [
          `A caravan visits about once every two weeks and stays for ${EVENT_RULES.caravan.stayDays} days. It makes **one deal**, then leaves.`,
          'Pay with any items worth at least as much as what you take. The best Barter skill at the base lowers the price.',
        ],
      },
      {
        title: 'Power',
        points: [
          `A **Generator** powers the base while it’s switched on. Each Gas Can lasts ${FACILITY_EFFECTS.generator.daysPerFuel} days.`,
          'Power keeps food in a Kitchen’s storage fresh, runs hot showers, floodlights and the radio tower, and keeps people safe in a cold snap.',
        ],
      },
      { title: 'Weather', catalogue: 'weather' },
    ],
  },
];
