// ASH & FAITH v7: PLANET ENGINE — Giant 2048x1024 Spherical Terrain, Real Earth & Live Globe Texture
// 2,097,152 tiles with 360-degree longitude wrap-around, continuous 0..255 heightmap, floodable basins,
// downhill surface water & volcano lava, roads/rails/bridges, and real-time 2048x1024 RGBA planet texture!
(function (global) {
  'use strict';

  const CE = (global.CivEngine = global.CivEngine || {});
  const {
    MAP_W, MAP_H, CHUNK_TILES, CHUNKS_X, CHUNKS_Y, GLOBE_W, GLOBE_H,
    BIOMES, BIOME_META, DEPOSITS, ROADS, DEFAULT_SEA_LEVEL,
    clamp, wrapX,
  } = CE;

  function hash2(x, y, seed) {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  // Periodic smooth value noise along X (period px) so 3D Globe has ZERO seam at 180deg longitude!
  function smoothNoisePeriodic(x, y, px, seed) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const ix0 = ((ix % px) + px) % px;
    const ix1 = (ix0 + 1) % px;
    const a = hash2(ix0, iy, seed), b = hash2(ix1, iy, seed);
    const c = hash2(ix0, iy + 1, seed), d = hash2(ix1, iy + 1, seed);
    return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy;
  }

  function fbmPeriodic(u, v, seed) {
    return (
      smoothNoisePeriodic(u * 14, v * 7,  14, seed) * 0.52 +
      smoothNoisePeriodic(u * 36, v * 18, 36, seed + 19) * 0.30 +
      smoothNoisePeriodic(u * 88, v * 44, 88, seed + 47) * 0.18
    );
  }

  function hexToRgb(hex) {
    const h = String(hex || '#888888').replace('#', '');
    const n = parseInt(h.length === 3 ? h.replace(/(.)/g, '$1$1') : h, 16) || 0x888888;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  class TerrainEngine {
    constructor() {
      const N = MAP_W * MAP_H;
      this.height = new Uint8Array(N);       // 0..255 continuous heightmap
      this.water = new Uint8Array(N);        // 0=dry, 1=shallow/river/coastal, 2=deep ocean
      this.biomes = new Uint8Array(N);       // 0..4
      this.trees = new Uint8Array(N);        // 0=none, 1=sapling, 2=tree, 3=rich/fruit
      this.wheat = new Uint8Array(N);        // 0..100 crop growth
      this.road = new Uint8Array(N);         // ROADS.NONE/DIRT/PAVED/RAIL/BRIDGE
      this.ash = new Uint8Array(N);          // 0..255 scorched/basalt ash
      this.lava = new Uint8Array(N);         // 0..255 active flowing lava
      this.surfaceWater = new Uint8Array(N); // 0..255 dynamic downhill floodwater / monsoon
      this.deposits = new Uint8Array(N);     // DEPOSITS.IRON / GOLD / COAL / CRYSTAL
      this.owner = new Int16Array(N);        // civ numeric index (-1 = unclaimed)
      this.owner.fill(-1);

      // Live 1536x768 RGBA planet surface texture (2:1 downsample of 3072x1536 -> 4.7 MB VRAM & instant 120ms baking!)
      this.planetRgba = new Uint8ClampedArray(GLOBE_W * GLOBE_H * 4);
      this.dirtyChunks = new Uint8Array(CHUNKS_X * CHUNKS_Y);      // For 2D Surface LRU chunk cache
      this.dirtyGlobeChunks = new Uint8Array(CHUNKS_X * CHUNKS_Y); // For WebGL2 3D Globe texSubImage2D
      this.planetFullDirty = true;

      this.waterQueue = [];
      this.lavaActive = [];
      this.floodActive = [];
      this.volcanoes = [];
      this.tornadoes = []; // { x, y, vx, vy, r, age, life, fiery }
      this.meteors = [];   // { x, y, tx, ty, age, life, r }
      this.seaLevel = DEFAULT_SEA_LEVEL;
      this.seed = 42019;
      this.isEarth = true;
    }

    idx(x, y) {
      return y * MAP_W + wrapX(x);
    }

    inBounds(x, y) {
      return y >= 0 && y < MAP_H;
    }

    markChunkDirtyTile(x, y) {
      if (y < 0 || y >= MAP_H) return;
      const wx = wrapX(x);
      const cx = (wx / CHUNK_TILES) | 0;
      const cy = (y / CHUNK_TILES) | 0;
      const ci = cy * CHUNKS_X + cx;
      this.dirtyChunks[ci] = 1;
      this.dirtyGlobeChunks[ci] = 1;
      if (wx % CHUNK_TILES === CHUNK_TILES - 1) {
        const ncx = (cx + 1) % CHUNKS_X;
        this.dirtyChunks[cy * CHUNKS_X + ncx] = 1;
        this.dirtyGlobeChunks[cy * CHUNKS_X + ncx] = 1;
      }
      if (y % CHUNK_TILES === CHUNK_TILES - 1 && cy + 1 < CHUNKS_Y) {
        this.dirtyChunks[(cy + 1) * CHUNKS_X + cx] = 1;
        this.dirtyGlobeChunks[(cy + 1) * CHUNKS_X + cx] = 1;
      }
    }

    markAllDirty() {
      this.dirtyChunks.fill(1);
      this.dirtyGlobeChunks.fill(1);
      this.planetFullDirty = true;
    }

    isWater(x, y) {
      if (y < 0 || y >= MAP_H) return true;
      return this.water[y * MAP_W + wrapX(x)] > 0;
    }

    isWalkable(x, y) {
      if (y < 0 || y >= MAP_H) return false;
      const id = y * MAP_W + wrapX(x);
      // Bridges allow crossing water!
      if (this.road[id] === ROADS.BRIDGE) return this.lava[id] === 0;
      return this.water[id] === 0 && this.lava[id] === 0 && this.height[id] < 228;
    }

    getTemperature(x, y, seasonOffset) {
      if (y < 0 || y >= MAP_H) return -12;
      const wx = wrapX(x);
      const id = y * MAP_W + wx;
      const bm = BIOME_META[this.biomes[id]] || BIOME_META[0];
      const lat = Math.abs((y / MAP_H) - 0.5) * 2; // 0 equator .. 1 poles
      const latShift = (0.45 - lat) * 18;
      const elevDrop = Math.max(0, this.height[id] - 135) * 0.22;
      // Opposite seasons in Northern vs Southern hemisphere!
      const hemiSign = y < MAP_H * 0.5 ? 1 : -1;
      const season = (seasonOffset || 0) * hemiSign * (0.25 + lat * 0.85);
      return bm.temp * 0.65 + latShift - elevDrop + season;
    }

    generate(seed, pack) {
      this.seed = seed || Math.floor(Math.random() * 999999);
      this.seaLevel = (pack && pack.seaLevel) || DEFAULT_SEA_LEVEL;
      this.isEarth = Boolean(pack && pack.isEarth && typeof CE.sampleEarthPoint === 'function');

      this.water.fill(0);
      this.trees.fill(0);
      this.wheat.fill(0);
      this.road.fill(0);
      this.ash.fill(0);
      this.lava.fill(0);
      this.surfaceWater.fill(0);
      this.deposits.fill(0);
      this.owner.fill(-1);
      this.waterQueue.length = 0;
      this.lavaActive.length = 0;
      this.floodActive.length = 0;
      this.volcanoes.length = 0;
      this.tornadoes.length = 0;
      this.meteors.length = 0;

      const isPostApoc = pack && pack.id === 'postapoc';
      const isFantasy = pack && pack.id === 'dark_fantasy';

      if (this.isEarth) {
        this._generateRealEarth(isPostApoc);
      } else {
        this._generateProceduralPlanet(isFantasy, isPostApoc);
      }

      // Fast typed BFS ocean flood from polar/ocean seeds (keeps inland dry basins dry!)
      this.floodOceanFromEdges();
      // Carve realistic mountain-to-ocean rivers scaled to planet size (55 / 120 / 175 rivers!)
      this.generateRivers(CE.RIVER_COUNT || 60);
      this.bakeAllPlanetRgba(null);
      this.markAllDirty();
    }

    // Carve natural downhill rivers from mountain highlands to oceans (water = 1, fertile meadow banks!)
    generateRivers(count) {
      const n = count || CE.RIVER_COUNT || 60;
      const maxSteps = Math.round(280 * (MAP_W / 3072));
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
      let carved = 0;
      for (let attempt = 0; attempt < n * 14 && carved < n; attempt++) {
        let x = Math.floor(hash2(attempt, 17, this.seed + 701) * MAP_W);
        let y = Math.floor(80 + hash2(attempt, 53, this.seed + 733) * (MAP_H - 160));
        const startId = y * MAP_W + x;
        if (this.water[startId] > 0 || this.height[startId] < 168) continue;

        const path = [];
        const visited = new Set();
        let reachedSea = false;
        for (let step = 0; step < maxSteps; step++) {
          const id = y * MAP_W + x;
          if (this.water[id] > 0) { reachedSea = true; break; }
          path.push([x, y]);
          visited.add(id);

          let bestX = -1, bestY = -1, bestH = this.height[id] + 3;
          for (let d = 0; d < 8; d++) {
            const ny = y + dirs[d][1];
            if (ny < 4 || ny >= MAP_H - 4) continue;
            const nx = wrapX(x + dirs[d][0]);
            const nid = ny * MAP_W + nx;
            if (visited.has(nid)) continue;
            const nh = this.water[nid] > 0 ? 0 : this.height[nid];
            if (nh < bestH) { bestH = nh; bestX = nx; bestY = ny; }
          }
          if (bestX < 0) break;
          x = bestX; y = bestY;
        }

        if (reachedSea && path.length >= 16) {
          carved++;
          for (let i = 0; i < path.length; i++) {
            const [rx, ry] = path[i];
            const width = i > path.length * 0.65 ? 1 : 0; // Wider river delta near sea!
            for (let dy = -width; dy <= width; dy++) {
              const ny = clamp(ry + dy, 2, MAP_H - 3);
              for (let dx = -width; dx <= width; dx++) {
                const nx = wrapX(rx + dx);
                const id = ny * MAP_W + nx;
                this.water[id] = 1;
                this.trees[id] = 0;
                this.deposits[id] = 0;
              }
            }
          }
        }
      }
    }

    _generateRealEarth(isPostApoc) {
      const sl = this.seaLevel;
      const sample = CE.sampleEarthPoint;
      const seed = this.seed;

      // Sample Real Earth continents on a 256x128 grid (64x faster!), then bilinearly upsample to 2048x1024 + fractal detail!
      const GW = 256, GH = 128;
      const gH = new Float32Array(GW * GH);
      const gB = new Uint8Array(GW * GH);
      for (let gy = 0; gy < GH; gy++) {
        const v = (gy + 0.5) / GH;
        const row = gy * GW;
        for (let gx = 0; gx < GW; gx++) {
          const pt = sample((gx + 0.5) / GW, v);
          gH[row + gx] = pt.h;
          gB[row + gx] = pt.biome;
        }
      }

      for (let y = 0; y < MAP_H; y++) {
        const v = (y + 0.5) / MAP_H;
        const fy = v * GH - 0.5;
        const gy0 = clamp(Math.floor(fy), 0, GH - 1);
        const gy1 = clamp(gy0 + 1, 0, GH - 1);
        const ty = clamp(fy - gy0, 0, 1);
        const r0 = gy0 * GW, r1 = gy1 * GW;
        const rowOff = y * MAP_W;

        for (let x = 0; x < MAP_W; x++) {
          const u = (x + 0.5) / MAP_W;
          const fx = u * GW - 0.5;
          const gx0 = ((Math.floor(fx) % GW) + GW) % GW;
          const gx1 = (gx0 + 1) % GW;
          const tx = fx - Math.floor(fx);

          const baseNorm =
            (gH[r0 + gx0] * (1 - tx) + gH[r0 + gx1] * tx) * (1 - ty) +
            (gH[r1 + gx0] * (1 - tx) + gH[r1 + gx1] * tx) * ty;
          const baseH = baseNorm * 246; // 0.31 -> seaLevel 76, 0.64 -> plains 157, 0.95 -> Himalayas 234!

          const n = fbmPeriodic(u, v, seed);
          const detail = smoothNoisePeriodic(u * 140, v * 70, 140, seed + 211);
          const ridge = 1.0 - Math.abs(smoothNoisePeriodic(u * 46, v * 23, 46, seed + 313) * 2 - 1);
          const ridgeBoost = baseH > sl + 18 && ridge > 0.72 ? (ridge - 0.72) * 125 : 0;

          // Rich jagged Google-Earth coastlines (bays, fjords, archipelagos) instead of smooth ovals!
          const coastNoise = (n - 0.48) * 62 + (detail - 0.5) * 24;
          let h = baseH + coastNoise + ridgeBoost;
          if (baseNorm < 0.05) h = Math.min(h, sl - 20); // Open ocean abyss
          h = clamp(Math.round(h), 8, 252);

          const id = rowOff + x;
          this.height[id] = h;

          let biome = gB[r0 + gx0];
          if (isPostApoc) {
            if (biome === BIOMES.MEADOW && n > 0.44) biome = BIOMES.DESERT;
            if (biome === BIOMES.ENCHANTED) biome = BIOMES.CURSED;
          }
          this.biomes[id] = biome;

          if (h > sl + 10 && h < 224) {
            const dh = hash2(x, y, seed + 509);
            if (h > 154 && dh > 0.962) {
              this.deposits[id] = dh > 0.990 ? DEPOSITS.GOLD : dh > 0.976 ? DEPOSITS.COAL : DEPOSITS.IRON;
            } else if (h > 106 && dh > 0.992) {
              this.deposits[id] = biome === BIOMES.CURSED ? DEPOSITS.CRYSTAL : (dh > 0.996 ? DEPOSITS.GOLD : DEPOSITS.IRON);
            }
          }

          if (h > sl + 7 && h < 176 && this.deposits[id] === 0) {
            const tProb = biome === BIOMES.DESERT ? 0.94 : biome === BIOMES.TUNDRA ? 0.86 : biome === BIOMES.ENCHANTED ? 0.62 : 0.76;
            if (hash2(x, y, seed + 99) > tProb) {
              this.trees[id] = hash2(x, y, seed + 131) > 0.84 ? 3 : 2;
            }
          }
        }
      }
    }

    _generateProceduralPlanet(isFantasy, isPostApoc) {
      const sl = this.seaLevel;
      const seed = this.seed;

      // 9 giant procedural continents distributed across 360-degree longitude!
      const continents = [
        { u: 0.14, v: 0.34, ru: 0.12, rv: 0.18, w: 0.90, biome: isPostApoc ? BIOMES.DESERT : BIOMES.MEADOW },
        { u: 0.24, v: 0.68, ru: 0.10, rv: 0.19, w: 0.88, biome: BIOMES.ENCHANTED },
        { u: 0.44, v: 0.32, ru: 0.13, rv: 0.16, w: 0.92, biome: BIOMES.MEADOW },
        { u: 0.52, v: 0.58, ru: 0.11, rv: 0.20, w: 0.89, biome: BIOMES.DESERT },
        { u: 0.69, v: 0.36, ru: 0.15, rv: 0.18, w: 0.94, biome: isFantasy ? BIOMES.ENCHANTED : BIOMES.MEADOW },
        { u: 0.83, v: 0.66, ru: 0.10, rv: 0.14, w: 0.86, biome: BIOMES.DESERT },
        { u: 0.94, v: 0.38, ru: 0.09, rv: 0.15, w: 0.84, biome: isFantasy ? BIOMES.CURSED : BIOMES.TUNDRA },
        { u: 0.34, v: 0.17, ru: 0.12, rv: 0.09, w: 0.82, biome: BIOMES.TUNDRA },
        { u: 0.62, v: 0.86, ru: 0.20, rv: 0.08, w: 0.84, biome: BIOMES.TUNDRA },
      ];

      // 4 floodable inland dry valleys below sea level (player can dig a canal to flood them!)
      const basins = [
        { u: 0.45, v: 0.34, r: 0.022 },
        { u: 0.70, v: 0.38, r: 0.024 },
        { u: 0.15, v: 0.36, r: 0.020 },
        { u: 0.53, v: 0.56, r: 0.020 },
      ];

      for (let y = 0; y < MAP_H; y++) {
        const v = (y + 0.5) / MAP_H;
        const lat = Math.abs(v - 0.5) * 2;
        const rowOff = y * MAP_W;
        for (let x = 0; x < MAP_W; x++) {
          const u = (x + 0.5) / MAP_W;
          let shape = 0, domBiome = BIOMES.MEADOW, bestW = -1;
          for (let k = 0; k < continents.length; k++) {
            const c = continents[k];
            let du = Math.abs(u - c.u);
            if (du > 0.5) du = 1 - du;
            const d = Math.hypot(du / c.ru, (v - c.v) / c.rv);
            const val = c.w * Math.max(0, 1 - d * d);
            if (val > shape) shape = val;
            if (val > bestW) { bestW = val; domBiome = c.biome; }
          }

          // Polar ocean border near north pole, ice sheet near south
          const polarFade = v < 0.05 ? v / 0.05 : 1.0;
          const n = fbmPeriodic(u, v, seed);
          const ridge = 1.0 - Math.abs(smoothNoisePeriodic(u * 40, v * 20, 40, seed + 313) * 2 - 1);
          const mountainBoost = ridge > 0.76 ? (ridge - 0.76) * 1.45 * shape : 0;

          let hFloat = (shape * 0.82 + n * 0.52 + mountainBoost - 0.30) * polarFade;

          for (let b = 0; b < basins.length; b++) {
            let du = Math.abs(u - basins[b].u);
            if (du > 0.5) du = 1 - du;
            const bd = Math.hypot(du, v - basins[b].v) / basins[b].r;
            if (bd < 1.0) hFloat -= (1 - bd * bd) * 0.24;
          }

          const h = clamp(Math.round(hFloat * 245), 8, 252);
          const id = rowOff + x;
          this.height[id] = h;

          if (lat > 0.78) domBiome = BIOMES.TUNDRA;
          else if (lat < 0.16 && domBiome === BIOMES.MEADOW) domBiome = isFantasy ? BIOMES.ENCHANTED : BIOMES.DESERT;
          this.biomes[id] = domBiome;

          if (h > sl + 10 && h < 224) {
            const dh = hash2(x, y, seed + 509);
            if (h > 154 && dh > 0.960) {
              this.deposits[id] = dh > 0.988 ? DEPOSITS.GOLD : dh > 0.974 ? DEPOSITS.COAL : DEPOSITS.IRON;
            } else if (h > 106 && dh > 0.992) {
              this.deposits[id] = (domBiome === BIOMES.ENCHANTED || domBiome === BIOMES.CURSED) ? DEPOSITS.CRYSTAL : (dh > 0.996 ? DEPOSITS.GOLD : DEPOSITS.IRON);
            }
          }

          if (h > sl + 8 && h < 174 && this.deposits[id] === 0) {
            const tProb = domBiome === BIOMES.DESERT ? 0.92 : domBiome === BIOMES.ENCHANTED ? 0.64 : 0.76;
            if (hash2(x, y, seed + 99) > tProb) {
              this.trees[id] = hash2(x, y, seed + 131) > 0.84 ? 3 : 2;
            }
          }
        }
      }
    }

    // Ultra-fast Int32Array BFS ocean flood with 360-degree X wrap-around (temp queue freed by GC after fill!)
    floodOceanFromEdges() {
      this.water.fill(0);
      const q = new Int32Array(MAP_W * MAP_H);
      const sl = this.seaLevel;
      const visited = new Uint8Array(MAP_W * MAP_H);
      let head = 0, tail = 0;

      const push = (id) => {
        if (!visited[id] && this.height[id] <= sl) {
          visited[id] = 1;
          q[tail++] = id;
        }
      };

      // Seed from North & South edges + known deep ocean basins (Pacific/Atlantic/Indian/Arctic)
      for (let x = 0; x < MAP_W; x++) {
        push(x);
        push((MAP_H - 1) * MAP_W + x);
      }
      // Also seed very deep ocean tiles (h <= sl - 24) so oceans always connect cleanly
      for (let y = 8; y < MAP_H - 8; y += 16) {
        const row = y * MAP_W;
        for (let x = 8; x < MAP_W; x += 16) {
          if (this.height[row + x] <= sl - 22) push(row + x);
        }
      }

      const hArr = this.height;
      const wArr = this.water;
      const trArr = this.trees;
      const whArr = this.wheat;
      const rdArr = this.road;

      while (head < tail) {
        const id = q[head++];
        const h = hArr[id];
        wArr[id] = h < sl - 20 ? 2 : 1;
        trArr[id] = 0;
        whArr[id] = 0;
        if (rdArr[id] !== ROADS.BRIDGE) rdArr[id] = 0;

        const y = (id / MAP_W) | 0;
        const x = id - y * MAP_W;
        const row = y * MAP_W;

        const lx = x === 0 ? MAP_W - 1 : x - 1;
        const rx = x === MAP_W - 1 ? 0 : x + 1;
        push(row + lx);
        push(row + rx);
        if (y > 0) push(id - MAP_W);
        if (y + 1 < MAP_H) push(id + MAP_W);
      }
    }

    // Compute RGB pixel for 1 downsampled globe pixel (gx, gy) mapped from 3072x1536 world tile (x, y)
    _writePlanetPixel(gOff, x, y, civRgbTable) {
      const id = y * MAP_W + x;
      const o = gOff * 4;
      const rgba = this.planetRgba;
      const w = this.water[id];
      const h = this.height[id];
      const sl = this.seaLevel;

      let r, g, b;

      if (w > 0) {
        // Rich Earth bathymetry gradient (deep ocean cobalt -> continental shelf turquoise!)
        const depth = clamp((sl - h) / Math.max(1, sl), 0, 1);
        r = Math.round(28 - depth * 22);
        g = Math.round(108 - depth * 78);
        b = Math.round(158 - depth * 86);
        // Subtle bridge highlight on globe
        if (this.road[id] === ROADS.BRIDGE) { r = 185; g = 175; b = 152; }
      } else {
        const bm = BIOME_META[this.biomes[id]] || BIOME_META[0];
        if (h < sl + 5) {
          r = 204; g = 186; b = 136; // Sandy beach
        } else if (h >= 224) {
          r = 236; g = 244; b = 252; // Alpine snow peaks
        } else if (h >= 194) {
          r = 122; g = 126; b = 136; // Mountain rock
        } else {
          const t = clamp((h - sl) / 110, 0, 1);
          r = bm.low[0] + (bm.mid[0] - bm.low[0]) * t;
          g = bm.low[1] + (bm.mid[1] - bm.low[1]) * t;
          b = bm.low[2] + (bm.mid[2] - bm.low[2]) * t;
          if (this.trees[id] > 0) {
            r *= 0.78; g *= 0.86; b *= 0.78;
          }
          if (this.wheat[id] > 18) {
            r = r * 0.45 + 115; g = g * 0.45 + 98; b = b * 0.45 + 34;
          }
        }

        // Subtle NW directional hillshade for crisp 3D topography on globe & map
        const lx = x === 0 ? MAP_W - 1 : x - 1;
        const uy = y > 0 ? y - 1 : y;
        const slope = (h - this.height[y * MAP_W + lx]) + (h - this.height[uy * MAP_W + x]);
        const shade = clamp(1 + slope * 0.015, 0.68, 1.32);
        r *= shade; g *= shade; b *= shade;

        // Roads & Railways subtly visible from orbit!
        const rd = this.road[id];
        if (rd === ROADS.RAIL) { r = 165; g = 172; b = 186; }
        else if (rd === ROADS.PAVED) { r = 134; g = 136; b = 144; }
        else if (rd === ROADS.DIRT) { r = r * 0.6 + 62; g = g * 0.6 + 48; b = b * 0.6 + 32; }

        // Ash / Lava / Surface Floodwater overlays
        const ash = this.ash[id];
        if (ash > 15) {
          const a = ash / 255 * 0.65;
          r = r * (1 - a) + 46 * a; g = g * (1 - a) + 42 * a; b = b * (1 - a) + 48 * a;
        }
        const sw = this.surfaceWater[id];
        if (sw > 12) {
          const a = Math.min(0.85, sw / 255);
          r = r * (1 - a) + 36 * a; g = g * (1 - a) + 132 * a; b = b * (1 - a) + 216 * a;
        }
        const lv = this.lava[id];
        if (lv > 8) {
          r = 255; g = clamp(90 + (lv >> 1), 90, 235); b = 24;
        }

        // Crisp country territory tint + bright national border outline!
        const ow = this.owner[id];
        if (ow >= 0 && civRgbTable && civRgbTable[ow]) {
          const c = civRgbTable[ow];
          const rx = x === MAP_W - 1 ? 0 : x + 1;
          const dy = y + 1 < MAP_H ? y + 1 : y;
          const isBorder =
            this.owner[y * MAP_W + lx] !== ow ||
            this.owner[y * MAP_W + rx] !== ow ||
            this.owner[uy * MAP_W + x] !== ow ||
            this.owner[dy * MAP_W + x] !== ow;
          const blend = isBorder ? 0.68 : 0.16;
          r = r * (1 - blend) + c[0] * blend;
          g = g * (1 - blend) + c[1] * blend;
          b = b * (1 - blend) + c[2] * blend;
        }
      }

      rgba[o] = r < 0 ? 0 : r > 255 ? 255 : r | 0;
      rgba[o + 1] = g < 0 ? 0 : g > 255 ? 255 : g | 0;
      rgba[o + 2] = b < 0 ? 0 : b > 255 ? 255 : b | 0;
      rgba[o + 3] = 255;
    }

    buildCivRgbTable(civs) {
      if (!civs || !civs.length) return null;
      const tbl = new Array(civs.length);
      for (let i = 0; i < civs.length; i++) {
        tbl[i] = hexToRgb(civs[i].color);
      }
      return tbl;
    }

    bakePlanetChunkRgba(cx, cy, civRgbTable) {
      const step = Math.round(MAP_W / GLOBE_W); // 2
      const gx0 = (cx * CHUNK_TILES) / step;
      const gy0 = (cy * CHUNK_TILES) / step;
      const gChunk = CHUNK_TILES / step; // 32
      for (let ly = 0; ly < gChunk; ly++) {
        const gy = gy0 + ly;
        if (gy >= GLOBE_H) break;
        const y = gy * step;
        const gRow = gy * GLOBE_W;
        for (let lx = 0; lx < gChunk; lx++) {
          const gx = gx0 + lx;
          if (gx >= GLOBE_W) break;
          this._writePlanetPixel(gRow + gx, gx * step, y, civRgbTable);
        }
      }
    }

    bakeAllPlanetRgba(civs) {
      const tbl = this.buildCivRgbTable(civs);
      const step = Math.round(MAP_W / GLOBE_W); // 2
      for (let gy = 0; gy < GLOBE_H; gy++) {
        const y = gy * step;
        const gRow = gy * GLOBE_W;
        for (let gx = 0; gx < GLOBE_W; gx++) {
          this._writePlanetPixel(gRow + gx, gx * step, y, tbl);
        }
      }
      this.dirtyGlobeChunks.fill(0);
      this.planetFullDirty = true;
    }

    // Build road / rail / bridge tile (Transport Tycoon!)
    buildRoad(tx, ty, roadType) {
      if (ty < 0 || ty >= MAP_H) return false;
      const x = wrapX(tx);
      const id = ty * MAP_W + x;
      if (this.lava[id] > 0) return false;
      if (this.water[id] > 0) {
        // Bridges can span shallow/medium water!
        if (roadType === ROADS.BRIDGE || roadType === ROADS.RAIL || roadType === ROADS.PAVED) {
          this.road[id] = ROADS.BRIDGE;
          this.markChunkDirtyTile(x, ty);
          return true;
        }
        return false;
      }
      // Never downgrade rail to dirt automatically unless explicitly building higher tier
      if (roadType >= this.road[id] || roadType === ROADS.NONE) {
        this.road[id] = roadType;
        this.trees[id] = 0;
        this.markChunkDirtyTile(x, ty);
        return true;
      }
      return false;
    }

    // Real-time incremental hydrology wave with 360-degree wrap-around!
    stepHydrology(maxSteps) {
      const budget = maxSteps || 450;
      const sl = this.seaLevel;
      let processed = 0;
      while (this.waterQueue.length > 0 && processed < budget) {
        const id = this.waterQueue.shift();
        processed++;
        if (this.water[id] > 0 || this.height[id] > sl) continue;

        const y = (id / MAP_W) | 0;
        const x = id - y * MAP_W;
        const row = y * MAP_W;
        const lx = x === 0 ? MAP_W - 1 : x - 1;
        const rx = x === MAP_W - 1 ? 0 : x + 1;

        const hasWaterNbr =
          y === 0 || y === MAP_H - 1 ||
          this.water[row + lx] > 0 || this.water[row + rx] > 0 ||
          this.water[id - MAP_W] > 0 || this.water[id + MAP_W] > 0;
        if (!hasWaterNbr) continue;

        this.water[id] = this.height[id] < sl - 20 ? 2 : 1;
        this.trees[id] = 0;
        this.wheat[id] = 0;
        if (this.road[id] !== ROADS.BRIDGE) this.road[id] = 0;
        this.lava[id] = 0;
        this.markChunkDirtyTile(x, y);

        if (this.water[row + lx] === 0 && this.height[row + lx] <= sl) this.waterQueue.push(row + lx);
        if (this.water[row + rx] === 0 && this.height[row + rx] <= sl) this.waterQueue.push(row + rx);
        if (y > 0 && this.water[id - MAP_W] === 0 && this.height[id - MAP_W] <= sl) this.waterQueue.push(id - MAP_W);
        if (y + 1 < MAP_H && this.water[id + MAP_W] === 0 && this.height[id + MAP_W] <= sl) this.waterQueue.push(id + MAP_W);
      }
    }

    // Gravity-driven volcano lava flow (wrap-around aware)
    stepLava(dt) {
      for (let i = 0; i < this.volcanoes.length; i++) {
        const v = this.volcanoes[i];
        v.cd -= dt;
        if (v.cd <= 0) {
          v.cd = 1.6 + Math.random() * 1.4;
          const id = this.idx(v.tx, v.ty);
          this.lava[id] = 240;
          if (!this.lavaActive.includes(id)) this.lavaActive.push(id);
          this.markChunkDirtyTile(v.tx, v.ty);
        }
      }

      if (this.lavaActive.length === 0) return;
      const nextActive = [];
      const seen = new Set();
      const budget = Math.min(this.lavaActive.length, 180);

      for (let i = 0; i < budget; i++) {
        const id = this.lavaActive[i];
        const lv = this.lava[id];
        const y = (id / MAP_W) | 0;
        const x = id - y * MAP_W;
        if (lv <= 12) {
          this.lava[id] = 0;
          this.ash[id] = 220;
          this.height[id] = clamp(this.height[id] + 5, 10, 250);
          this.markChunkDirtyTile(x, y);
          continue;
        }

        const curH = this.height[id];
        let bestNbr = -1, bestH = curH + 2;
        const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (let d = 0; d < 4; d++) {
          const ny = y + dirs[d][1];
          if (ny < 0 || ny >= MAP_H) continue;
          const nx = wrapX(x + dirs[d][0]);
          const nid = ny * MAP_W + nx;
          if (this.height[nid] < bestH && this.lava[nid] < lv - 20) {
            bestH = this.height[nid];
            bestNbr = nid;
          }
        }

        if (bestNbr >= 0) {
          const ny = (bestNbr / MAP_W) | 0;
          const nx = bestNbr - ny * MAP_W;
          if (this.water[bestNbr] > 0) {
            this.height[bestNbr] = Math.max(this.height[bestNbr], this.seaLevel + 8);
            this.water[bestNbr] = 0;
            this.ash[bestNbr] = 240;
            this.lava[bestNbr] = 0;
            this.markChunkDirtyTile(nx, ny);
          } else {
            this.lava[bestNbr] = Math.max(this.lava[bestNbr], lv - 22);
            this.trees[bestNbr] = 0;
            this.wheat[bestNbr] = 0;
            this.ash[bestNbr] = 200;
            this.markChunkDirtyTile(nx, ny);
            if (!seen.has(bestNbr)) { seen.add(bestNbr); nextActive.push(bestNbr); }
          }
        }

        this.lava[id] = Math.max(0, lv - Math.round(28 * dt + 4));
        this.markChunkDirtyTile(x, y);
        if (this.lava[id] > 0 && !seen.has(id)) { seen.add(id); nextActive.push(id); }
      }
      for (let i = budget; i < this.lavaActive.length; i++) {
        if (!seen.has(this.lavaActive[i])) nextActive.push(this.lavaActive[i]);
      }
      this.lavaActive = nextActive;
    }

    spawnFloodWave(tx0, ty0, radius, amount) {
      const r = Math.max(4, Math.round(radius || 14));
      const amt = amount || 220;
      for (let dy = -r; dy <= r; dy++) {
        const y = ty0 + dy;
        if (y < 0 || y >= MAP_H) continue;
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r * r) continue;
          const x = wrapX(tx0 + dx);
          const id = y * MAP_W + x;
          if (this.water[id] === 0) {
            this.surfaceWater[id] = Math.min(255, Math.max(this.surfaceWater[id], amt));
            if (this.floodActive.length < 3000) this.floodActive.push(id);
            this.markChunkDirtyTile(x, y);
          }
        }
      }
    }

    stepSurfaceWater(dt) {
      if (this.floodActive.length === 0) return;
      const next = [];
      const seen = new Set();
      const budget = Math.min(this.floodActive.length, 320);

      for (let i = 0; i < budget; i++) {
        const id = this.floodActive[i];
        const sw = this.surfaceWater[id];
        const y = (id / MAP_W) | 0;
        const x = id - y * MAP_W;
        if (sw <= 8 || this.water[id] > 0) {
          this.surfaceWater[id] = 0;
          this.markChunkDirtyTile(x, y);
          continue;
        }
        const curEff = this.height[id] + (sw >> 4);
        let bestNbr = -1, bestEff = curEff - 1;
        const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (let d = 0; d < 4; d++) {
          const ny = y + dirs[d][1];
          if (ny < 0 || ny >= MAP_H) continue;
          const nx = wrapX(x + dirs[d][0]);
          const nid = ny * MAP_W + nx;
          const nEff = this.height[nid] + (this.surfaceWater[nid] >> 4);
          if (nEff < bestEff) { bestEff = nEff; bestNbr = nid; }
        }

        if (bestNbr >= 0) {
          const ny = (bestNbr / MAP_W) | 0;
          const nx = bestNbr - ny * MAP_W;
          if (this.lava[bestNbr] > 0) {
            this.lava[bestNbr] = 0;
            this.ash[bestNbr] = 220;
            this.height[bestNbr] = clamp(this.height[bestNbr] + 4, 10, 250);
          } else if (this.water[bestNbr] === 0) {
            const transfer = Math.min(sw, Math.max(18, (curEff - bestEff) * 6));
            this.surfaceWater[bestNbr] = Math.min(255, this.surfaceWater[bestNbr] + transfer);
            this.surfaceWater[id] = Math.max(0, sw - transfer);
            this.wheat[bestNbr] = 0;
            this.markChunkDirtyTile(nx, ny);
            if (!seen.has(bestNbr)) { seen.add(bestNbr); next.push(bestNbr); }
          } else {
            this.surfaceWater[id] = Math.max(0, sw - 45);
          }
        } else {
          this.surfaceWater[id] = Math.max(0, sw - Math.round(16 * dt + 1));
        }
        this.markChunkDirtyTile(x, y);
        if (this.surfaceWater[id] > 8 && !seen.has(id)) { seen.add(id); next.push(id); }
      }
      for (let i = budget; i < this.floodActive.length; i++) {
        if (!seen.has(this.floodActive[i])) next.push(this.floodActive[i]);
      }
      this.floodActive = next;
    }

    spawnMeteor(tx, ty, radius) {
      this.meteors.push({
        x: wrapX(tx + 55), y: Math.max(2, ty - 70),
        tx: wrapX(tx), ty: clamp(ty, 4, MAP_H - 4), age: 0, life: 0.72, r: radius || 12,
      });
    }

    impactCrater(tx0, ty0, radius) {
      const r = Math.max(5, Math.round(radius));
      const rimR = r + 3;
      for (let dy = -rimR; dy <= rimR; dy++) {
        const y = ty0 + dy;
        if (y < 0 || y >= MAP_H) continue;
        for (let dx = -rimR; dx <= rimR; dx++) {
          const d = Math.hypot(dx, dy);
          if (d > rimR) continue;
          const x = wrapX(tx0 + dx);
          const id = y * MAP_W + x;
          this.trees[id] = 0;
          this.wheat[id] = 0;
          this.road[id] = 0;
          if (d < r * 0.72) {
            const depth = Math.round((1 - d / (r * 0.72)) * 46);
            this.height[id] = clamp(this.height[id] - depth, 14, 240);
            this.ash[id] = 240;
            if (d < r * 0.34 && this.water[id] === 0) {
              this.lava[id] = 230;
              if (!this.lavaActive.includes(id)) this.lavaActive.push(id);
            }
            if (this.height[id] <= this.seaLevel) this.waterQueue.push(id);
          } else {
            const rimBoost = Math.round(Math.sin(((d - r * 0.72) / (rimR - r * 0.72)) * Math.PI) * 20);
            this.height[id] = clamp(this.height[id] + rimBoost, 10, 248);
            this.ash[id] = Math.max(this.ash[id], 170);
            if (this.height[id] > this.seaLevel) this.water[id] = 0;
          }
          this.markChunkDirtyTile(x, y);
        }
      }
      this.stepHydrology(900);
    }

    spawnTornado(tx, ty) {
      const ang = Math.random() * Math.PI * 2;
      this.tornadoes.push({
        x: wrapX(tx), y: clamp(ty, 10, MAP_H - 10),
        vx: Math.cos(ang) * 16, vy: Math.sin(ang) * 16,
        r: 13, age: 0, life: 18, fiery: false,
      });
      if (this.tornadoes.length > 6) this.tornadoes.shift();
    }

    sculptHeight(tx0, ty0, radius, delta) {
      const r = Math.max(2, Math.round(radius));
      const sl = this.seaLevel;
      for (let dy = -r; dy <= r; dy++) {
        const y = ty0 + dy;
        if (y < 0 || y >= MAP_H) continue;
        for (let dx = -r; dx <= r; dx++) {
          const d = Math.hypot(dx, dy);
          if (d > r) continue;
          const x = wrapX(tx0 + dx);
          const id = y * MAP_W + x;
          const falloff = 1 - (d / (r + 0.5));
          const nextH = clamp(Math.round(this.height[id] + delta * falloff), 8, 252);
          this.height[id] = nextH;

          if (nextH > sl && this.water[id] > 0) {
            this.water[id] = 0;
          } else if (nextH <= sl && this.water[id] === 0) {
            this.waterQueue.push(id);
          } else if (this.water[id] > 0) {
            this.water[id] = nextH < sl - 20 ? 2 : 1;
          }
          if (nextH > 224) { this.trees[id] = 0; this.wheat[id] = 0; }
          this.markChunkDirtyTile(x, y);
        }
      }
      this.stepHydrology(900);
    }

    flattenPlateau(tx0, ty0, radius) {
      if (ty0 < 0 || ty0 >= MAP_H) return;
      const targetH = clamp(this.height[this.idx(tx0, ty0)], this.seaLevel + 8, 200);
      const r = Math.max(3, Math.round(radius));
      for (let dy = -r; dy <= r; dy++) {
        const y = ty0 + dy;
        if (y < 0 || y >= MAP_H) continue;
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r * r) continue;
          const x = wrapX(tx0 + dx);
          const id = y * MAP_W + x;
          this.height[id] = Math.round(this.height[id] * 0.35 + targetH * 0.65);
          if (this.height[id] > this.seaLevel) this.water[id] = 0;
          this.markChunkDirtyTile(x, y);
        }
      }
    }

    digCanal(tx0, ty0, radius) {
      const r = Math.max(2, Math.round(radius));
      const targetH = Math.max(24, this.seaLevel - 16);
      for (let dy = -r; dy <= r; dy++) {
        const y = ty0 + dy;
        if (y < 0 || y >= MAP_H) continue;
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r * r) continue;
          const x = wrapX(tx0 + dx);
          const id = y * MAP_W + x;
          this.height[id] = Math.min(this.height[id], targetH);
          this.trees[id] = 0;
          this.wheat[id] = 0;
          this.road[id] = 0;
          this.waterQueue.push(id);
          this.markChunkDirtyTile(x, y);
        }
      }
      this.stepHydrology(1600);
    }

    adjustSeaLevel(delta) {
      this.seaLevel = clamp(this.seaLevel + delta, 42, 136);
      this.floodOceanFromEdges();
      this.markAllDirty();
      return this.seaLevel;
    }

    createVolcano(tx0, ty0) {
      const r = 10;
      const cx = wrapX(tx0), cy = clamp(ty0, 10, MAP_H - 10);
      for (let dy = -r; dy <= r; dy++) {
        const y = cy + dy;
        if (y < 0 || y >= MAP_H) continue;
        for (let dx = -r; dx <= r; dx++) {
          const d = Math.hypot(dx, dy);
          if (d > r) continue;
          const x = wrapX(cx + dx);
          const id = y * MAP_W + x;
          this.water[id] = 0;
          this.trees[id] = 0;
          this.wheat[id] = 0;
          this.height[id] = clamp(Math.round(240 - d * 12), this.seaLevel + 12, 248);
          this.ash[id] = Math.round(240 * (1 - d / r));
          if (d < 2.3) {
            this.lava[id] = 255;
            if (!this.lavaActive.includes(id)) this.lavaActive.push(id);
          }
          this.markChunkDirtyTile(x, y);
        }
      }
      this.volcanoes.push({ tx: cx, ty: cy, cd: 0.5 });
      if (this.volcanoes.length > 10) this.volcanoes.shift();
    }

    paintBiome(tx0, ty0, radius, biomeId) {
      const r = Math.max(3, Math.round(radius));
      for (let dy = -r; dy <= r; dy++) {
        const y = ty0 + dy;
        if (y < 0 || y >= MAP_H) continue;
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r * r) continue;
          const x = wrapX(tx0 + dx);
          const id = y * MAP_W + x;
          if (this.water[id] === 0) {
            this.biomes[id] = biomeId;
            this.markChunkDirtyTile(x, y);
          }
        }
      }
    }

    plantForest(tx0, ty0, radius) {
      const r = Math.max(3, Math.round(radius));
      for (let dy = -r; dy <= r; dy++) {
        const y = ty0 + dy;
        if (y < 0 || y >= MAP_H) continue;
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r * r) continue;
          const x = wrapX(tx0 + dx);
          const id = y * MAP_W + x;
          if (this.water[id] === 0 && this.height[id] < 190 && this.lava[id] === 0 && this.trees[id] === 0 && Math.random() < 0.45) {
            this.trees[id] = Math.random() < 0.3 ? 3 : 2;
            this.ash[id] = Math.max(0, this.ash[id] - 120);
            this.markChunkDirtyTile(x, y);
          }
        }
      }
    }

    findLandNear(cx, cy, maxR) {
      const lim = maxR || 110;
      for (let r = 0; r < lim; r += 2) {
        for (let a = 0; a < 24; a++) {
          const ang = (a / 24) * Math.PI * 2;
          const x = wrapX(Math.round(cx + Math.cos(ang) * r));
          const y = Math.round(cy + Math.sin(ang) * r);
          if (y >= 12 && y < MAP_H - 12 && this.isWalkable(x, y)) {
            const h = this.height[y * MAP_W + x];
            if (h > this.seaLevel + 7 && h < 196) return { tx: x, ty: y };
          }
        }
      }
      return { tx: wrapX(Math.round(cx)), ty: clamp(Math.round(cy), 20, MAP_H - 20) };
    }

    findCoastNear(cx, cy) {
      for (let r = 6; r < 120; r += 2) {
        for (let a = 0; a < 28; a++) {
          const ang = (a / 28) * Math.PI * 2;
          const x = wrapX(Math.round(cx + Math.cos(ang) * r));
          const y = Math.round(cy + Math.sin(ang) * r);
          if (y < 8 || y >= MAP_H - 8 || !this.isWalkable(x, y)) continue;
          if (this.isWater(x + 2, y) || this.isWater(x - 2, y) || this.isWater(x, y + 2) || this.isWater(x, y - 2)) {
            return { tx: x, ty: y };
          }
        }
      }
      return null;
    }

    claimTerritory(cx, cy, radius, civIndex) {
      const r = Math.round(radius);
      for (let dy = -r; dy <= r; dy++) {
        const y = cy + dy;
        if (y < 0 || y >= MAP_H) continue;
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r * r) continue;
          const x = wrapX(cx + dx);
          const id = y * MAP_W + x;
          if (this.water[id] === 0 && this.owner[id] !== civIndex) {
            this.owner[id] = civIndex;
            this.markChunkDirtyTile(x, y);
          }
        }
      }
    }
  }

  CE.TerrainEngine = TerrainEngine;
})(window);
