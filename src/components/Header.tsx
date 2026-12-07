import { Moon, Sun } from 'lucide-react';
import type { ComputedTournament, StageId } from '../types/tournament';

interface HeaderProps {
  name: string;
  teamCount: number;
  courts: number;
  computed: ComputedTournament;
  armedReset: boolean;
  isDark: boolean;
  onNameChange: (name: string) => void;
  onFillStage: () => void;
  onResetScores: () => void;
  onToggleTheme: () => void;
}

const STAGE_ITEMS: { key: Exclude<StageId, 'done'>; label: string }[] = [
  { key: 'G', label: 'Groups' },
  { key: 'QF', label: 'Quarter-finals' },
  { key: 'SF', label: 'Semi-finals' },
  { key: 'F', label: 'Finals' },
];

export function Header({
  name,
  teamCount,
  courts,
  computed,
  armedReset,
  isDark,
  onNameChange,
  onFillStage,
  onResetScores,
  onToggleTheme,
}: HeaderProps) {
  const { counts, stage } = computed;
  const totals: Record<Exclude<StageId, 'done'>, [number, number]> = {
    G: [counts.G, counts.Gt],
    QF: [counts.QF, 4],
    SF: [counts.SF, 2],
    F: [counts.F, 2],
  };

  return (
    <header className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <input
            id="tname"
            type="text"
            value={name}
            maxLength={48}
            autoComplete="off"
            aria-label="Tournament name"
            onChange={(e) => onNameChange(e.target.value)}
            className="w-full bg-transparent font-display font-bold uppercase tracking-[0.02em] leading-none text-[clamp(34px,7vw,56px)] text-[var(--fg)] border-0 border-b-2 border-transparent pb-1 hover:border-[var(--line)] focus:outline-none focus:border-[var(--court)] transition-colors"
          />
          <p className="mt-1 font-display text-[18px] tracking-[0.06em] uppercase text-[var(--muted)] tabular-nums">
            Tennis · {teamCount} teams · 4 groups · {courts} {courts === 1 ? 'court' : 'courts'} · 5 doubles pairs (8-game pro set)
          </p>
        </div>

        <svg
          className="hidden sm:block w-[132px] shrink-0 text-[var(--court)] opacity-55"
          viewBox="0 0 120 60"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <rect x="2" y="2" width="116" height="56" />
          <line x1="2" y1="9" x2="118" y2="9" />
          <line x1="2" y1="51" x2="118" y2="51" />
          <line x1="30" y1="9" x2="30" y2="51" />
          <line x1="90" y1="9" x2="90" y2="51" />
          <line x1="30" y1="30" x2="90" y2="30" />
          <line x1="60" y1="0" x2="60" y2="60" strokeDasharray="2 3" />
        </svg>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3" aria-label="Tournament progress">
        {STAGE_ITEMS.map(({ key, label }) => {
          const [done, total] = totals[key];
          const isCurrent = stage === key;
          const pct = total > 0 ? Math.min(100, (done / total) * 100) : 0;
          return (
            <div
              key={key}
              className="grid grid-cols-[1fr_auto] gap-x-2 gap-y-1 items-baseline"
            >
              <span
                className={`font-display font-semibold text-[16px] uppercase tracking-[0.06em] flex items-center gap-1.5 ${
                  isCurrent ? 'text-[var(--fg)]' : 'text-[var(--muted)]'
                }`}
              >
                {isCurrent && (
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-full bg-[var(--ball)] ring-[1.5px] ring-[var(--court)] shrink-0"
                    aria-hidden="true"
                  />
                )}
                {label}
              </span>
              <span
                className={`font-display font-semibold text-[16px] tabular-nums ${
                  isCurrent ? 'text-[var(--fg)]' : 'text-[var(--muted)]'
                }`}
              >
                {done}/{total}
              </span>
              <span className="col-span-2 h-1 bg-[var(--line)] rounded-xs overflow-hidden block">
                <span
                  className="block h-full bg-[var(--court)] transition-[width] duration-200"
                  style={{ width: `${pct}%` }}
                />
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onFillStage}
          title="Generate 5 doubles pair 8-game pro set scores for unplayed matches in this stage"
          className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3.5 py-1.5 text-[14px] font-semibold rounded-[6px] bg-[var(--surface)] border border-[var(--line)] text-[var(--fg)] hover:border-[var(--court)] transition-colors whitespace-nowrap shrink-0"
        >
          Fill this stage with sample scores
        </button>

        <button
          type="button"
          onClick={onResetScores}
          className={`inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3.5 py-1.5 text-[14px] font-semibold rounded-[6px] bg-[var(--surface)] border transition-colors whitespace-nowrap shrink-0 ${
            armedReset
              ? 'border-[var(--warn)] text-[var(--warn)]'
              : 'border-[var(--line)] text-[var(--fg)] hover:border-[var(--court)]'
          }`}
        >
          {armedReset ? 'Confirm: clear all scores' : 'Reset all scores'}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="ml-auto inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 text-[14px] font-semibold rounded-[6px] bg-[var(--surface)] border border-[var(--line)] text-[var(--muted)] hover:text-[var(--fg)] hover:border-[var(--court)] transition-colors whitespace-nowrap shrink-0"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          <span>{isDark ? 'Light' : 'Dark'}</span>
        </button>
      </div>
    </header>
  );
}
