# Story events

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md). Keep up to date.

Short scenes between the [milestones](narrative.md) where the player makes a
choice. They make each run its own story, with small stakes: a few items, a little
stress, a place on the map, and in one thread a person. An event never kills anyone and never starts an attack.

## What the player sees

1. At dawn an event opens over the board (`StoryEventDialog`): a picture, a title,
   two captions and two or three answers.
2. Each answer says what it costs and does, or its odds and what rides on them
   ("52% (Stealth + Reflexes): Components +5. If not: Stress +1"), with the working in a
   tooltip. One that can't be given is disabled and says why.
3. The same page then shows how it went and what changed, and is closed with
   **Carry on**. The log gets a line.
4. **Story** in the game menu (`StoryReader`, `storySoFar`) has the answered events
   in order with the milestones, each with what was chosen.

It can't be closed unanswered, and it's saved, so a reload brings it back. Every
event has an answer that is free and certain, so there is always a way on.

## When one comes

`advanceStoryEvents` (`src/sim/storyEvents.ts`) runs near the end of a turn, after the
base events and just before the milestones.

- **At most one in each stretch of days** (`STORY_EVENT_RULES.slots`): days 4–8, then
  12–14, 16–18, 22–24, 26–28 and so on to 46–48. Nine in a full run, never on a
  milestone's day, none after day 50.
- The seed picks the day in each stretch. If that dawn won't do (the base is
  attacked, nobody is home, or something is still unread or unanswered), it waits
  for the next one, until the stretch is over.
- **Which:** drawn by `weight` from those that can come that day: within their
  `days`, not told yet this run, and with what they `need` (survivors at the base,
  Static Defence). One that can scout a location needs one nobody has scouted.

The same seed with the same play gives the same events. They have their own stream,
`storyEvents` (`/slot<n>/day`, `/slot<n>/event`, `/<event>/<choice>`), and never touch
the turns stream.

## Choices

- **Cost:** items from base storage.
- **Gamble** (`check`): always on **two skills**: a base chance plus the average of both
  (rounded down), at most `STORY_EVENT_RULES.maxChance`. The survivor at the base who
  is best at the two together does it, and is named (`{name}`).
- **Little-used skills first:** every gamble has at least one of
  `STORY_EVENT_RULES.underusedSkills` (Athletics, Reflexes, Unarmed, Awareness, Cooking,
  Barter, Endurance), and each of those is in at least one. A test checks both.
- **Effects** (`StoryEffects`), for everyone at the base:

| Effect    | What it does                                                          |
| --------- | --------------------------------------------------------------------- |
| `items`   | Items into base storage, as many as fit                               |
| `stress`  | ± stress, never to the maximum                                        |
| `bond`    | ± relationship between everyone at the base                           |
| `defence` | ± Static Defence, never below 1 or over its maximum                   |
| `reveal`  | Scouts a random location for free, and starts its time untouched anew |
| `recruit` | A survivor waits at the gate, to welcome or turn away                 |

A new kind of effect needs code; a new event that uses these needs only text.

## Writing one

All text and numbers are in `src/content/storyEvents.ts` (`STORY_EVENTS`), written by
hand by the designer; its header has the rules. In short: two paragraphs and each
outcome of about 100 characters, an answer's label of two to five words, nothing
that may not have happened, and one free and certain answer. `storyEvents.test.ts`
beside it checks this.

Adding an event needs a `SAVE_VERSION` bump with a no-op `format` step (its id is a
new value in the save). Changing text or numbers doesn't. Never rename or remove an
event's or a choice's id.

**Pictures** (`StorySceneId`, `EVENT_ART` in `src/ui/art/storyScenes.tsx`) are shared: the
gate at night (someone, the couple and the boy, a box), the radio, the street (plain, with smoke, with a truck), inside the
base, and day 20's leaflet. What each is about stands between y 330 and 540, above
the answers; check it upright and sideways on a phone.

## State

- `GameState.story.event`: the event in front of the player; `changes` is what the
  answer did, once there is one.
- `GameState.story.told`: every answered event (choice, whether it worked, who did it),
  oldest first. Follow-ups and endings are worked out from it.
- `answerStoryEvent` and `closeStoryEvent` are instant actions. Answers are in the run
  journal, so a tester's exported report shows them.
- **Bots** give the first free and certain answer (the `story` step), and never pay or
  gamble, so their runs say nothing about those. Over 300 runs each, the Risky and
  Balanced bots lose the same share of groups by each day as without events, give or
  take 2 points. The **Conservative** bot wins more often because of the recruit in
  _One more_: 28% against 19% on the `BASE` seeds, 30% against 27% on a second set
  (`ALT`). To watch with testers; the event's `weight` and `days` are the knobs.

## Follow-ups

An event with `after` comes only once an earlier one was given one of the named
answers, at least `days` days later. A gamble counts only if it worked. A follow-up
goes before every other event, in the next stretch of days that will do, so it
takes the place of a new one and a run still has at most nine. One can lead to another.

| Thread      | Starts with                                     | Then                                                                                     |
| ----------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------- |
| The radio   | _The short wave_: answered, or listened well    | _Directions_ (4 days on): a place, or a talk. Then _The favour_ (5 more): he needs fuel. |
| The readers | _The pencil_: the truth                         | _One more_ (3 days on): someone who wants in.                                            |
| The readers | _The pencil_: a bigger number that was believed | _The box_ (3 days on): food from people who'd rather not meet you.                       |
| The couple  | _The boy_: given a kit, or looked after well    | _The boy walks_ (4 days on): they come back with what they can spare.                    |

An event that came late in its days may leave no time for its follow-up.

**Someone joining** (`recruit`): they wait in `GameState.radioRecruit`, with the same
welcome, turn away and room rules as the radio tower's (`bringToGate`,
`src/sim/base/radio.ts`). Their id says where they came from (`story-<turn>` or
`radio-<turn>`, `cameByRadio`), which picks the words. The event doesn't come while
someone else is waiting.

## Day 50

The threads end on the victory screen: each one the run followed adds a line to
its ending, by how it was last answered. The two endings and those lines
(`ENDINGS`, `ENDING_THREADS`) are in `src/content/narrative.ts`; see
[narrative.md](narrative.md).
