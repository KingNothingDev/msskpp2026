import type {
  ComputedTournament,
  GroupLetter,
  GroupStandings,
  GroupsMap,
  MatchEval,
  MatchInfo,
  MatchResult,
  MatchStage,
  PairScore,
  QFSeedCode,
  QFSlotKey,
  QuarterFinalDraw,
  QuarterFinalSeedDraw,
  ScheduleData,
  ScheduleSettings,
  ScheduledMatch,
  SemiFinalDraw,
  SetupStageKey,
  SlotKey,
  StageId,
  StageScheduleConfig,
  StageScheduleMap,
  StandingRow,
  TabId,
  Tier2MatchId,
  Tier2SeedCode,
  Tier2SeedDraw,
  Tier2SlotKey,
  Tier2StageSchedule,
  TournamentState,
} from '../types/tournament';

export const LS_KEY = 'baseline-open-v2';
export const THEME_KEY = 'baseline-open-theme';
export const DEFAULT_TOURNAMENT_NAME = 'TENIS | MSKPPM 2026';
export const GROUPS: GroupLetter[] = ['A', 'B', 'C', 'D'];
export const SETUP_STAGES: SetupStageKey[] = ['G1', 'G2', 'G3', 'QF', 'SF', 'F'];
export const STAGE_LABELS: Record<
  SetupStageKey,
  { badge: string; title: string; subtitle: string }
> = {
  G1: {
    badge: 'Stage 1',
    title: 'Group Round 1',
    subtitle: 'Round Robin · Opening group matches (Groups A–D)',
  },
  G2: {
    badge: 'Stage 1',
    title: 'Group Round 2',
    subtitle: 'Round Robin · Second round group matches (Groups A–D)',
  },
  G3: {
    badge: 'Stage 1',
    title: 'Group Round 3',
    subtitle: 'Round Robin · Final round group matches (Groups A–D)',
  },
  QF: {
    badge: 'Stage 2',
    title: 'Quarter-finals',
    subtitle: 'Top 2 teams from each group (QF1–QF4)',
  },
  SF: {
    badge: 'Stage 3',
    title: 'Semi-finals',
    subtitle: 'Quarter-final winners (SF1–SF2)',
  },
  F: {
    badge: 'Stage 4',
    title: 'Finals & 3rd/4th Place',
    subtitle: 'Championship Final and 3rd place playoff',
  },
};
export const MIN_TEAMS = 8;
export const TABS: TabId[] = [
  'schedule',
  'standings',
  'bracket',
  'bracket-tier2',
  'teams',
  'setup',
];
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

export const TIER2_SEED_CODES: Tier2SeedCode[] = ['A3', 'B3', 'C3', 'D3'];

export function createDefaultTier2Seeds(): Tier2SeedDraw {
  return {
    T2SF1: ['A3', 'B3'],
    T2SF2: ['C3', 'D3'],
  };
}

export function isValidTier2Seeds(seeds: unknown): seeds is Tier2SeedDraw {
  if (!seeds || typeof seeds !== 'object') return false;
  const s = seeds as Partial<Tier2SeedDraw>;
  const sfs = [s.T2SF1, s.T2SF2];
  if (!sfs.every((pair) => Array.isArray(pair) && pair.length === 2)) return false;
  const flat = sfs.flat();
  if (flat.length !== TIER2_SEED_CODES.length) return false;
  const unique = new Set(flat);
  return TIER2_SEED_CODES.every((code) => unique.has(code));
}

export function parseTier2Seed(code: Tier2SeedCode): {
  group: GroupLetter;
  rank: number;
  label: string;
} {
  const group = code[0] as GroupLetter;
  return {
    group,
    rank: 2,
    label: `3rd from Group ${group}`,
  };
}

export function swapTier2SeedSlots(
  seeds: Tier2SeedDraw,
  from: Tier2SlotKey,
  to: Tier2SlotKey
): Tier2SeedDraw {
  if (from === to) return seeds;
  const next: Tier2SeedDraw = {
    T2SF1: [seeds.T2SF1[0], seeds.T2SF1[1]],
    T2SF2: [seeds.T2SF2[0], seeds.T2SF2[1]],
  };
  const [fromSf, fromIdxStr] = from.split('.') as ['T2SF1' | 'T2SF2', string];
  const [toSf, toIdxStr] = to.split('.') as ['T2SF1' | 'T2SF2', string];
  const fromIdx = Number(fromIdxStr);
  const toIdx = Number(toIdxStr);
  const tmp = next[fromSf][fromIdx];
  next[fromSf][fromIdx] = next[toSf][toIdx];
  next[toSf][toIdx] = tmp;
  return next;
}

export function shuffleTier2Seeds(): Tier2SeedDraw {
  const candidate = shuffle(TIER2_SEED_CODES);
  return {
    T2SF1: [candidate[0], candidate[1]],
    T2SF2: [candidate[2], candidate[3]],
  };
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

export function createDefaultStageSchedule(): StageScheduleMap {
  return {
    G1: { date: '', time: '', venue: '', courts: [] },
    G2: { date: '', time: '', venue: '', courts: [] },
    G3: { date: '', time: '', venue: '', courts: [] },
    QF: { date: '', time: '', venue: '', courts: [] },
    SF: { date: '', time: '', venue: '', courts: [] },
    F: { date: '', time: '', venue: '', courts: [] },
  };
}

export function sanitizeCourtList(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  for (const item of raw) {
    const n = Math.round(Number(item));
    if (Number.isInteger(n) && n >= 1 && n <= 9) {
      seen.add(n);
    }
  }
  return Array.from(seen).sort((a, b) => a - b);
}

export function sanitizeMatchCourts(raw: unknown): Record<string, number[]> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, number[]> = {};
  let count = 0;
  for (const [matchId, val] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= 64) break;
    const cleanId = String(matchId || '').trim().slice(0, 32);
    if (!cleanId) continue;
    const list = sanitizeCourtList(val);
    if (list.length > 0) {
      out[cleanId] = list;
      count++;
    }
  }
  return out;
}

export function getMatchCourts(match: Pick<ScheduledMatch, 'court' | 'courts'>): number[] {
  const list = match.courts && match.courts.length > 0 ? sanitizeCourtList(match.courts) : [];
  return list.length > 0 ? list : [match.court];
}

export function formatMatchCourts(match: Pick<ScheduledMatch, 'court' | 'courts'>): string {
  const list = getMatchCourts(match);
  return `${list.length === 1 ? 'Court' : 'Courts'} ${list.join(', ')}`;
}

export function sanitizeTier2StageSchedule(raw: unknown): Tier2StageSchedule | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const e = raw as Partial<Tier2StageSchedule>;
  const rawDate = typeof e.date === 'string' ? e.date.trim() : '';
  const rawTime = typeof e.time === 'string' ? e.time.trim() : '';
  const rawVenue = typeof e.venue === 'string' ? e.venue.slice(0, 80) : '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : '';
  const time = /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(rawTime) ? rawTime : '';
  const courts = sanitizeCourtList(e.courts);
  if (!date && !time && !rawVenue.trim() && courts.length === 0) return undefined;
  return { date, time, venue: rawVenue, courts };
}

function sanitizeStageEntry(entry: unknown): StageScheduleConfig {
  if (!entry || typeof entry !== 'object') {
    return { date: '', time: '', venue: '', courts: [] };
  }
  const e = entry as Partial<StageScheduleConfig>;
  const rawDate = typeof e.date === 'string' ? e.date.trim() : '';
  const rawTime = typeof e.time === 'string' ? e.time.trim() : '';
  const rawVenue = typeof e.venue === 'string' ? e.venue.slice(0, 80) : '';
  const matchCourts = sanitizeMatchCourts(e.matchCourts);
  const hasMatchCourts = Object.keys(matchCourts).length > 0;
  const validTier2Seeds = isValidTier2Seeds(e.tier2Seeds)
    ? {
        T2SF1: [e.tier2Seeds.T2SF1[0], e.tier2Seeds.T2SF1[1]] as [Tier2SeedCode, Tier2SeedCode],
        T2SF2: [e.tier2Seeds.T2SF2[0], e.tier2Seeds.T2SF2[1]] as [Tier2SeedCode, Tier2SeedCode],
      }
    : undefined;
  const tier2Schedule = sanitizeTier2StageSchedule(e.tier2Schedule);
  return {
    date: /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : '',
    time: /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(rawTime) ? rawTime : '',
    venue: rawVenue,
    courts: sanitizeCourtList(e.courts),
    ...(hasMatchCourts ? { matchCourts } : {}),
    ...(validTier2Seeds ? { tier2Seeds: validTier2Seeds } : {}),
    ...(tier2Schedule ? { tier2Schedule } : {}),
  };
}

export function sanitizeStageSchedule(raw: unknown): StageScheduleMap {
  const base = createDefaultStageSchedule();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const src = raw as Record<string, unknown>;
  const legacyG = src.G ? sanitizeStageEntry(src.G) : null;

  for (const key of SETUP_STAGES) {
    if (src[key]) {
      base[key] = sanitizeStageEntry(src[key]);
    } else if (legacyG && (key === 'G1' || key === 'G2' || key === 'G3')) {
      base[key] = {
        date: legacyG.date,
        time: key === 'G1' ? legacyG.time : '',
        venue: legacyG.venue,
        courts: legacyG.courts.slice(),
      };
    }
  }
  return base;
}

export function getSlotStageKey(sched: ScheduleData, slotIndex: number): SetupStageKey {
  const list = sched.slots[slotIndex] ?? [];
  const firstStage: MatchStage | undefined = list[0]?.stage;
  if (firstStage === 'QF') return 'QF';
  if (firstStage === 'SF') return 'SF';
  if (firstStage === 'F' || firstStage === '3P') return 'F';

  const label = sched.labels[slotIndex] ?? '';
  const roundMatch = /Group Round (\d+)/i.exec(label);
  const roundNum = roundMatch ? parseInt(roundMatch[1], 10) : slotIndex + 1;
  if (roundNum <= 1) return 'G1';
  if (roundNum === 2) return 'G2';
  return 'G3';
}

export function createDefaultState(): TournamentState {
  const teams = DEFAULT_TEAM_NAMES.map((name, i) => ({ id: `t${i + 1}`, name }));
  return {
    name: DEFAULT_TOURNAMENT_NAME,
    teams,
    groups: dealGroups(teams.map((t) => t.id)),
    settings: { courts: 9, start: '09:00', len: 90 },
    stageSchedule: createDefaultStageSchedule(),
    results: {},
    groupSchedule: {},
    qfSeeds: createDefaultQfSeeds(),
    qfDraw: createEmptyQfDraw(),
    draw: { SF1: [null, null], SF2: [null, null] },
  };
}

export function sanitizeGroupSchedule(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof k === 'string' && typeof v === 'string' && k && v && k !== v) {
      out[k] = v;
    }
  }
  return out;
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
          stageSchedule: sanitizeStageSchedule(s.stageSchedule),
          results: s.results,
          groupSchedule: sanitizeGroupSchedule(s.groupSchedule),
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
export const DOUBLES_PAIR_LABELS = ['OP 1', 'OP 2', 'VET 1', 'VET 2', 'VET 3'] as const;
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

export function swapGroupScheduleMatches(
  groups: GroupsMap,
  currentSchedule: Record<string, string>,
  fromMatchId: string,
  toMatchId: string
): { ok: true; groupSchedule: Record<string, string>; group: GroupLetter } | { ok: false; reason: string } {
  if (fromMatchId === toMatchId) {
    return { ok: false, reason: '' };
  }

  const allById: Record<string, RawGroupMatch> = {};
  const byGroup: Record<GroupLetter, string[]> = { A: [], B: [], C: [], D: [] };
  GROUPS.forEach((L) => {
    groupMatches(groups, L).forEach((m) => {
      allById[m.id] = m;
      byGroup[L].push(m.id);
    });
  });

  const mFrom = allById[fromMatchId];
  const mTo = allById[toMatchId];
  if (!mFrom || !mTo) {
    return { ok: false, reason: 'Only Round Robin group matches can be rescheduled.' };
  }
  if (mFrom.group !== mTo.group) {
    return {
      ok: false,
      reason: `Only matches within Group ${mFrom.group} can be swapped with each other.`,
    };
  }

  const groupIds = byGroup[mFrom.group];
  const anchorToMatch: Record<string, string> = {};
  const used = new Set<string>();
  let validExisting = true;
  for (const anchor of groupIds) {
    const mapped = currentSchedule[anchor] ?? anchor;
    if (!allById[mapped] || allById[mapped].group !== mFrom.group || used.has(mapped)) {
      validExisting = false;
      break;
    }
    anchorToMatch[anchor] = mapped;
    used.add(mapped);
  }
  if (!validExisting) {
    for (const anchor of groupIds) {
      anchorToMatch[anchor] = anchor;
    }
  }

  const anchorFrom = groupIds.find((a) => anchorToMatch[a] === fromMatchId);
  const anchorTo = groupIds.find((a) => anchorToMatch[a] === toMatchId);
  if (!anchorFrom || !anchorTo) {
    return { ok: false, reason: 'Could not locate scheduled match slot.' };
  }

  anchorToMatch[anchorFrom] = toMatchId;
  anchorToMatch[anchorTo] = fromMatchId;

  const nextSchedule: Record<string, string> = { ...currentSchedule };
  for (const anchor of groupIds) {
    if (anchorToMatch[anchor] === anchor) {
      delete nextSchedule[anchor];
    } else {
      nextSchedule[anchor] = anchorToMatch[anchor];
    }
  }

  return { ok: true, groupSchedule: nextSchedule, group: mFrom.group };
}

export function buildSchedule(state: TournamentState): ScheduleData {
  const courts = Math.max(1, Math.min(9, Number(state.settings.courts) || 9));
  const slots: ScheduledMatch[][] = [];
  const labels: string[] = [];
  const byId: Record<string, ScheduledMatch> = {};
  const matches: ScheduledMatch[] = [];
  const lastSlot: Record<string, number> = {};

  let gms: RawGroupMatch[] = [];
  const rawById: Record<string, RawGroupMatch> = {};
  const groupMatchIds: Record<GroupLetter, string[]> = { A: [], B: [], C: [], D: [] };
  GROUPS.forEach((L) => {
    const list = groupMatches(state.groups, L);
    list.forEach((m) => {
      rawById[m.id] = m;
      groupMatchIds[L].push(m.id);
    });
    gms = gms.concat(list);
  });
  gms.sort((x, y) => x.round - y.round || x.group.localeCompare(y.group));

  // Resolve validated same-group Round Robin schedule swaps (anchor match ID -> displayed match ID)
  const rawOverrides = state.groupSchedule ?? {};
  const resolvedAnchorMap: Record<string, RawGroupMatch> = {};
  GROUPS.forEach((L) => {
    const ids = groupMatchIds[L];
    const used = new Set<string>();
    let valid = true;
    const temp: Record<string, RawGroupMatch> = {};
    for (const anchorId of ids) {
      const targetId = rawOverrides[anchorId] ?? anchorId;
      const target = rawById[targetId];
      if (!target || target.group !== L || used.has(targetId)) {
        valid = false;
        break;
      }
      temp[anchorId] = target;
      used.add(targetId);
    }
    if (valid) {
      Object.assign(resolvedAnchorMap, temp);
    } else {
      ids.forEach((id) => {
        resolvedAnchorMap[id] = rawById[id];
      });
    }
  });

  const slotStageKeys: (SetupStageKey | undefined)[] = [];
  const defaultCourtPool = Array.from({ length: courts }, (_, i) => i + 1);
  const customCourtsFor = (stageKey: SetupStageKey): number[] => {
    const raw = state.stageSchedule?.[stageKey]?.courts;
    return Array.isArray(raw) && raw.length > 0 ? sanitizeCourtList(raw) : [];
  };

  function put(
    m: Omit<ScheduledMatch, 'slot' | 'court'>,
    startSlot: number,
    label: string,
    stageKey: SetupStageKey
  ): number {
    const customPool = customCourtsFor(stageKey);
    const courtPool = customPool.length > 0 ? customPool : defaultCourtPool;
    const hasCustom = customPool.length > 0;
    let s = startSlot;
    while (
      (slots[s] || []).length >= courtPool.length ||
      (slotStageKeys[s] &&
        slotStageKeys[s] !== stageKey &&
        (hasCustom || customCourtsFor(slotStageKeys[s]!).length > 0))
    ) {
      s++;
    }
    slots[s] = slots[s] || [];
    const defaultCourt = courtPool[slots[s].length] ?? slots[s].length + 1;
    const savedCourts = sanitizeCourtList(state.stageSchedule?.[stageKey]?.matchCourts?.[m.id]);
    const assignedCourts = savedCourts.length > 0 ? savedCourts : [defaultCourt];
    const scheduled: ScheduledMatch = {
      ...m,
      slot: s,
      court: assignedCourts[0],
      courts: assignedCourts,
    };
    slots[s].push(scheduled);
    if (!labels[s]) labels[s] = label;
    if (!slotStageKeys[s]) slotStageKeys[s] = stageKey;
    byId[scheduled.id] = scheduled;
    matches.push(scheduled);
    return s;
  }

  gms.forEach((anchorMatch) => {
    const la = lastSlot[anchorMatch.a] === undefined ? -1 : lastSlot[anchorMatch.a];
    const lb = lastSlot[anchorMatch.b] === undefined ? -1 : lastSlot[anchorMatch.b];
    const s = Math.max(la, lb) + 1;
    const roundLabel = `Round Robin | Group Round ${anchorMatch.round}`;
    const roundKey: SetupStageKey =
      anchorMatch.round <= 1 ? 'G1' : anchorMatch.round === 2 ? 'G2' : 'G3';
    const placedMatch = resolvedAnchorMap[anchorMatch.id] ?? anchorMatch;
    const used = put(placedMatch, s, roundLabel, roundKey);
    lastSlot[anchorMatch.a] = used;
    lastSlot[anchorMatch.b] = used;
    if (labels[used] !== roundLabel) labels[used] = 'Round Robin | Group Stage';
  });

  let next = slots.length;
  function placeStage(
    list: Omit<ScheduledMatch, 'slot' | 'court'>[],
    label: string,
    stageKey: SetupStageKey
  ) {
    let maxS = next;
    list.forEach((m) => {
      maxS = Math.max(maxS, put(m, next, label, stageKey));
    });
    next = maxS + 1;
  }

  placeStage(
    [1, 2, 3, 4].map((i) => ({ id: `QF${i}`, stage: 'QF', label: `Quarterfinal #${i}` })),
    'Quarter-finals',
    'QF'
  );
  placeStage(
    [1, 2].map((i) => ({ id: `SF${i}`, stage: 'SF', label: `Semifinal #${i}` })),
    'Semi-finals',
    'SF'
  );
  placeStage(
    [
      { id: 'F', stage: 'F', label: 'Final (1st place)' },
      { id: '3P', stage: '3P', label: 'Final (3rd place)' },
    ],
    'Final and 3rd/4th place',
    'F'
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

  // --- Tier-2 Knockout (3rd-placed teams from Groups A-D: SF -> Final & 3rd/4th) ---
  const activeTier2Seeds = isValidTier2Seeds(state.stageSchedule?.SF?.tier2Seeds)
    ? state.stageSchedule.SF.tier2Seeds!
    : createDefaultTier2Seeds();

  const sfSlotRef = sched.byId.SF1?.slot ?? Math.max(0, sched.slots.length - 2);
  const fSlotRef = sched.byId.F?.slot ?? Math.max(0, sched.slots.length - 1);
  const t2SfCustomCourts = sanitizeCourtList(state.stageSchedule?.SF?.tier2Schedule?.courts);
  const t2FCustomCourts = sanitizeCourtList(state.stageSchedule?.F?.tier2Schedule?.courts);
  const t2SfFallback = sanitizeCourtList(state.stageSchedule?.SF?.courts);
  const t2FFallback = sanitizeCourtList(state.stageSchedule?.F?.courts);

  const splitTier2Courts = (
    custom: number[],
    fallback: number[],
    defaultFirst: number,
    defaultSecond: number
  ): [number[], number[]] => {
    if (custom.length === 1) return [[custom[0]], [custom[0]]];
    if (custom.length >= 2) {
      const mid = Math.ceil(custom.length / 2);
      return [custom.slice(0, mid), custom.slice(mid)];
    }
    const c1 = fallback[2] ?? fallback[0] ?? defaultFirst;
    const c2 = fallback[3] ?? fallback[1] ?? defaultSecond;
    return [[c1], [c2]];
  };

  const [t2Sf1Courts, t2Sf2Courts] = splitTier2Courts(t2SfCustomCourts, t2SfFallback, 3, 4);
  const [t2F1Courts, t2F2Courts] = splitTier2Courts(t2FCustomCourts, t2FFallback, 3, 4);

  const tier2Matches: ScheduledMatch[] = [
    {
      id: 'T2SF1',
      stage: 'SF',
      label: 'Tier-2 Semifinal #1',
      slot: sfSlotRef,
      court: t2Sf1Courts[0],
      courts: t2Sf1Courts,
    },
    {
      id: 'T2SF2',
      stage: 'SF',
      label: 'Tier-2 Semifinal #2',
      slot: sfSlotRef,
      court: t2Sf2Courts[0],
      courts: t2Sf2Courts,
    },
    {
      id: 'T2F',
      stage: 'F',
      label: 'Tier-2 Final (1st place)',
      slot: fSlotRef,
      court: t2F1Courts[0],
      courts: t2F1Courts,
    },
    {
      id: 'T23P',
      stage: '3P',
      label: 'Tier-2 3rd/4th placing',
      slot: fSlotRef,
      court: t2F2Courts[0],
      courts: t2F2Courts,
    },
  ];

  const tier2ById = {} as Record<Tier2MatchId, ScheduledMatch>;
  tier2Matches.forEach((m) => {
    tier2ById[m.id as Tier2MatchId] = m;
  });

  const tier2Info = {} as Record<Tier2MatchId, MatchInfo>;
  const tier2Qualifiers: string[] = [];

  (['T2SF1', 'T2SF2'] as const).forEach((id) => {
    const [seedA, seedB] = activeTier2Seeds[id];
    const pa = parseTier2Seed(seedA);
    const pb = parseTier2Seed(seedB);
    const a = qualifier(pa.group, pa.rank);
    const b = qualifier(pb.group, pb.rank);
    if (a) tier2Qualifiers.push(a);
    if (b) tier2Qualifiers.push(b);
    const entry: MatchInfo = {
      a,
      b,
      res: a && b ? evalResult(state.results, id, a, b) : null,
      la: pa.label,
      lb: pb.label,
      seedA,
      seedB,
    };
    tier2Info[id] = entry;
    info[id] = entry;
  });

  const t2fa = winnerOf(tier2Info.T2SF1);
  const t2fb = winnerOf(tier2Info.T2SF2);
  tier2Info.T2F = {
    a: t2fa,
    b: t2fb,
    res: t2fa && t2fb ? evalResult(state.results, 'T2F', t2fa, t2fb) : null,
    la: 'Winner of Tier-2 Semifinal #1',
    lb: 'Winner of Tier-2 Semifinal #2',
  };
  info.T2F = tier2Info.T2F;

  const t2ta = loserOf(tier2Info.T2SF1);
  const t2tb = loserOf(tier2Info.T2SF2);
  tier2Info.T23P = {
    a: t2ta,
    b: t2tb,
    res: t2ta && t2tb ? evalResult(state.results, 'T23P', t2ta, t2tb) : null,
    la: 'Loser of Tier-2 Semifinal #1',
    lb: 'Loser of Tier-2 Semifinal #2',
  };
  info.T23P = tier2Info.T23P;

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
    tier2: {
      seeds: activeTier2Seeds,
      qualifiers: tier2Qualifiers,
      matches: tier2Matches,
      byId: tier2ById,
      info: tier2Info,
      podium: {
        first: winnerOf(tier2Info.T2F),
        second: loserOf(tier2Info.T2F),
        third: winnerOf(tier2Info.T23P),
        fourth: loserOf(tier2Info.T23P),
      },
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

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function formatStageDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return `${SHORT_DAYS[dt.getDay()]}, ${d} ${SHORT_MONTHS[dt.getMonth()]} ${y}`;
}

export function resolveSlotSchedule(
  sched: ScheduleData,
  settings: ScheduleSettings,
  stageSchedule: StageScheduleMap,
  slotIndex: number
): {
  stageKey: SetupStageKey;
  badge: string;
  title: string;
  sessionIndex: number;
  sessionCount: number;
  time: string;
  date: string;
  dateLabel: string;
  venue: string;
  courts: number[];
  availableCourts: number;
} {
  const stageKey = getSlotStageKey(sched, slotIndex);
  let stageFirstSlot = slotIndex;
  let sessionCount = 0;
  let sessionIndex = 0;
  for (let i = 0; i < sched.slots.length; i++) {
    if (getSlotStageKey(sched, i) === stageKey) {
      if (sessionCount === 0) stageFirstSlot = i;
      if (i === slotIndex) sessionIndex = sessionCount;
      sessionCount++;
    }
  }
  const offset = Math.max(0, slotIndex - stageFirstSlot);
  const cfg = stageSchedule[stageKey];
  const time = cfg?.time
    ? formatTime(cfg.time, settings.len, offset)
    : formatTime(settings.start, settings.len, slotIndex);
  const date = cfg?.date ?? '';
  const venue = cfg?.venue?.trim() ?? '';
  const courts = cfg?.courts ? sanitizeCourtList(cfg.courts) : [];
  const availableCourts = courts.length > 0 ? courts.length : settings.courts;
  const meta = STAGE_LABELS[stageKey];
  return {
    stageKey,
    badge: meta.badge,
    title: meta.title,
    sessionIndex,
    sessionCount,
    time,
    date,
    dateLabel: formatStageDate(date),
    venue,
    courts,
    availableCourts,
  };
}

export function resolveTier2StageMeta(
  sched: ScheduleData,
  settings: ScheduleSettings,
  stageSchedule: StageScheduleMap,
  stageKey: 'SF' | 'F'
): {
  date: string;
  dateLabel: string;
  time: string;
  venue: string;
  courts: number[];
  hasCustom: boolean;
} {
  const slotRef =
    stageKey === 'SF'
      ? sched.byId.SF1?.slot ?? Math.max(0, sched.slots.length - 2)
      : sched.byId.F?.slot ?? Math.max(0, sched.slots.length - 1);
  const baseMeta = resolveSlotSchedule(sched, settings, stageSchedule, slotRef);
  const custom = stageSchedule[stageKey]?.tier2Schedule;
  const date = custom?.date || baseMeta.date;
  const time = custom?.time || baseMeta.time;
  const venue = custom?.venue?.trim() ? custom.venue.trim() : baseMeta.venue;
  const customCourts = custom?.courts ? sanitizeCourtList(custom.courts) : [];
  const fallbackCourts =
    baseMeta.courts.length >= 4
      ? [baseMeta.courts[2], baseMeta.courts[3]]
      : baseMeta.courts.length >= 2
        ? [baseMeta.courts[0], baseMeta.courts[1]]
        : [3, 4];
  const courts = customCourts.length > 0 ? customCourts : fallbackCourts;
  return {
    date,
    dateLabel: formatStageDate(date),
    time,
    venue,
    courts,
    hasCustom: Boolean(custom),
  };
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
    const pairLabel = DOUBLES_PAIR_LABELS[k] ?? `Doubles ${k + 1}`;
    const a = (rawValues[k]?.[0] ?? '').trim();
    const b = (rawValues[k]?.[1] ?? '').trim();
    if (a === '' && b === '') {
      sets.push(null);
      continue;
    }
    if (a === '' || b === '') {
      return { ok: false, error: `${pairLabel} needs a score for both teams.` };
    }
    const x = parseInt(a, 10);
    const y = parseInt(b, 10);
    if (Number.isNaN(x) || Number.isNaN(y) || x < 0 || y < 0 || String(x) !== a || String(y) !== b) {
      return { ok: false, error: `${pairLabel} has a score that is not a valid number.` };
    }
    if (x === y) {
      return { ok: false, error: `${pairLabel} cannot end in a tie.` };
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
