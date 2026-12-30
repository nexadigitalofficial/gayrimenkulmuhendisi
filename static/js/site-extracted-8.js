// ══════════════════════════════════════════════════════════════════════════
  // NEXA MODULAR DRAWER & INLINE REPARENTING CONTROLLERS (FIXED)
  // ══════════════════════════════════════════════════════════════════════════
  const _nxaModuleNodes = { district: null, roi: null };

  function _ensureModuleRefs() {
    if (!_nxaModuleNodes.district) {
      const dBody = document.querySelector('#nxaDistrictDrawer .nxa-drawer-body');
      if (dBody && dBody.firstElementChild) _nxaModuleNodes.district = dBody.firstElementChild;
    }
    if (!_nxaModuleNodes.roi) {
      _nxaModuleNodes.roi = document.getElementById('roiMatrixSection');
    }
  }

  function _restoreModuleToDrawer(type) {
    _ensureModuleRefs();
    const drawerBody = document.querySelector(type === 'district' ? '#nxaDistrictDrawer .nxa-drawer-body' : '#nxaRoiDrawer .nxa-drawer-body');
    const node = _nxaModuleNodes[type];
    if (drawerBody && node && node.parentElement !== drawerBody) {
      drawerBody.appendChild(node);
    }
    const wrap = document.getElementById(type === 'district' ? 'districtInlineContainer' : 'roiInlineContainer');
    const btn = document.getElementById(type === 'district' ? 'btnToggleDistrictInline' : 'btnToggleRoiInline');
    if (wrap) wrap.style.display = 'none';
    if (btn) btn.innerHTML = '<i class="fas fa-expand-alt"></i> Sayfada Göster';
  }

  function openModularDrawer(type) {
    _restoreModuleToDrawer(type);
    const overlay = document.getElementById('nxaDrawerOverlay');
    const districtDrawer = document.getElementById('nxaDistrictDrawer');
    const roiDrawer = document.getElementById('nxaRoiDrawer');

    if (overlay) overlay.classList.add('active');
    document.body.style.overflow = 'hidden';

    if (type === 'district' && districtDrawer) {
      districtDrawer.classList.add('active');
      if (typeof switchDistrictTab === 'function') {
        switchDistrictTab('cankaya');
      }
    } else if (type === 'roi' && roiDrawer) {
      roiDrawer.classList.add('active');
    }
  }

  function closeModularDrawer() {
    const overlay = document.getElementById('nxaDrawerOverlay');
    const districtDrawer = document.getElementById('nxaDistrictDrawer');
    const roiDrawer = document.getElementById('nxaRoiDrawer');

    if (overlay) overlay.classList.remove('active');
    if (districtDrawer) districtDrawer.classList.remove('active');
    if (roiDrawer) roiDrawer.classList.remove('active');

    document.body.style.overflow = '';
  }

  function toggleModularInline(type) {
    _ensureModuleRefs();
    const wrapId = type === 'district' ? 'districtInlineContainer' : 'roiInlineContainer';
    const btnId = type === 'district' ? 'btnToggleDistrictInline' : 'btnToggleRoiInline';
    const wrap = document.getElementById(wrapId);
    const btn = document.getElementById(btnId);
    const node = _nxaModuleNodes[type];

    if (!wrap) return;

    if (wrap.style.display === 'none' || !wrap.style.display) {
      if (node && node.parentElement !== wrap) {
        wrap.appendChild(node);
      }
      wrap.style.display = 'block';
      if (type === 'district' && typeof switchDistrictTab === 'function') {
        switchDistrictTab('cankaya');
      }
      if (btn) btn.innerHTML = '<i class="fas fa-compress-alt"></i> Sayfada Daralt';
      wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      _restoreModuleToDrawer(type);
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 1. MULTI-CURRENCY ENGINE (₺ TRY / $ USD / € EUR)
  // ══════════════════════════════════════════════════════════════════════════
  window.NEXA_FX = { TRY: 1, USD: 38.5, EUR: 41.8 };
  window.NEXA_CURRENCY = localStorage.getItem('nexa_currency') || 'TRY';

  function _parseTryAmount(raw) {
    if (!raw) return null;
    const str = String(raw).trim();
    if (str.includes('$') || str.includes('€') || str.toUpperCase().includes('USD') || str.toUpperCase().includes('EUR')) return null;
    const digits = str.replace(/[^\d]/g, '');
    const val = parseInt(digits, 10);
    return (!val || isNaN(val) || val < 1000) ? null : val;
  }

  function _parseTryRange(raw) {
    if (!raw) return null;
    const str = String(raw).trim();
    if (str.includes('$') || str.includes('€') || str.toUpperCase().includes('USD') || str.toUpperCase().includes('EUR')) return null;
    const parts = str.split(/\s*[-–—]\s*/).filter(Boolean);
    if (parts.length >= 2) {
      const a = _parseTryAmount(parts[0]);
      const b = _parseTryAmount(parts[1]);
      if (a && b) return [a, b];
    }
    const single = _parseTryAmount(str);
    return single ? [single] : null;
  }

  function _formatCurrencyValue(tryVal, currency, isCompact, isMonthly) {
    const rate = window.NEXA_FX[currency] || 1;
    const converted = tryVal / rate;
    const sym = currency === 'USD' ? '$' : (currency === 'EUR' ? '€' : '₺');
    const suffix = isMonthly ? '/ay' : '';
    if (isCompact) {
      if (converted >= 1000000) return `${sym}${(converted / 1000000).toFixed(1)}M${suffix}`;
      if (converted >= 1000) return `${sym}${Math.round(converted / 1000)}K${suffix}`;
      return `${sym}${Math.round(converted)}${suffix}`;
    }
    return `${sym}${Math.round(converted).toLocaleString('tr-TR')}${suffix}`;
  }

  window.applyCurrencyConversion = function() {
    const curr = window.NEXA_CURRENCY || 'TRY';
    document.querySelectorAll('.nxa-curr-btn[data-currency]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.currency === curr);
    });
    document.querySelectorAll('[data-price-try]').forEach(el => {
      const raw = el.getAttribute('data-price-try') || '';
      const isCompact = el.getAttribute('data-compact') === '1';
      const isMonthly = raw.toLowerCase().includes('/ay');
      const vals = _parseTryRange(raw);
      if (curr === 'TRY') {
        if (isCompact && vals) {
          el.textContent = vals.length === 2
            ? `${_formatCurrencyValue(vals[0], 'TRY', true, false)} – ${_formatCurrencyValue(vals[1], 'TRY', true, isMonthly)}`
            : _formatCurrencyValue(vals[0], 'TRY', true, isMonthly);
        } else {
          el.textContent = raw;
        }
        return;
      }
      if (vals) {
        el.textContent = vals.length === 2
          ? `${_formatCurrencyValue(vals[0], curr, isCompact, false)} – ${_formatCurrencyValue(vals[1], curr, isCompact, isMonthly)}`
          : _formatCurrencyValue(vals[0], curr, isCompact, isMonthly);
      }
    });
  };

  window.setSiteCurrency = function(curr) {
    window.NEXA_CURRENCY = curr;
    try { localStorage.setItem('nexa_currency', curr); } catch(e) {}
    window.applyCurrencyConversion();
  };

  // ══════════════════════════════════════════════════════════════════════════
  // 2. SIDE-BY-SIDE COMPARE TRAY & MODAL
  // ══════════════════════════════════════════════════════════════════════════
  let _nxaCompareList = [];

  function _renderCompareTray() {
    const tray = document.getElementById('nxaCompareTray');
    const thumbs = document.getElementById('nxaCompareThumbs');
    const count = document.getElementById('nxaCompareCount');
    if (!tray || !thumbs || !count) return;

    document.querySelectorAll('.nxc-compare-btn').forEach(btn => {
      const id = btn.getAttribute('data-compare-id');
      btn.classList.toggle('is-compared', _nxaCompareList.some(x => x.id === id));
    });

    if (!_nxaCompareList.length) {
      tray.classList.remove('active');
      return;
    }
    tray.classList.add('active');
    count.textContent = `${_nxaCompareList.length} / 3 Seçili`;
    thumbs.innerHTML = _nxaCompareList.map(item => `
      <div class="nxa-compare-thumb" title="${escapeHtml(item.title)}">
        <img src="${escapeHtml(item.img)}" alt="${escapeHtml(item.title)}">
        <button type="button" onclick="removeCompareItem('${item.id}')" aria-label="Çıkar">×</button>
      </div>
    `).join('');
  }

  window.toggleCompareById = function(id) {
    const reg = window._nxaCompareRegistry || {};
    if (reg[id]) window.toggleCompareItem(reg[id]);
  };

  window.toggleCompareItem = function(item) {
    const idx = _nxaCompareList.findIndex(x => x.id === item.id);
    if (idx > -1) {
      _nxaCompareList.splice(idx, 1);
    } else {
      if (_nxaCompareList.length >= 3) {
        _nxaCompareList.shift();
      }
      _nxaCompareList.push(item);
    }
    _renderCompareTray();
  };

  window.removeCompareItem = function(id) {
    _nxaCompareList = _nxaCompareList.filter(x => x.id !== id);
    _renderCompareTray();
    if (document.getElementById('nxaCompareModal')?.classList.contains('active')) {
      if (_nxaCompareList.length) openCompareModal();
      else closeCompareModal();
    }
  };

  window.clearCompareItems = function() {
    _nxaCompareList = [];
    _renderCompareTray();
    closeCompareModal();
  };

  window.openCompareModal = function() {
    const modal = document.getElementById('nxaCompareModal');
    const table = document.getElementById('nxaCompareTable');
    if (!modal || !table || !_nxaCompareList.length) return;
    const cols = _nxaCompareList;
    table.innerHTML = `
      <thead>
        <tr>
          <th style="width:140px;">Özellik</th>
          ${cols.map(c => `<th><div style="display:flex;flex-direction:column;gap:8px;"><img src="${escapeHtml(c.img)}" style="width:100%;height:110px;object-fit:cover;border-radius:10px;border:1px solid rgba(255,255,255,0.1);"><span style="color:#F8FAFC;font-size:14px;">${escapeHtml(c.title)}</span></div></th>`).join('')}
        </tr>
      </thead>
      <tbody>
        <tr><td style="color:#94A3B8;font-weight:600;">Kategori</td>${cols.map(c => `<td><span style="color:#E5C88B;font-weight:700;">${escapeHtml(c.kind)} · ${escapeHtml(c.type)}</span></td>`).join('')}</tr>
        <tr><td style="color:#94A3B8;font-weight:600;">Fiyat</td>${cols.map(c => `<td style="font-weight:800;color:#F8FAFC;" data-price-try="${escapeHtml(c.price)}">${escapeHtml(c.price)}</td>`).join('')}</tr>
        <tr><td style="color:#94A3B8;font-weight:600;">Lokasyon</td>${cols.map(c => `<td>${escapeHtml(c.loc)}</td>`).join('')}</tr>
        <tr><td style="color:#94A3B8;font-weight:600;">Oda / Tip</td>${cols.map(c => `<td>${escapeHtml(c.rooms || '-')}</td>`).join('')}</tr>
        <tr><td style="color:#94A3B8;font-weight:600;">Alan / Teslim</td>${cols.map(c => `<td>${escapeHtml(c.area || '-')}</td>`).join('')}</tr>
        <tr><td style="color:#94A3B8;font-weight:600;">İşlem</td>${cols.map(c => `<td><a href="https://wa.me/905324514008?text=${encodeURIComponent('Merhaba Yiğit Bey, "' + c.title + '" hakkında detaylı karşılaştırma bilgisi almak istiyorum.')}" target="_blank" class="btn btn-primary btn-sm" style="padding:7px 12px;font-size:12px;"><i class="fab fa-whatsapp"></i> Bilgi Al</a></td>`).join('')}</tr>
      </tbody>
    `;
    window.applyCurrencyConversion();
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  };

  window.closeCompareModal = function() {
    const modal = document.getElementById('nxaCompareModal');
    if (modal) modal.classList.remove('active');
    document.body.style.overflow = '';
  };

  // ══════════════════════════════════════════════════════════════════════════
  // 3. 3-STEP VALUATION WIZARD & SMART APPOINTMENT SLOT PICKER
  // ══════════════════════════════════════════════════════════════════════════
  window.selectWizardChoice = function(fieldName, value, btn) {
    const selectEl = document.getElementById('wizPropertyType');
    if (selectEl) selectEl.value = value;
    document.querySelectorAll('#wizPropGrid .nxa-choice-card').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
  };

  window.goWizardStep = function(step) {
    document.querySelectorAll('#contactForm .nxa-wizard-pane').forEach(p => {
      p.classList.toggle('active', parseInt(p.dataset.pane, 10) === step);
    });
    document.querySelectorAll('#nxaWizardProgress .nxa-wizard-step-bar').forEach(bar => {
      bar.classList.toggle('active', parseInt(bar.dataset.step, 10) <= step);
    });
  };

  window.selectAptMode = function(val, btn) {
    const el = document.getElementById('siteAptMode');
    if (el) el.value = val;
    document.querySelectorAll('#siteAptModeGrid .nxa-slot-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
  };

  window.selectAptSlot = function(val, btn) {
    const el = document.getElementById('siteAptSlot');
    if (el) el.value = val;
    const dt = document.getElementById('siteAptDateTime');
    if (dt) dt.value = val;
    document.querySelectorAll('#siteAptSlotGrid .nxa-slot-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
  };

  // ══════════════════════════════════════════════════════════════════════════
  // 4. INTERACTIVE ANKARA MARKET INDEX CHART (CHART.JS)
  // ══════════════════════════════════════════════════════════════════════════
  const _ANKARA_MARKET_SERIES = {
    cankaya: { label: 'Çankaya Genel', current: '₺82.000 / m²', growth: '%44.8', speed: '22 Gün', rating: 'A+ Premium (13.5 Yıl)', data: [69500, 71800, 74200, 76900, 79400, 82000] },
    beytepe: { label: 'Beytepe & Bilkent', current: '₺95.000 / m²', growth: '%48.4', speed: '19 Gün', rating: 'A++ Lüks (14.2 Yıl)', data: [79000, 82500, 85800, 89200, 92100, 95000] },
    incek:   { label: 'İncek Villa Aksı', current: '₺72.000 / m²', growth: '%54.2', speed: '26 Gün', rating: 'A+ Büyüme (15.4 Yıl)', data: [58400, 61200, 63900, 66800, 69500, 72000] },
    cayyolu: { label: 'Çayyolu & Yaşamkent', current: '₺76.000 / m²', growth: '%46.1', speed: '21 Gün', rating: 'A+ Likidite (13.8 Yıl)', data: [64200, 66500, 68900, 71200, 73800, 76000] }
  };

  function _getLast6MonthLabels() {
    const months = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
    const now = new Date();
    const out = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      out.push(months[d.getMonth()]);
    }
    return out;
  }

  let _ankaraChartInstance = null;
  function initAnkaraIndexChart(districtKey) {
    const canvas = document.getElementById('ankaraIndexChart');
    if (!canvas || typeof Chart === 'undefined') return;
    const item = _ANKARA_MARKET_SERIES[districtKey] || _ANKARA_MARKET_SERIES.cankaya;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 240);
    grad.addColorStop(0, 'rgba(201, 164, 92, 0.35)');
    grad.addColorStop(1, 'rgba(201, 164, 92, 0.0)');

    if (_ankaraChartInstance) {
      _ankaraChartInstance.data.datasets[0].data = item.data;
      _ankaraChartInstance.data.datasets[0].label = `${item.label} (₺/m²)`;
      _ankaraChartInstance.update();
    } else {
      _ankaraChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
          labels: _getLast6MonthLabels(),
          datasets: [{
            label: `${item.label} (₺/m²)`,
            data: item.data,
            borderColor: '#C9A45C',
            backgroundColor: grad,
            borderWidth: 3,
            tension: 0.38,
            fill: true,
            pointBackgroundColor: '#060A13',
            pointBorderColor: '#E5C88B',
            pointBorderWidth: 2.5,
            pointRadius: 5,
            pointHoverRadius: 7
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: 'rgba(13, 21, 38, 0.96)',
              borderColor: 'rgba(201, 164, 92, 0.5)',
              borderWidth: 1,
              titleColor: '#E5C88B',
              bodyColor: '#F8FAFC',
              padding: 10,
              callbacks: {
                label: (c) => ` ₺${Number(c.parsed.y).toLocaleString('tr-TR')} / m²`
              }
            }
          },
          scales: {
            x: {
              grid: { color: 'rgba(255,255,255,0.05)' },
              ticks: { color: '#94A3B8', font: { family: 'Inter', size: 12 } }
            },
            y: {
              grid: { color: 'rgba(255,255,255,0.05)' },
              ticks: {
                color: '#94A3B8',
                font: { family: 'Inter', size: 11 },
                callback: (v) => '₺' + (v / 1000) + 'K'
              }
            }
          }
        }
      });
    }

    const meta = document.getElementById('marketChartMeta');
    const kGrowth = document.getElementById('marketKpiGrowth');
    const kSpeed = document.getElementById('marketKpiSpeed');
    const kRating = document.getElementById('marketKpiRating');
    if (meta) meta.textContent = `${item.label} • Güncel Ort: ${item.current}`;
    if (kGrowth) kGrowth.innerHTML = `${item.growth} <span style="font-size: 13px; color: #34D399; font-weight: 700;"><i class="fas fa-arrow-up"></i> Enflasyon Üstü</span>`;
    if (kSpeed) kSpeed.innerHTML = `${item.speed} <span style="font-size: 13px; color: var(--gold-light); font-weight: 700;"><i class="fas fa-check"></i> VIP Portföy</span>`;
    if (kRating) {
      const rParts = item.rating.split('(');
      const rSub = rParts[1] ? '(' + rParts[1] : '(Ankara)';
      kRating.innerHTML = `${rParts[0].trim()} <span style="font-size: 13px; color: #94A3B8; font-weight: 600;">${rSub}</span>`;
    }
  }

  window.switchMarketChartDistrict = function(key, btn) {
    document.querySelectorAll('#marketDistrictTabs .nxa-curr-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    initAnkaraIndexChart(key);
  };

  window.addEventListener('load', () => {
    initAnkaraIndexChart('cankaya');
    window.applyCurrencyConversion();
    const cf = document.getElementById('contactForm');
    if (cf) {
      cf.addEventListener('reset', () => {
        setTimeout(() => {
          window.goWizardStep(1);
          const firstBtn = document.querySelector('#wizPropGrid .nxa-choice-card');
          if (firstBtn) window.selectWizardChoice('property_type', 'Daire', firstBtn);
        }, 0);
      });
    }
    const dateInput = document.getElementById('siteAptDate');
    if (dateInput && !dateInput.value) {
      const tomorrow = new Date(Date.now() + 86400000);
      dateInput.value = tomorrow.toISOString().slice(0, 10);
      dateInput.min = new Date().toISOString().slice(0, 10);
    }
  });

  // Keyboard ESC listener
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      closeModularDrawer();
      closeCompareModal();
    }
  });
