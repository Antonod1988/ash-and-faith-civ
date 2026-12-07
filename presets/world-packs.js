// ASH & FAITH v7 — Planetary World Packs (Real Earth 12 Civs + Giant Procedural Worlds + Start Era Presets!)
(function (global) {
  'use strict';

  const CE = (global.CivEngine = global.CivEngine || {});
  const { MAP_W, MAP_H } = CE;

  // Starting Era Preset Tech Bundles (so player can start in Stone Age, Antiquity, Medieval, Industrial Steam/Rail, or Modern!)
  const START_ERA_PRESETS = {
    1: { id: 1, name: 'Эпоха I · Древний мир (с нуля)', techs: [], startBuildings: [] },
    2: { id: 2, name: 'Эпоха II · Античность (дороги, таверны, Чудеса)', techs: ['agriculture', 'wheel', 'bronze_work', 'writing'], startBuildings: ['tavern', 'mine'] },
    3: { id: 3, name: 'Эпоха III · Железный век (кузницы, театры, флот)', techs: ['agriculture', 'wheel', 'bronze_work', 'writing', 'masonry', 'brewing', 'herbalism', 'iron_forging'], startBuildings: ['tavern', 'mine', 'smithy', 'theater', 'infirmary'] },
    4: { id: 4, name: 'Эпоха IV · Средневековье (замки, академии, башни)', techs: ['agriculture', 'wheel', 'bronze_work', 'writing', 'masonry', 'brewing', 'herbalism', 'iron_forging', 'navigation', 'fortification', 'philosophy', 'chivalry'], startBuildings: ['tavern', 'mine', 'smithy', 'theater', 'academy', 'tower'] },
    5: { id: 5, name: 'Эпоха V · Индустриализация (ЖД, поезда, паровые тачки!)', techs: ['agriculture', 'wheel', 'bronze_work', 'writing', 'masonry', 'brewing', 'herbalism', 'iron_forging', 'navigation', 'fortification', 'philosophy', 'chivalry', 'printing', 'banking', 'gunpowder', 'medicine', 'steam_engine'], startBuildings: ['tavern', 'mine', 'smithy', 'theater', 'academy', 'factory', 'station'] },
    6: { id: 6, name: 'Эпоха VI · Мегаполисы и Сингулярность (дирижабли, небоскрёбы)', techs: ['agriculture', 'wheel', 'bronze_work', 'writing', 'masonry', 'brewing', 'herbalism', 'iron_forging', 'navigation', 'fortification', 'philosophy', 'chivalry', 'printing', 'banking', 'gunpowder', 'medicine', 'steam_engine', 'armored_war', 'aviation', 'universities', 'aether_power'], startBuildings: ['tavern', 'mine', 'smithy', 'theater', 'academy', 'factory', 'station', 'infirmary'] },
  };

  function earthCivsScaled() {
    const popMul = CE.POP_SCALE || 1.6;
    return (CE.EARTH_STARTING_CIVS || []).map((c) => ({
      id: c.id, race: c.race, name: c.name, color: c.color, cloak: c.cloak,
      cx: Math.round(c.u * MAP_W), cy: Math.round(c.v * MAP_H),
      gov: c.gov, startPop: Math.round((c.startPop || 65) * popMul),
    }));
  }

  const WORLD_PACKS = {
    earth_real: {
      id: 'earth_real',
      name: 'Планета Земля (6 континентов)',
      icon: '🌍',
      isEarth: true,
      desc: 'Гигантская 3D-Земля 2048×1024: Евразия, Африка, обе Америки, Австралия, 12 исторических держав (Рим, Египет, Китай, Русь, Майя, Инки...), циклоны и океаны!',
      seaLevel: 76,
      wildlifeHostile: false,
      religions: [
        { name: 'Христианство',      icon: '✝', color: '#ffe38a', tenet: 'peace',   desc: '+Настроение, дипломатия и милосердие' },
        { name: 'Ислам',             icon: '☪', color: '#78e08f', tenet: 'science', desc: '+Наука, торговля и медицина' },
        { name: 'Буддизм',           icon: '☸', color: '#ffd166', tenet: 'heal',    desc: '+Гармония, здоровье и стойкость к бунтам' },
        { name: 'Индуизм',           icon: '🕉', color: '#ff9ec7', tenet: 'peace',   desc: '+Культура, семьи и храмы' },
        { name: 'Античный Пантеон',  icon: '⚡', color: '#64d8ff', tenet: 'crusade', desc: '+Боевой дух и постройка Чудес Света' },
        { name: 'Гуманизм и Разум',  icon: '⚖', color: '#a8e6ff', tenet: 'science', desc: '+Ускорение науки и открытий' },
      ],
      races: {
        roman:  { id: 'roman',  name: 'Средиземноморье', icon: '🏛', skin: '#e8be9e', hair: '#5c3c24', style: 'human', hpMul: 1.05, dmgMul: 1.1,  speedMul: 1.04, gatherMul: 1.1,  techMul: 1.15 },
        nord:   { id: 'nord',   name: 'Северяне',        icon: '🪓', skin: '#f0cfb4', hair: '#d4b468', style: 'human', hpMul: 1.2,  dmgMul: 1.18, speedMul: 1.05, gatherMul: 1.05, techMul: 1.0 },
        han:    { id: 'han',    name: 'Азия',            icon: '🏯', skin: '#edd0ae', hair: '#1d1c21', style: 'human', hpMul: 1.0,  dmgMul: 1.02, speedMul: 1.05, gatherMul: 1.2,  techMul: 1.25 },
        desert: { id: 'desert', name: 'Южные Державы',   icon: '☀',  skin: '#cfa078', hair: '#241c18', style: 'human', hpMul: 1.02, dmgMul: 1.05, speedMul: 1.1,  gatherMul: 1.15, techMul: 1.15 },
      },
      get startingCivs() { return earthCivsScaled(); },
    },

    dark_fantasy: {
      id: 'dark_fantasy',
      name: 'Фэнтези-Планета (2048×1024)',
      icon: '🐉',
      isEarth: false,
      hasFantasyBeasts: true,
      desc: 'Огромная процедурная планета: Люди, Орки, Эльфы и Дварфы, 10 великих королевств, драконы, мана-кристаллы, циклоны и культы бездны!',
      seaLevel: 76,
      wildlifeHostile: true,
      religions: [
        { name: 'Орден Солнца',        icon: '☀', color: '#ffe38a', tenet: 'peace',   desc: '+Свет и благословение городов' },
        { name: 'Пламя Кузни',         icon: '🔥', color: '#ff8a47', tenet: 'crusade', desc: '+Мораль и сила в священных войнах' },
        { name: 'Завет Древнего Леса', icon: '🌿', color: '#78e08f', tenet: 'heal',    desc: '+Исцеление и гармония с природой' },
        { name: 'Круг Рун',            icon: '🔮', color: '#8ae8ff', tenet: 'science', desc: '+Магическая наука и артефакты' },
        { name: 'Культ Бездны',        icon: '🕯', color: '#c98aff', tenet: 'dark',    desc: '+Фанатизм и страх врагов' },
      ],
      races: {
        human: { id: 'human', name: 'Люди',   icon: '🧑', skin: '#e8be9e', hair: '#6b4a30', style: 'human', hpMul: 1.0,  dmgMul: 1.0,  speedMul: 1.05, gatherMul: 1.15, techMul: 1.15 },
        orc:   { id: 'orc',   name: 'Орки',   icon: '🧌', skin: '#6ea84f', hair: '#23261f', style: 'orc',   hpMul: 1.38, dmgMul: 1.38, speedMul: 1.06, gatherMul: 0.95, techMul: 0.85 },
        elf:   { id: 'elf',   name: 'Эльфы',  icon: '🧝', skin: '#f2dec2', hair: '#f0cf73', style: 'elf',   hpMul: 0.94, dmgMul: 1.08, speedMul: 1.18, gatherMul: 1.05, techMul: 1.25 },
        dwarf: { id: 'dwarf', name: 'Дварфы', icon: '🧔', skin: '#dfb493', hair: '#b86a35', style: 'dwarf', hpMul: 1.28, dmgMul: 1.2,  speedMul: 0.94, gatherMul: 1.5,  techMul: 1.15 },
      },
      startingCivs: [
        { id: 'dawn',    race: 'human', name: 'Королевство Рассвета', color: '#5ec2ff', cloak: '#255c99', cx: 360,  cy: 390, gov: 'monarchy',     startPop: 72 },
        { id: 'ash',     race: 'orc',   name: 'Орда Пепла',           color: '#ff9654', cloak: '#9c361f', cx: 1620, cy: 420, gov: 'dictatorship', startPop: 72 },
        { id: 'forest',  race: 'elf',   name: 'Лесной Домен',         color: '#78e08f', cloak: '#25693d', cx: 680,  cy: 260, gov: 'republic',     startPop: 72 },
        { id: 'torin',   race: 'dwarf', name: 'Чертоги Торина',       color: '#ffd166', cloak: '#9c7822', cx: 1360, cy: 250, gov: 'monarchy',     startPop: 72 },
        { id: 'crimson', race: 'orc',   name: 'Алая Орда',            color: '#ff5e7e', cloak: '#8f1f3a', cx: 520,  cy: 740, gov: 'dictatorship', startPop: 70 },
        { id: 'deep',    race: 'dwarf', name: 'Орден Глубин',         color: '#c48aff', cloak: '#5b3487', cx: 1480, cy: 740, gov: 'theocracy',    startPop: 70 },
        { id: 'silver',  race: 'elf',   name: 'Серебряные Острова',   color: '#45e6b8', cloak: '#1b6e56', cx: 1020, cy: 520, gov: 'republic',     startPop: 68 },
        { id: 'valen',   race: 'human', name: 'Империя Запада',       color: '#9ec4ff', cloak: '#35548c', cx: 220,  cy: 640, gov: 'monarchy',     startPop: 68 },
      ],
      extraTechs: [
        { id: 'rune_magic',    name: 'Руническая магия',   branch: 'science',  era: 3, cost: 90,  prereq: ['philosophy'], icon: '🔮', desc: 'Башни и герои обретают магический урон (+30%)', effects: { dmgMul: 1.3, techMul: 1.25 } },
        { id: 'dragon_riders', name: 'Всадники Драконов',  branch: 'military', era: 5, cost: 240, prereq: ['rune_magic', 'chivalry'], icon: '🐉', desc: 'Магические летающие боевые единицы!', effects: { unlockVehicle: 'airship', dmgMul: 1.35 } },
      ],
    },

    steampunk: {
      id: 'steampunk',
      name: 'Стимпанк-Планета (ЖД и Дирижабли)',
      icon: '⚙',
      isEarth: false,
      defaultStartEra: 5,
      desc: 'Гигантская индустриальная планета: железные дороги, паровозы с вагонами, паровые тачки, дирижабли, фабрики и революции рабочих с 1-го года!',
      seaLevel: 74,
      wildlifeHostile: false,
      religions: [
        { name: 'Церковь Великого Механизма', icon: '⚙', color: '#ffd166', tenet: 'science', desc: '+Ускорение инженерии и фабрик' },
        { name: 'Орден Чистого Эфира',        icon: '⚡', color: '#7ce8ff', tenet: 'heal',    desc: '+Исцеление и энергия городов' },
        { name: 'Братство Свободного Труда',  icon: '🔨', color: '#ff8a66', tenet: 'peace',   desc: '+Настроение рабочих и ремёсел' },
      ],
      races: {
        guild:   { id: 'guild',   name: 'Гильдия Пара', icon: '⚙', skin: '#e8be9e', hair: '#6b4a30', style: 'human', hpMul: 1.05, dmgMul: 1.1,  speedMul: 1.05, gatherMul: 1.3,  techMul: 1.35 },
        dwarf_m: { id: 'dwarf_m', name: 'Механодварфы', icon: '🔧', skin: '#dfb493', hair: '#b86a35', style: 'dwarf', hpMul: 1.3,  dmgMul: 1.25, speedMul: 0.96, gatherMul: 1.55, techMul: 1.25 },
        sky:     { id: 'sky',     name: 'Небесный Флот',icon: '🎈', skin: '#f2dec2', hair: '#f0cf73', style: 'elf',   hpMul: 1.0,  dmgMul: 1.12, speedMul: 1.15, gatherMul: 1.1,  techMul: 1.3 },
      },
      startingCivs: [
        { id: 'brass',  race: 'guild',   name: 'Медная Республика', color: '#ffd166', cloak: '#9c7822', cx: 380,  cy: 390, gov: 'republic',     startPop: 76 },
        { id: 'boiler', race: 'dwarf_m', name: 'Цитадель Котлов',   color: '#ff9654', cloak: '#9c361f', cx: 1600, cy: 420, gov: 'dictatorship', startPop: 76 },
        { id: 'aether', race: 'sky',     name: 'Небесная Лига',     color: '#5ec2ff', cloak: '#255c99', cx: 700,  cy: 270, gov: 'republic',     startPop: 76 },
        { id: 'frostg', race: 'dwarf_m', name: 'Фростпанк Союз',    color: '#78e08f', cloak: '#25693d', cx: 1360, cy: 260, gov: 'commune',      startPop: 74 },
        { id: 'coal',   race: 'guild',   name: 'Угольный Синдикат', color: '#c48aff', cloak: '#5b3487', cx: 1020, cy: 730, gov: 'monarchy',     startPop: 74 },
        { id: 'iron_r', race: 'guild',   name: 'Стальная Империя',  color: '#ff5e7e', cloak: '#8f1f3a', cx: 520,  cy: 740, gov: 'monarchy',     startPop: 72 },
      ],
    },

    postapoc: {
      id: 'postapoc',
      name: 'Постапокалипсис-Земля',
      icon: '☢',
      isEarth: true,
      desc: 'Высохшая Земля после катастрофы: оазисы, бункеры, рейдеры, бури, эпидемии и возрождение цивилизации!',
      seaLevel: 66,
      wildlifeHostile: true,
      religions: [
        { name: 'Хранители Старого Мира', icon: '📡', color: '#7ce8ff', tenet: 'science', desc: '+Восстановление утерянных технологий' },
        { name: 'Культ Чистой Воды',      icon: '💧', color: '#78e08f', tenet: 'heal',    desc: '+Защита от болезней пустоши' },
        { name: 'Братство Дороги',        icon: '🔥', color: '#ff6e42', tenet: 'crusade', desc: '+Ярость рейдеров и сила машин' },
      ],
      races: {
        vault:  { id: 'vault',  name: 'Бункеры', icon: '🛡', skin: '#e8be9e', hair: '#544234', style: 'cyber', hpMul: 1.1,  dmgMul: 1.15, speedMul: 1.05, gatherMul: 1.15, techMul: 1.3 },
        raider: { id: 'raider', name: 'Рейдеры', icon: '💀', skin: '#cfa482', hair: '#2a2220', style: 'orc',   hpMul: 1.25, dmgMul: 1.35, speedMul: 1.12, gatherMul: 0.9,  techMul: 0.9 },
        oasis:  { id: 'oasis',  name: 'Оазис',   icon: '🌴', skin: '#d9ae84', hair: '#3d2c1e', style: 'human', hpMul: 1.05, dmgMul: 1.0,  speedMul: 1.08, gatherMul: 1.35, techMul: 1.1 },
      },
      startingCivs: [
        { id: 'v13',   race: 'vault',  name: 'Альянс Бункеров', color: '#5ec2ff', cloak: '#255c99', cx: 440,  cy: 340, gov: 'republic',     startPop: 72 },
        { id: 'fury',  race: 'raider', name: 'Кланы Сахары',    color: '#ff5e54', cloak: '#8f241f', cx: 1060, cy: 450, gov: 'dictatorship', startPop: 72 },
        { id: 'eden',  race: 'oasis',  name: 'Зелёный Оазис',   color: '#78e08f', cloak: '#25693d', cx: 1620, cy: 380, gov: 'commune',      startPop: 72 },
        { id: 'scrap', race: 'vault',  name: 'Стальной Город',  color: '#ffd166', cloak: '#9c7822', cx: 1180, cy: 260, gov: 'monarchy',     startPop: 72 },
        { id: 'andes', race: 'oasis',  name: 'Цитадель Анд',    color: '#c48aff', cloak: '#5b3487', cx: 590,  cy: 640, gov: 'theocracy',    startPop: 68 },
        { id: 'outb',  race: 'raider', name: 'Племена Юга',     color: '#ff9654', cloak: '#9c361f', cx: 1740, cy: 710, gov: 'dictatorship', startPop: 68 },
      ],
    },

    dinosaurs: {
      id: 'dinosaurs',
      name: 'Эра Динозавров (Мезозой)',
      icon: '🦖',
      isEarth: false,
      hasDinosaurs: true,
      defaultStartEra: 1,
      desc: 'Первобытный Мезозой: джунгли, вулканы, стада трицератопсов и брахиозавров, охота T-Rex, стаи птеродактилей и первые племена людей!',
      seaLevel: 72,
      wildlifeHostile: true,
      religions: [
        { name: 'Культ Великого Ящера', icon: '🦖', color: '#78e08f', tenet: 'crusade', desc: '+Сила охотников и защита от хищников' },
        { name: 'Духи Вулкана',         icon: '🌋', color: '#ff8a47', tenet: 'peace',   desc: '+Огонь, тепло и стойкость племени' },
        { name: 'Хранители Янтаря',     icon: '☀',  color: '#ffd166', tenet: 'heal',    desc: '+Целительство и рост поколений' },
      ],
      races: {
        hunter: { id: 'hunter', name: 'Охотники Джунглей', icon: '🦴', skin: '#cfa078', hair: '#241c18', style: 'human', hpMul: 1.2,  dmgMul: 1.25, speedMul: 1.12, gatherMul: 1.2,  techMul: 0.95 },
        amber:  { id: 'amber',  name: 'Племя Янтаря',      icon: '🔥', skin: '#e8be9e', hair: '#6b4a30', style: 'human', hpMul: 1.1,  dmgMul: 1.1,  speedMul: 1.08, gatherMul: 1.25, techMul: 1.15 },
      },
      startingCivs: [
        { id: 'sun_tribe',  race: 'amber',  name: 'Племя Солнца',      color: '#ffd166', cloak: '#9c7822', cx: 460,  cy: 420, gov: 'monarchy', startPop: 64 },
        { id: 'fang_clan',  race: 'hunter', name: 'Клан Клыка',        color: '#ff6e54', cloak: '#8f241f', cx: 1460, cy: 460, gov: 'dictatorship', startPop: 64 },
        { id: 'fern_folk',  race: 'amber',  name: 'Народ Папоротника', color: '#78e08f', cloak: '#25693d', cx: 920,  cy: 310, gov: 'commune',  startPop: 64 },
        { id: 'ash_walkers',race: 'hunter', name: 'Дети Вулкана',      color: '#c48aff', cloak: '#5b3487', cx: 1120, cy: 700, gov: 'theocracy', startPop: 62 },
      ],
    },

    space_age: {
      id: 'space_age',
      name: 'Космическая Эра и ПРО (2085)',
      icon: '🛰',
      isEarth: true,
      hasSpaceBases: true,
      defaultStartEra: 6,
      desc: 'Земля будущего (Эпоха VI): орбитальные космические базы на 3D-глобусе, космодромы, баллистические ракеты с перехватом ПРО и атомный флот!',
      seaLevel: 76,
      wildlifeHostile: false,
      religions: [
        { name: 'Космический Гуманизм', icon: '🛰', color: '#7ce8ff', tenet: 'science', desc: '+Наука космодромов и орбитальных станций' },
        { name: 'Орден Сингулярности',  icon: '⚛',  color: '#c49eff', tenet: 'science', desc: '+Лазерная ПРО и передовые технологии' },
        { name: 'Союз Зелёной Земли',   icon: '🌍', color: '#78e08f', tenet: 'heal',    desc: '+Экология, долголетие и дипломатия' },
      ],
      races: {
        roman:  { id: 'roman',  name: 'Евро-Атлантика', icon: '🛰', skin: '#e8be9e', hair: '#5c3c24', style: 'cyber', hpMul: 1.1, dmgMul: 1.15, speedMul: 1.08, gatherMul: 1.2, techMul: 1.3 },
        nord:   { id: 'nord',   name: 'Северный Блок',  icon: '🚀', skin: '#f0cfb4', hair: '#d4b468', style: 'cyber', hpMul: 1.2, dmgMul: 1.2,  speedMul: 1.06, gatherMul: 1.15, techMul: 1.2 },
        han:    { id: 'han',    name: 'Тихоокеанский Союз', icon: '⚛', skin: '#edd0ae', hair: '#1d1c21', style: 'cyber', hpMul: 1.05, dmgMul: 1.1, speedMul: 1.1, gatherMul: 1.3, techMul: 1.35 },
        desert: { id: 'desert', name: 'Южная Коалиция', icon: '☀',  skin: '#cfa078', hair: '#241c18', style: 'cyber', hpMul: 1.08, dmgMul: 1.12, speedMul: 1.12, gatherMul: 1.2, techMul: 1.22 },
      },
      get startingCivs() { return earthCivsScaled(); },
    },
  };

  CE.START_ERA_PRESETS = START_ERA_PRESETS;
  CE.WORLD_PACKS = WORLD_PACKS;
})(window);
