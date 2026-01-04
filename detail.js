/* ===============================
   KUROMAN - MANHWA DETAIL
   Detail Modal Logic
================================ */

// ===== DETAIL STATE =====
const DETAIL_STATE = {
  currentManhwa: null,
  chaptersData: []
};

// ===== DETAIL OCHISH =====
function openDetail(manhwa) {
  if (!manhwa) return;
  
  DETAIL_STATE.currentManhwa = manhwa;
  
  const modal = document.getElementById('detailModal');
  if (!modal) return;
  
  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
  
  renderDetail(manhwa);
  loadDetailChapters(manhwa);
}

// ===== DETAIL YOPISH =====
function closeDetail() {
  const modal = document.getElementById('detailModal');
  if (modal) {
    modal.classList.remove('active');
    document.body.style.overflow = '';
  }
  
  DETAIL_STATE.currentManhwa = null;
}

// ===== FORMAT FUNCTIONS =====
function formatViews(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(0) + 'K';
  return n.toString();
}

// ===== DETAIL RENDER =====
function renderDetail(manhwa) {
  const coverEl = document.getElementById('detailCover');
  const bgEl = document.getElementById('detailBg');
  const titleEl = document.getElementById('detailTitle');
  const ratingEl = document.getElementById('detailRating');
  const viewsEl = document.getElementById('detailViews');
  const descEl = document.getElementById('detailDesc');
  const genresEl = document.getElementById('detailGenres');
  
  if (coverEl) coverEl.src = manhwa.cover;
  if (bgEl) bgEl.style.backgroundImage = `url('${manhwa.cover}')`;
  if (titleEl) titleEl.textContent = manhwa.title;
  if (ratingEl) ratingEl.textContent = manhwa.rating;
  if (viewsEl) viewsEl.textContent = formatViews(manhwa.views);
  if (descEl) descEl.textContent = manhwa.description || 'Tavsif mavjud emas.';
  
  if (genresEl) {
    genresEl.innerHTML = '';
    if (manhwa.genres && manhwa.genres.length > 0) {
      manhwa.genres.forEach(genre => {
        const chip = document.createElement('span');
        chip.className = 'detail-genre-chip';
        chip.textContent = genre;
        genresEl.appendChild(chip);
      });
    }
  }
}

// ===== CHAPTERS YUKLASH =====
async function loadDetailChapters(manhwa) {
  try {
    const res = await fetch('data/chapters.json');
    const data = await res.json();
    DETAIL_STATE.chaptersData = data;
  } catch (e) {
    console.error('Boblar yuklanmadi:', e);
    DETAIL_STATE.chaptersData = [];
  }
}

// ===== READ BUTTON =====
function handleDetailRead() {
  // Defensive: if state lost, try to find manhwa by title in STATE
  let manhwa = DETAIL_STATE.currentManhwa;
  if (!manhwa) {
    const title = document.getElementById('detailTitle')?.textContent?.trim();
    if (title && STATE && STATE.manhwa) {
      manhwa = STATE.manhwa.find(m => m.title === title) || null;
    }
  }

  if (!manhwa) {
    console.warn('Read button: manhwa not found in state');
    return;
  }

  closeDetail();
  if (typeof openReader === 'function') {
    openReader(manhwa, 1);
  }
}

// ===== CHAPTERS BUTTON =====
function handleDetailChapters() {
  if (!DETAIL_STATE.currentManhwa) return;
  
  openChapterSheet(DETAIL_STATE.currentManhwa);
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  const closeBtn = document.getElementById('detailCloseBtn');
  if (closeBtn) {
    closeBtn.onclick = closeDetail;
  }
  
  const modal = document.getElementById('detailModal');
  if (modal) {
    modal.onclick = (e) => {
      if (e.target === modal) {
        closeDetail();
      }
    };
  }
  
  const readBtn = document.getElementById('detailReadBtn');
  if (readBtn) {
    readBtn.onclick = handleDetailRead;
  }
  
  const chaptersBtn = document.getElementById('detailChaptersBtn');
  if (chaptersBtn) {
    chaptersBtn.onclick = handleDetailChapters;
  }
  
  // ESC tugmasi
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (modal && modal.classList.contains('active')) {
        closeDetail();
      }
    }
  });
});

// ===== GLOBAL EXPORT =====
window.openDetail = openDetail;
window.closeDetail = closeDetail;

