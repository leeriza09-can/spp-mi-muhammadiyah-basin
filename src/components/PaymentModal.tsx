import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Building2,
  CheckCircle2,
  Copy,
  CreditCard,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { Bill, PaymentMethod, SchoolSettings } from '../types';
import { buildVaNumber, formatMonthLabel, formatRupiah } from '../utils/format';

interface PaymentModalProps {
  bill: Bill;
  settings: SchoolSettings;
  mode: 'parent' | 'tu';
  busy: boolean;
  onClose: () => void;
  onCopySuccess: (msg: string) => void;
  onSubmit: (payload: {
    bill: Bill;
    amount: number;
    method: PaymentMethod;
    channelDetail: string;
    referenceCode: string;
    note: string;
    autoVerify: boolean;
  }) => Promise<void>;
}

const QR_MATRIX = [
  '11111110101101111111',
  '10000010010001000001',
  '10111010110101011101',
  '10111010001001011101',
  '10111010101101011101',
  '10000010010001000001',
  '11111110101011111111',
  '00000000110100000000',
  '10110111001011010110',
  '01001001110100101001',
  '11010110101110011101',
  '00101001010001100010',
  '00000000101101011011',
  '11111110010010100100',
  '10000010111001011010',
  '10111010001110100101',
  '10111010110001011100',
  '10111010011010100011',
  '10000010100101110101',
  '11111110011010001010',
];

export const PaymentModal: React.FC<PaymentModalProps> = ({
  bill,
  settings,
  mode,
  busy,
  onClose,
  onCopySuccess,
  onSubmit,
}) => {
  const remaining = Math.max(0, bill.amount - bill.paidAmount);
  const suggestedInstallment = useMemo(() => {
    if (!bill.allowInstallment || bill.installmentCount <= 1) return remaining;
    const stepsLeft = Math.max(1, bill.installmentCount - bill.installmentPaid);
    return Math.min(remaining, Math.ceil(remaining / stepsLeft));
  }, [bill, remaining]);

  const availableMethods = useMemo<PaymentMethod[]>(() => {
    const list: PaymentMethod[] = [];
    if (mode === 'tu') {
      if (settings.cashEnabled) list.push('tunai');
      if (settings.transferEnabled) list.push('transfer');
      if (settings.qrisEnabled) list.push('qris');
      if (settings.vaEnabled) list.push('va');
    } else {
      if (settings.qrisEnabled) list.push('qris');
      if (settings.vaEnabled) list.push('va');
      if (settings.transferEnabled) list.push('transfer');
    }
    return list.length > 0 ? list : ['qris', 'va', 'transfer', 'tunai'];
  }, [mode, settings]);

  const [method, setMethod] = useState<PaymentMethod>(availableMethods[0]);
  const [amountInput, setAmountInput] = useState<string>(String(suggestedInstallment));
  const [senderInfo, setSenderInfo] = useState<string>(bill.parentName);
  const [referenceCode, setReferenceCode] = useState<string>(
    `REF-${bill.periodMonth.replace('-', '')}-${String(Math.floor(1000 + Math.random() * 9000))}`
  );
  const [note, setNote] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  const vaNumber = buildVaNumber(settings.vaPrefix, bill.studentNis);

  const parsedAmount = Number(amountInput.replace(/[^\d]/g, '')) || 0;

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onCopySuccess(`${label} berhasil disalin.`);
    } catch {
      onCopySuccess(`${label}: ${text}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (parsedAmount <= 0) {
      setFormError('Nominal pembayaran harus lebih dari Rp0.');
      return;
    }
    if (parsedAmount > remaining) {
      setFormError(`Nominal melebihi sisa tagihan (${formatRupiah(remaining)}).`);
      return;
    }
    if (!bill.allowInstallment && parsedAmount < remaining) {
      setFormError('Tagihan ini tidak mengizinkan cicilan. Mohon bayar sesuai nominal sisa.');
      return;
    }

    const autoVerify =
      method === 'qris' || method === 'va' || method === 'tunai' || mode === 'tu';

    const channelDetail =
      method === 'qris'
        ? `QRIS ${settings.qrisMerchantName}`
        : method === 'va'
          ? `${settings.vaBankName} (${vaNumber})`
          : method === 'transfer'
            ? `Transfer ${settings.bankName} a.n. ${senderInfo.trim() || bill.parentName}`
            : `Tunai Loket TU (${settings.treasurerName})`;

    const computedNote =
      note.trim() ||
      (method === 'qris'
        ? 'Pembayaran QRIS otomatis lunas'
        : method === 'va'
          ? 'Pembayaran Virtual Account otomatis lunas'
          : method === 'transfer' && !autoVerify
            ? 'Bukti transfer dikirim orang tua · menunggu pengecekan TU'
            : 'Diterima dan dicatat oleh Tata Usaha');

    await onSubmit({
      bill,
      amount: parsedAmount,
      method,
      channelDetail,
      referenceCode: referenceCode.trim() || `PAY-${Date.now().toString().slice(-6)}`,
      note: computedNote,
      autoVerify,
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="pay-modal-title">
      <div className="modal-card modal-payment">
        <div className="modal-header">
          <div>
            <h2 id="pay-modal-title">
              {mode === 'tu' ? 'Catat Pembayaran Siswa' : 'Bayar Tagihan Sekolah'}
            </h2>
            <p className="modal-sub">
              {bill.studentName} · Kelas {bill.className} · {bill.feeName} (
              {formatMonthLabel(bill.periodMonth)})
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <div className="pay-bill-strip">
            <div>
              <span>Sisa Tagihan ({bill.billNumber})</span>
              <strong>{formatRupiah(remaining)}</strong>
            </div>
            {bill.allowInstallment && (
              <div className="pay-installment-tag">
                Cicilan {bill.installmentPaid}/{bill.installmentCount}
              </div>
            )}
          </div>

          <div className="form-group">
            <label>Pilih Metode Pembayaran</label>
            <div className="method-grid">
              {availableMethods.includes('qris') && (
                <button
                  type="button"
                  className={`method-tile ${method === 'qris' ? 'active' : ''}`}
                  onClick={() => setMethod('qris')}
                >
                  <QrCode size={18} />
                  <span>QRIS</span>
                  <small>Lunas otomatis</small>
                </button>
              )}
              {availableMethods.includes('va') && (
                <button
                  type="button"
                  className={`method-tile ${method === 'va' ? 'active' : ''}`}
                  onClick={() => setMethod('va')}
                >
                  <CreditCard size={18} />
                  <span>Virtual Account</span>
                  <small>Lunas otomatis</small>
                </button>
              )}
              {availableMethods.includes('transfer') && (
                <button
                  type="button"
                  className={`method-tile ${method === 'transfer' ? 'active' : ''}`}
                  onClick={() => setMethod('transfer')}
                >
                  <Building2 size={18} />
                  <span>Transfer Bank</span>
                  <small>{mode === 'tu' ? 'Catat TU' : 'Dicek TU'}</small>
                </button>
              )}
              {availableMethods.includes('tunai') && (
                <button
                  type="button"
                  className={`method-tile ${method === 'tunai' ? 'active' : ''}`}
                  onClick={() => setMethod('tunai')}
                >
                  <Banknote size={18} />
                  <span>Tunai TU</span>
                  <small>Loket sekolah</small>
                </button>
              )}
            </div>
          </div>

          {bill.allowInstallment ? (
            <div className="form-group">
              <label htmlFor="pay-amount">Nominal Pembayaran / Cicilan (Rp)</label>
              <div className="quick-amount-row">
                <button
                  type="button"
                  className={`chip-btn ${parsedAmount === suggestedInstallment ? 'active' : ''}`}
                  onClick={() => setAmountInput(String(suggestedInstallment))}
                >
                  Cicilan ({formatRupiah(suggestedInstallment)})
                </button>
                {suggestedInstallment < remaining && (
                  <button
                    type="button"
                    className={`chip-btn ${parsedAmount === remaining ? 'active' : ''}`}
                    onClick={() => setAmountInput(String(remaining))}
                  >
                    Lunasi Semua ({formatRupiah(remaining)})
                  </button>
                )}
              </div>
              <input
                id="pay-amount"
                type="number"
                min={1000}
                max={remaining}
                step={1000}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                required
              />
            </div>
          ) : (
            <div className="form-group">
              <label>Nominal Tagihan Penuh</label>
              <div className="readonly-amount">{formatRupiah(remaining)}</div>
            </div>
          )}

          {method === 'qris' && (
            <div className="channel-box qris-box">
              <div className="qris-code-wrap" aria-hidden="true">
                <div className="qris-badge">QRIS · {settings.qrisMerchantName}</div>
                <svg viewBox="0 0 20 20" width="128" height="128" className="qris-svg">
                  {QR_MATRIX.map((row, r) =>
                    row
                      .split('')
                      .map((cell, c) =>
                        cell === '1' ? (
                          <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#1e1b4b" />
                        ) : null
                      )
                  )}
                </svg>
              </div>
              <div className="channel-info">
                <strong>Scan QRIS dari Mobile Banking / e-Wallet</strong>
                <p>
                  Nominal <strong>{formatRupiah(parsedAmount)}</strong> langsung masuk ke rekening{' '}
                  <strong>{settings.schoolName}</strong>. Status tagihan otomatis{' '}
                  <strong>LUNAS</strong> dan kuitansi langsung tersedia.
                </p>
                <div className="trust-pill">
                  <ShieldCheck size={14} /> Uang sekolah langsung milik sekolah · tanpa cek manual
                </div>
              </div>
            </div>
          )}

          {method === 'va' && (
            <div className="channel-box">
              <div className="channel-info">
                <strong>{settings.vaBankName}</strong>
                <div className="va-number-row">
                  <code className="va-code">{vaNumber}</code>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleCopy(vaNumber, 'Nomor Virtual Account')}
                  >
                    <Copy size={14} /> Salin
                  </button>
                </div>
                <p>
                  Atas nama <strong>{bill.studentName} — {settings.schoolName}</strong>. Pembayaran
                  melalui Virtual Account langsung tercatat lunas secara otomatis.
                </p>
              </div>
            </div>
          )}

          {method === 'transfer' && (
            <div className="channel-box">
              <div className="channel-info">
                <strong>Rekening Resmi {settings.schoolName}</strong>
                <div className="va-number-row">
                  <code className="va-code">
                    {settings.bankName} · {settings.bankAccountNumber}
                  </code>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleCopy(settings.bankAccountNumber, 'Nomor Rekening Sekolah')}
                  >
                    <Copy size={14} /> Salin
                  </button>
                </div>
                <p>a.n. {settings.bankAccountHolder}</p>
                <div className="form-row-2" style={{ marginTop: 10 }}>
                  <div className="form-group">
                    <label htmlFor="sender-name">Nama Pengirim / Rekening Asal</label>
                    <input
                      id="sender-name"
                      type="text"
                      maxLength={80}
                      value={senderInfo}
                      onChange={(e) => setSenderInfo(e.target.value)}
                      placeholder="Contoh: Ibu Sri Wahyuni (BRI)"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="ref-code">No. Referensi / Bukti Transfer</label>
                    <input
                      id="ref-code"
                      type="text"
                      maxLength={48}
                      value={referenceCode}
                      onChange={(e) => setReferenceCode(e.target.value)}
                      placeholder="Nomor resi / referensi transfer"
                      required
                    />
                  </div>
                </div>
                {mode === 'parent' && (
                  <small className="helper-note">
                    Bukti transfer akan masuk ke antrean verifikasi TU. Kuitansi resmi terbit
                    segera setelah Bendahara menyetujui.
                  </small>
                )}
              </div>
            </div>
          )}

          {method === 'tunai' && (
            <div className="channel-box">
              <div className="channel-info">
                <strong>Pencatatan Tunai Loket TU</strong>
                <p>
                  Diterima oleh <strong>{settings.treasurerName}</strong> ({settings.cashOfficeHours}
                  ). Langsung tercatat lunas di buku kas dan menerbitkan kuitansi otomatis.
                </p>
              </div>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="pay-note">Catatan (Opsional)</label>
            <input
              id="pay-note"
              type="text"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Bayar tunai di ruang TU / Cicilan ke-2 Karyawisata"
            />
          </div>

          {formError && (
            <div className="alert-banner alert-error" role="alert">
              {formError}
            </div>
          )}

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <CheckCircle2 size={16} />
              {busy
                ? 'Memproses...'
                : method === 'transfer' && mode === 'parent'
                  ? 'Kirim Bukti Transfer ke TU'
                  : mode === 'tu'
                    ? 'Simpan & Terbitkan Kuitansi'
                    : `Konfirmasi Bayar ${formatRupiah(parsedAmount)}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
