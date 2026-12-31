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
