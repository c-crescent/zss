# Narrative

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md). Keep up to date.

Story is told in dialogue pop-ups at set points. All the text lives in
`src/content/narrative.ts` (`STORIES`: title, paragraphs, button label), written
by hand by the designer. `StoryDialog` (`src/ui/components/StoryDialog.tsx`)
shows one entry; it can only be dismissed with its button.

| id      | When                                                                                                        |
| ------- | ----------------------------------------------------------------------------------------------------------- |
| `intro` | A new run starts, before the survivors and base packages are offered (`RecruitPanel`, `recruit.storyRead`). |
| `day10` | Dawn on day 10: the leaflets, which promise the road north on day 50.                                       |
| `day20` | Dawn on day 20: other people have read them too.                                                            |
| `day30` | Dawn on day 30: no more planes, and the dead gathering.                                                     |
| `day40` | Dawn on day 40: lights to the north.                                                                        |
| `day50` | Dawn on day 50: the trucks arrive. The run is won.                                                          |

## Milestones and winning

- **When:** `MILESTONES` (`src/content/narrative.ts`) lists the day of each
  story. `advanceStory` (`src/sim/story.ts`) is the last phase of a turn: at
  dawn on a milestone's day, if anyone is alive, its story goes into
  `GameState.story.pending`. It comes after the base events, so a group that
  falls at that very dawn sees nothing and wins nothing.
- **Until it's read:** `pending` is saved, so a reload shows the story again.
  `MilestoneStory` shows it over the board, before any level-up panel, and its
  button calls the store's `dismissStory` (`readStory` in the sim).
- **Winning:** being alive at dawn on `WIN_DAY` (50, turn 196) sets
  `GameState.story.wonAtTurn`, kept for good, and logs it. The winning story is
  answered rather than closed (below).
- **Story only:** milestones give and take nothing, so they don't affect balance.
- **Writing one:** it shows whatever state the run is in, so don't mention
  things that may not have happened (a horde, a death, a facility) or that need
  more than one survivor. The page has room for exactly three paragraphs of
  about 100 characters each; longer ones cover each other on a small phone.

- **After a win** the day in the header carries a **Won** stamp (`TimeCounter`).
- **The goal** is also told before a run starts: a line on the survivor and
  supplies screens (`RecruitPanel`).

The scenes with a choice between the milestones are in [story-events.md](story-events.md).

## The endings

The winning story has two answers (`ENDINGS`, `answerRoad`), each saying what it
does to the run. Both win it, and the answer is kept in `GameState.story.ending`.

- **Stay:** the run goes on under the same rules, with attacks still growing.
- **Take the seats:** the run ends, won, with everyone alive. `isGameOver` is then
  true (`hasLeft`), so every action is refused, as after a game over
  ([survival.md](survival.md)), with its own reason.

Either way `VictoryPanel` opens (`pending` becomes `'victory'`, so it is saved and a
reload brings it back until it's closed). It has the ending's text, then one line for
each thread of [story events](story-events.md) the run followed (`endingText`): per thread
in `ENDING_THREADS`, the first line whose answer was given, so the latest event goes
first. Then the run summary and the buttons:

- After staying: **Keep going**, and **Start a new run**, which asks first because the run
  is still alive.
- After leaving: who was on the trucks, **Look around** (the header's **The end** button
  brings the screen back) and **Start a new run**.

The harness bots stay, so their runs still show how long a group lasts.

## Reading it again

**Story** in the game menu opens `StoryReader`: the latest story, with buttons to
go between all those told so far, with the answered [story events](story-events.md)
among them (`storySoFar`). `storiesTold` works them out from how far the
run got, so nothing is stored, and a run from before milestones has them too.

## Pictures

Each story has its own (`src/ui/art/storyScenes.tsx`, `ART`), and the victory
screen shares day 50's. Captions cover the sky, so what a picture is about stands
low, between y 340 and 560 and x 200 to 600; check it upright and sideways on a phone.

**To add a moment on a set day:** add an entry to `STORIES`, a picture to `ART`, a
line to `MILESTONES` and a row here, and bump `SAVE_VERSION` with a no-op `format` step
(the id is a new value in the save). **For any other moment:** add the entry and its picture,
show `<StoryDialog story="id" />` at that point, and add a row here.
