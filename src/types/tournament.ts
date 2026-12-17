export type GroupLetter = 'A' | 'B' | 'C' | 'D';

export type TabId = 'schedule' | 'standings' | 'bracket' | 'teams' | 'setup';

export type StageId = 'G' | 'QF' | 'SF' | 'F' | 'done';

export type SetupStageKey = 'G1' | 'G2' | 'G3' | 'QF' | 'SF' | 'F';

export type MatchStage = 'G' | 'QF' | 'SF' | 'F' | '3P';

export type SlotKey = 'SF1.0' | 'SF1.1' | 'SF2.0' | 'SF2.1';

export type QFSlotKey =
  | 'QF1.0'
  | 'QF1.1'
  | 'QF2.0'
  | 'QF2.1'
  | 'QF3.0'
  | 'QF3.1'
  | 'QF4.0'
  | 'QF4.1';

export type BracketSlotKey = QFSlotKey | SlotKey;

export type QFSeedCode = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2' | 'D1' | 'D2';

export interface QuarterFinalSeedDraw {
  QF1: [QFSeedCode, QFSeedCode];
  QF2: [QFSeedCode, QFSeedCode];
  QF3: [QFSeedCode, QFSeedCode];
  QF4: [QFSeedCode, QFSeedCode];
}

export interface Team {
  id: string;
  name: string;
}

export type GroupsMap = Record<GroupLetter, string[]>;

export interface ScheduleSettings {
  courts: number;
  start: string;
  len: number;
}

export interface StageScheduleConfig {
  date: string;
  time: string;
  venue: string;
  courts: number[];
  matchCourts?: Record<string, number[]>;
}

export type StageScheduleMap = Record<SetupStageKey, StageScheduleConfig>;

export type PairScore = [number, number] | null;

export interface MatchResult {
  a: string;
  b: string;
  sets: PairScore[];
}

export interface QuarterFinalDraw {
  QF1: [string | null, string | null];
  QF2: [string | null, string | null];
  QF3: [string | null, string | null];
  QF4: [string | null, string | null];
}

export interface SemiFinalDraw {
  SF1: [string | null, string | null];
  SF2: [string | null, string | null];
}

export interface TournamentState {
  name: string;
  teams: Team[];
  groups: GroupsMap;
  settings: ScheduleSettings;
  stageSchedule: StageScheduleMap;
  results: Record<string, MatchResult>;
  groupSchedule: Record<string, string>;
  qfSeeds: QuarterFinalSeedDraw;
  qfDraw: QuarterFinalDraw;
  draw: SemiFinalDraw;
}

export interface MatchEval {
  sa: number;
  sb: number;
  ga: number;
  gb: number;
  winner: 'a' | 'b';
  sets: PairScore[];
}

export interface ScheduledMatch {
  id: string;
  stage: MatchStage;
  label: string;
  group?: GroupLetter;
  round?: number;
  a?: string;
  b?: string;
  slot: number;
  court: number;
  courts?: number[];
}

export interface ScheduleData {
  slots: ScheduledMatch[][];
  labels: string[];
  byId: Record<string, ScheduledMatch>;
  matches: ScheduledMatch[];
}

export interface StandingRow {
  id: string;
  seed: number;
  p: number;
  w: number;
  l: number;
  sw: number;
  sl: number;
  gw: number;
  gl: number;
}

export interface GroupStandings {
  rows: StandingRow[];
  done: number;
  total: number;
  complete: boolean;
}

export interface MatchInfo {
  a: string | null;
  b: string | null;
  res: MatchEval | null;
  la?: string;
  lb?: string;
  seedA?: QFSeedCode;
  seedB?: QFSeedCode;
}

export interface StageCounts {
  G: number;
  Gt: number;
  QF: number;
  SF: number;
  F: number;
}

export interface Podium {
  first: string | null;
  second: string | null;
  third: string | null;
  fourth: string | null;
}

export interface ComputedTournament {
  teamMap: Record<string, string>;
  sched: ScheduleData;
  standings: Record<GroupLetter, GroupStandings>;
  info: Record<string, MatchInfo>;
  qfQualifiers: string[];
  qfWinners: string[];
  counts: StageCounts;
  stage: StageId;
  gIds: string[];
  podium: Podium;
  syncedQfDraw: QuarterFinalDraw;
  syncedDraw: SemiFinalDraw;
  drawChanged: boolean;
}
