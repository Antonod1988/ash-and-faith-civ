// ASH & FAITH v7: PLANET ENGINE — Transport Tycoon Logistics: A* Roads, Railways, Bridges, Trade & Trains
// Connects settlements & countries with terrain-respecting roads, stone highways, bridges, and iron railways.
// Runs multi-car Steam Trains (locomotive + 3-4 articulated wagons) along rail tracks & international trade contracts!
(function (global) {
  'use strict';

  const CE = (global.CivEngine = global.CivEngine || {});
  const { MAP_W, MAP_H, ROADS, clamp, wrapX, wrapDX, planetDist } = CE;

  // Lightweight binary min-heap for fast A* over 2048x1024 planet
  class MinHeap {
    constructor() { this.items = []; }
    push(node) {
      const a = this.items;
      a.push(node);
      let i = a.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (a[p].f <= a[i].f) break;
        const tmp = a[p]; a[p] = a[i]; a[i] = tmp;
        i = p;
      }
    }
    pop() {
      const a = this.items;
      if (!a.length) return null;
      const top = a[0];
      const last = a.pop();
      if (a.length) {
        a[0] = last;
        let i = 0;
        const n = a.length;
        while (true) {
          let l = i * 2 + 1, r = l + 1, s = i;
          if (l < n && a[l].f < a[s].f) s = l;
          if (r < n && a[r].f < a[s].f) s = r;
          if (s === i) break;
          const tmp = a[i]; a[i] = a[s]; a[s] = tmp;
          i = s;
        }
      }
      return top;
    }
    get size() { return this.items.length; }
  }

  class LogisticsEngine {
    constructor() {
      this.tradeRoutes = []; // { id, fromCityId, toCityId, fromCiv, toCiv, mode, resource, path, goldPerTrip, trips }
      this.trains = [];      // { id, routeId, civ, path, distPos, totalLen, dir, speed, wagons, cargo, resource }
      this.cityCars = [];    // SimCity urban traffic! { cityId, civ, x, y, dx, dy, speed, kind, color, stopped }
      this.nextRouteId = 1;
      this.nextTrainId = 1;
      this.planTimer = 3.0;
      this.trafficTimer = 0.8;
    }

    reset() {
      this.tradeRoutes.length = 0;
      this.trains.length = 0;
      this.cityCars.length = 0;
      this.nextRouteId = 1;
      this.nextTrainId = 1;
      this.planTimer = 2.5;
      this.trafficTimer = 0.4;
    }

    // Coarse step-4 A* pathfinder (512x256 macro grid: ultra-fast across continents, avoids snow peaks, bridges straits!)
    findPath(terrain, x0, y0, x1, y1, roadType, maxExpansions) {
      const STEP = 4;
      const sx = (wrapX(Math.round(x0)) / STEP) | 0;
      const sy = clamp((Math.round(y0) / STEP) | 0, 2, ((MAP_H / STEP) | 0) - 3);
      const gx = (wrapX(Math.round(x1)) / STEP) | 0;
      const gy = clamp((Math.round(y1) / STEP) | 0, 2, ((MAP_H / STEP) | 0) - 3);

      const GW = (MAP_W / STEP) | 0;
      const GH = (MAP_H / STEP) | 0;
      const keyOf = (cx, cy) => cy * GW + cx;
      const heur = (cx, cy) => {
        let dx = Math.abs(gx - cx);
        if (dx > GW * 0.5) dx = GW - dx;
        return Math.hypot(dx, gy - cy);
      };

      const startKey = keyOf(sx, sy);
      const goalKey = keyOf(gx, gy);
      const gScore = new Map();
      const parent = new Map();
      const closed = new Set();
      const open = new MinHeap();

      gScore.set(startKey, 0);
      open.push({ x: sx, y: sy, k: startKey, f: heur(sx, sy) });

      const dirs = [
        [1, 0, 1.0], [-1, 0, 1.0], [0, 1, 1.0], [0, -1, 1.0],
        [1, 1, 1.41], [-1, 1, 1.41], [1, -1, 1.41], [-1, -1, 1.41],
      ];
      const limit = maxExpansions || 3200;
      let expanded = 0;
      let bestKey = startKey, bestH = heur(sx, sy);
      const allowBridge = roadType === ROADS.RAIL || roadType === ROADS.PAVED || roadType === ROADS.BRIDGE;

      while (open.size > 0 && expanded < limit) {
        const cur = open.pop();
        if (closed.has(cur.k)) continue;
        closed.add(cur.k);
        expanded++;

        const hNow = heur(cur.x, cur.y);
        if (hNow < bestH) { bestH = hNow; bestKey = cur.k; }
        if (cur.k === goalKey || hNow <= 1.5) {
          bestKey = cur.k;
          break;
        }

        const curTx = cur.x * STEP, curTy = cur.y * STEP;
        const curH = terrain.height[curTy * MAP_W + curTx];
        const curG = gScore.get(cur.k);

        for (let d = 0; d < 8; d++) {
          let nx = cur.x + dirs[d][0];
          if (nx < 0) nx += GW; else if (nx >= GW) nx -= GW;
          const ny = cur.y + dirs[d][1];
          if (ny < 2 || ny >= GH - 2) continue;
          const nk = keyOf(nx, ny);
          if (closed.has(nk)) continue;

          const ntx = nx * STEP, nty = ny * STEP;
          const tid = nty * MAP_W + ntx;
          if (terrain.lava[tid] > 0) continue;

          const w = terrain.water[tid];
          const nh = terrain.height[tid];
          if (nh > 224) continue; // Too steep snow peak

          let stepCost = dirs[d][2];
          if (w > 0) {
            // Allow bridging straits & rivers (shallow water cheap, deeper strait moderate cost) so coastal networks connect!
            if (terrain.road[tid] === ROADS.BRIDGE) stepCost *= 1.1;
            else if (allowBridge && w === 1) stepCost *= 4.2;
            else if (allowBridge && w === 2) stepCost *= 9.5;
            else continue;
          } else {
            // Respect elevation slopes like Transport Tycoon!
            const slope = Math.abs(nh - curH);
            stepCost += slope * 0.22;
            if (nh > 180) stepCost += 2.2;
            // Strong reuse discount so roads & rails form realistic junctions & trunk corridors!
            if (terrain.road[tid] >= ROADS.DIRT) stepCost *= 0.45;
          }

          const tentative = curG + stepCost;
          if (tentative < (gScore.get(nk) ?? 1e9)) {
            gScore.set(nk, tentative);
            parent.set(nk, cur.k);
            open.push({ x: nx, y: ny, k: nk, f: tentative + heur(nx, ny) * 1.18 });
          }
        }
      }

      // Accept only if we reached close to the goal
      if (heur(bestKey % GW, (bestKey / GW) | 0) > 6) return null;

      // Reconstruct coarse path -> interpolate into clean 1-tile polyline
      const rev = [];
      let k = bestKey;
      while (k !== undefined) {
        rev.push({ x: (k % GW) * STEP, y: ((k / GW) | 0) * STEP });
        if (k === startKey) break;
        k = parent.get(k);
      }
      rev.reverse();
      return rev;
    }

    // Stamp an A* polyline onto terrain.road (building bridges automatically across water!)
    stampPath(terrain, pts, roadType) {
      if (!pts || pts.length < 2) return [];
      const fullPath = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const dx = wrapDX(a.x, b.x), dy = b.y - a.y;
        const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
        for (let s = 0; s <= steps; s++) {
          const tx = wrapX(Math.round(a.x + (dx * s) / steps));
          const ty = clamp(Math.round(a.y + (dy * s) / steps), 2, MAP_H - 3);
          const tid = ty * MAP_W + tx;
          const rt = terrain.water[tid] > 0 ? ROADS.BRIDGE : roadType;
          terrain.buildRoad(tx, ty, rt);
          if (!fullPath.length || fullPath[fullPath.length - 1].x !== tx || fullPath[fullPath.length - 1].y !== ty) {
            fullPath.push({ x: tx, y: ty });
          }
        }
      }
      return fullPath;
    }

    // Connect two cities with Road or Iron Railway + create Trade Route & Steam Train if rail!
    connectCities(world, cityA, cityB, roadType, resource) {
      if (!cityA || !cityB || cityA.id === cityB.id) return null;
      const dist = planetDist(cityA.tx, cityA.ty, cityB.tx, cityB.ty);
      if (dist > 460) return null; // Intercontinental ocean separation uses ships/airships!

      const existing = this.tradeRoutes.find(
        (r) => (r.fromCityId === cityA.id && r.toCityId === cityB.id) || (r.fromCityId === cityB.id && r.toCityId === cityA.id)
      );
      if (existing && existing.roadType >= roadType) return existing;

      const raw = this.findPath(world.terrain, cityA.tx, cityA.ty, cityB.tx, cityB.ty, roadType, 3600);
      if (!raw || raw.length < 3) return null;

      const fullPath = this.stampPath(world.terrain, raw, roadType);
      const isInternational = cityA.civ !== cityB.civ;
      const res = resource || (isInternational ? 'gold' : 'iron');
      const mode = roadType === ROADS.RAIL ? 'rail' : 'road';

      if (existing) {
        existing.roadType = roadType;
        existing.mode = mode;
        existing.path = fullPath;
        existing.goldPerTrip = Math.round(14 + fullPath.length * 0.14);
        if (mode === 'rail') this._ensureTrainForRoute(world, existing);
        return existing;
      }

      const route = {
        id: this.nextRouteId++,
        fromCityId: cityA.id,
        toCityId: cityB.id,
        fromCiv: cityA.civ,
        toCiv: cityB.civ,
        fromName: cityA.name,
        toName: cityB.name,
        international: isInternational,
        roadType,
        mode,
        resource: res,
        path: fullPath,
        goldPerTrip: Math.round(12 + fullPath.length * (isInternational ? 0.18 : 0.11)),
        trips: 0,
      };
      this.tradeRoutes.push(route);

      if (mode === 'rail') {
        this._ensureStation(world, cityA);
        this._ensureStation(world, cityB);
        this._ensureTrainForRoute(world, route);
        if (world.logEvent) {
          world.logEvent(`🚂 Проложена железная дорога: ${cityA.name} ⇄ ${cityB.name}!`, 'tech');
        }
      }
      return route;
    }

    _ensureStation(world, city) {
      const has = world.buildings.some((b) => b.cityId === city.id && b.type === 'station');
      if (has) return;
      const spot = world.findSimCitySpot ? world.findSimCitySpot(city, 'station') : { tx: wrapX(city.tx + 6), ty: city.ty + 4 };
      if (spot && world.placeBuilding) {
        world.placeBuilding(city.civ, city.id, 'station', spot.tx, spot.ty);
      }
    }

    _ensureTrainForRoute(world, route) {
      if (this.trains.some((t) => t.routeId === route.id)) return;
      if (!route.path || route.path.length < 6) return;
      this.trains.push({
        id: this.nextTrainId++,
        routeId: route.id,
        civ: route.fromCiv,
        path: route.path,
        pos: 2, // Float index along route.path
        dir: 1,
        speed: 14.5, // Tiles per second!
        wagons: 4,   // 1 Locomotive + 4 articulated cargo wagons!
        resource: route.resource,
        smokeCd: 0,
      });
    }

    // Sample world (x, y) and heading along a route path at float index pos
    samplePathPos(path, pos) {
      const n = path.length;
      if (n === 0) return { x: 0, y: 0, ang: 0 };
      const idx = clamp(Math.floor(pos), 0, n - 2);
      const frac = clamp(pos - idx, 0, 1);
      const a = path[idx], b = path[idx + 1];
      const dx = wrapDX(a.x, b.x), dy = b.y - a.y;
      return {
        x: wrapX(a.x + dx * frac),
        y: a.y + dy * frac,
        ang: Math.atan2(dy, dx),
      };
    }

    step(dt, world) {
      // 1. Periodically discover & build new Road / Rail trade routes between cities & nations!
      this.planTimer -= dt;
      if (this.planTimer <= 0) {
        this.planTimer = 5.5;
        this._planNewRoutes(world);
      }

      // 2. Move Multi-Car Steam Trains strictly along railway tracks!
      for (let i = this.trains.length - 1; i >= 0; i--) {
        const tr = this.trains[i];
        const route = this.tradeRoutes.find((r) => r.id === tr.routeId);
        if (!route || !route.path || route.path.length < 4) {
          this.trains.splice(i, 1);
          continue;
        }
        const civA = world.civs[route.fromCiv];
        const civB = world.civs[route.toCiv];
        if (!civA || !civA.alive) { this.trains.splice(i, 1); continue; }

        const bonusSpd = civA.wonderBonuses && civA.wonderBonuses.steam_tower ? 1.35 : 1.0;
        tr.pos += tr.dir * tr.speed * bonusSpd * dt;

        // Puff white steam clouds from locomotive chimney!
        tr.smokeCd -= dt;
        if (tr.smokeCd <= 0 && world.particles && world.particles.length < 240) {
          tr.smokeCd = 0.18;
          const head = this.samplePathPos(tr.path, tr.pos);
          world.particles.push({
            x: head.x, y: head.y - 1.2,
            vx: (Math.random() - 0.5) * 1.5, vy: -2.4,
            age: 0, life: 0.9, color: '#dce6f2', size: 2.2,
          });
        }

        // Arrived at terminus Train Station -> unload cargo & earn trade revenue!
        if (tr.pos >= tr.path.length - 1) {
          tr.pos = tr.path.length - 1;
          tr.dir = -1;
          this._completeTrainTrip(world, route, civA, civB);
        } else if (tr.pos <= 0) {
          tr.pos = 0;
          tr.dir = 1;
          this._completeTrainTrip(world, route, civB || civA, civA);
        }
      }

      // 3. SimCity Urban Street Traffic (era-evolving vehicles, right-hand lanes, intersections & real congestion!)
      this.trafficTimer -= dt;
      if (this.trafficTimer <= 0) {
        this.trafficTimer = 1.6;
        this._spawnCityTraffic(world);
      }
      this._stepCityTraffic(dt, world);
    }

    _spawnCityTraffic(world) {
      const globalCarCap = CE.MAX_CARS || 380;
      const cityCarCap = MAP_W >= 6144 ? 44 : 28;
      if (!world.cities || this.cityCars.length >= globalCarCap) return;
      const ter = world.terrain;
      const carColors = ['#e8edf5', '#ffd166', '#ff6b6b', '#5ec2ff', '#7ed98b', '#f5a642', '#c49eff'];

      for (let i = 0; i < world.cities.length && this.cityCars.length < globalCarCap; i++) {
        const city = world.cities[i];
        const civ = world.getCiv(city.civIdx);
        if (!civ || !civ.alive) continue;

        const want = clamp(Math.floor((city.pop || 30) / 14) + civ.era * 3, 4, cityCarCap);
        let cur = 0;
        for (let k = 0; k < this.cityCars.length; k++) if (this.cityCars[k].cityId === city.id) cur++;
        if (cur >= want) continue;

        // Find a road tile inside the sprawling SimCity avenue grid (radius up to 24!)
        for (let tries = 0; tries < 14; tries++) {
          const rx = wrapX(city.tx + Math.round((Math.random() - 0.5) * 40));
          const ry = clamp(city.ty + Math.round((Math.random() - 0.5) * 40), 4, MAP_H - 5);
          if (ter.road[ry * MAP_W + rx] > 0) {
            const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
            let chosen = dirs[0];
            for (let d = 0; d < 4; d++) {
              const nx = wrapX(rx + dirs[d][0]), ny = ry + dirs[d][1];
              if (ny >= 0 && ny < MAP_H && ter.road[ny * MAP_W + nx] > 0) { chosen = dirs[d]; break; }
            }
            const era = civ.era || 1;
            const hasEmergency = (civ.sick > 5 || civ.pressures.unrest > 35) && Math.random() < 0.22;
            const kind = hasEmergency && era >= 5 ? 'emergency'
              : era >= 6 ? (Math.random() < 0.25 ? 'bus' : 'sedan')
              : era === 5 ? (Math.random() < 0.3 ? 'tram' : 'steam_auto')
              : era >= 3 ? 'carriage' : 'cart';
            const color = kind === 'emergency' ? '#ffffff'
              : kind === 'bus' ? '#f5b842'
              : kind === 'tram' ? '#d9483b'
              : kind === 'cart' ? '#9e7044'
              : kind === 'carriage' ? '#70513c'
              : carColors[(this.cityCars.length + city.id) % carColors.length];

            this.cityCars.push({
              cityId: city.id,
              civ: civ.index,
              x: rx + 0.5,
              y: ry + 0.5,
              dx: chosen[0],
              dy: chosen[1],
              speed: kind === 'cart' ? 3.2 : kind === 'carriage' ? 4.4 : kind === 'steam_auto' || kind === 'tram' ? 6.0 : 8.2,
              kind,
              color,
              stopped: false,
              stepFrac: 0,
            });
            break;
          }
        }
      }
    }

    _stepCityTraffic(dt, world) {
      const ter = world.terrain;
      const stoppedByCity = Object.create(null);
      const countByCity = Object.create(null);
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

      for (let i = this.cityCars.length - 1; i >= 0; i--) {
        const car = this.cityCars[i];
        const city = world.cities[car.cityId];
        if (!city) { this.cityCars.splice(i, 1); continue; }
        countByCity[city.id] = (countByCity[city.id] || 0) + 1;

        // Check car ahead in same lane -> realistic braking & brake-light congestion!
        let blocked = false;
        for (let j = 0; j < this.cityCars.length; j++) {
          if (i === j) continue;
          const o = this.cityCars[j];
          if (o.cityId !== car.cityId || o.dx !== car.dx || o.dy !== car.dy) continue;
          const ddx = wrapDX(car.x, o.x), ddy = o.y - car.y;
          const ahead = ddx * car.dx + ddy * car.dy;
          const side = Math.abs(ddx * (-car.dy) + ddy * car.dx);
          if (ahead > 0.15 && ahead < 1.35 && side < 0.6) { blocked = true; break; }
        }
        car.stopped = blocked;
        if (blocked) {
          stoppedByCity[city.id] = (stoppedByCity[city.id] || 0) + 1;
          continue;
        }

        const winterRoadMul = (city.tempC !== undefined && city.tempC < 0) ? 0.74 : 1.0;
        const move = car.speed * winterRoadMul * dt;
        car.x = wrapX(car.x + car.dx * move);
        car.y = clamp(car.y + car.dy * move, 2, MAP_H - 3);
        car.stepFrac += move;

        // At each tile step, pick next connected road tile (prefers straight or smooth intersection turn!)
        if (car.stepFrac >= 1.0) {
          car.stepFrac -= 1.0;
          const cx = wrapX(Math.floor(car.x));
          const cy = clamp(Math.floor(car.y), 2, MAP_H - 3);
          const distHome = planetDist(cx, cy, city.tx, city.ty);

          const cands = [];
          for (let d = 0; d < 4; d++) {
            const ndx = dirs[d][0], ndy = dirs[d][1];
            const isBack = ndx === -car.dx && ndy === -car.dy;
            const nx = wrapX(cx + ndx), ny = cy + ndy;
            if (ny < 2 || ny >= MAP_H - 2) continue;
            if (ter.road[ny * MAP_W + nx] > 0) {
              const nd = planetDist(nx, ny, city.tx, city.ty);
              const carR = Math.min(64, Math.max(34, (city.radius || 34) * 0.72));
              if (nd <= carR || nd < distHome) {
                const w = isBack ? 0.08 : (ndx === car.dx && ndy === car.dy ? 2.4 : 1.3);
                cands.push({ dx: ndx, dy: ndy, w });
              }
            }
          }
          if (cands.length > 0) {
            let sum = 0;
            for (const c of cands) sum += c.w;
            let r = Math.random() * sum;
            let pick = cands[0];
            for (const c of cands) { r -= c.w; if (r <= 0) { pick = c; break; } }
            car.dx = pick.dx; car.dy = pick.dy;
            car.x = cx + 0.5; car.y = cy + 0.5;
          } else {
            // Lost road (e.g. disaster crater) -> recycle cleanly
            this.cityCars.splice(i, 1);
          }
        }
      }

      // Compute SimCity traffic load & congestion % per city (feeds into smog & Decision AI!)
      for (let i = 0; i < world.cities.length; i++) {
        const city = world.cities[i];
        const total = countByCity[city.id] || 0;
        const jammed = stoppedByCity[city.id] || 0;
        city.trafficCount = total;
        const targetCong = clamp(Math.round((total * 1.85) + (total > 0 ? (jammed / total) * 52 : 0)), 0, 100);
        city.congestion = Math.round((city.congestion || 0) * 0.92 + targetCong * 0.08);
        if (city.congestion > 45) {
          city.smog = Math.min(100, (city.smog || 0) + dt * 0.6);
        }
      }
    }

    _completeTrainTrip(world, route, destCiv, srcCiv) {
      route.trips++;
      const gold = route.goldPerTrip;
      if (srcCiv && srcCiv.alive) {
        srcCiv.gold += gold;
        srcCiv.iron += 6;
        srcCiv.coal += 5;
      }
      if (destCiv && destCiv.alive && destCiv !== srcCiv) {
        destCiv.gold += Math.round(gold * 0.85);
        destCiv.food += 18;
        destCiv.wood += 12;
      }
      const cA = world.cities.find((c) => c.id === route.fromCityId);
      const cB = world.cities.find((c) => c.id === route.toCityId);
      if (cA) cA.tradeIncome = (cA.tradeIncome || 0) + gold;
      if (cB) cB.tradeIncome = (cB.tradeIncome || 0) + Math.round(gold * 0.85);
    }

    _planNewRoutes(world) {
      if (!world.cities || world.cities.length < 2 || this.tradeRoutes.length >= 28) return;

      // Pick a random city and connect it to the closest unconnected domestic or peaceful foreign city!
      const cityA = world.cities[(Math.random() * world.cities.length) | 0];
      const civA = world.civs[cityA.civ];
      if (!civA || !civA.alive) return;

      const desiredRoad = civA.hasTech('steam_engine')
        ? ROADS.RAIL
        : civA.era >= 3 ? ROADS.PAVED : ROADS.DIRT;

      let bestB = null, bestD = 380;
      for (let i = 0; i < world.cities.length; i++) {
        const cB = world.cities[i];
        if (cB.id === cityA.id) continue;
        const civB = world.civs[cB.civ];
        if (!civB || !civB.alive) continue;
        // No trade routes with nations currently at war!
        if (civA.index !== civB.index && world.diplomacy && world.diplomacy[civA.index] && world.diplomacy[civA.index][civB.index] === 'war') continue;

        const existing = this.tradeRoutes.find(
          (r) => (r.fromCityId === cityA.id && r.toCityId === cB.id) || (r.fromCityId === cB.id && r.toCityId === cityA.id)
        );
        if (existing && existing.roadType >= desiredRoad) continue;

        const d = planetDist(cityA.tx, cityA.ty, cB.tx, cB.ty);
        if (d > 24 && d < bestD) { bestD = d; bestB = cB; }
      }

      if (bestB) {
        const resPool = ['food', 'iron', 'coal', 'stone', 'gold'];
        this.connectCities(world, cityA, bestB, desiredRoad, resPool[(Math.random() * resPool.length) | 0]);
      }
    }
  }

  CE.LogisticsEngine = LogisticsEngine;
})(window);
