import { AppData } from '../types';
import { createDefaultAppData } from '../data/defaults';

const STORAGE_KEY = 'chronogrid_app_data_v1';

export function loadAppData(): AppData {
  const defaults = createDefaultAppData();
  if (typeof window === 'undefined') return defaults;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AppData>;

    const plans = Array.isArray(parsed.plans) && parsed.plans.length > 0 ? parsed.plans : defaults.plans;
    const activePlanId =
      parsed.settings?.activePlanId && plans.some((p) => p.id === parsed.settings?.activePlanId)
        ? parsed.settings.activePlanId
        : plans[0].id;

    return {
      plans,
      alarms: Array.isArray(parsed.alarms) ? parsed.alarms : defaults.alarms,
      completions: parsed.completions && typeof parsed.completions === 'object' ? parsed.completions : {},
      wakeLogs: Array.isArray(parsed.wakeLogs) ? parsed.wakeLogs : [],
      settings: {
        ...defaults.settings,
        ...(parsed.settings || {}),
        activePlanId,
        householdObjects:
          Array.isArray(parsed.settings?.householdObjects) && parsed.settings.householdObjects.length > 0
            ? parsed.settings.householdObjects
            : defaults.settings.householdObjects,
      },
    };
  } catch {
    return defaults;
  }
}

export function saveAppData(data: AppData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function exportAppDataJson(data: AppData): string {
  return JSON.stringify(
    {
      app: 'ChronoGrid',
      version: 1,
      exportedAt: new Date().toISOString(),
      data,
    },
    null,
    2
  );
}

export function parseImportedAppData(rawText: string): AppData | null {
  try {
    const parsed = JSON.parse(rawText) as { data?: Partial<AppData> } & Partial<AppData>;
    const candidate = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
    if (!Array.isArray(candidate.plans) || candidate.plans.length === 0) {
      return null;
    }
    const defaults = createDefaultAppData();
    const activePlanId =
      candidate.settings?.activePlanId &&
      candidate.plans.some((p) => p.id === candidate.settings?.activePlanId)
        ? candidate.settings.activePlanId
        : candidate.plans[0].id;

    return {
      plans: candidate.plans,
      alarms: Array.isArray(candidate.alarms) ? candidate.alarms : defaults.alarms,
      completions:
        candidate.completions && typeof candidate.completions === 'object' ? candidate.completions : {},
      wakeLogs: Array.isArray(candidate.wakeLogs) ? candidate.wakeLogs : [],
      settings: {
        ...defaults.settings,
        ...(candidate.settings || {}),
        activePlanId,
        householdObjects:
          Array.isArray(candidate.settings?.householdObjects) &&
          candidate.settings.householdObjects.length > 0
            ? candidate.settings.householdObjects
            : defaults.settings.householdObjects,
      },
    };
  } catch {
    return null;
  }
}
