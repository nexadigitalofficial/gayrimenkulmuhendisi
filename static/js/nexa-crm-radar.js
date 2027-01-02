/* ==========================================================================
   NEXA RADAR · BÖLGE UZMANI — CRM Command Module
   Watches selected real estate zones daily via PageSpeed 4-Cat + SQLite Delta
   Engine and alerts Yiğit Narin on Telegram for New / Removed / Price Drop /
   Price Rise listings.
   ========================================================================== */
(function () {
  'use strict';

  const state = {
    mounted: false,
    presets: [],
    zones: [],
    events: [],
    filterType: 'all',
    filterZone: '',
    scanning: false,
    telegramConfigured: false,
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtTL(v) {
    const n = Number(v || 0);
    if (!n || n <= 0) return '—';
    return n.toLocaleString('tr-TR') + ' TL';
  }

  function fmtTime(iso) {
    if (!iso) return 'Henüz taranmadı';
    try {
      return new Date(iso).toLocaleString('tr-TR', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
      });
    } catch (_) {
      return iso;
    }
  }

  async function api(url, opts) {
    const res = await fetch(url, Object.assign({ headers: { 'Content-Type': 'application/json' } }, opts || {}));
    return res.json();
  }

  function notify(msg) {
    if (typeof window.nxaToast === 'function') window.nxaToast(msg);
    else console.log('[NEXA RADAR]', msg);
  }

  async function loadAll() {
    try {
      const [pRes, zRes, eRes] = await Promise.all([
        api('/api/radar/presets'),
        api('/api/radar/zones'),
        api('/api/radar/events?limit=80'),
      ]);
      state.presets = (pRes && pRes.presets) || [];
      state.zones = (zRes && zRes.zones) || [];
      state.telegramConfigured = Boolean(zRes && zRes.telegram_status && zRes.telegram_status.configured);
      state.events = (eRes && eRes.events) || [];
      render();
    } catch (err) {
      console.error('NEXA Radar load error:', err);
    }
  }

  function render() {
    const root = document.getElementById('crmRadarView');
    if (!root) return;

    const totalZones = state.zones.length;
    const activeZones = state.zones.filter((z) => z.is_active).length;
    const totalListings = state.zones.reduce((s, z) => s + Number(z.last_listing_count || 0), 0);
    const totalDrops = state.events.filter((e) => e.event_type === 'price_drop').length;
    const totalNew = state.events.filter((e) => e.event_type === 'new').length;
    const totalRemoved = state.events.filter((e) => e.event_type === 'removed').length;

    const filteredEvents = state.events.filter((e) => {
      if (state.filterType !== 'all' && e.event_type !== state.filterType) return false;
      if (state.filterZone && e.zone_id !== state.filterZone) return false;
      return true;
    });

    const presetChips = state.presets.map((p) => {
      const already = state.zones.some((z) => z.search_url === p.search_url || z.name === p.name);
      return `<button type="button" class="nxh-btn ${already ? 'nxh-btn-ghost' : 'nxh-btn-gold'}" data-radar-preset="${esc(p.key)}" ${already ? 'disabled style="opacity:0.55;"' : ''} style="font-size:11.5px;padding:6px 11px;">
        ${already ? '✓ ' : '+ '}${esc(p.district + ' · ' + p.neighborhood)}
      </button>`;
    }).join('');

    const zonesHtml = state.zones.length
      ? state.zones.map((z) => {
          const ec = z.event_counts || {};
          return `
            <div class="nxh-card" style="padding:16px;display:flex;flex-direction:column;gap:12px;">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span style="font-weight:800;color:#F8FAFC;font-size:14.5px;">📍 ${esc(z.name)}</span>
                    <span class="nxh-badge ${z.is_active ? 'nxh-badge-green' : 'nxh-badge-muted'}">${z.is_active ? 'AKTİF' : 'PASİF'}</span>
                  </div>
                  <div style="font-size:11.5px;color:#94A3B8;margin-top:4px;word-break:break-all;">
                    <a href="${esc(z.search_url)}" target="_blank" rel="noopener noreferrer" style="color:#93C5FD;text-decoration:none;">${esc(z.search_url.slice(0, 82))}${z.search_url.length > 82 ? '…' : ''}</a>
                  </div>
                </div>
                <button type="button" class="nxh-btn nxh-btn-danger" data-radar-del="${esc(z.id)}" title="Bölgeyi Sil" style="padding:5px 9px;font-size:11px;">🗑️</button>
              </div>

              <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
                <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:10px;padding:9px 10px;">
                  <div style="font-size:10px;color:#94A3B8;text-transform:uppercase;">Aktif İlan</div>
                  <div style="font-size:17px;font-weight:800;color:#F3D799;">${Number(z.last_listing_count || 0)}</div>
                </div>
                <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:10px;padding:9px 10px;">
                  <div style="font-size:10px;color:#94A3B8;text-transform:uppercase;">Ort. Fiyat</div>
                  <div style="font-size:13px;font-weight:700;color:#F8FAFC;">${fmtTL(z.last_avg_price)}</div>
                </div>
                <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:10px;padding:9px 10px;">
                  <div style="font-size:10px;color:#94A3B8;text-transform:uppercase;">Ort. TL/m²</div>
                  <div style="font-size:13px;font-weight:700;color:#34D399;">${z.last_avg_sqm_price ? fmtTL(z.last_avg_sqm_price) : '—'}</div>
                </div>
              </div>

              <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:11.5px;">
                <span style="padding:3px 8px;border-radius:999px;background:rgba(16,185,129,0.14);color:#34D399;">📉 ${ec.price_drop || 0} Düşüş</span>
                <span style="padding:3px 8px;border-radius:999px;background:rgba(56,189,248,0.14);color:#38BDF8;">🆕 ${ec.new || 0} Yeni</span>
                <span style="padding:3px 8px;border-radius:999px;background:rgba(245,158,11,0.14);color:#FBBF24;">📈 ${ec.price_rise || 0} Artış</span>
                <span style="padding:3px 8px;border-radius:999px;background:rgba(244,63,94,0.14);color:#FB7185;">❌ ${ec.removed || 0} Kalkan</span>
              </div>

              <div style="font-size:11px;color:#94A3B8;">
                Son Tarama: <strong>${esc(fmtTime(z.last_scan_at))}</strong> · ${esc(z.last_status || '')}
              </div>

              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="nxh-btn nxh-btn-gold" data-radar-scan="${esc(z.id)}" ${state.scanning ? 'disabled' : ''}>📡 Şimdi Tara</button>
                <button type="button" class="nxh-btn nxh-btn-ghost" data-radar-tg="${esc(z.id)}">📨 Telegram Özet</button>
                <button type="button" class="nxh-btn nxh-btn-ghost" data-radar-toggle="${esc(z.id)}" data-active="${z.is_active ? '1' : '0'}">${z.is_active ? '⏸️ Duraklat' : '▶️ Aktifleştir'}</button>
              </div>
            </div>
          `;
        }).join('')
      : '<div class="nxh-card" style="padding:24px;text-align:center;color:#94A3B8;">Henüz izlenen bölge yok. Yukarıdaki Ankara Prestij Bölge butonlarından tek tıkla bölge ekleyin veya özel Sahibinden URL girin.</div>';

    const evBadge = (t) => {
      if (t === 'price_drop') return '<span style="padding:3px 9px;border-radius:999px;background:rgba(16,185,129,0.18);color:#34D399;font-weight:700;font-size:11px;">📉 FİYAT DÜŞTÜ</span>';
      if (t === 'new') return '<span style="padding:3px 9px;border-radius:999px;background:rgba(56,189,248,0.18);color:#38BDF8;font-weight:700;font-size:11px;">🆕 YENİ İLAN</span>';
      if (t === 'price_rise') return '<span style="padding:3px 9px;border-radius:999px;background:rgba(245,158,11,0.18);color:#FBBF24;font-weight:700;font-size:11px;">📈 FİYAT ARTTI</span>';
      return '<span style="padding:3px 9px;border-radius:999px;background:rgba(244,63,94,0.18);color:#FB7185;font-weight:700;font-size:11px;">❌ KALDIRILDI</span>';
    };

    const eventsHtml = filteredEvents.length
      ? filteredEvents.map((e) => {
          const priceCol = e.event_type === 'price_drop' || e.event_type === 'price_rise'
            ? `<span style="text-decoration:line-through;color:#64748B;margin-right:6px;">${fmtTL(e.old_price_tl)}</span><strong style="color:${e.event_type === 'price_drop' ? '#34D399' : '#FBBF24'};">${fmtTL(e.new_price_tl)} (${e.price_diff_pct > 0 ? '+' : ''}${Number(e.price_diff_pct || 0).toFixed(1)}%)</strong>`
            : (e.event_type === 'new' ? `<strong style="color:#F8FAFC;">${fmtTL(e.new_price_tl)}</strong>` : `<span style="color:#94A3B8;">Son: ${fmtTL(e.old_price_tl)}</span>`);
          return `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 14px;border-bottom:1px solid rgba(255,255,255,0.06);flex-wrap:wrap;">
              <div style="display:flex;flex-direction:column;gap:4px;min-width:240px;flex:1;">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  ${evBadge(e.event_type)}
                  <span style="font-size:11px;color:#D4AF6A;font-weight:700;">${esc(e.zone_name || '')}</span>
                  <span style="font-size:11px;color:#64748B;">${esc(fmtTime(e.detected_at))}</span>
                </div>
                <a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer" style="color:#F8FAFC;font-weight:600;font-size:13px;text-decoration:none;">${esc(e.title)}</a>
              </div>
              <div style="text-align:right;font-size:12.5px;">
                ${priceCol}
                <div style="font-size:11px;color:#94A3B8;margin-top:2px;">${e.rooms ? esc(e.rooms) + ' · ' : ''}${e.sqm ? e.sqm + ' m²' : ''} ${e.notified_telegram ? '· 📨 Telegram OK' : ''}</div>
              </div>
            </div>
          `;
        }).join('')
      : '<div style="padding:26px;text-align:center;color:#94A3B8;font-size:13px;">Seçili filtrede henüz kaydedilmiş bölge değişimi yok. Bir bölge ekleyip "📡 Şimdi Tara" ile ilk baz taramayı başlatın.</div>';

    root.innerHTML = `
      <div class="nxh-hero">
        <div>
          <div style="display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
            <span class="nxh-badge nxh-badge-gold">📡 NEXA RADAR · BÖLGE UZMANI</span>
            <span class="nxh-badge nxh-badge-green">HER SABAH 08:30 OTOMATİK TELEGRAM</span>
          </div>
          <h2 class="nxh-title">Bölge Uzmanı Canlı Pazar Radarı</h2>
          <p class="nxh-sub">Seçtiğiniz bölgelerdeki <strong>yeni ilanları, kaldırılanları, fiyatı düşen fırsatları ve fiyat artışlarını</strong> kendi PageSpeed 4-Kat + SQLite Fark Motorumuzla günlük takip edin; sadece değişiklik olduğunda Telegram'dan anında haber alın.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="nxh-btn nxh-btn-gold" id="nxaRadarScanAllBtn" ${state.scanning ? 'disabled' : ''}>⚡ Tüm Bölgeleri Tara &amp; Telegram'a Bildir</button>
          <button type="button" class="nxh-btn nxh-btn-ghost" id="nxaRadarRefreshBtn">↻ Yenile</button>
        </div>
      </div>

      <div class="nxh-kpi-grid">
        <div class="nxh-kpi"><div class="nxh-kpi-label">İzlenen Bölge</div><div class="nxh-kpi-val">${activeZones} / ${totalZones}</div><div class="nxh-kpi-sub">Aktif günlük radar</div></div>
        <div class="nxh-kpi"><div class="nxh-kpi-label">Taranan Aktif İlan</div><div class="nxh-kpi-val" style="color:#F3D799;">${totalListings}</div><div class="nxh-kpi-sub">SQLite zaman serisi</div></div>
        <div class="nxh-kpi"><div class="nxh-kpi-label">📉 Fiyatı Düşen</div><div class="nxh-kpi-val" style="color:#34D399;">${totalDrops}</div><div class="nxh-kpi-sub">Sıcak fırsat alarmı</div></div>
        <div class="nxh-kpi"><div class="nxh-kpi-label">🆕 Yeni / ❌ Kalkan</div><div class="nxh-kpi-val" style="color:#38BDF8;">+${totalNew} / -${totalRemoved}</div><div class="nxh-kpi-sub">Telegram: ${state.telegramConfigured ? '✅ Bağlı' : '⚠️ Ayar Bekliyor'}</div></div>
      </div>

      <div class="nxh-card" style="padding:18px;">
        <div style="font-weight:800;color:#F8FAFC;font-size:14.5px;margin-bottom:8px;">⚡ Hızlı Ankara Prestij Bölgesi Ekle (Tek Tık)</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px;">${presetChips}</div>

        <div style="border-top:1px solid rgba(255,255,255,0.08);padding-top:14px;">
          <div style="font-weight:700;color:#E2E8F0;font-size:13px;margin-bottom:10px;">➕ Özel Bölge veya Sahibinden Filtre URL'si Ekle</div>
          <form id="nxaRadarAddForm" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;align-items:end;">
            <div>
              <label style="display:block;font-size:11px;color:#94A3B8;margin-bottom:4px;">Bölge Adı</label>
              <input type="text" name="name" placeholder="Örn: Bahçelievler 150-180 m²" class="nxh-input" />
            </div>
            <div>
              <label style="display:block;font-size:11px;color:#94A3B8;margin-bottom:4px;">İlçe / Mahalle</label>
              <input type="text" name="neighborhood" placeholder="Örn: Bahçelievler" class="nxh-input" />
            </div>
            <div>
              <label style="display:block;font-size:11px;color:#94A3B8;margin-bottom:4px;">Kategori</label>
              <select name="category" class="nxh-input">
                <option value="satilik-daire">Satılık Daire</option>
                <option value="kiralik-daire">Kiralık Daire</option>
                <option value="satilik-villa">Satılık Villa</option>
                <option value="satilik-isyeri">Satılık İşyeri</option>
                <option value="satilik-arsa">Satılık Arsa</option>
              </select>
            </div>
            <div style="grid-column:span 2;">
              <label style="display:block;font-size:11px;color:#94A3B8;margin-bottom:4px;">Sahibinden Arama URL (Opsiyonel — boşsa otomatik oluşur)</label>
              <input type="url" name="search_url" placeholder="https://www.sahibinden.com/satilik-daire/ankara-cankaya-..." class="nxh-input" />
            </div>
            <div>
              <button type="submit" class="nxh-btn nxh-btn-gold" style="width:100%;">📡 Bölgeyi Radara Ekle</button>
            </div>
          </form>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:14px;">
        ${zonesHtml}
      </div>

      <div class="nxh-card" style="padding:18px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <div style="font-weight:800;color:#F8FAFC;font-size:15px;">📊 Canlı Bölge Değişim Akışı (4 Boyutlu Delta)</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${[
              ['all', 'Tümü'],
              ['price_drop', '📉 Fiyatı Düşen'],
              ['new', '🆕 Yeni İlan'],
              ['price_rise', '📈 Fiyatı Artan'],
              ['removed', '❌ Kaldırılan'],
            ].map(([k, lbl]) => `<button type="button" class="nxh-btn ${state.filterType === k ? 'nxh-btn-gold' : 'nxh-btn-ghost'}" data-radar-filter="${k}" style="font-size:11.5px;padding:5px 10px;">${lbl}</button>`).join('')}
          </div>
        </div>
        <div>${eventsHtml}</div>
      </div>
    `;

    bindEvents(root);
  }

  function bindEvents(root) {
    root.querySelectorAll('[data-radar-preset]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const key = btn.getAttribute('data-radar-preset');
        btn.disabled = true;
        await api('/api/radar/zones', { method: 'POST', body: JSON.stringify({ preset_key: key }) });
        notify('Bölge NEXA Radar listesine eklendi');
        await loadAll();
      });
    });

    const addForm = root.querySelector('#nxaRadarAddForm');
    if (addForm) {
      addForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(addForm);
        const payload = {
          name: fd.get('name') || '',
          city: 'Ankara',
          district: 'Çankaya',
          neighborhood: fd.get('neighborhood') || '',
          category: fd.get('category') || 'satilik-daire',
          search_url: fd.get('search_url') || '',
        };
        await api('/api/radar/zones', { method: 'POST', body: JSON.stringify(payload) });
        notify('Özel bölge radara eklendi');
        await loadAll();
      });
    }

    root.querySelectorAll('[data-radar-scan]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const zid = btn.getAttribute('data-radar-scan');
        state.scanning = true;
        render();
        notify('Bölge taranıyor (PageSpeed 4-Kat Motoru)...');
        try {
          const res = await api('/api/radar/scan/' + encodeURIComponent(zid), { method: 'POST', body: '{}' });
          notify(res.ok ? `Tarama bitti: ${res.active_count || 0} ilan, ${res.events_count || 0} değişim` : (res.error || 'Tarama hatası'));
        } finally {
          state.scanning = false;
          await loadAll();
        }
      });
    });

    root.querySelectorAll('[data-radar-tg]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const zid = btn.getAttribute('data-radar-tg');
        const res = await api('/api/radar/zones/' + encodeURIComponent(zid) + '/telegram-summary', { method: 'POST', body: '{}' });
        notify(res.ok ? 'Telegram bölge özeti gönderildi' : ('Telegram: ' + (res.detail || res.error || 'Ayarları kontrol edin')));
      });
    });

    root.querySelectorAll('[data-radar-toggle]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const zid = btn.getAttribute('data-radar-toggle');
        const isActive = btn.getAttribute('data-active') === '1';
        await api('/api/radar/zones/' + encodeURIComponent(zid), { method: 'PATCH', body: JSON.stringify({ is_active: !isActive }) });
        await loadAll();
      });
    });

    root.querySelectorAll('[data-radar-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const zid = btn.getAttribute('data-radar-del');
        await api('/api/radar/zones/' + encodeURIComponent(zid), { method: 'DELETE' });
        notify('Bölge radardan kaldırıldı');
        await loadAll();
      });
    });

    root.querySelectorAll('[data-radar-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filterType = btn.getAttribute('data-radar-filter');
        render();
      });
    });

    const scanAllBtn = root.querySelector('#nxaRadarScanAllBtn');
    if (scanAllBtn) {
      scanAllBtn.addEventListener('click', async () => {
        state.scanning = true;
        render();
        notify('Tüm aktif bölgeler taranıyor...');
        try {
          const res = await api('/api/radar/scan-all', { method: 'POST', body: '{}' });
          notify(`Tamamlandı: ${res.zones_scanned || 0} bölge, ${res.total_events || 0} değişim, ${res.alerts_sent || 0} Telegram bildirimi`);
        } finally {
          state.scanning = false;
          await loadAll();
        }
      });
    }

    const refBtn = root.querySelector('#nxaRadarRefreshBtn');
    if (refBtn) refBtn.addEventListener('click', loadAll);
  }

  function mountRadar() {
    state.mounted = true;
    loadAll();
  }

  window.NexaCrmRadar = { mountRadar: mountRadar, reload: loadAll };
})();
