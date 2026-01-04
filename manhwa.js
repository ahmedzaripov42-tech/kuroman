/* ===============================
   KUROMAN - MANHWA LOGIC
   Render, Filter, Slider
================================ */

// ===== FORMAT FUNCTIONS =====
function formatViews(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(0) + 'K';
  return n.toString();
}

// ===== DATA YUKLASH =====
async function loadManhwa() {
  try {
    const res = await fetch('data/manhwa.json');
    const data = await res.json();
    STATE.manhwa = data;
    
    // TOP-3 va TOP-10 ni tanlash
    STATE.top3 = [...data]
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 3);
    
    STATE.top10 = [...data]
      .sort((a, b) => b.views - a.views)
      .slice(0, 10);

    // Precompute new releases early so UI updates relying on it work immediately
    (function computeNewReleases() {
      let itemsWithDates = [...data].filter(m => m.date_added || m.created_at);
      if (itemsWithDates.length > 0) {
        itemsWithDates.sort((a, b) => new Date(b.date_added || b.created_at) - new Date(a.date_added || a.created_at));
        STATE.newReleases = itemsWithDates;
      } else {
        // Fallback: show last added items (tail of array)
        STATE.newReleases = [...data].slice(-15).reverse();
      }
    })();

    initTop3Slider();
    renderTop10();
    renderNewReleases();
    renderGrid(data);
    initFilters();
  } catch (e) {
    console.error('Ma\'lumotlar yuklanmadi:', e);
  }
}

// ===== TOP-3 SLIDER =====
function initTop3Slider() {
  const track = document.getElementById('top3Track');
  const dots = document.getElementById('top3Dots');
  
  if (!track || STATE.top3.length === 0) return;
  
  track.innerHTML = '';
  dots.innerHTML = '';
  
  STATE.top3.forEach((manhwa, index) => {
    // Slide
    const slide = document.createElement('div');
    slide.className = 'top3-slide';
    slide.style.backgroundImage = `url('${manhwa.cover}')`;
    
    const info = document.createElement('div');
    info.className = 'top3-info';
    info.innerHTML = `
      <h2 class="top3-title">${manhwa.title}</h2>
      <div class="top3-meta">
        <span>⭐ ${manhwa.rating}</span>
        <span>👁 ${formatViews(manhwa.views)}</span>
      </div>
    `;
    
    slide.appendChild(info);
    track.appendChild(slide);
    
    // Dot
    const dot = document.createElement('div');
    dot.className = `top3-dot ${index === 0 ? 'active' : ''}`;
    dot.onclick = () => goToSlide(index);
    dots.appendChild(dot);
  });
  
  // Orqa fon
  updateBackground(STATE.top3[0].cover);
  
  // Avtomatik o'zgarish
  setInterval(() => {
    STATE.currentSlide = (STATE.currentSlide + 1) % STATE.top3.length;
    goToSlide(STATE.currentSlide);
  }, 5000);
}

function goToSlide(index) {
  STATE.currentSlide = index;
  const track = document.getElementById('top3Track');
  const dots = document.querySelectorAll('.top3-dot');
  const current = STATE.top3[index];
  
  if (track) {
    track.style.transform = `translateX(-${index * 100}%)`;
  }
  
  dots.forEach((dot, i) => {
    dot.classList.toggle('active', i === index);
  });
  
  updateBackground(current.cover);
}

function updateBackground(coverUrl) {
  document.body.style.backgroundImage = `
    radial-gradient(circle at 20% 50%, rgba(125, 211, 252, 0.1) 0%, transparent 50%),
    radial-gradient(circle at 80% 80%, rgba(167, 139, 250, 0.1) 0%, transparent 50%),
    url('${coverUrl}')
  `;
  document.body.style.backgroundSize = 'cover, cover, cover';
  document.body.style.backgroundPosition = 'center, center, center';
  document.body.style.backgroundAttachment = 'fixed, fixed, fixed';
}

// Slider navigatsiya
document.addEventListener('DOMContentLoaded', () => {
  const prevBtn = document.getElementById('top3Prev');
  const nextBtn = document.getElementById('top3Next');
  
  if (prevBtn) {
    prevBtn.onclick = () => {
      STATE.currentSlide = (STATE.currentSlide - 1 + STATE.top3.length) % STATE.top3.length;
      goToSlide(STATE.currentSlide);
    };
  }
  
  if (nextBtn) {
    nextBtn.onclick = () => {
      STATE.currentSlide = (STATE.currentSlide + 1) % STATE.top3.length;
      goToSlide(STATE.currentSlide);
    };
  }
});

// ===== TOP-10 RENDER (INFINITE SLIDER) =====
let top10ScrollPosition = 0;
let top10RafId = null;
let top10Pos = 0; // px

function renderTop10() {
  const track = document.getElementById('top10Track');
  if (!track || STATE.top10.length === 0) return;
  
  track.innerHTML = '';
  
  // Infinite loop uchun kartalarni 3 marta takrorlaymiz
  const repeatedManhwa = [...STATE.top10, ...STATE.top10, ...STATE.top10];
  
  repeatedManhwa.forEach((manhwa, index) => {
    const card = document.createElement('div');
    card.className = 'top10-card';
    card.style.backgroundImage = `url('${manhwa.cover}')`;
    card.onclick = () => showDetail(manhwa);
    card.style.flex = '0 0 180px';
    
    const info = document.createElement('div');
    info.className = 'top10-card-info';
    info.innerHTML = `
      <div class="top10-card-title">${manhwa.title}</div>
      <div class="top10-card-rating">⭐ ${manhwa.rating}</div>
    `;
    
    card.appendChild(info);
    track.appendChild(card);
  });
  
  // Birinchi to'liq set ga scroll qilamiz (center position)
  const cardWidth = 180 + 20; // card width + gap
  top10Pos = STATE.top10.length * cardWidth;
  track.style.transform = `translateX(-${top10Pos}px)`;
  
  startTop10SmoothScroll(cardWidth, 50); // 50px/sec default smooth speed
  initTop10Navigation();
}

function startTop10SmoothScroll(cardWidth, speed = 40) {
  // stop existing
  stopTop10SmoothScroll();
  const track = document.getElementById('top10Track');
  if (!track || !STATE.top10 || STATE.top10.length === 0) return;
  const count = STATE.top10.length;
  const totalWidth = count * cardWidth * 3;
  let last = performance.now();

  function step(now) {
    const dt = (now - last) / 1000;
    last = now;
    top10Pos += speed * dt;

    // If we've moved into the last repeated set, wrap back by one set to keep position within middle range
    if (top10Pos >= count * cardWidth * 2) {
      top10Pos -= count * cardWidth;
    }

    track.style.transform = `translateX(-${top10Pos}px)`;
    top10RafId = requestAnimationFrame(step);
  }

  top10RafId = requestAnimationFrame(step);
}

function stopTop10SmoothScroll() {
  if (top10RafId) {
    cancelAnimationFrame(top10RafId);
    top10RafId = null;
  }
}

function initTop10Navigation() {
  const prevBtn = document.getElementById('top10Prev');
  const nextBtn = document.getElementById('top10Next');
  const track = document.getElementById('top10Track');
  if (!track || !STATE.top10 || STATE.top10.length === 0) return;
  const cardWidth = 180 + 20;
  const count = STATE.top10.length;

  // helper to wrap position into middle range
  function wrapPos(pos) {
    const min = count * cardWidth;
    const max = count * cardWidth * 2 - 1;
    if (pos < min) return pos + count * cardWidth;
    if (pos > max) return pos - count * cardWidth;
    return pos;
  }

  if (prevBtn) prevBtn.onclick = () => {
    stopTop10SmoothScroll();
    let newPos = top10Pos - cardWidth;
    newPos = wrapPos(newPos);
    track.style.transition = 'transform 0.45s var(--easing-soft)';
    track.style.transform = `translateX(-${newPos}px)`;
    top10Pos = newPos;
    setTimeout(() => {
      track.style.transition = 'none';
      startTop10SmoothScroll(cardWidth, 50);
    }, 460);
  };

  if (nextBtn) nextBtn.onclick = () => {
    stopTop10SmoothScroll();
    let newPos = top10Pos + cardWidth;
    newPos = wrapPos(newPos);
    track.style.transition = 'transform 0.45s var(--easing-soft)';
    track.style.transform = `translateX(-${newPos}px)`;
    top10Pos = newPos;
    setTimeout(() => {
      track.style.transition = 'none';
      startTop10SmoothScroll(cardWidth, 50);
    }, 460);
  };
}

function renderNewReleases() {
  const track = document.getElementById('newReleasesTrack');
  if (!track) return;
  track.innerHTML = '';

  // Prefer precomputed STATE.newReleases, fallback to STATE.manhwa tail
  let items = Array.isArray(STATE.newReleases) ? [...STATE.newReleases] : [];
  if ((!items || items.length === 0) && Array.isArray(STATE.manhwa)) {
    items = [...STATE.manhwa].slice(-15).reverse();
  }

  if (!items || items.length === 0) {
    console.debug('renderNewReleases: no items found - STATE.manhwa length:', Array.isArray(STATE.manhwa) ? STATE.manhwa.length : 'no-manwhas');
    track.innerHTML = '<div style="padding:20px; opacity:0.6;">Yangi qo\'yilganlar mavjud emas</div>';
    return;
  }

  // for infinite scroll, repeat 3x
  const repeated = [...items, ...items, ...items];
  repeated.forEach((manhwa, index) => {
    const card = document.createElement('div');
    card.className = 'top10-card';
    card.style.backgroundImage = `url('${manhwa.cover}')`;
    card.onclick = () => showDetail(manhwa);
    card.style.flex = '0 0 220px';

    const info = document.createElement('div');
    info.className = 'top10-card-info';
    info.innerHTML = `
      <div class="top10-card-title">${manhwa.title}</div>
      <div class="top10-card-rating">⭐ ${manhwa.rating}</div>
    `;

    card.appendChild(info);
    track.appendChild(card);
  });

  // initial scroll position
  const cardWidth = 220 + 18; // card + gap
  window.newRelScrollPosition = items.length * cardWidth;
  track.style.transform = `translateX(-${window.newRelScrollPosition}px)`;

  initNewReleasesAutoScroll(items.length, cardWidth);
  initNewReleasesNavigation(items.length, cardWidth);
}

let newRelAutoInterval = null;
function initNewReleasesAutoScroll(count, cardWidth) {
  const track = document.getElementById('newReleasesTrack');
  if (!track) return;
  if (newRelAutoInterval) clearInterval(newRelAutoInterval);

  newRelAutoInterval = setInterval(() => {
    window.newRelScrollPosition += cardWidth;
    track.style.transition = 'transform 0.6s var(--easing-soft)';
    track.style.transform = `translateX(-${window.newRelScrollPosition}px)`;

    const totalWidth = count * cardWidth * 3;
    if (window.newRelScrollPosition >= totalWidth - cardWidth) {
      setTimeout(() => {
        track.style.transition = 'none';
        window.newRelScrollPosition = count * cardWidth;
        track.style.transform = `translateX(-${window.newRelScrollPosition}px)`;
      }, 600);
    }
  }, 3500);
}

function initNewReleasesNavigation(count, cardWidth) {
  const prevBtn = document.getElementById('newRelPrev');
  const nextBtn = document.getElementById('newRelNext');
  const track = document.getElementById('newReleasesTrack');
  if (!track) return;

  if (prevBtn) {
    prevBtn.onclick = () => {
      window.newRelScrollPosition = Math.max(0, window.newRelScrollPosition - cardWidth * 3);
      track.style.transition = 'transform 0.5s var(--easing-soft)';
      track.style.transform = `translateX(-${window.newRelScrollPosition}px)`;
      if (window.newRelScrollPosition < count * cardWidth) {
        setTimeout(() => {
          track.style.transition = 'none';
          window.newRelScrollPosition = count * cardWidth * 2;
          track.style.transform = `translateX(-${window.newRelScrollPosition}px)`;
        }, 500);
      }
    };
  }

  if (nextBtn) {
    nextBtn.onclick = () => {
      window.newRelScrollPosition += cardWidth * 3;
      track.style.transition = 'transform 0.5s var(--easing-soft)';
      track.style.transform = `translateX(-${window.newRelScrollPosition}px)`;
      const totalWidth = count * cardWidth * 3;
      if (window.newRelScrollPosition >= totalWidth - cardWidth) {
        setTimeout(() => {
          track.style.transition = 'none';
          window.newRelScrollPosition = count * cardWidth;
          track.style.transform = `translateX(-${window.newRelScrollPosition}px)`;
        }, 500);
      }
    };
  }

  // Ensure auto-scroll restarts when navigation is used
  if (typeof initNewReleasesAutoScroll === 'function') {
    try { initNewReleasesAutoScroll(count, cardWidth); } catch (e) { console.error('restart new releases auto-scroll failed', e); }
  }
}

// ===== GRID RENDER =====
function renderGrid(manhwaList) {
  const grid = document.getElementById('manhwaGrid');
  if (!grid) return;
  
  grid.innerHTML = '';
  
  if (manhwaList.length === 0) {
    grid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; opacity: 0.6; padding: 40px;">Manhwa topilmadi</div>';
    return;
  }
  
  manhwaList.forEach(manhwa => {
    const card = document.createElement('div');
    card.className = 'manhwa-card';
    card.style.backgroundImage = `url('${manhwa.cover}')`;
    card.onclick = () => showDetail(manhwa);
    
    const info = document.createElement('div');
    info.className = 'manhwa-card-info';
    info.innerHTML = `
      <div class="manhwa-card-title">${manhwa.title}</div>
      <div class="manhwa-card-meta">
        <span>⭐ ${manhwa.rating}</span>
        <span>👁 ${formatViews(manhwa.views)}</span>
      </div>
    `;
    
    card.appendChild(info);
    grid.appendChild(card);
  });
}

// ===== FILTERS =====
function applyFilters() {
  let filtered = Array.isArray(STATE.manhwa) ? [...STATE.manhwa] : [];
  
  // Smart 'Yangi' filter shows newest items
  if (STATE.activeGenre === 'Yangi') {
    filtered = filtered.sort((a, b) => new Date(b.date_added || b.created_at) - new Date(a.date_added || a.created_at));
  } else if (STATE.activeGenre && STATE.activeGenre !== 'Hammasi') {
    filtered = filtered.filter(m => Array.isArray(m.genres) && m.genres.some(g => (g || '').toLowerCase() === STATE.activeGenre.toLowerCase()));
  }
  
  // Qidiruv
  if (STATE.search) {
    const q = STATE.search.toLowerCase();
    filtered = filtered.filter(m => (m.title || '').toLowerCase().includes(q));
  }
  
  renderGrid(filtered);
}

// Small utility: debounce to prevent spamming on fast input
function debounce(fn, wait = 150) {
  let t;
  return function (...args) {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), wait);
  };
}

function getFilteredManhwa(query = '') {
  const q = (query || '').trim().toLowerCase();
  let filtered = Array.isArray(STATE.manhwa) ? [...STATE.manhwa] : [];

  // Smart 'Yangi' filter (not a genre) - returns newest items
  if (STATE.activeGenre === 'Yangi') {
    filtered = filtered.sort((a, b) => new Date(b.date_added || b.created_at) - new Date(a.date_added || a.created_at));
    if (q) filtered = filtered.filter(m => (m.title || '').toLowerCase().includes(q));
    return filtered;
  }

  if (STATE.activeGenre && STATE.activeGenre !== 'Hammasi') {
    filtered = filtered.filter(m => Array.isArray(m.genres) && m.genres.some(g => (g || '').toLowerCase() === STATE.activeGenre.toLowerCase()));
  }
  if (q) {
    filtered = filtered.filter(m => (m.title || '').toLowerCase().includes(q));
  }
  return filtered;
}

// Helper: open detail by slug or title
function showDetailBySlug(slugOrTitle) {
  if (!slugOrTitle) return;
  const found = STATE.manhwa && STATE.manhwa.find(m => (m.slug === slugOrTitle) || (m.title === slugOrTitle));
  if (found) showDetail(found);
}

// Render search results into a container (used by mobile fullscreen search)
function renderHeaderSearchResults(container, query = '') {
  if (!container) return;
  const q = (query || STATE.search || '').trim();

  // hide when empty
  if (!q) {
    container.innerHTML = '';
    container.hidden = true;
    return;
  }

  const results = getFilteredManhwa(q);
  container.innerHTML = '';

  if (results.length === 0) {
    container.innerHTML = '<div style="opacity:0.6; padding:12px; text-align:center; grid-column: 1/-1;">Natija topilmadi</div>';
    return;
  }

  results.slice(0, 12).forEach(manhwa => {
    const card = document.createElement('div');
    card.className = 'header-search-card';
    card.tabIndex = 0;
    card.dataset.slug = manhwa.slug || manhwa.title;

    card.onclick = () => {
      // open by slug to be robust
      showDetailBySlug(card.dataset.slug);
      // hide dropdown and set header input
      const headerInput = document.getElementById('headerSearch');
      if (headerInput) headerInput.value = manhwa.title;
      container.hidden = true;
    };

    card.onkeydown = (e) => {
      if (e.key === 'Enter') card.click();
      if (e.key === 'Escape') {
        container.hidden = true;
        const headerInput = document.getElementById('headerSearch');
        if (headerInput) headerInput.focus();
      }
      if (e.key === 'ArrowDown') {
        const next = e.target.nextElementSibling;
        if (next) next.focus();
      }
      if (e.key === 'ArrowUp') {
        const prev = e.target.previousElementSibling;
        if (prev) prev.focus();
        else {
          const headerInput = document.getElementById('headerSearch');
          if (headerInput) headerInput.focus();
        }
      }
    };

    const thumb = document.createElement('div');
    thumb.className = 'header-search-thumb';
    thumb.style.backgroundImage = `url('${manhwa.cover}')`;

    const title = document.createElement('div');
    title.className = 'header-search-title';
    title.textContent = manhwa.title;

    const meta = document.createElement('div');
    meta.className = 'header-search-meta';
    meta.textContent = `⭐ ${manhwa.rating} • 👁 ${formatViews(manhwa.views)}`;

    card.appendChild(thumb);
    card.appendChild(title);
    card.appendChild(meta);
    container.appendChild(card);
  });

  // Show container
  container.hidden = false;
}

// Mobile / modal search results renderer
function renderSearchResults(container, query = '') {
  try {
    if (!container) return;
    const q = (query || STATE.search || '').trim();
    container.innerHTML = '';

    // No query: friendly placeholder
    if (!q) {
      container.innerHTML = '<div style="opacity:0.6; padding:12px; text-align:center;">Iltimos, so\'rov kiriting</div>';
      return;
    }

    const results = getFilteredManhwa(q);
    if (!results || results.length === 0) {
      container.innerHTML = '<div style="opacity:0.6; padding:12px; text-align:center;">Natija topilmadi</div>';
      return;
    }

    // Render list (mobile-friendly)
    results.slice(0, 50).forEach(manhwa => {
      const card = document.createElement('div');
      card.className = 'search-card';
      card.tabIndex = 0;
      card.onclick = () => {
        showDetail(manhwa);
        closeSearchModal();
      };
      card.onkeydown = (e) => {
        if (e.key === 'Enter') card.click();
        if (e.key === 'Escape') closeSearchModal();
      };

      const thumb = document.createElement('div');
      thumb.className = 'search-card-thumb';
      thumb.style.backgroundImage = `url('${manhwa.cover}')`;

      const body = document.createElement('div');
      body.className = 'search-card-body';

      const title = document.createElement('div');
      title.className = 'search-card-title';
      title.textContent = manhwa.title || '';

      const meta = document.createElement('div');
      meta.className = 'search-card-meta';
      meta.textContent = `⭐ ${manhwa.rating || 0} • 👁 ${formatViews(manhwa.views || 0)}`;

      body.appendChild(title);
      body.appendChild(meta);

      card.appendChild(thumb);
      card.appendChild(body);

      container.appendChild(card);
    });
  } catch (e) {
    console.error('renderSearchResults error:', e);
  }
}

function openSearchModal() {
  const modal = document.getElementById('searchModal');
  const input = document.getElementById('mobileSearchInput');
  const results = document.getElementById('searchResults');
  const headerInput = document.getElementById('headerSearch');
  if (modal) {
    modal.classList.add('active');
    modal.classList.add('enter');
    modal.setAttribute('aria-hidden', 'false');
    // Sync value from header search if present
    if (headerInput && input) input.value = headerInput.value || '';
    if (input) {
      input.focus();
      input.select();
    }
    // Initial render
    renderSearchResults(results);
    setTimeout(() => modal.classList.remove('enter'), 320);
  }
}

function closeSearchModal() {
  const modal = document.getElementById('searchModal');
  if (modal) {
    modal.classList.add('exiting');
    // return focus to mobile search button if present
    const trigger = document.getElementById('mobileSearchBtn');
    setTimeout(() => {
      modal.classList.remove('active', 'exiting');
      modal.setAttribute('aria-hidden', 'true');
      if (trigger) trigger.focus();
    }, 220);
  }
}

// Focus trap for modal (basic)
function trapFocusInModal(modal) {
  if (!modal) return;
  const focusable = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  modal.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    if (e.shiftKey) {
      if (document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
    } else {
      if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
}

// Hook trap when opening search modal
const oldOpenSearchModal = openSearchModal;
openSearchModal = function () {
  oldOpenSearchModal();
  const modal = document.getElementById('searchModal');
  if (modal) trapFocusInModal(modal);
};

function initFilters() {
  console.debug('[initFilters] initializing filters and search handlers');
  // Header search (desktop)
  const searchInput = document.getElementById('headerSearch');
  const headerResults = document.getElementById('headerSearchResults');
  if (searchInput) {
    const handler = debounce((e) => {
      STATE.search = e.target.value;
      applyFilters();
      // update mobile results if modal open
      renderSearchResults(document.getElementById('searchResults'));
      // update header dropdown
      renderHeaderSearchResults(headerResults, e.target.value);
    }, 120);
    searchInput.addEventListener('input', handler);

    // Show results on focus
    searchInput.addEventListener('focus', () => {
      renderHeaderSearchResults(headerResults, searchInput.value);
      if (headerResults) headerResults.hidden = false;
    });

    // Hide on blur with small delay to allow click; respects pointer interaction
    searchInput.addEventListener('blur', () => setTimeout(() => {
      // if pointer is down inside results, postpone hiding
      if (headerResults && headerResults._suppressBlur) return;
      if (headerResults) headerResults.hidden = true;
    }, 180));

    // Use pointerdown/up to track suppress state so clicks work reliably
    if (headerResults && !headerResults._listenersAttached) {
      headerResults._listenersAttached = true;
      headerResults.addEventListener('pointerdown', (e) => {
        headerResults._suppressBlur = true;
      });
      if (!document._headerSearchPointerUpAdded) {
        document._headerSearchPointerUpAdded = true;
        document.addEventListener('pointerup', () => {
          const hr = document.getElementById('headerSearchResults');
          if (!hr) return;
          // clear flag and hide only if input not focused
          hr._suppressBlur = false;
          const active = document.activeElement;
          if (active && !hr.contains(active) && active.id !== 'headerSearch') {
            hr.hidden = true;
          }
        });
      }
    }

    // Allow clicking the search icon to focus the input
    const searchIcon = document.querySelector('.header-search-icon');
    if (searchIcon) {
      searchIcon.addEventListener('click', () => {
        searchInput.focus();
      });
    }

    // Keyboard: Escape hides, ArrowDown focuses first result, Enter opens top result
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (headerResults) headerResults.hidden = true;
        searchInput.blur();
      }

      if (e.key === 'ArrowDown') {
        if (headerResults && !headerResults.hidden) {
          const first = headerResults.querySelector('[tabindex]');
          if (first) {
            first.focus();
            e.preventDefault();
          }
        }
      }

      if (e.key === 'Enter') {
        // open first result if exists
        if (headerResults && !headerResults.hidden) {
          const firstCard = headerResults.querySelector('.header-search-card');
          if (firstCard) firstCard.click();
        } else {
          // fallback: perform full grid filter
          STATE.search = searchInput.value;
          applyFilters();
        }
      }
    });
  }

  // Mobile fullscreen search
  const mobileBtn = document.getElementById('mobileSearchBtn');
  const mobileInput = document.getElementById('mobileSearchInput');
  const mobileResults = document.getElementById('searchResults');
  const mobileClose = document.getElementById('searchCloseBtn');

  if (mobileBtn) mobileBtn.onclick = openSearchModal;
  if (mobileClose) mobileClose.onclick = closeSearchModal;
  if (mobileInput) {
    mobileInput.addEventListener('input', debounce((e) => {
      STATE.search = e.target.value;
      applyFilters();
      renderSearchResults(mobileResults);
    }, 120));

    // keyboard accessibility inside modal
    mobileInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeSearchModal();
    });
  }

  // Close modal when overlay clicked
  const searchModal = document.getElementById('searchModal');
  if (searchModal) {
    searchModal.addEventListener('click', (e) => {
      if (e.target === searchModal) closeSearchModal();
    });
  }

  // Genre chips
  document.querySelectorAll('.genre-chip').forEach(btn => {
    btn.onclick = () => {
      const genre = btn.dataset.genre || 'Hammasi';
      console.debug('[genre] clicked:', genre);

      // Toggle behavior: clicking the currently active non-Hammasi chip returns to 'Hammasi'
      const isActive = btn.classList.contains('active');
      if (genre === 'Hammasi') {
        // Reset all
        document.querySelectorAll('.genre-chip').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        STATE.activeGenre = 'Hammasi';
      } else if (isActive) {
        // deactivate and return to Hammasi
        document.querySelectorAll('.genre-chip').forEach(b => b.classList.remove('active'));
        const ham = document.querySelector('.genre-chip[data-genre="Hammasi"]');
        if (ham) ham.classList.add('active');
        STATE.activeGenre = 'Hammasi';
      } else {
        // activate this and deactivate others
        document.querySelectorAll('.genre-chip').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        STATE.activeGenre = genre;
      }

      applyFilters();
      // update search results view if open
      const results = document.getElementById('searchResults');
      if (results) renderSearchResults(results);
      // update header results if visible
      renderHeaderSearchResults(document.getElementById('headerSearchResults'), STATE.search || '');
      // update new releases slider to reflect genre (if not 'Yangi') or keep newest if 'Yangi'
      updateNewReleasesView();
    };
  });

  function updateNewReleasesView() {
    const track = document.getElementById('newReleasesTrack');
    if (!track || !STATE.newReleases) return;

    let items = [...STATE.newReleases];
    if (STATE.activeGenre && STATE.activeGenre !== 'Hammasi' && STATE.activeGenre !== 'Yangi') {
      items = items.filter(m => Array.isArray(m.genres) && m.genres.some(g => (g || '').toLowerCase() === STATE.activeGenre.toLowerCase()));
    }

    // re-render using similar logic as renderNewReleases but simpler
    track.innerHTML = '';
    const display = items.slice(0, 15);
    if (display.length === 0) {
      track.innerHTML = '<div style="padding:20px; opacity:0.6;">Qaytib keladi...</div>';
      return;
    }

    const repeated = [...display, ...display, ...display];
    repeated.forEach(manhwa => {
      const card = document.createElement('div');
      card.className = 'top10-card';
      card.style.backgroundImage = `url('${manhwa.cover}')`;
      card.onclick = () => showDetail(manhwa);
      card.style.flex = '0 0 220px';

      const info = document.createElement('div');
      info.className = 'top10-card-info';
      info.innerHTML = `
        <div class="top10-card-title">${manhwa.title}</div>
        <div class="top10-card-rating">⭐ ${manhwa.rating}</div>
      `;

      card.appendChild(info);
      track.appendChild(card);
    });

    // reset position
    const cardWidth = 220 + 18;
    window.newRelScrollPosition = display.length * cardWidth;
    track.style.transform = `translateX(-${window.newRelScrollPosition}px)`;

    // restart auto-scroll & nav to ensure it moves after an update
    try { initNewReleasesAutoScroll(display.length, cardWidth); } catch (e) { console.error('initNewReleasesAutoScroll fail:', e); }
    try { initNewReleasesNavigation(display.length, cardWidth); } catch (e) { console.error('initNewReleasesNavigation fail:', e); }
  }

  // Ensure initial active genre shows 'Hammasi' and sync UI to state
  (function ensureInitialGenre() {
    const chips = Array.from(document.querySelectorAll('.genre-chip'));
    if (!chips || chips.length === 0) return;

    const anyActive = chips.some(b => b.classList.contains('active'));
    if (!anyActive) {
      const ham = document.querySelector('.genre-chip[data-genre="Hammasi"]');
      if (ham) ham.classList.add('active');
      STATE.activeGenre = STATE.activeGenre || 'Hammasi';
    } else {
      const active = document.querySelector('.genre-chip.active');
      if (active) STATE.activeGenre = active.dataset.genre || 'Hammasi';
    }

    // Ensure the grid and new releases reflect this state
    try { applyFilters(); } catch (e) { console.error('applyFilters failed during init:', e); }
    try { updateNewReleasesView(); } catch (e) { console.error('updateNewReleasesView failed during init:', e); }
  })();
}

// ===== DETAIL =====
function showDetail(manhwa) {
  // Detail modalni ochamiz
  if (typeof openDetail === 'function') {
    openDetail(manhwa);
  }
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  // Always attach filters/search handlers even if data fails to load
  try { initFilters(); } catch (e) { console.error('initFilters error at DOMContentLoaded:', e); }
  loadManhwa();
});

