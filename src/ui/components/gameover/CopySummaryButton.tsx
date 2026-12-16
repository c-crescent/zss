import { useState } from 'react';
import { summarizeRun } from '@/sim';
import { useGameStore } from '@/store/gameStore';
import { Icon } from '../../art/Icon';
import { summaryText } from './summaryText';

/** Copies how the run went, as plain text to share. */
export function CopySummaryButton() {
  const game = useGameStore((s) => s.game);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText(summarizeRun(game)));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be unavailable (e.g. insecure context); the summary is still shown.
    }
  };
  return (
    <button type="button" onClick={() => void copy()} className="btn btn-line">
      <Icon name="copy" />
      {copied ? 'Copied!' : 'Copy summary'}
    </button>
  );
}
