/* ==========================================================================
   NEXA DIGITAL — 3D GLOBAL ORBIT INTRO + VIP PRIVATE LOUNGE ENGINE
   Zero external CDN dependency, 60 FPS Canvas 3D Globe + Virtual Hospitality
   ========================================================================== */
(function () {
  'use strict';

  const REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WA_PHONE = '905324514008';

  /* ========================================================================
     1. 3D GLOBAL ORBIT INTRO v7 — HOLLYWOOD IMAX ULTRA-PHOTOREALISTIC ENGINE
     Modular Orchestrator wiring:
       - window.NXA_INTRO_POSTFX   (Multi-Pass HDR Bloom, God-Rays, ACES Filmic Grading)
       - window.NXA_INTRO_SHADERS  (GLSL Earth + Zoom Detail, Dual Clouds, Atmo, Aurora, 5.5k Stars)
       - window.NXA_INTRO_FX       (Anamorphic Sun, Micro-Satellites, Capital Arcs, Ankara Lock, Cloud-Break)
       - window.NXA_INTRO_DIRECTOR (6.8s 4-Act Choreography, Web Audio Soundscape + Riser, HUD Markup)
     Graceful fallback if any specialist module is absent.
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

  function fallbackLatLngToV3(THREE, lat, lng, radius) {
    const r = typeof radius === 'number' ? radius : 1;
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lng + 180) * (Math.PI / 180);
    return new THREE.Vector3(
      -r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi),
      r * Math.sin(phi) * Math.sin(theta)
    );
  }

  function fallbackOverlayHTML() {
    return (
      '<div class="nxa-globe-canvas" id="nxaGlobeWebGLHost"></div>' +
      '<div class="nxa-ankara-tag" id="nxaAnkaraTag" style="opacity:0;transform:translate(14px,-50%);">' +
        '<span class="nxa-ankara-dot" aria-hidden="true"></span><span>ANKARA · CB VIP</span>' +
      '</div>' +
      '<div class="nxa-globe-topbrand"><span class="pulse-dot"></span> COLDWELL BANKER VIP · ANKARA</div>' +
      '<div class="nxa-globe-coords" id="nxaGlobeCoords">26.40°N · 38.50°W</div>' +
      '<div class="nxa-globe-hud">' +
        '<div class="nxa-globe-eyebrow"><span class="dot"></span> GLOBAL AĞDAN ANKARA PRESTİJ KORİDORUNA</div>' +
        '<h2 class="nxa-globe-title">Ankara Gayrimenkul Mühendisliği</h2>' +
        '<p class="nxa-globe-sub">Yiğit Narin · Coldwell Banker CB VIP Ekosistemi</p>' +
        '<div class="nxa-globe-progress-wrap">' +
          '<div class="nxa-globe-phase" id="nxaGlobePhase">01 · KÜRESEL COLDWELL BANKER AĞI TARANIYOR</div>' +
          '<div class="nxa-globe-bar-track"><div class="nxa-globe-bar-fill" id="nxaGlobeBar"></div></div>' +
        '</div>' +
      '</div>' +
      '<div class="nxa-cinema-controls">' +
        '<button type="button" class="nxa-globe-skip" id="nxaGlobeSkipBtn">Geç →</button>' +
      '</div>'
    );
  }

  function fallbackChoreography(progress) {
    const p = Math.max(0, Math.min(1, progress));
    const ease = 1 - Math.pow(1 - p, 3.4);
    const targetRotY = -Math.PI / 2 - (32.85 * Math.PI) / 180;
    const targetRotX = ((39.92 * Math.PI) / 180) * 0.72;
    const dive = p > 0.66 ? Math.pow((p - 0.66) / 0.34, 2.0) : 0;
    return {
      camZ: 3.65 - ease * 1.15 - dive * 0.78,
      camY: 0.32 * (1 - ease * 0.78),
      camX: Math.sin(p * Math.PI) * 0.14 * (1 - dive),
      camRoll: 0,
      fov: 42 - p * 11,
      rotY: targetRotY - (1 - ease) * 2.35,
      rotX: 0.14 + (targetRotX - 0.14) * ease,
      altitudeKm: Math.max(12, Math.round(38400 * Math.pow(1 - p, 2.8))),
      lat: Number((26.4 + (39.92 - 26.4) * ease).toFixed(2)),
      lng: Number((-38.5 + (32.85 + 38.5) * ease).toFixed(2)),
      phaseText:
        p < 0.24
          ? '01 · YÖRÜNGE GÜNDOĞUMU · COLDWELL BANKER KÜRESEL AĞI'
          : p < 0.56
            ? "02 · KÜRESEL SERMAYE AKIŞI ANKARA'YA YÖNELİYOR"
            : p < 0.82
              ? '03 · ANKARA PRESTİJ KORİDORU KİLİTLENDİ (39.92°N · 32.85°E)'
              : '04 · NEXA.OS VIP EKOSİSTEMİ AÇILIYOR',
      ankaraLocked: p >= 0.56,
      zoomDetail: p > 0.56 ? Math.min(1, (p - 0.56) / 0.26) : 0,
      bloomStrength: 0.52,
      finaleZoom: p > 0.82 ? (p - 0.82) / 0.18 : 0,
    };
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

    const POSTFX = window.NXA_INTRO_POSTFX || null;
    const SHADERS = window.NXA_INTRO_SHADERS || null;
    const FX = window.NXA_INTRO_FX || null;
    const DIRECTOR = window.NXA_INTRO_DIRECTOR || null;

    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'nxa-globe-overlay';
      overlay.id = 'nxaGlobeIntroOverlay';
      overlay.innerHTML =
        DIRECTOR && typeof DIRECTOR.buildOverlayHTML === 'function'
          ? DIRECTOR.buildOverlayHTML()
          : fallbackOverlayHTML();
      document.body.appendChild(overlay);

      const host = overlay.querySelector('#nxaGlobeWebGLHost');
      const ankaraTag = overlay.querySelector('#nxaAnkaraTag');
      const altEl = overlay.querySelector('#nxaGlobeAlt');
      const coordsEl = overlay.querySelector('#nxaGlobeCoords');
      const phaseEl = overlay.querySelector('#nxaGlobePhase');
      const barEl = overlay.querySelector('#nxaGlobeBar');
      const audioBtn = overlay.querySelector('#nxaGlobeAudioBtn');
      const skipBtn = overlay.querySelector('#nxaGlobeSkipBtn');

      let rafId = 0;
      let finished = false;
      let renderer = null;
      let composer = null;
      let cloudBreak = null;
      let sceneRef = null;
      let onResize = null;
      const disposables = [];
      const texturesToDispose = [];

      // Optional Cinema Soundscape (Web Audio API — user-triggered via #nxaGlobeAudioBtn)
      const soundscape =
        DIRECTOR && typeof DIRECTOR.createSoundscape === 'function'
          ? DIRECTOR.createSoundscape()
          : null;

      if (audioBtn) {
        if (soundscape) {
          audioBtn.addEventListener('click', (e) => {
            if (e && e.stopPropagation) e.stopPropagation();
            const playing = !!soundscape.toggle();
            audioBtn.classList.toggle('is-playing', playing);
            audioBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
            const iconEl = audioBtn.querySelector('.nxa-audio-icon');
            if (iconEl) iconEl.textContent = playing ? '🔊' : '🔇';
          });
        } else {
          audioBtn.style.display = 'none';
        }
      }

      // Smooth damped mouse/touch parallax controller
      let fallbackMouseX = 0;
      let fallbackMouseY = 0;
      const parallax =
        DIRECTOR && typeof DIRECTOR.createParallaxController === 'function'
          ? DIRECTOR.createParallaxController({ strengthX: 0.14, strengthY: 0.09, damping: 0.08 })
          : null;

      const onFallbackMouseMove = (e) => {
        fallbackMouseX = (e.clientX / (window.innerWidth || 1) - 0.5) * 0.16;
        fallbackMouseY = (e.clientY / (window.innerHeight || 1) - 0.5) * 0.10;
      };
      if (!parallax) {
        window.addEventListener('mousemove', onFallbackMouseMove, { passive: true });
      }

      function disposeWebGLResources() {
        for (let i = 0; i < disposables.length; i++) {
          try {
            if (disposables[i] && typeof disposables[i].dispose === 'function') {
              disposables[i].dispose();
            }
          } catch (_) {}
        }
        disposables.length = 0;

        for (let i = 0; i < texturesToDispose.length; i++) {
          try {
            if (texturesToDispose[i] && typeof texturesToDispose[i].dispose === 'function') {
              texturesToDispose[i].dispose();
            }
          } catch (_) {}
        }
        texturesToDispose.length = 0;

        if (composer) {
          try {
            if (typeof composer.dispose === 'function') composer.dispose();
          } catch (_) {}
          composer = null;
        }

        if (cloudBreak) {
          try {
            if (typeof cloudBreak.dispose === 'function') cloudBreak.dispose();
          } catch (_) {}
          cloudBreak = null;
        }

        if (sceneRef) {
          try {
            sceneRef.traverse((obj) => {
              if (obj.geometry && typeof obj.geometry.dispose === 'function') {
                obj.geometry.dispose();
              }
              if (obj.material) {
                if (Array.isArray(obj.material)) {
                  obj.material.forEach((m) => {
                    if (m && typeof m.dispose === 'function') m.dispose();
                  });
                } else if (typeof obj.material.dispose === 'function') {
                  obj.material.dispose();
                }
              }
            });
          } catch (_) {}
          sceneRef = null;
        }

        if (renderer) {
          try {
            renderer.dispose();
          } catch (_) {}
          renderer = null;
        }
      }

      const onEsc = (e) => {
        if (e.key === 'Escape') finish();
      };
      window.addEventListener('keydown', onEsc);

      function finish() {
        if (finished) return;
        finished = true;
        cancelAnimationFrame(rafId);
        if (onResize) {
          window.removeEventListener('resize', onResize);
          onResize = null;
        }
        window.removeEventListener('keydown', onEsc);
        if (parallax && typeof parallax.destroy === 'function') {
          parallax.destroy();
        } else {
          window.removeEventListener('mousemove', onFallbackMouseMove);
        }
        if (soundscape && typeof soundscape.fadeOutAndStop === 'function') {
          soundscape.fadeOutAndStop();
        }
        overlay.classList.add('is-leaving');
        setTimeout(() => {
          disposeWebGLResources();
          try {
            overlay.remove();
          } catch (_) {}
          resolve();
        }, 950);
      }

      if (skipBtn) skipBtn.addEventListener('click', finish);

      loadThreeOnce()
        .then((THREE) => {
          if (finished || !THREE || !host) {
            finish();
            return;
          }

          let viewW = window.innerWidth || 1280;
          let viewH = window.innerHeight || 720;
          const scene = new THREE.Scene();
          sceneRef = scene;

          const camera = new THREE.PerspectiveCamera(42, viewW / viewH, 0.1, 140);
          camera.position.set(0, 0.32, 3.65);

          renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
          });
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
          renderer.setSize(viewW, viewH);
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 1.18;
          host.appendChild(renderer.domElement);

          // Multi-Pass HDR IMAX Cinema Post-Processing Composer (with safe fallback)
          if (POSTFX && typeof POSTFX.createCinemaComposer === 'function') {
            try {
              composer = POSTFX.createCinemaComposer(THREE, renderer, viewW, viewH);
            } catch (_) {
              composer = null;
            }
          }

          // Cinema Sun Vector & Physical Scene Lighting (for articulated 3D satellites & fallback)
          const sunDirWorld = new THREE.Vector3(-1.32, 0.56, 0.42).normalize();
          scene.add(new THREE.AmbientLight(0xdbeafe, 1.15));
          const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.65);
          sunLight.position.copy(sunDirWorld).multiplyScalar(8);
          scene.add(sunLight);
          const rimLight = new THREE.DirectionalLight(0x3b82f6, 0.85);
          rimLight.position.set(4, -1.5, -3);
          scene.add(rimLight);

          // 1. Deep-Space 5,500-Star Milky Way + Volumetric Nebula Backdrop + Shooting Stars
          let starfield = null;
          if (SHADERS && typeof SHADERS.createStarfieldAndNebula === 'function') {
            starfield = SHADERS.createStarfieldAndNebula(THREE);
            if (starfield && starfield.group) scene.add(starfield.group);
          }

          // 2. Cinema Anamorphic Sun Flare & Chromatic Lens Ghost Chain
          let sunSystem = null;
          if (FX && typeof FX.createAnamorphicSunSystem === 'function') {
            sunSystem = FX.createAnamorphicSunSystem(THREE, sunDirWorld);
            if (sunSystem && sunSystem.group) scene.add(sunSystem.group);
            if (sunSystem) disposables.push(sunSystem);
          }

          // Globe Group (Earth + Dual Clouds + Atmosphere/Aurora + Satellites + Capital Arcs + Ankara Hologram)
          const globeGroup = new THREE.Group();
          globeGroup.position.y = 0.13;
          scene.add(globeGroup);

          // Local High-Res NASA Earth Textures
          const texLoader = new THREE.TextureLoader();
          const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
          const dayTex = texLoader.load('/static/img/nexa_earth_day.jpg');
          const nightTex = texLoader.load('/static/img/nexa_earth_night.jpg');
          const cloudTex = texLoader.load('/static/img/nexa_earth_clouds.jpg');
          [dayTex, nightTex, cloudTex].forEach((tx) => {
            tx.anisotropy = aniso;
            texturesToDispose.push(tx);
          });

          // 3. Photorealistic GLSL Earth Surface (with uZoomDetail micro-relief & urban grid synthesis)
          const earthMat =
            SHADERS && typeof SHADERS.createEarthMaterial === 'function'
              ? SHADERS.createEarthMaterial(THREE, {
                  dayTex: dayTex,
                  nightTex: nightTex,
                  cloudTex: cloudTex,
                  sunDir: sunDirWorld,
                })
              : new THREE.MeshPhongMaterial({ map: dayTex, specular: 0x334466, shininess: 18 });
          const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 96), earthMat);
          globeGroup.add(earthMesh);

          // 4. Dual-Layer 3D Parallax Cloud Spheres (cumulus + wispy cirrus) with single-sphere fallback
          let cloudLayers = null;
          let fallbackCloudMesh = null;
          if (SHADERS && typeof SHADERS.createCloudLayers === 'function') {
            cloudLayers = SHADERS.createCloudLayers(THREE, {
              cloudTex: cloudTex,
              sunDir: sunDirWorld,
            });
            if (cloudLayers && cloudLayers.group) globeGroup.add(cloudLayers.group);
          } else {
            const cloudMat =
              SHADERS && typeof SHADERS.createCloudMaterial === 'function'
                ? SHADERS.createCloudMaterial(THREE, { cloudTex: cloudTex, sunDir: sunDirWorld })
                : new THREE.MeshBasicMaterial({
                    map: cloudTex,
                    transparent: true,
                    opacity: 0.42,
                    depthWrite: false,
                  });
            fallbackCloudMesh = new THREE.Mesh(new THREE.SphereGeometry(1.014, 72, 72), cloudMat);
            globeGroup.add(fallbackCloudMesh);
          }

          // 5. Dual-Layer Rayleigh Atmosphere + Polar Aurora Borealis
          let atmoLayers = null;
          if (SHADERS && typeof SHADERS.createAtmosphereLayers === 'function') {
            atmoLayers = SHADERS.createAtmosphereLayers(THREE, sunDirWorld);
            if (atmoLayers && atmoLayers.group) globeGroup.add(atmoLayers.group);
          }

          // 6. 3-Orbit Micro-Orbital Articulated Satellite Constellation (with proximity fade)
          let satellites = null;
          if (FX && typeof FX.createSatelliteConstellation === 'function') {
            satellites = FX.createSatelliteConstellation(THREE);
            if (satellites && satellites.group) globeGroup.add(satellites.group);
            if (satellites) disposables.push(satellites);
          }

          // 7. Global Capital Network (6 Geodesic Arcs, 7-Seg Bokeh Comets, Clickable Hub Pills)
          let capitalNetwork = null;
          if (FX && typeof FX.createGlobalCapitalNetwork === 'function') {
            capitalNetwork = FX.createGlobalCapitalNetwork(THREE, globeGroup, overlay);
            if (capitalNetwork) disposables.push(capitalNetwork);
          }

          // 8. Ankara Holographic Target Lock (Spire, Hex Scan, Reticles, 5 Prestige Corridor Needles & Pins)
          let ankaraLock = null;
          if (FX && typeof FX.createAnkaraHologramLock === 'function') {
            ankaraLock = FX.createAnkaraHologramLock(THREE, globeGroup, overlay);
            if (ankaraLock) disposables.push(ankaraLock);
          }

          // 9. Stratospheric Cloud-Break Finale Overlay (camera-synced volumetric wisps)
          if (FX && typeof FX.createCloudBreakOverlay === 'function') {
            cloudBreak = FX.createCloudBreakOverlay(THREE);
            if (cloudBreak && cloudBreak.group) scene.add(cloudBreak.group);
          }

          const latLngFn =
            FX && typeof FX.latLngToV3 === 'function' ? FX.latLngToV3 : fallbackLatLngToV3;
          const ankPos =
            ankaraLock && ankaraLock.anchorPos
              ? ankaraLock.anchorPos.clone()
              : latLngFn(THREE, 39.92, 32.85, 1.005);

          // Reusable scratch vectors for zero-GC Ankara tag projection
          const worldAnkScratch = new THREE.Vector3();
          const projAnkScratch = new THREE.Vector3();

          onResize = () => {
            if (!renderer || finished) return;
            viewW = window.innerWidth || 1280;
            viewH = window.innerHeight || 720;
            camera.aspect = viewW / viewH;
            camera.updateProjectionMatrix();
            renderer.setSize(viewW, viewH);
            if (composer && typeof composer.resize === 'function') {
              composer.resize(viewW, viewH);
            }
          };
          window.addEventListener('resize', onResize);

          const DURATION =
            DIRECTOR && typeof DIRECTOR.DURATION_MS === 'number' ? DIRECTOR.DURATION_MS : 6800;
          const startTs = performance.now();
          let lastPhaseText = '';

          function animate(now) {
            if (finished) return;
            const elapsedSec = (now - startTs) / 1000;
            const progress = Math.min(1, (now - startTs) / DURATION);

            const choreo =
              DIRECTOR && typeof DIRECTOR.computeChoreography === 'function'
                ? DIRECTOR.computeChoreography(progress)
                : fallbackChoreography(progress);

            const px = parallax ? parallax.update() : { x: fallbackMouseX, y: fallbackMouseY };

            // Update GLSL Earth & Dual-Layer Cloud uniforms
            if (earthMat.uniforms) {
              if (earthMat.uniforms.uTime) earthMat.uniforms.uTime.value = elapsedSec;
              if (earthMat.uniforms.uCloudOffset) {
                earthMat.uniforms.uCloudOffset.value = -(elapsedSec * 0.0085);
              }
              if (earthMat.uniforms.uZoomDetail) {
                earthMat.uniforms.uZoomDetail.value =
                  typeof choreo.zoomDetail === 'number' ? choreo.zoomDetail : 0;
              }
            }

            if (cloudLayers && typeof cloudLayers.update === 'function') {
              cloudLayers.update(elapsedSec, sunDirWorld);
            } else if (fallbackCloudMesh) {
              if (fallbackCloudMesh.material && fallbackCloudMesh.material.uniforms && fallbackCloudMesh.material.uniforms.uTime) {
                fallbackCloudMesh.material.uniforms.uTime.value = elapsedSec;
              }
              fallbackCloudMesh.rotation.y += 0.00055;
            }

            // Smooth multi-stage orbital globe rotation + damped mouse parallax
            globeGroup.rotation.y = choreo.rotY + px.x;
            globeGroup.rotation.x = choreo.rotX + px.y;

            // Multi-stage Hollywood camera descent + dynamic telephoto FOV + cinema banking roll
            const mobileZoomPad = viewW < 640 ? 0.55 : 0;
            camera.position.set(choreo.camX || 0, choreo.camY, choreo.camZ + mobileZoomPad);
            if (Math.abs(camera.fov - choreo.fov) > 0.01) {
              camera.fov = choreo.fov;
              camera.updateProjectionMatrix();
            }
            camera.lookAt(0, 0.11, 0);
            if (typeof choreo.camRoll === 'number' && isFinite(choreo.camRoll)) {
              camera.rotation.z = choreo.camRoll;
            }
            camera.updateMatrixWorld();

            // Update deep-space, atmosphere aurora, sun optics, satellites, capital arcs, Ankara lock & cloud-break
            if (starfield && typeof starfield.update === 'function') starfield.update(elapsedSec);
            if (atmoLayers && typeof atmoLayers.update === 'function') {
              atmoLayers.update(elapsedSec, sunDirWorld);
            }
            if (sunSystem && typeof sunSystem.update === 'function') {
              sunSystem.update(elapsedSec, camera, px.x, px.y);
            }

            globeGroup.updateMatrixWorld(true);
            if (satellites && typeof satellites.update === 'function') {
              satellites.update(elapsedSec, camera);
            }
            if (capitalNetwork && typeof capitalNetwork.update === 'function') {
              capitalNetwork.update(elapsedSec, camera, viewW, viewH);
            }
            if (ankaraLock && typeof ankaraLock.update === 'function') {
              ankaraLock.update(elapsedSec, progress, camera, viewW, viewH);
            }
            if (cloudBreak && typeof cloudBreak.update === 'function') {
              cloudBreak.update(elapsedSec, choreo.finaleZoom || 0, camera);
            }

            // Sync soundscape filter sweep + Act 3->4 sub-bass riser & radar lock chime
            if (soundscape) {
              if (typeof soundscape.updateProgress === 'function') {
                soundscape.updateProgress(progress);
              }
              if (choreo.ankaraLocked && typeof soundscape.playLockChime === 'function') {
                soundscape.playLockChime();
              }
            }

            // Project Ankara 3D anchor to 2D screen for crisp HTML CB VIP lock badge
            if (ankaraTag) {
              worldAnkScratch.copy(ankPos).applyMatrix4(globeGroup.matrixWorld);
              projAnkScratch.copy(worldAnkScratch).project(camera);
              if (progress > 0.30 && projAnkScratch.z < 1) {
                const sx = (projAnkScratch.x * 0.5 + 0.5) * viewW;
                const sy = (-projAnkScratch.y * 0.5 + 0.5) * viewH;
                ankaraTag.style.left = `${sx.toFixed(1)}px`;
                ankaraTag.style.top = `${sy.toFixed(1)}px`;
                ankaraTag.style.opacity =
                  progress > 0.88
                    ? String(Math.max(0, 1 - (progress - 0.88) / 0.12).toFixed(3))
                    : '1';
              } else {
                ankaraTag.style.opacity = '0';
              }
            }

            // Update Live Orbital Telemetry & Progress HUD
            if (barEl) barEl.style.width = `${(progress * 100).toFixed(1)}%`;
            if (altEl) {
              altEl.textContent =
                DIRECTOR && typeof DIRECTOR.formatAltitude === 'function'
                  ? DIRECTOR.formatAltitude(choreo.altitudeKm)
                  : `${choreo.altitudeKm} KM`;
            }
            if (coordsEl) {
              coordsEl.textContent =
                DIRECTOR && typeof DIRECTOR.formatCoords === 'function'
                  ? DIRECTOR.formatCoords(choreo.lat, choreo.lng)
                  : `${choreo.lat.toFixed(2)}°N · ${Math.abs(choreo.lng).toFixed(2)}°${choreo.lng >= 0 ? 'E' : 'W'}`;
            }
            if (phaseEl && choreo.phaseText && choreo.phaseText !== lastPhaseText) {
              lastPhaseText = choreo.phaseText;
              phaseEl.textContent = choreo.phaseText;
            }

            // Multi-Pass HDR IMAX Post-Processing Render (with safe direct-render fallback)
            if (composer && typeof composer.render === 'function') {
              const sunScreen =
                sunSystem && typeof sunSystem.getSunScreenPos === 'function'
                  ? sunSystem.getSunScreenPos(camera)
                  : null;
              composer.render(scene, camera, {
                time: elapsedSec,
                sunScreenPos: sunScreen ? { x: sunScreen.x, y: sunScreen.y } : { x: 0.18, y: 0.72 },
                sunVisible: sunScreen && typeof sunScreen.visible === 'number' ? sunScreen.visible : 0,
                finaleFlash: typeof choreo.finaleZoom === 'number' ? choreo.finaleZoom : 0,
                bloomStrength: typeof choreo.bloomStrength === 'number' ? choreo.bloomStrength : 0.52,
              });
            } else {
              renderer.render(scene, camera);
            }

            if (progress < 1) {
              rafId = requestAnimationFrame(animate);
            } else {
              finish();
            }
          }

          rafId = requestAnimationFrame(animate);
        })
        .catch(() => {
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
