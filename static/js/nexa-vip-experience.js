/* ==========================================================================
   NEXA DIGITAL — 3D GLOBAL ORBIT INTRO + VIP PRIVATE LOUNGE ENGINE
   Zero external CDN dependency, 60 FPS Canvas 3D Globe + Virtual Hospitality
   ========================================================================== */
(function () {
  'use strict';

  const REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WA_PHONE = '905324514008';

  /* ========================================================================
     1. 3D GLOBAL ORBIT INTRO v3 — REAL THREE.JS WEBGL + NASA BLACK MARBLE
     2048x1024 Night Earth Texture + GLSL Fresnel Atmosphere Shader +
     1600 3D Stars + 3D Geodesic Tube Arcs + Animated Gold Comets + Ankara Lock
     ======================================================================== */
  function loadThreeOnce() {
    if (window.THREE) return Promise.resolve(window.THREE);
    return new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-nxa-three="1"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(window.THREE));
        existing.addEventListener('error', reject);
        return;
      }
      const s = document.createElement('script');
      s.src = 'https://unpkg.com/three@0.128.0/build/three.min.js';
      s.async = true;
      s.setAttribute('data-nxa-three', '1');
      s.onload = () => resolve(window.THREE);
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function play3DGlobeIntro(forceReplay) {
    const params = new URLSearchParams(window.location.search);
    const hasVipInvite = !!(params.get('vip') || params.get('proje'));
    const forceByUrl = params.get('intro') === '1';

    if (!forceReplay && !forceByUrl) {
      if (REDUCED_MOTION) return Promise.resolve();
      if (hasVipInvite) return Promise.resolve();
      try {
        if (sessionStorage.getItem('nxa_globe_intro_seen') === '1') return Promise.resolve();
        sessionStorage.setItem('nxa_globe_intro_seen', '1');
      } catch (_) {}
    }

    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'nxa-globe-overlay';
      overlay.id = 'nxaGlobeIntroOverlay';
      overlay.innerHTML = `
        <div class="nxa-globe-canvas" id="nxaGlobeWebGLHost"></div>
        <div id="nxaAnkaraTag" style="position:fixed;z-index:3;pointer-events:none;opacity:0;transform:translate(14px,-50%);display:inline-flex;align-items:center;gap:7px;padding:5px 11px;border-radius:999px;background:rgba(7,12,24,0.82);border:1px solid rgba(243,215,153,0.75);color:#f3d799;font-size:11px;font-weight:800;letter-spacing:0.12em;backdrop-filter:blur(8px);box-shadow:0 6px 20px rgba(0,0,0,0.65);transition:opacity 0.35s ease;">
          <span style="width:7px;height:7px;border-radius:50%;background:#f3d799;box-shadow:0 0 10px #f3d799;"></span> ANKARA · CB VIP
        </div>
        <div class="nxa-globe-topbrand"><span class="pulse-dot"></span> COLDWELL BANKER VIP · ANKARA</div>
        <div class="nxa-globe-coords" id="nxaGlobeCoords">LAT 41.20°N · LNG 12.40°E</div>
        <div class="nxa-globe-hud">
          <div class="nxa-globe-eyebrow"><span class="dot"></span> GLOBAL AĞDAN ANKARA PRESTİJ KORİDORUNA</div>
          <h2 class="nxa-globe-title">Ankara Gayrimenkul Mühendisliği</h2>
          <p class="nxa-globe-sub">Yiğit Narin · Coldwell Banker CB VIP Ekosistemi</p>
          <div class="nxa-globe-progress-wrap">
            <div class="nxa-globe-phase" id="nxaGlobePhase">01 · GLOBAL COLDWELL BANKER AĞI SENKRONİZE EDİLİYOR</div>
            <div class="nxa-globe-bar-track"><div class="nxa-globe-bar-fill" id="nxaGlobeBar"></div></div>
          </div>
        </div>
        <button type="button" class="nxa-globe-skip" id="nxaGlobeSkipBtn">Geç →</button>
      `;
      document.body.appendChild(overlay);

      const host = overlay.querySelector('#nxaGlobeWebGLHost');
      const ankaraTag = overlay.querySelector('#nxaAnkaraTag');
      const coordsEl = overlay.querySelector('#nxaGlobeCoords');
      const phaseEl = overlay.querySelector('#nxaGlobePhase');
      const barEl = overlay.querySelector('#nxaGlobeBar');

      let rafId = 0;
      let finished = false;
      let renderer = null;
      let mouseX = 0, mouseY = 0;

      const onMouseMove = (e) => {
        mouseX = ((e.clientX / window.innerWidth) - 0.5) * 0.16;
        mouseY = ((e.clientY / window.innerHeight) - 0.5) * 0.10;
      };
      window.addEventListener('mousemove', onMouseMove, { passive: true });

      function finish() {
        if (finished) return;
        finished = true;
        cancelAnimationFrame(rafId);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('keydown', onEsc);
        overlay.classList.add('is-leaving');
        setTimeout(() => {
          try { if (renderer) renderer.dispose(); } catch (_) {}
          try { overlay.remove(); } catch (_) {}
          resolve();
        }, 800);
      }

      overlay.querySelector('#nxaGlobeSkipBtn').addEventListener('click', finish);
      const onEsc = (e) => { if (e.key === 'Escape') finish(); };
      window.addEventListener('keydown', onEsc);

      loadThreeOnce().then((THREE) => {
        if (finished || !THREE) { finish(); return; }

        const w = window.innerWidth;
        const h = window.innerHeight;
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
        camera.position.set(0, 0.25, 3.25);

        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.22;
        host.appendChild(renderer.domElement);

        // Helper: lat/lng -> Three.js SphereGeometry UV-aligned 3D Vector3
        function latLngToV3(lat, lng, radius) {
          const phi = (90 - lat) * (Math.PI / 180);
          const theta = (lng + 180) * (Math.PI / 180);
          const x = -radius * Math.sin(phi) * Math.cos(theta);
          const z = radius * Math.sin(phi) * Math.sin(theta);
          const y = radius * Math.cos(phi);
          return new THREE.Vector3(x, y, z);
        }

        // Lighting
        scene.add(new THREE.AmbientLight(0xdbeafe, 1.35));
        const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.45);
        sunLight.position.set(4, 2.5, 4);
        scene.add(sunLight);
        const rimLight = new THREE.DirectionalLight(0x3b82f6, 0.9);
        rimLight.position.set(-4, -1.5, -3);
        scene.add(rimLight);

        // 1. Deep Space Milky Way Dust Backdrop + 4500 Multi-Depth 3D Stars (Cycle 5)
        const starCount = 4500;
        const starPos = new Float32Array(starCount * 3);
        const starCol = new Float32Array(starCount * 3);
        for (let i = 0; i < starCount; i++) {
          const isMilkyWay = i < 1600;
          const r = isMilkyWay ? (18 + Math.random() * 26) : (12 + Math.random() * 38);
          const th = Math.random() * Math.PI * 2;
          // Concentrate Milky Way stars along an inclined galactic band
          const ph = isMilkyWay
            ? (Math.PI / 2 + (Math.random() - 0.5) * 0.42 + Math.sin(th) * 0.35)
            : Math.acos(2 * Math.random() - 1);
          starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
          starPos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
          starPos[i * 3 + 2] = r * Math.cos(ph);
          const pick = Math.random();
          if (pick < 0.20) {
            starCol[i * 3] = 1.0; starCol[i * 3 + 1] = 0.86; starCol[i * 3 + 2] = 0.62;
          } else if (pick < 0.48) {
            starCol[i * 3] = 0.70; starCol[i * 3 + 1] = 0.84; starCol[i * 3 + 2] = 1.0;
          } else {
            starCol[i * 3] = 0.94; starCol[i * 3 + 1] = 0.96; starCol[i * 3 + 2] = 1.0;
          }
        }
        const starGeo = new THREE.BufferGeometry();
        starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
        starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
        const stars = new THREE.Points(
          starGeo,
          new THREE.PointsMaterial({ size: 0.052, vertexColors: true, transparent: true, opacity: 0.9 })
        );
        scene.add(stars);

        // Soft Radial Optical Glow Sprite Texture + Anamorphic Horizontal Streak Texture (Cycle 4)
        function makeGlowTexture(innerHex, midHex, outerRgba) {
          const c = document.createElement('canvas');
          c.width = 128; c.height = 128;
          const g = c.getContext('2d');
          const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
          grad.addColorStop(0, innerHex);
          grad.addColorStop(0.20, midHex);
          grad.addColorStop(0.55, outerRgba);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = grad;
          g.fillRect(0, 0, 128, 128);
          return new THREE.CanvasTexture(c);
        }

        function makeAnamorphicStreakTexture() {
          const c = document.createElement('canvas');
          c.width = 512; c.height = 64;
          const g = c.getContext('2d');
          const grad = g.createLinearGradient(0, 32, 512, 32);
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(0.28, 'rgba(96,165,250,0.16)');
          grad.addColorStop(0.45, 'rgba(243,215,153,0.58)');
          grad.addColorStop(0.5, 'rgba(255,255,255,0.95)');
          grad.addColorStop(0.55, 'rgba(243,215,153,0.58)');
          grad.addColorStop(0.72, 'rgba(96,165,250,0.16)');
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = grad;
          g.fillRect(0, 26, 512, 12);
          const vGrad = g.createRadialGradient(256, 32, 2, 256, 32, 240);
          vGrad.addColorStop(0, 'rgba(255,248,225,0.65)');
          vGrad.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = vGrad;
          g.fillRect(0, 0, 512, 64);
          return new THREE.CanvasTexture(c);
        }

        // Distant Sun Corona + Cinema Anamorphic Lens Flare + Optical Ghost (Cycle 4)
        const sunDirWorld = new THREE.Vector3(-1.32, 0.56, 0.42).normalize();
        const sunPos3D = sunDirWorld.clone().multiplyScalar(6.2);
        const sunSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: makeGlowTexture('#ffffff', '#ffe8b8', 'rgba(212,175,106,0.20)'),
            blending: THREE.AdditiveBlending,
            transparent: true,
            depthWrite: false,
            opacity: 0.92,
          })
        );
        sunSprite.position.copy(sunPos3D);
        sunSprite.scale.set(4.6, 4.6, 1);
        scene.add(sunSprite);

        const anamorphicStreak = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: makeAnamorphicStreakTexture(),
            blending: THREE.AdditiveBlending,
            transparent: true,
            depthWrite: false,
            opacity: 0.72,
          })
        );
        anamorphicStreak.position.copy(sunPos3D);
        anamorphicStreak.scale.set(9.5, 0.72, 1);
        scene.add(anamorphicStreak);

        const lensGhost = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: makeGlowTexture('rgba(147,197,253,0.45)', 'rgba(212,175,106,0.18)', 'rgba(0,0,0,0)'),
            blending: THREE.AdditiveBlending,
            transparent: true,
            depthWrite: false,
            opacity: 0.42,
          })
        );
        lensGhost.position.copy(sunPos3D.clone().multiplyScalar(-0.35));
        lensGhost.scale.set(1.4, 1.4, 1);
        scene.add(lensGhost);

        // Globe Group (Earth + Clouds + Dual Atmosphere + Arcs + Satellites + Ankara Lock)
        const globeGroup = new THREE.Group();
        globeGroup.position.y = 0.13;
        scene.add(globeGroup);

        // 2. Cycles 1, 2, 3: Custom GLSL Terrain Relief Bump + Cloud Shadow Projection +
        //    Day/Night Terminator + Ocean Fresnel Specular + Twinkling Night Cities
        const texLoader = new THREE.TextureLoader();
        const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        const dayTex = texLoader.load('/static/img/nexa_earth_day.jpg');
        const nightTex = texLoader.load('/static/img/nexa_earth_night.jpg');
        const cloudTex = texLoader.load('/static/img/nexa_earth_clouds.jpg');
        [dayTex, nightTex, cloudTex].forEach((tx) => { tx.anisotropy = aniso; });

        const earthMat = new THREE.ShaderMaterial({
          uniforms: {
            uDayTex: { value: dayTex },
            uNightTex: { value: nightTex },
            uCloudTex: { value: cloudTex },
            uSunDir: { value: sunDirWorld.clone() },
            uCloudOffset: { value: 0.0 },
            uTime: { value: 0.0 },
          },
          vertexShader: `
            varying vec2 vUv;
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vWorldNormal = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: `
            uniform sampler2D uDayTex;
            uniform sampler2D uNightTex;
            uniform sampler2D uCloudTex;
            uniform vec3 uSunDir;
            uniform float uCloudOffset;
            uniform float uTime;
            varying vec2 vUv;
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;

            float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

            void main() {
              vec3 N = normalize(vWorldNormal);
              vec3 L = normalize(uSunDir);
              vec3 V = normalize(cameraPosition - vWorldPos);

              vec3 dayCol = texture2D(uDayTex, vUv).rgb;
              vec3 nightCol = texture2D(uNightTex, vUv).rgb;

              // Cycle 1: Procedural Micro-Relief Bump from Day Terrain Luminance Gradient
              float eps = 0.0014;
              float hC = luma(dayCol);
              float hX = luma(texture2D(uDayTex, vUv + vec2(eps, 0.0)).rgb);
              float hY = luma(texture2D(uDayTex, vUv + vec2(0.0, eps)).rgb);
              float isOcean = smoothstep(0.02, 0.15, dayCol.b - max(dayCol.r, dayCol.g));
              float reliefMask = 1.0 - isOcean;
              float reliefDelta = ((hX - hC) * 2.8 + (hY - hC) * 1.8) * reliefMask;

              float ndotl = dot(N, L) + reliefDelta * 0.22;
              float dayFactor = smoothstep(-0.17, 0.23, ndotl);
              float twilight = exp(-pow((ndotl + 0.02) * 5.4, 2.0));

              // Cycle 2: Real-Time Cloud Shadow Projected onto Earth Surface
              vec2 shadowUv = vec2(fract(vUv.x + uCloudOffset + 0.0045), clamp(vUv.y - 0.0025, 0.0, 1.0));
              float cShadow = smoothstep(0.18, 0.85, texture2D(uCloudTex, shadowUv).r);
              float shadowMul = 1.0 - cShadow * 0.34 * dayFactor;

              // Physical Ocean Fresnel Specular Highlight
              vec3 H = normalize(L + V);
              float spec = pow(max(dot(N, H), 0.0), 54.0) * isOcean * max(ndotl, 0.0);

              vec3 litDay = (dayCol * (0.24 + 0.96 * max(ndotl, 0.0)) * shadowMul)
                          + vec3(1.0, 0.92, 0.78) * spec * 0.65;

              // Cycle 3: Subtle Breathing Twinkle on Golden Night City Lights
              float twinkle = 0.93 + 0.09 * sin(uTime * 3.2 + vUv.x * 160.0 + vUv.y * 90.0);
              vec3 litNight = nightCol * 1.56 * twinkle;

              vec3 color = mix(litNight, litDay, dayFactor);
              // Rich Sunset Rayleigh Scattering Band along Terminator (amber + subtle magenta)
              color += vec3(0.92, 0.42, 0.14) * twilight * 0.30;
              color += vec3(0.32, 0.14, 0.38) * exp(-pow((ndotl + 0.09) * 6.5, 2.0)) * 0.16;

              // Surface Atmospheric Horizon Scattering
              float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
              vec3 rimTint = mix(vec3(0.16, 0.56, 1.0), vec3(0.96, 0.78, 0.46), clamp(dayFactor * 0.42 + twilight, 0.0, 1.0));
              color += rimTint * fresnel * 0.72;

              gl_FragColor = vec4(color, 1.0);
            }
          `,
        });
        const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 96), earthMat);
        globeGroup.add(earthMesh);

        // 3. Independent Rotating 3D Cloud Layer (1.013 radius, lit by the sun + twilight tint)
        const cloudMat = new THREE.ShaderMaterial({
          uniforms: {
            uCloudTex: { value: cloudTex },
            uSunDir: { value: sunDirWorld.clone() },
          },
          vertexShader: `
            varying vec2 vUv;
            varying vec3 vWorldNormal;
            void main() {
              vUv = uv;
              vWorldNormal = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform sampler2D uCloudTex;
            uniform vec3 uSunDir;
            varying vec2 vUv;
            varying vec3 vWorldNormal;
            void main() {
              float c = texture2D(uCloudTex, vUv).r;
              float ndotl = dot(normalize(vWorldNormal), normalize(uSunDir));
              float light = 0.14 + 0.92 * smoothstep(-0.20, 0.32, ndotl);
              float sunset = exp(-pow((ndotl + 0.03) * 5.0, 2.0));
              vec3 cloudTint = mix(vec3(0.94, 0.97, 1.0), vec3(1.0, 0.76, 0.52), sunset * 0.55);
              float alpha = smoothstep(0.12, 0.85, c) * 0.50;
              gl_FragColor = vec4(cloudTint * light, alpha);
            }
          `,
          transparent: true,
          depthWrite: false,
        });
        const cloudMesh = new THREE.Mesh(new THREE.SphereGeometry(1.013, 72, 72), cloudMat);
        globeGroup.add(cloudMesh);

        // 4. Cycle 6: Dual-Layer Physical Atmosphere (Crisp Inner Limb + Wide Outer Rayleigh Corona)
        const innerLimb = new THREE.Mesh(
          new THREE.SphereGeometry(1.038, 72, 72),
          new THREE.ShaderMaterial({
            uniforms: { uSunDir: { value: sunDirWorld.clone() } },
            vertexShader: `
              varying vec3 vNormal;
              varying vec3 vWorldNormal;
              void main() {
                vNormal = normalize(normalMatrix * normal);
                vWorldNormal = normalize(mat3(modelMatrix) * normal);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }
            `,
            fragmentShader: `
              uniform vec3 uSunDir;
              varying vec3 vNormal;
              varying vec3 vWorldNormal;
              void main() {
                float rim = pow(0.74 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 4.2);
                float sunSide = smoothstep(-0.25, 0.70, dot(normalize(vWorldNormal), normalize(uSunDir)));
                vec3 col = mix(vec3(0.24, 0.68, 1.0), vec3(0.98, 0.85, 0.58), sunSide * 0.28);
                gl_FragColor = vec4(col, 1.0) * rim * (0.65 + 0.85 * sunSide);
              }
            `,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide,
            transparent: true,
            depthWrite: false,
          })
        );
        globeGroup.add(innerLimb);

        const outerAtmos = new THREE.Mesh(
          new THREE.SphereGeometry(1.145, 72, 72),
          new THREE.ShaderMaterial({
            uniforms: { uSunDir: { value: sunDirWorld.clone() } },
            vertexShader: `
              varying vec3 vNormal;
              varying vec3 vWorldNormal;
              void main() {
                vNormal = normalize(normalMatrix * normal);
                vWorldNormal = normalize(mat3(modelMatrix) * normal);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }
            `,
            fragmentShader: `
              uniform vec3 uSunDir;
              varying vec3 vNormal;
              varying vec3 vWorldNormal;
              void main() {
                float rim = pow(0.62 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.2);
                float sunSide = smoothstep(-0.35, 0.65, dot(normalize(vWorldNormal), normalize(uSunDir)));
                vec3 col = mix(vec3(0.14, 0.44, 0.96), vec3(0.92, 0.74, 0.42), sunSide * 0.42);
                gl_FragColor = vec4(col, 1.0) * rim * (0.55 + 0.65 * sunSide);
              }
            `,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide,
            transparent: true,
            depthWrite: false,
          })
        );
        globeGroup.add(outerAtmos);

        // 5. Cycle 7: Ultra-Fine Orbital Gyro Ring + 2 Orbiting Telemetry Satellites
        const ring1 = new THREE.Mesh(
          new THREE.TorusGeometry(1.23, 0.0013, 12, 180),
          new THREE.MeshBasicMaterial({ color: 0xd4af6a, transparent: true, opacity: 0.22 })
        );
        ring1.rotation.x = Math.PI * 0.43;
        ring1.rotation.y = 0.22;
        globeGroup.add(ring1);

        const cometGlowTex = makeGlowTexture('#ffffff', '#f3d799', 'rgba(212,175,106,0.28)');
        const satSprites = [0, Math.PI].map((ang) => {
          const sp = new THREE.Sprite(
            new THREE.SpriteMaterial({ map: cometGlowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })
          );
          sp.scale.set(0.065, 0.065, 1);
          ring1.add(sp);
          return { sprite: sp, baseAngle: ang };
        });

        // 6. Cycle 7 & 8: Hairline 3D Geodesic Fiber Arcs + 5-Segment Glowing Comet Trails + Hub Labels
        const ANKARA = { lat: 39.92, lng: 32.85 };
        const ankPos = latLngToV3(ANKARA.lat, ANKARA.lng, 1.006);
        const HUBS = [
          { name: 'NEW YORK', lat: 40.71, lng: -74.0 },
          { name: 'LONDON', lat: 51.51, lng: -0.12 },
          { name: 'ZURICH', lat: 47.37, lng: 8.54 },
          { name: 'DUBAI', lat: 25.20, lng: 55.27 },
          { name: 'ISTANBUL', lat: 41.01, lng: 28.97 },
          { name: 'MOSCOW', lat: 55.75, lng: 37.62 },
        ];

        const comets = [];
        const hubLabelItems = [];
        HUBS.forEach((hub, idx) => {
          const start = latLngToV3(hub.lat, hub.lng, 1.006);
          const mid = start.clone().add(ankPos).multiplyScalar(0.5);
          const dist = start.distanceTo(ankPos);
          mid.normalize().multiplyScalar(1.0 + Math.min(0.38, 0.12 + dist * 0.24));

          const curve = new THREE.QuadraticBezierCurve3(start, mid, ankPos);
          const tube = new THREE.Mesh(
            new THREE.TubeGeometry(curve, 56, 0.0014, 8, false),
            new THREE.MeshBasicMaterial({ color: 0xf3d799, transparent: true, opacity: 0.44 })
          );
          globeGroup.add(tube);

          // Hub glowing surface node
          const hubNode = new THREE.Sprite(
            new THREE.SpriteMaterial({ map: cometGlowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.85 })
          );
          hubNode.position.copy(start.clone().normalize().multiplyScalar(1.012));
          hubNode.scale.set(0.055, 0.055, 1);
          globeGroup.add(hubNode);

          // Floating 2D screen-projected city label
          const lbl = document.createElement('div');
          lbl.className = 'nxa-globe-hub-label';
          lbl.textContent = hub.name;
          lbl.style.opacity = '0';
          overlay.appendChild(lbl);
          hubLabelItems.push({ pos: start, el: lbl });

          // Cycle 8: 5-segment tapering optical bokeh comet tail along each arc
          const tail = [];
          for (let seg = 0; seg < 5; seg++) {
            const sp = new THREE.Sprite(
              new THREE.SpriteMaterial({
                map: cometGlowTex,
                blending: THREE.AdditiveBlending,
                transparent: true,
                depthWrite: false,
                opacity: Math.max(0.15, 0.95 - seg * 0.19),
              })
            );
            const sc = 0.088 * (1 - seg * 0.16);
            sp.scale.set(sc, sc, 1);
            globeGroup.add(sp);
            tail.push({ sprite: sp, lag: seg * 0.022 });
          }
          comets.push({ curve, tail, phase: idx * 0.17 });
        });

        // 7. Cycle 9: Ankara Precision Optical Beacon + Dual Radar Rings
        const ankDir = ankPos.clone().normalize();
        const ankBeacon = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: cometGlowTex,
            blending: THREE.AdditiveBlending,
            transparent: true,
            depthWrite: false,
          })
        );
        ankBeacon.position.copy(ankDir.clone().multiplyScalar(1.018));
        ankBeacon.scale.set(0.18, 0.18, 1);
        globeGroup.add(ankBeacon);

        const pulseRings = [];
        for (let r = 0; r < 2; r++) {
          const pr = new THREE.Mesh(
            new THREE.RingGeometry(0.013, 0.018, 48),
            new THREE.MeshBasicMaterial({ color: 0xf3d799, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
          );
          pr.position.copy(ankDir.clone().multiplyScalar(1.016));
          pr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), ankDir);
          globeGroup.add(pr);
          pulseRings.push({ mesh: pr, offset: r * 0.5 });
        }

        const targetRotY = -Math.atan2(ankPos.x, ankPos.z);
        const targetRotX = Math.asin(ankPos.y / ankPos.length()) * 0.80;

        const onResize = () => {
          if (!renderer) return;
          camera.aspect = window.innerWidth / window.innerHeight;
          camera.updateProjectionMatrix();
          renderer.setSize(window.innerWidth, window.innerHeight);
        };
        window.addEventListener('resize', onResize);

        const startTs = performance.now();
        const DURATION = 5400;

        function animate(now) {
          if (finished) return;
          const elapsedSec = (now - startTs) / 1000;
          const t = Math.min(1, (now - startTs) / DURATION);
          const ease = 1 - Math.pow(1 - t, 3.8);
          const dive = t > 0.66 ? Math.pow((t - 0.66) / 0.34, 2.2) : 0;

          // Update GLSL uniforms (twinkle + cloud shadow drift)
          earthMat.uniforms.uTime.value = elapsedSec;
          earthMat.uniforms.uCloudOffset.value = -(elapsedSec * 0.0085);

          // Smooth orbital rotation into Turkey/Ankara + subtle mouse parallax
          globeGroup.rotation.y = targetRotY - (1 - ease) * 2.15 + mouseX;
          globeGroup.rotation.x = targetRotX * ease + 0.12 * (1 - ease) + mouseY;

          // Independent slow atmospheric cloud drift & orbiting satellites
          cloudMesh.rotation.y += 0.00055;
          ring1.rotation.z += 0.0016;
          stars.rotation.y += 0.00025;

          satSprites.forEach((s) => {
            const a = s.baseAngle + elapsedSec * 0.42;
            s.sprite.position.set(Math.cos(a) * 1.23, Math.sin(a) * 1.23, 0);
          });

          // Cycle 9: 3-Stage Cinema Orbital Descent Camera + subtle roll
          camera.position.z = 3.22 - ease * 0.56 - dive * 1.18;
          camera.position.y = 0.25 * (1 - dive * 0.48);
          camera.position.x = Math.sin(t * Math.PI) * 0.14;
          camera.lookAt(0, 0.10, 0);

          // Update 5-segment comet tails along 3D geodesic arcs
          comets.forEach((c) => {
            const headT = ((now / 1600) + c.phase) % 1;
            c.tail.forEach((seg) => {
              const st = headT - seg.lag;
              if (st >= 0 && st <= 1) {
                seg.sprite.visible = true;
                seg.sprite.position.copy(c.curve.getPoint(st));
              } else {
                seg.sprite.visible = false;
              }
            });
          });

          // Pulse Ankara 3D radar rings
          pulseRings.forEach((pr) => {
            const p = ((now / 1500) + pr.offset) % 1;
            const sc = 1 + p * 3.8;
            pr.mesh.scale.set(sc, sc, 1);
            pr.mesh.material.opacity = 0.85 * (1 - p);
          });

          // Update screen-projected city labels (only when facing camera)
          globeGroup.updateMatrixWorld(true);
          const camDir = camera.position.clone().normalize();
          hubLabelItems.forEach((item) => {
            const worldP = item.pos.clone().applyMatrix4(globeGroup.matrixWorld);
            const facing = worldP.clone().normalize().dot(camDir);
            if (facing > 0.35 && t < 0.84) {
              const proj = worldP.clone().project(camera);
              item.el.style.left = `${(proj.x * 0.5 + 0.5) * window.innerWidth}px`;
              item.el.style.top = `${(-proj.y * 0.5 + 0.5) * window.innerHeight}px`;
              item.el.style.opacity = String(Math.min(0.88, (facing - 0.35) * 2.2));
            } else {
              item.el.style.opacity = '0';
            }
          });

          // Project Ankara 3D world position to 2D screen for crisp HTML badge
          const worldAnk = ankPos.clone().applyMatrix4(globeGroup.matrixWorld);
          const projected = worldAnk.clone().project(camera);
          if (ankaraTag && t > 0.32 && projected.z < 1) {
            const sx = (projected.x * 0.5 + 0.5) * window.innerWidth;
            const sy = (-projected.y * 0.5 + 0.5) * window.innerHeight;
            ankaraTag.style.left = `${sx}px`;
            ankaraTag.style.top = `${sy}px`;
            ankaraTag.style.opacity = t > 0.88 ? String(Math.max(0, 1 - (t - 0.88) / 0.12)) : '1';
          }

          if (barEl) barEl.style.width = `${Math.round(t * 100)}%`;
          if (coordsEl) {
            const curLat = (20 + (ANKARA.lat - 20) * ease).toFixed(2);
            const curLng = (-58 + (ANKARA.lng + 58) * ease).toFixed(2);
            coordsEl.textContent = `LAT ${curLat}°N · LNG ${curLng}°E`;
          }
          if (phaseEl) {
            if (t < 0.36) phaseEl.textContent = '01 · GLOBAL COLDWELL BANKER AĞI SENKRONİZE EDİLİYOR';
            else if (t < 0.72) phaseEl.textContent = '02 · ANKARA PRESTİJ KORİDORU KİLİTLENİYOR (39.92°N · 32.85°E)';
            else phaseEl.textContent = '03 · NEXA.OS & CB VIP EKOSİSTEMİ HAZIR';
          }

          renderer.render(scene, camera);

          if (t < 1) {
            rafId = requestAnimationFrame(animate);
          } else {
            window.removeEventListener('resize', onResize);
            finish();
          }
        }

        rafId = requestAnimationFrame(animate);
      }).catch(() => {
        finish();
      });
    });
  }

  /* ========================================================================
     2. OPTIONAL LOUNGE AMBIENT AUDIO (Web Audio API — 0 KB, user-triggered)
     ======================================================================== */
  let audioCtx = null;
  let audioGain = null;
  let audioOscs = [];
  let ambientOn = false;

  function toggleLoungeAmbient(btn) {
    if (ambientOn) {
      stopLoungeAmbient(btn);
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
      audioGain = audioCtx.createGain();
      audioGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      audioGain.gain.exponentialRampToValueAtTime(0.032, audioCtx.currentTime + 1.8);

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      filter.connect(audioGain);
      audioGain.connect(audioCtx.destination);

      // Warm Cmaj9 lounge pad chord (C3, G3, B3, D4)
      [130.81, 196.0, 246.94, 293.66].forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        osc.connect(filter);
        osc.start();
        audioOscs.push(osc);
      });
      ambientOn = true;
      if (btn) {
        btn.classList.add('active');
        btn.innerHTML = '<i class="fas fa-volume-up"></i> Ambiyans Açık';
      }
    } catch (_) {}
  }

  function stopLoungeAmbient(btn) {
    ambientOn = false;
    try {
      if (audioGain && audioCtx) {
        audioGain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.5);
      }
      setTimeout(() => {
        audioOscs.forEach((o) => { try { o.stop(); } catch (_) {} });
        audioOscs = [];
        if (audioCtx) { try { audioCtx.close(); } catch (_) {} audioCtx = null; }
      }, 550);
    } catch (_) {}
    const targetBtn = btn || document.getElementById('nxaLoungeSoundBtn');
    if (targetBtn) {
      targetBtn.classList.remove('active');
      targetBtn.innerHTML = '<i class="fas fa-music"></i> Ambiyans Sesi';
    }
  }

  /* ========================================================================
     3. NEXA VIP PRIVATE LOUNGE (Virtual Hospitality & Personal Presentation)
     ======================================================================== */
  let currentLoungeItem = null;
  let loungeChatHistory = [];
  let cachedProjects = [];

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function parseBasePriceTL(priceStr) {
    const nums = String(priceStr || '').match(/\d[\d.]{4,}/g);
    if (!nums || !nums.length) return 6500000;
    const val = parseInt(nums[0].replace(/\./g, ''), 10);
    return Number.isFinite(val) && val >= 200000 ? val : 6500000;
  }

  function fmtTL(n) {
    return Math.round(n).toLocaleString('tr-TR') + ' ₺';
  }

  function ensureLoungeDOM() {
    if (document.getElementById('nxaVipLoungeOverlay')) return;
    const el = document.createElement('div');
    el.id = 'nxaVipLoungeOverlay';
    el.className = 'nxa-lounge-overlay';
    el.setAttribute('data-lenis-prevent', 'true');
    el.innerHTML = `
      <div class="nxa-lounge-room" role="dialog" aria-modal="true" aria-label="NEXA VIP Özel Sunum Odası">
        <div class="nxa-lounge-topbar">
          <div class="nxa-lounge-host">
            <img class="nxa-lounge-avatar" src="/static/yigit_narin_portrait.png" alt="Yiğit Narin" onerror="this.style.display='none'" />
            <div>
              <div class="nxa-lounge-welcome-eyebrow">NEXA VIP PRIVATE LOUNGE • ÖZEL AĞIRLAMA ODASI</div>
              <div class="nxa-lounge-welcome-text" id="nxaLoungeWelcome">Hoş geldiniz — Özel sunum masanız hazır.</div>
            </div>
          </div>
          <div class="nxa-lounge-controls">
            <button type="button" class="nxa-lounge-pill-btn" id="nxaLoungeSoundBtn"><i class="fas fa-music"></i> Ambiyans Sesi</button>
            <button type="button" class="nxa-lounge-pill-btn" id="nxaLoungeShareBtn"><i class="fas fa-link"></i> Müşteriye Özel Link</button>
            <button type="button" class="nxa-lounge-close" id="nxaLoungeCloseBtn" aria-label="Odayı Kapat">×</button>
          </div>
        </div>

        <div class="nxa-lounge-tabs" id="nxaLoungeTabs">
          <button type="button" class="nxa-lounge-tab active" data-pane="cinema"><i class="fas fa-film"></i> 1. Sinema Vitrini</button>
          <button type="button" class="nxa-lounge-tab" data-pane="location"><i class="fas fa-map-marked-alt"></i> 2. 3D Konum &amp; Çevre</button>
          <button type="button" class="nxa-lounge-tab" data-pane="finance"><i class="fas fa-calculator"></i> 3. Yatırım &amp; Ödeme Masası</button>
          <button type="button" class="nxa-lounge-tab" data-pane="concierge"><i class="fas fa-concierge-bell"></i> 4. Özel AI &amp; Randevu</button>
        </div>

        <div class="nxa-lounge-body" data-lenis-prevent="true">
          <!-- PANE 1: CINEMA -->
          <div class="nxa-lounge-pane active" data-pane="cinema">
            <div class="nxa-lounge-cinema-grid">
              <div class="nxa-lounge-screen">
                <img id="nxaLoungeImg" src="" alt="" />
                <span class="nxa-lounge-screen-badge" id="nxaLoungeBadge">PRESTİJ PROJE</span>
              </div>
              <div class="nxa-lounge-brief">
                <h3 class="nxa-lounge-title" id="nxaLoungeTitle">Proje</h3>
                <div class="nxa-lounge-price" id="nxaLoungePrice">Fiyat Teklifi</div>
                <div class="nxa-lounge-meta-grid">
                  <div class="nxa-lounge-meta-box"><div class="nxa-lounge-meta-k">Lokasyon</div><div class="nxa-lounge-meta-v" id="nxaLoungeLoc">Ankara</div></div>
                  <div class="nxa-lounge-meta-box"><div class="nxa-lounge-meta-k">Tip / Oda</div><div class="nxa-lounge-meta-v" id="nxaLoungeRooms">Özel Seçenek</div></div>
                  <div class="nxa-lounge-meta-box"><div class="nxa-lounge-meta-k">Danışman</div><div class="nxa-lounge-meta-v">Yiğit Narin · CB VIP</div></div>
                  <div class="nxa-lounge-meta-box"><div class="nxa-lounge-meta-k">Durum</div><div class="nxa-lounge-meta-v" style="color:#34d399;">Özel Sunuma Açık</div></div>
                </div>
                <p id="nxaLoungeDesc" style="font-size:13px; color:#cbd5e1; line-height:1.6; margin:4px 0;"></p>
                <div style="display:flex; gap:8px; margin-top:auto; flex-wrap:wrap;">
                  <a id="nxaLoungeDetailLink" href="/projeler" class="nxa-lounge-gold-btn" style="flex:1;"><i class="fas fa-external-link-alt"></i> Tam Sunumu Aç</a>
                  <button type="button" class="nxa-lounge-pill-btn" id="nxaLoungeGoConcierge" style="padding:10px 14px;"><i class="fas fa-coffee"></i> Özel Randevu Al</button>
                </div>
              </div>
            </div>
          </div>

          <!-- PANE 2: LOCATION -->
          <div class="nxa-lounge-pane" data-pane="location">
            <div class="nxa-lounge-two-col">
              <div class="nxa-lounge-card">
                <h4><i class="fas fa-compass"></i> Mikro-Lokasyon &amp; Erişim Aksları</h4>
                <p id="nxaLoungeLocDetail" style="font-size:13px; color:#cbd5e1; line-height:1.6; margin-bottom:14px;"></p>
                <div class="nxa-lounge-meta-grid">
                  <div class="nxa-lounge-meta-box"><div class="nxa-lounge-meta-k">Ana Arter</div><div class="nxa-lounge-meta-v">Prestij Koridoru</div></div>
                  <div class="nxa-lounge-meta-box"><div class="nxa-lounge-meta-k">Ulaşım</div><div class="nxa-lounge-meta-v">Metro / Ring Yakını</div></div>
                  <div class="nxa-lounge-meta-box"><div class="nxa-lounge-meta-k">Eğitim &amp; Sağlık</div><div class="nxa-lounge-meta-v">Kolej &amp; Hastane Aksı</div></div>
                  <div class="nxa-lounge-meta-box"><div class="nxa-lounge-meta-k">Prim Potansiyeli</div><div class="nxa-lounge-meta-v" style="color:#d4af6a;">Yüksek / A+ Segment</div></div>
                </div>
              </div>
              <div class="nxa-lounge-card" style="display:flex; flex-direction:column; justify-content:space-between;">
                <div>
                  <h4><i class="fas fa-cube"></i> 3D Ankara Mimari Haritada Gör</h4>
                  <p style="font-size:13px; color:#94a3b8; line-height:1.6;">Bu mülkün 3D Ankara haritasındaki gerçek konumuna uçun ve çevresindeki prestij projelerle anında kıyaslayın.</p>
                </div>
                <button type="button" class="nxa-lounge-gold-btn" id="nxaLoungeFlyMapBtn"><i class="fas fa-paper-plane"></i> 3D Haritada Bu Konuma Uç</button>
              </div>
            </div>
          </div>

          <!-- PANE 3: FINANCE -->
          <div class="nxa-lounge-pane" data-pane="finance">
            <div class="nxa-lounge-card">
              <h4><i class="fas fa-chart-line"></i> Kişiye Özel Ödeme &amp; Yatırım Simülasyon Masası</h4>
              <div class="nxa-lounge-two-col">
                <div>
                  <div class="nxa-lounge-field">
                    <label><span>Peşinat Oranı</span><strong id="nxaCalcDownLbl">%40</strong></label>
                    <input type="range" id="nxaCalcDown" min="20" max="80" step="5" value="40" />
                  </div>
                  <div class="nxa-lounge-field">
                    <label><span>Taksit Vadesi (Ay)</span><strong id="nxaCalcMonthsLbl">24 Ay</strong></label>
                    <input type="range" id="nxaCalcMonths" min="6" max="60" step="6" value="24" />
                  </div>
                </div>
                <div>
                  <div class="nxa-lounge-kpi-row">
                    <div class="nxa-lounge-kpi"><strong id="nxaCalcDownVal">-</strong><span>Peşinat Tutarı</span></div>
                    <div class="nxa-lounge-kpi"><strong id="nxaCalcMonthlyVal">-</strong><span>Aylık Taksit (0 Faiz)</span></div>
                    <div class="nxa-lounge-kpi"><strong id="nxaCalcRoiVal">~13.8 Yıl</strong><span>Tahmini Amortisman</span></div>
                  </div>
                  <p style="font-size:11.5px; color:#94a3b8; margin-top:10px;">* Gösterilen rakamlar lansman başlangıç fiyatı üzerinden ön simülasyondur; özel ödeme planı Yiğit Narin tarafından kişiye özel hazırlanır.</p>
                </div>
              </div>
            </div>
          </div>

          <!-- PANE 4: CONCIERGE & AI -->
          <div class="nxa-lounge-pane" data-pane="concierge">
            <div class="nxa-lounge-two-col">
              <div class="nxa-lounge-card">
                <h4><i class="fas fa-sparkles"></i> Odaya Özel NEXA Prime AI Danışmanı</h4>
                <div class="nxa-lounge-quick-chips" id="nxaLoungeQuickChips">
                  <button type="button" class="nxa-lounge-chip" data-q="ödeme planı ve teslim tarihi nedir?">Ödeme Planı</button>
                  <button type="button" class="nxa-lounge-chip" data-q="metroya, hastaneye ve çevre olanaklarına yakınlığı nasıl?">Konum &amp; Ulaşım</button>
                  <button type="button" class="nxa-lounge-chip" data-q="yatırım avantajı ve kira potansiyeli nedir?">Yatırım Analizi</button>
                </div>
                <div class="nxa-lounge-chat-log" id="nxaLoungeChatLog"></div>
                <form id="nxaLoungeChatForm" style="display:flex; gap:8px;">
                  <input type="text" id="nxaLoungeChatInput" placeholder="Bu proje hakkında merak ettiğinizi sorun..." autocomplete="off" style="flex:1; background:rgba(7,11,20,0.88); border:1px solid rgba(212,175,106,0.35); color:#f8fafc; border-radius:10px; padding:9px 12px; font-size:12.5px;" />
                  <button type="submit" class="nxa-lounge-gold-btn" style="padding:9px 14px;"><i class="fas fa-paper-plane"></i></button>
                </form>
              </div>
              <div class="nxa-lounge-card">
                <h4><i class="fas fa-calendar-check"></i> Yiğit Narin ile Özel Ağırlama Randevusu</h4>
                <div class="nxa-lounge-field">
                  <label><span>Adınız Soyadınız</span></label>
                  <input type="text" id="nxaApptName" placeholder="Örn: Ahmet Yılmaz" />
                </div>
                <div class="nxa-lounge-field">
                  <label><span>Görüşme Tercihi</span></label>
                  <select id="nxaApptType">
                    <option value="CB VIP Ofisimizde Kahve Eşliğinde Özel Sunum">CB VIP Ofisimizde Kahve Eşliğinde Sunum</option>
                    <option value="Proje Yerinde VIP Gezi">Proje Yerinde VIP Gezi</option>
                    <option value="Online Video Sunum">Online Video Sunum</option>
                  </select>
                </div>
                <div class="nxa-lounge-field">
                  <label><span>Tercih Edilen Tarih</span></label>
                  <input type="date" id="nxaApptDate" />
                </div>
                <button type="button" class="nxa-lounge-gold-btn" id="nxaApptSendBtn" style="width:100%;"><i class="fab fa-whatsapp"></i> Özel Randevu Talebi Gönder</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(el);

    // Wire events
    el.addEventListener('click', (e) => { if (e.target === el) closeVipLounge(); });
    el.querySelector('#nxaLoungeCloseBtn').addEventListener('click', closeVipLounge);
    el.querySelector('#nxaLoungeSoundBtn').addEventListener('click', function () { toggleLoungeAmbient(this); });
    el.querySelector('#nxaLoungeShareBtn').addEventListener('click', () => {
      if (!currentLoungeItem) return;
      const guest = prompt('Özel davet linki oluşturacağınız müşterinin adı (örn: Ahmet Bey):', '');
      if (guest === null) return;
      const url = new URL(window.location.origin + '/');
      if (guest.trim()) url.searchParams.set('vip', guest.trim());
      url.searchParams.set('proje', currentLoungeItem.title);
      navigator.clipboard.writeText(url.toString()).then(() => {
        const btn = el.querySelector('#nxaLoungeShareBtn');
        const old = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-check"></i> VIP Link Kopyalandı!';
        setTimeout(() => { btn.innerHTML = old; }, 2400);
      }).catch(() => {
        prompt('Özel VIP Davet Linkiniz:', url.toString());
      });
    });

    el.querySelector('#nxaLoungeTabs').addEventListener('click', (e) => {
      const tab = e.target.closest('.nxa-lounge-tab');
      if (!tab) return;
      switchLoungeTab(tab.getAttribute('data-pane'));
    });
    el.querySelector('#nxaLoungeGoConcierge').addEventListener('click', () => switchLoungeTab('concierge'));

    el.querySelector('#nxaLoungeFlyMapBtn').addEventListener('click', () => {
      closeVipLounge();
      const mapEl = document.getElementById('harita');
      if (mapEl) mapEl.scrollIntoView({ behavior: 'smooth' });
    });

    // Finance calculator live update
    const recalc = () => {
      if (!currentLoungeItem) return;
      const base = parseBasePriceTL(currentLoungeItem.price);
      const downPct = parseInt(el.querySelector('#nxaCalcDown').value, 10) || 40;
      const months = parseInt(el.querySelector('#nxaCalcMonths').value, 10) || 24;
      const downAmt = base * (downPct / 100);
      const rem = base - downAmt;
      const monthly = rem / months;
      el.querySelector('#nxaCalcDownLbl').textContent = `%${downPct}`;
      el.querySelector('#nxaCalcMonthsLbl').textContent = `${months} Ay`;
      el.querySelector('#nxaCalcDownVal').textContent = fmtTL(downAmt);
      el.querySelector('#nxaCalcMonthlyVal').textContent = fmtTL(monthly);
    };
    el.querySelector('#nxaCalcDown').addEventListener('input', recalc);
    el.querySelector('#nxaCalcMonths').addEventListener('input', recalc);
    el._recalc = recalc;

    // Concierge AI Chat
    async function askLoungeAI(rawQ) {
      if (!currentLoungeItem || !rawQ.trim()) return;
      const log = el.querySelector('#nxaLoungeChatLog');
      const fullQuery = `${currentLoungeItem.title} ${rawQ.trim()}`;
      log.innerHTML += `<div class="nxa-lounge-msg user">${escapeHtml(rawQ.trim())}</div>`;
      const loadId = 'nxa-lm-' + Date.now();
      log.innerHTML += `<div class="nxa-lounge-msg bot" id="${loadId}"><i class="fas fa-circle-notch fa-spin" style="color:#d4af6a;"></i> Analiz ediliyor...</div>`;
      log.scrollTop = log.scrollHeight;

      try {
        const resp = await fetch('/api/nexa-ai-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: fullQuery, history: loungeChatHistory.slice(-6) }),
        });
        const data = await resp.json();
        const reply = (data && data.response) ? data.response : 'Detaylı bilgi için Yiğit Narin ile doğrudan iletişime geçebilirsiniz.';
        loungeChatHistory.push({ role: 'user', text: fullQuery });
        loungeChatHistory.push({ role: 'assistant', text: reply.slice(0, 500) });
        const loadEl = document.getElementById(loadId);
        if (loadEl) {
          let html = escapeHtml(reply)
            .replace(/^###\s+(.+)$/gm, '<div style="color:#f3d799;font-weight:800;font-size:13.5px;margin:4px 0 6px;">$1</div>')
            .replace(/\*\*([^*]+)\*\*/g, '<strong style="color:#f3d799;">$1</strong>')
            .replace(/(^|[\s(])_([^_]+)_(?=[\s.,!?:;)]|$)/g, '$1<em>$2</em>')
            .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener" style="color:#34d399;font-weight:700;text-decoration:underline;">$1</a>')
            .replace(/\n/g, '<br>');
          loadEl.innerHTML = html;
        }
      } catch (_) {
        const loadEl = document.getElementById(loadId);
        if (loadEl) loadEl.textContent = 'Bağlantı yoğunluğu oluştu; sağdaki WhatsApp randevu hattından anında bilgi alabilirsiniz.';
      }
      log.scrollTop = log.scrollHeight;
    }

    el.querySelector('#nxaLoungeQuickChips').addEventListener('click', (e) => {
      const chip = e.target.closest('.nxa-lounge-chip');
      if (chip) askLoungeAI(chip.getAttribute('data-q') || '');
    });
    el.querySelector('#nxaLoungeChatForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = el.querySelector('#nxaLoungeChatInput');
      const v = (inp.value || '').trim();
      if (!v) return;
      inp.value = '';
      askLoungeAI(v);
    });

    // VIP Appointment WhatsApp
    el.querySelector('#nxaApptSendBtn').addEventListener('click', () => {
      const name = (el.querySelector('#nxaApptName').value || '').trim() || 'Misafir';
      const type = el.querySelector('#nxaApptType').value;
      const dt = el.querySelector('#nxaApptDate').value || 'Uygun ilk tarih';
      const proj = currentLoungeItem ? currentLoungeItem.title : 'CB VIP Portföy';
      const msg = `Merhaba Yiğit Bey, ben ${name}. NEXA VIP Özel Sunum Odası'nda "${proj}" projesini inceledim. "${type}" için (${dt}) özel randevu talep ediyorum.`;
      window.open(`https://wa.me/${WA_PHONE}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && el.classList.contains('open')) closeVipLounge();
    });
  }

  function switchLoungeTab(paneName) {
    const el = document.getElementById('nxaVipLoungeOverlay');
    if (!el) return;
    el.querySelectorAll('.nxa-lounge-tab').forEach((t) => t.classList.toggle('active', t.getAttribute('data-pane') === paneName));
    el.querySelectorAll('.nxa-lounge-pane').forEach((p) => p.classList.toggle('active', p.getAttribute('data-pane') === paneName));
  }

  function openVipLounge(item, guestName) {
    ensureLoungeDOM();
    const el = document.getElementById('nxaVipLoungeOverlay');
    currentLoungeItem = item || {
      title: 'Coldwell Banker VIP Ankara',
      price: 'Özel Portföy',
      location: 'Çankaya, Ankara',
      rooms: '3+1 / 4+1',
      img: '/static/yigit_narin_portrait.png',
      desc: 'Yiğit Narin güvencesiyle Ankara’nın en seçkin gayrimenkul ve prestij projeleri.',
      href: '/projeler',
      kind: 'project',
    };
    loungeChatHistory = [];

    const gLabel = guestName ? `Sayın ${escapeHtml(guestName)}, ` : '';
    el.querySelector('#nxaLoungeWelcome').innerHTML =
      `${gLabel}Yiğit Narin sizin için <strong style="color:#f3d799;">${escapeHtml(currentLoungeItem.title)}</strong> Özel Sunum Odası'nı hazırladı.`;
    el.querySelector('#nxaLoungeTitle').textContent = currentLoungeItem.title;
    el.querySelector('#nxaLoungePrice').textContent = currentLoungeItem.price || 'Fiyat Teklifi Alın';
    el.querySelector('#nxaLoungeLoc').textContent = currentLoungeItem.location || 'Ankara';
    el.querySelector('#nxaLoungeRooms').textContent = currentLoungeItem.rooms || 'Özel Seçenekler';
    el.querySelector('#nxaLoungeBadge').textContent = currentLoungeItem.kind === 'portfolio' ? 'VIP PORTFÖY' : 'PRESTİJ PROJE';
    el.querySelector('#nxaLoungeImg').src = currentLoungeItem.img || 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=900&q=80';
    el.querySelector('#nxaLoungeDesc').textContent = currentLoungeItem.desc || `${currentLoungeItem.title} — Ankara ${currentLoungeItem.location || ''} bölgesinde Coldwell Banker VIP güvencesiyle sunulan özel gayrimenkul fırsatı.`;
    el.querySelector('#nxaLoungeLocDetail').textContent = `${currentLoungeItem.title}, ${currentLoungeItem.location || 'Ankara'} aksında merkezi ulaşım, prestijli eğitim ve yüksek yatırım değerine sahip seçkin bir lokasyonda yer almaktadır.`;
    el.querySelector('#nxaLoungeDetailLink').href = currentLoungeItem.href || '/projeler';
    el.querySelector('#nxaLoungeChatLog').innerHTML =
      `<div class="nxa-lounge-msg bot">Hoş geldiniz! Ben <strong>${escapeHtml(currentLoungeItem.title)}</strong> için size özel atanan NEXA Prime AI danışmanınızım. Yukarıdaki hızlı sorulardan birine tıklayabilir veya dilediğinizi yazabilirsiniz.</div>`;

    if (guestName) el.querySelector('#nxaApptName').value = guestName;
    if (typeof el._recalc === 'function') el._recalc();

    switchLoungeTab('cinema');
    el.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeVipLounge() {
    const el = document.getElementById('nxaVipLoungeOverlay');
    if (el) el.classList.remove('open');
    document.body.style.overflow = '';
    stopLoungeAmbient();
  }

  /* Inject "VIP Odaya Gir" trigger onto project/portfolio cards & expose global API */
  function attachVipLoungeButtons() {
    // 1) Ecosystem project/portfolio cards
    document.querySelectorAll('.project-card, .eco-card, .portfolio-card, .nx-eco-card').forEach((card) => {
      if (card.dataset.vipWired === '1') return;
      const titleEl = card.querySelector('h3, h4, .project-title, .eco-title, .card-title');
      if (!titleEl) return;
      card.dataset.vipWired = '1';
      const actions = card.querySelector('.card-actions, .eco-actions, .project-actions, .card-footer') || card;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nxa-vip-trigger-btn';
      btn.innerHTML = '<i class="fas fa-crown"></i> VIP Sunum Odası';
      btn.style.marginTop = '8px';
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const imgEl = card.querySelector('img');
        const priceEl = card.querySelector('.price, .eco-price, .project-price, .card-price');
        const locEl = card.querySelector('.location, .eco-loc, .project-loc, .district');
        openVipLounge({
          title: titleEl.textContent.trim(),
          price: priceEl ? priceEl.textContent.trim() : 'Fiyat Teklifi Alın',
          location: locEl ? locEl.textContent.trim() : 'Ankara',
          img: imgEl ? imgEl.src : '',
          kind: card.classList.contains('portfolio-card') ? 'portfolio' : 'project',
        });
      });
      actions.appendChild(btn);
    });
  }

  async function checkVipInviteUrl() {
    const params = new URLSearchParams(window.location.search);
    const vipGuest = (params.get('vip') || '').trim();
    const projQuery = (params.get('proje') || '').trim();
    if (!vipGuest && !projQuery) return;

    let match = null;
    try {
      if (!cachedProjects.length) {
        const r = await fetch('/api/projects');
        if (r.ok) {
          const j = await r.json();
          cachedProjects = Array.isArray(j) ? j : (j.data || []);
        }
      }
      if (projQuery && cachedProjects.length) {
        const q = projQuery.toLocaleLowerCase('tr-TR');
        match = cachedProjects.find((p) => (p.title || p.name || '').toLocaleLowerCase('tr-TR').includes(q));
      }
    } catch (_) {}

    const item = match ? {
      title: match.title || match.name,
      price: match.price_display || 'Lansman Fiyatı',
      location: [match.mahalle, match.ilce].filter(Boolean).join(', ') || match.location || 'Ankara',
      rooms: match.room_info || 'Özel Daire Seçenekleri',
      img: match.thumbnail || match.image || '',
      desc: match.description || match.summary || '',
      href: match.slug ? `/proje/${encodeURIComponent(match.slug)}` : '/projeler',
      kind: 'project',
    } : {
      title: projQuery || 'Coldwell Banker VIP Ankara',
      price: 'Özel Sunum',
      location: 'Ankara',
      rooms: 'Prestij Portföy',
      img: '',
      href: '/projeler',
      kind: 'project',
    };

    openVipLounge(item, vipGuest);
  }

  /* ========================================================================
     4. LIVE CB VIP DAILY TRACKER HUD CARD (inside NEXA.OS Telemetry Modal)
        + MINIMAL FLOATING VIP LOUNGE / 3D INTRO QUICK DOCK
     ======================================================================== */
  function injectVipTrackerHud() {
    const grid = document.querySelector('#nexaDiagnosticsModal .ntm-grid');
    if (!grid || document.getElementById('ntmVipTrackerCard')) return;

    const card = document.createElement('div');
    card.className = 'ntm-card';
    card.id = 'ntmVipTrackerCard';
    card.style.borderColor = 'rgba(212, 175, 106, 0.45)';
    card.innerHTML = `
      <div class="ntm-card-lbl">CB VIP GÜNLÜK PORTFÖY RADARI</div>
      <div class="ntm-card-val" id="ntmVipVal"><i class="fas fa-satellite-dish" style="color:#d4af6a;"></i> Yükleniyor...</div>
      <div class="ntm-card-sub" id="ntmVipSub">Günlük artış / azalış takibi</div>
      <div style="margin-top:8px; display:flex; gap:6px;">
        <button type="button" id="ntmVipRunBtn" style="background:rgba(212,175,106,0.18);border:1px solid rgba(212,175,106,0.5);color:#f3d799;font-size:10.5px;font-weight:700;padding:4px 10px;border-radius:8px;cursor:pointer;">
          <i class="fas fa-sync-alt"></i> Şimdi Tara
        </button>
      </div>
    `;
    grid.appendChild(card);

    async function refreshVipCard() {
      try {
        const r = await fetch('/api/vip-tracker/latest');
        if (!r.ok) return;
        const d = await r.json();
        const valEl = document.getElementById('ntmVipVal');
        const subEl = document.getElementById('ntmVipSub');
        if (valEl) {
          valEl.innerHTML = `<i class="fas fa-satellite-dish" style="color:#d4af6a;"></i> ${d.total_advisors || 0} Danışman · ${d.total_listings || 0} Portföy`;
        }
        if (subEl) {
          const diffTxt = (d.diff && d.diff.summary_text) ? d.diff.summary_text : 'Günlük otomatik 09:30 TRT takibi aktif';
          subEl.textContent = d.running ? 'Canlı tarama şu an çalışıyor...' : diffTxt.slice(0, 95);
        }
      } catch (_) {}
    }

    refreshVipCard();
    const runBtn = card.querySelector('#ntmVipRunBtn');
    if (runBtn) {
      runBtn.addEventListener('click', async () => {
        runBtn.disabled = true;
        runBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Başlatılıyor...';
        try {
          await fetch('/api/vip-tracker/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
          runBtn.innerHTML = '<i class="fas fa-check"></i> Tarama Aktif';
          setTimeout(refreshVipCard, 2500);
        } catch (_) {
          runBtn.innerHTML = '<i class="fas fa-sync-alt"></i> Tekrar Dene';
          runBtn.disabled = false;
        }
      });
    }
  }

  function injectQuickVipDock() {
    if (document.getElementById('nxaQuickVipDock')) return;
    const dock = document.createElement('div');
    dock.id = 'nxaQuickVipDock';
    dock.style.cssText = 'position:fixed;left:18px;bottom:20px;z-index:8500;display:inline-flex;align-items:center;gap:6px;padding:5px;border-radius:999px;background:rgba(7,12,24,0.86);border:1px solid rgba(212,175,106,0.42);backdrop-filter:blur(12px);box-shadow:0 10px 28px rgba(0,0,0,0.55);';
    dock.innerHTML = `
      <button type="button" id="nxaDockVipBtn" title="NEXA VIP Özel Sunum Odası" style="display:inline-flex;align-items:center;gap:6px;background:linear-gradient(135deg,#d4af6a,#b38a3d);color:#070b14;border:none;border-radius:999px;padding:7px 13px;font-size:11.5px;font-weight:800;cursor:pointer;">
        <i class="fas fa-crown"></i> VIP Oda
      </button>
      <button type="button" id="nxaDockGlobeBtn" title="3D Global Dünya Açılışını İzle" style="display:inline-flex;align-items:center;gap:5px;background:rgba(255,255,255,0.06);color:#ead7ad;border:1px solid rgba(212,175,106,0.3);border-radius:999px;padding:7px 11px;font-size:11.5px;font-weight:700;cursor:pointer;">
        <i class="fas fa-globe"></i> 3D
      </button>
    `;
    document.body.appendChild(dock);

    dock.querySelector('#nxaDockVipBtn').addEventListener('click', () => {
      openVipLounge(null, '');
    });
    dock.querySelector('#nxaDockGlobeBtn').addEventListener('click', () => {
      play3DGlobeIntro(true);
    });
  }

  // Expose public API for 3D map popups, hero CTA, or manual replay
  window.openNexaVipLounge = openVipLounge;
  window.closeNexaVipLounge = closeVipLounge;
  window.replayNexaGlobeIntro = () => play3DGlobeIntro(true);

  function boot() {
    play3DGlobeIntro(false);
    setTimeout(attachVipLoungeButtons, 900);
    setTimeout(attachVipLoungeButtons, 2600);
    setTimeout(injectVipTrackerHud, 700);
    setTimeout(injectQuickVipDock, 1100);
    checkVipInviteUrl();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
