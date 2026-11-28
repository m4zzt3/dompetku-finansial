// Period Navigation, Currency Formatting & Date Helpers
const dateFormatHelpers = {
  // METODE NAVIGASI FILTER BULAN
  prevMonth() {
    this.isAllPeriod = false;
    if (this.selectedMonth === 0) {
      this.selectedMonth = 11;
      this.selectedYear--;
    } else {
      this.selectedMonth--;
    }
    this.tempPickerYear = this.selectedYear;
  },

  nextMonth() {
    this.isAllPeriod = false;
    if (this.selectedMonth === 11) {
      this.selectedMonth = 0;
      this.selectedYear++;
    } else {
      this.selectedMonth++;
    }
    this.tempPickerYear = this.selectedYear;
  },

  setThisMonth() {
    const now = new Date();
    this.selectedMonth = now.getMonth();
    this.selectedYear = now.getFullYear();
    this.tempPickerYear = this.selectedYear;
    this.isAllPeriod = false;
    this.showMonthPickerModal = false;
  },

  setMonth(monthIndex, year = null) {
    this.selectedMonth = monthIndex;
    if (year !== null) {
      this.selectedYear = year;
      this.tempPickerYear = year;
    }
    this.isAllPeriod = false;
    this.showMonthPickerModal = false;
  },

  toggleAllPeriod() {
    this.isAllPeriod = !this.isAllPeriod;
    this.showMonthPickerModal = false;
  },

  openMonthPicker() {
    this.tempPickerYear = this.selectedYear;
    this.showMonthPickerModal = true;
  },

  isItemInSelectedPeriod(dateStr) {
    if (this.isAllPeriod) return true;
    if (!dateStr) return false;
    const d = this.parseDateString(dateStr);
    if (isNaN(d.getTime())) return false;
    return d.getMonth() === this.selectedMonth && d.getFullYear() === this.selectedYear;
  },

  // UTILITIES & FORMATTERS
  formatRupiah(num) {
    if (num === null || num === undefined || isNaN(num)) return 'Rp 0';
    return 'Rp ' + Number(num).toLocaleString('id-ID');
  },

  formatDateInput(d) {
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${day}/${month}/${year} ${hours}:${minutes}`;
  },

  formatDateDisplay(str) {
    if (!str) return '-';
    if (str instanceof Date) {
      return this.formatDateInput(str);
    }
    if (typeof str === 'string') {
      const trimmed = str.trim();
      if (/^\d{1,2}\/\d{1,2}\/\d{4}/.test(trimmed)) {
        return trimmed;
      }
    }
    const d = this.parseDateString(str);
    if (!d || isNaN(d.getTime()) || d.getTime() === 0) return String(str);
    return this.formatDateInput(d);
  },

  formatDateOnly(str) {
    if (!str) return '-';
    if (str instanceof Date) {
      const day = String(str.getDate()).padStart(2, '0');
      const month = String(str.getMonth() + 1).padStart(2, '0');
      const year = str.getFullYear();
      return `${day}/${month}/${year}`;
    }
    if (typeof str === 'string') {
      const trimmed = str.trim();
      const matchSlash = trimmed.match(/^(\d{1,2}\/\d{1,2}\/\d{4})/);
      if (matchSlash) {
        return matchSlash[1];
      }
    }
    const d = this.parseDateString(str);
    if (!d || isNaN(d.getTime()) || d.getTime() === 0) {
      if (typeof str === 'string' && /^\d{4}-\d{2}-\d{2}/.test(str)) {
        const parts = str.substring(0, 10).split('-');
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
      return String(str);
    }
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  },

  parseDateString(str) {
    if (!str) return new Date(0);
    if (str instanceof Date) return str;
    try {
      if (typeof str === 'string') {
        const parts = str.trim().split(' ');
        const sep = parts[0].includes('/') ? '/' : (parts[0].includes('-') ? '-' : null);
        if (sep) {
          const dateParts = parts[0].split(sep);
          if (dateParts.length === 3) {
            if (dateParts[0].length === 4) {
              return new Date(str);
            }
            const timeParts = (parts[1] || '00:00').split(':');
            const day = parseInt(dateParts[0], 10);
            const month = parseInt(dateParts[1], 10) - 1;
            const year = parseInt(dateParts[2], 10);
            const hours = parseInt(timeParts[0] || 0, 10);
            const minutes = parseInt(timeParts[1] || 0, 10);
            return new Date(year, month, day, hours, minutes);
          }
        }
      }
    } catch (e) {}
    const fallback = new Date(str);
    return isNaN(fallback.getTime()) ? new Date(0) : fallback;
  },

  toInputDateFormat(d) {
    if (!d || isNaN(d.getTime())) d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  },

  toInputTimeFormat(d) {
    if (!d || isNaN(d.getTime())) d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${min}`;
  },

  openDatePicker(el) {
    if (el && typeof el.showPicker === 'function') {
      try {
        el.showPicker();
      } catch (e) {}
    }
  },

  formatDateFromInputs(dateStr, timeStr) {
    if (!dateStr) {
      const now = new Date();
      dateStr = this.toInputDateFormat(now);
      timeStr = timeStr || this.toInputTimeFormat(now);
    }
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const yyyy = parts[0];
      const mm = parts[1];
      const dd = parts[2];
      const time = timeStr || '00:00';
      return `${dd}/${mm}/${yyyy} ${time}`;
    }
    return dateStr;
  },

  setDateToday(formType) {
    const now = new Date();
    const dateStr = this.toInputDateFormat(now);
    const timeStr = this.toInputTimeFormat(now);
    if (formType === 'transfer') {
      this.transferForm.TanggalDate = dateStr;
      this.transferForm.TanggalTime = timeStr;
    } else {
      this.txnForm.TanggalDate = dateStr;
      this.txnForm.TanggalTime = timeStr;
    }
  },

  setDateYesterday(formType) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const dateStr = this.toInputDateFormat(yesterday);
    const timeStr = this.toInputTimeFormat(yesterday);
    if (formType === 'transfer') {
      this.transferForm.TanggalDate = dateStr;
      this.transferForm.TanggalTime = timeStr;
    } else {
      this.txnForm.TanggalDate = dateStr;
      this.txnForm.TanggalTime = timeStr;
    }
  },

  isDateToday(dateStr) {
    if (!dateStr) return false;
    return dateStr === this.toInputDateFormat(new Date());
  },

  isDateYesterday(dateStr) {
    if (!dateStr) return false;
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return dateStr === this.toInputDateFormat(d);
  }
};
