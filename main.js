/* ==========================================================================
   Anbu — Interactive Systems Launchpad
   Modular vanilla ES6+. No frameworks, no build step.

   index.html draws the frame. site.config.js holds the content.
   This file renders the content, wires the interactions, and keeps the
   GitHub telemetry fresh.

   Modules:
   1. Config, constants and helpers
   2. Theme + oscilloscope grid
   3. Toast + clipboard
   4. Content rendering (profile, hero, cards, footer)
   5. Overlays (focus trap, support modal)
   6. Command palette
   7. Acoustic hero canvas
   8. GitHub data layer (snapshot cache + live API + topics)
   9. Repository explorer
   10. Scroll reveals, active nav, misc
   ========================================================================== */
'use strict';

(() => {
  const root = document.documentElement;

  /* 1. CONFIG, CONSTANTS & HELPERS ----------------------------------------- */
  const CONFIG = window.SITE_CONFIG || {};
  const PROFILE = CONFIG.profile || {};
  const HERO = CONFIG.hero || {};
  const SECTIONS = CONFIG.sections || {};
  const GH_CONFIG = CONFIG.github || {};
  const SUPPORT = CONFIG.support || {};
  const FOOTER = CONFIG.footer || {};

  const EMAIL = PROFILE.email || '';
  const UPI_ID = PROFILE.upiId || '';
  const HAS_QR = PROFILE.hasQr === true;
  const GITHUB_USER = GH_CONFIG.username || PROFILE.githubUser || 'Alphalite07';
  const CACHE_FILE = GH_CONFIG.cacheFile || 'github-cache.json';
  const REPO_PAGE = Math.max(1, Number(GH_CONFIG.initialVisibleCount) || 6);
  const SYNC_TOPICS = GH_CONFIG.autoPromoteTopics || {};
  const CACHE_TTL = Math.max(1, Number(GH_CONFIG.cacheTtlMinutes) || 30) * 60 * 1000;

  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isMac = /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent);

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  const store = {
    get(key) {
      try { return localStorage.getItem(key); } catch (err) { return null; }
    },
    set(key, value) {
      try { localStorage.setItem(key, value); } catch (err) { /* private mode */ }
    }
  };

  const prefersReduced = () => REDUCED_MOTION.matches;

  /** Fill `{year}` and `{apps}` tokens in configured strings. */
  function tokens(text, extras) {
    const map = { year: String(new Date().getFullYear()), ...extras };
    return String(text || '').replace(/\{(\w+)\}/g, (match, key) => (
      Object.prototype.hasOwnProperty.call(map, key) ? String(map[key]) : match
    ));
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function safeUrl(url) {
    if (!url) return '';
    const value = String(url).trim();
    if (/^https?:\/\//i.test(value)) return value;
    if (value.startsWith('#') || value.startsWith('/') || value.startsWith('mailto:')) return value;
    if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(value)) return `https://${value}`;
    return value;
  }

  /* 2. THEME + OSCILLOSCOPE GRID ------------------------------------------- */
  const themeButtons = $$('[data-theme-toggle]');
  const gridButton = $('[data-toggle-grid]');

  function currentTheme() {
    return root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  }

  function syncThemeUI() {
    const theme = currentTheme();
    const isDark = theme === 'dark';
    const nextName = isDark ? 'Alabaster Light' : 'Obsidian Dark';
    const currentName = isDark ? 'Obsidian' : 'Alabaster';

    themeButtons.forEach((button) => {
      button.setAttribute('aria-pressed', String(isDark));
      button.setAttribute('aria-label', `Switch to ${nextName} theme`);
    });
    $$('[data-theme-label]').forEach((label) => { label.textContent = currentName; });

    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#0B0D10' : '#F8F7F4');
  }

  function setTheme(theme, persist = true) {
    root.setAttribute('data-theme', theme);
    if (persist) store.set('anbu-theme', theme);
    syncThemeUI();
    document.dispatchEvent(new CustomEvent('themechange', { detail: { theme } }));
  }

  function toggleTheme() {
    setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
  }

  function syncGridUI() {
    const on = root.getAttribute('data-grid') === 'on';
    if (gridButton) gridButton.setAttribute('aria-pressed', String(on));
  }

  function toggleGrid() {
    const next = root.getAttribute('data-grid') === 'on' ? 'off' : 'on';
    root.setAttribute('data-grid', next);
    store.set('anbu-grid', next);
    syncGridUI();
    showToast(next === 'on' ? 'Oscilloscope grid on' : 'Oscilloscope grid off');
  }

  themeButtons.forEach((button) => button.addEventListener('click', toggleTheme));
  if (gridButton) gridButton.addEventListener('click', toggleGrid);

  syncThemeUI();
  syncGridUI();

  // Follow the OS only while the visitor has not chosen a theme.
  const systemScheme = window.matchMedia('(prefers-color-scheme: light)');
  const onSystemScheme = (event) => {
    if (!store.get('anbu-theme')) setTheme(event.matches ? 'light' : 'dark', false);
  };
  if (systemScheme.addEventListener) systemScheme.addEventListener('change', onSystemScheme);
  else if (systemScheme.addListener) systemScheme.addListener(onSystemScheme);

  /* 3. TOAST + CLIPBOARD ---------------------------------------------------- */
  const toast = $('#toast');
  let toastTimer = null;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2200);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (err) { /* fall through to the legacy path */ }

    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0;';
    document.body.appendChild(field);
    field.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    field.remove();
    return ok;
  }

  async function copyEmail() {
    const ok = await copyText(EMAIL);
    showToast(ok ? 'Email copied to clipboard' : `Copy failed — ${EMAIL}`);
  }

  /* 4. CONTENT RENDERING ---------------------------------------------------- */
  function applyMeta() {
    const seo = CONFIG.seo || {};
    if (seo.title) {
      document.title = seo.title;
      const tune = (selector, value) => { const node = $(selector); if (node) node.setAttribute('content', value); };
      tune('meta[property="og:title"]', seo.title);
      tune('meta[name="twitter:title"]', seo.title);
    }
    if (seo.description) {
      const tune = (selector, value) => { const node = $(selector); if (node) node.setAttribute('content', value); };
      tune('meta[name="description"]', seo.description);
      tune('meta[property="og:description"]', seo.description);
      tune('meta[name="twitter:description"]', seo.description);
    }
    if (seo.url) {
      const canon = $('link[rel="canonical"]');
      if (canon) canon.setAttribute('href', seo.url);
      const og = $('meta[property="og:url"]');
      if (og) og.setAttribute('content', seo.url);
    }
    if (PROFILE.avatarUrl) {
      $$('[data-avatar], meta[property="og:image"], meta[name="twitter:image"]').forEach((node) => {
        if (node.tagName === 'META') node.setAttribute('content', PROFILE.avatarUrl);
        else node.setAttribute('src', PROFILE.avatarUrl);
      });
    }
  }

  function renderBrand() {
    const name = PROFILE.name || 'anbu';
    const handle = PROFILE.handle || GITHUB_USER.toLowerCase();
    $$('[data-brand-word]').forEach((node) => {
      node.textContent = '';
      node.append(document.createTextNode(name.toLowerCase() + ' '));
      const slash = el('span', 'brand__slash', '//');
      node.append(slash, document.createTextNode(' ' + handle.toLowerCase()));
    });
    const brand = $('.brand');
    if (brand) brand.setAttribute('aria-label', `${name}, back to top`);
    if (PROFILE.avatarUrl) $$('[data-avatar]').forEach((img) => { img.src = PROFILE.avatarUrl; });
  }

  function renderNav() {
    $$('[data-nav]').forEach((link) => {
      const section = SECTIONS[link.dataset.nav];
      if (section && section.nav) link.textContent = section.nav;
    });
  }

  function renderSectionHeads() {
    Object.entries(SECTIONS).forEach(([key, section], index) => {
      const head = $(`[data-section-head="${key}"]`);
      if (!head) return;
      head.textContent = '';
      const copy = el('div');
      copy.append(
        el('p', 'eyebrow mono', `${String(index + 1).padStart(2, '0')} / ${section.eyebrow || key}`),
        el('h2', 'section-title', section.title || key)
      );
      if (section.titleId) copy.querySelector('h2').id = section.titleId;
      head.append(copy, el('p', 'section-desc', section.desc || ''));
    });

    // The repo section has its own head layout with the "all repos" switch.
    const sectionKeys = Object.keys(SECTIONS);
    $$('[data-sec]').forEach((node) => {
      const [key, field] = node.dataset.sec.split('.');
      const section = SECTIONS[key];
      if (!section || !section[field]) return;
      if (field === 'eyebrow') {
        const position = sectionKeys.indexOf(key);
        const prefix = position >= 0 ? `${String(position + 1).padStart(2, '0')} / ` : '';
        node.textContent = prefix + section[field];
        return;
      }
      node.textContent = section[field];
    });
  }

  function resolveCtaTarget(target) {
    if (!target) return '';
    if (target.startsWith('social:')) {
      return safeUrl((PROFILE.social || {})[target.slice(7)] || '');
    }
    return safeUrl(target);
  }

  const EXTERNAL_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"></path></svg>';
  const DOWN_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14m0 0 6-6m-6 6-6-6"></path></svg>';
  const COPY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V6a2 2 0 0 1 2-2h9"></path></svg>';

  function renderHero(cardCount) {
    const status = $('[data-hero="statusPill"]');
    if (status) status.textContent = HERO.statusPill || PROFILE.status || '';

    const headline = $('[data-hero="headline"]');
    if (headline && HERO.headline) {
      headline.textContent = '';
      headline.append(document.createTextNode(HERO.headline.lead || ''));
      headline.append(document.createElement('br'));
      headline.append(el('span', 'text-emerald', HERO.headline.accent || ''));
      headline.append(document.createTextNode(HERO.headline.tail || ''));
    }

    const bio = $('[data-hero="bio"]');
    if (bio) bio.textContent = tokens(HERO.bio || PROFILE.bio || '', { apps: cardCount });

    const strip = $('[data-hero="strip"]');
    if (strip) {
      strip.textContent = '';
      (HERO.capabilityStrip || []).forEach((item, index, list) => {
        strip.append(el('span', null, tokens(item, { apps: cardCount })));
        if (index < list.length - 1) {
          const sep = el('span', 'capability-strip__sep', '·');
          sep.setAttribute('aria-hidden', 'true');
          strip.append(sep);
        }
      });
      strip.setAttribute('aria-label', 'Capabilities');
    }

    const actions = $('[data-hero="ctas"]');
    if (actions) {
      actions.textContent = '';
      (HERO.ctas || []).forEach((cta) => {
        if (cta.action === 'copy-email') {
          const button = el('button', `btn btn--${cta.kind || 'quiet'}`);
          button.type = 'button';
          button.setAttribute('data-copy-email', '');
          button.innerHTML = COPY_ICON;
          button.append(document.createTextNode(' ' + (cta.label || 'Copy email')));
          actions.append(button);
          return;
        }
        const href = resolveCtaTarget(cta.target);
        if (!href) return;
        const link = el('a', `btn btn--${cta.kind || 'ghost'}`, cta.label || href);
        link.href = href;
        const external = /^https?:/i.test(href);
        if (external) {
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
        }
        if (href.startsWith('#')) link.innerHTML = (cta.label || '') + ' ' + DOWN_ICON;
        else if (external) link.innerHTML = (cta.label || '') + ' ' + EXTERNAL_ICON;
        actions.append(link);
      });
    }

    const telemetry = $('[data-hero="telemetry"]');
    if (telemetry) {
      telemetry.textContent = '';
      (HERO.telemetry || []).forEach((row) => {
        const line = el('div', 'telemetry-row');
        const value = el('span', `telemetry-row__val${row.accent ? ' text-emerald' : ''}`, tokens(row.value));
        line.append(el('span', 'telemetry-row__key', row.key), value);
        telemetry.append(line);
      });
      const bars = el('div', 'telemetry-bars');
      bars.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 8; i += 1) bars.append(el('span'));
      telemetry.append(bars);
    }
  }

  /* --- GitHub state (shared by every card) ------------------------------- */
  const GH = {
    repos: [],
    index: new Map(),
    syncedAt: '',
    origin: 'none',
    liveFailed: false
  };

  function normalizeRepo(raw) {
    return {
      name: String(raw.name || ''),
      description: raw.description || '',
      htmlUrl: raw.htmlUrl || raw.html_url || '',
      homepage: raw.homepage || '',
      language: raw.language || '',
      stars: Number(raw.stars ?? raw.stargazers_count ?? 0),
      topics: Array.isArray(raw.topics) ? raw.topics : [],
      pushedAt: raw.pushedAt || raw.pushed_at || '',
      updatedAt: raw.updatedAt || raw.updated_at || '',
      hasPages: Boolean(raw.hasPages ?? raw.has_pages),
      fork: Boolean(raw.fork),
      archived: Boolean(raw.archived),
      release: raw.release || null
    };
  }

  function repoFor(name) {
    return name ? GH.index.get(String(name).toLowerCase()) : null;
  }

  function repoTitle(repo) {
    if (!repo) return '';
    const key = repo.name.toLowerCase();
    return (GH_CONFIG.repoTitleOverrides || {})[key] || repo.name;
  }

  function repoDesc(repo) {
    if (!repo) return '';
    const key = repo.name.toLowerCase();
    return (GH_CONFIG.repoDescOverrides || {})[key] || repo.description || '';
  }

  /** Live URL from GitHub, ignoring the bare profile Pages root. */
  function liveFromRepo(repo) {
    if (!repo) return '';
    let url = repo.homepage || '';
    if (!repo.homepage && repo.hasPages) {
      url = `https://${GITHUB_USER.toLowerCase()}.github.io/${repo.name}/`;
    }
    if (!url) return '';
    if (/^https?:\/\/[^/]*\.github\.io\/?$/i.test(url)) return '';
    return safeUrl(url);
  }

  function relativeTime(isoDate) {
    const then = new Date(isoDate).getTime();
    if (Number.isNaN(then)) return 'recently';
    const diffSeconds = Math.round((then - Date.now()) / 1000);
    const units = [
      ['year', 31536000],
      ['month', 2592000],
      ['week', 604800],
      ['day', 86400],
      ['hour', 3600],
      ['minute', 60]
    ];
    const formatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto', style: 'short' });
    for (const [unit, seconds] of units) {
      if (Math.abs(diffSeconds) >= seconds || unit === 'minute') {
        return formatter.format(Math.round(diffSeconds / seconds), unit);
      }
    }
    return 'recently';
  }

  function formatStars(count) {
    if (count >= 1000) return `${(count / 1000).toFixed(count >= 10000 ? 0 : 1)}k`;
    return String(count);
  }

  /** Names already shown as a flagship or system card. */
  function configuredRepoNames() {
    const names = new Set();
    [...(CONFIG.flagships || []), ...(CONFIG.coreSystems || [])].forEach((item) => {
      if (item && item.repo) names.add(String(item.repo).toLowerCase());
    });
    (GH_CONFIG.extraExcludedRepos || []).forEach((name) => names.add(String(name).toLowerCase()));
    return names;
  }

  function promotedRepos(kind) {
    const topic = SYNC_TOPICS[kind];
    if (!topic) return [];
    const known = configuredRepoNames();
    return GH.repos.filter((repo) => (
      !repo.fork
      && repo.topics.map((tag) => tag.toLowerCase()).includes(String(topic).toLowerCase())
      && !known.has(repo.name.toLowerCase())
    ));
  }

  function repoToCard(repo) {
    const topicTags = repo.topics.filter((tag) => (
      tag.toLowerCase() !== String(SYNC_TOPICS.flagship || '').toLowerCase()
      && tag.toLowerCase() !== String(SYNC_TOPICS.system || '').toLowerCase()
    ));
    return {
      title: repoTitle(repo),
      repo: repo.name,
      tag: topicTags.slice(0, 3).map((tag) => tag.replace(/-/g, ' ')).join(' · ') || 'GitHub project',
      badge: repo.release ? repo.release : '',
      summary: repoDesc(repo),
      pills: topicTags.slice(0, 5),
      cue: '',
      liveUrl: liveFromRepo(repo),
      sourceUrl: repo.htmlUrl || `https://github.com/${GITHUB_USER}/${repo.name}`,
      promoted: true
    };
  }

  function telemetryChip(text, className) {
    return el('span', className || '', text);
  }

  /** Paint stars, language, release and update age onto every card. */
  function paintTelemetry() {
    $$('[data-repo]').forEach((card) => {
      const slot = $('[data-telemetry]', card);
      if (!slot) return;
      const repo = repoFor(card.dataset.repo);
      slot.textContent = '';
      if (!repo) {
        slot.hidden = true;
        return;
      }
      const parts = [];
      if (repo.language) parts.push(telemetryChip(repo.language, 'card-telemetry__lang'));
      if (repo.release) parts.push(telemetryChip(repo.release, 'card-telemetry__release'));
      if (repo.stars > 0) parts.push(telemetryChip(`★ ${formatStars(repo.stars)}`, 'card-telemetry__stars'));
      if (repo.pushedAt || repo.updatedAt) {
        const at = repo.pushedAt || repo.updatedAt;
        const chip = telemetryChip(`Updated ${relativeTime(at)}`, 'card-telemetry__updated');
        chip.title = new Date(at).toLocaleString();
        parts.push(chip);
      }
      if (!parts.length) {
        slot.hidden = true;
        return;
      }
      parts.forEach((part) => slot.append(part));
      slot.hidden = false;
      slot.setAttribute('aria-label', 'Live GitHub telemetry');
    });
  }

  /* --- Flagship cards ---------------------------------------------------- */
  const appGrid = $('#app-grid');
  const systemsGrid = $('#systems-grid');

  function flagshipCards() {
    const configured = (CONFIG.flagships || [])
      .filter((item) => item && !item.hidden)
      .map((item) => ({ ...item }));
    const promoted = promotedRepos('flagship').map(repoToCard);
    return [...configured, ...promoted];
  }

  function appCard(item, index, spotlight) {
    const card = el('article', `app-card reveal${spotlight ? ' app-card--spotlight' : ''}`);
    card.style.setProperty('--i', String(index % 8));
    if (item.repo) card.dataset.repo = String(item.repo).toLowerCase();

    const repo = repoFor(item.repo);
    const liveUrl = safeUrl(item.liveUrl || liveFromRepo(repo));
    const sourceUrl = safeUrl(item.sourceUrl || (repo && repo.htmlUrl)
      || (item.repo ? `https://github.com/${GITHUB_USER}/${item.repo}` : ''));

    const head = el('div', 'app-card__head');
    head.append(el('p', 'app-card__tag mono', item.tag || ''));
    const number = el('span', 'app-card__index mono', String(index + 1).padStart(2, '0'));
    number.setAttribute('aria-hidden', 'true');
    head.append(number);
    card.append(head);

    if (spotlight && item.badge) card.append(el('p', 'app-card__badge mono', item.badge));

    card.append(el('h3', 'app-card__title', item.title || ''));

    if (item.summary) card.append(el('p', 'app-card__summary', item.summary));

    if (Array.isArray(item.pills) && item.pills.length) {
      const pills = el('ul', 'pills');
      pills.setAttribute('aria-label', 'Architecture');
      item.pills.forEach((pill) => pills.append(el('li', 'pill', pill)));
      card.append(pills);
    }

    const telemetry = el('div', 'card-telemetry mono');
    telemetry.setAttribute('data-telemetry', '');
    telemetry.hidden = true;
    card.append(telemetry);

    const foot = el('div', 'app-card__foot');

    if (item.cue) {
      const cue = el('p', 'app-cue');
      cue.append(
        el('span', 'app-cue__label', 'Try inside'),
        el('span', 'app-cue__arrow', '→'),
        el('span', null, item.cue)
      );
      cue.children[1].setAttribute('aria-hidden', 'true');
      foot.append(cue);
    }

    const actions = el('div', 'app-card__actions');
    if (liveUrl) {
      const launch = el('a', 'btn btn--primary btn--sm');
      launch.href = liveUrl;
      launch.target = '_blank';
      launch.rel = 'noopener noreferrer';
      launch.innerHTML = 'Launch live app ' + EXTERNAL_ICON;
      actions.append(launch);
    } else if (sourceUrl) {
      const inspect = el('a', 'btn btn--primary btn--sm');
      inspect.href = sourceUrl;
      inspect.target = '_blank';
      inspect.rel = 'noopener noreferrer';
      inspect.innerHTML = (item.sourceLabel || 'Inspect workbench') + ' ' + EXTERNAL_ICON;
      actions.append(inspect);
    }
    if (sourceUrl && liveUrl) {
      const source = el('a', 'btn btn--ghost btn--sm', 'Source');
      source.href = sourceUrl;
      source.target = '_blank';
      source.rel = 'noopener noreferrer';
      actions.append(source);
    }
    if (actions.children.length) foot.append(actions);

    card.append(foot);
    return card;
  }

  function renderFlagships() {
    if (!appGrid) return;
    const cards = flagshipCards();
    appGrid.textContent = '';
    cards.forEach((item, index) => {
      const spotlight = index === 0 && item.spotlight !== false;
      appGrid.append(appCard(item, index, spotlight));
    });
    paintTelemetry();
    observeReveals(appGrid);
    return cards.length;
  }

  /* --- Core systems ------------------------------------------------------ */
  function systemCard(item, index) {
    const card = el('article', 'system-card reveal');
    card.style.setProperty('--i', String(index % 8));
    if (item.repo) card.dataset.repo = String(item.repo).toLowerCase();

    const repo = repoFor(item.repo);
    const head = el('div', 'system-card__head');
    const number = `S/${String(index + 1).padStart(2, '0')}`;
    head.append(el('span', 'system-card__index mono', number));
    head.append(el('span', 'system-card__meta mono', item.meta || 'Research · Python'));
    card.append(head);

    card.append(el('h3', 'system-card__title', item.title || ''));
    if (item.body) card.append(el('p', 'system-card__body', item.body));

    const telemetry = el('div', 'card-telemetry mono');
    telemetry.setAttribute('data-telemetry', '');
    telemetry.hidden = true;
    card.append(telemetry);

    const sourceUrl = safeUrl(item.sourceUrl || (repo && repo.htmlUrl)
      || (item.repo ? `https://github.com/${GITHUB_USER}/${item.repo}` : ''));
    if (sourceUrl) {
      const link = el('a', 'system-card__link mono');
      link.href = sourceUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.append(document.createTextNode('Inspect source '), el('span', null, '↗'));
      link.lastChild.setAttribute('aria-hidden', 'true');
      card.append(link);
    }
    return card;
  }

  function renderSystems() {
    if (!systemsGrid) return;
    const configured = (CONFIG.coreSystems || [])
      .filter((item) => item && !item.hidden)
      .map((item) => ({ ...item }));
    const promoted = promotedRepos('system').map(repoToCard);
    const cards = [...configured, ...promoted];

    systemsGrid.textContent = '';
    cards.forEach((item, index) => systemsGrid.append(systemCard(item, index)));
    paintTelemetry();
    observeReveals(systemsGrid);
  }

  /* --- Competencies and offline cards ------------------------------------ */
  function renderCompetencies() {
    const grid = $('#pillar-grid');
    if (!grid) return;
    grid.textContent = '';
    (CONFIG.competencies || []).forEach((pillar, index) => {
      const card = el('article', `pillar reveal${index === 0 ? ' pillar--lead' : ''}`);
      card.style.setProperty('--i', String(index));
      const head = el('div', 'pillar__head');
      head.append(el('span', 'pillar__index mono', `P${index + 1}`));
      head.append(el('h3', 'pillar__title', pillar.title || ''));
      card.append(head);
      const list = el('ul', 'pillar__list');
      (pillar.items || []).forEach((item) => list.append(el('li', null, item)));
      card.append(list);
      grid.append(card);
    });
    observeReveals(grid);
  }

  function renderBeyond() {
    const grid = $('#bento-grid');
    if (!grid) return;
    grid.textContent = '';
    (CONFIG.beyondScreen || []).forEach((item, index) => {
      const card = el('article', 'bento reveal');
      card.style.setProperty('--i', String(index));
      card.append(el('p', 'bento__label mono', `T/${String(index + 1).padStart(2, '0')} · ${item.label || ''}`));
      card.append(el('h3', 'bento__title', item.title || ''));
      card.append(el('p', 'bento__body', item.body || ''));
      grid.append(card);
    });
    observeReveals(grid);
  }

  /* --- Footer + support copy --------------------------------------------- */
  function renderFooter() {
    const line = $('[data-foot-line]');
    if (line) line.textContent = tokens(FOOTER.line || '');
    $$('[data-year]').forEach((node) => { node.textContent = String(new Date().getFullYear()); });
    const meta = $('[data-foot-meta]');
    if (meta) meta.textContent = tokens(FOOTER.meta || '', {});
    const gridLabel = $('[data-grid-label]');
    if (gridLabel) gridLabel.textContent = FOOTER.gridButtonLabel || 'Oscilloscope grid';

    $$('[data-open-support]').forEach((node) => {
      if (!SUPPORT.enabled) {
        node.hidden = true;
        return;
      }
      if (node.matches('button.btn--ghost')) node.textContent = SUPPORT.buttonLabel || 'Support this work';
    });
  }

  function renderSupportCopy() {
    const set = (selector, value) => {
      const node = $(selector);
      if (node && value) node.textContent = value;
    };
    set('[data-support-eyebrow]', SUPPORT.eyebrow);
    set('[data-support-title]', SUPPORT.title);
    set('[data-support-copy]', SUPPORT.copy);
    set('[data-support-note]', SUPPORT.note);
    set('[data-upi-label]', SUPPORT.upiLabel);

    const upiIdNode = $('#upi-id');
    const upiBlock = $('[data-upi-block]');
    const supportFallback = $('[data-support-fallback]');
    if (upiIdNode) upiIdNode.textContent = UPI_ID;
    if (upiBlock) upiBlock.hidden = !UPI_ID;
    if (supportFallback) supportFallback.hidden = Boolean(UPI_ID) || !SUPPORT.note;

    $$('[data-email-link]').forEach((link) => link.setAttribute('href', `mailto:${EMAIL}`));

    // Show the QR only when the flag is on and the image really loads.
    const qrSlot = $('#qr-slot');
    if (qrSlot) {
      const qrImage = $('.qr-slot__img', qrSlot);
      if (HAS_QR && qrImage && PROFILE.qrImage) {
        qrImage.addEventListener('load', () => {
          if (qrImage.naturalWidth > 0) qrSlot.hidden = false;
        });
        qrImage.src = PROFILE.qrImage;
      } else {
        qrSlot.hidden = true;
      }
    }
  }

  function initCopyButtons() {
    $$('[data-copy-email]').forEach((button) => button.addEventListener('click', copyEmail));
    $$('[data-copy-upi]').forEach((button) => {
      button.addEventListener('click', async () => {
        if (!UPI_ID) return;
        const ok = await copyText(UPI_ID);
        showToast(ok ? 'UPI ID copied' : `Copy failed — ${UPI_ID}`);
      });
    });
  }

  /* --- Sync note ---------------------------------------------------------- */
  function renderSyncNotes() {
    $$('[data-sync-note]').forEach((node) => {
      if (!GH.repos.length) {
        node.hidden = true;
        return;
      }
      const when = GH.syncedAt ? relativeTime(GH.syncedAt) : 'just now';
      node.textContent = `Synced with GitHub · ${GH.repos.length} public repos · updated ${when}`;
      node.hidden = false;
    });
  }

  /* 5. OVERLAYS ------------------------------------------------------------- */
  const palette = $('#palette');
  const supportModal = $('#support-modal');
  const paletteInput = $('#palette-input');
  let lastFocus = null;

  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function lockScroll() { document.body.style.overflow = 'hidden'; }
  function unlockScroll() {
    const anyOpen = $$('.overlay').some((overlay) => !overlay.hidden);
    if (!anyOpen) document.body.style.overflow = '';
  }

  function openOverlay(overlay, focusTarget) {
    if (!overlay) return;
    lastFocus = document.activeElement;
    overlay.hidden = false;
    lockScroll();
    // Resolve after unhiding, so visibility checks see the open overlay.
    const target = typeof focusTarget === 'function' ? focusTarget() : focusTarget;
    // Focus immediately: rAF can be paused in background tabs.
    if (target) target.focus({ preventScroll: true });
  }

  function closeOverlay(overlay) {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    unlockScroll();
    if (lastFocus && lastFocus !== document.body && typeof lastFocus.focus === 'function') {
      lastFocus.focus();
    } else if (document.activeElement && typeof document.activeElement.blur === 'function') {
      // Never leave focus on an element inside a hidden overlay.
      document.activeElement.blur();
    }
    lastFocus = null;
  }

  function initOverlay(overlay) {
    if (!overlay) return;

    overlay.addEventListener('pointerdown', (event) => {
      if (event.target === overlay) closeOverlay(overlay);
    });

    overlay.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeOverlay(overlay);
        return;
      }
      if (event.key !== 'Tab') return;

      const focusables = $$(FOCUSABLE, overlay).filter((node) => node.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  initOverlay(palette);
  initOverlay(supportModal);

  // The UPI block can be hidden, so fall back to a control that is visible.
  function supportFocusTarget() {
    if (!supportModal) return null;
    const copy = $('[data-copy-upi]', supportModal);
    if (copy && copy.offsetParent !== null) return copy;
    return $('[data-close-modal]', supportModal);
  }

  $$('[data-open-support]').forEach((button) => {
    button.addEventListener('click', () => {
      if (palette && !palette.hidden) closeOverlay(palette);
      openOverlay(supportModal, supportFocusTarget);
    });
  });

  $$('[data-close-modal]').forEach((button) => {
    button.addEventListener('click', () => closeOverlay(supportModal));
  });

  /* 6. COMMAND PALETTE ------------------------------------------------------ */
  const paletteList = $('#palette-list');

  const goTo = (hash) => {
    const target = $(hash);
    if (!target) return;
    target.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' });
  };

  const openExternal = (url) => {
    if (!url) return;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  function buildCommands() {
    const commands = [];

    flagshipCards().forEach((card) => {
      const repo = repoFor(card.repo);
      const live = safeUrl(card.liveUrl || liveFromRepo(repo));
      const source = safeUrl(card.sourceUrl || (repo && repo.htmlUrl)
        || (card.repo ? `https://github.com/${GITHUB_USER}/${card.repo}` : ''));
      commands.push({
        group: 'Live apps',
        label: card.title,
        hint: live ? 'launch' : 'source',
        icon: '↗',
        run: () => openExternal(live || source)
      });
    });

    (CONFIG.coreSystems || []).filter((item) => item && !item.hidden).forEach((item) => {
      const repo = repoFor(item.repo);
      const source = safeUrl(item.sourceUrl || (repo && repo.htmlUrl)
        || (item.repo ? `https://github.com/${GITHUB_USER}/${item.repo}` : ''));
      commands.push({
        group: 'Core systems',
        label: item.title,
        hint: 'source',
        icon: '⌗',
        run: () => openExternal(source)
      });
    });

    const sectionOrder = ['apps', 'systems', 'repos', 'stack', 'offline'];
    sectionOrder.forEach((key, index) => {
      const section = SECTIONS[key];
      if (!section) return;
      commands.push({
        group: 'Navigate',
        label: index === 0 ? `${section.nav} — ${section.title}` : section.title,
        hint: 'section',
        icon: '#',
        run: () => goTo(`#${key}`)
      });
    });

    commands.push({
      group: 'Navigate',
      label: 'Top / Mission control',
      hint: 'section',
      icon: '↑',
      run: () => { goTo('#top'); window.scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' }); }
    });

    commands.push(
      { group: 'Actions', label: 'Toggle Obsidian / Alabaster theme', hint: 'theme', icon: '◐', run: toggleTheme },
      { group: 'Actions', label: 'Toggle oscilloscope grid', hint: 'blueprint', icon: '▦', run: toggleGrid },
      { group: 'Actions', label: 'Copy email address', hint: 'clipboard', icon: '✉', run: copyEmail }
    );

    if (SUPPORT.enabled) {
      commands.push({
        group: 'Actions',
        label: 'Support open-source work (UPI)',
        hint: 'modal',
        icon: '♡',
        run: () => openOverlay(supportModal, supportFocusTarget)
      });
    }

    const social = PROFILE.social || {};
    if (social.github) {
      commands.push({ group: 'Connect', label: 'GitHub profile', hint: PROFILE.handle || GITHUB_USER, icon: '↗', run: () => openExternal(safeUrl(social.github)) });
    }
    if (social.linkedin) {
      commands.push({ group: 'Connect', label: 'LinkedIn profile', hint: 'anbu-saravanan', icon: '↗', run: () => openExternal(safeUrl(social.linkedin)) });
    }

    return commands;
  }

  let commands = buildCommands();
  let results = [];
  let activeIndex = 0;

  /** Subsequence match with a small bonus for contiguous and word-start hits. */
  function fuzzyScore(query, text) {
    const haystack = String(text || '').toLowerCase();
    let queryIndex = 0;
    let score = 0;
    let lastHit = -2;

    for (let i = 0; i < haystack.length && queryIndex < query.length; i += 1) {
      if (haystack[i] !== query[queryIndex]) continue;
      score += i === lastHit + 1 ? 3 : 1;
      if (i === 0 || /\s|[/>-]/.test(haystack[i - 1])) score += 2;
      lastHit = i;
      queryIndex += 1;
    }
    return queryIndex === query.length ? score : -1;
  }

  function filterCommands(query) {
    const clean = query.trim().toLowerCase();
    if (!clean) return commands.map((command) => ({ command, score: 0 }));

    return commands
      .map((command) => {
        const labelScore = fuzzyScore(clean, command.label);
        const hintScore = fuzzyScore(clean, command.hint) * 0.5;
        const groupScore = fuzzyScore(clean, command.group) * 0.3;
        return { command, score: Math.max(labelScore, hintScore, groupScore) };
      })
      .filter((item) => item.score >= 0)
      .sort((a, b) => b.score - a.score);
  }

  function setActive(index, scroll = true) {
    if (!results.length) return;
    activeIndex = (index + results.length) % results.length;
    results.forEach((item, i) => {
      const selected = i === activeIndex;
      item.el.setAttribute('aria-selected', String(selected));
      item.el.tabIndex = selected ? 0 : -1;
    });
    paletteInput.setAttribute('aria-activedescendant', results[activeIndex].el.id);
    if (scroll) results[activeIndex].el.scrollIntoView({ block: 'nearest' });
  }

  function renderPalette(query = '') {
    if (!paletteList) return;
    const filtered = filterCommands(query);
    results = [];
    paletteList.textContent = '';

    if (!filtered.length) {
      paletteList.append(el('p', 'palette__empty', 'No command matches that. Try “apps”, “theme”, or “upi”.'));
      paletteInput.removeAttribute('aria-activedescendant');
      return;
    }

    let groupName = '';
    filtered.forEach(({ command }) => {
      if (command.group !== groupName) {
        groupName = command.group;
        const group = el('p', 'palette__group', groupName);
        group.setAttribute('aria-hidden', 'true');
        paletteList.append(group);
      }

      const button = el('button', 'palette__item');
      button.type = 'button';
      button.id = `palette-cmd-${results.length}`;
      button.setAttribute('role', 'option');
      button.setAttribute('aria-selected', 'false');
      button.tabIndex = -1;

      const icon = el('span', 'palette__item-icon mono', command.icon);
      icon.setAttribute('aria-hidden', 'true');
      button.append(icon, el('span', 'palette__item-label', command.label), el('span', 'palette__item-hint', command.hint));
      button.addEventListener('click', () => runCommand(command));
      button.addEventListener('pointermove', () => {
        const index = results.findIndex((item) => item.el === button);
        if (index >= 0 && index !== activeIndex) setActive(index, false);
      });

      paletteList.append(button);
      results.push({ command, el: button });
    });

    activeIndex = 0;
    setActive(0, false);
  }

  function openPalette() {
    if (!palette) return;
    if (supportModal && !supportModal.hidden) closeOverlay(supportModal);
    openOverlay(palette, paletteInput);
    if (paletteInput) paletteInput.value = '';
    renderPalette('');
  }

  function runCommand(command) {
    closeOverlay(palette);
    command.run();
  }

  $$('[data-open-palette]').forEach((button) => {
    button.addEventListener('click', openPalette);
  });

  if (paletteInput) {
    paletteInput.addEventListener('input', () => renderPalette(paletteInput.value));

    paletteInput.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActive(activeIndex + 1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActive(activeIndex - 1);
      } else if (event.key === 'Home') {
        event.preventDefault();
        setActive(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        setActive(results.length - 1);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        if (results[activeIndex]) runCommand(results[activeIndex].command);
      }
    });
  }

  document.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    const isPaletteShortcut = (isMac ? event.metaKey : event.ctrlKey) && key === 'k';

    if (isPaletteShortcut) {
      event.preventDefault();
      if (palette && !palette.hidden) closeOverlay(palette);
      else openPalette();
    }
  });

  // Platform-aware shortcut hints.
  $$('[data-palette-hint]').forEach((hint) => {
    hint.textContent = isMac ? '⌘ K' : 'Ctrl K';
  });

  /* 7. ACOUSTIC HERO CANVAS ------------------------------------------------- */
  function initHeroCanvas() {
    const canvas = $('#hero-canvas');
    const hero = $('.hero');
    if (!canvas || !hero) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let frame = null;
    let running = false;
    let onScreen = true;
    let time = 0;
    let lastStamp = 0;
    let gradient = null;

    const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, energy: 0.35, target: 0.35 };

    function readColors() {
      const styles = getComputedStyle(root);
      return {
        emerald: styles.getPropertyValue('--emerald').trim() || '#10b981',
        amber: styles.getPropertyValue('--amber').trim() || '#f59e0b',
        ink: styles.getPropertyValue('--ink-soft').trim() || '#94a3b8'
      };
    }

    let colors = readColors();

    function buildGradient() {
      gradient = ctx.createLinearGradient(0, 0, width, 0);
      gradient.addColorStop(0, colors.emerald);
      gradient.addColorStop(0.52, colors.emerald);
      gradient.addColorStop(0.78, colors.amber);
      gradient.addColorStop(1, colors.emerald);
    }

    function resize() {
      const rect = hero.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildGradient();
      if (prefersReduced() || !running) renderFrame(0, false);
    }

    function waveY(nx, layer, phase) {
      const edge = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, nx))), 1.15);
      const bump = Math.exp(-Math.pow(nx - pointer.x, 2) / (2 * 0.085 * 0.085));
      const amp = height * (0.032 + layer * 0.013) * (0.62 + pointer.energy * 0.95) * edge * (1 + bump * 0.85);
      const primary = Math.sin(nx * Math.PI * 2 * (3.1 + layer * 1.65) + phase);
      const harmonic = Math.sin(nx * Math.PI * 2 * (7.4 + layer * 0.9) - phase * 1.55) * 0.32;
      const drift = (pointer.y - 0.5) * height * 0.055 * bump;
      return { y: height * 0.54 + (primary + harmonic) * amp + drift, amp };
    }

    function renderFrame(delta, animate) {
      ctx.clearRect(0, 0, width, height);
      const colorsNow = colors;

      // Spectral bars hugging the lower edge, faint enough to read as texture.
      const bars = 64;
      const step = width / bars;
      ctx.globalAlpha = 0.14;
      for (let i = 0; i < bars; i += 1) {
        const nx = i / bars;
        const { amp } = waveY(nx, 1, animate ? time : 1.1);
        const norm = Math.min(1, Math.abs(amp) / (height * 0.1));
        const barHeight = 2 + norm * height * 0.07;
        ctx.fillStyle = i % 9 === 0 ? colorsNow.amber : colorsNow.emerald;
        ctx.fillRect(i * step, height - barHeight - 6, Math.max(1, step - 3), barHeight);
      }
      ctx.globalAlpha = 1;

      // Five detuned harmonic traces.
      for (let layer = 0; layer < 5; layer += 1) {
        const phase = (animate ? time : 1.15) * (0.26 + layer * 0.075) + layer * 0.85;
        ctx.beginPath();
        for (let x = 0; x <= width; x += 4) {
          const nx = x / width;
          const { y } = waveY(nx, layer, phase);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = layer === 4 ? colorsNow.amber : gradient;
        ctx.globalAlpha = layer === 0 ? 0.5 : Math.max(0.08, 0.34 - layer * 0.055);
        ctx.lineWidth = layer === 0 ? 1.35 : 1;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Quiet scan line through the centre of the field.
      ctx.strokeStyle = colorsNow.ink;
      ctx.globalAlpha = 0.09;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(width * 0.04, Math.round(height * 0.54) + 0.5);
      ctx.lineTo(width * 0.96, Math.round(height * 0.54) + 0.5);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function loop(stamp) {
      if (!running) return;
      const delta = lastStamp ? Math.min(48, stamp - lastStamp) : 16;
      lastStamp = stamp;
      time += delta / 1000;

      pointer.x += (pointer.tx - pointer.x) * 0.055;
      pointer.y += (pointer.ty - pointer.y) * 0.055;
      pointer.energy += (pointer.target - pointer.energy) * 0.035;

      renderFrame(delta, true);
      frame = window.requestAnimationFrame(loop);
    }

    function start() {
      if (running || prefersReduced()) return;
      running = true;
      lastStamp = 0;
      frame = window.requestAnimationFrame(loop);
    }

    function stop() {
      running = false;
      if (frame) window.cancelAnimationFrame(frame);
      frame = null;
    }

    function syncRunning() {
      if (onScreen && !document.hidden) start();
      else stop();
    }

    const setPointer = (event) => {
      const rect = canvas.getBoundingClientRect();
      pointer.tx = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      pointer.ty = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
      pointer.target = 1;
    };

    hero.addEventListener('pointermove', setPointer, { passive: true });
    hero.addEventListener('pointerdown', setPointer, { passive: true });
    hero.addEventListener('pointerleave', () => {
      pointer.tx = 0.5;
      pointer.ty = 0.5;
      pointer.target = 0.35;
    });

    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(resize);
      observer.observe(hero);
    } else {
      window.addEventListener('resize', resize);
    }

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        onScreen = entries[0].isIntersecting;
        syncRunning();
      }, { threshold: 0 });
      observer.observe(hero);
    }

    document.addEventListener('visibilitychange', syncRunning);

    document.addEventListener('themechange', () => {
      colors = readColors();
      buildGradient();
      if (prefersReduced()) renderFrame(0, false);
    });

    const onMotionChange = () => {
      if (prefersReduced()) {
        stop();
        resize();
        renderFrame(0, false);
      } else {
        syncRunning();
      }
    };
    if (REDUCED_MOTION.addEventListener) REDUCED_MOTION.addEventListener('change', onMotionChange);
    else if (REDUCED_MOTION.addListener) REDUCED_MOTION.addListener(onMotionChange);

    resize();
    if (prefersReduced()) {
      renderFrame(0, false);
    } else {
      syncRunning();
    }
  }

  initHeroCanvas();

  /* 8. GITHUB DATA LAYER ---------------------------------------------------- */
  const GH_API = 'https://api.github.com';

  function applyRepos(repos, syncedAt, origin) {
    GH.repos = repos.filter((repo) => repo.name).sort((a, b) => (
      new Date(b.pushedAt || b.updatedAt || 0) - new Date(a.pushedAt || a.updatedAt || 0)
    ));
    GH.index = new Map(GH.repos.map((repo) => [repo.name.toLowerCase(), repo]));
    if (syncedAt) GH.syncedAt = syncedAt;
    GH.origin = origin;

    renderFlagships();
    renderSystems();
    renderHero(flagshipCards().length);
    commands = buildCommands();
    renderLanguageFilters();
    renderRepos();
    renderSyncNotes();
  }

  async function loadSnapshot() {
    if (!CACHE_FILE) return false;
    try {
      const response = await fetch(`${CACHE_FILE}?v=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) return false;
      const data = await response.json();
      if (!data || !Array.isArray(data.repos) || !data.repos.length) return false;
      applyRepos(data.repos.map(normalizeRepo), data.syncedAt || '', 'snapshot');
      return true;
    } catch (err) {
      return false; // Offline, or the file is absent. The live API is next.
    }
  }

  function readLiveStore() {
    try {
      const raw = JSON.parse(store.get('anbu-github-live') || 'null');
      if (!raw || !Array.isArray(raw.repos) || !raw.at) return null;
      if (Date.now() - raw.at > CACHE_TTL) return null;
      return raw;
    } catch (err) {
      return null;
    }
  }

  async function loadLive() {
    const cached = readLiveStore();
    if (cached) {
      applyRepos(cached.repos.map(normalizeRepo), cached.syncedAt || GH.syncedAt, 'live');
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 9000);

    try {
      const response = await fetch(
        `${GH_API}/users/${GITHUB_USER}/repos?sort=pushed&per_page=100`,
        {
          headers: { Accept: 'application/vnd.github+json' },
          signal: controller.signal
        }
      );
      if (!response.ok) throw new Error(response.status === 403 || response.status === 429
        ? 'GitHub API rate limit reached. Showing the last snapshot.'
        : 'GitHub API returned an error. Showing the last snapshot.');
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error('Unexpected GitHub response.');

      const repos = data.map(normalizeRepo);
      // An empty list is never useful: keep the snapshot instead.
      if (!repos.length && GH.repos.length) return;
      // Keep the release tags from the snapshot: the API list has none.
      repos.forEach((repo) => {
        const known = GH.index.get(repo.name.toLowerCase());
        if (known && known.release) repo.release = known.release;
      });

      store.set('anbu-github-live', JSON.stringify({
        at: Date.now(),
        syncedAt: new Date().toISOString(),
        repos
      }));

      applyRepos(repos, new Date().toISOString(), 'live');
    } catch (error) {
      GH.liveFailed = true;
      if (!GH.repos.length) {
        const known = error.name !== 'AbortError' && /^GitHub API (rate limit|returned)/.test(error.message || '');
        renderRepoFallback(error.name === 'AbortError'
          ? 'GitHub API timed out. The repository list could not load.'
          : (known ? error.message : 'GitHub API unavailable. The repository list could not load.'));
      }
    } finally {
      window.clearTimeout(timeout);
    }
  }

  /* 9. REPOSITORY EXPLORER -------------------------------------------------- */
  const repoGrid = $('#repo-grid');
  const repoStatus = $('#repo-status');
  const repoMore = $('#repo-more');
  const langFilters = $('#lang-filters');
  const showAllToggle = $('#show-all-repos');

  const LANGUAGE_COLORS = {
    Rust: '#dea584',
    Python: '#3572a5',
    JavaScript: '#f1e05a',
    TypeScript: '#3178c6',
    HTML: '#e34c26',
    CSS: '#563d7c',
    Shell: '#89e051',
    C: '#555555',
    'C++': '#f34b7d',
    'C#': '#178600',
    Java: '#b07219',
    Go: '#00add8',
    Kotlin: '#a97bff',
    Swift: '#f05138',
    Dart: '#00b4ab',
    Ruby: '#701516',
    PHP: '#4f5d95',
    'Jupyter Notebook': '#da5b0b',
    Vue: '#41b883',
    Svelte: '#ff3e00',
    GLSL: '#5686a5'
  };

  const repoState = {
    language: 'all',
    showAll: false,
    failed: false,
    message: '',
    cap: REPO_PAGE,
    restoreFocus: false
  };

  if (showAllToggle) {
    showAllToggle.addEventListener('change', () => {
      repoState.showAll = showAllToggle.checked;
      repoState.language = 'all';
      repoState.cap = REPO_PAGE;
      if (repoState.failed && !GH.repos.length) renderRepoFallback(repoState.message);
      else {
        renderLanguageFilters();
        renderRepos();
      }
    });
  }

  /** Config cards plus any repo already promoted by a topic tag. */
  function excludedRepoNames() {
    const excluded = configuredRepoNames();
    const promotedTopics = Object.values(SYNC_TOPICS).map((topic) => String(topic).toLowerCase());
    GH.repos.forEach((repo) => {
      const tags = repo.topics.map((tag) => tag.toLowerCase());
      if (promotedTopics.some((topic) => tags.includes(topic))) excluded.add(repo.name.toLowerCase());
    });
    return excluded;
  }

  function baseRepos() {
    const excluded = excludedRepoNames();
    return GH.repos.filter((repo) => {
      if (repoState.showAll) return true;
      if (repo.fork) return false;
      return !excluded.has(repo.name.toLowerCase());
    });
  }

  function renderLanguageFilters() {
    if (!langFilters) return;
    const repos = baseRepos();
    const counts = new Map();

    repos.forEach((repo) => {
      if (!repo.language) return;
      counts.set(repo.language, (counts.get(repo.language) || 0) + 1);
    });

    const languages = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([language]) => language);

    if (repoState.language !== 'all' && !counts.has(repoState.language)) {
      repoState.language = 'all';
    }

    langFilters.textContent = '';
    const makePill = (value, label, count) => {
      const pill = el('button', 'filter-pill');
      pill.type = 'button';
      pill.dataset.lang = value;
      pill.textContent = count ? `${label} ${count}` : label;
      const active = repoState.language === value;
      pill.classList.toggle('is-active', active);
      pill.setAttribute('aria-pressed', String(active));
      pill.addEventListener('click', () => {
        repoState.language = value;
        repoState.cap = REPO_PAGE;
        renderLanguageFilters();
        renderRepos();
      });
      return pill;
    };

    langFilters.append(makePill('all', 'All', repos.length));
    languages.forEach((language) => langFilters.append(makePill(language, language, counts.get(language))));
  }

  function buildRepoCard(repo) {
    const card = el('a', 'repo-card reveal');
    card.href = repo.htmlUrl || `https://github.com/${GITHUB_USER}/${repo.name}`;
    card.target = '_blank';
    card.rel = 'noopener noreferrer';

    const head = el('div', 'repo-card__head');
    head.append(el('span', 'repo-card__name', repoTitle(repo)));
    const live = liveFromRepo(repo);
    if (live) head.append(el('span', 'repo-card__live', 'Live ↗'));
    card.append(head);

    card.append(el('p', 'repo-card__desc', repoDesc(repo) || 'No description yet — inspect the source.'));

    if (repo.topics.length) {
      const topics = el('div', 'repo-card__topics');
      repo.topics.slice(0, 3).forEach((topic) => topics.append(el('span', 'repo-card__topic', topic)));
      card.append(topics);
    }

    const meta = el('div', 'repo-card__meta');
    if (repo.language) {
      const lang = el('span', 'repo-card__lang');
      const dot = el('span', 'repo-card__dot');
      dot.style.background = LANGUAGE_COLORS[repo.language] || 'var(--ink-faint)';
      lang.append(dot, el('span', null, repo.language));
      meta.append(lang);
    }
    if (repo.release) meta.append(el('span', 'repo-card__release mono', repo.release));

    const updated = el('span', null, relativeTime(repo.pushedAt || repo.updatedAt));
    updated.title = new Date(repo.pushedAt || repo.updatedAt || Date.now()).toLocaleString();
    meta.append(updated);

    if (repo.stars > 0) {
      const stars = el('span', 'repo-card__stars');
      stars.innerHTML = '<svg viewBox="0 0 24 24" width="10" height="10" aria-hidden="true" fill="currentColor"><path d="m12 3 2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8Z"/></svg>';
      stars.append(el('span', null, formatStars(repo.stars)));
      stars.setAttribute('aria-label', `${repo.stars} stars`);
      meta.append(stars);
    }

    card.append(meta);
    return card;
  }

  function renderRepoMore(total, shownCount) {
    if (!repoMore) return;
    repoMore.textContent = '';
    repoMore.hidden = total <= REPO_PAGE;
    if (total <= REPO_PAGE) return;

    const expanded = shownCount >= total;
    const button = el('button', 'btn btn--ghost btn--sm repo-more__btn');
    button.type = 'button';
    button.setAttribute('aria-controls', 'repo-grid');
    button.setAttribute('aria-expanded', String(expanded));

    if (expanded) {
      button.textContent = 'Collapse';
      button.addEventListener('click', () => {
        repoState.cap = REPO_PAGE;
        repoState.restoreFocus = true;
        renderRepos();
      });
    } else {
      button.textContent = `Show more (+${total - shownCount})`;
      button.addEventListener('click', () => {
        repoState.cap = total;
        repoState.restoreFocus = true;
        renderRepos();
      });
    }

    repoMore.append(button, el('span', 'repo-more__note mono', `${shownCount} of ${total} shown`));
  }

  function renderRepos() {
    if (!repoGrid) return;

    const base = baseRepos();
    const visible = repoState.language === 'all'
      ? base
      : base.filter((repo) => repo.language === repoState.language);
    const shown = visible.slice(0, repoState.cap);

    repoGrid.textContent = '';
    repoGrid.setAttribute('aria-busy', 'false');

    if (!visible.length) {
      const empty = el('div', 'repo-empty');
      const text = el('p', null, GH.repos.length
        ? 'No repositories match this filter.'
        : 'Repository telemetry is loading. If it stays empty, GitHub was not reachable.');
      const reset = el('button', 'btn btn--ghost btn--sm', 'Reset language filter');
      reset.type = 'button';
      reset.addEventListener('click', () => {
        repoState.language = 'all';
        renderLanguageFilters();
        renderRepos();
      });
      empty.append(text, reset);
      repoGrid.append(empty);
    } else {
      const fragment = document.createDocumentFragment();
      shown.forEach((repo) => fragment.append(buildRepoCard(repo)));
      repoGrid.append(fragment);
    }

    renderRepoMore(visible.length, shown.length);

    if (repoState.restoreFocus && repoMore) {
      repoState.restoreFocus = false;
      const nextControl = $('.repo-more__btn', repoMore);
      if (nextControl) nextControl.focus({ preventScroll: true });
    }

    if (repoStatus) {
      const suffix = repoState.showAll ? 'including forks' : 'featured filtered';
      repoStatus.textContent = `${shown.length} of ${visible.length} shown · ${GH.repos.length} fetched · ${suffix}`;
    }

    observeReveals(repoGrid);
  }

  function renderRepoFallback(message) {
    if (!repoGrid) return;
    repoState.failed = true;
    repoState.message = message;
    repoGrid.textContent = '';
    if (repoMore) {
      repoMore.textContent = '';
      repoMore.hidden = true;
    }
    repoGrid.setAttribute('aria-busy', 'false');

    const box = el('div', 'repo-empty');
    box.append(el('p', null, message));
    const link = el('a', 'btn btn--ghost btn--sm', 'Browse repositories on GitHub ↗');
    link.href = `https://github.com/${GITHUB_USER}?tab=repositories`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    box.append(link);
    repoGrid.append(box);

    if (repoStatus) repoStatus.textContent = 'GitHub API unavailable · static fallback';
  }

  /* 10. SCROLL REVEALS, ACTIVE NAV, MISC ------------------------------------ */
  const revealObserver = ('IntersectionObserver' in window && !prefersReduced())
    ? new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' })
    : null;

  function observeReveals(scope = document) {
    $$('.reveal', scope).forEach((item) => {
      if (item.classList.contains('is-visible') || item.dataset.revealWatched) return;
      item.dataset.revealWatched = '1';
      if (revealObserver) revealObserver.observe(item);
      else item.classList.add('is-visible');
    });
  }

  /* Boot render: runs once the reveal observer exists. */
  applyMeta();
  renderBrand();
  renderNav();
  renderSectionHeads();
  renderHero(flagshipCards().length);
  renderFlagships();
  renderSystems();
  renderCompetencies();
  renderBeyond();
  renderFooter();
  renderSupportCopy();
  initCopyButtons();
  observeReveals();

  const navLinks = $$('[data-nav]');
  const sections = navLinks
    .map((link) => document.getElementById(link.dataset.nav))
    .filter(Boolean);

  if ('IntersectionObserver' in window && sections.length) {
    const navObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((link) => {
          const active = link.dataset.nav === entry.target.id;
          if (active) link.setAttribute('aria-current', 'true');
          else link.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    sections.forEach((section) => navObserver.observe(section));
  }

  const header = $('.site-head');
  const onScroll = () => {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  $$('[data-year]').forEach((node) => { node.textContent = String(new Date().getFullYear()); });

  // GitHub avatar with a monogram fallback, so no CDN expiry can break it.
  const avatar = $('[data-avatar]');
  if (avatar) {
    const fallback = () => {
      const brand = avatar.closest('.brand');
      if (brand) brand.classList.add('is-fallback');
    };
    avatar.addEventListener('error', fallback);
    if (avatar.complete && avatar.naturalWidth === 0) fallback();
  }

  /* Boot the data: snapshot first (instant), live API second (fresh). */
  (async () => {
    const seeded = await loadSnapshot();
    if (!seeded) {
      renderLanguageFilters();
      renderRepos();
    }
    await loadLive();
  })();
})();
