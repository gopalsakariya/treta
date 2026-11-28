/**
 * features-engine.js (Valmiki Ramayana Enterprise v1.0)
 * HTML/Highlight Helpers, 3-Level Adjacent Shloka Navigation (Kanda/Sarga/Shloka),
 * Shloka of the Day, Multi-Kanda + 108-Character Search with 7-Kanda Concordance,
 * Smart Command Palette (5.1.1 / sundara 1 / hanuman), Audio Recitation Engine +
 * Android Media Session, and High-DPI Ramayana Shloka Poster Studio.
 */

import {
  getAllCachedShlokas,
  getCatalogIndex,
  getCharacters,
  getKandaMeta,
  getKandas,
  getPrimaryTranslation,
  getShloka
} from './data-engine.js';

import {
  RAMAYANA_COMPASS_TOPICS,
  transliterateSanskrit
} from './pro-engines.js';

import {
  APP_LANGUAGES,
  getActiveLang,
  t
} from './i18n.js';

import { updateMediaSession } from './v3-native.js';

/* ==========================================================================
   Safe HTML & Snippet Highlighting
   ========================================================================== */
export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function highlightQuery(text = '', query = '') {
  const safeText = escapeHtml(text);
  const terms = String(query || '')
    .trim()
    .split(/\s+/)
    .filter((term) => term.length >= 2)
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!terms.length) return safeText;
  return safeText.replace(new RegExp(`(${terms.join('|')})`, 'gi'), '<mark>$1</mark>');
}

export function truncateText(text = '', maxLen = 220) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen).trim()}…`;
}

/* ==========================================================================
   3-Level Adjacent Shloka & Sarga Navigation Math
   ========================================================================== */
export async function getAdjacentShlokas(kanda, sarga, shloka) {
  const k = Number(kanda);
  const s = Number(sarga);
  const v = Number(shloka);
  const idx = await getCatalogIndex().catch(() => null);
  const kandas = idx?.kandas || [];
  const kObj = kandas.find((item) => Number(item.kanda) === k);
  if (!kObj) return { prev: null, next: null };

  const sargas = kObj.sargas || [];
  const sPos = sargas.findIndex((item) => Number(item.sarga) === s);
  const curSarga = sPos >= 0 ? sargas[sPos] : null;
  const maxV = curSarga?.shlokas || v;

  let prev = null;
  if (v > 1) {
    prev = { kanda: k, sarga: s, shloka: v - 1 };
  } else if (sPos > 0) {
    const prevSarga = sargas[sPos - 1];
    prev = { kanda: k, sarga: prevSarga.sarga, shloka: prevSarga.shlokas || 1 };
  } else if (k > 1) {
    const prevKanda = kandas.find((item) => Number(item.kanda) === k - 1);
    const lastSarga = prevKanda?.sargas?.[prevKanda.sargas.length - 1];
    if (lastSarga) prev = { kanda: k - 1, sarga: lastSarga.sarga, shloka: lastSarga.shlokas || 1 };
  }

  let next = null;
  if (v < maxV) {
    next = { kanda: k, sarga: s, shloka: v + 1 };
  } else if (sPos >= 0 && sPos < sargas.length - 1) {
    const nextSarga = sargas[sPos + 1];
    next = { kanda: k, sarga: nextSarga.sarga, shloka: 1 };
  } else if (k < 7) {
    const nextKanda = kandas.find((item) => Number(item.kanda) === k + 1);
    const firstSarga = nextKanda?.sargas?.[0];
    if (firstSarga) next = { kanda: k + 1, sarga: firstSarga.sarga, shloka: 1 };
  }

  return { prev, next };
}

export async function getAdjacentSargas(kanda, sarga) {
  const k = Number(kanda);
  const s = Number(sarga);
  const idx = await getCatalogIndex().catch(() => null);
  const kandas = idx?.kandas || [];
  const kObj = kandas.find((item) => Number(item.kanda) === k);
  if (!kObj) return { prev: null, next: null };

  const sargas = kObj.sargas || [];
  const sPos = sargas.findIndex((item) => Number(item.sarga) === s);

  let prev = null;
  if (sPos > 0) {
    prev = { kanda: k, sarga: sargas[sPos - 1].sarga };
  } else if (k > 1) {
    const prevKanda = kandas.find((item) => Number(item.kanda) === k - 1);
    const lastSarga = prevKanda?.sargas?.[prevKanda.sargas.length - 1];
    if (lastSarga) prev = { kanda: k - 1, sarga: lastSarga.sarga };
  }

  let next = null;
  if (sPos >= 0 && sPos < sargas.length - 1) {
    next = { kanda: k, sarga: sargas[sPos + 1].sarga };
  } else if (k < 7) {
    const nextKanda = kandas.find((item) => Number(item.kanda) === k + 1);
    const firstSarga = nextKanda?.sargas?.[0];
    if (firstSarga) next = { kanda: k + 1, sarga: firstSarga.sarga };
  }

  return { prev, next };
}

/* ==========================================================================
   Deterministic Shloka of the Day (Curated Iconic Valmiki Pool)
   ========================================================================== */
const ICONIC_SHLOKAS = [
  [1, 1, 1],   [1, 1, 2],   [1, 1, 12],  [1, 2, 15],
  [2, 18, 36], [2, 19, 20], [2, 21, 40], [2, 100, 1], [2, 105, 16], [2, 109, 10],
  [3, 9, 1],   [3, 15, 1],  [3, 74, 1],
  [4, 3, 1],   [4, 5, 1],   [4, 66, 1],
  [5, 1, 1],   [5, 1, 8],   [5, 13, 59], [5, 15, 20], [5, 34, 1], [5, 38, 1],
  [6, 18, 3],  [6, 18, 33], [6, 18, 34], [6, 105, 1], [6, 128, 1], [6, 128, 99]
];

export function getShlokaOfTheDayRef(date = new Date()) {
  const dayIndex = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const [kanda, sarga, shloka] = ICONIC_SHLOKAS[Math.abs(dayIndex) % ICONIC_SHLOKAS.length];
  return { kanda, sarga, shloka };
}

export async function loadShlokaOfTheDay() {
  const { kanda, sarga, shloka } = getShlokaOfTheDayRef();
  return getShloka(kanda, sarga, shloka);
}

/* ==========================================================================
   Fast Indexed Search Engine (Shlokas + 108 Characters + 7-Kanda Concordance)
   ========================================================================== */
let cachedCorpus = [];
let indexedCount = -1;

export function invalidateSearchIndex() {
  cachedCorpus = [];
  indexedCount = -1;
}

export async function ensureSearchIndex(forceRebuild = false) {
  const shlokas = await getAllCachedShlokas();
  if (!forceRebuild && shlokas.length === indexedCount) {
    return { count: indexedCount };
  }
  cachedCorpus = shlokas;
  indexedCount = shlokas.length;
  return { count: indexedCount };
}

export async function searchScripture(query, options = {}) {
  const { kanda = 'all', limit = 60 } = options;
  const trimmed = String(query || '').trim();
  const [{ count }, characters] = await Promise.all([
    ensureSearchIndex(),
    getCharacters()
  ]);

  const kandaCounts = new Array(7).fill(0);

  // Direct shloka jump: e.g. "5.1.1" or "vr 5.1.1"
  const directMatch = trimmed.match(/^(?:vr\s*)?([1-7])[.:/\s-]+(\d{1,3})[.:/\s-]+(\d{1,3})$/i);
  if (directMatch) {
    const k = Number(directMatch[1]);
    const s = Number(directMatch[2]);
    const v = Number(directMatch[3]);
    try {
      const directShloka = await getShloka(k, s, v);
      kandaCounts[k - 1] = 1;
      return {
        results: [{ item: directShloka, direct: true }],
        matchedCharacters: [],
        totalIndexed: Math.max(count, 1),
        totalMatched: 1,
        kandaCounts
      };
    } catch {
      // Fall through to standard search
    }
  }

  const qLower = trimmed.toLowerCase();
  const matchedCharacters = qLower.length >= 2
    ? characters.filter((c) =>
        `${c.name} ${c.sanskrit} ${c.title} ${c.kingdom} ${c.weapons} ${c.events}`.toLowerCase().includes(qLower)
      ).slice(0, 8)
    : [];

  if (!trimmed) {
    const subset = cachedCorpus
      .filter((row) => kanda === 'all' || row.kanda === Number(kanda))
      .slice(0, limit)
      .map((item) => ({ item }));
    for (const row of cachedCorpus) {
      if (row.kanda >= 1 && row.kanda <= 7) kandaCounts[row.kanda - 1]++;
    }
    return {
      results: subset,
      matchedCharacters: [],
      totalIndexed: count,
      totalMatched: cachedCorpus.length,
      kandaCounts
    };
  }

  if (count === 0) {
    return {
      results: [],
      matchedCharacters,
      totalIndexed: 0,
      totalMatched: 0,
      kandaCounts
    };
  }

  // Multi-term fast substring scoring (instant even across all 23,291 shlokas)
  const terms = qLower.split(/\s+/).filter((w) => w.length >= 2);
  const matches = [];

  for (const row of cachedCorpus) {
    const hay = row.searchText || `${row.id} ${row.slok} ${row.transliteration} ${row.explanation}`.toLowerCase();
    const sheetHay = row.sheet ? `${(row.sheet.tags || []).join(' ')} ${row.sheet.notes || ''} ${row.sheet.custom_hi || ''}`.toLowerCase() : '';
    const combined = sheetHay ? `${hay} ${sheetHay}` : hay;

    let allMatch = true;
    for (const term of terms.length ? terms : [qLower]) {
      if (!combined.includes(term)) {
        allMatch = false;
        break;
      }
    }
    if (allMatch) {
      if (row.kanda >= 1 && row.kanda <= 7) kandaCounts[row.kanda - 1]++;
      if (kanda === 'all' || row.kanda === Number(kanda)) {
        matches.push({ item: row });
      }
    }
  }

  return {
    results: matches.slice(0, limit),
    matchedCharacters,
    totalIndexed: count,
    totalMatched: matches.length,
    kandaCounts
  };
}

/* ==========================================================================
   Smart Command Palette Resolver (Ctrl+K)
   Supports: "5.1.1", "5.1", "sundara 1", "bala", "hanuman", topics & routes
   ========================================================================== */
const KANDA_ALIASES = [
  { k: 1, re: /\b(bala|baal|बाल|1)\b/i },
  { k: 2, re: /\b(ayodhya|अयोध्या|2)\b/i },
  { k: 3, re: /\b(aranya|अरण्य|3)\b/i },
  { k: 4, re: /\b(kishkindha|kishkinda|किष्किन्धा|4)\b/i },
  { k: 5, re: /\b(sundara|sunder|सुन्दर|सुंदर|5)\b/i },
  { k: 6, re: /\b(yuddha|yudha|lanka|युद्ध|6)\b/i },
  { k: 7, re: /\b(uttara|uttar|उत्तर|7)\b/i }
];

function getLocalizedCommands() {
  return [
    { type: 'route', title: t('kandasHeading'), subtitle: t('kandasSub'), route: '#/', badge: t('navKandas') },
    { type: 'route', title: 'Sundara Kanda (सुन्दरकाण्ड)', subtitle: '68 Sargas · Hanuman’s Leap & Discovery of Sita', route: '#/kanda/5', badge: 'KANDA 5' },
    { type: 'route', title: t('tabCharacters'), subtitle: 'Searchable encyclopedia of 108 canonical Ramayana figures', route: '#/explore?tab=characters', badge: '108' },
    { type: 'route', title: t('tabCompass'), subtitle: t('proHubSub'), route: '#/explore?tab=compass', badge: 'DHARMA' },
    { type: 'route', title: t('tabGraph'), subtitle: 'Interactive Rama, Lanka & Sages faction graph', route: '#/explore?tab=graph', badge: 'GRAPH' },
    { type: 'route', title: t('tabMemorizer'), subtitle: 'Progressive blur trainer & loop recitation', route: '#/explore?tab=memorizer', badge: 'MEMO' },
    { type: 'route', title: t('tabFlashcards'), subtitle: 'Spaced repetition review deck', route: '#/explore?tab=flashcards', badge: 'SRS' },
    { type: 'route', title: t('tabPlans'), subtitle: '7-Day Sundara Kanda & 9-Day Navaha Parayana tracks', route: '#/explore?tab=plans', badge: 'PLANS' },
    { type: 'route', title: t('searchHeading'), subtitle: t('searchSub'), route: '#/search', badge: t('navSearch') },
    { type: 'route', title: t('libraryHeading'), subtitle: t('librarySub'), route: '#/library', badge: t('navLibrary') },
    { type: 'route', title: t('analyticsHeading'), subtitle: t('analyticsSub'), route: '#/analytics', badge: t('navAnalytics') }
  ];
}

export async function resolveCommandPalette(rawQuery) {
  const q = String(rawQuery || '').trim();
  const activeLang = getActiveLang();
  const staticCommands = getLocalizedCommands();
  const items = [];

  if (!q) {
    const sotd = getShlokaOfTheDayRef();
    items.push({
      type: 'shloka',
      title: `${t('votdBadge')} — VR ${sotd.kanda}.${sotd.sarga}.${sotd.shloka}`,
      subtitle: t('btnStudyShloka'),
      route: `#/slok/${sotd.kanda}/${sotd.sarga}/${sotd.shloka}`,
      badge: `${sotd.kanda}.${sotd.sarga}.${sotd.shloka}`
    });
    items.push(...staticCommands);
    return items.slice(0, 12);
  }

  // 1. Direct 3-part Shloka jump: "5.1.1"
  const shlokaMatch = q.match(/^(?:vr\s*)?([1-7])[.:/\s-]+(\d{1,3})[.:/\s-]+(\d{1,3})$/i);
  if (shlokaMatch) {
    const [, k, s, v] = shlokaMatch;
    items.push({
      type: 'shloka',
      title: `${t('btnStudyStudio')}: VR ${k}.${s}.${v}`,
      subtitle: `${t('kandaLabel')} ${k} · ${t('sargaLabel')} ${s} · ${t('shlokaLabel')} ${v}`,
      route: `#/slok/${k}/${s}/${v}`,
      badge: `${k}.${s}.${v}`
    });
    items.push({
      type: 'sarga',
      title: `${t('sargaLabel')} ${s} (${t('kandaLabel')} ${k})`,
      subtitle: 'Open full Sarga & Parayana Book Mode',
      route: `#/sarga/${k}/${s}`,
      badge: `S ${k}.${s}`
    });
  }

  // 2. Direct 2-part Sarga jump: "5.1" or "sundara 15"
  const sargaNumMatch = q.match(/^([1-7])[.:/\s-]+(\d{1,3})$/);
  if (sargaNumMatch) {
    const [, k, s] = sargaNumMatch;
    items.push({
      type: 'sarga',
      title: `Open ${t('kandaLabel')} ${k}, ${t('sargaLabel')} ${s}`,
      subtitle: 'Read full Sarga or start Parayana Book Mode',
      route: `#/sarga/${k}/${s}`,
      badge: `${k}.${s}`
    });
  } else {
    const namedSarga = q.match(/([a-z\u0900-\u097F]+)\s+(?:kanda\s+)?(?:sarga\s+)?(\d{1,3})/i);
    if (namedSarga) {
      const alias = KANDA_ALIASES.find((a) => a.re.test(namedSarga[1]));
      if (alias) {
        items.push({
          type: 'sarga',
          title: `Open ${t('kandaLabel')} ${alias.k}, ${t('sargaLabel')} ${namedSarga[2]}`,
          subtitle: 'Jump directly to Sarga reader',
          route: `#/sarga/${alias.k}/${namedSarga[2]}`,
          badge: `${alias.k}.${namedSarga[2]}`
        });
      }
    }
  }

  const qLower = q.toLowerCase();

  // 3. Match Kandas
  const kandas = await getKandas().catch(() => []);
  for (const kObj of kandas) {
    if (`${kObj.kanda} ${kObj.name_en} ${kObj.name_hi} ${kObj.subtitle}`.toLowerCase().includes(qLower)) {
      items.push({
        type: 'kanda',
        title: `${t('kandaLabel')} ${kObj.kanda}: ${activeLang === 'hi' ? kObj.name_hi : kObj.name_en}`,
        subtitle: `${kObj.sargas_count} ${t('sargasLabel')} · ${kObj.shlokas_count.toLocaleString()} ${t('shlokasLabel')}`,
        route: `#/kanda/${kObj.kanda}`,
        badge: `KANDA ${kObj.kanda}`
      });
    }
  }

  // 4. Match 108 Characters
  const characters = await getCharacters().catch(() => []);
  for (const ch of characters) {
    if (`${ch.name} ${ch.sanskrit} ${ch.title} ${ch.kingdom}`.toLowerCase().includes(qLower)) {
      items.push({
        type: 'character',
        title: `${ch.name}${ch.sanskrit ? ` (${ch.sanskrit})` : ''}`,
        subtitle: `${ch.title || ch.kingdom || 'Ramayana Character'}`,
        route: `#/explore?tab=characters&q=${encodeURIComponent(ch.name)}`,
        badge: 'CHAR'
      });
      if (items.length >= 9) break;
    }
  }

  // 5. Match Dharma Compass Topics
  for (const topic of RAMAYANA_COMPASS_TOPICS) {
    if (`${topic.title} ${topic.hindi} ${topic.desc}`.toLowerCase().includes(qLower)) {
      items.push({
        type: 'topic',
        title: `${t('tabCompass')}: ${activeLang === 'hi' ? topic.hindi : topic.title}`,
        subtitle: `${topic.shlokas.length} ${t('shlokasLabel')}`,
        route: `#/explore?tab=compass&topic=${topic.id}`,
        badge: 'TOPIC'
      });
    }
  }

  for (const cmd of staticCommands) {
    if (`${cmd.title} ${cmd.subtitle}`.toLowerCase().includes(qLower)) {
      items.push(cmd);
    }
  }

  items.push({
    type: 'search',
    title: `${t('navSearch')}: “${q}”`,
    subtitle: t('searchSub'),
    route: `#/search?q=${encodeURIComponent(q)}`,
    badge: t('navSearch')
  });

  const seen = new Set();
  return items.filter((it) => {
    if (seen.has(it.route)) return false;
    seen.add(it.route);
    return true;
  }).slice(0, 12);
}

/* ==========================================================================
   Audio Recitation Engine + Android Lock-Screen Media Session
   ========================================================================== */
function getSpeechLocaleForLang(langCode) {
  const entry = APP_LANGUAGES.find((l) => l.code === langCode);
  return entry?.speech || (langCode === 'hi' || langCode === 'sa' ? 'hi-IN' : 'en-IN');
}

class AudioRecitationEngine {
  constructor() {
    this.audioEl = null;
    this.isPlaying = false;
    this.loop = false;
    this.rate = 0.95;
    this.listeners = new Set();
    this.queue = [];
    this.currentShlokaObj = null;
    this.currentOptions = {};
    this.loopTimer = null;
    this.navHandlers = { onPrev: null, onNext: null };
  }

  setNavigationHandlers({ onPrev = null, onNext = null } = {}) {
    this.navHandlers = { onPrev, onNext };
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(state) {
    this.listeners.forEach((fn) => fn(state));
  }

  setRate(rate) {
    this.rate = Math.max(0.6, Math.min(1.6, Number(rate) || 1));
    if (this.audioEl) this.audioEl.playbackRate = this.rate;
  }

  setLoop(enabled) {
    this.loop = Boolean(enabled);
    if (this.audioEl && this.currentOptions.mode !== 'both') this.audioEl.loop = this.loop;
    this.emit({
      playing: this.isPlaying,
      loop: this.loop,
      verseId: this.currentShlokaObj?.id || null,
      mode: this.currentOptions.mode || 'both'
    });
  }

  stop() {
    clearTimeout(this.loopTimer);
    this.queue = [];
    if (this.audioEl) {
      this.audioEl.onended = null;
      this.audioEl.onerror = null;
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
      this.audioEl = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    const prevObj = this.currentShlokaObj;
    this.isPlaying = false;
    this.currentShlokaObj = null;
    if (prevObj) {
      updateMediaSession(prevObj, this.currentOptions.kandaName || '', {
        playing: false,
        onPlay: () => this.playShloka(prevObj, this.currentOptions),
        onStop: () => this.stop(),
        onPrev: this.navHandlers.onPrev,
        onNext: this.navHandlers.onNext
      });
    }
    this.emit({ playing: false, loop: this.loop, verseId: null, mode: 'idle' });
  }

  pickVoice(speechLocale) {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;
    const full = String(speechLocale || 'en-IN').toLowerCase();
    const short = full.split('-')[0];
    return (
      voices.find((v) => v.lang && v.lang.toLowerCase() === full) ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(short)) ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('en-in')) ||
      voices[0]
    );
  }

  async playShloka(shlokaObj, options = {}) {
    const {
      mode = 'both',
      loop = this.loop,
      overrideTranslationText = '',
      overrideLang = '',
      kandaName = ''
    } = options;

    this.stop();
    if (!shlokaObj) return;

    this.currentShlokaObj = shlokaObj;
    this.currentOptions = { mode, overrideTranslationText, overrideLang, kandaName };
    this.loop = Boolean(loop);

    updateMediaSession(shlokaObj, kandaName, {
      playing: true,
      onPlay: () => this.playShloka(shlokaObj, this.currentOptions),
      onStop: () => this.stop(),
      onPrev: this.navHandlers.onPrev,
      onNext: this.navHandlers.onNext
    });

    // Tier 1: Custom Google Sheet audio_url if provided
    if (shlokaObj.sheet?.audio_url && (mode === 'sheet' || mode === 'sanskrit' || mode === 'both')) {
      const ok = await this._tryPlayAudioUrl(shlokaObj, shlokaObj.sheet.audio_url, mode);
      if (ok) return;
    }

    // Tier 2: Built-in multilingual Web Speech API
    this._speakSegments(shlokaObj, this.currentOptions);
  }

  _tryPlayAudioUrl(shlokaObj, audioUrl, mode) {
    return new Promise((resolve) => {
      let settled = false;
      const audio = new Audio(audioUrl);
      audio.playbackRate = this.rate;
      audio.loop = this.loop && mode !== 'both';
      audio.preload = 'auto';

      const timer = setTimeout(() => {
        if (!settled) { settled = true; audio.pause(); resolve(false); }
      }, 4500);

      audio.oncanplay = () => {
        if (settled) return;
        clearTimeout(timer);
        settled = true;
        if (this.currentShlokaObj?.id !== shlokaObj.id) { audio.pause(); resolve(true); return; }
        this.audioEl = audio;
        this.isPlaying = true;
        this.emit({ playing: true, loop: this.loop, verseId: shlokaObj.id, mode: 'authentic' });
        audio.play().catch(() => {
          this.audioEl = null;
          this._speakSegments(shlokaObj, this.currentOptions);
        });
        resolve(true);
      };

      audio.onerror = () => {
        clearTimeout(timer);
        if (!settled) { settled = true; resolve(false); }
        else if (this.currentShlokaObj?.id === shlokaObj.id) {
          this.audioEl = null;
          this._speakSegments(shlokaObj, this.currentOptions);
        }
      };

      audio.onended = () => {
        if (this.currentShlokaObj?.id !== shlokaObj.id) return;
        this.audioEl = null;
        if (mode === 'both') {
          this._speakSegments(shlokaObj, { ...this.currentOptions, mode: 'translation', restartFullOnLoop: true });
        } else if (!this.loop) {
          this.stop();
        }
      };

      audio.load();
    });
  }

  _speakSegments(shlokaObj, opts) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.emit({ playing: false, loop: this.loop, verseId: null });
      return;
    }

    const { mode = 'both', overrideTranslationText = '', overrideLang = '', restartFullOnLoop = false } = opts;
    const segments = [];

    if (mode === 'sanskrit' || mode === 'both') {
      const cleanSlok = (shlokaObj.slok || '').replace(/\|\|[\d०-९.\-\s]+\|\|/g, '').trim();
      if (cleanSlok) segments.push({ text: cleanSlok, locale: 'hi-IN' });
    }

    if (mode === 'translation' || mode === 'both') {
      const trans = getPrimaryTranslation(shlokaObj);
      const textToRead = (overrideTranslationText || trans.text || '').trim();
      if (textToRead) {
        const langCode = overrideLang || (trans.lang === 'hi' || /[\u0900-\u097F]/.test(textToRead) ? 'hi' : 'en');
        segments.push({ text: textToRead, locale: getSpeechLocaleForLang(langCode) });
      }
    }

    if (!segments.length) { this.stop(); return; }

    this.queue = segments;
    this.isPlaying = true;
    this.emit({ playing: true, loop: this.loop, verseId: shlokaObj.id, mode });
    this._playNextSegment(shlokaObj.id, restartFullOnLoop);
  }

  _playNextSegment(verseId, restartFullOnLoop = false) {
    if (!this.isPlaying) return;
    if (this.queue.length === 0) {
      if (this.loop && this.currentShlokaObj?.id === verseId) {
        this.loopTimer = setTimeout(() => {
          if (this.isPlaying && this.currentShlokaObj?.id === verseId) {
            if (restartFullOnLoop) this.playShloka(this.currentShlokaObj, { ...this.currentOptions, loop: true });
            else this._speakSegments(this.currentShlokaObj, this.currentOptions);
          }
        }, 900);
        return;
      }
      this.stop();
      return;
    }

    const seg = this.queue.shift();
    const utter = new SpeechSynthesisUtterance(seg.text);
    utter.lang = seg.locale;
    utter.rate = this.rate;
    const voice = this.pickVoice(seg.locale);
    if (voice) utter.voice = voice;
    utter.onend = () => {
      if (this.isPlaying && this.currentShlokaObj?.id === verseId) {
        this._playNextSegment(verseId, restartFullOnLoop);
      }
    };
    utter.onerror = () => this.stop();
    window.speechSynthesis.speak(utter);
  }
}

export const audioEngine = new AudioRecitationEngine();

/* ==========================================================================
   High-DPI HTML5 Canvas Shloka Poster Studio (1:1, 4:5, 9:16, 16:9)
   ========================================================================== */
const POSTER_THEMES = {
  amoled:  { bgTop: '#08080c', bgBottom: '#000000', border: 'rgba(245, 158, 11, 0.38)', accent: '#f59e0b', sanskrit: '#fcd34d', body: '#e4e4ec', muted: '#8c8ca1', glow: 'rgba(245, 158, 11, 0.14)', stroke: '#000000' },
  sepia:   { bgTop: '#f6eedb', bgBottom: '#eadbc0', border: 'rgba(154, 52, 18, 0.35)',  accent: '#9a3412', sanskrit: '#7c2d12', body: '#2c2015', muted: '#6e573e', glow: 'rgba(154, 52, 18, 0.08)',  stroke: '#ffffff' },
  indigo:  { bgTop: '#0f1b3d', bgBottom: '#060c1f', border: 'rgba(251, 191, 36, 0.42)', accent: '#fbbf24', sanskrit: '#fef08a', body: '#e2e8f0', muted: '#94a3b8', glow: 'rgba(56, 189, 248, 0.16)', stroke: '#020617' },
  crimson: { bgTop: '#3b0d0c', bgBottom: '#140404', border: 'rgba(251, 146, 60, 0.45)', accent: '#fb923c', sanskrit: '#fed7aa', body: '#f8fafc', muted: '#cbd5e1', glow: 'rgba(249, 115, 22, 0.2)',  stroke: '#000000' }
};

const POSTER_DIMENSIONS = {
  square:   { w: 1080, h: 1080 },
  portrait: { w: 1080, h: 1350 },
  reel:     { w: 1080, h: 1920 },
  wide:     { w: 1920, h: 1080 }
};

function wrapCanvasLines(ctx, text, maxWidth) {
  const paragraphs = String(text || '').split('\n');
  const lines = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (!words.length) { lines.push(''); continue; }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) current = candidate;
      else { lines.push(current); current = words[i]; }
    }
    lines.push(current);
  }
  return lines;
}

export function renderShlokaPoster(canvas, shlokaObj, options = {}) {
  if (!canvas || !shlokaObj) return;
  const {
    theme = 'amoled',
    ratio = 'square',
    includeTranslation = true,
    textOutline = false,
    watermark = 'VALMIKI RAMAYANA ARCHIVE',
    displayScript = 'devanagari',
    kandaName = '',
    overrideTranslationText = ''
  } = options;

  const dims = POSTER_DIMENSIONS[ratio] || POSTER_DIMENSIONS.square;
  const W = dims.w;
  const H = dims.h;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  const palette = POSTER_THEMES[theme] || POSTER_THEMES.amoled;
  const isWide = ratio === 'wide';
  const isReel = ratio === 'reel';

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, palette.bgTop);
  grad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const aura = ctx.createRadialGradient(W / 2, H * 0.3, 50, W / 2, H * 0.3, Math.max(W, H) * 0.55);
  aura.addColorStop(0, palette.glow);
  aura.addColorStop(1, 'transparent');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, W, H);

  const pad = isWide ? 56 : 48;
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 3;
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
  ctx.lineWidth = 1;
  ctx.strokeRect(pad + 14, pad + 14, W - (pad + 14) * 2, H - (pad + 14) * 2);

  const topOffset = isReel ? 220 : isWide ? 118 : 138;
  ctx.textAlign = 'center';
  ctx.fillStyle = palette.accent;
  ctx.font = `600 ${isWide ? 46 : 54}px "Tiro Devanagari Sanskrit", "Noto Sans Devanagari", serif`;
  ctx.fillText('श्री', W / 2, topOffset);

  ctx.font = '600 24px "Inter", "Noto Sans Devanagari", sans-serif';
  ctx.fillStyle = palette.muted;
  ctx.fillText(
    `${t('brandTitle')}  •  ${kandaName || `${t('kandaLabel')} ${shlokaObj.kanda}`}  •  ${t('sargaLabel')} ${shlokaObj.sarga}, ${t('shlokaLabel')} ${shlokaObj.shloka}`,
    W / 2,
    topOffset + 48
  );

  const divY = topOffset + 86;
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 160, divY);
  ctx.lineTo(W / 2 + 160, divY);
  ctx.stroke();

  const renderedSlok = transliterateSanskrit(shlokaObj.slok, displayScript);
  const maxTextW = W - (isWide ? 320 : 180);
  const baseSlokSize = isWide ? 44 : isReel ? 42 : 38;
  const sanskritFontSize = renderedSlok.length > 160 ? baseSlokSize - 7 : baseSlokSize;

  ctx.font = `600 ${sanskritFontSize}px "Tiro Devanagari Sanskrit", "Noto Sans Devanagari", serif`;
  const slokLines = wrapCanvasLines(ctx, renderedSlok, maxTextW).slice(0, isReel ? 10 : 7);
  const slokLineH = sanskritFontSize * 1.56;

  let cursorY = includeTranslation
    ? divY + (isReel ? 110 : 76)
    : H / 2 - (slokLines.length * slokLineH) / 2 + 45;

  for (const line of slokLines) {
    if (textOutline) {
      ctx.lineWidth = 5;
      ctx.strokeStyle = palette.stroke;
      ctx.strokeText(line, W / 2, cursorY);
    }
    ctx.fillStyle = palette.sanskrit;
    ctx.fillText(line, W / 2, cursorY);
    cursorY += slokLineH;
  }

  if (includeTranslation) {
    const trans = getPrimaryTranslation(shlokaObj);
    const meaningText = (overrideTranslationText || trans.text || '').trim();
    cursorY += isReel ? 42 : 24;

    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.arc(W / 2, cursorY - 12, 4.5, 0, Math.PI * 2);
    ctx.fill();

    cursorY += isReel ? 46 : 34;
    const transFontSize = isWide ? 28 : isReel ? 31 : ratio === 'portrait' ? 28 : 25;
    ctx.font = `400 ${transFontSize}px "Inter", "Noto Sans Devanagari", sans-serif`;
    ctx.fillStyle = palette.body;

    const maxLines = isReel ? 14 : ratio === 'portrait' ? 10 : isWide ? 6 : 7;
    const transLines = wrapCanvasLines(ctx, meaningText, maxTextW);
    const clipped = transLines.slice(0, maxLines);
    if (transLines.length > maxLines && clipped.length > 0) {
      clipped[clipped.length - 1] = `${clipped[clipped.length - 1].slice(0, -3)}…`;
    }

    const transLineH = transFontSize * 1.56;
    for (const line of clipped) {
      ctx.fillText(line, W / 2, cursorY);
      cursorY += transLineH;
    }
  }

  const cleanBrand = String(watermark || 'VALMIKI RAMAYANA ARCHIVE').trim().toUpperCase();
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillStyle = palette.muted;
  ctx.fillText(
    `VALMIKI RAMAYANA  •  VR ${shlokaObj.kanda}.${shlokaObj.sarga}.${shlokaObj.shloka}  •  ${cleanBrand}`,
    W / 2,
    H - (isReel ? 120 : 90)
  );
}

export function downloadPosterCanvas(canvas, kanda, sarga, shloka) {
  if (!canvas) return;
  const link = document.createElement('a');
  link.download = `valmiki-ramayana-${kanda}-${sarga}-${shloka}.png`;
  link.href = canvas.toDataURL('image/png', 1.0);
  link.click();
}