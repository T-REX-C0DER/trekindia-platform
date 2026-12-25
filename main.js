/* =============================================
   TREKINDIA — PREMIUM INTERACTIONS
   Smooth animations, counter, AI planner
   ============================================= */

'use strict';

// ─── 1. NAVBAR ─────────────────────────────────
const navbar = document.getElementById('navbar');
const mobileMenuBtn = document.getElementById('mobileMenuBtn');
const mobileMenu = document.getElementById('mobileMenu');

window.addEventListener('scroll', () => {
  const scrolled = window.scrollY;
  const shouldShrink = scrolled > 90;
  navbar.classList.toggle('scrolled', shouldShrink);
  navbar.style.transform = shouldShrink ? 'translateY(0)' : 'translateY(0)';
}, { passive: true });

// Apply dark mode from localStorage on every page load
const savedTheme = localStorage.getItem('trekindia-theme');
if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
  document.body.classList.add('dark');
}

/* ─── TREKINDIA BRAND LOGO SYSTEM ─────────────────────────── */
const BrandLogoSystem = {
  lightAssetSrc: 'whitebg_logo_processed.png',
  darkAssetSrc: 'darkbg_logo_processed.png',

  init() {
    this.applyProcessedImages();
  },

  applyProcessedImages() {
    document.querySelectorAll('.brand-icon-img.light-icon').forEach(img => {
      img.src = this.lightAssetSrc;
      img.classList.add('transparent-loaded');
    });
    document.querySelectorAll('.brand-icon-img.dark-icon').forEach(img => {
      img.src = this.darkAssetSrc;
      img.classList.add('transparent-loaded');
    });
  }
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => BrandLogoSystem.init());
} else {
  BrandLogoSystem.init();
}

mobileMenuBtn.addEventListener('click', () => {
  const isOpen = mobileMenu.classList.toggle('open');
  mobileMenuBtn.setAttribute('aria-expanded', isOpen);
  mobileMenu.setAttribute('aria-hidden', !isOpen);
  // Animate hamburger
  const spans = mobileMenuBtn.querySelectorAll('span');
  if (isOpen) {
    spans[0].style.transform = 'rotate(45deg) translate(5px, 5px)';
    spans[1].style.opacity = '0';
    spans[2].style.transform = 'rotate(-45deg) translate(5px, -5px)';
  } else {
    spans[0].style.transform = '';
    spans[1].style.opacity = '';
    spans[2].style.transform = '';
  }
});

// Close mobile menu when clicking a link
document.querySelectorAll('a.mobile-nav-link, .mobile-nav-sub-link, .mobile-cta').forEach(link => {
  link.addEventListener('click', () => {
    mobileMenu.classList.remove('open');
    mobileMenuBtn.setAttribute('aria-expanded', 'false');
    mobileMenu.setAttribute('aria-hidden', 'true');
    const spans = mobileMenuBtn.querySelectorAll('span');
    spans.forEach(s => s.style.transform = s.style.opacity = '');
  });
});

// ─── 2. SEARCH MODAL ───────────────────────────
const searchBtn = document.getElementById('searchBtn');
const searchModal = document.getElementById('searchModal');
const searchCloseBtn = document.getElementById('searchCloseBtn');
const modalBackdrop = document.getElementById('modalBackdrop');
const searchInput = document.getElementById('searchInput');

function openSearch() {
  if (mobileMenu.classList.contains('open')) mobileMenuBtn.click();
  searchModal.inert = false;
  searchModal.classList.add('open');
  modalBackdrop.classList.add('open');
  searchModal.setAttribute('aria-hidden', 'false');
  searchInput.focus({ preventScroll: true });
  document.body.style.overflow = 'hidden';
}

function closeSearch() {
  searchModal.inert = true;
  searchModal.classList.remove('open');
  modalBackdrop.classList.remove('open');
  searchModal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  searchBtn.focus({ preventScroll: true });
}

searchBtn.addEventListener('click', openSearch);
searchCloseBtn.addEventListener('click', closeSearch);
modalBackdrop.addEventListener('click', closeSearch);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (mobileMenu.classList.contains('open')) mobileMenuBtn.click();
    if (searchModal.classList.contains('open')) closeSearch();
  }
  if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
    e.preventDefault();
    openSearch();
  }
});

function searchDirectory(search) {
  closeSearch();
  TrekExplorer.explore({ search: search.trim() });
}
searchInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    searchDirectory(searchInput.value);
  }
});
document.querySelectorAll('.search-chip').forEach(chip => {
  chip.addEventListener('click', () => searchDirectory(chip.textContent));
});
document.getElementById('clearFilters').onclick = () => TrekExplorer.explore();
document.getElementById('viewAllStatesBtn').onclick = () => {
  TrekExplorer.explore();
  document.getElementById('exploreStateFilter').focus({ preventScroll: true });
};
document.getElementById('journalCard3').onclick = () => TrekExplorer.explore({ state: 'Uttarakhand' });
const collections = {
  catWeekend: { maxDuration: 16 }, catSnow: { search: 'snow' },
  catMonsoon: { season: 'Jul' }, catHighAlt: { minElevation: 3500 },
  catForest: { search: 'forest' }, catHidden: { minRating: 4.5, sort: 'distance', order: 'asc' },
  catBeginner: { difficulty: 'Easy' }, catDesert: { state: 'Rajasthan' }
};
for (const [id, filters] of Object.entries(collections)) {
  document.getElementById(id).onclick = () => TrekExplorer.explore(filters);
}
document.querySelectorAll('a[href="#gear-shop"]').forEach(link => {
  link.addEventListener('click', () => {
    const name = link.querySelector('strong')?.textContent || link.textContent.trim().replace(/^\S+\s/, '');
    const tab = [...document.querySelectorAll('.gear-tab')].find(el => el.dataset.gearFilter === name);
    if (tab) { tab.click(); tab.parentElement.scrollLeft = tab.offsetLeft - tab.parentElement.offsetLeft; }
  });
});

async function loadCompanies() {
  const list = document.getElementById('companyList');
  const search = document.getElementById('companySearch');
  const more = document.getElementById('viewAllCompaniesBtn');
  let limit = 6;
  try {
    const { data } = await TrekAPIClient.get('/treks/companies');
    document.getElementById('totalCompanies').textContent = data.length;
    function show() {
      const matches = data.filter(c => c.company_name.toLowerCase().includes(search.value.trim().toLowerCase()));
      more.hidden = matches.length <= limit;
      list.textContent = matches.length ? '' : 'No operators found.';
      for (const company of matches.slice(0, limit)) {
        const link = document.createElement('a');
        link.className = 'company-card';
        link.href = company.website_url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.innerHTML = '<h3 class="company-name">' + escapeHtml(company.company_name) + '</h3><span>' +
          Number(company.routes || 0) + ' listed routes · Visit website ↗</span>';
        list.append(link);
      }
    }
    search.oninput = () => { limit = 6; show(); };
    more.onclick = () => { limit += 12; show(); };
    show();
  } catch {
    list.textContent = 'The operator directory is temporarily unavailable.';
  }
}
loadCompanies();

window.TrekIndiaOfflineStorage.listSavedPackages().then(records => {
  const library = document.getElementById('offlineLibrary');
  if (records.length) library.textContent = 'Saved on this device ';
  for (const item of records) {
    const link = document.createElement('a');
    link.href = '/trek-detail.html?slug=' + encodeURIComponent(item.slug);
    link.textContent = item.name;
    library.append(link);
  }
}).catch(() => {});

// ─── 4. INTERSECTION OBSERVER ──────────────────
// Reveal animations for sections
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
    }
  });
}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

document.addEventListener('DOMContentLoaded', () => {
  // Add reveal class to all section children & observe all reveal elements
  const revealTargets = document.querySelectorAll(
    '.reveal, .trek-card, .state-item, .feature-item, .company-card, .testimonial-card, .journal-card, .gallery-card, .quote-card, .category-card, .gear-card, .fitness-card, .fitness-timeline-card, .alpine-card, .timeline-stage, .nutrition-card, .water-card, .clothing-panel, .prep-block, .feature-showcase-card'
  );

  revealTargets.forEach((el) => {
    if (!el.classList.contains('reveal')) {
      el.classList.add('reveal');
    }
    if (el.parentElement && !el.style.transitionDelay) {
      const siblings = Array.from(el.parentElement.children);
      const idx = siblings.indexOf(el);
      el.style.transitionDelay = `${(idx % 4) * 0.08}s`;
    }
    revealObserver.observe(el);
  });

  // ─── 5. PARALLAX HERO ─────────────────────────
  const heroImg = document.getElementById('heroImg');
  if (heroImg) {
    window.addEventListener('scroll', () => {
      const scrolled = window.scrollY;
      heroImg.style.transform = `scale(1) translateY(${scrolled * 0.25}px)`;
    }, { passive: true });
  }

  // ─── 6. MAP TOOLTIP ───────────────────────────
  const mapPaths = document.querySelectorAll('.state-path, g[data-state]');
  const mapTooltip = document.getElementById('mapTooltip');
  const statesList = document.getElementById('statesList');
  const stateItems = statesList?.querySelectorAll('.state-item');
  let tooltipTimeout;

  function highlightState(stateName, isActive) {
    const mapPath = document.getElementById(`map-${stateName.toLowerCase().replace(/ & /g, '-').replace(/ /g, '-')}`);
    const listItem = statesList?.querySelector(`.state-item[data-state="${stateName}"]`);
    mapPath?.classList.toggle('state-active', isActive);
    listItem?.classList.toggle('active', isActive);
  }

  mapPaths.forEach(path => {
    const stateName = path.dataset.state;
    if (!stateName) return;

    path.addEventListener('mouseenter', e => {
      clearTimeout(tooltipTimeout);
      highlightState(stateName, true);

      if (mapTooltip) {
        const treks = path.dataset.treks || '0';
        const region = path.dataset.region || 'N/A';

        const stateEl = mapTooltip.querySelector('.tooltip-state');
        const treksEl = mapTooltip.querySelector('.tooltip-treks');
        const infoEl = mapTooltip.querySelector('.tooltip-info');

        if (stateEl) stateEl.textContent = stateName;
        if (treksEl) treksEl.textContent = `${treks} Treks`;
        if (infoEl) infoEl.innerHTML = `<span>🏔️ ${region} Region</span>`;

        mapTooltip.classList.add('visible');
      }
    });

    path.addEventListener('mousemove', e => {
      if (!mapTooltip) return;
      const mapContainer = document.querySelector('.map-container');
      if (!mapContainer) return;
      const mapRect = mapContainer.getBoundingClientRect();
      const x = e.clientX - mapRect.left + 16;
      const y = e.clientY - mapRect.top - 10;
      mapTooltip.style.left = Math.min(Math.max(10, x), mapRect.width - mapTooltip.offsetWidth - 10) + 'px';
      mapTooltip.style.top = y + 'px';
    });

    path.addEventListener('mouseleave', () => {
      highlightState(stateName, false);
      if (mapTooltip) {
        tooltipTimeout = setTimeout(() => {
          mapTooltip.classList.remove('visible');
        }, 200);
      }
    });

    path.addEventListener('click', e => {
      e.preventDefault();
      const trekSec = document.getElementById('treks');
      if (trekSec) trekSec.scrollIntoView({ behavior: 'smooth' });
    });
  });

  stateItems?.forEach(item => {
    const stateName = item.dataset.state;
    item.addEventListener('mouseenter', () => highlightState(stateName, true));
    item.addEventListener('mouseleave', () => highlightState(stateName, false));
  });

  // ─── 7. AI TREK PLANNER ───────────────────────
  const generateBtn = document.getElementById('generateTrekBtn');
  const aiStatus = document.getElementById('aiStatus');
  const aiResultBody = document.getElementById('aiResultBody');
  const aiLoadingBar = document.getElementById('aiLoadingBar');
  const aiResultCard = document.getElementById('aiResultCard');
  const stepCards = Array.from(document.querySelectorAll('.ai-step-card'));
  const stepPills = Array.from(document.querySelectorAll('.ai-step-pill'));
  const aiProgressFill = document.getElementById('aiProgressFill');
  const aiBackBtn = document.getElementById('aiBackBtn');
  const aiNextBtn = document.getElementById('aiNextBtn');
  let currentStep = 0;

  function updateStepper() {
    stepCards.forEach((card, index) => card.classList.toggle('active', index === currentStep));
    stepPills.forEach((pill, index) => pill.classList.toggle('active', index === currentStep));
    const progress = ((currentStep + 1) / stepCards.length) * 100;
    aiProgressFill.style.width = `${progress}%`;
    aiBackBtn.disabled = currentStep === 0;
    aiBackBtn.style.opacity = currentStep === 0 ? '0.5' : '1';
    aiNextBtn.textContent = currentStep === stepCards.length - 1 ? 'Generate' : 'Next';
  }

  updateStepper();

  aiBackBtn?.addEventListener('click', () => {
    if (currentStep > 0) {
      currentStep -= 1;
      updateStepper();
    }
  });

  aiNextBtn?.addEventListener('click', () => {
    if (currentStep < stepCards.length - 1) {
      currentStep += 1;
      updateStepper();
    } else {
      generateBtn.click();
    }
  });

  generateBtn.addEventListener('click', async () => {
    const params = {};
    for (const key of ['Experience', 'Fitness', 'Duration', 'Budget', 'Season']) {
      params[key.toLowerCase()] = document.getElementById('ai' + key).selectedIndex;
    }
    params.state = document.getElementById('aiState').value;
    params.difficulty = document.getElementById('aiDifficulty').value;
    generateBtn.disabled = aiNextBtn.disabled = true;
    aiStatus.textContent = 'Searching the trail directory…';
    aiResultCard.classList.add('loading');
    aiLoadingBar.style.width = '50%';
    try {
      const { data } = await TrekAPIClient.get('/treks/recommendations', params);
      aiStatus.textContent = data.length ? 'Estimated cost for one person' : 'No matching trails';
      aiResultBody.innerHTML = data.map(trek => `
        <a class="trail-match" href="/trek-detail.html?slug=${encodeURIComponent(trek.slug)}">
          <strong>${escapeHtml(trek.name)} ↗</strong>
          <span>${escapeHtml(trek.state)} · ${trek.days}d · ${Number(trek.distance_km) || '—'} km · ${escapeHtml(trek.best_time || 'Season unknown')}</span>
          <span>₹${trek.estimate.toLocaleString('en-IN')}${trek.withinBudget ? '' : ' · Outside selected budget'}</span>
        </a>`).join('') || 'Try a wider region, another duration or a different season.';
      aiLoadingBar.style.width = '100%';
    } catch {
      aiStatus.textContent = 'Unable to load matches';
      aiResultBody.textContent = 'Check your connection and try again.';
    } finally {
      generateBtn.disabled = aiNextBtn.disabled = false;
      aiResultCard.classList.remove('loading');
    }
    if (innerWidth < 900) aiResultCard.scrollIntoView({ block: 'start' });
  });

  const newsletterForm = document.getElementById('newsletterForm');
  newsletterForm.addEventListener('submit', async e => {
    e.preventDefault();
    const button = document.getElementById('newsletterSubmitBtn');
    const status = document.getElementById('newsletterStatus');
    button.disabled = true;
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: document.getElementById('newsletterEmail').value.trim() })
      });
      if (!res.ok) throw new Error();
      status.textContent = 'Thanks! Your email is on the list for trail updates.';
      newsletterForm.reset();
    } catch {
      status.textContent = 'We couldn’t save your email. Check the address and try again.';
    } finally { button.disabled = false; }
  });

  // ─── 10. CARD RIPPLE EFFECT ───────────────────
  function addRipple(el) {
    el.addEventListener('click', function(e) {
      const rect = el.getBoundingClientRect();
      const ripple = document.createElement('span');
      const size = Math.max(rect.width, rect.height);
      ripple.style.cssText = `
        position: absolute;
        width: ${size}px;
        height: ${size}px;
        background: rgba(85,107,47,0.08);
        border-radius: 50%;
        transform: translate(-50%, -50%) scale(0);
        animation: rippleEffect 0.6s ease-out forwards;
        left: ${e.clientX - rect.left}px;
        top: ${e.clientY - rect.top}px;
        pointer-events: none;
        z-index: 0;
      `;
      el.style.position = 'relative';
      el.style.overflow = 'hidden';
      el.appendChild(ripple);
      setTimeout(() => ripple.remove(), 600);
    });
  }

  // Add ripple keyframes dynamically
  const rippleStyle = document.createElement('style');
  rippleStyle.textContent = `
    @keyframes rippleEffect {
      to { transform: translate(-50%, -50%) scale(3); opacity: 0; }
    }
    @keyframes generating {
      0%, 100% { width: 30%; }
      50% { width: 90%; }
    }
  `;
  document.head.appendChild(rippleStyle);

  document.querySelectorAll('.state-item, .company-card').forEach(addRipple);

  // ─── 11. SMOOTH ACTIVE NAV ON SCROLL ──────────
  const sections = document.querySelectorAll('section[id], footer[id]');
  const navLinks = document.querySelectorAll('.nav-link');

  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const id = entry.target.getAttribute('id');
        navLinks.forEach(link => {
          link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
        });
      }
    });
  }, { threshold: 0.4 });

  sections.forEach(s => sectionObserver.observe(s));

  // Add active nav style
  const activeNavStyle = document.createElement('style');
  activeNavStyle.textContent = `.nav-link.active { color: var(--forest); background: rgba(85,107,47,0.08); }`;
  document.head.appendChild(activeNavStyle);

  // ─── 12. TREK CARD KEYBOARD NAVIGATION ─────────
  document.querySelectorAll('.trek-card').forEach(card => {
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        card.querySelector('.btn-explore-sm')?.click();
      }
    });
  });

  // ─── 13. PARALLAX FOR SECTION IMAGES ──────────
  const parallaxImages = document.querySelectorAll('.why-img-main, .journal-img');
  const parallaxObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const img = entry.target;
        const handler = () => {
          const rect = img.getBoundingClientRect();
          const scrollFraction = (window.innerHeight - rect.top) / (window.innerHeight + rect.height);
          const translateY = (scrollFraction - 0.5) * 40;
          img.querySelector('img')?.style && (img.querySelector('img').style.transform = `translateY(${translateY}px)`);
        };
        window.addEventListener('scroll', handler, { passive: true });
        img._scrollHandler = handler;
      } else if (entry.target._scrollHandler) {
        window.removeEventListener('scroll', entry.target._scrollHandler);
      }
    });
  }, { threshold: 0 });
  parallaxImages.forEach(img => parallaxObserver.observe(img));

  // ─── 14. LOADING SKELETON FALLBACK ────────────
  document.querySelectorAll('img').forEach(img => {
    if (!img.complete) {
      img.style.opacity = '0';
      img.style.transition = 'opacity 0.4s ease';
      img.addEventListener('load', () => {
        img.style.opacity = '1';
      });
      img.addEventListener('error', () => {
        // Fallback gradient on broken images
        const parent = img.parentElement;
        if (parent) {
          parent.style.background = 'linear-gradient(135deg, #E8EDD8, #D4DEC0)';
          img.style.display = 'none';
        }
      });
    }
  });

  console.log(
    '%c🏔 TrekIndia%c — India\'s Premium Trekking Discovery Platform',
    'font-size: 18px; font-weight: bold; color: #556B2F;',
    'font-size: 13px; color: #707070;'
  );
});

/* ══════════════════════════════════════════════════════════
   TREKINDIA v2.0 — NEW FEATURES JAVASCRIPT
   All code is additive. Zero modifications to existing JS.
   ══════════════════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', () => {

  // ─── A. MOBILE NAV SUB-MENUS ──────────────────────────────
  document.querySelectorAll('.mobile-nav-toggle').forEach(toggle => {
    toggle.addEventListener('click', () => {
      const isOpen = toggle.classList.toggle('open');
      toggle.setAttribute('aria-expanded', isOpen);
      const subId = toggle.id === 'mobilePrep' ? 'mobilePrepSub' : 'mobileGearSub';
      const sub = document.getElementById(subId);
      if (sub) sub.classList.toggle('open', isOpen);
    });
  });

  // Close mobile sub-menus when clicking their links
  document.querySelectorAll('.mobile-nav-sub-link').forEach(link => {
    link.addEventListener('click', () => {
      document.querySelectorAll('.mobile-nav-sub').forEach(s => s.classList.remove('open'));
      document.querySelectorAll('.mobile-nav-toggle').forEach(t => {
        t.classList.remove('open');
        t.setAttribute('aria-expanded', 'false');
      });
    });
  });

  // ─── B. GEAR MARKETPLACE ──────────────────────────────────
  // Managed dynamically by GearMarketplace in trek-api.js (database-driven)


  // ─── C. PHYSICAL READINESS DASHBOARD ──────────────────────

  const sessions = [...document.querySelectorAll('.fitness-timeline-item')];
  const week = new Date();
  week.setDate(week.getDate() - (week.getDay() + 6) % 7);
  const weekKey = 'trekindia-week-' + week.toDateString();
  let completed = [];
  try { completed = JSON.parse(localStorage.getItem(weekKey)) || []; } catch {}
  function renderWeek() {
    sessions.forEach((el, index) => {
      const done = completed.includes(index);
      el.classList.toggle('completed', done);
      el.setAttribute('aria-pressed', String(done));
      el.querySelector('.fitness-tl-meta').textContent = done ? 'Completed' : 'Mark complete';
    });
    const percent = Math.round(100 * completed.length / sessions.length);
    document.getElementById('endurancePct').textContent = percent + '%';
    document.getElementById('enduranceRing').style.strokeDasharray = 100 * Math.PI;
    document.getElementById('enduranceRing').style.strokeDashoffset = Math.PI * (100 - percent);
    document.querySelector('.fitness-circular').setAttribute('aria-label', percent + '% complete');
  }
  sessions.forEach((el, index) => {
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.onclick = () => {
      completed = completed.includes(index) ? completed.filter(i => i !== index) : [...completed, index];
      try { localStorage.setItem(weekKey, JSON.stringify(completed)); } catch {}
      renderWeek();
    };
    el.onkeydown = e => { if (['Enter', ' '].includes(e.key)) { e.preventDefault(); el.click(); } };
  });
  renderWeek();
  document.getElementById('generatePlanBtn').onclick = () => {
    const text = 'TrekIndia · Week of ' + week.toDateString() + '\n\n' + sessions.map(el => el.innerText).join('\n\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    link.download = 'trekindia-training.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  // ─── D. SMART PACKING CHECKLIST ENGINE ─────────────────────────────────

  let CHECKLIST_STORAGE_KEY = 'trekindia_smart_checklist_v2';
  const checklistContainer = document.getElementById('checklistContainer');
  const checklistProgressFill = document.getElementById('checklistProgressFill');
  const checklistProgressLabel = document.getElementById('checklistProgressLabel');
  const checklistPresetPills = document.getElementById('checklistPresetPills');
  const btnAddChecklistItem = document.getElementById('btnAddChecklistItem');
  const customItemModal = document.getElementById('customItemModal');
  const btnCloseCustomItemModal = document.getElementById('btnCloseCustomItemModal');
  const btnCancelCustomItem = document.getElementById('btnCancelCustomItem');
  const formCustomItem = document.getElementById('formCustomItem');
  const customItemId = document.getElementById('customItemId');
  const customItemName = document.getElementById('customItemName');
  const customItemCategory = document.getElementById('customItemCategory');
  const customItemQty = document.getElementById('customItemQty');
  const customItemModalTitle = document.getElementById('customItemModalTitle');
  const saveChecklistBtn = document.getElementById('saveChecklistBtn');
  const exportPdfBtn = document.getElementById('exportPdfBtn');

  // Base checklist catalog
  const BASE_CHECKLIST = [
    { id: 'item1', name: 'Waterproof Shell Jacket', category: 'CLOTHING', checked: false, isCustom: false },
    { id: 'item2', name: 'Headlamp with Spare Batteries', category: 'GEAR', checked: true, isCustom: false },
    { id: 'item3', name: 'Thermal Inner Layers (Top & Bottom)', category: 'CLOTHING', checked: false, isCustom: false },
    { id: 'item4', name: '2L Hydration Bladder / Bottles', category: 'UTILITY', checked: false, isCustom: false },
    { id: 'item5', name: 'Trekking Poles (Collapsible)', category: 'GEAR', checked: false, isCustom: false },
    { id: 'item6', name: 'First Aid Kit & Blister Care', category: 'UTILITY', checked: false, isCustom: false },
    { id: 'item7', name: 'Trail Snacks & Energy Bars', category: 'FOOD', checked: false, isCustom: false },
    { id: 'item8', name: 'Trekking Socks (3 pairs minimum)', category: 'CLOTHING', checked: false, isCustom: false },
    { id: 'item9', name: 'Sunscreen SPF 50+ & Lip Balm', category: 'ACCESSORIES', checked: false, isCustom: false },
    { id: 'item10', name: 'Offline GPX Map & Emergency Whistle', category: 'UTILITY', checked: false, isCustom: false }
  ];

  // Smart preset additions
  const PRESET_EXTRAS = {
    himalayan: [
      { id: 'extra_him_1', name: 'Down Jacket (-10°C Rated)', category: 'CLOTHING', checked: false, isCustom: false },
      { id: 'extra_him_2', name: 'Personal medical supplies recommended by your clinician', category: 'UTILITY', checked: false, isCustom: false },
      { id: 'extra_him_3', name: 'Category 3/4 UV Glacier Sunglasses', category: 'ACCESSORIES', checked: false, isCustom: false },
      { id: 'extra_him_4', name: 'Fleece Mid-layer Jacket', category: 'CLOTHING', checked: false, isCustom: false }
    ],
    monsoon: [
      { id: 'extra_mon_1', name: 'Waterproof Backpack Rain Cover (Heavy Duty)', category: 'GEAR', checked: false, isCustom: false },
      { id: 'extra_mon_2', name: 'Quick-dry Trekking Pants (Synthetic)', category: 'CLOTHING', checked: false, isCustom: false },
      { id: 'extra_mon_3', name: 'Waterproof Dry Bags for Electronics', category: 'UTILITY', checked: false, isCustom: false },
      { id: 'extra_mon_4', name: 'Anti-Leech Socks / Salt Kit', category: 'ACCESSORIES', checked: false, isCustom: false }
    ],
    winter: [
      { id: 'extra_win_1', name: 'Insulated Snow Boots with Grip', category: 'GEAR', checked: false, isCustom: false },
      { id: 'extra_win_2', name: 'Waterproof Ski Gloves + Liner Gloves', category: 'CLOTHING', checked: false, isCustom: false },
      { id: 'extra_win_3', name: 'Microspikes / Crampons for Ice', category: 'GEAR', checked: false, isCustom: false },
      { id: 'extra_win_4', name: 'Vacuum Insulated Hot Flask (Thermos)', category: 'UTILITY', checked: false, isCustom: false }
    ],
    day_hike: [
      { id: 'extra_day_1', name: '20L Compact Daypack', category: 'GEAR', checked: false, isCustom: false },
      { id: 'extra_day_2', name: 'Electrolyte Energy Hydration Powders', category: 'FOOD', checked: false, isCustom: false },
      { id: 'extra_day_3', name: 'UV Protection Sun Hat & Buff', category: 'ACCESSORIES', checked: false, isCustom: false }
    ]
  };

  let currentPreset = 'all';
  let checklistItems = [...BASE_CHECKLIST];

  function getCombinedChecklist() {
    let items = [...checklistItems];
    if (currentPreset !== 'all' && PRESET_EXTRAS[currentPreset]) {
      const extras = PRESET_EXTRAS[currentPreset];
      extras.forEach(extra => {
        if (!items.some(i => i.id === extra.id)) {
          items.push({ ...extra });
        }
      });
    }
    return items;
  }

  function renderChecklistUI() {
    if (!checklistContainer) return;
    const items = getCombinedChecklist();

    checklistContainer.innerHTML = items.map(item => {
      const isChecked = Boolean(item.checked);
      const customBadge = item.isCustom ? `<span class="checklist-custom-tag">Custom</span>` : '';
      const actionButtons = item.isCustom ? `
        <div class="checklist-item-actions">
          <button type="button" class="checklist-item-action-btn edit" data-id="${item.id}" title="Edit Item">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button type="button" class="checklist-item-action-btn delete" data-id="${item.id}" title="Delete Item">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>
          </button>
        </div>
      ` : '';

      return `
        <label class="checklist-item" role="listitem" data-id="${item.id}">
          <input type="checkbox" class="checklist-checkbox" id="${item.id}" ${isChecked ? 'checked' : ''} />
          <span class="checklist-item-name">${escapeHtml(item.name)}${item.qty ? ` <small style="color:var(--text-secondary); font-weight:normal;">(${escapeHtml(item.qty)})</small>` : ''}</span>
          ${customBadge}
          <span class="checklist-category-tag">${escapeHtml(item.category || 'GEAR')}</span>
          ${actionButtons}
        </label>
      `;
    }).join('');

    // Attach custom item actions
    checklistContainer.querySelectorAll('.checklist-item-action-btn.edit').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const id = btn.getAttribute('data-id');
        openEditCustomItemModal(id);
      });
    });

    checklistContainer.querySelectorAll('.checklist-item-action-btn.delete').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const id = btn.getAttribute('data-id');
        deleteCustomItem(id);
      });
    });

    updateChecklistProgress();
  }

  function updateChecklistProgress() {
    if (!checklistContainer) return;
    const all = checklistContainer.querySelectorAll('.checklist-checkbox');
    const checked = checklistContainer.querySelectorAll('.checklist-checkbox:checked');
    const total = all.length;
    const count = checked.length;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;

    if (checklistProgressFill) checklistProgressFill.style.width = pct + '%';
    if (checklistProgressLabel) {
      checklistProgressLabel.textContent = `${count} of ${total} packed`;
    }
  }

  function syncCheckboxStates() {
    if (!checklistContainer) return;
    const checkedMap = {};
    checklistContainer.querySelectorAll('.checklist-checkbox').forEach(cb => {
      checkedMap[cb.id] = cb.checked;
    });

    checklistItems.forEach(i => {
      if (i.id in checkedMap) {
        i.checked = checkedMap[i.id];
      }
    });

    // Save locally
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checklistItems));
    } catch (_) {}
  }

  async function loadChecklist() {
    let loadedFromBackend = false;
    const user = await window.TrekIndiaAuth.ready();
    if (user) CHECKLIST_STORAGE_KEY += ':' + user.user_id;
    if (user)
    try {
      const res = await fetch('/api/profile/checklist', {
        credentials: 'include',
        headers: { 'Accept': 'application/json' }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.items) && data.items.length > 0) {
          checklistItems = data.items;
          loadedFromBackend = true;
        }
      }
    } catch (_) {}

    if (!loadedFromBackend) {
      try {
        const saved = JSON.parse(localStorage.getItem(CHECKLIST_STORAGE_KEY));
        if (Array.isArray(saved) && saved.length > 0) {
          checklistItems = saved;
        }
      } catch (_) {}
    }

    renderChecklistUI();
  }

  async function saveChecklistToStorageAndBackend() {
    syncCheckboxStates();
    let message = 'Save failed';
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checklistItems));
      message = 'Saved on device';
    } catch {}
    if (window.TrekIndiaAuth.getUser()) {
      try {
        const response = await fetch('/api/profile/checklist', {
          method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: checklistItems })
        });
        if (response.ok) return 'Saved to profile';
      } catch {}
    }
    return message;
  }

  function openAddCustomItemModal() {
    if (!customItemModal) return;
    customItemModalTitle.textContent = 'Add Custom Item';
    customItemId.value = '';
    customItemName.value = '';
    customItemCategory.value = 'GEAR';
    customItemQty.value = '';
    customItemModal.style.display = 'flex';
    customItemName.focus();
  }

  function openEditCustomItemModal(id) {
    const item = checklistItems.find(i => i.id === id);
    if (!item || !customItemModal) return;

    customItemModalTitle.textContent = 'Edit Custom Item';
    customItemId.value = item.id;
    customItemName.value = item.name;
    customItemCategory.value = item.category || 'GEAR';
    customItemQty.value = item.qty || '';
    customItemModal.style.display = 'flex';
    customItemName.focus();
  }

  function closeCustomItemModal() {
    if (customItemModal) customItemModal.style.display = 'none';
  }

  function deleteCustomItem(id) {
    if (!confirm('Are you sure you want to remove this item from your checklist?')) return;
    checklistItems = checklistItems.filter(i => i.id !== id);
    saveChecklistToStorageAndBackend();
    renderChecklistUI();
  }

  // Event Listeners for Packing Checklist
  if (checklistContainer) {
    checklistContainer.addEventListener('change', (e) => {
      if (e.target.classList.contains('checklist-checkbox')) {
        syncCheckboxStates();
        updateChecklistProgress();
      }
    });
  }

  if (checklistPresetPills) {
    checklistPresetPills.querySelectorAll('.checklist-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        checklistPresetPills.querySelectorAll('.checklist-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentPreset = btn.getAttribute('data-preset') || 'all';
        renderChecklistUI();
      });
    });
  }

  if (btnAddChecklistItem) {
    btnAddChecklistItem.addEventListener('click', openAddCustomItemModal);
  }

  if (btnCloseCustomItemModal) {
    btnCloseCustomItemModal.addEventListener('click', closeCustomItemModal);
  }

  if (btnCancelCustomItem) {
    btnCancelCustomItem.addEventListener('click', closeCustomItemModal);
  }

  if (formCustomItem) {
    formCustomItem.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = customItemId.value.trim();
      const name = customItemName.value.trim();
      const category = customItemCategory.value.trim();
      const qty = customItemQty.value.trim();

      if (!name) return;

      if (id) {
        // Edit existing
        const idx = checklistItems.findIndex(i => i.id === id);
        if (idx !== -1) {
          checklistItems[idx].name = name;
          checklistItems[idx].category = category;
          checklistItems[idx].qty = qty;
        }
      } else {
        // Add new
        const newId = `custom_${Date.now()}`;
        checklistItems.push({
          id: newId,
          name,
          category,
          qty,
          checked: false,
          isCustom: true
        });
      }

      closeCustomItemModal();
      saveChecklistToStorageAndBackend();
      renderChecklistUI();
    });
  }

  if (saveChecklistBtn) {
    saveChecklistBtn.addEventListener('click', async () => {
      saveChecklistBtn.textContent = await saveChecklistToStorageAndBackend();
      setTimeout(() => {
        saveChecklistBtn.innerHTML = `
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
            <polyline points="17 21 17 13 7 13 7 21" />
            <polyline points="7 3 7 8 15 8" />
          </svg>
          Save List
        `;
      }, 2000);
    });
  }

  if (exportPdfBtn) {
    exportPdfBtn.addEventListener('click', () => {
      syncCheckboxStates();
      const items = getCombinedChecklist();
      const total = items.length;
      const packed = items.filter(i => i.checked).length;
      const categories = {};

      items.forEach(i => {
        const cat = i.category || 'GEAR';
        if (!categories[cat]) categories[cat] = [];
        categories[cat].push(i);
      });

      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        alert('Please allow popups to export your checklist as a printable PDF.');
        return;
      }

      const categorySectionsHtml = Object.keys(categories).map(cat => {
        const catItems = categories[cat];
        return `
          <div style="margin-bottom: 24px;">
            <h3 style="font-size: 14px; text-transform: uppercase; color: #285D2A; border-bottom: 2px solid #E1E7E2; padding-bottom: 4px; margin-bottom: 12px; letter-spacing: 0.05em;">
              ${cat} (${catItems.length})
            </h3>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
              ${catItems.map(item => `
                <div style="display: flex; align-items: center; gap: 10px; font-size: 13px; color: #17231A; padding: 4px 0;">
                  <span style="font-size: 16px; color: ${item.checked ? '#285D2A' : '#999'};">${item.checked ? '☑' : '☐'}</span>
                  <span style="${item.checked ? 'text-decoration: line-through; color: #6B766F;' : ''}">${escapeHtml(item.name)}${item.qty ? ` <small>(${escapeHtml(item.qty)})</small>` : ''}</span>
                </div>
              `).join('')}
            </div>
          </div>
        `;
      }).join('');

      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>TrekIndia Smart Packing Checklist</title>
          <style>
            body { font-family: 'Inter', -apple-system, sans-serif; padding: 40px; color: #17231A; max-width: 800px; margin: auto; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #285D2A; padding-bottom: 16px; margin-bottom: 24px;">
            <div>
              <h1 style="margin: 0; color: #285D2A; font-size: 24px;">TrekIndia Explorer Checklist</h1>
              <div style="font-size: 13px; color: #6B766F; margin-top: 4px;">Generated on ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
            </div>
            <div style="text-align: right;">
              <div style="font-size: 18px; font-weight: 700; color: #285D2A;">${packed} of ${total} Packed (${Math.round((packed / total) * 100)}%)</div>
              <div style="font-size: 12px; color: #6B766F;">Trail-Ready Status</div>
            </div>
          </div>
          ${categorySectionsHtml}
          <div style="margin-top: 40px; padding-top: 16px; border-top: 1px solid #E1E7E2; font-size: 11px; color: #6B766F; text-align: center;">
            TrekIndia Platform · Designed for Safe & Sustainable Mountain Expeditions · trekindia.com
          </div>
          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
        </html>
      `);
      printWindow.document.close();
    });
  }

  // Load checklist on init
  if (checklistContainer) {
    loadChecklist();
  }

  // ─── E. WATER PLANNER ─────────────────────────────────────

  const waterHours = document.getElementById('waterHours');
  const waterRate = document.getElementById('waterRate');
  const waterHoursVal = document.getElementById('waterHoursVal');
  const waterRateVal = document.getElementById('waterRateVal');
  const waterResult = document.getElementById('waterResult');

  function calculateWater() {
    if (!waterHours || !waterRate) return;
    const hours = Number(waterHours.value);
    const rate = Number(waterRate.value);
    waterHoursVal.textContent = hours + (hours === 1 ? ' hour' : ' hours');
    waterRateVal.textContent = rate + ' ml per hour';
    waterResult.textContent = (hours * rate / 1000).toLocaleString('en-IN') + ' L';
  }

  waterHours?.addEventListener('input', calculateWater);
  waterRate?.addEventListener('input', calculateWater);
  // Init on load
  calculateWater();

  // ─── F. CLOTHING GUIDE TABS ───────────────────────────────

  const clothingData = {
    winter: {
      label: 'Himalayan Winter',
      icon: '❄️',
      layers: [
        'Thermal Base Layer (Moisture Wicking)',
        'Mid-Weight Fleece Jacket',
        'Heavy Down Puffer (700+ Fill)',
        'Windbreaker Outer Shell',
        'Balaclava & Thermal Gloves',
        'Insulated Trekking Boots',
      ]
    },
    summer: {
      label: 'Alpine Summer',
      icon: '☀️',
      layers: [
        'Moisture-Wicking T-Shirt (Merino Wool)',
        'Light Softshell Jacket',
        'Windproof Outer Layer',
        'UV-Protection Cap & Sunglasses',
        'Lightweight Trekking Pants',
        'Ventilated Trail Shoes',
      ]
    },
    monsoon: {
      label: 'Monsoon Season',
      icon: '🌧️',
      layers: [
        'Quick-Dry Base Layer',
        'Waterproof Rain Jacket (Taped Seams)',
        'Waterproof Over-Pants',
        'Waterproof Backpack Cover',
        'Anti-Leech Gaiters',
        'Waterproof Trekking Boots',
      ]
    },
    snow: {
      label: 'Snow Trekking',
      icon: '🏔️',
      layers: [
        'Heavy Thermal Base Set (Top + Bottom)',
        'Insulated Mid-Layer Jacket',
        'Hardshell Outer Shell (Gore-Tex)',
        'Down Pants for Camp',
        'Crampon-Compatible Boots',
        'Mountaineering Gloves (3-Layer)',
      ]
    }
  };

  const clothingPanel = document.getElementById('clothingPanel');

  function renderClothingPanel(season) {
    if (!clothingPanel) return;
    const data = clothingData[season] || clothingData.winter;
    clothingPanel.innerHTML = `
      <div class="clothing-season-name">
        <span>${data.label}</span>
        <span class="clothing-season-icon">${data.icon}</span>
      </div>
      <ul class="clothing-layer-list" aria-label="Clothing layers for ${data.label}">
        ${data.layers.map(l => `<li class="clothing-layer-item">${l}</li>`).join('')}
      </ul>
    `;
    clothingPanel.style.opacity = '0';
    clothingPanel.style.transform = 'translateY(8px)';
    requestAnimationFrame(() => {
      clothingPanel.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
      clothingPanel.style.opacity = '1';
      clothingPanel.style.transform = 'translateY(0)';
    });
  }

  // Init clothing panel
  renderClothingPanel('winter');

  document.querySelectorAll('.clothing-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.clothing-tab').forEach(t => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      renderClothingPanel(tab.dataset.season);
    });
  });

  // ─── TREKINDIA AI ECOSYSTEM INITIALIZATION ────────────────
  if (window.TrekIndiaAI) {
    window.TrekIndiaAI.initPhotoDiscovery('photoDiscoveryContainer');
    window.TrekIndiaAI.initTrekVision('homeTrekVisionContainer');
  }

});

