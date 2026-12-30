import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  QrCode,
  ShieldCheck,
  Smartphone,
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
  onViewReceipt: (payment: Payment) => void;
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
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    activeStudents[0]?.id || ''
  );
  const [portalTab, setPortalTab] = useState<'active' | 'history'>('active');

  const currentStudent =
    activeStudents.find((s) => s.id === selectedStudentId) || activeStudents[0] || null;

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

  return (
    <div className="portal-page">
      <div className="portal-toolbar card">
        <div className="portal-toolbar-left">
          <div className="portal-badge-icon">
            <Smartphone size={20} />
          </div>
          <div>
            <h2>Portal Orang Tua / Wali Murid</h2>
            <p>
              Orang tua melihat semua tagihan anak dan membayar langsung lewat QRIS, Virtual
              Account, atau Transfer dari HP kapan saja.
            </p>
          </div>
        </div>
        <div className="portal-student-picker">
          <label htmlFor="portal-student-select">Lihat tagihan ananda:</label>
          <select
            id="portal-student-select"
            value={currentStudent?.id || ''}
            onChange={(e) => setSelectedStudentId(e.target.value)}
          >
            {activeStudents.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — Kelas {s.className} (NIS {s.nis})
              </option>
            ))}
          </select>
        </div>
      </div>

      {currentStudent && (
        <>
          <div className="portal-hero-card">
            <div className="portal-hero-top">
              <div className="portal-hero-school">
                <SchoolLogo logoDataUrl={settings.logoDataUrl} size={46} />
                <div>
                  <span className="portal-hero-kicker">{settings.schoolName}</span>
                  <h3>{currentStudent.name}</h3>
                  <p>
                    Kelas {currentStudent.className} · NIS {currentStudent.nis} · Wali:{' '}
                    {currentStudent.parentName}
                  </p>
                </div>
              </div>
              <div className="portal-va-chip">
                <span>{settings.vaBankName}</span>
                <strong>{vaNumber}</strong>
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

          <div className="subtabs-bar" style={{ marginTop: 18 }}>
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
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => onViewReceipt(pay)}
                            >
                              <FileText size={14} /> Kuitansi
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
