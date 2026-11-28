/**
 * app.js (Valmiki Ramayana Enterprise v1.0)
 * Unifies Country-Wise Auto Localization, 3-Level Hash SPA Router
 * (#/, #/kanda/:k, #/sarga/:k/:s, #/slok/:k/:s/:v, #/explore, #/search, #/library, #/analytics),
 * Native View Transitions, Wake Lock, Haptics, Typography Controls, Storage Quota & Lock,
 * 4-Digit PeerJS Sync, Voice Search, Tanpura Drone, Poster Studio, Character & Dictionary Modals,
 * Zen Recitation Room, Reading Progress Bar, Auto-Hide Mobile Header, Floating Mini-Player,
 * Offline/Install Banners & Service Worker Update Notifications.
 */

import {
  TOTAL_KANDAS,
  clearTranslationCache,
  exportUserLibrary,
  getByokApiKey,
  getKandaMeta,
  getPrimaryTranslation,
  getSavedGiscusRepo,
  getSavedSheetUrl,
  getShloka,
  getVaultStats,
  importUserLibrary,
  saveByokApiKey,
  saveGiscusRepo,
  syncAllKandasOffline,
  syncGoogleSheet
} from './data-engine.js';

import {
  audioEngine,
  downloadPosterCanvas,
  escapeHtml,
  getAdjacentShlokas,
  invalidateSearchIndex,
  renderShlokaPoster,
  resolveCommandPalette
} from './features-engine.js';

import {
  fetchWikiSummary,
  generateQrSvgMarkup,
  lookupSanskritWord,
  tanpuraEngine,
  transliterateSanskrit
} from './pro-engines.js';

import {
  applyStaticI18n,
  getActiveLang,
  getActiveLangMeta,
  getLocalizedKandaName,
  observeAutoTranslations,
  setActiveLanguage,
  t,
  translateContent
} from './i18n.js';

import {
  getBrowserStorageReport,
  isVoiceSearchSupported,
  requestPersistentStorageLock,
  runGuidedTour,
  runViewTransition,
  setHapticsEnabled,
  startPeerReceiver,
  startPeerSender,
  startVoiceSearch,
  triggerHaptic,
  wakeLockManager
} from './v3-native.js';

import {
  renderHomeView,
  renderKandaView,
  renderSargaView,
  renderSearchView
} from './views-browse.js';

import {
  renderAnalyticsView,
  renderLibraryView,
  renderShlokaView
} from './views-study.js';

import { renderExploreHubView } from './views-pro.js';

/* ==========================================================================
   Global State & Persisted Preferences
   ========================================================================== */
const PREFS_KEY = 'ramayana_enterprise_prefs_v1';

const DEFAULT_PREFS = {
  appLang: 'auto',
  autoTranslate: true,
  theme: 'amoled',
  script: 'devanagari',
  fontFamily: 'tiro',
  fontSize: 18,
  lineHeight: 1.8,
  dyslexiaMode: false,
  wakeLock: false,
  haptics: true,
  dailyGoal: 10,
  showSanskrit: true,
  showIast: true,
  showMeta: true,
  showSheet: true
};

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

const prefs = loadPrefs();
let currentCleanup = null;
let isVaultSyncing = false;
let activeStudyShloka = null;
let activeStudyKandaName = '';

const posterState = {
  shlokaObj: null,
  kandaName: '',
  overrideTranslationText: '',
  theme: 'amoled',
  ratio: 'square',
  includeTranslation: true,
  textOutline: false,
  watermark: 'VALMIKI RAMAYANA ARCHIVE'
};

const cmdState = { items: [], selectedIndex: 0 };

const zenState = {
  open: false,
  shlokaObj: null,
  kandaName: '',
  overrideTranslationText: '',
  timerSeconds: 15 * 60,
  timerInterval: null
};

/* ==========================================================================
   DOM References
   ========================================================================== */
const els = {
  app: document.getElementById('app'),
  cmdTrigger: document.getElementById('cmd-trigger'),
  cmdModal: document.getElementById('cmd-modal'),
  cmdInput: document.getElementById('cmd-input'),
  cmdVoiceBtn: document.getElementById('cmd-voice-btn'),
  cmdClose: document.getElementById('cmd-close'),
  cmdResults: document.getElementById('cmd-results'),
  tanpuraQuickBtn: document.getElementById('tanpura-quick-btn'),
  vaultPill: document.getElementById('vault-pill'),
  vaultDot: document.getElementById('vault-dot'),
  vaultPillText: document.getElementById('vault-pill-text'),
  settingsTrigger: document.getElementById('settings-trigger'),
  settingsDrawer: document.getElementById('settings-drawer'),
  settingsClose: document.getElementById('settings-close'),
  prefAppLang: document.getElementById('pref-app-lang'),
  prefAutoTranslate: document.getElementById('pref-auto-translate'),
  prefScript: document.getElementById('pref-script'),
  prefFontFamily: document.getElementById('pref-font-family'),
  prefFontSize: document.getElementById('pref-font-size'),
  prefFontSizeVal: document.getElementById('pref-font-size-val'),
  prefLineHeight: document.getElementById('pref-line-height'),
  prefLineHeightVal: document.getElementById('pref-line-height-val'),
  prefDyslexiaMode: document.getElementById('pref-dyslexia-mode'),
  prefWakeLock: document.getElementById('pref-wake-lock'),
  prefHaptics: document.getElementById('pref-haptics'),
  prefDailyGoal: document.getElementById('pref-daily-goal'),
  prefShowSanskrit: document.getElementById('pref-show-sanskrit'),
  prefShowIast: document.getElementById('pref-show-iast'),
  prefShowMeta: document.getElementById('pref-show-meta'),
  prefShowSheet: document.getElementById('pref-show-sheet'),
  tanpuraStatusBadge: document.getElementById('tanpura-status-badge'),
  tanpuraPitch: document.getElementById('tanpura-pitch'),
  tanpuraToggleBtn: document.getElementById('tanpura-toggle-btn'),
  vaultCountBadge: document.getElementById('vault-count-badge'),
  vaultProgressFill: document.getElementById('vault-progress-fill'),
  vaultSyncBtn: document.getElementById('vault-sync-btn'),
  storageQuotaText: document.getElementById('storage-quota-text'),
  storagePersistBadge: document.getElementById('storage-persist-badge'),
  storageQuotaFill: document.getElementById('storage-quota-fill'),
  btnLockStorage: document.getElementById('btn-lock-storage'),
  btnClearTransCache: document.getElementById('btn-clear-trans-cache'),
  btnPeerSend: document.getElementById('btn-peer-send'),
  peerCodeInput: document.getElementById('peer-code-input'),
  btnPeerReceive: document.getElementById('btn-peer-receive'),
  peerStatusBox: document.getElementById('peer-status-box'),
  prefSheetUrl: document.getElementById('pref-sheet-url'),
  prefSheetSave: document.getElementById('pref-sheet-save'),
  prefGiscusRepo: document.getElementById('pref-giscus-repo'),
  prefGiscusSave: document.getElementById('pref-giscus-save'),
  prefByokKey: document.getElementById('pref-byok-key'),
  prefByokSave: document.getElementById('pref-byok-save'),
  prefByokClear: document.getElementById('pref-byok-clear'),
  btnExportData: document.getElementById('btn-export-data'),
  btnImportData: document.getElementById('btn-import-data'),
  btnStartTour: document.getElementById('btn-start-tour'),
  drawerAnalyticsLink: document.getElementById('drawer-analytics-link'),
  importFileInput: document.getElementById('import-file-input'),
  posterModal: document.getElementById('poster-modal'),
  posterClose: document.getElementById('poster-close'),
  posterCanvas: document.getElementById('poster-canvas'),
  posterThemeGroup: document.getElementById('poster-theme-group'),
  posterRatioGroup: document.getElementById('poster-ratio-group'),
  posterIncludeTrans: document.getElementById('poster-include-trans'),
  posterTextOutline: document.getElementById('poster-text-outline'),
  posterWatermark: document.getElementById('poster-watermark'),
  posterDownloadBtn: document.getElementById('poster-download-btn'),
  infoModal: document.getElementById('info-modal'),
  infoModalTitle: document.getElementById('info-modal-title'),
  infoModalSub: document.getElementById('info-modal-sub'),
  infoModalClose: document.getElementById('info-modal-close'),
  infoModalBody: document.getElementById('info-modal-body'),
  zenOverlay: document.getElementById('zen-overlay'),
  zenRef: document.getElementById('zen-ref'),
  zenTanpuraBtn: document.getElementById('zen-tanpura-btn'),
  zenAudioBtn: document.getElementById('zen-audio-btn'),
  zenCloseBtn: document.getElementById('zen-close-btn'),
  zenSanskrit: document.getElementById('zen-sanskrit'),
  zenIast: document.getElementById('zen-iast'),
  zenTrans: document.getElementById('zen-trans'),
  zenAuthor: document.getElementById('zen-author'),
  zenPrevBtn: document.getElementById('zen-prev-btn'),
  zenNextBtn: document.getElementById('zen-next-btn'),
  zenTimerDisplay: document.getElementById('zen-timer-display'),
  zenTimerToggle: document.getElementById('zen-timer-toggle'),
  toastStack: document.getElementById('toast-stack')
};

/* ==========================================================================
   Core UI Utilities (Icons, Toasts, Theme, Typography & Storage Quota)
   ========================================================================== */
function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const iconName = type === 'success' ? 'check-circle-2' : type === 'error' ? 'alert-circle' : 'info';
  toast.innerHTML = `<i data-lucide="${iconName}" style="width:16px;height:16px;flex-shrink:0;"></i><span>${escapeHtml(message)}</span>`;
  els.toastStack.appendChild(toast);
  refreshIcons();

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = 'opacity 200ms ease, transform 200ms ease';
    setTimeout(() => toast.remove(), 220);
  }, 3200);
}

function savePrefs() {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
}

function applyPrefsToDom() {
  const root = document.documentElement;
  root.setAttribute('data-theme', prefs.theme);
  root.setAttribute('data-font-family', prefs.fontFamily || 'tiro');
  root.setAttribute('data-dyslexia', prefs.dyslexiaMode ? '1' : '0');
  root.style.setProperty('--reader-font-size', `${prefs.fontSize}px`);
  root.style.setProperty('--reader-line-height', String(prefs.lineHeight || 1.8));

  const themeColors = { amoled: '#000000', sepia: '#f4ecd8', light: '#f8f9fb' };
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', themeColors[prefs.theme] || '#000000');

  document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.themeChoice === prefs.theme);
  });

  if (els.prefAppLang) els.prefAppLang.value = prefs.appLang || 'auto';
  if (els.prefAutoTranslate) els.prefAutoTranslate.checked = prefs.autoTranslate !== false;
  if (els.prefScript) els.prefScript.value = prefs.script;
  if (els.prefFontFamily) els.prefFontFamily.value = prefs.fontFamily || 'tiro';
  if (els.prefFontSize) els.prefFontSize.value = String(prefs.fontSize);
  if (els.prefFontSizeVal) els.prefFontSizeVal.textContent = `${prefs.fontSize}px`;
  if (els.prefLineHeight) els.prefLineHeight.value = String(prefs.lineHeight || 1.8);
  if (els.prefLineHeightVal) els.prefLineHeightVal.textContent = Number(prefs.lineHeight || 1.8).toFixed(2);
  if (els.prefDyslexiaMode) els.prefDyslexiaMode.checked = Boolean(prefs.dyslexiaMode);
  if (els.prefWakeLock) els.prefWakeLock.checked = Boolean(prefs.wakeLock);
  if (els.prefHaptics) els.prefHaptics.checked = prefs.haptics !== false;
  if (els.prefDailyGoal) els.prefDailyGoal.value = String(prefs.dailyGoal || 10);
  if (els.prefShowSanskrit) els.prefShowSanskrit.checked = Boolean(prefs.showSanskrit);
  if (els.prefShowIast) els.prefShowIast.checked = Boolean(prefs.showIast);
  if (els.prefShowMeta) els.prefShowMeta.checked = Boolean(prefs.showMeta);
  if (els.prefShowSheet) els.prefShowSheet.checked = Boolean(prefs.showSheet);

  setHapticsEnabled(prefs.haptics !== false);
  wakeLockManager.setEnabled(Boolean(prefs.wakeLock)).catch(() => {});
}

async function updateStorageMeter() {
  try {
    const [report, stats] = await Promise.all([getBrowserStorageReport(), getVaultStats()]);
    if (els.storageQuotaText) {
      els.storageQuotaText.textContent = `${report.usageLabel} used / ${report.quotaLabel} available · ${stats.translationsCount} cached translations`;
    }
    if (els.storageQuotaFill) els.storageQuotaFill.style.width = `${Math.max(2, report.percent)}%`;
    if (els.storagePersistBadge) {
      els.storagePersistBadge.textContent = report.persisted ? 'Locked (Persistent)' : 'Standard';
      els.storagePersistBadge.classList.toggle('badge-accent', report.persisted);
    }
  } catch { /* ignore */ }
}

function syncTanpuraUi(state) {
  const active = Boolean(state.playing);
  els.tanpuraQuickBtn?.classList.toggle('active', active);
  els.zenTanpuraBtn?.classList.toggle('active', active);
  if (els.tanpuraStatusBadge) els.tanpuraStatusBadge.textContent = active ? 'ON' : 'OFF';
  if (els.tanpuraToggleBtn) {
    els.tanpuraToggleBtn.innerHTML = active
      ? `<i data-lucide="square"></i><span>${escapeHtml(t('btnStop'))}</span>`
      : `<i data-lucide="play"></i><span>${escapeHtml(t('btnStart'))}</span>`;
    refreshIcons();
  }
}

async function updateVaultBadge() {
  try {
    const stats = await getVaultStats();
    if (els.vaultCountBadge) {
      els.vaultCountBadge.textContent = `${stats.syncedKandasCount} / ${TOTAL_KANDAS} Kandas`;
    }
    if (els.vaultProgressFill) els.vaultProgressFill.style.width = `${stats.percent}%`;
    if (els.vaultDot) {
      els.vaultDot.classList.toggle('synced', stats.isComplete && !isVaultSyncing);
      els.vaultDot.classList.toggle('syncing', isVaultSyncing);
    }
    if (els.vaultPillText) {
      els.vaultPillText.textContent = isVaultSyncing
        ? `${stats.percent}%`
        : stats.isComplete
          ? t('vaultOfflineReady')
          : `${t('vaultLabel')} ${stats.syncedKandasCount}/7`;
    }
    if (els.vaultSyncBtn && !isVaultSyncing) {
      els.vaultSyncBtn.disabled = false;
      els.vaultSyncBtn.querySelector('span').textContent = stats.isComplete
        ? t('btnAllSynced')
        : `${t('btnSyncVault')} (${stats.syncedKandasCount}/7)`;
    }
  } catch (err) {
    console.warn('Vault stats error:', err);
  }
}

async function triggerVaultSync() {
  if (isVaultSyncing) return;
  isVaultSyncing = true;

  if (els.vaultSyncBtn) {
    els.vaultSyncBtn.disabled = true;
    els.vaultSyncBtn.querySelector('span').textContent = 'Syncing Kandas...';
  }
  if (els.vaultDot) {
    els.vaultDot.classList.remove('synced');
    els.vaultDot.classList.add('syncing');
  }

  showToast('Downloading all 7 Kandas for offline reading...', 'info');

  try {
    const result = await syncAllKandasOffline(({ doneKandas, totalKandas, percent }) => {
      if (els.vaultCountBadge) els.vaultCountBadge.textContent = `${doneKandas} / ${totalKandas} Kandas`;
      if (els.vaultProgressFill) els.vaultProgressFill.style.width = `${percent}%`;
      if (els.vaultPillText) els.vaultPillText.textContent = `${percent}%`;
      if (els.vaultSyncBtn) {
        els.vaultSyncBtn.querySelector('span').textContent = `Kanda ${Math.min(doneKandas + 1, 7)} / 7 (${percent}%)...`;
      }
    });

    invalidateSearchIndex();
    showToast(`${t('btnAllSynced')} (${result.doneKandas}/7 Kandas)`, 'success');
  } catch (err) {
    showToast(`Sync failed: ${err.message}`, 'error');
  } finally {
    isVaultSyncing = false;
    await Promise.all([updateVaultBadge(), updateStorageMeter()]);
  }
}

/* ==========================================================================
   Command Palette Controller (Ctrl+K + Voice Search)
   ========================================================================== */
function openCommandPalette() {
  els.cmdModal.hidden = false;
  els.cmdModal.setAttribute('aria-hidden', 'false');
  els.cmdInput.value = '';
  if (els.cmdVoiceBtn) els.cmdVoiceBtn.hidden = !isVoiceSearchSupported();
  renderCommandResults('');
  setTimeout(() => els.cmdInput.focus(), 10);
}

function closeCommandPalette() {
  els.cmdModal.hidden = true;
  els.cmdModal.setAttribute('aria-hidden', 'true');
}

async function renderCommandResults(query) {
  const items = await resolveCommandPalette(query);
  cmdState.items = items;
  cmdState.selectedIndex = 0;

  if (!items.length) {
    els.cmdResults.innerHTML = `<div style="padding:1.5rem;text-align:center;color:var(--text-muted);">${escapeHtml(t('noMatchesTitle'))}</div>`;
    return;
  }

  els.cmdResults.innerHTML = items
    .map(
      (item, idx) => `
        <button type="button" class="cmd-item ${idx === 0 ? 'selected' : ''}" data-cmd-idx="${idx}">
          <div>
            <div class="cmd-item-title">${escapeHtml(item.title)}</div>
            <div class="cmd-item-sub">${escapeHtml(item.subtitle)}</div>
          </div>
          <span class="mono-badge">${escapeHtml(item.badge)}</span>
        </button>
      `
    )
    .join('');
}

function updateCommandSelection(nextIdx) {
  if (!cmdState.items.length) return;
  cmdState.selectedIndex = (nextIdx + cmdState.items.length) % cmdState.items.length;
  els.cmdResults.querySelectorAll('.cmd-item').forEach((el, idx) => {
    const active = idx === cmdState.selectedIndex;
    el.classList.toggle('selected', active);
    if (active) el.scrollIntoView({ block: 'nearest' });
  });
}

function selectCommandItem(idx) {
  const chosen = cmdState.items[idx];
  if (!chosen) return;
  triggerHaptic(8);
  closeCommandPalette();
  navigate(chosen.route);
}

/* ==========================================================================
   Universal Info Modal (Sanskrit Dictionary / Character Details & Wiki / QR / About)
   ========================================================================== */
function openInfoModal(title, subtitle, bodyHtml) {
  els.infoModalTitle.textContent = title;
  els.infoModalSub.textContent = subtitle;
  els.infoModalBody.innerHTML = bodyHtml;
  els.infoModal.hidden = false;
  els.infoModal.setAttribute('aria-hidden', 'false');
  refreshIcons();
}

function closeInfoModal() {
  els.infoModal.hidden = true;
  els.infoModal.setAttribute('aria-hidden', 'true');
}

async function openWordLookup(devanagariWord) {
  const displayWord = transliterateSanskrit(devanagariWord, prefs.script);
  const activeLang = getActiveLang();

  openInfoModal(
    displayWord,
    'Looking up Sanskrit dictionary meaning...',
    '<div class="skeleton-line md"></div><div class="skeleton-line lg"></div>'
  );

  try {
    const data = await lookupSanskritWord(devanagariWord);
    const subtitle = `Sanskrit: ${data.word}${data.iast ? ` · IAST: ${data.iast}` : ''}`;

    if (!data.entries.length) {
      openInfoModal(
        displayWord,
        subtitle,
        `
          <p class="pref-help">${escapeHtml(t('noMatchesTitle'))}</p>
          <div class="btn-row" style="margin-top:1rem;">
            <a href="https://www.learnsanskrit.cc/translate?search=${encodeURIComponent(data.iast || data.word)}&dir=se" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">
              <i data-lucide="external-link"></i>
              <span>LearnSanskrit.cc</span>
            </a>
            <a href="#/search?q=${encodeURIComponent(data.word)}" class="btn btn-primary btn-sm" id="lex-search-app">
              <i data-lucide="search"></i>
              <span>${escapeHtml(t('navSearch'))}</span>
            </a>
          </div>
        `
      );
    } else {
      const localizedEntries = await Promise.all(
        data.entries.map(async (entry, idx) => {
          let meaning = entry.meaning;
          if (prefs.autoTranslate !== false && activeLang !== 'en') {
            const tr = await translateContent(meaning, 'en', activeLang, `rlex-${data.word}-${idx}`).catch(() => null);
            if (tr?.text) meaning = tr.text;
          }
          return { ...entry, meaning };
        })
      );

      const entriesHtml = localizedEntries
        .map(
          (e) => `
            <div class="vault-box" style="margin-bottom:0.75rem;">
              <div class="pref-row-between" style="margin-bottom:0.35rem;">
                <strong>${escapeHtml(e.headword)}</strong>
                <span class="badge">${escapeHtml(e.source)}</span>
              </div>
              <p style="font-size:0.9rem;line-height:1.65;">${escapeHtml(e.meaning)}</p>
            </div>
          `
        )
        .join('');

      openInfoModal(
        displayWord,
        subtitle,
        `
          ${entriesHtml}
          <div class="btn-row" style="margin-top:0.85rem;">
            <a href="#/search?q=${encodeURIComponent(data.word)}" class="btn btn-primary btn-sm" id="lex-search-app">
              <i data-lucide="search"></i>
              <span>${escapeHtml(t('navSearch'))}</span>
            </a>
          </div>
        `
      );
    }

    els.infoModalBody.querySelector('#lex-search-app')?.addEventListener('click', closeInfoModal);
  } catch (err) {
    openInfoModal(displayWord, 'Dictionary Error', `<p class="pref-help">${escapeHtml(err.message)}</p>`);
  }
}

function openCharacterDetails(ch) {
  if (!ch) return;
  const rows = [
    [t('roleTitleLabel'), ch.title],
    [t('kingdomOriginLabel'), ch.kingdom],
    [t('lineageFatherLabel'), ch.father],
    [t('weaponsAstrasLabel'), ch.weapons],
    [t('specialPowersLabel'), ch.powers],
    [t('notableEventsLabel'), ch.events],
    [t('fateOutcomeLabel'), ch.fate]
  ].filter(([, val]) => Boolean(val));

  openInfoModal(
    ch.name,
    ch.sanskrit || 'Valmiki Ramayana Character Encyclopedia',
    `
      <div style="display:flex;flex-direction:column;gap:0.65rem;">
        ${rows
          .map(
            ([label, val]) => `
              <div class="vault-box">
                <div class="pref-label" style="margin-bottom:0.25rem;">${escapeHtml(label)}</div>
                <p style="font-size:0.9rem;line-height:1.6;" ${prefs.autoTranslate !== false && getActiveLang() !== 'en' ? `data-auto-translate="1" data-src-lang="en" data-cache-key="cdet-${ch.id}-${escapeHtml(label)}" data-orig-text="${escapeHtml(val)}"` : ''}>${escapeHtml(val)}</p>
              </div>
            `
          )
          .join('')}
      </div>
      <div id="char-wiki-host" style="margin-top:0.85rem;"></div>
      <div class="btn-row" style="margin-top:1rem;">
        <button type="button" class="btn btn-secondary btn-sm" id="char-load-wiki">
          <i data-lucide="book-open"></i>
          <span>${escapeHtml(t('loadExtendedBio'))}</span>
        </button>
        <a href="#/search?q=${encodeURIComponent(ch.name)}" class="btn btn-primary btn-sm" id="char-search-link">
          <i data-lucide="search"></i>
          <span>${escapeHtml(t('searchShlokas'))}</span>
        </a>
      </div>
    `
  );

  observeAutoTranslations(els.infoModalBody, getActiveLang(), prefs.autoTranslate !== false);
  els.infoModalBody.querySelector('#char-search-link')?.addEventListener('click', closeInfoModal);
  els.infoModalBody.querySelector('#char-load-wiki')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const host = els.infoModalBody.querySelector('#char-wiki-host');
    if (btn) btn.disabled = true;
    if (host) host.innerHTML = '<div class="skeleton-line md"></div>';
    try {
      const bio = await fetchWikiSummary(ch.name);
      let extract = bio.extract;
      const activeLang = getActiveLang();
      if (prefs.autoTranslate !== false && activeLang !== 'en') {
        const tr = await translateContent(extract, 'en', activeLang, `rwiki-${ch.id}`).catch(() => null);
        if (tr?.text) extract = tr.text;
      }
      if (host) {
        host.innerHTML = `
          <div class="vault-box">
            <div style="display:flex;gap:0.85rem;align-items:flex-start;flex-wrap:wrap;">
              ${bio.thumbnail ? `<img src="${escapeHtml(bio.thumbnail)}" alt="${escapeHtml(bio.title)}" style="width:76px;height:76px;object-fit:cover;border-radius:8px;">` : ''}
              <p style="flex:1;min-width:180px;font-size:0.88rem;line-height:1.65;">${escapeHtml(extract)}</p>
            </div>
          </div>
        `;
      }
    } catch (err) {
      if (host) host.innerHTML = `<p class="pref-help">${escapeHtml(err.message)}</p>`;
    }
  });
}

function openQrShare(title, shareUrl) {
  const qrSvg = generateQrSvgMarkup(shareUrl);
  openInfoModal(
    title,
    'Scan QR or copy link to share collection',
    `
      <div class="qr-preview-box">
        ${qrSvg}
        <span style="font-size:0.75rem;font-weight:600;">QR Code</span>
      </div>
      <div class="pref-group" style="margin-top:0.85rem;">
        <input type="text" class="text-input" value="${escapeHtml(shareUrl)}" readonly>
        <div class="btn-row">
          <button type="button" class="btn btn-primary btn-sm" id="qr-copy-url-btn">
            <i data-lucide="copy"></i>
            <span>${escapeHtml(t('btnCopy'))}</span>
          </button>
          <a href="${escapeHtml(shareUrl)}" class="btn btn-secondary btn-sm" id="qr-preview-link">
            <i data-lucide="external-link"></i>
            <span>${escapeHtml(t('cmdOpen'))}</span>
          </a>
        </div>
      </div>
    `
  );

  els.infoModalBody.querySelector('#qr-copy-url-btn')?.addEventListener('click', async () => {
    await navigator.clipboard.writeText(shareUrl);
    triggerHaptic(10);
    showToast('URL copied', 'success');
  });
  els.infoModalBody.querySelector('#qr-preview-link')?.addEventListener('click', closeInfoModal);
}

/* ==========================================================================
   Settings Drawer & Poster Studio Controllers
   ========================================================================== */
function openSettings() {
  els.settingsDrawer.hidden = false;
  els.settingsDrawer.setAttribute('aria-hidden', 'false');
  updateVaultBadge();
  updateStorageMeter();
}

function closeSettings() {
  els.settingsDrawer.hidden = true;
  els.settingsDrawer.setAttribute('aria-hidden', 'true');
}

function drawActivePoster() {
  if (!posterState.shlokaObj) return;
  renderShlokaPoster(els.posterCanvas, posterState.shlokaObj, {
    theme: posterState.theme,
    ratio: posterState.ratio,
    includeTranslation: posterState.includeTranslation,
    textOutline: posterState.textOutline,
    watermark: posterState.watermark,
    displayScript: prefs.script,
    kandaName: posterState.kandaName,
    overrideTranslationText: posterState.overrideTranslationText
  });
}

function openPosterStudio(shlokaObj, kandaName = '', overrideTranslationText = '') {
  posterState.shlokaObj = shlokaObj;
  posterState.kandaName = kandaName;
  posterState.overrideTranslationText = overrideTranslationText;
  els.posterModal.hidden = false;
  els.posterModal.setAttribute('aria-hidden', 'false');
  drawActivePoster();
}

function closePosterStudio() {
  els.posterModal.hidden = true;
  els.posterModal.setAttribute('aria-hidden', 'true');
}

/* ==========================================================================
   Zen Recitation Room Fullscreen Theater (With Auto Wake Lock)
   ========================================================================== */
function formatTimer(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

async function renderZenStage() {
  const v = zenState.shlokaObj;
  if (!v) return;
  const activeLang = getActiveLang();
  const trans = getPrimaryTranslation(v);

  let meaning = zenState.overrideTranslationText || trans.text;
  if (!zenState.overrideTranslationText && prefs.autoTranslate !== false && trans.lang !== activeLang) {
    const res = await translateContent(trans.text, trans.lang, activeLang, `exp-${v.id}`).catch(() => null);
    if (res?.text) meaning = res.text;
  }
  zenState.overrideTranslationText = meaning;

  els.zenRef.textContent = `VR ${v.kanda}.${v.sarga}.${v.shloka}${zenState.kandaName ? ` · ${zenState.kandaName}` : ''}`;
  els.zenSanskrit.textContent = transliterateSanskrit(v.slok, prefs.script);
  els.zenIast.textContent = prefs.showIast ? (v.transliteration || '') : '';
  els.zenTrans.textContent = meaning;
  els.zenAuthor.textContent = `— Maharshi Valmiki · ${zenState.kandaName || `Kanda ${v.kanda}`} Sarga ${v.sarga}`;

  const { prev, next } = await getAdjacentShlokas(v.kanda, v.sarga, v.shloka);
  els.zenPrevBtn.disabled = !prev;
  els.zenNextBtn.disabled = !next;
}

function openZenRoom(shlokaObj, kandaName = '', overrideTranslationText = '') {
  if (!shlokaObj) return;
  zenState.open = true;
  zenState.shlokaObj = shlokaObj;
  zenState.kandaName = kandaName;
  zenState.overrideTranslationText = overrideTranslationText;
  els.zenOverlay.hidden = false;
  els.zenOverlay.setAttribute('aria-hidden', 'false');
  els.zenTimerDisplay.textContent = formatTimer(zenState.timerSeconds);
  wakeLockManager.setEnabled(true).catch(() => {});
  renderZenStage();
  refreshIcons();
}

function closeZenRoom() {
  zenState.open = false;
  els.zenOverlay.hidden = true;
  els.zenOverlay.setAttribute('aria-hidden', 'true');
  audioEngine.stop();
  wakeLockManager.setEnabled(Boolean(prefs.wakeLock)).catch(() => {});
  if (zenState.timerInterval) {
    clearInterval(zenState.timerInterval);
    zenState.timerInterval = null;
    els.zenTimerToggle.textContent = t('zenStartTimer');
  }
}

async function stepZenShloka(direction) {
  if (!zenState.shlokaObj) return;
  const { prev, next } = await getAdjacentShlokas(zenState.shlokaObj.kanda, zenState.shlokaObj.sarga, zenState.shlokaObj.shloka);
  const target = direction < 0 ? prev : next;
  if (!target) return;
  try {
    audioEngine.stop();
    triggerHaptic(10);
    const [loaded, kMeta] = await Promise.all([
      getShloka(target.kanda, target.sarga, target.shloka),
      getKandaMeta(target.kanda)
    ]);
    zenState.shlokaObj = loaded;
    zenState.kandaName = getLocalizedKandaName(target.kanda, kMeta);
    zenState.overrideTranslationText = '';
    await renderZenStage();
  } catch (err) {
    showToast(`Could not load VR ${target.kanda}.${target.sarga}.${target.shloka}: ${err.message}`, 'error');
  }
}

/* ==========================================================================
   3-Level Hash SPA Router (Desktop Nav + Android Bottom Tab Sync)
   ========================================================================== */
function navigate(hash) {
  const target = hash.startsWith('#') ? hash : `#${hash}`;
  if (window.location.hash === target) handleRoute();
  else window.location.hash = target;
}

function setActiveNav(routeName) {
  document.querySelectorAll('.primary-nav .nav-link').forEach((link) => {
    link.classList.toggle('active', link.dataset.route === routeName);
  });
  document.querySelectorAll('.mobile-bottom-nav .bottom-nav-item').forEach((link) => {
    link.classList.toggle('active', link.dataset.route === routeName);
  });
}

const appContext = {
  prefs,
  refreshIcons,
  showToast,
  navigate,
  setActiveNav,
  openSettings,
  openPosterStudio,
  openWordLookup,
  openCharacterDetails,
  openQrShare,
  openZenRoom,
  setActiveStudyShloka(shlokaObj, kandaName) {
    activeStudyShloka = shlokaObj;
    activeStudyKandaName = kandaName;
  },
  triggerVaultSync,
  updateVaultBadge
};

async function mountCurrentRoute() {
  if (typeof currentCleanup === 'function') {
    try { currentCleanup(); } catch { /* ignore */ }
    currentCleanup = null;
  }

  const rawHash = (window.location.hash || '#/').slice(1);
  const [pathPart, queryPart] = rawHash.split('?');
  const segments = pathPart.split('/').filter(Boolean);
  const queryParams = new URLSearchParams(queryPart || '');
  const primary = segments[0] || '';

  window.scrollTo({ top: 0, behavior: 'instant' });

  if (!primary) {
    setActiveNav('home');
    document.title = `${t('brandTitle')} | ${t('brandSub')}`;
    currentCleanup = await renderHomeView(els.app, appContext);
  } else if (primary === 'kanda' && segments[1]) {
    setActiveNav('home');
    document.title = `${t('kandaLabel')} ${segments[1]} | ${t('brandTitle')}`;
    currentCleanup = await renderKandaView(els.app, segments[1], appContext);
  } else if (primary === 'sarga' && segments[1] && segments[2]) {
    setActiveNav('home');
    document.title = `${t('kandaLabel')} ${segments[1]} · ${t('sargaLabel')} ${segments[2]} | ${t('brandTitle')}`;
    currentCleanup = await renderSargaView(els.app, segments[1], segments[2], appContext);
  } else if (primary === 'slok' && segments[1] && segments[2] && segments[3]) {
    setActiveNav('home');
    document.title = `VR ${segments[1]}.${segments[2]}.${segments[3]} | ${t('brandTitle')}`;
    currentCleanup = await renderShlokaView(els.app, segments[1], segments[2], segments[3], appContext);
  } else if (primary === 'explore') {
    const tab = queryParams.get('tab');
    setActiveNav(tab === 'characters' ? 'characters' : 'explore');
    document.title = `${t('proHubHeading')} | ${t('brandTitle')}`;
    currentCleanup = await renderExploreHubView(els.app, queryParams, appContext);
  } else if (primary === 'search') {
    setActiveNav('search');
    document.title = `${t('searchHeading')} | ${t('brandTitle')}`;
    currentCleanup = await renderSearchView(els.app, queryParams, appContext);
  } else if (primary === 'library') {
    setActiveNav('library');
    document.title = `${t('libraryHeading')} | ${t('brandTitle')}`;
    currentCleanup = await renderLibraryView(els.app, appContext);
  } else if (primary === 'analytics') {
    setActiveNav('analytics');
    document.title = `${t('analyticsHeading')} | ${t('brandTitle')}`;
    currentCleanup = await renderAnalyticsView(els.app, appContext);
  } else {
    navigate('#/');
  }
}

function handleRoute() {
  return runViewTransition(() => mountCurrentRoute());
}

/* ==========================================================================
   Global Event Bindings & Keyboard Shortcuts
   ========================================================================== */
function bindGlobalEvents() {
  els.cmdTrigger?.addEventListener('click', openCommandPalette);
  els.cmdClose?.addEventListener('click', closeCommandPalette);
  els.cmdModal?.addEventListener('click', (e) => { if (e.target === els.cmdModal) closeCommandPalette(); });

  els.cmdVoiceBtn?.addEventListener('click', () => {
    const locale = getActiveLangMeta()?.speech || 'en-IN';
    startVoiceSearch(locale, {
      onStart: () => {
        els.cmdVoiceBtn.classList.add('mic-listening');
        showToast('Listening... say Kanda 5 Sarga 1, Hanuman, or a keyword', 'info');
      },
      onResult: (transcript) => {
        els.cmdInput.value = transcript;
        renderCommandResults(transcript);
      },
      onError: (err) => showToast(String(err), 'error'),
      onEnd: () => els.cmdVoiceBtn.classList.remove('mic-listening')
    });
  });

  let cmdDebounce = null;
  els.cmdInput?.addEventListener('input', (e) => {
    clearTimeout(cmdDebounce);
    cmdDebounce = setTimeout(() => renderCommandResults(e.target.value), 120);
  });

  els.cmdInput?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); updateCommandSelection(cmdState.selectedIndex + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); updateCommandSelection(cmdState.selectedIndex - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); selectCommandItem(cmdState.selectedIndex); }
  });

  els.cmdResults?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cmd-idx]');
    if (btn) selectCommandItem(Number(btn.dataset.cmdIdx));
  });

  els.prefAppLang?.addEventListener('change', async (e) => {
    prefs.appLang = e.target.value;
    savePrefs();
    els.prefAppLang.disabled = true;
    try {
      await setActiveLanguage(prefs.appLang);
      const langMeta = getActiveLangMeta();
      await updateVaultBadge();
      syncTanpuraUi({ playing: tanpuraEngine.isPlaying });
      showToast(`${t('prefAppLang')}: ${langMeta.label}`, 'success');
      await mountCurrentRoute();
    } finally {
      els.prefAppLang.disabled = false;
    }
  });

  els.prefAutoTranslate?.addEventListener('change', (e) => {
    prefs.autoTranslate = e.target.checked;
    savePrefs();
    mountCurrentRoute();
  });

  tanpuraEngine.subscribe(syncTanpuraUi);
  els.tanpuraQuickBtn?.addEventListener('click', () => {
    triggerHaptic(10);
    tanpuraEngine.toggle();
    showToast(`${t('zenTanpura')}: ${tanpuraEngine.isPlaying ? 'ON' : 'OFF'}`, 'info');
  });
  els.tanpuraToggleBtn?.addEventListener('click', () => tanpuraEngine.toggle());
  els.tanpuraPitch?.addEventListener('change', (e) => tanpuraEngine.setPitch(Number(e.target.value)));

  els.settingsTrigger?.addEventListener('click', openSettings);
  els.vaultPill?.addEventListener('click', openSettings);
  els.settingsClose?.addEventListener('click', closeSettings);
  els.drawerAnalyticsLink?.addEventListener('click', closeSettings);
  els.settingsDrawer?.addEventListener('click', (e) => { if (e.target === els.settingsDrawer) closeSettings(); });

  document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      triggerHaptic(8);
      prefs.theme = btn.dataset.themeChoice;
      savePrefs();
      applyPrefsToDom();
      if (window.location.hash.startsWith('#/analytics') || window.location.hash.startsWith('#/explore')) {
        mountCurrentRoute();
      }
    });
  });

  els.prefFontFamily?.addEventListener('change', (e) => { prefs.fontFamily = e.target.value; savePrefs(); applyPrefsToDom(); });
  els.prefFontSize?.addEventListener('input', (e) => { prefs.fontSize = Number(e.target.value); savePrefs(); applyPrefsToDom(); });
  els.prefLineHeight?.addEventListener('input', (e) => { prefs.lineHeight = Number(e.target.value); savePrefs(); applyPrefsToDom(); });
  els.prefDyslexiaMode?.addEventListener('change', (e) => { prefs.dyslexiaMode = e.target.checked; savePrefs(); applyPrefsToDom(); });

  els.prefWakeLock?.addEventListener('change', async (e) => {
    prefs.wakeLock = e.target.checked;
    savePrefs();
    const ok = await wakeLockManager.setEnabled(prefs.wakeLock);
    showToast(prefs.wakeLock ? (ok ? 'Screen Wake Lock active' : 'Wake Lock unsupported on this browser') : 'Wake Lock disabled', 'info');
  });

  els.prefHaptics?.addEventListener('change', (e) => {
    prefs.haptics = e.target.checked;
    savePrefs();
    setHapticsEnabled(prefs.haptics);
    if (prefs.haptics) triggerHaptic(14);
  });

  els.prefDailyGoal?.addEventListener('change', (e) => { prefs.dailyGoal = Number(e.target.value) || 10; savePrefs(); mountCurrentRoute(); });

  const bindPrefChange = (el, key) => {
    el?.addEventListener('change', (e) => {
      prefs[key] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      savePrefs();
      mountCurrentRoute();
    });
  };
  bindPrefChange(els.prefScript, 'script');
  bindPrefChange(els.prefShowSanskrit, 'showSanskrit');
  bindPrefChange(els.prefShowIast, 'showIast');
  bindPrefChange(els.prefShowMeta, 'showMeta');
  bindPrefChange(els.prefShowSheet, 'showSheet');

  els.vaultSyncBtn?.addEventListener('click', triggerVaultSync);

  els.btnLockStorage?.addEventListener('click', async () => {
    const res = await requestPersistentStorageLock();
    await updateStorageMeter();
    showToast(
      res.granted
        ? 'Persistent browser storage locked! Your Kandas & notes are protected.'
        : 'Install as an App on your home screen for guaranteed persistent storage.',
      res.granted ? 'success' : 'info'
    );
  });

  els.btnClearTransCache?.addEventListener('click', async () => {
    const cleared = await clearTranslationCache();
    await updateStorageMeter();
    showToast(`Cleared ${cleared} cached translations`, 'success');
  });

  const setPeerStatus = (msg) => {
    if (!els.peerStatusBox) return;
    els.peerStatusBox.hidden = false;
    els.peerStatusBox.textContent = msg;
  };

  els.btnPeerSend?.addEventListener('click', () => {
    setPeerStatus('Starting direct device pairing...');
    startPeerSender({
      onCodeReady: (code) => {
        triggerHaptic(14);
        setPeerStatus(`Your 4-digit sync code: ${code} — enter this on your other device.`);
        showToast(`Sync Code: ${code}`, 'success');
      },
      onStatus: setPeerStatus,
      onComplete: (code) => { setPeerStatus(`Library transferred (code ${code}).`); showToast('Library sent to paired device!', 'success'); },
      onError: (err) => { setPeerStatus(`Sync error: ${err}`); showToast(err, 'error'); }
    });
  });

  els.btnPeerReceive?.addEventListener('click', () => {
    startPeerReceiver(els.peerCodeInput?.value || '', {
      onStatus: setPeerStatus,
      onComplete: async (restored) => {
        triggerHaptic([14, 40, 14]);
        setPeerStatus(`Synced ${restored} records from paired device!`);
        showToast(`Synced ${restored} records directly!`, 'success');
        await Promise.all([updateVaultBadge(), updateStorageMeter()]);
        mountCurrentRoute();
      },
      onError: (err) => { setPeerStatus(`Receive error: ${err}`); showToast(err, 'error'); }
    });
  });

  els.prefSheetSave?.addEventListener('click', async () => {
    const rawUrl = els.prefSheetUrl.value.trim();
    els.prefSheetSave.disabled = true;
    try {
      const { rowsMerged } = await syncGoogleSheet(rawUrl);
      invalidateSearchIndex();
      showToast(rawUrl ? `Google Sheet: ${rowsMerged} rows merged` : 'Disconnected Sheet', 'success');
      mountCurrentRoute();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      els.prefSheetSave.disabled = false;
    }
  });

  els.prefGiscusSave?.addEventListener('click', async () => {
    const saved = await saveGiscusRepo(els.prefGiscusRepo.value);
    showToast(saved ? `Community Q&A linked to ${saved}` : 'Cleared Q&A repository', 'success');
    mountCurrentRoute();
  });

  els.prefByokSave?.addEventListener('click', async () => {
    await saveByokApiKey(els.prefByokKey.value);
    showToast('API key saved locally', 'success');
    mountCurrentRoute();
  });

  els.prefByokClear?.addEventListener('click', async () => {
    els.prefByokKey.value = '';
    await saveByokApiKey('');
    showToast('API key cleared', 'info');
    mountCurrentRoute();
  });

  els.btnExportData?.addEventListener('click', async () => {
    const payload = await exportUserLibrary();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `valmiki-ramayana-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('btnExportJson'), 'success');
  });

  els.btnImportData?.addEventListener('click', () => els.importFileInput?.click());
  els.btnStartTour?.addEventListener('click', () => {
    closeSettings();
    if (!runGuidedTour()) showToast('Guided tour unavailable offline', 'info');
  });

  els.importFileInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { restored } = await importUserLibrary(JSON.parse(await file.text()));
      showToast(`Imported ${restored} records`, 'success');
      await Promise.all([updateVaultBadge(), updateStorageMeter()]);
      mountCurrentRoute();
    } catch (err) {
      showToast(`Import failed: ${err.message}`, 'error');
    } finally {
      e.target.value = '';
    }
  });

  // Poster Studio bindings
  els.posterClose?.addEventListener('click', closePosterStudio);
  els.posterModal?.addEventListener('click', (e) => { if (e.target === els.posterModal) closePosterStudio(); });
  els.posterThemeGroup?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-poster-theme]');
    if (!btn) return;
    posterState.theme = btn.dataset.posterTheme;
    els.posterThemeGroup.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === btn));
    drawActivePoster();
  });
  els.posterRatioGroup?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-poster-ratio]');
    if (!btn) return;
    posterState.ratio = btn.dataset.posterRatio;
    els.posterRatioGroup.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === btn));
    drawActivePoster();
  });
  els.posterIncludeTrans?.addEventListener('change', (e) => { posterState.includeTranslation = e.target.checked; drawActivePoster(); });
  els.posterTextOutline?.addEventListener('change', (e) => { posterState.textOutline = e.target.checked; drawActivePoster(); });
  els.posterWatermark?.addEventListener('input', (e) => { posterState.watermark = e.target.value; drawActivePoster(); });
  els.posterDownloadBtn?.addEventListener('click', () => {
    if (!posterState.shlokaObj) return;
    triggerHaptic(12);
    const v = posterState.shlokaObj;
    downloadPosterCanvas(els.posterCanvas, v.kanda, v.sarga, v.shloka);
    showToast(`Downloaded PNG: VR ${v.id}`, 'success');
  });

  // Info Modal & Zen Room bindings
  els.infoModalClose?.addEventListener('click', closeInfoModal);
  els.infoModal?.addEventListener('click', (e) => { if (e.target === els.infoModal) closeInfoModal(); });

  els.zenCloseBtn?.addEventListener('click', closeZenRoom);
  els.zenTanpuraBtn?.addEventListener('click', () => tanpuraEngine.toggle());
  els.zenAudioBtn?.addEventListener('click', () => {
    if (audioEngine.isPlaying) audioEngine.stop();
    else if (zenState.shlokaObj) {
      audioEngine.playShloka(zenState.shlokaObj, {
        mode: 'both',
        overrideTranslationText: zenState.overrideTranslationText,
        overrideLang: getActiveLang(),
        kandaName: zenState.kandaName
      });
    }
  });
  els.zenPrevBtn?.addEventListener('click', () => stepZenShloka(-1));
  els.zenNextBtn?.addEventListener('click', () => stepZenShloka(1));

  els.zenTimerToggle?.addEventListener('click', () => {
    if (zenState.timerInterval) {
      clearInterval(zenState.timerInterval);
      zenState.timerInterval = null;
      els.zenTimerToggle.textContent = t('zenResumeTimer');
      return;
    }
    if (zenState.timerSeconds <= 0) zenState.timerSeconds = 15 * 60;
    els.zenTimerToggle.textContent = t('zenPauseTimer');
    zenState.timerInterval = setInterval(() => {
      zenState.timerSeconds--;
      els.zenTimerDisplay.textContent = formatTimer(Math.max(0, zenState.timerSeconds));
      if (zenState.timerSeconds <= 0) {
        clearInterval(zenState.timerInterval);
        zenState.timerInterval = null;
        els.zenTimerToggle.textContent = t('zenStartTimer');
        showToast('15:00 Zen session complete!', 'success');
      }
    }, 1000);
  });

  // Global Keyboard Shortcuts
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (els.cmdModal.hidden) openCommandPalette();
      else closeCommandPalette();
      return;
    }

    if (e.key === 'Escape') {
      if (zenState.open) closeZenRoom();
      if (!els.cmdModal.hidden) closeCommandPalette();
      if (!els.settingsDrawer.hidden) closeSettings();
      if (!els.posterModal.hidden) closePosterStudio();
      if (!els.infoModal.hidden) closeInfoModal();
      return;
    }

    const noOverlayOpen =
      els.cmdModal.hidden && els.settingsDrawer.hidden && els.posterModal.hidden && els.infoModal.hidden;

    if (!isTyping && noOverlayOpen) {
      if (zenState.open) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); stepZenShloka(-1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); stepZenShloka(1); }
        return;
      }

      if (e.key.toLowerCase() === 'z' && activeStudyShloka) {
        e.preventDefault();
        openZenRoom(activeStudyShloka, activeStudyKandaName);
      } else if (e.key === 'ArrowLeft') {
        const prevLink = document.getElementById('nav-prev-verse');
        if (prevLink) { e.preventDefault(); prevLink.click(); }
      } else if (e.key === 'ArrowRight') {
        const nextLink = document.getElementById('nav-next-verse');
        if (nextLink) { e.preventDefault(); nextLink.click(); }
      }
    }
  });

  window.addEventListener('hashchange', handleRoute);
}

/* ==========================================================================
   Enterprise Chrome: Scroll Progress, Auto-Hide Mobile Header, Back-to-Top,
   Floating Audio Mini-Player, Offline/Install Banners & About Modal
   ========================================================================== */
function initEnterpriseChrome() {
  const topbar = document.querySelector('.topbar');
  const progressBar = document.getElementById('reading-progress-bar');
  const backToTopBtn = document.getElementById('back-to-top-btn');
  const offlineBanner = document.getElementById('offline-banner');
  const installBanner = document.getElementById('install-banner');
  const btnInstallApp = document.getElementById('btn-install-app');
  const btnDismissInstall = document.getElementById('btn-dismiss-install');
  const miniBar = document.getElementById('mini-audio-bar');
  const miniLabel = document.getElementById('mini-audio-label');
  const miniOpenBtn = document.getElementById('mini-audio-open');
  const miniStopBtn = document.getElementById('mini-audio-stop');
  const aboutTrigger = document.getElementById('about-trigger');

  let lastScrollY = window.scrollY;
  let scrollTicking = false;

  window.addEventListener('scroll', () => {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      if (progressBar) progressBar.style.width = `${Math.min(100, Math.max(0, (y / maxScroll) * 100))}%`;
      if (backToTopBtn) backToTopBtn.classList.toggle('visible', y > 360);

      if (topbar && window.innerWidth <= 820) {
        if (y > 90 && y > lastScrollY + 8) topbar.classList.add('topbar-hidden');
        else if (y < lastScrollY - 6 || y < 60) topbar.classList.remove('topbar-hidden');
      } else if (topbar) {
        topbar.classList.remove('topbar-hidden');
      }
      lastScrollY = y;
      scrollTicking = false;
    });
  }, { passive: true });

  backToTopBtn?.addEventListener('click', () => {
    triggerHaptic(8);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  const syncOfflineBanner = () => {
    if (offlineBanner) offlineBanner.hidden = navigator.onLine !== false;
  };
  syncOfflineBanner();
  window.addEventListener('online', () => { syncOfflineBanner(); showToast('Back online', 'success'); });
  window.addEventListener('offline', () => { syncOfflineBanner(); showToast('Offline Mode · Reading from saved library', 'info'); });

  let deferredInstallPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (installBanner && !localStorage.getItem('ramayana_install_dismissed_v1')) {
      installBanner.hidden = false;
    }
  });

  btnInstallApp?.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice.catch(() => null);
    deferredInstallPrompt = null;
    if (installBanner) installBanner.hidden = true;
    if (choice?.outcome === 'accepted') showToast('Valmiki Ramayana installed on your device!', 'success');
  });

  btnDismissInstall?.addEventListener('click', () => {
    localStorage.setItem('ramayana_install_dismissed_v1', '1');
    if (installBanner) installBanner.hidden = true;
  });

  window.addEventListener('appinstalled', () => { if (installBanner) installBanner.hidden = true; });

  // Floating Audio Mini-Player
  let activeAudioId = null;
  let audioPlaying = false;
  let tanpuraPlaying = false;

  const syncMiniPlayer = () => {
    if (!miniBar || !miniLabel) return;
    const visible = audioPlaying || tanpuraPlaying;
    miniBar.hidden = !visible;
    if (!visible) return;
    if (audioPlaying && activeAudioId) {
      miniLabel.textContent = tanpuraPlaying
        ? `VR ${activeAudioId} · Recitation + Tanpura`
        : `Now Reciting · VR ${activeAudioId}`;
    } else {
      miniLabel.textContent = t('tanpuraDroneRunning');
    }
    if (miniOpenBtn) miniOpenBtn.hidden = !activeAudioId;
  };

  audioEngine.subscribe((st) => {
    audioPlaying = Boolean(st.playing);
    activeAudioId = st.verseId || activeAudioId;
    if (!audioPlaying && !tanpuraPlaying) activeAudioId = null;
    syncMiniPlayer();
  });

  tanpuraEngine.subscribe((st) => {
    tanpuraPlaying = Boolean(st.playing);
    syncMiniPlayer();
  });

  miniOpenBtn?.addEventListener('click', () => {
    if (!activeAudioId) return;
    const [k, s, v] = String(activeAudioId).split('.');
    if (k && s && v) navigate(`#/slok/${k}/${s}/${v}`);
  });

  miniStopBtn?.addEventListener('click', () => {
    triggerHaptic(10);
    if (audioPlaying) audioEngine.stop();
    if (tanpuraPlaying) tanpuraEngine.stop();
  });

  aboutTrigger?.addEventListener('click', () => {
    openInfoModal(
      'Shrimad Valmiki Ramayana',
      'Free & Open Digital Scripture Library · Zero Login · Offline Capable',
      `
        <div class="vault-box" style="margin-bottom:0.85rem;">
          <strong style="display:block;margin-bottom:0.35rem;">Open Access &amp; Privacy</strong>
          <p class="pref-help" style="line-height:1.65;">
            All 7 Kandas, 648 Sargas, 108 canonical characters, bookmarks, highlights, study notes, flashcards, and streaks run privately on your device with full offline support.
          </p>
        </div>
        <div class="vault-box">
          <strong style="display:block;margin-bottom:0.5rem;">Keyboard Shortcuts</strong>
          <div style="display:grid;gap:0.45rem;font-size:0.86rem;">
            <div class="pref-row-between"><span>Quick Jump (e.g. 5.1.1, sundara 1, hanuman)</span><kbd>Ctrl + K</kbd></div>
            <div class="pref-row-between"><span>Previous / Next Shloka</span><span><kbd>←</kbd> <kbd>→</kbd></span></div>
            <div class="pref-row-between"><span>Fullscreen Zen Recitation Room</span><kbd>Z</kbd></div>
            <div class="pref-row-between"><span>Close Active Dialog / Drawer</span><kbd>Esc</kbd></div>
          </div>
        </div>
      `
    );
  });
}

/* ==========================================================================
   Service Worker & Boot
   ========================================================================== */
async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
  try {
    const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
    reg.addEventListener('updatefound', () => {
      const installing = reg.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          showToast('New version ready — refresh page to update', 'info');
        }
      });
    });
  } catch (err) {
    console.warn('Service Worker skipped:', err);
  }
}

async function boot() {
  await setActiveLanguage(prefs.appLang || 'auto');
  applyStaticI18n();
  applyPrefsToDom();
  bindGlobalEvents();
  initEnterpriseChrome();
  refreshIcons();

  try {
    const [savedSheet, savedByok, savedGiscus] = await Promise.all([
      getSavedSheetUrl(),
      getByokApiKey(),
      getSavedGiscusRepo()
    ]);
    if (savedByok && els.prefByokKey) els.prefByokKey.value = savedByok;
    if (savedGiscus && els.prefGiscusRepo) els.prefGiscusRepo.value = savedGiscus;
    if (savedSheet && els.prefSheetUrl) {
      els.prefSheetUrl.value = savedSheet;
      syncGoogleSheet(savedSheet).catch(() => {});
    }
  } catch { /* ignore */ }

  await Promise.all([updateVaultBadge(), updateStorageMeter()]);
  await mountCurrentRoute();
  registerServiceWorker();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}