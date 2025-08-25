// ==== Game Constants ====
const COLS = 10;
const ROWS = 20;
const BLOCK = 36; // canvas base size (scaled by CSS)
const SPEEDS = [
  1000, 900, 800, 700, 600, 500, 420, 360, 300, 260, 230, 200, 170, 150, 130,
  110, 100, 90, 80, 70,
]; // ms per row at each level

const SHAPES = {
  I: [[1, 1, 1, 1]],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [1, 1, 1],
    [0, 1, 0],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
  ],
};

const COLORS = {
  I: "#67e8f9",
  O: "#fde047",
  T: "#c084fc",
  S: "#34d399",
  Z: "#fca5a5",
  J: "#93c5fd",
  L: "#fbbf24",
};

const SCORE_PER = [40, 100, 300, 1200]; // 1,2,3,4 lines * (level)

// ==== Helpers ====
const $ = (sel) => document.querySelector(sel);
const nextEl = $("#next");
const holdEl = $("#hold");

function clone(m) {
  return m.map((r) => r.slice());
}
function rotateCW(m) {
  const h = m.length,
    w = m[0].length;
  const r = Array.from({ length: w }, () => Array(h).fill(0));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) r[x][h - 1 - y] = m[y][x];
  return r;
}

function drawMini(el, type) {
  el.innerHTML = "";
  const grid = document.createElement("div");
  grid.className = "mini";
  // background cells
  for (let i = 0; i < 16; i++) grid.appendChild(document.createElement("div"));
  el.replaceChildren(grid);
  if (!type) return;
  // draw blocks using CSS grid overlay
  const shape = SHAPES[type];
  // center within 4x4
  const offY = Math.floor((4 - shape.length) / 2);
  const offX = Math.floor((4 - shape[0].length) / 2);
  shape.forEach((row, y) =>
    row.forEach((v, x) => {
      if (!v) return;
      const cell = document.createElement("div");
      cell.style.background = COLORS[type];
      cell.style.borderRadius = "4px";
      cell.style.boxShadow = "inset 0 0 0 2px rgba(255,255,255,.18)";
      cell.style.gridColumn = offX + x + 1;
      cell.style.gridRow = offY + y + 1;
      grid.appendChild(cell);
    })
  );
}

// ==== Game State ====
const canvas = $("#game");
const ctx = canvas.getContext("2d");
const W = COLS,
  H = ROWS; // logical grid size
const CELL = canvas.width / COLS;

let grid,
  current,
  queue,
  hold,
  usedHold,
  running = false,
  dropTimer = 0,
  lastTime = 0,
  level = 1,
  score = 0,
  lines = 0;

function emptyGrid() {
  return Array.from({ length: H }, () => Array(COLS).fill(null));
}

function newPiece(type) {
  const shape = clone(SHAPES[type]);
  return { type, shape, x: Math.floor((COLS - shape[0].length) / 2), y: -2 };
}

function* bag7() {
  while (true) {
    const types = Object.keys(SHAPES);
    for (let i = types.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [types[i], types[j]] = [types[j], types[i]];
    }
    for (const t of types) yield t;
  }
}
const bag = bag7();

function refillQueue() {
  while (queue.length < 5) queue.push(bag.next().value);
  drawMini(nextEl, queue[0]);
}

function spawn() {
  usedHold = false;
  const t = queue.shift();
  current = newPiece(t);
  if (collide(current, grid, current.x, current.y)) {
    gameOver();
  }
  refillQueue();
}

function reset() {
  grid = emptyGrid();
  queue = [];
  hold = null;
  usedHold = false;
  score = 0;
  lines = 0;
  level = 1;
  updateHUD();
  refillQueue();
  spawn();
  running = true;
  dropTimer = 0;
  lastTime = performance.now();
  $("#startOverlay").style.display = "none";
  $("#gameOverOverlay").style.display = "none";
}

function levelSpeed() {
  const idx = Math.max(0, Math.min(SPEEDS.length - 1, level - 1));
  return SPEEDS[idx];
}

function updateHUD() {
  $("#score").textContent = score;
  $("#level").textContent = level;
  $("#lines").textContent = lines;
  $("#speed").textContent = `${(1000 / levelSpeed()).toFixed(1)}x`;
  drawMini(holdEl, hold);
  drawMini(nextEl, queue?.[0]);
}

function collide(piece, g, nx, ny) {
  const { shape } = piece;
  for (let y = 0; y < shape.length; y++) {
    for (let x = 0; x < shape[y].length; x++) {
      if (!shape[y][x]) continue;
      const px = nx + x;
      const py = ny + y;
      if (py < 0) continue; // allow spawn above
      if (px < 0 || px >= COLS || py >= ROWS) return true;
      if (g[py][px]) return true;
    }
  }
  return false;
}

function merge(piece) {
  const { shape, x, y, type } = piece;
  for (let j = 0; j < shape.length; j++) {
    for (let i = 0; i < shape[j].length; i++) {
      if (!shape[j][i]) continue;
      const py = y + j;
      const px = x + i;
      if (py >= 0) grid[py][px] = type;
    }
  }
}

function clearLines() {
  let cleared = 0;
  outer: for (let y = ROWS - 1; y >= 0; ) {
    if (grid[y].every(Boolean)) {
      grid.splice(y, 1);
      grid.unshift(Array(COLS).fill(null));
      cleared++;
      continue outer;
    }
    y--;
  }
  if (cleared) {
    lines += cleared;
    const pts = SCORE_PER[cleared - 1] * level;
    score += pts;
    if (Math.floor(lines / 10) + 1 > level) level = Math.floor(lines / 10) + 1;
    updateHUD();
  }
}

function hardDrop() {
  let dy = 0;
  while (!collide(current, grid, current.x, current.y + dy + 1)) dy++;
  current.y += dy;
  lockPiece();
}

function softDrop() {
  if (!collide(current, grid, current.x, current.y + 1)) {
    current.y++;
    score++;
    updateHUD();
  } else lockPiece();
}

function lockPiece() {
  merge(current);
  clearLines();
  spawn();
}

function move(dx) {
  const nx = current.x + dx;
  if (!collide(current, grid, nx, current.y)) current.x = nx;
}

const KICKS = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
  { x: 2, y: 0 },
  { x: -2, y: 0 },
];

function rotate() {
  const rotated = rotateCW(current.shape);
  for (const k of KICKS) {
    const nx = current.x + k.x;
    const ny = current.y + k.y;
    const test = { ...current, shape: rotated };
    if (!collide(test, grid, nx, ny)) {
      current.shape = rotated;
      current.x = nx;
      current.y = ny;
      return;
    }
  }
}

function doHold() {
  if (usedHold) return;
  if (!hold) {
    hold = current.type;
    spawn();
  } else {
    const t = hold;
    hold = current.type;
    current = newPiece(t);
  }
  usedHold = true;
  updateHUD();
}

// ==== Rendering ====
function drawCell(x, y, type) {
  const px = x * CELL,
    py = y * CELL;
  ctx.fillStyle = COLORS[type];
  ctx.fillRect(px, py, CELL, CELL);
  ctx.fillStyle = "rgba(255,255,255,.18)";
  ctx.fillRect(px, py, CELL, 2);
  ctx.fillRect(px, py, 2, CELL);
  ctx.fillStyle = "rgba(0,0,0,.22)";
  ctx.fillRect(px, py + CELL - 2, CELL, 2);
  ctx.fillRect(px + CELL - 2, py, 2, CELL);
}

function drawGrid() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  // background grid
  ctx.globalAlpha = 0.15;
  ctx.fillStyle = "#6b7280";
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) ctx.fillRect(x * CELL, y * CELL, 1, 1);
  ctx.globalAlpha = 1;
  // placed
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const t = grid[y][x];
      if (t) drawCell(x, y, t);
    }
  }
  // current
  if (current) {
    const { shape, x, y, type } = current;
    for (let j = 0; j < shape.length; j++) {
      for (let i = 0; i < shape[j].length; i++) {
        if (!shape[j][i]) continue;
        const py = y + j;
        const px = x + i;
        if (py >= 0) drawCell(px, py, type);
      }
    }
  }
  // ghost
  if (current) {
    let dy = 0;
    while (!collide(current, grid, current.x, current.y + dy + 1)) dy++;
    ctx.globalAlpha = 0.25;
    const { shape, x, y, type } = current;
    for (let j = 0; j < shape.length; j++)
      for (let i = 0; i < shape[j].length; i++)
        if (shape[j][i]) {
          const py = y + dy + j;
          const px = x + i;
          if (py >= 0) drawCell(px, py, type);
        }
    ctx.globalAlpha = 1;
  }
}

// ==== Game Loop ====
function tick(dt) {
  if (!running) return;
  dropTimer += dt;
  const step = levelSpeed();
  if (dropTimer >= step) {
    dropTimer = 0;
    softDrop();
  }
  drawGrid();
}

function frame(t) {
  const dt = t - lastTime;
  lastTime = t;
  tick(dt);
  requestAnimationFrame(frame);
}

// ==== Input ====
const keys = new Set();
const repeats = { left: 0, right: 0, down: 0 };

function onKey(e, down) {
  const k = e.code;
  if (["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", "Space"].includes(k))
    e.preventDefault();
  if (!running && (k === "Space" || k === "Enter")) {
    reset();
    return;
  }
  if (k === "KeyP") {
    togglePause();
    return;
  }
  if (k === "KeyR") {
    reset();
    return;
  }
  if (!running) return;
  if (down) {
    if (k === "ArrowLeft") {
      move(-1);
      repeats.left = 0;
      keys.add("left");
    } else if (k === "ArrowRight") {
      move(1);
      repeats.right = 0;
      keys.add("right");
    } else if (k === "ArrowDown") {
      softDrop();
      keys.add("down");
    } else if (k === "ArrowUp") rotate();
    else if (k === "Space") hardDrop();
    else if (k === "KeyC") doHold();
  } else {
    if (k === "ArrowLeft") keys.delete("left");
    if (k === "ArrowRight") keys.delete("right");
    if (k === "ArrowDown") keys.delete("down");
  }
}

function stepHeld(dt) {
  const DAS = 170,
    ARR = 35,
    SDF = 0; // ms
  repeats.left += dt;
  repeats.right += dt;
  repeats.down += dt;
  if (keys.has("left")) {
    if (repeats.left > DAS) {
      move(-1);
      repeats.left -= ARR;
    }
  }
  if (keys.has("right")) {
    if (repeats.right > DAS) {
      move(1);
      repeats.right -= ARR;
    }
  }
  if (keys.has("down")) {
    if (repeats.down > SDF) {
      softDrop();
      repeats.down = 0;
    }
  }
}

// integrate held-step into loop
(function heldLoop() {
  let last = performance.now();
  function loop(t) {
    const dt = t - last;
    last = t;
    if (running) stepHeld(dt);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();

// ==== UI Hooks ====
function togglePause() {
  running = !running;
  $("#pauseBtn").textContent = running ? "Pause (P)" : "Resume (P)";
  $("#startOverlay").style.display = running ? "none" : "grid";
  if (!running) $("#startOverlay").querySelector("h2").textContent = "Paused";
  else $("#startOverlay").querySelector("h2").textContent = "Ready to Stack?";
}

function gameOver() {
  running = false;
  $("#gameOverOverlay").style.display = "grid";
  $("#finalScore").textContent = score;
}

// Buttons
$("#startBtn").addEventListener("click", reset);
$("#againBtn").addEventListener("click", reset);
$("#pauseBtn").addEventListener("click", togglePause);
$("#resetBtn").addEventListener("click", reset);

// Touch controls
$("#btnLeft").addEventListener("click", () => running && move(-1));
$("#btnRight").addEventListener("click", () => running && move(1));
$("#btnRotate").addEventListener("click", () => running && rotate());
$("#btnDown").addEventListener("click", () => running && softDrop());
$("#btnDrop").addEventListener("click", () => running && hardDrop());
$("#btnHold").addEventListener("click", () => running && doHold());
$("#btnPause").addEventListener("click", togglePause);

// Keyboard
window.addEventListener("keydown", (e) => onKey(e, true));
window.addEventListener("keyup", (e) => onKey(e, false));

// Bootstrap
function bootstrap() {
  grid = emptyGrid();
  queue = [];
  hold = null;
  updateHUD();
  drawGrid();
  lastTime = performance.now();
  requestAnimationFrame(frame);
}
bootstrap();
