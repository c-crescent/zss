/**
 * A lit light bulb, shown beside "Power On" while the base has electricity.
 * Drawn in the warm warn token so it reads as glowing.
 */
export function LightBulbIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="inline-block h-3.5 w-3.5 text-warn"
      role="img"
      aria-label="Lights on"
      data-testid="light-bulb"
    >
      {/* Glass */}
      <path
        d="M12 2.5a6.5 6.5 0 0 0-3.9 11.7c.6.5.9 1.1.9 1.8V17h6v-1c0-.7.3-1.3.9-1.8A6.5 6.5 0 0 0 12 2.5Z"
        fill="currentColor"
        fillOpacity="0.35"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Base */}
      <path
        d="M9.5 19.5h5M10.5 22h3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
