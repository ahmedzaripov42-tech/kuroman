/* ===============================
   KUROMAN - STATE MANAGEMENT
   Global state va user state
================================ */

// ===== GLOBAL STATE =====
const STATE = {
  manhwa: [],
  top3: [],
  top10: [],
  activeGenre: 'Hammasi',
  search: '',
  currentSlide: 0
};

// ===== USER STATE =====
const CURRENT_USER = {
  username: 'guest',
  loggedIn: false,
  favorites: [],
  reading: []
};

// ===== EXPORT =====
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { STATE, CURRENT_USER };
}

