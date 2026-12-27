import { useState } from 'react';
import { X, Trash2, Plus, Copy, Volume2 } from 'lucide-react';
import {
  AlarmToneId,
  BlockCategory,
  ChallengeMode,
  DayIndex,
  SubtaskItem,
  TimeBlock,
} from '../types';
import {
  ALARM_TONES,
  ALL_DAYS,
  CATEGORY_META,
  CHALLENGE_MODES,
  DAY_LABELS,
  WEEKDAYS,
} from '../data/defaults';
import { audioEngine } from '../lib/audioEngine';
import { createId } from '../lib/timeUtils';

interface BlockEditorModalProps {
  block: TimeBlock | null; // null = create new
  defaultDay?: DayIndex;
  defaultTone: AlarmToneId;
  defaultChallengeMode: ChallengeMode;
  onSave: (block: TimeBlock) => void;
  onDelete?: (blockId: string) => void;
  onDuplicate?: (block: TimeBlock) => void;
  onClose: () => void;
}

export function BlockEditorModal({
  block,
  defaultDay,
  defaultTone,
  defaultChallengeMode,
  onSave,
  onDelete,
  onDuplicate,
  onClose,
}: BlockEditorModalProps) {
  const isEditing = block !== null;
  const [title, setTitle] = useState(block?.title ?? '');
  const [category, setCategory] = useState<BlockCategory>(block?.category ?? 'deep-work');
  const [startTime, setStartTime] = useState(block?.startTime ?? '09:00');
  const [endTime, setEndTime] = useState(block?.endTime ?? '10:30');
  const [days, setDays] = useState<DayIndex[]>(
    block?.days ?? (defaultDay !== undefined ? [defaultDay] : WEEKDAYS)
  );
  const [notes, setNotes] = useState(block?.notes ?? '');
  const [subtasks, setSubtasks] = useState<SubtaskItem[]>(block?.subtasks ?? []);
  const [newSubtask, setNewSubtask] = useState('');
  const [alarmEnabled, setAlarmEnabled] = useState(block?.alarmEnabled ?? true);
  const [alarmTone, setAlarmTone] = useState<AlarmToneId>(block?.alarmTone ?? defaultTone);
  const [challengeMode, setChallengeMode] = useState<ChallengeMode>(
    block?.challengeMode ?? defaultChallengeMode
  );
  const [error, setError] = useState('');

  const toggleDay = (d: DayIndex) => {
    setDays((prev) =>
      prev.includes(d) ? prev.filter((item) => item !== d) : [...prev, d]
    );
  };

  const addSubtask = () => {
    const trimmed = newSubtask.trim();
    if (!trimmed) return;
    setSubtasks((prev) => [...prev, { id: createId('sub'), text: trimmed, done: false }]);
    setNewSubtask('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Enter a block title.');
      return;
    }
    if (days.length === 0) {
      setError('Select at least one day.');
      return;
    }
    setError('');
    onSave({
      id: block?.id ?? createId('blk'),
      title: title.trim(),
      category,
      startTime,
      endTime,
      days,
      notes: notes.trim(),
      subtasks,
      alarmEnabled,
      alarmTone,
      challengeMode,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#121820] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isEditing ? 'Edit Timetable Block' : 'Add Timetable Block'}
          </h2>
          <div className="flex items-center gap-1">
            {isEditing && onDuplicate && (
              <button
                type="button"
                onClick={() => {
                  onDuplicate(block);
                  onClose();
                }}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                title="Duplicate block"
                aria-label="Duplicate block"
              >
                <Copy className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              aria-label="Close editor"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable form body */}
        <form id="block-editor-form" onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Title */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Block Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Operating Systems Lab, Deep Coding Sprint"
              className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500 dark:focus:bg-slate-900"
              autoFocus
            />
          </div>

          {/* Start / End Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Start Time
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                End Time
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white tabular-nums"
              />
            </div>
          </div>

          {/* Category */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Category
            </label>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(CATEGORY_META) as BlockCategory[]).map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`min-h-[38px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {CATEGORY_META[cat].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Days */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Repeat Days
              </label>
              <div className="flex items-center gap-3 text-xs text-blue-600 dark:text-blue-400">
                <button
                  type="button"
                  onClick={() => setDays(WEEKDAYS)}
                  className="hover:underline"
                >
                  Weekdays
                </button>
                <button
                  type="button"
                  onClick={() => setDays(ALL_DAYS)}
                  className="hover:underline"
                >
                  Every day
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {DAY_LABELS.map((d) => {
                const selected = days.includes(d.index);
                return (
                  <button
                    key={d.index}
                    type="button"
                    onClick={() => toggleDay(d.index)}
                    className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors ${
                      selected
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700'
                    }`}
                  >
                    {d.short}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Alarm & Challenge Configuration */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Block Start Alarm
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ring and lock screen until wake-up proof is solved.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={alarmEnabled}
                onClick={() => setAlarmEnabled((v) => !v)}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                  alarmEnabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                    alarmEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {alarmEnabled && (
              <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Alarm Tone
                  </label>
                  <div className="flex gap-1.5">
                    <select
                      value={alarmTone}
                      onChange={(e) => setAlarmTone(e.target.value as AlarmToneId)}
                      className="h-11 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      {ALARM_TONES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => audioEngine.preview(alarmTone)}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                      title="Preview tone"
                      aria-label="Preview alarm tone"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Unlock Challenge
                  </label>
                  <select
                    value={challengeMode}
                    onChange={(e) => setChallengeMode(e.target.value as ChallengeMode)}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    {CHALLENGE_MODES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Notes */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Notes / Plan Details
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Goals, deliverables, tools, or prep instructions..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500"
            />
          </div>

          {/* Subtasks */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Checklist Items
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSubtask();
                  }
                }}
                placeholder="Add step inside this block..."
                className="h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={addSubtask}
                className="inline-flex h-11 items-center gap-1 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </div>
            {subtasks.length > 0 && (
              <ul className="mt-2.5 space-y-1.5">
                {subtasks.map((st) => (
                  <li
                    key={st.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-200"
                  >
                    <span className="truncate">{st.text}</span>
                    <button
                      type="button"
                      onClick={() => setSubtasks((prev) => prev.filter((item) => item.id !== st.id))}
                      className="text-slate-400 hover:text-red-500"
                      aria-label="Remove item"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {error && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
          )}
        </form>

        {/* Pinned footer actions */}
        <div className="flex items-center gap-3 border-t border-slate-200 bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-[#121820] pb-safe">
          {isEditing && onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete(block.id);
                onClose();
              }}
              className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 text-xs font-semibold text-red-600 transition-colors hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-400 dark:hover:bg-red-950/60"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="block-editor-form"
            className="h-12 flex-[1.5] rounded-xl bg-blue-600 text-sm font-semibold text-white transition-colors hover:bg-blue-500"
          >
            {isEditing ? 'Save Changes' : 'Add Block'}
          </button>
        </div>
      </div>
    </div>
  );
}
