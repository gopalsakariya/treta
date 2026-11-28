/**
 * views-pro.js (Valmiki Ramayana Enterprise v1.0)
 * Renders Ramayana Pro Study Hub (#/explore?tab=...):
 *  - Dharma Compass (Curated Life-State Pathways)
 *  - 108-Character Encyclopedia (Searchable + Faction Filters + Details/Wiki Bio)
 *  - Interactive Character Faction Graph (Cytoscape.js)
 *  - 3-Level Kanthastha Shloka Memorizer (Kanda -> Sarga -> Shloka + Blur Trainer)
 *  - SM-2 Spaced Repetition Flashcards (Anki Algorithm + Milestone Confetti)
 *  - Structured Parayana Plans (7-Day Sundara, 9-Day Navaha, Core Highlights + Certificate PNG)
 *  - Shared Playlist Viewer (Stateless LZ-String Collections)
 */

import {
  getBookmarks,
  getCatalogIndex,
  getCharacters,
  getDueSrsCards,
  getPlanProgress,
  getPrimaryTranslation,
  getShloka,
  getSrsCards,
  parseShlokaId,
  toggleBookmark,
  togglePlanDay
} from './data-engine.js';

import {
  audioEngine,
  escapeHtml,
  truncateText
} from './features-engine.js';

import {
  RAMAYANA_COMPASS_TOPICS,
  READING_PLANS,
  buildCharacterGraphElements,
  decodeSharedCollection,
  encodeSharedCollection,
  enrollShlokaInSrs,
  reviewSrsCard,
  tanpuraEngine,
  transliterateSanskrit
} from './pro-engines.js';

import {
  getActiveLang,
  getLocalizedKandaName,
  observeAutoTranslations,
  t,
  translateContent
} from './i18n.js';

import {
  celebrateMilestone,
  downloadCompletionCertificate,
  triggerHaptic
} from './v3-native.js';

export async function renderExploreHubView(container, queryParams, ctx) {
  const initialTab = queryParams.get('tab') || (queryParams.get('c') ? 'shared' : 'compass');
  let activeTab = initialTab;
  let activeCleanup = null;

  container.innerHTML = `
    <div class="container">
      <div class="section-head">
        <div>
          <h2>${escapeHtml(t('proHubHeading'))}</h2>
          <p>${escapeHtml(t('proHubSub'))}</p>
        </div>
      </div>

      <div class="toolbar-bar">
        <div class="chip-group" id="pro-hub-tabs">
          <button type="button" class="chip ${activeTab === 'compass' ? 'active' : ''}" data-hub-tab="compass">
            <i data-lucide="compass" style="width:14px;height:14px;"></i>
            <span>${escapeHtml(t('tabCompass'))}</span>
          </button>
          <button type="button" class="chip ${activeTab === 'characters' ? 'active' : ''}" data-hub-tab="characters">
            <i data-lucide="users" style="width:14px;height:14px;"></i>
            <span>${escapeHtml(t('tabCharacters'))}</span>
          </button>
          <button type="button" class="chip ${activeTab === 'graph' ? 'active' : ''}" data-hub-tab="graph">
            <i data-lucide="network" style="width:14px;height:14px;"></i>
            <span>${escapeHtml(t('tabGraph'))}</span>
          </button>
          <button type="button" class="chip ${activeTab === 'memorizer' ? 'active' : ''}" data-hub-tab="memorizer">
            <i data-lucide="brain" style="width:14px;height:14px;"></i>
            <span>${escapeHtml(t('tabMemorizer'))}</span>
          </button>
          <button type="button" class="chip ${activeTab === 'flashcards' ? 'active' : ''}" data-hub-tab="flashcards">
            <i data-lucide="layers" style="width:14px;height:14px;"></i>
            <span>${escapeHtml(t('tabFlashcards'))}</span>
          </button>
          <button type="button" class="chip ${activeTab === 'plans' ? 'active' : ''}" data-hub-tab="plans">
            <i data-lucide="calendar-check" style="width:14px;height:14px;"></i>
            <span>${escapeHtml(t('tabPlans'))}</span>
          </button>
          ${
            queryParams.get('c')
              ? `<button type="button" class="chip ${activeTab === 'shared' ? 'active' : ''}" data-hub-tab="shared">
                   <i data-lucide="share-2" style="width:14px;height:14px;"></i>
                   <span>${escapeHtml(t('tabShared'))}</span>
                 </button>`
              : ''
          }
        </div>
      </div>

      <div id="pro-hub-outlet"></div>
    </div>
  `;

  const outlet = container.querySelector('#pro-hub-outlet');

  async function mountTab(tabName) {
    if (typeof activeCleanup === 'function') {
      try { activeCleanup(); } catch { /* ignore */ }
      activeCleanup = null;
    }

    activeTab = tabName;
    container.querySelectorAll('#pro-hub-tabs .chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.hubTab === tabName);
    });
    ctx.setActiveNav?.(tabName === 'characters' ? 'characters' : 'explore');

    if (tabName === 'compass') {
      activeCleanup = await mountCompassTab(outlet, queryParams.get('topic') || RAMAYANA_COMPASS_TOPICS[0].id, ctx);
    } else if (tabName === 'characters') {
      activeCleanup = await mountCharactersTab(outlet, queryParams.get('q') || '', ctx);
    } else if (tabName === 'graph') {
      activeCleanup = await mountGraphTab(outlet, ctx);
    } else if (tabName === 'memorizer') {
      activeCleanup = await mountMemorizerTab(outlet, queryParams.get('v') || '5.1.1', ctx);
    } else if (tabName === 'flashcards') {
      activeCleanup = await mountFlashcardsTab(outlet, ctx);
    } else if (tabName === 'plans') {
      activeCleanup = await mountPlansTab(outlet, ctx);
    } else if (tabName === 'shared') {
      activeCleanup = await mountSharedTab(outlet, queryParams.get('c') || '', ctx);
    }

    ctx.refreshIcons();
  }

  container.querySelector('#pro-hub-tabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-hub-tab]');
    if (!btn) return;
    triggerHaptic(8);
    mountTab(btn.dataset.hubTab);
  });

  await mountTab(activeTab);

  return () => {
    if (typeof activeCleanup === 'function') activeCleanup();
    audioEngine.stop();
  };
}

/* ==========================================================================
   Tab 1: Ramayana Dharma Compass (Curated Life-State Pathways)
   ========================================================================== */
async function mountCompassTab(outlet, initialTopicId, ctx) {
  const activeLang = getActiveLang();
  const autoTrans = ctx.prefs.autoTranslate !== false;
  let selectedId = RAMAYANA_COMPASS_TOPICS.some((topic) => topic.id === initialTopicId)
    ? initialTopicId
    : RAMAYANA_COMPASS_TOPICS[0].id;
  let disconnectVerses = () => {};

  outlet.innerHTML = `
    <div class="compass-grid" id="compass-topic-grid" style="margin-bottom:1.35rem;">
      ${RAMAYANA_COMPASS_TOPICS.map((topic) => {
        const titleSrc = activeLang === 'hi' ? topic.hindi : topic.title;
        const titleLang = activeLang === 'hi' ? 'hi' : 'en';
        const titleNeedsTrans = autoTrans && titleLang !== activeLang;
        const descNeedsTrans = autoTrans && activeLang !== 'en';
        return `
          <button type="button" class="compass-card ${topic.id === selectedId ? 'active' : ''}" data-topic-id="${topic.id}">
            <div class="pref-row-between">
              <span class="badge badge-accent">${topic.shlokas.length} ${escapeHtml(t('shlokasLabel'))}</span>
              <i data-lucide="arrow-up-right" style="width:16px;height:16px;color:var(--text-muted);"></i>
            </div>
            <strong
              style="font-size:1rem;"
              ${titleNeedsTrans ? `data-auto-translate="1" data-src-lang="${titleLang}" data-cache-key="rcompass-t-${topic.id}" data-orig-text="${escapeHtml(titleSrc)}"` : ''}
            >${escapeHtml(titleSrc)}</strong>
            <p
              class="pref-help"
              ${descNeedsTrans ? `data-auto-translate="1" data-src-lang="en" data-cache-key="rcompass-d-${topic.id}" data-orig-text="${escapeHtml(topic.desc)}"` : ''}
            >${escapeHtml(topic.desc)}</p>
          </button>
        `;
      }).join('')}
    </div>

    <div class="section-head" id="compass-active-head"></div>
    <div class="verse-list" id="compass-verse-list"></div>
  `;

  const gridObserverStop = observeAutoTranslations(outlet.querySelector('#compass-topic-grid'), activeLang, autoTrans);
  const headEl = outlet.querySelector('#compass-active-head');
  const listEl = outlet.querySelector('#compass-verse-list');

  async function loadTopic(topicId) {
    disconnectVerses();
    selectedId = topicId;
    const topic = RAMAYANA_COMPASS_TOPICS.find((item) => item.id === topicId) || RAMAYANA_COMPASS_TOPICS[0];

    outlet.querySelectorAll('.compass-card').forEach((card) => {
      card.classList.toggle('active', card.dataset.topicId === topic.id);
    });

    const titleSrc = activeLang === 'hi' ? topic.hindi : topic.title;
    const titleLang = activeLang === 'hi' ? 'hi' : 'en';

    headEl.innerHTML = `
      <div>
        <h2 ${autoTrans && titleLang !== activeLang ? `data-auto-translate="1" data-src-lang="${titleLang}" data-cache-key="rcompass-t-${topic.id}" data-orig-text="${escapeHtml(titleSrc)}"` : ''}>${escapeHtml(titleSrc)}</h2>
        <p ${autoTrans && activeLang !== 'en' ? `data-auto-translate="1" data-src-lang="en" data-cache-key="rcompass-d-${topic.id}" data-orig-text="${escapeHtml(topic.desc)}"` : ''}>${escapeHtml(topic.desc)}</p>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" id="compass-share-btn">
        <i data-lucide="qr-code"></i>
        <span>${escapeHtml(t('btnShareQr'))}</span>
      </button>
    `;

    headEl.querySelector('#compass-share-btn')?.addEventListener('click', () => {
      const url = encodeSharedCollection(titleSrc, topic.shlokas);
      ctx.openQrShare(titleSrc, url);
    });

    listEl.innerHTML = `<div class="skeleton-card" style="grid-column:1/-1;height:150px;"></div>`;

    const fetched = await Promise.all(
      topic.shlokas.map(async (ref) => {
        const parsed = parseShlokaId(ref);
        if (!parsed) return null;
        try {
          return await getShloka(parsed.kanda, parsed.sarga, parsed.shloka);
        } catch {
          return null;
        }
      })
    );

    const valid = fetched.filter(Boolean);
    if (!valid.length) {
      listEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><h3>Offline</h3><p>${escapeHtml(t('prefVaultHelp'))}</p></div>`;
      return;
    }

    listEl.innerHTML = valid
      .map((v) => {
        const trans = getPrimaryTranslation(v);
        const slok = transliterateSanskrit(v.slok, ctx.prefs.script);
        const snippet = truncateText(trans.text, 240);
        const needsTrans = autoTrans && trans.lang !== activeLang;
        return `
          <article class="verse-card">
            <div class="verse-card-head">
              <a href="#/slok/${v.kanda}/${v.sarga}/${v.shloka}" class="verse-ref">VR ${v.kanda}.${v.sarga}.${v.shloka}</a>
              <span class="badge">${escapeHtml(t('kandaLabel'))} ${v.kanda} · ${escapeHtml(t('sargaLabel'))} ${v.sarga}</span>
            </div>
            <p class="sanskrit-text">${escapeHtml(slok)}</p>
            <p
              class="translation-text"
              ${needsTrans ? `data-auto-translate="1" data-src-lang="${escapeHtml(trans.lang)}" data-cache-key="scard-${v.id}" data-orig-text="${escapeHtml(snippet)}"` : ''}
            >${escapeHtml(snippet)}</p>
            <div class="verse-card-actions">
              <a href="#/sarga/${v.kanda}/${v.sarga}" class="pref-help">Sarga ${v.sarga}</a>
              <div class="btn-row" style="gap:0.4rem;">
                <a href="#/explore?tab=memorizer&v=${v.kanda}.${v.sarga}.${v.shloka}" class="btn btn-ghost btn-sm">${escapeHtml(t('btnMemorize'))}</a>
                <a href="#/slok/${v.kanda}/${v.sarga}/${v.shloka}" class="btn btn-primary btn-sm">${escapeHtml(t('btnStudyArrow'))}</a>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    const stopHead = observeAutoTranslations(headEl, activeLang, autoTrans);
    const stopList = observeAutoTranslations(listEl, activeLang, autoTrans);
    disconnectVerses = () => { stopHead(); stopList(); };
    ctx.refreshIcons();
  }

  outlet.querySelector('#compass-topic-grid')?.addEventListener('click', (e) => {
    const card = e.target.closest('[data-topic-id]');
    if (card) { triggerHaptic(8); loadTopic(card.dataset.topicId); }
  });

  await loadTopic(selectedId);
  return () => { gridObserverStop(); disconnectVerses(); };
}

/* ==========================================================================
   Tab 2: 108-Character Encyclopedia (Searchable + Faction Filters)
   ========================================================================== */
async function mountCharactersTab(outlet, initialQuery, ctx) {
  const characters = await getCharacters();
  let searchQ = initialQuery || '';
  let factionFilter = 'all';

  if (!characters.length) {
    outlet.innerHTML = `
      <div class="empty-state">
        <i data-lucide="users"></i>
        <h3>Character Dataset Unavailable</h3>
        <p>Ensure <code>data/characters.json</code> is present in your repository.</p>
      </div>
    `;
    return null;
  }

  const ramaCount = characters.filter((c) => c.faction === 'rama').length;
  const ravanaCount = characters.filter((c) => c.faction === 'ravana').length;
  const neutralCount = characters.filter((c) => c.faction === 'neutral').length;

  outlet.innerHTML = `
    <div class="toolbar-bar">
      <input
        type="search"
        id="char-search-input"
        class="text-input"
        style="max-width:380px;"
        value="${escapeHtml(searchQ)}"
        placeholder="${escapeHtml(t('charSearchPlaceholder'))}"
      >
      <div class="chip-group" id="char-faction-chips">
        <button type="button" class="chip active" data-faction="all">${escapeHtml(t('allLabel'))} (${characters.length})</button>
        <button type="button" class="chip" data-faction="rama">${escapeHtml(t('factionRamaLabel'))} (${ramaCount})</button>
        <button type="button" class="chip" data-faction="ravana">${escapeHtml(t('factionRavanaLabel'))} (${ravanaCount})</button>
        <button type="button" class="chip" data-faction="neutral">${escapeHtml(t('factionNeutralLabel'))} (${neutralCount})</button>
      </div>
    </div>

    <div class="character-grid" id="char-grid"></div>
  `;

  const gridEl = outlet.querySelector('#char-grid');

  let stopCharObs = () => {};
  function renderCards() {
    stopCharObs();
    const q = searchQ.trim().toLowerCase();
    const filtered = characters.filter((c) => {
      if (factionFilter !== 'all' && c.faction !== factionFilter) return false;
      if (!q) return true;
      return `${c.name} ${c.sanskrit} ${c.title} ${c.kingdom} ${c.father} ${c.weapons} ${c.powers} ${c.events}`.toLowerCase().includes(q);
    });

    if (!filtered.length) {
      gridEl.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <h3>${escapeHtml(t('noMatchesTitle'))}</h3>
          <p>Try another character name, kingdom, or weapon.</p>
        </div>
      `;
      return;
    }

    gridEl.innerHTML = filtered
      .map((c) => {
        const factionClass =
          c.faction === 'rama' ? 'faction-rama' :
          c.faction === 'ravana' ? 'faction-ravana' : 'faction-neutral';
        const factionLabel =
          c.faction === 'rama' ? t('factionRamaShort') :
          c.faction === 'ravana' ? t('factionRavanaShort') : t('factionNeutralShort');

        return `
          <article class="character-card">
            <div class="pref-row-between" style="gap:0.5rem;">
              <div>
                <strong style="font-size:1.02rem;color:var(--text-primary);">${escapeHtml(c.name)}</strong>
                ${c.sanskrit ? `<div style="font-family:var(--font-sanskrit);color:var(--accent-hover);font-size:0.9rem;">${escapeHtml(c.sanskrit)}</div>` : ''}
              </div>
              <span class="badge ${factionClass}">${factionLabel}</span>
            </div>

            ${c.title ? `<p class="pref-help" style="color:var(--text-secondary);font-weight:500;" ${ctx.prefs.autoTranslate !== false && getActiveLang() !== 'en' ? `data-auto-translate="1" data-src-lang="en" data-cache-key="ctitle-${c.id}" data-orig-text="${escapeHtml(truncateText(c.title, 90))}"` : ''}>${escapeHtml(truncateText(c.title, 90))}</p>` : ''}

            <div class="pref-help" style="font-size:0.8rem;line-height:1.55;">
              ${c.kingdom ? `<div><strong>${escapeHtml(t('kingdomOriginLabel'))}:</strong> <span ${ctx.prefs.autoTranslate !== false && getActiveLang() !== 'en' ? `data-auto-translate="1" data-src-lang="en" data-cache-key="cking-${c.id}" data-orig-text="${escapeHtml(truncateText(c.kingdom, 70))}"` : ''}>${escapeHtml(truncateText(c.kingdom, 70))}</span></div>` : ''}
              ${c.weapons ? `<div><strong>${escapeHtml(t('weaponsAstrasLabel'))}:</strong> <span ${ctx.prefs.autoTranslate !== false && getActiveLang() !== 'en' ? `data-auto-translate="1" data-src-lang="en" data-cache-key="cwep-${c.id}" data-orig-text="${escapeHtml(truncateText(c.weapons, 75))}"` : ''}>${escapeHtml(truncateText(c.weapons, 75))}</span></div>` : ''}
              ${c.events ? `<div style="margin-top:0.25rem;" ${ctx.prefs.autoTranslate !== false && getActiveLang() !== 'en' ? `data-auto-translate="1" data-src-lang="en" data-cache-key="cevt-${c.id}" data-orig-text="${escapeHtml(truncateText(c.events, 125))}"` : ''}>${escapeHtml(truncateText(c.events, 125))}</div>` : ''}
            </div>

            <div class="pref-row-between" style="margin-top:auto;padding-top:0.55rem;border-top:1px solid var(--border-subtle);">
              <a href="#/search?q=${encodeURIComponent(c.name)}" class="wiki-link-btn">${escapeHtml(t('findInShlokas'))}</a>
              <button type="button" class="btn btn-secondary btn-sm" data-char-detail="${escapeHtml(c.id)}">${escapeHtml(t('detailsBio'))}</button>
            </div>
          </article>
        `;
      })
      .join('');
    stopCharObs = observeAutoTranslations(gridEl, getActiveLang(), ctx.prefs.autoTranslate !== false);
  }

  renderCards();

  outlet.querySelector('#char-search-input')?.addEventListener('input', (e) => {
    searchQ = e.target.value;
    renderCards();
  });

  outlet.querySelector('#char-faction-chips')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-faction]');
    if (!btn) return;
    triggerHaptic(8);
    factionFilter = btn.dataset.faction;
    outlet.querySelectorAll('#char-faction-chips .chip').forEach((c) => c.classList.toggle('active', c === btn));
    renderCards();
  });

  gridEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-char-detail]');
    if (!btn) return;
    const ch = characters.find((item) => item.id === btn.dataset.charDetail);
    if (ch) ctx.openCharacterDetails(ch);
  });

  return () => stopCharObs();
}

/* ==========================================================================
   Tab 3: Interactive Character Faction Graph (Cytoscape.js)
   ========================================================================== */
async function mountGraphTab(outlet, ctx) {
  const characters = await getCharacters();

  outlet.innerHTML = `
    <section class="panel-card">
      <div class="pref-row-between" style="flex-wrap:wrap;gap:0.6rem;margin-bottom:0.85rem;">
        <div>
          <h3>${escapeHtml(t('tabGraph'))}</h3>
          <p class="pref-help">${escapeHtml(t('graphHelp'))}</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" id="graph-fit-btn">
          <i data-lucide="maximize"></i>
          <span>${escapeHtml(t('resetView'))}</span>
        </button>
      </div>

      <div id="cy-graph" class="graph-canvas"></div>
      <div id="graph-inspector" style="margin-top:0.9rem;"></div>
    </section>
  `;

  if (typeof window.cytoscape !== 'function' || !characters.length) {
    outlet.querySelector('#cy-graph').innerHTML = `
      <div class="empty-state" style="height:100%;display:grid;place-items:center;">
        <div><h3>Graph Unavailable Offline</h3><p>Connect once to load the interactive graph visualizer.</p></div>
      </div>
    `;
    return null;
  }

  const styles = getComputedStyle(document.documentElement);
  const accent = styles.getPropertyValue('--accent').trim() || '#f59e0b';
  const secondary = styles.getPropertyValue('--secondary-accent').trim() || '#38bdf8';
  const surface = styles.getPropertyValue('--bg-elevated').trim() || '#121218';
  const textPrimary = styles.getPropertyValue('--text-primary').trim() || '#f5f5f7';
  const borderStrong = styles.getPropertyValue('--border-strong').trim() || '#2e2e3d';

  const cy = window.cytoscape({
    container: outlet.querySelector('#cy-graph'),
    elements: buildCharacterGraphElements(characters),
    style: [
      {
        selector: 'node[kind="faction"]',
        style: {
          'background-color': accent,
          'color': '#000000',
          'label': 'data(label)',
          'text-wrap': 'wrap',
          'text-valign': 'center',
          'text-halign': 'center',
          'font-size': 11,
          'font-weight': 700,
          'width': 114,
          'height': 58,
          'shape': 'round-rectangle',
          'border-width': 2,
          'border-color': textPrimary
        }
      },
      {
        selector: 'node[faction="ravana"][kind="faction"]',
        style: { 'background-color': '#ef4444', 'color': '#ffffff' }
      },
      {
        selector: 'node[faction="neutral"][kind="faction"]',
        style: { 'background-color': secondary, 'color': '#000000' }
      },
      {
        selector: 'node[kind="character"]',
        style: {
          'background-color': surface,
          'color': accent,
          'label': 'data(label)',
          'text-valign': 'center',
          'text-halign': 'center',
          'font-size': 9.5,
          'font-weight': 600,
          'width': 76,
          'height': 30,
          'shape': 'round-rectangle',
          'border-width': 1.5,
          'border-color': accent
        }
      },
      {
        selector: 'node[faction="ravana"][kind="character"]',
        style: { 'color': '#f87171', 'border-color': '#ef4444' }
      },
      {
        selector: 'node[faction="neutral"][kind="character"]',
        style: { 'color': secondary, 'border-color': secondary }
      },
      {
        selector: 'edge',
        style: { 'width': 1.4, 'line-color': borderStrong, 'curve-style': 'bezier', 'opacity': 0.7 }
      },
      {
        selector: 'edge[kind="faction-edge"]',
        style: { 'width': 2, 'line-style': 'dashed', 'line-color': accent, 'opacity': 0.45 }
      }
    ],
    layout: { name: 'cose', animate: true, padding: 28, nodeRepulsion: 10000, idealEdgeLength: 95 }
  });

  const inspector = outlet.querySelector('#graph-inspector');

  cy.on('tap', 'node', (evt) => {
    const data = evt.target.data();
    triggerHaptic(8);
    if (data.kind === 'character' && data.charId) {
      const ch = characters.find((c) => c.id === data.charId);
      if (ch) ctx.openCharacterDetails(ch);
    } else if (data.kind === 'faction') {
      const neighbors = evt.target.neighborhood('node[kind="character"]');
      const chips = neighbors
        .map((n) => `<button type="button" class="chip active" data-graph-char="${escapeHtml(n.data('charId'))}">${escapeHtml(n.data('label'))}</button>`)
        .join('');
      inspector.innerHTML = `
        <div class="vault-box">
          <strong>${escapeHtml(data.label.replace('\n', ' '))} (${neighbors.length} featured)</strong>
          <div class="chip-group" style="margin-top:0.6rem;">${chips}</div>
        </div>
      `;
    }
  });

  inspector.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-graph-char]');
    if (!btn) return;
    const ch = characters.find((c) => c.id === btn.dataset.graphChar);
    if (ch) ctx.openCharacterDetails(ch);
  });

  outlet.querySelector('#graph-fit-btn')?.addEventListener('click', () => cy.fit(undefined, 28));
  return () => cy.destroy();
}

/* ==========================================================================
   Tab 4: 3-Level Kanthastha Shloka Memorizer (Kanda -> Sarga -> Shloka)
   ========================================================================== */
async function mountMemorizerTab(outlet, initialVerseRef, ctx) {
  const activeLang = getActiveLang();
  const autoTrans = ctx.prefs.autoTranslate !== false;
  const catalog = await getCatalogIndex();
  const kandas = catalog.kandas || [];

  const parsedInit = parseShlokaId(initialVerseRef) || { kanda: 5, sarga: 1, shloka: 1 };
  let k = parsedInit.kanda;
  let s = parsedInit.sarga;
  let v = parsedInit.shloka;
  let maskLevel = 25;
  let currentShlokaObj = null;
  let localizedMeaning = '';

  outlet.innerHTML = `
    <section class="panel-card">
      <div class="compare-controls" style="margin-bottom:1rem;">
        <div>
          <label class="pref-label">${escapeHtml(t('kandaLabel'))}</label>
          <select id="memo-k" class="select-input" style="margin-top:0.35rem;">
            ${kandas.map((kObj) => `<option value="${kObj.kanda}" ${Number(kObj.kanda) === k ? 'selected' : ''}>${kObj.kanda}. ${escapeHtml(getLocalizedKandaName(kObj.kanda, kObj))}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="pref-label">${escapeHtml(t('sargaLabel'))}</label>
          <select id="memo-s" class="select-input" style="margin-top:0.35rem;"></select>
        </div>
        <div>
          <label class="pref-label">${escapeHtml(t('shlokaLabel'))}</label>
          <select id="memo-v" class="select-input" style="margin-top:0.35rem;"></select>
        </div>
        <div>
          <label class="pref-label">${escapeHtml(t('blurMaskLabel'))}</label>
          <div class="chip-group" id="memo-level-chips" style="margin-top:0.35rem;">
            ${[0, 25, 50, 75, 100]
              .map((lvl) => `<button type="button" class="chip ${lvl === maskLevel ? 'active' : ''}" data-lvl="${lvl}">${lvl}%</button>`)
              .join('')}
          </div>
        </div>
      </div>

      <div class="memo-stage" id="memo-stage">Loading...</div>

      <div class="btn-row" style="justify-content:center;margin-top:1.1rem;">
        <button type="button" class="btn btn-primary btn-sm" id="memo-loop-play">
          <i data-lucide="repeat"></i>
          <span>${escapeHtml(t('btnLoop'))}</span>
        </button>
        <button type="button" class="btn btn-ghost btn-sm" id="memo-audio-stop">
          <i data-lucide="square"></i>
          <span>${escapeHtml(t('btnStop'))}</span>
        </button>
        <button type="button" class="btn btn-secondary btn-sm" id="memo-reveal-all">
          <i data-lucide="eye"></i>
          <span>${escapeHtml(t('revealAll'))}</span>
        </button>
        <button type="button" class="btn btn-ghost btn-sm" id="memo-tanpura">
          <i data-lucide="music"></i>
          <span>${escapeHtml(t('zenTanpura'))}</span>
        </button>
        <button type="button" class="btn btn-ghost btn-sm" id="memo-add-srs">
          <i data-lucide="layers"></i>
          <span>${escapeHtml(t('btnAddFlashcard'))}</span>
        </button>
      </div>
    </section>
  `;

  const kSelect = outlet.querySelector('#memo-k');
  const sSelect = outlet.querySelector('#memo-s');
  const vSelect = outlet.querySelector('#memo-v');
  const stageEl = outlet.querySelector('#memo-stage');

  function getActiveKandaObj() {
    return kandas.find((item) => Number(item.kanda) === k) || kandas[0];
  }

  function populateSargaSelect() {
    const kObj = getActiveKandaObj();
    const sargas = kObj?.sargas || [];
    if (!sargas.some((item) => Number(item.sarga) === s)) s = sargas[0]?.sarga || 1;
    sSelect.innerHTML = sargas
      .map((item) => `<option value="${item.sarga}" ${Number(item.sarga) === s ? 'selected' : ''}>${escapeHtml(t('sargaLabel'))} ${item.sarga} (${item.shlokas})</option>`)
      .join('');
    populateShlokaSelect();
  }

  function populateShlokaSelect() {
    const kObj = getActiveKandaObj();
    const sObj = (kObj?.sargas || []).find((item) => Number(item.sarga) === s);
    const maxV = Math.max(1, sObj?.shlokas || 1);
    if (v > maxV) v = 1;
    vSelect.innerHTML = Array.from(
      { length: maxV },
      (_, i) => `<option value="${i + 1}" ${i + 1 === v ? 'selected' : ''}>${escapeHtml(t('shlokaLabel'))} ${i + 1}</option>`
    ).join('');
  }

  function renderMaskedStage() {
    if (!currentShlokaObj) return;
    const displaySlok = transliterateSanskrit(currentShlokaObj.slok, ctx.prefs.script);

    let wordIdx = 0;
    const maskedHtml = displaySlok
      .split('\n')
      .map((line) =>
        line
          .split(/\s+/)
          .filter(Boolean)
          .map((tok) => {
            if (/^[|।॥\d०-९.\-()]+$/.test(tok)) return `<span class="memo-word">${escapeHtml(tok)}</span>`;
            wordIdx++;
            const hash = (wordIdx * 37 + k * 19 + s * 13 + v * 7) % 100;
            const shouldMask = maskLevel === 100 || (maskLevel > 0 && hash < maskLevel);
            return `<span class="memo-word ${shouldMask ? 'masked' : ''}" data-memo-word>${escapeHtml(tok)}</span>`;
          })
          .join(' ')
      )
      .join('<br>');

    stageEl.innerHTML = `
      <span class="mono-badge" style="margin-bottom:0.85rem;display:inline-block;">VR ${k}.${s}.${v}</span>
      <div class="sanskrit-text" style="font-size:clamp(1.2rem,3.6vw,1.6rem);line-height:2;">${maskedHtml}</div>
      <p class="pref-help" style="margin-top:1.15rem;max-width:60ch;margin-inline:auto;">${escapeHtml(localizedMeaning)}</p>
    `;
  }

  async function loadShlokaForMemo() {
    stageEl.textContent = `VR ${k}.${s}.${v}...`;
    try {
      currentShlokaObj = await getShloka(k, s, v);
      const trans = getPrimaryTranslation(currentShlokaObj);
      localizedMeaning = trans.text;
      renderMaskedStage();

      if (autoTrans && trans.lang !== activeLang) {
        const res = await translateContent(trans.text, trans.lang, activeLang, `exp-${currentShlokaObj.id}`).catch(() => null);
        if (res?.text && currentShlokaObj.kanda === k && currentShlokaObj.sarga === s && currentShlokaObj.shloka === v) {
          localizedMeaning = res.text;
          renderMaskedStage();
        }
      }
    } catch (err) {
      stageEl.innerHTML = `<p class="pref-help">${escapeHtml(err.message)}</p>`;
    }
  }

  populateSargaSelect();
  await loadShlokaForMemo();

  stageEl.addEventListener('click', (e) => {
    const span = e.target.closest('.memo-word.masked');
    if (span) { triggerHaptic(8); span.classList.toggle('revealed'); }
  });

  kSelect.addEventListener('change', () => { k = Number(kSelect.value); s = 1; v = 1; populateSargaSelect(); loadShlokaForMemo(); });
  sSelect.addEventListener('change', () => { s = Number(sSelect.value); v = 1; populateShlokaSelect(); loadShlokaForMemo(); });
  vSelect.addEventListener('change', () => { v = Number(vSelect.value); loadShlokaForMemo(); });

  outlet.querySelector('#memo-level-chips')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-lvl]');
    if (!btn) return;
    triggerHaptic(8);
    maskLevel = Number(btn.dataset.lvl);
    outlet.querySelectorAll('#memo-level-chips .chip').forEach((c) => c.classList.toggle('active', c === btn));
    renderMaskedStage();
  });

  outlet.querySelector('#memo-loop-play')?.addEventListener('click', () => {
    if (!currentShlokaObj) return;
    audioEngine.playShloka(currentShlokaObj, { mode: 'sanskrit', loop: true });
    ctx.showToast(`${t('btnLoop')}: VR ${k}.${s}.${v}`, 'info');
  });

  outlet.querySelector('#memo-audio-stop')?.addEventListener('click', () => audioEngine.stop());
  outlet.querySelector('#memo-reveal-all')?.addEventListener('click', () => {
    stageEl.querySelectorAll('.memo-word.masked').forEach((el) => el.classList.add('revealed'));
  });
  outlet.querySelector('#memo-tanpura')?.addEventListener('click', () => tanpuraEngine.toggle());
  outlet.querySelector('#memo-add-srs')?.addEventListener('click', async () => {
    await enrollShlokaInSrs(k, s, v);
    triggerHaptic(14);
    ctx.showToast(`VR ${k}.${s}.${v} → ${t('tabFlashcards')}`, 'success');
  });

  return () => audioEngine.stop();
}

/* ==========================================================================
   Tab 5: SM-2 Spaced Repetition Flashcards (Anki Algorithm + Confetti)
   ========================================================================== */
async function mountFlashcardsTab(outlet, ctx) {
  const activeLang = getActiveLang();
  const autoTrans = ctx.prefs.autoTranslate !== false;
  let reviewedInSession = 0;

  async function renderDeck() {
    const [allCards, dueCards, bookmarks] = await Promise.all([
      getSrsCards(),
      getDueSrsCards(),
      getBookmarks()
    ]);

    if (allCards.length === 0) {
      outlet.innerHTML = `
        <div class="empty-state">
          <i data-lucide="layers"></i>
          <h3>${escapeHtml(t('tabFlashcards'))} (0)</h3>
          <p>Enroll iconic Valmiki Ramayana shlokas or your saved bookmarks to practice daily recall.</p>
          <div class="btn-row" style="justify-content:center;margin-top:1.15rem;">
            <button type="button" class="btn btn-primary" id="srs-seed-starter">
              <i data-lucide="sparkles"></i>
              <span>${escapeHtml(t('seedIconicBtn'))}</span>
            </button>
            ${
              bookmarks.length > 0
                ? `<button type="button" class="btn btn-secondary" id="srs-import-bms">
                     <i data-lucide="bookmark"></i>
                     <span>+ ${bookmarks.length} ${escapeHtml(t('tabBookmarks'))}</span>
                   </button>`
                : ''
            }
          </div>
        </div>
      `;

      outlet.querySelector('#srs-seed-starter')?.addEventListener('click', async () => {
        const starters = [[1, 1, 1], [1, 2, 15], [2, 18, 36], [2, 109, 10], [5, 1, 1], [5, 13, 59], [6, 18, 33], [6, 105, 1]];
        for (const [kk, ss, vv] of starters) await enrollShlokaInSrs(kk, ss, vv);
        ctx.showToast('+8 Iconic Ramayana SRS Cards added', 'success');
        renderDeck();
      });

      outlet.querySelector('#srs-import-bms')?.addEventListener('click', async () => {
        for (const bm of bookmarks) await enrollShlokaInSrs(bm.kanda, bm.sarga, bm.shloka);
        ctx.showToast(`+${bookmarks.length} SRS Cards added`, 'success');
        renderDeck();
      });

      ctx.refreshIcons();
      return;
    }

    if (dueCards.length === 0) {
      if (reviewedInSession > 0) celebrateMilestone();
      const nextDue = [...allCards].sort((a, b) => a.dueAt - b.dueAt)[0];
      outlet.innerHTML = `
        <div class="empty-state">
          <i data-lucide="check-circle-2" style="color:var(--success);"></i>
          <h3>${escapeHtml(t('allDueCleared'))} (${allCards.length} Active)</h3>
          <p>Next review: ${new Date(nextDue.dueAt).toLocaleString()}</p>
          <div class="btn-row" style="justify-content:center;margin-top:1rem;">
            <a href="#/kanda/5" class="btn btn-secondary">Read Sundara Kanda</a>
          </div>
        </div>
      `;
      ctx.refreshIcons();
      return;
    }

    const activeCard = dueCards[0];
    let shlokaObj = null;
    try {
      shlokaObj = await getShloka(activeCard.kanda, activeCard.sarga, activeCard.shloka);
    } catch {
      outlet.innerHTML = `<div class="empty-state"><h3>Offline</h3><p>${escapeHtml(t('prefVaultHelp'))}</p></div>`;
      return;
    }

    const trans = getPrimaryTranslation(shlokaObj);
    let meaning = trans.text;
    if (autoTrans && trans.lang !== activeLang) {
      const res = await translateContent(trans.text, trans.lang, activeLang, `exp-${shlokaObj.id}`).catch(() => null);
      if (res?.text) meaning = res.text;
    }

    const displaySlok = transliterateSanskrit(shlokaObj.slok, ctx.prefs.script);

    outlet.innerHTML = `
      <div class="srs-card">
        <div class="pref-row-between" style="margin-bottom:1.1rem;">
          <span class="badge badge-accent">VR ${activeCard.kanda}.${activeCard.sarga}.${activeCard.shloka}</span>
          <span class="mono-badge">${dueCards.length} due / ${allCards.length}</span>
        </div>

        <p class="sanskrit-text" style="font-size:clamp(1.2rem,3.8vw,1.6rem);">${escapeHtml(displaySlok)}</p>
        ${shlokaObj.transliteration ? `<p class="iast-text" style="margin-top:0.6rem;">${escapeHtml(shlokaObj.transliteration)}</p>` : ''}

        <div id="srs-reveal-wrap" style="margin-top:1.35rem;">
          <button type="button" class="btn btn-primary" id="srs-show-answer">
            <i data-lucide="eye"></i>
            <span>${escapeHtml(t('showMeaning'))}</span>
          </button>
        </div>

        <div id="srs-answer-wrap" class="srs-answer" hidden>
          <div class="commentary-block-label">Valmiki Ramayana Translation</div>
          <p class="translation-text">${escapeHtml(meaning)}</p>
          <div class="srs-rating-grid">
            <button type="button" class="btn btn-danger btn-sm" data-srs-q="1">${escapeHtml(t('rateAgain'))}</button>
            <button type="button" class="btn btn-secondary btn-sm" data-srs-q="3">${escapeHtml(t('rateHard'))}</button>
            <button type="button" class="btn btn-primary btn-sm" data-srs-q="4">${escapeHtml(t('rateGood'))}</button>
            <button type="button" class="btn btn-success btn-sm" data-srs-q="5">${escapeHtml(t('rateEasy'))}</button>
          </div>
        </div>
      </div>
    `;

    outlet.querySelector('#srs-show-answer')?.addEventListener('click', () => {
      triggerHaptic(8);
      outlet.querySelector('#srs-reveal-wrap').hidden = true;
      outlet.querySelector('#srs-answer-wrap').hidden = false;
    });

    outlet.querySelectorAll('[data-srs-q]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const q = Number(btn.dataset.srsQ);
        triggerHaptic(14);
        const updated = await reviewSrsCard(activeCard.kanda, activeCard.sarga, activeCard.shloka, q);
        reviewedInSession++;
        ctx.showToast(`VR ${activeCard.id} → next review in ${updated.intervalDays}d`, 'success');
        renderDeck();
      });
    });

    ctx.refreshIcons();
  }

  await renderDeck();
  return null;
}

/* ==========================================================================
   Tab 6: Structured Parayana Plans (7-Day Sundara, 9-Day Navaha + Certificate)
   ========================================================================== */
async function mountPlansTab(outlet, ctx) {
  const activeLang = getActiveLang();
  const autoTrans = ctx.prefs.autoTranslate !== false;
  let selectedPlanId = READING_PLANS[0].id;
  let disconnectObserver = () => {};

  async function renderPlans() {
    disconnectObserver();
    const plan = READING_PLANS.find((p) => p.id === selectedPlanId) || READING_PLANS[0];
    const completedDays = await getPlanProgress(plan.id);
    const doneSet = new Set(completedDays);
    const pct = Math.round((doneSet.size / plan.days.length) * 100);

    outlet.innerHTML = `
      <div class="compass-grid" style="margin-bottom:1.25rem;">
        ${READING_PLANS.map(
          (p) => `
            <button type="button" class="compass-card ${p.id === plan.id ? 'active' : ''}" data-plan-select="${p.id}">
              <span class="badge badge-accent">${p.days.length} ${escapeHtml(t('daysLabel'))}</span>
              <strong ${autoTrans && activeLang !== 'en' ? `data-auto-translate="1" data-src-lang="en" data-cache-key="rplan-t-${p.id}" data-orig-text="${escapeHtml(p.title)}"` : ''}>${escapeHtml(p.title)}</strong>
              <p class="pref-help" ${autoTrans && activeLang !== 'en' ? `data-auto-translate="1" data-src-lang="en" data-cache-key="rplan-d-${p.id}" data-orig-text="${escapeHtml(p.desc)}"` : ''}>${escapeHtml(p.desc)}</p>
            </button>
          `
        ).join('')}
      </div>

      <section class="panel-card">
        <div class="pref-row-between" style="flex-wrap:wrap;gap:0.65rem;margin-bottom:0.75rem;">
          <div>
            <h3 ${autoTrans && activeLang !== 'en' ? `data-auto-translate="1" data-src-lang="en" data-cache-key="rplan-t-${plan.id}" data-orig-text="${escapeHtml(plan.title)}"` : ''}>${escapeHtml(plan.title)}</h3>
            <p class="pref-help">${doneSet.size} / ${plan.days.length} ${escapeHtml(t('daysCompleted'))} (${pct}%)</p>
          </div>
          <div class="btn-row">
            <span class="mono-badge">${pct}%</span>
            ${pct === 100 ? `<button type="button" class="btn btn-primary btn-sm" id="plan-cert-btn"><i data-lucide="award"></i><span>${escapeHtml(t('certificatePng'))}</span></button>` : ''}
          </div>
        </div>

        <div class="progress-track" style="margin-bottom:1.15rem;">
          <div class="progress-fill" style="width:${pct}%"></div>
        </div>

        <div style="display:flex;flex-direction:column;gap:0.55rem;">
          ${plan.days
            .map((d) => {
              const checked = doneSet.has(d.day);
              return `
                <div class="plan-day-row">
                  <label style="display:flex;align-items:center;gap:0.7rem;cursor:pointer;flex:1;">
                    <input type="checkbox" data-plan-day="${d.day}" ${checked ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--accent);">
                    <div>
                      <strong
                        style="font-size:0.9rem;${checked ? 'text-decoration:line-through;opacity:0.65;' : ''}"
                        ${autoTrans && activeLang !== 'en' ? `data-auto-translate="1" data-src-lang="en" data-cache-key="rplan-day-${plan.id}-${d.day}" data-orig-text="${escapeHtml(`Day ${d.day}: ${d.title}`)}"` : ''}
                      >${escapeHtml(t('dayPrefix'))} ${d.day}: ${escapeHtml(d.title)}</strong>
                      <div class="pref-help">${escapeHtml(t('kandaLabel'))} ${d.kanda} · ${escapeHtml(t('sargaLabel'))} ${d.sarga}</div>
                    </div>
                  </label>
                  <a href="#/sarga/${d.kanda}/${d.sarga}" class="btn btn-secondary btn-sm">${escapeHtml(t('btnStudyArrow'))}</a>
                </div>
              `;
            })
            .join('')}
        </div>
      </section>
    `;

    disconnectObserver = observeAutoTranslations(outlet, activeLang, autoTrans);

    outlet.querySelector('#plan-cert-btn')?.addEventListener('click', () => {
      downloadCompletionCertificate(plan.title);
      ctx.showToast('Parayana Completion Certificate PNG downloaded!', 'success');
    });

    outlet.querySelectorAll('[data-plan-select]').forEach((btn) => {
      btn.addEventListener('click', () => { selectedPlanId = btn.dataset.planSelect; renderPlans(); });
    });

    outlet.querySelectorAll('[data-plan-day]').forEach((chk) => {
      chk.addEventListener('change', async () => {
        triggerHaptic(12);
        const updated = await togglePlanDay(plan.id, Number(chk.dataset.planDay));
        if (updated.length === plan.days.length) {
          celebrateMilestone();
          ctx.showToast(`Completed ${plan.title}!`, 'success');
        }
        renderPlans();
      });
    });

    ctx.refreshIcons();
  }

  await renderPlans();
  return () => disconnectObserver();
}

/* ==========================================================================
   Tab 7: Stateless Shared Playlist Viewer (LZ-String URL Collection)
   ========================================================================== */
async function mountSharedTab(outlet, encodedPayload, ctx) {
  const activeLang = getActiveLang();
  const autoTrans = ctx.prefs.autoTranslate !== false;
  const decoded = decodeSharedCollection(encodedPayload);

  if (!decoded || decoded.shlokas.length === 0) {
    outlet.innerHTML = `<div class="empty-state"><h3>${escapeHtml(t('tabShared'))}</h3><p>Invalid or empty shared collection link.</p></div>`;
    return null;
  }

  outlet.innerHTML = `
    <div class="section-head">
      <div>
        <h2>${escapeHtml(decoded.title)}</h2>
        <p>${decoded.shlokas.length} ${escapeHtml(t('shlokasLabel'))}</p>
      </div>
      <button type="button" class="btn btn-primary btn-sm" id="shared-save-all">
        <i data-lucide="bookmark-plus"></i>
        <span>+ ${escapeHtml(t('tabBookmarks'))}</span>
      </button>
    </div>
    <div class="verse-list" id="shared-verse-list">
      <div class="skeleton-card" style="grid-column:1/-1;height:140px;"></div>
    </div>
  `;

  const listEl = outlet.querySelector('#shared-verse-list');
  const loaded = (
    await Promise.all(
      decoded.shlokas.map(async (id) => {
        const parsed = parseShlokaId(id);
        if (!parsed) return null;
        try { return await getShloka(parsed.kanda, parsed.sarga, parsed.shloka); } catch { return null; }
      })
    )
  ).filter(Boolean);

  listEl.innerHTML = loaded
    .map((v) => {
      const trans = getPrimaryTranslation(v);
      const slok = transliterateSanskrit(v.slok, ctx.prefs.script);
      const snippet = truncateText(trans.text, 220);
      const needsTrans = autoTrans && trans.lang !== activeLang;
      return `
        <article class="verse-card">
          <div class="verse-card-head">
            <a href="#/slok/${v.kanda}/${v.sarga}/${v.shloka}" class="verse-ref">VR ${v.kanda}.${v.sarga}.${v.shloka}</a>
          </div>
          <p class="sanskrit-text">${escapeHtml(slok)}</p>
          <p
            class="translation-text"
            ${needsTrans ? `data-auto-translate="1" data-src-lang="${escapeHtml(trans.lang)}" data-cache-key="scard-${v.id}" data-orig-text="${escapeHtml(snippet)}"` : ''}
          >${escapeHtml(snippet)}</p>
          <div class="verse-card-actions">
            <span class="pref-help">Kanda ${v.kanda} · Sarga ${v.sarga}</span>
            <a href="#/slok/${v.kanda}/${v.sarga}/${v.shloka}" class="btn btn-primary btn-sm">${escapeHtml(t('btnStudyArrow'))}</a>
          </div>
        </article>
      `;
    })
    .join('');

  const stopObs = observeAutoTranslations(listEl, activeLang, autoTrans);

  outlet.querySelector('#shared-save-all')?.addEventListener('click', async () => {
    let added = 0;
    for (const v of loaded) {
      const saved = await toggleBookmark(v.kanda, v.sarga, v.shloka, decoded.title);
      if (saved) added++;
    }
    triggerHaptic(14);
    ctx.showToast(`+${added} saved to ${t('tabBookmarks')}`, 'success');
  });

  ctx.refreshIcons();
  return () => stopObs();
}