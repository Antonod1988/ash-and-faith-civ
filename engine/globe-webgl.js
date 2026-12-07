// ASH & FAITH v7: PLANET ENGINE — Pure WebGL2 3D Google-Earth Globe Renderer (Zero Dependencies, MIT)
// Renders a live 2048x1024 spherical planet with Fresnel atmosphere, solar Day/Night terminator,
// golden city lights + Wonder beacons + red volcano glow on the night hemisphere, live spinning
// hurricane cloud sphere, starry cosmos, smooth rotation, and analytical Ray-Sphere tile picking!
(function (global) {
  'use strict';

  const CE = (global.CivEngine = global.CivEngine || {});
  const { MAP_W, MAP_H, CHUNK_TILES, CHUNKS_X, CHUNKS_Y, GLOBE_W, GLOBE_H, clamp, wrapX } = CE;

  const VS_GLOBE = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aPos;
  layout(location = 1) in vec2 aUv;
  uniform mat4 uMvp;
  out vec3 vNormal;
  out vec2 vUv;
  void main() {
    vNormal = normalize(aPos);
    vUv = aUv;
    gl_Position = uMvp * vec4(aPos, 1.0);
  }`;

  const FS_GLOBE = `#version 300 es
  precision highp float;
  in vec3 vNormal;
  in vec2 vUv;
  uniform sampler2D uPlanet;
  uniform sampler2D uClouds;
  uniform sampler2D uNight;
  uniform vec3 uSunDir;
  uniform vec3 uCamDir;
  uniform float uTime;
  uniform float uSeasonTemp; // +10 Northern Summer .. -10 Northern Winter (opposite in South!)
  out vec4 fragColor;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(uCamDir);

    vec4 baseCol = texture(uPlanet, vUv);
    vec4 cloudCol = texture(uClouds, vec2(fract(vUv.x + uTime * 0.0018), vUv.y));
    vec4 nightLights = texture(uNight, vUv);

    float ndl = dot(N, L);
    float dayFactor = smoothstep(-0.18, 0.24, ndl);
    float twilight = smoothstep(-0.26, 0.02, ndl) * (1.0 - smoothstep(0.02, 0.28, ndl));

    // Ocean detection (strong blue channel > red + green*0.55) for sun specular glint!
    float isOcean = smoothstep(0.06, 0.22, baseCol.b - baseCol.r * 1.15);

    // Live Hemisphere Breathing Seasonal Snow & Polar Sea Ice (0 ms GPU shader!)
    float absLat = abs(N.y);
    float hemiSeason = N.y >= 0.0 ? uSeasonTemp : -uSeasonTemp; // Negative = local winter!
    float landSnowLine = clamp(0.60 + hemiSeason * 0.022, 0.36, 0.86);
    float seaIceLine = clamp(0.76 + hemiSeason * 0.015, 0.62, 0.92);
    float landSnow = smoothstep(landSnowLine - 0.06, landSnowLine + 0.05, absLat) * (1.0 - isOcean);
    float polarIce = smoothstep(seaIceLine - 0.04, seaIceLine + 0.04, absLat) * isOcean;
    vec3 seasonalBase = mix(baseCol.rgb, vec3(0.90, 0.94, 0.99), landSnow * 0.82);
    seasonalBase = mix(seasonalBase, vec3(0.78, 0.88, 0.96), polarIce * 0.72);

    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 42.0) * isOcean * (1.0 - polarIce) * max(0.0, ndl) * (1.0 - cloudCol.a * 0.85);

    // Day surface lighting + subtle cloud shadow
    vec3 dayRgb = seasonalBase * (0.28 + 0.88 * max(0.0, ndl)) + vec3(0.45, 0.62, 0.82) * spec * 0.45;
    dayRgb *= (1.0 - cloudCol.a * 0.24);
    dayRgb += vec3(0.32, 0.14, 0.06) * twilight * 0.45; // Warm sunset terminator band!

    // Night hemisphere: deep cobalt tint + glowing golden city lights, Wonder beacons & volcano glow!
    vec3 nightRgb = baseCol.rgb * vec3(0.06, 0.09, 0.16) + nightLights.rgb * (1.55 - cloudCol.a * 0.55);

    vec3 surf = mix(nightRgb, dayRgb, dayFactor);

    // Cloud layer lit by Sun + subtle night cloud veil
    vec3 litClouds = mix(vec3(0.14, 0.19, 0.30), vec3(0.98, 0.99, 1.0), smoothstep(-0.14, 0.30, ndl));
    surf = mix(surf, litClouds, clamp(cloudCol.a * 0.92, 0.0, 0.92));

    // Electric blue Fresnel atmospheric scattering along the planet horizon!
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);
    vec3 atmoCol = mix(vec3(0.14, 0.42, 0.88), vec3(0.42, 0.78, 1.0), dayFactor);
    surf += atmoCol * fresnel * (0.42 + 0.55 * dayFactor);

    fragColor = vec4(surf, 1.0);
  }`;

  const VS_ATMO = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aPos;
  uniform mat4 uMvp;
  out vec3 vNormal;
  void main() {
    vNormal = normalize(aPos);
    gl_Position = uMvp * vec4(aPos * 1.045, 1.0);
  }`;

  const FS_ATMO = `#version 300 es
  precision highp float;
  in vec3 vNormal;
  uniform vec3 uCamDir;
  uniform vec3 uSunDir;
  out vec4 fragColor;
  void main() {
    vec3 N = normalize(vNormal);
    float rim = pow(clamp(1.0 - abs(dot(N, normalize(uCamDir))), 0.0, 1.0), 2.2);
    float sun = smoothstep(-0.4, 0.6, dot(N, normalize(uSunDir)));
    vec3 col = mix(vec3(0.10, 0.32, 0.75), vec3(0.36, 0.76, 1.0), sun);
    fragColor = vec4(col, rim * (0.35 + 0.45 * sun));
  }`;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('WebGL2 shader error:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const prg = gl.createProgram();
    gl.attachShader(prg, vs);
    gl.attachShader(prg, fs);
    gl.linkProgram(prg);
    if (!gl.getProgramParameter(prg, gl.LINK_STATUS)) {
      console.error('WebGL2 link error:', gl.getProgramInfoLog(prg));
      return null;
    }
    return prg;
  }

  function mat4Mul(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        out[c * 4 + r] =
          a[0 * 4 + r] * b[c * 4 + 0] +
          a[1 * 4 + r] * b[c * 4 + 1] +
          a[2 * 4 + r] * b[c * 4 + 2] +
          a[3 * 4 + r] * b[c * 4 + 3];
      }
    }
    return out;
  }

  function mat4Perspective(fovRad, aspect, near, far) {
    const f = 1 / Math.tan(fovRad * 0.5);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0,
    ]);
  }

  function mat4LookAt(eye, target, up) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let zl = Math.hypot(zx, zy, zz) || 1; zx /= zl; zy /= zl; zz /= zl;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    let xl = Math.hypot(xx, xy, xz) || 1; xx /= xl; xy /= xl; xz /= xl;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1,
    ]);
  }

  class GlobeRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = null;
      this.ready = false;

      // Camera spherical coordinates (centered initially over Mediterranean / Europe / Africa / Asia!)
      this.rotLon = 0.28;    // radians (-PI..PI)
      this.rotLat = 0.36;    // radians (-1.25..1.25)
      this.orbitDist = 2.65; // 1.48 (close orbit) .. 4.2 (far space)
      this.autoSpin = true;
      this.sunAngle = 0.55;  // Slowly orbits to create a live Day/Night terminator!
      this.fovRad = 40 * Math.PI / 180;

      // Offscreen 512x256 Night-Lights canvas (cities, Wonders, volcanoes!)
      this.nightW = 512;
      this.nightH = 256;
      this.nightCanvas = document.createElement('canvas');
      this.nightCanvas.width = this.nightW;
      this.nightCanvas.height = this.nightH;
      this.nightCtx = this.nightCanvas.getContext('2d');
      this._nightTimer = 0;

      // Starfield coordinates (drawn cleanly on overlay canvas behind or around globe)
      this.stars = [];
      for (let i = 0; i < 180; i++) {
        this.stars.push({
          x: Math.random(), y: Math.random(),
          r: 0.6 + Math.random() * 1.4,
          a: 0.35 + Math.random() * 0.65,
        });
      }

      this._initWebGL();
    }

    _initWebGL() {
      if (!this.canvas) return;
      const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true, preserveDrawingBuffer: true });
      if (!gl) {
        console.warn('WebGL2 unavailable — using 2D globe fallback.');
        return;
      }
      this.gl = gl;

      this.prgGlobe = createProgram(gl, VS_GLOBE, FS_GLOBE);
      this.prgAtmo = createProgram(gl, VS_ATMO, FS_ATMO);
      if (!this.prgGlobe || !this.prgAtmo) return;

      // Build 96x48 UV Sphere mesh
      const segU = 96, segV = 48;
      const verts = [];
      const indices = [];
      for (let iy = 0; iy <= segV; iy++) {
        const v = iy / segV;
        const phi = v * Math.PI; // 0 North Pole .. PI South Pole
        const sinP = Math.sin(phi), cosP = Math.cos(phi);
        for (let ix = 0; ix <= segU; ix++) {
          const u = ix / segU;
          // Map u=0 -> lon=-PI, u=0.5 -> lon=0 (Prime Meridian facing +Z), u=1 -> lon=+PI
          const lon = (u - 0.5) * Math.PI * 2;
          const x = sinP * Math.sin(lon);
          const y = cosP;
          const z = sinP * Math.cos(lon);
          verts.push(x, y, z, u, v);
        }
      }
      for (let iy = 0; iy < segV; iy++) {
        for (let ix = 0; ix < segU; ix++) {
          const a = iy * (segU + 1) + ix;
          const b = a + 1;
          const c = a + (segU + 1);
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
      this.indexCount = indices.length;

      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);

      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);

      const ebo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
      gl.bindVertexArray(null);

      // Allocate 3 GPU Textures
      this.planetTex = this._makeTex(gl, true);
      this.cloudTex = this._makeTex(gl, true);
      this.nightTex = this._makeTex(gl, true);

      // Uniform locations
      this.uGlobe = {
        mvp: gl.getUniformLocation(this.prgGlobe, 'uMvp'),
        planet: gl.getUniformLocation(this.prgGlobe, 'uPlanet'),
        clouds: gl.getUniformLocation(this.prgGlobe, 'uClouds'),
        night: gl.getUniformLocation(this.prgGlobe, 'uNight'),
        sun: gl.getUniformLocation(this.prgGlobe, 'uSunDir'),
        cam: gl.getUniformLocation(this.prgGlobe, 'uCamDir'),
        time: gl.getUniformLocation(this.prgGlobe, 'uTime'),
        seasonTemp: gl.getUniformLocation(this.prgGlobe, 'uSeasonTemp'),
      };
      this.uAtmo = {
        mvp: gl.getUniformLocation(this.prgAtmo, 'uMvp'),
        cam: gl.getUniformLocation(this.prgAtmo, 'uCamDir'),
        sun: gl.getUniformLocation(this.prgAtmo, 'uSunDir'),
      };
      this.ready = true;
    }

    _makeTex(gl, wrapRepeatX) {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapRepeatX ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    }

    // Center the 3D Globe smoothly on a specific map tile (tx, ty)
    focusOnTile(tx, ty) {
      this.rotLon = ((wrapX(tx) / MAP_W) - 0.5) * Math.PI * 2;
      this.rotLat = clamp((0.5 - (ty / MAP_H)) * Math.PI, -1.25, 1.25);
    }

    // Convert currently centered Globe coordinates to (tx, ty) for seamless Zoom-In Landing!
    getCenterTile() {
      let u = (this.rotLon / (Math.PI * 2)) + 0.5;
      u = ((u % 1) + 1) % 1;
      const v = clamp(0.5 - (this.rotLat / Math.PI), 0.04, 0.96);
      return { tx: Math.floor(u * MAP_W), ty: Math.floor(v * MAP_H) };
    }

    getEyeVec() {
      const cl = Math.cos(this.rotLat);
      return [
        this.orbitDist * cl * Math.sin(this.rotLon),
        this.orbitDist * Math.sin(this.rotLat),
        this.orbitDist * cl * Math.cos(this.rotLon),
      ];
    }

    // Exact Analytical 3D Ray-Sphere Intersection: click/hover anywhere on the Globe -> exact (tx, ty)!
    screenToTile(cssX, cssY, cssW, cssH) {
      if (!cssW || !cssH) return { hit: false, tx: MAP_W >> 1, ty: MAP_H >> 1 };
      const ndcX = (cssX / cssW) * 2 - 1;
      const ndcY = 1 - (cssY / cssH) * 2;
      const aspect = cssW / cssH;
      const tanHalf = Math.tan(this.fovRad * 0.5);

      const eye = this.getEyeVec();
      // Camera basis
      const fl = Math.hypot(eye[0], eye[1], eye[2]) || 1;
      const f = [-eye[0] / fl, -eye[1] / fl, -eye[2] / fl]; // forward toward origin
      const up = [0, 1, 0];
      let rx = f[1] * up[2] - f[2] * up[1];
      let ry = f[2] * up[0] - f[0] * up[2];
      let rz = f[0] * up[1] - f[1] * up[0];
      const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
      const ux = ry * f[2] - rz * f[1];
      const uy = rz * f[0] - rx * f[2];
      const uz = rx * f[1] - ry * f[0];

      let dx = f[0] + rx * (ndcX * aspect * tanHalf) + ux * (ndcY * tanHalf);
      let dy = f[1] + ry * (ndcX * aspect * tanHalf) + uy * (ndcY * tanHalf);
      let dz = f[2] + rz * (ndcX * aspect * tanHalf) + uz * (ndcY * tanHalf);
      const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;

      // Solve |eye + t*d|^2 = 1
      const b = eye[0] * dx + eye[1] * dy + eye[2] * dz;
      const c = eye[0] * eye[0] + eye[1] * eye[1] + eye[2] * eye[2] - 1.0;
      const disc = b * b - c;
      if (disc < 0) return { hit: false, tx: MAP_W >> 1, ty: MAP_H >> 1 };

      const t = -b - Math.sqrt(disc);
      if (t <= 0) return { hit: false, tx: MAP_W >> 1, ty: MAP_H >> 1 };

      const px = eye[0] + t * dx;
      const py = clamp(eye[1] + t * dy, -1, 1);
      const pz = eye[2] + t * dz;

      const lon = Math.atan2(px, pz); // -PI..PI
      const phi = Math.acos(py);      // 0..PI
      const u = ((lon / (Math.PI * 2)) + 0.5 + 1) % 1;
      const v = clamp(phi / Math.PI, 0, 0.999);
      return { hit: true, tx: Math.floor(u * MAP_W), ty: Math.floor(v * MAP_H), u, v };
    }

    // Project any planet tile (tx, ty) at custom spherical radius (alt >= 1.0) to 2D screen coordinates
    tileToScreen(tx, ty, cssW, cssH, mvp, alt, allowLimb) {
      const r = alt || 1.015;
      const u = wrapX(tx) / MAP_W;
      const v = clamp(ty / MAP_H, 0.01, 0.99);
      const lon = (u - 0.5) * Math.PI * 2;
      const phi = v * Math.PI;
      const sinP = Math.sin(phi);
      const px = sinP * Math.sin(lon) * r;
      const py = Math.cos(phi) * r;
      const pz = sinP * Math.cos(lon) * r;

      // Front-hemisphere visibility check (objects in high orbit stay visible past the limb!)
      const eye = this.getEyeVec();
      const dot = px * eye[0] + py * eye[1] + pz * eye[2];
      const minDot = allowLimb ? -0.35 * this.orbitDist : 0.28 * this.orbitDist;
      if (dot < minDot) return null;

      const cx = mvp[0] * px + mvp[4] * py + mvp[8] * pz + mvp[12];
      const cy = mvp[1] * px + mvp[5] * py + mvp[9] * pz + mvp[13];
      const cw = mvp[3] * px + mvp[7] * py + mvp[11] * pz + mvp[15];
      if (cw <= 0.001) return null;

      return {
        x: (cx / cw * 0.5 + 0.5) * cssW,
        y: (0.5 - cy / cw * 0.5) * cssH,
        facing: dot / this.orbitDist,
      };
    }

    _syncTextures(world, dt) {
      const gl = this.gl;
      const ter = world.terrain;

      // 1. Sync 1536x768 Planet Albedo Texture (2:1 downsample of 3072x1536 with incremental 32x32 patch uploads!)
      gl.bindTexture(gl.TEXTURE_2D, this.planetTex);
      if (ter.planetFullDirty) {
        ter.bakeAllPlanetRgba(world.civs);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GLOBE_W, GLOBE_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, ter.planetRgba);
        ter.planetFullDirty = false;
      } else {
        let dirtyCount = 0;
        let tbl = null;
        const gChunk = CHUNK_TILES / Math.round(MAP_W / GLOBE_W); // 32
        for (let ci = 0; ci < ter.dirtyGlobeChunks.length && dirtyCount < 14; ci++) {
          if (!ter.dirtyGlobeChunks[ci]) continue;
          if (!tbl) tbl = ter.buildCivRgbTable(world.civs);
          const cy = (ci / CHUNKS_X) | 0;
          const cx = ci - cy * CHUNKS_X;
          ter.bakePlanetChunkRgba(cx, cy, tbl);
          ter.dirtyGlobeChunks[ci] = 0;

          if (!this._patchBuf) this._patchBuf = new Uint8Array(gChunk * gChunk * 4);
          const gx0 = cx * gChunk, gy0 = cy * gChunk;
          for (let r = 0; r < gChunk; r++) {
            const srcOff = ((gy0 + r) * GLOBE_W + gx0) * 4;
            this._patchBuf.set(ter.planetRgba.subarray(srcOff, srcOff + gChunk * 4), r * gChunk * 4);
          }
          gl.texSubImage2D(gl.TEXTURE_2D, 0, gx0, gy0, gChunk, gChunk, gl.RGBA, gl.UNSIGNED_BYTE, this._patchBuf);
          dirtyCount++;
        }
      }

      // 2. Sync live Cloud & Hurricane Canvas (512x256)
      if (world.weather && world.weather.cloudCanvas && (world.weather.cloudDirty || !this._cloudsInit)) {
        gl.bindTexture(gl.TEXTURE_2D, this.cloudTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, world.weather.cloudCanvas);
        world.weather.cloudDirty = false;
        this._cloudsInit = true;
      }

      // 3. Repaint Night Lights Canvas (cities, Wonders, railways glow, red volcanoes!) ~2 Hz
      this._nightTimer -= dt;
      if (this._nightTimer <= 0 || !this._nightInit) {
        this._nightTimer = 0.45;
        this._nightInit = true;
        this._paintNightLights(world);
        gl.bindTexture(gl.TEXTURE_2D, this.nightTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.nightCanvas);
      }
    }

    _paintNightLights(world) {
      const ctx = this.nightCtx;
      const W = this.nightW, H = this.nightH;
      const sx = W / MAP_W, sy = H / MAP_H;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';

      // NASA Earth-at-Night style crisp pinpoint city light clusters (not huge blurry blobs!)
      for (let i = 0; i < world.cities.length; i++) {
        const c = world.cities[i];
        const civ = world.getCiv(c.civIdx);
        const era = civ ? civ.era : 1;
        const px = c.tx * sx, py = c.ty * sy;
        const rad = 2.2 + Math.min(3.0, (c.pop || 40) * 0.012 + era * 0.35);
        const grad = ctx.createRadialGradient(px, py, 0.2, px, py, rad);
        if (era >= 6) {
          grad.addColorStop(0, 'rgba(180, 245, 255, 0.95)');
          grad.addColorStop(0.5, 'rgba(90, 185, 255, 0.35)');
        } else {
          grad.addColorStop(0, 'rgba(255, 240, 175, 0.95)');
          grad.addColorStop(0.45, 'rgba(255, 178, 72, 0.32)');
        }
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();

        // Satellite suburb/road pinpoint sparkles around each metropolis!
        ctx.fillStyle = era >= 6 ? 'rgba(150, 235, 255, 0.78)' : 'rgba(255, 224, 130, 0.78)';
        for (let k = 0; k < 5; k++) {
          const ang = (c.id * 1.7 + k * 1.25);
          const dist = 1.6 + ((c.id + k * 3) % 3) * 1.1;
          ctx.fillRect(px + Math.cos(ang) * dist, py + Math.sin(ang) * dist, 1.1, 1.1);
        }
      }

      // Crisp Golden Wonder Beacons!
      if (world.wonders) {
        for (let i = 0; i < world.wonders.length; i++) {
          const w = world.wonders[i];
          const px = w.tx * sx, py = w.ty * sy;
          const rad = w.completed ? 4.4 : 3.0;
          const grad = ctx.createRadialGradient(px, py, 0.3, px, py, rad);
          grad.addColorStop(0, 'rgba(255, 252, 215, 1.0)');
          grad.addColorStop(0.4, 'rgba(255, 206, 78, 0.55)');
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Glowing Red Volcanoes on the Night Hemisphere!
      if (world.terrain && world.terrain.volcanoes) {
        for (let i = 0; i < world.terrain.volcanoes.length; i++) {
          const v = world.terrain.volcanoes[i];
          const px = v.tx * sx, py = v.ty * sy;
          const grad = ctx.createRadialGradient(px, py, 0.3, px, py, 3.8);
          grad.addColorStop(0, 'rgba(255, 125, 45, 1.0)');
          grad.addColorStop(0.5, 'rgba(220, 40, 18, 0.50)');
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath(); ctx.arc(px, py, 3.8, 0, Math.PI * 2); ctx.fill();
        }
      }

      ctx.globalCompositeOperation = 'source-over';
    }

    render(world, dt, overlayCtx, cssW, cssH) {
      if (this.autoSpin) {
        this.rotLon += dt * 0.055;
      }
      this.sunAngle += dt * 0.032; // Smooth planetary Day/Night terminator rotation!

      const aspect = Math.max(0.5, cssW / Math.max(1, cssH));
      const eye = this.getEyeVec();
      const proj = mat4Perspective(this.fovRad, aspect, 0.1, 20.0);
      const view = mat4LookAt(eye, [0, 0, 0], [0, 1, 0]);
      const mvp = mat4Mul(proj, view);
      this.lastMvp = mvp;

      const sunDir = [Math.cos(this.sunAngle) * 0.92, 0.34, Math.sin(this.sunAngle) * 0.92];
      const eyeLen = Math.hypot(eye[0], eye[1], eye[2]) || 1;
      const camDir = [eye[0] / eyeLen, eye[1] / eyeLen, eye[2] / eyeLen];

      if (this.ready && this.gl) {
        const gl = this.gl;
        this._syncTextures(world, dt);

        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.CULL_FACE);

        // 1. Draw Main Textured 3D Planet Sphere
        gl.useProgram(this.prgGlobe);
        gl.bindVertexArray(this.vao);
        gl.uniformMatrix4fv(this.uGlobe.mvp, false, mvp);
        gl.uniform3fv(this.uGlobe.sun, sunDir);
        gl.uniform3fv(this.uGlobe.cam, camDir);
        gl.uniform1f(this.uGlobe.time, world.time || 0);
        const sTemp = world.weather ? world.weather.getSeasonInfo().tempOffset : 0;
        gl.uniform1f(this.uGlobe.seasonTemp, sTemp);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.planetTex);
        gl.uniform1i(this.uGlobe.planet, 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.cloudTex);
        gl.uniform1i(this.uGlobe.clouds, 1);

        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, this.nightTex);
        gl.uniform1i(this.uGlobe.night, 2);

        gl.cullFace(gl.BACK);
        gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);

        // 2. Draw Soft Translucent Outer Blue Atmosphere Halo!
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.depthMask(false);
        gl.cullFace(gl.FRONT);
        gl.useProgram(this.prgAtmo);
        gl.uniformMatrix4fv(this.uAtmo.mvp, false, mvp);
        gl.uniform3fv(this.uAtmo.cam, camDir);
        gl.uniform3fv(this.uAtmo.sun, sunDir);
        gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.cullFace(gl.BACK);
        gl.bindVertexArray(null);
      }

      // 3. Draw Crisp Starfield Backdrop + Floating Empire / Wonder / Cyclone Badges on 2D Overlay Canvas!
      if (overlayCtx) {
        this._drawOverlay(overlayCtx, world, cssW, cssH, mvp);
      }
    }

    _drawOverlay(ctx, world, W, H, mvp) {
      ctx.clearRect(0, 0, W, H);

      // Deep space stars (behind the transparent WebGL canvas — note overlay sits ON TOP, so draw stars only outside sphere disc!)
      const spherePxR = (H * 0.5) / (Math.tan(this.fovRad * 0.5) * Math.sqrt(Math.max(0.2, this.orbitDist * this.orbitDist - 1.0)));
      const cx0 = W * 0.5, cy0 = H * 0.5;
      for (let i = 0; i < this.stars.length; i++) {
        const st = this.stars[i];
        const sx = st.x * W, sy = st.y * H;
        if (Math.hypot(sx - cx0, sy - cy0) < spherePxR * 1.04) continue;
        ctx.fillStyle = `rgba(220, 236, 255, ${st.a.toFixed(2)})`;
        ctx.fillRect(sx, sy, st.r, st.r);
      }

      // Floating Empire Capital Labels on the visible hemisphere of the 3D Globe (with Anti-Overlap!)
      const gPlaced = [];
      const resolveGlobeY = (cx, y0, w, h) => {
        let y = y0;
        for (let tries = 0; tries < 5; tries++) {
          let hit = false;
          for (let k = 0; k < gPlaced.length; k++) {
            const b = gPlaced[k];
            if (Math.abs(cx - b.cx) < (w + b.w) * 0.5 + 3 && Math.abs(y - b.y) < (h + b.h) * 0.5 + 2) {
              y -= (h + 4); hit = true; break;
            }
          }
          if (!hit) break;
        }
        gPlaced.push({ cx, y, w, h });
        return y;
      };

      const tr = CE.tr ? CE.tr : (s) => s;
      const isEn = CE.isEn && CE.isEn();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
      for (let i = 0; i < world.cities.length; i++) {
        const city = world.cities[i];
        if (!city.isCapital && this.orbitDist > 2.3) continue;
        const civ = world.getCiv(city.civIdx);
        if (!civ || !civ.alive) continue;
        const p = this.tileToScreen(city.tx, city.ty, W, H, mvp);
        if (!p) continue;

        const label = `${tr(city.name)} (${civ.pop})`;
        const tw = ctx.measureText(label).width + 12;
        const ly = resolveGlobeY(p.x, p.y - 10, tw, 16);
        ctx.fillStyle = 'rgba(10, 14, 24, 0.76)';
        ctx.fillRect(p.x - tw * 0.5, ly - 8, tw, 16);
        ctx.strokeStyle = civ.color;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(p.x - tw * 0.5, ly - 8, tw, 16);

        ctx.fillStyle = civ.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f3f6fc';
        ctx.fillText(label, p.x, ly);
      }

      // Active 5-Stage Wonders badges on the 3D Globe (Anti-Overlapped!)
      if (world.wonders) {
        ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
        for (let i = 0; i < world.wonders.length; i++) {
          const wn = world.wonders[i];
          const p = this.tileToScreen(wn.tx, wn.ty, W, H, mvp);
          if (!p) continue;
          const tag = `${wn.icon} ${tr(wn.name)} ${wn.stage}/5`;
          const tw = ctx.measureText(tag).width + 12;
          const ly = resolveGlobeY(p.x, p.y + 14.5, tw, 17);
          ctx.fillStyle = 'rgba(28, 22, 8, 0.85)';
          ctx.fillRect(p.x - tw * 0.5, ly - 8.5, tw, 17);
          ctx.strokeStyle = '#ffd654';
          ctx.strokeRect(p.x - tw * 0.5, ly - 8.5, tw, 17);
          ctx.fillStyle = '#ffe88a';
          ctx.fillText(tag, p.x, ly);
        }
      }

      // Alliance Links (Cyan) & War Lines (Crimson) + Joint Global Project Beacons on the 3D Globe!
      if (world.alliances && world.alliances.length) {
        ctx.lineWidth = 1.6;
        for (const al of world.alliances) {
          ctx.strokeStyle = al.color || 'rgba(107, 232, 255, 0.72)';
          for (let a = 0; a < al.members.length - 1; a++) {
            const cA = world.cities.find((c) => c.civIdx === al.members[a]);
            const cB = world.cities.find((c) => c.civIdx === al.members[a + 1]);
            if (!cA || !cB) continue;
            const pA = this.tileToScreen(cA.tx, cA.ty, W, H, mvp);
            const pB = this.tileToScreen(cB.tx, cB.ty, W, H, mvp);
            if (!pA || !pB) continue;
            ctx.beginPath(); ctx.moveTo(pA.x, pA.y); ctx.lineTo(pB.x, pB.y); ctx.stroke();
          }
        }
      }
      if (world.globalProjects && world.globalProjects.length) {
        ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
        for (const gp of world.globalProjects) {
          const p = this.tileToScreen(gp.tx, gp.ty, W, H, mvp);
          if (!p) continue;
          const tag = `${gp.icon} ${tr(gp.name)} (${gp.completed ? (isEn ? 'DONE' : 'ГОТОВО') : `${Math.round(gp.progress)}%`})`;
          const tw = ctx.measureText(tag).width + 12;
          ctx.fillStyle = 'rgba(10, 24, 38, 0.88)';
          ctx.fillRect(p.x - tw * 0.5, p.y - 36, tw, 17);
          ctx.strokeStyle = gp.color || '#7ce8ff';
          ctx.strokeRect(p.x - tw * 0.5, p.y - 36, tw, 17);
          ctx.fillStyle = '#e8f8ff';
          ctx.fillText(tag, p.x, p.y - 27.5);
        }
      }

      // Spinning Hurricane Category Badges on the 3D Globe!
      if (world.weather && world.weather.cyclones) {
        ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
        for (let i = 0; i < world.weather.cyclones.length; i++) {
          const cyc = world.weather.cyclones[i];
          const p = this.tileToScreen(cyc.x, cyc.y, W, H, mvp);
          if (!p) continue;
          ctx.fillStyle = 'rgba(14, 34, 58, 0.78)';
          ctx.fillRect(p.x - 36, p.y - 8, 72, 16);
          ctx.strokeStyle = cyc.category >= 4 ? '#ff7043' : '#7ce8ff';
          ctx.strokeRect(p.x - 36, p.y - 8, 72, 16);
          ctx.fillStyle = '#e8f6ff';
          ctx.fillText(`🌀 ${isEn ? 'Cat.' : 'Кат.'}${cyc.category}`, p.x, p.y);
        }
      }

      // ---- 3D INTERCONTINENTAL BALLISTIC MISSILE ARCS OVER THE GLOBE! ----
      if (world.missiles && world.missiles.length) {
        for (let i = 0; i < world.missiles.length; i++) {
          const m = world.missiles[i];
          const steps = 26;
          const dx = CE.wrapDX(m.fromTx, m.toTx);
          const dy = m.toTy - m.fromTy;
          const curT = clamp(m.progress, 0, 1);

          // Draw full predicted dashed ballistic arc (dim red)
          ctx.save();
          ctx.beginPath();
          let started = false;
          for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const px = wrapX(m.fromTx + dx * t);
            const py = m.fromTy + dy * t;
            const alt = 1.015 + Math.sin(t * Math.PI) * (m.maxAlt || 0.32);
            const pt = this.tileToScreen(px, py, W, H, mvp, alt, true);
            if (pt) {
              if (!started) { ctx.moveTo(pt.x, pt.y); started = true; }
              else ctx.lineTo(pt.x, pt.y);
            } else {
              started = false;
            }
          }
          ctx.strokeStyle = 'rgba(255, 110, 74, 0.35)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 4]);
          ctx.stroke();
          ctx.setLineDash([]);

          // Draw bright burning exhaust contrail behind the warhead!
          ctx.beginPath();
          started = false;
          const trailStart = Math.max(0, curT - 0.35);
          for (let s = 0; s <= 16; s++) {
            const t = trailStart + (curT - trailStart) * (s / 16);
            const px = wrapX(m.fromTx + dx * t);
            const py = m.fromTy + dy * t;
            const alt = 1.015 + Math.sin(t * Math.PI) * (m.maxAlt || 0.32);
            const pt = this.tileToScreen(px, py, W, H, mvp, alt, true);
            if (pt) {
              if (!started) { ctx.moveTo(pt.x, pt.y); started = true; }
              else ctx.lineTo(pt.x, pt.y);
            } else {
              started = false;
            }
          }
          ctx.strokeStyle = '#ff6b42';
          ctx.lineWidth = 2.8;
          ctx.shadowColor = '#ff5238';
          ctx.shadowBlur = 10;
          ctx.stroke();

          // Glowing Warhead Flare at current 3D altitude
          const headAlt = 1.015 + Math.sin(curT * Math.PI) * (m.maxAlt || 0.32);
          const head = this.tileToScreen(m.x, m.y, W, H, mvp, headAlt, true);
          if (head) {
            ctx.fillStyle = '#fff5b8';
            ctx.beginPath();
            ctx.arc(head.x, head.y, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ff4f42';
            ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
            ctx.fillText('🚀 ICBM', head.x, head.y - 12);
          }

          // Pulsing target reticle on impact zone
          const tgt = this.tileToScreen(m.toTx, m.toTy, W, H, mvp, 1.018, false);
          if (tgt) {
            const rad = 6 + (Math.sin(world.time * 10) * 0.5 + 0.5) * 6;
            ctx.strokeStyle = '#ff5247';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(tgt.x, tgt.y, rad, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // ---- 3D ORBITING SPACE BASES & LASER ABM INTERCEPTION BEAMS! ----
      if (world.spaceBases && world.spaceBases.length) {
        for (let i = 0; i < world.spaceBases.length; i++) {
          const b = world.spaceBases[i];
          // Draw faint cyan orbital ring track
          ctx.save();
          ctx.beginPath();
          let started = false;
          for (let s = 0; s <= 36; s++) {
            const frac = s / 36;
            const ox = wrapX((b.u + frac) * MAP_W);
            const oy = clamp((0.5 - Math.sin(b.phase + frac * Math.PI * 2) * b.inc * 0.42) * MAP_H, 60, MAP_H - 60);
            const pt = this.tileToScreen(ox, oy, W, H, mvp, b.alt, true);
            if (pt) {
              if (!started) { ctx.moveTo(pt.x, pt.y); started = true; }
              else ctx.lineTo(pt.x, pt.y);
            } else {
              started = false;
            }
          }
          ctx.strokeStyle = 'rgba(107, 232, 255, 0.22)';
          ctx.lineWidth = 1.0;
          ctx.stroke();

          // Draw Space Station hull + solar wings
          const sp = this.tileToScreen(b.x, b.y, W, H, mvp, b.alt, true);
          if (sp) {
            ctx.shadowColor = '#6be8ff';
            ctx.shadowBlur = 10;
            // Solar wings
            ctx.fillStyle = '#38a8ff';
            ctx.fillRect(sp.x - 13, sp.y - 2.5, 9, 5);
            ctx.fillRect(sp.x + 4, sp.y - 2.5, 9, 5);
            // Central habitat ring
            ctx.fillStyle = '#e8f6ff';
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = b.color || '#7ce8ff';
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
            ctx.fillStyle = '#bff4ff';
            ctx.fillText(`🛰 ${tr(b.name)}`, sp.x, sp.y - 12);
          }
          ctx.restore();
        }
      }

      // Orbital ABM Laser Interception Beams!
      if (world.laserIntercepts && world.laserIntercepts.length) {
        for (let i = 0; i < world.laserIntercepts.length; i++) {
          const lz = world.laserIntercepts[i];
          const pA = this.tileToScreen(lz.fromTx, lz.fromTy, W, H, mvp, lz.fromAlt || 1.2, true);
          const pB = this.tileToScreen(lz.toTx, lz.toTy, W, H, mvp, lz.toAlt || 1.2, true);
          if (pA && pB) {
            const alpha = Math.max(0, 1 - lz.age / lz.life);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = '#5ee8ff';
            ctx.lineWidth = 3.0;
            ctx.shadowColor = '#5ee8ff';
            ctx.shadowBlur = 14;
            ctx.beginPath(); ctx.moveTo(pA.x, pA.y); ctx.lineTo(pB.x, pB.y); ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(pB.x, pB.y, 8 * alpha, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }
        }
      }

      // Expanding Shockwaves on the 3D Globe (ICBM & Meteor impacts!)
      if (world.fx && world.fx.length) {
        for (let i = 0; i < world.fx.length; i++) {
          const f = world.fx[i];
          if (f.kind !== 'shock') continue;
          const p = this.tileToScreen(f.x, f.y, W, H, mvp, 1.02, false);
          if (!p) continue;
          const frac = f.age / Math.max(0.01, f.life);
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - frac);
          ctx.strokeStyle = f.color || '#ff6b42';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4 + frac * 30, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  CE.GlobeRenderer = GlobeRenderer;
})(window);
