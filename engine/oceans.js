// ASH & FAITH v7: PLANET ENGINE — Living Oceans, Fish Shoals, Whales, Kraken & Fishing Fleets
// Populates global oceans with migrating fish schools, whale pods, sharks & deep-sea Leviathans/Kraken.
// Coastal cities with Docks launch Fishing & Whaling boats that feed growing megacities!
(function (global) {
  'use strict';

  const CE = (global.CivEngine = global.CivEngine || {});
  const { MAP_W, MAP_H, clamp, wrapX, wrapDX, planetDist } = CE;

  class OceanEngine {
    constructor() {
      this.fishShoals = [];    // { x, y, vx, vy, amount, maxAmount }
      this.whales = [];        // { x, y, vx, vy, hp, age }
      this.monsters = [];      // { kind: 'shark'|'kraken', x, y, vx, vy, hp, maxHp, cd }
      this.fishingBoats = [];  // { civ, cityId, dockX, dockY, x, y, cargo, maxCargo, state, targetIdx, hp }
      this.spawnTimer = 3;
    }

    reset(terrain) {
      this.fishShoals.length = 0;
      this.whales.length = 0;
      this.monsters.length = 0;
      this.fishingBoats.length = 0;
      this.spawnTimer = 2.5;

      // 1. Seed 70 rich Fish Shoals mostly in coastal shelf waters (water === 1)
      for (let i = 0; i < 420 && this.fishShoals.length < 70; i++) {
        const x = Math.floor(Math.random() * MAP_W);
        const y = Math.floor(80 + Math.random() * (MAP_H - 160));
        const w = terrain.water[y * MAP_W + x];
        if (w === 1 || (w === 2 && Math.random() < 0.22)) {
          const ang = Math.random() * Math.PI * 2;
          this.fishShoals.push({
            x, y,
            vx: Math.cos(ang) * 2.2,
            vy: Math.sin(ang) * 1.4,
            amount: 90 + Math.random() * 90,
            maxAmount: 180,
          });
        }
      }

      // 2. Seed 22 Whale Pods in deep oceans (water === 2)
      for (let i = 0; i < 200 && this.whales.length < 22; i++) {
        const x = Math.floor(Math.random() * MAP_W);
        const y = Math.floor(90 + Math.random() * (MAP_H - 180));
        if (terrain.water[y * MAP_W + x] === 2) {
          const ang = Math.random() * Math.PI * 2;
          this.whales.push({
            x, y,
            vx: Math.cos(ang) * 3.0,
            vy: Math.sin(ang) * 1.8,
            hp: 120,
            age: Math.random() * 20,
          });
        }
      }

      // 3. Seed 10 Sharks + 3 Legendary Deep-Sea Kraken / Leviathans!
      for (let i = 0; i < 160 && this.monsters.length < 13; i++) {
        const x = Math.floor(Math.random() * MAP_W);
        const y = Math.floor(110 + Math.random() * (MAP_H - 220));
        if (terrain.water[y * MAP_W + x] === 2) {
          const isKraken = this.monsters.length < 3;
          const ang = Math.random() * Math.PI * 2;
          this.monsters.push({
            kind: isKraken ? 'kraken' : 'shark',
            x, y,
            vx: Math.cos(ang) * (isKraken ? 3.5 : 5.8),
            vy: Math.sin(ang) * (isKraken ? 2.5 : 4.2),
            hp: isKraken ? 360 : 85,
            maxHp: isKraken ? 360 : 85,
            cd: 0,
          });
        }
      }
    }

    step(dt, world) {
      const terrain = world.terrain;

      // 1. Migrate fish shoals gently along water currents & replenish fish stock
      for (let i = 0; i < this.fishShoals.length; i++) {
        const f = this.fishShoals[i];
        f.amount = Math.min(f.maxAmount, f.amount + dt * 1.4);
        const nx = wrapX(f.x + f.vx * dt);
        const ny = clamp(f.y + f.vy * dt, 55, MAP_H - 55);
        if (terrain.isWater(Math.round(nx), Math.round(ny))) {
          f.x = nx; f.y = ny;
        } else {
          f.vx = -f.vx + (Math.random() - 0.5) * 1.2;
          f.vy = -f.vy + (Math.random() - 0.5) * 1.2;
        }
      }

      // 2. Migrate Whale pods across deep oceans
      for (let i = 0; i < this.whales.length; i++) {
        const w = this.whales[i];
        w.age += dt;
        const nx = wrapX(w.x + w.vx * dt);
        const ny = clamp(w.y + w.vy * dt, 65, MAP_H - 65);
        if (terrain.isWater(Math.round(nx), Math.round(ny))) {
          w.x = nx; w.y = ny;
        } else {
          w.vx = -w.vx; w.vy = -w.vy;
        }
      }

      // 3. Move Sharks & Kraken; Kraken attacks nearby unguarded trade/fishing ships!
      for (let i = this.monsters.length - 1; i >= 0; i--) {
        const m = this.monsters[i];
        m.cd = Math.max(0, m.cd - dt);

        // Hunt nearest ship or boat within range
        let prey = null, bestD = m.kind === 'kraken' ? 75 : 45;
        if (world.ships) {
          for (let s = 0; s < world.ships.length; s++) {
            const sh = world.ships[s];
            const d = planetDist(m.x, m.y, sh.x, sh.y);
            if (d < bestD) { bestD = d; prey = sh; }
          }
        }
        if (prey) {
          const dx = wrapDX(m.x, prey.x), dy = prey.y - m.y;
          const dist = Math.max(0.5, Math.hypot(dx, dy));
          const spd = m.kind === 'kraken' ? 6.5 : 8.2;
          const nx = wrapX(m.x + (dx / dist) * spd * dt);
          const ny = clamp(m.y + (dy / dist) * spd * dt, 45, MAP_H - 45);
          if (terrain.isWater(Math.round(nx), Math.round(ny))) { m.x = nx; m.y = ny; }
          if (dist < 6 && m.cd <= 0) {
            m.cd = 1.4;
            const civ = world.civs[prey.civ];
            const hasPoseidon = civ && civ.wonderBonuses && civ.wonderBonuses.poseidon;
            prey.hp -= hasPoseidon ? 6 : (m.kind === 'kraken' ? 28 : 11);
            m.hp -= 12; // Ship crew fights back!
            if (world.spawnFx) world.spawnFx(prey.x, prey.y, m.kind === 'kraken' ? '#48e6b8' : '#ff6b6b', 4);
            if (m.hp <= 0) {
              if (civ) civ.gold += 35;
              if (m.kind === 'kraken' && world.logEvent) {
                world.logEvent(`🐙 Флот ${civ ? civ.name : ''} одолел морского Кракена!`, 'good');
              }
              this.monsters.splice(i, 1);
              continue;
            }
          }
        } else {
          const nx = wrapX(m.x + m.vx * dt);
          const ny = clamp(m.y + m.vy * dt, 55, MAP_H - 55);
          if (terrain.isWater(Math.round(nx), Math.round(ny))) { m.x = nx; m.y = ny; }
          else { m.vx = -m.vx; m.vy = -m.vy; }
        }
      }

      // 4. Periodically launch coastal Fishing Boats from cities with Docks!
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = 4.5;
        this._spawnFishingBoats(world);
      }

      // 5. Simulate Fishing Boats harvesting Fish Shoals & delivering Food + Oil back to their City!
      for (let i = this.fishingBoats.length - 1; i >= 0; i--) {
        const b = this.fishingBoats[i];
        const civ = world.civs[b.civ];
        const city = world.cities && world.cities.find((c) => c.id === b.cityId);
        if (!civ || !civ.alive || !city) {
          this.fishingBoats.splice(i, 1);
          continue;
        }

        if (b.state === 'fish') {
          let shoal = this.fishShoals[b.targetIdx];
          if (!shoal || shoal.amount < 10) {
            // Find nearest rich shoal
            let bestI = -1, bestD = 260;
            for (let k = 0; k < this.fishShoals.length; k++) {
              if (this.fishShoals[k].amount < 15) continue;
              const d = planetDist(b.x, b.y, this.fishShoals[k].x, this.fishShoals[k].y);
              if (d < bestD) { bestD = d; bestI = k; }
            }
            b.targetIdx = bestI;
            shoal = bestI >= 0 ? this.fishShoals[bestI] : null;
          }
          if (!shoal) { b.state = 'return'; continue; }

          const dx = wrapDX(b.x, shoal.x), dy = shoal.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 5) {
            const nx = wrapX(b.x + (dx / dist) * 9.5 * dt);
            const ny = clamp(b.y + (dy / dist) * 9.5 * dt, 10, MAP_H - 10);
            if (terrain.isWater(Math.round(nx), Math.round(ny))) { b.x = nx; b.y = ny; }
            else { b.x = nx; b.y = ny; } // Coastal skim
          } else {
            const catchAmt = Math.min(shoal.amount, 14 * dt);
            shoal.amount -= catchAmt;
            b.cargo += catchAmt;
            if (b.cargo >= b.maxCargo || shoal.amount < 8) b.state = 'return';
          }
        } else {
          // Return catch to home dock -> feeds city!
          const dx = wrapDX(b.x, b.dockX), dy = b.dockY - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 6) {
            b.x = wrapX(b.x + (dx / dist) * 10.5 * dt);
            b.y = clamp(b.y + (dy / dist) * 10.5 * dt, 10, MAP_H - 10);
          } else {
            const poseidonMul = civ.wonderBonuses && civ.wonderBonuses.poseidon ? 2.0 : 1.0;
            const delivered = Math.round(b.cargo * poseidonMul);
            civ.food += delivered;
            city.foodProduced = (city.foodProduced || 0) + delivered;
            b.cargo = 0;
            b.state = 'fish';
          }
        }
      }
    }

    _spawnFishingBoats(world) {
      if (!world.cities || this.fishingBoats.length >= 36) return;
      for (let i = 0; i < world.cities.length; i++) {
        const city = world.cities[i];
        const dock = world.buildings.find((b) => b.cityId === city.id && b.type === 'dock');
        if (!dock) continue;
        const count = this.fishingBoats.filter((fb) => fb.cityId === city.id).length;
        if (count >= 2) continue;

        // Place boat on nearest water tile next to dock
        const t = world.terrain;
        let wx = dock.tx, wy = dock.ty;
        for (let r = 1; r <= 6; r++) {
          let found = false;
          for (let a = 0; a < 8; a++) {
            const ang = (a / 8) * Math.PI * 2;
            const cx = wrapX(Math.round(dock.tx + Math.cos(ang) * r));
            const cy = clamp(Math.round(dock.ty + Math.sin(ang) * r), 4, MAP_H - 4);
            if (t.isWater(cx, cy)) { wx = cx; wy = cy; found = true; break; }
          }
          if (found) break;
        }
        this.fishingBoats.push({
          civ: city.civ,
          cityId: city.id,
          dockX: wx, dockY: wy,
          x: wx, y: wy,
          cargo: 0,
          maxCargo: 28,
          state: 'fish',
          targetIdx: -1,
          hp: 50,
        });
      }
    }
  }

  CE.OceanEngine = OceanEngine;
})(window);
