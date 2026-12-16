// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import * as Tooltip from '@radix-ui/react-tooltip';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { fullName, newGame, type GameState } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { pictureToThumbnail } from '../../thumbnail';
import { SurvivorPanel } from './SurvivorPanel';
import { ColourTagPicker } from './ColourTagPicker';
import { SurvivorRoster } from './SurvivorRoster';

vi.mock('../../thumbnail', () => ({
  pictureToThumbnail: vi.fn(async () => 'data:image/png;base64,iVBORw0KGgoQUJD'),
}));

const show = (game: GameState) => {
  useGameStore.setState({ game, orders: [], tactics: {}, survivorPanel: null });
  render(
    <Tooltip.Provider>
      <SurvivorRoster />
      <SurvivorPanel />
    </Tooltip.Provider>,
  );
};

const game = newGame('COLOUR-TAG-UI');
const first = game.humans[0];
if (!first) throw new Error('no survivors');
const name = fullName(first);
const card = () => screen.getByRole('article', { name, hidden: true });
/** The customise button, in the survivor's sheet (opened if it isn't). */
const chevron = (of = first) => {
  if (!screen.queryByRole('dialog', { name: fullName(of) }))
    act(() => useGameStore.getState().openSurvivor(of.id));
  return screen.getByRole('button', { name: `Colour tag for ${fullName(of)}` });
};
/** Pictures and tags shown on their card in the crew strip, behind the sheet. */
const onCard = (label: string | RegExp) =>
  within(card()).queryAllByRole('img', { name: label, hidden: true });

describe('colour tags', () => {
  it('starts with an empty chevron and no tag on the card', () => {
    show(game);
    expect(chevron()).toHaveAttribute('title', 'Customise survivor');
    expect(onCard(/tag$/)).toHaveLength(0);
  });

  it('picks one of 20 colours, then shows it beside the name on their card', () => {
    show(game);
    fireEvent.click(chevron());
    const grid = screen.getByRole('dialog', { name: `Colour tags for ${name}` });
    const swatches = within(grid)
      .getAllByRole('button')
      .filter((b) => b.textContent === '' && b.hasAttribute('aria-pressed'));
    expect(swatches).toHaveLength(20);
    fireEvent.click(within(grid).getByRole('button', { name: 'Teal' }));

    expect(useGameStore.getState().game.humans[0]?.colourTag).toBe('teal');
    expect(chevron()).toHaveAttribute('title', 'Customise survivor');
    expect(onCard('Teal tag')).toHaveLength(1);
  });

  it('clears a tag with No tag', () => {
    show({
      ...game,
      humans: game.humans.map((h, i) => (i === 0 ? { ...h, colourTag: 'rose' as const } : h)),
    });
    fireEvent.click(chevron());
    fireEvent.click(screen.getByRole('button', { name: 'No tag' }));
    expect(useGameStore.getState().game.humans[0]?.colourTag).toBeNull();
    expect(onCard('Rose tag')).toHaveLength(0);
  });

  it('cannot be changed once the game is over', () => {
    useGameStore.setState({ game: { ...game, humans: [] } });
    render(<ColourTagPicker human={first} />);
    expect(screen.getByRole('button', { name: `Colour tag for ${name}` })).toBeDisabled();
  });

  it('adds a chosen picture to the library, shows it, and reuses it for another survivor', async () => {
    show(game);
    chevron(); // the file picker comes with the button
    const file = new File(['x'], 'me.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByLabelText(`Picture file for ${name}`), {
      target: { files: [file] },
    });
    await waitFor(() => expect(useGameStore.getState().game.thumbnails).toHaveLength(1));
    expect(pictureToThumbnail).toHaveBeenCalledWith(file);
    expect(useGameStore.getState().game.humans[0]?.thumbnail).toBe(
      'data:image/png;base64,iVBORw0KGgoQUJD',
    );
    // The picture replaces the chevron: an image in the button, no chevron.
    expect(chevron().querySelector('img')).not.toBeNull();
    expect(chevron().querySelector('svg')).toBeNull();

    // Another survivor picks it from the library.
    const second = game.humans[1];
    if (!second) throw new Error('no second survivor');
    fireEvent.click(chevron(second));
    fireEvent.click(screen.getByRole('button', { name: 'Use saved picture 1' }));
    expect(useGameStore.getState().game.humans[1]?.thumbnail).toBe(
      'data:image/png;base64,iVBORw0KGgoQUJD',
    );
    expect(useGameStore.getState().game.thumbnails).toHaveLength(1);
  });

  it('clears a picture with No picture, keeping it in the library', () => {
    const url = 'data:image/png;base64,iVBORw0KGgoQUJD';
    show({
      ...game,
      thumbnails: [url],
      humans: game.humans.map((h, i) => (i === 0 ? { ...h, thumbnail: url } : h)),
    });
    fireEvent.click(chevron());
    fireEvent.click(screen.getByRole('button', { name: 'No picture' }));
    expect(useGameStore.getState().game.humans[0]?.thumbnail).toBeNull();
    expect(useGameStore.getState().game.thumbnails).toEqual([url]);
  });

  it('shows the picture instead of the colour tag on their card, never both', () => {
    const url = 'data:image/png;base64,iVBORw0KGgoQUJD';
    show({
      ...game,
      thumbnails: [url],
      humans: game.humans.map((h, i) =>
        i === 0 ? { ...h, thumbnail: url, colourTag: 'teal' as const } : h,
      ),
    });
    expect(onCard('Survivor picture')).toHaveLength(1);
    expect(onCard('Teal tag')).toHaveLength(0);
  });

  it('deletes a picture from the library, clearing it from survivors using it', () => {
    const url = 'data:image/png;base64,iVBORw0KGgoQUJD';
    show({
      ...game,
      thumbnails: [url],
      humans: game.humans.map((h, i) => (i === 0 ? { ...h, thumbnail: url } : h)),
    });
    fireEvent.click(chevron());
    fireEvent.click(screen.getByRole('button', { name: 'Delete saved picture 1' }));
    expect(useGameStore.getState().game.thumbnails).toEqual([]);
    expect(useGameStore.getState().game.humans[0]?.thumbnail).toBeNull();
  });
});
