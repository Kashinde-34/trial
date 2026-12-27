import { useRef, useState } from 'react';
import {
  Bell,
  Download,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { AlarmToneId, AppSettings, PuzzleDifficulty, WakeLogEntry } from '../../types';
import { ALARM_TONES } from '../../data/defaults';
import { audioEngine } from '../../lib/audioEngine';
import { NotificationState } from '../../lib/notifications';
import { PWAInstallButton } from '../PWAInstallBanner';

interface SettingsViewProps {
  settings: AppSettings;
  wakeLogs: WakeLogEntry[];
  notificationState: NotificationState;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onRequestNotifications: () => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => void;
  onClearLogs: () => void;
  onResetDefaults: () => void;
}

export function SettingsView({
  settings,
  wakeLogs,
  notificationState,
  onUpdateSettings,
  onRequestNotifications,
  onExportJson,
  onImportJson,
  onClearLogs,
  onResetDefaults,
}: SettingsViewProps) {
  const [newObject, setNewObject] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const addHouseholdObject = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newObject.trim();
    if (!cleaned) return;
    if (settings.householdObjects.some((item) => item.toLowerCase() === cleaned.toLowerCase())) {
      setNewObject('');
      return;
    }
    onUpdateSettings({
      householdObjects: [...settings.householdObjects, cleaned],
    });
    setNewObject('');
  };

  const removeHouseholdObject = (item: string) => {
    if (settings.householdObjects.length <= 1) return;
    onUpdateSettings({
      householdObjects: settings.householdObjects.filter((o) => o !== item),
    });
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onImportJson(String(reader.result || ''));
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings &amp; Install
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Customize alarm behavior, household verification items, theme, and phone installation.
        </p>
      </div>

      {/* Android & iOS Install + Offline APK Card */}
      <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#121820] sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="max-w-lg">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Install Offline on Android &amp; iOS
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              All alarm audio files (.wav), timetables, and puzzles are cached locally for 100%
              offline use. Install directly to your home screen, or compile a standalone Android APK
              with the included Capacitor project.
            </p>
          </div>
          <div className="shrink-0">
            <PWAInstallButton />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 text-xs dark:border-slate-800/80 sm:grid-cols-2">
          <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-900/60">
            <p className="font-semibold text-slate-900 dark:text-white">
              Build APK on GitHub (no Android Studio)
            </p>
            <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
              Push this repo to GitHub and run the included{' '}
              <span className="font-mono text-slate-900 dark:text-slate-200">
                Build Offline Android APK
              </span>{' '}
              Actions workflow to download <span className="font-mono">app-debug.apk</span>.
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-900/60">
            <p className="font-semibold text-slate-900 dark:text-white">Build APK Locally</p>
            <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
              With Java 17 &amp; Android SDK installed, run{' '}
              <span className="font-mono text-slate-900 dark:text-slate-200">./build-apk.sh</span>{' '}
              to bundle the offline web app and WAV alarm sounds into an APK.
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Appearance & Alarm Defaults */}
        <section className="space-y-5 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#121820] sm:p-6">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Display &amp; Alarm Defaults
          </h2>

          {/* Theme */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">Theme</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Dark mode reduces glare on bedside tables.
              </p>
            </div>
            <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'light' })}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                  settings.theme === 'light'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                Light
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'dark' })}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                  settings.theme === 'dark'
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                Dark
              </button>
            </div>
          </div>

          {/* Puzzle Difficulty */}
          <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800/80">
            <label className="text-sm font-medium text-slate-900 dark:text-white">
              Puzzle Difficulty
            </label>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {(['standard', 'hard', 'engineer'] as PuzzleDifficulty[]).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => onUpdateSettings({ puzzleDifficulty: diff })}
                  className={`min-h-[40px] rounded-lg text-xs font-semibold capitalize transition-colors ${
                    settings.puzzleDifficulty === diff
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>
          </div>

          {/* Default Tone & Master Volume */}
          <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800/80">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-slate-900 dark:text-white">
                Master Alarm Volume
              </label>
              <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                {Math.round(settings.alarmVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.25}
              max={1}
              step={0.05}
              value={settings.alarmVolume}
              onChange={(e) => onUpdateSettings({ alarmVolume: Number(e.target.value) })}
              className="h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-blue-600 dark:bg-slate-700"
              aria-label="Master alarm volume"
            />

            <label className="block pt-1 text-sm font-medium text-slate-900 dark:text-white">
              Default Offline Alarm Sound
            </label>
            <div className="flex gap-2">
              <select
                value={settings.defaultTone}
                onChange={(e) => onUpdateSettings({ defaultTone: e.target.value as AlarmToneId })}
                className="h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {ALARM_TONES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => audioEngine.preview(settings.defaultTone, settings.alarmVolume)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                aria-label="Preview default alarm tone"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              {ALARM_TONES.map((tone) => (
                <button
                  key={tone.id}
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ defaultTone: tone.id });
                    audioEngine.preview(tone.id, settings.alarmVolume);
                  }}
                  className={`flex min-h-[40px] items-center justify-between rounded-xl border px-3 text-xs font-medium transition-colors ${
                    settings.defaultTone === tone.id
                      ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  <span className="truncate">{tone.name}</span>
                  <Volume2 className="h-3.5 w-3.5 shrink-0 opacity-75" />
                </button>
              ))}
            </div>
          </div>

          {/* Vibration & Notifications */}
          <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800/80">
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-medium text-slate-900 dark:text-white">
                Android Vibration Alert
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.vibrationEnabled}
                onClick={() => onUpdateSettings({ vibrationEnabled: !settings.vibrationEnabled })}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                  settings.vibrationEnabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                    settings.vibrationEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">Notifications</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Permission: {notificationState}
                </p>
              </div>
              {notificationState !== 'granted' && notificationState !== 'unsupported' ? (
                <button
                  type="button"
                  onClick={onRequestNotifications}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  <Bell className="h-3.5 w-3.5" />
                  Enable
                </button>
              ) : (
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 capitalize">
                  {notificationState === 'granted' ? 'Enabled' : 'Not supported'}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Household Object Pool Editor */}
        <section className="flex flex-col space-y-4 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#121820] sm:p-6">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Household Objects Pool ({settings.householdObjects.length})
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Add items located outside your bedroom so the alarm forces you to physically get up.
            </p>
          </div>

          <form onSubmit={addHouseholdObject} className="flex gap-2">
            <input
              type="text"
              value={newObject}
              onChange={(e) => setNewObject(e.target.value)}
              placeholder="e.g. Kettle, Bathroom Mirror, Plant"
              className="h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="inline-flex h-11 items-center gap-1 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500 shrink-0"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {settings.householdObjects.map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <span>{item}</span>
                {settings.householdObjects.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeHouseholdObject(item)}
                    className="text-slate-400 hover:text-red-500"
                    aria-label={`Remove ${item}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </span>
            ))}
          </div>
        </section>
      </div>

      {/* Wake-Up History Log */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#121820]">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800/80">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Verified Wake-Up Log
          </h2>
          {wakeLogs.length > 0 && (
            <button
              type="button"
              onClick={onClearLogs}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear log
            </button>
          )}
        </div>

        {wakeLogs.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No completed wake-up checks yet. Test an alarm to verify your setup.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Completed</th>
                  <th className="px-5 py-3 font-medium">Alarm</th>
                  <th className="px-5 py-3 font-medium">Verified Via</th>
                  <th className="px-5 py-3 text-right font-medium">Time to Wake</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {wakeLogs.slice(0, 15).map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-5 py-3 font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {new Date(entry.completedAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                      })}{' '}
                      ·{' '}
                      {new Date(entry.completedAt).toLocaleTimeString(undefined, {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">
                      {entry.alarmLabel}
                    </td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-300">
                      {entry.methods.join(' · ')}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                      {entry.durationSeconds}s
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Data Backup & Reset */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#121820]">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Backup &amp; Sync File</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Export all timetables and alarms as JSON to transfer between Android and iOS devices.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImport}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Upload className="h-3.5 w-3.5" />
            Import Backup
          </button>
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            Export Backup
          </button>
          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 text-xs font-semibold text-red-600 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
        </div>
      </section>
    </div>
  );
}
