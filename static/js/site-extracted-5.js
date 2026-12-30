    let _heroAiHistory = [];

    function _escapeHeroHtml(s) {
      return String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function openHeroAiModal() {
      const overlay = document.getElementById('heroAiModalOverlay');
      if (overlay) {
        overlay.style.display = 'flex';
        document.body.style.overflow = 'hidden';
      }
    }

    function closeHeroAiModal() {
      const overlay = document.getElementById('heroAiModalOverlay');
      if (overlay) {
        overlay.style.display = 'none';
        document.body.style.overflow = '';
      }
    }

    window.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') closeHeroAiModal();
    });

    function quickHeroAiSearch(queryText) {
      const input = document.getElementById('heroAiQueryInput');
      if (input) input.value = queryText;
      _heroAiHistory = [];
      handleHeroAiSearch(queryText, false);
    }

    function sendHeroAiFollowUp() {
      const fInput = document.getElementById('heroAiFollowUpInput');
      if (!fInput) return;
      const q = (fInput.value || '').trim();
      if (!q) {
        fInput.focus();
        return;
      }
      fInput.value = '';
      handleHeroAiSearch(q, true);
    }
    window.sendHeroAiFollowUp = sendHeroAiFollowUp;
    window.handleHeroAiSearch = handleHeroAiSearch;

    function renderHeroAiMarkdown(text) {
      if (!text || typeof text !== 'string') return '';
      let str = text.trim();

      // 1. Strip code block wrappers
      str = str.replace(/^```(?:markdown|md)?\s*/gi, '');
      str = str.replace(/\s*```$/g, '');
      str = str.replace(/```/g, '');

      // 2. Fix collapsed table rows where rows were concatenated with ||
      str = str.replace(/\|\s*\|/g, '|\n|');

      // 3. Fix common language and typo glitches
      str = str.replace(/Altıncında\b/g, 'Altındaki');
      str = str.replace(/Fiyat\/Eğeri\b/gi, 'Fiyat / Değer');
      str = str.replace(/Peysaj\b/gi, 'Peyzaj');
      str = str.replace(/\|\s*\/\s*\|/g, '| Ankara |');

      // 4. Split into lines to extract tables and blocks cleanly
      const lines = str.split('\n');
      let outHtml = '';
      let inTable = false;
      let tableRows = [];

      function renderCurrentTable() {
        if (!tableRows.length) return '';
        let tHtml = '<div class="hero-ai-table-wrap"><table class="hero-ai-table">';
        let hasHeader = false;
        if (tableRows.length >= 2 && tableRows[1].every(c => /^[-:\s]+$/.test(c))) {
          hasHeader = true;
        }

        tableRows.forEach((row, rIdx) => {
          if (hasHeader && rIdx === 1) return; // skip delimiter row
          const isHeader = hasHeader && rIdx === 0;
          tHtml += '<tr>';
          row.forEach(cell => {
            const tag = isHeader ? 'th' : 'td';
            tHtml += `<${tag}>${formatInline(cell)}</${tag}>`;
          });
          tHtml += '</tr>';
        });
        tHtml += '</table></div>';
        tableRows = [];
        return tHtml;
      }

      function formatInline(txt) {
        if (!txt) return '';
        let t = _escapeHeroHtml(txt.trim());
        // Bold
        t = t.replace(/\*\*([^\*]+)\*\*/g, '<strong style="color:var(--gold-light);">$1</strong>');
        // Italic (*...* and _..._)
        t = t.replace(/\*([^\*]+)\*/g, '<em>$1</em>');
        t = t.replace(/(^|[\s(])_([^_]+)_(?=[\s.,!?:;)]|$)/g, '$1<em>$2</em>');
        // Markdown Links [Label](url)
        t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, (match, label, url) => {
          if (url.includes('wa.me') || label.includes('0532') || label.includes('WhatsApp')) {
            return `<a href="${url}" target="_blank" rel="noopener" class="ai-wa-cta"><i class="fab fa-whatsapp" style="color:#25D366;"></i> ${label}</a>`;
          }
          return `<a href="${url}" target="_blank" rel="noopener" style="color:var(--gold); font-weight:700; text-decoration:underline;">${label}</a>`;
        });
        // Standalone phone number (only when not already inside an anchor tag)
        if (!t.includes('class="ai-wa-cta"')) {
          t = t.replace(/\b0532\s*451\s*40\s*08\b/g, '<a href="https://wa.me/905324514008?text=' + encodeURIComponent('Merhaba Yiğit Bey, Nexa AI arama sonucu hakkında görüşmek istiyorum.') + '" target="_blank" rel="noopener" class="ai-wa-cta"><i class="fab fa-whatsapp" style="color:#25D366;"></i> 0532 451 40 08</a>');
        }
        return t;
      }

      for (let i = 0; i < lines.length; i++) {
        let line = lines[i].trim();

        // Check if line is a table row
        if (line.startsWith('|') && line.endsWith('|')) {
          inTable = true;
          const cells = line.slice(1, -1).split('|').map(c => c.trim());
          tableRows.push(cells);
          continue;
        } else if (inTable) {
          outHtml += renderCurrentTable();
          inTable = false;
        }

        if (!line) {
          outHtml += '<div style="height:6px;"></div>';
          continue;
        }

        // Headings
        if (line.startsWith('### ')) {
          outHtml += `<h4 style="color:var(--gold-light); margin:14px 0 6px; font-size:15px; font-weight:700;">${formatInline(line.slice(4))}</h4>`;
        } else if (line.startsWith('## ')) {
          outHtml += `<h3 style="color:var(--gold); margin:16px 0 8px; font-size:16.5px; font-weight:700; font-family:'Playfair Display',serif;">${formatInline(line.slice(3))}</h3>`;
        } else if (line.startsWith('# ')) {
          outHtml += `<h2 style="color:var(--white); margin:18px 0 10px; font-size:18px; font-weight:700; font-family:'Playfair Display',serif;">${formatInline(line.slice(2))}</h2>`;
        } else if (/^[-—]{3,}$/.test(line)) {
          outHtml += '<div style="height:1px; background:linear-gradient(90deg, transparent, rgba(212,175,55,0.4), transparent); margin:12px 0;"></div>';
        } else if (/^[-•*]\s+/.test(line)) {
          const itemText = line.replace(/^[-•*]\s+/, '');
          outHtml += `<div style="display:flex; gap:8px; margin:4px 0; align-items:baseline;"><i class="fas fa-check" style="color:var(--gold); font-size:11px; flex-shrink:0;"></i><span>${formatInline(itemText)}</span></div>`;
        } else {
          outHtml += `<p style="margin:4px 0 8px; line-height:1.55;">${formatInline(line)}</p>`;
        }
      }

      if (inTable) {
        outHtml += renderCurrentTable();
      }

      return outHtml;
    }

    async function handleHeroAiSearch(overrideQuery, isFollowUp) {
      const input = document.getElementById('heroAiQueryInput');
      let query = (overrideQuery || (input ? input.value : '')).trim();

      if (!query) {
        if (input) {
          input.focus();
          input.classList.add('input-attention-shake');
          setTimeout(() => input.classList.remove('input-attention-shake'), 600);
        }
        query = "Ankara Çankaya ve Beytepe lüks projeler";
      }

      if (!isFollowUp) {
        _heroAiHistory = [];
      }

      openHeroAiModal();

      const loadingEl = document.getElementById('heroAiLoading');
      const resultWrapEl = document.getElementById('heroAiResultContent');
      const resTextEl = document.getElementById('heroAiResText');
      const prjGridEl = document.getElementById('heroAiPrjGrid');
      const threadEl = document.getElementById('heroAiThread');

      if (loadingEl) loadingEl.style.display = 'block';
      if (resultWrapEl) resultWrapEl.style.display = 'none';
      if (resTextEl) resTextEl.innerHTML = '';
      if (prjGridEl) prjGridEl.innerHTML = '';

      try {
        const response = await fetch('/api/nexa-ai-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: query, history: _heroAiHistory.slice(-8) })
        });

        const data = await response.json();

        if (!data || !data.success) {
          throw new Error(data?.response || 'Analiz yanıtı alınamadı.');
        }

        _heroAiHistory.push({ role: 'user', text: query });
        _heroAiHistory.push({ role: 'assistant', text: (data.response || '').slice(0, 600) });
        if (_heroAiHistory.length > 12) _heroAiHistory = _heroAiHistory.slice(-12);

        if (threadEl) {
          if (_heroAiHistory.length > 2) {
            const pastQs = _heroAiHistory.filter(h => h.role === 'user').slice(0, -1);
            threadEl.style.display = 'block';
            threadEl.innerHTML = '<div style="font-size:11.5px; color:#94a3b8;"><i class="fas fa-history" style="color:var(--gold); margin-right:6px;"></i>Önceki sorular: ' +
              pastQs.map(h => `<span style="background:rgba(212,175,55,0.12); color:var(--gold-light); padding:2px 8px; border-radius:8px; margin-right:6px; display:inline-block;">${_escapeHeroHtml(h.text)}</span>`).join('') +
              '</div>';
          } else {
            threadEl.style.display = 'none';
            threadEl.innerHTML = '';
          }
        }

        if (resTextEl) resTextEl.innerHTML = renderHeroAiMarkdown(data.response || '');

        // Render matched projects
        const projects = data.projects || [];
        if (projects.length > 0 && prjGridEl) {
          prjGridEl.innerHTML = projects.map(p => {
            const thumb = p.media?.thumbnail_url || '/static/images/hero_bg.jpg';
            const price = p.price_display || 'Fiyat Teklifi Alın';
            const region = p.region || 'Ankara';
            const matchScore = p.match_percent || 95;
            const waUrl = 'https://wa.me/905324514008?text=' + encodeURIComponent('Merhaba Yiğit Bey, ' + p.title + ' projesi hakkında detaylı bilgi ve yatırım analizi almak istiyorum.');

            return `
              <div class="ai-prj-card">
                <div style="position:relative; width:100%; height:130px; border-radius:12px; overflow:hidden; background:#070d18;">
                  <img src="${thumb}" alt="${p.title}" style="width:100%; height:100%; object-fit:cover;" onerror="this.src='/static/images/hero_bg.jpg'">
                  <span style="position:absolute; top:8px; right:8px; background:rgba(7,13,24,0.85); border:1px solid var(--gold); color:var(--gold); font-size:10.5px; font-weight:700; padding:2px 8px; border-radius:8px; backdrop-filter:blur(6px);">
                    <i class="fas fa-sparkles" style="font-size:9px;"></i> %${matchScore} Uyum
                  </span>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-top:8px;">
                  <h4 class="ai-prj-title">${p.title}</h4>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; color:var(--gold-light); margin:4px 0;">
                  <span><i class="fas fa-map-marker-alt"></i> ${region}</span>
                  <span style="font-weight:700; color:#fff;">${price}</span>
                </div>
                <p style="font-size:12px; color:#cbd5e1; line-height:1.4; margin:4px 0 10px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">
                  ${p.summary || p.rationale || 'Coldwell Banker VIP güvencesiyle sunulan elit proje.'}
                </p>
                <div style="display:flex; gap:8px; margin-top:auto;">
                  <a href="${waUrl}" target="_blank" style="flex:1; background:linear-gradient(135deg, rgba(201,164,92,0.25), rgba(201,164,92,0.08)); border:1px solid var(--gold); color:var(--gold); border-radius:10px; padding:8px 12px; font-size:12px; font-weight:700; text-align:center; text-decoration:none; display:flex; align-items:center; justify-content:center; gap:6px; transition:all 0.2s;">
                    <i class="fab fa-whatsapp"></i> Özel Sunum İste
                  </a>
                  <a href="#portfolio" onclick="closeHeroAiModal(); if(typeof filterPortfolioByDistrict === 'function') filterPortfolioByDistrict('${region}');" title="Portföyde İncele" style="background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.18); color:#f8fafc; border-radius:10px; padding:8px 12px; font-size:12px; text-decoration:none; display:flex; align-items:center; justify-content:center; transition:all 0.2s;">
                    <i class="fas fa-external-link-alt"></i>
                  </a>
                </div>
              </div>
            `;
          }).join('');
        } else if (prjGridEl) {
          prjGridEl.innerHTML = `
            <div style="background:rgba(255,255,255,0.03); border:1px dashed rgba(212,175,55,0.3); border-radius:14px; padding:18px; text-align:center;">
              <p style="font-size:13px; color:var(--gray-light); margin-bottom:12px;">Aradığınız bütçe ve kriterlere özel VIP portföy havuzumuzdan anında özel liste hazırlayalım.</p>
              <a href="https://wa.me/905324514008?text=${encodeURIComponent('Merhaba Yiğit Bey, ' + query + ' kriterlerime uygun VIP portföy önerilerinizi almak istiyorum.')}" target="_blank" style="display:inline-flex; align-items:center; gap:8px; background:var(--gold); color:#0a1628; padding:8px 16px; border-radius:20px; font-size:12.5px; font-weight:700; text-decoration:none;">
                <i class="fab fa-whatsapp"></i> Yiğit Narin'e Danışın
              </a>
            </div>
          `;
        }

        if (loadingEl) loadingEl.style.display = 'none';
        if (resultWrapEl) {
          resultWrapEl.style.display = 'block';
          resultWrapEl.style.animation = 'fadeIn 0.3s ease';
        }

      } catch (err) {
        console.error('Hero AI Search Error:', err);
        if (loadingEl) loadingEl.style.display = 'none';
        if (resultWrapEl) resultWrapEl.style.display = 'block';
        if (resTextEl) {
          resTextEl.innerHTML = `
            <div style="color:#f87171; margin-bottom:8px;"><i class="fas fa-exclamation-circle"></i> Analiz tamamlanamadı.</div>
            <p style="font-size:13px; color:#cbd5e1; margin-bottom:12px;">Yatırım asistanımız kısa süreliğine yoğunluk yaşıyor olabilir. Doğrudan portföy yöneticimiz Yiğit Narin ile görüşebilirsiniz.</p>
            <a href="https://wa.me/905324514008?text=${encodeURIComponent('Merhaba Yiğit Bey, web sitenizdeki ' + query + ' aramam hakkında görüşmek istiyorum.')}" target="_blank" style="display:inline-flex; align-items:center; gap:8px; background:var(--gold); color:#0a1628; padding:8px 16px; border-radius:20px; font-size:12.5px; font-weight:700; text-decoration:none;">
              <i class="fab fa-whatsapp"></i> WhatsApp'tan Bilgi Al
            </a>
          `;
        }
      }
    }
