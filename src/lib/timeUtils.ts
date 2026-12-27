import { CustomAlarm, DayIndex, TimeBlock, WakeLogEntry } from '../types';

export function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function formatMinutesToDuration(mins: number): string {
  if (mins <= 0) return '0m';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatClockTime(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function formatHHMM(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDaySummary(days: DayIndex[]): string {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 7) return 'Every day';
  if (sorted.length === 5 && sorted.every((d, i) => d === i + 1)) return 'Mon – Fri';
  if (sorted.length === 2 && sorted[0] === 0 && sorted[1] === 6) return 'Weekends';
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return sorted.map((d) => names[d]).join(', ');
}

export function getBlockDurationMinutes(block: TimeBlock): number {
  const start = parseTimeToMinutes(block.startTime);
  const end = parseTimeToMinutes(block.endTime);
  if (end >= start) return end - start;
  return 24 * 60 - start + end;
}

export function sortBlocksByTime(blocks: TimeBlock[]): TimeBlock[] {
  return [...blocks].sort((a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime));
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h >= 24) {
    const days = Math.floor(h / 24);
    const remH = h % 24;
    return `${days}d ${remH}h`;
  }
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${String(s).padStart(2, '0')}s`;
  return `${s}s`;
}

export interface NextAlarmSummary {
  label: string;
  time: string;
  targetDate: Date;
  msUntil: number;
  sourceType: 'alarm' | 'block';
}

export function findNextAlarm(
  now: Date,
  alarms: CustomAlarm[],
  blocks: TimeBlock[]
): NextAlarmSummary | null {
  let best: NextAlarmSummary | null = null;

  const consider = (label: string, hhmm: string, days: DayIndex[], sourceType: 'alarm' | 'block') => {
    if (!days.length) return;
    const [hh, mm] = hhmm.split(':').map(Number);
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) return;

    for (let offset = 0; offset < 8; offset++) {
      const candidate = new Date(now);
      candidate.setDate(now.getDate() + offset);
      candidate.setHours(hh, mm, 0, 0);
      const dayIdx = candidate.getDay() as DayIndex;
      if (!days.includes(dayIdx)) continue;
      const diff = candidate.getTime() - now.getTime();
      if (diff <= 1000) continue;
      if (!best || diff < best.msUntil) {
        best = {
          label,
          time: hhmm,
          targetDate: candidate,
          msUntil: diff,
          sourceType,
        };
      }
      break;
    }
  };

  for (const a of alarms) {
    if (a.enabled) consider(a.label, a.time, a.days, 'alarm');
  }
  for (const b of blocks) {
    if (b.alarmEnabled) consider(b.title, b.startTime, b.days, 'block');
  }

  return best;
}

export function calculateWakeStreak(logs: WakeLogEntry[]): number {
  if (!logs.length) return 0;
  const days = new Set(
    logs.map((entry) => getDateKey(new Date(entry.completedAt)))
  );
  let streak = 0;
  const cursor = new Date();
  // Allow streak to continue if today hasn't been logged yet
  if (!days.has(getDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (days.has(getDateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
