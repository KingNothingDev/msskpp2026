import { useEffect, useState, type DragEvent, type KeyboardEvent } from 'react';
import {
  Calendar,
  ChevronRight,
  Clock,
  GripVertical,
  Hash,
  MapPin,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  ComputedTournament,
  GroupLetter,
  MatchInfo,
  ScheduleSettings,
  ScheduledMatch,
  SetupStageKey,
  StageScheduleMap,
} from '../types/tournament';
import {
  formatMatchCourts,
  getMatchCourts,
  resolveSlotSchedule,
} from '../utils/tournament';

const COURT_CHOICES = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

interface ScheduleViewProps {
  settings: ScheduleSettings;
  stageSchedule: StageScheduleMap;
  computed: ComputedTournament;
  isLocked: boolean;
  onUpdateSettings: (patch: Partial<ScheduleSettings>) => void;
  onOpenScore: (matchId: string) => void;
  onSwapGroupSchedule: (fromMatchId: string, toMatchId: string) => void;
  onUpdateMatchCourts: (stageKey: SetupStageKey, matchId: string, nextCourts: number[]) => void;
  onOpenSetup: () => void;
}

interface SwapSource {
  matchId: string;
  group: GroupLetter;
}

const DRAG_MIME = 'application/x-roundrobin-match';

function MatchCard({
  match,
  stageKey,
  info,
  teamMap,
  timeLabel,
  dateLabel,
  venue,
  isLocked,
  otherCourtsInSlot,
  isCourtPickerOpen,
  activeSource,
  isDraggingSelf,
  isSelectedSelf,
  isDropHover,
  onOpen,
  onToggleCourtPicker,
  onToggleMatchCourt,
  onDragStartCard,
  onDragEndCard,
  onDragOverCard,
  onDragLeaveCard,
  onDropCard,
  onToggleSelectSwap,
  onClickWhileSwapping,
}: {
  match: ScheduledMatch;
  stageKey: SetupStageKey;
  info: MatchInfo;
  teamMap: Record<string, string>;
  timeLabel: string;
  dateLabel: string;
  venue: string;
  isLocked: boolean;
  otherCourtsInSlot: Set<number>;
  isCourtPickerOpen: boolean;
  activeSource: SwapSource | null;
  isDraggingSelf: boolean;
  isSelectedSelf: boolean;
  isDropHover: boolean;
  onOpen: (id: string) => void;
  onToggleCourtPicker: (matchId: string) => void;
  onToggleMatchCourt: (
    stageKey: SetupStageKey,
    matchId: string,
    currentCourts: number[],
    courtNum: number
  ) => void;
  onDragStartCard: (e: DragEvent<HTMLDivElement>, matchId: string, group: GroupLetter) => void;
  onDragEndCard: () => void;
  onDragOverCard: (e: DragEvent<HTMLDivElement>, matchId: string, canAccept: boolean) => void;
  onDragLeaveCard: (matchId: string) => void;
  onDropCard: (e: DragEvent<HTMLDivElement>, targetMatchId: string, targetGroup?: GroupLetter) => void;
  onToggleSelectSwap: (matchId: string, group: GroupLetter) => void;
  onClickWhileSwapping: (match: ScheduledMatch) => void;
}) {
  const ready = Boolean(info.a && info.b);
  const interactive = ready && !isLocked;
  const canDrag = !isLocked && match.stage === 'G' && Boolean(match.group);
  const matchCourts = getMatchCourts(match);
  const courtsLabel = formatMatchCourts(match);
  const isSameGroupTarget =
    canDrag &&
    Boolean(activeSource) &&
    activeSource!.group === match.group &&
    activeSource!.matchId !== match.id;
  const isDimmedByOtherGroup =
    Boolean(activeSource) && !isDraggingSelf && !isSelectedSelf && !isSameGroupTarget;

  const playedPairs = info.res
    ? info.res.sets.filter((p): p is [number, number] => p !== null)
    : [];

  const handleCardClick = () => {
    if (activeSource && !isDraggingSelf) {
      onClickWhileSwapping(match);
      return;
    }
    if (interactive) {
      onOpen(match.id);
    }
  };

  const handleCardKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleCardClick();
    }
  };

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

  const highlightClass = isDropHover
    ? 'ring-2 ring-[var(--court)] border-[var(--court)]/60 scale-[1.015] bg-white dark:bg-[#192438]'
    : isSelectedSelf
      ? 'ring-2 ring-[var(--court)] border-[var(--court)]/60'
      : isSameGroupTarget
        ? 'ring-1 ring-[var(--court)]/45 border-[var(--court)]/40'
        : 'border-[var(--glass-border)]';

  const opacityClass = isDraggingSelf
    ? 'opacity-50 scale-[0.985]'
    : isDimmedByOtherGroup
      ? 'opacity-55'
      : !ready
        ? 'opacity-80'
        : '';

  return (
    <div
      role={interactive || isSameGroupTarget ? 'button' : undefined}
      tabIndex={interactive || isSameGroupTarget ? 0 : undefined}
      draggable={canDrag && !isCourtPickerOpen}
      onClick={handleCardClick}
      onKeyDown={handleCardKeyDown}
      onDragStart={(e) => {
        if (canDrag && match.group) {
          onDragStartCard(e, match.id, match.group);
        }
      }}
      onDragEnd={onDragEndCard}
      onDragOver={(e) => onDragOverCard(e, match.id, isSameGroupTarget)}
      onDragLeave={() => onDragLeaveCard(match.id)}
      onDrop={(e) => onDropCard(e, match.id, match.group)}
      className={`backdrop-blur-2xl border shadow-[inset_0_1px_0_var(--glass-rim),var(--glass-shadow)] bg-white/94 dark:bg-[#121926]/92 ${highlightClass} ${
        interactive || isSameGroupTarget
          ? 'cursor-pointer transition-all duration-150 hover:bg-white/98 dark:hover:bg-[#1b2538]/96 hover:shadow-[inset_0_1px_0_var(--glass-rim),var(--glass-shadow-hover)] active:scale-[0.985]'
          : 'cursor-default transition-all duration-150'
      } w-full min-w-0 text-left rounded-[22px] p-4 flex flex-col gap-2.5 select-none ${opacityClass}`}
    >
      <span className="flex items-center justify-between gap-2 text-[12.5px] font-medium tabular-nums">
        <span className="inline-flex items-center gap-1.5 min-w-0">
          {canDrag && match.group && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelectSwap(match.id, match.group!);
              }}
              aria-label={
                isSelectedSelf
                  ? `Cancel rescheduling ${match.label}`
                  : `Drag or tap to reschedule within Group ${match.group}`
              }
              title={`Drag or tap to swap within Group ${match.group}`}
              className={`-ml-1 p-1 rounded-lg transition-colors cursor-grab active:cursor-grabbing ${
                isSelectedSelf
                  ? 'bg-[var(--court)] text-white'
                  : 'text-[var(--muted)] hover:text-[var(--court)] hover:bg-[var(--court)]/10'
              }`}
            >
              <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
          <span className="font-semibold text-[var(--court)] whitespace-nowrap">
            {courtsLabel}
          </span>
          {!isLocked && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCourtPicker(match.id);
              }}
              aria-expanded={isCourtPickerOpen}
              aria-label={`Add another court for ${match.label}`}
              title="Add another court"
              className={`inline-flex items-center justify-center w-5 h-5 rounded-full border transition-all active:scale-90 cursor-pointer shrink-0 ${
                isCourtPickerOpen
                  ? 'bg-[var(--court)] text-[var(--court-ink)] border-transparent shadow-xs'
                  : 'bg-[var(--court-soft)] text-[var(--court)] border-[var(--court)]/25 hover:bg-[var(--court)] hover:text-[var(--court-ink)]'
              }`}
            >
              <Plus className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
            </button>
          )}
        </span>
        <span className="text-[var(--muted)] truncate text-right">
          {match.label} · {timeLabel}
        </span>
      </span>

      {!isLocked && isCourtPickerOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          className="rounded-[14px] p-2.5 bg-[var(--input-bg)] border border-[var(--line)] flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-[var(--muted)]">
            <span>Select courts</span>
            <button
              type="button"
              onClick={() => onToggleCourtPicker(match.id)}
              className="text-[var(--court)] hover:underline cursor-pointer"
            >
              Done
            </button>
          </div>
          <div className="grid grid-cols-9 gap-1">
            {COURT_CHOICES.map((num) => {
              const selected = matchCourts.includes(num);
              const usedElsewhere = !selected && otherCourtsInSlot.has(num);
              return (
                <button
                  key={num}
                  type="button"
                  aria-pressed={selected}
                  title={
                    selected
                      ? `Remove Court ${num}`
                      : usedElsewhere
                        ? `Add Court ${num} (also used in this slot)`
                        : `Add Court ${num}`
                  }
                  onClick={() => onToggleMatchCourt(stageKey, match.id, matchCourts, num)}
                  className={`h-7 rounded-[8px] text-[12px] font-bold tabular-nums border transition-all cursor-pointer active:scale-95 ${
                    selected
                      ? 'bg-[var(--court)] text-[var(--court-ink)] border-transparent shadow-xs'
                      : usedElsewhere
                        ? 'bg-white/60 dark:bg-slate-800/40 text-[var(--muted)]/75 border-[var(--line)] hover:border-[var(--court)]/50'
                        : 'bg-white/95 dark:bg-slate-800/90 text-[var(--fg)] border-[var(--line)] hover:border-[var(--court)]/60'
                  }`}
                >
                  {num}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {(dateLabel || venue) && (
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] font-medium text-[var(--muted)]">
          {dateLabel && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Calendar className="w-3 h-3 text-[var(--court)] shrink-0" aria-hidden="true" />
              <span>{dateLabel}</span>
            </span>
          )}
          {venue && (
            <span className="inline-flex items-center gap-1 min-w-0">
              <MapPin className="w-3 h-3 text-[var(--court)] shrink-0" aria-hidden="true" />
              <span className="truncate">{venue}</span>
            </span>
          )}
        </span>
      )}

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
        {isSameGroupTarget ? (
          <span className="font-semibold text-[var(--court)]">
            {isDropHover
              ? `Drop to swap within Group ${match.group}`
              : `Swap with Group ${match.group} slot`}
          </span>
        ) : isSelectedSelf ? (
          <span className="font-semibold text-[var(--court)]">
            Select another Group {match.group} match to swap
          </span>
        ) : ready ? (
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
    </div>
  );
}

export function ScheduleView({
  settings,
  stageSchedule,
  computed,
  isLocked,
  onUpdateSettings,
  onOpenScore,
  onSwapGroupSchedule,
  onUpdateMatchCourts,
  onOpenSetup,
}: ScheduleViewProps) {
  const { sched, info, teamMap } = computed;
  const [dragSource, setDragSource] = useState<SwapSource | null>(null);
  const [selectedSwap, setSelectedSwap] = useState<SwapSource | null>(null);
  const [hoverTargetId, setHoverTargetId] = useState<string | null>(null);
  const [openCourtPickerId, setOpenCourtPickerId] = useState<string | null>(null);

  useEffect(() => {
    if (isLocked) {
      setDragSource(null);
      setSelectedSwap(null);
      setHoverTargetId(null);
      setOpenCourtPickerId(null);
    }
  }, [isLocked]);

  useEffect(() => {
    if (!selectedSwap && !openCourtPickerId) return;
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedSwap(null);
        setOpenCourtPickerId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedSwap, openCourtPickerId]);

  const handleToggleCourtPicker = (matchId: string) => {
    if (isLocked) return;
    setOpenCourtPickerId((cur) => (cur === matchId ? null : matchId));
  };

  const handleToggleMatchCourt = (
    stageKey: SetupStageKey,
    matchId: string,
    currentCourts: number[],
    courtNum: number
  ) => {
    if (isLocked) return;
    const exists = currentCourts.includes(courtNum);
    const nextCourts = exists
      ? currentCourts.filter((c) => c !== courtNum)
      : [...currentCourts, courtNum].sort((a, b) => a - b);
    onUpdateMatchCourts(stageKey, matchId, nextCourts);
  };

  const activeSource = dragSource ?? selectedSwap;

  const handleDragStartCard = (
    e: DragEvent<HTMLDivElement>,
    matchId: string,
    group: GroupLetter
  ) => {
    if (isLocked) return;
    setSelectedSwap(null);
    setDragSource({ matchId, group });
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(DRAG_MIME, JSON.stringify({ matchId, group }));
    e.dataTransfer.setData('text/plain', matchId);
  };

  const handleDragEndCard = () => {
    setDragSource(null);
    setHoverTargetId(null);
  };

  const handleDragOverCard = (
    e: DragEvent<HTMLDivElement>,
    matchId: string,
    canAccept: boolean
  ) => {
    if (!canAccept) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (hoverTargetId !== matchId) {
      setHoverTargetId(matchId);
    }
  };

  const handleDragLeaveCard = (matchId: string) => {
    setHoverTargetId((cur) => (cur === matchId ? null : cur));
  };

  const handleDropCard = (
    e: DragEvent<HTMLDivElement>,
    targetMatchId: string,
    targetGroup?: GroupLetter
  ) => {
    e.preventDefault();
    let source = dragSource;
    if (!source) {
      try {
        const raw = e.dataTransfer.getData(DRAG_MIME);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<SwapSource>;
          if (parsed.matchId && parsed.group) {
            source = { matchId: parsed.matchId, group: parsed.group };
          }
        }
      } catch {
        // Ignore malformed drag data
      }
    }
    setDragSource(null);
    setHoverTargetId(null);

    if (
      isLocked ||
      !source ||
      !targetGroup ||
      source.group !== targetGroup ||
      source.matchId === targetMatchId
    ) {
      return;
    }
    onSwapGroupSchedule(source.matchId, targetMatchId);
  };

  const handleToggleSelectSwap = (matchId: string, group: GroupLetter) => {
    if (isLocked) return;
    setSelectedSwap((cur) =>
      cur && cur.matchId === matchId ? null : { matchId, group }
    );
  };

  const handleClickWhileSwapping = (targetMatch: ScheduledMatch) => {
    if (!selectedSwap) return;
    if (targetMatch.id === selectedSwap.matchId) {
      setSelectedSwap(null);
      return;
    }
    if (
      targetMatch.stage === 'G' &&
      targetMatch.group &&
      targetMatch.group === selectedSwap.group
    ) {
      onSwapGroupSchedule(selectedSwap.matchId, targetMatch.id);
      setSelectedSwap(null);
      return;
    }
    setSelectedSwap(null);
  };

  return (
    <div className="flex flex-col gap-7 min-w-0">
      <section className="hidden rounded-[24px] p-5 flex-row flex-wrap items-end gap-4 backdrop-blur-2xl bg-gradient-to-br from-[#DFEEF9] via-[#C8E1F4] to-[#B2D4EE] dark:from-[#1B334B] dark:via-[#15293E] dark:to-[#0F1F30] border border-white/80 dark:border-[#93C5FD]/22 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_12px_30px_-10px_rgba(74,132,184,0.28)] dark:shadow-[inset_0_1px_0_rgba(186,230,253,0.18),0_14px_34px_-10px_rgba(0,0,0,0.6)]">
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
          {isLocked
            ? 'Group matches fill the courts round by round so no team plays twice in one slot. Knockout rounds follow once the groups finish.'
            : 'Drag and drop Round Robin match cards (or tap the grip icon) to reschedule within the same group. Knockout rounds follow once the groups finish.'}
        </p>
      </section>

      {sched.slots.map((list, slotIndex) => {
        const slotMeta = resolveSlotSchedule(sched, settings, stageSchedule, slotIndex);
        const timeStr = slotMeta.time;
        const seenTeams = new Set<string>();
        let hasTeamOverlap = false;
        for (const m of list) {
          const mInfo = info[m.id];
          if (mInfo?.a) {
            if (seenTeams.has(mInfo.a)) hasTeamOverlap = true;
            seenTeams.add(mInfo.a);
          }
          if (mInfo?.b) {
            if (seenTeams.has(mInfo.b)) hasTeamOverlap = true;
            seenTeams.add(mInfo.b);
          }
        }

        const usedCourts = Array.from(
          new Set(list.flatMap((m) => getMatchCourts(m)))
        ).sort((a, b) => a - b);
        const displayCourts =
          slotMeta.courts.length > 0
            ? Array.from(new Set([...slotMeta.courts, ...usedCourts])).sort((a, b) => a - b)
            : usedCourts;
        const courtsText =
          displayCourts.length > 0
            ? `${displayCourts.length === 1 ? 'Court' : 'Courts'} ${displayCourts.join(', ')}`
            : `Courts 1–${slotMeta.availableCourts}`;

        return (
          <section key={slotIndex} className="flex flex-col gap-3.5">
            <header className="flex flex-col gap-2.5 px-4 py-3.5 rounded-[20px] backdrop-blur-2xl bg-white/90 dark:bg-[#121926]/88 border border-[var(--glass-border)] shadow-[inset_0_1px_0_var(--glass-rim),var(--glass-shadow)]">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-baseline flex-wrap gap-x-2.5 gap-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--court)]">
                    {slotMeta.badge}
                  </span>
                  <h2 className="font-display font-bold text-[19px] tracking-[-0.02em] leading-tight text-[var(--fg)]">
                    {slotMeta.title}
                    {slotMeta.sessionCount > 1 ? ` · Session ${slotMeta.sessionIndex + 1}` : ''}
                  </h2>
                  <span className="text-[12.5px] font-medium text-[var(--muted)] tabular-nums">
                    · {list.length} {list.length === 1 ? 'match' : 'matches'}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-[12.5px]">
                  {hasTeamOverlap && (
                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                      Schedule overlap
                    </span>
                  )}
                  {!isLocked && (
                    <button
                      type="button"
                      onClick={onOpenSetup}
                      className="inline-flex items-center gap-1.5 font-semibold text-[var(--court)] hover:underline"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit in Setup</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 border-t border-[var(--line)] text-[13px]">
                <span className="inline-flex items-center gap-1.5 font-bold tabular-nums text-[var(--fg)]">
                  <Clock className="w-3.5 h-3.5 text-[var(--court)] shrink-0" aria-hidden="true" />
                  <span>{timeStr}</span>
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap ${
                    slotMeta.dateLabel
                      ? 'font-semibold text-[var(--fg)]'
                      : 'font-medium text-[var(--muted)]'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5 text-[var(--court)] shrink-0" aria-hidden="true" />
                  <span>{slotMeta.dateLabel || 'Date not set'}</span>
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 min-w-0 ${
                    slotMeta.venue
                      ? 'font-semibold text-[var(--fg)]'
                      : 'font-medium text-[var(--muted)]'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5 text-[var(--court)] shrink-0" aria-hidden="true" />
                  <span className="truncate max-w-[260px] sm:max-w-[380px]">
                    {slotMeta.venue || 'Venue not set'}
                  </span>
                </span>

                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--court)] tabular-nums sm:ml-auto">
                  <Hash className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{courtsText}</span>
                </span>
              </div>
            </header>

            <div className="grid grid-cols-[repeat(auto-fill,minmax(252px,1fr))] gap-3.5">
              {list.map((match) => {
                const otherCourtsInSlot = new Set<number>();
                list.forEach((other) => {
                  if (other.id !== match.id) {
                    getMatchCourts(other).forEach((c) => otherCourtsInSlot.add(c));
                  }
                });
                return (
                  <MatchCard
                    key={match.id}
                    match={match}
                    stageKey={slotMeta.stageKey}
                    info={info[match.id]}
                    teamMap={teamMap}
                    timeLabel={timeStr}
                    dateLabel={slotMeta.dateLabel}
                    venue={slotMeta.venue}
                    isLocked={isLocked}
                    otherCourtsInSlot={otherCourtsInSlot}
                    isCourtPickerOpen={openCourtPickerId === match.id}
                    activeSource={activeSource}
                    isDraggingSelf={dragSource?.matchId === match.id}
                    isSelectedSelf={selectedSwap?.matchId === match.id}
                    isDropHover={hoverTargetId === match.id}
                    onOpen={onOpenScore}
                    onToggleCourtPicker={handleToggleCourtPicker}
                    onToggleMatchCourt={handleToggleMatchCourt}
                    onDragStartCard={handleDragStartCard}
                    onDragEndCard={handleDragEndCard}
                    onDragOverCard={handleDragOverCard}
                    onDragLeaveCard={handleDragLeaveCard}
                    onDropCard={handleDropCard}
                    onToggleSelectSwap={handleToggleSelectSwap}
                    onClickWhileSwapping={handleClickWhileSwapping}
                  />
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
