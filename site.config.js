/* ==========================================================================
   site.config.js — THE ONLY FILE YOU NEED TO EDIT
   --------------------------------------------------------------------------
   This file holds every word, link, card and toggle on the site.
   index.html and main.js only draw what is written here.

   How it loads: index.html includes this file right before main.js.
   It sets window.SITE_CONFIG, so it works on GitHub Pages and on a local
   preview with no build step and no file:// CORS problem.

   QUICK EDIT CHEATSHEET
   • Change a sentence ............ edit the string in place.
   • Swap flagship #1 ............ move the object to the top of `flagships`.
   • Add a flagship .............. copy one object in `flagships` and edit it.
   • Remove a card ............... delete its object, or set `hidden: true`.
   • Change the email ............ `profile.email`.
   • Show a UPI QR ............... put `upi-qr.png` here and set
                                   `profile.hasQr: true`.
   • Hide a whole section ........ not supported: the five sections are fixed.
   Every array below renders in the order you write it.
   ========================================================================== */

window.SITE_CONFIG = {
  /* ---------------------------------------------------------------------
     1. PROFILE — who you are, and how visitors reach you
     Edit the year, age, status or tagline any time. `{year}` in any string
     becomes the current year automatically.
     --------------------------------------------------------------------- */
  profile: {
    name: 'Anbu',
    handle: 'alphalite07',
    githubUser: 'Alphalite07',

    // Shown in the hero status pill, the footer and the page title.
    affiliation: 'IISER Pune',
    location: 'Pune, IN',
    coords: '18.51°N 73.91°E',
    degree: 'Mathematics & Biology, IISER Pune',
    status: 'Open to bioacoustics research collaborations',
    tagline: 'Bioacoustics, marine PAM and zero-dependency software.',

    // Long bio. Used by the hero lede and the social preview description.
    bio: 'I build passive acoustic monitoring and bioacoustics research tooling for 96–500 kHz marine and ultrasonic recordings. I also ship encrypted acoustic modems, bioinformatics workbenches and zero-dependency software. Mathematics and biology at IISER Pune.',

    // GitHub avatar. A monogram fallback shows if it fails to load.
    avatarUrl: 'https://github.com/Alphalite07.png',

    // Contact. Replace these two placeholders when you are ready.
    email: 'xxx',
    upiId: 'xx',

    // QR code: add `upi-qr.png` next to index.html, then set this to true.
    hasQr: false,
    qrImage: 'upi-qr.png',

    social: {
      github: 'https://github.com/Alphalite07',
      linkedin: 'https://www.linkedin.com/in/anbu-saravanan-/'
    }
  },

  /* ---------------------------------------------------------------------
     2. SEO — page title and social preview
     Keep it short. About 60 characters for the title works best.
     --------------------------------------------------------------------- */
  seo: {
    title: 'Anbu — Bioacoustics, Marine PAM & Acoustic DSP',
    description: 'Anbu (Alphalite07), IISER Pune. Passive acoustic monitoring for 96–500 kHz marine and ultrasonic recordings, bioacoustics research tooling, encrypted acoustic modems and zero-dependency software.',
    url: 'https://alphalite07.github.io/'
  },

  /* ---------------------------------------------------------------------
     3. HERO — the first screen
     `headline` is split into three parts so the middle part stays emerald.
     `capabilityStrip`: use `{apps}` to print the live card count.
     `ctas`: kind is primary | ghost | quiet.
       target may be an anchor (#apps), a full URL, `social:github`,
       `social:linkedin`, or action: 'copy-email' for the copy button.
     --------------------------------------------------------------------- */
  hero: {
    statusPill: 'IISER Pune · Bioacoustics, Marine PAM & Acoustic DSP',
    headline: {
      lead: 'Listening to the ocean,',
      accent: 'built from first principles',
      tail: '.'
    },
    bio: 'I engineer passive acoustic monitoring for 96–500 kHz marine and ultrasonic recordings, plus the bioacoustics tooling around it: Raven Pro and Triton LTSA workflows, click detectors, ecological indices and active-learning review. I also build encrypted acoustic modems, bioinformatics workbenches and zero-dependency software.',
    capabilityStrip: [
      '{apps} live systems',
      '96–500 kHz PAM',
      'Rust / Python / TypeScript',
      'Zero-bloat craft'
    ],
    ctas: [
      { label: 'Explore live apps', target: '#apps', kind: 'primary' },
      { label: 'GitHub', target: 'social:github', kind: 'ghost' },
      { label: 'LinkedIn', target: 'social:linkedin', kind: 'ghost' },
      { label: 'Copy email', action: 'copy-email', kind: 'quiet' }
    ],
    // Right-hand telemetry block. `accent: true` paints the value emerald.
    telemetry: [
      { key: 'LOC', value: '18.51°N 73.91°E' },
      { key: 'BASE', value: 'Pune, IN' },
      { key: 'FIELD', value: 'Marine bioacoustics', accent: true },
      { key: 'STACK', value: 'Zero dependency' }
    ]
  },

  /* ---------------------------------------------------------------------
     4. SECTIONS — nav labels and section headings
     The order of the sections on the page is fixed. Only the words change.
     `eyebrow` is the short label; the number (01, 02 …) is added for you.
     --------------------------------------------------------------------- */
  sections: {
    apps: {
      nav: 'Apps',
      eyebrow: 'Launchpad',
      title: 'Flagship live apps',
      desc: 'Working systems, not screenshots. The first card leads the launchpad; the rest fill the grid beneath it.'
    },
    systems: {
      nav: 'Systems',
      eyebrow: 'Research & backend',
      title: 'Core systems',
      desc: 'Research pipelines, browser media engines and concurrent backends that run closer to the metal.'
    },
    repos: {
      nav: 'Repos',
      eyebrow: 'Repository telemetry',
      title: 'Live from GitHub',
      desc: 'Fetched from the public GitHub API, newest first. Flagship and system repos are filtered by default.'
    },
    stack: {
      nav: 'Stack',
      eyebrow: 'Competency matrix',
      title: 'Core competencies',
      desc: 'Four pillars. Each one ends in something shipped, not a certificate.'
    },
    offline: {
      nav: 'Offline',
      eyebrow: 'Beyond the screen',
      title: 'Offline telemetry',
      desc: 'Messy in the physical world, spotless in the codebase.'
    }
  },

  /* ---------------------------------------------------------------------
     5. FLAGSHIPS — the launchpad cards
     The FIRST object renders as the full-width #01 spotlight card.
     Objects 2..N render in the 2×2 grid below it.
     To reorder: move an object up or down. Numbers, the hero count, the
     Ctrl+K palette and the repo filter update by themselves.

     Fields
       title      card heading
       repo       GitHub repo name; used for live telemetry and filtering
       tag        small uppercase line above the title
       badge      short status line, e.g. a release tag (optional)
       summary    the copy
       pills      small technical chips
       cue        the "Try inside" line
       liveUrl    hosted app. Leave '' to take it from GitHub `homepage`.
       sourceUrl  source link. Leave '' to use the GitHub repo.
       hidden     set true to remove the card without deleting it.
     --------------------------------------------------------------------- */
  flagships: [
    {
      title: 'Bioacoustics Suite',
      repo: 'Bioacoustics-Suite',
      spotlight: true,
      tag: 'Marine & ultrasonic PAM · Acoustic DSP · Local FastAPI + React',
      badge: 'v1.2 · Local Workbench / Windows .exe / Docker',
      summary: 'Marine and ultrasonic (96–500 kHz, native `sr=None`) passive acoustic monitoring workbench. It unites Raven Pro selection tables, Triton LTSA deployment timelines, PAMGuard TKEO click, buzz and whistle chains, OSmOSE APLOSE active-learning review, Praat voice forensics, ecological indices (ACI, ADI, AEI, BIO, NDSI), PyTorch CNNs, and YOLO26 / YOLO11 + ByteTrack vision sync in one local FastAPI + React/Canvas 2D studio.',
      pills: ['Python', 'FastAPI', 'React', 'PyTorch', 'YOLO26', 'Canvas 2D'],
      cue: 'Built-in 96 kHz Dolphin Encounter and Avian Song demos across 5 workbench presets — no MATLAB required.',
      liveUrl: '',
      sourceUrl: 'https://github.com/Alphalite07/Bioacoustics-Suite'
    },
    {
      title: 'Sonic-Link',
      repo: 'Sonic-Link',
      tag: 'Applied crypto · Acoustic DSP · Rust / WASM / Tauri v2',
      summary: 'Air-gapped, end-to-end encrypted data-over-sound communicator running as a WASM PWA and a Tauri desktop app. XChaCha20-Poly1305 with HKDF-SHA256 forward-secret ratcheting, X25519 QR and acoustic pairing, audible and ultrasonic (17.3–19.9 kHz) dynamic FHSS, CCSDS Reed-Solomon RS(255,223), Chameleon dual-slot plausible deniability, Stego-WAV embedding, 48×48 scrambled RGB SSTV and encrypted live vector sketching.',
      pills: ['Rust', 'WASM', 'Tauri v2', 'XChaCha20', 'Reed-Solomon'],
      cue: 'Virtual Air-Gap Sandbox with AWGN noise and multipath — no microphone needed.',
      liveUrl: 'https://alphalite07.github.io/Sonic-Link/',
      sourceUrl: 'https://github.com/Alphalite07/Sonic-Link'
    },
    {
      title: 'HelixForge',
      repo: 'Helixforge',
      tag: 'Computational biology · Scientific computing · 3D viz',
      summary: 'Client-side bioinformatics and algorithms workbench with 30+ interactive modules: Needleman-Wunsch and Smith-Waterman DP inspector, BLAST with Karlin–Altschul statistics, HMMs (Viterbi, Baum-Welch), Gibbs and MEME motif discovery, 2D/3D REMC protein folding, Gillespie SSA kinetics, AlphaFold DB with an interactive 3D viewport and Kabsch RMSD, NGS/VCF/GWAS/scRNA-seq pipelines, FBA and RK4 phase planes, BWT/FM-Index and De Bruijn assembly.',
      pills: ['Python', 'Vanilla JS', 'Canvas / WebGL', 'NumPy'],
      cue: 'Inspect alignment DP cells live, or load 3D Ubiquitin in the ChimeraX CLI.',
      liveUrl: 'https://alphalite07.github.io/Helixforge/',
      sourceUrl: 'https://github.com/Alphalite07/Helixforge'
    },
    {
      title: 'VPet',
      repo: 'Virtual-Pet',
      tag: 'Windows desktop app · HTML5 Canvas engine · Product craft',
      summary: 'Quiet desktop companions shipped as a standalone Windows executable, paired with an interactive browser sandbox. 14 hand-inked HD Classic Cel animals, a custom sprite-sheet state machine, 2D physics (ball bounce and spin, gravity, squash-and-stretch, particles), pointer and laser interaction, natural-language commands, focus timer sessions, and an Alabaster/Obsidian design system.',
      pills: ['Python', 'HTML5 Canvas', 'Win32 EXE', 'State machine'],
      cue: 'Pet, drag, toss a ball, or toggle the laser in the live sandbox.',
      liveUrl: 'https://alphalite07.github.io/Virtual-Pet/',
      sourceUrl: 'https://github.com/Alphalite07/Virtual-Pet'
    },
    {
      title: 'FretLab Ultimate',
      repo: 'Fret',
      tag: 'Audio / music tech · Interactive web app',
      summary: 'Browser-native guitar workstation with ten studio rooms on React 19, TypeScript and raw Web Audio DSP. Chord-aware CAGED fretboard with 12 lick generators and a speed trainer, live McLeod NSDF pitch plus 8192-point FFT chord detection, a 16/32-step TAB studio, Karplus-Strong physical modelling, a Song Maker with MIDI/WAV/PDF export, and a WSOLA slowdowner with offline key, BPM and chord transcription.',
      pills: ['React 19', 'TypeScript', 'Web Audio DSP', 'Karplus-Strong', 'WebMIDI'],
      cue: 'Detect a chord live in the Live Sound AI room, or export an arrangement as MIDI.',
      liveUrl: 'https://alphalite07.github.io/Fret/',
      sourceUrl: 'https://github.com/Alphalite07/Fret'
    }
  ],

  /* ---------------------------------------------------------------------
     6. CORE SYSTEMS — non-hosted, research and backend work
     Same fields as a flagship, minus the spotlight and the images.
     Add as many as you like. Repos with the topic `portfolio-system`
     on GitHub are appended here automatically.
     --------------------------------------------------------------------- */
  coreSystems: [
    {
      title: 'DELPHINUS — Dolphin Classifier',
      repo: 'Animal-Classifier',
      meta: 'Bioacoustics · Python / React',
      body: 'Streaming dolphin bioacoustics workbench for 500 MB+ hydrophone audio (FastAPI + React, Simple and Research modes), leakage-proof OpenWhistle benchmarks, and Raven Pro export.',
      sourceUrl: 'https://github.com/Alphalite07/Animal-Classifier'
    },
    {
      title: 'Asciify Studio Engine',
      repo: 'Asciify',
      meta: 'Zero dependency · Web',
      body: 'Zero-dependency browser media engine with real-time HTML5 Canvas webcam frame extraction, raw binary hex and magic-number file validation, and multi-threaded Web Worker GIF encoding.',
      sourceUrl: 'https://github.com/Alphalite07/Asciify'
    },
    {
      title: 'Async Poker & Prediction Engine',
      repo: 'Poker-Bot',
      meta: 'Concurrency · Python',
      body: "High-concurrency Python/AsyncIO Discord engine with multi-variant poker state machines (Texas Hold'em, Omaha), dynamic side-pot math, Polymarket predictive match windowing, ASCII animations and a persistent SQLite economy.",
      sourceUrl: 'https://github.com/Alphalite07/Poker-Bot'
    }
  ],

  /* ---------------------------------------------------------------------
     7. COMPETENCIES — the four pillars
     Order is the render order. P1 is the first card and is highlighted.
     --------------------------------------------------------------------- */
  competencies: [
    {
      title: 'Bioacoustics & Acoustic DSP',
      items: [
        '96–500 kHz marine / ultrasonic PAM',
        'Raven Pro / Triton LTSA / PAMGuard workflows',
        'TKEO click, buzz and whistle detection',
        'Praat voice forensics',
        'Ecological indices (ACI, ADI, AEI, BIO, NDSI)',
        'PyTorch CNNs, YOLO26 / ByteTrack',
        'Web Audio — NSDF / FFT, Karplus-Strong, WSOLA',
        'FHSS acoustic modems'
      ]
    },
    {
      title: 'Systems & applied crypto',
      items: [
        'Rust',
        'WebAssembly (WASM)',
        'Tauri v2',
        'XChaCha20-Poly1305 / X25519',
        'Reed-Solomon FEC',
        'Raw binary parsing',
        'Linux / CLI'
      ]
    },
    {
      title: 'Computational bio & interactive graphics',
      items: [
        'HMMs / MCMC / REMC',
        'Sequence and graph algorithms (DP, BWT, De Bruijn)',
        'ODE / FBA simulation',
        'Vanilla ES6+ JavaScript',
        'HTML5 Canvas and 2D physics',
        '3D molecular visualization'
      ]
    },
    {
      title: 'Backend & concurrency',
      items: [
        'Python (AsyncIO / OOP)',
        'FastAPI / REST / WebSocket',
        'Event-driven state machines',
        'SQLite',
        'Web Workers and PWAs',
        'Windows desktop packaging'
      ]
    }
  ],

  /* ---------------------------------------------------------------------
     8. BEYOND THE SCREEN — the offline bento cards
     --------------------------------------------------------------------- */
  beyondScreen: [
    {
      label: 'Motion',
      title: 'Western Ghats & throttle',
      body: 'Early-morning motorcycle tours through the winding roads of Maharashtra, Kerala and Karnataka. Hairpins are just geometry with consequences.'
    },
    {
      label: 'Pressure',
      title: 'Competitive instinct',
      body: 'Former competitive esports player. Analytical under pressure, obsessed with mechanics, always chasing the edge that repetition buys.'
    },
    {
      label: 'Sound',
      title: 'Guitar & acoustics',
      body: 'Drawn to sound from every angle: playing guitar through FretLab, decoding marine recordings, and hiding encrypted packets inside ultrasonic audio.'
    },
    {
      label: 'Method',
      title: 'First-principles curiosity',
      body: 'Deep love for mathematics, biology and reverse-engineering. Happy to tear down a working system to rebuild it 10% cleaner and faster.'
    }
  ],

  /* ---------------------------------------------------------------------
     9. SUPPORT — the UPI modal
     `enabled: false` hides the support buttons and the palette command.
     The UPI block appears only when `profile.upiId` is not empty.
     The QR appears only when `profile.hasQr` is true.
     --------------------------------------------------------------------- */
  support: {
    enabled: true,
    eyebrow: 'Open-source support',
    title: 'Fuel open-source work',
    copy: 'Support funds time for zero-dependency tooling, acoustic research and documentation. Direct UPI transfer, no platform fee.',
    upiLabel: 'UPI ID',
    note: 'Direct UPI details are being set up. Email is the fastest way to reach me now.',
    buttonLabel: 'Fuel open-source work (UPI)'
  },

  /* ---------------------------------------------------------------------
     10. GITHUB — the live data layer
     `username`             account to read.
     `initialVisibleCount`  cards shown before "Show more".
     `cacheTtlMinutes`      how long the browser trusts live data.
     `autoPromoteTopics`    add one of these topics to any repo and it
                            appears as a card with no edit here.
     `extraExcludedRepos`   repos never shown in the explorer.
     `repoTitleOverrides` / `repoDescOverrides` fix names and fill in
                            repos that have no GitHub description.
     --------------------------------------------------------------------- */
  github: {
    username: 'Alphalite07',
    cacheFile: 'github-cache.json',
    initialVisibleCount: 6,
    cacheTtlMinutes: 30,
    autoPromoteTopics: {
      flagship: 'flagship',
      system: 'portfolio-system'
    },
    extraExcludedRepos: ['alphalite07', 'alphalite07.github.io'],
    repoTitleOverrides: {
      'bioacoustics-suite': 'Bioacoustics Suite',
      'sonic-link': 'Sonic Link',
      'helixforge': 'HelixForge',
      'virtual-pet': 'VPet',
      'fret': 'FretLab Ultimate',
      'poker-bot': 'Poker Bot',
      'animal-classifier': 'DELPHINUS · Dolphin Classifier',
      'bioacoustics-pipeline': 'Canine Bioacoustics Pipeline',
      'burrows-wheeler-transform-code': 'Burrows–Wheeler Transform & FM-Index',
      'hidden-markov-model-hmm-': 'Hidden Markov Model (HMM)',
      'hydration-reminder': 'Hydration Reminder',
      'asmr-keyboard-sound': 'ASMR Keyboard Sound',
      'local-ai-workbench': 'Local AI Workbench',
      'alphalite07.github.io': 'Portfolio Site Source',
      'alphalite07': 'GitHub Profile'
    },
    repoDescOverrides: {
      'monte-carlo': 'Vectorized pure-Python/NumPy Monte Carlo and MCMC framework spanning protein folding (replica-exchange), stochastic kinetics, regulatory genomics and molecular evolution, with Bayesian convergence diagnostics (R-hat, FFT-ESS, HPD).',
      'hidden-markov-model-hmm-': 'Placeholder for Hidden Markov Model worked examples (Viterbi, Baum-Welch). No code is committed yet.',
      'gibbs-sampling-code': 'Interactive Jupyter notebook for Gibbs sampling motif discovery: it prints the count, weight and log-odds matrices step by step and scores the best motif against a target sequence.',
      'burrows-wheeler-transform-code': 'From-scratch BWT and FM-index notebook: reversible transform, run structure, O(M) pattern search, plus DNA/RNA/protein/text input validation with step-by-step output.',
      'bioacoustics-pipeline': 'Folder-scale canine bioacoustics pipeline that uses the Praat engine (parselmouth) to extract spectrograms, F0, intensity, formants and harmonicity, then writes ML-ready .npz matrices and a CSV dataset.',
      'hydration-reminder': 'Local-first Next.js hydration timer with 15m–2h presets, a live countdown, browser notifications and a quiet dark interface.',
      'friday': 'Offline voice assistant in Python: microphone input, a local Ollama tool-calling agent, system and app control, web search, spoken replies and SQLite long-term memory.',
      'asmr-keyboard-sound': 'Rust desktop sound engine that plays isolated click samples on headphone and keyboard events; a companion librosa script splits clustered recordings on onset spikes.',
      'pomodoro-timer': 'Zero-dependency retro terminal Pomodoro on Next.js and Tailwind, with four focus/break calibration profiles, custom intervals and automatic phase changes.',
      'alphalite07': 'GitHub profile README and profile configuration for Alphalite07.',
      'alphalite07.github.io': 'Source for the personal portfolio and launchpad site published on GitHub Pages.'
    }
  },

  /* ---------------------------------------------------------------------
     11. FOOTER — closing line and small print
     `{year}` becomes the current year.
     --------------------------------------------------------------------- */
  footer: {
    line: 'Bioacoustics, acoustic cryptography and zero-dependency software. Built in Pune, deployed on GitHub Pages.',
    meta: '© {year} Anbu · IISER Pune',
    gridButtonLabel: 'Oscilloscope grid'
  }
};
