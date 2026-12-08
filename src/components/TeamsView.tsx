import { useState, type DragEvent, type FormEvent, type KeyboardEvent } from 'react';
import { GripVertical, Plus, X } from 'lucide-react';
import type { GroupLetter, GroupsMap, Team } from '../types/tournament';
import { GROUPS, MIN_TEAMS, describeGroupSizes } from '../utils/tournament';

interface TeamsViewProps {
  teams: Team[];
  groups: GroupsMap;
  teamMap: Record<string, string>;
  armedAction: 'deal' | 'rand' | null;
  isLocked: boolean;
  onRenameTeam: (id: string, name: string) => void;
  onAddTeam: (name: string) => void;
  onRemoveTeam: (id: string) => void;
  onMoveGroupTeam: (teamId: string, targetGroup: GroupLetter, targetTeamId?: string) => void;
  onDealGroups: () => void;
  onRandomGroups: () => void;
}

export function TeamsView({
  teams,
  groups,
  teamMap,
  armedAction,
  isLocked,
  onRenameTeam,
  onAddTeam,
  onRemoveTeam,
  onMoveGroupTeam,
  onDealGroups,
  onRandomGroups,
}: TeamsViewProps) {
  const [newTeamName, setNewTeamName] = useState('');
  const [dragged, setDragged] = useState<{ teamId: string; fromGroup: GroupLetter } | null>(null);
  const [selected, setSelected] = useState<{ teamId: string; fromGroup: GroupLetter } | null>(null);
  const [overGroup, setOverGroup] = useState<GroupLetter | null>(null);
  const [overTeamId, setOverTeamId] = useState<string | null>(null);

  const canRemove = !isLocked && teams.length > MIN_TEAMS;
  const activeMover = isLocked ? null : (dragged ?? selected);

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    onAddTeam(newTeamName);
    setNewTeamName('');
  };

  const clearDragState = () => {
    setDragged(null);
    setOverGroup(null);
    setOverTeamId(null);
  };

  const handleTeamDragStart = (
    e: DragEvent<HTMLLIElement>,
    teamId: string,
    fromGroup: GroupLetter
  ) => {
    if (isLocked) return;
    setDragged({ teamId, fromGroup });
    setSelected(null);
    try {
      e.dataTransfer.setData('text/plain', JSON.stringify({ teamId, fromGroup }));
      e.dataTransfer.effectAllowed = 'move';
    } catch {
      // Ignore environments where dataTransfer is restricted
    }
  };

  const handleTeamDragOver = (
    e: DragEvent<HTMLLIElement>,
    targetGroup: GroupLetter,
    targetTeamId: string
  ) => {
    if (!dragged || dragged.teamId === targetTeamId) return;
    e.preventDefault();
    e.stopPropagation();
    if (overTeamId !== targetTeamId) setOverTeamId(targetTeamId);
    if (overGroup !== targetGroup) setOverGroup(targetGroup);
  };

  const handleTeamDrop = (
    e: DragEvent<HTMLLIElement>,
    targetGroup: GroupLetter,
    targetTeamId: string
  ) => {
    if (!dragged) return;
    e.preventDefault();
    e.stopPropagation();
    const { teamId } = dragged;
    clearDragState();
    if (teamId !== targetTeamId) {
      onMoveGroupTeam(teamId, targetGroup, targetTeamId);
    }
  };

  const handleGroupDragOver = (e: DragEvent<HTMLDivElement>, targetGroup: GroupLetter) => {
    if (!dragged || dragged.fromGroup === targetGroup) return;
    e.preventDefault();
    if (overGroup !== targetGroup) setOverGroup(targetGroup);
    if (overTeamId !== null) setOverTeamId(null);
  };

  const handleGroupDragLeave = (e: DragEvent<HTMLDivElement>, targetGroup: GroupLetter) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      if (overGroup === targetGroup) setOverGroup(null);
      setOverTeamId(null);
    }
  };

  const handleGroupDrop = (e: DragEvent<HTMLDivElement>, targetGroup: GroupLetter) => {
    if (!dragged) return;
    e.preventDefault();
    const { teamId, fromGroup } = dragged;
    clearDragState();
    if (fromGroup !== targetGroup) {
      onMoveGroupTeam(teamId, targetGroup);
    }
  };

  const handleTeamClick = (teamId: string, group: GroupLetter) => {
    if (isLocked) return;
    if (!selected) {
      setSelected({ teamId, fromGroup: group });
      return;
    }
    if (selected.teamId === teamId) {
      setSelected(null);
      return;
    }
    onMoveGroupTeam(selected.teamId, group, teamId);
    setSelected(null);
  };

  const handleTeamKeyDown = (
    e: KeyboardEvent<HTMLLIElement>,
    teamId: string,
    group: GroupLetter
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleTeamClick(teamId, group);
    } else if (e.key === 'Escape' && selected) {
      setSelected(null);
    }
  };

  const handleMoveIntoGroupClick = (targetGroup: GroupLetter) => {
    if (!selected || selected.fromGroup === targetGroup) return;
    onMoveGroupTeam(selected.teamId, targetGroup);
    setSelected(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 min-w-0">
      <section className="rounded-[24px] p-5 flex flex-col gap-4 min-w-0 backdrop-blur-2xl bg-gradient-to-br from-[#DFEEF9] via-[#C8E1F4] to-[#B2D4EE] dark:from-[#1B334B] dark:via-[#15293E] dark:to-[#0F1F30] border border-white/80 dark:border-[#93C5FD]/22 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_12px_30px_-10px_rgba(74,132,184,0.28)] dark:shadow-[inset_0_1px_0_rgba(186,230,253,0.18),0_14px_34px_-10px_rgba(0,0,0,0.6)]">
        <div>
          <h2 className="font-display font-bold text-[22px] tracking-[-0.02em] text-[var(--fg)]">
            Teams
          </h2>
          <p className="mt-1 text-[13.5px] text-[var(--muted)]">
            Listed in seed order. Rename any team and it updates everywhere. Add a new team below to
            place it into the smallest group.
          </p>
        </div>

        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-2.5">
          {teams.map((team, idx) => (
            <div key={team.id} className="flex items-center gap-2 min-w-0">
              <label
                htmlFor={`tn-${team.id}`}
                className="text-[13px] font-semibold w-5 text-right text-[var(--muted)] tabular-nums shrink-0"
              >
                {idx + 1}
              </label>
              <input
                id={`tn-${team.id}`}
                type="text"
                value={team.name}
                maxLength={40}
                autoComplete="off"
                readOnly={isLocked}
                onChange={(e) => {
                  if (!isLocked) onRenameTeam(team.id, e.target.value);
                }}
                className={`ios-input w-full min-w-0 min-h-[42px] px-3 py-2 rounded-[12px] text-[14.5px] font-medium text-[var(--fg)] ${
                  isLocked ? 'cursor-default' : ''
                }`}
              />
              {canRemove && (
                <button
                  type="button"
                  onClick={() => onRemoveTeam(team.id)}
                  aria-label={`Remove ${team.name || `Team ${idx + 1}`}`}
                  title="Remove team"
                  className="shrink-0 w-9 h-9 grid place-items-center rounded-full text-[var(--muted)] hover:text-[var(--danger)] hover:bg-[var(--input-bg)] active:scale-95 transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        {!isLocked && (
          <form
            onSubmit={handleAddSubmit}
            className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 pt-3 border-t border-[var(--line)]"
          >
            <label htmlFor="new-team-input" className="sr-only">
              New team name
            </label>
            <input
              id="new-team-input"
              type="text"
              value={newTeamName}
              maxLength={40}
              autoComplete="off"
              placeholder={`Team ${teams.length + 1}`}
              onChange={(e) => setNewTeamName(e.target.value)}
              className="ios-input flex-1 min-w-[160px] min-h-[42px] px-3.5 py-2 rounded-full text-[14.5px] font-medium text-[var(--fg)] placeholder:text-[var(--muted)]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 py-2 rounded-full font-semibold text-[14px] bg-[var(--court)] text-[var(--court-ink)] shadow-sm hover:opacity-92 active:scale-[0.97] transition-all whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add team</span>
            </button>
          </form>
        )}
      </section>

      <section className="ios-glass rounded-[24px] p-5 flex flex-col gap-4 min-w-0">
        <div>
          <h2 className="font-display font-bold text-[22px] tracking-[-0.02em] text-[var(--fg)]">
            Groups
          </h2>
          <p className="mt-1 text-[13.5px] text-[var(--muted)]">
            {describeGroupSizes(groups)} Drag teams onto another group to move them, or onto a team
            to swap. On touchscreens, tap a team then tap its destination.
          </p>
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
          {GROUPS.map((L) => {
            const isGroupDropTarget =
              overGroup === L && overTeamId === null && dragged?.fromGroup !== L;
            const canMoveHere = Boolean(
              activeMover && activeMover.fromGroup !== L && groups[activeMover.fromGroup].length > 2
            );

            return (
              <div
                key={L}
                onDragOver={(e) => handleGroupDragOver(e, L)}
                onDragLeave={(e) => handleGroupDragLeave(e, L)}
                onDrop={(e) => handleGroupDrop(e, L)}
                className={`rounded-[18px] p-3.5 min-w-0 flex flex-col gap-2 border transition-colors ${
                  isGroupDropTarget
                    ? 'border-[var(--court)] bg-[var(--court-soft)]'
                    : 'border-[var(--line)] bg-[var(--input-bg)]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2 px-0.5">
                  <h3 className="font-display font-bold text-[16px] tracking-[-0.015em] text-[var(--fg)]">
                    Group {L}
                  </h3>
                  <span className="text-[12px] font-medium text-[var(--muted)] tabular-nums">
                    {groups[L].length} teams
                  </span>
                </div>

                <ul className="list-none m-0 p-0 flex flex-col gap-1">
                  {groups[L].map((id) => {
                    const isBeingDragged = !isLocked && dragged?.teamId === id;
                    const isSelected = !isLocked && selected?.teamId === id;
                    const isRowDropTarget = !isLocked && overTeamId === id && dragged?.teamId !== id;

                    return (
                      <li
                        key={id}
                        draggable={!isLocked}
                        tabIndex={isLocked ? undefined : 0}
                        onDragStart={!isLocked ? (e) => handleTeamDragStart(e, id, L) : undefined}
                        onDragOver={!isLocked ? (e) => handleTeamDragOver(e, L, id) : undefined}
                        onDrop={!isLocked ? (e) => handleTeamDrop(e, L, id) : undefined}
                        onDragEnd={!isLocked ? clearDragState : undefined}
                        onClick={!isLocked ? () => handleTeamClick(id, L) : undefined}
                        onKeyDown={!isLocked ? (e) => handleTeamKeyDown(e, id, L) : undefined}
                        aria-selected={isSelected}
                        className={`flex items-center gap-2 px-2.5 py-2 rounded-[12px] border transition-all select-none ${
                          isLocked ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
                        } ${isBeingDragged ? 'opacity-40 scale-[0.98]' : ''} ${
                          isSelected
                            ? 'border-[var(--court)] bg-[var(--surface-solid)] shadow-xs font-semibold'
                            : isRowDropTarget
                              ? 'border-[var(--court)] bg-[var(--court-soft)]'
                              : isLocked
                                ? 'border-transparent'
                                : 'border-transparent hover:bg-[var(--surface)]'
                        }`}
                      >
                        {!isLocked && (
                          <GripVertical
                            className="w-3.5 h-3.5 text-[var(--muted)] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="break-words text-[14px] font-medium text-[var(--fg)] min-w-0 flex-1">
                          {teamMap[id]}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                {!isLocked && dragged && canMoveHere && (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (overGroup !== L) setOverGroup(L);
                      if (overTeamId !== null) setOverTeamId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const { teamId, fromGroup } = dragged;
                      clearDragState();
                      if (fromGroup !== L) onMoveGroupTeam(teamId, L);
                    }}
                    className={`mt-1 w-full py-2 px-2.5 text-center text-[12.5px] font-semibold rounded-[12px] border border-dashed transition-colors ${
                      isGroupDropTarget
                        ? 'border-[var(--court)] bg-[var(--surface-solid)] text-[var(--court)]'
                        : 'border-[var(--line)] text-[var(--muted)]'
                    }`}
                  >
                    Drop to move to Group {L}
                  </div>
                )}

                {!isLocked && selected && canMoveHere && (
                  <button
                    type="button"
                    onClick={() => handleMoveIntoGroupClick(L)}
                    className="mt-1 w-full py-2 px-2.5 text-[13px] font-semibold rounded-[12px] border border-dashed border-[var(--court)] text-[var(--court)] hover:bg-[var(--surface-solid)] transition-colors"
                  >
                    Move to Group {L}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {!isLocked && (
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={onDealGroups}
              className={`ios-pill-btn inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-full text-[13.5px] font-semibold whitespace-nowrap shrink-0 ${
                armedAction === 'deal'
                  ? '!border-[var(--warn)] text-[var(--warn)]'
                  : 'text-[var(--fg)]'
              }`}
            >
              {armedAction === 'deal' ? 'Confirm: clears all scores' : 'Deal groups by seed'}
            </button>

            <button
              type="button"
              onClick={onRandomGroups}
              className={`ios-pill-btn inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-full text-[13.5px] font-semibold whitespace-nowrap shrink-0 ${
                armedAction === 'rand'
                  ? '!border-[var(--warn)] text-[var(--warn)]'
                  : 'text-[var(--fg)]'
              }`}
            >
              {armedAction === 'rand' ? 'Confirm: clears all scores' : 'Random draw of groups'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
