/**
 * app.js
 * Pengendali antarmuka Dual Synchronous Grids (A* vs BFS), animasi gelombang
 * eksplorasi & pergerakan AGV, drag-to-draw dinding, telemetri g/h/f dari skorNode,
 * validasi input, dan 5 skenario pengujian.
 */

const GRID_SIZE = 12;

// State grid & posisi utama
let walls = buatGridKosong();
let startPos = { r: 1, c: 1 };
let goalPos = { r: 10, c: 10 };
let currentInteractionMode = "wall"; // "wall" | "start" | "goal"
let simulationSpeedMs = 25;

// State animasi & pembatalan
let isSimulating = false;
let animToken = 0;
let simTimeouts = [];

// State drag-to-draw dinding
let isDraggingWall = false;
let dragWallValue = 1;

// Posisi dan arah AGV pada masing-masing grid
let agvAstarPos = { r: 1, c: 1 };
let agvBfsPos = { r: 1, c: 1 };
let agvAstarHeading = 90;
let agvBfsHeading = 90;

// Hasil terakhir A* dan BFS
let simResults = {
  astar: null,
  bfs: null
};

// Konfigurasi 5 Skenario Uji Standar
const PRESET_SCENARIOS = {
  open_aisles: {
    start: { r: 1, c: 1 },
    goal: { r: 10, c: 10 },
    walls: []
  },
  u_turn_rack: {
    start: { r: 5, c: 1 },
    goal: { r: 5, c: 10 },
    walls: [
      [2, 3], [2, 4], [2, 5],
      [3, 5], [4, 5], [5, 5], [6, 5], [7, 5], [8, 5],
      [9, 3], [9, 4], [9, 5]
    ]
  },
  complex_maze: {
    start: { r: 1, c: 1 },
    goal: { r: 10, c: 10 },
    walls: [
      [2, 3], [3, 3], [4, 3], [6, 3], [7, 3], [8, 3], [9, 3],
      [1, 6], [2, 6], [3, 6], [4, 6], [7, 6], [8, 6], [9, 6], [10, 6],
      [2, 8], [3, 8], [4, 8], [5, 8], [6, 8], [7, 8],
      [3, 1], [3, 2], [7, 9], [7, 10], [9, 1], [9, 2]
    ]
  },
  dead_end: {
    start: { r: 1, c: 1 },
    goal: { r: 10, c: 10 },
    walls: [
      [0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
      [6, 6], [7, 6], [8, 6], [9, 6], [10, 6], [11, 6]
    ]
  },
  empty_validation: {
    start: null,
    goal: null,
    walls: []
  }
};

/**
 * Membuat matriks 12x12 berisi 0 (lantai kosong).
 */
function buatGridKosong() {
  return Array.from({ length: GRID_SIZE }, function () {
    return Array(GRID_SIZE).fill(0);
  });
}

/**
 * Membatalkan seluruh timer animasi yang sedang berjalan.
 */
function clearAllSimTimeouts() {
  animToken++;
  for (let i = 0; i < simTimeouts.length; i++) {
    clearTimeout(simTimeouts[i]);
  }
  simTimeouts = [];
  isSimulating = false;
  resetRunButtonState();
}

/**
 * Mengembalikan tampilan tombol Jalankan ke kondisi siap.
 */
function resetRunButtonState() {
  const runBtnText = document.getElementById("runDualSimBtnText");
  const runBtnIcon = document.getElementById("runDualSimIcon");
  if (runBtnText) {
    runBtnText.innerText = "Jalankan Simulasi Ganda (A* & BFS Bersamaan)";
  }
  if (runBtnIcon) {
    runBtnIcon.innerText = "play_arrow";
    runBtnIcon.classList.remove("animate-spin");
  }
}

/**
 * Menampilkan atau menyembunyikan pesan error validasi berwarna merah.
 */
function showValidationError(message) {
  const box = document.getElementById("validationErrorBox");
  const textEl = document.getElementById("validationErrorText");
  if (!box || !textEl) {
    return;
  }
  if (!message) {
    box.classList.add("hidden");
    textEl.innerText = "";
    return;
  }
  textEl.innerText = message;
  box.classList.remove("hidden");
}

/**
 * Memuat salah satu dari 5 skenario uji ke grid.
 */
function loadPreset(presetKey) {
  clearAllSimTimeouts();
  showValidationError("");

  const preset = PRESET_SCENARIOS[presetKey] || PRESET_SCENARIOS.complex_maze;
  walls = buatGridKosong();
  startPos = preset.start ? { r: preset.start.r, c: preset.start.c } : null;
  goalPos = preset.goal ? { r: preset.goal.r, c: preset.goal.c } : null;

  for (let i = 0; i < preset.walls.length; i++) {
    const coord = preset.walls[i];
    const r = coord[0];
    const c = coord[1];
    if (r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE) {
      walls[r][c] = 1;
    }
  }

  agvAstarPos = startPos ? { r: startPos.r, c: startPos.c } : null;
  agvBfsPos = startPos ? { r: startPos.r, c: startPos.c } : null;
  agvAstarHeading = 90;
  agvBfsHeading = 90;
}

/**
 * Membangun elemen sel DOM untuk kedua papan grid (A* dan BFS).
 */
function renderDualGridElements() {
  renderSingleGrid("warehouseGridAstar", "astar");
  renderSingleGrid("warehouseGridBfs", "bfs");
  updateBothCellVisuals();
}

/**
 * Membangun 144 sel interaktif pada satu papan grid.
 */
function renderSingleGrid(containerId, gridType) {
  const container = document.getElementById(containerId);
  if (!container) {
    return;
  }
  container.innerHTML = "";

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = document.createElement("div");
      cell.id = gridType + "-cell-" + r + "-" + c;
      cell.dataset.r = r;
      cell.dataset.c = c;
      cell.dataset.gridType = gridType;

      cell.addEventListener("mousedown", function (e) {
        e.preventDefault();
        handleCellMouseDown(r, c);
      });

      cell.addEventListener("mouseenter", function () {
        handleCellMouseEnter(r, c);
      });

      container.appendChild(cell);
    }
  }
}

/**
 * Memperbarui tampilan visual seluruh sel pada kedua grid secara sinkron.
 */
function updateBothCellVisuals(
  customExploredAstar,
  customPathAstar,
  customAgvAstar,
  customExploredBfs,
  customPathBfs,
  customAgvBfs
) {
  updateGridVisuals(
    "astar",
    customExploredAstar || null,
    customPathAstar || null,
    customAgvAstar !== undefined ? customAgvAstar : agvAstarPos,
    agvAstarHeading
  );
  updateGridVisuals(
    "bfs",
    customExploredBfs || null,
    customPathBfs || null,
    customAgvBfs !== undefined ? customAgvBfs : agvBfsPos,
    agvBfsHeading
  );
}

/**
 * Memperbarui tampilan 144 sel untuk satu papan grid (A* atau BFS).
 */
function updateGridVisuals(gridType, customExploredSet, customPathSet, currentRobot, headingAngle) {
  const engineResult = simResults[gridType];
  const pathLookup =
    customPathSet ||
    new Set(
      engineResult && engineResult.rute
        ? engineResult.rute.map(function (p) { return p.r + "," + p.c; })
        : []
    );
  const exploredLookup =
    customExploredSet ||
    new Set(
      engineResult && engineResult.daftarDieksplorasi
        ? engineResult.daftarDieksplorasi.map(function (p) { return p.r + "," + p.c; })
        : []
    );

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = document.getElementById(gridType + "-cell-" + r + "-" + c);
      if (!cell) {
        continue;
      }

      const key = r + "," + c;
      const isStart = startPos && r === startPos.r && c === startPos.c;
      const isGoal = goalPos && r === goalPos.r && c === goalPos.c;
      const isWall = walls[r][c] === 1;
      const isPath = pathLookup.has(key);
      const isExplored = exploredLookup.has(key);
      const isAgv = currentRobot && r === currentRobot.r && c === currentRobot.c;

      cell.className =
        "w-[24px] h-[24px] rounded-DEFAULT flex items-center justify-center font-mono-data-sm text-[10px] font-bold cursor-pointer transition-all duration-150 relative select-none";
      cell.innerHTML = "";

      if (isAgv && !isWall) {
        cell.classList.add("bg-secondary-fixed-dim", "text-on-secondary-fixed", "shadow-md", "z-20");
        cell.innerHTML =
          '<div class="relative flex items-center justify-center w-full h-full">' +
          '<span class="absolute inset-0 rounded-DEFAULT bg-secondary-container opacity-40 animate-radar-ping"></span>' +
          '<span class="material-symbols-outlined text-[13px] font-bold" style="transform: rotate(' +
          (headingAngle - 90) +
          'deg)">navigation</span>' +
          "</div>";
      } else if (isStart) {
        cell.classList.add("bg-tertiary-fixed", "text-tertiary-container", "shadow-xs", "border", "border-tertiary-fixed-dim", "z-10");
        cell.innerHTML = "S";
      } else if (isGoal) {
        cell.classList.add("bg-error-container", "text-on-error-container", "shadow-xs", "border", "border-error/40", "z-10");
        cell.innerHTML = "G";
      } else if (isWall) {
        cell.classList.add("bg-primary", "text-on-primary", "shadow-xs");
        cell.innerHTML = '<span class="material-symbols-outlined text-[11px] opacity-80">grid_4x4</span>';
      } else if (isPath) {
        cell.classList.add("bg-secondary-container", "text-on-secondary-container", "laser-guideway", "z-5");
        cell.innerHTML = "•";
      } else if (isExplored) {
        cell.classList.add("bg-surface-container-high", "text-on-surface-variant", "border", "border-outline-variant/30");
        cell.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-outline/50"></span>';
      } else {
        cell.classList.add("bg-surface-container-lowest", "text-on-surface-variant", "hover:bg-surface-container-high", "hover:border", "hover:border-outline-variant");
      }
    }
  }
}

/**
 * Menangani tekanan mouse pada sel grid untuk set Start, set Goal, atau mulai drag dinding.
 */
function handleCellMouseDown(r, c) {
  clearAllSimTimeouts();
  showValidationError("");

  const isStartCell = startPos && startPos.r === r && startPos.c === c;
  const isGoalCell = goalPos && goalPos.r === r && goalPos.c === c;

  if (currentInteractionMode === "start") {
    if (isGoalCell) {
      showValidationError("Posisi Start (S) tidak boleh sama dengan Goal (G).");
      return;
    }
    walls[r][c] = 0;
    startPos = { r: r, c: c };
    agvAstarPos = { r: r, c: c };
    agvBfsPos = { r: r, c: c };
    clearCalculations();
  } else if (currentInteractionMode === "goal") {
    if (isStartCell) {
      showValidationError("Posisi Goal (G) tidak boleh sama dengan Start (S).");
      return;
    }
    walls[r][c] = 0;
    goalPos = { r: r, c: c };
    clearCalculations();
  } else if (currentInteractionMode === "wall") {
    if (isStartCell || isGoalCell) {
      return;
    }
    dragWallValue = walls[r][c] === 1 ? 0 : 1;
    isDraggingWall = true;
    walls[r][c] = dragWallValue;
    clearCalculations();
  }

  handleCellHover(r, c);
}

/**
 * Menangani pergerakan mouse di atas sel: update telemetri dan lanjutkan drag-to-draw dinding.
 */
function handleCellMouseEnter(r, c) {
  if (isDraggingWall && currentInteractionMode === "wall") {
    const isStartCell = startPos && startPos.r === r && startPos.c === c;
    const isGoalCell = goalPos && goalPos.r === r && goalPos.c === c;
    if (!isStartCell && !isGoalCell && walls[r][c] !== dragWallValue) {
      walls[r][c] = dragWallValue;
      clearCalculations();
    }
  }
  handleCellHover(r, c);
}

/**
 * Menampilkan telemetri koordinat serta nilai g(n), h(n), f(n) aktual dari skorNode A*.
 */
function handleCellHover(r, c) {
  const isWall = walls[r][c] === 1;
  const isStart = startPos && r === startPos.r && c === startPos.c;
  const isGoal = goalPos && r === goalPos.r && c === goalPos.c;

  let cellType = "Lantai Kosong Bebas";
  if (isStart) {
    cellType = "Titik Start (S)";
  } else if (isGoal) {
    cellType = "Titik Goal (G)";
  } else if (isWall) {
    cellType = "Rak Gudang (Obstacle)";
  }

  const coordElem = document.getElementById("telemetryCoord");
  const formulaElem = document.getElementById("telemetryFormula");
  const headerCoord = document.getElementById("headerCoordRef");

  if (coordElem) {
    coordElem.innerText = "KOORDINAT KURSOR: (" + r + ", " + c + ") [" + cellType + "]";
  }
  if (headerCoord) {
    headerCoord.innerText = "[X:" + String(c).padStart(2, "0") + ", Y:" + String(r).padStart(2, "0") + "]";
  }

  if (!formulaElem) {
    return;
  }

  if (isWall) {
    formulaElem.innerText = "BLOK RAK (Cost: ∞)";
    return;
  }

  // Ambil nilai aktual g(n), h(n), f(n) dari skorNode hasil komputasi cariAStar
  const key = r + "," + c;
  const skor = simResults.astar && simResults.astar.skorNode ? simResults.astar.skorNode[key] : null;
  if (skor) {
    formulaElem.innerText = "g(n)=" + skor.g + " | h(n)=" + skor.h + " | f(n)=" + skor.f;
  } else if (goalPos) {
    const h = hitungManhattan({ r: r, c: c }, goalPos);
    formulaElem.innerText = "g(n)=- | h(n)=" + h + " | f(n)=-";
  } else {
    formulaElem.innerText = "g(n)=- | h(n)=- | f(n)=-";
  }
}

/**
 * Mengatur mode interaksi klik sel ("wall", "start", atau "goal").
 */
function setInteractionMode(mode) {
  currentInteractionMode = mode;
  const sBtn = document.getElementById("modeStartBtn");
  const gBtn = document.getElementById("modeGoalBtn");
  const wBtn = document.getElementById("modeWallBtn");

  const inactiveCls =
    "py-1.5 px-2.5 text-center rounded-DEFAULT font-mono-data-sm text-mono-data-sm bg-surface-container hover:bg-surface-container-high text-on-surface transition-all border border-outline-variant/40 flex items-center gap-1 active:scale-95";
  const activeCls =
    "py-1.5 px-3 text-center rounded-DEFAULT font-mono-data-sm text-mono-data-sm bg-primary text-on-primary font-bold shadow-xs transition-all border border-primary flex items-center gap-1 active:scale-95";

  sBtn.className = inactiveCls;
  gBtn.className = inactiveCls;
  wBtn.className = inactiveCls;

  if (mode === "start") {
    sBtn.className = activeCls;
  } else if (mode === "goal") {
    gBtn.className = activeCls;
  } else {
    wBtn.className = activeCls;
  }
}

/**
 * Mengatur kecepatan animasi langkah (ms/step).
 */
function setSpeed(ms, btn) {
  simulationSpeedMs = ms;
  const buttons = document.querySelectorAll(".speed-btn");
  for (let i = 0; i < buttons.length; i++) {
    buttons[i].className =
      "speed-btn py-1 px-2.5 text-center bg-surface-container text-on-surface rounded-DEFAULT font-mono-data-sm text-mono-data-sm hover:bg-surface-container-high transition-colors border border-outline-variant/30";
  }
  btn.className =
    "speed-btn active-speed py-1 px-2.5 text-center bg-primary text-on-primary rounded-DEFAULT font-mono-data-sm text-mono-data-sm font-bold shadow-xs border border-primary transition-colors";

  const speedLabel = document.getElementById("speedStatusLabel");
  if (speedLabel) {
    speedLabel.innerText = "[" + (ms === 0 ? "Instan" : ms + "ms/step") + "]";
  }
}

/**
 * Membersihkan jejak eksplorasi dan rute tanpa mengubah dinding, Start, atau Goal.
 */
function clearCalculations() {
  clearAllSimTimeouts();
  simResults.astar = null;
  simResults.bfs = null;
  agvAstarPos = startPos ? { r: startPos.r, c: startPos.c } : null;
  agvBfsPos = startPos ? { r: startPos.r, c: startPos.c } : null;
  agvAstarHeading = 90;
  agvBfsHeading = 90;

  updateBothCellVisuals(new Set(), new Set(), agvAstarPos, new Set(), new Set(), agvBfsPos);
  resetDashboardMetrics();
}

/**
 * Mengatur ulang grid ke preset awal (3. Labirin Kompleks).
 */
function resetToInitialPreset() {
  const selectEl = document.getElementById("scenarioPresetSelect");
  if (selectEl) {
    selectEl.value = "complex_maze";
  }
  loadPreset("complex_maze");
  renderDualGridElements();
  runComparativeSearch();
}

/**
 * Mengganti skenario uji berdasarkan pilihan dropdown.
 */
function applyPresetScenario() {
  const val = document.getElementById("scenarioPresetSelect").value;
  loadPreset(val);
  renderDualGridElements();

  if (startPos && goalPos) {
    runComparativeSearch();
  } else {
    clearCalculations();
  }
}

/**
 * Menghitung sudut orientasi AGV berdasarkan dua titik rute berurutan.
 */
function hitungSudutAGV(path, currentIndex) {
  if (!path || path.length <= 1) {
    return 90;
  }
  const nextIdx = Math.min(currentIndex + 1, path.length - 1);
  const curr = path[currentIndex] || path[0];
  const nxt = path[nextIdx];
  const dr = nxt.r - curr.r;
  const dc = nxt.c - curr.c;

  if (dr === -1) return 0;
  if (dc === 1) return 90;
  if (dr === 1) return 180;
  if (dc === -1) return 270;
  return 90;
}

/**
 * Menjalankan komputasi langsung (tanpa animasi bertahap) untuk memperbarui ringkasan & grid.
 */
function runComparativeSearch() {
  if (!startPos || !goalPos) {
    return;
  }

  simResults.astar = cariAStar(walls, startPos, goalPos);
  simResults.bfs = cariBFS(walls, startPos, goalPos);

  agvAstarPos =
    simResults.astar.ditemukan && simResults.astar.rute.length > 0
      ? simResults.astar.rute[simResults.astar.rute.length - 1]
      : startPos;
  agvBfsPos =
    simResults.bfs.ditemukan && simResults.bfs.rute.length > 0
      ? simResults.bfs.rute[simResults.bfs.rute.length - 1]
      : startPos;

  if (simResults.astar.rute.length > 1) {
    agvAstarHeading = hitungSudutAGV(simResults.astar.rute, simResults.astar.rute.length - 2);
  }
  if (simResults.bfs.rute.length > 1) {
    agvBfsHeading = hitungSudutAGV(simResults.bfs.rute, simResults.bfs.rute.length - 2);
  }

  updateBothCellVisuals();
  updateDashboardMetrics();
}

/**
 * Validasi input Start/Goal lalu menjalankan simulasi animasi A* dan BFS secara bersamaan.
 */
function startDualSimulation() {
  if (!startPos && !goalPos) {
    showValidationError("Validasi Gagal: Titik Start (S) dan Goal (G) belum ditentukan pada grid.");
    return;
  }
  if (!startPos) {
    showValidationError("Validasi Gagal: Titik Start (S) belum ditentukan pada grid.");
    return;
  }
  if (!goalPos) {
    showValidationError("Validasi Gagal: Titik Goal (G) belum ditentukan pada grid.");
    return;
  }

  showValidationError("");
  clearAllSimTimeouts();
  isSimulating = true;
  const tokenSaatIni = animToken;

  const runBtnText = document.getElementById("runDualSimBtnText");
  const runBtnIcon = document.getElementById("runDualSimIcon");
  runBtnText.innerText = "Mengeksekusi A* & BFS Serempak...";
  runBtnIcon.innerText = "autorenew";
  runBtnIcon.classList.add("animate-spin");

  const astarRes = cariAStar(walls, startPos, goalPos);
  const bfsRes = cariBFS(walls, startPos, goalPos);
  simResults.astar = astarRes;
  simResults.bfs = bfsRes;

  document.getElementById("statusPillTextAstar").innerText = "MENGEKSPLORASI...";
  document.getElementById("statusPillTextBfs").innerText = "MENGEKSPLORASI...";

  if (simulationSpeedMs === 0) {
    agvAstarPos = astarRes.ditemukan && astarRes.rute.length > 0 ? astarRes.rute[astarRes.rute.length - 1] : startPos;
    agvBfsPos = bfsRes.ditemukan && bfsRes.rute.length > 0 ? bfsRes.rute[bfsRes.rute.length - 1] : startPos;
    updateBothCellVisuals();
    finishSimulationRun();
    return;
  }

  const exploredAstar = new Set();
  const exploredBfs = new Set();
  const listAstar = astarRes.daftarDieksplorasi;
  const listBfs = bfsRes.daftarDieksplorasi;

  let stepAstar = 0;
  let stepBfs = 0;

  function stepExplorationDual() {
    if (tokenSaatIni !== animToken) {
      return;
    }

    if (stepAstar < listAstar.length) {
      exploredAstar.add(listAstar[stepAstar].r + "," + listAstar[stepAstar].c);
      stepAstar++;
    }

    const bfsBatch = Math.max(1, Math.ceil(listBfs.length / Math.max(1, listAstar.length)));
    for (let i = 0; i < bfsBatch && stepBfs < listBfs.length; i++, stepBfs++) {
      exploredBfs.add(listBfs[stepBfs].r + "," + listBfs[stepBfs].c);
    }

    updateBothCellVisuals(exploredAstar, new Set(), startPos, exploredBfs, new Set(), startPos);

    if (stepAstar < listAstar.length || stepBfs < listBfs.length) {
      const t = setTimeout(stepExplorationDual, Math.max(6, simulationSpeedMs));
      simTimeouts.push(t);
    } else {
      animateDualRobotCrawl(astarRes, bfsRes, tokenSaatIni);
    }
  }

  stepExplorationDual();
}

/**
 * Menggerakkan kedua AGV secara serempak menyusuri rute terpendek masing-masing.
 */
function animateDualRobotCrawl(astarRes, bfsRes, tokenSaatIni) {
  const pathSetAstar = new Set(astarRes.rute.map(function (p) { return p.r + "," + p.c; }));
  const exploredSetAstar = new Set(astarRes.daftarDieksplorasi.map(function (p) { return p.r + "," + p.c; }));

  const pathSetBfs = new Set(bfsRes.rute.map(function (p) { return p.r + "," + p.c; }));
  const exploredSetBfs = new Set(bfsRes.daftarDieksplorasi.map(function (p) { return p.r + "," + p.c; }));

  if (!astarRes.ditemukan && !bfsRes.ditemukan) {
    agvAstarPos = startPos;
    agvBfsPos = startPos;
    updateBothCellVisuals(exploredSetAstar, pathSetAstar, agvAstarPos, exploredSetBfs, pathSetBfs, agvBfsPos);
    finishSimulationRun();
    return;
  }

  let crawlStep = 0;
  const maxLen = Math.max(astarRes.rute.length, bfsRes.rute.length);

  function dualCrawl() {
    if (tokenSaatIni !== animToken) {
      return;
    }

    if (crawlStep < maxLen) {
      if (crawlStep < astarRes.rute.length) {
        agvAstarPos = astarRes.rute[crawlStep];
        agvAstarHeading = hitungSudutAGV(astarRes.rute, crawlStep);
      }
      if (crawlStep < bfsRes.rute.length) {
        agvBfsPos = bfsRes.rute[crawlStep];
        agvBfsHeading = hitungSudutAGV(bfsRes.rute, crawlStep);
      }

      updateBothCellVisuals(exploredSetAstar, pathSetAstar, agvAstarPos, exploredSetBfs, pathSetBfs, agvBfsPos);

      crawlStep++;
      const t = setTimeout(dualCrawl, Math.max(40, simulationSpeedMs * 1.8));
      simTimeouts.push(t);
    } else {
      finishSimulationRun();
    }
  }

  dualCrawl();
}

/**
 * Menyelesaikan siklus animasi dan memperbarui metrik perbandingan.
 */
function finishSimulationRun() {
  isSimulating = false;
  resetRunButtonState();
  updateDashboardMetrics();
}

/**
 * Mengembalikan seluruh angka metrik dan tabel ke kondisi kosong ("-") saat grid direset.
 */
function resetDashboardMetrics() {
  document.getElementById("statusPillTextAstar").innerText = "SIAP";
  document.getElementById("statusPillTextBfs").innerText = "SIAP";

  document.getElementById("astarExploredCount").innerText = "0";
  document.getElementById("astarPathLenText").innerText = "-";
  document.getElementById("astarRuntime").innerText = "0.000 ms";

  document.getElementById("bfsExploredCount").innerText = "0";
  document.getElementById("bfsPathLenText").innerText = "-";
  document.getElementById("bfsRuntime").innerText = "0.000 ms";
  document.getElementById("bfsGridPctText").innerText = "0.0%";

  document.getElementById("topSavedNodesBadge").innerText = "-";
  document.getElementById("topEfficiencyRatioBadge").innerText = "Belum ada hasil simulasi";
  document.getElementById("topRouteLengthBadge").innerText = "-";
  document.getElementById("topOptimalityBadge").innerText = "Menunggu hasil pencarian";
  document.getElementById("topContrastBadge").innerText = "-";
  document.getElementById("topContrastSubtext").innerText = "Perbandingan jumlah node terjamah A* vs BFS";

  const tblIds = [
    "tblAstarStatusCell", "tblBfsStatusCell", "tblStatusComparison",
    "tblAstarPathLen", "tblBfsPathLen", "tblPathLenDiff",
    "tblAstarNodes", "tblBfsNodes", "tblNodesSaved",
    "tblAstarTime", "tblBfsTime", "tblTimeRatio",
    "tblEfficiencyBadge", "tblHeuristicVerdict"
  ];
  for (let i = 0; i < tblIds.length; i++) {
    document.getElementById(tblIds[i]).innerText = "-";
  }

  document.getElementById("waypointCountBadge").innerText = "0 TITIK";
  document.getElementById("routeCoordinatesLog").innerText =
    "Jalankan simulasi untuk menampilkan koordinat rute terpendek.";
}

/**
 * Memperbarui seluruh kartu KPI, status pill, telemetri mini, tabel, dan log rute.
 */
function updateDashboardMetrics() {
  const astar = simResults.astar;
  const bfs = simResults.bfs;
  if (!astar || !bfs) {
    return;
  }

  const totalFreeCells = Math.max(1, 144 - walls.flat().filter(Boolean).length);
  const astarPct = ((astar.jumlahDieksplorasi / totalFreeCells) * 100).toFixed(1);
  const bfsPct = ((bfs.jumlahDieksplorasi / totalFreeCells) * 100).toFixed(1);

  const savedNodes = bfs.jumlahDieksplorasi - astar.jumlahDieksplorasi;
  let effPercent = "0.0";
  if (bfs.jumlahDieksplorasi > 0) {
    effPercent = ((savedNodes / bfs.jumlahDieksplorasi) * 100).toFixed(1);
  }

  // Mini Telemetri Kiri & Kanan
  document.getElementById("astarExploredCount").innerText = astar.jumlahDieksplorasi;
  document.getElementById("astarPathLenText").innerText = astar.ditemukan ? astar.biaya + " Langkah" : "Tidak Ditemukan";
  document.getElementById("astarRuntime").innerText = astar.waktuMs.toFixed(3) + " ms";

  document.getElementById("bfsExploredCount").innerText = bfs.jumlahDieksplorasi;
  document.getElementById("bfsPathLenText").innerText = bfs.ditemukan ? bfs.biaya + " Langkah" : "Tidak Ditemukan";
  document.getElementById("bfsRuntime").innerText = bfs.waktuMs.toFixed(3) + " ms";
  document.getElementById("bfsGridPctText").innerText = bfsPct + "%";

  // Status Pill Header Grid
  document.getElementById("statusPillTextAstar").innerText = astar.ditemukan
    ? "EFISIEN & TERARAH (HEMAT " + effPercent + "%)"
    : "JALUR TIDAK DITEMUKAN";
  document.getElementById("statusPillTextBfs").innerText = bfs.ditemukan
    ? "EKSPLORASI LUAS (" + bfsPct + "%)"
    : "JALUR TIDAK DITEMUKAN";

  // 3 Kartu KPI Atas
  document.getElementById("topSavedNodesBadge").innerText = "A* HEMAT " + savedNodes + " NODE";
  document.getElementById("topEfficiencyRatioBadge").innerText = effPercent + "% lebih efisien ruang pencarian";

  if (astar.ditemukan && bfs.ditemukan) {
    document.getElementById("topRouteLengthBadge").innerText =
      astar.biaya === bfs.biaya
        ? "KEDUANYA " + astar.biaya + " LANGKAH"
        : "A*: " + astar.biaya + " | BFS: " + bfs.biaya;
    document.getElementById("topOptimalityBadge").innerText = "Optimalitas Identik (Jalur Terpendek Sama)";
  } else {
    document.getElementById("topRouteLengthBadge").innerText = "TIDAK DITEMUKAN";
    document.getElementById("topOptimalityBadge").innerText = "Start dan Goal terpisah rintangan total";
  }

  document.getElementById("topContrastBadge").innerText =
    "TERARAH (" + astar.jumlahDieksplorasi + ") vs MELUAS (" + bfs.jumlahDieksplorasi + ")";
  document.getElementById("topContrastSubtext").innerText =
    astar.ditemukan
      ? "Heuristik fokus memotong gelombang pencarian BFS"
      : "Kedua algoritma memeriksa seluruh area terjangkau";

  // Tabel Perbandingan
  document.getElementById("tblAstarStatusCell").innerText = astar.ditemukan ? "Ditemukan (Optimal)" : "Tidak Ditemukan";
  document.getElementById("tblBfsStatusCell").innerText = bfs.ditemukan ? "Ditemukan (Optimal)" : "Tidak Ditemukan";
  document.getElementById("tblStatusComparison").innerText =
    astar.ditemukan === bfs.ditemukan ? "Konsisten" : "Berbeda";

  document.getElementById("tblAstarPathLen").innerText = astar.ditemukan ? astar.biaya + " Langkah" : "-";
  document.getElementById("tblBfsPathLen").innerText = bfs.ditemukan ? bfs.biaya + " Langkah" : "-";
  document.getElementById("tblPathLenDiff").innerText =
    astar.ditemukan && bfs.ditemukan
      ? "Selisih " + Math.abs(astar.biaya - bfs.biaya) + " langkah"
      : "Tidak tersedia";

  document.getElementById("tblAstarNodes").innerText = astar.jumlahDieksplorasi + " Node (" + astarPct + "% grid)";
  document.getElementById("tblBfsNodes").innerText = bfs.jumlahDieksplorasi + " Node (" + bfsPct + "% grid)";
  document.getElementById("tblNodesSaved").innerText = "A* hemat " + savedNodes + " Node";

  document.getElementById("tblAstarTime").innerText = astar.waktuMs.toFixed(3) + " ms";
  document.getElementById("tblBfsTime").innerText = bfs.waktuMs.toFixed(3) + " ms";
  document.getElementById("tblTimeRatio").innerText =
    astar.waktuMs > 0 ? (bfs.waktuMs / astar.waktuMs).toFixed(2) + "x rasio waktu BFS/A*" : "-";

  document.getElementById("tblEfficiencyBadge").innerText = effPercent + "% Efisiensi Ruang Pencarian";
  document.getElementById("tblHeuristicVerdict").innerText =
    savedNodes > 0 ? "Heuristik Efektif" : "Eksplorasi Setara";

  // Log Waypoints Rute Terpendek
  const waypointsCount = astar.rute.length;
  document.getElementById("waypointCountBadge").innerText = waypointsCount + " TITIK";

  if (astar.ditemukan && waypointsCount > 0) {
    const formattedLog = astar.rute
      .map(function (pt, i) {
        let tag = "";
        if (i === 0) tag = " [Start]";
        else if (i === waypointsCount - 1) tag = " [Goal]";
        return "(" + pt.r + ", " + pt.c + ")" + tag;
      })
      .join(" → ");
    document.getElementById("routeCoordinatesLog").innerText = formattedLog;
  } else {
    document.getElementById("routeCoordinatesLog").innerText =
      "Rute tidak ditemukan karena tidak ada jalur yang terhubung dari Start (S) ke Goal (G).";
  }
}

/**
 * Mengikat seluruh event listener kontrol halaman saat DOM siap.
 */
function bindControlEvents() {
  document.getElementById("runDualSimBtn").addEventListener("click", startDualSimulation);
  document.getElementById("scenarioPresetSelect").addEventListener("change", applyPresetScenario);
  document.getElementById("clearPathsBtn").addEventListener("click", function () {
    showValidationError("");
    clearCalculations();
  });
  document.getElementById("resetGridBtn").addEventListener("click", resetToInitialPreset);

  document.getElementById("modeWallBtn").addEventListener("click", function () {
    setInteractionMode("wall");
  });
  document.getElementById("modeStartBtn").addEventListener("click", function () {
    setInteractionMode("start");
  });
  document.getElementById("modeGoalBtn").addEventListener("click", function () {
    setInteractionMode("goal");
  });

  const speedButtons = document.querySelectorAll(".speed-btn");
  for (let i = 0; i < speedButtons.length; i++) {
    speedButtons[i].addEventListener("click", function () {
      const ms = Number(this.getAttribute("data-speed"));
      setSpeed(ms, this);
    });
  }

  document.addEventListener("mouseup", function () {
    isDraggingWall = false;
  });
}

// Inisialisasi aplikasi saat halaman dimuat
window.addEventListener("DOMContentLoaded", function () {
  bindControlEvents();
  loadPreset("complex_maze");
  renderDualGridElements();
  runComparativeSearch();
});
