// ASH & FAITH v7 — Real Earth Continent Silhouette & Mountain-Range Heightmap Generator (2048x1024)
// Recognizable Earth from 3D Orbit: North & South America, Eurasia, Africa, Australia, Greenland,
// UK, Japan, Madagascar, Indonesia, Antarctica + Himalayas, Alps, Andes, Rockies, Sahara, Amazon, Siberia!
(function (global) {
  'use strict';

  const CE = (global.CivEngine = global.CivEngine || {});
  const { BIOMES } = CE;

  // Normalized equirectangular (u: 0..1 longitude -180..+180, v: 0..1 latitude +90..-90)
  // Smooth multi-ellipse continental plate field + mountain chains + seas!
  const LAND_LOBES = [
    // North America
    { u: 0.14, v: 0.20, ru: 0.085, rv: 0.065, h: 0.56 }, // Alaska & Yukon
    { u: 0.21, v: 0.24, ru: 0.095, rv: 0.085, h: 0.62 }, // Canada
    { u: 0.22, v: 0.34, ru: 0.092, rv: 0.072, h: 0.66 }, // USA
    { u: 0.20, v: 0.42, ru: 0.036, rv: 0.048, h: 0.58 }, // Mexico
    { u: 0.24, v: 0.46, ru: 0.025, rv: 0.022, h: 0.48 }, // Central America isthmus
    // Greenland
    { u: 0.36, v: 0.14, ru: 0.052, rv: 0.062, h: 0.62 },
    // South America
    { u: 0.30, v: 0.56, ru: 0.058, rv: 0.078, h: 0.66 }, // Amazon / Brazil
    { u: 0.33, v: 0.64, ru: 0.045, rv: 0.065, h: 0.62 }, // Eastern Brazil
    { u: 0.29, v: 0.72, ru: 0.030, rv: 0.095, h: 0.60 }, // Andes / Patagonia
    // Europe
    { u: 0.49, v: 0.26, ru: 0.058, rv: 0.052, h: 0.60 }, // Western & Central Europe
    { u: 0.52, v: 0.18, ru: 0.048, rv: 0.052, h: 0.58 }, // Scandinavia
    { u: 0.46, v: 0.24, ru: 0.018, rv: 0.024, h: 0.52 }, // British Isles
    { u: 0.51, v: 0.32, ru: 0.022, rv: 0.024, h: 0.55 }, // Italy / Greece
    // Africa
    { u: 0.51, v: 0.44, ru: 0.085, rv: 0.075, h: 0.66 }, // Sahara / North Africa
    { u: 0.56, v: 0.54, ru: 0.062, rv: 0.085, h: 0.66 }, // Central & East Africa
    { u: 0.55, v: 0.68, ru: 0.042, rv: 0.075, h: 0.62 }, // Southern Africa
    { u: 0.62, v: 0.64, ru: 0.015, rv: 0.032, h: 0.54 }, // Madagascar
    // Arabia & Middle East
    { u: 0.61, v: 0.42, ru: 0.042, rv: 0.045, h: 0.62 },
    // Eurasia / Russia / Siberia / Central Asia
    { u: 0.64, v: 0.23, ru: 0.125, rv: 0.078, h: 0.66 }, // Eastern Europe & Urals
    { u: 0.78, v: 0.20, ru: 0.145, rv: 0.075, h: 0.65 }, // Siberia & Far East
    { u: 0.69, v: 0.33, ru: 0.095, rv: 0.062, h: 0.68 }, // Central Asia & Steppe
    // India & China & SE Asia
    { u: 0.71, v: 0.44, ru: 0.042, rv: 0.064, h: 0.64 }, // India
    { u: 0.79, v: 0.36, ru: 0.088, rv: 0.078, h: 0.68 }, // China & Tibet
    { u: 0.78, v: 0.47, ru: 0.042, rv: 0.052, h: 0.58 }, // Indochina
    { u: 0.89, v: 0.34, ru: 0.018, rv: 0.036, h: 0.56 }, // Japan
    { u: 0.82, v: 0.56, ru: 0.055, rv: 0.025, h: 0.50 }, // Indonesia archipelago
    // Australia & New Zealand
    { u: 0.85, v: 0.69, ru: 0.072, rv: 0.062, h: 0.64 }, // Australia
    { u: 0.94, v: 0.75, ru: 0.018, rv: 0.032, h: 0.54 }, // New Zealand
    // Antarctica
    { u: 0.50, v: 0.96, ru: 0.55,  rv: 0.072, h: 0.66 },
  ];

  // Inland Seas carved cleanly (Mediterranean, Red Sea, Gulf of Mexico, Black Sea, Baltic)
  const SEA_CARVES = [
    { u: 0.53, v: 0.35, ru: 0.068, rv: 0.022, d: 0.42 }, // Mediterranean Sea!
    { u: 0.59, v: 0.43, ru: 0.014, rv: 0.042, d: 0.36 }, // Red Sea
    { u: 0.23, v: 0.40, ru: 0.042, rv: 0.032, d: 0.38 }, // Gulf of Mexico
    { u: 0.58, v: 0.30, ru: 0.028, rv: 0.018, d: 0.32 }, // Black Sea
    { u: 0.25, v: 0.21, ru: 0.035, rv: 0.035, d: 0.36 }, // Hudson Bay
  ];

  // Iconic Earth Mountain Ranges (elevated ridges -> snow peaks & rich mineral veins!)
  const MOUNTAIN_RANGES = [
    { u: 0.74, v: 0.37, ru: 0.065, rv: 0.026, boost: 0.42 }, // Himalayas & Tibet!
    { u: 0.51, v: 0.29, ru: 0.035, rv: 0.014, boost: 0.30 }, // Alps
    { u: 0.17, v: 0.30, ru: 0.022, rv: 0.095, boost: 0.34 }, // Rocky Mountains
    { u: 0.27, v: 0.65, ru: 0.018, rv: 0.145, boost: 0.38 }, // Andes!
    { u: 0.64, v: 0.22, ru: 0.014, rv: 0.065, boost: 0.26 }, // Ural Mountains
  ];

  function sampleEarthPoint(u, v) {
    let h = 0;
    for (let i = 0; i < LAND_LOBES.length; i++) {
      const l = LAND_LOBES[i];
      let du = Math.abs(u - l.u);
      if (du > 0.5) du = 1.0 - du;
      const d = Math.hypot(du / l.ru, (v - l.v) / l.rv);
      if (d < 1.0) {
        const val = l.h * (1 - d * d);
        if (val > h) h = val;
      }
    }
    for (let i = 0; i < SEA_CARVES.length; i++) {
      const s = SEA_CARVES[i];
      const d = Math.hypot((u - s.u) / s.ru, (v - s.v) / s.rv);
      if (d < 1.0) h -= s.d * (1 - d * d);
    }
    for (let i = 0; i < MOUNTAIN_RANGES.length; i++) {
      const m = MOUNTAIN_RANGES[i];
      const d = Math.hypot((u - m.u) / m.ru, (v - m.v) / m.rv);
      if (d < 1.0 && h > 0.25) h += m.boost * (1 - d * d);
    }

    // Realistic Earth Climate Biomes by Latitude & Region!
    let biome = BIOMES.MEADOW;
    const latAbs = Math.abs(v - 0.5) * 2; // 0 at equator, 1 at poles
    if (latAbs > 0.66) biome = BIOMES.TUNDRA; // Arctic, Siberia, Greenland, Antarctica
    else if ((u > 0.44 && u < 0.67 && v > 0.36 && v < 0.50) || (u > 0.79 && u < 0.91 && v > 0.63 && v < 0.75) || (u > 0.16 && u < 0.23 && v > 0.34 && v < 0.43)) {
      biome = BIOMES.DESERT; // Sahara, Arabia, Central Asia, Outback, SW USA!
    } else if (latAbs < 0.22) {
      biome = BIOMES.ENCHANTED; // Amazon, Congo, SE Asia Tropical Rainforest!
    }
    return { h, biome };
  }

  // 12 Iconic Historical Cradles on the 2048x1024 Earth!
  const EARTH_STARTING_CIVS = [
    { id: 'rome',    race: 'roman',  name: 'Римская Республика', color: '#ff5e6c', cloak: '#8f1f2d', u: 0.51, v: 0.31, gov: 'republic',     startPop: 72 },
    { id: 'egypt',   race: 'desert', name: 'Царство Египта',     color: '#ffd166', cloak: '#9c7822', u: 0.57, v: 0.41, gov: 'theocracy',    startPop: 72 },
    { id: 'greece',  race: 'roman',  name: 'Эллада (Афины)',     color: '#5ec2ff', cloak: '#255c99', u: 0.54, v: 0.33, gov: 'republic',     startPop: 68 },
    { id: 'babylon', race: 'desert', name: 'Вавилония',          color: '#ff9654', cloak: '#9c361f', u: 0.61, v: 0.37, gov: 'monarchy',     startPop: 68 },
    { id: 'india',   race: 'han',    name: 'Империя Бхарата',    color: '#ff9ec7', cloak: '#8c355b', u: 0.71, v: 0.43, gov: 'monarchy',     startPop: 74 },
    { id: 'china',   race: 'han',    name: 'Поднебесная (Хань)', color: '#78e08f', cloak: '#25693d', u: 0.80, v: 0.36, gov: 'monarchy',     startPop: 78 },
    { id: 'japan',   race: 'han',    name: 'Сёгунат Ямато',      color: '#f5a642', cloak: '#8f521a', u: 0.89, v: 0.35, gov: 'monarchy',     startPop: 60 },
    { id: 'vikings', race: 'nord',   name: 'Северный Союз',      color: '#8ad4ff', cloak: '#2d5c82', u: 0.52, v: 0.20, gov: 'monarchy',     startPop: 62 },
    { id: 'rus',     race: 'nord',   name: 'Древняя Русь',       color: '#45e6b8', cloak: '#1b6e56', u: 0.60, v: 0.24, gov: 'monarchy',     startPop: 70 },
    { id: 'maya',    race: 'desert', name: 'Союз Майя',          color: '#b8e058', cloak: '#4d6b1a', u: 0.21, v: 0.43, gov: 'theocracy',    startPop: 64 },
    { id: 'inca',    race: 'desert', name: 'Империя Инков',      color: '#c48aff', cloak: '#5b3487', u: 0.28, v: 0.61, gov: 'monarchy',     startPop: 64 },
    { id: 'mali',    race: 'desert', name: 'Империя Мали',       color: '#e8c454', cloak: '#7d6218', u: 0.48, v: 0.48, gov: 'monarchy',     startPop: 64 },
  ];

  CE.sampleEarthPoint = sampleEarthPoint;
  CE.EARTH_STARTING_CIVS = EARTH_STARTING_CIVS;
})(window);
