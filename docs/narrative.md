# Narrative

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md). Keep up to date.

Story is told in dialogue pop-ups at set points. All the text lives in
`src/content/narrative.ts` (`STORIES`: title, paragraphs, button label), written
by hand by the designer. `StoryDialog` (`src/ui/components/StoryDialog.tsx`)
shows one entry; it can only be dismissed with its button.

| id      | When                                                                                                        |
| ------- | ----------------------------------------------------------------------------------------------------------- |
| `intro` | A new run starts, before the survivors and base packages are offered (`RecruitPanel`, `recruit.storyRead`). |

To add a moment: add an entry to `STORIES`, show `<StoryDialog story="id" />` at that point, add a row here.
