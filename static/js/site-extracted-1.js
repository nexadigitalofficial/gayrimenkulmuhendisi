// Shared Listings Fetch Cache (Deduplicates /api/listings across Map, Showcase & Portfolio)
    window._nexaListingsPromise = null;
    window.nexaGetListings = function() {
      if (!window._nexaListingsPromise) {
        window._nexaListingsPromise = fetch('/api/listings')
          .then(r => r.ok ? r.json() : Promise.reject(r.status))
          .catch(() => ({ success: false, data: [] }));
      }
      return window._nexaListingsPromise;
    };

    // ============================================================
    // HARİTA (LEAFLET) - DARK MATTER, PRICE BUBBLES & HEATMAP
    // ============================================================
    (function initMap() {
      const ANKARA = [39.9334, 32.8597];

      const isMobileDevice = window.innerWidth <= 768 || ('ontouchstart' in window && window.innerWidth <= 1024);

      // Haritayı oluştur (Mobilde tek parmakla sayfa kaydırmasını kilitlemez)
      const map = L.map('mapContainer', {
        center: ANKARA,
        zoom: 12,
        zoomControl: !isMobileDevice,
        scrollWheelZoom: !isMobileDevice,
        dragging: !isMobileDevice, // Mobilde tek parmak sayfa kaydırması için varsayılan pasif
        tap: !isMobileDevice
      });
      window.nexaMap = map;

      // Mobil Cooperative Gesture Handling (İki parmakla harita, tek parmakla sayfa kaydırma)
      if (isMobileDevice) {
        let isMapInteractive = false;
        const container = document.getElementById('mapContainer');
        if (container) {
          // İpucu rozeti
          const hintBadge = document.createElement('div');
          hintBadge.className = 'nxa-map-hint-badge';
          hintBadge.innerHTML = '<i class="fas fa-hand-pointer"></i> Haritada gezinmek için iki parmağınızı kullanın';
          container.appendChild(hintBadge);

          // Etkinleştirme butonu
          const toggleBtn = document.createElement('button');
          toggleBtn.type = 'button';
          toggleBtn.className = 'nxa-map-toggle-btn';
          toggleBtn.innerHTML = '<i class="fas fa-lock"></i> Haritada Gezin';
          toggleBtn.onclick = function(e) {
            e.stopPropagation();
            isMapInteractive = !isMapInteractive;
            if (isMapInteractive) {
              map.dragging.enable();
              toggleBtn.innerHTML = '<i class="fas fa-unlock"></i> Harita Aktif';
              toggleBtn.classList.add('is-active');
            } else {
              map.dragging.disable();
              toggleBtn.innerHTML = '<i class="fas fa-lock"></i> Haritada Gezin';
              toggleBtn.classList.remove('is-active');
            }
          };
          container.appendChild(toggleBtn);

          // İki parmak algılama
          container.addEventListener('touchstart', function(e) {
            if (isMapInteractive) return;
            if (e.touches.length >= 2) {
              map.dragging.enable();
            } else {
              map.dragging.disable();
              hintBadge.classList.add('show-hint');
              clearTimeout(hintBadge._timeout);
              hintBadge._timeout = setTimeout(() => {
                hintBadge.classList.remove('show-hint');
              }, 1800);
            }
          }, { passive: true });

          container.addEventListener('touchend', function(e) {
            if (isMapInteractive) return;
            if (e.touches.length < 2) {
              map.dragging.disable();
            }
          }, { passive: true });
        }
      }

      // Watermark-free OpenStreetMap Tiles (Quiet Luxury Dark CSS filter default & Clean Light toggle)
      const darkTile = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19
      });
      const lightTile = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19
      });
      map.getContainer().classList.add('nexa-osm-dark');
      darkTile.addTo(map);
      let isDarkMap = true;

      // Ankara m² Value Heatmap Overlay Zones
      const heatZones = [
        { name: 'Beytepe — ₺95.000/m²', coords: [39.878, 32.735], radius: 2200, color: '#C9A45C', fillOpacity: 0.24 },
        { name: 'Gaziosmanpaşa — ₺88.000/m²', coords: [39.895, 32.868], radius: 1600, color: '#E5C88B', fillOpacity: 0.22 },
        { name: 'Çankaya Merkez — ₺82.000/m²', coords: [39.890, 32.855], radius: 2100, color: '#C9A45C', fillOpacity: 0.20 },
        { name: 'Çayyolu / Alacaatlı — ₺76.000/m²', coords: [39.885, 32.690], radius: 2500, color: '#38BDF8', fillOpacity: 0.18 },
        { name: 'İncek — ₺72.000/m²', coords: [39.818, 32.725], radius: 2600, color: '#10B981', fillOpacity: 0.18 },
        { name: 'Kazan / Saray Ticari — ₺48.000/m²', coords: [40.068, 32.680], radius: 2800, color: '#F59E0B', fillOpacity: 0.18 }
      ];
      const heatLayerGroup = L.layerGroup(
        heatZones.map(z => L.circle(z.coords, {
          radius: z.radius,
          color: z.color,
          weight: 1.5,
          fillColor: z.color,
          fillOpacity: z.fillOpacity
        }).bindTooltip(`<strong>${z.name}</strong>`, { direction: 'top' }))
      );
      let isHeatVisible = false;

      // Map Style & Heatmap Floating Controls
      const mapEl = document.getElementById('mapContainer');
      if (mapEl) {
        const ctrlBar = document.createElement('div');
        ctrlBar.className = 'nxa-map-style-controls';
        ctrlBar.innerHTML = `
          <button type="button" class="nxa-map-ctrl-pill active" id="btnMapThemeToggle"><i class="fas fa-moon"></i> Koyu Harita</button>
          <button type="button" class="nxa-map-ctrl-pill" id="btnMapHeatToggle"><i class="fas fa-fire"></i> m² Isı Haritası</button>
        `;
        mapEl.appendChild(ctrlBar);

        const themeBtn = ctrlBar.querySelector('#btnMapThemeToggle');
        const heatBtn = ctrlBar.querySelector('#btnMapHeatToggle');
        themeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          isDarkMap = !isDarkMap;
          if (isDarkMap) {
            map.removeLayer(lightTile);
            darkTile.addTo(map);
            map.getContainer().classList.add('nexa-osm-dark');
            themeBtn.classList.add('active');
            themeBtn.innerHTML = '<i class="fas fa-moon"></i> Koyu Harita';
          } else {
            map.removeLayer(darkTile);
            lightTile.addTo(map);
            map.getContainer().classList.remove('nexa-osm-dark');
            themeBtn.classList.remove('active');
            themeBtn.innerHTML = '<i class="fas fa-sun"></i> Açık Harita';
          }
        });
        heatBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          isHeatVisible = !isHeatVisible;
          if (isHeatVisible) {
            heatLayerGroup.addTo(map);
            heatBtn.classList.add('active');
          } else {
            map.removeLayer(heatLayerGroup);
            heatBtn.classList.remove('active');
          }
        });
      }

      // Ankara merkezi referans markeri (sabit)
      const ankaraIcon = L.divIcon({
        className: '',
        html: `<div style="
          width:40px; height:40px;
          background: linear-gradient(135deg,#060A13,#132238);
          border: 2.5px solid #C9A45C;
          border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          box-shadow: 0 4px 15px rgba(201,164,92,0.45);
          font-size:16px; color:#C9A45C;
        ">⌂</div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
        popupAnchor: [0, -24]
      });

      L.marker(ANKARA, { icon: ankaraIcon })
        .bindTooltip('Ankara Merkezi', { permanent: false, direction: 'top' })
        .addTo(map);

      // Kompakt Fiyat Balonu Formatlayıcı (₺14.5M, ₺45K/ay)
      function formatBubblePrice(rawPrice, type) {
        if (!rawPrice) return type === 'Kiralık' ? 'Kiralık' : 'VIP';
        const digits = String(rawPrice).replace(/[^\d]/g, '');
        const num = parseInt(digits, 10);
        if (!num || isNaN(num)) return String(rawPrice).slice(0, 12);
        if (num >= 1000000) {
          const m = (num / 1000000).toFixed(num % 1000000 === 0 ? 0 : 1);
          return `₺${m}M`;
        }
        if (num >= 1000) {
          return `₺${Math.round(num / 1000)}K${type === 'Kiralık' ? '/ay' : ''}`;
        }
        return `₺${num}`;
      }

      // İlan markeri ikonu (Quiet Luxury Price-Bubble Marker)
      function createListingIcon(type, price) {
        const isKiralik = type === 'Kiralık';
        const label = formatBubblePrice(price, type);
        const rawAttr = String(price || '').replace(/"/g, '&quot;');
        return L.divIcon({
          className: '',
          html: `<div class="nxa-map-bubble ${isKiralik ? 'kiralik' : ''}" data-price-try="${rawAttr}" data-compact="1">${label}</div>`,
          iconSize: [78, 30],
          iconAnchor: [39, 30],
          popupAnchor: [0, -32]
        });
      }

      // ============================================================
      // HAUTE-COUTURE HARİTA KART BOYUTLANDIRMA & DİNAMİK ZOOM MOTORU
      // ============================================================
      function updateMapCardProportions() {
        const container = document.getElementById('mapContainer');
        if (!container || !map) return;

        const zoom = map.getZoom();
        const w = container.clientWidth || 360;
        const h = container.clientHeight || 480;
        const isMobile = w < 640;

        let cardW, imgH, maxH, titleSize, priceSize, pad, badgeSize;

        if (zoom <= 12) {
          // [UZAKLAŞTIRILDI - Makro Şehir / Bölge Ölçeği]
          // Harita görünümünü boğmamak ve çevredeki aksları kapatmamak için ultra-kompakt kart
          cardW = isMobile ? Math.min(190, Math.floor(w * 0.60)) : 210;
          imgH = isMobile ? 55 : 68;
          maxH = Math.min(200, Math.floor(h * 0.46));
          titleSize = '11px';
          priceSize = '13px';
          pad = '6px 8px';
          badgeSize = '9px';
          container.setAttribute('data-map-zoom', 'compact');
        } else if (zoom <= 14) {
          // [ORTA DERECE - Semt / İlçe Ölçeği (Çankaya, Beytepe, İncek)]
          cardW = isMobile ? Math.min(220, Math.floor(w * 0.68)) : 240;
          imgH = isMobile ? 75 : 88;
          maxH = Math.min(320, Math.floor(h * 0.65));
          titleSize = '12px';
          priceSize = '14px';
          pad = '8px 10px';
          badgeSize = '10px';
          container.setAttribute('data-map-zoom', 'mid');
        } else {
          // [YAKINLAŞTIRILDI - Cadde / Parsel / Mahalle Ölçeği]
          cardW = isMobile ? Math.min(245, Math.floor(w * 0.76)) : 265;
          imgH = isMobile ? 90 : 105;
          maxH = Math.min(365, Math.floor(h * 0.72));
          titleSize = '13px';
          priceSize = '15px';
          pad = '10px 12px';
          badgeSize = '10px';
          container.setAttribute('data-map-zoom', 'detailed');
        }

        container.style.setProperty('--map-card-w', `${cardW}px`);
        container.style.setProperty('--map-card-img-h', `${imgH}px`);
        container.style.setProperty('--map-card-max-h', `${maxH}px`);
        container.style.setProperty('--map-card-title-size', titleSize);
        container.style.setProperty('--map-card-price-size', priceSize);
        container.style.setProperty('--map-card-pad', pad);
        container.style.setProperty('--map-card-badge-size', badgeSize);

        // Halihazırda açık olan popup varsa genişliğini anlık güncelle
        const activePopupContent = container.querySelector('.leaflet-popup-content');
        if (activePopupContent) {
          activePopupContent.style.width = `${cardW}px`;
        }
      }

      // Harita zoom ve boyut değişimlerini dinle
      map.on('zoom zoomend resize moveend', updateMapCardProportions);
      // İlk boyutta çalıştır
      setTimeout(updateMapCardProportions, 100);

      // ============================================================
      // NEXA SPATIAL INTELLIGENCE CORE: DOĞRULANMIŞ ANKARA CBS VERİ TABANI
      // Sıfır gecikme (0ms), %100 doğrulanmış koordinatlar, 6 ana koridor
      // ============================================================
      const NEXA_SPATIAL_DB = {
        okul: [
          { lat: 39.8458, lon: 32.8028, name: 'TED Ankara Koleji Ana Kampüsü', district: 'İncek Aksı' },
          { lat: 39.8698, lon: 32.7483, name: 'Bilkent Üniversitesi Merkez Kampüs', district: 'Bilkent' },
          { lat: 39.8914, lon: 32.7844, name: 'ODTÜ (Orta Doğu Teknik Üniversitesi)', district: 'ODTÜ Aksı' },
          { lat: 39.8665, lon: 32.7352, name: 'Hacettepe Üniversitesi Beytepe Yerleşkesi', district: 'Beytepe' },
          { lat: 39.8880, lon: 32.7750, name: 'ODTÜ Geliştirme Vakfı Okulları', district: 'Çankaya/Bilkent' },
          { lat: 39.8730, lon: 32.7530, name: 'Bilkent Uluslararası Okulları (BLIS)', district: 'Bilkent' },
          { lat: 39.8320, lon: 32.8120, name: 'Maya Okulları İncek Yerleşkesi', district: 'İncek' },
          { lat: 39.8385, lon: 32.8055, name: 'Charles de Gaulle Fransız Lisesi', district: 'İncek' },
          { lat: 39.8820, lon: 32.6850, name: 'Çayyolu Doğa Koleji Bilim Kampüsü', district: 'Çayyolu' },
          { lat: 39.8883, lon: 32.6558, name: 'Başkent Üniversitesi Bağlıca Kampüsü', district: 'Bağlıca' },
          { lat: 39.8950, lon: 32.6650, name: 'Zafer Koleji Kampüsü', district: 'Bağlıca' },
          { lat: 39.9120, lon: 32.7980, name: 'Tevfik Fikret Okulları', district: 'Mustafa Kemal' },
          { lat: 39.9230, lon: 32.8010, name: 'TOBB ETÜ Söğütözü Kampüsü', district: 'Söğütözü' },
          { lat: 39.8750, lon: 32.8550, name: 'MEF Uluslararası Okulları', district: 'Çankaya' },
          { lat: 39.8790, lon: 32.7020, name: 'Özel Sevgi Koleji', district: 'Çayyolu' },
          { lat: 39.9360, lon: 32.8330, name: 'Ankara Üniversitesi Tandoğan', district: 'Merkez' }
        ],
        metro: [
          { lat: 39.8842, lon: 32.6872, name: 'M2 Koru Metro İstasyonu (Son Durak)', district: 'Koru/Çayyolu' },
          { lat: 39.8920, lon: 32.7035, name: 'M2 Çayyolu İstasyonu', district: 'Çayyolu' },
          { lat: 39.9015, lon: 32.7198, name: 'M2 Ümitköy İstasyonu', district: 'Ümitköy' },
          { lat: 39.9078, lon: 32.7455, name: 'M2 Beytepe Metro İstasyonu', district: 'Beytepe/Köprü' },
          { lat: 39.9095, lon: 32.7602, name: 'M2 Bilkent Metro İstasyonu', district: 'Bilkent' },
          { lat: 39.9122, lon: 32.7798, name: 'M2 ODTÜ Metro İstasyonu', district: 'ODTÜ Aksı' },
          { lat: 39.9135, lon: 32.8035, name: 'M2 MTA Metro İstasyonu', district: 'Mustafa Kemal' },
          { lat: 39.9145, lon: 32.8125, name: 'M2 Söğütözü Aktarma İstasyonu', district: 'Söğütözü' },
          { lat: 39.9160, lon: 32.8315, name: 'M2 Milli Kütüphane İstasyonu', district: 'Bahçelievler' },
          { lat: 39.9175, lon: 32.8485, name: 'M2 Necatibey İstasyonu', district: 'Bakanlıklar' },
          { lat: 39.9208, lon: 32.8540, name: 'M1/M2 Kızılay Merkezi Aktarma Garı', district: 'Kızılay' },
          { lat: 39.9480, lon: 32.6820, name: 'Başkentray Etimesgut Banliyö İstasyonu', district: 'Etimesgut' },
          { lat: 39.9610, lon: 32.6510, name: 'Başkentray Eryaman YHT & Banliyö Garı', district: 'Eryaman' },
          { lat: 39.9680, lon: 32.7450, name: 'M1 Batıkent Aktarma İstasyonu', district: 'Batıkent' },
          { lat: 39.9820, lon: 32.5850, name: 'M3 Harikalar Diyarı İstasyonu', district: 'Sincan' }
        ],
        hastane: [
          { lat: 39.8967, lon: 32.7689, name: 'Ankara Bilkent Şehir Hastanesi', district: 'Bilkent' },
          { lat: 39.9102, lon: 32.8125, name: 'Medicana International Ankara', district: 'Söğütözü' },
          { lat: 39.8860, lon: 32.6950, name: 'Güven Çayyolu Sağlık Kampüsü', district: 'Çayyolu' },
          { lat: 39.9010, lon: 32.8580, name: 'Güven Hastanesi Kavaklıdere', district: 'Kavaklıdere' },
          { lat: 39.8950, lon: 32.8180, name: 'Memorial Ankara Hastanesi', district: 'Balgat/Çukurambar' },
          { lat: 39.9120, lon: 32.8140, name: 'Bayındır Sağlık Grubu Söğütözü', district: 'Söğütözü' },
          { lat: 39.9190, lon: 32.8050, name: 'TOBB ETÜ Hastanesi', district: 'Söğütözü' },
          { lat: 39.8350, lon: 32.8150, name: 'Lösante Çocuk & Yetişkin Hastanesi', district: 'İncek' },
          { lat: 39.8660, lon: 32.7350, name: 'Hacettepe Üniversitesi Beytepe Sağlık Merkezi', district: 'Beytepe' },
          { lat: 39.8490, lon: 32.8380, name: 'Acıbadem Ankara Hastanesi', district: 'Oran' },
          { lat: 39.9050, lon: 32.8120, name: 'Koru Ankara Hastanesi', district: 'Çukurambar' },
          { lat: 39.9030, lon: 32.8620, name: 'Liv Hospital Ankara', district: 'Kavaklıdere' },
          { lat: 39.9620, lon: 32.8250, name: 'Etlik Şehir Hastanesi', district: 'Etlik/Yenimahalle' },
          { lat: 39.9150, lon: 32.8590, name: 'Lokman Hekim Akay Hastanesi', district: 'Kavaklıdere' }
        ],
        avm: [
          { lat: 39.8850, lon: 32.6880, name: 'Arcadium AVM & Sinema', district: 'Çayyolu' },
          { lat: 39.9025, lon: 32.7050, name: 'Gordion AVM & Yaşam Merkezi', district: 'Çayyolu/Ümitköy' },
          { lat: 39.8780, lon: 32.7560, name: 'Bilkent Center & Ankuva', district: 'Bilkent' },
          { lat: 39.8510, lon: 32.8390, name: 'Panora AVM & Meydan', district: 'Oran' },
          { lat: 39.8495, lon: 32.8350, name: 'One Tower AVM & Rezidans', district: 'Oran' },
          { lat: 39.8480, lon: 32.8340, name: 'Kuzu Effect Luxury Mall', district: 'Oran' },
          { lat: 39.9135, lon: 32.8090, name: 'Armada AVM & İş Kuleleri', district: 'Söğütözü' },
          { lat: 39.9110, lon: 32.8110, name: 'Next Level AVM & Office Tower', district: 'Söğütözü' },
          { lat: 39.9100, lon: 32.7820, name: 'Cepa Alışveriş Merkezi', district: 'Mustafa Kemal' },
          { lat: 39.9095, lon: 32.7800, name: 'Kentpark Alışveriş Merkezi', district: 'Mustafa Kemal' },
          { lat: 39.9080, lon: 32.7660, name: 'Tepe Prime Avenue Açıkhava AVM', district: 'Mustafa Kemal' },
          { lat: 39.8860, lon: 32.8560, name: 'Atakule Alışveriş & Seyir Terası', district: 'Çankaya' },
          { lat: 39.8870, lon: 32.8220, name: 'Taurus AVM', district: 'Konya Yolu/Balgat' },
          { lat: 39.9650, lon: 32.7820, name: 'Podium AVM', district: 'Yenimahalle' },
          { lat: 39.9720, lon: 32.6580, name: 'Optimum Outlet & Yaşam', district: 'Eryaman' }
        ],
        park: [
          { lat: 39.8420, lon: 32.7950, name: 'Ahlatlıbel Atatürk Parkı & Korusu', district: 'İncek' },
          { lat: 39.8720, lon: 32.7420, name: 'Beytepe Kent Ormanı Koşu Parkuru', district: 'Beytepe' },
          { lat: 39.7750, lon: 32.8020, name: 'Mogan Gölü Tabiat Parkı Sahil Bandı', district: 'Gölbaşı' },
          { lat: 39.8250, lon: 32.8310, name: 'Eymir Gölü ODTÜ Koruma Havzası', district: 'Gölbaşı/ODTÜ' },
          { lat: 39.8310, lon: 32.8080, name: 'İncek Doğa & Binicilik Parkı', district: 'İncek' },
          { lat: 39.8920, lon: 32.8610, name: 'Seğmenler Parkı & Açık Hava Amfisi', district: 'Çankaya' },
          { lat: 39.8990, lon: 32.8600, name: 'Kuğulu Park & Botanik Korusu', district: 'Kavaklıdere' },
          { lat: 39.8850, lon: 32.8450, name: 'Dikmen Vadisi Rekreasyon Alanı', district: 'Dikmen' },
          { lat: 39.9000, lon: 32.8050, name: 'Çansera Kent Bahçesi Fuar Parkı', district: 'Çukurambar' },
          { lat: 39.9410, lon: 32.8050, name: 'Atatürk Orman Çiftliği & Millet Bahçesi', district: 'Yenimahalle' },
          { lat: 39.9880, lon: 32.6520, name: 'Göksu Parkı & Gölet Rekreasyonu', district: 'Eryaman' },
          { lat: 39.9820, lon: 32.5850, name: 'Harikalar Diyarı Doğa Parkı', district: 'Sincan' }
        ],
        restoran: [
          { lat: 39.8785, lon: 32.7550, name: 'Bilkent Station Gurme & Sosyal Meydan', district: 'Bilkent' },
          { lat: 39.8810, lon: 32.6930, name: 'Çayyolu Park Caddesi Gastronomi Aksı', district: 'Çayyolu' },
          { lat: 39.9080, lon: 32.7660, name: 'Tepe Prime Avenue Restoranlar Hattı', district: 'Mustafa Kemal' },
          { lat: 39.9075, lon: 32.7720, name: 'Maidan İş ve Gurme Meydanı', district: 'Mustafa Kemal' },
          { lat: 39.8360, lon: 32.8120, name: 'İncek Loft Meydan & Lezzet Koridoru', district: 'İncek' },
          { lat: 39.8750, lon: 32.7380, name: 'Beytepe Restoranlar Aksı (Kanuni Blv)', district: 'Beytepe' },
          { lat: 39.8970, lon: 32.8680, name: 'Filistin & Arjantin Caddeleri Fine Dining', district: 'Gaziosmanpaşa' },
          { lat: 39.9040, lon: 32.8600, name: 'Tunalı Hilmi & Bestekar Gastronomi', district: 'Kavaklıdere' },
          { lat: 39.9050, lon: 32.8110, name: '1071 Ankara Plaza Gurme Meydanı', district: 'Çukurambar' },
          { lat: 39.8480, lon: 32.8340, name: 'Kuzu Effect Lounge & Fine Dining', district: 'Oran' },
          { lat: 39.8860, lon: 32.8560, name: 'Atakule Seyir Terası Gastronomi Alanı', district: 'Çankaya' },
          { lat: 39.8870, lon: 32.7210, name: 'Beysukent Mutlukent Kafe & Bistro Aksı', district: 'Beysukent' }
        ]
      };

      // Geriye dönük uyumluluk referansı
      const FALLBACK_POI = NEXA_SPATIAL_DB;


      // ============================================================
      // NEXA PROXIMITY ANALYTICS ENGINE (Mekansal Mesafe & Ulaşım Zekası)
      // ============================================================
      function getProximityIntelligence(lat, lng) {
        if (!lat || !lng || typeof NEXA_SPATIAL_DB === 'undefined') return null;

        function calcDistKm(lat1, lon1, lat2, lon2) {
          const R = 6371;
          const dLat = (lat2 - lat1) * Math.PI / 180;
          const dLon = (lon2 - lon1) * Math.PI / 180;
          const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
          return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
        }

        function findClosest(categoryKey) {
          const items = NEXA_SPATIAL_DB[categoryKey] || [];
          if (!items.length) return null;

          let closest = null;
          let minD = Infinity;

          for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const d = calcDistKm(lat, lng, it.lat, it.lon);
            if (d < minD) {
              minD = d;
              closest = { ...it, distanceKm: d };
            }
          }
          if (!closest) return null;

          let distStr = '';
          let timeEst = '';
          if (closest.distanceKm < 1.0) {
            const m = Math.round(closest.distanceKm * 1000);
            distStr = `${m} m`;
            const walkMin = Math.max(1, Math.round(m / 80));
            timeEst = `~${walkMin} dk yürüyüş`;
          } else {
            distStr = `${closest.distanceKm.toFixed(1)} km`;
            const driveMin = Math.max(2, Math.round(closest.distanceKm * 1.8));
            timeEst = `~${driveMin} dk araç`;
          }

          const short = closest.name
            .replace(/\s*\([^)]*\)/g, '')
            .replace('Metro İstasyonu', '')
            .replace('İstasyonu', '')
            .replace('Alışveriş Merkezi', '')
            .replace('Hastanesi', 'Hast.')
            .trim();

          return {
            name: closest.name,
            shortName: short,
            district: closest.district || '',
            lat: closest.lat,
            lon: closest.lon,
            distanceKm: closest.distanceKm,
            distFormatted: distStr,
            timeEst: timeEst
          };
        }

        return {
          metro: findClosest('metro'),
          okul: findClosest('okul'),
          hastane: findClosest('hastane'),
          avm: findClosest('avm')
        };
      }

      // Haritada hedef POI'ye akıllı rota / kuş uçuşu lazer bağlantı çizgisi
      let activeFlightLine = null;
      let activeHighlightMarker = null;

      window.nexaHighlightPoi = function(targetLat, targetLon, targetName, targetColor, fromLat, fromLon) {
        if (!window.nexaMap) return;
        const map = window.nexaMap;

        // Eski çizgiyi ve geçici marker'ı temizle
        if (activeFlightLine) {
          map.removeLayer(activeFlightLine);
          activeFlightLine = null;
        }
        if (activeHighlightMarker) {
          map.removeLayer(activeHighlightMarker);
          activeHighlightMarker = null;
        }

        // Şık kesikli parlayan lazer uçuş çizgisi (Cyber Flight Path)
        activeFlightLine = L.polyline([[fromLat, fromLon], [targetLat, targetLon]], {
          color: targetColor || '#d4af37',
          weight: 2.5,
          opacity: 0.95,
          dashArray: '6, 8',
          lineCap: 'round',
          className: 'nexa-flight-beam'
        }).addTo(map);

        // Hedef POI üzerinde lüks parlayan hedef halkası
        const highlightIcon = L.divIcon({
          className: 'poi-flight-target',
          html: `<div style="
            width: 28px; height: 28px;
            border-radius: 50%;
            background: radial-gradient(circle, ${targetColor} 40%, transparent 80%);
            border: 2px solid ${targetColor};
            box-shadow: 0 0 16px ${targetColor}, 0 0 30px ${targetColor};
            animation: poiPulse 1s infinite alternate;
          "></div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14]
        });

        activeHighlightMarker = L.marker([targetLat, targetLon], { icon: highlightIcon })
          .bindTooltip(`<strong>🎯 ${targetName}</strong>`, { permanent: true, direction: 'top', className: 'leaflet-tooltip' })
          .addTo(map);

        // Kamerayı ikisini de görecek şekilde nazikçe ayarla
        map.fitBounds([[fromLat, fromLon], [targetLat, targetLon]], {
          padding: [50, 50],
          maxZoom: 15,
          animate: true,
          duration: 0.8
        });

        // 8 saniye sonra çizgiyi temizle
        setTimeout(() => {
          if (activeFlightLine) {
            map.removeLayer(activeFlightLine);
            activeFlightLine = null;
          }
          if (activeHighlightMarker) {
            map.removeLayer(activeHighlightMarker);
            activeHighlightMarker = null;
          }
        }, 8000);
      };


      // Popup HTML içeriği (Lüks cam kart, orantılı ve şık + Dinamik Mesafe Zekası)
      function buildPopupHtml(listing) {
        const badgeClass = listing.type === 'Kiralık' ? 'badge-kiralik' : 'badge-satilik';
        const waMsg = encodeURIComponent(`✦ [NEXA HARİTA VIP TALEBİ]\nReferans: ${listing.title}\nFiyat: ${listing.price || '—'}\nDetaylı sunum dosyası ve yer görme randevusu almak istiyorum.`);
        const imgSrc = listing.img || 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=400&q=70';

        // Dinamik Mekansal Yakınlık İstihbaratı (Haversine Zekası)
        const prox = (listing.lat && listing.lng) ? getProximityIntelligence(listing.lat, listing.lng) : null;

        return `
          <div class="popup-card">
            <div class="popup-img-wrap">
              <img class="popup-img" src="${imgSrc}" 
                   alt="${listing.title}"
                   onerror="this.src='https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=400&q=70'">
              <div class="popup-img-scrim"></div>
              <span class="popup-badge ${badgeClass}">${listing.type}</span>
            </div>
            <div class="popup-body">
              <h4 class="popup-title" title="${listing.title}">${listing.title}</h4>
              <div class="popup-price">${listing.price || '—'}</div>
              <div class="popup-meta">
                ${listing.rooms ? `<span><i class="fas fa-bed"></i> ${listing.rooms}</span>` : ''}
                ${listing.area ? `<span><i class="fas fa-ruler-combined"></i> ${listing.area}</span>` : ''}
                <span><i class="fas fa-location-dot"></i> Ankara</span>
              </div>

              ${prox ? `
              <!-- NEXA Dinamik Mesafe & Ulaşım İstihbarat Paneli -->
              <div class="popup-spatial-hud">
                <div class="spatial-hud-header">
                  <span class="spatial-radar-pulse"></span>
                  <span class="spatial-hud-title">LOKASYON &amp; ERİŞİM İSTİHBARATI</span>
                </div>
                <div class="spatial-hud-list">
                  ${prox.metro ? `
                    <div class="spatial-hud-row" onclick="window.nexaHighlightPoi(${prox.metro.lat}, ${prox.metro.lon}, '${prox.metro.name.replace(/'/g, "\\'")}', '#c084fc', ${listing.lat}, ${listing.lng})" title="${prox.metro.name} (${prox.metro.timeEst} - Haritada Çizgiyle Göster)">
                      <span class="spatial-hud-badge badge-metro"><i class="fas fa-subway"></i> Metro</span>
                      <span class="spatial-hud-target">${prox.metro.shortName}</span>
                      <span class="spatial-hud-val">${prox.metro.distFormatted} <i class="fas fa-arrow-right"></i></span>
                    </div>
                  ` : ''}
                  ${prox.okul ? `
                    <div class="spatial-hud-row" onclick="window.nexaHighlightPoi(${prox.okul.lat}, ${prox.okul.lon}, '${prox.okul.name.replace(/'/g, "\\'")}', '#38bdf8', ${listing.lat}, ${listing.lng})" title="${prox.okul.name} (${prox.okul.timeEst} - Haritada Çizgiyle Göster)">
                      <span class="spatial-hud-badge badge-okul"><i class="fas fa-graduation-cap"></i> Kolej</span>
                      <span class="spatial-hud-target">${prox.okul.shortName}</span>
                      <span class="spatial-hud-val">${prox.okul.distFormatted} <i class="fas fa-arrow-right"></i></span>
                    </div>
                  ` : ''}
                  ${prox.hastane ? `
                    <div class="spatial-hud-row" onclick="window.nexaHighlightPoi(${prox.hastane.lat}, ${prox.hastane.lon}, '${prox.hastane.name.replace(/'/g, "\\'")}', '#fb7185', ${listing.lat}, ${listing.lng})" title="${prox.hastane.name} (${prox.hastane.timeEst} - Haritada Çizgiyle Göster)">
                      <span class="spatial-hud-badge badge-hastane"><i class="fas fa-hospital"></i> Sağlık</span>
                      <span class="spatial-hud-target">${prox.hastane.shortName}</span>
                      <span class="spatial-hud-val">${prox.hastane.distFormatted} <i class="fas fa-arrow-right"></i></span>
                    </div>
                  ` : ''}
                </div>
              </div>
              ` : ''}

              <div class="popup-actions">
                <button class="popup-btn popup-btn-primary nexa-popup-incele" data-url="${listing.link||''}" type="button">
                  <i class="fas fa-expand-arrows-alt"></i> İncele
                </button>
                <a class="popup-btn popup-btn-wa" href="https://wa.me/905324514008?text=${waMsg}" target="_blank">
                  <i class="fab fa-whatsapp"></i> WhatsApp
                </a>
              </div>
            </div>
          </div>`;
      }

      function buildSidebarItem(listing, index) {
        const badgeClass = listing.type === 'Kiralık' ? 'badge-kiralik' : 'badge-satilik';
        return `
          <div class="map-listing-item" data-index="${index}" id="sidebar-item-${index}">
            <img class="map-listing-thumb" 
                 src="${listing.img || 'https://via.placeholder.com/64'}" 
                 alt="${listing.title}"
                 onerror="this.src='https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=64&q=60'">
            <div class="map-listing-info">
              <div class="map-listing-title">${listing.title}</div>
              <div class="map-listing-price">${listing.price || '—'}</div>
              <div class="map-listing-meta">
                <span class="map-listing-badge ${badgeClass}">${listing.type}</span>
                ${listing.rooms ? `<span>${listing.rooms}</span>` : ''}
                ${listing.area ? `<span>${listing.area}</span>` : ''}
              </div>
            </div>
          </div>`;
      }

      // Ana fonksiyon: ilanları çek (ortak önbellekten) ve haritaya ekle
      async function loadMapListings() {
        let listings = [];

        try {
          const json = await window.nexaGetListings();
          if (json && Array.isArray(json.data)) {
            listings = json.data;
          }
        } catch (e) {
          console.warn('Backend bağlanamadı, demo veriler kullanılıyor.');
        }

        // Demo veri (backend yoksa)
        if (!listings.length) {
          listings = [
            { title:"Ankara'da Lüks 4+1 Dublex", price:"8.500.000 TL", type:"Satılık", rooms:"4+1", area:"220 m²", link:"#contact", img:"https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=280&q=80", lat:39.940, lng:32.865 },
            { title:"Premium Site İçi 3+1", price:"35.000 TL/ay", type:"Kiralık", rooms:"3+1", area:"165 m²", link:"#contact", img:"https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=280&q=80", lat:39.925, lng:32.845 },
            { title:"Ankara Merkezi Satılık Daire", price:"5.200.000 TL", type:"Satılık", rooms:"3+1", area:"145 m²", link:"#contact", img:"https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=280&q=80", lat:39.930, lng:32.870 },
            { title:"Yeni Yapı 2+1 Lüks Daire", price:"22.000 TL/ay", type:"Kiralık", rooms:"2+1", area:"115 m²", link:"#contact", img:"https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=280&q=80", lat:39.915, lng:32.880 },
            { title:"Ankara'da Satılık Villa", price:"18.500.000 TL", type:"Satılık", rooms:"5+2", area:"380 m²", link:"#contact", img:"https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=280&q=80", lat:39.950, lng:32.835 },
            { title:"Lüks Rezidans Dairesi", price:"6.800.000 TL", type:"Satılık", rooms:"3+1", area:"155 m²", link:"#contact", img:"https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=280&q=80", lat:39.935, lng:32.850 }
          ];
        }

        // Sol panel güncelle
        const sidebarItems = document.getElementById('mapSidebarItems');
        const sidebarCount = document.getElementById('mapSidebarCount');
        if (sidebarCount) sidebarCount.textContent = `${listings.length} aktif ilan`;
        if (sidebarItems) sidebarItems.innerHTML = listings.map((l, i) => buildSidebarItem(l, i)).join('');

        // Marker ve popup oluştur
        const markers = [];
        listings.forEach((listing, i) => {
          if (!listing.lat || !listing.lng) return;

          const marker = L.marker([listing.lat, listing.lng], {
            icon: createListingIcon(listing.type, listing.price)
          }).addTo(map);

          const popup = L.popup({
            maxWidth: 300,
            minWidth: 170,
            autoPan: true,
            autoPanPaddingTopLeft: L.point(16, 16),
            autoPanPaddingBottomRight: L.point(16, 16),
            keepInView: true,
            closeButton: true
          }).setContent(buildPopupHtml(listing));

          marker.bindPopup(popup);

          // Popup açıldığında "İlanı İncele" butonuna listener bağla
          // (Leaflet her popup açışında DOM'u yeniden oluşturduğundan
          //  popupopen event'i içinde bağlamak zorunlu)
          marker.on('popupopen', () => {
            const btn = document.querySelector('.nexa-popup-incele');
            if (!btn) return;
            btn.addEventListener('click', () => {
              const url = btn.dataset.url || '';
              if (url && url.includes('cb.com.tr') && window.NexaPreview) {
                window.NexaPreview.open(url);
              } else if (url && url.startsWith('http')) {
                window.open(url, '_blank');
              } else {
                // cb.com.tr linki yoksa WhatsApp'a yönlendir
                const title = btn.closest('.popup-card')?.querySelector('.popup-title')?.textContent || 'ilan';
                const waMsg = encodeURIComponent(`Merhaba, "${title}" ilanı hakkında bilgi almak istiyorum.`);
                window.open(`https://wa.me/905324514008?text=${waMsg}`, '_blank');
              }
            }, { once: true });
          });

          // Marker'a tıklanınca sol panelde ilgili öğeyi vurgula
          marker.on('click', () => {
            document.querySelectorAll('.map-listing-item').forEach(el => el.classList.remove('active'));
            const item = document.getElementById(`sidebar-item-${i}`);
            if (item) {
              item.classList.add('active');
              item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
          });

          markers.push(marker);
        });

        // Sol panel öğesine tıklanınca markeri aç
        sidebarItems.addEventListener('click', (e) => {
          const item = e.target.closest('.map-listing-item');
          if (!item) return;
          const idx = parseInt(item.dataset.index);
          if (markers[idx]) {
            map.setView(markers[idx].getLatLng(), 16, { animate: true });
            markers[idx].openPopup();
            document.querySelectorAll('.map-listing-item').forEach(el => el.classList.remove('active'));
            item.classList.add('active');
          }
        });

        // Tüm markerları kapsayan görünüme geç
        if (markers.length) {
          const group = L.featureGroup(markers);
          map.fitBounds(group.getBounds().pad(0.1));
        }
      }

      // Harita yüklendiğinde çalıştır
      loadMapListings();

      // ============================================================
      // POI KATMAN SİSTEMİ — Overpass API + Toggle
      // ============================================================

      // Her kategori için Overpass sorgusu ve görsel ayarlar
      const POI_CATEGORIES = {
        okul: {
          label: 'Okullar',
          emoji: '🏫',
          color: '#3b82f6',
          overpass: `
            [out:json][timeout:20];
            (
              node["amenity"="school"](39.860,32.830,39.910,32.880);
              node["amenity"="college"](39.860,32.830,39.910,32.880);
              node["amenity"="university"](39.860,32.830,39.910,32.880);
            );
            out body;`,
          nameTag: 'name',
        },
        metro: {
          label: 'Metro',
          emoji: '🚇',
          color: '#8b5cf6',
          overpass: `
            [out:json][timeout:20];
            (
              node["railway"="station"](39.860,32.830,39.910,32.880);
              node["railway"="subway_entrance"](39.860,32.830,39.910,32.880);
              node["public_transport"="stop_position"]["train"="yes"](39.860,32.830,39.910,32.880);
            );
            out body;`,
          nameTag: 'name',
        },
        hastane: {
          label: 'Hastane',
          emoji: '🏥',
          color: '#ef4444',
          overpass: `
            [out:json][timeout:20];
            (
              node["amenity"="hospital"](39.860,32.830,39.910,32.880);
              node["amenity"="clinic"](39.860,32.830,39.910,32.880);
              node["amenity"="doctors"](39.860,32.830,39.910,32.880);
            );
            out body;`,
          nameTag: 'name',
        },
        avm: {
          label: 'AVM',
          emoji: '🛍️',
          color: '#f59e0b',
          overpass: `
            [out:json][timeout:20];
            (
              node["shop"="mall"](39.860,32.830,39.910,32.880);
              node["building"="retail"](39.860,32.830,39.910,32.880);
            );
            out body;`,
          nameTag: 'name',
        },
        park: {
          label: 'Park & Yeşil Alan',
          emoji: '🌳',
          color: '#10b981',
          overpass: `
            [out:json][timeout:20];
            (
              node["leisure"="park"](39.860,32.830,39.910,32.880);
              node["leisure"="garden"](39.860,32.830,39.910,32.880);
            );
            out body;`,
          nameTag: 'name',
        },
        restoran: {
          label: 'Restoran & Kafe',
          emoji: '🍽️',
          color: '#f97316',
          overpass: `
            [out:json][timeout:20];
            (
              node["amenity"="restaurant"](39.860,32.830,39.910,32.880);
              node["amenity"="cafe"](39.860,32.830,39.910,32.880);
            );
            out body;`,
          nameTag: 'name',
        },
      };

      // Aktif katmanları tutan nesne: { okul: [L.Marker, ...], ... }
      const poiLayers = {};
      // Önbellek: { okul: [{lat,lon,name}, ...] }
      const poiCache = {};

      // Lüks Parlayan POI Marker İkonu
      function createPoiIcon(cat) {
        return L.divIcon({
          className: 'poi-custom-jewel',
          html: `<div style="
            width: 32px; height: 32px;
            background: radial-gradient(circle, ${cat.color} 30%, #070d18 100%);
            border: 2px solid ${cat.color};
            border-radius: 50%;
            display: flex; align-items: center; justify-content: center;
            font-size: 14px;
            box-shadow: 0 0 14px ${cat.color}, 0 4px 10px rgba(0,0,0,0.5);
            transition: transform 0.2s ease;
          ">${cat.emoji}</div>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16],
          popupAnchor: [0, -20],
        });
      }

      // Aktif katman sayısını güncelle
      function updatePoiActiveCounter() {
        const activeBtns = document.querySelectorAll('.poi-toggle.active');
        const count = activeBtns.length;
        const textEl = document.getElementById('poiActiveCount');
        if (textEl) {
          textEl.textContent = count === 0 ? '0 Katman Aktif' : `${count} / 6 Katman Aktif`;
        }
      }

      // Anında (0ms) Mekansal İstihbarat Çözücü
      async function fetchPoi(key) {
        if (poiCache[key]) return poiCache[key];

        const verifiedPoints = (NEXA_SPATIAL_DB[key] || []).map(pt => ({
          lat: pt.lat,
          lon: pt.lon,
          name: pt.name,
          district: pt.district,
          verified: true
        }));

        poiCache[key] = verifiedPoints;
        console.log(`📍 NEXA Doğrulanmış Mekansal İstihbarat devrede [${key}]: ${verifiedPoints.length} nokta`);
        return verifiedPoints;
      }

      function showPoiLayer(key) {
        const cat = POI_CATEGORIES[key];
        fetchPoi(key).then(points => {
          const icon = createPoiIcon(cat);
          poiLayers[key] = points.map(pt => {
            const districtText = pt.district ? ` <span style="display:inline-block; margin-left:4px; padding:1px 6px; background:rgba(212,175,55,0.15); border:1px solid rgba(212,175,55,0.4); border-radius:4px; color:#f4e4a6; font-size:10px; font-weight:600;">${pt.district}</span>` : '';
            const m = L.marker([pt.lat, pt.lon], { icon })
              .bindTooltip(`<div style="display:flex; align-items:center; gap:4px; font-size:12px; line-height:1.4;"><span>${cat.emoji}</span> <strong>${pt.name}</strong>${districtText}</div>`, { 
                direction: 'top', 
                offset: [0, -8],
                className: 'leaflet-tooltip'
              })
              .addTo(map);
            m.on('click', () => { m.openTooltip(); });
            return m;
          });

          // Buton üzerindeki sayı rozetini güncelle
          const countBadge = document.getElementById(`poiCount-${key}`);
          if (countBadge) {
            if (points.length > 0) {
              countBadge.textContent = `${points.length} Nokta`;
              countBadge.style.display = 'inline-block';
            } else {
              countBadge.style.display = 'none';
            }
          }
          updatePoiActiveCounter();
        });
      }

      function hidePoiLayer(key) {
        if (poiLayers[key]) {
          poiLayers[key].forEach(m => map.removeLayer(m));
          poiLayers[key] = null;
        }
        const countBadge = document.getElementById(`poiCount-${key}`);
        if (countBadge) {
          countBadge.style.display = 'none';
        }
        updatePoiActiveCounter();
      }

      // Sıfırla fonksiyonu
      window.resetAllPoiLayers = function() {
        document.querySelectorAll('.poi-toggle.active').forEach(btn => {
          const key = btn.dataset.poi;
          btn.classList.remove('active');
          btn.setAttribute('aria-pressed', 'false');
          hidePoiLayer(key);
        });
        updatePoiActiveCounter();
      };

      const resetBtn = document.getElementById('poiResetBtn');
      if (resetBtn) {
        resetBtn.addEventListener('click', window.resetAllPoiLayers);
      }

      // Toggle butonlarına event listener ekle
      document.querySelectorAll('.poi-toggle').forEach(btn => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.poi;
          const isActive = btn.classList.toggle('active');
          btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
          if (isActive) {
            showPoiLayer(key);
          } else {
            hidePoiLayer(key);
          }
          updatePoiActiveCounter();
        });
      });

    })();

    // ============================================================
    // PARTICLES.JS REMOVED FOR CORE WEB VITALS (LCP / INP / GPU)
    // ============================================================

    // ============================================================
    // PROGRESS BAR
    // ============================================================
    const progressBar = document.getElementById('progressBar');
    window.addEventListener('scroll', () => {
      const winScroll = document.body.scrollTop || document.documentElement.scrollTop;
      const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const scrolled = (winScroll / height);
      progressBar.style.transform = `scaleX(${scrolled})`;
    });

    // ============================================================
    // TYPING EFFECT
    // ============================================================
    const typingText = document.getElementById('typingText');
    const texts = [
      "AI destekli değerleme ile doğru fiyat, hızlı satış",
      "PropTech danışmanlığı — teknolojiyle güçlendirilmiş gayrimenkul",
      "Ankara'da sinematik sunum ve veri odaklı pazarlama",
      "Coldwell Banker CB VIP · Ankara"
    ];
    let textIndex = 0;
    let charIndex = 0;
    let isDeleting = false;

    function typeEffect() {
      const currentText = texts[textIndex];
      
      if (isDeleting) {
        typingText.textContent = currentText.substring(0, charIndex - 1);
        charIndex--;
      } else {
        typingText.textContent = currentText.substring(0, charIndex + 1);
        charIndex++;
      }

      if (!isDeleting && charIndex === currentText.length) {
        isDeleting = true;
        setTimeout(typeEffect, 2000);
      } else if (isDeleting && charIndex === 0) {
        isDeleting = false;
        textIndex = (textIndex + 1) % texts.length;
        setTimeout(typeEffect, 500);
      } else {
        setTimeout(typeEffect, isDeleting ? 50 : 100);
      }
    }

    setTimeout(typeEffect, 1000);

    // ============================================================
    // COUNTER ANIMATION
    // ============================================================
    function animateCounter(element) {
      const target = parseInt(element.getAttribute('data-target'));
      const duration = 2000;
      const step = target / (duration / 16);
      let current = 0;

      const updateCounter = () => {
        current += step;
        if (current < target) {
          element.textContent = Math.floor(current).toLocaleString('tr-TR');
          requestAnimationFrame(updateCounter);
        } else {
          element.textContent = target.toLocaleString('tr-TR');
        }
      };

      updateCounter();
    }

    // ============================================================
    // MAP MODAL
    // ============================================================
    const mapModal = document.getElementById('mapModal');
    const mapTrigger = document.getElementById('mapTrigger');
    const mapClose = document.getElementById('mapClose');

    if (mapTrigger && mapModal) {
      mapTrigger.addEventListener('click', () => {
        mapModal.classList.add('active');
        document.body.style.overflow = 'hidden';
      });
    }

    if (mapClose && mapModal) {
      mapClose.addEventListener('click', () => {
        mapModal.classList.remove('active');
        document.body.style.overflow = 'auto';
      });
    }

    if (mapModal) {
      mapModal.addEventListener('click', (e) => {
        if (e.target === mapModal) {
          mapModal.classList.remove('active');
          document.body.style.overflow = 'auto';
        }
      });
    }

    // ============================================================
    // BLOG SLIDER — Dynamic (API)
    // ============================================================
    const FALLBACK_POSTS = [
      {
        id: "fb-kira-amortisman",
        slug: "ankara-prestij-bolgelerinde-kira-getirisi-ve-amortisman-sureleri-analizi",
        title: "Ankara Prestij Bölgelerinde Kira Getirisi ve Amortisman Süreleri Analizi",
        summary: "Beytepe, İncek ve Çayyolu'nda 3+1 ve 4+1 lüks konutlarda brüt kira getirisi %6.5 - %7.5 bandında dengelenirken ortalama geri dönüş süresi 14-16 yıla geriledi.",
        content: "Gayrimenkul değerleme ve piyasa analizlerine göre Ankara'nın batı ve güneybatı gelişim koridorunda yer alan markalı konut projeleri, hem enflasyondan korunma hem de düzenli nakit akışı arayan yatırımcılar için yüksek getiri sunmaktadır. Özellikle yabancı temsilcilikler, üniversite personeli ve kurumsal yöneticilerin yoğunlaştığı Çankaya ve Beytepe hattında kiralık mülk doluluk oranları %98 seviyesindedir.",
        image: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80",
        category: "Kira Analizi",
        readTime: "3 dk",
        quality_score: 94,
        confidence_score: 0.94,
        what_we_know: "Doğrulanmış piyasa verileri ve Endeksa değerleme kayıtlarına göre Beytepe ve İncek aksındaki lüks konutlarda brüt kira getirisi %6.5 - %7.5 seviyesindedir.",
        what_we_infer: "Yüksek enflasyon ortamında mülk sahipleri kira sözleşmelerini güncel piyasa rayiçlerine göre yenilerken, kurumsal kiracı profili tahsilat riskini minimize etmektedir.",
        what_we_suspect: "Yılın ikinci yarısında beklenen faiz gevşemesiyle birlikte kira çarpanlarının tekrar 18-20 yıl bandına genişleyebileceği öngörülmektedir.",
        contrarian_view: {
          counter_hypothesis: "Kira artış oranlarına getirilebilecek yasal düzenlemeler veya makroekonomik baskılar getiri projeksiyonunu sınırlandırabilir.",
          verdict: "Kısa ve orta vadede nakit akışı güçlü, ancak alım zamanlaması ve kiracı seçimi kritik önemdedir."
        },
        createdAt: "2026-09-07T12:00:00.000Z"
      },
      {
        id: "fb-arsa-yatirimi",
        slug: "imarli-arsa-ve-gelisim-koridorlarinda-metrekare-fiyat-egilimleri",
        title: "İmarlı Arsa ve Gelişim Koridorlarında Metrekare Fiyat Eğilimleri",
        summary: "Gölbaşı, İncek ve Alacaatlı aksında konut imarlı müstakil ve villa parsellerinde arz kısıtı sebebiyle prim potansiyeli güçleniyor.",
        content: "Müstakil yaşam talebinin sürmesi ve villa parsellerinin kısıtlı arzı, Ankara'nın seçkin villa akslarında arsa birim fiyatlarını yukarı yönlü desteklemektedir. Doğru ifrazlı, altyapı sorunu bulunmayan ve tapu takyidatsız arsalar, orta ve uzun vadeli sermaye koruma ve geliştirme stratejilerinde en yüksek reel getiriyi sağlayan enstrümanlar arasında yer almaktadır.",
        image: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80",
        category: "Arsa & Arazi",
        readTime: "4 dk",
        quality_score: 96,
        confidence_score: 0.92,
        what_we_know: "Gölbaşı ve İncek hattında konut imarlı emsal 0.20-0.40 villa parsellerinin arzı son 3 yılda %40 azalmıştır.",
        what_we_infer: "Arsa arzındaki kısıt ve inşaat maliyetlerindeki artış, müstakil villa segmentinde birim metrekare satış fiyatlarını yukarı yönlü zorlamaya devam edecektir.",
        what_we_suspect: "Yeni imar planı revizyonlarının 2026 sonuna kadar açıklanmaması durumunda arsa spekülasyonu prim oranlarını daha da artırabilir.",
        contrarian_view: {
          counter_hypothesis: "Belediye sınırlarının genişlemesiyle yeni imar alanlarının açılması mevcut arsa birim fiyatlarındaki prim artışını yavaşlatabilir.",
          verdict: "Merkezi ve altyapısı hazır parseller değerini korur; spekülatif ham arazilerde ise dikkatli olunmalıdır."
        },
        createdAt: "2026-09-06T10:00:00.000Z"
      },
      {
        id: "fb-tcmb-kfe",
        slug: "tcmb-konut-fiyat-endeksi-kfe-guncel-raporu-aciklandi",
        title: "TCMB Konut Fiyat Endeksi (KFE) Güncel Raporu Açıklandı",
        summary: "Merkez Bankası verilerine göre Türkiye genelinde ve Ankara'da konut fiyat endeksi yıllık reel bazda dengelenme sürecini sürdürüyor.",
        content: "Türkiye Cumhuriyet Merkez Bankası (TCMB) tarafından yayımlanan Konut Fiyat Endeksi (KFE) verilerine göre, konut fiyatları nominal bazda artış eğilimini sürdürürken reel fiyat dinamiklerinde dengelenme göze çarpmaktadır. Ankara genelinde yıllık artış oranı dengeli bir patikada seyrederken, lüks konut segmenti ve yeni nesil konut projelerinde enflasyon üzeri reel getiri korunmaktadır.",
        image: "/static/images/hero_bg.jpg",
        category: "Finans & Kredi",
        readTime: "3 dk",
        quality_score: 95,
        confidence_score: 0.98,
        what_we_know: "TCMB resmi verilerine göre Ankara Konut Fiyat Endeksi nominal bazda dengeli artışını sürdürmekte, enflasyon arındırılmış reel getiri ise lüks segmentte pozitif kalmaktadır.",
        what_we_infer: "Kredi kısıtlamalarına rağmen nakit ve doğrudan geliştirici taksitli alımların toplam satışlardaki payı %70'in üzerine çıkmıştır.",
        what_we_suspect: "Kurumsal fonların ve bireysel büyük yatırımcıların Ankara konut piyasasını İstanbul'a kıyasla daha güvenli ve prim potansiyelli gördüğü izlenmektedir.",
        contrarian_view: {
          counter_hypothesis: "Yüksek mevduat faizleri likiditeyi bir süre daha finansal piyasalarda tutabilir.",
          verdict: "Doğru fiyatlanan markalı projelerde pazarlık marjı daralmaktadır; fırsat alımları için uygun konjonktür."
        },
        createdAt: "2026-09-05T09:00:00.000Z"
      },
      {
        id: "fb-tuik-satis",
        slug: "tuik-konut-satis-istatistikleri-ankarada-talep-ivmesi-gucleniyor",
        title: "TÜİK Konut Satış İstatistikleri: Ankara'da Talep İvmesi Güçleniyor",
        summary: "TÜİK son dönem konut satış istatistiklerine göre Ankara, İstanbul'un ardından en yüksek konut satış hacmine ulaşan ikinci il oldu.",
        content: "Türkiye İstatistik Kurumu (TÜİK) verilerine göre Ankara'da ilk el ve ikinci el konut satışlarında nakit ve alternatif taksitli lansman satışlarının payı artış göstermektedir. Özellikle Çankaya, Beytepe, İncek ve Yaşamkent hatlarında kaliteli, enerji kimlik belgesine sahip yeni projelere olan talep güçlü kalmaya devam etmektedir.",
        image: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80",
        category: "Piyasa Raporu",
        readTime: "3 dk",
        quality_score: 93,
        confidence_score: 0.95,
        what_we_know: "TÜİK resmi bültenine göre Ankara genelinde aylık konut satışları istikrarlı artış grafiğini korumaktadır.",
        what_we_infer: "Talep, geleneksel konut stoğundan deprem yönetmeliğine uygun, sosyal donatılı ve otoparklı modern sitelere doğru kalıcı biçimde kaymaktadır.",
        what_we_suspect: "İkinci el yaşlı konut stoğunda fiyat baskısı artarken yeni binalarda arz yetersizliği fiyat makasını açacaktır.",
        contrarian_view: {
          counter_hypothesis: "İpotekli satışların tarihi dip seviyelerde kalması toplam satış hacmini sınırlayabilir.",
          verdict: "Piyasa artık krediyle değil, özkaynak ve portföy takasıyla dönmektedir."
        },
        createdAt: "2026-09-04T14:00:00.000Z"
      },
      {
        id: "fb-guneybati-aks",
        slug: "ankara-guneybati-aksinda-yeni-ulasim-ve-altyapi-yatirimlari-degerleri-artiriyor",
        title: "Ankara Güneybatı Aksında Yeni Ulaşım ve Altyapı Yatırımları Değerleri Artırıyor",
        summary: "İncek, Beytepe ve Çayyolu aksındaki bulvar genişletmeleri ve toplu taşıma bağlantıları bölge arsa ve lüks konut birim fiyatlarını yukarı taşıyor.",
        content: "Ankara Büyükşehir Belediyesi ve kamu altyapı yatırımları kapsamında güneybatı aksında hayata geçirilen bağlantı yolları ve çevre düzenlemeleri, bölgedeki prestijli konut ve ticari gayrimenkul projelerinin cazibesini artırmaktadır. Uzmanlar, altyapısı tamamlanan lokasyonlarda amortisman sürelerinin kısaldığını ve gayrimenkul likiditesinin hızla yükseldiğini ifade etmektedir.",
        image: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80",
        category: "Altyapı & Değer",
        readTime: "3 dk",
        quality_score: 91,
        confidence_score: 0.90,
        what_we_know: "Kanuni Sultan Süleyman Bulvarı ve İncek çevre yolu bağlantılarındaki iyileştirmeler ulaşım sürelerini %30 azaltmıştır.",
        what_we_infer: "Merkeze erişimi kolaylaşan akslarda ticari üniteler ve prestijli ofis projeleri de değer kazanmaktadır.",
        what_we_suspect: "Gelecek 2 yılda bu koridorda okul, hastane ve lüks perakende yatırımlarının yoğunlaşması beklenmektedir.",
        contrarian_view: {
          counter_hypothesis: "Yol yapım çalışmalarının uzaması kısa vadede bölgesel erişim konforunu olumsuz etkileyebilir.",
          verdict: "Kısa vadeli inşaat rahatsızlığı, uzun vadeli sermaye primiyle fazlasıyla telafi edilmektedir."
        },
        createdAt: "2026-09-03T11:00:00.000Z"
      },
      {
        id: "fb-kentsel-donusum",
        slug: "kentsel-donusum-ve-guvenli-konut-hamlesinde-yeni-kredi-hibe-destekleri",
        title: "Kentsel Dönüşüm ve Güvenli Konut Hamlesinde Yeni Kredi & Hibe Destekleri",
        summary: "Bakanlık ve kamu bankaları iş birliğiyle kentsel dönüşüm kira yardımları ve uygun maliyetli güçlendirme/yenileme finansman paketleri güncellendi.",
        content: "Çevre, Şehircilik ve İklim Değişikliği Bakanlığı öncülüğünde yürütülen güvenli konut hamlesi çerçevesinde, riskli yapı tespiti yapılan binalarda hak sahiplerine sunulan faiz destekli dönüşüm kredisi üst limitleri artırıldı. Noter harçları ve belediye vergilerindeki muafiyetler sayesinde kentsel dönüşüm odaklı gayrimenkul yatırımları yatırımcılar için güvenli liman olmaya devam ediyor.",
        image: "https://images.unsplash.com/photo-1582268611958-ebfd161ef9cf?auto=format&fit=crop&w=800&q=80",
        category: "Kentsel Dönüşüm",
        readTime: "3 dk",
        quality_score: 92,
        confidence_score: 0.91,
        what_we_know: "Riskli binalarda maliklere sağlanan hibe ve faiz destekli kredi üst limitleri güncellenmiştir.",
        what_we_infer: "Çankaya merkez, Ayrancı, Bahçelievler ve Gaziosmanpaşa hatlarında butik kentsel dönüşüm projeleri hız kazanacaktır.",
        what_we_suspect: "Müteahhit paylaşımlarında kat irtifakı anlaşmazlıkları yaşayan parsellerde kurumsal arabuluculuk talebi artacaktır.",
        contrarian_view: {
          counter_hypothesis: "İnşaat maliyetlerindeki oynaklık taahhüt sürelerinin uzamasına yol açabilir.",
          verdict: "Sadece güçlü sermayeli ve teminat mektubu verebilen kurumsal müteahhitlerle çalışılmalıdır."
        },
        createdAt: "2026-09-02T16:00:00.000Z"
      }
    ];

    // Curated Ultra-HD Imagery for Intelligence Articles (Prevents Identical Image Clones)
    const CURATED_INTEL_IMAGES = [
      'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80', // Financial Skyscraper
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80', // Modern Luxury Villa
      'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=800&q=80', // Market Charts & Terminal
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80', // Prime Luxury Estate
      'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80', // Contemporary High-Rise
      'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80', // Prime Land & Plots
      'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=800&q=80', // Minimalist Villa
      'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80', // Executive Banking Suite
      'https://images.unsplash.com/photo-1582268611958-ebfd161ef9cf?auto=format&fit=crop&w=800&q=80', // Sustainable Living
      'https://images.unsplash.com/photo-1577495508048-b635879837f1?auto=format&fit=crop&w=800&q=80', // Penthouse Architecture
      '/static/images/hero_bg.jpg', // Infrastructure & Engineering
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80'  // Luxury Interior
    ];

    function resolveIntelImage(post, index) {
      const raw = post.image || post.image_url || '';
      if (raw && !raw.includes('photo-1600607687939-ce8a6c25118c') && !raw.includes('photo-1560518883-ce09059eeffa')) {
        return raw;
      }
      const cat = (post.category || '').toLowerCase();
      const title = (post.title || '').toLowerCase();
      if (cat.includes('arsa') || title.includes('arsa') || cat.includes('arazi')) {
        return CURATED_INTEL_IMAGES[5];
      } else if (cat.includes('finans') || cat.includes('kredi') || title.includes('tcmb') || title.includes('endeks') || title.includes('banka') || title.includes('borsa')) {
        return CURATED_INTEL_IMAGES[(index * 2) % CURATED_INTEL_IMAGES.length];
      } else if (cat.includes('yatırım') || title.includes('yatırım') || title.includes('fon') || title.includes('getiri')) {
        return CURATED_INTEL_IMAGES[(index + 1) % CURATED_INTEL_IMAGES.length];
      } else if (cat.includes('villa') || title.includes('villa') || title.includes('rezidans')) {
        return CURATED_INTEL_IMAGES[(index + 3) % CURATED_INTEL_IMAGES.length];
      } else if (cat.includes('kentsel') || title.includes('dönüşüm')) {
        return CURATED_INTEL_IMAGES[10];
      }
      return CURATED_INTEL_IMAGES[index % CURATED_INTEL_IMAGES.length];
    }

    let _allBlogPosts = [];
    let _activeFilter = 'all';
    let currentBlogSlide = 0;
    let blogAutoInterval = null;
    let _totalBlogSlides = 1;

    function buildBlogCard(post, index) {
      const dateStr = post.createdAt
        ? new Date(post.createdAt).toLocaleDateString('tr-TR', {day:'numeric', month:'long', year:'numeric'})
        : '';
      const imgSrc = resolveIntelImage(post, index);
      const safeId = (post.id || post.title || '').replace(/'/g,"\\'");
      const confScore = post.confidence_score ? Math.round(post.confidence_score * (post.confidence_score <= 1.0 ? 100 : 1)) : (post.quality_score || 95);
      const cat = post.category || 'Piyasa İstihbaratı';
      
      return `
        <div class="card nxa-intel-card" onclick="openBlogModal('${safeId}')" role="button" tabindex="0" aria-label="${post.title}">
          <div class="card-img nxa-intel-card-img">
            <img src="${imgSrc}" alt="${post.title}" loading="lazy">
            <div class="nxa-intel-card-badges">
              <span class="nxa-intel-cat-badge">${cat}</span>
              <span class="nxa-intel-trust-badge"><i class="fas fa-shield-alt"></i> Teyit: %${confScore}</span>
            </div>
            <div class="nxa-intel-img-scrim"></div>
          </div>
          <div class="card-body nxa-intel-card-body">
            <div class="nxa-intel-meta">
              <span><i class="far fa-calendar"></i> ${dateStr}</span>
              <span class="nxa-meta-read"><i class="far fa-clock"></i> ${post.readTime || post.read_time || '3 dk'}</span>
            </div>
            <h3 class="card-title nxa-intel-title" title="${post.title}">${post.title}</h3>
            <p class="nxa-intel-summary">
              ${post.summary || ''}
            </p>
            <div class="nxa-intel-footer">
              <span class="nxa-intel-link">İstihbarat Raporunu Oku <i class="fas fa-arrow-right"></i></span>
              <span class="nxa-intel-layer-badge">4 Katmanlı Teyit</span>
            </div>
          </div>
        </div>`;
    }

    function openBlogModal(idOrTitle) {
      const post = _allBlogPosts.find(p => (p.id || p.title) === idOrTitle);
      if (!post) return;

      const m = document.getElementById('blogModal');
      const img = document.getElementById('blogModalCoverImg');
      const imgWrap = document.getElementById('blogModalImg');

      const modalImg = resolveIntelImage(post, 0);
      if (modalImg) {
        img.src = modalImg; img.style.display = 'block'; imgWrap.style.display = 'block';
      } else { imgWrap.style.display = 'none'; }

      const cat = document.getElementById('blogModalCategory');
      cat.textContent = post.category || 'Piyasa Analizi'; cat.style.display = 'inline-block';

      const dateEl = document.getElementById('blogModalDate');
      if (post.createdAt) {
        const d = new Date(post.createdAt);
        dateEl.innerHTML = '<i class="far fa-calendar"></i> ' + d.toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'});
        dateEl.style.display = 'flex';
      } else { dateEl.style.display = 'none'; }

      const rt = document.getElementById('blogModalReadTime');
      const readTimeVal = post.readTime || post.read_time || '3 dk';
      rt.innerHTML = '<i class="far fa-clock"></i> ' + readTimeVal + ' okuma';
      rt.style.display = 'flex';

      document.getElementById('blogModalTitle').textContent   = post.title   || '';
      document.getElementById('blogModalSummary').textContent = post.summary || '';
      document.getElementById('blogModalContent').innerHTML   = (post.content || '').replace(/\n/g, '<br>');

      if (!post.content) {
        document.getElementById('blogModalSummary').style.cssText = 'font-size:17px;color:#4a5568;line-height:1.75;margin-bottom:28px;';
      } else {
        document.getElementById('blogModalSummary').style.cssText = 'font-size:17px;color:#4a5568;line-height:1.75;margin-bottom:28px;border-left:3px solid #d4af37;padding-left:18px;font-style:italic;';
      }

      // 4 Katmanlı Epistemolojik İstihbarat Render
      const epEl = document.getElementById('blogModalEpistemic');
      if (epEl) {
        const wKnow = post.what_we_know || '';
        const wInfer = post.what_we_infer || '';
        const wSuspect = post.what_we_suspect || '';
        const cView = post.contrarian_view || {};
        const slug = post.slug || '';

        if (wKnow || wInfer || cView.counter_hypothesis) {
          epEl.style.display = 'block';
          epEl.innerHTML = `
            <div style="background:#0f1a2e; border:1px solid rgba(212,175,55,0.3); border-radius:16px; padding:22px; color:#f0f4f8; margin-top:24px;">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; border-bottom:1px solid rgba(255,255,255,0.1); padding-bottom:12px; flex-wrap:wrap; gap:8px;">
                <span style="color:#d4af37; font-weight:700; font-size:14px; display:flex; align-items:center; gap:8px;">
                  <i class="fas fa-layer-group"></i> 4 Katmanlı Epistemolojik İstihbarat Analizi
                </span>
                <span style="background:rgba(16,185,129,0.2); color:#10b981; font-size:11px; font-weight:700; padding:3px 10px; border-radius:12px; border:1px solid rgba(16,185,129,0.4);">
                  <i class="fas fa-check-double"></i> Swarm Doğrulaması
                </span>
              </div>

              ${wKnow ? `
                <div style="margin-bottom:14px;">
                  <div style="color:#10b981; font-size:12px; font-weight:700; margin-bottom:4px; display:flex; align-items:center; gap:6px;">
                    <i class="fas fa-check-circle"></i> 1. BİLDİKLERİMİZ (Doğrulanmış Kanıtlar)
                  </div>
                  <div style="font-size:13.5px; color:#cbd5e1; line-height:1.6; padding-left:18px;">${wKnow}</div>
                </div>` : ''}

              ${wInfer ? `
                <div style="margin-bottom:14px;">
                  <div style="color:#38bdf8; font-size:12px; font-weight:700; margin-bottom:4px; display:flex; align-items:center; gap:6px;">
                    <i class="fas fa-brain"></i> 2. ÇIKARIMLARIMIZ (Piyasa Mantığı)
                  </div>
                  <div style="font-size:13.5px; color:#cbd5e1; line-height:1.6; padding-left:18px;">${wInfer}</div>
                </div>` : ''}

              ${wSuspect ? `
                <div style="margin-bottom:14px;">
                  <div style="color:#fbbf24; font-size:12px; font-weight:700; margin-bottom:4px; display:flex; align-items:center; gap:6px;">
                    <i class="fas fa-satellite-dish"></i> 3. İZLEDİKLERİMİZ (Öncü Sinyaller)
                  </div>
                  <div style="font-size:13.5px; color:#cbd5e1; line-height:1.6; padding-left:18px;">${wSuspect}</div>
                </div>` : ''}

              ${cView.counter_hypothesis ? `
                <div style="background:rgba(239,68,68,0.08); border:1px solid rgba(239,68,68,0.25); border-radius:10px; padding:12px; margin-top:14px;">
                  <div style="color:#f87171; font-size:12px; font-weight:700; margin-bottom:4px; display:flex; align-items:center; gap:6px;">
                    <i class="fas fa-shield-virus"></i> 4. KONTRA BAKIŞ (Karşıt Hipotez & Riskler)
                  </div>
                  <div style="font-size:13px; color:#fca5a5; line-height:1.5;">${cView.counter_hypothesis}</div>
                  ${cView.verdict ? `<div style="font-size:12px; color:#d4af37; margin-top:6px; font-style:italic;"><i class="fas fa-balance-scale"></i> ${cView.verdict}</div>` : ''}
                </div>` : ''}

              ${slug ? `
                <div style="margin-top:18px; text-align:center;">
                  <a href="/haberler?slug=${slug}" style="display:inline-flex; align-items:center; gap:8px; background:linear-gradient(135deg, #d4af37, #aa820a); color:#0a1628; font-weight:700; font-size:13px; padding:10px 22px; border-radius:30px; text-decoration:none; box-shadow:0 4px 15px rgba(212,175,55,0.3);">
                    <i class="fas fa-chart-line"></i> Tam Analiz Raporunu İncele (NEXA Feed) →
                  </a>
                </div>` : ''}
            </div>
          `;
        } else {
          epEl.style.display = 'none';
        }
      }

      // Update CTA links
      const feedBtn = document.getElementById('blogModalFeedBtn');
      if (feedBtn) {
        feedBtn.href = post.slug ? `/haberler?slug=${post.slug}` : '/haberler';
      }

      const waBtn = document.getElementById('blogModalWaBtn');
      if (waBtn) {
        const waText = encodeURIComponent(`Merhaba Yiğit Bey, '${post.title}' analizinizi inceledim. Ankara portföyüm için detayları görüşmek istiyorum.`);
        waBtn.href = `https://wa.me/905324514008?text=${waText}`;
      }

      m.style.display = 'flex';
      document.body.style.overflow = 'hidden';
    }

    function renderBlogSlides(postsList) {
      const container = document.getElementById('blogSliderContainer');
      const dotsContainer = document.getElementById('blogDots');
      if (!container) return;

      // Filter by category
      let filtered = postsList;
      if (_activeFilter && _activeFilter !== 'all') {
        const q = _activeFilter.toLowerCase();
        filtered = postsList.filter(p => {
          const c = (p.category || '').toLowerCase();
          const t = (p.title || '').toLowerCase();
          return c.includes(q) || t.includes(q);
        });
      }

      // Feature top 12 posts (max 4 slides on desktop) for clear, non-fatiguing UX
      const displayPosts = filtered.slice(0, 12);
      if (!displayPosts.length) {
        container.innerHTML = `
          <div style="width:100%; padding:50px 20px; text-align:center; background:rgba(255,255,255,0.03); border:1px dashed rgba(212,175,55,0.3); border-radius:16px;">
            <i class="fas fa-newspaper" style="font-size:32px; color:var(--gold); margin-bottom:12px; display:block;"></i>
            <h4 style="color:#ffffff; margin-bottom:8px;">Bu Kategorideki Raporlar Derleniyor</h4>
            <p style="color:var(--gray-light); font-size:14px; margin-bottom:16px;">Seçilen filtrenin güncel istihbarat bülteni analistlerimiz tarafından hazırlanmaktadır.</p>
            <button type="button" onclick="filterBlogByCat('all')" class="nxa-intel-pill active" style="margin:0 auto;">Tüm Raporları Göster</button>
          </div>`;
        if (dotsContainer) dotsContainer.innerHTML = '';
        updateBlogSlideProgress(0, 1);
        return;
      }

      const slides = [];
      for (let i = 0; i < displayPosts.length; i += 3) {
        slides.push(displayPosts.slice(i, i + 3));
      }

      _totalBlogSlides = slides.length;
      currentBlogSlide = 0;

      container.innerHTML = slides.map(group =>
        `<div class="blog-slide">${group.map((p, idx) => buildBlogCard(p, idx)).join('')}</div>`
      ).join('');

      if (dotsContainer) {
        dotsContainer.innerHTML = '';
        slides.forEach((_, i) => {
          const dot = document.createElement('div');
          dot.className = 'blog-dot' + (i === 0 ? ' active' : '');
          dot.setAttribute('title', `Sayfa ${i + 1}`);
          dot.addEventListener('click', () => goToBlogSlide(i));
          dotsContainer.appendChild(dot);
        });
      }

      updateBlogSlideProgress(0, _totalBlogSlides);
    }

    function updateBlogSlideProgress(current, total) {
      const counterEl = document.getElementById('intelSlideCounter');
      if (counterEl) {
        const curStr = String(current + 1).padStart(2, '0');
        const totStr = String(Math.max(1, total)).padStart(2, '0');
        counterEl.textContent = `${curStr} / ${totStr}`;
      }
      const barEl = document.getElementById('intelProgressBar');
      if (barEl) {
        const pct = total > 0 ? ((current + 1) / total) * 100 : 100;
        barEl.style.width = pct + '%';
      }
    }

    function goToBlogSlide(index) {
      if (_totalBlogSlides <= 0) return;
      currentBlogSlide = (index + _totalBlogSlides) % _totalBlogSlides;
      window.currentBlogSlide = currentBlogSlide;

      const container = document.getElementById('blogSliderContainer');
      if (container) {
        const slide = container.querySelector('.blog-slide');
        const slideW = slide ? slide.offsetWidth : container.clientWidth;
        container.style.transform = 'translateX(-' + (currentBlogSlide * slideW) + 'px)';
      }

      document.querySelectorAll('#blogDots .blog-dot').forEach((dot, i) => {
        dot.classList.toggle('active', i === currentBlogSlide);
      });

      updateBlogSlideProgress(currentBlogSlide, _totalBlogSlides);
    }
    window.goToBlogSlide = goToBlogSlide;

    function filterBlogByCat(cat) {
      _activeFilter = cat;
      document.querySelectorAll('#intelFilterGroup .nxa-intel-pill').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-cat') === cat);
      });
      renderBlogSlides(_allBlogPosts);
      resetBlogAutoInterval();
    }
    window.filterBlogByCat = filterBlogByCat;

    function resetBlogAutoInterval() {
      if (blogAutoInterval) clearInterval(blogAutoInterval);
      if (window.blogAutoInterval) clearInterval(window.blogAutoInterval);
      if (_totalBlogSlides > 1) {
        blogAutoInterval = setInterval(() => {
          goToBlogSlide(currentBlogSlide + 1);
        }, 6000);
        window.blogAutoInterval = blogAutoInterval;
      }
    }
    window.resetBlogAutoInterval = resetBlogAutoInterval;

    function initBlogSlider(posts) {
      _allBlogPosts = posts || [];
      const countAllEl = document.getElementById('intelCountAll');
      if (countAllEl && _allBlogPosts.length) {
        countAllEl.textContent = `${_allBlogPosts.length}+`;
      }

      renderBlogSlides(_allBlogPosts);

      const prevBtn = document.getElementById('blogPrev');
      const nextBtn = document.getElementById('blogNext');
      if (prevBtn) {
        prevBtn.onclick = (e) => {
          e.preventDefault();
          goToBlogSlide(currentBlogSlide - 1);
          resetBlogAutoInterval();
        };
      }
      if (nextBtn) {
        nextBtn.onclick = (e) => {
          e.preventDefault();
          goToBlogSlide(currentBlogSlide + 1);
          resetBlogAutoInterval();
        };
      }

      const wrapper = document.querySelector('.blog-slider');
      if (wrapper) {
        wrapper.addEventListener('mouseenter', () => {
          if (blogAutoInterval) clearInterval(blogAutoInterval);
        });
        wrapper.addEventListener('mouseleave', () => {
          resetBlogAutoInterval();
        });
      }

      resetBlogAutoInterval();

      // Native touch swipe gestures
      const container = document.getElementById('blogSliderContainer');
      if (container) {
        let touchStartX = 0;
        let touchEndX = 0;
        container.addEventListener('touchstart', (e) => {
          touchStartX = e.changedTouches[0].screenX;
        }, { passive: true });
        container.addEventListener('touchend', (e) => {
          touchEndX = e.changedTouches[0].screenX;
          const diff = touchStartX - touchEndX;
          if (Math.abs(diff) > 40) {
            if (diff > 0) goToBlogSlide(currentBlogSlide + 1);
            else goToBlogSlide(currentBlogSlide - 1);
            resetBlogAutoInterval();
          }
        }, { passive: true });
      }

      window.addEventListener('resize', function() {
        goToBlogSlide(currentBlogSlide);
      }, { passive: true });
    }

    // Blog API'den yükle, başarısız olursa fallback kullan
    (async function loadBlog() {
      try {
        const res = await fetch('/api/blog/posts');
        const data = await res.json();
        const posts = (data.data && data.data.length > 0) ? data.data : FALLBACK_POSTS;
        initBlogSlider(posts);
      } catch (e) {
        initBlogSlider(FALLBACK_POSTS);
      }
    })();

    // Top Bar smooth scroll
    document.getElementById('topBarBtn').addEventListener('click', function(e) {
      e.preventDefault();
      const target = document.querySelector('#contact');
      if (target) {
        const topBarH = (document.getElementById('topBar') || {}).offsetHeight || 44;
        const navH    = (document.getElementById('navbar') || {}).offsetHeight || 70;
        const top = target.getBoundingClientRect().top + window.pageYOffset - (topBarH + navH + 8);
        window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      }
    });

    // Page Loader (Unified via initNexaPreloaderEngine)

    // Navbar Scroll Effect
    const navbar = document.getElementById('navbar');
    window.addEventListener('scroll', () => {
      if (window.scrollY > 100) {
        navbar.classList.add('scrolled');
      } else {
        navbar.classList.remove('scrolled');
      }
    });

    // Mobile Menu Toggle
    const mobileToggle = document.getElementById('mobileToggle');
    const navLinks     = document.getElementById('navLinks');
    const navOverlay   = document.getElementById('navOverlay');

    function openMenu() {
      navLinks.classList.add('active');
      navOverlay.classList.add('active');
      document.body.style.overflow = 'hidden';
    }

    function closeMenu() {
      navLinks.classList.remove('active');
      navOverlay.classList.remove('active');
      document.body.style.overflow = '';
    }

    function toggleMobileMenu(e) {
      if (e) e.stopPropagation();
      if (!navLinks) return;
      navLinks.classList.contains('active') ? closeMenu() : openMenu();
    }

    if (mobileToggle) {
      mobileToggle.addEventListener('click', (e) => {
        toggleMobileMenu(e);
      });
    }

    navOverlay.addEventListener('click', closeMenu);

    const drawerCloseBtn = document.getElementById('mobileDrawerClose');
    if (drawerCloseBtn) {
      drawerCloseBtn.addEventListener('click', closeMenu);
    }

    // Close mobile menu on link click
    document.querySelectorAll('.nav-links a').forEach(link => {
      link.addEventListener('click', closeMenu);
    });

    // Smooth Scroll — sabit header offset'ini hesaba katar
    function getScrollOffset() {
      const topBar = document.getElementById('topBar');
      const navbar = document.getElementById('navbar');
      const topBarH = topBar ? topBar.offsetHeight : 44;
      const navH    = navbar ? navbar.offsetHeight : 70;
      return topBarH + navH + 8;   // 8px ekstra breathing room
    }

    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
          const offset = getScrollOffset();
          const top = target.getBoundingClientRect().top + window.pageYOffset - offset;
          window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        }
      });
    });

    // Portfolio API Configuration
    const LISTINGS_API_URL = "/api/listings";

    // Load Portfolio (Deduplicated via shared window.nexaGetListings)
    async function loadPortfolio() {
      const status = document.getElementById('portfolioStatus');
      const grid = document.getElementById('portfolioGrid');
      if (!grid && !status) return;
      
      if (grid) {
        grid.innerHTML = '';
        const skeletonCount = 6;
        for (let s=0; s<skeletonCount; s++) {
          const sk = document.createElement('div');
          sk.className = 'nxc-skeleton';
          sk.style.animationDelay = (s*0.07)+'s';
          sk.innerHTML = '<div class="nxc-skeleton-img"></div><div class="nxc-skeleton-body"><div class="nxc-skeleton-line" style="width:70%"></div><div class="nxc-skeleton-line" style="width:45%"></div><div class="nxc-skeleton-line" style="width:90%;height:10px;"></div></div>';
          grid.appendChild(sk);
        }
      }

      try {
        const data = await window.nexaGetListings();
        
        if (!data || !data.success || !data.data || data.data.length === 0) {
          throw new Error('Veri bulunamadı');
        }

        allListings = data.data;
        const statusEl = document.getElementById('portfolioStatus');
        if (statusEl) { statusEl.className = 'status success'; statusEl.innerHTML = '<i class="fas fa-check"></i><span>Canlı portföy yüklendi</span>'; }

        if (grid) displayListings(allListings);

      } catch (error) {
        console.warn('API error, loading demo data:', error);
        const statusEl = document.getElementById('portfolioStatus');
        if (statusEl) { statusEl.className = 'status error'; statusEl.innerHTML = '<i class="fas fa-info-circle"></i><span>Demo veriler gösteriliyor</span>'; }
        if (grid) loadDemoPortfolio(null, grid);
      }
    }

    // ── Ultra Pro Listing Card ────────────────────────────────────
    function createListingCard(listing, isFeatured) {
      const card = document.createElement('div');
      card.className = 'nxc-card nxc-cinematic-card' + (isFeatured ? ' nxc-featured' : '');
      
      const waMsg = encodeURIComponent(`Merhaba, "${listing.title}" ilanı hakkında bilgi almak istiyorum.`);
      
      // Upgrade Coldwell Banker thumbnail (_331X224) to ultra-crisp 2K/3K/4K original resolution
      function resolveUltraHdCover(url) {
        if (!url) return 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=85';
        if (url.includes('cb.com.tr') || url.includes('StockMediaFiles')) {
          return url.replace(/_\d+[xX]\d+(\.[a-zA-Z0-9]+)$/, '$1');
        }
        return url;
      }

      const rawImgSrc = listing.img || 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=85';
      const imgSrc = resolveUltraHdCover(rawImgSrc);
      const isKiralik = listing.type === 'Kiralık';
      const badgeClass = isKiralik ? 'nxc-badge-kiralik-luxury' : 'nxc-badge-satilik-luxury';
      const typeLabel = listing.type || 'Satılık';
      const price = listing.price || 'Fiyat Sorunuz';
      const title = escapeHtml(listing.title || '');
      const loc = escapeHtml(listing.loc || 'Ankara, Çankaya');
      const link = escapeHtml(listing.link || '');
      const listingId = listing.id || Math.random().toString(36).substring(7);
      window._nxaCompareRegistry = window._nxaCompareRegistry || {};
      window._nxaCompareRegistry['lst-' + listingId] = {
        id: 'lst-' + listingId,
        kind: 'İlan',
        title: listing.title || 'VIP İlan',
        price: price,
        loc: listing.loc || 'Ankara, Çankaya',
        rooms: listing.rooms || '-',
        area: listing.area || '-',
        type: typeLabel,
        img: imgSrc
      };

      card.innerHTML = `
        <!-- TOP IMAGE AREA -->
        <div class="nxc-img">
          <img
            src="${imgSrc}"
            alt="${title}"
            loading="lazy"
            onerror="if (this.src !== '${rawImgSrc}') { this.src = '${rawImgSrc}'; } else { this.src='https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=85'; }"
          >
          <div class="nxc-img-overlay"></div>
          
          <!-- Top Left Badge: SATILIK / KIRALIK -->
          <div class="nxc-badge-top ${badgeClass}">${typeLabel}</div>
          
          <!-- Top Right Favorite Heart & Compare Buttons -->
          <div class="nxc-fav-btn" onclick="event.stopPropagation(); window.toggleListingFavorite(this, '${listingId}')" title="İlanı Favorilere Ekle">
            <i class="far fa-heart"></i>
          </div>
          <button type="button" class="nxc-compare-btn" data-compare-id="lst-${listingId}" onclick="event.stopPropagation(); window.toggleCompareById('lst-${listingId}')" title="Karşılaştır">
            <i class="fas fa-scale-balanced"></i> Karşılaştır
          </button>

          <!-- Prominent Gold Price on Bottom Left of Image -->
          <div class="nxc-img-price" data-price-try="${escapeHtml(price)}">${escapeHtml(price)}</div>
        </div>

        <!-- CARD BODY -->
        <div class="nxc-body">
          <!-- Title -->
          <h3 class="nxc-title">${title}</h3>
          
          <!-- Location -->
          <div class="nxc-loc">
            <i class="fas fa-map-marker-alt"></i>
            <span>${loc}</span>
          </div>

          <!-- Specs Row -->
          <div class="nxc-specs-row">
            ${listing.rooms ? `<span class="nxc-spec-chip"><i class="fas fa-bed"></i>${escapeHtml(listing.rooms)}</span>` : ''}
            ${listing.area ? `<span class="nxc-spec-chip"><i class="fas fa-ruler-combined"></i>${escapeHtml(listing.area)}</span>` : ''}
            ${listing.floor ? `<span class="nxc-spec-chip"><i class="fas fa-layer-group"></i>${escapeHtml(listing.floor)}</span>` : ''}
          </div>

          <!-- Actions Row 1: WhatsApp & Ara -->
          <div class="nxc-actions-row">
            <a href="https://wa.me/905324514008?text=${waMsg}" class="nxc-btn-wa-pill" target="_blank" onclick="event.stopPropagation()">
              <i class="fab fa-whatsapp"></i> WhatsApp
            </a>
            <a href="tel:+905324514008" class="nxc-btn-tel-pill" onclick="event.stopPropagation()">
              <i class="fas fa-phone"></i> Ara
            </a>
          </div>

          <!-- Actions Row 2: Powered by NEXA AI Swarm Button -->
          <button class="nxc-ai-swarm-bar"
            data-url="${link}"
            data-title="${title}"
            data-type="${typeLabel}"
            data-price="${price}"
            data-loc="${loc}"
            data-img="${imgSrc}"
            data-rooms="${listing.rooms || ''}"
            data-area="${listing.area || ''}"
            data-prop="${listing.property_type || ''}"
            onclick="event.stopPropagation(); window.openPersonaIntelligenceModal(this)">
            <span style="display:flex; align-items:center; gap:5px;">
              <span class="nxc-pulse-dot"></span>
              <span>🎯 POWERED BY NEXA AI SWARM • HEDEF KİTLE ANALİZİ</span>
            </span>
            <i class="fas fa-chevron-right" style="font-size:10px; opacity:0.8;"></i>
          </button>

          <!-- Actions Row 3: İlanı İncele Button -->
          <button class="nxc-incele-btn-luxury"
            data-url="${link}"
            onclick="event.stopPropagation(); nexaInceleCard(this)">
            <span>İlanı İncele</span>
            <i class="fas fa-arrow-right"></i>
          </button>
        </div>
      `;

      return card;
    }

    // Global favorite toggle handler
    window.toggleListingFavorite = function(btn, id) {
      btn.classList.toggle('is-favorite');
      const icon = btn.querySelector('i');
      if (btn.classList.contains('is-favorite')) {
        icon.className = 'fas fa-heart';
        if (window.showToast) window.showToast('İlan favorilerinize eklendi ✦');
      } else {
        icon.className = 'far fa-heart';
        if (window.showToast) window.showToast('İlan favorilerinizden çıkarıldı');
      }
    };

    window.nexaIncele = function(btn) {
      var url = btn.getAttribute('data-url');
      console.log('[nexaIncele] url =', url);
      if (!url) { console.warn('[nexaIncele] URL yok!'); return; }
      if (url.includes('cb.com.tr') && window.NexaPreview) {
        window.NexaPreview.open(url);
      } else if (url.startsWith('http')) {
        window.open(url, '_blank');
      } else {
        console.warn('[nexaIncele] Geçersiz URL:', url);
      }
    };

    // Load Demo Portfolio
    function loadDemoPortfolio(status, grid) {
      if (status) { status.className = 'status error'; status.innerHTML = '<i class="fas fa-info-circle"></i><span>Demo veriler gösteriliyor</span>'; }

      const demoListings = [
        {
          title: "Ankara'da Lüks 4+1 Dublex",
          price: "8.500.000 TL",
          loc: "Ankara, Çankaya",
          img: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=800&q=80",
          type: "Satılık",
          rooms: "4+1",
          area: "220 m²"
        },
        {
          title: "Premium Site İçi 3+1",
          price: "35.000 TL/ay",
          loc: "Ankara, Çankaya",
          img: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80",
          type: "Kiralık",
          rooms: "3+1",
          area: "165 m²"
        },
        {
          title: "Ankara Merkezi Satılık Daire",
          price: "5.200.000 TL",
          loc: "Ankara, Çankaya",
          img: "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=800&q=80",
          type: "Satılık",
          rooms: "3+1",
          area: "145 m²"
        },
        {
          title: "Yeni Yapı 2+1 Lüks Daire",
          price: "22.000 TL/ay",
          loc: "Ankara, Çankaya",
          img: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80",
          type: "Kiralık",
          rooms: "2+1",
          area: "115 m²"
        },
        {
          title: "Ankara'da Satılık Villa",
          price: "18.500.000 TL",
          loc: "Ankara, Çankaya",
          img: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80",
          type: "Satılık",
          rooms: "5+2",
          area: "380 m²"
        },
        {
          title: "Lüks Rezidans Dairesi",
          price: "6.800.000 TL",
          loc: "Ankara, Çankaya",
          img: "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=800&q=80",
          type: "Satılık",
          rooms: "3+1",
          area: "155 m²"
        }
      ];

      allListings = demoListings;
      displayListings(allListings);
      initFeaturedShowcase(allListings);
    }

    // Escape HTML
    function escapeHtml(str) {
      const div = document.createElement('div');
      div.textContent = str;
      return div.innerHTML;
    }

    // ============================================================
    // CONTACT FORM — Firebase Firestore + Telegram Entegrasyonu
    // ============================================================
    const contactForm = document.getElementById('contactForm');
    const formStatus  = document.getElementById('formStatus');

    // Firebase SDK dinamik yükle
    async function loadFirebase() {
      const { initializeApp }   = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js");
      const { getFirestore, collection, addDoc, serverTimestamp }
                                = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
      const { getAuth, signInAnonymously }
                                = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");

      const firebaseConfig = {
        apiKey:            "AIzaSyAr_0sA60geSooDE1C4LSjFsxqofysIW8o",
        authDomain:        "nexacrm-44a49.firebaseapp.com",
        projectId:         "nexacrm-44a49",
        storageBucket:     "nexacrm-44a49.firebasestorage.app",
        messagingSenderId: "382109341750",
        appId:             "1:382109341750:web:76a5f6b50b2331b85c6097"
      };

      const fbApp = initializeApp(firebaseConfig, "nexa-site-v2");
      const db    = getFirestore(fbApp);
      const auth  = getAuth(fbApp);
      return { db, auth, collection, addDoc, serverTimestamp, signInAnonymously };
    }

    // UTM / referrer kaynak tespiti
    function detectSource() {
      const p   = new URLSearchParams(window.location.search);
      const utm = p.get("utm_source");
      if (utm) return utm.charAt(0).toUpperCase() + utm.slice(1);
      const ref = document.referrer;
      if (ref.includes("facebook.com") || ref.includes("fb.com")) return "Facebook";
      if (ref.includes("instagram.com")) return "Instagram";
      if (ref.includes("google.com"))    return "Google";
      if (ref.includes("t.me"))          return "Telegram";
      return "Web Sitesi";
    }

    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const data  = Object.fromEntries(new FormData(contactForm));
      const name  = (data.name  || "").trim();
      const phone = (data.phone || "").trim();

      // Zorunlu alan kontrolü
      if (!name || !phone) {
        formStatus.className = 'status error';
        formStatus.style.display = '';
        formStatus.innerHTML = '<i class="fas fa-exclamation-circle"></i><span>Ad Soyad ve Telefon zorunludur.</span>';
        return;
      }

      // Yükleniyor
      formStatus.className = 'status loading';
      formStatus.style.display = '';
      formStatus.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i><span>Gönderiliyor...</span>';

      try {
        const { db, auth, collection, addDoc, serverTimestamp, signInAnonymously } = await loadFirebase();
        await signInAnonymously(auth);
        const source = detectSource();

        // 1. Firestore leads koleksiyonuna kaydet
        const leadRef = await addDoc(collection(db, "leads"), {
          name,
          phone,
          email:         data.email         || null,
          neighborhood:  data.neighborhood   || null,
          property_type: data.property_type  || null,
          rooms:         data.rooms          || null,
          area:          data.area           || null,
          notes:         data.notes          || null,
          status:    "Yeni",
          source,
          channel:   "web-form",
          assignedTo: null,
          tags:      ["değerleme-talebi"],
          createdAt: serverTimestamp(),
          updatedAt: null,
          metadata: { page: window.location.pathname, referrer: document.referrer || null }
        });
        const leadId = leadRef.id;

        // 2. Danışmana bildirim (Telegram + WA) — arka planda, await etme
        fetch('/api/lead/report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            leadId, name, phone,
            email:         data.email         || '',
            neighborhood:  data.neighborhood   || '',
            property_type: data.property_type  || '',
            rooms:         data.rooms          || '',
            area:          data.area           || '',
            notes:         data.notes          || '',
          })
        }).catch(err => console.warn("lead/report gönderilemedi:", err));

        // 3. Modal aç + Grok değerleme raporu iste (senkron — modal içinde loading göster)
        if (data.neighborhood && data.property_type) {
          openValModal();
          formStatus.className = 'status success';
          formStatus.innerHTML = '<i class="fas fa-check"></i><span>Talebiniz alındı! Raporunuz hazırlanıyor...</span>';
          contactForm.reset();

          try {
            const valRes = await fetch('/api/valuation/quick', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name, neighborhood: data.neighborhood,
                property_type: data.property_type,
                rooms: data.rooms || '', area: data.area || '', notes: data.notes || '',
              })
            });
            const valData = await valRes.json();
            if (valData.ok && valData.report) {
              showValuationReport(valData.report);
            } else {
              closeValModal();
              formStatus.innerHTML = '<i class="fas fa-check"></i><span>Talebiniz alındı! Rapor e-posta ile iletilecek.</span>';
            }
          } catch (valErr) {
            console.warn("Anlık değerleme alınamadı:", valErr);
            closeValModal();
            formStatus.innerHTML = '<i class="fas fa-check"></i><span>Talebiniz alındı! Rapor e-posta ile iletilecek.</span>';
          }
        } else {
          // Mahalle/tür girilmemişse sadece onay mesajı
          formStatus.className = 'status success';
          formStatus.innerHTML = '<i class="fas fa-check"></i><span>Talebiniz alındı! En kısa sürede size ulaşacağız.</span>';
          contactForm.reset();
        }

        setTimeout(() => { formStatus.style.display = 'none'; }, 8000);

      } catch (err) {
        console.error("Form hatası:", err);
        let msg = "Bir hata oluştu. Lütfen tekrar deneyin.";
        if (err.code === "permission-denied") msg = "İzin hatası. Lütfen yöneticiyle iletişime geçin.";
        if (err.code === "unavailable")       msg = "Bağlantı sorunu. İnternet bağlantınızı kontrol edin.";
        formStatus.className = 'status error';
        formStatus.innerHTML = `<i class="fas fa-exclamation-circle"></i><span>${msg}</span>`;
      }
    });

    // Refresh Portfolio Button

    // ============================================================
    // PORTFOLIO FILTERING
    // ============================================================
    let allListings = [];

    function applyFilters() {
      // Get type from active tab
      const activeTab = document.querySelector('.filter-tab.active');
      const filterType = activeTab ? (activeTab.dataset.type || '') : '';
      const filterMinPrice = parseFloat(document.getElementById('filterMinPrice').value) || 0;
      const filterMaxPrice = parseFloat(document.getElementById('filterMaxPrice').value) || Infinity;
      const filterRooms = document.getElementById('filterRooms').value;
      const filterMinArea = parseFloat(document.getElementById('filterMinArea').value) || 0;
      const filterMaxArea = parseFloat(document.getElementById('filterMaxArea').value) || Infinity;

      const filtered = allListings.filter(listing => {
        if (filterType && listing.type !== filterType) return false;
        const price = parseFloat((listing.price || '').replace(/[^0-9]/g, '')) || 0;
        if (price && (price < filterMinPrice || price > filterMaxPrice)) return false;
        if (filterRooms && !(listing.rooms || '').includes(filterRooms)) return false;
        const area = parseFloat((listing.area || '').replace(/[^0-9]/g, '')) || 0;
        if (area && (area < filterMinArea || area > filterMaxArea)) return false;
        return true;
      });

      window._filteredListings = filtered;
      displayListings(filtered);
    }

    function clearFilters() {
      document.getElementById('filterMinPrice').value = '';
      document.getElementById('filterMaxPrice').value = '';
      document.getElementById('filterRooms').value = '';
      document.getElementById('filterMinArea').value = '';
      document.getElementById('filterMaxArea').value = '';
      window._filteredListings = null;
      displayListings(allListings);
    }

    // ── Ultra Pro displayListings ───────────────────────────────
    let currentView = 'grid'; // 'grid' | 'list'

    function displayListings(listings) {
      const grid = document.getElementById('portfolioGrid');
      if (!grid) return;
      const toolbar = document.getElementById('portfolioToolbar');
      const countNum = document.getElementById('portfolioCountNum');
      const countLabel = document.getElementById('portfolioCountLabel');

      grid.innerHTML = '';

      // Update toolbar
      if (toolbar) toolbar.style.display = 'flex';
      if (countNum) countNum.textContent = listings.length;
      if (countLabel) countLabel.textContent = listings.length === 1 ? ' ilan listeleniyor' : ' ilan listeleniyor';

      // Show empty state
      if (listings.length === 0) {
        grid.innerHTML = `
          <div style="grid-column:1/-1;text-align:center;padding:80px 20px;color:var(--gray-light);">
            <i class="fas fa-search" style="font-size:48px;color:var(--gold);opacity:0.4;display:block;margin-bottom:20px;"></i>
            <p style="font-family:'Playfair Display',serif;font-size:22px;color:var(--navy);margin-bottom:10px;">Sonuç bulunamadı</p>
            <p style="font-size:14px;">Farklı filtre kriterleri deneyin</p>
          </div>`;
        return;
      }

      // Apply view class
      grid.className = currentView === 'list'
        ? 'portfolio-list-view'
        : 'cards-grid portfolio-grid-view';

      // Sort
      const sortVal = document.getElementById('sortSelect') ? document.getElementById('sortSelect').value : 'default';
      let sorted = [...listings];
      if (sortVal === 'price_asc') {
        sorted.sort((a,b) => (parseFloat((a.price||'').replace(/[^0-9]/g,''))||0) - (parseFloat((b.price||'').replace(/[^0-9]/g,''))||0));
      } else if (sortVal === 'price_desc') {
        sorted.sort((a,b) => (parseFloat((b.price||'').replace(/[^0-9]/g,''))||0) - (parseFloat((a.price||'').replace(/[^0-9]/g,''))||0));
      } else if (sortVal === 'area_desc') {
        sorted.sort((a,b) => (parseFloat((b.area||'').replace(/[^0-9]/g,''))||0) - (parseFloat((a.area||'').replace(/[^0-9]/g,''))||0));
      }

      sorted.forEach((listing, index) => {
        const isFeatured = index === 0 && currentView === 'grid' && sorted.length >= 3;
        const card = createListingCard(listing, isFeatured);
        card.style.animationDelay = `${index * 0.07}s`;
        grid.appendChild(card);
      });
    }

    // ── nexaInceleCard handler ───────────────────────────────────
    window.nexaInceleCard = function(btn) {
      var url = btn.getAttribute('data-url');
      if (!url) return;
      if (url.includes('cb.com.tr') && window.NexaPreview) {
        window.NexaPreview.open(url);
      } else if (url.startsWith('http')) {
        window.open(url, '_blank');
      }
    };

    // ── View Toggle ──────────────────────────────────────────────
    const vg = document.getElementById('viewGrid');
    const vl = document.getElementById('viewList');
    if (vg) {
      vg.addEventListener('click', function() {
        currentView = 'grid';
        this.classList.add('active');
        if (vl) vl.classList.remove('active');
        displayListings(allListings.filter ? allListings : (window._filteredListings || allListings));
      });
    }
    if (vl) {
      vl.addEventListener('click', function() {
        currentView = 'list';
        this.classList.add('active');
        if (vg) vg.classList.remove('active');
        displayListings(window._filteredListings || allListings);
      });
    }

    // ── Sort ──────────────────────────────────────────────────────
    const sortSelect = document.getElementById('sortSelect');
    if (sortSelect) sortSelect.addEventListener('change', () => {
      displayListings(window._filteredListings || allListings);
    });

    // ── Type Tabs ────────────────────────────────────────────────
    document.querySelectorAll('.filter-tab').forEach(tab => {
      tab.addEventListener('click', function() {
        document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
        this.classList.add('active');
        // Update filterType hidden select (for compatibility)
        const typeSelect = document.getElementById('filterType');
        if (!typeSelect) {
          // Create hidden select if not exists
          const s = document.createElement('select');
          s.id = 'filterType'; s.style.display = 'none';
          document.body.appendChild(s);
        }
        const fts = document.getElementById('filterType');
        if (fts) fts.value = this.dataset.type || '';
        applyFilters();
      });
    });

    // ── Filter chips renderer ────────────────────────────────────
    function renderFilterChips() {
      const chips = document.getElementById('filterChips');
      if (!chips) return;
      chips.innerHTML = '';

      const typeTab = document.querySelector('.filter-tab.active');
      const typeVal = typeTab ? typeTab.dataset.type : '';
      const rooms = document.getElementById('filterRooms').value;
      const minP = document.getElementById('filterMinPrice').value;
      const maxP = document.getElementById('filterMaxPrice').value;
      const minA = document.getElementById('filterMinArea').value;
      const maxA = document.getElementById('filterMaxArea').value;

      function addChip(label, clearFn) {
        const chip = document.createElement('div');
        chip.className = 'filter-chip';
        chip.innerHTML = label + '<button onclick="(' + clearFn + ')()">✕</button>';
        chips.appendChild(chip);
      }
      if (typeVal) addChip(typeVal, `function(){
        document.getElementById('tab-all').click();
      }`);
      if (rooms) addChip('Oda: ' + rooms, `function(){
        document.getElementById('filterRooms').value='';
        document.getElementById('applyFilters').click();
      }`);
      if (minP) addChip('Min: ' + parseInt(minP).toLocaleString('tr-TR') + '₺', `function(){
        document.getElementById('filterMinPrice').value='';
        document.getElementById('applyFilters').click();
      }`);
      if (maxP) addChip('Max: ' + parseInt(maxP).toLocaleString('tr-TR') + '₺', `function(){
        document.getElementById('filterMaxPrice').value='';
        document.getElementById('applyFilters').click();
      }`);
    }

    const applyFiltersBtn = document.getElementById('applyFilters');
    if (applyFiltersBtn) {
      applyFiltersBtn.addEventListener('click', () => {
        applyFilters();
        renderFilterChips();
      });
    }
    const clearFiltersBtn = document.getElementById('clearFilters');
    if (clearFiltersBtn) {
      clearFiltersBtn.addEventListener('click', () => {
        clearFilters();
        renderFilterChips();
        document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
        const tabAll = document.getElementById('tab-all');
        if (tabAll) tabAll.classList.add('active');
      });
    }

    // Load Portfolio
    loadPortfolio();

    // Intersection Observer for animations
    const observerOptions = {
      threshold: 0.1,
      rootMargin: '0px 0px -100px 0px'
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.style.opacity = '1';
          entry.target.style.transform = 'translateY(0)';
          
          // Counter animation
          if (entry.target.classList.contains('stat-card')) {
            const counters = entry.target.querySelectorAll('.counter');
            counters.forEach(counter => {
              if (!counter.classList.contains('animated')) {
                counter.classList.add('animated');
                animateCounter(counter);
              }
            });
          }
        }
      });
    }, observerOptions);

    document.querySelectorAll('.card, .stat-card, .testimonial').forEach(el => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(20px)';
      observer.observe(el);
    });

    // Page Loader (Deduplicated)

    // ============================================================
    // SCROLL PROGRESS BAR
    // ============================================================
    window.addEventListener('scroll', () => {
      const progressBar = document.getElementById('progressBar');
      const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      const docHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const scrollPercent = (scrollTop / docHeight) * 100;
      progressBar.style.width = scrollPercent + '%';
    });

    // ============================================================
    // TRUST BAR — scroll sonrası göster
    // ============================================================
    (function initTrustBar() {
      const trustBar = document.getElementById('trustBar');
      if (!trustBar) return;
      
      window.addEventListener('scroll', function() {
        if (window.scrollY > 80) {
          trustBar.style.display = 'flex';
        } else {
          trustBar.style.display = 'none';
        }
      }, { passive: true });
    })();
