import { useState, type DragEvent, type FormEvent, type KeyboardEvent } from 'react';
import { GripVertical, Plus, X } from 'lucide-react';
import type { GroupLetter, GroupsMap, Team } from '../types/tournament';
import { GROUPS, MIN_TEAMS, describeGroupSizes } from '../utils/tournament';

interface TeamsViewProps {
  teams: Team[];
  groups: GroupsMap;
  teamMap: Record<string, string>;
  armedAction: 'deal' | 'rand' | null;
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

  const canRemove = teams.length > MIN_TEAMS;
  const activeMover = dragged ?? selected;

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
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
      <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[8px] p-[18px] flex flex-col gap-3.5 min-w-0">
        <div>
          <h2 className="font-display font-bold text-[24px] uppercase tracking-[0.04em] text-[var(--fg)]">
            Teams
          </h2>
          <p className="mt-1 text-[14px] text-[var(--muted)]">
            Listed in seed order. Rename any team and it updates everywhere. Add a new team below to
            place it into the smallest group.
          </p>
        </div>

        <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-2">
          {teams.map((team, idx) => (
            <div key={team.id} className="flex items-center gap-2 min-w-0">
              <label
                htmlFor={`tn-${team.id}`}
                className="font-display font-semibold text-[17px] w-6 text-right text-[var(--muted)] tabular-nums shrink-0"
              >
                {idx + 1}
              </label>
              <input
                id={`tn-${team.id}`}
                type="text"
                value={team.name}
                maxLength={40}
                autoComplete="off"
                onChange={(e) => onRenameTeam(team.id, e.target.value)}
                className="w-full min-w-0 min-h-[40px] px-2.5 py-2 rounded-[6px] bg-[var(--bg)] border border-[var(--line)] text-[var(--fg)] focus:border-[var(--court)]"
              />
              {canRemove && (
                <button
                  type="button"
                  onClick={() => onRemoveTeam(team.id)}
                  aria-label={`Remove ${team.name || `Team ${idx + 1}`}`}
                  title="Remove team"
                  className="shrink-0 w-9 h-10 grid place-items-center rounded-[6px] border border-transparent text-[var(--muted)] hover:text-[var(--warn)] hover:border-[var(--line)] hover:bg-[var(--bg)] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAddSubmit}
          className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-2 border-t border-[var(--line)]"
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
            className="flex-1 min-w-[160px] min-h-[40px] px-2.5 py-2 rounded-[6px] bg-[var(--bg)] border border-[var(--line)] text-[var(--fg)] placeholder:text-[var(--muted)] focus:border-[var(--court)]"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-[6px] font-semibold bg-[var(--court)] text-[var(--court-ink)] border border-[var(--court)] hover:opacity-92 transition-opacity whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add team</span>
          </button>
        </form>
      </section>

      <section className="bg-[var(--surface)] border border-[var(--line)] rounded-[8px] p-[18px] flex flex-col gap-3.5 min-w-0">
        <div>
          <h2 className="font-display font-bold text-[24px] uppercase tracking-[0.04em] text-[var(--fg)]">
            Groups
          </h2>
          <p className="mt-1 text-[14px] text-[var(--muted)]">
            {describeGroupSizes(groups)} Drag teams onto another group to move them, or onto a team
            to swap. On touchscreens, tap a team then tap its destination.
          </p>
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
          {GROUPS.map((L) => {
            const isGroupDropTarget = overGroup === L && overTeamId === null && dragged?.fromGroup !== L;
            const canMoveHere =
              Boolean(activeMover && activeMover.fromGroup !== L && groups[activeMover.fromGroup].length > 2);

            return (
              <div
                key={L}
                onDragOver={(e) => handleGroupDragOver(e, L)}
                onDragLeave={(e) => handleGroupDragLeave(e, L)}
                onDrop={(e) => handleGroupDrop(e, L)}
                className={`border rounded-[6px] p-3 min-w-0 flex flex-col gap-1.5 transition-colors ${
                  isGroupDropTarget
                    ? 'border-[var(--court)] bg-[var(--surface-alt)]'
                    : 'border-[var(--line)]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2 mb-0.5">
                  <h3 className="font-display font-bold text-[19px] uppercase tracking-[0.05em] text-[var(--fg)]">
                    Group {L}
                  </h3>
                  <span className="text-[12px] text-[var(--muted)] tabular-nums">
                    {groups[L].length} teams
                  </span>
                </div>

                <ul className="list-none m-0 p-0 flex flex-col gap-1">
                  {groups[L].map((id) => {
                    const isBeingDragged = dragged?.teamId === id;
                    const isSelected = selected?.teamId === id;
                    const isRowDropTarget = overTeamId === id && dragged?.teamId !== id;

                    return (
                      <li
                        key={id}
                        draggable
                        tabIndex={0}
                        onDragStart={(e) => handleTeamDragStart(e, id, L)}
                        onDragOver={(e) => handleTeamDragOver(e, L, id)}
                        onDrop={(e) => handleTeamDrop(e, L, id)}
                        onDragEnd={clearDragState}
                        onClick={() => handleTeamClick(id, L)}
                        onKeyDown={(e) => handleTeamKeyDown(e, id, L)}
                        aria-selected={isSelected}
                        className={`flex items-center gap-1.5 px-2 py-1.5 -mx-1 rounded-[5px] border transition-colors select-none cursor-grab active:cursor-grabbing ${
                          isBeingDragged ? 'opacity-40' : ''
                        } ${
                          isSelected
                            ? 'border-[var(--court)] bg-[var(--surface-alt)] font-semibold'
                            : isRowDropTarget
                              ? 'border-[var(--court)] bg-[var(--surface-alt)]'
                              : 'border-transparent hover:bg-[var(--bg)] hover:border-[var(--line)]'
                        }`}
                      >
                        <GripVertical
                          className="w-3.5 h-3.5 text-[var(--muted)] shrink-0"
                          aria-hidden="true"
                        />
                        <span className="break-words text-[var(--fg)] min-w-0 flex-1">
                          {teamMap[id]}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                {dragged && canMoveHere && (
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
                    className={`mt-1 w-full py-1.5 px-2 text-center text-[13px] font-semibold rounded-[5px] border border-dashed transition-colors ${
                      isGroupDropTarget
                        ? 'border-[var(--court)] bg-[var(--bg)] text-[var(--court)]'
                        : 'border-[var(--line)] text-[var(--muted)]'
                    }`}
                  >
                    Drop to move to Group {L}
                  </div>
                )}

                {selected && canMoveHere && (
                  <button
                    type="button"
                    onClick={() => handleMoveIntoGroupClick(L)}
                    className="mt-1 w-full py-1.5 px-2 text-[13px] font-semibold rounded-[5px] border border-dashed border-[var(--court)] text-[var(--court)] hover:bg-[var(--bg)] transition-colors"
                  >
                    Move to Group {L}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={onDealGroups}
            className={`inline-flex items-center justify-center min-h-[40px] px-3.5 py-2 rounded-[6px] font-semibold bg-[var(--surface)] border transition-colors whitespace-nowrap shrink-0 ${
              armedAction === 'deal'
                ? 'border-[var(--warn)] text-[var(--warn)]'
                : 'border-[var(--line)] text-[var(--fg)] hover:border-[var(--court)]'
            }`}
          >
            {armedAction === 'deal' ? 'Confirm: clears all scores' : 'Deal groups by seed'}
          </button>

          <button
            type="button"
            onClick={onRandomGroups}
            className={`inline-flex items-center justify-center min-h-[40px] px-3.5 py-2 rounded-[6px] font-semibold bg-[var(--surface)] border transition-colors whitespace-nowrap shrink-0 ${
              armedAction === 'rand'
                ? 'border-[var(--warn)] text-[var(--warn)]'
                : 'border-[var(--line)] text-[var(--fg)] hover:border-[var(--court)]'
            }`}
          >
            {armedAction === 'rand' ? 'Confirm: clears all scores' : 'Random draw of groups'}
          </button>
        </div>
      </section>
    </div>
  );
}
