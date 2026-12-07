"""
ASH & FAITH: CIVILIZATION ENGINE v6 — Universal AI Bridge & Open-Source MCP Server
Zero pip dependencies (pure Python 3 stdlib!).

Features:
  1. Universal System-2 Director Proxy (POST /director):
     - Alibaba Qwen (qwen4-max / qwen3-max / qwen-max via DashScope Intl or CN, DASHSCOPE_API_KEY / QWEN_API_KEY)
     - Google Gemini (gemini-3.5-flash-lite / gemini-4-hydrogen via Interactions API, GEMINI_API_KEY)
     - Local Ollama (localhost:11434) & LM Studio / vLLM (localhost:1234)
     - OpenRouter, OpenAI / ChatGPT API, Anthropic Claude, DeepSeek, Groq, Custom OpenAI-compatible URL
  2. System-1 Fast Decisions Proxy (POST /decide):
     - Official Google Gemini Decisions API (model=gemini-decision-1, output_tokens=0)
  3. Local AI Auto-Discovery (GET /local/models):
     - Scans running Ollama & LM Studio servers and returns installed models in 1 click.
  4. Open External Agent API & MCP Server (--mcp):
     - GET  /world/state   : Read live game state synced from browser
     - POST /world/mutate  : Push any WorldRegistry mutation (new tech, pixel spriteGrid, MiroFish meme, crisis!)
     - python server/world_bridge.py --mcp : JSON-RPC 2.0 MCP Server over stdio for Claude Code / Cursor / Codex / Antigravity!

Run HTTP Bridge:
  python server/world_bridge.py --port 8765
"""

import argparse
import json
import mimetypes
import os
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

APP_ROOT = Path(__file__).resolve().parent.parent

# Optional local .env loader (never prints secrets)
_env_file = APP_ROOT / ".env"
if _env_file.is_file():
    for _line in _env_file.read_text(encoding="utf-8", errors="ignore").splitlines():
        _s = _line.strip()
        if _s and not _s.startswith("#") and "=" in _s:
            _k, _v = _s.split("=", 1)
            os.environ.setdefault(_k.strip(), _v.strip().strip('"').strip("'"))

DECISION_CRITERIA = {
    "policy": {
        "economy": "Focus on farms, mines, factories, trade, vehicles, and fixing famine.",
        "military": "Focus on iron forging, gunpowder, regiments, forts, and waging or defending wars.",
        "science": "Focus on academies, medicine, vaccination, steam engines, and advancing to the next era.",
        "social": "Focus on taverns, temples, mood, preventing revolutions, and growing families.",
    },
    "diplomacy": {
        "peace": "Maintain peaceful borders and conserve army strength.",
        "trade_pact": "Sign a trade agreement and connect cities with roads or iron railways.",
        "alliance": "Form a defensive alliance with a friendly neighbor against threats.",
        "declare_war": "Launch an offensive war against a rival empire for territory and glory.",
    },
    "city_plan": {
        "build_housing": "Expand residential blocks and streets for growing families.",
        "build_rail": "Construct a railway line and steam train route to boost trade and reduce road congestion.",
        "build_wonder": "Begin or accelerate a monumental 5-stage Wonder of the World.",
        "green_eco": "Reduce urban smog and traffic congestion by building parks/theaters and easing factories.",
        "quarantine": "Enforce city quarantine and infirmaries to stop an epidemic.",
    },
    "crisis_response": {
        "reforms": "Grant civic reforms to calm unrest and prevent violent revolution.",
        "crackdown": "Deploy garrison troops to suppress rebels and hold power.",
        "festival": "Spend food and gold on a grand festival to lift citizen mood.",
        "preach_faith": "Rally priests and temples to unite people through faith.",
    },
    "disaster_action": {
        "evacuate": "Pull citizens and ships away from hurricanes, lava, or floods.",
        "rebuild_bridges": "Repair and reinforce roads, bridges, and railways after storms.",
        "emergency_food": "Distribute emergency grain reserves during winter or famine.",
        "pray_wonder": "Invoke faith and morale bonuses to endure the catastrophe.",
    },
}

DIRECTOR_SYSTEM_PROMPT = """You are the System-2 AI World Architect, Mechanics Engineer & Pixel-Art Asset Designer for ASH & FAITH v8: PLANET ENGINE.
ALWAYS respect the world's global_prompt / setting in every single invention! Use built-in sprite templates (ship_galleon, ship_frigate, ship_ironclad, ship_cargo, sub_diesel, sub_nuclear, aircraft_biplane, sat_orbital, veh_steam_car, bld_oil_rig, bld_sub_pen) as reference examples, and freely invent NEW mechanics using domains (land|sea|submerged|amphibious|air|orbit), behaviors[] (torpedo_strike, stealth_dive, deep_mine, bombard, amphibious_drop, trade_cargo, sonar_scan, produce_resource, terraform_paint, heal_aura, madness_aura), new_buildings (can set onWater:true!), new_wonders, new_resources, races, civilizations, religions & spriteGrid!
Respond with ONLY raw valid JSON (no markdown fences) using only relevant fields from:
{
  "world_name": "Optional Russian world name",
  "title": "Short dramatic Russian title",
  "chronicle": "1 vivid Russian sentence for the World Chronicle",
  "races": [{"id":"id","name":"Russian","icon":"🔱","skin":"#a8d8e8","style":"human"}],
  "civilizations": [{"name":"Империя","capital":"Столица","color":"#5ec2ff","gov":"republic|monarchy|theocracy|dictatorship|commune|cult","ideology":"Russian"}],
  "religions": [{"name":"Russian","icon":"☀","color":"#ffe38a","tenet":"peace|science|war|heal","desc":"Short bonus"}],
  "new_resources": [{"id":"oil","name":"Нефть","icon":"🛢","color":"#3c4252"}],
  "new_buildings": [{"id":"bld_id","name":"Russian","onWater":true,"produces":{"oil":2.5,"gold":2.0},"spawnsVehicle":"veh_id","palette":{"S":"#5d6b7d","F":"#ffaa33"},"spriteGrid":["...FF...","..SSSS.."]}],
  "new_wonders": [{"id":"wnd_id","name":"Russian","icon":"🔱","era":3,"bonus":"Russian bonus","color":"#5ee8ff"}],
  "new_vehicles": [{"id":"veh_id","name":"Russian","domain":"land|sea|submerged|amphibious|air|orbit","speed":15,"combat":true,"stealth":true,"hp":300,"dmg":45,"behaviors":[{"type":"stealth_dive"},{"type":"torpedo_strike","range":36,"dmg":48},{"type":"sonar_scan","radius":60}],"palette":{"D":"#1b2836","M":"#3c546b","C":"#5ee8ff"},"spriteGrid":["....MM....",".DMCCCCMD."]}],
  "new_techs": [{"id":"tech_id","name":"Russian","branch":"economy|military|science","era":5,"cost":160,"icon":"🚤","desc":"Russian","grant_to_top_civ":true,"effects":{"unlockVehicle":"veh_id","unlockBuilding":"bld_id"}}],
  "new_creatures": [],
  "new_era": null,
  "new_triggers": [],
  "new_js_mechanics": [
    {
      "id": "unique_mod_id",
      "name": "Russian mechanic name (e.g. Биржа Нефти и Золота / Орбитальный Щит / Пандемия ИИ)",
      "icon": "⚙",
      "desc": "Short Russian explanation of what this custom JS code adds",
      "tickEvery": 1.0,
      "code": "({ onInit(api) { api.state.price = 100; api.actions.setBadge('Биржа', '100g', '#ffd654'); }, onTick(api, dt) { ... }, onRender(api, draw) { ... } })"
    }
  ],
  "world_rules": {"gather_mul":1.0,"science_mul":1.0,"active_law_label":null},
  "mirofish_meme": null,
  "actions": []
}
Keep spriteGrid 4-10 rows x 8-12 chars using '.' for transparent.
LIVE JS MECHANICS (new_js_mechanics): When the player asks for a brand-new game mechanic that goes beyond built-in behaviors[] (e.g. stock market, currency/inflation, espionage network, orbital laser defense, custom elections, energy grid, custom disasters, submarine sonar duels, trade embargo system, etc.), write a clean, self-contained JS object expression in `code`: `({ onInit(api){...}, onTick(api, dt){...}, onEvent(api, ev){...}, onRender(api, draw){...} })`.
Available sandboxed API inside `code` (NO window/document/fetch/eval/setTimeout):
- `api.state` (persistent object saved across ticks), `api.world` (`year`, `season`, `civs[]`, `cities[]`, `vehicles[]`, `wonders[]`, `globalProjects[]`, `mapW`, `mapH`)
- `api.actions`: `addResource(civId, res, amt)`, `getResource(civId, res)`, `setCivProp(civId, k, v)`, `getCivProp(civId, k)`, `setCityProp(cityId, k, v)`, `getCityProp(cityId, k)`, `spawnVehicle(civId, vehId, tx, ty)`, `spawnFx(tx, ty, color)`, `damageRadius(tx, ty, r, dmg, excludeCivIdx)`, `healRadius(tx, ty, r, amt)`, `changeRelation(civA, civB, delta)`, `declareWar(civA, civB)`, `makePeace(civA, civB)`, `pushNews(icon, text, breaking)`, `addChronicle(text, color)`, `setBadge(label, text, color)`
- `draw` inside `onRender(api, draw)`: `circle(tx, ty, rTiles, stroke, fill)`, `pulse(tx, ty, maxR, color)`, `line(tx1, ty1, tx2, ty2, color, width)`, `beam(tx1, ty1, tx2, ty2, color)`, `text(tx, ty, str, color)`.
Keep JS `code` concise (< 22 lines) and use single quotes inside JS strings so JSON stays 100% valid. Output ONLY raw valid JSON."""

# Shared state for External Agent / MCP Bridge + Live Token Usage Telemetry
_STATE_LOCK = threading.Lock()
_LATEST_WORLD_STATE = {"status": "waiting_for_browser_sync"}
_PENDING_MUTATIONS = []
_USAGE_STARTED_AT = time.time()
_USAGE_STATS = {
    "decide": {"calls": 0, "in_tokens": 0, "out_tokens": 0, "saved_by_guard": 0, "models": {}},
    "council": {"calls": 0, "in_tokens": 0, "out_tokens": 0, "saved_by_guard": 0, "models": {}},
    "director": {"calls": 0, "in_tokens": 0, "out_tokens": 0, "saved_by_guard": 0, "models": {}},
    "history": [],
}
# Server-side Anti-Overspend Cooldown Guard (protects across multiple/old open tabs!)
_GUARD_LAST_TS = {"decide": 0.0, "council": 0.0, "director": 0.0}
_GUARD_CACHE = {"decide": None}
_GUARD_COOLDOWN_SEC = {
    "decide": 22.0,    # Never exceeds Gemini Free Tier 50k in/min!
    "council": 240.0,  # Max 15 automated councils/hour even with multiple tabs open!
    "director": 240.0, # Automated crises/AssetForge max 1x per 4 min (manual prompts bypass!)
}


def record_usage(bucket: str, backend: str, in_tok: int, out_tok: int, latency_ms: float):
    in_tok = int(in_tok or 0)
    out_tok = int(out_tok or 0)
    with _STATE_LOCK:
        b = _USAGE_STATS.setdefault(bucket, {"calls": 0, "in_tokens": 0, "out_tokens": 0, "models": {}})
        b["calls"] += 1
        b["in_tokens"] += in_tok
        b["out_tokens"] += out_tok
        m = b["models"].setdefault(backend, {"calls": 0, "in_tokens": 0, "out_tokens": 0})
        m["calls"] += 1
        m["in_tokens"] += in_tok
        m["out_tokens"] += out_tok
        _USAGE_STATS["history"].append({
            "t": round(time.time() - _USAGE_STARTED_AT, 1),
            "bucket": bucket,
            "backend": backend,
            "in": in_tok,
            "out": out_tok,
            "ms": round(latency_ms),
        })
        if len(_USAGE_STATS["history"]) > 40:
            _USAGE_STATS["history"] = _USAGE_STATS["history"][-40:]
    print(f"[usage] {bucket} | {backend} | in={in_tok} out={out_tok} total={in_tok + out_tok} | {round(latency_ms)}ms", flush=True)


def extract_json(text: str) -> dict:
    s = (text or "").strip()
    if s.startswith("```"):
        lines = s.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip().startswith("```"):
            lines = lines[:-1]
        s = "\n".join(lines).strip()
    i0 = s.find("{")
    if i0 >= 0:
        s = s[i0:]
    dec = json.JSONDecoder(strict=False)
    try:
        obj, _ = dec.raw_decode(s)
    except json.JSONDecodeError:
        i1 = s.rfind("}")
        obj = json.loads(s[:i1 + 1] if i1 > 0 else s, strict=False)
    if isinstance(obj, dict) and len(obj) == 1:
        only_val = next(iter(obj.values()))
        if isinstance(only_val, dict) and any(k in only_val for k in ("title", "headline", "new_js_mechanics", "new_vehicles", "alliances")):
            obj = only_val
    return obj


def http_post_json(url: str, body: dict, headers: dict, timeout: int = 24) -> dict:
    req = urllib.request.Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as he:
        err_body = he.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"HTTP {he.code} from {url}: {err_body[:320]}") from he


def eval_system1_gemini(payload: dict) -> dict:
    mode = (payload.get("mode") or "gemini-decision-1").lower()
    questions = payload.get("questions", [])
    if not questions:
        return {"backend": mode, "estInputTokens": 0, "outputTokens": 0, "answers": {}}

    # Optional FREE Local LLM Decision Mode (Ollama / LM Studio — 0 cloud cost!)
    if mode in ("ollama", "lmstudio"):
        base_url = (payload.get("baseUrl") or ("http://127.0.0.1:11434/v1/chat/completions" if mode == "ollama" else "http://127.0.0.1:1234/v1/chat/completions")).strip()
        model = (payload.get("model") or ("qwen2.5:7b" if mode == "ollama" else "local-model")).strip()
        compact_q = [
            {
                "id": q["id"],
                "kind": q.get("kind", "policy"),
                "choices": list(DECISION_CRITERIA.get(q.get("kind", "policy"), DECISION_CRITERIA["policy"]).keys()),
                "prompt": q["prompt"],
            }
            for q in questions
        ]
        sys_p = "You are a fast game AI decision router. Return ONLY raw JSON object mapping each question id to one of its allowed choices. Example: {\"civ_1:policy\": \"economy\", \"civ_1:diplomacy\": \"trade_pact\"}."
        raw = http_post_json(
            base_url,
            {
                "model": model,
                "temperature": 0.2,
                "max_tokens": 260,
                "messages": [
                    {"role": "system", "content": sys_p},
                    {"role": "user", "content": f"State: {json.dumps(payload['state'], ensure_ascii=False)}\nQuestions: {json.dumps(compact_q, ensure_ascii=False)}"},
                ],
            },
            {"Content-Type": "application/json"},
            timeout=14,
        )
        txt = raw.get("choices", [{}])[0].get("message", {}).get("content", "{}")
        picked = extract_json(txt)
        answers = {}
        for q in questions:
            qid = q["id"]
            kind = q.get("kind", "policy")
            valid = list(DECISION_CRITERIA.get(kind, DECISION_CRITERIA["policy"]).keys())
            ch = picked.get(qid)
            if ch not in valid:
                ch = valid[0]
            probs = {k: (0.72 if k == ch else round(0.28 / max(1, len(valid) - 1), 3)) for k in valid}
            answers[qid] = {"type": "choice", "choice": ch, "probs": probs, "kind": kind}
        return {"backend": f"{mode}:{model}", "estInputTokens": 0, "outputTokens": 0, "answers": answers}

    api_key = (payload.get("apiKey") or os.environ.get("GEMINI_API_KEY", "")).strip()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY not set")
    qmap = {}
    safe_to_orig = {}
    q_kinds = {}
    for q in questions:
        qid = q["id"]
        kind = q.get("kind", "policy")
        sid = qid.replace(":", "__")
        safe_to_orig[sid] = qid
        q_kinds[qid] = kind
        qmap[sid] = {
            "type": "choice",
            "instructions": q["prompt"],
            "criteria": DECISION_CRITERIA.get(kind, DECISION_CRITERIA["policy"]),
        }
    compact_state = dict(payload.get("state") or {})
    compact_state.pop("templates", None)
    t0 = time.time()
    raw = http_post_json(
        "https://generativelanguage.googleapis.com/v1beta/decisions",
        {"model": "gemini-decision-1", "input": json.dumps(compact_state, ensure_ascii=False), "questions": qmap},
        {"Content-Type": "application/json", "x-goog-api-key": api_key},
        timeout=12,
    )
    answers = {}
    for sid, ans in raw.get("answers", {}).items():
        qid = safe_to_orig.get(sid, sid)
        answers[qid] = {
            "type": "choice",
            "kind": q_kinds.get(qid, "policy"),
            "choice": ans.get("choice"),
            "probs": ans.get("probabilities", {}),
        }
    usage = raw.get("usage", {})
    in_t = usage.get("total_input_tokens", 0)
    out_t = usage.get("total_output_tokens", 0)
    record_usage("decide", "gemini-decision-1", in_t, out_t, (time.time() - t0) * 1000)
    return {
        "backend": "gemini-decision-1",
        "estInputTokens": in_t,
        "outputTokens": out_t,
        "answers": answers,
    }


GLOBAL_COUNCIL_PROMPT = """You are the Tier-2 Global Geopolitics & Multinational Diplomacy Decision Model for ASH & FAITH v8: PLANET ENGINE.
Analyze the entire planet's civilizations, active wars, alliances, crises, oceans, climate & global_prompt, and issue major world-level diplomatic rulings!
Respond with ONLY raw valid JSON (no markdown fences):
{
  "headline": "1 vivid Russian sentence summarizing this World Summit",
  "alliances": [
    { "name": "Russian coalition name (e.g. Средиземноморская Лига)", "members": ["civ_id_or_name_1", "civ_id_or_name_2"], "color": "#5ec2ff" }
  ],
  "wars": [
    { "attacker": "civ_id_or_name", "defender": "civ_id_or_name", "reason": "Short Russian casus belli" }
  ],
  "peace_treaties": [
    { "civ_a": "civ_id_or_name", "civ_b": "civ_id_or_name" }
  ],
  "sanctions": [
    { "target": "civ_id_or_name", "by": "Russian coalition/council name" }
  ],
  "joint_projects": [
    {
      "id": "transcontinental_rail|world_vaccines|ocean_alliance_fleet|climate_shield|orbital_station|or_custom_id",
      "name": "Russian multinational megaproject name",
      "icon": "🚂",
      "members": ["civ_id_or_name_1", "civ_id_or_name_2", "civ_id_or_name_3"],
      "cost": 420,
      "bonus": "Short Russian reward",
      "color": "#ffd654"
    }
  ],
  "diplomatic_quotes": [
    { "speaker": "Russian ruler/diplomat title", "quote": "1 crisp Russian diplomatic statement" }
  ],
  "world_law": "Optional short Russian world treaty banner or null"
}
Use EXACT civ ids from world_summary.civs whenever possible! Keep actions realistic to global_prompt. Output ONLY raw valid JSON."""

def eval_director(payload: dict, system_prompt_override: str = None) -> dict:
    sys_prompt = system_prompt_override or DIRECTOR_SYSTEM_PROMPT
    provider = (payload.get("provider") or "gemini").lower()
    model = (payload.get("model") or "").strip()
    api_key = (payload.get("apiKey") or "").strip()
    base_url = (payload.get("baseUrl") or "").strip()
    prompt = (payload.get("prompt") or "").strip()
    summary = dict(payload.get("world_summary") or {})
    summary.pop("templates", None)
    user_msg = f"Current world state:\n{json.dumps(summary, ensure_ascii=False)}\n\nScenario request:\n{prompt}"

    # 1. Google Gemini Interactions API
    if provider == "gemini":
        key = api_key or os.environ.get("GEMINI_API_KEY", "").strip()
        if not key:
            raise RuntimeError("Set GEMINI_API_KEY or enter a Gemini API key in AI Hub")
        mdl = model or os.environ.get("DIRECTOR_MODEL", "gemini-3.5-flash-lite")
        raw = http_post_json(
            "https://generativelanguage.googleapis.com/v1beta/interactions",
            {"model": mdl, "system_instruction": sys_prompt, "input": user_msg},
            {"Content-Type": "application/json", "x-goog-api-key": key},
            timeout=25,
        )
        parts = []
        for item in raw.get("outputs", []) or []:
            if isinstance(item, dict) and item.get("type") == "text" and item.get("text"):
                parts.append(item["text"])
        for step in raw.get("steps", []) or []:
            if isinstance(step, dict):
                if step.get("type") == "text" and step.get("text"):
                    parts.append(step["text"])
                for c in step.get("content", []) or []:
                    if isinstance(c, dict) and c.get("type") == "text" and c.get("text"):
                        parts.append(c["text"])
        txt = "\n".join(parts).strip() or raw.get("output_text", "")
        return {"backend": f"gemini:{mdl}", "plan": extract_json(txt)}

    # 2. Anthropic Claude Messages API
    if provider == "claude":
        key = api_key or os.environ.get("ANTHROPIC_API_KEY", "").strip()
        if not key:
            raise RuntimeError("Set ANTHROPIC_API_KEY or enter Claude API key in AI Hub")
        mdl = model or "claude-3-5-haiku-latest"
        raw = http_post_json(
            "https://api.anthropic.com/v1/messages",
            {"model": mdl, "max_tokens": 1400, "system": sys_prompt, "messages": [{"role": "user", "content": user_msg}]},
            {"Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01"},
            timeout=25,
        )
        txt = "".join(c.get("text", "") for c in raw.get("content", []) if c.get("type") == "text")
        return {"backend": f"claude:{mdl}", "plan": extract_json(txt)}

    # 2b. Local ChatGPT Plus/Pro OAuth (Codex CLI ~/.codex/auth.json -> chatgpt.com/backend-api/codex/responses)
    if provider == "chatgpt_codex":
        auth = _load_local_codex_auth()
        if auth["mode"] == "oauth" and auth["token"]:
            mdl = model or "gpt-5.1-codex-mini"
            if mdl == "gpt-4o-mini":
                mdl = "gpt-5.1-codex-mini"
            t0 = time.time()
            txt = _call_chatgpt_codex_responses(auth["token"], auth.get("account_id", ""), mdl, sys_prompt, user_msg)
            bucket = "council" if system_prompt_override is not None else "director"
            record_usage(bucket, f"chatgpt_codex:{mdl}", len(user_msg) // 4, len(txt) // 4, (time.time() - t0) * 1000)
            return {"backend": f"chatgpt:{mdl}", "plan": extract_json(txt)}
        key = auth["token"] or api_key or os.environ.get("OPENAI_API_KEY", "").strip()
        if not key:
            raise RuntimeError("Run `codex login` (ChatGPT Plus/Pro) or set OPENAI_API_KEY")
        url = "https://api.openai.com/v1/chat/completions"
        mdl = model or "gpt-4o-mini"
        headers = {"Content-Type": "application/json", "Authorization": f"Bearer {key}"}
    # 3. Alibaba Qwen (Token Plan / DashScope Intl / CN) + OpenRouter + OpenAI + Ollama + LM Studio + Custom OpenAI-Compatible!
    elif provider == "qwen":
        key = (
            api_key
            or os.environ.get("QWEN_TOKEN_PLAN_API_KEY", "").strip()
            or os.environ.get("QWEN_API_KEY", "").strip()
            or os.environ.get("DASHSCOPE_API_KEY", "").strip()
        )
        if not key:
            raise RuntimeError("Enter your Qwen / DashScope token in AI Hub or set QWEN_TOKEN_PLAN_API_KEY / QWEN_API_KEY / DASHSCOPE_API_KEY")
        env_url = os.environ.get("QWEN_BASE_URL", "").strip()
        # Prefer configured Token Plan URL if frontend sent default DashScope URL while env has Token Plan URL
        if env_url and (not base_url or "dashscope-intl.aliyuncs.com" in base_url):
            url = env_url
        else:
            url = base_url or env_url or "https://token-plan.maas.qwencloudapi.com/compatible-mode/v1/chat/completions"
        mdl = model or os.environ.get("QWEN_MODEL", "qwen4-max-preview")
        if mdl == "qwen4-max" and "token-plan.maas.qwencloudapi.com" in url:
            mdl = "qwen4-max-preview"
        headers = {"Content-Type": "application/json", "Authorization": f"Bearer {key}"}
    elif provider == "ollama":
        url = base_url or "http://127.0.0.1:11434/v1/chat/completions"
        mdl = model or "qwen2.5:7b"
        headers = {"Content-Type": "application/json"}
    elif provider == "lmstudio":
        url = base_url or "http://127.0.0.1:1234/v1/chat/completions"
        mdl = model or "local-model"
        headers = {"Content-Type": "application/json"}
    elif provider == "openrouter":
        key = api_key or os.environ.get("OPENROUTER_API_KEY", "").strip()
        if not key:
            raise RuntimeError("Sign in with OpenRouter or set OPENROUTER_API_KEY")
        url = base_url or "https://openrouter.ai/api/v1/chat/completions"
        mdl = model or "qwen/qwen3-max"
        headers = {"Content-Type": "application/json", "Authorization": f"Bearer {key}", "X-Title": "ASH & FAITH Civilization Engine"}
    else:
        key = api_key or os.environ.get("OPENAI_API_KEY", "").strip()
        url = base_url or "https://api.openai.com/v1/chat/completions"
        mdl = model or "gpt-4o-mini"
        headers = {"Content-Type": "application/json"}
        if key:
            headers["Authorization"] = f"Bearer {key}"

    req_body = {
        "model": mdl,
        "temperature": 0.7,
        "max_tokens": 8192,
        "messages": [
            {"role": "system", "content": sys_prompt},
            {"role": "user", "content": user_msg},
        ],
    }
    if provider == "qwen":
        req_body["response_format"] = {"type": "json_object"}
        req_body["enable_thinking"] = False
    t0 = time.time()
    raw = http_post_json(
        url,
        req_body,
        headers,
        timeout=60,
    )
    txt = raw.get("choices", [{}])[0].get("message", {}).get("content", "")
    usage = raw.get("usage") or {}
    in_t = usage.get("prompt_tokens", 0)
    out_t = usage.get("completion_tokens", 0)
    bucket = "council" if system_prompt_override is not None else "director"
    record_usage(bucket, f"{provider}:{mdl}", in_t, out_t, (time.time() - t0) * 1000)
    return {"backend": f"{provider}:{mdl}", "plan": extract_json(txt), "usage": {"in": in_t, "out": out_t}}


def _load_local_codex_auth() -> dict:
    """Safely read local Codex CLI / ChatGPT Plus/Pro auth from ~/.codex/auth.json (never printed/logged)."""
    try:
        auth_path = Path.home() / ".codex" / "auth.json"
        if not auth_path.is_file():
            return {"mode": "none", "token": "", "account_id": ""}
        data = json.loads(auth_path.read_text(encoding="utf-8", errors="ignore"))
        toks = data.get("tokens") or {}
        acc_tok = (toks.get("access_token") or "").strip()
        if acc_tok:
            return {"mode": "oauth", "token": acc_tok, "account_id": (toks.get("account_id") or "").strip()}
        k = (data.get("OPENAI_API_KEY") or "").strip()
        if k:
            return {"mode": "api_key", "token": k, "account_id": ""}
        return {"mode": "none", "token": "", "account_id": ""}
    except Exception:
        return {"mode": "none", "token": "", "account_id": ""}


def _call_chatgpt_codex_responses(access_token: str, account_id: str, model: str, sys_prompt: str, user_msg: str) -> str:
    """Call ChatGPT Plus/Pro Codex Responses backend with user's local OAuth session."""
    headers = {
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
        "Authorization": f"Bearer {access_token}",
        "originator": "codex_cli_rs",
    }
    if account_id:
        headers["chatgpt-account-id"] = account_id
    body = json.dumps({
        "model": model,
        "instructions": sys_prompt,
        "input": [{"role": "user", "content": [{"type": "input_text", "text": user_msg}]}],
        "store": False,
        "stream": True,
    }, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        "https://chatgpt.com/backend-api/codex/responses",
        data=body,
        headers=headers,
        method="POST",
    )
    chunks = []
    final_text = ""
    with urllib.request.urlopen(req, timeout=60) as r:
        for raw_line in r:
            line = raw_line.decode("utf-8", errors="ignore").strip()
            if not line.startswith("data:"):
                continue
            payload = line[5:].strip()
            if not payload or payload == "[DONE]":
                continue
            try:
                ev = json.loads(payload)
            except Exception:
                continue
            etype = ev.get("type", "")
            if etype == "response.output_text.delta" and ev.get("delta"):
                chunks.append(ev["delta"])
            elif etype == "response.output_text.done" and ev.get("text"):
                final_text = ev["text"]
    return final_text or "".join(chunks)


def discover_local_models() -> list:
    found = []
    for url, kind, chat_url in [
        ("http://127.0.0.1:11434/api/tags", "ollama", "http://127.0.0.1:11434/v1/chat/completions"),
        ("http://127.0.0.1:1234/v1/models", "lmstudio", "http://127.0.0.1:1234/v1/chat/completions"),
    ]:
        try:
            with urllib.request.urlopen(url, timeout=1.5) as r:
                d = json.loads(r.read().decode("utf-8"))
                if kind == "ollama":
                    for m in d.get("models", []):
                        found.append({"provider": "ollama", "model": m.get("name"), "url": chat_url})
                else:
                    for m in d.get("data", []):
                        found.append({"provider": "lmstudio", "model": m.get("id"), "url": chat_url})
        except Exception:
            pass
    return found


class BridgeHandler(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")

    def _send_json(self, code: int, obj: dict):
        raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        try:
            self.send_response(code)
            self._cors()
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(raw)
        except (BrokenPipeError, ConnectionAbortedError, ConnectionResetError):
            pass

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def _serve_static(self, raw_path: str):
        parsed = urllib.parse.urlsplit(raw_path)
        rel = parsed.path.lstrip("/") or "index.html"
        target = (APP_ROOT / rel).resolve()
        try:
            target.relative_to(APP_ROOT)
        except ValueError:
            self._send_json(403, {"error": "forbidden"})
            return
        if target.is_dir():
            target = target / "index.html"
        if not target.is_file() or target.name.startswith("."):
            self._send_json(404, {"error": "not_found"})
            return
        ctype, _ = mimetypes.guess_type(str(target))
        data = target.read_bytes()
        self.send_response(200)
        self._cors()
        self.send_header("Content-Type", ctype or "application/octet-stream")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = urllib.parse.urlsplit(self.path).path
        if path == "/health":
            self._send_json(200, {
                "ok": True,
                "version": "v8",
                "env_keys": {
                    "qwen": bool(os.environ.get("QWEN_TOKEN_PLAN_API_KEY") or os.environ.get("QWEN_API_KEY") or os.environ.get("DASHSCOPE_API_KEY")),
                    "gemini": bool(os.environ.get("GEMINI_API_KEY")),
                    "openai": bool(os.environ.get("OPENAI_API_KEY")),
                    "openrouter": bool(os.environ.get("OPENROUTER_API_KEY")),
                    "claude": bool(os.environ.get("ANTHROPIC_API_KEY")),
                },
            })
        elif path == "/local/chatgpt-auth":
            auth = _load_local_codex_auth()
            has_env = bool(os.environ.get("OPENAI_API_KEY"))
            self._send_json(200, {
                "logged_in": bool(auth["token"] or has_env),
                "auth_mode": auth["mode"] if auth["token"] else ("env_api_key" if has_env else "none"),
                "default_model": "gpt-5.1-codex-mini" if auth["mode"] == "oauth" else "gpt-4o-mini",
            })
        elif path == "/local/models":
            self._send_json(200, {"models": discover_local_models()})
        elif path == "/stats":
            with _STATE_LOCK:
                self._send_json(200, {
                    "uptime_sec": round(time.time() - _USAGE_STARTED_AT, 1),
                    "stats": _USAGE_STATS,
                })
        elif path == "/world/state":
            with _STATE_LOCK:
                self._send_json(200, _LATEST_WORLD_STATE)
        else:
            self._serve_static(self.path)

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        payload = json.loads(self.rfile.read(length).decode("utf-8")) if length else {}
        try:
            if self.path == "/decide":
                now = time.time()
                if (now - _GUARD_LAST_TS["decide"]) < _GUARD_COOLDOWN_SEC["decide"] and _GUARD_CACHE["decide"]:
                    with _STATE_LOCK:
                        _USAGE_STATS["decide"]["saved_by_guard"] = _USAGE_STATS["decide"].get("saved_by_guard", 0) + 1
                    cached = dict(_GUARD_CACHE["decide"])
                    cached["backend"] = "gemini-decision-1 (eco-cache)"
                    cached["estInputTokens"] = 0
                    self._send_json(200, cached)
                else:
                    _GUARD_LAST_TS["decide"] = now
                    res = eval_system1_gemini(payload)
                    _GUARD_CACHE["decide"] = res
                    self._send_json(200, res)
            elif self.path == "/director":
                now = time.time()
                is_manual = bool(payload.get("manual"))
                if not is_manual and (now - _GUARD_LAST_TS["director"]) < _GUARD_COOLDOWN_SEC["director"]:
                    with _STATE_LOCK:
                        _USAGE_STATS["director"]["saved_by_guard"] = _USAGE_STATS["director"].get("saved_by_guard", 0) + 1
                    self._send_json(200, {"backend": "qwen:eco-guard", "plan": None, "cached": True})
                else:
                    if not is_manual:
                        _GUARD_LAST_TS["director"] = now
                    self._send_json(200, eval_director(payload))
            elif self.path == "/council":
                now = time.time()
                is_manual = bool(payload.get("manual"))
                if not is_manual and (now - _GUARD_LAST_TS["council"]) < _GUARD_COOLDOWN_SEC["council"]:
                    with _STATE_LOCK:
                        _USAGE_STATS["council"]["saved_by_guard"] = _USAGE_STATS["council"].get("saved_by_guard", 0) + 1
                    self._send_json(200, {"backend": "qwen:eco-guard", "plan": None, "cached": True})
                else:
                    if not is_manual:
                        _GUARD_LAST_TS["council"] = now
                    self._send_json(200, eval_director(payload, GLOBAL_COUNCIL_PROMPT))
            elif self.path == "/world/sync":
                global _LATEST_WORLD_STATE
                with _STATE_LOCK:
                    _LATEST_WORLD_STATE = payload
                    pending = list(_PENDING_MUTATIONS)
                    _PENDING_MUTATIONS.clear()
                self._send_json(200, {"ok": True, "pending_mutations": pending})
            elif self.path == "/world/mutate":
                with _STATE_LOCK:
                    _PENDING_MUTATIONS.append(payload)
                self._send_json(200, {"ok": True, "queued": len(_PENDING_MUTATIONS)})
            else:
                self._send_json(404, {"error": "not_found"})
        except Exception as exc:
            print(f"[world_bridge] ERROR {self.path}: {exc}", flush=True)
            self._send_json(500, {"error": str(exc)})

    def log_message(self, fmt, *args):
        print("[world_bridge] " + fmt % args, flush=True)


# ---- MINIMAL BUILT-IN MCP SERVER (JSON-RPC 2.0 over stdio for ANY external AI agent!) ----
def run_mcp_stdio(bridge_url: str):
    tools = [
        {"name": "inspect_world", "description": "Read current live state of ASH & FAITH v6 civilizations, pressures, wars, religions and technologies.", "inputSchema": {"type": "object", "properties": {}}},
        {"name": "mutate_world", "description": "Apply a WorldRegistry mutation plan (new_techs, new_vehicles/new_creatures with pixel spriteGrid, mirofish_meme, world_rules, actions) to the live game.", "inputSchema": {"type": "object", "properties": {"plan": {"type": "object"}}, "required": ["plan"]}},
        {"name": "inject_mirofish_meme", "description": "Seed a viral rumor/ideology meme in a city that spreads person-to-person and can spark revolutions.", "inputSchema": {"type": "object", "properties": {"text": {"type": "string"}, "kind": {"type": "string"}, "city_id": {"type": "integer"}}, "required": ["text"]}},
    ]
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        req = json.loads(line)
        rid = req.get("id")
        method = req.get("method")
        if method == "initialize":
            res = {"protocolVersion": "2024-11-05", "capabilities": {"tools": {}}, "serverInfo": {"name": "ash-and-faith-civ", "version": "6.0.0"}}
        elif method == "tools/list":
            res = {"tools": tools}
        elif method == "tools/call":
            tname = req["params"]["name"]
            args = req["params"].get("arguments", {})
            if tname == "inspect_world":
                with urllib.request.urlopen(f"{bridge_url}/world/state", timeout=4) as r:
                    txt = r.read().decode("utf-8")
                res = {"content": [{"type": "text", "text": txt}]}
            elif tname == "mutate_world":
                out = http_post_json(f"{bridge_url}/world/mutate", args["plan"], {"Content-Type": "application/json"}, timeout=4)
                res = {"content": [{"type": "text", "text": json.dumps(out)}]}
            elif tname == "inject_mirofish_meme":
                plan = {"title": "MCP MiroFish", "mirofish_meme": {"text": args["text"], "kind": args.get("kind", "revolution"), "city_id": args.get("city_id", 0)}}
                out = http_post_json(f"{bridge_url}/world/mutate", plan, {"Content-Type": "application/json"}, timeout=4)
                res = {"content": [{"type": "text", "text": json.dumps(out)}]}
            else:
                res = {"isError": True, "content": [{"type": "text", "text": f"Unknown tool {tname}"}]}
        else:
            continue
        if rid is not None:
            sys.stdout.write(json.dumps({"jsonrpc": "2.0", "id": rid, "result": res}) + "\n")
            sys.stdout.flush()


def main():
    parser = argparse.ArgumentParser(description="ASH & FAITH v6 Universal AI Bridge & MCP Server")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--mcp", action="store_true", help="Run as stdio MCP server connected to --bridge-url")
    parser.add_argument("--bridge-url", default="http://127.0.0.1:8765")
    args = parser.parse_args()
    if args.mcp:
        run_mcp_stdio(args.bridge_url)
        return
    srv = ThreadingHTTPServer(("127.0.0.1", args.port), BridgeHandler)
    print(f"ASH & FAITH v6 Universal AI & Agent Bridge running on http://127.0.0.1:{args.port}", flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    main()
