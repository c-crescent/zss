/**
 * STORY EVENTS
 *
 * Short scenes between the milestones (narrative.ts) where the player makes a
 * choice (design: docs/story-events.md). This file is hand-edited: rewrite any
 * text, or change what a choice costs and does.
 *
 * Writing one:
 *   - `paragraphs`: exactly two, and an outcome's `text`: about 100 characters
 *     each, or they cover each other on a small phone. A choice's `label` is
 *     two to five words.
 *   - `{name}` in a label or outcome is the survivor who does it: the best
 *     at the choice's two skills together at the base. Only for choices with a `check`.
 *   - It shows whatever state the run is in. Don't write about things that may
 *     not have happened (a follow-up, with `after`, knows one earlier answer). If it needs two people, say so in `needs.atBase`.
 *   - At least one choice must be free and certain (no `cost`, no `check`), so
 *     there is always a way on (a test checks).
 *   - Nothing here kills anyone or starts an attack: keep the stakes small.
 *
 * An effect is always for everyone at the base. To add an event, add an entry
 * and bump SAVE_VERSION with a no-op `format` step. The keys (of events and
 * choices) are the ids used in saves: never rename or remove one.
 */
import type { SkillId } from './humans';
import type { ItemId } from './items';

/** Which picture an event shows (src/ui/art/storyScenes.tsx). */
export type StorySceneId =
  'gate' | 'family' | 'box' | 'radio' | 'street' | 'smoke' | 'truck' | 'inside' | 'leaflet';

/** What an outcome changes. Everything is optional: some only tell a story. */
export interface StoryEffects {
  /** Items put in base storage (as many as fit). */
  items?: Partial<Record<ItemId, number>>;
  /** Stress for everyone at the base: never to their maximum. */
  stress?: number;
  /** Relationship points between everyone at the base. */
  bond?: number;
  /** Static Defence points: never below 1, never over its maximum. */
  defence?: number;
  /** True: a location nobody has scouted is scouted, for free. */
  reveal?: true;
  /** True: a survivor waits at the gate, to be welcomed or turned away like one the radio tower brings. */
  recruit?: true;
}

export interface StoryOutcome {
  text: string;
  effects?: StoryEffects;
}

export interface StoryChoiceDef {
  label: string;
  /** Items it takes from base storage. Without them it can't be chosen. */
  cost?: Partial<Record<ItemId, number>>;
  /**
   * A gamble, on two skills: `base` + the average of both, in percent (at most
   * STORY_EVENT_RULES.maxChance), for the survivor at the base who is best at
   * them together. Put at least one skill in each that the rest of the game
   * uses little (a test checks).
   */
  check?: { skills: readonly [SkillId, SkillId]; base: number };
  /** What happens (with a `check`: when it works). */
  outcome: StoryOutcome;
  /** With a `check`: what happens when it doesn't work. */
  failure?: StoryOutcome;
}

export interface StoryEventDef {
  title: string;
  paragraphs: readonly [string, string];
  scene: StorySceneId;
  /** The first and last day it can come. */
  days: { from: number; to: number };
  /** How likely it is to be the one that comes (only the ratios matter). */
  weight: number;
  needs?: {
    /** Survivors at the base (at least 1 is always needed). */
    atBase?: number;
    /** Static Defence points. */
    defence?: number;
  };
  /**
   * A follow-up: it comes only once `event` was answered with one of `answers`
   * (choice ids; a gamble counts only if it worked), at least `days` days
   * later, and goes before every other event. Its text may lean on that answer.
   */
  after?: { event: string; answers: readonly string[]; days: number };
  choices: Readonly<Record<string, StoryChoiceDef>>;
}

export const STORY_EVENT_RULES = {
  /**
   * When events come: at most one in each of these stretches of days, at dawn
   * on a day the seed picks. If that dawn won't do (an attack, nobody home),
   * it waits for the next, until the stretch is over. Keep them off the
   * milestones' days.
   */
  slots: [
    { from: 4, to: 8 },
    { from: 12, to: 14 },
    { from: 16, to: 18 },
    { from: 22, to: 24 },
    { from: 26, to: 28 },
    { from: 32, to: 34 },
    { from: 36, to: 38 },
    { from: 42, to: 44 },
    { from: 46, to: 48 },
  ],
  /** The best a gamble's chance can be, in percent. */
  maxChance: 95,
  /** Skills with little to do elsewhere: every gamble uses at least one. */
  underusedSkills: [
    'athletics',
    'reflexes',
    'unarmed',
    'awareness',
    'cooking',
    'barter',
    'endurance',
  ],
} as const satisfies {
  slots: readonly { from: number; to: number }[];
  maxChance: number;
  underusedSkills: readonly SkillId[];
};

export const STORY_EVENTS = {
  knock: {
    title: 'The knock',
    paragraphs: [
      'Somebody knocked at the gate in the night. Three knocks, then a voice, asking for water.',
      'It didn’t ask to come in. It said so twice.',
    ],
    scene: 'gate',
    days: { from: 4, to: 29 },
    weight: 3,
    choices: {
      water: {
        label: 'Leave them water',
        cost: { waterBottle: 2 },
        outcome: {
          text: 'The bottles were gone by first light. In their place were four small stones, set in a very straight line.',
          effects: { stress: -1 },
        },
      },
      ask: {
        label: 'Ask what they’ve seen',
        check: { skills: ['charm', 'awareness'], base: 40 },
        outcome: {
          text: 'They talked to {name} for an hour through the gate. They knew one place well, and told all of it.',
          effects: { reveal: true },
        },
        failure: {
          text: 'They went quiet, and then they went. {name} had sounded like someone counting.',
        },
      },
      quiet: {
        label: 'Keep quiet',
        outcome: {
          text: 'You held your breath in the dark. After a while there was nobody there to hear it.',
          effects: { stress: 1 },
        },
      },
    },
  },

  smoke: {
    title: 'Smoke',
    paragraphs: [
      'There’s smoke over the rooftops. One thin line, very straight, a few streets away.',
      'Somebody is cooking, or wants you to think so.',
    ],
    scene: 'smoke',
    days: { from: 4, to: 39 },
    weight: 3,
    choices: {
      watch: {
        label: 'Send {name} up to look',
        check: { skills: ['awareness', 'athletics'], base: 40 },
        outcome: {
          text: 'By dusk {name} knew which roof, which door, and what was moving between you and it.',
          effects: { reveal: true },
        },
        failure: {
          text: 'The wind turned and the whole sky was smoke. {name} had climbed all that way for nothing.',
        },
      },
      creep: {
        label: 'Send {name} closer',
        check: { skills: ['stealth', 'athletics'], base: 35 },
        outcome: {
          text: 'There was a fire, a row of tins, and nobody near them. {name} left one behind, to be polite.',
          effects: { items: { cannedBeans: 3 } },
        },
        failure: {
          text: 'Something was sitting by the fire, and it wasn’t there for the food. {name} ran the whole way home.',
          effects: { stress: 1 },
        },
      },
      leave: {
        label: 'Leave it alone',
        outcome: { text: 'By noon it was gone. You never found out whose it was.' },
      },
    },
  },

  photograph: {
    title: 'The photograph',
    paragraphs: [
      'One of the dead at the wall had a wallet in its coat. There’s a photograph in it: a beach, two children.',
      'They’re both squinting at whoever held the camera.',
    ],
    scene: 'street',
    days: { from: 4, to: 39 },
    weight: 2,
    choices: {
      bury: {
        label: 'Bury them properly',
        cost: { wood: 2 },
        outcome: {
          text: 'Nobody said much. The photograph went in too, face up, so there would be something to look at.',
          effects: { stress: -1, bond: 2 },
        },
      },
      back: {
        label: 'Put it back',
        outcome: {
          text: 'You put the wallet back in the coat. It took a moment to find the right pocket.',
        },
      },
    },
  },

  shortWave: {
    title: 'The short wave',
    paragraphs: [
      'The old radio has hissed on its shelf since the first week. This morning there were words in the hiss.',
      'A man was reading out names, one every few seconds. He didn’t sound as if he expected an answer.',
    ],
    scene: 'radio',
    days: { from: 11, to: 29 },
    weight: 3,
    choices: {
      answer: {
        label: 'Mend it and answer',
        cost: { electronicParts: 1 },
        outcome: {
          text: 'He stopped. Then he read your own names back to you, slowly, as if each one was good news.',
          effects: { stress: -1 },
        },
      },
      listen: {
        label: 'Let {name} listen',
        check: { skills: ['engineering', 'awareness'], base: 40 },
        outcome: {
          text: 'Between two of the names there was a street. He only said it once, and {name} was ready.',
          effects: { reveal: true },
        },
        failure: {
          text: '{name} wrote down forty names before the battery died. None of them was a place.',
        },
      },
      off: {
        label: 'Switch it off',
        outcome: {
          text: 'You pulled the wire. The hiss went on in your head for the rest of the day.',
        },
      },
    },
  },

  pencil: {
    title: 'The pencil',
    paragraphs: [
      'The question is still on the gate: how many of you are there? Now there’s a pencil beside it, on a string.',
      'They’re patient. You have to give them that.',
    ],
    scene: 'leaflet',
    days: { from: 21, to: 29 },
    weight: 6,
    choices: {
      truth: {
        label: 'Write the truth',
        outcome: {
          text: 'By morning there was a small tick beside your number, like a teacher’s, and a box of plasters.',
          effects: { items: { plasters: 2 } },
        },
      },
      bigger: {
        label: 'Write a bigger number',
        check: { skills: ['intimidate', 'barter'], base: 45 },
        outcome: {
          text: 'The pencil was gone the next day. So was whoever had been sitting across the road.',
          effects: { stress: -1 },
        },
        failure: {
          text: 'The next day there was a line under your number. It said: no, there aren’t.',
          effects: { stress: 1 },
        },
      },
      tear: {
        label: 'Tear it down',
        outcome: { text: 'You burned the paper. The nail is still there.' },
      },
    },
  },

  argument: {
    title: 'The argument',
    paragraphs: [
      'It started over whose turn it was to fetch the water. It wasn’t about the water.',
      'One of them wants to be gone on day fifty. The other has started calling this place home.',
    ],
    scene: 'inside',
    days: { from: 11, to: 49 },
    weight: 2,
    needs: { atBase: 2 },
    choices: {
      hear: {
        label: 'Let {name} feed them',
        check: { skills: ['charm', 'cooking'], base: 45 },
        outcome: {
          text: '{name} put a pot on and let it all be said. It turned out to be one fear, not two.',
          effects: { bond: 4 },
        },
        failure: {
          text: '{name} burned the rice and tried to make a joke of it. It wasn’t taken as one.',
          effects: { stress: 1 },
        },
      },
      shout: {
        label: 'Let them shout',
        outcome: { text: 'They ran out of words by evening. Somebody fetched the water.' },
      },
    },
  },

  dog: {
    title: 'The dog',
    paragraphs: [
      'There’s a dog outside the wall. It has a collar, and it’s watching the gate as if you owe it something.',
      'The dead don’t seem to notice it. It doesn’t seem to mind them.',
    ],
    scene: 'street',
    days: { from: 11, to: 49 },
    weight: 2,
    choices: {
      feed: {
        label: 'Feed it',
        cost: { cannedBeans: 1 },
        outcome: {
          text: 'It ate, sat for a while, and left. It was back the next morning at the same time, for a week.',
          effects: { stress: -1 },
        },
      },
      call: {
        label: 'Let {name} call it in',
        check: { skills: ['charm', 'reflexes'], base: 35 },
        outcome: {
          text: 'It looked in every room, then slept across the doorway. In the morning it asked to be let out.',
          effects: { bond: 3 },
        },
        failure: {
          text: 'It gave {name} the look you’d give a stranger who knew your name. Then it trotted off.',
        },
      },
      leave: {
        label: 'Let it be',
        outcome: { text: 'By noon it was gone. The street looked emptier than it had before.' },
      },
    },
  },

  song: {
    title: 'The song',
    paragraphs: [
      'Somebody started humming over the washing-up, and somebody else knew the words.',
      'It’s getting loud. Outside, the shuffling has stopped. They’re listening too.',
    ],
    scene: 'inside',
    days: { from: 11, to: 49 },
    weight: 2,
    needs: { atBase: 2, defence: 40 },
    choices: {
      sing: {
        label: 'Sing it to the end',
        outcome: {
          text: 'You sang it through twice. They leaned on the wall the whole time, and you could hear it lean back.',
          effects: { stress: -1, defence: -15 },
        },
      },
      hush: {
        label: 'Hush them',
        outcome: {
          text: 'It stopped in the middle of a line. Everyone finished it in their heads.',
        },
      },
    },
  },

  count: {
    title: 'The count',
    paragraphs: [
      'You counted the shelves twice. Something is missing, and it isn’t rats. Rats don’t put the lid back.',
      'Everyone was very interested in their hands when you said so.',
    ],
    scene: 'inside',
    days: { from: 11, to: 49 },
    weight: 2,
    needs: { atBase: 2 },
    choices: {
      ask: {
        label: 'Let {name} ask around',
        check: { skills: ['intimidate', 'awareness'], base: 40 },
        outcome: {
          text: 'Nobody owned up. But the next morning three tins were back, with their labels facing out.',
          effects: { items: { cannedBeans: 3 } },
        },
        failure: {
          text: 'Nobody owned up. Now everyone eats facing the door.',
          effects: { bond: -2 },
        },
      },
      drop: {
        label: 'Say no more about it',
        outcome: {
          text: 'You let it go. You count them every night now.',
          effects: { stress: 1 },
        },
      },
    },
  },

  sickChild: {
    title: 'The boy',
    paragraphs: [
      'There’s a couple at the gate with a boy between them. He’s burning up. They showed you his arms: no bites.',
      'They asked for medicine. They didn’t ask for anything else.',
    ],
    scene: 'family',
    days: { from: 21, to: 49 },
    weight: 3,
    choices: {
      give: {
        label: 'Give them a kit',
        cost: { firstAidKit: 1 },
        outcome: {
          text: 'They read the leaflet in the lid twice, then folded it along its own creases and gave it back.',
          effects: { stress: -1, bond: 2 },
        },
      },
      look: {
        label: 'Let {name} look at him',
        check: { skills: ['medicine', 'cooking'], base: 35 },
        outcome: {
          text: '{name} got some broth into him. The fever broke just before light, and he asked for more.',
          effects: { stress: -1 },
        },
        failure: {
          text: '{name} did what could be done without the right things. They carried him off before light.',
          effects: { stress: 1 },
        },
      },
      send: {
        label: 'Send them on',
        outcome: { text: 'They thanked you, which was worse.', effects: { stress: 1 } },
      },
    },
  },

  badBeam: {
    title: 'The crack',
    paragraphs: [
      'There’s a crack in the wall that wasn’t there yesterday. It runs from the ground to about head height.',
      'If you put your ear to it, you can hear them on the other side.',
    ],
    scene: 'inside',
    days: { from: 31, to: 49 },
    weight: 3,
    needs: { defence: 40 },
    choices: {
      fix: {
        label: 'Mend it properly',
        cost: { wood: 3 },
        outcome: {
          text: 'It took all morning. Then you put your ear to it again, and heard nothing at all.',
        },
      },
      prop: {
        label: 'Let {name} shoulder it',
        check: { skills: ['engineering', 'unarmed'], base: 40 },
        outcome: {
          text: '{name} wedged it with a door and a car jack. It looks terrible. It doesn’t move.',
        },
        failure: {
          text: '{name} wedged it with a door. By nightfall it was two doors.',
          effects: { defence: -15 },
        },
      },
      leave: {
        label: 'Leave it for now',
        outcome: {
          text: 'It’s wider now. Somebody has hung a coat over it.',
          effects: { defence: -25 },
        },
      },
    },
  },

  stalledTruck: {
    title: 'The truck',
    paragraphs: [
      'There’s an army truck across the end of the street, its doors open. It wasn’t there last night.',
      'No driver. There are crates in the back, all stencilled with the same word: NORTH.',
    ],
    scene: 'truck',
    days: { from: 31, to: 49 },
    weight: 3,
    choices: {
      strip: {
        label: 'Send {name} to strip it',
        check: { skills: ['stealth', 'reflexes'], base: 35 },
        outcome: {
          text: '{name} was in and out before the engine had gone cold. Nobody came to ask about it.',
          effects: { items: { components: 5, gasCan: 1 } },
        },
        failure: {
          text: 'The driver was in there after all. {name} says he had stopped being in a hurry.',
          effects: { stress: 1 },
        },
      },
      start: {
        label: 'Let {name} get it going',
        check: { skills: ['engineering', 'endurance'], base: 35 },
        outcome: {
          text: '{name} had it running by noon, and left it ticking over. The next day there was a box on the step.',
          effects: { items: { painkillers: 2, bandages: 2 } },
        },
        failure: {
          text: 'It coughed twice and died. {name} rolled it to the kerb and left a note.',
        },
      },
      leave: {
        label: 'Leave it where it is',
        outcome: {
          text: 'Someone came for it in the night. They shut the doors quietly, which felt like manners.',
        },
      },
    },
  },

  // ── Follow-ups: they come only after an earlier answer (`after`) ──

  // The radio: after The short wave.
  directions: {
    title: 'Directions',
    paragraphs: [
      'The man on the short wave is back. He isn’t reading names today. He’s reading directions.',
      'Left at the church. Past the bus. He says nobody else has been told.',
    ],
    scene: 'radio',
    days: { from: 16, to: 44 },
    weight: 3,
    after: { event: 'shortWave', answers: ['answer', 'listen'], days: 4 },
    choices: {
      write: {
        label: 'Write it down',
        outcome: {
          text: 'You wrote it on the wall, because it was nearest. He waited until the scratching stopped.',
          effects: { reveal: true },
        },
      },
      talk: {
        label: 'Let {name} talk to him',
        check: { skills: ['charm', 'endurance'], base: 45 },
        outcome: {
          text: 'They talked until dark. He reads the names so that somebody has said them, {name} says.',
          effects: { stress: -1, bond: 2 },
        },
        failure: {
          text: '{name} asked him his name. He read out four others, and then there was only the hiss.',
        },
      },
    },
  },

  favour: {
    title: 'The favour',
    paragraphs: [
      'His voice was slow this morning, like a toy running down. His generator has a day left in it.',
      'He has never asked you for anything. He took a long time to ask for this.',
    ],
    scene: 'radio',
    days: { from: 22, to: 49 },
    weight: 3,
    after: { event: 'directions', answers: ['write', 'talk'], days: 5 },
    choices: {
      fuel: {
        label: 'Leave him a gas can',
        cost: { gasCan: 1 },
        outcome: {
          text: 'He read a new list that night. It was everyone he knew to be alive, and it began with you.',
          effects: { stress: -1, bond: 3 },
        },
      },
      mend: {
        label: 'Have {name} guide him',
        check: { skills: ['engineering', 'awareness'], base: 40 },
        outcome: {
          text: '{name} could hear what was wrong with it. He turned one screw, and his voice came back up.',
          effects: { stress: -1 },
        },
        failure: {
          text: 'He did everything {name} said. The voice got slower, and lower, and then it was just air.',
          effects: { stress: 1 },
        },
      },
      refuse: {
        label: 'Tell him you can’t',
        outcome: {
          text: 'He said he understood. He read your names once more, and signed off like a man going to bed.',
          effects: { stress: 1 },
        },
      },
    },
  },

  // The readers: after The pencil.
  oneMore: {
    title: 'One more',
    paragraphs: [
      'There’s somebody at the gate with a leaflet. Your number is on the back of it, and it’s been changed.',
      'They’ve added one.',
    ],
    scene: 'gate',
    days: { from: 26, to: 49 },
    weight: 3,
    after: { event: 'pencil', answers: ['truth'], days: 3 },
    choices: {
      wait: {
        label: 'Let them wait inside',
        outcome: {
          text: 'They sat by the gate with their bag on their knees. The pencil was behind their ear.',
          effects: { recruit: true },
        },
      },
      ask: {
        label: 'Let {name} question them',
        check: { skills: ['intimidate', 'awareness'], base: 40 },
        outcome: {
          text: 'Nobody had. {name} got the whole road out of them, every house they had slept in.',
          effects: { recruit: true, reveal: true },
        },
        failure: {
          text: 'It came out harder than {name} meant it. They rubbed out the one they’d added, and left.',
        },
      },
      send: {
        label: 'Send them away',
        outcome: {
          text: 'They nodded, and changed the number back. They were very neat about it.',
        },
      },
    },
  },

  box: {
    title: 'The box',
    paragraphs: [
      'There’s a box outside the gate, tied with string. The note says: for all of you. Please stay in.',
      'They believed your number, then. It’s a lot of food for people who don’t exist.',
    ],
    scene: 'box',
    days: { from: 26, to: 49 },
    weight: 3,
    after: { event: 'pencil', answers: ['bigger'], days: 3 },
    choices: {
      take: {
        label: 'Take it in',
        outcome: {
          text: 'You ate well, and nobody said whose share they were eating.',
          effects: { items: { cannedBeans: 4 } },
        },
      },
      follow: {
        label: 'Send {name} after them',
        check: { skills: ['stealth', 'athletics'], base: 35 },
        outcome: {
          text: '{name} followed them over three roofs and a garden wall, and saw where they keep the rest.',
          effects: { items: { cannedBeans: 4 }, reveal: true },
        },
        failure: {
          text: '{name} came back with a torn sleeve. By then somebody had been back for the box.',
        },
      },
      swap: {
        label: 'Leave something back',
        cost: { waterBottle: 2 },
        outcome: {
          text: 'You put the bottles where the box had been. In the morning the string was tied in a bow.',
          effects: { items: { cannedBeans: 4, bandages: 2 }, stress: -1 },
        },
      },
    },
  },

  // The couple: after The boy.
  boyWalks: {
    title: 'The boy walks',
    paragraphs: [
      'The couple are at the gate again. The boy is on his own feet, carrying a bag that’s too big for him.',
      'Nobody is allowed to help him with it. They’ve clearly been told.',
    ],
    scene: 'family',
    days: { from: 26, to: 49 },
    weight: 3,
    after: { event: 'sickChild', answers: ['give', 'look'], days: 4 },
    choices: {
      bag: {
        label: 'Take the bag',
        outcome: {
          text: 'It was mostly tins. He had put in one toy car, then thought about it, and asked for it back.',
          effects: { items: { cannedBeans: 2, components: 4 } },
        },
      },
      eat: {
        label: 'Share a meal with them',
        cost: { cannedBeans: 2 },
        outcome: {
          text: 'They stayed until it was dark. He fell asleep at the table, and everyone talked more quietly.',
          effects: { stress: -2, bond: 4 },
        },
      },
      road: {
        label: 'Let {name} ask the way',
        check: { skills: ['charm', 'barter'], base: 45 },
        outcome: {
          text: 'They drew {name} a map. The boy added the dogs he’d seen, with their names.',
          effects: { reveal: true, stress: -1 },
        },
        failure: {
          text: 'They said they’d kept off the roads. {name} could see them deciding how much to say.',
        },
      },
    },
  },
} as const satisfies Record<string, StoryEventDef>;

export type StoryEventId = keyof typeof STORY_EVENTS;

export const STORY_EVENT_IDS = Object.keys(STORY_EVENTS) as StoryEventId[];

/** An event's definition by id (widened, so optional fields are readable). */
export const storyEventDef = (id: StoryEventId): StoryEventDef => STORY_EVENTS[id];
