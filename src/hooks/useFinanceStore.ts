import { useCallback, useEffect, useRef, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { createInitialFinanceStore } from '../data/initialPayments';
import {
  CoupleProfile,
  CoupleTheme,
  FinanceStoreData,
  LoanPaymentRecord,
  LoanRecord,
  LoanVoucherRecord,
  MonthBudget,
  MonthlyPaymentState,
  PartnerSlot,
  PaymentTemplate,
  QuincenaId,
  WorkspaceMode,
} from '../types/finance';
import {
  buildPaymentStateKey,
  buildSlugId,
  createDefaultPaymentState,
  generateInviteCode,
  getEffectiveMonthBudget,
  round2,
} from '../utils/finance';

const LOCAL_STORAGE_KEY = 'mis-finanzas-quincenales-v2';
const LEGACY_LOCAL_STORAGE_KEY = 'mis-finanzas-quincenales-v1';

export type SaveStatus = 'saved' | 'saving' | 'error';

function normalizeLoadedStore(raw: Partial<FinanceStoreData> | null): FinanceStoreData {
  const fallback = createInitialFinanceStore();
  if (!raw) return fallback;

  const rawPayments = Array.isArray(raw.payments) ? raw.payments : fallback.payments;
  const rawStates: Record<string, MonthlyPaymentState> = {};
  if (raw.paymentStates && typeof raw.paymentStates === 'object') {
    for (const [k, s] of Object.entries(raw.paymentStates)) {
      if (!s) continue;
      rawStates[k] = {
        ...createDefaultPaymentState(s.monthKey, s.paymentId),
        ...s,
        paidAmount: Number(s.paidAmount || 0),
        partner1PaidAmount: Number(s.partner1PaidAmount || 0),
        partner2PaidAmount: Number(s.partner2PaidAmount || 0),
        lastPaidBy: typeof s.lastPaidBy === 'string' ? s.lastPaidBy : '',
      };
    }
  }

  const rawMonths: Record<string, MonthBudget> = {};
  if (raw.months && typeof raw.months === 'object') {
    for (const [k, m] of Object.entries(raw.months)) {
      if (!m) continue;
      rawMonths[k] = {
        monthKey: m.monthKey || k,
        income15: Number(m.income15 ?? fallback.settings.defaultIncome15),
        income30: Number(m.income30 ?? fallback.settings.defaultIncome30),
        income15P2: Number(m.income15P2 ?? fallback.couple.defaultIncome15P2),
        income30P2: Number(m.income30P2 ?? fallback.couple.defaultIncome30P2),
        currentBalance: Number(m.currentBalance ?? 0),
      };
    }
  }

  return {
    mode: raw.mode === 'couple' ? 'couple' : 'individual',
    settings: {
      usdRate: Number(raw.settings?.usdRate) || fallback.settings.usdRate,
      usdRateUpdatedAt:
        raw.settings?.usdRateUpdatedAt || fallback.settings.usdRateUpdatedAt,
      defaultIncome15:
        typeof raw.settings?.defaultIncome15 === 'number'
          ? raw.settings.defaultIncome15
          : fallback.settings.defaultIncome15,
      defaultIncome30:
        typeof raw.settings?.defaultIncome30 === 'number'
          ? raw.settings.defaultIncome30
          : fallback.settings.defaultIncome30,
      activeCoupleId:
        typeof raw.settings?.activeCoupleId === 'string'
          ? raw.settings.activeCoupleId
          : '',
    },
    couple: {
      id: typeof raw.couple?.id === 'string' ? raw.couple.id : '',
      inviteCode: typeof raw.couple?.inviteCode === 'string' ? raw.couple.inviteCode : '',
      ownerUid: typeof raw.couple?.ownerUid === 'string' ? raw.couple.ownerUid : '',
      memberUids: Array.isArray(raw.couple?.memberUids) ? raw.couple.memberUids : [],
      partner1Name: raw.couple?.partner1Name || fallback.couple.partner1Name,
      partner2Name: raw.couple?.partner2Name || fallback.couple.partner2Name,
      theme: raw.couple?.theme === 'pet' ? 'pet' : 'house',
      defaultIncome15P1:
        typeof raw.couple?.defaultIncome15P1 === 'number'
          ? raw.couple.defaultIncome15P1
          : fallback.couple.defaultIncome15P1,
      defaultIncome30P1:
        typeof raw.couple?.defaultIncome30P1 === 'number'
          ? raw.couple.defaultIncome30P1
          : fallback.couple.defaultIncome30P1,
      defaultIncome15P2:
        typeof raw.couple?.defaultIncome15P2 === 'number'
          ? raw.couple.defaultIncome15P2
          : fallback.couple.defaultIncome15P2,
      defaultIncome30P2:
        typeof raw.couple?.defaultIncome30P2 === 'number'
          ? raw.couple.defaultIncome30P2
          : fallback.couple.defaultIncome30P2,
    },
    payments: rawPayments,
    months: rawMonths,
    paymentStates: rawStates,
    loans: Array.isArray(raw.loans) ? raw.loans : [],
    loanPayments: Array.isArray(raw.loanPayments) ? raw.loanPayments : [],
    loanVouchers:
      raw.loanVouchers && typeof raw.loanVouchers === 'object'
        ? raw.loanVouchers
        : {},
  };
}

function loadLocalStore(): FinanceStoreData {
  try {
    const rawV2 = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (rawV2) {
      return normalizeLoadedStore(JSON.parse(rawV2) as Partial<FinanceStoreData>);
    }
    const rawV1 = window.localStorage.getItem(LEGACY_LOCAL_STORAGE_KEY);
    if (rawV1) {
      return normalizeLoadedStore(JSON.parse(rawV1) as Partial<FinanceStoreData>);
    }
    return createInitialFinanceStore();
  } catch {
    return createInitialFinanceStore();
  }
}

function saveLocalStore(data: FinanceStoreData) {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function useFinanceStore() {
  const [store, setStore] = useState<FinanceStoreData>(() => loadLocalStore());
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [activePartnerSlot, setActivePartnerSlot] = useState<PartnerSlot>('p1');

  const storeRef = useRef(store);
  storeRef.current = store;

  useEffect(() => {
    saveLocalStore(store);
  }, [store]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Determine active Firestore collection scope ('users' or 'couples')
  const activeScope =
    user && store.mode === 'couple' && store.couple.id
      ? { root: 'couples' as const, scopeId: store.couple.id }
      : user
        ? { root: 'users' as const, scopeId: user.uid }
        : null;

  const uploadWorkspaceData = useCallback(
    async (
      root: 'users' | 'couples',
      scopeId: string,
      data: FinanceStoreData,
    ) => {
      const batch = writeBatch(db);

      for (const p of data.payments) {
        const pRef = doc(db, root, scopeId, 'payments', p.id);
        batch.set(pRef, {
          id: p.id,
          ownerId: scopeId,
          name: p.name.slice(0, 80),
          amount: p.amount,
          currency: p.currency,
          day: Math.trunc(p.day),
          category: p.category.slice(0, 40),
          isVariable: Boolean(p.isVariable),
          autoDebit: Boolean(p.autoDebit),
          fixedQuincena: p.fixedQuincena,
          kind: p.kind,
          monthKey: p.kind === 'recurring' ? '' : p.monthKey,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const m of Object.values(data.months)) {
        const mRef = doc(db, root, scopeId, 'months', m.monthKey);
        batch.set(mRef, {
          monthKey: m.monthKey,
          ownerId: scopeId,
          income15: m.income15,
          income30: m.income30,
          income15P2: m.income15P2 ?? 0,
          income30P2: m.income30P2 ?? 0,
          currentBalance: m.currentBalance,
          updatedAt: serverTimestamp(),
        });
      }

      for (const [stateId, s] of Object.entries(data.paymentStates)) {
        const sRef = doc(db, root, scopeId, 'paymentStates', stateId);
        batch.set(sRef, {
          monthKey: s.monthKey,
          paymentId: s.paymentId,
          ownerId: scopeId,
          paid: Boolean(s.paid),
          paidAmount: Number(s.paidAmount || 0),
          partner1PaidAmount: Number(s.partner1PaidAmount || 0),
          partner2PaidAmount: Number(s.partner2PaidAmount || 0),
          lastPaidBy: (s.lastPaidBy || '').slice(0, 60),
          paidAt: s.paidAt || '',
          hasActualAmount: Boolean(s.hasActualAmount),
          actualAmount: s.actualAmount || 0,
          hasUsdPaidDetails: Boolean(s.hasUsdPaidDetails),
          confirmedUsdAmount: s.confirmedUsdAmount || 0,
          confirmedUsdRate: s.confirmedUsdRate || 0,
          confirmedDopAmount: s.confirmedDopAmount || 0,
          overrideDay: Math.trunc(s.overrideDay || 0),
          overrideQuincena: s.overrideQuincena || 'inherit',
          updatedAt: serverTimestamp(),
        });
      }

      for (const l of data.loans) {
        const lRef = doc(db, root, scopeId, 'loans', l.id);
        batch.set(lRef, {
          id: l.id,
          ownerId: scopeId,
          name: l.name.slice(0, 80),
          lender: l.lender.slice(0, 80),
          totalAmount: l.totalAmount,
          installmentAmount: l.installmentAmount,
          notes: l.notes.slice(0, 300),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const lp of data.loanPayments) {
        const lpRef = doc(db, root, scopeId, 'loanPayments', lp.id);
        batch.set(lpRef, {
          id: lp.id,
          ownerId: scopeId,
          loanId: lp.loanId,
          amount: lp.amount,
          date: lp.date,
          note: lp.note.slice(0, 200),
          paidBy: lp.paidBy.slice(0, 60),
          hasVoucher: Boolean(lp.hasVoucher),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const v of Object.values(data.loanVouchers)) {
        if (!v.dataUrl || v.dataUrl.length > 350000) continue;
        const vRef = doc(db, root, scopeId, 'loanVouchers', v.id);
        batch.set(vRef, {
          id: v.id,
          ownerId: scopeId,
          loanPaymentId: v.loanPaymentId,
          fileName: v.fileName.slice(0, 120),
          dataUrl: v.dataUrl,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
    },
    [],
  );

  const uploadLocalToUserCloud = useCallback(
    async (uid: string, data: FinanceStoreData) => {
      const userRef = doc(db, 'users', uid);
      await setDoc(userRef, {
        uid,
        usdRate: data.settings.usdRate,
        usdRateUpdatedAt: data.settings.usdRateUpdatedAt,
        defaultIncome15: data.settings.defaultIncome15,
        defaultIncome30: data.settings.defaultIncome30,
        activeCoupleId: data.settings.activeCoupleId || '',
        updatedAt: serverTimestamp(),
      });
      await uploadWorkspaceData('users', uid, data);
    },
    [uploadWorkspaceData],
  );

  // Listen to user profile doc when signed in
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;
    let active = true;

    const bootstrapUser = async () => {
      setIsSyncingCloud(true);
      setSyncError(null);
      try {
        const userDocRef = doc(db, 'users', uid);
        const snap = await getDoc(userDocRef);
        if (!snap.exists()) {
          await uploadLocalToUserCloud(uid, storeRef.current);
        }
      } catch (error) {
        if (active) {
          setSyncError(
            'No se pudo conectar con la nube. Tus cambios siguen guardados localmente.',
          );
          setIsSyncingCloud(false);
        }
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      }
    };

    void bootstrapUser();

    const unsubUser = onSnapshot(
      doc(db, 'users', uid),
      (snapshot) => {
        if (!snapshot.exists()) return;
        const d = snapshot.data();
        const remoteCoupleId =
          typeof d.activeCoupleId === 'string' ? d.activeCoupleId : '';
        setStore((prev) => ({
          ...prev,
          mode: remoteCoupleId ? 'couple' : prev.mode,
          settings: {
            usdRate: typeof d.usdRate === 'number' ? d.usdRate : prev.settings.usdRate,
            usdRateUpdatedAt:
              typeof d.usdRateUpdatedAt === 'string'
                ? d.usdRateUpdatedAt
                : prev.settings.usdRateUpdatedAt,
            defaultIncome15:
              typeof d.defaultIncome15 === 'number'
                ? d.defaultIncome15
                : prev.settings.defaultIncome15,
            defaultIncome30:
              typeof d.defaultIncome30 === 'number'
                ? d.defaultIncome30
                : prev.settings.defaultIncome30,
            activeCoupleId: remoteCoupleId,
          },
          couple: remoteCoupleId
            ? { ...prev.couple, id: remoteCoupleId }
            : prev.couple,
        }));
        setIsSyncingCloud(false);
        setSaveStatus('saved');
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      },
    );

    return () => {
      active = false;
      unsubUser();
    };
  }, [authReady, user, uploadLocalToUserCloud]);

  // Subscribe to active workspace collections (users/{uid} OR couples/{coupleId})
  const scopeRoot = activeScope?.root ?? null;
  const scopeId = activeScope?.scopeId ?? null;

  useEffect(() => {
    if (!authReady || !user || !scopeRoot || !scopeId) return;

    const unsubs: (() => void)[] = [];

    if (scopeRoot === 'couples') {
      const unsubCouple = onSnapshot(
        doc(db, 'couples', scopeId),
        (snapshot) => {
          if (!snapshot.exists()) return;
          const d = snapshot.data();
          const memberUids = Array.isArray(d.memberUids) ? d.memberUids : [];
          if (memberUids[0] === user.uid) {
            setActivePartnerSlot('p1');
          } else if (memberUids[1] === user.uid) {
            setActivePartnerSlot('p2');
          }
          setStore((prev) => ({
            ...prev,
            mode: 'couple',
            settings: {
              ...prev.settings,
              usdRate: typeof d.usdRate === 'number' ? d.usdRate : prev.settings.usdRate,
              usdRateUpdatedAt:
                typeof d.usdRateUpdatedAt === 'string'
                  ? d.usdRateUpdatedAt
                  : prev.settings.usdRateUpdatedAt,
            },
            couple: {
              id: d.id,
              inviteCode: d.inviteCode,
              ownerUid: d.ownerUid,
              memberUids,
              partner1Name: d.partner1Name,
              partner2Name: d.partner2Name,
              theme: d.theme === 'pet' ? 'pet' : 'house',
              defaultIncome15P1: Number(d.defaultIncome15P1 ?? 0),
              defaultIncome30P1: Number(d.defaultIncome30P1 ?? 0),
              defaultIncome15P2: Number(d.defaultIncome15P2 ?? 0),
              defaultIncome30P2: Number(d.defaultIncome30P2 ?? 0),
            },
          }));
        },
        (error) => {
          handleFirestoreError(error, OperationType.GET, `couples/${scopeId}`);
        },
      );
      unsubs.push(unsubCouple);
    }

    const paymentsQ = query(
      collection(db, scopeRoot, scopeId, 'payments'),
      where('ownerId', '==', scopeId),
      limit(100),
    );
    unsubs.push(
      onSnapshot(
        paymentsQ,
        (snapshot) => {
          const items: PaymentTemplate[] = snapshot.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: d.id,
              name: d.name,
              amount: d.amount,
              currency: d.currency,
              day: d.day,
              category: d.category,
              isVariable: d.isVariable,
              autoDebit: d.autoDebit,
              fixedQuincena: d.fixedQuincena,
              kind: d.kind,
              monthKey: d.monthKey || '',
            };
          });
          setStore((prev) => ({ ...prev, payments: items }));
          setSaveStatus('saved');
        },
        (error) => {
          handleFirestoreError(
            error,
            OperationType.LIST,
            `${scopeRoot}/${scopeId}/payments`,
          );
        },
      ),
    );

    const monthsQ = query(
      collection(db, scopeRoot, scopeId, 'months'),
      where('ownerId', '==', scopeId),
      limit(60),
    );
    unsubs.push(
      onSnapshot(
        monthsQ,
        (snapshot) => {
          const nextMonths: Record<string, MonthBudget> = {};
          for (const docSnap of snapshot.docs) {
            const d = docSnap.data();
            nextMonths[d.monthKey] = {
              monthKey: d.monthKey,
              income15: Number(d.income15 ?? 0),
              income30: Number(d.income30 ?? 0),
              income15P2: Number(d.income15P2 ?? 0),
              income30P2: Number(d.income30P2 ?? 0),
              currentBalance: Number(d.currentBalance ?? 0),
            };
          }
          setStore((prev) => ({ ...prev, months: nextMonths }));
        },
        (error) => {
          handleFirestoreError(
            error,
            OperationType.LIST,
            `${scopeRoot}/${scopeId}/months`,
          );
        },
      ),
    );

    const statesQ = query(
      collection(db, scopeRoot, scopeId, 'paymentStates'),
      where('ownerId', '==', scopeId),
      limit(200),
    );
    unsubs.push(
      onSnapshot(
        statesQ,
        (snapshot) => {
          const nextStates: Record<string, MonthlyPaymentState> = {};
          for (const docSnap of snapshot.docs) {
            const d = docSnap.data();
            nextStates[docSnap.id] = {
              monthKey: d.monthKey,
              paymentId: d.paymentId,
              paid: Boolean(d.paid),
              paidAmount: Number(d.paidAmount || 0),
              partner1PaidAmount: Number(d.partner1PaidAmount || 0),
              partner2PaidAmount: Number(d.partner2PaidAmount || 0),
              lastPaidBy: typeof d.lastPaidBy === 'string' ? d.lastPaidBy : '',
              paidAt: d.paidAt || '',
              hasActualAmount: Boolean(d.hasActualAmount),
              actualAmount: Number(d.actualAmount || 0),
              hasUsdPaidDetails: Boolean(d.hasUsdPaidDetails),
              confirmedUsdAmount: Number(d.confirmedUsdAmount || 0),
              confirmedUsdRate: Number(d.confirmedUsdRate || 0),
              confirmedDopAmount: Number(d.confirmedDopAmount || 0),
              overrideDay: Number(d.overrideDay || 0),
              overrideQuincena: d.overrideQuincena || 'inherit',
            };
          }
          setStore((prev) => ({ ...prev, paymentStates: nextStates }));
        },
        (error) => {
          handleFirestoreError(
            error,
            OperationType.LIST,
            `${scopeRoot}/${scopeId}/paymentStates`,
          );
        },
      ),
    );

    const loansQ = query(
      collection(db, scopeRoot, scopeId, 'loans'),
      where('ownerId', '==', scopeId),
      limit(50),
    );
    unsubs.push(
      onSnapshot(
        loansQ,
        (snapshot) => {
          const nextLoans: LoanRecord[] = snapshot.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: d.id,
              name: d.name,
              lender: d.lender,
              totalAmount: Number(d.totalAmount || 0),
              installmentAmount: Number(d.installmentAmount || 0),
              notes: d.notes || '',
            };
          });
          setStore((prev) => ({ ...prev, loans: nextLoans }));
        },
        (error) => {
          handleFirestoreError(
            error,
            OperationType.LIST,
            `${scopeRoot}/${scopeId}/loans`,
          );
        },
      ),
    );

    const loanPaymentsQ = query(
      collection(db, scopeRoot, scopeId, 'loanPayments'),
      where('ownerId', '==', scopeId),
      limit(200),
    );
    unsubs.push(
      onSnapshot(
        loanPaymentsQ,
        (snapshot) => {
          const nextLoanPayments: LoanPaymentRecord[] = snapshot.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: d.id,
              loanId: d.loanId,
              amount: Number(d.amount || 0),
              date: d.date,
              note: d.note || '',
              paidBy: d.paidBy || '',
              hasVoucher: Boolean(d.hasVoucher),
            };
          });
          setStore((prev) => ({ ...prev, loanPayments: nextLoanPayments }));
        },
        (error) => {
          handleFirestoreError(
            error,
            OperationType.LIST,
            `${scopeRoot}/${scopeId}/loanPayments`,
          );
        },
      ),
    );

    const loanVouchersQ = query(
      collection(db, scopeRoot, scopeId, 'loanVouchers'),
      where('ownerId', '==', scopeId),
      limit(200),
    );
    unsubs.push(
      onSnapshot(
        loanVouchersQ,
        (snapshot) => {
          const nextVouchers: Record<string, LoanVoucherRecord> = {};
          for (const docSnap of snapshot.docs) {
            const d = docSnap.data();
            nextVouchers[d.loanPaymentId || docSnap.id] = {
              id: d.id,
              loanPaymentId: d.loanPaymentId,
              fileName: d.fileName || '',
              dataUrl: d.dataUrl || '',
            };
          }
          setStore((prev) => ({ ...prev, loanVouchers: nextVouchers }));
        },
        (error) => {
          handleFirestoreError(
            error,
            OperationType.LIST,
            `${scopeRoot}/${scopeId}/loanVouchers`,
          );
        },
      ),
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, user, scopeRoot, scopeId]);

  const markSavedSoon = useCallback(() => {
    setSaveStatus('saved');
  }, []);

  const persistUserSettingsDoc = useCallback(
    async (
      uid: string,
      patch: Partial<{
        usdRate: number;
        usdRateUpdatedAt: string;
        defaultIncome15: number;
        defaultIncome30: number;
        activeCoupleId: string;
      }>,
    ) => {
      const s = storeRef.current.settings;
      await setDoc(doc(db, 'users', uid), {
        uid,
        usdRate: patch.usdRate ?? s.usdRate,
        usdRateUpdatedAt: patch.usdRateUpdatedAt ?? s.usdRateUpdatedAt,
        defaultIncome15: patch.defaultIncome15 ?? s.defaultIncome15,
        defaultIncome30: patch.defaultIncome30 ?? s.defaultIncome30,
        activeCoupleId:
          patch.activeCoupleId !== undefined ? patch.activeCoupleId : s.activeCoupleId,
        updatedAt: serverTimestamp(),
      });
    },
    [],
  );

  const signInWithGoogle = useCallback(async () => {
    setSyncError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setSyncError('No se pudo iniciar sesión con Google.');
      console.error(error);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const switchMode = useCallback(
    async (nextMode: WorkspaceMode) => {
      setSaveStatus('saving');
      setStore((prev) => ({
        ...prev,
        mode: nextMode,
      }));
      if (user) {
        const nextCoupleId =
          nextMode === 'couple' ? storeRef.current.couple.id : '';
        try {
          await persistUserSettingsDoc(user.uid, {
            activeCoupleId: nextCoupleId,
          });
        } catch (error) {
          setSaveStatus('error');
          handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
        }
      }
      markSavedSoon();
    },
    [user, persistUserSettingsDoc, markSavedSoon],
  );

  const updateCoupleSettings = useCallback(
    async (
      patch: Partial<
        Pick<
          CoupleProfile,
          | 'partner1Name'
          | 'partner2Name'
          | 'theme'
          | 'defaultIncome15P1'
          | 'defaultIncome30P1'
          | 'defaultIncome15P2'
          | 'defaultIncome30P2'
        >
      >,
    ) => {
      setSaveStatus('saving');
      const nextCouple: CoupleProfile = {
        ...storeRef.current.couple,
        ...patch,
        partner1Name:
          (patch.partner1Name ?? storeRef.current.couple.partner1Name)
            .trim()
            .slice(0, 40) || 'Persona 1',
        partner2Name:
          (patch.partner2Name ?? storeRef.current.couple.partner2Name)
            .trim()
            .slice(0, 40) || 'Persona 2',
      };

      setStore((prev) => ({
        ...prev,
        couple: nextCouple,
      }));

      if (user && nextCouple.id) {
        try {
          await updateDoc(doc(db, 'couples', nextCouple.id), {
            partner1Name: nextCouple.partner1Name,
            partner2Name: nextCouple.partner2Name,
            theme: nextCouple.theme,
            defaultIncome15P1: nextCouple.defaultIncome15P1,
            defaultIncome30P1: nextCouple.defaultIncome30P1,
            defaultIncome15P2: nextCouple.defaultIncome15P2,
            defaultIncome30P2: nextCouple.defaultIncome30P2,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          setSaveStatus('error');
          handleFirestoreError(
            error,
            OperationType.UPDATE,
            `couples/${nextCouple.id}`,
          );
        }
      }
      markSavedSoon();
    },
    [user, markSavedSoon],
  );

  const createCoupleWorkspace = useCallback(
    async (partner1Name: string, partner2Name: string, theme: CoupleTheme) => {
      if (!user) {
        setSyncError('Inicia sesión con Google para generar un código compartido entre teléfonos.');
        return null;
      }
      setSyncError(null);
      setSaveStatus('saving');

      const coupleId = buildSlugId('couple');
      const inviteCode = generateInviteCode();
      const p1 = partner1Name.trim().slice(0, 40) || 'Persona 1';
      const p2 = partner2Name.trim().slice(0, 40) || 'Persona 2';
      const current = storeRef.current;

      const newCouple: CoupleProfile = {
        id: coupleId,
        inviteCode,
        ownerUid: user.uid,
        memberUids: [user.uid],
        partner1Name: p1,
        partner2Name: p2,
        theme,
        defaultIncome15P1: current.couple.defaultIncome15P1 || current.settings.defaultIncome15,
        defaultIncome30P1: current.couple.defaultIncome30P1 || current.settings.defaultIncome30,
        defaultIncome15P2: current.couple.defaultIncome15P2 || current.settings.defaultIncome15,
        defaultIncome30P2: current.couple.defaultIncome30P2 || current.settings.defaultIncome30,
      };

      try {
        await setDoc(doc(db, 'couples', coupleId), {
          id: newCouple.id,
          inviteCode: newCouple.inviteCode,
          ownerUid: newCouple.ownerUid,
          memberUids: newCouple.memberUids,
          partner1Name: newCouple.partner1Name,
          partner2Name: newCouple.partner2Name,
          theme: newCouple.theme,
          usdRate: current.settings.usdRate,
          usdRateUpdatedAt: current.settings.usdRateUpdatedAt,
          defaultIncome15P1: newCouple.defaultIncome15P1,
          defaultIncome30P1: newCouple.defaultIncome30P1,
          defaultIncome15P2: newCouple.defaultIncome15P2,
          defaultIncome30P2: newCouple.defaultIncome30P2,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'coupleInvites', inviteCode), {
          inviteCode,
          coupleId,
          ownerUid: user.uid,
          createdAt: serverTimestamp(),
        });

        await uploadWorkspaceData('couples', coupleId, current);
        await persistUserSettingsDoc(user.uid, { activeCoupleId: coupleId });

        setStore((prev) => ({
          ...prev,
          mode: 'couple',
          settings: { ...prev.settings, activeCoupleId: coupleId },
          couple: newCouple,
        }));
        setActivePartnerSlot('p1');
        markSavedSoon();
        return inviteCode;
      } catch (error) {
        setSaveStatus('error');
        setSyncError('No se pudo crear el espacio compartido.');
        handleFirestoreError(error, OperationType.WRITE, `couples/${coupleId}`);
      }
    },
    [user, uploadWorkspaceData, persistUserSettingsDoc, markSavedSoon],
  );

  const joinCoupleByCode = useCallback(
    async (rawCode: string, myName: string) => {
      if (!user) {
        setSyncError('Primero inicia sesión con Google para vincular la cuenta.');
        return false;
      }
      const code = rawCode.trim().toUpperCase();
      if (code.length < 4) {
        setSyncError('El código de invitación no es válido.');
        return false;
      }
      setSyncError(null);
      setSaveStatus('saving');

      try {
        const inviteSnap = await getDoc(doc(db, 'coupleInvites', code));
        if (!inviteSnap.exists()) {
          setSyncError('No se encontró ninguna cuenta compartida con ese código.');
          markSavedSoon();
          return false;
        }
        const coupleId = inviteSnap.data().coupleId as string;
        const cleanName = myName.trim().slice(0, 40) || user.displayName || 'Persona 2';

        await updateDoc(doc(db, 'couples', coupleId), {
          memberUids: arrayUnion(user.uid),
          partner2Name: cleanName,
          updatedAt: serverTimestamp(),
        });

        await persistUserSettingsDoc(user.uid, { activeCoupleId: coupleId });
        setStore((prev) => ({
          ...prev,
          mode: 'couple',
          settings: { ...prev.settings, activeCoupleId: coupleId },
          couple: { ...prev.couple, id: coupleId, partner2Name: cleanName },
        }));
        setActivePartnerSlot('p2');
        markSavedSoon();
        return true;
      } catch (error) {
        setSaveStatus('error');
        setSyncError(
          'No se pudo vincular. Verifica que el código sea correcto y que el grupo no esté lleno.',
        );
        console.error(error);
        return false;
      }
    },
    [user, persistUserSettingsDoc, markSavedSoon],
  );

  const updateUsdRate = useCallback(
    async (newRate: number) => {
      if (!(newRate > 0 && newRate <= 1000)) return;
      const todayIso = new Date().toISOString().slice(0, 10);
      setSaveStatus('saving');
      setStore((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          usdRate: newRate,
          usdRateUpdatedAt: todayIso,
        },
      }));

      if (user) {
        try {
          if (scopeRoot === 'couples' && scopeId) {
            await updateDoc(doc(db, 'couples', scopeId), {
              usdRate: newRate,
              usdRateUpdatedAt: todayIso,
              updatedAt: serverTimestamp(),
            });
          } else {
            await persistUserSettingsDoc(user.uid, {
              usdRate: newRate,
              usdRateUpdatedAt: todayIso,
            });
          }
        } catch (error) {
          setSaveStatus('error');
          handleFirestoreError(
            error,
            OperationType.UPDATE,
            `${scopeRoot || 'users'}/${scopeId || user.uid}`,
          );
        }
      }
      markSavedSoon();
    },
    [user, scopeRoot, scopeId, persistUserSettingsDoc, markSavedSoon],
  );

  const updateMonthBudget = useCallback(
    async (
      monthKey: string,
      patch: Partial<
        Pick<
          MonthBudget,
          'income15' | 'income30' | 'income15P2' | 'income30P2' | 'currentBalance'
        >
      >,
    ) => {
      setSaveStatus('saving');
      const current = getEffectiveMonthBudget(storeRef.current, monthKey);
      const next: MonthBudget = {
        monthKey,
        income15: patch.income15 !== undefined ? patch.income15 : current.income15,
        income30: patch.income30 !== undefined ? patch.income30 : current.income30,
        income15P2:
          patch.income15P2 !== undefined ? patch.income15P2 : current.income15P2,
        income30P2:
          patch.income30P2 !== undefined ? patch.income30P2 : current.income30P2,
        currentBalance:
          patch.currentBalance !== undefined
            ? patch.currentBalance
            : current.currentBalance,
      };

      const incomeP1Changed =
        patch.income15 !== undefined || patch.income30 !== undefined;
      const incomeP2Changed =
        patch.income15P2 !== undefined || patch.income30P2 !== undefined;

      setStore((prev) => ({
        ...prev,
        settings: incomeP1Changed
          ? {
              ...prev.settings,
              defaultIncome15: next.income15,
              defaultIncome30: next.income30,
            }
          : prev.settings,
        couple:
          incomeP1Changed || incomeP2Changed
            ? {
                ...prev.couple,
                defaultIncome15P1: next.income15,
                defaultIncome30P1: next.income30,
                defaultIncome15P2: next.income15P2,
                defaultIncome30P2: next.income30P2,
              }
            : prev.couple,
        months: {
          ...prev.months,
          [monthKey]: next,
        },
      }));

      if (user && scopeRoot && scopeId) {
        try {
          await setDoc(doc(db, scopeRoot, scopeId, 'months', monthKey), {
            monthKey,
            ownerId: scopeId,
            income15: next.income15,
            income30: next.income30,
            income15P2: next.income15P2,
            income30P2: next.income30P2,
            currentBalance: next.currentBalance,
            updatedAt: serverTimestamp(),
          });
          if (scopeRoot === 'couples' && (incomeP1Changed || incomeP2Changed)) {
            await updateDoc(doc(db, 'couples', scopeId), {
              defaultIncome15P1: next.income15,
              defaultIncome30P1: next.income30,
              defaultIncome15P2: next.income15P2,
              defaultIncome30P2: next.income30P2,
              updatedAt: serverTimestamp(),
            });
          } else if (scopeRoot === 'users' && incomeP1Changed) {
            await persistUserSettingsDoc(user.uid, {
              defaultIncome15: next.income15,
              defaultIncome30: next.income30,
            });
          }
        } catch (error) {
          setSaveStatus('error');
          handleFirestoreError(
            error,
            OperationType.WRITE,
            `${scopeRoot}/${scopeId}/months/${monthKey}`,
          );
        }
      }
      markSavedSoon();
    },
    [user, scopeRoot, scopeId, persistUserSettingsDoc, markSavedSoon],
  );

  const upsertPayment = useCallback(
    async (payment: PaymentTemplate) => {
      setSaveStatus('saving');
      const cleanPayment: PaymentTemplate = {
        ...payment,
        name: payment.name.trim().slice(0, 80),
        category: payment.category.trim().slice(0, 40) || 'Otros',
        day: Math.max(1, Math.min(31, Math.trunc(payment.day))),
        monthKey: payment.kind === 'recurring' ? '' : payment.monthKey,
      };

      const exists = storeRef.current.payments.some(
        (p) => p.id === cleanPayment.id,
      );

      setStore((prev) => ({
        ...prev,
        payments: exists
          ? prev.payments.map((p) => (p.id === cleanPayment.id ? cleanPayment : p))
          : [...prev.payments, cleanPayment],
      }));

      if (user && scopeRoot && scopeId) {
        const path = `${scopeRoot}/${scopeId}/payments/${cleanPayment.id}`;
        try {
          const ref = doc(db, scopeRoot, scopeId, 'payments', cleanPayment.id);
          const existingSnap = await getDoc(ref);
          if (existingSnap.exists()) {
            await setDoc(
              ref,
              {
                ...cleanPayment,
                ownerId: scopeId,
                createdAt: existingSnap.data().createdAt,
                updatedAt: serverTimestamp(),
              },
              { merge: false },
            );
          } else {
            await setDoc(ref, {
              ...cleanPayment,
              ownerId: scopeId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          setSaveStatus('error');
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      }
      markSavedSoon();
    },
    [user, scopeRoot, scopeId, markSavedSoon],
  );

  const deletePayment = useCallback(
    async (paymentId: string) => {
      setSaveStatus('saving');
      const stateKeysToRemove = Object.keys(storeRef.current.paymentStates).filter(
        (key) => storeRef.current.paymentStates[key].paymentId === paymentId,
      );

      setStore((prev) => {
        const nextStates = { ...prev.paymentStates };
        for (const k of stateKeysToRemove) {
          delete nextStates[k];
        }
        return {
          ...prev,
          payments: prev.payments.filter((p) => p.id !== paymentId),
          paymentStates: nextStates,
        };
      });

      if (user && scopeRoot && scopeId) {
        try {
          await deleteDoc(doc(db, scopeRoot, scopeId, 'payments', paymentId));
          for (const stateId of stateKeysToRemove) {
            await deleteDoc(doc(db, scopeRoot, scopeId, 'paymentStates', stateId));
          }
        } catch (error) {
          setSaveStatus('error');
          handleFirestoreError(
            error,
            OperationType.DELETE,
            `${scopeRoot}/${scopeId}/payments/${paymentId}`,
          );
        }
      }
      markSavedSoon();
    },
    [user, scopeRoot, scopeId, markSavedSoon],
  );

  const upsertPaymentState = useCallback(
    async (
      monthKey: string,
      paymentId: string,
      updater: (prev: MonthlyPaymentState) => MonthlyPaymentState,
    ) => {
      setSaveStatus('saving');
      const stateId = buildPaymentStateKey(monthKey, paymentId);
      const current =
        storeRef.current.paymentStates[stateId] ??
        createDefaultPaymentState(monthKey, paymentId);
      const next = updater(current);

      setStore((prev) => ({
        ...prev,
        paymentStates: {
          ...prev.paymentStates,
          [stateId]: next,
        },
      }));

      if (user && scopeRoot && scopeId) {
        try {
          await setDoc(doc(db, scopeRoot, scopeId, 'paymentStates', stateId), {
            monthKey: next.monthKey,
            paymentId: next.paymentId,
            ownerId: scopeId,
            paid: Boolean(next.paid),
            paidAmount: Number(next.paidAmount || 0),
            partner1PaidAmount: Number(next.partner1PaidAmount || 0),
            partner2PaidAmount: Number(next.partner2PaidAmount || 0),
            lastPaidBy: (next.lastPaidBy || '').slice(0, 60),
            paidAt: next.paidAt || '',
            hasActualAmount: Boolean(next.hasActualAmount),
            actualAmount: Number(next.actualAmount || 0),
            hasUsdPaidDetails: Boolean(next.hasUsdPaidDetails),
            confirmedUsdAmount: Number(next.confirmedUsdAmount || 0),
            confirmedUsdRate: Number(next.confirmedUsdRate || 0),
            confirmedDopAmount: Number(next.confirmedDopAmount || 0),
            overrideDay: Math.trunc(next.overrideDay || 0),
            overrideQuincena: next.overrideQuincena || 'inherit',
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          setSaveStatus('error');
          handleFirestoreError(
            error,
            OperationType.WRITE,
            `${scopeRoot}/${scopeId}/paymentStates/${stateId}`,
          );
        }
      }
      markSavedSoon();
    },
    [user, scopeRoot, scopeId, markSavedSoon],
  );

  const addAbono = useCallback(
    async (
      monthKey: string,
      paymentId: string,
      amountDop: number,
      targetTotalDop: number,
      payerSlot: PartnerSlot,
    ) => {
      if (!(amountDop > 0)) return;
      const todayIso = new Date().toISOString().slice(0, 10);
      const payerName =
        storeRef.current.mode === 'couple'
          ? payerSlot === 'p1'
            ? storeRef.current.couple.partner1Name
            : storeRef.current.couple.partner2Name
          : 'Yo';

      await upsertPaymentState(monthKey, paymentId, (prev) => {
        const nextPaidAmount = round2((prev.paidAmount || 0) + amountDop);
        const nextP1 =
          payerSlot === 'p1'
            ? round2((prev.partner1PaidAmount || 0) + amountDop)
            : prev.partner1PaidAmount || 0;
        const nextP2 =
          payerSlot === 'p2'
            ? round2((prev.partner2PaidAmount || 0) + amountDop)
            : prev.partner2PaidAmount || 0;
        const completed =
          targetTotalDop > 0 && nextPaidAmount >= targetTotalDop - 0.01;
        return {
          ...prev,
          paid: completed,
          paidAmount: nextPaidAmount,
          partner1PaidAmount: nextP1,
          partner2PaidAmount: nextP2,
          lastPaidBy: payerName,
          paidAt: todayIso,
        };
      });
    },
    [upsertPaymentState],
  );

  const movePaymentQuincena = useCallback(
    async (
      monthKey: string,
      paymentId: string,
      targetQuincena: QuincenaId,
      makePermanent: boolean,
    ) => {
      if (makePermanent) {
        const existing = storeRef.current.payments.find(
          (p) => p.id === paymentId,
        );
        if (existing) {
          await upsertPayment({ ...existing, fixedQuincena: targetQuincena });
        }
        await upsertPaymentState(monthKey, paymentId, (s) => ({
          ...s,
          overrideQuincena: 'inherit',
        }));
      } else {
        await upsertPaymentState(monthKey, paymentId, (s) => ({
          ...s,
          overrideQuincena: targetQuincena,
        }));
      }
    },
    [upsertPayment, upsertPaymentState],
  );

  // Loans & Vouchers
  const upsertLoan = useCallback(
    async (loan: LoanRecord) => {
      setSaveStatus('saving');
      const cleanLoan: LoanRecord = {
        id: loan.id,
        name: loan.name.trim().slice(0, 80),
        lender: loan.lender.trim().slice(0, 80),
        totalAmount: round2(Math.max(1, loan.totalAmount)),
        installmentAmount: round2(Math.max(0, loan.installmentAmount)),
        notes: loan.notes.trim().slice(0, 300),
      };

      const exists = storeRef.current.loans.some((l) => l.id === cleanLoan.id);
      setStore((prev) => ({
        ...prev,
        loans: exists
          ? prev.loans.map((l) => (l.id === cleanLoan.id ? cleanLoan : l))
          : [...prev.loans, cleanLoan],
      }));

      if (user && scopeRoot && scopeId) {
        const path = `${scopeRoot}/${scopeId}/loans/${cleanLoan.id}`;
        try {
          const ref = doc(db, scopeRoot, scopeId, 'loans', cleanLoan.id);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await setDoc(ref, {
              ...cleanLoan,
              ownerId: scopeId,
              createdAt: snap.data().createdAt,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ...cleanLoan,
              ownerId: scopeId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          setSaveStatus('error');
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      }
      markSavedSoon();
    },
    [user, scopeRoot, scopeId, markSavedSoon],
  );

  const deleteLoan = useCallback(
    async (loanId: string) => {
      setSaveStatus('saving');
      const relatedPayments = storeRef.current.loanPayments.filter(
        (lp) => lp.loanId === loanId,
      );
      setStore((prev) => {
        const nextVouchers = { ...prev.loanVouchers };
        for (const lp of relatedPayments) {
          delete nextVouchers[lp.id];
        }
        return {
          ...prev,
          loans: prev.loans.filter((l) => l.id !== loanId),
          loanPayments: prev.loanPayments.filter((lp) => lp.loanId !== loanId),
          loanVouchers: nextVouchers,
        };
      });

      if (user && scopeRoot && scopeId) {
        try {
          await deleteDoc(doc(db, scopeRoot, scopeId, 'loans', loanId));
          for (const lp of relatedPayments) {
            await deleteDoc(doc(db, scopeRoot, scopeId, 'loanPayments', lp.id));
            if (lp.hasVoucher) {
              await deleteDoc(doc(db, scopeRoot, scopeId, 'loanVouchers', lp.id));
            }
          }
        } catch (error) {
          setSaveStatus('error');
          handleFirestoreError(
            error,
            OperationType.DELETE,
            `${scopeRoot}/${scopeId}/loans/${loanId}`,
          );
        }
      }
      markSavedSoon();
    },
    [user, scopeRoot, scopeId, markSavedSoon],
  );

  const addLoanPaymentWithVoucher = useCallback(
    async (
      payment: Omit<LoanPaymentRecord, 'id' | 'hasVoucher'>,
      voucher?: { fileName: string; dataUrl: string } | null,
    ) => {
      setSaveStatus('saving');
      const paymentId = buildSlugId('lp');
      const hasVoucher = Boolean(voucher?.dataUrl);
      const record: LoanPaymentRecord = {
        id: paymentId,
        loanId: payment.loanId,
        amount: round2(Math.max(0.01, payment.amount)),
        date: payment.date,
        note: payment.note.trim().slice(0, 200),
        paidBy: payment.paidBy.trim().slice(0, 60),
        hasVoucher,
      };
      const voucherRecord: LoanVoucherRecord | null =
        hasVoucher && voucher
          ? {
              id: paymentId,
              loanPaymentId: paymentId,
              fileName: voucher.fileName.slice(0, 120),
              dataUrl: voucher.dataUrl,
            }
          : null;

      setStore((prev) => ({
        ...prev,
        loanPayments: [record, ...prev.loanPayments],
        loanVouchers: voucherRecord
          ? { ...prev.loanVouchers, [paymentId]: voucherRecord }
          : prev.loanVouchers,
      }));

      if (user && scopeRoot && scopeId) {
        try {
          await setDoc(doc(db, scopeRoot, scopeId, 'loanPayments', paymentId), {
            ...record,
            ownerId: scopeId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (voucherRecord) {
            await setDoc(
              doc(db, scopeRoot, scopeId, 'loanVouchers', paymentId),
              {
                ...voucherRecord,
                ownerId: scopeId,
                updatedAt: serverTimestamp(),
              },
            );
          }
        } catch (error) {
          setSaveStatus('error');
          handleFirestoreError(
            error,
            OperationType.WRITE,
            `${scopeRoot}/${scopeId}/loanPayments/${paymentId}`,
          );
        }
      }
      markSavedSoon();
    },
    [user, scopeRoot, scopeId, markSavedSoon],
  );

  const deleteLoanPayment = useCallback(
    async (loanPaymentId: string) => {
      setSaveStatus('saving');
      const target = storeRef.current.loanPayments.find(
        (lp) => lp.id === loanPaymentId,
      );
      setStore((prev) => {
        const nextVouchers = { ...prev.loanVouchers };
        delete nextVouchers[loanPaymentId];
        return {
          ...prev,
          loanPayments: prev.loanPayments.filter((lp) => lp.id !== loanPaymentId),
          loanVouchers: nextVouchers,
        };
      });

      if (user && scopeRoot && scopeId) {
        try {
          await deleteDoc(
            doc(db, scopeRoot, scopeId, 'loanPayments', loanPaymentId),
          );
          if (target?.hasVoucher) {
            await deleteDoc(
              doc(db, scopeRoot, scopeId, 'loanVouchers', loanPaymentId),
            );
          }
        } catch (error) {
          setSaveStatus('error');
          handleFirestoreError(
            error,
            OperationType.DELETE,
            `${scopeRoot}/${scopeId}/loanPayments/${loanPaymentId}`,
          );
        }
      }
      markSavedSoon();
    },
    [user, scopeRoot, scopeId, markSavedSoon],
  );

  const clearAllPayments = useCallback(async () => {
    setSaveStatus('saving');
    setStore((prev) => ({
      ...prev,
      payments: [],
      paymentStates: {},
    }));

    if (user && scopeRoot && scopeId) {
      try {
        const pSnap = await getDocs(
          query(
            collection(db, scopeRoot, scopeId, 'payments'),
            where('ownerId', '==', scopeId),
            limit(100),
          ),
        );
        const sSnap = await getDocs(
          query(
            collection(db, scopeRoot, scopeId, 'paymentStates'),
            where('ownerId', '==', scopeId),
            limit(200),
          ),
        );
        const batch = writeBatch(db);
        pSnap.docs.forEach((d) => batch.delete(d.ref));
        sSnap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      } catch (error) {
        setSaveStatus('error');
        handleFirestoreError(
          error,
          OperationType.DELETE,
          `${scopeRoot}/${scopeId}/payments`,
        );
      }
    }
    markSavedSoon();
  }, [user, scopeRoot, scopeId, markSavedSoon]);

  const restoreInitialPayments = useCallback(async () => {
    const initial = createInitialFinanceStore();
    setSaveStatus('saving');
    setStore((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        defaultIncome15: initial.settings.defaultIncome15,
        defaultIncome30: initial.settings.defaultIncome30,
      },
      payments: initial.payments,
      paymentStates: {},
    }));

    if (user && scopeRoot && scopeId) {
      try {
        const nextStore: FinanceStoreData = {
          ...storeRef.current,
          settings: {
            ...storeRef.current.settings,
            defaultIncome15: initial.settings.defaultIncome15,
            defaultIncome30: initial.settings.defaultIncome30,
          },
          payments: initial.payments,
          paymentStates: {},
        };
        await uploadWorkspaceData(scopeRoot, scopeId, nextStore);
      } catch (error) {
        setSaveStatus('error');
        handleFirestoreError(
          error,
          OperationType.WRITE,
          `${scopeRoot}/${scopeId}`,
        );
      }
    }
    markSavedSoon();
  }, [user, scopeRoot, scopeId, uploadWorkspaceData, markSavedSoon]);

  return {
    store,
    saveStatus,
    user,
    authReady,
    isSyncingCloud,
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
  };
}
