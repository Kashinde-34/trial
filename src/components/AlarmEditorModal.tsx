import { useState } from 'react';
import { X, Trash2, Volume2 } from 'lucide-react';
import { AlarmToneId, ChallengeMode, CustomAlarm, DayIndex } from '../types';
import {
  ALARM_TONES,
  ALL_DAYS,
  CHALLENGE_MODES,
  DAY_LABELS,
  WEEKDAYS,
} from '../data/defaults';
import { audioEngine } from '../lib/audioEngine';
import { createId } from '../lib/timeUtils';

interface AlarmEditorModalProps {
  alarm: CustomAlarm | null;
  defaultTone: AlarmToneId;
  defaultChallengeMode: ChallengeMode;
  onSave: (alarm: CustomAlarm) => void;
  onDelete?: (alarmId: string) => void;
  onClose: () => void;
}

export function AlarmEditorModal({
  alarm,
  defaultTone,
  defaultChallengeMode,
  onSave,
  onDelete,
  onClose,
}: AlarmEditorModalProps) {
  const isEditing = alarm !== null;
  const [label, setLabel] = useState(alarm?.label ?? '');
  const [time, setTime] = useState(alarm?.time ?? '06:30');
  const [days, setDays] = useState<DayIndex[]>(alarm?.days ?? WEEKDAYS);
  const [tone, setTone] = useState<AlarmToneId>(alarm?.tone ?? defaultTone);
  const [challengeMode, setChallengeMode] = useState<ChallengeMode>(
    alarm?.challengeMode ?? defaultChallengeMode
  );
  const [requiredChallenges, setRequiredChallenges] = useState<number>(
    alarm?.requiredChallenges ?? 1
  );
  const [escalateVolume, setEscalateVolume] = useState(alarm?.escalateVolume ?? true);
  const [error, setError] = useState('');

  const toggleDay = (d: DayIndex) => {
    setDays((prev) =>
      prev.includes(d) ? prev.filter((item) => item !== d) : [...prev, d]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) {
      setError('Enter an alarm label.');
      return;
    }
    if (days.length === 0) {
      setError('Select at least one day.');
      return;
    }
    setError('');
    onSave({
      id: alarm?.id ?? createId('alm'),
      label: label.trim(),
      time,
      days,
      enabled: alarm?.enabled ?? true,
      tone,
      challengeMode,
      requiredChallenges: challengeMode === 'both' ? Math.max(2, requiredChallenges) : requiredChallenges,
      escalateVolume,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#121820] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700 sm:hidden" />

        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isEditing ? 'Edit Alarm' : 'New Wake-Up Alarm'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label="Close alarm editor"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form id="alarm-editor-form" onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Big Time Picker */}
          <div className="text-center">
            <label className="mb-2 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Alarm Time
            </label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="h-16 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-center font-mono text-3xl font-bold text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white tabular-nums"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Label
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Morning Wake-Up, Gym Departure"
              className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Repeat Days
              </label>
              <div className="flex items-center gap-3 text-xs text-blue-600 dark:text-blue-400">
                <button type="button" onClick={() => setDays(WEEKDAYS)} className="hover:underline">
                  Weekdays
                </button>
                <button type="button" onClick={() => setDays(ALL_DAYS)} className="hover:underline">
                  Every day
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {DAY_LABELS.map((d) => (
                <button
                  key={d.index}
                  type="button"
                  onClick={() => toggleDay(d.index)}
                  className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors ${
                    days.includes(d.index)
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700'
                  }`}
                >
                  {d.short}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Alarm Sound
            </label>
            <div className="flex gap-2">
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as AlarmToneId)}
                className="h-12 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {ALARM_TONES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} — {t.description}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => audioEngine.preview(tone)}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                title="Preview tone"
                aria-label="Preview alarm tone"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Required Wake-Up Verification
            </label>
            <div className="grid grid-cols-2 gap-2">
              {CHALLENGE_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setChallengeMode(m.id);
                    if (m.id === 'both' && requiredChallenges < 2) setRequiredChallenges(2);
                  }}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    challengeMode === m.id
                      ? 'border-blue-500 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="text-xs font-semibold">{m.name}</div>
                  <div className="mt-0.5 text-[11px] opacity-75">{m.short}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Tasks Required
              </label>
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRequiredChallenges(n)}
                    disabled={challengeMode === 'both' && n < 2}
                    className={`min-h-[38px] rounded-lg font-mono text-xs font-semibold transition-colors disabled:opacity-35 ${
                      requiredChallenges === n
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 dark:border-slate-800 dark:bg-slate-900">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Escalate vol.
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={escalateVolume}
                onClick={() => setEscalateVolume((v) => !v)}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                  escalateVolume ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                    escalateVolume ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}
        </form>

        <div className="flex items-center gap-3 border-t border-slate-200 bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-[#121820] pb-safe">
          {isEditing && onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete(alarm.id);
                onClose();
              }}
              className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 text-xs font-semibold text-red-600 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-400"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="alarm-editor-form"
            className="h-12 flex-[1.5] rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-500"
          >
            {isEditing ? 'Save Alarm' : 'Create Alarm'}
          </button>
        </div>
      </div>
    </div>
  );
}
