// ASH & FAITH v8: PLANET ENGINE — Bilingual EN / RU Localization Engine
// Auto-detects language from ?lang=en|ru -> localStorage -> navigator.language (defaults to EN outside Russian locales).
// Provides CE.L(ru, en) for bilingual literals, CE.tr(str) for runtime translation of dynamic strings,
// CE.applyDomI18n() for instant DOM switching, and CE.setLang('en'|'ru') for 1-click toggle!
(function (global) {
  'use strict';

  const CE = (global.CivEngine = global.CivEngine || {});
  const STORAGE_KEY = 'ash_faith_v8_lang';

  function detectLang() {
    try {
      const qp = new URLSearchParams((global.location && global.location.search) || '');
      const ql = (qp.get('lang') || '').toLowerCase();
      if (ql === 'en' || ql === 'ru') return ql;
    } catch (_) {}
    try {
      const saved = (global.localStorage && global.localStorage.getItem(STORAGE_KEY) || '').toLowerCase();
      if (saved === 'en' || saved === 'ru') return saved;
    } catch (_) {}
    try {
      const nav = (global.navigator && (global.navigator.language || (global.navigator.languages && global.navigator.languages[0]))) || 'en';
      return nav.toLowerCase().startsWith('ru') ? 'ru' : 'en';
    } catch (_) {
      return 'en';
    }
  }

  let currentLang = detectLang();

  function isEn() {
    return currentLang === 'en';
  }

  function L(ru, en) {
    return currentLang === 'en' ? en : ru;
  }

  // Phrase & entity dictionary for translating dynamic Russian strings cleanly when EN is active
  // (covers civ names, religions, resources, wonders, sciences, news/chronicle templates, thoughts, etc.)
  const RU_TO_EN_EXACT = {
    // Seasons
    'Весна': 'Spring', 'Лето': 'Summer', 'Осень': 'Autumn', 'Зима': 'Winter',
    // Roles
    'Ребёнок': 'Child', 'Крестьянин': 'Peasant', 'Лесоруб': 'Lumberjack', 'Шахтёр': 'Miner',
    'Строитель': 'Builder', 'Мастер': 'Artisan', 'Купец': 'Merchant', 'Лекарь': 'Healer',
    'Учёный': 'Scholar', 'Пехотинец': 'Infantry', 'Стрелок': 'Archer', 'Командир': 'Commander',
    'Правитель': 'Ruler', 'Житель': 'Citizen',
    // Governments
    'Монархия': 'Monarchy', 'Республика': 'Republic', 'Теократия': 'Theocracy',
    'Диктатура': 'Dictatorship', 'Культ Бездны': 'Abyss Cult', 'Народная Коммуна': 'People\'s Commune',
    // Tasks
    'Отдых': 'Resting', 'Добыча / Охота': 'Gathering', 'Несёт груз': 'Hauling', 'Стройка / Чудо': 'Building',
    'Ремесло': 'Crafting', 'Ест': 'Eating', 'Спит дома': 'Sleeping', 'Таверна': 'Tavern',
    'Лечение': 'Healing', 'Наука': 'Researching', 'В строю': 'On Patrol', 'В бою': 'In Combat',
    'Отступает': 'Retreating', 'Революция!': 'Revolution!', 'Вдохновение!': 'Strange Mood!',
    'Спасается!': 'Fleeing!', 'Молится': 'Praying',
    // Traits
    'Амбициозный': 'Ambitious', 'Кровожадный': 'Bloodlust', 'Миротворец': 'Pacifist', 'Мудрый': 'Wise',
    'Храбрый': 'Brave', 'Благословен': 'Blessed', 'Бессмертный': 'Immortal', 'Безумный': 'Mad',
    'Мститель': 'Avenger', 'Гений': 'Genius', 'Ветеран': 'Veteran',
    // Diseases
    'Лихорадка': 'Fever', 'Голодный тиф': 'Typhus', 'Чёрная чума': 'Black Plague', 'Скверна бездны': 'Abyss Blight',
    // Eras
    'Каменный век': 'Stone Age', 'Бронзовый век': 'Bronze Age', 'Железный век': 'Iron Age',
    'Средневековье': 'Medieval Era', 'Индустриализация': 'Industrial Era', 'Эра Сингулярности': 'Singularity Era',
    'Эп.I · Камень': 'Era I · Stone', 'Эп.II · Бронза': 'Era II · Bronze', 'Эп.III · Железо': 'Era III · Iron',
    'Эп.IV · Замки': 'Era IV · Castles', 'Эп.V · Пар/Порох': 'Era V · Steam', 'Эп.VI · Империя': 'Era VI · Future',
    // Earth Civs
    'Римская Республика': 'Roman Republic', 'Царство Египта': 'Kingdom of Egypt', 'Эллада (Афины)': 'Hellas (Athens)',
    'Вавилония': 'Babylonia', 'Империя Бхарата': 'Bharat Empire', 'Поднебесная (Хань)': 'Imperial China (Han)',
    'Сёгунат Ямато': 'Yamato Shogunate', 'Северный Союз': 'Nordic Union', 'Древняя Русь': 'Kievan Rus',
    'Союз Майя': 'Maya League', 'Империя Инков': 'Inca Empire', 'Империя Мали': 'Mali Empire',
    // Fantasy / Steampunk / Post-apoc Civs
    'Королевство Рассвета': 'Kingdom of Dawn', 'Орда Пепла': 'Ash Horde', 'Лесной Домен': 'Sylvan Domain',
    'Чертоги Торина': 'Halls of Thorin', 'Алая Орда': 'Crimson Horde', 'Орден Глубин': 'Deep Order',
    'Серебряные Острова': 'Silver Isles', 'Империя Запада': 'Western Empire',
    'Медная Республика': 'Brass Republic', 'Цитадель Котлов': 'Boiler Citadel', 'Небесная Лига': 'Sky League',
    'Фростпанк Союз': 'Frostpunk Union', 'Угольный Синдикат': 'Coal Syndicate', 'Стальная Империя': 'Steel Empire',
    'Альянс Бункеров': 'Vault Alliance', 'Кланы Сахары': 'Sahara Clans', 'Зелёный Оазис': 'Green Oasis',
    'Стальной Город': 'Steel City', 'Цитадель Анд': 'Andes Citadel', 'Племена Юга': 'Southern Tribes',
    // Religions
    'Христианство': 'Christianity', 'Ислам': 'Islam', 'Буддизм': 'Buddhism', 'Индуизм': 'Hinduism',
    'Античный Пантеон': 'Ancient Pantheon', 'Гуманизм и Разум': 'Humanism & Reason',
    'Орден Солнца': 'Order of the Sun', 'Пламя Кузни': 'Forge Flame', 'Завет Древнего Леса': 'Forest Covenant',
    'Круг Рун': 'Rune Circle', 'Церковь Великого Механизма': 'Church of the Great Engine',
    'Орден Чистого Эфира': 'Order of Pure Aether', 'Братство Свободного Труда': 'Free Labor Brotherhood',
    'Хранители Старого Мира': 'Old World Keepers', 'Культ Чистой Воды': 'Pure Water Cult', 'Братство Дороги': 'Road Brotherhood',
    // World packs
    'Планета Земля (6 континентов)': 'Planet Earth (6 Continents)',
    'Фэнтези-Планета (2048×1024)': 'Fantasy Planet (Procedural)',
    'Стимпанк-Планета (ЖД и Дирижабли)': 'Steampunk Planet (Rails & Airships)',
    'Постапокалипсис-Земля': 'Post-Apocalyptic Earth',
    'Эра Динозавров (Мезозой)': 'Dinosaur Age (Mesozoic)',
    'Космическая Эра и ПРО (2085)': 'Space Age & Orbital Bases (2085)',
    // Dinosaur tribes & Space Age factions
    'Племя Солнца': 'Sun Tribe', 'Клан Клыка': 'Fang Clan', 'Народ Папоротника': 'Fern Folk', 'Дети Вулкана': 'Volcano Children',
    'Культ Великого Ящера': 'Great Saurian Cult', 'Духи Вулкана': 'Volcano Spirits', 'Хранители Янтаря': 'Amber Keepers',
    'Космический Гуманизм': 'Cosmic Humanism', 'Орден Сингулярности': 'Order of Singularity', 'Союз Зелёной Земли': 'Green Earth Union',
    'Тираннозавр (T-Rex)': 'T-Rex', 'Трицератопс': 'Triceratops', 'Птеродактиль': 'Pterodactyl', 'Брахиозавр': 'Brachiosaurus',
    'Космодром': 'Spaceport', 'Орбитальная База': 'Orbital Base',
    // Strategic Resources
    'Каменная Соль': 'Rock Salt', 'Глина и Каолин': 'Clay & Kaolin', 'Медь и Олово': 'Copper & Tin',
    'Белый Мрамор': 'White Marble', 'Пряности': 'Spices', 'Серебро': 'Silver', 'Шёлк': 'Silk',
    'Селитра': 'Saltpeter', 'Нефть': 'Crude Oil', 'Каучук': 'Rubber', 'Алюминий': 'Aluminum',
    'Уран': 'Uranium', 'Литий': 'Lithium', 'Титан': 'Titanium', 'Гелий-3': 'Helium-3',
    // Wonders
    'Великая Пирамида': 'Great Pyramid', 'Статуя Посейдона': 'Statue of Poseidon', 'Храм Зевса': 'Temple of Zeus',
    'Александрийский Маяк': 'Lighthouse of Alexandria', 'Висячие Сады': 'Hanging Gardens',
    'Великая Библиотека': 'Great Library', 'Паровая Башня Титанов': 'Titan Steam Tower', 'Орбитальный Лифт': 'Orbital Elevator',
    // Global Projects
    'Трансконтинентальная Магистраль': 'Transcontinental Railway', 'Всемирный Штаб Вакцинации': 'Global Vaccine Corps',
    'Единый Океанский Флот': 'United Ocean Fleet', 'Планетарный Климатический Щит': 'Planetary Climate Shield',
    'Международная Орбитальная Станция': 'International Orbital Station',
    // Techs
    'Земледелие': 'Agriculture', 'Колесо и Повозки': 'Wheel & Carts', 'Бронзовое литьё': 'Bronze Casting',
    'Письменность': 'Writing', 'Каменное зодчество': 'Masonry', 'Таверны и Эль': 'Taverns & Ale',
    'Травничество': 'Herbalism', 'Ковка железа': 'Iron Forging', 'Навигация и Флот': 'Navigation & Fleet',
    'Фортификация': 'Fortification', 'Философия и Право': 'Philosophy & Law', 'Рыцарские полки': 'Chivalry',
    'Книгопечатание': 'Printing Press', 'Гильдии и Банки': 'Guilds & Banking', 'Линейный Флот': 'Naval Warfare',
    'Порох и Пушки': 'Gunpowder & Cannons', 'Вакцинация': 'Vaccination', 'Паровой двигатель': 'Steam Engine',
    'Подводные лодки': 'Submarines', 'Броненосцы и Броневики': 'Ironclads & Armor', 'Дирижабли и Авиация': 'Airships & Aviation',
    'Университеты': 'Universities', 'Атом и Сингулярность': 'Atom & Singularity', 'Боевые Мехи и Спутники': 'Mechs & Satellites',
    'Руническая магия': 'Rune Magic', 'Всадники Драконов': 'Dragon Riders',
    // Sciences
    'Звёздная Астрономия': 'Stellar Astronomy', 'Древнее Травничество': 'Ancient Herbalism', 'Наскальная Летопись': 'Cave Chronicle',
    'Геометрия и Землемерие': 'Geometry & Surveying', 'Историография': 'Historiography', 'Ирригация и Гидравлика': 'Irrigation & Hydraulics',
    'Картография Морей': 'Maritime Cartography', 'Анатомия и Хирургия': 'Anatomy & Surgery', 'Политология и Право': 'Political Science',
    'Оптика и Телескопы': 'Optics & Telescopes', 'Химия и Металлургия': 'Chemistry & Metallurgy', 'Антиквариат и Музеи': 'Antiquities & Museums',
    'Научная Археология': 'Scientific Archaeology', 'Палеонтология': 'Paleontology', 'Геология и Нефтепоиск': 'Geology & Oil Exploration',
    'Океанография и Батискафы': 'Oceanography & Bathyscaphes', 'Электродинамика': 'Electrodynamics',
    'Генетика и Биотех': 'Genetics & Biotech', 'Квантовая Физика': 'Quantum Physics', 'Планетарная Климатология': 'Planetary Climatology',
    'Кибернетика и ИИ': 'Cybernetics & AI', 'Глубокая Палеоархеология': 'Deep Paleoarchaeology',
    // First names & clans (for 100% native EN Mind Tab & rulers)
    'Альрик': 'Alrik', 'Борис': 'Boris', 'Каэль': 'Kael', 'Лира': 'Lyra', 'Эдвард': 'Edward',
    'Мира': 'Mira', 'Роланд': 'Roland', 'Селена': 'Selena', 'Гаррет': 'Garrett', 'Оливия': 'Olivia',
    'Марк': 'Marcus', 'Анна': 'Anna', 'Юлий': 'Julius', 'Клео': 'Cleo', 'Линь': 'Lin', 'Арджун': 'Arjun',
    'Гром': 'Grom', 'Зуг': 'Zug', 'Каргаш': 'Kargash', 'Тралл': 'Thrall', 'Морг': 'Morg',
    'Урша': 'Ursha', 'Драг': 'Drag', 'Крош': 'Krosh', 'Варг': 'Varg', 'Шак': 'Shak',
    'Эларион': 'Elarion', 'Сильва': 'Sylva', 'Тауриэль': 'Tauriel', 'Лиандр': 'Leander',
    'Аэлин': 'Aelin', 'Финрод': 'Finrod', 'Нэа': 'Nea', 'Келеборн': 'Celeborn', 'Орион': 'Orion',
    'Торин': 'Thorin', 'Балин': 'Balin', 'Двалин': 'Dwalin', 'Бора': 'Bora', 'Гимли': 'Gimli',
    'Хельга': 'Helga', 'Дургин': 'Durgin', 'Брог': 'Brog', 'Ульрик': 'Ulrik', 'Снорри': 'Snorri',
    'Нова': 'Nova', 'Вектор': 'Vector', 'Зеро': 'Zero', 'Астра': 'Astra', 'Кай': 'Kai',
    'Люмен': 'Lumen', 'Синт': 'Synth', 'Валькирия': 'Valkyrie', 'Апекс': 'Apex',
    'Железных': 'Ironhand', 'Рассвета': 'Dawn', 'Каменных': 'Stone', 'Волчьих': 'Wolf',
    'Северных': 'North', 'Золотых': 'Goldcrest', 'Ветров': 'Wind', 'Молотобойцев': 'Hammer',
    'Звёздных': 'Starborn', 'Лесных': 'Sylvan', 'Штормовых': 'Storm', 'Огненных': 'Flame',
    'Речных': 'River', 'Клинковых': 'Blade', 'Мудрых': 'Sage', 'Соколиных': 'Falcon',
    'Глубинных': 'Deep', 'Янтарных': 'Amber', 'Коронных': 'Crown', 'Медных': 'Brass',
    'Эллада': 'Hellas', 'Египта': 'Egypt', 'Русь': 'Rus',
    'Римская': 'Roman', 'Царство': 'Kingdom', 'Империя': 'Empire',
    'Древний мир (с нуля)': 'Ancient World (from scratch)',
    'Античность (дороги, таверны, Чудеса)': 'Antiquity (roads, taverns, Wonders)',
    'Мегаполисы и Сингулярность (дирижабли, небоскрёбы)': 'Megacities & Singularity (airships, skyscrapers)',
    // Misc
    'Язычество': 'Paganism', 'Нет': 'None', 'Вольных': 'Freemen',
    '5 механик активны': '5 mechanics active',
  };

  // Pre-sorted longest-first entries so multi-word phrases ("Римская Республика") ALWAYS replace before substrings ("Республика")
  const RU_TO_EN_SORTED = Object.entries(RU_TO_EN_EXACT)
    .filter(([k]) => k.length >= 3)
    .sort((a, b) => b[0].length - a[0].length);

  // Substring replacements for dynamic Russian sentences/chronicles/thoughts when viewing in English
  const RU_TO_EN_SUBSTR = [
    ['[Стройка Чуда]', '[Wonder Build]'],
    ['[Чудо Света]', '[Great Wonder]'],
    ['[Ресурс]', '[Resource]'],
    ['[Дипломатия]', '[Diplomacy]'],
    ['[Наука]', '[Science]'],
    ['[Эпоха]', '[Era]'],
    ['[Религия]', '[Religion]'],
    ['[Археология]', '[Archaeology]'],
    ['[Кризис]', '[Crisis]'],
    ['[Флот]', '[Navy]'],
    ['[Погода]', '[Weather]'],
    ['[МБР]', '[ICBM]'],
    ['[Космос]', '[Space]'],
    ['[Лазерная ПРО]', '[Orbital ABM]'],
    ['запустила баллистическую ракету по', 'launched a ballistic missile at'],
    ['запустила баллистическую ракету', 'launched a ballistic missile'],
    ['вывели на орбиту космическую базу', 'launched an orbital space base:'],
    ['перехватила баллистическую ракету в стратосфере!', 'intercepted an incoming ICBM in mid-orbit!'],
    ['Космобаза', 'Space Base'],
    ['(наука +25%, лазерная ПРО)!', '(+25% science, laser ABM)!'],
    ['Сотворена планета', 'Planet created:'],
    ['реки, циклоны, океаны, мегаполисы и Чудеса Света', 'rivers, cyclones, oceans, megacities & Great Wonders'],
    ['ЖД, поезда, паровые тачки!', 'Railways, trains & steam cars!'],
    ['3D-Шар', '3D Globe'],
    ['заложен фундамент:', 'foundation laid for'],
    ['основали новую провинцию', 'founded a new province'],
    ['Проложена железная дорога:', 'Railway completed:'],
    ['Проложено шоссе:', 'Highway built:'],
    ['Открыт торговый маршрут:', 'Trade route opened:'],
    ['Геологи открыли месторождение:', 'Geologists discovered deposit:'],
    ['Геологи открыли', 'Geologists discovered'],
    ['на морском шельфе!', 'on the offshore continental shelf!'],
    ['вступила в новую эпоху:', 'entered a new era:'],
    ['открыли технологию', 'researched technology'],
    ['открыли науку', 'discovered science'],
    ['заложили великое Чудо Света:', 'began constructing a Great Wonder:'],
    ['Великое Чудо Света готово!', 'Great Wonder completed!'],
    ['построили Великое Чудо Света:', 'completed a Great Wonder:'],
    ['Золочение и освящение', 'Gilding & Consecration'],
    ['Своды, статуя и резьба', 'Vaults, Statues & Carving'],
    ['Колонны и несущий каркас', 'Columns & Structural Frame'],
    ['Котлован и фундамент', 'Excavation & Foundation'],
    ['объявила войну', 'declared war on'],
    ['подписали мирный договор', 'signed a peace treaty'],
    ['заключили союз', 'formed an alliance'],
    ['спустили на воду', 'launched'],
    ['провозгласили новую религию:', 'proclaimed a new religion:'],
    ['скончался от старости в возрасте', 'passed away peacefully of old age at'],
    ['трон унаследовал', 'the throne passed to'],
    ['В городе', 'In'],
    ['началась эпидемия', 'an epidemic broke out:'],
    ['Патрулирую границы провинции.', 'Patrolling the province borders.'],
    ['Веду народ', 'Leading the people of'],
    ['к величию!', 'to greatness!'],
    ['Строю город для будущих поколений!', 'Building the city for future generations!'],
    ['Собираю ресурсы для державы.', 'Gathering resources for the realm.'],
    ['Изучаю тайны мира в академии.', 'Studying the secrets of the world.'],
    ['Отдыхаю и набираюсь сил.', 'Resting and recovering strength.'],
    ['В таверне шумно и весело!', 'Lively spirits at the tavern!'],
    ['Молюсь о мире и урожае.', 'Praying for peace and a good harvest.'],
    ['Спешу домой, скоро зима...', 'Heading home before the cold sets in...'],
    ['Нужна еда, иду к складу.', 'Looking for food at the granary.'],
    ['Защищаю родной дом!', 'Defending my homeland!'],
    ['Вдохновение! Создам великий артефакт!', 'Strange Mood! I must craft a legendary artifact!'],
    ['г. ', 'city of '],
    ['В city of ', 'In '],
    ['Эпоха ', 'Era '],
    [' лет!', ' years!'],
    [' лет.', ' years.'],
    ['(Эп.', '(Era '],
    ['[Эп.', '[Era '],
    ['-Град', '-Burg'],
  ];

  // Translate any entity or dynamic text cleanly when English is selected
  function tr(text) {
    if (!text || currentLang !== 'en') return text || '';
    const s = String(text);
    if (RU_TO_EN_EXACT[s]) return RU_TO_EN_EXACT[s];
    let out = s;
    for (let i = 0; i < RU_TO_EN_SORTED.length; i++) {
      const [ru, en] = RU_TO_EN_SORTED[i];
      if (out.includes(ru)) out = out.split(ru).join(en);
    }
    for (let i = 0; i < RU_TO_EN_SUBSTR.length; i++) {
      const [ru, en] = RU_TO_EN_SUBSTR[i];
      if (out.includes(ru)) out = out.split(ru).join(en);
    }
    return out;
  }

  // Static DOM translation tables (RU original captured automatically on first run)
  const DOM_EN = {
    // Tabs
    '[data-tab="terrain"]': { text: '⛰ Planet & Physics' },
    '[data-tab="tycoon"]':  { text: '🚂 Roads, Rail & Wonders' },
    '[data-tab="civs"]':    { text: '🏛 Empires & Armies' },
    '[data-tab="help"]':    { text: '✨ Faith & Aid' },
    '[data-tab="chaos"]':   { text: '☠ Disasters & Chaos' },
    // Top right controls
    '#btn-view-mode':       { title: 'Switch 3D Google-Earth Globe ↔ 2D Surface' },
    '#btn-open-world':      { text: '🌍 Planet', title: 'Planet scale, Starting Era, or Custom AI World' },
    '#btn-open-tech':       { text: '🔬 Tech', title: 'Tech Tree, Sciences, Resources & Archaeology' },
    '#btn-open-ai':         { text: '🔌 AI Hub', title: 'Connect Qwen 4 Max, Ollama, OpenRouter, Gemini, OpenAI, Claude' },
    '#ai-pace-select':      { title: 'AI request cadence & token budget (Eco mode is ideal for 1h background runs)' },
    '#ai-pace-select option[value="eco"]':    { text: '🌿 AI: Eco (1h idle)' },
    '#ai-pace-select option[value="normal"]': { text: '⚖ AI: Balanced' },
    '#ai-pace-select option[value="max"]':    { text: '🔥 AI: Max' },
    '#btn-save-world':      { title: 'Save world (including AI assets & mods) to JSON' },
    '#btn-load-world':      { title: 'Load saved world from JSON' },
    '#btn-autocam':         { title: 'Observer Auto-Camera' },
    '#btn-borders':         { title: 'Toggle Empire Borders' },
    '#btn-boom':            { title: 'Population Boom (+citizens)' },
    '#btn-war':             { title: 'Trigger World War' },
    'button[data-power="inspect"][title]': { title: 'Inspector (Mind Tab / SimCity)' },
    '#btn-pause':           { title: 'Pause / Resume (Space)' },
    '#speed-select':        { title: 'Simulation speed (changeable anytime from ×0.05 to ×8)' },
    '#speed-select option[value="0.05"]': { text: '🐢 ×0.05 Idle' },
    '#speed-select option[value="0.1"]':  { text: '🐢 ×0.1 Slow' },
    '#speed-select option[value="0.25"]': { text: '🌿 ×0.25 Cozy' },
    '#speed-select option[value="0.5"]':  { text: '🚶 ×0.5 Calm' },
    '#speed-select option[value="1"]':    { text: '▶ ×1 Normal' },
    '#speed-select option[value="2"]':    { text: '⏩ ×2 Fast' },
    '#speed-select option[value="4"]':    { text: '⚡ ×4 Turbo' },
    '#speed-select option[value="8"]':    { text: '🚀 ×8 Hyper' },
    '#btn-zoom-reset':      { title: 'Fly back to 3D Orbit' },
    // Terrain pane
    '[data-pane="terrain"] .g-lbl:nth-of-type(1)': { text: 'Elevation' },
    'button[data-power="raise"]':           { text: '⛰ Mountains' },
    'button[data-power="lower"]':           { text: '🕳 Basin' },
    'button[data-power="flatten"]':         { text: '📐 Plateau' },
    'button[data-power="canal"]':           { text: '🌊 Canal' },
    'button[data-power="forest"]':          { text: '🌲 Forest' },
    'button[data-power="cyclone"]':         { text: '🌀 Hurricane' },
    'button[data-power="flood"]':           { text: '🌊 Flood' },
    'button[data-power="volcano"]':         { text: '🌋 Volcano' },
    'button[data-power="meteor"]':          { text: '☄ Meteor' },
    'button[data-power="icbm"]':            { text: '🚀 ICBM Strike', title: 'Launch an intercontinental ballistic missile at target' },
    'button[data-power="tornado"]':         { text: '🌪 Tornado' },
    '#btn-sea-up':                          { text: '⬆ Sea Up', title: 'Raise global sea level' },
    '#btn-sea-down':                        { text: '⬇ Drain', title: 'Lower global sea level' },
    'button[data-power="biome_meadow"]':    { text: '🌿 Meadow' },
    'button[data-power="biome_enchanted"]': { text: '✨ Jungle' },
    'button[data-power="biome_desert"]':    { text: '🏜 Desert' },
    'button[data-power="biome_tundra"]':    { text: '❄ Arctic' },
    'button[data-power="biome_cursed"]':    { text: '☠ Ashlands' },
    // Tycoon pane
    'button[data-power="road"]':            { text: '🛣 Highway' },
    'button[data-power="rail"]':            { text: '🛤 Railway' },
    'button[data-power="bridge"]':          { text: '🌉 Bridge' },
    '#btn-auto-rail':                       { text: '🚂 Connect Rail', title: 'Build A* railway between nearest cities' },
    '#btn-spawn-ship':                      { text: '🚢 +Ship', title: 'Launch ironclad / galleon' },
    '#btn-spawn-sub':                       { text: '🚤 +Submarine', title: 'Launch stealth submarine with torpedoes & sonar' },
    'button[data-power="space_base"]':      { text: '🛰 Space Base', title: 'Build Spaceport & launch an Orbiting Space Base (+25% science & laser ABM)' },
    '#btn-icbm-salvo':                      { text: '🚀 ICBM Salvo', title: 'Launch a global ballistic missile exchange across the 3D Globe!' },
    'button[data-power="wonder"]':          { text: '🏛 Wonder (5 stages)' },
    '#btn-simcity-zoom':                    { text: '🏙 SimCity' },
    // Civs pane
    'button[data-power="spawn_civ"]':       { text: '🏛 New Empire' },
    'button[data-power="spawn_people"]':    { text: '👥 +45 Citizens' },
    'button[data-power="spawn_army"]':      { text: '⚔ +25 Regiment' },
    'button[data-power="spawn_dragon"]':    { text: '🐉 Dragon' },
    'button[data-power="spawn_trex"]':      { text: '🦖 Dinosaurs', title: 'Spawn prehistoric pack: T-Rex, Triceratops & Pterodactyls' },
    'button[data-power="spawn_troll"]':     { text: '🧌 Troll' },
    'button[data-power="spawn_titan"]':     { text: '✨ Titan' },
    'button[data-power="undead"]':          { text: '👹 Skeletons' },
    // Help pane
    'button[data-power="bless"]':           { text: '☀ Bless' },
    'button[data-power="inspire"]':         { text: '💎 Inspire (+Sci)' },
    'button[data-power="archaeology"]':     { text: '🏺 Plant Ruins / Dig' },
    'button[data-power="shield"]':          { text: '🛡 Shield' },
    '[data-pane="help"] button[data-power="inspect"]': { text: '👁 Mind Tab (DF/Family)' },
    // Chaos pane
    'button[data-power="smite"]':           { text: '⚡ Lightning' },
    '[data-pane="chaos"] button[data-power="flood"]': { text: '🌊 Tsunami' },
    'button[data-power="plague"]':          { text: '☠ Black Plague' },
    'button[data-power="madness"]':         { text: '🤪 Madness' },
    // Globe HUD & News Feed
    '#view-status-txt':                     { text: '🌍 3D Orbit · Drag LMB to spin · Scroll down = Land on continent' },
    '#btn-land-here':                       { text: '🛬 Land Here' },
    '#btn-news-collapse':                   { title: 'Collapse / expand Chronicle' },
    // MiroFish bar
    '.miro-btn[data-meme-kind="revolution"]': { text: '🔥 Revolution', attr: { 'data-meme': 'Down with tyranny! Long live the Free Republic!' } },
    '.miro-btn[data-meme-kind="cult"]':       { text: '🐙 Cult', attr: { 'data-meme': 'The Ancient Cult awakens — cast off the old order!' } },
    '.miro-btn[data-meme-kind="science"]':    { text: '🚂 Progress', attr: { 'data-meme': 'The age of steam, railways and great discoveries has arrived!' } },
    '.miro-btn[data-meme-kind="war"]':        { text: '⚔ War', attr: { 'data-meme': 'Our neighbors hoard gold — march to claim their lands!' } },
    '.cam-hint':                            { text: 'Scroll: 3D Globe ↔ Map ↔ SimCity · RMB: pan · 2×Click: Mind/City' },
    '#miro-input':                          { placeholder: 'Drop a rumor into a city...' },
    '#miro-form button[type="submit"]':     { text: 'Spread' },
    // Sidebar
    '#btn-hub-mini':                        { text: 'AI Setup' },
    '#director-title':                      { text: '🎬 AI Director & Asset Painter (System-2)' },
    '#lbl-autochronicler':                  { text: ' Auto-Crises' },
    '#director-input':                      { placeholder: 'Invent steam tank, orbital shields, stock market...' },
    '#director-form button[type="submit"]': { text: '⚡ Inject' },
    '#chip-subs': {
      text: '🚤 Subs + Oil',
      attr: { 'data-director': 'Introduce a new mechanic: stealth submarines with torpedoes, sonar, deep-sea oil rigs and naval platforms in the ocean!' },
    },
    '#chip-js-market': {
      text: '📈 JS: Market',
      attr: { 'data-director': 'Write a live JS mechanic (new_js_mechanics): World Commodity & Gold Stock Exchange with fluctuating prices, empire dividends, Chronicle headlines and a live HUD ticker badge!' },
    },
    '#chip-js-shield': {
      text: '🛡 JS: Orbital Shield',
      attr: { 'data-director': 'Write a live JS mechanic (new_js_mechanics): Orbital Defense Shields & Laser ABM that draws protective domes over capitals in onRender and intercepts hostile units!' },
    },
    '#chip-era7': {
      text: '🚀 Era VII+',
      attr: { 'data-director': 'Breakthrough into Era VII: orbital satellites, nuclear submarines and neon megacities!' },
    },
    '#director-status':                     { text: 'Describe any event, technology, or live JS mechanic — AI writes sandboxed code, paints pixel sprites, and reshapes the world live.' },
    '#diplo-title':                         { text: '🌐 Diplomacy, Alliances & Global Projects' },
    '#btn-run-council':                     { text: '🌐 Council', title: 'Convene Global Council of Powers (Tier-2 Decision AI)' },
    '#btn-start-gp':                        { text: '🤝 +Project', title: 'Start a Joint Global Megaproject' },
    '#chronicle-title':                     { text: 'World Chronicle' },
    // Modal 1: Planet
    '#modal-world .modal-head h2':          { text: '🌍 Choose Planet, Starting Era, or Invent Your Own World' },
    '#modal-world [data-close-modal]':      { text: '✕ Close' },
    '#lbl-start-era':                       { text: '1. Starting Era (preset cities, roads, railways & Wonders):' },
    '#lbl-planet-size':                     { text: 'Planet Size:' },
    '#world-size-select option[value="standard"]': { text: '🌍 Standard (3072×1536 · 4.7M · up to 10k pop)' },
    '#world-size-select option[value="giant"]':    { text: '🪐 Giant 4× (6144×3072 · 18.9M · up to 18k pop)' },
    '#world-size-select option[value="titan"]':    { text: '🌌 Titan 7× (8192×4096 · 33.5M · up to 24k pop)' },
    '#lbl-start-speed':                     { text: 'Start Speed:' },
    '#world-start-speed option[value="0.05"]': { text: '🐢 ×0.05 Ultra-Idle (hours)' },
    '#world-start-speed option[value="0.1"]':  { text: '🐢 ×0.1 Meditative' },
    '#world-start-speed option[value="0.25"]': { text: '🌿 ×0.25 Aquarium (1h background)' },
    '#world-start-speed option[value="0.5"]':  { text: '🚶 ×0.5 Unhurried' },
    '#world-start-speed option[value="1"]':    { text: '▶ ×1 Normal' },
    '#world-start-speed option[value="2"]':    { text: '⏩ ×2 Fast' },
    '#world-start-speed option[value="4"]':    { text: '⚡ ×4 Accelerated' },
    '#world-genesis-title':                 { text: '🌌 WorldGenesis Global Prompt — AI generates EVERY aspect of the world from scratch!' },
    '#world-genesis-desc':                  { text: 'Built-in ships, submarines, buildings and Wonders act as templates — AI rebuilds nations, religions, resources, fleets, techs and live mechanics for your prompt:' },
    '#preset-gen-1910': {
      text: '⚓ 1910 Naval & Subs',
      attr: { 'data-genesis-preset': 'Oceanic Earth 1910: steel ironclads, diesel torpedo submarines, offshore oil rigs and naval arms race (no magic)' },
    },
    '#preset-gen-coldwar': {
      text: '🛰 20th Century Cold War',
      attr: { 'data-genesis-preset': 'Realistic 20th century: Cold War, nuclear submarines, orbital satellites, oil geopolitics, aviation and diplomacy (no magic)' },
    },
    '#preset-gen-atlantis': {
      text: '🔱 Sunken Atlantis',
      attr: { 'data-genesis-preset': 'Ancient Atlantis & Mediterranean: underwater temples of Poseidon, bio-bathyscaphes, oracles and maritime trade' },
    },
    '#custom-world-input':                  { placeholder: 'Describe ANY global world prompt (races, era, fleets, economy, laws)...' },
    '#custom-world-form button[type="submit"]': { text: '🌌 Create WorldGenesis' },
    // Modal 2: AI Hub
    '#modal-ai .modal-head h2':             { text: '🔌 Universal AI Hub · Cloud LLMs, Local Models & Agents' },
    '#modal-ai [data-close-modal]':         { text: '✕ Close' },
    '#lbl-ai-provider':                     { text: 'System-2 Provider (AI Director, Tech Inventor & Pixel-Art Painter):' },
    '#btn-puter-login':                     { text: '🟢 Sign in with ChatGPT / GPT (Free · 0 Keys)' },
    '#btn-chatgpt-local':                   { text: '🔑 Local ChatGPT / Codex Login (Bridge)' },
    '#btn-discover-local':                  { text: '🔍 Discover Local AI (Ollama / LM Studio)' },
    '#btn-openrouter-oauth':                { text: '🌐 Sign in with OpenRouter (1-click OAuth)' },
    '#lbl-ai-model':                        { text: 'Model (e.g. qwen4-max, gemini-3.5-flash-lite, qwen2.5:7b, gpt-4o-mini):' },
    '#lbl-ai-key':                          { text: 'API Key / Token (stored ONLY in browser localStorage, never committed to git):' },
    '#ai-key':                              { placeholder: 'Paste Qwen / OpenRouter / OpenAI / Gemini API key...' },
    '#lbl-ai-url':                          { text: 'Endpoint URL (for Qwen, Ollama, LM Studio, or Custom OpenAI-compatible):' },
    '#lbl-ai-s1':                           { text: 'System-1 Decision Models (5 mechanics: Strategy, Diplomacy, SimCity, Revolts, Disasters):' },
    '#ai-s1-mode option[value="local"]':             { text: '⚡ 100% Local · 5 mechanics (free $0, 0.2ms)' },
    '#ai-s1-mode option[value="hybrid"]':            { text: '🔀 Hybrid: Local routine + Decision-1 on crises/wars (~80% cheaper!)' },
    '#ai-s1-mode option[value="gemini-decision-1"]': { text: '🔵 Google gemini-decision-1 (all 5 mechanics in 1 batch, outTokens=0)' },
    '#ai-s1-mode option[value="ollama"]':            { text: '🦙 Local LLM · Ollama (5 mechanics on your PC, $0 offline)' },
    '#ai-s1-mode option[value="lmstudio"]':          { text: '🖥 Local LLM · LM Studio (5 mechanics on your PC, $0)' },
    '#lbl-ai-council':                      { text: 'Tier-2 Global Council (Wars, Alliances, Sanctions, Joint Megaprojects):' },
    '#ai-council-mode option[value="auto"]':     { text: '🌐 Auto (uses System-2 model: Qwen 4 Max / Gemini / Claude / Ollama)' },
    '#ai-council-mode option[value="external"]': { text: '🔌 Separate External Decision Model (custom URL / model / key)' },
    '#ai-council-mode option[value="local"]':    { text: '⚡ Local Global Council ($0, offline)' },
    '#lbl-use-bridge-txt':                  { text: ' Use local bridge server/world_bridge.py (solves CORS for Qwen/Claude/Gemini + exposes REST & MCP API)' },
    '#lbl-js-sandbox-txt':                  { text: ' ⚡ Allow AI to write & run live JS mechanics (ModSandbox — no DOM/network access, auto-circuit-breaker)' },
    '#btn-save-ai':                         { text: '💾 Save & Connect' },
    // Modal 3: Tech Tree
    '#modal-tech .modal-head h2':           { text: '🔬 Tech Tree, Era Sciences, Resources & Archaeology' },
    '#modal-tech [data-close-modal]':       { text: '✕ Close' },
    // Modal 0: Welcome Quick-Setup
    '#btn-open-welcome':                    { title: 'Open Quick Setup (Language, World & AI Models)' },
    '#wlc-sub':                             { text: 'Choose your language, planet world, and AI / Decision models to begin' },
    '#wlc-sec-world':                       { text: '1. Choose Planet & Starting Era' },
    '#wlc-era-lbl':                         { text: 'Starting Era:' },
    '#wlc-speed-lbl':                       { text: 'Speed:' },
    '#wlc-sec-ai':                          { text: '2. AI Director & Decision Models (changeable anytime in "🔌 AI Hub")' },
    '#wlc-ai-off-t':                        { text: '⚡ Instant Offline AI ($0)' },
    '#wlc-ai-off-d':                        { text: 'Built-in System-1 (5 mechanics, 0.2ms) + Local Director & Diplomacy. Zero keys, instant play!' },
    '#wlc-ai-cld-t':                        { text: '🌐 Cloud AI in Browser (1-Click · 0 Keys)' },
    '#wlc-ai-cld-d':                        { text: '1-Click Free ChatGPT / GPT (0 keys via Puter), OpenRouter OAuth, Google Gemini, or OpenAI API!' },
    '#wlc-ai-loc-t':                        { text: '🖥 Local Bridge / Ollama / Qwen' },
    '#wlc-ai-loc-d':                        { text: 'For local PC setups with Ollama, LM Studio, Qwen 4 Max Token Plan & MCP agents (world_bridge.py).' },
    '#wlc-prov-lbl':                        { text: 'Cloud Provider (runs directly in browser, no server needed):' },
    '#wlc-cloud-provider option[value="puter"]':      { text: '🟢 Free ChatGPT / GPT-4o (1-Click · 0 API Keys · Puter)' },
    '#wlc-cloud-provider option[value="openrouter"]': { text: '🌐 OpenRouter (1-Click OAuth → GPT/Claude/Qwen/Gemini)' },
    '#wlc-cloud-provider option[value="openai"]':     { text: '🟢 OpenAI API (gpt-4o-mini · API key)' },
    '#wlc-dec-lbl':                         { text: 'System-1 Decision Model (empire decisions):' },
    '#wlc-decision-mode option[value="local"]':             { text: '⚡ Local Decision ($0, 0.2ms — saves tokens)' },
    '#wlc-decision-mode option[value="hybrid"]':            { text: '🔀 Hybrid: Local + Cloud on wars/crises (-80% cost)' },
    '#wlc-decision-mode option[value="gemini-decision-1"]': { text: '🧠 Full Cloud Decision every cycle' },
    '#wlc-api-key':                         { placeholder: 'Or paste API key (stored ONLY in browser localStorage)...' },
    '#wlc-btn-puter-login':                 { text: '🟢 Sign in for Free GPT / ChatGPT (0 Keys)' },
    '#wlc-btn-or-oauth':                    { text: '🌐 Sign in with OpenRouter (1 click)' },
    '#wlc-local-hint':                      { text: 'For local PC: run "python server/world_bridge.py" or Ollama / LM Studio, then select your models in 🔌 AI Hub.' },
    '#wlc-open-full-ai':                    { text: '🔌 Advanced AI Hub' },
    '#wlc-start-btn':                       { text: '▶ Launch Planet' },
  };

  const RU_SNAPSHOT = new Map();

  function captureRuOnce() {
    if (RU_SNAPSHOT.size > 0 || typeof document === 'undefined') return;
    for (const sel of Object.keys(DOM_EN)) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const spec = DOM_EN[sel];
      const snap = {};
      if (spec.text !== undefined) snap.text = el.textContent;
      if (spec.title !== undefined) snap.title = el.getAttribute('title') || '';
      if (spec.placeholder !== undefined) snap.placeholder = el.getAttribute('placeholder') || '';
      if (spec.attr) {
        snap.attr = {};
        for (const k of Object.keys(spec.attr)) snap.attr[k] = el.getAttribute(k) || '';
      }
      RU_SNAPSHOT.set(sel, snap);
    }
    // Also capture toolbar group labels
    const gLabels = document.querySelectorAll('.g-lbl');
    gLabels.forEach((el, idx) => {
      el.setAttribute('data-glbl-idx', String(idx));
      RU_SNAPSHOT.set(`__glbl_${idx}`, { text: el.textContent });
    });
  }

  const GLBL_EN = {
    'Высоты': 'Elevation',
    'Физика и Погода': 'Physics & Weather',
    'Биомы': 'Biomes',
    'Transport Tycoon': 'Transport Tycoon',
    'Флот, Подлодки и Чудеса': 'Navy, Subs & Wonders',
    'Существа': 'Creatures',
  };

  function applyDomI18n() {
    if (typeof document === 'undefined') return;
    captureRuOnce();
    const en = isEn();
    document.documentElement.lang = currentLang;
    document.title = en
      ? 'ASH & FAITH v8: PLANET ENGINE · 3D WebGL2 Globe, Giant Earth, SimCity, Rail & Live AI JS Mechanics'
      : 'ASH & FAITH v8: PLANET ENGINE · 3D Шар, Гигантская Земля, SimCity, Ж/Д, Чудеса и Живые ИИ-Механики';

    for (const [sel, spec] of Object.entries(DOM_EN)) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const src = en ? spec : (RU_SNAPSHOT.get(sel) || spec);
      if (src.text !== undefined) el.textContent = src.text;
      if (src.title !== undefined) el.setAttribute('title', src.title);
      if (src.placeholder !== undefined) el.setAttribute('placeholder', src.placeholder);
      if (src.attr) {
        for (const [k, v] of Object.entries(src.attr)) el.setAttribute(k, v);
      }
    }

    document.querySelectorAll('.g-lbl').forEach((el) => {
      const idx = el.getAttribute('data-glbl-idx');
      const ru = (RU_SNAPSHOT.get(`__glbl_${idx}`) || {}).text || el.textContent;
      el.textContent = en ? (GLBL_EN[ru.trim()] || ru) : ru;
    });

    const langBtn = document.getElementById('btn-lang-toggle');
    if (langBtn) {
      langBtn.textContent = en ? '🇬🇧 EN' : '🇷🇺 RU';
      langBtn.title = en ? 'Switch language: English / Русский' : 'Переключить язык: Русский / English';
    }
  }

  function setLang(lang) {
    const next = (lang === 'ru' || lang === 'en') ? lang : (currentLang === 'en' ? 'ru' : 'en');
    currentLang = next;
    CE.LANG = currentLang;
    try { global.localStorage && global.localStorage.setItem(STORAGE_KEY, currentLang); } catch (_) {}
    applyDomI18n();
    if (typeof CE._onLangChange === 'function') CE._onLangChange(currentLang);
  }

  CE.LANG = currentLang;
  CE.isEn = isEn;
  CE.L = L;
  CE.tr = tr;
  CE.applyDomI18n = applyDomI18n;
  CE.setLang = setLang;
})(window);
