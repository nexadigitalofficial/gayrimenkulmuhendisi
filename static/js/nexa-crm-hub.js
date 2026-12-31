/* ==========================================================================
   NEXA CRM HUB — Command Center (NEXA.OS + Ofis Tara + Alıcı Paneli & Telegram)
   Mounts into #crmNexaOsView and #crmBuyerPortalView inside templates/crm.html
   ========================================================================== */
(function () {
  'use strict';

  const OFFICE_PRESETS = [
    { label: 'CB VIP (Ankara)', url: 'https://coldwellbankervip.sahibinden.com/ekibimiz' },
    { label: 'CB Çizgi', url: 'https://cbcizgi.sahibinden.com/ekibimiz' },
    { label: 'CB Parla', url: 'https://coldwellbankerparla.sahibinden.com/ekibimiz' },
  ];

  const BUYER_STATUSES = ['Yeni', 'Eşleşti', 'Sunum Yapıldı', 'Kapatıldı'];

  const state = {
    nexaMounted: false,
    buyerMounted: false,
    // Office scanner job state
    activeJobId: null,
    pollTimer: null,
    elapsedTimer: null,
    startedAt: 0,
    logOffset: 0,
    consecutiveErrors: 0,
    lastOfficeReport: null,
    // VIP tracker state
    vipPollTimer: null,
    vipData: null,
    // Buyer portal state
    buyers: [],
    cbVipListingCount: 0,
    telegramStatus: null,
    statusFilter: 'ALL',
    searchQuery: '',
    expandedBuyers: new Set(),
  };

  /* ── HELPERS ───────────────────────────────────────────────────────────── */
  function esc(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseJsonList(val) {
    if (Array.isArray(val)) return val.filter(Boolean);
    if (typeof val === 'string' && val.trim()) {
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) return parsed.filter(Boolean);
      } catch (_) {
        return val.split(',').map((s) => s.trim()).filter(Boolean);
      }
    }
    return [];
  }

  function fmtElapsed(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function fmtPrice(val) {
    const n = Number(val);
    if (!n || Number.isNaN(n) || n <= 0) return '';
    if (n >= 1000000) {
      const m = n / 1000000;
      return `${Number.isInteger(m) ? m : m.toFixed(1)}M TL`;
    }
    if (n >= 1000) {
      return `${Math.round(n / 1000)}K TL`;
    }
    return `${n.toLocaleString('tr-TR')} TL`;
  }

  function fmtDate(iso) {
    if (!iso) return '—';
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return String(iso);
      return d.toLocaleString('tr-TR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch (_) {
      return String(iso);
    }
  }

  function normalizeWaPhone(raw) {
    const digits = String(raw || '').replace(/\D+/g, '');
    if (!digits) return '';
    if (digits.startsWith('90') && digits.length >= 12) return digits;
    if (digits.startsWith('0') && digits.length === 11) return '9' + digits;
    if (digits.startsWith('5') && digits.length === 10) return '90' + digits;
    return digits;
  }

  function showToast(msg, type = 'ok') {
    const old = document.getElementById('nxhToast');
    if (old) old.remove();
    const el = document.createElement('div');
    el.id = 'nxhToast';
    el.className = `nxh-toast ${type}`;
    const icon = type === 'err' ? 'fa-triangle-exclamation' : 'fa-circle-check';
    const color = type === 'err' ? '#fda4af' : '#6ee7b7';
    el.innerHTML = `<i class="fas ${icon}" style="color:${color};font-size:15px;"></i><span>${esc(msg)}</span>`;
    document.body.appendChild(el);
    setTimeout(() => {
      if (el.parentNode) el.remove();
    }, 4200);
  }

  async function apiJson(url, options = {}) {
    const resp = await fetch(url, options);
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error || data.detail || `HTTP ${resp.status}`);
    }
    return data;
  }

  /* ========================================================================
     TAB 1: NEXA.OS & OFİS TARA (#crmNexaOsView)
     ======================================================================== */
  function mountNexaOs(forceRefresh = false) {
    const root = document.getElementById('crmNexaOsView');
    if (!root) return;

    if (!state.nexaMounted || !root.querySelector('#nxhOfisUrl')) {
      state.nexaMounted = true;
      const presetHtml = OFFICE_PRESETS.map(
        (p) => `<button type="button" class="nxh-preset-chip" data-nxh-preset="${esc(p.url)}">${esc(p.label)}</button>`
      ).join('');

      root.innerHTML = `
        <div class="nxh-banner">
          <div>
            <div class="nxh-eyebrow-row">
              <span class="nxh-pill nxh-pill-gold"><i class="fas fa-compass"></i> NEXA.OS KOMUTA MERKEZİ</span>
              <span class="nxh-pill nxh-pill-emerald"><i class="fas fa-shield-halved"></i> DAHİLİ CRM MODÜLÜ</span>
            </div>
            <h2>NEXA.OS & Ofis Tara Motoru</h2>
            <p>Sahibinden ofis kadrolarını (x Danışman × y İlan) tarayın, Coldwell Banker VIP günlük portföy değişimlerini izleyin ve tek tıkla alıcı eşleştirme taramasını tetikleyin.</p>
          </div>
          <div class="nxh-banner-actions">
            <a href="/dashboard" target="_blank" rel="noopener" class="nxh-btn nxh-btn-gold">
              <i class="fas fa-terminal"></i> Tam NEXA.OS Terminali (/dashboard)
            </a>
          </div>
        </div>

        <div class="nxh-grid-2">
          <!-- OFİS TARA MOTORU -->
          <section class="nxh-card">
            <div class="nxh-card-head">
              <div>
                <h3 class="nxh-card-title"><i class="fas fa-building-user" style="color:var(--nxh-gold);"></i> Ofis Tara Motoru (x × y)</h3>
                <p class="nxh-card-sub">Herhangi bir <code>*.sahibinden.com/ekibimiz</code> adresini Chromium → PageSpeed 4-Kat + Faz 2.5 Delta motoruyla tarayın.</p>
              </div>
              <span class="nxh-pill nxh-pill-sky" id="nxhOfisStatePill">HAZIR</span>
            </div>

            <div class="nxh-preset-bar">
              <span style="font-size:11px;color:var(--nxh-dim);font-weight:700;">Hızlı Seçim:</span>
              ${presetHtml}
            </div>

            <div class="nxh-field">
              <label for="nxhOfisUrl">Ofis / Ekibimiz URL</label>
              <input id="nxhOfisUrl" class="nxh-input" type="url"
                     placeholder="https://coldwellbankervip.sahibinden.com/ekibimiz"
                     value="https://coldwellbankervip.sahibinden.com/ekibimiz" />
            </div>

            <div class="nxh-form-row">
              <div class="nxh-field">
                <label for="nxhOfisMaxPages">Maks Sayfa / Danışman</label>
                <input id="nxhOfisMaxPages" class="nxh-input" type="number" min="1" max="50" value="10" />
              </div>
              <div class="nxh-field" style="justify-content:flex-end;">
                <label style="display:flex;align-items:center;gap:8px;cursor:pointer;padding:9px 12px;border-radius:10px;background:var(--nxh-deep);border:1px solid var(--nxh-border);height:39px;">
                  <input id="nxhOfisLinksOnly" type="checkbox" checked style="width:16px;height:16px;accent-color:#d4af6a;" />
                  <span style="font-size:12.5px;color:var(--nxh-text);">Sadece Linkler (Hızlı Tarama)</span>
                </label>
              </div>
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:10px;">
              <button type="button" id="nxhOfisStartBtn" class="nxh-btn nxh-btn-gold">
                <i class="fas fa-rocket"></i> Ofis Taramasını Başlat
              </button>
              <button type="button" id="nxhOfisStopBtn" class="nxh-btn nxh-btn-danger" disabled>
                <i class="fas fa-stop"></i> Durdur
              </button>
            </div>

            <div id="nxhOfisProgressWrap" style="display:none;flex-direction:column;gap:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
                <span id="nxhOfisStatusTxt" style="color:#f3dc9b;font-weight:700;">Başlatılıyor…</span>
                <span id="nxhOfisCountsTxt" style="color:var(--nxh-muted);font-family:monospace;">00:00</span>
              </div>
              <div class="nxh-progress-track"><div id="nxhOfisBar" class="nxh-progress-fill"></div></div>
              <pre id="nxhOfisLogBox" class="nxh-console"></pre>
            </div>

            <div id="nxhOfisResultWrap" style="display:none;flex-direction:column;gap:10px;">
              <div class="nxh-form-row">
                <div class="nxh-kpi">
                  <span class="nxh-kpi-label">Keşfedilen Danışman</span>
                  <span class="nxh-kpi-val" id="nxhOfisResAdv">0</span>
                </div>
                <div class="nxh-kpi">
                  <span class="nxh-kpi-label">Toplam Tekil İlan</span>
                  <span class="nxh-kpi-val" id="nxhOfisResList" style="color:var(--nxh-emerald);">0</span>
                </div>
              </div>
              <div id="nxhOfisAdvisorChips" class="nxh-chips" style="max-height:92px;overflow-y:auto;"></div>
              <div style="display:flex;flex-wrap:wrap;gap:8px;">
                <button type="button" id="nxhOfisCopyBtn" class="nxh-btn nxh-btn-ghost nxh-btn-sm">
                  <i class="fas fa-copy"></i> Linkleri Kopyala
                </button>
                <button type="button" id="nxhOfisCsvBtn" class="nxh-btn nxh-btn-emerald nxh-btn-sm">
                  <i class="fas fa-file-csv"></i> CSV İndir
                </button>
                <a id="nxhOfisReportHtml" class="nxh-btn nxh-btn-sky nxh-btn-sm" target="_blank" rel="noopener" href="#">
                  <i class="fas fa-arrow-up-right-from-square"></i> HTML Raporu Aç
                </a>
                <a id="nxhOfisReportJson" class="nxh-btn nxh-btn-ghost nxh-btn-sm" target="_blank" rel="noopener" href="#">
                  <i class="fas fa-code"></i> JSON Rapor
                </a>
              </div>
            </div>
          </section>

          <!-- COLDWELL BANKER VIP GÜNLÜK PORTFÖY TAKİPÇİSİ -->
          <section class="nxh-card">
            <div class="nxh-card-head">
              <div>
                <h3 class="nxh-card-title"><i class="fas fa-crown" style="color:var(--nxh-gold);"></i> Coldwell Banker VIP Günlük Portföy Takipçisi</h3>
                <p class="nxh-card-sub">Son CB VIP ofis taraması, yeni eklenen/kalkan ilan deltaları ve otomatik alıcı eşleştirme tetikleyicisi.</p>
              </div>
              <button type="button" id="nxhVipRefreshBtn" class="nxh-btn nxh-btn-ghost nxh-btn-sm">
                <i class="fas fa-rotate"></i> Yenile
              </button>
            </div>

            <div class="nxh-form-row">
              <div class="nxh-kpi">
                <span class="nxh-kpi-label">CB VIP Danışman</span>
                <span class="nxh-kpi-val" id="nxhVipAdvisors">—</span>
                <span class="nxh-kpi-sub" id="nxhVipLastScan">Son tarama: —</span>
              </div>
              <div class="nxh-kpi">
                <span class="nxh-kpi-label">Toplam CB VIP İlan</span>
                <span class="nxh-kpi-val" id="nxhVipListings" style="color:var(--nxh-gold);">—</span>
                <div class="nxh-chips" id="nxhVipDeltaBadges" style="margin-top:2px;"></div>
              </div>
            </div>

            <div id="nxhVipSummaryBox" style="background:var(--nxh-deep);border:1px solid var(--nxh-border);border-radius:11px;padding:12px 14px;font-size:12.5px;color:var(--nxh-muted);line-height:1.5;">
              CB VIP takipçi durumu yükleniyor…
            </div>

            <div id="nxhVipHistoryWrap" style="display:none;flex-direction:column;gap:6px;">
              <span style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--nxh-dim);">Son Snapshot Geçmişi</span>
              <div id="nxhVipHistoryStrip" class="nxh-history-strip"></div>
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:auto;">
              <button type="button" id="nxhVipRunBtn" class="nxh-btn nxh-btn-emerald">
                <i class="fas fa-sync"></i> Şimdi CB VIP Tara
              </button>
              <button type="button" id="nxhVipSweepBtn" class="nxh-btn nxh-btn-gold">
                <i class="fas fa-bolt"></i> CB VIP Eşleştirme Taraması Çalıştır
              </button>
            </div>
          </section>
        </div>
      `;

      // Wire events
      root.querySelectorAll('[data-nxh-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const inp = document.getElementById('nxhOfisUrl');
          if (inp) inp.value = btn.getAttribute('data-nxh-preset') || '';
        });
      });

      root.querySelector('#nxhOfisStartBtn').addEventListener('click', startOfficeScan);
      root.querySelector('#nxhOfisStopBtn').addEventListener('click', stopOfficeScan);
      root.querySelector('#nxhOfisCopyBtn').addEventListener('click', copyOfficeUrls);
      root.querySelector('#nxhOfisCsvBtn').addEventListener('click', exportOfficeCsv);
      root.querySelector('#nxhVipRefreshBtn').addEventListener('click', () => refreshVipTracker(true));
      root.querySelector('#nxhVipRunBtn').addEventListener('click', triggerVipTrackerRun);
      root.querySelector('#nxhVipSweepBtn').addEventListener('click', triggerMatchSweep);

      refreshVipTracker(false);
    } else if (forceRefresh) {
      refreshVipTracker(false);
    }
  }

  function stopOfficeTimers() {
    if (state.pollTimer) { clearInterval(state.pollTimer); state.pollTimer = null; }
    if (state.elapsedTimer) { clearInterval(state.elapsedTimer); state.elapsedTimer = null; }
  }

  function setOfficeRunningUI(running) {
    const startBtn = document.getElementById('nxhOfisStartBtn');
    const stopBtn = document.getElementById('nxhOfisStopBtn');
    const pill = document.getElementById('nxhOfisStatePill');
    if (startBtn) startBtn.disabled = running;
    if (stopBtn) stopBtn.disabled = !running;
    if (pill) {
      pill.textContent = running ? 'TARANIYOR…' : 'HAZIR';
      pill.className = `nxh-pill ${running ? 'nxh-pill-amber' : 'nxh-pill-sky'}`;
    }
  }

  async function startOfficeScan() {
    const urlInp = document.getElementById('nxhOfisUrl');
    const maxPagesInp = document.getElementById('nxhOfisMaxPages');
    const linksOnlyInp = document.getElementById('nxhOfisLinksOnly');
    if (!urlInp) return;

    let url = (urlInp.value || '').trim();
    if (url && !/^https?:\/\//i.test(url)) {
      url = 'https://' + url;
      urlInp.value = url;
    }
    if (!url || !/^https?:\/\/[^/\s]+\.[^/\s]+/i.test(url)) {
      showToast('Lütfen geçerli bir https:// ofis veya /ekibimiz URL\'si girin.', 'err');
      return;
    }

    const maxPages = Math.max(1, Math.min(50, parseInt(maxPagesInp.value, 10) || 10));
    const linksOnly = !!(linksOnlyInp && linksOnlyInp.checked);

    const progWrap = document.getElementById('nxhOfisProgressWrap');
    const resWrap = document.getElementById('nxhOfisResultWrap');
    const logBox = document.getElementById('nxhOfisLogBox');
    const statusTxt = document.getElementById('nxhOfisStatusTxt');
    const bar = document.getElementById('nxhOfisBar');

    if (progWrap) progWrap.style.display = 'flex';
    if (resWrap) resWrap.style.display = 'none';
    if (logBox) logBox.textContent = '';
    if (statusTxt) statusTxt.textContent = 'Ofis taraması başlatılıyor…';
    if (bar) bar.style.width = '10%';

    state.logOffset = 0;
    state.consecutiveErrors = 0;
    state.lastOfficeReport = null;
    state.startedAt = Date.now();
    stopOfficeTimers();
    setOfficeRunningUI(true);

    try {
      const data = await apiJson('/api/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          job_type: 'sahibinden',
          url,
          office_team_mode: true,
          links_only: linksOnly,
          crawl_all: true,
          max_pages: maxPages,
          no_ai: linksOnly,
          headless: true,
          ps_wait: 50,
          delay: 1.0,
        }),
      });
      state.activeJobId = data.job_id;
      if (statusTxt) statusTxt.textContent = `Tarama aktif (Job: ${state.activeJobId})…`;
      state.elapsedTimer = setInterval(() => {
        const el = document.getElementById('nxhOfisCountsTxt');
        if (el) el.textContent = fmtElapsed(Date.now() - state.startedAt);
      }, 1000);
      state.pollTimer = setInterval(pollOfficeStatus, 1800);
      pollOfficeStatus();
    } catch (err) {
      if (statusTxt) statusTxt.textContent = 'Hata: ' + err.message;
      setOfficeRunningUI(false);
      showToast('Ofis taraması başlatılamadı: ' + err.message, 'err');
    }
  }

  async function stopOfficeScan() {
    if (!state.activeJobId) return;
    try {
      await fetch(`/api/stop/${encodeURIComponent(state.activeJobId)}`, { method: 'POST' });
      const statusTxt = document.getElementById('nxhOfisStatusTxt');
      if (statusTxt) statusTxt.textContent = 'Durdurma isteği gönderildi…';
    } catch (_) {}
  }

  async function pollOfficeStatus() {
    if (!state.activeJobId) return;
    const statusTxt = document.getElementById('nxhOfisStatusTxt');
    const bar = document.getElementById('nxhOfisBar');
    const logBox = document.getElementById('nxhOfisLogBox');
    const countsTxt = document.getElementById('nxhOfisCountsTxt');

    try {
      const r = await fetch(`/api/status/${encodeURIComponent(state.activeJobId)}?after=${state.logOffset}`);
      if (r.status === 404 || r.status === 400) {
        stopOfficeTimers();
        setOfficeRunningUI(false);
        if (statusTxt) statusTxt.textContent = 'İş kaydı bulunamadı (sunucu yeniden başlamış olabilir).';
        return;
      }
      if (!r.ok) {
        state.consecutiveErrors += 1;
        if (state.consecutiveErrors >= 5) {
          stopOfficeTimers();
          setOfficeRunningUI(false);
          if (statusTxt) statusTxt.textContent = `Sunucu erişim hatası (HTTP ${r.status}).`;
        }
        return;
      }
      state.consecutiveErrors = 0;
      const st = await r.json();

      if (logBox) {
        if (typeof st.new_logs === 'string' && st.new_logs.length > 0) {
          logBox.textContent += st.new_logs;
          state.logOffset = typeof st.log_len === 'number' ? st.log_len : (state.logOffset + st.new_logs.length);
          logBox.scrollTop = logBox.scrollHeight;
        } else if (Array.isArray(st.logs) && st.logs.length) {
          logBox.textContent += st.logs.join('');
          state.logOffset = st.log_count || (state.logOffset + st.logs.length);
          logBox.scrollTop = logBox.scrollHeight;
        }
      }

      const elapsed = fmtElapsed(Date.now() - state.startedAt);
      if (countsTxt) {
        const cnt = st.total_listings ? `${st.total_listings} ilan • ` : '';
        countsTxt.textContent = `${cnt}${elapsed}`;
      }

      if (bar) {
        if (typeof st.progress === 'number' && st.progress > 0) {
          bar.style.width = `${Math.min(100, Math.max(10, st.progress))}%`;
        } else if (st.status === 'running') {
          const cur = parseFloat(bar.style.width) || 10;
          bar.style.width = `${Math.min(92, cur + 3)}%`;
        }
      }

      if (st.status === 'done' || st.status === 'error' || st.status === 'stopped') {
        stopOfficeTimers();
        setOfficeRunningUI(false);
        if (st.status === 'done') {
          if (bar) bar.style.width = '100%';
          if (statusTxt) statusTxt.textContent = `Tarama tamamlandı ✓ (${elapsed})`;
          await loadOfficeResults(state.activeJobId);
        } else if (st.status === 'stopped') {
          if (statusTxt) statusTxt.textContent = 'Kullanıcı tarafından durduruldu.';
        } else {
          if (statusTxt) statusTxt.textContent = 'Hata: ' + (st.error || 'Bilinmeyen hata');
        }
      }
    } catch (_) {
      state.consecutiveErrors += 1;
      if (state.consecutiveErrors >= 5) {
        stopOfficeTimers();
        setOfficeRunningUI(false);
        if (statusTxt) statusTxt.textContent = 'Bağlantı kesildi — tekrar deneyin.';
      }
    }
  }

  async function loadOfficeResults(jobId) {
    try {
      const rep = await apiJson(`/api/office-links/${encodeURIComponent(jobId)}`);
      state.lastOfficeReport = rep;
      const advEl = document.getElementById('nxhOfisResAdv');
      const listEl = document.getElementById('nxhOfisResList');
      const chipsEl = document.getElementById('nxhOfisAdvisorChips');
      const htmlLink = document.getElementById('nxhOfisReportHtml');
      const jsonLink = document.getElementById('nxhOfisReportJson');
      const resWrap = document.getElementById('nxhOfisResultWrap');

      if (advEl) advEl.textContent = rep.total_advisors ?? 0;
      if (listEl) listEl.textContent = rep.total_listings ?? 0;
      if (htmlLink) htmlLink.href = `/jobs/${encodeURIComponent(jobId)}/office_links_report.html`;
      if (jsonLink) jsonLink.href = `/api/office-links/${encodeURIComponent(jobId)}`;

      if (chipsEl && Array.isArray(rep.advisors)) {
        chipsEl.innerHTML = rep.advisors
          .map((a) => {
            const label = a.user_id === 'unmatched_store_root' ? 'Mağaza Delta' : (a.name || a.user_id || 'Danışman');
            const cnt = a.listings_found ?? (Array.isArray(a.listings) ? a.listings.length : 0);
            return `<span class="nxh-chip nxh-chip-gold">${esc(label)}: <strong style="color:#6ee7b7;">${cnt}</strong></span>`;
          })
          .join('');
      }
      if (resWrap) resWrap.style.display = 'flex';
    } catch (_) {}
  }

  function copyOfficeUrls() {
    const urls = (state.lastOfficeReport && state.lastOfficeReport.all_listing_urls) || [];
    if (!urls.length) {
      showToast('Kopyalanacak ilan linki bulunamadı.', 'err');
      return;
    }
    navigator.clipboard.writeText(urls.join('\n')).then(
      () => showToast(`${urls.length} ilan linki panoya kopyalandı.`),
      () => showToast('Pano izni reddedildi.', 'err')
    );
  }

  function exportOfficeCsv() {
    if (!state.lastOfficeReport) return;
    const rep = state.lastOfficeReport;
    const rows = [['No', 'Danisman_ID', 'Danisman_Adi', 'Ilan_URL'].join(';')];
    let idx = 0;
    const advisors = Array.isArray(rep.advisors) ? rep.advisors : [];
    if (advisors.length) {
      advisors.forEach((a) => {
        const uid = a.user_id || '';
        const name = String(a.name || uid).replace(/"/g, '""');
        const list = a.listings || a.listing_urls || [];
        list.forEach((item) => {
          idx += 1;
          const u = typeof item === 'string' ? item : (item.url || '');
          rows.push([idx, `"${uid}"`, `"${name}"`, `"${u}"`].join(';'));
        });
      });
    } else {
      (rep.all_listing_urls || []).forEach((u) => {
        idx += 1;
        rows.push([idx, '""', '""', `"${u}"`].join(';'));
      });
    }
    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `nexa_ofis_tara_${state.activeJobId || 'rapor'}.csv`;
    a.click();
  }

  /* ── CB VIP DAILY TRACKER ──────────────────────────────────────────────── */
  async function refreshVipTracker(toastOnDone = false) {
    const advEl = document.getElementById('nxhVipAdvisors');
    const listEl = document.getElementById('nxhVipListings');
    const scanEl = document.getElementById('nxhVipLastScan');
    const deltaEl = document.getElementById('nxhVipDeltaBadges');
    const sumEl = document.getElementById('nxhVipSummaryBox');
    const histWrap = document.getElementById('nxhVipHistoryWrap');
    const histStrip = document.getElementById('nxhVipHistoryStrip');
    const runBtn = document.getElementById('nxhVipRunBtn');

    try {
      const data = await apiJson('/api/vip-tracker/latest');
      state.vipData = data;

      if (advEl) advEl.textContent = data.total_advisors ?? 0;
      if (listEl) listEl.textContent = data.total_listings ?? 0;
      if (scanEl) scanEl.textContent = `Son tarama: ${fmtDate(data.captured_at)}`;

      const diff = data.diff || {};
      const added = typeof diff.added_count === 'number'
        ? diff.added_count
        : (Array.isArray(diff.added) ? diff.added.length : 0);
      const removed = typeof diff.removed_count === 'number'
        ? diff.removed_count
        : (Array.isArray(diff.removed) ? diff.removed.length : 0);

      if (deltaEl) {
        deltaEl.innerHTML = `
          <span class="nxh-pill nxh-pill-emerald">+${added} Yeni</span>
          <span class="nxh-pill nxh-pill-rose">-${removed} Kalkan</span>
          ${data.running ? '<span class="nxh-pill nxh-pill-amber"><i class="fas fa-spinner fa-spin"></i> Çalışıyor</span>' : ''}
        `;
      }

      if (sumEl) {
        if (data.running) {
          sumEl.innerHTML = `<strong style="color:#fcd34d;">CB VIP taraması arka planda çalışıyor…</strong> Tamamlandığında yeni ilanlar otomatik olarak alıcı talepleriyle eşleştirilecektir.`;
        } else if (diff.summary_text) {
          sumEl.textContent = diff.summary_text;
        } else if (data.has_snapshot) {
          sumEl.textContent = `Coldwell Banker VIP snapshot aktif: ${data.total_advisors} danışman, ${data.total_listings} ilan takip ediliyor.`;
        } else {
          sumEl.textContent = 'Henüz CB VIP snapshot kaydı yok. "Şimdi CB VIP Tara" butonuna basarak ilk taramayı başlatabilirsiniz.';
        }
      }

      const hist = Array.isArray(data.history) ? data.history.slice(-6) : [];
      if (histWrap && histStrip) {
        if (hist.length) {
          histWrap.style.display = 'flex';
          histStrip.innerHTML = hist
            .map((h) => `<div class="nxh-history-pill">${esc(h.date)}: <strong>${h.total_listings ?? 0}</strong> ilan (${h.total_advisors ?? 0} dan.)</div>`)
            .join('');
        } else {
          histWrap.style.display = 'none';
        }
      }

      if (runBtn) runBtn.disabled = !!data.running;

      if (data.running && !state.vipPollTimer) {
        state.vipPollTimer = setInterval(() => refreshVipTracker(false), 4500);
      } else if (!data.running && state.vipPollTimer) {
        clearInterval(state.vipPollTimer);
        state.vipPollTimer = null;
      }

      if (toastOnDone) showToast('CB VIP takipçi durumu güncellendi.');
    } catch (err) {
      if (sumEl) sumEl.textContent = `CB VIP takipçi okunamadı: ${err.message}`;
    }
  }

  async function triggerVipTrackerRun() {
    const btn = document.getElementById('nxhVipRunBtn');
    if (btn) btn.disabled = true;
    try {
      const res = await apiJson('/api/vip-tracker/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ always_notify: false }),
      });
      showToast(res.status === 'already_running' ? 'CB VIP taraması zaten çalışıyor.' : 'CB VIP günlük portföy taraması başlatıldı!');
      await refreshVipTracker(false);
    } catch (err) {
      if (btn) btn.disabled = false;
      showToast('CB VIP taraması başlatılamadı: ' + err.message, 'err');
    }
  }

  async function triggerMatchSweep() {
    const btns = [
      document.getElementById('nxhVipSweepBtn'),
      document.getElementById('nxhTgSweepBtn'),
    ].filter(Boolean);
    btns.forEach((b) => { b.disabled = true; });
    try {
      const res = await apiJson('/api/buyer-portal/match-sweep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const buyersChecked = res.buyers_checked ?? res.checked_buyers ?? 0;
      const newMatches = res.new_matches_found ?? res.new_matches ?? res.matches_found ?? 0;
      const tgSent = res.telegram_alerts_sent ?? res.notifications_sent ?? 0;
      showToast(`Eşleştirme tamamlandı: ${buyersChecked} alıcı tarandı, ${newMatches} yeni eşleşme, ${tgSent} Telegram bildirimi.`);
      if (state.buyerMounted) refreshBuyers();
    } catch (err) {
      showToast('Eşleştirme taraması hatası: ' + err.message, 'err');
    } finally {
      btns.forEach((b) => { b.disabled = false; });
    }
  }

  /* ========================================================================
     TAB 2: ALICI PANELİ & EŞLEŞTİRME (#crmBuyerPortalView)
     ======================================================================== */
  function mountBuyerPortal(forceRefresh = false) {
    const root = document.getElementById('crmBuyerPortalView');
    if (!root) return;

    if (!state.buyerMounted || !root.querySelector('#nxhWaBuyerName')) {
      state.buyerMounted = true;
      root.innerHTML = `
        <div class="nxh-banner nxh-banner-emerald">
          <div>
            <div class="nxh-eyebrow-row">
              <span class="nxh-pill nxh-pill-emerald"><i class="fas fa-bullseye"></i> ALICI PANELİ & CB VIP EŞLEŞTİRME</span>
              <span class="nxh-pill nxh-pill-gold"><i class="fab fa-telegram"></i> OTOMATİK TELEGRAM HATTI</span>
            </div>
            <h2>Alıcı Talepleri, WhatsApp Link Üretici & Telegram Merkezi</h2>
            <p>Müşterilerinize WhatsApp'tan kişiye özel lüks Alıcı Paneli linki gönderin; gelen talepleri Coldwell Banker VIP portföy havuzuyla canlı eşleştirip Telegram üzerinden anlık takip edin.</p>
          </div>
          <div class="nxh-banner-actions">
            <a href="/alici-paneli" target="_blank" rel="noopener" class="nxh-btn nxh-btn-gold">
              <i class="fas fa-external-link-alt"></i> Alıcı Panelini Aç (/alici-paneli)
            </a>
            <button type="button" id="nxhBpRefreshAllBtn" class="nxh-btn nxh-btn-ghost">
              <i class="fas fa-rotate"></i> Tümünü Yenile
            </button>
          </div>
        </div>

        <!-- KPI STRIP -->
        <div class="nxh-grid-4">
          <div class="nxh-kpi">
            <span class="nxh-kpi-label">Toplam Alıcı Talebi <i class="fas fa-users" style="color:var(--nxh-gold);"></i></span>
            <span class="nxh-kpi-val" id="nxhKpiTotalBuyers">0</span>
            <span class="nxh-kpi-sub">CRM SQLite kayıtları</span>
          </div>
          <div class="nxh-kpi">
            <span class="nxh-kpi-label">Eşleşen Talep <i class="fas fa-link" style="color:var(--nxh-emerald);"></i></span>
            <span class="nxh-kpi-val" id="nxhKpiMatchedBuyers" style="color:var(--nxh-emerald);">0</span>
            <span class="nxh-kpi-sub">CB VIP portföy uyumu</span>
          </div>
          <div class="nxh-kpi">
            <span class="nxh-kpi-label">Aktif CB VIP İlanı <i class="fas fa-building" style="color:var(--nxh-sky);"></i></span>
            <span class="nxh-kpi-val" id="nxhKpiVipListings" style="color:var(--nxh-sky);">0</span>
            <span class="nxh-kpi-sub">Canlı eşleştirme havuzu</span>
          </div>
          <div class="nxh-kpi">
            <span class="nxh-kpi-label">Telegram Durumu <i class="fab fa-telegram" style="color:#38bdf8;"></i></span>
            <span class="nxh-kpi-val" id="nxhKpiTelegram" style="font-size:18px;margin-top:4px;">—</span>
            <span class="nxh-kpi-sub" id="nxhKpiTelegramSub">Kontrol ediliyor…</span>
          </div>
        </div>

        <!-- WHATSAPP LINK GENERATOR + TELEGRAM CONFIG -->
        <div class="nxh-grid-2">
          <!-- WHATSAPP LINK GENERATOR -->
          <section class="nxh-card">
            <div class="nxh-card-head">
              <div>
                <h3 class="nxh-card-title"><i class="fab fa-whatsapp" style="color:#25d366;"></i> WhatsApp'tan Alıcı Paneli Linki Gönder</h3>
                <p class="nxh-card-sub">Alıcı adını ve WhatsApp numarasını girin; kişiselleştirilmiş VIP karşılama linki anında oluşsun.</p>
              </div>
              <span class="nxh-pill nxh-pill-emerald">45 SN VIP FORM</span>
            </div>

            <div class="nxh-form-row">
              <div class="nxh-field">
                <label for="nxhWaBuyerName">Alıcı Adı (Kişiselleştirme)</label>
                <input id="nxhWaBuyerName" class="nxh-input" type="text" placeholder="Örn: Ahmet Bey" />
              </div>
              <div class="nxh-field">
                <label for="nxhWaBuyerPhone">Alıcı WhatsApp Telefonu</label>
                <input id="nxhWaBuyerPhone" class="nxh-input" type="tel" placeholder="05XX XXX XX XX" />
              </div>
            </div>

            <div class="nxh-field">
              <label>Oluşturulan Kişisel Alıcı Paneli Linki</label>
              <div id="nxhWaGeneratedUrl" class="nxh-url-box"></div>
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:9px;">
              <button type="button" id="nxhWaCopyBtn" class="nxh-btn nxh-btn-gold">
                <i class="fas fa-copy"></i> Linki Kopyala
              </button>
              <button type="button" id="nxhWaSendBtn" class="nxh-btn nxh-btn-wa">
                <i class="fab fa-whatsapp"></i> WhatsApp'tan Gönder
              </button>
              <a id="nxhWaPreviewBtn" class="nxh-btn nxh-btn-ghost" target="_blank" rel="noopener" href="/alici-paneli?ref=whatsapp">
                <i class="fas fa-eye"></i> Paneli Önizle
              </a>
            </div>
          </section>

          <!-- TELEGRAM BOT SETTINGS -->
          <section class="nxh-card">
            <div class="nxh-card-head">
              <div>
                <h3 class="nxh-card-title"><i class="fab fa-telegram" style="color:#38bdf8;"></i> Telegram Otomatik Bildirim & Bot Ayarları</h3>
                <p class="nxh-card-sub">Yeni alıcı talebi veya CB VIP eşleşmesi oluştuğunda Telegram hattınıza anında bildirim gelir.</p>
              </div>
              <span class="nxh-pill nxh-pill-amber" id="nxhTgStatusBadge">KONTROL EDİLİYOR</span>
            </div>

            <div class="nxh-form-row-3">
              <div class="nxh-field">
                <label for="nxhTgChatId">Telegram Chat ID</label>
                <input id="nxhTgChatId" class="nxh-input" type="text" placeholder="Örn: 123456789" />
              </div>
              <div class="nxh-field">
                <label for="nxhTgBotToken">Bot Token (Opsiyonel Güncelle)</label>
                <input id="nxhTgBotToken" class="nxh-input" type="password" placeholder="Mevcut token korunur" autocomplete="off" />
              </div>
              <div class="nxh-field">
                <label for="nxhTgMinScore">Min. Eşleşme Skoru (%)</label>
                <input id="nxhTgMinScore" class="nxh-input" type="number" min="0" max="100" value="55" />
              </div>
            </div>

            <div id="nxhTgInfoLine" style="font-size:12px;color:var(--nxh-muted);"></div>

            <div style="display:flex;flex-wrap:wrap;gap:9px;">
              <button type="button" id="nxhTgSaveBtn" class="nxh-btn nxh-btn-sky">
                <i class="fas fa-floppy-disk"></i> Ayarları Kaydet
              </button>
              <button type="button" id="nxhTgTestBtn" class="nxh-btn nxh-btn-ghost">
                <i class="fas fa-vial"></i> Telegram Test Mesajı Gönder
              </button>
              <button type="button" id="nxhTgSweepBtn" class="nxh-btn nxh-btn-gold">
                <i class="fas fa-bolt"></i> Tüm CB VIP İlanlarıyla Eşleştir & Telegram'a Gönder
              </button>
            </div>
          </section>
        </div>

        <!-- CRM BUYER REQUESTS & LIVE CB VIP MATCHES -->
        <section class="nxh-card">
          <div class="nxh-card-head">
            <div>
              <h3 class="nxh-card-title"><i class="fas fa-clipboard-list" style="color:var(--nxh-gold);"></i> CRM Alıcı Talepleri & Canlı CB VIP Eşleşmeleri</h3>
              <p class="nxh-card-sub">Tüm alıcı talepleri, kriter özetleri, canlı CB VIP eşleşme skorları ve tek tıkla Telegram bildirimi.</p>
            </div>
          </div>

          <div class="nxh-toolbar">
            <div class="nxh-filter-pills" id="nxhBuyerFilterPills">
              <button type="button" class="nxh-filter-pill active" data-nxh-status="ALL">Tümü</button>
              <button type="button" class="nxh-filter-pill" data-nxh-status="Yeni">Yeni</button>
              <button type="button" class="nxh-filter-pill" data-nxh-status="Eşleşti">Eşleşti</button>
              <button type="button" class="nxh-filter-pill" data-nxh-status="Sunum Yapıldı">Sunum Yapıldı</button>
              <button type="button" class="nxh-filter-pill" data-nxh-status="Kapatıldı">Kapatıldı</button>
            </div>
            <div style="display:flex;gap:8px;align-items:center;min-width:240px;flex:1;max-width:360px;">
              <input id="nxhBuyerSearch" class="nxh-input" type="search" placeholder="İsim, takip kodu, telefon veya bölge ara…" />
            </div>
          </div>

          <div id="nxhBuyerList" class="nxh-buyer-list">
            <div class="nxh-empty"><i class="fas fa-spinner fa-spin"></i> Alıcı talepleri yükleniyor…</div>
          </div>
        </section>
      `;

      // Wire WhatsApp generator
      const nameInp = root.querySelector('#nxhWaBuyerName');
      const phoneInp = root.querySelector('#nxhWaBuyerPhone');
      nameInp.addEventListener('input', updateWhatsAppGenerator);
      phoneInp.addEventListener('input', updateWhatsAppGenerator);
      root.querySelector('#nxhWaCopyBtn').addEventListener('click', copyGeneratedWaUrl);
      root.querySelector('#nxhWaSendBtn').addEventListener('click', sendWhatsAppInvite);

      // Wire Telegram settings
      root.querySelector('#nxhTgSaveBtn').addEventListener('click', saveTelegramConfig);
      root.querySelector('#nxhTgTestBtn').addEventListener('click', sendTelegramTest);
      root.querySelector('#nxhTgSweepBtn').addEventListener('click', triggerMatchSweep);

      // Wire refresh & filters
      root.querySelector('#nxhBpRefreshAllBtn').addEventListener('click', () => {
        refreshBuyers();
        refreshTelegram();
      });

      root.querySelectorAll('#nxhBuyerFilterPills [data-nxh-status]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.statusFilter = btn.getAttribute('data-nxh-status') || 'ALL';
          root.querySelectorAll('#nxhBuyerFilterPills [data-nxh-status]').forEach((b) => {
            b.classList.toggle('active', b === btn);
          });
          renderBuyerList();
        });
      });

      root.querySelector('#nxhBuyerSearch').addEventListener('input', (e) => {
        state.searchQuery = (e.target.value || '').trim().toLowerCase();
        renderBuyerList();
      });

      updateWhatsAppGenerator();
      refreshBuyers();
      refreshTelegram();
    } else if (forceRefresh) {
      refreshBuyers();
      refreshTelegram();
    }
  }

  /* ── WHATSAPP LINK GENERATOR ───────────────────────────────────────────── */
  function buildBuyerPortalUrl() {
    const name = (document.getElementById('nxhWaBuyerName')?.value || '').trim();
    const phone = (document.getElementById('nxhWaBuyerPhone')?.value || '').trim();
    const params = new URLSearchParams();
    if (name) params.set('ad', name);
    if (phone) params.set('tel', phone);
    params.set('ref', 'whatsapp');
    return `${window.location.origin}/alici-paneli?${params.toString()}`;
  }

  function updateWhatsAppGenerator() {
    const url = buildBuyerPortalUrl();
    const box = document.getElementById('nxhWaGeneratedUrl');
    const preview = document.getElementById('nxhWaPreviewBtn');
    if (box) box.textContent = url;
    if (preview) preview.href = url;
  }

  function copyGeneratedWaUrl() {
    const url = buildBuyerPortalUrl();
    navigator.clipboard.writeText(url).then(
      () => showToast('Kişiselleştirilmiş Alıcı Paneli linki kopyalandı!'),
      () => showToast('Link kopyalanamadı — lütfen manuel seçin.', 'err')
    );
  }

  function sendWhatsAppInvite() {
    const name = (document.getElementById('nxhWaBuyerName')?.value || '').trim();
    const phoneRaw = (document.getElementById('nxhWaBuyerPhone')?.value || '').trim();
    const waPhone = normalizeWaPhone(phoneRaw);
    const url = buildBuyerPortalUrl();
    const greeting = name ? `Merhaba ${name},` : 'Merhaba,';
    const text =
      `${greeting}\n\n` +
      `Coldwell Banker VIP | Yiğit Narin portföy havuzumuzdan kriterlerinize en uygun mülkleri anında eşleştirebilmem için size özel VIP Alıcı Paneli linkini hazırladım (45 saniyede tamamlanabilir):\n\n` +
      `${url}\n\n` +
      `Talebiniz sisteme düştüğü anda canlı CB VIP portföylerimiz otomatik taranacak ve size en yüksek uyumlu seçenekleri hemen paylaşacağım.`;
    const waUrl = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank', 'noopener');
  }

  /* ── TELEGRAM CONFIG & STATUS ──────────────────────────────────────────── */
  async function refreshTelegram() {
    try {
      const data = await apiJson('/api/buyer-portal/telegram/status');
      const tg = data.telegram || data;
      state.telegramStatus = tg;
      renderTelegramStatus(tg);
    } catch (err) {
      const badge = document.getElementById('nxhTgStatusBadge');
      if (badge) {
        badge.textContent = 'API BEKLENİYOR';
        badge.className = 'nxh-pill nxh-pill-rose';
      }
    }
  }

  function renderTelegramStatus(tg) {
    if (!tg) return;
    const configured = !!tg.configured;
    const badge = document.getElementById('nxhTgStatusBadge');
    const kpiVal = document.getElementById('nxhKpiTelegram');
    const kpiSub = document.getElementById('nxhKpiTelegramSub');
    const chatInp = document.getElementById('nxhTgChatId');
    const scoreInp = document.getElementById('nxhTgMinScore');
    const infoLine = document.getElementById('nxhTgInfoLine');

    if (badge) {
      badge.textContent = configured ? 'TELEGRAM AKTİF' : 'YAPILANDIRILMADI';
      badge.className = `nxh-pill ${configured ? 'nxh-pill-emerald' : 'nxh-pill-amber'}`;
    }
    if (kpiVal) {
      kpiVal.textContent = configured ? 'Aktif ✓' : 'Bekliyor';
      kpiVal.style.color = configured ? '#6ee7b7' : '#fcd34d';
    }
    if (kpiSub) {
      kpiSub.textContent = configured
        ? `Chat: ${tg.chat_id || '—'} · Min %${tg.min_match_score ?? 55}`
        : 'Bot token & Chat ID tanımlayın';
    }
    if (chatInp && tg.chat_id && !chatInp.value) {
      chatInp.value = tg.chat_id;
    }
    if (scoreInp && tg.min_match_score !== undefined && tg.min_match_score !== null) {
      scoreInp.value = tg.min_match_score;
    }
    if (infoLine) {
      const tokenPart = tg.bot_token_masked ? `Token: <code>${esc(tg.bot_token_masked)}</code>` : 'Token: <em>tanımlı değil</em>';
      const chatPart = tg.chat_id ? `Chat ID: <code>${esc(tg.chat_id)}</code>` : 'Chat ID: <em>tanımlı değil</em>';
      infoLine.innerHTML = `${tokenPart} &nbsp;·&nbsp; ${chatPart} &nbsp;·&nbsp; Min. Skor: <strong>%${esc(tg.min_match_score ?? 55)}</strong>`;
    }
  }

  async function saveTelegramConfig() {
    const btn = document.getElementById('nxhTgSaveBtn');
    const chatId = (document.getElementById('nxhTgChatId')?.value || '').trim();
    const botToken = (document.getElementById('nxhTgBotToken')?.value || '').trim();
    const minScore = parseInt(document.getElementById('nxhTgMinScore')?.value, 10);

    const payload = {
      telegram_chat_id: chatId,
      min_match_score: Number.isNaN(minScore) ? 55 : Math.max(0, Math.min(100, minScore)),
    };
    if (botToken) payload.telegram_bot_token = botToken;

    if (btn) btn.disabled = true;
    try {
      const res = await apiJson('/api/buyer-portal/telegram/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const tokInp = document.getElementById('nxhTgBotToken');
      if (tokInp) tokInp.value = '';
      renderTelegramStatus(res.telegram || res.config || res);
      showToast('Telegram ayarları kaydedildi.');
    } catch (err) {
      showToast('Telegram ayarları kaydedilemedi: ' + err.message, 'err');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function sendTelegramTest() {
    const btn = document.getElementById('nxhTgTestBtn');
    if (btn) btn.disabled = true;
    try {
      const res = await apiJson('/api/buyer-portal/telegram/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (res.ok === false) {
        showToast('Telegram test hatası: ' + (res.detail || res.error || 'Gönderilemedi'), 'err');
      } else {
        showToast('Telegram test mesajı başarıyla gönderildi!');
      }
    } catch (err) {
      showToast('Telegram test hatası: ' + err.message, 'err');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  /* ── BUYER REQUESTS LIST & ACTIONS ─────────────────────────────────────── */
  async function refreshBuyers() {
    const listEl = document.getElementById('nxhBuyerList');
    try {
      const data = await apiJson('/api/buyer-portal/requests');
      state.buyers = data.requests || data.buyers || data.items || [];
      state.cbVipListingCount = data.cb_vip_listing_count ?? data.listing_count ?? 0;
      if (data.telegram_status) {
        state.telegramStatus = data.telegram_status;
        renderTelegramStatus(data.telegram_status);
      }
      updateBuyerKpis();
      renderBuyerList();
    } catch (err) {
      if (listEl) {
        listEl.innerHTML = `<div class="nxh-empty"><i class="fas fa-triangle-exclamation" style="color:#fda4af;margin-right:6px;"></i> Alıcı talepleri yüklenemedi: ${esc(err.message)}</div>`;
      }
    }
  }

  function updateBuyerKpis() {
    const totalEl = document.getElementById('nxhKpiTotalBuyers');
    const matchedEl = document.getElementById('nxhKpiMatchedBuyers');
    const vipEl = document.getElementById('nxhKpiVipListings');

    const total = state.buyers.length;
    const matched = state.buyers.filter((b) => {
      const m = Array.isArray(b.matches) ? b.matches : [];
      return m.length > 0 || b.status === 'Eşleşti';
    }).length;

    if (totalEl) totalEl.textContent = total;
    if (matchedEl) matchedEl.textContent = matched;
    if (vipEl) vipEl.textContent = state.cbVipListingCount;
  }

  function renderBuyerList() {
    const listEl = document.getElementById('nxhBuyerList');
    if (!listEl) return;

    const filtered = state.buyers.filter((b) => {
      if (state.statusFilter !== 'ALL' && (b.status || 'Yeni') !== state.statusFilter) {
        return false;
      }
      if (state.searchQuery) {
        const hay = [
          b.tracking_code,
          b.full_name,
          b.phone,
          b.whatsapp_phone,
          b.custom_location,
          ...parseJsonList(b.locations || b.locations_json),
          b.notes,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(state.searchQuery)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      listEl.innerHTML = `
        <div class="nxh-empty">
          <div style="font-size:24px;margin-bottom:8px;">🎯</div>
          <div style="font-weight:700;color:#fff;margin-bottom:4px;">Henüz eşleşen alıcı talebi bulunamadı</div>
          <div style="font-size:12.5px;margin-bottom:14px;">Yukarıdaki WhatsApp Link Oluşturucu ile ilk VIP alıcı panelinizi müşterinize gönderin.</div>
          <a href="/alici-paneli" target="_blank" rel="noopener" class="nxh-btn nxh-btn-gold nxh-btn-sm">
            <i class="fas fa-plus"></i> Alıcı Panelini Aç
          </a>
        </div>`;
      return;
    }

    listEl.innerHTML = filtered.map(renderBuyerCardHtml).join('');

    // Wire per-card actions
    listEl.querySelectorAll('[data-nxh-toggle-matches]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-nxh-toggle-matches');
        if (state.expandedBuyers.has(id)) state.expandedBuyers.delete(id);
        else state.expandedBuyers.add(id);
        renderBuyerList();
      });
    });

    listEl.querySelectorAll('[data-nxh-status-select]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const id = sel.getAttribute('data-nxh-status-select');
        updateBuyerStatus(id, sel.value);
      });
    });

    listEl.querySelectorAll('[data-nxh-notify]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-nxh-notify');
        notifyBuyerToTelegram(id, btn);
      });
    });

    listEl.querySelectorAll('[data-nxh-delete]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-nxh-delete');
        const name = btn.getAttribute('data-nxh-name') || 'bu talep';
        deleteBuyerRequest(id, name);
      });
    });
  }

  function renderBuyerCardHtml(b) {
    const id = String(b.id || '');
    const code = b.tracking_code || 'NXA-ALC';
    const name = b.full_name || 'İsimsiz Alıcı';
    const phone = b.whatsapp_phone || b.phone || '';
    const waDigits = normalizeWaPhone(phone);
    const locations = parseJsonList(b.locations || b.locations_json);
    if (b.custom_location) locations.push(b.custom_location);
    const rooms = parseJsonList(b.rooms || b.rooms_json);
    const propTypes = parseJsonList(b.property_types || b.property_types_json);
    const matches = Array.isArray(b.matches) ? b.matches : [];
    const expanded = state.expandedBuyers.has(id);

    const txLabel =
      b.transaction_type === 'kiralik' ? 'Kiralık'
        : b.transaction_type === 'yatirim' ? 'Yatırım / Proje'
          : 'Satılık';

    const minP = fmtPrice(b.min_price);
    const maxP = fmtPrice(b.max_price);
    const budgetStr = minP && maxP ? `${minP} – ${maxP}` : (maxP ? `Maks ${maxP}` : (minP ? `Min ${minP}` : ''));
    const sqmStr = b.min_sqm || b.max_sqm ? `${b.min_sqm || '?'}–${b.max_sqm || '?'} m²` : '';

    const chips = [
      `<span class="nxh-chip nxh-chip-gold">${esc(txLabel)}</span>`,
      propTypes.length ? `<span class="nxh-chip">${esc(propTypes.join(', '))}</span>` : '',
      locations.length ? `<span class="nxh-chip"><i class="fas fa-location-dot" style="color:var(--nxh-gold);"></i> ${esc(locations.join(', '))}</span>` : '',
      budgetStr ? `<span class="nxh-chip nxh-chip-emerald"><i class="fas fa-coins"></i> ${esc(budgetStr)}</span>` : '',
      rooms.length ? `<span class="nxh-chip"><i class="fas fa-door-open"></i> ${esc(rooms.join(', '))}</span>` : '',
      sqmStr ? `<span class="nxh-chip"><i class="fas fa-ruler-combined"></i> ${esc(sqmStr)}</span>` : '',
      b.urgency ? `<span class="nxh-chip"><i class="fas fa-clock"></i> ${esc(b.urgency)}</span>` : '',
    ].filter(Boolean).join('');

    const statusOptions = BUYER_STATUSES.map(
      (st) => `<option value="${esc(st)}" ${(b.status || 'Yeni') === st ? 'selected' : ''}>${esc(st)}</option>`
    ).join('');

    const waBtn = waDigits
      ? `<a href="https://wa.me/${esc(waDigits)}" target="_blank" rel="noopener" class="nxh-chip nxh-chip-emerald" style="text-decoration:none;"><i class="fab fa-whatsapp"></i> ${esc(phone)}</a>`
      : (phone ? `<span class="nxh-chip">${esc(phone)}</span>` : '');

    const drawerHtml = expanded ? renderMatchesDrawerHtml(matches) : '';

    return `
      <article class="nxh-buyer-card">
        <div class="nxh-buyer-top">
          <div style="min-width:0;flex:1;">
            <div class="nxh-buyer-id-row">
              <span class="nxh-code">${esc(code)}</span>
              <span class="nxh-buyer-name">${esc(name)}</span>
              ${waBtn}
              <span class="nxh-chip" style="font-size:10.5px;text-transform:uppercase;">${esc(b.source || 'web')}</span>
              <span style="font-size:11px;color:var(--nxh-dim);">${esc(fmtDate(b.created_at))}</span>
            </div>
            <div class="nxh-chips" style="margin-top:8px;">${chips}</div>
            ${b.notes ? `<div style="margin-top:8px;font-size:12px;color:var(--nxh-muted);font-style:italic;">“${esc(b.notes)}”</div>` : ''}
          </div>

          <div class="nxh-buyer-actions">
            <select class="nxh-select nxh-status-select" data-nxh-status-select="${esc(id)}" aria-label="Talep Durumu">
              ${statusOptions}
            </select>
            <button type="button" class="nxh-btn nxh-btn-ghost nxh-btn-sm" data-nxh-toggle-matches="${esc(id)}">
              <i class="fas fa-link" style="color:var(--nxh-gold);"></i>
              ${matches.length} Eşleşme
              <i class="fas fa-chevron-${expanded ? 'up' : 'down'}"></i>
            </button>
            <button type="button" class="nxh-btn nxh-btn-sky nxh-btn-sm" data-nxh-notify="${esc(id)}">
              <i class="fab fa-telegram"></i> Telegram'a Bildir
            </button>
            <button type="button" class="nxh-btn nxh-btn-danger nxh-btn-sm" data-nxh-delete="${esc(id)}" data-nxh-name="${esc(name)}" title="Talebi Sil">
              <i class="fas fa-trash"></i>
            </button>
          </div>
        </div>
        ${drawerHtml}
      </article>
    `;
  }

  function renderMatchesDrawerHtml(matches) {
    if (!matches.length) {
      return `
        <div class="nxh-matches-drawer">
          <div style="font-size:12.5px;color:var(--nxh-muted);padding:6px 4px;">
            Bu talep için henüz eşleşen Coldwell Banker VIP portföyü bulunamadı.
          </div>
        </div>`;
    }

    const rows = matches.slice(0, 8).map((m) => {
      const listing = m.listing || m;
      const score = Math.round(Number(m.score || 0));
      const scoreCls = score >= 80 ? 'nxh-score-high' : score >= 65 ? 'nxh-score-med' : 'nxh-score-low';
      const title = listing.title || 'Coldwell Banker VIP Portföyü';
      const price = fmtPrice(listing.price_tl || listing.price);
      const loc = listing.location || listing.district || 'Ankara';
      const url = listing.url || '';
      const reasons = Array.isArray(m.reasons) ? m.reasons : [];

      return `
        <div class="nxh-match-row">
          <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
            <div class="nxh-score-badge ${scoreCls}">%${score}</div>
            <div style="min-width:0;flex:1;">
              <div style="font-size:13px;font-weight:700;color:#fff;">${esc(title)}</div>
              <div style="font-size:11.5px;color:var(--nxh-muted);margin-top:2px;">
                ${price ? `<strong style="color:#f3dc9b;">${esc(price)}</strong> · ` : ''}
                ${esc(loc)}
                ${listing.rooms ? ` · ${esc(listing.rooms)}` : ''}
                ${listing.sqm ? ` · ${esc(listing.sqm)} m²` : ''}
                ${listing.advisor ? ` · Danışman: ${esc(listing.advisor)}` : ''}
              </div>
              ${reasons.length ? `<div class="nxh-chips" style="margin-top:5px;">${reasons.map((r) => `<span class="nxh-chip" style="font-size:10.5px;">✓ ${esc(r)}</span>`).join('')}</div>` : ''}
            </div>
          </div>
          ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener" class="nxh-btn nxh-btn-gold nxh-btn-sm"><i class="fas fa-arrow-up-right-from-square"></i> İlanı Aç</a>` : ''}
        </div>`;
    }).join('');

    return `<div class="nxh-matches-drawer">${rows}</div>`;
  }

  async function updateBuyerStatus(buyerId, newStatus) {
    try {
      let ok = false;
      try {
        await apiJson(`/api/buyer-portal/requests/${encodeURIComponent(buyerId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: newStatus }),
        });
        ok = true;
      } catch (_) {
        await apiJson(`/api/buyer-portal/requests/${encodeURIComponent(buyerId)}/update`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: newStatus }),
        });
        ok = true;
      }
      if (ok) {
        const target = state.buyers.find((b) => String(b.id) === String(buyerId));
        if (target) target.status = newStatus;
        updateBuyerKpis();
        showToast(`Durum güncellendi: ${newStatus}`);
      }
    } catch (err) {
      showToast('Durum güncellenemedi: ' + err.message, 'err');
      refreshBuyers();
    }
  }

  async function notifyBuyerToTelegram(buyerId, btn) {
    if (btn) btn.disabled = true;
    try {
      const res = await apiJson(`/api/buyer-portal/notify/${encodeURIComponent(buyerId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (res.ok === false || (res.telegram && res.telegram.ok === false)) {
        const detail = (res.telegram && res.telegram.detail) || res.detail || res.error || 'Telegram yapılandırılmamış olabilir';
        showToast('Telegram bildirimi gönderilemedi: ' + detail, 'err');
      } else {
        showToast('Alıcı talebi ve CB VIP eşleşmeleri Telegram\'a bildirildi!');
      }
    } catch (err) {
      showToast('Telegram bildirim hatası: ' + err.message, 'err');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function deleteBuyerRequest(buyerId, name) {
    if (!window.confirm(`"${name}" alıcı talebini silmek istediğinize emin misiniz?`)) return;
    try {
      await apiJson(`/api/buyer-portal/requests/${encodeURIComponent(buyerId)}`, {
        method: 'DELETE',
      });
      state.buyers = state.buyers.filter((b) => String(b.id) !== String(buyerId));
      state.expandedBuyers.delete(String(buyerId));
      updateBuyerKpis();
      renderBuyerList();
      showToast('Alıcı talebi silindi.');
    } catch (err) {
      showToast('Talep silinemedi: ' + err.message, 'err');
    }
  }

  /* ── AUTO-BOOTSTRAP WITH VUE DOM LIFECYCLE ─────────────────────────────── */
  function tryMountAvailable() {
    if (document.getElementById('crmNexaOsView') && !state.nexaMounted) {
      mountNexaOs(false);
    }
    if (document.getElementById('crmBuyerPortalView') && !state.buyerMounted) {
      mountBuyerPortal(false);
    }
  }

  function initObserver() {
    tryMountAvailable();
    const obs = new MutationObserver(() => {
      if (!document.getElementById('crmNexaOsView')) state.nexaMounted = false;
      if (!document.getElementById('crmBuyerPortalView')) state.buyerMounted = false;
      tryMountAvailable();
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initObserver);
  } else {
    initObserver();
  }

  window.NexaCrmHub = {
    mountNexaOs: () => mountNexaOs(true),
    mountBuyerPortal: () => mountBuyerPortal(true),
    refreshAll: () => {
      if (state.nexaMounted) refreshVipTracker(false);
      if (state.buyerMounted) {
        refreshBuyers();
        refreshTelegram();
      }
    },
    refreshBuyers,
    refreshVipTracker,
    refreshTelegram,
  };
})();
