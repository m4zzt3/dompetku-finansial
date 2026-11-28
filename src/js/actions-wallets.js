// Multi-Wallet CRUD Actions
const walletActions = {
  // ================= MULTI-DOMPET (WALLET) ACTIONS =================
  openAddWalletModal() {
    if (!this.canCreateWallet) {
      Swal.fire({
        icon: 'warning',
        title: 'Akses Dibatasi',
        text: 'Hanya Super Administrator yang memiliki hak akses untuk membuat dompet baru.'
      });
      return;
    }
    this.walletForm = {
      WalletID: '',
      NamaDompet: '',
      Deskripsi: '',
      Ikon: 'fa-wallet',
      Warna: '#059669',
      initDefaults: true
    };
    this.showWalletModal = true;
  },

  openEditWalletModal(wallet) {
    if (!this.canAccessWallet(wallet.WalletID)) {
      Swal.fire({
        icon: 'warning',
        title: 'Akses Dibatasi',
        text: 'Anda tidak memiliki hak akses untuk mengedit dompet ini.'
      });
      return;
    }
    this.walletForm = {
      WalletID: wallet.WalletID,
      NamaDompet: wallet.NamaDompet,
      Deskripsi: wallet.Deskripsi || '',
      Ikon: wallet.Ikon || 'fa-wallet',
      Warna: wallet.Warna || '#059669',
      initDefaults: false
    };
    this.showWalletModal = true;
  },

  async submitWallet() {
    if (!this.walletForm.NamaDompet.trim()) {
      Swal.fire({ icon: 'warning', title: 'Nama Dompet Wajib Diisi' });
      return;
    }

    const isEdit = !!this.walletForm.WalletID;
    if (!isEdit && !this.canCreateWallet) {
      Swal.fire({
        icon: 'error',
        title: 'Akses Ditolak',
        text: 'Hanya Super Administrator yang dapat membuat dompet baru.'
      });
      return;
    }

    this.isLoading = true;
    const walletId = this.walletForm.WalletID || ('WLT-' + new Date().getTime());

    const payload = {
      WalletID: walletId,
      NamaDompet: this.walletForm.NamaDompet.trim(),
      Deskripsi: this.walletForm.Deskripsi.trim(),
      Ikon: this.walletForm.Ikon || 'fa-wallet',
      Warna: this.walletForm.Warna || '#059669',
      OwnerUserID: this.currentUser ? this.currentUser.Username : 'user',
      IsActive: 'TRUE',
      CreatedAt: this.formatDateInput(new Date()).split(' ')[0],
      initDefaults: this.walletForm.initDefaults
    };

    if (isEdit) {
      const idx = this.wallets.findIndex(w => w.WalletID === walletId);
      if (idx !== -1) {
        this.wallets[idx] = { ...this.wallets[idx], ...payload };
      }
    } else {
      this.wallets.push(payload);

      // Jika dompet baru dibuat oleh user non-superadmin, tambahkan ke AssignedWallets pengguna aktif
      if (this.currentUser && this.currentUser.AssignedWallets !== '*') {
        let assigned = (this.currentUser.AssignedWallets || '').split(',').map(s => s.trim()).filter(Boolean);
        if (!assigned.includes(walletId)) {
          assigned.push(walletId);
          this.currentUser.AssignedWallets = assigned.join(',');
          const uIdx = this.users.findIndex(u => u.UserID === this.currentUser.UserID);
          if (uIdx !== -1) {
            this.users[uIdx].AssignedWallets = this.currentUser.AssignedWallets;
          }
          localStorage.setItem(USER_KEY, JSON.stringify(this.currentUser));
        }
      }

      // Jika buat baru dan centang inisialisasi akun & kategori default
      if (this.walletForm.initDefaults) {
        const accTunai = {
          AccountID: 'ACC-' + walletId + '-1',
          WalletID: walletId,
          NamaAkun: 'Kas Tunai ' + payload.NamaDompet,
          TipeAkun: 'TUNAI',
          NomorAkun: 'Uang Fisik',
          SaldoAwal: 0,
          SaldoSekarang: 0,
          Warna: payload.Warna,
          Ikon: 'fa-wallet',
          IsActive: 'TRUE'
        };
        const accBank = {
          AccountID: 'ACC-' + walletId + '-2',
          WalletID: walletId,
          NamaAkun: 'Rekening Bank ' + payload.NamaDompet,
          TipeAkun: 'BANK',
          NomorAkun: '-',
          SaldoAwal: 0,
          SaldoSekarang: 0,
          Warna: '#2563eb',
          Ikon: 'fa-building-columns',
          IsActive: 'TRUE'
        };
        this.allAccounts.push(accTunai, accBank);

        // Buat kategori baku sistem khusus dompet ini
        const catPemasukan = {
          CategoryID: 'CAT-' + walletId + '-IN1',
          WalletID: walletId,
          NamaKategori: 'Pemasukan ' + payload.NamaDompet,
          Tipe: 'PEMASUKAN',
          Ikon: 'fa-money-bill-wave',
          Warna: '#10b981',
          BudgetBulanan: 0,
          Urutan: 1,
          IsActive: 'TRUE'
        };
        const catOperasional = {
          CategoryID: 'CAT-' + walletId + '-SYS-OPS',
          WalletID: walletId,
          NamaKategori: 'Operasional',
          Tipe: 'PENGELUARAN',
          Ikon: 'fa-briefcase',
          Warna: '#0284c7',
          BudgetBulanan: 1000000,
          Urutan: 2,
          IsActive: 'TRUE',
          IsSystem: 'TRUE'
        };
        const catBagiHasil = {
          CategoryID: 'CAT-' + walletId + '-SYS-BGH',
          WalletID: walletId,
          NamaKategori: 'Bagi Hasil',
          Tipe: 'PENGELUARAN',
          Ikon: 'fa-hand-holding-dollar',
          Warna: '#0d9488',
          BudgetBulanan: 1000000,
          Urutan: 3,
          IsActive: 'TRUE',
          IsSystem: 'TRUE'
        };
        const catAdminBank = {
          CategoryID: 'CAT-' + walletId + '-SYS-ADM',
          WalletID: walletId,
          NamaKategori: 'Admin Bank',
          Tipe: 'PENGELUARAN',
          Ikon: 'fa-receipt',
          Warna: '#64748b',
          BudgetBulanan: 100000,
          Urutan: 4,
          IsActive: 'TRUE',
          IsSystem: 'TRUE'
        };
        this.allCategories.push(catPemasukan, catOperasional, catBagiHasil, catAdminBank);
      }
    }

    this.saveLocalData();

    try {
      await runApi('saveWallet', [payload, this.currentUser ? this.currentUser.Role : 'user']);
    } catch (e) {
      console.warn('Sync wallet ke cloud gagal/offline:', e);
    }

    this.isLoading = false;
    this.showWalletModal = false;

    // Otomatis beralih ke dompet baru
    if (!isEdit) {
      this.switchWallet(walletId);
    } else {
      this.refreshActiveWalletData();
    }

    Swal.fire({
      icon: 'success',
      title: isEdit ? 'Dompet Diperbarui!' : 'Dompet Baru Dibuat!',
      text: `Dompet "${payload.NamaDompet}" siap digunakan dengan data terpisah.`,
      timer: 1800,
      showConfirmButton: false
    });
  },

  async deleteWalletItem(wallet) {
    if (!this.canDeleteWallet) {
      Swal.fire({
        icon: 'error',
        title: 'Akses Ditolak',
        text: 'Peran Pengguna (User) tidak memiliki izin untuk menghapus dompet. Anda hanya dapat menambah atau mengedit dompet.'
      });
      return;
    }

    if (this.wallets.length <= 1) {
      Swal.fire({
        icon: 'warning',
        title: 'Tidak Bisa Dihapus',
        text: 'Minimal harus ada 1 dompet aktif di aplikasi DompetKu.'
      });
      return;
    }

    const confirm = await Swal.fire({
      title: `Hapus Dompet "${wallet.NamaDompet}"?`,
      text: `Seluruh akun keuangan, riwayat transaksi, dan catatan pindah dana di dalam dompet ini akan ikut terhapus permanen!`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      confirmButtonText: 'Ya, Hapus Dompet Ini',
      cancelButtonText: 'Batal'
    });

    if (!confirm.isConfirmed) return;

    this.isLoading = true;

    // Hapus data yang terikat dengan dompet ini
    this.wallets = this.wallets.filter(w => w.WalletID !== wallet.WalletID);
    this.allAccounts = this.allAccounts.filter(a => a.WalletID !== wallet.WalletID);
    this.allTransactions = this.allTransactions.filter(t => t.WalletID !== wallet.WalletID);
    this.allTransfers = this.allTransfers.filter(tr => tr.WalletID !== wallet.WalletID);
    this.allCategories = this.allCategories.filter(c => c.WalletID !== wallet.WalletID);

    // Jika dompet yang dihapus sedang aktif, pindah ke dompet lain
    if (this.activeWalletId === wallet.WalletID) {
      this.activeWalletId = this.wallets[0].WalletID;
      localStorage.setItem(ACTIVE_WALLET_KEY, this.activeWalletId);
    }

    this.refreshActiveWalletData();
    this.saveLocalData();

    try {
      await runApi('deleteWallet', [wallet.WalletID, this.currentUser ? this.currentUser.Role : 'user']);
    } catch (e) {}

    this.isLoading = false;

    Swal.fire({
      icon: 'success',
      title: 'Dompet Berhasil Dihapus',
      text: 'Data telah dibersihkan dan otomatis beralih ke dompet aktif lainnya.',
      timer: 1600,
      showConfirmButton: false
    });
  }
};
