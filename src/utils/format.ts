import type { Bill, FeeCategory, PaymentMethod, SchoolSettings } from '../types';

const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const MONTHS_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export const TODAY_ISO = '2026-12-30';

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rp${safe.toLocaleString('id-ID')}`;
}

export function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return ym;
  return `${MONTHS_ID[m - 1]} ${y}`;
}

export function formatMonthNameOnly(ym: string): string {
  const [, m] = ym.split('-').map(Number);
  if (!m || m < 1 || m > 12) return ym;
  return MONTHS_ID[m - 1];
}

export function formatMonthShort(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return ym;
  return `${MONTHS_SHORT_ID[m - 1]} ${y}`;
}

export function getNextMonth(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return '2027-01';
  if (m === 12) return `${y + 1}-01`;
  return `${y}-${String(m + 1).padStart(2, '0')}`;
}

export function formatDateShort(dateStr: string): string {
  if (!dateStr) return '-';
  const clean = dateStr.slice(0, 10);
  const [y, m, d] = clean.split('-').map(Number);
  if (!y || !m || !d || m < 1 || m > 12) return dateStr;
  return `${d} ${MONTHS_SHORT_ID[m - 1]} ${y}`;
}

export function formatDateDayMonth(dateStr: string): string {
  if (!dateStr) return '-';
  const clean = dateStr.slice(0, 10);
  const [, m, d] = clean.split('-').map(Number);
  if (!m || !d || m < 1 || m > 12) return dateStr;
  return `${d} ${MONTHS_SHORT_ID[m - 1]}`;
}

export function formatDateTime(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return formatDateShort(iso);
  const day = d.getDate();
  const mon = MONTHS_SHORT_ID[d.getMonth()];
  const year = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day} ${mon} ${year}, ${hh}.${mm}`;
}

export function isBillOverdue(bill: Bill, todayIso: string = TODAY_ISO): boolean {
  if (bill.status === 'paid' || bill.status === 'pending_verification') return false;
  return bill.dueDate < todayIso && bill.paidAmount < bill.amount;
}

export function getDaysOverdue(dueDate: string, todayIso: string = TODAY_ISO): number {
  const due = new Date(`${dueDate.slice(0, 10)}T00:00:00Z`).getTime();
  const today = new Date(`${todayIso.slice(0, 10)}T00:00:00Z`).getTime();
  if (Number.isNaN(due) || Number.isNaN(today) || today <= due) return 0;
  return Math.floor((today - due) / (1000 * 60 * 60 * 24));
}

export function categoryLabel(category: FeeCategory): string {
  switch (category) {
    case 'spp':
      return 'SPP Bulanan';
    case 'kegiatan':
      return 'Biaya Kegiatan';
    case 'buku':
      return 'Buku & LKS';
    case 'seragam':
      return 'Seragam';
    default:
      return 'Lainnya';
  }
}

export function paymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case 'qris':
      return 'QRIS Otomatis';
    case 'va':
      return 'Virtual Account';
    case 'transfer':
      return 'Transfer Bank';
    case 'tunai':
      return 'Tunai TU';
  }
}

export function buildVaNumber(prefix: string, nis: string): string {
  const cleanPrefix = (prefix || '88109').replace(/\D/g, '') || '88109';
  const cleanNis = (nis || '000000').replace(/\D/g, '').padStart(8, '0');
  return `${cleanPrefix}${cleanNis}`;
}

export function buildWhatsAppReminderText(bill: Bill, settings: SchoolSettings): string {
  const remaining = Math.max(0, bill.amount - bill.paidAmount);
  const vaNumber = buildVaNumber(settings.vaPrefix, bill.studentNis);
  return [
    `Assalamu'alaikum Wr. Wb. Bapak/Ibu ${bill.parentName},`,
    ``,
    `Menginformasikan tagihan sekolah ananda *${bill.studentName}* (Kelas ${bill.className}) di *${settings.schoolName}*:`,
    `• Tagihan: ${bill.feeName} (${formatMonthLabel(bill.periodMonth)})`,
    `• No. Tagihan: ${bill.billNumber}`,
    `• Sisa Tagihan: *${formatRupiah(remaining)}*`,
    `• Jatuh Tempo: ${formatDateShort(bill.dueDate)}`,
    ``,
    `Pembayaran dapat dilakukan melalui:`,
    `• QRIS ${settings.qrisMerchantName} (otomatis lunas)`,
    `• Virtual Account ${settings.vaBankName}: ${vaNumber}`,
    `• Transfer ${settings.bankName} ${settings.bankAccountNumber} a.n. ${settings.bankAccountHolder}`,
    `• Tunai di Loket TU (${settings.cashOfficeHours})`,
    ``,
    `Terima kasih atas perhatian Bapak/Ibu.`,
    `Wassalamu'alaikum Wr. Wb.`,
    `Bendahara TU — ${settings.schoolName}`,
  ].join('\n');
}

export function exportRowsToCsv(headers: string[], rows: (string | number)[][], filename: string): void {
  const escapeCell = (value: string | number) => {
    const str = String(value ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
