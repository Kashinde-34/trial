export type NotificationState = 'granted' | 'denied' | 'default' | 'unsupported';

export function getNotificationPermission(): NotificationState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return 'denied';
  }
}

export function showAlarmNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready
        .then((reg) => {
          reg.showNotification(title, {
            body,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            tag: 'chronogrid-alarm',
            requireInteraction: true,
          } as NotificationOptions);
        })
        .catch(() => {
          new Notification(title, { body, icon: '/pwa-192x192.png', requireInteraction: true });
        });
    } else {
      new Notification(title, { body, icon: '/pwa-192x192.png', requireInteraction: true });
    }
  } catch {
    // Ignore notification display failures inside restricted sandboxes
  }
}

let vibrationTimer: number | null = null;

export function startVibrationLoop(): void {
  stopVibrationLoop();
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate([500, 200, 500, 200, 800]);
    vibrationTimer = window.setInterval(() => {
      try {
        navigator.vibrate([500, 200, 500, 200, 800]);
      } catch {
        // No-op
      }
    }, 2400);
  } catch {
    // No-op
  }
}

export function stopVibrationLoop(): void {
  if (vibrationTimer !== null) {
    clearInterval(vibrationTimer);
    vibrationTimer = null;
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(0);
    } catch {
      // No-op
    }
  }
}

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

let wakeLockSentinel: WakeLockSentinelLike | null = null;

export async function requestWakeLock(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return false;
  try {
    const nav = navigator as unknown as {
      wakeLock: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    wakeLockSentinel = await nav.wakeLock.request('screen');
    return true;
  } catch {
    return false;
  }
}

export async function releaseWakeLock(): Promise<void> {
  if (!wakeLockSentinel) return;
  try {
    await wakeLockSentinel.release();
  } catch {
    // Ignore release failure
  }
  wakeLockSentinel = null;
}
