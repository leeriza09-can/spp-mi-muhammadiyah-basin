import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  Bell,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Edit3,
  ExternalLink,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageCircle,
  Plus,
  QrCode,
  Receipt,
  Search,
  Settings2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  getStandaloneUrl,
  handleFirestoreError,
  isEmbeddedPreview,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import { createSeedBundle } from './data/seedData';
import type {
  Bill,
  BillingSubTab,
  FeeCategory,
  FeeType,
  MainNavView,
  Payment,
  PaymentMethod,
  SchoolSettings,
  Student,
} from './types';
import {
  categoryLabel,
  formatDateDayMonth,
  formatDateShort,
  formatDateTime,
  formatMonthLabel,
  formatMonthNameOnly,
  formatRupiah,
  getDaysOverdue,
  getNextMonth,
  isBillOverdue,
  paymentMethodLabel,
  TODAY_ISO,
  buildWhatsAppReminderText,
} from './utils/format';
import { SchoolLogo } from './components/SchoolLogo';
import { ReceiptModal } from './components/ReceiptModal';
import { PaymentModal } from './components/PaymentModal';
import { CreateBillModal, FeeTypeModal, StudentModal } from './components/CrudModals';
import { CashPaymentView } from './components/CashPaymentView';
import { ParentPortalView } from './components/ParentPortalView';
import { PrincipalView } from './components/PrincipalView';

const PREVIEW_BUNDLE = createSeedBundle('preview');

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncingSeed, setSyncingSeed] = useState(false);
  const [authNotice, setAuthNotice] = useState<{
    message: string;
    showOpenInBrowser?: boolean;
  } | null>(null);

  // Domain state (defaults to rich MI Muhammadiyah Basin preview until signed in)
  const [settings, setSettings] = useState<SchoolSettings>(PREVIEW_BUNDLE.settings);
  const [students, setStudents] = useState<Student[]>(PREVIEW_BUNDLE.students);
  const [feeTypes, setFeeTypes] = useState<FeeType[]>(PREVIEW_BUNDLE.feeTypes);
  const [bills, setBills] = useState<Bill[]>(PREVIEW_BUNDLE.bills);
  const [payments, setPayments] = useState<Payment[]>(PREVIEW_BUNDLE.payments);

  // Navigation & UI state
  const [mainNav, setMainNav] = useState<MainNavView>('billing');
  const [subTab, setSubTab] = useState<BillingSubTab>('tagihan');
  const [selectedMonth, setSelectedMonth] = useState<string>('2026-12');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [billStatusFilter, setBillStatusFilter] = useState<string>('all');
  const [billCategoryFilter, setBillCategoryFilter] = useState<string>('all');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<string>('all');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [notifOpen, setNotifOpen] = useState<boolean>(false);

  // Modals & action feedback
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [receiptAutoPrint, setReceiptAutoPrint] = useState<boolean>(false);
  const openReceipt = useCallback((payment: Payment, autoPrint = false) => {
    setReceiptAutoPrint(autoPrint);
    setReceiptPayment(payment);
  }, []);
  const [payModalState, setPayModalState] = useState<{
    bill: Bill;
    mode: 'parent' | 'tu';
  } | null>(null);
  const [studentModal, setStudentModal] = useState<{ open: boolean; edit?: Student | null }>({
    open: false,
  });
  const [feeModal, setFeeModal] = useState<{ open: boolean; edit?: FeeType | null }>({
    open: false,
  });
  const [createBillOpen, setCreateBillOpen] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [toast, setToast] = useState<{ text: string; kind: 'ok' | 'info' | 'err' } | null>(null);

  // Editable form copy for Aturan bayar
  const [settingsDraft, setSettingsDraft] = useState<SchoolSettings>(PREVIEW_BUNDLE.settings);

  const seedingRef = useRef<Promise<void> | null>(null);
  const seededUidRef = useRef<string | null>(null);

  const showToast = useCallback((text: string, kind: 'ok' | 'info' | 'err' = 'ok') => {
    setToast({ text, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  // Seed user's own Firestore collections on first sign-in
  const ensureWorkspaceSeeded = useCallback(async (activeUser: User) => {
    if (seededUidRef.current === activeUser.uid) return;
    if (seedingRef.current) {
      await seedingRef.current;
      return;
    }
    const run = async () => {
      setSyncingSeed(true);
      try {
        const settingsRef = doc(db, 'schoolSettings', activeUser.uid);
        const snap = await getDoc(settingsRef);
        if (snap.exists()) {
          seededUidRef.current = activeUser.uid;
          return;
        }
        const bundle = createSeedBundle(activeUser.uid);

        // 1. Seed feeTypes and students first (0 cross-doc rule lookups)
        const baseBatch = writeBatch(db);
        bundle.feeTypes.forEach((ft) => {
          baseBatch.set(doc(db, 'feeTypes', ft.id), stripId(ft));
        });
        bundle.students.forEach((st) => {
          baseBatch.set(doc(db, 'students', st.id), stripId(st));
        });
        await baseBatch.commit();

        // 2. Seed bills in chunks of 4 (<= 16 rule lookups per batch, under Firestore 20-call limit)
        for (let i = 0; i < bundle.bills.length; i += 4) {
          const billBatch = writeBatch(db);
          bundle.bills.slice(i, i + 4).forEach((b) => {
            billBatch.set(doc(db, 'bills', b.id), stripId(b));
          });
          await billBatch.commit();
        }

        // 3. Seed payments in chunks of 8 (<= 16 rule lookups per batch)
        for (let i = 0; i < bundle.payments.length; i += 8) {
          const payBatch = writeBatch(db);
          bundle.payments.slice(i, i + 8).forEach((p) => {
            payBatch.set(doc(db, 'payments', p.id), stripId(p));
          });
          await payBatch.commit();
        }

        // 4. Write schoolSettings last as atomic workspace completion marker
        await setDoc(settingsRef, stripId(bundle.settings));
        seededUidRef.current = activeUser.uid;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `schoolSettings/${activeUser.uid}`);
      } finally {
        setSyncingSeed(false);
        seedingRef.current = null;
      }
    };
    seedingRef.current = run();
    await seedingRef.current;
  }, []);

  // Auth listener & strictly authenticated Firestore listeners
  useEffect(() => {
    let unsubs: Unsubscribe[] = [];

    const clearSubs = () => {
      unsubs.forEach((u) => u());
      unsubs = [];
    };

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      clearSubs();
      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser) {
        seededUidRef.current = null;
        setSettings(PREVIEW_BUNDLE.settings);
        setStudents(PREVIEW_BUNDLE.students);
        setFeeTypes(PREVIEW_BUNDLE.feeTypes);
        setBills(PREVIEW_BUNDLE.bills);
        setPayments(PREVIEW_BUNDLE.payments);
        return;
      }

      setAuthNotice(null);
      void ensureWorkspaceSeeded(currentUser).catch((err) => {
        showToast(
          err instanceof Error ? err.message : 'Gagal memuat data awal sekolah.',
          'err'
        );
      });

      const uid = currentUser.uid;

      const uSettings = onSnapshot(
        doc(db, 'schoolSettings', uid),
        (snap) => {
          if (snap.exists()) {
            setSettings({ id: snap.id, ...(snap.data() as Omit<SchoolSettings, 'id'>) });
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, `schoolSettings/${uid}`)
      );

      const uStudents = onSnapshot(
        query(collection(db, 'students'), where('ownerId', '==', uid)),
        (snap) => {
          const items = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Student, 'id'>) }))
            .sort((a, b) => a.grade - b.grade || a.className.localeCompare(b.className) || a.name.localeCompare(b.name));
          setStudents(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'students')
      );

      const uFeeTypes = onSnapshot(
        query(collection(db, 'feeTypes'), where('ownerId', '==', uid)),
        (snap) => {
          const items = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<FeeType, 'id'>) }))
            .sort((a, b) => Number(b.isRecurring) - Number(a.isRecurring) || a.name.localeCompare(b.name));
          setFeeTypes(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'feeTypes')
      );

      const uBills = onSnapshot(
        query(collection(db, 'bills'), where('ownerId', '==', uid)),
        (snap) => {
          const items = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Bill, 'id'>) }))
            .sort((a, b) => b.periodMonth.localeCompare(a.periodMonth) || a.billNumber.localeCompare(b.billNumber));
          setBills(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'bills')
      );

      const uPayments = onSnapshot(
        query(collection(db, 'payments'), where('ownerId', '==', uid)),
        (snap) => {
          const items = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Payment, 'id'>) }))
            .sort((a, b) => b.paidAt.localeCompare(a.paidAt));
          setPayments(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'payments')
      );

      unsubs = [uSettings, uStudents, uFeeTypes, uBills, uPayments];
    });

    return () => {
      clearSubs();
      unsubAuth();
    };
  }, [ensureWorkspaceSeeded, showToast]);

  // Deferred Google Sign-In gate for every save/write operation
  const requireAuthenticatedUser = useCallback(async (): Promise<User | null> => {
    if (auth.currentUser) {
      await ensureWorkspaceSeeded(auth.currentUser);
      return auth.currentUser;
    }
    const res = await signInWithGoogle();
    if (!res.user) {
      if (res.errorMessage) {
        setAuthNotice({
          message: res.errorMessage,
          showOpenInBrowser: res.needsStandaloneBrowser || isEmbeddedPreview(),
        });
      }
      return null;
    }
    setAuthNotice(null);
    await ensureWorkspaceSeeded(res.user);
    showToast(`Selamat datang, ${res.user.displayName || res.user.email}! Data sekolah tersimpan aman.`, 'ok');
    return res.user;
  }, [ensureWorkspaceSeeded, showToast]);

  const handleManualSignIn = async () => {
    setBusyAction(true);
    try {
      await requireAuthenticatedUser();
    } finally {
      setBusyAction(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    showToast('Anda keluar dari sesi. Aplikasi kembali ke mode pratinjau.', 'info');
  };

  // Helper to resolve real Firestore doc ID when an unauthenticated visitor clicks an action on a preview item
  const resolveUserDocId = (previewOrRealId: string, uid: string) =>
    previewOrRealId.startsWith('preview_')
      ? `${uid}_${previewOrRealId.slice('preview_'.length)}`
      : previewOrRealId;

  /* ======================== DERIVED METRICS ======================== */
  const availableMonths = useMemo(() => {
    const set = new Set<string>(['2026-10', '2026-11', '2026-12']);
    bills.forEach((b) => set.add(b.periodMonth));
    return Array.from(set).sort().reverse();
  }, [bills]);

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'active'),
    [students]
  );

  const sppMonthBills = useMemo(
    () => bills.filter((b) => b.periodMonth === selectedMonth && b.category === 'spp'),
    [bills, selectedMonth]
  );

  const sppTarget = sppMonthBills.reduce((sum, b) => sum + b.amount, 0);
  const sppCollected = sppMonthBills.reduce((sum, b) => sum + b.paidAmount, 0);
  const sppPercent = sppTarget > 0 ? Math.round((sppCollected / sppTarget) * 100) : 0;
  const sppUnpaidCount = sppMonthBills.filter((b) => b.status !== 'paid').length;

  const overdueBills = useMemo(
    () =>
      bills
        .filter((b) => isBillOverdue(b))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [bills]
  );
  const overdueTotal = overdueBills.reduce((sum, b) => sum + Math.max(0, b.amount - b.paidAmount), 0);
  const overdueParentCount = new Set(overdueBills.map((b) => b.studentId)).size;

  const todayPayments = useMemo(
    () =>
      payments.filter(
        (p) => p.status === 'verified' && p.paidAt.slice(0, 10) === TODAY_ISO
      ),
    [payments]
  );
  const todayIncome = todayPayments.reduce((sum, p) => sum + p.amount, 0);

  const pendingPayments = useMemo(
    () => payments.filter((p) => p.status === 'pending'),
    [payments]
  );

  // Next month auto-issue preview (matching Image 1 "TAGIHAN BULAN DEPAN")
  const nextMonth = getNextMonth(selectedMonth);
  const skippedMonths = useMemo(
    () =>
      new Set(
        (settings.skippedMonthsCsv || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      ),
    [settings.skippedMonthsCsv]
  );
  const isNextMonthSkipped = skippedMonths.has(nextMonth);
  const nextMonthSppExisting = useMemo(
    () => bills.filter((b) => b.periodMonth === nextMonth && b.category === 'spp'),
    [bills, nextMonth]
  );
  const standardSppFee = useMemo(
    () => feeTypes.find((f) => f.category === 'spp' && f.active) || feeTypes[0],
    [feeTypes]
  );
  const nextMonthEstimate = useMemo(
    () =>
      activeStudents.reduce(
        (sum, st) => sum + (st.monthlySppOverride > 0 ? st.monthlySppOverride : standardSppFee?.amount || 150000),
        0
      ),
    [activeStudents, standardSppFee]
  );
  const nextMonthDueDate = `${nextMonth}-${String(Math.min(28, Math.max(1, settings.dueDay))).padStart(2, '0')}`;

  // Filtered collections for tables
  const q = searchQuery.trim().toLowerCase();

  const filteredBills = useMemo(() => {
    return bills.filter((b) => {
      if (b.periodMonth !== selectedMonth) return false;
      if (gradeFilter !== 'all' && String(b.grade) !== gradeFilter) return false;
      if (billCategoryFilter !== 'all' && b.category !== billCategoryFilter) return false;
      if (billStatusFilter === 'overdue') {
        if (!isBillOverdue(b)) return false;
      } else if (billStatusFilter === 'unpaid_all') {
        if (b.status === 'paid') return false;
      } else if (billStatusFilter !== 'all' && b.status !== billStatusFilter) {
        return false;
      }
      if (q) {
        const hay = `${b.studentName} ${b.studentNis} ${b.className} ${b.billNumber} ${b.feeName} ${b.parentName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bills, selectedMonth, gradeFilter, billCategoryFilter, billStatusFilter, q]);

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      if (paymentMethodFilter !== 'all' && p.method !== paymentMethodFilter) return false;
      if (q) {
        const hay = `${p.studentName} ${p.className} ${p.receiptNumber} ${p.billNumber} ${p.feeName} ${p.channelDetail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [payments, paymentMethodFilter, q]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (gradeFilter !== 'all' && String(s.grade) !== gradeFilter) return false;
      if (q) {
        const hay = `${s.name} ${s.nis} ${s.className} ${s.parentName} ${s.parentPhone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [students, gradeFilter, q]);

  // Overdue summary by grade (Kelas 1–6)
  const arrearsByGrade = useMemo(() => {
    return [1, 2, 3, 4, 5, 6].map((grade) => {
      const items = overdueBills.filter((b) => b.grade === grade);
      const total = items.reduce((sum, b) => sum + Math.max(0, b.amount - b.paidAmount), 0);
      const studentCount = new Set(items.map((b) => b.studentId)).size;
      return { grade, total, billCount: items.length, studentCount };
    });
  }, [overdueBills]);
  const maxArrearsGrade = Math.max(1, ...arrearsByGrade.map((g) => g.total));

  /* ======================== FIRESTORE MUTATIONS ======================== */
  const handleSubmitPayment = async (payload: {
    bill: Bill;
    amount: number;
    method: PaymentMethod;
    channelDetail: string;
    referenceCode: string;
    note: string;
    autoVerify: boolean;
    autoPrint?: boolean;
  }) => {
    setBusyAction(true);
    try {
      const activeUser = await requireAuthenticatedUser();
      if (!activeUser) return;
      const uid = activeUser.uid;
      const nowIso = new Date().toISOString();
      const realBillId = resolveUserDocId(payload.bill.id, uid);
      const realStudentId = resolveUserDocId(payload.bill.studentId, uid);
      const payId = `${uid}_pay_${Date.now()}`;
      const receiptNumber = `KWT-${payload.bill.periodMonth.replace('-', '')}-${String(
        Math.floor(100 + Math.random() * 899)
      )}`;

      const safeAmount = Math.max(1, Math.round(payload.amount));
      const newPaymentData: Omit<Payment, 'id'> = {
        ownerId: uid,
        receiptNumber,
        billId: realBillId,
        billNumber: payload.bill.billNumber,
        studentId: realStudentId,
        studentName: payload.bill.studentName,
        className: payload.bill.className,
        feeName: payload.bill.feeName,
        periodMonth: payload.bill.periodMonth,
        amount: safeAmount,
        method: payload.method,
        status: payload.autoVerify ? 'verified' : 'pending',
        channelDetail: payload.channelDetail,
        referenceCode: payload.referenceCode,
        note: payload.note,
        paidAt: nowIso,
        verifiedBy: payload.autoVerify
          ? payload.method === 'qris' || payload.method === 'va'
            ? 'Otomatis Sistem'
            : settings.treasurerName
          : '',
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const batch = writeBatch(db);
      batch.set(doc(db, 'payments', payId), newPaymentData);

      const newPaidAmount = payload.autoVerify
        ? Math.min(Math.round(payload.bill.amount), Math.round(payload.bill.paidAmount) + safeAmount)
        : Math.round(payload.bill.paidAmount);
      const isFullyPaid = newPaidAmount >= payload.bill.amount;
      const newStatus: Bill['status'] = !payload.autoVerify
        ? 'pending_verification'
        : isFullyPaid
          ? 'paid'
          : 'partial';
      const newInstallmentPaid = payload.autoVerify
        ? isFullyPaid
          ? payload.bill.installmentCount
          : Math.min(payload.bill.installmentCount, payload.bill.installmentPaid + 1)
        : payload.bill.installmentPaid;

      batch.update(doc(db, 'bills', realBillId), {
        paidAmount: newPaidAmount,
        installmentPaid: newInstallmentPaid,
        status: newStatus,
        updatedAt: nowIso,
      });

      await batch.commit();
      setPayModalState(null);

      if (payload.autoVerify) {
        const shouldAutoPrint =
          payload.autoPrint !== undefined ? payload.autoPrint : payload.method === 'tunai';
        showToast(
          shouldAutoPrint
            ? `Pembayaran tunai ${formatRupiah(safeAmount)} LUNAS! Membuka cetak kuitansi ${receiptNumber}...`
            : `Pembayaran ${formatRupiah(safeAmount)} tercatat LUNAS. Kuitansi ${receiptNumber} siap dicetak.`,
          'ok'
        );
        openReceipt({ id: payId, ...newPaymentData }, shouldAutoPrint);
      } else {
        showToast(
          `Bukti transfer dikirim ke antrean verifikasi TU. Kuitansi otomatis terbit setelah disetujui.`,
          'info'
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'payments');
    } finally {
      setBusyAction(false);
    }
  };

  const handleVerifyTransfer = async (payment: Payment, approve: boolean) => {
    setBusyAction(true);
    try {
      const activeUser = await requireAuthenticatedUser();
      if (!activeUser) return;
      const uid = activeUser.uid;
      const nowIso = new Date().toISOString();
      const realPayId = resolveUserDocId(payment.id, uid);
      const realBillId = resolveUserDocId(payment.billId, uid);
      const relatedBill = bills.find((b) => b.id === payment.billId || b.id === realBillId);

      const batch = writeBatch(db);
      batch.update(doc(db, 'payments', realPayId), {
        status: approve ? 'verified' : 'rejected',
        verifiedBy: settings.treasurerName,
        note: approve
          ? 'Transfer terverifikasi oleh Bendahara TU · kuitansi otomatis terbit'
          : 'Bukti transfer ditolak TU · mohon konfirmasi ulang nominal/rekening',
        updatedAt: nowIso,
      });

      if (relatedBill) {
        if (approve) {
          const updatedPaid = Math.min(relatedBill.amount, relatedBill.paidAmount + payment.amount);
          const full = updatedPaid >= relatedBill.amount;
          batch.update(doc(db, 'bills', realBillId), {
            paidAmount: updatedPaid,
            installmentPaid: full
              ? relatedBill.installmentCount
              : Math.min(relatedBill.installmentCount, relatedBill.installmentPaid + 1),
            status: full ? 'paid' : 'partial',
            updatedAt: nowIso,
          });
        } else {
          batch.update(doc(db, 'bills', realBillId), {
            status: relatedBill.paidAmount > 0 ? 'partial' : 'unpaid',
            updatedAt: nowIso,
          });
        }
      }

      await batch.commit();
      if (approve) {
        showToast(`Transfer ${payment.studentName} disetujui! Kuitansi ${payment.receiptNumber} aktif.`, 'ok');
        setReceiptPayment({
          ...payment,
          id: realPayId,
          status: 'verified',
          verifiedBy: settings.treasurerName,
        });
      } else {
        showToast(`Bukti transfer ${payment.studentName} ditolak dan tagihan dikembalikan aktif.`, 'info');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `payments/${payment.id}`);
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleSkipNextMonth = async () => {
    setBusyAction(true);
    try {
      const activeUser = await requireAuthenticatedUser();
      if (!activeUser) return;
      const set = new Set(skippedMonths);
      if (set.has(nextMonth)) {
        set.delete(nextMonth);
      } else {
        set.add(nextMonth);
      }
      const csv = Array.from(set).sort().join(',');
      await updateDoc(doc(db, 'schoolSettings', activeUser.uid), {
        skippedMonthsCsv: csv,
        updatedAt: new Date().toISOString(),
      });
      showToast(
        set.has(nextMonth)
          ? `Penerbitan otomatis SPP ${formatMonthLabel(nextMonth)} ditandai dilewati.`
          : `Penerbitan otomatis SPP ${formatMonthLabel(nextMonth)} diaktifkan kembali.`,
        'info'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'schoolSettings');
    } finally {
      setBusyAction(false);
    }
  };

  const handleIssueNextMonthNow = async () => {
    setBusyAction(true);
    try {
      const activeUser = await requireAuthenticatedUser();
      if (!activeUser) return;
      const uid = activeUser.uid;
      const nowIso = new Date().toISOString();
      const existingStudentIds = new Set(nextMonthSppExisting.map((b) => b.studentId));
      const toCreate = activeStudents.filter(
        (st) => !existingStudentIds.has(st.id) && !existingStudentIds.has(resolveUserDocId(st.id, uid))
      );

      if (toCreate.length === 0) {
        showToast(`Tagihan SPP ${formatMonthLabel(nextMonth)} sudah terbit untuk semua siswa aktif.`, 'info');
        setSelectedMonth(nextMonth);
        return;
      }

      const feeName = standardSppFee?.name || 'SPP Bulanan MI';
      const feeTypeId = resolveUserDocId(standardSppFee?.id || `${uid}_ft_spp`, uid);
      const defaultAmt = Math.round(standardSppFee?.amount || 150000);

      for (let start = 0; start < toCreate.length; start += 4) {
        const batch = writeBatch(db);
        toCreate.slice(start, start + 4).forEach((st, offset) => {
          const idx = start + offset;
          const realStudentId = resolveUserDocId(st.id, uid);
          const billId = `${uid}_bill_${nextMonth}_${st.nis}`;
          const amount = Math.round(st.monthlySppOverride > 0 ? st.monthlySppOverride : defaultAmt);
          const billData: Omit<Bill, 'id'> = {
            ownerId: uid,
            billNumber: `INV-${nextMonth.replace('-', '')}-${String(idx + 1).padStart(3, '0')}`,
            studentId: realStudentId,
            studentName: st.name,
            studentNis: st.nis,
            className: st.className,
            grade: Math.round(st.grade),
            parentName: st.parentName,
            parentPhone: st.parentPhone,
            feeTypeId,
            feeName,
            category: 'spp',
            periodMonth: nextMonth,
            dueDate: nextMonthDueDate,
            amount,
            paidAmount: 0,
            allowInstallment: false,
            installmentCount: 1,
            installmentPaid: 0,
            status: 'unpaid',
            lastReminderAt: '',
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          batch.set(doc(db, 'bills', billId), billData);
        });
        await batch.commit();
      }
      setSelectedMonth(nextMonth);
      showToast(
        `${toCreate.length} tagihan SPP ${formatMonthLabel(nextMonth)} berhasil diterbitkan untuk semua siswa aktif!`,
        'ok'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'bills');
    } finally {
      setBusyAction(false);
    }
  };

  const handleCreateBills = async (payload: {
    targetStudents: Student[];
    feeType: FeeType;
    periodMonth: string;
    dueDate: string;
    customAmount: number;
    allowInstallment: boolean;
    installmentCount: number;
  }) => {
    setBusyAction(true);
    try {
      const activeUser = await requireAuthenticatedUser();
      if (!activeUser) return;
      const uid = activeUser.uid;
      const nowIso = new Date().toISOString();
      const baseTs = Date.now();
      const stamp = baseTs.toString().slice(-4);
      const safeAmount = Math.max(1, Math.round(payload.customAmount));
      const safeInstallments = payload.allowInstallment
        ? Math.min(12, Math.max(2, Math.round(payload.installmentCount)))
        : 1;

      for (let start = 0; start < payload.targetStudents.length; start += 4) {
        const batch = writeBatch(db);
        payload.targetStudents.slice(start, start + 4).forEach((st, offset) => {
          const idx = start + offset;
          const billId = `${uid}_bill_${baseTs}_${idx}`;
          const billData: Omit<Bill, 'id'> = {
            ownerId: uid,
            billNumber: `INV-${payload.periodMonth.replace('-', '')}-${stamp}${idx + 1}`,
            studentId: resolveUserDocId(st.id, uid),
            studentName: st.name,
            studentNis: st.nis,
            className: st.className,
            grade: Math.round(st.grade),
            parentName: st.parentName,
            parentPhone: st.parentPhone,
            feeTypeId: resolveUserDocId(payload.feeType.id, uid),
            feeName: payload.feeType.name,
            category: payload.feeType.category,
            periodMonth: payload.periodMonth,
            dueDate: payload.dueDate,
            amount: safeAmount,
            paidAmount: 0,
            allowInstallment: payload.allowInstallment,
            installmentCount: safeInstallments,
            installmentPaid: 0,
            status: 'unpaid',
            lastReminderAt: '',
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          batch.set(doc(db, 'bills', billId), billData);
        });
        await batch.commit();
      }
      setCreateBillOpen(false);
      setSelectedMonth(payload.periodMonth);
      showToast(
        `${payload.targetStudents.length} tagihan "${payload.feeType.name}" berhasil dibuat.`,
        'ok'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'bills');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveStudent = async (data: {
    id?: string;
    nis: string;
    name: string;
    grade: number;
    className: string;
    parentName: string;
    parentPhone: string;
    status: 'active' | 'inactive';
    monthlySppOverride: number;
  }) => {
    setBusyAction(true);
    try {
      const activeUser = await requireAuthenticatedUser();
      if (!activeUser) return;
      const uid = activeUser.uid;
      const nowIso = new Date().toISOString();
      const safeGrade = Math.min(6, Math.max(1, Math.round(data.grade)));
      const safeOverride = Math.max(0, Math.round(data.monthlySppOverride));
      if (data.id) {
        const realId = resolveUserDocId(data.id, uid);
        await updateDoc(doc(db, 'students', realId), {
          nis: data.nis,
          name: data.name,
          grade: safeGrade,
          className: data.className,
          parentName: data.parentName,
          parentPhone: data.parentPhone,
          status: data.status,
          monthlySppOverride: safeOverride,
          updatedAt: nowIso,
        });
        showToast(`Data siswa ${data.name} berhasil diperbarui.`, 'ok');
      } else {
        const id = `${uid}_st_${Date.now()}`;
        const studentDoc: Omit<Student, 'id'> = {
          ownerId: uid,
          nis: data.nis,
          name: data.name,
          grade: safeGrade,
          className: data.className,
          parentName: data.parentName,
          parentPhone: data.parentPhone,
          status: data.status,
          monthlySppOverride: safeOverride,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        await setDoc(doc(db, 'students', id), studentDoc);
        showToast(`Siswa baru ${data.name} (Kelas ${data.className}) berhasil ditambahkan.`, 'ok');
      }
      setStudentModal({ open: false });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'students');
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteStudent = async (st: Student) => {
    if (!window.confirm(`Hapus data siswa ${st.name} (Kelas ${st.className})?`)) return;
    setBusyAction(true);
    try {
      const activeUser = await requireAuthenticatedUser();
      if (!activeUser) return;
      await deleteDoc(doc(db, 'students', resolveUserDocId(st.id, activeUser.uid)));
      showToast(`Data siswa ${st.name} telah dihapus.`, 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `students/${st.id}`);
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveFeeType = async (data: {
    id?: string;
    name: string;
    category: FeeCategory;
    amount: number;
    isRecurring: boolean;
    allowInstallment: boolean;
    maxInstallments: number;
    targetGrade: string;
    active: boolean;
    description: string;
  }) => {
    setBusyAction(true);
    try {
      const activeUser = await requireAuthenticatedUser();
      if (!activeUser) return;
      const uid = activeUser.uid;
      const nowIso = new Date().toISOString();
      const safeAmount = Math.max(1, Math.round(data.amount));
      const safeMaxInst = data.allowInstallment
        ? Math.min(12, Math.max(2, Math.round(data.maxInstallments)))
        : 1;
      if (data.id) {
        const realId = resolveUserDocId(data.id, uid);
        await updateDoc(doc(db, 'feeTypes', realId), {
          name: data.name,
          category: data.category,
          amount: safeAmount,
          isRecurring: data.isRecurring,
          allowInstallment: data.allowInstallment,
          maxInstallments: safeMaxInst,
          targetGrade: data.targetGrade,
          active: data.active,
          description: data.description,
          updatedAt: nowIso,
        });
        showToast(`Jenis tagihan "${data.name}" diperbarui.`, 'ok');
      } else {
        const id = `${uid}_ft_${Date.now()}`;
        const feeDoc: Omit<FeeType, 'id'> = {
          ownerId: uid,
          name: data.name,
          category: data.category,
          amount: safeAmount,
          isRecurring: data.isRecurring,
          allowInstallment: data.allowInstallment,
          maxInstallments: safeMaxInst,
          targetGrade: data.targetGrade,
          active: data.active,
          description: data.description,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        await setDoc(doc(db, 'feeTypes', id), feeDoc);
        showToast(`Jenis tagihan "${data.name}" berhasil ditambahkan.`, 'ok');
      }
      setFeeModal({ open: false });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'feeTypes');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSendReminder = async (bill: Bill) => {
    const text = buildWhatsAppReminderText(bill, settings);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // clipboard optional
    }
    setBusyAction(true);
    try {
      const activeUser = await requireAuthenticatedUser();
      if (!activeUser) {
        showToast(
          `Pesan pengingat WA untuk ${bill.parentName} disalin! Masuk dengan Google untuk mencatat riwayat pengingat.`,
          'info'
        );
        return;
      }
      const realId = resolveUserDocId(bill.id, activeUser.uid);
      const nowIso = new Date().toISOString();
      await updateDoc(doc(db, 'bills', realId), {
        lastReminderAt: nowIso,
        updatedAt: nowIso,
      });
      showToast(
        `Pesan pengingat WA untuk ${bill.parentName} (${bill.parentPhone}) disalin & dicatat.`,
        'ok'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `bills/${bill.id}`);
    } finally {
      setBusyAction(false);
    }
  };

  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Mohon pilih berkas gambar PNG, JPG, atau SVG.', 'err');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSide = 220;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          let dataUrl = canvas.toDataURL('image/png', 0.9);
          if (dataUrl.length > 250000) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.8);
          }
          if (dataUrl.length > 250000) {
            showToast('Ukuran gambar logo terlalu besar. Gunakan gambar dengan resolusi lebih kecil.', 'err');
            return;
          }
          setSettingsDraft((prev) => ({ ...prev, logoDataUrl: dataUrl }));
          showToast('Pratinjau logo diperbarui. Klik "Simpan Aturan & Profil" untuk menyimpan.', 'info');
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction(true);
    try {
      const activeUser = await requireAuthenticatedUser();
      if (!activeUser) return;
      const nowIso = new Date().toISOString();
      const safeLogo =
        settingsDraft.logoDataUrl && settingsDraft.logoDataUrl.length <= 250000
          ? settingsDraft.logoDataUrl
          : '';
      await updateDoc(doc(db, 'schoolSettings', activeUser.uid), {
        schoolName: settingsDraft.schoolName.trim() || 'MI Muhammadiyah Basin',
        schoolSubtitle: settingsDraft.schoolSubtitle.trim(),
        npsn: settingsDraft.npsn.trim(),
        address: settingsDraft.address.trim(),
        phone: settingsDraft.phone.trim(),
        academicYear: settingsDraft.academicYear.trim() || '2026/2027',
        principalName: settingsDraft.principalName.trim(),
        treasurerName: settingsDraft.treasurerName.trim(),
        logoDataUrl: safeLogo,
        autoIssueEnabled: settingsDraft.autoIssueEnabled,
        issueDay: Math.min(28, Math.max(1, Math.round(Number(settingsDraft.issueDay) || 1))),
        dueDay: Math.min(28, Math.max(1, Math.round(Number(settingsDraft.dueDay) || 10))),
        reminderDaysBefore: Math.min(
          14,
          Math.max(1, Math.round(Number(settingsDraft.reminderDaysBefore) || 3))
        ),
        qrisEnabled: settingsDraft.qrisEnabled,
        qrisMerchantName: settingsDraft.qrisMerchantName.trim(),
        vaEnabled: settingsDraft.vaEnabled,
        vaBankName: settingsDraft.vaBankName.trim(),
        vaPrefix: settingsDraft.vaPrefix.trim(),
        transferEnabled: settingsDraft.transferEnabled,
        bankName: settingsDraft.bankName.trim(),
        bankAccountNumber: settingsDraft.bankAccountNumber.trim(),
        bankAccountHolder: settingsDraft.bankAccountHolder.trim(),
        cashEnabled: settingsDraft.cashEnabled,
        cashOfficeHours: settingsDraft.cashOfficeHours.trim(),
        updatedAt: nowIso,
      });
      showToast('Pengaturan sekolah dan aturan pembayaran berhasil disimpan.', 'ok');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'schoolSettings');
    } finally {
      setBusyAction(false);
    }
  };

  /* ======================== RENDER ======================== */
  return (
    <div className="app-shell">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="sidebar-overlay no-print"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar */}
      <aside className={`sidebar no-print ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-logo-wrap">
            <SchoolLogo logoDataUrl={settings.logoDataUrl} size={46} />
          </div>
          <div className="brand-copy">
            <span className="brand-title">{settings.schoolName}</span>
            <div className="brand-badges-row">
              <span className="akreditasi-pill">Terakreditasi A</span>
              <span className="brand-sub">SPP Digital</span>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn mobile-only"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Navigasi Utama">
          <div className="nav-section-label">ADMINISTRASI TU</div>
          <button
            type="button"
            className={`nav-item ${mainNav === 'billing' ? 'active' : ''}`}
            onClick={() => {
              setMainNav('billing');
              setSidebarOpen(false);
            }}
          >
            <Wallet size={18} />
            <span>Tagihan &amp; pembayaran</span>
            {pendingPayments.length > 0 && (
              <span className="nav-badge">{pendingPayments.length}</span>
            )}
          </button>

          <button
            type="button"
            className={`nav-item ${mainNav === 'cash_payment' ? 'active' : ''}`}
            onClick={() => {
              setMainNav('cash_payment');
              setSidebarOpen(false);
            }}
          >
            <Banknote size={18} />
            <span>Pembayaran Tunai</span>
          </button>

          <button
            type="button"
            className={`nav-item ${mainNav === 'students' ? 'active' : ''}`}
            onClick={() => {
              setMainNav('students');
              setSidebarOpen(false);
            }}
          >
            <Users size={18} />
            <span>Data Siswa</span>
            <span className="nav-count">{activeStudents.length}</span>
          </button>

          <div className="nav-section-label">AKSES PEMANGKU KEPENTINGAN</div>
          <button
            type="button"
            className={`nav-item ${mainNav === 'parent_portal' ? 'active' : ''}`}
            onClick={() => {
              setMainNav('parent_portal');
              setSidebarOpen(false);
            }}
          >
            <Smartphone size={18} />
            <span>Portal Orang Tua</span>
          </button>

          <button
            type="button"
            className={`nav-item ${mainNav === 'principal' ? 'active' : ''}`}
            onClick={() => {
              setMainNav('principal');
              setSidebarOpen(false);
            }}
          >
            <GraduationCap size={18} />
            <span>Kepala Sekolah &amp; Yayasan</span>
          </button>

          <div className="nav-section-label">PENGATURAN</div>
          <button
            type="button"
            className={`nav-item ${mainNav === 'billing' && subTab === 'aturan_bayar' ? 'active' : ''}`}
            onClick={() => {
              setMainNav('billing');
              setSubTab('aturan_bayar');
              setSidebarOpen(false);
            }}
          >
            <Settings2 size={18} />
            <span>Logo &amp; Aturan Bayar</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="school-trust-card">
            <div className="trust-card-head">
              <ShieldCheck size={16} />
              <strong>Uang sekolah milik sekolah</strong>
            </div>
            <p>
              QRIS, Virtual Account, transfer, dan tunai terdata rapi di satu tempat dengan
              kuitansi otomatis.
            </p>
          </div>

          {user ? (
            <div className="user-pill-card">
              <div className="user-avatar">
                {(user.displayName || user.email || 'A').slice(0, 1).toUpperCase()}
              </div>
              <div className="user-meta">
                <strong>{user.displayName || 'Admin TU'}</strong>
                <span>{syncingSeed ? 'Menyiapkan data...' : user.email}</span>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={handleSignOut}
                title="Keluar"
                aria-label="Keluar"
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-full"
              onClick={handleManualSignIn}
              disabled={!authReady || busyAction}
            >
              <LogIn size={16} /> Masuk dengan Google
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-area">
        {/* Top Header */}
        <header className="topbar no-print">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn mobile-only"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu navigasi"
            >
              <Menu size={20} />
            </button>

            <div className="search-box">
              <Search size={16} className="search-icon" />
              <input
                id="global-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari siswa, NIS, kelas, atau nomor tagihan..."
              />
            </div>
            <div className="role-switcher-pill" role="navigation" aria-label="Ganti tampilan peran">
              <button
                type="button"
                className={`role-pill-btn ${
                  mainNav === 'billing' || mainNav === 'cash_payment' || mainNav === 'students'
                    ? 'active'
                    : ''
                }`}
                onClick={() => setMainNav('billing')}
              >
                Bendahara TU
              </button>
              <button
                type="button"
                className={`role-pill-btn ${mainNav === 'parent_portal' ? 'active' : ''}`}
                onClick={() => setMainNav('parent_portal')}
              >
                Orang Tua
              </button>
              <button
                type="button"
                className={`role-pill-btn ${mainNav === 'principal' ? 'active' : ''}`}
                onClick={() => setMainNav('principal')}
              >
                Kepala Sekolah
              </button>
            </div>
          </div>

          <div className="topbar-right">
            <select
              id="month-selector"
              aria-label="Pilih bulan tagihan"
              className="month-select"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            >
              {availableMonths.map((ym) => (
                <option key={ym} value={ym}>
                  {formatMonthLabel(ym)}
                </option>
              ))}
            </select>

            <div className="notif-wrap">
              <button
                type="button"
                className="icon-btn notif-btn"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifikasi tagihan"
              >
                <Bell size={18} />
                {(pendingPayments.length > 0 || overdueBills.length > 0) && (
                  <span className="notif-dot">{pendingPayments.length + overdueParentCount}</span>
                )}
              </button>

              {notifOpen && (
                <div className="notif-popover card">
                  <div className="notif-head">
                    <strong>Perlu Perhatian TU</strong>
                    <button type="button" className="icon-btn" onClick={() => setNotifOpen(false)}>
                      <X size={15} />
                    </button>
                  </div>
                  <div className="notif-list">
                    <button
                      type="button"
                      className="notif-item"
                      onClick={() => {
                        setMainNav('billing');
                        setSubTab('pembayaran');
                        setNotifOpen(false);
                      }}
                    >
                      <Clock size={16} className="text-amber" />
                      <div>
                        <strong>{pendingPayments.length} bukti transfer perlu dicek</strong>
                        <span>Orang tua menunggu kuitansi resmi</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      className="notif-item"
                      onClick={() => {
                        setMainNav('billing');
                        setSubTab('tunggakan');
                        setNotifOpen(false);
                      }}
                    >
                      <AlertCircle size={16} className="text-danger" />
                      <div>
                        <strong>{overdueParentCount} orang tua lewat jatuh tempo</strong>
                        <span>Total tertunggak {formatRupiah(overdueTotal)}</span>
                      </div>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {!user && (
              <button
                type="button"
                className="btn btn-secondary btn-sm desktop-only"
                onClick={handleManualSignIn}
                disabled={busyAction}
              >
                <LogIn size={15} /> Masuk Google
              </button>
            )}
          </div>
        </header>

        {/* Preview / Auth Notice Bars */}
        {!user && authReady && (
          <div className="preview-ribbon no-print">
            <div className="preview-ribbon-text">
              <Sparkles size={15} />
              <span>
                <strong>Mode Pratinjau {settings.schoolName}</strong> — Jelajahi seluruh fitur, lalu{' '}
                <strong>Masuk dengan Google</strong> saat ingin menyimpan pembayaran, tagihan, atau
                perubahan data.
              </span>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-ribbon"
              onClick={handleManualSignIn}
              disabled={busyAction}
            >
              Masuk &amp; Simpan Data
            </button>
          </div>
        )}

        {authNotice && (
          <div className="alert-banner alert-warn no-print" role="alert">
            <span>{authNotice.message}</span>
            {authNotice.showOpenInBrowser && (
              <a
                href={getStandaloneUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-sm"
              >
                <ExternalLink size={14} /> Open in Browser to Sign In
              </a>
            )}
          </div>
        )}

        {/* Main View Router */}
        <main className="page-container">
          {mainNav === 'billing' && (
            <>
              <div className="page-header no-print">
                <div>
                  <div className="breadcrumb">
                    <span>Beranda</span>
                    <ChevronRight size={14} />
                    <span>Tagihan &amp; pembayaran</span>
                  </div>
                  <h1>Tagihan &amp; pembayaran</h1>
                </div>
                <div className="header-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setMainNav('cash_payment')}
                  >
                    <Banknote size={16} /> Pembayaran Tunai
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setMainNav('parent_portal')}
                  >
                    <Smartphone size={16} /> Portal Orang Tua
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setCreateBillOpen(true)}
                  >
                    <Plus size={16} /> Buat Tagihan / Kegiatan
                  </button>
                </div>
              </div>

              {/* Hero Blue-Purple Gradient Summary Card + 2x2 White KPI Cards (matching reference Image 1) */}
              <section className="kpi-hero-layout no-print" aria-label="Ringkasan SPP">
                <div className="hero-gradient-card">
                  <div className="hero-watermark-logo" aria-hidden="true">
                    <SchoolLogo logoDataUrl={settings.logoDataUrl} size={132} />
                  </div>
                  <div className="hero-card-top">
                    <span className="hero-kicker">
                      SPP {formatMonthNameOnly(selectedMonth).toUpperCase()} TERKUMPUL
                    </span>
                    <span className="hero-pct-badge">{sppPercent}%</span>
                  </div>
                  <div className="hero-amount">{formatRupiah(sppCollected)}</div>
                  <div className="hero-progress-track">
                    <div className="hero-progress-fill" style={{ width: `${sppPercent}%` }} />
                  </div>
                  <div className="hero-meta">
                    <span>
                      dari target <strong>{formatRupiah(sppTarget)}</strong> · jatuh tempo{' '}
                      {settings.dueDay} {formatMonthNameOnly(selectedMonth).slice(0, 3)}
                    </span>
                    <span className="hero-school-pill">TA {settings.academicYear}</span>
                  </div>
                </div>

                <div className="kpi-grid-2x2">
                  <button
                    type="button"
                    className="kpi-card"
                    onClick={() => {
                      setSubTab('tagihan');
                      setBillStatusFilter('unpaid_all');
                      setBillCategoryFilter('spp');
                    }}
                  >
                    <div className="kpi-card-top">
                      <span className="kpi-icon kpi-icon-indigo">
                        <CalendarClock size={16} />
                      </span>
                      <ChevronRight size={16} className="kpi-arrow" />
                    </div>
                    <div className="kpi-num">{sppUnpaidCount}</div>
                    <div className="kpi-title">
                      SPP {formatMonthNameOnly(selectedMonth)} belum dibayar
                    </div>
                    <div className="kpi-sub">
                      Jatuh tempo {settings.dueDay} {formatMonthNameOnly(selectedMonth).slice(0, 3)}
                    </div>
                  </button>

                  <button
                    type="button"
                    className="kpi-card"
                    onClick={() => setSubTab('tunggakan')}
                  >
                    <div className="kpi-card-top">
                      <span className="kpi-icon kpi-icon-rose">
                        <AlertCircle size={16} />
                      </span>
                      <ChevronRight size={16} className="kpi-arrow" />
                    </div>
                    <div className="kpi-num">{overdueParentCount}</div>
                    <div className="kpi-title">Orang tua lewat jatuh tempo</div>
                    <div className="kpi-sub">{formatRupiah(overdueTotal)} tertunggak</div>
                  </button>

                  <button
                    type="button"
                    className="kpi-card"
                    onClick={() => {
                      setSubTab('pembayaran');
                      setPaymentMethodFilter('all');
                    }}
                  >
                    <div className="kpi-card-top">
                      <span className="kpi-icon kpi-icon-emerald">
                        <CheckCircle2 size={16} />
                      </span>
                      <ChevronRight size={16} className="kpi-arrow" />
                    </div>
                    <div className="kpi-num">{todayPayments.length}</div>
                    <div className="kpi-title">Pembayaran masuk hari ini</div>
                    <div className="kpi-sub">{formatRupiah(todayIncome)}</div>
                  </button>

                  <button
                    type="button"
                    className={`kpi-card ${pendingPayments.length > 0 ? 'kpi-card-attention' : ''}`}
                    onClick={() => {
                      setSubTab('pembayaran');
                      setPaymentMethodFilter('transfer');
                    }}
                  >
                    <div className="kpi-card-top">
                      <span className="kpi-icon kpi-icon-amber">
                        <Receipt size={16} />
                      </span>
                      <ChevronRight size={16} className="kpi-arrow" />
                    </div>
                    <div className="kpi-num">{pendingPayments.length}</div>
                    <div className="kpi-title">Bukti transfer perlu dicek</div>
                    <div className="kpi-sub">Dicek TU · orang tua menunggu kuitansi</div>
                  </button>
                </div>
              </section>

              {/* 6 Sub-Tabs matching Image 1 */}
              <div className="subtabs-bar no-print" role="tablist" aria-label="Menu Tagihan dan Pembayaran">
                <button
                  type="button"
                  role="tab"
                  aria-selected={subTab === 'tagihan'}
                  className={`subtab-btn ${subTab === 'tagihan' ? 'active' : ''}`}
                  onClick={() => setSubTab('tagihan')}
                >
                  Tagihan
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={subTab === 'pembayaran'}
                  className={`subtab-btn ${subTab === 'pembayaran' ? 'active' : ''}`}
                  onClick={() => setSubTab('pembayaran')}
                >
                  Pembayaran
                  {pendingPayments.length > 0 && (
                    <span className="tab-count">{pendingPayments.length}</span>
                  )}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={subTab === 'tunggakan'}
                  className={`subtab-btn ${subTab === 'tunggakan' ? 'active' : ''}`}
                  onClick={() => setSubTab('tunggakan')}
                >
                  Tunggakan
                  {overdueParentCount > 0 && (
                    <span className="tab-count danger">{overdueParentCount}</span>
                  )}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={subTab === 'jenis_tarif'}
                  className={`subtab-btn ${subTab === 'jenis_tarif' ? 'active' : ''}`}
                  onClick={() => setSubTab('jenis_tarif')}
                >
                  Jenis &amp; tarif
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={subTab === 'aturan_bayar'}
                  className={`subtab-btn ${subTab === 'aturan_bayar' ? 'active' : ''}`}
                  onClick={() => setSubTab('aturan_bayar')}
                >
                  Aturan bayar
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={subTab === 'laporan'}
                  className={`subtab-btn ${subTab === 'laporan' ? 'active' : ''}`}
                  onClick={() => setSubTab('laporan')}
                >
                  Laporan
                </button>
              </div>

              {/* TAB 1: TAGIHAN */}
              {subTab === 'tagihan' && (
                <div className="tab-content">
                  {/* TAGIHAN BULAN DEPAN card matching Image 1 */}
                  <div className="card next-month-card">
                    <div className="next-month-top">
                      <div>
                        <span className="section-kicker">TAGIHAN BULAN DEPAN</span>
                        <h2 className="next-month-title">
                          SPP {formatMonthLabel(nextMonth)} ·{' '}
                          <span>
                            {nextMonthSppExisting.length >= activeStudents.length && activeStudents.length > 0
                              ? 'sudah terbit'
                              : isNextMonthSkipped
                                ? 'dilewati bulan ini'
                                : settings.autoIssueEnabled
                                  ? 'terbit sendiri'
                                  : 'terbit manual'}
                          </span>
                        </h2>
                      </div>
                      <span className="schedule-pill">
                        <CalendarClock size={14} /> Terbit tgl {settings.issueDay} · Jatuh tempo{' '}
                        {formatDateDayMonth(nextMonthDueDate)}
                      </span>
                    </div>

                    <div className="next-month-stats">
                      <div className="nm-stat">
                        <strong>{activeStudents.length}</strong>
                        <span>siswa aktif MI</span>
                      </div>
                      <div className="nm-stat">
                        <strong>{formatRupiah(nextMonthEstimate)}</strong>
                        <span>estimasi total SPP</span>
                      </div>
                      <div className="nm-stat">
                        <strong>{formatDateDayMonth(nextMonthDueDate)}</strong>
                        <span>tanggal jatuh tempo</span>
                      </div>
                    </div>

                    <div className="next-month-actions">
                      <div className="btn-row">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setSubTab('aturan_bayar')}
                        >
                          <Settings2 size={14} /> Ubah aturan terbit
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={handleToggleSkipNextMonth}
                          disabled={busyAction}
                        >
                          {isNextMonthSkipped ? 'Aktifkan bulan ini' : 'Lewati bulan ini'}
                        </button>
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={handleIssueNextMonthNow}
                        disabled={busyAction || isNextMonthSkipped}
                      >
                        {nextMonthSppExisting.length >= activeStudents.length && activeStudents.length > 0
                          ? `Buka Tagihan ${formatMonthNameOnly(nextMonth)}`
                          : `Terbitkan SPP ${formatMonthNameOnly(nextMonth)} Sekarang`}
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Filter Bar & Bills Table */}
                  <div className="card table-card">
                    <div className="table-toolbar">
                      <div className="filter-group">
                        <select
                          aria-label="Filter kelas"
                          value={gradeFilter}
                          onChange={(e) => setGradeFilter(e.target.value)}
                        >
                          <option value="all">Semua Kelas (1–6)</option>
                          {[1, 2, 3, 4, 5, 6].map((g) => (
                            <option key={g} value={String(g)}>
                              Kelas {g}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Filter jenis tagihan"
                          value={billCategoryFilter}
                          onChange={(e) => setBillCategoryFilter(e.target.value)}
                        >
                          <option value="all">Semua Jenis</option>
                          <option value="spp">SPP Bulanan</option>
                          <option value="kegiatan">Biaya Kegiatan</option>
                          <option value="buku">Buku &amp; LKS</option>
                          <option value="seragam">Seragam</option>
                          <option value="lainnya">Lainnya</option>
                        </select>
                        <select
                          aria-label="Filter status tagihan"
                          value={billStatusFilter}
                          onChange={(e) => setBillStatusFilter(e.target.value)}
                        >
                          <option value="all">Semua Status</option>
                          <option value="unpaid_all">Belum Lunas</option>
                          <option value="overdue">Lewat Jatuh Tempo</option>
                          <option value="partial">Cicilan Berjalan</option>
                          <option value="pending_verification">Menunggu Cek TU</option>
                          <option value="paid">Lunas</option>
                        </select>
                        {(gradeFilter !== 'all' ||
                          billCategoryFilter !== 'all' ||
                          billStatusFilter !== 'all') && (
                          <button
                            type="button"
                            className="btn-link"
                            onClick={() => {
                              setGradeFilter('all');
                              setBillCategoryFilter('all');
                              setBillStatusFilter('all');
                            }}
                          >
                            Reset filter
                          </button>
                        )}
                      </div>
                      <span className="muted-xs">
                        Menampilkan <strong>{filteredBills.length}</strong> tagihan ·{' '}
                        {formatMonthLabel(selectedMonth)}
                      </span>
                    </div>

                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>No. Tagihan</th>
                            <th>Siswa &amp; Kelas</th>
                            <th>Jenis Tagihan</th>
                            <th>Jatuh Tempo</th>
                            <th>Nominal / Terbayar</th>
                            <th>Status</th>
                            <th>Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredBills.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="empty-cell">
                                Tidak ada tagihan yang sesuai dengan filter saat ini.
                              </td>
                            </tr>
                          ) : (
                            filteredBills.map((bill) => {
                              const overdue = isBillOverdue(bill);
                              const linkedPayment = payments.find(
                                (p) => p.billId === bill.id && p.status === 'verified'
                              );
                              return (
                                <tr key={bill.id}>
                                  <td className="mono">{bill.billNumber}</td>
                                  <td>
                                    <strong>{bill.studentName}</strong>
                                    <div className="muted-xs">
                                      Kelas {bill.className} · NIS {bill.studentNis}
                                    </div>
                                  </td>
                                  <td>
                                    <strong>{bill.feeName}</strong>
                                    <div className="muted-xs">
                                      {categoryLabel(bill.category)}
                                      {bill.allowInstallment
                                        ? ` · Cicilan ${bill.installmentPaid}/${bill.installmentCount}`
                                        : ''}
                                    </div>
                                  </td>
                                  <td>
                                    {formatDateShort(bill.dueDate)}
                                    {overdue && (
                                      <div className="text-danger muted-xs">
                                        +{getDaysOverdue(bill.dueDate)} hari
                                      </div>
                                    )}
                                  </td>
                                  <td className="num">
                                    <strong>{formatRupiah(bill.amount)}</strong>
                                    {bill.paidAmount > 0 && bill.paidAmount < bill.amount && (
                                      <div className="muted-xs text-indigo">
                                        Masuk {formatRupiah(bill.paidAmount)}
                                      </div>
                                    )}
                                  </td>
                                  <td>
                                    {bill.status === 'paid' ? (
                                      <span className="status-badge status-paid">Lunas</span>
                                    ) : bill.status === 'pending_verification' ? (
                                      <span className="status-badge status-pending">Dicek TU</span>
                                    ) : overdue ? (
                                      <span className="status-badge status-overdue">Tunggakan</span>
                                    ) : bill.status === 'partial' ? (
                                      <span className="status-badge status-partial">Cicilan</span>
                                    ) : (
                                      <span className="status-badge status-unpaid">Belum Bayar</span>
                                    )}
                                  </td>
                                  <td>
                                    <div className="row-actions">
                                      {bill.status !== 'paid' &&
                                        bill.status !== 'pending_verification' && (
                                          <button
                                            type="button"
                                            className="btn btn-primary btn-xs"
                                            onClick={() =>
                                              setPayModalState({ bill, mode: 'tu' })
                                            }
                                          >
                                            Catat / Bayar
                                          </button>
                                        )}
                                      {bill.status === 'pending_verification' && (
                                        <button
                                          type="button"
                                          className="btn btn-secondary btn-xs"
                                          onClick={() => setSubTab('pembayaran')}
                                        >
                                          Cek Transfer
                                        </button>
                                      )}
                                      {linkedPayment && (
                                        <button
                                          type="button"
                                          className="btn btn-secondary btn-xs"
                                          onClick={() => setReceiptPayment(linkedPayment)}
                                        >
                                          <FileText size={13} /> Kuitansi
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: PEMBAYARAN & VERIFIKASI TRANSFER */}
              {subTab === 'pembayaran' && (
                <div className="tab-content">
                  {pendingPayments.length > 0 && (
                    <div className="card verify-queue-card">
                      <div className="card-head-between">
                        <div>
                          <span className="section-kicker text-amber">
                            ANTREAN VERIFIKASI TATA USAHA ({pendingPayments.length})
                          </span>
                          <h3>Bukti Transfer Perlu Dicek</h3>
                          <p className="muted-xs">
                            Setujui transfer yang sudah masuk ke rekening sekolah agar kuitansi
                            otomatis terkirim ke orang tua.
                          </p>
                        </div>
                      </div>
                      <div className="verify-list">
                        {pendingPayments.map((pay) => (
                          <div key={pay.id} className="verify-item">
                            <div className="verify-info">
                              <div className="verify-title-row">
                                <strong>{pay.studentName}</strong>
                                <span className="pill-soft">Kelas {pay.className}</span>
                                <span className="mono muted-xs">{pay.billNumber}</span>
                              </div>
                              <div className="verify-sub">
                                {pay.feeName} ({formatMonthLabel(pay.periodMonth)}) ·{' '}
                                <strong>{pay.channelDetail}</strong> · Ref:{' '}
                                <span className="mono">{pay.referenceCode}</span>
                              </div>
                              {pay.note && <div className="muted-xs">{pay.note}</div>}
                            </div>
                            <div className="verify-right">
                              <div className="verify-amount">{formatRupiah(pay.amount)}</div>
                              <div className="btn-row">
                                <button
                                  type="button"
                                  className="btn btn-danger-soft btn-sm"
                                  onClick={() => handleVerifyTransfer(pay, false)}
                                  disabled={busyAction}
                                >
                                  Tolak
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  onClick={() => handleVerifyTransfer(pay, true)}
                                  disabled={busyAction}
                                >
                                  <Check size={14} /> Setujui &amp; Kirim Kuitansi
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="card table-card">
                    <div className="table-toolbar">
                      <div className="filter-group">
                        <select
                          aria-label="Filter metode pembayaran"
                          value={paymentMethodFilter}
                          onChange={(e) => setPaymentMethodFilter(e.target.value)}
                        >
                          <option value="all">Semua Metode (QRIS, VA, Transfer, Tunai)</option>
                          <option value="qris">QRIS Otomatis</option>
                          <option value="va">Virtual Account</option>
                          <option value="transfer">Transfer Bank</option>
                          <option value="tunai">Tunai Loket TU</option>
                        </select>
                      </div>
                      <span className="muted-xs">
                        Total <strong>{filteredPayments.length}</strong> catatan pembayaran
                      </span>
                    </div>

                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>No. Kuitansi</th>
                            <th>Waktu Bayar</th>
                            <th>Siswa &amp; Kelas</th>
                            <th>Tagihan</th>
                            <th>Metode &amp; Kanal</th>
                            <th>Nominal</th>
                            <th>Status</th>
                            <th>Kuitansi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredPayments.map((pay) => (
                            <tr key={pay.id}>
                              <td className="mono">{pay.receiptNumber}</td>
                              <td>{formatDateTime(pay.paidAt)}</td>
                              <td>
                                <strong>{pay.studentName}</strong>
                                <div className="muted-xs">Kelas {pay.className}</div>
                              </td>
                              <td>
                                {pay.feeName}
                                <div className="muted-xs">{formatMonthLabel(pay.periodMonth)}</div>
                              </td>
                              <td>
                                <span className={`method-pill method-${pay.method}`}>
                                  {paymentMethodLabel(pay.method)}
                                </span>
                                <div className="muted-xs">{pay.channelDetail}</div>
                              </td>
                              <td className="num strong">{formatRupiah(pay.amount)}</td>
                              <td>
                                {pay.status === 'verified' ? (
                                  <span className="status-badge status-paid">Terverifikasi</span>
                                ) : pay.status === 'pending' ? (
                                  <span className="status-badge status-pending">Menunggu TU</span>
                                ) : (
                                  <span className="status-badge status-overdue">Ditolak</span>
                                )}
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-xs"
                                  onClick={() => setReceiptPayment(pay)}
                                >
                                  <FileText size={13} /> Kuitansi
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: TUNGGAKAN PER KELAS */}
              {subTab === 'tunggakan' && (
                <div className="tab-content">
                  <div className="card arrears-summary-card">
                    <div className="card-head-between">
                      <div>
                        <h3>Tunggakan per Kelas (MI Muhammadiyah Basin)</h3>
                        <p className="muted-xs">
                          Ringkasan tagihan melewati jatuh tempo di kelas 1–6 · orang tua dapat
                          diingatkan langsung melalui WhatsApp.
                        </p>
                      </div>
                      <div className="arrears-total-badge">
                        <span>Total Tertunggak</span>
                        <strong>{formatRupiah(overdueTotal)}</strong>
                      </div>
                    </div>

                    <div className="arrears-class-grid">
                      {arrearsByGrade.map((g) => (
                        <div key={g.grade} className="arrears-class-item">
                          <div className="arrears-class-head">
                            <strong>Kelas {g.grade}</strong>
                            <span>{g.studentCount} siswa</span>
                          </div>
                          <div className="arrears-class-val">{formatRupiah(g.total)}</div>
                          <div className="mini-bar">
                            <div
                              className="mini-bar-fill fill-rose"
                              style={{
                                width: g.total > 0 ? `${Math.max(12, Math.round((g.total / maxArrearsGrade) * 100))}%` : '0%',
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="card table-card">
                    <div className="table-toolbar">
                      <strong>Daftar Tagihan Lewat Jatuh Tempo ({overdueBills.length})</strong>
                      <span className="muted-xs">
                        Klik Kirim Pengingat WA untuk menyalin pesan resmi madrasah
                      </span>
                    </div>
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Siswa &amp; Kelas</th>
                            <th>Orang Tua &amp; WA</th>
                            <th>Tagihan</th>
                            <th>Jatuh Tempo</th>
                            <th>Sisa Tunggakan</th>
                            <th>Pengingat Terakhir</th>
                            <th>Aksi</th>
                          </tr>
                        </thead>
                        <tbody>
                          {overdueBills.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="empty-cell">
                                Alhamdulillah, tidak ada tunggakan lewat jatuh tempo saat ini.
                              </td>
                            </tr>
                          ) : (
                            overdueBills.map((bill) => (
                              <tr key={bill.id}>
                                <td>
                                  <strong>{bill.studentName}</strong>
                                  <div className="muted-xs">
                                    Kelas {bill.className} · {bill.billNumber}
                                  </div>
                                </td>
                                <td>
                                  {bill.parentName}
                                  <div className="muted-xs">{bill.parentPhone}</div>
                                </td>
                                <td>
                                  {bill.feeName}
                                  <div className="muted-xs">{formatMonthLabel(bill.periodMonth)}</div>
                                </td>
                                <td>
                                  {formatDateShort(bill.dueDate)}
                                  <div className="text-danger muted-xs">
                                    Terlambat {getDaysOverdue(bill.dueDate)} hari
                                  </div>
                                </td>
                                <td className="num strong text-danger">
                                  {formatRupiah(Math.max(0, bill.amount - bill.paidAmount))}
                                </td>
                                <td className="muted-xs">
                                  {bill.lastReminderAt ? formatDateTime(bill.lastReminderAt) : 'Belum dikirim'}
                                </td>
                                <td>
                                  <div className="row-actions">
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-xs"
                                      onClick={() => handleSendReminder(bill)}
                                      disabled={busyAction}
                                    >
                                      <MessageCircle size={13} /> Pengingat WA
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-primary btn-xs"
                                      onClick={() => setPayModalState({ bill, mode: 'tu' })}
                                    >
                                      Catat Bayar
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: JENIS & TARIF */}
              {subTab === 'jenis_tarif' && (
                <div className="tab-content">
                  <div className="section-head-row">
                    <div>
                      <h3>Jenis Tagihan &amp; Tarif Madrasah</h3>
                      <p className="muted-xs">
                        Atur SPP bulanan, biaya kegiatan seperti karyawisata, buku paket, seragam,
                        dan skema cicilan.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => setFeeModal({ open: true, edit: null })}
                    >
                      <Plus size={15} /> Tambah Jenis Tagihan
                    </button>
                  </div>

                  <div className="fee-cards-grid">
                    {feeTypes.map((ft) => (
                      <div key={ft.id} className="card fee-card">
                        <div className="fee-card-head">
                          <span className="pill-soft">{categoryLabel(ft.category)}</span>
                          <span
                            className={`status-badge ${ft.active ? 'status-paid' : 'status-unpaid'}`}
                          >
                            {ft.active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </div>
                        <h4>{ft.name}</h4>
                        <div className="fee-price">{formatRupiah(ft.amount)}</div>
                        <p className="fee-desc">{ft.description || 'Tanpa keterangan tambahan.'}</p>
                        <div className="fee-tags">
                          <span>{ft.isRecurring ? 'Rutin tiap bulan' : 'Sekali / insidental'}</span>
                          <span>
                            {ft.allowInstallment
                              ? `Bisa cicil maks ${ft.maxInstallments}x`
                              : 'Bayar penuh'}
                          </span>
                          <span>
                            {ft.targetGrade === 'all' ? 'Kelas 1–6' : `Kelas ${ft.targetGrade}`}
                          </span>
                        </div>
                        <div className="fee-card-foot">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setFeeModal({ open: true, edit: ft })}
                          >
                            <Edit3 size={14} /> Ubah Tarif
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => setCreateBillOpen(true)}
                          >
                            Terbitkan Tagihan
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 5: ATURAN BAYAR & PROFIL LOGO SEKOLAH */}
              {subTab === 'aturan_bayar' && (
                <form className="tab-content settings-grid" onSubmit={handleSaveSettings}>
                  <div className="card settings-card">
                    <h3>Identitas &amp; Logo Sekolah</h3>
                    <p className="muted-xs">
                      Logo dan nama madrasah tampil di sidebar, portal orang tua, dan kuitansi resmi.
                    </p>

                    <div className="logo-upload-box">
                      <SchoolLogo logoDataUrl={settingsDraft.logoDataUrl} size={68} />
                      <div className="logo-upload-actions">
                        <label className="btn btn-secondary btn-sm upload-label">
                          <Upload size={14} /> Unggah Logo Sekolah (PNG/JPG)
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleLogoFileUpload}
                            hidden
                          />
                        </label>
                        {settingsDraft.logoDataUrl && (
                          <button
                            type="button"
                            className="btn-link"
                            onClick={() =>
                              setSettingsDraft((prev) => ({ ...prev, logoDataUrl: '' }))
                            }
                          >
                            Gunakan logo bawaan MI Muhammadiyah Basin
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="form-row-2">
                      <div className="form-group">
                        <label htmlFor="set-school-name">Nama Sekolah / Madrasah</label>
                        <input
                          id="set-school-name"
                          type="text"
                          value={settingsDraft.schoolName}
                          onChange={(e) =>
                            setSettingsDraft((p) => ({ ...p, schoolName: e.target.value }))
                          }
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="set-npsn">NPSN</label>
                        <input
                          id="set-npsn"
                          type="text"
                          value={settingsDraft.npsn}
                          onChange={(e) =>
                            setSettingsDraft((p) => ({ ...p, npsn: e.target.value }))
                          }
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label htmlFor="set-address">Alamat Lengkap</label>
                      <input
                        id="set-address"
                        type="text"
                        value={settingsDraft.address}
                        onChange={(e) =>
                          setSettingsDraft((p) => ({ ...p, address: e.target.value }))
                        }
                      />
                    </div>

                    <div className="form-row-2">
                      <div className="form-group">
                        <label htmlFor="set-principal">Kepala Madrasah</label>
                        <input
                          id="set-principal"
                          type="text"
                          value={settingsDraft.principalName}
                          onChange={(e) =>
                            setSettingsDraft((p) => ({ ...p, principalName: e.target.value }))
                          }
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="set-treasurer">Bendahara / TU</label>
                        <input
                          id="set-treasurer"
                          type="text"
                          value={settingsDraft.treasurerName}
                          onChange={(e) =>
                            setSettingsDraft((p) => ({ ...p, treasurerName: e.target.value }))
                          }
                        />
                      </div>
                    </div>

                    <div className="form-row-2">
                      <div className="form-group">
                        <label htmlFor="set-year">Tahun Ajaran</label>
                        <input
                          id="set-year"
                          type="text"
                          value={settingsDraft.academicYear}
                          onChange={(e) =>
                            setSettingsDraft((p) => ({ ...p, academicYear: e.target.value }))
                          }
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="set-phone">Telepon Madrasah</label>
                        <input
                          id="set-phone"
                          type="text"
                          value={settingsDraft.phone}
                          onChange={(e) =>
                            setSettingsDraft((p) => ({ ...p, phone: e.target.value }))
                          }
                        />
                      </div>
                    </div>
                  </div>

                  <div className="card settings-card">
                    <h3>Jadwal Terbit Otomatis &amp; Kanal Pembayaran</h3>
                    <p className="muted-xs">
                      Atur penerbitan SPP setiap bulan, jatuh tempo, pengingat orang tua, serta
                      rekening resmi madrasah.
                    </p>

                    <label className="checkbox-row" style={{ marginBottom: 12 }}>
                      <input
                        type="checkbox"
                        checked={settingsDraft.autoIssueEnabled}
                        onChange={(e) =>
                          setSettingsDraft((p) => ({ ...p, autoIssueEnabled: e.target.checked }))
                        }
                      />
                      <span>Aktifkan penerbitan SPP otomatis setiap bulan</span>
                    </label>

                    <div className="form-row-3">
                      <div className="form-group">
                        <label htmlFor="set-issue-day">Tanggal Terbit</label>
                        <input
                          id="set-issue-day"
                          type="number"
                          min={1}
                          max={28}
                          value={settingsDraft.issueDay}
                          onChange={(e) =>
                            setSettingsDraft((p) => ({ ...p, issueDay: Number(e.target.value) }))
                          }
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="set-due-day">Tanggal Jatuh Tempo</label>
                        <input
                          id="set-due-day"
                          type="number"
                          min={1}
                          max={28}
                          value={settingsDraft.dueDay}
                          onChange={(e) =>
                            setSettingsDraft((p) => ({ ...p, dueDay: Number(e.target.value) }))
                          }
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="set-remind">Pengingat H-berapa</label>
                        <input
                          id="set-remind"
                          type="number"
                          min={1}
                          max={14}
                          value={settingsDraft.reminderDaysBefore}
                          onChange={(e) =>
                            setSettingsDraft((p) => ({
                              ...p,
                              reminderDaysBefore: Number(e.target.value),
                            }))
                          }
                        />
                      </div>
                    </div>

                    <div className="divider" />

                    <div className="checkbox-stack">
                      <label className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={settingsDraft.qrisEnabled}
                          onChange={(e) =>
                            setSettingsDraft((p) => ({ ...p, qrisEnabled: e.target.checked }))
                          }
                        />
                        <span>
                          <QrCode size={14} /> Aktifkan QRIS (otomatis lunas)
                        </span>
                      </label>
                      <label className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={settingsDraft.vaEnabled}
                          onChange={(e) =>
                            setSettingsDraft((p) => ({ ...p, vaEnabled: e.target.checked }))
                          }
                        />
                        <span>
                          <CreditCard size={14} /> Aktifkan Virtual Account (otomatis lunas)
                        </span>
                      </label>
                      <label className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={settingsDraft.transferEnabled}
                          onChange={(e) =>
                            setSettingsDraft((p) => ({ ...p, transferEnabled: e.target.checked }))
                          }
                        />
                        <span>
                          <Building2 size={14} /> Aktifkan Transfer Bank (dicek TU)
                        </span>
                      </label>
                      <label className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={settingsDraft.cashEnabled}
                          onChange={(e) =>
                            setSettingsDraft((p) => ({ ...p, cashEnabled: e.target.checked }))
                          }
                        />
                        <span>Aktifkan Tunai di Loket TU</span>
                      </label>
                    </div>

                    <div className="form-row-2" style={{ marginTop: 12 }}>
                      <div className="form-group">
                        <label htmlFor="set-bank">Bank Rekening Sekolah</label>
                        <input
                          id="set-bank"
                          type="text"
                          value={settingsDraft.bankName}
                          onChange={(e) =>
                            setSettingsDraft((p) => ({ ...p, bankName: e.target.value }))
                          }
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="set-acc-no">Nomor Rekening</label>
                        <input
                          id="set-acc-no"
                          type="text"
                          value={settingsDraft.bankAccountNumber}
                          onChange={(e) =>
                            setSettingsDraft((p) => ({
                              ...p,
                              bankAccountNumber: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>

                    <div className="form-row-2">
                      <div className="form-group">
                        <label htmlFor="set-va-bank">Bank Virtual Account</label>
                        <input
                          id="set-va-bank"
                          type="text"
                          value={settingsDraft.vaBankName}
                          onChange={(e) =>
                            setSettingsDraft((p) => ({ ...p, vaBankName: e.target.value }))
                          }
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="set-va-prefix">Kode Prefix VA</label>
                        <input
                          id="set-va-prefix"
                          type="text"
                          value={settingsDraft.vaPrefix}
                          onChange={(e) =>
                            setSettingsDraft((p) => ({ ...p, vaPrefix: e.target.value }))
                          }
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label htmlFor="set-hours">Jam Layanan Loket TU</label>
                      <input
                        id="set-hours"
                        type="text"
                        value={settingsDraft.cashOfficeHours}
                        onChange={(e) =>
                          setSettingsDraft((p) => ({ ...p, cashOfficeHours: e.target.value }))
                        }
                      />
                    </div>

                    <div className="settings-actions">
                      <button type="submit" className="btn btn-primary" disabled={busyAction}>
                        {busyAction ? 'Menyimpan...' : 'Simpan Aturan & Profil Sekolah'}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* TAB 6: LAPORAN */}
              {subTab === 'laporan' && (
                <PrincipalView
                  students={students}
                  bills={bills}
                  payments={payments}
                  settings={settings}
                  selectedMonth={selectedMonth}
                  showHeader={false}
                />
              )}
            </>
          )}

          {/* VIEW 2: DATA SISWA */}
          {mainNav === 'students' && (
            <>
              <div className="page-header no-print">
                <div>
                  <div className="breadcrumb">
                    <span>Beranda</span>
                    <ChevronRight size={14} />
                    <span>Data Siswa</span>
                  </div>
                  <h1>Data Siswa {settings.schoolName}</h1>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setStudentModal({ open: true, edit: null })}
                >
                  <Plus size={16} /> Tambah Siswa
                </button>
              </div>

              <div className="card table-card">
                <div className="table-toolbar">
                  <div className="filter-group">
                    <select
                      aria-label="Filter tingkat kelas siswa"
                      value={gradeFilter}
                      onChange={(e) => setGradeFilter(e.target.value)}
                    >
                      <option value="all">Semua Kelas (1–6)</option>
                      {[1, 2, 3, 4, 5, 6].map((g) => (
                        <option key={g} value={String(g)}>
                          Kelas {g}
                        </option>
                      ))}
                    </select>
                  </div>
                  <span className="muted-xs">
                    Menampilkan <strong>{filteredStudents.length}</strong> siswa
                  </span>
                </div>
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>NIS</th>
                        <th>Nama Siswa</th>
                        <th>Kelas</th>
                        <th>Orang Tua / Wali</th>
                        <th>No. WhatsApp</th>
                        <th>Tarif SPP</th>
                        <th>Status</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStudents.map((st) => (
                        <tr key={st.id}>
                          <td className="mono">{st.nis}</td>
                          <td>
                            <strong>{st.name}</strong>
                          </td>
                          <td>
                            <span className="pill-soft">Kelas {st.className}</span>
                          </td>
                          <td>{st.parentName}</td>
                          <td>{st.parentPhone}</td>
                          <td className="num">
                            {st.monthlySppOverride > 0
                              ? `${formatRupiah(st.monthlySppOverride)} (khusus)`
                              : formatRupiah(standardSppFee?.amount || 150000)}
                          </td>
                          <td>
                            <span
                              className={`status-badge ${
                                st.status === 'active' ? 'status-paid' : 'status-unpaid'
                              }`}
                            >
                              {st.status === 'active' ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td>
                            <div className="row-actions">
                              <button
                                type="button"
                                className="icon-btn"
                                onClick={() => setStudentModal({ open: true, edit: st })}
                                aria-label={`Edit ${st.name}`}
                              >
                                <Edit3 size={15} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn text-danger"
                                onClick={() => handleDeleteStudent(st)}
                                aria-label={`Hapus ${st.name}`}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* VIEW 2B: LOKET PEMBAYARAN TUNAI */}
          {mainNav === 'cash_payment' && (
            <CashPaymentView
              students={students}
              bills={bills}
              payments={payments}
              settings={settings}
              busy={busyAction}
              onSubmitCashPayment={handleSubmitPayment}
              onPrintReceipt={(payment, autoPrint = true) => openReceipt(payment, autoPrint)}
            />
          )}

          {/* VIEW 3: PORTAL ORANG TUA */}
          {mainNav === 'parent_portal' && (
            <ParentPortalView
              students={students}
              bills={bills}
              payments={payments}
              settings={settings}
              onPayBill={(bill) => setPayModalState({ bill, mode: 'parent' })}
              onViewReceipt={(payment, autoPrint = false) => openReceipt(payment, autoPrint)}
            />
          )}

          {/* VIEW 4: KEPALA SEKOLAH & YAYASAN */}
          {mainNav === 'principal' && (
            <PrincipalView
              students={students}
              bills={bills}
              payments={payments}
              settings={settings}
              selectedMonth={selectedMonth}
              showHeader
            />
          )}

          {/* Feature Overview Strip (subtle domain footer mirroring Image 2 capabilities) */}
          <footer className="app-footer no-print">
            <div className="footer-brand">
              <SchoolLogo logoDataUrl={settings.logoDataUrl} size={28} />
              <span>
                <strong>{settings.schoolName}</strong> · {settings.address}
              </span>
            </div>
            <div className="footer-badges">
              <span>Tagihan Bulanan Otomatis</span>
              <span>QRIS &amp; Virtual Account</span>
              <span>Loket Tunai &amp; Cetak Kuitansi Langsung</span>
              <span>Portal Orang Tua (Nama &amp; NIS)</span>
              <span>Biaya Kegiatan &amp; Cicilan</span>
            </div>
          </footer>
        </main>
      </div>

      {/* Modals */}
      {receiptPayment && (
        <ReceiptModal
          payment={receiptPayment}
          settings={settings}
          autoPrint={receiptAutoPrint}
          onClose={() => {
            setReceiptPayment(null);
            setReceiptAutoPrint(false);
          }}
          onCopySuccess={(msg) => showToast(msg, 'ok')}
        />
      )}

      {payModalState && (
        <PaymentModal
          bill={payModalState.bill}
          settings={settings}
          mode={payModalState.mode}
          busy={busyAction}
          onClose={() => setPayModalState(null)}
          onCopySuccess={(msg) => showToast(msg, 'ok')}
          onSubmit={handleSubmitPayment}
        />
      )}

      {studentModal.open && (
        <StudentModal
          initial={studentModal.edit}
          busy={busyAction}
          onClose={() => setStudentModal({ open: false })}
          onSave={handleSaveStudent}
        />
      )}

      {feeModal.open && (
        <FeeTypeModal
          initial={feeModal.edit}
          busy={busyAction}
          onClose={() => setFeeModal({ open: false })}
          onSave={handleSaveFeeType}
        />
      )}

      {createBillOpen && (
        <CreateBillModal
          students={students}
          feeTypes={feeTypes}
          defaultMonth={selectedMonth}
          defaultDueDay={settings.dueDay}
          busy={busyAction}
          onClose={() => setCreateBillOpen(false)}
          onCreate={handleCreateBills}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className={`toast toast-${toast.kind} no-print`} role="status">
          {toast.kind === 'ok' ? (
            <CheckCircle2 size={16} />
          ) : toast.kind === 'err' ? (
            <AlertCircle size={16} />
          ) : (
            <LayoutDashboard size={16} />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}

function stripId<T extends { id: string }>(obj: T): Omit<T, 'id'> {
  const { id: _ignored, ...rest } = obj;
  return rest;
}
