// Role, Authorization, Multi-Wallet, User & Archive Getters
const authGetters = {
  // ================= GETTERS ROLE & OTORISASI =================
  get isSuperAdmin() {
    return this.currentUser && this.currentUser.Role === 'superadmin';
  },

  get isAdminOrSuper() {
    return this.currentUser && (this.currentUser.Role === 'superadmin' || this.currentUser.Role === 'admin');
  },

  get isUserRole() {
    return this.currentUser && this.currentUser.Role === 'user';
  },

  get canManageWallets() {
    return !!this.currentUser;
  },

  get canCreateWallet() {
    return this.isSuperAdmin; // Hanya Super Administrator yang dapat membuat dompet baru
  },

  get canEditWallet() {
    return !!this.currentUser;
  },

  get canDeleteWallet() {
    // Khusus untuk role 'user', tidak boleh hapus dompet
    return this.isAdminOrSuper;
  },

  get canDeleteAccount() {
    // Khusus untuk role 'user', tidak boleh hapus akun
    return this.isAdminOrSuper;
  },

  get canDeleteCategory() {
    // Khusus untuk role 'user', tidak boleh hapus kategori
    return this.isAdminOrSuper;
  },

  get canSwitchProfile() {
    return this.isSuperAdmin;
  },

  get hasMultipleWallets() {
    return this.isSuperAdmin || this.userAccessibleWallets.length > 1;
  },

  canAccessWallet(walletId) {
    if (this.isSuperAdmin) return true;
    if (!this.currentUser || !this.currentUser.AssignedWallets) return false;
    if (this.currentUser.AssignedWallets === '*') return true;
    const allowed = this.currentUser.AssignedWallets.split(',').map(s => s.trim());
    return allowed.includes(walletId);
  },

  get userAccessibleWallets() {
    return this.wallets.filter(w => this.canAccessWallet(w.WalletID));
  },

  get displayedWallets() {
    return this.isSuperAdmin ? this.wallets : this.userAccessibleWallets;
  },

  get activeWallet() {
    return this.wallets.find(w => w.WalletID === this.activeWalletId) || this.wallets[0] || {
      WalletID: 'WLT-1',
      NamaDompet: 'Dompet Utama',
      Ikon: 'fa-wallet',
      Warna: '#059669',
      Deskripsi: ''
    };
  },

  getWalletNetWorth(walletId) {
    return this.allAccounts
      .filter(a => (a.WalletID || 'WLT-1') === walletId && String(a.IsActive).toUpperCase() === 'TRUE')
      .reduce((sum, a) => sum + (Number(a.SaldoSekarang) || 0), 0);
  },

  getWalletAccountCount(walletId) {
    return this.allAccounts.filter(a => (a.WalletID || 'WLT-1') === walletId).length;
  },

  getWalletTxnCount(walletId) {
    return this.allTransactions.filter(t => (t.WalletID || 'WLT-1') === walletId).length;
  },

  // User Management Getters
  get superAdminCount() {
    return this.users.filter(u => u.Role === 'superadmin').length;
  },

  get adminCount() {
    return this.users.filter(u => u.Role === 'admin').length;
  },

  get regularUserCount() {
    return this.users.filter(u => u.Role === 'user').length;
  },

  get activeUserCount() {
    return this.users.filter(u => String(u.IsActive).toUpperCase() === 'TRUE').length;
  },

  get filteredUsers() {
    let list = this.users;
    if (this.userRoleFilter && this.userRoleFilter !== 'ALL') {
      list = list.filter(u => u.Role === this.userRoleFilter);
    }
    if (this.userSearchQuery && this.userSearchQuery.trim() !== '') {
      const q = this.userSearchQuery.toLowerCase();
      list = list.filter(u => 
        (u.FullName && u.FullName.toLowerCase().includes(q)) ||
        (u.Username && u.Username.toLowerCase().includes(q))
      );
    }
    return list;
  },

  // ================= GETTERS CADANGAN & ARSIP =================
  get availableYearsInActiveData() {
    const yearsSet = new Set();
    const currentY = new Date().getFullYear();
    yearsSet.add(currentY);
    if (this.selectedYear) yearsSet.add(Number(this.selectedYear));
    if (this.reportSelectedYear) yearsSet.add(Number(this.reportSelectedYear));
    this.allTransactions.forEach(t => {
      const y = this.extractYearFromStr(t.Tanggal);
      if (y) yearsSet.add(y);
    });
    this.allTransfers.forEach(tr => {
      const y = this.extractYearFromStr(tr.Tanggal);
      if (y) yearsSet.add(y);
    });
    return Array.from(yearsSet).sort((a, b) => b - a);
  },

  get archiveSummaryForSelectedYear() {
    const y = Number(this.selectedYearToArchive);
    const txnCount = this.allTransactions.filter(t => this.extractYearFromStr(t.Tanggal) === y).length;
    const trfCount = this.allTransfers.filter(tr => this.extractYearFromStr(tr.Tanggal) === y).length;
    return { txnCount, trfCount, year: y };
  }
};
