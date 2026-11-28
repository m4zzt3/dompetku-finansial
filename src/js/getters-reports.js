// Financial, Operational, Profit-Sharing & Print Report Getters
const reportGetters = {
  // ================= GETTERS LAPORAN KEUANGAN =================
  get reportAccessibleWallets() {
    if (this.isSuperAdmin) {
      return this.wallets;
    }
    return this.userAccessibleWallets;
  },

  get reportEffectiveWalletId() {
    if (this.reportWalletId === 'CURRENT') return this.activeWalletId;
    if (!this.isSuperAdmin) {
      if (this.reportWalletId === 'ALL' || !this.canAccessWallet(this.reportWalletId)) {
        return this.activeWalletId;
      }
    }
    return this.reportWalletId;
  },

  get reportWalletName() {
    const effId = this.reportEffectiveWalletId;
    if (effId === 'ALL' && this.isSuperAdmin) {
      return 'Konsolidasi Seluruh Dompet (*)';
    }
    const found = this.wallets.find(w => w.WalletID === effId);
    return found?.NamaDompet || this.activeWallet?.NamaDompet || 'Dompet Aktif';
  },

  get reportPeriodLabel() {
    if (this.reportPeriodType === 'month') {
      return `${this.monthNames[this.reportSelectedMonth]} ${this.reportSelectedYear}`;
    }
    if (this.reportPeriodType === 'year') {
      return `Tahun ${this.reportSelectedYear} (1 Tahun Penuh)`;
    }
    return 'Seluruh Periode';
  },

  get reportFilteredTransactions() {
    let list = this.allTransactions;

    const wId = this.reportEffectiveWalletId;
    if (wId !== 'ALL') {
      list = list.filter(t => (t.WalletID || 'WLT-1') === wId);
    }

    if (this.reportPeriodType === 'month') {
      list = list.filter(t => {
        const d = this.parseDateString(t.Tanggal);
        return !isNaN(d.getTime()) && d.getMonth() === this.reportSelectedMonth && d.getFullYear() === this.reportSelectedYear;
      });
    } else if (this.reportPeriodType === 'year') {
      list = list.filter(t => {
        const d = this.parseDateString(t.Tanggal);
        return !isNaN(d.getTime()) && d.getFullYear() === this.reportSelectedYear;
      });
    }

    if (this.reportSearchQuery && this.reportSearchQuery.trim() !== '') {
      const q = this.reportSearchQuery.toLowerCase();
      list = list.filter(t => 
        (t.Deskripsi && t.Deskripsi.toLowerCase().includes(q)) ||
        (t.KasirUsername && t.KasirUsername.toLowerCase().includes(q))
      );
    }

    return list.sort((a, b) => this.parseDateString(b.Tanggal) - this.parseDateString(a.Tanggal));
  },

  get reportFilteredTransfers() {
    let list = this.allTransfers;

    const wId = this.reportEffectiveWalletId;
    if (wId !== 'ALL') {
      list = list.filter(tr => (tr.WalletID || 'WLT-1') === wId);
    }

    if (this.reportPeriodType === 'month') {
      list = list.filter(tr => {
        const d = this.parseDateString(tr.Tanggal);
        return !isNaN(d.getTime()) && d.getMonth() === this.reportSelectedMonth && d.getFullYear() === this.reportSelectedYear;
      });
    } else if (this.reportPeriodType === 'year') {
      list = list.filter(tr => {
        const d = this.parseDateString(tr.Tanggal);
        return !isNaN(d.getTime()) && d.getFullYear() === this.reportSelectedYear;
      });
    }

    return list.sort((a, b) => this.parseDateString(b.Tanggal) - this.parseDateString(a.Tanggal));
  },

  get reportAccounts() {
    const wId = this.reportEffectiveWalletId;
    if (wId !== 'ALL') {
      return this.allAccounts.filter(a => (a.WalletID || 'WLT-1') === wId && String(a.IsActive).toUpperCase() === 'TRUE');
    }
    return this.allAccounts.filter(a => String(a.IsActive).toUpperCase() === 'TRUE');
  },

  get reportTotalIncome() {
    return this.reportFilteredTransactions
      .filter(t => t.TipeTransaksi === 'PEMASUKAN')
      .reduce((sum, t) => sum + (Number(t.Nominal) || 0), 0);
  },

  get reportTotalExpense() {
    return this.reportFilteredTransactions
      .filter(t => t.TipeTransaksi === 'PENGELUARAN')
      .reduce((sum, t) => sum + (Number(t.Nominal) || 0), 0);
  },

  get reportNetSurplus() {
    return this.reportTotalIncome - this.reportTotalExpense;
  },

  // ===== CATATAN LABA BULANAN & KALKULASI OPERASIONAL =====
  get reportMonthlyProfitRecord() {
    const wId = this.reportEffectiveWalletId;
    if (this.reportPeriodType === 'month') {
      return this.monthlyProfits.find(p => 
        (wId === 'ALL' || p.walletId === wId || p.walletId === '*') &&
        p.month === this.reportSelectedMonth &&
        p.year === this.reportSelectedYear
      ) || null;
    }
    return null;
  },

  get reportTotalMonthlyProfitInput() {
    const wId = this.reportEffectiveWalletId;
    if (this.reportPeriodType === 'month') {
      const rec = this.reportMonthlyProfitRecord;
      return rec ? Number(rec.nominal) || 0 : 0;
    } else if (this.reportPeriodType === 'year') {
      return this.monthlyProfits
        .filter(p => (wId === 'ALL' || p.walletId === wId || p.walletId === '*') && p.year === this.reportSelectedYear)
        .reduce((sum, p) => sum + (Number(p.nominal) || 0), 0);
    } else {
      return this.monthlyProfits
        .filter(p => wId === 'ALL' || p.walletId === wId || p.walletId === '*')
        .reduce((sum, p) => sum + (Number(p.nominal) || 0), 0);
    }
  },

  get hasReportMonthlyProfit() {
    return this.reportTotalMonthlyProfitInput > 0;
  },

  // ===== PENGATURAN KATEGORI LAPORAN OPERASIONAL =====
  // Kategori pengeluaran yang tersedia untuk dompet yang sedang dilihat
  get reportAvailableExpenseCategories() {
    const wId = this.reportEffectiveWalletId;
    return this.allCategories.filter(c => 
      c.Tipe === 'PENGELUARAN' && 
      String(c.IsActive).toUpperCase() === 'TRUE' &&
      (wId === 'ALL' || c.WalletID === '*' || c.WalletID === wId)
    );
  },

  // Kategori standar yang direkomendasikan untuk beban operasional murni (Operasional, Gaji, Admin Bank, Sewa, Listrik)
  get defaultOperationalCategoryIds() {
    const keywords = ['operasional', 'gaji', 'admin', 'sewa', 'listrik', 'kantor', 'toko'];
    const matched = this.reportAvailableExpenseCategories.filter(cat => {
      const name = (cat.NamaKategori || '').toLowerCase();
      return keywords.some(k => name.includes(k));
    });
    if (matched.length > 0) {
      return matched.map(c => c.CategoryID);
    }
    return this.reportAvailableExpenseCategories.map(c => c.CategoryID);
  },

  // Kategori pengeluaran efektif yang dipilih pengguna untuk laporan operasional (mengecualikan Bagi Hasil)
  get effectiveReportOperationalCategoryIds() {
    const availableCats = this.reportAvailableExpenseCategories;
    const availableIds = availableCats.map(c => c.CategoryID);
    let selected = [];
    if (Array.isArray(this.reportSelectedCategoryIds) && this.reportSelectedCategoryIds.length > 0) {
      selected = this.reportSelectedCategoryIds.filter(id => {
        if (!availableIds.includes(id)) return false;
        const cat = this.allCategories.find(c => c.CategoryID === id);
        const name = (cat?.NamaKategori || '').toLowerCase();
        return !name.includes('bagi hasil') && !name.includes('dividen') && !name.includes('profit sharing');
      });
    }
    if (selected.length === 0) {
      selected = this.defaultOperationalCategoryIds.filter(id => {
        const cat = this.allCategories.find(c => c.CategoryID === id);
        const name = (cat?.NamaKategori || '').toLowerCase();
        return !name.includes('bagi hasil') && !name.includes('dividen') && !name.includes('profit sharing');
      });
    }

    // Pastikan kategori operasional baku (Operasional & Admin Bank) selalu otomatis tercantum memotong laba
    const sysOpsCats = availableCats.filter(c => {
      const n = (c.NamaKategori || '').toLowerCase();
      return (n === 'operasional' || n === 'admin bank' || n.includes('admin')) &&
             !n.includes('bagi hasil') && !n.includes('dividen') && !n.includes('profit sharing');
    });
    sysOpsCats.forEach(sc => {
      if (!selected.includes(sc.CategoryID)) {
        selected.push(sc.CategoryID);
      }
    });

    return selected;
  },

  // Transaksi pengeluaran yang secara spesifik merupakan Bagi Hasil / Dividen
  get reportExpenseBagiHasilTransactions() {
    const keywords = ['bagi hasil', 'dividen', 'profit sharing'];
    return this.reportFilteredTransactions.filter(t => {
      if (t.TipeTransaksi !== 'PENGELUARAN') return false;
      const cat = this.allCategories.find(c => c.CategoryID === t.CategoryID);
      const catName = (cat?.NamaKategori || '').toLowerCase();
      const desc = (t.Deskripsi || '').toLowerCase();
      return keywords.some(k => catName.includes(k) || desc.includes(k));
    });
  },

  // Total nominal pengeluaran bagi hasil dari riwayat transaksi
  get reportExpenseBagiHasilNominal() {
    return this.reportExpenseBagiHasilTransactions.reduce((sum, t) => sum + (Number(t.Nominal) || 0), 0);
  },

  // Status apakah nominal bagi hasil ditarik otomatis dari riwayat transaksi
  get isReportProfitSharingFromHistory() {
    const key = this.reportProfitSharingKey;
    const cfg = this.profitSharingConfig;
    if (cfg?.modeByPeriod && cfg.modeByPeriod[key] === 'manual') {
      return false;
    }
    return this.reportExpenseBagiHasilNominal > 0;
  },

  // Total pengeluaran KHUSUS dari kategori terpilih yang memotong laba
  // Mengecualikan transaksi bagi hasil agar tidak terpotong dua kali di Laba Bersih
  get reportOperationalTotalExpense() {
    const selectedCatIds = this.effectiveReportOperationalCategoryIds;
    const bagiHasilTxIds = this.reportExpenseBagiHasilTransactions.map(t => t.TransactionID);
    return this.reportFilteredTransactions
      .filter(t => t.TipeTransaksi === 'PENGELUARAN' && selectedCatIds.includes(t.CategoryID) && !bagiHasilTxIds.includes(t.TransactionID))
      .reduce((sum, t) => sum + (Number(t.Nominal) || 0), 0);
  },

  // Transaksi pengeluaran khusus dari kategori terpilih (murni operasional)
  get reportOperationalExpenseTransactions() {
    const selectedCatIds = this.effectiveReportOperationalCategoryIds;
    const bagiHasilTxIds = this.reportExpenseBagiHasilTransactions.map(t => t.TransactionID);
    return this.reportFilteredTransactions.filter(t => 
      t.TipeTransaksi === 'PENGELUARAN' && selectedCatIds.includes(t.CategoryID) && !bagiHasilTxIds.includes(t.TransactionID)
    );
  },

  // Transaksi pengeluaran khusus dari kategori terpilih dengan filter pencarian
  get reportOperationalFilteredTransactions() {
    let list = this.reportOperationalExpenseTransactions;
    if (this.reportSearchQuery && this.reportSearchQuery.trim() !== '') {
      const q = this.reportSearchQuery.toLowerCase();
      list = list.filter(t => 
        (t.Deskripsi && t.Deskripsi.toLowerCase().includes(q)) ||
        (t.KasirUsername && t.KasirUsername.toLowerCase().includes(q))
      );
    }
    return list;
  },

  // Laba Bersih Operasional = Laba (Diinput / Pemasukan) - Total Beban Kategori Terpilih
  get reportOperationalNetProfit() {
    const baseProfit = this.hasReportMonthlyProfit ? this.reportTotalMonthlyProfitInput : this.reportTotalIncome;
    return baseProfit - this.reportOperationalTotalExpense;
  },

  // Rasio Beban Kategori Terpilih terhadap Laba Masuk
  get reportOperationalExpenseRatio() {
    const base = this.hasReportMonthlyProfit ? this.reportTotalMonthlyProfitInput : this.reportTotalIncome;
    if (base <= 0) return this.reportOperationalTotalExpense > 0 ? 100 : 0;
    return Math.min(Math.round((this.reportOperationalTotalExpense / base) * 100), 100);
  },

  // Margin Laba Bersih Operasional
  get reportOperationalMargin() {
    const base = this.hasReportMonthlyProfit ? this.reportTotalMonthlyProfitInput : this.reportTotalIncome;
    if (base <= 0) return 0;
    return Math.round((this.reportOperationalNetProfit / base) * 100);
  },

  // ===== KALKULASI PENGGUNAAN LABA & BAGI HASIL =====
  get reportProfitSharingKey() {
    const wId = this.reportEffectiveWalletId;
    if (this.reportPeriodType === 'month') {
      return `${wId}_${this.reportSelectedYear}_${this.reportSelectedMonth}`;
    } else if (this.reportPeriodType === 'year') {
      return `${wId}_${this.reportSelectedYear}_ALL`;
    }
    return `${wId}_ALL_ALL`;
  },

  get reportProfitSharingNominal() {
    const cfg = this.profitSharingConfig;
    const key = this.reportProfitSharingKey;

    // 1. Jika mode manual dipilih secara eksplisit untuk periode ini
    if (cfg?.modeByPeriod && cfg.modeByPeriod[key] === 'manual') {
      return Number(cfg.periodNominals?.[key]) || 0;
    }

    // 2. Prioritas utama: Langsung ambil otomatis dari riwayat transaksi pengeluaran
    const expenseFromHistory = this.reportExpenseBagiHasilNominal;
    if (expenseFromHistory > 0) {
      return expenseFromHistory;
    }

    // 3. Jika belum ada transaksi di riwayat, gunakan setelan manual tersimpan untuk periode ini
    if (cfg?.periodNominals && cfg.periodNominals[key] !== undefined && cfg.periodNominals[key] !== null && cfg.periodNominals[key] !== '') {
      return Number(cfg.periodNominals[key]) || 0;
    }

    // 4. Fallback default
    return Number(cfg?.defaultNominal) || 0;
  },

  // Biaya Lain-Lain ditiadakan di Laporan Operasional (murni kategori terpilih)
  get reportProfitSharingOtherExpenses() {
    return 0;
  },

  // Total Sisa Laba = LABA BERSIH - Laba Bagi Hasil
  get reportRemainingProfit() {
    return this.reportOperationalNetProfit - this.reportProfitSharingNominal;
  },

  // Rincian Pembagian Laba per Pihak (% & Nominal Rp)
  get reportProfitSharingDistribution() {
    const total = this.reportProfitSharingNominal;
    const shares = (this.profitSharingConfig?.shares && this.profitSharingConfig.shares.length > 0)
      ? this.profitSharingConfig.shares
      : [
          { id: 'share-1', name: 'Pihak 1 (Pengelola)', percent: 60 },
          { id: 'share-2', name: 'Pihak 2 (Investor)', percent: 40 }
        ];

    return shares.map((s, idx) => {
      const pct = Number(s.percent) || 0;
      const nominal = Math.round((pct / 100) * total);
      return {
        no: idx + 1,
        id: s.id || `share-${idx}`,
        name: s.name || `Pihak ${idx + 1}`,
        percent: pct,
        nominal: nominal
      };
    });
  },

  get reportProfitSharingTotalPercent() {
    return (this.profitSharingConfig?.shares || []).reduce((sum, s) => sum + (Number(s.percent) || 0), 0);
  },

  // Nama file PDF dinamis sesuai Dompet, Jenis Laporan, dan Periode Bulan/Tahun
  get reportPdfFileName() {
    const type = this.reportType === 'operasional' ? 'Laporan_Operasional' : 'Laporan_Keuangan';
    const wName = (this.reportWalletName || 'Dompet')
      .replace(/\s+/g, '_')
      .replace(/[^a-zA-Z0-9_\-]/g, '');
    const pLabel = (this.reportPeriodLabel || '')
      .replace(/\s+/g, '_')
      .replace(/[^a-zA-Z0-9_\-]/g, '');
    return `${type}_${wName}_${pLabel}`;
  },

  // Rincian Breakdown Beban Kategori Terpilih (Murni Beban Operasional, Bukan Bagi Hasil)
  get reportOperationalCategoryBreakdown() {
    const selectedCatIds = this.effectiveReportOperationalCategoryIds;
    const bagiHasilTxIds = new Set(this.reportExpenseBagiHasilTransactions.map(t => t.TransactionID));
    const catsMap = {};
    const totalExp = this.reportOperationalTotalExpense;

    // Inisialisasi seluruh kategori yang dipilih agar tampil di rincian laporan
    selectedCatIds.forEach(id => {
      const cat = this.allCategories.find(c => c.CategoryID === id);
      const catName = (cat?.NamaKategori || '').toLowerCase();
      if (catName.includes('bagi hasil') || catName.includes('dividen') || catName.includes('profit sharing')) return;
      catsMap[id] = {
        categoryId: id,
        nama: cat ? cat.NamaKategori : id,
        tipe: 'PENGELUARAN',
        warna: cat ? cat.Warna : '#64748b',
        ikon: cat ? cat.Ikon : 'fa-receipt',
        total: 0,
        count: 0
      };
    });

    this.reportFilteredTransactions
      .filter(t => t.TipeTransaksi === 'PENGELUARAN' && selectedCatIds.includes(t.CategoryID) && !bagiHasilTxIds.has(t.TransactionID))
      .forEach(t => {
        const catId = t.CategoryID || 'UNKNOWN';
        const cat = this.allCategories.find(c => c.CategoryID === catId);
        const catName = (cat?.NamaKategori || '').toLowerCase();
        if (catName.includes('bagi hasil') || catName.includes('dividen') || catName.includes('profit sharing')) return;
        if (!catsMap[catId]) {
          catsMap[catId] = {
            categoryId: catId,
            nama: cat ? cat.NamaKategori : 'Pengeluaran Terpilih',
            tipe: 'PENGELUARAN',
            warna: cat ? cat.Warna : '#64748b',
            ikon: cat ? cat.Ikon : 'fa-receipt',
            total: 0,
            count: 0
          };
        }
        catsMap[catId].total += Number(t.Nominal) || 0;
        catsMap[catId].count += 1;
      });

    return Object.values(catsMap)
      .map(c => ({
        ...c,
        percent: totalExp > 0 ? Math.round((c.total / totalExp) * 100) : 0
      }))
      .filter(c => c.count > 0 || c.total > 0)
      .sort((a, b) => {
        if (b.total !== a.total) return b.total - a.total;
        return a.nama.localeCompare(b.nama);
      });
  },

  // Getters pembantu untuk lembar cetak & pratinjau dokumen resmi
  get printCategoryBreakdown() {
    if (this.reportType === 'operasional') {
      return this.reportOperationalCategoryBreakdown;
    }
    return this.reportCategoryBreakdown;
  },

  get printTransactions() {
    if (this.reportType === 'operasional') {
      return this.reportOperationalFilteredTransactions;
    }
    return this.reportFilteredTransactions;
  },

  get printTotalExpense() {
    if (this.reportType === 'operasional') {
      return this.reportOperationalTotalExpense;
    }
    return this.reportTotalExpense;
  },

  get reportTotalTransfers() {
    return this.reportFilteredTransfers
      .reduce((sum, tr) => sum + (Number(tr.Nominal) || 0), 0);
  },

  get reportTotalBalance() {
    return this.reportAccounts
      .reduce((sum, a) => sum + (Number(a.SaldoSekarang) || 0), 0);
  },

  get reportExpenseRatio() {
    if (this.reportTotalIncome <= 0) return this.reportTotalExpense > 0 ? 100 : 0;
    return Math.min(Math.round((this.reportTotalExpense / this.reportTotalIncome) * 100), 100);
  },

  get reportOperatingMargin() {
    if (this.reportTotalIncome <= 0) return 0;
    return Math.round((this.reportNetSurplus / this.reportTotalIncome) * 100);
  },

  get reportCategoryBreakdown() {
    const catsMap = {};
    const totalExp = this.reportTotalExpense;
    const totalInc = this.reportTotalIncome;

    this.reportFilteredTransactions.forEach(t => {
      const cat = this.allCategories.find(c => c.CategoryID === t.CategoryID);
      const catId = t.CategoryID || 'UNKNOWN';
      const catName = cat ? cat.NamaKategori : (t.TipeTransaksi === 'PEMASUKAN' ? 'Pemasukan Lain' : 'Pengeluaran Lain');
      const catType = t.TipeTransaksi;
      const catColor = cat ? cat.Warna : '#64748b';
      const catIcon = cat ? cat.Ikon : (catType === 'PEMASUKAN' ? 'fa-arrow-down' : 'fa-arrow-up');

      if (!catsMap[catId]) {
        catsMap[catId] = {
          categoryId: catId,
          nama: catName,
          tipe: catType,
          warna: catColor,
          ikon: catIcon,
          total: 0,
          count: 0
        };
      }
      catsMap[catId].total += Number(t.Nominal) || 0;
      catsMap[catId].count += 1;
    });

    const list = Object.values(catsMap);
    list.forEach(item => {
      const base = item.tipe === 'PENGELUARAN' ? totalExp : totalInc;
      item.percent = base > 0 ? Math.round((item.total / base) * 100) : 0;
    });

    return list.sort((a, b) => b.total - a.total);
  },

  get reportAccountBreakdown() {
    return this.reportAccounts.map(acc => {
      const accTxns = this.reportFilteredTransactions.filter(t => t.AccountID === acc.AccountID);
      const inFlow = accTxns.filter(t => t.TipeTransaksi === 'PEMASUKAN').reduce((s, t) => s + (Number(t.Nominal) || 0), 0);
      const outFlow = accTxns.filter(t => t.TipeTransaksi === 'PENGELUARAN').reduce((s, t) => s + (Number(t.Nominal) || 0), 0);
      
      const trIn = this.reportFilteredTransfers.filter(tr => tr.ToAccountID === acc.AccountID).reduce((s, tr) => s + (Number(tr.Nominal) || 0), 0);
      const trOut = this.reportFilteredTransfers.filter(tr => tr.FromAccountID === acc.AccountID).reduce((s, tr) => s + (Number(tr.TotalKeluar || tr.Nominal) || 0), 0);

      const totalMasuk = inFlow + trIn;
      const totalKeluar = outFlow + trOut;

      return {
        accountId: acc.AccountID,
        namaAkun: acc.NamaAkun,
        tipeAkun: acc.TipeAkun,
        ikon: acc.Ikon,
        warna: acc.Warna,
        saldoSekarang: Number(acc.SaldoSekarang) || 0,
        totalMasuk: totalMasuk,
        totalKeluar: totalKeluar,
        netFlow: totalMasuk - totalKeluar
      };
    });
  }
};
