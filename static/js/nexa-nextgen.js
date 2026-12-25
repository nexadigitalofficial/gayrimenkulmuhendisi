/* ==========================================================================
   NEXA NEXT-GEN INTERACTION ENGINE v1.0
   Spotlight · 3D Tilt · Magnetic CTAs · Kinetic Headline · Reveal Fallback
   Map Fly-To · Wizard Presets · Back-to-top Ring
   Zero dependencies, rAF-throttled, pointer:fine gated, reduced-motion aware.
   ========================================================================== */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ── 1. Map Fly-To (Ankara prestige corridors) ── */
  window.flyNexaMap = function (lat, lng, zoom, btn) {
    document.querySelectorAll('.nxa-fly-pill').forEach(function (b) { b.classList.remove('active'); });
    if (btn) btn.classList.add('active');
    var map = window.nexaMap;
    if (!map) return;
    try {
      if (reduceMotion) map.setView([lat, lng], zoom);
      else map.flyTo([lat, lng], zoom, { duration: 1.4, easeLinearity: 0.2 });
    } catch (e) { /* noop */ }
    if (window.innerWidth <= 768) {
      var mc = document.getElementById('mapContainer');
      if (mc) mc.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    }
  };

  /* ── 2. Valuation wizard 1-tap presets ── */
  window.nxaSetPreset = function (inputId, value, btn) {
    var inp = document.getElementById(inputId);
    if (!inp) return;
    inp.value = value;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    if (btn && btn.parentElement) {
      btn.parentElement.querySelectorAll('.nxa-preset-chip').forEach(function (c) { c.classList.remove('active'); });
      btn.classList.add('active');
    }
  };

  /* ── 3. Kinetic headline (word split preserving inline elements) ── */
  function splitKinetic(el) {
    if (!el || el.dataset.nxSplit) return;
    el.dataset.nxSplit = '1';
    var i = 0;
    Array.prototype.slice.call(el.childNodes).forEach(function (node) {
      if (node.nodeType === 3) {
        var frag = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          var s = document.createElement('span');
          s.className = 'nx-word';
          s.style.setProperty('--i', i++);
          s.textContent = part;
          frag.appendChild(s);
        });
        el.replaceChild(frag, node);
      } else if (node.nodeType === 1) {
        var wrap = document.createElement('span');
        wrap.className = 'nx-word';
        wrap.style.setProperty('--i', i++);
        el.replaceChild(wrap, node);
        wrap.appendChild(node);
      }
    });
  }

  /* ── 4. Spotlight + tilt (single delegated rAF-throttled listener) ── */
  var SPOT_SEL = '.award-card, .nxa-case-card, .nxa-service-card, .nxa-market-kpi-card, .nxa-market-chart-card';
  var TILT_SEL = '.nxc-card, .award-card, .nxa-case-card, .nxa-service-card, .nxa-bento-card, .nxa-cinema-card';
  var MAG_SEL = '.btn-primary, .nxa-nav-cta-gold, .ai-search-submit-btn';
  var pending = null, lastTilt = null, lastMag = null;

  function onPointer(e) {
    pending = e;
    if (onPointer._raf) return;
    onPointer._raf = requestAnimationFrame(function () {
      onPointer._raf = null;
      var ev = pending;
      if (!ev || !ev.target || !ev.target.closest) return;

      var spot = ev.target.closest(SPOT_SEL);
      if (spot) {
        var r = spot.getBoundingClientRect();
        spot.style.setProperty('--mx', (ev.clientX - r.left) + 'px');
        spot.style.setProperty('--my', (ev.clientY - r.top) + 'px');
      }

      var tilt = ev.target.closest(TILT_SEL);
      if (lastTilt && lastTilt !== tilt) { lastTilt.style.removeProperty('--rx'); lastTilt.style.removeProperty('--ry'); }
      if (tilt) {
        var t = tilt.getBoundingClientRect();
        var px = (ev.clientX - t.left) / t.width - 0.5;
        var py = (ev.clientY - t.top) / t.height - 0.5;
        tilt.style.setProperty('--ry', (px * 7).toFixed(2) + 'deg');
        tilt.style.setProperty('--rx', (-py * 6).toFixed(2) + 'deg');
      }
      lastTilt = tilt;

      var mag = ev.target.closest(MAG_SEL);
      if (lastMag && lastMag !== mag) { lastMag.style.setProperty('--mgx', '0px'); lastMag.style.setProperty('--mgy', '0px'); }
      if (mag) {
        var m = mag.getBoundingClientRect();
        mag.style.setProperty('--mgx', ((ev.clientX - (m.left + m.width / 2)) * 0.22).toFixed(1) + 'px');
        mag.style.setProperty('--mgy', ((ev.clientY - (m.top + m.height / 2)) * 0.3).toFixed(1) + 'px');
      }
      lastMag = mag;
    });
  }

  /* ── 5. Reveal fallback for browsers without scroll-driven animations ── */
  function revealFallback() {
    if (reduceMotion || !('IntersectionObserver' in window)) return;
    if (window.CSS && CSS.supports && CSS.supports('animation-timeline: view()')) return;
    var targets = document.querySelectorAll('.section-header, .award-card, .nxa-case-card, .nxa-service-card, .nxa-bento-card, .nxa-cinema-card, .nxa-market-kpi-card, .nxa-market-chart-card, .nxa-map-fly-bar, .contact-left, .contact-right');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('nxa-revealed'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    targets.forEach(function (el, idx) {
      el.classList.add('nxa-reveal-ready');
      el.style.transitionDelay = ((idx % 4) * 70) + 'ms';
      io.observe(el);
    });
  }

  /* ── 6. Back-to-top progress ring ── */
  function initTopRing() {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nx-top-ring';
    btn.setAttribute('aria-label', 'Sayfa başına dön');
    btn.innerHTML = '<i class="fas fa-arrow-up"></i>';
    btn.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); });
    document.body.appendChild(btn);
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        var h = document.documentElement.scrollHeight - window.innerHeight;
        var p = h > 0 ? Math.min(100, (window.scrollY / h) * 100) : 0;
        btn.style.setProperty('--nx-p', p.toFixed(1) + '%');
        btn.classList.toggle('visible', window.scrollY > window.innerHeight * 0.9);
      });
    }, { passive: true });
  }

  function init() {
    if (!reduceMotion) splitKinetic(document.querySelector('.hero h1.nx-kinetic'));
    if (finePointer && !reduceMotion) document.addEventListener('pointermove', onPointer, { passive: true });
    revealFallback();
    initTopRing();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
