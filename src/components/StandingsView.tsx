import { useEffect, useMemo, useState } from 'react';
import { Table2, X } from 'lucide-react';
import type {
  ComputedTournament,
  GroupLetter,
  GroupsMap,
  StandingRow,
} from '../types/tournament';
import { GROUPS } from '../utils/tournament';

interface StandingsViewProps {
  computed: ComputedTournament;
  groups: GroupsMap;
}

interface GroupDetailModalProps {
  groupLetter: GroupLetter;
  computed: ComputedTournament;
  groups: GroupsMap;
  onSelectGroup: (group: GroupLetter) => void;
  onClose: () => void;
}

function GroupDetailModal({
  groupLetter,
  computed,
  groups,
  onSelectGroup,
  onClose,
}: GroupDetailModalProps) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const { standings, teamMap, sched, info } = computed;
  const groupStanding = standings[groupLetter];

  const { orderedTeamIds, standingByTeamId, pairScoresMap } = useMemo(() => {
    const rawGroupIds = groups[groupLetter] ?? [];
    const validGroupIds = rawGroupIds.filter((id) => Boolean(teamMap[id]));
    const ids =
      validGroupIds.length > 0
        ? validGroupIds
        : groupStanding.rows.map((row) => row.id);

    const byTeamId: Record<string, { row: StandingRow; placing: number }> = {};
    groupStanding.rows.forEach((row, index) => {
      byTeamId[row.id] = { row, placing: index + 1 };
    });

    const scoresMap: Record<string, string[]> = {};
    sched.matches.forEach((m) => {
      if (m.stage !== 'G' || m.group !== groupLetter) return;
      const matchInfo = info[m.id];
      if (!matchInfo || !matchInfo.a || !matchInfo.b || !matchInfo.res) return;

      const validSets = matchInfo.res.sets.filter(
        (pair): pair is [number, number] => pair !== null
      );
      if (validSets.length === 0) return;

      scoresMap[`${matchInfo.a}::${matchInfo.b}`] = validSets.map(
        ([sa, sb]) => `${sa}-${sb}`
      );
      scoresMap[`${matchInfo.b}::${matchInfo.a}`] = validSets.map(
        ([sa, sb]) => `${sb}-${sa}`
      );
    });

    return {
      orderedTeamIds: ids,
      standingByTeamId: byTeamId,
      pairScoresMap: scoresMap,
    };
  }, [groupLetter, groups, teamMap, groupStanding.rows, sched.matches, info]);

  const gridBorder = 'border-slate-800/70 dark:border-slate-400/55';

  return (
    <div
      className="fixed inset-0 bg-black/45 backdrop-blur-md flex items-end sm:items-center justify-center z-50 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="groupDetailTitle"
        className="ios-glass w-full max-w-[920px] max-h-[92vh] overflow-auto rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 flex flex-col gap-4"
      >
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-[var(--line)] mx-auto -mt-1 mb-0.5" />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="groupDetailTitle"
              className="font-display font-bold text-[22px] tracking-[-0.02em] text-[var(--fg)]"
            >
              Group {groupLetter} · Detail Result
            </h2>
            <p className="mt-0.5 text-[13px] font-medium text-[var(--muted)] tabular-nums">
              {groupStanding.done} of {groupStanding.total} matches played
              {groupStanding.complete ? ' · Group complete' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close group detail result"
            className="w-9 h-9 rounded-full bg-[var(--input-bg)] text-[var(--muted)] hover:text-[var(--fg)] grid place-items-center shrink-0 active:scale-95 transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Switch group detail result"
          className="flex items-center gap-1.5 p-1 rounded-full bg-[var(--input-bg)] w-fit max-w-full overflow-x-auto"
        >
          {GROUPS.map((letter) => {
            const active = letter === groupLetter;
            return (
              <button
                key={letter}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectGroup(letter)}
                className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[var(--court)] text-[var(--court-ink)] shadow-sm'
                    : 'text-[var(--muted)] hover:text-[var(--fg)]'
                }`}
              >
                Group {letter}
              </button>
            );
          })}
        </div>

        <div className="overflow-x-auto -mx-1 px-1 pb-1">
          <table className="w-full min-w-[680px] border-separate border-spacing-0 tabular-nums text-[var(--fg)]">
            <thead>
              <tr className="bg-slate-100/85 dark:bg-slate-800/75 text-[13px] sm:text-[14px]">
                <th
                  rowSpan={2}
                  className={`w-12 px-2 py-2.5 text-center font-bold uppercase tracking-wide border-t-2 border-l-2 border-b-2 ${gridBorder}`}
                >
                  BIL
                </th>
                <th
                  rowSpan={2}
                  className={`min-w-[180px] px-3 py-2.5 text-center font-bold uppercase tracking-wide border-t-2 border-l border-b-2 ${gridBorder}`}
                >
                  NAME
                </th>
                {orderedTeamIds.map((teamId, idx) => {
                  const isLastLeft = idx === orderedTeamIds.length - 1;
                  return (
                    <th
                      key={teamId}
                      rowSpan={2}
                      className={`w-[66px] sm:w-[74px] px-2 py-2.5 text-center font-bold border-t-2 border-l border-b-2 ${
                        isLastLeft ? 'border-r-2' : ''
                      } ${gridBorder}`}
                    >
                      {idx + 1}
                    </th>
                  );
                })}

                <th
                  rowSpan={2}
                  aria-hidden="true"
                  className="w-2.5 sm:w-3.5 p-0 border-0 bg-transparent"
                />

                <th
                  className={`w-[60px] px-2 py-1.5 text-center font-semibold italic border-t-2 border-l-2 border-b ${gridBorder}`}
                >
                  Match
                </th>
                <th
                  colSpan={2}
                  className={`px-2 py-1.5 text-center font-semibold italic border-t-2 border-l border-b ${gridBorder}`}
                >
                  Set
                </th>
                <th
                  colSpan={2}
                  className={`px-2 py-1.5 text-center font-semibold italic border-t-2 border-l border-b ${gridBorder}`}
                >
                  Game
                </th>
                <th
                  rowSpan={2}
                  className={`w-[76px] px-2.5 py-2 text-center font-semibold italic border-t-2 border-l border-r-2 border-b-2 ${gridBorder}`}
                >
                  Placing
                </th>
              </tr>

              <tr className="bg-slate-100/85 dark:bg-slate-800/75 text-[12px] sm:text-[13px]">
                <th
                  className={`px-2 py-1.5 text-center font-medium italic border-l-2 border-b-2 ${gridBorder}`}
                >
                  Won
                </th>
                <th
                  className={`w-[54px] px-2 py-1.5 text-center font-medium italic border-l border-b-2 ${gridBorder}`}
                >
                  Won
                </th>
                <th
                  className={`w-[54px] px-2 py-1.5 text-center font-medium italic border-l border-b-2 ${gridBorder}`}
                >
                  Lost
                </th>
                <th
                  className={`w-[58px] px-2 py-1.5 text-center font-medium italic border-l border-b-2 ${gridBorder}`}
                >
                  Won
                </th>
                <th
                  className={`w-[58px] px-2 py-1.5 text-center font-medium italic border-l border-b-2 ${gridBorder}`}
                >
                  Lost
                </th>
              </tr>
            </thead>

            <tbody>
              {orderedTeamIds.map((rowTeamId, rowIdx) => {
                const isLastRow = rowIdx === orderedTeamIds.length - 1;
                const bottomClass = isLastRow ? 'border-b-2' : 'border-b';
                const statEntry = standingByTeamId[rowTeamId];
                const stats = statEntry?.row ?? {
                  id: rowTeamId,
                  seed: rowIdx,
                  p: 0,
                  w: 0,
                  l: 0,
                  sw: 0,
                  sl: 0,
                  gw: 0,
                  gl: 0,
                };
                const placing = statEntry?.placing ?? rowIdx + 1;
                const advancing = placing <= 2;

                return (
                  <tr
                    key={rowTeamId}
                    className="bg-white/95 dark:bg-[#131b29]/95"
                  >
                    <td
                      className={`px-2 py-3 text-center text-[17px] font-semibold border-l-2 ${bottomClass} ${gridBorder}`}
                    >
                      {rowIdx + 1}
                    </td>

                    <td
                      className={`px-3.5 py-3 text-center text-[14px] sm:text-[15px] font-semibold tracking-[0.01em] border-l ${bottomClass} ${gridBorder}`}
                    >
                      {teamMap[rowTeamId] ?? rowTeamId}
                    </td>

                    {orderedTeamIds.map((colTeamId, colIdx) => {
                      const isDiagonal = rowIdx === colIdx;
                      const isLastLeft = colIdx === orderedTeamIds.length - 1;
                      const rightEdge = isLastLeft ? 'border-r-2' : '';
                      const scores = !isDiagonal
                        ? pairScoresMap[`${rowTeamId}::${colTeamId}`]
                        : undefined;

                      if (isDiagonal) {
                        return (
                          <td
                            key={colTeamId}
                            aria-label="Self"
                            className={`p-0 bg-slate-800 dark:bg-slate-950 border-l ${rightEdge} ${bottomClass} ${gridBorder}`}
                          />
                        );
                      }

                      return (
                        <td
                          key={colTeamId}
                          className={`px-2 py-2 text-center align-middle border-l ${rightEdge} ${bottomClass} ${gridBorder}`}
                        >
                          {scores && scores.length > 0 ? (
                            <div className="flex flex-col items-center justify-center gap-0.5 text-[12px] sm:text-[12.5px] font-medium leading-[1.3] text-[var(--fg)]">
                              {scores.map((scoreText, sIdx) => (
                                <span key={sIdx} className="whitespace-nowrap">
                                  {scoreText}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[13px] text-[var(--muted)]/60">—</span>
                          )}
                        </td>
                      );
                    })}

                    <td aria-hidden="true" className="p-0 border-0 bg-transparent" />

                    <td
                      className={`px-2 py-3 text-center text-[18px] font-semibold border-l-2 ${bottomClass} ${gridBorder}`}
                    >
                      {stats.w}
                    </td>
                    <td
                      className={`px-2 py-3 text-center text-[17px] font-medium border-l ${bottomClass} ${gridBorder}`}
                    >
                      {stats.sw}
                    </td>
                    <td
                      className={`px-2 py-3 text-center text-[17px] font-medium border-l ${bottomClass} ${gridBorder}`}
                    >
                      {stats.sl}
                    </td>
                    <td
                      className={`px-2 py-3 text-center text-[17px] font-medium border-l ${bottomClass} ${gridBorder}`}
                    >
                      {stats.gw}
                    </td>
                    <td
                      className={`px-2 py-3 text-center text-[17px] font-medium border-l ${bottomClass} ${gridBorder}`}
                    >
                      {stats.gl}
                    </td>
                    <td
                      className={`px-2 py-3 text-center text-[19px] font-bold border-l border-r-2 ${bottomClass} ${gridBorder} ${
                        advancing ? 'text-[var(--court)]' : 'text-[var(--fg)]'
                      }`}
                    >
                      {placing}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="text-[12.5px] text-[var(--muted)]">
          Scores in each matrix cell are listed per doubles pair from the row team&apos;s
          perspective (Row–Column).
        </p>
      </div>
    </div>
  );
}

export function StandingsView({ computed, groups }: StandingsViewProps) {
  const { standings, teamMap } = computed;
  const [activeDetailGroup, setActiveDetailGroup] = useState<GroupLetter | null>(null);

  return (
    <div className="flex flex-col gap-5 min-w-0">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {GROUPS.map((L) => {
          const group = standings[L];
          const isDetailOpen = activeDetailGroup === L;
          return (
            <section
              key={L}
              className="rounded-[24px] p-5 flex flex-col gap-3.5 min-w-0 bg-white/94 dark:bg-[#121926]/92 backdrop-blur-2xl border border-[var(--glass-border)] shadow-[inset_0_1px_0_var(--glass-rim),var(--glass-shadow)]"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="font-display font-bold text-[21px] tracking-[-0.02em] text-[var(--fg)]">
                    Group {L}
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveDetailGroup((prev) => (prev === L ? null : L))
                    }
                    aria-pressed={isDetailOpen}
                    className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[12px] font-semibold transition-all active:scale-95 cursor-pointer border ${
                      isDetailOpen
                        ? 'bg-[var(--court)] text-[var(--court-ink)] border-transparent shadow-sm'
                        : 'bg-[var(--court-soft)] text-[var(--court)] border-[var(--court)]/25 hover:bg-[var(--court)] hover:text-[var(--court-ink)]'
                    }`}
                  >
                    <Table2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Detail Result</span>
                  </button>
                </div>
                <span className="text-[13px] font-medium text-[var(--muted)] tabular-nums">
                  {group.done} of {group.total} played
                </span>
              </div>

              <div className="overflow-x-auto -mx-1 px-1">
                <table className="w-full border-collapse tabular-nums">
                  <thead>
                    <tr className="text-[12px] font-semibold text-[var(--muted)]">
                      <th className="text-left pb-2 pr-2 w-7">#</th>
                      <th className="text-left pb-2 pr-2">Team</th>
                      <th className="text-right pb-2 px-1.5 whitespace-nowrap">P</th>
                      <th className="text-right pb-2 px-1.5 whitespace-nowrap">W</th>
                      <th className="text-right pb-2 px-1.5 whitespace-nowrap">L</th>
                      <th className="text-right pb-2 px-1.5 whitespace-nowrap">Pairs</th>
                      <th className="text-right pb-2 px-1.5 whitespace-nowrap">Games</th>
                      <th className="text-right pb-2 pl-1.5 whitespace-nowrap">Diff</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.rows.map((row, idx) => {
                      const advancing = idx < 2;
                      const diff = row.gw - row.gl;
                      const diffLabel = diff > 0 ? `+${diff}` : String(diff);
                      return (
                        <tr key={row.id} className="border-t border-[var(--line)] text-[14px]">
                          <td
                            className={`font-semibold text-left py-2.5 pr-2 w-7 ${
                              advancing ? 'text-[var(--court)]' : 'text-[var(--muted)]'
                            }`}
                          >
                            {idx + 1}
                          </td>
                          <td
                            className={`text-left py-2.5 pr-2 text-[var(--fg)] ${
                              advancing ? 'font-semibold' : 'font-normal'
                            }`}
                          >
                            <span>{teamMap[row.id]}</span>
                            {advancing && group.complete && (
                              <span className="ml-2 text-[12px] font-semibold text-[var(--good)]">
                                · Qualified
                              </span>
                            )}
                          </td>
                          <td className="text-right py-2.5 px-1.5 whitespace-nowrap text-[var(--muted)]">
                            {row.p}
                          </td>
                          <td className="text-right py-2.5 px-1.5 whitespace-nowrap font-semibold text-[var(--fg)]">
                            {row.w}
                          </td>
                          <td className="text-right py-2.5 px-1.5 whitespace-nowrap text-[var(--muted)]">
                            {row.l}
                          </td>
                          <td className="text-right py-2.5 px-1.5 whitespace-nowrap text-[var(--fg)]">
                            {row.sw}–{row.sl}
                          </td>
                          <td className="text-right py-2.5 px-1.5 whitespace-nowrap text-[var(--muted)]">
                            {row.gw}–{row.gl}
                          </td>
                          <td
                            className={`text-right py-2.5 pl-1.5 whitespace-nowrap font-medium ${
                              diff > 0
                                ? 'text-[var(--good)]'
                                : diff < 0
                                  ? 'text-[var(--muted)]'
                                  : 'text-[var(--muted)]'
                            }`}
                          >
                            {diffLabel}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
      </div>

      <p className="text-[13.5px] text-[var(--muted)] px-1">
        Top two in each group reach the quarter-finals. Ties are broken by wins, then pair
        difference, then game difference, then games won, then seed.
      </p>

      {activeDetailGroup && (
        <GroupDetailModal
          groupLetter={activeDetailGroup}
          computed={computed}
          groups={groups}
          onSelectGroup={setActiveDetailGroup}
          onClose={() => setActiveDetailGroup(null)}
        />
      )}
    </div>
  );
}
