/**
 * DompetKu (FinansialKu) — Frontend Logic with Alpine.js
 * Multi-Dompet, Superadmin User Management & Offline Sync
 */

// 1. Konfigurasi Endpoint Apps Script
const PROD_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbz_j96H7_A7moGhVgA0sRf859LZRd7qMGWTvzkV63QpWTNL8t1_xB9novW0-XURJB_x/exec';
const DEV_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbz_j96H7_A7moGhVgA0sRf859LZRd7qMGWTvzkV63QpWTNL8t1_xB9novW0-XURJB_x/exec';
const WEB_APP_URLS = [PROD_WEB_APP_URL];

const CACHE_KEY = 'DOMPETKU_APP_DATA_V2';
const THEME_KEY = 'DOMPETKU_THEME';
const USER_KEY = 'DOMPETKU_CURRENT_USER';
const ACTIVE_WALLET_KEY = 'DOMPETKU_ACTIVE_WALLET';

// Helper API Caller
async function runApi(action, args = []) {
  // Jika di dalam Google Apps Script runtime
  if (typeof google !== 'undefined' && google.script && google.script.run) {
    return new Promise((resolve, reject) => {
      google.script.run
        .withSuccessHandler(resolve)
        .withFailureHandler(reject)[action](...args);
    });
  }

  // Jika Web App URL masih placeholder, gunakan local fallback
  const targetUrl = WEB_APP_URLS[0];
  if (!targetUrl || targetUrl.includes('PROD_WEB_APP_URL_HERE')) {
    return { localOnly: true };
  }

  // Fetch via HTTP POST ke Apps Script
  const response = await fetch(targetUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, args })
  });
  return await response.json();
}
