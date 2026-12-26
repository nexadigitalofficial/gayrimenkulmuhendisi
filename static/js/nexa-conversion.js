/* ==========================================================================
   NEXA CONVERSION & INTERACTIVE SUITE v1.0
   1) Bidirectional Map Corridor <-> Portfolio Filter Sync
   2) Compare Summary Export (WhatsApp + Printable PDF)
   3) Instant Payment / Down-Payment / ROI Simulator Modal
   4) Price Alert & VIP Callback Capture (Firebase/CRM-ready + WA handoff)
   5) Automatic SEO /proje/<slug> & Simulator links on rendered project cards
   ========================================================================== */
(function () {
  'use strict';

  const WA_PHONE = '905324514008';

  function slugifyTr(str) {
    const map = { 'ç': 'c', 'Ç': 'c', 'ğ': 'g', 'Ğ': 'g', 'ı': 'i', 'İ': 'i', 'ö': 'o', 'Ö': 'o', 'ş': 's', 'Ş': 's', 'ü': 'u', 'Ü': 'u' };
    return String(str || '')
      .replace(/[çÇğĞıİöÖşŞüÜ]/g, (ch) => map[ch] || ch)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'proje';
  }

  function formatTRY(n) {
    return '₺' + Math.round(Number(n) || 0).toLocaleString('tr-TR');
  }

  function showToast(msg) {
    let t = document.getElementById('nxConvToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'nxConvToast';
      t.className = 'nx-conv-toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(window.__nxToastTimer);
    window.__nxToastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  }

  /* ── 1. Bidirectional Map Corridor <-> Portfolio Filter Sync ── */
  const CORRIDOR_KEYWORDS = [
    { match: 'tüm ankara', query: '' },
    { match: 'çankaya', query: 'Çankaya' },
    { match: 'beytepe', query: 'Beytepe' },
    { match: 'incek', query: 'İncek' },
    { match: 'çayyolu', query: 'Çayyolu' },
    { match: 'gölbaşı', query: 'Gölbaşı' },
    { match: 'kazan', query: 'Kazan' },
  ];

  function bindMapPortfolioSync() {
    const pills = document.querySelectorAll('#nxaMapFlyBar .nxa-fly-pill');
    if (!pills.length) return;
    pills.forEach((pill) => {
      if (pill.dataset.nxSynced) return;
      pill.dataset.nxSynced = '1';
      pill.addEventListener('click', () => {
        const label = (pill.textContent || '')
          .toLocaleLowerCase('tr-TR')
          .replace(/i\u0307/g, 'i')
          .replace(/ı/g, 'i');
        const found = CORRIDOR_KEYWORDS.find((c) => {
          const m = c.match.toLocaleLowerCase('tr-TR').replace(/i\u0307/g, 'i').replace(/ı/g, 'i');
          return label.includes(m);
        });
        const input = document.getElementById('ecoQuickSearch');
        if (!found || !input) return;
        input.value = found.query;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        if (found.query) {
          showToast(`Portföy filtrelendi: ${found.query}`);
        } else {
          showToast('Tüm Ankara projeleri gösteriliyor');
        }
      });
    });
  }

  /* ── 2. Instant Payment / ROI Simulator Modal ── */
  function ensureSimModal() {
    if (document.getElementById('nxSimModalOverlay')) return;
    const wrap = document.createElement('div');
    wrap.id = 'nxSimModalOverlay';
    wrap.className = 'nx-conv-modal-overlay';
    wrap.innerHTML = `
      <div class="nx-conv-modal" role="dialog" aria-modal="true" aria-label="Ödeme ve Amortisman Simülatörü">
        <button type="button" class="nx-conv-close" id="nxSimClose" aria-label="Kapat">×</button>
        <span class="nx-conv-eyebrow">İnteraktif Finans &amp; Yatırım Aracı</span>
        <h3 class="nx-conv-title" id="nxSimTitle">Ödeme &amp; Kira Getirisi Simülatörü</h3>
        <div class="nx-conv-field">
          <label><span>Hedef Fiyat</span><strong id="nxSimPriceLbl">₺4.500.000</strong></label>
          <input type="range" id="nxSimPrice" min="1500000" max="25000000" step="100000" value="4500000" />
        </div>
        <div class="nx-conv-field">
          <label><span>Peşinat Oranı</span><strong id="nxSimDownLbl">%40</strong></label>
          <input type="range" id="nxSimDown" min="20" max="80" step="5" value="40" />
        </div>
        <div class="nx-conv-field">
          <label><span>Vade</span><strong id="nxSimTermLbl">36 Ay</strong></label>
          <input type="range" id="nxSimTerm" min="12" max="120" step="6" value="36" />
        </div>
        <div class="nx-conv-kpi-grid">
          <div class="nx-conv-kpi"><small>Peşinat</small><strong id="nxSimDownVal">—</strong></div>
          <div class="nx-conv-kpi"><small>Kalan Tutar</small><strong id="nxSimRemVal">—</strong></div>
          <div class="nx-conv-kpi"><small>Tahmini Taksit / Ay*</small><strong id="nxSimMonthlyVal">—</strong></div>
          <div class="nx-conv-kpi"><small>Tahmini Kira / Ay</small><strong id="nxSimRentVal" style="color:#34d399;">—</strong></div>
        </div>
        <p style="margin:0;font-size:11px;color:#64748b;">*Gösterge amaçlıdır; kesin ödeme tablosu ve kampanyalar için teyit alınız.</p>
        <div class="nx-conv-actions">
          <a id="nxSimWaBtn" class="nx-conv-btn nx-conv-btn-wa" target="_blank" rel="noopener" href="#">
            <i class="fab fa-whatsapp"></i> Senaryoyu Paylaş
          </a>
          <a id="nxSimDetailBtn" class="nx-conv-btn nx-conv-btn-gold" href="/#portfolio">
            <i class="fas fa-arrow-up-right-from-square"></i> Proje Sayfası
          </a>
        </div>
      </div>`;
    document.body.appendChild(wrap);

    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) wrap.classList.remove('open');
    });
    document.getElementById('nxSimClose').addEventListener('click', () => wrap.classList.remove('open'));
    ['nxSimPrice', 'nxSimDown', 'nxSimTerm'].forEach((id) => {
      document.getElementById(id).addEventListener('input', updateSim);
    });
  }

  let currentSimProject = 'Ankara Lansman Projesi';

  function updateSim() {
    const price = Number(document.getElementById('nxSimPrice').value);
    const downPct = Number(document.getElementById('nxSimDown').value);
    const months = Number(document.getElementById('nxSimTerm').value);
    const down = price * (downPct / 100);
    const rem = Math.max(0, price - down);
    const monthly = months > 0 ? rem / months : 0;
    const estRent = price / 165;

    document.getElementById('nxSimPriceLbl').textContent = formatTRY(price);
    document.getElementById('nxSimDownLbl').textContent = '%' + downPct;
    document.getElementById('nxSimTermLbl').textContent = months + ' Ay';
    document.getElementById('nxSimDownVal').textContent = formatTRY(down);
    document.getElementById('nxSimRemVal').textContent = formatTRY(rem);
    document.getElementById('nxSimMonthlyVal').textContent = formatTRY(monthly);
    document.getElementById('nxSimRentVal').textContent = formatTRY(estRent);

    const msg = `Merhaba Yiğit Bey, ${currentSimProject} için ödeme senaryosu:\n` +
      `• Hedef Fiyat: ${formatTRY(price)}\n` +
      `• Peşinat (%${downPct}): ${formatTRY(down)}\n` +
      `• Vade: ${months} Ay | Tahmini Taksit: ${formatTRY(monthly)}\nGüncel kampanya bilgisini alabilir miyim?`;
    document.getElementById('nxSimWaBtn').href = `https://wa.me/${WA_PHONE}?text=${encodeURIComponent(msg)}`;
  }

  window.openNexaSim = function (projectName, priceNumeric) {
    ensureSimModal();
    currentSimProject = projectName || 'Ankara Lansman Projesi';
    document.getElementById('nxSimTitle').textContent = currentSimProject;
    const p = Number(priceNumeric);
    const slider = document.getElementById('nxSimPrice');
    if (p && p >= 1500000) slider.value = Math.min(25000000, Math.round(p / 100000) * 100000);
    document.getElementById('nxSimDetailBtn').href = `/proje/${slugifyTr(currentSimProject)}`;
    updateSim();
    document.getElementById('nxSimModalOverlay').classList.add('open');
  };

  /* ── 3. Price Alert / VIP Info Request Modal ── */
  function ensureAlertModal() {
    if (document.getElementById('nxAlertModalOverlay')) return;
    const wrap = document.createElement('div');
    wrap.id = 'nxAlertModalOverlay';
    wrap.className = 'nx-conv-modal-overlay';
    wrap.innerHTML = `
      <div class="nx-conv-modal" role="dialog" aria-modal="true" aria-label="Fiyat Alarmı">
        <button type="button" class="nx-conv-close" id="nxAlertClose" aria-label="Kapat">×</button>
        <span class="nx-conv-eyebrow">NEXA Fiyat &amp; Lansman Takip Alarmı</span>
        <h3 class="nx-conv-title" id="nxAlertTitle">Fiyat Düşüşü / Güncelleme Alarmı</h3>
        <p style="margin:0 0 14px;color:#94a3b8;font-size:13px;">Bu projede yeni fiyat listesi, özel kampanya veya indirim çıktığında doğrudan bilgilendirelim.</p>
        <div class="nx-conv-field">
          <label>Ad Soyad</label>
          <input type="text" id="nxAlertName" placeholder="Örn: Ahmet Yılmaz" />
        </div>
        <div class="nx-conv-field">
          <label>Telefon / WhatsApp</label>
          <input type="tel" id="nxAlertPhone" placeholder="05XX XXX XX XX" />
        </div>
        <div class="nx-conv-actions">
          <button type="button" class="nx-conv-btn nx-conv-btn-gold" id="nxAlertSaveBtn">
            <i class="fas fa-bell"></i> Alarmı Kaydet
          </button>
          <a id="nxAlertWaBtn" class="nx-conv-btn nx-conv-btn-wa" target="_blank" rel="noopener" href="#">
            <i class="fab fa-whatsapp"></i> WhatsApp'tan Sor
          </a>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) wrap.classList.remove('open');
    });
    document.getElementById('nxAlertClose').addEventListener('click', () => wrap.classList.remove('open'));
    document.getElementById('nxAlertSaveBtn').addEventListener('click', () => {
      const name = document.getElementById('nxAlertName').value.trim();
      const phone = document.getElementById('nxAlertPhone').value.trim();
      const prj = document.getElementById('nxAlertTitle').textContent;
      if (!phone) {
        showToast('Lütfen telefon numaranızı girin.');
        return;
      }
      try {
        const list = JSON.parse(localStorage.getItem('nexa_price_alerts') || '[]');
        list.unshift({ project: prj, name, phone, ts: new Date().toISOString() });
        localStorage.setItem('nexa_price_alerts', JSON.stringify(list.slice(0, 30)));
      } catch (_) {}
      // Fire-and-forget lead capture to backend if available
      fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name || 'Fiyat Alarmı', phone, message: `Fiyat Alarmı: ${prj}` }),
      }).catch(() => {});
      wrap.classList.remove('open');
      showToast('Fiyat alarmınız kaydedildi ✓');
    });
  }

  window.openNexaPriceAlert = function (projectName) {
    ensureAlertModal();
    const prj = projectName || 'Ankara Projesi';
    document.getElementById('nxAlertTitle').textContent = prj;
    const msg = `Merhaba Yiğit Bey, ${prj} projesi için fiyat düşüşü veya yeni kampanya olduğunda bilgilendirilmek istiyorum.`;
    document.getElementById('nxAlertWaBtn').href = `https://wa.me/${WA_PHONE}?text=${encodeURIComponent(msg)}`;
    document.getElementById('nxAlertModalOverlay').classList.add('open');
  };

  /* ── 4. Compare Export Bar (WhatsApp + Printable PDF) ── */
  function injectCompareExportBar() {
    const card = document.querySelector('#nxaCompareModal .nxa-compare-modal-card, .nxa-compare-modal-overlay .nxa-compare-modal-card');
    if (!card || card.querySelector('.nx-compare-export-bar')) return;
    const bar = document.createElement('div');
    bar.className = 'nx-compare-export-bar';
    bar.innerHTML = `
      <button type="button" class="nx-conv-btn nx-conv-btn-wa" id="nxCmpShareWa">
        <i class="fab fa-whatsapp"></i> Karşılaştırmayı WhatsApp'ta Gönder
      </button>
      <button type="button" class="nx-conv-btn nx-conv-btn-ghost" id="nxCmpPrintPdf">
        <i class="fas fa-file-pdf"></i> PDF / Yazdır
      </button>`;
    card.appendChild(bar);

    document.getElementById('nxCmpShareWa').addEventListener('click', () => {
      const headers = Array.from(card.querySelectorAll('.nxa-compare-table thead th')).slice(1).map((th) => th.textContent.trim()).filter(Boolean);
      const summary = headers.length ? headers.join(' vs ') : 'Seçili Projeler';
      const msg = `Merhaba Yiğit Bey, sitede şu projeleri karşılaştırdım: ${summary}. Detaylı yatırım ve fiyat karşılaştırması alabilir miyim?`;
      window.open(`https://wa.me/${WA_PHONE}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    });
    document.getElementById('nxCmpPrintPdf').addEventListener('click', () => {
      window.print();
    });
  }

  /* ── 5. Auto-attach SEO Page + Simulator + Price Alert strip to Project Cards ── */
  function parsePriceNum(text) {
    const digits = String(text || '').replace(/[^\d]/g, '');
    const m = String(text || '').match(/(\d[\d.]{5,})/);
    if (m) return Number(m[1].replace(/\./g, '')) || 0;
    return digits.length >= 6 ? Number(digits.slice(0, 8)) : 0;
  }

  function enhanceProjectCards() {
    const cards = document.querySelectorAll('#projects-track > .nxc-card, #projects-track > .project-card');
    cards.forEach((card) => {
      if (card.querySelector('.nx-card-seo-row')) return;
      const titleEl = card.querySelector('h3, h4, .nxc-title, .card-title');
      const priceEl = card.querySelector('.nxc-img-price, .nxc-price');
      const body = card.querySelector('.nxc-body, .card-body') || card;
      const title = titleEl ? titleEl.textContent.trim() : '';
      if (!title) return;
      const slug = slugifyTr(title);
      const priceNum = priceEl ? parsePriceNum(priceEl.textContent) : 0;

      const row = document.createElement('div');
      row.className = 'nx-card-seo-row';

      const simBtn = document.createElement('button');
      simBtn.type = 'button';
      simBtn.innerHTML = '<i class="fas fa-calculator"></i> Taksit';
      simBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        window.openNexaSim(title, priceNum);
      });

      const alertBtn = document.createElement('button');
      alertBtn.type = 'button';
      alertBtn.innerHTML = '<i class="fas fa-bell"></i> Alarm';
      alertBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        window.openNexaPriceAlert(title);
      });

      const detailLink = document.createElement('a');
      detailLink.href = `/proje/${slug}`;
      detailLink.innerHTML = 'Detay <i class="fas fa-arrow-right"></i>';
      detailLink.addEventListener('click', (e) => e.stopPropagation());

      row.appendChild(simBtn);
      row.appendChild(alertBtn);
      row.appendChild(detailLink);
      body.appendChild(row);
    });
  }

  function init() {
    bindMapPortfolioSync();
    injectCompareExportBar();
    enhanceProjectCards();

    // Watch dynamically rendered project cards
    const track = document.getElementById('projects-track');
    if (track && window.MutationObserver) {
      let timer = null;
      const obs = new MutationObserver(() => {
        clearTimeout(timer);
        timer = setTimeout(enhanceProjectCards, 180);
      });
      obs.observe(track, { childList: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
