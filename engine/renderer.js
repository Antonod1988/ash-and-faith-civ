// ASH & FAITH v7: PLANET ENGINE — Google-Earth Lazy LRU Chunk Renderer + SimCity + Steam Trains + 5-Stage Wonders
// Renders a 2048x1024 (8192x4096 px) planet at 60 FPS using a 48-entry LRU Tile Cache (bakes ONLY visible chunks!),
// crisp Transport Tycoon railways/bridges/multi-car steam trains, SimCity street-zoom skyscrapers/stations/smog,
// 5-Stage Zeus/Poseidon Wonders, Living Oceans (fish/whales/Kraken/boats), and Weather Cyclones!
(function (global) {
  'use strict';

  const CE = (global.CivEngine = global.CivEngine || {});
  const {
    MAP_W, MAP_H, TILE, CHUNK_TILES, CHUNKS_X, CHUNKS_Y, BUF_W, BUF_H, GLOBE_W, GLOBE_H,
    BIOME_META, DEPOSITS, GOVERNMENTS, ROLES, TASKS, TRAIT_BITS, CARRY, ROADS,
    clamp, wrapX,
  } = CE;

  function hexToRgb(hex) {
    const h = String(hex || '#888888').replace('#', '');
    const n = parseInt(h.length === 3 ? h.replace(/(.)/g, '$1$1') : h, 16) || 0x888888;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  class WorldRenderer {
    constructor() {
      // Google-Earth Lazy LRU Cache (140 64x64 chunks = ~35 MB total -> zero cache thrash on Giant 4x/Titan 7x!)
      this.maxCachedChunks = 140;
      this.chunkCache = new Map(); // key = cy*CHUNKS_X + cx -> { cx, cy, x0, y0, canvas, ctx, img }
      this.pool = [];

      // Fast 200x100 Planetary Minimap (equirectangular 2:1 aspect matching 2048x1024!)
      this.miniW = 200;
      this.miniH = 100;
      this.miniCanvas = document.createElement('canvas');
      this.miniCanvas.width = this.miniW;
      this.miniCanvas.height = this.miniH;
      this.miniCtx = this.miniCanvas.getContext('2d');
      this.miniImg = this.miniCtx.createImageData(this.miniW, this.miniH);
      this.miniTimer = 0;
      this.showBorders = true;
    }

    invalidateAll() {
      this.chunkCache.clear();
      this.miniTimer = 0;
    }

    _acquireChunk(cx, cy) {
      let entry = this.pool.pop();
      if (!entry) {
        const c = document.createElement('canvas');
        c.width = CHUNK_TILES * TILE;
        c.height = CHUNK_TILES * TILE;
        const ctx = c.getContext('2d');
        entry = { canvas: c, ctx, img: ctx.createImageData(c.width, c.height) };
      }
      entry.cx = cx;
      entry.cy = cy;
      entry.x0 = cx * CHUNK_TILES;
      entry.y0 = cy * CHUNK_TILES;
      return entry;
    }

    _getChunk(cx, cy, world, bakeBudgetRef) {
      const key = cy * CHUNKS_X + cx;
      const ter = world.terrain;
      let entry = this.chunkCache.get(key);

      if (entry) {
        // Refresh LRU order
        this.chunkCache.delete(key);
        this.chunkCache.set(key, entry);
        if (ter.dirtyChunks[key] && bakeBudgetRef.left > 0) {
          ter.dirtyChunks[key] = 0;
          this.bakeChunk(entry, world);
          bakeBudgetRef.left--;
        }
        return entry;
      }

      // Evict oldest chunk if cache full
      if (this.chunkCache.size >= this.maxCachedChunks) {
        const oldestKey = this.chunkCache.keys().next().value;
        const old = this.chunkCache.get(oldestKey);
        this.chunkCache.delete(oldestKey);
        this.pool.push(old);
      }

      entry = this._acquireChunk(cx, cy);
      ter.dirtyChunks[key] = 0;
      this.bakeChunk(entry, world);
      bakeBudgetRef.left--;
      this.chunkCache.set(key, entry);
      return entry;
    }

    // Crisp 4px/tile pixel baker for a 64x64 chunk (Hillshading, Borders, Roads, Iron Railways, Bridges, Deposits, Trees!)
    bakeChunk(chunk, world) {
      const ter = world.terrain;
      const img = chunk.img;
      const data = img.data;
      const pw = chunk.canvas.width;
      const sl = ter.seaLevel;
      const civRgb = world.civs.map((c) => hexToRgb(c.color));

      for (let ly = 0; ly < CHUNK_TILES; ly++) {
        const y = chunk.y0 + ly;
        if (y >= MAP_H) break;
        const rowOff = y * MAP_W;
        for (let lx = 0; lx < CHUNK_TILES; lx++) {
          const x = chunk.x0 + lx;
          if (x >= MAP_W) break;
          const id = rowOff + x;
          const h = ter.height[id];
          const wVal = ter.water[id];
          const lv = ter.lava[id];
          const sw = ter.surfaceWater[id];
          const rd = ter.road[id];
          const bm = BIOME_META[ter.biomes[id]] || BIOME_META[0];

          const lxPrev = x === 0 ? MAP_W - 1 : x - 1;
          const hNW = y > 0 ? ter.height[(y - 1) * MAP_W + lxPrev] : h;
          const hW = ter.height[rowOff + lxPrev];
          const shade = clamp((h - hNW) * 2.1 + (h - hW) * 0.9, -46, 46);
          const alt = ((x * 7 + y * 13) & 1) ? 4 : -4;

          let r, g, b;
          if (lv > 20) {
            r = 255; g = clamp(75 + (lv >> 1), 75, 215); b = 24;
          } else if (wVal > 0) {
            const depth = clamp((sl - h) / 48, 0, 1);
            r = Math.round(28 - depth * 18);
            g = Math.round(88 - depth * 56);
            b = Math.round(136 - depth * 72);
          } else if (sw > 25) {
            r = 46; g = 132 + (sw >> 3); b = 212;
          } else if (h >= 224) {
            r = clamp(220 + shade, 155, 252);
            g = clamp(230 + shade, 165, 254);
            b = clamp(242 + shade, 178, 255);
          } else if (h >= 188) {
            r = clamp(116 + shade + alt, 52, 185);
            g = clamp(122 + shade + alt, 56, 192);
            b = clamp(136 + shade + alt, 64, 206);
          } else if (h <= sl + 6) {
            r = clamp(184 + shade * 0.6 + alt, 95, 224);
            g = clamp(166 + shade * 0.6 + alt, 85, 208);
            b = clamp(118 + shade * 0.6 + alt, 62, 160);
          } else {
            const pal = h < sl + 22 ? bm.low : h < 152 ? bm.mid : bm.high;
            r = clamp(pal[0] + shade + alt, 18, 240);
            g = clamp(pal[1] + shade + alt, 18, 245);
            b = clamp(pal[2] + shade + alt, 18, 245);
          }

          const ash = ter.ash[id];
          if (ash > 20 && wVal === 0 && lv <= 20) {
            const k = ash / 255;
            r = Math.round(r * (1 - k * 0.72) + 38 * k * 0.72);
            g = Math.round(g * (1 - k * 0.72) + 35 * k * 0.72);
            b = Math.round(b * (1 - k * 0.72) + 44 * k * 0.72);
          }

          if (rd === ROADS.DIRT && wVal === 0) { r = 138; g = 112; b = 78; }
          else if (rd === ROADS.PAVED && wVal === 0) { r = 104; g = 110; b = 124; }
          else if (rd === ROADS.RAIL && wVal === 0) { r = 84; g = 68; b = 52; }
          else if (rd === ROADS.BRIDGE) { r = 152; g = 134; b = 104; }

          const wh = ter.wheat[id];
          if (wh > 15 && wVal === 0 && rd === 0) {
            if (wh > 65) { r = 228; g = 192; b = 78; }
            else { r = 132; g = 178; b = 68; }
          }

          const own = ter.owner[id];
          if (this.showBorders && own >= 0 && own < civRgb.length && wVal === 0) {
            const cRgb = civRgb[own];
            const rxNext = x === MAP_W - 1 ? 0 : x + 1;
            const isEdge =
              ter.owner[rowOff + lxPrev] !== own ||
              ter.owner[rowOff + rxNext] !== own ||
              (y > 0 && ter.owner[id - MAP_W] !== own) ||
              (y + 1 < MAP_H && ter.owner[id + MAP_W] !== own);
            const blend = isEdge ? 0.68 : 0.14;
            r = Math.round(r * (1 - blend) + cRgb[0] * blend);
            g = Math.round(g * (1 - blend) + cRgb[1] * blend);
            b = Math.round(b * (1 - blend) + cRgb[2] * blend);
          }

          // Fill 4x4 pixel tile block
          const px0 = lx * TILE, py0 = ly * TILE;
          for (let dy = 0; dy < TILE; dy++) {
            let pOff = ((py0 + dy) * pw + px0) * 4;
            for (let dx = 0; dx < TILE; dx++) {
              data[pOff] = r; data[pOff + 1] = g; data[pOff + 2] = b; data[pOff + 3] = 255;
              pOff += 4;
            }
          }

          // Crisp Iron Railway Twin-Track + Wooden Sleepers detail (4x4 tile!)
          if (rd === ROADS.RAIL || rd === ROADS.BRIDGE) {
            const setP = (ox, oy, rr, gg, bb) => {
              const pOff = ((py0 + oy) * pw + (px0 + ox)) * 4;
              data[pOff] = rr; data[pOff + 1] = gg; data[pOff + 2] = bb;
            };
            if (rd === ROADS.RAIL) {
              // Twin metallic silver-steel rails!
              setP(0, 1, 192, 204, 218); setP(1, 1, 192, 204, 218); setP(2, 1, 192, 204, 218); setP(3, 1, 192, 204, 218);
              setP(0, 3, 192, 204, 218); setP(1, 3, 192, 204, 218); setP(2, 3, 192, 204, 218); setP(3, 3, 192, 204, 218);
              setP(1, 2, 118, 86, 54); setP(3, 2, 118, 86, 54);
            } else {
              // Stone/wood bridge parapets!
              setP(0, 0, 218, 206, 178); setP(1, 0, 218, 206, 178); setP(2, 0, 218, 206, 178); setP(3, 0, 218, 206, 178);
              setP(0, 3, 96, 82, 62); setP(1, 3, 96, 82, 62); setP(2, 3, 96, 82, 62); setP(3, 3, 96, 82, 62);
            }
          }

          // Mineral Deposit Vein glints
          const dep = ter.deposits[id];
          if (dep > 0 && wVal === 0 && lv <= 20 && rd === 0) {
            const pOff = ((py0 + 1) * pw + (px0 + 1)) * 4;
            if (dep === DEPOSITS.GOLD) { data[pOff] = 255; data[pOff + 1] = 218; data[pOff + 2] = 74; }
            else if (dep === DEPOSITS.IRON) { data[pOff] = 198; data[pOff + 1] = 216; data[pOff + 2] = 238; }
            else if (dep === DEPOSITS.COAL) { data[pOff] = 28; data[pOff + 1] = 30; data[pOff + 2] = 36; }
            else if (dep === DEPOSITS.CRYSTAL) { data[pOff] = 112; data[pOff + 1] = 246; data[pOff + 2] = 255; }
          }

          // Baked Tree Canopy pixels
          const tr = ter.trees[id];
          if (tr > 0 && wVal === 0 && lv <= 20 && rd === 0) {
            const cDark = hexToRgb(bm.tree[0]);
            const cMid = hexToRgb(bm.tree[1]);
            const cHi = hexToRgb(bm.tree[2]);
            const setPx = (ox, oy, rgb) => {
              const pOff = ((py0 + oy) * pw + (px0 + ox)) * 4;
              data[pOff] = rgb[0]; data[pOff + 1] = rgb[1]; data[pOff + 2] = rgb[2];
            };
            setPx(0, 2, cDark); setPx(2, 2, cDark); setPx(1, 3, cDark);
            setPx(1, 0, cHi); setPx(0, 1, cMid); setPx(2, 1, cMid); setPx(1, 1, tr === 3 ? cHi : cMid);
          }
        }
      }
      chunk.ctx.putImageData(img, 0, 0);
    }

    rebuildMinimap(world) {
      const rgba = world.terrain.planetRgba;
      const dst = this.miniImg.data;
      const W = this.miniW, H = this.miniH;
      for (let my = 0; my < H; my++) {
        const sy = Math.floor((my / H) * GLOBE_H);
        const sRow = sy * GLOBE_W;
        for (let mx = 0; mx < W; mx++) {
          const sx = Math.floor((mx / W) * GLOBE_W);
          const sOff = (sRow + sx) * 4;
          const dOff = (my * W + mx) * 4;
          dst[dOff] = rgba[sOff];
          dst[dOff + 1] = rgba[sOff + 1];
          dst[dOff + 2] = rgba[sOff + 2];
          dst[dOff + 3] = 255;
        }
      }
      this.miniCtx.putImageData(this.miniImg, 0, 0);
    }

    render(ctx, canvasW, canvasH, world, cam, hoverTile, activePower) {
      // Camera transform from 8192x4096 surface pixel space -> screen space
      const fitScale = Math.min(canvasW / BUF_W, canvasH / BUF_H);
      const scale = fitScale * cam.zoom;
      const viewW = canvasW / scale;
      const viewH = canvasH / scale;

      // Wrap X smoothly across 360 degrees, clamp Y at poles!
      cam.x = ((cam.x % BUF_W) + BUF_W) % BUF_W;
      cam.y = clamp(cam.y, Math.min(BUF_H * 0.5, viewH * 0.5), Math.max(BUF_H * 0.5, BUF_H - viewH * 0.5));
      if (viewH >= BUF_H) cam.y = BUF_H * 0.5;

      const shakeX = (Math.random() - 0.5) * world.camShake * 2;
      const shakeY = (Math.random() - 0.5) * world.camShake * 2;
      const ox = Math.floor(canvasW * 0.5 - cam.x * scale + shakeX);
      const oy = Math.floor(canvasH * 0.5 - cam.y * scale + shakeY);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#061121';
      ctx.fillRect(0, 0, canvasW, canvasH);

      // Visible world-tile window (may cross X=0 or X=MAP_W!)
      const rawMinTX = Math.floor((-ox / scale) / TILE) - 2;
      const rawMaxTX = Math.ceil(((canvasW - ox) / scale) / TILE) + 2;
      const minTY = Math.max(0, Math.floor((-oy / scale) / TILE) - 2);
      const maxTY = Math.min(MAP_H - 1, Math.ceil(((canvasH - oy) / scale) / TILE) + 2);

      // Update minimap smoothly ~2 Hz
      this.miniTimer -= 0.016;
      if (this.miniTimer <= 0) {
        this.miniTimer = 0.5;
        this.rebuildMinimap(world);
      }

      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);
      ctx.imageSmoothingEnabled = false;

      // 1. Draw ONLY Visible Lazy LRU Terrain Chunks (with 360-deg horizontal wrap!)
      const minCX = Math.floor(rawMinTX / CHUNK_TILES);
      const maxCX = Math.floor(rawMaxTX / CHUNK_TILES);
      const minCY = Math.max(0, Math.floor(minTY / CHUNK_TILES));
      const maxCY = Math.min(CHUNKS_Y - 1, Math.floor(maxTY / CHUNK_TILES));
      const bakeBudget = { left: 28 }; // High budget for instant pan/landing!

      const chunkPx = CHUNK_TILES * TILE;
      for (let cy = minCY; cy <= maxCY; cy++) {
        for (let rawCX = minCX; rawCX <= maxCX; rawCX++) {
          const cx = ((rawCX % CHUNKS_X) + CHUNKS_X) % CHUNKS_X;
          const ch = this._getChunk(cx, cy, world, bakeBudget);
          const drawX = rawCX * chunkPx;
          const drawY = cy * chunkPx;
          // Slight 0.6px bleed prevents sub-pixel chunk seams at arbitrary fractional zoom!
          ctx.drawImage(ch.canvas, drawX, drawY, chunkPx + 0.6, chunkPx + 0.6);
        }
      }

      // Helper to map wrapped world tile X into current visible rawMinTX..rawMaxTX strip
      const visX = (tx) => {
        if (tx >= rawMinTX && tx <= rawMaxTX) return tx;
        if (tx + MAP_W >= rawMinTX && tx + MAP_W <= rawMaxTX) return tx + MAP_W;
        if (tx - MAP_W >= rawMinTX && tx - MAP_W <= rawMaxTX) return tx - MAP_W;
        return -99999;
      };

      // 2. Living Oceans: Fish Shoals, Whales, Sharks, Kraken & Coastal Fishing Boats!
      this.drawOceans(ctx, world, visX, minTY, maxTY, scale);

      // 3. SimCity Buildings (with Train Stations, Skyscraper Lights & Industrial Smog!)
      const detailLOD = scale >= 0.75;
      for (let i = 0; i < world.buildings.length; i++) {
        const b = world.buildings[i];
        if (b.ty < minTY || b.ty > maxTY) continue;
        const vx = visX(b.tx);
        if (vx < -9000) continue;
        this.drawBuilding(ctx, b, vx, world, detailLOD);
      }

      // 4. 5-Stage Zeus / Poseidon Wonders & Land/Underwater Archaeology Dig Sites!
      this.drawWonders(ctx, world, visX, minTY, maxTY);
      this.drawArchaeology(ctx, world, visX, minTY, maxTY);

      // 5. Transport Tycoon Multi-Car Steam Trains, SimCity Street Traffic, Vehicles & Sailing Ships!
      this.drawTrains(ctx, world, visX, minTY, maxTY);
      this.drawCityTraffic(ctx, world, visX, minTY, maxTY, scale);
      this.drawVehiclesAndShips(ctx, world, visX, minTY, maxTY);

      // 6. Visible Living Agents (60 FPS LOD!)
      this.drawAgents(ctx, world, visX, minTY, maxTY, scale);

      // 7. Creatures, Projectiles, Particles, Disasters & Spinning Weather Cyclones!
      this.drawCreaturesAndDisasters(ctx, world, visX, minTY, maxTY);
      this.drawWeather(ctx, world, visX, minTY, maxTY);

      // Brush preview ring
      if (hoverTile && activePower !== 'inspect') {
        const hx = visX(hoverTile.tx);
        if (hx > -9000) {
          const rPx = Math.round(12 * (world.brushScale || 1) * TILE);
          ctx.strokeStyle = activePower === 'raise' || activePower === 'flatten' ? '#a6e887'
            : activePower === 'lower' || activePower === 'canal' || activePower === 'flood' ? '#6cc7ff'
            : activePower === 'rail' || activePower === 'road' || activePower === 'bridge' ? '#e8eef8'
            : activePower === 'volcano' || activePower === 'meteor' ? '#ff7a38'
            : activePower === 'cyclone' ? '#7ce8ff'
            : activePower === 'wonder' ? '#ffd654'
            : '#ffe88a';
          ctx.lineWidth = Math.max(1, 1.5 / scale);
          ctx.beginPath();
          ctx.arc(hx * TILE + 2, hoverTile.ty * TILE + 2, rPx, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();

      // 8. Screen-space Seasonal Snowfall / Frost / Heat Haze + City Banners + Minimap!
      this.drawSeasonAtmosphere(ctx, canvasW, canvasH, world, cam);
      this.drawScreenOverlays(ctx, canvasW, canvasH, world, ox, oy, scale, visX);
      if (world.flashAlpha > 0.01) {
        ctx.fillStyle = `rgba(235, 248, 255, ${world.flashAlpha})`;
        ctx.fillRect(0, 0, canvasW, canvasH);
      }
      const minimap = this.drawMinimap(ctx, canvasW, canvasH, world, cam, viewW, viewH);
      return { ox, oy, scale, minimap };
    }

    drawOceans(ctx, world, visX, minTY, maxTY, scale) {
      const oc = world.oceans;
      if (!oc) return;
      const t = world.time;

      // Shimmering Fish Shoals
      for (let i = 0; i < oc.fishShoals.length; i++) {
        const f = oc.fishShoals[i];
        if (f.y < minTY || f.y > maxTY) continue;
        const vx = visX(f.x);
        if (vx < -9000) continue;
        const px = vx * TILE, py = f.y * TILE;
        ctx.fillStyle = 'rgba(130, 232, 255, 0.72)';
        const wig = Math.sin(t * 5 + i) * 2;
        ctx.fillRect(px - 3 + wig, py - 1, 3, 1.5);
        ctx.fillRect(px + 2 - wig, py + 2, 3, 1.5);
        ctx.fillRect(px - 1, py + 4, 2.5, 1.5);
      }

      // Whales with occasional white water spouts!
      for (let i = 0; i < oc.whales.length; i++) {
        const w = oc.whales[i];
        if (w.y < minTY || w.y > maxTY) continue;
        const vx = visX(w.x);
        if (vx < -9000) continue;
        const px = vx * TILE, py = w.y * TILE;
        ctx.fillStyle = '#254266';
        ctx.fillRect(px - 6, py - 2, 12, 4);
        ctx.fillStyle = '#4772a3';
        ctx.fillRect(px - 4, py - 3, 7, 2);
        if (Math.sin(t * 2 + w.age) > 0.75) {
          ctx.fillStyle = 'rgba(225, 245, 255, 0.85)';
          ctx.fillRect(px - 1, py - 7, 2, 4);
          ctx.fillRect(px - 3, py - 8, 6, 1.5);
        }
      }

      // Sharks & Legendary Deep-Sea Kraken!
      for (let i = 0; i < oc.monsters.length; i++) {
        const m = oc.monsters[i];
        if (m.y < minTY || m.y > maxTY) continue;
        const vx = visX(m.x);
        if (vx < -9000) continue;
        const px = vx * TILE, py = m.y * TILE;
        if (m.kind === 'kraken') {
          ctx.fillStyle = 'rgba(40, 210, 175, 0.35)';
          ctx.beginPath(); ctx.arc(px, py, 10, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#1b6e60';
          ctx.fillRect(px - 5, py - 6, 10, 8);
          ctx.fillStyle = '#ff426e';
          ctx.fillRect(px - 3, py - 3, 2, 2); ctx.fillRect(px + 1, py - 3, 2, 2);
          ctx.strokeStyle = '#38c7a8'; ctx.lineWidth = 1.5;
          for (let a = 0; a < 5; a++) {
            const ang = (a / 5) * Math.PI * 2 + Math.sin(t * 4 + a) * 0.4;
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(ang) * 11, py + Math.sin(ang) * 9); ctx.stroke();
          }
        } else {
          ctx.fillStyle = '#5c6e85';
          ctx.fillRect(px - 3, py - 1, 6, 2);
          ctx.fillStyle = '#8fa3bd';
          ctx.fillRect(px, py - 4, 2, 3); // Dorsal fin!
        }
      }

      // Coastal Fishing Boats!
      const boatSp = world.registry.sprites.sea_fish_boat;
      for (let i = 0; i < oc.fishingBoats.length; i++) {
        const fb = oc.fishingBoats[i];
        if (fb.y < minTY || fb.y > maxTY) continue;
        const vx = visX(fb.x);
        if (vx < -9000) continue;
        const px = vx * TILE, py = fb.y * TILE;
        if (boatSp) {
          ctx.drawImage(boatSp, px - boatSp.width * 0.5, py - boatSp.height * 0.6);
        } else {
          ctx.fillStyle = '#8a5d36'; ctx.fillRect(px - 3, py - 1, 6, 2.5);
          ctx.fillStyle = '#f5efe1'; ctx.fillRect(px - 1, py - 5, 3, 4);
        }
      }
    }

    drawBuilding(ctx, b, vx, world, detail) {
      const civ = world.getCiv(b.civIdx);
      const era = civ ? (world.registry.eras[civ.era] || world.registry.eras[1]) : world.registry.eras[1];
      const st = world.registry.cityStyles[era.style] || world.registry.cityStyles.tribal;
      const px = vx * TILE, py = b.ty * TILE;

      if (b.progress < 1) {
        ctx.fillStyle = '#8c7250'; ctx.fillRect(px - 3, py - 2, 8, 5);
        ctx.fillStyle = '#7ce8ff'; ctx.fillRect(px - 3, py - 4, Math.max(1, Math.round(b.progress * 8)), 1.5);
        return;
      }

      if (b.kind === 'wall') {
        ctx.fillStyle = '#09090f'; ctx.fillRect(px - 2, py - 3, 7, 6);
        ctx.fillStyle = st.wall; ctx.fillRect(px - 1, py - 2, 5, 4);
      } else if (b.kind === 'hall') {
        const h = st.height + 5;
        ctx.fillStyle = '#09090f'; ctx.fillRect(px - 6, py - h, 15, h + 4);
        ctx.fillStyle = st.wall; ctx.fillRect(px - 5, py - h + 3, 13, h);
        ctx.fillStyle = civ ? civ.color : st.roof; ctx.fillRect(px - 6, py - h, 15, 3);
        ctx.fillStyle = st.accent; ctx.fillRect(px - 2, py - h + 6, 3, 3); ctx.fillRect(px + 2, py - h + 6, 3, 3);
        if (st.glow) { ctx.fillStyle = st.glow; ctx.fillRect(px + 1, py - h - 4, 1.5, 5); }
      } else if (b.kind === 'house') {
        const isSkyscraper = civ && civ.era >= 5;
        const h = isSkyscraper ? (st.height + 3 + (b.id % 5)) : Math.max(6, st.height - 1);
        ctx.fillStyle = '#0a090f'; ctx.fillRect(px - 3, py - h, 9, h + 3);
        ctx.fillStyle = st.wall; ctx.fillRect(px - 2, py - h + 2, 7, h);
        ctx.fillStyle = civ ? civ.cloak : st.roof; ctx.fillRect(px - 3, py - h, 9, 2);
        if (detail) {
          ctx.fillStyle = st.accent;
          if (isSkyscraper) {
            for (let wy = py - h + 4; wy < py; wy += 3) {
              ctx.fillRect(px - 1, wy, 1.5, 1.5); ctx.fillRect(px + 2, wy, 1.5, 1.5);
            }
          } else {
            ctx.fillRect(px, py - 2, 2, 2);
          }
        }
      } else if (b.kind === 'station') {
        // Transport Tycoon Arched Iron-and-Glass Train Station!
        ctx.fillStyle = '#090b12'; ctx.fillRect(px - 7, py - 8, 16, 11);
        ctx.fillStyle = '#a35d46'; ctx.fillRect(px - 6, py - 5, 14, 7);
        ctx.fillStyle = '#5c7c9e'; ctx.fillRect(px - 5, py - 8, 12, 3);
        ctx.fillStyle = '#ffe88a'; ctx.fillRect(px, py - 7, 2.5, 2.5); // Station clock!
      } else if (b.kind === 'farm') {
        ctx.fillStyle = '#7a4e2e'; ctx.fillRect(px - 3, py - 2, 8, 5);
        ctx.fillStyle = '#e6c24c'; ctx.fillRect(px - 3, py - 4, 8, 2);
      } else if (b.kind === 'tavern') {
        ctx.fillStyle = '#0a090f'; ctx.fillRect(px - 4, py - 6, 11, 9);
        ctx.fillStyle = '#8f5d38'; ctx.fillRect(px - 3, py - 4, 9, 6);
        ctx.fillStyle = '#f5a642'; ctx.fillRect(px - 4, py - 6, 11, 2);
        ctx.fillStyle = '#fff0a8'; ctx.fillRect(px, py - 2, 3, 2);
      } else if (b.kind === 'infirmary') {
        ctx.fillStyle = '#0a090f'; ctx.fillRect(px - 4, py - 6, 11, 9);
        ctx.fillStyle = '#dce6f2'; ctx.fillRect(px - 3, py - 5, 9, 7);
        ctx.fillStyle = '#48e6b8'; ctx.fillRect(px, py - 4, 3, 1); ctx.fillRect(px + 1, py - 5, 1, 3);
      } else if (b.kind === 'mine' || b.kind === 'quarry') {
        ctx.fillStyle = '#484f5e'; ctx.fillRect(px - 3, py - 3, 9, 6);
        ctx.fillStyle = '#14151c'; ctx.fillRect(px - 1, py - 1, 5, 4);
        ctx.fillStyle = b.kind === 'mine' ? '#ffd654' : '#b8c2d4'; ctx.fillRect(px, py - 4, 3, 1);
      } else if (b.kind === 'smithy') {
        ctx.fillStyle = '#4e5463'; ctx.fillRect(px - 3, py - 5, 9, 8);
        ctx.fillStyle = '#ff7b29'; ctx.fillRect(px, py - 2, 3, 3);
      } else if (b.kind === 'factory') {
        ctx.fillStyle = '#0a090f'; ctx.fillRect(px - 5, py - 9, 13, 12);
        ctx.fillStyle = '#8c4c3d'; ctx.fillRect(px - 4, py - 6, 11, 8);
        ctx.fillStyle = '#3c404d'; ctx.fillRect(px + 3, py - 13, 3, 8);
        const puff = Math.floor(world.time * 8 + px) % 7;
        ctx.fillStyle = 'rgba(185, 192, 206, 0.52)';
        ctx.fillRect(px + 4, py - 15 - puff, 4, 2.5);
      } else if (b.kind === 'academy') {
        ctx.fillStyle = '#090a12'; ctx.fillRect(px - 4, py - 9, 11, 12);
        ctx.fillStyle = '#d4dced'; ctx.fillRect(px - 3, py - 5, 9, 7);
        ctx.fillStyle = '#3a82d6'; ctx.fillRect(px - 3, py - 8, 9, 3);
        ctx.fillStyle = '#7ce8ff'; ctx.fillRect(px, py - 10, 3, 2);
      } else if (b.kind === 'theater') {
        ctx.fillStyle = '#090a12'; ctx.fillRect(px - 5, py - 8, 13, 11);
        ctx.fillStyle = '#d9cfe0'; ctx.fillRect(px - 4, py - 5, 11, 7);
        ctx.fillStyle = '#9c4296'; ctx.fillRect(px - 4, py - 8, 11, 3);
        ctx.fillStyle = '#ffd654'; ctx.fillRect(px, py - 9, 3, 2);
      } else if (b.kind === 'tower') {
        ctx.fillStyle = '#09090f'; ctx.fillRect(px - 2, py - 10, 7, 13);
        ctx.fillStyle = st.wall; ctx.fillRect(px - 1, py - 9, 5, 11);
        ctx.fillStyle = civ ? civ.color : '#ffe38a'; ctx.fillRect(px, py - 12, 3, 2);
      } else if (b.kind === 'wonder') {
        ctx.fillStyle = 'rgba(255, 232, 138, 0.28)'; ctx.fillRect(px - 2, py - 26, 7, 24);
        ctx.fillStyle = '#d9b54a'; ctx.fillRect(px - 4, py - 14, 11, 16);
        ctx.fillStyle = '#fff5b8'; ctx.fillRect(px - 2, py - 17, 7, 4);
      } else if (b.kind === 'dock') {
        ctx.fillStyle = '#785434'; ctx.fillRect(px - 4, py - 1, 11, 4);
        ctx.fillStyle = civ ? civ.color : '#ffd166'; ctx.fillRect(px + 1, py - 5, 3, 2);
      } else {
        // Universal Data-Driven Building Renderer (Offshore Oil Rigs, Sub Pens & ANY AI-Invented Building with spriteGrid!)
        const bSpec = world.registry.buildings[b.kind];
        const bSp = bSpec && bSpec.spriteId && world.registry.sprites[bSpec.spriteId];
        if (bSpec && bSpec.onWater) {
          ctx.strokeStyle = 'rgba(130, 224, 255, 0.45)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.ellipse(px + 1, py + 2, 9, 4, 0, 0, Math.PI * 2); ctx.stroke();
        }
        if (bSp) {
          ctx.drawImage(bSp, px - bSp.width * 0.65, py - bSp.height * 1.1, bSp.width * 1.3, bSp.height * 1.3);
        } else {
          ctx.fillStyle = '#0a090f'; ctx.fillRect(px - 3, py - 5, 9, 8);
          ctx.fillStyle = b.kind === 'market' ? '#ffd166' : b.kind === 'temple' ? '#e8e2d0' : '#7b8496';
          ctx.fillRect(px - 2, py - 4, 7, 6);
        }
      }
    }

    // 5-Stage Zeus / Poseidon Monumental Wonders Renderer!
    drawWonders(ctx, world, visX, minTY, maxTY) {
      if (!world.wonders) return;
      const t = world.time;
      for (let i = 0; i < world.wonders.length; i++) {
        const w = world.wonders[i];
        if (w.ty < minTY - 10 || w.ty > maxTY + 10) continue;
        const vx = visX(w.tx);
        if (vx < -9000) continue;
        const px = vx * TILE, py = w.ty * TILE;

        // Ceremonial stone plinth (Stage 1+)
        ctx.fillStyle = '#3b3730'; ctx.fillRect(px - 14, py - 4, 28, 12);
        ctx.fillStyle = '#c4b89c'; ctx.fillRect(px - 12, py - 3, 24, 9);

        if (w.wonderId === 'pyramid') {
          // Great Pyramid 5 visible stone tiers!
          const tiers = w.stage;
          for (let s = 0; s < tiers; s++) {
            const half = 12 - s * 2.2;
            const yTop = py - 4 - s * 4;
            ctx.fillStyle = s === 4 ? '#ffe066' : (s % 2 === 0 ? '#dfc078' : '#c9a65b');
            ctx.fillRect(px - half, yTop, half * 2, 4);
          }
        } else if (w.wonderId === 'poseidon') {
          // Statue of Poseidon with Bronze-Cyan Trident!
          if (w.stage >= 2) { ctx.fillStyle = '#4e96a8'; ctx.fillRect(px - 5, py - 12, 10, 10); }
          if (w.stage >= 3) { ctx.fillStyle = '#6be8ff'; ctx.fillRect(px - 4, py - 21, 8, 10); }
          if (w.stage >= 4) { ctx.fillStyle = '#ffd654'; ctx.fillRect(px + 6, py - 28, 2, 24); ctx.fillRect(px + 3, py - 28, 8, 2); }
          if (w.stage >= 5) {
            ctx.fillStyle = 'rgba(94, 232, 255, 0.35)';
            ctx.beginPath(); ctx.arc(px, py - 18, 13 + Math.sin(t * 4) * 2, 0, Math.PI * 2); ctx.fill();
          }
        } else if (w.wonderId === 'lighthouse' || w.wonderId === 'steam_tower' || w.wonderId === 'orbital_lift') {
          // Tall Monumental Spire / Lighthouse / Steam Tower!
          const h = 5 + w.stage * 5.5;
          ctx.fillStyle = w.wonderId === 'steam_tower' ? '#7a4838' : w.wonderId === 'orbital_lift' ? '#9ed4f2' : '#e8dec8';
          ctx.fillRect(px - 5, py - h, 10, h + 2);
          if (w.stage >= 4) {
            ctx.fillStyle = w.wonderId === 'orbital_lift' ? '#6be8ff' : '#ffe88a';
            ctx.fillRect(px - 3, py - h - 4, 6, 4);
          }
          if (w.stage >= 5) {
            ctx.fillStyle = 'rgba(255, 232, 138, 0.32)';
            ctx.beginPath();
            ctx.moveTo(px, py - h - 2);
            ctx.lineTo(px + Math.cos(t * 1.4) * 32, py - h - 10 + Math.sin(t * 1.4) * 12);
            ctx.lineTo(px + Math.cos(t * 1.4 + 0.35) * 32, py - h - 10 + Math.sin(t * 1.4 + 0.35) * 12);
            ctx.closePath(); ctx.fill();
          }
        } else {
          // Classical Temple of Zeus / Hanging Gardens / Great Library!
          const colColor = w.wonderId === 'gardens' ? '#5cb85c' : '#ebe4d3';
          if (w.stage >= 2) {
            ctx.fillStyle = colColor;
            for (let c = -9; c <= 9; c += 4.5) ctx.fillRect(px + c, py - 14, 2.5, 12);
          }
          if (w.stage >= 3) {
            ctx.fillStyle = w.wonderId === 'gardens' ? '#3d9954' : w.color;
            ctx.fillRect(px - 11, py - 18, 22, 4);
          }
          if (w.stage >= 4) {
            ctx.fillStyle = '#ffe88a';
            ctx.fillRect(px - 6, py - 22, 12, 4);
          }
        }

        // Scaffolding while under construction (stages 1..4)
        if (!w.completed) {
          ctx.strokeStyle = '#9c6e3b'; ctx.lineWidth = 1;
          ctx.strokeRect(px - 13, py - 5 - w.stage * 4, 26, 5 + w.stage * 4);
          ctx.fillStyle = '#090b12'; ctx.fillRect(px - 12, py + 7, 24, 3);
          ctx.fillStyle = '#ffd654'; ctx.fillRect(px - 12, py + 7, Math.round(24 * (w.progress / 100)), 3);
        } else {
          // Golden sparkle halo on completed Wonder!
          ctx.strokeStyle = 'rgba(255, 224, 112, 0.72)'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(px, py - 10, 15 + Math.sin(t * 3.5) * 1.8, 0, Math.PI * 2); ctx.stroke();
        }
      }
    }

    // Land & Underwater Archaeology Dig Sites (ancient ruins, fossils, sunken wrecks, expedition tents & progress!)
    drawArchaeology(ctx, world, visX, minTY, maxTY) {
      const sites = world.archSites;
      if (!sites || !sites.length) return;
      const t = world.time;
      for (let i = 0; i < sites.length; i++) {
        const s = sites[i];
        if (s.ty < minTY - 6 || s.ty > maxTY + 6) continue;
        const vx = visX(s.tx);
        if (vx < -9000) continue;
        const px = vx * TILE, py = s.ty * TILE;

        // Shimmering archaeological ring (gold on land, cyan underwater!)
        const pulse = 6.5 + Math.sin(t * 4 + s.id) * 1.5;
        ctx.strokeStyle = s.onWater ? 'rgba(94, 232, 255, 0.72)' : 'rgba(255, 214, 84, 0.78)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(px, py, pulse, pulse * 0.65, 0, 0, Math.PI * 2);
        ctx.stroke();

        if (s.onWater) {
          // Sunken shipwreck / underwater ruins silhouette
          ctx.fillStyle = '#1b4766'; ctx.fillRect(px - 4, py - 2, 8, 4);
          ctx.fillStyle = '#7ce8ff'; ctx.fillRect(px - 1, py - 3, 2, 2);
        } else {
          // Ancient stone ruins / fossil + expedition camp tent when excavating!
          ctx.fillStyle = '#b8aa8c'; ctx.fillRect(px - 4, py - 4, 3, 5); ctx.fillRect(px + 1, py - 3, 3, 4);
          if (s.excavatingCiv >= 0) {
            ctx.fillStyle = '#f5e8c8'; ctx.fillRect(px + 4, py - 2, 4, 3); // Expedition tent!
          }
        }
        if (s.progress > 2) {
          ctx.fillStyle = '#090b12'; ctx.fillRect(px - 7, py + 4, 14, 2.5);
          ctx.fillStyle = s.onWater ? '#5ee8ff' : '#ffd654';
          ctx.fillRect(px - 7, py + 4, Math.round(14 * (s.progress / 100)), 2.5);
        }
      }
    }

    // Transport Tycoon Multi-Car Steam Trains riding along railway polylines!
    drawTrains(ctx, world, visX, minTY, maxTY) {
      const log = world.logistics;
      if (!log || !log.trains || !log.trains.length) return;
      const locoSp = world.registry.sprites.veh_train_loco;
      const wagSp = world.registry.sprites.veh_train_wagon;

      for (let i = 0; i < log.trains.length; i++) {
        const tr = log.trains[i];
        // Draw articulated wagons from tail to head
        for (let w = tr.wagons; w >= 0; w--) {
          const samplePos = tr.pos - tr.dir * w * 2.7;
          if (samplePos < 0 || samplePos >= tr.path.length - 1) continue;
          const pt = log.samplePathPos(tr.path, samplePos);
          if (pt.y < minTY || pt.y > maxTY) continue;
          const vx = visX(pt.x);
          if (vx < -9000) continue;
          const px = vx * TILE, py = pt.y * TILE;
          const sp = w === 0 ? locoSp : wagSp;
          if (sp) {
            ctx.drawImage(sp, px - sp.width * 0.5, py - sp.height * 0.65);
          } else {
            ctx.fillStyle = w === 0 ? '#cf3c2e' : '#8a5d36';
            ctx.fillRect(px - 4, py - 3, 8, 5);
          }
        }
      }

      // Draw steam/smoke particles
      if (world.particles) {
        for (let i = 0; i < world.particles.length; i++) {
          const p = world.particles[i];
          if (p.y < minTY || p.y > maxTY) continue;
          const vx = visX(p.x);
          if (vx < -9000) continue;
          const alpha = Math.max(0, 1 - p.age / p.life) * 0.65;
          ctx.fillStyle = `rgba(225, 236, 248, ${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(vx * TILE, p.y * TILE, p.size + p.age * 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // SimCity Street-Level Urban Traffic (right-hand lanes, headlights, red brake lights, flashing emergency sirens!)
    drawCityTraffic(ctx, world, visX, minTY, maxTY, scale) {
      const cars = world.logistics && world.logistics.cityCars;
      if (!cars || !cars.length || scale < 0.45) return;
      const t = world.time;

      for (let i = 0; i < cars.length; i++) {
        const c = cars[i];
        if (c.y < minTY || c.y > maxTY) continue;
        const vx = visX(c.x);
        if (vx < -9000) continue;

        // Right-hand lane offset perpendicular to driving direction!
        const laneOffX = -c.dy * 1.1;
        const laneOffY = c.dx * 1.1;
        const px = vx * TILE + laneOffX;
        const py = c.y * TILE + laneOffY;
        const horiz = Math.abs(c.dx) > 0;
        const len = c.kind === 'bus' || c.kind === 'tram' ? 4.8 : 3.2;
        const wid = 2.0;
        const w = horiz ? len : wid;
        const h = horiz ? wid : len;

        // Dark chassis outline + colorful body
        ctx.fillStyle = '#090b12';
        ctx.fillRect(px - w * 0.5 - 0.5, py - h * 0.5 - 0.5, w + 1, h + 1);
        ctx.fillStyle = c.color;
        ctx.fillRect(px - w * 0.5, py - h * 0.5, w, h);

        // Warm headlights in front (Era III+ lanterns / Era V+ headlights)
        if (c.kind !== 'cart') {
          ctx.fillStyle = 'rgba(255, 244, 170, 0.9)';
          ctx.fillRect(px + c.dx * (len * 0.55) - 0.6, py + c.dy * (len * 0.55) - 0.6, 1.3, 1.3);
        }
        // Bright RED brake lights when stopped in traffic jam!
        if (c.stopped) {
          ctx.fillStyle = '#ff384c';
          ctx.fillRect(px - c.dx * (len * 0.55) - 0.6, py - c.dy * (len * 0.55) - 0.6, 1.4, 1.4);
        }
        // Flashing red/blue siren on emergency vehicles!
        if (c.kind === 'emergency') {
          ctx.fillStyle = Math.floor(t * 14 + i) % 2 === 0 ? '#42b6ff' : '#ff384c';
          ctx.fillRect(px - 0.7, py - 0.7, 1.4, 1.4);
        }
      }
    }

    drawVehiclesAndShips(ctx, world, visX, minTY, maxTY) {
      for (const s of world.ships) {
        if (s.y < minTY || s.y > maxTY) continue;
        const vx = visX(s.x);
        if (vx < -9000) continue;
        const px = Math.round(vx * TILE), py = Math.round(s.y * TILE);
        ctx.fillStyle = 'rgba(180, 232, 255, 0.45)'; ctx.fillRect(px - 4, py + 2, 9, 1.5);
        ctx.fillStyle = '#6e492c'; ctx.fillRect(px - 4, py - 1, 9, 3);
        ctx.fillStyle = s.isWar ? s.color : '#f5f0e2'; ctx.fillRect(px - 2, py - 7, 6, 5);
      }

      for (const v of world.vehicles) {
        if (v.y < minTY || v.y > maxTY) continue;
        const vx = visX(v.x);
        if (vx < -9000) continue;
        const px = Math.round(vx * TILE), py = Math.round(v.y * TILE);
        const dom = v.domain || (v.flying ? 'air' : 'land');
        const lift = dom === 'orbit' ? 22 : dom === 'air' ? 12 : 0;

        if (dom === 'air' || dom === 'orbit') {
          ctx.fillStyle = dom === 'orbit' ? 'rgba(107, 232, 255, 0.22)' : 'rgba(0,0,0,0.35)';
          ctx.fillRect(px - 5, py + 2, 10, 3);
        } else if (dom === 'sea') {
          // Crisp white ocean bow wake behind ships!
          ctx.strokeStyle = 'rgba(205, 240, 255, 0.65)'; ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(px + v.facing * 5, py + 1);
          ctx.lineTo(px - v.facing * 7, py - 2);
          ctx.moveTo(px + v.facing * 5, py + 1);
          ctx.lineTo(px - v.facing * 7, py + 4);
          ctx.stroke();
        } else if (dom === 'submerged') {
          // Diving Submarine: deep underwater hull silhouette + rippling surface ring + periscope glint!
          ctx.fillStyle = 'rgba(12, 42, 68, 0.55)';
          ctx.beginPath(); ctx.ellipse(px, py + 1, 9, 3.8, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(94, 232, 255, 0.52)'; ctx.lineWidth = 0.9;
          ctx.beginPath(); ctx.ellipse(px, py + 1, 10 + Math.sin(world.time * 5 + v.id) * 1.4, 4.4, 0, 0, Math.PI * 2); ctx.stroke();
        } else if (v.kind === 'steam_car' || v.kind === 'armored_car') {
          ctx.fillStyle = 'rgba(225, 232, 242, 0.6)';
          ctx.fillRect(px - v.facing * 6, py - 5, 2, 2);
        }

        const sp = world.registry.sprites[v.spriteId];
        ctx.save();
        if (dom === 'submerged') ctx.globalAlpha = 0.84;
        if (sp) {
          const mul = (dom === 'sea' || dom === 'submerged') ? 1.35 : 1.0;
          ctx.drawImage(sp, px - (sp.width * mul * 0.5), py - sp.height * mul + 3 - lift, sp.width * mul, sp.height * mul);
        } else {
          ctx.fillStyle = v.color; ctx.fillRect(px - 4, py - 4 - lift, 8, 5);
        }
        // Faction color pennant / stealth beacon
        ctx.fillStyle = dom === 'submerged' ? '#5ee8ff' : v.color;
        ctx.fillRect(px - 1, py - 10 - lift, 3, 2);
        ctx.restore();
      }
    }

    drawAgents(ctx, world, visX, minTY, maxTY, scale) {
      const ag = world.agents;
      const slots = ag.activeSlots;
      const detailed = scale >= 0.9;
      const civs = world.civs;
      const selSlot = world.selectedAgentSlot;

      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        const ay = ag.y[s];
        if (ay < minTY || ay > maxTY) continue;
        const vx = visX(ag.x[s]);
        if (vx < -9000) continue;

        const civ = civs[ag.civIdx[s]];
        const px = Math.round(vx * TILE);
        const py = Math.round(ay * TILE);
        const isChild = ag.role[s] === ROLES.CHILD;
        const isRuler = civ && civ.rulerSlot === s;
        const sick = ag.disease[s] > 0;
        const isMad = (ag.traits[s] & TRAIT_BITS.MAD) !== 0;

        if (!detailed) {
          ctx.fillStyle = '#09090f';
          ctx.fillRect(px - 1, py - 3, 3, 4);
          ctx.fillStyle = sick ? '#84e854' : isMad ? '#d48cff' : (civ ? civ.color : '#fff');
          ctx.fillRect(px, py - 2, isChild ? 1 : 2, isChild ? 2 : 3);
          if (isRuler) { ctx.fillStyle = '#ffe36e'; ctx.fillRect(px - 1, py - 4, 3, 1.5); }
          continue;
        }

        const hop = Math.abs(Math.sin(ag.bob[s])) > 0.6 ? -1 : 0;
        const h = isChild ? 4 : 6;
        const topY = py - h + hop;

        if (s === selSlot) {
          ctx.strokeStyle = '#fff4a8'; ctx.lineWidth = 1; ctx.strokeRect(px - 4, topY - 3, 8, h + 5);
        }

        ctx.fillStyle = '#09080e'; ctx.fillRect(px - 2, topY, 4, h + 1);
        ctx.fillStyle = sick ? '#7fe058' : isMad ? '#d48cff' : (civ ? civ.color : '#ddd');
        ctx.fillRect(px - 1, topY + 2, 2, h - 2);
        ctx.fillStyle = civ ? civ.race.skin : '#e8be9e';
        ctx.fillRect(px - 1, topY + 1, 2, 1.5);

        if (isRuler) {
          ctx.fillStyle = '#ffd654'; ctx.fillRect(px - 2, topY - 2, 4, 2);
          ctx.fillStyle = '#fff9c4'; ctx.fillRect(px - 1, topY - 3, 2, 1);
        }

        const car = ag.carry[s];
        if (car !== CARRY.NONE) {
          ctx.fillStyle = car === CARRY.GOLD ? '#ffd654' : car === CARRY.IRON ? '#b4c6de' : car === CARRY.COAL ? '#2b2d36' : car === CARRY.FOOD ? '#e8c454' : '#8a5d36';
          ctx.fillRect(px + ag.facing[s] * 2, topY + 2, 2, 2);
        } else if (ag.role[s] >= ROLES.WARRIOR) {
          const eq = ag.equipTier[s];
          ctx.fillStyle = eq >= 3 ? '#7ce8ff' : eq === 2 ? '#e6eef8' : eq === 1 ? '#d9a452' : '#8a623c';
          ctx.fillRect(px + ag.facing[s] * 2, topY, 1, 4);
        }

        if (ag.heartTimer[s] > 0) {
          ctx.fillStyle = '#ff5e8a'; ctx.fillRect(px - 1, topY - 3, 2, 2);
        } else if (ag.task[s] === TASKS.REVOLT) {
          ctx.fillStyle = '#ff5238'; ctx.fillRect(px + ag.facing[s] * 2, topY - 2, 2, 2);
        } else if (ag.task[s] === TASKS.STRANGE_MOOD) {
          ctx.fillStyle = '#fff599'; ctx.fillRect(px - 1, topY - 3, 2, 2);
        }
        if (ag.shieldTimer[s] > 0) {
          ctx.strokeStyle = 'rgba(124, 232, 255, 0.85)'; ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.arc(px, py - 2 + hop, 4, 0, Math.PI * 2); ctx.stroke();
        }
      }
    }

    drawCreaturesAndDisasters(ctx, world, visX, minTY, maxTY) {
      for (const c of world.creatures) {
        if (c.y < minTY || c.y > maxTY) continue;
        const vx = visX(c.x);
        if (vx < -9000) continue;
        const px = Math.round(vx * TILE), py = Math.round(c.y * TILE);
        const lift = c.flying ? 12 : 0;
        if (c.flying) { ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(px - 6, py + 2, 12, 3); }

        const sp = c.spriteId && world.registry.sprites[c.spriteId];
        if (sp) {
          const mul = c.size >= 2 ? 2.1 : 1.45;
          ctx.drawImage(sp, px - (sp.width * mul * 0.5), py - sp.height * mul - lift, sp.width * mul, sp.height * mul);
        } else if (c.kind === 'dragon') {
          const wing = Math.round(Math.sin(c.wingPhase) * 5);
          ctx.fillStyle = '#9c221b'; ctx.fillRect(px - 10, py - lift - 2 + wing, 20, 3);
          ctx.fillStyle = '#d93824'; ctx.fillRect(px - 5, py - lift - 4, 10, 6);
          ctx.fillStyle = '#ffd166'; ctx.fillRect(px + c.facing * 4, py - lift - 3, 2, 2);
        } else if (c.kind === 'troll') {
          ctx.fillStyle = '#525866'; ctx.fillRect(px - 5, py - 10, 10, 11);
          ctx.fillStyle = '#ff6e26'; ctx.fillRect(px - 2, py - 8, 2, 2); ctx.fillRect(px + 1, py - 8, 2, 2);
        } else if (c.kind === 'titan') {
          ctx.fillStyle = '#e2ebf7'; ctx.fillRect(px - 5, py - 13, 10, 14);
          ctx.fillStyle = '#fff5a8'; ctx.fillRect(px - 3, py - 16, 6, 2);
        } else if (c.kind === 'undead') {
          ctx.fillStyle = '#e5dbc0'; ctx.fillRect(px - 1, py - 5, 2, 5);
          ctx.fillStyle = '#c88aff'; ctx.fillRect(px - 1, py - 5, 1, 1);
        } else {
          ctx.fillStyle = c.kind === 'deer' ? '#cfa97a' : '#8b93a1';
          ctx.fillRect(px - 2, py - 3, 4, 3);
        }
        if (c.size >= 2) {
          ctx.fillStyle = '#09090f'; ctx.fillRect(px - 6, py - lift - 14, 12, 2);
          ctx.fillStyle = c.hostile ? '#ff5238' : '#7ce8ff'; ctx.fillRect(px - 6, py - lift - 14, Math.round(12 * (c.hp / c.maxHp)), 2);
        }
      }

      for (const p of world.projectiles) {
        const u = Math.min(1, p.age / p.life);
        const vx = visX(p.x + (p.tx - p.x) * u);
        if (vx < -9000) continue;
        const ax = vx * TILE;
        if (p.torpedo) {
          // Underwater Torpedo with crisp cyan-white bubbling wake!
          const ay = (p.y + (p.ty - p.y) * u) * TILE;
          const bx = visX(p.x + (p.tx - p.x) * Math.max(0, u - 0.18)) * TILE;
          const by = (p.y + (p.ty - p.y) * Math.max(0, u - 0.18)) * TILE;
          ctx.strokeStyle = 'rgba(180, 244, 255, 0.8)'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ax, ay); ctx.stroke();
          ctx.fillStyle = '#ffe38a'; ctx.fillRect(ax - 1.5, ay - 1.5, 3, 3);
        } else {
          const ay = (p.y + (p.ty - p.y) * u) * TILE - Math.sin(u * Math.PI) * (p.cannon ? 14 : 9);
          ctx.fillStyle = p.cannon ? '#ff7026' : '#fff5cc';
          ctx.fillRect(Math.round(ax), Math.round(ay), p.cannon ? 3 : 2, p.cannon ? 3 : 2);
        }
      }

      for (const m of world.terrain.meteors) {
        const u = Math.min(1, m.age / m.life);
        const vx = visX(m.x + (m.tx - m.x) * u);
        if (vx < -9000) continue;
        const mx = vx * TILE, my = (m.y + (m.ty - m.y) * u) * TILE;
        ctx.fillStyle = '#ff6a26'; ctx.beginPath(); ctx.arc(mx, my, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff3b8'; ctx.beginPath(); ctx.arc(mx, my, 3, 0, Math.PI * 2); ctx.fill();
      }

      for (const t of world.terrain.tornadoes) {
        const vx = visX(t.x);
        if (vx < -9000) continue;
        const px = vx * TILE, py = t.y * TILE;
        for (let k = 0; k < 5; k++) {
          const rad = 3 + k * 4.5;
          const sw = Math.sin(world.time * 16 + k) * 3;
          ctx.strokeStyle = t.fiery ? `rgba(255, ${100 + k * 25}, 40, 0.8)` : `rgba(205, 224, 245, ${0.75 - k * 0.1})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(px + sw, py - k * 6, rad, rad * 0.45, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      for (const fx of world.fx) {
        const vx = visX(fx.x);
        if (vx < -9000) continue;
        const u = fx.age / fx.life, px = vx * TILE, py = fx.y * TILE;
        ctx.save(); ctx.globalAlpha = 1 - u;
        if (fx.kind === 'sunbeam' || fx.kind === 'inspire') {
          const w = 16 + u * 22;
          ctx.fillStyle = fx.kind === 'inspire' ? 'rgba(124, 232, 255, 0.55)' : 'rgba(255, 230, 128, 0.55)';
          ctx.fillRect(px - w * 0.5, 0, w, py + 8);
        } else if (fx.kind === 'lightning') {
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath();
          ctx.moveTo(px + 10, 0); ctx.lineTo(px - 6, py * 0.4); ctx.lineTo(px + 6, py * 0.72); ctx.lineTo(px, py); ctx.stroke();
        } else if (fx.kind === 'shock' || fx.kind === 'sonar') {
          ctx.strokeStyle = fx.color || (fx.kind === 'sonar' ? '#5ee8ff' : '#d09eff');
          ctx.lineWidth = fx.kind === 'sonar' ? 1.5 : 2;
          const rad = fx.kind === 'sonar' ? (6 + u * 68) : (8 + u * 54);
          ctx.beginPath();
          ctx.ellipse(px, py, rad, rad * (fx.kind === 'sonar' ? 0.72 : 0.55), 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Spinning Planetary Cyclones & Storm Rain on the 2D Surface!
    drawWeather(ctx, world, visX, minTY, maxTY) {
      if (!world.weather || !world.weather.cyclones) return;
      for (const c of world.weather.cyclones) {
        if (c.y + c.r < minTY || c.y - c.r > maxTY) continue;
        const vx = visX(c.x);
        if (vx < -9000) continue;
        const px = vx * TILE, py = c.y * TILE, rad = c.r * TILE;

        // Soft volumetric cloud eye + delicate translucent spiral cloud bands!
        ctx.save();
        ctx.translate(px, py);
        const grad = ctx.createRadialGradient(0, 0, rad * 0.14, 0, 0, rad);
        grad.addColorStop(0, 'rgba(255,255,255,0.0)');
        grad.addColorStop(0.26, 'rgba(226,240,255,0.34)');
        grad.addColorStop(0.62, 'rgba(205,226,248,0.18)');
        grad.addColorStop(1, 'rgba(180,210,245,0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill();

        ctx.strokeStyle = 'rgba(245, 250, 255, 0.28)';
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(4, rad * 0.11);
        for (let arm = 0; arm < 4; arm++) {
          const baseA = c.rot + (arm * Math.PI * 2) / 4;
          ctx.beginPath();
          for (let t = 0.22; t <= 0.95; t += 0.08) {
            const a = baseA + c.spin * t * 2.5;
            const r2 = rad * t * 0.88;
            if (t <= 0.24) ctx.moveTo(Math.cos(a) * r2, Math.sin(a) * r2);
            else ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    drawSeasonAtmosphere(ctx, canvasW, canvasH, world, cam) {
      if (!world.weather) return;
      const sea = world.weather.getSeasonInfo();
      const ctxTx = wrapX(Math.floor(cam.x / TILE));
      const ctxTy = clamp(Math.floor(cam.y / TILE), 4, MAP_H - 5);
      const localT = world.terrain.getTemperature(ctxTx, ctxTy, sea.tempOffset);

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (localT < 2) {
        // Winter Frost Veil + Gently Falling Crisp Snowflakes!
        const intensity = clamp((2 - localT) / 14, 0.15, 1.0);
        ctx.fillStyle = `rgba(210, 232, 255, ${(0.09 + intensity * 0.14).toFixed(3)})`;
        ctx.fillRect(0, 0, canvasW, canvasH);
        const flakes = Math.round(40 + intensity * 70);
        const t = world.time;
        ctx.fillStyle = `rgba(242, 249, 255, ${(0.55 + intensity * 0.35).toFixed(2)})`;
        for (let i = 0; i < flakes; i++) {
          const fx = ((i * 97.3 + t * (28 + (i % 5) * 8) + Math.sin(t * 2 + i) * 18) % canvasW + canvasW) % canvasW;
          const fy = ((i * 61.7 + t * (42 + (i % 7) * 9)) % canvasH + canvasH) % canvasH;
          const sz = (i % 3 === 0) ? 3 : 2;
          ctx.fillRect(fx, fy, sz, sz);
        }
      } else if (localT > 32) {
        // Summer Heatwave warm golden tint!
        const intensity = clamp((localT - 32) / 14, 0.1, 0.8);
        ctx.fillStyle = `rgba(255, 196, 98, ${(intensity * 0.08).toFixed(3)})`;
        ctx.fillRect(0, 0, canvasW, canvasH);
      }
      ctx.restore();
    }

    drawScreenOverlays(ctx, canvasW, canvasH, world, ox, oy, scale, visX) {
      ctx.save();
      ctx.textAlign = 'center';
      // Smart Anti-Overlap Layout Box Tracker so City & Wonder labels NEVER pile on top of each other!
      const placed = [];
      const resolveY = (cx, y0, w, h) => {
        let y = y0;
        for (let tries = 0; tries < 6; tries++) {
          let hit = false;
          for (let k = 0; k < placed.length; k++) {
            const b = placed[k];
            if (Math.abs(cx - b.cx) < (w + b.w) * 0.5 + 4 && Math.abs(y - b.y) < (h + b.h) * 0.5 + 3) {
              y -= (h + 5);
              hit = true;
              break;
            }
          }
          if (!hit) break;
        }
        placed.push({ cx, y, w, h });
        return y;
      };

      for (const city of world.cities) {
        const civ = world.getCiv(city.civIdx);
        if (!civ || !civ.alive) continue;
        const vx = visX(city.tx);
        if (vx < -9000) continue;
        const sx = ox + (vx * TILE) * scale;
        const rawSy = oy + (city.ty * TILE - 22) * scale;
        if (sx < -120 || sx > canvasW + 120 || rawSy < -40 || rawSy > canvasH + 40) continue;

        const gov = GOVERNMENTS[civ.government] || GOVERNMENTS.monarchy;
        const era = world.registry.eras[civ.era] || world.registry.eras[1];
        const warTag = civ.enemyIdx >= 0 ? ' · ⚔' : '';
        const sickTag = civ.sick > 8 ? ` · ☠${civ.sick}` : '';
        const ecoTag = city.smog > 25 ? ` · 🌫${city.ecology}%` : '';
        const tr = CE.tr ? CE.tr : (s) => s;
        const isEn = CE.isEn && CE.isEn();
        const label = `${city.isCapital ? gov.icon : '⛺'} ${tr(city.name)} · ${city.pop} [${isEn ? 'Era ' : 'Эп.'}${era.roman}]${warTag}${sickTag}${ecoTag}`;
        const sub = `${tr(civ.name)} · ♥${civ.families} ${isEn ? 'fam' : 'сем'} · 🔬${civ.unlockedTechs.size}`;

        ctx.font = city.isCapital ? '700 11px "Segoe UI", system-ui, sans-serif' : '600 10px "Segoe UI", system-ui, sans-serif';
        const tw = Math.max(ctx.measureText(label).width, ctx.measureText(sub).width, 122) + 16;
        const sy = resolveY(sx, rawSy, tw, 32);
        const isSel = world.selectedCityId === city.id;
        ctx.fillStyle = isSel ? 'rgba(26, 36, 62, 0.94)' : civ.enemyIdx >= 0 ? 'rgba(42, 12, 16, 0.88)' : 'rgba(10, 13, 20, 0.86)';
        ctx.fillRect(sx - tw * 0.5, sy - 16, tw, 31);
        ctx.strokeStyle = isSel ? '#ffe38a' : civ.enemyIdx >= 0 ? '#ff5c47' : civ.color;
        ctx.lineWidth = isSel ? 2.0 : (city.isCapital ? 1.4 : 1.0);
        ctx.strokeRect(sx - tw * 0.5, sy - 16, tw, 31);

        ctx.fillStyle = civ.color; ctx.fillText(label, sx, sy - 4);
        ctx.font = '600 9px "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = '#cfd5e6'; ctx.fillText(sub, sx, sy + 10);
      }

      // Floating Wonder Labels on Surface (also anti-overlapped!)
      if (world.wonders) {
        ctx.font = '700 10.5px "Segoe UI", system-ui, sans-serif';
        for (const wn of world.wonders) {
          const vx = visX(wn.tx);
          if (vx < -9000) continue;
          const sx = ox + (vx * TILE) * scale;
          const rawSy = oy + (wn.ty * TILE - 32) * scale;
          if (sx < -100 || sx > canvasW + 100 || rawSy < -30 || rawSy > canvasH + 30) continue;
          const tr = CE.tr ? CE.tr : (s) => s;
          const isEn = CE.isEn && CE.isEn();
          const txt = `${wn.icon} ${tr(wn.name)} · ${wn.completed ? (isEn ? 'DONE!' : 'ГОТОВО!') : `${isEn ? 'Stage' : 'Этап'} ${wn.stage}/5 (${Math.round(wn.progress)}%)`}`;
          const tw = ctx.measureText(txt).width + 14;
          const sy = resolveY(sx, rawSy, tw, 18);
          ctx.fillStyle = 'rgba(28, 21, 7, 0.90)';
          ctx.fillRect(sx - tw * 0.5, sy - 9, tw, 18);
          ctx.strokeStyle = '#ffd654'; ctx.lineWidth = 1.2;
          ctx.strokeRect(sx - tw * 0.5, sy - 9, tw, 18);
          ctx.fillStyle = '#ffe88a'; ctx.fillText(txt, sx, sy + 4);
        }
      }

      // Render Discovered Geological Resource Deposits (Oil, Uranium, Marble, Spices, Lithium, etc.) on 2D Surface!
      if (world.resourceNodes && world.resourceNodes.length && scale >= 0.35) {
        const pulse = 0.5 + 0.5 * Math.sin(world.time * 3.2);
        ctx.font = '700 11px "Segoe UI Emoji", "Segoe UI", sans-serif';
        for (let i = 0; i < world.resourceNodes.length; i++) {
          const nd = world.resourceNodes[i];
          const vx = visX(nd.tx);
          if (vx < -9000) continue;
          const sx = ox + (vx * TILE) * scale;
          const sy = oy + (nd.ty * TILE) * scale;
          if (sx < -40 || sx > canvasW + 40 || sy < -40 || sy > canvasH + 40) continue;
          ctx.save();
          ctx.strokeStyle = nd.color || '#ffd654';
          ctx.globalAlpha = 0.45 + pulse * 0.4;
          ctx.lineWidth = nd.rich ? 2.0 : 1.3;
          ctx.beginPath();
          ctx.arc(sx, sy, 6 + pulse * 4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 0.95;
          ctx.fillStyle = 'rgba(10, 14, 24, 0.85)';
          ctx.beginPath();
          ctx.arc(sx, sy, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.fillText(nd.icon || '⛏', sx, sy + 4);
          if (scale >= 2.2) {
            ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
            ctx.fillStyle = nd.color || '#ffe88a';
            ctx.fillText(CE.tr ? CE.tr(nd.name) : nd.name, sx, sy + 17);
            ctx.font = '700 11px "Segoe UI Emoji", "Segoe UI", sans-serif';
          }
          ctx.restore();
        }
      }

      if (world.modSandbox) {
        world.modSandbox.render2D(ctx, ox, oy, scale, visX, canvasW, canvasH);
      }

      // ---- 2D BALLISTIC MISSILES, ORBITING SPACE BASES & ABM LASERS ----
      if (world.missiles && world.missiles.length) {
        for (let i = 0; i < world.missiles.length; i++) {
          const m = world.missiles[i];
          const vx = visX(m.x);
          if (vx < -9000) continue;
          const t = Math.max(0, Math.min(1, m.progress));
          const sx = ox + (vx * TILE) * scale;
          const sy = oy + (m.y * TILE) * scale;
          const altPx = Math.sin(t * Math.PI) * 95 * Math.max(0.45, Math.min(2.2, scale * 0.4));
          ctx.save();
          // Ground shadow
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.beginPath(); ctx.ellipse(sx, sy + 2, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
          // Glowing contrail from launch point (if visible)
          const fVx = visX(m.fromTx);
          if (fVx > -9000) {
            const fsx = ox + (fVx * TILE) * scale;
            const fsy = oy + (m.fromTy * TILE) * scale;
            ctx.strokeStyle = 'rgba(255, 118, 66, 0.72)';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(fsx, fsy);
            ctx.quadraticCurveTo((fsx + sx) * 0.5, Math.min(fsy, sy) - altPx * 1.4, sx, sy - altPx);
            ctx.stroke();
          }
          // Warhead flame
          ctx.fillStyle = '#fff09e';
          ctx.shadowColor = '#ff5238'; ctx.shadowBlur = 12;
          ctx.beginPath(); ctx.arc(sx, sy - altPx, 5.2, 0, Math.PI * 2); ctx.fill();
          ctx.shadowBlur = 0;
          ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
          ctx.fillStyle = '#ff8a70';
          ctx.fillText('🚀 ICBM', sx, sy - altPx - 11);
          ctx.restore();
        }
      }

      if (world.spaceBases && world.spaceBases.length) {
        const tr = CE.tr ? CE.tr : (s) => s;
        for (let i = 0; i < world.spaceBases.length; i++) {
          const b = world.spaceBases[i];
          const vx = visX(b.x);
          if (vx < -9000) continue;
          const sx = ox + (vx * TILE) * scale;
          const sy = oy + (b.y * TILE) * scale;
          if (sx < -60 || sx > canvasW + 60 || sy < -60 || sy > canvasH + 60) continue;
          ctx.save();
          // High-orbit shadow on surface
          ctx.fillStyle = 'rgba(0, 10, 24, 0.35)';
          ctx.beginPath(); ctx.ellipse(sx + 12, sy + 18, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
          // Cyan orbital scan cone
          ctx.strokeStyle = 'rgba(107, 232, 255, 0.28)';
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(sx, sy, 18, 0, Math.PI * 2); ctx.stroke();
          // Space Base hull + solar arrays
          ctx.shadowColor = '#6be8ff'; ctx.shadowBlur = 10;
          ctx.fillStyle = '#38a8ff';
          ctx.fillRect(sx - 16, sy - 3, 11, 6);
          ctx.fillRect(sx + 5, sy - 3, 11, 6);
          ctx.fillStyle = '#eef8ff';
          ctx.beginPath(); ctx.arc(sx, sy, 5, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = b.color || '#7ce8ff'; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
          ctx.fillStyle = '#bff4ff';
          ctx.fillText(`🛰 ${tr(b.name)}`, sx, sy - 12);
          ctx.restore();
        }
      }

      if (world.laserIntercepts && world.laserIntercepts.length) {
        for (let i = 0; i < world.laserIntercepts.length; i++) {
          const lz = world.laserIntercepts[i];
          const vA = visX(lz.fromTx), vB = visX(lz.toTx);
          if (vA < -9000 || vB < -9000) continue;
          const alpha = Math.max(0, 1 - lz.age / lz.life);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = '#5ee8ff'; ctx.lineWidth = 3;
          ctx.shadowColor = '#5ee8ff'; ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.moveTo(ox + vA * TILE * scale, oy + lz.fromTy * TILE * scale);
          ctx.lineTo(ox + vB * TILE * scale, oy + lz.toTy * TILE * scale);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Highlight Beacon when clicking a Вестник headline!
      if (world.focusPing) {
        const fp = world.focusPing;
        const vx = visX(fp.tx);
        if (vx > -9000) {
          const sx = ox + (vx * TILE) * scale;
          const sy = oy + (fp.ty * TILE) * scale;
          const prog = Math.min(1, fp.age / fp.life);
          const pulse = (fp.age * 1.4) % 1;
          ctx.save();
          ctx.strokeStyle = fp.color || '#ffe38a';
          ctx.lineWidth = 2.6;
          ctx.globalAlpha = (1 - prog) * (1 - pulse * 0.65);
          ctx.beginPath();
          ctx.arc(sx, sy, 14 + pulse * 48, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(sx, sy, 8 + ((pulse + 0.5) % 1) * 38, 0, Math.PI * 2);
          ctx.stroke();
          if (fp.label) {
            ctx.globalAlpha = Math.max(0.15, 1 - prog * 0.8);
            ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
            const tw = ctx.measureText(fp.label).width + 16;
            ctx.fillStyle = 'rgba(10, 16, 30, 0.92)';
            ctx.fillRect(sx - tw * 0.5, sy - 38, tw, 20);
            ctx.strokeStyle = '#7ce8ff'; ctx.lineWidth = 1.2;
            ctx.strokeRect(sx - tw * 0.5, sy - 38, tw, 20);
            ctx.fillStyle = '#ffe88a';
            ctx.fillText(fp.label, sx, sy - 24);
          }
          ctx.restore();
        }
      }

      if (world.rules.activeLawLabel) {
        ctx.font = '700 11.5px "Segoe UI", system-ui, sans-serif';
        const txt = world.rules.activeLawLabel;
        const lw = ctx.measureText(txt).width + 24;
        ctx.fillStyle = 'rgba(26, 14, 38, 0.9)';
        ctx.fillRect(canvasW * 0.5 - lw * 0.5, 10, lw, 24);
        ctx.strokeStyle = '#ff9ec7'; ctx.lineWidth = 1.2;
        ctx.strokeRect(canvasW * 0.5 - lw * 0.5, 10, lw, 24);
        ctx.fillStyle = '#ffd4e7'; ctx.fillText(txt, canvasW * 0.5, 26);
      }
      ctx.restore();
    }

    drawMinimap(ctx, canvasW, canvasH, world, cam, viewW, viewH) {
      const mw = this.miniW, mh = this.miniH;
      const mx = canvasW - mw - 12, my = canvasH - mh - 12;

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = 'rgba(7, 10, 18, 0.92)';
      ctx.fillRect(mx - 2, my - 2, mw + 4, mh + 4);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.miniCanvas, mx, my, mw, mh);

      // Rail / Trade Routes on Minimap!
      if (world.logistics && world.logistics.tradeRoutes) {
        ctx.lineWidth = 1;
        for (const rt of world.logistics.tradeRoutes) {
          const cA = world.cities.find((c) => c.id === rt.fromCityId);
          const cB = world.cities.find((c) => c.id === rt.toCityId);
          if (!cA || !cB || Math.abs(cA.tx - cB.tx) > MAP_W * 0.45) continue;
          ctx.strokeStyle = rt.mode === 'rail' ? 'rgba(255, 224, 102, 0.72)' : 'rgba(200, 212, 232, 0.35)';
          ctx.beginPath();
          ctx.moveTo(mx + (cA.tx / MAP_W) * mw, my + (cA.ty / MAP_H) * mh);
          ctx.lineTo(mx + (cB.tx / MAP_W) * mw, my + (cB.ty / MAP_H) * mh);
          ctx.stroke();
        }
      }

      // Cities & Wonders on Minimap
      for (const city of world.cities) {
        const civ = world.getCiv(city.civIdx);
        if (!civ || !civ.alive) continue;
        const cx = mx + (city.tx / MAP_W) * mw, cy = my + (city.ty / MAP_H) * mh;
        ctx.fillStyle = '#090b12'; ctx.fillRect(cx - 2.5, cy - 2.5, 5, 5);
        ctx.fillStyle = civ.color; ctx.fillRect(cx - 1.5, cy - 1.5, 3, 3);
      }
      if (world.wonders) {
        ctx.fillStyle = '#ffe88a';
        for (const wn of world.wonders) ctx.fillRect(mx + (wn.tx / MAP_W) * mw - 1.5, my + (wn.ty / MAP_H) * mh - 1.5, 3, 3);
      }
      // Spinning Cyclones on Minimap!
      if (world.weather && world.weather.cyclones) {
        ctx.strokeStyle = '#7ce8ff'; ctx.lineWidth = 1.2;
        for (const cyc of world.weather.cyclones) {
          ctx.beginPath(); ctx.arc(mx + (cyc.x / MAP_W) * mw, my + (cyc.y / MAP_H) * mh, 3.5, 0, Math.PI * 2); ctx.stroke();
        }
      }

      // Camera Viewport Box
      const rx = mx + (((cam.x - viewW * 0.5) % BUF_W + BUF_W) % BUF_W / BUF_W) * mw;
      const ry = my + (clamp(cam.y - viewH * 0.5, 0, BUF_H) / BUF_H) * mh;
      const rw = Math.min(mw, (viewW / BUF_W) * mw);
      const rh = Math.min(mh, (viewH / BUF_H) * mh);
      ctx.strokeStyle = '#ffe38a'; ctx.lineWidth = 1.4;
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.strokeStyle = '#33405c'; ctx.lineWidth = 1;
      ctx.strokeRect(mx - 2, my - 2, mw + 4, mh + 4);
      ctx.restore();

      return { mx, my, mw, mh };
    }
  }

  CE.WorldRenderer = WorldRenderer;
})(window);
