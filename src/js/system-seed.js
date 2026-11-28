// System Categories & Default Demo Seeders
const systemSeedMethods = {
  // ===== SYSTEM CATEGORIES (KATEGORI BAKU SISTEM) =====
  isSystemCategory(cat) {
    if (!cat) return false;
    if (String(cat.IsSystem).toUpperCase() === 'TRUE') return true;
    const n = (cat.NamaKategori || '').trim().toLowerCase();
    return n === 'operasional' || n === 'bagi hasil' || n === 'admin bank' ||
           n === 'biaya admin' || n === 'biaya admin bank' || n === 'biaya admin transfer';
  },

  getAdminBankCategory(walletId) {
    const wId = walletId || this.activeWalletId || 'WLT-1';
    let cat = this.allCategories.find(c => {
      if (c.Tipe !== 'PENGELUARAN') return false;
      if (c.WalletID !== wId && c.WalletID !== '*') return false;
      const n = (c.NamaKategori || '').trim().toLowerCase();
      return n === 'admin bank' || n.includes('admin');
    });
    if (!cat) {
      cat = {
        CategoryID: 'CAT-' + wId + '-SYS-ADM',
        WalletID: wId,
        NamaKategori: 'Admin Bank',
        Tipe: 'PENGELUARAN',
        Ikon: 'fa-receipt',
        Warna: '#64748b',
        BudgetBulanan: 100000,
        Urutan: 99,
        IsActive: 'TRUE',
        IsSystem: 'TRUE'
      };
      this.allCategories.push(cat);
      this.saveLocalData();
    }
    return cat;
  },

  ensureWalletSystemCategories(walletId) {
    const wId = walletId || this.activeWalletId || 'WLT-1';
    if (!wId) return;

    const sysDefs = [
      { key: 'operasional', name: 'Operasional', icon: 'fa-briefcase', color: '#0284c7', budget: 1000000 },
      { key: 'bagi_hasil', name: 'Bagi Hasil', icon: 'fa-hand-holding-dollar', color: '#0d9488', budget: 1000000 },
      { key: 'admin_bank', name: 'Admin Bank', icon: 'fa-receipt', color: '#64748b', budget: 100000 }
    ];

    let changed = false;
    sysDefs.forEach((def, idx) => {
      let existing = this.allCategories.find(c => {
        if (c.Tipe !== 'PENGELUARAN') return false;
        if (c.WalletID !== wId && c.WalletID !== '*') return false;
        const n = (c.NamaKategori || '').trim().toLowerCase();
        if (def.key === 'operasional') return n === 'operasional' || n.startsWith('operasional');
        if (def.key === 'bagi_hasil') return n === 'bagi hasil' || n.includes('bagi hasil') || n.includes('dividen') || n.includes('profit sharing');
        if (def.key === 'admin_bank') return n === 'admin bank' || n.includes('admin');
        return false;
      });

      if (existing) {
        existing.IsSystem = 'TRUE';
        if (def.key === 'admin_bank' && existing.NamaKategori !== 'Admin Bank') {
          existing.NamaKategori = 'Admin Bank';
          changed = true;
        } else if (def.key === 'operasional' && (existing.NamaKategori === 'Operasional & Toko' || existing.NamaKategori === 'Operasional & Listrik Toko')) {
          existing.NamaKategori = 'Operasional';
          changed = true;
        } else if (def.key === 'bagi_hasil' && (existing.NamaKategori === 'Bagi Hasil & Dividen' || existing.NamaKategori === 'Bagi Hasil / Dividen' || existing.NamaKategori === 'Bagi Hasil & Investasi')) {
          existing.NamaKategori = 'Bagi Hasil';
          changed = true;
        }
      } else {
        this.allCategories.push({
          CategoryID: `CAT-${wId}-SYS-${def.key.toUpperCase()}`,
          WalletID: wId,
          NamaKategori: def.name,
          Tipe: 'PENGELUARAN',
          Ikon: def.icon,
          Warna: def.color,
          BudgetBulanan: def.budget,
          Urutan: 90 + idx,
          IsActive: 'TRUE',
          IsSystem: 'TRUE'
        });
        changed = true;
      }
    });

    if (changed) {
      this.saveLocalData();
    }
  },

  ensureAllWalletsSystemCategories() {
    const walletList = (this.wallets && this.wallets.length > 0) ? this.wallets : [{ WalletID: 'WLT-1' }, { WalletID: 'WLT-2' }];
    walletList.forEach(w => {
      this.ensureWalletSystemCategories(w.WalletID);
    });
  },

  syncTransferAdminTransactions() {
    if (!this.allTransfers || !Array.isArray(this.allTransfers)) return;
    let updated = false;

    this.allTransfers.forEach(tr => {
      const fee = Number(tr.BiayaAdmin) || 0;
      const admTxnId = 'TXN-ADM-' + tr.TransferID;
      const existingTxn = this.allTransactions.find(t => t.TransactionID === admTxnId);

      if (fee > 0) {
        const wId = tr.WalletID || 'WLT-1';
        const adminCat = this.getAdminBankCategory(wId);
        const catId = adminCat ? adminCat.CategoryID : 'CAT-OUT-7';
        const fromAcc = this.allAccounts.find(a => a.AccountID === tr.FromAccountID);
        const toAcc = this.allAccounts.find(a => a.AccountID === tr.ToAccountID);
        const fromName = fromAcc ? fromAcc.NamaAkun : 'Akun Asal';
        const toName = toAcc ? toAcc.NamaAkun : 'Akun Tujuan';
        const desc = `Biaya Admin Transfer (${fromName} → ${toName})`;

        if (existingTxn) {
          if (Number(existingTxn.Nominal) !== fee || existingTxn.CategoryID !== catId || existingTxn.AccountID !== tr.FromAccountID) {
            existingTxn.Nominal = fee;
            existingTxn.CategoryID = catId;
            existingTxn.AccountID = tr.FromAccountID;
            existingTxn.Tanggal = tr.Tanggal;
            existingTxn.WalletID = wId;
            existingTxn.Deskripsi = desc;
            existingTxn.IsSystem = 'TRUE';
            existingTxn.IsTransferAdmin = true;
            updated = true;
          }
        } else {
          this.allTransactions.push({
            TransactionID: admTxnId,
            WalletID: wId,
            Tanggal: tr.Tanggal,
            TipeTransaksi: 'PENGELUARAN',
            AccountID: tr.FromAccountID,
            CategoryID: catId,
            Nominal: fee,
            Deskripsi: desc,
            BuktiUrl: '',
            KasirUsername: tr.KasirUsername || 'superadmin',
            IsSystem: 'TRUE',
            IsTransferAdmin: true
          });
          updated = true;
        }
      } else if (fee === 0 && existingTxn) {
        this.allTransactions = this.allTransactions.filter(t => t.TransactionID !== admTxnId);
        updated = true;
      }
    });

    if (updated) {
      this.saveLocalData();
    }
  },

  seedDefaultWallets() {
    this.wallets = [
      {
        WalletID: 'WLT-1',
        NamaDompet: 'Dompet Pribadi',
        Deskripsi: 'Keuangan Sehari-hari & Personal',
        Ikon: 'fa-wallet',
        Warna: '#059669',
        OwnerUserID: 'superadmin',
        IsActive: 'TRUE',
        CreatedAt: '01/10/2026'
      },
      {
        WalletID: 'WLT-2',
        NamaDompet: 'Bisnis & Toko',
        Deskripsi: 'Operasional Toko & Penjualan',
        Ikon: 'fa-shop',
        Warna: '#2563eb',
        OwnerUserID: 'superadmin',
        IsActive: 'TRUE',
        CreatedAt: '01/10/2026'
      }
    ];
  },

  seedDefaultUsers() {
    this.users = [
      {
        UserID: 'USR-1',
        Username: 'superadmin',
        Role: 'superadmin',
        FullName: 'Super Administrator',
        Password: 'admin123',
        Pin: '123456',
        IsActive: 'TRUE',
        AssignedWallets: '*'
      },
      {
        UserID: 'USR-2',
        Username: 'manajer_toko',
        Role: 'admin',
        FullName: 'Manajer Toko',
        Password: 'toko123',
        Pin: '123456',
        IsActive: 'TRUE',
        AssignedWallets: 'WLT-2'
      },
      {
        UserID: 'USR-3',
        Username: 'kasir_pribadi',
        Role: 'user',
        FullName: 'Kasir Pribadi',
        Password: 'kasir123',
        Pin: '123456',
        IsActive: 'TRUE',
        AssignedWallets: 'WLT-1'
      },
      {
        UserID: 'USR-4',
        Username: 'kasir_toko',
        Role: 'user',
        FullName: 'Kasir Toko',
        Password: 'toko123',
        Pin: '123456',
        IsActive: 'TRUE',
        AssignedWallets: 'WLT-2'
      }
    ];
  },

  seedDefaultFinancialData() {
    // 1. Akun untuk Dompet Pribadi (WLT-1) & Bisnis (WLT-2)
    this.allAccounts = [
      // Dompet Pribadi (WLT-1)
      { AccountID: 'ACC-1', WalletID: 'WLT-1', NamaAkun: 'Dompet Tunai', TipeAkun: 'TUNAI', NomorAkun: 'Uang Fisik', SaldoAwal: 500000, SaldoSekarang: 425000, Warna: '#059669', Ikon: 'fa-wallet', IsActive: 'TRUE' },
      { AccountID: 'ACC-2', WalletID: 'WLT-1', NamaAkun: 'BCA Utama', TipeAkun: 'BANK', NomorAkun: '1234-5678-90', SaldoAwal: 5000000, SaldoSekarang: 6850000, Warna: '#2563eb', Ikon: 'fa-building-columns', IsActive: 'TRUE' },
      { AccountID: 'ACC-3', WalletID: 'WLT-1', NamaAkun: 'GoPay & DANA', TipeAkun: 'EWALLET', NomorAkun: '0812-3456-7890', SaldoAwal: 250000, SaldoSekarang: 380000, Warna: '#0284c7', Ikon: 'fa-mobile-screen', IsActive: 'TRUE' },
      { AccountID: 'ACC-4', WalletID: 'WLT-1', NamaAkun: 'Investasi Bibit', TipeAkun: 'INVESTASI', NomorAkun: 'Bibit Portofolio', SaldoAwal: 10000000, SaldoSekarang: 10500000, Warna: '#7c3aed', Ikon: 'fa-chart-line', IsActive: 'TRUE' },
      // Bisnis & Toko (WLT-2)
      { AccountID: 'ACC-B1', WalletID: 'WLT-2', NamaAkun: 'Kas Tunai Toko', TipeAkun: 'TUNAI', NomorAkun: 'Laci Kasir Toko', SaldoAwal: 1500000, SaldoSekarang: 1720000, Warna: '#059669', Ikon: 'fa-cash-register', IsActive: 'TRUE' },
      { AccountID: 'ACC-B2', WalletID: 'WLT-2', NamaAkun: 'Mandiri Bisnis', TipeAkun: 'BANK', NomorAkun: '9876-5432-10', SaldoAwal: 14800000, SaldoSekarang: 16200000, Warna: '#2563eb', Ikon: 'fa-building-columns', IsActive: 'TRUE' },
      { AccountID: 'ACC-B3', WalletID: 'WLT-2', NamaAkun: 'QRIS Merchant', TipeAkun: 'EWALLET', NomorAkun: '0899-1234-567', SaldoAwal: 3200000, SaldoSekarang: 4150000, Warna: '#0284c7', Ikon: 'fa-qrcode', IsActive: 'TRUE' }
    ];

    // 2. Kategori Dompet Pribadi & Bisnis
    this.allCategories = [
      // Kategori Pribadi (WLT-1)
      { CategoryID: 'CAT-IN-1', WalletID: 'WLT-1', NamaKategori: 'Gaji Bulanan', Tipe: 'PEMASUKAN', Ikon: 'fa-money-bill-wave', Warna: '#10b981', BudgetBulanan: 0, Urutan: 1, IsActive: 'TRUE' },
      { CategoryID: 'CAT-IN-2', WalletID: 'WLT-1', NamaKategori: 'Bonus & Freelance', Tipe: 'PEMASUKAN', Ikon: 'fa-gift', Warna: '#059669', BudgetBulanan: 0, Urutan: 2, IsActive: 'TRUE' },
      { CategoryID: 'CAT-IN-3', WalletID: 'WLT-1', NamaKategori: 'Hasil Investasi', Tipe: 'PEMASUKAN', Ikon: 'fa-arrow-trend-up', Warna: '#10b981', BudgetBulanan: 0, Urutan: 3, IsActive: 'TRUE' },
      { CategoryID: 'CAT-OUT-1', WalletID: 'WLT-1', NamaKategori: 'Makanan & Kopi', Tipe: 'PENGELUARAN', Ikon: 'fa-utensils', Warna: '#f97316', BudgetBulanan: 1800000, Urutan: 4, IsActive: 'TRUE' },
      { CategoryID: 'CAT-OUT-2', WalletID: 'WLT-1', NamaKategori: 'Transport & Bensin', Tipe: 'PENGELUARAN', Ikon: 'fa-car', Warna: '#0284c7', BudgetBulanan: 500000, Urutan: 5, IsActive: 'TRUE' },
      { CategoryID: 'CAT-OUT-3', WalletID: 'WLT-1', NamaKategori: 'Belanja Bulanan', Tipe: 'PENGELUARAN', Ikon: 'fa-cart-shopping', Warna: '#e11d48', BudgetBulanan: 1200000, Urutan: 6, IsActive: 'TRUE' },
      { CategoryID: 'CAT-OUT-4', WalletID: 'WLT-1', NamaKategori: 'Tagihan & Langganan', Tipe: 'PENGELUARAN', Ikon: 'fa-bolt', Warna: '#eab308', BudgetBulanan: 750000, Urutan: 7, IsActive: 'TRUE' },
      { CategoryID: 'CAT-OUT-5', WalletID: 'WLT-1', NamaKategori: 'Hiburan & Hobi', Tipe: 'PENGELUARAN', Ikon: 'fa-gamepad', Warna: '#8b5cf6', BudgetBulanan: 400000, Urutan: 8, IsActive: 'TRUE' },
      // Kategori Sistem Baku WLT-1
      { CategoryID: 'CAT-OUT-SYS-1', WalletID: 'WLT-1', NamaKategori: 'Operasional', Tipe: 'PENGELUARAN', Ikon: 'fa-briefcase', Warna: '#0284c7', BudgetBulanan: 500000, Urutan: 9, IsActive: 'TRUE', IsSystem: 'TRUE' },
      { CategoryID: 'CAT-OUT-SYS-2', WalletID: 'WLT-1', NamaKategori: 'Bagi Hasil', Tipe: 'PENGELUARAN', Ikon: 'fa-hand-holding-dollar', Warna: '#0d9488', BudgetBulanan: 500000, Urutan: 10, IsActive: 'TRUE', IsSystem: 'TRUE' },
      { CategoryID: 'CAT-OUT-7', WalletID: 'WLT-1', NamaKategori: 'Admin Bank', Tipe: 'PENGELUARAN', Ikon: 'fa-receipt', Warna: '#64748b', BudgetBulanan: 50000, Urutan: 11, IsActive: 'TRUE', IsSystem: 'TRUE' },
      // Kategori Bisnis Toko (WLT-2)
      { CategoryID: 'CAT-B-IN-1', WalletID: 'WLT-2', NamaKategori: 'Penjualan Produk', Tipe: 'PEMASUKAN', Ikon: 'fa-bag-shopping', Warna: '#10b981', BudgetBulanan: 0, Urutan: 1, IsActive: 'TRUE' },
      { CategoryID: 'CAT-B-IN-2', WalletID: 'WLT-2', NamaKategori: 'Jasa & Konsultasi', Tipe: 'PEMASUKAN', Ikon: 'fa-handshake', Warna: '#059669', BudgetBulanan: 0, Urutan: 2, IsActive: 'TRUE' },
      { CategoryID: 'CAT-B-OUT-1', WalletID: 'WLT-2', NamaKategori: 'Kulakan & Stok Barang', Tipe: 'PENGELUARAN', Ikon: 'fa-boxes-stacked', Warna: '#e11d48', BudgetBulanan: 10000000, Urutan: 3, IsActive: 'TRUE' },
      // Kategori Sistem Baku WLT-2
      { CategoryID: 'CAT-B-OUT-2', WalletID: 'WLT-2', NamaKategori: 'Operasional', Tipe: 'PENGELUARAN', Ikon: 'fa-briefcase', Warna: '#0284c7', BudgetBulanan: 1500000, Urutan: 4, IsActive: 'TRUE', IsSystem: 'TRUE' },
      { CategoryID: 'CAT-B-OUT-3', WalletID: 'WLT-2', NamaKategori: 'Gaji Karyawan', Tipe: 'PENGELUARAN', Ikon: 'fa-users', Warna: '#8b5cf6', BudgetBulanan: 4000000, Urutan: 5, IsActive: 'TRUE' },
      { CategoryID: 'CAT-B-OUT-4', WalletID: 'WLT-2', NamaKategori: 'Promosi & Iklan', Tipe: 'PENGELUARAN', Ikon: 'fa-bullhorn', Warna: '#f97316', BudgetBulanan: 1000000, Urutan: 6, IsActive: 'TRUE' },
      { CategoryID: 'CAT-B-OUT-5', WalletID: 'WLT-2', NamaKategori: 'Admin Bank', Tipe: 'PENGELUARAN', Ikon: 'fa-receipt', Warna: '#64748b', BudgetBulanan: 100000, Urutan: 7, IsActive: 'TRUE', IsSystem: 'TRUE' },
      { CategoryID: 'CAT-B-OUT-6', WalletID: 'WLT-2', NamaKategori: 'Bagi Hasil', Tipe: 'PENGELUARAN', Ikon: 'fa-hand-holding-dollar', Warna: '#0d9488', BudgetBulanan: 2500000, Urutan: 8, IsActive: 'TRUE', IsSystem: 'TRUE' }
    ];

    // 3. Transaksi Demo Dompet Pribadi (WLT-1) & Bisnis (WLT-2)
    this.allTransactions = [
      // WLT-1
      { TransactionID: 'TXN-101', WalletID: 'WLT-1', Tanggal: '01/10/2026 09:00', TipeTransaksi: 'PEMASUKAN', AccountID: 'ACC-2', CategoryID: 'CAT-IN-1', Nominal: 6000000, Deskripsi: 'Gaji Bulanan Oktober', BuktiUrl: '', KasirUsername: 'superadmin' },
      { TransactionID: 'TXN-102', WalletID: 'WLT-1', Tanggal: '02/10/2026 13:15', TipeTransaksi: 'PENGELUARAN', AccountID: 'ACC-1', CategoryID: 'CAT-OUT-1', Nominal: 75000, Deskripsi: 'Makan siang & es kopi', BuktiUrl: '', KasirUsername: 'superadmin' },
      { TransactionID: 'TXN-103', WalletID: 'WLT-1', Tanggal: '03/10/2026 19:40', TipeTransaksi: 'PENGELUARAN', AccountID: 'ACC-2', CategoryID: 'CAT-OUT-4', Nominal: 350000, Deskripsi: 'Bayar Listrik & Internet WiFi', BuktiUrl: '', KasirUsername: 'superadmin' },
      // WLT-2
      { TransactionID: 'TXN-B201', WalletID: 'WLT-2', Tanggal: '02/10/2026 10:30', TipeTransaksi: 'PEMASUKAN', AccountID: 'ACC-B3', CategoryID: 'CAT-B-IN-1', Nominal: 3500000, Deskripsi: 'Penjualan Grosir Toko via QRIS', BuktiUrl: '', KasirUsername: 'kasir' },
      { TransactionID: 'TXN-B202', WalletID: 'WLT-2', Tanggal: '04/10/2026 14:00', TipeTransaksi: 'PENGELUARAN', AccountID: 'ACC-B2', CategoryID: 'CAT-B-OUT-1', Nominal: 2100000, Deskripsi: 'Restock Kulakan Barang Grosir', BuktiUrl: '', KasirUsername: 'admin' },
      { TransactionID: 'TXN-B203', WalletID: 'WLT-2', Tanggal: '05/10/2026 17:45', TipeTransaksi: 'PENGELUARAN', AccountID: 'ACC-B1', CategoryID: 'CAT-B-OUT-2', Nominal: 280000, Deskripsi: 'Kebersihan & Listrik Ruko Toko', BuktiUrl: '', KasirUsername: 'kasir' },
      { TransactionID: 'TXN-B204', WalletID: 'WLT-2', Tanggal: '06/10/2026 10:00', TipeTransaksi: 'PENGELUARAN', AccountID: 'ACC-B2', CategoryID: 'CAT-B-OUT-3', Nominal: 3500000, Deskripsi: 'Gaji Karyawan Toko Bulan Oktober', BuktiUrl: '', KasirUsername: 'admin' },
      { TransactionID: 'TXN-B205', WalletID: 'WLT-2', Tanggal: '07/10/2026 14:15', TipeTransaksi: 'PENGELUARAN', AccountID: 'ACC-B3', CategoryID: 'CAT-B-OUT-5', Nominal: 35000, Deskripsi: 'Biaya Admin Bank & Fee EDC', BuktiUrl: '', KasirUsername: 'kasir' },
      { TransactionID: 'TXN-B206', WalletID: 'WLT-2', Tanggal: '08/10/2026 16:30', TipeTransaksi: 'PENGELUARAN', AccountID: 'ACC-B2', CategoryID: 'CAT-B-OUT-6', Nominal: 1200000, Deskripsi: 'Bagi Hasil Mitra Pengelola Toko', BuktiUrl: '', KasirUsername: 'admin' }
    ];

    // 4. Transfer Demo
    this.allTransfers = [
      { TransferID: 'TRF-301', WalletID: 'WLT-1', Tanggal: '04/10/2026 11:20', FromAccountID: 'ACC-2', ToAccountID: 'ACC-3', Nominal: 200000, BiayaAdmin: 1000, TotalKeluar: 201000, Catatan: 'Top up saldo GoPay dari BCA', KasirUsername: 'superadmin' },
      { TransferID: 'TRF-B401', WalletID: 'WLT-2', Tanggal: '06/10/2026 16:00', FromAccountID: 'ACC-B1', ToAccountID: 'ACC-B2', Nominal: 500000, BiayaAdmin: 0, TotalKeluar: 500000, Catatan: 'Setor Kas Tunai Toko ke Rekening Bisnis', KasirUsername: 'admin' }
    ];

    // 5. Catatan Laba Bulanan Demo
    this.seedDefaultMonthlyProfits();

    this.saveLocalData();
  },

  seedDefaultMonthlyProfits() {
    const curYear = new Date().getFullYear();
    const curMonth = new Date().getMonth();
    this.monthlyProfits = [
      {
        id: 'PRF-DEMO-1',
        walletId: 'WLT-1',
        month: curMonth,
        year: curYear,
        nominal: 15000000,
        catatan: 'Catatan Laba Usaha & Pribadi Bulan Berjalan',
        updatedAt: '01/10/2026 09:00'
      },
      {
        id: 'PRF-DEMO-2',
        walletId: 'WLT-2',
        month: curMonth,
        year: curYear,
        nominal: 28000000,
        catatan: 'Estimasi Laba Penjualan Toko & Grosir',
        updatedAt: '01/10/2026 10:00'
      }
    ];
  }
};
