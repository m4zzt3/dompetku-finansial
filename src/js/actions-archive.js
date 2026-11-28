// Yearly Backup, Archive & JSON/CSV Export Actions
const archiveActions = {
  // ================= CADANGAN & ARSIP TAHUNAN METHODS =================
  extractYearFromStr(dateStr) {
    if (!dateStr) return null;
    const d = this.parseDateString(dateStr);
    if (!isNaN(d.getTime())) return d.getFullYear();
    return null;
  },

  async loadArchiveYears() {
    try {
      const res = await runApi('getArchiveYears');
      if (res && res.success && Array.isArray(res.years)) {
        this.archiveYears = res.years;
        this.archivesList = res.archives || [];
      } else {
        const stored = localStorage.getItem('DOMPETKU_ARCHIVES');
        if (stored) {
          const parsed = JSON.parse(stored);
          this.archiveYears = Object.keys(parsed).map(Number).sort((a, b) => b - a);
          this.archivesList = Object.values(parsed).map(p => p.meta);
        }
      }
    } catch (e) {
      console.warn('Error loadArchiveYears:', e);
    }
  },

  async selectArchiveYear(year) {
    if (year === null || year === '' || year === 'active') {
      this.selectedArchiveYear = null;
      this.archiveData = null;
      this.refreshActiveWalletData();
      return;
    }
    this.isLoadingArchive = true;
    try {
      const y = Number(year);
      let data = null;
      const res = await runApi('getArchiveData', [y]);
      if (res && res.success) {
        data = res;
      } else {
        const stored = localStorage.getItem('DOMPETKU_ARCHIVES');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed[y]) data = parsed[y];
        }
      }

      if (data) {
        this.selectedArchiveYear = y;
        this.archiveData = data;
        this.refreshActiveWalletData();
      } else {
        Swal.fire({
          icon: 'error',
          title: 'Gagal Memuat Arsip',
          text: 'Data arsip tahun ' + y + ' tidak ditemukan.',
          customClass: { popup: 'swal2-modern-card' }
        });
      }
    } finally {
      this.isLoadingArchive = false;
    }
  },

  async processYearlyArchive() {
    const summary = this.archiveSummaryForSelectedYear;
    if (summary.txnCount === 0 && summary.trfCount === 0) {
      Swal.fire({
        icon: 'info',
        title: 'Tidak Ada Data',
        text: `Tidak ada mutasi transaksi aktif pada tahun ${summary.year} untuk diarsipkan.`,
        customClass: { popup: 'swal2-modern-card' }
      });
      return;
    }

    const confirm = await Swal.fire({
      title: `Tutup Buku Tahun ${summary.year}?`,
      html: `
        <div class="text-left text-sm space-y-3 mt-3 text-slate-600 dark:text-slate-300">
          <p>Tindakan ini akan mengarsipkan mutasi dan mereset sheet transaksi aktif:</p>
          <div class="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-1.5 text-xs text-emerald-800 dark:text-emerald-300">
            <div class="flex justify-between"><span>Total Transaksi Diarsip:</span><b>${summary.txnCount} baris</b></div>
            <div class="flex justify-between"><span>Total Pindah Dana Diarsip:</span><b>${summary.trfCount} baris</b></div>
            <div class="flex justify-between"><span>Tab Target:</span><b>Archive_Transactions_${summary.year}</b></div>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            ✓ Sheet transaksi aktif akan kosong dan kembali ringan.<br>
            ✓ Saldo akhir setiap rekening dikunci menjadi Saldo Awal baru.<br>
            ✓ Data arsip tetap dapat diakses di menu Arsip.
          </p>
        </div>
      `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Ya, Tutup Buku & Arsipkan',
      cancelButtonText: 'Batal',
      confirmButtonColor: '#059669',
      cancelButtonColor: '#64748b',
      reverseButtons: true,
      customClass: { popup: 'swal2-modern-card' }
    });

    if (!confirm.isConfirmed) return;

    this.isProcessingArchive = true;
    try {
      const res = await runApi('archiveYearData', [summary.year, this.currentUser.Username]);
      
      // Mode offline / standalone fallback jika web app URL masih placeholder
      if (!res || !res.success) {
        if (!WEB_APP_URLS || WEB_APP_URLS[0].includes('...')) {
          const y = summary.year;
          const archivedTxns = this.allTransactions.filter(t => this.extractYearFromStr(t.Tanggal) === y);
          const archivedTrfs = this.allTransfers.filter(tr => this.extractYearFromStr(tr.Tanggal) === y);
          
          this.allTransactions = this.allTransactions.filter(t => this.extractYearFromStr(t.Tanggal) !== y);
          this.allTransfers = this.allTransfers.filter(tr => this.extractYearFromStr(tr.Tanggal) !== y);
          
          // Kunci saldo awal
          this.allAccounts.forEach(a => {
            a.SaldoAwal = a.SaldoSekarang;
          });

          let archives = {};
          try {
            archives = JSON.parse(localStorage.getItem('DOMPETKU_ARCHIVES') || '{}');
          } catch(e) {}

          const arcMeta = {
            ArchiveID: 'ARC-' + y + '-' + Date.now(),
            Tahun: y,
            TanggalArsip: this.formatDateInput(new Date()),
            TotalTransaksi: archivedTxns.length,
            TotalPindahDana: archivedTrfs.length,
            Operator: this.currentUser.Username,
            Status: 'TERARSIP'
          };

          archives[y] = {
            year: y,
            transactions: archivedTxns,
            transfers: archivedTrfs,
            meta: arcMeta
          };

          localStorage.setItem('DOMPETKU_ARCHIVES', JSON.stringify(archives));
          this.saveLocalData();
          await this.loadArchiveYears();
          this.refreshActiveWalletData();

          Swal.fire({
            icon: 'success',
            title: 'Tutup Buku Berhasil!',
            text: `${archivedTxns.length} transaksi & ${archivedTrfs.length} pindah dana tahun ${y} berhasil dipindahkan ke arsip!`,
            customClass: { popup: 'swal2-modern-card' }
          });
          return;
        }

        Swal.fire({
          icon: 'error',
          title: 'Gagal Mengarsipkan',
          text: res ? res.message : 'Koneksi backend gagal.',
          customClass: { popup: 'swal2-modern-card' }
        });
        return;
      }

      // Server success
      await this.syncFromCloud();
      await this.loadArchiveYears();

      Swal.fire({
        icon: 'success',
        title: 'Tutup Buku Berhasil!',
        text: res.message,
        customClass: { popup: 'swal2-modern-card' }
      });
    } catch (err) {
      Swal.fire({
        icon: 'error',
        title: 'Terjadi Kesalahan',
        text: err.toString(),
        customClass: { popup: 'swal2-modern-card' }
      });
    } finally {
      this.isProcessingArchive = false;
    }
  },

  async restoreArchive(year) {
    const confirm = await Swal.fire({
      title: `Pulihkan Arsip Tahun ${year}?`,
      text: `Data transaksi tahun ${year} akan dikembalikan ke sheet transaksi aktif.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Ya, Pulihkan ke Sheet Aktif',
      cancelButtonText: 'Batal',
      confirmButtonColor: '#2563eb',
      cancelButtonColor: '#64748b',
      reverseButtons: true,
      customClass: { popup: 'swal2-modern-card' }
    });

    if (!confirm.isConfirmed) return;

    try {
      const res = await runApi('restoreArchiveData', [year]);
      if (!res || !res.success) {
        const stored = localStorage.getItem('DOMPETKU_ARCHIVES');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed[year]) {
            this.allTransactions.push(...parsed[year].transactions);
            this.allTransfers.push(...parsed[year].transfers);
            delete parsed[year];
            localStorage.setItem('DOMPETKU_ARCHIVES', JSON.stringify(parsed));
            this.saveLocalData();
            await this.loadArchiveYears();
            this.refreshActiveWalletData();
            Swal.fire({
              icon: 'success',
              title: 'Data Dipulihkan!',
              text: `Transaksi tahun ${year} berhasil dipulihkan ke sheet aktif.`,
              customClass: { popup: 'swal2-modern-card' }
            });
            return;
          }
        }
        Swal.fire({
          icon: 'error',
          title: 'Gagal Memulihkan',
          text: res ? res.message : 'Server error',
          customClass: { popup: 'swal2-modern-card' }
        });
        return;
      }

      await this.syncFromCloud();
      await this.loadArchiveYears();
      Swal.fire({
        icon: 'success',
        title: 'Data Dipulihkan!',
        text: res.message,
        customClass: { popup: 'swal2-modern-card' }
      });
    } catch (err) {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: err.toString(),
        customClass: { popup: 'swal2-modern-card' }
      });
    }
  },

  downloadFullBackupJSON() {
    const backupData = {
      appName: 'DompetKu',
      exportDate: new Date().toISOString(),
      wallets: this.wallets,
      accounts: this.allAccounts,
      transactions: this.allTransactions,
      transfers: this.allTransfers,
      categories: this.allCategories,
      users: this.users,
      settings: this.settings,
      archivesList: this.archivesList
    };
    const jsonStr = JSON.stringify(backupData, null, 2);
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    this.downloadBlob(jsonStr, `DompetKu_FullBackup_${dateStr}.json`, 'application/json');
    
    Swal.fire({
      icon: 'success',
      title: 'Cadangan Terunduh!',
      text: 'File JSON cadangan lengkap berhasil disimpan.',
      timer: 2000,
      showConfirmButton: false,
      customClass: { popup: 'swal2-modern-card' }
    });
  },

  downloadActiveTransactionsCSV() {
    this.exportTransactionsToCSV(this.allTransactions, 'DompetKu_Transaksi_Aktif');
  },

  async downloadArchiveCSV(year) {
    const y = Number(year);
    let txns = [];
    if (this.archiveData && this.archiveData.year === y) {
      txns = this.archiveData.transactions || [];
    } else {
      const res = await runApi('getArchiveData', [y]);
      if (res && res.success && res.transactions) {
        txns = res.transactions;
      } else {
        const stored = localStorage.getItem('DOMPETKU_ARCHIVES');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed[y]) txns = parsed[y].transactions || [];
        }
      }
    }
    this.exportTransactionsToCSV(txns, `DompetKu_Arsip_${y}`);
  },

  exportTransactionsToCSV(txnsList, filenamePrefix) {
    if (!txnsList || txnsList.length === 0) {
      Swal.fire({
        icon: 'info',
        title: 'Data Kosong',
        text: 'Tidak ada data transaksi untuk diekspor.',
        customClass: { popup: 'swal2-modern-card' }
      });
      return;
    }
    
    const headers = ['TransactionID', 'Dompet', 'Tanggal', 'Tipe', 'Akun', 'Kategori', 'Nominal', 'Deskripsi', 'Kasir'];
    const rows = [headers.join(',')];

    txnsList.forEach(t => {
      const w = this.wallets.find(item => item.WalletID === t.WalletID)?.NamaDompet || t.WalletID || '-';
      const a = this.allAccounts.find(item => item.AccountID === t.AccountID)?.NamaAkun || t.AccountID || '-';
      const c = this.allCategories.find(item => item.CategoryID === t.CategoryID)?.NamaKategori || t.CategoryID || '-';
      const row = [
        `"${t.TransactionID || ''}"`,
        `"${w}"`,
        `"${t.Tanggal || ''}"`,
        `"${t.TipeTransaksi || ''}"`,
        `"${a}"`,
        `"${c}"`,
        t.Nominal || 0,
        `"${(t.Deskripsi || '').replace(/"/g, '""')}"`,
        `"${t.KasirUsername || ''}"`
      ];
      rows.push(row.join(','));
    });

    const csvContent = '\uFEFF' + rows.join('\r\n');
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    this.downloadBlob(csvContent, `${filenamePrefix}_${dateStr}.csv`, 'text/csv;charset=utf-8;');
    
    Swal.fire({
      icon: 'success',
      title: 'CSV Berhasil Diunduh!',
      text: 'File CSV berhasil dibuat dan siap dibuka di Microsoft Excel.',
      timer: 2000,
      showConfirmButton: false,
      customClass: { popup: 'swal2-modern-card' }
    });
  },

  downloadBlob(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
};
