// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import type { ReactNode } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ITEMS, type ItemId } from '@/content';
import {
  GAME_OVER_REASON,
  newGame,
  skillValue,
  statMax,
  type GameState,
  type Human,
  type InventoryStack,
} from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { ItemRow } from './ItemRow';

const fresh = newGame('UI-ITEMROW');
const first = fresh.humans[0] as Human;

/** Puts h1 in the store with exactly this inventory (and any stat changes). */
function setup(inventory: InventoryStack[], stats: Partial<Human['stats']> = {}): Human {
  const h: Human = { ...first, inventory, stats: { ...first.stats, ...stats } };
  useGameStore.setState({
    game: { ...fresh, humans: [h, ...fresh.humans.slice(1)] },
    orders: [],
    tactics: {},
    survivorPanel: null,
  });
  return h;
}

const me = (): Human => useGameStore.getState().game.humans.find((h) => h.id === first.id) ?? first;

/** Renders one row; `usable` makes it a row of h1's own inventory at `index`. */
function renderRow(
  stack: InventoryStack,
  opts: { usable?: number; action?: ReactNode; priced?: boolean } = {},
) {
  return render(
    <Tooltip.Provider>
      <ul>
        <ItemRow
          stack={stack}
          priced={opts.priced ?? false}
          action={opts.action}
          {...(opts.usable === undefined
            ? {}
            : { usableBy: { humanId: first.id, stackIndex: opts.usable } })}
        />
      </ul>
    </Tooltip.Provider>,
  );
}

const weapon = (item: ItemId, durability: number, equipped = false): InventoryStack => ({
  item,
  quantity: 1,
  durability,
  ...(equipped ? { equipped: true } : {}),
});

describe('ItemRow display', () => {
  it('shows a count, the category and the total weight for stackable items', () => {
    setup([]);
    renderRow({ item: 'cookbook', quantity: 4 });
    const row = screen.getByRole('listitem');
    expect(within(row).getByLabelText('Quantity 4')).toHaveTextContent('×4');
    expect(row).toHaveTextContent('Consumable');
    expect(within(row).getByTestId('item-weight')).toHaveTextContent('3.2 kg'); // 4 × 0.8
    expect(within(row).queryByTestId('durability')).toBeNull();
  });

  it('shows what one is worth instead of its weight when trading', () => {
    setup([]);
    renderRow({ item: 'cookbook', quantity: 4 }, { priced: true });
    expect(screen.getByRole('listitem')).toHaveTextContent(`$${ITEMS.cookbook.value} each`);
    expect(screen.queryByTestId('item-weight')).toBeNull();
  });

  it('shows durability and plain damage for a weapon not in a survivor’s inventory', () => {
    setup([]);
    renderRow(weapon('crowbar', 100));
    const row = screen.getByRole('listitem');
    expect(within(row).getByTestId('durability')).toHaveTextContent('100/100');
    expect(within(row).getByTestId('durability')).not.toHaveClass('text-warn');
    expect(within(row).getByTestId('damage')).toHaveTextContent(`${ITEMS.crowbar.damage} dmg`);
    expect(within(row).getByTestId('damage')).toHaveAccessibleName(
      `Damage ${ITEMS.crowbar.damage}`,
    );
    expect(within(row).queryByLabelText(/^Quantity/)).toBeNull();
    expect(row).toHaveTextContent('Melee');
    // Not a survivor's own row: the name is not a button.
    expect(within(row).queryByRole('button')).toBeNull();
  });

  it('turns durability yellow once it is at half or less', () => {
    setup([]);
    renderRow(weapon('crowbar', 50));
    expect(screen.getByTestId('durability')).toHaveTextContent('50/100');
    expect(screen.getByTestId('durability')).toHaveClass('text-warn');
  });

  it('shows durability for vehicles, but no damage, count or weight', () => {
    setup([]);
    renderRow({ item: 'familySedan', quantity: 1, durability: 30 });
    const row = screen.getByRole('listitem');
    expect(within(row).getByTestId('durability')).toHaveTextContent('30/130');
    expect(within(row).queryByTestId('damage')).toBeNull();
    expect(within(row).queryByTestId('item-weight')).toBeNull();
    expect(within(row).queryByLabelText(/^Quantity/)).toBeNull();
  });

  it('shows how long food has left, in yellow when it is about to spoil', () => {
    setup([]);
    const { unmount } = renderRow({ item: 'bread', quantity: 1, expiresAtTurn: 16 });
    expect(screen.getByTestId('spoils-in')).toHaveTextContent('spoils in 4 days');
    expect(screen.getByTestId('spoils-in')).not.toHaveClass('text-warn');
    unmount();
    renderRow({ item: 'bread', quantity: 1, expiresAtTurn: 3 });
    expect(screen.getByTestId('spoils-in')).toHaveTextContent('spoils in 18 hours');
    expect(screen.getByTestId('spoils-in')).toHaveClass('text-warn');
  });

  it('shows item details on hover', async () => {
    setup([]);
    renderRow({ item: 'cookbook', quantity: 2 });
    fireEvent.focus(screen.getByText('Cookbook'));
    expect((await screen.findAllByText(/\$15 each \(\$30\)/)).length).toBeGreaterThan(0);
  });
});

describe('ItemRow weapons in a survivor’s inventory', () => {
  it('marks the equipped weapon with Equipped, shows base + skill damage, and offers no equip', () => {
    const inv = [weapon('crowbar', 100, true)];
    const h = setup(inv);
    renderRow(inv[0] as InventoryStack, { usable: 0 });
    const row = screen.getByRole('listitem');
    expect(within(row).getByTitle('Equipped: fights with this')).toHaveTextContent('Equipped');
    const skill = skillValue(h, 'meleeWeapons');
    expect(within(row).getByTestId('damage')).toHaveTextContent(
      `${ITEMS.crowbar.damage} + ${skill} dmg`,
    );
    expect(within(row).getByTestId('damage')).toHaveAccessibleName(
      `Damage ${ITEMS.crowbar.damage} + Melee Weapons ${skill}`,
    );
    expect(within(row).queryByRole('button', { name: /Equip/ })).toBeNull();
  });

  it('equips an unequipped weapon when its name is clicked', () => {
    const inv = [weapon('crowbar', 100, true), weapon('kitchenKnife', 30)];
    setup(inv);
    renderRow(inv[1] as InventoryStack, { usable: 1 });
    expect(screen.queryByText('Equipped')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Equip Kitchen Knife' }));
    expect(me().inventory[1]?.equipped).toBe(true);
    expect(me().inventory[0]?.equipped).toBeFalsy();
  });

  it('cannot equip a broken weapon, and says why', async () => {
    const inv = [weapon('crowbar', 100, true), weapon('kitchenKnife', 0)];
    setup(inv);
    renderRow(inv[1] as InventoryStack, { usable: 1 });
    const button = screen.getByRole('button', { name: 'Equip Kitchen Knife' });
    expect(button).toBeDisabled();
    expect(screen.getByTestId('durability')).toHaveClass('text-warn');
    fireEvent.focus(button.parentElement as HTMLElement);
    expect((await screen.findAllByText('It’s broken.')).length).toBeGreaterThan(0);
  });
});

describe('ItemRow food in a survivor’s inventory', () => {
  it('eats one when clicked, with a hint of what it restores', async () => {
    const inv: InventoryStack[] = [{ item: 'cannedBeans', quantity: 2, expiresAtTurn: 1000 }];
    setup(inv, { hunger: 30 });
    renderRow(inv[0] as InventoryStack, { usable: 0 });
    const button = screen.getByRole('button', { name: 'Eat Canned Beans' });
    fireEvent.focus(button);
    expect((await screen.findAllByText('Eat one: +25 hunger.')).length).toBeGreaterThan(0);
    fireEvent.click(button);
    expect(me().stats.hunger).toBe(Math.min(statMax(first, 'hunger'), 55));
    expect(me().inventory[0]?.quantity).toBe(1);
  });

  it('says Drink for drinks', () => {
    const inv: InventoryStack[] = [{ item: 'waterBottle', quantity: 1, expiresAtTurn: 1000 }];
    setup(inv, { thirst: 10 });
    renderRow(inv[0] as InventoryStack, { usable: 0 });
    fireEvent.click(screen.getByRole('button', { name: 'Drink Water Bottle' }));
    expect(me().stats.thirst).toBe(Math.min(statMax(first, 'thirst'), 50));
  });

  it('is disabled when they are too full', () => {
    const inv: InventoryStack[] = [{ item: 'cannedBeans', quantity: 1, expiresAtTurn: 1000 }];
    setup(inv, { hunger: statMax(first, 'hunger') });
    renderRow(inv[0] as InventoryStack, { usable: 0 });
    expect(screen.getByRole('button', { name: 'Eat Canned Beans' })).toBeDisabled();
  });

  it('is not clickable outside a survivor’s own inventory', () => {
    setup([]);
    renderRow({ item: 'cannedBeans', quantity: 1, expiresAtTurn: 1000 });
    expect(screen.queryByRole('button', { name: 'Eat Canned Beans' })).toBeNull();
  });
});

describe('ItemRow medicine in a survivor’s inventory', () => {
  it('is disabled when there is nothing to heal, with the reason', async () => {
    const inv: InventoryStack[] = [{ item: 'bandages', quantity: 2 }];
    setup(inv, { trauma: 0, health: statMax(first, 'health') });
    renderRow(inv[0] as InventoryStack, { usable: 0 });
    const button = screen.getByRole('button', { name: 'Use Bandages' });
    expect(button).toBeDisabled();
    fireEvent.focus(button.parentElement as HTMLElement);
    expect(
      (await screen.findAllByText(`${first.info.firstName} has nothing to heal.`)).length,
    ).toBeGreaterThan(0);
  });

  it('uses one when clicked: −1 trauma, +15 health plus their Medicine skill', async () => {
    const inv: InventoryStack[] = [{ item: 'bandages', quantity: 2 }];
    const max = statMax(first, 'health');
    const medicine = skillValue(first, 'medicine');
    setup(inv, { trauma: 2, health: 1 });
    renderRow(inv[0] as InventoryStack, { usable: 0 });
    const button = screen.getByRole('button', { name: 'Use Bandages' });
    fireEvent.focus(button);
    expect(
      (
        await screen.findAllByText(
          `Use one: −1 trauma, +${15 + medicine} health (15 × trauma healed + Medicine = 15 × 1 + ${medicine}).`,
        )
      ).length,
    ).toBeGreaterThan(0);
    fireEvent.click(button);
    expect(me().stats.trauma).toBe(1);
    expect(me().stats.health).toBe(Math.min(max, 1 + 15 + medicine));
    expect(me().inventory[0]?.quantity).toBe(1);
  });
});

describe('ItemRow repair supplies in a survivor’s inventory', () => {
  it('repairs the damaged weapon of its type when clicked', async () => {
    const inv: InventoryStack[] = [weapon('crowbar', 40, true), { item: 'whetstone', quantity: 2 }];
    setup(inv);
    renderRow(inv[1] as InventoryStack, { usable: 1 });
    const button = screen.getByRole('button', { name: 'Repair with Whetstone' });
    fireEvent.focus(button);
    expect(
      (await screen.findAllByText('Repair: +50 durability to their Crowbar.')).length,
    ).toBeGreaterThan(0);
    fireEvent.click(button);
    expect(me().inventory[0]?.durability).toBe(90);
    expect(me().inventory[1]?.quantity).toBe(1);
  });

  it('is disabled when no weapon of its type needs repairing', async () => {
    const inv: InventoryStack[] = [
      weapon('crowbar', 100, true),
      { item: 'whetstone', quantity: 1 },
    ];
    setup(inv);
    renderRow(inv[1] as InventoryStack, { usable: 1 });
    const button = screen.getByRole('button', { name: 'Repair with Whetstone' });
    expect(button).toBeDisabled();
    fireEvent.focus(button.parentElement as HTMLElement);
    expect(
      (await screen.findAllByText('No melee weapon here needs repairing.')).length,
    ).toBeGreaterThan(0);
    fireEvent.click(button);
    expect(me().inventory[1]?.quantity).toBe(1);
  });
});

describe('ItemRow gas cans in a survivor’s inventory', () => {
  it('refuels the survivor’s vehicle when clicked', async () => {
    const inv: InventoryStack[] = [
      { item: 'hatchback', quantity: 1, durability: 30 },
      { item: 'gasCan', quantity: 1 },
    ];
    setup(inv);
    renderRow(inv[1] as InventoryStack, { usable: 1 });
    const button = screen.getByRole('button', { name: 'Refuel with Gas Can' });
    fireEvent.focus(button);
    expect(
      (await screen.findAllByText('Refuel: +50 durability to their Volkmann Pixel (hatchback).'))
        .length,
    ).toBeGreaterThan(0);
    fireEvent.click(button);
    expect(me().inventory[0]?.durability).toBe(80);
    expect(me().inventory.some((s) => s.item === 'gasCan')).toBe(false);
  });

  it('is disabled without a vehicle that needs fuel', () => {
    const inv: InventoryStack[] = [{ item: 'gasCan', quantity: 1 }];
    setup(inv);
    renderRow(inv[0] as InventoryStack, { usable: 0 });
    expect(screen.getByRole('button', { name: 'Refuel with Gas Can' })).toBeDisabled();
  });
});

describe('ItemRow action', () => {
  it('clicking the weight presses the row’s action button', () => {
    setup([]);
    const onClick = vi.fn();
    renderRow(
      { item: 'cookbook', quantity: 1 },
      {
        action: (
          <button type="button" onClick={onClick}>
            Act
          </button>
        ),
      },
    );
    fireEvent.click(screen.getByTestId('item-weight'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('does not press a disabled action button', () => {
    setup([]);
    const onClick = vi.fn();
    renderRow(
      { item: 'cookbook', quantity: 1 },
      {
        action: (
          <button type="button" disabled onClick={onClick}>
            Act
          </button>
        ),
      },
    );
    fireEvent.click(screen.getByTestId('item-weight'));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('ItemRow once the run is over', () => {
  it('disables using medicine and equipping weapons with the game-over reason', async () => {
    const inv: InventoryStack[] = [weapon('kitchenKnife', 30), { item: 'bandages', quantity: 1 }];
    setup(inv, { trauma: 2 });
    const over: GameState = { ...useGameStore.getState().game, humans: [] };
    useGameStore.setState({ game: over });
    render(
      <Tooltip.Provider>
        <ul>
          <ItemRow
            stack={inv[0] as InventoryStack}
            usableBy={{ humanId: first.id, stackIndex: 0 }}
          />
          <ItemRow
            stack={inv[1] as InventoryStack}
            usableBy={{ humanId: first.id, stackIndex: 1 }}
          />
        </ul>
      </Tooltip.Provider>,
    );
    expect(screen.getByRole('button', { name: 'Equip Kitchen Knife' })).toBeDisabled();
    const use = screen.getByRole('button', { name: 'Use Bandages' });
    expect(use).toBeDisabled();
    fireEvent.focus(use.parentElement as HTMLElement);
    expect((await screen.findAllByText(GAME_OVER_REASON)).length).toBeGreaterThan(0);
  });
});

describe('skill items in a survivor’s inventory', () => {
  it('studies one on click: +1 to its skill, and one used up', () => {
    const inv: InventoryStack[] = [{ item: 'cookbook', quantity: 2 }];
    const before = skillValue(setup(inv), 'cooking');
    renderRow(inv[0] as InventoryStack, { usable: 0 });
    fireEvent.click(screen.getByRole('button', { name: 'Study Cookbook' }));
    expect(skillValue(me(), 'cooking')).toBe(before + 1);
    expect(me().inventory).toEqual([{ item: 'cookbook', quantity: 1 }]);
  });

  it('is disabled once the skill can’t go higher', () => {
    const inv: InventoryStack[] = [{ item: 'cookbook', quantity: 1 }];
    const h = setup(inv);
    useGameStore.setState({
      game: {
        ...fresh,
        humans: [
          { ...h, trainedSkills: { ...h.trainedSkills, cooking: 80 } },
          ...fresh.humans.slice(1),
        ],
      },
    });
    renderRow(inv[0] as InventoryStack, { usable: 0 });
    expect(screen.getByRole('button', { name: 'Study Cookbook' })).toBeDisabled();
  });
});

describe('weapon names by tier', () => {
  it('colours a weapon’s name by its tier, whether it can be equipped or not', () => {
    const inv: InventoryStack[] = [weapon('crowbar', 100), weapon('assaultRifle', 100, true)];
    setup(inv);
    renderRow(inv[0] as InventoryStack, { usable: 0 });
    expect(screen.getByRole('button', { name: 'Equip Crowbar' })).toHaveClass('text-tier-2');
    renderRow(inv[1] as InventoryStack, { usable: 1 });
    expect(screen.getByText('Assault Rifle')).toHaveClass('text-tier-4');
  });

  it('leaves Tier 1 plain', () => {
    const inv: InventoryStack[] = [weapon('kitchenKnife', 30)];
    setup(inv);
    renderRow(inv[0] as InventoryStack, { usable: 0 });
    const button = screen.getByRole('button', { name: 'Equip Kitchen Knife' });
    expect(button).toHaveClass('text-ink');
    expect(button.className).not.toMatch(/text-tier/);
  });
});

describe('ItemRow on a touch screen', () => {
  const tap = (el: HTMLElement) => {
    fireEvent.pointerDown(el, { pointerType: 'touch' });
    fireEvent.pointerUp(el, { pointerType: 'touch' });
    fireEvent.click(el);
  };

  it('opens the details on a tap, with a button that eats it', async () => {
    const inv: InventoryStack[] = [{ item: 'cannedBeans', quantity: 2, expiresAtTurn: 1000 }];
    setup(inv, { hunger: 30 });
    renderRow(inv[0] as InventoryStack, { usable: 0 });
    tap(screen.getByRole('button', { name: 'Eat Canned Beans' }));
    const panel = await screen.findByRole('dialog', { name: 'Canned Beans' });
    expect(panel).toHaveTextContent(ITEMS.cannedBeans.description);
    expect(panel).toHaveTextContent('Eat one: +25 hunger.');
    expect(me().inventory[0]?.quantity).toBe(2);
    fireEvent.click(within(panel).getByRole('button', { name: 'Eat one' }));
    expect(me().inventory[0]?.quantity).toBe(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows why an item can’t be used on a tap, without a panel', async () => {
    const inv: InventoryStack[] = [{ item: 'cannedBeans', quantity: 1, expiresAtTurn: 1000 }];
    setup(inv, { hunger: statMax(first, 'hunger') });
    renderRow(inv[0] as InventoryStack, { usable: 0 });
    const around = screen.getByRole('button', { name: 'Eat Canned Beans' })
      .parentElement as HTMLElement;
    fireEvent.pointerDown(around, { pointerType: 'touch' });
    fireEvent.pointerUp(around, { pointerType: 'touch' });
    expect(await screen.findByRole('tooltip')).toHaveTextContent(/too full to eat it/);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
