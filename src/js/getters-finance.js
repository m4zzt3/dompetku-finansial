// Active Wallet Finance, Budget, History & Category Getters
const financeGetters = {
  // ================= GETTERS FINANSIAL (DOMPET AKTIF) =================
  get totalNetWorth() {
    return this.accounts
      .filter(a => String(a.IsActive).toUpperCase() === 'TRUE')
      .reduce((sum, a) => sum + (Number(a.SaldoSekarang) || 0), 0);
  },

  get selectedPeriodLabel() {
    if (this.isAllPeriod) {
      return 'Semua Waktu';
    }
    return `${this.monthNames[this.selectedMonth]} ${this.selectedYear}`;
  },

  get isCurrentMonthSelected() {
    const now = new Date();
    return !this.isAllPeriod && this.selectedMonth === now.getMonth() && this.selectedYear === now.getFullYear();
  },

  get periodHistoryCount() {
    let list = this.unifiedHistory;
    if (!this.isAllPeriod) {
      list = list.filter(item => this.isItemInSelectedPeriod(item.tanggal));
    }
    return list.length;
  },

  get periodTransferCount() {
    let list = this.transfers;
    if (!this.isAllPeriod) {
      list = list.filter(tr => this.isItemInSelectedPeriod(tr.Tanggal));
    }
    return list.length;
  },

  get currentMonthExpenses() {
    return this.transactions
      .filter(t => t.TipeTransaksi === 'PENGELUARAN' && this.isItemInSelectedPeriod(t.Tanggal))
      .reduce((sum, t) => sum + (Number(t.Nominal) || 0), 0);
  },

  get currentMonthIncome() {
    return this.transactions
      .filter(t => t.TipeTransaksi === 'PEMASUKAN' && this.isItemInSelectedPeriod(t.Tanggal))
      .reduce((sum, t) => sum + (Number(t.Nominal) || 0), 0);
  },

  get netCashflow() {
    return this.currentMonthIncome - this.currentMonthExpenses;
  },

  get totalMonthlyBudget() {
    return this.categories
      .filter(c => c.Tipe === 'PENGELUARAN' && String(c.IsActive).toUpperCase() === 'TRUE')
      .reduce((sum, c) => sum + (Number(c.BudgetBulanan) || 0), 0);
  },

  get remainingMonthlyBudget() {
    return this.totalMonthlyBudget - this.currentMonthExpenses;
  },

  get totalBudgetPercent() {
    if (this.totalMonthlyBudget <= 0) return 0;
    return Math.round((this.currentMonthExpenses / this.totalMonthlyBudget) * 100);
  },

  get totalTransferVolume() {
    return this.transfers.reduce((sum, tr) => sum + (Number(tr.Nominal) || 0), 0);
  },

  // Unified Timeline Transaksi & Transfer
  get unifiedHistory() {
    const list = [];

    this.transactions.forEach(t => {
      const acc = this.accounts.find(a => a.AccountID === t.AccountID);
      const cat = this.categories.find(c => c.CategoryID === t.CategoryID);
      list.push({
        id: t.TransactionID,
        itemType: 'TRANSACTION',
        tipe: t.TipeTransaksi,
        tanggal: this.formatDateDisplay(t.Tanggal),
        nominal: Number(t.Nominal) || 0,
        deskripsi: t.Deskripsi,
        accountName: acc ? acc.NamaAkun : 'Akun Tidak Dikenal',
        accountIcon: acc ? acc.Ikon : 'fa-wallet',
        accountColor: acc ? acc.Warna : '#64748b',
        categoryName: cat ? cat.NamaKategori : (t.TipeTransaksi === 'PEMASUKAN' ? 'Pemasukan' : 'Pengeluaran'),
        categoryIcon: cat ? cat.Ikon : (t.TipeTransaksi === 'PEMASUKAN' ? 'fa-arrow-down' : 'fa-arrow-up'),
        categoryColor: cat ? cat.Warna : '#10b981',
        kasirUsername: t.KasirUsername || 'superadmin',
        raw: t
      });
    });

    this.transfers.forEach(tr => {
      const fromAcc = this.accounts.find(a => a.AccountID === tr.FromAccountID);
      const toAcc = this.accounts.find(a => a.AccountID === tr.ToAccountID);
      list.push({
        id: tr.TransferID,
        itemType: 'TRANSFER',
        tipe: 'PINDAH_DANA',
        tanggal: this.formatDateDisplay(tr.Tanggal),
        nominal: Number(tr.Nominal) || 0,
        biayaAdmin: Number(tr.BiayaAdmin) || 0,
        deskripsi: tr.Catatan || 'Pindah Dana',
        accountName: `${fromAcc ? fromAcc.NamaAkun : '?'} → ${toAcc ? toAcc.NamaAkun : '?'}`,
        fromAccountName: fromAcc ? fromAcc.NamaAkun : 'Akun Asal',
        toAccountName: toAcc ? toAcc.NamaAkun : 'Akun Tujuan',
        accountIcon: 'fa-right-left',
        accountColor: '#0284c7',
        categoryName: 'Pindah Dana',
        categoryIcon: 'fa-arrows-rotate',
        categoryColor: '#0284c7',
        kasirUsername: tr.KasirUsername || 'superadmin',
        raw: tr
      });
    });

    return list.sort((a, b) => {
      const rawDateA = a.raw && a.raw.Tanggal ? this.parseDateString(a.raw.Tanggal) : this.parseDateString(a.tanggal);
      const rawDateB = b.raw && b.raw.Tanggal ? this.parseDateString(b.raw.Tanggal) : this.parseDateString(b.tanggal);
      const diff = rawDateB - rawDateA;
      if (diff !== 0) return diff;
      return String(b.id || '').localeCompare(String(a.id || ''));
    });
  },

  get filteredHistory() {
    let result = this.unifiedHistory;

    if (!this.isAllPeriod) {
      result = result.filter(item => this.isItemInSelectedPeriod(item.tanggal));
    }

    if (this.filterType) {
      result = result.filter(item => item.tipe === this.filterType);
    }

    if (this.filterAccount) {
      result = result.filter(item => {
        if (item.itemType === 'TRANSACTION') {
          return item.raw.AccountID === this.filterAccount;
        }
        if (item.itemType === 'TRANSFER') {
          return item.raw.FromAccountID === this.filterAccount || item.raw.ToAccountID === this.filterAccount;
        }
        return true;
      });
    }

    if (this.filterCategory) {
      result = result.filter(item => item.itemType === 'TRANSACTION' && item.raw.CategoryID === this.filterCategory);
    }

    if (this.searchQuery && this.searchQuery.trim() !== '') {
      const q = this.searchQuery.toLowerCase();
      result = result.filter(item => 
        item.deskripsi.toLowerCase().includes(q) ||
        item.accountName.toLowerCase().includes(q) ||
        item.categoryName.toLowerCase().includes(q) ||
        (item.kasirUsername && item.kasirUsername.toLowerCase().includes(q))
      );
    }

    return result;
  },

  get categoryBreakdown() {
    const expenses = this.transactions.filter(t => 
      t.TipeTransaksi === 'PENGELUARAN' && this.isItemInSelectedPeriod(t.Tanggal)
    );
    const catMap = {};

    expenses.forEach(t => {
      const catId = t.CategoryID || 'OTHER';
      catMap[catId] = (catMap[catId] || 0) + Number(t.Nominal);
    });

    return this.categories
      .filter(c => c.Tipe === 'PENGELUARAN')
      .map(c => {
        const spent = catMap[c.CategoryID] || 0;
        const budget = Number(c.BudgetBulanan) || 0;
        const percent = budget > 0 ? Math.min(Math.round((spent / budget) * 100), 100) : 0;
        const isOver = budget > 0 && spent > budget;
        return {
          ...c,
          spent,
          budget,
          percent,
          isOver
        };
      })
      .sort((a, b) => b.spent - a.spent);
  },

  get filteredCategories() {
    if (!this.categoryFilterType || this.categoryFilterType === 'ALL') {
      return this.categories;
    }
    return this.categories.filter(c => c.Tipe === this.categoryFilterType);
  }
};
