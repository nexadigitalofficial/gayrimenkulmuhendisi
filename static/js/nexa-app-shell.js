/* ==========================================================================
   NEXA NATIVE APP SHELL JS v1.0
   1) Tactile micro-haptics (navigator.vibrate) on taps
   2) In-app PWA Install Prompt (Android beforeinstallprompt + iOS guide)
   3) Live Offline / Online status pill
   4) Bottom-Sheet swipe-down-to-close gesture
   5) Auto-syncing Bottom Dock active tab + tap-active-to-scroll-top
   6) Subtle Pull-to-Refresh gesture at scrollY === 0
   ========================================================================== */
(function () {
  'use strict';

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);

  function haptic(ms) {
    try {
      if (navigator.vibrate && window.innerWidth <= 768) navigator.vibrate(ms || 8);
    } catch (_) {}
  }

  /* ── 1. Tactile Haptics on Key Controls ── */
  function bindHaptics() {
    document.addEventListener('click', (e) => {
      if (e.target.closest('.dock-item, .quick-chip, .nxa-fly-pill, .nx-eco-view-btn, .nxc-compare-btn, .nx-conv-btn, .btn-primary')) {
        haptic(8);
      }
    }, { passive: true });
  }

  /* ── 2. Live Offline / Online Pill ── */
  function initNetworkStatus() {
    const pill = document.createElement('div');
    pill.className = 'nx-net-pill';
    pill.setAttribute('role', 'status');
    document.body.appendChild(pill);

    let timer = null;
    function show(text, isOnline) {
      pill.innerHTML = isOnline
        ? `<i class="fas fa-wifi"></i> ${text}`
        : `<i class="fas fa-wifi-slash"></i> ${text}`;
      pill.classList.toggle('online', isOnline);
      pill.classList.add('show');
      clearTimeout(timer);
      if (isOnline) {
        timer = setTimeout(() => pill.classList.remove('show'), 2600);
      }
    }

    window.addEventListener('offline', () => show('Çevrimdışı mod — önbellek aktif', false));
    window.addEventListener('online', () => show('Bağlantı yenilendi', true));
    if (!navigator.onLine) show('Çevrimdışı mod — önbellek aktif', false);
  }

  /* ── 3. In-App PWA Install Banner (Android + iOS Safari) ── */
  let deferredPrompt = null;

  function showInstallBanner(mode) {
    if (isStandalone) return;
    try {
      const dismissedAt = Number(localStorage.getItem('nexa_install_dismissed') || 0);
      if (Date.now() - dismissedAt < 1000 * 60 * 60 * 24 * 3) return; // 3 days cooldown
    } catch (_) {}
    if (document.getElementById('nxInstallSheet')) return;

    const sheet = document.createElement('div');
    sheet.id = 'nxInstallSheet';
    sheet.className = 'nx-install-sheet';
    const subText = mode === 'ios'
      ? 'Paylaş (⎙) → "Ana Ekrana Ekle" ile uygulama gibi kur'
      : 'Hızlı açılış, çevrimdışı erişim & tam ekran deneyim';
    const btnLabel = mode === 'ios' ? 'Nasıl?' : 'Uygulamayı Kur';

    sheet.innerHTML = `
      <img src="/static/icons/icon-192.png" alt="Yiğit Narin App" class="nx-install-icon" />
      <div class="nx-install-body">
        <strong>Yiğit Narin — CB VIP App</strong>
        <span>${subText}</span>
      </div>
      <button type="button" class="nx-install-cta" id="nxInstallBtn">${btnLabel}</button>
      <button type="button" class="nx-install-dismiss" id="nxInstallDismiss" aria-label="Kapat">×</button>`;
    document.body.appendChild(sheet);

    setTimeout(() => sheet.classList.add('show'), 400);

    document.getElementById('nxInstallDismiss').addEventListener('click', () => {
      sheet.classList.remove('show');
      try { localStorage.setItem('nexa_install_dismissed', String(Date.now())); } catch (_) {}
      setTimeout(() => sheet.remove(), 400);
    });

    document.getElementById('nxInstallBtn').addEventListener('click', async () => {
      haptic(12);
      if (mode === 'android' && deferredPrompt) {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice.catch(() => null);
        deferredPrompt = null;
        sheet.classList.remove('show');
        if (choice && choice.outcome === 'accepted') {
          try { localStorage.setItem('nexa_install_dismissed', String(Date.now() + 1e12)); } catch (_) {}
        }
        setTimeout(() => sheet.remove(), 400);
      } else {
        alert('iPhone / Safari\'de kurulum:\n1. Ekranın altındaki Paylaş simgesine dokunun.\n2. "Ana Ekrana Ekle" seçeneğini seçin.\n3. Sağ üstten "Ekle"ye basın.');
      }
    });
  }

  function initInstallPrompt() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      if (window.innerWidth <= 900) {
        setTimeout(() => showInstallBanner('android'), 3500);
      }
    });
    if (isIOS && !isStandalone) {
      setTimeout(() => showInstallBanner('ios'), 5000);
    }
  }

  /* ── 4. Bottom-Sheet Swipe-Down-to-Close Gesture ── */
  function initSheetSwipeClose() {
    let startY = 0;
    let activeSheet = null;
    let activeOverlay = null;
    let deltaY = 0;

    document.addEventListener('touchstart', (e) => {
      if (window.innerWidth > 768) return;
      const sheet = e.target.closest('.nx-conv-modal, .nxa-compare-modal-card');
      if (!sheet || sheet.scrollTop > 2) return;
      activeSheet = sheet;
      activeOverlay = sheet.closest('.nx-conv-modal-overlay, .nxa-compare-modal-overlay, .nxa-compare-modal');
      startY = e.touches[0].clientY;
      deltaY = 0;
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
      if (!activeSheet) return;
      deltaY = e.touches[0].clientY - startY;
      if (deltaY > 0) {
        activeSheet.style.transform = `translateY(${deltaY}px)`;
        activeSheet.style.transition = 'none';
      }
    }, { passive: true });

    document.addEventListener('touchend', () => {
      if (!activeSheet) return;
      const s = activeSheet;
      const o = activeOverlay;
      s.style.transition = 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)';
      if (deltaY > 110 && o) {
        haptic(10);
        s.style.transform = 'translateY(100%)';
        setTimeout(() => {
          o.classList.remove('open', 'active');
          s.style.transform = '';
        }, 220);
      } else {
        s.style.transform = '';
      }
      activeSheet = null;
      activeOverlay = null;
      deltaY = 0;
    }, { passive: true });
  }

  /* ── 5. Auto-Syncing Bottom Dock Active Tab + Tap-to-Top ── */
  function initDockSync() {
    const dockItems = Array.from(document.querySelectorAll('.mobile-bottom-dock .dock-item:not(.highlight-wa)'));
    if (!dockItems.length) return;

    // Map dock href hash to section elements
    const pairs = dockItems
      .map((item) => {
        const href = item.getAttribute('href') || '';
        if (href.startsWith('#') && href.length > 1) {
          const el = document.querySelector(href);
          return el ? { item, el } : null;
        }
        return null;
      })
      .filter(Boolean);

    function setActive(targetItem) {
      dockItems.forEach((d) => d.classList.toggle('nx-dock-active', d === targetItem));
    }
    if (dockItems[0]) setActive(dockItems[0]);

    if (pairs.length && window.IntersectionObserver) {
      const obs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const found = pairs.find((p) => p.el === entry.target);
              if (found) setActive(found.item);
            }
          });
        },
        { rootMargin: '-30% 0px -55% 0px', threshold: 0.01 }
      );
      pairs.forEach((p) => obs.observe(p.el));
    }

    // Active dock tab tapped again -> smooth scroll to top (native Instagram/Airbnb pattern)
    dockItems.forEach((item) => {
      item.addEventListener('click', (e) => {
        if (item.classList.contains('nx-dock-active') && (item.getAttribute('href') === '#home' || window.scrollY > 250)) {
          if (item.getAttribute('href') === '#home') {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }
      });
    });
  }

  /* ── 6. Subtle Pull-to-Refresh at scrollY === 0 ── */
  function initPullToRefresh() {
    if (window.innerWidth > 768) return;
    const pill = document.createElement('div');
    pill.className = 'nx-ptr-pill';
    pill.innerHTML = '<i class="fas fa-rotate-right"></i>';
    document.body.appendChild(pill);

    let startY = 0;
    let pulling = false;
    let triggered = false;

    window.addEventListener('touchstart', (e) => {
      if (window.scrollY <= 0 && e.touches.length === 1) {
        startY = e.touches[0].clientY;
        pulling = true;
        triggered = false;
      }
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (!pulling || window.scrollY > 2) return;
      const dy = e.touches[0].clientY - startY;
      if (dy > 65) {
        pill.classList.add('active');
        if (dy > 115 && !triggered) {
          triggered = true;
          haptic(14);
        }
      }
    }, { passive: true });

    window.addEventListener('touchend', () => {
      if (!pulling) return;
      pulling = false;
      if (triggered) {
        pill.classList.add('spinning');
        setTimeout(() => {
          window.location.reload();
        }, 420);
      } else {
        pill.classList.remove('active');
      }
    }, { passive: true });
  }

  function init() {
    bindHaptics();
    initNetworkStatus();
    initInstallPrompt();
    initSheetSwipeClose();
    initDockSync();
    initPullToRefresh();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
