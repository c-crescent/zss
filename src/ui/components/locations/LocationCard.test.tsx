// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { render, screen, within } from '@testing-library/react';
import { CACHES, ZOMBIE_TIERS } from '@/content';
import { generateSpecialLocation, newGame, revealLocation, type Location } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { LocationCard } from './LocationCard';

const game = newGame('SPECIAL-CARD');
const seed = Array.from({ length: 50 }, (_, i) => `CARD-${i}`).find((s) =>
  generateSpecialLocation(s, 2),
);
const special = generateSpecialLocation(seed ?? '', 2) as Location;

function show(location: Location) {
  useGameStore.setState({
    game: { ...game, locations: [...game.locations, location] },
    orders: [],
    tactics: {},
    survivorPanel: null,
  });
  render(
    <Tooltip.Provider>
      <LocationCard location={location} />
    </Tooltip.Provider>,
  );
  return screen.getByRole('article', { name: location.name });
}

describe('LocationCard for a special location', () => {
  it('is an Unknown Place with a special border that keeps what it holds to itself until scouted', () => {
    const card = show(special);
    expect(card).toHaveClass('border-special');
    expect(within(card).getByRole('heading')).toHaveTextContent('Unknown Place');
    expect(card).toHaveTextContent('Nobody knows what’s inside');
  });

  it('shows its cache’s name and its zombies once scouted, keeping the border', () => {
    const scouted = structuredClone(special);
    revealLocation(scouted, new Set());
    const card = show(scouted);
    const cache = CACHES[special.cache ?? 'armory'];
    expect(card).toHaveClass('border-special');
    expect(within(card).getByRole('heading')).toHaveTextContent(cache.name);
    expect(card).not.toHaveTextContent('Nobody knows');
    expect(card).toHaveTextContent(
      `Zombies: ${ZOMBIE_TIERS[scouted.hidden.zombies].name.toLowerCase()}`,
    );
  });

  it('leaves normal locations as they were', () => {
    const [normal] = game.locations;
    if (!normal) throw new Error('no location');
    expect(show(normal)).not.toHaveClass('border-special');
  });
});
