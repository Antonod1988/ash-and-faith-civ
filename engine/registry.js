// ASH & FAITH: CIVILIZATION ENGINE v6 — Data-Driven WorldRegistry & Live Pixel Sprite Compiler
// Holds Technologies (24+ base + AI-invented), Buildings, Vehicles, Creatures, City Styles & Reactive Triggers.
// Any System-2 LLM (Qwen 4 Max, Gemini, Ollama, OpenAI, Claude, MCP Agent) can register new content live!
(function (global) {
  'use strict';

  const CE = (global.CivEngine = global.CivEngine || {});

  // Built-in crisp pixel-art spriteGrids for Vehicles & Special Units (10x8 / 12x10)
  const DEFAULT_SPRITES = {
    veh_cart: {
      palette: { W: '#8a5d36', L: '#cfa468', G: '#ffd654', B: '#2a221c' },
      grid: [
        '..........',
        '..GGGG....',
        '.WWWWWW...',
        '.WLLLLW...',
        '.WWWWWW...',
        '..B..B....',
      ],
    },
    veh_steam_car: {
      palette: { S: '#6f7c8f', L: '#b8c6db', R: '#d94c34', Y: '#ffd654', C: '#2b2d38', F: '#ff9638', K: '#dbe4f0' },
      grid: [
        '.....KK...',
        '....CC....',
        '..RRCCY...',
        '.SSSSSSS..',
        '.SLLLLRS..',
        '..CC.CC...',
      ],
    },
    veh_armored_car: {
      palette: { M: '#4c5766', H: '#8c99ad', G: '#ffd24d', C: '#1d2028', R: '#ff5238' },
      grid: [
        '...MMHH...',
        '..MMMMMG..',
        '.MMMMMMMM.',
        '.MHHHHHHM.',
        '..CC..CC..',
      ],
    },
    veh_airship: {
      palette: { B: '#c7a474', H: '#f2dfb8', R: '#cf4234', W: '#694a2e', G: '#7ce8ff' },
      grid: [
        '..BBBBBB..',
        '.BHHHHHHB.',
        'BRBBBBBBBR',
        '.BBBBBBBB.',
        '...WGGW...',
      ],
    },
    veh_mech: {
      palette: { A: '#55657a', H: '#9db4d1', C: '#6be8ff', R: '#ff5a36', D: '#222733' },
      grid: [
        '...AAAA...',
        '..AACAAA..',
        '.AAHHHHAA.',
        '.RDAAAADR.',
        '..AA..AA..',
        '..DD..DD..',
      ],
    },
    cre_squid_lord: {
      palette: { P: '#247a66', L: '#48e6b8', E: '#ff426e', D: '#12332c' },
      grid: [
        '...PPPP...',
        '..PLLLLP..',
        '.PPPEEPPP.',
        '..PPPPPP..',
        '.P.P..P.P.',
        'D..D..D..D',
      ],
    },
    veh_train_loco: {
      palette: { B: '#2a2d36', R: '#cf3c2e', G: '#ffd24d', S: '#788599', K: '#e2ecf7', F: '#ff8a34' },
      grid: [
        '..KK......',
        '..BB..RR..',
        '.BBBBBRRR.',
        '.BSSGBBRR.',
        '.BBBBBBBB.',
        '..GG..GG..',
      ],
    },
    veh_train_wagon: {
      palette: { W: '#7a4d2c', L: '#ba8854', C: '#2b2d36', G: '#ffd24d', S: '#93a1b5' },
      grid: [
        '..SSSSSS..',
        '.WWWWWWWW.',
        '.WLLLLLLW.',
        '.WWWWWWWW.',
        '..CC..CC..',
      ],
    },
    sea_fish_boat: {
      palette: { W: '#8a5d36', S: '#f5efe1', B: '#4aa8e0', R: '#d9534f' },
      grid: [
        '....S.....',
        '...SSS....',
        '....S.....',
        '.WWWWWWW..',
        '..WWWWW...',
      ],
    },
    ship_galleon: {
      palette: { W: '#7a4d2c', L: '#b8834f', S: '#f7f1e1', R: '#cf4234', G: '#ffd654' },
      grid: [
        '....R.....',
        '..SSSSS...',
        '.SSSSSSS..',
        '..SSSSS...',
        'WWWWWWWWWW',
        '.WLLLLLLW.',
        '..WWWWWW..',
      ],
    },
    ship_frigate: {
      palette: { W: '#5c3c24', S: '#f5f2e8', B: '#2a3548', R: '#d9483b', G: '#ffd654' },
      grid: [
        '...R..R...',
        '..SS..SS..',
        '.SSS..SSS.',
        '..SS..SS..',
        'BBBBBBBBBB',
        '.WGGWWGGW.',
        '..WWWWWW..',
      ],
    },
    ship_ironclad: {
      palette: { M: '#546273', H: '#93a4ba', D: '#242b36', R: '#e65539', K: '#dce6f2', Y: '#ffd654' },
      grid: [
        '....KK....',
        '....DD....',
        '..MMHHMM..',
        '.MMMMMMMM.',
        'MMMRYYRMMM',
        '.DDDDDDDD.',
      ],
    },
    ship_cargo: {
      palette: { H: '#34495e', R: '#d94c34', B: '#3498db', G: '#2ecc71', Y: '#f1c40f', W: '#ecf0f1' },
      grid: [
        '.......WW.',
        '.RRBBGGWW.',
        '.RRBBYYWW.',
        'HHHHHHHHHH',
        '.HHHHHHHH.',
      ],
    },
    sub_diesel: {
      palette: { D: '#22313f', M: '#455a6e', L: '#7f9cb5', P: '#ffd654', C: '#5ee8ff' },
      grid: [
        '.....P....',
        '....MM....',
        '..MMMMMM..',
        '.DMLLCLMD.',
        '..DDDDDD..',
      ],
    },
    sub_nuclear: {
      palette: { D: '#16202b', M: '#2c3e50', C: '#48e6b8', R: '#ff5247', G: '#7ce8ff' },
      grid: [
        '....G.....',
        '....MM....',
        '.MMMMMMMM.',
        'DMCCRRCCMD',
        '.DDDDDDDD.',
      ],
    },
    aircraft_biplane: {
      palette: { W: '#d9534f', L: '#f7f1e1', M: '#3a4252', G: '#ffd654' },
      grid: [
        '..WWWWWW..',
        '....MM....',
        'LLLLGGLLLL',
        '....MM....',
        '...WWWW...',
      ],
    },
    sat_orbital: {
      palette: { B: '#2980b9', C: '#7ce8ff', G: '#ffd654', S: '#dce6f2' },
      grid: [
        'BB..SS..BB',
        'BC.SGGS.CB',
        'BB..SS..BB',
      ],
    },
    bld_oil_rig: {
      palette: { S: '#5d6b7d', L: '#a2b2c7', R: '#e65539', F: '#ffaa33', D: '#1e242e' },
      grid: [
        '....FF....',
        '...RRRR...',
        '..SSSSSS..',
        '.SLLLLLLS.',
        '..D....D..',
        '.DD....DD.',
      ],
    },
    bld_sub_pen: {
      palette: { C: '#5d6878', L: '#9aa8ba', D: '#182230', Y: '#ffd654', B: '#3a82d6' },
      grid: [
        '..CCCCCC..',
        '.CLLLLLLC.',
        '.CCYCCYCC.',
        '.CDDDDDDC.',
        '.CBBBBBBC.',
      ],
    },
    bld_spaceport: {
      palette: { W: '#e6effa', S: '#7c8fa8', C: '#5ee8ff', O: '#ff8a38', D: '#1f2838', R: '#ff4f5e' },
      grid: [
        '....WW....',
        '...WRRW...',
        '...WWWW.S.',
        '..SWWWWS..',
        '.S.WOO.S..',
        'DDCCCCCCDD',
      ],
    },
    cre_trex: {
      palette: { G: '#4a7c3f', L: '#75b557', B: '#d9c579', E: '#ffcf40', W: '#ffffff', D: '#274220' },
      grid: [
        '.....GGG..',
        '....GGEGG.',
        '....GGGWW.',
        '..GGGGGG..',
        '.GGLLBB...',
        'DD..G..G..',
      ],
    },
    cre_triceratops: {
      palette: { B: '#8c6b48', L: '#c29b6e', H: '#f2e8cf', D: '#4a3522', E: '#ffd166' },
      grid: [
        '......H.H.',
        '..BBB.BBE.',
        '.BLLLLBBBH',
        '.BBBBBBBB.',
        '..DD..DD..',
      ],
    },
    cre_pterodactyl: {
      palette: { P: '#a65c44', L: '#d98c64', C: '#ffcf70', D: '#5c2d20' },
      grid: [
        '.PP....PP.',
        'PLPP..PPLP',
        '..PPLLPP..',
        '....CC....',
        '....DD....',
      ],
    },
    cre_brachiosaurus: {
      palette: { G: '#588268', L: '#86b596', D: '#2c4738', E: '#ffe38a' },
      grid: [
        '.......GE.',
        '......GG..',
        '.....GG...',
        '..GGGGG...',
        '.GLLLLG...',
        'D..DD.DD..',
      ],
    },
  };

  // Base 6 Civilization Eras (System-2 can dynamically append Era 7, 8, 9... infinitely!)
  function createBaseEras() {
    return {
      1: { id: 1, roman: 'I',   name: 'Каменный век',     short: 'Эп.I · Камень',     style: 'tribal',     dmgMul: 1.0,  hpMul: 1.0,  gatherMul: 1.0,  reqTechs: 0,  reqPop: 0 },
      2: { id: 2, roman: 'II',  name: 'Бронзовый век',    short: 'Эп.II · Бронза',    style: 'timber',     dmgMul: 1.25, hpMul: 1.15, gatherMul: 1.25, reqTechs: 3,  reqPop: 45 },
      3: { id: 3, roman: 'III', name: 'Железный век',     short: 'Эп.III · Железо',   style: 'stone',      dmgMul: 1.55, hpMul: 1.38, gatherMul: 1.5,  reqTechs: 6,  reqPop: 75 },
      4: { id: 4, roman: 'IV',  name: 'Средневековье',    short: 'Эп.IV · Замки',     style: 'castle',     dmgMul: 1.9,  hpMul: 1.65, gatherMul: 1.8,  reqTechs: 10, reqPop: 110 },
      5: { id: 5, roman: 'V',   name: 'Индустриализация', short: 'Эп.V · Пар/Порох',  style: 'industrial', dmgMul: 2.35, hpMul: 1.95, gatherMul: 2.25, reqTechs: 14, reqPop: 150 },
      6: { id: 6, roman: 'VI',  name: 'Эра Сингулярности',short: 'Эп.VI · Империя',   style: 'futuristic', dmgMul: 2.9,  hpMul: 2.35, gatherMul: 2.8,  reqTechs: 18, reqPop: 190 },
    };
  }

  // City Visual Architecture Styles (cities visibly evolve their roofs, walls, chimneys & neon!)
  function createBaseCityStyles() {
    return {
      tribal:     { wall: '#785e43', roof: '#9c784e', accent: '#ffcf70', height: 5, smoke: false, glow: null },
      timber:     { wall: '#947350', roof: '#704532', accent: '#ffe18a', height: 7, smoke: false, glow: null },
      stone:      { wall: '#9ba4b5', roof: '#5a6882', accent: '#ffd670', height: 9, smoke: false, glow: null },
      castle:     { wall: '#bcc5d6', roof: '#3c527a', accent: '#ffe899', height: 11, smoke: false, glow: null },
      industrial: { wall: '#8f594a', roof: '#3d414d', accent: '#ffae52', height: 12, smoke: true,  glow: null },
      futuristic: { wall: '#cad8eb', roof: '#2a4566', accent: '#7ce8ff', height: 15, smoke: false, glow: '#6be8ff' },
    };
  }

  // 24 Real Technologies across 3 branches (Economy, Military, Science/Society)
  function createBaseTechs() {
    const list = [
      // --- ERA 1 -> 2 ---
      { id: 'agriculture',   name: 'Земледелие',        branch: 'economy',  era: 1, cost: 28,  prereq: [],                  icon: '🌾', desc: 'Фермы +40% еды, стабильный рост семей',             effects: { foodMul: 1.4 } },
      { id: 'wheel',         name: 'Колесо и Повозки',  branch: 'economy',  era: 1, cost: 34,  prereq: [],                  icon: '🛞', desc: 'Открывает конные повозки на дорогах между городами', effects: { unlockVehicle: 'cart', speedMul: 1.08 } },
      { id: 'bronze_work',   name: 'Бронзовое литьё',   branch: 'military', era: 1, cost: 36,  prereq: [],                  icon: '⚔', desc: 'Рудники и бронзовое оружие (+20% урон)',             effects: { unlockBuilding: 'mine', dmgMul: 1.2, equipTier: 1 } },
      { id: 'writing',       name: 'Письменность',      branch: 'science',  era: 1, cost: 32,  prereq: [],                  icon: '📜', desc: 'Ускоряет науку (+25%) и распространение идей',       effects: { techMul: 1.25 } },

      // --- ERA 2 -> 3 ---
      { id: 'masonry',       name: 'Каменное зодчество',branch: 'economy',  era: 2, cost: 55,  prereq: ['agriculture'],     icon: '🧱', desc: 'Каменные стены, склады и прочные дома',              effects: { unlockBuilding: 'wall', buildingHpMul: 1.35 } },
      { id: 'brewing',       name: 'Таверны и Эль',     branch: 'economy',  era: 2, cost: 52,  prereq: ['agriculture'],     icon: '🍺', desc: 'Таверны повышают настроение и создание семей!',       effects: { unlockBuilding: 'tavern', moodBonus: 12 } },
      { id: 'herbalism',     name: 'Травничество',      branch: 'science',  era: 2, cost: 58,  prereq: ['writing'],         icon: '🌿', desc: 'Лазареты лечат болезни и снижают смертность -40%',   effects: { unlockBuilding: 'infirmary', healMul: 1.6 } },
      { id: 'iron_forging',  name: 'Ковка железа',      branch: 'military', era: 2, cost: 65,  prereq: ['bronze_work'],     icon: '⚒', desc: 'Кузницы куют стальные мечи и броню (+30% урон)',      effects: { unlockBuilding: 'smithy', dmgMul: 1.3, equipTier: 2 } },

      // --- ERA 3 -> 4 ---
      { id: 'navigation',    name: 'Навигация и Флот',  branch: 'economy',  era: 3, cost: 85,  prereq: ['wheel'],           icon: '⛵', desc: 'Дальние торговые и десантные корабли',               effects: { unlockBuilding: 'dock', tradeMul: 1.35 } },
      { id: 'fortification', name: 'Фортификация',      branch: 'military', era: 3, cost: 92,  prereq: ['masonry', 'iron_forging'], icon: '🗼', desc: 'Сторожевые башни со стрелами и крепкие замки', effects: { unlockBuilding: 'tower', hpMul: 1.2 } },
      { id: 'philosophy',    name: 'Философия и Право', branch: 'science',  era: 3, cost: 88,  prereq: ['writing'],         icon: '🏛', desc: 'Академии и доступ к реформам власти',                effects: { unlockBuilding: 'academy', techMul: 1.35, moodBonus: 8 } },
      { id: 'chivalry',      name: 'Рыцарские полки',   branch: 'military', era: 3, cost: 98,  prereq: ['iron_forging'],    icon: '🛡', desc: 'Командиры полков дают ауру боевого духа +25%',       effects: { moraleBonus: 20, dmgMul: 1.22 } },

      // --- ERA 4 -> 5 ---
      { id: 'printing',      name: 'Книгопечатание',    branch: 'science',  era: 4, cost: 135, prereq: ['philosophy'],      icon: '📖', desc: 'Наука +45% и ускоренный MiroFish обмен идеями',      effects: { techMul: 1.45, memeSpreadMul: 1.5 } },
      { id: 'banking',       name: 'Гильдии и Банки',   branch: 'economy',  era: 4, cost: 130, prereq: ['navigation'],      icon: '🪙', desc: 'Рынки приносят ×1.6 золота, торговые галеоны',       effects: { goldMul: 1.6, tradeMul: 1.3, unlockVehicle: 'galleon' } },
      { id: 'naval_warfare', name: 'Линейный Флот',     branch: 'military', era: 4, cost: 145, prereq: ['navigation', 'gunpowder'], icon: '⛵', desc: 'Боевые фрегаты с пушками правят морями!',      effects: { unlockVehicle: 'frigate', dmgMul: 1.15 } },
      { id: 'gunpowder',     name: 'Порох и Пушки',     branch: 'military', era: 4, cost: 150, prereq: ['fortification'],   icon: '💣', desc: 'Башни бьют взрывными ядрами, мушкеты (+40% урон)',   effects: { cannonTowers: true, dmgMul: 1.4, equipTier: 3 } },
      { id: 'medicine',      name: 'Вакцинация',        branch: 'science',  era: 4, cost: 145, prereq: ['herbalism', 'philosophy'], icon: '⚕', desc: 'Останавливает эпидемии, массовый иммунитет',  effects: { healMul: 2.4, diseaseResist: 0.65 } },

      // --- ERA 5 -> 6 ---
      { id: 'steam_engine',  name: 'Паровой двигатель', branch: 'economy',  era: 5, cost: 200, prereq: ['banking', 'iron_forging'], icon: '🚂', desc: 'Фабрики, железные дороги, броненосцы и паровые авто!', effects: { unlockBuilding: 'factory', unlockVehicle: 'steam_car', gatherMul: 1.5 } },
      { id: 'submarines',    name: 'Подводные лодки',   branch: 'military', era: 5, cost: 215, prereq: ['steam_engine', 'navigation'], icon: '🚤', desc: 'Подводные лодки-невидимки с торпедами, сонаром и подводными верфями!', effects: { unlockVehicle: 'sub_diesel', unlockBuilding: 'sub_pen' } },
      { id: 'armored_war',   name: 'Броненосцы и Броневики', branch: 'military', era: 5, cost: 225, prereq: ['steam_engine', 'gunpowder'], icon: '🚢', desc: 'Стальные броненосцы на море и броневики на суше!', effects: { unlockVehicle: 'ironclad', dmgMul: 1.3 } },
      { id: 'aviation',      name: 'Дирижабли и Авиация',branch: 'science', era: 5, cost: 235, prereq: ['steam_engine', 'printing'], icon: '✈', desc: 'Дирижабли и самолёты летают над горами и океанами!', effects: { unlockVehicle: 'airship', tradeMul: 1.4 } },
      { id: 'universities',  name: 'Университеты',      branch: 'science',  era: 5, cost: 215, prereq: ['printing'],        icon: '🎓', desc: 'Резко повышает шанс гениев и Strange Mood артефактов', effects: { techMul: 1.5, geniusChance: 2.0 } },

      // --- ERA 6+ ---
      { id: 'aether_power',  name: 'Атом и Сингулярность', branch: 'science', era: 6, cost: 320, prereq: ['universities', 'aviation'], icon: '⚡', desc: 'Атомные подлодки, орбитальные спутники и мегаполисы!', effects: { unlockBuilding: 'wonder', unlockVehicle: 'sub_nuclear', gatherMul: 1.4, techMul: 1.5 } },
      { id: 'war_mechs',     name: 'Боевые Мехи и Спутники', branch: 'military',era: 6, cost: 340, prereq: ['armored_war', 'aether_power'], icon: '🤖', desc: 'Открывает боевых мехов и орбитальные спутники!', effects: { unlockVehicle: 'mech', dmgMul: 1.45, equipTier: 4 } },
    ];
    const map = Object.create(null);
    for (const t of list) map[t.id] = t;
    return map;
  }

  function createBaseVehicles() {
    return {
      // Land Vehicles
      cart:        { id: 'cart',        name: 'Повозка',             domain: 'land',      spriteId: 'veh_cart',         speed: 9.5,  flying: false, combat: false, cargo: 35,  hp: 60,  dmg: 0,  costIron: 4,  costWood: 18, costCoal: 0,  behaviors: [{ type: 'trade_cargo', resource: 'gold', bonusMul: 1.0 }] },
      steam_car:   { id: 'steam_car',   name: 'Паровая тачка',       domain: 'land',      spriteId: 'veh_steam_car',    speed: 15.5, flying: false, combat: false, cargo: 75,  hp: 110, dmg: 6,  costIron: 16, costWood: 10, costCoal: 8,  behaviors: [{ type: 'trade_cargo', resource: 'iron', bonusMul: 1.3 }] },
      armored_car: { id: 'armored_car', name: 'Броневик',            domain: 'land',      spriteId: 'veh_armored_car',  speed: 14.0, flying: false, combat: true,  cargo: 20,  hp: 240, dmg: 26, costIron: 28, costWood: 6,  costCoal: 12, behaviors: [{ type: 'bombard', range: 20, dmg: 26 }] },
      mech:        { id: 'mech',        name: 'Боевой Мех',          domain: 'amphibious',spriteId: 'veh_mech',         speed: 11.5, flying: false, combat: true,  cargo: 15,  hp: 420, dmg: 44, costIron: 45, costWood: 0,  costCoal: 20, behaviors: [{ type: 'bombard', range: 24, dmg: 44 }] },
      // Naval Ships (Sea Domain!)
      galleon:     { id: 'galleon',     name: 'Торговый Галеон',     domain: 'sea',       spriteId: 'ship_galleon',     speed: 14.0, flying: false, combat: false, cargo: 110, hp: 140, dmg: 10, costIron: 6,  costWood: 30, costCoal: 0,  behaviors: [{ type: 'trade_cargo', resource: 'gold', bonusMul: 1.6 }] },
      frigate:     { id: 'frigate',     name: 'Боевой Фрегат',       domain: 'sea',       spriteId: 'ship_frigate',     speed: 15.5, flying: false, combat: true,  cargo: 45,  hp: 240, dmg: 28, costIron: 14, costWood: 36, costCoal: 0,  behaviors: [{ type: 'bombard', range: 26, dmg: 28 }, { type: 'amphibious_drop', count: 8 }] },
      ironclad:    { id: 'ironclad',    name: 'Стальной Броненосец', domain: 'sea',       spriteId: 'ship_ironclad',    speed: 14.5, flying: false, combat: true,  cargo: 50,  hp: 420, dmg: 42, costIron: 34, costWood: 12, costCoal: 14, behaviors: [{ type: 'bombard', range: 32, dmg: 42, crater: true }, { type: 'sonar_scan', radius: 48 }] },
      cargo_ship:  { id: 'cargo_ship',  name: 'Контейнеровоз',       domain: 'sea',       spriteId: 'ship_cargo',       speed: 16.0, flying: false, combat: false, cargo: 180, hp: 200, dmg: 0,  costIron: 24, costWood: 10, costCoal: 12, behaviors: [{ type: 'trade_cargo', resource: 'gold', bonusMul: 2.2 }] },
      // Submarines (Submerged Domain — Stealth, Torpedoes, Deep-Sea Mining, Immune to Surface Hurricanes!)
      sub_diesel:  { id: 'sub_diesel',  name: 'Дизельная Подлодка',  domain: 'submerged', spriteId: 'sub_diesel',       speed: 13.5, flying: false, combat: true,  stealth: true, cargo: 30, hp: 260, dmg: 38, costIron: 30, costWood: 4, costCoal: 14, behaviors: [{ type: 'stealth_dive', depth: 1 }, { type: 'torpedo_strike', range: 30, dmg: 42 }, { type: 'sonar_scan', radius: 55 }] },
      sub_nuclear: { id: 'sub_nuclear', name: 'Атомная Субмарина',   domain: 'submerged', spriteId: 'sub_nuclear',      speed: 17.5, flying: false, combat: true,  stealth: true, cargo: 40, hp: 460, dmg: 58, costIron: 46, costWood: 0, costCoal: 20, behaviors: [{ type: 'stealth_dive', depth: 2 }, { type: 'torpedo_strike', range: 42, dmg: 60 }, { type: 'deep_mine', resource: 'oil', rate: 2.5 }, { type: 'sonar_scan', radius: 70 }] },
      // Air & Orbit
      airship:     { id: 'airship',     name: 'Дирижабль',           domain: 'air',       spriteId: 'veh_airship',      speed: 17.5, flying: true,  combat: true,  cargo: 90,  hp: 220, dmg: 22, costIron: 24, costWood: 22, costCoal: 14, behaviors: [{ type: 'trade_cargo', resource: 'gold', bonusMul: 1.5 }, { type: 'bombard', range: 22, dmg: 22 }] },
      biplane:     { id: 'biplane',     name: 'Аэроплан-Разведчик',  domain: 'air',       spriteId: 'aircraft_biplane', speed: 24.0, flying: true,  combat: true,  cargo: 20,  hp: 150, dmg: 28, costIron: 20, costWood: 14, costCoal: 10, behaviors: [{ type: 'bombard', range: 26, dmg: 28 }] },
      sat_orbital: { id: 'sat_orbital', name: 'Орбитальный Спутник', domain: 'orbit',     spriteId: 'sat_orbital',      speed: 26.0, flying: true,  combat: false, cargo: 0,   hp: 300, dmg: 0,  costIron: 40, costWood: 0,  costCoal: 25, behaviors: [{ type: 'sonar_scan', radius: 120 }, { type: 'produce_resource', resource: 'science', rate: 3.5 }] },
    };
  }

  function createBaseBuildings() {
    return {
      hall:      { id: 'hall',      name: 'Ратуша',      wood: 0,  stone: 0,  iron: 0,  gold: 0,  hp: 360, cap: 96 },
      house:     { id: 'house',     name: 'Дом семьи',   wood: 14, stone: 4,  iron: 0,  gold: 0,  hp: 90,  cap: 42 },
      farm:      { id: 'farm',      name: 'Ферма',       wood: 14, stone: 0,  iron: 0,  gold: 0,  hp: 85,  cap: 0 },
      warehouse: { id: 'warehouse', name: 'Склад',       wood: 18, stone: 8,  iron: 0,  gold: 0,  hp: 130, cap: 0 },
      quarry:    { id: 'quarry',    name: 'Каменоломня', wood: 16, stone: 0,  iron: 0,  gold: 0,  hp: 110, cap: 0 },
      mine:      { id: 'mine',      name: 'Рудник',      wood: 20, stone: 10, iron: 0,  gold: 0,  hp: 120, cap: 0, reqTech: 'bronze_work' },
      tavern:    { id: 'tavern',    name: 'Таверна',     wood: 22, stone: 8,  iron: 0,  gold: 4,  hp: 120, cap: 0, reqTech: 'brewing' },
      infirmary: { id: 'infirmary', name: 'Лазарет',     wood: 20, stone: 12, iron: 4,  gold: 6,  hp: 130, cap: 0, reqTech: 'herbalism' },
      smithy:    { id: 'smithy',    name: 'Кузница',     wood: 20, stone: 16, iron: 10, gold: 0,  hp: 150, cap: 0, reqTech: 'iron_forging' },
      market:    { id: 'market',    name: 'Рынок',       wood: 22, stone: 10, iron: 0,  gold: 0,  hp: 120, cap: 0 },
      barracks:  { id: 'barracks',  name: 'Казарма',     wood: 24, stone: 14, iron: 8,  gold: 0,  hp: 180, cap: 8 },
      dock:      { id: 'dock',      name: 'Порт',        wood: 22, stone: 6,  iron: 0,  gold: 0,  hp: 130, cap: 0 },
      tower:     { id: 'tower',     name: 'Башня',       wood: 14, stone: 18, iron: 6,  gold: 0,  hp: 210, cap: 0, reqTech: 'fortification' },
      wall:      { id: 'wall',      name: 'Стена',       wood: 4,  stone: 12, iron: 0,  gold: 0,  hp: 260, cap: 0, reqTech: 'masonry' },
      academy:   { id: 'academy',   name: 'Академия',    wood: 26, stone: 28, iron: 8,  gold: 16, hp: 190, cap: 0, reqTech: 'philosophy' },
      theater:   { id: 'theater',   name: 'Театр / Искусство', wood: 24, stone: 22, iron: 0, gold: 14, hp: 165, cap: 0, reqTech: 'writing' },
      factory:   { id: 'factory',   name: 'Фабрика',     wood: 24, stone: 34, iron: 26, gold: 18, hp: 240, cap: 0, reqTech: 'steam_engine' },
      station:   { id: 'station',   name: 'Ж/Д Вокзал',  wood: 22, stone: 28, iron: 24, gold: 14, hp: 220, cap: 0, reqTech: 'steam_engine' },
      sub_pen:   { id: 'sub_pen',   name: 'Подводная Верфь', wood: 24, stone: 30, iron: 32, gold: 20, hp: 260, cap: 0, reqTech: 'submarines', onCoast: true, spriteId: 'bld_sub_pen', spawnsVehicle: 'sub_diesel' },
      oil_rig:   { id: 'oil_rig',   name: 'Морская Платформа', wood: 20, stone: 18, iron: 30, gold: 22, hp: 220, cap: 0, reqTech: 'steam_engine', onWater: true, spriteId: 'bld_oil_rig', produces: { coal: 2.4, gold: 2.2 } },
      temple:    { id: 'temple',    name: 'Храм',        wood: 22, stone: 24, iron: 0,  gold: 10, hp: 280, cap: 0 },
      spaceport: { id: 'spaceport', name: 'Космодром',   wood: 10, stone: 44, iron: 55, gold: 48, hp: 340, cap: 10, reqTech: 'aether_power', spriteId: 'bld_spaceport', spawnsVehicle: 'sat_orbital' },
      wonder:    { id: 'wonder',    name: 'Чудо Света',  wood: 40, stone: 70, iron: 45, gold: 60, hp: 500, cap: 20, reqTech: 'aether_power' },
    };
  }

  function createBaseCreatures() {
    return {
      deer:   { id: 'deer',   name: 'Олень',            hp: 20,  speed: 6.0,  dmg: 0,  cd: 1.5,  hostile: false, flying: false, size: 1, effect: null },
      wolf:   { id: 'wolf',   name: 'Волк',             hp: 34,  speed: 9.0,  dmg: 9,  cd: 0.75, hostile: true,  flying: false, size: 1, effect: null },
      troll:  { id: 'troll',  name: 'Пепельный Тролль', hp: 320, speed: 4.5,  dmg: 28, cd: 1.05, hostile: true,  flying: false, size: 2, effect: 'splash' },
      dragon: { id: 'dragon', name: 'Огненный Дракон',  hp: 420, speed: 13.5, dmg: 24, cd: 1.2,  hostile: true,  flying: true,  size: 2, effect: 'fire_breath' },
      titan:  { id: 'titan',  name: 'Божественный Титан',hp: 480,speed: 6.0,  dmg: 36, cd: 0.85, hostile: false, flying: false, size: 2, effect: 'heal_aura' },
      undead: { id: 'undead', name: 'Скелет',           hp: 36,  speed: 6.8,  dmg: 11, cd: 0.8,  hostile: true,  flying: false, size: 1, effect: null },
      squid_lord: { id: 'squid_lord', name: 'Жрец Бездны', spriteId: 'cre_squid_lord', hp: 290, speed: 6.2, dmg: 24, cd: 1.0, hostile: true, flying: false, size: 2, effect: 'madness_aura' },
      trex:          { id: 'trex',          name: 'Тираннозавр (T-Rex)', spriteId: 'cre_trex',          hp: 360, speed: 9.2,  dmg: 32, cd: 0.95, hostile: true,  flying: false, size: 2, effect: 'splash' },
      triceratops:   { id: 'triceratops',   name: 'Трицератопс',         spriteId: 'cre_triceratops',   hp: 260, speed: 5.8,  dmg: 18, cd: 1.2,  hostile: false, flying: false, size: 2, effect: null },
      pterodactyl:   { id: 'pterodactyl',   name: 'Птеродактиль',        spriteId: 'cre_pterodactyl',   hp: 140, speed: 15.5, dmg: 14, cd: 1.1,  hostile: true,  flying: true,  size: 1.6, effect: null },
      brachiosaurus: { id: 'brachiosaurus', name: 'Брахиозавр',          spriteId: 'cre_brachiosaurus', hp: 440, speed: 4.2,  dmg: 16, cd: 1.5,  hostile: false, flying: false, size: 2.3, effect: null },
    };
  }

  class WorldRegistry {
    constructor() {
      this.sprites = Object.create(null); // id -> HTMLCanvasElement
      this.spriteSources = Object.create(null); // id -> { grid, palette }
      this.reset();
    }

    reset(pack) {
      this.settingId = (pack && pack.id) || 'civ_history';
      this.settingName = (pack && pack.name) || 'Реальная Цивилизация';
      this.races = Object.assign(Object.create(null), (pack && pack.races) || {});
      this.eras = createBaseEras();
      this.cityStyles = createBaseCityStyles();
      this.techs = createBaseTechs();
      this.buildings = createBaseBuildings();
      this.vehicles = createBaseVehicles();
      this.creatures = createBaseCreatures();
      this.triggers = []; // Reactive DSL rules: { id, event, chance, effect, params, label }
      this.artifacts = []; // Legendary Dwarf Fortress artifacts created during Strange Mood!
      this.customAssetsLog = []; // Tracks AI-invented sprites/techs/units/buildings/wonders/mechanics!
      this.customResources = Object.create(null); // World-specific AI resources: { id, name, icon, color }
      this.wondersCatalog = (CE.WONDER_CATALOG || []).map((w) => Object.assign({}, w));
      this.activeMechanics = []; // Human-readable list of AI-introduced mechanics (e.g. Submarines, Offshore Oil, Mana Economy)

      // Compile built-in pixel spriteGrids
      for (const sid of Object.keys(DEFAULT_SPRITES)) {
        const sp = DEFAULT_SPRITES[sid];
        this.compileSpriteGrid(sid, sp.grid, sp.palette);
      }

      // Apply pack overrides (e.g., Fantasy magic techs, Steampunk early steam, Post-apoc buggies)
      if (pack && pack.extraTechs) {
        for (const t of pack.extraTechs) this.registerTech(t);
      }
      if (pack && pack.extraVehicles) {
        for (const v of pack.extraVehicles) this.registerVehicle(v);
      }
      if (pack && pack.extraCreatures) {
        for (const c of pack.extraCreatures) this.registerCreature(c);
      }
      if (pack && pack.extraSprites) {
        for (const sid of Object.keys(pack.extraSprites)) {
          this.compileSpriteGrid(sid, pack.extraSprites[sid].grid, pack.extraSprites[sid].palette);
        }
      }
    }

    // Compile a crisp pixel-art spriteGrid (array of strings + palette dict) into an offscreen Canvas in ~0.1 ms!
    compileSpriteGrid(id, grid, palette) {
      if (!id || !Array.isArray(grid) || !grid.length || !palette) return null;
      const rows = Math.min(16, grid.length);
      const cols = Math.min(16, Math.max(...grid.map((r) => String(r).length)));
      if (cols <= 0 || rows <= 0) return null;

      // Add 1px dark outline around non-transparent pixels for crisp readable pixel art!
      const c = document.createElement('canvas');
      c.width = cols + 2;
      c.height = rows + 2;
      const ctx = c.getContext('2d');

      const filled = [];
      for (let y = 0; y < rows; y++) {
        const line = String(grid[y] || '');
        for (let x = 0; x < cols; x++) {
          const ch = line[x];
          if (ch && ch !== '.' && ch !== ' ' && palette[ch]) {
            filled.push([x + 1, y + 1, palette[ch]]);
          }
        }
      }
      // Outline pass
      ctx.fillStyle = '#09090f';
      for (let i = 0; i < filled.length; i++) {
        const [px, py] = filled[i];
        ctx.fillRect(px - 1, py, 3, 1);
        ctx.fillRect(px, py - 1, 1, 3);
      }
      // Color pass
      for (let i = 0; i < filled.length; i++) {
        const [px, py, col] = filled[i];
        ctx.fillStyle = col;
        ctx.fillRect(px, py, 1, 1);
      }
      this.sprites[id] = c;
      this.spriteSources[id] = { grid, palette };
      return c;
    }

    registerTech(spec) {
      if (!spec || !spec.id) return null;
      const t = {
        id: String(spec.id).replace(/[^a-zA-Z0-9_-]/g, '_'),
        name: spec.name || spec.id,
        branch: ['economy', 'military', 'science'].includes(spec.branch) ? spec.branch : 'science',
        era: CE.clamp(Number(spec.era) || 5, 1, 12),
        cost: CE.clamp(Number(spec.cost) || 140, 20, 1200),
        prereq: Array.isArray(spec.prereq) ? spec.prereq.filter((p) => Boolean(this.techs[p])) : [],
        icon: spec.icon || '⚡',
        desc: spec.desc || 'Новая технология, открытая ИИ-Изобретателем',
        effects: spec.effects || {},
        aiCreated: Boolean(spec.aiCreated),
      };
      this.techs[t.id] = t;
      if (t.aiCreated) this.customAssetsLog.unshift({ kind: 'tech', id: t.id, name: `${t.icon} ${t.name}` });
      return t;
    }

    registerVehicle(spec) {
      if (!spec || !spec.id) return null;
      const vid = String(spec.id).replace(/[^a-zA-Z0-9_-]/g, '_');
      const spriteId = `veh_${vid}`;
      if (spec.spriteGrid && spec.palette) {
        this.compileSpriteGrid(spriteId, spec.spriteGrid, spec.palette);
      }
      const dom = ['land', 'sea', 'submerged', 'amphibious', 'air', 'orbit'].includes(spec.domain)
        ? spec.domain
        : (spec.flying ? 'air' : 'land');
      const v = {
        id: vid,
        name: spec.name || vid,
        domain: dom,
        spriteId: this.sprites[spriteId] ? spriteId : (spec.spriteId || (dom === 'submerged' ? 'sub_diesel' : dom === 'sea' ? 'ship_ironclad' : dom === 'air' ? 'veh_airship' : dom === 'orbit' ? 'sat_orbital' : 'veh_steam_car')),
        speed: CE.clamp(Number(spec.speed) || 15, 5, 30),
        flying: dom === 'air' || dom === 'orbit' || Boolean(spec.flying),
        stealth: dom === 'submerged' || Boolean(spec.stealth),
        combat: Boolean(spec.combat),
        cargo: CE.clamp(Number(spec.cargo) || 60, 10, 240),
        hp: CE.clamp(Number(spec.hp) || 180, 40, 1200),
        dmg: CE.clamp(Number(spec.dmg) || 22, 0, 150),
        costIron: CE.clamp(Number(spec.costIron) || 16, 0, 80),
        costWood: CE.clamp(Number(spec.costWood) || 8, 0, 80),
        costCoal: CE.clamp(Number(spec.costCoal) || 8, 0, 60),
        behaviors: Array.isArray(spec.behaviors) ? spec.behaviors : [],
        aiCreated: Boolean(spec.aiCreated),
      };
      this.vehicles[vid] = v;
      if (v.aiCreated) {
        const icon = dom === 'submerged' ? '🚤' : dom === 'sea' ? '🚢' : dom === 'air' ? '✈' : dom === 'orbit' ? '🛰' : '🚗';
        this.customAssetsLog.unshift({ kind: 'vehicle', id: vid, name: `${icon} ${v.name}`, spriteId: v.spriteId });
      }
      return v;
    }

    // Universal AI Building Registration (land, coastal, OR offshore onWater: true! Custom spriteGrid + economy + unit spawner!)
    registerBuilding(spec) {
      if (!spec || !spec.id) return null;
      const bid = String(spec.id).replace(/[^a-zA-Z0-9_-]/g, '_');
      const spriteId = `bld_${bid}`;
      if (spec.spriteGrid && spec.palette) {
        this.compileSpriteGrid(spriteId, spec.spriteGrid, spec.palette);
      }
      const b = {
        id: bid,
        name: spec.name || bid,
        spriteId: this.sprites[spriteId] ? spriteId : (spec.spriteId || (spec.onWater ? 'bld_oil_rig' : 'bld_sub_pen')),
        wood: CE.clamp(Number(spec.wood) || 20, 0, 120),
        stone: CE.clamp(Number(spec.stone) || 16, 0, 120),
        iron: CE.clamp(Number(spec.iron) || 14, 0, 120),
        gold: CE.clamp(Number(spec.gold) || 12, 0, 120),
        hp: CE.clamp(Number(spec.hp) || 200, 60, 1000),
        cap: CE.clamp(Number(spec.cap) || 0, 0, 60),
        onWater: Boolean(spec.onWater),
        onCoast: Boolean(spec.onCoast),
        produces: spec.produces || null, // e.g. { gold: 2.5, oil: 3.0, science: 2.0 }
        spawnsVehicle: spec.spawnsVehicle || null,
        reqTech: spec.reqTech || null,
        aiCreated: Boolean(spec.aiCreated),
      };
      this.buildings[bid] = b;
      if (b.aiCreated) this.customAssetsLog.unshift({ kind: 'building', id: bid, name: `🏗 ${b.name}`, spriteId: b.spriteId });
      return b;
    }

    // Universal AI 5-Stage Wonder Registration!
    registerWonder(spec) {
      if (!spec || !spec.id) return null;
      const wid = String(spec.id).replace(/[^a-zA-Z0-9_-]/g, '_');
      const spriteId = `wnd_${wid}`;
      if (spec.spriteGrid && spec.palette) {
        this.compileSpriteGrid(spriteId, spec.spriteGrid, spec.palette);
      }
      const w = {
        id: wid,
        name: spec.name || wid,
        icon: spec.icon || '🏛',
        era: CE.clamp(Number(spec.era) || 3, 1, 10),
        bonus: spec.bonus || 'престиж и мощь империи',
        color: spec.color || '#ffe38a',
        spriteId: this.sprites[spriteId] ? spriteId : null,
        cost: spec.cost || { stone: 220, wood: 110, iron: 90, gold: 120 },
        aiCreated: Boolean(spec.aiCreated),
      };
      this.wondersCatalog = this.wondersCatalog.filter((x) => x.id !== wid);
      this.wondersCatalog.unshift(w);
      if (w.aiCreated) this.customAssetsLog.unshift({ kind: 'wonder', id: wid, name: `${w.icon} ${w.name}`, spriteId: w.spriteId });
      return w;
    }

    registerResource(spec) {
      if (!spec || !spec.id) return null;
      const rid = String(spec.id).replace(/[^a-zA-Z0-9_-]/g, '_');
      const r = {
        id: rid,
        name: spec.name || rid,
        icon: spec.icon || '💠',
        color: spec.color || '#7ce8ff',
      };
      this.customResources[rid] = r;
      this.customAssetsLog.unshift({ kind: 'resource', id: rid, name: `${r.icon} ${r.name}` });
      return r;
    }

    registerRace(spec) {
      if (!spec || !spec.id) return null;
      const rid = String(spec.id).replace(/[^a-zA-Z0-9_-]/g, '_');
      const r = {
        id: rid,
        name: spec.name || rid,
        icon: spec.icon || '🧑',
        skin: spec.skin || '#e5bd9c',
        hair: spec.hair || '#4a321f',
        style: ['human', 'orc', 'elf', 'dwarf', 'cyber'].includes(spec.style) ? spec.style : 'human',
        hpMul: CE.clamp(Number(spec.hpMul) || 1.0, 0.7, 1.8),
        dmgMul: CE.clamp(Number(spec.dmgMul) || 1.0, 0.7, 1.8),
        speedMul: CE.clamp(Number(spec.speedMul) || 1.0, 0.8, 1.5),
        gatherMul: CE.clamp(Number(spec.gatherMul) || 1.0, 0.7, 1.8),
        techMul: CE.clamp(Number(spec.techMul) || 1.0, 0.7, 1.8),
      };
      this.races[rid] = r;
      return r;
    }

    // Exposes built-in sprite templates, domains & Behavior DSL blocks so ANY LLM can reuse/remix them!
    getTemplateReference() {
      return {
        domains: ['land', 'sea', 'submerged', 'amphibious', 'air', 'orbit'],
        behaviors: [
          'torpedo_strike (submerged/sea underwater torpedo with bubbles)',
          'stealth_dive (submerged stealth, immune to surface hurricanes & shore towers)',
          'deep_mine (harvests gold/oil/custom resource directly from ocean floor)',
          'bombard (long-range cannon/missile barrage, optional crater)',
          'amphibious_drop (lands marines/soldiers on enemy shore)',
          'trade_cargo (merchant vessel / container ship earning gold & resources)',
          'sonar_scan (reveals hidden submarines & sea monsters with sonar rings)',
          'produce_resource (generates gold/science/food/custom resource passively)',
          'terraform_paint (changes biome/terrain along path)',
          'heal_aura | madness_aura',
        ],
        sprite_templates: Object.keys(this.sprites).slice(0, 20),
      };
    }

    registerCreature(spec) {
      if (!spec || !spec.id) return null;
      const cid = String(spec.id).replace(/[^a-zA-Z0-9_-]/g, '_');
      const spriteId = `cre_${cid}`;
      if (spec.spriteGrid && spec.palette) {
        this.compileSpriteGrid(spriteId, spec.spriteGrid, spec.palette);
      }
      const c = {
        id: cid,
        name: spec.name || cid,
        spriteId: this.sprites[spriteId] ? spriteId : (spec.spriteId || 'cre_squid_lord'),
        hp: CE.clamp(Number(spec.hp) || 260, 20, 1500),
        speed: CE.clamp(Number(spec.speed) || 7, 2, 20),
        dmg: CE.clamp(Number(spec.dmg) || 22, 0, 120),
        cd: CE.clamp(Number(spec.cd) || 1.0, 0.4, 3.0),
        hostile: spec.hostile !== false,
        flying: Boolean(spec.flying),
        size: CE.clamp(Number(spec.size) || 2, 1, 3),
        effect: spec.effect || null, // 'splash' | 'fire_breath' | 'madness_aura' | 'heal_aura' | 'plague_aura'
        aiCreated: Boolean(spec.aiCreated),
      };
      this.creatures[cid] = c;
      if (c.aiCreated) this.customAssetsLog.unshift({ kind: 'creature', id: cid, name: `👾 ${c.name}`, spriteId: c.spriteId });
      return c;
    }

    registerEra(spec) {
      const nextId = Math.max(...Object.keys(this.eras).map(Number)) + 1;
      const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
      const styleId = `era_style_${nextId}`;
      if (spec.cityStyle) {
        this.cityStyles[styleId] = Object.assign({ wall: '#d2e2f5', roof: '#34527a', accent: '#7ce8ff', height: 16, smoke: false, glow: '#7ce8ff' }, spec.cityStyle);
      }
      const e = {
        id: nextId,
        roman: romans[nextId - 1] || String(nextId),
        name: spec.name || `Эпоха ${nextId}`,
        short: `Эп.${romans[nextId - 1] || nextId} · ${(spec.name || 'Новая эра').slice(0, 12)}`,
        style: spec.cityStyle ? styleId : 'futuristic',
        dmgMul: 2.9 + (nextId - 6) * 0.55,
        hpMul: 2.35 + (nextId - 6) * 0.4,
        gatherMul: 2.8 + (nextId - 6) * 0.5,
        reqTechs: 18 + (nextId - 6) * 2,
        reqPop: 190 + (nextId - 6) * 25,
        aiCreated: true,
      };
      this.eras[nextId] = e;
      this.customAssetsLog.unshift({ kind: 'era', id: String(nextId), name: `🏛 ${e.short}` });
      return e;
    }

    registerTrigger(spec) {
      if (!spec || !spec.event || !spec.effect) return null;
      const tr = {
        id: spec.id || `trig_${this.triggers.length + 1}`,
        event: spec.event, // 'on_unit_death' | 'on_era_up' | 'on_revolution' | 'every_n_seconds'
        chance: CE.clamp(Number(spec.chance) || 0.35, 0.02, 1.0),
        interval: CE.clamp(Number(spec.interval) || 12, 4, 60),
        cd: Number(spec.interval) || 12,
        effect: spec.effect, // 'spawn_undead' | 'spawn_creature' | 'spread_biome' | 'madness_burst' | 'tech_surge' | 'plague_outbreak'
        params: spec.params || {},
        label: spec.label || `${spec.event} → ${spec.effect}`,
      };
      this.triggers.push(tr);
      if (this.triggers.length > 8) this.triggers.shift();
      return tr;
    }
  }

  CE.WorldRegistry = WorldRegistry;
  CE.DEFAULT_SPRITES = DEFAULT_SPRITES;
})(window);
