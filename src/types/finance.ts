export type Currency = 'DOP' | 'USD';
export type QuincenaId = '15' | '30';
export type FixedQuincena = 'auto' | QuincenaId;
export type PaymentKind = 'recurring' | 'once';
export type WorkspaceMode = 'individual' | 'couple';
export type CoupleTheme = 'house' | 'pet';
export type PartnerSlot = 'p1' | 'p2';

export interface PaymentTemplate {
  id: string;
  name: string;
  amount: number;
  currency: Currency;
  day: number;
  category: string;
  isVariable: boolean;
  autoDebit: boolean;
  fixedQuincena: FixedQuincena;
  kind: PaymentKind;
  /** Empty string for recurring payments, 'YYYY-MM' for one-time payments. */
  monthKey: string;
}

export interface MonthBudget {
  monthKey: string;
  income15: number;
  income30: number;
  income15P2: number;
  income30P2: number;
  currentBalance: number;
}

export interface MonthlyPaymentState {
  monthKey: string;
  paymentId: string;
  paid: boolean;
  paidAmount: number;
  partner1PaidAmount: number;
  partner2PaidAmount: number;
  lastPaidBy: string;
  paidAt: string;
  hasActualAmount: boolean;
  actualAmount: number;
  hasUsdPaidDetails: boolean;
  confirmedUsdAmount: number;
  confirmedUsdRate: number;
  confirmedDopAmount: number;
  /** 0 means inherit payment template day; 1..31 overrides day for this month only. */
  overrideDay: number;
  overrideQuincena: 'inherit' | QuincenaId;
}

export interface UserSettings {
  usdRate: number;
  usdRateUpdatedAt: string;
  defaultIncome15: number;
  defaultIncome30: number;
  activeCoupleId: string;
}

export interface CoupleProfile {
  id: string;
  inviteCode: string;
  ownerUid: string;
  memberUids: string[];
  partner1Name: string;
  partner2Name: string;
  theme: CoupleTheme;
  defaultIncome15P1: number;
  defaultIncome30P1: number;
  defaultIncome15P2: number;
  defaultIncome30P2: number;
}

export interface LoanRecord {
  id: string;
  name: string;
  lender: string;
  totalAmount: number;
  installmentAmount: number;
  notes: string;
}

export interface LoanPaymentRecord {
  id: string;
  loanId: string;
  amount: number;
  date: string;
  note: string;
  paidBy: string;
  hasVoucher: boolean;
}

export interface LoanVoucherRecord {
  id: string;
  loanPaymentId: string;
  fileName: string;
  dataUrl: string;
}

export interface FinanceStoreData {
  mode: WorkspaceMode;
  settings: UserSettings;
  couple: CoupleProfile;
  payments: PaymentTemplate[];
  months: Record<string, MonthBudget>;
  paymentStates: Record<string, MonthlyPaymentState>;
  loans: LoanRecord[];
  loanPayments: LoanPaymentRecord[];
  loanVouchers: Record<string, LoanVoucherRecord>;
}

export interface ResolvedPayment {
  template: PaymentTemplate;
  state: MonthlyPaymentState | null;
  effectiveDay: number;
  hasMonthDayOverride: boolean;
  quincena: QuincenaId;
  hasMonthQuincenaOverride: boolean;
  effectiveOriginalAmount: number;
  effectiveDopAmount: number;
  paidAmountDop: number;
  remainingAmountDop: number;
  partner1PaidDop: number;
  partner2PaidDop: number;
  isPartial: boolean;
  isEstimated: boolean;
  hasConfirmedActual: boolean;
  isPaid: boolean;
  isAutoDebitTriggered: boolean;
  isUsdLocked: boolean;
  isOverdue: boolean;
  daysUntil: number;
}

export interface QuincenaSummary {
  quincena: QuincenaId;
  income: number;
  incomeP1: number;
  incomeP2: number;
  total: number;
  paid: number;
  pending: number;
  remaining: number;
  usedPercent: number;
  payments: ResolvedPayment[];
}

export interface MonthlyOverview {
  monthKey: string;
  monthlyIncome: number;
  partner1Income: number;
  partner2Income: number;
  currentBalance: number;
  totalToPay: number;
  totalPaid: number;
  totalPending: number;
  balanceAfterPending: number;
  freeFromIncome: number;
  partner1PaidTotal: number;
  partner2PaidTotal: number;
  completionPercent: number;
  quincena15: QuincenaSummary;
  quincena30: QuincenaSummary;
}

export interface LoanSummary {
  loan: LoanRecord;
  paidTotal: number;
  remainingTotal: number;
  progressPercent: number;
  paymentsCount: number;
}
