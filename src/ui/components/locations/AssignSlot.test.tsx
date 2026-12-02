// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { MissionKindId } from '@/content';
import {
  fullName,
  GAME_OVER_REASON,
  newGame,
  type GameState,
  type Location,
  type MissionOrder,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { AssignSlot } from './AssignSlot';

function setup() {
  const game = newGame('ASSIGN-SLOT');
  const first = game.locations[0];
  const other = game.locations[1];
  const [h1, h2, h3] = game.humans;
  if (!first || !other || !h1 || !h2 || !h3) throw new Error('bad test game');
  const location: Location = { ...first, distance: 2, scouted: false };
  return {
    game: { ...game, locations: [location, ...game.locations.slice(1)] },
    location,
    other,
    h1,
    h2,
    h3,
  };
}

/** Renders one slot, reading the location from the store so it stays current. */
const show = (game: GameState, kind: MissionKindId, orders: MissionOrder[] = []) => {
  useGameStore.setState({ game, orders, tactics: {} });
  const id = game.locations[0]?.id;
  const Live = () => {
    const location = useGameStore((s) => s.game.locations.find((l) => l.id === id));
    return location ? <AssignSlot location={location} kind={kind} /> : null;
  };
  render(
    <Tooltip.Provider>
      <Live />
    </Tooltip.Provider>,
  );
  return screen.getByTestId(`slot-${kind}`);
};

const plusFor = (kind: 'scout' | 'visit', location: Location) =>
  screen.queryByRole('button', { name: `Add survivor to ${kind} ${location.name}` });

/** Focuses the slot's label so its tooltip opens; returns the tooltip's text. */
async function tooltipText(slot: HTMLElement, label: string) {
  fireEvent.focus(within(slot).getByText(label));
  const tip = await screen.findByRole('tooltip');
  return tip.textContent ?? '';
}

const open = async (button: HTMLElement) => {
  fireEvent.keyDown(button, { key: 'Enter' });
  return screen.findByRole('menu');
};

describe('AssignSlot', () => {
  it('shows a scouting trip’s length, with the breakdown and size on hover', async () => {
    const { game } = setup();
    const slot = show(game, 'scout');
    expect(slot).toHaveTextContent('Scout · 18 hours');
    const tip = await tooltipText(slot, 'Scout');
    expect(tip).toContain('Takes 1 survivor.');
    expect(tip).toContain('6 hours there + 6 hours on site + 6 hours back = 18 hours');
  });

  it('shows a visit as time each way, with an open-ended stay', async () => {
    const { game } = setup();
    const slot = show(game, 'visit');
    expect(slot).toHaveTextContent('Visit · 12 hours each way');
    const tip = await tooltipText(slot, 'Visit');
    expect(tip).toContain('Takes 4 survivors.');
    expect(tip).toContain('12 hours each way; stay as long as you like.');
  });

  it('disables + while the location is already being scouted, and says why', async () => {
    const { game, location, h1 } = setup();
    const slot = show(
      {
        ...game,
        missions: [
          { id: 'm1', kind: 'scout', locationId: location.id, humanIds: [h1.id], startedAtTurn: 0 },
        ],
      },
      'scout',
    );
    expect(plusFor('scout', location)).toBeDisabled();
    expect(await tooltipText(slot, 'Scout')).toContain(
      `${location.name} is already being scouted.`,
    );
  });

  it('removes the scout + once the location is scouted, but keeps visiting', () => {
    const { game, location } = setup();
    const scouted = {
      ...game,
      locations: [{ ...location, scouted: true }, ...game.locations.slice(1)],
    };
    show(scouted, 'scout');
    expect(plusFor('scout', location)).toBeNull();
    show(scouted, 'visit');
    expect(plusFor('visit', location)).toBeEnabled();
  });

  it('lists only survivors at the base who aren’t already assigned here', async () => {
    const { game, location, other, h1, h2, h3 } = setup();
    show(
      {
        ...game,
        missions: [
          { id: 'm1', kind: 'scout', locationId: other.id, humanIds: [h1.id], startedAtTurn: 0 },
        ],
      },
      'visit',
      [{ kind: 'visit', locationId: location.id, humanIds: [h2.id] }],
    );
    const plus = plusFor('visit', location);
    if (!plus) throw new Error('no +');
    const menu = await open(plus);
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((m) => m.textContent),
    ).toEqual([fullName(h3)]);
  });

  it('says nobody is available when everyone is away', async () => {
    const { game, location, other } = setup();
    show(
      {
        ...game,
        missions: [
          {
            id: 'm1',
            kind: 'visit',
            locationId: other.id,
            humanIds: game.humans.map((h) => h.id),
            startedAtTurn: 0,
          },
        ],
      },
      'visit',
    );
    const plus = plusFor('visit', location);
    if (!plus) throw new Error('no +');
    const menu = await open(plus);
    expect(menu).toHaveTextContent('Nobody available');
    expect(within(menu).queryByRole('menuitem')).toBeNull();
  });

  it('marks a busy survivor * and lists them after free ones, but still lets you pick them', async () => {
    const { game, location, h1 } = setup();
    const slot = show(
      { ...game, base: { ...game.base, cooking: { cookId: h1.id, ingredients: ['cannedBeans'] } } },
      'scout',
    );
    const plus = plusFor('scout', location);
    if (!plus) throw new Error('no +');
    const menu = await open(plus);
    const items = within(menu).getAllByRole('menuitem');
    expect(items.at(-1)).toHaveTextContent(`${fullName(h1)}*`);
    expect(items[0]).not.toHaveTextContent('*');
    fireEvent.click(items.at(-1) as HTMLElement);
    // Taken off cooking and set up for the scout.
    expect(useGameStore.getState().game.base.cooking).toBeNull();
    expect(useGameStore.getState().orders).toEqual([
      { kind: 'scout', locationId: location.id, humanIds: [h1.id] },
    ]);
    expect(within(slot).queryByRole('alert')).toBeNull();
  });

  it('marks a survivor already set up for another mission *', async () => {
    const { game, location, h1 } = setup();
    const other = game.locations[1];
    if (!other) throw new Error('need a second location');
    show(game, 'scout');
    useGameStore.setState({
      orders: [{ kind: 'scout', locationId: other.id, humanIds: [h1.id] }],
    });
    const plus = plusFor('scout', location);
    if (!plus) throw new Error('no +');
    const menu = await open(plus);
    expect(
      within(menu).getByRole('menuitem', { name: new RegExp(`^${fullName(h1)}\\*`) }),
    ).toBeTruthy();
  });

  it('lists the scout with the best Awareness first, but not for a visit', async () => {
    const { game, location, h1, h2, h3 } = setup();
    const boosted = (h: typeof h1, awareness: number) => ({
      ...h,
      trainedSkills: { ...h.trainedSkills, awareness },
    });
    const humans = [boosted(h1, 0), boosted(h2, 30), boosted(h3, 15)];
    const best = [...humans].sort((a, b) => {
      const value = (h: typeof h1) => h.attributes.speed + h.trainedSkills.awareness;
      return value(b) - value(a);
    });
    show({ ...game, humans }, 'scout');
    const plus = plusFor('scout', location);
    if (!plus) throw new Error('no +');
    const menu = await open(plus);
    const names = within(menu)
      .getAllByRole('menuitem')
      .map((o) => o.textContent);
    expect(names).toEqual(best.map(fullName));
  });

  it('top-aligns the + in every slot, so they line up however the label wraps', () => {
    const { game, location } = setup();
    useGameStore.setState({ game, orders: [], tactics: {} });
    render(
      <Tooltip.Provider>
        <AssignSlot location={location} kind="scout" />
        <AssignSlot location={location} kind="visit" />
      </Tooltip.Provider>,
    );
    for (const kind of ['scout', 'visit']) {
      const slot = screen.getByTestId(`slot-${kind}`);
      const plus = within(slot).getByRole('button', { name: /^Add survivor to/ });
      expect(plus).toHaveClass('h-7', 'w-7', 'shrink-0');
      expect(plus.parentElement).toHaveClass('items-start'); // not items-center
    }
  });

  it('disables scouting and visiting at a location picked clean, saying why', async () => {
    const { game, location } = setup();
    const emptied: Location = {
      ...location,
      scouted: true,
      hidden: { ...location.hidden, items: [] },
    };
    const slot = show({ ...game, locations: [emptied, ...game.locations.slice(1)] }, 'visit');
    expect(plusFor('visit', emptied)).toBeDisabled();
    expect(await tooltipText(slot, 'Visit')).toContain(`There is nothing left at ${emptied.name}.`);
  });

  it('removes the + once the visit has 4 survivors', () => {
    const { game, location, h1 } = setup();
    const ids = ['h1', 'h2', 'h3', 'h4'];
    const show4 = show({ ...game, humans: [...game.humans, { ...h1, id: 'h4' }] }, 'visit', [
      { kind: 'visit', locationId: location.id, humanIds: ids },
    ]);
    expect(plusFor('visit', location)).toBeNull();
    expect(within(show4).getByRole('list', { name: 'Assigned to visit' }).children).toHaveLength(4);
  });

  it('unassigns with ×', () => {
    const { game, location, h1 } = setup();
    const slot = show(game, 'scout', [
      { kind: 'scout', locationId: location.id, humanIds: [h1.id] },
    ]);
    fireEvent.click(within(slot).getByRole('button', { name: `Remove ${fullName(h1)}` }));
    expect(useGameStore.getState().orders).toEqual([]);
    expect(within(slot).queryByRole('list')).toBeNull();
    expect(plusFor('scout', location)).toBeEnabled();
  });

  it('warns when the group’s vehicles can’t carry everyone', async () => {
    const { game, location, h1, h2 } = setup();
    const withCar = {
      ...h1,
      inventory: [{ item: 'familySedan' as const, quantity: 1, durability: 1 }],
    };
    const slot = show(
      { ...game, humans: game.humans.map((h) => (h.id === h1.id ? withCar : h)) },
      'visit',
      [{ kind: 'visit', locationId: location.id, humanIds: [h1.id, h2.id] }],
    );
    expect(slot).not.toHaveTextContent('by vehicle');
    expect(await tooltipText(slot, 'Visit')).toContain(
      'Not driving: the vehicles have 1 durability, and the group needs 2.',
    );
  });

  it('halves travel by vehicle and says what it costs', async () => {
    const { game, location, h1 } = setup();
    const far = { ...location, distance: 4 };
    const withCar = {
      ...h1,
      inventory: [{ item: 'familySedan' as const, quantity: 1, durability: 50 }],
    };
    const slot = show(
      {
        ...game,
        locations: [far, ...game.locations.slice(1)],
        humans: game.humans.map((h) => (h.id === h1.id ? withCar : h)),
      },
      'visit',
      [{ kind: 'visit', locationId: location.id, humanIds: [h1.id] }],
    );
    expect(slot).toHaveTextContent('Visit · 12 hours each way · 🚗 by vehicle');
    expect(await tooltipText(slot, 'Visit')).toContain(
      'By vehicle: half the travel time. Uses 1 durability per turn travelling (50 left).',
    );
  });

  it('disables + once the run is over, with the reason on hover', async () => {
    const { game, location } = setup();
    const slot = show({ ...game, humans: [] }, 'scout');
    expect(plusFor('scout', location)).toBeDisabled();
    expect(await tooltipText(slot, 'Scout')).toContain(GAME_OVER_REASON);
  });
});
