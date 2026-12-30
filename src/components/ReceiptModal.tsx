import React, { useEffect, useRef } from 'react';
import { CheckCircle2, Clock, Copy, Printer, X } from 'lucide-react';
import type { Payment, SchoolSettings } from '../types';
import {
  formatDateTime,
  formatMonthLabel,
  formatRupiah,
  paymentMethodLabel,
} from '../utils/format';
import { SchoolLogo } from './SchoolLogo';

interface ReceiptModalProps {
  payment: Payment;
  settings: SchoolSettings;
  autoPrint?: boolean;
  onClose: () => void;
  onCopySuccess: (message: string) => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  payment,
  settings,
  autoPrint = false,
  onClose,
  onCopySuccess,
}) => {
  const isVerified = payment.status === 'verified';
  const printedRef = useRef(false);

  useEffect(() => {
    if (!autoPrint || printedRef.current) return;
    printedRef.current = true;
    const timer = window.setTimeout(() => {
      window.print();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [autoPrint, payment.id]);

  const handleCopySummary = async () => {
    const lines = [
      `*KUITANSI PEMBAYARAN RESMI*`,
      `${settings.schoolName}`,
      `────────────────────`,
      `No. Kuitansi : ${payment.receiptNumber}`,
      `No. Tagihan  : ${payment.billNumber}`,
      `Tanggal      : ${formatDateTime(payment.paidAt)}`,
      `Nama Siswa   : ${payment.studentName} (Kelas ${payment.className})`,
      `Pembayaran   : ${payment.feeName} (${formatMonthLabel(payment.periodMonth)})`,
      `Metode       : ${paymentMethodLabel(payment.method)} — ${payment.channelDetail}`,
      `Nominal      : *${formatRupiah(payment.amount)}*`,
      `Status       : ${isVerified ? 'LUNAS / TERVERIFIKASI' : 'MENUNGGU VERIFIKASI TU'}`,
      `────────────────────`,
      `Bendahara TU: ${settings.treasurerName}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      onCopySuccess('Ringkasan kuitansi disalin — siap dikirim ke WhatsApp orang tua.');
    } catch {
      onCopySuccess('Silakan salin atau cetak kuitansi melalui tombol Cetak.');
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="receipt-modal-title">
      <div className="modal-card modal-receipt">
        <div className="modal-header no-print">
          <div>
            <h2 id="receipt-modal-title">Kuitansi Pembayaran Resmi</h2>
            {autoPrint && (
              <p className="modal-sub">
                Pembayaran tunai berhasil dicatat · dialog cetak dibuka otomatis.
              </p>
            )}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup kuitansi">
            <X size={18} />
          </button>
        </div>

        <div className="receipt-sheet" id="printable-receipt">
          <div className="receipt-banner">
            <div className="receipt-school">
              <SchoolLogo logoDataUrl={settings.logoDataUrl} size={54} />
              <div>
                <div className="receipt-school-name">{settings.schoolName}</div>
                <div className="receipt-school-meta">
                  Terakreditasi A · NPSN {settings.npsn} · Tahun Ajaran {settings.academicYear}
                </div>
                <div className="receipt-school-meta">{settings.address}</div>
              </div>
            </div>
            <div className="receipt-doc-id">
              <span className="receipt-kicker">KUITANSI RESMI</span>
              <strong>{payment.receiptNumber}</strong>
            </div>
          </div>

          <div className="receipt-status-bar">
            {isVerified ? (
              <span className="status-badge status-paid">
                <CheckCircle2 size={14} /> LUNAS &amp; TERVERIFIKASI
              </span>
            ) : (
              <span className="status-badge status-pending">
                <Clock size={14} /> MENUNGGU VERIFIKASI TU
              </span>
            )}
            <span className="receipt-date">{formatDateTime(payment.paidAt)}</span>
          </div>

          <div className="receipt-grid">
            <div className="receipt-field">
              <span>Nama Siswa</span>
              <strong>{payment.studentName}</strong>
            </div>
            <div className="receipt-field">
              <span>Kelas</span>
              <strong>Kelas {payment.className}</strong>
            </div>
            <div className="receipt-field">
              <span>Nomor Tagihan</span>
              <strong className="mono">{payment.billNumber}</strong>
            </div>
            <div className="receipt-field">
              <span>Periode Tagihan</span>
              <strong>{formatMonthLabel(payment.periodMonth)}</strong>
            </div>
            <div className="receipt-field">
              <span>Jenis Pembayaran</span>
              <strong>{payment.feeName}</strong>
            </div>
            <div className="receipt-field">
              <span>Metode Pembayaran</span>
              <strong>
                {paymentMethodLabel(payment.method)} ({payment.channelDetail})
              </strong>
            </div>
            <div className="receipt-field">
              <span>Kode Referensi</span>
              <strong className="mono">{payment.referenceCode || '-'}</strong>
            </div>
            <div className="receipt-field">
              <span>Diverifikasi Oleh</span>
              <strong>{payment.verifiedBy || 'Menunggu pengecekan TU'}</strong>
            </div>
          </div>

          {payment.note && (
            <div className="receipt-note">
              <span>Catatan:</span> {payment.note}
            </div>
          )}

          <div className="receipt-total-box">
            <div>
              <span className="receipt-total-label">Total Diterima</span>
              <span className="receipt-total-sub">Uang sekolah langsung masuk ke kas resmi madrasah</span>
            </div>
            <div className="receipt-total-value">{formatRupiah(payment.amount)}</div>
          </div>

          <div className="receipt-footer">
            <div className="receipt-legal">
              Kuitansi ini diterbitkan secara otomatis dan sah sebagai bukti pembayaran resmi{' '}
              {settings.schoolName}.
            </div>
            <div className="receipt-signature">
              <span>Bendahara / Tata Usaha</span>
              <div className="receipt-stamp">{isVerified ? 'LUNAS' : 'PENDING'}</div>
              <strong>{settings.treasurerName}</strong>
            </div>
          </div>
        </div>

        <div className="modal-actions no-print">
          <button type="button" className="btn btn-secondary" onClick={handleCopySummary}>
            <Copy size={16} /> Salin Ringkasan WA
          </button>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={16} /> Cetak / Simpan PDF
          </button>
        </div>
      </div>
    </div>
  );
};
