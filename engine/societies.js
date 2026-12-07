// ASH & FAITH: CIVILIZATION ENGINE v6 — Civilizations, Cities, Tech Tree, Pressures, MiroFish & Diplomacy
// Manages multi-city empires, real resource warehouses, 24+ tech progression (infinite eras!),
// Pressure Accumulators (triggering System-1 -> System-2 autonomous historical crises), and MiroFish Memes.
(function (global) {
  'use strict';

  const CE = (global.CivEngine = global.CivEngine || {});
  const {
    MAP_W, MAP_H, DEPOSITS, GOVERNMENTS, ROLES, TASKS, TRAIT_BITS, ROADS,
    WONDER_CATALOG, WONDER_STAGES, START_ERA_PRESETS,
    clamp, wrapX, wrapDX, planetDist,
  } = CE;

  const EXTRA_COLORS = [
    { color: '#45e6b8', cloak: '#1b6e56' },
    { color: '#ff9ec7', cloak: '#8c355b' },
    { color: '#9ec4ff', cloak: '#35548c' },
    { color: '#d9e65a', cloak: '#6d7522' },
    { color: '#ffad70', cloak: '#8f4d20' },
    { color: '#6be8ff', cloak: '#1d6b80' },
  ];

  const REBEL_PREFIX = ['Вольная Республика', 'Народная Коммуна', 'Новая Держава', 'Лига Свободных', 'Совет Граждан', 'Федерация'];

  const GLOBAL_PROJECT_CATALOG = {
    transcontinental_rail: { id: 'transcontinental_rail', name: 'Трансконтинентальная Магистраль', icon: '🚂', cost: 420, bonus: 'единая ж/д сеть участников, доход поездов ×1.6', color: '#ffd654' },
    world_vaccines:        { id: 'world_vaccines',        name: 'Всемирный Штаб Вакцинации',       icon: '⚕',  cost: 360, bonus: 'останавливает эпидемии, массовый иммунитет', color: '#6be8d4' },
    ocean_alliance_fleet:  { id: 'ocean_alliance_fleet',  name: 'Единый Океанский Флот',           icon: '🚤', cost: 460, bonus: 'совместная армада броненосцев и подлодок', color: '#5ec2ff' },
    climate_shield:        { id: 'climate_shield',        name: 'Планетарный Климатический Щит',   icon: '🌍', cost: 520, bonus: 'ослабляет ураганы до Кат.1, защита урожая', color: '#7ed98b' },
    orbital_station:       { id: 'orbital_station',       name: 'Международная Орбитальная Станция', icon: '🛰', cost: 580, bonus: 'орбитальные спутники + наука участников ×1.8', color: '#c49eff' },
  };

  // Era-Evolving Scientific Disciplines & Discoveries (freely extensible by AI Director & WorldGenesis!)
  const ERA_SCIENCES_POOL = {
    1: [
      { id: 'sci_astronomy_1', name: 'Звёздная Астрономия', icon: '🌟', bonus: 'наука +15%, навигация' },
      { id: 'sci_herbs_1',     name: 'Древнее Травничество', icon: '🌿', bonus: 'здоровье и рост семей' },
      { id: 'sci_stone_art',   name: 'Наскальная Летопись', icon: '🪨', bonus: 'культура +20%' },
    ],
    2: [
      { id: 'sci_geometry',    name: 'Геометрия и Землемерие', icon: '📐', bonus: 'стройка и Чудеса +15%' },
      { id: 'sci_history',     name: 'Историография', icon: '📜', bonus: 'культура и лояльность' },
      { id: 'sci_hydraulics',  name: 'Ирригация и Гидравлика', icon: '💧', bonus: 'урожай ферм +20%' },
    ],
    3: [
      { id: 'sci_cartography', name: 'Картография Морей', icon: '🧭', bonus: 'торговля флота +20%' },
      { id: 'sci_anatomy',     name: 'Анатомия и Хирургия', icon: '⚕', bonus: 'смертность от болезней -20%' },
      { id: 'sci_rhetoric',    name: 'Политология и Право', icon: '⚖', bonus: 'одобрение власти +10%' },
    ],
    4: [
      { id: 'sci_optics',      name: 'Оптика и Телескопы', icon: '🔭', bonus: 'наука +25%, обзор флота' },
      { id: 'sci_chemistry',   name: 'Химия и Металлургия', icon: '⚗', bonus: 'выплавка железа и пушки +20%' },
      { id: 'sci_antiquities', name: 'Антиквариат и Музеи', icon: '🏺', bonus: 'археология +30%, культура' },
    ],
    5: [
      { id: 'sci_archaeology',  name: 'Научная Археология', icon: '🏺', bonus: 'раскопки руин и артефактов ×2' },
      { id: 'sci_paleontology', name: 'Палеонтология', icon: '🦴', bonus: 'раскопки окаменелостей → наука +40' },
      { id: 'sci_geology',      name: 'Геология и Нефтепоиск', icon: '⛏', bonus: 'добыча угля, руды и нефти +25%' },
      { id: 'sci_oceanography', name: 'Океанография и Батискафы', icon: '🌊', bonus: 'подводная археология и подлодки' },
      { id: 'sci_electricity',  name: 'Электродинамика', icon: '⚡', bonus: 'фабрики, ж/д и наука +30%' },
    ],
    6: [
      { id: 'sci_genetics',     name: 'Генетика и Биотех', icon: '🧬', bonus: 'иммунитет и долголетие граждан' },
      { id: 'sci_quantum',      name: 'Квантовая Физика', icon: '⚛', bonus: 'наука ×1.5, орбитальные проекты' },
      { id: 'sci_climatology',  name: 'Планетарная Климатология', icon: '🌦', bonus: 'экология +20%, прогноз ураганов' },
      { id: 'sci_ai_cyber',     name: 'Кибернетика и ИИ', icon: '🤖', bonus: 'трафик без пробок, производство +35%' },
      { id: 'sci_xenoarch',     name: 'Глубокая Палеоархеология', icon: '🛰', bonus: 'спутниковый поиск руин по всей планете' },
    ],
  };

  const ARCH_SITE_TYPES = [
    { kind: 'megalith',  name: 'Древний Мегалит',       icon: '🪨', onWater: false, relic: 'Каменный Звёздный Календарь' },
    { kind: 'ruins',     name: 'Забытый Античный Город',icon: '🏺', onWater: false, relic: 'Золотые Таблички Древних' },
    { kind: 'fossil',    name: 'Кладбище Ископаемых',   icon: '🦴', onWater: false, relic: 'Скелет Древнего Левиафана' },
    { kind: 'tomb',      name: 'Царский Курган',        icon: '👑', onWater: false, relic: 'Корона Забытой Династии' },
    { kind: 'shipwreck', name: 'Затонувший Галеон',     icon: '⚓', onWater: true,  relic: 'Сундук Морских Карт и Золота' },
    { kind: 'sunken',    name: 'Затонувшие Руины',      icon: '🔱', onWater: true,  relic: 'Античный Механизм со дна моря' },
  ];

  // Organic Era-Evolving Geological Resource Discoveries (prospectors discover new strategic deposits as eras advance!)
  const ERA_RESOURCES_POOL = {
    1: [
      { id: 'salt',      name: 'Каменная Соль',  icon: '🧂', color: '#e6eef8', bonus: 'еда +15%, жизнь +2г', effect: 'food' },
      { id: 'clay',      name: 'Глина и Каолин', icon: '🏺', color: '#d48a5c', bonus: 'стройка и культура +15%', effect: 'culture' },
    ],
    2: [
      { id: 'copper',    name: 'Медь и Олово',   icon: '🟠', color: '#e38c42', bonus: 'кузницы и броня +15%', effect: 'iron' },
      { id: 'marble',    name: 'Белый Мрамор',   icon: '🏛', color: '#f0f4fa', bonus: 'Чудеса Света и престиж +20%', effect: 'culture' },
    ],
    3: [
      { id: 'spices',    name: 'Пряности',       icon: '🌶', color: '#ff6e54', bonus: 'торговля +25%, жизнь +2г', effect: 'gold' },
      { id: 'silver',    name: 'Серебро',        icon: '🥈', color: '#cfd9e8', bonus: 'казна и монетный двор +25%', effect: 'gold' },
    ],
    4: [
      { id: 'silk',      name: 'Шёлк',           icon: '🧵', color: '#e6a8ff', bonus: 'торговля +30%, культура +20%', effect: 'gold' },
      { id: 'saltpeter', name: 'Селитра',        icon: '💥', color: '#ffd166', bonus: 'артиллерия и порох +25%', effect: 'iron' },
    ],
    5: [
      { id: 'oil',       name: 'Нефть',          icon: '🛢', color: '#46546b', bonus: 'флот, авто и фабрики +30%', effect: 'gold', canBeOffshore: true },
      { id: 'rubber',    name: 'Каучук',         icon: '🌳', color: '#58b878', bonus: 'промышленность и транспорт +20%', effect: 'gold' },
      { id: 'aluminum',  name: 'Бокситы (Алюминий)', icon: '⚙', color: '#9ab4cf', bonus: 'авиация и дирижабли +25%', effect: 'science' },
    ],
    6: [
      { id: 'uranium',   name: 'Уран',           icon: '☢', color: '#7eff6b', bonus: 'энергетика, наука +35%, атомный флот', effect: 'science' },
      { id: 'lithium',   name: 'Литий',          icon: '🔋', color: '#5ee8ff', bonus: 'чистая энергия, мегаполисы +25%', effect: 'science' },
      { id: 'titanium',  name: 'Титан и Редкоземы', icon: '💎', color: '#b4a8ff', bonus: 'космос, мехи и орбита +30%', effect: 'science' },
      { id: 'helium3',   name: 'Гелий-3',        icon: '⚡', color: '#ffe88a', bonus: 'термояд и наука +40%', effect: 'science' },
    ],
  };

  class CivilizationWorld {
    constructor(seed, packId, startEra) {
      this.registry = new CE.WorldRegistry();
      this.terrain = new CE.TerrainEngine();
      this.weather = new CE.WeatherEngine();
      this.oceans = new CE.OceanEngine();
      this.logistics = new CE.LogisticsEngine();
      this.agents = new CE.AgentEngine(this);
      this.modSandbox = CE.ModSandbox ? new CE.ModSandbox(this) : null;
      this.brushScale = 1.0;
      this.reset(seed || 42019, packId || 'earth_real', startEra);
    }

    reset(seed, packId, startEra) {
      const pack = CE.WORLD_PACKS[packId] || CE.WORLD_PACKS.earth_real || CE.WORLD_PACKS.civ_history;
      this.pack = pack;
      this.globalPrompt = (pack && pack.desc) || 'Живая планета Земля с эволюцией цивилизаций от древности до будущего';
      this.startEra = clamp(Number(startEra || pack.defaultStartEra || 1), 1, 6);
      this.eraPreset = (START_ERA_PRESETS && START_ERA_PRESETS[this.startEra]) || { era: 1, name: 'Эпоха I', techs: [], extraBuildings: [] };
      this.seed = seed || Math.floor(Math.random() * 999999);
      this.time = 10.0;
      this.year = this.startEra === 1 ? 1 : this.startEra === 2 ? 1200 : this.startEra === 3 ? 2500 : this.startEra === 4 ? 1350 : this.startEra === 5 ? 1865 : 2085;
      this.camShake = 0;
      this.flashAlpha = 0;

      // Dynamic World Rules (live-mutated by System-2 AI Director / Qwen / Gemini!)
      this.rules = {
        gatherMul: 1.0,
        scienceMul: 1.0,
        monsterWaveInterval: 0,
        monsterWaveKind: 'undead',
        monsterWaveCd: 0,
        madnessDrift: 0,
        climateDrift: null,
        activeLawLabel: null,
        autonomousChronicler: true,
      };

      this.registry.reset(pack);
      this.terrain.generate(this.seed, pack);
      this.weather.reset(this.terrain);
      this.oceans.reset(this.terrain);
      this.logistics.reset();
      this.agents.reset();
      if (this.modSandbox) this.modSandbox.reset();

      this.civs = [];
      this.cities = [];
      this.buildings = [];
      this.wonders = [];   // 5-Stage Zeus/Poseidon Wonders of the World!
      this.alliances = []; // Named military & economic coalitions!
      this.treaties = [];  // Trade unions, defense pacts, sanctions!
      this.globalProjects = []; // Multinational Joint Global Megaprojects!
      this.archSites = []; // Land & Underwater Archaeology Dig Sites!
      this.resourceNodes = []; // Live geological resource deposits discovered across eras!
      this.discoveredResources = []; // Global discovery log of strategic resources!
      this.discoveredSciences = []; // Global registry of era-evolving sciences discovered across civs!
      this.archTimer = 5.0;
      this.scienceDiscoveryTimer = 6.5;
      this.resourceDiscoveryTimer = 9.0;
      this.relations = Object.create(null); // "min_max" -> -100..+100
      this.councilHistory = []; // Diplomatic statements & Tier-2 Global Council rulings!
      this.vehicles = [];  // Land carts, steam cars, armored cars, airships, mechs, AI-drawn vehicles!
      this.ships = [];
      this.creatures = [];
      this.projectiles = [];
      this.missiles = [];       // Intercontinental Ballistic Missiles (3D Globe arcs & 2D trajectories!)
      this.spaceBases = [];     // Orbiting Space Bases with Science & Orbital ABM Laser Defense!
      this.laserIntercepts = []; // Active orbital laser intercept beams (rendered on 3D Globe & 2D!)
      this.icbmAutoTimer = 14.0;
      this.particles = []; // Steam train plumes & factory smoke!
      this.fires = [];
      this.fx = [];
      this.memes = [];
      this.religions = [];
      this.chronicle = [];
      this.newsFeed = [];  // Vertical clickable live world news feed with exact map coordinates!
      this.focusPing = null; // Animated map beacon when user clicks a Вестник headline!
      this.politicsTimer = 6.0;
      this.recentSignals = [];
      this.directorHistory = [];
      this.nextId = 1;
      this.selectedAgentSlot = -1;
      this.selectedCityId = -1;
      this.followSelected = false;

      this.macroCrisisCd = 18;
      this.pendingCrisis = null;
      this.decisionTimer = 1.2;
      this.decisionInterval = 5.0;
      this.councilTimer = 12.0; // Tier-2 Global Geopolitics & Joint Projects Council timer!

      // Setup starting civilizations from selected World Pack (12 on Earth, 6-8 on Procedural Planets!)
      const starts = pack.startingCivs || [];
      for (let i = 0; i < starts.length; i++) {
        this.createCiv(starts[i]);
      }

      // Apply Starting Era Preset (extra buildings, early roads/railways, iconic Wonders!)
      this._applyStartEraSetup();

      // Bake initial Planet Globe Texture with all empire borders & roads!
      this.terrain.bakeAllPlanetRgba(this.civs);

      this.seedWildlife();
      this.seedArchaeologySites();
      this.addChronicle(`🌍 Сотворена планета «${pack.name}» (${MAP_W}×${MAP_H}, 3D-Шар, ${this.eraPreset.name}, реки, циклоны, океаны, мегаполисы и Чудеса Света)!`, '#f5cf6e');
    }

    logEvent(text, kind) {
      const col = kind === 'disaster' ? '#ff7043' : kind === 'tech' ? '#7ce8ff' : kind === 'good' ? '#7ed98b' : '#ffe38a';
      this.addChronicle(text, col);
    }

    spawnFx(x, y, color) {
      this.fx.push({ kind: 'shock', x: wrapX(x), y: clamp(y, 2, MAP_H - 3), age: 0, life: 0.7, color: color || '#ffe38a' });
    }

    placeBuilding(civIdx, cityId, kind, tx, ty) {
      return this.addBuilding(civIdx, cityId, kind, tx, ty, 1);
    }

    _applyStartEraSetup() {
      const preset = this.eraPreset;
      if (!preset) return;
      const extras = preset.extraBuildings || [];
      for (let i = 0; i < this.cities.length; i++) {
        const city = this.cities[i];
        const civ = this.getCiv(city.civIdx);
        if (!civ) continue;
        // Pre-build sprawling SimCity megacity districts scaled to the chosen Start Era (I..VI)!
        for (let e = 0; e < extras.length; e++) {
          const kind = extras[e];
          const spot = this.findSimCitySpot(city, kind);
          if (spot) this.addBuilding(civ.index, city.id, kind, spot.tx, spot.ty, 1);
        }
        if (this.startEra >= 5) {
          // Huge Industrial / Modern Megacities right from Year 1 of Era V/VI!
          const megaBlocks = this.startEra >= 6
            ? ['house', 'house', 'house', 'house', 'house', 'house', 'house', 'house', 'house', 'house', 'factory', 'factory', 'theater', 'academy', 'market', 'infirmary', 'tavern', 'station']
            : ['house', 'house', 'house', 'house', 'house', 'house', 'factory', 'theater', 'academy', 'market', 'station'];
          for (let m = 0; m < megaBlocks.length; m++) {
            const spot = this.findSimCitySpot(city, megaBlocks[m]);
            if (spot) this.addBuilding(civ.index, city.id, megaBlocks[m], spot.tx, spot.ty, 1);
          }
          civ.iron += 95; civ.coal += 75; civ.gold += 120; civ.stone += 160; civ.wood += 160;
        } else if (this.startEra >= 4) {
          for (let m = 0; m < 5; m++) {
            const spot = this.findSimCitySpot(city, m < 4 ? 'house' : 'market');
            if (spot) this.addBuilding(civ.index, city.id, m < 4 ? 'house' : 'market', spot.tx, spot.ty, 1);
          }
          civ.iron += 65; civ.coal += 45; civ.gold += 85; civ.stone += 120; civ.wood += 120;
        } else if (this.startEra >= 2) {
          civ.stone += 90; civ.wood += 80; civ.gold += 50;
        }
      }

      // Connect nearby starting cities with Trade Roads (or Iron Railways + Steam Trains if Era V+!)
      const initRoad = this.startEra >= 5 ? ROADS.RAIL : this.startEra >= 3 ? ROADS.PAVED : ROADS.DIRT;
      for (let i = 0; i < this.cities.length; i++) {
        let bestB = null, bestD = 320;
        for (let j = i + 1; j < this.cities.length; j++) {
          const d = planetDist(this.cities[i].tx, this.cities[i].ty, this.cities[j].tx, this.cities[j].ty);
          if (d < bestD) { bestD = d; bestB = this.cities[j]; }
        }
        if (bestB) this.logistics.connectCities(this, this.cities[i], bestB, initRoad, i % 2 === 0 ? 'iron' : 'gold');
      }

      // Kick off 2 iconic 5-Stage Zeus/Poseidon Wonders on the planet so players can watch them rise!
      if (this.cities.length >= 2) {
        const w1 = this.startEra >= 5 ? 'steam_tower' : 'pyramid';
        const w2 = this.startEra >= 5 ? 'lighthouse' : 'poseidon';
        const c1 = this.cities.find((c) => c.name.includes('Егип')) || this.cities[0];
        const c2 = this.cities.find((c) => c.name.includes('Эллада') || c.name.includes('Рим')) || this.cities[1];
        const won1 = this.startWonder(c1.civIdx, c1.id, w1);
        const won2 = this.startWonder(c2.civIdx, c2.id, w2);
        if (won1 && this.startEra >= 3) { won1.stage = 3; won1.progress = 55; }
        if (won2 && this.startEra >= 5) { won2.stage = 4; won2.progress = 78; }
      }

      // Seed authentic era naval fleets & submarines (Era II+ Galleons, Era IV Frigates, Era V+ Ironclads/Submarines/Oil Rigs!)
      for (let i = 0; i < Math.min(6, this.civs.length); i++) {
        const civ = this.civs[i];
        if (this.startEra >= 5) {
          civ.unlockedTechs.add('submarines');
          civ.unlockedTechs.add('naval_warfare');
          civ.iron += 60; civ.coal += 40;
          this.spawnVehicleForCiv(civ, i % 2 === 0 ? 'sub_diesel' : 'ironclad', true);
          this.spawnVehicleForCiv(civ, 'cargo_ship', true);
          const cap = this.cities.find((c) => c.civIdx === civ.index);
          if (cap && i < 3) {
            const wSpot = this.findWaterNear(cap.tx, cap.ty, 8, 36);
            if (wSpot) this.addBuilding(civ.index, cap.id, 'oil_rig', wSpot.tx, wSpot.ty, 1);
          }
        } else if (this.startEra >= 3) {
          this.spawnVehicleForCiv(civ, this.startEra >= 4 ? 'frigate' : 'galleon', true);
        }
        if (this.startEra >= 6 && i < 3) {
          this.spawnVehicleForCiv(civ, 'sub_nuclear', true);
          this.spawnVehicleForCiv(civ, 'sat_orbital', true);
        }
      }

      // Era VI / Space Age Pack: seed Spaceports & Orbiting Space Bases (and ready rival deterrence!)
      if (this.pack.hasSpaceBases || this.startEra >= 6) {
        const count = this.pack.hasSpaceBases ? Math.min(5, this.civs.length) : Math.min(2, this.civs.length);
        for (let i = 0; i < count; i++) {
          const civ = this.civs[i];
          const cap = this.cities.find((c) => c.civIdx === civ.index);
          if (cap) {
            const spot = this.findSimCitySpot(cap, 'spaceport');
            if (spot) this.addBuilding(civ.index, cap.id, 'spaceport', spot.tx, spot.ty, 1);
            this.launchSpaceBase(civ.index, cap.tx, cap.ty);
          }
        }
      }
    }

    addChronicle(text, color) {
      const yr = `Год ${Math.floor(this.year)}`;
      this.chronicle.unshift({ stamp: yr, text, color: color || '#d6dce8' });
      if (this.chronicle.length > 90) this.chronicle.pop();
      // Mirror major world events cleanly into the live SimCity News Ticker!
      const clean = String(text || '').trim();
      if (clean) {
        const urgent = /(РЕВОЛЮЦИЯ|ВОЙН|УРАГАН|ЧУМ|ПОТОП|САНКЦИИ|ЧУДО СВЕТА ПОСТРОЕНО|ГЛОБАЛЬНЫЙ ПРОЕКТ ЗАВЕРШЁН)/i.test(clean);
        const cat = /(⚔|Войн|Союз|Санкции|Совет Держав|Конгресс|Мирный)/i.test(clean) ? 'geo'
          : /(🏺|🦴|Археолог|Раскоп|Реликв|Наука|Открыта наука|🔬|🧬|🔭|⚛)/i.test(clean) ? 'science'
          : /(🔥|РЕВОЛЮЦИЯ|Религия|Пророк|MiroFish|Выборы|Сенат|Указ)/i.test(clean) ? 'politics'
          : /(🌀|🌊|🌋|☄|🌪|Зима|Мороз|Отопление)/i.test(clean) ? 'weather'
          : /(🚂|Чудо|Фабрик|Технологи|ИИ-|Флот|Подлод)/i.test(clean) ? 'economy'
          : 'world';
        this.pushNews(cat, clean, undefined, undefined, urgent);
      }
    }

    _resolveHeadlineLocation(text) {
      const s = String(text || '').toLowerCase();
      if (!s) return null;
      // 1. Match specific city name first (most precise!)
      for (const ct of this.cities) {
        if (ct.name && ct.name.length >= 3 && s.includes(ct.name.toLowerCase())) {
          return { tx: ct.tx, ty: ct.ty, cityId: ct.id, place: ct.name };
        }
      }
      // 2. Match Wonder name
      for (const w of this.wonders) {
        if (w.name && w.name.length >= 4 && s.includes(w.name.toLowerCase())) {
          return { tx: w.tx, ty: w.ty, cityId: w.cityId, place: w.name };
        }
      }
      // 3. Match Civilization name -> its capital!
      for (const civ of this.civs) {
        if (civ.name && civ.name.length >= 3 && s.includes(civ.name.toLowerCase())) {
          const cap = this.cities.find((c) => c.civIdx === civ.index && c.isCapital) || this.cities.find((c) => c.civIdx === civ.index);
          if (cap) return { tx: cap.tx, ty: cap.ty, cityId: cap.id, place: cap.name };
        }
      }
      // 4. Match Global Project name
      for (const gp of (this.globalProjects || [])) {
        if (gp.name && gp.name.length >= 4 && s.includes(gp.name.toLowerCase())) {
          return { tx: gp.tx, ty: gp.ty, cityId: -1, place: gp.name };
        }
      }
      // 5. Fallback to first active city so every world headline is inspectable
      if (this.cities.length) {
        const c = this.cities[0];
        return { tx: c.tx, ty: c.ty, cityId: c.id, place: c.name };
      }
      return null;
    }

    pushNews(cat, text, tx, ty, urgent) {
      if (!this.newsFeed) this.newsFeed = [];
      // Support both (cat, text, tx, ty, urgent) and JS-mod shorthand (icon, text, breaking)
      if (typeof tx === 'boolean' && ty === undefined) {
        urgent = tx;
        tx = undefined;
        text = `${cat} ${text}`;
        cat = 'world';
      }
      const clean = String(text || '').trim();
      if (!clean) return;
      if (this.newsFeed.length && this.newsFeed[0].text === clean) return;

      let cityId = -1;
      let place = '';
      if (tx === undefined || tx === null || ty === undefined || ty === null) {
        const loc = this._resolveHeadlineLocation(clean);
        if (loc) { tx = loc.tx; ty = loc.ty; cityId = loc.cityId; place = loc.place; }
      } else {
        const near = this.findNearestCity(tx, ty, 60);
        if (near) { cityId = near.id; place = near.name; }
      }

      this.newsFeed.unshift({
        id: this.nextId++,
        cat: ['politics', 'geo', 'economy', 'weather', 'science', 'world'].includes(cat) ? cat : 'world',
        text: clean,
        tx: tx !== undefined ? tx : null,
        ty: ty !== undefined ? ty : null,
        cityId,
        place,
        urgent: Boolean(urgent),
        year: Math.floor(this.year),
      });
      if (this.newsFeed.length > 40) this.newsFeed.pop();
    }

        // ---- LIVING ARCHAEOLOGY (Land Ruins, Fossils & Underwater Shipwrecks!) & ERA-EVOLVING SCIENCES ----
    seedArchaeologySites() {
      this.archSites.length = 0;
      for (let i = 0; i < this.cities.length && this.archSites.length < 18; i++) {
        const c = this.cities[i];
        const landTpl = ARCH_SITE_TYPES[i % 4];
        const landPos = this.terrain.findLandNear(wrapX(c.tx + (i % 2 === 0 ? 22 : -22)), clamp(c.ty + (i % 3 === 0 ? 16 : -16), 24, MAP_H - 25), 40);
        if (landPos) this.spawnArchSite(landPos.tx, landPos.ty, landTpl);
        // Also seed underwater sunken ruins & shipwrecks near coastal empires!
        if (i % 2 === 0) {
          const wPos = this.findWaterNear(c.tx, c.ty, 12, 52);
          if (wPos) this.spawnArchSite(wPos.tx, wPos.ty, ARCH_SITE_TYPES[4 + ((i / 2) | 0) % 2]);
        }
      }
    }

    spawnArchSite(tx, ty, forcedTpl) {
      if (this.archSites.length >= 26) return null;
      const isW = this.terrain.isWater(tx, ty);
      const pool = ARCH_SITE_TYPES.filter((t) => t.onWater === isW);
      const tpl = forcedTpl || pool[(Math.random() * pool.length) | 0] || ARCH_SITE_TYPES[0];
      const site = {
        id: this.nextId++,
        kind: tpl.kind,
        name: tpl.name,
        icon: tpl.icon,
        relic: tpl.relic,
        onWater: isW,
        tx: wrapX(Math.round(tx)),
        ty: clamp(Math.round(ty), 8, MAP_H - 9),
        progress: 0, // 0..100
        excavatingCiv: -1,
        completed: false,
      };
      this.archSites.push(site);
      return site;
    }

    stepArchaeologyAndSciences(dt) {
      // 1. Excavate Land & Underwater Archaeology Sites (nearby cities/scholars/submarines excavate them!)
      for (let i = this.archSites.length - 1; i >= 0; i--) {
        const s = this.archSites[i];
        if (s.completed) continue;
        // Find closest living city (or submarine for underwater archaeology!)
        let bestCiv = -1, bestD = s.onWater ? 75 : 58;
        if (s.onWater) {
          const sub = this.vehicles.find((v) => (v.domain === 'submerged' || v.domain === 'sea') && planetDist(v.x, v.y, s.tx, s.ty) < 42);
          if (sub) bestCiv = sub.civIdx;
        }
        if (bestCiv < 0) {
          for (const c of this.cities) {
            const d = planetDist(c.tx, c.ty, s.tx, s.ty);
            if (d < bestD) { bestD = d; bestCiv = c.civIdx; }
          }
        }
        if (bestCiv >= 0) {
          const civ = this.getCiv(bestCiv);
          if (!civ || !civ.alive) continue;
          // Underwater sites require Era 4+ (Navigation) or Submarines/Oceanography!
          if (s.onWater && civ.era < 4) continue;
          s.excavatingCiv = bestCiv;
          const speedMul = (civ.era >= 5 ? 1.8 : 1.0) * (civ.sciences && civ.sciences.has('sci_archaeology') ? 1.7 : 1.0);
          s.progress = Math.min(100, s.progress + dt * 5.2 * speedMul);
          if (s.progress >= 100) {
            s.completed = true;
            civ.science += 45;
            civ.techProgress += 35;
            civ.culture += 55;
            civ.gold += 40;
            this.registry.artifacts.unshift({ name: `${s.icon} ${s.relic}`, creator: `Экспедиция`, civName: civ.name, year: Math.floor(this.year) });
            if (this.registry.artifacts.length > 24) this.registry.artifacts.pop();
            this.fx.push({ kind: 'sunbeam', x: s.tx, y: s.ty, age: 0, life: 0.9 });
            const msg = `${s.icon} [Археология!] Учёные «${civ.name}» раскопали «${s.name}» и нашли «${s.relic}» (+45🔬 +55🎭)!`;
            this.addChronicle(msg, '#ffd654');
            this.pushNews('science', msg, s.tx, s.ty, false);
            this.archSites.splice(i, 1);
          }
        }
      }

      // Periodically spawn a new discovery site (fossils, ancient ruins, wrecks)
      this.archTimer -= dt;
      if (this.archTimer <= 0) {
        this.archTimer = 18;
        if (this.archSites.length < 14 && this.cities.length) {
          const c = this.cities[(Math.random() * this.cities.length) | 0];
          const p = Math.random() < 0.35
            ? this.findWaterNear(c.tx, c.ty, 10, 48)
            : this.terrain.findLandNear(wrapX(c.tx + (Math.random() - 0.5) * 70), clamp(c.ty + (Math.random() - 0.5) * 60, 20, MAP_H - 20), 30);
          if (p) this.spawnArchSite(p.tx, p.ty);
        }
      }

      // 2. Organic Era-Evolving Scientific Disciplines (whatever fits the civilization's current Era!)
      this.scienceDiscoveryTimer -= dt;
      if (this.scienceDiscoveryTimer <= 0) {
        this.scienceDiscoveryTimer = 9.0 + Math.random() * 5.0;
        const alive = this.civs.filter((c) => c.alive && c.pop > 0);
        if (!alive.length) return;
        const civ = alive[(Math.random() * alive.length) | 0];
        if (!civ.sciences) civ.sciences = new Set();
        const eraKey = clamp(civ.era || 1, 1, 6);
        // Gather candidate sciences from current era and earlier eras not yet discovered by this civ
        const pool = [];
        for (let e = 1; e <= eraKey; e++) {
          for (const sc of (ERA_SCIENCES_POOL[e] || [])) {
            if (!civ.sciences.has(sc.id)) pool.push({ ...sc, era: e });
          }
        }
        if (pool.length) {
          // Prefer sciences of the current era!
          const curEraPool = pool.filter((s) => s.era === eraKey);
          const pick = (curEraPool.length ? curEraPool : pool)[(Math.random() * (curEraPool.length ? curEraPool.length : pool.length)) | 0];
          civ.sciences.add(pick.id);
          civ.science += 30;
          civ.techProgress += 24;
          civ.culture += 20;
          const cap = this.cities.find((c) => c.civIdx === civ.index);
          this.discoveredSciences.unshift({ ...pick, civName: civ.name, year: Math.floor(this.year) });
          if (this.discoveredSciences.length > 30) this.discoveredSciences.pop();
          const msg = `${pick.icon} [Наука · Эп.${pick.era}] В «${civ.name}» зародилась наука «${pick.name}» (${pick.bonus})!`;
          this.addChronicle(msg, '#7ce8ff');
          this.pushNews('science', msg, cap ? cap.tx : undefined, cap ? cap.ty : undefined, false);
        }
      }
    }

    // Organic Geological Prospecting & Era Resource Discoveries (Salt/Marble -> Spices/Silk -> Oil/Rubber -> Uranium/Lithium/Helium-3!)
    stepResourceDiscoveries(dt) {
      // 1. Continuous passive extraction & strategic bonuses from discovered deposit nodes!
      for (let i = 0; i < this.resourceNodes.length; i++) {
        const nd = this.resourceNodes[i];
        let ownerIdx = nd.civIdx;
        const ownerTile = this.terrain.owner[nd.ty * MAP_W + nd.tx];
        if (ownerTile >= 0 && this.civs[ownerTile] && this.civs[ownerTile].alive) {
          ownerIdx = ownerTile;
          nd.civIdx = ownerIdx;
        }
        const civ = this.getCiv(ownerIdx);
        if (!civ || !civ.alive) continue;
        const rate = (nd.rich ? 1.35 : 0.85) * dt;
        civ.customRes[nd.resId] = (civ.customRes[nd.resId] || 0) + rate;
        if (nd.effect === 'gold') civ.gold += 0.55 * dt;
        else if (nd.effect === 'science') { civ.science += 0.35 * dt; civ.techProgress += 0.28 * dt; }
        else if (nd.effect === 'food') civ.food += 0.7 * dt;
        else if (nd.effect === 'iron') civ.iron += 0.45 * dt;
        else if (nd.effect === 'culture') civ.culture += 0.45 * dt;
      }

      // 2. Periodically prospect & discover a brand-new strategic resource for an empire's current Era!
      this.resourceDiscoveryTimer -= dt;
      if (this.resourceDiscoveryTimer > 0) return;
      this.resourceDiscoveryTimer = 14.0 + Math.random() * 10.0;
      if (this.resourceNodes.length >= 42) return;

      const alive = this.civs.filter((c) => c.alive && c.pop > 0);
      if (!alive.length) return;
      const civ = alive[(Math.random() * alive.length) | 0];
      const cap = this.cities.find((c) => c.civIdx === civ.index && c.isCapital) || this.cities.find((c) => c.civIdx === civ.index);
      if (!cap) return;

      const eraKey = clamp(civ.era || 1, 1, 6);
      const pool = [];
      for (let e = 1; e <= eraKey; e++) {
        for (const r of (ERA_RESOURCES_POOL[e] || [])) {
          // Prefer resources this civ hasn't discovered yet!
          const alreadyHas = this.resourceNodes.some((n) => n.civIdx === civ.index && n.resId === r.id);
          if (!alreadyHas) pool.push({ ...r, era: e });
        }
      }
      if (!pool.length) return;

      // Strongly prefer current-era breakthroughs (Oil in Era V, Uranium/Lithium in Era VI!)
      const curEraPool = pool.filter((r) => r.era === eraKey);
      const pick = (curEraPool.length ? curEraPool : pool)[(Math.random() * (curEraPool.length ? curEraPool : pool).length) | 0];

      // Find realistic deposit location near empire (offshore continental shelf possible for Oil!)
      const offshore = pick.canBeOffshore && Math.random() < 0.45;
      const pos = offshore
        ? this.findWaterNear(cap.tx, cap.ty, 14, 72)
        : this.terrain.findLandNear(wrapX(cap.tx + Math.round((Math.random() - 0.5) * 90)), clamp(cap.ty + Math.round((Math.random() - 0.5) * 75), 24, MAP_H - 25), 40);
      if (!pos) return;

      this.registry.registerResource({ id: pick.id, name: pick.name, icon: pick.icon, color: pick.color });
      const node = {
        id: this.nextId++,
        resId: pick.id,
        name: pick.name,
        icon: pick.icon,
        color: pick.color,
        effect: pick.effect,
        bonus: pick.bonus,
        era: pick.era,
        tx: pos.tx,
        ty: pos.ty,
        civIdx: civ.index,
        civName: civ.name,
        onWater: offshore,
        rich: Math.random() < 0.35,
        year: Math.floor(this.year),
      };
      this.resourceNodes.push(node);
      civ.customRes[pick.id] = (civ.customRes[pick.id] || 0) + 15;

      const isWorldFirst = !this.discoveredResources.some((d) => d.id === pick.id);
      if (isWorldFirst) {
        this.discoveredResources.unshift({ id: pick.id, name: pick.name, icon: pick.icon, color: pick.color, bonus: pick.bonus, era: pick.era, civName: civ.name, year: Math.floor(this.year), tx: pos.tx, ty: pos.ty });
      }
      this.fx.push({ kind: 'sunbeam', x: pos.tx, y: pos.ty, age: 0, life: 1.1 });
      const tag = isWorldFirst ? 'МИРОВОЕ ОТКРЫТИЕ РЕСУРСА!' : 'Открыто месторождение';
      const locNote = offshore ? 'на морском шельфе' : `возле г. ${cap.name}`;
      const msg = `${pick.icon} [${tag} · Эп.${pick.era}] Геологи «${civ.name}» нашли «${pick.name}» ${locNote} (${pick.bonus})!`;
      this.addChronicle(msg, pick.color);
      this.pushNews('economy', msg, pos.tx, pos.ty, isWorldFirst);
    }

    // Internal Domestic Politics & SimCity Civic News Generator (Elections, Decrees, Approval, Traffic, Winter Heating!)
    stepPolitics(dt) {
      this.politicsTimer -= dt;
      if (this.politicsTimer > 0) return;
      this.politicsTimer = 7.5 + Math.random() * 5.0;

      const alive = this.civs.filter((c) => c.alive && c.pop > 0);
      if (!alive.length) return;
      const civ = alive[(Math.random() * alive.length) | 0];
      const cap = this.cities.find((c) => c.civIdx === civ.index && c.isCapital) || this.cities.find((c) => c.civIdx === civ.index);
      const ruler = civ.rulerSlot >= 0 && this.agents.alive[civ.rulerSlot] ? this.agents.names[civ.rulerSlot] : 'Совет';
      civ.approval = clamp(Math.round(civ.avgMood * 0.72 + (cap ? cap.loyalty * 0.28 : 20) - (civ.enemyIdx >= 0 ? 12 : 0) - (civ.sanctioned ? 15 : 0) - (civ.heated === false ? 18 : 0)), 5, 99);

      const tx = cap ? cap.tx : undefined;
      const ty = cap ? cap.ty : undefined;

      // Pick the most authentic live headline from REAL city/civ simulation telemetry!
      if (civ.heated === false && (civ.localTemp || 10) < 2) {
        this.pushNews('weather', `🥶 «${civ.name}» (${civ.localTemp}°C): дефицит угля и дров для отопления — рейтинг власти упал до ${civ.approval}%!`, tx, ty, true);
      } else if (cap && (cap.congestion || 0) >= 35) {
        this.pushNews('economy', `🚗 Вестник г. ${cap.name}: пробки на улицах достигли ${cap.congestion}% (${cap.trafficCount || 0} авто) — граждане требуют трамваи и ж/д!`, tx, ty, false);
      } else if (civ.government === 'republic' || civ.government === 'commune') {
        const policies = [
          { msg: `🗳 Выборы в Сенат «${civ.name}»: партия Прогресса победила с одобрением ${civ.approval}% — научный бюджет увеличен!`, act: () => { civ.science += 25; } },
          { msg: `🏛 Дебаты в парламенте «${civ.name}»: одобрена программа строительства дорог, портов и жилья в г. ${cap ? cap.name : 'столице'}!`, act: () => { civ.wood += 25; civ.stone += 20; } },
          { msg: `⚖ Оппозиционная пресса «${civ.name}» критикует налоги — правитель ${ruler} обещает реформы (рейтинг ${civ.approval}%).`, act: () => { if (cap) cap.loyalty = clamp(cap.loyalty + 4, 0, 100); } },
        ];
        const pick = policies[(Math.random() * policies.length) | 0];
        pick.act();
        this.pushNews('politics', pick.msg, tx, ty, false);
      } else if (civ.approval < 42) {
        this.pushNews('politics', `🔥 Политический кризис в «${civ.name}»: рейтинг правителя ${ruler} рухнул до ${civ.approval}% — на площадях зреют протесты!`, tx, ty, true);
      } else if (civ.enemyIdx >= 0 && this.civs[civ.enemyIdx]) {
        this.pushNews('geo', `⚔ Военный бюллетень: «${civ.name}» мобилизует армию и флот против «${this.civs[civ.enemyIdx].name}» (боевой дух ${civ.approval}%).`, tx, ty, true);
      } else {
        const sea = this.weather ? this.weather.getSeasonInfo() : { name: 'Весна', icon: '🌸' };
        const pool = [
          `📜 Указ правителя ${ruler} («${civ.name}»): снижены пошлины для купцов и поездов — казна выросла до ${Math.round(civ.gold)}🪙!`,
          `${sea.icon} Климатическая сводка г. ${cap ? cap.name : civ.name}: ${sea.name}, ${civ.localTemp !== undefined ? civ.localTemp : 16}°C, экология ${cap ? cap.ecology : 90}%.`,
          `🎭 Культурная хроника «${civ.name}»: театры и ярмарки подняли рейтинг одобрения граждан до ${civ.approval}%!`,
        ];
        this.pushNews('politics', pool[(Math.random() * pool.length) | 0], tx, ty, false);
      }
    }

    pushSignal(sig) {
      this.recentSignals.push(sig);
      if (this.recentSignals.length > 12) this.recentSignals.shift();
    }

    getCiv(idx) {
      return idx >= 0 && idx < this.civs.length ? this.civs[idx] : null;
    }

    areAllies(idxA, idxB) {
      if (idxA === idxB) return true;
      const a = this.getCiv(idxA), b = this.getCiv(idxB);
      return Boolean(a && b && a.allianceId && a.allianceId === b.allianceId);
    }

    // ---- GLOBAL DIPLOMACY, COALITIONS, SANCTIONS & JOINT MULTINATIONAL PROJECTS ----
    getRelation(i, j) {
      if (i === j) return 100;
      const k = i < j ? `${i}_${j}` : `${j}_${i}`;
      return this.relations[k] !== undefined ? this.relations[k] : 10;
    }

    shiftRelation(i, j, delta) {
      if (i === j) return;
      const k = i < j ? `${i}_${j}` : `${j}_${i}`;
      this.relations[k] = clamp((this.relations[k] !== undefined ? this.relations[k] : 10) + delta, -100, 100);
    }

    formAlliance(name, memberIndices, color) {
      const valid = [...new Set((memberIndices || []).filter((idx) => this.civs[idx] && this.civs[idx].alive))];
      if (valid.length < 2) return null;
      const alId = `al_${this.alliances.length + 1}`;
      const al = {
        id: alId,
        name: name || `Коалиция Держав ${this.alliances.length + 1}`,
        color: color || '#6be8ff',
        members: valid,
        foundedYear: Math.floor(this.year),
      };
      this.alliances.push(al);
      for (const idx of valid) {
        const c = this.civs[idx];
        c.allianceId = alId;
        if (valid.includes(c.enemyIdx)) c.enemyIdx = -1;
      }
      for (let a = 0; a < valid.length; a++) {
        for (let b = a + 1; b < valid.length; b++) {
          this.shiftRelation(valid[a], valid[b], 45);
        }
      }
      const names = valid.map((i) => this.civs[i].name).join(' + ');
      this.addChronicle(`🤝 [Союз!] Создан блок «${al.name}»: ${names}! (Коллективная оборона и торговля)`, al.color);
      return al;
    }

    declareCoalitionWar(attackerIdx, defenderIdx, reason) {
      const atk = this.getCiv(attackerIdx), def = this.getCiv(defenderIdx);
      if (!atk || !def || !atk.alive || !def.alive || attackerIdx === defenderIdx || this.areAllies(attackerIdx, defenderIdx)) return;
      atk.enemyIdx = defenderIdx;
      def.enemyIdx = attackerIdx;
      this.shiftRelation(attackerIdx, defenderIdx, -65);

      // Collective Defense: allies of defender join against attacker; allies of attacker back attacker!
      const defAllies = def.allianceId ? this.civs.filter((c) => c.alive && c.allianceId === def.allianceId && c.index !== def.index) : [];
      for (const al of defAllies) {
        al.enemyIdx = attackerIdx;
        this.shiftRelation(al.index, attackerIdx, -50);
      }
      const atkAllies = atk.allianceId ? this.civs.filter((c) => c.alive && c.allianceId === atk.allianceId && c.index !== atk.index) : [];
      for (const al of atkAllies) {
        al.enemyIdx = defenderIdx;
        this.shiftRelation(al.index, defenderIdx, -45);
      }
      const blocNote = defAllies.length ? ` (союзники ${def.name} вступили в войну!)` : '';
      this.addChronicle(`⚔ [Геополитика] «${atk.name}» объявили войну «${def.name}»${reason ? `: ${reason}` : ''}${blocNote}`, '#ff5e6c');
    }

    imposeSanctions(targetIdx, byName) {
      const tgt = this.getCiv(targetIdx);
      if (!tgt || !tgt.alive) return;
      tgt.sanctioned = true;
      tgt.sanctionTimer = 45;
      this.treaties.unshift({ kind: 'sanctions', targetIdx, label: `🚫 Санкции против ${tgt.name} (${byName || 'Совет Держав'})`, year: Math.floor(this.year) });
      if (this.treaties.length > 10) this.treaties.pop();
      this.addChronicle(`🚫 [Санкции] ${byName || 'Мировой Совет'} ввёл торговые санкции против «${tgt.name}»!`, '#ff9654');
    }

    startGlobalProject(specOrId, memberIndices) {
      const tpl = typeof specOrId === 'string'
        ? (GLOBAL_PROJECT_CATALOG[specOrId] || GLOBAL_PROJECT_CATALOG.transcontinental_rail)
        : Object.assign({ id: `gp_${this.nextId}`, name: 'Совместный Мегапроект', icon: '🌐', cost: 420, bonus: 'процветание участников', color: '#7ce8ff' }, specOrId);
      if (this.globalProjects.some((p) => p.projectId === tpl.id && !p.completed)) return null;

      const alive = this.civs.filter((c) => c.alive).map((c) => c.index);
      const members = (Array.isArray(memberIndices) && memberIndices.length >= 2)
        ? [...new Set(memberIndices.filter((i) => this.civs[i] && this.civs[i].alive))]
        : alive.slice(0, Math.min(4, alive.length));
      if (members.length < 2) return null;

      const leadCity = this.cities.find((c) => c.civIdx === members[0]) || this.cities[0];
      const gp = {
        id: this.nextId++,
        projectId: tpl.id,
        name: tpl.name,
        icon: tpl.icon || '🌐',
        bonus: tpl.bonus || 'ускорение развития',
        color: tpl.color || '#7ce8ff',
        members,
        contributions: Object.create(null),
        cost: tpl.cost || 420,
        progress: 6, // 0..100
        tx: leadCity ? leadCity.tx : (MAP_W >> 1),
        ty: leadCity ? leadCity.ty : (MAP_H >> 1),
        completed: false,
      };
      for (const m of members) gp.contributions[m] = 0;
      this.globalProjects.push(gp);
      if (this.globalProjects.length > 5) this.globalProjects.shift();

      const mNames = members.map((i) => this.civs[i].name).join(', ');
      this.addChronicle(`${gp.icon} [Совместный Глобальный Проект!] ${mNames} объединились ради «${gp.name}»!`, gp.color);
      return gp;
    }

    stepGlobalProjects(dt) {
      for (let i = 0; i < this.globalProjects.length; i++) {
        const gp = this.globalProjects[i];
        if (gp.completed) continue;
        let roundGain = 0;
        for (const mIdx of gp.members) {
          const civ = this.getCiv(mIdx);
          if (!civ || !civ.alive) continue;
          const takeGold = Math.min(civ.gold, 2.2 * dt);
          const takeIron = Math.min(civ.iron, 1.8 * dt);
          const takeStone = Math.min(civ.stone, 1.8 * dt);
          civ.gold -= takeGold; civ.iron -= takeIron; civ.stone -= takeStone;
          const contrib = takeGold + takeIron + takeStone + 0.9 * dt;
          gp.contributions[mIdx] = (gp.contributions[mIdx] || 0) + contrib;
          roundGain += contrib;
        }
        gp.progress = Math.min(100, gp.progress + (roundGain / Math.max(100, gp.cost)) * 100);

        if (gp.progress >= 100) {
          gp.completed = true;
          this._finishGlobalProject(gp);
        }
      }
      // Decay sanctions timer
      for (const civ of this.civs) {
        if (civ.sanctioned) {
          civ.sanctionTimer = Math.max(0, (civ.sanctionTimer || 0) - dt);
          civ.gold = Math.max(0, civ.gold - dt * 0.9);
          if (civ.sanctionTimer <= 0) civ.sanctioned = false;
        }
      }
    }

    _finishGlobalProject(gp) {
      for (const mIdx of gp.members) {
        const civ = this.getCiv(mIdx);
        if (!civ || !civ.alive) continue;
        civ.culture += 90;
        civ.science += 110;
        civ.gold += 80;
        const c = this.cities.find((ct) => ct.civIdx === mIdx);
        if (c) this.agents.boostMoodInCity(c.id, 22);
      }
      if (gp.projectId === 'transcontinental_rail') {
        for (let a = 0; a < gp.members.length - 1; a++) {
          const cA = this.cities.find((c) => c.civIdx === gp.members[a]);
          const cB = this.cities.find((c) => c.civIdx === gp.members[a + 1]);
          if (cA && cB) this.logistics.connectCities(this, cA, cB, ROADS.RAIL, 'gold');
        }
      } else if (gp.projectId === 'world_vaccines') {
        for (const c of this.cities) this.agents.applyAreaEffect('bless', c.tx, c.ty, 30);
      } else if (gp.projectId === 'ocean_alliance_fleet') {
        for (const mIdx of gp.members) {
          const civ = this.getCiv(mIdx);
          if (civ) {
            this.spawnVehicleForCiv(civ, 'ironclad', true);
            this.spawnVehicleForCiv(civ, 'sub_diesel', true);
          }
        }
      } else if (gp.projectId === 'climate_shield' && this.weather) {
        for (const cyc of this.weather.cyclones) cyc.category = 1;
      } else if (gp.projectId === 'orbital_station') {
        for (const mIdx of gp.members) {
          const civ = this.getCiv(mIdx);
          if (civ) this.spawnVehicleForCiv(civ, 'sat_orbital', true);
        }
      }
      this.fx.push({ kind: 'shock', x: gp.tx, y: gp.ty, age: 0, life: 1.5, color: gp.color });
      this.addChronicle(`🌟 [ГЛОБАЛЬНЫЙ ПРОЕКТ ЗАВЕРШЁН!] «${gp.icon} ${gp.name}» построен общими силами! Бонус: ${gp.bonus}`, '#ffe38a');
    }

    // Executes rulings from the Tier-2 Large / External Global Decision Council!
    applyGlobalCouncilPlan(plan) {
      if (!plan || typeof plan !== 'object') return;
      const resolveCivIdx = (ref) => {
        if (typeof ref === 'number' && this.civs[ref]) return ref;
        const s = String(ref || '').toLowerCase();
        const found = this.civs.find((c) => c.id.toLowerCase() === s || c.name.toLowerCase().includes(s));
        return found ? found.index : -1;
      };

      if (plan.headline) {
        this.councilHistory.unshift({ year: Math.floor(this.year), text: plan.headline });
        if (this.councilHistory.length > 8) this.councilHistory.pop();
        this.addChronicle(`🌐 [Совет Держав] ${plan.headline}`, '#7ce8ff');
      }

      if (Array.isArray(plan.alliances)) {
        for (const al of plan.alliances) {
          const idxs = (al.members || []).map(resolveCivIdx).filter((i) => i >= 0);
          if (idxs.length >= 2) this.formAlliance(al.name, idxs, al.color);
        }
      }

      if (Array.isArray(plan.wars)) {
        for (const w of plan.wars) {
          const a = resolveCivIdx(w.attacker), d = resolveCivIdx(w.defender);
          if (a >= 0 && d >= 0) this.declareCoalitionWar(a, d, w.reason);
        }
      }

      if (Array.isArray(plan.peace_treaties)) {
        for (const pt of plan.peace_treaties) {
          const a = resolveCivIdx(pt.civ_a), b = resolveCivIdx(pt.civ_b);
          if (a >= 0 && b >= 0 && this.civs[a] && this.civs[b]) {
            if (this.civs[a].enemyIdx === b) this.civs[a].enemyIdx = -1;
            if (this.civs[b].enemyIdx === a) this.civs[b].enemyIdx = -1;
            this.shiftRelation(a, b, 30);
            this.addChronicle(`🕊 [Мирный Конгресс] «${this.civs[a].name}» и «${this.civs[b].name}» подписали мирный договор!`, '#7ed98b');
          }
        }
      }

      if (Array.isArray(plan.sanctions)) {
        for (const sn of plan.sanctions) {
          const t = resolveCivIdx(sn.target);
          if (t >= 0) this.imposeSanctions(t, sn.by);
        }
      }

      if (Array.isArray(plan.joint_projects)) {
        for (const jp of plan.joint_projects) {
          const idxs = (jp.members || []).map(resolveCivIdx).filter((i) => i >= 0);
          const spec = jp.id && GLOBAL_PROJECT_CATALOG[jp.id] ? jp.id : {
            id: jp.id || `gp_ai_${this.nextId}`,
            name: jp.name || 'Международный Проект',
            icon: jp.icon || '🌐',
            cost: jp.cost || 420,
            bonus: jp.bonus || 'общий прорыв участников',
            color: jp.color || '#7ce8ff',
          };
          this.startGlobalProject(spec, idxs);
        }
      }

      if (Array.isArray(plan.diplomatic_quotes)) {
        for (const q of plan.diplomatic_quotes.slice(0, 2)) {
          if (q && q.speaker && q.quote) {
            this.addChronicle(`💬 [${q.speaker}]: «${q.quote}»`, '#e8d4ff');
          }
        }
      }

      if (plan.world_law) {
        this.rules.activeLawLabel = plan.world_law;
      }
    }

    createCiv(spec) {
      const idx = this.civs.length;
      const raceKeys = Object.keys(this.registry.races);
      const raceId = (spec.race && this.registry.races[spec.race]) ? spec.race : (raceKeys[0] || 'human');
      const race = this.registry.races[raceId] || { id: 'human', name: 'Люди', icon: '🧑', skin: '#e8be9e', hair: '#5c3c24', style: 'human', hpMul: 1, dmgMul: 1, speedMul: 1, gatherMul: 1, techMul: 1 };
      const pal = spec.color ? { color: spec.color, cloak: spec.cloak || '#2c3d59' } : EXTRA_COLORS[idx % EXTRA_COLORS.length];
      const isEarthPack = this.pack && this.pack.isEarth;
      const rawCx = spec.u !== undefined ? Math.round(spec.u * MAP_W) : (spec.cx ? Math.round(spec.cx * (isEarthPack ? 1 : MAP_W / 2048)) : (MAP_W >> 1));
      const rawCy = spec.v !== undefined ? Math.round(spec.v * MAP_H) : (spec.cy ? Math.round(spec.cy * (isEarthPack ? 1 : MAP_H / 1024)) : (MAP_H >> 1));
      const pos = this.terrain.findLandNear(rawCx, rawCy, Math.round(130 * (MAP_W / 3072)));

      const unlocked = new Set(this.pack.startTechs || []);
      if (this.eraPreset && Array.isArray(this.eraPreset.techs)) {
        for (const t of this.eraPreset.techs) unlocked.add(t);
      }
      if (Array.isArray(spec.startTechs)) for (const t of spec.startTechs) unlocked.add(t);

      const civ = {
        index: idx,
        id: spec.id || `civ_${idx + 1}`,
        name: spec.name || `Держава ${idx + 1}`,
        raceId,
        race,
        color: pal.color,
        cloak: pal.cloak,
        government: spec.gov || 'monarchy',
        ideology: spec.ideology || (GOVERNMENTS[spec.gov || 'monarchy'].name),
        religionId: 0,
        era: this.startEra || 1,
        eraName: (this.registry.eras[this.startEra || 1] || this.registry.eras[1]).short,
        unlockedTechs: unlocked,
        hasTech(tid) { return this.unlockedTechs.has(tid); },
        wonderBonuses: Object.create(null),
        currentTechId: null,
        techProgress: 0,
        // Real Civilization Warehouse Resources (scaled for Giant/Titan megacities & huge populations!)
        food: Math.round(190 * (CE.POP_SCALE || 1.5)),
        wood: Math.round(160 * (CE.POP_SCALE || 1.5)),
        stone: Math.round(80 * (CE.POP_SCALE || 1.5)),
        iron: 28,
        gold: 36,
        coal: 14,
        weapons: 14,
        ale: 20,
        science: 0,
        culture: 0,
        customRes: Object.create(null), // World-specific AI resources (oil, mana, uranium, spice...)!
        // Diplomacy & System-1 Policy Vector
        enemyIdx: -1,
        allianceId: null,
        rulerSlot: -1,
        dynastyClan: CE.pickClan(),
        dynastyGen: 1,
        plot: null, // { kind, targetIdx, progress, duration }
        policy: { economy: 0.35, military: 0.2, science: 0.25, social: 0.2 },
        faith: 0.62,
        fear: 0.12,
        aggression: spec.aggression !== undefined ? spec.aggression : (race.style === 'orc' ? 0.55 : 0.22),
        // Real-time Counters & Dwarf Fortress / Revolution Pressure Accumulators (0..100!)
        pop: 0,
        popCap: 60,
        families: 0,
        children: 0,
        soldiers: 0,
        sick: 0,
        avgMood: 72,
        avgHunger: 18,
        pressures: { famine: 0, plague: 0, unrest: 0, succession: 0, cult: 0, breakthrough: 0, border: 0 },
        counts: Object.create(null),
        vehicleCd: 6 + Math.random() * 6,
        shipCd: 8 + Math.random() * 6,
        alive: true,
        infiniteEraTriggered: false,
      };
      this.civs.push(civ);
      this.pickNextTech(civ);
      this.syncCivEra(civ, true);

      // Found Capital City!
      const cap = this.createCity(civ, pos.tx, pos.ty, civ.name, true);

      // Spawn starting families (paired adults + children so dynasties begin immediately!)
      const startPop = spec.startPop || 84;
      const pairs = Math.floor(startPop * 0.36);
      for (let p = 0; p < pairs; p++) {
        const fx = cap.tx + (Math.random() - 0.5) * 18;
        const fy = cap.ty + (Math.random() - 0.5) * 18;
        const a = this.agents.spawn(idx, cap.id, fx, fy, null, 20 + Math.random() * 14);
        const b = this.agents.spawn(idx, cap.id, fx + 1, fy, null, 19 + Math.random() * 14);
        if (a >= 0 && b >= 0) this.agents.marry(a, b);
      }
      const rem = startPop - pairs * 2;
      for (let i = 0; i < rem; i++) {
        const isChild = i < Math.floor(rem * 0.25);
        this.agents.spawn(idx, cap.id, cap.tx + (Math.random() - 0.5) * 20, cap.ty + (Math.random() - 0.5) * 20, isChild ? ROLES.CHILD : null, isChild ? 4 + Math.random() * 8 : 18 + Math.random() * 20);
      }

      civ.pop = startPop;
      this.electRuler(civ);
      return civ;
    }

    createCity(civ, tx, ty, name, isCapital) {
      const pos = this.terrain.isWalkable(tx, ty) ? { tx: wrapX(tx), ty: clamp(ty, 12, MAP_H - 13) } : this.terrain.findLandNear(tx, ty, 50);
      const city = {
        id: this.cities.length,
        civIdx: civ.index,
        civ: civ.index, // Alias for Ocean/Logistics modules
        name: name || `Город ${this.cities.length + 1}`,
        tx: pos.tx,
        ty: pos.ty,
        isCapital: Boolean(isCapital),
        radius: isCapital ? 68 : 46,
        loyalty: 85,
        quarantine: false,
        pop: 0,
        smog: 0,        // SimCity industrial pollution (0..100)
        ecology: 92,    // SimCity ecology score (0..100)
        tradeIncome: 0,
        foodProduced: 0,
        memeCounts: Object.create(null),
      };
      this.cities.push(city);
      this.terrain.claimTerritory(city.tx, city.ty, city.radius, civ.index);

      // Lay a sprawling SimCity Multi-Block Avenue Grid (wider boulevards in Industrial/Modern megacities!)
      const streetTier = civ.era >= 3 ? ROADS.PAVED : ROADS.DIRT;
      const gridSpan = (isCapital && civ.era >= 5) ? 24 : isCapital ? 18 : 12;
      for (let d = -gridSpan; d <= gridSpan; d++) {
        this.terrain.buildRoad(city.tx + d, city.ty, streetTier);
        this.terrain.buildRoad(city.tx, city.ty + d, streetTier);
        for (const ring of [6, 12, 18]) {
          if (ring <= gridSpan - 2 && Math.abs(d) <= ring) {
            this.terrain.buildRoad(city.tx + d, city.ty - ring, streetTier);
            this.terrain.buildRoad(city.tx + d, city.ty + ring, streetTier);
            this.terrain.buildRoad(city.tx - ring, city.ty + d, streetTier);
            this.terrain.buildRoad(city.tx + ring, city.ty + d, streetTier);
          }
        }
      }
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const x = wrapX(city.tx + dx), y = clamp(city.ty + dy, 2, MAP_H - 3);
          this.terrain.trees[y * MAP_W + x] = 0;
        }
      }

      this.addBuilding(civ.index, city.id, 'hall', city.tx, city.ty - 2, 1);
      this.addBuilding(civ.index, city.id, 'warehouse', wrapX(city.tx + 3), city.ty + 2, 1);
      this.addBuilding(civ.index, city.id, 'farm', wrapX(city.tx - 9), city.ty + 3, 1);
      for (const [ox, oy] of [[-4, -3], [4, -3], [-3, 3], [4, 4], [9, -3], [-9, -3]]) {
        const bx = wrapX(city.tx + ox), by = clamp(city.ty + oy, 4, MAP_H - 5);
        if (this.terrain.isWalkable(bx, by)) {
          this.addBuilding(civ.index, city.id, 'house', bx, by, 1);
        }
      }
      const coast = this.terrain.findCoastNear(city.tx, city.ty);
      if (coast && planetDist(coast.tx, coast.ty, city.tx, city.ty) < 62) {
        this.addBuilding(civ.index, city.id, 'dock', coast.tx, coast.ty, 1);
      }
      return city;
    }

    addBuilding(civIdx, cityId, kind, tx, ty, progress) {
      const spec = this.registry.buildings[kind] || { hp: 100, cap: 0 };
      const civ = this.getCiv(civIdx);
      const wx = wrapX(Math.round(tx)), wy = clamp(Math.round(ty), 2, MAP_H - 3);
      const b = {
        id: this.nextId++,
        civIdx,
        cityId,
        kind,
        type: kind, // Alias for Ocean/Logistics modules
        tx: wx, ty: wy,
        hp: spec.hp,
        maxHp: spec.hp,
        progress: progress !== undefined ? progress : 0.08,
        tier: civ ? civ.era : 1,
        fireCd: 0,
      };
      this.buildings.push(b);
      if (this.terrain.inBounds(wx, wy)) {
        this.terrain.trees[this.terrain.idx(wx, wy)] = 0;
        this.terrain.markChunkDirtyTile(wx, wy);
      }
      return b;
    }

    // ---- 5-STAGE ZEUS/POSEIDON WONDERS OF THE WORLD (Base + AI-Registered Wonders!) ----
    startWonder(civIdx, cityId, wonderId) {
      const civ = this.getCiv(civIdx);
      const city = this.cities.find((c) => c.id === cityId) || this.cities.find((c) => c.civIdx === civIdx);
      if (!civ || !city) return null;
      const catalog = (this.registry.wondersCatalog && this.registry.wondersCatalog.length) ? this.registry.wondersCatalog : WONDER_CATALOG;
      const eraPool = catalog.filter((w) => (w.era || 1) <= (civ.era || 1) && !this.wonders.some((x) => x.wonderId === w.id));
      const fallbackPool = eraPool.length ? eraPool : catalog.filter((w) => (w.era || 1) <= (civ.era || 1));
      const spec = wonderId
        ? catalog.find((w) => w.id === wonderId)
        : (fallbackPool.length ? fallbackPool[this.wonders.length % fallbackPool.length] : null);
      if (!spec) return null;
      // Avoid duplicate active wonder of same type
      if (this.wonders.some((w) => w.wonderId === spec.id && w.civIdx === civ.index)) return null;

      const spot = this.findSimCitySpot(city, 'wonder') || this.terrain.findLandNear(wrapX(city.tx + 12), city.ty - 8, 28);
      if (!spot) return null;

      // Clear & pave grand ceremonial plaza around the Wonder!
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          this.terrain.buildRoad(spot.tx + dx, spot.ty + dy, ROADS.PAVED);
        }
      }

      const wonder = {
        id: this.nextId++,
        wonderId: spec.id,
        name: spec.name,
        icon: spec.icon,
        color: spec.color,
        bonus: spec.bonus,
        civIdx: civ.index,
        cityId: city.id,
        cityName: city.name,
        tx: spot.tx,
        ty: spot.ty,
        stage: 1,         // 1..5 visible Zeus/Poseidon construction stages!
        progress: 6,      // 0..100 total completion
        cost: Object.assign({}, spec.cost),
        delivered: { stone: 0, wood: 0, iron: 0, gold: 0 },
        completed: false,
      };
      this.wonders.push(wonder);
      this.addChronicle(`🏛 [Чудо Света] В г. ${city.name} («${civ.name}») заложен фундамент: ${wonder.icon} «${wonder.name}» (${WONDER_STAGES[0]})!`, wonder.color);
      return wonder;
    }

    stepWonders(dt) {
      for (let i = 0; i < this.wonders.length; i++) {
        const w = this.wonders[i];
        if (w.completed) continue;
        const civ = this.getCiv(w.civIdx);
        if (!civ || !civ.alive) continue;

        // Pull real stone/wood/iron/gold from civilization warehouse each second!
        const rate = 4.2 * dt;
        let supplied = false;
        for (const res of ['stone', 'wood', 'iron', 'gold']) {
          const need = w.cost[res] - w.delivered[res];
          if (need > 0 && civ[res] > 1) {
            const take = Math.min(need, civ[res], rate);
            civ[res] -= take;
            w.delivered[res] += take;
            supplied = true;
          }
        }
        const totalCost = w.cost.stone + w.cost.wood + w.cost.iron + w.cost.gold;
        const totalDel = w.delivered.stone + w.delivered.wood + w.delivered.iron + w.delivered.gold;
        const resRatio = clamp(totalDel / Math.max(1, totalCost), 0, 1);

        // Progress advances smoothly with delivered materials + builder work!
        const targetProg = Math.min(100, resRatio * 100 + 8);
        if (w.progress < targetProg || supplied) {
          w.progress = Math.min(100, w.progress + (supplied ? 2.4 : 0.65) * dt);
        }

        const newStage = w.progress >= 100 ? 5 : clamp(1 + Math.floor(w.progress / 24), 1, 4);
        if (newStage > w.stage) {
          w.stage = newStage;
          this.fx.push({ kind: 'sunbeam', x: w.tx, y: w.ty, age: 0, life: 1.0 });
          this.addChronicle(`${w.icon} [Стройка Чуда] «${w.name}» (г. ${w.cityName}) → ${WONDER_STAGES[w.stage - 1]}`, w.color);
        }

        if (w.progress >= 100 && !w.completed) {
          w.completed = true;
          w.stage = 5;
          civ.wonderBonuses[w.wonderId] = true;
          civ.culture += 120;
          this.agents.boostMoodInCity(w.cityId, 28);
          this.fx.push({ kind: 'shock', x: w.tx, y: w.ty, age: 0, life: 1.4, color: w.color });
          this.addChronicle(`🌟 [ЧУДО СВЕТА ПОСТРОЕНО!] «${civ.name}» завершили ${w.icon} «${w.name}»! Бонус: ${w.bonus}!`, '#ffe38a');
        }
      }
    }

    seedWildlife() {
      for (let i = 0; i < 24; i++) {
        const p = this.terrain.findLandNear(40 + Math.random() * (MAP_W - 80), 80 + Math.random() * (MAP_H - 160), 80);
        this.spawnCreature('deer', p.tx, p.ty, 5);
      }
      if (this.pack.wildlifeHostile) {
        for (let w = 0; w < 4; w++) {
          const mid = this.terrain.findLandNear(Math.random() * MAP_W, 140 + Math.random() * (MAP_H - 280), 60);
          this.spawnCreature('wolf', mid.tx, mid.ty, 4);
        }
      }
      // Dinosaur Age Pack: lush prehistoric megafauna herds (T-Rex, Triceratops, Brachiosaurus, Pterodactyls!)
      if (this.pack.hasDinosaurs) {
        for (let i = 0; i < this.cities.length; i++) {
          const c = this.cities[i];
          const p1 = this.terrain.findLandNear(c.tx + (Math.random() - 0.5) * 90, c.ty + (Math.random() - 0.5) * 60, 40);
          this.spawnCreature('triceratops', p1.tx, p1.ty, 3);
          this.spawnCreature('brachiosaurus', p1.tx, p1.ty, 2);
          this.spawnCreature('pterodactyl', c.tx, c.ty, 2);
          const p2 = this.terrain.findLandNear(c.tx + (Math.random() - 0.5) * 120, c.ty + (Math.random() - 0.5) * 90, 50);
          this.spawnCreature('trex', p2.tx, p2.ty, 1);
        }
      }
      // Fantasy Planet Pack: ancient dragons & ash trolls roaming frontier realms!
      if (this.pack.hasFantasyBeasts) {
        for (let i = 0; i < Math.min(5, this.cities.length); i++) {
          const c = this.cities[i];
          const p = this.terrain.findLandNear(c.tx + (Math.random() - 0.5) * 140, c.ty + (Math.random() - 0.5) * 100, 50);
          this.spawnCreature(i % 2 === 0 ? 'dragon' : 'troll', p.tx, p.ty, 1);
        }
      }
    }

    // ---- BALLISTIC MISSILES (ICBMs) & ORBITAL SPACE BASES ----
    launchSpaceBase(civIdx, tx, ty, customName) {
      const civ = this.getCiv(civIdx) || this.civs.find((c) => c.alive);
      if (!civ) return null;
      const num = this.spaceBases.filter((b) => b.civIdx === civ.index).length + 1;
      const u = tx !== undefined ? wrapX(tx) / MAP_W : Math.random();
      const v = ty !== undefined ? clamp(ty / MAP_H, 0.16, 0.84) : (0.25 + Math.random() * 0.5);
      const base = {
        id: this.nextId++,
        civIdx: civ.index,
        civName: civ.name,
        name: customName || `Орбитальная База «${civ.name.split(' ')[0]}-${num}»`,
        color: civ.color,
        u,
        v,
        lon: (u - 0.5) * Math.PI * 2,
        inc: 0.25 + (num % 4) * 0.16,
        phase: u * Math.PI * 2,
        orbitSpeed: 0.045 + (num % 3) * 0.012,
        alt: 1.18 + (num % 3) * 0.04,
        x: wrapX(u * MAP_W),
        y: clamp(v * MAP_H, 60, MAP_H - 60),
        abmCd: 0,
        intercepts: 0,
      };
      this.spaceBases.push(base);
      const msg = `🛰 [Космос] «${civ.name}» вывели на орбиту космическую базу «${base.name}» (наука +25%, лазерная ПРО)!`;
      this.addChronicle(msg, '#7ce8ff');
      this.pushNews('science', msg, Math.floor(base.x), Math.floor(base.y), false);
      return base;
    }

    launchBallisticMissile(fromCivIdx, fromTx, fromTy, toTx, toTy, warhead) {
      const civ = this.getCiv(fromCivIdx) || this.civs.find((c) => c.alive);
      const fTx = wrapX(fromTx);
      const fTy = clamp(fromTy, 14, MAP_H - 15);
      const tTx = wrapX(toTx);
      const tTy = clamp(toTy, 14, MAP_H - 15);
      const dist = Math.max(80, planetDist(fTx, fTy, tTx, tTy));
      const flightSec = clamp(3.6 + (dist / MAP_W) * 7.5, 3.8, 9.5);
      const targetCity = this.findNearestCity(tTx, tTy, 75);
      const m = {
        id: this.nextId++,
        civIdx: civ ? civ.index : -1,
        civName: civ ? civ.name : 'Орбита',
        color: civ ? civ.color : '#ff5e47',
        fromTx: fTx,
        fromTy: fTy,
        toTx: tTx,
        toTy: tTy,
        x: fTx,
        y: fTy,
        progress: 0,
        speed: 1 / flightSec,
        maxAlt: clamp(0.18 + (dist / MAP_W) * 0.45, 0.22, 0.46),
        warhead: warhead || 'thermonuclear',
        targetName: targetCity ? targetCity.name : '',
        abmChecked: false,
      };
      this.missiles.push(m);
      this.fx.push({ kind: 'shock', x: fTx, y: fTy, age: 0, life: 0.7, color: '#ffae42' });
      const msg = `🚀 [МБР] «${m.civName}» запустила баллистическую ракету${m.targetName ? ` по г. ${m.targetName}` : ''}!`;
      this.addChronicle(msg, '#ff6452');
      this.pushNews('geo', msg, Math.floor(tTx), Math.floor(tTy), true);
      return m;
    }

    stepMissilesAndSpace(dt) {
      // 1. Advance Orbiting Space Bases (3D inclined orbits + science bonus!)
      for (let i = 0; i < this.spaceBases.length; i++) {
        const b = this.spaceBases[i];
        b.phase += b.orbitSpeed * dt * 2.2;
        b.u = ((b.u + b.orbitSpeed * dt * 0.35) % 1 + 1) % 1;
        b.v = clamp(0.5 - Math.sin(b.phase) * b.inc * 0.42, 0.12, 0.88);
        b.lon = (b.u - 0.5) * Math.PI * 2;
        b.x = wrapX(b.u * MAP_W);
        b.y = b.v * MAP_H;
        if (b.abmCd > 0) b.abmCd = Math.max(0, b.abmCd - dt);
        const civ = this.getCiv(b.civIdx);
        if (civ && civ.alive) civ.science += 1.8 * dt;
      }

      // 2. Decay Laser Interception Beams
      for (let i = this.laserIntercepts.length - 1; i >= 0; i--) {
        this.laserIntercepts[i].age += dt;
        if (this.laserIntercepts[i].age >= this.laserIntercepts[i].life) this.laserIntercepts.splice(i, 1);
      }

      // 3. Advance Ballistic Missiles + Mid-Flight Orbital ABM Interception + Impact Detonation!
      for (let i = this.missiles.length - 1; i >= 0; i--) {
        const m = this.missiles[i];
        m.progress += m.speed * dt;
        const t = clamp(m.progress, 0, 1);
        const dx = wrapDX(m.fromTx, m.toTx);
        m.x = wrapX(m.fromTx + dx * t);
        m.y = m.fromTy + (m.toTy - m.fromTy) * t;

        // Mid-course Orbital ABM Laser Interception check (at apogee t ~ 0.45..0.72)
        if (!m.abmChecked && t >= 0.45 && t <= 0.75 && this.spaceBases.length) {
          m.abmChecked = true;
          const defender = this.spaceBases.find((b) => b.civIdx !== m.civIdx && b.abmCd <= 0 && planetDist(b.x, b.y, m.x, m.y) < MAP_W * 0.34);
          if (defender && Math.random() < 0.52) {
            defender.abmCd = 6.0;
            defender.intercepts++;
            this.laserIntercepts.push({
              fromTx: defender.x, fromTy: defender.y, fromAlt: defender.alt,
              toTx: m.x, toTy: m.y, toAlt: 1.0 + Math.sin(t * Math.PI) * m.maxAlt,
              color: '#5ee8ff', age: 0, life: 1.1,
            });
            this.fx.push({ kind: 'shock', x: m.x, y: m.y, age: 0, life: 0.9, color: '#5ee8ff' });
            const msg = `🛡 [Лазерная ПРО] Космобаза «${defender.name}» перехватила баллистическую ракету в стратосфере!`;
            this.addChronicle(msg, '#7ce8ff');
            this.pushNews('geo', msg, Math.floor(m.x), Math.floor(m.y), false);
            this.missiles.splice(i, 1);
            continue;
          }
        }

        if (m.progress >= 1.0) {
          // Thermonuclear / Ballistic Impact!
          this.camShake = Math.max(this.camShake, 12);
          this.flashAlpha = Math.max(this.flashAlpha, 0.72);
          const craterR = 8;
          this.terrain.impactCrater(Math.floor(m.toTx), Math.floor(m.toTy), craterR);
          this.agents.damageInRadius(m.toTx, m.toTy, craterR + 10, 145, m.civIdx);
          for (let j = this.buildings.length - 1; j >= 0; j--) {
            if (planetDist(this.buildings[j].tx, this.buildings[j].ty, m.toTx, m.toTy) < craterR + 3 && this.buildings[j].kind !== 'hall') {
              this.buildings.splice(j, 1);
            }
          }
          this.fx.push({ kind: 'shock', x: m.toTx, y: m.toTy, age: 0, life: 1.5, color: '#ff5e47' });
          this.fx.push({ kind: 'shock', x: m.toTx, y: m.toTy, age: 0, life: 0.9, color: '#fff0a8' });
          const hitCity = this.findNearestCity(m.toTx, m.toTy, 45);
          if (hitCity) {
            hitCity.loyalty = Math.max(10, hitCity.loyalty - 22);
            hitCity.ecology = Math.max(15, (hitCity.ecology || 80) - 25);
          }
          this.missiles.splice(i, 1);
        }
      }

      // 4. Autonomous Era VI Ballistic Exchanges (during wars!) & Space Base Launches
      this.icbmAutoTimer -= dt;
      if (this.icbmAutoTimer <= 0) {
        this.icbmAutoTimer = 18 + Math.random() * 14;
        for (const civ of this.civs) {
          if (!civ.alive || civ.era < 5) continue;
          // Auto-build Orbital Space Base in Era VI when civ has aether_power
          if (civ.era >= 6 && civ.unlockedTechs.has('aether_power') && this.spaceBases.length < 10) {
            const hasBase = this.spaceBases.some((b) => b.civIdx === civ.index);
            if (!hasBase && civ.iron >= 60 && civ.gold >= 50) {
              civ.iron -= 60; civ.gold -= 50;
              const cap = this.cities.find((c) => c.civIdx === civ.index);
              if (cap) this.launchSpaceBase(civ.index, cap.tx, cap.ty);
            }
          }
          // Auto ICBM strike if at war in Era VI (or Space Age)
          if (civ.enemyIdx >= 0 && (civ.era >= 6 || this.pack.hasSpaceBases) && this.missiles.length < 6 && Math.random() < 0.55) {
            const myCap = this.cities.find((c) => c.civIdx === civ.index);
            const foeCap = this.cities.find((c) => c.civIdx === civ.enemyIdx);
            if (myCap && foeCap) {
              this.launchBallisticMissile(civ.index, myCap.tx, myCap.ty, foeCap.tx, foeCap.ty, 'thermonuclear');
              break;
            }
          }
        }
      }
    }

    spawnCreature(kind, tx, ty, count, ownerCivIdx) {
      const spec = this.registry.creatures[kind] || this.registry.creatures.wolf;
      const n = count || 1;
      for (let i = 0; i < n; i++) {
        if (this.creatures.length >= 260) break;
        const sx = clamp(tx + (Math.random() - 0.5) * (n > 1 ? 14 : 3), 6, MAP_W - 7);
        const sy = clamp(ty + (Math.random() - 0.5) * (n > 1 ? 14 : 3), 6, MAP_H - 7);
        if (!spec.flying && !this.terrain.isWalkable(Math.floor(sx), Math.floor(sy))) continue;
        this.creatures.push({
          id: this.nextId++,
          kind,
          name: spec.name,
          spriteId: spec.spriteId || null,
          civIdx: ownerCivIdx !== undefined ? ownerCivIdx : -1,
          x: sx, y: sy, tx: sx, ty: sy,
          hp: spec.hp, maxHp: spec.hp,
          speed: spec.speed, dmg: spec.dmg, cd: spec.cd, attackCd: 0,
          hostile: spec.hostile, flying: spec.flying, size: spec.size, effect: spec.effect,
          timer: 1 + Math.random() * 2, facing: 1, bob: Math.random() * 6, wingPhase: Math.random() * 6,
        });
      }
    }

    // ---- TECH TREE & INFINITE ERAS ----
    getAvailableTechs(civ) {
      const out = [];
      for (const tid of Object.keys(this.registry.techs)) {
        if (civ.unlockedTechs.has(tid)) continue;
        const t = this.registry.techs[tid];
        if (t.prereq.every((p) => civ.unlockedTechs.has(p))) out.push(t);
      }
      out.sort((a, b) => a.era - b.era || a.cost - b.cost);
      return out;
    }

    pickNextTech(civ, preferredBranch) {
      const avail = this.getAvailableTechs(civ);
      if (!avail.length) { civ.currentTechId = null; return null; }
      let pick = avail[0];
      if (preferredBranch) {
        const match = avail.find((t) => t.branch === preferredBranch);
        if (match) pick = match;
      } else if (civ.pressures.plague > 20) {
        pick = avail.find((t) => t.id === 'herbalism' || t.id === 'medicine') || pick;
      } else if (civ.enemyIdx >= 0 || civ.aggression > 0.5) {
        pick = avail.find((t) => t.branch === 'military') || pick;
      } else if (civ.pressures.famine > 20) {
        pick = avail.find((t) => t.id === 'agriculture' || t.id === 'brewing') || pick;
      }
      civ.currentTechId = pick.id;
      return pick;
    }

    getCivBonus(civ, key, defaultVal) {
      let acc = defaultVal !== undefined ? defaultVal : 1.0;
      const isMul = defaultVal === undefined || defaultVal === 1.0;
      for (const tid of civ.unlockedTechs) {
        const t = this.registry.techs[tid];
        if (!t || !t.effects || t.effects[key] === undefined) continue;
        if (typeof t.effects[key] === 'boolean') return t.effects[key];
        if (isMul) acc *= t.effects[key];
        else acc += t.effects[key];
      }
      return acc;
    }

    getCivEquipTier(civ) {
      let tier = 0;
      for (const tid of civ.unlockedTechs) {
        const t = this.registry.techs[tid];
        if (t && t.effects && t.effects.equipTier > tier) tier = t.effects.equipTier;
      }
      return tier;
    }

    getUnlockedVehicles(civ) {
      const list = [];
      for (const tid of civ.unlockedTechs) {
        const t = this.registry.techs[tid];
        if (t && t.effects && t.effects.unlockVehicle && this.registry.vehicles[t.effects.unlockVehicle]) {
          list.push(this.registry.vehicles[t.effects.unlockVehicle]);
        }
      }
      return list;
    }

    syncCivEra(civ, silent) {
      const eraIds = Object.keys(this.registry.eras).map(Number).sort((a, b) => a - b);
      let newEra = civ.era;
      for (const eid of eraIds) {
        const e = this.registry.eras[eid];
        if (civ.unlockedTechs.size >= e.reqTechs && (silent || civ.pop >= e.reqPop)) {
          newEra = eid;
        }
      }
      if (newEra > civ.era) {
        civ.era = newEra;
        const e = this.registry.eras[newEra];
        civ.eraName = e.short;
        for (const b of this.buildings) if (b.civIdx === civ.index) b.tier = newEra;
        if (!silent) {
          const cap = this.cities.find((c) => c.civIdx === civ.index && c.isCapital) || this.cities.find((c) => c.civIdx === civ.index);
          if (cap) this.fx.push({ kind: 'shock', x: cap.tx, y: cap.ty, age: 0, life: 1.0, color: '#ffe38a' });
          this.addChronicle(`🏛 «${civ.name}» вступили в ${e.short} (${e.name})! Города меняют облик!`, '#ffe38a');
          this.pushSignal(`ERA UP: ${civ.name} reached Era ${e.roman} (${e.name})!`);
          this.fireTriggers('on_era_up', civ);
        }
      }
    }

    // ---- ORGANIC RELIGION FOUNDING (Adapts to World Setting OR AI-Invented Religion!) ----
    foundReligion(city, prophetSlot, customName, customTenet, customIcon, customColor, customDesc) {
      if (this.religions.length >= 10) return null;
      const civ = this.getCiv(city.civIdx);
      const templates = (this.pack && this.pack.religions && this.pack.religions.length)
        ? this.pack.religions
        : [
            { name: 'Солнечная Вера', icon: '☀', color: '#ffe38a', tenet: 'peace', desc: '+Настроение и дипломатия' },
            { name: 'Философия Разума', icon: '⚖', color: '#7ce8ff', tenet: 'science', desc: '+Наука и прогресс' },
          ];
      const tpl = templates[this.religions.length % templates.length];
      const rel = {
        id: this.religions.length + 1,
        name: customName || tpl.name,
        icon: customIcon || tpl.icon,
        color: customColor || tpl.color,
        tenet: customTenet || tpl.tenet,
        desc: customDesc || tpl.desc,
        prophet: prophetSlot >= 0 ? this.agents.names[prophetSlot] : 'Пророк',
        originCity: city.name,
        followers: 0,
      };
      this.religions.push(rel);
      if (civ && civ.religionId === 0) civ.religionId = rel.id;
      this.agents.seedReligionNear(city.tx, city.ty, 30, rel.id, 22);
      if (prophetSlot >= 0) this.agents.religionId[prophetSlot] = rel.id;
      this.fx.push({ kind: 'sunbeam', x: city.tx, y: city.ty, age: 0, life: 1.0 });
      this.addChronicle(`${rel.icon} [Новая Религия!] Пророк ${rel.prophet} основал «${rel.name}» в г. ${city.name} (${rel.desc})!`, rel.color);
      this.pushSignal(`NEW RELIGION: "${rel.name}" (${rel.tenet}) founded in ${city.name}!`);
      return rel;
    }

    // ---- REAL MIROFISH SOCIAL MEME / REVOLUTION ENGINE ----
    injectMeme(text, kind, originCityId, targetGov) {
      if (!text || !text.trim()) return null;
      const colors = { revolution: '#ff4d79', cult: '#c47dff', war: '#ff7043', peace: '#7ce8ff', science: '#7ed98b', luddite: '#ffad54' };
      const meme = {
        id: this.memes.length + 1,
        text: text.trim(),
        kind: kind || this.classifyMemeKind(text),
        color: colors[kind] || '#e3a6ff',
        virality: 0.42,
        targetGov: targetGov || (kind === 'cult' ? 'cult' : kind === 'revolution' ? 'republic' : null),
        originCityId: originCityId !== undefined ? originCityId : 0,
        infected: 0,
        age: 0,
      };
      this.memes.push(meme);
      if (this.memes.length > 10) this.memes.shift();

      // Seed the meme into 12-18 citizens in the origin city (then it physically spreads person-to-person!)
      const city = this.cities[meme.originCityId] || this.cities[0];
      if (city) {
        this.agents.seedMemeNear(city.tx, city.ty, 28, meme.id, 18);
        this.fx.push({ kind: 'shock', x: city.tx, y: city.ty, age: 0, life: 0.8, color: meme.color });
      }
      this.addChronicle(`📣 [MiroFish] В г. ${city ? city.name : 'столице'} пошёл слух: «${meme.text}»`, meme.color);
      this.pushSignal(`MIROFISH MEME: "${meme.text}" (${meme.kind})`);
      this.decisionTimer = Math.min(this.decisionTimer, 0.4);
      return meme;
    }

    classifyMemeKind(text) {
      const s = (text || '').toLowerCase();
      if (/(революц|долой|сверг|республик|свобод|бунт|восстан|коммун|хлеб)/.test(s)) return 'revolution';
      if (/(ктулх|культ|бездн|ерес|тьм|бог|сект)/.test(s)) return 'cult';
      if (/(войн|враг|меч|поход|захват|месть|арми)/.test(s)) return 'war';
      if (/(наук|паров|двигател|прогресс|тачк|изобрет|универс)/.test(s)) return 'science';
      return 'peace';
    }

    executeRevolution(city, meme) {
      const civ = this.getCiv(city.civIdx);
      if (!civ) return;
      const newGov = (meme && meme.targetGov) || (civ.government === 'monarchy' ? 'republic' : civ.government === 'republic' ? 'commune' : 'dictatorship');

      if (!city.isCapital && this.civs.length < 14) {
        // Separatist Province Revolution -> Breaks away into a brand new independent nation!
        const newName = `${REBEL_PREFIX[this.civs.length % REBEL_PREFIX.length]} ${city.name}`;
        const rebelCiv = this.createCiv({
          name: newName,
          race: civ.raceId,
          cx: city.tx,
          cy: city.ty,
          gov: newGov,
          startPop: 10,
          startTechs: Array.from(civ.unlockedTechs),
        });
        city.civIdx = rebelCiv.index;
        city.isCapital = true;
        city.loyalty = 82;
        this.terrain.claimTerritory(city.tx, city.ty, city.radius, rebelCiv.index);
        for (const b of this.buildings) if (b.cityId === city.id) b.civIdx = rebelCiv.index;
        this.agents.transferCityAgents(city.id, rebelCiv.index);
        rebelCiv.enemyIdx = civ.index;
        civ.enemyIdx = rebelCiv.index;
        this.fx.push({ kind: 'shock', x: city.tx, y: city.ty, age: 0, life: 1.1, color: '#ff4d79' });
        this.addChronicle(`🔥 [РЕВОЛЮЦИЯ!] Провинция «${city.name}» откололась от «${civ.name}» → провозглашена «${rebelCiv.name}» (${GOVERNMENTS[newGov].name})!`, '#ff4d79');
      } else {
        // Capital Regime Change Revolution!
        const oldGov = GOVERNMENTS[civ.government] ? GOVERNMENTS[civ.government].name : civ.government;
        civ.government = newGov;
        civ.ideology = GOVERNMENTS[newGov].name;
        civ.dynastyClan = CE.pickClan();
        civ.dynastyGen = 1;
        this.electRuler(civ);
        city.loyalty = 78;
        this.agents.boostMoodInCity(city.id, 24);
        this.agents.clearMemeInCity(city.id, meme ? meme.id : -1);
        this.fx.push({ kind: 'shock', x: city.tx, y: city.ty, age: 0, life: 1.1, color: '#ff4d79' });
        this.addChronicle(`🔥 [РЕВОЛЮЦИЯ!] В «${civ.name}» свергли строй (${oldGov} → ${GOVERNMENTS[newGov].icon} ${GOVERNMENTS[newGov].name})!`, '#ff4d79');
      }
      this.fireTriggers('on_revolution', civ);
      this.pushSignal(`REVOLUTION in ${city.name}: government changed to ${newGov}!`);
    }

    electRuler(civ) {
      const slot = this.agents.findBestRulerCandidate(civ.index, civ.rulerSlot);
      if (slot >= 0) {
        civ.rulerSlot = slot;
        this.agents.promoteToRuler(slot, civ);
      } else {
        civ.rulerSlot = -1;
      }
    }

    // ---- BUILDING PLANNER & VEHICLES (Carts, Steam Cars, Armored Cars, Airships, Mechs!) ----
    planNextBuilding(civ) {
      const inProg = this.buildings.filter((b) => b.civIdx === civ.index && b.progress < 1).length;
      if (inProg >= 4) return null;
      const myCities = this.cities.filter((c) => c.civIdx === civ.index);
      if (!myCities.length) return null;
      const city = myCities[(Math.random() * myCities.length) | 0];
      const cnt = civ.counts;

      const order = [];
      if (civ.pop >= civ.popCap - 35) order.push('house');
      if (cnt.farm < Math.min(10, 2 + myCities.length * 2 + civ.era)) order.push('farm');
      if (cnt.quarry < Math.min(3, myCities.length + 1)) order.push('quarry');
      if (civ.unlockedTechs.has('bronze_work') && cnt.mine < Math.min(5, myCities.length * 2 + 1)) order.push('mine');
      if (civ.unlockedTechs.has('brewing') && cnt.tavern < Math.min(3, myCities.length + 1)) order.push('tavern');
      if (civ.unlockedTechs.has('herbalism') && cnt.infirmary < Math.min(3, myCities.length + 1)) order.push('infirmary');
      if (civ.unlockedTechs.has('iron_forging') && cnt.smithy < Math.min(3, myCities.length + 1)) order.push('smithy');
      if (cnt.market < Math.min(3, myCities.length + 1)) order.push('market');
      if (cnt.barracks < Math.min(3, myCities.length + 1)) order.push('barracks');
      if (civ.unlockedTechs.has('writing') && cnt.theater < Math.min(3, myCities.length + 1)) order.push('theater');
      if (civ.unlockedTechs.has('philosophy') && cnt.academy < Math.min(4, myCities.length + 2)) order.push('academy');
      if (civ.unlockedTechs.has('steam_engine') && cnt.factory < Math.min(6, myCities.length * 2 + 1)) order.push('factory');
      if (civ.unlockedTechs.has('steam_engine') && (cnt.oil_rig || 0) < Math.min(2, myCities.length)) order.push('oil_rig');
      if (civ.unlockedTechs.has('submarines') && (cnt.sub_pen || 0) < 1) order.push('sub_pen');
      // Also build ANY custom AI-invented buildings unlocked for this world!
      for (const bid of Object.keys(this.registry.buildings)) {
        const bSpec = this.registry.buildings[bid];
        if (bSpec.aiCreated && (!bSpec.reqTech || civ.unlockedTechs.has(bSpec.reqTech)) && (cnt[bid] || 0) < 2) {
          order.unshift(bid);
        }
      }
      if (civ.unlockedTechs.has('fortification') && cnt.tower < Math.min(8, myCities.length * 3)) order.push('tower');
      if (civ.unlockedTechs.has('masonry') && cnt.wall < Math.min(18, myCities.length * 8)) order.push('wall');
      if (civ.unlockedTechs.has('aether_power') && cnt.wonder < 1) order.push('wonder');
      if (cnt.temple < Math.min(2, myCities.length)) order.push('temple');
      if (cnt.house < myCities.length * 24) order.push('house');

      for (const kind of order) {
        const spec = this.registry.buildings[kind];
        if (!spec) continue;
        if (civ.wood < spec.wood || civ.stone < spec.stone || civ.iron < spec.iron || civ.gold < spec.gold) continue;
        const spot = this.findBuildSpot(city, kind);
        if (!spot) continue;
        civ.wood -= spec.wood; civ.stone -= spec.stone; civ.iron -= spec.iron; civ.gold -= spec.gold;
        return this.addBuilding(civ.index, city.id, kind, spot.tx, spot.ty, 0.08);
      }
      return null;
    }

    // SimCity Grid-Aligned City Spot Picker (residential blocks, industrial downwind, civic plaza, rail stations!)
    findSimCitySpot(city, kind) {
      return this.findBuildSpot(city, kind);
    }

    findWaterNear(cx, cy, minR, maxR) {
      const lo = minR || 6, hi = maxR || 55;
      for (let r = lo; r <= hi; r += 3) {
        for (let a = 0; a < 24; a++) {
          const ang = (a / 24) * Math.PI * 2;
          const x = wrapX(Math.round(cx + Math.cos(ang) * r));
          const y = clamp(Math.round(cy + Math.sin(ang) * r), 10, MAP_H - 11);
          if (this.terrain.isWater(x, y)) return { tx: x, ty: y };
        }
      }
      return null;
    }

    findBuildSpot(city, kind) {
      const bSpec = this.registry.buildings[kind];
      if (bSpec && bSpec.onWater) return this.findWaterNear(city.tx, city.ty, 8, 46);
      if (kind === 'dock' || (bSpec && bSpec.onCoast)) return this.terrain.findCoastNear(city.tx, city.ty);
      if (kind === 'mine') {
        const dep = this.findDepositNear(city.tx, city.ty, 75);
        if (dep) return dep;
      }
      // SimCity Zoning Offsets (grid-snapped to 3-tile blocks along city avenues!)
      const zoneBias = kind === 'factory' || kind === 'smithy' ? [12, 6]
        : kind === 'station' ? [10, -8]
        : kind === 'wonder' ? [-12, -10]
        : kind === 'farm' ? [-14, 10]
        : [0, 0];

      const minR = kind === 'wall' ? 24 : kind === 'tower' ? 19 : 3;
      const maxR = kind === 'wall' ? 30 : kind === 'quarry' ? 48 : 34;
      for (let k = 0; k < 34; k++) {
        const a = Math.random() * Math.PI * 2;
        const r = minR + Math.random() * (maxR - minR);
        // Snap civic/residential/industrial plots to a clean 3-tile SimCity street grid!
        let ox = Math.cos(a) * r + zoneBias[0] * 0.45;
        let oy = Math.sin(a) * r + zoneBias[1] * 0.45;
        if (kind !== 'wall' && kind !== 'quarry' && kind !== 'farm') {
          ox = Math.round(ox / 3) * 3;
          oy = Math.round(oy / 3) * 3;
        }
        const tx = wrapX(Math.round(city.tx + ox));
        const ty = clamp(Math.round(city.ty + oy), 6, MAP_H - 7);
        if (!this.terrain.isWalkable(tx, ty)) continue;
        if (kind === 'quarry' && this.terrain.height[this.terrain.idx(tx, ty)] < 130) continue;
        if (!this.buildings.some((b) => planetDist(b.tx, b.ty, tx, ty) < (kind === 'wall' ? 3.2 : 4.2))) {
          // Connect block smoothly to adjacent street!
          if (kind === 'house' || kind === 'factory' || kind === 'theater' || kind === 'academy' || kind === 'station') {
            this.terrain.buildRoad(tx, ty + 2, ROADS.DIRT);
          }
          return { tx, ty };
        }
      }
      return null;
    }

    findDepositNear(cx, cy, maxR) {
      let best = null, bestD = maxR || 75;
      const y0 = clamp(cy - bestD, 4, MAP_H - 5), y1 = clamp(cy + bestD, 4, MAP_H - 5);
      for (let y = y0; y <= y1; y += 2) {
        for (let dx = -bestD; dx <= bestD; dx += 2) {
          const x = wrapX(cx + dx);
          const dep = this.terrain.deposits[y * MAP_W + x];
          if (dep === 0 || !this.terrain.isWalkable(x, y)) continue;
          const d = Math.hypot(dx, y - cy);
          if (d < bestD && !this.buildings.some((b) => planetDist(b.tx, b.ty, x, y) < 4)) {
            bestD = d; best = { tx: x, ty: y, deposit: dep };
          }
        }
      }
      return best;
    }

    tryFoundColony(civ) {
      const myCities = this.cities.filter((c) => c.civIdx === civ.index);
      if (myCities.length >= 3 || this.cities.length >= 32 || civ.wood < 55 || civ.pop < 70) return null;
      const cap = myCities[0];
      for (let k = 0; k < 35; k++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 75 + Math.random() * 140;
        const tx = wrapX(Math.round(cap.tx + Math.cos(ang) * dist));
        const ty = clamp(Math.round(cap.ty + Math.sin(ang) * dist), 60, MAP_H - 60);
        if (!this.terrain.isWalkable(tx, ty)) continue;
        const h = this.terrain.height[this.terrain.idx(tx, ty)];
        if (h < this.terrain.seaLevel + 10 || h > 176) continue;
        if (this.cities.some((c) => planetDist(c.tx, c.ty, tx, ty) < 64)) continue;
        civ.wood -= 55;
        const colName = `${civ.name.split(' ')[0]}-Град ${myCities.length + 1}`;
        const city = this.createCity(civ, tx, ty, colName, false);
        for (let i = 0; i < 16; i++) this.agents.spawn(civ.index, city.id, wrapX(tx + (Math.random() - 0.5) * 10), ty + (Math.random() - 0.5) * 10);
        // Immediately connect colony to capital with a road or railway!
        const roadT = civ.hasTech('steam_engine') ? ROADS.RAIL : civ.era >= 3 ? ROADS.PAVED : ROADS.DIRT;
        this.logistics.connectCities(this, cap, city, roadT, 'iron');
        this.addChronicle(`⛺ «${civ.name}» основали новую провинцию «${colName}»!`, civ.color);
        return city;
      }
      return null;
    }

    spawnVehicleForCiv(civ, forcedKind, freeSpawn) {
      if (this.vehicles.length >= (CE.MAX_VEHICLES || 130)) return null;
      let spec = forcedKind ? this.registry.vehicles[forcedKind] : null;
      if (!spec) {
        const unlocked = this.getUnlockedVehicles(civ);
        // Also allow AI-created vehicles & naval/submarines unlocked by era
        if (civ.era >= 3 && !unlocked.some((v) => v.id === 'galleon') && this.registry.vehicles.galleon) unlocked.push(this.registry.vehicles.galleon);
        if (civ.era >= 5 && !unlocked.some((v) => v.id === 'cargo_ship') && this.registry.vehicles.cargo_ship) unlocked.push(this.registry.vehicles.cargo_ship);
        if (!unlocked.length) return null;
        const isWar = civ.enemyIdx >= 0;
        const pool = isWar ? unlocked.filter((v) => v.combat).concat(unlocked) : unlocked;
        spec = pool[(Math.random() * pool.length) | 0];
      }
      if (!spec) return null;
      if (!freeSpawn && (civ.iron < spec.costIron || civ.wood < spec.costWood || civ.coal < spec.costCoal)) return null;

      const myCities = this.cities.filter((c) => c.civIdx === civ.index);
      if (!myCities.length) return null;
      const startCity = myCities[(Math.random() * myCities.length) | 0];

      const dom = spec.domain || (spec.flying ? 'air' : 'land');
      const isNaval = dom === 'sea' || dom === 'submerged';

      let startPos = { tx: startCity.tx, ty: startCity.ty };
      if (isNaval) {
        const waterStart = this.findWaterNear(startCity.tx, startCity.ty, 6, 48);
        if (!waterStart) return null; // Landlocked city cannot spawn submarines/ships!
        startPos = waterStart;
      }

      let destCity = null;
      if (civ.enemyIdx >= 0 && spec.combat) {
        destCity = this.cities.find((c) => c.civIdx === civ.enemyIdx);
      } else {
        const others = this.cities.filter((c) => c.id !== startCity.id && c.civIdx !== civ.enemyIdx);
        if (others.length) destCity = others[(Math.random() * others.length) | 0];
      }
      if (!destCity) destCity = startCity;

      let targetPos = { tx: destCity.tx, ty: destCity.ty };
      if (isNaval) {
        const waterEnd = this.findWaterNear(destCity.tx, destCity.ty, 6, 54);
        if (waterEnd) targetPos = waterEnd;
        else {
          // Patrol open ocean!
          const patrol = this.findWaterNear(startPos.tx + (Math.random() - 0.5) * 260, clamp(startPos.ty + (Math.random() - 0.5) * 140, 60, MAP_H - 60), 4, 80);
          if (patrol) targetPos = patrol;
        }
      }

      if (!freeSpawn) {
        civ.iron -= spec.costIron; civ.wood -= spec.costWood; civ.coal -= spec.costCoal;
      }

      const v = {
        id: this.nextId++,
        civIdx: civ.index,
        kind: spec.id,
        name: spec.name,
        domain: dom,
        spriteId: spec.spriteId,
        color: civ.color,
        x: startPos.tx, y: startPos.ty,
        tx: targetPos.tx, ty: targetPos.ty,
        destCityId: destCity.id,
        speed: spec.speed,
        flying: dom === 'air' || dom === 'orbit' || Boolean(spec.flying),
        stealth: dom === 'submerged' || Boolean(spec.stealth),
        submerged: dom === 'submerged',
        combat: Boolean(spec.combat),
        cargo: spec.cargo || 40,
        hp: spec.hp, maxHp: spec.hp,
        dmg: spec.dmg,
        behaviors: Array.isArray(spec.behaviors) ? spec.behaviors : [],
        attackCd: 0,
        sonarCd: 0,
        mineCd: 0,
        facing: wrapDX(startPos.tx, targetPos.tx) >= 0 ? 1 : -1,
        carryingDisease: this.cities[startCity.id] && civ.sick > 8 ? 3 : 0,
        carryingMeme: 0,
      };
      this.vehicles.push(v);
      return v;
    }

    launchShip(civ, destCity, isWar) {
      if (this.ships.length >= 24) return;
      const dockA = this.buildings.find((b) => b.civIdx === civ.index && b.kind === 'dock' && b.progress >= 1);
      const dockB = this.buildings.find((b) => b.cityId === destCity.id && b.kind === 'dock' && b.progress >= 1);
      const start = dockA || this.terrain.findCoastNear(this.cities.find((c) => c.civIdx === civ.index).tx, this.cities.find((c) => c.civIdx === civ.index).ty);
      const dest = dockB || this.terrain.findCoastNear(destCity.tx, destCity.ty);
      if (!start || !dest) return;
      this.ships.push({
        civ: civ.index,
        fromCiv: civ.index,
        toCiv: destCity.civIdx,
        destCityId: destCity.id,
        isWar,
        hp: 100,
        x: start.tx, y: start.ty,
        tx: dest.tx, ty: dest.ty,
        color: civ.color,
        carryingDisease: civ.sick > 6 && !this.cities.find((c) => c.civIdx === civ.index && c.quarantine) ? 3 : 0,
      });
    }

    fireTriggers(eventName, civ, x, y) {
      for (const tr of this.registry.triggers) {
        if (tr.event !== eventName) continue;
        if (Math.random() > tr.chance) continue;
        const pos = x !== undefined ? { tx: Math.floor(x), ty: Math.floor(y) } : this.resolveRegion('random_city');
        if (tr.effect === 'spawn_undead') this.spawnCreature('undead', pos.tx, pos.ty, tr.params.count || 3);
        else if (tr.effect === 'spawn_creature') this.spawnCreature(tr.params.kind || 'troll', pos.tx, pos.ty, tr.params.count || 1);
        else if (tr.effect === 'spread_biome') this.terrain.paintBiome(pos.tx, pos.ty, 14, tr.params.biome !== undefined ? tr.params.biome : 4);
        else if (tr.effect === 'madness_burst') this.agents.applyAreaEffect('madness', pos.tx, pos.ty, 18);
        else if (tr.effect === 'plague_outbreak') this.agents.applyAreaEffect('plague', pos.tx, pos.ty, 18, 3);
        else if (tr.effect === 'tech_surge' && civ) { civ.techProgress += 45; }
      }
    }

    resolveRegion(region) {
      const map = {
        center: { tx: Math.round(MAP_W * 0.53), ty: Math.round(MAP_H * 0.34) },
        west: { tx: Math.round(MAP_W * 0.22), ty: Math.round(MAP_H * 0.34) },
        east: { tx: Math.round(MAP_W * 0.78), ty: Math.round(MAP_H * 0.36) },
        north: { tx: Math.round(MAP_W * 0.55), ty: Math.round(MAP_H * 0.20) },
        south: { tx: Math.round(MAP_W * 0.54), ty: Math.round(MAP_H * 0.62) },
        nw: { tx: Math.round(MAP_W * 0.20), ty: Math.round(MAP_H * 0.26) },
        ne: { tx: Math.round(MAP_W * 0.80), ty: Math.round(MAP_H * 0.28) },
        sw: { tx: Math.round(MAP_W * 0.30), ty: Math.round(MAP_H * 0.66) },
        se: { tx: Math.round(MAP_W * 0.86), ty: Math.round(MAP_H * 0.70) },
      };
      if (region && map[region]) return this.terrain.findLandNear(map[region].tx, map[region].ty, 85);
      if (this.cities.length) {
        const c = this.cities[(Math.random() * this.cities.length) | 0];
        return { tx: c.tx, ty: c.ty };
      }
      return this.terrain.findLandNear(MAP_W >> 1, MAP_H >> 1, 90);
    }

    // ---- TRUE AI WORLD GENESIS (Rewrites Races, Empires, Religions, Resources, Buildings, Fleet, Techs & Wonders from Global Prompt!) ----
    applyWorldGenesis(genesis, globalPromptText) {
      if (!genesis || typeof genesis !== 'object') return;
      if (globalPromptText) this.globalPrompt = String(globalPromptText).trim();
      if (genesis.world_name) this.registry.settingName = String(genesis.world_name).slice(0, 34);

      // 1. Register custom races & resources first
      if (Array.isArray(genesis.races)) {
        for (const rc of genesis.races) this.registry.registerRace(rc);
      }
      if (Array.isArray(genesis.resources)) {
        for (const r of genesis.resources) this.registry.registerResource(r);
      }

      // 2. Adapt active civilizations & capitals to the AI-invented world setting!
      if (Array.isArray(genesis.civilizations) && genesis.civilizations.length) {
        for (let i = 0; i < Math.min(this.civs.length, genesis.civilizations.length); i++) {
          const spec = genesis.civilizations[i];
          const civ = this.civs[i];
          if (!spec || !civ) continue;
          if (spec.name) civ.name = spec.name;
          if (spec.color) civ.color = spec.color;
          if (spec.gov && GOVERNMENTS[spec.gov]) civ.government = spec.gov;
          if (spec.ideology) civ.ideology = spec.ideology;
          if (spec.race && this.registry.races[spec.race]) {
            civ.raceId = spec.race;
            civ.race = this.registry.races[spec.race];
          }
          const cap = this.cities.find((c) => c.civIdx === civ.index && c.isCapital);
          if (cap && spec.capital) cap.name = spec.capital;
        }
        this.terrain.bakeAllPlanetRgba(this.civs);
      }

      // 3. Seed AI-invented religions tailored to the Global Prompt (no forced fantasy defaults!)
      if (Array.isArray(genesis.religions)) {
        for (let i = 0; i < Math.min(genesis.religions.length, this.cities.length); i++) {
          const r = genesis.religions[i];
          if (r && r.name) this.foundReligion(this.cities[i], -1, r.name, r.tenet || 'peace', r.icon || '🕯', r.color || '#ffe38a', r.desc || 'Вера этого мира');
        }
      }

      // 4. Delegate new_buildings, new_wonders, new_vehicles (ships/submarines/aircraft!), new_creatures, new_techs, world_rules & actions to applyDirectorPlan!
      this.applyDirectorPlan(genesis);
      this.addChronicle(`🌌 [WorldGenesis] Мир пересобран по глобальному промпту: «${this.registry.settingName}»!`, '#7ce8ff');
    }

    // ---- EXECUTE LIVE SYSTEM-2 AI DIRECTOR / INVENTOR / ASSET PAINTER MUTATION PLAN! ----
    applyDirectorPlan(plan) {
      if (!plan || typeof plan !== 'object') return;
      // Auto-normalize if LLM returned a bare JS mechanic object at top level ({id, name, code})!
      if (typeof plan.code === 'string' && !Array.isArray(plan.new_js_mechanics)) {
        plan = {
          title: plan.title || plan.name || 'Новая JS-механика от ИИ',
          chronicle: plan.chronicle || plan.desc || `Подключена живая JS-механика «${plan.name || plan.id}»!`,
          new_js_mechanics: [plan],
        };
      }
      const title = plan.title || plan.name || plan.world_name || 'Поворот Истории';
      if (plan.chronicle) this.addChronicle(`🎬 [Режиссёр · ${title}] ${plan.chronicle}`, '#ff9ec7');

      // 1. Register AI-Invented Pixel Art Sprites, Resources, Races, Buildings, Wonders, Vehicles, Creatures, Techs, Eras & Triggers!
      if (Array.isArray(plan.new_sprites)) {
        for (const sp of plan.new_sprites) this.registry.compileSpriteGrid(sp.id, sp.grid, sp.palette);
      }
      if (Array.isArray(plan.new_resources)) {
        for (const r of plan.new_resources) this.registry.registerResource(r);
      }
      if (Array.isArray(plan.new_races)) {
        for (const rc of plan.new_races) this.registry.registerRace(rc);
      }
      if (Array.isArray(plan.new_buildings)) {
        for (const b of plan.new_buildings) {
          b.aiCreated = true;
          const regB = this.registry.registerBuilding(b);
          if (regB && this.cities.length) {
            const c = this.cities[0];
            const spot = this.findBuildSpot(c, regB.id);
            if (spot) this.addBuilding(c.civIdx, c.id, regB.id, spot.tx, spot.ty, 1);
            this.addChronicle(`🏗 [ИИ-Здание] Построено новое сооружение «${regB.name}»${regB.onWater ? ' прямо в океане!' : '!'}`, '#7ce8ff');
          }
        }
      }
      if (Array.isArray(plan.new_sciences) && this.civs.length) {
        const top = this.civs[0];
        if (!top.sciences) top.sciences = new Set();
        for (const sc of plan.new_sciences) {
          if (!sc || !sc.name) continue;
          const sid = sc.id || `sci_ai_${this.nextId++}`;
          top.sciences.add(sid);
          const entry = { id: sid, name: sc.name, icon: sc.icon || '🔬', bonus: sc.bonus || 'прорыв эпохи', era: top.era, civName: top.name, year: Math.floor(this.year), aiCreated: true };
          this.discoveredSciences.unshift(entry);
          this.addChronicle(`${entry.icon} [ИИ-Наука] В «${top.name}» открыта новая дисциплина «${entry.name}» (${entry.bonus})!`, '#7ce8ff');
        }
      }
      if (Array.isArray(plan.new_wonders)) {
        for (const wn of plan.new_wonders) {
          wn.aiCreated = true;
          const regW = this.registry.registerWonder(wn);
          if (regW && this.cities.length) this.startWonder(this.cities[0].civIdx, this.cities[0].id, regW.id);
        }
      }
      if (Array.isArray(plan.new_vehicles)) {
        for (const v of plan.new_vehicles) {
          v.aiCreated = true;
          const regV = this.registry.registerVehicle(v);
          if (regV && this.civs.length) {
            // Immediately launch 2 examples of the newly invented ship/submarine/aircraft/vehicle!
            for (let k = 0; k < Math.min(2, this.civs.length); k++) {
              this.spawnVehicleForCiv(this.civs[k], regV.id, true);
            }
            const domLbl = regV.domain === 'submerged' ? 'подводная лодка' : regV.domain === 'sea' ? 'корабль' : regV.domain === 'air' ? 'авиация' : regV.domain === 'orbit' ? 'орбитальный аппарат' : 'техника';
            this.registry.activeMechanics.unshift(`${regV.name} (${domLbl})`);
            if (this.registry.activeMechanics.length > 8) this.registry.activeMechanics.pop();
          }
        }
      }
      if (Array.isArray(plan.new_creatures)) {
        for (const c of plan.new_creatures) {
          c.aiCreated = true;
          this.registry.registerCreature(c);
        }
      }
      if (Array.isArray(plan.new_techs)) {
        for (const t of plan.new_techs) {
          t.aiCreated = true;
          const reg = this.registry.registerTech(t);
          if (reg) {
            this.addChronicle(`💡 [ИИ-Изобретение] Новая технология «${reg.icon} ${reg.name}»: ${reg.desc}`, '#7ce8ff');
            // Optionally grant directly to target civ or top science civ so player sees it immediately!
            if (t.grant_to_top_civ && this.civs.length) {
              const top = this.civs.slice().sort((a, b) => b.unlockedTechs.size - a.unlockedTechs.size)[0];
              if (top) {
                top.unlockedTechs.add(reg.id);
                this.syncCivEra(top);
                if (reg.effects && reg.effects.unlockVehicle) {
                  top.iron += 60; top.wood += 40; top.coal += 40;
                  this.spawnVehicleForCiv(top);
                }
              }
            }
          }
        }
      }
      if (plan.new_era) {
        const e = this.registry.registerEra(plan.new_era);
        if (e) this.addChronicle(`🚀 Открыта новая бесконечная эпоха: ${e.short} (${e.name})!`, '#ffe38a');
      }
      if (plan.new_religion && this.cities.length) {
        const nr = plan.new_religion;
        const c = this.cities[nr.city_id || 0] || this.cities[0];
        this.foundReligion(c, -1, nr.name, nr.tenet || 'peace', nr.icon || '🕯', nr.color || '#ffe38a', nr.desc || 'Вера, рождённая ходом истории');
      }
      if (Array.isArray(plan.new_triggers)) {
        for (const tr of plan.new_triggers) this.registry.registerTrigger(tr);
      }
      if (Array.isArray(plan.new_js_mechanics) && this.modSandbox && this.modSandbox.enabled) {
        for (const jm of plan.new_js_mechanics) {
          this.modSandbox.install(jm);
        }
      }

      // 2. Live World Rules
      if (plan.world_rules && typeof plan.world_rules === 'object') {
        const wr = plan.world_rules;
        if (typeof wr.gather_mul === 'number') this.rules.gatherMul = clamp(wr.gather_mul, 0.3, 3.5);
        if (typeof wr.science_mul === 'number') this.rules.scienceMul = clamp(wr.science_mul, 0.3, 4.0);
        if (typeof wr.monster_wave_interval === 'number') {
          this.rules.monsterWaveInterval = wr.monster_wave_interval > 0 ? clamp(wr.monster_wave_interval, 5, 25) : 0;
          this.rules.monsterWaveCd = this.rules.monsterWaveInterval > 0 ? 3.0 : 0;
        }
        if (wr.monster_wave_kind) this.rules.monsterWaveKind = wr.monster_wave_kind;
        if (typeof wr.madness_drift === 'number') this.rules.madnessDrift = clamp(wr.madness_drift, 0, 1);
        if ('climate_drift' in wr) this.rules.climateDrift = wr.climate_drift || null;
        if (wr.active_law_label !== undefined) this.rules.activeLawLabel = wr.active_law_label || null;
        if (typeof wr.sea_level_delta === 'number' && wr.sea_level_delta !== 0) {
          this.terrain.adjustSeaLevel(clamp(wr.sea_level_delta, -20, 20));
        }
      }

      // 3. MiroFish Meme Injection
      if (plan.mirofish_meme) {
        const m = typeof plan.mirofish_meme === 'string' ? { text: plan.mirofish_meme } : plan.mirofish_meme;
        this.injectMeme(m.text, m.kind, m.city_id || 0, m.target_gov);
      }

      // 4. Immediate Map & Diplomacy Actions
      let newCiv = null;
      const actions = Array.isArray(plan.actions) ? plan.actions : [];
      for (const act of actions) {
        if (!act || !act.type) continue;
        const pos = this.resolveRegion(act.region);
        if (act.type === 'paint_biome') {
          const bMap = { meadow: 0, enchanted: 1, desert: 2, tundra: 3, cursed: 4 };
          if (act.biome in bMap) this.terrain.paintBiome(pos.tx, pos.ty, act.radius || 46, bMap[act.biome]);
        } else if (act.type === 'spawn_faction' && this.civs.length < 14) {
          newCiv = this.createCiv({
            name: act.name || 'Тайный Культ',
            race: act.race,
            color: act.color || '#2ce6a8',
            gov: act.gov || 'cult',
            ideology: act.ideology || 'Культ Бездны',
            cx: pos.tx, cy: pos.ty,
            startPop: clamp(act.pop || 48, 18, 90),
            aggression: 0.88,
          });
          this.addChronicle(`🌀 Восстала новая держава: «${newCiv.name}» (${newCiv.ideology})!`, newCiv.color);
        } else if (act.type === 'spawn_monster') {
          this.spawnCreature(act.kind || 'troll', pos.tx, pos.ty, clamp(act.count || 2, 1, 20));
        } else if (act.type === 'trigger_event') {
          this.applyGodPower(act.event, pos.tx, pos.ty);
        } else if (act.type === 'diplomacy') {
          const alive = this.civs.filter((c) => c.alive && c.pop > 0);
          if (act.mode === 'world_war') this.triggerWorldWar();
          else if (act.mode === 'world_peace') { for (const c of alive) c.enemyIdx = -1; }
          else if (act.mode === 'grand_alliance' && alive.length >= 2) {
            const al = { id: 'al_' + (this.alliances.length + 1), name: act.alliance_name || 'Великий Союз', members: alive.map((c) => c.index) };
            this.alliances.push(al);
            for (const c of alive) { c.allianceId = al.id; c.enemyIdx = -1; }
          } else if (act.mode === 'war_against_new' && newCiv) {
            const others = alive.filter((c) => c.index !== newCiv.index);
            const al = { id: 'al_coal_' + (this.alliances.length + 1), name: 'Коалиция Света', members: others.map((c) => c.index) };
            this.alliances.push(al);
            for (const c of others) { c.allianceId = al.id; c.enemyIdx = newCiv.index; }
            if (others.length) newCiv.enemyIdx = others[0].index;
          }
        }
      }

      this.directorHistory.unshift({ year: Math.floor(this.year), title });
      if (this.directorHistory.length > 12) this.directorHistory.pop();
    }

    // ---- GOD SANDBOX & TERRAFORMING TOOLS ----
    applyGodPower(power, tx, ty) {
      if (!this.terrain.inBounds(tx, ty)) return;
      const r = Math.round(12 * this.brushScale);

      // Heightmap, Fluid Physics, Transport Tycoon & Weather Tools!
      if (power === 'raise') { this.terrain.sculptHeight(tx, ty, r, 24); return; }
      if (power === 'lower') { this.terrain.sculptHeight(tx, ty, r, -24); return; }
      if (power === 'flatten') { this.terrain.flattenPlateau(tx, ty, r); return; }
      if (power === 'canal') { this.terrain.digCanal(tx, ty, Math.max(4, r * 0.5)); return; }
      if (power === 'road') { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) this.terrain.buildRoad(tx + dx, ty + dy, ROADS.PAVED); return; }
      if (power === 'rail') { this.terrain.buildRoad(tx, ty, ROADS.RAIL); this.terrain.buildRoad(tx + 1, ty, ROADS.RAIL); return; }
      if (power === 'bridge') { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) this.terrain.buildRoad(tx + dx, ty + dy, ROADS.BRIDGE); return; }
      if (power === 'cyclone') { const c = this.weather.spawnCycloneAt(tx, ty, 4); this.addChronicle(`🌀 Над планетой раскрутился тропический ураган Кат.${c.category}!`, '#7ce8ff'); return; }
      if (power === 'wonder') {
        const near = this.findNearestCity(tx, ty, 160) || this.cities[0];
        if (near) this.startWonder(near.civIdx, near.id);
        return;
      }
      if (power === 'archaeology') {
        const site = this.spawnArchSite(tx, ty);
        if (site) this.addChronicle(`${site.icon} На карте обнаружен древний памятник: «${site.name}»!`, '#ffd654');
        return;
      }
      if (power === 'flood') { this.terrain.spawnFloodWave(tx, ty, r * 1.4); this.addChronicle('🌊 Волна наводнения хлынула в долины и низины!', '#5ec2ff'); return; }
      if (power === 'volcano') { this.terrain.createVolcano(tx, ty); this.camShake = 9; this.addChronicle('🌋 Проснулся вулкан — раскалённая лава стекает по склонам!', '#ff6e26'); return; }
      if (power === 'meteor') { this.terrain.spawnMeteor(tx, ty, Math.round(10 * this.brushScale)); this.addChronicle('☄ Огненный метеорит пробил атмосферу!', '#ff8838'); return; }
      if (power === 'tornado') { this.terrain.spawnTornado(tx, ty); this.addChronicle('🌪 Мощный торнадо обрушился на континент!', '#a4d4f5'); return; }
      if (power === 'forest') { this.terrain.plantForest(tx, ty, r); return; }

      const bMap = { biome_meadow: 0, biome_enchanted: 1, biome_desert: 2, biome_tundra: 3, biome_cursed: 4 };
      if (power in bMap) { this.terrain.paintBiome(tx, ty, r * 1.3, bMap[power]); return; }

      // Spawners
      if (power === 'spawn_civ') {
        const raceKeys = Object.keys(this.registry.races);
        const rId = raceKeys[(this.civs.length) % raceKeys.length];
        const nc = this.createCiv({ race: rId, cx: tx, cy: ty, startPop: 44, gov: 'monarchy' });
        this.addChronicle(`🏛 Основана новая цивилизация «${nc.name}»!`, nc.color);
        return;
      }
      if (power === 'spawn_people') {
        const nearCity = this.findNearestCity(tx, ty, 120) || this.cities[0];
        if (!nearCity) return;
        const cnt = Math.round(45 * this.brushScale);
        for (let i = 0; i < cnt; i++) this.agents.spawn(nearCity.civIdx, nearCity.id, tx + (Math.random() - 0.5) * 16, ty + (Math.random() - 0.5) * 16);
        this.fx.push({ kind: 'shock', x: tx, y: ty, age: 0, life: 0.6, color: '#7ed98b' });
        return;
      }
      if (power === 'spawn_army') {
        const nearCity = this.findNearestCity(tx, ty, 120) || this.cities[0];
        if (!nearCity) return;
        const cmd = this.agents.spawn(nearCity.civIdx, nearCity.id, tx, ty, ROLES.KNIGHT, 26);
        for (let i = 0; i < Math.round(24 * this.brushScale); i++) {
          const s = this.agents.spawn(nearCity.civIdx, nearCity.id, tx + (Math.random() - 0.5) * 12, ty + (Math.random() - 0.5) * 12, i % 3 === 0 ? ROLES.RANGED : ROLES.WARRIOR, 22);
          if (s >= 0 && cmd >= 0) this.agents.leaderSlot[s] = cmd;
        }
        this.fx.push({ kind: 'shock', x: tx, y: ty, age: 0, life: 0.6, color: '#ffd166' });
        return;
      }
      if (power === 'spawn_dragon') { this.spawnCreature('dragon', tx, ty, 1); this.camShake = 6; return; }
      if (power === 'spawn_trex') {
        this.spawnCreature('trex', tx, ty, 1);
        this.spawnCreature('triceratops', tx + 6, ty + 4, 2);
        this.spawnCreature('pterodactyl', tx - 5, ty - 5, 2);
        this.camShake = 5;
        return;
      }
      if (power === 'icbm') {
        // Launch an intercontinental ballistic missile from the farthest capital to (tx, ty)!
        let launchCity = null, bestD = -1;
        for (let i = 0; i < this.cities.length; i++) {
          const d = planetDist(this.cities[i].tx, this.cities[i].ty, tx, ty);
          if (d > bestD) { bestD = d; launchCity = this.cities[i]; }
        }
        const fTx = launchCity ? launchCity.tx : wrapX(tx + Math.floor(MAP_W * 0.42));
        const fTy = launchCity ? launchCity.ty : clamp(MAP_H - ty, 80, MAP_H - 80);
        this.launchBallisticMissile(launchCity ? launchCity.civIdx : 0, fTx, fTy, tx, ty, 'thermonuclear');
        return;
      }
      if (power === 'space_base') {
        const nearCity = this.findNearestCity(tx, ty, 180) || this.cities[0];
        const civIdx = nearCity ? nearCity.civIdx : 0;
        if (nearCity) {
          const spot = this.findSimCitySpot(nearCity, 'spaceport') || { tx, ty };
          this.addBuilding(civIdx, nearCity.id, 'spaceport', spot.tx, spot.ty, 1);
        }
        this.launchSpaceBase(civIdx, tx, ty);
        this.fx.push({ kind: 'sunbeam', x: tx, y: ty, age: 0, life: 1.0 });
        return;
      }
      if (power === 'spawn_troll') { this.spawnCreature('troll', tx, ty, 1); return; }
      if (power === 'spawn_titan') { const c = this.findNearestCity(tx, ty, 120); this.spawnCreature('titan', tx, ty, 1, c ? c.civIdx : 0); return; }
      if (power === 'undead') { this.spawnCreature('undead', tx, ty, Math.round(18 * this.brushScale)); return; }

      // Blessings, Plague, Madness, Inspiration
      if (power === 'bless') {
        this.fx.push({ kind: 'sunbeam', x: tx, y: ty, age: 0, life: 0.8 });
        this.agents.applyAreaEffect('bless', tx, ty, r * 2);
      } else if (power === 'inspire') {
        this.fx.push({ kind: 'inspire', x: tx, y: ty, age: 0, life: 0.85 });
        const c = this.findNearestCity(tx, ty, 90);
        if (c) {
          const civ = this.getCiv(c.civIdx);
          if (civ) { civ.techProgress += 95; civ.iron += 45; civ.gold += 35; civ.coal += 25; this.addChronicle(`💎 Божественное Озарение для «${civ.name}»!`, '#7ce8ff'); }
        }
      } else if (power === 'plague') {
        this.fx.push({ kind: 'shock', x: tx, y: ty, age: 0, life: 0.8, color: '#84e854' });
        this.agents.applyAreaEffect('plague', tx, ty, r * 1.8, 3);
        this.addChronicle('☠ Вспышка Чёрной чумы поразила регион!', '#84e854');
      } else if (power === 'madness') {
        this.fx.push({ kind: 'shock', x: tx, y: ty, age: 0, life: 0.7, color: '#d48cff' });
        this.agents.applyAreaEffect('madness', tx, ty, r * 1.6);
      } else if (power === 'shield') {
        this.fx.push({ kind: 'shock', x: tx, y: ty, age: 0, life: 0.7, color: '#7ce8ff' });
        this.agents.applyAreaEffect('shield', tx, ty, r * 1.8);
      } else if (power === 'smite') {
        this.camShake = 7; this.flashAlpha = 0.55;
        this.fx.push({ kind: 'lightning', x: tx, y: ty, age: 0, life: 0.35 });
        this.terrain.impactCrater(tx, ty, 5);
        this.agents.damageInRadius(tx, ty, 9, 80);
      }
    }

    findNearestCity(tx, ty, maxDist) {
      let best = null, bestD = maxDist || 999;
      for (const c of this.cities) {
        const d = planetDist(c.tx, c.ty, tx, ty);
        if (d < bestD) { bestD = d; best = c; }
      }
      return best;
    }

    triggerPopBoom() {
      let added = 0;
      for (const city of this.cities) {
        const civ = this.getCiv(city.civIdx);
        if (!civ || !civ.alive) continue;
        civ.food += 180; civ.wood += 120; civ.stone += 80; civ.iron += 45; civ.coal += 30;
        for (let k = 0; k < 70; k++) {
          if (this.agents.spawn(civ.index, city.id, city.tx + (Math.random() - 0.5) * 24, city.ty + (Math.random() - 0.5) * 24) >= 0) added++;
        }
        this.fx.push({ kind: 'shock', x: city.tx, y: city.ty, age: 0, life: 0.7, color: civ.color });
      }
      this.addChronicle(`🎉 Демографический бум: +${added} новых жителей по всему миру!`, '#7ed98b');
    }

    triggerWorldWar() {
      const alive = this.civs.filter((c) => c.alive && c.pop > 0);
      for (let i = 0; i < alive.length; i++) {
        const a = alive[i], b = alive[(i + 1) % alive.length];
        if (this.areAllies(a.index, b.index)) continue;
        a.enemyIdx = b.index; a.aggression = 0.92;
      }
      this.injectMeme('Великая Мировая Война! Защищайте родину и берите вражеские провинции!', 'war', 0);
    }

    // ---- MAIN SIMULATION STEP ----
    step(dt) {
      dt = Math.min(dt, 0.05);
      this.time += dt * 0.48;
      this.year += dt * 0.36; // Unhurried grand Civilization calendar!
      this.camShake = Math.max(0, this.camShake - dt * 18);
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.4);

      // 1. Live Terrain, Fluid Physics, Planetary Weather Cyclones & Living Oceans!
      this.terrain.stepHydrology(280);
      this.terrain.stepLava(dt);
      this.terrain.stepSurfaceWater(dt);
      this.weather.step(dt, this);
      this.oceans.step(dt, this);
      this.stepDisasters(dt);

      // 2. Active AI Director World Laws & Triggers
      if (this.rules.monsterWaveInterval > 0) {
        this.rules.monsterWaveCd -= dt;
        if (this.rules.monsterWaveCd <= 0) {
          this.rules.monsterWaveCd = this.rules.monsterWaveInterval;
          const pos = this.resolveRegion(Math.random() < 0.5 ? 'center' : 'random_city');
          this.spawnCreature(this.rules.monsterWaveKind || 'undead', pos.tx, pos.ty, this.rules.monsterWaveKind === 'undead' ? 8 : 1);
        }
      }
      if (this.rules.climateDrift && Math.random() < dt * 3.0) {
        const bMap = { meadow: 0, enchanted: 1, desert: 2, tundra: 3, cursed: 4 };
        if (this.rules.climateDrift in bMap) {
          this.terrain.paintBiome(30 + Math.floor(Math.random() * (MAP_W - 60)), 30 + Math.floor(Math.random() * (MAP_H - 60)), 7, bMap[this.rules.climateDrift]);
        }
      }
      for (const tr of this.registry.triggers) {
        if (tr.event === 'every_n_seconds') {
          tr.cd -= dt;
          if (tr.cd <= 0) { tr.cd = tr.interval; this.fireTriggers('every_n_seconds', null); }
        }
      }

      // 3. Step all 3000-6000 SoA Agents (DF Needs, Families, Diseases, MiroFish, Regiments, Logistics!)
      this.agents.step(dt);

      // 4. Step Civilizations, Buildings, 5-Stage Wonders, Joint Global Projects, Archaeology/Sciences, Politics, Logistics & Vehicles
      this.stepEconomyAndTech(dt);
      this.stepWonders(dt);
      this.stepGlobalProjects(dt);
      this.stepArchaeologyAndSciences(dt);
      this.stepResourceDiscoveries(dt);
      this.stepPolitics(dt);
      this.logistics.step(dt, this);
      this.stepVehiclesAndShips(dt);
      this.stepMissilesAndSpace(dt);
      this.stepCreaturesAndProjectiles(dt);

      // Update steam/smoke particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.age += dt;
        p.x = wrapX(p.x + p.vx * dt);
        p.y += p.vy * dt;
        if (p.age >= p.life) this.particles.splice(i, 1);
      }

      // 5. Forest regrowth & FX decay
      if (Math.random() < dt * 8) {
        const rx = 12 + Math.floor(Math.random() * (MAP_W - 24)), ry = 12 + Math.floor(Math.random() * (MAP_H - 24));
        const id = this.terrain.idx(rx, ry);
        if (this.terrain.water[id] === 0 && this.terrain.height[id] > this.terrain.seaLevel + 8 && this.terrain.height[id] < 176 && this.terrain.trees[id] === 0 && this.terrain.wheat[id] === 0 && this.terrain.road[id] === 0) {
          this.terrain.trees[id] = 2;
          this.terrain.markChunkDirtyTile(rx, ry);
        }
      }
      for (let i = this.fx.length - 1; i >= 0; i--) {
        this.fx[i].age += dt;
        if (this.fx[i].age >= this.fx[i].life) this.fx.splice(i, 1);
      }
    }

    stepDisasters(dt) {
      // Falling Meteors -> real Impact Crater!
      for (let i = this.terrain.meteors.length - 1; i >= 0; i--) {
        const m = this.terrain.meteors[i];
        m.age += dt;
        if (m.age >= m.life) {
          this.camShake = 11;
          this.flashAlpha = 0.65;
          // Falling Meteors -> real Impact Crater + Meteorite Archaeology Relic Site!
          this.terrain.impactCrater(m.tx, m.ty, m.r);
          this.spawnArchSite(m.tx, m.ty, { kind: 'meteor_shard', name: 'Кратер Метеорита', icon: '☄', onWater: false, relic: 'Звёздный Металл из Кратера' });
          this.agents.damageInRadius(m.tx, m.ty, m.r + 3, 120);
          for (let j = this.buildings.length - 1; j >= 0; j--) {
            if (Math.hypot(this.buildings[j].tx - m.tx, this.buildings[j].ty - m.ty) < m.r) this.buildings.splice(j, 1);
          }
          this.fx.push({ kind: 'shock', x: m.tx, y: m.ty, age: 0, life: 0.9, color: '#ff7a38' });
          this.terrain.meteors.splice(i, 1);
        }
      }

      // Physical Wandering Tornadoes (tear trees, fling units, turn into Fire Tornadoes over lava!)
      for (let i = this.terrain.tornadoes.length - 1; i >= 0; i--) {
        const t = this.terrain.tornadoes[i];
        t.age += dt;
        if (t.age >= t.life) { this.terrain.tornadoes.splice(i, 1); continue; }
        t.vx += (Math.random() - 0.5) * 28 * dt;
        t.vy += (Math.random() - 0.5) * 28 * dt;
        const spd = Math.hypot(t.vx, t.vy);
        if (spd > 18) { t.vx = (t.vx / spd) * 18; t.vy = (t.vy / spd) * 18; }
        t.x = clamp(t.x + t.vx * dt, 10, MAP_W - 11);
        t.y = clamp(t.y + t.vy * dt, 10, MAP_H - 11);

        const tx = Math.floor(t.x), ty = Math.floor(t.y);
        const id = this.terrain.idx(tx, ty);
        if (this.terrain.lava[id] > 0) t.fiery = true;
        // Tear up trees along path
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
          if (this.terrain.inBounds(tx + dx, ty + dy)) {
            const tid = this.terrain.idx(tx + dx, ty + dy);
            if (this.terrain.trees[tid] > 0) { this.terrain.trees[tid] = 0; this.terrain.markChunkDirtyTile(tx + dx, ty + dy); }
            if (t.fiery && Math.random() < 0.08 && this.terrain.water[tid] === 0) { this.terrain.ash[tid] = 200; this.terrain.markChunkDirtyTile(tx + dx, ty + dy); }
          }
        }
        // Swirl & fling agents!
        this.agents.applyTornadoForce(t, dt);
      }

      // Destroy land buildings that got flooded or swallowed by lava (preserve docks & offshore onWater buildings!)
      for (let i = this.buildings.length - 1; i >= 0; i--) {
        const b = this.buildings[i];
        const bSpec = this.registry.buildings[b.kind];
        if (b.kind === 'dock' || (bSpec && (bSpec.onWater || bSpec.onCoast))) continue;
        const id = this.terrain.idx(b.tx, b.ty);
        if (this.terrain.water[id] > 0 || this.terrain.lava[id] > 60) {
          this.buildings.splice(i, 1);
        }
      }
    }

    stepEconomyAndTech(dt) {
      // Reset counts & SimCity smog/ecology
      for (const civ of this.civs) {
        civ.counts = { hall: 0, house: 0, farm: 0, warehouse: 0, quarry: 0, mine: 0, tavern: 0, infirmary: 0, smithy: 0, market: 0, barracks: 0, dock: 0, tower: 0, wall: 0, academy: 0, theater: 0, factory: 0, station: 0, temple: 0, wonder: 0 };
        civ.popCap = 84;
      }
      for (const city of this.cities) {
        city._facCount = 0;
        city._parkCount = 0;
      }
      for (const b of this.buildings) {
        if (b.progress < 1) continue;
        const civ = this.getCiv(b.civIdx);
        if (!civ) continue;
        civ.counts[b.kind] = (civ.counts[b.kind] || 0) + 1;
        const spec = this.registry.buildings[b.kind];
        if (spec && spec.cap) civ.popCap += spec.cap;
        // Execute custom / offshore building production & vehicle spawners (Oil Rigs, Sub Pens, AI Buildings!)
        if (spec && spec.produces) {
          for (const resKey of Object.keys(spec.produces)) {
            const amt = spec.produces[resKey] * dt;
            if (resKey in civ && typeof civ[resKey] === 'number') civ[resKey] += amt;
            else civ.customRes[resKey] = (civ.customRes[resKey] || 0) + amt;
          }
        }
        if (spec && spec.spawnsVehicle && Math.random() < dt * 0.06) {
          this.spawnVehicleForCiv(civ, spec.spawnsVehicle, true);
        }
        const city = this.cities[b.cityId];
        if (city) {
          if (b.kind === 'factory' || b.kind === 'smithy') city._facCount++;
          else if (b.kind === 'farm' || b.kind === 'theater' || b.kind === 'temple') city._parkCount++;
        }

        // Farms grow wheat tiles visibly on terrain!
        if (b.kind === 'farm' && Math.random() < dt * 2.5) {
          const fx = b.tx + Math.round((Math.random() - 0.5) * 4);
          const fy = b.ty + Math.round((Math.random() - 0.5) * 4);
          if (this.terrain.isWalkable(fx, fy)) {
            const id = this.terrain.idx(fx, fy);
            if (this.terrain.wheat[id] < 100) {
              this.terrain.wheat[id] = Math.min(100, this.terrain.wheat[id] + 25);
              this.terrain.trees[id] = 0;
              this.terrain.markChunkDirtyTile(fx, fy);
            }
          }
        }
        // Watchtowers / Gunpowder Cannon Bastions shoot enemies & monsters!
        if (b.kind === 'tower') {
          b.fireCd = Math.max(0, b.fireCd - dt);
          if (b.fireCd <= 0) {
            const isCannon = Boolean(this.getCivBonus(civ, 'cannonTowers', false));
            const range = isCannon ? 34 : 24;
            const mon = this.creatures.find((c) => c.hostile && Math.hypot(c.x - b.tx, c.y - b.ty) < range);
            const foeSlot = !mon ? this.agents.findEnemyNear(b.tx, b.ty, range, civ.index) : -1;
            if (mon) {
              b.fireCd = isCannon ? 0.9 : 0.65;
              this.projectiles.push({ x: b.tx, y: b.ty - 1, tx: mon.x, ty: mon.y, civIdx: civ.index, cannon: isCannon, age: 0, life: 0.42 });
            } else if (foeSlot >= 0) {
              b.fireCd = isCannon ? 0.9 : 0.65;
              this.projectiles.push({ x: b.tx, y: b.ty - 1, tx: this.agents.x[foeSlot], ty: this.agents.y[foeSlot], civIdx: civ.index, cannon: isCannon, age: 0, life: 0.42 });
            }
          }
        }
      }

      const gMul = this.rules.gatherMul || 1.0;
      const sMul = this.rules.scienceMul || 1.0;

      for (const civ of this.civs) {
        if (civ.pop <= 0) { civ.alive = false; continue; }
        civ.alive = true;
        const gov = GOVERNMENTS[civ.government] || GOVERNMENTS.monarchy;
        const era = this.registry.eras[civ.era] || this.registry.eras[1];
        const foodMul = this.getCivBonus(civ, 'foodMul', 1.0);
        const techMul = this.getCivBonus(civ, 'techMul', 1.0);
        const goldMul = this.getCivBonus(civ, 'goldMul', 1.0);
        const gatherBonus = this.getCivBonus(civ, 'gatherMul', 1.0) * era.gatherMul * civ.race.gatherMul * gMul;

        // Real Season & Local Temperature Physics (Summer boom, Winter freeze + heating wood/coal, Desert heatwave!)
        const seaInfo = this.weather ? this.weather.getSeasonInfo() : { index: 1, tempOffset: 0 };
        const capCity = this.cities.find((c) => c.civIdx === civ.index && c.isCapital) || this.cities.find((c) => c.civIdx === civ.index);
        const civTemp = capCity ? this.terrain.getTemperature(capCity.tx, capCity.ty, seaInfo.tempOffset) : 15;
        civ.localTemp = Math.round(civTemp);
        const isFreezing = civTemp < 2;
        const isHeatwave = civTemp > 34;
        const farmTempMul = isFreezing ? 0.25 : isHeatwave ? 0.58 : (seaInfo.index === 2 ? 1.35 : 1.15); // Autumn harvest bonus, Winter freeze!

        // Winter Heating: freezing civilizations burn wood/coal to keep citizens warm!
        if (isFreezing) {
          const heatNeed = (0.45 + civ.pop * 0.008) * dt;
          if (civ.coal >= heatNeed) {
            civ.coal -= heatNeed;
            civ.heated = true;
          } else if (civ.wood >= heatNeed * 1.4) {
            civ.wood -= heatNeed * 1.4;
            civ.heated = true;
          } else {
            civ.heated = false; // Out of fuel in winter -> citizens freeze & catch fever!
          }
        } else {
          civ.heated = true;
        }

        // Real production from buildings (modulated by Season & Temperature!)
        civ.food += civ.counts.farm * 2.4 * foodMul * farmTempMul * gMul * dt;
        civ.stone += civ.counts.quarry * 1.9 * gatherBonus * dt;
        civ.iron += (civ.counts.mine * 1.9 + civ.counts.factory * 2.2) * gatherBonus * dt;
        civ.coal += (civ.counts.mine * 1.2 + civ.counts.factory * 0.9) * gatherBonus * dt;
        civ.gold += (civ.counts.mine * 0.8 + civ.counts.market * 1.6 * goldMul + civ.counts.dock * 0.7) * gov.taxMul * dt;
        civ.ale = Math.min(200, civ.ale + civ.counts.tavern * 1.8 * dt);
        if (civ.counts.smithy > 0 && civ.iron >= 2) {
          const forged = Math.min(civ.iron, civ.counts.smithy * 1.1 * dt);
          civ.iron -= forged; civ.weapons += forged * 1.4;
        }
        if (civ.counts.factory > 0 && civ.iron >= 2 && civ.coal >= 1) {
          const made = Math.min(civ.iron, civ.counts.factory * 1.5 * dt);
          civ.iron -= made; civ.coal = Math.max(0, civ.coal - made * 0.5); civ.weapons += made * 2.0; civ.gold += made * 1.4;
        }

        // Thoughtful, grand Civilization Science pace (decades per era, scaled cleanly for large populations!)
        const sciGain = (0.12 + civ.counts.academy * 0.85 + civ.counts.factory * 0.55 + civ.counts.market * 0.16 + civ.counts.wonder * 1.8 + Math.min(240, civ.pop) * 0.003) * techMul * gov.techMul * civ.race.techMul * sMul * 0.62 * dt;
        // Culture & Art growth -> organically expands empire borders!
        const cultGain = (0.12 + civ.counts.theater * 1.45 + civ.counts.temple * 0.7 + civ.counts.tavern * 0.35 + civ.counts.wonder * 2.6) * dt;
        civ.culture += cultGain;
        if (Math.random() < dt * 0.08 && civ.culture > 40) {
          const cap = this.cities.find((c) => c.civIdx === civ.index && c.isCapital);
          const wantR = Math.min(CE.CITY_MAX_R || 120, 42 + Math.floor(civ.culture / 45));
          if (cap && wantR > cap.radius) {
            cap.radius = wantR;
            this.terrain.claimTerritory(cap.tx, cap.ty, cap.radius, civ.index);
          }
        }
        civ.science += sciGain;
        if (!civ.currentTechId) this.pickNextTech(civ);
        if (civ.currentTechId) {
          const curTech = this.registry.techs[civ.currentTechId];
          if (curTech) {
            civ.techProgress += sciGain;
            if (civ.techProgress >= curTech.cost) {
              civ.techProgress -= curTech.cost;
              civ.unlockedTechs.add(curTech.id);
              this.addChronicle(`🔬 «${civ.name}» открыли технологию «${curTech.icon} ${curTech.name}»! (${curTech.desc})`, '#7ce8ff');
              this.pushSignal(`TECH UNLOCKED: ${civ.name} researched ${curTech.name}!`);
              // Immediately spawn the newly unlocked vehicle (e.g., first Steam Car!) so player sees it!
              if (curTech.effects && curTech.effects.unlockVehicle) {
                civ.iron += 24; civ.wood += 20; civ.coal += 16;
                this.spawnVehicleForCiv(civ);
              }
              this.syncCivEra(civ);
              this.pickNextTech(civ);
            }
          }
        } else if (civ.era >= 6 && !civ.infiniteEraTriggered) {
          civ.infiniteEraTriggered = true;
          civ.pressures.breakthrough = 95; // Wakes System-2 to invent Era VII+!
        }

        // Organic building, colony & religion emergence!
        if (Math.random() < dt * (0.55 + civ.policy.economy * 0.8)) this.planNextBuilding(civ);
        if (Math.random() < dt * 0.06) this.tryFoundColony(civ);
        if (civ.religionId === 0 && civ.era >= 2 && civ.culture > 65 && this.religions.length < 6 && Math.random() < dt * 0.015) {
          const cap = this.cities.find((c) => c.civIdx === civ.index && c.isCapital) || this.cities.find((c) => c.civIdx === civ.index);
          if (cap) this.foundReligion(cap, civ.rulerSlot);
        }

        // Spawn Vehicles (Carts, Steam Cars, Armored Cars, Airships, Mechs) & Ships!
        civ.vehicleCd -= dt;
        if (civ.vehicleCd <= 0) {
          civ.vehicleCd = 7 + Math.random() * 6;
          this.spawnVehicleForCiv(civ);
        }
        civ.shipCd -= dt;
        if (civ.shipCd <= 0 && civ.counts.dock > 0) {
          civ.shipCd = 11 + Math.random() * 7;
          const tgtCity = civ.enemyIdx >= 0
            ? this.cities.find((c) => c.civIdx === civ.enemyIdx)
            : this.cities.find((c) => c.civIdx !== civ.index && c.civIdx !== civ.enemyIdx);
          if (tgtCity) this.launchShip(civ, tgtCity, civ.enemyIdx >= 0);
        }

        // Update Real Pressure Accumulators (0..100) from actual citizens!
        civ.pressures.famine = clamp(civ.avgHunger * 1.15 - (civ.food > 80 ? 25 : 0), 0, 100);
        civ.pressures.plague = clamp((civ.sick / Math.max(1, civ.pop)) * 260, 0, 100);
        civ.pressures.unrest = clamp((68 - civ.avgMood) * 1.85 + (civ.pop > civ.popCap ? 18 : 0), 0, 100);
        civ.pressures.succession = civ.rulerSlot < 0 ? 85 : Math.max(0, civ.pressures.succession - dt * 2);
        civ.pressures.breakthrough = clamp(civ.pressures.breakthrough + (civ.counts.academy * 0.35 + civ.counts.factory * 0.25) * dt, 0, 100);

        // Check Autonomous Crisis Threshold -> mark pendingCrisis for System-1 -> System-2!
        this.macroCrisisCd = Math.max(0, this.macroCrisisCd - dt * 0.16);
        if (this.rules.autonomousChronicler && !this.pendingCrisis && this.macroCrisisCd <= 0) {
          const checks = [
            ['plague', civ.pressures.plague, 68],
            ['famine', civ.pressures.famine, 72],
            ['unrest', civ.pressures.unrest, 74],
            ['succession', civ.pressures.succession, 78],
            ['breakthrough', civ.pressures.breakthrough, 88],
          ];
          for (const [kind, val, thr] of checks) {
            if (val >= thr) {
              this.pendingCrisis = { civIdx: civ.index, civName: civ.name, kind, value: Math.round(val) };
              this.macroCrisisCd = 42;
              if (kind === 'breakthrough') civ.pressures.breakthrough = 10;
              break;
            }
          }
        }
      }

      // Finalize SimCity Smog, Ecology & Local Temperature per city!
      const seaNow = this.weather ? this.weather.getSeasonInfo() : { tempOffset: 0 };
      for (const city of this.cities) {
        const targetSmog = clamp((city._facCount || 0) * 16 - (city._parkCount || 0) * 4, 0, 95);
        city.smog = city.smog * 0.96 + targetSmog * 0.04;
        city.ecology = clamp(Math.round(100 - city.smog * 0.85), 10, 100);
        city.tempC = Math.round(this.terrain.getTemperature(city.tx, city.ty, seaNow.tempOffset));
      }

      // Check MiroFish Revolution Trigger per City!
      for (const city of this.cities) {
        if (city.pop < 12) continue;
        const civ = this.getCiv(city.civIdx);
        if (!civ) continue;
        for (const midStr of Object.keys(city.memeCounts)) {
          const mid = Number(midStr);
          const count = city.memeCounts[midStr];
          const ratio = count / Math.max(1, city.pop);
          const meme = this.memes.find((m) => m.id === mid);
          if (!meme) continue;
          if ((meme.kind === 'revolution' || meme.kind === 'cult') && ratio >= 0.36 && (civ.avgMood < 58 || ratio >= 0.55)) {
            this.executeRevolution(city, meme);
            city.memeCounts[midStr] = 0;
            break;
          }
        }
      }

      // Tick Sandboxed Live JS Mechanics (written by Qwen 4 Max / System-2 AI!)
      if (this.modSandbox) this.modSandbox.step(dt);
    }

    stepVehiclesAndShips(dt) {
      // Universal Multi-Domain Entities: Land, Sea (Ships), Submerged (Submarines!), Amphibious, Air & Orbit!
      for (let i = this.vehicles.length - 1; i >= 0; i--) {
        const v = this.vehicles[i];
        if (v.hp <= 0) { this.vehicles.splice(i, 1); continue; }
        const civ = this.getCiv(v.civIdx);
        if (!civ || !civ.alive) { this.vehicles.splice(i, 1); continue; }

        v.attackCd = Math.max(0, v.attackCd - dt);
        v.sonarCd = Math.max(0, (v.sonarCd || 0) - dt);
        v.mineCd = Math.max(0, (v.mineCd || 0) - dt);
        const dom = v.domain || (v.flying ? 'air' : 'land');
        const isNaval = dom === 'sea' || dom === 'submerged';

        // Execute Modular AI Behaviors DSL!
        const behaviors = v.behaviors || [];
        for (let bi = 0; bi < behaviors.length; bi++) {
          const bh = behaviors[bi];
          if (!bh || !bh.type) continue;

          if (bh.type === 'sonar_scan' && v.sonarCd <= 0) {
            v.sonarCd = 4.2;
            this.fx.push({ kind: 'sonar', x: v.x, y: v.y, age: 0, life: 1.1, color: '#5ee8ff' });
          } else if ((bh.type === 'deep_mine' || bh.type === 'produce_resource') && v.mineCd <= 0) {
            v.mineCd = 2.0;
            const res = bh.resource || 'gold';
            const amt = (bh.rate || 2.0) * 2.0;
            if (res in civ && typeof civ[res] === 'number') civ[res] += amt;
            else civ.customRes[res] = (civ.customRes[res] || 0) + amt;
          } else if (bh.type === 'torpedo_strike' && v.attackCd <= 0) {
            const range = bh.range || 32;
            // Submarines hunt enemy ships, hostile Kraken, and enemy coastal targets with bubbling underwater torpedoes!
            const enemyShip = this.vehicles.find((o) => o.id !== v.id && o.civIdx !== v.civIdx && !this.areAllies(v.civIdx, o.civIdx) && (civ.enemyIdx === o.civIdx || o.domain === 'sea') && planetDist(v.x, v.y, o.x, o.y) < range);
            const seaMon = !enemyShip && this.oceans ? this.oceans.monsters.find((m) => planetDist(v.x, v.y, m.x, m.y) < range) : null;
            const tgt = enemyShip || seaMon;
            if (tgt) {
              v.attackCd = 1.6;
              this.projectiles.push({ x: v.x, y: v.y, tx: tgt.x, ty: tgt.y, civIdx: v.civIdx, torpedo: true, dmg: bh.dmg || v.dmg || 42, age: 0, life: 0.55 });
              if (tgt.hp !== undefined) tgt.hp -= (bh.dmg || v.dmg || 42) * 0.6;
            }
          } else if (bh.type === 'bombard' && v.combat && v.attackCd <= 0) {
            const range = bh.range || 24;
            const enemyVeh = this.vehicles.find((o) => o.id !== v.id && o.civIdx !== v.civIdx && !o.submerged && civ.enemyIdx === o.civIdx && planetDist(v.x, v.y, o.x, o.y) < range);
            const foe = !enemyVeh ? this.agents.findEnemyNear(v.x, v.y, range, v.civIdx) : -1;
            if (enemyVeh) {
              v.attackCd = 0.95;
              enemyVeh.hp -= (bh.dmg || v.dmg || 25);
              this.projectiles.push({ x: v.x, y: v.y - 1, tx: enemyVeh.x, ty: enemyVeh.y, civIdx: v.civIdx, cannon: true, age: 0, life: 0.36 });
            } else if (foe >= 0) {
              v.attackCd = 0.85;
              this.projectiles.push({ x: v.x, y: v.y - 1, tx: this.agents.x[foe], ty: this.agents.y[foe], civIdx: v.civIdx, cannon: true, age: 0, life: 0.36 });
            }
          } else if (bh.type === 'terraform_paint' && Math.random() < dt * 0.8) {
            const bMap = { meadow: 0, enchanted: 1, desert: 2, tundra: 3, cursed: 4 };
            if (bh.biome in bMap) this.terrain.paintBiome(Math.floor(v.x), Math.floor(v.y), 4, bMap[bh.biome]);
          }
        }

        // Orbiting satellites circle the planet continuously!
        if (dom === 'orbit') {
          v.x = wrapX(v.x + v.speed * dt);
          v.y = clamp(v.y + Math.sin(this.time * 0.5 + v.id) * 4 * dt, 80, MAP_H - 80);
          continue;
        }

        const dx = wrapDX(v.x, v.tx), dy = v.ty - v.y, d = Math.hypot(dx, dy);

        // Legacy fallback combat for vehicles without explicit behaviors[]
        if (!behaviors.length && v.combat && v.attackCd <= 0) {
          const foe = this.agents.findEnemyNear(v.x, v.y, 18, v.civIdx);
          if (foe >= 0) {
            v.attackCd = 0.75;
            this.projectiles.push({ x: v.x, y: v.y - 1, tx: this.agents.x[foe], ty: this.agents.y[foe], civIdx: v.civIdx, cannon: v.dmg >= 25, age: 0, life: 0.32 });
          }
        }

        if (d < 5.5) {
          const destCity = this.cities[v.destCityId];
          if (destCity) {
            if (v.combat && destCity.civIdx !== v.civIdx && !this.areAllies(v.civIdx, destCity.civIdx)) {
              this.agents.damageInRadius(destCity.tx, destCity.ty, 10, v.dmg * 1.3, v.civIdx);
              destCity.loyalty -= 14;
              if (behaviors.some((b) => b.type === 'amphibious_drop')) {
                for (let m = 0; m < 6; m++) this.agents.spawn(v.civIdx, destCity.id, destCity.tx + (Math.random() - 0.5) * 6, destCity.ty + (Math.random() - 0.5) * 6, ROLES.WARRIOR, 22);
              }
              if (destCity.loyalty <= 0) this.captureCity(destCity, civ);
            } else {
              const tradeBh = behaviors.find((b) => b.type === 'trade_cargo');
              const mul = tradeBh ? (tradeBh.bonusMul || 1.4) : 1.0;
              civ.gold += Math.round(v.cargo * 0.45 * mul);
              civ.iron += Math.round(v.cargo * 0.14);
              if (v.carryingDisease > 0 && !destCity.quarantine) {
                this.agents.applyAreaEffect('plague', destCity.tx, destCity.ty, 10, v.carryingDisease);
              }
            }
          }
          // Submarines & Warships pick a new ocean patrol / destination instead of vanishing!
          if (isNaval) {
            const nextC = this.cities[(Math.random() * this.cities.length) | 0];
            const wDest = nextC ? this.findWaterNear(nextC.tx, nextC.ty, 8, 60) : null;
            if (wDest) { v.tx = wDest.tx; v.ty = wDest.ty; v.destCityId = nextC.id; continue; }
          }
          this.vehicles.splice(i, 1);
          continue;
        }

        // Domain-Aware Navigation + Arctic Sea Ice slowdown in Winter (submarines & ironclads break/dive under ice!)
        const baseAng = Math.atan2(dy, dx);
        const vTemp = this.terrain.getTemperature(Math.floor(v.x), Math.floor(v.y), this.weather ? this.weather.getSeasonInfo().tempOffset : 0);
        const iceMul = (dom === 'sea' && vTemp < -4 && v.kind !== 'ironclad') ? 0.55 : 1.0;
        const stepLen = v.speed * iceMul * dt;
        const canEnter = (tx, ty) => {
          if (dom === 'air' || dom === 'amphibious') return true;
          if (isNaval) return this.terrain.isWater(tx, ty);
          return this.terrain.isWalkable(tx, ty);
        };

        let moved = false;
        const offsets = [0, 0.45, -0.45, 0.95, -0.95, 1.45, -1.45];
        for (let k = 0; k < offsets.length; k++) {
          const ang = baseAng + offsets[k];
          const nx = wrapX(v.x + Math.cos(ang) * stepLen);
          const ny = clamp(v.y + Math.sin(ang) * stepLen, 4, MAP_H - 5);
          if (canEnter(Math.floor(nx), Math.floor(ny))) {
            v.x = nx; v.y = ny;
            v.facing = Math.cos(ang) >= 0 ? 1 : -1;
            moved = true;
            break;
          }
        }

        if (moved) {
          if (dom === 'land') {
            const tx = Math.floor(v.x), ty = Math.floor(v.y);
            const id = this.terrain.idx(tx, ty);
            const wantRoad = (v.kind === 'steam_car' || v.kind === 'armored_car') ? 2 : 1;
            if (this.terrain.road[id] < wantRoad) {
              this.terrain.road[id] = wantRoad;
              this.terrain.markChunkDirtyTile(tx, ty);
            }
          } else if (dom === 'submerged' && Math.random() < dt * 3.5 && this.particles.length < 260) {
            // Subtle rising ocean bubbles behind diving submarines!
            this.particles.push({ x: v.x, y: v.y, vx: 0, vy: -1.4, age: 0, life: 0.7, color: '#9eeeff', size: 1.4 });
          }
        } else {
          if (isNaval) {
            // Re-pick open water patrol target
            const wp = this.findWaterNear(v.x + (Math.random() - 0.5) * 140, clamp(v.y + (Math.random() - 0.5) * 100, 40, MAP_H - 40), 6, 70);
            if (wp) { v.tx = wp.tx; v.ty = wp.ty; }
          } else {
            this.vehicles.splice(i, 1);
          }
        }
      }

      // Sailing Trade & War Ships (360-degree Pacific wrap-around!)
      for (let i = this.ships.length - 1; i >= 0; i--) {
        const s = this.ships[i];
        const dx = wrapDX(s.x, s.tx), dy = s.ty - s.y, d = Math.hypot(dx, dy);
        if (d < 4.5) {
          const fCiv = this.getCiv(s.fromCiv);
          const dCity = this.cities[s.destCityId];
          if (fCiv && dCity) {
            if (s.isWar) {
              const cmd = this.agents.spawn(fCiv.index, dCity.id, s.tx, s.ty, ROLES.KNIGHT, 26);
              for (let k = 0; k < 10; k++) {
                const a = this.agents.spawn(fCiv.index, dCity.id, wrapX(s.tx + (Math.random() - 0.5) * 6), s.ty + (Math.random() - 0.5) * 6, k < 4 ? ROLES.RANGED : ROLES.WARRIOR, 22);
                if (a >= 0 && cmd >= 0) { this.agents.leaderSlot[a] = cmd; this.agents.task[a] = TASKS.MARCH; }
              }
            } else {
              const lhMul = fCiv.wonderBonuses && fCiv.wonderBonuses.lighthouse ? 1.8 : 1.0;
              fCiv.gold += Math.round(28 * lhMul); fCiv.food += 22;
              if (s.carryingDisease > 0 && !dCity.quarantine) {
                this.agents.applyAreaEffect('plague', dCity.tx, dCity.ty, 12, s.carryingDisease);
                this.addChronicle(`⛵ Торговый корабль занёс эпидемию в г. ${dCity.name}!`, '#84e854');
              }
            }
          }
          this.ships.splice(i, 1);
        } else {
          s.x = wrapX(s.x + (dx / d) * 18 * dt);
          s.y = clamp(s.y + (dy / d) * 18 * dt, 4, MAP_H - 5);
        }
      }
    }

    captureCity(city, winnerCiv) {
      const oldCiv = this.getCiv(city.civIdx);
      city.civIdx = winnerCiv.index;
      city.loyalty = 65;
      city.isCapital = false;
      this.terrain.claimTerritory(city.tx, city.ty, city.radius, winnerCiv.index);
      for (const b of this.buildings) if (b.cityId === city.id) b.civIdx = winnerCiv.index;
      this.fx.push({ kind: 'shock', x: city.tx, y: city.ty, age: 0, life: 1.0, color: winnerCiv.color });
      this.addChronicle(`🏴 «${winnerCiv.name}» захватили провинцию «${city.name}» у «${oldCiv ? oldCiv.name : ''}»!`, winnerCiv.color);
    }

    stepCreaturesAndProjectiles(dt) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.age += dt;
        if (p.age >= p.life) {
          const dmg = p.cannon ? 36 : 14;
          if (p.cannon) this.fx.push({ kind: 'shock', x: p.tx, y: p.ty, age: 0, life: 0.35, color: '#ff9642' });
          const mon = this.creatures.find((c) => c.hostile && Math.hypot(c.x - p.tx, c.y - p.ty) < (p.cannon ? 8 : 5));
          if (mon) mon.hp -= dmg;
          else this.agents.damageInRadius(p.tx, p.ty, p.cannon ? 6 : 3.5, dmg, p.civIdx);
          this.projectiles.splice(i, 1);
        }
      }

      for (let i = this.creatures.length - 1; i >= 0; i--) {
        const c = this.creatures[i];
        if (c.hp <= 0) {
          if (c.size >= 2) this.addChronicle(`🏆 Чудовище «${c.name}» повержено!`, '#ffe38a');
          this.creatures.splice(i, 1);
          continue;
        }
        c.attackCd = Math.max(0, c.attackCd - dt);
        c.timer -= dt;
        c.wingPhase += dt * 11;

        if (c.kind === 'deer' || c.kind === 'triceratops' || c.kind === 'brachiosaurus') {
          if (c.timer <= 0) {
            c.timer = 3 + Math.random() * 3.5;
            const a = Math.random() * 6.28;
            c.tx = clamp(c.x + Math.cos(a) * 24, 8, MAP_W - 9);
            c.ty = clamp(c.y + Math.sin(a) * 24, 8, MAP_H - 9);
            // Living wildlife ecosystem: herds reproduce naturally on meadows so hunting stays sustainable!
            if (this.creatures.length < 180 && Math.random() < (c.kind === 'deer' ? 0.06 : 0.02)) this.spawnCreature(c.kind, c.x, c.y, 1);
          }
        } else if (c.hostile) {
          const prey = this.agents.findAnyNear(c.x, c.y, c.flying ? 48 : 30);
          if (prey >= 0) {
            c.tx = this.agents.x[prey]; c.ty = this.agents.y[prey];
            if (Math.hypot(c.tx - c.x, c.ty - c.y) < (c.flying ? 9 : 4.2) && c.attackCd <= 0) {
              c.attackCd = c.cd;
              this.agents.damageInRadius(c.tx, c.ty, c.effect === 'splash' || c.effect === 'fire_breath' ? 6 : 2.5, c.dmg, -1);
              if (c.effect === 'madness_aura') this.agents.applyAreaEffect('madness', c.x, c.y, 10);
              if (c.effect === 'plague_aura') this.agents.applyAreaEffect('plague', c.x, c.y, 10, 4);
              if (c.effect === 'fire_breath') {
                const id = this.terrain.idx(Math.floor(c.tx), Math.floor(c.ty));
                this.terrain.ash[id] = 200; this.terrain.markChunkDirtyTile(Math.floor(c.tx), Math.floor(c.ty));
              }
            }
          } else if (c.timer <= 0) {
            c.timer = 4;
            const city = this.cities.length ? this.cities[(Math.random() * this.cities.length) | 0] : null;
            if (city) { c.tx = city.tx + (Math.random() - 0.5) * 20; c.ty = city.ty + (Math.random() - 0.5) * 20; }
          }
        } else if (c.kind === 'titan') {
          const foe = this.creatures.find((o) => o.hostile && Math.hypot(o.x - c.x, o.y - c.y) < 70);
          if (foe) {
            c.tx = foe.x; c.ty = foe.y;
            if (Math.hypot(foe.x - c.x, foe.y - c.y) < 6 && c.attackCd <= 0) {
              c.attackCd = c.cd; foe.hp -= c.dmg;
              this.fx.push({ kind: 'shock', x: foe.x, y: foe.y, age: 0, life: 0.4, color: '#fff0a8' });
            }
          } else if (c.timer <= 0) {
            c.timer = 4;
            const home = this.cities.find((ct) => ct.civIdx === c.civIdx) || this.cities[0];
            if (home) { c.tx = home.tx + (Math.random() - 0.5) * 16; c.ty = home.ty + (Math.random() - 0.5) * 16; }
          }
        }

        const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy);
        if (d > 1.2) {
          const nx = c.x + (dx / d) * c.speed * dt;
          const ny = c.y + (dy / d) * c.speed * dt;
          if (c.flying || this.terrain.isWalkable(Math.floor(nx), Math.floor(ny))) {
            c.x = nx; c.y = ny; c.facing = dx >= 0 ? 1 : -1; c.bob += dt * c.speed * 2;
          } else c.timer = 0;
        }
      }
    }
    // ---- COMPACT WORLD SAVE / LOAD (Preserves Seed, Global Prompt, AI Sprites/Assets, Cities, Wonders, Alliances & Sciences!) ----
    exportSave() {
      return {
        version: 8,
        seed: this.seed,
        packId: this.pack ? this.pack.id : 'earth_real',
        startEra: this.startEra || 1,
        globalPrompt: this.globalPrompt || '',
        settingName: this.registry.settingName,
        year: this.year,
        seaLevel: this.terrain.seaLevel,
        seasonProgress: this.weather ? this.weather.seasonProgress : 0.75,
        rules: this.rules,
        customSprites: this.registry.spriteSources,
        customResources: this.registry.customResources,
        aiVehicles: Object.values(this.registry.vehicles).filter((v) => v.aiCreated),
        aiBuildings: Object.values(this.registry.buildings).filter((b) => b.aiCreated),
        aiWonders: (this.registry.wondersCatalog || []).filter((w) => w.aiCreated),
        aiTechs: Object.values(this.registry.techs).filter((t) => t.aiCreated),
        civs: this.civs.map((c) => ({
          id: c.id, name: c.name, color: c.color, cloak: c.cloak, raceId: c.raceId,
          gov: c.government, ideology: c.ideology, era: c.era,
          food: c.food, wood: c.wood, stone: c.stone, iron: c.iron, gold: c.gold, coal: c.coal,
          science: c.science, culture: c.culture, customRes: c.customRes,
          techs: Array.from(c.unlockedTechs), sciences: c.sciences ? Array.from(c.sciences) : [],
          enemyIdx: c.enemyIdx, allianceId: c.allianceId,
        })),
        cities: this.cities.map((c) => ({ id: c.id, civIdx: c.civIdx, name: c.name, tx: c.tx, ty: c.ty, isCapital: c.isCapital, radius: c.radius, loyalty: c.loyalty })),
        buildings: this.buildings.map((b) => ({ civIdx: b.civIdx, cityId: b.cityId, kind: b.kind, tx: b.tx, ty: b.ty, progress: b.progress })),
        wonders: this.wonders,
        alliances: this.alliances,
        globalProjects: this.globalProjects,
        discoveredSciences: this.discoveredSciences,
        discoveredResources: this.discoveredResources,
        resourceNodes: this.resourceNodes,
        spaceBases: this.spaceBases,
        religions: this.religions,
        artifacts: this.registry.artifacts,
        jsMods: this.modSandbox ? this.modSandbox.exportMods() : [],
      };
    }

    importSave(data) {
      if (!data || !data.seed) return false;
      this.reset(data.seed, data.packId || 'earth_real', data.startEra || 1);
      this.globalPrompt = data.globalPrompt || this.globalPrompt;
      if (data.settingName) this.registry.settingName = data.settingName;
      if (data.year) this.year = data.year;
      if (data.seaLevel && data.seaLevel !== this.terrain.seaLevel) this.terrain.adjustSeaLevel(data.seaLevel - this.terrain.seaLevel);
      if (data.seasonProgress !== undefined && this.weather) this.weather.seasonProgress = data.seasonProgress;
      if (data.rules) Object.assign(this.rules, data.rules);

      // Restore AI-created sprites, resources, buildings, vehicles, wonders & techs!
      if (data.customSprites) {
        for (const sid of Object.keys(data.customSprites)) {
          const sp = data.customSprites[sid];
          if (sp && sp.grid && sp.palette) this.registry.compileSpriteGrid(sid, sp.grid, sp.palette);
        }
      }
      if (data.customResources) for (const r of Object.values(data.customResources)) this.registry.registerResource(r);
      if (Array.isArray(data.aiBuildings)) for (const b of data.aiBuildings) this.registry.registerBuilding(b);
      if (Array.isArray(data.aiVehicles)) for (const v of data.aiVehicles) this.registry.registerVehicle(v);
      if (Array.isArray(data.aiWonders)) for (const w of data.aiWonders) this.registry.registerWonder(w);
      if (Array.isArray(data.aiTechs)) for (const t of data.aiTechs) this.registry.registerTech(t);

      // Restore civ states
      if (Array.isArray(data.civs)) {
        for (let i = 0; i < Math.min(this.civs.length, data.civs.length); i++) {
          const sc = data.civs[i], c = this.civs[i];
          c.name = sc.name || c.name; c.color = sc.color || c.color;
          c.government = sc.gov || c.government; c.ideology = sc.ideology || c.ideology;
          c.era = sc.era || c.era;
          c.food = sc.food ?? c.food; c.wood = sc.wood ?? c.wood; c.stone = sc.stone ?? c.stone;
          c.iron = sc.iron ?? c.iron; c.gold = sc.gold ?? c.gold; c.coal = sc.coal ?? c.coal;
          c.science = sc.science ?? c.science; c.culture = sc.culture ?? c.culture;
          if (sc.customRes) c.customRes = Object.assign(Object.create(null), sc.customRes);
          if (Array.isArray(sc.techs)) c.unlockedTechs = new Set(sc.techs);
          if (Array.isArray(sc.sciences)) c.sciences = new Set(sc.sciences);
          c.enemyIdx = sc.enemyIdx !== undefined ? sc.enemyIdx : -1;
          c.allianceId = sc.allianceId || null;
          this.syncCivEra(c, true);
        }
      }
      if (Array.isArray(data.buildings) && data.buildings.length) {
        this.buildings = [];
        for (const sb of data.buildings) this.addBuilding(sb.civIdx, sb.cityId, sb.kind, sb.tx, sb.ty, sb.progress);
      }
      if (Array.isArray(data.wonders)) this.wonders = data.wonders;
      if (Array.isArray(data.alliances)) this.alliances = data.alliances;
      if (Array.isArray(data.globalProjects)) this.globalProjects = data.globalProjects;
      if (Array.isArray(data.discoveredSciences)) this.discoveredSciences = data.discoveredSciences;
      if (Array.isArray(data.discoveredResources)) this.discoveredResources = data.discoveredResources;
      if (Array.isArray(data.resourceNodes)) this.resourceNodes = data.resourceNodes;
      if (Array.isArray(data.spaceBases)) this.spaceBases = data.spaceBases;
      if (Array.isArray(data.religions)) this.religions = data.religions;
      if (Array.isArray(data.artifacts)) this.registry.artifacts = data.artifacts;
      if (Array.isArray(data.jsMods) && this.modSandbox) this.modSandbox.importMods(data.jsMods);

      this.terrain.bakeAllPlanetRgba(this.civs);
      this.terrain.markAllDirty();
      this.addChronicle(`📂 Загружен сохранённый мир «${this.registry.settingName}» (Год ${Math.floor(this.year)})!`, '#7ed98b');
      return true;
    }
  }

  CE.CivilizationWorld = CivilizationWorld;
  CE.GLOBAL_PROJECT_CATALOG = GLOBAL_PROJECT_CATALOG;
})(window);
