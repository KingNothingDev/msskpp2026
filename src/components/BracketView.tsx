import { useState, type DragEvent, type KeyboardEvent } from 'react';
import { Calendar, GripVertical, MapPin, Trophy } from 'lucide-react';
import type {
  BracketSlotKey,
  ComputedTournament,
  GroupsMap,
  ScheduleSettings,
  StageScheduleMap,
} from '../types/tournament';
import {
  formatStageDate,
  getInitials,
  getTeamTag,
  groupOf,
  resolveSlotSchedule,
} from '../utils/tournament';

interface BracketViewProps {
  computed: ComputedTournament;
  groups: GroupsMap;
  settings: ScheduleSettings;
  stageSchedule: StageScheduleMap;
  isLocked: boolean;
  selectedSlot: { id: string; from: BracketSlotKey } | null;
  onSelectSlot: (sel: { id: string; from: BracketSlotKey } | null) => void;
  onPlaceTeam: (itemId: string, from: BracketSlotKey, to: BracketSlotKey) => void;
  onShuffleQfDraw: () => void;
  onShuffleDraw: () => void;
  onResetDraw: () => void;
  onOpenScore: (matchId: string) => void;
  onToast: (message: string) => void;
}

type BracketNodeId = 'QF1' | 'QF2' | 'QF3' | 'QF4' | 'SF1' | 'SF2' | 'F' | '3P';

const NODE_LAYOUT: Record<BracketNodeId, [number, number]> = {
  QF1: [20, 24],
  QF2: [20, 194],
  QF3: [20, 365],
  QF4: [20, 536],
  SF1: [364, 109],
  SF2: [364, 450],
  F: [708, 280],
  '3P': [708, 417],
};

const NODE_W = 276;
const NODE_H = 100;
const CANVAS_W = 1004;
const CANVAS_H = 660;

const WIRE_CONNECTIONS: [BracketNodeId, BracketNodeId][] = [
  ['QF1', 'SF1'],
  ['QF2', 'SF1'],
  ['QF3', 'SF2'],
  ['QF4', 'SF2'],
  ['SF1', 'F'],
  ['SF2', 'F'],
  ['SF1', '3P'],
  ['SF2', '3P'],
];

function slotRound(key: BracketSlotKey): 'QF' | 'SF' {
  return key.startsWith('QF') ? 'QF' : 'SF';
}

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

export function BracketView({
  computed,
  groups,
  settings,
  stageSchedule,
  isLocked,
  selectedSlot,
  onSelectSlot,
  onPlaceTeam,
  onShuffleQfDraw,
  onShuffleDraw,
  onResetDraw,
  onOpenScore,
  onToast,
}: BracketViewProps) {
  const [dragData, setDragData] = useState<{ id: string; from: BracketSlotKey } | null>(null);
  const [overSlot, setOverSlot] = useState<BracketSlotKey | null>(null);

  const { info, sched, teamMap, podium } = computed;

  const centerY = (id: BracketNodeId) => NODE_LAYOUT[id][1] + NODE_H / 2;

  const lockedMessage = (slotKey: BracketSlotKey) =>
    slotRound(slotKey) === 'QF'
      ? 'Clear that quarter-final’s score before changing its players.'
      : 'Clear that semi-final’s score before changing its players.';

  const handleSlotClick = (slotKey: BracketSlotKey, itemId: string | null, locked: boolean) => {
    if (isLocked) return;
    if (selectedSlot) {
      if (itemId && selectedSlot.id === itemId && selectedSlot.from === slotKey) {
        onSelectSlot(null);
        return;
      }
      if (slotRound(selectedSlot.from) === slotRound(slotKey)) {
        onPlaceTeam(selectedSlot.id, selectedSlot.from, slotKey);
        return;
      }
    }

    if (itemId) {
      if (locked) {
        onToast(lockedMessage(slotKey));
        return;
      }
      onSelectSlot({ id: itemId, from: slotKey });
    } else if (selectedSlot) {
      onSelectSlot(null);
    }
  };

  const handleSlotKeyDown = (
    e: KeyboardEvent<HTMLDivElement>,
    slotKey: BracketSlotKey,
    itemId: string | null,
    locked: boolean
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSlotClick(slotKey, itemId, locked);
    } else if (e.key === 'Escape' && selectedSlot) {
      onSelectSlot(null);
    }
  };

  const handleDragStart = (
    e: DragEvent<HTMLDivElement>,
    id: string,
    from: BracketSlotKey
  ) => {
    if (isLocked) return;
    setDragData({ id, from });
    onSelectSlot(null);
    try {
      e.dataTransfer.setData('text/plain', JSON.stringify({ id, from }));
      e.dataTransfer.effectAllowed = 'move';
    } catch {
      // Ignore environments where dataTransfer cannot be set
    }
  };

  const handleDragOver = (
    e: DragEvent<HTMLDivElement>,
    slotKey: BracketSlotKey,
    locked: boolean
  ) => {
    if (isLocked || !dragData || locked) return;
    if (slotRound(dragData.from) !== slotRound(slotKey)) return;
    e.preventDefault();
    try {
      e.dataTransfer.dropEffect = 'move';
    } catch {
      // Ignore restricted dataTransfer environments
    }
    if (overSlot !== slotKey) setOverSlot(slotKey);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>, slotKey: BracketSlotKey) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null) && overSlot === slotKey) {
      setOverSlot(null);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>, to: BracketSlotKey) => {
    if (isLocked) return;
    e.preventDefault();
    let current = dragData;
    if (!current) {
      try {
        const raw = e.dataTransfer.getData('text/plain');
        if (raw) {
          const parsed = JSON.parse(raw) as { id?: string; from?: BracketSlotKey };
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
    if (slotRound(current.from) !== slotRound(to)) return;
    onPlaceTeam(current.id, current.from, to);
  };

  const handleDragEnd = () => {
    setDragData(null);
    setOverSlot(null);
  };

  const renderNode = (id: BracketNodeId, kind: 'QF' | 'SF' | 'F') => {
    const match = sched.byId[id];
    const matchInfo = info[id];
    const ready = Boolean(matchInfo.a && matchInfo.b);
    const locked = Boolean(matchInfo.res);
    const isDraggableStage = kind === 'QF' || kind === 'SF';
    const [left, top] = NODE_LAYOUT[id];
    const sameGroup =
      kind === 'QF'
        ? Boolean(matchInfo.seedA && matchInfo.seedB && matchInfo.seedA[0] === matchInfo.seedB[0])
        : isDraggableStage &&
          Boolean(matchInfo.a && matchInfo.b) &&
          groupOf(groups, matchInfo.a!) === groupOf(groups, matchInfo.b!);

    const renderRow = (side: 'a' | 'b') => {
      const teamId = matchInfo[side];
      const seedCode = kind === 'QF' ? (side === 'a' ? matchInfo.seedA : matchInfo.seedB) : undefined;
      const itemId = kind === 'QF' ? (seedCode ?? null) : teamId;
      const isWin = Boolean(matchInfo.res && matchInfo.res.winner === side);
      const isLose = Boolean(matchInfo.res && !isWin);
      const slotKey = isDraggableStage
        ? (`${id}.${side === 'a' ? 0 : 1}` as BracketSlotKey)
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
          title={canDrag ? 'Drag to swap quarter-final or semi-final slot' : undefined}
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
          title={(() => {
            const meta = resolveSlotSchedule(sched, settings, stageSchedule, match.slot);
            return [match.label, `Court ${match.court}`, meta.dateLabel, meta.time, meta.venue]
              .filter(Boolean)
              .join(' · ');
          })()}
          className="h-[26px] shrink-0 flex items-center justify-between gap-2 px-3 bg-[var(--bk-head)] border-b border-[var(--bk-line)] text-[11px] font-semibold tracking-[0.01em] text-[var(--bk-mut)] whitespace-nowrap"
        >
          <span>{match.label}</span>
          <span className="font-medium tabular-nums">
            Court {match.court} ·{' '}
            {resolveSlotSchedule(sched, settings, stageSchedule, match.slot).time}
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
            className="border-0 border-l border-[var(--bk-line)] bg-transparent text-[var(--bk-mut)] grid place-items-center p-0 enabled:hover:text-[var(--bk-fg)] enabled:hover:bg-[var(--bk-head)] disabled:cursor-default disabled:opacity-35 transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <circle cx="7" cy="2.5" r="1.3" fill="currentColor" />
              <circle cx="7" cy="7" r="1.3" fill="currentColor" />
              <circle cx="7" cy="11.5" r="1.3" fill="currentColor" />
            </svg>
          </button>
        </div>

        {sameGroup && (
          <span className="absolute top-[calc(100%+6px)] left-2 text-[12px] font-semibold text-[var(--bk-warn)] whitespace-nowrap">
            Same-group rematch
          </span>
        )}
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
              Knockout Draw
            </h2>
            <p className="mt-1 text-[13.5px] text-[var(--muted)] leading-relaxed">
              Drag any team onto another slot within the quarter-finals or semi-finals to swap
              matchups before a score is recorded. On touchscreens, tap a team, then tap the target
              slot. Tags show group finish, so A1 is the Group A winner.
            </p>
          </div>

          <div className="hidden flex-wrap gap-2">
            <button
              type="button"
              onClick={onShuffleQfDraw}
              className="hidden ios-pill-btn items-center justify-center min-h-[40px] px-4 py-2 rounded-full text-[13.5px] font-semibold text-[var(--fg)] whitespace-nowrap shrink-0"
            >
              Shuffle quarter-finals
            </button>
            <button
              type="button"
              onClick={onShuffleDraw}
              className="hidden ios-pill-btn items-center justify-center min-h-[40px] px-4 py-2 rounded-full text-[13.5px] font-semibold text-[var(--fg)] whitespace-nowrap shrink-0"
            >
              Shuffle semi-finals
            </button>
            <button
              type="button"
              onClick={onResetDraw}
              className="hidden ios-pill-btn items-center justify-center min-h-[40px] px-4 py-2 rounded-full text-[13.5px] font-semibold text-[var(--fg)] whitespace-nowrap shrink-0"
            >
              Reset order
            </button>
          </div>
        </div>

        {(['QF', 'SF', 'F'] as const).some(
          (k) => stageSchedule[k].date || stageSchedule[k].time || stageSchedule[k].venue.trim()
        ) && (
          <div className="mt-3.5 pt-3 border-t border-white/50 dark:border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[12.5px]">
            {(
              [
                ['QF', 'Quarter-finals'],
                ['SF', 'Semi-finals'],
                ['F', 'Finals & 3rd/4th'],
              ] as const
            ).map(([stageKey, stageTitle]) => {
              const cfg = stageSchedule[stageKey];
              const dateLabel = formatStageDate(cfg.date);
              const venue = cfg.venue.trim();
              if (!dateLabel && !cfg.time && !venue) return null;
              return (
                <div
                  key={stageKey}
                  className="rounded-[14px] px-3 py-2 bg-white/55 dark:bg-black/20 border border-white/60 dark:border-white/10 flex flex-col gap-0.5 min-w-0"
                >
                  <span className="font-semibold text-[var(--fg)]">{stageTitle}</span>
                  {(dateLabel || cfg.time) && (
                    <span className="inline-flex items-center gap-1.5 text-[var(--muted)] tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-[var(--court)] shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {[dateLabel, cfg.time].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                  )}
                  {venue && (
                    <span className="inline-flex items-center gap-1.5 text-[var(--muted)] min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-[var(--court)] shrink-0" aria-hidden="true" />
                      <span className="truncate">{venue}</span>
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="bracket-surface overflow-x-auto border border-[var(--glass-border)] rounded-[26px] shadow-[var(--glass-shadow)]">
        <div
          className="relative mx-auto text-[var(--bk-fg)]"
          style={{ width: `${CANVAS_W}px`, height: `${CANVAS_H}px` }}
        >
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

            {(Object.keys(NODE_LAYOUT) as BracketNodeId[]).map((id) => {
              const [x] = NODE_LAYOUT[id];
              const y = centerY(id);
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
                  {!id.startsWith('Q') && (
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

          {renderNode('QF1', 'QF')}
          {renderNode('QF2', 'QF')}
          {renderNode('QF3', 'QF')}
          {renderNode('QF4', 'QF')}
          {renderNode('SF1', 'SF')}
          {renderNode('SF2', 'SF')}
          {renderNode('F', 'F')}
          {renderNode('3P', 'F')}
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
                  Champions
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
