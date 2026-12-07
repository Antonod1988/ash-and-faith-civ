# 🌍 ASH & FAITH v8: PLANET ENGINE

**Play Live in Browser (Zero Install):** 👉 **[https://antonod1988.github.io/ash-and-faith-civ/](https://antonod1988.github.io/ash-and-faith-civ/)**

> Pure Vanilla JS + WebGL2 · **Zero Build Step · Zero Dependencies · Open-Source MIT**  
> **Bilingual UI:** 🇬🇧 English & 🇷🇺 Русский (1-click switcher in top bar or `?lang=en` / `?lang=ru`)

---

## ✨ What is ASH & FAITH v8?

A living planetary civilization sandbox combining **3D WebGL2 Globe + 2D Mega-Map + SimCity Street Zoom + Transport Tycoon Railways + Dwarf Fortress Mind Simulation + Sandboxed Live AI Mechanics**:

- **🪐 Giant 360° Spherical Worlds**: Choose **Standard** (`3072×1536`, 4.7M tiles, 10k citizens), **Giant 4×** (`6144×3072`, 18.9M tiles, 18k citizens — default), or **Titan 7×** (`8192×4096`, 33.5M tiles, 24k citizens).
- **🌍 Seamless Google-Earth Zoom**: Pure WebGL2 3D Globe (Fresnel atmosphere, day/night city lights, live cloud sphere & spinning hurricanes) ↔ Lazy LRU 2D Surface ↔ **SimCity Street-Level Zoom** (up to `×80`).
- **⏳ Era-Evolving Human Lifespans & Generations**: Citizens age 1:1 with the calendar (`Gen 1, Gen 2...`), life expectancy evolves from **~44 years (Stone Age)** to **~92+ years (Singularity Era)** based on era, herbalism, hospitals, vaccination, genetics, smog, and heating; peaceful ruler succession chronicles.
- **⛏ Organic Era-Based Resource Discoveries**: Geologists prospect 15 strategic deposits across eras (**Rock Salt, Clay, Copper, White Marble, Spices, Silver, Silk, Saltpeter, Offshore Crude Oil, Rubber, Aluminum, Uranium, Lithium, Titanium, Helium-3**) rendered as pulsing nodes on the 2D map with real economic & science bonuses.
- **🦖 6 Playable Planet Worlds**: **Real Earth** (12 historical cradles), **Dinosaur Age (Mesozoic)** (T-Rex, Triceratops, Brachiosaurus, Pterodactyl flocks & dawn tribes), **Fantasy Planet** (Humans, Orcs, Elves, Dwarves, Dragons, Trolls & Rune Magic), **Steampunk Planet**, **Post-Apocalyptic Earth**, and **Space Age 2085**.
- **🚀 3D Globe Ballistic Missiles & 🛰 Orbiting Space Bases**: Watch intercontinental ballistic missiles (ICBMs) arc high into space across the 3D WebGL2 Globe, construct Surface Spaceports & Orbiting Space Bases (`+25%` science), and see cyan **Orbital Laser ABM** beams intercept incoming warheads mid-flight!
- **🚂 Transport Tycoon + Naval & Submarines**: Wrap-around A* highways, bridges, iron railways, multi-car steam trains, city traffic, galleons, ironclads, stealth torpedo submarines, airships & orbital satellites.
- **🏛 5-Stage Wonders & Vertical Clickable Chronicle (`📰`)**: Watch Great Wonders built across 5 visible architectural stages; click any headline in the floating Chronicle to fly directly to the event with animated beacon rings.
- **⚡ Sandboxed Live AI JS Mechanics (`ModSandbox`)**: Connect **Qwen 4 Max**, **OpenRouter (1-click OAuth)**, **Google Gemini (`gemini-decision-1`)**, **OpenAI**, **Claude**, or **Local Ollama / LM Studio** — the AI can invent new techs, paint pixel-art sprites, and write live sandboxed JS mechanics (`onInit / onTick / onRender`) with strict isolation and a 3-strike circuit breaker!
- **🐢 Flexible Simulation Speed & Eco AI Budget**: Dial speed smoothly from `×0.05` (aquarium background mode) to `×8` (hyper) and choose `Eco (1h idle)` / `Balanced` / `Max` AI cadence.

---

## 🚀 Quick Start

### Option 1: Play Online (Instant · Zero Install)
Open **[https://antonod1988.github.io/ash-and-faith-civ/](https://antonod1988.github.io/ash-and-faith-civ/)** in any modern browser.
- **⚡ Instant Offline AI (`$0`)**: Works 100% client-side out of the box with zero keys.
- **🟢 1-Click Free GPT / ChatGPT (0 API Keys)**: Select **Cloud AI in Browser** → click **`🟢 Sign in for Free GPT / ChatGPT (0 Keys)`** (powered by Puter.js — runs `gpt-4o-mini`, `gpt-4o`, `gpt-5-nano`, `claude-sonnet-4`, `gemini-2.5-flash` directly in browser).
- **🌐 OpenRouter (1-Click OAuth) / BYOK**: Sign in with OpenRouter in 1 click, or paste your own Google Gemini / OpenAI / DeepSeek API key (stored strictly in browser `localStorage`).

### Option 2: Run Locally + Sign in with ChatGPT Plus/Pro, Ollama, Gemini & MCP
```bash
git clone https://github.com/Antonod1988/ash-and-faith-civ.git
cd ash-and-faith-civ

# Optional: Sign in with your ChatGPT Plus / Pro subscription (Codex OAuth, no API billing):
npm i -g @openai/codex && codex login

# Start the zero-dependency local bridge:
python server/world_bridge.py --port 8765
```
Then open `http://127.0.0.1:8765/` → click **`🔌 AI Hub`** → **`🔑 Local ChatGPT / Codex Login (Bridge)`** (or discover local **Ollama / LM Studio** models in 1 click).  
The optional local bridge (`server/world_bridge.py`) adds:
- **ChatGPT Plus / Pro OAuth (`codex login`)**: automatically uses your local `~/.codex/auth.json` session via `chatgpt.com/backend-api/codex/responses` (tokens never leave your machine).
- CORS proxy for **Qwen 4 Max (DashScope / Token Plan)**, **Google Gemini (`gemini-decision-1`)**, and **Anthropic Claude** (reads keys from local `.env`, never committed to git).
- Server-side anti-overspend cooldown guard & live token telemetry (`/stats`).
- REST & **MCP (`--mcp`)** endpoints so external AI agents can observe and mutate the live world.

---

## 🇷🇺 Кратко на русском

**ASH & FAITH v8: PLANET ENGINE** — открытая браузерная песочница цивилизаций без сборки и зависимостей (Vanilla JS + WebGL2, лицензия MIT) с полным переключением языка **🇬🇧 EN / 🇷🇺 RU** в верхней панели:
- **3D-Глобус WebGL2 ↔ 2D-карта до 8192×4096 (Титан 7×) ↔ SimCity-зум до ×80**.
- **Реальное время жизни и поколения людей** (44 → 92+ лет с развитием эпох и медицины, наследование трона).
- **Органические геологические открытия 15 стратегических ресурсов** (от Соли и Мрамора до шельфовой Нефти, Каучука, Урана и Гелия-3).
- **6 миров на выбор**: Реальная Земля, **Эра Динозавров (Мезозой)** (T-Rex, трицератопсы, брахиозавры, птеродактили), **Фэнтези-Планета** (драконы, орки, эльфы, дварфы, магия), Стимпанк, Постапокалипсис и **Космическая Эра 2085**.
- **Баллистические ракеты по 3D-глобусу и Орбитальные Космические Базы** с перехватом лазерной ПРО прямо на орбите.
- **Железные дороги, поезда, флот, подлодки, 5-этапные Чудеса Света, кликабельный Вестник (`📍`) и песочница живых JS-механик от ИИ (`ModSandbox`)**.

---

## 📄 License

MIT License — see [LICENSE](LICENSE).
