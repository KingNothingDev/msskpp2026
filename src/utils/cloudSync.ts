import {
  Timestamp,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import type {
  GroupLetter,
  MatchResult,
  PairScore,
  TournamentState,
} from '../types/tournament';
import {
  DEFAULT_TOURNAMENT_NAME,
  DOUBLES_PAIR_COUNT,
  GROUPS,
  MIN_TEAMS,
  createDefaultQfSeeds,
  createEmptyQfDraw,
  isValidQfSeeds,
  sanitizeGroupSchedule,
  sanitizeStageSchedule,
} from './tournament';

export const TOURNAMENT_DOC_PATH = 'tournaments/main';
const MAX_TEAMS = 32;
const MAX_GROUP_SIZE = 16;
const MAX_RESULTS = 128;
const MAX_GROUP_SCHEDULE = 128;

interface FirestorePair {
  a: number;
  b: number;
}

interface FirestoreMatchResult {
  a: string;
  b: string;
  pairs: (FirestorePair | null)[];
}

function sanitizeId(raw: string, fallback: string): string {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  return cleaned || fallback;
}

export function serializeStateSignature(state: TournamentState): string {
  return JSON.stringify({
    name: state.name,
    teams: state.teams,
    groups: state.groups,
    settings: state.settings,
    stageSchedule: state.stageSchedule,
    results: state.results,
    qfSeeds: state.qfSeeds,
    qfDraw: state.qfDraw,
    draw: state.draw,
    groupSchedule: state.groupSchedule ?? {},
  });
}

function toFirestoreMutableFields(state: TournamentState, uid: string) {
  const safeName = (state.name.trim() || DEFAULT_TOURNAMENT_NAME).slice(0, 48);

  const safeTeams = state.teams.slice(0, MAX_TEAMS).map((team, idx) => ({
    id: sanitizeId(team.id, `t${idx + 1}`),
    name: String(team.name || '').slice(0, 40),
  }));

  const safeGroups = {
    A: state.groups.A.slice(0, MAX_GROUP_SIZE),
    B: state.groups.B.slice(0, MAX_GROUP_SIZE),
    C: state.groups.C.slice(0, MAX_GROUP_SIZE),
    D: state.groups.D.slice(0, MAX_GROUP_SIZE),
  };

  const safeCourts = Math.max(1, Math.min(9, Math.round(Number(state.settings.courts) || 9)));
  const safeStart = /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(state.settings.start)
    ? state.settings.start
    : '09:00';
  const safeLen = Math.max(15, Math.min(240, Math.round(Number(state.settings.len) || 90)));

  const safeResults: Record<string, FirestoreMatchResult> = {};
  const resultEntries = Object.entries(state.results).slice(0, MAX_RESULTS);
  for (const [matchId, res] of resultEntries) {
    if (!res || !res.a || !res.b || !Array.isArray(res.sets)) continue;
    const pairs: (FirestorePair | null)[] = Array.from({ length: DOUBLES_PAIR_COUNT }, (_, i) => {
      const p = res.sets[i];
      if (!p || !Array.isArray(p) || p.length !== 2) return null;
      return { a: Number(p[0]) || 0, b: Number(p[1]) || 0 };
    });
    safeResults[matchId] = { a: res.a, b: res.b, pairs };
  }

  const validQfSeeds = isValidQfSeeds(state.qfSeeds) ? state.qfSeeds : createDefaultQfSeeds();
  const safeQfSeeds = {
    QF1: [String(validQfSeeds.QF1[0]), String(validQfSeeds.QF1[1])],
    QF2: [String(validQfSeeds.QF2[0]), String(validQfSeeds.QF2[1])],
    QF3: [String(validQfSeeds.QF3[0]), String(validQfSeeds.QF3[1])],
    QF4: [String(validQfSeeds.QF4[0]), String(validQfSeeds.QF4[1])],
  };
  const safeQfDraw = {
    QF1: [state.qfDraw?.QF1?.[0] ?? null, state.qfDraw?.QF1?.[1] ?? null],
    QF2: [state.qfDraw?.QF2?.[0] ?? null, state.qfDraw?.QF2?.[1] ?? null],
    QF3: [state.qfDraw?.QF3?.[0] ?? null, state.qfDraw?.QF3?.[1] ?? null],
    QF4: [state.qfDraw?.QF4?.[0] ?? null, state.qfDraw?.QF4?.[1] ?? null],
  };
  const safeDraw = {
    SF1: [state.draw?.SF1?.[0] ?? null, state.draw?.SF1?.[1] ?? null],
    SF2: [state.draw?.SF2?.[0] ?? null, state.draw?.SF2?.[1] ?? null],
  };

  const safeGroupSchedule: Record<string, string> = {};
  const cleanedSchedule = sanitizeGroupSchedule(state.groupSchedule);
  for (const [k, v] of Object.entries(cleanedSchedule).slice(0, MAX_GROUP_SCHEDULE)) {
    const cleanKey = k.slice(0, 64);
    const cleanVal = v.slice(0, 64);
    if (cleanKey && cleanVal && cleanKey !== cleanVal) {
      safeGroupSchedule[cleanKey] = cleanVal;
    }
  }

  const safeStageSchedule = sanitizeStageSchedule(state.stageSchedule);

  return {
    name: safeName,
    teams: safeTeams,
    groups: safeGroups,
    settings: { courts: safeCourts, start: safeStart, len: safeLen },
    stageSchedule: safeStageSchedule,
    results: safeResults,
    qfSeeds: safeQfSeeds,
    qfDraw: safeQfDraw,
    draw: safeDraw,
    groupSchedule: safeGroupSchedule,
    updatedBy: uid,
  };
}

export function fromFirestoreTournament(
  data: Record<string, unknown>
): { state: TournamentState; createdAt: Timestamp | null } | null {
  if (!data || !Array.isArray(data.teams) || data.teams.length < MIN_TEAMS) return null;

  const rawGroups = data.groups as Partial<Record<GroupLetter, unknown>> | undefined;
  if (!rawGroups || !GROUPS.every((L) => Array.isArray(rawGroups[L]))) return null;

  const rawSettings = data.settings as
    | { courts?: unknown; start?: unknown; len?: unknown }
    | undefined;
  if (!rawSettings) return null;

  const teams = (data.teams as { id?: unknown; name?: unknown }[]).map((t, i) => ({
    id: typeof t?.id === 'string' && t.id ? t.id : `t${i + 1}`,
    name: typeof t?.name === 'string' ? t.name : `Team ${i + 1}`,
  }));

  const groups = {
    A: (rawGroups.A as string[]).slice(),
    B: (rawGroups.B as string[]).slice(),
    C: (rawGroups.C as string[]).slice(),
    D: (rawGroups.D as string[]).slice(),
  };

  const results: Record<string, MatchResult> = {};
  const rawResults = (data.results ?? {}) as Record<string, FirestoreMatchResult>;
  for (const [matchId, r] of Object.entries(rawResults)) {
    if (!r || typeof r.a !== 'string' || typeof r.b !== 'string' || !Array.isArray(r.pairs)) {
      continue;
    }
    const sets: PairScore[] = Array.from({ length: DOUBLES_PAIR_COUNT }, (_, i) => {
      const p = r.pairs[i];
      if (!p || typeof p.a !== 'number' || typeof p.b !== 'number') return null;
      return [p.a, p.b];
    });
    results[matchId] = { a: r.a, b: r.b, sets };
  }

  const rawQfDraw = data.qfDraw as Partial<TournamentState['qfDraw']> | undefined;
  const qfDraw =
    rawQfDraw &&
    Array.isArray(rawQfDraw.QF1) &&
    Array.isArray(rawQfDraw.QF2) &&
    Array.isArray(rawQfDraw.QF3) &&
    Array.isArray(rawQfDraw.QF4)
      ? {
          QF1: [rawQfDraw.QF1[0] ?? null, rawQfDraw.QF1[1] ?? null] as [string | null, string | null],
          QF2: [rawQfDraw.QF2[0] ?? null, rawQfDraw.QF2[1] ?? null] as [string | null, string | null],
          QF3: [rawQfDraw.QF3[0] ?? null, rawQfDraw.QF3[1] ?? null] as [string | null, string | null],
          QF4: [rawQfDraw.QF4[0] ?? null, rawQfDraw.QF4[1] ?? null] as [string | null, string | null],
        }
      : createEmptyQfDraw();

  const rawDraw = data.draw as Partial<TournamentState['draw']> | undefined;
  const draw: TournamentState['draw'] =
    rawDraw && Array.isArray(rawDraw.SF1) && Array.isArray(rawDraw.SF2)
      ? {
          SF1: [rawDraw.SF1[0] ?? null, rawDraw.SF1[1] ?? null],
          SF2: [rawDraw.SF2[0] ?? null, rawDraw.SF2[1] ?? null],
        }
      : { SF1: [null, null], SF2: [null, null] };

  const createdAt = data.createdAt instanceof Timestamp ? data.createdAt : null;

  return {
    state: {
      name:
        typeof data.name === 'string' && data.name.trim()
          ? data.name
          : DEFAULT_TOURNAMENT_NAME,
      teams,
      groups,
      settings: {
        courts: Number(rawSettings.courts) || 9,
        start: typeof rawSettings.start === 'string' ? rawSettings.start : '09:00',
        len: Number(rawSettings.len) || 90,
      },
      stageSchedule: sanitizeStageSchedule(data.stageSchedule),
      results,
      qfSeeds: isValidQfSeeds(data.qfSeeds) ? data.qfSeeds : createDefaultQfSeeds(),
      qfDraw,
      draw,
      groupSchedule: sanitizeGroupSchedule(data.groupSchedule),
    },
    createdAt,
  };
}

export function subscribeToTournament(
  onData: (state: TournamentState, createdAt: Timestamp | null) => void,
  onEmpty: () => void,
  onSyncError: (err: Error) => void
): Unsubscribe {
  const ref = doc(db, 'tournaments', 'main');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.metadata.hasPendingWrites) return;
      if (!snap.exists()) {
        onEmpty();
        return;
      }
      const parsed = fromFirestoreTournament(snap.data() as Record<string, unknown>);
      if (parsed) {
        onData(parsed.state, parsed.createdAt);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, TOURNAMENT_DOC_PATH);
      } catch (wrapped) {
        onSyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveTournamentToCloud(
  state: TournamentState,
  uid: string,
  remoteExists: boolean,
  existingCreatedAt: Timestamp | null
): Promise<void> {
  const ref = doc(db, 'tournaments', 'main');
  const fields = toFirestoreMutableFields(state, uid);

  const logWriteDiagnostics = () => {
    console.error(
      'Firestore Write Payload Diagnostics:',
      JSON.stringify({
        remoteExists,
        hasExistingCreatedAt: Boolean(existingCreatedAt),
        keys: Object.keys(fields),
        nameLen: fields.name.length,
        teamsCount: fields.teams.length,
        firstTeam: fields.teams[0],
        groupSizes: {
          A: fields.groups.A.length,
          B: fields.groups.B.length,
          C: fields.groups.C.length,
          D: fields.groups.D.length,
        },
        settings: fields.settings,
        stageSchedule: fields.stageSchedule,
        qfSeeds: fields.qfSeeds,
        qfDraw: fields.qfDraw,
        draw: fields.draw,
        resultsCount: Object.keys(fields.results).length,
        groupScheduleCount: Object.keys(fields.groupSchedule).length,
        updatedByMatchesUid: fields.updatedBy === uid,
      })
    );
  };

  if (remoteExists) {
    try {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
      return;
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code !== 'not-found') {
        logWriteDiagnostics();
        handleFirestoreError(error, OperationType.UPDATE, TOURNAMENT_DOC_PATH);
      }
    }
  }

  try {
    await setDoc(ref, {
      ...fields,
      createdAt: existingCreatedAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    logWriteDiagnostics();
    handleFirestoreError(
      error,
      remoteExists || existingCreatedAt ? OperationType.UPDATE : OperationType.CREATE,
      TOURNAMENT_DOC_PATH
    );
  }
}
