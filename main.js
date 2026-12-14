/* ==========================================================================
   Anbu — Interactive Systems Launchpad
   Modular vanilla ES6+. No frameworks, no build step.

   Modules:
   1. Constants & helpers
   2. Theme + oscilloscope grid
   3. Toast + clipboard
   4. Overlays (palette, support modal, focus trap)
   5. Command palette
   6. Acoustic hero canvas
   7. Repository explorer (GitHub API)
   8. Scroll reveals, active nav, misc
   ========================================================================== */
'use strict';

(() => {
  const root = document.documentElement;

  /* 1. CONSTANTS & HELPERS ------------------------------------------------- */
  const EMAIL = 'xxxxxxx';
  // Set the real UPI ID to show the UPI block in the support modal.
  // While it is empty, the block stays hidden and no placeholder is shown.
  const UPI_ID = 'xxxxxxx';
  // Set to true after you add upi-qr.png next to index.html.
  // Until then no request is made, so the console stays clean.
  const HAS_QR = false;

  const GITHUB_USER = 'Alphalite07';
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

  function initCopyButtons() {
    $$('[data-copy-email]').forEach((button) => button.addEventListener('click', copyEmail));

    $$('[data-email-link]').forEach((link) => link.setAttribute('href', `mailto:${EMAIL}`));

    // The UPI block only exists when a real ID is configured.
    const upiIdNode = $('#upi-id');
    const upiBlock = $('[data-upi-block]');
    const supportFallback = $('[data-support-fallback]');
    if (upiIdNode) upiIdNode.textContent = UPI_ID;
    if (upiBlock) upiBlock.hidden = !UPI_ID;
    if (supportFallback) supportFallback.hidden = Boolean(UPI_ID);

    $$('[data-copy-upi]').forEach((button) => {
      button.addEventListener('click', async () => {
        if (!UPI_ID) return;
        const ok = await copyText(UPI_ID);
        showToast(ok ? 'UPI ID copied' : `Copy failed — ${UPI_ID}`);
      });
    });

    // Show the QR only when HAS_QR is on and the image really loads.
    const qrSlot = $('#qr-slot');
    if (qrSlot && HAS_QR) {
      const qrImage = $('.qr-slot__img', qrSlot);
      if (qrImage && qrImage.dataset.src) {
        qrImage.addEventListener('load', () => {
          if (qrImage.naturalWidth > 0) qrSlot.hidden = false;
        });
        qrImage.src = qrImage.dataset.src;
      }
    }
  }
  initCopyButtons();

  /* 4. OVERLAYS ------------------------------------------------------------- */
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
    lastFocus = document.activeElement;
    overlay.hidden = false;
    lockScroll();
    // Focus immediately: rAF can be paused in background tabs.
    if (focusTarget) focusTarget.focus({ preventScroll: true });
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

      const focusables = $$(FOCUSABLE, overlay).filter((el) => el.offsetParent !== null);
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
      openOverlay(supportModal, supportFocusTarget());
    });
  });

  $$('[data-close-modal]').forEach((button) => {
    button.addEventListener('click', () => closeOverlay(supportModal));
  });

  /* 5. COMMAND PALETTE ------------------------------------------------------ */
  const paletteList = $('#palette-list');

  const goTo = (hash) => {
    const target = $(hash);
    if (!target) return;
    target.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' });
  };

  const openExternal = (url) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const COMMANDS = [
    // Live apps
    { group: 'Live apps', label: 'Sonic-Link', hint: 'launch', icon: '↗', run: () => openExternal('https://alphalite07.github.io/Sonic-Link/') },
    { group: 'Live apps', label: 'HelixForge', hint: 'launch', icon: '↗', run: () => openExternal('https://alphalite07.github.io/Helixforge/') },
    { group: 'Live apps', label: 'VPet', hint: 'launch', icon: '↗', run: () => openExternal('https://alphalite07.github.io/Virtual-Pet/') },
    { group: 'Live apps', label: 'FretLab Ultimate', hint: 'launch', icon: '↗', run: () => openExternal('https://alphalite07.github.io/Fret/') },

    // Sections
    { group: 'Navigate', label: 'Top / Mission control', hint: 'section', icon: '↑', run: () => { goTo('#top'); window.scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' }); } },
    { group: 'Navigate', label: 'Flagship live apps', hint: 'section', icon: '#', run: () => goTo('#apps') },
    { group: 'Navigate', label: 'Core systems & research', hint: 'section', icon: '#', run: () => goTo('#systems') },
    { group: 'Navigate', label: 'Repository explorer', hint: 'section', icon: '#', run: () => goTo('#repos') },
    { group: 'Navigate', label: 'Core competencies', hint: 'section', icon: '#', run: () => goTo('#stack') },
    { group: 'Navigate', label: 'Beyond the screen', hint: 'section', icon: '#', run: () => goTo('#offline') },

    // Actions
    { group: 'Actions', label: 'Toggle Obsidian / Alabaster theme', hint: 'theme', icon: '◐', run: toggleTheme },
    { group: 'Actions', label: 'Toggle oscilloscope grid', hint: 'blueprint', icon: '▦', run: toggleGrid },
    { group: 'Actions', label: 'Copy email address', hint: 'clipboard', icon: '✉', run: copyEmail },
    { group: 'Actions', label: 'Support open-source work (UPI)', hint: 'modal', icon: '♡', run: () => openOverlay(supportModal, supportFocusTarget()) },

    // Connect
    { group: 'Connect', label: 'GitHub profile', hint: 'alphalite07', icon: '↗', run: () => openExternal('https://github.com/Alphalite07') },
    { group: 'Connect', label: 'LinkedIn profile', hint: 'anbu-saravanan', icon: '↗', run: () => openExternal('https://www.linkedin.com/in/anbu-saravanan-/') }
  ];

  let results = [];
  let activeIndex = 0;

  /** Subsequence match with a small bonus for contiguous and word-start hits. */
  function fuzzyScore(query, text) {
    const haystack = text.toLowerCase();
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
    if (!clean) return COMMANDS.map((command) => ({ command, score: 0 }));

    return COMMANDS
      .map((command) => {
        const labelScore = fuzzyScore(clean, command.label);
        const hintScore = fuzzyScore(clean, command.hint) * 0.5;
        const groupScore = fuzzyScore(clean, command.group) * 0.3;
        const best = Math.max(labelScore, hintScore, groupScore);
        return { command, score: best };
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
      const empty = document.createElement('p');
      empty.className = 'palette__empty';
      empty.textContent = 'No command matches that. Try “apps”, “theme”, or “upi”.';
      paletteList.appendChild(empty);
      paletteInput.removeAttribute('aria-activedescendant');
      return;
    }

    let groupName = '';
    filtered.forEach(({ command }) => {
      if (command.group !== groupName) {
        groupName = command.group;
        const group = document.createElement('p');
        group.className = 'palette__group';
        group.textContent = groupName;
        group.setAttribute('aria-hidden', 'true');
        paletteList.appendChild(group);
      }

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'palette__item';
      button.id = `palette-cmd-${results.length}`;
      button.setAttribute('role', 'option');
      button.setAttribute('aria-selected', 'false');
      button.tabIndex = -1;

      const icon = document.createElement('span');
      icon.className = 'palette__item-icon mono';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = command.icon;

      const label = document.createElement('span');
      label.className = 'palette__item-label';
      label.textContent = command.label;

      const hint = document.createElement('span');
      hint.className = 'palette__item-hint';
      hint.textContent = command.hint;

      button.append(icon, label, hint);
      button.addEventListener('click', () => runCommand(command));
      button.addEventListener('pointermove', () => {
        const index = results.findIndex((item) => item.el === button);
        if (index >= 0 && index !== activeIndex) setActive(index, false);
      });

      paletteList.appendChild(button);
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

  /* 6. ACOUSTIC HERO CANVAS ------------------------------------------------- */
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

  /* 7. REPOSITORY EXPLORER -------------------------------------------------- */
  const FEATURED = new Set([
    'sonic-link', 'helixforge', 'virtual-pet', 'fret', 'poker-bot',
    'asciify', 'bioacoustics-suite',
    'alphalite07.github.io', 'alphalite07'
  ]);

  // The repo wall stops at six cards until the visitor asks for the rest.
  const REPO_PAGE = 6;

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

  const repoGrid = $('#repo-grid');
  const repoStatus = $('#repo-status');
  const repoMore = $('#repo-more');
  const langFilters = $('#lang-filters');
  const showAllToggle = $('#show-all-repos');

  const repoState = {
    repos: [],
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
      if (repoState.failed) renderRepoFallback(repoState.message);
      else {
        renderLanguageFilters();
        renderRepos();
      }
    });
  }

  function baseRepos() {
    // The featured/utility filter only applies to the default view.
    return repoState.repos.filter((repo) => {
      if (repoState.showAll) return true;
      if (repo.fork) return false;
      return !FEATURED.has(repo.name.toLowerCase());
    });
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
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'filter-pill';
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

    langFilters.appendChild(makePill('all', 'All', repos.length));
    languages.forEach((language) => {
      langFilters.appendChild(makePill(language, language, counts.get(language)));
    });
  }

  function buildRepoCard(repo) {
    const card = document.createElement('a');
    card.className = 'repo-card';
    card.href = repo.html_url;
    card.target = '_blank';
    card.rel = 'noopener noreferrer';

    const head = document.createElement('div');
    head.className = 'repo-card__head';

    const name = document.createElement('span');
    name.className = 'repo-card__name';
    name.textContent = repo.name;
    head.appendChild(name);

    if (repo.homepage) {
      const live = document.createElement('span');
      live.className = 'repo-card__live';
      live.textContent = 'Live ↗';
      head.appendChild(live);
    }

    const desc = document.createElement('p');
    desc.className = 'repo-card__desc';
    desc.textContent = repo.description || 'No description provided — inspect the source.';

    card.append(head, desc);

    if (Array.isArray(repo.topics) && repo.topics.length) {
      const topics = document.createElement('div');
      topics.className = 'repo-card__topics';
      repo.topics.slice(0, 3).forEach((topic) => {
        const tag = document.createElement('span');
        tag.className = 'repo-card__topic';
        tag.textContent = topic;
        topics.appendChild(tag);
      });
      card.appendChild(topics);
    }

    const meta = document.createElement('div');
    meta.className = 'repo-card__meta';

    if (repo.language) {
      const lang = document.createElement('span');
      lang.className = 'repo-card__lang';
      const dot = document.createElement('span');
      dot.className = 'repo-card__dot';
      dot.style.background = LANGUAGE_COLORS[repo.language] || 'var(--ink-faint)';
      const text = document.createElement('span');
      text.textContent = repo.language;
      lang.append(dot, text);
      meta.appendChild(lang);
    }

    const updated = document.createElement('span');
    updated.textContent = relativeTime(repo.updated_at);
    updated.title = new Date(repo.updated_at).toLocaleString();
    meta.appendChild(updated);

    if (repo.stargazers_count > 0) {
      const stars = document.createElement('span');
      stars.className = 'repo-card__stars';
      stars.innerHTML = '<svg viewBox="0 0 24 24" width="10" height="10" aria-hidden="true" fill="currentColor"><path d="m12 3 2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8Z"/></svg>';
      const count = document.createElement('span');
      count.textContent = formatStars(repo.stargazers_count);
      stars.appendChild(count);
      stars.setAttribute('aria-label', `${repo.stargazers_count} stars`);
      meta.appendChild(stars);
    }

    card.appendChild(meta);
    return card;
  }

  function renderRepoMore(total, shownCount) {
    if (!repoMore) return;
    repoMore.textContent = '';
    repoMore.hidden = total <= REPO_PAGE;
    if (total <= REPO_PAGE) return;

    const expanded = shownCount >= total;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn--ghost btn--sm repo-more__btn';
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

    const count = document.createElement('span');
    count.className = 'repo-more__note mono';
    count.textContent = `${shownCount} of ${total} shown`;

    repoMore.append(button, count);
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
      const empty = document.createElement('div');
      empty.className = 'repo-empty';
      const text = document.createElement('p');
      text.textContent = 'No repositories match this filter.';
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'btn btn--ghost btn--sm';
      reset.textContent = 'Reset language filter';
      reset.addEventListener('click', () => {
        repoState.language = 'all';
        renderLanguageFilters();
        renderRepos();
      });
      empty.append(text, reset);
      repoGrid.appendChild(empty);
    } else {
      const fragment = document.createDocumentFragment();
      shown.forEach((repo) => fragment.appendChild(buildRepoCard(repo)));
      repoGrid.appendChild(fragment);
    }

    renderRepoMore(visible.length, shown.length);

    if (repoState.restoreFocus && repoMore) {
      repoState.restoreFocus = false;
      const nextControl = $('.repo-more__btn', repoMore);
      if (nextControl) nextControl.focus({ preventScroll: true });
    }

    if (repoStatus) {
      const suffix = repoState.showAll ? 'including forks' : 'featured filtered';
      repoStatus.textContent = `${shown.length} of ${visible.length} shown · ${repoState.repos.length} fetched · ${suffix}`;
    }
  }

  function renderRepoFallback(message) {
    if (!repoGrid) return;
    repoState.failed = true;
    repoGrid.textContent = '';
    if (repoMore) {
      repoMore.textContent = '';
      repoMore.hidden = true;
    }
    repoGrid.setAttribute('aria-busy', 'false');

    const box = document.createElement('div');
    box.className = 'repo-empty';
    const text = document.createElement('p');
    text.textContent = message;
    const link = document.createElement('a');
    link.className = 'btn btn--ghost btn--sm';
    link.href = `https://github.com/${GITHUB_USER}?tab=repositories`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Browse repositories on GitHub ↗';
    box.append(text, link);
    repoGrid.appendChild(box);

    if (repoStatus) repoStatus.textContent = 'GitHub API unavailable · static fallback';
  }

  async function fetchRepos() {
    if (!repoGrid) return;

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 9000);

    try {
      const response = await fetch(
        `https://api.github.com/users/${GITHUB_USER}/repos?sort=updated&per_page=30`,
        {
          headers: { Accept: 'application/vnd.github+json' },
          signal: controller.signal
        }
      );

      if (!response.ok) {
        const message = response.status === 403 || response.status === 429
          ? 'GitHub API rate limit reached. The repository list is live, but this visitor quota is spent.'
          : 'GitHub API returned an error. The repository list could not load right now.';
        throw new Error(message);
      }

      const data = await response.json();
      if (!Array.isArray(data)) throw new Error('Unexpected GitHub response.');

      repoState.repos = data;
      repoState.failed = false;
      renderLanguageFilters();
      renderRepos();
    } catch (error) {
      const message = error.name === 'AbortError'
        ? 'GitHub API timed out. The repository list could not load.'
        : (error.message || 'GitHub API unavailable.');
      renderRepoFallback(message);
    } finally {
      window.clearTimeout(timeout);
    }
  }

  fetchRepos();

  /* 8. SCROLL REVEALS, ACTIVE NAV, MISC ------------------------------------- */
  const revealItems = $$('.reveal');

  if (prefersReduced() || !('IntersectionObserver' in window)) {
    revealItems.forEach((item) => item.classList.add('is-visible'));
  } else {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealItems.forEach((item) => revealObserver.observe(item));
  }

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
})();
