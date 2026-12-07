import { ResolvedPayment } from '../types/finance';
import { formatDop, formatRelativeDays } from './finance';

const NOTIFIED_STORAGE_KEY = 'mis-finanzas-notified-v1';

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (!isNotificationSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

export async function notifyDueSoonPayments(
  alerts: ResolvedPayment[],
  todayIso: string,
): Promise<number> {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return 0;
  }
  if (alerts.length === 0) return 0;

  let alreadyNotified: Record<string, string> = {};
  try {
    alreadyNotified = JSON.parse(
      window.localStorage.getItem(NOTIFIED_STORAGE_KEY) || '{}',
    ) as Record<string, string>;
  } catch {
    alreadyNotified = {};
  }

  let sentCount = 0;
  const nextMap: Record<string, string> = { ...alreadyNotified };

  for (const item of alerts) {
    const key = `${todayIso}__${item.template.id}`;
    if (nextMap[key]) continue;

    const title = `Pago próximo: ${item.template.name}`;
    const body = `${formatRelativeDays(item.daysUntil)} · ${formatDop(
      item.remainingAmountDop,
    )} (Quincena del ${item.quincena})`;

    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(title, {
            body,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            tag: key,
          });
          nextMap[key] = '1';
          sentCount += 1;
          continue;
        }
      }
      new Notification(title, { body, icon: '/pwa-192x192.png' });
      nextMap[key] = '1';
      sentCount += 1;
    } catch {
      // Ignore browser blocks on synthetic notification
    }
  }

  try {
    window.localStorage.setItem(NOTIFIED_STORAGE_KEY, JSON.stringify(nextMap));
  } catch {
    // Ignore storage error
  }
  return sentCount;
}
