import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Eye,
  FileImage,
  Landmark,
  Plus,
  Receipt,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  LoanPaymentRecord,
  LoanRecord,
  LoanVoucherRecord,
  WorkspaceMode,
} from '../types/finance';
import {
  buildSlugId,
  formatDop,
  searchLoanPayments,
  summarizeLoans,
} from '../utils/finance';
import { compressVoucherImage } from '../utils/imageCompress';

interface LoansViewProps {
  loans: LoanRecord[];
  loanPayments: LoanPaymentRecord[];
  loanVouchers: Record<string, LoanVoucherRecord>;
  mode: WorkspaceMode;
  partner1Name: string;
  partner2Name: string;
  onUpsertLoan: (loan: LoanRecord) => void;
  onDeleteLoan: (loanId: string) => void;
  onAddLoanPayment: (
    payment: Omit<LoanPaymentRecord, 'id' | 'hasVoucher'>,
    voucher?: { fileName: string; dataUrl: string } | null,
  ) => void;
  onDeleteLoanPayment: (loanPaymentId: string) => void;
}

export const LoansView: React.FC<LoansViewProps> = ({
  loans,
  loanPayments,
  loanVouchers,
  mode,
  partner1Name,
  partner2Name,
  onUpsertLoan,
  onDeleteLoan,
  onAddLoanPayment,
  onDeleteLoanPayment,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewLoanModal, setShowNewLoanModal] = useState(false);
  const [payModalLoanId, setPayModalLoanId] = useState<string | null>(null);
  const [lightboxVoucher, setLightboxVoucher] = useState<{
    payment: LoanPaymentRecord;
    voucher: LoanVoucherRecord;
    loanName: string;
  } | null>(null);
  const [confirmDeleteLoanId, setConfirmDeleteLoanId] = useState<string | null>(null);

  // New loan form state
  const [loanName, setLoanName] = useState('');
  const [loanLender, setLoanLender] = useState('');
  const [loanTotal, setLoanTotal] = useState('');
  const [loanInstallment, setLoanInstallment] = useState('');
  const [loanNotes, setLoanNotes] = useState('');

  // New payment + voucher form state
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payNote, setPayNote] = useState('');
  const [payBy, setPayBy] = useState(
    mode === 'couple' ? partner1Name : 'Yo',
  );
  const [voucherDraft, setVoucherDraft] = useState<{
    fileName: string;
    dataUrl: string;
  } | null>(null);
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);

  const loanSummaries = useMemo(
    () => summarizeLoans(loans, loanPayments),
    [loans, loanPayments],
  );

  const loanMap = useMemo(
    () => new Map(loans.map((l) => [l.id, l])),
    [loans],
  );

  const filteredPayments = useMemo(
    () => searchLoanPayments(loanPayments, loans, searchQuery),
    [loanPayments, loans, searchQuery],
  );

  const totalDebt = loanSummaries.reduce((s, x) => s + x.loan.totalAmount, 0);
  const totalPaid = loanSummaries.reduce((s, x) => s + x.paidTotal, 0);
  const totalRemaining = loanSummaries.reduce((s, x) => s + x.remainingTotal, 0);

  const openPayModal = (loan: LoanRecord) => {
    setPayModalLoanId(loan.id);
    setPayAmount(
      loan.installmentAmount > 0 ? String(loan.installmentAmount) : '',
    );
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayNote('');
    setPayBy(mode === 'couple' ? partner1Name : 'Yo');
    setVoucherDraft(null);
    setVoucherError(null);
  };

  const handleCreateLoan = (e: React.FormEvent) => {
    e.preventDefault();
    const total = Number(loanTotal);
    const installment = Number(loanInstallment || 0);
    if (!loanName.trim() || !loanLender.trim() || !(total > 0)) return;

    onUpsertLoan({
      id: buildSlugId('loan'),
      name: loanName.trim(),
      lender: loanLender.trim(),
      totalAmount: total,
      installmentAmount: !Number.isNaN(installment) && installment >= 0 ? installment : 0,
      notes: loanNotes.trim(),
    });
    setLoanName('');
    setLoanLender('');
    setLoanTotal('');
    setLoanInstallment('');
    setLoanNotes('');
    setShowNewLoanModal(false);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVoucherError(null);
    setCompressing(true);
    try {
      const dataUrl = await compressVoucherImage(file, 900, 0.72);
      if (dataUrl.length > 340000) {
        const smaller = await compressVoucherImage(file, 700, 0.55);
        setVoucherDraft({ fileName: file.name, dataUrl: smaller });
      } else {
        setVoucherDraft({ fileName: file.name, dataUrl });
      }
    } catch (err) {
      setVoucherError(
        err instanceof Error ? err.message : 'No se pudo cargar la imagen.',
      );
    } finally {
      setCompressing(false);
    }
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalLoanId) return;
    const amount = Number(payAmount);
    if (!(amount > 0) || !payDate) return;

    onAddLoanPayment(
      {
        loanId: payModalLoanId,
        amount,
        date: payDate,
        note: payNote.trim(),
        paidBy: payBy.trim() || 'Yo',
      },
      voucherDraft,
    );
    setPayModalLoanId(null);
    setVoucherDraft(null);
  };

  return (
    <div className="space-y-6">
      {/* Top summary + CTA */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="grid grid-cols-3 gap-6">
          <div>
            <p className="text-xs text-slate-500">Total préstamos</p>
            <p className="text-lg font-semibold text-slate-900 font-mono-num">
              {formatDop(totalDebt)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Total abonado</p>
            <p className="text-lg font-semibold text-emerald-700 font-mono-num">
              {formatDop(totalPaid)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Saldo pendiente</p>
            <p className="text-lg font-semibold text-slate-900 font-mono-num">
              {formatDop(totalRemaining)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowNewLoanModal(true)}
          className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Nuevo préstamo</span>
        </button>
      </section>

      {/* Loan Cards */}
      {loanSummaries.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <Landmark className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">
              Aún no has registrado préstamos
            </h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Registra tus préstamos personales, tarjetas o financiamientos, abona cuotas y guarda la foto del baucher con fecha para tener respaldo ante cualquier reclamo.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewLoanModal(true)}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agregar primer préstamo</span>
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {loanSummaries.map(({ loan, paidTotal, remainingTotal, progressPercent, paymentsCount }) => (
            <article
              key={loan.id}
              data-testid={`loan-card-${loan.id}`}
              className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-slate-900 truncate">
                    {loan.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {loan.lender}
                    {loan.installmentAmount > 0 && (
                      <> · Cuota ref. {formatDop(loan.installmentAmount)}</>
                    )}
                  </p>
                </div>

                {confirmDeleteLoanId === loan.id ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteLoan(loan.id);
                        setConfirmDeleteLoanId(null);
                      }}
                      className="px-2 py-1 text-xs font-medium text-white bg-red-600 rounded-md hover:bg-red-700"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteLoanId(null)}
                      className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteLoanId(loan.id)}
                    aria-label={`Eliminar préstamo ${loan.name}`}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    {paymentsCount} {paymentsCount === 1 ? 'pago registrado' : 'pagos registrados'}
                  </span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {progressPercent}% pagado
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                <div>
                  <p className="text-slate-500">Total</p>
                  <p className="font-semibold text-slate-900 font-mono-num">
                    {formatDop(loan.totalAmount)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Abonado</p>
                  <p className="font-semibold text-emerald-700 font-mono-num">
                    {formatDop(paidTotal)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Restante</p>
                  <p className="font-semibold text-slate-900 font-mono-num">
                    {formatDop(remainingTotal)}
                  </p>
                </div>
              </div>

              {loan.notes && (
                <p className="text-xs text-slate-500 border-t border-slate-100 pt-2">
                  {loan.notes}
                </p>
              )}

              <button
                type="button"
                onClick={() => openPayModal(loan)}
                className="w-full py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors inline-flex items-center justify-center gap-1.5"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>Registrar pago / subir baucher</span>
              </button>
            </article>
          ))}
        </div>
      )}

      {/* Searchable Voucher History */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Historial de pagos y bauchers
            </h2>
            <p className="text-xs text-slate-500">
              Busca por fecha (ej. 2026-12), préstamo, entidad, nota o monto.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar fecha, nota o monto..."
              aria-label="Buscar pagos y bauchers de préstamos"
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-slate-900"
            />
          </div>
        </div>

        {filteredPayments.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">
            {loanPayments.length === 0
              ? 'Todavía no hay pagos de préstamos registrados.'
              : 'No se encontraron pagos o bauchers que coincidan con tu búsqueda.'}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredPayments.map((lp) => {
              const loan = loanMap.get(lp.loanId);
              const voucher = loanVouchers[lp.id];
              return (
                <div
                  key={lp.id}
                  data-testid={`loan-payment-row-${lp.id}`}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {voucher ? (
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxVoucher({
                            payment: lp,
                            voucher,
                            loanName: loan?.name || 'Préstamo',
                          })
                        }
                        className="w-11 h-11 rounded-lg border border-slate-200 overflow-hidden shrink-0 relative group bg-slate-50"
                        aria-label={`Ver baucher del ${lp.date}`}
                      >
                        <img
                          src={voucher.dataUrl}
                          alt={`Baucher ${lp.date}`}
                          className="w-full h-full object-cover"
                        />
                        <span className="inset-0 absolute bg-slate-900/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                          <Eye className="w-4 h-4 text-white" />
                        </span>
                      </button>
                    ) : (
                      <div className="w-11 h-11 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0 text-slate-400">
                        <FileImage className="w-4 h-4" />
                      </div>
                    )}

                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {loan?.name || 'Préstamo'}{' '}
                        <span className="text-xs font-normal text-slate-500">
                          · {loan?.lender || ''}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-1.5">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar className="w-3 h-3" />
                          {lp.date}
                        </span>
                        {lp.paidBy && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{lp.paidBy}</span>
                          </>
                        )}
                        {lp.note && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{lp.note}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-semibold text-emerald-700 font-mono-num">
                      {formatDop(lp.amount)}
                    </span>
                    {voucher && (
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxVoucher({
                            payment: lp,
                            voucher,
                            loanName: loan?.name || 'Préstamo',
                          })
                        }
                        className="px-2 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md"
                      >
                        Ver baucher
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteLoanPayment(lp.id)}
                      aria-label={`Eliminar pago de préstamo ${lp.date}`}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* New Loan Modal */}
      {showNewLoanModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-loan-title"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2
                id="new-loan-title"
                className="text-base font-semibold text-slate-900"
              >
                Agregar préstamo
              </h2>
              <button
                type="button"
                onClick={() => setShowNewLoanModal(false)}
                aria-label="Cerrar modal"
                className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateLoan} className="p-5 space-y-3.5">
              <div className="space-y-1">
                <label
                  htmlFor="loan-name-input"
                  className="block text-xs font-medium text-slate-700"
                >
                  Nombre del préstamo
                </label>
                <input
                  id="loan-name-input"
                  type="text"
                  required
                  placeholder="Ej. Préstamo Vehículo / Tarjeta"
                  value={loanName}
                  onChange={(e) => setLoanName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="loan-lender-input"
                  className="block text-xs font-medium text-slate-700"
                >
                  Banco o persona
                </label>
                <input
                  id="loan-lender-input"
                  type="text"
                  required
                  placeholder="Ej. Banreservas / Popular / Familiar"
                  value={loanLender}
                  onChange={(e) => setLoanLender(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="loan-total-input"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Monto total (RD$)
                  </label>
                  <input
                    id="loan-total-input"
                    type="number"
                    required
                    min="1"
                    step="any"
                    placeholder="50000"
                    value={loanTotal}
                    onChange={(e) => setLoanTotal(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="loan-installment-input"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Cuota mensual (RD$)
                  </label>
                  <input
                    id="loan-installment-input"
                    type="number"
                    min="0"
                    step="any"
                    placeholder="3500"
                    value={loanInstallment}
                    onChange={(e) => setLoanInstallment(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="loan-notes-input"
                  className="block text-xs font-medium text-slate-700"
                >
                  Notas (opcional)
                </label>
                <input
                  id="loan-notes-input"
                  type="text"
                  placeholder="Ej. Se paga los días 15, 18 cuotas"
                  value={loanNotes}
                  onChange={(e) => setLoanNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewLoanModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
                >
                  Guardar préstamo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Loan Payment + Voucher Modal */}
      {payModalLoanId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="loan-pay-title"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2
                id="loan-pay-title"
                className="text-base font-semibold text-slate-900"
              >
                Registrar pago · {loanMap.get(payModalLoanId)?.name}
              </h2>
              <button
                type="button"
                onClick={() => setPayModalLoanId(null)}
                aria-label="Cerrar ventana"
                className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="loan-pay-amount"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Monto abonado (RD$)
                  </label>
                  <input
                    id="loan-pay-amount"
                    type="number"
                    required
                    min="0.01"
                    step="any"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-semibold font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="loan-pay-date"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Fecha del pago
                  </label>
                  <input
                    id="loan-pay-date"
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              {mode === 'couple' && (
                <div className="space-y-1">
                  <span className="block text-xs font-medium text-slate-700">
                    ¿Quién pagó esta cuota?
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPayBy(partner1Name)}
                      className={`py-2 text-xs font-medium rounded-lg border ${
                        payBy === partner1Name
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {partner1Name}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayBy(partner2Name)}
                      className={`py-2 text-xs font-medium rounded-lg border ${
                        payBy === partner2Name
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {partner2Name}
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label
                  htmlFor="loan-pay-note"
                  className="block text-xs font-medium text-slate-700"
                >
                  Referencia / Nota (ej. Cuota #4, Transferencia)
                </label>
                <input
                  id="loan-pay-note"
                  type="text"
                  placeholder="Número de confirmación o detalle"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="loan-voucher-upload"
                  className="block text-xs font-medium text-slate-700"
                >
                  Imagen o baucher de pago (opcional)
                </label>
                <label
                  htmlFor="loan-voucher-upload"
                  className="flex flex-col items-center justify-center gap-1.5 border border-dashed border-slate-300 rounded-xl p-4 bg-slate-50 hover:bg-slate-100 cursor-pointer transition-colors text-center"
                >
                  <Upload className="w-5 h-5 text-slate-500" />
                  <span className="text-xs font-medium text-slate-700">
                    {compressing
                      ? 'Optimizando imagen...'
                      : voucherDraft
                        ? `Baucher listo: ${voucherDraft.fileName}`
                        : 'Toca para subir foto o captura del baucher'}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Se guarda con la fecha para búsquedas futuras
                  </span>
                  <input
                    id="loan-voucher-upload"
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleFileChange(e)}
                    className="sr-only"
                  />
                </label>
                {voucherError && (
                  <p className="text-xs text-red-600">{voucherError}</p>
                )}
                {voucherDraft && (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                    <img
                      src={voucherDraft.dataUrl}
                      alt="Vista previa de baucher"
                      className="w-full max-h-44 object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => setVoucherDraft(null)}
                      aria-label="Quitar baucher"
                      className="absolute top-2 right-2 p-1 bg-white/90 rounded-full text-slate-700 hover:text-red-600 shadow"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPayModalLoanId(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={compressing}
                  className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50"
                >
                  Guardar pago y baucher
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Voucher Lightbox Viewer */}
      {lightboxVoucher && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Vista completa del baucher"
          className="fixed inset-0 z-50 bg-slate-900/75 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl border border-slate-200">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {lightboxVoucher.loanName} · {formatDop(lightboxVoucher.payment.amount)}
                </p>
                <p className="text-xs text-slate-500">
                  Fecha: {lightboxVoucher.payment.date}
                  {lightboxVoucher.payment.note
                    ? ` · ${lightboxVoucher.payment.note}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxVoucher(null)}
                aria-label="Cerrar baucher"
                className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-50 flex items-center justify-center">
              <img
                src={lightboxVoucher.voucher.dataUrl}
                alt={`Comprobante ${lightboxVoucher.payment.date}`}
                className="max-h-[70vh] w-auto rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
