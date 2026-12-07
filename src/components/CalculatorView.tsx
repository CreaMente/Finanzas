import React, { useMemo, useState } from 'react';
import { Calculator, MinusCircle, Plus, PlusCircle, RotateCcw, Trash2 } from 'lucide-react';
import { LoanRecord, MonthlyOverview } from '../types/finance';
import { formatDop, round2 } from '../utils/finance';

interface SimItem {
  id: string;
  label: string;
  amount: number;
  type: 'income' | 'expense';
}

interface CalculatorViewProps {
  overview: MonthlyOverview;
  loans: LoanRecord[];
}

export const CalculatorView: React.FC<CalculatorViewProps> = ({
  overview,
  loans,
}) => {
  const [simItems, setSimItems] = useState<SimItem[]>([]);
  const [simLabel, setSimLabel] = useState('');
  const [simAmount, setSimAmount] = useState('');
  const [simType, setSimType] = useState<'income' | 'expense'>('expense');

  // Quick Loan Quote Calculator
  const [quotePrincipal, setQuotePrincipal] = useState('50000');
  const [quoteMonths, setQuoteMonths] = useState('12');
  const [quoteInterest, setQuoteInterest] = useState('18');

  const realStats = useMemo(() => {
    const allPayments = [
      ...overview.quincena15.payments,
      ...overview.quincena30.payments,
    ];
    const fixedTotal = round2(
      allPayments
        .filter((p) => !p.template.isVariable)
        .reduce((s, p) => s + p.effectiveDopAmount, 0),
    );
    const variableTotal = round2(
      allPayments
        .filter((p) => p.template.isVariable)
        .reduce((s, p) => s + p.effectiveDopAmount, 0),
    );
    const savingsTotal = round2(
      allPayments
        .filter((p) => p.template.category.toLowerCase().includes('ahorro'))
        .reduce((s, p) => s + p.effectiveDopAmount, 0),
    );
    const monthlyLoanInstallments = round2(
      loans.reduce((s, l) => s + l.installmentAmount, 0),
    );
    return {
      fixedTotal,
      variableTotal,
      savingsTotal,
      monthlyLoanInstallments,
    };
  }, [overview, loans]);

  const simIncomeTotal = round2(
    simItems.filter((i) => i.type === 'income').reduce((s, i) => s + i.amount, 0),
  );
  const simExpenseTotal = round2(
    simItems.filter((i) => i.type === 'expense').reduce((s, i) => s + i.amount, 0),
  );

  const projectedIncome = round2(overview.monthlyIncome + simIncomeTotal);
  const projectedExpenses = round2(
    overview.totalToPay + realStats.monthlyLoanInstallments + simExpenseTotal,
  );
  const projectedNet = round2(projectedIncome - projectedExpenses);
  const projectedPerQuincena = round2(projectedNet / 2);
  const usagePercent =
    projectedIncome > 0
      ? Math.min(100, Math.round((projectedExpenses / projectedIncome) * 100))
      : 0;

  const quoteResult = useMemo(() => {
    const p = Number(quotePrincipal);
    const m = Math.max(1, Math.trunc(Number(quoteMonths) || 1));
    const annualRate = Math.max(0, Number(quoteInterest) || 0);
    if (!(p > 0)) return { monthly: 0, quincenal: 0, totalPaid: 0 };
    if (annualRate === 0) {
      const monthly = round2(p / m);
      return { monthly, quincenal: round2(monthly / 2), totalPaid: round2(p) };
    }
    const r = annualRate / 100 / 12;
    const monthly = round2((p * r) / (1 - Math.pow(1 + r, -m)));
    return {
      monthly,
      quincenal: round2(monthly / 2),
      totalPaid: round2(monthly * m),
    };
  }, [quotePrincipal, quoteMonths, quoteInterest]);

  const handleAddSimItem = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(simAmount);
    if (!simLabel.trim() || !(amount > 0)) return;
    setSimItems((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        label: simLabel.trim(),
        amount: round2(amount),
        type: simType,
      },
    ]);
    setSimLabel('');
    setSimAmount('');
  };

  return (
    <div className="space-y-6">
      {/* Real Breakdown */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Calculator className="w-4 h-4 text-slate-700" />
          <h2 className="text-base font-semibold text-slate-900">
            Balance real de ingresos y gastos
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">Ingresos del mes</p>
            <p className="text-lg font-semibold text-slate-900 font-mono-num">
              {formatDop(overview.monthlyIncome)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">Pagos fijos</p>
            <p className="text-lg font-semibold text-slate-900 font-mono-num">
              {formatDop(realStats.fixedTotal)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">Variables (aprox)</p>
            <p className="text-lg font-semibold text-slate-900 font-mono-num">
              {formatDop(realStats.variableTotal)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs text-slate-500">Cuotas préstamos</p>
            <p className="text-lg font-semibold text-slate-900 font-mono-num">
              {formatDop(realStats.monthlyLoanInstallments)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
            <p className="text-xs text-emerald-800">Ahorro incluido</p>
            <p className="text-lg font-semibold text-emerald-700 font-mono-num">
              {formatDop(realStats.savingsTotal)}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Interactive What-If Simulator */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Simulador "¿Qué pasa si...?"
              </h3>
              <p className="text-xs text-slate-500">
                Prueba ingresos extras o nuevos gastos sin modificar tu presupuesto real.
              </p>
            </div>
            {simItems.length > 0 && (
              <button
                type="button"
                onClick={() => setSimItems([])}
                className="text-xs text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Limpiar</span>
              </button>
            )}
          </div>

          <form onSubmit={handleAddSimItem} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSimType('income')}
                className={`py-2 px-3 text-xs font-medium rounded-lg border inline-flex items-center justify-center gap-1.5 ${
                  simType === 'income'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>+ Ingreso extra</span>
              </button>
              <button
                type="button"
                onClick={() => setSimType('expense')}
                className={`py-2 px-3 text-xs font-medium rounded-lg border inline-flex items-center justify-center gap-1.5 ${
                  simType === 'expense'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                <MinusCircle className="w-3.5 h-3.5" />
                <span>+ Gasto simulado</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                placeholder={
                  simType === 'income'
                    ? 'Ej. Bono / Trabajo extra'
                    : 'Ej. Cuota nueva / Compra'
                }
                value={simLabel}
                onChange={(e) => setSimLabel(e.target.value)}
                className="flex-1 min-w-[150px] px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
              />
              <input
                type="number"
                min="1"
                step="any"
                placeholder="RD$"
                value={simAmount}
                onChange={(e) => setSimAmount(e.target.value)}
                className="w-28 px-3 py-2 text-xs font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
              />
              <button
                type="submit"
                className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Probar</span>
              </button>
            </div>
          </form>

          {simItems.length > 0 && (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl px-3">
              {simItems.map((item) => (
                <div
                  key={item.id}
                  className="py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="text-slate-800 font-medium truncate">
                    {item.label}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-semibold font-mono-num ${
                        item.type === 'income' ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {item.type === 'income' ? '+' : '-'}
                      {formatDop(item.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSimItems((prev) => prev.filter((x) => x.id !== item.id))
                      }
                      aria-label={`Quitar ${item.label}`}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Projected Result */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600">Compromiso sobre tus ingresos</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {usagePercent}%
              </span>
            </div>
            <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  projectedNet < 0 ? 'bg-red-600' : 'bg-slate-900'
                }`}
                style={{ width: `${usagePercent}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-3 pt-1 text-xs">
              <div>
                <p className="text-slate-500">Ingreso proyectado</p>
                <p className="font-semibold text-slate-900 font-mono-num">
                  {formatDop(projectedIncome)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Gastos + Préstamos</p>
                <p className="font-semibold text-slate-900 font-mono-num">
                  {formatDop(projectedExpenses)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Libre proyectado</p>
                <p
                  className={`font-semibold font-mono-num ${
                    projectedNet < 0 ? 'text-red-600' : 'text-emerald-700'
                  }`}
                >
                  {formatDop(projectedNet)}
                </p>
                <p className="text-[11px] text-slate-400 font-mono-num">
                  {formatDop(projectedPerQuincena)} / quinc.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Loan Installment Estimator */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Calculador rápido de cuota de préstamo
            </h3>
            <p className="text-xs text-slate-500">
              Calcula cuánto pagarías al mes y por quincena y pruébalo en el simulador.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="quote-principal"
                className="block text-xs font-medium text-slate-700"
              >
                Monto (RD$)
              </label>
              <input
                id="quote-principal"
                type="number"
                min="1"
                value={quotePrincipal}
                onChange={(e) => setQuotePrincipal(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="quote-months"
                className="block text-xs font-medium text-slate-700"
              >
                Plazo (meses)
              </label>
              <input
                id="quote-months"
                type="number"
                min="1"
                max="360"
                value={quoteMonths}
                onChange={(e) => setQuoteMonths(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="quote-interest"
                className="block text-xs font-medium text-slate-700"
              >
                Tasa anual (%)
              </label>
              <input
                id="quote-interest"
                type="number"
                min="0"
                step="0.1"
                value={quoteInterest}
                onChange={(e) => setQuoteInterest(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-3 gap-3 text-xs">
            <div>
              <p className="text-slate-500">Cuota mensual</p>
              <p className="text-base font-semibold text-slate-900 font-mono-num">
                {formatDop(quoteResult.monthly)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Por quincena</p>
              <p className="text-base font-semibold text-slate-900 font-mono-num">
                {formatDop(quoteResult.quincenal)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Total a pagar</p>
              <p className="text-base font-semibold text-slate-700 font-mono-num">
                {formatDop(quoteResult.totalPaid)}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={quoteResult.monthly <= 0}
            onClick={() =>
              setSimItems((prev) => [
                ...prev,
                {
                  id: `${Date.now()}`,
                  label: `Cuota préstamo ${formatDop(Number(quotePrincipal))}`,
                  amount: quoteResult.monthly,
                  type: 'expense',
                },
              ])
            }
            className="w-full py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
          >
            Agregar esta cuota al simulador
          </button>
        </section>
      </div>
    </div>
  );
};
