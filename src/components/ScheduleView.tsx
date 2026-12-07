import type { ComputedTournament, MatchInfo, ScheduleSettings, ScheduledMatch } from '../types/tournament';
import { formatTime } from '../utils/tournament';

interface ScheduleViewProps {
  settings: ScheduleSettings;
  computed: ComputedTournament;
  onUpdateSettings: (patch: Partial<ScheduleSettings>) => void;
  onOpenScore: (matchId: string) => void;
}

function MatchCard({
  match,
  info,
  teamMap,
  timeLabel,
  onOpen,
}: {
  match: ScheduledMatch;
  info: MatchInfo;
  teamMap: Record<string, string>;
  timeLabel: string;
  onOpen: (id: string) => void;
}) {
  const ready = Boolean(info.a && info.b);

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
        className={`flex justify-between items-baseline gap-2.5 min-w-0 ${
          isWin ? 'font-bold text-[var(--fg)]' : isLose ? 'text-[var(--muted)]' : 'text-[var(--fg)]'
        }`}
      >
        <span className="min-w-0 break-words">
          {teamId ? (
            teamMap[teamId]
          ) : (
            <span className="italic text-[var(--muted)]">{placeholder || 'To be decided'}</span>
          )}
        </span>
        {pairsWon !== null && (
          <span className="font-display font-bold text-[19px] leading-none tabular-nums shrink-0">
            {pairsWon}
          </span>
        )}
      </span>
    );
  };

  return (
    <button
      type="button"
      disabled={!ready}
      onClick={() => ready && onOpen(match.id)}
      className="w-full min-w-0 text-left bg-[var(--surface)] border border-[var(--line)] rounded-[6px] px-3 py-2.5 flex flex-col gap-2 transition-[border-color,box-shadow] duration-150 enabled:hover:border-[var(--court)] enabled:hover:shadow-[0_2px_8px_var(--shadow)] disabled:cursor-default"
    >
      <span className="flex justify-between items-center gap-2">
        <span className="bg-[var(--court)] text-[var(--court-ink)] font-display font-semibold text-[15px] uppercase tracking-[0.06em] px-2 py-[1px] rounded-[4px] whitespace-nowrap shrink-0">
          Court {match.court}
        </span>
        <span className="text-[13px] text-[var(--muted)] text-right tabular-nums">
          {match.label} · {timeLabel}
        </span>
      </span>

      {renderTeamRow('a')}
      {renderTeamRow('b')}

      {playedPairs.length > 0 && (
        <span className="text-[12px] text-[var(--muted)] tabular-nums leading-snug">
          {playedPairs.map(([ga, gb]) => `${ga}–${gb}`).join(' · ')}
        </span>
      )}

      <span className="text-[13px] text-[var(--muted)] border-t border-[var(--line)] pt-1.5 flex justify-between items-center gap-2 min-h-[26px]">
        {ready ? (
          <>
            <span>{info.res ? 'Final score' : 'Not played'}</span>
            <span className="text-[var(--court)] font-semibold">
              {info.res ? 'Edit' : 'Enter score'}
            </span>
          </>
        ) : (
          <>
            <span>Waiting for teams</span>
            <span />
          </>
        )}
      </span>
    </button>
  );
}

export function ScheduleView({
  settings,
  computed,
  onUpdateSettings,
  onOpenScore,
}: ScheduleViewProps) {
  const { sched, info, teamMap } = computed;

  return (
    <div className="flex flex-col gap-5 min-w-0">
      <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[8px] p-[18px] flex flex-row flex-wrap items-end gap-4">
        <label
          htmlFor="set-courts"
          className="flex flex-col gap-1 font-semibold text-[14px] text-[var(--muted)]"
        >
          <span>Courts available</span>
          <select
            id="set-courts"
            value={settings.courts}
            onChange={(e) => onUpdateSettings({ courts: Number(e.target.value) })}
            className="min-w-[110px] min-h-[40px] px-2.5 py-2 rounded-[6px] bg-[var(--bg)] border border-[var(--line)] text-[var(--fg)] font-normal tabular-nums"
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
          className="flex flex-col gap-1 font-semibold text-[14px] text-[var(--muted)]"
        >
          <span>First match</span>
          <input
            id="set-start"
            type="time"
            value={settings.start}
            onChange={(e) => {
              if (e.target.value) onUpdateSettings({ start: e.target.value });
            }}
            className="min-w-[120px] min-h-[40px] px-2.5 py-2 rounded-[6px] bg-[var(--bg)] border border-[var(--line)] text-[var(--fg)] font-normal tabular-nums"
          />
        </label>

        <label
          htmlFor="set-len"
          className="flex flex-col gap-1 font-semibold text-[14px] text-[var(--muted)]"
        >
          <span>Minutes per match</span>
          <input
            id="set-len"
            type="number"
            min={15}
            max={240}
            step={5}
            value={settings.len}
            onChange={(e) => {
              const v = Math.max(15, Math.min(240, Number(e.target.value) || 90));
              onUpdateSettings({ len: v });
            }}
            className="min-w-[110px] min-h-[40px] px-2.5 py-2 rounded-[6px] bg-[var(--bg)] border border-[var(--line)] text-[var(--fg)] font-normal tabular-nums"
          />
        </label>

        <p className="text-[14px] text-[var(--muted)] flex-1 min-w-[240px]">
          Group matches fill the courts round by round, and no team plays twice in one slot. Knockout
          matches follow once the groups finish.
        </p>
      </section>

      {sched.slots.map((list, slotIndex) => {
        const timeStr = formatTime(settings.start, settings.len, slotIndex);
        return (
          <section key={slotIndex} className="flex flex-col gap-2.5">
            <header className="flex items-baseline flex-wrap gap-x-3.5 gap-y-1 border-b border-[var(--line)] pb-1.5">
              <span className="font-display font-bold text-[30px] leading-none tabular-nums text-[var(--fg)]">
                {timeStr}
              </span>
              <span className="font-display text-[18px] uppercase tracking-[0.06em] text-[var(--muted)]">
                {sched.labels[slotIndex]}
              </span>
              <span className="ml-auto text-[14px] text-[var(--muted)] tabular-nums">
                {list.length} of {settings.courts} {settings.courts === 1 ? 'court' : 'courts'} in use
              </span>
            </header>

            <div className="grid grid-cols-[repeat(auto-fill,minmax(236px,1fr))] gap-2.5">
              {list.map((match) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  info={info[match.id]}
                  teamMap={teamMap}
                  timeLabel={timeStr}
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
