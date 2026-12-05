// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { NpcAttitudeId, ZombieTierId } from '@/content';
import {
  addItem,
  countItem,
  fullName,
  newGame,
  resolveTurn,
  type GameState,
  type Human,
  type Location,
  type Npc,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { App } from '../../App';
import { endTurn } from '../../testing';

let location: Location;

/** h1 and h2 have just arrived at a location 1 turn away (5 rope, 3 bandages). */
function arriveAt(zombies: ZombieTierId, npc: Npc | null = null): GameState {
  const game = newGame('UI-VISIT');
  const first = game.locations[0];
  if (!first) throw new Error('no location');
  location = {
    ...first,
    distance: 1,
    hidden: {
      ...first.hidden,
      zombies,
      items: addItem(addItem([], 'cookbook', 5), 'bandages', 3),
      npc,
    },
  };
  const g = { ...game, locations: [location, ...game.locations.slice(1)] };
  return resolveTurn(g, [{ kind: 'visit', locationId: location.id, humanIds: ['h1', 'h2'] }]);
}

const card = () => screen.getByRole('article', { name: location.name });
const openPanel = () => {
  fireEvent.click(within(card()).getByRole('heading', { name: new RegExp(location.name) }));
  return screen.getByRole('dialog', { name: location.name });
};
const state = () => useGameStore.getState().game;

describe('Location panel', () => {
  it('opens from the location card once the group has arrived', () => {
    useGameStore.setState({ game: arriveAt('none'), orders: [], survivorPanel: null, tactics: {} });
    render(<App />);
    const panel = openPanel();
    expect(within(panel).getByRole('list', { name: 'Location items' })).toHaveTextContent(
      'Cookbook',
    );
    expect(within(panel).getByRole('region', { name: 'Your group' })).toHaveTextContent(
      state().humans[0]?.info.firstName ?? '',
    );
    expect(within(panel).getByTestId('alert-chance')).toHaveTextContent('0%');
  });

  it('opens when the card’s item list is clicked', () => {
    const first = newGame('UI-VISIT').locations[0];
    if (!first) throw new Error('no location');
    useGameStore.setState({
      game: newGame('UI-VISIT'),
      orders: [],
      survivorPanel: null,
      tactics: {},
    });
    useGameStore.setState((s) => ({
      game: {
        ...s.game,
        locations: s.game.locations.map((l, i) => (i === 0 ? { ...l, scouted: true } : l)),
      },
    }));
    render(<App />);
    const art = screen.getByRole('article', { name: first.name });
    fireEvent.click(within(art).getByRole('list', { name: 'Items found' }));
    expect(screen.getByRole('dialog', { name: first.name })).toBeVisible();
  });

  it('opens an overview from a card nobody is visiting, without the visit controls', () => {
    useGameStore.setState({
      game: newGame('UI-VISIT'),
      orders: [],
      survivorPanel: null,
      tactics: {},
    });
    render(<App />);
    const first = state().locations[0];
    if (!first) throw new Error('no location');
    fireEvent.click(screen.getByRole('heading', { name: new RegExp(first.name) }));
    const panel = screen.getByRole('dialog', { name: first.name });
    expect(within(panel).queryByRole('button', { name: 'Return home' })).toBeNull();
  });

  it("shows each group member's load against their capacity", () => {
    useGameStore.setState({ game: arriveAt('none'), orders: [], survivorPanel: null, tactics: {} });
    render(<App />);
    const panel = openPanel();
    for (const id of ['h1', 'h2']) {
      expect(within(panel).getByTestId(`load-${id}`)).toHaveTextContent(
        /Encumbrance [\d.]+ ?kg\/[\d.]+ ?kg/,
      );
    }
    const mine = within(panel).getByRole('list', {
      name: `${fullName(state().humans[0] as Human)}'s items`,
    });
    expect(within(mine).getAllByTestId('item-weight').length).toBeGreaterThan(0);
  });

  it('takes an item: choose who carries it and how many', async () => {
    useGameStore.setState({ game: arriveAt('none'), orders: [], survivorPanel: null, tactics: {} });
    render(<App />);
    const panel = openPanel();
    const rope = within(within(panel).getByRole('list', { name: 'Location items' }))
      .getAllByRole('listitem')
      .find((li) => li.textContent?.startsWith('Cookbook')) as HTMLElement;
    fireEvent.click(within(rope).getByRole('button', { name: 'Take Cookbook' }));
    const popover = await screen.findByRole('dialog', { name: 'Take Cookbook' });
    expect(within(popover).getByRole('slider')).toHaveValue('3'); // middle of 1–5
    expect(popover).toHaveTextContent('0% chance to alert the horde');
    fireEvent.click(within(popover).getByRole('button', { name: 'Take 3' }));
    expect(countItem(state().humans[0]?.inventory ?? [], 'cookbook')).toBe(3);
    expect(countItem(state().locations[0]?.hidden.items ?? [], 'cookbook')).toBe(2);
  });

  it('takes all similar items at once when nothing can be alerted', async () => {
    useGameStore.setState({ game: arriveAt('none'), orders: [], survivorPanel: null, tactics: {} });
    render(<App />);
    const panel = openPanel();
    const row = within(within(panel).getByRole('list', { name: 'Location items' }))
      .getAllByRole('listitem')
      .find((li) => li.textContent?.startsWith('Cookbook')) as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Take Cookbook' }));
    const popover = await screen.findByRole('dialog', { name: 'Take Cookbook' });
    fireEvent.click(within(popover).getByRole('button', { name: 'Take all similar' }));
    expect(countItem(state().humans[0]?.inventory ?? [], 'cookbook')).toBe(5);
    expect(countItem(state().locations[0]?.hidden.items ?? [], 'cookbook')).toBe(0);
  });

  it('shows Return home, not Commit, once the horde is dealt with', () => {
    useGameStore.setState({ game: arriveAt('none'), orders: [], survivorPanel: null, tactics: {} });
    render(<App />);
    const panel = openPanel();
    expect(within(panel).getByRole('button', { name: 'Return home' })).toBeEnabled();
    expect(within(panel).queryByRole('button', { name: 'Commit' })).not.toBeInTheDocument();
  });

  it('sends the group home', () => {
    useGameStore.setState({ game: arriveAt('none'), orders: [], survivorPanel: null, tactics: {} });
    render(<App />);
    fireEvent.click(within(openPanel()).getByRole('button', { name: 'Return home' }));
    expect(state().missions[0]?.leftSiteAtTurn).toBe(state().turnsElapsed);
  });
});

describe('Location panel with an alerted horde', () => {
  function withHorde(turnsElapsed?: number) {
    const game = arriveAt('many');
    useGameStore.setState({
      game: {
        ...game,
        turnsElapsed: turnsElapsed ?? game.turnsElapsed,
        missions: game.missions.map((m) => ({ ...m, encounter: { threat: 150 } })),
      },
      orders: [],
      survivorPanel: null,
      tactics: {},
    });
  }

  it('shows the horde, stops looting and blocks going home', () => {
    withHorde();
    render(<App />);
    expect(within(card()).getByRole('alert')).toHaveTextContent('Horde alerted!');
    expect(within(card()).queryByRole('button', { name: /Horde alerted/ })).toBeNull();
    const panel = openPanel();
    const horde = within(panel).getByTestId('encounter');
    expect(within(horde).getByTestId('threat')).toHaveTextContent('150');
    // Threat surfaces use the blood-red token; the location card glows red too.
    expect(horde).toHaveClass('border-blood', 'bg-blood/20');
    // (The open panel hides the page behind it from the accessibility tree.)
    expect(screen.getByRole('article', { name: location.name, hidden: true })).toHaveClass(
      'border-blood',
    );
    expect(within(horde).getByRole('radio', { name: /Fight/ })).toBeChecked();
    expect(within(panel).getAllByRole('button', { name: /^Take / })[0]).toBeDisabled();
    // Can't head home with a horde here: the button is "Commit" instead.
    expect(within(panel).queryByRole('button', { name: 'Return home' })).not.toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: 'Commit' })).toBeEnabled();
  });

  it('colours the horde size in the panel like it is outside: overwhelming is red', () => {
    const game = arriveAt('overwhelming');
    useGameStore.setState({ game, orders: [], survivorPanel: null, tactics: {} });
    render(<App />);
    const panel = openPanel();
    expect(within(panel).getByText('Overwhelming')).toHaveClass('text-danger');
  });

  it('Commit closes the panel like Close, without sending anyone home', () => {
    withHorde();
    render(<App />);
    const missionsBefore = state().missions;
    fireEvent.click(within(openPanel()).getByRole('button', { name: 'Commit' }));
    expect(screen.queryByRole('dialog', { name: location.name })).not.toBeInTheDocument();
    expect(state().missions).toEqual(missionsBefore); // nobody left; the horde is still there
    expect(state().missions[0]?.encounter).toBeDefined();
  });

  it('says so at night: fighting weaker, fleeing likelier', () => {
    withHorde(3);
    render(<App />);
    expect(within(openPanel()).getByTestId('night-note')).toHaveTextContent(
      'Dark: fighting is 10% weaker, and fleeing 10% likelier.',
    );
  });

  it('has no night note by day', () => {
    withHorde();
    render(<App />);
    expect(within(openPanel()).queryByTestId('night-note')).not.toBeInTheDocument();
  });

  it('uses the chosen tactic when the turn ends', () => {
    withHorde();
    render(<App />);
    const panel = openPanel();
    fireEvent.click(within(panel).getByRole('radio', { name: /Flee/ }));
    const missionId = state().missions[0]?.id ?? '';
    expect(useGameStore.getState().tactics[missionId]).toBe('flee');
    fireEvent.click(within(panel).getByRole('button', { name: 'Close' }));
    endTurn();
    // Either they got away or they were caught and fought: either way the log says so.
    expect(state().log.some((e) => /escaped|couldn’t get away/.test(e.message))).toBe(true);
    expect(useGameStore.getState().tactics).toEqual({});
  });

  describe('another survivor here', () => {
    /** Arrives where an NPC (one of the run's own candidates, renamed) waits. */
    const meet = (attitude: NpcAttitudeId) => {
      const other = newGame('UI-NPC').humans[0];
      if (!other) throw new Error('no human');
      const npc: Npc = { human: { ...other, id: 'npc-test' }, attitude };
      useGameStore.setState({
        game: arriveAt('none', npc),
        orders: [],
        survivorPanel: null,
        tactics: {},
      });
      render(<App />);
      return { npc, panel: openPanel() };
    };
    const npcSection = () => screen.getByRole('region', { name: 'Survivor here' });

    it('a friendly one offers to join, and joins the group when welcomed', () => {
      const { npc, panel } = meet('friendly');
      expect(npcSection()).toHaveTextContent(`${npc.human.info.firstName} offers to join`);
      fireEvent.click(
        within(panel).getByRole('button', { name: `Welcome ${npc.human.info.firstName}` }),
      );
      expect(screen.queryByRole('region', { name: 'Survivor here' })).not.toBeInTheDocument();
      expect(within(panel).getByRole('region', { name: 'Your group' })).toHaveTextContent(
        fullName(npc.human),
      );
    });

    it('a friendly one can be turned down', () => {
      const { npc, panel } = meet('friendly');
      fireEvent.click(within(panel).getByRole('button', { name: 'Turn down' }));
      expect(npcSection()).toHaveTextContent(`${npc.human.info.firstName} won’t join the group.`);
    });

    it('a neutral one can be asked once, showing the chance', () => {
      const { npc, panel } = meet('neutral');
      const first = npc.human.info.firstName;
      const ask = within(panel).getByRole('button', {
        name: new RegExp(`^Ask ${first} to join \\(\\d+%\\)$`),
      });
      fireEvent.click(ask);
      const joined = state().humans.some((h) => h.id === npc.human.id);
      if (joined) {
        expect(screen.queryByRole('region', { name: 'Survivor here' })).not.toBeInTheDocument();
      } else {
        expect(npcSection()).toHaveTextContent(`${first} won’t join the group.`);
      }
    });

    it('a hostile one can be attacked instead, starting the fight', () => {
      const { npc, panel } = meet('hostile');
      const first = npc.human.info.firstName;
      fireEvent.click(within(panel).getByRole('button', { name: `Attack ${first}` }));
      expect(screen.getByRole('region', { name: 'Hostile survivor' })).toBeInTheDocument();
    });

    it('a hostile one can be scared off, showing the chance; they leave, or attack if it fails', () => {
      const { npc, panel } = meet('hostile');
      const first = npc.human.info.firstName;
      expect(npcSection()).toHaveTextContent('Hostile');
      expect(within(panel).queryByRole('button', { name: /Welcome|Ask/ })).not.toBeInTheDocument();
      fireEvent.click(
        within(panel).getByRole('button', { name: new RegExp(`^Scare ${first} off \\(\\d+%\\)$`) }),
      );
      // They either left (the section is gone) or attacked (a fight with them is shown).
      const left = screen.queryByRole('region', { name: 'Survivor here' }) === null;
      const attacking = screen.queryByRole('region', { name: 'Hostile survivor' }) !== null;
      expect(left || attacking).toBe(true);
    });
  });
});
