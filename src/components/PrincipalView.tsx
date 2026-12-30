import React, { useMemo } from 'react';
import { Download, Printer, ShieldCheck, TrendingUp } from 'lucide-react';
import type { Bill, Payment, PaymentMethod, SchoolSettings, Student } from '../types';
import {
  exportRowsToCsv,
  formatMonthShort,
  formatRupiah,
  isBillOverdue,
  paymentMethodLabel,
} from '../utils/format';

interface PrincipalViewProps {
  students: Student[];
  bills: Bill[];
  payments: Payment[];
  settings: SchoolSettings;
  selectedMonth: string;
  showHeader?: boolean;
}

export const PrincipalView: React.FC<PrincipalViewProps> = ({
  students,
  bills,
  payments,
  settings,
  selectedMonth,
  showHeader = true,
}) => {
  const verifiedPayments = useMemo(
    () => payments.filter((p) => p.status === 'verified'),
    [payments]
  );

  const monthBills = useMemo(
    () => bills.filter((b) => b.periodMonth === selectedMonth),
    [bills, selectedMonth]
  );

  const totalTargetMonth = monthBills.reduce((s, b) => s + b.amount, 0);
  const totalCollectedMonth = monthBills.reduce((s, b) => s + b.paidAmount, 0);
  const collectionPct =
    totalTargetMonth > 0 ? Math.round((totalCollectedMonth / totalTargetMonth) * 100) : 0;

  const totalArrearsAll = bills
    .filter((b) => isBillOverdue(b))
    .reduce((s, b) => s + Math.max(0, b.amount - b.paidAmount), 0);

  const totalIncomeAll = verifiedPayments.reduce((s, p) => s + p.amount, 0);

  // Monthly trend chart
  const monthlyStats = useMemo(() => {
    const map = new Map<string, { target: number; collected: number }>();
    bills.forEach((b) => {
      const prev = map.get(b.periodMonth) || { target: 0, collected: 0 };
      prev.target += b.amount;
      prev.collected += b.paidAmount;
      map.set(b.periodMonth, prev);
    });
    const list = Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([month, val]) => ({
        month,
        label: formatMonthShort(month),
        ...val,
        pct: val.target > 0 ? Math.round((val.collected / val.target) * 100) : 0,
      }));
    const maxVal = Math.max(1, ...list.map((i) => Math.max(i.target, i.collected)));
    return { list, maxVal };
  }, [bills]);

  // Payment method breakdown
  const methodStats = useMemo(() => {
    const methods: PaymentMethod[] = ['qris', 'va', 'transfer', 'tunai'];
    const total = Math.max(1, totalIncomeAll);
    return methods.map((m) => {
      const items = verifiedPayments.filter((p) => p.method === m);
      const sum = items.reduce((s, p) => s + p.amount, 0);
      return {
        method: m,
        label: paymentMethodLabel(m),
        count: items.length,
        sum,
        pct: Math.round((sum / total) * 100),
      };
    });
  }, [verifiedPayments, totalIncomeAll]);

  // Class breakdown (Kelas 1–6)
  const gradeRows = useMemo(() => {
    return [1, 2, 3, 4, 5, 6].map((grade) => {
      const gradeStudents = students.filter((s) => s.status === 'active' && s.grade === grade);
      const gBills = monthBills.filter((b) => b.grade === grade);
      const target = gBills.reduce((s, b) => s + b.amount, 0);
      const collected = gBills.reduce((s, b) => s + b.paidAmount, 0);
      const arrearsBills = bills.filter((b) => b.grade === grade && isBillOverdue(b));
      const arrearsTotal = arrearsBills.reduce((s, b) => s + Math.max(0, b.amount - b.paidAmount), 0);
      const overdueStudentIds = new Set(arrearsBills.map((b) => b.studentId));
      const pct = target > 0 ? Math.round((collected / target) * 100) : 100;
      return {
        grade,
        studentCount: gradeStudents.length,
        target,
        collected,
        arrearsTotal,
        overdueCount: overdueStudentIds.size,
        pct,
      };
    });
  }, [students, monthBills, bills]);

  const handleExportCsv = () => {
    const headers = [
      'Tingkat Kelas',
      'Jumlah Siswa Aktif',
      `Target Tagihan (${selectedMonth})`,
      `Terkumpul (${selectedMonth})`,
      'Persentase Pelunasan (%)',
      'Siswa Menunggak (Total)',
      'Total Tunggakan Aktif (Rp)',
    ];
    const rows = gradeRows.map((r) => [
      `Kelas ${r.grade}`,
      r.studentCount,
      r.target,
      r.collected,
      `${r.pct}%`,
      r.overdueCount,
      r.arrearsTotal,
    ]);
    exportRowsToCsv(headers, rows, `Laporan-SPP-MI-Muhammadiyah-Basin-${selectedMonth}.csv`);
  };

  return (
    <div className="report-section">
      {showHeader && (
        <div className="section-head-row">
          <div>
            <h2>Ringkasan Kepala Sekolah &amp; Yayasan</h2>
            <p className="muted-sm">
              Pantau pemasukan kas madrasah dan tunggakan per kelas {settings.schoolName} tanpa
              membuka buku kas manual.
            </p>
          </div>
          <div className="btn-row no-print">
            <button type="button" className="btn btn-secondary" onClick={handleExportCsv}>
              <Download size={16} /> Unduh CSV
            </button>
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>
              <Printer size={16} /> Cetak Laporan
            </button>
          </div>
        </div>
      )}

      <div className="exec-kpi-grid">
        <div className="card exec-kpi">
          <span>Pemasukan Bulan Ini ({formatMonthShort(selectedMonth)})</span>
          <strong>{formatRupiah(totalCollectedMonth)}</strong>
          <small>
            {collectionPct}% dari target {formatRupiah(totalTargetMonth)}
          </small>
        </div>
        <div className="card exec-kpi">
          <span>Total Akumulasi Kas Terverifikasi</span>
          <strong>{formatRupiah(totalIncomeAll)}</strong>
          <small>{verifiedPayments.length} transaksi tercatat resmi</small>
        </div>
        <div className="card exec-kpi">
          <span>Total Tunggakan Lewat Jatuh Tempo</span>
          <strong className="text-danger">{formatRupiah(totalArrearsAll)}</strong>
          <small>Tersebar di seluruh kelas 1–6</small>
        </div>
        <div className="card exec-kpi">
          <span>Kepemilikan Dana</span>
          <strong className="text-indigo">100% Milik Sekolah</strong>
          <small>
            <ShieldCheck size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
            Masuk langsung ke rekening {settings.schoolName}
          </small>
        </div>
      </div>

      <div className="report-charts-grid">
        <div className="card chart-card">
          <div className="card-head-between">
            <div>
              <h3>Tren Pemasukan vs Target per Bulan</h3>
              <p className="muted-xs">Perbandingan total tagihan terbit dan dana terkumpul</p>
            </div>
            <TrendingUp size={18} className="text-indigo" />
          </div>
          <div className="bar-chart">
            {monthlyStats.list.map((item) => {
              const targetH = Math.max(8, Math.round((item.target / monthlyStats.maxVal) * 148));
              const colH = Math.max(6, Math.round((item.collected / monthlyStats.maxVal) * 148));
              return (
                <div key={item.month} className="bar-group">
                  <div className="bar-pct">{item.pct}%</div>
                  <div className="bar-pair">
                    <div
                      className="bar-track"
                      style={{ height: targetH }}
                      title={`Target ${item.label}: ${formatRupiah(item.target)}`}
                    />
                    <div
                      className="bar-fill"
                      style={{ height: colH }}
                      title={`Terkumpul ${item.label}: ${formatRupiah(item.collected)}`}
                    />
                  </div>
                  <div className="bar-label">{item.label}</div>
                  <div className="bar-sub">{formatRupiah(item.collected)}</div>
                </div>
              );
            })}
          </div>
          <div className="chart-legend">
            <span>
              <i className="dot-target" /> Target Tagihan
            </span>
            <span>
              <i className="dot-collected" /> Terkumpul Lunas
            </span>
          </div>
        </div>

        <div className="card chart-card">
          <div className="card-head-between">
            <div>
              <h3>Pemasukan per Metode Pembayaran</h3>
              <p className="muted-xs">QRIS, Virtual Account, Transfer Bank &amp; Tunai di satu tempat</p>
            </div>
          </div>
          <div className="method-breakdown-list">
            {methodStats.map((m) => (
              <div key={m.method} className="method-breakdown-row">
                <div className="method-breakdown-head">
                  <strong>{m.label}</strong>
                  <span>
                    {m.count} transaksi · <strong>{formatRupiah(m.sum)}</strong> ({m.pct}%)
                  </span>
                </div>
                <div className="mini-bar">
                  <div className={`mini-bar-fill method-${m.method}`} style={{ width: `${m.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card table-card">
        <div className="card-head-between" style={{ padding: '18px 20px 10px' }}>
          <div>
            <h3>Rekap Pemasukan &amp; Tunggakan per Kelas (Kelas 1–6)</h3>
            <p className="muted-xs">
              Penanggung jawab: {settings.principalName} (Kepala Madrasah) &amp;{' '}
              {settings.treasurerName} (Bendahara TU)
            </p>
          </div>
          {!showHeader && (
            <div className="btn-row no-print">
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCsv}>
                <Download size={14} /> CSV
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
                <Printer size={14} /> Cetak
              </button>
            </div>
          )}
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Kelas</th>
                <th>Siswa Aktif</th>
                <th>Target ({formatMonthShort(selectedMonth)})</th>
                <th>Terkumpul</th>
                <th>Capaian</th>
                <th>Menunggak</th>
                <th>Nominal Tunggakan</th>
              </tr>
            </thead>
            <tbody>
              {gradeRows.map((row) => (
                <tr key={row.grade}>
                  <td>
                    <strong>Kelas {row.grade}</strong>
                  </td>
                  <td>{row.studentCount} siswa</td>
                  <td className="num">{formatRupiah(row.target)}</td>
                  <td className="num strong">{formatRupiah(row.collected)}</td>
                  <td style={{ minWidth: 140 }}>
                    <div className="inline-progress">
                      <div className="mini-bar">
                        <div className="mini-bar-fill" style={{ width: `${row.pct}%` }} />
                      </div>
                      <span>{row.pct}%</span>
                    </div>
                  </td>
                  <td>
                    {row.overdueCount > 0 ? (
                      <span className="status-badge status-overdue">{row.overdueCount} siswa</span>
                    ) : (
                      <span className="status-badge status-paid">0 siswa</span>
                    )}
                  </td>
                  <td className={`num strong ${row.arrearsTotal > 0 ? 'text-danger' : ''}`}>
                    {formatRupiah(row.arrearsTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
