// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ITEM_CATEGORIES, ITEMS, ZOMBIE_TIERS } from '@/content';
import {
  addItem,
  countItem,
  fullName,
  itemCategories,
  newGame,
  resolveTurn,
  totalItems,
  turnsUntilRefresh,
  type Human,
  type Location,
} from '@/sim';
import { AUTOSAVE_SLOT, deleteSave } from '@/persistence/db';
import { useGameStore } from '@/store/gameStore';
import { App } from '../../App';
import { duration } from '../../format';
import { endTurn, openBase } from '../../testing';

let location: Location;
let human: Human;

beforeEach(async () => {
  // No autosave from an earlier test: <App /> loads it on mount, which would
  // replace the game set up here.
  await deleteSave(AUTOSAVE_SLOT);
  // A known run, with the first location 2 turns away (3-turn scouting trip).
  const game = newGame('UI-LOCATIONS');
  const first = game.locations[0];
  if (!first || !game.humans[0]) throw new Error('bad test game');
  location = { ...first, distance: 2 };
  human = game.humans[0];
  useGameStore.setState({
    game: { ...game, locations: [location, ...game.locations.slice(1)] },
    orders: [],
    survivorPanel: null,
  });
});

const card = () => screen.getByRole('article', { name: location.name });
/** Opens the location's sheet and returns it. */
const openCard = () => {
  fireEvent.click(within(card()).getByRole('heading', { name: location.name }));
  return screen.getByRole('dialog', { name: location.name });
};
const closeSheet = () => fireEvent.click(screen.getByRole('button', { name: 'Close' }));
const survivorCard = () => screen.getByRole('article', { name: fullName(human) });
/** The open survivor panel (after expand()). */
const survivorPanel = () => screen.getByRole('dialog', { name: fullName(human) });
const status = () => within(survivorCard()).getByTestId('survivor-status');
const scoutPlusName = () => `Add survivor to scout ${location.name}`;
const scoutPlus = () => within(card()).getByRole('button', { name: scoutPlusName() });
const queryScoutPlus = () => within(card()).queryByRole('button', { name: scoutPlusName() });

/** Clicks the scout + and picks a survivor from the list. */
async function assignScout(who: Human = human) {
  fireEvent.keyDown(scoutPlus(), { key: 'Enter' });
  fireEvent.click(await screen.findByRole('menuitem', { name: fullName(who) }));
}

describe('Locations', () => {
  it('shows all 10 locations and when each is replaced', () => {
    render(<App />);
    const game = useGameStore.getState().game;
    for (const l of game.locations) {
      expect(screen.getByRole('article', { name: l.name })).toBeInTheDocument();
    }
    expect(game.locations).toHaveLength(10);
    expect(screen.getByText(/Locations · Week 1/)).toBeInTheDocument();
    // Each has its own timer: 3 days at the start.
    // The board only counts down the last day; the sheet always says.
    expect(screen.queryAllByTestId('refresh-countdown')).toHaveLength(0);
    expect(openCard()).toHaveTextContent('ReplacedIn 3 days');
  });

  it('counts down on the board once a location is about to go', () => {
    useGameStore.setState((s) => ({ game: { ...s.game, turnsElapsed: 9 } }));
    render(<App />);
    const left = turnsUntilRefresh(useGameStore.getState().game, location);
    if (left === null) throw new Error('no timer');
    expect(within(card()).getByTestId('refresh-countdown')).toHaveTextContent(
      `gone in ${duration(left)}`,
    );
  });

  it('shows time in hours and days, never as a number of turns', async () => {
    const { container } = render(<App />);
    await assignScout();
    endTurn(); // a mission under way, so travel times are on screen too
    expect(container.textContent).not.toMatch(/\d+ turns?\b/);
    expect(container.textContent).toMatch(/\d+ (hours?|days?)/);
  });

  it('hides signs of other survivors until the location is scouted', () => {
    // Put another survivor at the location.
    const npc = { human: { ...human, id: 'npc-test' }, attitude: 'friendly' as const };
    const withNpc = { ...location, hidden: { ...location.hidden, npc } };
    const setLocation = (l: Location) =>
      useGameStore.setState((s) => ({
        game: { ...s.game, locations: [l, ...s.game.locations.slice(1)] },
      }));

    setLocation(withNpc);
    const { unmount } = render(<App />);
    expect(within(card()).queryByText('Signs of other survivors')).toBeNull();
    unmount();

    setLocation({ ...withNpc, scouted: true });
    render(<App />);
    expect(within(card()).getByText('Signs of other survivors')).toBeInTheDocument();
  });

  it('says nothing is left at a location picked clean, once that is known', () => {
    const show = (l: Location) => {
      useGameStore.setState((st) => ({
        game: { ...st.game, locations: [l, ...st.game.locations.slice(1)] },
      }));
      return render(<App />);
    };
    const empty = { ...location, hidden: { ...location.hidden, items: [] } };
    const zombies = `Zombies: ${ZOMBIE_TIERS[location.hidden.zombies].name.toLowerCase()}`;

    // Not scouted: only its public details.
    let view = show(empty);
    expect(card()).not.toHaveTextContent('Nothing left');
    expect(card()).not.toHaveTextContent(zombies);
    view.unmount();

    // Scouted with items: how many zombies.
    view = show({ ...location, scouted: true });
    expect(card()).toHaveTextContent(zombies);
    view.unmount();

    show({ ...empty, scouted: true });
    expect(card()).toHaveTextContent('Nothing left');
  });

  it('shows everyone at the base to begin with', () => {
    render(<App />);
    expect(status()).toHaveTextContent('At Base');
  });

  /** Location cards in the order shown. */
  const shownLocations = () => {
    const byName = new Map(useGameStore.getState().game.locations.map((l) => [l.name, l]));
    return screen
      .getAllByRole('article')
      .map((a) => byName.get(a.getAttribute('aria-label') ?? ''))
      .filter((l): l is Location => l !== undefined);
  };
  const inDistanceOrder = (list: Location[]) =>
    list.every((b, i) => {
      const a = list[i - 1];
      return !a || a.distance < b.distance || (a.distance === b.distance && a.name <= b.name);
    });

  it('shows the base’s materials in its sheet, with storage and carried split on hover', async () => {
    const { game } = useGameStore.getState();
    useGameStore.setState({
      game: {
        ...game,
        baseInventory: addItem([], 'wood', 4),
        humans: game.humans.map((h) =>
          h.id === human.id ? { ...h, inventory: addItem([], 'wood', 3) } : h,
        ),
      },
    });
    render(<App />);
    const base = openBase();
    const materials = within(base).getByRole('list', { name: 'Base materials' });
    const wood = within(materials).getByLabelText('Wood: 7');
    expect(within(materials).getByLabelText('Electronic Parts: 0')).toBeInTheDocument();
    fireEvent.focus(wood);
    expect(
      (await screen.findAllByText('4 in storage + 3 carried by survivors at the base')).length,
    ).toBeGreaterThan(0);
  });

  it('lists locations closest first (ties by name)', () => {
    render(<App />);
    const shown = shownLocations();
    expect(shown).toHaveLength(useGameStore.getState().game.locations.length);
    expect(inDistanceOrder(shown)).toBe(true);
  });

  it('lists active locations (missions under way) first', async () => {
    render(<App />);
    // Send the scout to the farthest location, so it can only be first by being active.
    const far = shownLocations().at(-1);
    if (!far) throw new Error('no locations');
    location = far;
    await assignScout();
    expect(shownLocations()[0]?.id).not.toBe(far.id); // set up, not yet under way
    endTurn();
    const shown = shownLocations();
    expect(shown[0]?.id).toBe(far.id);
    expect(inDistanceOrder(shown.slice(1))).toBe(true);
  });

  it('lists a location picked clean (empty, nobody there) last, whatever its distance', () => {
    // Pick the closest location and empty it out after scouting it.
    const { game } = useGameStore.getState();
    const nearest = [...game.locations].sort((a, b) => a.distance - b.distance)[0];
    if (!nearest) throw new Error('no locations');
    const emptied = { ...nearest, scouted: true, hidden: { ...nearest.hidden, items: [] } };
    useGameStore.setState({
      game: { ...game, locations: game.locations.map((l) => (l.id === nearest.id ? emptied : l)) },
    });
    render(<App />);
    const shown = shownLocations();
    expect(shown.at(-1)?.id).toBe(nearest.id);
    expect(shown[0]?.id).not.toBe(nearest.id);
  });

  it('keeps an empty location in place while survivors are still at it', () => {
    const { game } = useGameStore.getState();
    const nearest = [...game.locations].sort((a, b) => a.distance - b.distance)[0];
    const human = game.humans[0];
    if (!nearest || !human) throw new Error('bad test game');
    const emptied = { ...nearest, scouted: true, hidden: { ...nearest.hidden, items: [] } };
    useGameStore.setState({
      game: {
        ...game,
        locations: game.locations.map((l) => (l.id === nearest.id ? emptied : l)),
        // A group is still there (or on its way back from it).
        missions: [
          {
            id: 'm1',
            kind: 'visit',
            locationId: nearest.id,
            humanIds: [human.id],
            startedAtTurn: 0,
          },
        ],
      },
    });
    render(<App />);
    expect(shownLocations()[0]?.id).toBe(nearest.id);
  });

  it('shows public details, and hides zombies and items until scouted', () => {
    render(<App />);
    expect(within(card()).getByText(/^12 hours away/)).toBeInTheDocument(); // 2 turns
    const resources = within(card()).getByRole('list', { name: 'Resources' });
    for (const c of itemCategories(location)) {
      expect(resources).toHaveTextContent(ITEM_CATEGORIES[c].name);
    }
    const sheet = openCard();
    expect(sheet).toHaveTextContent('Zombie densityUnknown');
    expect(within(sheet).queryByRole('list', { name: 'Items found' })).not.toBeInTheDocument();
  });

  it('assigns a survivor by clicking + and picking them from the list', async () => {
    render(<App />);
    await assignScout();
    const assigned = within(card()).getByRole('list', { name: 'Assigned to scout' });
    expect(assigned).toHaveTextContent(fullName(human));
    expect(status()).toHaveTextContent(`Scout: ${location.name}`);
    expect(status()).toHaveTextContent(/leaves at end of turn/i);
  });

  it('has no drag and drop', () => {
    const { container } = render(<App />);
    expect(container.querySelectorAll('[draggable="true"]')).toHaveLength(0);
  });

  it('takes only one scout: the + goes away once someone is assigned', async () => {
    render(<App />);
    await assignScout();
    expect(queryScoutPlus()).toBeNull();
    fireEvent.click(within(card()).getByRole('button', { name: `Remove ${fullName(human)}` }));
    expect(scoutPlus()).toBeEnabled();
  });

  it('can remove an assigned survivor before the turn ends', async () => {
    render(<App />);
    await assignScout();
    fireEvent.click(within(card()).getByRole('button', { name: `Remove ${fullName(human)}` }));
    expect(within(card()).queryByRole('list', { name: 'Assigned to scout' })).toBeNull();
    expect(status()).toHaveTextContent('At Base');
  });

  it('shows a shorter trip, by vehicle, once a survivor with one is assigned', async () => {
    const withCar = {
      ...human,
      inventory: [{ item: 'familySedan' as const, quantity: 1, durability: 120 }],
    };
    const { game } = useGameStore.getState();
    useGameStore.setState({
      game: { ...game, humans: game.humans.map((h) => (h.id === human.id ? withCar : h)) },
    });
    render(<App />);
    const slot = () => within(card()).getByTestId('slot-scout');
    expect(slot()).toHaveTextContent('18 hours'); // distance 2: 1 + 1 + 1 turns on foot
    expect(slot()).not.toHaveTextContent('by vehicle');
    await assignScout(withCar);
    expect(slot()).toHaveTextContent('by vehicle');
    expect(slot()).toHaveTextContent('18 hours'); // a 1-turn leg can't get shorter
  });

  it('lists an over-encumbered survivor as disabled, in yellow, everywhere', async () => {
    const { game } = useGameStore.getState();
    const heavy = { ...human, inventory: addItem([], 'gasCan', 40) }; // 200 kg
    useGameStore.setState({
      game: { ...game, humans: game.humans.map((h) => (h.id === human.id ? heavy : h)) },
    });
    render(<App />);
    expect(within(survivorCard()).getByRole('heading', { name: human.info.firstName })).toHaveClass(
      'text-warn',
    );
    fireEvent.keyDown(scoutPlus(), { key: 'Enter' });
    const item = await screen.findByRole('menuitem', { name: /carrying too much to travel/ });
    expect(item).toHaveAttribute('data-disabled');
    expect(item).toHaveClass('text-warn');
    fireEvent.click(item);
    expect(useGameStore.getState().orders).toEqual([]);
  });

  it('offers visiting, for up to 4 survivors', () => {
    render(<App />);
    expect(
      within(card()).getByRole('button', { name: `Add survivor to visit ${location.name}` }),
    ).toBeEnabled();
    expect(within(card()).getByTestId('slot-visit')).toHaveTextContent('Visit');
  });

  it('does not open the location popup when a survivor is picked from the + menu', async () => {
    render(<App />);
    await assignScout();
    expect(screen.queryByRole('dialog', { name: location.name })).toBeNull();
  });

  it('plays out a whole scouting trip and reveals the location', async () => {
    render(<App />);
    await assignScout();

    endTurn(); // turn 1 of 3: travelling there
    expect(status()).toHaveTextContent(`Scouting ${location.name}`);
    expect(within(card()).getByText(/Scouting: .* back in 12 hours/)).toBeInTheDocument();
    // Already being scouted: the + is there but disabled.
    expect(scoutPlus()).toBeDisabled();

    endTurn(); // scouting done, heading home: still hidden until they report back
    expect(status()).toHaveTextContent(`Returning from ${location.name}`);
    expect(status()).toHaveTextContent('Back in 6 hours');
    let sheet = openCard();
    expect(sheet).toHaveTextContent('Not scouted yet');
    expect(sheet).toHaveTextContent('Zombie densityUnknown');
    expect(within(sheet).queryByRole('list', { name: 'Items found' })).toBeNull();
    closeSheet();

    endTurn(); // home: revealed
    expect(status()).toHaveTextContent('At Base');
    const { zombies, items } = location.hidden;
    expect(card()).toHaveTextContent(`Zombies: ${ZOMBIE_TIERS[zombies].name.toLowerCase()}`);
    sheet = openCard();
    const found = within(sheet).getByRole('list', { name: 'Items found' });
    for (const stack of items) expect(found).toHaveTextContent(ITEMS[stack.item].name);
    // Long item lists scroll inside the sheet instead of stretching it.
    expect(found.closest('[data-scroll]')).toHaveClass('scroll-view');
    closeSheet();
    // Scouted: the scout + is removed entirely, but the tooltip label stays.
    expect(queryScoutPlus()).toBeNull();
    expect(within(card()).getByTestId('slot-scout')).toHaveTextContent('Scout');
  });
});

describe('Base inventory and transfers', () => {
  // Give this one a known inventory to move.
  beforeEach(() => {
    human = { ...human, inventory: addItem(addItem([], 'cookbook'), 'bandages', 2) };
    useGameStore.setState((s) => ({
      game: { ...s.game, humans: s.game.humans.map((h) => (h.id === human.id ? human : h)) },
    }));
  });

  /** Opens the base panel (if it isn't open) and returns its inventory list. */
  const baseList = () => {
    if (!screen.queryByRole('dialog', { name: 'Base' })) openBase();
    return screen.getByRole('list', { name: 'Base inventory' });
  };
  const expand = () =>
    fireEvent.click(
      within(survivorCard()).getByRole('button', { name: new RegExp(`^${fullName(human)}`) }),
    );

  it('shows the base starting supplies in a scrolling list', () => {
    render(<App />);
    const { baseInventory } = useGameStore.getState().game;
    expect(baseInventory.length).toBeGreaterThan(0);
    for (const s of baseInventory) expect(baseList()).toHaveTextContent(ITEMS[s.item].name);
    expect(baseList().closest('[data-scroll]')).toHaveClass('scroll-view');
  });

  it('moves an item from a survivor at base into the base inventory', () => {
    const first = human.inventory[0];
    if (!first) throw new Error('survivor has no items');
    const name = ITEMS[first.item].name;
    render(<App />);
    expand();
    const before = useGameStore.getState().game.baseInventory;
    fireEvent.click(within(survivorPanel()).getByRole('button', { name: `Move ${name} to Base` }));

    const after = useGameStore.getState().game;
    expect(after.humans[0]?.inventory).toHaveLength(human.inventory.length - 1);
    expect(totalItems(after.baseInventory)).toBe(totalItems(before) + first.quantity);
    fireEvent.click(within(survivorPanel()).getByRole('button', { name: 'Close' }));
    expect(baseList()).toHaveTextContent(name);
  });

  it('moves an item when its weight is clicked, like the move icon', () => {
    render(<App />);
    expand();
    const row = (name: string) =>
      within(within(survivorPanel()).getByRole('list', { name: 'Inventory' }))
        .getByText(name)
        .closest('li') as HTMLElement;
    // A single Cookbook: moves straight away.
    fireEvent.click(within(row('Cookbook')).getByTestId('item-weight'));
    expect(countItem(useGameStore.getState().game.humans[0]?.inventory ?? [], 'cookbook')).toBe(0);
    // Two Bandages: opens the same how-many picker as the icon.
    fireEvent.click(within(row('Bandages')).getByTestId('item-weight'));
    expect(screen.getByRole('button', { name: /^Move \d/ })).toBeInTheDocument();
  });

  it('disables transfers while the survivor is travelling', async () => {
    useGameStore.setState((s) => ({
      game: { ...s.game, locations: [{ ...location, distance: 3 }, ...s.game.locations.slice(1)] },
    }));
    render(<App />);
    await assignScout();
    endTurn(); // now travelling
    expand();
    const first = human.inventory[0];
    if (!first) throw new Error('survivor has no items');
    expect(
      within(survivorPanel()).getByRole('button', { name: `Move ${ITEMS[first.item].name}` }),
    ).toBeDisabled();
  });

  describe('card borders', () => {
    const scouted = (items = location.hidden.items): Location => ({
      ...location,
      scouted: true,
      hidden: { ...location.hidden, items },
    });
    /** Puts `place` on the board (optionally starting a mission there), then renders. */
    const show = (place: Location, kind?: 'scout' | 'visit') => {
      const { game } = useGameStore.getState();
      const board = {
        ...game,
        locations: game.locations.map((l) => (l.id === place.id ? place : l)),
      };
      useGameStore.setState({
        game: kind
          ? resolveTurn(board, [{ kind, locationId: place.id, humanIds: [human.id] }])
          : board,
      });
      render(<App />);
    };

    /** Takes every item from the location on the board (as a visiting group would). */
    const cleanOut = () => {
      useGameStore.setState((st) => ({
        game: {
          ...st.game,
          locations: st.game.locations.map((l) =>
            l.id === location.id ? { ...l, hidden: { ...l.hidden, items: [] } } : l,
          ),
        },
      }));
    };

    it('is bone, scouted or not', () => {
      show(location);
      expect(card()).toHaveClass('border-accent');
      act(() =>
        useGameStore.setState((s) => ({
          game: {
            ...s.game,
            locations: s.game.locations.map((l) => (l.id === location.id ? scouted() : l)),
          },
        })),
      );
      expect(card()).toHaveClass('border-accent');
    });

    it('is dull once nothing is left', () => {
      show(scouted([]));
      expect(card()).toHaveClass('border-line');
    });

    it('is amber while a group is out there, whatever is left', () => {
      // The group arrives while there are items, then takes everything.
      show(scouted(), 'visit');
      cleanOut();
      expect(card()).toHaveClass('border-home');
    });
  });
});
