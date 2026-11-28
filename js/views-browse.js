/**
 * views-browse.js (Valmiki Ramayana Enterprise v1.0)
 * Renders Core Browsing Views:
 *  - Home Dashboard (#/) with Panchang, Onboarding, Continue/Random, Goal Ring, SOTD & 7 Kandas Bento
 *  - Kanda Sarga Directory (#/kanda/:k) with Key Sargas Spotlight & 1-Click Kanda Offline Sync
 *  - Sarga Reader (#/sarga/:k/:s) with Parayana Book Mode, Auto-Scroll Teleprompter & Academic Exports
 *  - Global Search (#/search) with Voice Mic, 108-Character Matches & 7-Kanda Concordance Chart
 */

import {
  getAllNotes,
  getBookmarks,
  getCatalogIndex,
  getKandaMeta,
  getKandaProgressMap,
  getKandas,
  getLastReadShloka,
  getPrimaryTranslation,
  getRandomShlokaRef,
  getSargaShlokas,
  getSyncedKandasSet,
  getTodayStudyStats,
  getVaultStats,
  syncKandaOffline,
  toggleBookmark
} from './data-engine.js';

import {
  escapeHtml,
  getAdjacentSargas,
  highlightQuery,
  invalidateSearchIndex,
  loadShlokaOfTheDay,
  searchScripture,
  truncateText
} from './features-engine.js';

import {
  exportAnkiFlashcardsCsv,
  exportObsidianMarkdownZip,
  transliterateSanskrit
} from './pro-engines.js';

import {
  getActiveLang,
  getActiveLangMeta,
  getLocalizedKandaName,
  getLocalizedKandaSubtitle,
  observeAutoTranslations,
  t,
  translateContent
} from './i18n.js';

import {
  KEY_SARGAS_BY_KANDA,
  computeDailyPanchang,
  estimateSargaReadMinutes,
  isVoiceSearchSupported,
  openUnicodePrintBooklet,
  startVoiceSearch,
  triggerHaptic
} from './v3-native.js';

/* ==========================================================================
   1. Home Dashboard View (#/)
   ========================================================================== */
export async function renderHomeView(container, ctx) {
  const activeLang = getActiveLang();
  const autoTrans = ctx.prefs.autoTranslate !== false;
  const dailyGoal = Number(ctx.prefs.dailyGoal) || 10;

  container.innerHTML = `
    <div class="container">
      <div class="boot-skeleton">
        <div class="skeleton-line lg"></div>
        <div class="skeleton-line md"></div>
        <div class="skeleton-grid">
          <div class="skeleton-card"></div>
          <div class="skeleton-card"></div>
          <div class="skeleton-card"></div>
        </div>
      </div>
    </div>
  `;

  try {
    const [catalog, stats, progressMap, syncedKandas, lastRead, todayStats, sotd] = await Promise.all([
      getCatalogIndex(),
      getVaultStats(),
      getKandaProgressMap(),
      getSyncedKandasSet(),
      getLastReadShloka().catch(() => null),
      getTodayStudyStats(dailyGoal).catch(() => ({ todayCount: 0, dailyGoal, goalPct: 0, streakDays: 0 })),
      loadShlokaOfTheDay().catch(() => null)
    ]);

    const kandas = catalog.kandas || [];
    const panchangStr = computeDailyPanchang(new Date(), activeLang);

    const sotdKandaMeta = sotd ? kandas.find((k) => Number(k.kanda) === sotd.kanda) : null;
    const sotdKandaName = sotdKandaMeta ? getLocalizedKandaName(sotdKandaMeta.kanda, sotdKandaMeta) : '';
    const sotdTrans = sotd ? getPrimaryTranslation(sotd) : null;
    const sotdRenderedSlok = sotd ? transliterateSanskrit(sotd.slok, ctx.prefs.script) : '';
    const sotdNeedsTrans = Boolean(sotd && sotdTrans && autoTrans && sotdTrans.lang !== activeLang);

    const ringRadius = 18;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const ringOffset = ringCircumference * (1 - todayStats.goalPct / 100);

    container.innerHTML = `
      <div class="container">
        <!-- Daily Panchang Pill -->
        <div class="panchang-pill">
          <i data-lucide="calendar" style="width:14px;height:14px;color:var(--accent);"></i>
          <span>${escapeHtml(panchangStr)}</span>
        </div>

        ${
          !localStorage.getItem('ramayana_onboarded_v1')
            ? `
              <section class="onboarding-card" id="welcome-onboarding-card">
                <div>
                  <strong style="font-size:0.98rem;">${escapeHtml(t('onboardTitle'))}</strong>
                  <p class="pref-help">${escapeHtml(t('onboardDesc'))}</p>
                </div>
                <div class="btn-row">
                  <button type="button" class="btn btn-primary btn-sm" id="onboard-sundara-btn">${escapeHtml(t('btnReadSundara'))}</button>
                  <button type="button" class="btn btn-secondary btn-sm" id="onboard-prefs-btn">${escapeHtml(t('btnLangTheme'))}</button>
                  <button type="button" class="btn btn-ghost btn-sm" id="onboard-dismiss-btn">${escapeHtml(t('btnGotIt'))}</button>
                </div>
              </section>
            `
            : ''
        }

        <!-- Hero Section -->
        <section class="hero">
          <div class="hero-grid">
            <div>
              <span class="hero-eyebrow">${escapeHtml(t('heroEyebrow'))}</span>
              <h1>
                श्रीमद्वाल्मीकिरामायणम्<br>
                <span>${escapeHtml(t('brandTitle'))}</span>
              </h1>
              <p class="hero-desc">${escapeHtml(t('heroDesc'))}</p>

              <div class="hero-cta">
                <a href="#/kanda/1" class="btn btn-primary">
                  <i data-lucide="book-open"></i>
                  <span>${escapeHtml(t('btnStartReading'))}</span>
                </a>
                <a href="#/kanda/5" class="btn btn-secondary">
                  <i data-lucide="flame"></i>
                  <span>${escapeHtml(t('btnSundaraQuick'))}</span>
                </a>
                <a href="#/explore" class="btn btn-secondary">
                  <i data-lucide="compass"></i>
                  <span>${escapeHtml(t('btnProHub'))}</span>
                </a>
                <button type="button" class="btn btn-ghost" id="home-sync-btn">
                  <i data-lucide="download-cloud"></i>
                  <span>${stats.isComplete ? escapeHtml(t('btnVaultReady')) : `${escapeHtml(t('btnSyncOffline'))} (${stats.syncedKandasCount}/7)`}</span>
                </button>
              </div>

              <div class="kpi-strip">
                <div class="kpi-item">
                  <span class="kpi-value">7</span>
                  <span class="kpi-label">${escapeHtml(t('kpiKandas'))}</span>
                </div>
                <div class="kpi-item">
                  <span class="kpi-value">${(catalog.total_sargas || 648).toLocaleString()}</span>
                  <span class="kpi-label">${escapeHtml(t('kpiSargas'))}</span>
                </div>
                <div class="kpi-item">
                  <span class="kpi-value">${(catalog.total_shlokas || 23291).toLocaleString()}</span>
                  <span class="kpi-label">${escapeHtml(t('kpiShlokas'))}</span>
                </div>
                <div class="kpi-item">
                  <span class="kpi-value">${stats.readCount}</span>
                  <span class="kpi-label">${escapeHtml(t('kpiStudied'))}</span>
                </div>
              </div>
            </div>

            <!-- Shloka of the Day Card -->
            <div class="votd-card" id="votd-card">
              ${
                sotd
                  ? `
                    <div class="votd-head">
                      <span class="badge badge-accent">${escapeHtml(t('votdBadge'))}</span>
                      <span class="mono-badge">VR ${sotd.kanda}.${sotd.sarga}.${sotd.shloka}</span>
                    </div>
                    <p class="sanskrit-text">${escapeHtml(sotdRenderedSlok)}</p>
                    <p
                      class="votd-meaning"
                      id="votd-meaning-text"
                      ${sotdNeedsTrans ? `data-auto-translate="1" data-src-lang="${escapeHtml(sotdTrans.lang)}" data-cache-key="sotd-${sotd.id}" data-orig-text="${escapeHtml(truncateText(sotdTrans.text, 240))}"` : ''}
                    >${escapeHtml(truncateText(sotdTrans.text, 240))}</p>
                    <div class="btn-row" data-trans-status style="margin-bottom:0.55rem;"></div>
                    <div class="pref-row-between" style="flex-wrap:wrap;gap:0.5rem;">
                      <span class="pref-help">${escapeHtml(sotdKandaName)} · ${escapeHtml(t('sargaLabel'))} ${sotd.sarga}</span>
                      <div class="btn-row" style="gap:0.45rem;">
                        <a href="#/slok/${sotd.kanda}/${sotd.sarga}/${sotd.shloka}" class="btn btn-primary btn-sm">
                          <span>${escapeHtml(t('btnStudyShloka'))}</span>
                          <i data-lucide="arrow-right"></i>
                        </a>
                        <button type="button" class="btn btn-ghost btn-sm" id="votd-poster-btn" title="${escapeHtml(t('btnPoster'))}">
                          <i data-lucide="image"></i>
                        </button>
                      </div>
                    </div>
                  `
                  : `<p class="pref-help">Select any Kanda below to begin reading.</p>`
              }
            </div>
          </div>
        </section>

        <!-- Action Strip: Continue Reading + Random Shloka + Daily Goal Ring -->
        <div class="quick-strip">
          <div class="quick-card">
            <div>
              <div class="pref-label">${escapeHtml(t('continueReading'))}</div>
              <strong style="font-size:0.95rem;">
                ${
                  lastRead
                    ? `VR ${lastRead.kanda}.${lastRead.sarga}.${lastRead.shloka}`
                    : `${getLocalizedKandaName(1)} · ${t('sargaLabel')} 1, ${t('shlokaLabel')} 1`
                }
              </strong>
              <p class="pref-help">
                ${lastRead ? new Date(lastRead.readAt).toLocaleDateString() : t('beginSamkshepa')}
              </p>
            </div>
            <div class="btn-row">
              <a href="${lastRead ? `#/slok/${lastRead.kanda}/${lastRead.sarga}/${lastRead.shloka}` : '#/slok/1/1/1'}" class="btn btn-primary btn-sm">
                <i data-lucide="play"></i>
                <span>${escapeHtml(t('btnResume'))}</span>
              </a>
              <button type="button" class="btn btn-secondary btn-sm" id="home-random-btn">
                <i data-lucide="shuffle"></i>
                <span>${escapeHtml(t('randomShloka'))}</span>
              </button>
            </div>
          </div>

          <a href="#/analytics" class="quick-card" style="text-decoration:none;">
            <div style="display:flex;align-items:center;gap:0.85rem;">
              <div class="goal-ring-wrap">
                <svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true">
                  <circle class="goal-ring-bg" cx="23" cy="23" r="${ringRadius}"></circle>
                  <circle
                    class="goal-ring-fill"
                    cx="23" cy="23" r="${ringRadius}"
                    stroke-dasharray="${ringCircumference.toFixed(1)}"
                    stroke-dashoffset="${ringOffset.toFixed(1)}"
                  ></circle>
                </svg>
                <span>${todayStats.todayCount}/${todayStats.dailyGoal}</span>
              </div>
              <div>
                <div class="pref-label">${escapeHtml(t('dailyGoalTitle'))}</div>
                <strong style="font-size:0.95rem;">${todayStats.streakDays}d ${escapeHtml(t('streakLabel'))}</strong>
                <p class="pref-help">${todayStats.goalPct}% ${escapeHtml(t('todayViewAnalytics'))}</p>
              </div>
            </div>
          </a>
        </div>

        <!-- 7 Kandas Bento Grid -->
        <div class="section-head">
          <div>
            <h2>${escapeHtml(t('kandasHeading'))}</h2>
            <p>${escapeHtml(t('kandasSub'))}</p>
          </div>
          <a href="#/explore?tab=characters" class="btn btn-secondary btn-sm">
            <i data-lucide="users"></i>
            <span>${escapeHtml(t('tabCharacters'))}</span>
          </a>
        </div>

        <div class="chapter-grid" id="kanda-grid">
          ${kandas
            .map((kObj) => {
              const k = Number(kObj.kanda);
              const prog = progressMap.get(k) || { readCount: 0, total: kObj.shlokas_count, percent: 0 };
              const isSynced = syncedKandas.has(k);
              const displayTitle = getLocalizedKandaName(k, kObj);
              const localizedSub = getLocalizedKandaSubtitle(k, kObj);
              const subNeedsTrans = autoTrans && !['en', 'hi', 'gu'].includes(activeLang);
              return `
                <a href="#/kanda/${k}" class="chapter-card">
                  <div class="chapter-card-top">
                    <span class="chapter-num">${escapeHtml(t('kandaLabel'))} ${k}</span>
                    <div class="btn-row" style="gap:0.35rem;">
                      ${isSynced ? `<span class="badge badge-accent">${escapeHtml(t('vaultLabel'))}</span>` : ''}
                      <span class="mono-badge">${kObj.sargas_count} ${escapeHtml(t('sargasLabel'))}</span>
                    </div>
                  </div>
                  <div class="chapter-name-sa">${escapeHtml(displayTitle)}</div>
                  <p
                    class="chapter-summary"
                    ${subNeedsTrans ? `data-auto-translate="1" data-src-lang="en" data-cache-key="kanda-sub-${k}" data-orig-text="${escapeHtml(kObj.subtitle)}"` : ''}
                  >${escapeHtml(localizedSub)}</p>
                  <div class="chapter-foot">
                    <span>${kObj.shlokas_count.toLocaleString()} ${escapeHtml(t('shlokasLabel'))} · ${prog.readCount} ${escapeHtml(t('studiedLabel'))}</span>
                    <span class="mini-progress"><span style="width:${prog.percent}%"></span></span>
                  </div>
                </a>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    const stopObserver = observeAutoTranslations(container, activeLang, autoTrans);

    const dismissOnboarding = () => {
      localStorage.setItem('ramayana_onboarded_v1', '1');
      container.querySelector('#welcome-onboarding-card')?.remove();
    };
    container.querySelector('#onboard-dismiss-btn')?.addEventListener('click', dismissOnboarding);
    container.querySelector('#onboard-prefs-btn')?.addEventListener('click', () => {
      dismissOnboarding();
      ctx.openSettings();
    });
    container.querySelector('#onboard-sundara-btn')?.addEventListener('click', () => {
      dismissOnboarding();
      ctx.navigate('#/kanda/5');
    });

    container.querySelector('#home-sync-btn')?.addEventListener('click', async () => {
      await ctx.triggerVaultSync();
      renderHomeView(container, ctx);
    });

    container.querySelector('#home-random-btn')?.addEventListener('click', async () => {
      triggerHaptic(10);
      const ref = await getRandomShlokaRef();
      ctx.navigate(`#/slok/${ref.kanda}/${ref.sarga}/${ref.shloka}`);
    });

    container.querySelector('#votd-poster-btn')?.addEventListener('click', () => {
      if (!sotd) return;
      const displayedText = container.querySelector('#votd-meaning-text')?.textContent?.trim() || '';
      ctx.openPosterStudio(sotd, sotdKandaName, displayedText);
    });

    ctx.refreshIcons();
    return () => stopObserver();
  } catch (err) {
    container.innerHTML = `
      <div class="container">
        <div class="empty-state">
          <h3>Could not load Ramayana catalog</h3>
          <p>${escapeHtml(err.message)}</p>
          <button type="button" class="btn btn-primary" style="margin-top:1rem;" id="retry-home">Retry</button>
        </div>
      </div>
    `;
    container.querySelector('#retry-home')?.addEventListener('click', () => renderHomeView(container, ctx));
  }
}

/* ==========================================================================
   2. Kanda Sarga Directory View (#/kanda/:k)
   ========================================================================== */
export async function renderKandaView(container, kandaNum, ctx) {
  const k = Math.max(1, Math.min(7, Number(kandaNum) || 1));
  const activeLang = getActiveLang();
  const autoTrans = ctx.prefs.autoTranslate !== false;

  container.innerHTML = `
    <div class="container">
      <div class="boot-skeleton">
        <div class="skeleton-line lg"></div>
        <div class="skeleton-grid">
          <div class="skeleton-card"></div>
          <div class="skeleton-card"></div>
          <div class="skeleton-card"></div>
        </div>
      </div>
    </div>
  `;

  try {
    const [kandaMeta, syncedSet, progressMap] = await Promise.all([
      getKandaMeta(k),
      getSyncedKandasSet(),
      getKandaProgressMap()
    ]);

    const sargas = kandaMeta.sargas || [];
    let isSynced = syncedSet.has(k);
    const prog = progressMap.get(k) || { readCount: 0, total: kandaMeta.shlokas_count, percent: 0 };
    const kDisplayTitle = getLocalizedKandaName(k, kandaMeta);
    const keySargas = KEY_SARGAS_BY_KANDA[k] || [];
    let disconnectObserver = () => {};

    container.innerHTML = `
      <div class="container">
        <div class="stepper-bar">
          ${
            k > 1
              ? `<a href="#/kanda/${k - 1}" class="btn btn-secondary btn-sm"><i data-lucide="arrow-left"></i><span>${escapeHtml(t('kandaLabel'))} ${k - 1}</span></a>`
              : `<span class="btn btn-ghost btn-sm" style="opacity:0.4;pointer-events:none;">${escapeHtml(t('kandaLabel'))} 1</span>`
          }
          <div class="breadcrumb" style="margin:0;">
            <a href="#/">${escapeHtml(t('homeBreadcrumb'))}</a>
            <span>/</span>
            <strong>${escapeHtml(kDisplayTitle)}</strong>
          </div>
          ${
            k < 7
              ? `<a href="#/kanda/${k + 1}" class="btn btn-secondary btn-sm"><span>${escapeHtml(t('kandaLabel'))} ${k + 1}</span><i data-lucide="arrow-right"></i></a>`
              : `<span class="btn btn-ghost btn-sm" style="opacity:0.4;pointer-events:none;">${escapeHtml(t('kandaLabel'))} 7</span>`
          }
        </div>

        <section class="chapter-banner">
          <div class="pref-row-between" style="flex-wrap:wrap;gap:0.75rem;margin-bottom:0.65rem;">
            <div class="btn-row">
              <span class="badge badge-accent">${escapeHtml(t('kandaLabel'))} ${k}</span>
              <span class="mono-badge">${sargas.length} ${escapeHtml(t('sargasLabel'))}</span>
              <span class="mono-badge">${(kandaMeta.shlokas_count || 0).toLocaleString()} ${escapeHtml(t('shlokasLabel'))}</span>
              <span class="badge">${prog.readCount} ${escapeHtml(t('studiedLabel'))}</span>
            </div>
            <div class="btn-row">
              <a href="#/sarga/${k}/1" class="btn btn-primary btn-sm">
                <i data-lucide="book-open"></i>
                <span>${escapeHtml(t('btnStartSarga1'))}</span>
              </a>
              <button type="button" class="btn btn-secondary btn-sm" id="kanda-offline-btn">
                <i data-lucide="${isSynced ? 'check-circle-2' : 'download-cloud'}"></i>
                <span>${escapeHtml(isSynced ? t('btnSavedOffline') : t('btnDownloadKanda'))}</span>
              </button>
            </div>
          </div>

          <h1 style="font-family:var(--font-sanskrit);font-size:clamp(1.6rem,4vw,2.25rem);color:var(--accent-hover);margin-bottom:0.25rem;">
            ${escapeHtml(kDisplayTitle)}
          </h1>
          <p
            class="pref-help"
            style="font-size:0.94rem;color:var(--text-secondary);"
            ${autoTrans && !['en', 'hi', 'gu'].includes(activeLang) ? `data-auto-translate="1" data-src-lang="en" data-cache-key="kanda-sub-${k}" data-orig-text="${escapeHtml(kandaMeta.subtitle)}"` : ''}
          >${escapeHtml(getLocalizedKandaSubtitle(k, kandaMeta))}</p>

          ${
            keySargas.length
              ? `
                <div class="key-verses-strip">
                  <span class="pref-label" style="margin-right:0.25rem;">${escapeHtml(t('keySargasLabel'))}</span>
                  ${keySargas
                    .map((ks) => `<a href="#/sarga/${k}/${ks.sarga}" class="chip active" ${autoTrans && activeLang !== 'en' ? `data-auto-translate="1" data-src-lang="en" data-cache-key="ks-${k}-${ks.sarga}" data-orig-text="${escapeHtml(ks.label)}"` : ''}>${escapeHtml(ks.label)}</a>`)
                    .join('')}
                </div>
              `
              : ''
          }
        </section>

        <!-- Sarga Filter Bar -->
        <div class="toolbar-bar">
          <input
            type="search"
            id="sarga-filter-input"
            class="text-input"
            style="max-width:420px;"
            placeholder="${escapeHtml(t('filterSargaPlaceholder'))}"
          >
          <span class="pref-help" id="sarga-filter-count">${sargas.length} / ${sargas.length} ${escapeHtml(t('shownLabel'))}</span>
        </div>

        <div class="sarga-grid" id="sarga-grid"></div>
      </div>
    `;

    const gridEl = container.querySelector('#sarga-grid');
    const countEl = container.querySelector('#sarga-filter-count');

    function renderSargaList(filterQuery = '') {
      disconnectObserver();
      const q = filterQuery.trim().toLowerCase();
      const filtered = !q
        ? sargas
        : sargas.filter((s) =>
            `${s.sarga} sarga ${s.sarga} ${s.summary || ''}`.toLowerCase().includes(q)
          );

      countEl.textContent = `${filtered.length} / ${sargas.length} ${t('shownLabel')}`;

      if (!filtered.length) {
        gridEl.innerHTML = `
          <div class="empty-state" style="grid-column:1/-1;">
            <h3>${escapeHtml(t('noMatchesTitle'))}</h3>
            <p>${escapeHtml(t('noMatchesSub'))}</p>
          </div>
        `;
        return;
      }

      gridEl.innerHTML = filtered
        .map((s) => `
          <a href="#/sarga/${k}/${s.sarga}" class="sarga-card">
            <div class="pref-row-between">
              <span class="verse-ref">${escapeHtml(t('sargaLabel'))} ${s.sarga}</span>
              <span class="mono-badge">${s.shlokas} ${escapeHtml(t('shlokasLabel'))}</span>
            </div>
            ${
              s.summary
                ? `<p class="sarga-summary" ${autoTrans && activeLang !== 'en' ? `data-auto-translate="1" data-src-lang="en" data-cache-key="sarga-sum-${k}.${s.sarga}" data-orig-text="${escapeHtml(truncateText(s.summary, 140))}"` : ''}>${escapeHtml(truncateText(s.summary, 140))}</p>`
                : `<p class="pref-help">~${estimateSargaReadMinutes(s.shlokas)} ${escapeHtml(t('minRead'))} · ${escapeHtml(t('sargaLabel'))} ${s.sarga}</p>`
            }
            <div class="pref-row-between" style="margin-top:auto;padding-top:0.35rem;font-size:0.78rem;color:var(--text-muted);">
              <span>${escapeHtml(t('shlokaLabel'))} 1–${s.shlokas}</span>
              <span style="color:var(--accent);font-weight:600;">${escapeHtml(t('readArrow'))}</span>
            </div>
          </a>
        `)
        .join('');

      disconnectObserver = observeAutoTranslations(container, activeLang, autoTrans);
      ctx.refreshIcons();
    }

    renderSargaList();

    container.querySelector('#sarga-filter-input')?.addEventListener('input', (e) => {
      renderSargaList(e.target.value);
    });

    container.querySelector('#kanda-offline-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const lbl = btn?.querySelector('span');
      if (btn) btn.disabled = true;
      try {
        const res = await syncKandaOffline(k, ({ percent }) => {
          if (lbl) lbl.textContent = `Saving ${percent}%...`;
        });
        invalidateSearchIndex();
        isSynced = true;
        triggerHaptic(14);
        if (lbl) lbl.textContent = 'Saved Offline';
        ctx.showToast(`${kandaMeta.name_en} (${res.synced.toLocaleString()} shlokas) saved offline!`, 'success');
        ctx.updateVaultBadge();
      } catch (err) {
        if (lbl) lbl.textContent = `Download ${kandaMeta.name_en} Offline`;
        ctx.showToast(`Sync failed: ${err.message}`, 'error');
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    ctx.refreshIcons();
    return () => disconnectObserver();
  } catch (err) {
    container.innerHTML = `
      <div class="container">
        <div class="empty-state">
          <h3>Could not load Kanda ${k}</h3>
          <p>${escapeHtml(err.message)}</p>
          <a href="#/" class="btn btn-primary" style="margin-top:1rem;">${escapeHtml(t('homeBreadcrumb'))}</a>
        </div>
      </div>
    `;
  }
}

/* ==========================================================================
   3. Sarga Reader View (#/sarga/:k/:s) + Parayana Book Mode & Teleprompter
   ========================================================================== */
export async function renderSargaView(container, kandaNum, sargaNum, ctx) {
  const k = Math.max(1, Math.min(7, Number(kandaNum) || 1));
  const s = Math.max(1, Number(sargaNum) || 1);
  const activeLang = getActiveLang();
  const autoTrans = ctx.prefs.autoTranslate !== false;

  container.innerHTML = `
    <div class="container">
      <div class="boot-skeleton">
        <div class="skeleton-line lg"></div>
        <div class="skeleton-card" style="height:200px;margin-bottom:1rem;"></div>
        <div class="skeleton-grid">
          <div class="skeleton-card"></div>
          <div class="skeleton-card"></div>
        </div>
      </div>
    </div>
  `;

  try {
    const [kandaMeta, shlokas, adjacent, bookmarks, allNotes] = await Promise.all([
      getKandaMeta(k),
      getSargaShlokas(k, s),
      getAdjacentSargas(k, s),
      getBookmarks(),
      getAllNotes()
    ]);

    const bookmarkedSet = new Set(bookmarks.map((b) => b.id));
    const notesMap = new Map(allNotes.map((n) => [n.id, n]));
    const kDisplayName = getLocalizedKandaName(k, kandaMeta);

    let parayanaMode = false;
    let teleprompterTimer = null;
    let teleprompterSpeed = 1.0;
    let disconnectObserver = () => {};

    function stopTeleprompter() {
      if (teleprompterTimer) {
        clearInterval(teleprompterTimer);
        teleprompterTimer = null;
      }
      const toggleBtn = container.querySelector('#tele-toggle-btn');
      if (toggleBtn) toggleBtn.textContent = t('btnStart');
    }

    container.innerHTML = `
      <div class="container">
        <div class="stepper-bar">
          ${
            adjacent.prev
              ? `<a href="#/sarga/${adjacent.prev.kanda}/${adjacent.prev.sarga}" class="btn btn-secondary btn-sm"><i data-lucide="arrow-left"></i><span>${escapeHtml(t('sargaLabel'))} ${adjacent.prev.kanda}.${adjacent.prev.sarga}</span></a>`
              : `<span class="btn btn-ghost btn-sm" style="opacity:0.4;pointer-events:none;">${escapeHtml(t('startLabel'))}</span>`
          }
          <div class="breadcrumb" style="margin:0;">
            <a href="#/">${escapeHtml(t('homeBreadcrumb'))}</a>
            <span>/</span>
            <a href="#/kanda/${k}">${escapeHtml(kDisplayName)}</a>
            <span>/</span>
            <strong>${escapeHtml(t('sargaLabel'))} ${s}</strong>
          </div>
          ${
            adjacent.next
              ? `<a href="#/sarga/${adjacent.next.kanda}/${adjacent.next.sarga}" class="btn btn-secondary btn-sm"><span>${escapeHtml(t('sargaLabel'))} ${adjacent.next.kanda}.${adjacent.next.sarga}</span><i data-lucide="arrow-right"></i></a>`
              : `<span class="btn btn-ghost btn-sm" style="opacity:0.4;pointer-events:none;">${escapeHtml(t('endLabel'))}</span>`
          }
        </div>

        <section class="chapter-banner">
          <div class="pref-row-between" style="flex-wrap:wrap;gap:0.75rem;margin-bottom:0.7rem;">
            <div class="btn-row">
              <span class="badge badge-accent">${escapeHtml(kDisplayName)}</span>
              <span class="mono-badge">${escapeHtml(t('sargaLabel'))} ${s}</span>
              <span class="mono-badge">${shlokas.length} ${escapeHtml(t('shlokasLabel'))}</span>
              <span class="badge">~${estimateSargaReadMinutes(shlokas.length)} ${escapeHtml(t('minRead'))}</span>
            </div>
            <div class="btn-row">
              <button type="button" class="btn btn-primary btn-sm" id="sarga-parayana-toggle">
                <i data-lucide="book-open-text"></i>
                <span>${escapeHtml(t('parayanaMode'))}</span>
              </button>
              <button type="button" class="btn btn-ghost btn-sm" id="sarga-export-pdf">
                <i data-lucide="file-text"></i>
                <span>${escapeHtml(t('btnPdfBooklet'))}</span>
              </button>
              <button type="button" class="btn btn-ghost btn-sm" id="sarga-export-md">
                <i data-lucide="folder-archive"></i>
                <span>${escapeHtml(t('btnObsidianZip'))}</span>
              </button>
              <button type="button" class="btn btn-ghost btn-sm" id="sarga-export-anki">
                <i data-lucide="layers"></i>
                <span>${escapeHtml(t('btnAnkiCsv'))}</span>
              </button>
            </div>
          </div>

          <h1 style="font-size:clamp(1.35rem,3.6vw,1.95rem);margin-bottom:0.3rem;">
            ${escapeHtml(kDisplayName)} — ${escapeHtml(t('sargaLabel'))} ${s}
          </h1>
          ${
            shlokas[0]?.comments
              ? `<p class="pref-help" style="font-size:0.9rem;color:var(--text-secondary);line-height:1.65;" ${autoTrans && activeLang !== 'en' ? `data-auto-translate="1" data-src-lang="en" data-cache-key="sarga-intro-${k}.${s}" data-orig-text="${escapeHtml(truncateText(shlokas[0].comments, 320))}"` : ''}>${escapeHtml(truncateText(shlokas[0].comments, 320))}</p>`
              : ''
          }
        </section>

        <!-- In-Sarga Filter Bar -->
        <div class="toolbar-bar">
          <input
            type="search"
            id="sarga-filter-input"
            class="text-input"
            style="max-width:440px;"
            placeholder="${escapeHtml(t('filterShlokaPlaceholder'))}"
          >
          <span class="pref-help" id="sarga-filter-count">${shlokas.length} / ${shlokas.length} ${escapeHtml(t('shownLabel'))}</span>
        </div>

        <div class="verse-list" id="sarga-shloka-list"></div>

        <!-- Floating Auto-Scroll Teleprompter Dock (Visible in Parayana Book Mode) -->
        <div class="teleprompter-dock" id="teleprompter-dock" hidden>
          <span class="mono-badge">${escapeHtml(t('autoScroll'))}</span>
          <button type="button" class="btn btn-primary btn-sm" id="tele-toggle-btn">${escapeHtml(t('btnStart'))}</button>
          <button type="button" class="chip" data-tele-speed="0.6">Slow</button>
          <button type="button" class="chip active" data-tele-speed="1.1">Med</button>
          <button type="button" class="chip" data-tele-speed="2.0">Fast</button>
        </div>
      </div>
    `;

    const listEl = container.querySelector('#sarga-shloka-list');
    const countEl = container.querySelector('#sarga-filter-count');
    const parayanaBtn = container.querySelector('#sarga-parayana-toggle');
    const teleDock = container.querySelector('#teleprompter-dock');

    function renderShlokaCards(filterQuery = '') {
      disconnectObserver();
      const q = filterQuery.trim().toLowerCase();
      const filtered = !q
        ? shlokas
        : shlokas.filter((v) =>
            `${v.shloka} ${v.id} ${v.slok} ${v.transliteration} ${v.explanation} ${v.wordMeanings}`.toLowerCase().includes(q)
          );

      countEl.textContent = `${filtered.length} / ${shlokas.length} ${t('shownLabel')}`;

      if (!filtered.length) {
        listEl.innerHTML = `
          <div class="empty-state" style="grid-column:1/-1;">
            <h3>${escapeHtml(t('noMatchesTitle'))}</h3>
            <p>${escapeHtml(t('noMatchesSub'))}</p>
          </div>
        `;
        return;
      }

      listEl.className = parayanaMode ? 'parayana-book' : 'verse-list';

      if (parayanaMode) {
        listEl.innerHTML = filtered
          .map((v) => {
            const trans = getPrimaryTranslation(v);
            const renderedSlok = transliterateSanskrit(v.slok, ctx.prefs.script);
            const needsTrans = autoTrans && trans.lang !== activeLang;
            return `
              <article class="parayana-verse">
                <div class="pref-row-between" style="justify-content:center;gap:0.65rem;margin-bottom:0.75rem;">
                  <a href="#/slok/${v.kanda}/${v.sarga}/${v.shloka}" class="verse-ref">VR ${v.kanda}.${v.sarga}.${v.shloka}</a>
                </div>
                ${ctx.prefs.showSanskrit ? `<p class="sanskrit-text">${escapeHtml(renderedSlok)}</p>` : ''}
                ${ctx.prefs.showIast && v.transliteration ? `<p class="iast-text" style="margin-bottom:0.75rem;">${escapeHtml(v.transliteration)}</p>` : ''}
                <p
                  class="translation-text"
                  ${needsTrans ? `data-auto-translate="1" data-src-lang="${escapeHtml(trans.lang)}" data-cache-key="scard-${v.id}" data-orig-text="${escapeHtml(trans.text)}"` : ''}
                >${escapeHtml(trans.text)}</p>
              </article>
            `;
          })
          .join('');
      } else {
        listEl.innerHTML = filtered
          .map((v) => {
            const trans = getPrimaryTranslation(v);
            const isBm = bookmarkedSet.has(v.id);
            const renderedSlok = transliterateSanskrit(v.slok, ctx.prefs.script);
            const snippet = truncateText(trans.text, 240);
            const needsTrans = autoTrans && trans.lang !== activeLang;

            return `
              <article class="verse-card">
                <div class="verse-card-head">
                  <div class="btn-row" style="gap:0.45rem;">
                    <a href="#/slok/${v.kanda}/${v.sarga}/${v.shloka}" class="verse-ref">VR ${v.kanda}.${v.sarga}.${v.shloka}</a>
                  </div>
                  <button
                    type="button"
                    class="icon-btn sm ${isBm ? 'active' : ''}"
                    data-bm-toggle="${v.kanda}:${v.sarga}:${v.shloka}"
                    title="${escapeHtml(t('btnBookmark'))}"
                    aria-label="${escapeHtml(t('btnBookmark'))}"
                  >
                    <i data-lucide="bookmark"></i>
                  </button>
                </div>

                ${ctx.prefs.showSanskrit ? `<p class="sanskrit-text">${escapeHtml(renderedSlok)}</p>` : ''}
                ${ctx.prefs.showIast && v.transliteration ? `<p class="iast-text">${escapeHtml(v.transliteration)}</p>` : ''}

                <p
                  class="translation-text"
                  ${needsTrans ? `data-auto-translate="1" data-src-lang="${escapeHtml(trans.lang)}" data-cache-key="scard-${v.id}" data-orig-text="${escapeHtml(snippet)}"` : ''}
                >${escapeHtml(snippet)}</p>

                <div class="verse-card-actions">
                  <span class="pref-help">${escapeHtml(kDisplayName)} · ${escapeHtml(t('sargaLabel'))} ${v.sarga}</span>
                  <div class="btn-row" style="gap:0.4rem;">
                    <button type="button" class="btn btn-ghost btn-sm" data-poster-shloka="${v.shloka}" title="${escapeHtml(t('btnPoster'))}">
                      <i data-lucide="image"></i>
                    </button>
                    <a href="#/slok/${v.kanda}/${v.sarga}/${v.shloka}" class="btn btn-secondary btn-sm">${escapeHtml(t('btnStudyArrow'))}</a>
                  </div>
                </div>
              </article>
            `;
          })
          .join('');
      }

      disconnectObserver = observeAutoTranslations(container, activeLang, autoTrans);
      ctx.refreshIcons();
    }

    renderShlokaCards();

    parayanaBtn?.addEventListener('click', () => {
      parayanaMode = !parayanaMode;
      triggerHaptic(10);
      parayanaBtn.querySelector('span').textContent = parayanaMode ? t('cardGridMode') : t('parayanaMode');
      teleDock.hidden = !parayanaMode;
      if (!parayanaMode) stopTeleprompter();
      renderShlokaCards(container.querySelector('#sarga-filter-input')?.value || '');
    });

    container.querySelector('#tele-toggle-btn')?.addEventListener('click', (e) => {
      const btn = e.currentTarget;
      if (teleprompterTimer) {
        stopTeleprompter();
      } else {
        if (btn) btn.textContent = t('btnStop');
        teleprompterTimer = setInterval(() => {
          window.scrollBy({ top: teleprompterSpeed, behavior: 'auto' });
        }, 30);
      }
    });

    teleDock?.querySelectorAll('[data-tele-speed]').forEach((chip) => {
      chip.addEventListener('click', () => {
        teleprompterSpeed = Number(chip.dataset.teleSpeed) || 1.0;
        teleDock.querySelectorAll('[data-tele-speed]').forEach((c) => c.classList.toggle('active', c === chip));
      });
    });

    container.querySelector('#sarga-filter-input')?.addEventListener('input', (e) => {
      renderShlokaCards(e.target.value);
    });

    listEl.addEventListener('click', async (e) => {
      const bmBtn = e.target.closest('[data-bm-toggle]');
      if (bmBtn) {
        const [bk, bs, bv] = bmBtn.dataset.bmToggle.split(':').map(Number);
        const nowSaved = await toggleBookmark(bk, bs, bv, `${kandaMeta.name_en} Sarga ${bs}`);
        triggerHaptic(12);
        if (nowSaved) bookmarkedSet.add(`${bk}.${bs}.${bv}`);
        else bookmarkedSet.delete(`${bk}.${bs}.${bv}`);
        bmBtn.classList.toggle('active', nowSaved);
        ctx.showToast(nowSaved ? `${t('btnBookmarked')}: VR ${bk}.${bs}.${bv}` : `Removed VR ${bk}.${bs}.${bv}`, 'success');
        return;
      }

      const posterBtn = e.target.closest('[data-poster-shloka]');
      if (posterBtn) {
        const vNum = Number(posterBtn.dataset.posterShloka);
        const target = shlokas.find((item) => item.shloka === vNum);
        const cardMeaning = posterBtn.closest('.verse-card')?.querySelector('.translation-text')?.textContent?.trim() || '';
        if (target) ctx.openPosterStudio(target, kDisplayName, cardMeaning);
      }
    });

    container.querySelector('#sarga-export-pdf')?.addEventListener('click', () => {
      try {
        openUnicodePrintBooklet(`${kDisplayName} — ${t('sargaLabel')} ${s}`, shlokas, { script: ctx.prefs.script });
      } catch (err) {
        ctx.showToast(err.message, 'error');
      }
    });

    container.querySelector('#sarga-export-md')?.addEventListener('click', async () => {
      try {
        await exportObsidianMarkdownZip(shlokas, notesMap);
        ctx.showToast(`Exported Sarga ${k}.${s} Obsidian ZIP`, 'success');
      } catch (err) {
        ctx.showToast(err.message, 'error');
      }
    });

    container.querySelector('#sarga-export-anki')?.addEventListener('click', () => {
      exportAnkiFlashcardsCsv(shlokas);
      ctx.showToast(`Exported Sarga ${k}.${s} Anki CSV`, 'success');
    });

    ctx.refreshIcons();
    return () => {
      stopTeleprompter();
      disconnectObserver();
    };
  } catch (err) {
    container.innerHTML = `
      <div class="container">
        <div class="empty-state">
          <h3>Could not load Sarga ${k}.${s}</h3>
          <p>${escapeHtml(err.message)}</p>
          <a href="#/kanda/${k}" class="btn btn-primary" style="margin-top:1rem;">Back to Kanda ${k}</a>
        </div>
      </div>
    `;
  }
}

/* ==========================================================================
   4. Global Multi-Kanda & 108-Character Search View (#/search)
   ========================================================================== */
export async function renderSearchView(container, queryParams, ctx) {
  const initialQuery = queryParams.get('q') || '';
  const activeLang = getActiveLang();
  const autoTrans = ctx.prefs.autoTranslate !== false;
  const [stats, kandas] = await Promise.all([getVaultStats(), getKandas()]);

  let currentQuery = initialQuery;
  let kandaFilter = 'all';
  let disconnectObserver = () => {};

  container.innerHTML = `
    <div class="container">
      <section class="search-hero">
        <div class="pref-row-between" style="flex-wrap:wrap;gap:0.75rem;margin-bottom:0.85rem;">
          <div>
            <h2>${escapeHtml(t('searchHeading'))}</h2>
            <p class="pref-help">${escapeHtml(t('searchSub'))}</p>
          </div>
          <div class="btn-row">
            <span class="mono-badge">${stats.cachedShlokas.toLocaleString()} ${escapeHtml(t('indexedLabel'))}</span>
            ${
              !stats.isComplete
                ? `<button type="button" class="btn btn-primary btn-sm" id="search-sync-btn">
                     <i data-lucide="download-cloud"></i>
                     <span>${escapeHtml(t('btnSyncOffline'))} (${stats.syncedKandasCount}/7)</span>
                   </button>`
                : ''
            }
          </div>
        </div>

        <div class="search-input-row">
          <input
            type="search"
            id="global-search-input"
            class="text-input"
            value="${escapeHtml(initialQuery)}"
            placeholder="${escapeHtml(t('searchPlaceholder'))}"
            autofocus
          >
          ${
            isVoiceSearchSupported()
              ? `<button type="button" class="icon-btn" id="search-voice-btn" aria-label="Voice Search" title="Speak shloka, character, or keyword">
                   <i data-lucide="mic"></i>
                 </button>`
              : ''
          }
          <select id="search-kanda-filter" class="select-input" style="max-width:210px;">
            <option value="all">${escapeHtml(t('allKandas'))}</option>
            ${kandas
              .map((kObj) => `<option value="${kObj.kanda}">${kObj.kanda}. ${escapeHtml(getLocalizedKandaName(kObj.kanda, kObj))}</option>`)
              .join('')}
          </select>
        </div>

        <div id="concordance-wrap" style="margin-top:0.95rem;" hidden>
          <div class="pref-row-between">
            <span class="pref-help">${escapeHtml(t('concordanceTitle'))}</span>
            <button type="button" class="wiki-link-btn" id="concordance-clear-btn" hidden>${escapeHtml(t('resetFilter'))}</button>
          </div>
          <div class="concordance-strip-7" id="concordance-bars"></div>
        </div>
      </section>

      <div id="search-character-matches" style="margin-bottom:1.15rem;" hidden></div>

      <div class="pref-row-between" style="margin-bottom:0.85rem;">
        <span class="pref-help" id="search-meta-line"></span>
      </div>

      <div class="verse-list" id="search-results-grid"></div>
    </div>
  `;

  const inputEl = container.querySelector('#global-search-input');
  const kandaSelect = container.querySelector('#search-kanda-filter');
  const voiceBtn = container.querySelector('#search-voice-btn');
  const metaLine = container.querySelector('#search-meta-line');
  const resultsGrid = container.querySelector('#search-results-grid');
  const charHost = container.querySelector('#search-character-matches');
  const concWrap = container.querySelector('#concordance-wrap');
  const concBars = container.querySelector('#concordance-bars');
  const concClear = container.querySelector('#concordance-clear-btn');

  async function runSearch() {
    disconnectObserver();
    const { results, matchedCharacters, totalIndexed, totalMatched, kandaCounts } = await searchScripture(currentQuery, {
      kanda: kandaFilter,
      limit: 60
    });

    // Character matches strip
    if (matchedCharacters.length > 0) {
      charHost.hidden = false;
      charHost.innerHTML = `
        <div class="panel-card" style="padding:1rem;">
          <div class="pref-row-between" style="margin-bottom:0.6rem;">
            <strong style="font-size:0.92rem;">${escapeHtml(t('matchingChars'))} (${matchedCharacters.length})</strong>
            <a href="#/explore?tab=characters&q=${encodeURIComponent(currentQuery)}" class="wiki-link-btn">${escapeHtml(t('open108Chars'))}</a>
          </div>
          <div class="chip-group">
            ${matchedCharacters
              .map((c) => `<a href="#/explore?tab=characters&q=${encodeURIComponent(c.name)}" class="chip active">${escapeHtml(c.name)}${c.title ? ` · ${escapeHtml(truncateText(c.title, 28))}` : ''}</a>`)
              .join('')}
          </div>
        </div>
      `;
    } else {
      charHost.hidden = true;
    }

    // 7-Kanda Frequency Concordance Bars
    const maxCount = Math.max(0, ...(kandaCounts || []));
    if (currentQuery.trim() && maxCount > 0) {
      concWrap.hidden = false;
      concClear.hidden = kandaFilter === 'all';
      concBars.innerHTML = kandaCounts
        .map((cnt, idx) => {
          const kNum = idx + 1;
          const pct = Math.max(10, Math.round((cnt / maxCount) * 100));
          const active = String(kandaFilter) === String(kNum);
          const kLabel = kandas[idx]?.name_en?.split(' ')[0] || `K${kNum}`;
          return `
            <button
              type="button"
              class="concordance-bar ${active ? 'active' : ''}"
              data-conc-k="${kNum}"
              style="height:${cnt > 0 ? pct : 6}%;opacity:${cnt > 0 ? 1 : 0.28};"
              title="${escapeHtml(kLabel)} Kanda: ${cnt} matches"
            >
              <span>${escapeHtml(kLabel)} (${cnt})</span>
            </button>
          `;
        })
        .join('');
    } else {
      concWrap.hidden = true;
    }

    metaLine.textContent = currentQuery.trim()
      ? `${totalMatched.toLocaleString()} ${t('matchesLabel')} · ${totalIndexed.toLocaleString()} ${t('indexedLabel')}`
      : `${results.length} / ${totalIndexed.toLocaleString()} ${t('indexedLabel')}`;

    if (results.length === 0) {
      resultsGrid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <i data-lucide="search-x"></i>
          <h3>${escapeHtml(t('noMatchesTitle'))}</h3>
          <p>${
            totalIndexed < 500
              ? 'Only opened Sargas are indexed so far. Download a Kanda (or all 7 Kandas) offline for instant full-text search across all 23,291 shlokas.'
              : escapeHtml(t('noMatchesSub'))
          }</p>
        </div>
      `;
      ctx.refreshIcons();
      return;
    }

    resultsGrid.innerHTML = results
      .map(({ item }) => {
        const trans = getPrimaryTranslation(item);
        const renderedSlok = transliterateSanskrit(item.slok, ctx.prefs.script);
        const snippet = truncateText(trans.text, 220);
        const needsTrans = !currentQuery.trim() && autoTrans && trans.lang !== activeLang;
        return `
          <article class="verse-card">
            <div class="verse-card-head">
              <a href="#/slok/${item.kanda}/${item.sarga}/${item.shloka}" class="verse-ref">VR ${item.kanda}.${item.sarga}.${item.shloka}</a>
              <span class="badge">${escapeHtml(t('kandaLabel'))} ${item.kanda} · ${escapeHtml(t('sargaLabel'))} ${item.sarga}</span>
            </div>
            <p class="sanskrit-text">${highlightQuery(renderedSlok, currentQuery)}</p>
            <p
              class="translation-text"
              ${needsTrans ? `data-auto-translate="1" data-src-lang="${escapeHtml(trans.lang)}" data-cache-key="scard-${item.id}" data-orig-text="${escapeHtml(snippet)}"` : ''}
            >${highlightQuery(snippet, currentQuery)}</p>
            <div class="verse-card-actions">
              <a href="#/sarga/${item.kanda}/${item.sarga}" class="pref-help">${escapeHtml(t('openSargaLabel'))} ${item.sarga}</a>
              <a href="#/slok/${item.kanda}/${item.sarga}/${item.shloka}" class="btn btn-secondary btn-sm">${escapeHtml(t('btnStudyArrow'))}</a>
            </div>
          </article>
        `;
      })
      .join('');

    disconnectObserver = observeAutoTranslations(resultsGrid, activeLang, autoTrans);
    ctx.refreshIcons();
  }

  let debounceTimer = null;
  inputEl?.addEventListener('input', (e) => {
    currentQuery = e.target.value;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(runSearch, 140);
  });

  voiceBtn?.addEventListener('click', () => {
    const locale = getActiveLangMeta()?.speech || 'en-IN';
    startVoiceSearch(locale, {
      onStart: () => {
        voiceBtn.classList.add('mic-listening');
        ctx.showToast('Listening... speak a Kanda, character, or keyword', 'info');
      },
      onResult: (transcript) => {
        inputEl.value = transcript;
        currentQuery = transcript;
        runSearch();
      },
      onError: (err) => ctx.showToast(String(err), 'error'),
      onEnd: () => voiceBtn.classList.remove('mic-listening')
    });
  });

  kandaSelect?.addEventListener('change', (e) => {
    kandaFilter = e.target.value;
    runSearch();
  });

  concBars?.addEventListener('click', (e) => {
    const bar = e.target.closest('[data-conc-k]');
    if (!bar) return;
    triggerHaptic(8);
    kandaFilter = bar.dataset.concK;
    kandaSelect.value = kandaFilter;
    runSearch();
  });

  concClear?.addEventListener('click', () => {
    kandaFilter = 'all';
    kandaSelect.value = 'all';
    runSearch();
  });

  container.querySelector('#search-sync-btn')?.addEventListener('click', async () => {
    await ctx.triggerVaultSync();
    renderSearchView(container, queryParams, ctx);
  });

  await runSearch();
  ctx.refreshIcons();
  return () => disconnectObserver();
}