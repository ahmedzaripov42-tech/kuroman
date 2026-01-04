/* ===============================
   KUROMAN - READER LOGIC
   Manhwa Reader Functionality
================================ */

// ===== READER STATE =====
const READER_STATE = {
  currentManhwa: null,
  currentChapterId: null,
  chaptersData: [],
  isLoading: false
};

// ===== DATA YUKLASH =====
async function loadChapters() {
  try {
    const res = await fetch('data/chapters.json');
    READER_STATE.chaptersData = await res.json();
  } catch (e) {
    console.error('Boblar yuklanmadi:', e);
    READER_STATE.chaptersData = [];
  }
}

// ===== READER OCHISH =====
async function openReader(manhwa, chapterId = 1) {
  if (!manhwa) return;
  
  READER_STATE.currentManhwa = manhwa;
  READER_STATE.currentChapterId = chapterId;
  READER_STATE.isLoading = true;
  // reset prefetch flag (new open)
  READER_STATE.prefetchedNext = false;
  
  // Reader overlay ni ko'rsatish
  const readerOverlay = document.getElementById('readerOverlay');
  if (readerOverlay) {
    // Enter animation
    readerOverlay.classList.add('active', 'enter');
    document.body.style.overflow = 'hidden';
    setTimeout(() => readerOverlay.classList.remove('enter'), 420);
  }
  
  // Ma'lumotlarni yuklash
  await loadChapters();
  await loadChapterPages(manhwa, chapterId);
  
  READER_STATE.isLoading = false;
}

// ===== BOBNI YUKLASH =====
async function loadChapterPages(manhwa, chapterId) {
  const manhwaChapters = READER_STATE.chaptersData.find(c => c.slug === manhwa.slug);
  
  if (!manhwaChapters || !manhwaChapters.chapters || manhwaChapters.chapters.length === 0) {
    // Agar boblar yo'q bo'lsa, fake data bilan ishlash
    renderFakePages(manhwa, chapterId, 10);
    return;
  }
  
  const chapter = manhwaChapters.chapters.find(ch => ch.id === chapterId);
  if (!chapter) {
    renderFakePages(manhwa, chapterId, 10);
    return;
  }
  
  // Header ma'lumotlari
  updateReaderHeader(manhwa, chapter);
  
  // Sahifalarni render qilish
  const content = document.getElementById('readerContent');
  if (!content) return;
  
  content.innerHTML = '';
  
  for (let i = 1; i <= chapter.pages; i++) {
    const pageDiv = document.createElement('div');
    pageDiv.className = 'reader-page';
    
    const img = document.createElement('img');
    // Use data-src + lazy class to let IntersectionObserver handle loading for smoothness
    img.dataset.src = `assets/pages/${manhwa.slug}/${chapterId}/${i.toString().padStart(3, '0')}.jpg`;
    img.classList.add('lazy');
    // Fallback alt text
    img.alt = `${chapter.title} - ${i}-sahifa`;
    img.loading = 'lazy';
    
    // Error fallback
    img.onerror = () => {
      img.src = getPlaceholderImage();
      img.alt = `${chapter.title} - ${i}-sahifa`;
    };
    
    pageDiv.appendChild(img);
    content.appendChild(pageDiv);
  }
  
  // Initialize lazy loading and navigation/progress
  initReaderLazyLoading();
  updateReaderNavigation(manhwaChapters.chapters, chapterId);
  updateProgress();
}

// ===== FAKE PAGES (Placeholder) =====
function renderFakePages(manhwa, chapterId, pageCount = 10) {
  const chapter = {
    id: chapterId,
    title: `${chapterId}-bob`,
    pages: pageCount
  };
  
  updateReaderHeader(manhwa, chapter);
  
  const content = document.getElementById('readerContent');
  if (!content) return;
  
  content.innerHTML = '';
  
  for (let i = 1; i <= pageCount; i++) {
    const pageDiv = document.createElement('div');
    pageDiv.className = 'reader-page';
    
    const img = document.createElement('img');
    img.dataset.src = getPlaceholderImage();
    img.classList.add('lazy');
    img.alt = `${chapter.title} - ${i}-sahifa`;
    
    pageDiv.appendChild(img);
    content.appendChild(pageDiv);
  }
  
  // Fake navigation
  const fakeChapters = Array.from({ length: 5 }, (_, i) => ({
    id: i + 1,
    title: `${i + 1}-bob`
  }));
  initReaderLazyLoading();
  updateReaderNavigation(fakeChapters, chapterId);
  updateProgress();
}

// ===== PLACEHOLDER IMAGE =====
function getPlaceholderImage() {
  // SVG placeholder (ishonchli variant)
  const title = READER_STATE.currentManhwa?.title || 'Manhwa';
  const chapter = READER_STATE.currentChapterId || 1;
  
  const svg = `
    <svg width="800" height="1200" xmlns="http://www.w3.org/2000/svg">
      <rect width="800" height="1200" fill="#1a1a1a"/>
      <text x="400" y="600" font-family="Arial" font-size="24" fill="#7dd3fc" text-anchor="middle">
        ${title}
      </text>
      <text x="400" y="640" font-family="Arial" font-size="18" fill="#a78bfa" text-anchor="middle">
        ${chapter}-bob
      </text>
    </svg>
  `.trim();
  
  return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
}

// ===== HEADER YANGILASH =====
function updateReaderHeader(manhwa, chapter) {
  const titleEl = document.getElementById('readerManhwaTitle');
  const chapterEl = document.getElementById('readerChapterTitle');
  
  if (titleEl) titleEl.textContent = manhwa.title;
  if (chapterEl) chapterEl.textContent = chapter.title;
}

// ===== NAVIGATION YANGILASH =====
function updateReaderNavigation(chapters, currentChapterId) {
  const currentIndex = chapters.findIndex(ch => ch.id === currentChapterId);
  const prevBtn = document.getElementById('readerPrevBtn');
  const nextBtn = document.getElementById('readerNextBtn');
  
  if (prevBtn) {
    prevBtn.disabled = currentIndex <= 0;
    if (currentIndex > 0) {
      prevBtn.onclick = () => {
        const prevChapter = chapters[currentIndex - 1];
        openReader(READER_STATE.currentManhwa, prevChapter.id);
      };
    }
  }
  
  if (nextBtn) {
    nextBtn.disabled = currentIndex >= chapters.length - 1;
    if (currentIndex < chapters.length - 1) {
      nextBtn.onclick = () => {
        const nextChapter = chapters[currentIndex + 1];
        openReader(READER_STATE.currentManhwa, nextChapter.id);
      };
    }
  }
}

// ===== PROGRESS YANGILASH =====
function updateProgress() {
  const progressBar = document.getElementById('readerProgressBar');
  const content = document.getElementById('readerContent');
  
  if (!progressBar || !content) return;
  
  // Remove previous handler if exists to avoid multiple bindings
  if (READER_STATE.progressHandler && typeof READER_STATE.progressHandler === 'function') {
    content.removeEventListener('scroll', READER_STATE.progressHandler);
  }

  READER_STATE.progressHandler = () => {
    const scrollTop = content.scrollTop;
    const scrollHeight = content.scrollHeight - content.clientHeight;
    const progress = scrollHeight > 0 ? (scrollTop / scrollHeight) * 100 : 0;
    progressBar.style.width = `${progress}%`;

    // Prefetch next chapter images when nearing the end for smoother navigation
    if (progress > 80) {
      const nextChapterId = (READER_STATE.currentChapterId || 1) + 1;
      const manhwa = READER_STATE.currentManhwa;
      if (manhwa && !READER_STATE.prefetchedNext) {
        prefetchChapterImages(manhwa, nextChapterId, 3);
        READER_STATE.prefetchedNext = true;
      }
    }
  };

  content.addEventListener('scroll', READER_STATE.progressHandler, { passive: true });
  READER_STATE.progressHandler();
}

// ===== PREFETCH HELPERS =====
function prefetchChapterImages(manhwa, chapterId, count = 3) {
  // Load given number of first images of a chapter to speed up open
  if (!manhwa || !chapterId) return;
  for (let i = 1; i <= count; i++) {
    const img = new Image();
    img.src = `assets/pages/${manhwa.slug}/${chapterId}/${i.toString().padStart(3, '0')}.jpg`;
  }
}

// ===== READER YOPISH =====
function closeReader() {
  const readerOverlay = document.getElementById('readerOverlay');
  const content = document.getElementById('readerContent');
  if (readerOverlay) {
    // play exit animation then remove
    readerOverlay.classList.add('exiting');
    setTimeout(() => {
      readerOverlay.classList.remove('active', 'exiting', 'immersive');
      // restore header/footer if hidden
      const header = readerOverlay.querySelector('.reader-header');
      const footer = readerOverlay.querySelector('.reader-footer');
      if (header) header.style.display = '';
      if (footer) footer.style.display = '';
      document.body.style.overflow = '';
    }, 240);
  }
  // cleanup listeners
  if (content) {
    content.onclick = null;
    if (READER_STATE.progressHandler) {
      content.removeEventListener('scroll', READER_STATE.progressHandler);
      READER_STATE.progressHandler = null;
    }
  }

  READER_STATE.currentManhwa = null;
  READER_STATE.currentChapterId = null;
  // reset prefetch flag
  READER_STATE.prefetchedNext = false;
}

// ===== READER UX HELPERS =====
function initReaderLazyLoading() {
  const content = document.getElementById('readerContent');
  if (!content) return;

  const imgs = content.querySelectorAll('img.lazy[data-src]');

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const img = entry.target;
          if (img.dataset.src) {
            img.src = img.dataset.src;
            img.removeAttribute('data-src');
            img.classList.remove('lazy');
          }
          obs.unobserve(img);
        }
      });
    }, { root: content, rootMargin: '400px', threshold: 0.01 });

    imgs.forEach(i => observer.observe(i));
  } else {
    imgs.forEach(img => {
      img.src = img.dataset.src || img.src;
      img.classList.remove('lazy');
    });
  }

  // Smooth touch scrolling on iOS
  content.style.webkitOverflowScrolling = 'touch';

  // Toggle UI on tap/click for immersive reading
  content.onclick = () => {
    toggleReaderUi();
  };
}

function toggleReaderUi() {
  const overlay = document.getElementById('readerOverlay');
  if (!overlay) return;
  overlay.classList.toggle('immersive');
  const header = overlay.querySelector('.reader-header');
  const footer = overlay.querySelector('.reader-footer');

  if (overlay.classList.contains('immersive')) {
    if (header) header.style.display = 'none';
    if (footer) footer.style.display = 'none';
  } else {
    if (header) header.style.display = '';
    if (footer) footer.style.display = '';
  }
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  // Ortga qaytish tugmasi
  const backBtn = document.getElementById('readerBackBtn');
  if (backBtn) {
    backBtn.onclick = closeReader;
  }

  // Hook header action buttons (e.g., second action toggles immersive mode)
  const headerActions = document.querySelectorAll('.reader-header .reader-action-btn');
  if (headerActions && headerActions[1]) {
    headerActions[1].onclick = toggleReaderUi;
  }

  // ESC tugmasi bilan yopish va chap/ong tugmalar bilan boblararo navigatsiya
  document.addEventListener('keydown', (e) => {
    const readerOverlay = document.getElementById('readerOverlay');
    if (!readerOverlay || !readerOverlay.classList.contains('active')) return;

    if (e.key === 'Escape') {
      closeReader();
    }

    if (e.key === 'ArrowLeft') {
      const prevBtn = document.getElementById('readerPrevBtn');
      if (prevBtn && !prevBtn.disabled) prevBtn.click();
    }

    if (e.key === 'ArrowRight') {
      const nextBtn = document.getElementById('readerNextBtn');
      if (nextBtn && !nextBtn.disabled) nextBtn.click();
    }
  });
  
  // Ma'lumotlarni yuklash
  loadChapters();
});

// ===== GLOBAL EXPORT =====
window.openReader = openReader;
window.closeReader = closeReader;

