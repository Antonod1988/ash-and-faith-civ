// ASH & FAITH v7: PLANET ENGINE — Living Weather, Coriolis Cyclones/Hurricanes, Seasons & Cloud Sphere
// Spawns spinning cyclones over warm tropical oceans, moves them along trade winds (360-deg wrap!),
// waters farms, extinguishes fires, causes floods in lowlands, sinks unprotected ships at Cat 4-5,
// and generates a live 512x256 RGBA cloud canvas for the WebGL2 3D Globe!
(function (global) {
  'use strict';

  const CE = (global.CivEngine = global.CivEngine || {});
  const { MAP_W, MAP_H, clamp, wrapX, planetDist } = CE;

  const SEASON_NAMES = ['Весна', 'Лето', 'Осень', 'Зима'];
  const SEASON_ICONS = ['🌸', '☀', '🍂', '❄'];

  class WeatherEngine {
    constructor() {
      this.seasonProgress = 0.6; // 0..4 (0=Spring, 1=Summer, 2=Autumn, 3=Winter)
      this.cyclones = [];        // { id, x, y, vx, vy, r, category (1..5), spin, age, life, overLand }
      this.rainBands = [];       // Ambient cloud/rain fronts drifting across the globe
      this.nextId = 1;
      this.spawnTimer = 6;
      this.cloudDirty = true;
      this._cloudTimer = 0;

      // Offscreen 512x256 cloud texture for the WebGL2 3D Globe (and optional minimap)
      this.cloudW = 512;
      this.cloudH = 256;
      this.cloudCanvas = (typeof document !== 'undefined') ? document.createElement('canvas') : null;
      if (this.cloudCanvas) {
        this.cloudCanvas.width = this.cloudW;
        this.cloudCanvas.height = this.cloudH;
        this.cloudCtx = this.cloudCanvas.getContext('2d');
      } else {
        this.cloudCtx = null;
      }
    }

    reset(terrain) {
      this.seasonProgress = 0.75; // Pleasant late spring / early summer at start
      this.cyclones.length = 0;
      this.rainBands.length = 0;
      this.spawnTimer = 5;

      // Seed 14 drifting atmospheric cloud bands across latitudes (trade winds + westerlies)
      for (let i = 0; i < 14; i++) {
        const y = 110 + Math.random() * (MAP_H - 220);
        const isTropical = Math.abs(y - MAP_H * 0.5) < MAP_H * 0.24;
        this.rainBands.push({
          x: Math.random() * MAP_W,
          y,
          vx: isTropical ? -(12 + Math.random() * 10) : (10 + Math.random() * 12),
          rx: 55 + Math.random() * 85,
          ry: 16 + Math.random() * 24,
          alpha: 0.22 + Math.random() * 0.24,
        });
      }

      // Start with 2 visible spinning tropical cyclones over oceans so the 3D Globe immediately looks alive!
      if (terrain) {
        this.spawnTropicalCyclone(terrain, true);
        this.spawnTropicalCyclone(terrain, true);
      }
      this.renderCloudCanvas();
    }

    getSeasonInfo() {
      const idx = Math.floor(this.seasonProgress) % 4;
      // Smooth sine wave: +17C in Summer, -17C in Winter (Northern Hemisphere; opposite in South!)
      const tempOffset = Math.sin((this.seasonProgress / 4) * Math.PI * 2) * 17;
      return {
        index: idx,
        name: SEASON_NAMES[idx],
        icon: SEASON_ICONS[idx],
        tempOffset,
      };
    }

    spawnCycloneAt(tx, ty, category) {
      const y = clamp(ty, 90, MAP_H - 90);
      const x = wrapX(tx);
      const isNorth = y < MAP_H * 0.5;
      const cat = clamp(category || (2 + ((Math.random() * 3) | 0)), 1, 5);
      const c = {
        id: this.nextId++,
        x, y,
        vx: (Math.abs(y - MAP_H * 0.5) < 220 ? -1 : 1) * (10 + cat * 2.4),
        vy: isNorth ? -(2.2 + Math.random() * 2.5) : (2.2 + Math.random() * 2.5),
        r: 28 + cat * 9,
        category: cat,
        spin: isNorth ? -1 : 1, // Real Coriolis effect: CCW in North, CW in South!
        rot: Math.random() * Math.PI * 2,
        age: 0,
        life: 36 + cat * 10,
        overLand: false,
      };
      this.cyclones.push(c);
      if (this.cyclones.length > 5) this.cyclones.shift();
      this.cloudDirty = true;
      return c;
    }

    spawnTropicalCyclone(terrain, silent) {
      // Find warm tropical ocean patch (lat 10..32 deg North or South)
      for (let attempt = 0; attempt < 30; attempt++) {
        const x = Math.floor(Math.random() * MAP_W);
        const north = Math.random() < 0.55;
        const y = north
          ? Math.floor(MAP_H * (0.28 + Math.random() * 0.16))
          : Math.floor(MAP_H * (0.56 + Math.random() * 0.16));
        if (terrain.isWater(x, y)) {
          return this.spawnCycloneAt(x, y, silent ? 3 : (2 + ((Math.random() * 4) | 0)));
        }
      }
      return this.spawnCycloneAt(Math.floor(Math.random() * MAP_W), Math.floor(MAP_H * 0.36), 3);
    }

    step(dt, world) {
      const terrain = world.terrain;
      // 1 full seasonal cycle every ~140 simulation seconds
      this.seasonProgress = (this.seasonProgress + dt * 0.028) % 4;

      // Drift ambient cloud fronts across the 360-degree globe
      for (let i = 0; i < this.rainBands.length; i++) {
        const b = this.rainBands[i];
        b.x = wrapX(b.x + b.vx * dt);
      }

      // Periodic natural cyclone spawning over tropical oceans
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = 18 + Math.random() * 16;
        if (this.cyclones.length < 3) {
          const cyc = this.spawnTropicalCyclone(terrain, false);
          if (cyc && cyc.category >= 4 && world.logEvent) {
            world.logEvent(`🌀 Над океаном сформировался ураган Кат.${cyc.category}!`, 'disaster');
          }
        }
      }

      // Simulate active spinning cyclones & their real gameplay effects!
      for (let i = this.cyclones.length - 1; i >= 0; i--) {
        const c = this.cyclones[i];
        c.age += dt;
        c.rot += c.spin * (1.8 + c.category * 0.45) * dt;

        // Move along trade winds & curve poleward (Coriolis recurvature!)
        const distEq = Math.abs(c.y - MAP_H * 0.5);
        if (distEq > MAP_H * 0.25) c.vx = Math.min(24, c.vx + 2.5 * dt); // Westerlies push east!
        c.x = wrapX(c.x + c.vx * dt);
        c.y = clamp(c.y + c.vy * dt, 70, MAP_H - 70);

        const overWater = terrain.isWater(Math.round(c.x), Math.round(c.y));
        c.overLand = !overWater;

        // Warm ocean intensifies hurricanes; land friction gradually weakens them
        if (overWater && distEq < MAP_H * 0.28 && Math.random() < dt * 0.08 && c.category < 5) {
          c.category++;
          c.r = 28 + c.category * 9;
        } else if (!overWater && Math.random() < dt * 0.14) {
          if (c.category > 1) { c.category--; c.r = 28 + c.category * 9; }
          else c.age += dt * 1.8;
        }

        // Gameplay effects under the cyclone:
        // 1. Rain waters farms & cools/extinguishes surface lava/ash, and floods lowlands!
        const samples = 4 + c.category * 2;
        for (let s = 0; s < samples; s++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = Math.random() * c.r;
          const tx = wrapX(Math.round(c.x + Math.cos(ang) * dist));
          const ty = clamp(Math.round(c.y + Math.sin(ang) * dist), 2, MAP_H - 3);
          const id = ty * MAP_W + tx;
          if (terrain.water[id] === 0) {
            if (terrain.wheat[id] > 0 && terrain.wheat[id] < 100) {
              terrain.wheat[id] = Math.min(100, terrain.wheat[id] + 12);
            }
            if (terrain.ash[id] > 0) {
              terrain.ash[id] = Math.max(0, terrain.ash[id] - 25);
              terrain.markChunkDirtyTile(tx, ty);
            }
            if (c.category >= 3 && terrain.height[id] < terrain.seaLevel + 24 && Math.random() < 0.25) {
              terrain.surfaceWater[id] = Math.min(255, terrain.surfaceWater[id] + 95);
              if (terrain.floodActive.length < 3000) terrain.floodActive.push(id);
              terrain.markChunkDirtyTile(tx, ty);
            }
          }
        }

        // 2. Category 4-5 hurricanes damage unprotected ships & weak coastal buildings (Statue of Poseidon protects!)
        if (c.category >= 4 && world.ships && Math.random() < dt * 1.6) {
          for (let s = world.ships.length - 1; s >= 0; s--) {
            const sh = world.ships[s];
            if (planetDist(sh.x, sh.y, c.x, c.y) < c.r * 0.75) {
              const civ = world.civs[sh.civ];
              const hasPoseidon = civ && civ.wonderBonuses && civ.wonderBonuses.poseidon;
              if (!hasPoseidon) {
                sh.hp -= (8 + c.category * 4) * dt * 3;
                if (sh.hp <= 0) {
                  world.ships.splice(s, 1);
                  if (world.spawnFx) world.spawnFx(sh.x, sh.y, '#7ce8ff', 6);
                }
              }
            }
          }
        }

        if (c.age >= c.life) {
          this.cyclones.splice(i, 1);
        }
      }

      // Periodically repaint the 512x256 3D Globe Cloud Texture (~5 Hz is super smooth & almost zero CPU!)
      this._cloudTimer += dt;
      if (this._cloudTimer >= 0.22) {
        this._cloudTimer = 0;
        this.renderCloudCanvas();
        this.cloudDirty = true;
      }
    }

    // Paint semi-transparent white clouds + vivid spinning hurricane spirals onto cloudCanvas (512x256)
    renderCloudCanvas() {
      const ctx = this.cloudCtx;
      if (!ctx) return;
      const W = this.cloudW, H = this.cloudH;
      const sx = W / MAP_W, sy = H / MAP_H;
      ctx.clearRect(0, 0, W, H);

      // 1. Ambient atmospheric cloud bands (wrapped horizontally for seamless 3D globe!)
      for (let i = 0; i < this.rainBands.length; i++) {
        const b = this.rainBands[i];
        const cx = b.x * sx, cy = b.y * sy;
        const rx = b.rx * sx, ry = b.ry * sy;
        for (let wrap = -1; wrap <= 1; wrap++) {
          const px = cx + wrap * W;
          if (px + rx < 0 || px - rx > W) continue;
          const grad = ctx.createRadialGradient(px, cy, 1, px, cy, Math.max(rx, ry));
          grad.addColorStop(0, `rgba(245, 250, 255, ${b.alpha.toFixed(2)})`);
          grad.addColorStop(0.6, `rgba(226, 238, 252, ${(b.alpha * 0.45).toFixed(2)})`);
          grad.addColorStop(1, 'rgba(220, 235, 255, 0)');
          ctx.fillStyle = grad;
          ctx.save();
          ctx.translate(px, cy);
          ctx.scale(1, ry / Math.max(1, rx));
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 2. Spinning Hurricane / Cyclone Spirals (iconic from 3D Google Earth orbit!)
      for (let i = 0; i < this.cyclones.length; i++) {
        const c = this.cyclones[i];
        const cx = c.x * sx, cy = c.y * sy;
        const r = Math.max(6, c.r * sx * 1.15);

        for (let wrap = -1; wrap <= 1; wrap++) {
          const px = cx + wrap * W;
          if (px + r < 0 || px - r > W) continue;

          // Soft white outer storm cloud halo
          const halo = ctx.createRadialGradient(px, cy, r * 0.12, px, cy, r);
          halo.addColorStop(0, 'rgba(255,255,255,0.0)');
          halo.addColorStop(0.24, `rgba(255,255,255,${(0.55 + c.category * 0.08).toFixed(2)})`);
          halo.addColorStop(0.7, 'rgba(230,242,255,0.38)');
          halo.addColorStop(1, 'rgba(220,235,255,0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(px, cy, r, 0, Math.PI * 2);
          ctx.fill();

          // 3 distinct logarithmic spiral cloud arms!
          ctx.save();
          ctx.translate(px, cy);
          ctx.strokeStyle = 'rgba(255,255,255,0.88)';
          ctx.lineWidth = Math.max(1.2, r * 0.14);
          ctx.lineCap = 'round';
          for (let arm = 0; arm < 3; arm++) {
            const baseA = c.rot + (arm * Math.PI * 2) / 3;
            ctx.beginPath();
            for (let t = 0.18; t <= 1.0; t += 0.1) {
              const a = baseA + c.spin * t * 2.8;
              const rad = r * t * 0.92;
              const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
              if (t <= 0.2) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    }
  }

  CE.WeatherEngine = WeatherEngine;
})(window);
