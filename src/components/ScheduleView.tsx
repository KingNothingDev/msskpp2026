import { ChevronRight } from 'lucide-react';
import type { ComputedTournament, MatchInfo, ScheduleSettings, ScheduledMatch } from '../types/tournament';
import { formatTime } from '../utils/tournament';

interface ScheduleViewProps {
  settings: ScheduleSettings;
  computed: ComputedTournament;
  isLocked: boolean;
  onUpdateSettings: (patch: Partial<ScheduleSettings>) => void;
  onOpenScore: (matchId: string) => void;
}

function MatchCard({
  match,
  info,
  teamMap,
  timeLabel,
  isLocked,
  onOpen,
}: {
  match: ScheduledMatch;
  info: MatchInfo;
  teamMap: Record<string, string>;
  timeLabel: string;
  isLocked: boolean;
  onOpen: (id: string) => void;
}) {
  const ready = Boolean(info.a && info.b);
  const interactive = ready && !isLocked;
  const playedPairs = info.res
    ? info.res.sets.filter((p): p is [number, number] => p !== null)
    : [];

  const renderTeamRow = (side: 'a' | 'b') => {
    const teamId = info[side];
    const isWin = Boolean(info.res && info.res.winner === side);
    const isLose = Boolean(info.res && !isWin);
    const placeholder = side === 'a' ? info.la : info.lb;
    const pairsWon = info.res ? (side === 'a' ? info.res.sa : info.res.sb) : null;

    return (
      <span
        className={`flex justify-between items-baseline gap-3 min-w-0 text-[15px] ${
          isWin
            ? 'font-bold text-[var(--fg)]'
            : isLose
              ? 'font-medium text-[var(--muted)]'
              : 'font-semibold text-[var(--fg)]'
        }`}
      >
        <span className="min-w-0 break-words leading-snug">
          {teamId ? (
            teamMap[teamId]
          ) : (
            <span className="font-normal italic text-[var(--muted)]">
              {placeholder || 'To be decided'}
            </span>
          )}
        </span>
        {pairsWon !== null && (
          <span
            className={`text-[19px] font-bold leading-none tabular-nums shrink-0 ${
              isWin ? 'text-[var(--court)]' : 'text-[var(--muted)]'
            }`}
          >
            {pairsWon}
          </span>
        )}
      </span>
    );
  };

  return (
    <button
      type="button"
      disabled={!interactive}
      onClick={() => interactive && onOpen(match.id)}
      className={`backdrop-blur-2xl border border-[var(--glass-border)] shadow-[inset_0_1px_0_var(--glass-rim),var(--glass-shadow)] bg-white/94 dark:bg-[#121926]/92 ${
        interactive
          ? 'transition-all duration-150 hover:bg-white/98 dark:hover:bg-[#1b2538]/96 hover:shadow-[inset_0_1px_0_var(--glass-rim),var(--glass-shadow-hover)] active:scale-[0.985]'
          : 'cursor-default'
      } w-full min-w-0 text-left rounded-[22px] p-4 flex flex-col gap-2.5 ${
        !ready ? 'opacity-80' : ''
      }`}
    >
      <span className="flex items-center justify-between gap-2 text-[12.5px] font-medium tabular-nums">
        <span className="font-semibold text-[var(--court)] whitespace-nowrap">
          Court {match.court}
        </span>
        <span className="text-[var(--muted)] truncate text-right">
          {match.label} · {timeLabel}
        </span>
      </span>

      <span className="flex flex-col gap-1.5 py-0.5">
        {renderTeamRow('a')}
        {renderTeamRow('b')}
      </span>

      {playedPairs.length > 0 && (
        <span className="text-[12px] text-[var(--muted)] tabular-nums leading-snug">
          {playedPairs.map(([ga, gb]) => `${ga}–${gb}`).join(' · ')}
        </span>
      )}

      <span className="text-[13px] text-[var(--muted)] border-t border-[var(--line)] pt-2.5 mt-auto flex justify-between items-center gap-2">
        {ready ? (
          <>
            <span className="font-medium">{info.res ? 'Final score' : 'Not played'}</span>
            {!isLocked && (
              <span className="inline-flex items-center gap-0.5 text-[var(--court)] font-semibold">
                <span>{info.res ? 'Edit' : 'Enter score'}</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            )}
          </>
        ) : (
          <span>Waiting for teams</span>
        )}
      </span>
    </button>
  );
}

export function ScheduleView({
  settings,
  computed,
  isLocked,
  onUpdateSettings,
  onOpenScore,
}: ScheduleViewProps) {
  const { sched, info, teamMap } = computed;

  return (
    <div className="flex flex-col gap-7 min-w-0">
      <section className="rounded-[24px] p-5 flex flex-row flex-wrap items-end gap-4 backdrop-blur-2xl bg-gradient-to-br from-[#DFEEF9] via-[#C8E1F4] to-[#B2D4EE] dark:from-[#1B334B] dark:via-[#15293E] dark:to-[#0F1F30] border border-white/80 dark:border-[#93C5FD]/22 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_12px_30px_-10px_rgba(74,132,184,0.28)] dark:shadow-[inset_0_1px_0_rgba(186,230,253,0.18),0_14px_34px_-10px_rgba(0,0,0,0.6)]">
        <label
          htmlFor="set-courts"
          className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-[var(--muted)]"
        >
          <span>Courts available</span>
          <select
            id="set-courts"
            value={settings.courts}
            disabled={isLocked}
            onChange={(e) => onUpdateSettings({ courts: Number(e.target.value) })}
            className="ios-input min-w-[116px] min-h-[42px] px-3 py-2 rounded-[12px] text-[15px] font-medium text-[var(--fg)] tabular-nums disabled:opacity-75 disabled:cursor-default"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        <label
          htmlFor="set-start"
          className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-[var(--muted)]"
        >
          <span>First match</span>
          <input
            id="set-start"
            type="time"
            value={settings.start}
            disabled={isLocked}
            onChange={(e) => {
              if (e.target.value) onUpdateSettings({ start: e.target.value });
            }}
            className="ios-input min-w-[128px] min-h-[42px] px-3 py-2 rounded-[12px] text-[15px] font-medium text-[var(--fg)] tabular-nums disabled:opacity-75 disabled:cursor-default"
          />
        </label>

        <label
          htmlFor="set-len"
          className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-[var(--muted)]"
        >
          <span>Minutes per match</span>
          <input
            id="set-len"
            type="number"
            min={15}
            max={240}
            step={5}
            value={settings.len}
            disabled={isLocked}
            onChange={(e) => {
              const v = Math.max(15, Math.min(240, Number(e.target.value) || 90));
              onUpdateSettings({ len: v });
            }}
            className="ios-input min-w-[116px] min-h-[42px] px-3 py-2 rounded-[12px] text-[15px] font-medium text-[var(--fg)] tabular-nums disabled:opacity-75 disabled:cursor-default"
          />
        </label>

        <p className="text-[13.5px] text-[var(--muted)] flex-1 min-w-[240px] leading-relaxed">
          Group matches fill the courts round by round so no team plays twice in one slot. Knockout
          rounds follow once the groups finish.
        </p>
      </section>

      {sched.slots.map((list, slotIndex) => {
        const timeStr = formatTime(settings.start, settings.len, slotIndex);
        return (
          <section key={slotIndex} className="flex flex-col gap-3.5">
            <header className="flex items-baseline flex-wrap gap-x-3 gap-y-1 px-1">
              <span className="font-display font-bold text-[26px] tracking-[-0.025em] leading-none tabular-nums text-[var(--fg)]">
                {timeStr}
              </span>
              <span className="text-[15px] font-semibold text-[var(--muted)]">
                {sched.labels[slotIndex]}
              </span>
              <span className="ml-auto text-[13px] font-medium text-[var(--muted)] tabular-nums">
                {list.length} of {settings.courts} {settings.courts === 1 ? 'court' : 'courts'} in
                use
              </span>
            </header>

            <div className="grid grid-cols-[repeat(auto-fill,minmax(252px,1fr))] gap-3.5">
              {list.map((match) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  info={info[match.id]}
                  teamMap={teamMap}
                  timeLabel={timeStr}
                  isLocked={isLocked}
                  onOpen={onOpenScore}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
