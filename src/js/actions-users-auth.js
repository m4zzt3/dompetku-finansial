// User Management, Switch Profile, Login & Logout Actions
const userAuthActions = {
  // ================= USER MANAGEMENT (SUPERADMIN) ACTIONS =================
  openAddUserModal() {
    const defaultWallet = this.activeWalletId || (this.wallets.length > 0 ? this.wallets[0].WalletID : '');
    this.userForm = {
      UserID: '',
      Username: '',
      FullName: '',
      Password: '',
      Role: 'user',
      Pin: '123456',
      IsActive: 'TRUE',
      authMode: 'custom', // 'all' (Akses Semua) | 'custom' (Pilih Dompet)
      AssignedWallets: defaultWallet ? [defaultWallet] : []
    };
    this.showUserModal = true;
  },

  openEditUserModal(user) {
    const assigned = (!user.AssignedWallets || user.AssignedWallets === '*')
      ? ['*']
      : user.AssignedWallets.split(',').map(s => s.trim()).filter(Boolean);

    const isAll = assigned.includes('*') || user.Role === 'superadmin';

    this.userForm = {
      UserID: user.UserID,
      Username: user.Username,
      FullName: user.FullName,
      Password: '', // opsional ganti password
      Role: user.Role || 'user',
      Pin: user.Pin || '123456',
      IsActive: user.IsActive || 'TRUE',
      authMode: isAll ? 'all' : 'custom',
      AssignedWallets: isAll ? ['*'] : assigned
    };
    this.showUserModal = true;
  },

  setAuthMode(mode) {
    this.userForm.authMode = mode;
    if (mode === 'all') {
      this.userForm.AssignedWallets = ['*'];
    } else {
      const currentCustom = (this.userForm.AssignedWallets || []).filter(id => id !== '*');
      if (currentCustom.length > 0) {
        this.userForm.AssignedWallets = currentCustom;
      } else {
        const def = this.activeWalletId || (this.wallets.length > 0 ? this.wallets[0].WalletID : '');
        this.userForm.AssignedWallets = def ? [def] : [];
      }
    }
  },

  toggleWalletAssignment(wId) {
    if (this.userForm.authMode === 'all') {
      this.userForm.authMode = 'custom';
    }
    let current = (this.userForm.AssignedWallets || []).filter(id => id !== '*');
    if (current.includes(wId)) {
      current = current.filter(id => id !== wId);
    } else {
      current.push(wId);
    }
    this.userForm.AssignedWallets = current;
  },

  async submitUser() {
    if (!this.userForm.Username.trim()) {
      Swal.fire({ icon: 'warning', title: 'Username Wajib Diisi' });
      return;
    }
    if (!this.userForm.FullName.trim()) {
      Swal.fire({ icon: 'warning', title: 'Nama Lengkap Wajib Diisi' });
      return;
    }

    const isEdit = !!this.userForm.UserID;
    const cleanUser = this.userForm.Username.trim().toLowerCase();

    // Cek duplikasi username
    const dup = this.users.find(u => u.Username.toLowerCase() === cleanUser && u.UserID !== this.userForm.UserID);
    if (dup) {
      Swal.fire({ icon: 'error', title: 'Username Sudah Dipakai', text: `Username "${this.userForm.Username}" sudah digunakan oleh pengguna lain.` });
      return;
    }

    if (!isEdit && !this.userForm.Password) {
      Swal.fire({ icon: 'warning', title: 'Password Wajib Diisi', text: 'Masukkan password awal untuk pengguna baru.' });
      return;
    }

    // Pastikan otorisasi dompet valid
    if (this.userForm.Role === 'superadmin') {
      this.userForm.authMode = 'all';
      this.userForm.AssignedWallets = ['*'];
    }

    let assignedWallets = [...(this.userForm.AssignedWallets || [])];
    if (this.userForm.authMode === 'all' || assignedWallets.includes('*')) {
      assignedWallets = ['*'];
    } else {
      assignedWallets = assignedWallets.filter(id => id !== '*');
      if (assignedWallets.length === 0) {
        Swal.fire({
          icon: 'warning',
          title: 'Pilih Dompet',
          text: 'Tentukan minimal 1 dompet yang dapat diakses oleh pengguna ini.'
        });
        return;
      }
    }

    this.isLoading = true;
    const userId = this.userForm.UserID || ('USR-' + new Date().getTime());
    const assignedStr = assignedWallets.includes('*') ? '*' : assignedWallets.join(',');

    const payload = {
      UserID: userId,
      Username: cleanUser,
      FullName: this.userForm.FullName.trim(),
      Role: this.userForm.Role,
      Pin: this.userForm.Pin || '123456',
      IsActive: this.userForm.IsActive || 'TRUE',
      AssignedWallets: assignedStr
    };

    if (this.userForm.Password) {
      payload.Password = this.userForm.Password;
    }

    if (isEdit) {
      const idx = this.users.findIndex(u => u.UserID === userId);
      if (idx !== -1) {
        this.users[idx] = { ...this.users[idx], ...payload };
      }
      // Jika sedang mengedit user yang sedang login
      if (this.currentUser.UserID === userId) {
        this.currentUser = { ...this.currentUser, ...payload };
        localStorage.setItem(USER_KEY, JSON.stringify(this.currentUser));
      }
    } else {
      this.users.push(payload);
    }

    this.saveLocalData();

    try {
      await runApi('saveUser', [payload]);
    } catch (e) {
      console.warn('Sync user ke cloud gagal/offline:', e);
    }

    this.isLoading = false;
    this.showUserModal = false;

    Swal.fire({
      icon: 'success',
      title: isEdit ? 'Pengguna Diperbarui!' : 'Pengguna Baru Ditambahkan!',
      text: `Akun @${payload.Username} dengan peran ${payload.Role.toUpperCase()} berhasil disimpan.`,
      timer: 1800,
      showConfirmButton: false
    });
  },

  async deleteUserItem(user) {
    if (this.currentUser.UserID === user.UserID) {
      Swal.fire({
        icon: 'error',
        title: 'Tidak Bisa Menghapus Akun Sendiri',
        text: 'Anda sedang aktif login dengan akun ini.'
      });
      return;
    }

    if (user.Role === 'superadmin' && this.superAdminCount <= 1) {
      Swal.fire({
        icon: 'error',
        title: 'Super Admin Terakhir',
        text: 'Tidak dapat menghapus satu-satunya akun Super Admin sistem demi keamanan.'
      });
      return;
    }

    const confirm = await Swal.fire({
      title: `Hapus Pengguna "${user.FullName}"?`,
      text: `Akun @${user.Username} (${user.Role.toUpperCase()}) akan dihapus dan tidak bisa lagi mengakses sistem.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      confirmButtonText: 'Ya, Hapus Pengguna',
      cancelButtonText: 'Batal'
    });

    if (!confirm.isConfirmed) return;

    this.isLoading = true;
    this.users = this.users.filter(u => u.UserID !== user.UserID);
    this.saveLocalData();

    try {
      await runApi('deleteUser', [user.UserID]);
    } catch (e) {}

    this.isLoading = false;

    Swal.fire({
      icon: 'success',
      title: 'Pengguna Berhasil Dihapus',
      timer: 1500,
      showConfirmButton: false
    });
  },

  async toggleUserStatus(user) {
    if (this.currentUser.UserID === user.UserID) {
      Swal.fire({
        icon: 'warning',
        title: 'Tidak Bisa Menonaktifkan Akun Sendiri',
        text: 'Akun yang sedang aktif digunakan tidak boleh dinonaktifkan.'
      });
      return;
    }

    const nextStatus = (user.IsActive === 'TRUE') ? 'FALSE' : 'TRUE';
    user.IsActive = nextStatus;
    this.saveLocalData();

    try {
      await runApi('saveUser', [user]);
    } catch (e) {}

    const Toast = Swal.mixin({
      toast: true,
      position: 'top-end',
      showConfirmButton: false,
      timer: 1400
    });
    Toast.fire({
      icon: nextStatus === 'TRUE' ? 'success' : 'info',
      title: `@${user.Username} sekarang ${nextStatus === 'TRUE' ? 'Aktif' : 'Nonaktif'}`
    });
  },

  // GANTI USER AKTIF (SWITCH CURRENT USER)
  switchCurrentUser(user) {
    if (!this.canSwitchProfile) {
      Swal.fire({
        icon: 'error',
        title: 'Akses Ditolak',
        text: 'Hanya Super Administrator yang dapat beralih profil langsung tanpa logout.'
      });
      return;
    }

    this.currentUser = { ...user };
    localStorage.setItem(USER_KEY, JSON.stringify(this.currentUser));

    // Jika user baru tidak punya akses ke dompet aktif saat ini, alihkan ke dompet miliknya
    if (!this.canAccessWallet(this.activeWalletId)) {
      const accessible = this.userAccessibleWallets[0];
      if (accessible) {
        this.switchWallet(accessible.WalletID);
      }
    }
    this.syncReportFiltersWithActive();

    this.showSwitchUserModal = false;
    this.showUserDropdown = false;

    const roleBadgeClass = user.Role === 'superadmin' 
      ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/80 dark:text-purple-300 border-purple-200 dark:border-purple-800' 
      : (user.Role === 'admin' 
          ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 border-blue-200 dark:border-blue-800' 
          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800');

    Swal.fire({
      html: `
        <div class="p-3 text-center space-y-3">
          <div class="relative mx-auto w-16 h-16 flex items-center justify-center">
            <div class="absolute inset-0 rounded-2xl bg-purple-500/20 blur-xl"></div>
            <div class="relative w-16 h-16 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center text-2xl shadow-lg shadow-purple-500/30">
              <i class="fa-solid fa-arrows-rotate"></i>
            </div>
          </div>
          <div>
            <span class="text-[11px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400 block">Beralih Profil</span>
            <h3 class="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">${user.FullName}</h3>
            <p class="text-xs text-slate-400 mt-0.5">@${user.Username}</p>
          </div>
          <div class="pt-1">
            <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${roleBadgeClass}">
              ${user.Role.toUpperCase()}
            </span>
          </div>
        </div>
      `,
      timer: 1500,
      showConfirmButton: false,
      buttonsStyling: false,
      background: this.isDarkMode ? '#0f172a' : '#ffffff',
      customClass: {
        popup: 'rounded-3xl p-3 shadow-2xl border border-slate-200/90 dark:border-slate-800/90 backdrop-blur-2xl'
      }
    });
  },

  // QUICK FILL UNTUK FORM LOGIN
  quickFillLogin(username, password) {
    this.loginForm.username = username;
    this.loginForm.password = password;
    this.loginForm.errorMessage = '';
    this.handleLogin();
  },

  // PROSES LOGIN
  async handleLogin() {
    const username = (this.loginForm.username || '').trim();
    const password = (this.loginForm.password || '').trim();

    if (!username || !password) {
      this.loginForm.errorMessage = 'Username dan password wajib diisi';
      return;
    }

    this.loginForm.loading = true;
    this.loginForm.errorMessage = '';

    try {
      let authUser = null;

      // 1. Coba verifikasi lewat API Apps Script jika terhubung
      try {
        const res = await runApi('doLogin', [username, password]);
        if (res && res.success && res.data) {
          authUser = {
            UserID: res.data.userId || res.data.UserID,
            Username: res.data.username || res.data.Username,
            Role: res.data.role || res.data.Role,
            FullName: res.data.fullName || res.data.FullName,
            AssignedWallets: res.data.assignedWallets || res.data.AssignedWallets || '*'
          };
        } else if (res && res.success === false) {
          this.loginForm.errorMessage = res.message || 'Username atau password salah';
        }
      } catch (apiErr) {
        console.warn('API login offline / fallback ke local:', apiErr);
      }

      // 2. Jika offline / backend belum return user, verifikasi dari data users lokal
      if (!authUser && !this.loginForm.errorMessage) {
        const found = this.users.find(u =>
          String(u.Username).toLowerCase() === username.toLowerCase() &&
          (String(u.Password) === password || (!u.Password && (password === 'admin123' || password === 'toko123' || password === 'kasir123'))) &&
          String(u.IsActive).toUpperCase() === 'TRUE'
        );

        if (found) {
          authUser = { ...found };
        } else if ((username.toLowerCase() === 'superadmin' || username.toLowerCase() === 'admin') && password === 'admin123') {
          authUser = {
            UserID: 'USR-1',
            Username: 'superadmin',
            Role: 'superadmin',
            FullName: 'Super Administrator',
            AssignedWallets: '*'
          };
        } else if ((username.toLowerCase() === 'manajer_toko' || username.toLowerCase() === 'toko') && (password === 'toko123' || password === 'admin123')) {
          authUser = {
            UserID: 'USR-2',
            Username: 'manajer_toko',
            Role: 'admin',
            FullName: 'Manajer Toko',
            AssignedWallets: 'WLT-2'
          };
        } else if ((username.toLowerCase() === 'kasir' || username.toLowerCase() === 'kasir_toko') && (password === 'kasir123' || password === 'toko123')) {
          authUser = {
            UserID: 'USR-4',
            Username: 'kasir_toko',
            Role: 'user',
            FullName: 'Kasir Toko',
            AssignedWallets: 'WLT-2'
          };
        } else if (username.toLowerCase() === 'kasir_pribadi' && password === 'kasir123') {
          authUser = {
            UserID: 'USR-3',
            Username: 'kasir_pribadi',
            Role: 'user',
            FullName: 'Kasir Pribadi',
            AssignedWallets: 'WLT-1'
          };
        }
      }

      if (!authUser) {
        if (!this.loginForm.errorMessage) {
          this.loginForm.errorMessage = 'Username atau password tidak cocok!';
        }
        this.loginForm.loading = false;
        return;
      }

      // Login Berhasil!
      this.currentUser = authUser;
      this.isLoggedIn = true;
      localStorage.setItem(USER_KEY, JSON.stringify(this.currentUser));
      localStorage.setItem('DOMPETKU_LOGGED_IN', 'true');

      // Pastikan dompet aktif otomatis sesuai hak akses user
      if (!this.canAccessWallet(this.activeWalletId)) {
        const allowed = this.userAccessibleWallets;
        if (allowed.length > 0) {
          this.activeWalletId = allowed[0].WalletID;
          localStorage.setItem(ACTIVE_WALLET_KEY, this.activeWalletId);
        }
      }
      if (!this.isSuperAdmin && (this.activeTab === 'users' || this.activeTab === 'backup')) {
        this.activeTab = 'dashboard';
      }
      this.refreshActiveWalletData();
      this.syncReportFiltersWithActive();

      this.loginForm.password = '';
      this.loginForm.loading = false;

      const roleBadgeClass = this.currentUser.Role === 'superadmin' 
        ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/80 dark:text-purple-300 border-purple-200 dark:border-purple-800' 
        : (this.currentUser.Role === 'admin' 
            ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 border-blue-200 dark:border-blue-800' 
            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800');

      const activeWalletObj = this.wallets.find(w => w.WalletID === this.activeWalletId) || this.wallets[0];
      const activeWalletName = activeWalletObj ? activeWalletObj.NamaDompet : 'Dompet Utama';

      Swal.fire({
        html: `
          <div class="p-3 text-center space-y-3">
            <div class="relative mx-auto w-16 h-16 flex items-center justify-center">
              <div class="absolute inset-0 rounded-2xl bg-emerald-500/20 blur-xl"></div>
              <div class="relative w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center text-2xl shadow-lg shadow-emerald-500/30">
                <i class="fa-solid fa-circle-check"></i>
              </div>
            </div>
            <div>
              <span class="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">Autentikasi Berhasil</span>
              <h3 class="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">Selamat Datang! 👋</h3>
              <p class="text-sm text-slate-600 dark:text-slate-300 mt-1">
                Halo, <b>${this.currentUser.FullName}</b>
              </p>
            </div>
            <div class="flex items-center justify-center flex-wrap gap-2 pt-1">
              <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${roleBadgeClass}">
                ${this.currentUser.Role.toUpperCase()}
              </span>
              <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80">
                <i class="fa-solid fa-wallet mr-1 text-[10px] text-emerald-500"></i> ${activeWalletName}
              </span>
            </div>
          </div>
        `,
        timer: 1600,
        showConfirmButton: false,
        buttonsStyling: false,
        background: this.isDarkMode ? '#0f172a' : '#ffffff',
        customClass: {
          popup: 'rounded-3xl p-3 shadow-2xl border border-slate-200/90 dark:border-slate-800/90 backdrop-blur-2xl'
        }
      });

    } catch (e) {
      console.error('Error saat login:', e);
      this.loginForm.errorMessage = 'Terjadi kesalahan sistem saat mencoba masuk';
      this.loginForm.loading = false;
    }
  },

  // KELUAR / LOGOUT (MODAL MODERN)
  logout() {
    this.showLogoutModal = true;
    this.showUserDropdown = false;
    this.isSidebarOpen = false;
  },

  confirmLogout() {
    this.showLogoutModal = false;
    this.isLoggedIn = false;
    localStorage.removeItem('DOMPETKU_LOGGED_IN');
    this.loginForm.password = '';
    this.loginForm.errorMessage = '';
    this.isSidebarOpen = false;
    this.showUserDropdown = false;

    const Toast = Swal.mixin({
      toast: true,
      position: 'top-end',
      showConfirmButton: false,
      timer: 1800,
      timerProgressBar: true
    });
    Toast.fire({
      icon: 'success',
      title: 'Berhasil keluar dari akun'
    });
  }
};
