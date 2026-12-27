export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sun, 1 = Mon, ... 6 = Sat

export type BlockCategory =
  | 'deep-work'
  | 'study'
  | 'hardware'
  | 'meeting'
  | 'health'
  | 'routine'
  | 'break';

export type AlarmToneId = 'pulse' | 'siren' | 'chime' | 'klaxon';

export type ChallengeMode = 'random' | 'puzzle' | 'object' | 'both';

export type PuzzleDifficulty = 'standard' | 'hard' | 'engineer';

export type PuzzleType =
  | 'arithmetic'
  | 'binary'
  | 'logic-gate'
  | 'memory-grid'
  | 'sequence';

export interface SubtaskItem {
  id: string;
  text: string;
  done: boolean;
}

export interface TimeBlock {
  id: string;
  title: string;
  category: BlockCategory;
  startTime: string; // "HH:MM" 24-hour
  endTime: string; // "HH:MM" 24-hour
  days: DayIndex[];
  notes: string;
  subtasks: SubtaskItem[];
  alarmEnabled: boolean;
  alarmTone: AlarmToneId;
  challengeMode: ChallengeMode;
}

export interface TimetablePlan {
  id: string;
  name: string;
  description: string;
  blocks: TimeBlock[];
}

export interface CustomAlarm {
  id: string;
  label: string;
  time: string; // "HH:MM" 24-hour
  days: DayIndex[];
  enabled: boolean;
  tone: AlarmToneId;
  challengeMode: ChallengeMode;
  requiredChallenges: number; // 1 to 3
  escalateVolume: boolean;
}

export interface WakeLogEntry {
  id: string;
  alarmLabel: string;
  scheduledTime: string;
  completedAt: string; // ISO date string
  durationSeconds: number;
  methods: string[];
  targetObject?: string;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  defaultTone: AlarmToneId;
  puzzleDifficulty: PuzzleDifficulty;
  defaultChallengeMode: ChallengeMode;
  defaultRequiredChallenges: number;
  alarmVolume: number; // 0.2 to 1.0
  escalateVolume: boolean;
  vibrationEnabled: boolean;
  notificationsEnabled: boolean;
  householdObjects: string[];
  activePlanId: string;
  monitorActive: boolean;
}

export interface ActiveAlarmEvent {
  id: string;
  sourceType: 'block' | 'alarm' | 'test';
  sourceId: string;
  label: string;
  scheduledTime: string;
  tone: AlarmToneId;
  challengeMode: ChallengeMode;
  requiredChallenges: number;
  escalateVolume: boolean;
  startedAt: number; // epoch ms
}

export interface AppData {
  plans: TimetablePlan[];
  alarms: CustomAlarm[];
  completions: Record<string, string[]>; // "YYYY-MM-DD": [blockId, ...]
  wakeLogs: WakeLogEntry[];
  settings: AppSettings;
}

export type AppTab = 'today' | 'timetable' | 'alarms' | 'settings';
