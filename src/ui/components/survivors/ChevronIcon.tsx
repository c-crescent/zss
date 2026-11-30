/** The colour-tag chevron: filled in the tag's colour, or an empty outline. */
export function ChevronIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden>
      <path
        d="M3 2.5h5.5L13 8l-4.5 5.5H3L7.5 8 3 2.5Z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
