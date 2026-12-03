import { LOCATION_RULES } from '@/content';
import { newGame } from '../newGame';
import { generateLocations } from './generate';
import { startingLocations, takenNames } from './daily';

describe('startingLocations', () => {
  it('rolls LOCATION_RULES.count week-1 locations, avoiding names already taken', () => {
    const game = newGame('START-LOCS');
    const locs = startingLocations('START-LOCS', { humans: game.humans, locations: [] });
    expect(locs).toHaveLength(LOCATION_RULES.count);
    expect(locs.every((l) => l.week === 1)).toBe(true);
    expect(locs).toEqual(game.locations);
  });
});

describe('takenNames', () => {
  it('lists every survivor, location and NPC name', () => {
    const game = newGame('TAKEN');
    const names = takenNames(game);
    for (const h of game.humans)
      expect(names.has(`${h.info.firstName} ${h.info.lastName}`)).toBe(true);
    for (const l of game.locations) {
      expect(names.has(l.name)).toBe(true);
      const npc = l.hidden.npc?.human.info;
      if (npc) expect(names.has(`${npc.firstName} ${npc.lastName}`)).toBe(true);
    }
  });

  it('is empty with nothing in play', () => {
    expect(takenNames({ humans: [], locations: [] }).size).toBe(0);
  });

  it('is what generateLocations avoids', () => {
    const locs = generateLocations('TAKEN', 1, 3);
    const again = generateLocations('TAKEN', 1, 3, takenNames({ humans: [], locations: locs }));
    const first = new Set(locs.map((l) => l.name));
    for (const l of again) expect(first.has(l.name)).toBe(false);
  });
});
