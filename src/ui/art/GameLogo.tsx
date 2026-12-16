/**
 * The game's name, as printed on the cover: bone letters over a red plate that
 * slipped in the press, raked by a hand from below (one mark a letter, thin enough to read past). The rake marks are cut
 * out of the bone, so the red shows through them.
 */
export function GameLogo({ className = '' }: { className?: string }) {
  return (
    <h1 className={`game-logo ${className}`}>
      <svg viewBox="0 0 108 48" role="img" aria-label="ZSS">
        <defs>
          <mask id="logo-rake" maskUnits="userSpaceOnUse" x="0" y="0" width="108" height="48">
            <rect width="108" height="48" fill="white" />
            <g fill="black">
              <path d="M19 48 L34 0 L23 48 Z" />
              <path d="M52 48 L66 1 L56.5 48 Z" />
              <path d="M85 48 L97 4 L89 48 Z" />
            </g>
          </mask>
        </defs>
        <g className="game-logo-plate fill-blood">
          <Letters />
        </g>
        <g className="fill-ink" mask="url(#logo-rake)">
          <Letters />
        </g>
      </svg>
    </h1>
  );
}

/** Hand-set: the Z leans in and stands taller, the last S hangs low. */
function Letters() {
  return (
    <>
      <path d="M5 5 L40 2 L39 13 L20 34 L40 32 L39 44 L3 46 L4 35 L23 14 L4 16 Z" />
      <path d={S} transform="translate(43 5)" />
      <path d={S} transform="translate(74 7) rotate(3)" />
    </>
  );
}

const S =
  'M27 2 L27 12 L12 12 L12 16 L24 17 L28 21 L28 34 L23 38 L1 39 L1 29 L16 28 L16 24 L4 23 L0 19 L0 6 L5 2 Z';
