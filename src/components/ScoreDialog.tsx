import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { MatchInfo, PairScore, ScheduledMatch } from '../types/tournament';
import {
  DOUBLES_PAIR_COUNT,
  DOUBLES_PAIR_LABELS,
  formatMatchCourts,
  validateFiveDoublesScore,
} from '../utils/tournament';

interface ScoreDialogProps {
  match: ScheduledMatch;
  info: MatchInfo;
  teamMap: Record<string, string>;
  timeLabel: string;
  onSave: (matchId: string, sets: PairScore[]) => void;
  onClear: (matchId: string) => void;
  onClose: () => void;
}

export function ScoreDialog({
  match,
  info,
  teamMap,
  timeLabel,
  onSave,
  onClear,
  onClose,
}: ScoreDialogProps) {
  const existingSets = info.res?.sets ?? [];
  const [values, setValues] = useState<[string, string][]>(() =>
    Array.from({ length: DOUBLES_PAIR_COUNT }, (_, idx) => {
      const pair = existingSets[idx];
      return [
        pair && pair[0] !== undefined ? String(pair[0]) : '',
        pair && pair[1] !== undefined ? String(pair[1]) : '',
      ];
    })
  );
  const [error, setError] = useState('');
  const firstInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    firstInputRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const teamAName = info.a ? teamMap[info.a] : '';
  const teamBName = info.b ? teamMap[info.b] : '';

  const liveTally = useMemo(() => {
    let a = 0;
    let b = 0;
    values.forEach(([rawA, rawB]) => {
      const sa = rawA.trim();
      const sb = rawB.trim();
      if (sa === '' || sb === '') return;
      const x = parseInt(sa, 10);
      const y = parseInt(sb, 10);
      if (!Number.isNaN(x) && !Number.isNaN(y) && x >= 0 && y >= 0 && x !== y) {
        if (x > y) a++;
        else b++;
      }
    });
    return { a, b };
  }, [values]);

  const updateCell = (pairIdx: number, sideIdx: 0 | 1, val: string) => {
    setValues((prev) => {
      const next: [string, string][] = prev.map((row) => [row[0], row[1]]);
      next[pairIdx][sideIdx] = val;
      return next;
    });
    if (error) setError('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const check = validateFiveDoublesScore(values);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    onSave(match.id, check.sets);
  };

  return (
    <div
      className="fixed inset-0 bg-black/45 backdrop-blur-md flex items-end sm:items-center justify-center z-50 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dlgTitle"
        noValidate
        className="ios-glass w-full max-w-[480px] max-h-[92vh] overflow-auto rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 flex flex-col gap-4"
      >
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-[var(--line)] mx-auto -mt-1 mb-0.5" />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="dlgTitle"
              className="font-display font-bold text-[22px] tracking-[-0.02em] text-[var(--fg)]"
            >
              {match.label}
            </h2>
            <p className="mt-0.5 text-[13px] font-medium text-[var(--muted)] tabular-nums">
              {formatMatchCourts(match)} · {timeLabel} · 5 doubles pairs (8-game pro set)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close score dialog"
            className="w-9 h-9 rounded-full bg-[var(--input-bg)] text-[var(--muted)] hover:text-[var(--fg)] grid place-items-center shrink-0 active:scale-95 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-[18px] bg-[var(--input-bg)] tabular-nums">
          <span
            className={`text-[14.5px] truncate ${
              liveTally.a >= 3 ? 'font-bold text-[var(--fg)]' : 'font-semibold text-[var(--muted)]'
            }`}
          >
            {teamAName}
          </span>
          <span className="font-display font-bold text-[24px] tracking-[-0.02em] leading-none text-[var(--fg)] shrink-0">
            {liveTally.a} – {liveTally.b}
          </span>
          <span
            className={`text-[14.5px] truncate text-right ${
              liveTally.b >= 3 ? 'font-bold text-[var(--fg)]' : 'font-semibold text-[var(--muted)]'
            }`}
          >
            {teamBName}
          </span>
        </div>

        <div className="grid grid-cols-[auto_1fr_1fr] gap-x-2.5 gap-y-2.5 items-center">
          <span />
          <span className="font-semibold text-[13px] break-words text-[var(--muted)] text-center">
            {teamAName}
          </span>
          <span className="font-semibold text-[13px] break-words text-[var(--muted)] text-center">
            {teamBName}
          </span>

          {Array.from({ length: DOUBLES_PAIR_COUNT }, (_, k) => {
            const pairLabel = DOUBLES_PAIR_LABELS[k] ?? `Doubles ${k + 1}`;
            return (
              <div key={k} className="contents">
                <label
                  htmlFor={`d${k}a`}
                  className="text-[14px] font-semibold text-[var(--muted)] whitespace-nowrap pr-1"
                >
                  {pairLabel}
                </label>
                <input
                  ref={k === 0 ? firstInputRef : undefined}
                  id={`d${k}a`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={99}
                  value={values[k][0]}
                  onChange={(e) => updateCell(k, 0, e.target.value)}
                  aria-label={`${pairLabel} games, ${teamAName}`}
                  className="ios-input w-full min-w-0 min-h-[44px] px-3 py-2 rounded-[14px] text-[16px] font-semibold text-[var(--fg)] text-center tabular-nums"
                />
                <input
                  id={`d${k}b`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={99}
                  value={values[k][1]}
                  onChange={(e) => updateCell(k, 1, e.target.value)}
                  aria-label={`${pairLabel} games, ${teamBName}`}
                  className="ios-input w-full min-w-0 min-h-[44px] px-3 py-2 rounded-[14px] text-[16px] font-semibold text-[var(--fg)] text-center tabular-nums"
                />
              </div>
            );
          })}
        </div>

        <p className="text-[13px] text-[var(--muted)] leading-relaxed">
          Enter 8-game pro set scores for each doubles pair. First team to win 3 of 5 pairs wins
          the match (remaining pairs may be left blank once clinched).
        </p>

        {error && (
          <p role="alert" className="text-[13.5px] font-semibold text-[var(--warn)]">
            {error}
          </p>
        )}

        <div className="flex flex-wrap gap-2 justify-end pt-1">
          {info.res && (
            <button
              type="button"
              onClick={() => onClear(match.id)}
              className="mr-auto ios-pill-btn inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-full text-[14px] font-semibold text-[var(--danger)] whitespace-nowrap"
            >
              Clear score
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ios-pill-btn inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-full text-[14px] font-semibold text-[var(--fg)] whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center justify-center min-h-[44px] px-5 py-2 rounded-full text-[14px] font-semibold bg-[var(--court)] text-[var(--court-ink)] shadow-sm hover:opacity-92 active:scale-[0.97] transition-all whitespace-nowrap"
          >
            Save score
          </button>
        </div>
      </form>
    </div>
  );
}
