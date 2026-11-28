/**
 * data-engine.js (Valmiki Ramayana Enterprise v1.0)
 * 3-Level Local JSON + Dexie IndexedDB Storage Engine:
 *   - 7 Kandas -> 648 Sargas -> 23,291 Shlokas served directly from ./data/
 *   - Sub-50ms Sarga loading + 1-Click Kanda-by-Kanda or Complete Offline Sync
 *   - 108 Canonical Ramayana Characters Loader (./data/characters.json)
 *   - Optional Google Sheets CSV Enrichment (kanda, sarga, shloka)
 *   - Bookmarks, Multi-Color Highlights, Notes, Reading History, 365-Day Heatmap,
 *     SM-2 Flashcards, Reading Plans, Translation Cache & JSON Backup/Restore
 */

export const INDEX_URL = './data/index.json';
export const CHARACTERS_URL = './data/characters.json';
export const KANDAS_BASE_URL = './data/kandas';
export const SARGAS_BASE_URL = './data/sargas';

export const TOTAL_KANDAS = 7;

// Fallback Kanda metadata if index.json is still booting
export const KANDA_DEFAULTS = [
  { kanda: 1, folder: '01_Bala_Kanda',       kanda_file: '01_Bala_Kanda.json',       name_en: 'Bala Kanda',       name_hi: 'बालकाण्ड',       subtitle: 'The Book of Childhood & Origins',       sargas_count: 77,  shlokas_count: 2246 },
  { kanda: 2, folder: '02_Ayodhya_Kanda',    kanda_file: '02_Ayodhya_Kanda.json',    name_en: 'Ayodhya Kanda',    name_hi: 'अयोध्याकाण्ड',   subtitle: 'The Book of Ayodhya & Exile',           sargas_count: 119, shlokas_count: 4254 },
  { kanda: 3, folder: '03_Aranya_Kanda',     kanda_file: '03_Aranya_Kanda.json',     name_en: 'Aranya Kanda',     name_hi: 'अरण्यकाण्ड',     subtitle: 'The Book of the Forest',                sargas_count: 75,  shlokas_count: 2440 },
  { kanda: 4, folder: '04_Kishkindha_Kanda', kanda_file: '04_Kishkindha_Kanda.json', name_en: 'Kishkindha Kanda', name_hi: 'किष्किन्धाकाण्ड', subtitle: 'The Book of the Vanara Kingdom',        sargas_count: 67,  shlokas_count: 2450 },
  { kanda: 5, folder: '05_Sundara_Kanda',    kanda_file: '05_Sundara_Kanda.json',    name_en: 'Sundara Kanda',    name_hi: 'सुन्दरकाण्ड',    subtitle: 'The Book of Beauty & Hanuman’s Leap',   sargas_count: 68,  shlokas_count: 2885 },
  { kanda: 6, folder: '06_Yuddha_Kanda',     kanda_file: '06_Yuddha_Kanda.json',     name_en: 'Yuddha Kanda',     name_hi: 'युद्धकाण्ड',     subtitle: 'The Book of the Great War',             sargas_count: 128, shlokas_count: 5718 },
  { kanda: 7, folder: '07_Uttara_Kanda',     kanda_file: '07_Uttara_Kanda.json',     name_en: 'Uttara Kanda',     name_hi: 'उत्तरकाण्ड',     subtitle: 'The Final Book',                        sargas_count: 111, shlokas_count: 3298 }
];

/* ==========================================================================
   Dexie.js IndexedDB Initialization
   ========================================================================== */
function createDatabase() {
  if (typeof window === 'undefined' || !window.Dexie) {
    throw new Error('Dexie.js library failed to load. Check network or CDN access.');
  }
  const db = new window.Dexie('ValmikiRamayanaEnterpriseDB');

  db.version(1).stores({
    shlokas:      'id, kanda, [kanda+sarga], shloka',
    syncedKandas: 'kanda',
    sheetMeta:    'id, kanda, [kanda+sarga]',
    bookmarks:    'id, kanda, [kanda+sarga], createdAt',
    notes:        'id, kanda, [kanda+sarga], updatedAt',
    highlights:   '++id, verseId, kanda, color, createdAt',
    history:      'id, kanda, [kanda+sarga], readAt',
    srs:          'id, dueAt, kanda',
    studyLog:     'date',
    translations: 'key, verseId, targetLang',
    plans:        'id',
    kv:           'key'
  });

  return db;
}

export const db = createDatabase();

const memCache = {
  index: null,
  characters: null,
  sheetMap: null,
  sargas: new Map() // `${k}.${s}` -> Shloka[]
};

export function makeShlokaId(kanda, sarga, shloka) {
  return `${Number(kanda)}.${Number(sarga)}.${Number(shloka)}`;
}

export function parseShlokaId(id = '') {
  const parts = String(id).trim().split(/[.:/\-\s]+/).map(Number);
  if (parts.length >= 3 && parts[0] >= 1 && parts[0] <= 7 && parts[1] >= 1 && parts[2] >= 1) {
    return { kanda: parts[0], sarga: parts[1], shloka: parts[2] };
  }
  return null;
}

export function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function fetchJsonSafe(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.json();
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

/* ==========================================================================
   Catalog Index (./data/index.json) & Kanda/Sarga Lookups
   ========================================================================== */
export async function getCatalogIndex(forceRefresh = false) {
  if (!forceRefresh && memCache.index) return memCache.index;

  if (!forceRefresh) {
    const cached = await db.kv.get('catalogIndex').catch(() => null);
    if (cached?.value?.kandas?.length === 7) {
      memCache.index = cached.value;
      return memCache.index;
    }
  }

  try {
    const fresh = await fetchJsonSafe(INDEX_URL);
    if (Array.isArray(fresh?.kandas) && fresh.kandas.length === 7) {
      memCache.index = fresh;
      await db.kv.put({ key: 'catalogIndex', value: fresh }).catch(() => {});
      return fresh;
    }
  } catch (err) {
    const fallback = await db.kv.get('catalogIndex').catch(() => null);
    if (fallback?.value?.kandas?.length) {
      memCache.index = fallback.value;
      return memCache.index;
    }
    throw err;
  }

  return {
    total_kandas: 7,
    total_sargas: 645,
    total_shlokas: 23291,
    kandas: KANDA_DEFAULTS.map((k) => ({ ...k, sargas: [] }))
  };
}

export async function getKandas() {
  const idx = await getCatalogIndex();
  return idx.kandas || [];
}

export async function getKandaMeta(kandaNum) {
  const k = Math.max(1, Math.min(7, Number(kandaNum) || 1));
  const kandas = await getKandas();
  return kandas.find((item) => Number(item.kanda) === k) || KANDA_DEFAULTS[k - 1];
}

export async function getRandomShlokaRef() {
  const idx = await getCatalogIndex().catch(() => null);
  const kandas = idx?.kandas || [];
  if (!kandas.length) return { kanda: 5, sarga: 1, shloka: 1 };
  const kObj = kandas[Math.floor(Math.random() * kandas.length)];
  const sargas = kObj.sargas || [];
  if (!sargas.length) return { kanda: kObj.kanda, sarga: 1, shloka: 1 };
  const sObj = sargas[Math.floor(Math.random() * sargas.length)];
  const v = Math.floor(Math.random() * Math.max(1, sObj.shlokas || 1)) + 1;
  return { kanda: kObj.kanda, sarga: sObj.sarga, shloka: v };
}

/* ==========================================================================
   Shloka Normalizer & Word-by-Word Parser
   ========================================================================== */
function pickStr(obj, keys) {
  for (const k of keys) {
    if (typeof obj?.[k] === 'string' && obj[k].trim()) {
      return obj[k].trim();
    }
  }
  return '';
}

export function normalizeShloka(raw, fallbackKanda, fallbackSarga, fallbackIdx = 1, sheetEntry = null) {
  const kanda = Number(raw?.kanda_number || fallbackKanda) || 1;
  const sarga = Number(raw?.sarga || raw?.sarga_number || fallbackSarga) || 1;
  const shloka = Number(raw?.shloka || raw?.shloka_number || raw?.verse || fallbackIdx) || fallbackIdx;
  const id = makeShlokaId(kanda, sarga, shloka);

  const slok = pickStr(raw, ['shloka_text', 'slok', 'sanskrit', 'text']);
  const transliteration = pickStr(raw, ['transliteration', 'iast', 'roman']);
  const wordMeanings = pickStr(raw, ['translation', 'word_meanings', 'padaccheda']);
  const explanation = pickStr(raw, ['explanation', 'meaning', 'english']);
  const comments = pickStr(raw, ['comments', 'commentary', 'notes']);

  return {
    id,
    kanda,
    sarga,
    shloka,
    slok,
    transliteration,
    wordMeanings,
    explanation,
    comments,
    searchText: `${id} ${slok} ${transliteration} ${explanation} ${wordMeanings} ${comments}`.toLowerCase(),
    sheet: sheetEntry || null
  };
}

/**
 * Parses Ramayana word-by-word string into [{ term, gloss }] chips
 */
export function parsePadacchedaPairs(wordMeanings = '') {
  const raw = String(wordMeanings || '').trim();
  if (!raw) return [];

  // Split by semicolon or newline first; if only commas exist with '=' signs, split by comma
  const segments = raw.includes(';')
    ? raw.split(';')
    : raw.includes('\n')
      ? raw.split('\n')
      : raw.split(/,(?=\s*[^,=]+=)/);

  const pairs = [];
  for (const seg of segments) {
    const clean = seg.trim().replace(/^[•\-–—]+/, '').trim();
    if (!clean) continue;

    let parts = clean.split(/\s*=\s*/);
    if (parts.length < 2) parts = clean.split(/\s*[—–:]\s*/);
    if (parts.length < 2) parts = clean.split(/\s+-\s+/);

    if (parts.length >= 2) {
      const term = parts[0].trim();
      const gloss = parts.slice(1).join(' - ').trim();
      if (term && gloss && term.length <= 60) {
        pairs.push({ term, gloss });
      }
    }
  }
  return pairs;
}

export function getPrimaryTranslation(shlokaObj) {
  if (!shlokaObj) return { text: 'Translation unavailable', author: 'Valmiki Ramayana', lang: 'en' };

  if (shlokaObj.sheet?.custom_hi) {
    return { text: shlokaObj.sheet.custom_hi, author: 'Custom Study Sheet (Hindi)', lang: 'hi' };
  }
  if (shlokaObj.sheet?.custom_en) {
    return { text: shlokaObj.sheet.custom_en, author: 'Custom Study Sheet (English)', lang: 'en' };
  }
  if (shlokaObj.explanation) {
    return { text: shlokaObj.explanation, author: 'Valmiki Ramayana Translation', lang: 'en' };
  }
  if (shlokaObj.wordMeanings) {
    return { text: shlokaObj.wordMeanings, author: 'Word-by-Word Translation', lang: 'en' };
  }
  if (shlokaObj.comments) {
    return { text: shlokaObj.comments, author: 'Sarga Commentary', lang: 'en' };
  }

  return { text: 'Translation unavailable', author: 'Valmiki Ramayana', lang: 'en' };
}

/* ==========================================================================
   Sarga & Shloka Loading (Memory -> IndexedDB -> Local ./data/sargas/ JSON)
   ========================================================================== */
async function getSheetMap() {
  if (memCache.sheetMap) return memCache.sheetMap;
  const rows = await db.sheetMeta.toArray().catch(() => []);
  const map = new Map();
  for (const row of rows) map.set(row.id, row);
  memCache.sheetMap = map;
  return map;
}

function attachSheet(record, sheetMap) {
  if (!record) return null;
  const sheet = sheetMap.get(record.id) || null;
  return sheet ? { ...record, sheet } : record;
}

export async function getSargaShlokas(kandaNum, sargaNum, forceRefresh = false) {
  const k = Math.max(1, Math.min(7, Number(kandaNum) || 1));
  const s = Math.max(1, Number(sargaNum) || 1);
  const cacheKey = `${k}.${s}`;
  const sheetMap = await getSheetMap();

  if (!forceRefresh && memCache.sargas.has(cacheKey)) {
    return memCache.sargas.get(cacheKey).map((item) => attachSheet(item, sheetMap));
  }

  if (!forceRefresh) {
    const dbRows = await db.shlokas.where('[kanda+sarga]').equals([k, s]).toArray();
    if (dbRows.length > 0) {
      dbRows.sort((a, b) => a.shloka - b.shloka);
      memCache.sargas.set(cacheKey, dbRows);
      return dbRows.map((item) => attachSheet(item, sheetMap));
    }
  }

  const kandaMeta = await getKandaMeta(k);
  const sargaMeta = (kandaMeta.sargas || []).find((item) => Number(item.sarga) === s);
  const fileName = sargaMeta?.file || `sarga_${String(s).padStart(3, '0')}.json`;
  const url = `${SARGAS_BASE_URL}/${kandaMeta.folder}/${fileName}`;

  const rawList = await fetchJsonSafe(url);
  const arr = Array.isArray(rawList) ? rawList : [];
  const normalized = arr
    .map((row, idx) => normalizeShloka(row, k, s, idx + 1, null))
    .sort((a, b) => a.shloka - b.shloka);

  if (normalized.length > 0) {
    memCache.sargas.set(cacheKey, normalized);
    await db.shlokas.bulkPut(normalized).catch(() => {});
  }

  return normalized.map((item) => attachSheet(item, sheetMap));
}

export async function getShloka(kandaNum, sargaNum, shlokaNum) {
  const k = Math.max(1, Math.min(7, Number(kandaNum) || 1));
  const s = Math.max(1, Number(sargaNum) || 1);
  const v = Math.max(1, Number(shlokaNum) || 1);
  const id = makeShlokaId(k, s, v);
  const sheetMap = await getSheetMap();

  const cached = await db.shlokas.get(id).catch(() => null);
  if (cached) return attachSheet(cached, sheetMap);

  const list = await getSargaShlokas(k, s);
  const exact = list.find((item) => item.shloka === v) || list[0] || null;
  if (!exact) {
    throw new Error(`Shloka ${k}.${s}.${v} was not found in Sarga ${s}.`);
  }
  return exact;
}

export async function getAllCachedShlokas() {
  const [rows, sheetMap] = await Promise.all([
    db.shlokas.toArray(),
    getSheetMap()
  ]);
  return rows
    .sort((a, b) => (a.kanda - b.kanda) || (a.sarga - b.sarga) || (a.shloka - b.shloka))
    .map((item) => attachSheet(item, sheetMap));
}

/* ==========================================================================
   Smart Kanda-by-Kanda & Full 7-Kanda Offline Vault Sync Engine
   ========================================================================== */
export async function syncKandaOffline(kandaNum, onProgress = null) {
  const k = Math.max(1, Math.min(7, Number(kandaNum) || 1));
  const kandaMeta = await getKandaMeta(k);
  const url = `${KANDAS_BASE_URL}/${kandaMeta.kanda_file}`;

  if (onProgress) onProgress({ kanda: k, percent: 15, label: `Downloading ${kandaMeta.name_en}...` });
  const rawList = await fetchJsonSafe(url, 30000);
  const arr = Array.isArray(rawList) ? rawList : [];

  if (onProgress) onProgress({ kanda: k, percent: 55, label: `Indexing ${arr.length} shlokas...` });

  const normalized = arr.map((row, idx) =>
    normalizeShloka(row, k, row.sarga || row.sarga_number || 1, row.shloka || row.shloka_number || idx + 1, null)
  );

  // Batch write in chunks of 1000 for smooth UI on mobile Android
  const CHUNK = 1000;
  for (let i = 0; i < normalized.length; i += CHUNK) {
    await db.shlokas.bulkPut(normalized.slice(i, i + CHUNK));
    if (onProgress) {
      const pct = 55 + Math.round(((i + CHUNK) / Math.max(1, normalized.length)) * 45);
      onProgress({ kanda: k, percent: Math.min(99, pct), label: `Saving ${kandaMeta.name_en}...` });
    }
  }

  await db.syncedKandas.put({ kanda: k, count: normalized.length, syncedAt: Date.now() });
  if (onProgress) onProgress({ kanda: k, percent: 100, label: `${kandaMeta.name_en} saved offline` });

  return { kanda: k, synced: normalized.length };
}

let activeFullSync = null;

export async function syncAllKandasOffline(onProgress = null) {
  if (activeFullSync) return activeFullSync;

  activeFullSync = (async () => {
    const syncedSet = new Set(await db.syncedKandas.toCollection().primaryKeys());
    let doneKandas = syncedSet.size;
    let totalShlokas = 0;

    for (let k = 1; k <= 7; k++) {
      if (syncedSet.has(k)) {
        if (onProgress) onProgress({ doneKandas, totalKandas: 7, currentKanda: k, percent: Math.round((doneKandas / 7) * 100) });
        continue;
      }
      const res = await syncKandaOffline(k, ({ percent }) => {
        if (onProgress) {
          const overall = Math.round(((doneKandas + percent / 100) / 7) * 100);
          onProgress({ doneKandas, totalKandas: 7, currentKanda: k, percent: Math.min(99, overall) });
        }
      });
      totalShlokas += res.synced;
      doneKandas++;
      if (onProgress) {
        onProgress({ doneKandas, totalKandas: 7, currentKanda: k, percent: Math.round((doneKandas / 7) * 100) });
      }
    }

    await db.kv.put({ key: 'lastFullSync', value: Date.now() });
    return { doneKandas, totalKandas: 7, totalShlokas };
  })();

  try {
    return await activeFullSync;
  } finally {
    activeFullSync = null;
  }
}

export async function getSyncedKandasSet() {
  const keys = await db.syncedKandas.toCollection().primaryKeys().catch(() => []);
  return new Set(keys.map(Number));
}

export async function getVaultStats() {
  const [
    idx,
    cachedShlokas,
    syncedKandasCount,
    bookmarksCount,
    notesCount,
    highlightsCount,
    readCount,
    srsCount,
    translationsCount
  ] = await Promise.all([
    getCatalogIndex().catch(() => ({ total_shlokas: 23291, total_sargas: 645 })),
    db.shlokas.count(),
    db.syncedKandas.count(),
    db.bookmarks.count(),
    db.notes.count(),
    db.highlights.count(),
    db.history.count(),
    db.srs.count(),
    db.translations.count()
  ]);

  const totalShlokas = idx.total_shlokas || 23291;
  const percent = Math.min(100, Math.round((syncedKandasCount / TOTAL_KANDAS) * 100));

  return {
    cachedShlokas,
    totalShlokas,
    totalSargas: idx.total_sargas || 645,
    syncedKandasCount,
    totalKandas: TOTAL_KANDAS,
    percent,
    isComplete: syncedKandasCount >= TOTAL_KANDAS,
    bookmarksCount,
    notesCount,
    highlightsCount,
    readCount,
    srsCount,
    translationsCount
  };
}

/* ==========================================================================
   108 Ramayana Characters Dataset Loader (./data/characters.json)
   ========================================================================== */
function normalizeCharacter(raw, idx) {
  const pick = (keys) => {
    for (const k of keys) {
      if (raw[k] !== undefined && String(raw[k]).trim() !== '') return String(raw[k]).trim();
    }
    return '';
  };

  const name = pick(['name', 'character_name', 'Name', 'Character']) || `Character #${idx + 1}`;
  const sanskrit = pick(['sanskrit_name', 'devanagari', 'sanskrit', 'Sanskrit']);
  const factionRaw = pick(['faction', 'side', 'alignment', 'war_faction', 'Faction']).toLowerCase();
  const faction =
    factionRaw.includes('rama') || factionRaw.includes('vanara') || factionRaw.includes('ayodhya')
      ? 'rama'
      : factionRaw.includes('ravana') || factionRaw.includes('rakshasa') || factionRaw.includes('lanka')
        ? 'ravana'
        : 'neutral';

  return {
    id: `char-${idx + 1}`,
    name,
    sanskrit,
    title: pick(['title', 'role', 'epithet', 'category', 'Role']),
    kingdom: pick(['kingdom', 'dynasty', 'origin', 'race', 'Kingdom']),
    father: pick(['father', 'parent', 'lineage', 'Father']),
    faction,
    weapons: pick(['weapons', 'astras', 'primary_weapons', 'Weapons']),
    powers: pick(['powers', 'special_powers', 'abilities', 'Powers']),
    events: pick(['notable_events', 'key_events', 'events', 'description', 'summary']),
    fate: pick(['fate', 'outcome', 'Fate']),
    raw
  };
}

export async function getCharacters() {
  if (memCache.characters) return memCache.characters;
  try {
    const raw = await fetchJsonSafe(CHARACTERS_URL);
    if (Array.isArray(raw)) {
      memCache.characters = raw.map((c, idx) => normalizeCharacter(c, idx));
      return memCache.characters;
    }
  } catch {
    // Fallback empty if offline before first load
  }
  return [];
}

/* ==========================================================================
   Optional Google Sheets CSV Enrichment Connector (kanda, sarga, shloka)
   ========================================================================== */
export function normalizeSheetUrl(inputUrl) {
  const trimmed = (inputUrl || '').trim();
  if (!trimmed) return '';
  if (trimmed.includes('output=csv') || trimmed.includes('format=csv') || trimmed.includes('tqx=out:csv')) {
    return trimmed;
  }
  const idMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (idMatch) {
    const gidMatch = trimmed.match(/[?#&]gid=(\d+)/);
    const gidParam = gidMatch ? `&gid=${gidMatch[1]}` : '';
    return `https://docs.google.com/spreadsheets/d/${idMatch[1]}/export?format=csv${gidParam}`;
  }
  return trimmed;
}

export function parseCsv(csvText) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const next = csvText[i + 1];
    if (inQuotes) {
      if (char === '"' && next === '"') { field += '"'; i++; }
      else if (char === '"') { inQuotes = false; }
      else { field += char; }
    } else {
      if (char === '"') { inQuotes = true; }
      else if (char === ',') { row.push(field.trim()); field = ''; }
      else if (char === '\r' && next === '\n') { row.push(field.trim()); rows.push(row); row = []; field = ''; i++; }
      else if (char === '\n' || char === '\r') { row.push(field.trim()); rows.push(row); row = []; field = ''; }
      else { field += char; }
    }
  }
  if (field.length > 0 || row.length > 0) { row.push(field.trim()); rows.push(row); }
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.toLowerCase().replace(/\s+/g, '_'));
  return rows.slice(1)
    .filter((r) => r.some((cell) => cell !== ''))
    .map((cells) => {
      const obj = {};
      headers.forEach((h, idx) => { if (h) obj[h] = cells[idx] ?? ''; });
      return obj;
    });
}

export async function syncGoogleSheet(rawUrl) {
  const csvUrl = normalizeSheetUrl(rawUrl);
  if (!csvUrl) {
    await db.sheetMeta.clear();
    await db.kv.delete('sheetUrl');
    memCache.sheetMap = new Map();
    return { rowsMerged: 0 };
  }

  const res = await fetch(csvUrl);
  if (!res.ok) throw new Error(`Could not fetch Google Sheet (HTTP ${res.status}). Ensure sharing is "Anyone with the link".`);
  const parsed = parseCsv(await res.text());

  const records = [];
  for (const row of parsed) {
    let k = Number(row.kanda || row.kanda_number || row.k);
    let s = Number(row.sarga || row.sarga_number || row.chapter || row.s);
    let v = Number(row.shloka || row.shloka_number || row.verse || row.v);

    if ((!k || !s || !v) && (row.id || row.ref)) {
      const p = parseShlokaId(row.id || row.ref);
      if (p) { k = p.kanda; s = p.sarga; v = p.shloka; }
    }
    if (!k || !s || !v || k < 1 || k > 7) continue;

    const tagsRaw = row.tags || row.topics || row.theme || '';
    const tags = tagsRaw ? tagsRaw.split(/[,;|]/).map((t) => t.trim()).filter(Boolean) : [];

    records.push({
      ...row,
      id: makeShlokaId(k, s, v),
      kanda: k,
      sarga: s,
      shloka: v,
      tags,
      audio_url: row.audio_url || row.audio || '',
      custom_hi: row.custom_hi || row.hindi || '',
      custom_en: row.custom_en || row.english || '',
      notes: row.notes || row.insight || ''
    });
  }

  await db.sheetMeta.clear();
  if (records.length > 0) await db.sheetMeta.bulkPut(records);
  await db.kv.put({ key: 'sheetUrl', value: rawUrl.trim() });
  memCache.sheetMap = new Map(records.map((r) => [r.id, r]));
  return { rowsMerged: records.length };
}

export async function getSavedSheetUrl() {
  return (await db.kv.get('sheetUrl'))?.value || '';
}

/* ==========================================================================
   Personal Study Library (Bookmarks, Highlights, Notes, History, Streaks, SRS)
   ========================================================================== */
export async function toggleBookmark(kanda, sarga, shloka, label = '') {
  const id = makeShlokaId(kanda, sarga, shloka);
  const existing = await db.bookmarks.get(id);
  if (existing) {
    await db.bookmarks.delete(id);
    return false;
  }
  await db.bookmarks.put({
    id,
    kanda: Number(kanda),
    sarga: Number(sarga),
    shloka: Number(shloka),
    label,
    createdAt: Date.now()
  });
  return true;
}

export async function isBookmarked(kanda, sarga, shloka) {
  return Boolean(await db.bookmarks.get(makeShlokaId(kanda, sarga, shloka)));
}

export async function getBookmarks() {
  return db.bookmarks.orderBy('createdAt').reverse().toArray();
}

export async function saveNote(kanda, sarga, shloka, content) {
  const id = makeShlokaId(kanda, sarga, shloka);
  const trimmed = (content || '').trim();
  if (!trimmed) {
    await db.notes.delete(id);
    return null;
  }
  const rec = {
    id,
    kanda: Number(kanda),
    sarga: Number(sarga),
    shloka: Number(shloka),
    content: trimmed,
    updatedAt: Date.now()
  };
  await db.notes.put(rec);
  return rec;
}

export async function getNote(kanda, sarga, shloka) {
  return (await db.notes.get(makeShlokaId(kanda, sarga, shloka))) || null;
}

export async function getAllNotes() {
  return db.notes.orderBy('updatedAt').reverse().toArray();
}

export async function addHighlight(kanda, sarga, shloka, sourceLabel, text, color = 'gold') {
  const clean = String(text || '').trim();
  if (!clean) return null;
  const record = {
    verseId: makeShlokaId(kanda, sarga, shloka),
    kanda: Number(kanda),
    sarga: Number(sarga),
    shloka: Number(shloka),
    source: sourceLabel || '',
    text: clean.slice(0, 600),
    color: ['gold', 'blue', 'green'].includes(color) ? color : 'gold',
    createdAt: Date.now()
  };
  const id = await db.highlights.add(record);
  return { ...record, id };
}

export async function getHighlightsForShloka(kanda, sarga, shloka) {
  return db.highlights.where('verseId').equals(makeShlokaId(kanda, sarga, shloka)).reverse().toArray();
}

export async function getAllHighlights() {
  return db.highlights.orderBy('createdAt').reverse().toArray();
}

export async function deleteHighlight(id) {
  await db.highlights.delete(Number(id));
}

export async function recordShlokaRead(kanda, sarga, shloka) {
  const id = makeShlokaId(kanda, sarga, shloka);
  const existing = await db.history.get(id);
  const now = Date.now();
  await db.history.put({
    id,
    kanda: Number(kanda),
    sarga: Number(sarga),
    shloka: Number(shloka),
    readAt: now,
    readCount: (existing?.readCount || 0) + 1
  });

  const dateKey = getLocalDateKey(new Date(now));
  const dayRow = await db.studyLog.get(dateKey);
  await db.studyLog.put({ date: dateKey, count: (dayRow?.count || 0) + 1 });
}

export async function getReadingHistory(limit = 60) {
  return db.history.orderBy('readAt').reverse().limit(limit).toArray();
}

export async function getLastReadShloka() {
  const list = await db.history.orderBy('readAt').reverse().limit(1).toArray();
  return list[0] || null;
}

export async function getKandaProgressMap() {
  const [historyRows, kandas] = await Promise.all([
    db.history.toArray(),
    getKandas()
  ]);

  const counts = new Map();
  for (const row of historyRows) {
    counts.set(row.kanda, (counts.get(row.kanda) || 0) + 1);
  }

  const map = new Map();
  for (const kObj of kandas) {
    const k = Number(kObj.kanda);
    const total = kObj.shlokas_count || 1;
    const readCount = counts.get(k) || 0;
    map.set(k, {
      readCount,
      total,
      percent: Math.min(100, Math.round((readCount / total) * 100))
    });
  }
  return map;
}

export async function getStudyHeatmapData() {
  const rows = await db.studyLog.toArray();
  return new Map(rows.map((r) => [r.date, r.count]));
}

export async function getTodayStudyStats(dailyGoal = 10) {
  const map = await getStudyHeatmapData();
  const today = new Date();
  const todayKey = getLocalDateKey(today);
  const todayCount = map.get(todayKey) || 0;
  const goal = Math.max(1, Number(dailyGoal) || 10);
  const goalPct = Math.min(100, Math.round((todayCount / goal) * 100));

  let streakDays = 0;
  let offset = todayCount > 0 ? 0 : 1;
  while (offset < 366) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    if ((map.get(getLocalDateKey(d)) || 0) > 0) {
      streakDays++;
      offset++;
    } else {
      break;
    }
  }

  return { todayCount, dailyGoal: goal, goalPct, streakDays };
}

/* ==========================================================================
   SM-2 Spaced Repetition Flashcards, Reading Plans, Translation Cache & Keys
   ========================================================================== */
export async function getSrsCards() {
  return db.srs.toArray();
}

export async function getSrsCard(kanda, sarga, shloka) {
  return (await db.srs.get(makeShlokaId(kanda, sarga, shloka))) || null;
}

export async function getDueSrsCards(now = Date.now()) {
  const all = await db.srs.where('dueAt').belowOrEqual(now).toArray();
  return all.sort((a, b) => a.dueAt - b.dueAt);
}

export async function upsertSrsCard(card) {
  await db.srs.put(card);
  return card;
}

export async function getPlanProgress(planId) {
  return (await db.plans.get(planId))?.completedDays || [];
}

export async function togglePlanDay(planId, dayIndex) {
  const existing = await getPlanProgress(planId);
  const set = new Set(existing);
  if (set.has(dayIndex)) set.delete(dayIndex);
  else set.add(dayIndex);
  const updated = [...set].sort((a, b) => a - b);
  await db.plans.put({ id: planId, completedDays: updated, updatedAt: Date.now() });
  return updated;
}

export async function getCachedTranslation(verseId, targetLang) {
  return (await db.translations.get(`${verseId}:${targetLang}`)) || null;
}

export async function saveCachedTranslation(verseId, targetLang, translatedText) {
  const rec = {
    key: `${verseId}:${targetLang}`,
    verseId,
    targetLang,
    text: translatedText,
    savedAt: Date.now()
  };
  await db.translations.put(rec);
  return rec;
}

export async function clearTranslationCache() {
  const count = await db.translations.count();
  await db.translations.clear();
  return count;
}

export async function getByokApiKey() {
  return (await db.kv.get('byokGeminiKey'))?.value || '';
}

export async function saveByokApiKey(key) {
  const clean = String(key || '').trim();
  if (!clean) { await db.kv.delete('byokGeminiKey'); return ''; }
  await db.kv.put({ key: 'byokGeminiKey', value: clean });
  return clean;
}

export async function getSavedGiscusRepo() {
  return (await db.kv.get('giscusRepo'))?.value || '';
}

export async function saveGiscusRepo(repo) {
  const clean = String(repo || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');
  if (!clean) { await db.kv.delete('giscusRepo'); return ''; }
  await db.kv.put({ key: 'giscusRepo', value: clean });
  return clean;
}

/* ==========================================================================
   Portable Personal Library JSON Export / Import
   ========================================================================== */
export async function exportUserLibrary() {
  const [bookmarks, notes, highlights, history, sheetUrl, giscusRepo, srs, studyLog, plans] =
    await Promise.all([
      db.bookmarks.toArray(),
      db.notes.toArray(),
      db.highlights.toArray(),
      db.history.toArray(),
      getSavedSheetUrl(),
      getSavedGiscusRepo(),
      db.srs.toArray(),
      db.studyLog.toArray(),
      db.plans.toArray()
    ]);

  return {
    app: 'ValmikiRamayanaEnterpriseArchive',
    version: 1,
    exportedAt: new Date().toISOString(),
    sheetUrl,
    giscusRepo,
    bookmarks,
    notes,
    highlights,
    history,
    srs,
    studyLog,
    plans
  };
}

export async function importUserLibrary(payload) {
  if (!payload || typeof payload !== 'object') throw new Error('Invalid JSON backup file.');
  let restored = 0;

  const tables = [
    ['bookmarks', db.bookmarks],
    ['notes', db.notes],
    ['history', db.history],
    ['srs', db.srs],
    ['studyLog', db.studyLog],
    ['plans', db.plans]
  ];

  for (const [field, table] of tables) {
    if (Array.isArray(payload[field]) && payload[field].length) {
      await table.bulkPut(payload[field]);
      restored += payload[field].length;
    }
  }

  if (Array.isArray(payload.highlights) && payload.highlights.length) {
    const cleaned = payload.highlights.map(({ id: _ignored, ...rest }) => rest);
    await db.highlights.bulkAdd(cleaned);
    restored += cleaned.length;
  }

  if (typeof payload.sheetUrl === 'string' && payload.sheetUrl.trim()) {
    await db.kv.put({ key: 'sheetUrl', value: payload.sheetUrl.trim() });
  }
  if (typeof payload.giscusRepo === 'string' && payload.giscusRepo.trim()) {
    await saveGiscusRepo(payload.giscusRepo);
  }

  return { restored };
}