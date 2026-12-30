import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  KeyRound,
  LogOut,
  Printer,
  QrCode,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { Bill, Payment, SchoolSettings, Student } from '../types';
import {
  buildVaNumber,
  formatDateShort,
  formatDateTime,
  formatMonthLabel,
  formatRupiah,
  isBillOverdue,
  paymentMethodLabel,
} from '../utils/format';
import { SchoolLogo } from './SchoolLogo';

interface ParentPortalViewProps {
  students: Student[];
  bills: Bill[];
  payments: Payment[];
  settings: SchoolSettings;
  onPayBill: (bill: Bill) => void;
  onViewReceipt: (payment: Payment, autoPrint?: boolean) => void;
}

export const ParentPortalView: React.FC<ParentPortalViewProps> = ({
  students,
  bills,
  payments,
  settings,
  onPayBill,
  onViewReceipt,
}) => {
  const activeStudents = useMemo(() => students.filter((s) => s.status === 'active'), [students]);

  const [loggedInStudentId, setLoggedInStudentId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [nisInput, setNisInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [portalTab, setPortalTab] = useState<'active' | 'history'>('active');

  // Representative sample accounts for testing Portal Orang Tua
  const sampleAccounts = useMemo(() => {
    const preferredNis = ['20260101', '20250203', '20240303'];
    const found = preferredNis
      .map((nis) => activeStudents.find((s) => s.nis === nis))
      .filter((s): s is Student => Boolean(s));
    if (found.length >= 3) return found;
    return activeStudents.slice(0, 3);
  }, [activeStudents]);

  const currentStudent = useMemo(
    () => (loggedInStudentId ? activeStudents.find((s) => s.id === loggedInStudentId) || null : null),
    [activeStudents, loggedInStudentId]
  );

  const handleParentLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const cleanName = nameInput.trim().toLowerCase().replace(/\s+/g, ' ');
    const cleanNis = nisInput.trim().replace(/\s+/g, '');

    if (!cleanName || !cleanNis) {
      setLoginError('Mohon masukkan Nama Siswa dan NIS secara lengkap.');
      return;
    }

    const matched = activeStudents.find((s) => {
      const normalizedStudentName = s.name.trim().toLowerCase().replace(/\s+/g, ' ');
      const nisMatches = s.nis.trim() === cleanNis;
      const nameMatches =
        normalizedStudentName === cleanName ||
        (cleanName.length >= 4 && normalizedStudentName.includes(cleanName));
      return nisMatches && nameMatches;
    });

    if (!matched) {
      setLoginError(
        'Nama Siswa dan NIS tidak cocok dengan data siswa aktif MI Muhammadiyah Basin. Periksa kembali atau coba salah satu contoh di bawah.'
      );
      return;
    }

    setLoggedInStudentId(matched.id);
    setPortalTab('active');
  };

  const handleQuickFill = (student: Student) => {
    setNameInput(student.name);
    setNisInput(student.nis);
    setLoginError('');
  };

  const studentBills = useMemo(() => {
    if (!currentStudent) return [];
    return bills
      .filter((b) => b.studentId === currentStudent.id)
      .sort((a, b) => b.periodMonth.localeCompare(a.periodMonth) || a.dueDate.localeCompare(b.dueDate));
  }, [bills, currentStudent]);

  const activeBills = useMemo(
    () => studentBills.filter((b) => b.status !== 'paid'),
    [studentBills]
  );

  const studentPayments = useMemo(() => {
    if (!currentStudent) return [];
    return payments
      .filter((p) => p.studentId === currentStudent.id)
      .sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  }, [payments, currentStudent]);

  const totalUnpaid = activeBills.reduce(
    (sum, b) => sum + (b.status === 'pending_verification' ? 0 : Math.max(0, b.amount - b.paidAmount)),
    0
  );

  const pendingCount = activeBills.filter((b) => b.status === 'pending_verification').length;
  const vaNumber = currentStudent ? buildVaNumber(settings.vaPrefix, currentStudent.nis) : '-';

  // LOGIN GATE: Enter Student Name + NIS
  if (!currentStudent) {
    return (
      <div className="portal-login-wrap">
        <div className="card portal-login-card">
          <div className="portal-login-banner">
            <div className="portal-login-logo">
              <SchoolLogo logoDataUrl={settings.logoDataUrl} size={62} />
            </div>
            <div>
              <span className="hero-kicker">PORTAL ORANG TUA / WALI MURID</span>
              <h2>{settings.schoolName}</h2>
              <p>
                Masuk menggunakan <strong>Nama Siswa</strong> dan <strong>NIS</strong> untuk
                melihat tagihan SPP, membayar QRIS/VA/Transfer, serta mengunduh kuitansi.
              </p>
            </div>
          </div>

          <form onSubmit={handleParentLogin} className="portal-login-form">
            <div className="form-group">
              <label htmlFor="parent-login-name">Nama Lengkap Siswa</label>
              <input
                id="parent-login-name"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Contoh: Ahmad Fauzan Pratama"
                autoComplete="off"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="parent-login-nis">NIS (Nomor Induk Siswa)</label>
              <input
                id="parent-login-nis"
                type="text"
                value={nisInput}
                onChange={(e) => setNisInput(e.target.value)}
                placeholder="Contoh: 20260101"
                autoComplete="off"
                required
              />
            </div>

            {loginError && (
              <div className="alert-banner alert-error" role="alert">
                <AlertCircle size={15} /> {loginError}
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-full">
              <UserCheck size={17} /> Masuk Portal Orang Tua
            </button>
          </form>

          <div className="portal-demo-box">
            <div className="portal-demo-head">
              <Sparkles size={15} />
              <strong>Contoh Data Masuk Portal Orang Tua (Klik untuk Isi Otomatis)</strong>
            </div>
            <div className="portal-demo-list">
              {sampleAccounts.map((st, idx) => (
                <button
                  key={st.id}
                  type="button"
                  className="portal-demo-item"
                  onClick={() => handleQuickFill(st)}
                >
                  <div>
                    <strong>{st.name}</strong>
                    <span>
                      Kelas {st.className} ·{' '}
                      {idx === 0
                        ? 'Cicilan Karyawisata & kuitansi'
                        : idx === 1
                          ? 'Transfer menunggu cek TU'
                          : 'Tagihan SPP & tunggakan'}
                    </span>
                  </div>
                  <div className="portal-demo-nis">
                    <KeyRound size={13} />
                    <span>NIS {st.nis}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // AUTHENTICATED STUDENT VIEW
  return (
    <div className="portal-page">
      <div className="portal-hero-card">
        <div className="portal-hero-top">
          <div className="portal-hero-school">
            <SchoolLogo logoDataUrl={settings.logoDataUrl} size={52} />
            <div>
              <span className="portal-hero-kicker">
                {settings.schoolName} · TERAKREDITASI A
              </span>
              <h3>{currentStudent.name}</h3>
              <p>
                Kelas {currentStudent.className} · NIS {currentStudent.nis} · Wali:{' '}
                {currentStudent.parentName}
              </p>
            </div>
          </div>
          <div className="portal-hero-right">
            <div className="portal-va-chip">
              <span>{settings.vaBankName}</span>
              <strong>{vaNumber}</strong>
            </div>
            <button
              type="button"
              className="btn btn-sm portal-exit-btn"
              onClick={() => {
                setLoggedInStudentId(null);
                setNameInput('');
                setNisInput('');
              }}
            >
              <LogOut size={14} /> Keluar / Ganti Siswa
            </button>
          </div>
        </div>

        <div className="portal-hero-stats">
          <div>
            <span>Total Tagihan Belum Dibayar</span>
            <div className="portal-hero-amount">{formatRupiah(totalUnpaid)}</div>
          </div>
          <div className="portal-hero-pills">
            <span className="glass-pill">
              <QrCode size={14} /> QRIS Otomatis Lunas
            </span>
            <span className="glass-pill">
              <CreditCard size={14} /> Virtual Account
            </span>
            <span className="glass-pill">
              <ShieldCheck size={14} /> Kuitansi Otomatis
            </span>
          </div>
        </div>
      </div>

      <div className="subtabs-bar" style={{ marginTop: 6 }}>
        <button
          type="button"
          className={`subtab-btn ${portalTab === 'active' ? 'active' : ''}`}
          onClick={() => setPortalTab('active')}
        >
          Tagihan Aktif
          {activeBills.length > 0 && <span className="tab-count">{activeBills.length}</span>}
        </button>
        <button
          type="button"
          className={`subtab-btn ${portalTab === 'history' ? 'active' : ''}`}
          onClick={() => setPortalTab('history')}
        >
          Riwayat &amp; Kuitansi
          <span className="tab-count neutral">{studentPayments.length}</span>
        </button>
      </div>

      {portalTab === 'active' ? (
        <div className="portal-cards-grid">
          {activeBills.length === 0 ? (
            <div className="empty-state card">
              <CheckCircle2 size={36} className="empty-icon-ok" />
              <h3>Alhamdulillah, semua tagihan ananda sudah lunas!</h3>
              <p>
                Tagihan SPP bulan berikutnya akan terbit otomatis setiap tanggal{' '}
                {settings.issueDay} dan muncul di halaman ini.
              </p>
            </div>
          ) : (
            activeBills.map((bill) => {
              const overdue = isBillOverdue(bill);
              const remaining = Math.max(0, bill.amount - bill.paidAmount);
              const progressPct = Math.min(100, Math.round((bill.paidAmount / bill.amount) * 100));
              return (
                <div key={bill.id} className="card portal-bill-card">
                  <div className="portal-bill-head">
                    <div>
                      <span className="bill-code">{bill.billNumber}</span>
                      <h4>{bill.feeName}</h4>
                      <span className="muted-sm">
                        Periode {formatMonthLabel(bill.periodMonth)} · Jatuh tempo{' '}
                        {formatDateShort(bill.dueDate)}
                      </span>
                    </div>
                    {bill.status === 'pending_verification' ? (
                      <span className="status-badge status-pending">
                        <Clock size={13} /> Dicek TU
                      </span>
                    ) : overdue ? (
                      <span className="status-badge status-overdue">
                        <AlertCircle size={13} /> Lewat Jatuh Tempo
                      </span>
                    ) : bill.status === 'partial' ? (
                      <span className="status-badge status-partial">
                        Cicilan {bill.installmentPaid}/{bill.installmentCount}
                      </span>
                    ) : (
                      <span className="status-badge status-unpaid">Belum Dibayar</span>
                    )}
                  </div>

                  {bill.allowInstallment && (
                    <div className="installment-progress">
                      <div className="installment-progress-label">
                        <span>Terbayar {formatRupiah(bill.paidAmount)}</span>
                        <span>Total {formatRupiah(bill.amount)}</span>
                      </div>
                      <div className="mini-bar">
                        <div className="mini-bar-fill" style={{ width: `${progressPct}%` }} />
                      </div>
                    </div>
                  )}

                  <div className="portal-bill-foot">
                    <div>
                      <span className="muted-xs">Sisa yang harus dibayar</span>
                      <div className="portal-bill-price">{formatRupiah(remaining)}</div>
                    </div>
                    {bill.status === 'pending_verification' ? (
                      <span className="muted-sm">Menunggu konfirmasi kuitansi dari TU</span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => onPayBill(bill)}
                      >
                        Bayar Sekarang
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {pendingCount > 0 && (
            <div className="card info-strip">
              <Clock size={18} />
              <span>
                Ada <strong>{pendingCount}</strong> bukti transfer yang sedang diperiksa Tata
                Usaha. Kuitansi resmi akan segera muncul di tab Riwayat &amp; Kuitansi.
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="card table-card">
          {studentPayments.length === 0 ? (
            <div className="empty-state">
              <p>Belum ada riwayat pembayaran untuk siswa ini.</p>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>No. Kuitansi</th>
                    <th>Tagihan</th>
                    <th>Tanggal Bayar</th>
                    <th>Metode</th>
                    <th>Nominal</th>
                    <th>Status</th>
                    <th>Kuitansi</th>
                  </tr>
                </thead>
                <tbody>
                  {studentPayments.map((pay) => (
                    <tr key={pay.id}>
                      <td className="mono">{pay.receiptNumber}</td>
                      <td>
                        <strong>{pay.feeName}</strong>
                        <div className="muted-xs">{formatMonthLabel(pay.periodMonth)}</div>
                      </td>
                      <td>{formatDateTime(pay.paidAt)}</td>
                      <td>
                        {paymentMethodLabel(pay.method)}
                        <div className="muted-xs">{pay.channelDetail}</div>
                      </td>
                      <td className="num strong">{formatRupiah(pay.amount)}</td>
                      <td>
                        {pay.status === 'verified' ? (
                          <span className="status-badge status-paid">Lunas</span>
                        ) : pay.status === 'pending' ? (
                          <span className="status-badge status-pending">Dicek TU</span>
                        ) : (
                          <span className="status-badge status-overdue">Ditolak</span>
                        )}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-secondary btn-xs"
                            onClick={() => onViewReceipt(pay, false)}
                          >
                            <FileText size={13} /> Lihat
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-xs"
                            onClick={() => onViewReceipt(pay, true)}
                          >
                            <Printer size={13} /> Cetak
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
