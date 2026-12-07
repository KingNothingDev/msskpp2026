import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { MatchInfo, PairScore, ScheduledMatch } from '../types/tournament';
import { DOUBLES_PAIR_COUNT, validateFiveDoublesScore } from '../utils/tournament';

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
      className="fixed inset-0 bg-[rgba(8,14,22,0.6)] flex items-center justify-center z-50 p-4"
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
        className="bg-[var(--surface)] border border-[var(--line)] rounded-[10px] w-full max-w-[460px] max-h-full overflow-auto p-5 flex flex-col gap-3.5"
      >
        <div>
          <h2
            id="dlgTitle"
            className="font-display font-bold text-[24px] uppercase tracking-[0.04em] text-[var(--fg)]"
          >
            {match.label}
          </h2>
          <p className="text-[14px] text-[var(--muted)] tabular-nums">
            Court {match.court} · {timeLabel} · 5 doubles pairs · 8-game pro set
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-[6px] bg-[var(--bg)] border border-[var(--line)] tabular-nums">
          <span
            className={`text-[14px] truncate ${
              liveTally.a >= 3 ? 'font-bold text-[var(--fg)]' : 'font-semibold text-[var(--muted)]'
            }`}
          >
            {teamAName}
          </span>
          <span className="font-display font-bold text-[22px] leading-none text-[var(--fg)] shrink-0">
            {liveTally.a} – {liveTally.b}
          </span>
          <span
            className={`text-[14px] truncate text-right ${
              liveTally.b >= 3 ? 'font-bold text-[var(--fg)]' : 'font-semibold text-[var(--muted)]'
            }`}
          >
            {teamBName}
          </span>
        </div>

        <div className="grid grid-cols-[auto_1fr_1fr] gap-x-2.5 gap-y-2 items-center">
          <span />
          <span className="font-semibold text-[14px] break-words text-[var(--fg)]">
            {teamAName}
          </span>
          <span className="font-semibold text-[14px] break-words text-[var(--fg)]">
            {teamBName}
          </span>

          {Array.from({ length: DOUBLES_PAIR_COUNT }, (_, k) => (
            <div key={k} className="contents">
              <label
                htmlFor={`d${k}a`}
                className="font-display font-semibold text-[17px] uppercase tracking-[0.05em] text-[var(--muted)] whitespace-nowrap"
              >
                Doubles {k + 1}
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
                aria-label={`Doubles ${k + 1} games, ${teamAName}`}
                className="w-full min-w-0 min-h-[40px] px-2.5 py-2 rounded-[6px] bg-[var(--bg)] border border-[var(--line)] text-[var(--fg)] text-center tabular-nums"
              />
              <input
                id={`d${k}b`}
                type="number"
                inputMode="numeric"
                min={0}
                max={99}
                value={values[k][1]}
                onChange={(e) => updateCell(k, 1, e.target.value)}
                aria-label={`Doubles ${k + 1} games, ${teamBName}`}
                className="w-full min-w-0 min-h-[40px] px-2.5 py-2 rounded-[6px] bg-[var(--bg)] border border-[var(--line)] text-[var(--fg)] text-center tabular-nums"
              />
            </div>
          ))}
        </div>

        <p className="text-[14px] text-[var(--muted)]">
          Enter 8-game pro set scores for each doubles pair. First team to win 3 of 5 pairs wins
          the match (remaining pairs may be left blank once clinched).
        </p>

        <p role="alert" className="text-[14px] font-semibold text-[var(--warn)] min-h-[1.4em]">
          {error}
        </p>

        <div className="flex flex-wrap gap-2 justify-end">
          {info.res && (
            <button
              type="button"
              onClick={() => onClear(match.id)}
              className="mr-auto inline-flex items-center justify-center min-h-[40px] px-3.5 py-2 rounded-[6px] font-semibold bg-[var(--surface)] border border-[var(--line)] text-[var(--fg)] hover:border-[var(--court)] transition-colors whitespace-nowrap"
            >
              Clear score
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center min-h-[40px] px-3.5 py-2 rounded-[6px] font-semibold bg-[var(--surface)] border border-[var(--line)] text-[var(--fg)] hover:border-[var(--court)] transition-colors whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-[6px] font-semibold bg-[var(--court)] text-[var(--court-ink)] border border-[var(--court)] hover:opacity-92 transition-opacity whitespace-nowrap"
          >
            Save score
          </button>
        </div>
      </form>
    </div>
  );
}
