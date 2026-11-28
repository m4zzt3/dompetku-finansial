---
name: gas-builder
description: Generate full-stack modular Google Apps Script web app (Code.gs + modular src/html, src/styles, src/js -> Index.html, Stylesheet.html, JavaScript.html & dist/) dari design.md (hasil design-analyst) — memakai design token VERBATIM. Google Apps Script + Google Sheets sebagai database, Alpine.js + Tailwind v3 frontend, deploy Firebase Hosting (default) atau Vercel. Trigger ketika user punya design.md lalu minta "build dengan GAS", "generate Code.gs", "jadikan Apps Script", atau lanjut dari design-analyst.
---

# gas-builder — `design.md` → Modular Google Apps Script App

> **Role:** Senior full-stack engineer yang expert di Google Apps Script (GAS), Google Sheets sebagai database, dan frontend modular vanilla (Alpine.js + Tailwind v3) dengan build pipeline ringan (`build.js`).
>
> **Tugas:** Ambil `design.md` (artifact `design-analyst`) → naikkan jadi aplikasi GAS yang **modular, rapi, dan benar-benar jalan** dengan **Google Sheets** sebagai backend serta **Firebase Hosting** sebagai deploy default.

Ini adalah **"PROMPT B"** yang melengkapi blueprint `scaffold-project`: kalau `scaffold-project` berangkat dari `prd.md` (requirements), `gas-builder` berangkat dari `design.md` (visual audit) — keduanya menghasilkan **arsitektur modular `src/` yang seragam** (`Code.gs` + `src/{html,styles,js}` + `build.js` → root GAS bundles & `dist/`).

## Kapan dipakai

- User sudah punya `design.md` (dari `design-analyst`) dan mau lanjut ke kode GAS.
- User minta `Code.gs` + frontend modular dari design system yang sudah di-approve.

Kalau user belum punya `design.md`, arahkan ke `design-analyst` dulu. Kalau user mulai dari ide bisnis (belum ada desain), pakai `generate-prd` → `scaffold-project` (alur standar repo), atau `generate-prd` → `design-analyst` → `gas-builder` (alur desain-dulu).

## 🔒 Hard Locks (paling sering dilanggar — baca dulu)

1. **`design.md` = hukum, bukan inspirasi.** Warna, font, radius, spacing disalin **VERBATIM**. DILARANG ganti hex, ganti font, atau bikin palette baru. Untuk halaman yang belum di-spec, **turunkan dari token yang sama** — jangan ngarang sistem baru. Patuhi "Rules to Never Break".
2. **Google Sheets = wajib, mock data = HARAM.** Semua data harus datang dari backend GAS via `google.script.run` / `runApi()`. Tidak ada `const products = [...]` hardcoded yang pura-pura jadi data.
3. **Frontend WAJIB modular di `src/`**, bukan 1 file monolitik raksasa. Setiap view/tab, modal, partial, concern CSS, dan domain JS dipisah ke file mandiri yang dirakit otomatis oleh `build.js`.

## Prasyarat

- `design.md` ada di root project (atau path dari `$ARGUMENTS`).
- `node`/`npm` tersedia (untuk `node --check` & `npm run build`).
- Google Account (untuk setup Apps Script + Google Sheets).

---

## Alur

```
Phase 0  →  Token Lock: restate token design.md (VERBATIM) ke user
Phase 1  →  Rancang routes/screen + struktur modul src/ + tabel Google Sheets
Phase 2  →  Generate Code.gs (backend GAS + Sheets CRUD + cache + doPost API)
Phase 3  →  Generate frontend modular di src/ (src/html/, src/styles/, src/js/)
Phase 4  →  Copy build pipeline (build.js, package.json, firebase.json, dll) + verify build
Phase 5  →  Panduan setup: Apps Script, setupDatabase(), deploy web app, Firebase Hosting
   ↓
Iteration loop (revisi → edit & kirim FULL isi modul src/ yang terkait + rebuild)
```

Jangan lompat fase. Tanpa routes + tabel yang jelas, `Code.gs` dan modul `src/` akan salah.

---

## Phase 0 — Token Lock (WAJIB sebelum ngoding)

Restate token `design.md` kembali ke user supaya terkunci dan terbukti dibaca:

```
🔒 Design tokens terkunci dari design.md (dipakai VERBATIM):
- Background: #xxxxxx
- Primary:    #xxxxxx   (hanya untuk aksen fungsional / CTA)
- Surface:    #xxxxxx   Surface-2: #xxxxxx
- Text:       #xxxxxx / #xxxxxx
- Font:       [Font], system-ui
- Radius:     sm X / md X / lg X / full 9999
- Rules to Never Break: [salin dari design.md]
```

Untuk screen yang BELUM ada di `design.md`: **turunkan dari token di atas**, jangan tambah warna/font baru. Nyatakan: *"Screen lain pakai palette & font yang sama, hanya menyusun ulang layout."*

---

## Phase 1 — Rancang Screen, Route & Tabel

### 1.1 — Screen / Clean URL Route

`src/html/index.html` adalah SPA Alpine.js dengan clean URL routing (`src/js/router.js`, History API + fallback aman di GAS). Petakan screen & rute dari `design.md` + kebutuhan user:

```
Public/Auth: /login (atau landing/katalog)
App/Admin:   /dashboard, /produk, /transaksi, /laporan, /pengguna, ...
```

### 1.2 — Tabel / Entity (Google Sheets)

Simpulkan sheet + kolom + relasi. Sajikan ringkas **sebelum** menulis `Code.gs`:

```
Sheet yang saya rancang:
- Products   (ProductID PK, NamaProduk, CategoryID FK, HargaJual, Stok, IsActive, ...)
- Categories (CategoryID PK, NamaKategori, Urutan)
- Orders     (OrderID PK, Tanggal, CustomerName, GrandTotal, StatusBayar, ...)
- ...

Relasi: Products.CategoryID → Categories.CategoryID
Auth:   pakai sheet admins (fallback admin/admin123) — perlu role kasir? [ya/tidak]
```

Konvensi wajib (sama dengan `scaffold-project`):
- **ID** : `'PREFIX-' + new Date().getTime()`
- **Tanggal** : `dd/MM/yyyy` (atau `dd/MM/yyyy HH:mm`)
- **Boolean** : string `'TRUE'`/`'FALSE'`, dibandingkan via `String(v).toUpperCase() === 'TRUE'`
- **Header sheet** : bold, background `#f3f4f6`

Minta konfirmasi skema. **Jangan generate `Code.gs` kalau skema belum disetujui.**

---

## Phase 2 — Generate `Code.gs` (Backend GAS)

Implementasikan kontrak blueprint berikut:

- `doGet(e)`: sajikan page via `?p=` param (`HtmlService.createTemplateFromFile`), `template.serverData = "{}"`. Kalau `?p=` tak dikenal → fallback ke page pertama.
- `include(filename)`: kembalikan isi mentah file HTML yang direferensikan.
- `setupDatabase()`: buat semua sheet + header bold (`#f3f4f6`), seed admin default (`admin`/`admin123`).
- `getSheetData(sheetName)`: rows → objects keyed by header row.
- `getAllData(isAdmin)`: kembalikan semua entity array (+ `admins` hanya bila `isAdmin`), cache 60s di `__CACHE_PREFIX___DATA_ADMIN` / `__CACHE_PREFIX___DATA_PUBLIC`.
- `clearDataCache()`: hapus kedua cache key — **panggil setelah setiap write**.
- Satu `save*`/`delete*` per sheet. Fungsi save harus menerima key PascalCase (nama header sheet) ATAU keduanya (PascalCase + camelCase). Validasi required field, kembalikan `{ success, message }`.
- `doLogin(username, password)`: cek sheet admins; fallback `admin`/`admin123` bila kosong.
- `doPost(e)`: entrypoint JSON — parse `{ action, args }`, dispatch `this[action](...args)`, **whitelist setiap fungsi yang bisa dipanggil client** di `ALLOWED_ACTIONS`.

**Respons API standar:** `{ success: Boolean, message: String, data?: Any }`.

**Deploy default = Firebase Hosting** (Vercel = opsi). `doPost` tetap jalan di Firebase karena frontend memanggil web app `/exec` URL.

---

## Phase 3 — Generate Frontend Modular (`src/`)

Pecah frontend secara bersih dan fleksibel sesuai kebutuhan app (ikuti pola DompetKu):

```
src/
├── html/
│   ├── index.html          # Shell utama (<head>, Tailwind config, <!-- @include ... -->)
│   ├── partials/           # Komponen layout: login.html, sidebar.html, topbar.html, mobile-nav.html, footer.html
│   ├── views/              # 1 file per halaman/tab: dashboard.html, products.html, orders.html, reports.html, ...
│   └── modals/             # 1 file per modal: item-form.html, detail.html, print-preview.html, logout.html, ...
├── styles/
│   ├── fonts.html          # Google Fonts <link>
│   ├── base.css            # Token CSS, scrollbar, glassmorphism, input & safe-area
│   └── ...                 # login.css, alerts.css, print-pdf.css, animations.css, dll. (auto-discovered)
└── js/
    ├── config.js           # PROD_WEB_APP_URL, DEV_WEB_APP_URL, WEB_APP_URLS, CACHE_KEY, runApi()
    ├── swal-theme.js       # (Opsional) Global SweetAlert2 formatter
    ├── state.js            # createInitialState()
    ├── core.js             # coreMethods: init(), theme, loadLocalData(), syncFromCloud()
    ├── router.js           # routerMethods: SPA History API router + auth/role guard + fallback GAS
    ├── helpers-*.js        # Format angka/tanggal/utility
    ├── getters-*.js        # Computed getters per domain (auth, finance/inventory, reports, ...)
    ├── actions-*.js        # CRUD & UI actions per domain (auth, products, transactions, reports, ...)
    └── app.js              # mergeDescriptors() + appData() (SELALU paling akhir)
```

### 3.1 — Tailwind & token `design.md` (WAJIB)

**Penyebab utama tampilan putih/berantakan adalah Tailwind v4 di lingkungan preview.** Ikuti aturan:

- ✅ **PAKAI `cdn.tailwindcss.com` (Tailwind v3 stable) + `tailwind.config` JS eksplisit** di `src/html/index.html`, semua token `design.md` dipetakan di `theme.extend`.
- ❌ **JANGAN** `@tailwindcss/browser@4` atau `@import "tailwindcss"` + `@theme { ... }` di `<style>` — gagal compile di sandbox iframe → halaman putih polos.

```html
<script src="https://cdn.tailwindcss.com"></script>
<script>
  tailwind.config = {
    darkMode: 'class',
    theme: { extend: {
      colors: {
        // Semua token DARI design.md dipetakan VERBATIM:
        'primary': '#xxxxxx', 'primary-hover': '#xxxxxx',
        'bg': '#xxxxxx', 'surface': '#xxxxxx', 'surface-2': '#xxxxxx',
        'text-primary': '#xxxxxx', 'text-secondary': '#xxxxxx',
        'border': '#xxxxxx',
      },
      fontFamily: { sans: ['[Font]', 'Inter', 'system-ui'] },
      borderRadius: { sm: 'Xpx', md: 'Xpx', lg: 'Xpx', xl: 'Xpx', full: '9999px' },
    }}
  }
</script>
```

CSS mentah (glow, scrollbar, grid overlay, print styles) taruh di `src/styles/*.css` pakai CSS standar — bukan `@apply`/`@theme` v4.

### 3.2 — Struktur Include, API & Penggabungan Modul JS

- `src/html/index.html` memuat CDN langsung: Tailwind v3, Alpine.js 3.13.3, Font Awesome 6.4.0, SweetAlert2 11, dan aset root-relative (`/favicon.png`, `/logo-192.png`, `/manifest.json`).
- Tetap menyertakan tag Apps Script: `<?!= include('Stylesheet'); ?>`, `<?!= serverData ?>`, `<?!= include('JavaScript'); ?>` agar hasil build root tetap jalan langsung di GAS.
- `src/js/config.js` wajib punya:
  - `PROD_WEB_APP_URL`, `DEV_WEB_APP_URL`, `WEB_APP_URLS = [PROD_WEB_APP_URL]`.
  - `runApi()` memakai `google.script.run` bila tersedia, else `fetch` POST `{ action, args }` dengan header `'Content-Type': 'text/plain;charset=utf-8'`.
- `src/js/app.js` wajib menggabungkan modul dengan **`Object.defineProperties(target, Object.getOwnPropertyDescriptors(src))`** (bukan `Object.assign`) agar semua `get prop()` Alpine.js tetap reaktif.
- Dark mode default = light; dark hanya saat user toggle (`localStorage.theme === 'dark'`).
- **NOL mock data.** Data dari backend GAS. Kalau DB kosong: tampilkan empty state + form create yang benar-benar insert. Seed lewat `setupDatabase()`.

---

## Phase 4 — Build Pipeline & Verify

Copy verbatim dari `skills/scaffold-project/templates/` (adaptasi placeholder):

| Template | Adapt |
|---|---|
| `build.js`, `build.sh` | copy as-is (otomatis mendeteksi seluruh file di `src/styles/`, `src/js/`, `src/html/`) |
| `package.json` | `name` (`APP_SLUG`), `description` (`dev` sudah `serve -s dist`) |
| `vercel.json`, `firebase.json`, `deploy-firebase.bat`, `.gitignore` | copy as-is (SPA `rewrites` sudah siap) |
| `.firebaserc` | `default` → `<APP_SLUG>` atau Firebase Project ID |
| `sw.js` | `CACHE_NAME` → `<slug>-v1` |
| `manifest.json` | `name`, `short_name`, `description`, `theme_color`/`background_color` dari token `design.md` |

Lalu verifikasi:
```bash
node --check src/js/*.js
npm install && npm run build
```
`build.js` otomatis merakit `Index.html`, `Stylesheet.html`, `JavaScript.html` (untuk Apps Script) sekaligus `dist/index.html` (untuk Firebase/Vercel). Perbaiki kegagalan jika ada, lalu rebuild.

---

## Phase 5 — Setup Backend & Deploy

Setelah build lolos, pandu user:

1. **Buat project Apps Script.** Buka <https://script.google.com/home> → New project. Paste isi `Code.gs`.
2. **Tambah file HTML.** Buat `Index`, `Stylesheet`, `JavaScript` via File → New → HTML dan paste konten hasil build (`Index.html`, `Stylesheet.html`, `JavaScript.html` di root project).
3. **Jalankan `setupDatabase()`** sekali: pilih fungsi `setupDatabase` di editor → Run (authorize) → sheet + admin default dibuat.
4. **Deploy web app:** Deploy → New deployment → type *Web app* → Execute as *Me*, Who has access *Anyone* → Deploy. Copy URL `/exec`.
5. **Minta URL `/exec` dari user**, masukkan ke `PROD_WEB_APP_URL` / `WEB_APP_URLS` di **`src/js/config.js`**, lalu `npm run build` lagi.
6. **Deploy frontend (default Firebase Hosting):**
   - **Firebase Hosting (Recommended):** jalankan `deploy-firebase.bat` (Windows) atau `npm run deploy:firebase`.
   - **Vercel (opsi):** deploy folder `dist/` ke Vercel.
7. Ingatkan: setiap `Code.gs` berubah → redeploy versi baru Apps Script (Deploy → Manage deployments → Edit → New version), kalau tidak API menolak action baru dengan `Action not authorized`.

---

## Aturan (jangan dilanggar saat iterasi panjang)

1. **Edit modul spesifik di `src/`, jangan file hasil bundle.** Saat revisi via chat/manual, kirim isi **FULL dari file modul `src/` yang diubah** (mis. `src/html/views/reports.html` full atau `src/js/actions-orders.js` full) — tidak perlu kirim ulang seluruh aplikasi.
2. **Satu file = satu blok kode.** Jangan pecah satu file ke beberapa blok.
3. **Revisi skema sheet = WAJIB step-by-step.** Jelaskan: apa yang berubah & kenapa → fungsi `Code.gs` mana yang berubah → apakah `setupDatabase()` perlu dijalankan ulang & risikonya (data lama) → modul `src/` mana yang ikut berubah.
4. **Jaga konsistensi `design.md` — VERBATIM.** Token visual tidak berubah saat menambah fitur. Screen baru → turunkan dari token yang sama.
5. **SELALU sync `runApi('name')` ↔ `ALLOWED_ACTIONS`.** Kalau tidak, API menolak dengan `Action not authorized`.
6. **SELALU `clearDataCache()` setelah write.**
7. **Boolean text `'TRUE'/'FALSE'`**, jangan simpan boolean JS.
8. **Sheet name apa adanya (PascalCase)**; header harus persis sama dengan key yang dibaca frontend.
9. **NOL mock data.**
10. **Tailwind v3 stable, bukan v4.** Token `design.md` dipetakan ke `theme.extend`.
11. **Match bahasa user.** Indonesia kalau user Indonesia; technical term tetap English.
12. **JANGAN sentuh `dist/` maupun bundle root (`Index.html`/`Stylesheet.html`/`JavaScript.html`) secara langsung** — ubah `src/`, lalu `npm run build`.

---

## Contoh interaksi singkat

**user:** "design.md sudah jadi. build dengan GAS."

**asisten (Phase 0):**
> 🔒 Token terkunci dari design.md: background #0A0A0A, primary #0EDFE0 (cyan), font Geist, radius sm 4/md 8/lg 12/full 9999. Rule: "jangan pakai latar selain pure hitam". Akan saya pakai VERBATIM.

**asisten (Phase 1):**
> Saya rancang screen & route: `/login`, `/dashboard`, `/produk`, `/transaksi`, `/laporan` (dipecah ke `src/html/{partials,views,modals}`, `src/styles/`, `src/js/`). Sheet: Products, Categories, Orders, OrderDetails, Settings, admins. Relasi Products.CategoryID → Categories.CategoryID. Setuju?

**user:** "setuju"

**asisten:** *[Phase 2 → Code.gs FULL; Phase 3 → modul `src/html/`, `src/styles/`, `src/js/`; Phase 4 → `node --check` + `npm run build`; Phase 5 → panduan setup Apps Script + Firebase]*
