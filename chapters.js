/* ===============================
   KUROMAN - CHAPTERS SHEET
   Chapter List Modal Logic
================================ */

// ===== CHAPTER SHEET OCHISH =====
function openChapterSheet(manhwa) {
  if (!manhwa) return;
  
  const sheet = document.getElementById('chapterSheet');
  if (!sheet) return;
  
  sheet.classList.remove('hidden');
  setTimeout(() => {
    sheet.classList.add('show');
  }, 10);
  
  renderChapters(manhwa);
}

// ===== CHAPTER SHEET YOPISH =====
function closeChapterSheet() {
  const sheet = document.getElementById('chapterSheet');
  if (sheet) {
    sheet.classList.remove('show');
    setTimeout(() => {
      sheet.classList.add('hidden');
    }, 350);
  }
}

// ===== CHAPTERS RENDER =====
function renderChapters(manhwa) {
  const listEl = document.getElementById('chapterSheetList');
  if (!listEl) return;
  
  listEl.innerHTML = '';
  
  // Chapters data ni topish
  let chapters = [];
  if (typeof DETAIL_STATE !== 'undefined' && DETAIL_STATE.chaptersData) {
    const manhwaChapters = DETAIL_STATE.chaptersData.find(c => c.slug === manhwa.slug);
    if (manhwaChapters && manhwaChapters.chapters) {
      chapters = manhwaChapters.chapters;
    }
  }
  
  // Agar chapters yo'q bo'lsa, fake data
  if (chapters.length === 0) {
    chapters = Array.from({ length: 20 }, (_, i) => ({
      id: i + 1,
      title: `${i + 1}-bob`
    }));
  }
  
  // Teskari tartibda (eng yangisi birinchi)
  chapters = [...chapters].reverse();
  
  chapters.forEach(chapter => {
    const item = document.createElement('div');
    item.className = 'chapter-sheet-item';
    item.textContent = chapter.title;
    item.onclick = () => {
      closeChapterSheet();
      if (typeof openReader === 'function') {
        openReader(manhwa, chapter.id);
      }
    };
    
    listEl.appendChild(item);
  });
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  const closeBtn = document.getElementById('chapterSheetCloseBtn');
  if (closeBtn) {
    closeBtn.onclick = closeChapterSheet;
  }
  
  const sheet = document.getElementById('chapterSheet');
  if (sheet) {
    sheet.onclick = (e) => {
      if (e.target === sheet || e.target.classList.contains('chapter-sheet-overlay')) {
        closeChapterSheet();
      }
    };
  }
  
  // ESC tugmasi
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (sheet && sheet.classList.contains('show')) {
        closeChapterSheet();
      }
    }
  });
});

// ===== GLOBAL EXPORT =====
window.openChapterSheet = openChapterSheet;
window.closeChapterSheet = closeChapterSheet;

