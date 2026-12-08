/**
 * Security Rules Verification Spec for TENIS | MSKPPM 2026
 * Documents the 12 "Dirty Dozen" test assertions enforced by firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
}

const VALID_TOURNAMENT_BASE = {
  name: 'TENIS | MSKPPM 2026',
  teams: Array.from({ length: 14 }, (_, i) => ({ id: `t${i + 1}`, name: `TEAM ${i + 1}` })),
  groups: {
    A: ['t1', 't8', 't9', 't14'],
    B: ['t2', 't7', 't10', 't13'],
    C: ['t3', 't6', 't11'],
    D: ['t4', 't5', 't12'],
  },
  settings: { courts: 9, start: '09:00', len: 90 },
  results: {},
  qfSeeds: {
    QF1: ['A1', 'B2'],
    QF2: ['C2', 'D1'],
    QF3: ['C1', 'D2'],
    QF4: ['A2', 'B1'],
  },
  qfDraw: {
    QF1: [null, null],
    QF2: [null, null],
    QF3: [null, null],
    QF4: [null, null],
  },
  draw: {
    SF1: [null, null],
    SF2: [null, null],
  },
};

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated write to tournaments/main',
    operation: 'create',
    path: '/tournaments/main',
    auth: null,
    payload: { ...VALID_TOURNAMENT_BASE, updatedBy: 'anon' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified admin email spoofing',
    operation: 'update',
    path: '/tournaments/main',
    auth: { uid: 'spoof-uid', email: 'kingnothing5457@gmail.com', email_verified: false },
    payload: { ...VALID_TOURNAMENT_BASE, updatedBy: 'spoof-uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow / ghost field injection',
    operation: 'update',
    path: '/tournaments/main',
    auth: { uid: 'user-1', email: 'ref@example.com', email_verified: true },
    payload: { ...VALID_TOURNAMENT_BASE, updatedBy: 'user-1', isVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity spoofing via updatedBy mismatch',
    operation: 'update',
    path: '/tournaments/main',
    auth: { uid: 'user-1', email: 'ref@example.com', email_verified: true },
    payload: { ...VALID_TOURNAMENT_BASE, updatedBy: 'other-user' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Client-forged createdAt timestamp on create',
    operation: 'create',
    path: '/tournaments/main',
    auth: { uid: 'user-1', email: 'ref@example.com', email_verified: true },
    payload: { ...VALID_TOURNAMENT_BASE, updatedBy: 'user-1', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Mutation of immutable createdAt on update',
    operation: 'update',
    path: '/tournaments/main',
    auth: { uid: 'user-1', email: 'ref@example.com', email_verified: true },
    payload: { ...VALID_TOURNAMENT_BASE, updatedBy: 'user-1', createdAt: '2025-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'ID poisoning / non-canonical tournament document creation',
    operation: 'create',
    path: '/tournaments/rogue_doc_123',
    auth: { uid: 'user-1', email: 'ref@example.com', email_verified: true },
    payload: { ...VALID_TOURNAMENT_BASE, updatedBy: 'user-1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Value poisoning via oversized tournament name (> 48 chars)',
    operation: 'update',
    path: '/tournaments/main',
    auth: { uid: 'user-1', email: 'ref@example.com', email_verified: true },
    payload: { ...VALID_TOURNAMENT_BASE, name: 'X'.repeat(200), updatedBy: 'user-1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Array exhaustion via > 32 teams',
    operation: 'update',
    path: '/tournaments/main',
    auth: { uid: 'user-1', email: 'ref@example.com', email_verified: true },
    payload: {
      ...VALID_TOURNAMENT_BASE,
      teams: Array.from({ length: 50 }, (_, i) => ({ id: `t${i + 1}`, name: `T${i + 1}` })),
      updatedBy: 'user-1',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Invalid settings bounds (courts = 99)',
    operation: 'update',
    path: '/tournaments/main',
    auth: { uid: 'user-1', email: 'ref@example.com', email_verified: true },
    payload: {
      ...VALID_TOURNAMENT_BASE,
      settings: { courts: 99, start: '99:99', len: 999 },
      updatedBy: 'user-1',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Self-assigned admin privilege escalation',
    operation: 'create',
    path: '/admins/user-1',
    auth: { uid: 'user-1', email: 'ref@example.com', email_verified: true },
    payload: { role: 'admin', grantedBy: 'user-1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Collection scraping via list on tournaments',
    operation: 'list',
    path: '/tournaments',
    auth: { uid: 'user-1', email: 'ref@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
