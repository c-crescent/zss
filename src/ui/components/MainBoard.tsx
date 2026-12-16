import { LocationsPanel } from './locations/LocationsPanel';
import { SurvivorRoster } from './survivors/SurvivorRoster';

/**
 * The main game area, filling what the header leaves: the locations as a
 * comic page, and the crew (the base, then every survivor) along the bottom,
 * or down the left side of a phone held sideways. Both are always in sight;
 * each scrolls on its own when it's longer than its space. The layouts are
 * in index.css (.app, .board-grid, .crew).
 */
export function MainBoard() {
  return (
    <>
      <main className="board min-h-0">
        <LocationsPanel />
      </main>
      <SurvivorRoster />
    </>
  );
}
