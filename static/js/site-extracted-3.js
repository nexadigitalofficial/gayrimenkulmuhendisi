/* ══ DEĞERLEME MODAL ════════════════════════════════════════════════════ */
  (function(){
    function esc(s){ return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

    window.openValModal = function(){
      document.getElementById('val-overlay').classList.add('open');
      document.body.style.overflow = 'hidden';
      document.getElementById('val-loading-state').style.display = 'flex';
      document.getElementById('val-content').style.display = 'none';
    };

    window.closeValModal = function(){
      document.getElementById('val-overlay').classList.remove('open');
      document.body.style.overflow = '';
    };

    document.getElementById('val-overlay').addEventListener('click', function(e){
      if(e.target === document.getElementById('val-overlay')) closeValModal();
    });

    document.addEventListener('keydown', function(e){
      if(e.key === 'Escape') closeValModal();
    });

    window.showValuationReport = function(report){
      if(!report){ closeValModal(); return; }
      const pr  = report.price_range       || {};
      const na  = report.neighborhood_analysis || {};
      const inv = report.investment_score  || {};
      const mc  = report.market_comparison || {};
      const kf  = report.key_factors       || [];
      const tips= report.valuation_tips    || [];
      const src = report.web_sources       || [];

      // Score ring
      const score = inv.score || 0;
      const max   = inv.max   || 10;
      const pct   = score / max;
      const r = 22, cx = 28, cy = 28;
      const circ = 2 * Math.PI * r;
      const dash = circ * pct;
      const ringColor = pct >= 0.7 ? '#3fb950' : pct >= 0.4 ? '#ff9500' : '#f0624c';

      // Trend
      const trend     = (na.trend || '').toLowerCase();
      const trendClass= trend.includes('yük') ? 'up' : trend.includes('dü') ? 'down' : 'flat';
      const trendIcon = trendClass === 'up' ? '↑' : trendClass === 'down' ? '↓' : '→';

      const html = `
<div class="val-section">
  <div class="val-section-title">Tahmini Değer</div>
  <div class="val-price-card">
    <div class="val-price-item"><div class="label">Minimum</div><div class="value">${esc(pr.min)}</div></div>
    <div class="val-price-item avg"><div class="label">Ortalama</div><div class="value">${esc(pr.average)}</div></div>
    <div class="val-price-item"><div class="label">Maksimum</div><div class="value">${esc(pr.max)}</div></div>
  </div>
  <div class="val-sqm-row">
    <div class="val-sqm-chip">m² min: ${esc(pr.per_sqm_min)}</div>
    <div class="val-sqm-chip">m² max: ${esc(pr.per_sqm_max)}</div>
    ${report.generated_at ? `<div class="val-sqm-chip">Tarih: ${esc(report.generated_at)}</div>` : ''}
  </div>
</div>

<div class="val-section">
  <div class="val-section-title">Yatırım Skoru</div>
  <div class="val-score-row">
    <div class="val-score-ring">
      <svg viewBox="0 0 56 56">
        <circle cx="${cx}" cy="${cy}" r="${r}" stroke="#21262d" stroke-width="5"/>
        <circle cx="${cx}" cy="${cy}" r="${r}" stroke="${ringColor}" stroke-width="5"
          stroke-dasharray="${dash.toFixed(1)} ${circ.toFixed(1)}" stroke-linecap="round"
          style="transform-origin:center;transform:rotate(-90deg)"/>
      </svg>
      <div class="val-score-num">${score}</div>
    </div>
    <div class="val-score-info">
      <div class="score-label">${esc(inv.label)} <span style="color:#6e7681;font-weight:400;font-size:.8rem">(${score}/${max})</span></div>
      <div class="label">${esc(inv.reasoning)}</div>
    </div>
  </div>
</div>

<div class="val-section">
  <div class="val-section-title">Mahalle Analizi</div>
  <div class="val-trend-badge ${trendClass}">${trendIcon} ${esc((na.trend||'').charAt(0).toUpperCase()+(na.trend||'').slice(1))}</div>
  <p style="font-size:.85rem;color:#8b949e;margin:0 0 12px;line-height:1.6">${esc(na.trend_detail)}</p>
  <div class="val-pros-cons">
    <div class="val-list-card pros">
      <div class="list-title">Avantajlar</div>
      <ul>${(na.pros||[]).map(p=>`<li>${esc(p)}</li>`).join('')}</ul>
    </div>
    <div class="val-list-card cons">
      <div class="list-title">Dezavantajlar</div>
      <ul>${(na.cons||[]).map(c=>`<li>${esc(c)}</li>`).join('')}</ul>
    </div>
  </div>
</div>

${kf.length ? `
<div class="val-section">
  <div class="val-section-title">Kilit Etkenler</div>
  <div class="val-factors">
    ${kf.map(f=>`
    <div class="val-factor">
      <div class="val-factor-dot ${esc(f.impact)}"></div>
      <div><div class="f-name">${esc(f.factor)}</div><div class="f-detail">${esc(f.detail)}</div></div>
    </div>`).join('')}
  </div>
</div>` : ''}

${tips.length ? `
<div class="val-section">
  <div class="val-section-title">Tavsiyeler</div>
  <div class="val-tips">${tips.map(t=>`<div class="val-tip">${esc(t)}</div>`).join('')}</div>
</div>` : ''}

${src.length ? `
<div class="val-section">
  <div class="val-section-title">Kaynak Siteler</div>
  <div class="val-sources">${src.map(s=>`<span class="val-source-chip">${esc(s)}</span>`).join('')}</div>
</div>` : ''}

<div class="val-section">
  <div class="val-section-title">Özet &amp; Öneri</div>
  <div class="val-summary">${esc(report.executive_summary)}</div>
</div>

<div class="val-cta-box" style="margin:20px 0 16px;padding:18px 22px;border-radius:14px;background:linear-gradient(135deg,rgba(217,119,6,0.18),rgba(13,17,23,0.95));border:1px solid rgba(217,119,6,0.45);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px;">
  <div style="flex:1;min-width:240px;">
    <div style="font-weight:700;color:#f3ba2f;font-size:0.95rem;display:flex;align-items:center;gap:8px;">
      <i class="fas fa-certificate" style="color:#f3ba2f;"></i> Resmi SPK Lisanslı Yerinde Değerleme
    </div>
    <div style="font-size:0.82rem;color:#c9d1d9;margin-top:4px;line-height:1.5;">
      Yiğit Narin &amp; Coldwell Banker CB VIP ile mülkünüze özel şerefiye, kat, cephe ve resmi tapu rayiç analizini içeren tam kapsamlı ekspertiz raporu alın.
    </div>
  </div>
  <a href="https://wa.me/905324514008?text=Merhaba%20Yi%C4%9Fit%20Bey,%20web%20sitenizden%20ald%C4%B1%C4%9F%C4%B1m%20de%C4%9Ferleme%20raporu%20i%C3%A7in%20g%C3%B6r%C3%BC%C5%9Fmek%20istiyorum." target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:8px;background:#25d366;color:#0b141a;font-weight:700;font-size:0.85rem;padding:12px 20px;border-radius:10px;text-decoration:none;box-shadow:0 4px 15px rgba(37,211,102,0.3);transition:all 0.2s;">
    <i class="fab fa-whatsapp" style="font-size:1.15rem;"></i> Danışmanla WhatsApp'tan Görüş
  </a>
</div>

<div class="val-disclaimer">${esc(report.disclaimer)}</div>
      `;

      document.getElementById('val-loading-state').style.display = 'none';
      const c = document.getElementById('val-content');
      c.innerHTML = html;
      c.style.display = 'block';
    };


    // ── 3D Card Hover Tilt Effect ──
    if (window.innerWidth > 968) {
      document.querySelectorAll('.card, .video-card').forEach(card => {
        card.addEventListener('mousemove', e => {
          const rect = card.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          const xc = rect.width / 2;
          const yc = rect.height / 2;
          const angleX = (yc - y) / 14;
          const angleY = (x - xc) / 14;
          card.style.transform = `perspective(1000px) rotateX(${angleX}deg) rotateY(${angleY}deg) scale(1.02)`;
        });
        card.addEventListener('mouseleave', () => {
          card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale(1)';
        });
      });
    }

    // ── Parallax Scroll Hero ──
    window.addEventListener('scroll', () => {
      const scrolled = window.pageYOffset;
      const heroVideo = document.querySelector('.hero-video');
      if (heroVideo) {
        heroVideo.style.transform = `translate(-50%, calc(-50% + ${scrolled * 0.35}px))`;
      }
    });

    // ═══════════════════════════════════════════════════════════════════════════
    // 7-DAY DYNAMIC HERO SHOWCASE ROTATOR ENGINE (7 Gün 7 Prestij Projesi)
    // ═══════════════════════════════════════════════════════════════════════════
    const HERO_DAILY_SHOWCASES = [
      {
        dayIndex: 0,
        dayName: 'Pazartesi',
        theme: 'Lansman & Sanayi Üssü',
        title: 'ANKAPORT SARAY',
        projectId: 'cbvip-prj-2',
        tagline: "Ankara'nın Yeni Sanayi & Ticaret Üssü",
        hook: 'Kazan-Saray aksında lojistik & üretimde yüksek kira çarpanı ve lansman avantajı.',
        videoSrc: '/static/videos/hero/hero_day_0_ankaport.mp4',
        drivePreview: 'https://drive.google.com/file/d/1WSDKDp9hXnwXxImAtrwNdZo0LsB61L0A/preview'
      },
      {
        dayIndex: 1,
        dayName: 'Salı',
        theme: 'Kule Rezidans & Karma Yaşam',
        title: 'S POINT VIP SARAY',
        projectId: 'cbvip-prj-11',
        tagline: 'Modern Mimari & Yüksek Şerefiye',
        hook: 'Konsept ticari & rezidans karması ile geleceğin yatırım vizyonunu keşfedin.',
        videoSrc: '/static/videos/hero/hero_day_1_spoint.mp4',
        drivePreview: 'https://drive.google.com/file/d/1HwwTGgSVLEshambTcvwpWVXe7CekXLga/preview'
      },
      {
        dayIndex: 2,
        dayName: 'Çarşamba',
        theme: 'Batı Aksı Büyüme & Yaşam Kompleksi',
        title: 'NARÇİN RONYA CITY 1',
        projectId: 'cbvip-prj-9',
        tagline: "Batı Aksının En Hızlı Değerlenen Kompleksi",
        hook: 'VIP West lokasyonunda lansman fiyat avantajı ve yüksek prim potansiyeli.',
        videoSrc: '/static/videos/hero/hero_day_2_narcin.mp4',
        drivePreview: 'https://drive.google.com/file/d/1YGJil7_XiRzlQJcsd73wbUlHjuVzNLV1/preview'
      },
      {
        dayIndex: 3,
        dayName: 'Perşembe',
        theme: 'Aile Odaklı Premium Yaşam & Peyzaj',
        title: 'GRANDE YAŞAMKENT',
        projectId: 'cbvip-prj-4',
        tagline: "Yaşamkent'te Butik & Müstakil Konfor",
        hook: 'Geniş metrekareler, panoramik peyzaj ve elit site konsepti ile güvenli yaşam.',
        videoSrc: '/static/videos/hero/hero_day_3_grande.mp4',
        drivePreview: 'https://drive.google.com/file/d/17f7c0FXX4ePVU3zDftVyfEVOeTt3gzHq/preview'
      },
      {
        dayIndex: 4,
        dayName: 'Cuma',
        theme: 'Kurumsal Mülk & Ticari Yatırım',
        title: 'GÖKDEMİR İMZA',
        projectId: 'cbvip-prj-5',
        tagline: 'Prestijli İş ve Ticaret Merkezinde Değer',
        hook: 'Yüksek tabela değeri, geniş otopark ve kurumsal kiracılı getiri fırsatı.',
        videoSrc: '/static/videos/hero/hero_day_4_gokdemir.mp4',
        drivePreview: 'https://drive.google.com/file/d/16iFY9JN-SeUg5crmo2cH11Ud8lfTYj4L/preview'
      },
      {
        dayIndex: 5,
        dayName: 'Cumartesi',
        theme: 'Ultra Lüks Villa & Ege Yaşamı',
        title: 'EVART YALIKAVAK',
        projectId: 'cbvip-prj-3',
        tagline: "Bodrum Yalıkavak'ta Sonsuz Ege Manzarası",
        hook: 'Özel havuz, müstakil bahçe ve dünya standartlarında mimari ile ayrıcalıklı yaşam.',
        videoSrc: '/static/videos/hero/hero_day_5_evart.mp4',
        drivePreview: 'https://drive.google.com/file/d/1fRBaX0FQB-Eb_HMSoCV0CHV4bN55xhtH/preview'
      },
      {
        dayIndex: 6,
        dayName: 'Pazar',
        theme: 'Vizyon & İnovatif Girişim Vadisi',
        title: 'IDEA - START BRAVO',
        projectId: 'cbvip-prj-6',
        tagline: 'İnovatif Ofis & Ticari Yaşam Alanı',
        hook: 'Start-up ve büyüme odaklı şirketler için modüler akıllı ofis ve ticari ünite mimarisi.',
        videoSrc: '/static/videos/hero/hero_day_6_idea.mp4',
        drivePreview: 'https://drive.google.com/file/d/1pfUSNVqjdX8rHI0Qv6s3rPBc6F0BkO-G/preview'
      }
    ];

    let currentShowcaseDayIndex = 0;

    function applyHeroShowcase(idx) {
      if (idx < 0) idx = HERO_DAILY_SHOWCASES.length - 1;
      if (idx >= HERO_DAILY_SHOWCASES.length) idx = 0;
      currentShowcaseDayIndex = idx;
      const item = HERO_DAILY_SHOWCASES[idx];

      const dayPill = document.getElementById('heroShowcaseDayPill');
      const titleEl = document.getElementById('heroShowcaseTitle');
      const taglineEl = document.getElementById('heroShowcaseTagline');
      const hookEl = document.getElementById('heroShowcaseHook');
      const videoEl = document.getElementById('heroVideoElement');
      const videoSrc = document.getElementById('heroVideoSource');

      // Sync 7-Day Story Progress Bars
      for (let i = 0; i < 7; i++) {
        const bar = document.getElementById(`storyBar${i}`);
        if (bar) {
          if (i === idx) bar.classList.add('active');
          else bar.classList.remove('active');
        }
      }

      if (dayPill) dayPill.innerHTML = `<span class="hero-pulse-dot"></span> GÜNÜN VİTRİNİ • ${item.dayName.toUpperCase()}`;
      if (titleEl) titleEl.textContent = item.title;
      if (taglineEl) taglineEl.textContent = item.tagline;
      if (hookEl) hookEl.textContent = item.hook;

      // Sync PiP and Restore Pill titles
      const pipTitle = document.getElementById('showcasePipTitle');
      if (pipTitle) pipTitle.textContent = item.title;
      const srfTitle = document.getElementById('srfTitle');
      if (srfTitle) srfTitle.textContent = item.title;

      if (videoEl && videoSrc) {
        const decodedCurrentSrc = decodeURIComponent(videoSrc.src || '');
        if (!decodedCurrentSrc.endsWith(item.videoSrc)) {
          const isCurrentlyMuted = videoEl.muted;
          videoSrc.src = item.videoSrc;
          videoEl.load();
          videoEl.muted = isCurrentlyMuted;
          videoEl.play().catch(() => {});
        }
      }
    }

    function switchHeroShowcase(delta) {
      applyHeroShowcase(currentShowcaseDayIndex + delta);
    }

    function toggleHeroSound() {
      const video = document.getElementById('heroVideoElement');
      const label = document.getElementById('heroSoundLabel');
      const bars = document.getElementById('heroSoundBars');
      const icon = document.getElementById('heroSoundIcon');
      if (!video) return;
      video.muted = !video.muted;
      const pipSoundIcon = document.getElementById('showcasePipSoundIcon');
      if (video.muted) {
        if (label) label.textContent = 'Sesi Aç';
        if (bars) bars.classList.remove('active');
        if (icon) icon.className = 'fas fa-volume-mute';
        if (pipSoundIcon) pipSoundIcon.className = 'fas fa-volume-mute';
      } else {
        if (label) label.textContent = 'Sinematik Ses';
        if (bars) bars.classList.add('active');
        if (icon) icon.className = 'fas fa-volume-up';
        if (pipSoundIcon) pipSoundIcon.className = 'fas fa-volume-up';
        video.play().catch(() => {});
      }
    }

    function openCurrentHeroShowcaseModal() {
      const item = HERO_DAILY_SHOWCASES[currentShowcaseDayIndex];
      if (!item) return;
      if (typeof playProjectVideo === 'function') {
        const found = (typeof projectsData !== 'undefined' && Array.isArray(projectsData)) ? projectsData.find(x => String(x.id) === String(item.projectId) || String(x.db_id) === String(item.projectId)) : null;
        if (found) {
          playProjectVideo(item.projectId);
          return;
        }
      }
      const modal = document.getElementById('videoModal');
      const modalTitle = document.getElementById('videoModalTitle');
      const playerContainer = document.getElementById('videoPlayerContainer');
      if (modal && playerContainer) {
        if (modalTitle) modalTitle.textContent = `${item.title} — Tanıtım Filmi`;
        playerContainer.innerHTML = `
          <video controls autoplay playsinline style="width:100%; height:100%; object-fit:contain; background:#000;">
            <source src="${item.videoSrc}" type="video/mp4">
          </video>
        `;
        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden';
        return;
      }
      window.location.hash = '#projeler';
    }

    // ── Draggable, Minimizable (PiP) & Dismissible Hero Showcase Controller ──
    let showcaseIsDragging = false;
    let showcaseDragStartX = 0;
    let showcaseDragStartY = 0;
    let showcaseElemStartX = 0;
    let showcaseElemStartY = 0;
    let showcaseHasMoved = false;

    function toggleShowcasePip(e) {
      if (e) {
        e.stopPropagation();
        e.preventDefault();
      }
      const badge = document.getElementById('heroShowcaseBadge');
      if (!badge) return;

      const isPip = badge.classList.toggle('showcase-pip');
      if (isPip) {
        if (!showcaseHasMoved) {
          badge.style.left = '';
          badge.style.top = '';
          badge.style.right = '28px';
          badge.style.bottom = '24px';
        }
      } else {
        if (!showcaseHasMoved) {
          badge.style.left = '';
          badge.style.top = '';
          badge.style.right = '';
          badge.style.bottom = '';
          badge.classList.remove('is-floating');
        }
      }
    }

    function dismissShowcaseWidget(e) {
      if (e) {
        e.stopPropagation();
        e.preventDefault();
      }
      const badge = document.getElementById('heroShowcaseBadge');
      const restoreFab = document.getElementById('showcaseRestoreFab');
      if (badge) badge.classList.add('is-dismissed');
      if (restoreFab) restoreFab.classList.add('is-visible');
    }

    function restoreHeroShowcaseWidget(e) {
      if (e) {
        e.stopPropagation();
        e.preventDefault();
      }
      const badge = document.getElementById('heroShowcaseBadge');
      const restoreFab = document.getElementById('showcaseRestoreFab');
      if (badge) {
        badge.classList.remove('is-dismissed');
      }
      if (restoreFab) {
        restoreFab.classList.remove('is-visible');
      }
    }

    function resetShowcasePosition(e) {
      if (e) {
        e.stopPropagation();
        e.preventDefault();
      }
      const badge = document.getElementById('heroShowcaseBadge');
      const resetBtn = document.getElementById('showcaseResetPosBtn');
      if (!badge) return;

      badge.classList.remove('is-floating');
      badge.classList.remove('showcase-pip');
      badge.style.position = '';
      badge.style.left = '';
      badge.style.top = '';
      badge.style.right = '';
      badge.style.bottom = '';
      badge.style.margin = '';
      showcaseHasMoved = false;
      if (resetBtn) resetBtn.style.display = 'none';
    }

    function initHeroShowcaseDraggable() {
      const badge = document.getElementById('heroShowcaseBadge');
      if (!badge || badge.dataset.draggableInit === 'true') return;
      badge.dataset.draggableInit = 'true';

      function onPointerDown(e) {
        // Do not drag if clicked on buttons or links or story bars
        if (e.target.closest('button, a, .hero-story-bar, input')) return;

        showcaseIsDragging = true;
        const rect = badge.getBoundingClientRect();
        showcaseElemStartX = rect.left;
        showcaseElemStartY = rect.top;

        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        showcaseDragStartX = clientX;
        showcaseDragStartY = clientY;

        badge.classList.add('is-dragging');
        badge.classList.add('is-floating');
        badge.style.position = 'fixed';
        badge.style.left = showcaseElemStartX + 'px';
        badge.style.top = showcaseElemStartY + 'px';
        badge.style.right = 'auto';
        badge.style.bottom = 'auto';
        badge.style.margin = '0';
      }

      function onPointerMove(e) {
        if (!showcaseIsDragging) return;
        if (e.cancelable && e.touches) e.preventDefault();

        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        const dx = clientX - showcaseDragStartX;
        const dy = clientY - showcaseDragStartY;

        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
          showcaseHasMoved = true;
          const resetBtn = document.getElementById('showcaseResetPosBtn');
          if (resetBtn) resetBtn.style.display = 'inline-flex';
        }

        const pad = 12;
        const badgeW = badge.offsetWidth;
        const badgeH = badge.offsetHeight;

        let targetLeft = showcaseElemStartX + dx;
        let targetTop = showcaseElemStartY + dy;

        targetLeft = Math.max(pad, Math.min(window.innerWidth - badgeW - pad, targetLeft));
        targetTop = Math.max(pad, Math.min(window.innerHeight - badgeH - pad, targetTop));

        badge.style.left = targetLeft + 'px';
        badge.style.top = targetTop + 'px';
      }

      function onPointerUp() {
        if (!showcaseIsDragging) return;
        showcaseIsDragging = false;
        badge.classList.remove('is-dragging');
      }

      badge.addEventListener('mousedown', onPointerDown);
      document.addEventListener('mousemove', onPointerMove, { passive: false });
      document.addEventListener('mouseup', onPointerUp);

      badge.addEventListener('touchstart', onPointerDown, { passive: true });
      document.addEventListener('touchmove', onPointerMove, { passive: false });
      document.addEventListener('touchend', onPointerUp);
    }

    function initHeroDailyShowcase() {
      const jsDay = new Date().getDay();
      const todayIndex = (jsDay === 0) ? 6 : (jsDay - 1);
      applyHeroShowcase(todayIndex);
      initHeroShowcaseDraggable();
    }

    // Expose showcase controllers globally for HTML onclick handlers
    window.applyHeroShowcase = applyHeroShowcase;
    window.switchHeroShowcase = switchHeroShowcase;
    window.toggleHeroSound = toggleHeroSound;
    window.openCurrentHeroShowcaseModal = openCurrentHeroShowcaseModal;
    window.toggleShowcasePip = toggleShowcasePip;
    window.dismissShowcaseWidget = dismissShowcaseWidget;
    window.restoreHeroShowcaseWidget = restoreHeroShowcaseWidget;
    window.resetShowcasePosition = resetShowcasePosition;
    window.initHeroShowcaseDraggable = initHeroShowcaseDraggable;

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initHeroDailyShowcase);
    } else {
      initHeroDailyShowcase();
    }

    // ── Hero Cinematic Scroll Immersion Controller ──
    // Scroll down slightly to reveal full background video; scroll back to top to restore
    (function initHeroCinematicScroll() {
      let isCinematic = false;
      let ticking = false;

      function updateCinematicState() {
        const scrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
        
        // Progressive smooth opacity fadeout between 10px and 50px
        const heroContent = document.querySelector('.hero-content');
        if (heroContent && !document.body.classList.contains('hero-cinematic-mode')) {
          if (scrollY > 12) {
            const fade = Math.max(0, 1 - (scrollY - 12) / 38);
            heroContent.style.opacity = fade.toFixed(2);
            heroContent.style.transform = `translateY(-${(scrollY * 0.35).toFixed(1)}px)`;
          } else {
            heroContent.style.opacity = '';
            heroContent.style.transform = '';
          }
        }

        if (scrollY > 50) {
          if (!isCinematic) {
            isCinematic = true;
            document.body.classList.add('hero-cinematic-mode');
            const hero = document.getElementById('home');
            if (hero) hero.classList.add('hero-cinematic-active');
          }
        } else if (scrollY <= 20) {
          if (isCinematic) {
            isCinematic = false;
            document.body.classList.remove('hero-cinematic-mode');
            const hero = document.getElementById('home');
            if (hero) hero.classList.remove('hero-cinematic-active');
            if (heroContent) {
              heroContent.style.opacity = '';
              heroContent.style.transform = '';
            }
          }
        }
        ticking = false;
      }

      window.addEventListener('scroll', function() {
        if (!ticking) {
          window.requestAnimationFrame(updateCinematicState);
          ticking = true;
        }
      }, { passive: true });

      // Run once on load to sync initial state
      updateCinematicState();
    })();

    // ── Video Gallery Theater-Mode ──
    const theaterModal = document.getElementById('theaterModal');
    const theaterIframe = document.getElementById('theaterIframe');
    
    window.openTheaterMode = function(url, title) {
      if (theaterIframe) {
        theaterIframe.src = url;
      }
      if (theaterModal) {
        theaterModal.style.display = 'flex';
      }
      document.body.style.overflow = 'hidden';
    };

    window.closeTheaterMode = function() {
      if (theaterModal) {
        theaterModal.style.display = 'none';
      }
      if (theaterIframe) {
        theaterIframe.src = '';
      }
      document.body.style.overflow = 'auto';
    };

    if (theaterModal) {
      theaterModal.addEventListener('click', (e) => {
        if (e.target === theaterModal) closeTheaterMode();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeTheaterMode();
    });


    // Testimonial Carousel Logic
    let currentTestimonial = 0;
    const totalTestimonials = 3;
    const testimonialContainer = document.getElementById('testimonialsSliderContainer');
    
    window.goToTestimonial = function(index) {
      currentTestimonial = index;
      if (testimonialContainer) {
        testimonialContainer.style.transform = `translateX(-${currentTestimonial * 100}%)`;
      }
      document.querySelectorAll('.testimonial-dot').forEach((dot, i) => {
        dot.classList.toggle('active', i === currentTestimonial);
      });
    };

    
    // ── DEBOUNCED INSTANT FILTER SEARCH ──
    function debounce(func, wait = 300) {
      let timeout;
      return function(...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
      };
    }

    const debouncedApplyFilters = debounce(() => {
      if (typeof applyFilters === 'function') applyFilters();
    }, 350);

    ['filterLocation', 'filterRooms', 'filterMinPrice', 'filterMaxPrice', 'filterMinArea', 'filterMaxArea', 'sortSelect']
      .forEach(id => {
        const el = document.getElementById(id);
        if (el) {
          el.addEventListener('input', debouncedApplyFilters);
          el.addEventListener('change', debouncedApplyFilters);
        }
      });

    // ── LIVE ROI CALCULATOR LOGIC ──
    function updateROICalculations() {
      const priceEl = document.getElementById('roiPrice');
      const rentEl = document.getElementById('roiRent');
      const appEl = document.getElementById('roiAppreciation');
      if (!priceEl || !rentEl || !appEl) return;

      const price = parseFloat(priceEl.value) || 0;
      const monthlyRent = parseFloat(rentEl.value) || 0;
      const appreciationRate = (parseFloat(appEl.value) || 0) / 100;

      if (price > 0 && monthlyRent > 0) {
        const annualRent = monthlyRent * 12;
        const paybackYears = (price / annualRent).toFixed(1);
        const capRate = ((annualRent / price) * 100).toFixed(2);
        const futureValue = price * Math.pow(1 + appreciationRate, 5);
        const totalRentalIncome5Years = annualRent * 5;
        const totalReturn5Years = Math.round(futureValue + totalRentalIncome5Years);

        const yearsEl = document.getElementById('roiYears');
        const capEl = document.getElementById('roiCapRate');
        const returnEl = document.getElementById('roi5YearReturn');

        if (yearsEl) yearsEl.textContent = `${paybackYears} Yıl`;
        if (capEl) capEl.textContent = `%${capRate}`;
        if (returnEl) returnEl.textContent = `${totalReturn5Years.toLocaleString('tr-TR')} ₺`;
      }
    }

    ['roiPrice', 'roiRent', 'roiAppreciation'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', updateROICalculations);
    });

    
    // ══════════════════════════════════════════════════════════════════
    // COLDWELL BANKER VIP • YİĞİT NARİN SIGNATURE PRELOADER CONTROLLER
    // Silky Smooth RAF Interpolation • Cross-Fading Status Milestones
    // ══════════════════════════════════════════════════════════════════
    (function initSignaturePreloader() {
      'use strict';
      const loader = document.getElementById('pagePreloader');
      const fill = document.getElementById('preloaderFill');
      const percent = document.getElementById('preloaderPercent');
      const status = document.getElementById('preloaderStatus');
      const skipBtn = document.getElementById('preloaderSkipBtn');
      const progressBox = document.getElementById('preloaderProgressContainer');

      if (!loader || !fill || !percent) return;

      const isReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const isFastPass = document.documentElement.classList.contains('nexa-fast-pass');

      let isDismissed = false;
      function dismissPreloader(instant) {
        if (isDismissed) return;
        isDismissed = true;

        try {
          sessionStorage.setItem('nexa_preloader_seen', '1');
        } catch(e) {}

        if (instant || isReducedMotion) {
          loader.classList.add('hidden', 'revealed', 'unmounted');
          return;
        }

        loader.classList.add('hidden', 'revealed');
        setTimeout(() => {
          loader.classList.add('unmounted');
        }, 750);
      }

      if (isFastPass) {
        dismissPreloader(true);
        return;
      }

      if (skipBtn) {
        skipBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          dismissPreloader(false);
        });
      }

      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') dismissPreloader(false);
      }, { once: true });

      const MILESTONES = [
        { at: 0,   text: "Kurumsal Güvenlik & Yetki Doğrulanıyor..." },
        { at: 28,  text: "Ankara Lüks Konut & Ticari Portföyü Yükleniyor..." },
        { at: 62,  text: "AI Değerleme & Piyasa Analitiği Senkronize Ediliyor..." },
        { at: 94,  text: "Coldwell Banker CB VIP Sistemi Hazır • Hoş Geldiniz" }
      ];

      let lastStatusIdx = -1;
      function updateStatus(val) {
        if (!status) return;
        let activeIdx = 0;
        for (let i = 0; i < MILESTONES.length; i++) {
          if (val >= MILESTONES[i].at) activeIdx = i;
        }
        if (activeIdx !== lastStatusIdx) {
          lastStatusIdx = activeIdx;
          status.style.opacity = '0';
          setTimeout(() => {
            if (status) {
              status.textContent = MILESTONES[activeIdx].text;
              status.style.opacity = '1';
            }
          }, 120);
        }
      }

      function easeOutCubic(t) {
        return 1 - Math.pow(1 - t, 3);
      }

      const TOTAL_DURATION_MS = 1900;
      const startTime = performance.now();
      let isWindowLoaded = false;
      let hasCompleted = false;

      window.addEventListener('load', () => {
        isWindowLoaded = true;
      });

      function progressLoop(now) {
        if (hasCompleted || isDismissed) return;

        const elapsed = now - startTime;
        let t = Math.min(1.0, elapsed / TOTAL_DURATION_MS);

        if (!isWindowLoaded && t > 0.98) {
          t = 0.98;
        }

        const easedT = easeOutCubic(t);
        const currentProgress = Math.min(100, easedT * 100);

        fill.style.width = currentProgress.toFixed(1) + '%';
        percent.textContent = Math.round(currentProgress) + '%';
        if (progressBox) progressBox.setAttribute('aria-valuenow', String(Math.round(currentProgress)));

        updateStatus(currentProgress);

        if (t >= 1.0 && (isWindowLoaded || elapsed > 3000)) {
          hasCompleted = true;
          fill.style.width = '100%';
          percent.textContent = '100%';
          if (status) {
            status.textContent = MILESTONES[MILESTONES.length - 1].text;
            status.style.opacity = '1';
          }

          setTimeout(() => {
            dismissPreloader(false);
          }, 400);
          return;
        }

        requestAnimationFrame(progressLoop);
      }

      requestAnimationFrame(progressLoop);
    })();

    // Auto-scroll testimonials every 6 seconds
    setInterval(() => {
      goToTestimonial((currentTestimonial + 1) % totalTestimonials);
    }, 6000);
  })();
