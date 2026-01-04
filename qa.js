// Dev QA smoke tests for quick verification
// Usage: runSmokeTests(). Results are logged to console and shown in a small overlay.
(function () {
  function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

  function waitForState(timeout = 5000) {
    return new Promise((resolve, reject) => {
      const t0 = Date.now();
      (function check() {
        if (window.STATE && Array.isArray(window.STATE.manhwa) && window.STATE.manhwa.length > 0) return resolve(window.STATE);
        if (Date.now() - t0 > timeout) return reject(new Error('STATE.manhwa not loaded within timeout'));
        setTimeout(check, 100);
      })();
    });
  }

  function qOverlay() {
    let o = document.getElementById('qaOverlay');
    if (o) return o;
    o = document.createElement('div');
    o.id = 'qaOverlay';
    o.style.position = 'fixed';
    o.style.right = '12px';
    o.style.bottom = '12px';
    o.style.zIndex = 99999;
    o.style.padding = '10px 14px';
    o.style.borderRadius = '10px';
    o.style.background = 'rgba(0,0,0,0.7)';
    o.style.color = '#fff';
    o.style.fontSize = '13px';
    o.style.maxWidth = '320px';
    o.style.boxShadow = '0 6px 24px rgba(0,0,0,0.6)';
    o.innerHTML = '<strong>QA: sinov bajarilmagan</strong> <button id="qaReRunBtn" style="margin-left:8px; padding:6px 8px; border-radius:6px; background:#0a84ff; color:#fff; border:none; cursor:pointer; font-size:12px">Rerun</button>';
    document.body.appendChild(o);
    // attach rerun handler (defensive)
    setTimeout(() => {
      const btn = document.getElementById('qaReRunBtn');
      if (btn) btn.onclick = () => { try { if (window.runSmokeTests) window.runSmokeTests(); } catch (e) { console.error('QA rerun failed', e); } };
    }, 300);
    return o;
  }

  async function runSmokeTests() {
    const results = [];
    const overlay = qOverlay();
    overlay.innerHTML = '<strong>QA: running...</strong>';

    try {
      await waitForState(4000);
    } catch (e) {
      const msg = 'DATA LOAD FAIL: ' + e.message;
      console.error(msg);
      overlay.innerHTML = msg;
      results.push({ ok: false, name: 'state load', message: e.message });
      return results;
    }

    const manhwa = window.STATE.manhwa;

    // Test: initial state - Hammasi active and grid shows all
    try {
      const activeChip = document.querySelector('.genre-chip.active');
      const grid = document.getElementById('manhwaGrid');
      const ok = activeChip && activeChip.dataset.genre === 'Hammasi' && grid && grid.childElementCount === manhwa.length;
      results.push({ ok, name: 'initial state - Hammasi & full grid', message: ok ? 'ok' : `active:${activeChip ? activeChip.dataset.genre : 'none'} grid:${grid ? grid.childElementCount : 'no-grid'} total:${manhwa.length}` });
    } catch (e) { results.push({ ok: false, name: 'initial state', message: e.message }); }

    // Test: header search dropdown
    try {
      const input = document.getElementById('headerSearch');
      const headerResults = document.getElementById('headerSearchResults');
      input.value = manhwa[0].title.slice(0, 6);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
      await wait(250);
      const ok = headerResults && headerResults.childElementCount > 0 && !headerResults.hidden;
      results.push({ ok, name: 'header dropdown shows results', message: ok ? `count:${headerResults.childElementCount}` : 'no results or hidden' });
    } catch (e) { results.push({ ok: false, name: 'header dropdown', message: e.message }); }

    // Test: click header result opens detail
    try {
      const headerResults = document.getElementById('headerSearchResults');
      const first = headerResults && headerResults.querySelector('.header-search-card');
      if (first) {
        const title = first.querySelector('.header-search-title') ? first.querySelector('.header-search-title').textContent : first.dataset.slug || '';
        first.click();
        await wait(240);
        const modal = document.getElementById('detailModal');
        const ok = modal && modal.classList.contains('active');
        results.push({ ok, name: 'click header result -> opens detail', message: ok ? `opened:${title}` : 'detail not opened' });
        // close detail
        const closeBtn = document.getElementById('detailCloseBtn');
        if (closeBtn) closeBtn.click();
      } else {
        results.push({ ok: false, name: 'click header result', message: 'no first card' });
      }
    } catch (e) { results.push({ ok: false, name: 'click header result', message: e.message }); }

    // Test: mobile modal open/close
    try {
      openSearchModal();
      await wait(120);
      const modal = document.getElementById('searchModal');
      let ok = modal && modal.classList.contains('active');
      const mobileResults = document.getElementById('searchResults');
      // type a query and ensure results appear inside modal
      const mobileInput = document.getElementById('mobileSearchInput');
      mobileInput.value = manhwa[0].title.slice(0, 6);
      mobileInput.dispatchEvent(new Event('input', { bubbles: true }));
      await wait(200);
      ok = ok && mobileResults && mobileResults.childElementCount > 0;
      closeSearchModal();
      await wait(260);
      const hidden = modal && modal.getAttribute('aria-hidden') === 'true';
      ok = ok && hidden;
      results.push({ ok, name: 'mobile modal open/close & results', message: ok ? `modal-items:${mobileResults ? mobileResults.childElementCount : 0}` : 'modal or results fail' });
    } catch (e) { results.push({ ok: false, name: 'mobile modal', message: e.message }); }

    // Test: genre filters
    try {
      // pick a genre from data
      const sample = manhwa.find(m => Array.isArray(m.genres) && m.genres.length > 0);
      if (!sample) throw new Error('No sample with genres');
      const g = sample.genres[0];
      const chip = Array.from(document.querySelectorAll('.genre-chip')).find(b => (b.dataset.genre || '').toLowerCase() === g.toLowerCase());
      if (!chip) throw new Error('chip not found');

      // current grid count
      const gridBefore = document.getElementById('manhwaGrid');
      const beforeCount = gridBefore ? gridBefore.childElementCount : -1;

      chip.click();
      await wait(220);

      const grid = document.getElementById('manhwaGrid');
      const filtered = getFilteredManhwa('');
      const afterCount = grid ? grid.childElementCount : -1;
      const ok = grid && afterCount === filtered.length && afterCount <= beforeCount;
      results.push({ ok, name: `genre filter (${g})`, message: ok ? `before:${beforeCount} after:${afterCount}` : `grid:${afterCount} vs filtered:${filtered.length}` });

      // toggle off (click same chip) should return to Hammasi
      chip.click();
      await wait(120);
      const active = document.querySelector('.genre-chip.active');
      const gridNow = document.getElementById('manhwaGrid');
      const ok2 = active && active.dataset.genre === 'Hammasi' && gridNow && gridNow.childElementCount === manhwa.length;
      results.push({ ok: ok2, name: `genre toggle back to Hammasi (${g})`, message: ok2 ? 'ok' : `active:${active ? active.dataset.genre : 'none'} grid:${gridNow ? gridNow.childElementCount : 'no-grid'}` });

    } catch (e) { results.push({ ok: false, name: 'genre filter', message: e.message }); }

    // Test: Yangi filter affects new releases
    try {
      const yangi = document.getElementById('yangiChip');
      if (!yangi) throw new Error('yangi chip not found');
      yangi.click();
      await wait(240);
      const track = document.getElementById('newReleasesTrack');
      const ok = track && track.childElementCount > 0;
      const top = window.STATE.newReleases && window.STATE.newReleases[0];
      let match = true;
      if (top && track.firstElementChild) {
        match = track.firstElementChild.querySelector('.top10-card-title') ? track.firstElementChild.querySelector('.top10-card-title').textContent === top.title : true;
      }
      results.push({ ok: ok && match, name: 'Yangi filter & slider', message: ok ? `items:${track.childElementCount}` : 'no items in slider' });
      // reset
      document.querySelectorAll('.genre-chip').forEach(b => b.classList.remove('active'));
      document.querySelector('.genre-chip[data-genre="Hammasi"]').classList.add('active');
      STATE.activeGenre = 'Hammasi';
      updateNewReleasesView();
    } catch (e) { results.push({ ok: false, name: 'Yangi filter', message: e.message }); }

    // Test: detail -> read
    try {
      const sample = window.STATE.manhwa[0];
      if (!sample) throw new Error('no manhwa sample');
      openDetail(sample);
      await wait(200);
      const readBtn = document.getElementById('detailReadBtn');
      if (!readBtn) throw new Error('readBtn not found');
      readBtn.click();
      await wait(400);
      const readerOverlay = document.getElementById('readerOverlay');
      const ok = readerOverlay && readerOverlay.classList.contains('active');
      results.push({ ok, name: 'detail -> read opens reader', message: ok ? 'ok' : 'reader not opened' });
      // close reader
      if (typeof closeReader === 'function') closeReader();
    } catch (e) { results.push({ ok: false, name: 'detail->read', message: e.message }); }

    // Test: top10 smooth scroll - detect big jumps (should be continuous)
    try {
      const track = document.getElementById('top10Track');
      const cardWidth = 180 + 20;
      if (!track) throw new Error('top10 track not found');
      const samples = [];
      for (let i = 0; i < 6; i++) {
        const t = track.style.transform || '';
        const m = t.match(/translateX\(-?([0-9\.]+)/);
        const v = m ? parseFloat(m[1]) : null;
        samples.push(v);
        await wait(300);
      }
      let bigJump = false;
      for (let i = 1; i < samples.length; i++) {
        if (samples[i] == null || samples[i - 1] == null) continue;
        const delta = Math.abs(samples[i] - samples[i - 1]);
        if (delta > cardWidth * 0.9) bigJump = true;
      }
      const ok = !bigJump;
      results.push({ ok, name: 'top10 continuous scroll (no big jumps)', message: ok ? 'ok' : 'big jump detected' });
    } catch (e) { results.push({ ok: false, name: 'top10 scroll', message: e.message }); }

    // Summarize
    const okCount = results.filter(r => r.ok).length;
    overlay.innerHTML = `<strong>QA: ${okCount}/${results.length} pass</strong><br>` + results.map(r => `<div style="opacity:${r.ok ? 0.8 : 1}; color:${r.ok ? '#9f9' : '#faa'}">${r.name}: ${r.ok ? 'OK' : 'FAIL'} ${r.message ? '- ' + r.message : ''}</div>`).join('') + `<div style="margin-top:8px"><button id="qaReRunBtn2" style="padding:6px 8px; border-radius:6px; background:#0a84ff; color:#fff; border:none; cursor:pointer; font-size:12px">Rerun</button></div>`;
    // bind rerun
    setTimeout(() => {
      const b = document.getElementById('qaReRunBtn2');
      if (b) b.onclick = () => { try { if (window.runSmokeTests) window.runSmokeTests(); } catch (e) { console.error('QA rerun failed', e); } };
    }, 50);
    console.table(results);
    return results;
  }

  window.runSmokeTests = runSmokeTests;
  window.showQADebug = qOverlay;

  // Auto-run QA on localhost for developer convenience
  document.addEventListener('DOMContentLoaded', () => {
    if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      setTimeout(() => {
        try {
          runSmokeTests();
        } catch (e) {
          console.error('Auto QA run failed:', e);
        }
      }, 800);
    }
  });
})();
