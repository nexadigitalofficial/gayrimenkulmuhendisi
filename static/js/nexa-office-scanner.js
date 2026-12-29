/* ==========================================================================
   NEXA.OS — OFİS TARA v2 (Industrial Edition)
   /ekibimiz -> Chromium -> PageSpeed 4-Kat Fallback + profile_NUMARA_ +
   Alias Dedup + Multi-Page pagingOffset + Faz 2.5 Store-Root Delta -> x * y
   Wired to /api/start, /api/status, /api/stop, /api/office-links/<job_id>.
   ========================================================================== */
(function () {
  'use strict';

  let activeJobId = null;
  let pollTimer = null;
  let elapsedTimer = null;
  let startedAt = 0;
  let logOffset = 0;
  let consecutiveErrors = 0;
  let lastReport = null;

  const PRESETS = [
    { label: 'CB Çizgi', url: 'https://cbcizgi.sahibinden.com/ekibimiz' },
    { label: 'CB Parla', url: 'https://coldwellbankerparla.sahibinden.com/ekibimiz' },
    { label: 'CB VIP', url: 'https://coldwellbankervip.sahibinden.com/ekibimiz' },
  ];

  function fmtElapsed(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function ensureModal() {
    if (document.getElementById('nxOfficeScanOverlay')) return;
    const presetHtml = PRESETS.map(
      (p) =>
        `<button type="button" class="nx-ofis-preset" data-url="${p.url}" style="background:rgba(201,164,92,0.12);border:1px solid rgba(201,164,92,0.35);color:#ead7ad;padding:4px 10px;border-radius:999px;font-size:11.5px;font-weight:600;cursor:pointer;">${p.label}</button>`
    ).join('');

    const overlay = document.createElement('div');
    overlay.id = 'nxOfficeScanOverlay';
    overlay.className = 'nx-conv-modal-overlay';
    overlay.innerHTML = `
      <div class="nx-conv-modal" role="dialog" aria-modal="true" aria-label="NEXA.OS Ofis Tara" style="max-width:680px;max-height:92vh;overflow-y:auto;">
        <button type="button" class="nx-conv-close" id="nxOfisClose" aria-label="Kapat">×</button>
        <span class="nx-conv-eyebrow">NEXA.OS • Chromium → PageSpeed 4-Kat Fallback • Faz 2.5 Delta</span>
        <h3 class="nx-conv-title">Ofis Tara <span style="color:#c9a45c;font-size:15px;font-weight:600;">(x Danışman × y İlan)</span></h3>
        <p style="margin:0 0 12px;color:#94a3b8;font-size:12.5px;line-height:1.5;">
          Ofis veya <code>/ekibimiz</code> linkini girin; motor önce <strong>Chromium</strong> ile tüm danışmanları okur, engel çıkarsa otomatik <strong>PageSpeed 4-Kategori</strong> + <code>profile_NUMARA_</code> + alias eleme + <strong>Faz 2.5 Mağaza Delta</strong> katmanına geçer.
        </p>

        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
          <span style="font-size:11px;color:#64748b;font-weight:600;">Hızlı Seçim:</span>
          ${presetHtml}
        </div>

        <div class="nx-conv-field">
          <label for="nxOfisUrl"><span>Ofis / Ekibimiz Linki</span></label>
          <input type="text" id="nxOfisUrl" placeholder="https://cbcizgi.sahibinden.com/ekibimiz" value="https://cbcizgi.sahibinden.com/ekibimiz" />
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
          <div class="nx-conv-field" style="margin:0;">
            <label for="nxOfisMaxPages"><span>Maks Sayfa / Danışman</span></label>
            <input type="text" id="nxOfisMaxPages" value="10" inputmode="numeric" />
          </div>
          <div class="nx-conv-field" style="margin:0;display:flex;align-items:flex-end;">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;height:44px;margin:0;padding:0 12px;border-radius:12px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.12);width:100%;box-sizing:border-box;">
              <input type="checkbox" id="nxOfisLinksOnly" checked style="accent-color:#c9a45c;width:16px;height:16px;" />
              <span style="font-size:12px;color:#e2e8f0;">Sadece Linkler (Hızlı)</span>
            </label>
          </div>
        </div>

        <div class="nx-conv-actions" style="margin-top:8px;">
          <button type="button" class="nx-conv-btn nx-conv-btn-gold" id="nxOfisStartBtn">
            <i class="fas fa-radar"></i> Ofisi Tara
          </button>
          <button type="button" class="nx-conv-btn nx-conv-btn-ghost" id="nxOfisStopBtn" disabled style="opacity:0.5;">
            <i class="fas fa-stop"></i> Durdur
          </button>
        </div>

        <div id="nxOfisProgressWrap" style="display:none;margin-top:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:12px;gap:8px;">
            <span id="nxOfisStatusTxt" style="color:#ead7ad;font-weight:700;">Başlatılıyor…</span>
            <span id="nxOfisCountsTxt" style="color:#94a3b8;font-family:'Outfit',monospace;font-size:11.5px;">00:00</span>
          </div>
          <div style="height:4px;background:rgba(255,255,255,0.08);border-radius:999px;overflow:hidden;margin-bottom:8px;">
            <div id="nxOfisBar" style="height:100%;width:12%;background:linear-gradient(90deg,#c9a45c,#34d399);transition:width .4s ease;"></div>
          </div>
          <pre id="nxOfisLogBox" style="margin:0;padding:10px 12px;height:155px;overflow:auto;background:#040811;border:1px solid rgba(201,164,92,0.25);border-radius:12px;font-size:11px;line-height:1.45;color:#cbd5e1;white-space:pre-wrap;word-break:break-word;"></pre>
        </div>

        <div id="nxOfisResultWrap" style="display:none;margin-top:14px;">
          <div class="nx-conv-kpi-grid" style="margin:0 0 10px;">
            <div class="nx-conv-kpi"><small>Taranan Danışman (x)</small><strong id="nxOfisResAdv">0</strong></div>
            <div class="nx-conv-kpi"><small>Toplam Tekil İlan (x×y)</small><strong id="nxOfisResList" style="color:#34d399;">0</strong></div>
          </div>
          <div id="nxOfisAdvisorChips" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;max-height:84px;overflow:auto;"></div>
          <textarea id="nxOfisUrlsOut" readonly style="width:100%;height:115px;padding:10px;border-radius:12px;background:#040811;color:#cbd5e1;border:1px solid rgba(201,164,92,0.3);font-family:monospace;font-size:11.5px;box-sizing:border-box;"></textarea>
          <div class="nx-conv-actions" style="margin-top:10px;flex-wrap:wrap;">
            <button type="button" class="nx-conv-btn nx-conv-btn-wa" id="nxOfisCopyBtn">
              <i class="fas fa-copy"></i> Linkleri Kopyala
            </button>
            <button type="button" class="nx-conv-btn nx-conv-btn-gold" id="nxOfisCsvBtn">
              <i class="fas fa-file-csv"></i> CSV İndir (CRM)
            </button>
            <a id="nxOfisReportLink" class="nx-conv-btn nx-conv-btn-ghost" target="_blank" rel="noopener" href="#">
              <i class="fas fa-arrow-up-right-from-square"></i> Tam Raporu Aç
            </a>
          </div>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.classList.remove('open');
    });
    document.getElementById('nxOfisClose').addEventListener('click', () => overlay.classList.remove('open'));
    document.getElementById('nxOfisStartBtn').addEventListener('click', startOfficeScan);
    document.getElementById('nxOfisStopBtn').addEventListener('click', stopOfficeScan);
    overlay.querySelectorAll('.nx-ofis-preset').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inp = document.getElementById('nxOfisUrl');
        if (inp) inp.value = btn.getAttribute('data-url') || '';
      });
    });
    document.getElementById('nxOfisCopyBtn').addEventListener('click', () => {
      const ta = document.getElementById('nxOfisUrlsOut');
      if (!ta || !ta.value) return;
      navigator.clipboard.writeText(ta.value).then(() => {
        const b = document.getElementById('nxOfisCopyBtn');
        const old = b.innerHTML;
        b.innerHTML = '<i class="fas fa-check"></i> Kopyalandı!';
        setTimeout(() => { b.innerHTML = old; }, 2200);
      }).catch(() => {});
    });
    document.getElementById('nxOfisCsvBtn').addEventListener('click', exportOfficeCsv);
  }

  function stopTimers() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    if (elapsedTimer) { clearInterval(elapsedTimer); elapsedTimer = null; }
  }

  function setRunningUI(running) {
    const startBtn = document.getElementById('nxOfisStartBtn');
    const stopBtn = document.getElementById('nxOfisStopBtn');
    if (startBtn) {
      startBtn.disabled = running;
      startBtn.style.opacity = running ? '0.55' : '1';
    }
    if (stopBtn) {
      stopBtn.disabled = !running;
      stopBtn.style.opacity = running ? '1' : '0.5';
    }
  }

  async function startOfficeScan() {
    let url = (document.getElementById('nxOfisUrl').value || '').trim();
    if (url && !/^https?:\/\//i.test(url)) {
      url = 'https://' + url;
      document.getElementById('nxOfisUrl').value = url;
    }
    if (!url || !/^https?:\/\/[^/\s]+\.[^/\s]+/i.test(url)) {
      alert('Lütfen geçerli bir https:// ofis veya /ekibimiz linki girin.');
      return;
    }
    const maxPages = Math.max(0, Math.min(50, parseInt(document.getElementById('nxOfisMaxPages').value, 10) || 10));
    const linksOnly = !!document.getElementById('nxOfisLinksOnly').checked;

    const progWrap = document.getElementById('nxOfisProgressWrap');
    const resWrap = document.getElementById('nxOfisResultWrap');
    const logBox = document.getElementById('nxOfisLogBox');
    const statusTxt = document.getElementById('nxOfisStatusTxt');
    const bar = document.getElementById('nxOfisBar');

    progWrap.style.display = 'block';
    resWrap.style.display = 'none';
    logBox.textContent = '';
    statusTxt.textContent = 'Ofis taraması başlatılıyor…';
    if (bar) bar.style.width = '12%';
    logOffset = 0;
    consecutiveErrors = 0;
    lastReport = null;
    startedAt = Date.now();
    stopTimers();
    setRunningUI(true);

    try {
      const resp = await fetch('/api/start', {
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
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || data.error) {
        statusTxt.textContent = 'Hata: ' + (data.error || ('HTTP ' + resp.status));
        setRunningUI(false);
        return;
      }
      activeJobId = data.job_id;
      statusTxt.textContent = `Tarama aktif (Job: ${activeJobId})…`;
      elapsedTimer = setInterval(() => {
        const el = document.getElementById('nxOfisCountsTxt');
        if (el) el.textContent = fmtElapsed(Date.now() - startedAt);
      }, 1000);
      pollTimer = setInterval(pollJobStatus, 1800);
      pollJobStatus();
    } catch (err) {
      statusTxt.textContent = 'Bağlantı hatası: ' + err.message;
      setRunningUI(false);
    }
  }

  async function stopOfficeScan() {
    if (!activeJobId) return;
    try {
      await fetch(`/api/stop/${activeJobId}`, { method: 'POST' });
      document.getElementById('nxOfisStatusTxt').textContent = 'Durdurma isteği gönderildi…';
    } catch (_) {}
  }

  async function pollJobStatus() {
    if (!activeJobId) return;
    const statusTxt = document.getElementById('nxOfisStatusTxt');
    const bar = document.getElementById('nxOfisBar');
    try {
      const r = await fetch(`/api/status/${activeJobId}?after=${logOffset}`);
      if (r.status === 404 || r.status === 400) {
        stopTimers();
        setRunningUI(false);
        statusTxt.textContent = 'İş kaydı bulunamadı (sunucu yeniden başlamış olabilir).';
        return;
      }
      if (!r.ok) {
        consecutiveErrors += 1;
        if (consecutiveErrors >= 5) {
          stopTimers();
          setRunningUI(false);
          statusTxt.textContent = `Sunucu erişim hatası (HTTP ${r.status}).`;
        }
        return;
      }
      consecutiveErrors = 0;
      const st = await r.json();
      const logBox = document.getElementById('nxOfisLogBox');

      // Support both Flask app.py (new_logs string + log_len) and legacy (logs array + log_count)
      if (typeof st.new_logs === 'string' && st.new_logs.length > 0) {
        logBox.textContent += st.new_logs;
        logOffset = typeof st.log_len === 'number' ? st.log_len : (logOffset + st.new_logs.length);
        logBox.scrollTop = logBox.scrollHeight;
      } else if (Array.isArray(st.logs) && st.logs.length) {
        logBox.textContent += st.logs.join('');
        logOffset = st.log_count || (logOffset + st.logs.length);
        logBox.scrollTop = logBox.scrollHeight;
      }

      const elapsed = fmtElapsed(Date.now() - startedAt);
      const countPart = st.total_listings ? `${st.total_listings} ilan • ` : '';
      document.getElementById('nxOfisCountsTxt').textContent = `${countPart}${elapsed}`;

      if (bar && typeof st.progress === 'number' && st.progress > 0) {
        bar.style.width = `${Math.min(100, Math.max(12, st.progress))}%`;
      } else if (bar && st.status === 'running') {
        const cur = parseFloat(bar.style.width) || 12;
        bar.style.width = `${Math.min(92, cur + 3)}%`;
      }

      if (st.status === 'done' || st.status === 'error' || st.status === 'stopped') {
        stopTimers();
        setRunningUI(false);
        if (st.status === 'done') {
          if (bar) bar.style.width = '100%';
          statusTxt.textContent = `Tarama tamamlandı ✓ (${elapsed})`;
          await loadOfficeResults(activeJobId);
        } else if (st.status === 'stopped') {
          statusTxt.textContent = 'Kullanıcı tarafından durduruldu.';
        } else {
          statusTxt.textContent = 'Hata: ' + (st.error || 'Bilinmeyen hata');
        }
      }
    } catch (_) {
      consecutiveErrors += 1;
      if (consecutiveErrors >= 5) {
        stopTimers();
        setRunningUI(false);
        statusTxt.textContent = 'Bağlantı kesildi — tekrar deneyin.';
      }
    }
  }

  async function loadOfficeResults(jobId) {
    try {
      const r = await fetch(`/api/office-links/${jobId}`);
      if (!r.ok) return;
      const rep = await r.json();
      lastReport = rep;
      document.getElementById('nxOfisResAdv').textContent = rep.total_advisors ?? 0;
      document.getElementById('nxOfisResList').textContent = rep.total_listings ?? 0;
      document.getElementById('nxOfisUrlsOut').value = (rep.all_listing_urls || []).join('\n');
      document.getElementById('nxOfisReportLink').href = `/jobs/${jobId}/office_links_report.html`;

      const chipsEl = document.getElementById('nxOfisAdvisorChips');
      if (chipsEl && Array.isArray(rep.advisors)) {
        chipsEl.innerHTML = rep.advisors
          .map((a) => {
            const label = a.user_id === 'unmatched_store_root' ? 'Mağaza Delta' : (a.name || a.user_id);
            const cnt = a.listings_found ?? (a.listings ? a.listings.length : 0);
            return `<span style="background:rgba(255,255,255,0.05);border:1px solid rgba(201,164,92,0.25);color:#cbd5e1;padding:3px 8px;border-radius:8px;font-size:11px;">${label}: <strong style="color:#34d399;">${cnt}</strong></span>`;
          })
          .join('');
      }
      document.getElementById('nxOfisResultWrap').style.display = 'block';
    } catch (_) {}
  }

  function exportOfficeCsv() {
    if (!lastReport) return;
    const rows = [['No', 'Danisman_ID', 'Danisman_Adi', 'Ilan_URL'].join(';')];
    let idx = 0;
    const advisors = Array.isArray(lastReport.advisors) ? lastReport.advisors : [];
    if (advisors.length) {
      advisors.forEach((a) => {
        const uid = a.user_id || '';
        const name = (a.name || uid).replace(/"/g, '""');
        const list = a.listings || a.listing_urls || [];
        list.forEach((item) => {
          idx += 1;
          const u = typeof item === 'string' ? item : (item.url || '');
          rows.push([idx, `"${uid}"`, `"${name}"`, `"${u}"`].join(';'));
        });
      });
    } else {
      (lastReport.all_listing_urls || []).forEach((u) => {
        idx += 1;
        rows.push([idx, '""', '""', `"${u}"`].join(';'));
      });
    }
    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `nexa_ofis_tara_${activeJobId || 'rapor'}.csv`;
    a.click();
  }

  window.openNexaOfficeScanner = function (presetUrl) {
    ensureModal();
    if (presetUrl) {
      const inp = document.getElementById('nxOfisUrl');
      if (inp) inp.value = presetUrl;
    }
    // Close NEXA Telemetry HUD if open so modals don't stack
    if (typeof window.closeNexaDiagnostics === 'function') {
      window.closeNexaDiagnostics();
    }
    document.getElementById('nxOfficeScanOverlay').classList.add('open');
  };

  /* Inject clean "Ofis Tara" button into Ecosystem Command Bar */
  function mountButtons() {
    const cmdRight = document.querySelector('.nx-eco-controls-right');
    if (cmdRight && !document.getElementById('nxOfisCmdBtn')) {
      const btn = document.createElement('button');
      btn.id = 'nxOfisCmdBtn';
      btn.type = 'button';
      btn.className = 'nx-eco-view-btn';
      btn.style.cssText = 'border:1px solid rgba(201,164,92,0.45);background:rgba(201,164,92,0.14);color:#ead7ad;padding:0 12px;height:38px;border-radius:10px;';
      btn.innerHTML = '<i class="fas fa-building-user"></i> Ofis Tara';
      btn.addEventListener('click', () => window.openNexaOfficeScanner());
      cmdRight.appendChild(btn);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountButtons);
  } else {
    mountButtons();
  }
})();
