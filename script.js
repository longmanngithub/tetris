/* ═══════════════════════════════════════════════════════════════════════════
   TETRIS // NEO — Futuristic, High-Performance Game Engine
   ═══════════════════════════════════════════════════════════════════════════ */
'use strict';

(function () {
  // ── 1. CONSTANTS & CONFIG ────────────────────────────────────────────────
  const COLS = 10;
  const ROWS = 20;
  const BUFFER = 2; // hidden spawn rows above the visible 20 rows
  const TOTAL_ROWS = ROWS + BUFFER;

  // Drop intervals per level in milliseconds
  const GRAVITY_SPEEDS = [
    800, 715, 630, 550, 470, 390, 310, 240, 180, 130,
    100, 80, 65, 50, 40, 32, 25, 20, 15, 12
  ];

  const POINTS_TABLE = {
    1: 100,
    2: 300,
    3: 500,
    4: 800
  };

  // Futuristic Neon Tetromino definitions
  const TETROMINOES = {
    I: {
      color: '#00f0ff', // Cyber Cyan
      size: 4,
      matrix: [
        [0, 0, 0, 0],
        [1, 1, 1, 1],
        [0, 0, 0, 0],
        [0, 0, 0, 0]
      ]
    },
    O: {
      color: '#ffd000', // Solar Amber
      size: 2,
      matrix: [
        [1, 1],
        [1, 1]
      ]
    },
    T: {
      color: '#d946ef', // Neon Magenta / Purple
      size: 3,
      matrix: [
        [0, 1, 0],
        [1, 1, 1],
        [0, 0, 0]
      ]
    },
    S: {
      color: '#10b981', // Neon Emerald
      size: 3,
      matrix: [
        [0, 1, 1],
        [1, 1, 0],
        [0, 0, 0]
      ]
    },
    Z: {
      color: '#f43f5e', // Neon Crimson
      size: 3,
      matrix: [
        [1, 1, 0],
        [0, 1, 1],
        [0, 0, 0]
      ]
    },
    J: {
      color: '#3b82f6', // Laser Blue
      size: 3,
      matrix: [
        [1, 0, 0],
        [1, 1, 1],
        [0, 0, 0]
      ]
    },
    L: {
      color: '#f97316', // Neon Orange
      size: 3,
      matrix: [
        [0, 0, 1],
        [1, 1, 1],
        [0, 0, 0]
      ]
    }
  };

  // SRS Wall Kick offsets [dx, dy] where +dy is UP in SRS (canvas dy is -dy)
  const KICKS_JLSTZ = {
    '0>1': [[0,0], [-1,0], [-1, 1], [0,-2], [-1,-2]],
    '1>0': [[0,0], [ 1,0], [ 1,-1], [0, 2], [ 1, 2]],
    '1>2': [[0,0], [ 1,0], [ 1,-1], [0, 2], [ 1, 2]],
    '2>1': [[0,0], [-1,0], [-1, 1], [0,-2], [-1,-2]],
    '2>3': [[0,0], [ 1,0], [ 1, 1], [0,-2], [ 1,-2]],
    '3>2': [[0,0], [-1,0], [-1,-1], [0, 2], [-1, 2]],
    '3>0': [[0,0], [-1,0], [-1,-1], [0, 2], [-1, 2]],
    '0>3': [[0,0], [ 1,0], [ 1, 1], [0,-2], [ 1,-2]]
  };

  const KICKS_I = {
    '0>1': [[0,0], [-2,0], [ 1,0], [-2,-1], [ 1, 2]],
    '1>0': [[0,0], [ 2,0], [-1,0], [ 2, 1], [-1,-2]],
    '1>2': [[0,0], [-1,0], [ 2,0], [-1, 2], [ 2,-1]],
    '2>1': [[0,0], [ 1,0], [-2,0], [ 1,-2], [-2, 1]],
    '2>3': [[0,0], [ 2,0], [-1,0], [ 2, 1], [-1,-2]],
    '3>2': [[0,0], [-2,0], [ 1,0], [-2,-1], [ 1, 2]],
    '3>0': [[0,0], [ 1,0], [-2,0], [ 1,-2], [-2, 1]],
    '0>3': [[0,0], [-1,0], [ 2,0], [-1, 2], [ 2,-1]]
  };

  // ── 2. AUDIO SYNTHESIZER & BGM ENGINE ────────────────────────────────────
  class SoundManager {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.sfxGain = null;
      this.bgmGain = null;
      this.enabled = true;
      this.bgmPlaying = false;
      this.bgmTimer = null;
      this.melodyIndex = 0;
      this.bassIndex = 0;
      this.nextNoteTime = 0;
      this.nextBassTime = 0;
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Dynamics compressor prevents distortion and clipping at high volume
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(30, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(10, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.25, this.ctx.currentTime);
      this.compressor.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.enabled ? 1.0 : 0.0, this.ctx.currentTime);
      this.masterGain.connect(this.compressor);

      // Louder, punchier SFX gain (boosted from 0.40 to 0.85)
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.setValueAtTime(0.85, this.ctx.currentTime);
      this.sfxGain.connect(this.masterGain);

      // Louder, richer BGM gain (boosted from 0.18 to 0.52)
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.setValueAtTime(0.52, this.ctx.currentTime);
      this.bgmGain.connect(this.masterGain);
    }

    resume() {
      if (!this.ctx) this.init();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    toggle(enable) {
      if (enable !== undefined) this.enabled = enable;
      else this.enabled = !this.enabled;

      if (!this.ctx) this.init();
      this.resume();

      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(this.enabled ? 1.0 : 0.0, this.ctx.currentTime);
      }
      if (this.enabled) {
        if (!this.bgmPlaying) this.startBGM();
      } else {
        this.stopBGM();
      }
      return this.enabled;
    }

    playTone(freq, duration, type = 'triangle', gainVal = 0.50, freqEnd = null) {
      if (!this.enabled) return;
      this.resume();
      if (!this.ctx || !this.sfxGain) return;

      try {
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        if (freqEnd && freqEnd > 0) {
          osc.frequency.linearRampToValueAtTime(freqEnd, t + duration);
        }

        gain.gain.setValueAtTime(gainVal, t);
        gain.gain.linearRampToValueAtTime(0.0001, t + duration);

        osc.connect(gain);
        gain.connect(this.sfxGain);

        osc.start(t);
        osc.stop(t + duration);
      } catch (e) {}
    }

    move()     { this.playTone(280, 0.045, 'triangle', 0.45, 200); }
    rotate()   { this.playTone(400, 0.065, 'sine', 0.55, 620); }
    softDrop() { this.playTone(180, 0.04, 'sine', 0.35, 120); }
    hardDrop() { this.playTone(160, 0.16, 'triangle', 0.85, 40); }
    hold()     { this.playTone(480, 0.08, 'sine', 0.55, 680); }
    lock()     { this.playTone(240, 0.08, 'triangle', 0.50, 110); }

    lineClear(lines) {
      if (lines === 4) {
        // Epic 4-line Tetris fanfare
        [523.25, 659.25, 783.99, 1046.50].forEach((f, i) => {
          setTimeout(() => this.playTone(f, 0.28, 'triangle', 0.75), i * 65);
        });
      } else {
        const freqs = [392, 494, 587, 659];
        const f = freqs[Math.min(lines - 1, 3)];
        this.playTone(f, 0.22, 'triangle', 0.65, f * 1.25);
      }
    }

    combo(count) {
      // Ascending pentatonic chime scale based on combo count
      const scale = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66, 1318.51, 1567.98, 1760.00];
      const idx = Math.min(count - 1, scale.length - 1);
      const freq = scale[Math.max(0, idx)];
      this.playTone(freq, 0.18, 'sine', 0.70, freq * 1.05);
      if (count >= 3) {
        setTimeout(() => this.playTone(freq * 1.5, 0.14, 'triangle', 0.45), 45);
      }
    }

    tSpin() {
      // Cyber warp sound
      this.playTone(320, 0.22, 'sawtooth', 0.60, 960);
      setTimeout(() => this.playTone(640, 0.20, 'sine', 0.55, 1280), 55);
    }

    b2b() {
      // Resonant power-up chime
      this.playTone(440, 0.16, 'triangle', 0.65, 880);
      setTimeout(() => this.playTone(880, 0.22, 'triangle', 0.70, 1320), 45);
    }

    perfectClear() {
      // Glorious victory arpeggio
      [523.25, 659.25, 783.99, 1046.50, 1318.51, 1567.98].forEach((f, i) => {
        setTimeout(() => this.playTone(f, 0.32, 'triangle', 0.75), i * 75);
      });
    }

    levelUp() {
      [440, 554, 659, 880, 1108].forEach((f, i) => {
        setTimeout(() => this.playTone(f, 0.24, 'triangle', 0.65), i * 70);
      });
    }

    gameOver() {
      this.pauseBGM();
      [320, 280, 240, 180, 130].forEach((f, i) => {
        setTimeout(() => this.playTone(f, 0.32, 'sine', 0.55, f * 0.75), i * 110);
      });
    }

    // ─── BGM Engine (Tetris Type-A Korobeiniki) ───────────────────────────
    startBGM() {
      if (!this.enabled) return;
      this.resume();
      if (!this.ctx) return;
      this.bgmPlaying = true;
      this.melodyIndex = 0;
      this.bassIndex = 0;
      this.nextNoteTime = this.ctx.currentTime + 0.06;
      this.nextBassTime = this.ctx.currentTime + 0.06;
      this.scheduleBGM();
    }

    stopBGM() {
      this.bgmPlaying = false;
      if (this.bgmTimer) {
        clearTimeout(this.bgmTimer);
        this.bgmTimer = null;
      }
    }

    pauseBGM() {
      this.bgmPlaying = false;
      if (this.bgmTimer) {
        clearTimeout(this.bgmTimer);
        this.bgmTimer = null;
      }
    }

    resumeBGM() {
      if (!this.enabled || !this.ctx) return;
      this.resume();
      if (!this.bgmPlaying) {
        this.bgmPlaying = true;
        this.nextNoteTime = this.ctx.currentTime + 0.06;
        this.nextBassTime = this.ctx.currentTime + 0.06;
        this.scheduleBGM();
      }
    }

    scheduleBGM() {
      if (!this.bgmPlaying || !this.ctx) return;

      const currentTime = this.ctx.currentTime;
      const scheduleAhead = 0.35; // schedule ahead window
      const step = 0.118; // sixteenth note length (~127 BPM)

      // Classic Korobeiniki melody [frequency Hz, sixteenth note units]
      const MELODY = [
        // A
        [659.25, 4], [493.88, 2], [523.25, 2], [587.33, 4], [523.25, 2], [493.88, 2],
        [440.00, 4], [440.00, 2], [523.25, 2], [659.25, 4], [587.33, 2], [523.25, 2],
        [493.88, 6], [523.25, 2], [587.33, 4], [659.25, 4],
        [523.25, 4], [440.00, 4], [440.00, 6], [0, 2],

        // B
        [587.33, 4], [698.46, 2], [880.00, 4], [783.99, 2], [698.46, 2],
        [659.25, 6], [523.25, 2], [659.25, 4], [587.33, 2], [523.25, 2],
        [493.88, 4], [493.88, 2], [523.25, 2], [587.33, 4], [659.25, 4],
        [523.25, 4], [440.00, 4], [440.00, 6], [0, 2],

        // C
        [659.25, 4], [523.25, 4], [587.33, 4], [493.88, 4],
        [523.25, 4], [440.00, 4], [415.30, 6], [493.88, 2],
        [659.25, 4], [523.25, 4], [587.33, 4], [493.88, 4],
        [523.25, 4], [659.25, 4], [880.00, 8]
      ];

      // Bass notes [frequency Hz, sixteenth note units]
      const BASS = [
        [110.00, 4], [164.81, 4], [110.00, 4], [164.81, 4],
        [110.00, 4], [164.81, 4], [110.00, 4], [164.81, 4],
        [123.47, 4], [164.81, 4], [123.47, 4], [164.81, 4],
        [110.00, 4], [164.81, 4], [110.00, 4], [164.81, 4],

        [146.83, 4], [220.00, 4], [146.83, 4], [220.00, 4],
        [110.00, 4], [164.81, 4], [110.00, 4], [164.81, 4],
        [123.47, 4], [164.81, 4], [123.47, 4], [164.81, 4],
        [110.00, 4], [164.81, 4], [110.00, 4], [164.81, 4],

        [110.00, 4], [130.81, 4], [146.83, 4], [123.47, 4],
        [110.00, 4], [110.00, 4], [103.83, 4], [164.81, 4],
        [110.00, 4], [130.81, 4], [146.83, 4], [123.47, 4],
        [110.00, 4], [164.81, 4], [110.00, 8]
      ];

      // Schedule melody
      while (this.nextNoteTime < currentTime + scheduleAhead) {
        const [freq, units] = MELODY[this.melodyIndex];
        const duration = units * step;

        if (freq > 0) {
          try {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'triangle'; // pleasant chiptune sound
            osc.frequency.setValueAtTime(freq, this.nextNoteTime);

            gain.gain.setValueAtTime(0.42, this.nextNoteTime);
            gain.gain.linearRampToValueAtTime(0.0001, this.nextNoteTime + duration * 0.90);

            osc.connect(gain);
            gain.connect(this.bgmGain);

            osc.start(this.nextNoteTime);
            osc.stop(this.nextNoteTime + duration);
          } catch (e) {}
        }

        this.nextNoteTime += duration;
        this.melodyIndex = (this.melodyIndex + 1) % MELODY.length;
      }

      // Schedule bass
      while (this.nextBassTime < currentTime + scheduleAhead) {
        const [freq, units] = BASS[this.bassIndex];
        const duration = units * step;

        if (freq > 0) {
          try {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'sine'; // warm sub bass
            osc.frequency.setValueAtTime(freq, this.nextBassTime);

            gain.gain.setValueAtTime(0.50, this.nextBassTime);
            gain.gain.linearRampToValueAtTime(0.0001, this.nextBassTime + duration * 0.90);

            osc.connect(gain);
            gain.connect(this.bgmGain);

            osc.start(this.nextBassTime);
            osc.stop(this.nextBassTime + duration);
          } catch (e) {}
        }

        this.nextBassTime += duration;
        this.bassIndex = (this.bassIndex + 1) % BASS.length;
      }

      this.bgmTimer = setTimeout(() => this.scheduleBGM(), 100);
    }
  }

  // ── 3. MAIN GAME CLASS ───────────────────────────────────────────────────
  class TetrisGame {
    constructor() {
      // 1. Detect physical keyboard device vs pure touch / mobile device
      const hasFinePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
      const hasHover = window.matchMedia && window.matchMedia('(hover: hover)').matches;
      const hasCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      const hasTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

      // Desktops / laptops with mouse/trackpad and physical keyboard: hide controller
      if (hasFinePointer && hasHover && !hasCoarse) {
        document.body.classList.add('has-keyboard');
        document.body.classList.remove('no-keyboard');
      } else {
        // Pure touch, mobile, or iPad without keyboard: show controller
        document.body.classList.add('no-keyboard');
        document.body.classList.remove('has-keyboard');
      }

      // 2. Get DOM references
      this.boardCanvas = document.getElementById('boardCanvas');
      this.boardCtx = this.boardCanvas.getContext('2d');

      this.holdCanvas = document.getElementById('holdCanvas');
      this.holdCtx = this.holdCanvas ? this.holdCanvas.getContext('2d') : null;
      this.mobileHoldCanvas = document.getElementById('mobileHoldCanvas');
      this.mobileHoldCtx = this.mobileHoldCanvas ? this.mobileHoldCanvas.getContext('2d') : null;

      this.nextCanvases = [
        document.getElementById('nextCanvas0'),
        document.getElementById('nextCanvas1'),
        document.getElementById('nextCanvas2')
      ];
      this.mobileNextCanvas = document.getElementById('mobileNextCanvas');
      this.mobileNextCtx = this.mobileNextCanvas ? this.mobileNextCanvas.getContext('2d') : null;

      // UI stats elements
      this.scoreEl = document.getElementById('scoreVal');
      this.mScoreEl = document.getElementById('mScore');
      this.bestEl = document.getElementById('bestVal');
      this.levelEl = document.getElementById('levelVal');
      this.mLevelEl = document.getElementById('mLevel');
      this.linesEl = document.getElementById('linesVal');
      this.mLinesEl = document.getElementById('mLines');
      this.comboGroup = document.getElementById('comboGroup');
      this.comboValEl = document.getElementById('comboVal');
      this.b2bBadgeEl = document.getElementById('b2bBadge');
      this.mComboBadge = document.getElementById('mComboBadge');
      this.mComboVal = document.getElementById('mComboVal');

      // Modals
      this.startOverlay = document.getElementById('startOverlay');
      this.pauseOverlay = document.getElementById('pauseOverlay');
      this.gameOverOverlay = document.getElementById('gameOverOverlay');
      this.newBestBadge = document.getElementById('newBestBadge');
      this.goScore = document.getElementById('goScore');
      this.goLines = document.getElementById('goLines');
      this.goLevel = document.getElementById('goLevel');

      // Audio
      this.sound = new SoundManager();

      // High Score from storage
      this.bestScore = parseInt(localStorage.getItem('tetris_high_score') || '0', 10);
      if (this.bestEl) this.bestEl.textContent = this.bestScore.toLocaleString();

      // Game state
      this.grid = this.createGrid();
      this.piece = null;
      this.holdPieceType = null;
      this.canHold = true;
      this.bag = [];
      this.nextQueue = [];

      this.score = 0;
      this.displayedScore = 0;
      this.lines = 0;
      this.level = 1;

      // Modern Mechanics: Combos, Back-to-Back, T-Spins
      this.combo = -1;
      this.b2bActive = false;
      this.lastMoveWasRotate = false;

      this.isPlaying = false;
      this.isPaused = false;
      this.isGameOver = false;

      // Visual Juice & Lively Animations
      this.particles = [];
      this.floatingScores = [];
      this.dropBeams = [];
      this.rotSquash = 0;
      this.moveNudge = 0;
      this.holdFlash = 0;
      this.nextTransitionTimer = 0;
      this.shake = 0;
      this.animTime = 0;

      // Ambient stardust motes on board
      this.ambientParticles = Array.from({ length: 12 }, () => ({
        x: Math.random() * 280,
        y: Math.random() * 560,
        size: 1.2 + Math.random() * 1.8,
        speed: 0.18 + Math.random() * 0.32,
        seed: Math.random() * 100,
        alpha: 0.12 + Math.random() * 0.22,
        color: Math.random() > 0.45 ? '#00f0ff' : '#a855f7'
      }));

      // Timers & Delays
      this.dropTimer = 0;
      this.lockTimer = 0;
      this.lockResets = 0;
      this.isGrounded = false;
      this.clearingLines = [];
      this.clearAnimTimer = 0;
      this.CLEAR_ANIM_DURATION = 160; // ms

      // Key hold repetition (DAS / ARR)
      this.activeKeys = new Map();
      this.DAS = 155; // ms before repeat starts
      this.ARR = 35;  // ms between repeats

      // Sizing
      this.cellPx = 28;
      this.boardWidth = 280;
      this.boardHeight = 560;

      // 3. Setup canvas sizes
      this.resize();
      window.addEventListener('resize', () => this.resize());

      // 4. Bind all controls and events
      this.bindInputs();

      // 5. Initial draw of the grid & previews
      this.drawBoard();
      this.drawPreviews();

      // 6. Start main animation loop with continuous dynamic previews
      let lastTime = performance.now();
      const tick = (now) => {
        const dt = Math.min(now - lastTime, 100);
        lastTime = now;
        this.animTime += dt;
        this.update(dt);
        this.drawBoard();
        this.drawPreviews();
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }

    createGrid() {
      return Array.from({ length: TOTAL_ROWS }, () => Array(COLS).fill(null));
    }

    // ─── Responsive Board Sizing (Screen Centered & Maximized for All Devices) ──
    resize() {
      const container = document.getElementById('boardContainer');
      const gameMain = document.querySelector('.game-main-stage') || document.querySelector('.game-main');
      if (!container || !gameMain) return;

      const winW = window.innerWidth;
      const winH = window.innerHeight;

      const topBar = document.querySelector('.top-scoreboard-bar');
      const subBar = document.querySelector('.sub-controls-bar');
      const controller = document.getElementById('nintendoController');
      const crownEl = document.querySelector('.board-cyber-crown');
      const baseEl = document.querySelector('.board-cyber-base');
      const isControllerVisible = controller && window.getComputedStyle(controller).display !== 'none';

      let externalH = 0;
      if (topBar && window.getComputedStyle(topBar).display !== 'none') {
        externalH += topBar.offsetHeight;
      }
      if (subBar && window.getComputedStyle(subBar).display !== 'none') {
        externalH += subBar.offsetHeight;
      }
      if (isControllerVisible) {
        externalH += controller.offsetHeight;
      }
      const crownH = crownEl ? crownEl.offsetHeight : (winW < 540 ? 18 : 28);
      const baseH = baseEl ? baseEl.offsetHeight : (winW < 540 ? 11 : 16);

      // Realistic margin & padding clearance (no clipping, maximizes canvas)
      const clearance = winW < 540 ? 6 : (isControllerVisible ? 12 : 18);
      externalH += clearance + crownH + baseH;

      // Vertical space genuinely available for the board canvas
      const maxCanvasH = Math.max(160, winH - externalH);

      // Width calculation accounting for attached HOLD and NEXT flanks + gaps + borders
      let flankW;
      if (winW < 360) {
        flankW = 126;
      } else if (winW < 380) {
        flankW = 152;
      } else if (winW < 414) {
        flankW = 164;
      } else if (winW < 540) {
        flankW = 176;
      } else if (winW < 800) {
        flankW = 196;
      } else {
        flankW = 230;
      }
      const sideMargin = winW < 540 ? 6 : 14;
      const maxCanvasW = Math.max(100, winW - flankW - sideMargin);

      // Calculate maximum integer cell size fitting both width and height constraints
      const maxCellFromH = Math.floor(maxCanvasH / ROWS);
      const maxCellFromW = Math.floor(maxCanvasW / COLS);
      
      // Upper limit on cellPx so it never looks ridiculously huge on massive 4K monitors (cap at 46px)
      const maxCellCap = winW >= 1200 ? 46 : 42;
      this.cellPx = Math.max(10, Math.min(maxCellFromH, maxCellFromW, maxCellCap));

      this.boardWidth = this.cellPx * COLS;
      this.boardHeight = this.cellPx * ROWS;

      const dpr = window.devicePixelRatio || 1;
      this.boardCanvas.width = this.boardWidth * dpr;
      this.boardCanvas.height = this.boardHeight * dpr;
      this.boardCanvas.style.width = this.boardWidth + 'px';
      this.boardCanvas.style.height = this.boardHeight + 'px';
      this.boardCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (crownEl) {
        crownEl.style.width = this.boardWidth + 'px';
      }
      if (baseEl) {
        baseEl.style.width = this.boardWidth + 'px';
      }

      // Sizing mini canvases (HOLD on left flank, 3 NEXT pieces on right flank)
      // Generously sized for mobile so pieces are prominent, crisp, and easily visible
      let holdW, holdH, next0W, next0H, next1W, next1H;
      if (winW >= 800) {
        // Desktop / Large screen
        holdW = 88; holdH = 68;
        next0W = 88; next0H = 66;
        next1W = 76; next1H = 54;
      } else if (winW >= 540) {
        // iPad / Tablet view
        holdW = 76; holdH = 58;
        next0W = 76; next0H = 56;
        next1W = 64; next1H = 46;
      } else if (winW >= 414) {
        // Large mobile phone (iPhone Plus/Pro Max, Galaxy Ultra)
        holdW = 64; holdH = 50;
        next0W = 64; next0H = 48;
        next1W = 52; next1H = 36;
      } else if (winW >= 380) {
        // Standard mobile phone (iPhone 12/13/14/15/16)
        holdW = 58; holdH = 46;
        next0W = 58; next0H = 44;
        next1W = 48; next1H = 34;
      } else if (winW >= 360) {
        // Compact phone (iPhone SE, Galaxy 360px)
        holdW = 52; holdH = 40;
        next0W = 52; next0H = 38;
        next1W = 44; next1H = 32;
      } else {
        // Ultra-compact phone (< 360px)
        holdW = 44; holdH = 34;
        next0W = 44; next0H = 32;
        next1W = 36; next1H = 26;
      }

      if (this.holdCanvas) this.setupMiniCanvas(this.holdCanvas, holdW, holdH);
      if (this.nextCanvases[0]) this.setupMiniCanvas(this.nextCanvases[0], next0W, next0H);
      if (this.nextCanvases[1]) this.setupMiniCanvas(this.nextCanvases[1], next1W, next1H);
      if (this.nextCanvases[2]) this.setupMiniCanvas(this.nextCanvases[2], next1W, next1H);

      this.drawPreviews();
    }

    setupMiniCanvas(cv, w, h) {
      if (!cv) return;
      const dpr = window.devicePixelRatio || 1;
      cv.width = w * dpr;
      cv.height = h * dpr;
      cv.style.width = w + 'px';
      cv.style.height = h + 'px';
      const ctx = cv.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // ─── 7-Bag Generator ──────────────────────────────────────────────────
    fillBag() {
      const types = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
      for (let i = types.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [types[i], types[j]] = [types[j], types[i]];
      }
      this.bag.push(...types);
    }

    getNextPieceType() {
      while (this.bag.length < 7) {
        this.fillBag();
      }
      return this.bag.shift();
    }

    // ─── Start Game ───────────────────────────────────────────────────────
    start() {
      this.sound.resume();
      this.grid = this.createGrid();
      this.bag = [];
      this.nextQueue = [];
      while (this.nextQueue.length < 5) {
        this.nextQueue.push(this.getNextPieceType());
      }

      this.holdPieceType = null;
      this.canHold = true;
      this.score = 0;
      this.displayedScore = 0;
      this.lines = 0;
      this.level = 1;
      this.combo = -1;
      this.b2bActive = false;
      this.lastMoveWasRotate = false;
      this.particles = [];
      this.floatingScores = [];
      this.dropBeams = [];
      this.rotSquash = 0;
      this.moveNudge = 0;
      this.holdFlash = 0;
      this.nextTransitionTimer = 1.0;
      this.shake = 0;

      this.isPlaying = true;
      this.isPaused = false;
      this.isGameOver = false;

      this.clearingLines = [];
      this.clearAnimTimer = 0;
      this.activeKeys.clear();

      this.startOverlay.style.display = 'none';
      this.pauseOverlay.style.display = 'none';
      this.gameOverOverlay.style.display = 'none';

      this.spawn();
      this.updateHUD();
      this.syncPauseButton();
      this.sound.startBGM();
    }

    // ─── Spawn Piece ──────────────────────────────────────────────────────
    spawn() {
      const type = this.nextQueue.shift();
      this.nextQueue.push(this.getNextPieceType());

      const data = TETROMINOES[type];
      const sz = data.size;

      const spawnX = Math.floor((COLS - sz) / 2);
      const spawnY = (type === 'I') ? BUFFER - 1 : BUFFER;

      this.piece = {
        type,
        color: data.color,
        size: sz,
        matrix: data.matrix.map(row => [...row]),
        rot: 0,
        x: spawnX,
        y: spawnY
      };

      this.canHold = true;
      this.lockTimer = 0;
      this.lockResets = 0;
      this.isGrounded = false;
      this.rotSquash = 0.5; // slight bouncy drop entrance
      this.nextTransitionTimer = 1.0; // conveyor slide-up transition for next components

      if (this.collides(this.piece.matrix, this.piece.size, this.piece.x, this.piece.y)) {
        this.handleGameOver();
        return;
      }

      this.drawPreviews();
    }

    // ─── Collision Check ──────────────────────────────────────────────────
    collides(matrix, size, px, py) {
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!matrix[r][c]) continue;
          const gx = px + c;
          const gy = py + r;

          if (gx < 0 || gx >= COLS || gy >= TOTAL_ROWS) {
            return true;
          }
          if (gy >= 0 && this.grid[gy][gx]) {
            return true;
          }
        }
      }
      return false;
    }

    // ─── Movement & Rotations ─────────────────────────────────────────────
    moveLeft() {
      if (!this.piece || !this.isPlaying || this.isPaused) return;
      if (!this.collides(this.piece.matrix, this.piece.size, this.piece.x - 1, this.piece.y)) {
        this.piece.x--;
        this.moveNudge = -3.5;
        this.lastMoveWasRotate = false;
        this.resetLockDelay();
        this.sound.move();
      }
    }

    moveRight() {
      if (!this.piece || !this.isPlaying || this.isPaused) return;
      if (!this.collides(this.piece.matrix, this.piece.size, this.piece.x + 1, this.piece.y)) {
        this.piece.x++;
        this.moveNudge = 3.5;
        this.lastMoveWasRotate = false;
        this.resetLockDelay();
        this.sound.move();
      }
    }

    softDrop() {
      if (!this.piece || !this.isPlaying || this.isPaused) return;
      if (!this.collides(this.piece.matrix, this.piece.size, this.piece.x, this.piece.y + 1)) {
        this.piece.y++;
        this.score += 1;
        this.lastMoveWasRotate = false;
        this.sound.softDrop();
      } else {
        this.lockPiece();
      }
    }

    hardDrop() {
      if (!this.piece || !this.isPlaying || this.isPaused) return;
      const startY = this.piece.y;
      let droppedCells = 0;
      while (!this.collides(this.piece.matrix, this.piece.size, this.piece.x, this.piece.y + 1)) {
        this.piece.y++;
        droppedCells++;
      }
      const pts = droppedCells * 2;
      this.score += pts;

      const p = this.piece;
      const cx = (p.x + p.size / 2) * this.cellPx;
      const cy = (p.y + p.size - BUFFER) * this.cellPx;

      // Radiant hard drop light beam trail
      this.dropBeams.push({
        x: p.x * this.cellPx,
        startY: Math.max(0, (startY - BUFFER) * this.cellPx),
        endY: Math.max(0, (p.y + p.size - BUFFER) * this.cellPx),
        width: p.size * this.cellPx,
        color: p.color,
        alpha: 0.90
      });

      if (pts > 2) {
        this.spawnFloatingScore(`+${pts}`, cx, (p.y - BUFFER) * this.cellPx, '#00d8f6', 0.95);
      }

      this.emitParticles(cx, cy, p.color, 18);
      this.shake = 4.2;

      this.sound.hardDrop();
      this.lockPiece();
    }

    rotateCW(m) {
      const n = m.length;
      const res = [];
      for (let r = 0; r < n; r++) {
        res[r] = [];
        for (let c = 0; c < n; c++) {
          res[r][c] = m[n - 1 - c][r];
        }
      }
      return res;
    }

    rotateCCW(m) {
      const n = m.length;
      const res = [];
      for (let r = 0; r < n; r++) {
        res[r] = [];
        for (let c = 0; c < n; c++) {
          res[r][c] = m[c][n - 1 - r];
        }
      }
      return res;
    }

    rotate(dir) { // 1 = Clockwise, -1 = Counter-Clockwise
      if (!this.piece || !this.isPlaying || this.isPaused) return;
      if (this.piece.type === 'O') return;

      const p = this.piece;
      const oldRot = p.rot;
      const newRot = (oldRot + (dir === 1 ? 1 : 3)) % 4;
      const kickKey = `${oldRot}>${newRot}`;
      const kickTable = (p.type === 'I') ? KICKS_I[kickKey] : KICKS_JLSTZ[kickKey];
      if (!kickTable) return;

      const rotatedMat = (dir === 1) ? this.rotateCW(p.matrix) : this.rotateCCW(p.matrix);

      for (let i = 0; i < kickTable.length; i++) {
        const [dx, dy] = kickTable[i];
        const targetX = p.x + dx;
        const targetY = p.y - dy;

        if (!this.collides(rotatedMat, p.size, targetX, targetY)) {
          p.matrix = rotatedMat;
          p.rot = newRot;
          p.x = targetX;
          p.y = targetY;
          this.rotSquash = 1.0; // trigger rotation squash/stretch animation
          this.lastMoveWasRotate = true; // tracked for 3-corner T-Spin check
          this.resetLockDelay();
          this.sound.rotate();
          return;
        }
      }
    }

    // ─── Modern 3-Corner T-Spin Detection ─────────────────────────────────
    checkTSpin() {
      const p = this.piece;
      if (!p || p.type !== 'T' || !this.lastMoveWasRotate) return null;

      // 4 diagonal corners around local center of T (1, 1)
      const corners = [
        [p.x, p.y],
        [p.x + 2, p.y],
        [p.x, p.y + 2],
        [p.x + 2, p.y + 2]
      ];

      let occupied = 0;
      for (const [cx, cy] of corners) {
        if (cx < 0 || cx >= COLS || cy >= TOTAL_ROWS) {
          occupied++;
        } else if (cy >= 0 && this.grid[cy][cx] !== null) {
          occupied++;
        }
      }

      return occupied >= 3 ? 'T-SPIN' : null;
    }

    // ─── Hold ─────────────────────────────────────────────────────────────
    hold() {
      if (!this.piece || !this.canHold || !this.isPlaying || this.isPaused) return;
      this.sound.hold();
      this.holdFlash = 1.0; // expanding ripple effect on hold bay
      this.lastMoveWasRotate = false;

      const currentType = this.piece.type;
      if (!this.holdPieceType) {
        this.holdPieceType = currentType;
        this.spawn();
      } else {
        const swapType = this.holdPieceType;
        this.holdPieceType = currentType;

        const data = TETROMINOES[swapType];
        this.piece = {
          type: swapType,
          color: data.color,
          size: data.size,
          matrix: data.matrix.map(row => [...row]),
          rot: 0,
          x: Math.floor((COLS - data.size) / 2),
          y: (swapType === 'I') ? BUFFER - 1 : BUFFER
        };
        this.rotSquash = 0.6;
        this.lockTimer = 0;
        this.lockResets = 0;
      }

      this.canHold = false;
      this.drawPreviews();
    }

    // ─── Lock Delay & Locking ─────────────────────────────────────────────
    resetLockDelay() {
      if (this.isGrounded && this.lockResets < 15) {
        this.lockTimer = 0;
        this.lockResets++;
      }
    }

    lockPiece() {
      const p = this.piece;
      if (!p) return;

      const isTSpin = this.checkTSpin();

      for (let r = 0; r < p.size; r++) {
        for (let c = 0; c < p.size; c++) {
          if (p.matrix[r][c]) {
            const gx = p.x + c;
            const gy = p.y + r;
            if (gy >= 0 && gy < TOTAL_ROWS && gx >= 0 && gx < COLS) {
              this.grid[gy][gx] = p.color;
            }
          }
        }
      }

      const fullRows = [];
      for (let y = TOTAL_ROWS - 1; y >= BUFFER; y--) {
        if (this.grid[y].every(cell => cell !== null)) {
          fullRows.push(y);
        }
      }

      if (fullRows.length > 0) {
        this.clearingLines = fullRows;
        this.clearAnimTimer = this.CLEAR_ANIM_DURATION;
        this.piece = null;

        // Visual spark bursts across cleared lines
        fullRows.forEach(row => {
          const ry = (row - BUFFER) * this.cellPx + this.cellPx / 2;
          this.emitParticles(this.boardWidth / 2, ry, '#00f0ff', 20, true);
        });
        this.shake = fullRows.length >= 4 ? 6.8 : (fullRows.length >= 3 ? 4.8 : 3.2);

        this.applyScore(fullRows.length, isTSpin);
      } else {
        // Reset combo if piece locks without line clears; B2B chain stays intact
        this.combo = -1;
        this.sound.lock();
        this.spawn();
        this.updateHUD();
      }
    }

    applyScore(lineCount, isTSpin = null) {
      this.combo++;
      const isDifficult = (lineCount === 4) || Boolean(isTSpin);
      const isB2B = isDifficult && this.b2bActive;

      let basePoints = 0;
      let label = '';
      let color = '#00f0ff';
      let scale = 1.15;

      if (isTSpin) {
        if (lineCount === 1) {
          basePoints = 800;
          label = 'T-SPIN SINGLE!';
          color = '#d946ef';
          scale = 1.4;
        } else if (lineCount === 2) {
          basePoints = 1200;
          label = 'T-SPIN DOUBLE!';
          color = '#e879f9';
          scale = 1.5;
        } else if (lineCount === 3) {
          basePoints = 1600;
          label = 'T-SPIN TRIPLE!';
          color = '#f43f5e';
          scale = 1.6;
        } else {
          basePoints = 100;
          label = 'T-SPIN!';
          color = '#c084fc';
          scale = 1.25;
        }
        this.sound.tSpin();
      } else {
        if (lineCount === 4) {
          basePoints = 800;
          label = 'TETRIS!';
          color = '#00f0ff';
          scale = 1.5;
        } else if (lineCount === 3) {
          basePoints = 500;
          label = 'TRIPLE';
          color = '#38bdf8';
          scale = 1.3;
        } else if (lineCount === 2) {
          basePoints = 300;
          label = 'DOUBLE';
          color = '#a855f7';
          scale = 1.2;
        } else {
          basePoints = 100;
          label = 'SINGLE';
          color = '#ffd000';
          scale = 1.1;
        }
        this.sound.lineClear(lineCount);
      }

      let pts = basePoints * this.level;

      // Back-to-Back bonus (1.5x)
      if (isDifficult) {
        if (isB2B) {
          pts = Math.floor(pts * 1.5);
          label = `B2B ${label}`;
          color = '#ffd700';
          scale += 0.15;
          this.sound.b2b();
        }
        this.b2bActive = true;
      } else {
        this.b2bActive = false;
      }

      // Combo bonus (50 * combo * level)
      if (this.combo > 0) {
        const comboBonus = 50 * this.combo * this.level;
        pts += comboBonus;
        this.sound.combo(this.combo);
      }

      this.score += pts;
      this.lines += lineCount;

      const avgY = this.clearingLines.length > 0
        ? ((this.clearingLines[0] + this.clearingLines[this.clearingLines.length - 1]) / 2 - BUFFER) * this.cellPx
        : this.boardHeight / 2;

      this.spawnFloatingScore(`+${pts} ${label}`, this.boardWidth / 2, avgY, color, scale);

      if (this.combo > 0) {
        const comboTitle = this.combo >= 4
          ? `MEGA COMBO x${this.combo + 1}!`
          : `${this.combo + 1}x COMBO!`;
        this.spawnFloatingScore(comboTitle, this.boardWidth / 2, avgY - 24, '#ffd000', 1.3);
        this.showToast(comboTitle);
      } else if (isDifficult) {
        this.showToast(label);
      }

      const newLevel = Math.floor(this.lines / 10) + 1;
      if (newLevel > this.level) {
        this.level = newLevel;
        this.sound.levelUp();
        this.showToast(`LEVEL ${this.level}`);
        this.spawnFloatingScore(`LEVEL UP!`, this.boardWidth / 2, avgY - 48, '#10b981', 1.4);
      }

      this.updateHUD();
    }

    collapseLines() {
      const remainingRows = this.grid.filter((_, idx) => !this.clearingLines.includes(idx));
      const neededRows = TOTAL_ROWS - remainingRows.length;
      const newEmptyRows = Array.from({ length: neededRows }, () => Array(COLS).fill(null));

      this.grid = newEmptyRows.concat(remainingRows);

      // Check for Perfect Clear (all visible rows on board are empty)
      let hasBlocks = false;
      for (let y = BUFFER; y < TOTAL_ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          if (this.grid[y][x] !== null) {
            hasBlocks = true;
            break;
          }
        }
        if (hasBlocks) break;
      }

      if (!hasBlocks) {
        const pcBonus = 3500 * this.level;
        this.score += pcBonus;
        this.sound.perfectClear();
        this.showToast('★ PERFECT CLEAR! ★');
        this.spawnFloatingScore(`PERFECT CLEAR! +${pcBonus}`, this.boardWidth / 2, this.boardHeight / 2, '#ffd700', 1.6);
        this.emitParticles(this.boardWidth / 2, this.boardHeight / 2, '#ffd700', 40, true);
        this.shake = 8.5;
        this.updateHUD();
      }

      this.clearingLines = [];
      this.spawn();
    }

    // ─── Particles & Lively Screen Juice ──────────────────────────────────
    emitParticles(x, y, color, count = 10, isLine = false) {
      for (let i = 0; i < count; i++) {
        const angle = isLine ? (Math.random() - 0.5) * Math.PI : Math.random() * Math.PI * 2;
        const speed = 1.4 + Math.random() * 3.6;
        this.particles.push({
          x: isLine ? Math.random() * this.boardWidth : x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.9,
          color,
          size: 2.2 + Math.random() * 2.8,
          alpha: 1,
          decay: 0.022 + Math.random() * 0.028
        });
      }
    }

    spawnFloatingScore(text, x, y, color = '#00f0ff', scale = 1.0) {
      this.floatingScores.push({
        text,
        x: Math.max(40, Math.min(this.boardWidth - 40, x)),
        y: Math.max(25, y),
        vy: -1.1,
        alpha: 1.0,
        color,
        scale
      });
    }

    showToast(msg) {
      const el = document.getElementById('toastNotification');
      if (!el) return;
      el.textContent = msg;
      el.classList.add('show');
      setTimeout(() => el.classList.remove('show'), 950);
    }

    // ─── Game Over ────────────────────────────────────────────────────────
    handleGameOver() {
      this.isPlaying = false;
      this.isGameOver = true;
      this.sound.gameOver();

      let isNewBest = false;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        localStorage.setItem('tetris_high_score', this.bestScore.toString());
        isNewBest = true;
      }

      this.goScore.textContent = this.score.toLocaleString();
      this.goLines.textContent = this.lines.toString();
      this.goLevel.textContent = this.level.toString();
      this.newBestBadge.style.display = isNewBest ? 'block' : 'none';

      this.gameOverOverlay.style.display = 'flex';
      this.updateHUD();
    }

    // ─── Pause / Resume ───────────────────────────────────────────────────
    togglePause() {
      if (!this.isPlaying || this.isGameOver) return;
      this.isPaused = !this.isPaused;
      this.pauseOverlay.style.display = this.isPaused ? 'flex' : 'none';
      if (this.isPaused) {
        this.sound.pauseBGM();
      } else {
        this.sound.resumeBGM();
      }
      this.syncPauseButton();
    }

    syncPauseButton() {
      const iconPause = document.getElementById('iconPause');
      const iconPlay = document.getElementById('iconPlay');
      if (iconPause && iconPlay) {
        iconPause.style.display = this.isPaused ? 'none' : 'block';
        iconPlay.style.display = this.isPaused ? 'block' : 'none';
      }
    }

    // ─── Update Loop ──────────────────────────────────────────────────────
    update(dt) {
      // 1. Ambient stardust motes update (always alive!)
      for (const p of this.ambientParticles) {
        p.y -= p.speed;
        p.x += Math.sin(this.animTime * 0.0015 + p.seed) * 0.3;
        if (p.y < 0) {
          p.y = this.boardHeight;
          p.x = Math.random() * this.boardWidth;
        }
      }

      // 2. Rolling score ticker interpolation
      if (this.displayedScore < this.score) {
        const diff = this.score - this.displayedScore;
        const step = Math.max(1, Math.ceil(diff * 0.16));
        this.displayedScore = Math.min(this.score, this.displayedScore + step);
        this.renderScoreboard(this.displayedScore);
      }

      // 3. Floating scores animation
      for (let i = this.floatingScores.length - 1; i >= 0; i--) {
        const fs = this.floatingScores[i];
        fs.y += fs.vy;
        fs.alpha -= 0.018;
        fs.scale = Math.max(0.85, fs.scale * 0.995);
        if (fs.alpha <= 0) {
          this.floatingScores.splice(i, 1);
        }
      }

      // 4. Hard drop beam decay
      for (let i = this.dropBeams.length - 1; i >= 0; i--) {
        const beam = this.dropBeams[i];
        beam.alpha -= 0.06;
        if (beam.alpha <= 0) {
          this.dropBeams.splice(i, 1);
        }
      }

      // 5. Piece dynamics & next queue transition decay
      if (this.rotSquash > 0.01) this.rotSquash *= 0.82;
      else this.rotSquash = 0;

      if (Math.abs(this.moveNudge) > 0.1) this.moveNudge *= 0.68;
      else this.moveNudge = 0;

      if (this.holdFlash > 0.01) this.holdFlash *= 0.88;
      else this.holdFlash = 0;

      if (this.nextTransitionTimer > 0) {
        this.nextTransitionTimer = Math.max(0, this.nextTransitionTimer - dt / 220);
      }

      if (!this.isPlaying || this.isPaused) return;

      // 6. Particle physics update
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.08;
        pt.alpha -= pt.decay;
        if (pt.alpha <= 0) {
          this.particles.splice(i, 1);
        }
      }

      // 7. Screen shake decay
      if (this.shake > 0) {
        this.shake *= 0.84;
        if (this.shake < 0.2) this.shake = 0;
        const ox = (Math.random() - 0.5) * this.shake * 2;
        const oy = (Math.random() - 0.5) * this.shake * 2;
        const container = document.getElementById('boardContainer');
        if (container) container.style.transform = `translate(${ox}px, ${oy}px)`;
      } else {
        const container = document.getElementById('boardContainer');
        if (container && container.style.transform) container.style.transform = '';
      }

      // 8. Line clear animation progress
      if (this.clearingLines.length > 0) {
        this.clearAnimTimer -= dt;
        if (this.clearAnimTimer <= 0) {
          this.collapseLines();
        }
        return;
      }

      // 9. Process held keys (DAS / ARR)
      this.handleHeldKeys(dt);

      // 10. Natural gravity fall
      if (this.piece) {
        const fallSpeed = GRAVITY_SPEEDS[Math.min(this.level - 1, GRAVITY_SPEEDS.length - 1)];
        this.dropTimer += dt;
        if (this.dropTimer >= fallSpeed) {
          this.dropTimer = 0;
          if (!this.collides(this.piece.matrix, this.piece.size, this.piece.x, this.piece.y + 1)) {
            this.piece.y++;
          }
        }

        // Lock delay check
        this.isGrounded = this.collides(this.piece.matrix, this.piece.size, this.piece.x, this.piece.y + 1);
        if (this.isGrounded) {
          this.lockTimer += dt;
          if (this.lockTimer >= 500) {
            this.lockPiece();
          }
        } else {
          this.lockTimer = 0;
        }
      }
    }

    handleHeldKeys(dt) {
      for (const [action, info] of this.activeKeys.entries()) {
        info.elapsed += dt;
        if (info.elapsed >= this.DAS) {
          info.repeatElapsed += dt;
          while (info.repeatElapsed >= this.ARR) {
            info.repeatElapsed -= this.ARR;
            if (action === 'left') this.moveLeft();
            else if (action === 'right') this.moveRight();
            else if (action === 'down') this.softDrop();
          }
        }
      }
    }

    // ─── Drawing ──────────────────────────────────────────────────────────
    // ─── Drawing ──────────────────────────────────────────────────────────
    drawBlock(ctx, x, y, color, isGhost = false, ghostAlpha = 0.35, isActive = false) {
      const s = this.cellPx;
      const pad = 1.0;
      const bx = x * s + pad;
      const by = y * s + pad;
      const bs = s - pad * 2;
      const radius = 3.5;

      ctx.save();

      if (isGhost) {
        // High-contrast, bright neon ghost piece
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.8;
        ctx.globalAlpha = Math.max(0.40, Math.min(0.85, ghostAlpha * 1.6));
        this.drawRoundedRect(ctx, bx, by, bs, bs, radius);
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.globalAlpha = ghostAlpha * 0.28;
        ctx.fill();

        // Top specular gleam on ghost
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.fillRect(bx + 2, by + 1, bs - 4, 1.5);

        ctx.restore();
        return;
      }

      // 1. Base vibrant neon block fill
      ctx.fillStyle = color;
      this.drawRoundedRect(ctx, bx, by, bs, bs, radius);
      ctx.fill();

      // 2. High-brightness specular top bevel gradient (much brighter & crisper)
      const topGrad = ctx.createLinearGradient(bx, by, bx + bs, by);
      topGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      topGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.82)');
      topGrad.addColorStop(1, 'rgba(255, 255, 255, 0.45)');
      ctx.fillStyle = topGrad;
      ctx.fillRect(bx + 1, by + 1, bs - 2, 2.5);

      // Left specular highlight gradient (brightened)
      const leftGrad = ctx.createLinearGradient(bx, by, bx, by + bs);
      leftGrad.addColorStop(0, 'rgba(255, 255, 255, 0.90)');
      leftGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0.40)');
      leftGrad.addColorStop(1, 'rgba(255, 255, 255, 0.12)');
      ctx.fillStyle = leftGrad;
      ctx.fillRect(bx + 1, by + 1, 2.2, bs - 2);

      // 3. Deep 3D contrast bevel on bottom & right
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(bx + 1, by + bs - 2.5, bs - 2, 2.5);
      ctx.fillRect(bx + bs - 2.5, by + 1, 2.5, bs - 2);

      // 4. Bright inner luminous core glow (increased brightness)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.fillRect(bx + bs * 0.22, by + bs * 0.22, bs * 0.56, bs * 0.56);

      // 5. Pure white diamond glint at top-left corner
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx + 2, by + 2, 2, 2);

      // 6. Extra electric white-neon outline if controlled active piece
      if (isActive) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.globalAlpha = 0.65 + 0.25 * Math.sin(this.animTime * 0.009);
        this.drawRoundedRect(ctx, bx, by, bs, bs, radius);
        ctx.stroke();
      }

      ctx.restore();
    }

    drawRoundedRect(ctx, x, y, w, h, r) {
      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
      } else {
        ctx.beginPath();
        ctx.rect(x, y, w, h);
      }
    }

    drawBoard() {
      const ctx = this.boardCtx;
      const w = this.boardWidth;
      const h = this.boardHeight;
      const s = this.cellPx;

      ctx.clearRect(0, 0, w, h);

      // 1. Ambient stardust motes floating in background
      for (const pt of this.ambientParticles) {
        ctx.save();
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = pt.alpha;
        ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
        ctx.restore();
      }

      // 2. Ambient energy scan wave
      ctx.save();
      const scanY = (this.animTime * 0.04) % (h + 40) - 20;
      const scanGrad = ctx.createLinearGradient(0, scanY - 15, 0, scanY + 15);
      scanGrad.addColorStop(0, 'rgba(0, 240, 255, 0)');
      scanGrad.addColorStop(0.5, 'rgba(0, 240, 255, 0.04)');
      scanGrad.addColorStop(1, 'rgba(0, 240, 255, 0)');
      ctx.fillStyle = scanGrad;
      ctx.fillRect(0, Math.max(0, scanY - 15), w, 30);
      ctx.restore();

      // 3. Futuristic subtle cyber grid lines with corner cross-pips
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.085)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= COLS; x++) {
        ctx.beginPath();
        ctx.moveTo(x * s, 0);
        ctx.lineTo(x * s, h);
        ctx.stroke();
      }
      for (let y = 0; y <= ROWS; y++) {
        ctx.beginPath();
        ctx.moveTo(0, y * s);
        ctx.lineTo(w, y * s);
        ctx.stroke();
      }

      // Precision cyber intersection pips
      ctx.fillStyle = 'rgba(0, 240, 255, 0.28)';
      for (let x = 1; x < COLS; x++) {
        for (let y = 1; y < ROWS; y++) {
          ctx.fillRect(x * s - 1, y * s - 1, 2, 2);
        }
      }
      ctx.restore();

      // 3b. Holographic Matrix Grid Dots (Themed from Screenshot 2)
      ctx.save();
      const dotBaseR = Math.max(1.3, s * 0.055);
      const timeSec = this.animTime * 0.0028;
      for (let y = 0; y < ROWS; y++) {
        const boardGridY = y + BUFFER;
        for (let x = 0; x < COLS; x++) {
          if (!this.grid[boardGridY][x]) {
            const cx = (x + 0.5) * s;
            const cy = (y + 0.5) * s;
            // Soft undulating cyan stardust wave
            const wave = Math.sin(timeSec + x * 0.45 + y * 0.35);
            const alpha = 0.22 + 0.09 * wave;
            ctx.fillStyle = `rgba(0, 240, 255, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(cx, cy, dotBaseR + 0.25 * wave, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();

      // 4. Hard drop laser beams
      for (let i = this.dropBeams.length - 1; i >= 0; i--) {
        const beam = this.dropBeams[i];
        ctx.save();
        ctx.globalAlpha = beam.alpha;
        const bGrad = ctx.createLinearGradient(0, beam.startY, 0, beam.endY);
        bGrad.addColorStop(0, 'rgba(255,255,255,0)');
        bGrad.addColorStop(0.3, beam.color);
        bGrad.addColorStop(1, '#ffffff');
        ctx.fillStyle = bGrad;
        ctx.fillRect(beam.x, beam.startY, beam.width, Math.max(2, beam.endY - beam.startY));
        ctx.restore();
      }

      // 5. Placed blocks
      for (let y = BUFFER; y < TOTAL_ROWS; y++) {
        const renderY = y - BUFFER;
        const isClearing = this.clearingLines.includes(y);

        for (let x = 0; x < COLS; x++) {
          const color = this.grid[y][x];
          if (color) {
            if (isClearing) {
              const alpha = Math.max(0, this.clearAnimTimer / this.CLEAR_ANIM_DURATION);
              const progress = 1 - alpha;
              ctx.save();
              ctx.fillStyle = '#ffffff';
              ctx.globalAlpha = 0.5 + 0.5 * Math.sin(alpha * Math.PI);
              ctx.fillRect(x * s, renderY * s, s, s);

              // Central laser scan beam expanding outward
              const beamW = w * progress;
              const beamGrad = ctx.createLinearGradient(w / 2 - beamW / 2, 0, w / 2 + beamW / 2, 0);
              beamGrad.addColorStop(0, 'rgba(0, 240, 255, 0)');
              beamGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.98)');
              beamGrad.addColorStop(1, 'rgba(0, 240, 255, 0)');
              ctx.fillStyle = beamGrad;
              ctx.fillRect(w / 2 - beamW / 2, renderY * s, beamW, s);
              ctx.restore();
            } else {
              this.drawBlock(ctx, x, renderY, color);
            }
          }
        }
      }

      // 6. Ghost piece with lively breathing alpha & landing indicator
      if (this.piece && this.clearingLines.length === 0) {
        let ghostY = this.piece.y;
        while (!this.collides(this.piece.matrix, this.piece.size, this.piece.x, ghostY + 1)) {
          ghostY++;
        }

        if (ghostY !== this.piece.y) {
          const ghostAlpha = 0.28 + 0.12 * Math.sin(this.animTime * 0.006);
          for (let r = 0; r < this.piece.size; r++) {
            for (let c = 0; c < this.piece.size; c++) {
              if (this.piece.matrix[r][c]) {
                const ry = ghostY + r - BUFFER;
                if (ry >= 0) {
                  this.drawBlock(ctx, this.piece.x + c, ry, this.piece.color, true, ghostAlpha);
                }
              }
            }
          }
        }
      }

      // 7. Active piece with rotation squash/stretch & lateral nudge physics
      if (this.piece && this.clearingLines.length === 0) {
        const p = this.piece;
        const pieceCenterX = (p.x + p.size / 2) * s;
        const pieceCenterY = (p.y - BUFFER + p.size / 2) * s;

        ctx.save();
        ctx.translate(pieceCenterX + this.moveNudge, pieceCenterY);
        const sx = 1 + this.rotSquash * 0.12;
        const sy = 1 - this.rotSquash * 0.12;
        ctx.scale(sx, sy);
        ctx.translate(-pieceCenterX, -pieceCenterY);

        for (let r = 0; r < p.size; r++) {
          for (let c = 0; c < p.size; c++) {
            if (p.matrix[r][c]) {
              const ry = p.y + r - BUFFER;
              if (ry >= 0) {
                this.drawBlock(ctx, p.x + c, ry, p.color, false, 0, true);
              }
            }
          }
        }
        ctx.restore();
      }

      // 8. Spark Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.alpha);
        ctx.fillStyle = pt.color;
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = 6;
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
        ctx.restore();
      }

      // 9. Modern On-Board HUD Badges (Combo Chain & Back-to-Back)
      if (this.combo > 0) {
        ctx.save();
        ctx.font = `900 12px 'Orbitron', monospace, sans-serif`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#ffd000';
        ctx.shadowColor = '#ffd000';
        ctx.shadowBlur = 10;
        ctx.fillText(`${this.combo + 1}x COMBO`, w - 10, 10);
        ctx.restore();
      }

      if (this.b2bActive) {
        ctx.save();
        ctx.font = `800 10px 'Orbitron', monospace, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#f59e0b';
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 8;
        ctx.fillText('B2B x1.5', 10, 10);
        ctx.restore();
      }

      // 10. Floating score popups
      for (let i = this.floatingScores.length - 1; i >= 0; i--) {
        const fs = this.floatingScores[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, fs.alpha);
        ctx.font = `800 ${Math.floor(13 * fs.scale)}px 'Orbitron', monospace, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = '#040812';
        ctx.lineWidth = 3.5;
        ctx.strokeText(fs.text, fs.x, fs.y);
        ctx.fillStyle = fs.color;
        ctx.shadowColor = fs.color;
        ctx.shadowBlur = 8;
        ctx.fillText(fs.text, fs.x, fs.y);
        ctx.restore();
      }
    }

    drawMiniPiece(ctx, type, width, height, opts = {}) {
      ctx.clearRect(0, 0, width, height);

      const isHold = opts.isHold || false;
      const shiftY = opts.shiftY || 0;
      const scaleMultiplier = opts.scale || 1.0;
      const alphaVal = opts.alpha !== undefined ? opts.alpha : 1.0;

      // Expanding energy ripple on hold activation
      if (isHold && this.holdFlash > 0.05) {
        ctx.save();
        const maxR = Math.max(width, height) * 0.65;
        const r = maxR * (1 - this.holdFlash);
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = this.holdFlash;
        ctx.beginPath();
        ctx.arc(width / 2, height / 2, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (!type) return;

      const data = TETROMINOES[type];
      const mat = data.matrix;
      const sz = data.size;

      let minR = sz, maxR = 0, minC = sz, maxC = 0;
      for (let r = 0; r < sz; r++) {
        for (let c = 0; c < sz; c++) {
          if (mat[r][c]) {
            if (r < minR) minR = r;
            if (r > maxR) maxR = r;
            if (c < minC) minC = c;
            if (c > maxC) maxC = c;
          }
        }
      }

      const pw = maxC - minC + 1;
      const ph = maxR - minR + 1;
      // Responsive padding ensuring piece fills preview box prominently, crisply, and legibly on mobile
      const padX = width < 48 ? 3 : (width < 68 ? 5 : 7);
      const padY = height < 38 ? 3 : (height < 58 ? 5 : 7);
      const cs = Math.min(
        Math.floor((width - padX * 2) / pw),
        Math.floor((height - padY * 2) / ph),
        26
      );

      const baseOffsetX = Math.floor((width - pw * cs) / 2) - minC * cs;
      const baseOffsetY = Math.floor((height - ph * cs) / 2) - minR * cs;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alphaVal));
      ctx.translate(width / 2, height / 2 + shiftY);
      ctx.scale(scaleMultiplier, scaleMultiplier);
      ctx.translate(-width / 2, -height / 2);

      for (let r = 0; r < sz; r++) {
        for (let c = 0; c < sz; c++) {
          if (mat[r][c]) {
            const bx = baseOffsetX + c * cs + 1.2;
            const by = baseOffsetY + r * cs + 1.2;
            const bs = Math.max(3, cs - 2.4);

            ctx.fillStyle = data.color;
            ctx.beginPath();
            if (ctx.roundRect) ctx.roundRect(bx, by, bs, bs, Math.min(3, Math.max(1, bs * 0.18)));
            else ctx.rect(bx, by, bs, bs);
            ctx.fill();

            // High-brightness specular top highlight (much brighter)
            const miniTop = ctx.createLinearGradient(bx, by, bx + bs, by);
            miniTop.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
            miniTop.addColorStop(0.4, 'rgba(255, 255, 255, 0.80)');
            miniTop.addColorStop(1, 'rgba(255, 255, 255, 0.40)');
            ctx.fillStyle = miniTop;
            ctx.fillRect(bx + 1, by + 1, bs - 2, Math.max(1.2, bs * 0.18));

            // Left specular edge
            ctx.fillStyle = 'rgba(255, 255, 255, 0.70)';
            ctx.fillRect(bx + 1, by + 1, Math.max(1, bs * 0.14), bs - 2);

            // Inner core glow (increased brightness)
            ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
            ctx.fillRect(bx + bs * 0.22, by + bs * 0.22, bs * 0.56, bs * 0.56);

            // Pure white sparkle dot at corner
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(bx + 1.2, by + 1.2, Math.max(1, bs * 0.12), Math.max(1, bs * 0.12));
          }
        }
      }
      ctx.restore();
    }

    drawPreviews() {
      // Calculate transition factor (1 -> 0)
      const t = this.nextTransitionTimer;
      const ease = 1 - Math.pow(t, 2); // 0 -> 1 smooth ease-out

      // Hold Piece (Flank)
      if (this.holdCanvas && this.holdCtx) {
        const holdW = parseInt(this.holdCanvas.style.width, 10) || this.holdCanvas.width;
        const holdH = parseInt(this.holdCanvas.style.height, 10) || this.holdCanvas.height;
        const holdPop = this.holdFlash > 0 ? (0.90 + 0.10 * (1 - this.holdFlash)) : 1.0;
        this.drawMiniPiece(this.holdCtx, this.holdPieceType, holdW, holdH, { isHold: true, scale: holdPop });
      }

      if (this.mobileHoldCanvas && this.mobileHoldCtx) {
        const mHoldW = parseInt(this.mobileHoldCanvas.style.width, 10) || 52;
        const mHoldH = parseInt(this.mobileHoldCanvas.style.height, 10) || 40;
        const holdPop = this.holdFlash > 0 ? (0.90 + 0.10 * (1 - this.holdFlash)) : 1.0;
        this.drawMiniPiece(this.mobileHoldCtx, this.holdPieceType, mHoldW, mHoldH, { isHold: true, scale: holdPop });
      }

      // Next pieces (Stacked in right flank)
      if (this.nextQueue.length >= 3) {
        const cv0 = this.nextCanvases[0];
        if (cv0) {
          const w0 = parseInt(cv0.style.width, 10) || cv0.width;
          const h0 = parseInt(cv0.style.height, 10) || cv0.height;
          const shiftY0 = (1 - ease) * 14;
          const scale0 = 0.92 + 0.08 * ease;
          const alpha0 = 0.65 + 0.35 * ease;
          this.drawMiniPiece(cv0.getContext('2d'), this.nextQueue[0], w0, h0, { shiftY: shiftY0, scale: scale0, alpha: alpha0 });
        }

        const cv1 = this.nextCanvases[1];
        if (cv1) {
          const w1 = parseInt(cv1.style.width, 10) || cv1.width;
          const h1 = parseInt(cv1.style.height, 10) || cv1.height;
          const shiftY1 = (1 - ease) * 10;
          const alpha1 = 0.75 + 0.25 * ease;
          this.drawMiniPiece(cv1.getContext('2d'), this.nextQueue[1], w1, h1, { shiftY: shiftY1, alpha: alpha1 });
        }

        const cv2 = this.nextCanvases[2];
        if (cv2) {
          const w2 = parseInt(cv2.style.width, 10) || cv2.width;
          const h2 = parseInt(cv2.style.height, 10) || cv2.height;
          const shiftY2 = (1 - ease) * 8;
          const scale2 = 0.85 + 0.15 * ease;
          const alpha2 = 0.35 + 0.65 * ease;
          this.drawMiniPiece(cv2.getContext('2d'), this.nextQueue[2], w2, h2, { shiftY: shiftY2, scale: scale2, alpha: alpha2 });
        }
      }

      if (this.mobileNextCanvas && this.mobileNextCtx && this.nextQueue.length > 0) {
        const mNextW = parseInt(this.mobileNextCanvas.style.width, 10) || 52;
        const mNextH = parseInt(this.mobileNextCanvas.style.height, 10) || 40;
        const mShiftY = (1 - ease) * 10;
        const mScale = 0.90 + 0.10 * ease;
        this.drawMiniPiece(this.mobileNextCtx, this.nextQueue[0], mNextW, mNextH, { shiftY: mShiftY, scale: mScale });
      }
    }

    renderScoreboard(val) {
      const scoreStr = val.toLocaleString();
      if (this.scoreEl && this.scoreEl.textContent !== scoreStr) {
        this.scoreEl.textContent = scoreStr;
        this.scoreEl.classList.remove('pulse');
        void this.scoreEl.offsetWidth;
        this.scoreEl.classList.add('pulse');
      }
      if (this.mScoreEl && this.mScoreEl.textContent !== scoreStr) {
        this.mScoreEl.textContent = scoreStr;
        this.mScoreEl.classList.remove('pulse');
        void this.mScoreEl.offsetWidth;
        this.mScoreEl.classList.add('pulse');
      }
    }

    updateHUD() {
      this.renderScoreboard(this.displayedScore);

      if (this.bestEl) this.bestEl.textContent = this.bestScore.toLocaleString();

      if (this.levelEl) this.levelEl.textContent = this.level.toString();
      if (this.mLevelEl) this.mLevelEl.textContent = this.level.toString();

      if (this.linesEl) this.linesEl.textContent = this.lines.toString();
      if (this.mLinesEl) this.mLinesEl.textContent = this.lines.toString();

      // Combo Chain HUD update
      if (this.comboGroup && this.comboValEl) {
        if (this.combo > 0) {
          this.comboGroup.style.display = 'block';
          this.comboValEl.textContent = `${this.combo + 1}x`;
        } else {
          this.comboGroup.style.display = 'none';
        }
      }

      // Back-to-Back Badge update
      if (this.b2bBadgeEl) {
        this.b2bBadgeEl.style.display = this.b2bActive ? 'block' : 'none';
      }

      // Mobile combo indicator
      if (this.mComboBadge && this.mComboVal) {
        if (this.combo > 0) {
          this.mComboBadge.style.display = 'inline';
          this.mComboVal.textContent = `${this.combo + 1}x`;
        } else {
          this.mComboBadge.style.display = 'none';
        }
      }
    }

    // ─── 4. INPUT CONTROLS ─────────────────────────────────────────────────
    bindInputs() {
      const unlock = () => {
        this.sound.resume();
        if (this.isPlaying && !this.isPaused && !this.sound.bgmPlaying) {
          this.sound.startBGM();
        }
      };
      window.addEventListener('click', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
      window.addEventListener('touchstart', unlock, { passive: true });

      // Buttons
      document.getElementById('btnStart').addEventListener('click', () => this.start());
      document.getElementById('btnResume').addEventListener('click', () => this.togglePause());
      document.getElementById('btnRestartP').addEventListener('click', () => this.start());
      document.getElementById('btnPlayAgain').addEventListener('click', () => this.start());
      document.getElementById('btnPause').addEventListener('click', () => this.togglePause());

      // Sound toggle
      const btnSound = document.getElementById('btnSound');
      const soundOn = document.getElementById('iconSoundOn');
      const soundOff = document.getElementById('iconSoundOff');
      btnSound.addEventListener('click', () => {
        const enabled = this.sound.toggle();
        soundOn.style.display = enabled ? 'block' : 'none';
        soundOff.style.display = enabled ? 'none' : 'block';
      });

      // Keyboard presence detection:
      // When ANY physical key is pressed, we know 100% that a keyboard is active
      window.addEventListener('keydown', () => {
        if (!document.body.classList.contains('has-keyboard')) {
          document.body.classList.add('has-keyboard');
          document.body.classList.remove('no-keyboard');
          this.resize();
        }
      }, { passive: true });

      // Controller manual toggle button
      const btnToggle = document.getElementById('btnToggleGamepad');
      if (btnToggle) {
        btnToggle.addEventListener('click', () => {
          if (document.body.classList.contains('has-keyboard')) {
            document.body.classList.remove('has-keyboard');
            document.body.classList.add('no-keyboard');
          } else {
            document.body.classList.remove('no-keyboard');
            document.body.classList.add('has-keyboard');
          }
          this.resize();
        });
      }

      // Keyboard Controls
      window.addEventListener('keydown', (e) => this.onKeyDown(e));
      window.addEventListener('keyup', (e) => this.onKeyUp(e));

      // Nintendo Mobile Controller Bindings
      this.bindDpadCross();
      this.bindTouchButton('btnActionA', () => this.rotate(1));
      this.bindTouchButton('btnActionB', () => this.rotate(-1));
      this.bindTouchButton('btnHardDrop', () => this.hardDrop());
      this.bindTouchButton('btnSelectHold', () => this.hold());
      this.bindTouchButton('btnStartPause', () => this.togglePause());

      // Direct tap on HOLD flank box
      const flankHoldEl = document.querySelector('.flank-hold');
      if (flankHoldEl) {
        flankHoldEl.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.hold();
        });
      }

      // Touch Gestures on the Board
      this.bindBoardGestures();
    }

    vibrate(ms = 10) {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(ms); } catch (e) {}
      }
    }

    bindDpadCross() {
      const cross = document.getElementById('dpadCross');
      if (!cross) return;

      // Note: dpadUp action is intentionally empty (UP DOES NOTHING per user requirement)
      const buttons = {
        dpadLeft: { action: () => this.moveLeft(), key: 'left' },
        dpadRight: { action: () => this.moveRight(), key: 'right' },
        dpadDown: { action: () => this.softDrop(), key: 'down' },
        dpadUp: { action: () => {}, key: null }
      };

      let currentActiveId = null;

      const updateTouch = (clientX, clientY) => {
        const rect = cross.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = clientX - cx;
        const dy = clientY - cy;
        const dist = Math.hypot(dx, dy);

        let newId = null;
        // Central dead zone: 16% of cross width
        const deadZone = rect.width * 0.16;
        // Generous outer boundary: 75% of cross width for forgiving thumb rolls
        const maxRadius = rect.width * 0.75;

        if (dist >= deadZone && dist <= maxRadius) {
          const angle = Math.atan2(dy, dx); // 0 = right, PI/2 = down, -PI/2 = up, PI/-PI = left
          
          if (angle > Math.PI * 0.25 && angle < Math.PI * 0.75) {
            newId = 'dpadDown';
          } else if (Math.abs(angle) > Math.PI * 0.75) {
            newId = 'dpadLeft';
          } else if (Math.abs(angle) < Math.PI * 0.25) {
            newId = 'dpadRight';
          } else {
            newId = 'dpadUp';
          }
        }

        if (newId !== currentActiveId) {
          // Deactivate previous direction
          if (currentActiveId && buttons[currentActiveId]) {
            const oldKey = buttons[currentActiveId].key;
            if (oldKey) this.activeKeys.delete(oldKey);
            const oldBtn = document.getElementById(currentActiveId);
            if (oldBtn) oldBtn.classList.remove('pressed');
          }

          // Activate new direction
          currentActiveId = newId;
          if (newId && buttons[newId]) {
            if (newId !== 'dpadUp') {
              this.vibrate(10);
              this.sound.resume();
            }
            buttons[newId].action();
            const key = buttons[newId].key;
            if (key) {
              this.activeKeys.set(key, { elapsed: 0, repeatElapsed: 0 });
            }
            const activeBtn = document.getElementById(newId);
            if (activeBtn) activeBtn.classList.add('pressed');
          }
        }
      };

      cross.addEventListener('touchstart', (e) => {
        e.preventDefault();
        const t = e.touches[0];
        updateTouch(t.clientX, t.clientY);
      }, { passive: false });

      cross.addEventListener('touchmove', (e) => {
        e.preventDefault();
        const t = e.touches[0];
        updateTouch(t.clientX, t.clientY);
      }, { passive: false });

      const stopTouch = (e) => {
        e.preventDefault();
        if (currentActiveId && buttons[currentActiveId]) {
          const oldKey = buttons[currentActiveId].key;
          if (oldKey) this.activeKeys.delete(oldKey);
          const oldBtn = document.getElementById(currentActiveId);
          if (oldBtn) oldBtn.classList.remove('pressed');
        }
        currentActiveId = null;
      };

      cross.addEventListener('touchend', stopTouch, { passive: false });
      cross.addEventListener('touchcancel', stopTouch, { passive: false });

      // Click fallback for desktop mouse testing
      Object.keys(buttons).forEach(id => {
        const btn = document.getElementById(id);
        if (btn) {
          btn.addEventListener('click', (e) => {
            e.preventDefault();
            if (id !== 'dpadUp') {
              this.vibrate(10);
              this.sound.resume();
              buttons[id].action();
            }
          });
        }
      });
    }

    bindTouchButton(btnId, action, repeatKey = null) {
      const btn = document.getElementById(btnId);
      if (!btn) return;

      btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        const vibDuration = btnId === 'btnHardDrop' ? 20 : 12;
        this.vibrate(vibDuration);
        this.sound.resume();
        btn.classList.add('pressed');
        action();
        if (repeatKey) {
          this.activeKeys.set(repeatKey, { elapsed: 0, repeatElapsed: 0 });
        }
      }, { passive: false });

      const stop = (e) => {
        e.preventDefault();
        btn.classList.remove('pressed');
        if (repeatKey) {
          this.activeKeys.delete(repeatKey);
        }
      };
      btn.addEventListener('touchend', stop, { passive: false });
      btn.addEventListener('touchcancel', stop, { passive: false });

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const vibDuration = btnId === 'btnHardDrop' ? 20 : 12;
        this.vibrate(vibDuration);
        this.sound.resume();
        action();
      });
    }

    bindBoardGestures() {
      let touchStartX = 0;
      let touchStartY = 0;
      let touchStartTime = 0;
      let lastMoveX = 0;

      const canvas = this.boardCanvas;
      if (!canvas) return;

      canvas.addEventListener('touchstart', (e) => {
        if (!this.isPlaying || this.isPaused) return;
        const touch = e.touches[0];
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
        lastMoveX = touch.clientX;
        touchStartTime = performance.now();
        this.sound.resume();
      }, { passive: true });

      canvas.addEventListener('touchmove', (e) => {
        if (!this.isPlaying || this.isPaused) return;
        const touch = e.touches[0];
        const dx = touch.clientX - lastMoveX;
        const dy = touch.clientY - touchStartY;

        const threshold = this.cellPx * 0.8;
        if (Math.abs(dx) >= threshold) {
          if (dx > 0) this.moveRight();
          else this.moveLeft();
          lastMoveX = touch.clientX;
        }

        if (dy > threshold * 1.5) {
          this.softDrop();
          touchStartY = touch.clientY;
        }
      }, { passive: true });

      canvas.addEventListener('touchend', (e) => {
        if (!this.isPlaying || this.isPaused) return;
        const elapsed = performance.now() - touchStartTime;
        const touch = e.changedTouches[0];
        const totalDx = Math.abs(touch.clientX - touchStartX);
        const totalDy = touch.clientY - touchStartY;

        if (elapsed < 250 && totalDx < 15 && Math.abs(totalDy) < 15) {
          this.rotate(1);
        } else if (elapsed < 300 && totalDy > 60 && totalDx < 35) {
          this.hardDrop();
        }
      }, { passive: true });
    }

    onKeyDown(e) {
      this.sound.resume();
      const code = e.code;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }

      if (!this.isPlaying || this.isGameOver) {
        if (code === 'Space' || code === 'Enter') {
          this.start();
          return;
        }
      }

      if (code === 'KeyP' || code === 'Escape') {
        this.togglePause();
        return;
      }

      if (code === 'KeyR') {
        this.start();
        return;
      }

      if (!this.isPlaying || this.isPaused) return;

      switch (code) {
        case 'ArrowLeft':
        case 'KeyA':
          if (!this.activeKeys.has('left')) {
            this.moveLeft();
            this.activeKeys.set('left', { elapsed: 0, repeatElapsed: 0 });
          }
          break;

        case 'ArrowRight':
        case 'KeyD':
          if (!this.activeKeys.has('right')) {
            this.moveRight();
            this.activeKeys.set('right', { elapsed: 0, repeatElapsed: 0 });
          }
          break;

        case 'ArrowDown':
        case 'KeyS':
          if (!this.activeKeys.has('down')) {
            this.softDrop();
            this.activeKeys.set('down', { elapsed: 0, repeatElapsed: 0 });
          }
          break;

        case 'ArrowUp':
        case 'KeyW':
        case 'KeyX':
          this.rotate(1);
          break;

        case 'KeyZ':
        case 'ControlLeft':
        case 'ControlRight':
          this.rotate(-1);
          break;

        case 'Space':
          this.hardDrop();
          break;

        case 'KeyC':
        case 'ShiftLeft':
        case 'ShiftRight':
          this.hold();
          break;
      }
    }

    onKeyUp(e) {
      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          this.activeKeys.delete('left');
          break;
        case 'ArrowRight':
        case 'KeyD':
          this.activeKeys.delete('right');
          break;
        case 'ArrowDown':
        case 'KeyS':
          this.activeKeys.delete('down');
          break;
      }
    }
  }

  // ── 4. BACKGROUND SCI-FI AMBIENT ANIMATION ──────────────────────────────
  class BackgroundAnimation {
    constructor() {
      this.canvas = document.getElementById('bgCanvas');
      if (!this.canvas) return;
      this.ctx = this.canvas.getContext('2d');
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      this.running = false;
      this.animId = null;

      // Stars configuration
      this.stars = [];
      this.numStars = 65;

      // Holographic wireframe tetrominoes
      this.holograms = [];
      this.shapes = [
        { matrix: [[1,1,1,1]], color: '#00f0ff' }, // I
        { matrix: [[1,1],[1,1]], color: '#ffd000' }, // O
        { matrix: [[0,1,0],[1,1,1]], color: '#d946ef' }, // T
        { matrix: [[0,1,1],[1,1,0]], color: '#10b981' }, // S
        { matrix: [[1,1,0],[0,1,1]], color: '#f43f5e' }, // Z
        { matrix: [[1,0,0],[1,1,1]], color: '#3b82f6' }  // J
      ];

      this.init();
    }

    init() {
      this.resize();
      window.addEventListener('resize', () => this.resize(), { passive: true });

      // Generate stars
      this.stars = [];
      for (let i = 0; i < this.numStars; i++) {
        this.stars.push({
          x: Math.random() * (this.width || 800),
          y: Math.random() * (this.height || 600),
          size: 0.8 + Math.random() * 1.6,
          baseAlpha: 0.25 + Math.random() * 0.50,
          twinkleSpeed: 0.0015 + Math.random() * 0.003,
          phase: Math.random() * Math.PI * 2,
          speedY: 0.12 + Math.random() * 0.28,
          speedX: (Math.random() - 0.5) * 0.08
        });
      }

      // Generate floating holograms
      this.holograms = [];
      const numHolo = 6;
      for (let i = 0; i < numHolo; i++) {
        const shapeDef = this.shapes[i % this.shapes.length];
        this.holograms.push({
          x: Math.random() * (this.width || 800),
          y: Math.random() * (this.height || 600),
          vx: (Math.random() - 0.5) * 0.25,
          vy: -0.15 - Math.random() * 0.25,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.004,
          cellSize: 15 + Math.random() * 10,
          color: shapeDef.color,
          matrix: shapeDef.matrix,
          alpha: 0.07 + Math.random() * 0.05
        });
      }

      // Generate distant cyberpunk skyline buildings across horizon
      this.skylineBuildings = [];
      const numBldgs = 24;
      for (let i = 0; i < numBldgs; i++) {
        const bw = 24 + Math.random() * 38;
        const bh = 22 + Math.random() * 65;
        const hasSpire = Math.random() > 0.45;
        const spireH = hasSpire ? (8 + Math.random() * 22) : 0;
        const beaconType = Math.random() > 0.5 ? 'cyan' : 'red';
        this.skylineBuildings.push({
          xNorm: i / numBldgs + (Math.random() - 0.5) * 0.02,
          w: bw,
          h: bh,
          hasSpire,
          spireH,
          beaconType,
          seed: Math.random()
        });
      }

      // Visibility handling to conserve CPU / battery
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.stop();
        } else {
          this.start();
        }
      });

      this.start();
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    start() {
      if (this.running) return;
      this.running = true;
      const loop = (time) => {
        if (!this.running) return;
        this.render(time);
        this.animId = requestAnimationFrame(loop);
      };
      this.animId = requestAnimationFrame(loop);
    }

    stop() {
      this.running = false;
      if (this.animId) {
        cancelAnimationFrame(this.animId);
        this.animId = null;
      }
    }

    render(time) {
      const w = this.width;
      const h = this.height;
      const ctx = this.ctx;
      if (!ctx || w === 0 || h === 0) return;

      ctx.clearRect(0, 0, w, h);

      // 1. Soft Ambient Glowing Nebulae
      const t = time * 0.0006;
      // Nebula 1: Cyber Cyan glow (top-left drifting)
      const n1x = w * 0.22 + Math.sin(t) * 50;
      const n1y = h * 0.28 + Math.cos(t * 0.8) * 40;
      const grad1 = ctx.createRadialGradient(n1x, n1y, 20, n1x, n1y, w * 0.42);
      grad1.addColorStop(0, 'rgba(0, 240, 255, 0.06)');
      grad1.addColorStop(0.5, 'rgba(0, 240, 255, 0.02)');
      grad1.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad1;
      ctx.fillRect(0, 0, w, h);

      // Nebula 2: Deep Violet / Magenta glow (bottom-right drifting)
      const n2x = w * 0.78 + Math.cos(t * 0.7) * 55;
      const n2y = h * 0.72 + Math.sin(t * 0.9) * 45;
      const grad2 = ctx.createRadialGradient(n2x, n2y, 20, n2x, n2y, w * 0.45);
      grad2.addColorStop(0, 'rgba(217, 70, 239, 0.055)');
      grad2.addColorStop(0.5, 'rgba(147, 51, 234, 0.02)');
      grad2.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad2;
      ctx.fillRect(0, 0, w, h);

      // 1b. Distant Cyberpunk Megacity Horizon Silhouette & Synthwave Aura
      const horizonY = h * 0.52;
      ctx.save();
      const hSunGrad = ctx.createRadialGradient(w * 0.5, horizonY, 10, w * 0.5, horizonY, w * 0.45);
      hSunGrad.addColorStop(0, 'rgba(0, 240, 255, 0.10)');
      hSunGrad.addColorStop(0.35, 'rgba(217, 70, 239, 0.06)');
      hSunGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = hSunGrad;
      ctx.fillRect(0, Math.max(0, horizonY - 100), w, 100);

      // Render skyline towers along horizon
      if (this.skylineBuildings) {
        for (const b of this.skylineBuildings) {
          const bx = b.xNorm * w;
          const by = horizonY - b.h;
          // Dark building silhouette
          ctx.fillStyle = 'rgba(5, 10, 22, 0.85)';
          ctx.fillRect(bx, by, b.w, b.h);
          // Neon roof cap
          ctx.fillStyle = 'rgba(0, 240, 255, 0.35)';
          ctx.fillRect(bx, by, b.w, 1.2);

          // Antenna spire & blinking beacon
          if (b.hasSpire) {
            ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(bx + b.w / 2, by);
            ctx.lineTo(bx + b.w / 2, by - b.spireH);
            ctx.stroke();

            const bAlpha = 0.4 + 0.6 * Math.sin(time * 0.004 + b.seed * 10);
            ctx.fillStyle = b.beaconType === 'cyan' ? `rgba(0, 240, 255, ${bAlpha})` : `rgba(244, 63, 94, ${bAlpha})`;
            ctx.beginPath();
            ctx.arc(bx + b.w / 2, by - b.spireH, 1.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();

      // 2. Perspective Cyberspace Horizon Grid
      const gridHeight = h - horizonY;
      const numLines = 14;
      const progress = (time * 0.00035) % 1;

      // Draw perspective vanishing rays
      ctx.save();
      ctx.lineWidth = 1;
      const numRays = 18;
      const centerX = w * 0.5;
      for (let i = -numRays; i <= numRays; i++) {
        const bottomX = centerX + (i * w * 0.08);
        const rayAlpha = Math.max(0, 0.07 - (Math.abs(i) / numRays) * 0.05);
        ctx.strokeStyle = `rgba(0, 240, 255, ${rayAlpha})`;
        ctx.beginPath();
        ctx.moveTo(centerX + (i * 1.5), horizonY);
        ctx.lineTo(bottomX, h);
        ctx.stroke();
      }

      // Draw moving horizontal depth lines
      for (let i = 0; i < numLines; i++) {
        const norm = (i + progress) / numLines;
        // Exponential depth mapping for true perspective
        const lineY = horizonY + Math.pow(norm, 2.6) * gridHeight;
        if (lineY >= horizonY && lineY <= h) {
          const depthAlpha = Math.pow(norm, 1.8) * 0.12;
          ctx.strokeStyle = `rgba(0, 240, 255, ${depthAlpha})`;
          ctx.beginPath();
          ctx.moveTo(0, lineY);
          ctx.lineTo(w, lineY);
          ctx.stroke();
        }
      }
      ctx.restore();

      // 3. Twinkling Deep Space Starfield
      ctx.save();
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        // Move star
        s.y += s.speedY;
        s.x += s.speedX;
        if (s.y > h + 10) {
          s.y = -10;
          s.x = Math.random() * w;
        }
        if (s.x < -10) s.x = w + 10;
        if (s.x > w + 10) s.x = -10;

        // Calculate twinkle
        const alpha = Math.max(0.1, Math.min(1.0, s.baseAlpha + Math.sin(time * s.twinkleSpeed + s.phase) * 0.35));
        ctx.fillStyle = `rgba(220, 240, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();

        // Extra twinkle cross sparkle for larger stars
        if (s.size > 1.8 && alpha > 0.65) {
          ctx.strokeStyle = `rgba(0, 240, 255, ${alpha * 0.5})`;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(s.x - 3, s.y);
          ctx.lineTo(s.x + 3, s.y);
          ctx.moveTo(s.x, s.y - 3);
          ctx.lineTo(s.x, s.y + 3);
          ctx.stroke();
        }
      }
      ctx.restore();

      // 4. Floating Holographic Wireframe Tetrominoes
      ctx.save();
      for (let i = 0; i < this.holograms.length; i++) {
        const holo = this.holograms[i];
        holo.x += holo.vx;
        holo.y += holo.vy;
        holo.rot += holo.rotSpeed;

        // Wrap around screen boundaries with margin
        const margin = 100;
        if (holo.y < -margin) {
          holo.y = h + margin;
          holo.x = Math.random() * w;
        } else if (holo.y > h + margin) {
          holo.y = -margin;
          holo.x = Math.random() * w;
        }
        if (holo.x < -margin) holo.x = w + margin;
        if (holo.x > w + margin) holo.x = -margin;

        // Draw wireframe tetromino matrix
        ctx.save();
        ctx.translate(holo.x, holo.y);
        ctx.rotate(holo.rot);
        ctx.strokeStyle = holo.color;
        ctx.shadowColor = holo.color;
        ctx.shadowBlur = 8;
        ctx.globalAlpha = holo.alpha;
        ctx.lineWidth = 1.2;

        const rows = holo.matrix.length;
        const cols = holo.matrix[0].length;
        const totalW = cols * holo.cellSize;
        const totalH = rows * holo.cellSize;
        const startX = -totalW / 2;
        const startY = -totalH / 2;

        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (holo.matrix[r][c]) {
              const bx = startX + c * holo.cellSize;
              const by = startY + r * holo.cellSize;
              ctx.strokeRect(bx + 1, by + 1, holo.cellSize - 2, holo.cellSize - 2);
            }
          }
        }
        ctx.restore();
      }
      ctx.restore();
    }
  }

  // ── 5. INITIALIZE ON DOM READY ───────────────────────────────────────────
  window.addEventListener('DOMContentLoaded', () => {
    new BackgroundAnimation();
    new TetrisGame();
  });
})();
