import React, { useState } from 'react';
import { X } from 'lucide-react';
import { PAYMENT_CATEGORIES } from '../data/initialPayments';
import {
  Currency,
  FixedQuincena,
  PaymentKind,
  PaymentTemplate,
} from '../types/finance';
import { buildSlugId, convertUsdToDop, formatDop } from '../utils/finance';

interface PaymentModalProps {
  initialPayment?: PaymentTemplate | null;
  initialDayOverride?: number;
  activeMonthKey: string;
  usdRate: number;
  allowMonthOnlyDateEdit?: boolean;
  onClose: () => void;
  onSaveTemplate: (payment: PaymentTemplate) => void;
  onSaveMonthDayOnly?: (paymentId: string, day: number) => void;
  onDelete?: (paymentId: string) => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  initialPayment,
  initialDayOverride,
  activeMonthKey,
  usdRate,
  allowMonthOnlyDateEdit = false,
  onClose,
  onSaveTemplate,
  onSaveMonthDayOnly,
  onDelete,
}) => {
  const isEditing = Boolean(initialPayment);

  const [name, setName] = useState(initialPayment?.name ?? '');
  const [amountStr, setAmountStr] = useState(
    initialPayment ? String(initialPayment.amount) : '',
  );
  const [currency, setCurrency] = useState<Currency>(
    initialPayment?.currency ?? 'DOP',
  );
  const [dayStr, setDayStr] = useState(
    String(initialDayOverride || initialPayment?.day || 15),
  );
  const [category, setCategory] = useState(
    initialPayment?.category ?? PAYMENT_CATEGORIES[0],
  );
  const [isVariable, setIsVariable] = useState(
    initialPayment?.isVariable ?? false,
  );
  const [autoDebit, setAutoDebit] = useState(
    initialPayment?.autoDebit ?? false,
  );
  const [fixedQuincena, setFixedQuincena] = useState<FixedQuincena>(
    initialPayment?.fixedQuincena ?? 'auto',
  );
  const [kind, setKind] = useState<PaymentKind>(
    initialPayment?.kind ?? 'recurring',
  );
  const [dateScope, setDateScope] = useState<'all' | 'month'>('all');
  const [error, setError] = useState('');

  const parsedAmount = Number(amountStr) || 0;
  const convertedDop = convertUsdToDop(parsedAmount, usdRate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const numAmount = Number(amountStr);
    const numDay = Math.trunc(Number(dayStr));

    if (!cleanName) {
      setError('Escribe el nombre del pago.');
      return;
    }
    if (Number.isNaN(numAmount) || numAmount < 0) {
      setError('Escribe un monto válido.');
      return;
    }
    if (Number.isNaN(numDay) || numDay < 1 || numDay > 31) {
      setError('El día debe estar entre 1 y 31.');
      return;
    }

    if (
      isEditing &&
      initialPayment &&
      dateScope === 'month' &&
      onSaveMonthDayOnly
    ) {
      onSaveMonthDayOnly(initialPayment.id, numDay);
      onClose();
      return;
    }

    const template: PaymentTemplate = {
      id: initialPayment?.id ?? buildSlugId('pago'),
      name: cleanName,
      amount: numAmount,
      currency,
      day: numDay,
      category,
      isVariable,
      autoDebit,
      fixedQuincena,
      kind,
      monthKey: kind === 'once' ? initialPayment?.monthKey || activeMonthKey : '',
    };

    onSaveTemplate(template);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-0 sm:p-4"
    >
      <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2
            id="payment-modal-title"
            className="text-base font-semibold text-slate-900"
          >
            {isEditing ? 'Editar pago' : 'Agregar pago'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <p
              role="alert"
              className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
            >
              {error}
            </p>
          )}

          {/* Name */}
          <div className="space-y-1">
            <label
              htmlFor="pay-name"
              className="block text-xs font-medium text-slate-700"
            >
              Nombre del pago
            </label>
            <input
              id="pay-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Internet, Luz, Claude Pro"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
              autoFocus
            />
          </div>

          {/* Amount + RD$/US$ toggle */}
          <div className="space-y-1.5">
            <label
              htmlFor="pay-amount"
              className="block text-xs font-medium text-slate-700"
            >
              Monto
            </label>
            <div className="flex items-stretch gap-2">
              <div className="flex-1 flex items-center border border-slate-300 focus-within:border-slate-900 rounded-lg px-3 py-2">
                <span className="text-xs font-medium text-slate-500 mr-2">
                  {currency === 'USD' ? 'US$' : 'RD$'}
                </span>
                <input
                  id="pay-amount"
                  type="number"
                  step="any"
                  min="0"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  placeholder="0"
                  className="w-full text-sm font-semibold font-mono-num focus:outline-none"
                />
              </div>

              <div
                role="group"
                aria-label="Moneda del pago"
                className="flex p-1 bg-slate-100 rounded-lg shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setCurrency('DOP')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    currency === 'DOP'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  RD$
                </button>
                <button
                  type="button"
                  onClick={() => setCurrency('USD')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    currency === 'USD'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  US$
                </button>
              </div>
            </div>

            {currency === 'USD' && (
              <p className="text-xs text-blue-700 font-medium font-mono-num">
                Equivale a {formatDop(convertedDop)} (tasa: 1 US$ = RD${' '}
                {usdRate})
              </p>
            )}
          </div>

          {/* Day & Category */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="pay-day"
                className="block text-xs font-medium text-slate-700"
              >
                Día del mes (1–31)
              </label>
              <input
                id="pay-day"
                type="number"
                min="1"
                max="31"
                value={dayStr}
                onChange={(e) => setDayStr(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="pay-category"
                className="block text-xs font-medium text-slate-700"
              >
                Categoría
              </label>
              <select
                id="pay-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-slate-900"
              >
                {PAYMENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Optional month-only day edit */}
          {isEditing &&
            allowMonthOnlyDateEdit &&
            initialPayment?.kind === 'recurring' && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                <p className="text-xs font-medium text-slate-700">
                  ¿Cómo guardar los cambios?
                </p>
                <div className="flex flex-col sm:flex-row gap-2 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="dateScope"
                      checked={dateScope === 'all'}
                      onChange={() => setDateScope('all')}
                    />
                    <span>Guardar en el pago recurrente</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="dateScope"
                      checked={dateScope === 'month'}
                      onChange={() => setDateScope('month')}
                    />
                    <span>Cambiar solo el día para este mes</span>
                  </label>
                </div>
              </div>
            )}

          {/* Frequency & Quincena */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="pay-kind"
                className="block text-xs font-medium text-slate-700"
              >
                Frecuencia
              </label>
              <select
                id="pay-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as PaymentKind)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-slate-900"
              >
                <option value="recurring">Recurrente cada mes</option>
                <option value="once">Pago único (solo este mes)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="pay-quincena"
                className="block text-xs font-medium text-slate-700"
              >
                Quincena
              </label>
              <select
                id="pay-quincena"
                value={fixedQuincena}
                onChange={(e) =>
                  setFixedQuincena(e.target.value as FixedQuincena)
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-slate-900"
              >
                <option value="auto">Automática (según día)</option>
                <option value="15">Fijar en Quincena del 15</option>
                <option value="30">Fijar en Quincena del 30</option>
              </select>
            </div>
          </div>

          {/* Switches */}
          <div className="space-y-2.5 pt-1">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isVariable}
                onChange={(e) => setIsVariable(e.target.checked)}
                className="mt-0.5 rounded border-slate-300"
              />
              <span className="text-xs text-slate-700">
                <strong className="font-medium text-slate-900">
                  Monto variable (≈ estimado)
                </strong>
                <span className="block text-slate-500">
                  Cambia cada mes (ej. Luz o Gasolina). Podrás confirmar el
                  monto real.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={autoDebit}
                onChange={(e) => setAutoDebit(e.target.checked)}
                className="mt-0.5 rounded border-slate-300"
              />
              <span className="text-xs text-slate-700">
                <strong className="font-medium text-slate-900">
                  Débito automático
                </strong>
                <span className="block text-slate-500">
                  Se marca como pagado automáticamente cuando llega su día.
                </span>
              </span>
            </label>
          </div>

          {/* Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
            {isEditing && initialPayment && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(initialPayment.id);
                  onClose();
                }}
                className="px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              >
                Eliminar pago
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
              >
                {isEditing ? 'Guardar cambios' : 'Agregar pago'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
