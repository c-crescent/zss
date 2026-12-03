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
    expect(d.Damage).toBe(String(ITEMS.crowbar.damage));
  });

  it('vehicle: durability and the one-per-survivor limit, but no weight', () => {
    const d = details({ item: 'familySedan', quantity: 1 });
    expect(d.Durability).toBe('130 / 130'); // full when no durability is stored
    expect(d.Limit).toBe('One per survivor');
    expect(d).not.toHaveProperty('Weight');
    expect(d.Value).toBe('$1,800');
  });

  it('weapons: notes a daytime damage multiplier', () => {
    expect(details({ item: 'galatine', quantity: 1, durability: 180 })['By day']).toBe(
      '×2 damage (Dawn and Noon)',
    );
  });

  it('weapons: notes a weapon that mends itself', () => {
    expect(details({ item: 'ameNoNuboko', quantity: 1, durability: 50 }).Mends).toBe(
      '+20 durability every turn',
    );
  });

  it('weapons: notes a Stealth bonus', () => {
    expect(details({ item: 'sharkha', quantity: 1, durability: 90 }).Stealth).toBe(
      `+${ITEMS.sharkha.skillBonus.stealth} while equipped`,
    );
  });

  it('weapons: notes extra damage for the wielder’s age', () => {
    expect(details({ item: 'lyudmila', quantity: 1, durability: 110 })['By age']).toBe(
      '+1 damage per 3 years of the wielder’s age',
    );
  });

  it('weapons: notes an Intimidate bonus', () => {
    expect(details({ item: 'firstAmendment', quantity: 1, durability: 90 }).Intimidate).toBe(
      '+40 while equipped',
    );
  });

  it('weapons: notes extra damage per trauma', () => {
    expect(details({ item: 'postTrauma', quantity: 1, durability: 120 })['By trauma']).toBe(
      '+10 damage per trauma suffered',
    );
  });

  it('weapons: notes a weapon that heals its wielder', () => {
    expect(details({ item: 'redRain', quantity: 1, durability: 85 }).Heals).toBe(
      '+10 health every turn its wielder fights',
    );
  });

  it('weapons: notes a weapon that slows hunger and thirst', () => {
    expect(details({ item: 'birdOfPrey', quantity: 1, durability: 70 }).Needs).toBe(
      'Hunger and thirst fall 50% slower while equipped',
    );
  });

  it('weapons: no daytime line for an ordinary weapon', () => {
    expect(details({ item: 'crowbar', quantity: 1, durability: 100 })).not.toHaveProperty('By day');
  });

  it('weapons: the tier, and Tier 5 shown as Unique', () => {
    expect(details({ item: 'crowbar', quantity: 1, durability: 100 }).Tier).toBe('2');
    expect(details({ item: 'heavensWill', quantity: 1, durability: 140 }).Tier).toBe('Unique');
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
