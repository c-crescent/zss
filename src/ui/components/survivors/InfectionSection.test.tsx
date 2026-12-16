// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { addItem, newGame, type GameState, type Human, type Infection } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { SickWarning } from '../visit/SickWarning';
import { InfectionBar } from './InfectionBar';
import { SurvivorCard } from './SurvivorCard';
import { SurvivorPanel } from './SurvivorPanel';

const bite = (over: Partial<Infection> = {}): Infection => ({
  bittenAtTurn: 0,
  incubation: 12,
  site: 'leg',
  cutAttempted: false,
  cleanAttempted: false,
  suppressedFor: 0,
  suppressedTotal: 0,
  ...over,
});

/** h1 bitten as given and carrying `items`; h2 feels `bond` towards them; the game at `turn`. */
function show(opts: {
  turn?: number;
  infection?: Partial<Infection> | null;
  items?: Parameters<typeof addItem>[1][];
  bond?: number;
}): GameState {
  const game = newGame('INFECT-UI');
  let inventory: Human['inventory'] = [];
  for (const item of opts.items ?? []) inventory = addItem(inventory, item);
  const g: GameState = {
    ...game,
    turnsElapsed: opts.turn ?? 5,
    humans: game.humans.map((h) =>
      h.id === 'h1'
        ? {
            ...h,
            inventory,
            infection: opts.infection === null ? null : bite(opts.infection),
          }
        : h.id === 'h2'
          ? {
              ...h,
              info: { ...h.info, relationships: { ...h.info.relationships, h1: opts.bond ?? 0 } },
            }
          : h,
    ),
  };
  useGameStore.setState({ game: g, orders: [], rests: [], tactics: {}, survivorPanel: null });
  return g;
}
const h1 = () => useGameStore.getState().game.humans.find((h) => h.id === 'h1') as Human;

const renderAll = () =>
  render(
    <Tooltip.Provider>
      <SurvivorCard human={h1()} />
      <SurvivorPanel />
    </Tooltip.Provider>,
  );
const openPanel = () => {
  act(() => useGameStore.getState().openSurvivor('h1'));
  return screen.getByRole('dialog');
};

describe('the infection on the survivor card', () => {
  it('shows the stage and time left only while infected', () => {
    show({ infection: null });
    const { unmount } = renderAll();
    expect(screen.queryByTestId('card-infection')).toBeNull();
    unmount();

    show({});
    renderAll();
    expect(screen.getByTestId('card-infection')).toHaveTextContent(
      /^Feverish, 1 day 18 hours left/,
    );
    // What they're doing is still there for screen readers.
    expect(screen.getByTestId('survivor-status')).toHaveTextContent('At Base');
  });

  it('says when it is paused, and names Critical, not just by colour', () => {
    show({ infection: { suppressedFor: 4, suppressedTotal: 2 } });
    const { unmount } = renderAll();
    expect(screen.getByTestId('card-infection')).toHaveTextContent(', paused,');
    unmount();

    show({ turn: 10 });
    renderAll();
    expect(screen.getByTestId('card-infection')).toHaveTextContent(/^Critical/);
  });
});

describe('the infection bar and chip', () => {
  it('count up to turning, with the stage and time left in words', () => {
    show({});
    render(
      <Tooltip.Provider>
        <InfectionBar human={h1()} now={5} />
      </Tooltip.Provider>,
    );
    const bar = screen.getByRole('progressbar', { name: /^Infection: Feverish, about/ });
    expect(bar).toHaveAttribute('aria-valuenow', String(Math.round((5 / 12) * 100)));
    expect(screen.getByTestId('infection-chip')).toHaveTextContent(
      /Feverish · about 1 day 18 hours left/,
    );
  });

  it('say paused instead of moving, with the stripe', () => {
    show({ infection: { suppressedFor: 4, suppressedTotal: 2 } });
    render(
      <Tooltip.Provider>
        <InfectionBar human={h1()} now={5} />
      </Tooltip.Provider>,
    );
    expect(screen.getByRole('progressbar')).toHaveAttribute('data-paused', 'true');
    expect(screen.getByTestId('infection-chip')).toHaveTextContent('· paused');
  });
});

describe('the survivor panel’s Infection section', () => {
  it('is missing for a healthy survivor', () => {
    show({ infection: null });
    renderAll();
    const panel = openPanel();
    expect(within(panel).queryByRole('region', { name: 'Infection' })).toBeNull();
  });

  it('shows where the bite is, and says why each button is disabled', () => {
    show({ turn: 5 }); // Feverish: too late to clean; no Bandages
    renderAll();
    const section = within(openPanel()).getByRole('region', { name: 'Infection' });
    expect(section).toHaveTextContent('Bitten on the leg');
    expect(within(section).getByRole('button', { name: 'Clean wound' })).toBeDisabled();
    expect(within(section).getByRole('button', { name: 'Put down' })).toBeEnabled();
  });

  it('disables Amputate once they are too far gone', () => {
    show({ turn: 10, items: ['bandages'] }); // Critical
    renderAll();
    const section = within(openPanel()).getByRole('region', { name: 'Infection' });
    expect(within(section).getByRole('button', { name: 'Amputate' })).toBeDisabled();
  });

  it('cleans the wound with an Antiseptic in the window, at full health', () => {
    show({ turn: 1, infection: { bittenAtTurn: 0 }, items: ['antiseptic'] });
    renderAll();
    const section = within(openPanel()).getByRole('region', { name: 'Infection' });
    const clean = within(section).getByRole('button', { name: 'Clean wound' });
    expect(clean).toBeEnabled();
    fireEvent.click(clean);
    expect(h1().inventory.some((s) => s.item === 'antiseptic')).toBe(false);
    expect(useGameStore.getState().game.log.at(-1)?.message).toMatch(/cleaned the wound/);
  });

  it('asks before cutting: the odds without a Clinic, then does it with Bandages', () => {
    show({ turn: 2, infection: { bittenAtTurn: 1 }, items: ['bandages'] });
    renderAll();
    const section = within(openPanel()).getByRole('region', { name: 'Infection' });
    fireEvent.click(within(section).getByRole('button', { name: 'Amputate' }));
    const dialog = screen.getByRole('dialog', { name: /Cut out .+’s bite\?/ });
    expect(dialog).toHaveTextContent(/It costs \d+ health, \d+ trauma and 2 Speed for good/);
    expect(dialog).toHaveTextContent(/\d+% to succeed/);
    expect(dialog).toHaveTextContent(/On a miss .+ the infection stays/);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Go back' }));
    expect(h1().inventory.some((s) => s.item === 'bandages')).toBe(true); // nothing happened

    fireEvent.click(within(section).getByRole('button', { name: 'Amputate' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cut it out' }));
    expect(h1().inventory.some((s) => s.item === 'bandages')).toBe(false);
  });

  it('asks before putting down, naming who will be shaken, then does it', () => {
    show({ bond: 70 });
    renderAll();
    const section = within(openPanel()).getByRole('region', { name: 'Infection' });
    fireEvent.click(within(section).getByRole('button', { name: 'Put down' }));
    const dialog = screen.getByRole('dialog', { name: /^Put .+ down\?/ });
    const buddy = useGameStore.getState().game.humans.find((h) => h.id === 'h2');
    expect(dialog).toHaveTextContent(`${buddy?.info.firstName} (+2 trauma)`);
    expect(dialog).toHaveTextContent('can’t be undone');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Put them down' }));
    expect(useGameStore.getState().game.humans.some((h) => h.id === 'h1')).toBe(false);
    expect(useGameStore.getState().game.fallen.at(-1)?.cause).toBe('Put down after a bite');
  });
});

describe('infection elsewhere on the board', () => {
  it('warns about a Feverish or Critical group member, not a Bitten one', () => {
    show({});
    const { rerender } = render(<SickWarning human={h1()} now={5} />);
    expect(screen.getByRole('status')).toHaveTextContent('fights at three quarters strength');
    rerender(<SickWarning human={h1()} now={10} />);
    expect(screen.getByRole('status')).toHaveTextContent('can’t fight');
    rerender(<SickWarning human={h1()} now={1} />);
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('the Infection section in the panel', () => {
  it('names the section once and writes out why actions are unavailable', () => {
    show({ turn: 5 }); // too late to clean, and no Bandages
    renderAll();
    const section = within(openPanel()).getByTestId('infection-section');
    expect(within(section).getAllByText('Infection')).toHaveLength(1);
    const why = within(section).getByRole('list', { name: 'Why some actions are unavailable' });
    expect(why).toHaveTextContent('Clean wound: Too late to clean');
    expect(why).not.toHaveTextContent('Put down:');
  });
});
