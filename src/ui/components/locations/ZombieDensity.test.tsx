// @vitest-environment jsdom
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen } from '@testing-library/react';
import { COMBAT_RULES, ZOMBIE_TIERS } from '@/content';
import { ZombieDensity } from './ZombieDensity';

describe('ZombieDensity', () => {
  it('shows the density in its colour and the horde strength on focus', async () => {
    render(
      <Tooltip.Provider delayDuration={0}>
        <ZombieDensity zombies="many" />
      </Tooltip.Provider>,
    );
    const strength = COMBAT_RULES.threatPerTier * ZOMBIE_TIERS.many.tier;
    const label = screen.getByLabelText(`${ZOMBIE_TIERS.many.name}, horde strength ${strength}`);
    expect(label).toHaveTextContent(ZOMBIE_TIERS.many.name);
    expect(label).toHaveClass('text-warn');
    fireEvent.focus(label);
    expect((await screen.findAllByText(`Horde strength: ${strength}`)).length).toBeGreaterThan(0);
  });
});
