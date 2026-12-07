import React, { useEffect, useState } from 'react';
import { MonthlyOverview, WorkspaceMode } from '../types/finance';
import { formatDop } from '../utils/finance';

interface OverviewStripProps {
  overview: MonthlyOverview;
  mode: WorkspaceMode;
  partner1Name: string;
  partner2Name: string;
  onUpdateBalance: (balance: number) => void;
}

export const OverviewStrip: React.FC<OverviewStripProps> = ({
  overview,
  mode,
  partner1Name,
  partner2Name,
  onUpdateBalance,
}) => {
  const [balanceDraft, setBalanceDraft] = useState(
    String(overview.currentBalance || ''),
  );
  const [editingBalance, setEditingBalance] = useState(false);

  useEffect(() => {
    if (!editingBalance) {
      setBalanceDraft(
        overview.currentBalance === 0 ? '0' : String(overview.currentBalance),
      );
    }
  }, [overview.currentBalance, editingBalance]);

  const commitBalance = () => {
    setEditingBalance(false);
    const parsed = Number(balanceDraft.replace(/,/g, '').trim());
    if (!Number.isNaN(parsed) && Number.isFinite(parsed)) {
      onUpdateBalance(parsed);
    } else {
      setBalanceDraft(String(overview.currentBalance));
    }
  };

  return (
    <section
      aria-label="Resumen mensual"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5"
    >
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-5">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">
            {mode === 'couple' ? 'Ingreso combinado' : 'Ingreso mensual'}
          </p>
          <p className="text-lg sm:text-xl font-semibold text-slate-900 font-mono-num">
            {formatDop(overview.monthlyIncome)}
          </p>
          <p className="text-xs text-slate-400 tabular-nums truncate">
            {mode === 'couple'
              ? `${partner1Name} + ${partner2Name}`
              : `Libre: ${formatDop(overview.freeFromIncome)}`}
          </p>
        </div>

        <div className="space-y-1">
          <label
            htmlFor="current-balance-input"
            className="block text-xs font-medium text-slate-500"
          >
            Saldo actual
          </label>
          <div className="flex items-center gap-1.5 border border-slate-200 focus-within:border-slate-900 rounded-lg px-2.5 py-1 bg-slate-50/70">
            <span className="text-xs font-medium text-slate-500 shrink-0">
              RD$
            </span>
            <input
              id="current-balance-input"
              type="number"
              step="any"
              value={balanceDraft}
              onFocus={() => {
                setEditingBalance(true);
                if (balanceDraft === '0') setBalanceDraft('');
              }}
              onChange={(e) => setBalanceDraft(e.target.value)}
              onBlur={commitBalance}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                }
              }}
              aria-label="Saldo actual del mes en pesos"
              className="w-full min-w-0 bg-transparent text-base sm:text-lg font-semibold text-slate-900 font-mono-num focus:outline-none"
            />
          </div>
          <p className="text-xs text-slate-400">Tu efectivo disponible</p>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">Total a pagar</p>
          <p className="text-lg sm:text-xl font-semibold text-slate-900 font-mono-num">
            {formatDop(overview.totalToPay)}
          </p>
          <p className="text-xs text-slate-400 tabular-nums">
            {overview.quincena15.payments.length +
              overview.quincena30.payments.length}{' '}
            pagos · Libre {formatDop(overview.freeFromIncome)}
          </p>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">Pagado / Abonado</p>
          <p className="text-lg sm:text-xl font-semibold text-emerald-700 font-mono-num">
            {formatDop(overview.totalPaid)}
          </p>
          <p className="text-xs text-slate-400 tabular-nums">
            {overview.completionPercent}% cubierto
          </p>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">Pendiente</p>
          <p className="text-lg sm:text-xl font-semibold text-slate-900 font-mono-num">
            {formatDop(overview.totalPending)}
          </p>
          <p className="text-xs text-slate-400">Por pagar este mes</p>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">
            Después de pagar
          </p>
          <p
            className={`text-lg sm:text-xl font-semibold font-mono-num ${
              overview.balanceAfterPending < 0
                ? 'text-red-600'
                : 'text-emerald-700'
            }`}
          >
            {formatDop(overview.balanceAfterPending)}
          </p>
          <p className="text-xs text-slate-400">Saldo − Pendiente</p>
        </div>
      </div>
    </section>
  );
};
