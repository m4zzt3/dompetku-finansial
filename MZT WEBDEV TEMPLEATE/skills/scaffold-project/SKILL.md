---
name: scaffold-project
description: Scaffold a complete modular project from a prd.md using the Mazte blueprint (Google Apps Script + Google Sheets backend, modular Alpine.js + Tailwind v3 frontend in src/, build.js → GAS root bundles & dist/ → Firebase Hosting / Vercel). Use when the user says scaffold, bikin proyek baru, buat project baru, generate app from PRD, or runs /init in a fresh folder that contains prd.md, so the project gets a matching AGENTS.md and modular boilerplate.
---

# scaffold-project

Generate a full, **modular** project from a product requirements file (`prd.md`) following the Mazte blueprint (referensi: DompetKu / Gudang Farmasi / Ceisya Shop): a Google Apps Script (`Code.gs`) backend that CRUDs Google Sheets, a modular Alpine.js + Tailwind v3 frontend organized cleanly under `src/`, and a `build.js` pipeline that outputs both Google Apps Script bundles (`Index.html`, `Stylesheet.html`, `JavaScript.html`) and `dist/` for Firebase Hosting / Vercel.

## Prerequisites

- The project folder must contain a `prd.md`. If `prd.md` does not exist, trigger the **`generate-prd`** skill first to create it from the user's idea before scaffolding.
- `node`/`npm` available (for `npm run build` and `node --check`).

## What this skill produces

1. Boilerplate build & deploy pipeline (copied verbatim from `templates/`): `build.js`, `build.sh`, `package.json`, `vercel.json`, `firebase.json`, `.firebaserc`, `deploy-firebase.bat`, `sw.js`, `manifest.json`, `.gitignore`.
2. Backend: `Code.gs` (Google Apps Script — tetap 1 file backend agar mudah dipasang di Apps Script).
3. Modular Frontend di `src/` (source of truth — **jangan buat 1 file monolitik raksasa**):
   - `src/html/`: `index.html` (shell utama dengan `<!-- @include ... -->`), `partials/`, `views/` (1 file per tab/halaman), `modals/` (1 file per modal).
   - `src/styles/`: `fonts.html`, `base.css`, plus file CSS terpisah per concern (`login.css`, `alerts.css`, `print-pdf.css`, `animations.css`, dll.).
   - `src/js/`: modul JS mandiri per domain (`config.js`, `state.js`, `core.js`, `router.js`, `helpers-*.js`, `getters-*.js`, `actions-*.js`, dan `app.js`).
4. Auto-generated bundles saat `npm run build`: `Index.html`, `Stylesheet.html`, `JavaScript.html` (untuk Apps Script) + `dist/index.html` (untuk Firebase/Vercel).
5. `AGENTS.md` documenting the generated repo (adapted from `templates/AGENTS.md.blueprint`).

## Workflow

### 1. Read the PRD
Read `prd.md` at the project root (or `$ARGUMENTS` if a path is given). Extract:
- **App name** and one-line description (Indonesian, as written in the PRD).
- **Roles, screens/tabs, modals & routes** (e.g. `/login`, `/dashboard`, `/produk`, `/transaksi`, `/laporan`).
- **Data model**: every Google Sheet name + its columns; note primary/foreign keys.
- **Business rules** that must be enforced client-side (visibility filters, ordering, role guards, calculations, etc.).

### 2. Copy boilerplate
Copy these files verbatim from `templates/` to the project root, adapting placeholders:

| Template | Adapt |
|---|---|
| `templates/build.js`, `templates/build.sh` | copy as-is (auto-discovers `src/styles/*.css`, `src/js/**/*.js`, and `src/html/*.html`) |
| `templates/package.json` | `name` (`APP_SLUG`), `description` (`dev` sudah `serve -s dist` untuk SPA routing) |
| `templates/vercel.json`, `templates/firebase.json`, `templates/deploy-firebase.bat`, `templates/.gitignore` | copy as-is (`firebase.json` & `vercel.json` sudah dilengkapi SPA `rewrites`) |
| `templates/.firebaserc` | `default` → `<APP_SLUG>` or Firebase Project ID |
| `templates/sw.js` | `CACHE_NAME` → `<slug>-v1` (sudah mendukung SPA offline fallback ke `/index.html`) |
| `templates/manifest.json` | `name`, `short_name`, `description`, `theme_color` & `background_color` sesuai warna brand PRD |

### 3. Write the backend (`Code.gs`)
Implement the blueprint contract:
- `doGet(e)`: serve page by `?p=` param (`HtmlService.createTemplateFromFile`), `template.serverData = "{}"`.
- `include(filename)`: return raw content of a referenced HTML file.
- `setupDatabase()`: create all sheets + bold header rows (`#f3f4f6`), seed a default admin.
- `getSheetData(sheetName)`: rows → objects keyed by header row.
- `getAllData(isAdmin)`: returns every entity array (+ `admins` when `isAdmin`), cached 60s under `__CACHE_PREFIX___DATA_ADMIN`/`__CACHE_PREFIX___DATA_PUBLIC`.
- `clearDataCache()`: remove both cache keys — **call after every write**.
- One `save*`/`delete*` per sheet; save functions must accept the frontend's PascalCase keys (sheet header names) OR both PascalCase and camelCase. Validate required fields, return `{ success, message }`.
- `doLogin(username, password)`: check admin sheet; fallback `admin`/`admin123` when empty.
- `doPost(e)`: JSON entrypoint — parse `{ action, args }`, dispatch `this[action](...args)`, whitelist every client-callable function in `ALLOWED_ACTIONS`.

Conventions: dates `dd/MM/yyyy` (atau `dd/MM/yyyy HH:mm`); IDs `'PREFIX-' + new Date().getTime()`; booleans stored as `'TRUE'`/`'FALSE'` and compared via `String(v).toUpperCase() === 'TRUE'`.

### 4. Write the modular frontend (`src/`)

Pecah frontend secara **fleksibel sesuai domain aplikasi di `prd.md`** — setiap file fokus pada satu tanggung jawab (±50–500 baris, mudah dicari & diedit):

#### 4.1 — Styles (`src/styles/`)
`build.js` otomatis mengumpulkan semua `*.html` (tag `<link>` font) + semua `*.css` (prioritas: `base.css` dulu, sisanya alfabetis; atau pakai `src/styles/order.json` bila butuh urutan khusus):
- `src/styles/fonts.html`: `<link>` Google Fonts.
- `src/styles/base.css`: CSS variables, scrollbar, glassmorphism, input styling, safe-area PWA.
- Pisahkan concern lain ke file sendiri sesuai kebutuhan app: mis. `login.css`, `alerts.css`, `print-pdf.css`, `animations.css`, `components.css`.

#### 4.2 — HTML (`src/html/`)
Gunakan direktif `<!-- @include relative/path.html -->` (didukung rekursif oleh `build.js`):
- `src/html/index.html`: Shell utama (`<head>` dengan Tailwind v3 `cdn.tailwindcss.com` + `tailwind.config`, Alpine.js 3.13.3, Font Awesome 6.4.0, SweetAlert2 11, root-relative assets `/favicon.png`, `/logo-192.png`, `/manifest.json`, `<?!= include('Stylesheet'); ?>`, `<?!= serverData ?>`, `<?!= include('JavaScript'); ?>`, dan `<!-- @include ... -->` untuk layout/views/modals).
- `src/html/partials/`: komponen layout bersama (sesuaikan dengan PRD — mis. `login.html`, `sidebar.html`, `topbar.html`, `mobile-nav.html`, `footer.html`, `save-progress.html`).
- `src/html/views/`: **1 file per tab/halaman** (contoh: `dashboard.html`, `catalog.html`, `pos.html`, `transactions.html`, `reports.html`, `users.html`, dll.).
- `src/html/modals/`: **1 file per modal** (contoh: `item-form.html`, `transaction-form.html`, `detail.html`, `print-preview.html`, `logout.html`, dll.).
- Semua path aset statis di HTML wajib root-relative (`/logo.png`, `/favicon.png`, `/manifest.json`) agar tetap tampil di semua clean URL route.

#### 4.3 — JavaScript (`src/js/`)
Setiap file di `src/js/` **WAJIB berupa JavaScript valid mandiri** (lolos `node --check`). `build.js` otomatis mengurutkan: `config.js` → `swal-theme.js`/`theme.js` → `state.js` → `core.js` → `router.js` → `helpers-*.js` → `getters-*.js` → `actions-*.js` → **`app.js` (selalu paling akhir)** — juga mendukung subfolder seperti `src/js/getters/` & `src/js/actions/` atau `src/js/order.json`:

- `src/js/config.js`:
  - Dua tipe URL Apps Script (Produksi & Developer):
    ```js
    const PROD_WEB_APP_URL = 'https://script.google.com/macros/s/PROD_WEB_APP_URL_HERE/exec';
    const DEV_WEB_APP_URL = 'https://script.google.com/macros/s/DEV_WEB_APP_URL_HERE/exec';
    const WEB_APP_URLS = [PROD_WEB_APP_URL];
    ```
  - Konstanta `CACHE_KEY` / session keys & `runApi()` (pakai `google.script.run` jika ada, else `fetch` POST `{ action, args }` dengan header `'Content-Type': 'text/plain;charset=utf-8'`).
- `src/js/state.js`: `function createInitialState() { return { ... }; }` — factory function agar setiap instance punya state segar (default light mode, dark mode hanya bila `localStorage.theme === 'dark'`).
- `src/js/core.js`: `const coreMethods = { async init() { ... }, loadLocalData() { ... }, syncFromCloud() { ... }, ... };`.
- `src/js/router.js` (sangat disarankan untuk app multi-tab/login): `const routerMethods = { ... };` — SPA Clean URL Router (History API `pushState`/`replaceState` + `popstate` + auth/role guard + fallback aman saat di Google Apps Script / `file://`).
- `src/js/helpers-*.js`, `src/js/getters-*.js`, `src/js/actions-*.js`: pecah per domain fitur (mis. `getters-auth.js`, `getters-reports.js`, `actions-auth.js`, `actions-products.js`, `actions-transactions.js`, `helpers-format.js`).
- `src/js/app.js` (wajib paling akhir): gabungkan semua modul memakai **`Object.getOwnPropertyDescriptors`** agar semua getter (`get ...()`) Alpine.js tetap reaktif dan TIDAK terevaluasi prematur seperti `Object.assign`:
  ```js
  function mergeDescriptors(target, ...sources) {
    for (const src of sources) {
      Object.defineProperties(target, Object.getOwnPropertyDescriptors(src));
    }
    return target;
  }

  function appData() {
    return mergeDescriptors(
      createInitialState(),
      coreMethods,
      routerMethods,
      // ...modul getters, helpers & actions sesuai domain app
    );
  }
  ```

### 5. Write `AGENTS.md`
Copy `templates/AGENTS.md.blueprint` → `AGENTS.md` and replace every placeholder:
- `__APP_NAME__`, `__APP_DESCRIPTION__`
- `__BACKEND_FILE__` (e.g. `Code.gs`)
- `__PAGES__` / `__PAGES_DIST__` (e.g. `Index.html` → `index.html`)
- `__CACHE_PREFIX___` (e.g. `CS` — the app initials, uppercase)
- `__SHEETS_SECTION__`: bullet list, one per sheet, with columns (`SheetName`: Col1, Col2, …)
- `__RELATION_LINKS__` (e.g. `Products.CategoryID → Categories.CategoryID`)
- `__BUSINESS_RULES__`: concise bullets from the PRD

Keep the section structure intact; delete nothing.

### 6. Verify
1. Syntax-check seluruh modul JS: `node --check src/js/*.js` (atau seluruh `src/js/**/*.js`).
2. Jalankan `npm install && npm run build`.
3. Pastikan `dist/index.html` serta file Apps Script root (`Index.html`, `Stylesheet.html`, `JavaScript.html`) terbentuk bersih tanpa `<!-- @include` atau `<?!=` yang tersisa di `dist/`.

### 7. Set up the Apps Script database & connect the web app link
After the build passes, guide the user to create the Apps Script backend and give you back the web app URL:

1. **Create the Apps Script project.** Buka <https://script.google.com/home> (atau Google Sheets → Extensions → Apps Script) → New project. Paste isi `Code.gs`.
2. **Add the HTML files.** Buat file HTML `Index`, `Stylesheet`, `JavaScript` di Apps Script via File → New → HTML, lalu paste isi file hasil build (`Index.html`, `Stylesheet.html`, `JavaScript.html` di root project).
3. **Run `setupDatabase()`** once: pilih fungsi `setupDatabase` di editor lalu Run (authorize) untuk membuat seluruh sheet dan admin default (`admin`/`admin123`).
4. **Deploy the web app:** Deploy → New deployment → *Web app* → Execute as *Me*, Who has access *Anyone* → Deploy. Copy URL `/exec`.
5. **Ask the user to send you the `/exec` link.** Masukkan ke `PROD_WEB_APP_URL` / `WEB_APP_URLS` di **`src/js/config.js`**, lalu jalankan `npm run build` lagi.
6. Remind them to redeploy a new version of Apps Script whenever `Code.gs` changes (Deploy → Manage deployments → Edit → New version).
7. **Deploy Frontend:**
   - **Firebase Hosting (Recommended):** jalankan `deploy-firebase.bat` (Windows) atau `npm run deploy:firebase`.
   - **Vercel:** deploy folder `dist/` ke Vercel.

## Guardrails

- **Selalu edit file di `src/`**, jangan edit `dist/` maupun file bundle root (`Index.html`, `Stylesheet.html`, `JavaScript.html`) secara langsung — ubah `src/` lalu jalankan `npm run build`.
- **Tailwind WAJIB v3 stable (`cdn.tailwindcss.com` + `tailwind.config`)**, bukan v4.
- **Jangan pakai `Object.assign` untuk menggabungkan modul Alpine** — wajib `Object.defineProperties(..., Object.getOwnPropertyDescriptors(...))` agar semua `get prop()` tetap menjadi getter.
- Keep every `runApi('name')` in sync with `ALLOWED_ACTIONS` in `doPost()`.
- Booleans are text `'TRUE'/'FALSE'`; never store JS booleans.
- Sheet names in the backend are written as-is (e.g. PascalCase); headers must exactly match the keys the frontend reads.
- No hardcoded mock arrays in generated frontend code — data must come from `google.script.run` / the web app API, with the seeded `setupDatabase()` data as the local-only fallback.
- If the PRD asks for multiple HTML entry pages (mis. `src/html/index.html` + `src/html/admin.html`), `build.js` otomatis mengompilasi setiap file `src/html/*.html` top-level; daftarkan juga di `doGet()`.
