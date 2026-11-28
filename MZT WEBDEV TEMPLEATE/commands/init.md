---
description: Scaffold a new modular project from prd.md using the Mazte blueprint (GAS + Google Sheets + modular src/ Alpine.js + Firebase/Vercel) and write AGENTS.md. Automatically generates prd.md first if it does not exist.
---

Scaffold this project from `prd.md` using the **scaffold-project** skill (located in `skills/scaffold-project/` or `.agents/skills/scaffold-project/`).

Steps:
1. **Periksa `prd.md`**:
   - Jika file `prd.md` belum ada di root project, atau jika `$ARGUMENTS` berisi ide aplikasi (contoh: "buatkan web toko kasir percetakan"), jalankan skill **generate-prd** terlebih dahulu untuk menghasilkan dan menyimpan file `prd.md`.
   - Jika `$ARGUMENTS` adalah path file PRD, baca file tersebut; jika `prd.md` sudah ada di root, gunakan file yang sudah ada.
2. **Jalankan alur scaffold-project (Modular `src/`)**:
   - Salin boilerplate dari `templates/` (`build.js`, `build.sh`, `package.json`, `vercel.json`, `firebase.json`, `.firebaserc`, `deploy-firebase.bat`, `sw.js`, `manifest.json`, `.gitignore`).
   - Buat backend Google Apps Script (`Code.gs`) yang mencakup CRUD setiap sheet, otentikasi, cache, dan JSON API `doPost`.
   - Buat frontend modular di `src/` (jangan monolitik):
     - `src/html/`: `index.html` (`<!-- @include ... -->`), `partials/` (`login.html`, `sidebar.html`, `topbar.html`, `mobile-nav.html`, `footer.html`), `views/` (1 file per tab/halaman), `modals/` (1 file per modal).
     - `src/styles/`: `fonts.html`, `base.css`, serta file CSS per concern (`login.css`, `alerts.css`, `print-pdf.css`, dll.).
     - `src/js/`: modul JS mandiri (`config.js`, `state.js`, `core.js`, `router.js`, `helpers-*.js`, `getters-*.js`, `actions-*.js`, dan `app.js` dengan `Object.getOwnPropertyDescriptors`).
   - Buat dokumentasi `AGENTS.md` dari template `AGENTS.md.blueprint`.
3. **Verifikasi syntax & build**:
   - Jalankan `node --check src/js/*.js` dan `npm install && npm run build`, pastikan `Index.html`, `Stylesheet.html`, `JavaScript.html` (untuk GAS) dan `dist/index.html` (untuk Firebase/Vercel) terbentuk bersih.
4. **Generate Assets (Favicon & Logo)**:
   - Jalankan skill **generate-assets** untuk membuat logo dan favicon sesuai nama aplikasi dan warna brand dari `prd.md`, lalu rebuild.
5. **Panduan Setup Apps Script**:
   - Berikan panduan kepada user untuk membuat project Apps Script di script.google.com, memasukkan `Code.gs` dan file HTML hasil build (`Index.html`, `Stylesheet.html`, `JavaScript.html`), menjalankan `setupDatabase()`, serta melakukan Deploy Web App.
6. **Hubungkan Web App URL**:
   - Masukkan URL `/exec` ke dalam `PROD_WEB_APP_URL` / `WEB_APP_URLS` di `src/js/config.js`, rebuild dengan `npm run build`, dan jelaskan langkah deploy ke Firebase Hosting (`deploy-firebase.bat` / `npm run deploy:firebase`) atau Vercel.
