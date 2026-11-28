/**
 * views-study.js (Valmiki Ramayana Enterprise v1.0)
 * Renders Deep Study, Personal Library & 7-Kanda Analytics Views:
 *  - 3-Level Shloka Study Studio (#/slok/:k/:s/:v)
 *    + Tap-Any-Word Sanskrit Dictionary, Chhanda Meter, Batched Word-by-Word Padaccheda,
 *      Multi-Color Highlighter, Markdown Notes, Grounded AI Scholar (Markdown + Expand/Copy),
 *      Related Shlokas, Lock-Screen Audio Controls & Optional Community Q&A (Giscus)
 *  - Personal Open Library (#/library): Bookmarks, Highlights, Notes, History, QR Share & Exporters
 *  - 7-Kanda Analytics & 365-Day Study Streak Heatmap (#/analytics)
 */

import {
  addHighlight,
  deleteHighlight,
  getAllCachedShlokas,
  getAllHighlights,
  getAllNotes,
  getBookmarks,
  getByokApiKey,
  getHighlightsForShloka,
  getKandaMeta,
  getKandaProgressMap,
  getKandas,
  getLocalDateKey,
  getNote,
  getPrimaryTranslation,
  getReadingHistory,
  getSargaShlokas,
  getSavedGiscusRepo,
  getShloka,
  getSrsCard,
  getStudyHeatmapData,
  getSyncedKandasSet,
  getTodayStudyStats,
  getVaultStats,
  isBookmarked,
  parsePadacchedaPairs,
  recordShlokaRead,
  saveNote,
  toggleBookmark
} from './data-engine.js';

import {
  audioEngine,
  escapeHtml,
  getAdjacentShlokas,
  truncateText
} from './features-engine.js';

import {
  TARGET_LANGUAGES,
  analyzeChhanda,
  askRamayanaScholar,
  encodeSharedCollection,
  enrollShlokaInSrs,
  exportAnkiFlashcardsCsv,
  exportObsidianMarkdownZip,
  translateShlokaOnDemand,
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
  getRelatedShlokaRefs,
  mountGiscusWidget,
  openUnicodePrintBooklet,
  renderSafeMarkdown,
  triggerHaptic
} from './v3-native.js';

function renderInteractiveSanskritHtml(devanagariSlok = '', targetScript = 'devanagari') {
  return String(devanagariSlok || '')
    .split('\n')
    .map((line) =>
      line
        .split(/(\s+)/)
        .map((token) => {
          if (!token || /^\s+$/.test(token)) return token;
          const display = transliterateSanskrit(token, targetScript);
          if (/^[|।॥\d०-९.\-()]+$/.test(token)) return escapeHtml(display);
          return `<button type="button" class="slok-word-btn" data-word-dev="${escapeHtml(token)}" title="${escapeHtml(t('tapWordHint'))}">${escapeHtml(display)}</button>`;
        })
        .join('')
    )
    .join('\n');
}

/* ==========================================================================
   1. 3-Level Single-Shloka Study Studio (#/slok/:k/:s/:v)
   ========================================================================== */
export async function renderShlokaView(container, kandaNum, sargaNum, shlokaNum, ctx) {
  const k = Math.max(1, Math.min(7, Number(kandaNum) || 1));
  const s = Math.max(1, Number(sargaNum) || 1);
  const v = Math.max(1, Number(shlokaNum) || 1);
  const activeLang = getActiveLang();
  const autoTrans = ctx.prefs.autoTranslate !== false;

  container.innerHTML = `
    <div class="container">
      <div class="boot-skeleton">
        <div class="skeleton-line lg"></div>
        <div class="skeleton-card" style="height:260px;margin-bottom:1rem;"></div>
        <div class="skeleton-card" style="height:200px;"></div>
      </div>
    </div>
  `;

  try {
    const [
      shlokaObj,
      kandaMeta,
      sargaList,
      adjacent,
      savedBookmark,
      savedNote,
      existingSrs,
      savedByok,
      shlokaHighlights,
      giscusRepo
    ] = await Promise.all([
      getShloka(k, s, v),
      getKandaMeta(k),
      getSargaShlokas(k, s).catch(() => []),
      getAdjacentShlokas(k, s, v),
      isBookmarked(k, s, v),
      getNote(k, s, v),
      getSrsCard(k, s, v),
      getByokApiKey(),
      getHighlightsForShloka(k, s, v),
      getSavedGiscusRepo()
    ]);

    const dailyGoal = Number(ctx.prefs.dailyGoal) || 10;
    const beforeStats = await getTodayStudyStats(dailyGoal).catch(() => ({ todayCount: 0, dailyGoal }));
    await recordShlokaRead(k, s, shlokaObj.shloka);
    const afterStats = await getTodayStudyStats(dailyGoal).catch(() => ({ todayCount: 0, dailyGoal }));
    if (beforeStats.todayCount < dailyGoal && afterStats.todayCount >= dailyGoal) {
      celebrateMilestone();
      ctx.showToast(`Daily study goal reached (${afterStats.todayCount}/${dailyGoal})!`, 'success');
    }

    ctx.updateVaultBadge();

    const { prev, next } = adjacent;
    const totalInSarga = sargaList.length || shlokaObj.shloka;
    const prosody = analyzeChhanda(shlokaObj.slok);
    const kDisplayName = getLocalizedKandaName(k, kandaMeta);
    const padacchedaPairs = parsePadacchedaPairs(shlokaObj.wordMeanings);
    const primaryTrans = getPrimaryTranslation(shlokaObj);

    audioEngine.setNavigationHandlers({
      onPrev: prev ? () => ctx.navigate(`#/slok/${prev.kanda}/${prev.sarga}/${prev.shloka}`) : null,
      onNext: next ? () => ctx.navigate(`#/slok/${next.kanda}/${next.sarga}/${next.shloka}`) : null
    });

    let bookmarked = savedBookmark;
    let inSrs = Boolean(existingSrs);
    let notePreviewMode = false;
    let currentHighlights = shlokaHighlights;
    let disconnectObserver = () => {};

    container.innerHTML = `
      <div class="container">
        <!-- Prev / Breadcrumb / Next Stepper -->
        <div class="stepper-bar">
          ${
            prev
              ? `<a href="#/slok/${prev.kanda}/${prev.sarga}/${prev.shloka}" class="btn btn-secondary btn-sm" id="nav-prev-verse">
                   <i data-lucide="arrow-left"></i>
                   <span>VR ${prev.kanda}.${prev.sarga}.${prev.shloka}</span>
                 </a>`
              : `<span class="btn btn-ghost btn-sm" style="opacity:0.4;pointer-events:none;">${escapeHtml(t('startLabel'))}</span>`
          }

          <div class="breadcrumb" style="margin:0;">
            <a href="#/">${escapeHtml(t('homeBreadcrumb'))}</a>
            <span>/</span>
            <a href="#/kanda/${k}">${escapeHtml(kDisplayName)}</a>
            <span>/</span>
            <a href="#/sarga/${k}/${s}">${escapeHtml(t('sargaLabel'))} ${s}</a>
            <span>/</span>
            <strong>${escapeHtml(t('shlokaLabel'))} ${shlokaObj.shloka}</strong>
          </div>

          ${
            next
              ? `<a href="#/slok/${next.kanda}/${next.sarga}/${next.shloka}" class="btn btn-secondary btn-sm" id="nav-next-verse">
                   <span>VR ${next.kanda}.${next.sarga}.${next.shloka}</span>
                   <i data-lucide="arrow-right"></i>
                 </a>`
              : `<span class="btn btn-ghost btn-sm" style="opacity:0.4;pointer-events:none;">${escapeHtml(t('endLabel'))}</span>`
          }
        </div>

        <div class="study-layout">
          <!-- Main Reading & Translation Column -->
          <div>
            <section class="shloka-hero" id="shloka-swipe-surface">
              <div class="btn-row" style="justify-content:center;">
                <span class="badge badge-accent">${escapeHtml(kDisplayName)} · ${escapeHtml(t('sargaLabel'))} ${s} · ${escapeHtml(t('shlokaLabel'))} ${shlokaObj.shloka}</span>
                ${
                  ctx.prefs.showMeta && prosody.meter
                    ? `<span class="badge" title="${prosody.syllables} syllables">${escapeHtml(prosody.meter)}</span>`
                    : ''
                }
              </div>

              ${
                ctx.prefs.showSanskrit
                  ? `<div class="sanskrit-text" id="interactive-sanskrit-box">${renderInteractiveSanskritHtml(shlokaObj.slok, ctx.prefs.script)}</div>
                     <p class="pref-help" style="margin-top:-0.35rem;margin-bottom:0.75rem;">${escapeHtml(t('tapWordHint'))}</p>`
                  : ''
              }
              ${
                ctx.prefs.showIast && shlokaObj.transliteration
                  ? `<p class="iast-text">${escapeHtml(shlokaObj.transliteration)}</p>`
                  : ''
              }
              ${
                ctx.prefs.showMeta && prosody.pattern
                  ? `<p class="pref-help" style="font-family:var(--font-mono);font-size:0.74rem;margin-bottom:0.65rem;">${escapeHtml(t('chhandaLabel'))}: ${escapeHtml(prosody.pattern)}</p>`
                  : ''
              }

              ${
                ctx.prefs.showSheet && Array.isArray(shlokaObj.sheet?.tags) && shlokaObj.sheet.tags.length
                  ? `<div class="chip-group" style="justify-content:center;margin-top:0.65rem;">
                       ${shlokaObj.sheet.tags.map((tag) => `<span class="badge badge-accent">#${escapeHtml(tag)}</span>`).join('')}
                     </div>`
                  : ''
              }

              <!-- Audio Recitation & A-B Loop Dock -->
              <div class="audio-dock">
                <button type="button" class="btn btn-primary btn-sm" id="audio-play-both">
                  <i data-lucide="play"></i>
                  <span>${escapeHtml(t('btnReciteBoth'))}</span>
                </button>
                <button type="button" class="btn btn-secondary btn-sm" id="audio-play-slok">
                  <i data-lucide="volume-2"></i>
                  <span>${escapeHtml(t('btnSanskritAudio'))}</span>
                </button>
                <button type="button" class="btn btn-ghost btn-sm ${audioEngine.loop ? 'active' : ''}" id="audio-loop-btn">
                  <i data-lucide="repeat"></i>
                  <span>${escapeHtml(t('btnLoop'))}</span>
                </button>
                <button type="button" class="btn btn-ghost btn-sm" id="audio-stop-btn" disabled>
                  <i data-lucide="square"></i>
                  <span>${escapeHtml(t('btnStop'))}</span>
                </button>
                <select id="audio-rate-select" class="select-input" style="width:auto;min-height:36px;padding:0.32rem 0.6rem;font-size:0.8rem;" aria-label="Playback Speed">
                  <option value="0.75">0.75x</option>
                  <option value="0.95" selected>1.0x</option>
                  <option value="1.15">1.15x</option>
                  <option value="1.4">1.4x</option>
                </select>
              </div>

              <!-- Quick Study Action Bar -->
              <div class="btn-row" style="justify-content:center;margin-top:0.95rem;">
                <button type="button" class="btn btn-ghost btn-sm ${bookmarked ? 'active' : ''}" id="study-bookmark-btn">
                  <i data-lucide="bookmark"></i>
                  <span>${escapeHtml(bookmarked ? t('btnBookmarked') : t('btnBookmark'))}</span>
                </button>
                <button type="button" class="btn btn-ghost btn-sm ${inSrs ? 'active' : ''}" id="study-srs-btn">
                  <i data-lucide="layers"></i>
                  <span>${escapeHtml(inSrs ? t('btnInFlashcards') : t('btnAddFlashcard'))}</span>
                </button>
                <button type="button" class="btn btn-ghost btn-sm" id="study-zen-btn">
                  <i data-lucide="maximize-2"></i>
                  <span>${escapeHtml(t('btnZenMode'))}</span>
                </button>
                <a href="#/explore?tab=memorizer&v=${k}.${s}.${shlokaObj.shloka}" class="btn btn-ghost btn-sm">
                  <i data-lucide="brain"></i>
                  <span>${escapeHtml(t('btnMemorize'))}</span>
                </a>
                <button type="button" class="btn btn-ghost btn-sm" id="study-poster-btn">
                  <i data-lucide="image"></i>
                  <span>${escapeHtml(t('btnPoster'))}</span>
                </button>
                <button type="button" class="btn btn-ghost btn-sm" id="study-copy-btn">
                  <i data-lucide="copy"></i>
                  <span>${escapeHtml(t('btnCopy'))}</span>
                </button>
                <button type="button" class="btn btn-ghost btn-sm" id="study-share-btn">
                  <i data-lucide="share-2"></i>
                  <span>${escapeHtml(t('btnShare'))}</span>
                </button>
                <button type="button" class="btn btn-ghost btn-sm desktop-only" id="study-print-btn">
                  <i data-lucide="printer"></i>
                  <span>${escapeHtml(t('btnPrint'))}</span>
                </button>
              </div>
            </section>

            <!-- Word-by-Word Padaccheda Panel (Batched 1-Request Translation) -->
            ${
              padacchedaPairs.length > 0
                ? `
                  <section class="commentary-card" id="padaccheda-card">
                    <div class="pref-row-between">
                      <div>
                        <strong style="font-size:0.95rem;">${escapeHtml(t('padacchedaTitle'))}</strong>
                        <p class="pref-help">${escapeHtml(t('padacchedaSub'))}</p>
                      </div>
                      <span class="badge">${escapeHtml(t('wordMeaningsBadge'))}</span>
                    </div>
                    <div class="padaccheda-grid" id="padaccheda-grid"></div>
                  </section>
                `
                : ''
            }

            <!-- Translation, Explanation & Multi-Color Highlight Bar -->
            <div class="toolbar-bar">
              <div>
                <strong>${escapeHtml(t('translationExposition'))}</strong>
                <p class="pref-help">${escapeHtml(t('highlightHint'))}</p>
              </div>
              <div class="hl-toolbar" title="Select text below, then tap a color to save highlight">
                <span class="pref-help" style="font-size:0.72rem;">${escapeHtml(t('highlightLabel'))}</span>
                <button type="button" class="hl-dot gold" data-save-hl="gold" aria-label="Save Gold Highlight"></button>
                <button type="button" class="hl-dot blue" data-save-hl="blue" aria-label="Save Blue Highlight"></button>
                <button type="button" class="hl-dot green" data-save-hl="green" aria-label="Save Green Highlight"></button>
              </div>
            </div>

            <div id="commentary-stack">
              ${
                shlokaObj.explanation
                  ? `
                    <article class="commentary-card">
                      <div class="commentary-card-head">
                        <div>
                          <div class="commentary-author">
                            <span>${escapeHtml(t('ramayanaTranslation'))}</span>
                            <span class="badge badge-accent">${escapeHtml(t('primaryBadge'))}</span>
                          </div>
                          <span class="pref-help">${escapeHtml(kDisplayName)} · ${escapeHtml(t('sargaLabel'))} ${s}</span>
                        </div>
                      </div>
                      <div class="commentary-block">
                        <div class="btn-row" data-trans-status style="margin-bottom:0.4rem;gap:0.45rem;"></div>
                        <p
                          class="commentary-body"
                          id="primary-explanation-body"
                          ${autoTrans && activeLang !== 'en' ? `data-auto-translate="1" data-src-lang="en" data-cache-key="exp-${shlokaObj.id}" data-orig-text="${escapeHtml(shlokaObj.explanation)}"` : ''}
                        >${escapeHtml(shlokaObj.explanation)}</p>
                      </div>
                    </article>
                  `
                  : ''
              }

              ${
                shlokaObj.wordMeanings && padacchedaPairs.length === 0
                  ? `
                    <article class="commentary-card">
                      <div class="commentary-card-head">
                        <div class="commentary-author"><span>${escapeHtml(t('literalRendering'))}</span></div>
                      </div>
                      <div class="commentary-block">
                        <div class="btn-row" data-trans-status style="margin-bottom:0.4rem;gap:0.45rem;"></div>
                        <p
                          class="commentary-body"
                          ${autoTrans && activeLang !== 'en' ? `data-auto-translate="1" data-src-lang="en" data-cache-key="wm-${shlokaObj.id}" data-orig-text="${escapeHtml(shlokaObj.wordMeanings)}"` : ''}
                        >${escapeHtml(shlokaObj.wordMeanings)}</p>
                      </div>
                    </article>
                  `
                  : ''
              }

              ${
                shlokaObj.comments
                  ? `
                    <article class="commentary-card">
                      <div class="commentary-card-head">
                        <div class="commentary-author"><span>${escapeHtml(t('sargaContextNotes'))}</span></div>
                      </div>
                      <div class="commentary-block">
                        <div class="btn-row" data-trans-status style="margin-bottom:0.4rem;gap:0.45rem;"></div>
                        <p
                          class="commentary-body"
                          ${autoTrans && activeLang !== 'en' ? `data-auto-translate="1" data-src-lang="en" data-cache-key="cmt-${shlokaObj.id}" data-orig-text="${escapeHtml(shlokaObj.comments)}"` : ''}
                        >${escapeHtml(shlokaObj.comments)}</p>
                      </div>
                    </article>
                  `
                  : ''
              }

              ${
                ctx.prefs.showSheet && shlokaObj.sheet && (shlokaObj.sheet.notes || shlokaObj.sheet.custom_hi || shlokaObj.sheet.custom_en)
                  ? `
                    <article class="commentary-card" style="border-color:var(--accent-border);">
                      <div class="commentary-card-head">
                        <div class="commentary-author"><span>${escapeHtml(t('customSheetInsights'))}</span></div>
                        <span class="badge badge-accent">Sheet</span>
                      </div>
                      ${shlokaObj.sheet.custom_hi ? `<div class="commentary-block"><p class="commentary-body">${escapeHtml(shlokaObj.sheet.custom_hi)}</p></div>` : ''}
                      ${shlokaObj.sheet.custom_en ? `<div class="commentary-block"><p class="commentary-body">${escapeHtml(shlokaObj.sheet.custom_en)}</p></div>` : ''}
                      ${shlokaObj.sheet.notes ? `<div class="commentary-block"><p class="commentary-body">${escapeHtml(shlokaObj.sheet.notes)}</p></div>` : ''}
                    </article>
                  `
                  : ''
              }
            </div>

            <!-- Related Shlokas (Continue Exploring) -->
            <section class="commentary-card" id="related-shlokas-section" style="margin-top:1.15rem;">
              <div class="pref-row-between">
                <div>
                  <strong style="font-size:0.95rem;">${escapeHtml(t('relatedShlokasTitle'))}</strong>
                  <p class="pref-help">${escapeHtml(t('relatedShlokasSub'))}</p>
                </div>
              </div>
              <div class="related-grid">
                ${getRelatedShlokaRefs(k, s, shlokaObj.shloka)
                  .map((ref) => {
                    const [rk, rs, rv] = ref.split('.');
                    return `
                      <a href="#/slok/${rk}/${rs}/${rv}" class="related-card">
                        <span class="verse-ref" style="width:max-content;">VR ${ref}</span>
                        <span class="pref-help">${escapeHtml(t('kandaLabel'))} ${rk} · ${escapeHtml(t('sargaLabel'))} ${rs} · ${escapeHtml(t('shlokaLabel'))} ${rv}</span>
                      </a>
                    `;
                  })
                  .join('')}
              </div>
            </section>

            <!-- Optional Community Q&A (Giscus) -->
            <section class="commentary-card" style="margin-top:1.15rem;">
              <div class="pref-row-between" style="flex-wrap:wrap;gap:0.6rem;">
                <div>
                  <strong style="font-size:0.95rem;">${escapeHtml(t('communityQaTitle'))}</strong>
                  <p class="pref-help">
                    ${
                      giscusRepo
                        ? `Discussions linked to <code>${escapeHtml(giscusRepo)}</code>`
                        : t('communityQaConfigHint')
                    }
                  </p>
                </div>
                ${
                  giscusRepo
                    ? `<button type="button" class="btn btn-secondary btn-sm" id="load-giscus-btn">${escapeHtml(t('loadDiscussions'))}</button>`
                    : `<button type="button" class="btn btn-ghost btn-sm" id="config-giscus-btn">${escapeHtml(t('configureInSettings'))}</button>`
                }
              </div>
              <div id="giscus-mount" style="margin-top:0.85rem;"></div>
            </section>
          </div>

          <!-- Sticky Independently-Scrollable Study Sidebar -->
          <aside class="study-sidebar">
            <!-- Saved Highlights Box -->
            <div class="panel-card" style="padding:1.15rem;" id="verse-highlights-box" ${currentHighlights.length ? '' : 'hidden'}>
              <div class="pref-row-between" style="margin-bottom:0.55rem;">
                <strong style="font-size:0.92rem;">${escapeHtml(t('savedHighlights'))} (${currentHighlights.length})</strong>
                <a href="#/library" class="pref-help" style="color:var(--accent);">${escapeHtml(t('allArrow'))}</a>
              </div>
              <div id="verse-highlights-list" style="display:flex;flex-direction:column;gap:0.5rem;"></div>
            </div>

            <!-- Extra On-Demand 100+ Language Translator -->
            <div class="pro-widget-box">
              <div class="pref-row-between">
                <strong style="font-size:0.92rem;">${escapeHtml(t('translatorWidgetTitle'))}</strong>
                <span class="badge">${escapeHtml(t('languages100Badge'))}</span>
              </div>
              <p class="pref-help">${escapeHtml(t('translatorWidgetSub'))}</p>
              <div class="btn-row">
                <select id="translate-lang-select" class="select-input" style="flex:1;min-width:130px;">
                  ${TARGET_LANGUAGES.map((l) => `<option value="${l.code}">${escapeHtml(l.label)}</option>`).join('')}
                </select>
                <button type="button" class="btn btn-secondary btn-sm" id="translate-run-btn">
                  <i data-lucide="languages"></i>
                  <span>${escapeHtml(t('btnTranslate'))}</span>
                </button>
              </div>
              <div id="translate-output" class="ai-answer-box" hidden></div>
            </div>

            <!-- Optional Grounded Ramayana AI Study Assistant -->
            <div class="pro-widget-box">
              <div class="pref-row-between">
                <strong style="font-size:0.92rem;">${escapeHtml(t('scholarWidgetTitle'))}</strong>
                <span class="mono-badge">${savedByok ? 'ACTIVE' : 'OPTIONAL'}</span>
              </div>
              <p class="pref-help">${escapeHtml(t('scholarWidgetSub'))}</p>
              <div class="btn-row">
                <input
                  type="text"
                  id="socratic-question-input"
                  class="text-input"
                  placeholder="${escapeHtml(t('scholarPlaceholder'))}"
                >
                <button type="button" class="btn btn-primary btn-sm full" id="socratic-ask-btn">
                  <i data-lucide="sparkles"></i>
                  <span>${escapeHtml(savedByok ? t('scholarAskBtn') : t('scholarConfigBtn'))}</span>
                </button>
              </div>
              <div id="socratic-answer-box" class="ai-answer-box" hidden></div>
            </div>

            <!-- Personal Study Notes with Markdown Preview -->
            <div class="panel-card" style="padding:1.2rem;">
              <div class="pref-row-between" style="margin-bottom:0.6rem;">
                <strong style="font-size:0.95rem;">${escapeHtml(t('notesWidgetTitle'))}</strong>
                <button type="button" class="wiki-link-btn" id="toggle-note-preview">${escapeHtml(t('mdPreview'))}</button>
              </div>
              <textarea
                id="study-note-input"
                class="textarea-input"
                placeholder="${escapeHtml(t('notePlaceholder'))} (Supports **bold**, lists, > quotes)"
              >${escapeHtml(savedNote?.content || '')}</textarea>
              <div id="study-note-preview" class="md-preview" hidden></div>
              <div class="pref-row-between" style="margin-top:0.65rem;">
                <div class="btn-row">
                  <button type="button" class="btn btn-primary btn-sm" id="save-note-btn">
                    <i data-lucide="save"></i>
                    <span>${escapeHtml(t('btnSaveNote'))}</span>
                  </button>
                  <button type="button" class="btn btn-ghost btn-sm" id="clear-note-btn">${escapeHtml(t('btnClear'))}</button>
                </div>
                <span class="pref-help" id="note-status">${escapeHtml(savedNote ? t('noteSaved') : t('noteEmpty'))}</span>
              </div>
            </div>

            <!-- Sarga Shloka Quick Jump Matrix -->
            <div class="panel-card" style="padding:1.2rem;">
              <div class="pref-row-between" style="margin-bottom:0.75rem;">
                <strong style="font-size:0.95rem;">${escapeHtml(t('sargaLabel'))} ${s} · ${escapeHtml(t('quickJumpTitle'))}</strong>
                <span class="mono-badge">${totalInSarga} ${escapeHtml(t('shlokasLabel'))}</span>
              </div>
              <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(38px,1fr));gap:0.35rem;max-height:220px;overflow-y:auto;">
                ${Array.from({ length: totalInSarga }, (_, idx) => {
                  const num = sargaList[idx]?.shloka || idx + 1;
                  const active = num === shlokaObj.shloka;
                  return `<a href="#/slok/${k}/${s}/${num}" class="chip ${active ? 'active' : ''}" style="justify-content:center;padding:0.28rem 0;border-radius:6px;">${num}</a>`;
                }).join('')}
              </div>
            </div>

            <!-- Shloka Details -->
            <div class="panel-card" style="padding:1.1rem;">
              <div class="pref-label" style="margin-bottom:0.45rem;">${escapeHtml(t('provenanceTitle'))}</div>
              <p class="pref-help">
                Ref: <code>VR ${k}.${s}.${shlokaObj.shloka}</code><br>
                Kanda: <strong>${escapeHtml(kDisplayName)}</strong><br>
                ${escapeHtml(t('meterLabel'))}: <strong>${escapeHtml(prosody.meter || 'Classical Shloka')}</strong>
              </p>
            </div>
          </aside>
        </div>
      </div>
    `;

    // Render Padaccheda chips & batch-translate in 1 single request if needed
    if (padacchedaPairs.length > 0) {
      const grid = container.querySelector('#padaccheda-grid');
      const renderChips = (glossList) => {
        if (!grid) return;
        grid.innerHTML = padacchedaPairs
          .map(
            (p, idx) => `
              <span class="pada-chip">
                <span class="pada-term">${escapeHtml(p.term)}</span>
                <span class="pada-gloss">${escapeHtml(glossList[idx] || p.gloss)}</span>
              </span>
            `
          )
          .join('');
      };
      const rawGlosses = padacchedaPairs.map((p) => p.gloss);
      renderChips(rawGlosses);

      if (autoTrans && activeLang !== 'en') {
        translateContent(rawGlosses.join('\n'), 'en', activeLang, `pada-batch-${shlokaObj.id}`)
          .then((res) => {
            if (res?.text && grid?.isConnected) {
              const translated = res.text.split('\n').map((l) => l.trim());
              if (translated.length >= Math.floor(padacchedaPairs.length * 0.7)) {
                renderChips(translated);
              }
            }
          })
          .catch(() => {});
      }
    }

    disconnectObserver = observeAutoTranslations(container, activeLang, autoTrans);

    async function getLocalizedPrimaryText() {
      const bodyEl = container.querySelector('#primary-explanation-body');
      if (bodyEl && bodyEl.textContent.trim()) return bodyEl.textContent.trim();
      if (autoTrans && primaryTrans.lang !== activeLang) {
        try {
          const res = await translateContent(primaryTrans.text, primaryTrans.lang, activeLang, `exp-${shlokaObj.id}`);
          return res.text;
        } catch {
          return primaryTrans.text;
        }
      }
      return primaryTrans.text;
    }

    function renderShlokaHighlightsList() {
      const box = container.querySelector('#verse-highlights-box');
      const list = container.querySelector('#verse-highlights-list');
      if (!box || !list) return;
      box.hidden = currentHighlights.length === 0;
      box.querySelector('strong').textContent = `${escapeHtml(t('savedHighlights'))} (${currentHighlights.length})`;
      list.innerHTML = currentHighlights
        .map(
          (hl) => `
            <div style="display:flex;justify-content:space-between;gap:0.5rem;align-items:flex-start;font-size:0.84rem;">
              <div>
                <mark class="hl-${escapeHtml(hl.color)}">${escapeHtml(hl.text)}</mark>
                ${hl.source ? `<div class="pref-help" style="font-size:0.72rem;margin-top:2px;">— ${escapeHtml(hl.source)}</div>` : ''}
              </div>
              <button type="button" class="icon-btn sm" data-del-hl="${hl.id}" title="Delete Highlight">
                <i data-lucide="x"></i>
              </button>
            </div>
          `
        )
        .join('');
      ctx.refreshIcons();
    }

    renderShlokaHighlightsList();

    container.querySelector('#verse-highlights-list')?.addEventListener('click', async (e) => {
      const delBtn = e.target.closest('[data-del-hl]');
      if (!delBtn) return;
      await deleteHighlight(Number(delBtn.dataset.delHl));
      currentHighlights = await getHighlightsForShloka(k, s, shlokaObj.shloka);
      renderShlokaHighlightsList();
      ctx.showToast('Highlight removed', 'info');
    });

    container.querySelectorAll('[data-save-hl]').forEach((dotBtn) => {
      dotBtn.addEventListener('click', async () => {
        const color = dotBtn.dataset.saveHl;
        const selected = window.getSelection()?.toString().trim() || '';
        const targetText = selected || (await getLocalizedPrimaryText());
        if (!targetText) {
          ctx.showToast('Select text inside the explanation first', 'info');
          return;
        }
        await addHighlight(k, s, shlokaObj.shloka, `${kDisplayName} ${s}.${shlokaObj.shloka}`, targetText, color);
        triggerHaptic(14);
        currentHighlights = await getHighlightsForShloka(k, s, shlokaObj.shloka);
        renderShlokaHighlightsList();
        window.getSelection()?.removeAllRanges();
        ctx.showToast(`Saved ${color} highlight to Library`, 'success');
      });
    });

    container.querySelector('#interactive-sanskrit-box')?.addEventListener('click', (e) => {
      const wordBtn = e.target.closest('[data-word-dev]');
      if (wordBtn) {
        triggerHaptic(8);
        ctx.openWordLookup(wordBtn.dataset.wordDev);
      }
    });

    // Mobile Swipe Left / Right Navigation
    const swipeSurface = container.querySelector('#shloka-swipe-surface');
    let touchStartX = 0;
    let touchStartY = 0;
    swipeSurface?.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });
    swipeSurface?.addEventListener('touchend', (e) => {
      if (!e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 78 && Math.abs(dy) < 55) {
        if (dx < 0 && next) { triggerHaptic(12); ctx.navigate(`#/slok/${next.kanda}/${next.sarga}/${next.shloka}`); }
        else if (dx > 0 && prev) { triggerHaptic(12); ctx.navigate(`#/slok/${prev.kanda}/${prev.sarga}/${prev.shloka}`); }
      }
    }, { passive: true });

    // Audio Controls
    const stopBtn = container.querySelector('#audio-stop-btn');
    const loopBtn = container.querySelector('#audio-loop-btn');
    const unsubAudio = audioEngine.subscribe((state) => {
      if (stopBtn) stopBtn.disabled = !state.playing;
      if (loopBtn && typeof state.loop === 'boolean') loopBtn.classList.toggle('active', state.loop);
    });

    container.querySelector('#audio-play-both')?.addEventListener('click', async () => {
      triggerHaptic(10);
      const meaning = await getLocalizedPrimaryText();
      audioEngine.playShloka(shlokaObj, {
        mode: 'both',
        overrideTranslationText: meaning,
        overrideLang: activeLang,
        kandaName: kDisplayName
      });
    });

    container.querySelector('#audio-play-slok')?.addEventListener('click', () => {
      triggerHaptic(10);
      audioEngine.playShloka(shlokaObj, { mode: 'sanskrit', kandaName: kDisplayName });
    });

    loopBtn?.addEventListener('click', () => {
      audioEngine.setLoop(!audioEngine.loop);
      triggerHaptic(10);
      ctx.showToast(audioEngine.loop ? `${t('btnLoop')}: ON` : `${t('btnLoop')}: OFF`, 'info');
    });

    stopBtn?.addEventListener('click', () => audioEngine.stop());

    container.querySelector('#audio-rate-select')?.addEventListener('change', (e) => {
      audioEngine.setRate(Number(e.target.value));
    });

    // Safe async Bookmark & Flashcard handlers (capture btn before await)
    container.querySelector('#study-bookmark-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      bookmarked = await toggleBookmark(k, s, shlokaObj.shloka, `${kandaMeta.name_en} Sarga ${s}`);
      triggerHaptic(14);
      btn?.classList.toggle('active', bookmarked);
      const lbl = btn?.querySelector('span');
      if (lbl) lbl.textContent = bookmarked ? t('btnBookmarked') : t('btnBookmark');
      ctx.showToast(bookmarked ? `${t('btnBookmarked')}: VR ${shlokaObj.id}` : `Removed VR ${shlokaObj.id}`, 'success');
    });

    container.querySelector('#study-srs-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      await enrollShlokaInSrs(k, s, shlokaObj.shloka);
      triggerHaptic(14);
      inSrs = true;
      btn?.classList.add('active');
      const lbl = btn?.querySelector('span');
      if (lbl) lbl.textContent = t('btnInFlashcards');
      ctx.showToast(`VR ${shlokaObj.id} → ${t('tabFlashcards')}`, 'success');
    });

    container.querySelector('#study-zen-btn')?.addEventListener('click', async () => {
      const meaning = await getLocalizedPrimaryText();
      ctx.openZenRoom(shlokaObj, kDisplayName, meaning);
    });

    container.querySelector('#study-copy-btn')?.addEventListener('click', async () => {
      const meaning = await getLocalizedPrimaryText();
      const rendered = transliterateSanskrit(shlokaObj.slok, ctx.prefs.script);
      await navigator.clipboard.writeText(`${t('brandTitle')} (${kDisplayName} ${s}.${shlokaObj.shloka})\n\n${rendered}\n\n${meaning}`);
      triggerHaptic(10);
      ctx.showToast(`Copied VR ${shlokaObj.id}`, 'success');
    });

    container.querySelector('#study-share-btn')?.addEventListener('click', async () => {
      const shareUrl = window.location.href;
      if (navigator.share) {
        try {
          await navigator.share({ title: `Valmiki Ramayana ${shlokaObj.id}`, text: shlokaObj.slok, url: shareUrl });
          return;
        } catch {
          // Fallback to clipboard
        }
      }
      await navigator.clipboard.writeText(shareUrl);
      ctx.showToast('URL copied', 'success');
    });

    container.querySelector('#study-poster-btn')?.addEventListener('click', async () => {
      const meaning = await getLocalizedPrimaryText();
      ctx.openPosterStudio(shlokaObj, kDisplayName, meaning);
    });

    container.querySelector('#study-print-btn')?.addEventListener('click', () => window.print());

    // Giscus Loader
    container.querySelector('#load-giscus-btn')?.addEventListener('click', (e) => {
      const btn = e.currentTarget;
      if (btn) { btn.disabled = true; btn.textContent = 'Loaded'; }
      mountGiscusWidget(container.querySelector('#giscus-mount'), giscusRepo, `${k}-${s}-${shlokaObj.shloka}`, ctx.prefs.theme);
    });
    container.querySelector('#config-giscus-btn')?.addEventListener('click', () => ctx.openSettings());

    // Extra On-Demand Translator
    const transBtn = container.querySelector('#translate-run-btn');
    const transOut = container.querySelector('#translate-output');
    transBtn?.addEventListener('click', async () => {
      const langCode = container.querySelector('#translate-lang-select').value;
      transBtn.disabled = true;
      transOut.hidden = false;
      transOut.textContent = t('translatingText');
      try {
        const res = await translateShlokaOnDemand(shlokaObj, langCode);
        transOut.textContent = res.text;
      } catch (err) {
        transOut.textContent = err.message;
      } finally {
        transBtn.disabled = false;
      }
    });

    // Grounded AI Ramayana Scholar (Formatted Markdown + Expand/Copy + Enter submit)
    const askBtn = container.querySelector('#socratic-ask-btn');
    const askInput = container.querySelector('#socratic-question-input');
    const askBox = container.querySelector('#socratic-answer-box');

    async function runScholarAsk() {
      const apiKey = await getByokApiKey();
      if (!apiKey) { ctx.openSettings(); return; }
      const q = askInput.value.trim();
      if (!q) { askInput.focus(); return; }

      askBtn.disabled = true;
      askBox.hidden = false;
      askBox.classList.remove('expanded');
      askBox.innerHTML = `<p class="pref-help">Analyzing VR ${shlokaObj.id}...</p>`;
      askBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

      try {
        const ans = await askRamayanaScholar(shlokaObj, kandaMeta.name_en, q, apiKey);
        askBox.innerHTML = `
          <div class="pref-row-between" style="margin-bottom:0.55rem;padding-bottom:0.45rem;border-bottom:1px solid var(--border-subtle);">
            <span class="badge badge-accent">VR ${shlokaObj.id} Scholar</span>
            <div class="btn-row" style="gap:0.35rem;">
              <button type="button" class="wiki-link-btn" id="ai-expand-btn">Expand</button>
              <button type="button" class="wiki-link-btn" id="ai-copy-btn">Copy</button>
            </div>
          </div>
          <div class="ai-md-body">${renderSafeMarkdown(ans)}</div>
        `;
        askBox.querySelector('#ai-expand-btn')?.addEventListener('click', (ev) => {
          const isExp = askBox.classList.toggle('expanded');
          ev.currentTarget.textContent = isExp ? 'Compact' : 'Expand';
        });
        askBox.querySelector('#ai-copy-btn')?.addEventListener('click', async () => {
          await navigator.clipboard.writeText(ans);
          ctx.showToast('Copied scholar answer', 'success');
        });
        askBox.scrollTop = 0;
      } catch (err) {
        askBox.textContent = err.message;
      } finally {
        askBtn.disabled = false;
      }
    }

    askBtn?.addEventListener('click', runScholarAsk);
    askInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); runScholarAsk(); }
    });

    // Personal Study Notes + Markdown Preview
    const noteInput = container.querySelector('#study-note-input');
    const notePreview = container.querySelector('#study-note-preview');
    const noteStatus = container.querySelector('#note-status');
    const previewToggleBtn = container.querySelector('#toggle-note-preview');

    previewToggleBtn?.addEventListener('click', () => {
      notePreviewMode = !notePreviewMode;
      if (notePreviewMode) {
        notePreview.innerHTML = renderSafeMarkdown(noteInput.value) || `<span class="pref-help">${escapeHtml(t('noteEmpty'))}</span>`;
        notePreview.hidden = false;
        noteInput.hidden = true;
        previewToggleBtn.textContent = t('editMd');
      } else {
        notePreview.hidden = true;
        noteInput.hidden = false;
        previewToggleBtn.textContent = t('mdPreview');
      }
    });

    container.querySelector('#save-note-btn')?.addEventListener('click', async () => {
      const saved = await saveNote(k, s, shlokaObj.shloka, noteInput.value);
      triggerHaptic(10);
      noteStatus.textContent = saved ? t('noteSaved') : t('noteEmpty');
      if (notePreviewMode) {
        notePreview.innerHTML = renderSafeMarkdown(noteInput.value) || `<span class="pref-help">${escapeHtml(t('noteEmpty'))}</span>`;
      }
      ctx.showToast(saved ? t('noteSaved') : t('noteEmpty'), 'success');
    });

    container.querySelector('#clear-note-btn')?.addEventListener('click', async () => {
      noteInput.value = '';
      await saveNote(k, s, shlokaObj.shloka, '');
      noteStatus.textContent = t('noteEmpty');
      if (notePreviewMode) notePreview.innerHTML = `<span class="pref-help">${escapeHtml(t('noteEmpty'))}</span>`;
    });

    ctx.setActiveStudyShloka(shlokaObj, kDisplayName);
    ctx.refreshIcons();

    return () => {
      disconnectObserver();
      audioEngine.setNavigationHandlers({});
      audioEngine.stop();
      unsubAudio();
      ctx.setActiveStudyShloka(null, '');
    };
  } catch (err) {
    container.innerHTML = `
      <div class="container">
        <div class="empty-state">
          <h3>Could not load VR ${k}.${s}.${v}</h3>
          <p>${escapeHtml(err.message)}</p>
          <a href="#/sarga/${k}/${s}" class="btn btn-primary" style="margin-top:1rem;">Back to Sarga ${s}</a>
        </div>
      </div>
    `;
  }
}

/* ==========================================================================
   2. Personal Open Library View (#/library)
   ========================================================================== */
export async function renderLibraryView(container, ctx) {
  const [bookmarks, highlights, notes, history, cachedShlokas] = await Promise.all([
    getBookmarks(),
    getAllHighlights(),
    getAllNotes(),
    getReadingHistory(60),
    getAllCachedShlokas()
  ]);

  const activeLang = getActiveLang();
  const autoTrans = ctx.prefs.autoTranslate !== false;
  const shlokaMap = new Map(cachedShlokas.map((v) => [v.id, v]));
  const notesMap = new Map(notes.map((n) => [n.id, n]));
  let activeTab = 'bookmarks';
  let disconnectObserver = () => {};

  container.innerHTML = `
    <div class="container">
      <div class="section-head">
        <div>
          <h2>${escapeHtml(t('libraryHeading'))}</h2>
          <p>${escapeHtml(t('librarySub'))}</p>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-primary btn-sm" id="lib-share-qr" ${bookmarks.length ? '' : 'disabled'}>
            <i data-lucide="qr-code"></i>
            <span>${escapeHtml(t('btnShareQr'))}</span>
          </button>
          <button type="button" class="btn btn-secondary btn-sm" id="lib-open-backup">
            <i data-lucide="hard-drive-download"></i>
            <span>${escapeHtml(t('btnJsonBackup'))}</span>
          </button>
        </div>
      </div>

      <div class="toolbar-bar">
        <div class="chip-group" id="library-tabs">
          <button type="button" class="chip active" data-tab="bookmarks">${escapeHtml(t('tabBookmarks'))} (${bookmarks.length})</button>
          <button type="button" class="chip" data-tab="highlights">${escapeHtml(t('tabHighlights'))} (${highlights.length})</button>
          <button type="button" class="chip" data-tab="notes">${escapeHtml(t('tabNotes'))} (${notes.length})</button>
          <button type="button" class="chip" data-tab="history">${escapeHtml(t('tabHistory'))} (${history.length})</button>
        </div>

        <div class="btn-row">
          <button type="button" class="btn btn-ghost btn-sm" id="lib-export-pdf" ${bookmarks.length ? '' : 'disabled'}>PDF (Unicode)</button>
          <button type="button" class="btn btn-ghost btn-sm" id="lib-export-md" ${bookmarks.length ? '' : 'disabled'}>${escapeHtml(t('btnObsidianZip'))}</button>
          <button type="button" class="btn btn-ghost btn-sm" id="lib-export-anki" ${bookmarks.length ? '' : 'disabled'}>${escapeHtml(t('btnAnkiCsv'))}</button>
          <button type="button" class="btn btn-ghost btn-sm" id="lib-enroll-srs" ${bookmarks.length ? '' : 'disabled'}>+ SRS</button>
        </div>
      </div>

      <div class="verse-list" id="library-content"></div>
    </div>
  `;

  const contentEl = container.querySelector('#library-content');

  async function resolveBookmarkedShlokas() {
    const out = [];
    for (const bm of bookmarks) {
      const cached = shlokaMap.get(bm.id);
      if (cached) out.push(cached);
      else {
        try { out.push(await getShloka(bm.kanda, bm.sarga, bm.shloka)); } catch { /* skip */ }
      }
    }
    return out;
  }

  function renderTab() {
    disconnectObserver();

    if (activeTab === 'bookmarks') {
      if (!bookmarks.length) {
        contentEl.innerHTML = `
          <div class="empty-state" style="grid-column:1/-1;">
            <i data-lucide="bookmark"></i>
            <h3>${escapeHtml(t('tabBookmarks'))} (0)</h3>
            <p>${escapeHtml(t('librarySub'))}</p>
            <a href="#/kanda/5" class="btn btn-primary" style="margin-top:1rem;">${escapeHtml(t('btnReadSundara'))}</a>
          </div>
        `;
        ctx.refreshIcons();
        return;
      }

      contentEl.innerHTML = bookmarks
        .map((bm) => {
          const v = shlokaMap.get(bm.id);
          const trans = v ? getPrimaryTranslation(v) : null;
          const slok = v ? transliterateSanskrit(v.slok, ctx.prefs.script) : '';
          const snippet = trans ? truncateText(trans.text, 200) : '';
          const needsTrans = Boolean(trans && autoTrans && trans.lang !== activeLang);
          return `
            <article class="verse-card">
              <div class="verse-card-head">
                <a href="#/slok/${bm.kanda}/${bm.sarga}/${bm.shloka}" class="verse-ref">VR ${bm.kanda}.${bm.sarga}.${bm.shloka}</a>
                <button type="button" class="icon-btn sm" data-remove-bm="${bm.kanda}:${bm.sarga}:${bm.shloka}" title="Remove">
                  <i data-lucide="trash-2"></i>
                </button>
              </div>
              ${v ? `<p class="sanskrit-text">${escapeHtml(slok)}</p>` : ''}
              ${trans ? `<p class="translation-text" ${needsTrans ? `data-auto-translate="1" data-src-lang="${escapeHtml(trans.lang)}" data-cache-key="scard-${v.id}" data-orig-text="${escapeHtml(snippet)}"` : ''}>${escapeHtml(snippet)}</p>` : `<p class="pref-help">${escapeHtml(bm.label || '')}</p>`}
              <div class="verse-card-actions">
                <span class="pref-help">${new Date(bm.createdAt).toLocaleDateString()}</span>
                <a href="#/slok/${bm.kanda}/${bm.sarga}/${bm.shloka}" class="btn btn-secondary btn-sm">${escapeHtml(t('btnStudyArrow'))}</a>
              </div>
            </article>
          `;
        })
        .join('');
    } else if (activeTab === 'highlights') {
      if (!highlights.length) {
        contentEl.innerHTML = `
          <div class="empty-state" style="grid-column:1/-1;">
            <i data-lucide="highlighter"></i>
            <h3>${escapeHtml(t('noHighlightsTitle'))}</h3>
            <p>${escapeHtml(t('noHighlightsSub'))}</p>
          </div>
        `;
        ctx.refreshIcons();
        return;
      }

      contentEl.innerHTML = highlights
        .map(
          (hl) => `
            <article class="verse-card">
              <div class="verse-card-head">
                <a href="#/slok/${hl.kanda}/${hl.sarga}/${hl.shloka}" class="verse-ref">VR ${hl.kanda}.${hl.sarga}.${hl.shloka}</a>
                <button type="button" class="icon-btn sm" data-remove-hl="${hl.id}" title="Delete Highlight">
                  <i data-lucide="trash-2"></i>
                </button>
              </div>
              <p class="translation-text"><mark class="hl-${escapeHtml(hl.color)}">${escapeHtml(hl.text)}</mark></p>
              <div class="verse-card-actions">
                <span class="pref-help">${escapeHtml(hl.source || new Date(hl.createdAt).toLocaleDateString())}</span>
                <a href="#/slok/${hl.kanda}/${hl.sarga}/${hl.shloka}" class="btn btn-secondary btn-sm">${escapeHtml(t('btnStudyArrow'))}</a>
              </div>
            </article>
          `
        )
        .join('');
    } else if (activeTab === 'notes') {
      if (!notes.length) {
        contentEl.innerHTML = `
          <div class="empty-state" style="grid-column:1/-1;">
            <i data-lucide="notebook-pen"></i>
            <h3>${escapeHtml(t('noteEmpty'))}</h3>
            <p>${escapeHtml(t('notePlaceholder'))}</p>
          </div>
        `;
        ctx.refreshIcons();
        return;
      }

      contentEl.innerHTML = notes
        .map((n) => {
          const v = shlokaMap.get(n.id);
          const slok = v ? transliterateSanskrit(v.slok, ctx.prefs.script) : '';
          return `
            <article class="verse-card">
              <div class="verse-card-head">
                <a href="#/slok/${n.kanda}/${n.sarga}/${n.shloka}" class="verse-ref">VR ${n.kanda}.${n.sarga}.${n.shloka}</a>
                <span class="pref-help">${new Date(n.updatedAt).toLocaleDateString()}</span>
              </div>
              ${v ? `<p class="sanskrit-text" style="font-size:1rem;">${escapeHtml(truncateText(slok, 110))}</p>` : ''}
              <div class="md-preview">${renderSafeMarkdown(n.content)}</div>
              <div class="verse-card-actions">
                <span class="badge">${escapeHtml(t('notesWidgetTitle'))}</span>
                <a href="#/slok/${n.kanda}/${n.sarga}/${n.shloka}" class="btn btn-secondary btn-sm">${escapeHtml(t('btnStudyArrow'))}</a>
              </div>
            </article>
          `;
        })
        .join('');
    } else {
      if (!history.length) {
        contentEl.innerHTML = `
          <div class="empty-state" style="grid-column:1/-1;">
            <i data-lucide="history"></i>
            <h3>${escapeHtml(t('tabHistory'))} (0)</h3>
            <p>${escapeHtml(t('kandasSub'))}</p>
          </div>
        `;
        ctx.refreshIcons();
        return;
      }

      contentEl.innerHTML = history
        .map((h) => {
          const v = shlokaMap.get(h.id);
          const trans = v ? getPrimaryTranslation(v) : null;
          const slok = v ? transliterateSanskrit(v.slok, ctx.prefs.script) : '';
          const snippet = trans ? truncateText(trans.text, 160) : '';
          const needsTrans = Boolean(trans && autoTrans && trans.lang !== activeLang);
          return `
            <article class="verse-card">
              <div class="verse-card-head">
                <a href="#/slok/${h.kanda}/${h.sarga}/${h.shloka}" class="verse-ref">VR ${h.kanda}.${h.sarga}.${h.shloka}</a>
                <span class="mono-badge">${h.readCount || 1}x</span>
              </div>
              ${v ? `<p class="sanskrit-text" style="font-size:1.02rem;">${escapeHtml(slok)}</p>` : ''}
              ${trans ? `<p class="translation-text" ${needsTrans ? `data-auto-translate="1" data-src-lang="${escapeHtml(trans.lang)}" data-cache-key="scard-${v.id}" data-orig-text="${escapeHtml(snippet)}"` : ''}>${escapeHtml(snippet)}</p>` : ''}
              <div class="verse-card-actions">
                <span class="pref-help">${new Date(h.readAt).toLocaleString()}</span>
                <a href="#/slok/${h.kanda}/${h.sarga}/${h.shloka}" class="btn btn-secondary btn-sm">${escapeHtml(t('btnStudyArrow'))}</a>
              </div>
            </article>
          `;
        })
        .join('');
    }

    disconnectObserver = observeAutoTranslations(contentEl, activeLang, autoTrans);
    ctx.refreshIcons();
  }

  renderTab();

  container.querySelector('#library-tabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    activeTab = btn.dataset.tab;
    container.querySelectorAll('#library-tabs .chip').forEach((c) => c.classList.toggle('active', c === btn));
    renderTab();
  });

  contentEl.addEventListener('click', async (e) => {
    const rmBm = e.target.closest('[data-remove-bm]');
    if (rmBm) {
      const [bk, bs, bv] = rmBm.dataset.removeBm.split(':').map(Number);
      await toggleBookmark(bk, bs, bv);
      ctx.showToast(`Removed VR ${bk}.${bs}.${bv}`, 'info');
      renderLibraryView(container, ctx);
      return;
    }

    const rmHl = e.target.closest('[data-remove-hl]');
    if (rmHl) {
      await deleteHighlight(Number(rmHl.dataset.removeHl));
      ctx.showToast('Highlight removed', 'info');
      renderLibraryView(container, ctx);
    }
  });

  container.querySelector('#lib-share-qr')?.addEventListener('click', () => {
    const ids = bookmarks.map((b) => b.id);
    const shareUrl = encodeSharedCollection(t('tabBookmarks'), ids);
    ctx.openQrShare(`${t('btnShareQr')} (${ids.length})`, shareUrl);
  });

  container.querySelector('#lib-export-pdf')?.addEventListener('click', async () => {
    try {
      const objs = await resolveBookmarkedShlokas();
      openUnicodePrintBooklet(`${t('brandTitle')} — ${t('tabBookmarks')}`, objs, { script: ctx.prefs.script });
    } catch (err) {
      ctx.showToast(err.message, 'error');
    }
  });

  container.querySelector('#lib-export-md')?.addEventListener('click', async () => {
    try {
      const objs = await resolveBookmarkedShlokas();
      await exportObsidianMarkdownZip(objs, notesMap);
      ctx.showToast('Obsidian ZIP exported', 'success');
    } catch (err) {
      ctx.showToast(err.message, 'error');
    }
  });

  container.querySelector('#lib-export-anki')?.addEventListener('click', async () => {
    const objs = await resolveBookmarkedShlokas();
    exportAnkiFlashcardsCsv(objs);
    ctx.showToast('Anki CSV exported', 'success');
  });

  container.querySelector('#lib-enroll-srs')?.addEventListener('click', async () => {
    for (const bm of bookmarks) await enrollShlokaInSrs(bm.kanda, bm.sarga, bm.shloka);
    triggerHaptic(14);
    ctx.showToast(`+${bookmarks.length} → ${t('tabFlashcards')}`, 'success');
  });

  container.querySelector('#lib-open-backup')?.addEventListener('click', () => ctx.openSettings());
  ctx.refreshIcons();

  return () => disconnectObserver();
}

/* ==========================================================================
   3. 7-Kanda Analytics & 365-Day Study Heatmap (#/analytics)
   ========================================================================== */
export async function renderAnalyticsView(container, ctx) {
  const dailyGoal = Number(ctx.prefs.dailyGoal) || 10;
  const [stats, progressMap, kandas, syncedSet, heatmapMap, todayStats] = await Promise.all([
    getVaultStats(),
    getKandaProgressMap(),
    getKandas(),
    getSyncedKandasSet(),
    getStudyHeatmapData(),
    getTodayStudyStats(dailyGoal)
  ]);

  const activeLang = getActiveLang();
  const masteryPct = stats.totalShlokas ? ((stats.readCount / stats.totalShlokas) * 100).toFixed(1) : '0.0';

  const today = new Date();
  const heatCells = [];
  let activeDays = 0;
  let totalSessions = 0;
  for (let offset = 363; offset >= 0; offset--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const key = getLocalDateKey(d);
    const count = heatmapMap.get(key) || 0;
    if (count > 0) { activeDays++; totalSessions += count; }
    const level = count === 0 ? '' : count <= 3 ? 'l1' : count <= 10 ? 'l2' : count <= 25 ? 'l3' : 'l4';
    heatCells.push(`<span class="heat-cell ${level}" title="${key}: ${count}"></span>`);
  }

  container.innerHTML = `
    <div class="container">
      <div class="section-head">
        <div>
          <h2>${escapeHtml(t('analyticsHeading'))}</h2>
          <p>${escapeHtml(t('analyticsSub'))}</p>
        </div>
        ${
          !stats.isComplete
            ? `<button type="button" class="btn btn-primary btn-sm" id="analytics-sync-btn">
                 <i data-lucide="download-cloud"></i>
                 <span>${escapeHtml(t('btnSyncVault'))}</span>
               </button>`
            : `<span class="badge badge-accent">${escapeHtml(t('btnVaultReady'))}</span>`
        }
      </div>

      <div class="kpi-strip" style="margin-top:0;padding:1.25rem;background:var(--bg-surface);border:1px solid var(--border-subtle);border-radius:var(--radius-lg);">
        <div class="kpi-item">
          <span class="kpi-value">${stats.syncedKandasCount} / 7</span>
          <span class="kpi-label">${escapeHtml(t('offlineKandasLabel'))} (${stats.cachedShlokas.toLocaleString()})</span>
        </div>
        <div class="kpi-item">
          <span class="kpi-value">${stats.readCount} (${masteryPct}%)</span>
          <span class="kpi-label">${escapeHtml(t('kpiStudied'))}</span>
        </div>
        <div class="kpi-item">
          <span class="kpi-value">${todayStats.streakDays}d (${todayStats.todayCount}/${todayStats.dailyGoal})</span>
          <span class="kpi-label">${escapeHtml(t('streakTodayLabel'))}</span>
        </div>
        <div class="kpi-item">
          <span class="kpi-value">${stats.bookmarksCount} / ${stats.highlightsCount}</span>
          <span class="kpi-label">${escapeHtml(t('bookmarksHighlightsLabel'))}</span>
        </div>
      </div>

      <section class="panel-card" style="margin-top:1.2rem;">
        <div class="pref-row-between" style="flex-wrap:wrap;margin-bottom:0.65rem;">
          <div>
            <h3>${escapeHtml(t('heatmapTitle'))}</h3>
            <p class="pref-help">${totalSessions} reads · ${activeDays} active days</p>
          </div>
          <div class="btn-row" style="gap:0.3rem;">
            <span class="heat-cell"></span>
            <span class="heat-cell l1"></span>
            <span class="heat-cell l2"></span>
            <span class="heat-cell l3"></span>
            <span class="heat-cell l4"></span>
          </div>
        </div>
        <div class="heatmap-wrap">
          <div class="heatmap-grid">${heatCells.join('')}</div>
        </div>
      </section>

      <section class="panel-card" style="margin-top:1.25rem;">
        <h3>${escapeHtml(t('chartDistTitle'))}</h3>
        <div class="chart-box" style="margin-top:0.85rem;">
          <canvas id="chart-kanda-dist"></canvas>
        </div>
      </section>

      <section class="panel-card" style="margin-top:1.25rem;">
        <div class="pref-row-between">
          <h3>${escapeHtml(t('masteryTitle'))}</h3>
          <span class="mono-badge">${masteryPct}%</span>
        </div>
        <div class="mastery-grid">
          ${kandas
            .map((kObj) => {
              const k = Number(kObj.kanda);
              const p = progressMap.get(k) || { readCount: 0, total: kObj.shlokas_count, percent: 0 };
              const kLabel = getLocalizedKandaName(k, kObj);
              const isSynced = syncedSet.has(k);
              return `
                <a href="#/kanda/${k}" class="mastery-tile">
                  <div class="pref-row-between">
                    <strong style="font-size:0.88rem;">${escapeHtml(kLabel)}</strong>
                    <span class="mono-badge">${p.percent}%</span>
                  </div>
                  <span class="pref-help">${kObj.sargas_count} ${escapeHtml(t('sargasLabel'))} ${isSynced ? '· Offline Ready' : ''}</span>
                  <div class="mini-progress" style="width:100%;margin-top:0.2rem;">
                    <span style="width:${p.percent}%"></span>
                  </div>
                  <span class="pref-help">${p.readCount} / ${p.total.toLocaleString()}</span>
                </a>
              `;
            })
            .join('')}
        </div>
      </section>
    </div>
  `;

  const charts = [];

  if (window.Chart && kandas.length) {
    const styles = getComputedStyle(document.documentElement);
    const accent = styles.getPropertyValue('--accent').trim() || '#f59e0b';
    const secondary = styles.getPropertyValue('--secondary-accent').trim() || '#38bdf8';
    const textMuted = styles.getPropertyValue('--text-secondary').trim() || '#a1a1b5';
    const gridColor = styles.getPropertyValue('--border-subtle').trim() || '#1f1f29';

    const ctx1 = container.querySelector('#chart-kanda-dist').getContext('2d');
    charts.push(
      new window.Chart(ctx1, {
        type: 'bar',
        data: {
          labels: kandas.map((kObj) => kObj.name_en.replace(' Kanda', '')),
          datasets: [
            {
              label: t('shlokasLabel'),
              data: kandas.map((kObj) => kObj.shlokas_count),
              backgroundColor: 'rgba(245, 158, 11, 0.28)',
              borderColor: accent,
              borderWidth: 1,
              borderRadius: 6
            },
            {
              label: t('kpiStudied'),
              data: kandas.map((kObj) => progressMap.get(Number(kObj.kanda))?.readCount || 0),
              backgroundColor: secondary,
              borderRadius: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: textMuted } } },
          scales: {
            x: { ticks: { color: textMuted }, grid: { color: gridColor } },
            y: { ticks: { color: textMuted }, grid: { color: gridColor }, beginAtZero: true }
          }
        }
      })
    );
  }

  container.querySelector('#analytics-sync-btn')?.addEventListener('click', async () => {
    await ctx.triggerVaultSync();
    renderAnalyticsView(container, ctx);
  });

  ctx.refreshIcons();

  return () => charts.forEach((c) => c.destroy());
}