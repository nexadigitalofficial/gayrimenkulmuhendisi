/* ==========================================================================
   NEXA CRAFT MOTION v1 (Emil Kowalski / Vercel & Linear Motion Engineering)
   - Compositor-only GPU reveals (transform + opacity, never scale(0))
   - Fast, purposeful staggering (<= 55ms per sibling, capped at 240ms)
   - Zero layout thrash, full prefers-reduced-motion compliance
   ========================================================================== */
(function () {
  'use strict';

  const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (REDUCED) return;

  function initCraftMotion() {
    if (!('IntersectionObserver' in window)) return;

    // Target major editorial blocks without touching 3D globe or fixed overlays
    const selectors = [
      'main section > .container',
      'section[id] > .container',
      '#alici-paneli-section',
      '.alici-shell',
      '.portfolio-card',
      '.project-card',
      '.nxa-intel-card'
    ];

    const candidates = new Set();
    selectors.forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => {
        if (el.closest('#nxaGlobeIntroOverlay') || el.closest('.nxa-lounge-overlay')) return;
        const rect = el.getBoundingClientRect();
        // Skip above-the-fold hero elements so LCP stays 0ms instant!
        if (rect.top < window.innerHeight * 0.92 && rect.bottom > 0) return;
        candidates.add(el);
      });
    });

    if (!candidates.size) return;

    const io = new IntersectionObserver(
      (entries) => {
        let batchIdx = 0;
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          const delay = Math.min(batchIdx * 45, 220);
          batchIdx += 1;
          el.style.transitionDelay = delay + 'ms';
          el.classList.add('is-inview');
          // Clean up will-change & delay after transition completes
          setTimeout(() => {
            el.style.transitionDelay = '';
            el.style.willChange = 'auto';
          }, 520 + delay);
          io.unobserve(el);
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -36px 0px' }
    );

    candidates.forEach((el) => {
      el.classList.add('nxa-craft-reveal');
      io.observe(el);
    });
  }

  function applyWebGuidelinesAndHardening() {
    // 1. WCAG 2.1 AA Skip-to-Content Link (Vercel web-design-guidelines)
    if (!document.querySelector('.nxa-skip-link')) {
      const target = document.querySelector('main, #alici-paneli-section, #portfolio, section');
      if (target) {
        if (!target.id) target.id = 'nxaMainContent';
        const skip = document.createElement('a');
        skip.className = 'nxa-skip-link';
        skip.href = '#' + target.id;
        skip.textContent = 'İçeriğe Atla';
        document.body.insertBefore(skip, document.body.firstChild);
      }
    }

    // 2. Core Web Vitals: async decoding & lazy loading for off-screen images
    document.querySelectorAll('img').forEach((img) => {
      if (!img.hasAttribute('decoding')) img.setAttribute('decoding', 'async');
      const rect = img.getBoundingClientRect();
      if (!img.hasAttribute('loading') && rect.top > window.innerHeight * 1.15) {
        img.setAttribute('loading', 'lazy');
      }
    });

    // 3. OWASP Security: enforce rel="noopener noreferrer" on all target="_blank" links
    document.querySelectorAll('a[target="_blank"]').forEach((a) => {
      const rel = (a.getAttribute('rel') || '').toLowerCase();
      if (!rel.includes('noopener') || !rel.includes('noreferrer')) {
        a.setAttribute('rel', 'noopener noreferrer');
      }
    });

    // 4. Linear/Vercel power-user shortcut: press '/' to focus primary search input
    document.addEventListener('keydown', (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (document.activeElement && document.activeElement.isContentEditable)) return;
      const searchInput = document.querySelector('#heroAiInput, #heroSearchInput, .hero-ai-search-wrap input, input[type="search"]');
      if (searchInput) {
        e.preventDefault();
        searchInput.focus({ preventScroll: false });
      }
    });

    // 5. Emil Kowalski Sonner-style Toast System (window.nxaToast)
    window.nxaToast = function (message) {
      let stack = document.querySelector('.nxa-sonner-stack');
      if (!stack) {
        stack = document.createElement('div');
        stack.className = 'nxa-sonner-stack';
        stack.setAttribute('aria-live', 'polite');
        document.body.appendChild(stack);
      }
      const toast = document.createElement('div');
      toast.className = 'nxa-sonner-toast';
      toast.innerHTML = '<span class="nxa-sonner-dot"></span><span></span>';
      toast.querySelector('span:last-child').textContent = String(message || '');
      stack.appendChild(toast);
      requestAnimationFrame(() => toast.classList.add('is-shown'));
      setTimeout(() => {
        toast.classList.remove('is-shown');
        setTimeout(() => { try { toast.remove(); } catch (_) {} }, 260);
      }, 3200);
    };

    // 6. GPU-Only 2px Golden Scroll-Progress Hairline Bar
    if (!document.getElementById('nxaScrollProgress')) {
      const bar = document.createElement('div');
      bar.id = 'nxaScrollProgress';
      document.body.appendChild(bar);
      let ticking = false;
      const updateBar = () => {
        ticking = false;
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const pct = Math.min(1, Math.max(0, window.scrollY / max));
        bar.style.transform = 'scaleX(' + pct.toFixed(4) + ')';
      };
      window.addEventListener('scroll', () => {
        if (!ticking) { ticking = true; requestAnimationFrame(updateBar); }
      }, { passive: true });
      updateBar();
    }

    // 7. Lightweight Real-User Core Web Vitals Observer (LCP / CLS / FCP)
    window.__NXA_VITALS__ = window.__NXA_VITALS__ || { lcp: null, cls: 0, fcp: null };
    if ('PerformanceObserver' in window) {
      try {
        new PerformanceObserver((list) => {
          const entries = list.getEntries();
          if (entries.length) window.__NXA_VITALS__.lcp = Math.round(entries[entries.length - 1].startTime);
        }).observe({ type: 'largest-contentful-paint', buffered: true });
      } catch (_) {}
      try {
        new PerformanceObserver((list) => {
          list.getEntries().forEach((e) => {
            if (!e.hadRecentInput) window.__NXA_VITALS__.cls = +(window.__NXA_VITALS__.cls + e.value).toFixed(4);
          });
        }).observe({ type: 'layout-shift', buffered: true });
      } catch (_) {}
    }

    // 8. Safe PWA Service Worker Registration (Static Asset SWR Cache)
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/static/sw.js').catch(() => {});
      }, { once: true });
    }
  }

  function boot() {
    applyWebGuidelinesAndHardening();
    initCraftMotion();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
