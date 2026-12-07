import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Coins,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  QuincenaSummary,
  ResolvedPayment,
  WorkspaceMode,
} from '../types/finance';
import { formatDop, formatRelativeDays, formatUsd } from '../utils/finance';

interface QuincenaColumnProps {
  summary: QuincenaSummary;
  mode: WorkspaceMode;
  partner1Name: string;
  partner2Name: string;
  onUpdateIncomeP1: (income: number) => void;
  onUpdateIncomeP2: (income: number) => void;
  onTogglePaid: (payment: ResolvedPayment) => void;
  onOpenAbono: (payment: ResolvedPayment) => void;
  onEditPayment: (payment: ResolvedPayment) => void;
  onDeletePayment: (paymentId: string) => void;
  onMoveQuincena: (
    payment: ResolvedPayment,
    target: '15' | '30',
    makePermanent: boolean,
  ) => void;
  onConfirmVariableAmount: (payment: ResolvedPayment, actualAmount: number) => void;
}

export const QuincenaColumn: React.FC<QuincenaColumnProps> = ({
  summary,
  mode,
  partner1Name,
  partner2Name,
  onUpdateIncomeP1,
  onUpdateIncomeP2,
  onTogglePaid,
  onOpenAbono,
  onEditPayment,
  onDeletePayment,
  onMoveQuincena,
  onConfirmVariableAmount,
}) => {
  const is15 = summary.quincena === '15';
  const targetOther = is15 ? '30' : '15';
  const title = is15 ? 'Quincena del 15' : 'Quincena del 30';

  const [incomeDraftP1, setIncomeDraftP1] = useState(String(summary.incomeP1));
  const [editingIncomeP1, setEditingIncomeP1] = useState(false);
  const [incomeDraftP2, setIncomeDraftP2] = useState(String(summary.incomeP2));
  const [editingIncomeP2, setEditingIncomeP2] = useState(false);
  const [variableEditId, setVariableEditId] = useState<string | null>(null);
  const [variableDraft, setVariableDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!editingIncomeP1) {
      setIncomeDraftP1(String(summary.incomeP1));
    }
  }, [summary.incomeP1, editingIncomeP1]);

  useEffect(() => {
    if (!editingIncomeP2) {
      setIncomeDraftP2(String(summary.incomeP2));
    }
  }, [summary.incomeP2, editingIncomeP2]);

  const commitIncomeP1 = () => {
    setEditingIncomeP1(false);
    const parsed = Number(incomeDraftP1.replace(/,/g, '').trim());
    if (!Number.isNaN(parsed) && parsed >= 0) {
      onUpdateIncomeP1(parsed);
    } else {
      setIncomeDraftP1(String(summary.incomeP1));
    }
  };

  const commitIncomeP2 = () => {
    setEditingIncomeP2(false);
    const parsed = Number(incomeDraftP2.replace(/,/g, '').trim());
    if (!Number.isNaN(parsed) && parsed >= 0) {
      onUpdateIncomeP2(parsed);
    } else {
      setIncomeDraftP2(String(summary.incomeP2));
    }
  };

  const accentBadgeClass = is15
    ? 'text-blue-700 bg-blue-50 border-blue-200'
    : 'text-orange-700 bg-orange-50 border-orange-200';
  const barFillClass =
    summary.usedPercent > 100
      ? 'bg-red-600'
      : is15
        ? 'bg-blue-600'
        : 'bg-orange-500';

  const clampedPercent = Math.min(100, Math.max(0, summary.usedPercent));

  return (
    <section
      aria-label={title}
      data-testid={`quincena-${summary.quincena}`}
      className="bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="p-4 sm:p-5 border-b border-slate-100 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                is15 ? 'bg-blue-600' : 'bg-orange-500'
              }`}
              aria-hidden="true"
            />
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          </div>

          {mode === 'individual' ? (
            <div className="flex items-center gap-2">
              <label
                htmlFor={`income-${summary.quincena}`}
                className="text-xs font-medium text-slate-500 whitespace-nowrap"
              >
                Ingreso
              </label>
              <div className="flex items-center gap-1 border border-slate-200 focus-within:border-slate-900 rounded-lg px-2.5 py-1 bg-slate-50">
                <span className="text-xs text-slate-500">RD$</span>
                <input
                  id={`income-${summary.quincena}`}
                  type="number"
                  min="0"
                  step="any"
                  value={incomeDraftP1}
                  onFocus={() => setEditingIncomeP1(true)}
                  onChange={(e) => setIncomeDraftP1(e.target.value)}
                  onBlur={commitIncomeP1}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                  aria-label={`Ingreso neto de la ${title}`}
                  className="w-24 bg-transparent text-sm font-semibold text-slate-900 font-mono-num text-right focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="text-right">
              <p className="text-[11px] text-slate-500">Ingreso combinado</p>
              <p className="text-sm font-semibold text-slate-900 font-mono-num">
                {formatDop(summary.income)}
              </p>
            </div>
          )}
        </div>

        {/* Couple Mode Individual Partner Incomes */}
        {mode === 'couple' && (
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex items-center justify-between gap-2 border border-slate-200 focus-within:border-slate-900 rounded-lg px-2.5 py-1.5 bg-slate-50">
              <label
                htmlFor={`income-p1-${summary.quincena}`}
                className="text-xs text-slate-600 truncate"
              >
                {partner1Name}
              </label>
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[11px] text-slate-400">RD$</span>
                <input
                  id={`income-p1-${summary.quincena}`}
                  type="number"
                  min="0"
                  step="any"
                  value={incomeDraftP1}
                  onFocus={() => setEditingIncomeP1(true)}
                  onChange={(e) => setIncomeDraftP1(e.target.value)}
                  onBlur={commitIncomeP1}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                  aria-label={`Ingreso de ${partner1Name} en ${title}`}
                  className="w-20 bg-transparent text-xs font-semibold text-slate-900 font-mono-num text-right focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border border-slate-200 focus-within:border-slate-900 rounded-lg px-2.5 py-1.5 bg-slate-50">
              <label
                htmlFor={`income-p2-${summary.quincena}`}
                className="text-xs text-slate-600 truncate"
              >
                {partner2Name}
              </label>
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[11px] text-slate-400">RD$</span>
                <input
                  id={`income-p2-${summary.quincena}`}
                  type="number"
                  min="0"
                  step="any"
                  value={incomeDraftP2}
                  onFocus={() => setEditingIncomeP2(true)}
                  onChange={(e) => setIncomeDraftP2(e.target.value)}
                  onBlur={commitIncomeP2}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                  aria-label={`Ingreso de ${partner2Name} en ${title}`}
                  className="w-20 bg-transparent text-xs font-semibold text-slate-900 font-mono-num text-right focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Uso del ingreso de la quincena
            </span>
            <span className="font-medium text-slate-700 tabular-nums">
              {summary.usedPercent}% usado
            </span>
          </div>
          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-200 ${barFillClass}`}
              style={{ width: `${clampedPercent}%` }}
            />
          </div>
        </div>

        {/* Metrics row */}
        <div className="grid grid-cols-4 gap-2 pt-1 text-left">
          <div>
            <p className="text-[11px] text-slate-500">Total pagos</p>
            <p className="text-sm font-semibold text-slate-900 font-mono-num">
              {formatDop(summary.total)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">Pagado</p>
            <p className="text-sm font-semibold text-emerald-700 font-mono-num">
              {formatDop(summary.paid)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">Pendiente</p>
            <p className="text-sm font-semibold text-slate-900 font-mono-num">
              {formatDop(summary.pending)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500">Te queda</p>
            <p
              className={`text-sm font-semibold font-mono-num ${
                summary.remaining < 0 ? 'text-red-600' : 'text-slate-900'
              }`}
            >
              {formatDop(summary.remaining)}
            </p>
          </div>
        </div>
      </div>

      {/* Payment List */}
      <div className="divide-y divide-slate-100 flex-1">
        {summary.payments.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No hay pagos asignados a esta quincena.
          </div>
        ) : (
          summary.payments.map((item) => {
            const { template } = item;
            const isEditingVar = variableEditId === template.id;
            const abonoPercent =
              item.effectiveDopAmount > 0
                ? Math.min(
                    100,
                    Math.round(
                      (item.paidAmountDop / item.effectiveDopAmount) * 100,
                    ),
                  )
                : 0;

            return (
              <div
                key={template.id}
                data-testid={`payment-row-${template.id}`}
                className={`px-4 sm:px-5 py-3.5 transition-colors ${
                  item.isOverdue
                    ? 'bg-red-50/60 hover:bg-red-50'
                    : item.isPaid
                      ? 'bg-slate-50/50 hover:bg-slate-50'
                      : 'hover:bg-slate-50/70'
                }`}
              >
                <div className="flex items-start sm:items-center justify-between gap-3">
                  {/* Left: check + info */}
                  <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onTogglePaid(item)}
                      aria-label={
                        item.isPaid
                          ? `Desmarcar ${template.name} como pagado`
                          : `Marcar ${template.name} como pagado`
                      }
                      aria-pressed={item.isPaid}
                      className={`mt-0.5 sm:mt-0 w-7 h-7 min-w-[28px] min-h-[28px] rounded-lg border flex items-center justify-center transition-colors shrink-0 ${
                        item.isPaid
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : item.isPartial
                            ? 'bg-amber-50 border-amber-500 text-amber-700'
                            : item.isOverdue
                              ? 'border-red-400 bg-white text-transparent hover:border-red-600'
                              : 'border-slate-300 bg-white text-transparent hover:border-slate-900'
                      }`}
                    >
                      <Check className="w-4 h-4" strokeWidth={2.5} />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span
                          className={`text-sm font-medium truncate ${
                            item.isPaid
                              ? 'line-through text-slate-400'
                              : item.isOverdue
                                ? 'text-red-700'
                                : 'text-slate-900'
                          }`}
                        >
                          {template.name}
                        </span>
                        {item.isOverdue && (
                          <span className="text-xs font-medium text-red-600">
                            Vencido
                          </span>
                        )}
                        {item.isPartial && (
                          <span className="text-xs font-medium text-amber-700">
                            Abonado {abonoPercent}%
                          </span>
                        )}
                        {item.isPaid && (
                          <span className="text-xs font-medium text-emerald-700">
                            {item.isAutoDebitTriggered && !item.state?.paid
                              ? 'Débito auto'
                              : 'Pagado'}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 mt-0.5">
                        <span>Día {item.effectiveDay}</span>
                        <span aria-hidden="true">·</span>
                        <span>{template.category}</span>
                        {template.isVariable && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              {item.hasConfirmedActual
                                ? 'Monto confirmado'
                                : 'Estimado ≈'}
                            </span>
                          </>
                        )}
                        {template.autoDebit && !item.isPaid && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Débito automático</span>
                          </>
                        )}
                        {template.kind === 'once' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Solo este mes</span>
                          </>
                        )}
                        {item.state?.lastPaidBy &&
                          (item.isPaid || item.isPartial) &&
                          mode === 'couple' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-slate-700">
                                Por {item.state.lastPaidBy}
                              </span>
                            </>
                          )}
                        {!item.isPaid && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                item.isOverdue ? 'text-red-600 font-medium' : ''
                              }
                            >
                              {formatRelativeDays(item.daysUntil)}
                            </span>
                          </>
                        )}
                      </div>

                      {/* Partial Payment Progress Bar */}
                      {item.isPartial && (
                        <div className="mt-2 space-y-1 max-w-xs">
                          <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-amber-500 rounded-full"
                              style={{ width: `${abonoPercent}%` }}
                            />
                          </div>
                          <p className="text-[11px] text-slate-600 tabular-nums">
                            Abonado {formatDop(item.paidAmountDop)} · Falta{' '}
                            <span className="font-semibold text-slate-900">
                              {formatDop(item.remainingAmountDop)}
                            </span>
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: amount + quick actions */}
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <div className="text-right">
                      <p
                        className={`text-sm font-semibold font-mono-num ${
                          item.isPaid
                            ? 'text-slate-500'
                            : item.isOverdue
                              ? 'text-red-700'
                              : 'text-slate-900'
                        }`}
                      >
                        {item.isEstimated ? '≈ ' : ''}
                        {formatDop(item.effectiveDopAmount)}
                      </p>
                      {template.currency === 'USD' && (
                        <p className="text-[11px] text-slate-500 font-mono-num">
                          {formatUsd(
                            item.isUsdLocked && item.state
                              ? item.state.confirmedUsdAmount
                              : item.effectiveOriginalAmount,
                          )}
                          {item.isUsdLocked ? ' (fijo)' : ''}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {!item.isPaid && (
                        <button
                          type="button"
                          onClick={() => onOpenAbono(item)}
                          aria-label={`Abonar a ${template.name}`}
                          className="px-2 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                        >
                          <Coins className="w-3 h-3" />
                          <span>Abonar</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          onMoveQuincena(item, targetOther, false)
                        }
                        title={`Mover a Quincena del ${targetOther} este mes`}
                        aria-label={`Mover ${template.name} a Quincena del ${targetOther}`}
                        className={`px-2 py-1 text-xs font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 ${accentBadgeClass} hover:opacity-80`}
                      >
                        <ArrowRight className="w-3 h-3" />
                        <span>{targetOther}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onEditPayment(item)}
                        aria-label={`Editar ${template.name}`}
                        className="p-1.5 text-slate-400 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>

                      {confirmDeleteId === template.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            onDeletePayment(template.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2 py-1 text-xs font-medium text-white bg-red-600 rounded-md hover:bg-red-700"
                        >
                          Borrar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(template.id)}
                          aria-label={`Eliminar ${template.name}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Variable quick confirmation row */}
                {template.isVariable && !item.isPaid && (
                  <div className="mt-2.5 pl-10 flex flex-wrap items-center gap-2">
                    {isEditingVar ? (
                      <>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={variableDraft}
                          onChange={(e) => setVariableDraft(e.target.value)}
                          placeholder={String(item.effectiveOriginalAmount)}
                          aria-label={`Monto real para ${template.name}`}
                          className="w-28 px-2.5 py-1 text-xs border border-slate-300 rounded-md font-mono-num focus:outline-none focus:border-slate-900 bg-white"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const num = Number(variableDraft);
                            if (!Number.isNaN(num) && num >= 0) {
                              onConfirmVariableAmount(item, num);
                            }
                            setVariableEditId(null);
                          }}
                          className="px-2.5 py-1 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors"
                        >
                          Guardar real
                        </button>
                        <button
                          type="button"
                          onClick={() => setVariableEditId(null)}
                          className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900"
                        >
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setVariableEditId(template.id);
                            setVariableDraft(
                              String(item.effectiveOriginalAmount),
                            );
                          }}
                          className="text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-2"
                        >
                          Escribir monto real
                        </button>
                        {!item.hasConfirmedActual && (
                          <>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onConfirmVariableAmount(
                                  item,
                                  template.amount,
                                )
                              }
                              className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Confirmar {formatDop(template.amount)}
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
