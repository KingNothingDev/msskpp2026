import { useEffect, useState, type DragEvent, type KeyboardEvent } from 'react';
import {
  Calendar,
  Check,
  Clock,
  GripVertical,
  Hash,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type {
  ComputedTournament,
  ScheduleSettings,
  StageScheduleMap,
  Tier2MatchId,
  Tier2SlotKey,
  Tier2StageSchedule,
} from '../types/tournament';
import {
  formatMatchCourts,
  getInitials,
  getTeamTag,
  resolveTier2StageMeta,
} from '../utils/tournament';

interface Tier2BracketViewProps {
  computed: ComputedTournament;
  settings: ScheduleSettings;
  stageSchedule: StageScheduleMap;
  isLocked: boolean;
  onPlaceTier2Seed: (from: Tier2SlotKey, to: Tier2SlotKey) => void;
  onShuffleTier2Draw: () => void;
  onResetTier2Draw: () => void;
  onFillTier2Stage: () => void;
  onUpdateTier2Schedule: (stageKey: 'SF' | 'F', nextSchedule: Tier2StageSchedule) => void;
  onOpenScore: (matchId: string) => void;
  onToast: (message: string) => void;
}

const COURT_CHOICES = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

const NODE_LAYOUT: Record<Tier2MatchId, [number, number]> = {
  T2SF1: [44, 52],
  T2SF2: [44, 248],
  T2F: [420, 92],
  T23P: [420, 248],
};

const NODE_W = 296;
const NODE_H = 104;
const CANVAS_W = 760;
const CANVAS_H = 408;

const WIRE_CONNECTIONS: [Tier2MatchId, Tier2MatchId][] = [
  ['T2SF1', 'T2F'],
  ['T2SF2', 'T2F'],
  ['T2SF1', 'T23P'],
  ['T2SF2', 'T23P'],
];

function PlaceholderText({ text }: { text?: string }) {
  const match = /^(Winner of|Loser of) (.*)$/.exec(text || '');
  if (match) {
    return (
      <>
        <span className="text-[var(--bk-mut)]">{match[1]} </span>
        {match[2]}
      </>
    );
  }
  return <>{text || 'To be decided'}</>;
}

export function Tier2BracketView({
  computed,
  settings,
  stageSchedule,
  isLocked,
  onPlaceTier2Seed,
  onShuffleTier2Draw,
  onResetTier2Draw,
  onFillTier2Stage,
  onUpdateTier2Schedule,
  onOpenScore,
  onToast,
}: Tier2BracketViewProps) {
  const [selectedSlot, setSelectedSlot] = useState<{ id: string; from: Tier2SlotKey } | null>(
    null
  );
  const [dragData, setDragData] = useState<{ id: string; from: Tier2SlotKey } | null>(null);
  const [overSlot, setOverSlot] = useState<Tier2SlotKey | null>(null);
  const [editingStage, setEditingStage] = useState<'SF' | 'F' | null>(null);
  const [quickCourtStage, setQuickCourtStage] = useState<'SF' | 'F' | null>(null);
  const [draft, setDraft] = useState<Tier2StageSchedule>({
    date: '',
    time: '',
    venue: '',
    courts: [],
  });

  useEffect(() => {
    if (isLocked) {
      setEditingStage(null);
      setQuickCourtStage(null);
    }
  }, [isLocked]);

  const { sched, teamMap, tier2 } = computed;
  const { info, byId, podium } = tier2;

  const sfMeta = resolveTier2StageMeta(sched, settings, stageSchedule, 'SF');
  const fMeta = resolveTier2StageMeta(sched, settings, stageSchedule, 'F');
  const stageMetaMap = { SF: sfMeta, F: fMeta };

  const startEditingStage = (stageKey: 'SF' | 'F') => {
    if (isLocked) return;
    const meta = stageMetaMap[stageKey];
    const existing = stageSchedule[stageKey]?.tier2Schedule;
    setQuickCourtStage(null);
    setDraft({
      date: existing?.date ?? meta.date,
      time: existing?.time ?? meta.time,
      venue: existing?.venue ?? meta.venue,
      courts: existing?.courts?.length ? existing.courts.slice() : meta.courts.slice(),
    });
    setEditingStage(stageKey);
  };

  const handleToggleDraftCourt = (courtNum: number) => {
    setDraft((prev) => {
      const exists = prev.courts.includes(courtNum);
      if (exists && prev.courts.length <= 1) {
        onToast('Select at least one court.');
        return prev;
      }
      const nextCourts = exists
        ? prev.courts.filter((c) => c !== courtNum)
        : [...prev.courts, courtNum].sort((a, b) => a - b);
      return { ...prev, courts: nextCourts };
    });
  };

  const handleSaveStageEdit = (stageKey: 'SF' | 'F') => {
    if (isLocked) return;
    onUpdateTier2Schedule(stageKey, {
      date: draft.date,
      time: draft.time,
      venue: draft.venue.trim().slice(0, 80),
      courts: draft.courts.slice().sort((a, b) => a - b),
    });
    setEditingStage(null);
  };

  const handleQuickToggleCourt = (stageKey: 'SF' | 'F', courtNum: number) => {
    if (isLocked) return;
    const meta = stageMetaMap[stageKey];
    const existing = stageSchedule[stageKey]?.tier2Schedule;
    const currentCourts = existing?.courts?.length ? existing.courts : meta.courts;
    const exists = currentCourts.includes(courtNum);
    if (exists && currentCourts.length <= 1) {
      onToast('Keep at least one court selected.');
      return;
    }
    const nextCourts = exists
      ? currentCourts.filter((c) => c !== courtNum)
      : [...currentCourts, courtNum].sort((a, b) => a - b);
    onUpdateTier2Schedule(stageKey, {
      date: existing?.date ?? meta.date,
      time: existing?.time ?? meta.time,
      venue: existing?.venue ?? meta.venue,
      courts: nextCourts,
    });
  };

  const centerY = (id: Tier2MatchId) => NODE_LAYOUT[id][1] + NODE_H / 2;

  const handleSlotClick = (slotKey: Tier2SlotKey, itemId: string | null, locked: boolean) => {
    if (isLocked) return;
    if (selectedSlot) {
      if (itemId && selectedSlot.id === itemId && selectedSlot.from === slotKey) {
        setSelectedSlot(null);
        return;
      }
      onPlaceTier2Seed(selectedSlot.from, slotKey);
      setSelectedSlot(null);
      return;
    }

    if (itemId) {
      if (locked) {
        onToast('Clear that Tier-2 semi-final’s score before changing its teams.');
        return;
      }
      setSelectedSlot({ id: itemId, from: slotKey });
    }
  };

  const handleSlotKeyDown = (
    e: KeyboardEvent<HTMLDivElement>,
    slotKey: Tier2SlotKey,
    itemId: string | null,
    locked: boolean
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSlotClick(slotKey, itemId, locked);
    } else if (e.key === 'Escape' && selectedSlot) {
      setSelectedSlot(null);
    }
  };

  const handleDragStart = (e: DragEvent<HTMLDivElement>, id: string, from: Tier2SlotKey) => {
    if (isLocked) return;
    setDragData({ id, from });
    setSelectedSlot(null);
    try {
      e.dataTransfer.setData('text/plain', JSON.stringify({ id, from }));
      e.dataTransfer.effectAllowed = 'move';
    } catch {
      // Ignore environments where dataTransfer cannot be set
    }
  };

  const handleDragOver = (
    e: DragEvent<HTMLDivElement>,
    slotKey: Tier2SlotKey,
    locked: boolean
  ) => {
    if (isLocked || !dragData || locked) return;
    e.preventDefault();
    try {
      e.dataTransfer.dropEffect = 'move';
    } catch {
      // Ignore restricted dataTransfer environments
    }
    if (overSlot !== slotKey) setOverSlot(slotKey);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>, slotKey: Tier2SlotKey) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null) && overSlot === slotKey) {
      setOverSlot(null);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>, to: Tier2SlotKey) => {
    if (isLocked) return;
    e.preventDefault();
    let current = dragData;
    if (!current) {
      try {
        const raw = e.dataTransfer.getData('text/plain');
        if (raw) {
          const parsed = JSON.parse(raw) as { id?: string; from?: Tier2SlotKey };
          if (parsed.id && parsed.from) {
            current = { id: parsed.id, from: parsed.from };
          }
        }
      } catch {
        // Ignore invalid drag payload
      }
    }
    setDragData(null);
    setOverSlot(null);
    if (!current) return;
    onPlaceTier2Seed(current.from, to);
  };

  const handleDragEnd = () => {
    setDragData(null);
    setOverSlot(null);
  };

  const renderNode = (id: Tier2MatchId, kind: 'SF' | 'F') => {
    const match = byId[id];
    const matchInfo = info[id];
    const ready = Boolean(matchInfo.a && matchInfo.b);
    const locked = Boolean(matchInfo.res);
    const isDraggableStage = kind === 'SF';
    const [left, top] = NODE_LAYOUT[id];
    const meta = kind === 'SF' ? sfMeta : fMeta;

    const renderRow = (side: 'a' | 'b') => {
      const teamId = matchInfo[side];
      const seedCode = kind === 'SF' ? (side === 'a' ? matchInfo.seedA : matchInfo.seedB) : undefined;
      const itemId = kind === 'SF' ? (seedCode ?? null) : teamId;
      const isWin = Boolean(matchInfo.res && matchInfo.res.winner === side);
      const isLose = Boolean(matchInfo.res && !isWin);
      const slotKey = isDraggableStage
        ? (`${id}.${side === 'a' ? 0 : 1}` as Tier2SlotKey)
        : undefined;
      const isSelected = Boolean(
        slotKey && itemId && selectedSlot?.id === itemId && selectedSlot.from === slotKey
      );
      const isDragging = Boolean(
        slotKey && itemId && dragData?.id === itemId && dragData.from === slotKey
      );
      const isDragOver = Boolean(slotKey && overSlot === slotKey);
      const canDrag = Boolean(!isLocked && slotKey && itemId && !locked);

      return (
        <div
          key={side}
          tabIndex={!isLocked && slotKey ? 0 : undefined}
          draggable={canDrag}
          title={canDrag ? 'Drag to swap Tier-2 semi-final slot' : undefined}
          onClick={!isLocked && slotKey ? () => handleSlotClick(slotKey, itemId, locked) : undefined}
          onKeyDown={
            !isLocked && slotKey
              ? (e) => handleSlotKeyDown(e, slotKey, itemId, locked)
              : undefined
          }
          onDragStart={
            canDrag && slotKey && itemId
              ? (e) => handleDragStart(e, itemId, slotKey)
              : undefined
          }
          onDragOver={slotKey ? (e) => handleDragOver(e, slotKey, locked) : undefined}
          onDragLeave={slotKey ? (e) => handleDragLeave(e, slotKey) : undefined}
          onDrop={slotKey ? (e) => handleDrop(e, slotKey) : undefined}
          onDragEnd={canDrag ? handleDragEnd : undefined}
          className={`relative grid ${
            canDrag
              ? 'grid-cols-[12px_24px_minmax(0,1fr)_auto] gap-2 px-2'
              : 'grid-cols-[24px_minmax(0,1fr)_auto] gap-2.5 px-2.5'
          } items-center text-[13px] min-w-0 select-none transition-colors ${
            side === 'b'
              ? 'before:content-[""] before:absolute before:left-2.5 before:right-2.5 before:top-0 before:border-t before:border-[var(--bk-line)]'
              : ''
          } ${canDrag ? 'cursor-grab active:cursor-grabbing hover:bg-[rgba(255,255,255,0.055)]' : ''} ${
            isDragOver ? 'bg-[rgba(56,160,255,0.24)] ring-1 ring-inset ring-[var(--bk-hot)]' : ''
          } ${
            isSelected
              ? 'outline-[1.5px] outline-[var(--bk-hot)] -outline-offset-2 rounded-[8px] bg-[rgba(56,160,255,0.14)]'
              : ''
          } ${isDragging ? 'opacity-40' : ''}`}
        >
          {canDrag && (
            <GripVertical
              className="w-3 h-3 text-[var(--bk-mut)] opacity-75 shrink-0"
              aria-hidden="true"
            />
          )}

          <span className="w-[24px] h-[24px] rounded-full bg-[var(--bk-head)] border border-[var(--bk-line)] grid place-items-center font-semibold text-[10.5px] tracking-[0.01em] text-[var(--bk-mut)] shrink-0">
            {teamId ? getInitials(teamMap[teamId]) : seedCode ?? ''}
          </span>

          <span
            className={`min-w-0 truncate ${
              isWin
                ? 'font-bold text-[var(--bk-fg)]'
                : isLose
                  ? 'text-[var(--bk-mut)]'
                  : 'font-medium text-[var(--bk-fg)]'
            }`}
          >
            {teamId ? (
              <>
                {teamMap[teamId]}
                <span className="font-semibold text-[11px] text-[var(--bk-hot)] ml-1.5">
                  {getTeamTag(computed, teamId)}
                </span>
              </>
            ) : (
              <PlaceholderText text={side === 'a' ? matchInfo.la : matchInfo.lb} />
            )}
          </span>

          <span
            className={`flex gap-1.5 tabular-nums font-bold text-[14px] ${
              isWin ? 'text-[var(--bk-hot)]' : 'text-[var(--bk-mut)]'
            }`}
          >
            {matchInfo.res && <span>{side === 'a' ? matchInfo.res.sa : matchInfo.res.sb}</span>}
          </span>
        </div>
      );
    };

    return (
      <article
        key={id}
        style={{
          left: `${left}px`,
          top: `${top}px`,
          width: `${NODE_W}px`,
          height: `${NODE_H}px`,
          boxShadow: 'inset 0 1px 0 var(--bk-rim), 0 10px 26px -8px rgba(0, 0, 0, 0.5)',
        }}
        className="absolute bg-[var(--bk-card)] backdrop-blur-xl border border-[var(--bk-line)] rounded-[16px] flex flex-col overflow-hidden"
      >
        <header
          title={[match.label, formatMatchCourts(match), meta.dateLabel, meta.time, meta.venue]
            .filter(Boolean)
            .join(' · ')}
          className="h-[26px] shrink-0 flex items-center justify-between gap-2 px-3 bg-[var(--bk-head)] border-b border-[var(--bk-line)] text-[11px] font-semibold tracking-[0.01em] text-[var(--bk-mut)] whitespace-nowrap"
        >
          <span>{match.label}</span>
          <span className="font-medium tabular-nums">
            {formatMatchCourts(match)} · {meta.time}
          </span>
        </header>

        <div className="flex-1 grid grid-cols-[1fr_34px] min-h-0">
          <div className="grid grid-rows-2 min-w-0">
            {renderRow('a')}
            {renderRow('b')}
          </div>

          <button
            type="button"
            disabled={!ready || isLocked}
            onClick={() => ready && !isLocked && onOpenScore(id)}
            aria-label={`${matchInfo.res ? 'Edit' : 'Enter'} score, ${match.label}`}
            className="border-0 border-l border-[var(--bk-line)] bg-transparent text-[var(--bk-mut)] grid place-items-center p-0 enabled:hover:text-[var(--bk-fg)] enabled:hover:bg-[var(--bk-head)] disabled:cursor-default disabled:opacity-35 transition-colors cursor-pointer"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <circle cx="7" cy="2.5" r="1.3" fill="currentColor" />
              <circle cx="7" cy="7" r="1.3" fill="currentColor" />
              <circle cx="7" cy="11.5" r="1.3" fill="currentColor" />
            </svg>
          </button>
        </div>
      </article>
    );
  };

  const podiumRows: [string | null, string][] = [
    [podium.first, '1st'],
    [podium.second, '2nd'],
    [podium.third, '3rd'],
    [podium.fourth, '4th'],
  ];

  return (
    <div className="flex flex-col gap-5 min-w-0">
      <section className="rounded-[24px] p-5 backdrop-blur-2xl bg-gradient-to-br from-[#DFEEF9] via-[#C8E1F4] to-[#B2D4EE] dark:from-[#1B334B] dark:via-[#15293E] dark:to-[#0F1F30] border border-white/80 dark:border-[#93C5FD]/22 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_12px_30px_-10px_rgba(74,132,184,0.28)] dark:shadow-[inset_0_1px_0_rgba(186,230,253,0.18),0_14px_34px_-10px_rgba(0,0,0,0.6)]">
        <div className="flex flex-wrap justify-between items-start gap-4">
          <div className="max-w-2xl">
            <h2 className="font-display font-bold text-[22px] tracking-[-0.02em] text-[var(--fg)]">
              Bracket (Tier-2) · Plate Knockout
            </h2>
            <p className="mt-1 text-[13.5px] text-[var(--muted)] leading-relaxed">
              The 3rd-placed team from each round-robin group (A3, B3, C3, D3) advances to the
              Tier-2 Semi-finals, followed by the Tier-2 Final and 3rd/4th place playoff. Drag any
              semi-final slot to swap matchups before scores are recorded.
            </p>
          </div>

          {!isLocked && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onFillTier2Stage}
                title="Generate sample 5 doubles pair scores for ready Tier-2 matches"
                className="ios-pill-btn inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-full text-[13px] font-semibold text-[var(--fg)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--court)]" aria-hidden="true" />
                <span>Fill sample scores</span>
              </button>
              <button
                type="button"
                onClick={onShuffleTier2Draw}
                className="ios-pill-btn inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-full text-[13px] font-semibold text-[var(--fg)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 text-[var(--court)]" aria-hidden="true" />
                <span>Shuffle</span>
              </button>
              <button
                type="button"
                onClick={onResetTier2Draw}
                className="ios-pill-btn inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-full text-[13px] font-semibold text-[var(--fg)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[var(--muted)]" aria-hidden="true" />
                <span>Reset order</span>
              </button>
            </div>
          )}
        </div>

        <div className="mt-3.5 pt-3 border-t border-white/50 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12.5px]">
          {(
            [
              ['SF', 'Tier-2 Semi-finals'],
              ['F', 'Tier-2 Final & 3rd/4th'],
            ] as const
          ).map(([stageKey, stageTitle]) => {
            const meta = stageMetaMap[stageKey];
            const isEditing = !isLocked && editingStage === stageKey;
            const isQuickCourtsOpen = !isLocked && quickCourtStage === stageKey && !isEditing;
            const courtsLabel = `${meta.courts.length === 1 ? 'Court' : 'Courts'} ${meta.courts.join(', ')}`;

            return (
              <div
                key={stageKey}
                className="rounded-[16px] p-3 bg-white/65 dark:bg-black/25 border border-white/70 dark:border-white/12 flex flex-col gap-2 min-w-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[13.5px] text-[var(--fg)]">{stageTitle}</span>
                  {!isLocked && !isEditing && (
                    <button
                      type="button"
                      onClick={() => startEditingStage(stageKey)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11.5px] font-semibold text-[var(--court)] bg-[var(--court-soft)] hover:bg-[var(--court)] hover:text-[var(--court-ink)] transition-colors cursor-pointer shrink-0"
                    >
                      <Pencil className="w-3 h-3" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                  )}
                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => setEditingStage(null)}
                      aria-label={`Cancel editing ${stageTitle}`}
                      className="w-6 h-6 rounded-full bg-[var(--input-bg)] text-[var(--muted)] hover:text-[var(--fg)] grid place-items-center cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {isEditing ? (
                  <div className="flex flex-col gap-2.5 pt-0.5">
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex flex-col gap-1 text-[11px] font-semibold text-[var(--muted)]">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-[var(--court)]" aria-hidden="true" />
                          <span>Date</span>
                        </span>
                        <input
                          type="date"
                          value={draft.date}
                          onChange={(e) => setDraft((prev) => ({ ...prev, date: e.target.value }))}
                          className="ios-input min-h-[34px] px-2.5 py-1 rounded-[10px] text-[12.5px] font-medium text-[var(--fg)] tabular-nums"
                        />
                      </label>

                      <label className="flex flex-col gap-1 text-[11px] font-semibold text-[var(--muted)]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[var(--court)]" aria-hidden="true" />
                          <span>Time</span>
                        </span>
                        <input
                          type="time"
                          value={draft.time}
                          onChange={(e) => setDraft((prev) => ({ ...prev, time: e.target.value }))}
                          className="ios-input min-h-[34px] px-2.5 py-1 rounded-[10px] text-[12.5px] font-medium text-[var(--fg)] tabular-nums"
                        />
                      </label>
                    </div>

                    <label className="flex flex-col gap-1 text-[11px] font-semibold text-[var(--muted)]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[var(--court)]" aria-hidden="true" />
                        <span>Venue</span>
                      </span>
                      <input
                        type="text"
                        maxLength={80}
                        value={draft.venue}
                        placeholder="e.g. Kompleks Tenis Jalan Duta"
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, venue: e.target.value.slice(0, 80) }))
                        }
                        className="ios-input min-h-[34px] px-2.5 py-1 rounded-[10px] text-[12.5px] font-medium text-[var(--fg)] placeholder:text-[var(--muted)]/70"
                      />
                    </label>

                    <div className="flex flex-col gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--muted)]">
                        <Hash className="w-3 h-3 text-[var(--court)]" aria-hidden="true" />
                        <span>Courts (1–9)</span>
                      </span>
                      <div className="grid grid-cols-9 gap-1">
                        {COURT_CHOICES.map((num) => {
                          const active = draft.courts.includes(num);
                          return (
                            <button
                              key={num}
                              type="button"
                              aria-pressed={active}
                              onClick={() => handleToggleDraftCourt(num)}
                              className={`h-7 rounded-[8px] text-[12px] font-bold tabular-nums border transition-all cursor-pointer active:scale-95 ${
                                active
                                  ? 'bg-[var(--court)] text-[var(--court-ink)] border-transparent shadow-xs'
                                  : 'ios-input text-[var(--fg)] hover:border-[var(--court)]/50'
                              }`}
                            >
                              {num}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setEditingStage(null)}
                        className="px-3 py-1.5 rounded-full text-[12px] font-semibold text-[var(--muted)] hover:text-[var(--fg)] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveStageEdit(stageKey)}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-[12px] font-semibold bg-[var(--court)] text-[var(--court-ink)] shadow-xs hover:opacity-92 active:scale-95 transition-all cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Save</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1 min-w-0">
                    <span className="inline-flex items-center gap-1.5 text-[var(--muted)] tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-[var(--court)] shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {[meta.dateLabel || 'Date not set', meta.time].filter(Boolean).join(' · ')}
                      </span>
                    </span>

                    <span className="inline-flex items-center gap-1.5 text-[var(--muted)] min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-[var(--court)] shrink-0" aria-hidden="true" />
                      <span className="truncate">{meta.venue || 'Venue not set'}</span>
                    </span>

                    <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--court)] tabular-nums">
                        <Hash className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{courtsLabel}</span>
                      </span>
                      {!isLocked && (
                        <button
                          type="button"
                          onClick={() =>
                            setQuickCourtStage((cur) => (cur === stageKey ? null : stageKey))
                          }
                          aria-expanded={isQuickCourtsOpen}
                          aria-label={`Add another court for ${stageTitle}`}
                          title="Add another court"
                          className={`inline-flex items-center justify-center w-5 h-5 rounded-full border transition-all active:scale-90 cursor-pointer shrink-0 ${
                            isQuickCourtsOpen
                              ? 'bg-[var(--court)] text-[var(--court-ink)] border-transparent shadow-xs'
                              : 'bg-[var(--court-soft)] text-[var(--court)] border-[var(--court)]/25 hover:bg-[var(--court)] hover:text-[var(--court-ink)]'
                          }`}
                        >
                          <Plus className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {isQuickCourtsOpen && (
                      <div className="mt-1.5 rounded-[12px] p-2 bg-white/80 dark:bg-slate-900/70 border border-[var(--line)] flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--muted)]">
                          <span>Add / toggle courts</span>
                          <button
                            type="button"
                            onClick={() => setQuickCourtStage(null)}
                            className="text-[var(--court)] hover:underline cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                        <div className="grid grid-cols-9 gap-1">
                          {COURT_CHOICES.map((num) => {
                            const active = meta.courts.includes(num);
                            return (
                              <button
                                key={num}
                                type="button"
                                aria-pressed={active}
                                onClick={() => handleQuickToggleCourt(stageKey, num)}
                                className={`h-7 rounded-[8px] text-[12px] font-bold tabular-nums border transition-all cursor-pointer active:scale-95 ${
                                  active
                                    ? 'bg-[var(--court)] text-[var(--court-ink)] border-transparent shadow-xs'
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
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <div className="bracket-surface overflow-x-auto border border-[var(--glass-border)] rounded-[26px] shadow-[var(--glass-shadow)]">
        <div
          className="relative mx-auto text-[var(--bk-fg)]"
          style={{ width: `${CANVAS_W}px`, height: `${CANVAS_H}px` }}
        >
          <div className="absolute top-3.5 left-[44px] w-[296px] text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--bk-mut)]">
            Semi-finals (3rd in Group)
          </div>
          <div className="absolute top-3.5 left-[420px] w-[296px] text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--bk-mut)]">
            Final &amp; 3rd / 4th Place
          </div>

          <svg
            className="absolute left-0 top-0 pointer-events-none"
            width={CANVAS_W}
            height={CANVAS_H}
            viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
            aria-hidden="true"
          >
            {WIRE_CONNECTIONS.map(([from, to]) => {
              const x1 = NODE_LAYOUT[from][0] + NODE_W;
              const y1 = centerY(from);
              const x2 = NODE_LAYOUT[to][0];
              const y2 = centerY(to);
              const k = (x2 - x1) / 2;
              const active = Boolean(info[from]?.res);
              return (
                <path
                  key={`${from}-${to}`}
                  d={`M${x1} ${y1} C${x1 + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}`}
                  fill="none"
                  stroke={active ? 'var(--bk-wire-on)' : 'var(--bk-wire)'}
                  strokeWidth={active ? 2 : 1.5}
                />
              );
            })}

            {(Object.keys(NODE_LAYOUT) as Tier2MatchId[]).map((id) => {
              const [x] = NODE_LAYOUT[id];
              const y = centerY(id);
              const isSf = id === 'T2SF1' || id === 'T2SF2';
              return (
                <g key={id}>
                  <circle
                    cx={x + NODE_W}
                    cy={y}
                    r={3.5}
                    fill="var(--bk-bg)"
                    stroke="var(--bk-wire)"
                    strokeWidth={1.4}
                  />
                  {!isSf && (
                    <circle
                      cx={x}
                      cy={y}
                      r={3.5}
                      fill="var(--bk-bg)"
                      stroke="var(--bk-wire)"
                      strokeWidth={1.4}
                    />
                  )}
                </g>
              );
            })}
          </svg>

          {renderNode('T2SF1', 'SF')}
          {renderNode('T2SF2', 'SF')}
          {renderNode('T2F', 'F')}
          {renderNode('T23P', 'F')}
        </div>
      </div>

      {(podium.first || podium.third) && (
        <section className="ios-glass rounded-[24px] p-4 flex flex-col gap-3 max-w-[420px]">
          {podium.first && (
            <div className="rounded-[18px] px-4 py-3.5 bg-[var(--ball)] text-[var(--ball-ink)] flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-black/10 grid place-items-center shrink-0">
                <Trophy className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <span className="block text-[12px] font-semibold uppercase tracking-[0.06em] opacity-75">
                  Tier-2 Champions
                </span>
                <span className="font-display font-bold text-[22px] tracking-[-0.02em] leading-tight break-words">
                  {teamMap[podium.first]}
                </span>
              </div>
            </div>
          )}

          <ol className="m-0 p-0 list-none flex flex-col divide-y divide-[var(--line)]">
            {podiumRows
              .filter((row): row is [string, string] => Boolean(row[0]))
              .map(([teamId, pos]) => (
                <li key={pos} className="flex gap-3 items-baseline py-2 px-1">
                  <span className="font-display font-bold text-[15px] w-[32px] text-[var(--muted)] tabular-nums">
                    {pos}
                  </span>
                  <span className="font-semibold text-[15px] text-[var(--fg)]">
                    {teamMap[teamId]}
                  </span>
                </li>
              ))}
          </ol>
        </section>
      )}
    </div>
  );
}
