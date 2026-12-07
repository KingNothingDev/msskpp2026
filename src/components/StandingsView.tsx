import type { ComputedTournament } from '../types/tournament';
import { GROUPS } from '../utils/tournament';

interface StandingsViewProps {
  computed: ComputedTournament;
}

export function StandingsView({ computed }: StandingsViewProps) {
  const { standings, teamMap } = computed;

  return (
    <div className="flex flex-col gap-5 min-w-0">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {GROUPS.map((L) => {
          const group = standings[L];
          return (
            <section
              key={L}
              className="bg-[var(--surface)] border border-[var(--line)] rounded-[8px] p-[18px] flex flex-col gap-3.5 min-w-0"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-display font-bold text-[24px] uppercase tracking-[0.04em] text-[var(--fg)]">
                  Group {L}
                </h2>
                <span className="text-[14px] text-[var(--muted)] tabular-nums">
                  {group.done} of {group.total} played
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse tabular-nums">
                  <thead>
                    <tr className="font-display text-[15px] uppercase tracking-[0.06em] text-[var(--muted)] font-semibold">
                      <th className="text-left py-1 px-1.5 w-7">#</th>
                      <th className="text-left py-1 px-1.5">Team</th>
                      <th className="text-right py-1 px-1.5 whitespace-nowrap">P</th>
                      <th className="text-right py-1 px-1.5 whitespace-nowrap">W</th>
                      <th className="text-right py-1 px-1.5 whitespace-nowrap">L</th>
                      <th className="text-right py-1 px-1.5 whitespace-nowrap">Pairs</th>
                      <th className="text-right py-1 px-1.5 whitespace-nowrap">Games</th>
                      <th className="text-right py-1 px-1.5 whitespace-nowrap">Diff</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.rows.map((row, idx) => {
                      const advancing = idx < 2;
                      const diff = row.gw - row.gl;
                      const diffLabel = diff > 0 ? `+${diff}` : String(diff);
                      return (
                        <tr key={row.id} className="border-t border-[var(--line)]">
                          <td className="font-display font-bold text-[18px] text-left py-2 px-1.5 w-7 text-[var(--fg)]">
                            {idx + 1}
                          </td>
                          <td
                            className={`text-left py-2 px-1.5 text-[var(--fg)] ${
                              advancing ? 'font-semibold' : ''
                            }`}
                          >
                            <span>{teamMap[row.id]}</span>
                            {advancing && group.complete && (
                              <span className="inline-block ml-2 bg-[var(--ball)] text-[var(--ball-ink)] font-display font-bold text-[13px] uppercase tracking-[0.06em] px-1.5 rounded-[3px] align-[1px]">
                                Through
                              </span>
                            )}
                          </td>
                          <td className="text-right py-2 px-1.5 whitespace-nowrap">{row.p}</td>
                          <td className="text-right py-2 px-1.5 whitespace-nowrap">{row.w}</td>
                          <td className="text-right py-2 px-1.5 whitespace-nowrap">{row.l}</td>
                          <td className="text-right py-2 px-1.5 whitespace-nowrap">
                            {row.sw}–{row.sl}
                          </td>
                          <td className="text-right py-2 px-1.5 whitespace-nowrap">
                            {row.gw}–{row.gl}
                          </td>
                          <td className="text-right py-2 px-1.5 whitespace-nowrap">{diffLabel}</td>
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

      <p className="text-[14px] text-[var(--muted)]">
        Top two in each group reach the quarter-finals. Ties are broken by wins, then pair
        difference, then game difference, then games won, then seed.
      </p>
    </div>
  );
}
