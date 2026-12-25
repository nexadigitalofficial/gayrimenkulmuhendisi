/* ==========================================================================
   NEXA CORPORATE REAL ESTATE ECOSYSTEM CONTROLLER v1.0
   Live Search · View Mode (Vitrin / Grid) · Price Sort · Dynamic KPI Sync
   Non-destructive: augments existing carousels without altering data APIs.
   ========================================================================== */
(function () {
  'use strict';

  var VIEW_KEY = 'nx_eco_view_mode';
  var currentView = 'carousel';
  try {
    currentView = localStorage.getItem(VIEW_KEY) || 'carousel';
  } catch (e) {}

  function parseNumericPrice(text) {
    if (!text) return 0;
    var s = String(text);
    // Use first price range value (e.g. "2.100.000 - 3.900.000 TL")
    var m = s.match(/[\d\.]{4,}/);
    if (!m) return 0;
    var n = parseInt(m[0].replace(/\./g, ''), 10);
    return isNaN(n) ? 0 : n;
  }

  function getActiveTrack() {
    var portView = document.getElementById('portfolioView');
    if (portView && portView.style.display !== 'none') {
      return document.getElementById('portfolio-track');
    }
    return document.getElementById('projects-track');
  }

  function getActiveViewWrapper() {
    var portView = document.getElementById('portfolioView');
    if (portView && portView.style.display !== 'none') return portView;
    return document.getElementById('projectsView');
  }

  function updateEmptyNotice(track, visibleCount, query) {
    if (!track) return;
    var existing = track.querySelector('.nx-eco-empty-search');
    if (visibleCount === 0 && query) {
      if (!existing) {
        existing = document.createElement('div');
        existing.className = 'nx-eco-empty-search';
        existing.innerHTML =
          '<i class="fas fa-search" style="font-size:22px;color:#c9a45c;margin-bottom:10px;display:block;"></i>' +
          '<div style="font-weight:700;font-size:15px;color:#f8fafc;margin-bottom:4px;">Aramanızla eşleşen kayıt bulunamadı</div>' +
          '<div style="font-size:13px;color:#94a3b8;margin-bottom:14px;">Farklı bir semt, oda tipi veya proje adı deneyebilirsiniz.</div>' +
          '<button type="button" class="btn btn-primary btn-sm" onclick="window.nxEcoClearSearch()"><i class="fas fa-undo"></i> Aramayı Temizle</button>';
        track.appendChild(existing);
      }
    } else if (existing) {
      existing.remove();
    }
  }

  window.nxEcoApplySearch = function () {
    var input = document.getElementById('ecoQuickSearch');
    var clearBtn = document.getElementById('ecoSearchClear');
    var statusEl = document.getElementById('ecoResultStatus');
    var query = (input ? input.value : '').trim().toLocaleLowerCase('tr-TR');

    if (clearBtn) clearBtn.classList.toggle('visible', query.length > 0);

    var track = getActiveTrack();
    if (!track) return;

    var cards = track.querySelectorAll('.nxc-card, .project-card');
    var total = 0;
    var visible = 0;

    cards.forEach(function (card) {
      if (card.classList.contains('skeleton-card')) return;
      total++;
      var hay = (card.textContent || '').toLocaleLowerCase('tr-TR');
      var match = !query || hay.indexOf(query) !== -1;
      card.classList.toggle('nx-eco-hidden', !match);
      if (match) visible++;
    });

    updateEmptyNotice(track, visible, query);
    if (statusEl && total > 0) {
      statusEl.innerHTML = '<span class="nx-eco-live-dot"></span>' +
        (query ? visible + ' / ' + total + ' Eşleşme' : total + ' Aktif Kayıt');
    }
  };

  window.nxEcoClearSearch = function () {
    var input = document.getElementById('ecoQuickSearch');
    if (input) {
      input.value = '';
      input.focus();
    }
    window.nxEcoApplySearch();
  };

  window.nxEcoApplySort = function () {
    var sel = document.getElementById('ecoSortSelect');
    var mode = sel ? sel.value : 'default';
    var track = getActiveTrack();
    if (!track) return;

    var cards = Array.prototype.slice.call(track.querySelectorAll('.nxc-card, .project-card'))
      .filter(function (c) { return !c.classList.contains('skeleton-card'); });

    if (!cards.length) return;

    // Remember original order once
    cards.forEach(function (c, idx) {
      if (!c.dataset.ecoOrigIdx) c.dataset.ecoOrigIdx = String(idx);
    });

    cards.sort(function (a, b) {
      if (mode === 'default') {
        return parseInt(a.dataset.ecoOrigIdx || '0', 10) - parseInt(b.dataset.ecoOrigIdx || '0', 10);
      }
      var paEl = a.querySelector('.nxc-price, .nxc-img-price');
      var pbEl = b.querySelector('.nxc-price, .nxc-img-price');
      var pa = parseNumericPrice(paEl ? (paEl.getAttribute('data-price-try') || paEl.textContent) : '');
      var pb = parseNumericPrice(pbEl ? (pbEl.getAttribute('data-price-try') || pbEl.textContent) : '');
      if (mode === 'price_asc') return (pa || 9e15) - (pb || 9e15);
      if (mode === 'price_desc') return (pb || 0) - (pa || 0);
      if (mode === 'title_asc') {
        var ta = (a.querySelector('h3') ? a.querySelector('h3').textContent : '').trim();
        var tb = (b.querySelector('h3') ? b.querySelector('h3').textContent : '').trim();
        return ta.localeCompare(tb, 'tr');
      }
      return 0;
    });

    var frag = document.createDocumentFragment();
    cards.forEach(function (c) { frag.appendChild(c); });
    track.appendChild(frag);
  };

  window.nxEcoSetView = function (mode) {
    currentView = mode === 'grid' ? 'grid' : 'carousel';
    try { localStorage.setItem(VIEW_KEY, currentView); } catch (e) {}

    ['projects-track', 'portfolio-track'].forEach(function (id) {
      var tr = document.getElementById(id);
      if (tr) tr.classList.toggle('nx-eco-grid-mode', currentView === 'grid');
    });
    ['projectsView', 'portfolioView'].forEach(function (id) {
      var vw = document.getElementById(id);
      if (vw) vw.classList.toggle('nx-eco-grid-mode-active', currentView === 'grid');
    });

    document.querySelectorAll('.nx-eco-view-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-view') === currentView);
    });
  };

  function syncEcosystemKpis() {
    var projTrack = document.getElementById('projects-track');
    var portTrack = document.getElementById('portfolio-track');
    var kpiProj = document.getElementById('ecoKpiProjects');
    var kpiList = document.getElementById('ecoKpiListings');

    var pCount = projTrack ? projTrack.querySelectorAll('.project-card:not(.skeleton-card)').length : 0;
    var lCount = portTrack ? portTrack.querySelectorAll('.nxc-card:not(.skeleton-card)').length : 0;

    if (kpiProj && pCount > 0) kpiProj.textContent = String(pCount);
    if (kpiList && lCount > 0) kpiList.textContent = String(lCount);

    var statusEl = document.getElementById('ecoResultStatus');
    var activeTrack = getActiveTrack();
    if (statusEl && activeTrack) {
      var activeCount = activeTrack.querySelectorAll('.nxc-card:not(.skeleton-card), .project-card:not(.skeleton-card)').length;
      if (activeCount > 0) {
        statusEl.innerHTML = '<span class="nx-eco-live-dot"></span>' + activeCount + ' Aktif Kayıt';
      }
    }
  }

  function observeTracks() {
    ['projects-track', 'portfolio-track'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el || !('MutationObserver' in window)) return;
      var mo = new MutationObserver(function () {
        syncEcosystemKpis();
        var inp = document.getElementById('ecoQuickSearch');
        if (inp && inp.value.trim()) window.nxEcoApplySearch();
      });
      mo.observe(el, { childList: true });
    });
  }

  function bindTabSync() {
    ['tabBtnProjects', 'tabBtnPortfolio'].forEach(function (id) {
      var btn = document.getElementById(id);
      if (!btn) return;
      btn.addEventListener('click', function () {
        setTimeout(function () {
          window.nxEcoApplySearch();
          window.nxEcoSetView(currentView);
        }, 60);
      });
    });
  }

  function init() {
    window.nxEcoSetView(currentView);
    observeTracks();
    bindTabSync();
    syncEcosystemKpis();
    setTimeout(syncEcosystemKpis, 1200);
    setTimeout(syncEcosystemKpis, 3000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
