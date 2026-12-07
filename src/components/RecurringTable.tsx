import React, { useState } from 'react';
import { CalendarArrowDown, FileDown, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { PaymentTemplate } from '../types/finance';
import { convertUsdToDop, formatDop, formatUsd } from '../utils/finance';
import { generateRemindersIcs } from '../utils/icsExport';

interface RecurringTableProps {
  payments: PaymentTemplate[];
  usdRate: number;
  onAddNew: () => void;
  onEdit: (payment: PaymentTemplate) => void;
  onDelete: (paymentId: string) => void;
  onClearAll: () => void;
  onRestoreInitial: () => void;
}

export const RecurringTable: React.FC<RecurringTableProps> = ({
  payments,
  usdRate,
  onAddNew,
  onEdit,
  onDelete,
  onClearAll,
  onRestoreInitial,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);

  const handleDownloadStaticFile = async (path: string, fileName: string) => {
    try {
      const response = await fetch(path, { cache: 'no-store' });
      if (!response.ok) return;
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // Fallback ignored
    }
  };

  const handleDownloadIcs = () => {
    const icsContent = generateRemindersIcs(payments, usdRate);
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mis-finanzas-recordatorios.ics';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const sorted = [...payments].sort((a, b) => {
    if (a.day !== b.day) return a.day - b.day;
    return a.name.localeCompare(b.name, 'es');
  });

  return (
    <section
      aria-label="Lista de pagos configurados"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Pagos configurados
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Edita montos base, fechas o categorías en cualquier momento.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              void handleDownloadStaticFile(
                '/mis-finanzas-especificacion-completa.pdf',
                'mis-finanzas-especificacion-completa.pdf',
              )
            }
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <FileDown className="w-3.5 h-3.5" />
            Descargar guía (.pdf)
          </button>

          <button
            type="button"
            onClick={() =>
              void handleDownloadStaticFile(
                '/mis-finanzas-app-completa.zip',
                'mis-finanzas-app-completa.zip',
              )
            }
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <FileDown className="w-3.5 h-3.5" />
            Descargar código (.zip)
          </button>

          <button
            type="button"
            onClick={handleDownloadIcs}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <CalendarArrowDown className="w-3.5 h-3.5" />
            Exportar recordatorios (.ics)
          </button>

          <button
            type="button"
            onClick={onRestoreInitial}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar lista base
          </button>

          {confirmClear ? (
            <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1">
              <span className="text-xs text-red-700">¿Borrar todos?</span>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
                className="text-xs font-semibold text-red-700 hover:underline"
              >
                Sí, borrar
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="text-xs text-slate-600 hover:underline"
              >
                No
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="px-3 py-2 text-xs font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors whitespace-nowrap shrink-0"
            >
              Limpiar lista
            </button>
          )}

          <button
            type="button"
            onClick={onAddNew}
            className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Nuevo pago
          </button>
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="p-10 text-center space-y-3">
          <p className="text-sm text-slate-600">
            No tienes pagos configurados todavía.
          </p>
          <button
            type="button"
            onClick={onAddNew}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
          >
            Agregar mi primer pago
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 bg-slate-50/50">
                <th className="py-3 px-4 sm:px-5">Nombre</th>
                <th className="py-3 px-3">Día</th>
                <th className="py-3 px-3">Quincena</th>
                <th className="py-3 px-3">Tipo</th>
                <th className="py-3 px-3 text-right">Monto base</th>
                <th className="py-3 px-4 sm:px-5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {sorted.map((p) => {
                const resolvedQ =
                  p.fixedQuincena === 'auto'
                    ? p.day <= 15
                      ? '15'
                      : '30'
                    : p.fixedQuincena;
                return (
                  <tr key={p.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 sm:px-5">
                      <p className="font-medium text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-500">{p.category}</p>
                    </td>
                    <td className="py-3 px-3 text-slate-700 tabular-nums">
                      Día {p.day}
                    </td>
                    <td className="py-3 px-3 text-xs font-medium">
                      <span
                        className={
                          resolvedQ === '15'
                            ? 'text-blue-700'
                            : 'text-orange-700'
                        }
                      >
                        Del {resolvedQ}
                        {p.fixedQuincena !== 'auto' ? ' (fija)' : ''}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600">
                      {[
                        p.kind === 'once' ? 'Solo un mes' : 'Mensual',
                        p.isVariable ? 'Variable ≈' : 'Fijo',
                        p.autoDebit ? 'Débito auto' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num">
                      <p className="font-semibold text-slate-900">
                        {p.isVariable ? '≈ ' : ''}
                        {p.currency === 'USD'
                          ? formatUsd(p.amount)
                          : formatDop(p.amount)}
                      </p>
                      {p.currency === 'USD' && (
                        <p className="text-xs text-slate-500">
                          {formatDop(convertUsdToDop(p.amount, usdRate))}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 sm:px-5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(p)}
                          aria-label={`Editar ${p.name}`}
                          className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(p.id)}
                          aria-label={`Eliminar ${p.name}`}
                          className="p-1.5 text-slate-500 hover:text-red-600 rounded-md hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
