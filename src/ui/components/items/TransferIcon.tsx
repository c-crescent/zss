/**
 * The item-move icon (two arrows chasing each other in a circle, like 🔄),
 * used both for survivor → base and base → survivor. Drawn rather than an
 * emoji so it takes the button's colour.
 */
export function TransferIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden>
      <path
        d="M13 6.5A5 5 0 0 0 3.6 4.4M3 9.5a5 5 0 0 0 9.4 2.1M3.6 1.9v2.5h2.5M12.4 14.1v-2.5H9.9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
