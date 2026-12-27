import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type { Timestamp } from 'firebase/firestore';
import { Calendar, GitBranch, SlidersHorizontal, Trophy, Users } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { BracketView } from './components/BracketView';
import { Header } from './components/Header';
import { ScheduleView } from './components/ScheduleView';
import { ScoreDialog } from './components/ScoreDialog';
import { SetupView } from './components/SetupView';
import { StandingsView } from './components/StandingsView';
import { TeamsView } from './components/TeamsView';
import { Tier2BracketView } from './components/Tier2BracketView';
import { UnlockDialog } from './components/UnlockDialog';
import { auth } from './firebase';
import {
  saveTournamentToCloud,
  serializeStateSignature,
  subscribeToTournament,
} from './utils/cloudSync';
import type {
  BracketSlotKey,
  GroupLetter,
  PairScore,
  QFSlotKey,
  QuarterFinalDraw,
  ScheduleSettings,
  SemiFinalDraw,
  SetupStageKey,
  SlotKey,
  StageScheduleConfig,
  StageScheduleMap,
  TabId,
  Tier2MatchId,
  Tier2SlotKey,
  Tier2StageSchedule,
  TournamentState,
} from './types/tournament';
import {
  DEFAULT_TOURNAMENT_NAME,
  MIN_TEAMS,
  SLOTS,
  TABS,
  THEME_KEY,
  computeTournament,
  createDefaultQfSeeds,
  createDefaultTier2Seeds,
  createEmptyQfDraw,
  dealGroups,
  generateSampleSets,
  getSlotValue,
  loadState,
  moveOrSwapGroupTeam,
  nextTeamId,
  removeTeamFromGroups,
  resolveSlotSchedule,
  resolveTier2StageMeta,
  saveState,
  setSlotValue,
  shuffle,
  shuffleQuarterFinalsSeeds,
  shuffleSemiFinalsDraw,
  shuffleTier2Seeds,
  smallestGroup,
  swapGroupScheduleMatches,
  swapQfSeedSlots,
  swapTier2SeedSlots,
} from './utils/tournament';

type ArmedKey = 'reset' | 'deal' | 'rand' | null;

const DISABLED_TABS: TabId[] = ['bracket', 'bracket-tier2'];

function getTabFromHash(): TabId {
  const hash = window.location.hash.replace('#', '') as TabId;
  return TABS.includes(hash) && !DISABLED_TABS.includes(hash) ? hash : 'schedule';
}

function getInitialDark(): boolean {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'dark') return true;
    if (stored === 'light') return false;
  } catch {
    // Ignore storage access errors
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

const TAB_ITEMS: {
  id: TabId;
  label: string;
  mobileLabel?: string;
  Icon: typeof Calendar;
  disabled?: boolean;
}[] = [
  { id: 'schedule', label: 'Schedule', Icon: Calendar },
  { id: 'standings', label: 'Standings', Icon: Trophy },
  { id: 'bracket', label: 'Bracket', Icon: GitBranch, disabled: true },
  {
    id: 'bracket-tier2',
    label: 'Bracket (Tier-2)',
    mobileLabel: 'Tier-2',
    Icon: GitBranch,
    disabled: true,
  },
  { id: 'teams', label: 'Teams', Icon: Users },
  { id: 'setup', label: 'Setup', Icon: SlidersHorizontal },
];

export default function App() {
  const [state, setState] = useState<TournamentState>(() => loadState());
  const [tab, setTab] = useState<TabId>(() => getTabFromHash());
  const [isDark, setIsDark] = useState<boolean>(() => getInitialDark());
  const [user, setUser] = useState<User | null>(null);
  const [cloudReady, setCloudReady] = useState<boolean>(false);
  const [isLocked, setIsLocked] = useState<boolean>(true);
  const [showUnlockDialog, setShowUnlockDialog] = useState<boolean>(false);
  const [armed, setArmed] = useState<ArmedKey>(null);
  const [selectedSlot, setSelectedSlot] = useState<{ id: string; from: BracketSlotKey } | null>(
    null
  );
  const [dialogMatchId, setDialogMatchId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const armedTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const inFlightSavesRef = useRef<number>(0);
  const remoteCreatedAtRef = useRef<Timestamp | null>(null);
  const remoteExistsRef = useRef<boolean>(false);
  const lastSyncedSigRef = useRef<string | null>(null);

  const computed = useMemo(() => computeTournament(state), [state]);

  const flushCloudSave = useCallback((nextState: TournamentState, uid: string) => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const sig = serializeStateSignature(nextState);
    lastSyncedSigRef.current = sig;
    inFlightSavesRef.current += 1;
    void saveTournamentToCloud(
      nextState,
      uid,
      remoteExistsRef.current,
      remoteCreatedAtRef.current
    )
      .then(() => {
        remoteExistsRef.current = true;
      })
      .catch((err) => {
        if (lastSyncedSigRef.current === sig) {
          lastSyncedSigRef.current = null;
        }
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('Quota exceeded')) {
          setToastMsg('Daily cloud sync quota reached. Changes saved locally.');
        } else {
          setToastMsg('Cloud sync failed. Please try again.');
        }
      })
      .finally(() => {
        inFlightSavesRef.current = Math.max(0, inFlightSavesRef.current - 1);
      });
  }, []);

  // Track Firebase Auth user state
  useEffect(() => {
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
    });
  }, []);

  // Subscribe to real-time tournament updates from Firestore across all devices
  useEffect(() => {
    const unsubscribe = subscribeToTournament(
      (remoteState, createdAt) => {
        remoteExistsRef.current = true;
        if (createdAt) {
          remoteCreatedAtRef.current = createdAt;
        }
        setCloudReady(true);
        // Never overwrite in-progress local edits while a save is queued or in flight
        if (saveTimerRef.current !== null || inFlightSavesRef.current > 0) {
          return;
        }
        const remoteSig = serializeStateSignature(remoteState);
        lastSyncedSigRef.current = remoteSig;
        setState((prev) => (serializeStateSignature(prev) === remoteSig ? prev : remoteState));
      },
      () => {
        remoteExistsRef.current = false;
        remoteCreatedAtRef.current = null;
        setCloudReady(true);
      },
      () => {
        // Structured error already logged by handleFirestoreError
      }
    );
    return unsubscribe;
  }, []);

  // Persist local cache & keep syncedQfDraw/syncedDraw normalized in state
  useEffect(() => {
    if (computed.drawChanged) {
      setState((prev) => ({
        ...prev,
        qfDraw: computed.syncedQfDraw,
        draw: computed.syncedDraw,
      }));
      return;
    }
    saveState(state);
  }, [state, computed.drawChanged, computed.syncedQfDraw, computed.syncedDraw]);

  // Debounced cloud sync to Firestore when unlocked and signed in (avoids per-keystroke & no-op writes)
  useEffect(() => {
    if (isLocked || !cloudReady || !user || !user.emailVerified || computed.drawChanged) return;

    const currentSig = serializeStateSignature(state);
    if (remoteExistsRef.current && currentSig === lastSyncedSigRef.current) return;

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const uid = user.uid;
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      flushCloudSave(state, uid);
    }, 1000);

    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [state, isLocked, cloudReady, user, computed.drawChanged, flushCloudSave]);

  // Keep document title synchronized with tournament name
  useEffect(() => {
    document.title = state.name.trim() || DEFAULT_TOURNAMENT_NAME;
  }, [state.name]);

  // Apply light/dark root class
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Sync active tab with URL hash
  useEffect(() => {
    const onHashChange = () => {
      setTab(getTabFromHash());
      setSelectedSlot(null);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (armedTimerRef.current) window.clearTimeout(armedTimerRef.current);
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2600);
  }, []);

  const askConfirm = useCallback(
    (key: Exclude<ArmedKey, null>, needsConfirm: boolean, action: () => void) => {
      if (!needsConfirm) {
        setArmed(null);
        action();
        return;
      }
      if (armed === key) {
        if (armedTimerRef.current) window.clearTimeout(armedTimerRef.current);
        setArmed(null);
        action();
        return;
      }
      setArmed(key);
      if (armedTimerRef.current) window.clearTimeout(armedTimerRef.current);
      armedTimerRef.current = window.setTimeout(() => {
        setArmed((cur) => (cur === key ? null : cur));
      }, 4000);
    },
    [armed]
  );

  const hasScores = Object.keys(state.results).length > 0;

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  const handleSelectTab = (nextTab: TabId) => {
    if (DISABLED_TABS.includes(nextTab)) return;
    window.location.hash = nextTab;
    setTab(nextTab);
    setSelectedSlot(null);
  };

  const handleToggleLock = () => {
    if (isLocked) {
      setShowUnlockDialog(true);
      return;
    }
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (cloudReady && user?.emailVerified) {
      const currentSig = serializeStateSignature(state);
      if (!remoteExistsRef.current || currentSig !== lastSyncedSigRef.current) {
        flushCloudSave(state, user.uid);
      }
    }
    setIsLocked(true);
    setArmed(null);
    setSelectedSlot(null);
    setDialogMatchId(null);
    showToast('Locked (view-only mode).');
  };

  const handleUnlockSuccess = (signedInUser: User) => {
    setUser(signedInUser);
    setIsLocked(false);
    setShowUnlockDialog(false);
    showToast('Unlocked · syncing to all devices.');
  };

  const handleOpenScore = (matchId: string) => {
    if (isLocked) return;
    setDialogMatchId(matchId);
  };

  const handleNameChange = (name: string) => {
    if (isLocked) return;
    setState((prev) => ({ ...prev, name }));
  };

  const handleUpdateSettings = (patch: Partial<ScheduleSettings>) => {
    if (isLocked) return;
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleCommitStage = (
    stage: SetupStageKey,
    config: StageScheduleConfig,
    title: string
  ) => {
    if (isLocked) return;
    const nextSettings =
      stage === 'G1' && config.time && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(config.time)
        ? { ...state.settings, start: config.time }
        : state.settings;
    const nextState: TournamentState = {
      ...state,
      settings: nextSettings,
      stageSchedule: {
        ...state.stageSchedule,
        [stage]: config,
      },
    };
    setState(nextState);
    saveState(nextState);
    if (cloudReady && user?.emailVerified) {
      flushCloudSave(nextState, user.uid);
    }
    showToast(`Updated ${title} in Schedule.`);
  };

  const handleCommitAllStages = (
    nextStageSchedule: StageScheduleMap,
    navigateToSchedule: boolean
  ) => {
    if (isLocked) return;
    const g1Time = nextStageSchedule.G1.time;
    const nextSettings =
      g1Time && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(g1Time)
        ? { ...state.settings, start: g1Time }
        : state.settings;
    const nextState: TournamentState = {
      ...state,
      settings: nextSettings,
      stageSchedule: nextStageSchedule,
    };
    setState(nextState);
    saveState(nextState);
    if (cloudReady && user?.emailVerified) {
      flushCloudSave(nextState, user.uid);
    }
    showToast('Schedule information updated.');
    if (navigateToSchedule) {
      handleSelectTab('schedule');
    }
  };

  const handleRenameTeam = (id: string, name: string) => {
    if (isLocked) return;
    setState((prev) => ({
      ...prev,
      teams: prev.teams.map((t) => (t.id === id ? { ...t, name } : t)),
    }));
  };

  const handleAddTeam = (rawName: string) => {
    if (isLocked) return;
    if (state.teams.length >= 32) {
      showToast('Maximum of 32 teams reached.');
      return;
    }
    const id = nextTeamId(state.teams);
    const name = rawName.trim() || `Team ${state.teams.length + 1}`;
    const targetGroup = smallestGroup(state.groups);

    setState((prev) => ({
      ...prev,
      teams: [...prev.teams, { id, name }],
      groups: {
        ...prev.groups,
        [targetGroup]: [...prev.groups[targetGroup], id],
      },
      groupSchedule: {},
    }));
    showToast(`Added ${name} to Group ${targetGroup}.`);
  };

  const handleRemoveTeam = (id: string) => {
    if (isLocked || state.teams.length <= MIN_TEAMS) return;
    const removedName = computed.teamMap[id] || 'Team';

    setState((prev) => {
      const nextTeams = prev.teams.filter((t) => t.id !== id);
      const nextGroups = removeTeamFromGroups(prev.groups, id);
      const nextResults: typeof prev.results = {};
      Object.entries(prev.results).forEach(([matchId, res]) => {
        if (res.a !== id && res.b !== id) {
          nextResults[matchId] = res;
        }
      });
      const nextQfDraw: QuarterFinalDraw = {
        QF1: [
          prev.qfDraw.QF1[0] === id ? null : prev.qfDraw.QF1[0],
          prev.qfDraw.QF1[1] === id ? null : prev.qfDraw.QF1[1],
        ],
        QF2: [
          prev.qfDraw.QF2[0] === id ? null : prev.qfDraw.QF2[0],
          prev.qfDraw.QF2[1] === id ? null : prev.qfDraw.QF2[1],
        ],
        QF3: [
          prev.qfDraw.QF3[0] === id ? null : prev.qfDraw.QF3[0],
          prev.qfDraw.QF3[1] === id ? null : prev.qfDraw.QF3[1],
        ],
        QF4: [
          prev.qfDraw.QF4[0] === id ? null : prev.qfDraw.QF4[0],
          prev.qfDraw.QF4[1] === id ? null : prev.qfDraw.QF4[1],
        ],
      };
      const nextDraw: SemiFinalDraw = {
        SF1: [
          prev.draw.SF1[0] === id ? null : prev.draw.SF1[0],
          prev.draw.SF1[1] === id ? null : prev.draw.SF1[1],
        ],
        SF2: [
          prev.draw.SF2[0] === id ? null : prev.draw.SF2[0],
          prev.draw.SF2[1] === id ? null : prev.draw.SF2[1],
        ],
      };

      return {
        ...prev,
        teams: nextTeams,
        groups: nextGroups,
        results: nextResults,
        qfDraw: nextQfDraw,
        draw: nextDraw,
        groupSchedule: {},
      };
    });
    setSelectedSlot((cur) => (cur?.id === id ? null : cur));
    showToast(`Removed ${removedName}.`);
  };

  const handleMoveGroupTeam = (
    teamId: string,
    targetGroup: GroupLetter,
    targetTeamId?: string
  ) => {
    if (isLocked) return;
    const res = moveOrSwapGroupTeam(state.groups, teamId, targetGroup, targetTeamId);
    if (!res.ok) {
      if (res.reason) showToast(res.reason);
      return;
    }

    setState((prev) => ({
      ...prev,
      groups: res.groups,
      groupSchedule: {},
    }));

    const teamName = computed.teamMap[teamId] || 'Team';
    if (res.action === 'swapped' && targetTeamId) {
      const otherName = computed.teamMap[targetTeamId] || 'Team';
      showToast(`Swapped ${teamName} and ${otherName}.`);
    } else if (res.action === 'moved') {
      showToast(`Moved ${teamName} to Group ${targetGroup}.`);
    }
  };

  const handleSwapGroupSchedule = (fromMatchId: string, toMatchId: string) => {
    if (isLocked) return;
    const res = swapGroupScheduleMatches(
      state.groups,
      state.groupSchedule,
      fromMatchId,
      toMatchId
    );
    if (!res.ok) {
      if (res.reason) showToast(res.reason);
      return;
    }
    setState((prev) => ({
      ...prev,
      groupSchedule: res.groupSchedule,
    }));
    showToast(`Rescheduled Group ${res.group} matches.`);
  };

  const handleUpdateMatchCourts = (
    stageKey: SetupStageKey,
    matchId: string,
    nextCourts: number[]
  ) => {
    if (isLocked) return;
    const cleanCourts = Array.from(
      new Set(nextCourts.filter((n) => Number.isInteger(n) && n >= 1 && n <= 9))
    ).sort((a, b) => a - b);
    if (cleanCourts.length === 0) {
      showToast('Each match must have at least one court.');
      return;
    }

    setState((prev) => {
      const stageCfg = prev.stageSchedule[stageKey];
      const nextMatchCourts = {
        ...(stageCfg.matchCourts ?? {}),
        [matchId]: cleanCourts,
      };
      return {
        ...prev,
        stageSchedule: {
          ...prev.stageSchedule,
          [stageKey]: {
            ...stageCfg,
            matchCourts: nextMatchCourts,
          },
        },
      };
    });
  };

  const handleResetScores = () => {
    if (isLocked) return;
    askConfirm('reset', hasScores, () => {
      setState((prev) => ({
        ...prev,
        results: {},
        qfDraw: createEmptyQfDraw(),
        draw: { SF1: [null, null], SF2: [null, null] },
      }));
      setSelectedSlot(null);
      showToast('Scores cleared.');
    });
  };

  const handleDealGroups = () => {
    if (isLocked) return;
    askConfirm('deal', hasScores, () => {
      setState((prev) => ({
        ...prev,
        groups: dealGroups(prev.teams.map((t) => t.id)),
        results: {},
        qfDraw: createEmptyQfDraw(),
        draw: { SF1: [null, null], SF2: [null, null] },
        groupSchedule: {},
      }));
      setSelectedSlot(null);
      showToast('Groups dealt by seed.');
    });
  };

  const handleRandomGroups = () => {
    if (isLocked) return;
    askConfirm('rand', hasScores, () => {
      setState((prev) => ({
        ...prev,
        groups: dealGroups(shuffle(prev.teams.map((t) => t.id))),
        results: {},
        qfDraw: createEmptyQfDraw(),
        draw: { SF1: [null, null], SF2: [null, null] },
        groupSchedule: {},
      }));
      setSelectedSlot(null);
      showToast('Groups drawn at random.');
    });
  };

  const fillTier2NextRound = (): boolean => {
    const t2Info = computed.tier2.info;
    const t2SfIds = (['T2SF1', 'T2SF2'] as const).filter(
      (id) => t2Info[id].a && t2Info[id].b && !t2Info[id].res
    );
    const t2FinalIds = (['T2F', 'T23P'] as const).filter(
      (id) => t2Info[id].a && t2Info[id].b && !t2Info[id].res
    );
    const targetIds = t2SfIds.length > 0 ? t2SfIds : t2FinalIds;
    if (targetIds.length === 0) return false;

    const nextResults = { ...state.results };
    targetIds.forEach((id) => {
      const mInfo = t2Info[id];
      if (mInfo.a && mInfo.b) {
        nextResults[id] = { a: mInfo.a, b: mInfo.b, sets: generateSampleSets() };
      }
    });

    setState((prev) => ({
      ...prev,
      results: nextResults,
    }));

    showToast(
      `Filled ${targetIds.length} Tier-2 match${targetIds.length > 1 ? 'es' : ''} (5 pairs · 8-game pro set).`
    );
    return true;
  };

  const handleFillTier2Stage = () => {
    if (isLocked) return;
    if (fillTier2NextRound()) return;
    const t2Info = computed.tier2.info;
    const allTier2Done = Boolean(
      t2Info.T2SF1.res && t2Info.T2SF2.res && t2Info.T2F.res && t2Info.T23P.res
    );
    showToast(
      allTier2Done
        ? 'All Tier-2 matches have been played.'
        : 'Finish round-robin group matches first so 3rd-placed teams qualify for Tier-2.'
    );
  };

  const handleFillStage = () => {
    if (isLocked) return;

    if (tab === 'bracket-tier2' && fillTier2NextRound()) {
      return;
    }

    if (computed.stage === 'done') {
      if (fillTier2NextRound()) return;
      showToast('Every match has been played.');
      return;
    }

    let workingDraw: SemiFinalDraw = computed.syncedDraw;
    let workingInfo = computed.info;

    if (
      computed.stage === 'SF' &&
      !(workingInfo.SF1.a && workingInfo.SF1.b && workingInfo.SF2.a && workingInfo.SF2.b) &&
      computed.qfWinners.length === 4
    ) {
      workingDraw = shuffleSemiFinalsDraw(computed.qfWinners, state.groups);
      workingInfo = computeTournament({ ...state, draw: workingDraw }).info;
    }

    const ids =
      computed.stage === 'G'
        ? computed.gIds
        : computed.stage === 'QF'
          ? ['QF1', 'QF2', 'QF3', 'QF4']
          : computed.stage === 'SF'
            ? ['SF1', 'SF2', 'T2SF1', 'T2SF2']
            : ['F', '3P', 'T2F', 'T23P'];

    const nextResults = { ...state.results };
    let filled = 0;

    ids.forEach((id) => {
      const mInfo = workingInfo[id];
      if (mInfo && mInfo.a && mInfo.b && !mInfo.res) {
        nextResults[id] = { a: mInfo.a, b: mInfo.b, sets: generateSampleSets() };
        filled++;
      }
    });

    setState((prev) => ({
      ...prev,
      draw: workingDraw,
      results: nextResults,
    }));

    showToast(
      filled
        ? `Filled ${filled} match${filled > 1 ? 'es' : ''} (5 pairs · 8-game pro set).`
        : 'Nothing to fill yet in this stage.'
    );
  };

  const handlePlaceTeam = (itemId: string, from: BracketSlotKey, to: BracketSlotKey) => {
    if (isLocked || from === to) return;
    const isQf = from.startsWith('QF') && to.startsWith('QF');
    const isSf = from.startsWith('SF') && to.startsWith('SF');
    if (!isQf && !isSf) return;

    const fromMatch = from.split('.')[0];
    const toMatch = to.split('.')[0];
    if (computed.info[fromMatch]?.res || computed.info[toMatch]?.res) {
      showToast(
        isQf
          ? 'Clear that quarter-final’s score before changing its players.'
          : 'Clear that semi-final’s score before changing its players.'
      );
      return;
    }

    if (isQf) {
      const fromKey = from as QFSlotKey;
      const toKey = to as QFSlotKey;
      setState((prev) => ({
        ...prev,
        qfSeeds: swapQfSeedSlots(prev.qfSeeds, fromKey, toKey),
      }));
      setSelectedSlot(null);
      return;
    }

    const fromKey = from as SlotKey;
    const toKey = to as SlotKey;
    let nextDraw = computed.syncedDraw;
    const currentAtTarget = getSlotValue(nextDraw, toKey);
    nextDraw = setSlotValue(
      nextDraw,
      fromKey,
      currentAtTarget && currentAtTarget !== itemId ? currentAtTarget : null
    );
    nextDraw = setSlotValue(nextDraw, toKey, itemId);
    SLOTS.forEach((slotKey) => {
      if (slotKey !== toKey && slotKey !== fromKey && getSlotValue(nextDraw, slotKey) === itemId) {
        nextDraw = setSlotValue(nextDraw, slotKey, null);
      }
    });

    setState((prev) => ({ ...prev, draw: nextDraw }));
    setSelectedSlot(null);
  };

  const handleShuffleQfDraw = () => {
    if (isLocked) return;
    if (
      computed.info.QF1.res ||
      computed.info.QF2.res ||
      computed.info.QF3.res ||
      computed.info.QF4.res
    ) {
      showToast('Clear the quarter-final scores before redrawing.');
      return;
    }
    const nextQfSeeds = shuffleQuarterFinalsSeeds();
    setState((prev) => ({ ...prev, qfSeeds: nextQfSeeds }));
    setSelectedSlot(null);
    showToast('Quarter-finals redrawn.');
  };

  const handleShuffleDraw = () => {
    if (isLocked) return;
    if (computed.qfWinners.length < 4) {
      showToast('Play all four quarter-finals first.');
      return;
    }
    if (computed.info.SF1.res || computed.info.SF2.res) {
      showToast('Clear the semi-final scores before redrawing.');
      return;
    }
    const nextDraw = shuffleSemiFinalsDraw(computed.qfWinners, state.groups);
    setState((prev) => ({ ...prev, draw: nextDraw }));
    setSelectedSlot(null);
  };

  const handleResetDraw = () => {
    if (isLocked) return;
    const sfLocked = Boolean(computed.info.SF1.res || computed.info.SF2.res);
    const qfLocked = Boolean(
      computed.info.QF1.res ||
        computed.info.QF2.res ||
        computed.info.QF3.res ||
        computed.info.QF4.res
    );

    if (sfLocked) {
      showToast('Clear the semi-final scores before resetting the draw.');
      return;
    }

    setState((prev) => ({
      ...prev,
      qfSeeds: qfLocked ? prev.qfSeeds : createDefaultQfSeeds(),
      qfDraw: qfLocked ? prev.qfDraw : createEmptyQfDraw(),
      draw: { SF1: [null, null], SF2: [null, null] },
    }));
    setSelectedSlot(null);
    showToast('Bracket order reset.');
  };

  const handlePlaceTier2Seed = (from: Tier2SlotKey, to: Tier2SlotKey) => {
    if (isLocked || from === to) return;
    const fromMatch = from.split('.')[0] as 'T2SF1' | 'T2SF2';
    const toMatch = to.split('.')[0] as 'T2SF1' | 'T2SF2';
    if (computed.tier2.info[fromMatch]?.res || computed.tier2.info[toMatch]?.res) {
      showToast('Clear that Tier-2 semi-final’s score before changing its teams.');
      return;
    }
    const nextSeeds = swapTier2SeedSlots(computed.tier2.seeds, from, to);
    setState((prev) => ({
      ...prev,
      stageSchedule: {
        ...prev.stageSchedule,
        SF: {
          ...prev.stageSchedule.SF,
          tier2Seeds: nextSeeds,
        },
      },
    }));
  };

  const handleShuffleTier2Draw = () => {
    if (isLocked) return;
    if (computed.tier2.info.T2SF1.res || computed.tier2.info.T2SF2.res) {
      showToast('Clear the Tier-2 semi-final scores before redrawing.');
      return;
    }
    const nextSeeds = shuffleTier2Seeds();
    setState((prev) => ({
      ...prev,
      stageSchedule: {
        ...prev.stageSchedule,
        SF: {
          ...prev.stageSchedule.SF,
          tier2Seeds: nextSeeds,
        },
      },
    }));
    showToast('Tier-2 semi-finals redrawn.');
  };

  const handleResetTier2Draw = () => {
    if (isLocked) return;
    if (computed.tier2.info.T2SF1.res || computed.tier2.info.T2SF2.res) {
      showToast('Clear the Tier-2 semi-final scores before resetting the draw.');
      return;
    }
    const defaultSeeds = createDefaultTier2Seeds();
    setState((prev) => ({
      ...prev,
      stageSchedule: {
        ...prev.stageSchedule,
        SF: {
          ...prev.stageSchedule.SF,
          tier2Seeds: defaultSeeds,
        },
      },
    }));
    showToast('Tier-2 bracket order reset.');
  };

  const handleUpdateTier2Schedule = (
    stageKey: 'SF' | 'F',
    nextSchedule: Tier2StageSchedule
  ) => {
    if (isLocked) return;
    setState((prev) => ({
      ...prev,
      stageSchedule: {
        ...prev.stageSchedule,
        [stageKey]: {
          ...prev.stageSchedule[stageKey],
          tier2Schedule: nextSchedule,
        },
      },
    }));
    showToast(
      stageKey === 'SF'
        ? 'Updated Tier-2 Semi-finals schedule.'
        : 'Updated Tier-2 Final & 3rd/4th schedule.'
    );
  };

  const handleSaveScore = (matchId: string, sets: PairScore[]) => {
    if (isLocked) return;
    const matchInfo = computed.info[matchId];
    if (!matchInfo || !matchInfo.a || !matchInfo.b) return;
    setState((prev) => ({
      ...prev,
      results: {
        ...prev.results,
        [matchId]: { a: matchInfo.a!, b: matchInfo.b!, sets },
      },
    }));
    setDialogMatchId(null);
    showToast('Score saved');
  };

  const handleClearScore = (matchId: string) => {
    if (isLocked) return;
    setState((prev) => {
      const nextResults = { ...prev.results };
      delete nextResults[matchId];
      return { ...prev, results: nextResults };
    });
    setDialogMatchId(null);
    showToast('Score cleared.');
  };

  const activeDialogMatch = dialogMatchId
    ? computed.sched.byId[dialogMatchId] ??
      computed.tier2.byId[dialogMatchId as Tier2MatchId] ??
      null
    : null;
  const activeDialogInfo = dialogMatchId ? computed.info[dialogMatchId] : null;

  return (
    <div className="relative isolate min-h-screen text-[var(--fg)] pt-6 pb-28 md:pb-14 px-4 sm:px-6">
      <div className="relative z-10 max-w-[1180px] mx-auto flex flex-col gap-6">
        <Header
          name={state.name}
          teamCount={state.teams.length}
          courts={state.settings.courts}
          computed={computed}
          armedReset={armed === 'reset'}
          isDark={isDark}
          isLocked={isLocked}
          onNameChange={handleNameChange}
          onFillStage={handleFillStage}
          onResetScores={handleResetScores}
          onToggleLock={handleToggleLock}
          onToggleTheme={handleToggleTheme}
        />

        {/* Desktop floating Liquid Glass segmented navigation */}
        <div className="hidden md:flex sticky top-4 z-30 justify-center pointer-events-none">
          <nav
            role="tablist"
            aria-label="Tournament sections"
            className="pointer-events-auto inline-flex items-center gap-1 p-1.5 rounded-full bg-gradient-to-br from-[#7B1A30] via-[#5E1123] to-[#430A18] dark:from-[#6B1529] dark:via-[#4F0D1D] dark:to-[#380713] backdrop-blur-2xl border border-white/22 dark:border-white/16 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_14px_34px_-8px_rgba(94,17,35,0.45)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_18px_40px_-8px_rgba(0,0,0,0.65)]"
          >
            {TAB_ITEMS.map(({ id, label, Icon, disabled }) => {
              const active = !disabled && tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  disabled={disabled}
                  aria-selected={active}
                  title={disabled ? 'Disabled' : undefined}
                  onClick={() => !disabled && handleSelectTab(id)}
                  className={`relative inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    disabled
                      ? 'text-white/40 opacity-50 cursor-not-allowed pointer-events-none'
                      : active
                        ? 'text-[#5E1123]'
                        : 'text-white/80 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="ios-desktop-tab"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 rounded-full bg-white shadow-[0_2px_10px_rgba(0,0,0,0.24)]"
                      aria-hidden="true"
                    />
                  )}
                  <Icon className="relative z-10 w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <main className="flex flex-col gap-6 min-w-0">
          {tab === 'schedule' && (
            <ScheduleView
              settings={state.settings}
              stageSchedule={state.stageSchedule}
              computed={computed}
              isLocked={isLocked}
              onUpdateSettings={handleUpdateSettings}
              onOpenScore={handleOpenScore}
              onSwapGroupSchedule={handleSwapGroupSchedule}
              onUpdateMatchCourts={handleUpdateMatchCourts}
              onOpenSetup={() => handleSelectTab('setup')}
            />
          )}

          {tab === 'standings' && <StandingsView computed={computed} groups={state.groups} />}

          {tab === 'bracket' && (
            <BracketView
              computed={computed}
              groups={state.groups}
              settings={state.settings}
              stageSchedule={state.stageSchedule}
              isLocked={isLocked}
              selectedSlot={selectedSlot}
              onSelectSlot={setSelectedSlot}
              onPlaceTeam={handlePlaceTeam}
              onShuffleQfDraw={handleShuffleQfDraw}
              onShuffleDraw={handleShuffleDraw}
              onResetDraw={handleResetDraw}
              onOpenScore={handleOpenScore}
              onToast={showToast}
            />
          )}

          {tab === 'bracket-tier2' && (
            <Tier2BracketView
              computed={computed}
              settings={state.settings}
              stageSchedule={state.stageSchedule}
              isLocked={isLocked}
              onPlaceTier2Seed={handlePlaceTier2Seed}
              onShuffleTier2Draw={handleShuffleTier2Draw}
              onResetTier2Draw={handleResetTier2Draw}
              onFillTier2Stage={handleFillTier2Stage}
              onUpdateTier2Schedule={handleUpdateTier2Schedule}
              onOpenScore={handleOpenScore}
              onToast={showToast}
            />
          )}

          {tab === 'teams' && (
            <TeamsView
              teams={state.teams}
              groups={state.groups}
              teamMap={computed.teamMap}
              armedAction={armed === 'deal' || armed === 'rand' ? armed : null}
              isLocked={isLocked}
              onRenameTeam={handleRenameTeam}
              onAddTeam={handleAddTeam}
              onRemoveTeam={handleRemoveTeam}
              onMoveGroupTeam={handleMoveGroupTeam}
              onDealGroups={handleDealGroups}
              onRandomGroups={handleRandomGroups}
            />
          )}

          {tab === 'setup' && (
            <SetupView
              settings={state.settings}
              stageSchedule={state.stageSchedule}
              computed={computed}
              isLocked={isLocked}
              onCommitStage={handleCommitStage}
              onCommitAllStages={handleCommitAllStages}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Mobile floating iOS 27 Liquid Glass bottom tab bar */}
      <nav
        role="tablist"
        aria-label="Tournament sections"
        className="md:hidden fixed bottom-4 left-3 right-3 z-40 ios-dock rounded-full p-1.5 grid grid-cols-6 gap-0.5"
      >
        {TAB_ITEMS.map(({ id, label, mobileLabel, Icon, disabled }) => {
          const active = !disabled && tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              disabled={disabled}
              aria-selected={active}
              title={disabled ? 'Disabled' : undefined}
              onClick={() => !disabled && handleSelectTab(id)}
              className={`relative flex flex-col items-center justify-center min-h-[48px] rounded-full transition-colors ${
                disabled
                  ? 'text-[var(--muted)] opacity-40 cursor-not-allowed pointer-events-none'
                  : active
                    ? 'text-[var(--court)] active:scale-95'
                    : 'text-[var(--muted)] active:scale-95'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="ios-mobile-tab"
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  className="absolute inset-0 rounded-full bg-[var(--surface-solid)] shadow-xs"
                  aria-hidden="true"
                />
              )}
              <Icon className="relative z-10 w-[18px] h-[18px]" aria-hidden="true" />
              <span className="relative z-10 text-[10px] font-semibold leading-none mt-1 truncate max-w-full px-0.5">
                {mobileLabel ?? label}
              </span>
            </button>
          );
        })}
      </nav>

      {!isLocked &&
        activeDialogMatch &&
        activeDialogInfo &&
        activeDialogInfo.a &&
        activeDialogInfo.b && (() => {
          const isTier2Match = activeDialogMatch.id.startsWith('T2');
          const slotMeta = isTier2Match
            ? resolveTier2StageMeta(
                computed.sched,
                state.settings,
                state.stageSchedule,
                activeDialogMatch.stage === 'SF' ? 'SF' : 'F'
              )
            : resolveSlotSchedule(
                computed.sched,
                state.settings,
                state.stageSchedule,
                activeDialogMatch.slot
              );
          const timeLabel = [slotMeta.dateLabel, slotMeta.time, slotMeta.venue]
            .filter(Boolean)
            .join(' · ');
          return (
            <ScoreDialog
              key={activeDialogMatch.id}
              match={activeDialogMatch}
              info={activeDialogInfo}
              teamMap={computed.teamMap}
              timeLabel={timeLabel}
              onSave={handleSaveScore}
              onClear={handleClearScore}
              onClose={() => setDialogMatchId(null)}
            />
          );
        })()}

      {showUnlockDialog && (
        <UnlockDialog
          user={user}
          onUnlock={handleUnlockSuccess}
          onClose={() => setShowUnlockDialog(false)}
        />
      )}

      <AnimatePresence>
        {toastMsg && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="ios-dock fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-6 px-5 py-2.5 rounded-full text-[13.5px] font-semibold text-[var(--fg)] z-[60] max-w-[calc(100%-32px)] whitespace-nowrap truncate"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-viewport autofit looping arena video background */}
      <div
        className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none"
        aria-hidden="true"
      >
        <video
          src="/assets/aistudio/loop_1796766232519_621ecf5c.webm"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#eef3fa]/74 via-[#eef3fa]/50 to-[#eef3fa]/68 dark:from-[#060b14]/68 dark:via-[#060b14]/42 dark:to-[#060b14]/70" />
      </div>
    </div>
  );
}
