/* ==========================================================================
   NEXA DIGITAL — 3D GLOBAL ORBIT INTRO + VIP PRIVATE LOUNGE ENGINE
   Zero external CDN dependency, 60 FPS Canvas 3D Globe + Virtual Hospitality
   ========================================================================== */
(function () {
  'use strict';

  const REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WA_PHONE = '905324514008';

  /* ========================================================================
     1. 3D GLOBAL ORBIT INTRO v2 — ULTRA-PRO CINEMATIC EARTH ENGINE
     Real Continent Polygons + Fresnel Atmospheric Rim + 3D Orbital Gyro Rings
     + Shooting Gold Data Comets + Starfield Parallax + Ankara Target Lock
     ======================================================================== */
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
        <canvas class="nxa-globe-canvas" id="nxaGlobeCanvas"></canvas>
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

      const canvas = overlay.querySelector('#nxaGlobeCanvas');
      const ctx = canvas.getContext('2d');
      const coordsEl = overlay.querySelector('#nxaGlobeCoords');
      const phaseEl = overlay.querySelector('#nxaGlobePhase');
      const barEl = overlay.querySelector('#nxaGlobeBar');
      let rafId = 0;
      let finished = false;
      let mouseParallaxX = 0, mouseParallaxY = 0;

      const onMouseMove = (e) => {
        mouseParallaxX = ((e.clientX / window.innerWidth) - 0.5) * 0.14;
        mouseParallaxY = ((e.clientY / window.innerHeight) - 0.5) * 0.10;
      };
      window.addEventListener('mousemove', onMouseMove, { passive: true });

      function finish() {
        if (finished) return;
        finished = true;
        cancelAnimationFrame(rafId);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('resize', resize);
        window.removeEventListener('keydown', onEsc);
        overlay.classList.add('is-leaving');
        setTimeout(() => {
          try { overlay.remove(); } catch (_) {}
          resolve();
        }, 800);
      }

      overlay.querySelector('#nxaGlobeSkipBtn').addEventListener('click', finish);
      const onEsc = (e) => { if (e.key === 'Escape') finish(); };
      window.addEventListener('keydown', onEsc);

      // Real geographic continent outlines [lat, lng] (simplified high-clarity editorial polygons)
      const CONTINENTS = [
        // Europe & Iberia & Scandinavia
        [[36,-9],[43,-9],[48,-4],[51,2],[55,8],[60,5],[69,18],[70,29],[60,29],[55,21],[46,14],[41,19],[38,24],[41,29],[45,30],[47,39],[55,38],[64,42],[60,60],[50,55],[46,48],[41,42],[41,29],[38,26],[37,22],[40,16],[44,9],[42,3],[37,-2],[36,-6]],
        // Turkey / Anatolia highlighted precision polygon
        [[41.5,26.5],[42.0,33.0],[41.3,41.5],[39.5,44.2],[37.0,42.5],[36.8,36.2],[36.2,32.8],[36.7,27.5],[39.5,26.2]],
        // Africa
        [[35,-6],[37,10],[32,15],[31,32],[22,37],[11,44],[11,51],[2,45],[-10,40],[-26,33],[-34,20],[-34,18],[-20,13],[-5,12],[4,9],[5,-4],[14,-17],[28,-13]],
        // Middle East & Asia
        [[37,36],[30,35],[13,44],[16,53],[24,56],[26,50],[30,48],[25,62],[20,73],[8,77],[22,88],[10,105],[22,114],[31,122],[40,124],[52,140],[66,170],[72,110],[68,65],[55,60],[46,48],[41,42]],
        // North America
        [[70,-162],[60,-140],[49,-125],[33,-117],[20,-105],[15,-92],[25,-80],[35,-75],[45,-65],[55,-60],[63,-78],[70,-95],[71,-135]],
        // South America
        [[11,-74],[10,-62],[0,-50],[-8,-35],[-23,-43],[-35,-57],[-54,-68],[-42,-74],[-18,-71],[-5,-81],[8,-77]],
        // Australia
        [[-12,130],[-14,142],[-28,153],[-38,145],[-35,118],[-22,114]],
        // UK & Ireland
        [[50,-5],[58,-5],[58,-2],[51,1]],
      ];

      const ANKARA = { name: 'ANKARA', lat: 39.92, lng: 32.85 };
      const HUBS = [
        { name: 'NEW YORK', lat: 40.71, lng: -74.0 },
        { name: 'LONDON', lat: 51.51, lng: -0.12 },
        { name: 'ZURICH', lat: 47.37, lng: 8.54 },
        { name: 'DUBAI', lat: 25.2, lng: 55.27 },
        { name: 'ISTANBUL', lat: 41.01, lng: 28.97 },
        { name: 'MOSCOW', lat: 55.75, lng: 37.62 },
      ];

      // Deep space starfield (240 stars with twinkle phase)
      const STARS = Array.from({ length: 240 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 0.4 + Math.random() * 1.35,
        a: 0.25 + Math.random() * 0.65,
        tw: Math.random() * Math.PI * 2,
        gold: Math.random() < 0.16,
      }));

      // Night city glow dots across Europe/MENA/Turkey
      const NIGHT_CITIES = [
        [41.0,29.0],[38.4,27.1],[36.9,30.7],[40.2,29.1],[37.0,35.3],[38.7,35.5],
        [48.8,2.3],[51.5,-0.1],[52.5,13.4],[41.9,12.5],[40.4,-3.7],[48.2,16.4],
        [37.9,23.7],[30.0,31.2],[24.7,46.7],[25.2,55.3],[33.9,35.5],[32.1,34.8],
        [44.4,26.1],[42.7,23.3],[40.7,-74.0],[34.0,-118.2],[43.7,-79.4],
      ];

      function latLngToVec(latDeg, lngDeg) {
        const lat = (latDeg * Math.PI) / 180;
        const lng = (lngDeg * Math.PI) / 180;
        return [
          Math.cos(lat) * Math.sin(lng),
          Math.sin(lat),
          Math.cos(lat) * Math.cos(lng),
        ];
      }

      function slerpVec(v1, v2, t, lift) {
        const dot = Math.max(-1, Math.min(1, v1[0]*v2[0] + v1[1]*v2[1] + v1[2]*v2[2]));
        const omega = Math.acos(dot);
        let x, y, z;
        if (omega < 0.001) {
          x = v1[0] + (v2[0] - v1[0]) * t;
          y = v1[1] + (v2[1] - v1[1]) * t;
          z = v1[2] + (v2[2] - v1[2]) * t;
        } else {
          const s = Math.sin(omega);
          const a = Math.sin((1 - t) * omega) / s;
          const b = Math.sin(t * omega) / s;
          x = a * v1[0] + b * v2[0];
          y = a * v1[1] + b * v2[1];
          z = a * v1[2] + b * v2[2];
        }
        const altitude = 1 + Math.sin(t * Math.PI) * lift;
        return [x * altitude, y * altitude, z * altitude];
      }

      function project(vec, rotY, rotX, cx, cy, R) {
        const cy1 = Math.cos(rotY), sy1 = Math.sin(rotY);
        const x1 = vec[0] * cy1 - vec[2] * sy1;
        const z1 = vec[0] * sy1 + vec[2] * cy1;
        const y1 = vec[1];
        const cx1 = Math.cos(rotX), sx1 = Math.sin(rotX);
        const y2 = y1 * cx1 - z1 * sx1;
        const z2 = y1 * sx1 + z1 * cx1;
        return { x: cx + x1 * R, y: cy - y2 * R, z: z2 };
      }

      function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(window.innerWidth * dpr);
        canvas.height = Math.floor(window.innerHeight * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      resize();
      window.addEventListener('resize', resize);

      const startTs = performance.now();
      const DURATION = 4100;
      const targetRotY = -(ANKARA.lng * Math.PI) / 180;
      const targetRotX = (ANKARA.lat * Math.PI) / 180 * 0.72;
      const ankVec = latLngToVec(ANKARA.lat, ANKARA.lng);

      function drawGraticule(rotY, rotX, cx, cy, R) {
        ctx.strokeStyle = 'rgba(110, 155, 225, 0.11)';
        ctx.lineWidth = 0.7;
        // Latitude lines
        for (let lat = -60; lat <= 60; lat += 30) {
          ctx.beginPath();
          let started = false;
          for (let lng = -180; lng <= 180; lng += 6) {
            const p = project(latLngToVec(lat, lng), rotY, rotX, cx, cy, R);
            if (p.z > 0) {
              if (!started) { ctx.moveTo(p.x, p.y); started = true; }
              else ctx.lineTo(p.x, p.y);
            } else {
              started = false;
            }
          }
          ctx.stroke();
        }
        // Longitude lines
        for (let lng = -180; lng < 180; lng += 30) {
          ctx.beginPath();
          let started = false;
          for (let lat = -84; lat <= 84; lat += 6) {
            const p = project(latLngToVec(lat, lng), rotY, rotX, cx, cy, R);
            if (p.z > 0) {
              if (!started) { ctx.moveTo(p.x, p.y); started = true; }
              else ctx.lineTo(p.x, p.y);
            } else {
              started = false;
            }
          }
          ctx.stroke();
        }
      }

      function drawOrbitalRing(rotY, rotX, cx, cy, R, radiusMul, tiltDeg, spin, color) {
        const tilt = (tiltDeg * Math.PI) / 180;
        ctx.beginPath();
        let first = true;
        for (let i = 0; i <= 96; i++) {
          const ang = (i / 96) * Math.PI * 2 + spin;
          const vx = Math.cos(ang) * radiusMul;
          const vy = Math.sin(ang) * Math.sin(tilt) * radiusMul;
          const vz = Math.sin(ang) * Math.cos(tilt) * radiusMul;
          const p = project([vx, vy, vz], rotY, rotX, cx, cy, R);
          if (first) { ctx.moveTo(p.x, p.y); first = false; }
          else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      function frame(now) {
        const elapsed = now - startTs;
        const t = Math.min(1, elapsed / DURATION);
        // Cinematic ease-out quintic for silky deceleration onto Ankara
        const ease = 1 - Math.pow(1 - t, 4);
        const w = window.innerWidth;
        const h = window.innerHeight;
        const cx = w / 2;
        const cy = h * 0.41;
        const baseR = Math.min(w, h) * 0.255;
        const dive = t > 0.68 ? Math.pow((t - 0.68) / 0.32, 2.2) : 0;
        const R = baseR * (1 + dive * 0.72);

        const rotY = targetRotY - (1 - ease) * 1.95 + mouseParallaxX;
        const rotX = targetRotX * ease + 0.14 * (1 - ease) + mouseParallaxY;

        // Live telemetry HUD update
        if (barEl) barEl.style.width = `${Math.round(t * 100)}%`;
        if (coordsEl) {
          const curLat = (24 + (ANKARA.lat - 24) * ease).toFixed(2);
          const curLng = (-48 + (ANKARA.lng + 48) * ease).toFixed(2);
          coordsEl.textContent = `LAT ${curLat}°N · LNG ${curLng}°E`;
        }
        if (phaseEl) {
          if (t < 0.38) phaseEl.textContent = '01 · GLOBAL COLDWELL BANKER AĞI SENKRONİZE EDİLİYOR';
          else if (t < 0.75) phaseEl.textContent = '02 · ANKARA PRESTİJ KORİDORU KİLİTLENİYOR (39.92°N · 32.85°E)';
          else phaseEl.textContent = '03 · NEXA.OS & CB VIP EKOSİSTEMİ HAZIR';
        }

        ctx.clearRect(0, 0, w, h);

        // 1. Deep Space Starfield
        for (let i = 0; i < STARS.length; i++) {
          const st = STARS[i];
          const tw = 0.55 + 0.45 * Math.sin(now / 650 + st.tw);
          const sx = st.x * w + mouseParallaxX * 40;
          const sy = st.y * h + mouseParallaxY * 40;
          ctx.fillStyle = st.gold
            ? `rgba(243, 215, 153, ${(st.a * tw).toFixed(2)})`
            : `rgba(203, 220, 248, ${(st.a * tw).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // 2. Atmospheric Outer Fresnel Halo
        const outerHalo = ctx.createRadialGradient(cx, cy, R * 0.86, cx, cy, R * 1.48);
        outerHalo.addColorStop(0, 'rgba(56, 130, 246, 0.24)');
        outerHalo.addColorStop(0.42, 'rgba(212, 175, 106, 0.14)');
        outerHalo.addColorStop(1, 'rgba(4, 8, 20, 0)');
        ctx.fillStyle = outerHalo;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 1.48, 0, Math.PI * 2);
        ctx.fill();

        // 3. Back Orbital Gyro Rings
        drawOrbitalRing(rotY, rotX, cx, cy, R, 1.24, 24, now / 5200, 'rgba(212, 175, 106, 0.18)');
        drawOrbitalRing(rotY, rotX, cx, cy, R, 1.34, -32, -now / 6800, 'rgba(96, 165, 250, 0.12)');

        // 4. Globe Ocean Sphere + Realistic 3D Directional Lighting
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.clip();

        const oceanGrad = ctx.createRadialGradient(cx - R * 0.34, cy - R * 0.34, R * 0.08, cx, cy, R * 1.05);
        oceanGrad.addColorStop(0, '#1d3768');
        oceanGrad.addColorStop(0.45, '#0d1b38');
        oceanGrad.addColorStop(0.85, '#060d1f');
        oceanGrad.addColorStop(1, '#02050c');
        ctx.fillStyle = oceanGrad;
        ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

        // 5. Coordinate Graticule
        drawGraticule(rotY, rotX, cx, cy, R);

        // 6. Real Continents (with subtle gold-rimmed Anatolian highlight)
        CONTINENTS.forEach((poly, idx) => {
          const isTurkey = idx === 1;
          ctx.beginPath();
          let started = false;
          let visiblePts = 0;
          for (let i = 0; i < poly.length; i++) {
            const p = project(latLngToVec(poly[i][0], poly[i][1]), rotY, rotX, cx, cy, R);
            if (p.z > -0.05) {
              visiblePts++;
              if (!started) { ctx.moveTo(p.x, p.y); started = true; }
              else ctx.lineTo(p.x, p.y);
            } else {
              started = false;
            }
          }
          if (visiblePts > 2) {
            ctx.closePath();
            ctx.fillStyle = isTurkey ? 'rgba(212, 175, 106, 0.34)' : 'rgba(34, 62, 112, 0.56)';
            ctx.fill();
            ctx.strokeStyle = isTurkey ? 'rgba(243, 215, 153, 0.92)' : 'rgba(128, 172, 235, 0.32)';
            ctx.lineWidth = isTurkey ? 1.5 : 0.9;
            ctx.stroke();
          }
        });

        // 7. Glowing Night City Lights
        NIGHT_CITIES.forEach(([lat, lng]) => {
          const p = project(latLngToVec(lat, lng), rotY, rotX, cx, cy, R);
          if (p.z > 0.08) {
            ctx.fillStyle = `rgba(243, 215, 153, ${(0.28 + p.z * 0.55).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 1.55, 0, Math.PI * 2);
            ctx.fill();
          }
        });

        // Inner Fresnel Rim Glow
        const rimGrad = ctx.createRadialGradient(cx, cy, R * 0.78, cx, cy, R);
        rimGrad.addColorStop(0, 'rgba(56, 130, 246, 0)');
        rimGrad.addColorStop(0.86, 'rgba(96, 165, 250, 0.14)');
        rimGrad.addColorStop(1, 'rgba(212, 175, 106, 0.45)');
        ctx.fillStyle = rimGrad;
        ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        ctx.restore();

        // Crisp Outer Rim Border
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(212, 175, 106, 0.5)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // 8. 3D Geodesic Golden Arcs + Animated Shooting Light Comets -> ANKARA
        const ankP = project(ankVec, rotY, rotX, cx, cy, R);
        const arcGrow = Math.min(1, t / 0.65);

        HUBS.forEach((hub, hIdx) => {
          const hv = latLngToVec(hub.lat, hub.lng);
          const hp = project(hv, rotY, rotX, cx, cy, R);
          const steps = 28;
          ctx.beginPath();
          let started = false;
          for (let s = 0; s <= steps; s++) {
            const u = (s / steps) * arcGrow;
            const v3 = slerpVec(hv, ankVec, u, 0.22);
            const pp = project(v3, rotY, rotX, cx, cy, R);
            if (pp.z > -0.1) {
              if (!started) { ctx.moveTo(pp.x, pp.y); started = true; }
              else ctx.lineTo(pp.x, pp.y);
            } else {
              started = false;
            }
          }
          ctx.strokeStyle = 'rgba(212, 175, 106, 0.48)';
          ctx.lineWidth = 1.3;
          ctx.stroke();

          // Animated golden data comet traveling along each arc into Ankara
          const cometT = ((now / 1550) + hIdx * 0.17) % 1;
          if (cometT <= arcGrow) {
            const cv = slerpVec(hv, ankVec, cometT, 0.22);
            const cp = project(cv, rotY, rotX, cx, cy, R);
            if (cp.z > 0) {
              const cg = ctx.createRadialGradient(cp.x, cp.y, 0.5, cp.x, cp.y, 7);
              cg.addColorStop(0, '#ffffff');
              cg.addColorStop(0.35, '#f3d799');
              cg.addColorStop(1, 'rgba(212, 175, 106, 0)');
              ctx.fillStyle = cg;
              ctx.beginPath();
              ctx.arc(cp.x, cp.y, 7, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Hub node + label when facing camera
          if (hp.z > 0.22) {
            ctx.fillStyle = '#f3d799';
            ctx.beginPath();
            ctx.arc(hp.x, hp.y, 2.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.font = '700 9px Inter, system-ui, sans-serif';
            ctx.fillStyle = `rgba(226, 232, 240, ${(hp.z * 0.78).toFixed(2)})`;
            ctx.fillText(hub.name, hp.x + 6, hp.y + 3);
          }
        });

        // 9. Ankara Multi-Ring Precision Target Lock + Lens Bloom
        if (ankP.z > 0.05) {
          const p1 = (now % 1400) / 1400;
          const p2 = ((now + 700) % 1400) / 1400;

          [p1, p2].forEach((pr) => {
            ctx.beginPath();
            ctx.arc(ankP.x, ankP.y, 6 + pr * 24, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(243, 215, 153, ${(0.75 * (1 - pr)).toFixed(2)})`;
            ctx.lineWidth = 1.6;
            ctx.stroke();
          });

          // Precision Crosshair on Ankara when locked (t > 0.45)
          if (t > 0.45) {
            const lockA = Math.min(1, (t - 0.45) / 0.25);
            ctx.strokeStyle = `rgba(243, 215, 153, ${(lockA * 0.75).toFixed(2)})`;
            ctx.lineWidth = 1;
            const arm = 16;
            ctx.beginPath();
            ctx.moveTo(ankP.x - arm, ankP.y); ctx.lineTo(ankP.x - 6, ankP.y);
            ctx.moveTo(ankP.x + 6, ankP.y); ctx.lineTo(ankP.x + arm, ankP.y);
            ctx.moveTo(ankP.x, ankP.y - arm); ctx.lineTo(ankP.x, ankP.y - 6);
            ctx.moveTo(ankP.x, ankP.y + 6); ctx.lineTo(ankP.x, ankP.y + arm);
            ctx.stroke();
          }

          // Core Gold Beacon + Bloom
          const bloom = ctx.createRadialGradient(ankP.x, ankP.y, 1, ankP.x, ankP.y, 22 + dive * 36);
          bloom.addColorStop(0, '#ffffff');
          bloom.addColorStop(0.25, '#f3d799');
          bloom.addColorStop(0.65, 'rgba(212, 175, 106, 0.28)');
          bloom.addColorStop(1, 'rgba(212, 175, 106, 0)');
          ctx.fillStyle = bloom;
          ctx.beginPath();
          ctx.arc(ankP.x, ankP.y, 22 + dive * 36, 0, Math.PI * 2);
          ctx.fill();

          ctx.font = '800 11px Inter, system-ui, sans-serif';
          ctx.fillStyle = '#f3d799';
          ctx.fillText('ANKARA · CB VIP', ankP.x + 16, ankP.y + 4);
        }

        if (t < 1 && !finished) {
          rafId = requestAnimationFrame(frame);
        } else {
          finish();
        }
      }

      rafId = requestAnimationFrame(frame);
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
