// Save Progress, Transactions, Transfers, Accounts & Categories Submissions
const transactionActions = {
  // Helper Indikator Proses Penyimpanan (Non-blocking Floating Progress Card)
  startSaveProgress({ type, title, message }) {
    if (this.saveProgress.timer) {
      clearTimeout(this.saveProgress.timer);
      this.saveProgress.timer = null;
    }
    this.saveProgress.show = true;
    this.saveProgress.status = 'saving';
    this.saveProgress.type = type || 'expense';
    this.saveProgress.title = title || 'Menyimpan data...';
    this.saveProgress.message = message || 'Menyinkronkan data ke cloud...';
  },

  finishSaveProgress({ success = true, title, message, isOffline = false }) {
    if (this.saveProgress.timer) {
      clearTimeout(this.saveProgress.timer);
      this.saveProgress.timer = null;
    }
    if (isOffline) {
      this.saveProgress.status = 'offline';
      this.saveProgress.title = title || 'Tersimpan di Perangkat (Offline)';
      this.saveProgress.message = message || 'Data tetap aman di penyimpanan lokal.';
      this.saveProgress.timer = setTimeout(() => {
        this.saveProgress.show = false;
      }, 3500);
    } else if (success) {
      this.saveProgress.status = 'saved';
      this.saveProgress.title = title || 'Berhasil Tersimpan!';
      this.saveProgress.message = message || 'Data telah berhasil diperbarui.';
      this.saveProgress.timer = setTimeout(() => {
        this.saveProgress.show = false;
      }, 2500);
    } else {
      this.saveProgress.status = 'error';
      this.saveProgress.title = title || 'Gagal Menyimpan ke Cloud';
      this.saveProgress.message = message || 'Terjadi kesalahan saat menyinkronkan data.';
      this.saveProgress.timer = setTimeout(() => {
        this.saveProgress.show = false;
      }, 4000);
    }
  },

  // AKSI TRANSAKSI (PEMASUKAN & PENGELUARAN - SINGLE & MULTI ITEM)
  async submitTransaction() {
    if (!this.txnForm.AccountID) {
      Swal.fire({ icon: 'warning', title: 'Pilih Akun', text: 'Tentukan akun yang digunakan untuk transaksi ini' });
      return;
    }

    // Validasi item nominal
    const validItems = (this.txnItems || []).filter(item => Number(item.Nominal) > 0);
    if (validItems.length === 0) {
      Swal.fire({ icon: 'warning', title: 'Nominal Kosong', text: 'Masukkan nominal transaksi lebih dari 0' });
      return;
    }

    const invalidItem = (this.txnItems || []).find(item => !item.Nominal || Number(item.Nominal) <= 0);
    if (invalidItem) {
      Swal.fire({ icon: 'warning', title: 'Periksa Nominal Item', text: 'Terdapat baris transaksi dengan nominal 0 atau belum terisi.' });
      return;
    }

    const totalNominal = this.totalBatchNominal;
    const targetAcc = this.allAccounts.find(a => a.AccountID === this.txnForm.AccountID);
    const isEdit = !!this.txnForm.TransactionID;

    // Cek saldo jika pengeluaran
    if (this.txnForm.TipeTransaksi === 'PENGELUARAN' && targetAcc) {
      let currentBalance = Number(targetAcc.SaldoSekarang) || 0;
      if (isEdit) {
        const oldTxn = this.allTransactions.find(t => t.TransactionID === this.txnForm.TransactionID);
        if (oldTxn && oldTxn.AccountID === targetAcc.AccountID) {
          currentBalance += (oldTxn.TipeTransaksi === 'PEMASUKAN' ? -Number(oldTxn.Nominal) : Number(oldTxn.Nominal));
        }
      }
      if (currentBalance < totalNominal) {
        const proceed = await Swal.fire({
          title: 'Saldo Tidak Cukup?',
          text: `Saldo di ${targetAcc.NamaAkun} saat ini ${this.formatRupiah(targetAcc.SaldoSekarang)}, transaksi total ${this.formatRupiah(totalNominal)} akan membuat saldo minus. Lanjutkan?`,
          icon: 'question',
          showCancelButton: true,
          confirmButtonText: 'Ya, Tetap Simpan',
          cancelButtonText: 'Batal'
        });
        if (!proceed.isConfirmed) {
          return;
        }
      }
    }

    // 1. Langsung tutup form modal segera setelah validasi lolos
    this.showTxnModal = false;

    const formattedTanggal = this.formatDateFromInputs(this.txnForm.TanggalDate, this.txnForm.TanggalTime);
    const timestamp = new Date().getTime();
    const createdPayloads = [];
    const tipeTransaksi = this.txnForm.TipeTransaksi;
    const tipeStr = tipeTransaksi === 'PEMASUKAN' ? 'Pemasukan' : 'Pengeluaran';
    const itemsCount = (this.txnItems || []).length;
    const targetAccNama = targetAcc ? targetAcc.NamaAkun : 'Akun';

    // 2. Tampilkan indikator proses penyimpanan
    this.startSaveProgress({
      type: tipeTransaksi === 'PEMASUKAN' ? 'income' : 'expense',
      title: isEdit 
        ? 'Menyimpan Perubahan...' 
        : (itemsCount > 1 
            ? `Menyimpan ${itemsCount} ${tipeStr}...` 
            : `Menyimpan ${tipeStr}...`),
      message: `${this.formatRupiah(totalNominal)} (${targetAccNama}) • Menyinkronkan...`
    });

    if (isEdit) {
      // Mode Edit: Update single transaction
      const oldIdx = this.allTransactions.findIndex(t => t.TransactionID === this.txnForm.TransactionID);
      if (oldIdx !== -1) {
        const oldTxn = this.allTransactions[oldIdx];
        const oldAccount = this.allAccounts.find(a => a.AccountID === oldTxn.AccountID);
        if (oldAccount) {
          const revertDelta = (oldTxn.TipeTransaksi === 'PEMASUKAN') ? -Number(oldTxn.Nominal) : Number(oldTxn.Nominal);
          oldAccount.SaldoSekarang = (Number(oldAccount.SaldoSekarang) || 0) + revertDelta;
        }
      }

      const firstItem = this.txnItems[0];
      const catObj = this.categories.find(c => c.CategoryID === firstItem.CategoryID);
      const defaultName = catObj ? catObj.NamaKategori : (tipeTransaksi === 'PEMASUKAN' ? 'Pemasukan' : 'Pengeluaran');
      const deskripsi = (firstItem.Deskripsi && firstItem.Deskripsi.trim()) ? firstItem.Deskripsi.trim() : defaultName;

      const payload = {
        TransactionID: this.txnForm.TransactionID,
        WalletID: this.activeWalletId,
        Tanggal: formattedTanggal,
        TipeTransaksi: tipeTransaksi,
        AccountID: this.txnForm.AccountID,
        CategoryID: firstItem.CategoryID || this.txnForm.CategoryID,
        Nominal: Number(firstItem.Nominal),
        Deskripsi: deskripsi,
        BuktiUrl: this.txnForm.BuktiUrl || '',
        KasirUsername: this.currentUser ? this.currentUser.Username : 'superadmin'
      };

      if (oldIdx !== -1) {
        this.allTransactions[oldIdx] = payload;
      }
      const delta = (payload.TipeTransaksi === 'PEMASUKAN') ? payload.Nominal : -payload.Nominal;
      if (targetAcc) {
        targetAcc.SaldoSekarang = (Number(targetAcc.SaldoSekarang) || 0) + delta;
      }
      createdPayloads.push(payload);

    } else {
      // Mode Baru: Simpan multi-transaksi / batch
      this.txnItems.forEach((item, idx) => {
        const txnId = 'TXN-' + (timestamp + idx);
        const catObj = this.categories.find(c => c.CategoryID === item.CategoryID);
        const defaultName = catObj ? catObj.NamaKategori : (tipeTransaksi === 'PEMASUKAN' ? 'Pemasukan' : 'Pengeluaran');
        const deskripsi = (item.Deskripsi && item.Deskripsi.trim()) ? item.Deskripsi.trim() : defaultName;

        const payload = {
          TransactionID: txnId,
          WalletID: this.activeWalletId,
          Tanggal: formattedTanggal,
          TipeTransaksi: tipeTransaksi,
          AccountID: this.txnForm.AccountID,
          CategoryID: item.CategoryID || this.txnForm.CategoryID,
          Nominal: Number(item.Nominal),
          Deskripsi: deskripsi,
          BuktiUrl: this.txnForm.BuktiUrl || '',
          KasirUsername: this.currentUser ? this.currentUser.Username : 'superadmin'
        };

        this.allTransactions.unshift(payload);
        createdPayloads.push(payload);
      });

      const delta = (tipeTransaksi === 'PEMASUKAN') ? totalNominal : -totalNominal;
      if (targetAcc) {
        targetAcc.SaldoSekarang = (Number(targetAcc.SaldoSekarang) || 0) + delta;
      }
    }

    this.refreshActiveWalletData();
    this.saveLocalData();
    setTimeout(() => this.resetTxnForm(), 300);

    // Sync cloud untuk setiap transaksi
    let allSynced = true;
    for (const p of createdPayloads) {
      try {
        await runApi('saveTransaction', [p]);
      } catch (e) {
        console.warn('Sync cloud transaksi offline:', e);
        allSynced = false;
      }
    }

    const count = createdPayloads.length;
    if (allSynced) {
      this.finishSaveProgress({
        success: true,
        title: isEdit 
          ? 'Perubahan Tersimpan!' 
          : (count > 1 ? `${count} Transaksi Tersimpan!` : `${tipeStr} Tersimpan!`),
        message: count > 1
          ? `${count} transaksi ${tipeStr} (${this.formatRupiah(totalNominal)}) berhasil dicatat.`
          : `Transaksi ${tipeStr} senilai ${this.formatRupiah(totalNominal)} berhasil dicatat.`
      });
    } else {
      this.finishSaveProgress({
        isOffline: true,
        title: 'Tersimpan di Perangkat (Offline)',
        message: `Transaksi ${tipeStr} ${this.formatRupiah(totalNominal)} aman di penyimpanan lokal.`
      });
    }
  },

  // AKSI PINDAH DANA (TRANSFER ANTAR AKUN)
  async submitTransfer() {
    const nominal = Number(this.transferForm.Nominal);
    const biayaAdmin = Number(this.transferForm.BiayaAdmin) || 0;
    const totalKeluar = nominal + biayaAdmin;

    if (!this.transferForm.FromAccountID || !this.transferForm.ToAccountID) {
      Swal.fire({ icon: 'warning', title: 'Pilih Akun', text: 'Tentukan akun pengirim dan akun tujuan' });
      return;
    }

    if (this.transferForm.FromAccountID === this.transferForm.ToAccountID) {
      Swal.fire({ icon: 'warning', title: 'Akun Sama', text: 'Akun asal dan akun tujuan tidak boleh sama' });
      return;
    }

    if (!nominal || nominal <= 0) {
      Swal.fire({ icon: 'warning', title: 'Nominal Kosong', text: 'Masukkan nominal transfer lebih dari 0' });
      return;
    }

    const isEdit = !!this.transferForm.TransferID;
    let oldTrf = null;
    let oldIdx = -1;
    let oldFromAcc = null;
    let oldToAcc = null;
    let oldTotalKeluar = 0;
    let oldNominal = 0;

    if (isEdit) {
      oldIdx = this.allTransfers.findIndex(t => t.TransferID === this.transferForm.TransferID);
      if (oldIdx !== -1) {
        oldTrf = this.allTransfers[oldIdx];
        oldFromAcc = this.allAccounts.find(a => a.AccountID === oldTrf.FromAccountID);
        oldToAcc = this.allAccounts.find(a => a.AccountID === oldTrf.ToAccountID);
        oldNominal = Number(oldTrf.Nominal) || 0;
        oldTotalKeluar = Number(oldTrf.TotalKeluar) || (oldNominal + (Number(oldTrf.BiayaAdmin) || 0));

        if (oldFromAcc) oldFromAcc.SaldoSekarang = (Number(oldFromAcc.SaldoSekarang) || 0) + oldTotalKeluar;
        if (oldToAcc) oldToAcc.SaldoSekarang = (Number(oldToAcc.SaldoSekarang) || 0) - oldNominal;
      }
    }

    const fromAcc = this.allAccounts.find(a => a.AccountID === this.transferForm.FromAccountID);
    const toAcc = this.allAccounts.find(a => a.AccountID === this.transferForm.ToAccountID);

    if (!fromAcc || !toAcc) {
      if (isEdit) {
        if (oldFromAcc) oldFromAcc.SaldoSekarang = (Number(oldFromAcc.SaldoSekarang) || 0) - oldTotalKeluar;
        if (oldToAcc) oldToAcc.SaldoSekarang = (Number(oldToAcc.SaldoSekarang) || 0) + oldNominal;
      }
      Swal.fire({ icon: 'error', title: 'Data Akun Error', text: 'Akun yang dipilih tidak valid' });
      return;
    }

    // Validasi Saldo Asal
    if (Number(fromAcc.SaldoSekarang) < totalKeluar) {
      if (isEdit) {
        if (oldFromAcc) oldFromAcc.SaldoSekarang = (Number(oldFromAcc.SaldoSekarang) || 0) - oldTotalKeluar;
        if (oldToAcc) oldToAcc.SaldoSekarang = (Number(oldToAcc.SaldoSekarang) || 0) + oldNominal;
      }
      Swal.fire({
        icon: 'error',
        title: 'Saldo Tidak Cukup',
        html: `Saldo di <b>${fromAcc.NamaAkun}</b> adalah <b>${this.formatRupiah(fromAcc.SaldoSekarang)}</b>.<br>Total yang dibutuhkan (Transfer + Biaya Admin): <b>${this.formatRupiah(totalKeluar)}</b>`
      });
      return;
    }

    // 1. Langsung tutup form modal segera setelah validasi lolos
    this.showTransferModal = false;

    const fromNama = fromAcc.NamaAkun;
    const toNama = toAcc.NamaAkun;

    // 2. Tampilkan indikator proses penyimpanan
    this.startSaveProgress({
      type: 'transfer',
      title: isEdit ? 'Memperbarui Pindah Dana...' : 'Memproses Pindah Dana...',
      message: `${this.formatRupiah(nominal)} (${fromNama} → ${toNama}) • Menyinkronkan...`
    });

    // Update Saldo Baru
    fromAcc.SaldoSekarang = (Number(fromAcc.SaldoSekarang) || 0) - totalKeluar;
    toAcc.SaldoSekarang = (Number(toAcc.SaldoSekarang) || 0) + nominal;

    const trfId = this.transferForm.TransferID || ('TRF-' + new Date().getTime());
    const formattedTanggal = this.formatDateFromInputs(this.transferForm.TanggalDate, this.transferForm.TanggalTime);
    const payload = {
      TransferID: trfId,
      WalletID: this.activeWalletId,
      Tanggal: formattedTanggal,
      FromAccountID: this.transferForm.FromAccountID,
      ToAccountID: this.transferForm.ToAccountID,
      Nominal: nominal,
      BiayaAdmin: biayaAdmin,
      TotalKeluar: totalKeluar,
      Catatan: this.transferForm.Catatan || 'Pindah Dana',
      KasirUsername: this.currentUser ? this.currentUser.Username : 'superadmin'
    };

    if (isEdit && oldIdx !== -1) {
      this.allTransfers[oldIdx] = payload;
    } else {
      this.allTransfers.unshift(payload);
    }

    // Sinkronkan transaksi pengeluaran biaya admin ke allTransactions dengan kategori Admin Bank
    const admTxnId = 'TXN-ADM-' + trfId;
    this.allTransactions = this.allTransactions.filter(t => t.TransactionID !== admTxnId);
    if (biayaAdmin > 0) {
      const adminCat = this.getAdminBankCategory(this.activeWalletId);
      const adminCatId = adminCat ? adminCat.CategoryID : 'CAT-OUT-7';
      this.allTransactions.unshift({
        TransactionID: admTxnId,
        WalletID: this.activeWalletId,
        Tanggal: formattedTanggal,
        TipeTransaksi: 'PENGELUARAN',
        AccountID: this.transferForm.FromAccountID,
        CategoryID: adminCatId,
        Nominal: biayaAdmin,
        Deskripsi: `Biaya Admin Transfer (${fromNama} → ${toNama})`,
        BuktiUrl: '',
        KasirUsername: this.currentUser ? this.currentUser.Username : 'superadmin',
        IsSystem: 'TRUE',
        IsTransferAdmin: true
      });
    }

    this.refreshActiveWalletData();
    this.saveLocalData();
    setTimeout(() => this.resetTransferForm(), 300);

    let syncSuccess = true;
    try {
      await runApi('saveTransfer', [payload]);
    } catch (e) {
      console.warn('Sync cloud transfer gagal/offline:', e);
      syncSuccess = false;
    }

    if (syncSuccess) {
      this.finishSaveProgress({
        success: true,
        title: isEdit ? 'Pindah Dana Diperbarui!' : 'Pindah Dana Berhasil!',
        message: `${this.formatRupiah(nominal)} berhasil dipindahkan dari ${fromNama} ke ${toNama}.`
      });
    } else {
      this.finishSaveProgress({
        isOffline: true,
        title: 'Tersimpan di Perangkat (Offline)',
        message: `Pindah dana ${this.formatRupiah(nominal)} aman di penyimpanan lokal.`
      });
    }
  },


  // AKSI KELOLA AKUN
  async submitAccount() {
    if (!this.accountForm.NamaAkun.trim()) {
      Swal.fire({ icon: 'warning', title: 'Nama Akun Wajib Diisi' });
      return;
    }

    this.isLoading = true;
    try {
      const isEdit = !!this.accountForm.AccountID;
      const accId = this.accountForm.AccountID || ('ACC-' + new Date().getTime());
      const saldoAwal = Number(this.accountForm.SaldoAwal) || 0;

      let saldoSekarang = saldoAwal;
      if (isEdit) {
        const existingAcc = this.allAccounts.find(a => a.AccountID === accId);
        const oldSaldoAwal = Number(existingAcc?.SaldoAwal) || 0;
        const oldSaldoSekarang = Number(existingAcc?.SaldoSekarang !== undefined ? existingAcc.SaldoSekarang : oldSaldoAwal);
        const diffSaldoAwal = saldoAwal - oldSaldoAwal;
        saldoSekarang = oldSaldoSekarang + diffSaldoAwal;
      }

      const payload = {
        AccountID: accId,
        WalletID: this.activeWalletId,
        NamaAkun: this.accountForm.NamaAkun.trim(),
        TipeAkun: this.accountForm.TipeAkun,
        NomorAkun: this.accountForm.NomorAkun || '-',
        SaldoAwal: saldoAwal,
        SaldoSekarang: saldoSekarang,
        Warna: this.accountForm.Warna || '#059669',
        Ikon: this.accountForm.Ikon || 'fa-building-columns',
        IsActive: 'TRUE'
      };

      if (isEdit) {
        const idx = this.allAccounts.findIndex(a => a.AccountID === accId);
        if (idx !== -1) {
          this.allAccounts[idx] = { ...this.allAccounts[idx], ...payload };
        }
      } else {
        this.allAccounts.push(payload);
      }

      this.refreshActiveWalletData();
      this.saveLocalData();

      try {
        await runApi('saveAccount', [payload]);
      } catch (e) {
        console.warn('Sync akun ke cloud gagal/offline:', e);
      }

      this.showAccountModal = false;
      Swal.fire({
        icon: 'success',
        title: isEdit ? 'Akun Diperbarui!' : 'Akun Baru Ditambahkan!',
        timer: 1500,
        showConfirmButton: false
      });
    } finally {
      this.isLoading = false;
    }
  },

  // AKSI KELOLA KATEGORI (MASTER DATA)
  async submitCategory() {
    if (!this.categoryForm.NamaKategori.trim()) {
      Swal.fire({ icon: 'warning', title: 'Nama Kategori Wajib Diisi' });
      return;
    }

    this.isLoading = true;
    try {
      const isEdit = !!this.categoryForm.CategoryID;
      const catId = this.categoryForm.CategoryID || ('CAT-' + new Date().getTime());
      const budget = Number(this.categoryForm.BudgetBulanan) || 0;

      let finalName = this.categoryForm.NamaKategori.trim();
      let finalType = this.categoryForm.Tipe;
      let isSys = 'FALSE';

      if (isEdit) {
        const oldCat = this.allCategories.find(c => c.CategoryID === catId);
        if (oldCat && this.isSystemCategory(oldCat)) {
          Swal.fire({
            icon: 'warning',
            title: 'Kategori Baku Sistem',
            text: 'Kategori baku sistem dilindungi secara permanen dan tidak dapat diubah.',
            confirmButtonColor: '#059669'
          });
          this.isLoading = false;
          return;
        }
      } else {
        if (this.isSystemCategory({ NamaKategori: finalName })) {
          Swal.fire({
            icon: 'warning',
            title: 'Nama Kategori Dipesan',
            text: `Nama "${finalName}" merupakan kategori baku sistem yang sudah dipesan.`,
            confirmButtonColor: '#059669'
          });
          this.isLoading = false;
          return;
        }
      }

      const payload = {
        CategoryID: catId,
        WalletID: this.activeWalletId,
        NamaKategori: finalName,
        Tipe: finalType,
        Ikon: this.categoryForm.Ikon || 'fa-tag',
        Warna: this.categoryForm.Warna || '#059669',
        BudgetBulanan: budget,
        Urutan: Number(this.categoryForm.Urutan) || 1,
        IsActive: 'TRUE',
        IsSystem: isSys
      };

      if (isEdit) {
        const idx = this.allCategories.findIndex(c => c.CategoryID === catId);
        if (idx !== -1) {
          this.allCategories[idx] = { ...this.allCategories[idx], ...payload };
        }
      } else {
        this.allCategories.push(payload);
      }

      this.refreshActiveWalletData();
      this.saveLocalData();

      try {
        await runApi('saveCategory', [payload]);
      } catch (e) {
        console.warn('Sync kategori gagal/offline:', e);
      }

      this.showCategoryModal = false;
      Swal.fire({
        icon: 'success',
        title: isEdit ? 'Kategori Diperbarui!' : 'Kategori Baru Ditambahkan!',
        timer: 1500,
        showConfirmButton: false
      });
    } finally {
      this.isLoading = false;
    }
  },

  async deleteCategoryItem(cat) {
    if (this.isSystemCategory(cat)) {
      Swal.fire({
        icon: 'warning',
        title: 'Kategori Sistem Baku',
        html: `Kategori <b>${cat.NamaKategori}</b> merupakan kategori baku sistem yang diperlukan untuk pembukuan dan laporan keuangan, sehingga <b>tidak dapat dihapus</b>.`
      });
      return;
    }

    if (!this.canDeleteCategory) {
      Swal.fire({
        icon: 'error',
        title: 'Akses Ditolak',
        text: 'Peran Pengguna (User) tidak memiliki izin untuk menghapus kategori master. Anda hanya dapat menambah atau mengedit kategori.'
      });
      return;
    }

    const usedCount = this.transactions.filter(t => t.CategoryID === cat.CategoryID).length;
    if (usedCount > 0) {
      const warn = await Swal.fire({
        title: 'Kategori Sedang Digunakan',
        html: `Kategori <b>${cat.NamaKategori}</b> saat ini dipakai di <b>${usedCount} transaksi</b>.<br>Jika dihapus, transaksi terkait akan tetap ada namun tanpa nama kategori ini. Lanjutkan?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Ya, Tetap Hapus',
        cancelButtonText: 'Batal'
      });
      if (!warn.isConfirmed) return;
    } else {
      const confirm = await Swal.fire({
        title: 'Hapus Kategori?',
        text: `Kategori "${cat.NamaKategori}" akan dihapus dari daftar master data.`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Hapus',
        cancelButtonText: 'Batal'
      });
      if (!confirm.isConfirmed) return;
    }

    this.allCategories = this.allCategories.filter(c => c.CategoryID !== cat.CategoryID);
    this.refreshActiveWalletData();
    this.saveLocalData();

    try {
      await runApi('deleteCategory', [cat.CategoryID, this.currentUser ? this.currentUser.Role : 'user']);
    } catch (e) {}

    Swal.fire({
      icon: 'success',
      title: 'Kategori Berhasil Dihapus',
      timer: 1400,
      showConfirmButton: false
    });
  },

  // HAPUS TRANSAKSI & REVERT SALDO
  async deleteHistoryItem(item) {
    if (item.id && String(item.id).startsWith('TXN-ADM-')) {
      Swal.fire({
        icon: 'info',
        title: 'Terikat Pindah Dana',
        text: 'Biaya admin ini terhubung langsung dengan transaksi Pindah Dana. Untuk menghapus atau mengubah biaya admin, silakan batalkan atau ubah transaksi Pindah Dana terkait.'
      });
      return;
    }

    const confirm = await Swal.fire({
      title: 'Hapus Catatan Ini?',
      text: `Data ${item.tipe === 'PINDAH_DANA' ? 'Pindah Dana' : 'Transaksi'} sebesar ${this.formatRupiah(item.nominal)} akan dihapus dan saldo akun akan dikembalikan ke kondisi semula.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Ya, Hapus',
      cancelButtonText: 'Batal'
    });

    if (!confirm.isConfirmed) return;

    this.isLoading = true;

    if (item.itemType === 'TRANSFER') {
      const fromAcc = this.allAccounts.find(a => a.AccountID === item.raw.FromAccountID);
      const toAcc = this.allAccounts.find(a => a.AccountID === item.raw.ToAccountID);
      if (fromAcc) fromAcc.SaldoSekarang = Number(fromAcc.SaldoSekarang) + Number(item.raw.TotalKeluar);
      if (toAcc) toAcc.SaldoSekarang = Number(toAcc.SaldoSekarang) - Number(item.raw.Nominal);

      this.allTransfers = this.allTransfers.filter(tr => tr.TransferID !== item.id);
      const admTxnId = 'TXN-ADM-' + item.id;
      this.allTransactions = this.allTransactions.filter(t => t.TransactionID !== admTxnId);

      try {
        await runApi('deleteTransfer', [item.id]);
      } catch (e) {}
    } else {
      const acc = this.allAccounts.find(a => a.AccountID === item.raw.AccountID);
      if (acc) {
        const delta = (item.raw.TipeTransaksi === 'PEMASUKAN') ? -Number(item.raw.Nominal) : Number(item.raw.Nominal);
        acc.SaldoSekarang = Number(acc.SaldoSekarang) + delta;
      }

      this.allTransactions = this.allTransactions.filter(t => t.TransactionID !== item.id);
      try {
        await runApi('deleteTransaction', [item.id]);
      } catch (e) {}
    }

    this.refreshActiveWalletData();
    this.saveLocalData();
    this.isLoading = false;
    if (this.showDetailModal) this.showDetailModal = false;

    Swal.fire({
      icon: 'success',
      title: 'Berhasil Dihapus',
      text: 'Saldo akun telah disesuaikan kembali',
      timer: 1500,
      showConfirmButton: false
    });
  },

  setQuickNominal(target, amount) {
    if (target === 'transfer') {
      if (amount === 'all') {
        this.setTransferAllBalance();
        return;
      }
      this.transferForm.Nominal = amount;
    } else if (target === 'txn') {
      this.txnForm.Nominal = amount;
    }
  },

  setTransferAllBalance() {
    // Jika akun asal belum dipilih, otomatis gunakan akun pertama yang tersedia
    if (!this.transferForm.FromAccountID && this.accounts && this.accounts.length > 0) {
      this.transferForm.FromAccountID = this.accounts[0].AccountID;
      if (!this.transferForm.ToAccountID && this.accounts.length > 1) {
        this.transferForm.ToAccountID = this.accounts[1].AccountID;
      }
    }
    if (!this.transferForm.FromAccountID) return;
    const fromAcc = (this.accounts || []).find(a => a.AccountID === this.transferForm.FromAccountID) ||
                    (this.allAccounts || []).find(a => a.AccountID === this.transferForm.FromAccountID);
    if (!fromAcc) return;
    const saldo = Number(fromAcc.SaldoSekarang) || 0;
    const admin = Number(this.transferForm.BiayaAdmin) || 0;
    const transferAmount = (admin > 0 && saldo > admin) ? (saldo - admin) : saldo;
    this.transferForm.Nominal = transferAmount > 0 ? transferAmount : (saldo > 0 ? saldo : 0);
  }
};
