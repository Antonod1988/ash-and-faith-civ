// ASH & FAITH v8 — Sandboxed Live JS Mechanics Forge (ModSandbox)
// Allows System-2 AI (Qwen 4 Max, Gemini, Claude, OpenAI, Ollama, MCP) to write, compile,
// hot-load, tick, render & save REAL custom JavaScript game mechanics safely at runtime!
(function (global) {
  'use strict';

  const CE = (global.CivEngine = global.CivEngine || {});

  const FORBIDDEN_PATTERNS = [
    /\bwindow\b/,
    /\bdocument\b/,
    /\bglobalThis\b/,
    /\bself\b/,
    /\btop\b/,
    /\bparent\b/,
    /\bframes\b/,
    /\bfetch\b/,
    /\bXMLHttpRequest\b/,
    /\bWebSocket\b/,
    /\bEventSource\b/,
    /\bnavigator\b/,
    /\blocation\b/,
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bcookie\b/,
    /\bimportScripts\b/,
    /\bimport\s*\(/,
    /\beval\b/,
    /\bFunction\b/,
    /\bProxy\b/,
    /\bReflect\b/,
    /\b__proto__\b/,
    /\bprototype\b/,
    /\bconstructor\b/,
    /\bsetTimeout\b/,
    /\bsetInterval\b/,
    /\brequestAnimationFrame\b/,
    /\bpostMessage\b/,
    /\bWorker\b/,
    /\bBroadcastChannel\b/,
    /\bprocess\b/,
    /\brequire\b/,
    /while\s*\(\s*true\s*\)/,
    /for\s*\(\s*;\s*;\s*\)/,
  ];

  const SHADOW_ARGS = [
    'window', 'document', 'globalThis', 'self', 'top', 'parent',
    'fetch', 'XMLHttpRequest', 'WebSocket', 'localStorage', 'sessionStorage',
    'indexedDB', 'navigator', 'location', 'Function',
    'setTimeout', 'setInterval', 'requestAnimationFrame', 'Worker',
  ];

  function validateCode(code) {
    if (typeof code !== 'string' || !code.trim()) {
      return { ok: false, error: 'Пустой JS-код механики' };
    }
    if (code.length > 18000) {
      return { ok: false, error: 'Код механики превышает лимит 18 КБ' };
    }
    // Strip string literals & comments before identifier checks so Russian text / URLs in labels don't false-trigger
    const stripped = code
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/\/\/[^\n]*/g, ' ')
      .replace(/'(?:\\.|[^'\\])*'/g, "''")
      .replace(/"(?:\\.|[^"\\])*"/g, '""')
      .replace(/`(?:\\.|[^`\\])*`/g, '``');

    for (const rx of FORBIDDEN_PATTERNS) {
      if (rx.test(stripped)) {
        return { ok: false, error: `Запрещённый конструкт в песочнице: ${rx.source}` };
      }
    }
    return { ok: true };
  }

  function compileModObject(code) {
    const check = validateCode(code);
    if (!check.ok) throw new Error(check.error);

    let trimmed = code.trim();
    // Accept either `({ onInit..., onTick... })` or `{ onInit..., onTick... }` or `return { ... }`
    let body;
    if (/^return\b/.test(trimmed)) {
      body = `'use strict';\n${trimmed}`;
    } else {
      body = `'use strict';\nreturn (\n${trimmed}\n);`;
    }

    // Shadow browser globals as undefined parameters
    const factory = new Function(...SHADOW_ARGS, body);
    const modObj = factory(...SHADOW_ARGS.map(() => undefined));
    if (!modObj || typeof modObj !== 'object') {
      throw new Error('Код должен возвращать объект с хуками { onInit, onTick, onEvent, onRender }');
    }
    return modObj;
  }

  class ModSandbox {
    constructor(world) {
      this.world = world;
      this.enabled = true; // Opt-out toggle in AI Hub
      this.mods = [];      // [{ id, name, icon, desc, code, tickEvery, enabled, status, lastError, errors, slowHits, lastMs, accum, state, badges, hooks }]
      this._time = 0;
    }

    reset() {
      this.mods = [];
      this._time = 0;
    }

    _resolveCiv(civRef) {
      if (civRef == null) return null;
      if (typeof civRef === 'number') return this.world.civs[civRef] || null;
      const s = String(civRef).toLowerCase();
      return this.world.civs.find((c) => c.id === civRef || c.name.toLowerCase() === s || c.name.toLowerCase().includes(s)) || null;
    }

    _resolveCity(cityRef) {
      if (cityRef == null) return null;
      if (typeof cityRef === 'number') return this.world.cities.find((c) => c.id === cityRef) || this.world.cities[cityRef] || null;
      const s = String(cityRef).toLowerCase();
      return this.world.cities.find((c) => c.name.toLowerCase() === s || c.name.toLowerCase().includes(s)) || null;
    }

    _makeApi(mod) {
      const world = this.world;
      const self = this;

      const worldView = {
        get year() { return world.year; },
        get season() { return world.weather ? world.weather.seasonName : 'Лето'; },
        get seasonIdx() { return world.weather ? world.weather.seasonIdx : 1; },
        get mapW() { return CE.MAP_W; },
        get mapH() { return CE.MAP_H; },
        get civs() {
          return world.civs.map((c) => {
            if (!c.modProps) c.modProps = {};
            if (!c.customRes) c.customRes = {};
            return {
              id: c.id, index: c.index, name: c.name, color: c.color, era: c.era,
              pop: c.pop, alive: c.alive, gold: c.gold, food: c.food, wood: c.wood,
              stone: c.stone, iron: c.iron, coal: c.coal || 0, faith: c.faith,
              approval: c.approval != null ? c.approval : 68,
              enemyIdx: c.enemyIdx, allianceId: c.allianceId,
              sanctioned: !!c.sanctioned, heated: c.heated !== false,
              customRes: c.customRes, props: c.modProps,
            };
          });
        },
        get cities() {
          return world.cities.map((ct) => {
            if (!ct.modProps) ct.modProps = {};
            return {
              id: ct.id, name: ct.name, civIdx: ct.civIdx, tx: ct.tx, ty: ct.ty,
              pop: ct.pop, loyalty: ct.loyalty, smog: ct.smog || 0,
              congestion: ct.congestion || 0, temp: ct.temp != null ? ct.temp : 16,
              isCapital: !!ct.isCapital, props: ct.modProps,
            };
          });
        },
        get vehicles() {
          return world.vehicles.map((v) => ({
            id: v.id, kind: v.kind, civIdx: v.civIdx, tx: v.tx, ty: v.ty,
            domain: v.domain || 'land', hp: v.hp, maxHp: v.maxHp,
          }));
        },
        get wonders() {
          return world.wonders.map((w) => ({
            id: w.id, name: w.name, civIdx: w.civIdx, tx: w.tx, ty: w.ty,
            stage: w.stage, completed: !!w.completed,
          }));
        },
        get globalProjects() {
          return (world.globalProjects || []).map((p) => ({
            id: p.id, name: p.name, progress: p.progress, cost: p.cost, completed: !!p.completed,
          }));
        },
      };

      const actions = {
        addResource(civRef, res, amt) {
          const c = self._resolveCiv(civRef);
          if (!c || !Number.isFinite(amt)) return 0;
          const r = String(res || 'gold');
          if (['gold', 'food', 'wood', 'stone', 'iron', 'coal'].includes(r)) {
            c[r] = Math.max(0, (c[r] || 0) + amt);
            return c[r];
          }
          if (!c.customRes) c.customRes = {};
          c.customRes[r] = Math.max(0, (c.customRes[r] || 0) + amt);
          return c.customRes[r];
        },
        getResource(civRef, res) {
          const c = self._resolveCiv(civRef);
          if (!c) return 0;
          const r = String(res || 'gold');
          if (['gold', 'food', 'wood', 'stone', 'iron', 'coal'].includes(r)) return c[r] || 0;
          return (c.customRes && c.customRes[r]) || 0;
        },
        setCivProp(civRef, key, val) {
          const c = self._resolveCiv(civRef);
          if (!c || !key) return;
          if (!c.modProps) c.modProps = {};
          c.modProps[String(key)] = val;
        },
        getCivProp(civRef, key) {
          const c = self._resolveCiv(civRef);
          return (c && c.modProps) ? c.modProps[String(key)] : undefined;
        },
        setCityProp(cityRef, key, val) {
          const ct = self._resolveCity(cityRef);
          if (!ct || !key) return;
          if (!ct.modProps) ct.modProps = {};
          ct.modProps[String(key)] = val;
        },
        getCityProp(cityRef, key) {
          const ct = self._resolveCity(cityRef);
          return (ct && ct.modProps) ? ct.modProps[String(key)] : undefined;
        },
        spawnVehicle(civRef, vehId, tx, ty) {
          const c = self._resolveCiv(civRef);
          if (!c || !world.registry.vehicles[vehId]) return false;
          const cap = world.cities.find((ct) => ct.civIdx === c.index);
          const x = Number.isFinite(tx) ? CE.wrapX(tx) : (cap ? cap.tx : 100);
          const y = Number.isFinite(ty) ? CE.clamp(ty, 4, CE.MAP_H - 5) : (cap ? cap.ty : 100);
          if (typeof world.spawnVehicle === 'function') {
            world.spawnVehicle(c.index, vehId, x, y);
            return true;
          }
          return false;
        },
        spawnFx(tx, ty, color) {
          if (!Number.isFinite(tx) || !Number.isFinite(ty)) return;
          world.spawnFx(CE.wrapX(tx), CE.clamp(ty, 3, CE.MAP_H - 4), String(color || '#6be8ff'));
        },
        damageRadius(tx, ty, radius, dmg, excludeCivIdx) {
          const r = Math.min(80, Math.max(1, Number(radius) || 12));
          const d = Math.min(400, Math.max(1, Number(dmg) || 20));
          for (const v of world.vehicles) {
            if (excludeCivIdx != null && v.civIdx === excludeCivIdx) continue;
            if (CE.planetDist(tx, ty, v.tx, v.ty) <= r) {
              v.hp = (v.hp || 100) - d;
            }
          }
          world.spawnFx(tx, ty, '#ff6452');
        },
        healRadius(tx, ty, radius, amt) {
          const r = Math.min(80, Math.max(1, Number(radius) || 14));
          const a = Math.min(200, Math.max(1, Number(amt) || 15));
          for (const v of world.vehicles) {
            if (CE.planetDist(tx, ty, v.tx, v.ty) <= r) {
              v.hp = Math.min(v.maxHp || 200, (v.hp || 100) + a);
            }
          }
          world.spawnFx(tx, ty, '#7ed98b');
        },
        changeRelation(civA, civB, delta) {
          const a = self._resolveCiv(civA), b = self._resolveCiv(civB);
          if (a && b && a.index !== b.index && typeof world.changeRelation === 'function') {
            world.changeRelation(a.index, b.index, Number(delta) || 0);
          }
        },
        declareWar(civA, civB) {
          const a = self._resolveCiv(civA), b = self._resolveCiv(civB);
          if (a && b && a.index !== b.index && a.enemyIdx < 0) {
            a.enemyIdx = b.index; b.enemyIdx = a.index;
            world.addChronicle(`⚔ [${mod.name}] Война между «${a.name}» и «${b.name}»!`, '#ff6452');
          }
        },
        makePeace(civA, civB) {
          const a = self._resolveCiv(civA), b = self._resolveCiv(civB);
          if (a && b && a.enemyIdx === b.index) {
            a.enemyIdx = -1;
            if (b.enemyIdx === a.index) b.enemyIdx = -1;
            world.addChronicle(`🕊 [${mod.name}] Мир между «${a.name}» и «${b.name}»!`, '#7ed98b');
          }
        },
        pushNews(icon, text, breaking) {
          if (typeof world.pushNews === 'function' && text) {
            world.pushNews(String(icon || mod.icon || '⚙'), String(text).slice(0, 160), !!breaking);
          }
        },
        addChronicle(text, color) {
          if (text) world.addChronicle(`${mod.icon || '⚙'} ${String(text).slice(0, 180)}`, String(color || '#8fe3ff'));
        },
        setBadge(label, text, color) {
          if (!label) return;
          mod.badges[String(label).slice(0, 32)] = {
            text: String(text || '').slice(0, 56),
            color: String(color || '#7ce8ff'),
          };
        },
        clearBadge(label) {
          if (label) delete mod.badges[String(label)];
        },
      };

      return {
        state: mod.state,
        world: worldView,
        actions,
        time: this._time,
        dist: CE.planetDist,
        clamp: CE.clamp,
      };
    }

    install(spec) {
      if (!spec || !spec.code) return { ok: false, error: 'Нет кода механики' };
      const id = String(spec.id || `js_mod_${Date.now().toString(36)}`).replace(/[^a-zA-Z0-9_-]/g, '_');
      const existingIdx = this.mods.findIndex((m) => m.id === id);

      let hooks;
      try {
        hooks = compileModObject(spec.code);
      } catch (err) {
        const msg = err && err.message ? err.message : String(err);
        this.world.addChronicle(`⚠ [JS-Песочница] Отклонена механика «${spec.name || id}»: ${msg}`, '#ff8a5c');
        return { ok: false, error: msg };
      }

      const mod = {
        id,
        name: String(spec.name || id).slice(0, 64),
        icon: String(spec.icon || '⚡').slice(0, 4),
        desc: String(spec.desc || 'Кастомная JS-механика от ИИ').slice(0, 220),
        code: String(spec.code),
        tickEvery: Math.max(0.25, Math.min(10, Number(spec.tickEvery) || 1.0)),
        enabled: spec.enabled !== false,
        status: 'active',
        lastError: null,
        errors: 0,
        slowHits: 0,
        lastMs: 0,
        accum: 0,
        state: (spec.state && typeof spec.state === 'object') ? spec.state : {},
        badges: (spec.badges && typeof spec.badges === 'object') ? spec.badges : {},
        hooks,
      };

      if (existingIdx >= 0) this.mods[existingIdx] = mod;
      else this.mods.push(mod);

      // Run onInit once if newly installed (not restoring state)
      if (!spec._skipInit && typeof hooks.onInit === 'function' && this.enabled && mod.enabled) {
        this._safeCall(mod, 'onInit', () => hooks.onInit(this._makeApi(mod)));
      }

      if (!spec._silent) {
        this.world.addChronicle(`⚡ [JS-Механика] Подключён живой код: ${mod.icon} ${mod.name} — ${mod.desc}`, '#7ce8ff');
        if (typeof this.world.pushNews === 'function') {
          this.world.pushNews(mod.icon, `Внедрена новая JS-механика: ${mod.name}`, true);
        }
      }
      return { ok: true, mod };
    }

    toggle(id) {
      const m = this.mods.find((x) => x.id === id);
      if (!m) return;
      m.enabled = !m.enabled;
      if (m.enabled) {
        m.errors = 0;
        m.slowHits = 0;
        m.status = 'active';
        m.lastError = null;
      } else {
        m.status = 'paused';
      }
    }

    remove(id) {
      this.mods = this.mods.filter((x) => x.id !== id);
    }

    _safeCall(mod, hookName, fn) {
      const t0 = performance.now();
      try {
        fn();
        const ms = performance.now() - t0;
        mod.lastMs = ms;
        if (ms > 18) {
          mod.slowHits++;
          if (mod.slowHits >= 3) {
            mod.enabled = false;
            mod.status = 'tripped';
            mod.lastError = `Превышен бюджет времени (${ms.toFixed(1)} мс в ${hookName})`;
            this.world.addChronicle(`🛑 [JS-Песочница] Механика «${mod.name}» остановлена (слишком медленно: ${ms.toFixed(1)} мс)`, '#ff8a5c');
          }
        } else {
          mod.slowHits = 0;
        }
      } catch (err) {
        mod.errors++;
        mod.lastError = `${hookName}: ${err && err.message ? err.message : err}`;
        if (mod.errors >= 3) {
          mod.enabled = false;
          mod.status = 'tripped';
          this.world.addChronicle(`🛑 [JS-Песочница] Механика «${mod.name}» отключена после 3 ошибок: ${mod.lastError}`, '#ff6452');
        }
      }
    }

    step(dt) {
      this._time += dt;
      if (!this.enabled || !this.mods.length) return;
      for (const mod of this.mods) {
        if (!mod.enabled || !mod.hooks || typeof mod.hooks.onTick !== 'function') continue;
        mod.accum += dt;
        if (mod.accum < mod.tickEvery) continue;
        const stepDt = mod.accum;
        mod.accum = 0;
        this._safeCall(mod, 'onTick', () => mod.hooks.onTick(this._makeApi(mod), stepDt));
      }
    }

    emitEvent(eventObj) {
      if (!this.enabled || !this.mods.length) return;
      for (const mod of this.mods) {
        if (!mod.enabled || !mod.hooks || typeof mod.hooks.onEvent !== 'function') continue;
        this._safeCall(mod, 'onEvent', () => mod.hooks.onEvent(this._makeApi(mod), eventObj));
      }
    }

    render2D(ctx, ox, oy, scale, visX, viewW, viewH) {
      if (!this.enabled || !this.mods.length) return;
      const worldPxW = CE.MAP_W * 4 * scale;
      const toScreen = (tx, ty) => {
        const vx = typeof visX === 'function' ? visX(tx) : tx;
        if (vx < -9000) return [-99999, -99999];
        const sx = ox + (vx * 4) * scale;
        const sy = oy + (ty * 4) * scale;
        return [sx, sy];
      };
      const tilePx = 4 * scale;
      const t = this._time;

      const draw = {
        circle(tx, ty, rTiles, stroke, fill, lw) {
          const [sx, sy] = toScreen(tx, ty);
          if (sx < -50000) return;
          const r = Math.max(2, (Number(rTiles) || 4) * tilePx);
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          if (fill) { ctx.fillStyle = String(fill); ctx.fill(); }
          if (stroke) { ctx.strokeStyle = String(stroke); ctx.lineWidth = lw || 1.6; ctx.stroke(); }
        },
        pulse(tx, ty, maxRTiles, color) {
          const [sx, sy] = toScreen(tx, ty);
          if (sx < -50000) return;
          const phase = (t * 0.7) % 1;
          const r = Math.max(3, phase * (Number(maxRTiles) || 14) * tilePx);
          ctx.save();
          ctx.globalAlpha = Math.max(0.05, 1 - phase);
          ctx.strokeStyle = String(color || '#6be8ff');
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        },
        line(tx1, ty1, tx2, ty2, color, lw, dashed) {
          const [x1, y1] = toScreen(tx1, ty1);
          const [x2, y2] = toScreen(tx2, ty2);
          if (x1 < -50000 || x2 < -50000 || Math.abs(x2 - x1) > worldPxW * 0.45) return;
          ctx.save();
          if (dashed) ctx.setLineDash([5, 4]);
          ctx.strokeStyle = String(color || '#7ce8ff');
          ctx.lineWidth = lw || 1.8;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.restore();
        },
        beam(tx1, ty1, tx2, ty2, color) {
          const [x1, y1] = toScreen(tx1, ty1);
          const [x2, y2] = toScreen(tx2, ty2);
          if (x1 < -50000 || x2 < -50000 || Math.abs(x2 - x1) > worldPxW * 0.45) return;
          ctx.save();
          ctx.strokeStyle = String(color || '#ff5268');
          ctx.shadowColor = String(color || '#ff5268');
          ctx.shadowBlur = 10;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.restore();
        },
        rect(tx, ty, wTiles, hTiles, fill, stroke) {
          const [sx, sy] = toScreen(tx, ty);
          if (sx < -50000) return;
          const w = (Number(wTiles) || 4) * tilePx;
          const h = (Number(hTiles) || 4) * tilePx;
          if (fill) { ctx.fillStyle = String(fill); ctx.fillRect(sx - w * 0.5, sy - h * 0.5, w, h); }
          if (stroke) { ctx.strokeStyle = String(stroke); ctx.lineWidth = 1.4; ctx.strokeRect(sx - w * 0.5, sy - h * 0.5, w, h); }
        },
        text(tx, ty, str, color, size) {
          const [sx, sy] = toScreen(tx, ty);
          if (sx < -50000) return;
          ctx.font = `700 ${Math.min(20, Math.max(9, Number(size) || 11))}px Inter, sans-serif`;
          ctx.fillStyle = String(color || '#eef6ff');
          ctx.fillText(String(str || '').slice(0, 64), sx + 4, sy - 4);
        },
      };

      for (const mod of this.mods) {
        if (!mod.enabled || !mod.hooks || typeof mod.hooks.onRender !== 'function') continue;
        ctx.save();
        this._safeCall(mod, 'onRender', () => mod.hooks.onRender(this._makeApi(mod), draw));
        ctx.restore();
      }
    }

    getAllBadges() {
      const out = [];
      for (const m of this.mods) {
        if (!m.enabled) continue;
        for (const [label, b] of Object.entries(m.badges || {})) {
          out.push({ modId: m.id, icon: m.icon, label, text: b.text, color: b.color });
        }
      }
      return out;
    }

    exportMods() {
      return this.mods.map((m) => ({
        id: m.id, name: m.name, icon: m.icon, desc: m.desc,
        code: m.code, tickEvery: m.tickEvery, enabled: m.enabled,
        state: m.state, badges: m.badges,
      }));
    }

    importMods(list) {
      this.reset();
      if (!Array.isArray(list)) return;
      for (const item of list) {
        this.install(Object.assign({}, item, { _skipInit: true, _silent: true }));
      }
    }
  }

  CE.ModSandbox = ModSandbox;
})(window);
