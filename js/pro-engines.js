/**
 * pro-engines.js (Valmiki Ramayana Enterprise v1.0)
 * 12-Script Transliteration, Chhanda Meter Analyzer, Web Audio Tanpura Drone,
 * Ramayana Dharma Compass, 108-Character Faction Knowledge Graph,
 * Structured Parayana Plans (7-Day Sundara Kanda, 9-Day Navaha, Core Highlights),
 * SM-2 Flashcards, Sanskrit Dictionary, Wikipedia Bio, QR/LZ-String Share,
 * Obsidian ZIP & Anki CSV Exporters, On-Demand Translator & Auto-Discovering Gemini AI.
 */

import {
  getCachedTranslation,
  getPrimaryTranslation,
  getSrsCard,
  makeShlokaId,
  saveCachedTranslation,
  upsertSrsCard
} from './data-engine.js';

/* ==========================================================================
   1. 12-Script Live Transliteration Engine (Sanscript.js)
   ========================================================================== */
export function transliterateSanskrit(devanagariText = '', targetScript = 'devanagari') {
  const text = String(devanagariText || '');
  if (!text || !targetScript || targetScript === 'devanagari') return text;
  if (typeof window === 'undefined' || !window.Sanscript) return text;
  try {
    return window.Sanscript.t(text, 'devanagari', targetScript);
  } catch {
    return text;
  }
}

/* ==========================================================================
   2. Chhanda (Sanskrit Poetic Meter) Analyzer
   ========================================================================== */
const VOWEL_SHORT = /[अइउऋऌिुृॢ]/;
const VOWEL_LONG = /[आईऊॠएऐओऔाीूॄेैोौ]/;
const CONSONANT = /[\u0915-\u0939]/;

export function analyzeChhanda(devanagariSlok = '') {
  const cleaned = String(devanagariSlok || '')
    .replace(/\|\|[\d०-९.\-\s]+\|\|/g, '')
    .replace(/[|।॥\d०-९()\[\].,;:'"?!\-]/g, ' ')
    .trim();

  if (!cleaned) return { meter: '', syllables: 0, pattern: '' };

  const lines = cleaned.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const scanLine = (line) => {
    const chars = [...line.replace(/\s+/g, '')];
    const marks = [];
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const next = chars[i + 1] || '';
      const next2 = chars[i + 2] || '';

      if (ch === '्' || ch === 'ं' || ch === 'ः' || ch === 'ँ') continue;

      let isSyllable = false;
      let heavy = false;

      if (VOWEL_LONG.test(ch)) {
        isSyllable = true;
        heavy = true;
      } else if (VOWEL_SHORT.test(ch)) {
        isSyllable = true;
        heavy = false;
      } else if (CONSONANT.test(ch)) {
        if (next === '्') continue;
        if (VOWEL_LONG.test(next)) {
          isSyllable = true;
          heavy = true;
          i++;
        } else if (VOWEL_SHORT.test(next)) {
          isSyllable = true;
          heavy = false;
          i++;
        } else {
          isSyllable = true;
          heavy = false;
        }
      }

      if (isSyllable) {
        const after = chars[i + 1] || '';
        const after2 = chars[i + 2] || '';
        if (after === 'ं' || after === 'ः' || (CONSONANT.test(after) && after2 === '्')) {
          heavy = true;
        }
        marks.push(heavy ? 'S' : 'I');
      }
    }
    return marks.join('');
  };

  const patterns = lines.map(scanLine).filter(Boolean);
  const totalSyllables = patterns.reduce((sum, p) => sum + p.length, 0);

  let meter = 'Classical Shloka';
  if (totalSyllables >= 28 && totalSyllables <= 36) {
    meter = 'Anushtup (अनुष्टुप् · 8×4)';
  } else if (totalSyllables >= 40 && totalSyllables <= 47) {
    meter = 'Trishtup / Upajati (त्रिष्टुप् · 11×4)';
  } else if (totalSyllables >= 48 && totalSyllables <= 52) {
    meter = 'Jagati / Vamshastha (जगती · 12×4)';
  } else if (totalSyllables >= 53 && totalSyllables <= 60) {
    meter = 'Vasantatilaka (वसन्ततिलका · 14×4)';
  } else if (totalSyllables >= 68) {
    meter = 'Shardulavikridita / Sragdhara';
  }

  return {
    meter,
    syllables: totalSyllables,
    pattern: patterns.slice(0, 2).join('  ')
  };
}

/* ==========================================================================
   3. Web Audio API Meditative Tanpura Drone (Sa - Pa - Sa, 0 KB Audio)
   ========================================================================== */
class TanpuraDroneEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.oscs = [];
    this.isPlaying = false;
    this.baseFreq = 146.83; // D3
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    this.listeners.forEach((fn) => fn({ playing: this.isPlaying, freq: this.baseFreq }));
  }

  setPitch(freq) {
    this.baseFreq = Number(freq) || 146.83;
    if (this.isPlaying) {
      this.stop();
      this.start();
    }
  }

  start() {
    if (this.isPlaying) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 1.2);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 680;
    filter.connect(master);
    master.connect(ctx.destination);

    const ratios = [
      { mult: 0.5,   type: 'sine',     gain: 0.48, detune: 0 },
      { mult: 1.0,   type: 'triangle', gain: 0.32, detune: -3 },
      { mult: 1.0,   type: 'sine',     gain: 0.28, detune: 3 },
      { mult: 1.5,   type: 'triangle', gain: 0.22, detune: 1.5 },
      { mult: 2.0,   type: 'sine',     gain: 0.14, detune: -2 }
    ];

    const oscs = ratios.map((r) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = r.type;
      osc.frequency.value = this.baseFreq * r.mult;
      osc.detune.value = r.detune;
      g.gain.value = r.gain;
      osc.connect(g);
      g.connect(filter);
      osc.start();
      return osc;
    });

    this.ctx = ctx;
    this.masterGain = master;
    this.oscs = oscs;
    this.isPlaying = true;
    this.emit();
  }

  stop() {
    if (!this.isPlaying) return;
    try {
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.35);
      }
      setTimeout(() => {
        this.oscs.forEach((o) => { try { o.stop(); } catch { /* ignore */ } });
        this.oscs = [];
        if (this.ctx) { try { this.ctx.close(); } catch { /* ignore */ } }
        this.ctx = null;
      }, 380);
    } catch {
      // Ignore audio teardown errors
    }
    this.isPlaying = false;
    this.emit();
  }

  toggle() {
    if (this.isPlaying) this.stop();
    else this.start();
  }
}

export const tanpuraEngine = new TanpuraDroneEngine();

/* ==========================================================================
   4. Ramayana Dharma Compass (Curated Life-State & Philosophy Pathways)
   ========================================================================== */
export const RAMAYANA_COMPASS_TOPICS = [
  {
    id: 'dharma',
    title: 'Ideal Conduct & Rajadharma',
    hindi: 'आदर्श आचरण एवं राजधर्म',
    desc: 'Valmiki’s portrait of the ideal human being, righteous governance, and moral courage.',
    shlokas: ['1.1.1', '1.1.2', '1.1.12', '2.100.1', '2.109.10', '6.128.99']
  },
  {
    id: 'hanuman',
    title: 'Courage & Sundara Kanda',
    hindi: 'साहस, भक्ति एवं सुन्दरकाण्ड',
    desc: 'Hanuman’s leap across the ocean, unwavering focus, and inspiring strength in impossible odds.',
    shlokas: ['5.1.1', '5.1.8', '5.13.59', '5.15.20', '5.34.1', '5.38.1']
  },
  {
    id: 'duty',
    title: 'Truth, Promises & Brotherhood',
    hindi: 'सत्यनिष्ठा, वचनपालन एवं भ्रातृप्रेम',
    desc: 'Honoring one’s word without bitterness, filial devotion, and selfless brotherhood.',
    shlokas: ['2.18.36', '2.19.20', '2.21.40', '2.30.1', '2.105.17', '2.115.1']
  },
  {
    id: 'adversity',
    title: 'Steadfastness in Exile & Crisis',
    hindi: 'संकट और वनवास में धैर्य',
    desc: 'Staying composed through sudden loss, exile, and grief without abandoning Dharma.',
    shlokas: ['2.105.16', '3.9.1', '3.66.1', '4.7.1', '5.12.1', '6.5.1']
  },
  {
    id: 'sharanagati',
    title: 'Sharanagati (Refuge & Grace)',
    hindi: 'शरणागति एवं अभयदान',
    desc: 'Shri Rama’s eternal vow of protection to anyone who seeks refuge with sincerity.',
    shlokas: ['6.18.3', '6.18.33', '6.18.34', '5.21.1', '6.17.1', '6.115.1']
  },
  {
    id: 'wisdom',
    title: 'Friendship, Strategy & Victory',
    hindi: 'मैत्री, नीति एवं विजय',
    desc: 'True friendship, counsel, leadership under pressure, and the triumph of righteousness.',
    shlokas: ['4.5.1', '4.8.1', '4.29.1', '6.105.1', '6.128.1', '1.2.15']
  }
];

/* ==========================================================================
   5. Structured Parayana Reading Plans (Zero-Login Local Checklists)
   ========================================================================== */
export const READING_PLANS = [
  {
    id: 'sundara-7',
    title: '7-Day Sundara Kanda Parayana',
    desc: 'Complete all 68 Sargas of Sundara Kanda in one week — ideal for daily auspicious reading.',
    days: [
      { day: 1, title: 'Hanuman’s Leap & Arrival in Lanka (Sargas 1–10)',  kanda: 5, sarga: 1 },
      { day: 2, title: 'Search in Lanka & Ashoka Vatika (Sargas 11–20)',   kanda: 5, sarga: 11 },
      { day: 3, title: 'Ravana’s Threat & Sita’s Resolve (Sargas 21–30)',  kanda: 5, sarga: 21 },
      { day: 4, title: 'Rama-Katha & Ring of Recognition (Sargas 31–40)',  kanda: 5, sarga: 31 },
      { day: 5, title: 'Ashoka Vatika & Battle with Warriors (Sargas 41–50)', kanda: 5, sarga: 41 },
      { day: 6, title: 'Burning of Lanka & Return Leap (Sargas 51–60)',    kanda: 5, sarga: 51 },
      { day: 7, title: 'Madhuvana & Delivering Chudamani (Sargas 61–68)',  kanda: 5, sarga: 61 }
    ]
  },
  {
    id: 'navaha-9',
    title: '9-Day Traditional Navaha Parayana',
    desc: 'The classical 9-day journey spanning all 7 Kandas from Bala Kanda to Rama Pattabhisheka.',
    days: [
      { day: 1, title: 'Bala Kanda — Origins, Vishwamitra & Sita Swayamvara', kanda: 1, sarga: 1 },
      { day: 2, title: 'Ayodhya Kanda (Part I) — Exile & Departure',          kanda: 2, sarga: 1 },
      { day: 3, title: 'Ayodhya Kanda (Part II) — Chitrakoot & Paduka',       kanda: 2, sarga: 61 },
      { day: 4, title: 'Aranya Kanda — Dandaka Forest & Sita Harana',         kanda: 3, sarga: 1 },
      { day: 5, title: 'Kishkindha Kanda — Alliance with Sugriva & Hanuman',  kanda: 4, sarga: 1 },
      { day: 6, title: 'Sundara Kanda — Hanuman’s Leap & Discovery of Sita',  kanda: 5, sarga: 1 },
      { day: 7, title: 'Yuddha Kanda (Part I) — Setu Bandhana & Siege',       kanda: 6, sarga: 1 },
      { day: 8, title: 'Yuddha Kanda (Part II) — Victory & Pattabhisheka',    kanda: 6, sarga: 65 },
      { day: 9, title: 'Uttara Kanda — Reflections & Epilogue',               kanda: 7, sarga: 1 }
    ]
  },
  {
    id: 'core-7',
    title: '7-Day Core Valmiki Highlights',
    desc: 'One iconic Sarga per Kanda to grasp the heart of Maharshi Valmiki’s Adikavya.',
    days: [
      { day: 1, title: 'Samkshepa Ramayana (Bala Kanda, Sarga 1)',      kanda: 1, sarga: 1 },
      { day: 2, title: 'Kachchit Sarga — Rajadharma (Ayodhya, Sarga 100)', kanda: 2, sarga: 100 },
      { day: 3, title: 'Panchavati & Forest Life (Aranya, Sarga 15)',   kanda: 3, sarga: 15 },
      { day: 4, title: 'Meeting Hanuman & Sugriva (Kishkindha, Sarga 3)', kanda: 4, sarga: 3 },
      { day: 5, title: 'Hanuman’s Ocean Leap (Sundara, Sarga 1)',       kanda: 5, sarga: 1 },
      { day: 6, title: 'Vibhishana Sharanagati (Yuddha, Sarga 18)',     kanda: 6, sarga: 18 },
      { day: 7, title: 'Rama Pattabhisheka (Yuddha, Sarga 128)',        kanda: 6, sarga: 128 }
    ]
  }
];

/* ==========================================================================
   6. 108-Character Faction & Kingdom Graph Builder (Cytoscape.js)
   ========================================================================== */
export function buildCharacterGraphElements(characters = []) {
  const nodes = [
    { data: { id: 'f-rama',    label: 'Rama & Vanara\nAlliance', kind: 'faction', faction: 'rama' } },
    { data: { id: 'f-ravana',  label: 'Lanka &\nRavana',         kind: 'faction', faction: 'ravana' } },
    { data: { id: 'f-neutral', label: 'Sages, Royals\n& Neutral', kind: 'faction', faction: 'neutral' } }
  ];

  const edges = [
    { data: { id: 'fe-1', source: 'f-rama', target: 'f-ravana', kind: 'faction-edge' } },
    { data: { id: 'fe-2', source: 'f-rama', target: 'f-neutral', kind: 'faction-edge' } },
    { data: { id: 'fe-3', source: 'f-ravana', target: 'f-neutral', kind: 'faction-edge' } }
  ];

  // Prioritize recognizable figures + keep graph crisp (~42 nodes for fast mobile rendering)
  const featuredKeywords = /rama|sita|lakshmana|hanuman|bharata|shatrughna|dasharatha|kaushalya|kaikeyi|sumitra|vishwamitra|vasishtha|valmiki|sugriva|vali|angada|jambavan|jatayu|shabari|ravana|kumbhakarna|indrajit|meghnad|vibhishana|mandodari|surpanakha|maricha|triyambak|janaka|guha|nala|nila|lava|kusha|trijata/i;

  const prioritized = [
    ...characters.filter((c) => featuredKeywords.test(c.name)),
    ...characters.filter((c) => !featuredKeywords.test(c.name))
  ].slice(0, 42);

  for (const ch of prioritized) {
    const targetFaction =
      ch.faction === 'rama' ? 'f-rama' :
      ch.faction === 'ravana' ? 'f-ravana' : 'f-neutral';

    nodes.push({
      data: {
        id: ch.id,
        label: ch.name,
        kind: 'character',
        faction: ch.faction,
        charId: ch.id
      }
    });

    edges.push({
      data: {
        id: `e-${targetFaction}-${ch.id}`,
        source: targetFaction,
        target: ch.id,
        kind: 'member-edge'
      }
    });
  }

  return [...nodes, ...edges];
}

/* ==========================================================================
   7. SM-2 Spaced Repetition Algorithm (Anki Flashcards)
   ========================================================================== */
const DAY_MS = 86400000;

export async function enrollShlokaInSrs(kanda, sarga, shloka) {
  const existing = await getSrsCard(kanda, sarga, shloka);
  if (existing) return existing;

  const card = {
    id: makeShlokaId(kanda, sarga, shloka),
    kanda: Number(kanda),
    sarga: Number(sarga),
    shloka: Number(shloka),
    repetitions: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    dueAt: Date.now(),
    createdAt: Date.now(),
    lastReviewedAt: null
  };
  return upsertSrsCard(card);
}

export async function reviewSrsCard(kanda, sarga, shloka, quality) {
  const q = Math.max(0, Math.min(5, Number(quality)));
  const card = (await getSrsCard(kanda, sarga, shloka)) || (await enrollShlokaInSrs(kanda, sarga, shloka));

  let { repetitions, intervalDays, easeFactor } = card;
  if (q < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) intervalDays = 1;
    else if (repetitions === 1) intervalDays = 6;
    else intervalDays = Math.round(intervalDays * easeFactor);
    repetitions += 1;
  }

  easeFactor = Math.max(1.3, +(easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2));
  const now = Date.now();
  return upsertSrsCard({
    ...card,
    repetitions,
    intervalDays,
    easeFactor,
    lastReviewedAt: now,
    dueAt: now + intervalDays * DAY_MS
  });
}

/* ==========================================================================
   8. Sanskrit Dictionary Lookup (Core Ramayana Glossary + Cologne C-SALT API)
   ========================================================================== */
const CORE_RAMAYANA_LEXICON = {
  'राम':      'Rāma — the delighter of all, seventh avatara of Vishnu, son of Dasharatha, embodiment of Dharma.',
  'सीता':     'Sītā — furrow of the earth; daughter of King Janaka, consort of Shri Rama, embodiment of purity and fortitude.',
  'लक्ष्मण':   'Lakṣmaṇa — possessing auspicious marks; younger brother and devoted companion of Shri Rama.',
  'हनुमान्':   'Hanumān — son of Vayu, paragon of courage, intellect, humility, and selfless devotion (Bhakti).',
  'धर्म':     'Dharma — righteousness, cosmic order, moral duty, truth, and harmony that sustains the universe.',
  'सत्य':     'Satya — truth, sincerity, keeping one’s sacred word.',
  'तपः':      'Tapas — spiritual austerity, disciplined self-restraint, inner fire of contemplation.',
  'स्वाध्याय': 'Svādhyāya — daily study and recitation of sacred scriptures.',
  'मुनि':     'Muni — sage, seer, one given to deep silence and wisdom.',
  'नारद':     'Nārada — celestial sage who narrated the concise Ramayana to Maharshi Valmiki in Bala Kanda Sarga 1.',
  'वाल्मीकि': 'Vālmīki — the Adikavi (first poet) and composer of the 24,000-verse Shrimad Valmiki Ramayana.',
  'अयोध्या':  'Ayodhyā — "the unconquerable city", capital of the Ikshvaku dynasty on the banks of the Sarayu.',
  'लंका':     'Laṅkā — island fortress kingdom across the southern ocean ruled by Ravana and later Vibhishana.',
  'रावण':     'Rāvaṇa — ten-headed king of Lanka, scholar of the Vedas undone by arrogance and unrighteousness.',
  'शरण':     'Śaraṇa — refuge, shelter, surrender to the protector of Dharma.',
  'विजय':     'Vijaya — victory, triumph of righteousness over adharma.',
  'सुन्दर':   'Sundara — beautiful, noble, auspicious; name of the Fifth Kanda celebrating Hanuman’s heroic mission.'
};

export async function lookupSanskritWord(devanagariWord = '') {
  const clean = String(devanagariWord || '')
    .replace(/[|।॥\d०-९.,;:'"?!()\-—–]/g, '')
    .trim();

  if (!clean) return { word: '', iast: '', entries: [] };

  const iast = transliterateSanskrit(clean, 'iast');
  const slp1 = transliterateSanskrit(clean, 'slp1');
  const entries = [];

  for (const [stem, gloss] of Object.entries(CORE_RAMAYANA_LEXICON)) {
    if (clean === stem || clean.includes(stem)) {
      entries.push({ headword: stem, meaning: gloss, source: 'Core Ramayana Lexicon' });
    }
  }

  if (slp1) {
    try {
      const url = `https://sanskrit-lexicon.uni-koeln.de/scans/csl-apidev/getword.php?dict=mw&key=${encodeURIComponent(slp1)}&output=json`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const rawEntries = Array.isArray(data) ? data : (data?.entries || []);
        for (const item of rawEntries.slice(0, 4)) {
          const rawText = typeof item === 'string'
            ? item
            : (item?.text || item?.meaning || item?.body || JSON.stringify(item));
          const plain = String(rawText).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
          if (plain && plain.length > 3) {
            entries.push({ headword: iast || clean, meaning: plain.slice(0, 500), source: 'Monier-Williams Dictionary' });
          }
        }
      }
    } catch {
      // Offline or unavailable
    }
  }

  return { word: clean, iast, entries };
}

/* ==========================================================================
   9. Wikipedia Summary Bio Fetcher (Characters, Sages & Ancient Locations)
   ========================================================================== */
const wikiCache = new Map();

export async function fetchWikiSummary(topicTitle) {
  const clean = String(topicTitle || '').trim();
  if (!clean) throw new Error('No subject specified.');
  if (wikiCache.has(clean)) return wikiCache.get(clean);

  const slug = clean.replace(/\s+/g, '_');
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(slug)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Reference entry unavailable for ${clean}.`);
  const data = await res.json();

  const bio = {
    title: data.title || clean,
    description: data.description || '',
    extract: data.extract || 'Summary unavailable.',
    thumbnail: data.thumbnail?.source || '',
    url: data.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(slug)}`
  };
  wikiCache.set(clean, bio);
  return bio;
}

/* ==========================================================================
   10. Stateless Shareable Collections (LZ-String + QR Code SVG)
   ========================================================================== */
export function encodeSharedCollection(title, shlokaIds = []) {
  const payload = JSON.stringify({
    t: String(title || 'My Valmiki Ramayana Collection').slice(0, 60),
    v: shlokaIds.slice(0, 60)
  });
  const encoded = window.LZString
    ? window.LZString.compressToEncodedURIComponent(payload)
    : encodeURIComponent(btoa(unescape(encodeURIComponent(payload))));
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/explore?tab=shared&c=${encoded}`;
}

export function decodeSharedCollection(encoded) {
  if (!encoded) return null;
  try {
    const jsonStr = window.LZString
      ? window.LZString.decompressFromEncodedURIComponent(encoded)
      : decodeURIComponent(escape(atob(decodeURIComponent(encoded))));
    if (!jsonStr) return null;
    const parsed = JSON.parse(jsonStr);
    if (!Array.isArray(parsed?.v)) return null;
    return { title: parsed.t || 'Shared Ramayana Playlist', shlokas: parsed.v };
  } catch {
    return null;
  }
}

export function generateQrSvgMarkup(url) {
  if (typeof window.qrcode !== 'function') return '';
  try {
    const qr = window.qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    return qr.createSvgTag({ scalable: true, margin: 2 });
  } catch {
    return '';
  }
}

/* ==========================================================================
   11. Academic Exporters (Obsidian Markdown ZIP & Anki Flashcard CSV)
   ========================================================================== */
function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportObsidianMarkdownZip(shlokas = [], notesMap = new Map()) {
  if (!window.JSZip) throw new Error('ZIP export library unavailable offline.');
  const zip = new window.JSZip();
  const folder = zip.folder('Valmiki-Ramayana-Vault');

  for (const v of shlokas) {
    const trans = getPrimaryTranslation(v);
    const note = notesMap.get(v.id)?.content || '';
    const md = [
      '---',
      `id: VR-${v.kanda}-${v.sarga}-${v.shloka}`,
      `kanda: ${v.kanda}`,
      `sarga: ${v.sarga}`,
      `shloka: ${v.shloka}`,
      'tags: [ramayana, valmiki, scripture]',
      '---',
      '',
      `# Valmiki Ramayana ${v.kanda}.${v.sarga}.${v.shloka}`,
      '',
      '## Sanskrit',
      `> ${String(v.slok || '').replace(/\n/g, '\n> ')}`,
      '',
      v.transliteration ? `## Transliteration\n*${v.transliteration}*\n` : '',
      '## Translation & Explanation',
      trans.text,
      '',
      v.wordMeanings ? `## Word-by-Word\n${v.wordMeanings}\n` : '',
      note ? `## Personal Study Notes\n${note}\n` : ''
    ].filter(Boolean).join('\n');

    folder.file(`VR-${v.kanda}-${String(v.sarga).padStart(3, '0')}-${String(v.shloka).padStart(3, '0')}.md`, md);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(blob, `valmiki-ramayana-obsidian-${new Date().toISOString().slice(0, 10)}.zip`);
}

export function exportAnkiFlashcardsCsv(shlokas = []) {
  const esc = (s) => `"${String(s || '').replace(/"/g, '""').replace(/\r?\n/g, '<br>')}"`;
  const lines = ['Front,Back,Tags'];
  for (const v of shlokas) {
    const trans = getPrimaryTranslation(v);
    const front = `VR ${v.kanda}.${v.sarga}.${v.shloka}<br><br>${v.slok}`;
    const back = `${trans.text}${v.transliteration ? `<br><br><i>${v.transliteration}</i>` : ''}`;
    lines.push(`${esc(front)},${esc(back)},${esc(`ramayana kanda-${v.kanda} sarga-${v.sarga}`)}`);
  }
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `valmiki-ramayana-anki-${new Date().toISOString().slice(0, 10)}.csv`);
}

/* ==========================================================================
   12. On-Demand Extra Language Translator (Cached Permanently in IndexedDB)
   ========================================================================== */
export const TARGET_LANGUAGES = [
  { code: 'hi', label: 'Hindi (हिन्दी)' },
  { code: 'gu', label: 'Gujarati (ગુજરાતી)' },
  { code: 'mr', label: 'Marathi (मराठी)' },
  { code: 'ta', label: 'Tamil (தமிழ்)' },
  { code: 'te', label: 'Telugu (తెలుగు)' },
  { code: 'kn', label: 'Kannada (ಕನ್ನಡ)' },
  { code: 'ml', label: 'Malayalam (മലയാളം)' },
  { code: 'bn', label: 'Bengali (বাংলা)' },
  { code: 'pa', label: 'Punjabi (ਪੰਜਾਬੀ)' },
  { code: 'es', label: 'Spanish (Español)' },
  { code: 'fr', label: 'French (Français)' },
  { code: 'de', label: 'German (Deutsch)' },
  { code: 'ja', label: 'Japanese (日本語)' },
  { code: 'ru', label: 'Russian (Русский)' }
];

export async function translateShlokaOnDemand(shlokaObj, targetLang) {
  const cached = await getCachedTranslation(`ondemand-${shlokaObj.id}`, targetLang);
  if (cached?.text && !/MYMEMORY WARNING/i.test(cached.text)) {
    return { text: cached.text, fromCache: true };
  }

  const trans = getPrimaryTranslation(shlokaObj);
  const sourceLang = trans.lang === 'hi' ? 'hi' : 'en';
  if (sourceLang === targetLang) {
    return { text: trans.text, fromCache: true };
  }

  const snippet = trans.text.slice(0, 480);
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(snippet)}&langpair=${sourceLang}|${targetLang}&de=archive@thegopal.com`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Translation service returned HTTP ${res.status}`);
  const data = await res.json();
  const translated = data?.responseData?.translatedText?.trim();
  if (!translated || /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(translated)) {
    throw new Error('Translation temporarily reached daily limit. Try again later.');
  }

  await saveCachedTranslation(`ondemand-${shlokaObj.id}`, targetLang, translated);
  return { text: translated, fromCache: false };
}

/* ==========================================================================
   13. Optional BYOK Grounded Ramayana AI Scholar (Auto-Discovering Models)
   ========================================================================== */
const GEMINI_FREE_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.1-flash-lite'
];

async function discoverActiveGeminiModel(apiKey) {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const models = (data?.models || []).filter(
      (m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent')
    );
    const preferred =
      models.find((m) => /hydrogen|flash-lite|flash/i.test(m.name) && !/2\.5|2\.0|1\.5|image|tts|live|audio/i.test(m.name)) ||
      models.find((m) => /gemini/i.test(m.name) && !/image|tts|live|audio/i.test(m.name));
    return preferred ? preferred.name.replace(/^models\//, '') : null;
  } catch {
    return null;
  }
}

export async function askRamayanaScholar(shlokaObj, kandaName, question, apiKey) {
  if (!apiKey) {
    throw new Error('Add your free Gemini API key in Settings -> Advanced Settings.');
  }
  if (!question || !question.trim()) {
    throw new Error('Please enter a question about this shloka.');
  }

  const systemPrompt = [
    `You are a grounded Sanskrit & Valmiki Ramayana scholar answering strictly from Valmiki Ramayana ${kandaName} (${shlokaObj.kanda}.${shlokaObj.sarga}.${shlokaObj.shloka}) and the primary text provided below.`,
    'Be concise, accurate, structured in clean Markdown, and respond in the same language as the user question (Hindi, Gujarati, English, etc.).',
    `Sanskrit:\n${shlokaObj.slok}`,
    shlokaObj.transliteration ? `IAST:\n${shlokaObj.transliteration}` : '',
    shlokaObj.wordMeanings ? `Word Meanings:\n${shlokaObj.wordMeanings.slice(0, 1200)}` : '',
    shlokaObj.explanation ? `Explanation:\n${shlokaObj.explanation.slice(0, 2000)}` : '',
    shlokaObj.comments ? `Sarga Notes:\n${shlokaObj.comments.slice(0, 1200)}` : ''
  ].filter(Boolean).join('\n\n');

  const body = JSON.stringify({
    contents: [
      { role: 'user', parts: [{ text: `${systemPrompt}\n\nUser Question: ${question.trim()}` }] }
    ]
  });

  const candidates = [...GEMINI_FREE_MODELS];
  let lastError = 'No compatible AI model responded.';

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body
    });

    if (res.ok) {
      const data = await res.json();
      const answer = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('\n').trim();
      if (answer) return answer;
      lastError = `Empty response from ${model}.`;
      continue;
    }

    const errText = await res.text().catch(() => '');
    lastError = `API error (${res.status} on ${model}): ${errText.slice(0, 180) || 'Verify your API key.'}`;

    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new Error(lastError);
    }

    if (i === candidates.length - 1 && res.status === 404) {
      const discovered = await discoverActiveGeminiModel(apiKey);
      if (discovered && !candidates.includes(discovered)) {
        candidates.push(discovered);
      }
    }
  }

  throw new Error(lastError);
}