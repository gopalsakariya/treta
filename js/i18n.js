/**
 * i18n.js (Valmiki Ramayana Enterprise v1.1 — 100% Unified Language Engine)
 * - Country-Wise Auto-Default (India/Nepal -> Hindi, US/UK/AU -> English, etc.)
 * - Complete Native UI & Editorial Kanda Packs for English, Hindi & Gujarati
 * - Automatic Batched UI-Pack Translation + Permanent IndexedDB Cache for all other 13 languages
 * - Hardened 3-Tier Zero-CORS Content Translator (Browser Translator -> MyMemory -> GTX Circuit-Breaker)
 */

import { getCachedTranslation, saveCachedTranslation } from './data-engine.js';

export const APP_LANGUAGES = [
  { code: 'auto', label: 'Auto (Country Default)', native: 'Auto',      dir: 'ltr', speech: 'en-IN' },
  { code: 'en',   label: 'English',                native: 'English',   dir: 'ltr', speech: 'en-IN' },
  { code: 'hi',   label: 'Hindi (हिन्दी)',          native: 'हिन्दी',     dir: 'ltr', speech: 'hi-IN' },
  { code: 'gu',   label: 'Gujarati (ગુજરાતી)',      native: 'ગુજરાતી',   dir: 'ltr', speech: 'gu-IN' },
  { code: 'mr',   label: 'Marathi (मराठी)',         native: 'मराठी',     dir: 'ltr', speech: 'mr-IN' },
  { code: 'ta',   label: 'Tamil (தமிழ்)',           native: 'தமிழ்',     dir: 'ltr', speech: 'ta-IN' },
  { code: 'te',   label: 'Telugu (తెలుగు)',         native: 'తెలుగు',    dir: 'ltr', speech: 'te-IN' },
  { code: 'kn',   label: 'Kannada (ಕನ್ನಡ)',         native: 'ಕನ್ನಡ',     dir: 'ltr', speech: 'kn-IN' },
  { code: 'ml',   label: 'Malayalam (മലയാളം)',      native: 'മലയാളം',    dir: 'ltr', speech: 'ml-IN' },
  { code: 'bn',   label: 'Bengali (বাংলা)',         native: 'বাংলা',     dir: 'ltr', speech: 'bn-IN' },
  { code: 'pa',   label: 'Punjabi (ਪੰਜਾਬੀ)',        native: 'ਪੰਜਾਬੀ',    dir: 'ltr', speech: 'pa-IN' },
  { code: 'es',   label: 'Spanish (Español)',       native: 'Español',   dir: 'ltr', speech: 'es-ES' },
  { code: 'fr',   label: 'French (Français)',       native: 'Français',  dir: 'ltr', speech: 'fr-FR' },
  { code: 'de',   label: 'German (Deutsch)',        native: 'Deutsch',   dir: 'ltr', speech: 'de-DE' },
  { code: 'ja',   label: 'Japanese (日本語)',       native: '日本語',    dir: 'ltr', speech: 'ja-JP' },
  { code: 'ru',   label: 'Russian (Русский)',       native: 'Русский',   dir: 'ltr', speech: 'ru-RU' },
  { code: 'ar',   label: 'Arabic (العربية)',        native: 'العربية',   dir: 'rtl', speech: 'ar-SA' }
];

const SUPPORTED_CODES = new Set(APP_LANGUAGES.filter((l) => l.code !== 'auto').map((l) => l.code));

/* ==========================================================================
   Complete Static UI Dictionaries (English, Pure Hindi & Gujarati)
   ========================================================================== */
const UI_PACKS = {
  en: {
    brandTitle: 'Valmiki Ramayana',
    brandSub: 'OPEN SCRIPTURE ARCHIVE',
    navKandas: 'Kandas',
    navExplore: 'Explore',
    navProHub: 'Pro Hub',
    navCharacters: 'Characters',
    navSearch: 'Search',
    navLibrary: 'Library',
    navAnalytics: 'Analytics',
    searchPlaceholderShort: 'Jump to sarga or topic...',
    vaultLabel: 'Offline',
    vaultOfflineReady: 'Offline Ready',
    footerTitle: 'Shrimad Valmiki Ramayana Open Digital Library',
    footerSub: 'Free & Open Digital Scripture Library · Zero Login · Offline Capable',
    kbdJump: 'Jump',
    kbdPrevNext: 'Prev/Next',
    kbdZen: 'Zen Mode',
    kbdClose: 'Close',
    aboutShortcuts: 'About & Shortcuts',
    skipToContent: 'Skip to content',
    offlineModeBanner: 'Offline Mode · Reading from your saved library',
    installBannerText: 'Install Valmiki Ramayana for full-screen offline reading on your device.',
    btnInstallApp: 'Install App',
    btnNotNow: 'Not Now',
    nowReciting: 'Now Reciting',
    miniOpen: 'Open',
    tanpuraDroneRunning: 'Meditative Tanpura Drone (Sa–Pa–Sa)',
    onboardTitle: 'Welcome to Shrimad Valmiki Ramayana',
    onboardDesc: 'Read all 7 Kandas & 648 Sargas in your language, switch across 12 Indian scripts, or download any Kanda for offline reading.',
    btnReadSundara: 'Read Sundara Kanda',
    btnLangTheme: 'Language & Theme',
    btnGotIt: 'Got it',
    cmdPlaceholder: 'Type shloka (5.1.1), sarga (sundara 1), character (hanuman), or topic...',
    cmdNav: 'Navigate',
    cmdOpen: 'Open',
    cmdDismiss: 'Dismiss',
    settingsTitle: 'Reading Studio & Library',
    settingsSub: 'Instant local settings · Stored privately in browser',
    prefAppLang: 'App & Content Language',
    prefAppLangHelp: 'Translates all UI, explanations & word meanings into one unified language. Sanskrit shlokas always stay authentic.',
    prefAutoTranslate: 'Auto-Translate Explanations & Word Meanings',
    prefTheme: 'Appearance Theme',
    themeAmoled: 'AMOLED',
    themeSepia: 'Sepia',
    themeLight: 'Ivory',
    prefScript: 'Sanskrit Shloka Script (12 Scripts Live)',
    prefFontFamily: 'Scripture Font Family',
    prefFontScale: 'Scripture Font Scale',
    prefLineHeight: 'Line Spacing',
    prefDyslexia: 'Focus / Dyslexia-Friendly Spacing',
    prefNativeControls: 'Native App & Habit Controls',
    prefWakeLock: 'Keep Screen Awake (Wake Lock)',
    prefHaptics: 'Android Haptic Tap Feedback',
    prefDailyGoal: 'Daily Study Goal',
    prefLayers: 'Visible Reading Layers',
    layerSanskrit: 'Sanskrit Verse (Original Shloka)',
    layerIast: 'IAST Transliteration (Roman)',
    layerMeta: 'Poetic Meter & Sarga Badges',
    layerSheet: 'Custom Sheet Notes & Tags',
    prefTanpura: 'Meditative Tanpura Drone',
    prefTanpuraHelp: 'Calm harmonic Sa–Pa–Sa background drone for focused reading and recitation.',
    btnStart: 'Start',
    btnStop: 'Stop',
    prefVaultTitle: 'Offline Reading Library',
    prefVaultHelp: 'Download individual Kandas from any Kanda page, or save all 7 Kandas for complete offline reading & full search.',
    btnSyncVault: 'Download All 7 Kandas Offline',
    btnAllSynced: 'All 7 Kandas Saved Offline',
    btnLockStorage: 'Lock Storage',
    btnClearTransCache: 'Clear Trans. Cache',
    syncDevicesTitle: 'Sync Across Devices',
    syncDevicesHelp: 'Transfer your bookmarks, highlights, notes & flashcards directly between devices using a 4-digit pairing code.',
    btnGenerateSyncCode: 'Generate Sync Code',
    syncCodePlaceholder: 'Enter 4-digit code (e.g. 4829)',
    btnReceive: 'Receive',
    advancedSettingsTitle: 'Advanced Settings (Custom Data, AI & Q&A)',
    sheetUrlLabel: 'Optional Google Sheet Enrichment URL',
    sheetUrlHelp: 'Paste a public Google Sheet URL with columns: kanda, sarga, shloka, tags, custom_hi, custom_en, notes, audio_url.',
    btnConnectSheet: 'Connect & Merge Sheet',
    giscusRepoLabel: 'Optional Community Q&A Repository',
    giscusRepoHelp: 'Enter owner/repo after enabling GitHub Discussions to activate per-sarga community reflections.',
    btnSave: 'Save',
    byokKeyLabel: 'Optional AI Study Assistant Key',
    byokKeyHelp: '100% optional & stored only in your browser. Paste a free Gemini API key to ask grounded questions inside any Shloka Studio.',
    btnSaveKey: 'Save Key Locally',
    btnClearKey: 'Clear Key',
    prefBackupTitle: 'Personal Library Backup, Tour & Analytics',
    btnExportJson: 'Export JSON',
    btnImportJson: 'Import JSON',
    btnGuidedTour: 'Guided Tour',
    posterTitle: 'Shloka Poster Studio',
    posterSub: 'Create shareable shloka quote cards · 1:1, 4:5, 9:16 & 16:9',
    posterTheme: 'Poster Theme',
    posterRatio: 'Aspect Ratio',
    posterIncludeTrans: 'Include Meaning',
    posterOutline: 'Sanskrit Text Outline / Glow',
    posterWatermark: 'Custom Brand Footer',
    posterDownload: 'Download High-Res PNG',
    zenTanpura: 'Tanpura',
    zenRecite: 'Recite',
    zenExit: 'Exit Zen',
    zenPrev: 'Prev',
    zenNext: 'Next',
    zenStartTimer: 'Start Focus Timer',
    zenPauseTimer: 'Pause Timer',
    zenResumeTimer: 'Resume Timer',
    heroEyebrow: 'ADIKAVYA · MAHARSHI VALMIKI · OPEN DIGITAL EDITION',
    heroDesc: 'Explore all 7 Kandas, 648 Sargas, and 23,291 shlokas of the Shrimad Valmiki Ramayana with word-by-word meanings, 108-character encyclopedia, 12 Indian scripts, Parayana book mode, and offline reading.',
    btnStartReading: 'Start Bala Kanda',
    btnSundaraQuick: 'Sundara Kanda',
    btnProHub: 'Pro Study Hub',
    btnSyncOffline: 'Save Offline',
    btnVaultReady: '7 Kandas Offline Ready',
    kpiKandas: 'Kandas',
    kpiSargas: 'Sargas',
    kpiShlokas: 'Shlokas',
    kpiStudied: 'Studied',
    votdBadge: 'Shloka of the Day',
    btnStudyShloka: 'Study Shloka',
    btnPoster: 'Poster',
    btnCopy: 'Copy',
    kandasHeading: 'The 7 Kandas (Books)',
    kandasSub: 'Select any Kanda to browse its Sargas, download it offline, or enter Parayana book mode.',
    kandaLabel: 'Kanda',
    sargaLabel: 'Sarga',
    sargasLabel: 'Sargas',
    shlokaLabel: 'Shloka',
    shlokasLabel: 'Shlokas',
    studiedLabel: 'studied',
    kandaName1: 'Bala Kanda',
    kandaName2: 'Ayodhya Kanda',
    kandaName3: 'Aranya Kanda',
    kandaName4: 'Kishkindha Kanda',
    kandaName5: 'Sundara Kanda',
    kandaName6: 'Yuddha Kanda',
    kandaName7: 'Uttara Kanda',
    kandaSub1: 'The Book of Childhood, Origins & Sita Swayamvara',
    kandaSub2: 'The Book of Ayodhya, Rajadharma & Exile',
    kandaSub3: 'The Book of Dandaka Forest & Panchavati',
    kandaSub4: 'The Book of Kishkindha & the Vanara Alliance',
    kandaSub5: 'The Book of Beauty, Hanuman’s Leap & Lanka',
    kandaSub6: 'The Book of the Great War, Victory & Coronation',
    kandaSub7: 'The Final Book of Epilogue & Reflections',
    continueReading: 'Continue Reading',
    beginSamkshepa: 'Begin with Samkshepa Ramayana',
    btnResume: 'Resume',
    randomShloka: 'Random',
    dailyGoalTitle: 'Daily Goal',
    streakLabel: 'study streak',
    todayViewAnalytics: 'today · View analytics →',
    homeBreadcrumb: 'Home',
    keySargasLabel: 'Key Sargas:',
    btnStartSarga1: 'Start Sarga 1',
    btnSavedOffline: 'Saved Offline',
    btnDownloadKanda: 'Download Offline',
    readArrow: 'Read →',
    minRead: 'min read',
    startLabel: 'Start',
    endLabel: 'End',
    parayanaMode: 'Parayana Book Mode',
    cardGridMode: 'Card Grid View',
    autoScroll: 'Auto-Scroll',
    btnPdfBooklet: 'PDF Booklet',
    btnObsidianZip: 'Obsidian ZIP',
    btnAnkiCsv: 'Anki CSV',
    btnStudyArrow: 'Study →',
    btnStudyStudio: 'Study Studio',
    filterSargaPlaceholder: 'Filter Sargas by number or theme...',
    filterShlokaPlaceholder: 'Filter shlokas in this Sarga by Sanskrit, IAST, or meaning...',
    shownLabel: 'shown',
    noMatchesTitle: 'No matching entries',
    noMatchesSub: 'Try another keyword, sarga number, or sync more Kandas offline.',
    searchHeading: 'Global Ramayana Search',
    searchSub: 'Search across downloaded Kandas, Sargas, shlokas, and all 108 characters. Direct jump: 5.1.1',
    indexedLabel: 'shlokas indexed',
    searchPlaceholder: 'Search Dharma, Hanuman, Ayodhya, सीता, or jump to 5.1.1...',
    allKandas: 'All 7 Kandas',
    matchesLabel: 'matches',
    matchingChars: 'Matching Ramayana Characters',
    open108Chars: 'Open 108 Characters →',
    resetFilter: 'Reset Filter',
    openSargaLabel: 'Open Sarga',
    concordanceTitle: 'Kanda Frequency Concordance (Tap bar to filter)',
    tapWordHint: 'Tap any Sanskrit word for instant dictionary meaning · Swipe ← / → on mobile',
    chhandaLabel: 'Meter Cadence',
    btnReciteBoth: 'Recite + Meaning',
    btnSanskritAudio: 'Sanskrit',
    btnLoop: 'Loop',
    btnBookmark: 'Bookmark',
    btnBookmarked: 'Bookmarked',
    btnAddFlashcard: '+ Flashcard',
    btnInFlashcards: 'In Flashcards',
    btnZenMode: 'Zen Mode',
    btnMemorize: 'Memorize',
    btnShare: 'Share',
    btnPrint: 'Print',
    padacchedaTitle: 'Word-by-Word Breakdown (Padaccheda)',
    padacchedaSub: 'Word-by-word Sanskrit meaning breakdown',
    wordMeaningsBadge: 'Word Meanings',
    translationExposition: 'Translation & Exposition',
    highlightHint: 'Select any text below and tap a highlight dot to save to your Library.',
    highlightLabel: 'Highlight:',
    ramayanaTranslation: 'Valmiki Ramayana Translation',
    primaryBadge: 'Primary',
    literalRendering: 'Literal Word-by-Word Rendering',
    sargaContextNotes: 'Sarga Context & Traditional Notes',
    customSheetInsights: 'Custom Study Sheet Insights',
    relatedShlokasTitle: 'Continue Exploring · Related Shlokas',
    relatedShlokasSub: 'Thematically connected verses across the Valmiki Ramayana.',
    communityQaTitle: 'Community Q&A & Reflections',
    communityQaConfigHint: 'Enable Community Q&A in Advanced Settings to join sarga discussions.',
    loadDiscussions: 'Load Discussions',
    configureInSettings: 'Configure in Settings',
    savedHighlights: 'Saved Highlights',
    allArrow: 'All →',
    languages100Badge: '100+ Languages',
    mdPreview: 'Markdown Preview',
    editMd: 'Edit Markdown',
    translatorWidgetTitle: 'Extra Language Translator',
    translatorWidgetSub: 'Translate this shloka into another language on demand (cached locally).',
    btnTranslate: 'Translate',
    scholarWidgetTitle: 'AI Ramayana Study Assistant',
    scholarWidgetSub: 'Ask a question grounded strictly in this Kanda, Sarga & shloka.',
    scholarPlaceholder: 'e.g., What lesson does this verse teach about Dharma?',
    scholarAskBtn: 'Ask Grounded Scholar',
    scholarConfigBtn: 'Add Free Key in Settings',
    notesWidgetTitle: 'Personal Study Note',
    notePlaceholder: 'Write reflections, historical notes, or key takeaways...',
    btnSaveNote: 'Save Note',
    btnClear: 'Clear',
    noteSaved: 'Saved locally',
    noteEmpty: 'Empty',
    quickJumpTitle: 'Shloka Jump',
    provenanceTitle: 'Shloka Details',
    meterLabel: 'Meter',
    proHubHeading: 'Ramayana Pro Study Hub',
    proHubSub: 'Dharma Compass, 108-Character Encyclopedia, Faction Graph, Memorizer, SM-2 Flashcards & Parayana Plans.',
    tabCompass: 'Dharma Compass',
    tabCharacters: '108 Characters',
    tabGraph: 'Faction Graph',
    tabMemorizer: 'Memorizer',
    tabFlashcards: 'Flashcards',
    tabPlans: 'Parayana Plans',
    tabShared: 'Shared Playlist',
    allLabel: 'All',
    factionRamaLabel: 'Rama & Vanaras',
    factionRavanaLabel: 'Lanka / Ravana',
    factionNeutralLabel: 'Sages & Neutral',
    factionRamaShort: 'Rama Alliance',
    factionRavanaShort: 'Lanka',
    factionNeutralShort: 'Sage / Neutral',
    kingdomOriginLabel: 'Kingdom / Origin',
    weaponsAstrasLabel: 'Weapons / Astras',
    lineageFatherLabel: 'Lineage / Father',
    specialPowersLabel: 'Special Powers',
    notableEventsLabel: 'Notable Events',
    fateOutcomeLabel: 'Fate / Outcome',
    roleTitleLabel: 'Role / Title',
    findInShlokas: 'Find in Shlokas',
    detailsBio: 'Details & Bio',
    loadExtendedBio: 'Load Extended Biography',
    searchShlokas: 'Search Shlokas',
    charSearchPlaceholder: 'Search Hanuman, Sita, Ravana, Astra, Ayodhya...',
    resetView: 'Reset View',
    graphHelp: 'Tap any character node to inspect lineage, astras, and biography; tap a faction hub to explore its members.',
    blurMaskLabel: 'Blur Mask %',
    revealAll: 'Reveal All',
    showMeaning: 'Show Meaning',
    rateAgain: 'Again (1d)',
    rateHard: 'Hard',
    rateGood: 'Good',
    rateEasy: 'Easy',
    seedIconicBtn: '+8 Iconic Shlokas',
    allDueCleared: 'All Due Cards Cleared!',
    daysLabel: 'Days',
    dayPrefix: 'Day',
    daysCompleted: 'days completed',
    certificatePng: 'Certificate PNG',
    libraryHeading: 'Personal Open Library',
    librarySub: 'Private bookmarks, highlights, Markdown notes & reading history — stored 100% on your device.',
    btnShareQr: 'Share QR',
    btnJsonBackup: 'JSON Backup',
    tabBookmarks: 'Bookmarks',
    tabHighlights: 'Highlights',
    tabNotes: 'Notes',
    tabHistory: 'History',
    noHighlightsTitle: 'No Saved Highlights Yet',
    noHighlightsSub: 'Select any sentence inside a shloka explanation and tap the Gold, Blue, or Green dot to save it here.',
    analyticsHeading: 'Study Analytics & Mastery',
    analyticsSub: '365-day study streak heatmap, Kanda mastery & offline archive status.',
    offlineKandasLabel: 'Offline Kandas',
    streakTodayLabel: 'Streak / Today',
    bookmarksHighlightsLabel: 'Bookmarks / Highlights',
    heatmapTitle: '365-Day Study Streak Heatmap',
    chartDistTitle: '7-Kanda Shloka Distribution & Study Progress',
    masteryTitle: '7-Kanda Mastery Matrix',
    translatingText: 'Translating…',
    translatedTag: 'Translated',
    showOriginal: 'Show Original',
    showTranslated: 'Show Translated'
  },

  hi: {
    brandTitle: 'वाल्मीकि रामायण',
    brandSub: 'मुक्त डिजिटल शास्त्र पुस्तकालय',
    navKandas: 'काण्ड',
    navExplore: 'अन्वेषण',
    navProHub: 'अध्ययन केंद्र',
    navCharacters: 'पात्र कोश',
    navSearch: 'खोज',
    navLibrary: 'संग्रह',
    navAnalytics: 'विश्लेषण',
    searchPlaceholderShort: 'सर्ग, श्लोक या पात्र खोजें...',
    vaultLabel: 'ऑफ़लाइन',
    vaultOfflineReady: 'ऑफ़लाइन तैयार',
    footerTitle: 'श्रीमद्वाल्मीकिरामायणम् मुक्त डिजिटल पुस्तकालय',
    footerSub: 'निःशुल्क एवं मुक्त डिजिटल शास्त्र पुस्तकालय · कोई लॉगिन नहीं · ऑफ़लाइन उपलब्ध',
    kbdJump: 'त्वरित खोज',
    kbdPrevNext: 'पिछला/अगला',
    kbdZen: 'ध्यान कक्ष',
    kbdClose: 'बंद करें',
    aboutShortcuts: 'परिचय एवं शॉर्टकट',
    skipToContent: 'मुख्य पाठ पर जाएँ',
    offlineModeBanner: 'ऑफ़लाइन मोड · आपके सहेजे गए पुस्तकालय से पठन',
    installBannerText: 'अपने डिवाइस पर पूर्ण-स्क्रीन ऑफ़लाइन पठन के लिए वाल्मीकि रामायण ऐप इंस्टॉल करें।',
    btnInstallApp: 'ऐप इंस्टॉल करें',
    btnNotNow: 'अभी नहीं',
    nowReciting: 'पाठ जारी है',
    miniOpen: 'खोलें',
    tanpuraDroneRunning: 'ध्यान तानपुरा स्वर (सा–प–सा)',
    onboardTitle: 'श्रीमद्वाल्मीकिरामायणम् में आपका स्वागत है',
    onboardDesc: 'संपूर्ण 7 काण्ड और 648 सर्ग अपनी भाषा में पढ़ें, 12 भारतीय लिपियों में स्विच करें, या किसी भी काण्ड को ऑफ़लाइन अध्ययन हेतु सहेजें।',
    btnReadSundara: 'सुन्दरकाण्ड पढ़ें',
    btnLangTheme: 'भाषा एवं थीम',
    btnGotIt: 'समझ गया',
    cmdPlaceholder: 'श्लोक (5.1.1), सर्ग (sundara 1), पात्र (hanuman) या विषय लिखें...',
    cmdNav: 'चयन',
    cmdOpen: 'खोलें',
    cmdDismiss: 'बंद करें',
    settingsTitle: 'अध्ययन सेटिंग्स एवं पुस्तकालय',
    settingsSub: 'तुरंत स्थानीय सेटिंग्स · ब्राउज़र में सुरक्षित',
    prefAppLang: 'ऐप और सामग्री की भाषा',
    prefAppLangHelp: 'पूरे ऐप, व्याख्या और शब्दार्थ को एक ही भाषा में बदलता है। मूल संस्कृत श्लोक सदैव सुरक्षित रहते हैं।',
    prefAutoTranslate: 'व्याख्या और शब्दार्थ का स्वतः अनुवाद करें',
    prefTheme: 'रंग थीम',
    themeAmoled: 'AMOLED',
    themeSepia: 'पांडुलिपि',
    themeLight: 'श्वेत',
    prefScript: 'संस्कृत श्लोक लिपि (12 लिपियाँ)',
    prefFontFamily: 'शास्त्र फ़ॉन्ट शैली',
    prefFontScale: 'अक्षर आकार',
    prefLineHeight: 'पंक्ति अंतराल',
    prefDyslexia: 'सुगम पठन अंतराल',
    prefNativeControls: 'ऐप एवं अभ्यास नियंत्रण',
    prefWakeLock: 'पठन के समय स्क्रीन चालू रखें',
    prefHaptics: 'स्पर्श कंपन प्रतिक्रिया',
    prefDailyGoal: 'दैनिक अध्ययन लक्ष्य',
    prefLayers: 'दृश्य पठन परतें',
    layerSanskrit: 'मूल संस्कृत श्लोक',
    layerIast: 'रोमन लिप्यंतरण (IAST)',
    layerMeta: 'छंद एवं सर्ग विवरण',
    layerSheet: 'कस्टम शीट नोट्स एवं टैग',
    prefTanpura: 'ध्यान तानपुरा स्वर',
    prefTanpuraHelp: 'एकाग्र पठन और पारायण हेतु शांत सा–प–सा तानपुरा ध्वनि।',
    btnStart: 'शुरू करें',
    btnStop: 'रोकें',
    prefVaultTitle: 'ऑफ़लाइन अध्ययन पुस्तकालय',
    prefVaultHelp: 'किसी भी काण्ड को अलग से या सभी 7 काण्डों को ऑफ़लाइन अध्ययन और संपूर्ण खोज हेतु सहेजें।',
    btnSyncVault: 'सभी 7 काण्ड ऑफ़लाइन सहेजें',
    btnAllSynced: 'सभी 7 काण्ड ऑफ़लाइन सुरक्षित',
    btnLockStorage: 'संग्रह सुरक्षित करें',
    btnClearTransCache: 'अनुवाद कैश साफ़ करें',
    syncDevicesTitle: 'डिवाइस के बीच सिंक करें',
    syncDevicesHelp: '4-अंकीय कोड से अपने बुकमार्क, हाइलाइट्स, नोट्स और फ़्लैशकार्ड सीधे दूसरे डिवाइस में भेजें।',
    btnGenerateSyncCode: 'सिंक कोड बनाएँ',
    syncCodePlaceholder: '4-अंकीय कोड लिखें (जैसे 4829)',
    btnReceive: 'प्राप्त करें',
    advancedSettingsTitle: 'उन्नत सेटिंग्स (कस्टम डेटा, AI एवं चर्चा)',
    sheetUrlLabel: 'वैकल्पिक गूगल शीट लिंक',
    sheetUrlHelp: 'कॉलम सहित सार्वजनिक गूगल शीट लिंक दर्ज करें: kanda, sarga, shloka, tags, custom_hi, custom_en, notes, audio_url।',
    btnConnectSheet: 'शीट जोड़ें और सिंक करें',
    giscusRepoLabel: 'वैकल्पिक सामुदायिक चर्चा रिपॉजिटरी',
    giscusRepoHelp: 'प्रत्येक सर्ग पर चर्चा सक्षम करने के लिए owner/repo दर्ज करें।',
    btnSave: 'सहेजें',
    byokKeyLabel: 'वैकल्पिक AI अध्ययन सहायक कुंजी',
    byokKeyHelp: '100% वैकल्पिक एवं केवल आपके ब्राउज़र में सुरक्षित। श्लोक पर आधारित प्रश्न पूछने हेतु निःशुल्क कुंजी जोड़ें।',
    btnSaveKey: 'कुंजी सहेजें',
    btnClearKey: 'कुंजी हटाएँ',
    prefBackupTitle: 'व्यक्तिगत संग्रह बैकअप, परिचय और विश्लेषण',
    btnExportJson: 'JSON निर्यात',
    btnImportJson: 'JSON आयात',
    btnGuidedTour: 'ऐप परिचय',
    posterTitle: 'श्लोक पोस्टर स्टूडियो',
    posterSub: 'सुंदर श्लोक चित्र कार्ड बनाएँ · 1:1, 4:5, 9:16 एवं 16:9',
    posterTheme: 'पोस्टर थीम',
    posterRatio: 'चित्र अनुपात',
    posterIncludeTrans: 'अर्थ सहित',
    posterOutline: 'संस्कृत अक्षर रूपरेखा',
    posterWatermark: 'कस्टम फ़ुटर नाम',
    posterDownload: 'उच्च-गुणवत्ता PNG डाउनलोड',
    zenTanpura: 'तानपुरा',
    zenRecite: 'पाठ सुनें',
    zenExit: 'ध्यान कक्ष बंद',
    zenPrev: 'पिछला',
    zenNext: 'अगला',
    zenStartTimer: 'ध्यान टाइमर शुरू',
    zenPauseTimer: 'रोकें',
    zenResumeTimer: 'फिर शुरू करें',
    heroEyebrow: 'आदिकाव्य · महर्षि वाल्मीकि · मुक्त डिजिटल संस्करण',
    heroDesc: 'श्रीमद्वाल्मीकिरामायणम् के संपूर्ण 7 काण्ड, 648 सर्ग और 23,291 श्लोकों का अध्ययन करें—शब्दार्थ, 108 पात्र कोश, 12 भारतीय लिपियों, पारायण पुस्तक मोड और ऑफ़लाइन पठन के साथ।',
    btnStartReading: 'बालकाण्ड प्रारंभ करें',
    btnSundaraQuick: 'सुन्दरकाण्ड',
    btnProHub: 'अध्ययन केंद्र',
    btnSyncOffline: 'ऑफ़लाइन सहेजें',
    btnVaultReady: '7 काण्ड ऑफ़लाइन तैयार',
    kpiKandas: 'काण्ड',
    kpiSargas: 'सर्ग',
    kpiShlokas: 'श्लोक',
    kpiStudied: 'पठित',
    votdBadge: 'आज का श्लोक',
    btnStudyShloka: 'श्लोक अध्ययन',
    btnPoster: 'पोस्टर',
    btnCopy: 'कॉपी',
    kandasHeading: 'सप्त काण्ड (7 ग्रंथ)',
    kandasSub: 'सर्ग देखने, ऑफ़लाइन सहेजने या पारायण करने हेतु किसी भी काण्ड का चयन करें।',
    kandaLabel: 'काण्ड',
    sargaLabel: 'सर्ग',
    sargasLabel: 'सर्ग',
    shlokaLabel: 'श्लोक',
    shlokasLabel: 'श्लोक',
    studiedLabel: 'पठित',
    kandaName1: 'बालकाण्ड',
    kandaName2: 'अयोध्याकाण्ड',
    kandaName3: 'अरण्यकाण्ड',
    kandaName4: 'किष्किन्धाकाण्ड',
    kandaName5: 'सुन्दरकाण्ड',
    kandaName6: 'युद्धकाण्ड',
    kandaName7: 'उत्तरकाण्ड',
    kandaSub1: 'श्रीराम प्राकट्य, बाल लीला, विश्वामित्र यज्ञ एवं सीता स्वयंवर',
    kandaSub2: 'अयोध्या प्रसंग, राजधर्म, पितृ-आज्ञा एवं वन गमन',
    kandaSub3: 'दण्डकारण्य प्रवास, पंचवटी, जटायु शौर्य एवं शबरी भक्ति',
    kandaSub4: 'श्रीहनुमान मिलन, सुग्रीव मैत्री एवं वानर सेना अभियान',
    kandaSub5: 'हनुमान जी का समुद्र लंघन, अशोक वाटिका एवं लंका दहन',
    kandaSub6: 'सेतु बंधन, महायुद्ध, धर्म विजय एवं श्रीराम पट्टाभिषेक',
    kandaSub7: 'अयोध्या रामराज्य, ऐतिहासिक प्रसंग एवं उपसंहार',
    continueReading: 'अध्ययन जारी रखें',
    beginSamkshepa: 'संक्षेप रामायण से प्रारंभ करें',
    btnResume: 'आगे पढ़ें',
    randomShloka: 'कोई भी श्लोक',
    dailyGoalTitle: 'दैनिक लक्ष्य',
    streakLabel: 'अध्ययन क्रम',
    todayViewAnalytics: 'आज · विश्लेषण देखें →',
    homeBreadcrumb: 'मुख्य पृष्ठ',
    keySargasLabel: 'प्रमुख सर्ग:',
    btnStartSarga1: 'सर्ग 1 प्रारंभ करें',
    btnSavedOffline: 'ऑफ़लाइन सहेजा गया',
    btnDownloadKanda: 'ऑफ़लाइन डाउनलोड करें',
    readArrow: 'पढ़ें →',
    minRead: 'मिनट पठन',
    startLabel: 'प्रारंभ',
    endLabel: 'समाप्त',
    parayanaMode: 'पारायण पुस्तक मोड',
    cardGridMode: 'कार्ड दृश्य',
    autoScroll: 'स्वतः स्क्रॉल',
    btnPdfBooklet: 'PDF पुस्तिका',
    btnObsidianZip: 'Obsidian ZIP',
    btnAnkiCsv: 'Anki CSV',
    btnStudyArrow: 'अध्ययन →',
    btnStudyStudio: 'अध्ययन कक्ष',
    filterSargaPlaceholder: 'सर्ग संख्या या प्रसंग से छानें...',
    filterShlokaPlaceholder: 'इस सर्ग में संस्कृत, IAST या अर्थ से खोजें...',
    shownLabel: 'प्रदर्शित',
    noMatchesTitle: 'कोई परिणाम नहीं मिला',
    noMatchesSub: 'कोई अन्य शब्द, सर्ग संख्या लिखें या और काण्ड ऑफ़लाइन सहेजें।',
    searchHeading: 'संपूर्ण रामायण खोज',
    searchSub: 'सहेजे गए काण्डों, सर्गों, श्लोकों और 108 पात्रों में खोजें। सीधा श्लोक: 5.1.1',
    indexedLabel: 'श्लोक अनुक्रमित',
    searchPlaceholder: 'धर्म, हनुमान, अयोध्या, सीता खोजें या 5.1.1 पर जाएँ...',
    allKandas: 'सभी 7 काण्ड',
    matchesLabel: 'परिणाम',
    matchingChars: 'सम्बंधित रामायण पात्र',
    open108Chars: 'सभी 108 पात्र देखें →',
    resetFilter: 'फ़िल्टर हटाएँ',
    openSargaLabel: 'सर्ग खोलें',
    concordanceTitle: 'काण्ड-वार आवृत्ति वितरण (छानने हेतु क्लिक करें)',
    tapWordHint: 'संस्कृत शब्दकोश अर्थ हेतु किसी भी श्लोक शब्द पर क्लिक करें · मोबाइल पर बाएँ/दाएँ स्वाइप करें',
    chhandaLabel: 'छंद गति',
    btnReciteBoth: 'पाठ + अर्थ',
    btnSanskritAudio: 'संस्कृत',
    btnLoop: 'दोहराएँ',
    btnBookmark: 'बुकमार्क',
    btnBookmarked: 'सहेजा गया',
    btnAddFlashcard: '+ फ़्लैशकार्ड',
    btnInFlashcards: 'फ़्लैशकार्ड में',
    btnZenMode: 'ध्यान कक्ष',
    btnMemorize: 'कंठस्थ अभ्यास',
    btnShare: 'साझा करें',
    btnPrint: 'प्रिंट',
    padacchedaTitle: 'शब्द-दर-शब्द अर्थ (पदच्छेद)',
    padacchedaSub: 'प्रत्येक संस्कृत शब्द का सरल अर्थ',
    wordMeaningsBadge: 'शब्दार्थ',
    translationExposition: 'भावार्थ एवं व्याख्या',
    highlightHint: 'नीचे किसी भी वाक्य को चुनें और पुस्तकालय में सहेजने के लिए रंग बिंदु दबाएँ।',
    highlightLabel: 'हाइलाइट:',
    ramayanaTranslation: 'वाल्मीकि रामायण अनुवाद',
    primaryBadge: 'मुख्य',
    literalRendering: 'शाब्दिक अनुवाद',
    sargaContextNotes: 'सर्ग प्रसंग एवं पारंपरिक टिप्पणी',
    customSheetInsights: 'कस्टम अध्ययन शीट टिप्पणी',
    relatedShlokasTitle: 'आगे अन्वेषण करें · संबंधित श्लोक',
    relatedShlokasSub: 'वाल्मीकि रामायण के विषयानुसार जुड़े हुए प्रमुख श्लोक।',
    communityQaTitle: 'सामुदायिक प्रश्नोत्तर एवं विचार',
    communityQaConfigHint: 'सर्ग चर्चा प्रारंभ करने हेतु उन्नत सेटिंग्स में सामुदायिक चर्चा सक्रिय करें।',
    loadDiscussions: 'चर्चा लोड करें',
    configureInSettings: 'सेटिंग्स में जोड़ें',
    savedHighlights: 'सहेजे गए हाइलाइट्स',
    allArrow: 'सभी →',
    languages100Badge: '100+ भाषाएँ',
    mdPreview: 'पूर्वावलोकन',
    editMd: 'संपादित करें',
    translatorWidgetTitle: 'अतिरिक्त भाषा अनुवादक',
    translatorWidgetSub: 'इस श्लोक का किसी भी अन्य भाषा में तुरंत अनुवाद करें (स्थानीय रूप से सहेजा जाता है)।',
    btnTranslate: 'अनुवाद करें',
    scholarWidgetTitle: 'रामायण प्रश्नोत्तर विद्वान',
    scholarWidgetSub: 'इसी काण्ड, सर्ग और श्लोक के आधार पर प्रश्न पूछें।',
    scholarPlaceholder: 'जैसे: यह श्लोक धर्म के विषय में क्या शिक्षा देता है?',
    scholarAskBtn: 'विद्वान से पूछें',
    scholarConfigBtn: 'सेटिंग्स में निःशुल्क कुंजी जोड़ें',
    notesWidgetTitle: 'व्यक्तिगत अध्ययन टिप्पणी',
    notePlaceholder: 'इस श्लोक पर अपने विचार, संदर्भ या मुख्य बिंदु लिखें...',
    btnSaveNote: 'सहेजें',
    btnClear: 'साफ़ करें',
    noteSaved: 'स्थानीय रूप से सहेजा गया',
    noteEmpty: 'खाली',
    quickJumpTitle: 'श्लोक चयन',
    provenanceTitle: 'श्लोक विवरण',
    meterLabel: 'छंद',
    proHubHeading: 'रामायण विशेष अध्ययन केंद्र',
    proHubSub: 'धर्म मार्गदर्शक, 108 पात्र कोश, संबंध मानचित्र, कंठस्थ अभ्यास, फ़्लैशकार्ड एवं पारायण योजनाएँ।',
    tabCompass: 'धर्म मार्गदर्शक',
    tabCharacters: '108 पात्र कोश',
    tabGraph: 'संबंध मानचित्र',
    tabMemorizer: 'कंठस्थ अभ्यास',
    tabFlashcards: 'फ़्लैशकार्ड',
    tabPlans: 'पारायण योजनाएँ',
    tabShared: 'साझा संग्रह',
    allLabel: 'सभी',
    factionRamaLabel: 'श्रीराम एवं वानर पक्ष',
    factionRavanaLabel: 'लंका / रावण पक्ष',
    factionNeutralLabel: 'ऋषि एवं तटस्थ',
    factionRamaShort: 'श्रीराम पक्ष',
    factionRavanaShort: 'लंका पक्ष',
    factionNeutralShort: 'ऋषि / तटस्थ',
    kingdomOriginLabel: 'राज्य / वंश',
    weaponsAstrasLabel: 'अस्त्र / शस्त्र',
    lineageFatherLabel: 'वंश / पिता',
    specialPowersLabel: 'विशेष शक्तियाँ',
    notableEventsLabel: 'प्रमुख प्रसंग',
    fateOutcomeLabel: 'परिणाम / गति',
    roleTitleLabel: 'भूमिका / उपाधि',
    findInShlokas: 'श्लोकों में खोजें',
    detailsBio: 'विस्तृत परिचय',
    loadExtendedBio: 'विस्तृत जीवनी पढ़ें',
    searchShlokas: 'श्लोक खोजें',
    charSearchPlaceholder: 'हनुमान, सीता, रावण, अस्त्र, अयोध्या खोजें...',
    resetView: 'दृश्य रीसेट करें',
    graphHelp: 'वंश, अस्त्र और जीवनी देखने हेतु किसी भी पात्र पर क्लिक करें।',
    blurMaskLabel: 'धुंधला स्तर %',
    revealAll: 'सभी दिखाएँ',
    showMeaning: 'अर्थ देखें',
    rateAgain: 'पुनः (1 दिन)',
    rateHard: 'कठिन',
    rateGood: 'अच्छा',
    rateEasy: 'सरल',
    seedIconicBtn: '+8 प्रमुख श्लोक जोड़ें',
    allDueCleared: 'आज के सभी कार्ड पूर्ण!',
    daysLabel: 'दिन',
    dayPrefix: 'दिन',
    daysCompleted: 'दिन पूर्ण',
    certificatePng: 'प्रमाण-पत्र PNG',
    libraryHeading: 'व्यक्तिगत खुला पुस्तकालय',
    librarySub: 'निजी बुकमार्क, हाइलाइट्स, टिप्पणियाँ एवं पठन इतिहास — 100% आपके डिवाइस में।',
    btnShareQr: 'QR साझा करें',
    btnJsonBackup: 'JSON बैकअप',
    tabBookmarks: 'बुकमार्क',
    tabHighlights: 'हाइलाइट्स',
    tabNotes: 'टिप्पणियाँ',
    tabHistory: 'इतिहास',
    noHighlightsTitle: 'अभी कोई हाइलाइट नहीं',
    noHighlightsSub: 'अध्ययन कक्ष में किसी व्याख्या का वाक्य चुनकर सुनहरा, नीला या हरा बिंदु दबाएँ।',
    analyticsHeading: 'अध्ययन विश्लेषण एवं प्रगति',
    analyticsSub: '365-दिवसीय अध्ययन क्रम, काण्ड प्रगति एवं ऑफ़लाइन संग्रह स्थिति।',
    offlineKandasLabel: 'ऑफ़लाइन काण्ड',
    streakTodayLabel: 'क्रम / आज',
    bookmarksHighlightsLabel: 'बुकमार्क / हाइलाइट्स',
    heatmapTitle: '365-दिवसीय अध्ययन क्रम',
    chartDistTitle: 'सप्त काण्ड श्लोक वितरण एवं अध्ययन प्रगति',
    masteryTitle: '7-काण्ड प्रगति तालिका',
    translatingText: 'अनुवाद हो रहा है…',
    translatedTag: 'अनुवादित',
    showOriginal: 'मूल पाठ देखें',
    showTranslated: 'अनुवाद देखें'
  },

  gu: {
    brandTitle: 'વાલ્મીકિ રામાયણ',
    brandSub: 'મુક્ત ડિજિટલ શાસ્ત્ર પુસ્તકાલય',
    navKandas: 'કાંડ',
    navExplore: 'અન્વેષણ',
    navProHub: 'અભ્યાસ કેન્દ્ર',
    navCharacters: 'પાત્ર કોશ',
    navSearch: 'શોધ',
    navLibrary: 'સંગ્રહ',
    navAnalytics: 'વિશ્લેષણ',
    searchPlaceholderShort: 'સર્ગ, શ્લોક કે પાત્ર શોધો...',
    vaultLabel: 'ઓફલાઇન',
    vaultOfflineReady: 'ઓફલાઇન તૈયાર',
    footerTitle: 'શ્રીમદ્વાલ્મીકિરામાયણમ્ મુક્ત ડિજિટલ પુસ્તકાલય',
    footerSub: 'મફત અને મુક્ત ડિજિટલ શાસ્ત્ર પુસ્તકાલય · લોગિન વિના · ઓફલાઇન ઉપલબ્ધ',
    aboutShortcuts: 'પરિચય અને શોર્ટકટ્સ',
    offlineModeBanner: 'ઓફલાઇન મોડ · તમારા સાચવેલા પુસ્તકાલયમાંથી વાંચન',
    installBannerText: 'તમારા ડિવાઇસ પર પૂર્ણ-સ્ક્રીન ઓફલાઇન વાંચન માટે વાલ્મીકિ રામાયણ એપ ઇન્સ્ટોલ કરો.',
    btnInstallApp: 'એપ ઇન્સ્ટોલ કરો',
    btnNotNow: 'અત્યારે નહીં',
    onboardTitle: 'શ્રીમદ્વાલ્મીકિરામાયણમ્ માં આપનું સ્વાગત છે',
    onboardDesc: 'તમામ 7 કાંડ અને 648 સર્ગ તમારી ભાષામાં વાંચો, 12 ભારતીય લિપિમાં સ્વિચ કરો, અથવા ઓફલાઇન સાચવો.',
    btnReadSundara: 'સુંદરકાંડ વાંચો',
    btnLangTheme: 'ભાષા અને થીમ',
    btnGotIt: 'સમજાઈ ગયું',
    heroEyebrow: 'આદિકાવ્ય · મહર્ષિ વાલ્મીકિ · મુક્ત ડિજિટલ આવૃત્તિ',
    heroDesc: 'શ્રીમદ્વાલ્મીકિરામાયણમ્ ના તમામ 7 કાંડ, 648 સર્ગ અને 23,291 શ્લોકોનો અભ્યાસ કરો — શબ્દાર્થ, 108 પાત્ર કોશ અને ઓફલાઇન વાંચન સાથે.',
    btnStartReading: 'બાલકાંડ શરૂ કરો',
    btnSundaraQuick: 'સુંદરકાંડ',
    btnProHub: 'અભ્યાસ કેન્દ્ર',
    btnSyncOffline: 'ઓફલાઇન સાચવો',
    btnVaultReady: '7 કાંડ ઓફલાઇન તૈયાર',
    kpiKandas: 'કાંડ',
    kpiSargas: 'સર્ગ',
    kpiShlokas: 'શ્લોક',
    kpiStudied: 'વાંચેલા',
    votdBadge: 'આજનો શ્લોક',
    btnStudyShloka: 'શ્લોક અભ્યાસ',
    kandasHeading: 'સાત કાંડ (7 ગ્રંથ)',
    kandasSub: 'સર્ગ જોવા, ઓફલાઇન સાચવવા કે પારાયણ કરવા કોઈપણ કાંડ પસંદ કરો.',
    kandaLabel: 'કાંડ',
    sargaLabel: 'સર્ગ',
    sargasLabel: 'સર્ગ',
    shlokaLabel: 'શ્લોક',
    shlokasLabel: 'શ્લોક',
    studiedLabel: 'વાંચેલા',
    kandaName1: 'બાલકાંડ',
    kandaName2: 'અયોધ્યાકાંડ',
    kandaName3: 'અરણ્યકાંડ',
    kandaName4: 'કિષ્કિન્ધાકાંડ',
    kandaName5: 'સુંદરકાંડ',
    kandaName6: 'યુદ્ધકાંડ',
    kandaName7: 'ઉત્તરકાંડ',
    kandaSub1: 'શ્રીરામ પ્રાગટ્ય, બાલલીલા, વિશ્વામિત્ર યજ્ઞ અને સીતા સ્વયંવર',
    kandaSub2: 'અયોધ્યા પ્રસંગ, રાજધર્મ અને વનગમન',
    kandaSub3: 'દંડકારણ્ય પ્રવાસ, પંચવટી અને શબરી ભક્તિ',
    kandaSub4: 'શ્રીહનુમાન મિલન, સુગ્રીવ મૈત્રી અને વાનર સેના',
    kandaSub5: 'હનુમાનજીનું સમુદ્ર લંઘન, અશોક વાટિકા અને લંકા દહન',
    kandaSub6: 'સેતુ બંધન, મહાયુદ્ધ, ધર્મ વિજય અને શ્રીરામ પટ્ટાભિષેક',
    kandaSub7: 'અયોધ્યા રામરાજ્ય અને ઉપસંહાર',
    continueReading: 'વાંચન ચાલુ રાખો',
    beginSamkshepa: 'સંક્ષેપ રામાયણથી શરૂ કરો',
    btnResume: 'આગળ વાંચો',
    randomShloka: 'કોઈપણ શ્લોક',
    dailyGoalTitle: 'દૈનિક લક્ષ્ય',
    streakLabel: 'અભ્યાસ ક્રમ',
    todayViewAnalytics: 'આજ · વિશ્લેષણ જુઓ →',
    homeBreadcrumb: 'મુખ્ય પૃષ્ઠ',
    keySargasLabel: 'મુખ્ય સર્ગ:',
    btnStartSarga1: 'સર્ગ 1 શરૂ કરો',
    btnSavedOffline: 'ઓફલાઇન સાચવેલ',
    btnDownloadKanda: 'ઓફલાઇન ડાઉનલોડ કરો',
    readArrow: 'વાંચો →',
    minRead: 'મિનિટ વાંચન',
    btnStudyArrow: 'અભ્યાસ →',
    btnBookmark: 'બુકમાર્ક',
    btnBookmarked: 'સાચવેલ',
    btnSaveNote: 'નોંધ સાચવો',
    padacchedaTitle: 'શબ્દાર્થ (પદચ્છેદ)',
    translationExposition: 'ભાવાર્થ અને વ્યાખ્યા',
    relatedShlokasTitle: 'સંબંધિત શ્લોકો',
    translatingText: 'અનુવાદ ચાલુ છે…',
    translatedTag: 'અનુવાદિત',
    showOriginal: 'મૂળ પાઠ જુઓ',
    showTranslated: 'અનુવાદ જુઓ'
  }
};

/* ==========================================================================
   Country-Wise Auto Language Detection (0 ms, Offline-Safe)
   ========================================================================== */
const TIMEZONE_TO_COUNTRY = {
  'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Kathmandu': 'NP', 'Asia/Katmandu': 'NP',
  'Asia/Dhaka': 'BD', 'Asia/Tokyo': 'JP', 'Europe/London': 'GB', 'Europe/Dublin': 'IE',
  'Europe/Paris': 'FR', 'Europe/Berlin': 'DE', 'Europe/Vienna': 'AT', 'Europe/Madrid': 'ES',
  'Atlantic/Canary': 'ES', 'Europe/Moscow': 'RU', 'Europe/Samara': 'RU', 'Asia/Yekaterinburg': 'RU',
  'Asia/Novosibirsk': 'RU', 'Asia/Vladivostok': 'RU', 'Europe/Minsk': 'BY', 'Asia/Riyadh': 'SA',
  'Asia/Dubai': 'AE', 'Asia/Kuwait': 'KW', 'Asia/Qatar': 'QA', 'Asia/Bahrain': 'BH',
  'Asia/Muscat': 'OM', 'Africa/Cairo': 'EG', 'Asia/Amman': 'JO', 'Asia/Baghdad': 'IQ',
  'Africa/Casablanca': 'MA', 'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US',
  'America/Los_Angeles': 'US', 'America/Phoenix': 'US', 'America/Anchorage': 'US', 'Pacific/Honolulu': 'US',
  'America/Detroit': 'US', 'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Edmonton': 'CA',
  'America/Winnipeg': 'CA', 'America/Halifax': 'CA', 'America/Mexico_City': 'MX', 'America/Monterrey': 'MX',
  'America/Cancun': 'MX', 'America/Tijuana': 'MX', 'America/Bogota': 'CO', 'America/Lima': 'PE',
  'America/Santiago': 'CL', 'America/Caracas': 'VE', 'America/Guayaquil': 'EC', 'America/Montevideo': 'UY',
  'America/La_Paz': 'BO', 'America/Asuncion': 'PY', 'America/Guatemala': 'GT', 'America/Costa_Rica': 'CR',
  'America/Panama': 'PA', 'America/Havana': 'CU', 'America/Santo_Domingo': 'DO',
  'Asia/Singapore': 'SG', 'Pacific/Auckland': 'NZ'
};

const COUNTRY_TO_LANG = {
  IN: 'hi', NP: 'hi', BD: 'bn',
  US: 'en', GB: 'en', CA: 'en', AU: 'en', NZ: 'en', IE: 'en', SG: 'en',
  ES: 'es', MX: 'es', AR: 'es', CO: 'es', PE: 'es', CL: 'es', VE: 'es', EC: 'es',
  UY: 'es', BO: 'es', PY: 'es', GT: 'es', CR: 'es', PA: 'es', CU: 'es', DO: 'es',
  FR: 'fr', DE: 'de', AT: 'de', JP: 'ja', RU: 'ru', BY: 'ru',
  SA: 'ar', AE: 'ar', KW: 'ar', QA: 'ar', BH: 'ar', OM: 'ar', EG: 'ar', JO: 'ar', IQ: 'ar', MA: 'ar'
};

export function detectUserCountry() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (TIMEZONE_TO_COUNTRY[tz]) return TIMEZONE_TO_COUNTRY[tz];
    if (tz.startsWith('America/Argentina/')) return 'AR';
    if (tz.startsWith('America/Indiana/') || tz.startsWith('America/Kentucky/')) return 'US';
    if (tz.startsWith('Australia/')) return 'AU';
  } catch { /* fallback */ }

  const candidates = Array.isArray(navigator.languages) && navigator.languages.length
    ? navigator.languages
    : [navigator.language || ''];

  for (const raw of candidates) {
    const parts = String(raw || '').split(/[-_]/);
    if (parts.length >= 2) {
      const region = parts[parts.length - 1].toUpperCase();
      if (COUNTRY_TO_LANG[region]) return region;
    }
  }
  return '';
}

export function detectDeviceLanguage() {
  const country = detectUserCountry();
  if (country && COUNTRY_TO_LANG[country] && SUPPORTED_CODES.has(COUNTRY_TO_LANG[country])) {
    return COUNTRY_TO_LANG[country];
  }
  const candidates = Array.isArray(navigator.languages) && navigator.languages.length
    ? navigator.languages
    : [navigator.language || 'en'];

  for (const raw of candidates) {
    const base = String(raw || '').toLowerCase().split(/[-_]/)[0];
    if (SUPPORTED_CODES.has(base)) return base;
  }
  return 'en';
}

let activeLangCode = 'en';
let activeUiDict = { ...UI_PACKS.en };

export function getActiveLang() {
  return activeLangCode;
}

export function getActiveLangMeta() {
  return APP_LANGUAGES.find((l) => l.code === activeLangCode) || APP_LANGUAGES[1];
}

export function t(key, fallback = '') {
  return activeUiDict[key] || UI_PACKS.en[key] || fallback || key;
}

export function getLocalizedKandaName(kandaNum, fallbackObj = null) {
  const k = Number(kandaNum) || 1;
  return t(`kandaName${k}`, fallbackObj?.name_en || `Kanda ${k}`);
}

export function getLocalizedKandaSubtitle(kandaNum, fallbackObj = null) {
  const k = Number(kandaNum) || 1;
  return t(`kandaSub${k}`, fallbackObj?.subtitle || '');
}

export function applyStaticI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key, el.textContent);
  });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (key) el.setAttribute('placeholder', t(key, el.getAttribute('placeholder') || ''));
  });
}

/* ==========================================================================
   Hardened 3-Tier Zero-CORS Content Translation Engine
   ========================================================================== */
const memTransCache = new Map();
const inFlightTrans = new Map();
const browserTranslators = new Map();

const transQueue = [];
let activeWorkers = 0;
const MAX_TRANS_CONCURRENCY = 2;

let gtxBlockedUntil = 0;
let myMemoryBlockedUntil = 0;

function enqueueTranslationTask(fn) {
  return new Promise((resolve, reject) => {
    transQueue.push({ fn, resolve, reject });
    drainQueue();
  });
}

function drainQueue() {
  while (activeWorkers < MAX_TRANS_CONCURRENCY && transQueue.length > 0) {
    const job = transQueue.shift();
    activeWorkers++;
    Promise.resolve()
      .then(job.fn)
      .then(job.resolve, job.reject)
      .finally(() => {
        setTimeout(() => {
          activeWorkers--;
          drainQueue();
        }, 120);
      });
  }
}

function splitTextIntoChunks(text, maxChars = 420) {
  const clean = String(text || '').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const chunks = [];
  const paragraphs = clean.split(/\n+/);
  for (const para of paragraphs) {
    if (para.length <= maxChars) { chunks.push(para); continue; }
    const sentences = para.split(/(?<=[।.!?])\s+/);
    let buf = '';
    for (const sent of sentences) {
      if ((buf + ' ' + sent).trim().length <= maxChars) {
        buf = (buf ? `${buf} ${sent}` : sent).trim();
      } else {
        if (buf) chunks.push(buf);
        buf = sent.length <= maxChars ? sent : sent.slice(0, maxChars);
      }
    }
    if (buf) chunks.push(buf);
  }
  return chunks;
}

function isValidTranslationOutput(text) {
  const tOut = String(text || '').trim();
  if (!tOut) return false;
  if (/MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID LANGUAGE PAIR|PLEASE SELECT TWO DISTINCT/i.test(tOut)) {
    return false;
  }
  return true;
}

async function tryBrowserTranslator(chunk, sourceLang, targetLang) {
  const api = typeof self !== 'undefined' ? self.Translator : null;
  if (!api || typeof api.create !== 'function') return null;
  const sl = sourceLang === 'sa' || sourceLang === 'auto' ? 'en' : sourceLang;
  if (sl === targetLang) return chunk;
  const pairKey = `${sl}->${targetLang}`;
  try {
    let inst = browserTranslators.get(pairKey);
    if (inst === false) return null;
    if (!inst) {
      if (typeof api.availability === 'function') {
        const avail = await api.availability({ sourceLanguage: sl, targetLanguage: targetLang });
        if (avail === 'unavailable') { browserTranslators.set(pairKey, false); return null; }
      }
      inst = await api.create({ sourceLanguage: sl, targetLanguage: targetLang });
      browserTranslators.set(pairKey, inst);
    }
    const out = await inst.translate(chunk);
    return isValidTranslationOutput(out) ? out.trim() : null;
  } catch {
    browserTranslators.set(pairKey, false);
    return null;
  }
}

async function fetchMyMemory(chunk, sourceLang, targetLang) {
  if (Date.now() < myMemoryBlockedUntil) throw new Error('MyMemory paused');
  const sl = sourceLang === 'sa' ? 'hi' : (sourceLang === 'auto' || !sourceLang ? 'en' : sourceLang);
  if (sl === targetLang) return chunk;

  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}&langpair=${encodeURIComponent(sl)}|${encodeURIComponent(targetLang)}&de=archive@thegopal.com`;
  const res = await fetch(url);
  if (res.status === 429) { myMemoryBlockedUntil = Date.now() + 10 * 60 * 1000; throw new Error('MyMemory 429'); }
  if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
  const data = await res.json();
  const out = data?.responseData?.translatedText;
  if (!isValidTranslationOutput(out)) {
    if (/MYMEMORY WARNING/i.test(String(out || ''))) myMemoryBlockedUntil = Date.now() + 30 * 60 * 1000;
    throw new Error('Invalid MyMemory output');
  }
  return out.trim();
}

async function fetchGoogleGtx(chunk, sourceLang, targetLang) {
  if (Date.now() < gtxBlockedUntil) throw new Error('GTX circuit open');
  const sl = sourceLang === 'sa' ? 'auto' : (sourceLang || 'auto');
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(chunk)}`;
  try {
    const res = await fetch(url);
    if (!res.ok) {
      if (res.status === 429 || res.status === 403) gtxBlockedUntil = Date.now() + 15 * 60 * 1000;
      throw new Error(`GTX HTTP ${res.status}`);
    }
    const data = await res.json();
    if (!Array.isArray(data?.[0])) throw new Error('Invalid GTX response');
    return data[0].map((seg) => seg?.[0] || '').join('').trim();
  } catch (err) {
    gtxBlockedUntil = Date.now() + 15 * 60 * 1000;
    throw err;
  }
}

async function translateChunk(chunk, sourceLang, targetLang) {
  const nativeHit = await tryBrowserTranslator(chunk, sourceLang, targetLang);
  if (nativeHit) return nativeHit;
  try {
    return await fetchMyMemory(chunk, sourceLang, targetLang);
  } catch {
    return await fetchGoogleGtx(chunk, sourceLang, targetLang);
  }
}

export async function translateContent(text, sourceLang, targetLang, cacheKey = '') {
  const clean = String(text || '').trim();
  if (!clean) return { text: '', translated: false, fromCache: true };
  if (!targetLang || sourceLang === targetLang) {
    return { text: clean, translated: false, fromCache: true };
  }

  const fullMemKey = `${cacheKey || clean.slice(0, 80)}::${targetLang}`;
  if (memTransCache.has(fullMemKey)) {
    return { text: memTransCache.get(fullMemKey), translated: true, fromCache: true };
  }

  if (cacheKey) {
    const dbHit = await getCachedTranslation(cacheKey, targetLang).catch(() => null);
    if (dbHit?.text && isValidTranslationOutput(dbHit.text)) {
      memTransCache.set(fullMemKey, dbHit.text);
      return { text: dbHit.text, translated: true, fromCache: true };
    }
  }

  if (inFlightTrans.has(fullMemKey)) return inFlightTrans.get(fullMemKey);

  const promise = enqueueTranslationTask(async () => {
    const chunks = splitTextIntoChunks(clean, 420);
    const translatedParts = [];
    for (const chunk of chunks) {
      translatedParts.push(await translateChunk(chunk, sourceLang, targetLang));
    }
    const finalOutput = translatedParts.join('\n');
    if (!isValidTranslationOutput(finalOutput)) {
      throw new Error('Translation temporarily unavailable');
    }
    memTransCache.set(fullMemKey, finalOutput);
    if (cacheKey && finalOutput) {
      await saveCachedTranslation(cacheKey, targetLang, finalOutput).catch(() => {});
    }
    return { text: finalOutput, translated: true, fromCache: false };
  });

  inFlightTrans.set(fullMemKey, promise);
  try {
    return await promise;
  } finally {
    inFlightTrans.delete(fullMemKey);
  }
}

/* ==========================================================================
   Dynamic UI Pack Builder (Auto-Translates Missing Keys for ALL 16 Languages)
   ========================================================================== */
async function buildDynamicUiPack(targetLang, basePack = {}) {
  const allKeys = Object.keys(UI_PACKS.en);
  const missingKeys = allKeys.filter((k) => !basePack[k]);
  if (!missingKeys.length) return { ...UI_PACKS.en, ...basePack };

  const cachedPack = await getCachedTranslation('__ui_pack_v2__', targetLang).catch(() => null);
  let merged = { ...UI_PACKS.en, ...basePack };
  if (cachedPack?.text) {
    try {
      const parsed = JSON.parse(cachedPack.text);
      merged = { ...merged, ...parsed, ...basePack };
      const stillMissing = allKeys.filter((k) => !parsed[k] && !basePack[k]);
      if (stillMissing.length === 0) return merged;
    } catch { /* rebuild */ }
  }

  // Batch-translate missing UI keys (10 keys per request, permanently cached)
  const translatedMap = {};
  const BATCH_SIZE = 10;
  for (let i = 0; i < missingKeys.length; i += BATCH_SIZE) {
    const batchKeys = missingKeys.slice(i, i + BATCH_SIZE);
    const joined = batchKeys.map((k) => UI_PACKS.en[k].replace(/\n/g, ' ')).join('\n');
    try {
      const res = await translateContent(joined, 'en', targetLang, `__ui_batch_v2_${i}__`);
      const lines = res.text.split('\n').map((s) => s.trim());
      if (lines.length === batchKeys.length) {
        batchKeys.forEach((k, idx) => {
          if (lines[idx]) translatedMap[k] = lines[idx];
        });
      }
    } catch {
      break; // Stop gracefully if offline
    }
  }

  const finalPack = { ...merged, ...translatedMap, ...basePack };
  if (Object.keys(translatedMap).length > 0) {
    await saveCachedTranslation('__ui_pack_v2__', targetLang, JSON.stringify(finalPack)).catch(() => {});
  }
  return finalPack;
}

export async function setActiveLanguage(prefCode = 'auto') {
  const resolved = prefCode === 'auto' || !SUPPORTED_CODES.has(prefCode)
    ? detectDeviceLanguage()
    : prefCode;

  activeLangCode = resolved;
  const meta = getActiveLangMeta();
  document.documentElement.lang = resolved;
  document.documentElement.dir = meta.dir || 'ltr';

  if (resolved === 'en') {
    activeUiDict = { ...UI_PACKS.en };
  } else if (resolved === 'hi') {
    activeUiDict = { ...UI_PACKS.en, ...UI_PACKS.hi };
  } else {
    // Instantly load native pack / cache first, then fill any missing keys cleanly
    const nativePartial = UI_PACKS[resolved] || {};
    const cachedPack = await getCachedTranslation('__ui_pack_v2__', resolved).catch(() => null);
    if (cachedPack?.text) {
      try {
        activeUiDict = { ...UI_PACKS.en, ...JSON.parse(cachedPack.text), ...nativePartial };
      } catch {
        activeUiDict = { ...UI_PACKS.en, ...nativePartial };
      }
    } else {
      activeUiDict = { ...UI_PACKS.en, ...nativePartial };
      // Fill remaining UI keys in background and re-apply static labels seamlessly
      buildDynamicUiPack(resolved, nativePartial).then((full) => {
        if (activeLangCode === resolved) {
          activeUiDict = full;
          applyStaticI18n(document);
        }
      }).catch(() => {});
    }
  }

  applyStaticI18n(document);
  return resolved;
}

/* ==========================================================================
   IntersectionObserver Lazy Auto-Translator for Sargas, Shlokas & Characters
   ========================================================================== */
export function observeAutoTranslations(rootEl, targetLang, enabled = true) {
  if (!rootEl || !enabled || !targetLang) return () => {};

  const targets = [...rootEl.querySelectorAll('[data-auto-translate="1"]')];
  if (targets.length === 0) return () => {};

  const processElement = async (el) => {
    if (el.dataset.transDone === targetLang || el.dataset.transBusy === '1') return;
    const srcLang = el.dataset.srcLang || 'en';
    const origText = el.dataset.origText || el.textContent || '';
    const cacheKey = el.dataset.cacheKey || '';

    if (!origText.trim() || srcLang === targetLang) {
      el.dataset.transDone = targetLang;
      return;
    }

    el.dataset.transBusy = '1';
    const statusHost = el.parentElement?.querySelector('[data-trans-status]');
    if (statusHost) {
      statusHost.innerHTML = `<span class="trans-pill"><span class="trans-dot"></span>${t('translatingText')}</span>`;
    }

    try {
      const res = await translateContent(origText, srcLang, targetLang, cacheKey);
      if (!el.isConnected) return;

      el.textContent = res.text;
      el.dataset.transDone = targetLang;
      el.dataset.translatedText = res.text;
      el.dataset.showingOriginal = '0';

      if (statusHost) {
        statusHost.innerHTML = `
          <span class="trans-pill done">${t('translatedTag')}</span>
          <button type="button" class="wiki-link-btn" data-toggle-orig="1">${t('showOriginal')}</button>
        `;
        statusHost.querySelector('[data-toggle-orig]')?.addEventListener('click', (ev) => {
          const showingOrig = el.dataset.showingOriginal === '1';
          if (showingOrig) {
            el.textContent = el.dataset.translatedText;
            el.dataset.showingOriginal = '0';
            ev.currentTarget.textContent = t('showOriginal');
          } else {
            el.textContent = origText;
            el.dataset.showingOriginal = '1';
            ev.currentTarget.textContent = t('showTranslated');
          }
        });
      }
    } catch {
      if (statusHost) statusHost.innerHTML = '';
    } finally {
      delete el.dataset.transBusy;
    }
  };

  if (typeof IntersectionObserver !== 'function') {
    targets.forEach((el) => processElement(el));
    return () => {};
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          observer.unobserve(entry.target);
          processElement(entry.target);
        }
      }
    },
    { rootMargin: '90px 0px' }
  );

  targets.forEach((el) => observer.observe(el));
  return () => observer.disconnect();
}