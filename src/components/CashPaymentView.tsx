import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  Calculator,
  CheckCircle2,
  Printer,
  Search,
} from 'lucide-react';
import type { Bill, Payment, PaymentMethod, SchoolSettings, Student } from '../types';
import {
  formatDateShort,
  formatDateTime,
  formatMonthLabel,
  formatRupiah,
  isBillOverdue,
  TODAY_ISO,
} from '../utils/format';

interface CashPaymentViewProps {
  students: Student[];
  bills: Bill[];
  payments: Payment[];
  settings: SchoolSettings;
  busy: boolean;
  onSubmitCashPayment: (payload: {
    bill: Bill;
    amount: number;
    method: PaymentMethod;
    channelDetail: string;
    referenceCode: string;
    note: string;
    autoVerify: boolean;
    autoPrint: boolean;
  }) => Promise<void>;
  onPrintReceipt: (payment: Payment, autoPrint?: boolean) => void;
}

export const CashPaymentView: React.FC<CashPaymentViewProps> = ({
  students,
  bills,
  payments,
  settings,
  busy,
  onSubmitCashPayment,
  onPrintReceipt,
}) => {
  const activeStudents = useMemo(
    () =>
      students
        .filter((s) => s.status === 'active')
        .sort((a, b) => a.grade - b.grade || a.className.localeCompare(b.className) || a.name.localeCompare(b.name)),
    [students]
  );

  const [studentQuery, setStudentQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState('all');

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    return activeStudents.filter((s) => {
      if (gradeFilter !== 'all' && String(s.grade) !== gradeFilter) return false;
      if (!q) return true;
      return `${s.name} ${s.nis} ${s.className} ${s.parentName}`.toLowerCase().includes(q);
    });
  }, [activeStudents, gradeFilter, studentQuery]);

  // Default to first student that actually has an unpaid bill for smooth TU counter flow
  const defaultStudentId = useMemo(() => {
    const withUnpaid = activeStudents.find((s) =>
      bills.some(
        (b) =>
          b.studentId === s.id &&
          b.status !== 'paid' &&
          b.status !== 'pending_verification'
      )
    );
    return withUnpaid?.id || activeStudents[0]?.id || '';
  }, [activeStudents, bills]);

  const [selectedStudentId, setSelectedStudentId] = useState<string>(defaultStudentId);

  const currentStudent =
    filteredStudents.find((s) => s.id === selectedStudentId) ||
    activeStudents.find((s) => s.id === selectedStudentId) ||
    filteredStudents[0] ||
    null;

  const studentPayableBills = useMemo(() => {
    if (!currentStudent) return [];
    return bills
      .filter(
        (b) =>
          b.studentId === currentStudent.id &&
          b.status !== 'paid' &&
          b.status !== 'pending_verification'
      )
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [bills, currentStudent]);

  const [selectedBillId, setSelectedBillId] = useState<string>('');
  const selectedBill =
    studentPayableBills.find((b) => b.id === selectedBillId) || studentPayableBills[0] || null;

  const remaining = selectedBill ? Math.max(0, selectedBill.amount - selectedBill.paidAmount) : 0;

  const suggestedInstallment = useMemo(() => {
    if (!selectedBill || !selectedBill.allowInstallment || selectedBill.installmentCount <= 1) {
      return remaining;
    }
    const left = Math.max(1, selectedBill.installmentCount - selectedBill.installmentPaid);
    return Math.min(remaining, Math.ceil(remaining / left));
  }, [selectedBill, remaining]);

  const [customAmount, setCustomAmount] = useState<string>('');
  const [cashReceived, setCashReceived] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [autoPrint, setAutoPrint] = useState<boolean>(true);
  const [formError, setFormError] = useState<string>('');

  const payAmount = useMemo(() => {
    if (!selectedBill) return 0;
    if (!selectedBill.allowInstallment) return remaining;
    if (customAmount.trim() === '') return suggestedInstallment;
    return Math.max(0, Number(customAmount.replace(/[^\d]/g, '')) || 0);
  }, [selectedBill, remaining, customAmount, suggestedInstallment]);

  const cashReceivedNum = useMemo(() => {
    if (cashReceived.trim() === '') return payAmount;
    return Math.max(0, Number(cashReceived.replace(/[^\d]/g, '')) || 0);
  }, [cashReceived, payAmount]);

  const changeAmount = Math.max(0, cashReceivedNum - payAmount);

  const cashPayments = useMemo(
    () =>
      payments
        .filter((p) => p.method === 'tunai')
        .sort((a, b) => b.paidAt.localeCompare(a.paidAt)),
    [payments]
  );

  const todayCashPayments = useMemo(
    () => cashPayments.filter((p) => p.paidAt.slice(0, 10) === TODAY_ISO && p.status === 'verified'),
    [cashPayments]
  );
  const todayCashTotal = todayCashPayments.reduce((s, p) => s + p.amount, 0);

  const handleSelectBill = (bill: Bill) => {
    setSelectedBillId(bill.id);
    setCustomAmount('');
    setCashReceived('');
    setFormError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!selectedBill) {
      setFormError('Pilih tagihan siswa terlebih dahulu.');
      return;
    }
    if (payAmount <= 0) {
      setFormError('Nominal pembayaran harus lebih dari Rp0.');
      return;
    }
    if (payAmount > remaining) {
      setFormError(`Nominal melebihi sisa tagihan (${formatRupiah(remaining)}).`);
      return;
    }
    if (!selectedBill.allowInstallment && payAmount < remaining) {
      setFormError('Tagihan ini harus dibayar lunas sesuai nominal sisa.');
      return;
    }
    if (cashReceivedNum < payAmount) {
      setFormError(`Uang diterima kurang dari nominal tagihan (${formatRupiah(payAmount)}).`);
      return;
    }

    const refCode = `TUNAI-${selectedBill.periodMonth.replace('-', '')}-${String(
      Math.floor(1000 + Math.random() * 9000)
    )}`;
    const changeNote =
      changeAmount > 0 ? ` · Uang diterima ${formatRupiah(cashReceivedNum)}, kembali ${formatRupiah(changeAmount)}` : '';
    const finalNote = `${note.trim() || 'Dibayar tunai langsung di Loket TU'}${changeNote}`;

    await onSubmitCashPayment({
      bill: selectedBill,
      amount: payAmount,
      method: 'tunai',
      channelDetail: `Tunai Loket TU (${settings.treasurerName})`,
      referenceCode: refCode,
      note: finalNote,
      autoVerify: true,
      autoPrint,
    });

    setCustomAmount('');
    setCashReceived('');
    setNote('');
  };

  return (
    <div className="cash-page">
      <div className="page-header no-print">
        <div>
          <div className="breadcrumb">
            <span>Administrasi TU</span>
            <span>/</span>
            <span>Pembayaran Tunai</span>
          </div>
          <h1>Loket Pembayaran Tunai &amp; Cetak Kuitansi</h1>
        </div>
        <div className="cash-office-pill">
          <Banknote size={16} />
          <span>{settings.cashOfficeHours}</span>
        </div>
      </div>

      <div className="cash-layout">
        {/* Left: Cash Payment Counter Form */}
        <div className="card cash-form-card">
          <div className="card-head-between" style={{ marginBottom: 16 }}>
            <div>
              <span className="section-kicker">PENCATATAN LOKET TU</span>
              <h2>Terima Pembayaran Tunai Siswa</h2>
              <p className="muted-xs">
                Pilih siswa dan tagihan, masukkan uang tunai diterima, lalu kuitansi resmi langsung
                tercetak otomatis.
              </p>
            </div>
          </div>

          <div className="form-row-2" style={{ marginBottom: 14 }}>
            <div className="form-group">
              <label htmlFor="cash-search-student">Cari Nama Siswa atau NIS</label>
              <div className="search-box">
                <Search size={15} className="search-icon" />
                <input
                  id="cash-search-student"
                  type="search"
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  placeholder="Ketik nama siswa atau NIS..."
                />
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="cash-grade-filter">Filter Tingkat Kelas</label>
              <select
                id="cash-grade-filter"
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
          </div>

          <div className="form-group" style={{ marginBottom: 16 }}>
            <label htmlFor="cash-student-select">Pilih Siswa ({filteredStudents.length})</label>
            <select
              id="cash-student-select"
              value={currentStudent?.id || ''}
              onChange={(e) => {
                setSelectedStudentId(e.target.value);
                setSelectedBillId('');
                setCustomAmount('');
                setCashReceived('');
                setFormError('');
              }}
            >
              {filteredStudents.map((s) => {
                const unpaidCount = bills.filter(
                  (b) =>
                    b.studentId === s.id &&
                    b.status !== 'paid' &&
                    b.status !== 'pending_verification'
                ).length;
                return (
                  <option key={s.id} value={s.id}>
                    {s.name} — Kelas {s.className} (NIS {s.nis}){' '}
                    {unpaidCount > 0 ? `• ${unpaidCount} belum lunas` : '• Lunas'}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Payable bills list for selected student */}
          <div className="form-group" style={{ marginBottom: 16 }}>
            <label>Pilih Tagihan yang Dibayar Tunai</label>
            {studentPayableBills.length === 0 ? (
              <div className="cash-all-paid">
                <CheckCircle2 size={20} />
                <div>
                  <strong>Semua tagihan {currentStudent?.name} sudah lunas!</strong>
                  <span>Pilih siswa lain di atas untuk menerima pembayaran tunai.</span>
                </div>
              </div>
            ) : (
              <div className="cash-bill-list">
                {studentPayableBills.map((bill) => {
                  const billRem = Math.max(0, bill.amount - bill.paidAmount);
                  const overdue = isBillOverdue(bill);
                  const isSelected = selectedBill?.id === bill.id;
                  return (
                    <button
                      key={bill.id}
                      type="button"
                      className={`cash-bill-option ${isSelected ? 'active' : ''}`}
                      onClick={() => handleSelectBill(bill)}
                    >
                      <div className="cash-bill-option-left">
                        <strong>{bill.feeName}</strong>
                        <span>
                          {formatMonthLabel(bill.periodMonth)} · {bill.billNumber} · Jatuh tempo{' '}
                          {formatDateShort(bill.dueDate)}
                        </span>
                      </div>
                      <div className="cash-bill-option-right">
                        <strong>{formatRupiah(billRem)}</strong>
                        {overdue ? (
                          <span className="status-badge status-overdue">Tunggakan</span>
                        ) : bill.status === 'partial' ? (
                          <span className="status-badge status-partial">
                            Cicilan {bill.installmentPaid}/{bill.installmentCount}
                          </span>
                        ) : (
                          <span className="status-badge status-unpaid">Belum Bayar</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {selectedBill && (
            <form onSubmit={handleSubmit} className="cash-checkout-box">
              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor="cash-pay-amount">
                    {selectedBill.allowInstallment
                      ? 'Nominal Bayar / Cicilan (Rp)'
                      : 'Nominal Tagihan Penuh (Rp)'}
                  </label>
                  {selectedBill.allowInstallment ? (
                    <>
                      <div className="quick-amount-row">
                        <button
                          type="button"
                          className={`chip-btn ${payAmount === suggestedInstallment ? 'active' : ''}`}
                          onClick={() => setCustomAmount(String(suggestedInstallment))}
                        >
                          Cicilan ({formatRupiah(suggestedInstallment)})
                        </button>
                        {suggestedInstallment < remaining && (
                          <button
                            type="button"
                            className={`chip-btn ${payAmount === remaining ? 'active' : ''}`}
                            onClick={() => setCustomAmount(String(remaining))}
                          >
                            Lunasi ({formatRupiah(remaining)})
                          </button>
                        )}
                      </div>
                      <input
                        id="cash-pay-amount"
                        type="number"
                        min={1000}
                        max={remaining}
                        step={1000}
                        value={customAmount === '' ? suggestedInstallment : customAmount}
                        onChange={(e) => setCustomAmount(e.target.value)}
                        required
                      />
                    </>
                  ) : (
                    <div className="readonly-amount">{formatRupiah(remaining)}</div>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="cash-received">
                    <Calculator size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                    Uang Tunai Diterima (Rp)
                  </label>
                  <input
                    id="cash-received"
                    type="number"
                    min={0}
                    step={1000}
                    placeholder={String(payAmount)}
                    value={cashReceived}
                    onChange={(e) => setCashReceived(e.target.value)}
                  />
                  <div className="quick-amount-row" style={{ marginTop: 6, marginBottom: 0 }}>
                    {[payAmount, 150000, 200000, 300000, 500000]
                      .filter((v, idx, arr) => v >= payAmount && arr.indexOf(v) === idx)
                      .slice(0, 4)
                      .map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          className={`chip-btn ${cashReceivedNum === preset ? 'active' : ''}`}
                          onClick={() => setCashReceived(String(preset))}
                        >
                          {preset === payAmount ? 'Uang Pas' : formatRupiah(preset)}
                        </button>
                      ))}
                  </div>
                </div>
              </div>

              <div className="cash-change-strip">
                <div>
                  <span>Total Dibayar</span>
                  <strong>{formatRupiah(payAmount)}</strong>
                </div>
                <div>
                  <span>Uang Diterima</span>
                  <strong>{formatRupiah(cashReceivedNum)}</strong>
                </div>
                <div>
                  <span>Kembalian</span>
                  <strong className={cashReceivedNum < payAmount ? 'text-danger' : 'text-indigo'}>
                    {cashReceivedNum < payAmount
                      ? `Kurang ${formatRupiah(payAmount - cashReceivedNum)}`
                      : formatRupiah(changeAmount)}
                  </strong>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="cash-note">Catatan Loket TU (Opsional)</label>
                <input
                  id="cash-note"
                  type="text"
                  maxLength={180}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Dibayar tunai oleh orang tua di ruang TU"
                />
              </div>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={autoPrint}
                  onChange={(e) => setAutoPrint(e.target.checked)}
                />
                <span>Langsung cetak kuitansi otomatis setelah pembayaran tunai disimpan</span>
              </label>

              {formError && (
                <div className="alert-banner alert-error" role="alert">
                  <AlertCircle size={15} /> {formError}
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={busy || cashReceivedNum < payAmount}
              >
                <Printer size={17} />
                {busy
                  ? 'Menyimpan Pembayaran...'
                  : autoPrint
                    ? `Bayar Tunai ${formatRupiah(payAmount)} & Cetak Kuitansi Langsung`
                    : `Simpan Pembayaran Tunai ${formatRupiah(payAmount)}`}
              </button>
            </form>
          )}
        </div>

        {/* Right: Today's Cash Summary & Instant Reprint Ledger */}
        <div className="cash-side-col">
          <div className="cash-hero-mini">
            <span className="hero-kicker">KAS TUNAI MASUK HARI INI</span>
            <div className="cash-hero-val">{formatRupiah(todayCashTotal)}</div>
            <div className="cash-hero-sub">
              {todayCashPayments.length} kuitansi tunai terbit hari ini · Petugas:{' '}
              <strong>{settings.treasurerName}</strong>
            </div>
          </div>

          <div className="card cash-history-card">
            <div className="card-head-between" style={{ marginBottom: 12 }}>
              <div>
                <h3>Riwayat Pembayaran Tunai</h3>
                <p className="muted-xs">Klik Cetak untuk cetak ulang kuitansi resmi</p>
              </div>
              <span className="pill-soft">{cashPayments.length} transaksi</span>
            </div>

            {cashPayments.length === 0 ? (
              <p className="muted-sm">Belum ada transaksi pembayaran tunai tercatat.</p>
            ) : (
              <div className="cash-history-list">
                {cashPayments.slice(0, 10).map((pay) => (
                  <div key={pay.id} className="cash-history-item">
                    <div>
                      <strong>{pay.studentName}</strong>
                      <div className="muted-xs">
                        Kelas {pay.className} · {pay.feeName} ({formatMonthLabel(pay.periodMonth)})
                      </div>
                      <div className="muted-xs mono">
                        {pay.receiptNumber} · {formatDateTime(pay.paidAt)}
                      </div>
                    </div>
                    <div className="cash-history-right">
                      <strong>{formatRupiah(pay.amount)}</strong>
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        onClick={() => onPrintReceipt(pay, true)}
                      >
                        <Printer size={13} /> Cetak
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
