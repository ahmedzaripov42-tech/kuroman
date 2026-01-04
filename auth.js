/* ===============================
   KUROMAN - AUTH & PROFILE
   Authentication va Profile Logic
================================ */

// ===== PROFILE OCHISH =====
function openProfile() {
  // Agar login bo'lmasa, login modalni ochish (keyinchalik)
  if (!CURRENT_USER.loggedIn) {
    // Hozircha fake login qilamiz
    CURRENT_USER.loggedIn = true;
    CURRENT_USER.username = 'User123';
    CURRENT_USER.email = 'user@example.com';
  }
  
  const modal = document.getElementById('profileModal');
  if (modal) {
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
    renderProfile();
  }
}

// ===== PROFILE YOPISH =====
function closeProfile() {
  const modal = document.getElementById('profileModal');
  if (modal) {
    modal.classList.remove('active');
    document.body.style.overflow = '';
  }
}

// ===== PROFILE RENDER =====
function renderProfile() {
  const usernameEl = document.getElementById('profileUsername');
  const emailEl = document.getElementById('profileEmail');
  const avatarEl = document.getElementById('profileAvatar');
  const readingListEl = document.getElementById('profileReadingList');
  
  if (usernameEl) {
    usernameEl.textContent = CURRENT_USER.username || 'User';
  }
  
  if (emailEl) {
    emailEl.textContent = CURRENT_USER.email || 'user@example.com';
  }
  
  if (avatarEl) {
    // Avatar harfini olish
    const initial = (CURRENT_USER.username || 'U')[0].toUpperCase();
    avatarEl.textContent = initial;
  }
  
  if (readingListEl) {
    renderReadingList(readingListEl);
  }
}

// ===== O'QILAYOTGAN MANHWALAR =====
function renderReadingList(container) {
  // Fake data
  const fakeReading = CURRENT_USER.reading && CURRENT_USER.reading.length > 0
    ? CURRENT_USER.reading
    : getFakeReadingList();
  
  if (!fakeReading || fakeReading.length === 0) {
    container.innerHTML = '<div class="profile-empty-state">Hozircha o\'qilayotgan manhwalar yo\'q</div>';
    return;
  }
  
  container.innerHTML = '';
  
  fakeReading.forEach(item => {
    const card = document.createElement('div');
    card.className = 'profile-manhwa-card';
    card.style.backgroundImage = `url('${item.cover}')`;
    card.onclick = () => {
      closeProfile();
      if (typeof openReader === 'function') {
        openReader(item, item.currentChapter || 1);
      }
    };
    
    const title = document.createElement('div');
    title.className = 'profile-manhwa-title';
    title.textContent = item.title;
    
    card.appendChild(title);
    container.appendChild(card);
  });
}

// ===== FAKE READING LIST =====
function getFakeReadingList() {
  // STATE.manhwa dan bir nechtasini olib, fake reading list yaratamiz
  if (!STATE || !STATE.manhwa || STATE.manhwa.length === 0) {
    // Agar STATE.manhwa hali yuklanmagan bo'lsa, fake data yaratamiz
    return [
      { id: 1, title: 'Zolim Chaqaloq', cover: 'assets/covers/zolim-chaqaloq.jpg', currentChapter: 5 },
      { id: 2, title: 'Qora Qoplon Bolasi', cover: 'assets/covers/qora-qoplon-bolasi.jpg', currentChapter: 3 },
      { id: 3, title: 'Lord Chaqaloq Romantik Hayotni Boshqaradi', cover: 'assets/covers/lord-chaqaloq-romantik-hayotni-boshqaradi.jpg', currentChapter: 8 }
    ];
  }
  
  return STATE.manhwa.slice(0, 6).map(m => ({
    ...m,
    currentChapter: Math.floor(Math.random() * 10) + 1,
    progress: Math.random() * 100
  }));
}

// ===== LOGOUT =====
function logout() {
  CURRENT_USER.loggedIn = false;
  CURRENT_USER.username = 'guest';
  CURRENT_USER.email = '';
  CURRENT_USER.favorites = [];
  CURRENT_USER.reading = [];
  
  closeProfile();
  
  // Header avatar ni yangilash
  updateHeaderAvatar();
}

// ===== HEADER AVATAR YANGILASH =====
function updateHeaderAvatar() {
  const headerProfile = document.querySelector('.header-profile');
  if (headerProfile) {
    if (CURRENT_USER.loggedIn) {
      const initial = (CURRENT_USER.username || 'U')[0].toUpperCase();
      headerProfile.textContent = initial;
      headerProfile.style.fontSize = '16px';
      headerProfile.style.fontWeight = '600';
    } else {
      headerProfile.innerHTML = '👤';
      headerProfile.style.fontSize = '18px';
      headerProfile.style.fontWeight = 'normal';
    }
  }
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
  // Profile modal yopish
  const closeBtn = document.getElementById('profileCloseBtn');
  if (closeBtn) {
    closeBtn.onclick = closeProfile;
  }
  
  // Modal background bosilganda yopish
  const modal = document.getElementById('profileModal');
  if (modal) {
    modal.onclick = (e) => {
      if (e.target === modal) {
        closeProfile();
      }
    };
  }
  
  // ESC tugmasi bilan yopish
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (modal && modal.classList.contains('active')) {
        closeProfile();
      }
    }
  });
  
  // Header profil ikonkasini bog'lash
  const headerProfile = document.querySelector('.header-profile');
  if (headerProfile) {
    headerProfile.onclick = openProfile;
  }
  
  // Logout tugmasi
  const logoutBtn = document.getElementById('profileLogoutBtn');
  if (logoutBtn) {
    logoutBtn.onclick = logout;
  }
  
  // Header avatar ni yangilash
  updateHeaderAvatar();
});

// ===== GLOBAL EXPORT =====
window.openProfile = openProfile;
window.closeProfile = closeProfile;
window.logout = logout;

