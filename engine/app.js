// ASH & FAITH v7: PLANET ENGINE — Seamless 3D Globe ↔ Surface ↔ SimCity Controller
// Features: Google-Earth WebGL2 3D Globe with drag rotation & Ray-Sphere landing, SimCity City Inspector,
// 5-Stage Zeus/Poseidon Wonders builder, Transport Tycoon Rail builder, Start Era selector, Mind Tab & AI Hub!
(function (global) {
  'use strict';

  const CE = (global.CivEngine = global.CivEngine || {});
  const {
    MAP_W, MAP_H, TILE, BUF_W, BUF_H, ROADS,
    DISEASES, GOVERNMENTS, ROLE_NAMES, TASK_META, TRAIT_INFO, CLAN_NAMES,
    WONDER_CATALOG, START_ERA_PRESETS, clamp, wrapX,
  } = CE;
  const L = (ru, en) => (CE.L ? CE.L(ru, en) : ru);
  const tr = (s) => (CE.tr ? CE.tr(s) : s);

  let selectedStartEra = 1;
  const world = new CE.CivilizationWorld(42019, 'earth_real', selectedStartEra);
  const renderer = new CE.WorldRenderer();
  const aiHub = new CE.AIHub();

  const globeCanvas = document.getElementById('globe-canvas');
  const canvas = document.getElementById('world-canvas');
  const ctx = canvas.getContext('2d');
  const globe = new CE.GlobeRenderer(globeCanvas);

  // Seamless View Mode: 'globe' (Google Earth 3D Orbit) <-> 'surface' (2048x1024 Surface & SimCity Street Zoom!)
  let viewMode = 'globe';
  const cam = { x: BUF_W * 0.52, y: BUF_H * 0.34, zoom: 2.2 };
  let activePower = 'raise';
  let hoverTile = null;
  let lastView = { ox: 0, oy: 0, scale: 1, minimap: { mx: 0, my: 0, mw: 1, mh: 1 } };
  let paused = false;
  let speed = 0.25; // Always start calm & unhurried (×0.25); player can speed up anytime!
  let autoCam = false;
  let autoCamTimer = 0;
  let autoTarget = { x: BUF_W * 0.52, y: BUF_H * 0.34, z: 2.4 };
  let leftDown = false;
  let rightDown = false;
  let globeDragging = false;
  let dragLast = { x: 0, y: 0 };
  let lastPaintAt = 0;
  let lastHudSync = 0;
  let lastBridgeSync = 0;
  let selectedTechCivIdx = 0;
  let fpsSmooth = 60;
  const keys = {};

  const BRUSH_TOOLS = new Set([
    'raise', 'lower', 'flatten', 'canal', 'forest', 'bless', 'road', 'rail', 'bridge',
    'biome_meadow', 'biome_enchanted', 'biome_desert', 'biome_tundra', 'biome_cursed',
  ]);

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width * dpr));
    const h = Math.max(200, Math.round(rect.height * dpr));
    canvas.width = w;
    canvas.height = h;
    if (globeCanvas) {
      globeCanvas.width = w;
      globeCanvas.height = h;
    }
  }

  function setViewMode(mode, landTx, landTy, landZoom) {
    viewMode = mode === 'surface' ? 'surface' : 'globe';
    const isSurf = viewMode === 'surface';
    if (globeCanvas) globeCanvas.style.display = isSurf ? 'none' : 'block';
    canvas.classList.toggle('surface-mode', isSurf);

    const btn = document.getElementById('btn-view-mode');
    if (btn) btn.textContent = isSurf ? L('🗺 Карта → 3D', '🗺 Map → 3D') : L('🌍 3D Шар', '🌍 3D Globe');
    const pill = document.getElementById('globe-hud-pill');
    if (pill) pill.style.display = isSurf ? 'none' : 'flex';

    if (isSurf) {
      const target = (landTx !== undefined && landTy !== undefined)
        ? { tx: wrapX(landTx), ty: clamp(landTy, 10, MAP_H - 10) }
        : globe.getCenterTile();
      cam.x = target.tx * TILE;
      cam.y = target.ty * TILE;
      cam.zoom = landZoom || Math.max(cam.zoom, 2.2);
    } else {
      globe.focusOnTile(cam.x / TILE, cam.y / TILE);
      globe.orbitDist = Math.max(globe.orbitDist, 2.35);
      globe.autoSpin = false;
    }
    syncHud();
  }

  function clientToCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const dpr = canvas.width / Math.max(1, rect.width);
    return {
      cx: (clientX - rect.left) * dpr,
      cy: (clientY - rect.top) * dpr,
      cssX: clientX - rect.left,
      cssY: clientY - rect.top,
      cssW: rect.width,
      cssH: rect.height,
    };
  }

  function hitMinimap(cx, cy) {
    if (viewMode !== 'surface') return false;
    const m = lastView.minimap;
    if (cx >= m.mx && cx <= m.mx + m.mw && cy >= m.my && cy <= m.my + m.mh) {
      autoCam = false; world.followSelected = false;
      cam.x = ((cx - m.mx) / m.mw) * BUF_W;
      cam.y = ((cy - m.my) / m.mh) * BUF_H;
      return true;
    }
    return false;
  }

  function screenToTile(clientX, clientY) {
    const pt = clientToCanvas(clientX, clientY);
    if (viewMode === 'globe') {
      const hit = globe.screenToTile(pt.cssX, pt.cssY, pt.cssW, pt.cssH);
      return hit.hit ? { tx: hit.tx, ty: hit.ty } : null;
    }
    const wx = (pt.cx - lastView.ox) / Math.max(0.01, lastView.scale);
    const wy = (pt.cy - lastView.oy) / Math.max(0.01, lastView.scale);
    const tx = wrapX(Math.floor(wx / TILE));
    const ty = Math.floor(wy / TILE);
    if (ty < 0 || ty >= MAP_H) return null;
    return { tx, ty };
  }

  function switchTab(tabId) {
    document.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === tabId));
    document.querySelectorAll('[data-pane]').forEach((p) => p.classList.toggle('active', p.getAttribute('data-pane') === tabId));
  }

  function setPower(p) {
    activePower = p;
    document.querySelectorAll('[data-power]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-power') === p));
  }

  function selectAgentOrCityAt(tile) {
    if (!tile) return false;
    // Check if near a City Hall first -> open SimCity City Inspector!
    const nearCity = world.findNearestCity(tile.tx, tile.ty, 14);
    const slot = world.agents.findAnyNear(tile.tx, tile.ty, 8, -1);
    if (slot >= 0) {
      world.selectedAgentSlot = slot;
      if (nearCity) world.selectedCityId = nearCity.id;
      syncHud();
      return true;
    }
    if (nearCity) {
      world.selectedCityId = nearCity.id;
      world.selectedAgentSlot = -1;
      syncHud();
      return true;
    }
    world.selectedAgentSlot = -1;
    world.selectedCityId = -1;
    world.followSelected = false;
    syncHud();
    return false;
  }

  function handleAction(tile) {
    if (!tile) return;
    if (activePower === 'inspect') selectAgentOrCityAt(tile);
    else world.applyGodPower(activePower, tile.tx, tile.ty);
  }

  function openModal(id) {
    document.getElementById(id).classList.add('open');
    if (id === 'modal-world') renderWorldPacksModal();
    else if (id === 'modal-ai') populateAiModal();
    else if (id === 'modal-tech') renderTechModal();
  }

  function closeModal(id) {
    document.getElementById(id).classList.remove('open');
  }

  // ---- SIMCITY CITY INSPECTOR + 5-STAGE ZEUS/POSEIDON WONDER BUILDER ----
  function renderCityInspector() {
    const el = document.getElementById('city-inspector');
    if (!el) return;
    const city = world.cities.find((c) => c.id === world.selectedCityId);
    if (!city) { el.style.display = 'none'; return; }
    const civ = world.getCiv(city.civIdx);
    if (!civ || !civ.alive) { el.style.display = 'none'; return; }

    const blds = world.buildings.filter((b) => b.cityId === city.id && b.progress >= 1);
    const facCnt = blds.filter((b) => b.kind === 'factory' || b.kind === 'smithy').length;
    const stCnt = blds.filter((b) => b.kind === 'station').length;
    const dockCnt = blds.filter((b) => b.kind === 'dock').length;
    const routes = world.logistics.tradeRoutes.filter((r) => r.fromCityId === city.id || r.toCityId === city.id);
    const cityWonders = world.wonders.filter((w) => w.cityId === city.id);

    const wonderHtml = cityWonders.length
      ? cityWonders.map((w) => `<div style="margin:3px 0;padding:3px 5px;background:rgba(245,207,110,0.12);border:1px solid #ffd654;border-radius:4px;font-size:10px">
          <b>${w.icon} ${tr(w.name)}</b> · ${w.completed ? `<span style="color:#7ed98b">${L('ГОТОВО!', 'DONE!')}</span>` : `${L('Этап', 'Stage')} ${w.stage}/5 (${Math.round(w.progress)}%)`}
          <div style="font-size:9px;color:#cfd6e8">${tr(w.bonus)}</div>
        </div>`).join('')
      : `<div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:4px">
          ${WONDER_CATALOG.slice(0, 6).map((w) => `<button class="mind-btn" data-start-wonder="${w.id}" title="${tr(w.bonus)}">${w.icon} ${tr(w.name).split(' ')[0]}</button>`).join('')}
        </div>`;

    el.style.display = 'block';
    el.innerHTML = `
      <div class="mind-head">
        <span class="mind-name" style="color:${civ.color}">🏙 SimCity · ${tr(city.name)} (${tr(civ.name)})</span>
        <button class="mind-btn" id="btn-city-close">✕</button>
      </div>
      <div class="civ-row">
        <span>👥 ${L('Жители', 'Pop')}: <b>${city.pop}</b> · 🌡 <b style="color:${(city.tempC || 15) < 2 ? '#8ad4ff' : (city.tempC || 15) > 32 ? '#ff9654' : '#7ed98b'}">${city.tempC !== undefined ? city.tempC : 15}°C</b> · 🌿 ${L('Эко', 'Eco')}: <b>${city.ecology}%</b></span>
        <span>${(city.tempC || 15) < 2 ? (civ.heated ? `<b style="color:#ffd654">🔥 ${L('Отопление', 'Heated')}</b>` : `<b style="color:#ff5e6c">🥶 ${L('Нет топлива!', 'No Fuel!')}</b>`) : `🏛 ${L('Лояльн', 'Loyalty')}: <b>${Math.round(city.loyalty)}%</b>`}</span>
      </div>
      <div class="civ-row">
        <span>🏠 ${L('Зданий', 'Blds')}: <b>${blds.length}</b> · 🏭 ${L('Заводы', 'Factories')}: <b>${facCnt}</b> · 🚉 ${L('Вокзал', 'Stations')}: <b>${stCnt}</b> · ⚓ ${L('Порт', 'Ports')}: <b>${dockCnt}</b></span>
      </div>
      <div class="civ-row">
        <span>🛣 ${L('Трасс', 'Routes')}: <b>${routes.length}</b> (🚂 ${L('Ж/Д', 'Rail')}: <b>${routes.filter((r) => r.mode === 'rail').length}</b>) · 🚗 ${L('Трафик', 'Traffic')}: <b>${city.trafficCount || 0}</b> (${L('пробки', 'jam')} <b style="color:${(city.congestion || 0) > 45 ? '#ff7043' : '#7ed98b'}">${city.congestion || 0}%</b>)</span>
      </div>
      <div class="civ-row">
        <span>💰 ${L('Торговый доход', 'Trade Income')}: <b style="color:#ffd654">+${Math.round(city.tradeIncome || 0)}🪙</b>${city.quarantine ? ` · <b style="color:#84e854">⚕ ${L('КАРАНТИН', 'QUARANTINE')}</b>` : ''}</span>
      </div>
      <div style="margin-top:4px;font-size:9.5px;color:#ffe88a;font-weight:700">🏛 ${L('Чудеса Света (5 этапов Зевс/Посейдон):', 'Wonders of the World (5 Stages):')}</div>
      ${wonderHtml}
      <div class="mind-acts" style="margin-top:5px">
        <button class="mind-btn" id="btn-city-simzoom">🔍 ${L('SimCity Зум', 'SimCity Zoom')}</button>
        <button class="mind-btn" id="btn-city-rail">🛤 ${L('Проложить Ж/Д', 'Build Rail')}</button>
      </div>
    `;

    document.getElementById('btn-city-close').onclick = () => { world.selectedCityId = -1; syncHud(); };
    document.getElementById('btn-city-simzoom').onclick = () => setViewMode('surface', city.tx, city.ty, 30.0);
    document.getElementById('btn-city-rail').onclick = () => {
      const other = world.cities.filter((c) => c.id !== city.id).sort((a, b) => CE.planetDist(city.tx, city.ty, a.tx, a.ty) - CE.planetDist(city.tx, city.ty, b.tx, b.ty))[0];
      if (other) { world.logistics.connectCities(world, city, other, ROADS.RAIL, 'iron'); syncHud(); }
    };
    el.querySelectorAll('[data-start-wonder]').forEach((b) => {
      b.onclick = () => { world.startWonder(city.civIdx, city.id, b.getAttribute('data-start-wonder')); syncHud(); };
    });
  }

  let lastNewsHeadId = -1;
  function renderNewsTicker() {
    const listEl = document.getElementById('news-list');
    const headBar = document.getElementById('news-head');
    const badge = document.getElementById('news-badge');
    if (!listEl || !world.newsFeed || !world.newsFeed.length) return;
    const head = world.newsFeed[0];
    if (head.id === lastNewsHeadId) return;
    lastNewsHeadId = head.id;

    if (headBar) headBar.classList.toggle('urgent', Boolean(head.urgent));
    if (badge) {
      badge.textContent = head.urgent
        ? L(`🔴 СРОЧНО · ВЕСТНИК (${world.newsFeed.length})`, `🔴 BREAKING · CHRONICLE (${world.newsFeed.length})`)
        : L(`📰 ВЕСТНИК (${world.newsFeed.length}) · Клик → место`, `📰 CHRONICLE (${world.newsFeed.length}) · Click → Jump`);
    }

    const catLabels = CE.isEn && CE.isEn()
      ? { politics: 'POLITICS', geo: 'GEOPOLITICS', economy: 'ECONOMY', weather: 'WEATHER', science: 'SCIENCE / ARCH', world: 'WORLD' }
      : { politics: 'ПОЛИТИКА', geo: 'ГЕОПОЛИТИКА', economy: 'ЭКОНОМИКА', weather: 'ПОГОДА', science: 'НАУКА / АРХЕО', world: 'МИР' };
    const items = world.newsFeed.slice(0, 20);
    listEl.innerHTML = items.map((n) => {
      const cat = catLabels[n.cat] || catLabels.world;
      const cls = `cat-${n.cat in catLabels ? n.cat : 'world'}`;
      const hasLoc = n.tx !== null && n.ty !== null;
      const placeTr = tr(n.place || '');
      const attrs = hasLoc ? ` data-ntx="${n.tx}" data-nty="${n.ty}" data-ncity="${n.cityId != null ? n.cityId : -1}" data-nplace="${placeTr.replace(/"/g, '&quot;')}"` : '';
      return `<div class="news-item ${n.urgent ? 'is-urgent' : ''}"${attrs} title="${hasLoc ? `${L('Перелететь к месту события', 'Jump to event')}${placeTr ? ': ' + placeTr : ''}` : L('Мировая новость', 'World news')}">
        <div class="news-body">
          <div class="news-meta">
            <span class="news-cat ${cls}">${cat}</span>
            <span class="news-yr">${L('Год', 'Year')} ${n.year}${placeTr ? ` · ${placeTr}` : ''}</span>
          </div>
          <div>${tr(n.text)}</div>
        </div>
        ${hasLoc ? '<span class="news-pin">📍</span>' : ''}
      </div>`;
    }).join('');

    listEl.querySelectorAll('.news-item[data-ntx]').forEach((el) => {
      el.onclick = () => {
        const tx = Number(el.getAttribute('data-ntx'));
        const ty = Number(el.getAttribute('data-nty'));
        const cid = Number(el.getAttribute('data-ncity'));
        const place = el.getAttribute('data-nplace') || '';
        if (!Number.isNaN(tx) && !Number.isNaN(ty)) {
          autoCam = false;
          world.followSelected = false;
          if (cid >= 0) world.selectedCityId = cid;
          world.focusPing = { tx, ty, age: 0, life: 4.5, label: place ? `📍 ${place}` : '📍 Событие', color: '#7ce8ff' };
          setViewMode('surface', tx, ty, 12.0);
          syncHud();
        }
      };
    });
  }

  function renderDiplomacyPanel() {
    const el = document.getElementById('diplomacy-panel');
    if (!el) return;
    const als = world.alliances || [];
    const gps = world.globalProjects || [];
    const wars = [];
    for (let i = 0; i < world.civs.length; i++) {
      const c = world.civs[i];
      if (c.alive && c.enemyIdx > i && world.civs[c.enemyIdx] && world.civs[c.enemyIdx].alive) {
        wars.push(`${c.name} ⚔ ${world.civs[c.enemyIdx].name}`);
      }
    }
    if (!als.length && !gps.length && !wars.length) {
      el.innerHTML = L(
        'Союзов и глобальных проектов пока нет — нажмите <b>«🌐 Совет»</b> (крупная/внешняя модель) или <b>«🤝 +Проект»</b>.',
        'No alliances or global projects yet — click <b>"🌐 Council"</b> (Tier-2 AI) or <b>"🤝 +Project"</b>.'
      );
      return;
    }
    let html = '';
    if (aiHub.lastCouncil && aiHub.lastCouncil.headline) {
      html += `<div style="color:#bfefff;margin-bottom:4px;font-size:9.5px"><b>[${aiHub.lastCouncil.backend}]</b> ${tr(aiHub.lastCouncil.headline)}</div>`;
    }
    if (als.length) {
      html += als.slice(-3).map((a) => {
        const names = a.members.map((i) => world.civs[i] ? `<span style="color:${world.civs[i].color}">${tr(world.civs[i].name).split(' ')[0]}</span>` : '').filter(Boolean).join(' + ');
        return `<div style="margin-bottom:2px">🤝 <b style="color:${a.color || '#6be8ff'}">${tr(a.name)}</b>: ${names}</div>`;
      }).join('');
    }
    if (wars.length) {
      html += `<div style="color:#ff8a80;margin:2px 0">⚔ ${L('Войны', 'Wars')}: ${wars.slice(0, 2).map(tr).join(' · ')}</div>`;
    }
    if (gps.length) {
      html += gps.slice(-3).map((gp) => {
        const pct = Math.round(gp.progress);
        return `<div style="margin-top:4px">
          <div style="display:flex;justify-content:space-between;color:${gp.color}"><span>${gp.icon} <b>${tr(gp.name)}</b> (${gp.members.length} ${L('стр.', 'civs')})</span><span>${gp.completed ? L('✅ ГОТОВО', '✅ DONE') : `${pct}%`}</span></div>
          <div class="tech-track" style="margin-top:2px"><div class="tech-fill" style="width:${pct}%;background:${gp.color}"></div></div>
        </div>`;
      }).join('');
    }
    el.innerHTML = html;
  }

  // ---- DWARF FORTRESS + FAMILY + RELIGION MIND TAB ----
  function renderMindTab() {
    const el = document.getElementById('mind-inspector');
    if (!el) return;
    const s = world.selectedAgentSlot;
    const ag = world.agents;
    if (s < 0 || !ag.alive[s]) { el.style.display = 'none'; return; }

    const civ = world.getCiv(ag.civIdx[s]);
    const isRuler = civ && civ.rulerSlot === s;
    const clan = CLAN_NAMES[ag.clanIdx[s]] || 'Вольных';
    const sp = ag.spouseSlot[s];
    const spouseName = sp >= 0 && ag.alive[sp] ? `${ag.names[sp]} ♥` : 'Нет';
    const rel = ag.religionId[s] > 0 ? world.religions[ag.religionId[s] - 1] : null;
    const dis = ag.disease[s] > 0 ? DISEASES[ag.disease[s]] : null;
    const tm = TASK_META[ag.task[s]] || TASK_META[0];
    const meme = ag.memeId[s] > 0 ? world.memes.find((m) => m.id === ag.memeId[s]) : null;

    const traitHtml = TRAIT_INFO.filter((t) => (ag.traits[s] & t.bit) !== 0)
      .map((t) => `<span class="trait-pill" style="border-color:${t.color};color:${t.color}">${t.icon} ${tr(t.label)}</span>`).join('') || `<span class="trait-pill" style="color:#8e98b3">${L('Обычный гражданин', 'Ordinary Citizen')}</span>`;

    const bar = (lbl, val, col, invert) => {
      const pct = Math.round(clamp(invert ? 100 - val : val, 0, 100));
      return `<div class="need-row"><span>${lbl}: <b>${pct}%</b></span><div class="need-track"><div class="need-fill" style="width:${pct}%;background:${col}"></div></div></div>`;
    };

    el.style.display = 'block';
    el.innerHTML = `
      <div class="mind-head">
        <span class="mind-name">${isRuler ? '👑 ' : ''}${tr(ag.names[s])} ${L('из рода', 'of House')} ${tr(clan)}</span>
        <button class="mind-btn" id="btn-mind-close">✕</button>
      </div>
      <div class="civ-row">
        <span>${isRuler ? L('Правитель', 'Ruler') : tr(ROLE_NAMES[ag.role[s]] || 'Житель')} · ⏳ <b>${Math.floor(ag.age[s])}/${Math.round(ag.maxAge[s] || (civ && civ.lifeExpectancy) || 65)} ${L('лет', 'yr')}</b> (${L('Пок.', 'Gen ')}${ag.generation[s] || 1}) · <b style="color:${civ ? civ.color : '#fff'}">${civ ? tr(civ.name) : ''}</b></span>
        <span>⚔${ag.kills[s]} · XP ${ag.xp[s]} · HP ${Math.round(ag.hp[s])}/${ag.maxHp[s]}</span>
      </div>
      <div class="civ-row">
        <span>💍 ${L('Супруг(а)', 'Spouse')}: <b style="color:#ff9ec7">${tr(spouseName)}</b> · 👶 ${L('Детей', 'Kids')}: <b>${ag.childrenCount[s]}</b></span>
        <span>${rel ? `${rel.icon} ${tr(rel.name)}` : L('Без религии', 'Secular')}</span>
      </div>
      <div class="need-grid">
        ${bar(L('🍞 Сытость', '🍞 Food'), ag.hunger[s], '#ffd166', true)}
        ${bar(L('😊 Настроение', '😊 Mood'), ag.mood[s], '#7ed98b', false)}
        ${bar(L('💤 Бодрость', '💤 Rest'), ag.rest[s], '#7ac7f5', true)}
        ${bar(L('🔥 Тепло', '🔥 Warmth'), ag.warmth[s], '#ff9654', false)}
        ${bar(L('🕯 Дух/Вера', '🕯 Faith'), ag.faithNeed[s], '#ffe38a', true)}
        ${bar(L('🛡 Мораль', '🛡 Morale'), ag.morale[s], '#c48aff', false)}
      </div>
      <div class="trait-row">
        ${traitHtml}
        ${dis ? `<span class="trait-pill" style="border-color:${dis.color};color:${dis.color}">☠ ${tr(dis.name)}</span>` : ''}
        ${ag.immunityMask[s] > 0 ? `<span class="trait-pill" style="border-color:#6be8d4;color:#6be8d4">⚕ ${L('Иммунитет', 'Immune')}</span>` : ''}
        ${meme ? `<span class="trait-pill" style="border-color:${meme.color};color:${meme.color}">📣 ${meme.kind}</span>` : ''}
      </div>
      <div class="mind-thought"><b>${tm.icon} ${tr(tm.label)}:</b> <i>«${tr(ag.thoughts[s])}»</i></div>
      <div class="mind-acts">
        <button class="mind-btn" data-mact="bless">✨ ${L('Благо', 'Bless')}</button>
        <button class="mind-btn" data-mact="strange_mood">💡 Strange Mood</button>
        <button class="mind-btn" data-mact="shield">🛡 ${L('Щит', 'Shield')}</button>
        <button class="mind-btn" data-mact="immortal">♾ ${L('Бессмертие', 'Immortal')}</button>
        <button class="mind-btn" data-mact="mad">🤪 ${L('Безумие', 'Madness')}</button>
        <button class="mind-btn ${world.followSelected ? 'active' : ''}" id="btn-mind-follow">🎯 ${L('Следить', 'Follow')}</button>
      </div>
    `;

    document.getElementById('btn-mind-close').onclick = () => { world.selectedAgentSlot = -1; world.followSelected = false; syncHud(); };
    document.getElementById('btn-mind-follow').onclick = () => {
      world.followSelected = !world.followSelected;
      if (world.followSelected) setViewMode('surface', ag.x[s], ag.y[s], 4.8);
      syncHud();
    };
    el.querySelectorAll('[data-mact]').forEach((b) => { b.onclick = () => { ag.modifyAgent(s, b.getAttribute('data-mact')); syncHud(); }; });
  }

  function syncHud() {
    document.getElementById('world-year').textContent = `📅 ${L('Год', 'Year')} ${Math.floor(world.year)}`;
    document.getElementById('setting-label').textContent = `${world.pack.icon || '🌍'} ${tr(world.registry.settingName)}`;
    const sea = world.weather ? world.weather.getSeasonInfo() : { icon: '🌸', name: 'Весна', tempOffset: 0 };
    const cycCount = world.weather ? world.weather.cyclones.length : 0;
    const sampleT = viewMode === 'surface'
      ? Math.round(world.terrain.getTemperature(Math.floor(cam.x / TILE), Math.floor(cam.y / TILE), sea.tempOffset))
      : Math.round(14 + sea.tempOffset);
    const seasonEl = document.getElementById('world-season');
    if (seasonEl) {
      seasonEl.textContent = `${sea.icon} ${tr(sea.name)} · ${sampleT > 0 ? '+' : ''}${sampleT}°C · 🌀${cycCount}`;
      seasonEl.title = L('Клик — переключить сезон года (влияет на снег, урожай, отопление и флот)', 'Click to cycle season (affects snow, harvests, heating & navies)');
      seasonEl.style.cursor = 'pointer';
    }

    const s1 = aiHub.lastSystem1;
    const cfg = aiHub.config;
    const totalFams = world.civs.reduce((a, c) => a + c.families, 0);
    const trCnt = world.logistics ? world.logistics.trains.length : 0;
    const carCnt = world.logistics && world.logistics.cityCars ? world.logistics.cityCars.length : 0;
    const seaCnt = world.vehicles.filter((v) => v.domain === 'sea').length + world.ships.length;
    const subCnt = world.vehicles.filter((v) => v.domain === 'submerged').length;
    const sbCnt = world.spaceBases ? world.spaceBases.length : 0;
    const decPreview = (aiHub.recentDecisions && aiHub.recentDecisions.length) ? tr(aiHub.recentDecisions.slice(0, 1).join('')) : L('5 механик активны', '5 mechanics active');
    let tokTxt = '';
    if (aiHub.usageStats && aiHub.usageStats.stats) {
      const st = aiHub.usageStats.stats;
      const qTok = (st.director.in_tokens + st.director.out_tokens + st.council.in_tokens + st.council.out_tokens);
      const dTok = (st.decide.in_tokens + st.decide.out_tokens);
      const fmtK = (n) => n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${n}`;
      tokTxt = ` · 🪙 <b>${fmtK(qTok)}</b> / Dec <b>${fmtK(dTok)}</b>`;
    }
    const etLbl = document.getElementById('engine-title-lbl');
    if (etLbl) etLbl.textContent = `Planet Engine v8 · ${MAP_W}×${MAP_H} · WebGL2`;
    document.getElementById('engine-stats').innerHTML = `
      <span>${L('Режим', 'View')}: <b>${viewMode === 'globe' ? L('🌍 3D-Шар', '🌍 3D Globe') : `${L('🗺 Зум', '🗺 Zoom')} ×${cam.zoom.toFixed(1)}`}</b> · <b>${Math.round(fpsSmooth)} FPS</b> · <b>×${speed}</b></span>
      <span>Decision: <b>${s1.backend}</b> (${s1.latencyMs.toFixed(0)}${L('мс', 'ms')})${tokTxt}</span>
      <span>${L('Люди', 'Pop')}: <b>${world.agents.count}</b>/${CE.MAX_AGENTS} · 🚗 <b>${carCnt}</b> · 🚂 <b>${trCnt}</b></span>
      <span>🚢 <b>${seaCnt}</b> · 🚤 <b>${subCnt}</b>${sbCnt ? ` · 🛰 <b>${sbCnt}</b>` : ''} · 🧠 <b>${decPreview}</b></span>
    `;

    const assetStrip = document.getElementById('ai-assets-strip');
    if (assetStrip) {
      assetStrip.innerHTML = '';
      for (const item of world.registry.customAssetsLog.slice(0, 6)) {
        const pill = document.createElement('span');
        pill.className = 'asset-pill';
        if (item.spriteId && world.registry.sprites[item.spriteId]) {
          const src = world.registry.sprites[item.spriteId];
          const mini = document.createElement('canvas');
          mini.width = src.width * 2; mini.height = src.height * 2;
          const mctx = mini.getContext('2d');
          mctx.imageSmoothingEnabled = false;
          mctx.drawImage(src, 0, 0, mini.width, mini.height);
          pill.appendChild(mini);
        }
        const lbl = document.createElement('span');
        lbl.textContent = tr(item.name);
        pill.appendChild(lbl);
        assetStrip.appendChild(pill);
      }
    }

    const jsStrip = document.getElementById('js-mods-strip');
    if (jsStrip && world.modSandbox) {
      const mods = world.modSandbox.mods || [];
      const badges = world.modSandbox.getAllBadges();
      if (!mods.length) {
        jsStrip.innerHTML = '';
      } else {
        const badgeHtml = badges.length
          ? `<div style="display:flex;flex-wrap:wrap;gap:4px">${badges.map((b) => `<span class="asset-pill" style="border-color:${b.color};color:${b.color}"><b>${b.icon} ${b.label}:</b> ${b.text}</span>`).join('')}</div>`
          : '';
        const listHtml = mods.map((m) => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:10px;background:#0e1424;border:1px solid ${m.status === 'tripped' ? '#ff6452' : m.enabled ? 'rgba(107,232,255,0.45)' : '#2b334a'};border-radius:5px;padding:3px 6px">
            <span title="${tr(m.desc)}${m.lastError ? ` | ${L('Ошибка', 'Error')}: ` + m.lastError : ''}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
              ${m.icon} <b style="color:${m.enabled ? '#7ce8ff' : '#8a94ad'}">${tr(m.name)}</b>
              <span style="color:var(--muted)">(${m.status === 'tripped' ? L('⚠ остановлен', '⚠ tripped') : m.enabled ? `${m.lastMs.toFixed(1)}${L('мс', 'ms')}` : L('пауза', 'paused')})</span>
            </span>
            <span style="display:flex;gap:3px;flex-shrink:0">
              <button class="btn-pill" data-jsmod-toggle="${m.id}" style="padding:0 5px;font-size:9px">${m.enabled ? '⏸' : '▶'}</button>
              <button class="btn-pill" data-jsmod-del="${m.id}" style="padding:0 5px;font-size:9px;color:#ff8a7a">✕</button>
            </span>
          </div>`).join('');
        jsStrip.innerHTML = badgeHtml + listHtml;
        jsStrip.querySelectorAll('[data-jsmod-toggle]').forEach((b) => {
          b.onclick = () => { world.modSandbox.toggle(b.getAttribute('data-jsmod-toggle')); syncHud(); };
        });
        jsStrip.querySelectorAll('[data-jsmod-del]').forEach((b) => {
          b.onclick = () => { world.modSandbox.remove(b.getAttribute('data-jsmod-del')); syncHud(); };
        });
      }
    }

    renderCityInspector();
    renderDiplomacyPanel();
    renderNewsTicker();
    renderMindTab();

    const aliveCivs = world.civs.filter((c) => c.alive && c.pop > 0);
    document.getElementById('civs-title').textContent = L(
      `Империи (${aliveCivs.length}) · Города (${world.cities.length})`,
      `Empires (${aliveCivs.length}) · Cities (${world.cities.length})`
    );
    document.getElementById('religions-count').textContent = world.religions.length ? `🕯 ${world.religions.length}` : '';
    document.getElementById('artifacts-count').textContent = world.registry.artifacts.length ? `✨ ${world.registry.artifacts.length}` : '';

    const civEl = document.getElementById('civs-panel');
    let html = '';
    for (const civ of aliveCivs) {
      const gov = GOVERNMENTS[civ.government] || GOVERNMENTS.monarchy;
      const curTech = civ.currentTechId ? world.registry.techs[civ.currentTechId] : null;
      const techPct = curTech ? Math.min(100, Math.round((civ.techProgress / curTech.cost) * 100)) : 100;
      const rel = civ.religionId > 0 ? world.religions[civ.religionId - 1] : null;
      const rulerName = civ.rulerSlot >= 0 && world.agents.alive[civ.rulerSlot] ? tr(world.agents.names[civ.rulerSlot]) : '—';
      const civWonders = world.wonders.filter((w) => w.civIdx === civ.index);

      const pTags = [];
      if (civ.pressures.famine >= 35) pTags.push(`<span class="p-tag">🍞 ${L('Голод', 'Famine')} ${Math.round(civ.pressures.famine)}%</span>`);
      if (civ.pressures.plague >= 25) pTags.push(`<span class="p-tag">☠ ${L('Чума', 'Plague')} ${Math.round(civ.pressures.plague)}%</span>`);
      if (civ.pressures.unrest >= 40) pTags.push(`<span class="p-tag">🔥 ${L('Бунт', 'Unrest')} ${Math.round(civ.pressures.unrest)}%</span>`);
      if (civ.approval !== undefined) pTags.push(`<span class="p-tag ${civ.approval >= 50 ? 'ok' : ''}">📊 ${L('Одобр', 'Appr')} ${civ.approval}%</span>`);
      if (civ.lifeExpectancy) pTags.push(`<span class="p-tag ok" title="${L('Средняя продолжительность жизни (растёт с эпохой и медициной)', 'Average life expectancy (grows with era & medicine)')}">⏳ ~${civ.lifeExpectancy}${L('г', 'y')}</span>`);
      if (civWonders.length) pTags.push(`<span class="p-tag ok">${civWonders[0].icon} ${civWonders[0].stage}/5</span>`);
      if (civ.customRes) {
        const resEntries = Object.entries(civ.customRes).filter(([, v]) => v >= 1).slice(0, 3);
        for (const [rk, rv] of resEntries) {
          const rMeta = world.registry.customResources && world.registry.customResources[rk];
          pTags.push(`<span class="p-tag ok" title="${rMeta ? tr(rMeta.name) : rk}">${rMeta ? rMeta.icon : '⛏'}${Math.floor(rv)}</span>`);
        }
      }
      if (!pTags.length) pTags.push(`<span class="p-tag ok">😊 ${Math.round(civ.avgMood)}%</span>`);

      html += `
        <div class="civ-card" style="border-left:3px solid ${civ.color}" data-focus-civ="${civ.index}">
          <div class="civ-head">
            <strong style="color:${civ.color}">${civ.race.icon} ${tr(civ.name)}</strong>
            <div>${civ.enemyIdx >= 0 ? `<span class="pill pill-war">⚔ ${L('Война', 'War')}</span> ` : ''}<span class="pill">${tr(civ.eraName)}</span></div>
          </div>
          <div class="civ-row">
            <span data-inspect-ruler="${civ.rulerSlot}" style="color:#f5df9e">${gov.icon} ${tr(gov.name)} · ${rulerName}</span>
            <span>${rel ? `${rel.icon} ${tr(rel.name)}` : L('Язычество', 'Paganism')}</span>
          </div>
          <div class="civ-row">
            <span>👥${civ.pop}/${civ.popCap} ♥${civ.families} 🎭${Math.round(civ.culture || 0)}${civ.sick ? ` ☠${civ.sick}` : ''}</span>
            <span>🌲${Math.round(civ.wood)} 🪨${Math.round(civ.stone)} ⛏${Math.round(civ.iron)} 🪙${Math.round(civ.gold)}</span>
          </div>
          <div class="tech-bar">
            <span>${curTech ? `${curTech.icon} ${tr(curTech.name)}` : L('✨ Все техно!', '✨ All Techs!')}</span>
            <div class="tech-track"><div class="tech-fill" style="width:${techPct}%"></div></div>
            <span>${techPct}%</span>
          </div>
          <div class="pressure-row">${pTags.join('')}</div>
        </div>`;
    }
    civEl.innerHTML = html;

    civEl.querySelectorAll('[data-inspect-ruler]').forEach((el) => {
      el.onclick = (e) => {
        e.stopPropagation();
        const slot = Number(el.getAttribute('data-inspect-ruler'));
        if (slot >= 0 && world.agents.alive[slot]) {
          world.selectedAgentSlot = slot;
          setViewMode('surface', world.agents.x[slot], world.agents.y[slot], 4.6);
        }
      };
    });
    civEl.querySelectorAll('[data-focus-civ]').forEach((el) => {
      el.onclick = () => {
        const ci = Number(el.getAttribute('data-focus-civ'));
        const cap = world.cities.find((c) => c.civIdx === ci);
        if (cap) {
          autoCam = false; world.followSelected = false;
          world.selectedCityId = cap.id;
          setViewMode('surface', cap.tx, cap.ty, 3.8);
        }
      };
    });

    document.getElementById('chronicle-list').innerHTML = world.chronicle.slice(0, 18)
      .map((c) => `<div class="chron-item"><span class="stamp">${tr(c.stamp)}</span><span style="color:${c.color}">${tr(c.text)}</span></div>`).join('');
  }

  // ---- MODALS RENDERERS ----
  const ERA_PRESET_EN = {
    1: 'Era I · Ancient World (from scratch)',
    2: 'Era II · Antiquity (roads, taverns, Wonders)',
    3: 'Era III · Iron Age (smithies, theaters, ships)',
    4: 'Era IV · Medieval (castles, academies, towers)',
    5: 'Era V · Industrialization (Railways, trains, steam cars!)',
    6: 'Era VI · Megacities & Singularity (airships, skyscrapers)',
  };
  const PACK_DESC_EN = {
    earth_real: 'Giant 3D Earth: Eurasia, Africa, Americas, Australia, 12 historical cradles (Rome, Egypt, China, Rus, Maya, Inca...), cyclones & oceans!',
    dark_fantasy: 'Procedural fantasy world: Humans, Orcs, Elves & Dwarves, 8 great kingdoms, dragons, trolls, rune magic, mana crystals & abyss cults!',
    steampunk: 'Giant industrial planet: railways, multi-car steam trains, steam cars, airships, factories & worker revolutions from Year 1!',
    postapoc: 'Dried post-apocalyptic Earth: oases, vaults, raiders, sandstorms, epidemics & civilization rebirth!',
    dinosaurs: 'Primeval Mesozoic Earth: jungles, volcanoes, herds of Triceratops & Brachiosaurus, hunting T-Rex, Pterodactyl flocks & dawn of human tribes!',
    space_age: 'Future Earth (Era VI · 2085): orbiting 3D Space Bases, Spaceports, intercontinental ballistic missile duels with laser ABM interception & nuclear subs!',
  };

  function renderWorldPacksModal() {
    const mapHeading = document.getElementById('world-map-heading');
    if (mapHeading) {
      mapHeading.textContent = L(
        `2. Карта Планеты (${MAP_W}×${MAP_H} · ${(MAP_W * MAP_H / 1e6).toFixed(1)}М тайлов · 360° 3D-Шар):`,
        `2. Planet Map (${MAP_W}×${MAP_H} · ${(MAP_W * MAP_H / 1e6).toFixed(1)}M tiles · 360° 3D Globe):`
      );
    }
    const eraBar = document.getElementById('era-preset-bar');
    if (eraBar && START_ERA_PRESETS) {
      eraBar.innerHTML = '';
      for (const eKey of Object.keys(START_ERA_PRESETS)) {
        const ep = START_ERA_PRESETS[eKey];
        const btn = document.createElement('button');
        btn.className = 'era-chip' + (Number(eKey) === selectedStartEra ? ' active' : '');
        btn.textContent = CE.isEn && CE.isEn() ? (ERA_PRESET_EN[eKey] || ep.name) : ep.name;
        btn.onclick = () => { selectedStartEra = Number(eKey); renderWorldPacksModal(); };
        eraBar.appendChild(btn);
      }
    }

    const grid = document.getElementById('pack-grid');
    grid.innerHTML = '';
    for (const pid of Object.keys(CE.WORLD_PACKS)) {
      const pk = CE.WORLD_PACKS[pid];
      const card = document.createElement('div');
      card.className = 'pack-card' + (world.pack.id === pid ? ' active' : '');
      const desc = CE.isEn && CE.isEn() ? (PACK_DESC_EN[pid] || pk.desc) : pk.desc;
      card.innerHTML = `<h3>${pk.icon} ${tr(pk.name)}</h3><p>${desc}</p>`;
      card.onclick = () => {
        const ws = document.getElementById('world-start-speed');
        if (ws && Number(ws.value) > 0) {
          speed = Number(ws.value);
          const spSel = document.getElementById('speed-select');
          if (spSel) spSel.value = String(speed);
        }
        world.reset(Math.floor(Math.random() * 999999), pid, selectedStartEra);
        aiHub.setPaceMode(aiHub.paceMode, world);
        const autoChk = document.getElementById('chk-autochronicler');
        if (autoChk) autoChk.checked = world.rules.autonomousChronicler;
        renderer.invalidateAll();
        setViewMode('globe');
        globe.autoSpin = true;
        closeModal('modal-world');
        syncHud();
      };
      grid.appendChild(card);
    }
  }

  function populateAiModal() {
    const sel = document.getElementById('ai-provider');
    sel.innerHTML = Object.values(CE.PROVIDER_PRESETS).map((p) => `<option value="${p.id}">${p.label}</option>`).join('');
    sel.value = aiHub.config.provider;
    document.getElementById('ai-model').value = aiHub.config.model || '';
    document.getElementById('ai-key').value = aiHub.config.apiKey || '';
    document.getElementById('ai-url').value = aiHub.config.baseUrl || '';
    document.getElementById('ai-s1-mode').value = aiHub.system1Mode;
    document.getElementById('ai-use-bridge').checked = Boolean(aiHub.config.useBridge);
    const jsChk = document.getElementById('ai-js-sandbox');
    if (jsChk && world.modSandbox) jsChk.checked = Boolean(world.modSandbox.enabled);
    const cSel = document.getElementById('ai-council-mode');
    const cExt = document.getElementById('external-council-fields');
    if (cSel) {
      cSel.value = aiHub.councilMode || 'auto';
      if (cExt) cExt.style.display = cSel.value === 'external' ? 'block' : 'none';
      cSel.onchange = () => { if (cExt) cExt.style.display = cSel.value === 'external' ? 'block' : 'none'; };
      const cm = document.getElementById('ai-council-model'); if (cm) cm.value = aiHub.externalCouncilModel || '';
      const cu = document.getElementById('ai-council-url'); if (cu) cu.value = aiHub.externalCouncilUrl || '';
      const ck = document.getElementById('ai-council-key'); if (ck) ck.value = aiHub.externalCouncilKey || '';
    }

    sel.onchange = () => {
      const p = CE.PROVIDER_PRESETS[sel.value];
      if (!p) return;
      document.getElementById('ai-model').value = p.defaultModel || '';
      document.getElementById('ai-url').value = p.defaultUrl || '';
    };

    const healthEl = document.getElementById('bridge-health');
    const isLocalHost = ['localhost', '127.0.0.1', ''].includes(window.location.hostname);
    if (!isLocalHost && !aiHub.config.useBridge) {
      healthEl.innerHTML = L(
        `<b style="color:#7ce8ff">☁ Веб-режим:</b> Локальный ИИ активен · Вставьте свой API ключ или войдите через OpenRouter OAuth`,
        `<b style="color:#7ce8ff">☁ Web Mode:</b> Offline AI active · Paste your API key or sign in with OpenRouter OAuth`
      );
    } else {
      fetch(`${aiHub.bridgeUrl}/health`, { signal: AbortSignal.timeout(1500) })
        .then((r) => r.json())
        .then((d) => {
          const keys = Object.entries(d.env_keys || {}).filter(([, v]) => v).map(([k]) => k).join(', ') || L('нет в env', 'none in env');
          healthEl.innerHTML = L(
            `<b style="color:#7ed98b">● Мост world_bridge.py онлайн</b> · env-ключи: ${keys}`,
            `<b style="color:#7ed98b">● world_bridge.py online</b> · env keys: ${keys}`
          );
        })
        .catch(() => {
          healthEl.innerHTML = L(
            `<span style="color:#ffb4a6">○ Мост не запущен</span> (опционально: <code>python server/world_bridge.py</code>)`,
            `<span style="color:#ffb4a6">○ Local bridge offline</span> (optional: <code>python server/world_bridge.py</code>)`
          );
        });
    }
  }

  function renderTechModal() {
    const sciBar = document.getElementById('sciences-arch-bar');
    if (sciBar) {
      const discs = (world.discoveredSciences || []).slice(0, 8);
      const discRes = (world.discoveredResources || []).slice(0, 10);
      const relics = (world.registry.artifacts || []).slice(0, 5);
      sciBar.innerHTML = `
        <div style="color:var(--gold);font-weight:700;margin-bottom:3px">⛏ ${L('Открытые Ресурсы Планеты', 'Discovered Planetary Resources')} (${discRes.length} ${L('видов', 'types')} · ${(world.resourceNodes || []).length} ${L('месторождений', 'deposits')})</div>
        <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px">
          ${discRes.length ? discRes.map((r) => `<span class="asset-pill" style="border-color:${r.color};color:${r.color}" title="${tr(r.bonus)} (${tr(r.civName)}, ${L('г.', 'Y')}${r.year})">${r.icon} ${tr(r.name)} [${L('Эп.', 'Era ')}${r.era}]</span>`).join('') : `<span style="color:var(--muted)">${L('Геологи исследуют недра и шельф планеты...', 'Geologists are prospecting continental crust and shelves...')}</span>`}
        </div>
        <div style="color:var(--cyan);font-weight:700;margin-bottom:3px">🔬 ${L('Открытые Науки по Эпохам', 'Discovered Era Sciences')} (${(world.discoveredSciences || []).length}) · 🏺 ${L('Раскопки на карте', 'Dig Sites')}: ${(world.archSites || []).length}</div>
        <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:5px">
          ${discs.length ? discs.map((s) => `<span class="asset-pill" title="${tr(s.bonus)} (${tr(s.civName)})">${s.icon} ${tr(s.name)} [${L('Эп.', 'Era ')}${s.era}]</span>`).join('') : `<span style="color:var(--muted)">${L('Учёные скоро откроют первые научные дисциплины эпохи...', 'Scholars will soon unlock the first sciences of the era...')}</span>`}
        </div>
        ${relics.length ? `<div style="color:var(--gold);font-size:10px">🏺 ${L('Музейные находки и артефакты', 'Museum Relics & Artifacts')}: ${relics.map((r) => `<b>${tr(r.name)}</b> (${tr(r.civName)})`).join(' · ')}</div>` : ''}
      `;
    }
    const tabs = document.getElementById('tech-civ-tabs');
    const alive = world.civs.filter((c) => c.alive);
    if (!alive[selectedTechCivIdx]) selectedTechCivIdx = 0;
    const civ = alive[selectedTechCivIdx] || world.civs[0];
    tabs.innerHTML = alive.map((c, i) => `<button class="btn-pill ${i === selectedTechCivIdx ? 'active' : ''}" data-tciv="${i}" style="color:${c.color}">${tr(c.name)} (${c.unlockedTechs.size})</button>`).join('');
    tabs.querySelectorAll('[data-tciv]').forEach((b) => { b.onclick = () => { selectedTechCivIdx = Number(b.getAttribute('data-tciv')); renderTechModal(); }; });

    const grid = document.getElementById('tech-tree-grid');
    const branches = [
      { id: 'economy', title: L('🌾 Экономика и Ж/Д', '🌾 Economy & Rail') },
      { id: 'military', title: L('⚔ Война и Фортификация', '⚔ Warfare & Defense') },
      { id: 'science', title: L('🔬 Наука и Общество', '🔬 Science & Society') },
    ];
    grid.innerHTML = branches.map((br) => {
      const list = Object.values(world.registry.techs).filter((t) => t.branch === br.id).sort((a, b) => a.era - b.era);
      const cards = list.map((t) => {
        const done = civ && civ.unlockedTechs.has(t.id);
        return `<div class="tech-node ${done ? 'done' : ''} ${t.aiCreated ? 'ai' : ''}">
          <b>${t.icon} ${tr(t.name)}</b> <span style="color:var(--muted)">[${L('Эп.', 'Era ')}${t.era}${t.aiCreated ? ' · AI' : ''}]</span>
          <div style="font-size:9.5px;color:#b8c2d8;margin-top:2px">${tr(t.desc)}</div>
        </div>`;
      }).join('');
      return `<div class="tech-col"><h4>${br.title}</h4>${cards}</div>`;
    }).join('');
  }

  async function triggerDirector(promptText) {
    const status = document.getElementById('director-status');
    if (status) status.textContent = L('⏳ ИИ-Режиссёр придумывает сюжет, технологии и рисует пиксельные ассеты...', '⏳ AI Director is inventing events, technologies, JS mechanics & pixel sprites...');
    const res = await aiHub.runDirector(world, promptText, false);
    if (status && res) {
      const tag = res.live ? `Live ${res.backend} (${Math.round(res.latencyMs)} ${L('мс', 'ms')})` : `${L('Оффлайн', 'Offline')} (${Math.round(res.latencyMs)} ${L('мс', 'ms')})`;
      const pTitle = (res.plan && (res.plan.title || res.plan.name || res.plan.world_name)) || L('Событие ИИ-Режиссёра', 'AI Director Event');
      const pChron = (res.plan && (res.plan.chronicle || res.plan.desc)) || '';
      status.innerHTML = `<b style="color:#ffb3d6">${tr(pTitle)}</b> · <i>${tag}</i><br/>${tr(pChron)}`;
    }
    syncHud();
    return res;
  }

  function stepAutoCamera(dt) {
    if (!autoCam || viewMode !== 'surface') return;
    autoCamTimer -= dt;
    if (autoCamTimer <= 0) {
      autoCamTimer = 8.0;
      if (world.logistics.trains.length && Math.random() < 0.38) {
        const tr = world.logistics.trains[(Math.random() * world.logistics.trains.length) | 0];
        const pt = world.logistics.samplePathPos(tr.path, tr.pos);
        autoTarget = { x: pt.x * TILE, y: pt.y * TILE, z: 4.5 };
      } else if (world.wonders.length && Math.random() < 0.35) {
        const wn = world.wonders[(Math.random() * world.wonders.length) | 0];
        autoTarget = { x: wn.tx * TILE, y: wn.ty * TILE, z: 4.8 };
      } else if (world.cities.length) {
        const c = world.cities[(Math.random() * world.cities.length) | 0];
        autoTarget = { x: c.tx * TILE, y: c.ty * TILE, z: 3.6 };
      }
    }
    cam.x += (autoTarget.x - cam.x) * Math.min(1, dt * 1.4);
    cam.y += (autoTarget.y - cam.y) * Math.min(1, dt * 1.4);
    cam.zoom += (autoTarget.z - cam.zoom) * Math.min(1, dt * 1.1);
  }

  let lastTs = 0;
  function renderFrame(rawDt) {
    if (viewMode === 'globe') {
      const rect = canvas.getBoundingClientRect();
      const dpr = canvas.width / Math.max(1, rect.width);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      globe.render(world, rawDt, ctx, rect.width, rect.height);
    } else {
      lastView = renderer.render(ctx, canvas.width, canvas.height, world, cam, hoverTile, activePower);
    }
  }

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    const rawDt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;
    if (rawDt > 0.001) fpsSmooth = fpsSmooth * 0.9 + (1 / rawDt) * 0.1;

    if (viewMode === 'globe') {
      if (keys['KeyA'] || keys['ArrowLeft']) { globe.rotLon -= rawDt * 1.1; globe.autoSpin = false; }
      if (keys['KeyD'] || keys['ArrowRight']) { globe.rotLon += rawDt * 1.1; globe.autoSpin = false; }
      if (keys['KeyW'] || keys['ArrowUp']) { globe.rotLat = clamp(globe.rotLat + rawDt * 0.9, -1.25, 1.25); globe.autoSpin = false; }
      if (keys['KeyS'] || keys['ArrowDown']) { globe.rotLat = clamp(globe.rotLat - rawDt * 0.9, -1.25, 1.25); globe.autoSpin = false; }
    } else {
      const panSpd = (1200 / cam.zoom) * rawDt;
      if (keys['KeyW'] || keys['ArrowUp']) { cam.y -= panSpd; autoCam = false; world.followSelected = false; }
      if (keys['KeyS'] || keys['ArrowDown']) { cam.y += panSpd; autoCam = false; world.followSelected = false; }
      if (keys['KeyA'] || keys['ArrowLeft']) { cam.x -= panSpd; autoCam = false; world.followSelected = false; }
      if (keys['KeyD'] || keys['ArrowRight']) { cam.x += panSpd; autoCam = false; world.followSelected = false; }

      if (world.followSelected && world.selectedAgentSlot >= 0 && world.agents.alive[world.selectedAgentSlot]) {
        cam.x += (world.agents.x[world.selectedAgentSlot] * TILE - cam.x) * Math.min(1, rawDt * 8);
        cam.y += (world.agents.y[world.selectedAgentSlot] * TILE - cam.y) * Math.min(1, rawDt * 8);
      } else {
        stepAutoCamera(rawDt);
      }
    }

    if (!paused) {
      const steps = speed >= 4 ? 2 : 1;
      const subDt = (rawDt * speed) / steps;
      for (let i = 0; i < steps; i++) world.step(subDt);

      const pace = aiHub.getPace();
      const cloudPaused = pace.pauseCloudWhenHidden && document.hidden;

      world.decisionTimer -= rawDt;
      if (world.decisionTimer <= 0) {
        world.decisionTimer = pace.decisionEvery;
        aiHub.tickSystem1(world);
      }
      world.councilTimer -= rawDt;
      if (world.councilTimer <= 0) {
        world.councilTimer = pace.councilEvery;
        if (!cloudPaused) {
          aiHub.runGlobalCouncil(world).then(() => syncHud()).catch(() => {});
        } else {
          // Tab hidden in Eco mode -> run 0-token local diplomacy so alliances & projects still evolve!
          const localPlan = aiHub.buildOfflineCouncilPlan(world);
          if (localPlan) { world.applyGlobalCouncilPlan(localPlan); syncHud(); }
        }
      }
      // Passive Background AssetForge (quietly pre-generates next-era sprites when live AI is connected!)
      aiHub.tickAssetForge(world, rawDt);
    }

    if (world.focusPing) {
      world.focusPing.age += rawDt;
      if (world.focusPing.age >= world.focusPing.life) world.focusPing = null;
    }

    renderFrame(rawDt);

    if (ts - lastHudSync > 350) { lastHudSync = ts; syncHud(); }
    if (ts - lastBridgeSync > 4000) {
      lastBridgeSync = ts;
      aiHub.syncWithExternalBridge(world);
      aiHub.fetchUsageStats();
    }
    requestAnimationFrame(loop);
  }

  function init() {
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      keys[e.code] = true;
      if (e.code === 'Space') { e.preventDefault(); paused = !paused; document.getElementById('btn-pause').textContent = paused ? '▶' : '⏸'; }
    });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Seamless Google-Earth Scroll Zoom: 3D Globe Orbit <-> 2D Surface <-> SimCity Street Zoom (up to x8!)
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      autoCam = false;
      if (viewMode === 'globe') {
        globe.autoSpin = false;
        globe.orbitDist = clamp(globe.orbitDist * (e.deltaY < 0 ? 0.88 : 1.12), 1.45, 4.2);
        if (globe.orbitDist <= 1.56 && e.deltaY < 0) {
          const hit = screenToTile(e.clientX, e.clientY);
          const ctr = hit || globe.getCenterTile();
          setViewMode('surface', ctr.tx, ctr.ty, 2.2);
        }
      } else {
        const nextZoom = cam.zoom * (e.deltaY < 0 ? 1.2 : 0.83);
        if (nextZoom < 1.02 && e.deltaY > 0) {
          setViewMode('globe');
        } else {
          cam.zoom = clamp(nextZoom, 1.0, 80.0);
        }
      }
    }, { passive: false });

    canvas.addEventListener('dblclick', (e) => {
      const tile = screenToTile(e.clientX, e.clientY);
      if (viewMode === 'globe' && tile) {
        setViewMode('surface', tile.tx, tile.ty, 3.6);
        selectAgentOrCityAt(tile);
      } else {
        selectAgentOrCityAt(tile);
      }
    });

    let globeDownPos = null;
    canvas.addEventListener('mousedown', (e) => {
      const pt = clientToCanvas(e.clientX, e.clientY);
      if (viewMode === 'globe') {
        globeDragging = true;
        globe.autoSpin = false;
        dragLast = { x: e.clientX, y: e.clientY };
        globeDownPos = { x: e.clientX, y: e.clientY };
        return;
      }
      if (e.button === 2) { rightDown = true; autoCam = false; world.followSelected = false; dragLast = { x: e.clientX, y: e.clientY }; return; }
      if (hitMinimap(pt.cx, pt.cy)) return;
      leftDown = true;
      hoverTile = screenToTile(e.clientX, e.clientY);
      handleAction(hoverTile);
      lastPaintAt = performance.now();
    });
    canvas.addEventListener('mouseup', (e) => {
      if (viewMode === 'globe' && globeDownPos && Math.hypot(e.clientX - globeDownPos.x, e.clientY - globeDownPos.y) < 5) {
        if (['icbm', 'space_base', 'meteor', 'cyclone', 'spawn_trex'].includes(activePower)) {
          const tile = screenToTile(e.clientX, e.clientY);
          if (tile) { world.applyGodPower(activePower, tile.tx, tile.ty); syncHud(); }
        }
      }
      globeDownPos = null;
    });

    canvas.addEventListener('mousemove', (e) => {
      if (viewMode === 'globe') {
        if (globeDragging) {
          const dx = e.clientX - dragLast.x, dy = e.clientY - dragLast.y;
          dragLast = { x: e.clientX, y: e.clientY };
          globe.rotLon -= dx * 0.0055 * (globe.orbitDist / 2.6);
          globe.rotLat = clamp(globe.rotLat + dy * 0.0055 * (globe.orbitDist / 2.6), -1.25, 1.25);
        }
        return;
      }
      if (rightDown) {
        const dx = e.clientX - dragLast.x, dy = e.clientY - dragLast.y;
        dragLast = { x: e.clientX, y: e.clientY };
        cam.x -= dx / Math.max(0.15, lastView.scale);
        cam.y -= dy / Math.max(0.15, lastView.scale);
        return;
      }
      const pt = clientToCanvas(e.clientX, e.clientY);
      if (leftDown && hitMinimap(pt.cx, pt.cy)) return;
      hoverTile = screenToTile(e.clientX, e.clientY);
      if (leftDown && BRUSH_TOOLS.has(activePower) && performance.now() - lastPaintAt > 65) {
        lastPaintAt = performance.now();
        handleAction(hoverTile);
      }
    });
    window.addEventListener('mouseup', () => { leftDown = false; rightDown = false; globeDragging = false; });

    // Toolbar Tabs & Buttons
    document.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => switchTab(b.getAttribute('data-tab')));
    document.querySelectorAll('[data-power]').forEach((b) => b.onclick = () => {
      setPower(b.getAttribute('data-power'));
      if (viewMode === 'globe') setViewMode('surface');
    });
    document.querySelectorAll('[data-brush]').forEach((b) => b.onclick = () => {
      world.brushScale = Number(b.getAttribute('data-brush'));
      document.querySelectorAll('[data-brush]').forEach((x) => x.classList.toggle('active', x === b));
    });

    document.getElementById('world-season').onclick = () => {
      if (world.weather) {
        world.weather.seasonProgress = (Math.floor(world.weather.seasonProgress) + 1.2) % 4;
        syncHud();
      }
    };
    document.getElementById('btn-view-mode').onclick = () => setViewMode(viewMode === 'globe' ? 'surface' : 'globe');
    document.getElementById('btn-land-here').onclick = () => { const c = globe.getCenterTile(); setViewMode('surface', c.tx, c.ty, 3.0); };
    document.getElementById('btn-zoom-reset').onclick = () => { autoCam = false; world.followSelected = false; setViewMode('globe'); globe.orbitDist = 2.65; globe.autoSpin = true; };
    document.getElementById('btn-spawn-ship').onclick = () => {
      const civ = world.civs[0];
      if (!civ) return;
      const v = world.spawnVehicleForCiv(civ, civ.era >= 5 ? 'ironclad' : civ.era >= 4 ? 'frigate' : 'galleon', true);
      if (v) setViewMode('surface', v.x, v.y, 12.0);
      syncHud();
    };
    document.getElementById('btn-spawn-sub').onclick = () => {
      const civ = world.civs[0];
      if (!civ) return;
      const v = world.spawnVehicleForCiv(civ, civ.era >= 6 ? 'sub_nuclear' : 'sub_diesel', true);
      if (v) setViewMode('surface', v.x, v.y, 13.5);
      syncHud();
    };
    document.getElementById('btn-simcity-zoom').onclick = () => {
      const c = world.cities.find((ct) => ct.id === world.selectedCityId) || world.cities[0];
      if (c) { world.selectedCityId = c.id; setViewMode('surface', c.tx, c.ty, 30.0); }
    };
    document.getElementById('btn-save-world').onclick = () => {
      const save = world.exportSave();
      const blob = new Blob([JSON.stringify(save)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ash-faith-${save.packId}-y${Math.floor(save.year)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      world.addChronicle(`💾 Мир сохранён в файл (Год ${Math.floor(save.year)})!`, '#7ed98b');
      syncHud();
    };
    document.getElementById('btn-load-world').onclick = () => document.getElementById('file-load-world').click();
    document.getElementById('file-load-world').onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || '{}'));
          if (world.importSave(parsed)) { renderer.invalidateAll(); syncHud(); }
        } catch (err) {
          world.addChronicle(`⚠ Ошибка загрузки файла сохранения: ${err.message}`, '#ff6452');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    };
    document.getElementById('btn-auto-rail').onclick = () => {
      if (world.cities.length >= 2) {
        const cA = world.cities.find((ct) => ct.id === world.selectedCityId) || world.cities[0];
        const cB = world.cities.filter((c) => c.id !== cA.id).sort((a, b) => CE.planetDist(cA.tx, cA.ty, a.tx, a.ty) - CE.planetDist(cA.tx, cA.ty, b.tx, b.ty))[0];
        if (cB) {
          world.logistics.connectCities(world, cA, cB, ROADS.RAIL, 'iron');
          setViewMode('surface', (cA.tx + cB.tx) >> 1, (cA.ty + cB.ty) >> 1, 3.4);
        }
      }
    };

    const icbmSalvoBtn = document.getElementById('btn-icbm-salvo');
    if (icbmSalvoBtn) icbmSalvoBtn.onclick = () => {
      const caps = world.cities.filter((c) => c.isCapital);
      if (caps.length >= 2) {
        const pairs = Math.min(3, Math.floor(caps.length / 2));
        for (let k = 0; k < pairs; k++) {
          const a = caps[(k * 2) % caps.length];
          const b = caps[(k * 2 + 1) % caps.length];
          world.launchBallisticMissile(a.civIdx, a.tx, a.ty, b.tx, b.ty, 'thermonuclear');
          if (k === 0) world.launchBallisticMissile(b.civIdx, b.tx, b.ty, a.tx, a.ty, 'thermonuclear');
        }
        syncHud();
      }
    };

    document.getElementById('btn-sea-up').onclick = () => { const sl = world.terrain.adjustSeaLevel(6); world.addChronicle(`🌊 Уровень океана поднялся (${sl})!`, '#5ec2ff'); };
    document.getElementById('btn-sea-down').onclick = () => { const sl = world.terrain.adjustSeaLevel(-6); world.addChronicle(`🏜 Океан отступил (${sl})!`, '#d9b54a'); };
    document.getElementById('btn-boom').onclick = () => world.triggerPopBoom();
    document.getElementById('btn-war').onclick = () => world.triggerWorldWar();
    document.getElementById('btn-borders').onclick = (e) => { renderer.showBorders = !renderer.showBorders; world.terrain.markAllDirty(); e.currentTarget.classList.toggle('active', renderer.showBorders); };
    document.getElementById('btn-autocam').onclick = (e) => { autoCam = !autoCam; autoCamTimer = 0.2; e.currentTarget.classList.toggle('active', autoCam); if (autoCam && viewMode === 'globe') setViewMode('surface'); };
    document.getElementById('btn-pause').onclick = () => { paused = !paused; document.getElementById('btn-pause').textContent = paused ? '▶' : '⏸'; };
    const speedSel = document.getElementById('speed-select');
    const applySpeed = (val) => {
      const v = Number(val);
      if (v > 0) speed = v;
      if (speedSel) speedSel.value = String(speed);
      const ws = document.getElementById('world-start-speed');
      if (ws && Array.from(ws.options).some((o) => Number(o.value) === speed)) ws.value = String(speed);
      try { localStorage.setItem('ash_faith_v8_speed', String(speed)); } catch (_) {}
      syncHud();
    };
    if (speedSel) {
      try {
        const qp = new URLSearchParams(window.location.search || '');
        const qs = qp.get('speed');
        if (qs && Number(qs) > 0) applySpeed(qs);
        else applySpeed(0.25); // Always start slow (×0.25) on launch!
      } catch (_) {}
      speedSel.onchange = () => applySpeed(speedSel.value);
    }

    const paceSel = document.getElementById('ai-pace-select');
    if (paceSel) {
      paceSel.value = aiHub.paceMode || 'eco';
      aiHub.setPaceMode(paceSel.value, world);
      const autoChk = document.getElementById('chk-autochronicler');
      if (autoChk) autoChk.checked = world.rules.autonomousChronicler;
      paceSel.onchange = () => {
        aiHub.setPaceMode(paceSel.value, world);
        if (autoChk) autoChk.checked = world.rules.autonomousChronicler;
        const p = aiHub.getPace();
        world.addChronicle(`⏱ Режим ИИ переключён на «${p.label}» (Совет раз в ${Math.round(p.councilEvery)}с, авто-кризисы: ${p.autoCrisisDefault ? 'вкл' : 'выкл'})`, '#8fe8a8');
        syncHud();
      };
    }

    const newsCollapseBtn = document.getElementById('btn-news-collapse');
    if (newsCollapseBtn) {
      newsCollapseBtn.onclick = () => {
        const pnl = document.getElementById('news-feed-panel');
        if (!pnl) return;
        const col = pnl.classList.toggle('collapsed');
        newsCollapseBtn.textContent = col ? '▴' : '▾';
      };
    }

    const sizeSel = document.getElementById('world-size-select');
    const mapHeading = document.getElementById('world-map-heading');
    if (mapHeading) mapHeading.textContent = `2. Карта Планеты (${MAP_W}×${MAP_H} · ${(MAP_W * MAP_H / 1e6).toFixed(1)}М тайлов · 360° 3D-Шар):`;
    if (sizeSel) {
      sizeSel.value = CE.WORLD_SIZE_ID || 'giant';
      sizeSel.onchange = () => {
        const nextSize = sizeSel.value;
        try { localStorage.setItem('ash_faith_v8_world_size', nextSize); } catch (_) {}
        const u = new URL(window.location.href);
        u.searchParams.set('size', nextSize);
        window.location.href = u.toString();
      };
    }

    document.getElementById('btn-open-world').onclick = () => openModal('modal-world');
    document.getElementById('btn-open-tech').onclick = () => openModal('modal-tech');
    document.getElementById('btn-open-ai').onclick = () => openModal('modal-ai');
    document.getElementById('btn-hub-mini').onclick = () => openModal('modal-ai');
    document.querySelectorAll('[data-close-modal]').forEach((b) => b.onclick = () => closeModal(b.getAttribute('data-close-modal')));

    document.querySelectorAll('[data-genesis-preset]').forEach((b) => {
      b.onclick = () => { document.getElementById('custom-world-input').value = b.getAttribute('data-genesis-preset'); };
    });

    document.getElementById('custom-world-form').onsubmit = async (e) => {
      e.preventDefault();
      const inp = document.getElementById('custom-world-input');
      const theme = inp.value.trim();
      if (!theme) return;
      world.reset(Math.floor(Math.random() * 999999), 'earth_real', Math.max(selectedStartEra, 4));
      renderer.invalidateAll();
      closeModal('modal-world');
      inp.value = '';
      const status = document.getElementById('director-status');
      if (status) status.textContent = '🌌 WorldGenesis: ИИ создаёт народы, религии, флот, подлодки, здания и механики по твоему глобальному промпту...';
      const res = await aiHub.runWorldGenesis(world, theme);
      if (status && res) {
        status.innerHTML = `<b style="color:#7ce8ff">🌌 ${world.registry.settingName}</b> · <i>${res.live ? res.backend : 'Оффлайн'}</i><br/>${res.plan.chronicle || ''}`;
      }
      syncHud();
    };

    document.getElementById('btn-qwen-intl').onclick = () => {
      document.getElementById('ai-provider').value = 'qwen';
      document.getElementById('ai-model').value = 'qwen4-max-preview';
      document.getElementById('ai-url').value = CE.PROVIDER_PRESETS.qwen.defaultUrl;
    };
    document.getElementById('btn-qwen-cn').onclick = () => {
      document.getElementById('ai-provider').value = 'qwen';
      document.getElementById('ai-model').value = 'qwen-max';
      document.getElementById('ai-url').value = CE.PROVIDER_PRESETS.qwen.cnUrl;
    };
    document.getElementById('btn-openrouter-oauth').onclick = () => aiHub.startOpenRouterLogin();
    const puterAiBtn = document.getElementById('btn-puter-login');
    if (puterAiBtn) puterAiBtn.onclick = async () => {
      const listEl = document.getElementById('local-models-list');
      if (listEl) listEl.innerHTML = `<span style="font-size:10px;color:#7ce8ff">${L('Открываем 1-клик вход в Free GPT (Puter)...', 'Opening 1-click Free GPT sign-in (Puter)...')}</span>`;
      try {
        const res = await aiHub.startPuterLogin('gpt-4o-mini');
        populateAiModal();
        if (listEl) listEl.innerHTML = `<span style="font-size:10.5px;color:#8ef5a8">✅ ${L('Подключено!', 'Connected!')} <b>${res.username}</b> · Free <b>${res.model}</b> (0 API keys)</span>`;
        syncHud();
      } catch (err) {
        if (listEl) listEl.innerHTML = `<span style="font-size:10px;color:#ffb4a6">⚠ ${err.message}</span>`;
      }
    };
    const chatgptLocalBtn = document.getElementById('btn-chatgpt-local');
    if (chatgptLocalBtn) chatgptLocalBtn.onclick = async () => {
      const listEl = document.getElementById('local-models-list');
      if (listEl) listEl.innerHTML = `<span style="font-size:10px;color:#7ce8ff">${L('Проверяем локальную сессию ChatGPT / Codex CLI на мосте...', 'Checking local ChatGPT / Codex CLI login via bridge...')}</span>`;
      try {
        const r = await fetch(`${aiHub.bridgeUrl}/local/chatgpt-auth`, { signal: AbortSignal.timeout(2500) });
        if (!r.ok) throw new Error('Bridge unavailable');
        const d = await r.json();
        if (d.logged_in) {
          document.getElementById('ai-provider').value = 'chatgpt_codex';
          document.getElementById('ai-model').value = d.default_model || 'gpt-4o-mini';
          document.getElementById('ai-url').value = aiHub.bridgeUrl;
          document.getElementById('ai-use-bridge').checked = true;
          if (listEl) listEl.innerHTML = `<span style="font-size:10.5px;color:#8ef5a8">✅ ${L('Найден локальный вход ChatGPT / Codex! Нажмите «Сохранить и подключить».', 'Local ChatGPT / Codex session found! Click "Save & Connect".')}</span>`;
        } else {
          if (listEl) listEl.innerHTML = `<span style="font-size:10px;color:#ffd68a">${L('Локальный вход Codex не найден. Запустите в терминале <code>codex login</code> (ChatGPT Plus/Pro) или нажмите зелёную кнопку «Войти в ChatGPT / GPT (0 ключей)» выше!', 'Local Codex login not found. Run <code>codex login</code> in terminal (ChatGPT Plus/Pro), or click the green "Sign in with ChatGPT / GPT (Free · 0 Keys)" button above!')}</span>`;
        }
      } catch (_) {
        if (listEl) listEl.innerHTML = `<span style="font-size:10px;color:#ffd68a">${L('Локальный мост не запущен (GitHub Pages). Используйте зелёную кнопку <b>«Войти в ChatGPT / GPT (0 ключей)»</b> выше или запустите локально <code>python server/world_bridge.py</code>.', 'Local bridge not running (Web/GitHub Pages). Use the green <b>"Sign in with ChatGPT / GPT (Free · 0 Keys)"</b> button above, or run <code>python server/world_bridge.py</code> locally.')}</span>`;
      }
    };
    document.getElementById('btn-discover-local').onclick = async () => {
      const listEl = document.getElementById('local-models-list');
      listEl.innerHTML = '<span style="font-size:10px;color:#7ce8ff">Поиск Ollama / LM Studio...</span>';
      const models = await aiHub.discoverLocalModels();
      if (!models.length) {
        listEl.innerHTML = '<span style="font-size:10px;color:#ffb4a6">Локальные серверы Ollama (11434) или LM Studio (1234) не найдены.</span>';
        return;
      }
      listEl.innerHTML = '';
      for (const m of models) {
        const btn = document.createElement('button');
        btn.className = 'dir-chip';
        btn.textContent = `${m.provider}: ${m.model}`;
        btn.onclick = () => {
          document.getElementById('ai-provider').value = m.provider;
          document.getElementById('ai-model').value = m.model;
          document.getElementById('ai-url').value = m.url;
        };
        listEl.appendChild(btn);
      }
    };
    document.getElementById('btn-run-council').onclick = async () => {
      const el = document.getElementById('diplomacy-panel');
      if (el) el.innerHTML = '<span style="color:#7ce8ff">⏳ Совет Держав (Tier-2) обсуждает союзы, войны и совместные глобальные проекты...</span>';
      await aiHub.runGlobalCouncil(world, null, true);
      syncHud();
    };
    document.getElementById('btn-start-gp').onclick = () => {
      const keys = Object.keys(CE.GLOBAL_PROJECT_CATALOG || {});
      const pick = keys[world.globalProjects.length % Math.max(1, keys.length)] || 'transcontinental_rail';
      world.startGlobalProject(pick);
      syncHud();
    };

    document.getElementById('btn-save-ai').onclick = () => {
      const nextS1 = document.getElementById('ai-s1-mode').value;
      const cSel = document.getElementById('ai-council-mode');
      const nextCouncil = cSel ? cSel.value : 'auto';
      aiHub.saveConfig({
        provider: document.getElementById('ai-provider').value,
        model: document.getElementById('ai-model').value.trim(),
        apiKey: document.getElementById('ai-key').value.trim(),
        baseUrl: document.getElementById('ai-url').value.trim(),
        useBridge: document.getElementById('ai-use-bridge').checked,
        system1Mode: nextS1,
        councilMode: nextCouncil,
      });
      aiHub.system1Mode = nextS1;
      const jsChk = document.getElementById('ai-js-sandbox');
      if (jsChk && world.modSandbox) world.modSandbox.enabled = jsChk.checked;
      if (cSel) {
        aiHub.councilMode = nextCouncil;
        aiHub.externalCouncilModel = (document.getElementById('ai-council-model').value || '').trim();
        aiHub.externalCouncilUrl = (document.getElementById('ai-council-url').value || '').trim();
        aiHub.externalCouncilKey = (document.getElementById('ai-council-key').value || '').trim();
      }
      closeModal('modal-ai');
      syncHud();
    };

    document.querySelectorAll('[data-meme]').forEach((b) => {
      b.onclick = () => world.injectMeme(b.getAttribute('data-meme'), b.getAttribute('data-meme-kind'), 0);
    });
    document.getElementById('miro-form').onsubmit = (e) => {
      e.preventDefault();
      const inp = document.getElementById('miro-input');
      if (inp.value.trim()) { world.injectMeme(inp.value.trim()); inp.value = ''; }
    };
    document.getElementById('director-form').onsubmit = (e) => {
      e.preventDefault();
      const inp = document.getElementById('director-input');
      if (inp.value.trim()) { const t = inp.value.trim(); inp.value = ''; triggerDirector(t); }
    };
    document.querySelectorAll('[data-director]').forEach((b) => b.onclick = () => triggerDirector(b.getAttribute('data-director')));
    document.getElementById('chk-autochronicler').onchange = (e) => { world.rules.autonomousChronicler = e.target.checked; };

    // Automation, Testing & 3D Showcase Capture API
    CE.capture = {
      pause: () => { paused = true; },
      setViewMode,
      setGlobeRot: (lon, lat, dist, sunAng) => {
        globe.autoSpin = false;
        globe.rotLon = lon;
        globe.rotLat = lat;
        if (dist !== undefined) globe.orbitDist = dist;
        if (sunAng !== undefined) globe.sunAngle = sunAng;
      },
      setCam: (x, y, z) => { autoCam = false; world.followSelected = false; cam.x = x; cam.y = y; cam.zoom = z; },
      inspectCity: (id) => { world.selectedCityId = id; syncHud(); },
      startWonder: (civIdx, cityId, wId) => { const w = world.startWonder(civIdx, cityId, wId); syncHud(); return w; },
      buildRail: (cA, cB) => world.logistics.connectCities(world, world.cities[cA], world.cities[cB], ROADS.RAIL, 'iron'),
      spawnCyclone: (tx, ty, cat) => world.weather.spawnCycloneAt(tx, ty, cat || 4),
      resetWorld: (seed, packId, era) => { world.reset(seed, packId, era); renderer.invalidateAll(); syncHud(); },
      switchTab,
      openModal,
      closeModal,
      step: (dt) => { world.step(dt); renderFrame(dt); syncHud(); },
      render: () => { renderFrame(0.016); syncHud(); },
      power: (p, tx, ty) => { setPower(p); world.applyGodPower(p, tx, ty); },
      director: (promptText) => triggerDirector(promptText),
      genesis: (globalPrompt) => aiHub.runWorldGenesis(world, globalPrompt),
      council: (agenda) => aiHub.runGlobalCouncil(world, agenda),
      setSeason: (idx) => { if (world.weather) { world.weather.seasonProgress = idx; syncHud(); } },
      spawnVehicle: (civIdx, kind) => world.spawnVehicleForCiv(world.civs[civIdx || 0], kind, true),
      launchMissile: (fromCivIdx, fTx, fTy, tTx, tTy) => world.launchBallisticMissile(fromCivIdx, fTx, fTy, tTx, tTy, 'thermonuclear'),
      launchSpaceBase: (civIdx, tx, ty) => world.launchSpaceBase(civIdx, tx, ty),
      setProvider: (patch, s1Mode) => { aiHub.saveConfig(patch); if (s1Mode) aiHub.system1Mode = s1Mode; syncHud(); },
      installJsMod: (spec) => { const r = world.modSandbox ? world.modSandbox.install(spec) : null; syncHud(); return r; },
      tickS1: () => aiHub.tickSystem1(world),
      selectRuler: (civIndex) => {
        const civ = world.getCiv(civIndex || 0);
        if (civ && civ.rulerSlot >= 0) { world.selectedAgentSlot = civ.rulerSlot; syncHud(); return civ.rulerSlot; }
        return -1;
      },
      world,
      renderer,
      globe,
      aiHub,
    };

    // ---- FIRST-LAUNCH WELCOME & QUICK-SETUP MODAL (Language + Planet + AI & Decision Models) ----
    let wlcPackId = world.pack ? world.pack.id : 'earth_real';
    let wlcAiMode = aiHub.config.provider === 'offline' ? 'offline' : (aiHub.config.useBridge ? 'local' : 'cloud');
    const wlcCardsShort = {
      earth_real:   { ru: '12 держав · 6 континентов', en: '12 empires · 6 continents' },
      dinosaurs:    { ru: 'T-Rex, Трицератопсы, Племена', en: 'T-Rex, Triceratops & Tribes' },
      dark_fantasy: { ru: 'Драконы, Эльфы, Орки, Магия', en: 'Dragons, Elves, Orcs & Magic' },
      space_age:    { ru: '3D Космобазы, МБР и ПРО', en: '3D Space Bases, ICBMs & ABM' },
      steampunk:    { ru: 'Ж/Д, Поезда и Дирижабли', en: 'Railways, Trains & Airships' },
      postapoc:     { ru: 'Бункеры, Оазисы и Рейдеры', en: 'Vaults, Oases & Raiders' },
    };

    function renderWelcomeModal() {
      const en = CE.isEn && CE.isEn();
      const bEn = document.getElementById('wlc-lang-en');
      const bRu = document.getElementById('wlc-lang-ru');
      if (bEn) bEn.classList.toggle('active', en);
      if (bRu) bRu.classList.toggle('active', !en);

      const grid = document.getElementById('wlc-world-grid');
      if (grid) {
        grid.innerHTML = '';
        for (const pid of Object.keys(CE.WORLD_PACKS)) {
          const pk = CE.WORLD_PACKS[pid];
          const card = document.createElement('div');
          card.className = 'w-card' + (wlcPackId === pid ? ' active' : '');
          const sub = wlcCardsShort[pid] ? (en ? wlcCardsShort[pid].en : wlcCardsShort[pid].ru) : '';
          card.innerHTML = `<b>${pk.icon} ${tr(pk.name)}</b><span>${sub}</span>`;
          card.onclick = () => {
            wlcPackId = pid;
            const eraSel = document.getElementById('wlc-era-select');
            if (eraSel) eraSel.value = String(pk.defaultStartEra || 1);
            renderWelcomeModal();
          };
          grid.appendChild(card);
        }
      }

      document.querySelectorAll('[data-wlc-ai]').forEach((el) => {
        el.classList.toggle('active', el.getAttribute('data-wlc-ai') === wlcAiMode);
      });
      const cloudBox = document.getElementById('wlc-cloud-box');
      const localBox = document.getElementById('wlc-local-box');
      if (cloudBox) cloudBox.classList.toggle('show', wlcAiMode === 'cloud');
      if (localBox) localBox.classList.toggle('show', wlcAiMode === 'local');

      const provSel = document.getElementById('wlc-cloud-provider');
      const keyInp = document.getElementById('wlc-api-key');
      const decSel = document.getElementById('wlc-decision-mode');
      if (provSel && ['puter', 'openrouter', 'gemini', 'openai', 'custom'].includes(aiHub.config.provider)) {
        provSel.value = aiHub.config.provider;
      }
      if (keyInp && aiHub.config.apiKey && !keyInp.value) keyInp.value = aiHub.config.apiKey;
      if (decSel && aiHub.system1Mode) decSel.value = aiHub.system1Mode;
      const stEl = document.getElementById('wlc-cloud-status');
      if (stEl) {
        if (aiHub.config.provider === 'puter') {
          stEl.textContent = en ? '✅ Connected: Free Browser GPT (gpt-4o-mini · 0 API keys)' : '✅ Подключено: Free Browser GPT (gpt-4o-mini · 0 ключей)';
        } else if (aiHub.config.provider === 'openrouter' && aiHub.config.apiKey) {
          stEl.textContent = en ? '✅ Connected: OpenRouter OAuth ready!' : '✅ Подключено: OpenRouter OAuth готов!';
        }
      }
    }

    const bWlcEn = document.getElementById('wlc-lang-en');
    const bWlcRu = document.getElementById('wlc-lang-ru');
    if (bWlcEn) bWlcEn.onclick = () => { CE.setLang('en'); renderWelcomeModal(); };
    if (bWlcRu) bWlcRu.onclick = () => { CE.setLang('ru'); renderWelcomeModal(); };
    document.querySelectorAll('[data-wlc-ai]').forEach((el) => {
      el.onclick = () => { wlcAiMode = el.getAttribute('data-wlc-ai'); renderWelcomeModal(); };
    });
    const wlcPuterBtn = document.getElementById('wlc-btn-puter-login');
    if (wlcPuterBtn) wlcPuterBtn.onclick = async () => {
      const stEl = document.getElementById('wlc-cloud-status');
      const en = CE.isEn && CE.isEn();
      if (stEl) stEl.textContent = en ? '⏳ Opening 1-click Free GPT sign-in...' : '⏳ Открываем 1-клик вход в Free GPT...';
      try {
        const res = await aiHub.startPuterLogin('gpt-4o-mini');
        const provSel = document.getElementById('wlc-cloud-provider');
        if (provSel) provSel.value = 'puter';
        if (stEl) stEl.textContent = en
          ? `✅ Signed in as ${res.username} — Free GPT-4o-mini ready! Click "Launch Planet"!`
          : `✅ Вход выполнен (${res.username}) — Free GPT-4o-mini готов! Жмите «Запустить Планету»!`;
        syncHud();
      } catch (err) {
        if (stEl) stEl.textContent = `⚠ ${err.message}`;
      }
    };
    const wlcOrBtn = document.getElementById('wlc-btn-or-oauth');
    if (wlcOrBtn) wlcOrBtn.onclick = () => {
      try { localStorage.setItem('ash_faith_v8_welcomed', '1'); } catch (_) {}
      aiHub.startOpenRouterLogin();
    };
    const wlcFullAi = document.getElementById('wlc-open-full-ai');
    if (wlcFullAi) wlcFullAi.onclick = () => {
      closeModal('modal-welcome');
      openModal('modal-ai');
    };
    const wlcOpenBrand = document.getElementById('btn-open-welcome');
    if (wlcOpenBrand) wlcOpenBrand.onclick = () => {
      renderWelcomeModal();
      openModal('modal-welcome');
    };
    const wlcStartBtn = document.getElementById('wlc-start-btn');
    if (wlcStartBtn) wlcStartBtn.onclick = () => {
      // 1. Apply chosen AI & Decision Model configuration
      if (wlcAiMode === 'offline') {
        aiHub.saveConfig({ provider: 'offline', useBridge: false, system1Mode: 'local', councilMode: 'local' });
        aiHub.system1Mode = 'local';
        aiHub.councilMode = 'local';
      } else if (wlcAiMode === 'cloud') {
        const prov = (document.getElementById('wlc-cloud-provider') || {}).value || 'puter';
        const key = ((document.getElementById('wlc-api-key') || {}).value || '').trim();
        const dec = (document.getElementById('wlc-decision-mode') || {}).value || 'hybrid';
        const preset = CE.PROVIDER_PRESETS[prov] || CE.PROVIDER_PRESETS.puter;
        const model = prov === 'gemini' ? 'gemini-2.5-flash' : preset.defaultModel;
        const hasAuth = prov === 'puter' || Boolean(key);
        if (prov === 'puter' && window.puter && window.puter.auth && !window.puter.auth.isSignedIn()) {
          aiHub.startPuterLogin('gpt-4o-mini').catch(() => {});
        }
        aiHub.saveConfig({
          provider: hasAuth ? prov : 'offline',
          model,
          baseUrl: preset.defaultUrl || '',
          apiKey: prov === 'puter' ? '' : key,
          useBridge: false,
          system1Mode: hasAuth ? dec : 'local',
          councilMode: hasAuth ? 'auto' : 'local',
        });
        aiHub.system1Mode = hasAuth ? dec : 'local';
        aiHub.councilMode = hasAuth ? 'auto' : 'local';
      } else {
        aiHub.saveConfig({ useBridge: true });
      }

      // 2. Apply chosen Speed, World Pack & Starting Era
      const spVal = Number((document.getElementById('wlc-speed-select') || {}).value || 1);
      if (spVal > 0) applySpeed(spVal);
      const nextEra = Number((document.getElementById('wlc-era-select') || {}).value || 1);
      selectedStartEra = nextEra;
      if (wlcPackId !== world.pack.id || nextEra !== world.startEra) {
        world.reset(Math.floor(Math.random() * 999999), wlcPackId, nextEra);
        aiHub.setPaceMode(aiHub.paceMode, world);
        renderer.invalidateAll();
        setViewMode('globe');
        globe.autoSpin = true;
      }
      try { localStorage.setItem('ash_faith_v8_welcomed', '1'); } catch (_) {}
      closeModal('modal-welcome');
      syncHud();
    };

    // Bilingual EN / RU switcher (instant live switching with zero world reset!)
    if (CE.applyDomI18n) CE.applyDomI18n();
    const langBtn = document.getElementById('btn-lang-toggle');
    if (langBtn && CE.setLang) {
      langBtn.onclick = () => CE.setLang();
    }
    CE._onLangChange = () => {
      lastNewsHeadId = -1;
      const vBtn = document.getElementById('btn-view-mode');
      if (vBtn) vBtn.textContent = viewMode === 'surface' ? L('🗺 Карта → 3D', '🗺 Map → 3D') : L('🌍 3D Шар', '🌍 3D Globe');
      if (document.getElementById('modal-welcome').classList.contains('open')) renderWelcomeModal();
      if (document.getElementById('modal-world').classList.contains('open')) renderWorldPacksModal();
      if (document.getElementById('modal-tech').classList.contains('open')) renderTechModal();
      if (document.getElementById('modal-ai').classList.contains('open')) populateAiModal();
      syncHud();
    };

    // Show Welcome & Language/AI Quick-Setup automatically on first visit!
    try {
      const qp = new URLSearchParams(window.location.search || '');
      const alreadyWelcomed = localStorage.getItem('ash_faith_v8_welcomed') === '1';
      if (!alreadyWelcomed && !qp.get('nowelcome') && !qp.get('code') && !qp.get('provider')) {
        renderWelcomeModal();
        openModal('modal-welcome');
      }
    } catch (_) {}

    syncHud();
    requestAnimationFrame(loop);
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
