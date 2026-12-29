// Mobile App Dock Scrollspy & Service Worker
  (function() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function() {
        navigator.serviceWorker.register('/sw.js').catch(function() {});
      });
    }

    var sections = [
      { id: 'home', btn: 'dockHome' },
      { id: 'portfolio', btn: 'dockPortfolio' },
      { id: 'haberlerSection', btn: 'dockNews' },
      { id: 'roiCalculatorWidget', btn: 'dockValuation' }
    ];

    function updateDockActive() {
      var scrollPos = window.scrollY + 220;
      var current = 'dockHome';
      for (var i = 0; i < sections.length; i++) {
        var el = document.getElementById(sections[i].id);
        if (el && el.offsetTop <= scrollPos) {
          current = sections[i].btn;
        }
      }
      var dockItems = document.querySelectorAll('.mobile-bottom-dock .dock-item:not(.highlight-wa)');
      dockItems.forEach(function(item) {
        if (item.id === current) {
          item.classList.add('active');
        } else {
          item.classList.remove('active');
        }
      });
    }

    window.addEventListener('scroll', updateDockActive, { passive: true });
  })();
  
    // ═══════════════════════════════════════════════════════════════════════════
    // SHOWCASE DUAL-CAROUSEL & MOBILE EXPERIENCE LOGIC
    // ═══════════════════════════════════════════════════════════════════════════
    let projectsData = [];
    let portfolioData = [];
    let activeShowcaseTab = 'projects';

    // Fetch and Initialize Showcase (suzannegit compatible multi-layer extraction)
    async function loadShowcaseData() {
      try {
        const [projRes, listRes] = await Promise.allSettled([
          fetch('/api/projects').then(r => r.ok ? r.json() : Promise.reject(r.status)),
          window.nexaGetListings()
        ]);

        if (projRes.status === 'fulfilled' && projRes.value) {
          const pVal = projRes.value;
          if (pVal.success && Array.isArray(pVal.data)) {
            projectsData = pVal.data;
          } else if (Array.isArray(pVal)) {
            projectsData = pVal;
          } else if (pVal.projects && Array.isArray(pVal.projects)) {
            projectsData = pVal.projects;
          } else {
            const fallback = await fetch('/static/data/projects_map.json');
            projectsData = await fallback.json();
          }
        } else {
          try {
            const fallback = await fetch('/static/data/projects_map.json');
            projectsData = await fallback.json();
          } catch(e) {
            console.warn('Projects fallback failed:', e);
            projectsData = [];
          }
        }

        if (listRes.status === 'fulfilled' && listRes.value) {
          const lVal = listRes.value;
          if (lVal.success && Array.isArray(lVal.data)) {
            portfolioData = lVal.data;
          } else if (Array.isArray(lVal)) {
            portfolioData = lVal;
          } else if (lVal.listings && Array.isArray(lVal.listings)) {
            portfolioData = lVal.listings;
          } else {
            portfolioData = [];
          }
          allListings = portfolioData;
        }

        // Dinamik proje sayısını sayfa geneline senkronize et
        if (projectsData && projectsData.length) {
          document.querySelectorAll('.js-project-count').forEach(el => {
            el.textContent = projectsData.length;
          });
        }

        renderProjectsCarousel();
        renderPortfolioCarousel();
        if (typeof window.applyCurrencyConversion === 'function') {
          window.applyCurrencyConversion();
        }

        initTouchSwipe('projects-carousel');
        initTouchSwipe('portfolio-carousel');
        initProgressSync('projects-carousel', 'projectsProgressBar');
        initProgressSync('portfolio-carousel', 'portfolioProgressBar');

      } catch (err) {
        console.error('Error in loadShowcaseData:', err);
      }
    }

    // Switch between Projects and Portfolio tabs
    function switchShowcaseTab(tab) {
      activeShowcaseTab = tab;
      const pill = document.getElementById('segmentPill');
      const btnProj = document.getElementById('tabBtnProjects');
      const btnPort = document.getElementById('tabBtnPortfolio');
      const viewProj = document.getElementById('projectsView');
      const viewPort = document.getElementById('portfolioView');

      if (!pill || !btnProj || !btnPort || !viewProj || !viewPort) return;

      if (tab === 'projects') {
        pill.style.transform = 'translateX(0)';
        btnProj.classList.add('active');
        btnPort.classList.remove('active');
        btnProj.setAttribute('aria-selected', 'true');
        btnPort.setAttribute('aria-selected', 'false');
        viewPort.style.display = 'none';
        viewProj.style.display = 'block';
      } else {
        pill.style.transform = 'translateX(100%)';
        btnProj.classList.remove('active');
        btnPort.classList.add('active');
        btnProj.setAttribute('aria-selected', 'false');
        btnPort.setAttribute('aria-selected', 'true');
        viewProj.style.display = 'none';
        viewPort.style.display = 'block';
      }
    }

    let currentProjectFilter = 'all';

    // Render Projects Carousel (31 Major Development Projects with Realtime Filtering)
    function renderProjectsCarousel(filterKey = 'all') {
      currentProjectFilter = filterKey || 'all';
      const track = document.getElementById('projects-track');
      if (!track) return;
      track.innerHTML = '';

      if (!projectsData || !projectsData.length) {
        track.innerHTML = '<div style="color:var(--gray-light);padding:40px;text-align:center;width:100%;">Lansman projeleri yükleniyor...</div>';
        return;
      }

      let filteredList = projectsData;
      if (filterKey && filterKey !== 'all') {
        const q = filterKey.toLowerCase().trim();
        filteredList = projectsData.filter(p => {
          if (q === 'villa') {
            return (p.type || '').toLowerCase().includes('villa') ||
                   (p.title || '').toLowerCase().includes('villa') ||
                   (p.room_info || '').toLowerCase().includes('villa') ||
                   (p.description || '').toLowerCase().includes('villa');
          }
          if (q === 'lansman') {
            return p.is_launch || (p.tags && p.tags.includes('lansman')) || (p.price_display || '').includes('Peşinat') || (p.sales_highlights || '').toLowerCase().includes('lansman');
          }
          const text = `${p.location || ''} ${p.ilce || ''} ${p.title || ''} ${p.description || ''} ${p.room_info || ''}`.toLowerCase();
          return text.includes(q);
        });
      }

      const countEl = document.getElementById('projectsCountText');
      if (countEl) {
        if (filterKey === 'all') {
          countEl.textContent = `Devam Eden & Teslime Hazır ${projectsData.length} Prestij Projesi`;
        } else {
          const capitalized = filterKey.charAt(0).toUpperCase() + filterKey.slice(1);
          countEl.textContent = `${capitalized} Bölgesinde ${filteredList.length} Prestij Projesi`;
        }
      }

      if (!filteredList.length) {
        track.innerHTML = `
          <div style="color:var(--gray-light);padding:50px 20px;text-align:center;width:100%;background:rgba(255,255,255,0.02);border:1px dashed rgba(212,175,55,0.25);border-radius:16px;">
            <p style="margin:0 0 12px 0;font-size:14px;color:#cbd5e1;">Bu filtreye uygun aktif proje bulunamadı.</p>
            <button onclick="filterShowcaseProjects('all', document.querySelector('.showcase-chip[data-filter=\'all\']'))" class="btn btn-primary btn-sm">
              <i class="fas fa-undo"></i> Tüm Projeleri Göster
            </button>
          </div>
        `;
        return;
      }

      filteredList.forEach(p => {
        const imgSrc = p.thumbnail || '/static/img/placeholder.jpg';
        const title = escapeHtml(p.title || p.name || 'Prestij Projesi');
        const loc = escapeHtml(p.location || (p.ilce ? p.ilce + ', ' + p.il : 'Ankara'));
        const price = escapeHtml(p.price_display || 'Fiyat Sorunuz');
        const down = p.down_payment ? `Peşinat: ${escapeHtml(p.down_payment)}` : '';
        const roomInfo = escapeHtml(p.room_info || '');
        const desc = p.description || p.sales_highlights || '';
        const hasVid = Boolean(p.has_video || p.drive_video_preview || p.tanitim_cloud_url || p.drive_vid_id);
        const hasPdf = Boolean(p.has_presentation || p.drive_pdf_preview || p.presentation || (p.presentations && p.presentations.length));

        const waMsg = encodeURIComponent(`Merhaba Yiğit Bey, "${title}" projesi hakkında bilgi almak ve randevu oluşturmak istiyorum.\nLokasyon: ${loc}\nFiyat: ${price}`);
        const waUrl = `https://wa.me/905324514008?text=${waMsg}`;

        const card = document.createElement('div');
        card.className = 'nxc-card project-card';
        card.id = `site-prj-${p.id}`;
        card.onclick = () => handleProjectCardClick(p.id);
        card.style.cursor = 'pointer';

        window._nxaCompareRegistry = window._nxaCompareRegistry || {};
        window._nxaCompareRegistry['prj-' + p.id] = {
          id: 'prj-' + p.id,
          kind: 'Proje',
          title: p.title || p.name || 'Prestij Projesi',
          price: p.price_display || 'Fiyat Sorunuz',
          loc: p.location || (p.ilce ? p.ilce + ', ' + p.il : 'Ankara'),
          rooms: p.room_info || '-',
          area: p.delivery_date || 'Lansman',
          type: 'Proje',
          img: imgSrc
        };

        card.innerHTML = `
          <div class="card-img-wrapper" id="site-card-img-${p.id}">
            <img src="${imgSrc}" alt="${title}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=800&q=80'">
            <span class="nxc-badge" style="position:absolute; top:10px; left:10px; background:var(--gold); color:var(--deep-navy); font-weight:800; font-size:10px; padding:3px 9px; border-radius:20px; font-family:'Outfit',sans-serif;">
              ✦ LANSMAN PROJESİ
            </span>
            ${hasPdf ? `<div class="card-badge-pdf" onclick="event.stopPropagation(); openPdfPreview('${p.id}')" title="Sunum Dosyasını (PDF) Görüntüle"><i class="fas fa-file-pdf"></i> SUNUM PDF</div>` : ''}
            ${hasVid ? `<div class="video-play-overlay" onclick="event.stopPropagation(); playVideoInCard('${p.id}')" title="Kartı Büyüt ve Tanıtım Filmini Oynat"><i class="fas fa-play"></i></div>` : ''}
            <button type="button" class="nxc-compare-btn" style="top:10px; right:10px;" data-compare-id="prj-${p.id}" onclick="event.stopPropagation(); window.toggleCompareById('prj-${p.id}')" title="Projeyi Karşılaştır">
              <i class="fas fa-scale-balanced"></i>
            </button>
            <div class="nxc-price" data-price-try="${price}">${price}</div>
          </div>

          <div class="nxc-body" style="display:flex; flex-direction:column; flex-grow:1;">
            <h3 class="card-title">${title}</h3>
            <div class="card-corp-badge"><i class="fas fa-building" style="color:var(--gold);"></i> Coldwell Banker VIP Temsilciliği</div>
            <div class="project-card-loc"><i class="fas fa-map-marker-alt"></i> ${loc}</div>
            
            <div class="nxc-specs project-specs" style="margin-bottom:6px; display:flex; flex-wrap:wrap; gap:6px;">
              ${roomInfo ? `<span class="nxc-spec project-spec">${roomInfo}</span>` : ''}
              ${down ? `<span class="nxc-spec project-spec" style="color:var(--gold-light); font-weight:700;"><i class="fas fa-credit-card"></i> ${down}</span>` : ''}
            </div>

            ${desc ? `<div class="project-card-desc" title="${escapeHtml(desc)}">${escapeHtml(desc)}</div>` : ''}

            <!-- Media & Actions Row -->
            <div style="display:flex; flex-wrap:wrap; gap:5px; margin-bottom:6px; margin-top:2px;">
              ${hasVid ? `<button type="button" class="btn btn-sm" onclick="event.stopPropagation(); playVideoInCard('${p.id}')" style="background:var(--gold); color:var(--deep-navy); font-weight:700; font-size:11px; padding:4px 8px; display:inline-flex; align-items:center; gap:4px;"><i class="fas fa-play"></i> Tanıtım İzle</button>` : ''}
              ${hasPdf ? `<button type="button" class="btn btn-sm" onclick="event.stopPropagation(); openPdfPreview('${p.id}')" style="background:rgba(212,175,55,0.16); border:1px solid rgba(212,175,55,0.6); color:#fde047; font-weight:700; font-size:11px; padding:4px 8px; display:inline-flex; align-items:center; gap:4px;"><i class="fas fa-file-pdf" style="color:#ef4444;"></i> Sunum İncele</button>` : ''}
            </div>

            <!-- Conversion Row -->
            <div style="display:grid; grid-template-columns: 1fr 1fr 34px; gap:5px; margin-top:auto; padding-top:6px; border-top:1px solid rgba(255,255,255,0.08);">
              <a href="${waUrl}" target="_blank" onclick="event.stopPropagation()" class="btn btn-sm" style="background:rgba(37,211,102,0.18); color:#4ade80; border:1px solid rgba(37,211,102,0.35); justify-content:center;">
                <i class="fab fa-whatsapp"></i> WA
              </a>
              <button type="button" class="btn btn-primary btn-sm" onclick="event.stopPropagation(); openAppointmentModal('${p.id}', '${title}')" style="justify-content:center;">
                <i class="fas fa-calendar-check"></i> Randevu
              </button>
              <button type="button" class="btn btn-outline btn-sm" onclick="event.stopPropagation(); shareProject('${p.id}', '${title}', '${price}', '${loc}')" title="Projeyi Paylaş" style="padding:0; justify-content:center;">
                <i class="fas fa-share-alt"></i>
              </button>
            </div>
          </div>
        `;
        track.appendChild(card);
      });
    }

    // Render Portfolio Listings Carousel
    function renderPortfolioCarousel() {
      const track = document.getElementById('portfolio-track');
      if (!track) return;
      track.innerHTML = '';

      const list = portfolioData.length ? portfolioData : (allListings.length ? allListings : []);
      if (!list.length) {
        track.innerHTML = '<div style="color:var(--gray-light);padding:40px;text-align:center;width:100%;">İlanlar yükleniyor...</div>';
        return;
      }

      const countEl = document.getElementById('portfolioCountText');
      if (countEl) countEl.textContent = `Coldwell Banker VIP Portföyü (${list.length} İlan)`;

      list.forEach(listing => {
        const card = createListingCard(listing, false);
        track.appendChild(card);
      });
    }

    // Interactive Quick Location & Category Filter Dispatcher
    window.filterShowcaseProjects = function(filterKey, btn) {
      document.querySelectorAll('.showcase-chip').forEach(c => c.classList.remove('active'));
      if (btn) btn.classList.add('active');

      if (typeof activeShowcaseTab !== 'undefined' && activeShowcaseTab === 'portfolio') {
        if (filterKey === 'all') {
          displayListings(allListings);
          const countEl = document.getElementById('portfolioCountText');
          if (countEl) countEl.textContent = `Coldwell Banker VIP Portföyü (${allListings.length} İlan)`;
        } else {
          const q = filterKey.toLowerCase().trim();
          const filtered = allListings.filter(l => {
            const txt = `${l.title||''} ${l.location||''} ${l.district||''} ${l.type||''} ${l.rooms||''}`.toLowerCase();
            return txt.includes(q);
          });
          displayListings(filtered);
          const countEl = document.getElementById('portfolioCountText');
          if (countEl) countEl.textContent = `${filterKey.toUpperCase()} Portföyü (${filtered.length} İlan)`;
        }
      } else {
        renderProjectsCarousel(filterKey);
      }

      const activeTrack = document.getElementById(typeof activeShowcaseTab !== 'undefined' && activeShowcaseTab === 'portfolio' ? 'portfolio-track' : 'projects-track');
      if (activeTrack) activeTrack.scrollTo({ left: 0, behavior: 'smooth' });
    };

    // Smart Project Card Click Dispatcher
    function handleProjectCardClick(projectId) {
      const p = projectsData.find(x => String(x.id) === String(projectId) || String(x.db_id) === String(projectId));
      if (!p) return;
      if (p.has_video || p.drive_video_preview || p.tanitim_cloud_url || p.drive_vid_id) {
        playVideoInCard(projectId);
      } else if (p.has_presentation || p.drive_pdf_preview || p.presentation) {
        openPdfPreview(projectId);
      } else {
        openAppointmentModal(projectId, p.title || p.name);
      }
    }

    // Auto-adaptive Video Orientation Helper
    function setVideoOrientation(isVertical) {
      const modalContainer = document.getElementById('videoModalContainer') || document.querySelector('#videoModal .modal-container');
      const playerContainer = document.getElementById('videoPlayerContainer');
      if (!playerContainer) return;
      if (isVertical) {
        playerContainer.classList.remove('ratio-horizontal');
        playerContainer.classList.add('ratio-vertical');
        if (modalContainer) modalContainer.classList.add('is-vertical-video');
      } else {
        playerContainer.classList.remove('ratio-vertical');
        playerContainer.classList.add('ratio-horizontal');
        if (modalContainer) modalContainer.classList.remove('is-vertical-video');
      }
    }

    // Video Player Modal Controller with Dynamic Orientation & Stream Priority
    function playProjectVideo(projectId) {
      const p = projectsData.find(x => String(x.id) === String(projectId) || String(x.db_id) === String(projectId));
      if (!p) return;
      const modal = document.getElementById('videoModal');
      const playerContainer = document.getElementById('videoPlayerContainer');
      const driveBtn = document.getElementById('videoDriveOpenBtn');
      const driveBadge = document.getElementById('videoDriveBadge');
      const titleEl = document.getElementById('videoTitle');
      const descEl = document.getElementById('videoDesc');

      const title = p.title || p.name || 'Prestij Projesi';
      if (titleEl) titleEl.textContent = `${title} — Tanıtım Filmi`;
      if (descEl) descEl.textContent = `${p.location || 'Ankara'} • ${p.price_display || ''}`;

      const driveUrl = p.drive_video_preview || (p.drive_vid_id ? `https://drive.google.com/file/d/${p.drive_vid_id}/preview` : null) || p.youtube_video_preview;
      const streamUrl = p.tanitim_cloud_url || `/stream/video/${p.id}`;

      // Known vertical detection from metadata
      const isKnownVertical = Boolean(
        p.is_vertical || p.orientation === 'vertical' || 
        (p.video_aspect_ratio && p.video_aspect_ratio < 1) ||
        (streamUrl && (streamUrl.toLowerCase().includes('short') || streamUrl.toLowerCase().includes('reel') || streamUrl.toLowerCase().includes('dikey'))) ||
        (driveUrl && (driveUrl.toLowerCase().includes('short') || driveUrl.toLowerCase().includes('reel') || driveUrl.toLowerCase().includes('dikey')))
      );
      setVideoOrientation(isKnownVertical);

      if (driveBtn) {
        if (driveUrl) {
          driveBtn.href = driveUrl.includes('youtube.com') ? driveUrl.replace('/embed/', '/watch?v=') : driveUrl.replace('/preview', '/view');
          driveBtn.style.display = 'inline-flex';
        } else {
          driveBtn.href = streamUrl;
          driveBtn.style.display = 'inline-flex';
        }
      }
      if (driveBadge) {
        driveBadge.style.display = driveUrl ? 'inline-flex' : 'none';
      }

      // CRITICAL: Clean out container first to ensure ZERO possibility of dual/split-screen players
      playerContainer.innerHTML = '';

      // Direct Stream (Native HTML5 video) with automatic iframe fallback
      const videoEl = document.createElement('video');
      videoEl.id = 'siteProjectVideo';
      videoEl.controls = true;
      videoEl.autoplay = true;
      videoEl.playsInline = true;
      videoEl.setAttribute('webkit-playsinline', '');
      videoEl.style.cssText = 'width:100%; height:100%; object-fit:contain; background:#000; display:block; border:none;';
      videoEl.src = streamUrl;

      videoEl.onloadedmetadata = function() {
        if (videoEl.videoHeight && videoEl.videoWidth) {
          setVideoOrientation(videoEl.videoHeight > videoEl.videoWidth);
        }
      };

      videoEl.onerror = function() {
        console.warn('[Video] Direct stream unavailable, mounting Drive/iframe fallback:', driveUrl);
        playerContainer.innerHTML = '';
        if (driveUrl) {
          const iframeEl = document.createElement('iframe');
          iframeEl.id = 'siteProjectIframe';
          iframeEl.src = driveUrl;
          iframeEl.allow = 'autoplay; encrypted-media; fullscreen';
          iframeEl.allowFullscreen = true;
          iframeEl.style.cssText = 'width:100%; height:100%; border:none; background:#000; display:block;';
          playerContainer.appendChild(iframeEl);
        } else {
          playerContainer.innerHTML = `
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; padding:50px 20px; color:#fff; text-align:center; width:100%;">
              <i class="fas fa-play-circle" style="font-size:42px; color:var(--gold); margin-bottom:14px; opacity:0.85;"></i>
              <h4 style="font-family:'Playfair Display',serif; font-size:18px; margin-bottom:8px; color:var(--gold-light);">Tanıtım Videosu Hazırlanıyor</h4>
              <p style="color:rgba(255,255,255,0.7); font-size:13px; max-width:380px; margin-bottom:16px;">Bu prestij projesinin video prodüksiyonu hazırlanmaktadır. Detaylı sunum ve özel danışmanlık için randevu alabilirsiniz.</p>
              <button onclick="closeSiteModal('videoModal'); openAppointmentModal('${p.id}', '${escapeHtml(title)}')" class="btn btn-primary btn-sm">
                <i class="fas fa-calendar-check"></i> VIP Bilgi & Randevu
              </button>
            </div>
          `;
        }
      };

      playerContainer.appendChild(videoEl);
      videoEl.load();
      videoEl.play().catch(() => {});

      modal.style.display = 'flex';
      document.body.style.overflow = 'hidden';
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // IN-CARD EXPANDABLE VIDEO CONTROLLER ("video açınca card büyüsün")
    // ═══════════════════════════════════════════════════════════════════════════
    function playVideoInCard(projectId) {
      const p = projectsData.find(x => String(x.id) === String(projectId) || String(x.db_id) === String(projectId));
      if (!p) return;

      const cardEl = document.getElementById(`site-prj-${p.id}`);
      const wrapper = document.getElementById(`site-card-img-${p.id}`);
      if (!cardEl || !wrapper) {
        // Fallback to fullscreen modal if card DOM element not found
        playProjectVideo(projectId);
        return;
      }

      // Close any other currently expanded card
      document.querySelectorAll('.carousel-track .nxc-card.is-video-expanded').forEach(c => {
        if (c.id !== `site-prj-${p.id}`) {
          const otherId = c.id.replace('site-prj-', '');
          collapseCardMedia(otherId);
        }
      });

      const driveUrl = p.drive_video_preview || (p.drive_vid_id ? `https://drive.google.com/file/d/${p.drive_vid_id}/preview` : null) || p.youtube_video_preview;
      const streamUrl = p.tanitim_cloud_url || `/stream/video/${encodeURIComponent(p.id)}`;

      // Detect vertical video
      const isKnownVertical = Boolean(
        p.is_vertical || p.orientation === 'vertical' || 
        (p.video_aspect_ratio && p.video_aspect_ratio < 1) ||
        (streamUrl && (streamUrl.toLowerCase().includes('short') || streamUrl.toLowerCase().includes('reel') || streamUrl.toLowerCase().includes('dikey'))) ||
        (driveUrl && (driveUrl.toLowerCase().includes('short') || driveUrl.toLowerCase().includes('reel') || driveUrl.toLowerCase().includes('dikey')))
      );

      // Expand card to responsive wide width
      cardEl.classList.add('is-video-expanded');
      if (isKnownVertical) {
        cardEl.classList.add('is-vertical-card');
      }

      // Smooth scroll into viewport center
      setTimeout(() => {
        try {
          cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        } catch(e) {}
      }, 50);

      const title = p.title || p.name || 'Prestij Projesi';

      wrapper.innerHTML = `
        <div class="card-video-active-container" style="position:relative; width:100%; height:100%; background:#000; display:flex; align-items:center; justify-content:center; overflow:hidden;">
          <!-- Floating Action Bar -->
          <div style="position:absolute; top:8px; left:8px; right:8px; z-index:30; display:flex; justify-content:space-between; align-items:center; pointer-events:none;">
            <span style="pointer-events:auto; background:rgba(7,13,24,0.88); color:#fde047; border:1px solid rgba(212,175,55,0.45); padding:3px 8px; border-radius:12px; font-size:10px; font-weight:700; backdrop-filter:blur(6px); display:inline-flex; align-items:center; gap:5px; max-width:55%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              <i class="fas fa-play-circle" style="color:var(--gold);"></i> ${escapeHtml(title)}
            </span>
            <div style="display:flex; gap:6px; pointer-events:auto;">
              <button type="button" onclick="event.stopPropagation(); playProjectVideo('${p.id}')" title="Tam Ekran / Sinema Modu" style="background:rgba(7,13,24,0.92); color:#fde047; border:1px solid rgba(212,175,55,0.55); padding:4px 9px; border-radius:12px; font-size:11px; font-weight:700; cursor:pointer; backdrop-filter:blur(6px); display:inline-flex; align-items:center; gap:4px; box-shadow:0 2px 8px rgba(0,0,0,0.5);">
                <i class="fas fa-expand"></i> Tam Ekran
              </button>
              <button type="button" onclick="event.stopPropagation(); collapseCardMedia('${p.id}')" title="Kartı Küçült ve Kapat" style="background:rgba(220,38,38,0.92); color:#fff; border:1px solid rgba(255,255,255,0.3); padding:4px 9px; border-radius:12px; font-size:11px; font-weight:700; cursor:pointer; backdrop-filter:blur(6px); display:inline-flex; align-items:center; gap:4px; box-shadow:0 2px 8px rgba(0,0,0,0.5);">
                <i class="fas fa-compress-alt"></i> Küçült
              </button>
            </div>
          </div>

          <!-- HTML5 Video Element with Stream & Fallback -->
          <video id="card-video-${p.id}" controls autoplay playsinline webkit-playsinline style="width:100%; height:100%; object-fit:contain; background:#000; display:block;">
            <source src="${streamUrl}" type="video/mp4">
          </video>
        </div>
      `;

      const videoEl = wrapper.querySelector('video');
      if (videoEl) {
        videoEl.onloadedmetadata = function() {
          if (videoEl.videoHeight && videoEl.videoWidth && videoEl.videoHeight > videoEl.videoWidth) {
            cardEl.classList.add('is-vertical-card');
          }
        };
        videoEl.onerror = function() {
          if (driveUrl) {
            console.warn('[CardVideo] Direct stream error, falling back to drive iframe for:', p.id);
            const activeCont = wrapper.querySelector('.card-video-active-container');
            if (activeCont) {
              const oldVid = activeCont.querySelector('video');
              if (oldVid) oldVid.remove();
              const iframe = document.createElement('iframe');
              iframe.src = driveUrl;
              iframe.allow = 'autoplay; encrypted-media; fullscreen';
              iframe.allowFullscreen = true;
              iframe.style.cssText = 'width:100%; height:100%; border:none; background:#000; display:block;';
              activeCont.appendChild(iframe);
            }
          }
        };
        videoEl.load();
        videoEl.play().catch(() => {});
      }
    }

    // Collapse Expanded Card back to compact carousel size
    function collapseCardMedia(projectId) {
      const p = projectsData.find(x => String(x.id) === String(projectId) || String(x.db_id) === String(projectId));
      const cardEl = document.getElementById(`site-prj-${projectId}`);
      const wrapper = document.getElementById(`site-card-img-${projectId}`);
      if (!cardEl || !wrapper) return;

      const videoEl = wrapper.querySelector('video');
      if (videoEl) {
        try { videoEl.pause(); videoEl.src = ''; } catch(e) {}
      }

      cardEl.classList.remove('is-video-expanded');
      cardEl.classList.remove('is-vertical-card');

      const imgSrc = p ? (p.thumbnail || '/static/img/placeholder.jpg') : '/static/img/placeholder.jpg';
      const title = escapeHtml(p ? (p.title || p.name || 'Prestij Projesi') : 'Prestij Projesi');
      const hasVid = p ? Boolean(p.has_video || p.drive_video_preview || p.tanitim_cloud_url || p.drive_vid_id) : false;
      const hasPdf = p ? Boolean(p.has_presentation || p.drive_pdf_preview || p.presentation || (p.presentations && p.presentations.length)) : false;
      const price = escapeHtml(p ? (p.price_display || 'Fiyat Sorunuz') : 'Fiyat Sorunuz');

      wrapper.innerHTML = `
        <img src="${imgSrc}" alt="${title}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=800&q=80'">
        <span class="nxc-badge" style="position:absolute; top:10px; left:10px; background:var(--gold); color:var(--deep-navy); font-weight:800; font-size:10px; padding:3px 9px; border-radius:20px; font-family:'Outfit',sans-serif;">
          ✦ LANSMAN PROJESİ
        </span>
        ${hasPdf ? `<div class="card-badge-pdf" onclick="event.stopPropagation(); openPdfPreview('${projectId}')" title="Sunum Dosyasını (PDF) Görüntüle"><i class="fas fa-file-pdf"></i> SUNUM PDF</div>` : ''}
        ${hasVid ? `<div class="video-play-overlay" onclick="event.stopPropagation(); playVideoInCard('${projectId}')" title="Kartı Büyüt ve Tanıtım Filmini Oynat"><i class="fas fa-play"></i></div>` : ''}
        <div class="nxc-price">${price}</div>
      `;
    }

    // Backward-compatibility aliases
    const playVideoOnSiteCard = playVideoInCard;
    const resetSiteCardMedia = collapseCardMedia;

    // PDF Preview Modal Controller - Direct high-speed local stream with Drive fallback & mobile toolbar
    function openPdfPreview(projectId) {
      const p = projectsData.find(x => String(x.id) === String(projectId) || String(x.db_id) === String(projectId));
      if (!p) return;
      const modal = document.getElementById('pdfModal');
      const container = document.getElementById('pdfViewerContainer');
      const openTab = document.getElementById('pdfOpenTabBtn');
      const downloadBtn = document.getElementById('pdfDownloadBtn');
      const titleEl = document.getElementById('pdfModalTitle');

      const title = p.title || p.name || 'Prestij Projesi';
      if (titleEl) titleEl.textContent = `${title} — Sunum Dosyası`;

      const drivePdfUrl = p.drive_pdf_preview || (p.drive_pdf_id ? `https://drive.google.com/file/d/${p.drive_pdf_id}/preview` : null);
      const streamPdfUrl = `/stream/pdf/${encodeURIComponent(p.id)}`;
      const embedUrl = drivePdfUrl || streamPdfUrl;

      container.innerHTML = `
        <div style="background:#0b1320; padding:10px 14px; border-bottom:1px solid rgba(212,175,55,0.25); display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; z-index:10; position:relative;">
          <div style="display:flex; align-items:center; gap:8px; min-width:0; flex:1 1 auto;">
            <span style="color:#ef4444; font-size:16px;"><i class="fas fa-file-pdf"></i></span>
            <span style="font-size:13px; font-weight:700; color:var(--gold-light); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(title)}</span>
            <span style="background:rgba(212,175,55,0.15); color:var(--gold); font-size:10px; font-weight:700; padding:2px 7px; border-radius:10px; border:1px solid rgba(212,175,55,0.3);">CB VIP SUNUM</span>
          </div>
          <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
            <a href="${streamPdfUrl}" target="_blank" class="btn btn-sm" style="background:var(--gold); color:var(--deep-navy); font-weight:700; font-size:11.5px; padding:5px 12px; border-radius:8px; text-decoration:none; display:inline-flex; align-items:center; gap:5px; box-shadow:0 2px 8px rgba(0,0,0,0.4);">
              <i class="fas fa-external-link-alt"></i> Tam Ekranda Oku
            </a>
            <a href="${streamPdfUrl}" download="${encodeURIComponent(title)} - Sunum.pdf" target="_blank" class="btn btn-sm" style="background:rgba(255,255,255,0.12); color:#fff; font-size:11.5px; padding:5px 10px; border-radius:8px; text-decoration:none; display:inline-flex; align-items:center; gap:5px; border:1px solid rgba(255,255,255,0.2);">
              <i class="fas fa-download"></i> İndir
            </a>
          </div>
        </div>
        <div style="width:100%; height:calc(100% - 46px); background:#070d18; position:relative;">
          <iframe id="sitePdfIframe" src="${embedUrl}" style="width:100%; height:100%; border:none; background:#070d18; display:block;" allowfullscreen></iframe>
        </div>
      `;

      if (openTab) {
        openTab.href = streamPdfUrl;
        openTab.target = '_blank';
      }
      if (downloadBtn) {
        downloadBtn.href = streamPdfUrl;
        downloadBtn.target = '_blank';
        downloadBtn.setAttribute('download', `${title} - Sunum.pdf`);
      }

      modal.style.display = 'flex';
      document.body.style.overflow = 'hidden';
    }

    // VIP Appointment Modal Controller
    function openAppointmentModal(id, name) {
      document.getElementById('siteAptProjectId').value = id || '';
      document.getElementById('siteAptProjectName').value = name || 'VIP Proje Danışmanlığı';
      document.getElementById('appointmentModal').style.display = 'flex';
      document.body.style.overflow = 'hidden';
    }

    function closeSiteModal(modalId) {
      const modal = document.getElementById(modalId);
      if (!modal) return;
      if (modalId === 'videoModal') {
        const playerContainer = document.getElementById('videoPlayerContainer');
        if (playerContainer) {
          playerContainer.innerHTML = '';
        }
        setVideoOrientation(false); // Reset to default horizontal
      }
      if (modalId === 'pdfModal') {
        const pdfContainer = document.getElementById('pdfViewerContainer');
        if (pdfContainer) {
          pdfContainer.innerHTML = '';
        }
      }
      modal.style.display = 'none';
      document.body.style.overflow = '';
    }

    // Submit Site Appointment Form (Smart Slot Picker + CRM Calendar Sync)
    async function submitSiteAppointment(e) {
      e.preventDefault();
      const pId = document.getElementById('siteAptProjectId').value;
      const pName = document.getElementById('siteAptProjectName').value;
      const name = document.getElementById('siteAptName').value.trim();
      const phone = document.getElementById('siteAptPhone').value.trim();
      const dateVal = (document.getElementById('siteAptDate') && document.getElementById('siteAptDate').value) || '';
      const slotVal = (document.getElementById('siteAptSlot') && document.getElementById('siteAptSlot').value) || '14:00';
      const modeVal = (document.getElementById('siteAptMode') && document.getElementById('siteAptMode').value) || 'Yerinde Gösterim';
      const time = `${dateVal ? dateVal + ' ' : ''}${slotVal} (${modeVal})`.trim();
      const hiddenTime = document.getElementById('siteAptDateTime');
      if (hiddenTime) hiddenTime.value = time;

      if (!name || !phone) {
        alert('Lütfen adınızı ve telefon numaranızı girin.');
        return;
      }

      try {
        await fetch('/api/lead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name,
            phone: phone,
            project: pName,
            project_id: pId,
            preferred_time: time,
            meeting_type: modeVal,
            source: 'site_showcase_modal'
          })
        });
      } catch(err) {}

      // Non-blocking sync to CRM tasks calendar
      try {
        fetch('/api/crm/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: `${modeVal}: ${pName} — ${name}`,
            notes: `Tel: ${phone} | Saat: ${time}`,
            due_date: dateVal || new Date().toISOString().slice(0, 10),
            due_time: slotVal.includes(':') ? slotVal : '14:00',
            category: 'Randevu',
            priority: 'high'
          })
        }).catch(() => {});
      } catch(err) {}

      alert(`Teşekkür ederiz Sn. ${name}. ${time} için randevu talebiniz alındı, en kısa sürede teyit edeceğiz.`);
      closeSiteModal('appointmentModal');
    }

    function sendDirectWhatsAppFromSiteModal() {
      const pName = document.getElementById('siteAptProjectName').value;
      const name = document.getElementById('siteAptName').value.trim();
      const dateVal = (document.getElementById('siteAptDate') && document.getElementById('siteAptDate').value) || '';
      const slotVal = (document.getElementById('siteAptSlot') && document.getElementById('siteAptSlot').value) || '14:00';
      const modeVal = (document.getElementById('siteAptMode') && document.getElementById('siteAptMode').value) || 'Yerinde Gösterim';
      const time = `${dateVal ? dateVal + ' ' : ''}${slotVal} (${modeVal})`;
      const msg = encodeURIComponent(`Merhaba Yiğit Bey, Sn. ${name || 'Müşteri'} olarak "${pName}" için ${modeVal} randevusu oluşturmak istiyorum. Tercih edilen zaman: ${time}`);
      window.open(`https://wa.me/905324514008?text=${msg}`, '_blank');
    }

    // High-performance Native & Clipboard Project Sharer
    function shareProject(id, title, price, loc) {
      const cleanTitle = title || 'Coldwell Banker VIP Prestij Projesi';
      const cleanPrice = price || 'Özel Fiyat Portföyü';
      const cleanLoc = loc || 'Ankara';
      const shareUrl = `${window.location.origin}/site#site-prj-${id}`;
      const shareText = `✦ ${cleanTitle}\n📍 Lokasyon: ${cleanLoc}\n💰 Fiyat: ${cleanPrice}\n🏢 Coldwell Banker VIP Ankara - Yiğit Narin\nDetaylar: ${shareUrl}`;

      if (navigator.share) {
        navigator.share({
          title: cleanTitle,
          text: shareText,
          url: shareUrl
        }).catch(err => {
          if (err && err.name !== 'AbortError') {
            copyShareToClipboard(shareText);
          }
        });
      } else {
        copyShareToClipboard(shareText);
      }
    }

    function copyShareToClipboard(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
          alert('✦ Proje detayları ve bağlantısı panoya kopyalandı!');
        }).catch(() => {
          prompt('Proje bağlantısını kopyalayabilirsiniz:', text);
        });
      } else {
        prompt('Proje bağlantısını kopyalayabilirsiniz:', text);
      }
    }

    // Carousel Horizontal Scrolling
    function scrollCarousel(carouselId, direction) {
      const track = document.querySelector(`#${carouselId} .carousel-track`);
      if (!track) return;
      const card = track.querySelector('.nxc-card, .project-card, .card');
      const cardWidth = card ? card.offsetWidth + 22 : 340;
      track.scrollBy({ left: cardWidth * direction, behavior: 'smooth' });
    }

    // Touch and Drag Kinematics
    function initTouchSwipe(carouselId) {
      const track = document.querySelector(`#${carouselId} .carousel-track`);
      if (!track) return;
      let isDown = false, startX, scrollLeft;

      track.addEventListener('mousedown', (e) => {
        isDown = true;
        track.classList.add('grabbing');
        startX = e.pageX - track.offsetLeft;
        scrollLeft = track.scrollLeft;
      });
      const stopDrag = () => { isDown = false; track.classList.remove('grabbing'); };
      track.addEventListener('mouseleave', stopDrag);
      track.addEventListener('mouseup', stopDrag);
      track.addEventListener('mousemove', (e) => {
        if (!isDown) return;
        e.preventDefault();
        const x = e.pageX - track.offsetLeft;
        const walk = (x - startX) * 1.5;
        track.scrollLeft = scrollLeft - walk;
      });
    }

    // Synchronize Progress Bar
    function initProgressSync(carouselId, progressBarId) {
      const track = document.querySelector(`#${carouselId} .carousel-track`);
      const bar = document.getElementById(progressBarId);
      if (!track || !bar) return;

      track.addEventListener('scroll', () => {
        const maxScroll = track.scrollWidth - track.clientWidth;
        const pct = maxScroll > 0 ? (track.scrollLeft / maxScroll) * 100 : 0;
        bar.style.width = Math.max(8, Math.min(100, pct)) + '%';
      }, { passive: true });
    }

    // ROI Table Expand/Collapse on Mobile
    function toggleRoiTable() {
      const wrapper = document.getElementById('roiTableWrapper');
      const btn = document.getElementById('roiExpandBtn');
      if (!wrapper || !btn) return;
      wrapper.classList.toggle('expanded');
      if (wrapper.classList.contains('expanded')) {
        btn.innerHTML = '<i class="fas fa-chevron-up"></i> <span>Daha Az Göster (Daralt)</span>';
      } else {
        btn.innerHTML = '<i class="fas fa-chevron-down"></i> <span>Tüm Ankara Bölgelerini Gör (12 Semt)</span>';
      }
    }

    // Toggle Portfolio Filter Panel
    function togglePortfolioFilters() {
      const panel = document.getElementById('filterPanel');
      if (!panel) return;
      panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    }

    // Quick Action Sheet (iOS Bottom Sheet)
    function openActionSheet() {
      const overlay = document.getElementById('mobileActionSheetOverlay');
      if (overlay) overlay.classList.add('active');
      document.body.style.overflow = 'hidden';
    }
    function closeActionSheet() {
      const overlay = document.getElementById('mobileActionSheetOverlay');
      if (overlay) overlay.classList.remove('active');
      document.body.style.overflow = '';
    }

    // Mobile Section Navigator Scrollspy
    (function() {
      const navTrack = document.getElementById('sectionNavTrack');
      if (!navTrack) return;
      const pills = navTrack.querySelectorAll('.sec-nav-pill');

      window.addEventListener('scroll', () => {
        const scrollPos = window.scrollY + 140;
        pills.forEach(pill => {
          const targetId = pill.getAttribute('data-target');
          const section = document.getElementById(targetId);
          if (section) {
            const top = section.offsetTop;
            const height = section.offsetHeight;
            if (scrollPos >= top && scrollPos < top + height) {
              pills.forEach(p => p.classList.remove('active'));
              pill.classList.add('active');
              // Auto scroll pill into view
              const pLeft = pill.offsetLeft;
              const pWidth = pill.offsetWidth;
              const tScroll = navTrack.scrollLeft;
              const tWidth = navTrack.clientWidth;
              if (pLeft < tScroll || (pLeft + pWidth) > (tScroll + tWidth)) {
                navTrack.scrollTo({ left: pLeft - 20, behavior: 'smooth' });
              }
            }
          }
        });
      }, { passive: true });
    })();

    // Initialize Showcase Data on Load
    document.addEventListener('DOMContentLoaded', () => {
      loadShowcaseData();
    });
