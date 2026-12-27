import { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  Check,
  Edit3,
  Plus,
  ChevronRight,
  Square,
  CheckSquare,
} from 'lucide-react';
import { CustomAlarm, DayIndex, TimeBlock, TimetablePlan, WakeLogEntry } from '../../types';
import { CATEGORY_META, CHALLENGE_MODES, DAY_LABELS } from '../../data/defaults';
import {
  calculateWakeStreak,
  findNextAlarm,
  formatClockTime,
  formatCountdown,
  formatMinutesToDuration,
  getBlockDurationMinutes,
  getDateKey,
  parseTimeToMinutes,
  sortBlocksByTime,
} from '../../lib/timeUtils';

interface TodayViewProps {
  now: Date;
  activePlan: TimetablePlan;
  plans: TimetablePlan[];
  alarms: CustomAlarm[];
  completions: Record<string, string[]>;
  wakeLogs: WakeLogEntry[];
  onSwitchPlan: (planId: string) => void;
  onToggleBlockComplete: (dateKey: string, blockId: string) => void;
  onToggleSubtask: (blockId: string, subtaskId: string) => void;
  onEditBlock: (block: TimeBlock) => void;
  onAddBlock: (defaultDay: DayIndex) => void;
  onOpenTimetableEditor: () => void;
  onTriggerTestAlarm: (block?: TimeBlock) => void;
}

export function TodayView({
  now,
  activePlan,
  plans,
  alarms,
  completions,
  wakeLogs,
  onSwitchPlan,
  onToggleBlockComplete,
  onToggleSubtask,
  onEditBlock,
  onAddBlock,
  onOpenTimetableEditor,
  onTriggerTestAlarm,
}: TodayViewProps) {
  const todayIdx = now.getDay() as DayIndex;
  const [selectedDay, setSelectedDay] = useState<DayIndex>(todayIdx);
  const [expandedBlockId, setExpandedBlockId] = useState<string | null>(null);

  // Compute the calendar date key for the selected day in the current week
  const selectedDateKey = useMemo(() => {
    const diff = selectedDay - todayIdx;
    const d = new Date(now);
    d.setDate(now.getDate() + diff);
    return getDateKey(d);
  }, [now, selectedDay, todayIdx]);

  const dayBlocks = useMemo(
    () => sortBlocksByTime(activePlan.blocks.filter((b) => b.days.includes(selectedDay))),
    [activePlan.blocks, selectedDay]
  );

  const completedIds = completions[selectedDateKey] ?? [];
  const completedCount = dayBlocks.filter((b) => completedIds.includes(b.id)).length;
  const progressRatio = dayBlocks.length > 0 ? completedCount / dayBlocks.length : 0;

  const totalScheduledMins = useMemo(
    () => dayBlocks.reduce((acc, b) => acc + getBlockDurationMinutes(b), 0),
    [dayBlocks]
  );

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const isViewingToday = selectedDay === todayIdx;

  const activeBlock = useMemo(() => {
    if (!isViewingToday) return null;
    return (
      dayBlocks.find((b) => {
        const s = parseTimeToMinutes(b.startTime);
        const e = parseTimeToMinutes(b.endTime);
        return nowMinutes >= s && nowMinutes < e;
      }) ?? null
    );
  }, [dayBlocks, isViewingToday, nowMinutes]);

  const activeBlockProgress = useMemo(() => {
    if (!activeBlock) return 0;
    const s = parseTimeToMinutes(activeBlock.startTime);
    const e = parseTimeToMinutes(activeBlock.endTime);
    const total = Math.max(1, e - s);
    return Math.max(0, Math.min(100, Math.round(((nowMinutes - s) / total) * 100)));
  }, [activeBlock, nowMinutes]);

  const nextAlarm = useMemo(
    () => findNextAlarm(now, alarms, activePlan.blocks),
    [now, alarms, activePlan.blocks]
  );

  const wakeStreak = useMemo(() => calculateWakeStreak(wakeLogs), [wakeLogs]);

  const formattedDate = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  // Seconds progress ring math
  const secondsRatio = now.getSeconds() / 60;
  const ringCircumference = 2 * Math.PI * 52;
  const ringOffset = ringCircumference * (1 - secondsRatio);

  const completionCirc = 2 * Math.PI * 26;
  const completionOffset = completionCirc * (1 - progressRatio);

  return (
    <div className="space-y-6">
      {/* Top Hero Split: Live Clock + Summary Metrics */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
        {/* Live Precision Clock Card */}
        <section className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#121820] sm:p-6 lg:col-span-7">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {formattedDate}
              </p>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="font-mono text-4xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums sm:text-5xl">
                  {formatClockTime(now)}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {activeBlock ? (
                  <>
                    Now active · <span className="font-semibold text-slate-900 dark:text-white">{activeBlock.title}</span>
                  </>
                ) : nextAlarm ? (
                  <>
                    Next alarm · <span className="font-mono font-medium text-slate-900 dark:text-white tabular-nums">{nextAlarm.time}</span> in{' '}
                    <span className="font-mono text-blue-600 dark:text-blue-400 tabular-nums">
                      {formatCountdown(nextAlarm.msUntil)}
                    </span>
                  </>
                ) : (
                  'No active alarms scheduled'
                )}
              </p>
            </div>

            {/* Clean circular seconds dial */}
            <div className="relative hidden h-28 w-28 shrink-0 items-center justify-center sm:flex">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6"
                  className="text-slate-100 dark:text-slate-800"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="text-blue-600 transition-[stroke-dashoffset] duration-300 dark:text-blue-500"
                />
              </svg>
              <div className="absolute text-center">
                <div className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                  {String(now.getSeconds()).padStart(2, '0')}
                </div>
                <div className="text-[11px] text-slate-400">sec</div>
              </div>
            </div>
          </div>

          {activeBlock && (
            <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800/80">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Current block progress
                </span>
                <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {activeBlock.startTime} – {activeBlock.endTime} · {activeBlockProgress}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full bg-blue-600 transition-all duration-500 dark:bg-blue-500"
                  style={{ width: `${activeBlockProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onTriggerTestAlarm()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap"
            >
              <BellRing className="h-4 w-4" />
              Test Wake Alarm
            </button>
            <button
              type="button"
              onClick={onOpenTimetableEditor}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Edit3 className="h-4 w-4" />
              Edit Timetable
            </button>
          </div>
        </section>

        {/* Daily Metrics & Plan Switcher */}
        <section className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#121820] sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">Active Plan</p>
              <select
                value={activePlan.id}
                onChange={(e) => onSwitchPlan(e.target.value)}
                aria-label="Switch active timetable plan"
                className="mt-0.5 max-w-full bg-transparent text-base font-bold text-slate-900 outline-none dark:text-white cursor-pointer"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 64 64">
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5"
                  className="text-slate-100 dark:text-slate-800"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={completionCirc}
                  strokeDashoffset={completionOffset}
                  className="text-emerald-600 transition-[stroke-dashoffset] duration-300 dark:text-emerald-400"
                />
              </svg>
              <span className="absolute font-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                {Math.round(progressRatio * 100)}%
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 dark:border-slate-800/80">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Completed</p>
              <p className="mt-0.5 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {completedCount}/{dayBlocks.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Scheduled</p>
              <p className="mt-0.5 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {formatMinutesToDuration(totalScheduledMins)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Next Alarm</p>
              <p className="mt-0.5 font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {nextAlarm ? nextAlarm.time : '--:--'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Wake Streak</p>
              <p className="mt-0.5 font-mono text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {wakeStreak}d
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Horizontal Day Scroller */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1">
        <div className="grid w-full min-w-[320px] grid-cols-7 gap-1.5 sm:max-w-lg">
          {DAY_LABELS.map((day) => {
            const isSelected = selectedDay === day.index;
            const isToday = todayIdx === day.index;
            return (
              <button
                key={day.index}
                type="button"
                onClick={() => setSelectedDay(day.index)}
                className={`flex min-h-[52px] flex-col items-center justify-center rounded-2xl text-xs font-semibold transition-colors ${
                  isSelected
                    ? 'bg-slate-900 text-white dark:bg-blue-600 dark:text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-[#121820] dark:text-slate-400 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
                }`}
              >
                <span>{day.short}</span>
                {isToday && (
                  <span
                    className={`mt-1 text-[10px] font-medium ${
                      isSelected ? 'text-blue-200' : 'text-blue-600 dark:text-blue-400'
                    }`}
                  >
                    Today
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onAddBlock(selectedDay)}
          className="hidden min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#121820] dark:text-slate-100 dark:hover:bg-slate-800 sm:inline-flex whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Block
        </button>
      </div>

      {/* Daily Schedule List */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#121820]">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800/80">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {DAY_LABELS.find((d) => d.index === selectedDay)?.full} Schedule
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {dayBlocks.length} blocks · {formatMinutesToDuration(totalScheduledMins)}
          </span>
        </div>

        {dayBlocks.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              No blocks scheduled for this day
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Add a timetable block or switch to another active plan.
            </p>
            <button
              type="button"
              onClick={() => onAddBlock(selectedDay)}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500"
            >
              <Plus className="h-4 w-4" />
              Add Block
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {dayBlocks.map((block) => {
              const isDone = completedIds.includes(block.id);
              const isCurrent = activeBlock?.id === block.id;
              const isExpanded = expandedBlockId === block.id;
              const catMeta = CATEGORY_META[block.category];
              const challengeShort =
                CHALLENGE_MODES.find((c) => c.id === block.challengeMode)?.short ?? 'Random';

              return (
                <div
                  key={block.id}
                  className={`transition-colors ${
                    isCurrent ? 'bg-blue-50/70 dark:bg-blue-950/20' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                    {/* Completion checkbox */}
                    <button
                      type="button"
                      onClick={() => onToggleBlockComplete(selectedDateKey, block.id)}
                      aria-label={isDone ? `Mark ${block.title} incomplete` : `Complete ${block.title}`}
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                        isDone
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 bg-white text-transparent hover:border-blue-500 dark:border-slate-700 dark:bg-slate-900'
                      }`}
                    >
                      <Check className="h-4 w-4" />
                    </button>

                    {/* Main row content */}
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedBlockId((prev) => (prev === block.id ? null : block.id))
                      }
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`truncate text-sm font-semibold ${
                            isDone
                              ? 'text-slate-400 line-through dark:text-slate-500'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {block.title}
                        </span>
                        {isCurrent && (
                          <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 shrink-0">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono tabular-nums">
                          {block.startTime} – {block.endTime}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={catMeta.colorText}>{catMeta.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          {block.alarmEnabled ? (
                            <>
                              <Bell className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                              <span>{challengeShort}</span>
                            </>
                          ) : (
                            <>
                              <BellOff className="h-3 w-3 text-slate-400" />
                              <span>Silent</span>
                            </>
                          )}
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditBlock(block)}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                      aria-label={`Edit ${block.title}`}
                      title="Edit block"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedBlockId((prev) => (prev === block.id ? null : block.id))
                      }
                      className="hidden h-10 w-8 shrink-0 items-center justify-center text-slate-400 sm:flex"
                      aria-label="Toggle block details"
                    >
                      <ChevronRight
                        className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                      />
                    </button>
                  </div>

                  {/* Expanded notes, subtasks & quick alarm test */}
                  {isExpanded && (
                    <div className="space-y-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-800/70 dark:bg-slate-900/40 sm:pl-[76px]">
                      {block.notes && (
                        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {block.notes}
                        </p>
                      )}
                      {block.subtasks.length > 0 && (
                        <ul className="space-y-1.5">
                          {block.subtasks.map((st) => (
                            <li key={st.id}>
                              <button
                                type="button"
                                onClick={() => onToggleSubtask(block.id, st.id)}
                                className="flex min-h-[36px] items-center gap-2 text-left text-xs text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                              >
                                {st.done ? (
                                  <CheckSquare className="h-4 w-4 shrink-0 text-emerald-500" />
                                ) : (
                                  <Square className="h-4 w-4 shrink-0 text-slate-400" />
                                )}
                                <span className={st.done ? 'line-through opacity-60' : ''}>
                                  {st.text}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onEditBlock(block)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit Plan
                        </button>
                        <button
                          type="button"
                          onClick={() => onTriggerTestAlarm(block)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <BellRing className="h-3.5 w-3.5 text-amber-500" />
                          Ring This Alarm Now
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
