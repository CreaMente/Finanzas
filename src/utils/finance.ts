import {
  FinanceStoreData,
  LoanPaymentRecord,
  LoanRecord,
  LoanSummary,
  MonthBudget,
  MonthlyOverview,
  MonthlyPaymentState,
  PaymentTemplate,
  QuincenaId,
  QuincenaSummary,
  ResolvedPayment,
  WorkspaceMode,
} from '../types/finance';

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatDop(amount: number): string {
  const isNegative = amount < 0;
  const abs = Math.abs(round2(amount));
  const hasDecimals = Math.abs(abs - Math.round(abs)) > 0.001;
  const formatted = new Intl.NumberFormat('es-DO', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(abs);
  return `${isNegative ? '-' : ''}RD$ ${formatted}`;
}

export function formatUsd(amount: number): string {
  const abs = Math.abs(round2(amount));
  const hasDecimals = Math.abs(abs - Math.round(abs)) > 0.001;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(abs);
  return `US$ ${formatted}`;
}

export function getMonthKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function parseMonthKey(monthKey: string): { year: number; monthIndex: number } {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const monthIndex = Number(mStr) - 1;
  return { year, monthIndex };
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const { year, monthIndex } = parseMonthKey(monthKey);
  const d = new Date(year, monthIndex + deltaMonths, 1);
  return getMonthKey(d);
}

export function formatMonthLabel(monthKey: string): string {
  const { year, monthIndex } = parseMonthKey(monthKey);
  const d = new Date(year, monthIndex, 1);
  const raw = new Intl.DateTimeFormat('es-DO', {
    month: 'long',
    year: 'numeric',
  }).format(d);
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function clampDayToMonth(day: number, monthKey: string): number {
  const { year, monthIndex } = parseMonthKey(monthKey);
  const maxDay = getDaysInMonth(year, monthIndex);
  return Math.max(1, Math.min(day, maxDay));
}

export function buildPaymentStateKey(monthKey: string, paymentId: string): string {
  return `${monthKey}__${paymentId}`;
}

export function createDefaultPaymentState(monthKey: string, paymentId: string): MonthlyPaymentState {
  return {
    monthKey,
    paymentId,
    paid: false,
    paidAmount: 0,
    partner1PaidAmount: 0,
    partner2PaidAmount: 0,
    lastPaidBy: '',
    paidAt: '',
    hasActualAmount: false,
    actualAmount: 0,
    hasUsdPaidDetails: false,
    confirmedUsdAmount: 0,
    confirmedUsdRate: 0,
    confirmedDopAmount: 0,
    overrideDay: 0,
    overrideQuincena: 'inherit',
  };
}

export function getEffectiveMonthBudget(store: FinanceStoreData, monthKey: string): MonthBudget {
  const direct = store.months[monthKey];
  if (direct) {
    return {
      monthKey,
      income15: direct.income15 ?? store.settings.defaultIncome15,
      income30: direct.income30 ?? store.settings.defaultIncome30,
      income15P2: direct.income15P2 ?? store.couple.defaultIncome15P2,
      income30P2: direct.income30P2 ?? store.couple.defaultIncome30P2,
      currentBalance: direct.currentBalance ?? 0,
    };
  }

  const previousKeys = Object.keys(store.months)
    .filter((k) => k < monthKey)
    .sort();
  if (previousKeys.length > 0) {
    const latestPrev = store.months[previousKeys[previousKeys.length - 1]];
    return {
      monthKey,
      income15: latestPrev.income15,
      income30: latestPrev.income30,
      income15P2: latestPrev.income15P2 ?? store.couple.defaultIncome15P2,
      income30P2: latestPrev.income30P2 ?? store.couple.defaultIncome30P2,
      currentBalance: 0,
    };
  }

  if (store.mode === 'couple') {
    return {
      monthKey,
      income15: store.couple.defaultIncome15P1,
      income30: store.couple.defaultIncome30P1,
      income15P2: store.couple.defaultIncome15P2,
      income30P2: store.couple.defaultIncome30P2,
      currentBalance: 0,
    };
  }

  return {
    monthKey,
    income15: store.settings.defaultIncome15,
    income30: store.settings.defaultIncome30,
    income15P2: 0,
    income30P2: 0,
    currentBalance: 0,
  };
}

export function assignQuincena(
  template: PaymentTemplate,
  effectiveDay: number,
  state: MonthlyPaymentState | null,
): QuincenaId {
  if (state && (state.overrideQuincena === '15' || state.overrideQuincena === '30')) {
    return state.overrideQuincena;
  }
  if (template.fixedQuincena === '15' || template.fixedQuincena === '30') {
    return template.fixedQuincena;
  }
  return effectiveDay <= 15 ? '15' : '30';
}

export function convertUsdToDop(usdAmount: number, usdRate: number): number {
  return round2(usdAmount * usdRate);
}

export function calculateDaysUntil(
  monthKey: string,
  day: number,
  today: Date,
): number {
  const { year, monthIndex } = parseMonthKey(monthKey);
  const targetMidnight = new Date(year, monthIndex, day).getTime();
  const todayMidnight = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  ).getTime();
  return Math.round((targetMidnight - todayMidnight) / (1000 * 60 * 60 * 24));
}

export function resolvePaymentForMonth(
  template: PaymentTemplate,
  monthKey: string,
  usdRate: number,
  state: MonthlyPaymentState | null,
  today: Date,
): ResolvedPayment {
  const hasMonthDayOverride = Boolean(state && state.overrideDay > 0);
  const rawDay = hasMonthDayOverride && state ? state.overrideDay : template.day;
  const effectiveDay = clampDayToMonth(rawDay, monthKey);
  const quincena = assignQuincena(template, effectiveDay, state);
  const hasMonthQuincenaOverride = Boolean(state && state.overrideQuincena !== 'inherit');

  const daysUntil = calculateDaysUntil(monthKey, effectiveDay, today);

  const hasConfirmedActual = Boolean(state?.hasActualAmount);
  const effectiveOriginalAmount =
    hasConfirmedActual && state ? state.actualAmount : template.amount;

  const isAutoDebitTriggered = template.autoDebit && daysUntil <= 0;
  const manualPaid = state?.paid ?? false;

  const isUsdLocked = Boolean(
    (manualPaid || isAutoDebitTriggered) &&
      template.currency === 'USD' &&
      state?.hasUsdPaidDetails,
  );

  let effectiveDopAmount: number;
  if (isUsdLocked && state) {
    effectiveDopAmount = round2(state.confirmedDopAmount);
  } else if (template.currency === 'USD') {
    effectiveDopAmount = convertUsdToDop(effectiveOriginalAmount, usdRate);
  } else {
    effectiveDopAmount = round2(effectiveOriginalAmount);
  }

  // Partial payment (abono) calculation
  const rawPaidAmount = state?.paidAmount ?? 0;
  const isPaid =
    manualPaid ||
    isAutoDebitTriggered ||
    (effectiveDopAmount > 0 && rawPaidAmount >= effectiveDopAmount - 0.01);

  const paidAmountDop = isPaid
    ? round2(Math.max(effectiveDopAmount, rawPaidAmount))
    : round2(Math.min(effectiveDopAmount, Math.max(0, rawPaidAmount)));

  const remainingAmountDop = isPaid
    ? 0
    : round2(Math.max(0, effectiveDopAmount - paidAmountDop));

  const isPartial = !isPaid && paidAmountDop > 0;
  const partner1PaidDop = round2(state?.partner1PaidAmount ?? 0);
  const partner2PaidDop = round2(state?.partner2PaidAmount ?? 0);

  const isEstimated = template.isVariable && !hasConfirmedActual && !isPaid;
  const isOverdue = !isPaid && daysUntil < 0;

  return {
    template,
    state,
    effectiveDay,
    hasMonthDayOverride,
    quincena,
    hasMonthQuincenaOverride,
    effectiveOriginalAmount,
    effectiveDopAmount,
    paidAmountDop,
    remainingAmountDop,
    partner1PaidDop,
    partner2PaidDop,
    isPartial,
    isEstimated,
    hasConfirmedActual,
    isPaid,
    isAutoDebitTriggered,
    isUsdLocked,
    isOverdue,
    daysUntil,
  };
}

function summarizeQuincena(
  quincena: QuincenaId,
  incomeP1: number,
  incomeP2: number,
  payments: ResolvedPayment[],
): QuincenaSummary {
  const sorted = [...payments].sort((a, b) => {
    if (a.effectiveDay !== b.effectiveDay) return a.effectiveDay - b.effectiveDay;
    return a.template.name.localeCompare(b.template.name, 'es');
  });

  const income = round2(incomeP1 + incomeP2);
  const total = round2(sorted.reduce((sum, p) => sum + p.effectiveDopAmount, 0));
  const paid = round2(sorted.reduce((sum, p) => sum + p.paidAmountDop, 0));
  const pending = round2(Math.max(0, total - paid));
  const remaining = round2(income - total);
  const usedPercent = income > 0 ? Math.round((total / income) * 100) : 0;

  return {
    quincena,
    income,
    incomeP1: round2(incomeP1),
    incomeP2: round2(incomeP2),
    total,
    paid,
    pending,
    remaining,
    usedPercent,
    payments: sorted,
  };
}

export function buildMonthlyOverview(
  store: FinanceStoreData,
  monthKey: string,
  today: Date = new Date(),
  overrideMode?: WorkspaceMode,
): MonthlyOverview {
  const mode = overrideMode ?? store.mode;
  const budget = getEffectiveMonthBudget(store, monthKey);
  const p2Income15 = mode === 'couple' ? budget.income15P2 : 0;
  const p2Income30 = mode === 'couple' ? budget.income30P2 : 0;

  const activePayments = store.payments.filter(
    (p) => p.kind === 'recurring' || (p.kind === 'once' && p.monthKey === monthKey),
  );

  const resolved = activePayments.map((template) => {
    const stateKey = buildPaymentStateKey(monthKey, template.id);
    const state = store.paymentStates[stateKey] ?? null;
    return resolvePaymentForMonth(
      template,
      monthKey,
      store.settings.usdRate,
      state,
      today,
    );
  });

  const q15Payments = resolved.filter((p) => p.quincena === '15');
  const q30Payments = resolved.filter((p) => p.quincena === '30');

  const quincena15 = summarizeQuincena('15', budget.income15, p2Income15, q15Payments);
  const quincena30 = summarizeQuincena('30', budget.income30, p2Income30, q30Payments);

  const partner1Income = round2(budget.income15 + budget.income30);
  const partner2Income = round2(p2Income15 + p2Income30);
  const monthlyIncome = round2(partner1Income + partner2Income);
  const totalToPay = round2(quincena15.total + quincena30.total);
  const totalPaid = round2(quincena15.paid + quincena30.paid);
  const totalPending = round2(quincena15.pending + quincena30.pending);
  const currentBalance = round2(budget.currentBalance);
  const balanceAfterPending = round2(currentBalance - totalPending);
  const freeFromIncome = round2(monthlyIncome - totalToPay);

  const partner1PaidTotal = round2(
    resolved.reduce((sum, p) => {
      if (p.partner1PaidDop > 0 || p.partner2PaidDop > 0) {
        return sum + p.partner1PaidDop;
      }
      return p.isPaid ? sum + p.paidAmountDop : sum;
    }, 0),
  );
  const partner2PaidTotal = round2(
    resolved.reduce((sum, p) => sum + p.partner2PaidDop, 0),
  );

  const completionPercent =
    totalToPay > 0
      ? Math.min(100, Math.round((totalPaid / totalToPay) * 100))
      : 0;

  return {
    monthKey,
    monthlyIncome,
    partner1Income,
    partner2Income,
    currentBalance,
    totalToPay,
    totalPaid,
    totalPending,
    balanceAfterPending,
    freeFromIncome,
    partner1PaidTotal,
    partner2PaidTotal,
    completionPercent,
    quincena15,
    quincena30,
  };
}

export function getUpcomingPayments(overview: MonthlyOverview): ResolvedPayment[] {
  const all = [...overview.quincena15.payments, ...overview.quincena30.payments];
  return all.filter((p) => !p.isPaid).sort((a, b) => a.daysUntil - b.daysUntil);
}

export function getDueSoonAlerts(
  overview: MonthlyOverview,
  leadDays = 2,
): ResolvedPayment[] {
  const all = [...overview.quincena15.payments, ...overview.quincena30.payments];
  return all
    .filter((p) => !p.isPaid && p.daysUntil <= leadDays)
    .sort((a, b) => a.daysUntil - b.daysUntil);
}

export function summarizeLoans(
  loans: LoanRecord[],
  loanPayments: LoanPaymentRecord[],
): LoanSummary[] {
  return loans.map((loan) => {
    const matching = loanPayments.filter((lp) => lp.loanId === loan.id);
    const paidTotal = round2(matching.reduce((sum, lp) => sum + lp.amount, 0));
    const remainingTotal = round2(Math.max(0, loan.totalAmount - paidTotal));
    const progressPercent =
      loan.totalAmount > 0
        ? Math.min(100, Math.round((paidTotal / loan.totalAmount) * 100))
        : 0;

    return {
      loan,
      paidTotal,
      remainingTotal,
      progressPercent,
      paymentsCount: matching.length,
    };
  });
}

export function searchLoanPayments(
  loanPayments: LoanPaymentRecord[],
  loans: LoanRecord[],
  queryText: string,
): LoanPaymentRecord[] {
  const q = queryText.trim().toLowerCase();
  const loanMap = new Map(loans.map((l) => [l.id, l]));
  const sorted = [...loanPayments].sort((a, b) => b.date.localeCompare(a.date));
  if (!q) return sorted;

  return sorted.filter((lp) => {
    const loan = loanMap.get(lp.loanId);
    const haystack = [
      lp.date,
      lp.note,
      lp.paidBy,
      String(lp.amount),
      loan?.name ?? '',
      loan?.lender ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function formatRelativeDays(daysUntil: number): string {
  if (daysUntil < -1) return `Venció hace ${Math.abs(daysUntil)} días`;
  if (daysUntil === -1) return 'Venció ayer';
  if (daysUntil === 0) return 'Vence hoy';
  if (daysUntil === 1) return 'Vence mañana';
  return `En ${daysUntil} días`;
}

export function buildSlugId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}-${ts}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'MF-';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}
