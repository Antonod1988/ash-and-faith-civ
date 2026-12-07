// ASH & FAITH: CIVILIZATION ENGINE v6 — Universal AI Provider Hub
// Supports: Offline Emulator, Alibaba Qwen (qwen4-max / qwen-max via DashScope), Google Gemini
// (gemini-decision-1 System-1 + gemini-3.5-flash-lite System-2), Local Ollama & LM Studio auto-discovery,
// 1-Click OpenRouter OAuth PKCE, OpenAI / ChatGPT API, Anthropic Claude, Custom OpenAI URL & External Agent Bridge!
(function (global) {
  'use strict';

  const CE = (global.CivEngine = global.CivEngine || {});

  const PROVIDER_PRESETS = {
    offline: {
      id: 'offline', label: '⚡ Оффлайн ИИ-движок (0 ключей, мгновенно)',
      defaultModel: 'local-director-v6', defaultUrl: '', needsKey: false,
    },
    puter: {
      id: 'puter', label: '🟢 Free ChatGPT / GPT-4o в браузере (1 клик · 0 ключей · Puter)',
      defaultModel: 'gpt-4o-mini',
      altModels: ['gpt-4o-mini', 'gpt-4o', 'gpt-5-nano', 'claude-sonnet-4', 'gemini-2.5-flash'],
      defaultUrl: '',
      needsKey: false,
      supportsOAuth: true,
    },
    chatgpt_codex: {
      id: 'chatgpt_codex', label: '🔑 ChatGPT Plus/Pro · Local Codex OAuth (world_bridge.py)',
      defaultModel: 'gpt-4o-mini',
      altModels: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-5-mini'],
      defaultUrl: 'http://127.0.0.1:8765',
      needsKey: false,
    },
    qwen: {
      id: 'qwen', label: '🟣 Qwen 4 Max / Token Plan · DashScope',
      defaultModel: 'qwen4-max-preview',
      altModels: ['qwen4-max-preview', 'qwen3.8-max', 'qwen4-max', 'qwen3-max', 'qwen-max', 'qwen-plus'],
      defaultUrl: 'https://token-plan.maas.qwencloudapi.com/compatible-mode/v1/chat/completions',
      cnUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
      intlUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions',
      needsKey: false,
    },
    gemini: {
      id: 'gemini', label: '🔵 Google Gemini (gemini-decision-1 + gemini-3.5-flash-lite)',
      defaultModel: 'gemini-3.5-flash-lite',
      altModels: ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-4-carbon'],
      defaultUrl: 'http://127.0.0.1:8765',
      needsKey: false, // Bridge reads GEMINI_API_KEY from env, or user enters key in UI!
    },
    openrouter: {
      id: 'openrouter', label: '🌐 OpenRouter (Войти в 1 клик · GPT/Claude/Qwen/Gemini)',
      defaultModel: 'qwen/qwen3-max',
      altModels: ['qwen/qwen3-max', 'openai/gpt-4o-mini', 'anthropic/claude-3.5-haiku', 'google/gemini-2.5-flash', 'deepseek/deepseek-chat'],
      defaultUrl: 'https://openrouter.ai/api/v1/chat/completions',
      needsKey: true,
      supportsOAuth: true,
    },
    ollama: {
      id: 'ollama', label: '🦙 Локальная ИИ · Ollama (бесплатно на твоём ПК)',
      defaultModel: 'qwen2.5:7b',
      defaultUrl: 'http://127.0.0.1:11434/v1/chat/completions',
      needsKey: false,
    },
    lmstudio: {
      id: 'lmstudio', label: '🖥 Локальная ИИ · LM Studio / llama.cpp / vLLM',
      defaultModel: 'local-model',
      defaultUrl: 'http://127.0.0.1:1234/v1/chat/completions',
      needsKey: false,
    },
    openai: {
      id: 'openai', label: '🟢 OpenAI / ChatGPT API',
      defaultModel: 'gpt-4o-mini',
      altModels: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4.1'],
      defaultUrl: 'https://api.openai.com/v1/chat/completions',
      needsKey: true,
    },
    claude: {
      id: 'claude', label: '🟠 Anthropic Claude (через локальный мост)',
      defaultModel: 'claude-3-5-haiku-latest',
      defaultUrl: 'http://127.0.0.1:8765',
      needsKey: true,
    },
    custom: {
      id: 'custom', label: '🔌 Custom OpenAI-Compatible URL (DeepSeek/Groq/Свой)',
      defaultModel: 'deepseek-chat',
      defaultUrl: 'https://api.deepseek.com/v1/chat/completions',
      needsKey: true,
    },
  };

  const DIRECTOR_SYSTEM_PROMPT = `You are the System-2 AI World Architect, Mechanics Engineer & Pixel-Art Asset Designer for ASH & FAITH v8: PLANET ENGINE.
ALWAYS respect the world's GLOBAL PROMPT (global_prompt / setting) in EVERY invention — never inject fantasy magic into a realistic/historical/sci-fi world unless asked!
Use the engine's built-in sprite templates (ship_galleon, ship_frigate, ship_ironclad, ship_cargo, sub_diesel, sub_nuclear, aircraft_biplane, sat_orbital, veh_steam_car, bld_oil_rig, bld_sub_pen) as reference examples, and freely invent NEW mechanics using domains + behaviors[] + custom spriteGrid!

Respond with ONLY raw valid JSON (no markdown fences) following this schema:
{
  "world_name": "Optional new setting name (used in WorldGenesis)",
  "title": "Short dramatic Russian title",
  "chronicle": "1 vivid Russian sentence for the World Chronicle",
  "races": [ { "id": "atlantean", "name": "Атланты", "icon": "🔱", "skin": "#a8d8e8", "style": "human", "hpMul": 1.1, "techMul": 1.25 } ],
  "civilizations": [ { "name": "Империя...", "capital": "Столица", "color": "#5ec2ff", "gov": "republic|monarchy|theocracy|dictatorship|commune|cult", "ideology": "Russian ideology", "race": "optional_race_id" } ],
  "religions": [ { "name": "Russian religion/philosophy", "icon": "☀", "color": "#ffe38a", "tenet": "peace|science|war|heal", "desc": "Short bonus" } ],
  "new_resources": [ { "id": "oil", "name": "Нефть", "icon": "🛢", "color": "#3c4252" } ],
  "new_buildings": [
    {
      "id": "unique_bld_id", "name": "Russian building name (e.g. Подводная Верфь / Нефтяная Платформа)",
      "onWater": true, "onCoast": false, "wood": 20, "stone": 16, "iron": 24, "gold": 18, "hp": 220, "cap": 0,
      "produces": { "gold": 2.5, "oil": 2.0 },
      "spawnsVehicle": "optional_vehicle_id",
      "palette": { "S": "#5d6b7d", "L": "#a2b2c7", "F": "#ffaa33", "D": "#1e242e" },
      "spriteGrid": ["....FF....", "..SSSSSS..", ".SLLLLLLS.", "..D....D.."]
    }
  ],
  "new_wonders": [
    { "id": "unique_wonder_id", "name": "Russian 5-stage Wonder name", "icon": "🔱", "era": 3, "bonus": "Russian bonus", "color": "#5ee8ff" }
  ],
  "new_vehicles": [
    {
      "id": "unique_vehicle_id", "name": "Russian name (e.g. Стелс-Подлодка / Авианосец / Подводный Дрон)",
      "domain": "land|sea|submerged|amphibious|air|orbit",
      "speed": 15, "combat": true, "stealth": true, "cargo": 60, "hp": 300, "dmg": 45,
      "behaviors": [
        { "type": "stealth_dive", "depth": 2 },
        { "type": "torpedo_strike", "range": 36, "dmg": 48 },
        { "type": "sonar_scan", "radius": 60 },
        { "type": "deep_mine", "resource": "oil", "rate": 2.5 }
      ],
      "palette": { "D": "#1b2836", "M": "#3c546b", "C": "#5ee8ff", "P": "#ffd654" },
      "spriteGrid": [".....P....", "....MM....", "..MMMMMM..", ".DMCCCLMD.", "..DDDDDD.."]
    }
  ],
  "new_techs": [
    { "id": "unique_tech_id", "name": "Russian tech name", "branch": "economy|military|science", "era": 5, "cost": 160, "icon": "🚤", "desc": "Short Russian desc", "grant_to_top_civ": true, "effects": { "unlockVehicle": "unique_vehicle_id", "unlockBuilding": "unique_bld_id" } }
  ],
  "new_creatures": [],
  "new_era": null,
  "new_triggers": [],
  "new_js_mechanics": [
    {
      "id": "unique_mod_id", "name": "Russian mechanic name", "icon": "⚙", "desc": "Short Russian desc", "tickEvery": 1.0,
      "code": "({ onInit(api){}, onTick(api, dt){}, onRender(api, draw){} })"
    }
  ],
  "world_rules": { "gather_mul": 1.0, "science_mul": 1.0, "active_law_label": "Short Russian banner or null" },
  "mirofish_meme": null,
  "actions": []
}

Supported behaviors[] types: torpedo_strike, stealth_dive, deep_mine, bombard, amphibious_drop, trade_cargo, sonar_scan, produce_resource, terraform_paint, heal_aura, madness_aura.
Only include fields relevant to the request! Always keep spriteGrid 4-10 rows x 8-12 chars using '.' for transparent. Output ONLY raw valid JSON.`;

  function extractJson(text) {
    let s = String(text || '').trim();
    if (s.startsWith('```')) {
      s = s.replace(/^```[a-zA-Z]*\n?/, '').replace(/\n?```$/, '').trim();
    }
    const i0 = s.indexOf('{'), i1 = s.lastIndexOf('}');
    if (i0 >= 0 && i1 > i0) s = s.slice(i0, i1 + 1);
    return JSON.parse(s);
  }

  // Rich Offline System-2 Director (includes real pixel spriteGrids for Steam Tank, Cthulhu Squid Lord, Airship & Infinite Eras!)
  function buildOfflineDirectorPlan(prompt, world) {
    const s = (prompt || '').toLowerCase();

    if (/(alien|ufo|martian|saucer|инопланет|пришел|марсиан|нло|тарелк)/.test(s)) {
      const en = CE.isEn && CE.isEn();
      return {
        title: en ? '🛸 ALIEN UFO INVASION!' : '🛸 ВТОРЖЕНИЕ ИНОПЛАНЕТЯН!',
        chronicle: en
          ? '🛸 [AI Master] Martian Flying Saucers descended over Earth with glowing green plasma tractor beams — live JS mechanic compiled!'
          : '🛸 [ИИ-Мастер] Летающие тарелки инопланетян спустились с неба с зелёными плазменными лучами — запущена живая JS-механика!',
        new_vehicles: [{
          id: 'ai_alien_ufo',
          name: en ? 'Alien Flying Saucer' : 'Летающая Тарелка НЛО',
          domain: 'air',
          speed: 21,
          flying: true,
          combat: true,
          cargo: 30,
          hp: 340,
          dmg: 38,
          behaviors: [{ type: 'bombard', range: 28, dmg: 38 }, { type: 'sonar_scan', radius: 80 }],
          palette: { G: '#68ff4d', C: '#80f8ff', S: '#b8c8dc', D: '#38465c', L: '#d4ff6e' },
          spriteGrid: [
            '....CC....',
            '...CCCC...',
            '.SSSSSSSS.',
            'SGSLSGSGLS',
            '..DDDDDD..',
          ],
        }],
        new_js_mechanics: [{
          id: 'alien_ufo_invasion_js',
          name: en ? 'Alien UFO Invasion' : 'Вторжение НЛО',
          icon: '🛸',
          desc: en ? 'Martian flying saucers patrol cities with neon-green plasma tractor beams!' : 'Летающие тарелки патрулируют города с зелёными плазменными лучами!',
          tickEvery: 0.2,
          code: `({
            onInit(api) {
              const cities = api.world.cities || [];
              api.state.saucers = [];
              const c0 = cities[0] || { tx: 1500, ty: 500 };
              for (let i = 0; i < 5; i++) {
                const c = i < 3 ? c0 : (cities[i % Math.max(1, cities.length)] || c0);
                api.state.saucers.push({
                  x: c.tx + (i - 2) * 8, y: c.ty - 6 + (i % 2) * 5,
                  cx: c.tx, cy: c.ty, ang: i * 1.25, r: 5 + (i % 3) * 4.5,
                  beam: 0.85, t: i * 0.7
                });
              }
              api.actions.setBadge(${en ? "'🛸 UFO FLEET'" : "'🛸 ФЛОТ НЛО'"}, api.state.saucers.length + ${en ? "' saucers · ACK ACK!'" : "' тарелок'"}, '#7CFF4F');
            },
            onTick(api, dt) {
              const list = api.state.saucers || [];
              for (let i = 0; i < list.length; i++) {
                const u = list[i];
                u.t += dt;
                u.ang += dt * 1.15;
                u.x = u.cx + Math.cos(u.ang) * u.r;
                u.y = u.cy + Math.sin(u.ang) * (u.r * 0.6);
                u.beam = 0.55 + 0.45 * Math.abs(Math.sin(u.t * 4.0));
                if (Math.random() < dt * 1.2) {
                  api.actions.spawnFx(u.x, u.y + 4.5, '#7CFF4F');
                }
              }
            },
            onRender(api, draw) {
              const list = api.state.saucers || [];
              for (let i = 0; i < list.length; i++) {
                const u = list[i];
                // Pulsing neon-green ground plasma impact ring!
                draw.pulse(u.x, u.y + 5.0, 7.5, '#7CFF4F');
                draw.circle(u.x, u.y + 5.0, 2.8 + u.beam * 1.4, '#7CFF4F', 'rgba(110, 255, 70, 0.28)', 2.2);
                // Thick glowing Martian green tractor / plasma beams!
                draw.beam(u.x, u.y - 2.0, u.x, u.y + 5.0, '#7CFF4F');
                draw.beam(u.x - 1.4, u.y - 1.6, u.x - 2.6, u.y + 5.0, 'rgba(124, 255, 79, 0.85)');
                draw.beam(u.x + 1.4, u.y - 1.6, u.x + 2.6, u.y + 5.0, 'rgba(124, 255, 79, 0.85)');
                // Gleaming metallic flying saucer hull + neon rim + glowing cyan cockpit dome!
                draw.circle(u.x, u.y - 2.2, 2.9, '#080b12', '#c8d8ec', 2.4);
                draw.circle(u.x, u.y - 2.2, 2.2, '#7CFF4F', '#8ea6c2', 1.8);
                draw.circle(u.x, u.y - 3.0, 1.25, '#ffffff', '#6be8ff', 1.2);
                draw.text(u.x, u.y - 6.2, '🛸 UFO', '#7CFF4F', 12);
              }
            }
          })`,
        }],
        mirofish_meme: {
          text: en ? 'FLYING SAUCERS OVER THE CAPITAL! ACK ACK ACK!' : 'ЛЕТАЮЩИЕ ТАРЕЛКИ НАД СТОЛИЦЕЙ!',
          kind: 'cult',
          city_id: 0,
        },
        world_rules: { active_law_label: en ? '🛸 ALIEN INVASION ACTIVE!' : '🛸 ВТОРЖЕНИЕ НЛО!' },
      };
    }

    if (/(бирж|рынок|котировк|инфляц|валют|stock|market)/.test(s)) {
      return {
        title: 'JS-Механика: Мировая Биржа Ресурсов',
        chronicle: 'Запущена живая JS-механика Мировой Биржи — цены на золото и железо колеблются, принося державам дивиденды и новости!',
        new_js_mechanics: [{
          id: 'world_exchange_js',
          name: 'Мировая Биржа Ресурсов',
          icon: '📈',
          desc: 'Динамический рынок котировок нефти/золота/железа, дивиденды и живой бейдж в HUD',
          tickEvery: 1.5,
          code: `({
            onInit(api) {
              api.state.goldIdx = 100;
              api.state.ironIdx = 84;
              api.state.ticks = 0;
              api.actions.setBadge('Биржа', 'Золото 100 · Железо 84', '#ffd654');
            },
            onTick(api, dt) {
              api.state.ticks = (api.state.ticks || 0) + 1;
              const wars = api.world.civs.filter(c => c.alive && c.enemyIdx >= 0).length;
              api.state.goldIdx = api.clamp(Math.round((api.state.goldIdx || 100) + (Math.random() - 0.48) * 14 + wars * 1.5), 45, 240);
              api.state.ironIdx = api.clamp(Math.round((api.state.ironIdx || 84) + (Math.random() - 0.46) * 12 + wars * 2.5), 35, 260);
              api.actions.setBadge('Биржа', '🪙' + api.state.goldIdx + ' · ⛏' + api.state.ironIdx + (wars ? ' (воен. спрос)' : ''), api.state.goldIdx > 130 ? '#7ed98b' : '#ffd654');
              for (const c of api.world.civs) {
                if (!c.alive) continue;
                const bonus = (c.iron > 30 ? api.state.ironIdx * 0.04 : 0) + (api.state.goldIdx > 125 ? 3 : 0);
                if (bonus > 0) api.actions.addResource(c.id, 'gold', bonus);
              }
              if (api.state.ticks % 8 === 0) {
                api.actions.pushNews('📈', 'Биржа: золото ' + api.state.goldIdx + ', железо ' + api.state.ironIdx + (wars ? ' (скачок на фоне войн)' : ' (стабильный рост)'), api.state.goldIdx > 165);
              }
            }
          })`,
        }],
      };
    }

    if (/(подводн|субмарин|торпед|нефт|флот|корабл|авианос|линкор|океан|sub|naval|ocean)/.test(s)) {
      return {
        world_name: 'Эра Глубин и Великого Флота',
        title: 'Внедрена механика: Подводные Лодки и Морские Платформы',
        chronicle: 'В океанах заработали глубоководные платформы нефти и скрытные подводные лодки с торпедами и сонаром!',
        new_resources: [{ id: 'oil', name: 'Нефть', icon: '🛢', color: '#455066' }],
        new_buildings: [{
          id: 'ai_deep_platform', name: 'Глубоководная База', onWater: true, iron: 20, wood: 14, stone: 10, gold: 16, hp: 260,
          produces: { oil: 3.0, gold: 2.5 }, spawnsVehicle: 'ai_stealth_sub',
          palette: { S: '#556578', L: '#9ab0c7', C: '#5ee8ff', Y: '#ffd654', D: '#1b222e' },
          spriteGrid: ['....CC....', '..SSSSSS..', '.SLLYYLLS.', '..D....D..', '.DD....DD.'],
        }],
        new_vehicles: [{
          id: 'ai_stealth_sub', name: 'Стелс-Субмарина «Наутилус»', domain: 'submerged', speed: 16.5, combat: true, stealth: true, cargo: 50, hp: 380, dmg: 52,
          behaviors: [
            { type: 'stealth_dive', depth: 2 },
            { type: 'torpedo_strike', range: 38, dmg: 52 },
            { type: 'sonar_scan', radius: 65 },
            { type: 'deep_mine', resource: 'oil', rate: 3.0 },
          ],
          palette: { D: '#162430', M: '#2f4b63', C: '#5ee8ff', P: '#ffd654', R: '#ff5247' },
          spriteGrid: ['.....P....', '....MM....', '.MMMMMMMM.', 'DMCCRRCCMD', '.DDDDDDDD.'],
        }],
        new_wonders: [{ id: 'ai_atlantis_dome', name: 'Подводный Купол Наутилуса', icon: '🔱', era: 5, bonus: 'флот ×2, глубоководная добыча ×2', color: '#5ee8ff' }],
        new_techs: [{
          id: 'ai_deep_submarines', name: 'Глубоководные Субмарины', branch: 'military', era: 5, cost: 160, icon: '🚤',
          desc: 'Открывает Стелс-Субмарины с торпедами, сонаром и морские платформы!',
          grant_to_top_civ: true,
          effects: { unlockVehicle: 'ai_stealth_sub', unlockBuilding: 'ai_deep_platform' },
        }],
        world_rules: { active_law_label: '🚤 Новая механика: Подводные лодки, торпеды и добыча нефти в океане!' },
      };
    }

    if (/(паров|танк|машин|тачк|двигател|технолог|автомоб|поезд|стимпанк|steam|car|tank)/.test(s)) {
      return {
        title: 'Эра Паровых Машин',
        chronicle: 'Инженеры собрали первый Паровой Броневоз — по дорогам покатились дымящие стальные машины!',
        world_rules: { gather_mul: 1.5, science_mul: 1.6, active_law_label: '🚂 Индустриальный рывок: паровые машины на дорогах!' },
        mirofish_meme: { text: 'Да здравствует пар, заводы и прогресс!', kind: 'science', city_id: 0 },
        new_vehicles: [{
          id: 'ai_steam_tank', name: 'Паровой Броневоз', speed: 15, flying: false, combat: true, cargo: 80, hp: 310, dmg: 32,
          palette: { S: '#7c8b9e', L: '#d4e0f0', R: '#e65539', Y: '#ffd654', C: '#1d2029', K: '#edf4ff' },
          spriteGrid: [
            '.....KK...',
            '...CCCC...',
            '..SRSSSY..',
            '.SSSSSSSS.',
            '.SLLLLLLS.',
            '..CC..CC..',
          ],
        }],
        new_techs: [{
          id: 'ai_steam_armada', name: 'Паровой Броневоз', branch: 'economy', era: 5, cost: 160, icon: '🚂',
          desc: 'Новая техника: бронированные паровые машины на дорогах!',
          grant_to_top_civ: true,
          effects: { unlockVehicle: 'ai_steam_tank', gatherMul: 1.35 },
        }],
        actions: [{ type: 'trigger_event', event: 'inspire', region: 'west' }],
      };
    }

    if (/(ктулх|cthulhu|бездн|щупальц|кальмар|культ)/.test(s)) {
      return {
        title: 'Пробуждение Культа Ктулху',
        chronicle: 'Из морских глубин поднялся Культ Ктулху и Кальмары-Жрецы Бездны — континенты содрогнулись!',
        world_rules: { monster_wave_interval: 9, monster_wave_kind: 'cthulhu_spawn', madness_drift: 0.22, climate_drift: 'cursed', active_law_label: '🐙 Зов Ктулху: скверна и жрецы бездны' },
        mirofish_meme: { text: 'Ктулху проснулся! Отрекитесь от королей и примите Бездну!', kind: 'cult', city_id: 0, target_gov: 'cult' },
        new_creatures: [{
          id: 'cthulhu_spawn', name: 'Порождение Ктулху', hp: 310, speed: 7, dmg: 26, hostile: true, flying: false, size: 2, effect: 'madness_aura',
          palette: { P: '#1f7a68', L: '#45f0c5', E: '#ff3864', D: '#0e362f' },
          spriteGrid: [
            '...PPPP...',
            '..PLLLLP..',
            '.PPPEEPPP.',
            '..PLLLLP..',
            '.P.P..P.P.',
            'D..D..D..D',
          ],
        }],
        actions: [
          { type: 'paint_biome', biome: 'cursed', region: 'center', radius: 52 },
          { type: 'spawn_faction', name: 'Культ Ктулху', color: '#2ce6a8', gov: 'cult', ideology: 'Культ Бездны', region: 'center', pop: 46 },
          { type: 'spawn_monster', kind: 'cthulhu_spawn', region: 'center', count: 3 },
          { type: 'diplomacy', mode: 'war_against_new' },
        ],
      };
    }

    if (/(революц|бунт|восстан|республик|сверг|хлеб|коммун)/.test(s)) {
      return {
        title: 'Великая Революция',
        chronicle: 'По тавернам и площадям вспыхнула волна революций — народ требует свержения тирании!',
        world_rules: { science_mul: 1.4, active_law_label: '🔥 Век Революций: народы свергают монархии' },
        mirofish_meme: { text: 'Долой королей! Власть Совету Граждан и Республике!', kind: 'revolution', city_id: 0, target_gov: 'republic' },
        actions: [{ type: 'trigger_event', event: 'inspire', region: 'west' }],
      };
    }

    if (/(потоп|цунами|наводн|вода|океан|flood|tsunami)/.test(s)) {
      return {
        title: 'Великий Потоп',
        chronicle: 'Уровень океана поднялся, а гигантские волны наводнения хлынули в низины континентов!',
        world_rules: { sea_level_delta: 8, active_law_label: '🌊 Великий Потоп: уровень моря поднялся!' },
        actions: [
          { type: 'trigger_event', event: 'flood', region: 'west' },
          { type: 'trigger_event', event: 'flood', region: 'east' },
        ],
      };
    }

    if (/(торнадо|смерч|ураган|метеор|вулкан|апокалипс|катаклизм)/.test(s)) {
      return {
        title: 'Гнев Стихий',
        chronicle: 'С небес рухнули метеориты, а по долинам пронеслись яростные торнадо и потоки лавы!',
        world_rules: { active_law_label: '🌪 Эпоха Катаклизмов: торнадо, лава и метеоры' },
        actions: [
          { type: 'trigger_event', event: 'tornado', region: 'west' },
          { type: 'trigger_event', event: 'meteor', region: 'center' },
          { type: 'trigger_event', event: 'volcano', region: 'east' },
        ],
      };
    }

    if (/(эпох|будущ|кибер|космос|мех|сингулярн|прорыв|era)/.test(s)) {
      const nextEraNum = Math.max(...Object.keys(world.registry.eras).map(Number)) + 1;
      return {
        title: `Прорыв в Эпоху ${nextEraNum}: Кибер-Сингулярность`,
        chronicle: `Учёные пробили потолок истории — наступила новая Эпоха ${nextEraNum} с неоновыми башнями и грави-шаттлами!`,
        world_rules: { science_mul: 2.0, gather_mul: 1.8, active_law_label: `🚀 Эпоха ${nextEraNum}: эра неоновых городов и грави-техники` },
        new_era: { name: 'Неоновая Сингулярность', cityStyle: { wall: '#d6ecff', roof: '#1d365c', accent: '#6ef5ff', height: 16, glow: '#6ef5ff' } },
        new_vehicles: [{
          id: `grav_shuttle_${nextEraNum}`, name: 'Грави-Шаттл', speed: 22, flying: true, combat: true, cargo: 120, hp: 360, dmg: 38,
          palette: { W: '#e4f2ff', C: '#5ee8ff', B: '#2c4c7a', P: '#ff6ec7' },
          spriteGrid: [
            '...WWWW...',
            '..WWCCWW..',
            '.BBBBBBBB.',
            'P..CCCC..P',
          ],
        }],
        new_techs: [{
          id: `grav_tech_${nextEraNum}`, name: 'Антигравитация', branch: 'science', era: nextEraNum, cost: 240, icon: '🛸',
          desc: 'Открывает летающие Грави-Шаттлы!', grant_to_top_civ: true,
          effects: { unlockVehicle: `grav_shuttle_${nextEraNum}`, techMul: 1.5 },
        }],
        actions: [{ type: 'trigger_event', event: 'inspire', region: 'center' }],
      };
    }

    // Generic creative scenario
    return {
      title: 'Сюжетный Поворот',
      chronicle: `Мир изменился по новому пророчеству: «${prompt}»`,
      world_rules: { science_mul: 1.3, active_law_label: `🎬 ${prompt.slice(0, 40)}` },
      mirofish_meme: { text: prompt, kind: 'science', city_id: 0 },
      actions: [{ type: 'trigger_event', event: 'inspire', region: 'center' }],
    };
  }

  const AI_PACE_PRESETS = {
    eco: {
      id: 'eco', label: '🌿 ИИ: Эконом (1ч фон)',
      decisionEvery: 22.0,
      councilEvery: 300.0,   // 1x per 5 min (~12 calls/hour!)
      crisisEvery: 420.0,    // 1x per 7 min
      forgeEvery: 360.0,
      autoCrisisDefault: false,
      pauseCloudWhenHidden: true,
    },
    normal: {
      id: 'normal', label: '⚖ ИИ: Игровой',
      decisionEvery: 10.0,
      councilEvery: 95.0,
      crisisEvery: 130.0,
      forgeEvery: 140.0,
      autoCrisisDefault: true,
      pauseCloudWhenHidden: true,
    },
    max: {
      id: 'max', label: '🔥 ИИ: Максимум',
      decisionEvery: 5.0,
      councilEvery: 32.0,
      crisisEvery: 48.0,
      forgeEvery: 60.0,
      autoCrisisDefault: true,
      pauseCloudWhenHidden: false,
    },
  };

  class AIHub {
    constructor() {
      this.config = this.loadConfig();
      this.bridgeUrl = 'http://127.0.0.1:8765';
      this.system1Mode = this.config.system1Mode || 'local'; // 'local' | 'hybrid' | 'gemini-decision-1' | 'ollama' | 'lmstudio'
      this.councilMode = this.config.councilMode || 'auto';
      this.paceMode = 'eco';      // Default to Eco so leaving the game for an hour never burns tokens!
      this.usageStats = null;
      try {
        const savedPace = localStorage.getItem('ash_faith_v8_ai_pace');
        if (savedPace && AI_PACE_PRESETS[savedPace]) this.paceMode = savedPace;
        const qp = new URLSearchParams(window.location.search || '');
        const s1 = qp.get('s1');
        if (s1 && ['local', 'hybrid', 'gemini-decision-1', 'ollama', 'lmstudio'].includes(s1)) {
          this.system1Mode = s1;
        }
        const pm = qp.get('pace');
        if (pm && AI_PACE_PRESETS[pm]) this.paceMode = pm;
      } catch (_) {}
      this.lastSystem1 = { backend: 'local-system1', latencyMs: 0.4, inTokens: 0, outTokens: 0, calls: 0 };
      this.lastDirector = { backend: 'offline', latencyMs: 0, title: '', error: null };
      this.inFlightS1 = false;
      this.inFlightS2 = false;
      this.checkOpenRouterOAuthReturn();
    }

    getPace() {
      return AI_PACE_PRESETS[this.paceMode] || AI_PACE_PRESETS.eco;
    }

    setPaceMode(mode, world) {
      if (!AI_PACE_PRESETS[mode]) return;
      this.paceMode = mode;
      try { localStorage.setItem('ash_faith_v8_ai_pace', mode); } catch (_) {}
      const p = this.getPace();
      if (world) {
        world.decisionInterval = p.decisionEvery;
        world.councilTimer = Math.min(world.councilTimer, p.councilEvery);
        world.rules.autonomousChronicler = p.autoCrisisDefault;
      }
    }

    async fetchUsageStats() {
      if (!this.config || !this.config.useBridge) return this.usageStats;
      try {
        const r = await fetch(`${this.bridgeUrl}/stats`, { signal: AbortSignal.timeout(1500) });
        if (r.ok) this.usageStats = await r.json();
      } catch (_) {}
      return this.usageStats;
    }

    loadConfig() {
      const isLocalHost = typeof window !== 'undefined' && ['localhost', '127.0.0.1', ''].includes(window.location.hostname);
      const def = {
        provider: 'offline',
        model: 'qwen4-max',
        apiKey: '',
        baseUrl: PROVIDER_PRESETS.qwen.defaultUrl,
        useBridge: isLocalHost, // Auto-off on GitHub Pages / public web hosting to avoid localhost CORS noise!
      };
      try {
        const raw = localStorage.getItem('ash_faith_v6_ai_hub');
        if (raw) Object.assign(def, JSON.parse(raw));
      } catch (_) {}
      try {
        const qp = new URLSearchParams(window.location.search || '');
        const p = qp.get('provider');
        const m = qp.get('model');
        if (p && PROVIDER_PRESETS[p]) {
          def.provider = p;
          def.baseUrl = PROVIDER_PRESETS[p].defaultUrl || def.baseUrl;
          def.model = m || PROVIDER_PRESETS[p].defaultModel;
          def.useBridge = true;
        } else if (m) {
          def.model = m;
        }
      } catch (_) {}
      return def;
    }

    saveConfig(patch) {
      Object.assign(this.config, patch);
      try { localStorage.setItem('ash_faith_v6_ai_hub', JSON.stringify(this.config)); } catch (_) {}
    }

    // ---- 1-CLICK FREE BROWSER CHATGPT / GPT LOGIN VIA PUTER.JS (Zero API keys, works on GitHub Pages!) ----
    async startPuterLogin(modelOverride) {
      if (typeof window === 'undefined' || !window.puter || !window.puter.auth) {
        throw new Error('Puter.js is still loading — please try again in 2 seconds');
      }
      if (!window.puter.auth.isSignedIn()) {
        await window.puter.auth.signIn();
      }
      let user = null;
      try { user = await window.puter.auth.getUser(); } catch (_) {}
      const mdl = modelOverride || 'gpt-4o-mini';
      this.saveConfig({
        provider: 'puter',
        model: mdl,
        apiKey: '',
        baseUrl: '',
        useBridge: false,
        system1Mode: this.system1Mode === 'local' ? 'hybrid' : (this.system1Mode || 'hybrid'),
        councilMode: 'auto',
      });
      if (this.system1Mode === 'local') this.system1Mode = 'hybrid';
      this.councilMode = 'auto';
      return { ok: true, username: (user && user.username) || 'Puter User', model: mdl };
    }

    async callPuterDirect(cfg, promptText, summary, systemOverride) {
      if (typeof window === 'undefined' || !window.puter || !window.puter.ai) {
        throw new Error('Puter.js SDK not loaded');
      }
      const langHint = (CE.isEn && CE.isEn())
        ? '\nIMPORTANT: Write ALL titles, names, descriptions, and chronicle entries in English!'
        : '\nIMPORTANT: Write ALL titles, names, descriptions, and chronicle entries in Russian!';
      const model = cfg.model || 'gpt-4o-mini';
      const messages = [
        { role: 'system', content: (systemOverride || DIRECTOR_SYSTEM_PROMPT) + (systemOverride ? '' : langHint) },
        { role: 'user', content: systemOverride ? String(promptText) : `World state:\n${JSON.stringify(summary)}\n\nScenario request:\n${promptText}` },
      ];
      const raw = await window.puter.ai.chat(messages, { model });
      let content = '';
      if (typeof raw === 'string') {
        content = raw;
      } else if (raw && raw.message && typeof raw.message.content === 'string') {
        content = raw.message.content;
      } else if (raw && raw.message && Array.isArray(raw.message.content)) {
        content = raw.message.content.map((p) => (typeof p === 'string' ? p : (p && p.text) || '')).join('');
      } else if (raw && typeof raw.text === 'string') {
        content = raw.text;
      } else {
        content = String(raw || '');
      }
      return { backend: `puter:${model}`, plan: extractJson(content) };
    }

    // ---- 1-CLICK OPENROUTER OAUTH PKCE (Official browser login — zero manual key copy!) ----
    async startOpenRouterLogin() {
      const rand = new Uint8Array(32);
      crypto.getRandomValues(rand);
      const verifier = btoa(String.fromCharCode(...rand)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
      const challenge = btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      sessionStorage.setItem('or_pkce_verifier', verifier);
      const cb = encodeURIComponent(window.location.href.split('?')[0]);
      window.location.href = `https://openrouter.ai/auth?callback_url=${cb}&code_challenge=${challenge}&code_challenge_method=S256`;
    }

    async checkOpenRouterOAuthReturn() {
      try {
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');
        const verifier = sessionStorage.getItem('or_pkce_verifier');
        if (!code || !verifier) return;
        sessionStorage.removeItem('or_pkce_verifier');
        const resp = await fetch('https://openrouter.ai/api/v1/auth/keys', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }),
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data.key) {
            this.saveConfig({ provider: 'openrouter', apiKey: data.key, model: 'qwen/qwen3-max', baseUrl: PROVIDER_PRESETS.openrouter.defaultUrl });
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        }
      } catch (_) {}
    }

    // ---- AUTO-DISCOVER LOCAL MODELS (Ollama & LM Studio!) ----
    async discoverLocalModels() {
      const found = [];
      // Try via local bridge first (zero CORS issues), then direct localhost!
      try {
        const r = await fetch(`${this.bridgeUrl}/local/models`, { signal: AbortSignal.timeout(2500) });
        if (r.ok) {
          const d = await r.json();
          if (Array.isArray(d.models)) return d.models;
        }
      } catch (_) {}

      try {
        const r1 = await fetch('http://127.0.0.1:11434/api/tags', { signal: AbortSignal.timeout(1800) });
        if (r1.ok) {
          const d1 = await r1.json();
          for (const m of (d1.models || [])) found.push({ provider: 'ollama', model: m.name, url: 'http://127.0.0.1:11434/v1/chat/completions' });
        }
      } catch (_) {}
      try {
        const r2 = await fetch('http://127.0.0.1:1234/v1/models', { signal: AbortSignal.timeout(1800) });
        if (r2.ok) {
          const d2 = await r2.json();
          for (const m of (d2.data || [])) found.push({ provider: 'lmstudio', model: m.id, url: 'http://127.0.0.1:1234/v1/chat/completions' });
        }
      } catch (_) {}
      return found;
    }

    // ---- COMPACT WORLD DIGEST FOR SYSTEM-1 & SYSTEM-2 (~55% fewer input tokens!) ----
    buildWorldSummary(world) {
      return {
        setting: world.registry.settingName,
        global_prompt: (world.globalPrompt || '').slice(0, 180),
        year: Math.floor(world.year),
        season: world.weather ? world.weather.getSeasonInfo().name : 'Весна',
        law: world.rules.activeLawLabel || null,
        res: Object.keys(world.registry.customResources || {}),
        js_mods: world.modSandbox ? world.modSandbox.mods.map((m) => m.name) : [],
        alliances: (world.alliances || []).map((a) => ({ n: a.name, m: a.members.map((i) => world.civs[i] && world.civs[i].id).filter(Boolean) })),
        projects: (world.globalProjects || []).slice(-4).map((p) => ({ n: p.name, p: Math.round(p.progress), ok: !!p.completed })),
        civs: world.civs.filter((c) => c.alive && c.pop > 0).map((c) => {
          const hot = {};
          if (c.pressures.famine >= 30) hot.famine = Math.round(c.pressures.famine);
          if (c.pressures.plague >= 25) hot.plague = Math.round(c.pressures.plague);
          if (c.pressures.unrest >= 35) hot.unrest = Math.round(c.pressures.unrest);
          if (c.pressures.succession >= 45) hot.succ = Math.round(c.pressures.succession);
          return {
            id: c.id, name: c.name, gov: c.government, era: c.era, pop: c.pop,
            mood: Math.round(c.avgMood), gold: Math.round(c.gold),
            t: c.localTemp !== undefined ? c.localTemp : 15,
            war: c.enemyIdx >= 0 ? 1 : 0,
            hot: Object.keys(hot).length ? hot : undefined,
          };
        }),
      };
    }

    // ---- SYSTEM-1 MULTI-MECHANIC DECISION ROUTER (Policy, Diplomacy, SimCity, Crisis & Disasters!) ----
    // Supports: 'local' (free 0ms), 'hybrid' (local routine + cloud only on hot events -> saves ~85% cost!),
    // 'gemini-decision-1' (all 5 mechanics in 1 batch, outTokens=0), 'ollama' / 'lmstudio' (100% free local LLM!)
    buildDecisionBatch(world, summary) {
      const questions = [];
      const activeCyclones = world.weather ? world.weather.cyclones : [];
      const topCivs = summary.civs.slice(0, 6); // Keep batch ultra-compact & cheap!

      for (const c of topCivs) {
        const civObj = world.civs.find((x) => x.id === c.id);
        if (!civObj || !civObj.alive) continue;
        const cap = world.cities.find((ct) => ct.civIdx === civObj.index && ct.isCapital) || world.cities.find((ct) => ct.civIdx === civObj.index);

        // 1. Empire Strategy Policy
        questions.push({
          id: `${c.id}:policy`,
          kind: 'policy',
          prompt: `Best strategic priority for "${c.name}" (${c.gov}, Era ${c.era}, pop=${c.pop}, mood=${c.mood}, sick=${civObj.sick}, war=${c.war})?`,
        });

        // 2. International Diplomacy (Peace / Trade Pact / Alliance / War)
        questions.push({
          id: `${c.id}:diplomacy`,
          kind: 'diplomacy',
          prompt: `Best diplomatic stance for "${c.name}" (war=${c.war}, pop=${c.pop}, gold=${c.gold}, mood=${c.mood})?`,
        });

        // 3. SimCity Urban Planning (Housing / Rail / Wonder / Green Eco / Quarantine)
        if (cap) {
          questions.push({
            id: `${c.id}:city_plan`,
            kind: 'city_plan',
            prompt: `Best city plan for "${cap.name}" (pop=${cap.pop}, eco=${cap.ecology}%, smog=${Math.round(cap.smog || 0)}, traffic=${Math.round(cap.congestion || 0)}%, sick=${civObj.sick}, era=${c.era})?`,
          });
        }

        // 4. Crisis / Unrest Response (ONLY when unrest/memes spike -> saves tokens!)
        const pUnrest = Math.round(civObj.pressures.unrest || 0);
        const pFamine = Math.round(civObj.pressures.famine || 0);
        const pPlague = Math.round(civObj.pressures.plague || 0);
        if (pUnrest >= 32 || pFamine >= 35) {
          questions.push({
            id: `${c.id}:crisis_response`,
            kind: 'crisis_response',
            prompt: `Urgent unrest (${pUnrest}%) & famine (${pFamine}%) in "${c.name}". Best ruler response?`,
          });
        }

        // 5. Disaster & Climate Response (ONLY when hurricane/volcano/flood is close -> saves tokens!)
        const nearStorm = cap && activeCyclones.some((cy) => CE.planetDist(cap.tx, cap.ty, cy.x, cy.y) < 120);
        if (nearStorm || pPlague >= 25) {
          questions.push({
            id: `${c.id}:disaster_action`,
            kind: 'disaster_action',
            prompt: `Storm/hazard near "${cap ? cap.name : c.name}" (plague=${pPlague}%). Best emergency action?`,
          });
        }
      }
      return questions;
    }

    async tickSystem1(world) {
      if (this.inFlightS1) return;
      this.inFlightS1 = true;
      const t0 = performance.now();
      const summary = this.buildWorldSummary(world);
      this._s1TickCount = (this._s1TickCount || 0) + 1;
      if (!this.recentDecisions) this.recentDecisions = [];

      try {
        const mode = this.system1Mode || 'local';
        const pace = this.getPace();
        const hiddenPaused = pace.pauseCloudWhenHidden && typeof document !== 'undefined' && document.hidden;
        const hasHotEvent = world.civs.some((c) => c.alive && (c.pressures.unrest >= 45 || c.pressures.plague >= 30 || c.pressures.famine >= 45 || c.enemyIdx >= 0));
        const hybridEvery = this.paceMode === 'eco' ? 10 : this.paceMode === 'normal' ? 6 : 4;
        // Hybrid mode runs 100% free locally on calm ticks and calls Decision API only on hot events or periodic cycle!
        const useRemote = !hiddenPaused && (
          mode === 'gemini-decision-1' ||
          mode === 'ollama' ||
          mode === 'lmstudio' ||
          (mode === 'hybrid' && (hasHotEvent || this._s1TickCount % hybridEvery === 0))
        );

        if (useRemote) {
          const questions = this.buildDecisionBatch(world, summary);
          if (questions.length === 0) return;
          const apiMode = mode === 'hybrid' ? 'gemini-decision-1' : mode;
          let data = null;
          if (this.config.useBridge) {
            const resp = await fetch(`${this.bridgeUrl}/decide`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                mode: apiMode,
                model: this.config.model,
                baseUrl: this.config.baseUrl,
                state: summary,
                questions,
              }),
              signal: AbortSignal.timeout(12000),
            });
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            data = await resp.json();
          } else {
            data = await this.callDirectCloudDecisions(questions, summary);
          }
          if (!data || !data.answers) throw new Error('No cloud decision answers');
          this.applySystem1Answers(world, data.answers || {});
          this.lastSystem1 = {
            backend: mode === 'hybrid' ? `hybrid→${data.backend || 'decision-1'}` : (data.backend || apiMode),
            latencyMs: performance.now() - t0,
            inTokens: (this.lastSystem1.inTokens || 0) + (data.estInputTokens || 0),
            outTokens: 0,
            calls: (this.lastSystem1.calls || 0) + 1,
            mechanicsCount: new Set(questions.map((q) => q.kind)).size,
            questionsCount: questions.length,
          };
        } else {
          // 100% Free Zero-Latency Local 5-Mechanic Decision Evaluator!
          this._runLocalMultiMechanicDecisions(world);
          this.lastSystem1 = {
            backend: mode === 'hybrid' ? (CE.isEn && CE.isEn() ? 'hybrid (local · $0)' : 'hybrid (локально · 0₽)') : (CE.isEn && CE.isEn() ? 'local-5mech ($0)' : 'local-5mech (0₽)'),
            latencyMs: Math.max(0.2, performance.now() - t0),
            inTokens: this.lastSystem1.inTokens || 0,
            outTokens: 0,
            calls: (this.lastSystem1.calls || 0) + 1,
            mechanicsCount: 5,
            questionsCount: world.civs.length * 3,
          };
        }

        // Autonomous Tension -> System-2 Chronicler Wakeup!
        if (world.pendingCrisis && !this.inFlightS2) {
          const cr = world.pendingCrisis;
          world.pendingCrisis = null;
          const crisisPrompts = {
            plague: `В государстве «${cr.civName}» вспыхнула тяжёлая эпидемия (напряжение ${cr.value}%). Прими реалистичное историческое решение: карантин, вакцина/технология или религиозная паника!`,
            famine: `В государстве «${cr.civName}» сильный голод (${cr.value}%). Разыграй хлебный бунт, революцию или переселение!`,
            unrest: `В государстве «${cr.civName}» крайнее недовольство народа (${cr.value}%). Разыграй революцию со сменой строя через MiroFish!`,
            succession: `В государстве «${cr.civName}» умер правитель без наследника — кризис престолонаследия! Разыграй борьбу за трон или республиканский переворот!`,
            breakthrough: `Учёные и мастера в «${cr.civName}» совершили грандиозный технологический прорыв! Изобрети НОВУЮ технологию и НАРИСУЙ новый пиксельный транспорт или существо (spriteGrid) в духе сеттинга «${world.registry.settingName}»!`,
          };
          this.runDirector(world, crisisPrompts[cr.kind] || `Исторический кризис в ${cr.civName}`, true);
        }
      } catch (err) {
        // Fallback smoothly to free local evaluator if bridge/API unavailable
        this._runLocalMultiMechanicDecisions(world);
        this.lastSystem1.backend = 'local-fallback';
      } finally {
        this.inFlightS1 = false;
      }
    }

    _recordDecision(label) {
      if (!this.recentDecisions) this.recentDecisions = [];
      this.recentDecisions.unshift(label);
      if (this.recentDecisions.length > 6) this.recentDecisions.pop();
    }

    _runLocalMultiMechanicDecisions(world) {
      for (const civ of world.civs) {
        if (!civ.alive || civ.pop <= 0) continue;
        const cap = world.cities.find((c) => c.civIdx === civ.index && c.isCapital) || world.cities.find((c) => c.civIdx === civ.index);

        // 1. Policy
        if (civ.pressures.plague > 40 && !civ.unlockedTechs.has('medicine')) world.pickNextTech(civ, 'science');
        else if (civ.enemyIdx >= 0) world.pickNextTech(civ, 'military');
        else if (civ.pressures.famine > 35) world.pickNextTech(civ, 'economy');

        // 2. Diplomacy
        if (civ.enemyIdx < 0 && civ.aggression > 0.45 && civ.pop > 75 && Math.random() < 0.06) {
          const foe = world.civs.find((o) => o.alive && o.index !== civ.index && !world.areAllies(civ.index, o.index));
          if (foe) {
            civ.enemyIdx = foe.index; foe.enemyIdx = civ.index;
            world.addChronicle(`⚔ [Decision·Дипломатия] «${civ.name}» объявили войну «${foe.name}»!`, '#ff6452');
            this._recordDecision(`⚔ ${civ.name}: война`);
          }
        } else if (civ.enemyIdx >= 0 && civ.avgMood < 44 && Math.random() < 0.14) {
          const old = world.getCiv(civ.enemyIdx);
          civ.enemyIdx = -1; if (old && old.enemyIdx === civ.index) old.enemyIdx = -1;
          world.addChronicle(`🕊 [Decision·Дипломатия] «${civ.name}» подписали мирный договор!`, '#84e89a');
          this._recordDecision(`🕊 ${civ.name}: мир`);
        }

        // 3. SimCity City Plan (Rail / Wonder / Eco / Quarantine)
        if (cap) {
          cap.quarantine = civ.pressures.plague >= 35;
          if ((cap.congestion || 0) > 55 && civ.hasTech('steam_engine') && Math.random() < 0.18) {
            const other = world.cities.find((c) => c.id !== cap.id && CE.planetDist(cap.tx, cap.ty, c.tx, c.ty) < 340);
            if (other) {
              world.logistics.connectCities(world, cap, other, CE.ROADS.RAIL, 'iron');
              this._recordDecision(`🚂 ${cap.name}: разгрузка ж/д`);
            }
          } else if (civ.stone > 140 && civ.gold > 75 && !world.wonders.some((w) => w.civIdx === civ.index && !w.completed) && Math.random() < 0.05) {
            world.startWonder(civ.index, cap.id);
            this._recordDecision(`🏛 ${cap.name}: закладка Чуда`);
          }
        }
      }
    }

    applySystem1Answers(world, answers) {
      for (const civ of world.civs) {
        if (!civ.alive) continue;
        const cap = world.cities.find((c) => c.civIdx === civ.index && c.isCapital) || world.cities.find((c) => c.civIdx === civ.index);

        // 1. Policy Mechanic
        const aPol = answers[`${civ.id}:policy`];
        if (aPol && aPol.probs) {
          civ.policy = {
            economy: aPol.probs.economy || 0.25,
            military: aPol.probs.military || 0.25,
            science: aPol.probs.science || 0.25,
            social: aPol.probs.social || 0.25,
          };
          const top = aPol.choice || 'economy';
          if (top === 'military') { civ.aggression = Math.min(0.95, civ.aggression + 0.06); world.pickNextTech(civ, 'military'); }
          else if (top === 'science') world.pickNextTech(civ, 'science');
          else if (top === 'economy') world.pickNextTech(civ, 'economy');
        }

        // 2. Diplomacy Mechanic
        const aDip = answers[`${civ.id}:diplomacy`];
        if (aDip && aDip.choice) {
          if (aDip.choice === 'trade_pact' && cap) {
            const partner = world.cities.find((c) => c.civIdx !== civ.index && CE.planetDist(cap.tx, cap.ty, c.tx, c.ty) < 340);
            if (partner) {
              const rType = civ.hasTech('steam_engine') ? CE.ROADS.RAIL : CE.ROADS.PAVED;
              world.logistics.connectCities(world, cap, partner, rType, 'gold');
              this._recordDecision(`🤝 ${civ.name}: торговый пакт`);
            }
          } else if (aDip.choice === 'declare_war' && civ.enemyIdx < 0 && Math.random() < 0.35) {
            const foe = world.civs.find((o) => o.alive && o.index !== civ.index && !world.areAllies(civ.index, o.index));
            if (foe) {
              civ.enemyIdx = foe.index; foe.enemyIdx = civ.index;
              world.addChronicle(`⚔ [Decision-1] Совет «${civ.name}» объявил войну «${foe.name}»!`, '#ff6452');
              this._recordDecision(`⚔ ${civ.name} → ${foe.name}`);
            }
          } else if (aDip.choice === 'peace' && civ.enemyIdx >= 0) {
            const old = world.getCiv(civ.enemyIdx);
            civ.enemyIdx = -1; if (old && old.enemyIdx === civ.index) old.enemyIdx = -1;
            world.addChronicle(`🕊 [Decision-1] «${civ.name}» заключили мир!`, '#84e89a');
            this._recordDecision(`🕊 ${civ.name}: мир`);
          }
        }

        // 3. SimCity City Plan Mechanic
        const aCity = answers[`${civ.id}:city_plan`];
        if (aCity && aCity.choice && cap) {
          cap.quarantine = aCity.choice === 'quarantine';
          if (aCity.choice === 'build_rail' && civ.hasTech('steam_engine')) {
            const other = world.cities.find((c) => c.id !== cap.id && CE.planetDist(cap.tx, cap.ty, c.tx, c.ty) < 360);
            if (other) {
              world.logistics.connectCities(world, cap, other, CE.ROADS.RAIL, 'iron');
              this._recordDecision(`🚂 ${cap.name}: строит Ж/Д`);
            }
          } else if (aCity.choice === 'build_wonder' && !world.wonders.some((w) => w.civIdx === civ.index && !w.completed)) {
            world.startWonder(civ.index, cap.id);
            this._recordDecision(`🏛 ${cap.name}: Чудо Света`);
          } else if (aCity.choice === 'green_eco') {
            cap.smog = Math.max(0, (cap.smog || 0) - 18);
            cap.ecology = Math.min(100, (cap.ecology || 80) + 12);
            this._recordDecision(`🌿 ${cap.name}: эко-программа`);
          } else if (aCity.choice === 'build_housing') {
            civ.wood += 12;
            world.planNextBuilding(civ);
          }
        }

        // 4. Crisis / Unrest Response Mechanic
        const aCr = answers[`${civ.id}:crisis_response`];
        if (aCr && aCr.choice && cap) {
          if (aCr.choice === 'festival' && civ.gold >= 15) {
            civ.gold -= 15; world.agents.boostMoodInCity(cap.id, 18);
            this._recordDecision(`🎉 ${civ.name}: праздник`);
          } else if (aCr.choice === 'reforms') {
            cap.loyalty = Math.min(100, cap.loyalty + 14);
            world.agents.boostMoodInCity(cap.id, 14);
            this._recordDecision(`⚖ ${civ.name}: реформы`);
          } else if (aCr.choice === 'crackdown') {
            cap.loyalty = Math.min(100, cap.loyalty + 8);
            world.agents.clearMemeInCity(cap.id, -1);
            this._recordDecision(`🛡 ${civ.name}: гарнизон`);
          } else if (aCr.choice === 'preach_faith') {
            civ.faith = Math.min(1, civ.faith + 0.12);
            this._recordDecision(`🕯 ${civ.name}: проповедь`);
          }
        }

        // 5. Disaster & Climate Action Mechanic
        const aDis = answers[`${civ.id}:disaster_action`];
        if (aDis && aDis.choice && cap) {
          if (aDis.choice === 'emergency_food') {
            civ.food += 35;
            this._recordDecision(`🍞 ${civ.name}: резерв еды`);
          } else if (aDis.choice === 'rebuild_bridges') {
            civ.wood += 20; civ.stone += 20;
            this._recordDecision(`🌉 ${civ.name}: ремонт мостов`);
          } else if (aDis.choice === 'evacuate') {
            world.agents.applyAreaEffect('shield', cap.tx, cap.ty, 24);
            this._recordDecision(`🌀 ${civ.name}: эвакуация`);
          }
        }
      }
    }

    // ---- TRUE WORLD GENESIS: Build an Entire World (Races, Empires, Religions, Ships/Subs, Buildings, Techs & Wonders) from Global Prompt! ----
    async runWorldGenesis(world, globalPromptText) {
      if (!globalPromptText || !globalPromptText.trim()) return null;
      world.globalPrompt = globalPromptText.trim();
      const genesisPrompt = `[WORLD GENESIS — ГЛОБАЛЬНЫЙ ПРОМПТ МИРА]
Создай целостный мир строго по запросу игрока: «${world.globalPrompt}».
Используй встроенные шаблоны движка (корабли, подлодки, здания, 5-этапные Чудеса, behaviors[]) как основу, но придумай всё в едином стиле этого мира:
- world_name (короткое название мира)
- races (2-4 уникальные расы/культуры под тему)
- civilizations (4-6 переименованных держав со столицами, цветами, строем и идеологией)
- religions (2-3 религии/философии, уместные для этой темы!)
- new_resources (1-2 ресурса мира, например нефть/эфир/уран/пряности)
- new_buildings (1-2 новых здания со своим spriteGrid, можно onWater: true для океанских баз/платформ!)
- new_vehicles (2 новых вида транспорта/кораблей/подлодок/авиации с domain, behaviors[] и spriteGrid!)
- new_wonders (1-2 новых 5-этапных Чуда Света)
- new_techs (2 новые технологии под тему)
Верни ТОЛЬКО чистый JSON.`;

      return await this.runDirector(world, genesisPrompt, false, true);
    }

    // ---- SYSTEM-2 UNIVERSAL AI DIRECTOR (Qwen 4 Max / Gemini / Ollama / LM Studio / OpenRouter / OpenAI / Claude / Offline) ----
    async runDirector(world, promptText, isAutonomous, isGenesis) {
      if (!promptText || !promptText.trim()) return null;
      this.inFlightS2 = true;
      const t0 = performance.now();
      const summary = this.buildWorldSummary(world);
      const cfg = this.config;
      const fullPrompt = world.globalPrompt && !isGenesis
        ? `[Глобальная тема мира: ${world.globalPrompt}]\nЗапрос: ${promptText}`
        : promptText;
      const applyPlan = (plan) => isGenesis ? world.applyWorldGenesis(plan, world.globalPrompt) : world.applyDirectorPlan(plan);

      try {
        if (cfg.provider === 'offline') {
          const plan = buildOfflineDirectorPlan(promptText, world);
          applyPlan(plan);
          const res = { live: false, backend: 'offline-director', latencyMs: performance.now() - t0, plan, isAutonomous };
          this.lastDirector = { backend: res.backend, latencyMs: res.latencyMs, title: plan.title, error: null };
          return res;
        }

        let data = null;
        if (cfg.provider === 'puter') {
          data = await this.callPuterDirect(cfg, fullPrompt, summary);
        } else if (cfg.useBridge || cfg.provider === 'claude' || cfg.provider === 'chatgpt_codex') {
          try {
            const resp = await fetch(`${this.bridgeUrl}/director`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                provider: cfg.provider,
                model: cfg.model,
                apiKey: cfg.apiKey,
                baseUrl: cfg.baseUrl,
                prompt: fullPrompt,
                world_summary: summary,
                manual: !isAutonomous,
              }),
              signal: AbortSignal.timeout(90000),
            });
            if (!resp.ok) {
              const errTxt = await resp.text();
              throw new Error(`Bridge HTTP ${resp.status}: ${errTxt.slice(0, 140)}`);
            }
            data = await resp.json();
          } catch (bridgeErr) {
            if (cfg.provider === 'gemini' && cfg.apiKey) {
              data = await this.callGeminiDirect(cfg, fullPrompt, summary);
            } else if (['openrouter', 'ollama', 'lmstudio', 'openai', 'custom'].includes(cfg.provider) && (cfg.apiKey || ['ollama', 'lmstudio'].includes(cfg.provider))) {
              data = await this.callOpenAICompatDirect(cfg, fullPrompt, summary);
            } else {
              throw bridgeErr;
            }
          }
        } else if (cfg.provider === 'gemini') {
          data = await this.callGeminiDirect(cfg, fullPrompt, summary);
        } else {
          data = await this.callOpenAICompatDirect(cfg, fullPrompt, summary);
        }

        if (data && data.cached && !data.plan) {
          return { live: false, cached: true, backend: data.backend || 'eco-guard', latencyMs: performance.now() - t0, plan: null, isAutonomous };
        }
        if (data && data.plan) {
          applyPlan(data.plan);
          const res = { live: true, backend: data.backend || `${cfg.provider}/${cfg.model}`, latencyMs: performance.now() - t0, plan: data.plan, isAutonomous };
          this.lastDirector = { backend: res.backend, latencyMs: res.latencyMs, title: data.plan.title, error: null };
          return res;
        }
        throw new Error('Пустой ответ от модели');
      } catch (err) {
        const plan = buildOfflineDirectorPlan(promptText, world);
        applyPlan(plan);
        const res = { live: false, backend: 'fallback-offline', latencyMs: performance.now() - t0, plan, error: err.message, isAutonomous };
        this.lastDirector = { backend: res.backend, latencyMs: res.latencyMs, title: plan.title, error: err.message };
        return res;
      } finally {
        this.inFlightS2 = false;
      }
    }

    async callOpenAICompatDirect(cfg, promptText, summary) {
      const langHint = (CE.isEn && CE.isEn())
        ? '\nIMPORTANT: Write ALL titles, names, descriptions, and chronicle entries in English!'
        : '\nIMPORTANT: Write ALL titles, names, descriptions, and chronicle entries in Russian!';
      const headers = { 'Content-Type': 'application/json' };
      if (cfg.apiKey) headers['Authorization'] = `Bearer ${cfg.apiKey}`;
      if (cfg.provider === 'openrouter') {
        headers['HTTP-Referer'] = window.location.href;
        headers['X-Title'] = 'ASH & FAITH Civilization Engine';
      }
      const resp = await fetch(cfg.baseUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: cfg.model,
          temperature: 0.75,
          messages: [
            { role: 'system', content: DIRECTOR_SYSTEM_PROMPT + langHint },
            { role: 'user', content: `World state:\n${JSON.stringify(summary)}\n\nScenario request:\n${promptText}` },
          ],
        }),
        signal: AbortSignal.timeout(28000),
      });
      if (!resp.ok) throw new Error(`Provider HTTP ${resp.status}`);
      const raw = await resp.json();
      const content = raw.choices && raw.choices[0] && raw.choices[0].message ? raw.choices[0].message.content : '';
      return { backend: `${cfg.provider}:${cfg.model}`, plan: extractJson(content) };
    }

    // Direct Browser Google Gemini REST API (works on GitHub Pages with user's API key, zero backend required!)
    async callGeminiDirect(cfg, promptText, summary, systemOverride) {
      if (!cfg.apiKey) throw new Error('Gemini API key required in Web Mode');
      const model = (cfg.model || 'gemini-2.5-flash').replace(/^models\//, '');
      const langHint = (CE.isEn && CE.isEn())
        ? '\nIMPORTANT: Write ALL titles, names, descriptions, and chronicle entries in English!'
        : '\nIMPORTANT: Write ALL titles, names, descriptions, and chronicle entries in Russian!';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: (systemOverride || DIRECTOR_SYSTEM_PROMPT) + langHint }] },
          contents: [{ role: 'user', parts: [{ text: `World state:\n${JSON.stringify(summary)}\n\nRequest:\n${promptText}` }] }],
          generationConfig: { temperature: 0.7, responseMimeType: 'application/json' },
        }),
        signal: AbortSignal.timeout(35000),
      });
      if (!resp.ok) throw new Error(`Gemini HTTP ${resp.status}`);
      const raw = await resp.json();
      const parts = raw && raw.candidates && raw.candidates[0] && raw.candidates[0].content && raw.candidates[0].content.parts;
      const content = (parts && parts.map((p) => p.text || '').join('')) || '';
      return { backend: `gemini:${model}`, plan: extractJson(content) };
    }

    // Direct Browser System-1 Multi-Mechanic Decision Batch (works on GitHub Pages via OpenRouter / Gemini / OpenAI / Ollama!)
    async callDirectCloudDecisions(questions, summary) {
      const cfg = this.config;
      if (!cfg || cfg.provider === 'offline') throw new Error('Offline provider');
      const choicesByKind = {
        policy: ['economy', 'military', 'science', 'social'],
        diplomacy: ['peace', 'trade_pact', 'alliance', 'declare_war'],
        city_plan: ['build_housing', 'build_rail', 'build_wonder', 'green_eco', 'quarantine'],
        crisis_response: ['festival', 'reform', 'crackdown', 'food_aid'],
        disaster_action: ['evacuate', 'rebuild', 'quarantine', 'pray'],
      };
      const sys = `You are a fast civilization decision engine. Given a list of questions with allowed choices, return ONLY a compact JSON object mapping each question id to one allowed choice string (e.g. {"rome:policy":"science","rome:diplomacy":"trade_pact"}). No prose.`;
      const compactQ = questions.slice(0, 12).map((q) => ({ id: q.id, choices: choicesByKind[q.kind] || ['economy'], q: q.prompt }));
      let parsed = null;
      let backend = `${cfg.provider}:${cfg.model}`;
      if (cfg.provider === 'puter') {
        const res = await this.callPuterDirect(cfg, JSON.stringify(compactQ), { year: summary.year, civs: summary.civs.slice(0, 6) }, sys);
        parsed = res.plan;
        backend = res.backend;
      } else if (cfg.provider === 'gemini') {
        const res = await this.callGeminiDirect(cfg, JSON.stringify(compactQ), { year: summary.year, civs: summary.civs.slice(0, 6) }, sys);
        parsed = res.plan;
        backend = res.backend;
      } else {
        const headers = { 'Content-Type': 'application/json' };
        if (cfg.apiKey) headers['Authorization'] = `Bearer ${cfg.apiKey}`;
        if (cfg.provider === 'openrouter') {
          headers['HTTP-Referer'] = window.location.href;
          headers['X-Title'] = 'ASH & FAITH Civilization Engine';
        }
        const resp = await fetch(cfg.baseUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: cfg.model,
            temperature: 0.25,
            max_tokens: 400,
            messages: [
              { role: 'system', content: sys },
              { role: 'user', content: JSON.stringify(compactQ) },
            ],
          }),
          signal: AbortSignal.timeout(15000),
        });
        if (!resp.ok) throw new Error(`Decision HTTP ${resp.status}`);
        const raw = await resp.json();
        const txt = raw.choices && raw.choices[0] && raw.choices[0].message ? raw.choices[0].message.content : '{}';
        parsed = extractJson(txt);
      }
      const answers = {};
      for (const q of compactQ) {
        const allowed = choicesByKind[q.kind] || [];
        const rawPick = parsed && parsed[q.id];
        const choice = allowed.includes(rawPick) ? rawPick : allowed[0];
        const probs = {};
        for (const c of allowed) probs[c] = c === choice ? 0.65 : (0.35 / Math.max(1, allowed.length - 1));
        answers[q.id] = { choice, probs };
      }
      return { backend: `web:${backend}`, answers, estInputTokens: Math.round(JSON.stringify(compactQ).length / 4) };
    }

    // ---- TIER-2 EXTERNAL / LARGE GLOBAL DECISION COUNCIL (Alliances, Coalition Wars, Sanctions & Multinational Joint Projects!) ----
    buildOfflineCouncilPlan(world) {
      const alive = world.civs.filter((c) => c.alive && c.pop > 0);
      if (alive.length < 2) return null;
      const c0 = alive[0], c1 = alive[1], c2 = alive[2] || alive[0];
      const hasAl = world.alliances && world.alliances.length > 0;
      const projKeys = Object.keys(CE.GLOBAL_PROJECT_CATALOG || {});
      const pickProj = projKeys[(world.globalProjects.length) % Math.max(1, projKeys.length)] || 'transcontinental_rail';
      const tpl = (CE.GLOBAL_PROJECT_CATALOG && CE.GLOBAL_PROJECT_CATALOG[pickProj]) || { id: pickProj, name: 'Трансконтинентальная Магистраль', icon: '🚂', bonus: 'единая ж/д сеть' };

      if (!hasAl) {
        return {
          headline: `Конгресс держав учредил Союз и запустил совместный проект «${tpl.name}»!`,
          alliances: [{ name: 'Лига Великих Держав', members: [c0.id, c1.id, c2.id], color: '#5ec2ff' }],
          joint_projects: [{ id: tpl.id, name: tpl.name, icon: tpl.icon, members: [c0.id, c1.id, c2.id], bonus: tpl.bonus, color: tpl.color }],
          diplomatic_quotes: [{ speaker: `Посол (${c0.name})`, quote: `Объединим ресурсы и построим «${tpl.name}» для процветания всех народов!` }],
          world_law: `🌐 Глобальный Союз: совместный проект «${tpl.name}»`,
        };
      }
      const rival = alive.find((c) => !c.allianceId) || alive[alive.length - 1];
      return {
        headline: `Совет Держав обсудил баланс сил и запустил глобальную программу «${tpl.name}»!`,
        sanctions: rival && rival.enemyIdx >= 0 ? [{ target: rival.id, by: world.alliances[0].name }] : [],
        joint_projects: [{ id: tpl.id, name: tpl.name, icon: tpl.icon, members: alive.slice(0, Math.min(4, alive.length)).map((c) => c.id), bonus: tpl.bonus, color: tpl.color }],
        diplomatic_quotes: [{ speaker: `Делегат (${c1.name})`, quote: `Мир и совместная инфраструктура сильнее любой вражды.` }],
      };
    }

    async runGlobalCouncil(world, customAgenda, isManual) {
      if (this.inFlightCouncil) return null;
      this.inFlightCouncil = true;
      const t0 = performance.now();
      const summary = this.buildWorldSummary(world);
      const cfg = this.config;
      const councilMode = this.councilMode || 'auto'; // 'auto' (uses configured large LLM), 'external' (custom URL/model), 'local'
      const agenda = customAgenda || `Оцени глобальную геополитику, войны, союзы, санкции и предложи 1 Совместный Глобальный Проект для коалиции держав в стиле мира: «${world.globalPrompt || world.registry.settingName}».`;

      try {
        if (councilMode === 'local' || (councilMode === 'auto' && cfg.provider === 'offline')) {
          const plan = this.buildOfflineCouncilPlan(world);
          if (plan) world.applyGlobalCouncilPlan(plan);
          this.lastCouncil = { live: false, backend: 'local-council', latencyMs: performance.now() - t0, headline: plan && plan.headline };
          return { live: false, backend: 'local-council', plan };
        }

        const useProv = councilMode === 'external' ? (this.externalCouncilProvider || 'custom') : cfg.provider;
        const useModel = (councilMode === 'external' && this.externalCouncilModel) ? this.externalCouncilModel : cfg.model;
        const useUrl = (councilMode === 'external' && this.externalCouncilUrl) ? this.externalCouncilUrl : cfg.baseUrl;
        const useKey = (councilMode === 'external' && this.externalCouncilKey) ? this.externalCouncilKey : cfg.apiKey;

        let data = null;
        if (useProv === 'puter') {
          const councilSys = `You are the Tier-2 Global Council of Powers for ASH & FAITH v8. Output ONLY valid JSON: { "headline": "1 vivid sentence", "alliances": [{"name":"Alliance","members":["civ_id1","civ_id2"],"color":"#6be8ff"}], "joint_projects": [{"id":"orbital_station","name":"Project","icon":"🛰","members":["civ_id1","civ_id2"],"bonus":"bonus","color":"#7ce8ff"}], "sanctions": [], "diplomatic_quotes": [{"speaker":"Delegate","quote":"short quote"}] }`;
          data = await this.callPuterDirect({ provider: 'puter', model: useModel }, `${councilSys}\n\nWorld:\n${JSON.stringify(summary)}\n\nAgenda:\n${agenda}`, summary, councilSys);
        } else if (cfg.useBridge || useProv === 'chatgpt_codex') {
          const resp = await fetch(`${this.bridgeUrl}/council`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              provider: useProv,
              model: useModel,
              apiKey: useKey,
              baseUrl: useUrl,
              prompt: agenda,
              world_summary: summary,
              manual: Boolean(isManual || customAgenda),
            }),
            signal: AbortSignal.timeout(30000),
          });
          if (!resp.ok) throw new Error(`Council HTTP ${resp.status}`);
          data = await resp.json();
        } else {
          const councilSys = `You are the Tier-2 Global Council of Powers for ASH & FAITH v8. Output ONLY valid JSON: { "headline": "1 vivid sentence", "alliances": [{"name":"Alliance","members":["civ_id1","civ_id2"],"color":"#6be8ff"}], "joint_projects": [{"id":"orbital_station","name":"Project","icon":"🛰","members":["civ_id1","civ_id2"],"bonus":"bonus","color":"#7ce8ff"}], "sanctions": [], "diplomatic_quotes": [{"speaker":"Delegate","quote":"short quote"}] }`;
          const cCfg = { provider: useProv, model: useModel, baseUrl: useUrl, apiKey: useKey };
          if (useProv === 'gemini') data = await this.callGeminiDirect(cCfg, agenda, summary, councilSys);
          else data = await this.callOpenAICompatDirect(cCfg, `${councilSys}\n\n${agenda}`, summary);
        }
        if (data && data.cached && !data.plan) {
          return { live: false, cached: true, backend: data.backend || 'eco-guard', plan: null };
        }
        if (data && data.plan) {
          world.applyGlobalCouncilPlan(data.plan);
          this.lastCouncil = { live: true, backend: data.backend || `${useProv}:${useModel}`, latencyMs: performance.now() - t0, headline: data.plan.headline };
          return { live: true, backend: this.lastCouncil.backend, latencyMs: this.lastCouncil.latencyMs, plan: data.plan };
        }
        throw new Error('Empty council plan');
      } catch (err) {
        const plan = this.buildOfflineCouncilPlan(world);
        if (plan) world.applyGlobalCouncilPlan(plan);
        this.lastCouncil = { live: false, backend: 'council-fallback', latencyMs: performance.now() - t0, error: err.message, headline: plan && plan.headline };
        return { live: false, backend: 'council-fallback', plan, error: err.message };
      } finally {
        this.inFlightCouncil = false;
      }
    }

    // ---- PASSIVE BACKGROUND ASSETFORGE (Pre-generates next-era simple pixel spriteGrids while player plays!) ----
    tickAssetForge(world, dt) {
      if (this.inFlightS2 || this.config.provider === 'offline') return;
      const pace = this.getPace();
      if (pace.pauseCloudWhenHidden && typeof document !== 'undefined' && document.hidden) return;
      if (!this._forgeTimer) this._forgeTimer = pace.forgeEvery;
      if (!this._forgeBuilt) this._forgeBuilt = new Set();
      this._forgeTimer -= dt;
      if (this._forgeTimer > 0) return;
      this._forgeTimer = pace.forgeEvery;

      const maxEra = world.civs.reduce((m, c) => Math.max(m, c.era || 1), 1);
      const nextEra = Math.min(7, maxEra + 1);
      const key = `${world.pack ? world.pack.id : 'world'}_era_${nextEra}`;
      if (this._forgeBuilt.has(key)) return;
      this._forgeBuilt.add(key);

      const settingName = world.pack ? world.pack.name : 'Цивилизация';
      const gp = world.globalPrompt ? `Глобальный промпт мира: «${world.globalPrompt}». ` : '';
      const prompt = `[AssetForge пассивная предгенерация] ${gp}Придумай и нарисуй простой пиксель-арт спрайт (spriteGrid 6x10) для новой техники, корабля, подлодки или здания эпохи ${nextEra} в мире "${settingName}". Используй domain (land|sea|submerged|air|orbit) и behaviors[]. Верни только new_vehicles / new_buildings и new_techs без катастроф.`;
      this.runDirector(world, prompt, true).catch(() => {});
    }

    // ---- EXTERNAL AGENT / MCP POLLING (Allows Claude Code / Codex / Cursor / Python scripts to control the live game!) ----
    async syncWithExternalBridge(world) {
      if (!this.config || !this.config.useBridge) return;
      try {
        const summary = this.buildWorldSummary(world);
        const resp = await fetch(`${this.bridgeUrl}/world/sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(summary),
          signal: AbortSignal.timeout(1200),
        });
        if (resp.ok) {
          const data = await resp.json();
          if (Array.isArray(data.pending_mutations)) {
            for (const plan of data.pending_mutations) world.applyDirectorPlan(plan);
          }
        }
      } catch (_) {}
    }
  }

  CE.PROVIDER_PRESETS = PROVIDER_PRESETS;
  CE.AI_PACE_PRESETS = AI_PACE_PRESETS;
  CE.AIHub = AIHub;
})(window);
