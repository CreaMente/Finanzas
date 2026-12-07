import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Coins,
  HeartHandshake,
  LogOut,
  Plus,
  User,
} from 'lucide-react';
import { AbonoModal } from './components/AbonoModal';
import { CalculatorView } from './components/CalculatorView';
import { CalendarView } from './components/CalendarView';
import { CoupleProgressBanner } from './components/CoupleProgressBanner';
import { LoansView } from './components/LoansView';
import { OverviewStrip } from './components/OverviewStrip';
import { PaymentModal } from './components/PaymentModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { QuincenaColumn } from './components/QuincenaColumn';
import { RecurringTable } from './components/RecurringTable';
import { UsdConfirmModal } from './components/UsdConfirmModal';
import { useFinanceStore } from './hooks/useFinanceStore';
import { PaymentTemplate, ResolvedPayment } from './types/finance';
import {
  buildMonthlyOverview,
  formatDop,
  formatMonthLabel,
  formatRelativeDays,
  getDueSoonAlerts,
  getMonthKey,
  getUpcomingPayments,
  round2,
  shiftMonthKey,
} from './utils/finance';
import {
  getNotificationPermission,
  notifyDueSoonPayments,
  requestNotificationPermission,
} from './utils/notifications';

type ActiveTab = 'quincenas' | 'calendario' | 'prestamos' | 'calculadora' | 'pagos';

export default function App() {
  const {
    store,
    saveStatus,
    user,
    syncError,
    activePartnerSlot,
    setActivePartnerSlot,
    signInWithGoogle,
    signOutUser,
    switchMode,
    updateCoupleSettings,
    createCoupleWorkspace,
    joinCoupleByCode,
    updateUsdRate,
    updateMonthBudget,
    upsertPayment,
    deletePayment,
    upsertPaymentState,
    addAbono,
    movePaymentQuincena,
    upsertLoan,
    deleteLoan,
    addLoanPaymentWithVoucher,
    deleteLoanPayment,
    clearAllPayments,
    restoreInitialPayments,
  } = useFinanceStore();

  const [today] = useState(() => new Date());
  const todayIso = today.toISOString().slice(0, 10);
  const currentMonthKey = getMonthKey(today);
  const [activeMonthKey, setActiveMonthKey] = useState(currentMonthKey);
  const [activeTab, setActiveTab] = useState<ActiveTab>('quincenas');

  // USD rate inline edit
  const [rateDraft, setRateDraft] = useState(String(store.settings.usdRate));
  const [editingRate, setEditingRate] = useState(false);

  // Notifications
  const [notifPermission, setNotifPermission] = useState(() =>
    getNotificationPermission(),
  );
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!editingRate) {
      setRateDraft(String(store.settings.usdRate));
    }
  }, [store.settings.usdRate, editingRate]);

  // Modals
  const [paymentModalState, setPaymentModalState] = useState<{
    open: boolean;
    payment: PaymentTemplate | null;
    dayOverride?: number;
    allowMonthOnlyDateEdit: boolean;
  }>({
    open: false,
    payment: null,
    allowMonthOnlyDateEdit: false,
  });

  const [usdConfirmTarget, setUsdConfirmTarget] =
    useState<ResolvedPayment | null>(null);

  const [abonoTarget, setAbonoTarget] = useState<ResolvedPayment | null>(null);

  const overview = useMemo(
    () => buildMonthlyOverview(store, activeMonthKey, today),
    [store, activeMonthKey, today],
  );

  const upcomingPayments = useMemo(
    () => getUpcomingPayments(overview),
    [overview],
  );

  const dueSoonAlerts = useMemo(
    () => getDueSoonAlerts(overview, 2),
    [overview],
  );

  // Auto-notify when permission is already granted and payments are due within 2 days
  useEffect(() => {
    if (notifPermission === 'granted' && dueSoonAlerts.length > 0) {
      void notifyDueSoonPayments(dueSoonAlerts, todayIso);
    }
  }, [notifPermission, dueSoonAlerts, todayIso]);

  const handleEnableNotifications = async () => {
    const result = await requestNotificationPermission();
    setNotifPermission(result);
    if (result === 'granted') {
      const sent = await notifyDueSoonPayments(dueSoonAlerts, todayIso);
      setNotifFeedback(
        sent > 0
          ? `Avisos activados: enviamos ${sent} alerta(s) de pagos próximos.`
          : 'Avisos activados. Te notificaremos cuando un pago se acerque.',
      );
    } else if (result === 'denied') {
      setNotifFeedback(
        'Las notificaciones están bloqueadas en el navegador. Actívalas en ajustes del sitio.',
      );
    } else {
      setNotifFeedback('Avisos en pantalla activos para pagos próximos.');
    }
    setTimeout(() => setNotifFeedback(null), 4000);
  };

  const commitRate = () => {
    setEditingRate(false);
    const parsed = Number(rateDraft.replace(/,/g, '').trim());
    if (!Number.isNaN(parsed) && parsed > 0 && parsed <= 1000) {
      void updateUsdRate(parsed);
    } else {
      setRateDraft(String(store.settings.usdRate));
    }
  };

  const activePayerName =
    store.mode === 'couple'
      ? activePartnerSlot === 'p1'
        ? store.couple.partner1Name
        : store.couple.partner2Name
      : 'Yo';

  const handleTogglePaid = (item: ResolvedPayment) => {
    if (!item.isPaid && item.template.currency === 'USD') {
      setUsdConfirmTarget(item);
      return;
    }

    const nextPaid = !item.isPaid;
    const nowIso = new Date().toISOString().slice(0, 10);
    void upsertPaymentState(activeMonthKey, item.template.id, (prev) => {
      if (!nextPaid) {
        return {
          ...prev,
          paid: false,
          paidAmount: 0,
          partner1PaidAmount: 0,
          partner2PaidAmount: 0,
          lastPaidBy: '',
          paidAt: '',
          hasUsdPaidDetails: false,
          confirmedUsdAmount: 0,
          confirmedUsdRate: 0,
          confirmedDopAmount: 0,
        };
      }
      const remaining = Math.max(0, round2(item.effectiveDopAmount - (prev.paidAmount || 0)));
      const p1Extra = activePartnerSlot === 'p1' ? remaining : 0;
      const p2Extra = activePartnerSlot === 'p2' ? remaining : 0;
      return {
        ...prev,
        paid: true,
        paidAmount: item.effectiveDopAmount,
        partner1PaidAmount: round2((prev.partner1PaidAmount || 0) + p1Extra),
        partner2PaidAmount: round2((prev.partner2PaidAmount || 0) + p2Extra),
        lastPaidBy: activePayerName,
        paidAt: nowIso,
      };
    });
  };

  const handleConfirmUsdPayment = (details: {
    usdAmount: number;
    usdRate: number;
    dopAmount: number;
  }) => {
    if (!usdConfirmTarget) return;
    const nowIso = new Date().toISOString().slice(0, 10);
    void upsertPaymentState(
      activeMonthKey,
      usdConfirmTarget.template.id,
      (prev) => ({
        ...prev,
        paid: true,
        paidAmount: details.dopAmount,
        partner1PaidAmount:
          activePartnerSlot === 'p1' ? details.dopAmount : prev.partner1PaidAmount || 0,
        partner2PaidAmount:
          activePartnerSlot === 'p2' ? details.dopAmount : prev.partner2PaidAmount || 0,
        lastPaidBy: activePayerName,
        paidAt: nowIso,
        hasActualAmount: true,
        actualAmount: details.usdAmount,
        hasUsdPaidDetails: true,
        confirmedUsdAmount: details.usdAmount,
        confirmedUsdRate: details.usdRate,
        confirmedDopAmount: details.dopAmount,
      }),
    );
    setUsdConfirmTarget(null);
  };

  const handleConfirmVariableAmount = (
    item: ResolvedPayment,
    actualAmount: number,
  ) => {
    void upsertPaymentState(activeMonthKey, item.template.id, (prev) => ({
      ...prev,
      hasActualAmount: true,
      actualAmount,
    }));
  };

  const handleSaveMonthDayOnly = (paymentId: string, day: number) => {
    void upsertPaymentState(activeMonthKey, paymentId, (prev) => ({
      ...prev,
      overrideDay: day,
    }));
  };

  const formatRateDate = (iso: string) => {
    if (!iso || !iso.includes('-')) return iso;
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  };

  const navItems: { id: ActiveTab; label: string; mobileLabel: string }[] = [
    { id: 'quincenas', label: 'Quincenas', mobileLabel: 'Quincenas' },
    { id: 'calendario', label: 'Calendario', mobileLabel: 'Calendario' },
    { id: 'prestamos', label: 'Préstamos', mobileLabel: 'Préstamos' },
    { id: 'calculadora', label: 'Calculadora', mobileLabel: 'Cálculo' },
    { id: 'pagos', label: 'Pagos fijos', mobileLabel: 'Servicios' },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Top Bar Contract: Brand | Nav Links | 1 Primary CTA */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-6">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Mis Finanzas
          </span>

          <nav
            aria-label="Vistas principales"
            className="hidden md:flex items-center gap-5 text-sm font-medium"
          >
            {navItems.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'border-slate-900 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() =>
              setPaymentModalState({
                open: true,
                payment: null,
                allowMonthOnlyDateEdit: false,
              })
            }
            className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agregar servicio</span>
          </button>
        </div>

        {/* Mobile sub-tabs */}
        <nav
          aria-label="Navegación móvil"
          className="md:hidden grid grid-cols-5 border-t border-slate-100 bg-white text-[11px] font-medium"
        >
          {navItems.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`py-2.5 text-center border-b-2 truncate px-1 ${
                activeTab === tab.id
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-500'
              }`}
            >
              {tab.mobileLabel}
            </button>
          ))}
        </nav>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5 flex-1">
        <OfflineIndicator />

        {/* Workspace Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Month selector */}
            <div className="inline-flex items-center bg-white border border-slate-200 rounded-lg">
              <button
                type="button"
                onClick={() =>
                  setActiveMonthKey((prev) => shiftMonthKey(prev, -1))
                }
                aria-label="Mes anterior"
                className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded-l-lg transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2.5 text-xs sm:text-sm font-semibold text-slate-900 min-w-[130px] text-center">
                {formatMonthLabel(activeMonthKey)}
              </span>
              <button
                type="button"
                onClick={() =>
                  setActiveMonthKey((prev) => shiftMonthKey(prev, 1))
                }
                aria-label="Mes siguiente"
                className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-50 rounded-r-lg transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {activeMonthKey !== currentMonthKey && (
              <button
                type="button"
                onClick={() => setActiveMonthKey(currentMonthKey)}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Hoy
              </button>
            )}

            {/* Mode switcher: Individual vs Pareja */}
            <div
              role="group"
              aria-label="Modo de uso"
              className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-white text-xs"
            >
              <button
                type="button"
                onClick={() => void switchMode('individual')}
                className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 transition-colors ${
                  store.mode === 'individual'
                    ? 'bg-slate-900 text-white font-medium'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Individual</span>
              </button>
              <button
                type="button"
                onClick={() => void switchMode('couple')}
                className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 transition-colors ${
                  store.mode === 'couple'
                    ? 'bg-slate-900 text-white font-medium'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <HeartHandshake className="w-3.5 h-3.5" />
                <span>Pareja</span>
              </button>
            </div>
          </div>

          {/* Right tools: USD Rate, Notifications, PWA Install, Save & Cloud Sync */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
              <label
                htmlFor="usd-rate-input"
                className="text-xs font-medium text-slate-600 whitespace-nowrap"
              >
                1 US$ = RD$
              </label>
              <input
                id="usd-rate-input"
                type="number"
                step="0.01"
                min="1"
                value={rateDraft}
                onFocus={() => setEditingRate(true)}
                onChange={(e) => setRateDraft(e.target.value)}
                onBlur={commitRate}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                }}
                aria-label="Tasa del dólar en pesos dominicanos"
                className="w-14 text-xs font-semibold text-slate-900 font-mono-num bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 focus:outline-none focus:border-slate-900"
              />
              <span className="text-[11px] text-slate-400 hidden lg:inline whitespace-nowrap">
                Act. {formatRateDate(store.settings.usdRateUpdatedAt)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => void handleEnableNotifications()}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                dueSoonAlerts.length > 0
                  ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {dueSoonAlerts.length > 0 ? (
                <BellRing className="w-3.5 h-3.5 text-amber-600" />
              ) : (
                <Bell className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>
                {notifPermission === 'granted'
                  ? dueSoonAlerts.length > 0
                    ? `${dueSoonAlerts.length} próximo(s)`
                    : 'Avisos activos'
                  : 'Activar avisos'}
              </span>
            </button>

            <PWAInstallButton />

            <span
              className="text-xs text-slate-500 hidden sm:inline whitespace-nowrap px-1"
              aria-live="polite"
            >
              {saveStatus === 'saving'
                ? 'Guardando...'
                : saveStatus === 'error'
                  ? 'Error'
                  : 'Guardado'}
            </span>

            {user ? (
              <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
                <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="text-xs text-slate-700 max-w-[110px] truncate">
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  aria-label="Cerrar sesión de sincronización"
                  className="text-slate-400 hover:text-slate-900 ml-1"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <CloudOff className="w-3.5 h-3.5 text-slate-400" />
                <span>Sincronizar nube</span>
              </button>
            )}
          </div>
        </div>

        {notifFeedback && (
          <p
            role="status"
            className="text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2"
          >
            {notifFeedback}
          </p>
        )}

        {syncError && (
          <p
            role="alert"
            className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2"
          >
            {syncError}
          </p>
        )}

        {/* Due-Soon Alert Banner */}
        {dueSoonAlerts.length > 0 && activeTab === 'quincenas' && (
          <section
            aria-label="Alertas de pagos próximos"
            className="bg-amber-50/80 border border-amber-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <BellRing className="w-4 h-4 text-amber-700 shrink-0" />
              <p className="text-xs text-amber-950">
                <strong>Pagos por vencer:</strong>{' '}
                {dueSoonAlerts
                  .slice(0, 3)
                  .map(
                    (a) =>
                      `${a.template.name} (${formatRelativeDays(a.daysUntil)} · ${formatDop(a.remainingAmountDop)})`,
                  )
                  .join(' · ')}
                {dueSoonAlerts.length > 3
                  ? ` y ${dueSoonAlerts.length - 3} más`
                  : ''}
              </p>
            </div>
            {notifPermission !== 'granted' && (
              <button
                type="button"
                onClick={() => void handleEnableNotifications()}
                className="px-2.5 py-1 text-xs font-medium text-amber-900 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 shrink-0"
              >
                Notificarme en el teléfono
              </button>
            )}
          </section>
        )}

        {/* Couple Mode Evolving Progress Banner */}
        {store.mode === 'couple' && activeTab === 'quincenas' && (
          <CoupleProgressBanner
            couple={store.couple}
            overview={overview}
            isSignedIn={Boolean(user)}
            activePartnerSlot={activePartnerSlot}
            onSelectActiveSlot={setActivePartnerSlot}
            onUpdateCouple={(patch) => void updateCoupleSettings(patch)}
            onCreateCoupleWorkspace={createCoupleWorkspace}
            onJoinCoupleByCode={joinCoupleByCode}
            onSignIn={() => void signInWithGoogle()}
          />
        )}

        {/* Monthly Summary Strip */}
        {(activeTab === 'quincenas' || activeTab === 'calendario') && (
          <OverviewStrip
            overview={overview}
            mode={store.mode}
            partner1Name={store.couple.partner1Name}
            partner2Name={store.couple.partner2Name}
            onUpdateBalance={(balance) =>
              void updateMonthBudget(activeMonthKey, { currentBalance: balance })
            }
          />
        )}

        {/* Active View */}
        {activeTab === 'quincenas' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <QuincenaColumn
                summary={overview.quincena15}
                mode={store.mode}
                partner1Name={store.couple.partner1Name}
                partner2Name={store.couple.partner2Name}
                onUpdateIncomeP1={(income15) =>
                  void updateMonthBudget(activeMonthKey, { income15 })
                }
                onUpdateIncomeP2={(income15P2) =>
                  void updateMonthBudget(activeMonthKey, { income15P2 })
                }
                onTogglePaid={handleTogglePaid}
                onOpenAbono={(item) => setAbonoTarget(item)}
                onEditPayment={(item) =>
                  setPaymentModalState({
                    open: true,
                    payment: item.template,
                    dayOverride: item.hasMonthDayOverride
                      ? item.effectiveDay
                      : undefined,
                    allowMonthOnlyDateEdit: true,
                  })
                }
                onDeletePayment={(id) => void deletePayment(id)}
                onMoveQuincena={(item, target, permanent) =>
                  void movePaymentQuincena(
                    activeMonthKey,
                    item.template.id,
                    target,
                    permanent,
                  )
                }
                onConfirmVariableAmount={handleConfirmVariableAmount}
              />

              <QuincenaColumn
                summary={overview.quincena30}
                mode={store.mode}
                partner1Name={store.couple.partner1Name}
                partner2Name={store.couple.partner2Name}
                onUpdateIncomeP1={(income30) =>
                  void updateMonthBudget(activeMonthKey, { income30 })
                }
                onUpdateIncomeP2={(income30P2) =>
                  void updateMonthBudget(activeMonthKey, { income30P2 })
                }
                onTogglePaid={handleTogglePaid}
                onOpenAbono={(item) => setAbonoTarget(item)}
                onEditPayment={(item) =>
                  setPaymentModalState({
                    open: true,
                    payment: item.template,
                    dayOverride: item.hasMonthDayOverride
                      ? item.effectiveDay
                      : undefined,
                    allowMonthOnlyDateEdit: true,
                  })
                }
                onDeletePayment={(id) => void deletePayment(id)}
                onMoveQuincena={(item, target, permanent) =>
                  void movePaymentQuincena(
                    activeMonthKey,
                    item.template.id,
                    target,
                    permanent,
                  )
                }
                onConfirmVariableAmount={handleConfirmVariableAmount}
              />
            </div>

            {/* Próximos pagos */}
            <section
              aria-label="Próximos pagos pendientes"
              className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  Próximos pagos pendientes
                </h2>
                <span className="text-xs text-slate-500 tabular-nums">
                  {upcomingPayments.length} pendientes
                </span>
              </div>

              {upcomingPayments.length === 0 ? (
                <p className="text-sm text-emerald-700">
                  Todos los pagos de este mes están cubiertos.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {upcomingPayments.map((item) => (
                    <div
                      key={item.template.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => handleTogglePaid(item)}
                          aria-label={`Pagar ${item.template.name} desde próximos`}
                          className={`w-6 h-6 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            item.isOverdue
                              ? 'border-red-400 hover:border-red-600'
                              : 'border-slate-300 hover:border-slate-900'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 text-transparent" />
                        </button>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            {item.template.name}
                          </p>
                          <p
                            className={`text-xs ${
                              item.isOverdue
                                ? 'text-red-600 font-medium'
                                : 'text-slate-500'
                            }`}
                          >
                            Día {item.effectiveDay} · Quincena del{' '}
                            {item.quincena} · {formatRelativeDays(item.daysUntil)}
                            {item.isPartial
                              ? ` · Abonado ${formatDop(item.paidAmountDop)}`
                              : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setAbonoTarget(item)}
                          className="px-2 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 inline-flex items-center gap-1"
                        >
                          <Coins className="w-3 h-3" />
                          <span>Abonar</span>
                        </button>
                        <span className="text-sm font-semibold font-mono-num text-slate-900">
                          {item.isEstimated ? '≈ ' : ''}
                          {formatDop(item.remainingAmountDop)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'calendario' && (
          <CalendarView
            monthKey={activeMonthKey}
            overview={overview}
            today={today}
            onTogglePaid={handleTogglePaid}
            onEditPayment={(item) =>
              setPaymentModalState({
                open: true,
                payment: item.template,
                dayOverride: item.hasMonthDayOverride
                  ? item.effectiveDay
                  : undefined,
                allowMonthOnlyDateEdit: true,
              })
            }
          />
        )}

        {activeTab === 'prestamos' && (
          <LoansView
            loans={store.loans}
            loanPayments={store.loanPayments}
            loanVouchers={store.loanVouchers}
            mode={store.mode}
            partner1Name={store.couple.partner1Name}
            partner2Name={store.couple.partner2Name}
            onUpsertLoan={(loan) => void upsertLoan(loan)}
            onDeleteLoan={(id) => void deleteLoan(id)}
            onAddLoanPayment={(payment, voucher) =>
              void addLoanPaymentWithVoucher(payment, voucher)
            }
            onDeleteLoanPayment={(id) => void deleteLoanPayment(id)}
          />
        )}

        {activeTab === 'calculadora' && (
          <CalculatorView overview={overview} loans={store.loans} />
        )}

        {activeTab === 'pagos' && (
          <RecurringTable
            payments={store.payments}
            usdRate={store.settings.usdRate}
            onAddNew={() =>
              setPaymentModalState({
                open: true,
                payment: null,
                allowMonthOnlyDateEdit: false,
              })
            }
            onEdit={(template) =>
              setPaymentModalState({
                open: true,
                payment: template,
                allowMonthOnlyDateEdit: false,
              })
            }
            onDelete={(id) => void deletePayment(id)}
            onClearAll={() => void clearAllPayments()}
            onRestoreInitial={() => void restoreInitialPayments()}
          />
        )}
      </main>

      {/* Modals */}
      {paymentModalState.open && (
        <PaymentModal
          initialPayment={paymentModalState.payment}
          initialDayOverride={paymentModalState.dayOverride}
          activeMonthKey={activeMonthKey}
          usdRate={store.settings.usdRate}
          allowMonthOnlyDateEdit={paymentModalState.allowMonthOnlyDateEdit}
          onClose={() =>
            setPaymentModalState({
              open: false,
              payment: null,
              allowMonthOnlyDateEdit: false,
            })
          }
          onSaveTemplate={(p) => void upsertPayment(p)}
          onSaveMonthDayOnly={handleSaveMonthDayOnly}
          onDelete={(id) => void deletePayment(id)}
        />
      )}

      {usdConfirmTarget && (
        <UsdConfirmModal
          payment={usdConfirmTarget}
          usdRate={store.settings.usdRate}
          onClose={() => setUsdConfirmTarget(null)}
          onConfirm={handleConfirmUsdPayment}
        />
      )}

      {abonoTarget && (
        <AbonoModal
          payment={abonoTarget}
          mode={store.mode}
          partner1Name={store.couple.partner1Name}
          partner2Name={store.couple.partner2Name}
          defaultPartnerSlot={activePartnerSlot}
          onClose={() => setAbonoTarget(null)}
          onConfirmAbono={(amountDop, slot) =>
            void addAbono(
              activeMonthKey,
              abonoTarget.template.id,
              amountDop,
              abonoTarget.effectiveDopAmount,
              slot,
            )
          }
        />
      )}
    </div>
  );
}
