/**
 * v3-native.js (Valmiki Ramayana Enterprise v1.0)
 * Native Browser & Android Hardware APIs + Reader Polish Utilities:
 *  - Screen Wake Lock API & Android Lock-Screen Media Session API
 *  - Haptics & Native View Transitions API
 *  - Persistent Storage Lock & Live Disk Quota Estimator
 *  - Voice Search (understands spoken Kanda/Sarga/Shloka phrases)
 *  - Pure-JS Astronomical Panchang (Tithi, Paksha, Vara & Vikram Samvat)
 *  - 4-Digit Phone <-> PC Direct WebRTC Sync (PeerJS)
 *  - Safe Markdown Renderer (Marked.js) & Unicode Print-to-PDF Booklet
 *  - Key Sargas per Kanda, Related Shlokas, Confetti, Giscus, Guided Tour & Certificate PNG
 */

import {
  exportUserLibrary,
  getPrimaryTranslation,
  importUserLibrary
} from './data-engine.js';

import { transliterateSanskrit } from './pro-engines.js';

/* ==========================================================================
   1. Screen Wake Lock API
   ========================================================================== */
class WakeLockController {
  constructor() {
    this.sentinel = null;
    this.desired = false;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.desired) this.acquire();
    });
  }

  async setEnabled(enabled) {
    this.desired = Boolean(enabled);
    return this.desired ? this.acquire() : this.release();
  }

  async acquire() {
    if (!('wakeLock' in navigator) || this.sentinel) return false;
    try {
      this.sentinel = await navigator.wakeLock.request('screen');
      this.sentinel.addEventListener('release', () => { this.sentinel = null; });
      return true;
    } catch {
      return false;
    }
  }

  async release() {
    if (!this.sentinel) return true;
    try { await this.sentinel.release(); } catch { /* ignore */ } finally { this.sentinel = null; }
    return true;
  }
}

export const wakeLockManager = new WakeLockController();

/* ==========================================================================
   2. Android Lock-Screen Media Session API
   ========================================================================== */
export function updateMediaSession(shlokaObj, kandaName = '', handlers = {}) {
  if (!('mediaSession' in navigator) || !shlokaObj) return;
  try {
    navigator.mediaSession.metadata = new window.MediaMetadata({
      title: `Valmiki Ramayana ${shlokaObj.kanda}.${shlokaObj.sarga}.${shlokaObj.shloka}`,
      artist: 'Maharshi Valmiki',
      album: `${kandaName || `Kanda ${shlokaObj.kanda}`} · Sarga ${shlokaObj.sarga}`,
      artwork: [
        {
          src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'%3E%3Crect width='512' height='512' fill='%23000000'/%3E%3Ctext x='256' y='315' text-anchor='middle' font-size='195' font-family='serif' fill='%23F59E0B'%3E%E0%A4%B6%E0%A5%8D%E0%A4%B0%E0%A5%80%3C/text%3E%3C/svg%3E",
          sizes: '512x512',
          type: 'image/svg+xml'
        }
      ]
    });

    navigator.mediaSession.playbackState = handlers.playing ? 'playing' : 'paused';
    navigator.mediaSession.setActionHandler('play', handlers.onPlay || null);
    navigator.mediaSession.setActionHandler('pause', handlers.onStop || null);
    navigator.mediaSession.setActionHandler('stop', handlers.onStop || null);
    navigator.mediaSession.setActionHandler('previoustrack', handlers.onPrev || null);
    navigator.mediaSession.setActionHandler('nexttrack', handlers.onNext || null);
  } catch {
    // Ignore unsupported action handlers
  }
}

/* ==========================================================================
   3. Haptic Feedback & Native View Transitions API
   ========================================================================== */
let hapticsEnabled = true;

export function setHapticsEnabled(enabled) {
  hapticsEnabled = Boolean(enabled);
}

export function triggerHaptic(pattern = 12) {
  if (!hapticsEnabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try { navigator.vibrate(pattern); } catch { /* ignore */ }
  }
}

export function runViewTransition(updateFn) {
  if (typeof document !== 'undefined' && typeof document.startViewTransition === 'function') {
    try { return document.startViewTransition(() => updateFn()); } catch { return updateFn(); }
  }
  return updateFn();
}

/* ==========================================================================
   4. Persistent Storage Lock & Live Disk Quota Estimator
   ========================================================================== */
function formatBytes(bytes) {
  const b = Number(bytes) || 0;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export async function getBrowserStorageReport() {
  const report = {
    usage: 0, quota: 0, usageLabel: '0 MB', quotaLabel: 'Available',
    percent: 0, persisted: false, supported: Boolean(navigator.storage?.estimate)
  };
  if (!report.supported) return report;

  try {
    const [est, persisted] = await Promise.all([
      navigator.storage.estimate(),
      navigator.storage.persisted ? navigator.storage.persisted() : Promise.resolve(false)
    ]);
    report.usage = est.usage || 0;
    report.quota = est.quota || 0;
    report.usageLabel = formatBytes(report.usage);
    report.quotaLabel = formatBytes(report.quota);
    report.percent = report.quota > 0 ? Math.min(100, Math.max(1, Math.round((report.usage / report.quota) * 100))) : 0;
    report.persisted = Boolean(persisted);
  } catch {
    // Ignore restricted origin errors
  }
  return report;
}

export async function requestPersistentStorageLock() {
  if (!navigator.storage || typeof navigator.storage.persist !== 'function') {
    return { granted: false, supported: false };
  }
  try {
    return { granted: Boolean(await navigator.storage.persist()), supported: true };
  } catch {
    return { granted: false, supported: true };
  }
}

/* ==========================================================================
   5. Voice Search (Understands Kanda / Sarga / Shloka Phrases)
   ========================================================================== */
export function isVoiceSearchSupported() {
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function startVoiceSearch(langLocale = 'en-IN', { onStart, onResult, onEnd, onError } = {}) {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    if (onError) onError('Voice search is not supported in this browser.');
    return null;
  }

  const recognition = new SpeechRec();
  recognition.lang = langLocale || 'en-IN';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => onStart && onStart();
  recognition.onresult = (event) => {
    const raw = event.results?.[0]?.[0]?.transcript || '';
    const normalized = raw
      .replace(/(?:kanda|काण्ड)\s*(\d)\s*(?:sarga|chapter|सर्ग)\s*(\d{1,3})\s*(?:shloka|verse|श्लोक)\s*(\d{1,3})/i, '$1.$2.$3')
      .replace(/(?:kanda|काण्ड)\s*(\d)\s*(?:sarga|chapter|सर्ग)\s*(\d{1,3})/i, '$1.$2')
      .trim();
    if (onResult) onResult(normalized || raw);
  };
  recognition.onerror = (e) => onError && onError(e.error || 'Voice capture cancelled');
  recognition.onend = () => onEnd && onEnd();

  try {
    recognition.start();
    return recognition;
  } catch (err) {
    if (onError) onError(err.message);
    return null;
  }
}

/* ==========================================================================
   6. Pure-JS Astronomical Panchang (Daily Tithi, Paksha, Vara & Vikram Samvat)
   ========================================================================== */
const VARA_NAMES = [
  { en: 'Ravivara (Sunday)',     hi: 'रविवार' },
  { en: 'Somavara (Monday)',     hi: 'सोमवार' },
  { en: 'Mangalavara (Tuesday)', hi: 'मंगलवार' },
  { en: 'Budhavara (Wednesday)', hi: 'बुधवार' },
  { en: 'Guruvara (Thursday)',   hi: 'गुरुवार' },
  { en: 'Shukravara (Friday)',   hi: 'शुक्रवार' },
  { en: 'Shanivara (Saturday)',  hi: 'शनिवार' }
];

const TITHI_NAMES = [
  ['Pratipada', 'प्रतिपदा'], ['Dwitiya', 'द्वितीया'], ['Tritiya', 'तृतीया'],
  ['Chaturthi', 'चतुर्थी'], ['Panchami', 'पञ्चमी'], ['Shashthi', 'षष्ठी'],
  ['Saptami', 'सप्तमी'], ['Ashtami', 'अष्टमी'], ['Navami', 'नवमी'],
  ['Dashami', 'दशमी'], ['Ekadashi', 'एकादशी'], ['Dwadashi', 'द्वादशी'],
  ['Trayodashi', 'त्रयोदशी'], ['Chaturdashi', 'चतुर्दशी'], ['Purnima', 'पूर्णिमा'],
  ['Pratipada', 'प्रतिपदा'], ['Dwitiya', 'द्वितीया'], ['Tritiya', 'तृतीया'],
  ['Chaturthi', 'चतुर्थी'], ['Panchami', 'पञ्चमी'], ['Shashthi', 'षष्ठी'],
  ['Saptami', 'सप्तमी'], ['Ashtami', 'अष्टमी'], ['Navami', 'नवमी'],
  ['Dashami', 'दशमी'], ['Ekadashi', 'एकादशी'], ['Dwadashi', 'द्वादशी'],
  ['Trayodashi', 'त्रयोदशी'], ['Chaturdashi', 'चतुर्दशी'], ['Amavasya', 'अमावस्या']
];

export function computeDailyPanchang(date = new Date(), langCode = 'en') {
  const SYNODIC_MONTH = 29.53058867;
  const epochMs = Date.UTC(2000, 0, 6, 18, 14, 0);
  const diffDays = (date.getTime() - epochMs) / 86400000;
  const lunationAge = ((diffDays % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
  const tithiIndex = Math.min(29, Math.floor((lunationAge / SYNODIC_MONTH) * 30));

  const isShukla = tithiIndex < 15;
  const vara = VARA_NAMES[date.getDay()];
  const tithiPair = TITHI_NAMES[tithiIndex];
  const month = date.getMonth();
  const vikramSamvat = date.getFullYear() + (month > 2 || (month === 2 && date.getDate() >= 22) ? 57 : 56);

  if (langCode === 'hi') {
    const paksha = isShukla ? 'शुक्ल पक्ष' : 'कृष्ण पक्ष';
    return `${vara.hi} · ${paksha} ${tithiPair[1]} · विक्रम संवत् ${vikramSamvat}`;
  }
  const paksha = isShukla ? 'Shukla Paksha' : 'Krishna Paksha';
  return `${vara.en} · ${paksha} ${tithiPair[0]} · Vikram Samvat ${vikramSamvat}`;
}

/* ==========================================================================
   7. PeerJS 4-Digit Phone <-> PC Direct Device Sync
   ========================================================================== */
const PEER_PREFIX = 'ramayana-archive-sync-v1-';
let activePeer = null;

export function stopPeerSync() {
  if (activePeer) {
    try { activePeer.destroy(); } catch { /* ignore */ }
    activePeer = null;
  }
}

export async function startPeerSender({ onCodeReady, onStatus, onComplete, onError } = {}) {
  if (typeof window.Peer !== 'function') {
    if (onError) onError('Device sync unavailable offline.');
    return;
  }
  stopPeerSync();
  const code = String(Math.floor(1000 + Math.random() * 9000));
  const payload = await exportUserLibrary();

  const peer = new window.Peer(`${PEER_PREFIX}${code}`);
  activePeer = peer;

  peer.on('open', () => {
    if (onCodeReady) onCodeReady(code);
    if (onStatus) onStatus(`Code ${code} active — enter it on your other device within 2 minutes.`);
  });

  peer.on('connection', (conn) => {
    if (onStatus) onStatus('Device connected! Transferring library...');
    conn.on('open', () => {
      conn.send(payload);
      setTimeout(() => {
        if (onComplete) onComplete(code);
        stopPeerSync();
      }, 600);
    });
  });

  peer.on('error', (err) => {
    if (onError) onError(err?.message || 'Pairing error');
    stopPeerSync();
  });
}

export function startPeerReceiver(rawCode, { onStatus, onComplete, onError } = {}) {
  if (typeof window.Peer !== 'function') {
    if (onError) onError('Device sync unavailable offline.');
    return;
  }
  const cleanCode = String(rawCode || '').replace(/\D/g, '').slice(0, 6);
  if (cleanCode.length < 4) {
    if (onError) onError('Enter the 4-digit code shown on the sender device.');
    return;
  }

  stopPeerSync();
  const peer = new window.Peer();
  activePeer = peer;

  peer.on('open', () => {
    if (onStatus) onStatus(`Connecting to code ${cleanCode}...`);
    const conn = peer.connect(`${PEER_PREFIX}${cleanCode}`, { reliable: true });
    conn.on('data', async (payload) => {
      try {
        const res = await importUserLibrary(payload);
        if (onComplete) onComplete(res.restored);
      } catch (err) {
        if (onError) onError(err.message);
      } finally {
        stopPeerSync();
      }
    });
    conn.on('error', (err) => {
      if (onError) onError(err?.message || 'Transfer failed');
      stopPeerSync();
    });
  });

  peer.on('error', (err) => {
    if (onError) onError(err?.message || 'Could not reach sender code');
    stopPeerSync();
  });
}

/* ==========================================================================
   8. Safe Markdown Renderer & Unicode Print-to-PDF Booklet
   ========================================================================== */
export function renderSafeMarkdown(mdText = '') {
  const raw = String(mdText || '').trim();
  if (!raw) return '';
  if (window.marked && typeof window.marked.parse === 'function') {
    const html = window.marked.parse(raw, { breaks: true, gfm: true });
    return html
      .replace(/<\s*(script|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  }
  return raw.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
}

export function openUnicodePrintBooklet(title, shlokas = [], { script = 'devanagari' } = {}) {
  const win = window.open('', '_blank');
  if (!win) throw new Error('Popup blocked — allow popups for this site to generate a Unicode PDF booklet.');

  const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const cards = shlokas
    .map((v) => {
      const slok = transliterateSanskrit(v.slok, script);
      const trans = getPrimaryTranslation(v);
      return `
        <article class="v">
          <div class="ref">VR ${v.kanda}.${v.sarga}.${v.shloka}</div>
          <p class="sa">${esc(slok)}</p>
          ${v.transliteration ? `<p class="iast">${esc(v.transliteration)}</p>` : ''}
          <p class="tr">${esc(trans.text)}</p>
        </article>
      `;
    })
    .join('');

  win.document.write(`<!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <title>${esc(title)}</title>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Noto+Sans+Devanagari:wght@400;600;700&family=Tiro+Devanagari+Sanskrit&display=swap" rel="stylesheet">
        <style>
          body { font-family: 'Inter', 'Noto Sans Devanagari', sans-serif; max-width: 780px; margin: 30px auto; padding: 0 24px; color: #111; line-height: 1.65; }
          h1 { font-size: 24px; border-bottom: 2px solid #b45309; padding-bottom: 8px; margin-bottom: 6px; }
          .sub { font-size: 12px; color: #555; margin-bottom: 24px; }
          .v { border-bottom: 1px solid #e2e8f0; padding: 14px 0; break-inside: avoid; }
          .ref { font-weight: 700; font-size: 12px; color: #b45309; margin-bottom: 6px; }
          .sa { font-family: 'Tiro Devanagari Sanskrit', 'Noto Sans Devanagari', serif; font-size: 17px; white-space: pre-line; margin: 0 0 6px; color: #1e3a8a; }
          .iast { font-style: italic; font-size: 12.5px; color: #64748b; white-space: pre-line; margin: 0 0 8px; }
          .tr { font-size: 14px; margin: 0; }
        </style>
      </head>
      <body>
        <h1>${esc(title)}</h1>
        <div class="sub">Shrimad Valmiki Ramayana Open Scripture Archive · ${shlokas.length} Shlokas · Save as PDF via Print Dialog</div>
        ${cards}
        <script>window.onload = () => setTimeout(() => window.print(), 450);</script>
      </body>
    </html>`);
  win.document.close();
}

/* ==========================================================================
   9. Key Sargas, Related Shlokas, Confetti, Giscus, Guided Tour & Certificates
   ========================================================================== */
export const KEY_SARGAS_BY_KANDA = {
  1: [
    { sarga: 1,  label: 'Sarga 1 · Samkshepa Ramayana' },
    { sarga: 2,  label: 'Sarga 2 · First Shloka' },
    { sarga: 18, label: 'Sarga 18 · Birth of Shri Rama' },
    { sarga: 67, label: 'Sarga 67 · Shiva Dhanush' }
  ],
  2: [
    { sarga: 1,   label: 'Sarga 1 · Virtues of Rama' },
    { sarga: 19,  label: 'Sarga 19 · Acceptance of Exile' },
    { sarga: 100, label: 'Sarga 100 · Kachchit Rajadharma' },
    { sarga: 112, label: 'Sarga 112 · Paduka Pattabhisheka' }
  ],
  3: [
    { sarga: 1,  label: 'Sarga 1 · Dandakaranya' },
    { sarga: 15, label: 'Sarga 15 · Panchavati' },
    { sarga: 49, label: 'Sarga 49 · Jatayu’s Valor' },
    { sarga: 74, label: 'Sarga 74 · Shabari’s Devotion' }
  ],
  4: [
    { sarga: 3,  label: 'Sarga 3 · Meeting Hanuman' },
    { sarga: 5,  label: 'Sarga 5 · Friendship with Sugriva' },
    { sarga: 66, label: 'Sarga 66 · Jambavan Awakens Hanuman' }
  ],
  5: [
    { sarga: 1,  label: 'Sarga 1 · Leap Across Ocean' },
    { sarga: 15, label: 'Sarga 15 · Finding Sita in Ashoka Vatika' },
    { sarga: 36, label: 'Sarga 36 · Rama’s Ring' },
    { sarga: 38, label: 'Sarga 38 · Chudamani Jewel' },
    { sarga: 54, label: 'Sarga 54 · Lanka Dahan' }
  ],
  6: [
    { sarga: 18,  label: 'Sarga 18 · Vibhishana Sharanagati' },
    { sarga: 22,  label: 'Sarga 22 · Rama Setu' },
    { sarga: 105, label: 'Sarga 105 · Aditya Hridayam' },
    { sarga: 128, label: 'Sarga 128 · Rama Pattabhisheka' }
  ],
  7: [
    { sarga: 1,  label: 'Sarga 1 · Sages Greet Rama' },
    { sarga: 42, label: 'Sarga 42 · Ayodhya Kingdom' },
    { sarga: 94, label: 'Sarga 94 · Lava & Kusha Recite Ramayana' }
  ]
};

export function estimateSargaReadMinutes(shlokasCount = 30) {
  return Math.max(2, Math.round(Number(shlokasCount || 30) * 0.25));
}

const RELATED_CLUSTERS = [
  ['1.1.1', '1.1.2', '1.1.12', '2.1.1', '6.128.99'],
  ['2.18.36', '2.19.20', '2.21.40', '2.100.1', '2.109.10'],
  ['5.1.1', '5.13.59', '5.15.20', '5.34.1', '5.38.1'],
  ['6.18.3', '6.18.33', '6.18.34', '6.105.1', '6.128.1'],
  ['4.3.1', '4.5.1', '4.66.1', '3.74.1']
];

export function getRelatedShlokaRefs(kanda, sarga, shloka) {
  const id = `${Number(kanda)}.${Number(sarga)}.${Number(shloka)}`;
  const picks = [];

  for (const cluster of RELATED_CLUSTERS) {
    if (cluster.includes(id)) {
      for (const item of cluster) {
        if (item !== id && !picks.includes(item)) picks.push(item);
      }
    }
  }

  for (const fallback of ['1.1.1', '2.100.1', '5.1.1', '6.18.33', '6.105.1']) {
    if (fallback !== id && !picks.includes(fallback)) picks.push(fallback);
  }
  return picks.slice(0, 4);
}

export function celebrateMilestone() {
  if (typeof window.confetti === 'function') {
    window.confetti({
      particleCount: 70,
      spread: 68,
      origin: { y: 0.65 },
      colors: ['#f59e0b', '#fcd34d', '#38bdf8', '#22c55e']
    });
  }
}

export function mountGiscusWidget(containerEl, repoSlug, termId, theme = 'amoled') {
  if (!containerEl || !repoSlug || !repoSlug.includes('/')) return;
  containerEl.innerHTML = '';
  const script = document.createElement('script');
  script.src = 'https://giscus.app/client.js';
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.setAttribute('data-repo', repoSlug);
  script.setAttribute('data-mapping', 'specific');
  script.setAttribute('data-term', `VR-${termId}`);
  script.setAttribute('data-reactions-enabled', '1');
  script.setAttribute('data-emit-metadata', '0');
  script.setAttribute('data-input-position', 'top');
  script.setAttribute('data-theme', theme === 'amoled' ? 'noborder_dark' : 'light');
  script.setAttribute('data-lang', 'en');
  containerEl.appendChild(script);
}

export function runGuidedTour() {
  const driverFactory = window.driver?.js?.driver;
  if (typeof driverFactory !== 'function') return false;

  const tour = driverFactory({
    showProgress: true,
    animate: true,
    steps: [
      {
        element: '#cmd-trigger',
        popover: {
          title: 'Instant Jump & Voice Search',
          description: 'Press Ctrl+K or tap here to jump straight to any shloka (like 5.1.1), Sarga (sundara 1), or character (hanuman).'
        }
      },
      {
        element: '#tanpura-quick-btn',
        popover: {
          title: 'Meditative Tanpura Drone',
          description: 'Play a calm harmonic Sa–Pa–Sa drone while reading Sargas or doing Sundara Kanda Parayana.'
        }
      },
      {
        element: '#settings-trigger',
        popover: {
          title: 'Language, 12 Scripts & Offline Kandas',
          description: 'Switch the app language, choose from 12 Indian scripts, download Kandas offline, or pair Phone ↔ PC directly.'
        }
      },
      {
        element: '#app',
        popover: {
          title: 'Complete Valmiki Ramayana Studio',
          description: 'Explore all 7 Kandas, 648 Sargas, 108 canonical characters, Parayana book mode, flashcards, and poster cards.'
        }
      }
    ]
  });
  tour.drive();
  return true;
}

export function downloadCompletionCertificate(planTitle, subtitle = 'Shrimad Valmiki Ramayana Open Scripture Archive') {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 1120;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, '#0b0b10');
  grad.addColorStop(1, '#000000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 56, canvas.width - 112, canvas.height - 112);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(74, 74, canvas.width - 148, canvas.height - 148);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f59e0b';
  ctx.font = '600 66px "Tiro Devanagari Sanskrit", "Noto Sans Devanagari", serif';
  ctx.fillText('श्री', canvas.width / 2, 190);

  ctx.font = '700 24px "Inter", sans-serif';
  ctx.fillStyle = '#a1a1b5';
  ctx.fillText('CERTIFICATE OF PARAYANA COMPLETION', canvas.width / 2, 265);

  ctx.font = '700 50px "Inter", "Noto Sans Devanagari", sans-serif';
  ctx.fillStyle = '#fcd34d';
  ctx.fillText(String(planTitle || 'Valmiki Ramayana Study Track'), canvas.width / 2, 410);

  ctx.font = '400 28px "Inter", "Noto Sans Devanagari", sans-serif';
  ctx.fillStyle = '#f5f5f7';
  ctx.fillText('Awarded for dedicated study and recitation of the timeless Adikavya', canvas.width / 2, 520);
  ctx.font = '600 34px "Tiro Devanagari Sanskrit", "Noto Sans Devanagari", serif';
  ctx.fillStyle = '#f59e0b';
  ctx.fillText('श्रीमद्वाल्मीकिरामायणम् · Shrimad Valmiki Ramayana', canvas.width / 2, 585);

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(canvas.width / 2 - 220, 665);
  ctx.lineTo(canvas.width / 2 + 220, 665);
  ctx.stroke();

  const dateStr = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  ctx.font = '500 24px "JetBrains Mono", monospace';
  ctx.fillStyle = '#a1a1b5';
  ctx.fillText(`COMPLETED ON ${dateStr.toUpperCase()}`, canvas.width / 2, 745);

  ctx.font = '600 22px "Inter", sans-serif';
  ctx.fillStyle = '#6e6e82';
  ctx.fillText(subtitle.toUpperCase(), canvas.width / 2, 970);

  const link = document.createElement('a');
  link.download = `ramayana-certificate-${new Date().toISOString().slice(0, 10)}.png`;
  link.href = canvas.toDataURL('image/png', 1.0);
  link.click();
}