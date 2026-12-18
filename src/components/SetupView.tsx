import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Copy,
  Hash,
  MapPin,
  RotateCcw,
  Shuffle,
} from 'lucide-react';
import type {
  ComputedTournament,
  ScheduleSettings,
  SetupStageKey,
  StageScheduleConfig,
  StageScheduleMap,
} from '../types/tournament';
import {
  SETUP_STAGES,
  formatStageDate,
  formatTime,
  getSlotStageKey,
  shuffle,
} from '../utils/tournament';

interface SetupViewProps {
  settings: ScheduleSettings;
  stageSchedule: StageScheduleMap;
  computed: ComputedTournament;
  isLocked: boolean;
  onCommitStage: (stage: SetupStageKey, config: StageScheduleConfig, title: string) => void;
  onCommitAllStages: (nextStageSchedule: StageScheduleMap, navigateToSchedule: boolean) => void;
  onToast: (msg: string) => void;
}

const COURT_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

const STAGE_META: {
  key: SetupStageKey;
  title: string;
  subtitle: string;
  badge: string;
}[] = [
  {
    key: 'G1',
    title: 'Group Round 1',
    subtitle: 'Round Robin · Opening group matches (Groups A–D)',
    badge: 'Stage 1',
  },
  {
    key: 'G2',
    title: 'Group Round 2',
    subtitle: 'Round Robin · Second round group matches (Groups A–D)',
    badge: 'Stage 1',
  },
  {
    key: 'G3',
    title: 'Group Round 3',
    subtitle: 'Round Robin · Final round group matches (Groups A–D)',
    badge: 'Stage 1',
  },
  {
    key: 'QF',
    title: 'Quarter-finals',
    subtitle: 'Top 2 teams from each group (QF1–QF4)',
    badge: 'Stage 2',
  },
  {
    key: 'SF',
    title: 'Semi-finals',
    subtitle: 'Quarter-final winners (SF1–SF2)',
    badge: 'Stage 3',
  },
  {
    key: 'F',
    title: 'Finals & 3rd/4th Place',
    subtitle: 'Championship Final and 3rd place playoff',
    badge: 'Stage 4',
  },
];

function cloneMatchCourts(
  matchCourts?: Record<string, number[]>
): Record<string, number[]> | undefined {
  if (!matchCourts) return undefined;
  const entries = Object.entries(matchCourts);
  if (entries.length === 0) return undefined;
  const copy: Record<string, number[]> = {};
  for (const [k, v] of entries) {
    copy[k] = v.slice();
  }
  return copy;
}

function cloneStageEntry(entry: StageScheduleConfig): StageScheduleConfig {
  const matchCourts = cloneMatchCourts(entry.matchCourts);
  const tier2Seeds = entry.tier2Seeds
    ? {
        T2SF1: [entry.tier2Seeds.T2SF1[0], entry.tier2Seeds.T2SF1[1]] as [
          typeof entry.tier2Seeds.T2SF1[0],
          typeof entry.tier2Seeds.T2SF1[1],
        ],
        T2SF2: [entry.tier2Seeds.T2SF2[0], entry.tier2Seeds.T2SF2[1]] as [
          typeof entry.tier2Seeds.T2SF2[0],
          typeof entry.tier2Seeds.T2SF2[1],
        ],
      }
    : undefined;
  const tier2Schedule = entry.tier2Schedule
    ? {
        date: entry.tier2Schedule.date,
        time: entry.tier2Schedule.time,
        venue: entry.tier2Schedule.venue,
        courts: entry.tier2Schedule.courts ? entry.tier2Schedule.courts.slice() : [],
      }
    : undefined;
  return {
    date: entry.date,
    time: entry.time,
    venue: entry.venue,
    courts: entry.courts ? entry.courts.slice() : [],
    ...(matchCourts ? { matchCourts } : {}),
    ...(tier2Seeds ? { tier2Seeds } : {}),
    ...(tier2Schedule ? { tier2Schedule } : {}),
  };
}

function cloneStageSchedule(map: StageScheduleMap): StageScheduleMap {
  return {
    G1: cloneStageEntry(map.G1),
    G2: cloneStageEntry(map.G2),
    G3: cloneStageEntry(map.G3),
    QF: cloneStageEntry(map.QF),
    SF: cloneStageEntry(map.SF),
    F: cloneStageEntry(map.F),
  };
}

function isStageEntryEqual(a: StageScheduleConfig, b: StageScheduleConfig): boolean {
  const aCourts = a.courts ?? [];
  const bCourts = b.courts ?? [];
  if (a.date !== b.date || a.time !== b.time || a.venue !== b.venue) return false;
  if (aCourts.length !== bCourts.length) return false;
  if (!aCourts.every((c, i) => c === bCourts[i])) return false;
  const aMap = a.matchCourts ?? {};
  const bMap = b.matchCourts ?? {};
  const aKeys = Object.keys(aMap);
  const bKeys = Object.keys(bMap);
  if (aKeys.length !== bKeys.length) return false;
  if (
    !aKeys.every((k) => {
      const av = aMap[k] ?? [];
      const bv = bMap[k] ?? [];
      return av.length === bv.length && av.every((c, i) => c === bv[i]);
    })
  ) {
    return false;
  }
  const aT2 = a.tier2Seeds;
  const bT2 = b.tier2Seeds;
  if (Boolean(aT2) !== Boolean(bT2)) return false;
  if (
    aT2 &&
    bT2 &&
    (aT2.T2SF1[0] !== bT2.T2SF1[0] ||
      aT2.T2SF1[1] !== bT2.T2SF1[1] ||
      aT2.T2SF2[0] !== bT2.T2SF2[0] ||
      aT2.T2SF2[1] !== bT2.T2SF2[1])
  ) {
    return false;
  }
  const aSched = a.tier2Schedule;
  const bSched = b.tier2Schedule;
  if (!aSched && !bSched) return true;
  if (!aSched || !bSched) return false;
  const aSC = aSched.courts ?? [];
  const bSC = bSched.courts ?? [];
  return (
    aSched.date === bSched.date &&
    aSched.time === bSched.time &&
    aSched.venue === bSched.venue &&
    aSC.length === bSC.length &&
    aSC.every((c, i) => c === bSC[i])
  );
}

export function SetupView({
  settings,
  stageSchedule,
  computed,
  isLocked,
  onCommitStage,
  onCommitAllStages,
  onToast,
}: SetupViewProps) {
  const { sched } = computed;
  const [draft, setDraft] = useState<StageScheduleMap>(() => cloneStageSchedule(stageSchedule));
  const dirtyStagesRef = useRef<Partial<Record<SetupStageKey, boolean>>>({});
  const [recentlyUpdated, setRecentlyUpdated] = useState<SetupStageKey | null>(null);

  // Sync non-dirty stages from saved/cloud state while preserving any in-progress local edits
  useEffect(() => {
    if (isLocked) {
      dirtyStagesRef.current = {};
      setDraft((prev) => {
        const needsSync = SETUP_STAGES.some(
          (key) => !isStageEntryEqual(prev[key], stageSchedule[key])
        );
        return needsSync ? cloneStageSchedule(stageSchedule) : prev;
      });
      return;
    }
    setDraft((prev) => {
      let changed = false;
      const next: StageScheduleMap = { ...prev };
      for (const key of SETUP_STAGES) {
        if (!dirtyStagesRef.current[key] && !isStageEntryEqual(prev[key], stageSchedule[key])) {
          next[key] = cloneStageEntry(stageSchedule[key]);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [stageSchedule, isLocked]);

  const firstSlotForStage = (key: SetupStageKey): number => {
    const idx = sched.slots.findIndex((_, slotIdx) => getSlotStageKey(sched, slotIdx) === key);
    return idx >= 0 ? idx : 0;
  };

  const matchCountForStage = (key: SetupStageKey): number => {
    let total = 0;
    sched.slots.forEach((list, slotIdx) => {
      if (getSlotStageKey(sched, slotIdx) === key) {
        total += list.length;
      }
    });
    return total;
  };

  const updateDraftStage = (key: SetupStageKey, patch: Partial<StageScheduleConfig>) => {
    if (isLocked) return;
    dirtyStagesRef.current = { ...dirtyStagesRef.current, [key]: true };
    setDraft((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        ...patch,
      },
    }));
  };

  const handleToggleCourt = (key: SetupStageKey, courtNum: number) => {
    if (isLocked) return;
    dirtyStagesRef.current = { ...dirtyStagesRef.current, [key]: true };
    setDraft((prev) => {
      const current = prev[key].courts ?? [];
      const nextCourts = current.includes(courtNum)
        ? current.filter((c) => c !== courtNum)
        : [...current, courtNum].sort((a, b) => a - b);
      return {
        ...prev,
        [key]: {
          ...prev[key],
          courts: nextCourts,
        },
      };
    });
  };

  const handleRandomCourts = (key: SetupStageKey, matchCount: number) => {
    if (isLocked) return;
    const targetCount = Math.min(9, Math.max(1, matchCount || 1));
    const picked = shuffle([...COURT_NUMBERS])
      .slice(0, targetCount)
      .sort((a, b) => a - b);
    updateDraftStage(key, { courts: picked });
  };

  const handleApplyVenueToAll = (venue: string) => {
    if (isLocked) return;
    const cleanVenue = venue.trim().slice(0, 80);
    dirtyStagesRef.current = { G1: true, G2: true, G3: true, QF: true, SF: true, F: true };
    setDraft((prev) => ({
      G1: { ...prev.G1, venue: cleanVenue },
      G2: { ...prev.G2, venue: cleanVenue },
      G3: { ...prev.G3, venue: cleanVenue },
      QF: { ...prev.QF, venue: cleanVenue },
      SF: { ...prev.SF, venue: cleanVenue },
      F: { ...prev.F, venue: cleanVenue },
    }));
    onToast('Copied venue to all stages. Press Update Schedule to save.');
  };

  const handleUpdateStageCard = (key: SetupStageKey, title: string) => {
    if (isLocked) return;
    const entry = cloneStageEntry(draft[key]);
    const nextDirty = { ...dirtyStagesRef.current };
    delete nextDirty[key];
    dirtyStagesRef.current = nextDirty;
    onCommitStage(key, entry, title);
    setRecentlyUpdated(key);
    window.setTimeout(() => {
      setRecentlyUpdated((cur) => (cur === key ? null : cur));
    }, 1800);
  };

  const handleUpdateAllAndView = () => {
    if (isLocked) return;
    const nextSchedule = cloneStageSchedule(draft);
    dirtyStagesRef.current = {};
    onCommitAllStages(nextSchedule, true);
  };

  const primaryVenue = draft.G1.venue.trim();

  return (
    <div className="flex flex-col gap-5 min-w-0">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {STAGE_META.map(({ key, title, subtitle, badge }) => {
          const cfg = draft[key];
          const selectedCourts = cfg.courts ?? [];
          const autoTime = formatTime(settings.start, settings.len, firstSlotForStage(key));
          const formattedDate = formatStageDate(cfg.date);
          const matchCount = matchCountForStage(key);
          const hasAnyValue = Boolean(
            cfg.date || cfg.time || cfg.venue.trim() || selectedCourts.length > 0
          );
          const hasUnsaved = !isLocked && !isStageEntryEqual(cfg, stageSchedule[key]);
          const justUpdated = recentlyUpdated === key && !hasUnsaved;

          return (
            <section
              key={key}
              className="backdrop-blur-2xl bg-white/94 dark:bg-[#121926]/92 border border-[var(--glass-border)] shadow-[inset_0_1px_0_var(--glass-rim),var(--glass-shadow)] rounded-[24px] p-5 flex flex-col gap-4"
            >
              <header className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--court)]">
                      {badge}
                    </span>
                    <span className="text-[12px] font-medium text-[var(--muted)] tabular-nums">
                      · {matchCount} {matchCount === 1 ? 'match' : 'matches'}
                    </span>
                    {hasUnsaved && (
                      <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                        · Unsaved
                      </span>
                    )}
                  </div>
                  <h3 className="mt-0.5 font-display font-bold text-[19px] tracking-[-0.015em] text-[var(--fg)]">
                    {title}
                  </h3>
                  <p className="text-[13px] text-[var(--muted)]">{subtitle}</p>
                </div>

                {!isLocked && hasAnyValue && (
                  <button
                    type="button"
                    onClick={() =>
                      updateDraftStage(key, { date: '', time: '', venue: '', courts: [] })
                    }
                    aria-label={`Clear ${title} setup`}
                    className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--muted)] hover:text-[var(--court)] px-2.5 py-1.5 rounded-full transition-colors shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                )}
              </header>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label
                  htmlFor={`stage-date-${key}`}
                  className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-[var(--muted)]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[var(--court)]" aria-hidden="true" />
                    <span>Date</span>
                  </span>
                  <input
                    id={`stage-date-${key}`}
                    type="date"
                    value={cfg.date}
                    disabled={isLocked}
                    onChange={(e) => updateDraftStage(key, { date: e.target.value })}
                    className="ios-input min-h-[42px] px-3 py-2 rounded-[12px] text-[14.5px] font-medium text-[var(--fg)] tabular-nums disabled:opacity-75 disabled:cursor-default"
                  />
                </label>

                <label
                  htmlFor={`stage-time-${key}`}
                  className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-[var(--muted)]"
                >
                  <span className="inline-flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[var(--court)]" aria-hidden="true" />
                      <span>Start time</span>
                    </span>
                    {!cfg.time && (
                      <span className="text-[11.5px] font-medium text-[var(--muted)] tabular-nums">
                        Auto {autoTime}
                      </span>
                    )}
                  </span>
                  <input
                    id={`stage-time-${key}`}
                    type="time"
                    value={cfg.time}
                    disabled={isLocked}
                    onChange={(e) => updateDraftStage(key, { time: e.target.value })}
                    className="ios-input min-h-[42px] px-3 py-2 rounded-[12px] text-[14.5px] font-medium text-[var(--fg)] tabular-nums disabled:opacity-75 disabled:cursor-default"
                  />
                </label>
              </div>

              <label
                htmlFor={`stage-venue-${key}`}
                className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-[var(--muted)]"
              >
                <span className="inline-flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[var(--court)]" aria-hidden="true" />
                    <span>Venue</span>
                  </span>
                  {key === 'G1' && !isLocked && primaryVenue && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        handleApplyVenueToAll(primaryVenue);
                      }}
                      className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--court)] hover:underline"
                    >
                      <Copy className="w-3 h-3" aria-hidden="true" />
                      <span>Copy to all stages</span>
                    </button>
                  )}
                </span>
                <input
                  id={`stage-venue-${key}`}
                  type="text"
                  maxLength={80}
                  value={cfg.venue}
                  disabled={isLocked}
                  placeholder={isLocked ? 'Not set' : 'e.g. Kompleks Tenis Jalan Duta'}
                  onChange={(e) =>
                    updateDraftStage(key, { venue: e.target.value.slice(0, 80) })
                  }
                  className="ios-input min-h-[42px] px-3.5 py-2 rounded-[12px] text-[14.5px] font-medium text-[var(--fg)] placeholder:text-[var(--muted)]/70 disabled:opacity-75 disabled:cursor-default"
                />
              </label>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 text-[12.5px] font-semibold text-[var(--muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Hash className="w-3.5 h-3.5 text-[var(--court)]" aria-hidden="true" />
                    <span>Court (1–9)</span>
                  </span>
                  <span className="inline-flex items-center gap-2.5">
                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() => handleRandomCourts(key, matchCount)}
                        className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--court)] hover:underline"
                      >
                        <Shuffle className="w-3 h-3" aria-hidden="true" />
                        <span>Random</span>
                      </button>
                    )}
                    {!isLocked && selectedCourts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => updateDraftStage(key, { courts: [] })}
                        className="text-[11.5px] font-semibold text-[var(--muted)] hover:text-[var(--fg)]"
                      >
                        Auto
                      </button>
                    )}
                    {selectedCourts.length === 0 && (
                      <span className="text-[11.5px] font-medium text-[var(--muted)] tabular-nums">
                        Auto 1–{settings.courts}
                      </span>
                    )}
                  </span>
                </div>

                <div
                  role="group"
                  aria-label={`${title} courts`}
                  className="grid grid-cols-9 gap-1.5"
                >
                  {COURT_NUMBERS.map((num) => {
                    const active = selectedCourts.includes(num);
                    return (
                      <button
                        key={num}
                        type="button"
                        disabled={isLocked}
                        aria-pressed={active}
                        onClick={() => handleToggleCourt(key, num)}
                        className={`min-h-[38px] rounded-[11px] text-[13.5px] font-bold tabular-nums border transition-all ${
                          active
                            ? 'bg-[var(--court)] text-[var(--court-ink)] border-transparent shadow-xs'
                            : 'ios-input text-[var(--fg)] hover:border-[var(--court)]/50'
                        } ${isLocked ? 'cursor-default opacity-80' : 'active:scale-95'}`}
                      >
                        {num}
                      </button>
                    );
                  })}
                </div>
              </div>

              <footer className="border-t border-[var(--line)] pt-3 mt-auto flex flex-wrap items-center justify-between gap-2.5 text-[12.5px] text-[var(--muted)]">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                  <span className="font-semibold text-[var(--fg)] tabular-nums">
                    {formattedDate || 'Date TBD'} · {cfg.time || `${autoTime} (auto)`}
                  </span>
                  <span className="tabular-nums">
                    {selectedCourts.length > 0
                      ? `${selectedCourts.length === 1 ? 'Court' : 'Courts'} ${selectedCourts.join(', ')}`
                      : `Auto courts (1–${settings.courts})`}
                  </span>
                  {cfg.venue.trim() && (
                    <span className="inline-flex items-center gap-1 min-w-0 truncate">
                      <MapPin
                        className="w-3.5 h-3.5 text-[var(--court)] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate">{cfg.venue.trim()}</span>
                    </span>
                  )}
                </div>

                {!isLocked && (
                  <button
                    type="button"
                    onClick={() => handleUpdateStageCard(key, title)}
                    className={`inline-flex items-center gap-1.5 min-h-[34px] px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold transition-all whitespace-nowrap shrink-0 active:scale-95 ${
                      justUpdated
                        ? 'bg-[var(--good)] text-white shadow-xs'
                        : 'bg-[var(--court)] text-[var(--court-ink)] shadow-xs hover:opacity-92'
                    }`}
                  >
                    {justUpdated ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Updated</span>
                      </>
                    ) : (
                      <span>Update Schedule</span>
                    )}
                  </button>
                )}
              </footer>
            </section>
          );
        })}
      </div>

      {!isLocked && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleUpdateAllAndView}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full text-[14px] font-semibold bg-[var(--court)] text-[var(--court-ink)] shadow-md hover:opacity-92 active:scale-[0.98] transition-all"
          >
            <span>Update &amp; View Schedule</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
