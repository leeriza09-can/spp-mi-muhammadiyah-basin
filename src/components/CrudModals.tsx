import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { FeeCategory, FeeType, Student } from '../types';
import { formatRupiah } from '../utils/format';

/* ======================== STUDENT MODAL ======================== */
interface StudentModalProps {
  initial?: Student | null;
  busy: boolean;
  onClose: () => void;
  onSave: (data: {
    id?: string;
    nis: string;
    name: string;
    grade: number;
    className: string;
    parentName: string;
    parentPhone: string;
    status: 'active' | 'inactive';
    monthlySppOverride: number;
  }) => Promise<void>;
}

export const StudentModal: React.FC<StudentModalProps> = ({ initial, busy, onClose, onSave }) => {
  const [nis, setNis] = useState(initial?.nis || '');
  const [name, setName] = useState(initial?.name || '');
  const [grade, setGrade] = useState(initial?.grade || 1);
  const [className, setClassName] = useState(initial?.className || '1A');
  const [parentName, setParentName] = useState(initial?.parentName || '');
  const [parentPhone, setParentPhone] = useState(initial?.parentPhone || '');
  const [status, setStatus] = useState<'active' | 'inactive'>(initial?.status || 'active');
  const [override, setOverride] = useState(String(initial?.monthlySppOverride || 0));

  const handleGradeChange = (newGrade: number) => {
    setGrade(newGrade);
    if (!initial) {
      setClassName(`${newGrade}A`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({
      id: initial?.id,
      nis: nis.trim(),
      name: name.trim(),
      grade,
      className: className.trim() || `${grade}A`,
      parentName: parentName.trim(),
      parentPhone: parentPhone.trim(),
      status,
      monthlySppOverride: Math.max(0, Number(override) || 0),
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="student-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="student-modal-title">{initial ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="modal-body">
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="st-nis">NIS Siswa</label>
              <input
                id="st-nis"
                type="text"
                maxLength={24}
                required
                value={nis}
                onChange={(e) => setNis(e.target.value)}
                placeholder="Contoh: 20260119"
              />
            </div>
            <div className="form-group">
              <label htmlFor="st-status">Status Siswa</label>
              <select
                id="st-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}
              >
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif / Lulus</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="st-name">Nama Lengkap Siswa</label>
            <input
              id="st-name"
              type="text"
              maxLength={100}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Muhammad Hasan Al-Banna"
            />
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="st-grade">Tingkat Kelas (MI 1–6)</label>
              <select
                id="st-grade"
                value={grade}
                onChange={(e) => handleGradeChange(Number(e.target.value))}
              >
                {[1, 2, 3, 4, 5, 6].map((g) => (
                  <option key={g} value={g}>
                    Kelas {g}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="st-class">Rombel / Nama Kelas</label>
              <input
                id="st-class"
                type="text"
                maxLength={16}
                required
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="Contoh: 1A, 4B"
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="st-parent">Nama Orang Tua / Wali</label>
              <input
                id="st-parent"
                type="text"
                maxLength={100}
                required
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                placeholder="Contoh: Bpk. Ahmad Fauzi"
              />
            </div>
            <div className="form-group">
              <label htmlFor="st-phone">No. WhatsApp Orang Tua</label>
              <input
                id="st-phone"
                type="text"
                maxLength={24}
                required
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                placeholder="Contoh: 0812-2700-1234"
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="st-spp-override">
              Tarif SPP Khusus / Beasiswa (Rp — isi 0 untuk tarif standar)
            </label>
            <input
              id="st-spp-override"
              type="number"
              min={0}
              step={5000}
              value={override}
              onChange={(e) => setOverride(e.target.value)}
            />
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Menyimpan...' : initial ? 'Simpan Perubahan' : 'Simpan Data Siswa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ======================== FEE TYPE MODAL ======================== */
interface FeeTypeModalProps {
  initial?: FeeType | null;
  busy: boolean;
  onClose: () => void;
  onSave: (data: {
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
  }) => Promise<void>;
}

export const FeeTypeModal: React.FC<FeeTypeModalProps> = ({ initial, busy, onClose, onSave }) => {
  const [name, setName] = useState(initial?.name || '');
  const [category, setCategory] = useState<FeeCategory>(initial?.category || 'kegiatan');
  const [amount, setAmount] = useState(String(initial?.amount || 150000));
  const [isRecurring, setIsRecurring] = useState(initial?.isRecurring ?? false);
  const [allowInstallment, setAllowInstallment] = useState(initial?.allowInstallment ?? false);
  const [maxInstallments, setMaxInstallments] = useState(String(initial?.maxInstallments || 2));
  const [targetGrade, setTargetGrade] = useState(initial?.targetGrade || 'all');
  const [active, setActive] = useState(initial?.active ?? true);
  const [description, setDescription] = useState(initial?.description || '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({
      id: initial?.id,
      name: name.trim(),
      category,
      amount: Math.max(1000, Number(amount) || 1000),
      isRecurring,
      allowInstallment,
      maxInstallments: allowInstallment ? Math.max(2, Math.min(12, Number(maxInstallments) || 2)) : 1,
      targetGrade,
      active,
      description: description.trim(),
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="fee-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="fee-modal-title">
            {initial ? 'Edit Jenis & Tarif Tagihan' : 'Tambah Jenis Tagihan Baru'}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="modal-body">
          <div className="form-group">
            <label htmlFor="ft-name">Nama Tagihan</label>
            <input
              id="ft-name"
              type="text"
              maxLength={100}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Karyawisata Kelas 4–6"
            />
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="ft-cat">Kategori</label>
              <select
                id="ft-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as FeeCategory)}
              >
                <option value="spp">SPP Bulanan</option>
                <option value="kegiatan">Biaya Kegiatan</option>
                <option value="buku">Buku &amp; LKS</option>
                <option value="seragam">Seragam</option>
                <option value="lainnya">Lainnya</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="ft-amount">Tarif Nominal (Rp)</label>
              <input
                id="ft-amount"
                type="number"
                min={1000}
                step={5000}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="ft-grade">Target Kelas</label>
              <select
                id="ft-grade"
                value={targetGrade}
                onChange={(e) => setTargetGrade(e.target.value)}
              >
                <option value="all">Semua Kelas (1–6)</option>
                {[1, 2, 3, 4, 5, 6].map((g) => (
                  <option key={g} value={String(g)}>
                    Khusus Kelas {g}
                  </option>
                ))}
              </select>
            </div>
            {allowInstallment && (
              <div className="form-group">
                <label htmlFor="ft-max-inst">Maksimal Cicilan (Kali)</label>
                <input
                  id="ft-max-inst"
                  type="number"
                  min={2}
                  max={12}
                  value={maxInstallments}
                  onChange={(e) => setMaxInstallments(e.target.value)}
                />
              </div>
            )}
          </div>

          <div className="checkbox-stack">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
              />
              <span>Tagihan rutin terbit setiap bulan</span>
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={allowInstallment}
                onChange={(e) => setAllowInstallment(e.target.checked)}
              />
              <span>Izinkan pembayaran dengan cicilan</span>
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              <span>Tarif aktif digunakan</span>
            </label>
          </div>

          <div className="form-group">
            <label htmlFor="ft-desc">Keterangan</label>
            <input
              id="ft-desc"
              type="text"
              maxLength={220}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Deskripsi singkat untuk orang tua"
            />
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Menyimpan...' : 'Simpan Jenis Tagihan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ======================== CREATE BILL MODAL ======================== */
interface CreateBillModalProps {
  students: Student[];
  feeTypes: FeeType[];
  defaultMonth: string;
  defaultDueDay: number;
  busy: boolean;
  onClose: () => void;
  onCreate: (payload: {
    targetStudents: Student[];
    feeType: FeeType;
    periodMonth: string;
    dueDate: string;
    customAmount: number;
    allowInstallment: boolean;
    installmentCount: number;
  }) => Promise<void>;
}

export const CreateBillModal: React.FC<CreateBillModalProps> = ({
  students,
  feeTypes,
  defaultMonth,
  defaultDueDay,
  busy,
  onClose,
  onCreate,
}) => {
  const activeStudents = useMemo(() => students.filter((s) => s.status === 'active'), [students]);
  const activeFeeTypes = useMemo(() => feeTypes.filter((f) => f.active), [feeTypes]);
  const defaultFee = activeFeeTypes[0] || feeTypes[0];

  const [scope, setScope] = useState<'single' | 'grade' | 'all'>('single');
  const [studentId, setStudentId] = useState(activeStudents[0]?.id || '');
  const [gradeTarget, setGradeTarget] = useState('1');
  const [feeTypeId, setFeeTypeId] = useState(defaultFee?.id || '');
  const [periodMonth, setPeriodMonth] = useState(defaultMonth);
  const [dueDate, setDueDate] = useState(
    `${defaultMonth}-${String(Math.min(28, Math.max(1, defaultDueDay))).padStart(2, '0')}`
  );
  const [customAmount, setCustomAmount] = useState(String(defaultFee?.amount || 150000));
  const [allowInstallment, setAllowInstallment] = useState(defaultFee?.allowInstallment ?? false);
  const [installmentCount, setInstallmentCount] = useState(String(defaultFee?.maxInstallments || 2));

  const selectedFee = feeTypes.find((f) => f.id === feeTypeId) || defaultFee;

  const targetStudents = useMemo(() => {
    if (scope === 'all') return activeStudents;
    if (scope === 'grade') return activeStudents.filter((s) => String(s.grade) === gradeTarget);
    const single = activeStudents.find((s) => s.id === studentId);
    return single ? [single] : [];
  }, [scope, activeStudents, gradeTarget, studentId]);

  const handleFeeSelect = (id: string) => {
    setFeeTypeId(id);
    const ft = feeTypes.find((f) => f.id === id);
    if (ft) {
      setCustomAmount(String(ft.amount));
      setAllowInstallment(ft.allowInstallment);
      setInstallmentCount(String(Math.max(2, ft.maxInstallments || 2)));
    }
  };

  const parsedAmount = Math.max(1000, Number(customAmount) || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFee || targetStudents.length === 0) return;
    await onCreate({
      targetStudents,
      feeType: selectedFee,
      periodMonth,
      dueDate,
      customAmount: parsedAmount,
      allowInstallment,
      installmentCount: allowInstallment ? Math.max(2, Math.min(12, Number(installmentCount) || 2)) : 1,
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="bill-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="bill-modal-title">Buat Tagihan SPP / Biaya Kegiatan</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <div className="form-group">
            <label htmlFor="cb-fee">Jenis Tagihan</label>
            <select
              id="cb-fee"
              value={feeTypeId}
              onChange={(e) => handleFeeSelect(e.target.value)}
            >
              {activeFeeTypes.map((ft) => (
                <option key={ft.id} value={ft.id}>
                  {ft.name} — {formatRupiah(ft.amount)}
                  {ft.allowInstallment ? ` (bisa cicil ${ft.maxInstallments}x)` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Penerima Tagihan</label>
            <div className="segmented-3">
              <button
                type="button"
                className={scope === 'single' ? 'active' : ''}
                onClick={() => setScope('single')}
              >
                Per Siswa
              </button>
              <button
                type="button"
                className={scope === 'grade' ? 'active' : ''}
                onClick={() => setScope('grade')}
              >
                Per Tingkat Kelas
              </button>
              <button
                type="button"
                className={scope === 'all' ? 'active' : ''}
                onClick={() => setScope('all')}
              >
                Semua Siswa ({activeStudents.length})
              </button>
            </div>
          </div>

          {scope === 'single' && (
            <div className="form-group">
              <label htmlFor="cb-student">Pilih Siswa</label>
              <select
                id="cb-student"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
              >
                {activeStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — Kelas {s.className} (NIS {s.nis})
                  </option>
                ))}
              </select>
            </div>
          )}

          {scope === 'grade' && (
            <div className="form-group">
              <label htmlFor="cb-grade">Pilih Tingkat Kelas</label>
              <select
                id="cb-grade"
                value={gradeTarget}
                onChange={(e) => setGradeTarget(e.target.value)}
              >
                {[1, 2, 3, 4, 5, 6].map((g) => (
                  <option key={g} value={String(g)}>
                    Kelas {g} ({activeStudents.filter((s) => s.grade === g).length} siswa)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="cb-month">Periode Bulan</label>
              <input
                id="cb-month"
                type="month"
                required
                value={periodMonth}
                onChange={(e) => setPeriodMonth(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="cb-due">Tanggal Jatuh Tempo</label>
              <input
                id="cb-due"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="cb-amt">Nominal per Siswa (Rp)</label>
              <input
                id="cb-amt"
                type="number"
                min={1000}
                step={5000}
                required
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
              />
            </div>
            {allowInstallment && (
              <div className="form-group">
                <label htmlFor="cb-inst">Jumlah Cicilan</label>
                <input
                  id="cb-inst"
                  type="number"
                  min={2}
                  max={12}
                  value={installmentCount}
                  onChange={(e) => setInstallmentCount(e.target.value)}
                />
              </div>
            )}
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={allowInstallment}
              onChange={(e) => setAllowInstallment(e.target.checked)}
            />
            <span>Tagihan dapat dibayar dengan cicilan</span>
          </label>

          <div className="summary-callout">
            Akan menerbitkan <strong>{targetStudents.length} tagihan</strong> dengan estimasi total{' '}
            <strong>{formatRupiah(targetStudents.length * parsedAmount)}</strong>.
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
              Batal
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={busy || targetStudents.length === 0}
            >
              {busy ? 'Menerbitkan...' : `Terbitkan ${targetStudents.length} Tagihan`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
