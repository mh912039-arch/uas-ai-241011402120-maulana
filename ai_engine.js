/**
 * ai_engine.js
 * Logika murni algoritma pencarian jalur (A* Search & Breadth-First Search)
 * tanpa ketergantungan pada DOM atau elemen antarmuka.
 */

// Empat arah pergerakan ortogonal AGV: Atas, Kanan, Bawah, Kiri
const ARAH_GERAK = [
  { dr: -1, dc: 0 },
  { dr: 0, dc: 1 },
  { dr: 1, dc: 0 },
  { dr: 0, dc: -1 }
];

/**
 * Menghitung jarak heuristik Manhattan Distance antara titik a dan b.
 * Rumus: h(n) = |r1 - r2| + |c1 - c2|
 */
function hitungManhattan(a, b) {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
}

/**
 * Mengambil daftar sel tetangga 4-arah yang valid (di dalam batas grid dan bukan rak/dinding).
 * Nilai grid: 0 / false = jalan bebas, 1 / true = rak/dinding.
 */
function dapatkanTetangga(grid, r, c) {
  const jumlahBaris = grid.length;
  const jumlahKolom = grid[0].length;
  const tetangga = [];

  for (let i = 0; i < ARAH_GERAK.length; i++) {
    const nr = r + ARAH_GERAK[i].dr;
    const nc = c + ARAH_GERAK[i].dc;

    if (nr >= 0 && nr < jumlahBaris && nc >= 0 && nc < jumlahKolom && !grid[nr][nc]) {
      tetangga.push({ r: nr, c: nc });
    }
  }

  return tetangga;
}

/**
 * Menyusun ulang rute terpendek dari goal kembali ke start melalui peta parent.
 */
function bangunRute(parent, start, goal) {
  const rute = [];
  let saatIni = { r: goal.r, c: goal.c };

  while (saatIni !== null) {
    rute.push(saatIni);
    if (saatIni.r === start.r && saatIni.c === start.c) {
      break;
    }
    saatIni = parent[saatIni.r][saatIni.c];
  }

  rute.reverse();
  return rute;
}

/**
 * Membuat matriks 2D berukuran baris x kolom dengan nilai awal seragam.
 */
function buatMatriks(baris, kolom, nilaiAwal) {
  const matriks = [];
  for (let r = 0; r < baris; r++) {
    matriks.push(new Array(kolom).fill(nilaiAwal));
  }
  return matriks;
}

/**
 * Algoritma A* Search dengan heuristik Manhattan Distance.
 * Mengevaluasi f(n) = g(n) + h(n) dan mengembalikan skorNode berisi g, h, f per sel.
 */
function cariAStar(grid, start, goal) {
  const waktuMulai = performance.now();
  const baris = grid.length;
  const kolom = grid[0].length;

  const closedSet = buatMatriks(baris, kolom, false);
  const gScore = buatMatriks(baris, kolom, Infinity);
  const parent = buatMatriks(baris, kolom, null);
  const daftarDieksplorasi = [];
  const skorNode = {};

  const hAwal = hitungManhattan(start, goal);
  gScore[start.r][start.c] = 0;
  skorNode[start.r + "," + start.c] = { g: 0, h: hAwal, f: hAwal };

  const openList = [
    { r: start.r, c: start.c, g: 0, h: hAwal, f: hAwal }
  ];

  while (openList.length > 0) {
    // Pilih node dengan f terkecil (jika f sama, pilih h terkecil)
    let indeksTerbaik = 0;
    for (let i = 1; i < openList.length; i++) {
      const kandidat = openList[i];
      const terbaik = openList[indeksTerbaik];
      if (kandidat.f < terbaik.f || (kandidat.f === terbaik.f && kandidat.h < terbaik.h)) {
        indeksTerbaik = i;
      }
    }

    const curr = openList.splice(indeksTerbaik, 1)[0];

    if (closedSet[curr.r][curr.c]) {
      continue;
    }

    closedSet[curr.r][curr.c] = true;
    daftarDieksplorasi.push({ r: curr.r, c: curr.c });
    skorNode[curr.r + "," + curr.c] = { g: curr.g, h: curr.h, f: curr.f };

    if (curr.r === goal.r && curr.c === goal.c) {
      const rute = bangunRute(parent, start, goal);
      const waktuSelesai = performance.now();
      return {
        ditemukan: true,
        rute: rute,
        biaya: rute.length - 1,
        jumlahDieksplorasi: daftarDieksplorasi.length,
        daftarDieksplorasi: daftarDieksplorasi,
        skorNode: skorNode,
        waktuMs: waktuSelesai - waktuMulai
      };
    }

    const tetangga = dapatkanTetangga(grid, curr.r, curr.c);
    for (let i = 0; i < tetangga.length; i++) {
      const next = tetangga[i];
      if (closedSet[next.r][next.c]) {
        continue;
      }

      const tentativeG = curr.g + 1;
      if (tentativeG < gScore[next.r][next.c]) {
        gScore[next.r][next.c] = tentativeG;
        parent[next.r][next.c] = { r: curr.r, c: curr.c };
        const h = hitungManhattan(next, goal);
        const f = tentativeG + h;

        skorNode[next.r + "," + next.c] = { g: tentativeG, h: h, f: f };
        openList.push({
          r: next.r,
          c: next.c,
          g: tentativeG,
          h: h,
          f: f
        });
      }
    }
  }

  const waktuSelesai = performance.now();
  return {
    ditemukan: false,
    rute: [],
    biaya: 0,
    jumlahDieksplorasi: daftarDieksplorasi.length,
    daftarDieksplorasi: daftarDieksplorasi,
    skorNode: skorNode,
    waktuMs: waktuSelesai - waktuMulai
  };
}

/**
 * Algoritma Breadth-First Search (BFS) menggunakan queue FIFO.
 * Menelusuri node lapis demi lapis tanpa fungsi heuristik.
 */
function cariBFS(grid, start, goal) {
  const waktuMulai = performance.now();
  const baris = grid.length;
  const kolom = grid[0].length;

  const visited = buatMatriks(baris, kolom, false);
  const parent = buatMatriks(baris, kolom, null);
  const daftarDieksplorasi = [];

  const queue = [{ r: start.r, c: start.c }];
  visited[start.r][start.c] = true;

  while (queue.length > 0) {
    const curr = queue.shift();
    daftarDieksplorasi.push({ r: curr.r, c: curr.c });

    if (curr.r === goal.r && curr.c === goal.c) {
      const rute = bangunRute(parent, start, goal);
      const waktuSelesai = performance.now();
      return {
        ditemukan: true,
        rute: rute,
        biaya: rute.length - 1,
        jumlahDieksplorasi: daftarDieksplorasi.length,
        daftarDieksplorasi: daftarDieksplorasi,
        waktuMs: waktuSelesai - waktuMulai
      };
    }

    const tetangga = dapatkanTetangga(grid, curr.r, curr.c);
    for (let i = 0; i < tetangga.length; i++) {
      const next = tetangga[i];
      if (!visited[next.r][next.c]) {
        visited[next.r][next.c] = true;
        parent[next.r][next.c] = { r: curr.r, c: curr.c };
        queue.push(next);
      }
    }
  }

  const waktuSelesai = performance.now();
  return {
    ditemukan: false,
    rute: [],
    biaya: 0,
    jumlahDieksplorasi: daftarDieksplorasi.length,
    daftarDieksplorasi: daftarDieksplorasi,
    waktuMs: waktuSelesai - waktuMulai
  };
}
