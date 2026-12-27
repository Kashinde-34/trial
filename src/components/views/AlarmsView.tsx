import { useMemo } from 'react';
import {
  BellRing,
  Camera,
  Edit3,
  Plus,
  Puzzle,
  ShieldCheck,
  Volume2,
  Bell,
} from 'lucide-react';
import { AlarmToneId, ChallengeMode, CustomAlarm, TimeBlock } from '../../types';
import { ALARM_TONES, CHALLENGE_MODES } from '../../data/defaults';
import { audioEngine } from '../../lib/audioEngine';
import { NotificationState } from '../../lib/notifications';
import { findNextAlarm, formatCountdown, formatDaySummary } from '../../lib/timeUtils';

interface AlarmsViewProps {
  now: Date;
  alarms: CustomAlarm[];
  activeBlocks: TimeBlock[];
  notificationState: NotificationState;
  monitorActive: boolean;
  onToggleMonitor: () => void;
  onRequestNotifications: () => void;
  onToggleAlarm: (alarmId: string) => void;
  onEditAlarm: (alarm: CustomAlarm) => void;
  onAddAlarm: () => void;
  onTestAlarm: (mode?: ChallengeMode, tone?: AlarmToneId, label?: string) => void;
  onToggleBlockAlarm: (blockId: string) => void;
}

export function AlarmsView({
  now,
  alarms,
  activeBlocks,
  notificationState,
  monitorActive,
  onToggleMonitor,
  onRequestNotifications,
  onToggleAlarm,
  onEditAlarm,
  onAddAlarm,
  onTestAlarm,
  onToggleBlockAlarm,
}: AlarmsViewProps) {
  const armedBlocks = useMemo(
    () => activeBlocks.filter((b) => b.alarmEnabled),
    [activeBlocks]
  );

  const nextAlarm = useMemo(
    () => findNextAlarm(now, alarms, activeBlocks),
    [now, alarms, activeBlocks]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Alarms &amp; Wake Lock
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Alarms stay locked on screen and cannot be silenced until verified.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onTestAlarm('random')}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#121820] dark:text-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <BellRing className="h-4 w-4 text-red-500" />
            Test Ring Now
          </button>
          <button
            type="button"
            onClick={onAddAlarm}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            New Alarm
          </button>
        </div>
      </div>

      {/* Readiness & Quick Challenge Launch Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#121820] lg:col-span-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Next Trigger</p>
              <div className="mt-1 flex items-baseline gap-3">
                <span className="font-mono text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {nextAlarm ? nextAlarm.time : '--:--'}
                </span>
                {nextAlarm && (
                  <span className="font-mono text-sm font-medium text-blue-600 dark:text-blue-400 tabular-nums">
                    in {formatCountdown(nextAlarm.msUntil)}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {nextAlarm ? nextAlarm.label : 'Enable an alarm or timetable block reminder'}
              </p>
            </div>
            <ShieldCheck className="h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800/80">
            <button
              type="button"
              onClick={onToggleMonitor}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors ${
                monitorActive
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <span>{monitorActive ? 'Screen wake-lock armed' : 'Arm screen wake-lock'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                audioEngine.unlock();
                audioEngine.preview('pulse');
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Unlock &amp; Test Audio
            </button>

            {notificationState !== 'granted' && notificationState !== 'unsupported' && (
              <button
                type="button"
                onClick={onRequestNotifications}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300"
              >
                <Bell className="h-3.5 w-3.5" />
                Allow Notifications
              </button>
            )}
          </div>
        </section>

        {/* Preview Challenge Modes */}
        <section className="flex flex-col justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#121820] lg:col-span-5">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Try Verification Challenges
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Preview the exact locked wake-up screen before setting it for morning.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onTestAlarm('puzzle', 'pulse', 'Puzzle Check')}
              className="flex min-h-[56px] flex-col items-start justify-center rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition-colors hover:border-blue-500 hover:bg-blue-50/50 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-blue-500"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                <Puzzle className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                Test Puzzle
              </div>
              <span className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Math, binary, logic
              </span>
            </button>
            <button
              type="button"
              onClick={() => onTestAlarm('object', 'siren', 'Camera Object Check')}
              className="flex min-h-[56px] flex-col items-start justify-center rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition-colors hover:border-blue-500 hover:bg-blue-50/50 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-blue-500"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                <Camera className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                Test Camera
              </div>
              <span className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Show room object
              </span>
            </button>
          </div>
        </section>
      </div>

      {/* Standalone Alarms List */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#121820]">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800/80">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Wake-Up Alarms</h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {alarms.filter((a) => a.enabled).length} of {alarms.length} enabled
          </span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {alarms.map((alarm) => {
            const toneName = ALARM_TONES.find((t) => t.id === alarm.tone)?.name ?? 'Pulse';
            const modeName =
              CHALLENGE_MODES.find((m) => m.id === alarm.challengeMode)?.short ?? 'Random';

            return (
              <div
                key={alarm.id}
                className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
              >
                <button
                  type="button"
                  onClick={() => onEditAlarm(alarm)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-baseline gap-3">
                    <span
                      className={`font-mono text-2xl font-bold tabular-nums sm:text-3xl ${
                        alarm.enabled
                          ? 'text-slate-900 dark:text-white'
                          : 'text-slate-400 dark:text-slate-600'
                      }`}
                    >
                      {alarm.time}
                    </span>
                    <span
                      className={`truncate text-sm font-semibold ${
                        alarm.enabled
                          ? 'text-slate-700 dark:text-slate-200'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {alarm.label}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                    <span>{formatDaySummary(alarm.days)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{modeName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{alarm.requiredChallenges} task{alarm.requiredChallenges > 1 ? 's' : ''}</span>
                    <span aria-hidden="true">·</span>
                    <span>{toneName}</span>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEditAlarm(alarm)}
                    className="hidden h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white sm:flex"
                    aria-label={`Edit ${alarm.label}`}
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={alarm.enabled}
                    aria-label={`Toggle ${alarm.label}`}
                    onClick={() => onToggleAlarm(alarm.id)}
                    className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                      alarm.enabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                        alarm.enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Timetable-Linked Alarms */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#121820]">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800/80">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Timetable Block Reminders
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {armedBlocks.length} active
          </span>
        </div>

        {armedBlocks.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No timetable blocks have alarms armed. Toggle the bell icon on any block in Timetable.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {armedBlocks.map((b) => (
              <div key={b.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                      {b.startTime}
                    </span>
                    <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                      {b.title}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {formatDaySummary(b.days)} ·{' '}
                    {CHALLENGE_MODES.find((m) => m.id === b.challengeMode)?.short ?? 'Random'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleBlockAlarm(b.id)}
                  className="inline-flex min-h-[38px] items-center rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  Mute
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
