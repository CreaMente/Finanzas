import React, { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { MonthlyOverview, ResolvedPayment } from '../types/finance';
import {
  formatDop,
  getDaysInMonth,
  getMonthKey,
  parseMonthKey,
} from '../utils/finance';

interface CalendarViewProps {
  monthKey: string;
  overview: MonthlyOverview;
  today: Date;
  onTogglePaid: (payment: ResolvedPayment) => void;
  onEditPayment: (payment: ResolvedPayment) => void;
}

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  monthKey,
  overview,
  today,
  onTogglePaid,
  onEditPayment,
}) => {
  const { year, monthIndex } = parseMonthKey(monthKey);
  const totalDays = getDaysInMonth(year, monthIndex);
  const todayKey = getMonthKey(today);
  const isCurrentMonth = todayKey === monthKey;
  const todayDay = today.getDate();

  const [selectedDay, setSelectedDay] = useState<number>(
    isCurrentMonth ? todayDay : 15,
  );

  // Monday-first grid offset (0 = Mon ... 6 = Sun)
  const firstDayJs = new Date(year, monthIndex, 1).getDay();
  const leadingEmpty = (firstDayJs + 6) % 7;

  const paymentsByDay = useMemo(() => {
    const map = new Map<number, ResolvedPayment[]>();
    const all = [
      ...overview.quincena15.payments,
      ...overview.quincena30.payments,
    ];
    for (const item of all) {
      const list = map.get(item.effectiveDay) ?? [];
      list.push(item);
      map.set(item.effectiveDay, list);
    }
    return map;
  }, [overview]);

  const cells: (number | null)[] = [];
  for (let i = 0; i < leadingEmpty; i++) cells.push(null);
  for (let d = 1; d <= totalDays; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const selectedDayPayments = paymentsByDay.get(selectedDay) ?? [];

  return (
    <section
      aria-label="Calendario mensual de pagos"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">
          Calendario del mes
        </h2>
        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
            Quincena del 15
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
            Quincena del 30
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
            Vencido
          </span>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center">
        {WEEKDAYS.map((dayName) => (
          <div
            key={dayName}
            className="text-xs font-medium text-slate-500 py-1.5"
          >
            {dayName}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {cells.map((dayNum, idx) => {
          if (dayNum === null) {
            return (
              <div
                key={`empty-${idx}`}
                className="min-h-[54px] sm:min-h-[96px] rounded-lg bg-slate-50/50"
              />
            );
          }

          const items = paymentsByDay.get(dayNum) ?? [];
          const isToday = isCurrentMonth && dayNum === todayDay;
          const isSelected = dayNum === selectedDay;

          return (
            <div
              key={dayNum}
              onClick={() => setSelectedDay(dayNum)}
              className={`min-h-[54px] sm:min-h-[96px] rounded-lg border p-1.5 sm:p-2 flex flex-col gap-1 transition-colors cursor-pointer ${
                isToday
                  ? 'border-slate-900 bg-slate-50'
                  : isSelected
                    ? 'border-slate-400 bg-white'
                    : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs font-semibold tabular-nums px-1.5 py-0.5 rounded ${
                    isToday
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700'
                  }`}
                >
                  {dayNum}
                </span>
                {items.length > 0 && (
                  <span className="sm:hidden flex gap-0.5">
                    {items.slice(0, 3).map((item) => (
                      <span
                        key={item.template.id}
                        className={`w-1.5 h-1.5 rounded-full ${
                          item.isOverdue
                            ? 'bg-red-600'
                            : item.quincena === '15'
                              ? 'bg-blue-600'
                              : 'bg-orange-500'
                        }`}
                      />
                    ))}
                  </span>
                )}
              </div>

              {/* Desktop chips inside cell */}
              <div className="hidden sm:flex flex-col gap-1 overflow-hidden">
                {items.map((item) => {
                  const is15 = item.quincena === '15';
                  return (
                    <button
                      key={item.template.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePaid(item);
                      }}
                      title={`${item.template.name} — ${formatDop(item.effectiveDopAmount)} (clic para marcar pagado)`}
                      aria-label={`${item.template.name}, día ${dayNum}, ${formatDop(item.effectiveDopAmount)}, ${item.isPaid ? 'pagado' : 'pendiente'}`}
                      className={`w-full text-left px-1.5 py-1 rounded text-[11px] leading-tight border transition-colors flex items-center justify-between gap-1 ${
                        item.isOverdue
                          ? 'bg-red-50 border-red-200 text-red-800 hover:bg-red-100'
                          : item.isPaid
                            ? 'bg-slate-100 border-slate-200 text-slate-400 line-through'
                            : is15
                              ? 'bg-blue-50 border-blue-200 text-blue-900 hover:bg-blue-100'
                              : 'bg-orange-50 border-orange-200 text-orange-900 hover:bg-orange-100'
                      }`}
                    >
                      <span className="truncate font-medium">
                        {item.template.name}
                      </span>
                      <span className="shrink-0 font-mono-num flex items-center gap-0.5">
                        {item.isPaid && <Check className="w-2.5 h-2.5" />}
                        {Math.round(item.effectiveDopAmount).toLocaleString(
                          'es-DO',
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Day Detail (especially useful on mobile) */}
      <div className="pt-2 border-t border-slate-100 space-y-2">
        <h3 className="text-sm font-semibold text-slate-900">
          Pagos del día {selectedDay}
        </h3>
        {selectedDayPayments.length === 0 ? (
          <p className="text-xs text-slate-500">
            No tienes pagos programados para el día {selectedDay}.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {selectedDayPayments.map((item) => (
              <div
                key={item.template.id}
                className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50/50"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => onTogglePaid(item)}
                    aria-label={`Cambiar estado de ${item.template.name} desde calendario`}
                    className={`w-6 h-6 rounded border flex items-center justify-center shrink-0 ${
                      item.isPaid
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-white border-slate-300 text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium truncate ${
                        item.isPaid
                          ? 'line-through text-slate-400'
                          : 'text-slate-900'
                      }`}
                    >
                      {item.template.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      Quincena del {item.quincena}
                      {item.isOverdue ? ' · Vencido' : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-semibold font-mono-num text-slate-900">
                    {formatDop(item.effectiveDopAmount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onEditPayment(item)}
                    className="text-xs text-slate-600 hover:text-slate-900 underline"
                  >
                    Editar
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
