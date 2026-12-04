// @vitest-environment jsdom
import * as Tooltip from '@radix-ui/react-tooltip';
import { fireEvent, render, screen } from '@testing-library/react';
import { NPC_ATTITUDE_IDS, NPC_ATTITUDES } from '@/content';
import { NpcAttitudeTag } from './NpcAttitudeTag';

describe('NPC attitude tag', () => {
  it.each(NPC_ATTITUDE_IDS)('explains what to expect from a %s survivor on hover', async (id) => {
    render(
      <Tooltip.Provider>
        <NpcAttitudeTag attitude={id} parens />
      </Tooltip.Provider>,
    );
    fireEvent.focus(screen.getByText(`(${NPC_ATTITUDES[id].name})`));
    expect((await screen.findAllByText(NPC_ATTITUDES[id].hint)).length).toBeGreaterThan(0);
  });

  it('warns of an attack, offers recruiting, or says they will ask', () => {
    expect(NPC_ATTITUDES.hostile.hint).toMatch(/attack/);
    expect(NPC_ATTITUDES.neutral.hint).toMatch(/recruit/i);
    expect(NPC_ATTITUDES.friendly.hint).toMatch(/ask to join/);
  });
});
