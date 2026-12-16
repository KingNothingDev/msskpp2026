import type { PairScore, TournamentState } from '../types/tournament';
import {
  DEFAULT_TOURNAMENT_NAME,
  DOUBLES_PAIR_COUNT,
  GROUPS,
  MIN_TEAMS,
  computeTournament,
  createDefaultQfSeeds,
  createDefaultState,
  createEmptyQfDraw,
  isValidQfSeeds,
  sanitizeGroupSchedule,
  sanitizeStageSchedule,
} from './tournament';

export const DEMO_LS_KEY = 'baseline-open-demo-v1';

const PRO_SET_POOL: [number, number][] = [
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

function createSeededRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function deterministicFivePairSets(rand: () => number): PairScore[] {
  const pairs: PairScore[] = [];
  for (let i = 0; i < DOUBLES_PAIR_COUNT; i++) {
    const score = PRO_SET_POOL[Math.floor(rand() * PRO_SET_POOL.length)];
    const aWins = rand() < 0.5;
    pairs.push(aWins ? [score[0], score[1]] : [score[1], score[0]]);
  }
  return pairs;
}

export function createBuiltInDemoState(): TournamentState {
  const rand = createSeededRng(20260508);
  let state = createDefaultState();

  // Fill Group stage
  let computed = computeTournament(state);
  computed.gIds.forEach((id) => {
    const m = computed.info[id];
    if (m?.a && m?.b) {
      state.results[id] = { a: m.a, b: m.b, sets: deterministicFivePairSets(rand) };
    }
  });

  // Fill Quarter-finals
  computed = computeTournament(state);
  state = { ...state, qfDraw: computed.syncedQfDraw, draw: computed.syncedDraw };
  (['QF1', 'QF2', 'QF3', 'QF4'] as const).forEach((id) => {
    const m = computed.info[id];
    if (m?.a && m?.b) {
      state.results[id] = { a: m.a, b: m.b, sets: deterministicFivePairSets(rand) };
    }
  });

  // Fill Semi-finals
  computed = computeTournament(state);
  state = { ...state, qfDraw: computed.syncedQfDraw, draw: computed.syncedDraw };
  (['SF1', 'SF2'] as const).forEach((id) => {
    const m = computed.info[id];
    if (m?.a && m?.b) {
      state.results[id] = { a: m.a, b: m.b, sets: deterministicFivePairSets(rand) };
    }
  });

  // Fill Finals & 3rd place
  computed = computeTournament(state);
  state = { ...state, qfDraw: computed.syncedQfDraw, draw: computed.syncedDraw };
  (['F', '3P'] as const).forEach((id) => {
    const m = computed.info[id];
    if (m?.a && m?.b) {
      state.results[id] = { a: m.a, b: m.b, sets: deterministicFivePairSets(rand) };
    }
  });

  return state;
}

function parseTournamentSnapshot(raw: string | null): TournamentState | null {
  if (!raw) return null;
  try {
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
        name: s.name ?? DEFAULT_TOURNAMENT_NAME,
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
  } catch {
    return null;
  }
  return null;
}

export function hasSavedDemoDataset(): boolean {
  try {
    return parseTournamentSnapshot(localStorage.getItem(DEMO_LS_KEY)) !== null;
  } catch {
    return false;
  }
}

export function saveDemoDataset(state: TournamentState): boolean {
  try {
    localStorage.setItem(DEMO_LS_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadDemoDataset(): { state: TournamentState; isCustom: boolean } {
  try {
    const saved = parseTournamentSnapshot(localStorage.getItem(DEMO_LS_KEY));
    if (saved) {
      return { state: saved, isCustom: true };
    }
  } catch {
    // Fall back to built-in demo dataset
  }
  return { state: createBuiltInDemoState(), isCustom: false };
}

export function exportDemoJson(state: TournamentState): void {
  const slug =
    (state.name || 'baseline-open')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'baseline-open';
  const payload = JSON.stringify(state, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}-demo-dataset.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
