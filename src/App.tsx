import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  CalendarClock,
  CalendarDays,
  Plus,
  Settings,
} from 'lucide-react';
import {
  ActiveAlarmEvent,
  AlarmToneId,
  AppData,
  AppSettings,
  AppTab,
  ChallengeMode,
  CustomAlarm,
  DayIndex,
  TimeBlock,
  TimetablePlan,
} from './types';
import { createDefaultAppData } from './data/defaults';
import {
  exportAppDataJson,
  loadAppData,
  parseImportedAppData,
  saveAppData,
} from './lib/storage';
import { audioEngine } from './lib/audioEngine';
import {
  getNotificationPermission,
  NotificationState,
  releaseWakeLock,
  requestNotificationPermission,
  requestWakeLock,
} from './lib/notifications';
import { createId, formatHHMM, getDateKey } from './lib/timeUtils';
import { OfflineNotice } from './components/PWAInstallBanner';
import { BlockEditorModal } from './components/BlockEditorModal';
import { AlarmEditorModal } from './components/AlarmEditorModal';
import { AlarmLockModal } from './components/wake/AlarmLockModal';
import { TodayView } from './components/views/TodayView';
import { TimetableView } from './components/views/TimetableView';
import { AlarmsView } from './components/views/AlarmsView';
import { SettingsView } from './components/views/SettingsView';

const NAV_ITEMS: { id: AppTab; label: string; icon: typeof CalendarClock }[] = [
  { id: 'today', label: 'Today', icon: CalendarClock },
  { id: 'timetable', label: 'Timetable', icon: CalendarDays },
  { id: 'alarms', label: 'Alarms', icon: BellRing },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [activeTab, setActiveTab] = useState<AppTab>('today');
  const [now, setNow] = useState<Date>(() => new Date());
  const [notificationState, setNotificationState] = useState<NotificationState>(() =>
    getNotificationPermission()
  );

  // Modals
  const [editingBlock, setEditingBlock] = useState<{
    block: TimeBlock | null;
    defaultDay?: DayIndex;
  } | null>(null);
  const [editingAlarm, setEditingAlarm] = useState<CustomAlarm | null | 'new'>(null);
  const [activeAlarm, setActiveAlarm] = useState<ActiveAlarmEvent | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const triggeredKeysRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2800);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Persist app data whenever state changes
  useEffect(() => {
    saveAppData(data);
  }, [data]);

  // Sync Tailwind dark mode class & theme-color meta tag
  useEffect(() => {
    const isDark = data.settings.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0B0F14' : '#F6F8FA');
    }
  }, [data.settings.theme]);

  // Manage Screen Wake Lock when monitoring is armed
  useEffect(() => {
    if (data.settings.monitorActive || activeAlarm) {
      requestWakeLock();
    } else {
      releaseWakeLock();
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && (data.settings.monitorActive || activeAlarm)) {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [data.settings.monitorActive, activeAlarm]);

  const activePlan: TimetablePlan = useMemo(() => {
    return data.plans.find((p) => p.id === data.settings.activePlanId) ?? data.plans[0];
  }, [data.plans, data.settings.activePlanId]);

  // Real-time 1-second clock & alarm trigger scheduler
  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = new Date();
      setNow(current);

      if (activeAlarm) return; // Don't stack multiple alarms while one is locked

      const hhmm = formatHHMM(current);
      const dayIdx = current.getDay() as DayIndex;
      const minuteKey = `${getDateKey(current)}_${hhmm}`;

      // Check standalone custom alarms
      for (const alarm of data.alarms) {
        if (!alarm.enabled) continue;
        if (!alarm.days.includes(dayIdx)) continue;
        if (alarm.time !== hhmm) continue;
        const fireKey = `alarm_${alarm.id}_${minuteKey}`;
        if (triggeredKeysRef.current.has(fireKey)) continue;
        triggeredKeysRef.current.add(fireKey);
        setActiveAlarm({
          id: createId('ring'),
          sourceType: 'alarm',
          sourceId: alarm.id,
          label: alarm.label,
          scheduledTime: alarm.time,
          tone: alarm.tone,
          challengeMode: alarm.challengeMode,
          requiredChallenges: alarm.requiredChallenges,
          escalateVolume: alarm.escalateVolume,
          startedAt: Date.now(),
        });
        return;
      }

      // Check timetable-linked block alarms
      for (const block of activePlan.blocks) {
        if (!block.alarmEnabled) continue;
        if (!block.days.includes(dayIdx)) continue;
        if (block.startTime !== hhmm) continue;
        const fireKey = `block_${block.id}_${minuteKey}`;
        if (triggeredKeysRef.current.has(fireKey)) continue;
        triggeredKeysRef.current.add(fireKey);
        setActiveAlarm({
          id: createId('ring'),
          sourceType: 'block',
          sourceId: block.id,
          label: block.title,
          scheduledTime: block.startTime,
          tone: block.alarmTone,
          challengeMode: block.challengeMode,
          requiredChallenges: block.challengeMode === 'both' ? 2 : data.settings.defaultRequiredChallenges,
          escalateVolume: data.settings.escalateVolume,
          startedAt: Date.now(),
        });
        return;
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [activeAlarm, activePlan.blocks, data.alarms, data.settings]);

  // --- CRUD Handlers ---
  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const handleRequestNotifications = useCallback(async () => {
    const result = await requestNotificationPermission();
    setNotificationState(result);
    updateSettings({ notificationsEnabled: result === 'granted' });
    if (result === 'granted') {
      showToast('Notifications enabled.');
    } else if (result === 'denied') {
      showToast('Notifications blocked in browser settings.');
    }
  }, [showToast, updateSettings]);

  const handleSelectPlan = useCallback(
    (planId: string) => {
      updateSettings({ activePlanId: planId });
    },
    [updateSettings]
  );

  const handleCreatePlan = useCallback(
    (name: string, description: string) => {
      const newPlan: TimetablePlan = {
        id: createId('plan'),
        name,
        description,
        blocks: [],
      };
      setData((prev) => ({
        ...prev,
        plans: [...prev.plans, newPlan],
        settings: { ...prev.settings, activePlanId: newPlan.id },
      }));
      showToast(`Created plan "${name}"`);
    },
    [showToast]
  );

  const handleRenamePlan = useCallback(
    (planId: string, name: string, description: string) => {
      setData((prev) => ({
        ...prev,
        plans: prev.plans.map((p) => (p.id === planId ? { ...p, name, description } : p)),
      }));
      showToast('Plan updated.');
    },
    [showToast]
  );

  const handleDuplicatePlan = useCallback(
    (planId: string) => {
      setData((prev) => {
        const src = prev.plans.find((p) => p.id === planId);
        if (!src) return prev;
        const copy: TimetablePlan = {
          ...src,
          id: createId('plan'),
          name: `${src.name} (Copy)`,
          blocks: src.blocks.map((b) => ({
            ...b,
            id: createId('blk'),
            subtasks: b.subtasks.map((s) => ({ ...s, id: createId('sub') })),
          })),
        };
        return {
          ...prev,
          plans: [...prev.plans, copy],
          settings: { ...prev.settings, activePlanId: copy.id },
        };
      });
      showToast('Duplicated timetable plan.');
    },
    [showToast]
  );

  const handleDeletePlan = useCallback(
    (planId: string) => {
      setData((prev) => {
        if (prev.plans.length <= 1) return prev;
        const remaining = prev.plans.filter((p) => p.id !== planId);
        const nextActive =
          prev.settings.activePlanId === planId ? remaining[0].id : prev.settings.activePlanId;
        return {
          ...prev,
          plans: remaining,
          settings: { ...prev.settings, activePlanId: nextActive },
        };
      });
      showToast('Deleted plan.');
    },
    [showToast]
  );

  const handleSaveBlock = useCallback(
    (block: TimeBlock) => {
      setData((prev) => ({
        ...prev,
        plans: prev.plans.map((p) => {
          if (p.id !== prev.settings.activePlanId) return p;
          const exists = p.blocks.some((b) => b.id === block.id);
          return {
            ...p,
            blocks: exists
              ? p.blocks.map((b) => (b.id === block.id ? block : b))
              : [...p.blocks, block],
          };
        }),
      }));
      showToast('Timetable block saved.');
    },
    [showToast]
  );

  const handleDeleteBlock = useCallback(
    (blockId: string) => {
      setData((prev) => ({
        ...prev,
        plans: prev.plans.map((p) =>
          p.id === prev.settings.activePlanId
            ? { ...p, blocks: p.blocks.filter((b) => b.id !== blockId) }
            : p
        ),
      }));
      showToast('Block deleted.');
    },
    [showToast]
  );

  const handleDuplicateBlock = useCallback(
    (block: TimeBlock) => {
      const copy: TimeBlock = {
        ...block,
        id: createId('blk'),
        title: `${block.title} (Copy)`,
        subtasks: block.subtasks.map((s) => ({ ...s, id: createId('sub'), done: false })),
      };
      setData((prev) => ({
        ...prev,
        plans: prev.plans.map((p) =>
          p.id === prev.settings.activePlanId ? { ...p, blocks: [...p.blocks, copy] } : p
        ),
      }));
      showToast('Block duplicated.');
    },
    [showToast]
  );

  const handleToggleBlockAlarm = useCallback((blockId: string) => {
    setData((prev) => ({
      ...prev,
      plans: prev.plans.map((p) =>
        p.id === prev.settings.activePlanId
          ? {
              ...p,
              blocks: p.blocks.map((b) =>
                b.id === blockId ? { ...b, alarmEnabled: !b.alarmEnabled } : b
              ),
            }
          : p
      ),
    }));
  }, []);

  const handleToggleBlockComplete = useCallback((dateKey: string, blockId: string) => {
    setData((prev) => {
      const existing = prev.completions[dateKey] ?? [];
      const next = existing.includes(blockId)
        ? existing.filter((id) => id !== blockId)
        : [...existing, blockId];
      return {
        ...prev,
        completions: { ...prev.completions, [dateKey]: next },
      };
    });
  }, []);

  const handleToggleSubtask = useCallback((blockId: string, subtaskId: string) => {
    setData((prev) => ({
      ...prev,
      plans: prev.plans.map((p) =>
        p.id === prev.settings.activePlanId
          ? {
              ...p,
              blocks: p.blocks.map((b) =>
                b.id === blockId
                  ? {
                      ...b,
                      subtasks: b.subtasks.map((s) =>
                        s.id === subtaskId ? { ...s, done: !s.done } : s
                      ),
                    }
                  : b
              ),
            }
          : p
      ),
    }));
  }, []);

  const handleSaveAlarm = useCallback(
    (alarm: CustomAlarm) => {
      setData((prev) => {
        const exists = prev.alarms.some((a) => a.id === alarm.id);
        return {
          ...prev,
          alarms: exists
            ? prev.alarms.map((a) => (a.id === alarm.id ? alarm : a))
            : [...prev.alarms, alarm],
        };
      });
      showToast('Alarm saved.');
    },
    [showToast]
  );

  const handleDeleteAlarm = useCallback(
    (alarmId: string) => {
      setData((prev) => ({
        ...prev,
        alarms: prev.alarms.filter((a) => a.id !== alarmId),
      }));
      showToast('Alarm deleted.');
    },
    [showToast]
  );

  const handleToggleAlarm = useCallback((alarmId: string) => {
    audioEngine.unlock();
    setData((prev) => ({
      ...prev,
      alarms: prev.alarms.map((a) => (a.id === alarmId ? { ...a, enabled: !a.enabled } : a)),
    }));
  }, []);

  const handleTriggerTestAlarm = useCallback(
    (mode?: ChallengeMode, tone?: AlarmToneId, label?: string) => {
      audioEngine.unlock();
      const chosenMode = mode ?? data.settings.defaultChallengeMode;
      setActiveAlarm({
        id: createId('test'),
        sourceType: 'test',
        sourceId: 'manual',
        label: label ?? 'Wake-Up Verification Test',
        scheduledTime: formatHHMM(new Date()),
        tone: tone ?? data.settings.defaultTone,
        challengeMode: chosenMode,
        requiredChallenges: chosenMode === 'both' ? 2 : data.settings.defaultRequiredChallenges,
        escalateVolume: data.settings.escalateVolume,
        startedAt: Date.now(),
      });
    },
    [data.settings]
  );

  const handleDismissVerified = useCallback(
    (result: {
      alarm: ActiveAlarmEvent;
      durationSeconds: number;
      methods: string[];
      targetObject?: string;
    }) => {
      setData((prev) => ({
        ...prev,
        wakeLogs: [
          {
            id: createId('log'),
            alarmLabel: result.alarm.label,
            scheduledTime: result.alarm.scheduledTime,
            completedAt: new Date().toISOString(),
            durationSeconds: result.durationSeconds,
            methods: result.methods,
            targetObject: result.targetObject,
          },
          ...prev.wakeLogs,
        ].slice(0, 60),
      }));
      setActiveAlarm(null);
      showToast(`Verified in ${result.durationSeconds}s — alarm off.`);
    },
    [showToast]
  );

  const handleExportJson = useCallback(() => {
    const json = exportAppDataJson(data);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chronogrid-backup-${getDateKey(new Date())}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Backup file exported.');
  }, [data, showToast]);

  const handleImportJson = useCallback(
    (raw: string) => {
      const imported = parseImportedAppData(raw);
      if (!imported) {
        showToast('Invalid backup JSON file.');
        return;
      }
      setData(imported);
      showToast('Timetable & alarms imported.');
    },
    [showToast]
  );

  const handleConfirmReset = useCallback(() => {
    setData(createDefaultAppData());
    setConfirmReset(false);
    showToast('Defaults restored.');
  }, [showToast]);

  return (
    <div className="min-h-screen bg-[#F6F8FA] text-[#0F172A] dark:bg-[#0B0F14] dark:text-[#F1F5F9]">
      {/* Sticky Top Bar (3-zone contract on desktop, compact 52px header on mobile) */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-[#F6F8FA]/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B0F14]/90 pt-safe">
        <div className="mx-auto flex h-[52px] max-w-6xl items-center justify-between gap-8 px-4 sm:h-16 sm:px-6 lg:px-8">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            ChronoGrid
          </button>

          {/* Zone 2: Desktop nav links */}
          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setEditingBlock({ block: null })}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Add Block</span>
            </button>
          </div>
        </div>
      </header>

      <OfflineNotice />

      {/* Main Content Container */}
      <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 sm:px-6 sm:pt-7 md:pb-14 lg:px-8">
        {activeTab === 'today' && (
          <TodayView
            now={now}
            activePlan={activePlan}
            plans={data.plans}
            alarms={data.alarms}
            completions={data.completions}
            wakeLogs={data.wakeLogs}
            onSwitchPlan={handleSelectPlan}
            onToggleBlockComplete={handleToggleBlockComplete}
            onToggleSubtask={handleToggleSubtask}
            onEditBlock={(block) => setEditingBlock({ block })}
            onAddBlock={(defaultDay) => setEditingBlock({ block: null, defaultDay })}
            onOpenTimetableEditor={() => setActiveTab('timetable')}
            onTriggerTestAlarm={(block) =>
              handleTriggerTestAlarm(
                block?.challengeMode,
                block?.alarmTone,
                block ? block.title : 'Wake-Up Verification Test'
              )
            }
          />
        )}

        {activeTab === 'timetable' && (
          <TimetableView
            plans={data.plans}
            activePlan={activePlan}
            onSelectPlan={handleSelectPlan}
            onCreatePlan={handleCreatePlan}
            onRenamePlan={handleRenamePlan}
            onDuplicatePlan={handleDuplicatePlan}
            onDeletePlan={handleDeletePlan}
            onAddBlock={() => setEditingBlock({ block: null })}
            onEditBlock={(block) => setEditingBlock({ block })}
            onToggleBlockAlarm={handleToggleBlockAlarm}
            onDuplicateBlock={handleDuplicateBlock}
            onDeleteBlock={handleDeleteBlock}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
          />
        )}

        {activeTab === 'alarms' && (
          <AlarmsView
            now={now}
            alarms={data.alarms}
            activeBlocks={activePlan.blocks}
            notificationState={notificationState}
            monitorActive={data.settings.monitorActive}
            onToggleMonitor={() => updateSettings({ monitorActive: !data.settings.monitorActive })}
            onRequestNotifications={handleRequestNotifications}
            onToggleAlarm={handleToggleAlarm}
            onEditAlarm={(alarm) => setEditingAlarm(alarm)}
            onAddAlarm={() => setEditingAlarm('new')}
            onTestAlarm={handleTriggerTestAlarm}
            onToggleBlockAlarm={handleToggleBlockAlarm}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={data.settings}
            wakeLogs={data.wakeLogs}
            notificationState={notificationState}
            onUpdateSettings={updateSettings}
            onRequestNotifications={handleRequestNotifications}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onClearLogs={() => {
              setData((prev) => ({ ...prev, wakeLogs: [] }));
              showToast('Wake-up log cleared.');
            }}
            onResetDefaults={() => setConfirmReset(true)}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (thumb-zone) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800/90 dark:bg-[#0B0F14]/95 md:hidden pb-safe"
      >
        <div className="grid h-16 grid-cols-4 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 transition-colors ${
                  active
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-medium tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Timetable Block Editor Sheet */}
      {editingBlock && (
        <BlockEditorModal
          block={editingBlock.block}
          defaultDay={editingBlock.defaultDay}
          defaultTone={data.settings.defaultTone}
          defaultChallengeMode={data.settings.defaultChallengeMode}
          onSave={handleSaveBlock}
          onDelete={handleDeleteBlock}
          onDuplicate={handleDuplicateBlock}
          onClose={() => setEditingBlock(null)}
        />
      )}

      {/* Standalone Alarm Editor Sheet */}
      {editingAlarm && (
        <AlarmEditorModal
          alarm={editingAlarm === 'new' ? null : editingAlarm}
          defaultTone={data.settings.defaultTone}
          defaultChallengeMode={data.settings.defaultChallengeMode}
          onSave={handleSaveAlarm}
          onDelete={handleDeleteAlarm}
          onClose={() => setEditingAlarm(null)}
        />
      )}

      {/* Reset Confirmation Modal (no window.confirm) */}
      {confirmReset && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setConfirmReset(false)}
        >
          <div
            className="animate-sheet-up w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#121820]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Reset all data?</h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              This replaces all custom plans, blocks, alarms, and wake-up history with the default
              Computer Engineer schedule. Export a backup first if you want to keep your changes.
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="h-11 flex-1 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="h-11 flex-1 rounded-xl bg-red-600 text-xs font-semibold text-white hover:bg-red-500"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Un-dismissible Full-Screen Alarm Lock Overlay */}
      {activeAlarm && (
        <AlarmLockModal
          alarm={activeAlarm}
          difficulty={data.settings.puzzleDifficulty}
          householdObjects={data.settings.householdObjects}
          alarmVolume={data.settings.alarmVolume}
          vibrationEnabled={data.settings.vibrationEnabled}
          onDismissVerified={handleDismissVerified}
        />
      )}

      {/* Clean Transient Toast */}
      {toastMsg && !activeAlarm && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-40 -translate-x-1/2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-xl md:bottom-6 whitespace-nowrap"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
