import React, { useState } from 'react';
import { X } from 'lucide-react';
import { ResolvedPayment } from '../types/finance';
import { convertUsdToDop, formatDop } from '../utils/finance';

interface UsdConfirmModalProps {
  payment: ResolvedPayment;
  usdRate: number;
  onClose: () => void;
  onConfirm: (details: {
    usdAmount: number;
    usdRate: number;
    dopAmount: number;
  }) => void;
}

export const UsdConfirmModal: React.FC<UsdConfirmModalProps> = ({
  payment,
  usdRate,
  onClose,
  onConfirm,
}) => {
  const [usdStr, setUsdStr] = useState(String(payment.effectiveOriginalAmount));
  const [rateStr, setRateStr] = useState(String(usdRate));
  const [bankDopStr, setBankDopStr] = useState('');

  const usdVal = Number(usdStr) || 0;
  const rateVal = Number(rateStr) || usdRate;
  const calculatedDop = convertUsdToDop(usdVal, rateVal);
  const bankOverrideVal = bankDopStr.trim() ? Number(bankDopStr) : null;
  const finalDop =
    bankOverrideVal !== null && !Number.isNaN(bankOverrideVal)
      ? bankOverrideVal
      : calculatedDop;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm({
      usdAmount: usdVal,
      usdRate: rateVal,
      dopAmount: finalDop,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="usd-confirm-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-0 sm:p-4"
    >
      <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2
            id="usd-confirm-title"
            className="text-base font-semibold text-slate-900"
          >
            Confirmar pago en dólares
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

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-sm text-slate-600">
            Al confirmar{' '}
            <strong className="text-slate-900">{payment.template.name}</strong>,
            el monto en pesos quedará fijo para este mes aunque cambies la tasa
            del dólar después.
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="confirm-usd"
                className="block text-xs font-medium text-slate-700"
              >
                Monto en US$
              </label>
              <input
                id="confirm-usd"
                type="number"
                step="any"
                min="0"
                value={usdStr}
                onChange={(e) => setUsdStr(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="confirm-rate"
                className="block text-xs font-medium text-slate-700"
              >
                Tasa (1 US$ = RD$)
              </label>
              <input
                id="confirm-rate"
                type="number"
                step="any"
                min="1"
                value={rateStr}
                onChange={(e) => setRateStr(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">
              Equivalente calculado
            </span>
            <span className="text-sm font-semibold text-slate-900 font-mono-num">
              {formatDop(calculatedDop)}
            </span>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="confirm-bank-dop"
              className="block text-xs font-medium text-slate-700"
            >
              ¿El banco cobró otro monto exacto en RD$? (opcional)
            </label>
            <input
              id="confirm-bank-dop"
              type="number"
              step="any"
              min="0"
              value={bankDopStr}
              onChange={(e) => setBankDopStr(e.target.value)}
              placeholder={`Dejar vacío para usar ${Math.round(calculatedDop)}`}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
            >
              Confirmar {formatDop(finalDop)}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
