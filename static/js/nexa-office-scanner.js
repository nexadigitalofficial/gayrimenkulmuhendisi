/* ==========================================================================
   NEXA.OS — OFİS TARA (/ekibimiz -> userId + profile_NUMARA_ -> x * y İlan)
   Clean modal/bottom-sheet UI wired directly to /api/start, /api/status,
   /api/stop, and /api/office-links/<job_id>.
   ========================================================================== */
(function () {
  'use strict';

  let activeJobId = null;
  let pollTimer = null;
  let logOffset = 0;

  function ensureModal() {
    if (document.getElementById('nxOfficeScanOverlay')) return;
    const overlay = document.createElement('div');
    overlay.id = 'nxOfficeScanOverlay';
    overlay.className = 'nx-conv-modal-overlay';
    overlay.innerHTML = `
      <div class="nx-conv-modal" role="dialog" aria-modal="true" aria-label="Ofis Tara" style="max-width:640px;">
        <button type="button" class="nx-conv-close" id="nxOfisClose" aria-label="Kapat">×</button>
        <span class="nx-conv-eyebrow">NEXA.OS • Chromium → PageSpeed Fallback • Çoklu Sayfa</span>
        <h3 class="nx-conv-title">Ofis Tara <span style="color:#c9a45c;font-size:15px;font-weight:600;">(x Danışman × y İlan)</span></h3>
        <p style="margin:0 0 14px;color:#94a3b8;font-size:12.5px;line-height:1.5;">
          Ofis veya <code>/ekibimiz</code> linkini girin; sistem önce <strong>Chromium</strong> ile tüm danışmanları (fotoğrafsızlar dahil) okur, engel çıkarsa otomatik <strong>PageSpeed JSON</strong> + profil ID + mağaza fark taramasına düşer.
        </p>

        <div class="nx-conv-field">
          <label for="nxOfisUrl"><span>Ofis / Ekibimiz Linki</span></label>
          <input type="text" id="nxOfisUrl" placeholder="https://coldwellbankerparla.sahibinden.com/ekibimiz" value="https://coldwellbankerparla.sahibinden.com/ekibimiz" />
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
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:12px;">
            <span id="nxOfisStatusTxt" style="color:#ead7ad;font-weight:700;">Başlatılıyor…</span>
            <span id="nxOfisCountsTxt" style="color:#94a3b8;font-family:'Outfit',sans-serif;"></span>
          </div>
          <pre id="nxOfisLogBox" style="margin:0;padding:10px 12px;height:150px;overflow:auto;background:#040811;border:1px solid rgba(201,164,92,0.25);border-radius:12px;font-size:11px;line-height:1.45;color:#cbd5e1;white-space:pre-wrap;word-break:break-word;"></pre>
        </div>

        <div id="nxOfisResultWrap" style="display:none;margin-top:14px;">
          <div class="nx-conv-kpi-grid" style="margin:0 0 10px;">
            <div class="nx-conv-kpi"><small>Taranan Danışman (x)</small><strong id="nxOfisResAdv">0</strong></div>
            <div class="nx-conv-kpi"><small>Toplam Tekil İlan (x×y)</small><strong id="nxOfisResList" style="color:#34d399;">0</strong></div>
          </div>
          <textarea id="nxOfisUrlsOut" readonly style="width:100%;height:120px;padding:10px;border-radius:12px;background:#040811;color:#cbd5e1;border:1px solid rgba(201,164,92,0.3);font-family:monospace;font-size:11.5px;box-sizing:border-box;"></textarea>
          <div class="nx-conv-actions" style="margin-top:10px;">
            <button type="button" class="nx-conv-btn nx-conv-btn-wa" id="nxOfisCopyBtn">
              <i class="fas fa-copy"></i> Tüm Linkleri Kopyala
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
    const url = (document.getElementById('nxOfisUrl').value || '').trim();
    if (!url || !/^https?:\/\//i.test(url)) {
      alert('Lütfen geçerli bir https:// ofis veya /ekibimiz linki girin.');
      return;
    }
    const maxPages = Math.max(0, parseInt(document.getElementById('nxOfisMaxPages').value, 10) || 10);
    const linksOnly = !!document.getElementById('nxOfisLinksOnly').checked;

    const progWrap = document.getElementById('nxOfisProgressWrap');
    const resWrap = document.getElementById('nxOfisResultWrap');
    const logBox = document.getElementById('nxOfisLogBox');
    const statusTxt = document.getElementById('nxOfisStatusTxt');
    progWrap.style.display = 'block';
    resWrap.style.display = 'none';
    logBox.textContent = '';
    statusTxt.textContent = 'Ofis taraması başlatılıyor…';
    logOffset = 0;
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
      const data = await resp.json();
      if (!resp.ok || data.error) {
        statusTxt.textContent = 'Hata: ' + (data.error || resp.status);
        setRunningUI(false);
        return;
      }
      activeJobId = data.job_id;
      statusTxt.textContent = `Tarama aktif (Job: ${activeJobId})…`;
      clearInterval(pollTimer);
      pollTimer = setInterval(pollJobStatus, 1800);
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
    try {
      const r = await fetch(`/api/status/${activeJobId}?after=${logOffset}`);
      if (!r.ok) return;
      const st = await r.json();
      const logBox = document.getElementById('nxOfisLogBox');
      if (Array.isArray(st.logs) && st.logs.length) {
        logBox.textContent += st.logs.join('');
        logOffset = st.log_count || (logOffset + st.logs.length);
        logBox.scrollTop = logBox.scrollHeight;
      }
      if (st.total_listings) {
        document.getElementById('nxOfisCountsTxt').textContent = `${st.total_listings} ilan`;
      }
      if (st.status === 'done' || st.status === 'error' || st.status === 'stopped') {
        clearInterval(pollTimer);
        setRunningUI(false);
        const statusTxt = document.getElementById('nxOfisStatusTxt');
        if (st.status === 'done') {
          statusTxt.textContent = 'Tarama tamamlandı ✓';
          await loadOfficeResults(activeJobId);
        } else if (st.status === 'stopped') {
          statusTxt.textContent = 'Kullanıcı tarafından durduruldu.';
        } else {
          statusTxt.textContent = 'Hata: ' + (st.error || 'Bilinmeyen hata');
        }
      }
    } catch (_) {}
  }

  async function loadOfficeResults(jobId) {
    try {
      const r = await fetch(`/api/office-links/${jobId}`);
      if (!r.ok) return;
      const rep = await r.json();
      document.getElementById('nxOfisResAdv').textContent = rep.total_advisors ?? 0;
      document.getElementById('nxOfisResList').textContent = rep.total_listings ?? 0;
      document.getElementById('nxOfisUrlsOut').value = (rep.all_listing_urls || []).join('\n');
      document.getElementById('nxOfisReportLink').href = `/jobs/${jobId}/office_links_report.html`;
      document.getElementById('nxOfisResultWrap').style.display = 'block';
    } catch (_) {}
  }

  window.openNexaOfficeScanner = function (presetUrl) {
    ensureModal();
    if (presetUrl) {
      const inp = document.getElementById('nxOfisUrl');
      if (inp) inp.value = presetUrl;
    }
    document.getElementById('nxOfficeScanOverlay').classList.add('open');
  };

  /* Inject clean "Ofis Tara" button into Ecosystem Command Bar & Desktop/Mobile Nav */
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
