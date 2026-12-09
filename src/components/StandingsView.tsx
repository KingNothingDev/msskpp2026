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
              className="rounded-[24px] p-5 flex flex-col gap-3.5 min-w-0 bg-white/94 dark:bg-[#121926]/92 backdrop-blur-2xl border border-[var(--glass-border)] shadow-[inset_0_1px_0_var(--glass-rim),var(--glass-shadow)]"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-display font-bold text-[21px] tracking-[-0.02em] text-[var(--fg)]">
                  Group {L}
                </h2>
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
    </div>
  );
}
