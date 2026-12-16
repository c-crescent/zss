# The guide (How to play)

Part of the game design notes indexed in [CLAUDE.md](../CLAUDE.md). Keep up to date.

The **?** beside the game menu (`GuideButton`) opens the guide (`GuideDialog`,
`src/ui/components/guide/`): what the game's rules are, by subject, for a new
player or for looking something up. It can be opened at any time during a run, and changes nothing in it. While a run is being set up the header is covered, so
the survivor and supplies screens (`RecruitPanel`) have a **How to play** button in their footer.

- **Words:** all in `src/content/guide.ts` (`GUIDE`), written by hand by the
  designer. Parts are tabs, sections are headings; `points` is a plain list,
  `steps` a numbered one, and **bold** works in both.
- **Order** is by relevance: the base and survivors first, then what to do, then
  exploring, fighting and threats. In a part, the most useful section is first
  and the long lists are last.
- **Catalogues** (`catalogue`) are lists the game already has the words for:
  facilities, needs, attributes with their skills, horde traits and weather
  (`GuideCatalogueList`). A new one of any of them shows up by itself.
- **Numbers** come from the rules (`${...}`), never typed, where a rule holds
  them. Everything else is prose: **after changing a rule, check what the guide
  says about it.**
- One part shows at a time on every screen (`alwaysTabs` of `PopupPanel`); on an
  upright phone the six tabs take two rows. On the narrowest phones (up to 420px) the **?** is
  beside the game's name, since the menu's line is full.

The guide explains and advises. The changelog still only states facts.
