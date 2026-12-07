import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialFinanceStore } from '../data/initialPayments';
import {
  buildMonthlyOverview,
  buildPaymentStateKey,
  clampDayToMonth,
  convertUsdToDop,
  createDefaultPaymentState,
  getDueSoonAlerts,
  getEffectiveMonthBudget,
  getUpcomingPayments,
  searchLoanPayments,
  summarizeLoans,
} from './finance';

test('initial notepad budget totals match 14,107 quincenal and 28,214 mensual', () => {
  const store = createInitialFinanceStore('2026-12-05');
  const overview = buildMonthlyOverview(store, '2026-12', new Date(2026, 11, 5));

  assert.equal(overview.monthlyIncome, 28214);
  assert.equal(overview.quincena15.income, 14107);
  assert.equal(overview.quincena30.income, 14107);
  assert.equal(overview.quincena15.total, 5530);
  assert.equal(overview.quincena30.total, 5900);
  assert.equal(overview.totalToPay, 11430);
  assert.equal(overview.totalPaid, 0);
  assert.equal(overview.totalPending, 11430);
  assert.equal(overview.freeFromIncome, 16784);
});

test('partial payments (abonos) update paid, pending, and complete when reaching total', () => {
  const store = createInitialFinanceStore('2026-12-05');
  const internetKey = buildPaymentStateKey('2026-12', 'pago-internet');

  // Partial abono of 500 on Internet (1,230 total)
  store.paymentStates[internetKey] = {
    ...createDefaultPaymentState('2026-12', 'pago-internet'),
    paidAmount: 500,
    partner1PaidAmount: 500,
    lastPaidBy: 'Persona 1',
    paidAt: '2026-12-05',
  };

  let overview = buildMonthlyOverview(store, '2026-12', new Date(2026, 11, 5));
  let internet = overview.quincena15.payments.find((p) => p.template.id === 'pago-internet');
  assert.ok(internet);
  assert.equal(internet.isPartial, true);
  assert.equal(internet.isPaid, false);
  assert.equal(internet.paidAmountDop, 500);
  assert.equal(internet.remainingAmountDop, 730);
  assert.equal(overview.quincena15.paid, 500);
  assert.equal(overview.quincena15.pending, 5530 - 500);

  // Second abono of 730 completes Internet (500 + 730 = 1230)
  store.paymentStates[internetKey].paidAmount = 1230;
  overview = buildMonthlyOverview(store, '2026-12', new Date(2026, 11, 5));
  internet = overview.quincena15.payments.find((p) => p.template.id === 'pago-internet');
  assert.ok(internet);
  assert.equal(internet.isPartial, false);
  assert.equal(internet.isPaid, true);
  assert.equal(internet.remainingAmountDop, 0);
});

test('couple mode combines both partners incomes and tracks individual contributions', () => {
  const store = createInitialFinanceStore('2026-12-05');
  store.mode = 'couple';
  store.couple.partner1Name = 'Alex';
  store.couple.partner2Name = 'Sofía';
  store.months['2026-12'] = {
    monthKey: '2026-12',
    income15: 14107,
    income30: 14107,
    income15P2: 12000,
    income30P2: 12000,
    currentBalance: 10000,
  };

  const gymKey = buildPaymentStateKey('2026-12', 'pago-gym');
  store.paymentStates[gymKey] = {
    ...createDefaultPaymentState('2026-12', 'pago-gym'),
    paid: true,
    paidAmount: 1500,
    partner1PaidAmount: 750,
    partner2PaidAmount: 750,
    lastPaidBy: 'Sofía',
  };

  const overview = buildMonthlyOverview(store, '2026-12', new Date(2026, 11, 5));
  assert.equal(overview.partner1Income, 28214);
  assert.equal(overview.partner2Income, 24000);
  assert.equal(overview.monthlyIncome, 52214);
  assert.equal(overview.partner1PaidTotal, 750);
  assert.equal(overview.partner2PaidTotal, 750);
  assert.equal(overview.completionPercent, Math.round((1500 / 11430) * 100));
});

test('loans summary and voucher search filter accurately by date, note, and lender', () => {
  const loans = [
    {
      id: 'loan-1',
      name: 'Préstamo Vehículo',
      lender: 'Banco Popular',
      totalAmount: 100000,
      installmentAmount: 8500,
      notes: 'Cuota los días 20',
    },
  ];
  const loanPayments = [
    {
      id: 'lp-1',
      loanId: 'loan-1',
      amount: 8500,
      date: '2026-11-20',
      note: 'Transferencia #4412',
      paidBy: 'Alex',
      hasVoucher: true,
    },
    {
      id: 'lp-2',
      loanId: 'loan-1',
      amount: 10000,
      date: '2026-12-05',
      note: 'Abono extra capital',
      paidBy: 'Sofía',
      hasVoucher: false,
    },
  ];

  const summaries = summarizeLoans(loans, loanPayments);
  assert.equal(summaries[0].paidTotal, 18500);
  assert.equal(summaries[0].remainingTotal, 81500);
  assert.equal(summaries[0].progressPercent, 19);

  assert.equal(searchLoanPayments(loanPayments, loans, '4412').length, 1);
  assert.equal(searchLoanPayments(loanPayments, loans, '2026-12-05').length, 1);
  assert.equal(searchLoanPayments(loanPayments, loans, 'Popular').length, 2);
});

test('USD conversion locks on confirm, due-soon alerts trigger <= 2 days, and Feb clamps day 30', () => {
  assert.equal(clampDayToMonth(30, '2026-02'), 28);
  assert.equal(convertUsdToDop(10, 60.5), 605);

  const store = createInitialFinanceStore('2026-12-05');
  store.settings.usdRate = 60;
  store.payments.push({
    id: 'claude-usd',
    name: 'Claude Pro',
    amount: 20,
    currency: 'USD',
    day: 20,
    category: 'Suscripciones',
    isVariable: false,
    autoDebit: false,
    fixedQuincena: 'auto',
    kind: 'recurring',
    monthKey: '',
  });
  const stateKey = buildPaymentStateKey('2026-12', 'claude-usd');
  store.paymentStates[stateKey] = {
    ...createDefaultPaymentState('2026-12', 'claude-usd'),
    paid: true,
    paidAmount: 1245,
    paidAt: '2026-12-10',
    hasUsdPaidDetails: true,
    confirmedUsdAmount: 20,
    confirmedUsdRate: 60,
    confirmedDopAmount: 1245,
  };
  store.settings.usdRate = 65;

  // On Dec 14, day 15 items are 1 day away -> due soon alerts must include Q15 unpaid items
  const dec14Overview = buildMonthlyOverview(store, '2026-12', new Date(2026, 11, 14));
  const claude = dec14Overview.quincena30.payments.find((p) => p.template.id === 'claude-usd');
  assert.ok(claude);
  assert.equal(claude.effectiveDopAmount, 1245);

  const alerts = getDueSoonAlerts(dec14Overview, 2);
  assert.equal(alerts.length, 5);
  assert.equal(alerts[0].daysUntil, 1);
  assert.ok(getUpcomingPayments(dec14Overview).length >= 5);
  assert.equal(getEffectiveMonthBudget(store, '2027-01').income15, 14107);
});
