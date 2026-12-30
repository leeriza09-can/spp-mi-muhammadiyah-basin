export type FeeCategory = 'spp' | 'kegiatan' | 'buku' | 'seragam' | 'lainnya';
export type BillStatus = 'unpaid' | 'partial' | 'pending_verification' | 'paid';
export type PaymentMethod = 'qris' | 'va' | 'transfer' | 'tunai';
export type PaymentStatus = 'verified' | 'pending' | 'rejected';
export type StudentStatus = 'active' | 'inactive';

export type MainNavView = 'billing' | 'cash_payment' | 'students' | 'parent_portal' | 'principal';
export type BillingSubTab = 'tagihan' | 'pembayaran' | 'tunggakan' | 'jenis_tarif' | 'aturan_bayar' | 'laporan';

export interface SchoolSettings {
  id: string;
  ownerId: string;
  schoolName: string;
  schoolSubtitle: string;
  npsn: string;
  address: string;
  phone: string;
  academicYear: string;
  principalName: string;
  treasurerName: string;
  logoDataUrl: string;
  autoIssueEnabled: boolean;
  issueDay: number;
  dueDay: number;
  reminderDaysBefore: number;
  skippedMonthsCsv: string;
  qrisEnabled: boolean;
  qrisMerchantName: string;
  vaEnabled: boolean;
  vaBankName: string;
  vaPrefix: string;
  transferEnabled: boolean;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  cashEnabled: boolean;
  cashOfficeHours: string;
  seeded: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Student {
  id: string;
  ownerId: string;
  nis: string;
  name: string;
  grade: number;
  className: string;
  parentName: string;
  parentPhone: string;
  status: StudentStatus;
  monthlySppOverride: number;
  createdAt: string;
  updatedAt: string;
}

export interface FeeType {
  id: string;
  ownerId: string;
  name: string;
  category: FeeCategory;
  amount: number;
  isRecurring: boolean;
  allowInstallment: boolean;
  maxInstallments: number;
  targetGrade: string;
  active: boolean;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface Bill {
  id: string;
  ownerId: string;
  billNumber: string;
  studentId: string;
  studentName: string;
  studentNis: string;
  className: string;
  grade: number;
  parentName: string;
  parentPhone: string;
  feeTypeId: string;
  feeName: string;
  category: FeeCategory;
  periodMonth: string;
  dueDate: string;
  amount: number;
  paidAmount: number;
  allowInstallment: boolean;
  installmentCount: number;
  installmentPaid: number;
  status: BillStatus;
  lastReminderAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  ownerId: string;
  receiptNumber: string;
  billId: string;
  billNumber: string;
  studentId: string;
  studentName: string;
  className: string;
  feeName: string;
  periodMonth: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  channelDetail: string;
  referenceCode: string;
  note: string;
  paidAt: string;
  verifiedBy: string;
  createdAt: string;
  updatedAt: string;
}
