/* ==========================================================================
   NEXA CINEMATIC LUXURY ENGINE v1 ("Ağırbaşlı Kurumsal Sinematik")
   1. Champagne-Gold Scroll Progress Hairline
   2. Adaptive GPU Tiering (prefers-reduced-motion / saveData / mobile guard)
   3. Lenis Inertial Smooth Scroll (Desktop only — preserves native mobile touch)
   4. GSAP 3 + ScrollTrigger + SplitText (100% Free Commercial — Restrained)
   5. Subtle Spotlight Border Pointer Tracker (Desktop only)
   6. MapLibre GL JS + OpenFreeMap 3D Ankara Architectural Map (Zero API Key)
      with 3D Extruded Buildings, Gold Project Pins & 3D flyTo() Sync
   ========================================================================== */
(function () {
  'use strict';

  const REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const IS_TOUCH = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const SAVE_DATA = !!(navigator.connection && navigator.connection.saveData);
  const LOW_MEM = typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 2;
  const CAN_HEAVY_MOTION = !REDUCED_MOTION && !SAVE_DATA && !LOW_MEM;

  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) return resolve();
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function loadCssOnce(href) {
    if (document.querySelector(`link[href="${href}"]`)) return;
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = href;
    document.head.appendChild(l);
  }

  /* ------------------------------------------------------------------------
     1. TOP CHAMPAGNE-GOLD SCROLL PROGRESS HAIRLINE
     ------------------------------------------------------------------------ */
  function initScrollProgress() {
    if (REDUCED_MOTION) return;
    let bar = document.getElementById('nexaScrollProgress');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'nexaScrollProgress';
      document.body.appendChild(bar);
    }
    let ticking = false;
    const update = () => {
      ticking = false;
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.min(1, Math.max(0, window.scrollY / max));
      bar.style.transform = `scaleX(${pct.toFixed(4)})`;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });
    update();
  }

  /* ------------------------------------------------------------------------
     2. SUBTLE SPOTLIGHT BORDER TRACKER (Desktop Fine Pointer Only)
     ------------------------------------------------------------------------ */
  function initSpotlightCards() {
    if (IS_TOUCH || REDUCED_MOTION) return;
    document.addEventListener('pointermove', (e) => {
      const card = e.target && e.target.closest ? e.target.closest('.nxa-service-card, .nx-eco-card, .ntm-card') : null;
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--nx-mx', `${(e.clientX - r.left).toFixed(1)}px`);
      card.style.setProperty('--nx-my', `${(e.clientY - r.top).toFixed(1)}px`);
    }, { passive: true });
  }

  /* ------------------------------------------------------------------------
     3. LENIS SMOOTH SCROLL + GSAP 3 / SPLITTEXT / SCROLLTRIGGER (Restrained)
     ------------------------------------------------------------------------ */
  async function initLenisAndGSAP() {
    if (!CAN_HEAVY_MOTION) return;
    try {
      // Load GSAP Core + ScrollTrigger + SplitText (100% free via jsDelivr)
      await loadScriptOnce('https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js');
      await Promise.all([
        loadScriptOnce('https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/ScrollTrigger.min.js'),
        loadScriptOnce('https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/SplitText.min.js'),
        !IS_TOUCH ? loadScriptOnce('https://cdn.jsdelivr.net/npm/lenis@1.1.20/dist/lenis.min.js') : Promise.resolve(),
      ]);

      if (!window.gsap) return;
      const gsap = window.gsap;
      if (window.ScrollTrigger) gsap.registerPlugin(window.ScrollTrigger);
      if (window.SplitText) gsap.registerPlugin(window.SplitText);

      // Desktop-only Lenis inertial scroll synced cleanly with GSAP ticker
      if (!IS_TOUCH && window.Lenis) {
        const lenis = new window.Lenis({
          duration: 1.05,
          easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
          smoothWheel: true,
          wheelMultiplier: 0.95,
          touchMultiplier: 1.2,
          prevent: (node) => {
            if (!node || !node.closest) return false;
            return !!node.closest(
              '#nexa3DMapShell, #mapContainer, #mapSidebar, .maplibregl-map, .leaflet-container, .nx-conv-modal, .nexa-telemetry-modal, .nxa-slide-drawer'
            );
          },
        });
        window.__nexaLenis = lenis;
        if (window.ScrollTrigger) {
          lenis.on('scroll', window.ScrollTrigger.update);
        }
        gsap.ticker.add((time) => {
          lenis.raf(time * 1000);
        });
        gsap.ticker.lagSmoothing(0);
      }

      // Restrained Editorial Hero Headline Entrance (0.75s, quiet luxury)
      const h1 = document.querySelector('h1.nx-kinetic');
      if (h1 && window.SplitText) {
        try {
          const split = new window.SplitText(h1, { type: 'words' });
          gsap.from(split.words, {
            y: 22,
            opacity: 0,
            duration: 0.72,
            stagger: 0.045,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          });
        } catch (_) {}
      }

      // Subtle Section Title & Service Card Reveals on Scroll (zero movement on prices/body)
      if (window.ScrollTrigger) {
        document.querySelectorAll('.section-header .section-title, .map-section-header .section-title').forEach((el) => {
          gsap.from(el, {
            y: 18,
            opacity: 0,
            duration: 0.65,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: el, start: 'top 88%', once: true },
          });
        });

        const serviceCards = document.querySelectorAll('.nxa-service-card');
        if (serviceCards.length) {
          gsap.from(serviceCards, {
            y: 20,
            opacity: 0,
            duration: 0.6,
            stagger: 0.08,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: serviceCards[0].parentElement, start: 'top 84%', once: true },
          });
        }
      }
    } catch (err) {
      // Fail silently — site remains 100% functional without CDN motion libs
      console.debug('[NEXA Cinematic] Motion init skipped:', err && err.message);
    }
  }

  /* ------------------------------------------------------------------------
     4. MAPLIBRE GL JS + OPENFREEMAP 3D ANKARA ARCHITECTURAL MAP
     ------------------------------------------------------------------------ */
  let map3d = null;
  let map3dInitialized = false;
  let is3DActive = false;
  let currentPitch = 54;

  function mount3DMapControls() {
    const flyBar = document.getElementById('nxaMapFlyBar');
    const mapContainer = document.getElementById('mapContainer');
    if (!flyBar || !mapContainer || document.getElementById('nxaMapModeSwitch')) return;

    // 1. Add sleek "3D Mimari / 2D Klasik" switcher right inside the Ankara Fly Bar
    const switcher = document.createElement('div');
    switcher.id = 'nxaMapModeSwitch';
    switcher.className = 'nxa-map-mode-switch';
    switcher.innerHTML = `
      <button type="button" class="nxa-map-mode-btn" id="btnMode3D" title="MapLibre WebGL 3D Ankara Binaları">
        <i class="fas fa-cube"></i> 3D Mimari
      </button>
      <button type="button" class="nxa-map-mode-btn active" id="btnMode2D" title="Klasik 2D Harita & POI Katmanları">
        <i class="fas fa-map"></i> 2D Klasik
      </button>
    `;
    flyBar.appendChild(switcher);

    // 2. Mount sibling 3D Map Shell right beside #mapContainer (data-lenis-prevent stops page scroll on map zoom)
    mapContainer.setAttribute('data-lenis-prevent', '');
    const mapSidebar = document.getElementById('mapSidebar');
    if (mapSidebar) mapSidebar.setAttribute('data-lenis-prevent', '');

    const shell = document.createElement('div');
    shell.id = 'nexa3DMapShell';
    shell.setAttribute('data-lenis-prevent', '');
    shell.innerHTML = `
      <div class="nxa-3d-hud">
        <span class="nxa-3d-badge"><span class="dot"></span> ANKARA 3D</span>
        <div class="nxa-3d-filter-group" id="nxa3dFilterGroup" role="group" aria-label="Portföy ve Proje Filtresi">
          <button type="button" class="nxa-3d-filter-btn active" data-kind="all">Tümü</button>
          <button type="button" class="nxa-3d-filter-btn is-port" data-kind="portfolio" id="nxa3dBtnPort"><i class="fas fa-home"></i> Portföy</button>
          <button type="button" class="nxa-3d-filter-btn" data-kind="project" id="nxa3dBtnProj"><i class="fas fa-building"></i> Projeler</button>
        </div>
        <button type="button" class="nxa-3d-cam-btn" id="nxa3dPitchBtn"><i class="fas fa-eye"></i> Kuşbakışı</button>
      </div>
      <div id="nexa3DMapCanvas"></div>
    `;
    mapContainer.parentNode.insertBefore(shell, mapContainer.nextSibling);

    const btn3D = document.getElementById('btnMode3D');
    const btn2D = document.getElementById('btnMode2D');

    async function setMapMode(mode) {
      is3DActive = mode === '3d';
      btn3D.classList.toggle('active', is3DActive);
      btn2D.classList.toggle('active', !is3DActive);
      shell.classList.toggle('active', is3DActive);
      mapContainer.style.display = is3DActive ? 'none' : '';

      if (is3DActive) {
        if (!map3dInitialized) {
          await initMapLibre3D();
        } else {
          syncSidebarForKind(current3DKind);
          if (map3d) setTimeout(() => map3d.resize(), 60);
        }
      } else {
        syncSidebarForKind('portfolio');
        const lfMap = window.nexaMap || window.map;
        if (lfMap && typeof lfMap.invalidateSize === 'function') {
          setTimeout(() => { try { lfMap.invalidateSize(true); } catch (_) {} }, 80);
          setTimeout(() => { try { lfMap.invalidateSize(true); } catch (_) {} }, 320);
        }
      }
    }

    btn3D.addEventListener('click', () => setMapMode('3d'));
    btn2D.addEventListener('click', () => setMapMode('2d'));

    document.getElementById('nxa3dPitchBtn').addEventListener('click', () => {
      if (!map3d) return;
      currentPitch = currentPitch > 10 ? 0 : 54;
      map3d.easeTo({ pitch: currentPitch, bearing: currentPitch > 10 ? -18 : 0, duration: 900 });
      document.getElementById('nxa3dPitchBtn').innerHTML =
        currentPitch > 10 ? '<i class="fas fa-eye"></i> Kuşbakışı' : '<i class="fas fa-cube"></i> 3D Açı';
    });

    // Portfolio vs Project filter buttons
    document.getElementById('nxa3dFilterGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('.nxa-3d-filter-btn');
      if (!btn) return;
      const kind = btn.getAttribute('data-kind') || 'all';
      document.querySelectorAll('.nxa-3d-filter-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      apply3DLayerFilter(kind);
    });

    // Sync left #mapSidebarItems click to fly directly to that listing's REAL coordinates in 3D!
    const sidebarItems = document.getElementById('mapSidebarItems');
    if (sidebarItems) {
      sidebarItems.addEventListener('click', (e) => {
        if (!is3DActive || !map3d) return;
        const item = e.target.closest('.map-listing-item');
        if (!item) return;
        const idx = parseInt(item.dataset.index, 10);
        const rec = portfolioMarkerRecords[idx];
        if (rec) {
          // Ensure portfolio layer is visible
          if (current3DKind === 'project') {
            const pBtn = document.getElementById('nxa3dBtnPort');
            if (pBtn) pBtn.click();
          }
          map3d.flyTo({ center: [rec.lng, rec.lat], zoom: 16.0, pitch: 54, bearing: -18, duration: 1400 });
          Object.values(portfolioMarkerRecords).forEach((r) => { if (r.popup && r.popup.isOpen()) r.popup.remove(); });
          rec.marker.togglePopup();
        }
      });
    }

    // Hook into existing window.flyNexaMap so Ankara corridor pills fly smoothly in 3D too!
    const origFly = window.flyNexaMap;
    window.flyNexaMap = function (lat, lng, zoom, btnEl) {
      if (btnEl && btnEl.parentElement) {
        btnEl.parentElement.querySelectorAll('.nxa-fly-pill').forEach((b) => b.classList.remove('active'));
        btnEl.classList.add('active');
      }
      if (!is3DActive && typeof origFly === 'function') {
        try { origFly(lat, lng, zoom, btnEl); } catch (_) {}
      }
      if (is3DActive && map3d) {
        const z3d = zoom <= 11 ? 11.4 : Math.max(zoom, 14.8);
        const p3d = zoom <= 11 ? 35 : 54;
        map3d.flyTo({
          center: [lng, lat],
          zoom: z3d,
          pitch: p3d,
          bearing: -18,
          duration: 1650,
          essential: true,
        });
      }
    };

    // Auto-activate 3D Architectural mode on capable desktops when user scrolls near #harita
    if (!IS_TOUCH && CAN_HEAVY_MOTION && 'IntersectionObserver' in window) {
      const haritaSec = document.getElementById('harita');
      if (haritaSec) {
        const obs = new IntersectionObserver((entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            obs.disconnect();
            setMapMode('3d');
          }
        }, { rootMargin: '320px 0px' });
        obs.observe(haritaSec);
      }
    }
  }

  async function initMapLibre3D() {
    map3dInitialized = true;
    const canvasEl = document.getElementById('nexa3DMapCanvas');
    if (!canvasEl) return;

    try {
      loadCssOnce('https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css');
      await loadScriptOnce('https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js');
      if (!window.maplibregl) return;

      map3d = new window.maplibregl.Map({
        container: 'nexa3DMapCanvas',
        style: 'https://tiles.openfreemap.org/styles/dark',
        center: [32.8541, 39.8925], // Çankaya / Atakule / Kavaklıdere
        zoom: 14.5,
        pitch: 54,
        bearing: -18,
        antialias: true,
        attributionControl: false,
        cooperativeGestures: IS_TOUCH,
      });

      map3d.addControl(new window.maplibregl.AttributionControl({ compact: true }), 'bottom-left');
      map3d.addControl(new window.maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

      map3d.on('load', async () => {
        // Insert 3D extruded buildings cleanly beneath place labels
        const layers = map3d.getStyle().layers || [];
        let labelLayerId;
        for (let i = 0; i < layers.length; i++) {
          if (layers[i].type === 'symbol' && layers[i].layout && layers[i].layout['text-field']) {
            labelLayerId = layers[i].id;
            break;
          }
        }

        if (!map3d.getSource('openfreemap-planet')) {
          map3d.addSource('openfreemap-planet', {
            type: 'vector',
            url: 'https://tiles.openfreemap.org/planet',
          });
        }

        if (!map3d.getLayer('nexa-3d-buildings')) {
          map3d.addLayer({
            id: 'nexa-3d-buildings',
            source: 'openfreemap-planet',
            'source-layer': 'building',
            type: 'fill-extrusion',
            minzoom: 13.2,
            paint: {
              'fill-extrusion-color': [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'render_height'], ['get', 'height'], 12],
                0, '#162033',
                25, '#24324a',
                60, '#3b4a63',
                120, '#8a7243'
              ],
              'fill-extrusion-height': ['coalesce', ['get', 'render_height'], ['get', 'height'], 14],
              'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], ['get', 'min_height'], 0],
              'fill-extrusion-opacity': 0.88,
            },
          }, labelLayerId);
        }

        await populate3DMarkers();
        map3d.on('zoomend', schedule3DClustering);
        map3d.on('moveend', schedule3DClustering);
      });
    } catch (err) {
      console.warn('[NEXA 3D Map] Fallback to 2D:', err);
      const btn2D = document.getElementById('btnMode2D');
      if (btn2D) btn2D.click();
    }
  }

  /* Exact real-world coordinates for Ankara neighborhoods + out-of-city projects (NO fake piling in Çankaya!) */
  const REAL_DISTRICT_COORDS = [
    ['esenboga', [40.1281, 32.9951]], ['cubuk', [40.1450, 33.0120]],
    ['saray', [40.0565, 32.8835]], ['pursaklar', [40.0390, 32.9020]],
    ['yukariyurtcu', [39.8625, 32.5780]], ['yapracik', [39.8490, 32.5620]], ['turkuaz', [39.8680, 32.5960]],
    ['yasamkent', [39.8690, 32.6650]], ['baglica', [39.8995, 32.6420]],
    ['cakirlar', [39.9745, 32.7280]], ['bati sitesi', [39.9610, 32.7240]], ['mehmet akif ersoy', [39.9680, 32.7850]],
    ['yenikent', [40.0080, 32.5150]], ['sincan', [39.9720, 32.5810]],
    ['kizilcasar', [39.8120, 32.7420]], ['incek', [39.8188, 32.7165]], ['golbasi', [39.7940, 32.8060]],
    ['beytepe', [39.8682, 32.7325]], ['oran', [39.8485, 32.8380]], ['dikmen', [39.8740, 32.8450]],
    ['cinnah', [39.8935, 32.8588]], ['kavaklidere', [39.9035, 32.8605]], ['atakule', [39.8861, 32.8560]],
    ['cukurambar', [39.9040, 32.8095]], ['mustafa kemal', [39.9125, 32.7940]], ['cayyolu', [39.8840, 32.6880]],
    ['umitkoy', [39.8980, 32.7040]], ['eryaman', [39.9740, 32.6250]], ['etimesgut', [39.9460, 32.6680]],
    ['yenimahalle', [39.9650, 32.8120]],
    // Out-of-Ankara real cities (so they sit in their true city, never dumped on Çankaya!)
    ['eskisehir', [39.7667, 30.5256]], ['odunpazari', [39.7667, 30.5256]],
    ['kirikkale', [39.8468, 33.4800]], ['yahsihan', [39.8468, 33.4800]],
    ['alanya', [36.6250, 31.7750]], ['avsallar', [36.6250, 31.7750]],
    ['bodrum', [37.1365, 27.3420]], ['gundogan', [37.1365, 27.3420]], ['yalikavak', [37.1060, 27.2920]],
  ];

  const all3DMarkerRecords = [];
  const portfolioMarkerRecords = {};
  const projectMarkerRecords = [];
  let activeClusterMarkers = [];
  let current3DKind = 'all';
  let origSidebarTitleHtml = null;
  let origSidebarCountText = null;
  let clusterRafPending = false;

  function clearClusterMarkers() {
    activeClusterMarkers.forEach((m) => { try { m.remove(); } catch (_) {} });
    activeClusterMarkers = [];
  }

  function schedule3DClustering() {
    if (clusterRafPending || !map3d || !is3DActive) return;
    clusterRafPending = true;
    requestAnimationFrame(() => {
      clusterRafPending = false;
      update3DMarkerClustering();
    });
  }

  function update3DMarkerClustering() {
    if (!map3d || !window.maplibregl) return;
    clearClusterMarkers();

    const z = map3d.getZoom();
    // 3-Tier Dynamic LOD:
    // z < 11.4  -> Geniş görünüm: 74px kümeleme + tekil kartlar mini pill
    // 11.4..13  -> Orta görünüm:  50px kümeleme + tekil kartlar orta kart
    // z >= 13.0 -> Yakın görünüm: kümeleme kapalı, tüm kartlar tam boy 3D lüks kart
    const clusterRadiusPx = z < 11.4 ? 74 : (z < 13.0 ? 50 : 0);
    const lodClass = z < 11.4 ? 'is-lod-mini' : (z < 13.0 ? 'is-lod-mid' : '');

    const eligible = [];
    all3DMarkerRecords.forEach((rec) => {
      rec.el.classList.remove('is-lod-mini', 'is-lod-mid');
      const matchKind = current3DKind === 'all' || rec.kind === current3DKind;
      if (!matchKind) {
        rec.el.style.display = 'none';
        return;
      }
      if (clusterRadiusPx <= 0) {
        rec.el.style.display = 'inline-flex';
        return;
      }
      const pt = map3d.project([rec.lng, rec.lat]);
      eligible.push({ rec, x: pt.x, y: pt.y, clustered: false });
    });

    if (clusterRadiusPx <= 0) return;

    const r2 = clusterRadiusPx * clusterRadiusPx;
    for (let i = 0; i < eligible.length; i++) {
      const a = eligible[i];
      if (a.clustered) continue;

      const group = [a];
      a.clustered = true;

      for (let j = i + 1; j < eligible.length; j++) {
        const b = eligible[j];
        if (b.clustered) continue;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        if (dx * dx + dy * dy <= r2) {
          b.clustered = true;
          group.push(b);
        }
      }

      if (group.length === 1) {
        if (lodClass) a.rec.el.classList.add(lodClass);
        a.rec.el.style.display = 'inline-flex';
      } else {
        // Hide overlapping individual cards and render 1 clean interactive cluster pill
        let sumLat = 0, sumLng = 0, portCnt = 0, projCnt = 0;
        const areaFreq = {};
        group.forEach((g) => {
          g.rec.el.style.display = 'none';
          if (g.rec.popup && g.rec.popup.isOpen()) g.rec.popup.remove();
          sumLat += g.rec.lat;
          sumLng += g.rec.lng;
          if (g.rec.kind === 'portfolio') portCnt += 1;
          else projCnt += 1;
          const parts = (g.rec.subtitle || 'Ankara').split(/[·,]/).map((s) => s.trim()).filter(Boolean);
          // Skip room/area specs like "3+1", "150 m2(brüt)" and pick real neighborhood/district name
          const areaRaw = parts.find((p) => !/^\d+(\.\d+)?\s*\+\s*\d|m2|m²|brüt|net/i.test(p)) || parts[parts.length - 1] || 'Ankara';
          if (areaRaw && areaRaw.length <= 24) {
            areaFreq[areaRaw] = (areaFreq[areaRaw] || 0) + 1;
          }
        });

        const avgLat = sumLat / group.length;
        const avgLng = sumLng / group.length;
        const topArea = Object.entries(areaFreq).sort((x, y) => y[1] - x[1])[0]?.[0] || 'Ankara';
        const isOnlyPortfolio = portCnt > 0 && projCnt === 0;
        const subTxt = projCnt > 0 && portCnt > 0
          ? `${projCnt} Proje · ${portCnt} Portföy`
          : (isOnlyPortfolio ? 'VIP Portföy · Yakınlaş' : 'Prestij Proje · Yakınlaş');

        const cEl = document.createElement('div');
        cEl.className = `nxa-3d-cluster${isOnlyPortfolio ? ' is-portfolio-cluster' : ''}`;
        cEl.title = `${topArea} (${group.length} kayıt) — açmak için tıklayın`;
        cEl.innerHTML = `
          <span class="nxa-3d-cluster-count">${group.length}</span>
          <div class="nxa-3d-cluster-info">
            <span class="nxa-3d-cluster-label">${topArea}</span>
            <span class="nxa-3d-cluster-sub">${subTxt}</span>
          </div>
        `;

        cEl.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const b = new window.maplibregl.LngLatBounds();
          group.forEach((g) => b.extend([g.rec.lng, g.rec.lat]));
          const targetZoom = Math.min(15.2, Math.max(z + 2.3, 13.4));
          const sw = b.getSouthWest();
          const ne = b.getNorthEast();
          const span = Math.abs(ne.lng - sw.lng) + Math.abs(ne.lat - sw.lat);
          if (span < 0.002) {
            map3d.flyTo({ center: [avgLng, avgLat], zoom: targetZoom, pitch: 52, duration: 900, essential: true });
          } else {
            map3d.fitBounds(b, { padding: 95, maxZoom: targetZoom, pitch: 50, duration: 950, essential: true });
          }
        });

        const cMarker = new window.maplibregl.Marker({ element: cEl })
          .setLngLat([avgLng, avgLat])
          .addTo(map3d);
        activeClusterMarkers.push(cMarker);
      }
    }
  }

  function syncSidebarForKind(kind) {
    const sidebar = document.getElementById('mapSidebar');
    const portListEl = document.getElementById('mapSidebarItems');
    const countEl = document.getElementById('mapSidebarCount');
    const titleEl = sidebar ? sidebar.querySelector('.map-sidebar-header h3') : null;
    if (!sidebar || !portListEl) return;

    if (origSidebarTitleHtml === null && titleEl) origSidebarTitleHtml = titleEl.innerHTML;
    if (origSidebarCountText === null && countEl && countEl.textContent && !countEl.textContent.includes('Yükleniyor')) {
      origSidebarCountText = countEl.textContent;
    }

    let projListEl = document.getElementById('mapSidebarProjects');
    if (!projListEl) {
      projListEl = document.createElement('div');
      projListEl.id = 'mapSidebarProjects';
      projListEl.style.display = 'none';
      portListEl.parentNode.insertBefore(projListEl, portListEl.nextSibling);

      projListEl.addEventListener('click', (e) => {
        const item = e.target.closest('.map-project-item');
        if (!item) return;
        const pIdx = parseInt(item.dataset.pindex, 10);
        const rec = projectMarkerRecords[pIdx];
        if (!rec || !map3d) return;
        projListEl.querySelectorAll('.map-project-item').forEach((el) => el.classList.remove('active'));
        item.classList.add('active');
        all3DMarkerRecords.forEach((r) => { if (r.popup && r.popup.isOpen()) r.popup.remove(); });
        map3d.flyTo({ center: [rec.lng, rec.lat], zoom: 15.6, pitch: 54, bearing: -18, duration: 1350 });
        rec.marker.togglePopup();
      });
    }

    const showProjects = is3DActive && kind === 'project';
    portListEl.style.display = showProjects ? 'none' : '';
    projListEl.style.display = showProjects ? 'block' : 'none';

    if (showProjects) {
      if (titleEl) titleEl.innerHTML = '<i class="fas fa-building" style="color:var(--gold);margin-right:8px;"></i>Prestij Projeler';
      if (countEl) countEl.textContent = `${projectMarkerRecords.length} seçkin proje`;
    } else {
      if (titleEl && origSidebarTitleHtml) titleEl.innerHTML = origSidebarTitleHtml;
      if (countEl && origSidebarCountText) countEl.textContent = origSidebarCountText;
    }
  }

  function renderProjectsSidebar() {
    syncSidebarForKind(current3DKind);
    const projListEl = document.getElementById('mapSidebarProjects');
    if (!projListEl) return;
    const FALLBACK_IMG = 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=240&q=70';
    projListEl.innerHTML = projectMarkerRecords.map((rec, idx) => `
      <div class="map-listing-item map-project-item" data-pindex="${idx}">
        <img class="map-listing-thumb" src="${rec.img || FALLBACK_IMG}" alt="${(rec.title || '').replace(/"/g, '')}" loading="lazy" onerror="this.src='${FALLBACK_IMG}'" />
        <div class="map-listing-info">
          <div class="map-listing-title">${rec.title}</div>
          <div class="map-listing-price" style="color:#d4af6a;">${rec.priceLabel || 'Lansman'}</div>
          <div class="map-listing-meta">
            <span class="map-listing-badge" style="background:rgba(212,175,106,0.18);color:#ead7ad;border:1px solid rgba(212,175,106,0.35);">PROJE</span>
            <span>${rec.subtitle || 'Ankara'}</span>
          </div>
        </div>
      </div>
    `).join('');
  }

  function normTr(s) {
    return (s || '').toLocaleLowerCase('tr-TR')
      .replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u')
      .replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c');
  }

  function resolveProjectRealCoords(p, localSlotMap) {
    const hay = normTr([p.mahalle, p.ilce, p.location_full, p.location, p.name, p.title].filter(Boolean).join(' '));
    for (const [key, coords] of REAL_DISTRICT_COORDS) {
      if (hay.includes(key)) {
        const slot = (localSlotMap[key] = (localSlotMap[key] || 0) + 1) - 1;
        if (slot === 0) return coords;
        const ang = (slot * 137.5) * (Math.PI / 180);
        const r = 0.0028 + Math.floor(slot / 6) * 0.0018;
        return [coords[0] + Math.sin(ang) * r, coords[1] + Math.cos(ang) * r];
      }
    }
    // If project has no verified neighborhood/district, skip placing a fake coordinate
    return null;
  }

  function apply3DLayerFilter(kind) {
    current3DKind = kind;
    syncSidebarForKind(kind);
    const visibleCoords = [];
    all3DMarkerRecords.forEach((rec) => {
      const show = kind === 'all' || rec.kind === kind;
      rec.el.style.display = show ? 'inline-flex' : 'none';
      if (!show && rec.popup && rec.popup.isOpen()) rec.popup.remove();
      // Keep Ankara bounds calculation focused on Ankara (lat 39.5–40.4, lng 32.2–33.3)
      if (show && rec.lat > 39.5 && rec.lat < 40.4 && rec.lng > 32.2 && rec.lng < 33.3) {
        visibleCoords.push([rec.lng, rec.lat]);
      }
    });
    if (map3d && visibleCoords.length >= 2) {
      const bounds = visibleCoords.reduce(
        (b, c) => b.extend(c),
        new window.maplibregl.LngLatBounds(visibleCoords[0], visibleCoords[0])
      );
      map3d.fitBounds(bounds, {
        padding: { top: 85, bottom: 65, left: 70, right: 70 },
        maxZoom: 12.6,
        pitch: currentPitch,
        duration: 1050,
      });
    }
    schedule3DClustering();
  }

  async function populate3DMarkers() {
    if (!map3d || !window.maplibregl) return;
    const [projRes, listRes] = await Promise.allSettled([
      fetch('/api/projects').then((r) => (r.ok ? r.json() : [])),
      (typeof window.nexaGetListings === 'function'
        ? window.nexaGetListings()
        : fetch('/api/listings').then((r) => (r.ok ? r.json() : []))),
    ]);

    const projects = projRes.status === 'fulfilled'
      ? (Array.isArray(projRes.value) ? projRes.value : (projRes.value.data || projRes.value.projects || []))
      : [];
    const listings = listRes.status === 'fulfilled'
      ? (Array.isArray(listRes.value) ? listRes.value : (listRes.value.data || listRes.value.listings || []))
      : [];

    const FALLBACK_IMG = 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=240&q=70';

    function addCardMarker({ kind, idx, lat, lng, img, badge, value, popupMeta, title, subtitle, detailHref, isSatilik }) {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const el = document.createElement('div');
      el.className = `nxa-3d-card ${kind === 'portfolio' ? 'is-portfolio' : 'is-project'}${isSatilik ? ' is-satilik' : ''}`;
      el.setAttribute('data-kind', kind);
      el.innerHTML = `
        <img class="nxa-3d-card-thumb" src="${img || FALLBACK_IMG}" alt="" loading="lazy" onerror="this.src='${FALLBACK_IMG}'" />
        <div class="nxa-3d-card-info">
          <span class="nxa-3d-card-badge">${badge}</span>
          <span class="nxa-3d-card-val">${value.length > 17 ? value.slice(0, 16) + '…' : value}</span>
        </div>
      `;

      const waText = encodeURIComponent(`Merhaba Yiğit Bey, 3D Ankara haritasında incelediğim "${title}" (${subtitle}) hakkında detaylı bilgi alabilir miyim?`);
      const metaLine = popupMeta || value;
      const safePayload = JSON.stringify({
        title, price: metaLine, location: subtitle, img: img || FALLBACK_IMG, href: detailHref, kind
      }).replace(/'/g, '&#39;').replace(/"/g, '&quot;');
      const popupHtml = `
        <img class="nxa-3d-pop-img" src="${img || FALLBACK_IMG}" alt="${title.replace(/"/g, '')}" onerror="this.style.display='none'" />
        <div class="nxa-3d-pop-tag">${kind === 'portfolio' ? 'VIP PORTFÖY' : 'PRESTİJ PROJE'} • ${subtitle}</div>
        <div class="nxa-3d-pop-title">${title}</div>
        <div class="nxa-3d-pop-meta">${metaLine}</div>
        <div class="nxa-3d-pop-actions">
          <a class="nxa-3d-pop-btn" href="javascript:void(0)" onclick="if(window.openNexaVipLounge){window.openNexaVipLounge(JSON.parse(this.dataset.vip));}" data-vip="${safePayload}">VIP Oda</a>
          <a class="nxa-3d-pop-btn sec" href="${detailHref}" ${detailHref.startsWith('http') ? 'target="_blank" rel="noopener"' : ''}>İncele</a>
          <a class="nxa-3d-pop-btn sec" href="https://wa.me/905324514008?text=${waText}" target="_blank" rel="noopener">WA</a>
        </div>
      `;

      const popup = new window.maplibregl.Popup({ offset: 24, closeButton: true, maxWidth: '280px' }).setHTML(popupHtml);
      const marker = new window.maplibregl.Marker({ element: el })
        .setLngLat([lng, lat])
        .setPopup(popup)
        .addTo(map3d);

      // Tekil karta uzak zoomda tıklanınca akıcı şekilde yaklaşarak 3D binalarla birlikte aç
      el.addEventListener('click', () => {
        if (map3d && map3d.getZoom() < 13.0) {
          map3d.easeTo({ center: [lng, lat], zoom: 13.8, pitch: 52, duration: 850, essential: true });
        }
      });

      const rec = { kind, idx, lat, lng, el, marker, popup, img, title, subtitle, priceLabel: value };
      all3DMarkerRecords.push(rec);
      if (kind === 'portfolio' && typeof idx === 'number') {
        portfolioMarkerRecords[idx] = rec;
      } else if (kind === 'project') {
        projectMarkerRecords.push(rec);
      }
    }

    // 1. Live VIP Portfolio Listings (ONLY exact real lat/lng from /api/listings!)
    let portCount = 0;
    listings.forEach((l, i) => {
      const lat = parseFloat(l.lat ?? l.latitude);
      const lng = parseFloat(l.lng ?? l.lon ?? l.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      portCount += 1;
      const isSat = (l.type || '').toLowerCase().includes('sat');
      const price = l.price_formatted || l.price || 'Portföy';
      const meta = [l.rooms, l.area, l.district || l.location].filter(Boolean).join(' · ') || 'Ankara';
      addCardMarker({
        kind: 'portfolio',
        idx: i,
        lat, lng,
        img: l.img || l.image || l.thumbnail,
        badge: isSat ? 'PORTFÖY · SATILIK' : 'PORTFÖY · KİRALIK',
        value: price,
        title: l.title || 'VIP Portföy',
        subtitle: meta,
        detailHref: l.link || l.url || '/ilanlar',
        isSatilik: isSat,
      });
    });

    // 2. Prestige Projects (mapped to their REAL neighborhood/district, never fake Çankaya pile!)
    const localSlotMap = {};
    let projCount = 0;
    projects.forEach((p) => {
      const name = (p.name || p.title || '').trim();
      if (!name) return;
      let lat = parseFloat(p.lat ?? p.latitude);
      let lng = parseFloat(p.lng ?? p.lon ?? p.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        const resolved = resolveProjectRealCoords(p, localSlotMap);
        if (!resolved) return;
        [lat, lng] = resolved;
      }
      projCount += 1;
      const dist = [p.mahalle, p.ilce].filter(Boolean).join(', ') || p.location || 'Ankara';
      const slug = p.slug || p.id || '';
      const pPrice = p.price_display || p.price || 'Lansman';
      addCardMarker({
        kind: 'project',
        lat, lng,
        img: p.thumbnail || p.image || p.drive_thumbnail,
        badge: 'PROJE',
        value: name,
        popupMeta: pPrice,
        title: name,
        subtitle: dist,
        detailHref: slug ? `/proje/${encodeURIComponent(slug)}` : '/sunum',
        isSatilik: false,
      });
      if (projectMarkerRecords.length) {
        projectMarkerRecords[projectMarkerRecords.length - 1].priceLabel = pPrice;
      }
    });

    const btnPort = document.getElementById('nxa3dBtnPort');
    const btnProj = document.getElementById('nxa3dBtnProj');
    if (btnPort) btnPort.innerHTML = `<i class="fas fa-home"></i> Portföy (${portCount})`;
    if (btnProj) btnProj.innerHTML = `<i class="fas fa-building"></i> Projeler (${projCount})`;

    renderProjectsSidebar();

    // Frame active Ankara portfolio + projects cleanly
    apply3DLayerFilter('all');
  }

  /* Global Escape Key Guard (closes Taksit Simulator & Ofis Tara modals cleanly) + Counter Safety */
  function initUxBugGuards() {
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      ['nxSimModalOverlay', 'nxOfficeScanOverlay'].forEach((id) => {
        const el = document.getElementById(id);
        if (el && el.classList.contains('open')) el.classList.remove('open');
      });
    });

    // Ensure .counter[data-target] elements never remain stuck at 0+
    const counters = document.querySelectorAll('.counter[data-target]');
    if (counters.length) {
      const revealCounters = () => {
        counters.forEach((el) => {
          const target = parseInt(el.getAttribute('data-target'), 10);
          if (!Number.isFinite(target) || target <= 0) return;
          if (parseInt(el.textContent, 10) === target) return;
          el.textContent = String(target);
        });
      };
      if ('IntersectionObserver' in window) {
        const obs = new IntersectionObserver((entries) => {
          entries.forEach((en) => {
            if (en.isIntersecting) {
              const target = parseInt(en.target.getAttribute('data-target'), 10);
              if (Number.isFinite(target) && target > 0) en.target.textContent = String(target);
              obs.unobserve(en.target);
            }
          });
        }, { threshold: 0.05 });
        counters.forEach((c) => obs.observe(c));
      } else {
        revealCounters();
      }
      // Guarantee non-zero after 3s even if user jumped via anchor
      setTimeout(revealCounters, 3000);
    }
  }

  function boot() {
    initScrollProgress();
    initSpotlightCards();
    initUxBugGuards();
    mount3DMapControls();
    // Defer Lenis/GSAP slightly after first paint so LCP is never blocked
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(initLenisAndGSAP, { timeout: 1200 });
    } else {
      setTimeout(initLenisAndGSAP, 350);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
