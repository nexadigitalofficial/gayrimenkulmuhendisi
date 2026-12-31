/**
 * NEXA VIP Buyer Portal — Interactive 4-Step Luxury Intake Wizard & Live CB VIP Match Showcase
 * Connects directly to POST /api/buyer-portal/submit
 */
(function () {
  'use strict';

  var TOTAL_STEPS = 4;
  var WA_NUMBER = '905324514008';
  var FALLBACK_IMG = '/static/img/nexa_intelligence_cover.jpg';

  var state = {
    step: 1,
    source: 'website',
    advisor_ref: 'Yigit Narin',
    submitting: false
  };

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseOptionalInt(raw) {
    if (raw === null || raw === undefined) return null;
    var cleaned = String(raw).replace(/[^\d]/g, '');
    if (!cleaned) return null;
    var num = parseInt(cleaned, 10);
    return Number.isFinite(num) && num > 0 ? num : null;
  }

  function formatTL(num) {
    var n = Number(num);
    if (!Number.isFinite(n) || n <= 0) return 'Fiyat İçin İletişime Geçin';
    try {
      return new Intl.NumberFormat('tr-TR').format(Math.round(n)) + ' TL';
    } catch (_) {
      return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' TL';
    }
  }

  function formatCompactTL(num) {
    var n = Number(num);
    if (!Number.isFinite(n) || n <= 0) return '';
    if (n >= 1000000) {
      var m = n / 1000000;
      return (Number.isInteger(m) ? m : m.toFixed(1).replace('.', ',')) + ' Milyon TL';
    }
    if (n >= 1000) {
      var k = n / 1000;
      return (Number.isInteger(k) ? k : k.toFixed(0)) + ' Bin TL';
    }
    return formatTL(n);
  }

  function getGroupValues(groupName) {
    var container = document.querySelector('[data-group="' + groupName + '"]');
    if (!container) return [];
    var selected = container.querySelectorAll('.nbp-chip.is-selected');
    var values = [];
    for (var i = 0; i < selected.length; i++) {
      var v = selected[i].getAttribute('data-value');
      if (v) values.push(v);
    }
    return values;
  }

  function getSingleGroupValue(groupName, fallback) {
    var vals = getGroupValues(groupName);
    return vals.length ? vals[0] : (fallback || '');
  }

  function showAlert(message) {
    var el = $('nbpFormAlert');
    if (!el) return;
    if (!message) {
      el.hidden = true;
      el.textContent = '';
      return;
    }
    el.textContent = message;
    el.hidden = false;
  }

  function updatePriceHints() {
    var minVal = parseOptionalInt($('nbpMinPrice') && $('nbpMinPrice').value);
    var maxVal = parseOptionalInt($('nbpMaxPrice') && $('nbpMaxPrice').value);
    var minHint = $('nbpMinPriceHint');
    var maxHint = $('nbpMaxPriceHint');
    if (minHint) minHint.textContent = minVal ? formatCompactTL(minVal) : '';
    if (maxHint) maxHint.textContent = maxVal ? formatCompactTL(maxVal) : '';
  }

  function updateSummaryPills() {
    var container = $('nbpSummaryPills');
    if (!container) return;

    var pills = [];
    var tx = getSingleGroupValue('transaction_type', 'Satılık');
    if (tx) pills.push(tx);

    var propTypes = getGroupValues('property_types');
    if (propTypes.length) pills.push(propTypes.join(', '));

    var locs = getGroupValues('locations');
    var customLoc = ($('nbpCustomLocation') && $('nbpCustomLocation').value || '').trim();
    if (locs.length) pills.push('📍 ' + locs.slice(0, 3).join(', ') + (locs.length > 3 ? ' +' + (locs.length - 3) : ''));
    if (customLoc) pills.push('🗺️ ' + customLoc);

    var minP = parseOptionalInt($('nbpMinPrice') && $('nbpMinPrice').value);
    var maxP = parseOptionalInt($('nbpMaxPrice') && $('nbpMaxPrice').value);
    if (minP && maxP) pills.push('💰 ' + formatCompactTL(minP) + ' – ' + formatCompactTL(maxP));
    else if (minP) pills.push('💰 ' + formatCompactTL(minP) + '+');
    else if (maxP) pills.push('💰 Max ' + formatCompactTL(maxP));

    var rooms = getGroupValues('rooms');
    if (rooms.length) pills.push('🛏️ ' + rooms.join(', '));

    var minS = parseOptionalInt($('nbpMinSqm') && $('nbpMinSqm').value);
    var maxS = parseOptionalInt($('nbpMaxSqm') && $('nbpMaxSqm').value);
    if (minS && maxS) pills.push('📐 ' + minS + '–' + maxS + ' m²');
    else if (minS) pills.push('📐 Min ' + minS + ' m²');
    else if (maxS) pills.push('📐 Max ' + maxS + ' m²');

    var urgency = getSingleGroupValue('urgency', '');
    if (urgency) pills.push('⏱️ ' + urgency);

    container.innerHTML = pills
      .map(function (p) {
        return '<span class="nbp-summary-pill">' + escapeHtml(p) + '</span>';
      })
      .join('');
  }

  function goToStep(targetStep, shouldScroll) {
    var clamped = Math.max(1, Math.min(TOTAL_STEPS, Number(targetStep) || 1));
    state.step = clamped;
    showAlert('');

    var panels = document.querySelectorAll('[data-step-panel]');
    for (var i = 0; i < panels.length; i++) {
      var pStep = Number(panels[i].getAttribute('data-step-panel'));
      var active = pStep === clamped;
      panels[i].hidden = !active;
      panels[i].classList.toggle('is-active', active);
    }

    var tabs = document.querySelectorAll('.nbp-step-tab[data-step]');
    for (var j = 0; j < tabs.length; j++) {
      var tStep = Number(tabs[j].getAttribute('data-step'));
      tabs[j].classList.toggle('is-active', tStep === clamped);
      tabs[j].classList.toggle('is-completed', tStep < clamped);
      tabs[j].setAttribute('aria-selected', tStep === clamped ? 'true' : 'false');
    }

    var fill = $('nbpProgressFill');
    if (fill) fill.style.width = (clamped / TOTAL_STEPS) * 100 + '%';

    var prevBtn = $('nbpPrevBtn');
    var nextBtn = $('nbpNextBtn');
    var submitBtn = $('nbpSubmitBtn');

    if (prevBtn) prevBtn.hidden = clamped === 1;
    if (nextBtn) nextBtn.hidden = clamped === TOTAL_STEPS;
    if (submitBtn) submitBtn.hidden = clamped !== TOTAL_STEPS;

    if (clamped === TOTAL_STEPS) {
      updateSummaryPills();
    }

    if (shouldScroll) {
      var wizard = $('nbpWizardSection');
      if (wizard && typeof wizard.scrollIntoView === 'function') {
        wizard.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }

  function applyUrlPersonalization() {
    var params;
    try {
      params = new URLSearchParams(window.location.search || '');
    } catch (_) {
      return;
    }

    var rawName = (params.get('ad') || params.get('isim') || params.get('name') || '').trim();
    var rawPhone = (params.get('tel') || params.get('telefon') || params.get('phone') || '').trim();
    var rawRef = (params.get('ref') || params.get('source') || params.get('kaynak') || '').trim().toLowerCase();
    var rawAdvisor = (params.get('advisor') || params.get('danisman') || '').trim();

    if (rawAdvisor) {
      state.advisor_ref = rawAdvisor;
    }

    if (rawRef) {
      state.source = rawRef;
    } else if (rawName || rawPhone) {
      state.source = 'whatsapp';
    }

    if (rawName && $('nbpFullName')) {
      $('nbpFullName').value = rawName;
    }
    if (rawPhone && $('nbpPhone')) {
      $('nbpPhone').value = rawPhone;
    }

    if (rawName || rawRef === 'whatsapp') {
      var banner = $('nbpVipWelcome');
      var titleEl = $('nbpVipWelcomeTitle');
      var textEl = $('nbpVipWelcomeText');
      if (banner && titleEl) {
        titleEl.textContent = rawName
          ? 'Hoş Geldiniz, ' + rawName
          : 'Coldwell Banker VIP Alıcı Paneline Hoş Geldiniz';
        if (textEl) {
          textEl.textContent = rawName
            ? 'Yiğit Narin tarafından size özel hazırlanan bu VIP panelde kriterlerinizi 45 saniyede paylaşın; size en uygun Coldwell Banker VIP portföylerini anında çıkaralım.'
            : 'WhatsApp özel davet bağlantınızla giriş yaptınız. Kriterlerinizi 45 saniyede paylaşın; Coldwell Banker VIP portföyleriyle anında eşleşin.';
        }
        banner.hidden = false;
      }
    }
  }

  function bindChipGroups() {
    var groups = document.querySelectorAll('[data-group]');
    for (var i = 0; i < groups.length; i++) {
      (function (groupEl) {
        var mode = groupEl.getAttribute('data-mode') || 'multi';
        groupEl.addEventListener('click', function (ev) {
          var chip = ev.target.closest('.nbp-chip');
          if (!chip || !groupEl.contains(chip)) return;

          if (mode === 'single') {
            var siblings = groupEl.querySelectorAll('.nbp-chip');
            for (var k = 0; k < siblings.length; k++) {
              siblings[k].classList.remove('is-selected');
            }
            chip.classList.add('is-selected');
          } else {
            chip.classList.toggle('is-selected');
          }

          if (state.step === TOTAL_STEPS) {
            updateSummaryPills();
          }
        });
      })(groups[i]);
    }
  }

  function bindBudgetPresets() {
    var presetWrap = $('nbpBudgetPresets');
    var minInput = $('nbpMinPrice');
    var maxInput = $('nbpMaxPrice');

    if (presetWrap) {
      presetWrap.addEventListener('click', function (ev) {
        var chip = ev.target.closest('.nbp-chip--preset');
        if (!chip) return;

        var wasSelected = chip.classList.contains('is-selected');
        var all = presetWrap.querySelectorAll('.nbp-chip--preset');
        for (var i = 0; i < all.length; i++) {
          all[i].classList.remove('is-selected');
        }

        if (wasSelected) {
          if (minInput) minInput.value = '';
          if (maxInput) maxInput.value = '';
        } else {
          chip.classList.add('is-selected');
          var minVal = chip.getAttribute('data-min') || '';
          var maxVal = chip.getAttribute('data-max') || '';
          if (minInput) minInput.value = minVal;
          if (maxInput) maxInput.value = maxVal;
        }
        updatePriceHints();
      });
    }

    function clearPresetSelection() {
      if (!presetWrap) return;
      var all = presetWrap.querySelectorAll('.nbp-chip--preset.is-selected');
      for (var i = 0; i < all.length; i++) {
        all[i].classList.remove('is-selected');
      }
      updatePriceHints();
    }

    if (minInput) minInput.addEventListener('input', clearPresetSelection);
    if (maxInput) maxInput.addEventListener('input', clearPresetSelection);
  }

  function buildPayload() {
    var fullName = ($('nbpFullName') && $('nbpFullName').value || '').trim();
    var phone = ($('nbpPhone') && $('nbpPhone').value || '').trim();
    var email = ($('nbpEmail') && $('nbpEmail').value || '').trim();
    var customLocation = ($('nbpCustomLocation') && $('nbpCustomLocation').value || '').trim();
    var notes = ($('nbpNotes') && $('nbpNotes').value || '').trim();

    return {
      full_name: fullName,
      phone: phone,
      whatsapp_phone: phone,
      email: email,
      preferred_contact: getSingleGroupValue('preferred_contact', 'WhatsApp'),
      transaction_type: getSingleGroupValue('transaction_type', 'Satılık'),
      property_types: getGroupValues('property_types'),
      locations: getGroupValues('locations'),
      custom_location: customLocation,
      min_price: parseOptionalInt($('nbpMinPrice') && $('nbpMinPrice').value),
      max_price: parseOptionalInt($('nbpMaxPrice') && $('nbpMaxPrice').value),
      rooms: getGroupValues('rooms'),
      min_sqm: parseOptionalInt($('nbpMinSqm') && $('nbpMinSqm').value),
      max_sqm: parseOptionalInt($('nbpMaxSqm') && $('nbpMaxSqm').value),
      building_age: getSingleGroupValue('building_age', 'Fark Etmez'),
      features: getGroupValues('features'),
      urgency: getSingleGroupValue('urgency', '1-3 Ay'),
      notes: notes,
      source: state.source,
      advisor_ref: state.advisor_ref
    };
  }

  function validateStep4() {
    var nameEl = $('nbpFullName');
    var phoneEl = $('nbpPhone');
    if (nameEl) nameEl.classList.remove('is-invalid');
    if (phoneEl) phoneEl.classList.remove('is-invalid');

    var fullName = (nameEl && nameEl.value || '').trim();
    var phone = (phoneEl && phoneEl.value || '').trim();
    var phoneDigits = phone.replace(/\D/g, '');

    if (fullName.length < 2) {
      if (nameEl) {
        nameEl.classList.add('is-invalid');
        nameEl.focus();
      }
      showAlert('Lütfen adınızı ve soyadınızı girin.');
      return false;
    }

    if (phoneDigits.length < 10) {
      if (phoneEl) {
        phoneEl.classList.add('is-invalid');
        phoneEl.focus();
      }
      showAlert('Lütfen geçerli bir telefon veya WhatsApp numarası girin (en az 10 hane).');
      return false;
    }

    showAlert('');
    return true;
  }

  function renderMatchCard(match) {
    var listing = (match && match.listing) ? match.listing : (match || {});
    var score = typeof match.score === 'number' ? Math.round(match.score) : 0;
    var grade = match.grade || (score >= 80 ? 'Mükemmel' : score >= 65 ? 'Yüksek' : 'Uygun');
    var reasons = Array.isArray(match.reasons) ? match.reasons : [];

    var title = listing.title || 'Coldwell Banker VIP Portföy';
    var priceText = formatTL(listing.price_tl || listing.price);
    var locationText = listing.location || listing.district || 'Ankara · VIP Lokasyon';
    var rooms = listing.rooms || '';
    var sqm = listing.sqm ? (listing.sqm + ' m²') : '';
    var txType = listing.transaction_type || '';
    var propType = listing.property_type || '';
    var imgUrl = listing.image_url || listing.image || FALLBACK_IMG;
    var listingUrl = listing.url || '/';
    var isExternal = /^https?:\/\//i.test(listingUrl);

    var metaHtml = '';
    if (rooms) metaHtml += '<span class="nbp-meta-tag">' + escapeHtml(rooms) + '</span>';
    if (sqm) metaHtml += '<span class="nbp-meta-tag">' + escapeHtml(sqm) + '</span>';
    if (txType) metaHtml += '<span class="nbp-meta-tag">' + escapeHtml(txType) + '</span>';
    if (propType) metaHtml += '<span class="nbp-meta-tag">' + escapeHtml(propType) + '</span>';

    var reasonsHtml = reasons.slice(0, 4).map(function (r) {
      return '<span class="nbp-reason-pill">✦ ' + escapeHtml(r) + '</span>';
    }).join('');

    return (
      '<article class="nbp-match-card">' +
        '<div class="nbp-match-card__media">' +
          '<img class="nbp-match-card__img" src="' + escapeHtml(imgUrl) + '" alt="' + escapeHtml(title) + '" loading="lazy" onerror="this.onerror=null;this.src=\'' + FALLBACK_IMG + '\';" />' +
          '<span class="nbp-match-card__score">%' + escapeHtml(score) + ' Uyum</span>' +
          '<span class="nbp-match-card__grade">' + escapeHtml(grade) + '</span>' +
        '</div>' +
        '<div class="nbp-match-card__body">' +
          '<div class="nbp-match-card__price">' + escapeHtml(priceText) + '</div>' +
          '<h4 class="nbp-match-card__title">' + escapeHtml(title) + '</h4>' +
          '<div class="nbp-match-card__loc">📍 ' + escapeHtml(locationText) + '</div>' +
          (metaHtml ? '<div class="nbp-match-card__meta">' + metaHtml + '</div>' : '') +
          (reasonsHtml ? '<div class="nbp-match-card__reasons">' + reasonsHtml + '</div>' : '') +
          '<a class="nbp-match-card__cta" href="' + escapeHtml(listingUrl) + '"' + (isExternal ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' +
            '<span>Portföy Detayını İncele</span>' +
            '<span aria-hidden="true">→</span>' +
          '</a>' +
        '</div>' +
      '</article>'
    );
  }

  function showResults(data, payload) {
    var trackingCode =
      (data && data.tracking_code) ||
      (data && data.buyer && data.buyer.tracking_code) ||
      'NXA-ALC-VIP';

    var matches = Array.isArray(data && data.matches) ? data.matches : [];

    var wizardSection = $('nbpWizardSection');
    var heroSection = $('nbpHero');
    var welcomeSection = $('nbpVipWelcome');
    var resultSection = $('nbpResultSection');

    if (wizardSection) wizardSection.hidden = true;
    if (heroSection) heroSection.hidden = true;
    if (welcomeSection) welcomeSection.hidden = true;
    if (resultSection) resultSection.hidden = false;

    var confirmTitle = $('nbpConfirmTitle');
    if (confirmTitle) {
      confirmTitle.textContent = payload.full_name
        ? 'Teşekkürler, ' + payload.full_name
        : 'VIP Talebiniz Başarıyla Alındı';
    }

    var codeEl = $('nbpTrackingCode');
    if (codeEl) codeEl.textContent = trackingCode;

    var waBtn = $('nbpResultWaBtn');
    if (waBtn) {
      var locSummary = payload.locations.length ? payload.locations.join(', ') : (payload.custom_location || 'Ankara');
      var waMsg =
        'Merhaba Yiğit Bey, Coldwell Banker VIP Alıcı Paneli üzerinden talebimi oluşturdum. ' +
        'Takip Kodum: ' + trackingCode + ' | ' +
        payload.transaction_type + ' · ' + locSummary + '. Uygun portföyler hakkında görüşmek isterim.';
      waBtn.href = 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(waMsg);
    }

    var countEl = $('nbpMatchesCount');
    var gridEl = $('nbpMatchesGrid');
    var emptyEl = $('nbpMatchesEmpty');

    if (countEl) {
      countEl.textContent = matches.length + ' CB VIP Eşleşme';
    }

    if (gridEl && emptyEl) {
      if (matches.length > 0) {
        gridEl.innerHTML = matches.map(renderMatchCard).join('');
        gridEl.hidden = false;
        emptyEl.hidden = true;
      } else {
        gridEl.innerHTML = '';
        gridEl.hidden = true;
        emptyEl.hidden = false;
      }
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setSubmitting(loading) {
    state.submitting = loading;
    var btn = $('nbpSubmitBtn');
    if (!btn) return;
    btn.disabled = loading;
    btn.classList.toggle('is-loading', loading);
    var labelEl = btn.querySelector('.nbp-btn__label');
    if (labelEl) {
      labelEl.textContent = loading
        ? 'CB VIP Portföyleri Eşleştiriliyor...'
        : '✨ Talebimi Kaydet & Uygun CB VIP Portföyleri Gör';
    }
  }

  function handleSubmit(ev) {
    ev.preventDefault();
    if (state.submitting) return;

    if (state.step < TOTAL_STEPS) {
      goToStep(state.step + 1, true);
      return;
    }

    if (!validateStep4()) return;

    var payload = buildPayload();
    setSubmitting(true);
    showAlert('');

    fetch('/api/buyer-portal/submit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(payload)
    })
      .then(function (resp) {
        return resp.json().catch(function () {
          return { ok: false, error: 'Sunucu yanıtı okunamadı.' };
        }).then(function (json) {
          if (!resp.ok || (json && json.ok === false)) {
            throw new Error((json && (json.error || json.message)) || 'Talep gönderilirken bir hata oluştu.');
          }
          return json;
        });
      })
      .then(function (data) {
        showResults(data, payload);
      })
      .catch(function (err) {
        showAlert(err && err.message ? err.message : 'Bağlantı hatası oluştu. Lütfen tekrar deneyin.');
      })
      .finally(function () {
        setSubmitting(false);
      });
  }

  function resetWizard() {
    var form = $('nbpForm');
    if (form) form.reset();

    var allChips = document.querySelectorAll('.nbp-chip');
    for (var i = 0; i < allChips.length; i++) {
      allChips[i].classList.remove('is-selected');
    }

    var defaults = [
      ['transaction_type', 'Satılık'],
      ['property_types', 'Daire'],
      ['building_age', 'Fark Etmez'],
      ['urgency', '1-3 Ay'],
      ['preferred_contact', 'WhatsApp']
    ];
    for (var d = 0; d < defaults.length; d++) {
      var selector = '[data-group="' + defaults[d][0] + '"] .nbp-chip[data-value="' + defaults[d][1] + '"]';
      var el = document.querySelector(selector);
      if (el) el.classList.add('is-selected');
    }

    updatePriceHints();
    showAlert('');

    if ($('nbpResultSection')) $('nbpResultSection').hidden = true;
    if ($('nbpHero')) $('nbpHero').hidden = false;
    if ($('nbpWizardSection')) $('nbpWizardSection').hidden = false;

    applyUrlPersonalization();
    goToStep(1, true);
  }

  function init() {
    applyUrlPersonalization();
    bindChipGroups();
    bindBudgetPresets();

    var tabs = document.querySelectorAll('.nbp-step-tab[data-step]');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function () {
        var step = Number(this.getAttribute('data-step'));
        goToStep(step, false);
      });
    }

    var prevBtn = $('nbpPrevBtn');
    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        goToStep(state.step - 1, true);
      });
    }

    var nextBtn = $('nbpNextBtn');
    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        goToStep(state.step + 1, true);
      });
    }

    var form = $('nbpForm');
    if (form) {
      form.addEventListener('submit', handleSubmit);
    }

    var newReqBtn = $('nbpNewRequestBtn');
    if (newReqBtn) {
      newReqBtn.addEventListener('click', resetWizard);
    }

    goToStep(1, false);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
