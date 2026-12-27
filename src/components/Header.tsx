import { Lock, LockOpen, Moon, RotateCcw, Sparkles, Sun } from 'lucide-react';
import type { ComputedTournament, StageId } from '../types/tournament';

interface HeaderProps {
  name: string;
  teamCount: number;
  courts: number;
  computed: ComputedTournament;
  armedReset: boolean;
  isDark: boolean;
  isLocked: boolean;
  onNameChange: (name: string) => void;
  onFillStage: () => void;
  onResetScores: () => void;
  onToggleLock: () => void;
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
  isLocked,
  onNameChange,
  onFillStage,
  onResetScores,
  onToggleLock,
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
            readOnly={isLocked}
            aria-label="Tournament name"
            onChange={(e) => {
              if (!isLocked) onNameChange(e.target.value);
            }}
            className={`w-full bg-transparent font-display font-bold tracking-[-0.03em] leading-[1.08] text-[clamp(30px,5vw,44px)] text-[var(--fg)] border-0 border-b-2 border-transparent pb-0.5 focus:outline-none transition-colors ${
              isLocked
                ? 'cursor-default'
                : 'hover:border-[var(--line)] focus:border-[var(--court)]'
            }`}
          />
          <p className="mt-1.5 text-[14px] font-medium text-[var(--muted)] tabular-nums">
            Tennis · {teamCount} teams · 4 groups · {courts} {courts === 1 ? 'court' : 'courts'} · 5
            doubles pairs (8-game pro set)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isLocked && (
            <>
              <button
                type="button"
                disabled
                onClick={onFillStage}
                title="Disabled"
                className="ios-pill-btn inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-[13.5px] font-semibold rounded-full text-[var(--fg)] whitespace-nowrap shrink-0 opacity-50 cursor-not-allowed pointer-events-none"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--court)] shrink-0" aria-hidden="true" />
                <span>Fill sample scores</span>
              </button>

              <button
                type="button"
                disabled
                onClick={onResetScores}
                title="Disabled"
                className={`ios-pill-btn inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-[13.5px] font-semibold rounded-full whitespace-nowrap shrink-0 opacity-50 cursor-not-allowed pointer-events-none ${
                  armedReset ? 'text-[var(--warn)] !border-[var(--warn)]' : 'text-[var(--fg)]'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{armedReset ? 'Confirm reset' : 'Reset scores'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onToggleLock}
            aria-pressed={!isLocked}
            title={isLocked ? 'Unlock editing' : 'Lock to view-only'}
            className={`ios-pill-btn inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-[13.5px] font-semibold rounded-full whitespace-nowrap shrink-0 ${
              isLocked ? 'text-[var(--fg)]' : 'text-[var(--good)] !border-[var(--good)]/40'
            }`}
          >
            {isLocked ? (
              <>
                <Lock className="w-3.5 h-3.5 text-[var(--warn)] shrink-0" aria-hidden="true" />
                <span>Locked</span>
              </>
            ) : (
              <>
                <LockOpen className="w-3.5 h-3.5 text-[var(--good)] shrink-0" aria-hidden="true" />
                <span>Unlocked</span>
              </>
            )}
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
        className="rounded-[22px] p-4 grid grid-cols-2 sm:grid-cols-4 gap-4 bg-gradient-to-br from-[#F46B1E] via-[#E65811] to-[#CE4708] dark:from-[#E55E14] dark:via-[#D14C0B] dark:to-[#B53D05] border border-white/30 dark:border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.42),0_14px_32px_-10px_rgba(230,88,17,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_16px_36px_-10px_rgba(0,0,0,0.6)]"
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
                    isCurrent || isComplete ? 'text-white' : 'text-white/80'
                  }`}
                >
                  {label}
                </span>
                <span
                  className={`text-[13px] font-semibold tabular-nums shrink-0 ${
                    isComplete || isCurrent ? 'text-white' : 'text-white/80'
                  }`}
                >
                  {done}/{total}
                </span>
              </div>

              <div className="h-[6px] rounded-full bg-black/22 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ease-out ${
                    isComplete ? 'bg-[#D7F9B2]' : 'bg-white'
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
