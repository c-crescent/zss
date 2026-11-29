import { useState } from 'react';
import { useGameStore } from '@/store/gameStore';

/** Shows the run's seed, with a button to copy it for sharing. */
export function SeedBadge() {
  const seed = useGameStore((s) => s.game.seed);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(seed);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be unavailable (e.g. insecure context); the seed is still visible.
    }
  };

  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-xs tracking-widest text-muted uppercase">Seed</span>
      <code className="rounded bg-raised px-2 py-0.5 font-mono text-ink" data-testid="seed">
        {seed}
      </code>
      <button
        type="button"
        onClick={() => void copy()}
        className="text-xs text-muted hover:text-accent"
        aria-label="Copy seed"
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}
