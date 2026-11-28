// Initial Reactive State & Form Models
function createInitialState() {
  return {
  // State Navigasi & UI
  activeTab: 'dashboard', // 'dashboard', 'accounts', 'transactions', 'analytics', 'categories', 'users', 'wallets'
  isLoading: false,
  isDarkMode: false,
  backendStatus: 'local', // 'connected' | 'local'
  isSidebarOpen: false,
  showWalletSwitcherDropdown: false,
  showUserDropdown: false,

  // Otentikasi & Login Gate
  isLoggedIn: false,
  loginForm: {
    username: '',
    password: '',
    showPassword: false,
    rememberMe: true,
    loading: false,
    errorMessage: ''
  },

  // Current User & Session
  currentUser: {
    UserID: 'USR-1',
    Username: 'superadmin',
    Role: 'superadmin',
    FullName: 'Super Administrator',
    Pin: '123456',
    IsActive: 'TRUE',
    AssignedWallets: '*'
  },
  users: [],
  showUserModal: false,
  showSwitchUserModal: false,
  showLogoutModal: false,
  userSearchQuery: '',
  userRoleFilter: 'ALL', // 'ALL', 'superadmin', 'admin', 'user'

  userForm: {
    UserID: '',
    Username: '',
    FullName: '',
    Password: '',
    Role: 'user',
    Pin: '123456',
    IsActive: 'TRUE',
    AssignedWallets: ['*']
  },

  // Multi-Dompet (Wallets)
  wallets: [],
  activeWalletId: 'WLT-1',
  showWalletModal: false,
  showManageWalletsModal: false,

  walletForm: {
    WalletID: '',
    NamaDompet: '',
    Deskripsi: '',
    Ikon: 'fa-wallet',
    Warna: '#059669',
    initDefaults: true
  },

  availableWalletIcons: [
    'fa-wallet', 'fa-shop', 'fa-building-columns', 'fa-piggy-bank',
    'fa-house', 'fa-briefcase', 'fa-cart-shopping', 'fa-store',
    'fa-chart-line', 'fa-vault', 'fa-car', 'fa-credit-card',
    'fa-coins', 'fa-cash-register', 'fa-bag-shopping', 'fa-landmark'
  ],

  availableWalletColors: [
    '#059669', '#2563eb', '#7c3aed', '#f97316',
    '#e11d48', '#0284c7', '#d97706', '#475569',
    '#0d9488', '#9333ea', '#ea580c', '#4338ca'
  ],

  availableAccountIcons: [
    'fa-building-columns', 'fa-credit-card', 'fa-wallet', 'fa-money-bill-1',
    'fa-money-bill-wave', 'fa-coins', 'fa-mobile-screen-button', 'fa-piggy-bank',
    'fa-chart-line', 'fa-vault', 'fa-landmark', 'fa-cash-register',
    'fa-qrcode', 'fa-sack-dollar', 'fa-gem', 'fa-arrow-trend-up',
    'fa-shield-halved', 'fa-briefcase', 'fa-scale-balanced', 'fa-network-wired'
  ],

  availableAccountColors: [
    '#059669', '#2563eb', '#7c3aed', '#0284c7',
    '#f97316', '#e11d48', '#d97706', '#475569',
    '#0d9488', '#4f46e5', '#84cc16', '#ec4899',
    '#6366f1', '#14b8a6'
  ],

  // Filter & Search
  filterAccount: '',
  filterCategory: '',
  filterType: '', // 'ALL', 'PEMASUKAN', 'PENGELUARAN', 'PINDAH_DANA'
  searchQuery: '',

  // Filter Bulan / Periode Laporan
  selectedMonth: new Date().getMonth(), // 0 - 11
  selectedYear: new Date().getFullYear(),
  isAllPeriod: false,
  showMonthPickerModal: false,
  tempPickerYear: new Date().getFullYear(),

  monthNames: [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ],
  monthNamesShort: [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
  ],

  // Modals
  showTxnModal: false,
  showTransferModal: false,
  showAccountModal: false,
  showCategoryModal: false,
  showDetailModal: false,
  showBudgetModal: false,
  selectedDetailItem: null,
  showMobileActionMenu: false,
  categoryFilterType: 'ALL',

  // Indikator Proses Penyimpanan (Non-blocking Floating Progress Card)
  saveProgress: {
    show: false,
    status: 'saving', // 'saving' | 'saved' | 'offline' | 'error'
    type: 'transfer', // 'transfer' | 'expense' | 'income'
    title: '',
    message: '',
    timer: null
  },

  budgetForm: {
    CategoryID: '',
    NamaKategori: '',
    Ikon: 'fa-utensils',
    Warna: '#f97316',
    spent: 0,
    BudgetBulanan: ''
  },

  availableCategoryIcons: [
    'fa-utensils', 'fa-cart-shopping', 'fa-car', 'fa-bolt', 'fa-gamepad', 
    'fa-heart-pulse', 'fa-graduation-cap', 'fa-money-bill-wave', 'fa-gift', 
    'fa-chart-line', 'fa-coins', 'fa-house', 'fa-plane', 'fa-briefcase', 
    'fa-bag-shopping', 'fa-receipt', 'fa-tag', 'fa-mobile-screen', 'fa-film', 
    'fa-hospital', 'fa-book', 'fa-shield', 'fa-dumbbell', 'fa-credit-card'
  ],

  availableCategoryColors: [
    '#10b981', '#059669', '#0284c7', '#2563eb', '#7c3aed', 
    '#ec4899', '#f97316', '#eab308', '#ef4444', '#64748b'
  ],

  categoryForm: {
    CategoryID: '',
    NamaKategori: '',
    Tipe: 'PENGELUARAN',
    Ikon: 'fa-utensils',
    Warna: '#f97316',
    BudgetBulanan: '',
    Urutan: 1,
    IsActive: 'TRUE',
    IsSystem: false
  },

  isTxnTypeFixed: false,
  txnItems: [
    { id: 1, Nominal: '', CategoryID: '', Deskripsi: '' }
  ],

  get totalBatchNominal() {
    if (!this.txnItems || this.txnItems.length === 0) return 0;
    return this.txnItems.reduce((acc, item) => acc + (Number(item.Nominal) || 0), 0);
  },

  // Form Models
  txnForm: {
    TransactionID: '',
    Tanggal: '',
    TanggalDate: '',
    TanggalTime: '',
    TipeTransaksi: 'PENGELUARAN',
    AccountID: '',
    CategoryID: '',
    Nominal: '',
    Deskripsi: '',
    BuktiUrl: ''
  },

  transferForm: {
    TransferID: '',
    Tanggal: '',
    TanggalDate: '',
    TanggalTime: '',
    FromAccountID: '',
    ToAccountID: '',
    Nominal: '',
    BiayaAdmin: 0,
    Catatan: ''
  },

  accountForm: {
    AccountID: '',
    NamaAkun: '',
    TipeAkun: 'BANK',
    NomorAkun: '',
    SaldoAwal: '',
    Warna: '#059669',
    Ikon: 'fa-building-columns'
  },

  // Master Storage (Mencakup Semua Dompet)
  allAccounts: [],
  allTransactions: [],
  allTransfers: [],
  allCategories: [],

  // Active Views (Khusus Dompet Aktif)
  accounts: [],
  transactions: [],
  transfers: [],
  categories: [],
  settings: {},

  // Backup & Arsip Tahunan (Tutup Buku)
  archiveYears: [],
  archivesList: [],
  selectedArchiveYear: null,
  archiveData: null,
  isLoadingArchive: false,
  selectedYearToArchive: new Date().getFullYear() - 1,
  isProcessingArchive: false,

  // Laporan Keuangan (Operasional & Seluruh Keuangan)
  reportType: 'operasional', // 'operasional' | 'komprehensif'
  reportPeriodType: 'month', // 'month' | 'year' | 'all'
  reportSelectedMonth: new Date().getMonth(),
  reportSelectedYear: new Date().getFullYear(),
  reportWalletId: 'CURRENT', // 'CURRENT' | 'ALL' | WalletID spesifik
  reportSearchQuery: '',

  // Pratinjau Cetak & Simpan PDF Laporan
  showPrintPreviewModal: false,
  isGeneratingPdf: false,
  printOrientation: 'portrait', // 'portrait' | 'landscape'
  printDocumentNumber: '',
  printGeneratedDate: '',

  // Pengaturan Kategori Terpilih Laporan Operasional
  showReportCategoryModal: false,
  reportSelectedCategoryIds: [],

  // Catatan Laba Bulanan (Tarik ke Laporan Operasional)
  monthlyProfits: [],
  showMonthlyProfitModal: false,
  monthlyProfitForm: {
    id: '',
    walletId: 'WLT-1',
    month: new Date().getMonth(),
    year: new Date().getFullYear(),
    nominal: '',
    catatan: ''
  },

  // Pengaturan Bagi Hasil (Profit Sharing) Laporan Operasional
  showProfitSharingModal: false,
  profitSharingConfig: {
    isEnabled: true,
    defaultNominal: 14000000,
    modeByPeriod: {}, // key -> 'auto' | 'manual'
    periodNominals: {},
    shares: [
      { id: 'share-1', name: 'Pihak 1 (Pengelola)', percent: 60 },
      { id: 'share-2', name: 'Pihak 2 (Investor)', percent: 40 }
    ]
  },
  profitSharingForm: {
    nominal: 14000000,
    mode: 'auto', // 'auto' | 'manual'
    shares: [
      { id: 'share-1', name: 'Pihak 1 (Pengelola)', percent: 60 },
      { id: 'share-2', name: 'Pihak 2 (Investor)', percent: 40 }
    ]
  }
  };
}
