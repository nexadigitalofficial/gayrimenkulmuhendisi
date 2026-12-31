/* ==========================================================================
   NEXA ECOSYSTEM OS v1
   Makes the entire Coldwell Banker VIP Ankara platform feel like ONE living,
   connected operating system:
   - Global Ctrl+K / Cmd+K Spotlight Command Palette
   - Unified VisionOS Glass Ecosystem Dock
   - Live /api/healthz Ecosystem Telemetry (active CB VIP count)
   - Persistent Client Session Memory (localStorage: nxa_ecosystem_session)
   ========================================================================== */
(function () {
  'use strict';

  const SESSION_KEY = 'nxa_ecosystem_session_v1';

  function loadSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || '{}') || {};
    } catch (_) {
      return {};
    }
  }

  function saveSession(patch) {
    try {
      const next = Object.assign(loadSession(), patch || {}, { updatedAt: Date.now() });
      localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      return next;
    } catch (_) {
      return patch || {};
    }
  }

  function buildCommands(liveCount) {
    const sess = loadSession();
    const cmds = [
      {
        group: 'EKOSİSTEM MODÜLLERİ',
        icon: 'fa-bullseye',
        title: 'Alıcı Talep & CB VIP Akıllı Eşleştirme Paneli',
        sub: sess.trackingCode
          ? 'Aktif Takip Kodunuz: ' + sess.trackingCode + ' — Yeni talep veya güncelleme'
          : '45 saniyede kriter girin, 300+ CB VIP portföy anında eşleşsin',
        tag: '/alici-paneli',
        keywords: 'alici talep eslestirme panel form whatsapp',
        run: () => { window.location.href = '/alici-paneli'; },
      },
      {
        group: 'EKOSİSTEM MODÜLLERİ',
        icon: 'fa-crown',
        title: 'NEXA VIP Özel Sunum Odası',
        sub: 'Sanal ağırlama ambiyansı, proje sunumu ve özel danışmanlık',
        tag: 'VIP LOUNGE',
        keywords: 'vip oda lounge sunum ozel agirla',
        run: () => {
          if (typeof window.openNexaVipLounge === 'function') {
            window.openNexaVipLounge(null, '');
          } else {
            window.location.href = '/?vip=Misafir';
          }
        },
      },
      {
        group: 'EKOSİSTEM MODÜLLERİ',
        icon: 'fa-building',
        title: 'Seçkin Ankara Lansman Projeleri',
        sub: 'Sıfır komisyon prestij projeleri, PDF sunumlar ve tanıtım filmleri',
        tag: '/projeler',
        keywords: 'proje lansman aren oran beytepe incek valens',
        run: () => { window.location.href = '/projeler'; },
      },
      {
        group: 'EKOSİSTEM MODÜLLERİ',
        icon: 'fa-globe',
        title: '3D IMAX Küresel Yörünge Açılışını İzle',
        sub: '215° yörünge dönüşü, HDR bloom ve Ankara prestij koridoru kilidi',
        tag: '3D IMAX',
        keywords: '3d dunya globe intro yorunge animasyon',
        run: () => {
          if (typeof window.playNexa3DIntro === 'function') {
            window.playNexa3DIntro(true);
          } else {
            window.location.href = '/?intro=1';
          }
        },
      },
      {
        group: 'ANKARA PRESTİJ KORİDORLARI (3D HARİTA)',
        icon: 'fa-map-location-dot',
        title: 'Beytepe & Bilkent Lüks Konut Aksı',
        sub: 'Ort. ₺95.000/m² · Yüksek prim & seçkin site portföyleri',
        tag: 'BEYTEPE',
        keywords: 'beytepe bilkent harita bolge villa daire',
        run: () => jumpToRegion('Beytepe'),
      },
      {
        group: 'ANKARA PRESTİJ KORİDORLARI (3D HARİTA)',
        icon: 'fa-map-location-dot',
        title: 'Çankaya, Oran & Cinnah Prestij Hattı',
        sub: 'Ort. ₺82.000/m² · Merkezi likidite & kurumsal yatırım',
        tag: 'ÇANKAYA',
        keywords: 'cankaya oran cinnah gop bahcelievler harita',
        run: () => jumpToRegion('Çankaya'),
      },
      {
        group: 'ANKARA PRESTİJ KORİDORLARI (3D HARİTA)',
        icon: 'fa-map-location-dot',
        title: 'İncek Villa & Yaşamkent Koridoru',
        sub: 'Müstakil yaşam, geniş peyzaj ve yeni lansman fırsatları',
        tag: 'İNCEK',
        keywords: 'incek yasamkent cayyolu umitkoy villa harita',
        run: () => jumpToRegion('İncek'),
      },
      {
        group: 'DOĞRUDAN İLETİŞİM & YAPAY ZEKA',
        icon: 'fa-robot',
        title: 'NEXA Prime V2 Gayrimenkul Yapay Zekasına Sor',
        sub: 'Proje karşılaştırma, amortisman ve yatırım analizi',
        tag: 'AI',
        keywords: 'ai yapay zeka chatbot nexa prime soru sor',
        run: () => {
          const input = document.querySelector('#heroAiInput, #heroSearchInput, .hero-ai-search-wrap input');
          if (input) {
            input.scrollIntoView({ behavior: 'smooth', block: 'center' });
            setTimeout(() => input.focus(), 260);
          } else {
            window.location.href = '/#hero';
          }
        },
      },
      {
        group: 'DOĞRUDAN İLETİŞİM & YAPAY ZEKA',
        icon: 'fa-brands fa-whatsapp',
        title: 'Yiğit Narin — WhatsApp VIP Concierge',
        sub: 'Coldwell Banker CB VIP Ankara · +90 532 451 40 08 (' + (liveCount || '300+') + ' aktif portföy)',
        tag: 'WHATSAPP',
        keywords: 'whatsapp telefon iletisim yigit narin randevu',
        run: () => {
          window.open('https://wa.me/905324514008?text=' + encodeURIComponent('Merhaba Yiğit Bey, Coldwell Banker VIP Ekosistemi üzerinden ulaşıyorum.'), '_blank', 'noopener,noreferrer');
        },
      },
    ];
    return cmds;
  }

  function jumpToRegion(regionName) {
    saveSession({ lastRegion: regionName });
    if (window.location.pathname === '/' || window.location.pathname === '/site') {
      const mapEl = document.querySelector('#map-section, #ankara3dMap, #interactive-map, #portfolio');
      if (mapEl) mapEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (typeof window.nxaToast === 'function') {
        window.nxaToast(regionName + ' prestij koridoru odaklandı');
      }
    } else {
      window.location.href = '/alici-paneli?ref=ecosystem';
    }
  }

  function initEcosystemOS() {
    // Only mount on public client pages (never inside CRM)
    if (window.location.pathname.startsWith('/crm') || window.location.pathname.startsWith('/dashboard')) return;
    if (document.getElementById('nxaEcoDock')) return;

    document.body.classList.add('nxa-eco-ready');

    let liveListingCount = 309;
    let selectedIdx = 0;
    let filteredCmds = [];

    // 1. Unified VisionOS Glass Ecosystem Dock
    const dock = document.createElement('nav');
    dock.id = 'nxaEcoDock';
    dock.className = 'nxa-eco-dock';
    dock.setAttribute('aria-label', 'NEXA Ekosistem Komuta Çubuğu');
    dock.innerHTML = `
      <button type="button" class="nxa-eco-dock-btn is-primary" id="nxaEcoCmdTrigger" title="Ekosistem Komuta Merkezi (Ctrl+K)">
        <i class="fas fa-compass"></i> Ekosistem <span class="nxa-eco-kbd">Ctrl K</span>
      </button>
      <span class="nxa-eco-dock-sep"></span>
      <a href="/alici-paneli" class="nxa-eco-dock-btn" title="Alıcı Talep & CB VIP Eşleştirme">
        <i class="fas fa-bullseye"></i> Alıcı Paneli
      </a>
      <button type="button" class="nxa-eco-dock-btn" id="nxaEcoVipBtn" title="NEXA VIP Özel Sunum Odası">
        <i class="fas fa-crown"></i> VIP Oda
      </button>
      <button type="button" class="nxa-eco-dock-btn" id="nxaEcoGlobeBtn" title="3D IMAX Dünya Açılışı">
        <i class="fas fa-globe"></i> 3D
      </button>
      <span class="nxa-eco-dock-sep"></span>
      <span class="nxa-eco-live-meta" id="nxaEcoLiveMeta" title="Canlı Coldwell Banker VIP Portföy Havuzu">
        <span class="nxa-eco-live-dot"></span>
        <span id="nxaEcoLiveCount">CB VIP · CANLI</span>
      </span>
    `;
    document.body.appendChild(dock);

    // 2. Spotlight Command Palette Modal
    const backdrop = document.createElement('div');
    backdrop.id = 'nxaCmdBackdrop';
    backdrop.className = 'nxa-cmd-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'NEXA Ekosistem Komuta Merkezi');
    backdrop.innerHTML = `
      <div class="nxa-cmd-dialog">
        <div class="nxa-cmd-header">
          <i class="fas fa-sparkles"></i>
          <input type="text" class="nxa-cmd-input" id="nxaCmdInput" placeholder="Bölge, proje, VIP oda veya Alıcı Paneli ara... (Beytepe, 3D, AI)" autocomplete="off" />
          <span class="nxa-eco-kbd">ESC</span>
        </div>
        <div class="nxa-cmd-body" id="nxaCmdBody"></div>
        <div class="nxa-cmd-footer">
          <span><span class="nxa-eco-live-dot" style="display:inline-block;margin-right:6px;"></span>CB VIP EKOSİSTEM OS · YİĞİT NARİN</span>
          <span>↑↓ Seç · Enter Aç</span>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);

    const cmdInput = backdrop.querySelector('#nxaCmdInput');
    const cmdBody = backdrop.querySelector('#nxaCmdBody');

    function renderList(query) {
      const q = (query || '').trim().toLowerCase();
      const all = buildCommands(liveListingCount);
      filteredCmds = q
        ? all.filter((c) => (c.title + ' ' + c.sub + ' ' + c.keywords + ' ' + c.tag).toLowerCase().includes(q))
        : all;
      selectedIdx = 0;

      if (!filteredCmds.length) {
        cmdBody.innerHTML = '<div style="padding:24px;text-align:center;color:#94A3B8;font-size:13px;">Eşleşen ekosistem komutu bulunamadı.</div>';
        return;
      }

      let html = '';
      let lastGroup = '';
      filteredCmds.forEach((c, idx) => {
        if (c.group !== lastGroup) {
          lastGroup = c.group;
          html += '<div class="nxa-cmd-group-label">' + c.group + '</div>';
        }
        const iconCls = c.icon.startsWith('fa-brands') ? c.icon : ('fas ' + c.icon);
        html += `
          <button type="button" class="nxa-cmd-item ${idx === 0 ? 'is-selected' : ''}" data-cmd-idx="${idx}">
            <span class="nxa-cmd-item-left">
              <span class="nxa-cmd-icon"><i class="${iconCls}"></i></span>
              <span>
                <div class="nxa-cmd-title">${c.title}</div>
                <div class="nxa-cmd-sub">${c.sub}</div>
              </span>
            </span>
            <span class="nxa-cmd-tag">${c.tag}</span>
          </button>
        `;
      });
      cmdBody.innerHTML = html;

      cmdBody.querySelectorAll('.nxa-cmd-item').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.getAttribute('data-cmd-idx'));
          closePalette();
          if (filteredCmds[i]) filteredCmds[i].run();
        });
      });
    }

    function openPalette() {
      renderList('');
      backdrop.classList.add('open');
      cmdInput.value = '';
      setTimeout(() => cmdInput.focus(), 40);
    }

    function closePalette() {
      backdrop.classList.remove('open');
    }

    function highlightIdx(next) {
      if (!filteredCmds.length) return;
      selectedIdx = (next + filteredCmds.length) % filteredCmds.length;
      cmdBody.querySelectorAll('.nxa-cmd-item').forEach((el, i) => {
        el.classList.toggle('is-selected', i === selectedIdx);
        if (i === selectedIdx) el.scrollIntoView({ block: 'nearest' });
      });
    }

    dock.querySelector('#nxaEcoCmdTrigger').addEventListener('click', openPalette);
    dock.querySelector('#nxaEcoVipBtn').addEventListener('click', () => {
      if (typeof window.openNexaVipLounge === 'function') window.openNexaVipLounge(null, '');
      else window.location.href = '/?vip=Misafir';
    });
    dock.querySelector('#nxaEcoGlobeBtn').addEventListener('click', () => {
      if (typeof window.playNexa3DIntro === 'function') window.playNexa3DIntro(true);
      else window.location.href = '/?intro=1';
    });

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closePalette();
    });

    cmdInput.addEventListener('input', () => renderList(cmdInput.value));
    cmdInput.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); highlightIdx(selectedIdx + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); highlightIdx(selectedIdx - 1); }
      else if (e.key === 'Enter' && filteredCmds[selectedIdx]) {
        e.preventDefault();
        const chosen = filteredCmds[selectedIdx];
        closePalette();
        chosen.run();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closePalette();
      }
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (backdrop.classList.contains('open')) closePalette();
        else openPalette();
      } else if (e.key === 'Escape' && backdrop.classList.contains('open')) {
        closePalette();
      }
    });

    // 3. Sync live CB VIP ecosystem telemetry from /api/healthz
    fetch('/api/healthz')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.cb_vip_listings) {
          liveListingCount = d.cb_vip_listings;
          const el = document.getElementById('nxaEcoLiveCount');
          if (el) el.textContent = d.cb_vip_listings + ' CB VIP · CANLI';
        }
      })
      .catch(() => {});

    window.NEXA_ECOSYSTEM_OS = {
      open: openPalette,
      close: closePalette,
      saveSession: saveSession,
      loadSession: loadSession,
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initEcosystemOS, { once: true });
  } else {
    initEcosystemOS();
  }
})();
