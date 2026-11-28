// Batch Items, Form Resets, Modal Openers, Budget & Account Deletion
const modalFormActions = {
  addTxnItem() {
    const nextId = this.txnItems && this.txnItems.length > 0 ? Math.max(...this.txnItems.map(i => i.id)) + 1 : 1;
    const defaultCat = this.categories.find(c => c.Tipe === this.txnForm.TipeTransaksi)?.CategoryID || '';
    this.txnItems.push({
      id: nextId,
      Nominal: '',
      CategoryID: defaultCat,
      Deskripsi: ''
    });
  },

  removeTxnItem(index) {
    if (this.txnItems && this.txnItems.length > 1) {
      this.txnItems.splice(index, 1);
    }
  },

  setTxnType(type) {
    this.txnForm.TipeTransaksi = type;
    const defaultCat = this.categories.find(c => c.Tipe === type)?.CategoryID || '';
    this.txnForm.CategoryID = defaultCat;
    if (this.txnItems) {
      this.txnItems.forEach(item => {
        const cat = this.categories.find(c => c.CategoryID === item.CategoryID);
        if (!cat || cat.Tipe !== type) {
          item.CategoryID = defaultCat;
        }
      });
    }
  },

  addQuickNominal(item, amount) {
    item.Nominal = (Number(item.Nominal) || 0) + amount;
  },

  // Reset Form Helpers
  resetTxnForm() {
    this.isTxnTypeFixed = false;
    const now = new Date();
    const defaultCat = this.categories.find(c => c.Tipe === 'PENGELUARAN')?.CategoryID || '';
    this.txnForm = {
      TransactionID: '',
      Tanggal: this.formatDateInput(now),
      TanggalDate: this.toInputDateFormat(now),
      TanggalTime: this.toInputTimeFormat(now),
      TipeTransaksi: 'PENGELUARAN',
      AccountID: this.accounts.length > 0 ? this.accounts[0].AccountID : '',
      CategoryID: defaultCat,
      Nominal: '',
      Deskripsi: '',
      BuktiUrl: ''
    };
    this.txnItems = [
      { id: 1, Nominal: '', CategoryID: defaultCat, Deskripsi: '' }
    ];
  },

  resetTransferForm() {
    const now = new Date();
    const fromAcc = this.accounts.length > 0 ? this.accounts[0].AccountID : '';
    const toAcc = this.accounts.length > 1 ? this.accounts[1].AccountID : '';
    this.transferForm = {
      TransferID: '',
      Tanggal: this.formatDateInput(now),
      TanggalDate: this.toInputDateFormat(now),
      TanggalTime: this.toInputTimeFormat(now),
      FromAccountID: fromAcc,
      ToAccountID: toAcc,
      Nominal: '',
      BiayaAdmin: 0,
      Catatan: ''
    };
  },

  resetAccountForm() {
    this.accountForm = {
      AccountID: '',
      NamaAkun: '',
      TipeAkun: 'BANK',
      NomorAkun: '',
      SaldoAwal: '',
      Warna: '#2563eb',
      Ikon: 'fa-building-columns'
    };
  },

  onAccountTypeChange() {
    if (this.accountForm.AccountID) return;
    const t = this.accountForm.TipeAkun;
    if (t === 'BANK') {
      this.accountForm.Ikon = 'fa-building-columns';
      this.accountForm.Warna = '#2563eb';
    } else if (t === 'TUNAI') {
      this.accountForm.Ikon = 'fa-wallet';
      this.accountForm.Warna = '#059669';
    } else if (t === 'EWALLET') {
      this.accountForm.Ikon = 'fa-mobile-screen-button';
      this.accountForm.Warna = '#0284c7';
    } else if (t === 'INVESTASI') {
      this.accountForm.Ikon = 'fa-chart-line';
      this.accountForm.Warna = '#7c3aed';
    }
  },

  setCategoryFormType(type) {
    const isIncome = String(type).toUpperCase() === 'PEMASUKAN';
    this.categoryForm.Tipe = isIncome ? 'PEMASUKAN' : 'PENGELUARAN';
    if (!this.categoryForm.CategoryID) {
      if (isIncome) {
        if (!this.categoryForm.Ikon || this.categoryForm.Ikon === 'fa-utensils') {
          this.categoryForm.Ikon = 'fa-money-bill-wave';
        }
        if (!this.categoryForm.Warna || this.categoryForm.Warna === '#f97316') {
          this.categoryForm.Warna = '#10b981';
        }
      } else {
        if (!this.categoryForm.Ikon || this.categoryForm.Ikon === 'fa-money-bill-wave') {
          this.categoryForm.Ikon = 'fa-utensils';
        }
        if (!this.categoryForm.Warna || this.categoryForm.Warna === '#10b981') {
          this.categoryForm.Warna = '#f97316';
        }
      }
    }
  },

  resetCategoryForm(type = 'PENGELUARAN') {
    const isIncome = String(type).toUpperCase() === 'PEMASUKAN';
    this.categoryForm = {
      CategoryID: '',
      NamaKategori: '',
      Tipe: isIncome ? 'PEMASUKAN' : 'PENGELUARAN',
      Ikon: isIncome ? 'fa-money-bill-wave' : 'fa-utensils',
      Warna: isIncome ? '#10b981' : '#f97316',
      BudgetBulanan: '',
      Urutan: this.categories.length + 1,
      IsActive: 'TRUE',
      IsSystem: false
    };
  },

  // MODAL OPENERS
  openAddCategoryModal(type = null) {
    const defaultType = type || (this.categoryFilterType === 'PEMASUKAN' ? 'PEMASUKAN' : 'PENGELUARAN');
    this.resetCategoryForm(defaultType);
    this.showCategoryModal = true;
  },

  openEditCategoryModal(cat) {
    if (this.isSystemCategory(cat)) {
      Swal.fire({
        icon: 'info',
        title: 'Kategori Baku Sistem',
        text: 'Kategori baku sistem dilindungi secara permanen dan tidak dapat diubah.',
        confirmButtonColor: '#059669'
      });
      return;
    }
    this.categoryForm = {
      CategoryID: cat.CategoryID,
      NamaKategori: cat.NamaKategori,
      Tipe: cat.Tipe,
      Ikon: cat.Ikon || 'fa-tag',
      Warna: cat.Warna || '#059669',
      BudgetBulanan: cat.BudgetBulanan || '',
      Urutan: cat.Urutan || 1,
      IsActive: cat.IsActive || 'TRUE',
      IsSystem: false
    };
    this.showCategoryModal = true;
  },

  openSetBudgetModal(targetCat = null) {
    const expenseCats = this.categories.filter(c => c.Tipe === 'PENGELUARAN');
    if (expenseCats.length === 0) {
      Swal.fire({ icon: 'warning', title: 'Belum Ada Kategori', text: 'Tambahkan kategori pengeluaran terlebih dahulu di Master Data Kategori.' });
      return;
    }

    const selected = targetCat 
      ? (expenseCats.find(c => c.CategoryID === targetCat.CategoryID) || targetCat)
      : expenseCats[0];

    const breakdown = this.categoryBreakdown.find(b => b.CategoryID === selected.CategoryID);
    const spent = breakdown ? breakdown.spent : 0;

    this.budgetForm = {
      CategoryID: selected.CategoryID,
      NamaKategori: selected.NamaKategori,
      Ikon: selected.Ikon || 'fa-tag',
      Warna: selected.Warna || '#059669',
      spent: spent,
      BudgetBulanan: selected.BudgetBulanan ? Number(selected.BudgetBulanan) : ''
    };

    this.showBudgetModal = true;
  },

  onBudgetCategoryChange() {
    const cat = this.categories.find(c => c.CategoryID === this.budgetForm.CategoryID);
    if (cat) {
      const breakdown = this.categoryBreakdown.find(b => b.CategoryID === cat.CategoryID);
      this.budgetForm.NamaKategori = cat.NamaKategori;
      this.budgetForm.Ikon = cat.Ikon || 'fa-tag';
      this.budgetForm.Warna = cat.Warna || '#059669';
      this.budgetForm.spent = breakdown ? breakdown.spent : 0;
      this.budgetForm.BudgetBulanan = cat.BudgetBulanan ? Number(cat.BudgetBulanan) : '';
    }
  },

  async saveBudgetSetting() {
    if (!this.budgetForm.CategoryID) return;
    const cat = this.allCategories.find(c => c.CategoryID === this.budgetForm.CategoryID);
    if (!cat) return;

    this.isLoading = true;
    try {
      const newBudget = Number(this.budgetForm.BudgetBulanan) || 0;
      cat.BudgetBulanan = newBudget;

      this.refreshActiveWalletData();
      this.saveLocalData();

      try {
        await runApi('saveCategory', [cat]);
      } catch (e) {
        console.warn('Sync budget ke cloud gagal/offline:', e);
      }

      this.showBudgetModal = false;

      Swal.fire({
        icon: 'success',
        title: 'Anggaran Tersimpan!',
        text: newBudget > 0
          ? `Batas anggaran bulanan untuk ${cat.NamaKategori} diset ke ${this.formatRupiah(newBudget)}.`
          : `Batas anggaran bulanan untuk ${cat.NamaKategori} dinonaktifkan (Tanpa Limit).`,
        timer: 1800,
        showConfirmButton: false
      });
    } finally {
      this.isLoading = false;
    }
  },

  openAddTxnModal(type = 'PENGELUARAN', isFixed = false) {
    this.resetTxnForm();
    this.txnForm.TipeTransaksi = type;
    this.isTxnTypeFixed = !!isFixed;
    const defaultCat = this.categories.find(c => c.Tipe === type)?.CategoryID || '';
    this.txnForm.CategoryID = defaultCat;
    this.txnItems = [
      { id: 1, Nominal: '', CategoryID: defaultCat, Deskripsi: '' }
    ];
    this.showTxnModal = true;
  },

  openTransferModal(fromAccId = null) {
    this.resetTransferForm();
    if (fromAccId) {
      this.transferForm.FromAccountID = fromAccId;
      const other = this.accounts.find(a => a.AccountID !== fromAccId);
      if (other) this.transferForm.ToAccountID = other.AccountID;
    }
    this.showTransferModal = true;
  },

  openAddAccountModal() {
    this.resetAccountForm();
    this.showAccountModal = true;
  },

  openEditAccountModal(acc) {
    this.accountForm = {
      AccountID: acc.AccountID,
      NamaAkun: acc.NamaAkun,
      TipeAkun: acc.TipeAkun,
      NomorAkun: acc.NomorAkun,
      SaldoAwal: acc.SaldoAwal,
      Warna: acc.Warna || (acc.TipeAkun === 'BANK' ? '#2563eb' : (acc.TipeAkun === 'EWALLET' ? '#0284c7' : (acc.TipeAkun === 'INVESTASI' ? '#7c3aed' : '#059669'))),
      Ikon: acc.Ikon || (acc.TipeAkun === 'TUNAI' ? 'fa-wallet' : (acc.TipeAkun === 'EWALLET' ? 'fa-mobile-screen-button' : (acc.TipeAkun === 'INVESTASI' ? 'fa-chart-line' : 'fa-building-columns')))
    };
    this.showAccountModal = true;
  },

  async deleteAccountItem(acc) {
    if (!this.canDeleteAccount) {
      Swal.fire({
        icon: 'error',
        title: 'Akses Ditolak',
        text: 'Peran Pengguna (User) tidak memiliki izin untuk menghapus akun keuangan. Anda hanya dapat menambah atau mengedit akun.'
      });
      return;
    }

    const txnCount = this.allTransactions.filter(t => t.AccountID === acc.AccountID).length;
    const trfCount = this.allTransfers.filter(tr => tr.FromAccountID === acc.AccountID || tr.ToAccountID === acc.AccountID).length;
    const totalMutasi = txnCount + trfCount;

    let warningText = `Akun "${acc.NamaAkun}" akan dihapus secara permanen.`;
    if (totalMutasi > 0) {
      warningText = `Akun "${acc.NamaAkun}" memiliki ${totalMutasi} transaksi/transfer terkait. Akun akan dihapus dari daftar rekening aktif.`;
    }

    const confirm = await Swal.fire({
      title: `Hapus Akun "${acc.NamaAkun}"?`,
      text: warningText,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      confirmButtonText: 'Ya, Hapus Akun',
      cancelButtonText: 'Batal'
    });

    if (!confirm.isConfirmed) return;

    this.isLoading = true;
    this.allAccounts = this.allAccounts.filter(a => a.AccountID !== acc.AccountID);
    this.refreshActiveWalletData();
    this.saveLocalData();

    try {
      await runApi('deleteAccount', [acc.AccountID, this.currentUser ? this.currentUser.Role : 'user']);
    } catch (e) {
      console.warn('Sync delete account offline/failed:', e);
    }

    this.isLoading = false;
    Swal.fire({
      icon: 'success',
      title: 'Akun Berhasil Dihapus',
      text: `Akun "${acc.NamaAkun}" berhasil dihapus.`,
      timer: 1600,
      showConfirmButton: false
    });
  },

  openDetailModal(item) {
    this.selectedDetailItem = item;
    this.showDetailModal = true;
  },

  openEditHistoryItem(item) {
    if (!item) return;
    if (this.showDetailModal) {
      this.showDetailModal = false;
    }
    if (item.id && String(item.id).startsWith('TXN-ADM-')) {
      const trfId = String(item.id).replace('TXN-ADM-', '');
      const linkedTrf = this.allTransfers.find(t => t.TransferID === trfId);
      if (linkedTrf) {
        const parsed = this.parseDateString(linkedTrf.Tanggal);
        this.transferForm = {
          TransferID: linkedTrf.TransferID,
          Tanggal: linkedTrf.Tanggal,
          TanggalDate: this.toInputDateFormat(parsed),
          TanggalTime: this.toInputTimeFormat(parsed),
          FromAccountID: linkedTrf.FromAccountID,
          ToAccountID: linkedTrf.ToAccountID,
          Nominal: Number(linkedTrf.Nominal) || '',
          BiayaAdmin: Number(linkedTrf.BiayaAdmin) || 0,
          Catatan: linkedTrf.Catatan || ''
        };
        this.showTransferModal = true;
        return;
      }
    }
    if (item.itemType === 'TRANSFER') {
      const raw = item.raw || this.transfers.find(t => t.TransferID === item.id);
      if (!raw) return;
      const parsed = this.parseDateString(raw.Tanggal);
      this.transferForm = {
        TransferID: raw.TransferID,
        Tanggal: raw.Tanggal,
        TanggalDate: this.toInputDateFormat(parsed),
        TanggalTime: this.toInputTimeFormat(parsed),
        FromAccountID: raw.FromAccountID,
        ToAccountID: raw.ToAccountID,
        Nominal: Number(raw.Nominal) || '',
        BiayaAdmin: Number(raw.BiayaAdmin) || 0,
        Catatan: raw.Catatan || ''
      };
      this.showTransferModal = true;
    } else {
      const raw = item.raw || this.transactions.find(t => t.TransactionID === item.id);
      if (!raw) return;
      const parsed = this.parseDateString(raw.Tanggal);
      this.isTxnTypeFixed = true;
      this.txnForm = {
        TransactionID: raw.TransactionID,
        Tanggal: raw.Tanggal,
        TanggalDate: this.toInputDateFormat(parsed),
        TanggalTime: this.toInputTimeFormat(parsed),
        TipeTransaksi: raw.TipeTransaksi || 'PENGELUARAN',
        AccountID: raw.AccountID,
        CategoryID: raw.CategoryID,
        Nominal: Number(raw.Nominal) || '',
        Deskripsi: raw.Deskripsi || '',
        BuktiUrl: raw.BuktiUrl || ''
      };
      this.txnItems = [
        { id: 1, Nominal: Number(raw.Nominal) || '', CategoryID: raw.CategoryID, Deskripsi: raw.Deskripsi || '' }
      ];
      this.showTxnModal = true;
    }
  }
};
