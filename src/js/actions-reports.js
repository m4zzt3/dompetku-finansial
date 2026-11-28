// Reports, Monthly Profits, Profit Sharing, Print Preview & PDF/CSV Export
const reportActions = {
  // ================= LAPORAN KEUANGAN METHODS =================
  openReportsTab() {
    this.activeTab = 'reports';
    this.isSidebarOpen = false;
    this.showUserDropdown = false;
    this.syncReportFiltersWithActive();
  },

  syncReportFiltersWithActive() {
    // Sinkronkan bulan & tahun laporan ke filter aktif aplikasi saat ini
    this.reportSelectedMonth = this.selectedMonth;
    this.reportSelectedYear = this.selectedYear;
    
    // Amankan dompet laporan: jika bukan superadmin, hanya izinkan dompet milik user
    if (!this.canAccessWallet(this.reportWalletId) || (this.reportWalletId === 'ALL' && !this.isSuperAdmin)) {
      this.reportWalletId = 'CURRENT';
    }
  },

  // ================= CATATAN LABA BULANAN METHODS =================
  openMonthlyProfitModal(targetMonth = null, targetYear = null) {
    const m = targetMonth !== null ? Number(targetMonth) : this.reportSelectedMonth;
    const y = targetYear !== null ? Number(targetYear) : this.reportSelectedYear;
    const wId = this.reportEffectiveWalletId !== 'ALL' ? this.reportEffectiveWalletId : (this.activeWalletId || 'WLT-1');

    const existing = this.monthlyProfits.find(p => 
      (p.walletId === wId || p.walletId === '*') && p.month === m && p.year === y
    );

    if (existing) {
      this.monthlyProfitForm = {
        id: existing.id,
        walletId: existing.walletId,
        month: existing.month,
        year: existing.year,
        nominal: existing.nominal,
        catatan: existing.catatan || ''
      };
    } else {
      this.monthlyProfitForm = {
        id: '',
        walletId: wId,
        month: m,
        year: y,
        nominal: '',
        catatan: ''
      };
    }
    this.showMonthlyProfitModal = true;
  },

  async saveMonthlyProfit() {
    const form = this.monthlyProfitForm;
    const nominal = Number(form.nominal);
    if (isNaN(nominal) || nominal < 0) {
      Swal.fire({
        icon: 'warning',
        title: 'Nominal Tidak Valid',
        text: 'Nominal laba harus berupa angka yang valid (0 atau lebih).'
      });
      return;
    }

    this.isLoading = true;
    try {
      const m = Number(form.month);
      const y = Number(form.year);
      const wId = form.walletId || 'WLT-1';
      const nowFormatted = new Date().toLocaleDateString('id-ID') + ' ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

      const idx = this.monthlyProfits.findIndex(p => 
        (form.id && p.id === form.id) || (p.walletId === wId && p.month === m && p.year === y)
      );

      const profitItem = {
        id: form.id || ('PRF-' + new Date().getTime()),
        walletId: wId,
        month: m,
        year: y,
        nominal: nominal,
        catatan: (form.catatan || '').trim(),
        updatedAt: nowFormatted
      };

      if (idx !== -1) {
        this.monthlyProfits[idx] = profitItem;
      } else {
        this.monthlyProfits.push(profitItem);
      }

      this.saveLocalData();
      this.showMonthlyProfitModal = false;

      Swal.fire({
        icon: 'success',
        title: 'Laba Bulanan Disimpan!',
        text: `Catatan laba ${this.monthNames[m]} ${y} sebesar ${this.formatRupiah(nominal)} berhasil ditarik ke laporan operasional.`,
        timer: 1800,
        showConfirmButton: false,
        customClass: { popup: 'swal2-modern-card' }
      });

      if (this.backendStatus === 'connected') {
        try {
          await runApi('saveSettings', [{ MONTHLY_PROFITS: JSON.stringify(this.monthlyProfits) }]);
        } catch (e) {
          console.warn('Gagal sync ke cloud settings, tersimpan lokal:', e);
        }
      }
    } finally {
      this.isLoading = false;
    }
  },

  async deleteMonthlyProfit(id) {
    const confirm = await Swal.fire({
      icon: 'warning',
      title: 'Hapus Catatan Laba?',
      text: 'Catatan laba bulanan ini akan dihapus dari sistem dan laporan.',
      showCancelButton: true,
      confirmButtonText: 'Ya, Hapus',
      cancelButtonText: 'Batal',
      confirmButtonColor: '#e11d48'
    });
    if (!confirm.isConfirmed) return;

    this.monthlyProfits = this.monthlyProfits.filter(p => p.id !== id);
    this.saveLocalData();

    Swal.fire({
      icon: 'success',
      title: 'Dihapus',
      text: 'Catatan laba bulanan berhasil dihapus.',
      timer: 1500,
      showConfirmButton: false,
      customClass: { popup: 'swal2-modern-card' }
    });

    if (this.backendStatus === 'connected') {
      try {
        await runApi('saveSettings', [{ MONTHLY_PROFITS: JSON.stringify(this.monthlyProfits) }]);
      } catch (e) {}
    }
  },

  editMonthlyProfitItem(item) {
    this.monthlyProfitForm = {
      id: item.id,
      walletId: item.walletId,
      month: item.month,
      year: item.year,
      nominal: item.nominal,
      catatan: item.catatan || ''
    };
  },

  // ===== METODE PENGATURAN KATEGORI LAPORAN OPERASIONAL =====
  isReportCategorySelected(catId) {
    return this.effectiveReportOperationalCategoryIds.includes(catId);
  },

  toggleReportCategory(catId) {
    let current = [...this.effectiveReportOperationalCategoryIds];
    const idx = current.indexOf(catId);
    if (idx >= 0) {
      current.splice(idx, 1);
    } else {
      current.push(catId);
    }
    this.reportSelectedCategoryIds = current;
    this.saveLocalData();
  },

  selectStandardOperationalCategories() {
    const keywords = ['operasional', 'gaji', 'admin', 'bagi hasil'];
    const matched = this.reportAvailableExpenseCategories.filter(cat => {
      const name = (cat.NamaKategori || '').toLowerCase();
      return keywords.some(k => name.includes(k));
    });
    this.reportSelectedCategoryIds = matched.map(c => c.CategoryID);
    this.saveLocalData();
  },

  selectAllReportCategories() {
    this.reportSelectedCategoryIds = this.reportAvailableExpenseCategories.map(c => c.CategoryID);
    this.saveLocalData();
  },

  clearAllReportCategories() {
    this.reportSelectedCategoryIds = [];
    this.saveLocalData();
  },

  getCategoryExpenseInCurrentPeriod(catId) {
    return this.reportFilteredTransactions
      .filter(t => t.TipeTransaksi === 'PENGELUARAN' && t.CategoryID === catId)
      .reduce((sum, t) => sum + (Number(t.Nominal) || 0), 0);
  },

  async saveReportCategorySettings() {
    this.isLoading = true;
    try {
      this.saveLocalData();
      try {
        localStorage.setItem('DOMPETKU_REPORT_SELECTED_CATS', JSON.stringify(this.reportSelectedCategoryIds));
        if (this.backendStatus === 'connected') {
          await runApi('saveSettings', [{ REPORT_SELECTED_CATEGORIES: JSON.stringify(this.reportSelectedCategoryIds) }]);
        }
      } catch (e) {}
      this.showReportCategoryModal = false;
      Swal.fire({
        icon: 'success',
        title: 'Pengaturan Kategori Disimpan!',
        text: `${this.effectiveReportOperationalCategoryIds.length} kategori pengeluaran aktif diterapkan ke Laporan Operasional.`,
        timer: 1800,
        showConfirmButton: false
      });
    } finally {
      this.isLoading = false;
    }
  },

  // ===== METODE PENGATURAN BAGI HASIL =====
  openProfitSharingModal() {
    const curNominal = this.reportProfitSharingNominal;
    const historyNominal = this.reportExpenseBagiHasilNominal;
    const existingShares = (this.profitSharingConfig?.shares && this.profitSharingConfig.shares.length > 0)
      ? JSON.parse(JSON.stringify(this.profitSharingConfig.shares))
      : [
          { id: 'share-1', name: 'Pihak 1 (Pengelola)', percent: 60 },
          { id: 'share-2', name: 'Pihak 2 (Investor)', percent: 40 }
        ];

    const key = this.reportProfitSharingKey;
    const curMode = this.profitSharingConfig?.modeByPeriod?.[key] || (historyNominal > 0 ? 'auto' : 'manual');

    this.profitSharingForm = {
      nominal: curNominal,
      mode: curMode,
      shares: existingShares
    };
    this.showProfitSharingModal = true;
  },

  addProfitSharingParty() {
    const newNo = this.profitSharingForm.shares.length + 1;
    this.profitSharingForm.shares.push({
      id: 'share-' + Date.now(),
      name: `Pihak ${newNo} (Mitra)`,
      percent: 0
    });
  },

  removeProfitSharingParty(idx) {
    if (this.profitSharingForm.shares.length <= 1) return;
    this.profitSharingForm.shares.splice(idx, 1);
  },

  setProfitSharingPreset(type) {
    if (type === '60_40') {
      this.profitSharingForm.shares = [
        { id: 'share-1', name: 'Pihak 1 (Pengelola)', percent: 60 },
        { id: 'share-2', name: 'Pihak 2 (Investor)', percent: 40 }
      ];
    } else if (type === '50_50') {
      this.profitSharingForm.shares = [
        { id: 'share-1', name: 'Pihak 1 (Pengelola)', percent: 50 },
        { id: 'share-2', name: 'Pihak 2 (Investor)', percent: 50 }
      ];
    } else if (type === '70_30') {
      this.profitSharingForm.shares = [
        { id: 'share-1', name: 'Pihak 1 (Pengelola)', percent: 70 },
        { id: 'share-2', name: 'Pihak 2 (Investor)', percent: 30 }
      ];
    }
  },

  setProfitSharingNominalPreset(amount) {
    if (amount === 'history') {
      this.profitSharingForm.mode = 'auto';
      this.profitSharingForm.nominal = this.reportExpenseBagiHasilNominal;
    } else if (amount === 'net_profit') {
      this.profitSharingForm.mode = 'manual';
      this.profitSharingForm.nominal = Math.max(0, this.reportOperationalNetProfit);
    } else {
      this.profitSharingForm.mode = 'manual';
      this.profitSharingForm.nominal = Number(amount) || 0;
    }
  },

  async saveProfitSharingSettings() {
    this.isLoading = true;
    try {
      const key = this.reportProfitSharingKey;
      if (!this.profitSharingConfig) {
        this.profitSharingConfig = { isEnabled: true, defaultNominal: 14000000, modeByPeriod: {}, periodNominals: {}, shares: [] };
      }
      if (!this.profitSharingConfig.periodNominals) {
        this.profitSharingConfig.periodNominals = {};
      }
      if (!this.profitSharingConfig.modeByPeriod) {
        this.profitSharingConfig.modeByPeriod = {};
      }
      
      const nom = Number(this.profitSharingForm.nominal) || 0;
      this.profitSharingConfig.periodNominals[key] = nom;
      this.profitSharingConfig.defaultNominal = nom;
      this.profitSharingConfig.modeByPeriod[key] = this.profitSharingForm.mode || 'auto';
      this.profitSharingConfig.shares = JSON.parse(JSON.stringify(this.profitSharingForm.shares));

      this.saveLocalData();
      try {
        localStorage.setItem('DOMPETKU_PROFIT_SHARING_CONFIG', JSON.stringify(this.profitSharingConfig));
        if (this.backendStatus === 'connected') {
          await runApi('saveSettings', [{ PROFIT_SHARING_CONFIG: JSON.stringify(this.profitSharingConfig) }]);
        }
      } catch (e) {}

      this.showProfitSharingModal = false;
      const isAuto = this.isReportProfitSharingFromHistory;
      Swal.fire({
        icon: 'success',
        title: 'Pengaturan Bagi Hasil Disimpan!',
        text: `Nominal ${this.formatRupiah(this.reportProfitSharingNominal)} ${isAuto ? '(otomatis dari riwayat pengeluaran)' : ''} dengan pembagian ${this.profitSharingConfig.shares.map(s => s.percent + '%').join(' : ')} berhasil diterapkan.`,
        timer: 1800,
        showConfirmButton: false
      });
    } finally {
      this.isLoading = false;
    }
  },

  openPrintPreview() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const prefix = this.reportType === 'operasional' ? 'RPT-OPS' : 'RPT-KMP';
    this.printDocumentNumber = `${prefix}-${now.getFullYear()}${pad(now.getMonth() + 1)}-${randomSuffix}`;
    
    const options = { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    };
    this.printGeneratedDate = now.toLocaleDateString('id-ID', options) + ' WIB';
    this.applyPrintOrientation(this.printOrientation || 'portrait');
    this.showPrintPreviewModal = true;
  },

  printReport() {
    this.openPrintPreview();
  },

  printReportDirect() {
    this.openPrintPreview();
    const originalTitle = document.title;
    document.title = this.reportPdfFileName;
    
    const doPrint = () => {
      this.executePrint();
    };

    if (typeof this.$nextTick === 'function') {
      this.$nextTick(() => {
        setTimeout(doPrint, 150);
      });
    } else {
      setTimeout(doPrint, 180);
    }
  },

  async saveReportPDF() {
    this.openPrintPreview();
    const filename = this.reportPdfFileName + '.pdf';
    const originalTitle = document.title;
    document.title = this.reportPdfFileName;

    // Tunggu hingga rendering DOM lembar cetak stabil
    await new Promise(r => setTimeout(r, 220));

    if (window.html2pdf) {
      const sheet = document.getElementById('print-document-sheet');
      if (!sheet) {
        this.executePrint();
        setTimeout(() => { document.title = originalTitle; }, 3000);
        return;
      }

      this.isGeneratingPdf = true;
      sheet.classList.add('is-generating-pdf');
      const isLandscape = this.printOrientation === 'landscape';
      if (isLandscape) {
        sheet.classList.add('is-pdf-landscape');
        sheet.classList.remove('is-pdf-portrait');
      } else {
        sheet.classList.add('is-pdf-portrait');
        sheet.classList.remove('is-pdf-landscape');
      }

      const opt = {
        margin: [6, 8, 8, 8],
        filename: filename,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { 
          scale: 2, 
          useCORS: true, 
          logging: false,
          letterRendering: true,
          scrollX: 0,
          scrollY: 0,
          windowWidth: isLandscape ? 1200 : 860
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: isLandscape ? 'landscape' : 'portrait' },
        pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
      };

      try {
        await html2pdf().set(opt).from(sheet).save();
        Swal.fire({
          icon: 'success',
          title: 'PDF Berhasil Disimpan!',
          text: `File "${filename}" berhasil diunduh ke perangkat Anda.`,
          timer: 2000,
          showConfirmButton: false
        });
      } catch (err) {
        console.warn('html2pdf fallback to window.print', err);
        this.executePrint();
      } finally {
        sheet.classList.remove('is-generating-pdf', 'is-pdf-portrait', 'is-pdf-landscape');
        this.isGeneratingPdf = false;
        setTimeout(() => { document.title = originalTitle; }, 3000);
      }
    } else {
      this.executePrint();
      setTimeout(() => { document.title = originalTitle; }, 3000);
    }
  },

  downloadSheetPDF() {
    this.saveReportPDF();
  },

  setPrintOrientation(orientation) {
    this.printOrientation = orientation;
    this.applyPrintOrientation(orientation);
  },

  applyPrintOrientation(orientation) {
    let styleEl = document.getElementById('print-page-orientation-style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'print-page-orientation-style';
      document.head.appendChild(styleEl);
    }
    if (orientation === 'landscape') {
      styleEl.innerHTML = '@media print { @page { size: A4 landscape !important; margin: 8mm 10mm 10mm 10mm !important; } }';
      document.body.classList.add('print-orientation-landscape');
    } else {
      styleEl.innerHTML = '@media print { @page { size: A4 portrait !important; margin: 10mm 12mm 12mm 12mm !important; } }';
      document.body.classList.remove('print-orientation-landscape');
    }
  },

  executePrint() {
    this.applyPrintOrientation(this.printOrientation || 'portrait');
    document.body.classList.add('is-printing-report');
    const originalTitle = document.title;
    document.title = this.reportPdfFileName;
    
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove('is-printing-report');
        document.title = originalTitle;
      }, 1500);
    }, 150);
  },

  closePrintPreview() {
    this.showPrintPreviewModal = false;
    document.body.classList.remove('is-printing-report');
  },

  exportReportCSV() {
    const lines = [];
    lines.push(`LAPORAN KEUANGAN DOMPETKU`);
    lines.push(`Dompet:,"${this.reportWalletName}"`);
    lines.push(`Tipe Laporan:,"${this.reportType === 'operasional' ? 'Laporan Operasional' : 'Laporan Seluruh Keuangan (Komprehensif)'}"`);
    lines.push(`Periode:,"${this.reportPeriodLabel}"`);
    lines.push(`Tanggal Dibuat:,"${new Date().toLocaleString('id-ID')}"`);
    lines.push(``);
    lines.push(`RINGKASAN EKSEKUTIF`);
    lines.push(`Total Pemasukan,${this.reportTotalIncome}`);
    lines.push(`Total Pengeluaran,${this.reportTotalExpense}`);
    if (this.reportType === 'operasional') {
      const catNames = this.effectiveReportOperationalCategoryIds.map(id => this.allCategories.find(c => c.CategoryID === id)?.NamaKategori || id).join('; ');
      lines.push(`Kategori Pemotong Terpilih,,"${catNames}"`);
      lines.push(`Total Beban Kategori Terpilih,${this.reportOperationalTotalExpense}`);
      if (this.hasReportMonthlyProfit) {
        lines.push(`Catatan Laba Bulanan (Diinput),${this.reportTotalMonthlyProfitInput}`);
      }
      lines.push(`Laba Bersih Operasional (Laba - Kategori Terpilih),${this.reportOperationalNetProfit}`);
      lines.push(`Laba Bagi Hasil,${this.reportProfitSharingNominal}`);
      lines.push(`Total Sisa Laba (Laba Bersih - Bagi Hasil),${this.reportRemainingProfit}`);
      lines.push(``);
      lines.push(`PERHITUNGAN BAGI HASIL`);
      lines.push(`No,Pihak,Persen,Nominal`);
      this.reportProfitSharingDistribution.forEach(s => {
        lines.push(`${s.no},"${s.name}","${s.percent}%",${s.nominal}`);
      });
    }
    lines.push(`Surplus / Defisit Bersih,${this.reportNetSurplus}`);
    lines.push(`Volume Pindah Dana,${this.reportTotalTransfers}`);
    lines.push(`Total Posisi Kas,${this.reportTotalBalance}`);
    lines.push(``);
    lines.push(`RINCIAN PER KATEGORI`);
    lines.push(`Kategori,Tipe,Jumlah Transaksi,Total Nominal,Persentase`);
    this.reportCategoryBreakdown.forEach(c => {
      lines.push(`"${c.nama}","${c.tipe}",${c.count},${c.total},"${c.percent}%"`);
    });
    lines.push(``);
    lines.push(`POSISI SALDO & ARUS REKENING`);
    lines.push(`Akun Rekening,Tipe,Total Masuk,Total Keluar,Arus Bersih,Saldo Terkini`);
    this.reportAccountBreakdown.forEach(a => {
      lines.push(`"${a.namaAkun}","${a.tipeAkun}",${a.totalMasuk},${a.totalKeluar},${a.netFlow},${a.saldoSekarang}`);
    });
    lines.push(``);
    lines.push(`RINCIAN TRANSAKSI`);
    lines.push(`TransactionID,Tanggal,Tipe,Akun,Kategori,Nominal,Deskripsi,Kasir`);
    this.reportFilteredTransactions.forEach(t => {
      const a = this.allAccounts.find(item => item.AccountID === t.AccountID)?.NamaAkun || t.AccountID || '-';
      const c = this.allCategories.find(item => item.CategoryID === t.CategoryID)?.NamaKategori || t.CategoryID || '-';
      lines.push(`"${t.TransactionID}","${this.formatDateOnly(t.Tanggal)}","${t.TipeTransaksi}","${a}","${c}",${t.Nominal},"${(t.Deskripsi || '').replace(/"/g, '""')}","${t.KasirUsername || ''}"`);
    });

    const csvContent = '\uFEFF' + lines.join('\r\n');
    const filename = `Laporan_${this.reportType}_${this.reportWalletName.replace(/[^a-zA-Z0-9]/g, '_')}_${this.reportPeriodLabel.replace(/[^a-zA-Z0-9]/g, '_')}.csv`;
    this.downloadBlob(csvContent, filename, 'text/csv;charset=utf-8;');

    Swal.fire({
      icon: 'success',
      title: 'Laporan Diunduh!',
      text: 'File CSV laporan lengkap berhasil diunduh.',
      timer: 1800,
      showConfirmButton: false,
      customClass: { popup: 'swal2-modern-card' }
    });
  }
};
