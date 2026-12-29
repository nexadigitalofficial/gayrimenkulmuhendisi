// ══════════════════════════════════════════════════════════════════
  // NEXA PREVIEW CONTROLLER — UNIFIED ULTRA-PREMIUM SUITE
  // ══════════════════════════════════════════════════════════════════
  (function () {
    'use strict';
    var images = [], curIdx = 0;
    var swipeX0 = null, swipeActive = false;
    function $(id){ return document.getElementById(id); }
    function esc(s){ return window.escapeHtml ? window.escapeHtml(String(s||'')) : String(s||''); }

    /* ── Build slider & thumbs (ZERO DOTS!) ── */
    function buildSlider(imgs){
      images = (imgs && imgs.length) ? imgs : [];
      curIdx = 0;
      var track = $('nxp-sl-track');
      var thumbs = $('nxp-thumbs');
      var count = $('nxp-sl-count');

      if(!images.length){
        track.innerHTML = '<div class="nxp-slide"><div style="color:#64748b;font-size:0.9rem;"><i class="fas fa-image" style="font-size:2rem;margin-bottom:8px;display:block;opacity:0.4;"></i>Görsel mevcut değil</div></div>';
        if(thumbs) { thumbs.innerHTML = ''; thumbs.style.display = 'none'; }
        if(count) count.innerHTML = '<i class="fas fa-camera"></i> <span>0 / 0</span>';
        document.querySelectorAll('.nxp-sl-btn').forEach(function(b){ b.style.display = 'none'; });
        var fs = $('nxp-fullscreen-btn'); if(fs) fs.style.display = 'none';
        var cCtrl = $('nxp-cinema-ctrl'); if(cCtrl) cCtrl.style.display = 'none';
        return;
      }

      // Eager preloading
      images.forEach(function(src){
        if(src){
          var pre = new Image();
          pre.src = src;
        }
      });

      track.innerHTML = images.map(function(src, i){
        return '<div class="nxp-slide">' +
          '<img src="' + esc(src) + '" alt="Fotoğraf ' + (i+1) + '" loading="eager" draggable="false" onerror="this.onerror=null;this.src=\'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80\'">' +
          '<div class="nxp-slide-overlay"></div>' +
        '</div>';
      }).join('');

      if(thumbs) {
        thumbs.innerHTML = images.map(function(src, i){
          return '<div class="nxp-thumb' + (i === 0 ? ' active' : '') + '" data-i="' + i + '">' +
            '<img src="' + esc(src) + '" alt="" loading="eager" onerror="this.style.opacity=\'0.3\'">' +
            '<span class="nxp-thumb-num">' + (i + 1) + '</span>' +
          '</div>';
        }).join('');

        thumbs.style.display = images.length > 1 ? 'flex' : 'none';
      }

      var fsBtn = $('nxp-fullscreen-btn');
      if(fsBtn) fsBtn.style.display = '';
      var cCtrl = $('nxp-cinema-ctrl'); if(cCtrl) { cCtrl.classList.remove('nxp-cinema-mobile-hidden'); cCtrl.style.display = images.length > 1 ? 'flex' : 'none'; }

      updateSlider();
    }

    function preloadAdjacent(idx){
      var n = images.length;
      if(n <= 1) return;
      [idx + 1, idx - 1].forEach(function(i){
        var target = ((i % n) + n) % n;
        if(images[target]){
          var pre = new Image();
          pre.src = images[target];
        }
      });
    }

    function updateSlider(){
      var n = images.length || 1;
      var track = $('nxp-sl-track');
      if (track) {
        track.style.transform = 'translateX(-' + (curIdx * 100) + '%)';
      }
      var count = $('nxp-sl-count');
      if (count) count.innerHTML = '<i class="fas fa-camera"></i> <span>' + (curIdx + 1) + ' / ' + n + '</span>';

      var thumbs = $('nxp-thumbs');
      if(thumbs) {
        var ths = thumbs.querySelectorAll('.nxp-thumb');
        ths.forEach(function(t, i){
          t.classList.toggle('active', i === curIdx);
          if(i === curIdx) t.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
        });
      }

      document.querySelectorAll('.nxp-sl-btn').forEach(function(b){
        b.style.display = n > 1 ? 'flex' : 'none';
      });

      var lbImg = $('nxp-lb-img');
      if(lbImg && images[curIdx]) lbImg.src = images[curIdx];
      var lbCount = $('nxp-lb-counter');
      if(lbCount) lbCount.textContent = (curIdx + 1) + ' / ' + n;

      preloadAdjacent(curIdx);

      // Mobilde 2. görselden itibaren sinema ibaresi kaybolur; 1. görsele dönünce geri gelir
      var isMobile = window.innerWidth <= 960;
      var cCtrl = $('nxp-cinema-ctrl');
      if (cCtrl) {
        if (!cinemaActive && isMobile) {
          if (curIdx > 0) {
            cCtrl.classList.add('nxp-cinema-mobile-hidden');
          } else {
            cCtrl.classList.remove('nxp-cinema-mobile-hidden');
          }
        } else if (!cinemaActive && !isMobile) {
          cCtrl.classList.remove('nxp-cinema-mobile-hidden');
        }
      }
    }

    
    /* ── Sinema Modu (Cinema Autoplay & Speed Controller) ── */
    var cinemaActive = false;
    var cinemaSpeed = 1; // 0.5, 1, 2
    var cinemaTimer = null;

    function getCinemaInterval(sp) {
      if (sp === 0.5) return 6000;
      if (sp === 2)   return 1500;
      return 3000; // default 1x
    }

    function updateCinemaProgress() {
      var bar = $('nxp-cinema-progress-bar');
      if (!bar) return;
      if (!cinemaActive) {
        bar.style.transition = 'none';
        bar.style.width = '0%';
        return;
      }
      var duration = getCinemaInterval(cinemaSpeed);
      bar.style.transition = 'none';
      bar.style.width = '0%';
      void bar.offsetWidth; // force reflow
      bar.style.transition = 'width ' + duration + 'ms linear';
      bar.style.width = '100%';
    }

    function advanceCinema() {
      if (!cinemaActive || !images.length) return;
      goSlide(curIdx + 1);
      updateCinemaProgress();
      clearTimeout(cinemaTimer);
      cinemaTimer = setTimeout(advanceCinema, getCinemaInterval(cinemaSpeed));
    }

    function startCinema() {
      if (!images.length || images.length <= 1) return;
      cinemaActive = true;
      var gal = $('nxp-gallery');
      if (gal) gal.classList.add('nxp-cinema-mode');
      var ctrl = $('nxp-cinema-ctrl');
      if (ctrl) ctrl.classList.add('active');
      var icon = $('nxp-cinema-icon');
      if (icon) icon.className = 'fas fa-pause';
      var txt = $('nxp-cinema-txt');
      if (txt) txt.textContent = 'Durdur';

      updateCinemaProgress();
      clearTimeout(cinemaTimer);
      cinemaTimer = setTimeout(advanceCinema, getCinemaInterval(cinemaSpeed));
    }

    function stopCinema() {
      if (!cinemaActive) return;
      cinemaActive = false;
      clearTimeout(cinemaTimer);
      var gal = $('nxp-gallery');
      if (gal) gal.classList.remove('nxp-cinema-mode');
      var ctrl = $('nxp-cinema-ctrl');
      if (ctrl) ctrl.classList.remove('active');
      var icon = $('nxp-cinema-icon');
      if (icon) icon.className = 'fas fa-play';
      var txt = $('nxp-cinema-txt');
      if (txt) txt.textContent = 'Sinema';
      var bar = $('nxp-cinema-progress-bar');
      if (bar) {
        bar.style.transition = 'none';
        bar.style.width = '0%';
      }
      // Re-evaluate mobile hidden class based on curIdx
      updateSlider();
    }

    function toggleCinema() {
      if (cinemaActive) stopCinema();
      else startCinema();
    }

    function setCinemaSpeed(sp) {
      cinemaSpeed = parseFloat(sp) || 1;
      document.querySelectorAll('.nxp-speed-btn').forEach(function(b) {
        var bSp = parseFloat(b.getAttribute('data-speed')) || 1;
        b.classList.toggle('active', bSp === cinemaSpeed);
      });
      if (cinemaActive) {
        clearTimeout(cinemaTimer);
        updateCinemaProgress();
        cinemaTimer = setTimeout(advanceCinema, getCinemaInterval(cinemaSpeed));
      }
    }

    function goSlide(idx){
      var n = images.length || 1;
      curIdx = ((idx % n) + n) % n;
      updateSlider();
      if (cinemaActive) {
        clearTimeout(cinemaTimer);
        updateCinemaProgress();
        cinemaTimer = setTimeout(advanceCinema, getCinemaInterval(cinemaSpeed));
      }
    }

    // Thumb click via delegation
    var thumbsEl = $('nxp-thumbs');
    if(thumbsEl) {
      thumbsEl.addEventListener('click', function(e){
        var th = e.target.closest('.nxp-thumb');
        if(th) goSlide(parseInt(th.getAttribute('data-i')));
      });
    }

    // Touch & Swipe
    var trackEl = $('nxp-sl-track');
    if(trackEl) {
      trackEl.addEventListener('mousedown',  function(e){ swipeX0 = e.clientX; swipeActive = true; });
      trackEl.addEventListener('touchstart', function(e){ swipeX0 = e.touches[0].clientX; swipeActive = true; }, { passive: true });
      trackEl.addEventListener('mousemove',  function(e){
        if(!swipeActive) return;
        trackEl.style.transition = 'none';
        trackEl.style.transform = 'translateX(calc(-' + (curIdx * 100) + '% + ' + (e.clientX - swipeX0) + 'px))';
      });
      trackEl.addEventListener('touchmove', function(e){
        if(!swipeActive) return;
        trackEl.style.transition = 'none';
        trackEl.style.transform = 'translateX(calc(-' + (curIdx * 100) + '% + ' + (e.touches[0].clientX - swipeX0) + 'px))';
      }, { passive: true });

      function endSwipe(e){
        if(!swipeActive) return;
        swipeActive = false;
        var clientX = e.changedTouches ? e.changedTouches[0].clientX : e.clientX;
        var dx = clientX - swipeX0;
        trackEl.style.transition = 'transform .45s cubic-bezier(.22,.61,.36,1)';
        if(Math.abs(dx) > 40) goSlide(curIdx + (dx < 0 ? 1 : -1));
        else updateSlider();
      }

      trackEl.addEventListener('mouseup',    endSwipe);
      trackEl.addEventListener('touchend',   endSwipe);
      trackEl.addEventListener('mouseleave', function(){ if(swipeActive){ swipeActive = false; updateSlider(); } });
    }

    // Cinema Event Listeners
    var cinemaBtn = $('nxp-cinema-btn');
    if (cinemaBtn) {
      cinemaBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        toggleCinema();
      });
    }

    // Herhangi bir yere tıklayınca/dokununca Sinema Modu durur ve butonlar geri gelir (USER REQUIREMENT)
    var galEl = $('nxp-gallery');
    if (galEl) {
      galEl.addEventListener('click', function(e) {
        if (cinemaActive) {
          if (e.target.closest('#nxp-close')) return;
          e.stopPropagation();
          stopCinema();
        }
      });
    }

    var slWrapEl = $('nxp-sl-wrap');
    if (slWrapEl) {
      slWrapEl.addEventListener('touchstart', function(e) {
        if (cinemaActive) {
          stopCinema();
        }
      }, { passive: true });
    }

    var speedsWrap = $('nxp-cinema-speeds');
    if (speedsWrap) {
      speedsWrap.addEventListener('click', function(e) {
        var btn = e.target.closest('.nxp-speed-btn');
        if (btn) {
          e.stopPropagation();
          setCinemaSpeed(btn.getAttribute('data-speed'));
        }
      });
    }

    var prevBtn = $('nxp-sl-prev');
    if(prevBtn) prevBtn.addEventListener('click', function(e){ e.stopPropagation(); goSlide(curIdx - 1); });
    var nextBtn = $('nxp-sl-next');
    if(nextBtn) nextBtn.addEventListener('click', function(e){ e.stopPropagation(); goSlide(curIdx + 1); });

    // Fullscreen Lightbox Controls
    var fsBtn = $('nxp-fullscreen-btn');
    if(fsBtn) {
      fsBtn.addEventListener('click', function(e){
        e.stopPropagation();
        var lb = $('nxp-lightbox');
        if(lb) {
          lb.classList.add('open');
          var lbImg = $('nxp-lb-img');
          if(lbImg && images[curIdx]) lbImg.src = images[curIdx];
          var lbCount = $('nxp-lb-counter');
          if(lbCount) lbCount.textContent = (curIdx + 1) + ' / ' + (images.length || 1);
        }
      });
    }

    var lbClose = $('nxp-lb-close');
    if(lbClose) lbClose.addEventListener('click', function(){ $('nxp-lightbox').classList.remove('open'); });
    var lbPrev = $('nxp-lb-prev');
    if(lbPrev) lbPrev.addEventListener('click', function(e){ e.stopPropagation(); goSlide(curIdx - 1); });
    var lbNext = $('nxp-lb-next');
    if(lbNext) lbNext.addEventListener('click', function(e){ e.stopPropagation(); goSlide(curIdx + 1); });

    // Keyboard navigation
    document.addEventListener('keydown', function(e){
      var overlay = $('nxp-overlay');
      if(!overlay || !overlay.classList.contains('nxp-open')) return;
      var lb = $('nxp-lightbox');
      if(lb && lb.classList.contains('open')) {
        if(e.key === 'Escape') lb.classList.remove('open');
        if(e.key === 'ArrowLeft') goSlide(curIdx - 1);
        if(e.key === 'ArrowRight') goSlide(curIdx + 1);
      if(e.code === 'Space') {
        if(document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'SELECT')) return;
        e.preventDefault();
        toggleCinema();
      }
        return;
      }
      if(e.key === 'ArrowLeft')  goSlide(curIdx - 1);
      if(e.key === 'ArrowRight') goSlide(curIdx + 1);
      if(e.code === 'Space') {
        if(document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'SELECT')) return;
        e.preventDefault();
        toggleCinema();
      }
      if(e.key === 'Escape')     closeModal();
    });

    /* ── Render Listing Dossier ── */
    function render(d){
      buildSlider(d.images || []);

      // Tag & Title & Location
      var tagEl = $('nxp-m-tag');
      if(tagEl) tagEl.textContent = (d.type || 'İlan') + ' · ' + (d.status || 'Satılık');

      var titleEl = $('nxp-m-title');
      if(titleEl) titleEl.textContent = d.title || '—';

      var locEl = $('nxp-m-loc-text');
      if(locEl) locEl.textContent = d.location || 'Ankara';

      var priceEl = $('nxp-m-price');
      if(priceEl) priceEl.textContent = d.price || 'Fiyat Sorunuz';

      // WhatsApp link prefill
      var waMsg = encodeURIComponent('✦ [NEXA VIP PORTFÖY TALEBİ]\\nReferans: ' + (d.title || 'İlan') + '\\nFiyat: ' + (d.price || '—') + '\\nDetaylı sunum dosyası ve yer gösterme randevusu almak istiyorum.');
      var waBtn = $('nxp-m-link');
      if(waBtn) waBtn.href = 'https://wa.me/905324514008?text=' + waMsg;

      // Executive Specification Cards (Iconized)
      var statIcons = {
        'oda': 'fa-bed',
        'alan': 'fa-ruler-combined',
        'durum': 'fa-shield-alt',
        'tür': 'fa-home',
        'konum': 'fa-map-marker-alt',
        'tapu durumu': 'fa-file-contract',
        'bina yaşı': 'fa-history',
        'bulunduğu kat': 'fa-layer-group',
        'ısıtma': 'fa-fire-alt',
        'balkon': 'fa-sun',
        'banyo': 'fa-bath',
        'kullanım durumu': 'fa-key'
      };

      var statsData = [];
      if(d.rooms)  statsData.push({ l: 'Oda Sayısı', v: d.rooms });
      if(d.sqm)    statsData.push({ l: 'Net / Brüt Alan', v: d.sqm });
      if(d.status) statsData.push({ l: 'İşlem Durumu', v: d.status });
      if(d.type)   statsData.push({ l: 'Mülk Türü', v: d.type });

      var usedLabels = new Set(statsData.map(function(s){ return s.l.toLowerCase(); }));
      (d.features || []).forEach(function(f){
        if(statsData.length >= 6) return;
        var lbl = (f.label || '').toLowerCase();
        if(!usedLabels.has(lbl)){
          statsData.push({ l: f.label, v: f.value });
          usedLabels.add(lbl);
        }
      });

      var statsEl = $('nxp-m-stats');
      if(statsEl) {
        statsEl.innerHTML = statsData.slice(0, 6).map(function(s){
          var norm = s.l.toLowerCase().trim();
          var iconClass = 'fa-check-circle';
          for(var key in statIcons) {
            if(norm.indexOf(key) !== -1) { iconClass = statIcons[key]; break; }
          }
          return '<div class="nxp-stat-card">' +
            '<div class="nxp-stat-icon"><i class="fas ' + iconClass + '"></i></div>' +
            '<div class="nxp-stat-content">' +
              '<span class="nxp-stat-l">' + esc(s.l) + '</span>' +
              '<span class="nxp-stat-v" title="' + esc(s.v) + '">' + esc(s.v) + '</span>' +
            '</div>' +
          '</div>';
        }).join('');
      }

      // Rest features
      var restFeats = (d.features || []).filter(function(f){
        return !usedLabels.has((f.label || '').toLowerCase());
      });
      var featsEl = $('nxp-m-feats');
      if(featsEl) {
        featsEl.innerHTML = restFeats.length
          ? '<div class="nxp-feats-title"><i class="fas fa-layer-group"></i> Donatılar &amp; Öne Çıkan Özellikler</div><div class="nxp-feat-grid">' +
            restFeats.map(function(f){
              return '<div class="nxp-feat-row"><span class="fl">' + esc(f.label) + '</span><span class="fv">' + esc(f.value) + '</span></div>';
            }).join('') + '</div>'
          : '';
      }

      // Description
      var descEl = $('nxp-m-desc');
      if(descEl) {
        if(d.description){
          descEl.innerHTML = '<div style="font-size:0.65rem;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:#d4af37;margin-bottom:8px;"><i class="fas fa-quote-left" style="margin-right:6px;"></i>Gayrimenkul Mühendisi Ekspertiz Notu</div>' + esc(d.description);
          descEl.style.display = '';
        } else {
          descEl.style.display = 'none';
        }
      }

      var loaderEl = $('nxp-loader');
      if(loaderEl) loaderEl.style.display = 'none';
      var bodyEl = $('nxp-body');
      if(bodyEl) bodyEl.style.display = '';
    }

    /* ── Open / Close Modal ── */
    function openModal(cbUrl){
      if(!cbUrl) return;
      console.log('[NexaPreview Unified] Opening →', cbUrl);

      images = []; curIdx = 0;
      var track = $('nxp-sl-track'); if(track) track.innerHTML = '';
      var thumbs = $('nxp-thumbs'); if(thumbs) thumbs.innerHTML = '';
      var count = $('nxp-sl-count'); if(count) count.innerHTML = '<i class="fas fa-camera"></i> <span>1 / 1</span>';

      var bodyEl = $('nxp-body'); if(bodyEl) bodyEl.style.display = 'none';
      var loaderEl = $('nxp-loader');
      if(loaderEl) {
        loaderEl.style.display = 'flex';
        var msg = $('nxp-loader-msg');
        if(msg) msg.textContent = 'VIP Portföy Verileri Doğrulanıyor…';
      }

      var overlay = $('nxp-overlay');
      if(overlay) overlay.classList.add('nxp-open');
      document.body.style.overflow = 'hidden';

      var modalEl = $('nxp-modal');
      if(modalEl) modalEl.scrollTop = 0;

      fetch('/api/listing/preview?url=' + encodeURIComponent(cbUrl))
        .then(function(r){ return r.json(); })
        .then(function(d){
          if(!d.ok) throw new Error(d.error || 'Bilinmeyen hata');
          d.url = cbUrl;
          window._currentPreviewData = d;
          render(d);
        })
        .catch(function(err){
          if(loaderEl) {
            loaderEl.style.display = 'flex';
            var msg = $('nxp-loader-msg');
            if(msg) msg.textContent = '⚠ ' + (err.message || 'Sayfa alınamadı');
          }
        });
    }

    function closeModal(){
      var overlay = $('nxp-overlay');
      if(overlay) overlay.classList.remove('nxp-open');
      document.body.style.overflow = '';
      var lb = $('nxp-lightbox');
      if(lb) lb.classList.remove('open');
      var kredi = $('nxp-kredi-panel');
      if(kredi) kredi.style.display = 'none';
    }

    var closeBtn = $('nxp-close');
    if(closeBtn) closeBtn.addEventListener('click', closeModal);
    var closeBtn2 = $('nxp-m-close2');
    if(closeBtn2) closeBtn2.addEventListener('click', closeModal);
    var overlayEl = $('nxp-overlay');
    if(overlayEl) {
      overlayEl.addEventListener('click', function(e){
        if(e.target === overlayEl) closeModal();
      });
    }

    window.NexaPreview = { open: openModal, close: closeModal };
  })();

  // ── Kredi Simülatörü Fonksiyonları ──
  window.nexaShowKredi = function () {
    var panel = document.getElementById('nxp-kredi-panel');
    if (!panel) return;
    var isOpen = panel.style.display !== 'none';
    panel.style.display = isOpen ? 'none' : 'block';
    if (!isOpen) {
      var priceEl = document.getElementById('nxp-m-price');
      if (priceEl) {
        var raw = priceEl.textContent.replace(/[^0-9]/g, '');
        var val = parseFloat(raw) || 0;
        if (val > 0) {
          var krediTutari = Math.round(val * 0.80);
          var amountInput = document.getElementById('nxp-kredi-amount');
          if (amountInput && !amountInput.value) {
            amountInput.value = krediTutari;
          }
        }
      }
    }
  };

  window.nexaKrediHesapla = function () {
    var P = parseFloat(document.getElementById('nxp-kredi-amount').value) || 0;
    var n = parseFloat(document.getElementById('nxp-kredi-vade').value)   || 120;
    var r = parseFloat(document.getElementById('nxp-kredi-faiz').value)   / 100;

    if (!P || P <= 0) {
      alert('Lütfen kredi tutarını giriniz.');
      return;
    }
    if (!r || r <= 0) {
      alert('Lütfen faiz oranını giriniz.');
      return;
    }

    var taksit = P * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    var toplam  = taksit * n;
    var faiz    = toplam - P;

    var fmt = function (v) {
      return Math.round(v).toLocaleString('tr-TR') + ' ₺';
    };

    var taksitEl = document.getElementById('nxp-k-taksit');
    if(taksitEl) taksitEl.textContent = fmt(taksit);
    var toplamEl = document.getElementById('nxp-k-toplam');
    if(toplamEl) toplamEl.textContent = fmt(toplam);
    var faizEl = document.getElementById('nxp-k-faiz');
    if(faizEl) faizEl.textContent = fmt(faiz);
    var resEl = document.getElementById('nxp-kredi-result');
    if(resEl) resEl.style.display = 'block';
  };

  // ── NEXA Persona Intelligence Swarm Controller ────────────────────────
  (function () {
    'use strict';

    function renderPersonaIntelligence(data) {
      if (!data) return;
      if (data.data) data = data.data;
      if (data.ok === false) return;
      try {

      // 1. Executive Verdict
      var verdictEl = document.getElementById('nxp-p-verdict-text');
      if (verdictEl) verdictEl.textContent = data.executive_summary || '';

      // 2. Top 3 Personas
      var personasGrid = document.getElementById('nxp-p-personas-grid');
      if (personasGrid && Array.isArray(data.top_personas)) {
        personasGrid.innerHTML = data.top_personas.map(function(p) {
          return '<div class="nxp-p-persona-card">' +
            '<div class="nxp-p-persona-card-header">' +
              '<div class="nxp-p-p-icon"><i class="fas ' + (p.icon || 'fa-user-check') + '"></i></div>' +
              '<div class="nxp-p-score-badge">%' + p.score + ' Uyum</div>' +
            '</div>' +
            '<div class="nxp-p-p-title">' + (p.title || '') + '</div>' +
            '<p class="nxp-p-p-desc">' + (p.suitability || '') + '</p>' +
          '</div>';
        }).join('');
      }

      // 3. Pillar 1: Demographic Scout
      var pDemo = document.getElementById('nxp-p-pillar-demo');
      if (pDemo) {
        pDemo.innerHTML =
          '<div class="nxp-p-pill-item"><span class="nxp-p-pill-lbl">Hedef Kategori:</span><span class="nxp-p-pill-desc">' + (data.primary_category || '—') + '</span></div>' +
          '<div class="nxp-p-pill-item"><span class="nxp-p-pill-lbl">Yaşam Ölçeği:</span><span class="nxp-p-pill-desc">' + (data.ideal_scale || '—') + '</span></div>' +
          '<div class="nxp-p-pill-item"><span class="nxp-p-pill-lbl">Kapasite Notu:</span><span class="nxp-p-pill-desc">' + (data.capacity_detail || '—') + '</span></div>';
      }

      // 4. Pillar 2: Financial Yield
      var pFin = document.getElementById('nxp-p-pillar-finance');
      if (pFin && data.financial_analysis) {
        var metricsHtml = (data.financial_analysis.financial_metrics || []).map(function(m) {
          return '<div class="nxp-p-pill-item"><span class="nxp-p-pill-lbl">' + m.label + ': ' + m.value + '</span><span class="nxp-p-pill-desc">' + m.desc + '</span></div>';
        }).join('');
        var verdictHtml = '<div style="margin-top:6px; font-size:11px; color:#cbd5e1; font-style:italic;">💡 ' + (data.financial_analysis.investor_verdict || '') + '</div>';
        pFin.innerHTML = metricsHtml + verdictHtml;
      }

      // 5. Pillar 3: Location Dynamics
      var pLoc = document.getElementById('nxp-p-pillar-loc');
      if (pLoc && data.location_analysis) {
        var badgeHtml = '<div style="margin-bottom:8px;"><span class="nxp-p-badge nxp-p-badge-subtle" style="color:#fde047; font-size:11px;">📍 ' + (data.location_analysis.region_badge || data.location_analysis.district) + '</span></div>';
        var microHtml = (data.location_analysis.micro_features || []).map(function(f) {
          return '<div class="nxp-p-pill-item"><span class="nxp-p-pill-lbl">• ' + f.title + ':</span><span class="nxp-p-pill-desc">' + f.desc + '</span></div>';
        }).join('');
        pLoc.innerHTML = badgeHtml + microHtml;
      }

      // 6. Pillar 4: Honest Advisory Auditor
      var pAud = document.getElementById('nxp-p-pillar-auditor');
      if (pAud && data.auditor_analysis) {
        var uspTags = (data.auditor_analysis.key_usps || []).map(function(u) {
          return '<div class="nxp-p-usp-tag"><i class="fas fa-check-circle"></i> <span>' + u + '</span></div>';
        }).join('');
        var antiTags = (data.auditor_analysis.anti_personas || []).map(function(a) {
          return '<div class="nxp-p-anti-tag"><i class="fas fa-exclamation-triangle"></i> <span>Uygun Değil: ' + a + '</span></div>';
        }).join('');
        var noteHtml = '<div style="margin-top:8px; font-size:10.5px; color:#94a3b8; font-style:italic;">' + (data.auditor_analysis.advisory_honesty_note || '') + '</div>';
        pAud.innerHTML = uspTags + antiTags + noteHtml;
      }

      // 7. WhatsApp CTA Message
      var waBtn = document.getElementById('nxp-p-wa-btn');
      if (waBtn) {
        var pTitle = (data.listing_ref && data.listing_ref.title) ? data.listing_ref.title : '';
        var waMsg = 'Merhaba Yiğit Bey, Coldwell Banker "' + pTitle + '" portföyünüzün NEXA AI Swarm "Kimler İçin Uygun" analizini inceledim. Detaylı görüşmek ve randevu planlamak istiyorum.';
        waBtn.href = 'https://wa.me/905324514008?text=' + encodeURIComponent(waMsg);
      }
      } catch(err) {
        console.error('[renderPersonaIntelligence] Caught internal error:', err);
      }
    }

    window.openPersonaIntelligenceModal = function(trigger) {
      var overlay = document.getElementById('nxp-persona-overlay');
      var box = document.getElementById('nxp-persona-box');
      var loader = document.getElementById('nxp-p-loader');
      var content = document.getElementById('nxp-p-content');
      if (!overlay || !box) return;

      var title = '', price = '', loc = '', type = 'Satılık', rooms = '', area = '', prop = 'Konut', url = '', img = '';

      if (trigger && trigger.dataset) {
        title = trigger.dataset.title || '';
        price = trigger.dataset.price || '';
        loc = trigger.dataset.loc || '';
        type = trigger.dataset.type || '';
        rooms = trigger.dataset.rooms || '';
        area = trigger.dataset.area || '';
        prop = trigger.dataset.prop || '';
        url = trigger.dataset.url || '';
        img = trigger.dataset.img || '';
      } else if (trigger && typeof trigger === 'object') {
        title = trigger.title || '';
        price = trigger.price || '';
        loc = trigger.location || trigger.loc || '';
        type = trigger.status || trigger.type || 'Satılık';
        rooms = trigger.rooms || '';
        area = trigger.sqm || trigger.area || '';
        prop = trigger.type || trigger.property_type || 'Konut';
        url = trigger.url || trigger.link || '';
        img = (trigger.images && trigger.images[0]) || trigger.img || trigger.image || '';
      }

      // Determine Satılık vs Kiralık
      var isRental = (type && (type.toLowerCase().includes('kira') || type.toLowerCase().includes('kiralık'))) ||
                     (title && (title.toLowerCase().includes('kiralık') || title.toLowerCase().includes('kiralik')));

      // Reset & Apply Theme
      box.classList.remove('nxp-theme-gold', 'nxp-theme-emerald');
      if (isRental) {
        box.classList.add('nxp-theme-emerald');
      } else {
        box.classList.add('nxp-theme-gold');
      }

      // Set initial skeleton info
      var heroImg = document.getElementById('nxp-p-hero-img');
      if (heroImg) heroImg.src = img || 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=600&q=80';
      var badgeTx = document.getElementById('nxp-p-badge-tx');
      if (badgeTx) badgeTx.textContent = isRental ? 'KİRALIK' : 'SATILIK';
      var badgeRooms = document.getElementById('nxp-p-badge-rooms');
      if (badgeRooms) badgeRooms.textContent = rooms || '—';
      var badgeArea = document.getElementById('nxp-p-badge-area');
      if (badgeArea) badgeArea.textContent = area ? (area.includes('m') ? area : area + ' m²') : '—';
      var badgeType = document.getElementById('nxp-p-badge-type');
      if (badgeType) badgeType.textContent = prop || 'Konut';
      var titleEl = document.getElementById('nxp-p-title');
      if (titleEl) titleEl.textContent = title || 'Coldwell Banker Portföyü';
      var locEl = document.getElementById('nxp-p-loc');
      if (locEl) locEl.textContent = loc || 'Ankara';
      var priceEl = document.getElementById('nxp-p-price');
      if (priceEl) priceEl.textContent = price || 'Fiyat sorunuz';

      // Open Modal
      overlay.classList.add('open');
      document.body.style.overflow = 'hidden';
      box.scrollTop = 0;

      // Show loader
      if (loader) loader.style.display = 'flex';
      if (content) content.style.display = 'none';

      var apiUrl = '/api/portfolio/persona-intelligence?url=' + encodeURIComponent(url) +
                   '&title=' + encodeURIComponent(title) +
                   '&type=' + encodeURIComponent(isRental ? 'Kiralık' : 'Satılık') +
                   '&price=' + encodeURIComponent(price) +
                   '&loc=' + encodeURIComponent(loc) +
                   '&rooms=' + encodeURIComponent(rooms) +
                   '&area=' + encodeURIComponent(area) +
                   '&property_type=' + encodeURIComponent(prop) +
                   '&img=' + encodeURIComponent(img);

      fetch(apiUrl)
        .then(function(r) { return r.json(); })
        .then(function(res) {
          if (loader) loader.style.display = 'none';
          if (content) content.style.display = 'flex';
          var intel = (res && res.data) ? res.data : res;
          renderPersonaIntelligence(intel);
        })
        .catch(function(err) {
          if (loader) loader.style.display = 'none';
          if (content) content.style.display = 'flex';
          console.error('[PersonaIntelligence] Fetch error:', err);
        });
    };

    window.closePersonaModal = function() {
      var overlay = document.getElementById('nxp-persona-overlay');
      if (overlay) overlay.classList.remove('open');
      var previewOv = document.getElementById('nxp-overlay');
      if (previewOv && previewOv.classList.contains('nxp-open')) {
        document.body.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = '';
      }
    };

    window.openPersonaFromPreview = function() {
      if (window._currentPreviewData) {
        window.openPersonaIntelligenceModal(window._currentPreviewData);
      } else {
        var title = document.getElementById('nxp-m-title') ? document.getElementById('nxp-m-title').textContent : '';
        var price = document.getElementById('nxp-m-price') ? document.getElementById('nxp-m-price').textContent : '';
        var loc = document.getElementById('nxp-m-loc-text') ? document.getElementById('nxp-m-loc-text').textContent : '';
        var tag = document.getElementById('nxp-m-tag') ? document.getElementById('nxp-m-tag').textContent : '';
        window.openPersonaIntelligenceModal({
          title: title,
          price: price,
          location: loc,
          status: tag.includes('Kiralık') ? 'Kiralık' : 'Satılık'
        });
      }
    };

    var overlay = document.getElementById('nxp-persona-overlay');
    if (overlay) {
      overlay.addEventListener('click', function(e) {
        if (e.target === overlay) window.closePersonaModal();
      });
    }

    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') {
        var ov = document.getElementById('nxp-persona-overlay');
        if (ov && ov.classList.contains('open')) window.closePersonaModal();
      }
    });
  })();
