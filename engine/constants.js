// ASH & FAITH v7: PLANET ENGINE — Giant 2048x1024 Spherical World Constants
// 2,097,152 tiles (33x larger than v5!), 360-degree wrap-around longitude, Google-Earth Tile-Pyramid,
// WebGL2 3D Globe + SimCity Street Zoom + Transport Tycoon Rail/Roads + 5-Stage Zeus Wonders!
(function (global) {
  'use strict';

  const CE = (global.CivEngine = global.CivEngine || {});

  // Selectable Planetary Scale Presets (3072x1536 Standard, 6144x3072 Giant 4x, 8192x4096 Titan 7.1x!)
  const WORLD_SIZE_PRESETS = {
    standard: {
      id: 'standard', label: '🌍 Стандарт (3072×1536 · 4.7М)',
      w: 3072, h: 1536, globeW: 1536, globeH: 768,
      maxAgents: 10000, popScale: 1.6, rivers: 55, maxCars: 340, cityMaxR: 88, maxVehicles: 110,
    },
    giant: {
      id: 'giant', label: '🪐 Гигант 4× (6144×3072 · 18.9М)',
      w: 6144, h: 3072, globeW: 1536, globeH: 768,
      maxAgents: 18000, popScale: 2.5, rivers: 120, maxCars: 540, cityMaxR: 135, maxVehicles: 150,
    },
    titan: {
      id: 'titan', label: '🌌 Титан 7× (8192×4096 · 33.5М)',
      w: 8192, h: 4096, globeW: 2048, globeH: 1024,
      maxAgents: 24000, popScale: 3.1, rivers: 175, maxCars: 680, cityMaxR: 165, maxVehicles: 190,
    },
  };

  let WORLD_SIZE_ID = 'giant';
  try {
    const qp = new URLSearchParams((global.location && global.location.search) || '');
    const qSize = qp.get('size');
    const savedSize = global.localStorage && global.localStorage.getItem('ash_faith_v8_world_size');
    if (qSize && WORLD_SIZE_PRESETS[qSize]) WORLD_SIZE_ID = qSize;
    else if (savedSize && WORLD_SIZE_PRESETS[savedSize]) WORLD_SIZE_ID = savedSize;
  } catch (_) {}
  const WORLD_SIZE = WORLD_SIZE_PRESETS[WORLD_SIZE_ID] || WORLD_SIZE_PRESETS.giant;

  const MAP_W = WORLD_SIZE.w;
  const MAP_H = WORLD_SIZE.h;
  const TILE = 4;
  const CHUNK_TILES = 64;
  const CHUNKS_X = MAP_W / CHUNK_TILES;
  const CHUNKS_Y = MAP_H / CHUNK_TILES;
  const BUF_W = MAP_W * TILE;
  const BUF_H = MAP_H * TILE;
  const GLOBE_W = WORLD_SIZE.globeW;
  const GLOBE_H = WORLD_SIZE.globeH;

  // Low-res Influence Map grid (32x32 tiles/cell on Giant/Titan for ultra-fast O(1) fleeing)
  const INF_CELL = MAP_W >= 6144 ? 32 : 16;
  const INF_W = Math.ceil(MAP_W / INF_CELL);
  const INF_H = Math.ceil(MAP_H / INF_CELL);

  // Spatial Hash Grid for up to 24,000 living agents across the giant planet
  const SPATIAL_CELL = MAP_W >= 6144 ? 48 : 32;
  const SPATIAL_W = Math.ceil(MAP_W / SPATIAL_CELL);
  const SPATIAL_H = Math.ceil(MAP_H / SPATIAL_CELL);

  const MAX_AGENTS = WORLD_SIZE.maxAgents;
  const POP_SCALE = WORLD_SIZE.popScale;
  const RIVER_COUNT = WORLD_SIZE.rivers;
  const MAX_CARS = WORLD_SIZE.maxCars;
  const CITY_MAX_R = WORLD_SIZE.cityMaxR;
  const MAX_VEHICLES = WORLD_SIZE.maxVehicles;
  const DEFAULT_SEA_LEVEL = 76;

  // Spherical longitude wrap helpers (360-degree seamless planet!)
  function wrapX(x) {
    const r = x % MAP_W;
    return r < 0 ? r + MAP_W : r;
  }

  function wrapDX(fromX, toX) {
    let dx = toX - fromX;
    if (dx > MAP_W * 0.5) dx -= MAP_W;
    else if (dx < -MAP_W * 0.5) dx += MAP_W;
    return dx;
  }

  function planetDist(x1, y1, x2, y2) {
    return Math.hypot(wrapDX(x1, x2), y2 - y1);
  }

  const ELEV = {
    DEEP_WATER: 48,
    SEA_LEVEL: DEFAULT_SEA_LEVEL,
    BEACH: 84,
    LOWLAND: 102,
    PLAINS: 148,
    HIGHLAND: 184,
    MOUNTAIN: 214,
    SNOW_PEAK: 236,
  };

  // Road / Transport Network tile values (Transport Tycoon layer!)
  const ROADS = {
    NONE: 0,
    DIRT: 1,      // Ancient dirt road (carts)
    PAVED: 2,     // Stone / asphalt highway (steam cars, trucks)
    RAIL: 3,      // Iron railway tracks (steam trains with wagons!)
    BRIDGE: 4,    // Bridge across river/strait (works for roads & rails!)
  };

  // 5 Biomes (aligned to latitude + custom painting)
  const BIOMES = {
    MEADOW: 0,
    ENCHANTED: 1, // Tropical jungle / enchanted forest
    DESERT: 2,
    TUNDRA: 3,
    CURSED: 4,
  };

  const BIOME_META = {
    0: { id: 'meadow',    name: 'Луга и леса',      temp: 17, low: [58, 108, 54],   mid: [72, 124, 60],   high: [96, 114, 72],   tree: ['#1b3319', '#2e5d2c', '#539142'] },
    1: { id: 'enchanted', name: 'Джунгли / Эфир',   temp: 26, low: [26, 98, 68],    mid: [36, 122, 82],   high: [52, 134, 96],   tree: ['#0e3024', '#1d7352', '#52d69a'] },
    2: { id: 'desert',    name: 'Пустыня и Саванна',temp: 35, low: [176, 150, 96],  mid: [194, 168, 112], high: [168, 138, 90],  tree: ['#2e4a22', '#4c7532', '#7da84c'] },
    3: { id: 'tundra',    name: 'Арктика и Тундра', temp: -9, low: [138, 154, 174], mid: [186, 200, 218], high: [224, 234, 246], tree: ['#1a2936', '#2b4354', '#cde6f5'] },
    4: { id: 'cursed',    name: 'Проклятый пепел',  temp: 12, low: [52, 40, 66],    mid: [66, 50, 84],    high: [82, 62, 98],    tree: ['#140d1c', '#2b1e3b', '#9d68cf'] },
  };

  const DEPOSITS = { NONE: 0, IRON: 1, GOLD: 2, COAL: 3, CRYSTAL: 4 };

  const DISEASES = {
    0: null,
    1: { id: 1, key: 'fever',  name: 'Лихорадка',     color: '#ffd166', lethal: 0.07, contagious: 0.22, duration: 28, moodHit: 12 },
    2: { id: 2, key: 'typhus', name: 'Голодный тиф',  color: '#b8e058', lethal: 0.14, contagious: 0.30, duration: 36, moodHit: 22 },
    3: { id: 3, key: 'plague', name: 'Чёрная чума',   color: '#7fe052', lethal: 0.30, contagious: 0.45, duration: 42, moodHit: 36 },
    4: { id: 4, key: 'blight', name: 'Скверна бездны',color: '#c47dff', lethal: 0.24, contagious: 0.36, duration: 45, moodHit: 45, causesMadness: true },
  };

  const GOVERNMENTS = {
    monarchy:     { id: 'monarchy',     name: 'Монархия',        icon: '👑', taxMul: 1.0,  warMul: 1.15, techMul: 1.0,  moodBonus: 0  },
    republic:     { id: 'republic',     name: 'Республика',      icon: '⚖',  taxMul: 0.9,  warMul: 0.9,  techMul: 1.35, moodBonus: 12 },
    theocracy:    { id: 'theocracy',    name: 'Теократия',       icon: '☀',  taxMul: 1.05, warMul: 1.2,  techMul: 0.9,  moodBonus: 8  },
    dictatorship: { id: 'dictatorship', name: 'Диктатура',       icon: '⚔',  taxMul: 1.25, warMul: 1.45, techMul: 0.95, moodBonus: -10 },
    cult:         { id: 'cult',         name: 'Культ Бездны',    icon: '🐙', taxMul: 1.1,  warMul: 1.5,  techMul: 1.05, moodBonus: -6 },
    commune:      { id: 'commune',      name: 'Народная Коммуна',icon: '🔥', taxMul: 0.75, warMul: 1.1,  techMul: 1.15, moodBonus: 14 },
  };

  // 8 Classic 5-Stage Wonders of the World (Zeus: Master of Olympus / Poseidon style!)
  const WONDER_CATALOG = [
    { id: 'pyramid',      name: 'Великая Пирамида',     icon: '🔺', era: 1, bonus: 'mood+15, culture×1.5', color: '#e8c468', cost: { stone: 240, wood: 90,  iron: 20,  gold: 60 } },
    { id: 'poseidon',     name: 'Статуя Посейдона',     icon: '🔱', era: 2, bonus: 'рыба×2, защита флота от ураганов', color: '#5ee8ff', cost: { stone: 200, wood: 110, iron: 60,  gold: 90 } },
    { id: 'zeus',         name: 'Храм Зевса',           icon: '⚡', era: 2, bonus: 'мораль полков +25%, урон +15%', color: '#ffe88a', cost: { stone: 220, wood: 100, iron: 50,  gold: 110 } },
    { id: 'lighthouse',   name: 'Александрийский Маяк', icon: '🗼', era: 2, bonus: 'морская торговля ×1.8, дальность флота', color: '#ffd670', cost: { stone: 210, wood: 120, iron: 45,  gold: 85 } },
    { id: 'gardens',      name: 'Висячие Сады',         icon: '🌿', era: 2, bonus: 'еда ×1.6, рост семей +40%', color: '#78e08f', cost: { stone: 190, wood: 140, iron: 30,  gold: 95 } },
    { id: 'library',      name: 'Великая Библиотека',   icon: '📚', era: 3, bonus: 'наука ×1.7, шанс гениев ×2', color: '#8ac8ff', cost: { stone: 250, wood: 150, iron: 70,  gold: 130 } },
    { id: 'steam_tower',  name: 'Паровая Башня Титанов',icon: '🗼', era: 5, bonus: 'фабрики и поезда ×1.8, престиж', color: '#ff9654', cost: { stone: 240, wood: 100, iron: 260, gold: 180 } },
    { id: 'orbital_lift', name: 'Орбитальный Лифт',     icon: '🚀', era: 6, bonus: 'наука ×2.2, бесконечные эпохи', color: '#7ce8ff', cost: { stone: 260, wood: 80,  iron: 320, gold: 280 } },
  ];

  const WONDER_STAGES = [
    '1/5 · Котлован и фундамент',
    '2/5 · Колонны и несущий каркас',
    '3/5 · Своды, статуя и резьба',
    '4/5 · Золочение и освящение',
    '5/5 · Великое Чудо Света готово!',
  ];

  const ROLES = {
    CHILD: 0, PEASANT: 1, LUMBER: 2, MINER: 3, BUILDER: 4, ARTISAN: 5,
    MERCHANT: 6, HEALER: 7, SCHOLAR: 8, WARRIOR: 9, RANGED: 10, KNIGHT: 11,
  };

  const ROLE_NAMES = {
    0: 'Ребёнок', 1: 'Крестьянин', 2: 'Лесоруб', 3: 'Шахтёр', 4: 'Строитель',
    5: 'Мастер', 6: 'Купец', 7: 'Лекарь', 8: 'Учёный', 9: 'Пехотинец', 10: 'Стрелок', 11: 'Командир',
  };

  const TASKS = {
    IDLE: 0, GATHER: 1, HAUL: 2, BUILD: 3, CRAFT: 4, EAT: 5, SLEEP: 6,
    TAVERN: 7, HEAL: 8, STUDY: 9, MARCH: 10, FIGHT: 11, RETREAT: 12,
    REVOLT: 13, STRANGE_MOOD: 14, FLEE: 15, PRAY: 16,
  };

  const TASK_META = {
    0:  { label: 'Отдых', icon: '•', color: '#9aa4bd' },
    1:  { label: 'Добыча / Охота', icon: '⛏', color: '#7ed98b' },
    2:  { label: 'Несёт груз', icon: '📦', color: '#d4b46e' },
    3:  { label: 'Стройка / Чудо', icon: '⚒', color: '#7ac7f5' },
    4:  { label: 'Ремесло', icon: '🔨', color: '#ffad66' },
    5:  { label: 'Ест', icon: '🍞', color: '#ffe38a' },
    6:  { label: 'Спит дома', icon: '💤', color: '#9eb8ff' },
    7:  { label: 'Таверна', icon: '🍺', color: '#f5b86e' },
    8:  { label: 'Лечение', icon: '⚕', color: '#6be8d4' },
    9:  { label: 'Наука', icon: '📜', color: '#8ad4ff' },
    10: { label: 'В строю', icon: '🛡', color: '#ff8a66' },
    11: { label: 'В бою', icon: '⚔', color: '#ff5247' },
    12: { label: 'Отступает', icon: '🏳', color: '#d49eff' },
    13: { label: 'Революция!', icon: '🔥', color: '#ff426e' },
    14: { label: 'Вдохновение!', icon: '✨', color: '#fff08a' },
    15: { label: 'Спасается!', icon: '!', color: '#ff9642' },
    16: { label: 'Молится', icon: '🕯', color: '#f5cf6e' },
  };

  const TRAIT_BITS = {
    AMBITIOUS: 1 << 0, BLOODLUST: 1 << 1, PACIFIST: 1 << 2, WISE: 1 << 3,
    BRAVE: 1 << 4, BLESSED: 1 << 5, IMMORTAL: 1 << 6, MAD: 1 << 7,
    AVENGER: 1 << 8, GENIUS: 1 << 9, VETERAN: 1 << 10,
  };

  const TRAIT_INFO = [
    { bit: TRAIT_BITS.AMBITIOUS, id: 'ambitious', label: 'Амбициозный', icon: '👑', color: '#f5cf6e' },
    { bit: TRAIT_BITS.BLOODLUST, id: 'bloodlust', label: 'Кровожадный', icon: '🩸', color: '#ff5e6c' },
    { bit: TRAIT_BITS.PACIFIST,  id: 'pacifist',  label: 'Миротворец',  icon: '🕊', color: '#7ce8ff' },
    { bit: TRAIT_BITS.WISE,      id: 'wise',      label: 'Мудрый',      icon: '📜', color: '#8ee8a4' },
    { bit: TRAIT_BITS.BRAVE,     id: 'brave',     label: 'Храбрый',     icon: '🛡', color: '#ffbe6b' },
    { bit: TRAIT_BITS.BLESSED,   id: 'blessed',   label: 'Благословен', icon: '✨', color: '#ffe88a' },
    { bit: TRAIT_BITS.IMMORTAL,  id: 'immortal',  label: 'Бессмертный', icon: '♾',  color: '#6bf0d8' },
    { bit: TRAIT_BITS.MAD,       id: 'mad',       label: 'Безумный',    icon: '🤪', color: '#d48cff' },
    { bit: TRAIT_BITS.AVENGER,   id: 'avenger',   label: 'Мститель',    icon: '🔥', color: '#ff6e42' },
    { bit: TRAIT_BITS.GENIUS,    id: 'genius',    label: 'Гений',       icon: '💡', color: '#7ce8ff' },
    { bit: TRAIT_BITS.VETERAN,   id: 'veteran',   label: 'Ветеран',     icon: '⭐', color: '#ffd654' },
  ];

  const CARRY = { NONE: 0, WOOD: 1, STONE: 2, FOOD: 3, IRON: 4, GOLD: 5, COAL: 6, WEAPON: 7, CRYSTAL: 8 };

  const CLAN_NAMES = [
    'Железных', 'Рассвета', 'Каменных', 'Волчьих', 'Северных', 'Золотых', 'Ветров',
    'Молотобойцев', 'Звёздных', 'Лесных', 'Штормовых', 'Огненных', 'Речных', 'Клинковых',
    'Мудрых', 'Соколиных', 'Глубинных', 'Янтарных', 'Коронных', 'Медных',
  ];

  const FIRST_NAMES = {
    human: ['Альрик', 'Борис', 'Каэль', 'Лира', 'Эдвард', 'Мира', 'Роланд', 'Селена', 'Гаррет', 'Оливия', 'Марк', 'Анна', 'Юлий', 'Клео', 'Линь', 'Арджун'],
    orc:   ['Гром', 'Зуг', 'Каргаш', 'Тралл', 'Морг', 'Урша', 'Драг', 'Крош', 'Варг', 'Шак'],
    elf:   ['Эларион', 'Сильва', 'Тауриэль', 'Лиандр', 'Аэлин', 'Финрод', 'Нэа', 'Келеборн', 'Орион'],
    dwarf: ['Торин', 'Балин', 'Двалин', 'Бора', 'Гимли', 'Хельга', 'Дургин', 'Брог', 'Ульрик', 'Снорри'],
    cyber: ['Нова', 'Вектор', 'Зеро', 'Астра', 'Кай', 'Люмен', 'Орион', 'Синт', 'Валькирия', 'Апекс'],
  };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function pickName(style) { const arr = FIRST_NAMES[style] || FIRST_NAMES.human; return arr[(Math.random() * arr.length) | 0]; }
  function pickClan() { return CLAN_NAMES[(Math.random() * CLAN_NAMES.length) | 0]; }

  Object.assign(CE, {
    WORLD_SIZE_PRESETS, WORLD_SIZE_ID, WORLD_SIZE,
    MAP_W, MAP_H, TILE, CHUNK_TILES, CHUNKS_X, CHUNKS_Y, BUF_W, BUF_H, GLOBE_W, GLOBE_H,
    INF_CELL, INF_W, INF_H, SPATIAL_CELL, SPATIAL_W, SPATIAL_H,
    MAX_AGENTS, POP_SCALE, RIVER_COUNT, MAX_CARS, CITY_MAX_R, MAX_VEHICLES, DEFAULT_SEA_LEVEL, ELEV, ROADS,
    BIOMES, BIOME_META, DEPOSITS, DISEASES, GOVERNMENTS,
    WONDER_CATALOG, WONDER_STAGES,
    ROLES, ROLE_NAMES, TASKS, TASK_META, TRAIT_BITS, TRAIT_INFO, CARRY,
    CLAN_NAMES, FIRST_NAMES, clamp, wrapX, wrapDX, planetDist, pickName, pickClan,
  });
})(window);
