// Lifecycle, Theme, Wallet Switching & Local/Cloud Sync
const coreMethods = {
  // Inisialisasi Aplikasi
  async init() {
    // Setup global print cleanup
    window.addEventListener('afterprint', () => {
      document.body.classList.remove('is-printing-report');
    });

    // 1. Theme Setup
    const savedTheme = localStorage.getItem(THEME_KEY);
    this.isDarkMode = savedTheme === 'dark';
    this.applyTheme();

    // 2. Load Current User Session & Login State
    const loggedInFlag = localStorage.getItem('DOMPETKU_LOGGED_IN');
    const savedUser = localStorage.getItem(USER_KEY);
    if (loggedInFlag === 'true' && savedUser) {
      try {
        this.currentUser = JSON.parse(savedUser);
        this.isLoggedIn = true;
      } catch (e) {
        console.error('Error parse user session', e);
        this.isLoggedIn = false;
      }
    } else {
      this.isLoggedIn = false;
    }

    // 3. Load Local Data First (Instant UI)
    this.loadLocalData();
    this.ensureAllWalletsSystemCategories();
    this.syncTransferAdminTransactions();

    // 4. Set Active Wallet
    const savedWalletId = localStorage.getItem(ACTIVE_WALLET_KEY);
    if (savedWalletId && this.wallets.some(w => w.WalletID === savedWalletId)) {
      this.activeWalletId = savedWalletId;
    } else if (this.wallets.length > 0) {
      this.activeWalletId = this.wallets[0].WalletID;
    }

    // Verifikasi akses dompet user saat ini
    if (!this.canAccessWallet(this.activeWalletId)) {
      const firstAccessible = this.userAccessibleWallets[0];
      if (firstAccessible) {
        this.activeWalletId = firstAccessible.WalletID;
      }
    }

    // Jika user bukan superadmin dan berada pada tab khusus superadmin (users/backup), kembalikan ke dashboard
    if (!this.isSuperAdmin && (this.activeTab === 'users' || this.activeTab === 'backup')) {
      this.activeTab = 'dashboard';
    }

    // 5. Refresh data tampilan untuk dompet yang aktif & inisialisasi SPA Router
    this.refreshActiveWalletData();
    this.syncReportFiltersWithActive();
    this.initRouter();

    // Setup Alpine Watchers untuk Sinkronisasi Filter Aktif & URL Route
    if (typeof this.$watch === 'function') {
      this.$watch('selectedMonth', val => {
        this.reportSelectedMonth = val;
      });
      this.$watch('selectedYear', val => {
        this.reportSelectedYear = val;
      });
      this.$watch('activeWalletId', () => {
        if (this.reportWalletId !== 'ALL' && !this.canAccessWallet(this.reportWalletId)) {
          this.reportWalletId = 'CURRENT';
        }
        this.resetTabScrollPositions();
        this.scrollWindowInstant(0);
      });
      this.$watch('filterAccount', () => {
        if (this.activeTab !== 'transactions') {
          this.resetTabScrollPositions('transactions');
        }
      });
      this.$watch('selectedArchiveYear', () => {
        if (this.activeTab !== 'transactions') {
          this.resetTabScrollPositions('transactions');
        }
      });
      this.$watch('activeTab', tab => {
        if (tab === 'reports') {
          this.syncReportFiltersWithActive();
        }
        if (!this._isHandlingPopState && this.isLoggedIn) {
          this.syncUrlWithState({ replace: false });
        }
        if (this.isLoggedIn) {
          this.restoreTabScroll(tab);
        }
      });
      this.$watch('isLoggedIn', loggedIn => {
        this.resetTabScrollPositions();
        this.scrollWindowInstant(0);
        if (this._isHandlingPopState) return;
        if (loggedIn) {
          if (this._pendingRouteAfterLogin) {
            const pending = this._pendingRouteAfterLogin;
            this._pendingRouteAfterLogin = null;
            const pendingTab = ROUTE_TO_TAB[pending];
            if (pendingTab && this.isTabAllowedForCurrentUser(pendingTab)) {
              this.activeTab = pendingTab;
              this.updateBrowserUrl(pending, { replace: false });
              return;
            }
          }
          this.syncUrlWithState({ replace: false });
        } else {
          this.updateBrowserUrl('/login', { replace: false });
        }
      });
    }

    // 6. Sync from Cloud jika tersedia
    await this.syncFromCloud();
    await this.loadArchiveYears();

    // 7. Reset Form Models
    this.resetTxnForm();
    this.resetTransferForm();
    this.resetAccountForm();
  },

  applyTheme() {
    if (this.isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem(THEME_KEY, this.isDarkMode ? 'dark' : 'light');
  },

  toggleTheme() {
    this.isDarkMode = !this.isDarkMode;
    this.applyTheme();
  },

  // REFRESH DATA SESUAI DOMPET AKTIF
  refreshActiveWalletData() {
    const wId = this.activeWalletId;
    
    this.accounts = this.allAccounts.filter(a => (a.WalletID || 'WLT-1') === wId);

    if (this.selectedArchiveYear && this.archiveData) {
      this.transactions = (this.archiveData.transactions || []).filter(t => (t.WalletID || 'WLT-1') === wId);
      this.transfers = (this.archiveData.transfers || []).filter(tr => (tr.WalletID || 'WLT-1') === wId);
    } else {
      this.transactions = this.allTransactions.filter(t => (t.WalletID || 'WLT-1') === wId);
      this.transfers = this.allTransfers.filter(tr => (tr.WalletID || 'WLT-1') === wId);
    }
    
    // Kategori: tampilkan kategori khusus dompet ini ATAU kategori global ('*')
    this.categories = this.allCategories.filter(c => (!c.WalletID || c.WalletID === '*' || c.WalletID === wId));
  },

  // BERALIH DOMPET (SWITCH WALLET)
  switchWallet(walletId) {
    if (!this.canAccessWallet(walletId)) {
      Swal.fire({
        icon: 'error',
        title: 'Akses Ditolak',
        text: 'Anda tidak memiliki hak akses untuk membuka dompet ini.'
      });
      return;
    }

    const targetWallet = this.wallets.find(w => w.WalletID === walletId);
    if (!targetWallet) return;

    this.activeWalletId = walletId;
    localStorage.setItem(ACTIVE_WALLET_KEY, walletId);
    
    this.filterAccount = '';
    this.filterCategory = '';
    this.refreshActiveWalletData();

    this.showWalletSwitcherDropdown = false;
    this.showManageWalletsModal = false;

    Swal.fire({
      icon: 'success',
      title: 'Beralih Dompet!',
      text: `Sekarang aktif di ${targetWallet.NamaDompet}.`,
      timer: 1500,
      showConfirmButton: false
    });
  },

  // INISIALISASI DATA LOCALSTORAGE
  loadLocalData() {
    const stored = localStorage.getItem(CACHE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        this.wallets = parsed.wallets || [];
        this.users = parsed.users || [];
        this.allAccounts = parsed.allAccounts || parsed.accounts || [];
        this.allTransactions = parsed.allTransactions || parsed.transactions || [];
        this.allTransfers = parsed.allTransfers || parsed.transfers || [];
        this.allCategories = parsed.allCategories || parsed.categories || [];
        this.settings = parsed.settings || {};
        this.monthlyProfits = parsed.monthlyProfits || [];
        this.reportSelectedCategoryIds = parsed.reportSelectedCategoryIds || [];
        if (!this.reportSelectedCategoryIds || this.reportSelectedCategoryIds.length === 0) {
          try {
            const savedCats = localStorage.getItem('DOMPETKU_REPORT_SELECTED_CATS');
            if (savedCats) this.reportSelectedCategoryIds = JSON.parse(savedCats);
          } catch (e) {}
        }

        // Pastikan kategori operasional baku sistem (Operasional, Bagi Hasil, Admin Bank) tersedia di seluruh dompet
        this.ensureAllWalletsSystemCategories();
        this.syncTransferAdminTransactions();

        if ((!this.monthlyProfits || this.monthlyProfits.length === 0) && this.settings) {
          try {
            let raw = null;
            if (Array.isArray(this.settings)) {
              const found = this.settings.find(s => s.SettingKey === 'MONTHLY_PROFITS');
              if (found) raw = found.SettingValue;
            } else if (this.settings.MONTHLY_PROFITS) {
              raw = this.settings.MONTHLY_PROFITS;
            }
            if (raw) {
              this.monthlyProfits = typeof raw === 'string' ? JSON.parse(raw) : raw;
            }
          } catch (e) {}
        }

        // Muat konfigurasi bagi hasil dari local storage atau settings
        try {
          const savedSharing = localStorage.getItem('DOMPETKU_PROFIT_SHARING_CONFIG');
          if (savedSharing) {
            this.profitSharingConfig = JSON.parse(savedSharing);
          } else if (parsed && parsed.profitSharingConfig) {
            this.profitSharingConfig = parsed.profitSharingConfig;
          } else if (this.settings) {
            let rawSharing = null;
            if (Array.isArray(this.settings)) {
              const foundSharing = this.settings.find(s => s.SettingKey === 'PROFIT_SHARING_CONFIG');
              if (foundSharing) rawSharing = foundSharing.SettingValue;
            } else if (this.settings.PROFIT_SHARING_CONFIG) {
              rawSharing = this.settings.PROFIT_SHARING_CONFIG;
            }
            if (rawSharing) {
              this.profitSharingConfig = typeof rawSharing === 'string' ? JSON.parse(rawSharing) : rawSharing;
            }
          }
        } catch (e) {}

        if (!this.monthlyProfits || this.monthlyProfits.length === 0) {
          this.seedDefaultMonthlyProfits();
        }

        // Pastikan data memiliki WalletID jika migrasi dari versi lama
        this.allAccounts.forEach(a => { if (!a.WalletID) a.WalletID = 'WLT-1'; });
        this.allTransactions.forEach(t => { if (!t.WalletID) t.WalletID = 'WLT-1'; });
        this.allTransfers.forEach(tr => { if (!tr.WalletID) tr.WalletID = 'WLT-1'; });
        this.allCategories.forEach(c => { if (!c.WalletID) c.WalletID = '*'; });

        if (this.wallets.length === 0) {
          this.seedDefaultWallets();
        }
        if (this.users.length === 0) {
          this.seedDefaultUsers();
        }

        this.ensureAllWalletsSystemCategories();
        this.syncTransferAdminTransactions();
        return;
      } catch (e) {
        console.error('Error parse local storage', e);
      }
    }

    // Default Seed Data Lengkap (Multi-Dompet & Multi-User)
    this.seedDefaultWallets();
    this.seedDefaultUsers();
    this.seedDefaultFinancialData();
    this.ensureAllWalletsSystemCategories();
    this.syncTransferAdminTransactions();
  },

  saveLocalData() {
    const payload = {
      wallets: this.wallets,
      users: this.users,
      allAccounts: this.allAccounts,
      allTransactions: this.allTransactions,
      allTransfers: this.allTransfers,
      allCategories: this.allCategories,
      settings: this.settings,
      monthlyProfits: this.monthlyProfits,
      reportSelectedCategoryIds: this.reportSelectedCategoryIds,
      profitSharingConfig: this.profitSharingConfig
    };
    localStorage.setItem('DOMPETKU_REPORT_SELECTED_CATS', JSON.stringify(this.reportSelectedCategoryIds));
    localStorage.setItem('DOMPETKU_PROFIT_SHARING_CONFIG', JSON.stringify(this.profitSharingConfig));
    localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
  },

  async syncFromCloud() {
    try {
      const res = await runApi('getAllData', [this.isSuperAdmin || this.isAdminOrSuper]);
      if (res && res.wallets && res.wallets.length > 0) {
        this.wallets = res.wallets;
        if (res.users && res.users.length > 0) {
          this.users = res.users;
        }
        this.allAccounts = res.accounts || [];
        this.allTransactions = res.transactions || [];
        this.allTransfers = res.transfers || [];
        this.allCategories = res.categories || [];
        this.settings = res.settings || {};
        try {
          let raw = null;
          if (Array.isArray(this.settings)) {
            const found = this.settings.find(s => s.SettingKey === 'MONTHLY_PROFITS');
            if (found) raw = found.SettingValue;
          } else if (this.settings.MONTHLY_PROFITS) {
            raw = this.settings.MONTHLY_PROFITS;
          }
          if (raw) {
            this.monthlyProfits = typeof raw === 'string' ? JSON.parse(raw) : raw;
          }
        } catch (e) {}

        try {
          let rawSharing = null;
          if (Array.isArray(this.settings)) {
            const foundSharing = this.settings.find(s => s.SettingKey === 'PROFIT_SHARING_CONFIG');
            if (foundSharing) rawSharing = foundSharing.SettingValue;
          } else if (this.settings.PROFIT_SHARING_CONFIG) {
            rawSharing = this.settings.PROFIT_SHARING_CONFIG;
          }
          if (rawSharing) {
            this.profitSharingConfig = typeof rawSharing === 'string' ? JSON.parse(rawSharing) : rawSharing;
          }
        } catch (e) {}
        this.backendStatus = 'connected';
        
        this.ensureAllWalletsSystemCategories();
        this.syncTransferAdminTransactions();
        this.refreshActiveWalletData();
        this.saveLocalData();
        await this.loadArchiveYears();
      } else {
        this.backendStatus = 'local';
        await this.loadArchiveYears();
      }
    } catch (err) {
      console.warn('Gagal sync backend Apps Script, mode offline aktif:', err);
      this.backendStatus = 'local';
      await this.loadArchiveYears();
    }
  }
};
