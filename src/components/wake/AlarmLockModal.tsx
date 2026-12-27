import { useEffect, useMemo, useState } from 'react';
import { BellRing, CheckCircle2, Lock, Volume2 } from 'lucide-react';
import { ActiveAlarmEvent, PuzzleDifficulty } from '../../types';
import { audioEngine } from '../../lib/audioEngine';
import {
  showAlarmNotification,
  startVibrationLoop,
  stopVibrationLoop,
} from '../../lib/notifications';
import { PuzzleChallenge } from './PuzzleChallenge';
import { ObjectCameraChallenge } from './ObjectCameraChallenge';

interface AlarmLockModalProps {
  alarm: ActiveAlarmEvent;
  difficulty: PuzzleDifficulty;
  householdObjects: string[];
  alarmVolume: number;
  vibrationEnabled: boolean;
  onDismissVerified: (result: {
    alarm: ActiveAlarmEvent;
    durationSeconds: number;
    methods: string[];
    targetObject?: string;
  }) => void;
}

type ChallengeStep = 'puzzle' | 'object';

function buildChallengeQueue(mode: ActiveAlarmEvent['challengeMode'], count: number): ChallengeStep[] {
  const safeCount = Math.max(1, Math.min(3, count));
  if (mode === 'both') {
    const queue: ChallengeStep[] = ['puzzle', 'object'];
    while (queue.length < safeCount) {
      queue.push(queue.length % 2 === 0 ? 'puzzle' : 'object');
    }
    return queue;
  }
  if (mode === 'puzzle') {
    return Array.from({ length: safeCount }, () => 'puzzle');
  }
  if (mode === 'object') {
    return Array.from({ length: safeCount }, () => 'object');
  }
  // random mix
  return Array.from({ length: safeCount }, () => (Math.random() > 0.45 ? 'puzzle' : 'object'));
}

export function AlarmLockModal({
  alarm,
  difficulty,
  householdObjects,
  alarmVolume,
  vibrationEnabled,
  onDismissVerified,
}: AlarmLockModalProps) {
  const [queue, setQueue] = useState<ChallengeStep[]>(() =>
    buildChallengeQueue(alarm.challengeMode, alarm.requiredChallenges)
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [completedMethods, setCompletedMethods] = useState<string[]>([]);
  const [verifiedObject, setVerifiedObject] = useState<string | undefined>(undefined);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isUnlocked, setIsUnlocked] = useState(false);

  // Start alarm sound, vibration, and prevent accidental dismissal
  useEffect(() => {
    audioEngine.startAlarm(alarm.tone, alarm.escalateVolume, alarmVolume, alarm.label);
    if (vibrationEnabled) {
      startVibrationLoop();
    }
    showAlarmNotification(
      `Alarm: ${alarm.label}`,
      'Complete your wake-up verification challenge to turn off the alarm.'
    );

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      audioEngine.stop();
      stopVibrationLoop();
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [alarm, alarmVolume, vibrationEnabled]);

  useEffect(() => {
    if (isUnlocked) return;
    const timer = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - alarm.startedAt) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [alarm.startedAt, isUnlocked]);

  const activeStep = queue[stepIndex];
  const progressPct = useMemo(
    () => (queue.length > 0 ? Math.round((stepIndex / queue.length) * 100) : 0),
    [queue.length, stepIndex]
  );

  const handleStepComplete = (label: string, objectName?: string) => {
    const nextMethods = [...completedMethods, label];
    setCompletedMethods(nextMethods);
    if (objectName) setVerifiedObject(objectName);

    if (stepIndex + 1 >= queue.length) {
      // All wake-up checks passed — silence alarm
      audioEngine.stop();
      stopVibrationLoop();
      audioEngine.playSuccess();
      setIsUnlocked(true);
      const durationSeconds = Math.max(1, Math.floor((Date.now() - alarm.startedAt) / 1000));
      window.setTimeout(() => {
        onDismissVerified({
          alarm,
          durationSeconds,
          methods: nextMethods,
          targetObject: objectName ?? verifiedObject,
        });
      }, 1100);
    } else {
      setStepIndex((i) => i + 1);
    }
  };

  const handleFallbackToHardPuzzle = () => {
    setQueue((prev) => {
      const updated = [...prev];
      // Replace current camera step with 2 consecutive hard puzzles
      updated.splice(stepIndex, 1, 'puzzle', 'puzzle');
      return updated;
    });
  };

  const formatElapsed = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label={`Active alarm: ${alarm.label}`}
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[#070A0F] text-white pt-safe pb-safe"
    >
      {/* Top urgent banner — intentionally has NO close/dismiss button */}
      <div
        className={`border-b px-4 py-3 sm:px-6 ${
          isUnlocked
            ? 'border-emerald-500/30 bg-emerald-950/60'
            : 'border-red-500/30 bg-red-950/50'
        }`}
      >
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-600/20 text-red-400">
              {!isUnlocked && (
                <span className="animate-alarm-ring absolute inset-0 rounded-xl border-2 border-red-500" />
              )}
              {isUnlocked ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              ) : (
                <BellRing className="h-5 w-5 text-red-400" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-red-200/90">
                <Lock className="h-3 w-3" />
                <span>{isUnlocked ? 'Verified — alarm silenced' : 'Alarm locked until verified'}</span>
              </div>
              <h2 className="truncate text-base font-bold text-white">{alarm.label}</h2>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="font-mono text-lg font-bold text-white tabular-nums">
              {alarm.scheduledTime}
            </div>
            <div className="font-mono text-xs text-slate-400 tabular-nums">
              {formatElapsed(elapsedSec)}
            </div>
          </div>
        </div>
      </div>

      {/* Main challenge arena */}
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-6 sm:px-6">
        {isUnlocked ? (
          <div className="space-y-4 rounded-3xl border border-emerald-500/30 bg-emerald-950/20 p-8 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-400" />
            <h3 className="text-2xl font-bold text-white">You are awake!</h3>
            <p className="text-sm text-slate-300">
              Alarm silenced in{' '}
              <span className="font-mono font-semibold text-white tabular-nums">
                {formatElapsed(elapsedSec)}
              </span>
              . Have a focused day.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Step progress indicator */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  Task {stepIndex + 1} of {queue.length} ·{' '}
                  {activeStep === 'puzzle' ? 'Cognitive Puzzle' : 'Household Object Photo'}
                </span>
                <button
                  type="button"
                  onClick={() => audioEngine.unlock()}
                  className="inline-flex items-center gap-1 text-slate-400 hover:text-white"
                  title="Ensure audio is active"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Audio active</span>
                </button>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-blue-500 transition-all duration-300"
                  style={{ width: `${Math.max(8, progressPct)}%` }}
                />
              </div>
            </div>

            {/* Active Challenge Card */}
            <div className="rounded-3xl border border-slate-800 bg-[#11161F] p-5 shadow-2xl sm:p-6">
              {activeStep === 'puzzle' ? (
                <PuzzleChallenge
                  key={`puzzle-${stepIndex}-${queue.length}`}
                  difficulty={difficulty}
                  onComplete={(label) => handleStepComplete(label)}
                />
              ) : (
                <ObjectCameraChallenge
                  key={`object-${stepIndex}`}
                  householdObjects={householdObjects}
                  onComplete={(objName) => handleStepComplete(`Photo: ${objName}`, objName)}
                  onFallbackToHardPuzzle={handleFallbackToHardPuzzle}
                />
              )}
            </div>

            <p className="text-center text-xs text-slate-500">
              There is no snooze or dismiss button. Complete the task above to switch off the alarm.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
