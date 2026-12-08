import { Moon, RotateCcw, Sparkles, Sun } from 'lucide-react';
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
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          <input
            id="tname"
            type="text"
            value={name}
            maxLength={48}
            autoComplete="off"
            aria-label="Tournament name"
            onChange={(e) => onNameChange(e.target.value)}
            className="w-full bg-transparent font-display font-bold tracking-[-0.03em] leading-[1.08] text-[clamp(30px,5vw,44px)] text-[var(--fg)] border-0 border-b-2 border-transparent pb-0.5 hover:border-[var(--line)] focus:outline-none focus:border-[var(--court)] transition-colors"
          />
          <p className="mt-1.5 text-[14px] font-medium text-[var(--muted)] tabular-nums">
            Tennis · {teamCount} teams · 4 groups · {courts} {courts === 1 ? 'court' : 'courts'} · 5
            doubles pairs (8-game pro set)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onFillStage}
            title="Generate 5 doubles pair 8-game pro set scores for unplayed matches in this stage"
            className="ios-pill-btn inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-[13.5px] font-semibold rounded-full text-[var(--fg)] whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--court)] shrink-0" aria-hidden="true" />
            <span>Fill sample scores</span>
          </button>

          <button
            type="button"
            onClick={onResetScores}
            className={`ios-pill-btn inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-[13.5px] font-semibold rounded-full whitespace-nowrap shrink-0 ${
              armedReset ? 'text-[var(--warn)] !border-[var(--warn)]' : 'text-[var(--fg)]'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{armedReset ? 'Confirm reset' : 'Reset scores'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="ios-pill-btn inline-flex items-center justify-center w-[40px] h-[40px] rounded-full text-[var(--fg)] shrink-0"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div
        className="ios-glass rounded-[22px] p-4 grid grid-cols-2 sm:grid-cols-4 gap-4"
        aria-label="Tournament progress"
      >
        {STAGE_ITEMS.map(({ key, label }) => {
          const [done, total] = totals[key];
          const isCurrent = stage === key;
          const isComplete = total > 0 && done === total;
          const pct = total > 0 ? Math.min(100, (done / total) * 100) : 0;

          return (
            <div key={key} className="flex flex-col gap-2 min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className={`text-[13.5px] font-semibold tracking-[-0.01em] truncate ${
                    isCurrent ? 'text-[var(--fg)]' : 'text-[var(--muted)]'
                  }`}
                >
                  {label}
                </span>
                <span
                  className={`text-[13px] font-semibold tabular-nums shrink-0 ${
                    isComplete
                      ? 'text-[var(--good)]'
                      : isCurrent
                        ? 'text-[var(--court)]'
                        : 'text-[var(--muted)]'
                  }`}
                >
                  {done}/{total}
                </span>
              </div>

              <div className="h-[6px] rounded-full bg-[var(--input-bg)] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ease-out ${
                    isComplete ? 'bg-[var(--good)]' : 'bg-[var(--court)]'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </header>
  );
}
