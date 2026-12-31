/* ==========================================================================
   NEXA DIGITAL — 3D GLOBAL ORBIT INTRO + VIP PRIVATE LOUNGE ENGINE
   Zero external CDN dependency, 60 FPS Canvas 3D Globe + Virtual Hospitality
   ========================================================================== */
(function () {
  'use strict';

  const REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WA_PHONE = '905324514008';

  /* ========================================================================
     1. 3D GLOBAL ORBIT INTRO ("Global Coldwell Banker Ağı -> Ankara")
     ======================================================================== */
  function play3DGlobeIntro(forceReplay) {
    const params = new URLSearchParams(window.location.search);
    const hasVipInvite = !!(params.get('vip') || params.get('proje'));
    const forceByUrl = params.get('intro') === '1';

    if (!forceReplay && !forceByUrl) {
      if (REDUCED_MOTION) return Promise.resolve();
      if (hasVipInvite) return Promise.resolve(); // VIP davet linkinde doğrudan odaya gir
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
        <div class="nxa-globe-hud">
          <div class="nxa-globe-eyebrow"><span class="dot"></span> COLDWELL BANKER GLOBAL AĞI → ANKARA</div>
          <h2 class="nxa-globe-title">Ankara Prestij Gayrimenkul Ekosistemi</h2>
          <p class="nxa-globe-sub">Yiğit Narin · Gayrimenkul Mühendisi &amp; CB VIP Ankara</p>
        </div>
        <button type="button" class="nxa-globe-skip" id="nxaGlobeSkipBtn">Geç →</button>
      `;
      document.body.appendChild(overlay);

      const canvas = overlay.querySelector('#nxaGlobeCanvas');
      const ctx = canvas.getContext('2d');
      let rafId = 0;
      let finished = false;

      function finish() {
        if (finished) return;
        finished = true;
        cancelAnimationFrame(rafId);
        overlay.classList.add('is-leaving');
        setTimeout(() => {
          try { overlay.remove(); } catch (_) {}
          resolve();
        }, 720);
      }

      overlay.querySelector('#nxaGlobeSkipBtn').addEventListener('click', finish);
      const onEsc = (e) => { if (e.key === 'Escape') { window.removeEventListener('keydown', onEsc); finish(); } };
      window.addEventListener('keydown', onEsc);

      // Cities in (lat, lng) degrees — golden network arcs converge on Ankara
      const ANKARA = { name: 'ANKARA', lat: 39.92, lng: 32.85 };
      const HUBS = [
        { name: 'NEW YORK', lat: 40.71, lng: -74.0 },
        { name: 'LONDON', lat: 51.51, lng: -0.12 },
        { name: 'PARIS', lat: 48.86, lng: 2.35 },
        { name: 'DUBAI', lat: 25.2, lng: 55.27 },
        { name: 'ISTANBUL', lat: 41.01, lng: 28.97 },
      ];

      // Precompute fibonacci sphere dots for subtle luxury globe texture
      const SPHERE_DOTS = [];
      const N_DOTS = 360;
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < N_DOTS; i++) {
        const y = 1 - (i / (N_DOTS - 1)) * 2;
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = goldenAngle * i;
        SPHERE_DOTS.push([Math.cos(theta) * r, y, Math.sin(theta) * r]);
      }

      function latLngToVec(latDeg, lngDeg) {
        const lat = (latDeg * Math.PI) / 180;
        const lng = (lngDeg * Math.PI) / 180;
        return [
          Math.cos(lat) * Math.sin(lng),
          Math.sin(lat),
          Math.cos(lat) * Math.cos(lng),
        ];
      }

      function project(vec, rotY, rotX, cx, cy, R) {
        // Rotate around Y
        const cy1 = Math.cos(rotY), sy1 = Math.sin(rotY);
        const x1 = vec[0] * cy1 - vec[2] * sy1;
        const z1 = vec[0] * sy1 + vec[2] * cy1;
        const y1 = vec[1];
        // Rotate around X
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
      const DURATION = 3500;
      const targetRotY = -(ANKARA.lng * Math.PI) / 180;
      const targetRotX = (ANKARA.lat * Math.PI) / 180 * 0.55;

      function frame(now) {
        const t = Math.min(1, (now - startTs) / DURATION);
        // Smooth ease-out cubic
        const ease = 1 - Math.pow(1 - t, 3);
        const w = window.innerWidth;
        const h = window.innerHeight;
        const cx = w / 2;
        const cy = h * 0.43;
        const baseR = Math.min(w, h) * 0.24;
        // Subtle zoom-in dive toward Ankara on final 35%
        const dive = t > 0.65 ? Math.pow((t - 0.65) / 0.35, 2) : 0;
        const R = baseR * (1 + dive * 0.48);

        const rotY = targetRotY - (1 - ease) * 1.65;
        const rotX = targetRotX * ease + 0.15 * (1 - ease);

        ctx.clearRect(0, 0, w, h);

        // Ambient golden halo behind globe
        const halo = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 1.55);
        halo.addColorStop(0, 'rgba(212, 175, 106, 0.18)');
        halo.addColorStop(0.55, 'rgba(26, 48, 92, 0.12)');
        halo.addColorStop(1, 'rgba(5, 9, 20, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 1.55, 0, Math.PI * 2);
        ctx.fill();

        // Globe core sphere
        const sphereGrad = ctx.createRadialGradient(cx - R * 0.28, cy - R * 0.28, R * 0.1, cx, cy, R);
        sphereGrad.addColorStop(0, '#16284c');
        sphereGrad.addColorStop(0.65, '#0a1326');
        sphereGrad.addColorStop(1, '#040812');
        ctx.fillStyle = sphereGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(212, 175, 106, 0.38)';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        // Fibonacci sphere surface dots
        for (let i = 0; i < SPHERE_DOTS.length; i++) {
          const p = project(SPHERE_DOTS[i], rotY, rotX, cx, cy, R);
          if (p.z > 0) {
            ctx.fillStyle = `rgba(148, 178, 224, ${(0.08 + p.z * 0.24).toFixed(2)})`;
            ctx.fillRect(p.x, p.y, 1.7, 1.7);
          }
        }

        // Golden arcs from global CB hubs -> Ankara
        const ankVec = latLngToVec(ANKARA.lat, ANKARA.lng);
        const ankP = project(ankVec, rotY, rotX, cx, cy, R);
        const arcProgress = Math.min(1, t / 0.72);

        HUBS.forEach((hub) => {
          const hv = latLngToVec(hub.lat, hub.lng);
          const hp = project(hv, rotY, rotX, cx, cy, R);
          if (hp.z > -0.25 && ankP.z > 0) {
            const midX = (hp.x + ankP.x) / 2;
            const midY = (hp.y + ankP.y) / 2 - R * 0.28;
            ctx.beginPath();
            ctx.moveTo(hp.x, hp.y);
            ctx.quadraticCurveTo(midX, midY, hp.x + (ankP.x - hp.x) * arcProgress, hp.y + (ankP.y - hp.y) * arcProgress);
            ctx.strokeStyle = 'rgba(212, 175, 106, 0.55)';
            ctx.lineWidth = 1.4;
            ctx.stroke();

            if (hp.z > 0) {
              ctx.fillStyle = '#ead7ad';
              ctx.beginPath();
              ctx.arc(hp.x, hp.y, 2.4, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        });

        // Pulsing Ankara Gold Beacon
        if (ankP.z > 0) {
          const pulse = (Math.sin(now / 190) + 1) / 2;
          ctx.beginPath();
          ctx.arc(ankP.x, ankP.y, 7 + pulse * 10, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(212, 175, 106, ${(0.7 - pulse * 0.5).toFixed(2)})`;
          ctx.lineWidth = 1.8;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(ankP.x, ankP.y, 4.2, 0, Math.PI * 2);
          ctx.fillStyle = '#f3d799';
          ctx.fill();

          ctx.font = '700 11px Inter, system-ui, sans-serif';
          ctx.fillStyle = '#f3d799';
          ctx.fillText('ANKARA · CB VIP', ankP.x + 11, ankP.y + 4);
        }

        if (t < 1 && !finished) {
          rafId = requestAnimationFrame(frame);
        } else {
          window.removeEventListener('resize', resize);
          window.removeEventListener('keydown', onEsc);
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

  // Expose public API for 3D map popups, hero CTA, or manual replay
  window.openNexaVipLounge = openVipLounge;
  window.closeNexaVipLounge = closeVipLounge;
  window.replayNexaGlobeIntro = () => play3DGlobeIntro(true);

  function boot() {
    play3DGlobeIntro(false);
    setTimeout(attachVipLoungeButtons, 900);
    setTimeout(attachVipLoungeButtons, 2600);
    checkVipInviteUrl();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
