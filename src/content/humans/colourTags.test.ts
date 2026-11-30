import { COLOUR_TAG_IDS, COLOUR_TAGS } from './colourTags';

describe('colour tags', () => {
  it('offers 20 colours with different names', () => {
    expect(COLOUR_TAG_IDS).toHaveLength(20);
    const names = COLOUR_TAG_IDS.map((id) => COLOUR_TAGS[id].name);
    expect(new Set(names).size).toBe(20);
  });
});
