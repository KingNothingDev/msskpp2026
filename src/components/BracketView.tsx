import { useState, type DragEvent, type KeyboardEvent } from 'react';
import type {
  BracketSlotKey,
  ComputedTournament,
  GroupsMap,
  ScheduleSettings,
} from '../types/tournament';
import { formatTime, getInitials, getTeamTag, groupOf } from '../utils/tournament';

interface BracketViewProps {
  computed: ComputedTournament;
  groups: GroupsMap;
  settings: ScheduleSettings;
  selectedSlot: { team: string; from: BracketSlotKey } | null;
  onSelectSlot: (sel: { team: string; from: BracketSlotKey } | null) => void;
  onPlaceTeam: (team: string, from: BracketSlotKey, to: BracketSlotKey) => void;
  onShuffleQfDraw: () => void;
  onShuffleDraw: () => void;
  onResetDraw: () => void;
  onOpenScore: (matchId: string) => void;
  onToast: (message: string) => void;
}

type BracketNodeId = 'QF1' | 'QF2' | 'QF3' | 'QF4' | 'SF1' | 'SF2' | 'F' | '3P';

const NODE_LAYOUT: Record<BracketNodeId, [number, number]> = {
  QF1: [24, 24],
  QF2: [24, 194],
  QF3: [24, 365],
  QF4: [24, 536],
  SF1: [366, 109],
  SF2: [366, 450],
  F: [707, 280],
  '3P': [707, 417],
};

const NODE_W = 256;
const NODE_H = 96;
const CANVAS_W = 987;
const CANVAS_H = 656;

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
  selectedSlot,
  onSelectSlot,
  onPlaceTeam,
  onShuffleQfDraw,
  onShuffleDraw,
  onResetDraw,
  onOpenScore,
  onToast,
}: BracketViewProps) {
  const [dragData, setDragData] = useState<{ team: string; from: BracketSlotKey } | null>(null);
  const [overSlot, setOverSlot] = useState<BracketSlotKey | null>(null);

  const { info, sched, teamMap, podium } = computed;

  const centerY = (id: BracketNodeId) => NODE_LAYOUT[id][1] + NODE_H / 2;

  const lockedMessage = (slotKey: BracketSlotKey) =>
    slotRound(slotKey) === 'QF'
      ? 'Clear that quarter-final’s score before changing its players.'
      : 'Clear that semi-final’s score before changing its players.';

  const handleSlotClick = (slotKey: BracketSlotKey, teamId: string | null, locked: boolean) => {
    if (selectedSlot) {
      if (teamId && selectedSlot.team === teamId && selectedSlot.from === slotKey) {
        onSelectSlot(null);
        return;
      }
      if (slotRound(selectedSlot.from) === slotRound(slotKey)) {
        onPlaceTeam(selectedSlot.team, selectedSlot.from, slotKey);
        return;
      }
    }

    if (teamId) {
      if (locked) {
        onToast(lockedMessage(slotKey));
        return;
      }
      onSelectSlot({ team: teamId, from: slotKey });
    } else if (selectedSlot) {
      onSelectSlot(null);
    }
  };

  const handleSlotKeyDown = (
    e: KeyboardEvent<HTMLDivElement>,
    slotKey: BracketSlotKey,
    teamId: string | null,
    locked: boolean
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSlotClick(slotKey, teamId, locked);
    } else if (e.key === 'Escape' && selectedSlot) {
      onSelectSlot(null);
    }
  };

  const handleDragStart = (
    e: DragEvent<HTMLDivElement>,
    team: string,
    from: BracketSlotKey
  ) => {
    setDragData({ team, from });
    onSelectSlot(null);
    try {
      e.dataTransfer.setData('text/plain', JSON.stringify({ team, from }));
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
    if (!dragData || locked) return;
    if (slotRound(dragData.from) !== slotRound(slotKey)) return;
    e.preventDefault();
    if (overSlot !== slotKey) setOverSlot(slotKey);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>, slotKey: BracketSlotKey) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null) && overSlot === slotKey) {
      setOverSlot(null);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>, to: BracketSlotKey) => {
    if (!dragData) return;
    if (slotRound(dragData.from) !== slotRound(to)) return;
    e.preventDefault();
    const current = dragData;
    setDragData(null);
    setOverSlot(null);
    onPlaceTeam(current.team, current.from, to);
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
      isDraggableStage &&
      Boolean(matchInfo.a && matchInfo.b) &&
      groupOf(groups, matchInfo.a!) === groupOf(groups, matchInfo.b!);

    const renderRow = (side: 'a' | 'b') => {
      const teamId = matchInfo[side];
      const isWin = Boolean(matchInfo.res && matchInfo.res.winner === side);
      const isLose = Boolean(matchInfo.res && !isWin);
      const slotKey = isDraggableStage
        ? (`${id}.${side === 'a' ? 0 : 1}` as BracketSlotKey)
        : undefined;
      const isSelected = Boolean(
        slotKey && teamId && selectedSlot?.team === teamId && selectedSlot.from === slotKey
      );
      const isDragging = Boolean(
        slotKey && teamId && dragData?.team === teamId && dragData.from === slotKey
      );
      const isDragOver = Boolean(slotKey && overSlot === slotKey);
      const canDrag = Boolean(slotKey && teamId && !locked);

      return (
        <div
          key={side}
          tabIndex={slotKey ? 0 : undefined}
          draggable={canDrag}
          onClick={slotKey ? () => handleSlotClick(slotKey, teamId, locked) : undefined}
          onKeyDown={
            slotKey ? (e) => handleSlotKeyDown(e, slotKey, teamId, locked) : undefined
          }
          onDragStart={
            canDrag && slotKey && teamId
              ? (e) => handleDragStart(e, teamId, slotKey)
              : undefined
          }
          onDragOver={slotKey ? (e) => handleDragOver(e, slotKey, locked) : undefined}
          onDragLeave={slotKey ? (e) => handleDragLeave(e, slotKey) : undefined}
          onDrop={slotKey ? (e) => handleDrop(e, slotKey) : undefined}
          onDragEnd={canDrag ? handleDragEnd : undefined}
          className={`relative grid grid-cols-[22px_minmax(0,1fr)_auto] items-center gap-2.5 px-2.5 text-[13px] min-w-0 select-none ${
            side === 'b'
              ? 'before:content-[""] before:absolute before:left-2.5 before:right-2.5 before:top-0 before:border-t before:border-[var(--bk-line)]'
              : ''
          } ${canDrag ? 'cursor-grab active:cursor-grabbing' : ''} ${
            isDragOver ? 'bg-[rgba(125,178,238,0.18)]' : ''
          } ${
            isSelected
              ? 'outline-[1.5px] outline-[var(--bk-hot)] -outline-offset-2 rounded-[4px]'
              : ''
          } ${isDragging ? 'opacity-40' : ''}`}
        >
          <span className="w-[22px] h-[22px] rounded-[4px] bg-[var(--bk-head)] border border-[var(--bk-line)] grid place-items-center font-display font-bold text-[11px] tracking-[0.02em] text-[var(--bk-mut)]">
            {teamId ? getInitials(teamMap[teamId]) : ''}
          </span>

          <span
            className={`min-w-0 truncate ${
              isWin
                ? 'font-bold text-[var(--bk-fg)]'
                : isLose
                  ? 'text-[var(--bk-mut)]'
                  : 'text-[var(--bk-fg)]'
            }`}
          >
            {teamId ? (
              <>
                {teamMap[teamId]}
                <span className="font-display font-semibold text-[12px] tracking-[0.04em] text-[var(--bk-hot)] ml-1.5">
                  {getTeamTag(computed, teamId)}
                </span>
              </>
            ) : (
              <PlaceholderText text={side === 'a' ? matchInfo.la : matchInfo.lb} />
            )}
          </span>

          <span
            className={`flex gap-1.5 tabular-nums font-semibold text-[13px] ${
              isWin ? 'text-[var(--bk-fg)]' : 'text-[var(--bk-mut)]'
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
        style={{ left: `${left}px`, top: `${top}px`, width: `${NODE_W}px`, height: `${NODE_H}px` }}
        className="absolute bg-[var(--bk-card)] border border-[var(--bk-line)] rounded-[6px] flex flex-col"
      >
        <header className="h-[22px] shrink-0 flex items-center justify-between gap-2 px-3 bg-[var(--bk-head)] border-b border-[var(--bk-line)] rounded-t-[5px] font-display font-semibold text-[12px] tracking-[0.1em] uppercase text-[var(--bk-mut)] whitespace-nowrap">
          <span>{match.label}</span>
          <span className="font-sans text-[11px] font-medium tracking-[0.03em] normal-case tabular-nums">
            Court {match.court} · {formatTime(settings.start, settings.len, match.slot)}
          </span>
        </header>

        <div className="flex-1 grid grid-cols-[1fr_34px] min-h-0">
          <div className="grid grid-rows-2 min-w-0">
            {renderRow('a')}
            {renderRow('b')}
          </div>

          <button
            type="button"
            disabled={!ready}
            onClick={() => ready && onOpenScore(id)}
            aria-label={`${matchInfo.res ? 'Edit' : 'Enter'} score, ${match.label}`}
            className="border-0 border-l border-[var(--bk-line)] bg-transparent text-[var(--bk-mut)] grid place-items-center rounded-br-[5px] p-0 enabled:hover:text-[var(--bk-fg)] enabled:hover:bg-[var(--bk-head)] disabled:cursor-default disabled:opacity-40 transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <circle cx="7" cy="2.5" r="1.3" fill="currentColor" />
              <circle cx="7" cy="7" r="1.3" fill="currentColor" />
              <circle cx="7" cy="11.5" r="1.3" fill="currentColor" />
            </svg>
          </button>
        </div>

        {sameGroup && (
          <span className="absolute top-[calc(100%+6px)] left-0.5 text-[12px] font-semibold text-[var(--bk-warn)] whitespace-nowrap">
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
      <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[8px] p-[18px]">
        <div className="flex flex-wrap justify-between items-start gap-3">
          <div className="max-w-2xl">
            <h2 className="font-display font-bold text-[24px] uppercase tracking-[0.04em] text-[var(--fg)]">
              Knockout draw
            </h2>
            <p className="mt-1 text-[14px] text-[var(--muted)]">
              Drag any team onto another slot within the quarter-finals or semi-finals to swap
              matchups before a score is recorded. On touchscreens, tap a team, then tap the target
              slot. Tags show group finish, so A1 is the Group A winner.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onShuffleQfDraw}
              className="inline-flex items-center justify-center min-h-[40px] px-3.5 py-2 rounded-[6px] font-semibold bg-[var(--surface)] border border-[var(--line)] text-[var(--fg)] hover:border-[var(--court)] transition-colors whitespace-nowrap shrink-0"
            >
              Shuffle quarter-finals
            </button>
            <button
              type="button"
              onClick={onShuffleDraw}
              className="inline-flex items-center justify-center min-h-[40px] px-3.5 py-2 rounded-[6px] font-semibold bg-[var(--surface)] border border-[var(--line)] text-[var(--fg)] hover:border-[var(--court)] transition-colors whitespace-nowrap shrink-0"
            >
              Shuffle semi-finals
            </button>
            <button
              type="button"
              onClick={onResetDraw}
              className="inline-flex items-center justify-center min-h-[40px] px-3.5 py-2 rounded-[6px] font-semibold bg-[var(--surface)] border border-[var(--line)] text-[var(--fg)] hover:border-[var(--court)] transition-colors whitespace-nowrap shrink-0"
            >
              Reset to bracket order
            </button>
          </div>
        </div>
      </section>

      <div className="bracket-surface overflow-x-auto border border-[var(--line)] rounded-[8px]">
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
                  strokeWidth={1.5}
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
                    strokeWidth={1.3}
                  />
                  {!id.startsWith('Q') && (
                    <circle
                      cx={x}
                      cy={y}
                      r={3.5}
                      fill="var(--bk-bg)"
                      stroke="var(--bk-wire)"
                      strokeWidth={1.3}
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
        <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[8px] p-3.5 flex flex-col gap-2 max-w-[420px]">
          {podium.first && (
            <div className="bg-[var(--ball)] text-[var(--ball-ink)] rounded-[6px] px-3 py-2.5 font-display font-bold text-[24px] uppercase tracking-[0.04em] break-words">
              <small className="block text-[14px] tracking-[0.08em]">Champions</small>
              {teamMap[podium.first]}
            </div>
          )}

          <ol className="m-0 p-0 list-none flex flex-col gap-1.5">
            {podiumRows
              .filter((row): row is [string, string] => Boolean(row[0]))
              .map(([teamId, pos]) => (
                <li key={pos} className="flex gap-2.5 items-baseline">
                  <span className="font-display font-bold text-[20px] w-[30px] text-[var(--fg)] tabular-nums">
                    {pos}
                  </span>
                  <span className="text-[var(--fg)]">{teamMap[teamId]}</span>
                </li>
              ))}
          </ol>
        </section>
      )}
    </div>
  );
}
