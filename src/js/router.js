// SPA Clean URL Router (History API — Kompatibel Firebase, Vercel, Local Dev & Apps Script)
const ROUTE_TO_TAB = {
  '/dashboard': 'dashboard',
  '/akun': 'accounts',
  '/mutasi': 'transactions',
  '/analitik': 'analytics',
  '/laporan': 'reports',
  '/kategori': 'categories',
  '/dompet': 'wallets',
  '/pengguna': 'users',
  '/arsip': 'backup'
};

const TAB_TO_ROUTE = {
  dashboard: '/dashboard',
  accounts: '/akun',
  transactions: '/mutasi',
  analytics: '/analitik',
  reports: '/laporan',
  categories: '/kategori',
  wallets: '/dompet',
  users: '/pengguna',
  backup: '/arsip'
};

// Alias path Bahasa Inggris (otomatis dinormalisasi ke path Bahasa Indonesia)
const ROUTE_ALIASES = {
  '/accounts': '/akun',
  '/transactions': '/mutasi',
  '/analytics': '/analitik',
  '/reports': '/laporan',
  '/categories': '/kategori',
  '/wallets': '/dompet',
  '/users': '/pengguna',
  '/backup': '/arsip'
};

const ROUTE_TITLES = {
  '/login': 'Masuk — DompetKu',
  '/dashboard': 'Dashboard — DompetKu',
  '/akun': 'Akun & Saldo — DompetKu',
  '/mutasi': 'Mutasi Transaksi — DompetKu',
  '/analitik': 'Analitik & Anggaran — DompetKu',
  '/laporan': 'Laporan Keuangan — DompetKu',
  '/kategori': 'Kategori — DompetKu',
  '/dompet': 'Kelola Multi-Dompet — DompetKu',
  '/pengguna': 'Manajemen Pengguna — DompetKu',
  '/arsip': 'Cadangan & Arsip Tahunan — DompetKu'
};

const routerMethods = {
  _routerInitialized: false,
  _isHandlingPopState: false,
  _pendingRouteAfterLogin: null,

  canUseHistoryRouting() {
    if (typeof window === 'undefined' || !window.history || typeof window.history.replaceState !== 'function') {
      return false;
    }
    if (window.location.protocol === 'file:') {
      return false;
    }
    if (typeof google !== 'undefined' && google.script && google.script.run) {
      return false;
    }
    const host = (window.location.hostname || '').toLowerCase();
    if (host.includes('googleusercontent.com') || host.includes('script.google.com')) {
      return false;
    }
    return true;
  },

  normalizeRoutePath(rawPath) {
    let p = String(rawPath || '/').trim().toLowerCase();
    if (!p.startsWith('/')) p = '/' + p;
    if (p.length > 1) p = p.replace(/\/+$/, '');
    if (p === '/index.html') p = '/';
    if (ROUTE_ALIASES[p]) p = ROUTE_ALIASES[p];
    return p;
  },

  isTabAllowedForCurrentUser(tab) {
    if ((tab === 'users' || tab === 'backup') && !this.isSuperAdmin) {
      return false;
    }
    if (tab === 'wallets' && !this.canManageWallets) {
      return false;
    }
    return Boolean(TAB_TO_ROUTE[tab]);
  },

  updateDocumentTitle(routePath) {
    if (typeof document !== 'undefined') {
      document.title = ROUTE_TITLES[routePath] || 'DompetKu — Catatan Keuangan Pribadi & Multi-Akun';
    }
  },

  updateBrowserUrl(routePath, { replace = false } = {}) {
    this.updateDocumentTitle(routePath);
    if (!this.canUseHistoryRouting()) return;

    const rawBrowserPath = String(window.location.pathname || '/');
    const search = window.location.search || '';
    const targetUrl = routePath + search;

    if (rawBrowserPath !== routePath) {
      try {
        if (replace) {
          window.history.replaceState({ routePath }, '', targetUrl);
        } else {
          window.history.pushState({ routePath }, '', targetUrl);
        }
      } catch (e) {
        console.warn('History routing dilewati:', e);
      }
    }
  },

  navigateToTab(tab, { replace = false } = {}) {
    const safeTab = this.isTabAllowedForCurrentUser(tab) ? tab : 'dashboard';
    this.activeTab = safeTab;
    const targetPath = TAB_TO_ROUTE[safeTab] || '/dashboard';
    if (this.isLoggedIn) {
      this.updateBrowserUrl(targetPath, { replace });
    }
  },

  applyRouteFromUrl({ replace = true } = {}) {
    const currentPath = this.canUseHistoryRouting()
      ? this.normalizeRoutePath(window.location.pathname)
      : (this.isLoggedIn ? (TAB_TO_ROUTE[this.activeTab] || '/dashboard') : '/login');

    // Belum login -> paksa ke /login, simpan tujuan jika user langsung membuka rute terproteksi
    if (!this.isLoggedIn) {
      if (ROUTE_TO_TAB[currentPath]) {
        this._pendingRouteAfterLogin = currentPath;
      }
      this.updateBrowserUrl('/login', { replace: true });
      return;
    }

    // Sudah login -> / atau /login diarahkan ke /dashboard
    if (currentPath === '/' || currentPath === '/login') {
      this.activeTab = 'dashboard';
      this.updateBrowserUrl('/dashboard', { replace: true });
      return;
    }

    // Cek apakah path cocok dengan salah satu tab
    const matchedTab = ROUTE_TO_TAB[currentPath];
    if (matchedTab && this.isTabAllowedForCurrentUser(matchedTab)) {
      this.activeTab = matchedTab;
      if (matchedTab === 'reports') {
        this.syncReportFiltersWithActive();
      }
      this.updateBrowserUrl(currentPath, { replace });
      return;
    }

    // Path tidak dikenal atau tidak diizinkan role saat ini -> kembali ke /dashboard
    this.activeTab = 'dashboard';
    this.updateBrowserUrl('/dashboard', { replace: true });
  },

  syncUrlWithState({ replace = false } = {}) {
    if (!this.isLoggedIn) {
      this.updateBrowserUrl('/login', { replace });
      return;
    }
    const safeTab = this.isTabAllowedForCurrentUser(this.activeTab) ? this.activeTab : 'dashboard';
    if (safeTab !== this.activeTab) {
      this.activeTab = safeTab;
    }
    const targetPath = TAB_TO_ROUTE[safeTab] || '/dashboard';
    this.updateBrowserUrl(targetPath, { replace });
  },

  initRouter() {
    if (this._routerInitialized) return;
    this._routerInitialized = true;

    // 1. Terapkan rute awal dari URL browser saat halaman dibuka
    this.applyRouteFromUrl({ replace: true });

    // 2. Tangani tombol Back / Forward browser
    if (this.canUseHistoryRouting()) {
      window.addEventListener('popstate', () => {
        this._isHandlingPopState = true;
        this.applyRouteFromUrl({ replace: true });
        Promise.resolve().then(() => {
          this._isHandlingPopState = false;
        });
      });
    }
  }
};
