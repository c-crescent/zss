// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { ITEMS } from '@/content';
import type { InventoryStack } from '@/sim';
import { ItemTip } from './ItemTip';

/** The tooltip's details as "term: value" pairs. */
function details(stack: InventoryStack, turnsLeft?: number): Record<string, string> {
  render(<ItemTip stack={stack} turnsLeft={turnsLeft} />);
  const terms = screen.getAllByRole('term');
  const values = screen.getAllByRole('definition');
  return Object.fromEntries(
    terms.map((t, i) => [t.textContent ?? '', values[i]?.textContent ?? '']),
  );
}

describe('ItemTip', () => {
  it('food: what it restores and how long it keeps (full shelf life with no turns given)', () => {
    expect(details({ item: 'cannedSoup', quantity: 1 })).toEqual({
      Type: 'Food',
      Restores: '+15 hunger, +10 thirst',
      Keeps: '336 days', // 1344 turns × 6 hours
      Value: '$3',
      Weight: '0.4 kg',
    });
  });

  it('food: how long is left when it is known', () => {
    expect(details({ item: 'bread', quantity: 1, expiresAtTurn: 5 }, 5).Keeps).toBe(
      '1 day 6 hours left',
    );
  });

  it('food that never spoils says so', () => {
    expect(details({ item: 'waterBottle', quantity: 1 }).Keeps).toBe('Never spoils');
  });

  it('medicine: trauma healed and health per use', () => {
    expect(details({ item: 'firstAidKit', quantity: 1 }).Heals).toBe(
      '3 trauma, +45 health per use, plus the user’s Medicine skill',
    );
  });

  it('weapon: current / max durability and damage', () => {
    const d = details({ item: 'crowbar', quantity: 1, durability: 40 });
    expect(d.Type).toBe('Melee');
    expect(d.Durability).toBe('40 / 100');
    expect(d.Damage).toBe('15');
  });

  it('vehicle: durability and the one-per-survivor limit, but no weight', () => {
    const d = details({ item: 'familySedan', quantity: 1 });
    expect(d.Durability).toBe('130 / 130'); // full when no durability is stored
    expect(d.Limit).toBe('One per survivor');
    expect(d).not.toHaveProperty('Weight');
    expect(d.Value).toBe('$3,600');
  });

  it('a stack: value each with the total, and weight as quantity × each', () => {
    const d = details({ item: 'cookbook', quantity: 3 });
    expect(d.Value).toBe('$15 each ($45)');
    expect(d.Weight).toBe('3 × 0.8 kg = 2.4 kg');
  });

  it('shows the description', () => {
    render(<ItemTip stack={{ item: 'cookbook', quantity: 1 }} />);
    expect(screen.getByText(ITEMS.cookbook.description)).toBeInTheDocument();
  });
});
