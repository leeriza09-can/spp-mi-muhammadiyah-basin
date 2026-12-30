import type { Bill, FeeType, Payment, SchoolSettings, Student } from '../types';

export interface SeedBundle {
  settings: SchoolSettings;
  students: Student[];
  feeTypes: FeeType[];
  bills: Bill[];
  payments: Payment[];
}

export function createSeedBundle(ownerId: string): SeedBundle {
  const now = '2026-12-30T08:00:00.000Z';

  const settings: SchoolSettings = {
    id: ownerId,
    ownerId,
    schoolName: 'MI Muhammadiyah Basin',
    schoolSubtitle: 'Sistem Administrasi SPP & Keuangan Madrasah',
    npsn: '60711942',
    address: 'Jl. Raya Basin No. 14, Desa Basin, Kec. Kebonarum, Kab. Klaten, Jawa Tengah',
    phone: '(0272) 324118',
    academicYear: '2026/2027',
    principalName: 'Hj. Siti Aminah, S.Pd.I., M.Pd.',
    treasurerName: 'Ustadzah Rahmawati, S.E.',
    logoDataUrl: '',
    autoIssueEnabled: true,
    issueDay: 1,
    dueDay: 10,
    reminderDaysBefore: 3,
    skippedMonthsCsv: '',
    qrisEnabled: true,
    qrisMerchantName: 'MI MUHAMMADIYAH BASIN',
    vaEnabled: true,
    vaBankName: 'BSI Virtual Account',
    vaPrefix: '88109',
    transferEnabled: true,
    bankName: 'Bank Syariah Indonesia (BSI)',
    bankAccountNumber: '7198-4402-15',
    bankAccountHolder: 'MI Muhammadiyah Basin',
    cashEnabled: true,
    cashOfficeHours: 'Senin–Sabtu, 07.30–13.30 WIB',
    seeded: true,
    createdAt: '2026-07-01T07:00:00.000Z',
    updatedAt: now,
  };

  const feeTypes: FeeType[] = [
    {
      id: `${ownerId}_ft_spp`,
      ownerId,
      name: 'SPP Bulanan MI',
      category: 'spp',
      amount: 150000,
      isRecurring: true,
      allowInstallment: false,
      maxInstallments: 1,
      targetGrade: 'all',
      active: true,
      description: 'Sumbangan Pembinaan Pendidikan rutin bulanan seluruh kelas 1–6',
      createdAt: '2026-07-01T07:00:00.000Z',
      updatedAt: now,
    },
    {
      id: `${ownerId}_ft_karya`,
      ownerId,
      name: 'Karyawisata & Outing Class',
      category: 'kegiatan',
      amount: 240000,
      isRecurring: false,
      allowInstallment: true,
      maxInstallments: 3,
      targetGrade: 'all',
      active: true,
      description: 'Kegiatan edukasi luar kelas semester genap, dapat diangsur hingga 3x cicilan',
      createdAt: '2026-07-01T07:00:00.000Z',
      updatedAt: now,
    },
    {
      id: `${ownerId}_ft_buku`,
      ownerId,
      name: 'Buku Paket & LKS Semester Genap',
      category: 'buku',
      amount: 185000,
      isRecurring: false,
      allowInstallment: true,
      maxInstallments: 2,
      targetGrade: 'all',
      active: true,
      description: 'Paket buku pelajaran Agama, Umum, dan LKS Kurikulum Merdeka',
      createdAt: '2026-07-01T07:00:00.000Z',
      updatedAt: now,
    },
    {
      id: `${ownerId}_ft_seragam`,
      ownerId,
      name: 'Seragam Batik Muhammadiyah & Olahraga',
      category: 'seragam',
      amount: 220000,
      isRecurring: false,
      allowInstallment: true,
      maxInstallments: 2,
      targetGrade: '1',
      active: true,
      description: 'Paket seragam identitas madrasah dan baju olahraga siswa',
      createdAt: '2026-07-01T07:00:00.000Z',
      updatedAt: now,
    },
    {
      id: `${ownerId}_ft_ekskul`,
      ownerId,
      name: 'Kegiatan Hizbul Wathan & Tapak Suci',
      category: 'kegiatan',
      amount: 50000,
      isRecurring: false,
      allowInstallment: false,
      maxInstallments: 1,
      targetGrade: 'all',
      active: true,
      description: 'Iuran atribut dan kegiatan kepanduan Hizbul Wathan serta Tapak Suci',
      createdAt: '2026-07-01T07:00:00.000Z',
      updatedAt: now,
    },
    {
      id: `${ownerId}_ft_sarpras`,
      ownerId,
      name: 'Infaq Pengembangan Sarana Madrasah',
      category: 'lainnya',
      amount: 300000,
      isRecurring: false,
      allowInstallment: true,
      maxInstallments: 3,
      targetGrade: 'all',
      active: true,
      description: 'Partisipasi peningkatan ruang belajar, perpustakaan, dan mushola madrasah',
      createdAt: '2026-07-01T07:00:00.000Z',
      updatedAt: now,
    },
  ];

  const rawStudents: Array<{
    key: string;
    nis: string;
    name: string;
    grade: number;
    className: string;
    parentName: string;
    parentPhone: string;
  }> = [
    { key: 's01', nis: '20260101', name: 'Ahmad Fauzan Pratama', grade: 1, className: '1A', parentName: 'Bpk. Agus Santoso', parentPhone: '0812-2701-4401' },
    { key: 's02', nis: '20260102', name: 'Aisyah Nur Rahmawati', grade: 1, className: '1A', parentName: 'Ibu Dwi Lestari', parentPhone: '0813-2905-1182' },
    { key: 's03', nis: '20260103', name: 'Muhammad Rafi Alfarizi', grade: 1, className: '1B', parentName: 'Bpk. Hendro Wijaya', parentPhone: '0856-4312-9011' },
    { key: 's04', nis: '20250201', name: 'Zahra Putri Salsabila', grade: 2, className: '2A', parentName: 'Ibu Nurul Hidayah', parentPhone: '0812-2845-7721' },
    { key: 's05', nis: '20250202', name: 'Bilal Ramadhan Nugroho', grade: 2, className: '2A', parentName: 'Bpk. Tri Nugroho', parentPhone: '0857-2930-5510' },
    { key: 's06', nis: '20250203', name: 'Khadijah Azzahra', grade: 2, className: '2B', parentName: 'Ibu Sri Wahyuni', parentPhone: '0813-9284-3319' },
    { key: 's07', nis: '20240301', name: 'Umar Faruq Hakim', grade: 3, className: '3A', parentName: 'Bpk. Lukman Hakim', parentPhone: '0812-2650-8832' },
    { key: 's08', nis: '20240302', name: 'Nabila Safitri Kusuma', grade: 3, className: '3A', parentName: 'Ibu Endang Kusuma', parentPhone: '0852-2981-4409' },
    { key: 's09', nis: '20240303', name: 'Hamzah Abdurrahman', grade: 3, className: '3B', parentName: 'Bpk. Slamet Riyadi', parentPhone: '0856-4022-1944' },
    { key: 's10', nis: '20230401', name: 'Fatimah Az-Zahra', grade: 4, className: '4A', parentName: 'Ibu Siti Khotijah', parentPhone: '0813-2877-6120' },
    { key: 's11', nis: '20230402', name: 'Dzaky Maulana Yusuf', grade: 4, className: '4A', parentName: 'Bpk. Eko Prasetyo', parentPhone: '0812-2944-5092' },
    { key: 's12', nis: '20230403', name: 'Hafsah Khairunnisa', grade: 4, className: '4B', parentName: 'Ibu Rina Marlina', parentPhone: '0857-4399-1208' },
    { key: 's13', nis: '20220501', name: 'Ibrahim Al-Ghifari', grade: 5, className: '5A', parentName: 'Bpk. Wahyu Utomo', parentPhone: '0812-2711-8450' },
    { key: 's14', nis: '20220502', name: 'Salma Aulia Rahma', grade: 5, className: '5A', parentName: 'Ibu Yuni Kartika', parentPhone: '0858-6820-9914' },
    { key: 's15', nis: '20220503', name: 'Zaidan Fathurrahman', grade: 5, className: '5B', parentName: 'Bpk. Bambang Supriyadi', parentPhone: '0813-9044-2731' },
    { key: 's16', nis: '20210601', name: 'Maryam Qonita Putri', grade: 6, className: '6A', parentName: 'Ibu Ratna Dewi', parentPhone: '0812-2890-3365' },
    { key: 's17', nis: '20210602', name: 'Rayyan Muhammad Zaki', grade: 6, className: '6A', parentName: 'Bpk. Ahmad Shodiq', parentPhone: '0856-4710-6629' },
    { key: 's18', nis: '20210603', name: 'Hana Luthfiyah Sari', grade: 6, className: '6B', parentName: 'Ibu Fitri Handayani', parentPhone: '0813-2601-9540' },
  ];

  const students: Student[] = rawStudents.map((s) => ({
    id: `${ownerId}_${s.key}`,
    ownerId,
    nis: s.nis,
    name: s.name,
    grade: s.grade,
    className: s.className,
    parentName: s.parentName,
    parentPhone: s.parentPhone,
    status: 'active',
    monthlySppOverride: 0,
    createdAt: '2026-07-10T07:00:00.000Z',
    updatedAt: now,
  }));

  const bills: Bill[] = [];
  const payments: Payment[] = [];

  let invSeq = 1;
  let kwtSeq = 1;

  const makeInv = (ym: string) => `INV-${ym.replace('-', '')}-${String(invSeq++).padStart(3, '0')}`;
  const makeKwt = (ym: string) => `KWT-${ym.replace('-', '')}-${String(kwtSeq++).padStart(3, '0')}`;

  // Historical months: Oktober 2026 & November 2026 (for rich monthly reports & realistic prior overdue)
  const historyMonths: Array<{ ym: string; due: string; unpaidIdx: number[] }> = [
    { ym: '2026-10', due: '2026-10-10', unpaidIdx: [] },
    { ym: '2026-11', due: '2026-11-10', unpaidIdx: [8, 14] }, // 2 students still owe Nov SPP
  ];

  const methodsCycle: Array<{ method: Payment['method']; detail: string }> = [
    { method: 'qris', detail: 'QRIS MI MUHAMMADIYAH BASIN' },
    { method: 'va', detail: 'BSI Virtual Account' },
    { method: 'transfer', detail: 'Transfer Bank BSI' },
    { method: 'tunai', detail: 'Tunai Loket TU' },
  ];

  historyMonths.forEach(({ ym, due, unpaidIdx }) => {
    students.forEach((st, idx) => {
      const isUnpaid = unpaidIdx.includes(idx);
      const billId = `${ownerId}_bill_${ym}_${st.nis}`;
      const billNumber = makeInv(ym);
      const amount = 150000;
      bills.push({
        id: billId,
        ownerId,
        billNumber,
        studentId: st.id,
        studentName: st.name,
        studentNis: st.nis,
        className: st.className,
        grade: st.grade,
        parentName: st.parentName,
        parentPhone: st.parentPhone,
        feeTypeId: `${ownerId}_ft_spp`,
        feeName: 'SPP Bulanan MI',
        category: 'spp',
        periodMonth: ym,
        dueDate: due,
        amount,
        paidAmount: isUnpaid ? 0 : amount,
        allowInstallment: false,
        installmentCount: 1,
        installmentPaid: isUnpaid ? 0 : 1,
        status: isUnpaid ? 'unpaid' : 'paid',
        lastReminderAt: isUnpaid ? '2026-12-20T08:30:00.000Z' : '',
        createdAt: `${ym}-01T01:00:00.000Z`,
        updatedAt: `${ym}-09T09:00:00.000Z`,
      });

      if (!isUnpaid) {
        const m = methodsCycle[(idx + (ym === '2026-10' ? 0 : 1)) % methodsCycle.length];
        const payDay = String(Math.min(9, 2 + (idx % 8))).padStart(2, '0');
        payments.push({
          id: `${ownerId}_pay_${ym}_${st.nis}`,
          ownerId,
          receiptNumber: makeKwt(ym),
          billId,
          billNumber,
          studentId: st.id,
          studentName: st.name,
          className: st.className,
          feeName: 'SPP Bulanan MI',
          periodMonth: ym,
          amount,
          method: m.method,
          status: 'verified',
          channelDetail: m.detail,
          referenceCode: `REF-${ym.replace('-', '')}-${st.nis.slice(-4)}`,
          note: m.method === 'qris' || m.method === 'va' ? 'Tercatat otomatis oleh sistem' : 'Diverifikasi TU MI Muhammadiyah Basin',
          paidAt: `${ym}-${payDay}T09:${String(10 + (idx % 45)).padStart(2, '0')}:00.000Z`,
          verifiedBy: m.method === 'qris' || m.method === 'va' ? 'Otomatis Sistem' : settings.treasurerName,
          createdAt: `${ym}-${payDay}T09:00:00.000Z`,
          updatedAt: `${ym}-${payDay}T09:00:00.000Z`,
        });
      }
    });
  });

  // Active month: Desember 2026 (2026-12)
  // 13 paid (including 3 paid today 2026-12-30!), 2 pending transfer verification, 3 unpaid overdue (due 2026-12-10)
  const pendingTransferIdx = new Set([5, 11]); // Khadijah (2B), Hafsah (4B) -> waiting TU check
  const unpaidDecIdx = new Set([2, 8, 14]); // Rafi (1B), Hamzah (3B), Zaidan (5B) -> unpaid & overdue
  const paidTodayIdx = new Set([0, 6, 15]); // Ahmad Fauzan (1A), Umar Faruq (3A), Maryam (6A) -> paid today 2026-12-30

  students.forEach((st, idx) => {
    const billId = `${ownerId}_bill_2026-12_${st.nis}`;
    const billNumber = makeInv('2026-12');
    const amount = 150000;
    const isPending = pendingTransferIdx.has(idx);
    const isUnpaid = unpaidDecIdx.has(idx);
    const isPaid = !isPending && !isUnpaid;

    bills.push({
      id: billId,
      ownerId,
      billNumber,
      studentId: st.id,
      studentName: st.name,
      studentNis: st.nis,
      className: st.className,
      grade: st.grade,
      parentName: st.parentName,
      parentPhone: st.parentPhone,
      feeTypeId: `${ownerId}_ft_spp`,
      feeName: 'SPP Bulanan MI',
      category: 'spp',
      periodMonth: '2026-12',
      dueDate: '2026-12-10',
      amount,
      paidAmount: isPaid ? amount : 0,
      allowInstallment: false,
      installmentCount: 1,
      installmentPaid: isPaid ? 1 : 0,
      status: isPending ? 'pending_verification' : isUnpaid ? 'unpaid' : 'paid',
      lastReminderAt: isUnpaid ? '2026-12-26T07:15:00.000Z' : '',
      createdAt: '2026-12-01T01:00:00.000Z',
      updatedAt: now,
    });

    if (isPaid) {
      const m = paidTodayIdx.has(idx)
        ? idx === 0
          ? { method: 'qris' as const, detail: 'QRIS MI MUHAMMADIYAH BASIN' }
          : idx === 6
            ? { method: 'va' as const, detail: 'BSI Virtual Account' }
            : { method: 'tunai' as const, detail: 'Tunai Loket TU' }
        : methodsCycle[idx % methodsCycle.length];
      const paidAt = paidTodayIdx.has(idx)
        ? `2026-12-30T0${idx === 0 ? '8' : idx === 6 ? '9' : '7'}:${idx === 0 ? '24' : idx === 6 ? '12' : '48'}:00.000Z`
        : `2026-12-${String(2 + (idx % 8)).padStart(2, '0')}T08:${String(15 + idx).padStart(2, '0')}:00.000Z`;

      payments.push({
        id: `${ownerId}_pay_2026-12_${st.nis}`,
        ownerId,
        receiptNumber: makeKwt('2026-12'),
        billId,
        billNumber,
        studentId: st.id,
        studentName: st.name,
        className: st.className,
        feeName: 'SPP Bulanan MI',
        periodMonth: '2026-12',
        amount,
        method: m.method,
        status: 'verified',
        channelDetail: m.detail,
        referenceCode: `REF-202612-${st.nis.slice(-4)}`,
        note:
          m.method === 'qris' || m.method === 'va'
            ? 'Pembayaran online lunas otomatis'
            : 'Diterima & dicatat oleh Bendahara TU',
        paidAt,
        verifiedBy: m.method === 'qris' || m.method === 'va' ? 'Otomatis Sistem' : settings.treasurerName,
        createdAt: paidAt,
        updatedAt: paidAt,
      });
    } else if (isPending) {
      payments.push({
        id: `${ownerId}_pay_pending_2026-12_${st.nis}`,
        ownerId,
        receiptNumber: makeKwt('2026-12'),
        billId,
        billNumber,
        studentId: st.id,
        studentName: st.name,
        className: st.className,
        feeName: 'SPP Bulanan MI',
        periodMonth: '2026-12',
        amount,
        method: 'transfer',
        status: 'pending',
        channelDetail: idx === 5 ? 'Transfer BRI a.n. Sri Wahyuni' : 'Transfer BSI Mobile a.n. Rina Marlina',
        referenceCode: idx === 5 ? 'TRF-BRI-998120' : 'TRF-BSI-442918',
        note:
          idx === 5
            ? 'Bukti transfer diunggah orang tua via Portal Orang Tua · menunggu verifikasi TU'
            : 'Transfer dari BSI Mobile Rp150.000 · mohon terbitkan kuitansi',
        paidAt: idx === 5 ? '2026-12-30T07:55:00.000Z' : '2026-12-29T16:40:00.000Z',
        verifiedBy: '',
        createdAt: idx === 5 ? '2026-12-30T07:55:00.000Z' : '2026-12-29T16:40:00.000Z',
        updatedAt: now,
      });
    }
  });

  // Activity & Installment Bills (Biaya Kegiatan & Cicilan — Karyawisata & Buku Paket)
  const activityCases: Array<{
    studentIdx: number;
    feeTypeId: string;
    feeName: string;
    category: Bill['category'];
    amount: number;
    paidAmount: number;
    installmentCount: number;
    installmentPaid: number;
    dueDate: string;
    status: Bill['status'];
  }> = [
    {
      studentIdx: 0,
      feeTypeId: `${ownerId}_ft_karya`,
      feeName: 'Karyawisata & Outing Class',
      category: 'kegiatan',
      amount: 240000,
      paidAmount: 160000,
      installmentCount: 3,
      installmentPaid: 2,
      dueDate: '2027-01-20',
      status: 'partial',
    },
    {
      studentIdx: 3,
      feeTypeId: `${ownerId}_ft_karya`,
      feeName: 'Karyawisata & Outing Class',
      category: 'kegiatan',
      amount: 240000,
      paidAmount: 80000,
      installmentCount: 3,
      installmentPaid: 1,
      dueDate: '2027-01-20',
      status: 'partial',
    },
    {
      studentIdx: 9,
      feeTypeId: `${ownerId}_ft_karya`,
      feeName: 'Karyawisata & Outing Class',
      category: 'kegiatan',
      amount: 240000,
      paidAmount: 240000,
      installmentCount: 3,
      installmentPaid: 3,
      dueDate: '2027-01-20',
      status: 'paid',
    },
    {
      studentIdx: 12,
      feeTypeId: `${ownerId}_ft_buku`,
      feeName: 'Buku Paket & LKS Semester Genap',
      category: 'buku',
      amount: 185000,
      paidAmount: 0,
      installmentCount: 2,
      installmentPaid: 0,
      dueDate: '2026-12-20',
      status: 'unpaid',
    },
    {
      studentIdx: 16,
      feeTypeId: `${ownerId}_ft_buku`,
      feeName: 'Buku Paket & LKS Semester Genap',
      category: 'buku',
      amount: 185000,
      paidAmount: 95000,
      installmentCount: 2,
      installmentPaid: 1,
      dueDate: '2027-01-15',
      status: 'partial',
    },
  ];

  activityCases.forEach((ac, i) => {
    const st = students[ac.studentIdx];
    const billId = `${ownerId}_bill_act_${i + 1}`;
    const billNumber = makeInv('2026-12');
    bills.push({
      id: billId,
      ownerId,
      billNumber,
      studentId: st.id,
      studentName: st.name,
      studentNis: st.nis,
      className: st.className,
      grade: st.grade,
      parentName: st.parentName,
      parentPhone: st.parentPhone,
      feeTypeId: ac.feeTypeId,
      feeName: ac.feeName,
      category: ac.category,
      periodMonth: '2026-12',
      dueDate: ac.dueDate,
      amount: ac.amount,
      paidAmount: ac.paidAmount,
      allowInstallment: true,
      installmentCount: ac.installmentCount,
      installmentPaid: ac.installmentPaid,
      status: ac.status,
      lastReminderAt: '',
      createdAt: '2026-12-03T02:00:00.000Z',
      updatedAt: now,
    });

    if (ac.paidAmount > 0) {
      payments.push({
        id: `${ownerId}_pay_act_${i + 1}`,
        ownerId,
        receiptNumber: makeKwt('2026-12'),
        billId,
        billNumber,
        studentId: st.id,
        studentName: st.name,
        className: st.className,
        feeName: ac.feeName,
        periodMonth: '2026-12',
        amount: ac.paidAmount,
        method: i % 2 === 0 ? 'qris' : 'va',
        status: 'verified',
        channelDetail: i % 2 === 0 ? 'QRIS MI MUHAMMADIYAH BASIN' : 'BSI Virtual Account',
        referenceCode: `ACT-202612-0${i + 1}`,
        note:
          ac.status === 'paid'
            ? 'Pelunasan biaya kegiatan'
            : `Cicilan ke-${ac.installmentPaid} dari ${ac.installmentCount}`,
        paidAt: i === 0 ? '2026-12-30T08:40:00.000Z' : `2026-12-${14 + i}T10:15:00.000Z`,
        verifiedBy: 'Otomatis Sistem',
        createdAt: `2026-12-${14 + i}T10:15:00.000Z`,
        updatedAt: now,
      });
    }
  });

  return { settings, students, feeTypes, bills, payments };
}
