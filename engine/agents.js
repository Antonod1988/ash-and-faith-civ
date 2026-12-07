// ASH & FAITH: CIVILIZATION ENGINE v6 — 6,000-Agent SoA Micro-Simulation Engine
// Deep Dwarf Fortress Needs (Hunger/Rest/Warmth/Mood/Strange Mood Artifacts), Families & Dynasties,
// Natural Diseases & Immunity, True MiroFish Meme Diffusion -> Revolutions, Logistics Hauling,
// Influence Maps (80x50), and Morale-Driven Regiments — running at 60 FPS with zero GC churn!
(function (global) {
  'use strict';

  const CE = (global.CivEngine = global.CivEngine || {});
  const {
    MAP_W, MAP_H, MAX_AGENTS, INF_CELL, INF_W, INF_H, SPATIAL_CELL, SPATIAL_W, SPATIAL_H,
    DEPOSITS, DISEASES, ROLES, TASKS, TRAIT_BITS, CARRY, CLAN_NAMES, ROADS, clamp, wrapX, wrapDX,
  } = CE;

  const ARTIFACT_ADJ = ['Сияющий', 'Вечный', 'Багровый', 'Звёздный', 'Железный', 'Великий', 'Древний', 'Золотой'];
  const ARTIFACT_NOUN = ['Клинок', 'Молот', 'Фолиант', 'Венец', 'Фреска', 'Симфония', 'Поэма', 'Статуя', 'Астролябия', 'Механизм'];

  class AgentEngine {
    constructor(world) {
      this.world = world;
      const N = MAX_AGENTS;

      // Structure of Arrays (Zero GC pauses at 3,000-6,000 agents!)
      this.alive = new Uint8Array(N);
      this.x = new Float32Array(N);
      this.y = new Float32Array(N);
      this.tx = new Float32Array(N);
      this.ty = new Float32Array(N);
      this.facing = new Int8Array(N);
      this.bob = new Float32Array(N);

      this.civIdx = new Int16Array(N);
      this.cityId = new Int16Array(N);
      this.role = new Uint8Array(N);
      this.age = new Float32Array(N);
      this.maxAge = new Float32Array(N);
      this.generation = new Uint16Array(N);
      this.spouseSlot = new Int16Array(N);
      this.parentSlot = new Int16Array(N);
      this.childrenCount = new Uint8Array(N);
      this.clanIdx = new Uint8Array(N);

      // Dwarf Fortress Needs & Psychology (0..100) + Faith Need & Personal Religion!
      this.hunger = new Float32Array(N);
      this.rest = new Float32Array(N);
      this.warmth = new Float32Array(N);
      this.faithNeed = new Float32Array(N);
      this.religionId = new Int16Array(N);
      this.mood = new Float32Array(N);
      this.morale = new Float32Array(N);

      // Health, Combat, Diseases & Immunity
      this.hp = new Float32Array(N);
      this.maxHp = new Float32Array(N);
      this.shieldTimer = new Float32Array(N);
      this.attackCd = new Float32Array(N);
      this.disease = new Uint8Array(N);
      this.diseaseTimer = new Float32Array(N);
      this.immunityMask = new Uint8Array(N);

      // MiroFish, Traits, Logistics & Regiments
      this.memeId = new Int16Array(N);
      this.traits = new Uint16Array(N);
      this.xp = new Uint16Array(N);
      this.kills = new Uint16Array(N);
      this.equipTier = new Uint8Array(N);
      this.carry = new Uint8Array(N);
      this.task = new Uint8Array(N);
      this.taskTimer = new Float32Array(N);
      this.leaderSlot = new Int16Array(N);
      this.heartTimer = new Float32Array(N); // Visual heart icon after marriage/birth!

      // Metadata arrays (strings only touched on spawn / Mind Tab inspection!)
      this.names = new Array(N);
      this.thoughts = new Array(N);

      // Spatial Hash & Influence Map
      this.buckets = new Array(SPATIAL_W * SPATIAL_H);
      for (let i = 0; i < this.buckets.length; i++) this.buckets[i] = [];
      this.dangerMap = new Float32Array(INF_W * INF_H);
      this.infTimer = 0;

      this.activeSlots = []; // Dense list of alive slot indices for ultra-fast iteration!
      this.freeSlots = [];
      this.reset();
    }

    reset() {
      this.alive.fill(0);
      this.activeSlots.length = 0;
      this.freeSlots.length = 0;
      for (let i = MAX_AGENTS - 1; i >= 0; i--) this.freeSlots.push(i);
      this.dangerMap.fill(0);
      this.infTimer = 0;
    }

    get count() { return this.activeSlots.length; }

    computeLifeExpectancy(civ, city) {
      if (!civ) return 55;
      const eraBases = [44, 44, 51, 57, 64, 75, 92, 108];
      let base = eraBases[clamp(civ.era || 1, 1, eraBases.length - 1)] || 64;
      if (civ.hasTech && civ.hasTech('herbalism')) base += 4;
      if (civ.hasTech && civ.hasTech('medicine')) base += 9;
      if (civ.counts && civ.counts.infirmary > 0) base += 3;
      if (civ.sciences) {
        if (civ.sciences.has('sci_genetics')) base += 14;
        if (civ.sciences.has('sci_hygiene')) base += 5;
        if (civ.sciences.has('sci_biotech')) base += 10;
      }
      if (civ.customRes && (civ.customRes.salt > 5 || civ.customRes.spices > 5)) base += 2;
      if (civ.race && civ.race.style === 'elf') base += 28;
      if (civ.race && civ.race.style === 'dwarf') base += 16;
      if (city && (city.smog || 0) > 45) base -= Math.round(((city.smog - 45) / 55) * 7);
      if (civ.heated === false) base -= 5;
      return clamp(Math.round(base), 34, 140);
    }

    spawn(civIndex, cityId, x, y, forcedRole, forcedAge, parentA, parentB) {
      if (this.freeSlots.length === 0) return -1;
      const civ = this.world.getCiv(civIndex);
      if (!civ) return -1;

      const s = this.freeSlots.pop();
      let tx = wrapX(Math.round(x));
      let ty = clamp(Math.round(y), 4, MAP_H - 5);
      if (!this.world.terrain.isWalkable(tx, ty)) {
        const home = this.world.cities[cityId];
        if (home && this.world.terrain.isWalkable(home.tx, home.ty)) {
          tx = home.tx; ty = home.ty;
        } else {
          const safe = this.world.terrain.findLandNear(tx, ty, 18);
          tx = safe.tx; ty = safe.ty;
        }
      }
      const age = forcedAge !== undefined ? forcedAge : (17 + Math.random() * 18);
      const isChild = age < 14 || forcedRole === ROLES.CHILD;

      let role = forcedRole;
      if (role === null || role === undefined) {
        if (isChild) role = ROLES.CHILD;
        else {
          const r = Math.random();
          if (r < 0.24) role = ROLES.PEASANT;
          else if (r < 0.36) role = ROLES.LUMBER;
          else if (r < 0.48) role = ROLES.MINER;
          else if (r < 0.58) role = ROLES.BUILDER;
          else if (r < 0.66) role = ROLES.ARTISAN;
          else if (r < 0.72) role = ROLES.SCHOLAR;
          else if (r < 0.76) role = ROLES.HEALER;
          else if (r < 0.87) role = ROLES.WARRIOR;
          else if (r < 0.95) role = ROLES.RANGED;
          else role = ROLES.KNIGHT;
        }
      }

      const era = this.world.registry.eras[civ.era] || this.world.registry.eras[1];
      const baseHp = role === ROLES.KNIGHT ? 52 : role === ROLES.WARRIOR ? 34 : role === ROLES.RANGED ? 24 : role === ROLES.CHILD ? 14 : 22;
      const mHp = Math.round(baseHp * civ.race.hpMul * era.hpMul);

      // Inherit traits & clan from parents!
      let traits = 0;
      let clanIdx = (Math.random() * CLAN_NAMES.length) | 0;
      let imm = 0;
      if (parentA !== undefined && parentA >= 0 && this.alive[parentA]) {
        clanIdx = this.clanIdx[parentA];
        traits = this.traits[parentA] & (TRAIT_BITS.WISE | TRAIT_BITS.BRAVE | TRAIT_BITS.GENIUS | TRAIT_BITS.BLOODLUST | TRAIT_BITS.PACIFIST);
        imm = this.immunityMask[parentA];
        if (parentB !== undefined && parentB >= 0 && this.alive[parentB] && Math.random() < 0.5) {
          traits |= this.traits[parentB] & (TRAIT_BITS.WISE | TRAIT_BITS.BRAVE | TRAIT_BITS.GENIUS);
          imm |= this.immunityMask[parentB];
        }
      } else if (Math.random() < 0.16) {
        const pool = [TRAIT_BITS.AMBITIOUS, TRAIT_BITS.BLOODLUST, TRAIT_BITS.PACIFIST, TRAIT_BITS.WISE, TRAIT_BITS.BRAVE, TRAIT_BITS.GENIUS];
        traits |= pool[(Math.random() * pool.length) | 0];
      }

      this.alive[s] = 1;
      this.x[s] = tx + 0.5;
      this.y[s] = ty + 0.5;
      this.tx[s] = this.x[s];
      this.ty[s] = this.y[s];
      this.facing[s] = Math.random() > 0.5 ? 1 : -1;
      this.bob[s] = Math.random() * 6;

      this.civIdx[s] = civIndex;
      this.cityId[s] = cityId;
      this.role[s] = role;
      this.age[s] = age;
      const lifeExp = this.computeLifeExpectancy(civ, this.world.cities[cityId]);
      // Individual natural lifespan (Gaussian-like spread around empire's life expectancy!)
      const jitter = ((Math.random() + Math.random() - 1) * 14);
      this.maxAge[s] = clamp(lifeExp + jitter, Math.max(30, age + 6), 150);
      this.generation[s] = (parentA !== undefined && parentA >= 0 && this.alive[parentA])
        ? Math.min(999, (this.generation[parentA] || 1) + 1)
        : 1;
      this.spouseSlot[s] = -1;
      this.parentSlot[s] = parentA !== undefined ? parentA : -1;
      this.childrenCount[s] = 0;
      this.clanIdx[s] = clanIdx;

      this.hunger[s] = 10 + Math.random() * 24;
      this.rest[s] = 8 + Math.random() * 24;
      this.warmth[s] = 82;
      this.faithNeed[s] = 12 + Math.random() * 28;
      this.religionId[s] = (parentA !== undefined && parentA >= 0 && this.alive[parentA]) ? this.religionId[parentA] : (civ.religionId || 0);
      this.mood[s] = 68 + Math.random() * 18;
      this.morale[s] = 80 + Math.random() * 16;

      this.hp[s] = mHp;
      this.maxHp[s] = mHp;
      this.shieldTimer[s] = 0;
      this.attackCd[s] = 0;
      this.disease[s] = 0;
      this.diseaseTimer[s] = 0;
      this.immunityMask[s] = imm;

      this.memeId[s] = 0;
      this.traits[s] = traits;
      this.xp[s] = 0;
      this.kills[s] = 0;
      this.equipTier[s] = this.world.getCivEquipTier(civ);
      this.carry[s] = CARRY.NONE;
      this.task[s] = TASKS.IDLE;
      this.taskTimer[s] = 0.4 + Math.random() * 2.0;
      this.leaderSlot[s] = -1;
      this.heartTimer[s] = 0;

      this.names[s] = CE.pickName(civ.race.style);
      this.thoughts[s] = isChild ? 'Играю возле дома!' : 'Начинаю новый день в городе.';

      this.activeSlots.push(s);
      return s;
    }

    marry(a, b) {
      if (!this.alive[a] || !this.alive[b] || a === b) return;
      this.spouseSlot[a] = b;
      this.spouseSlot[b] = a;
      this.clanIdx[b] = this.clanIdx[a];
      this.mood[a] = Math.min(100, this.mood[a] + 18);
      this.mood[b] = Math.min(100, this.mood[b] + 18);
      this.heartTimer[a] = 3.2;
      this.heartTimer[b] = 3.2;
      this.thoughts[a] = `Создал(а) семью с ${this.names[b]} ♥`;
      this.thoughts[b] = `Создал(а) семью с ${this.names[a]} ♥`;
    }

    kill(s, killerCivIdx, cause) {
      if (!this.alive[s]) return;
      const myCiv = this.world.getCiv(this.civIdx[s]);
      const sp = this.spouseSlot[s];
      const wasRuler = myCiv && myCiv.rulerSlot === s;
      const rulerName = this.names[s];
      const rulerAge = Math.floor(this.age[s]);
      const dx = this.x[s], dy = this.y[s];
      if (cause === 'old_age' && myCiv) {
        myCiv.elderDeaths = (myCiv.elderDeaths || 0) + 1;
      }

      // Grief & Avenger trait for surviving spouse!
      if (sp >= 0 && this.alive[sp]) {
        this.spouseSlot[sp] = -1;
        this.mood[sp] = Math.max(4, this.mood[sp] - 32);
        if (killerCivIdx !== undefined && killerCivIdx !== this.civIdx[sp]) {
          this.traits[sp] |= TRAIT_BITS.AVENGER;
          this.thoughts[sp] = `Я отомщу за потерю ${this.names[s]}!`;
        } else {
          this.thoughts[sp] = `Скорблю по ${this.names[s]}...`;
        }
      }

      this.alive[s] = 0;
      if (this.world.selectedAgentSlot === s) this.world.selectedAgentSlot = -1;
      this.freeSlots.push(s);

      // Trigger DSL hooks (e.g. Necromancy / Cthulhu resurrection on death!)
      this.world.fireTriggers('on_unit_death', myCiv, dx, dy);

      // Real Dynastic Succession if Ruler died!
      if (wasRuler && myCiv) {
        myCiv.rulerSlot = -1;
        const heir = this.findHeirOf(s, myCiv.index);
        if (heir >= 0) {
          myCiv.dynastyGen++;
          myCiv.rulerSlot = heir;
          this.promoteToRuler(heir, myCiv);
          const ageNote = cause === 'old_age' ? `после мирной кончины ${rulerName} (${rulerAge} лет) ` : '';
          this.world.addChronicle(`👑 Наследник ${this.names[heir]} из рода ${CLAN_NAMES[this.clanIdx[heir]]} (${myCiv.dynastyGen}-е поколение) ${ageNote}принял трон «${myCiv.name}»!`, myCiv.color);
        } else {
          myCiv.pressures.succession = 88;
          this.world.electRuler(myCiv);
        }
      }
    }

    findHeirOf(parentSlot, civIndex) {
      for (let i = 0; i < this.activeSlots.length; i++) {
        const s = this.activeSlots[i];
        if (this.alive[s] && this.civIdx[s] === civIndex && this.parentSlot[s] === parentSlot) return s;
      }
      return -1;
    }

    findBestRulerCandidate(civIndex, excludeSlot) {
      let best = -1, bestScore = -1;
      for (let i = 0; i < this.activeSlots.length; i++) {
        const s = this.activeSlots[i];
        if (!this.alive[s] || this.civIdx[s] !== civIndex || s === excludeSlot || this.role[s] === ROLES.CHILD) continue;
        const sc = this.kills[s] * 12 + this.xp[s] * 2 + (this.role[s] === ROLES.KNIGHT ? 40 : 0) + ((this.traits[s] & TRAIT_BITS.AMBITIOUS) ? 30 : 0);
        if (sc > bestScore) { bestScore = sc; best = s; }
      }
      return best;
    }

    promoteToRuler(s, civ) {
      if (!this.alive[s]) return;
      this.role[s] = ROLES.KNIGHT;
      this.maxHp[s] = Math.round(this.maxHp[s] * 1.75);
      this.hp[s] = this.maxHp[s];
      this.traits[s] |= TRAIT_BITS.AMBITIOUS;
      this.thoughts[s] = `Веду народ «${civ.name}» к величию!`;
    }

    // ---- SPATIAL HASH & INFLUENCE MAP ----
    rebuildSpatialAndInfluence(dt) {
      for (let i = 0; i < this.buckets.length; i++) this.buckets[i].length = 0;
      // Compact activeSlots in place while inserting into spatial buckets
      let write = 0;
      for (let i = 0; i < this.activeSlots.length; i++) {
        const s = this.activeSlots[i];
        if (!this.alive[s]) continue;
        this.activeSlots[write++] = s;
        const gx = clamp((this.x[s] / SPATIAL_CELL) | 0, 0, SPATIAL_W - 1);
        const gy = clamp((this.y[s] / SPATIAL_CELL) | 0, 0, SPATIAL_H - 1);
        this.buckets[gy * SPATIAL_W + gx].push(s);
      }
      this.activeSlots.length = write;

      // Update Influence Map (dangerMap) twice per second -> O(1) smart fleeing!
      this.infTimer -= dt;
      if (this.infTimer <= 0) {
        this.infTimer = 0.5;
        this.dangerMap.fill(0);
        for (const c of this.world.creatures) {
          if (!c.hostile) continue;
          const ix = clamp((c.x / INF_CELL) | 0, 0, INF_W - 1);
          const iy = clamp((c.y / INF_CELL) | 0, 0, INF_H - 1);
          this.dangerMap[iy * INF_W + ix] += c.size >= 2 ? 12 : 4;
        }
        for (const t of this.world.terrain.tornadoes) {
          const ix = clamp((t.x / INF_CELL) | 0, 0, INF_W - 1);
          const iy = clamp((t.y / INF_CELL) | 0, 0, INF_H - 1);
          this.dangerMap[iy * INF_W + ix] += 18;
        }
      }
    }

    findEnemyNear(x, y, radius, myCivIdx) {
      const gx0 = clamp(((x - radius) / SPATIAL_CELL) | 0, 0, SPATIAL_W - 1);
      const gx1 = clamp(((x + radius) / SPATIAL_CELL) | 0, 0, SPATIAL_W - 1);
      const gy0 = clamp(((y - radius) / SPATIAL_CELL) | 0, 0, SPATIAL_H - 1);
      const gy1 = clamp(((y + radius) / SPATIAL_CELL) | 0, 0, SPATIAL_H - 1);
      const r2 = radius * radius;
      let best = -1, bestD2 = r2;
      for (let gy = gy0; gy <= gy1; gy++) {
        for (let gx = gx0; gx <= gx1; gx++) {
          const list = this.buckets[gy * SPATIAL_W + gx];
          for (let i = 0; i < list.length; i++) {
            const s = list[i];
            if (!this.alive[s]) continue;
            const oc = this.civIdx[s];
            if (oc === myCivIdx || this.world.areAllies(myCivIdx, oc)) continue;
            const dx = this.x[s] - x, dy = this.y[s] - y, d2 = dx * dx + dy * dy;
            if (d2 < bestD2) { bestD2 = d2; best = s; }
          }
        }
      }
      return best;
    }

    findAnyNear(x, y, radius, excludeSlot) {
      const gx0 = clamp(((x - radius) / SPATIAL_CELL) | 0, 0, SPATIAL_W - 1);
      const gx1 = clamp(((x + radius) / SPATIAL_CELL) | 0, 0, SPATIAL_W - 1);
      const gy0 = clamp(((y - radius) / SPATIAL_CELL) | 0, 0, SPATIAL_H - 1);
      const gy1 = clamp(((y + radius) / SPATIAL_CELL) | 0, 0, SPATIAL_H - 1);
      const r2 = radius * radius;
      let best = -1, bestD2 = r2;
      for (let gy = gy0; gy <= gy1; gy++) {
        for (let gx = gx0; gx <= gx1; gx++) {
          const list = this.buckets[gy * SPATIAL_W + gx];
          for (let i = 0; i < list.length; i++) {
            const s = list[i];
            if (!this.alive[s] || s === excludeSlot) continue;
            const dx = this.x[s] - x, dy = this.y[s] - y, d2 = dx * dx + dy * dy;
            if (d2 < bestD2) { bestD2 = d2; best = s; }
          }
        }
      }
      return best;
    }

    // ---- AREA EFFECTS, MIROFISH SEEDING & TORNADO PHYSICS ----
    seedReligionNear(tx, ty, radius, relId, maxCount) {
      let n = 0;
      for (let i = 0; i < this.activeSlots.length && n < maxCount; i++) {
        const s = this.activeSlots[i];
        if (Math.hypot(this.x[s] - tx, this.y[s] - ty) <= radius) {
          this.religionId[s] = relId;
          this.faithNeed[s] = 10;
          n++;
        }
      }
    }

    seedMemeNear(tx, ty, radius, memeId, maxCount) {
      let n = 0;
      for (let i = 0; i < this.activeSlots.length && n < maxCount; i++) {
        const s = this.activeSlots[i];
        if (Math.hypot(this.x[s] - tx, this.y[s] - ty) <= radius) {
          this.memeId[s] = memeId;
          n++;
        }
      }
    }

    transferCityAgents(cityId, newCivIdx) {
      for (let i = 0; i < this.activeSlots.length; i++) {
        const s = this.activeSlots[i];
        if (this.cityId[s] === cityId) this.civIdx[s] = newCivIdx;
      }
    }

    boostMoodInCity(cityId, delta) {
      for (let i = 0; i < this.activeSlots.length; i++) {
        const s = this.activeSlots[i];
        if (this.cityId[s] === cityId) this.mood[s] = clamp(this.mood[s] + delta, 0, 100);
      }
    }

    clearMemeInCity(cityId, memeId) {
      for (let i = 0; i < this.activeSlots.length; i++) {
        const s = this.activeSlots[i];
        if (this.cityId[s] === cityId && (memeId < 0 || this.memeId[s] === memeId)) this.memeId[s] = 0;
      }
    }

    damageInRadius(tx, ty, radius, dmg, attackerCivIdx) {
      for (let i = this.activeSlots.length - 1; i >= 0; i--) {
        const s = this.activeSlots[i];
        if (!this.alive[s]) continue;
        if (attackerCivIdx !== undefined && attackerCivIdx >= 0 && (this.civIdx[s] === attackerCivIdx || this.world.areAllies(attackerCivIdx, this.civIdx[s]))) continue;
        if (Math.hypot(this.x[s] - tx, this.y[s] - ty) <= radius) {
          if (this.shieldTimer[s] > 0 || (this.traits[s] & TRAIT_BITS.IMMORTAL)) {
            this.hp[s] = Math.max(5, this.hp[s] - dmg * 0.15);
          } else {
            this.hp[s] -= dmg;
            this.morale[s] = Math.max(0, this.morale[s] - 18);
            if (this.hp[s] <= 0) this.kill(s, attackerCivIdx);
          }
        }
      }
    }

    applyAreaEffect(kind, tx, ty, radius, param) {
      for (let i = 0; i < this.activeSlots.length; i++) {
        const s = this.activeSlots[i];
        if (!this.alive[s] || Math.hypot(this.x[s] - tx, this.y[s] - ty) > radius) continue;
        if (kind === 'bless') {
          this.hp[s] = this.maxHp[s];
          this.disease[s] = 0;
          this.mood[s] = 100;
          this.hunger[s] = 0;
          this.traits[s] &= ~TRAIT_BITS.MAD;
          if (Math.random() < 0.25) this.traits[s] |= TRAIT_BITS.BLESSED;
        } else if (kind === 'plague') {
          const dId = param || 3;
          if (!(this.immunityMask[s] & (1 << dId)) && !(this.traits[s] & (TRAIT_BITS.BLESSED | TRAIT_BITS.IMMORTAL))) {
            this.disease[s] = dId;
            this.diseaseTimer[s] = DISEASES[dId].duration;
            this.thoughts[s] = `Заболел: ${DISEASES[dId].name}!`;
          }
        } else if (kind === 'madness') {
          this.traits[s] |= TRAIT_BITS.MAD;
          this.mood[s] = 10;
          this.thoughts[s] = 'БЕЗУМИЕ! КРУШИ ВСЕХ!';
        } else if (kind === 'shield') {
          this.shieldTimer[s] = 30;
        }
      }
    }

    applyTornadoForce(t, dt) {
      for (let i = 0; i < this.activeSlots.length; i++) {
        const s = this.activeSlots[i];
        const dx = this.x[s] - t.x, dy = this.y[s] - t.y, d = Math.hypot(dx, dy);
        if (d < t.r * 1.4 && d > 0.1) {
          // Swirl tangentially + fling!
          const ang = Math.atan2(dy, dx) + 2.1;
          const nx = clamp(this.x[s] + Math.cos(ang) * 26 * dt, 4, MAP_W - 5);
          const ny = clamp(this.y[s] + Math.sin(ang) * 26 * dt, 4, MAP_H - 5);
          if (this.world.terrain.isWalkable(Math.floor(nx), Math.floor(ny))) { this.x[s] = nx; this.y[s] = ny; }
          if (t.fiery) this.hp[s] -= 18 * dt;
          this.task[s] = TASKS.FLEE;
          if (this.hp[s] <= 0) this.kill(s, -1);
        }
      }
    }

    modifyAgent(s, action) {
      if (s < 0 || !this.alive[s]) return;
      if (action === 'bless') { this.traits[s] |= TRAIT_BITS.BLESSED; this.hp[s] = this.maxHp[s]; this.mood[s] = 100; this.disease[s] = 0; this.traits[s] &= ~TRAIT_BITS.MAD; this.thoughts[s] = 'Благословен Небесами!'; }
      else if (action === 'mad') { this.traits[s] |= TRAIT_BITS.MAD; this.thoughts[s] = 'ХА-ХА-ХА! БЕЗУМИЕ!'; }
      else if (action === 'shield') { this.shieldTimer[s] = 35; }
      else if (action === 'immortal') { this.traits[s] |= TRAIT_BITS.IMMORTAL; this.hp[s] = this.maxHp[s]; this.thoughts[s] = 'Время не властно надо мной.'; }
      else if (action === 'strange_mood') { this.task[s] = TASKS.STRANGE_MOOD; this.taskTimer[s] = 3.5; this.thoughts[s] = 'ОЗАРЕНИЕ! Я создам Легендарный Артефакт!'; }
    }

    // ---- UTILITY AI TASK CHOOSER (Dwarf Fortress Needs + Logistics + Regiments + MiroFish!) ----
    chooseTask(s, civ, city) {
      this.taskTimer[s] = 2.8 + Math.random() * 4.2;
      const role = this.role[s];
      const isSoldier = role === ROLES.WARRIOR || role === ROLES.RANGED || role === ROLES.KNIGHT;

      // 0. If carrying resource -> HAUL it back to city warehouse!
      if (this.carry[s] !== CARRY.NONE) {
        this.task[s] = TASKS.HAUL;
        this.tx[s] = city.tx + (Math.random() - 0.5) * 6;
        this.ty[s] = city.ty + (Math.random() - 0.5) * 6;
        this.thoughts[s] = 'Несу добычу на городской склад.';
        return;
      }

      // 1. Local Danger Avoidance via Influence Map (non-soldiers flee monsters/tornadoes!)
      const ix = clamp((this.x[s] / INF_CELL) | 0, 0, INF_W - 1);
      const iy = clamp((this.y[s] / INF_CELL) | 0, 0, INF_H - 1);
      if (!isSoldier && this.dangerMap[iy * INF_W + ix] > 3) {
        this.task[s] = TASKS.FLEE;
        this.tx[s] = city.tx + (Math.random() - 0.5) * 8;
        this.ty[s] = city.ty + (Math.random() - 0.5) * 8;
        this.thoughts[s] = 'Бегу под защиту стен от опасности!';
        return;
      }

      // 2. Dwarf Fortress Critical Needs: Disease -> Infirmary, Hunger -> Eat, Exhaustion -> Sleep, Cold -> Warmth!
      if (this.disease[s] > 0 && civ.counts.infirmary > 0) {
        const inf = this.world.buildings.find((b) => b.civIdx === civ.index && b.kind === 'infirmary' && b.progress >= 1);
        if (inf) {
          this.task[s] = TASKS.HEAL; this.tx[s] = inf.tx; this.ty[s] = inf.ty;
          this.thoughts[s] = 'Иду в лазарет лечиться.'; return;
        }
      }
      if (this.hunger[s] > 60) {
        this.task[s] = TASKS.EAT;
        this.tx[s] = city.tx + (Math.random() - 0.5) * 8;
        this.ty[s] = city.ty + (Math.random() - 0.5) * 8;
        this.thoughts[s] = 'Проголодался — иду за хлебом на склад.';
        return;
      }
      if (this.rest[s] > 72 || this.warmth[s] < 24) {
        this.task[s] = TASKS.SLEEP;
        this.tx[s] = city.tx + (Math.random() - 0.5) * 14;
        this.ty[s] = city.ty + (Math.random() - 0.5) * 14;
        this.thoughts[s] = this.warmth[s] < 24 ? 'Замёрз — иду греться домой.' : 'Устал — иду спать домой.';
        return;
      }
      if (this.faithNeed[s] > 66 && role !== ROLES.CHILD) {
        const tmp = this.world.buildings.find((b) => b.civIdx === civ.index && b.kind === 'temple' && b.progress >= 1);
        this.task[s] = TASKS.PRAY;
        this.tx[s] = tmp ? tmp.tx : city.tx;
        this.ty[s] = tmp ? tmp.ty : city.ty;
        this.thoughts[s] = tmp ? 'Иду в храм молиться и обрести покой.' : 'Ищу духовный смысл и веру...';
        return;
      }

      // 3. MiroFish Revolutionary Riot / Tantrum if radicalized or miserable!
      const meme = this.memeId[s] > 0 ? this.world.memes.find((m) => m.id === this.memeId[s]) : null;
      if ((meme && (meme.kind === 'revolution' || meme.kind === 'cult') && this.mood[s] < 54) || this.mood[s] < 16) {
        this.task[s] = TASKS.REVOLT;
        this.tx[s] = city.tx + (Math.random() - 0.5) * 7;
        this.ty[s] = city.ty + (Math.random() - 0.5) * 7;
        this.thoughts[s] = meme ? `Революция! «${meme.text.slice(0, 32)}»` : 'Довольно! В городе голод и произвол!';
        return;
      }

      // 4. Dwarf Fortress STRANGE MOOD -> Rare Legendary Artifact creation (normalized by world population!)
      const geniusMul = (this.traits[s] & TRAIT_BITS.GENIUS) ? 2.5 : 1.0;
      const popNorm = Math.max(1, this.activeSlots.length / 700);
      if (role !== ROLES.CHILD && this.mood[s] > 84 && this.xp[s] >= 35 && Math.random() < (0.0018 * geniusMul) / popNorm) {
        this.task[s] = TASKS.STRANGE_MOOD;
        this.tx[s] = city.tx; this.ty[s] = city.ty;
        this.thoughts[s] = 'СТРАННОЕ НАСТРОЕНИЕ! Создаю Легендарный Артефакт!';
        return;
      }

      // 5. Tavern / Socializing / Family Formation (single adults actively seek partners!)
      if (role !== ROLES.CHILD && ((this.spouseSlot[s] < 0 && this.age[s] >= 16 && Math.random() < 0.28) || this.mood[s] < 48)) {
        const tav = this.world.buildings.find((b) => b.civIdx === civ.index && b.kind === 'tavern' && b.progress >= 1);
        this.task[s] = TASKS.TAVERN;
        this.tx[s] = tav ? tav.tx + (Math.random() - 0.5) * 4 : city.tx + (Math.random() - 0.5) * 8;
        this.ty[s] = tav ? tav.ty + (Math.random() - 0.5) * 4 : city.ty + (Math.random() - 0.5) * 8;
        this.thoughts[s] = tav ? 'В таверне за кружкой эля и новостями.' : 'Отдыхаю на площади с соседями.';
        return;
      }

      // 6. Children stay safe near home city!
      if (role === ROLES.CHILD) {
        this.task[s] = TASKS.IDLE;
        this.tx[s] = city.tx + (Math.random() - 0.5) * 14;
        this.ty[s] = city.ty + (Math.random() - 0.5) * 14;
        this.thoughts[s] = 'Играю с друзьями у дома.';
        return;
      }

      // 7. Military Regiments: Morale Retreat, Commander Formation, or War March!
      if (isSoldier) {
        if (this.morale[s] < 24 || this.hp[s] < this.maxHp[s] * 0.25) {
          this.task[s] = TASKS.RETREAT;
          this.tx[s] = city.tx + (Math.random() - 0.5) * 8;
          this.ty[s] = city.ty + (Math.random() - 0.5) * 8;
          this.thoughts[s] = 'Мораль сломлена — отступаем за стены!';
          return;
        }
        // Check local monster threat first
        const threat = this.world.creatures.find((c) => c.hostile && Math.hypot(c.x - city.tx, c.y - city.ty) < 60);
        if (threat) {
          this.task[s] = TASKS.FIGHT; this.tx[s] = threat.x; this.ty[s] = threat.y;
          this.thoughts[s] = `В бой против ${threat.name}!`; return;
        }
        // Attach to a Regiment Commander (Knight) if not one!
        if (role !== ROLES.KNIGHT && (this.leaderSlot[s] < 0 || !this.alive[this.leaderSlot[s]])) {
          for (let k = 0; k < 20; k++) {
            const pick = this.activeSlots[(Math.random() * this.activeSlots.length) | 0];
            if (this.alive[pick] && this.civIdx[pick] === civ.index && this.role[pick] === ROLES.KNIGHT) {
              this.leaderSlot[s] = pick; break;
            }
          }
        }
        if (civ.enemyIdx >= 0) {
          const enemyCity = this.world.cities.find((c) => c.civIdx === civ.enemyIdx);
          if (enemyCity) {
            this.task[s] = TASKS.MARCH;
            const ldr = this.leaderSlot[s];
            if (role !== ROLES.KNIGHT && ldr >= 0 && this.alive[ldr]) {
              // Follow Commander in tight formation!
              this.tx[s] = clamp(this.x[ldr] + (Math.random() - 0.5) * 7, 5, MAP_W - 6);
              this.ty[s] = clamp(this.y[ldr] + (Math.random() - 0.5) * 7, 5, MAP_H - 6);
              this.thoughts[s] = `В строю за командиром ${this.names[ldr]} на «${enemyCity.name}»!`;
            } else {
              this.tx[s] = clamp(enemyCity.tx + (Math.random() - 0.5) * 14, 5, MAP_W - 6);
              this.ty[s] = clamp(enemyCity.ty + (Math.random() - 0.5) * 14, 5, MAP_H - 6);
              this.thoughts[s] = `Веду полк на осаду г. ${enemyCity.name}!`;
            }
            return;
          }
        }
        // Patrol border
        const a = Math.random() * 6.28;
        this.task[s] = TASKS.MARCH;
        this.tx[s] = clamp(city.tx + Math.cos(a) * 18, 5, MAP_W - 6);
        this.ty[s] = clamp(city.ty + Math.sin(a) * 18, 5, MAP_H - 6);
        this.thoughts[s] = 'Патрулирую границы провинции.';
        return;
      }

      // 8. Builders -> Construct unfinished buildings OR 5-Stage Zeus Wonders!
      if (role === ROLES.BUILDER || Math.random() < 0.14) {
        const activeWonder = this.world.wonders && this.world.wonders.find((wn) => wn.civIdx === civ.index && !wn.completed);
        if (activeWonder && Math.random() < 0.55) {
          this.task[s] = TASKS.BUILD; this.tx[s] = activeWonder.tx; this.ty[s] = activeWonder.ty;
          this.thoughts[s] = `Строю Чудо Света: ${activeWonder.name} (Этап ${activeWonder.stage}/5)!`; return;
        }
        const site = this.world.buildings.find((b) => b.civIdx === civ.index && b.progress < 1);
        if (site) {
          this.task[s] = TASKS.BUILD; this.tx[s] = site.tx; this.ty[s] = site.ty;
          this.thoughts[s] = `Строю ${site.kind}!`; return;
        }
      }

      // 9. Scholars -> Study in Academy!
      if (role === ROLES.SCHOLAR) {
        const acad = this.world.buildings.find((b) => b.civIdx === civ.index && b.kind === 'academy' && b.progress >= 1);
        this.task[s] = TASKS.STUDY;
        this.tx[s] = acad ? acad.tx : city.tx; this.ty[s] = acad ? acad.ty : city.ty;
        this.thoughts[s] = 'Исследую новые технологии!';
        return;
      }

      // 10. Artisans -> Craft Weapons/Goods in Smithy/Factory!
      if (role === ROLES.ARTISAN) {
        const shop = this.world.buildings.find((b) => b.civIdx === civ.index && (b.kind === 'smithy' || b.kind === 'factory') && b.progress >= 1);
        if (shop) {
          this.task[s] = TASKS.CRAFT; this.tx[s] = shop.tx; this.ty[s] = shop.ty;
          this.thoughts[s] = shop.kind === 'factory' ? 'Работаю на паровой фабрике!' : 'Кую оружие и доспехи!';
          return;
        }
      }

      // 11. Real Resource Gatherers -> Active Hunting (Deer), Coastal Fishing, Mines, Forests & Farms!
      this.task[s] = TASKS.GATHER;
      if (role === ROLES.MINER) {
        const dep = this.world.findDepositNear(city.tx, city.ty, 55);
        if (dep) {
          this.tx[s] = dep.tx + 0.5; this.ty[s] = dep.ty + 0.5;
          this.thoughts[s] = dep.deposit === DEPOSITS.GOLD ? 'Копаю золотую жилу!' : dep.deposit === DEPOSITS.COAL ? 'Добываю уголь!' : 'Добываю железную руду!';
          return;
        }
      }
      // Real Hunting: peasants/hunters track wild deer herds for meat & hides!
      if (role === ROLES.PEASANT && (civ.food < 110 || Math.random() < 0.38)) {
        const deer = this.world.creatures.find((c) => c.kind === 'deer' && Math.hypot(c.x - city.tx, c.y - city.ty) < 62);
        if (deer) {
          this.tx[s] = deer.x; this.ty[s] = deer.y;
          this.thoughts[s] = 'Выслеживаю дикого оленя на охоте!';
          return;
        }
        // Or go fishing at the city dock!
        const dock = this.world.buildings.find((b) => b.civIdx === civ.index && b.kind === 'dock' && b.progress >= 1);
        if (dock && Math.random() < 0.45) {
          this.tx[s] = dock.tx; this.ty[s] = dock.ty;
          this.thoughts[s] = 'Ловлю рыбу у побережья!';
          return;
        }
      }
      const ang = Math.random() * 6.28, rad = 8 + Math.random() * 26;
      this.tx[s] = clamp(city.tx + Math.cos(ang) * rad, 5, MAP_W - 6);
      this.ty[s] = clamp(city.ty + Math.sin(ang) * rad, 5, MAP_H - 6);
      this.thoughts[s] = role === ROLES.LUMBER ? 'Иду рубить лес.' : 'Собираю урожай и ресурсы.';
    }

    // ---- MAIN AGENT TICK (Runs cleanly on 3,000-6,000 agents at 60 FPS!) ----
    step(dt) {
      this.rebuildSpatialAndInfluence(dt);

      // Reset per-tick civ & city accumulators
      const w = this.world;
      for (const civ of w.civs) {
        civ.pop = 0; civ.families = 0; civ.children = 0; civ.soldiers = 0; civ.sick = 0;
        civ._moodSum = 0; civ._hungerSum = 0; civ._ageSum = 0;
        const capC = w.cities.find((ct) => ct.civIdx === civ.index && ct.isCapital) || w.cities.find((ct) => ct.civIdx === civ.index);
        civ.lifeExpectancy = this.computeLifeExpectancy(civ, capC);
      }
      for (const city of w.cities) {
        city.pop = 0;
        city.memeCounts = Object.create(null);
      }
      for (const m of w.memes) m.infected = 0;
      for (const rel of w.religions) rel.followers = 0;

      const ter = w.terrain;
      const gMul = w.rules.gatherMul || 1.0;

      for (let idx = this.activeSlots.length - 1; idx >= 0; idx--) {
        const s = this.activeSlots[idx];
        if (!this.alive[s]) continue;

        const civ = w.getCiv(this.civIdx[s]);
        const city = w.cities[this.cityId[s]] || w.cities.find((c) => c.civIdx === this.civIdx[s]);
        if (!civ || !city) { this.kill(s, -1); continue; }

        // 1. Real 1:1 Calendar Aging & Era-Evolving Natural Lifespan (Children -> Adults -> Elders -> Passing unless Immortal!)
        this.age[s] += dt * 0.36;
        if (this.role[s] === ROLES.CHILD && this.age[s] >= 14) {
          this.role[s] = 1 + ((Math.random() * 10) | 0);
          this.maxHp[s] = Math.round(this.maxHp[s] * 1.5);
          this.hp[s] = this.maxHp[s];
          this.thoughts[s] = 'Повзрослел и получил профессию!';
        }
        // Medical advances gradually extend living citizens' expected maxAge too!
        const civLife = civ.lifeExpectancy || 60;
        if (this.maxAge[s] < civLife - 6 && Math.random() < dt * 0.05) {
          this.maxAge[s] += 1;
        }
        const effectiveMax = this.maxAge[s] || civLife;
        if (!(this.traits[s] & TRAIT_BITS.IMMORTAL) && this.age[s] >= effectiveMax * 0.88) {
          const over = Math.max(0, this.age[s] - effectiveMax * 0.88);
          const mortChance = dt * (0.018 + over * 0.015);
          if (this.age[s] >= effectiveMax + 10 || Math.random() < mortChance) {
            this.kill(s, -1, 'old_age');
            continue;
          }
        }
        // Organic Generational Birth Rate (~2.8-3.4 children per healthy married family -> thriving mega-cities!)
        const spNow = this.spouseSlot[s];
        if (spNow > s && this.alive[spNow] && this.age[s] >= 17 && this.age[s] <= 50 && this.childrenCount[s] < 5 && civ.pop < civ.popCap + 20 && civ.food > 16 && this.mood[s] > 38 && Math.random() < dt * 0.065) {
          civ.food -= 5;
          const child = this.spawn(civ.index, city.id, this.x[s], this.y[s], ROLES.CHILD, 0, s, spNow);
          if (child >= 0) {
            this.childrenCount[s]++;
            this.childrenCount[spNow]++;
            this.heartTimer[s] = 3.0;
            this.thoughts[s] = `У нас родился ребёнок ${this.names[child]} ♥`;
          }
        }
        if (this.traits[s] & TRAIT_BITS.IMMORTAL) this.hp[s] = Math.min(this.maxHp[s], this.hp[s] + dt * 4);
        if (this.shieldTimer[s] > 0) this.shieldTimer[s] = Math.max(0, this.shieldTimer[s] - dt);
        if (this.heartTimer[s] > 0) this.heartTimer[s] = Math.max(0, this.heartTimer[s] - dt);
        if (this.attackCd[s] > 0) this.attackCd[s] = Math.max(0, this.attackCd[s] - dt);

        // 2. Terrain Hazards (Drowning in sudden flood unless on Bridge / Burning in flowing Lava!)
        const txNow = wrapX(Math.floor(this.x[s]));
        const tyNow = clamp(Math.floor(this.y[s]), 0, MAP_H - 1);
        const tileId = tyNow * MAP_W + txNow;
        if (ter.lava[tileId] > 40) { this.hp[s] -= 32 * dt; }
        if (ter.water[tileId] > 0 && ter.road[tileId] !== ROADS.BRIDGE) { this.hp[s] -= 10 * dt; }
        if (this.hp[s] <= 0) { this.kill(s, -1); continue; }

        // 3. Dwarf Fortress Needs: Hunger, Rest, Warmth (with Planetary Seasons + Heating + General Winter!), Faith, Mood, Morale!
        this.hunger[s] = Math.min(100, this.hunger[s] + dt * 1.65);
        this.rest[s] = Math.min(100, this.rest[s] + dt * 1.25);
        this.faithNeed[s] = Math.min(100, this.faithNeed[s] + dt * (0.75 + (this.disease[s] > 0 ? 1.2 : 0)));
        const seasonTemp = w.weather ? w.weather.getSeasonInfo().tempOffset : 0;
        const temp = ter.getTemperature(txNow, tyNow, seasonTemp);
        const coldResist = (civ.raceId === 'nord' || civ.heated) ? 0.55 : 1.0;
        if (temp < 4) {
          this.warmth[s] = Math.max(0, this.warmth[s] - dt * (1.8 + (4 - temp) * 0.18) * coldResist);
          // General Winter: soldiers marching in freezing weather lose morale faster!
          if (temp < 0 && this.role[s] >= ROLES.WARRIOR && this.task[s] === TASKS.MARCH) {
            this.morale[s] = Math.max(5, this.morale[s] - dt * 1.6 * coldResist);
          }
        } else if (temp > 34) {
          // Extreme summer desert heat accelerates exhaustion!
          this.rest[s] = Math.min(100, this.rest[s] + dt * 0.85);
          this.warmth[s] = Math.min(100, this.warmth[s] + dt * 2.5);
        } else {
          this.warmth[s] = Math.min(100, this.warmth[s] + dt * 2.5);
        }

        // Starvation HP drain & Cold/Overcrowding Natural Disease Emergence!
        if (this.hunger[s] > 92) { this.hp[s] -= dt * 2.2; this.mood[s] = Math.max(0, this.mood[s] - dt * 3); }
        if (this.disease[s] === 0 && Math.random() < dt * 0.0022) {
          const resist = w.getCivBonus(civ, 'diseaseResist', 0);
          if (Math.random() > resist) {
            let dId = 0;
            if (this.warmth[s] < 18) dId = 1; // Cold -> Fever
            else if (this.hunger[s] > 80) dId = 2; // Famine -> Typhus
            else if (ter.biomes[tileId] === 4) dId = 4; // Cursed biome -> Blight
            else if (civ.pop > civ.popCap + 10) dId = 3; // Overcrowding -> Black Plague!
            if (dId > 0 && !(this.immunityMask[s] & (1 << dId)) && !(this.traits[s] & (TRAIT_BITS.BLESSED | TRAIT_BITS.IMMORTAL))) {
              this.disease[s] = dId;
              this.diseaseTimer[s] = DISEASES[dId].duration;
              this.thoughts[s] = `Заболел (${DISEASES[dId].name})!`;
            }
          }
        }

        // Disease progression, contagion & recovery with Immunity!
        if (this.disease[s] > 0) {
          const dSpec = DISEASES[this.disease[s]];
          const healMul = w.getCivBonus(civ, 'healMul', 1.0) * (this.task[s] === TASKS.HEAL ? 2.6 : 1.0);
          this.diseaseTimer[s] -= dt * healMul;
          this.hp[s] -= dt * dSpec.lethal * 4.5 / healMul;
          if (dSpec.causesMadness && Math.random() < dt * 0.06) this.traits[s] |= TRAIT_BITS.MAD;

          // Contagion to nearby citizen!
          if (Math.random() < dt * dSpec.contagious * 0.6) {
            const near = this.findAnyNear(this.x[s], this.y[s], 4.5, s);
            if (near >= 0 && this.disease[near] === 0 && !(this.immunityMask[near] & (1 << dSpec.id))) {
              const nciv = w.getCiv(this.civIdx[near]);
              const res = nciv ? w.getCivBonus(nciv, 'diseaseResist', 0) : 0;
              if (Math.random() > res) {
                this.disease[near] = dSpec.id;
                this.diseaseTimer[near] = dSpec.duration;
              }
            }
          }
          if (this.diseaseTimer[s] <= 0) {
            // Survived -> Permanent Immunity!
            this.immunityMask[s] |= (1 << this.disease[s]);
            this.disease[s] = 0;
            this.mood[s] = Math.min(100, this.mood[s] + 10);
            this.thoughts[s] = 'Выздоровел и обрёл иммунитет!';
          }
          if (this.hp[s] <= 0) { this.kill(s, -1); continue; }
        }

        // Mood equilibrium toward target (family + housing + tavern + food - disease - hunger)
        const targetMood = clamp(
          64
          + (this.spouseSlot[s] >= 0 ? 12 : 0)
          + (civ.counts.tavern > 0 ? 8 : 0)
          + (civ.counts.theater > 0 ? 10 : 0)
          + (civ.pop <= civ.popCap ? 6 : -14)
          + (w.getCivBonus(civ, 'moodBonus', 0))
          - (this.hunger[s] > 65 ? 24 : 0)
          - (this.disease[s] > 0 ? 22 : 0)
          - (this.faithNeed[s] > 78 ? 12 : 0)
          - (this.warmth[s] < 25 ? 16 : 0),
          5, 100
        );
        this.mood[s] += (targetMood - this.mood[s]) * dt * 0.15;
        this.morale[s] = Math.min(100, this.morale[s] + dt * 1.4);

        // 4. MiroFish Person-to-Person Meme & Religion Diffusion!
        if (this.religionId[s] > 0) {
          const relObj = w.religions[this.religionId[s] - 1];
          if (relObj) relObj.followers++;
          if (Math.random() < dt * 0.14) {
            const near = this.findAnyNear(this.x[s], this.y[s], 6.0, s);
            if (near >= 0 && this.religionId[near] === 0) this.religionId[near] = this.religionId[s];
          }
        }
        if (this.memeId[s] > 0 && Math.random() < dt * 0.42) {
          const meme = w.memes.find((m) => m.id === this.memeId[s]);
          if (meme) {
            const spreadMul = w.getCivBonus(civ, 'memeSpreadMul', 1.0);
            const near = this.findAnyNear(this.x[s], this.y[s], 6.5, s);
            if (near >= 0 && this.memeId[near] !== meme.id && Math.random() < meme.virality * spreadMul) {
              this.memeId[near] = meme.id;
            }
          }
        }

        // Accumulate civ/city stats
        civ.pop++;
        civ._ageSum += this.age[s];
        if (this.spouseSlot[s] > s) civ.families++;
        if (this.role[s] === ROLES.CHILD) civ.children++;
        if (this.role[s] >= ROLES.WARRIOR) civ.soldiers++;
        if (this.disease[s] > 0) civ.sick++;
        civ._moodSum += this.mood[s];
        civ._hungerSum += this.hunger[s];
        city.pop++;
        if (this.memeId[s] > 0) {
          city.memeCounts[this.memeId[s]] = (city.memeCounts[this.memeId[s]] || 0) + 1;
          const mm = w.memes.find((m) => m.id === this.memeId[s]);
          if (mm) mm.infected++;
        }

        // 5. Task Timer & Movement
        this.taskTimer[s] -= dt;
        if (this.taskTimer[s] <= 0) this.chooseTask(s, civ, city);

        const dx = wrapDX(this.x[s], this.tx[s]), dy = this.ty[s] - this.y[s], dist = Math.hypot(dx, dy);
        const snowSlow = temp < -2 ? 0.78 : 1.0;
        const elderSlow = this.age[s] >= (this.maxAge[s] || 70) * 0.78 ? 0.82 : 1.0;
        const speedMul = civ.race.speedMul * w.getCivBonus(civ, 'speedMul', 1.0) * (ter.road[tileId] > 0 ? 1.35 : 1.0) * snowSlow * elderSlow;
        const baseSpd = this.task[s] === TASKS.FLEE || this.task[s] === TASKS.RETREAT ? 11.5
          : this.task[s] === TASKS.FIGHT || this.task[s] === TASKS.MARCH ? 8.2
          : this.role[s] === ROLES.CHILD ? 5.2 : 6.8;
        const spd = baseSpd * speedMul;

        if (dist > 1.4) {
          const nx = wrapX(this.x[s] + (dx / dist) * spd * dt);
          const ny = clamp(this.y[s] + (dy / dist) * spd * dt, 2, MAP_H - 3);
          if (ter.isWalkable(Math.floor(nx), Math.floor(ny))) {
            this.x[s] = nx; this.y[s] = ny;
            this.facing[s] = dx >= 0 ? 1 : -1;
            this.bob[s] += dt * spd * 2.2;
          } else {
            this.chooseTask(s, civ, city);
          }
        } else {
          // Arrived at destination -> Execute Task Action!
          this.completeArrivalAction(s, civ, city, tileId, dt, gMul);
        }

        // 6. Combat (Mad units attack anyone; Soldiers fight enemies & monsters; Archers kite!)
        const isMad = (this.traits[s] & TRAIT_BITS.MAD) !== 0;
        const isSoldier = this.role[s] >= ROLES.WARRIOR;
        if ((isMad || isSoldier) && this.attackCd[s] <= 0) {
          const era = w.registry.eras[civ.era] || w.registry.eras[1];
          const dmgMul = civ.race.dmgMul * era.dmgMul * w.getCivBonus(civ, 'dmgMul', 1.0)
            * (1 + this.equipTier[s] * 0.22)
            * ((this.traits[s] & TRAIT_BITS.BLOODLUST) ? 1.3 : 1.0)
            * ((this.traits[s] & TRAIT_BITS.AVENGER) ? 1.25 : 1.0);

          if (isMad) {
            const vic = this.findAnyNear(this.x[s], this.y[s], 3.5, s);
            if (vic >= 0) {
              this.attackCd[s] = 0.7;
              this.hp[vic] -= 12 * dmgMul;
              if (this.hp[vic] <= 0) { this.kills[s]++; this.kill(vic, this.civIdx[s]); }
              continue;
            }
          }

          // Fight hostile creatures
          const range = this.role[s] === ROLES.RANGED ? 20 : 4.2;
          const mon = w.creatures.find((c) => c.hostile && Math.hypot(c.x - this.x[s], c.y - this.y[s]) < range);
          if (mon) {
            this.attackCd[s] = 0.78;
            if (this.role[s] === ROLES.RANGED) {
              w.projectiles.push({ x: this.x[s], y: this.y[s] - 1, tx: mon.x, ty: mon.y, civIdx: civ.index, cannon: this.equipTier[s] >= 3, age: 0, life: 0.34 });
            } else {
              mon.hp -= (this.role[s] === ROLES.KNIGHT ? 18 : 11) * dmgMul;
              if (mon.hp <= 0) { this.kills[s]++; this.xp[s] += 15; }
            }
            continue;
          }

          // Fight enemy empire soldiers & capture enemy cities!
          if (civ.enemyIdx >= 0) {
            const foe = this.findEnemyNear(this.x[s], this.y[s], range, civ.index);
            if (foe >= 0) {
              this.attackCd[s] = 0.8;
              if (this.role[s] === ROLES.RANGED) {
                w.projectiles.push({ x: this.x[s], y: this.y[s] - 1, tx: this.x[foe], ty: this.y[foe], civIdx: civ.index, cannon: this.equipTier[s] >= 3, age: 0, life: 0.34 });
              } else {
                const dmg = (this.role[s] === ROLES.KNIGHT ? 16 : 10) * dmgMul;
                this.hp[foe] -= (this.shieldTimer[foe] > 0 ? dmg * 0.2 : dmg);
                this.morale[foe] = Math.max(0, this.morale[foe] - 8);
                if (this.hp[foe] <= 0) {
                  this.kills[s]++; this.xp[s] += 8;
                  if (this.kills[s] >= 5) this.traits[s] |= TRAIT_BITS.VETERAN;
                  this.kill(foe, civ.index);
                }
              }
              continue;
            }
            // Siege enemy city center -> drop loyalty & capture!
            const enemyCity = w.cities.find((c) => c.civIdx === civ.enemyIdx && Math.hypot(c.tx - this.x[s], c.ty - this.y[s]) < 12);
            if (enemyCity) {
              this.attackCd[s] = 1.1;
              enemyCity.loyalty -= 3.5;
              if (enemyCity.loyalty <= 0) w.captureCity(enemyCity, civ);
            }
          }
        }
      }

      // Finalize civ averages
      for (const civ of w.civs) {
        if (civ.pop > 0) {
          civ.avgMood = civ._moodSum / civ.pop;
          civ.avgHunger = civ._hungerSum / civ.pop;
        }
      }
    }

    completeArrivalAction(s, civ, city, tileId, dt, gMul) {
      const w = this.world;
      const ter = w.terrain;
      const t = this.task[s];

      if (t === TASKS.EAT) {
        if (civ.food >= 1.5) {
          civ.food -= 1.5;
          this.hunger[s] = 6;
          this.mood[s] = Math.min(100, this.mood[s] + 8);
          this.hp[s] = Math.min(this.maxHp[s], this.hp[s] + 4);
        } else {
          this.mood[s] = Math.max(0, this.mood[s] - 10);
          this.thoughts[s] = 'На складе нет еды! Голодаем!';
        }
        this.chooseTask(s, civ, city);
      } else if (t === TASKS.SLEEP) {
        this.rest[s] = 8;
        this.warmth[s] = Math.min(100, this.warmth[s] + 45);
        this.hp[s] = Math.min(this.maxHp[s], this.hp[s] + 5);
        // Married couples resting at home with food have children! (Natural Generational Growth!)
        const sp = this.spouseSlot[s];
        if (sp >= 0 && this.alive[sp] && this.age[s] >= 17 && this.age[s] <= 50 && this.childrenCount[s] < 4 && civ.pop < civ.popCap + 16 && civ.food > 18 && this.mood[s] > 38 && Math.random() < 0.52) {
          civ.food -= 6;
          const child = this.spawn(civ.index, city.id, this.x[s], this.y[s], ROLES.CHILD, 0, s, sp);
          if (child >= 0) {
            this.childrenCount[s]++;
            this.childrenCount[sp]++;
            this.heartTimer[s] = 3.0;
            this.thoughts[s] = `У нас родился ребёнок ${this.names[child]} ♥`;
          }
        }
        this.chooseTask(s, civ, city);
      } else if (t === TASKS.PRAY) {
        this.faithNeed[s] = 6;
        this.mood[s] = Math.min(100, this.mood[s] + 14);
        // Organic Prophet: if city has no religion yet and a Wise/Blessed or spiritually searching citizen prays -> Found a New Religion!
        if (this.religionId[s] === 0 && civ.religionId === 0 && w.religions.length < 8 && Math.random() < ((this.traits[s] & (TRAIT_BITS.WISE | TRAIT_BITS.BLESSED)) ? 0.18 : 0.025)) {
          w.foundReligion(city, s);
        } else if (this.religionId[s] > 0) {
          const rel = w.religions[this.religionId[s] - 1];
          if (rel && rel.tenet === 'science') civ.techProgress += 2;
          else if (rel && rel.tenet === 'heal') this.hp[s] = Math.min(this.maxHp[s], this.hp[s] + 5);
        }
        this.chooseTask(s, civ, city);
      } else if (t === TASKS.TAVERN) {
        if (civ.ale >= 1) { civ.ale -= 1; this.mood[s] = Math.min(100, this.mood[s] + 16); }
        else this.mood[s] = Math.min(100, this.mood[s] + 8);
        // Meet a single adult at the tavern/plaza and form a Family!
        if (this.spouseSlot[s] < 0 && this.age[s] >= 16 && this.age[s] <= 50) {
          const mate = this.findAnyNear(this.x[s], this.y[s], 12, s);
          if (mate >= 0 && this.civIdx[mate] === civ.index && this.spouseSlot[mate] < 0 && this.age[mate] >= 16 && this.age[mate] <= 50) {
            this.marry(s, mate);
          }
        }
        this.chooseTask(s, civ, city);
      } else if (t === TASKS.GATHER) {
        const dep = ter.deposits[tileId];
        // Check if hunter caught a nearby wild deer!
        const caughtDeer = w.creatures.find((c) => c.kind === 'deer' && Math.hypot(c.x - this.x[s], c.y - this.y[s]) < 5.5);
        if (caughtDeer) {
          caughtDeer.hp = 0;
          this.carry[s] = CARRY.FOOD;
          civ.food += 18; // Extra meat & fur bonus!
          this.warmth[s] = Math.min(100, this.warmth[s] + 20);
          this.kills[s]++;
          this.thoughts[s] = 'Удачная охота! Несу мясо и шкуры домой!';
        } else if (dep === DEPOSITS.GOLD) this.carry[s] = CARRY.GOLD;
        else if (dep === DEPOSITS.COAL) this.carry[s] = CARRY.COAL;
        else if (dep === DEPOSITS.IRON) this.carry[s] = CARRY.IRON;
        else if (dep === DEPOSITS.CRYSTAL) this.carry[s] = CARRY.CRYSTAL;
        else if (ter.trees[tileId] > 0) {
          this.carry[s] = ter.trees[tileId] === 3 ? CARRY.FOOD : CARRY.WOOD;
          if (civ.race.style !== 'elf') { ter.trees[tileId] = 0; ter.markChunkDirtyTile(tileId % MAP_W, (tileId / MAP_W) | 0); }
        } else if (ter.wheat[tileId] >= 50) {
          this.carry[s] = CARRY.FOOD;
          ter.wheat[tileId] = 10; ter.markChunkDirtyTile(tileId % MAP_W, (tileId / MAP_W) | 0);
        } else if (ter.height[tileId] > 145) {
          this.carry[s] = CARRY.STONE;
        } else {
          this.carry[s] = Math.random() < 0.55 ? CARRY.FOOD : CARRY.WOOD;
        }
        this.xp[s] += 2;
        this.chooseTask(s, civ, city); // Will immediately enter TASKS.HAUL to carry resource home!
      } else if (t === TASKS.HAUL) {
        const c = this.carry[s];
        const amt = 10 * gMul * civ.race.gatherMul;
        if (c === CARRY.WOOD) civ.wood += amt;
        else if (c === CARRY.STONE) civ.stone += amt;
        else if (c === CARRY.FOOD) civ.food += amt * 1.4;
        else if (c === CARRY.IRON) civ.iron += amt * 0.9;
        else if (c === CARRY.GOLD) civ.gold += amt * 0.8;
        else if (c === CARRY.COAL) civ.coal += amt * 0.9;
        else if (c === CARRY.CRYSTAL) { civ.science += amt; civ.gold += amt * 0.6; }
        this.carry[s] = CARRY.NONE;
        this.xp[s] += 3;
        // Equip upgrade if city has weapons!
        const maxTier = w.getCivEquipTier(civ);
        if (this.equipTier[s] < maxTier && civ.weapons >= 3) {
          civ.weapons -= 3;
          this.equipTier[s] = maxTier;
        }
        this.chooseTask(s, civ, city);
      } else if (t === TASKS.BUILD) {
        const wonder = w.wonders && w.wonders.find((wn) => wn.civIdx === civ.index && !wn.completed && CE.planetDist(wn.tx, wn.ty, this.x[s], this.y[s]) < 8);
        if (wonder) {
          wonder.progress = Math.min(100, wonder.progress + dt * 2.2);
          this.xp[s] += 2;
          if (wonder.completed) this.chooseTask(s, civ, city);
        } else {
          const site = w.buildings.find((b) => b.civIdx === civ.index && b.progress < 1 && CE.planetDist(b.tx, b.ty, this.x[s], this.y[s]) < 6);
          if (site) {
            site.progress = Math.min(1, site.progress + dt * 0.55);
            if (site.progress >= 1) { this.xp[s] += 8; this.chooseTask(s, civ, city); }
          } else this.chooseTask(s, civ, city);
        }
      } else if (t === TASKS.CRAFT) {
        if (civ.iron >= 2) { civ.iron -= 2; civ.weapons += 3.5; this.xp[s] += 4; }
        this.chooseTask(s, civ, city);
      } else if (t === TASKS.STUDY) {
        civ.techProgress += 1.4 * dt * (w.rules.scienceMul || 1.0);
        this.xp[s] += 1;
      } else if (t === TASKS.STRANGE_MOOD) {
        // Complete Dwarf Fortress Legendary Artifact!
        const artName = `${ARTIFACT_ADJ[(Math.random() * ARTIFACT_ADJ.length) | 0]} ${ARTIFACT_NOUN[(Math.random() * ARTIFACT_NOUN.length) | 0]} рода ${CLAN_NAMES[this.clanIdx[s]]}`;
        w.registry.artifacts.unshift({ name: artName, creator: this.names[s], civName: civ.name, year: Math.floor(w.year) });
        if (w.registry.artifacts.length > 20) w.registry.artifacts.pop();
        civ.techProgress += 35;
        civ.culture += 40;
        civ.gold += 40;
        this.boostMoodInCity(city.id, 14);
        this.xp[s] = 0; // Reset XP so one artisan doesn't spam artifacts every year!
        this.traits[s] |= TRAIT_BITS.GENIUS;
        w.fx.push({ kind: 'sunbeam', x: this.x[s], y: this.y[s], age: 0, life: 0.9 });
        w.addChronicle(`✨ [Strange Mood!] Мастер ${this.names[s]} создал Легендарный Артефакт «${artName}» в «${civ.name}»!`, '#fff08a');
        this.thoughts[s] = `Я создал «${artName}»!`;
        this.chooseTask(s, civ, city);
      }
    }
  }

  CE.AgentEngine = AgentEngine;
})(window);
