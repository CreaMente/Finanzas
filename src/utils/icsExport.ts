import { PaymentTemplate } from '../types/finance';
import { formatDop, formatUsd } from './finance';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function escapeIcs(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

export function generateRemindersIcs(
  payments: PaymentTemplate[],
  usdRate: number,
  referenceDate: Date = new Date(),
): string {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth() + 1;
  const stamp = `${year}${pad2(month)}${pad2(referenceDate.getDate())}T000000Z`;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mis Finanzas Quincenales//ES',
    'CALSCALE:GREGORIAN',
  ];

  for (const p of payments) {
    if (p.kind !== 'recurring') continue;
    const clampedDay = Math.min(p.day, new Date(year, month, 0).getDate());
    const dtStart = `${year}${pad2(month)}${pad2(clampedDay)}`;
    const rrule =
      p.day >= 29
        ? 'RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30;BYSETPOS=-1'
        : `RRULE:FREQ=MONTHLY;BYMONTHDAY=${p.day}`;

    const amountLabel =
      p.currency === 'USD'
        ? `${formatUsd(p.amount)} (~${formatDop(p.amount * usdRate)})`
        : formatDop(p.amount);

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${p.id}@finanzas-quincenales`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART;VALUE=DATE:${dtStart}`);
    lines.push(rrule);
    lines.push(`SUMMARY:${escapeIcs(`Pagar: ${p.name} (${amountLabel})`)}`);
    // 2 days before at 10:00 AM -> -P2D + 10h = -PT38H from midnight
    lines.push('BEGIN:VALARM');
    lines.push('ACTION:DISPLAY');
    lines.push(`DESCRIPTION:${escapeIcs(`En 2 días vence: ${p.name}`)}`);
    lines.push('TRIGGER:-PT38H');
    lines.push('END:VALARM');
    // Same day at 10:00 AM -> +PT10H from midnight
    lines.push('BEGIN:VALARM');
    lines.push('ACTION:DISPLAY');
    lines.push(`DESCRIPTION:${escapeIcs(`Hoy vence: ${p.name}`)}`);
    lines.push('TRIGGER:PT10H');
    lines.push('END:VALARM');
    lines.push('END:VEVENT');
  }

  // Biweekly summary reminders on days 1 and 16 at 10:00 AM
  const firstMonthStart = `${year}${pad2(month)}01`;
  lines.push('BEGIN:VEVENT');
  lines.push('UID:resumen-quincena-1@finanzas-quincenales');
  lines.push(`DTSTAMP:${stamp}`);
  lines.push(`DTSTART;VALUE=DATE:${firstMonthStart}`);
  lines.push('RRULE:FREQ=MONTHLY;BYMONTHDAY=1,16');
  lines.push('SUMMARY:Revisar pagos pendientes de la quincena');
  lines.push('BEGIN:VALARM');
  lines.push('ACTION:DISPLAY');
  lines.push('DESCRIPTION:Inicio de quincena: revisa tus pagos pendientes');
  lines.push('TRIGGER:PT10H');
  lines.push('END:VALARM');
  lines.push('END:VEVENT');

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
