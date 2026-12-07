import React, { useState } from 'react';
import { Coins, X } from 'lucide-react';
import { PartnerSlot, ResolvedPayment, WorkspaceMode } from '../types/finance';
import { formatDop, round2 } from '../utils/finance';

interface AbonoModalProps {
  payment: ResolvedPayment;
  mode: WorkspaceMode;
  partner1Name: string;
  partner2Name: string;
  defaultPartnerSlot: PartnerSlot;
  onClose: () => void;
  onConfirmAbono: (amountDop: number, payerSlot: PartnerSlot) => void;
}

export const AbonoModal: React.FC<AbonoModalProps> = ({
  payment,
  mode,
  partner1Name,
  partner2Name,
  defaultPartnerSlot,
  onClose,
  onConfirmAbono,
}) => {
  const remaining = Math.max(0, payment.remainingAmountDop);
  const halfSuggested = round2(remaining / 2);
  const quarterSuggested = round2(remaining / 4);

  const [amountInput, setAmountInput] = useState(
    String(halfSuggested > 0 ? halfSuggested : remaining),
  );
  const [payerSlot, setPayerSlot] = useState<PartnerSlot>(defaultPartnerSlot);

  const numericAmount = Number(amountInput);
  const isValid = !Number.isNaN(numericAmount) && numericAmount > 0;
  const afterAbono = isValid
    ? Math.max(0, round2(remaining - numericAmount))
    : remaining;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    onConfirmAbono(round2(numericAmount), payerSlot);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="abono-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Coins className="w-4 h-4 text-slate-700" />
            <h2
              id="abono-modal-title"
              className="text-base font-semibold text-slate-900"
            >
              Abonar a {payment.template.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de abono"
            className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs">
            <div>
              <p className="text-slate-500">Total</p>
              <p className="font-semibold text-slate-900 font-mono-num">
                {formatDop(payment.effectiveDopAmount)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Abonado</p>
              <p className="font-semibold text-emerald-700 font-mono-num">
                {formatDop(payment.paidAmountDop)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Falta</p>
              <p className="font-semibold text-slate-900 font-mono-num">
                {formatDop(remaining)}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="abono-amount-input"
              className="block text-xs font-medium text-slate-700"
            >
              ¿Cuánto vas a abonar hoy? (RD$)
            </label>
            <input
              id="abono-amount-input"
              type="number"
              step="any"
              min="0.01"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="w-full px-3 py-2 text-base font-semibold font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
              autoFocus
              required
            />
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAmountInput(String(quarterSuggested))}
                className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
              >
                25% ({formatDop(quarterSuggested)})
              </button>
              <button
                type="button"
                onClick={() => setAmountInput(String(halfSuggested))}
                className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
              >
                50% ({formatDop(halfSuggested)})
              </button>
              <button
                type="button"
                onClick={() => setAmountInput(String(remaining))}
                className="px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-md"
              >
                Completar ({formatDop(remaining)})
              </button>
            </div>
          </div>

          {mode === 'couple' && (
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-700">
                ¿Quién realizó este abono?
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPayerSlot('p1')}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors ${
                    payerSlot === 'p1'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {partner1Name}
                </button>
                <button
                  type="button"
                  onClick={() => setPayerSlot('p2')}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors ${
                    payerSlot === 'p2'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {partner2Name}
                </button>
              </div>
            </div>
          )}

          <div className="p-3 bg-slate-50 rounded-xl flex items-center justify-between text-xs">
            <span className="text-slate-600">Faltará después del abono</span>
            <span
              className={`font-semibold font-mono-num ${
                afterAbono === 0 ? 'text-emerald-700' : 'text-slate-900'
              }`}
            >
              {afterAbono === 0 ? 'Pagado al 100%' : formatDop(afterAbono)}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!isValid}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-40 transition-colors"
            >
              Registrar abono
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
