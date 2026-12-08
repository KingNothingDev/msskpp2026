import type {
  ComputedTournament,
  GroupLetter,
  GroupStandings,
  GroupsMap,
  MatchEval,
  MatchInfo,
  MatchResult,
  PairScore,
  QFSeedCode,
  QFSlotKey,
  QuarterFinalDraw,
  QuarterFinalSeedDraw,
  ScheduleData,
  ScheduledMatch,
  SemiFinalDraw,
  SlotKey,
  StageId,
  StandingRow,
  TabId,
  TournamentState,
} from '../types/tournament';

export const LS_KEY = 'baseline-open-v2';
export const THEME_KEY = 'baseline-open-theme';
export const DEFAULT_TOURNAMENT_NAME = 'TENIS | MSKPPM 2026';
export const GROUPS: GroupLetter[] = ['A', 'B', 'C', 'D'];
export const MIN_TEAMS = 8;
export const TABS: TabId[] = ['schedule', 'standings', 'bracket', 'teams'];
export const SLOTS: SlotKey[] = ['SF1.0', 'SF1.1', 'SF2.0', 'SF2.1'];
export const QF_SLOTS: QFSlotKey[] = [
  'QF1.0',
  'QF1.1',
  'QF2.0',
  'QF2.1',
  'QF3.0',
  'QF3.1',
  'QF4.0',
  'QF4.1',
];

export const QF_SEED_CODES: QFSeedCode[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'D1', 'D2'];

export function createEmptyQfDraw(): QuarterFinalDraw {
  return {
    QF1: [null, null],
    QF2: [null, null],
    QF3: [null, null],
    QF4: [null, null],
  };
}

export function createDefaultQfSeeds(): QuarterFinalSeedDraw {
  return {
    QF1: ['A1', 'B2'],
    QF2: ['C2', 'D1'],
    QF3: ['C1', 'D2'],
    QF4: ['A2', 'B1'],
  };
}

export function isValidQfSeeds(seeds: unknown): seeds is QuarterFinalSeedDraw {
  if (!seeds || typeof seeds !== 'object') return false;
  const s = seeds as Partial<QuarterFinalSeedDraw>;
  const qfs = [s.QF1, s.QF2, s.QF3, s.QF4];
  if (!qfs.every((pair) => Array.isArray(pair) && pair.length === 2)) return false;
  const flat = qfs.flat();
  if (flat.length !== QF_SEED_CODES.length) return false;
  const unique = new Set(flat);
  return QF_SEED_CODES.every((code) => unique.has(code));
}

export function parseQfSeed(code: QFSeedCode): {
  group: GroupLetter;
  rank: number;
  label: string;
} {
  const group = code[0] as GroupLetter;
  const rank = code[1] === '2' ? 1 : 0;
  return {
    group,
    rank,
    label: `${rank ? '2nd' : '1st'} from Group ${group}`,
  };
}

export function getQfSeedValue(seeds: QuarterFinalSeedDraw, key: QFSlotKey): QFSeedCode {
  const [qf, idxStr] = key.split('.') as ['QF1' | 'QF2' | 'QF3' | 'QF4', string];
  return seeds[qf][Number(idxStr)];
}

export function swapQfSeedSlots(
  seeds: QuarterFinalSeedDraw,
  from: QFSlotKey,
  to: QFSlotKey
): QuarterFinalSeedDraw {
  if (from === to) return seeds;
  const next: QuarterFinalSeedDraw = {
    QF1: [seeds.QF1[0], seeds.QF1[1]],
    QF2: [seeds.QF2[0], seeds.QF2[1]],
    QF3: [seeds.QF3[0], seeds.QF3[1]],
    QF4: [seeds.QF4[0], seeds.QF4[1]],
  };
  const [fromQf, fromIdxStr] = from.split('.') as ['QF1' | 'QF2' | 'QF3' | 'QF4', string];
  const [toQf, toIdxStr] = to.split('.') as ['QF1' | 'QF2' | 'QF3' | 'QF4', string];
  const fromIdx = Number(fromIdxStr);
  const toIdx = Number(toIdxStr);
  const tmp = next[fromQf][fromIdx];
  next[fromQf][fromIdx] = next[toQf][toIdx];
  next[toQf][toIdx] = tmp;
  return next;
}

export const DEFAULT_TEAM_NAMES = [
  'PERLIS',
  'KEDAH',
  'PULAU PINANG',
  'PERAK',
  'SELANGOR',
  'WP KL',
  'N. SEMBILAN',
  'MELAKA',
  'JOHOR',
  'PAHANG',
  'TERENGGANU',
  'KELANTAN',
  'SABAH',
  'SARAWAK',
];

export function targetGroupSizes(totalTeams: number): Record<GroupLetter, number> {
  const base = Math.floor(totalTeams / GROUPS.length);
  const rem = totalTeams % GROUPS.length;
  return {
    A: base + (rem > 0 ? 1 : 0),
    B: base + (rem > 1 ? 1 : 0),
    C: base + (rem > 2 ? 1 : 0),
    D: base,
  };
}

export function dealGroups(ids: string[]): GroupsMap {
  const sizes = targetGroupSizes(ids.length);
  const g: GroupsMap = { A: [], B: [], C: [], D: [] };
  let pass = 0;
  let k = 0;
  while (k < ids.length) {
    const order = pass % 2 === 0 ? [...GROUPS] : [...GROUPS].reverse();
    for (const L of order) {
      if (k >= ids.length) break;
      if (g[L].length < sizes[L]) {
        g[L].push(ids[k++]);
      }
    }
    pass++;
  }
  return g;
}

export function nextTeamId(teams: { id: string }[]): string {
  let max = 0;
  for (const t of teams) {
    const m = /^t(\d+)$/.exec(t.id);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > max) max = n;
    }
  }
  return `t${max + 1}`;
}

export function smallestGroup(groups: GroupsMap): GroupLetter {
  let best: GroupLetter = 'A';
  for (const L of GROUPS) {
    if (groups[L].length < groups[best].length) {
      best = L;
    }
  }
  return best;
}

export function removeTeamFromGroups(groups: GroupsMap, teamId: string): GroupsMap {
  const next: GroupsMap = {
    A: groups.A.filter((id) => id !== teamId),
    B: groups.B.filter((id) => id !== teamId),
    C: groups.C.filter((id) => id !== teamId),
    D: groups.D.filter((id) => id !== teamId),
  };

  // Ensure every group keeps at least 2 teams so quarter-final qualification always works
  for (const L of GROUPS) {
    if (next[L].length < 2) {
      let donor: GroupLetter = GROUPS[0];
      for (const candidate of GROUPS) {
        if (next[candidate].length > next[donor].length) {
          donor = candidate;
        }
      }
      if (next[donor].length > 2) {
        const moved = next[donor].pop();
        if (moved) next[L].push(moved);
      }
    }
  }

  return next;
}

export function describeGroupSizes(groups: GroupsMap): string {
  const sizes = GROUPS.map((L) => groups[L].length);
  const allSame = sizes.every((n) => n === sizes[0]);
  if (allSame) {
    return `Four groups of ${sizes[0]}.`;
  }
  return `Groups of ${sizes[0]}, ${sizes[1]}, ${sizes[2]}, and ${sizes[3]}.`;
}

export function moveOrSwapGroupTeam(
  groups: GroupsMap,
  teamId: string,
  targetGroup: GroupLetter,
  targetTeamId?: string
): { ok: true; groups: GroupsMap; action: 'reordered' | 'swapped' | 'moved'; fromGroup: GroupLetter } | { ok: false; reason: string } {
  const fromGroup = groupOf(groups, teamId);
  if (!fromGroup) {
    return { ok: false, reason: 'Team not found in any group.' };
  }

  const next: GroupsMap = {
    A: groups.A.slice(),
    B: groups.B.slice(),
    C: groups.C.slice(),
    D: groups.D.slice(),
  };

  if (targetTeamId) {
    if (targetTeamId === teamId) {
      return { ok: false, reason: '' };
    }
    const fromIdx = next[fromGroup].indexOf(teamId);
    const toIdx = next[targetGroup].indexOf(targetTeamId);
    if (fromIdx < 0 || toIdx < 0) {
      return { ok: false, reason: 'Target team not found.' };
    }

    if (fromGroup === targetGroup) {
      const [item] = next[fromGroup].splice(fromIdx, 1);
      next[fromGroup].splice(toIdx, 0, item);
      return { ok: true, groups: next, action: 'reordered', fromGroup };
    }

    // Swap teams across two different groups
    next[fromGroup][fromIdx] = targetTeamId;
    next[targetGroup][toIdx] = teamId;
    return { ok: true, groups: next, action: 'swapped', fromGroup };
  }

  // Move team into targetGroup
  if (fromGroup === targetGroup) {
    return { ok: false, reason: '' };
  }
  if (next[fromGroup].length <= 2) {
    return {
      ok: false,
      reason: `Group ${fromGroup} needs at least 2 teams. Drop onto a team in Group ${targetGroup} to swap instead.`,
    };
  }
  next[fromGroup] = next[fromGroup].filter((id) => id !== teamId);
  next[targetGroup].push(teamId);
  return { ok: true, groups: next, action: 'moved', fromGroup };
}

export function createDefaultState(): TournamentState {
  const teams = DEFAULT_TEAM_NAMES.map((name, i) => ({ id: `t${i + 1}`, name }));
  return {
    name: DEFAULT_TOURNAMENT_NAME,
    teams,
    groups: dealGroups(teams.map((t) => t.id)),
    settings: { courts: 9, start: '09:00', len: 90 },
    results: {},
    qfSeeds: createDefaultQfSeeds(),
    qfDraw: createEmptyQfDraw(),
    draw: { SF1: [null, null], SF2: [null, null] },
  };
}

export function loadState(): TournamentState {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<TournamentState>;
      if (
        s &&
        Array.isArray(s.teams) &&
        s.teams.length >= MIN_TEAMS &&
        s.groups &&
        GROUPS.every((L) => Array.isArray(s.groups![L])) &&
        s.settings &&
        s.results &&
        s.draw &&
        Array.isArray(s.draw.SF1) &&
        Array.isArray(s.draw.SF2)
      ) {
        const validQfDraw =
          s.qfDraw &&
          Array.isArray(s.qfDraw.QF1) &&
          Array.isArray(s.qfDraw.QF2) &&
          Array.isArray(s.qfDraw.QF3) &&
          Array.isArray(s.qfDraw.QF4);
        return {
          name: !s.name || s.name === 'Baseline Open' ? DEFAULT_TOURNAMENT_NAME : s.name,
          teams: s.teams,
          groups: s.groups,
          settings: s.settings,
          results: s.results,
          qfSeeds: isValidQfSeeds(s.qfSeeds) ? s.qfSeeds : createDefaultQfSeeds(),
          qfDraw: validQfDraw ? s.qfDraw! : createEmptyQfDraw(),
          draw: s.draw,
        };
      }
    }
  } catch {
    // Ignore corrupt localStorage and fall back to default state
  }
  return createDefaultState();
}

export function saveState(state: TournamentState): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota or storage restriction errors
  }
}

export function shuffle<T>(arr: T[]): T[] {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function groupOf(groups: GroupsMap, teamId: string): GroupLetter | null {
  for (const L of GROUPS) {
    if (groups[L].includes(teamId)) return L;
  }
  return null;
}

export function getSlotValue(draw: SemiFinalDraw, key: SlotKey): string | null {
  const [sf, idxStr] = key.split('.') as ['SF1' | 'SF2', string];
  return draw[sf][Number(idxStr)] ?? null;
}

export function setSlotValue(draw: SemiFinalDraw, key: SlotKey, val: string | null): SemiFinalDraw {
  const [sf, idxStr] = key.split('.') as ['SF1' | 'SF2', string];
  const idx = Number(idxStr);
  const next: SemiFinalDraw = {
    SF1: [draw.SF1[0], draw.SF1[1]],
    SF2: [draw.SF2[0], draw.SF2[1]],
  };
  next[sf][idx] = val;
  return next;
}

export function getQfSlotValue(draw: QuarterFinalDraw, key: QFSlotKey): string | null {
  const [qf, idxStr] = key.split('.') as ['QF1' | 'QF2' | 'QF3' | 'QF4', string];
  return draw[qf][Number(idxStr)] ?? null;
}

export function setQfSlotValue(
  draw: QuarterFinalDraw,
  key: QFSlotKey,
  val: string | null
): QuarterFinalDraw {
  const [qf, idxStr] = key.split('.') as ['QF1' | 'QF2' | 'QF3' | 'QF4', string];
  const idx = Number(idxStr);
  const next: QuarterFinalDraw = {
    QF1: [draw.QF1[0], draw.QF1[1]],
    QF2: [draw.QF2[0], draw.QF2[1]],
    QF3: [draw.QF3[0], draw.QF3[1]],
    QF4: [draw.QF4[0], draw.QF4[1]],
  };
  next[qf][idx] = val;
  return next;
}

interface RawGroupMatch {
  id: string;
  stage: 'G';
  group: GroupLetter;
  round: number;
  a: string;
  b: string;
  label: string;
}

export function groupMatches(groups: GroupsMap, L: GroupLetter): RawGroupMatch[] {
  const arr: (string | null)[] = groups[L].slice();
  if (arr.length % 2 === 1) arr.push(null);
  const n = arr.length;
  const out: RawGroupMatch[] = [];
  let cur = arr.slice();
  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < n / 2; i++) {
      const a = cur[i];
      const b = cur[n - 1 - i];
      if (a && b) {
        out.push({
          id: `${L}-r${r + 1}-${i}`,
          stage: 'G',
          group: L,
          round: r + 1,
          a,
          b,
          label: `Group ${L}`,
        });
      }
    }
    cur = [cur[0], cur[n - 1], ...cur.slice(1, n - 1)];
  }
  return out;
}

export const DOUBLES_PAIR_COUNT = 5;
export const PAIRS_TO_WIN = 3;

export function evalResult(
  results: Record<string, MatchResult>,
  id: string,
  a: string,
  b: string
): MatchEval | null {
  const r = results[id];
  if (!r || !r.sets || r.sets.length !== DOUBLES_PAIR_COUNT || r.a !== a || r.b !== b) {
    return null;
  }

  let sa = 0;
  let sb = 0;
  let ga = 0;
  let gb = 0;
  for (let i = 0; i < DOUBLES_PAIR_COUNT; i++) {
    const pair = r.sets[i];
    if (!pair) continue;
    const [x, y] = pair;
    if (x === y) return null;
    ga += x;
    gb += y;
    if (x > y) sa++;
    else sb++;
  }

  if ((sa < PAIRS_TO_WIN && sb < PAIRS_TO_WIN) || sa === sb) return null;
  return { sa, sb, ga, gb, winner: sa > sb ? 'a' : 'b', sets: r.sets };
}

export function computeGroupStandings(state: TournamentState, L: GroupLetter): GroupStandings {
  const rows: StandingRow[] = state.groups[L].map((id, i) => ({
    id,
    seed: i,
    p: 0,
    w: 0,
    l: 0,
    sw: 0,
    sl: 0,
    gw: 0,
    gl: 0,
  }));
  const by: Record<string, StandingRow> = {};
  rows.forEach((r) => {
    by[r.id] = r;
  });

  let done = 0;
  let total = 0;
  groupMatches(state.groups, L).forEach((m) => {
    total++;
    const e = evalResult(state.results, m.id, m.a, m.b);
    if (!e) return;
    done++;
    const A = by[m.a];
    const B = by[m.b];
    A.p++;
    B.p++;
    A.sw += e.sa;
    A.sl += e.sb;
    B.sw += e.sb;
    B.sl += e.sa;
    A.gw += e.ga;
    A.gl += e.gb;
    B.gw += e.gb;
    B.gl += e.ga;
    if (e.winner === 'a') {
      A.w++;
      B.l++;
    } else {
      B.w++;
      A.l++;
    }
  });

  rows.sort(
    (x, y) =>
      y.w - x.w ||
      y.sw - y.sl - (x.sw - x.sl) ||
      y.gw - y.gl - (x.gw - x.gl) ||
      y.gw - x.gw ||
      x.seed - y.seed
  );

  return { rows, done, total, complete: total > 0 && done === total };
}

export function buildSchedule(state: TournamentState): ScheduleData {
  const courts = Math.max(1, Math.min(9, Number(state.settings.courts) || 9));
  const slots: ScheduledMatch[][] = [];
  const labels: string[] = [];
  const byId: Record<string, ScheduledMatch> = {};
  const matches: ScheduledMatch[] = [];
  const lastSlot: Record<string, number> = {};

  let gms: RawGroupMatch[] = [];
  GROUPS.forEach((L) => {
    gms = gms.concat(groupMatches(state.groups, L));
  });
  gms.sort((x, y) => x.round - y.round || x.group.localeCompare(y.group));

  function put(
    m: Omit<ScheduledMatch, 'slot' | 'court'>,
    startSlot: number,
    label: string
  ): number {
    let s = startSlot;
    while ((slots[s] || []).length >= courts) s++;
    slots[s] = slots[s] || [];
    const scheduled: ScheduledMatch = {
      ...m,
      slot: s,
      court: slots[s].length + 1,
    };
    slots[s].push(scheduled);
    if (!labels[s]) labels[s] = label;
    byId[scheduled.id] = scheduled;
    matches.push(scheduled);
    return s;
  }

  gms.forEach((m) => {
    const la = lastSlot[m.a] === undefined ? -1 : lastSlot[m.a];
    const lb = lastSlot[m.b] === undefined ? -1 : lastSlot[m.b];
    const s = Math.max(la, lb) + 1;
    const roundLabel = `Round Robin | Group Round ${m.round}`;
    const used = put(m, s, roundLabel);
    lastSlot[m.a] = used;
    lastSlot[m.b] = used;
    if (labels[used] !== roundLabel) labels[used] = 'Round Robin | Group Stage';
  });

  let next = slots.length;
  function placeStage(list: Omit<ScheduledMatch, 'slot' | 'court'>[], label: string) {
    let maxS = next;
    list.forEach((m) => {
      maxS = Math.max(maxS, put(m, next, label));
    });
    next = maxS + 1;
  }

  placeStage(
    [1, 2, 3, 4].map((i) => ({ id: `QF${i}`, stage: 'QF', label: `Quarterfinal #${i}` })),
    'Quarter-finals'
  );
  placeStage(
    [1, 2].map((i) => ({ id: `SF${i}`, stage: 'SF', label: `Semifinal #${i}` })),
    'Semi-finals'
  );
  placeStage(
    [
      { id: 'F', stage: 'F', label: 'Final (1st place)' },
      { id: '3P', stage: '3P', label: 'Final (3rd place)' },
    ],
    'Final and 3rd/4th place'
  );

  return { slots, labels, byId, matches };
}

export function computeTournament(state: TournamentState): ComputedTournament {
  const teamMap: Record<string, string> = {};
  state.teams.forEach((t) => {
    teamMap[t.id] = t.name.trim() || 'Unnamed team';
  });

  const sched = buildSchedule(state);
  const standings = {} as Record<GroupLetter, GroupStandings>;
  GROUPS.forEach((L) => {
    standings[L] = computeGroupStandings(state, L);
  });

  const info: Record<string, MatchInfo> = {};
  sched.matches.forEach((m) => {
    if (m.stage === 'G' && m.a && m.b) {
      info[m.id] = { a: m.a, b: m.b, res: evalResult(state.results, m.id, m.a, m.b) };
    }
  });

  const qualifier = (L: GroupLetter, idx: number): string | null =>
    standings[L].complete ? standings[L].rows[idx]?.id ?? null : null;

  const winnerOf = (m?: MatchInfo): string | null =>
    m && m.res ? (m.res.winner === 'a' ? m.a : m.b) : null;
  const loserOf = (m?: MatchInfo): string | null =>
    m && m.res ? (m.res.winner === 'a' ? m.b : m.a) : null;

  const qfKeys = ['QF1', 'QF2', 'QF3', 'QF4'] as const;
  const activeQfSeeds = isValidQfSeeds(state.qfSeeds) ? state.qfSeeds : createDefaultQfSeeds();

  const syncedQfDraw: QuarterFinalDraw = {
    QF1: [null, null],
    QF2: [null, null],
    QF3: [null, null],
    QF4: [null, null],
  };

  const qfQualifiers: string[] = [];

  qfKeys.forEach((id) => {
    const [seedA, seedB] = activeQfSeeds[id];
    const pa = parseQfSeed(seedA);
    const pb = parseQfSeed(seedB);
    const a = qualifier(pa.group, pa.rank);
    const b = qualifier(pb.group, pb.rank);
    syncedQfDraw[id] = [a, b];
    if (a) qfQualifiers.push(a);
    if (b) qfQualifiers.push(b);
    info[id] = {
      a,
      b,
      res: a && b ? evalResult(state.results, id, a, b) : null,
      la: pa.label,
      lb: pb.label,
      seedA,
      seedB,
    };
  });

  let drawChanged = false;

  const qfWinners = qfKeys.map((k) => winnerOf(info[k])).filter((v): v is string => Boolean(v));

  let syncedDraw: SemiFinalDraw = {
    SF1: [state.draw.SF1[0], state.draw.SF1[1]],
    SF2: [state.draw.SF2[0], state.draw.SF2[1]],
  };

  SLOTS.forEach((slotKey) => {
    const v = getSlotValue(syncedDraw, slotKey);
    if (v && !qfWinners.includes(v)) {
      syncedDraw = setSlotValue(syncedDraw, slotKey, null);
      drawChanged = true;
    }
  });

  const defaultSlotForQF: Record<(typeof qfKeys)[number], SlotKey> = {
    QF1: 'SF1.0',
    QF2: 'SF1.1',
    QF3: 'SF2.0',
    QF4: 'SF2.1',
  };

  qfKeys.forEach((qk) => {
    const w = winnerOf(info[qk]);
    if (w && SLOTS.every((k) => getSlotValue(syncedDraw, k) !== w)) {
      let target: SlotKey | undefined = defaultSlotForQF[qk];
      if (getSlotValue(syncedDraw, target)) {
        target = SLOTS.find((k) => !getSlotValue(syncedDraw, k));
      }
      if (target) {
        syncedDraw = setSlotValue(syncedDraw, target, w);
        drawChanged = true;
      }
    }
  });

  const sfPlaceholders: Record<'SF1' | 'SF2', [string, string]> = {
    SF1: ['Winner of Quarterfinal #1', 'Winner of Quarterfinal #2'],
    SF2: ['Winner of Quarterfinal #3', 'Winner of Quarterfinal #4'],
  };

  (['SF1', 'SF2'] as const).forEach((id) => {
    const [a, b] = syncedDraw[id];
    info[id] = {
      a: a || null,
      b: b || null,
      res: a && b ? evalResult(state.results, id, a, b) : null,
      la: sfPlaceholders[id][0],
      lb: sfPlaceholders[id][1],
    };
  });

  const fa = winnerOf(info.SF1);
  const fb = winnerOf(info.SF2);
  info.F = {
    a: fa,
    b: fb,
    res: fa && fb ? evalResult(state.results, 'F', fa, fb) : null,
    la: 'Winner of Semifinal #1',
    lb: 'Winner of Semifinal #2',
  };

  const ta = loserOf(info.SF1);
  const tb = loserOf(info.SF2);
  info['3P'] = {
    a: ta,
    b: tb,
    res: ta && tb ? evalResult(state.results, '3P', ta, tb) : null,
    la: 'Loser of Semifinal #1',
    lb: 'Loser of Semifinal #2',
  };

  const countDone = (ids: string[]) => ids.filter((id) => Boolean(info[id]?.res)).length;
  const gIds = sched.matches.filter((m) => m.stage === 'G').map((m) => m.id);
  const counts = {
    G: countDone(gIds),
    Gt: gIds.length,
    QF: countDone(['QF1', 'QF2', 'QF3', 'QF4']),
    SF: countDone(['SF1', 'SF2']),
    F: countDone(['F', '3P']),
  };

  const stage: StageId =
    counts.G < counts.Gt
      ? 'G'
      : counts.QF < 4
        ? 'QF'
        : counts.SF < 2
          ? 'SF'
          : counts.F < 2
            ? 'F'
            : 'done';

  return {
    teamMap,
    sched,
    standings,
    info,
    qfQualifiers,
    qfWinners,
    counts,
    stage,
    gIds,
    podium: {
      first: winnerOf(info.F),
      second: loserOf(info.F),
      third: winnerOf(info['3P']),
      fourth: loserOf(info['3P']),
    },
    syncedQfDraw,
    syncedDraw,
    drawChanged,
  };
}

export function getTeamTag(computed: ComputedTournament, teamId: string): string {
  for (const L of GROUPS) {
    const s = computed.standings[L];
    const idx = s.rows.findIndex((r) => r.id === teamId);
    if (idx >= 0) return s.complete ? `${L}${idx + 1}` : `Group ${L}`;
  }
  return '';
}

export function formatTime(start: string, len: number, slotIndex: number): string {
  const parts = (start || '09:00').split(':').map(Number);
  const matchLen = Math.max(15, Number(len) || 90);
  const totalMins = ((parts[0] || 0) * 60 + (parts[1] || 0) + slotIndex * matchLen) % 1440;
  return `${String(Math.floor(totalMins / 60)).padStart(2, '0')}:${String(totalMins % 60).padStart(2, '0')}`;
}

export function getInitials(name: string): string {
  const parts = String(name).trim().split(/\s+/);
  const a = (parts[0] || '?').charAt(0);
  const b = parts.length > 1 ? parts[1].charAt(0) : (parts[0] || '').charAt(1);
  return (a + b).toUpperCase();
}

export function generateSampleSets(): PairScore[] {
  const pool: [number, number][] = [
    [8, 1],
    [8, 2],
    [8, 3],
    [8, 4],
    [8, 5],
    [8, 6],
    [8, 7],
    [8, 3],
    [8, 5],
    [8, 6],
    [8, 0],
  ];
  const pairs: PairScore[] = [];
  for (let i = 0; i < DOUBLES_PAIR_COUNT; i++) {
    const score = pool[Math.floor(Math.random() * pool.length)];
    const aWins = Math.random() < 0.5;
    pairs.push(aWins ? [score[0], score[1]] : [score[1], score[0]]);
  }
  return pairs;
}

export function validateFiveDoublesScore(
  rawValues: [string, string][]
): { ok: true; sets: PairScore[] } | { ok: false; error: string } {
  const sets: PairScore[] = [];
  let pairsA = 0;
  let pairsB = 0;

  for (let k = 0; k < DOUBLES_PAIR_COUNT; k++) {
    const a = (rawValues[k]?.[0] ?? '').trim();
    const b = (rawValues[k]?.[1] ?? '').trim();
    if (a === '' && b === '') {
      sets.push(null);
      continue;
    }
    if (a === '' || b === '') {
      return { ok: false, error: `Doubles ${k + 1} needs a score for both teams.` };
    }
    const x = parseInt(a, 10);
    const y = parseInt(b, 10);
    if (Number.isNaN(x) || Number.isNaN(y) || x < 0 || y < 0 || String(x) !== a || String(y) !== b) {
      return { ok: false, error: `Doubles ${k + 1} has a score that is not a valid number.` };
    }
    if (x === y) {
      return { ok: false, error: `Doubles ${k + 1} cannot end in a tie.` };
    }
    if (x > y) pairsA++;
    else pairsB++;
    sets.push([x, y]);
  }

  if (pairsA < PAIRS_TO_WIN && pairsB < PAIRS_TO_WIN) {
    return {
      ok: false,
      error: `Enter enough doubles scores to decide the match: a team needs at least ${PAIRS_TO_WIN} of ${DOUBLES_PAIR_COUNT} pairs to win.`,
    };
  }
  return { ok: true, sets };
}

export function shuffleQuarterFinalsSeeds(): QuarterFinalSeedDraw {
  let best = QF_SEED_CODES.slice();
  for (let k = 0; k < 100; k++) {
    const candidate = shuffle(QF_SEED_CODES);
    best = candidate;
    const pairs: [QFSeedCode, QFSeedCode][] = [
      [candidate[0], candidate[1]],
      [candidate[2], candidate[3]],
      [candidate[4], candidate[5]],
      [candidate[6], candidate[7]],
    ];
    if (pairs.every(([a, b]) => a[0] !== b[0])) {
      break;
    }
  }
  return {
    QF1: [best[0], best[1]],
    QF2: [best[2], best[3]],
    QF3: [best[4], best[5]],
    QF4: [best[6], best[7]],
  };
}

export function shuffleQuarterFinalsDraw(
  qfQualifiers: string[],
  groups: GroupsMap
): QuarterFinalDraw {
  let best = qfQualifiers.slice();
  for (let k = 0; k < 100; k++) {
    const candidate = shuffle(qfQualifiers);
    best = candidate;
    const pairs = [
      [candidate[0], candidate[1]],
      [candidate[2], candidate[3]],
      [candidate[4], candidate[5]],
      [candidate[6], candidate[7]],
    ];
    if (pairs.every(([a, b]) => a && b && groupOf(groups, a) !== groupOf(groups, b))) {
      break;
    }
  }
  return {
    QF1: [best[0] ?? null, best[1] ?? null],
    QF2: [best[2] ?? null, best[3] ?? null],
    QF3: [best[4] ?? null, best[5] ?? null],
    QF4: [best[6] ?? null, best[7] ?? null],
  };
}

export function shuffleSemiFinalsDraw(
  qfWinners: string[],
  groups: GroupsMap
): SemiFinalDraw {
  let best = qfWinners.slice();
  for (let k = 0; k < 60; k++) {
    const candidate = shuffle(qfWinners);
    best = candidate;
    if (
      groupOf(groups, candidate[0]) !== groupOf(groups, candidate[1]) &&
      groupOf(groups, candidate[2]) !== groupOf(groups, candidate[3])
    ) {
      break;
    }
  }
  return {
    SF1: [best[0] ?? null, best[1] ?? null],
    SF2: [best[2] ?? null, best[3] ?? null],
  };
}
