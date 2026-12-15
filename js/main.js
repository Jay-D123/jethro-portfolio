// ===== Water ripple background =====
const canvas = document.getElementById('ripple');
const ctx = canvas.getContext('2d');
const toggle = document.getElementById('rippleToggle');

const SCALE = 4;      // mas mataas = mas magaan pero mas malabo
const DAMP = 0.97;    // mas malapit sa 1 = mas matagal mawala ang alon

let w, h, cur, prev, img;
toggle.checked = true;   // naka-on agad kapag binuksan ang page
let enabled = true;
let pausedForWarp = false;   // ipapahinga ang ripple habang tumatakbo ang warp

// 1. Ihanda ang canvas
function resize() {
  w = Math.ceil(window.innerWidth / SCALE);
  h = Math.ceil(window.innerHeight / SCALE);
  canvas.width = w;
  canvas.height = h;
  cur = new Float32Array(w * h);
  prev = new Float32Array(w * h);
  img = ctx.createImageData(w, h);
}

// 2. Maglagay ng "patak" sa pwesto ng cursor
function drop(x, y, strength) {
  const cx = Math.floor(x / SCALE);
  const cy = Math.floor(y / SCALE);
  const r = 3;
  for (let j = -r; j <= r; j++) {
    for (let i = -r; i <= r; i++) {
      const px = cx + i;
      const py = cy + j;
      if (px > 0 && px < w - 1 && py > 0 && py < h - 1 && i * i + j * j <= r * r) {
        prev[py * w + px] += strength;
      }
    }
  }
}

// 3. Kalkulahin kung paano kumakalat ang alon
function step() {
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      cur[i] = ((prev[i - 1] + prev[i + 1] + prev[i - w] + prev[i + w]) / 2 - cur[i]) * DAMP;
    }
  }
  [prev, cur] = [cur, prev];
}

// 4. Kulayan ang canvas base sa taas ng alon
function render() {
  const d = img.data;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const slope = (prev[i - 1] - prev[i + 1]) + (prev[i - w] - prev[i + w]);
      const a = Math.min(160, Math.max(0, slope) * 0.8);
      const p = i * 4;
      d[p] = 200;
      d[p + 1] = 40;
      d[p + 2] = 50;
      d[p + 3] = a;
    }
  }
  ctx.putImageData(img, 0, 0);
}

// 5. Loop
function loop() {
  if (enabled && !pausedForWarp) {
    step();
    render();
  }
  requestAnimationFrame(loop);
}

// 6. Mouse at touch
window.addEventListener('mousemove', (e) => {
  if (!enabled) return;
  const speed = Math.min(30, Math.hypot(e.movementX, e.movementY));
  drop(e.clientX, e.clientY, speed * 6);
});

window.addEventListener('touchmove', (e) => {
  if (!enabled) return;
  const t = e.touches[0];
  drop(t.clientX, t.clientY, 120);
}, { passive: true });

// 7. Toggle
toggle.addEventListener('change', () => {
  enabled = toggle.checked;
  if (!enabled) {
    cur.fill(0);
    prev.fill(0);
    ctx.clearRect(0, 0, w, h);
  }
});

window.addEventListener('resize', resize);

resize();
loop();

// ===== 3D Curved Carousels (hold+slide / drag rotation) =====
function initCarousel(modalId, openSelector, options = {}) {
  const modal = document.getElementById(modalId);
  if (!modal) return;

  const stage = modal.querySelector('.stage');
  const slides = [...stage.querySelectorAll('.slide')];
  const dotsBox = modal.querySelector('.dots');
  const prevBtn = modal.querySelector('.car-prev');
  const nextBtn = modal.querySelector('.car-next');
  const videos = modal.querySelectorAll('video');
  const n = slides.length;

  let current = Math.floor((n - 1) / 2);
  let virtual = current;
  let target = current;
  let rafId = null;

  let dragging = false;
  let didDrag = false;
  let suppressContextMenu = false;
  let dragStartX = 0;
  let dragLastX = 0;
  let dragStartTarget = 0;
  let dragVelocity = 0;

  function pauseAll(except) {
    videos.forEach((v) => { if (v !== except) v.pause(); });
  }

  function wrapIndex(idx) {
    return ((idx % n) + n) % n;
  }

  // shortest floating offset on the ring around `center`
  function wrapOffsetFloat(i, center = virtual) {
    let o = ((i - center) % n + n) % n;
    if (o > n / 2) o -= n;
    return o;
  }

  function updateDots(activeIdx) {
    dotsBox.querySelectorAll('.dot').forEach((dot, i) => {
      dot.classList.toggle('active', i === activeIdx);
    });
  }

  function renderCarousel() {
    const stageW = stage.clientWidth || 640;
    const slideW = slides[0] ? slides[0].offsetWidth || 200 : 200;
    const angleStepDeg = 35;
    const desiredRadius = (slideW * 0.9) / Math.sin((angleStepDeg * Math.PI) / 180);
    const radius = Math.min(desiredRadius, Math.max(175, stageW * 0.56));

    slides.forEach((slide, i) => {
      const offset = wrapOffsetFloat(i, virtual);
      const abs = Math.abs(offset);
      const rad = offset * ((angleStepDeg * Math.PI) / 180);
      const tx = Math.sin(rad) * radius;
      const tz = (Math.cos(rad) - 1) * radius * 0.85;
      const rotY = offset * angleStepDeg;
      const scale = Math.max(0.7, 1 - abs * 0.09);
      const brightness = Math.max(0.32, 1 - abs * 0.25);
      const opacity = abs > 2.25 ? 0 : Math.max(0, 1 - Math.max(0, abs - 1.35) * 1.1);

      slide.style.transform =
        `translate3d(calc(-50% + ${tx.toFixed(1)}px), 0, ${tz.toFixed(1)}px) ` +
        `rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      slide.style.filter = `brightness(${brightness.toFixed(2)})`;
      slide.style.opacity = opacity.toFixed(3);
      slide.style.zIndex = String(Math.round(100 - abs * 20));
      slide.classList.toggle('hidden', abs > 2.25);
    });

    updateDots(wrapIndex(Math.round(virtual)));
  }

  function animate() {
    const diff = target - virtual;
    if (Math.abs(diff) < 0.002 && !dragging) {
      virtual = target;
      renderCarousel();
      rafId = null;
      return;
    }
    virtual += diff * (dragging ? 0.35 : 0.16);
    renderCarousel();
    rafId = requestAnimationFrame(animate);
  }

  function wake() {
    if (!rafId) rafId = requestAnimationFrame(animate);
  }

  function setTarget(nextTarget) {
    target = nextTarget;
    const nextCurrent = wrapIndex(Math.round(target));
    if (nextCurrent !== current) {
      current = nextCurrent;
      pauseAll();
    }
    wake();
  }

  function goToIndex(index) {
    const step = wrapOffsetFloat(index, Math.round(target));
    setTarget(Math.round(target) + step);
  }

  function stepBy(delta) {
    setTarget(Math.round(target) + delta);
  }

  function openModal() {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => renderCarousel());
  }

  function closeModal() {
    pauseAll();
    if (options.onClose) options.onClose();
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  document.querySelectorAll(openSelector).forEach((el) => {
    el.addEventListener('click', openModal);
  });
  modal.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', closeModal);
  });

  slides.forEach((_, i) => {
    const dot = document.createElement('button');
    dot.className = 'dot';
    dot.setAttribute('aria-label', 'Item ' + (i + 1));
    dot.addEventListener('click', () => goToIndex(i));
    dotsBox.appendChild(dot);
  });

  slides.forEach((slide, i) => {
    const video = slide.querySelector('video');
    const playBtn = slide.querySelector('.play-btn');

    slide.addEventListener('click', () => {
      if (didDrag) {
        didDrag = false;
        return;
      }
      if (i !== current) {
        goToIndex(i);
        return;
      }
      if (video) {
        if (video.paused) {
          pauseAll(video);
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      } else if (options.onCenterClick) {
        options.onCenterClick(slide);
      }
    });

    if (video && playBtn) {
      video.addEventListener('play', () => { playBtn.style.display = 'none'; });
      video.addEventListener('pause', () => { playBtn.style.display = ''; });
      video.addEventListener('ended', () => {
        video.currentTime = 0;
        playBtn.style.display = '';
      });
    }
  });

  prevBtn.addEventListener('click', () => stepBy(-1));
  nextBtn.addEventListener('click', () => stepBy(1));

  window.addEventListener('keydown', (e) => {
    if (!modal.classList.contains('open')) return;
    if (e.key === 'Escape') {
      if (options.onEscape && options.onEscape()) return;
      closeModal();
    }
    if (e.key === 'ArrowLeft') stepBy(-1);
    if (e.key === 'ArrowRight') stepBy(1);
  });

  // Hold + slide rotation (left-drag, right-drag, and touch swipe)
  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    dragging = true;
    didDrag = false;
    suppressContextMenu = e.button === 2;
    dragStartX = e.clientX;
    dragLastX = e.clientX;
    dragStartTarget = target;
    dragVelocity = 0;
    stage.classList.add('is-dragging');
  });

  stage.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dxTotal = e.clientX - dragStartX;
    if (!didDrag && Math.abs(dxTotal) > 8) {
      didDrag = true;
      if (stage.setPointerCapture) stage.setPointerCapture(e.pointerId);
    }
    dragVelocity = e.clientX - dragLastX;
    dragLastX = e.clientX;
    setTarget(dragStartTarget - dxTotal / 145);
  });

  stage.addEventListener('contextmenu', (e) => {
    if (suppressContextMenu || didDrag) {
      e.preventDefault();
      suppressContextMenu = false;
    }
  });

  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove('is-dragging');
    const flick = Math.abs(dragVelocity) > 5 ? -Math.sign(dragVelocity) * 0.55 : 0;
    setTarget(Math.round(target + flick));
    if (didDrag) setTimeout(() => { didDrag = false; }, 40);
  };

  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  window.addEventListener('resize', () => {
    if (modal.classList.contains('open')) renderCarousel();
  });

  renderCarousel();
}

// poster: palakihin kapag in-click ang nasa gitna
const posterZoom = document.getElementById('posterZoom');
const posterZoomImg = posterZoom.querySelector('img');

function openZoom(slide) {
  const pic = slide.querySelector('img');
  posterZoomImg.src = pic.src;
  posterZoomImg.alt = pic.alt;
  posterZoom.classList.add('open');
}
function closeZoom() {
  posterZoom.classList.remove('open');
}
posterZoom.addEventListener('click', closeZoom);

initCarousel('videoModal', '[data-open-videos]');
initCarousel('posterModal', '[data-open-posters]', {
  onCenterClick: openZoom,
  onEscape: () => {
    if (posterZoom.classList.contains('open')) { closeZoom(); return true; }
    return false;
  },
  onClose: closeZoom,
});

// ===== Web Projects popup =====
function initWebProjects() {
  const modal = document.getElementById('webModal');
  if (!modal) return;

  const cards = [...modal.querySelectorAll('.wp-card')];
  const dotsBox = modal.querySelector('.dots');
  const prevBtn = modal.querySelector('.wp-prev');
  const nextBtn = modal.querySelector('.wp-next');
  let current = 0;

  // ipakita ang isang project card lang
  function show(index) {
    const n = cards.length;
    current = ((index % n) + n) % n;   // paikot
    cards.forEach((c, i) => c.classList.toggle('active', i === current));
    dotsBox.querySelectorAll('.dot').forEach((d, i) => {
      d.classList.toggle('active', i === current);
    });
  }

  function openModal() {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  document.querySelectorAll('[data-open-webprojects]').forEach((el) => {
    el.addEventListener('click', openModal);
  });
  modal.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', closeModal);
  });

  // dots (isa bawat project)
  cards.forEach((_, i) => {
    const dot = document.createElement('button');
    dot.className = 'dot';
    dot.setAttribute('aria-label', 'Project ' + (i + 1));
    dot.addEventListener('click', () => show(i));
    dotsBox.appendChild(dot);
  });

  // isang project pa lang: itago ang arrows at dots
  if (cards.length < 2) {
    prevBtn.style.display = 'none';
    nextBtn.style.display = 'none';
    dotsBox.style.display = 'none';
  }

  prevBtn.addEventListener('click', () => show(current - 1));
  nextBtn.addEventListener('click', () => show(current + 1));

  window.addEventListener('keydown', (e) => {
    if (!modal.classList.contains('open')) return;
    if (document.getElementById('galleryModal').classList.contains('open')) return;   // gallery muna ang sasalo ng keys
    if (e.key === 'Escape') closeModal();
    if (e.key === 'ArrowLeft') show(current - 1);
    if (e.key === 'ArrowRight') show(current + 1);
  });

  show(0);
}

initWebProjects();

// ===== Screenshot gallery (Layer 3) =====
// isang array bawat project, sunod sa pagkakasunod ng .wp-card
const webGalleries = [

    [
    { src: 'assets/webprojects/hris/hris-1-dashboard.png',  caption: 'Dashboard' },
    { src: 'assets/webprojects/hris/hris-2-attendance.png', caption: 'My Attendance' },
    { src: 'assets/webprojects/hris/hris-3-calendar.png',   caption: 'Calendar' },
    { src: 'assets/webprojects/hris/hris-4-leave.png',      caption: 'My Leave' },
  ],

  [
    { src: 'assets/webprojects/capstone/web-1-inventory.png',       caption: 'Inventory List (web)' },
    { src: 'assets/webprojects/capstone/web-2-recipes.png',         caption: 'Recipe Management (web)' },
    { src: 'assets/webprojects/capstone/web-3-waste-tracking.png',  caption: 'Waste Tracking (web)' },
    { src: 'assets/webprojects/capstone/mobile-1-order-process.png',  caption: 'Order Process (mobile)' },
    { src: 'assets/webprojects/capstone/mobile-2-order-summary.png',  caption: 'Order Summary and Payment (mobile)' },
    { src: 'assets/webprojects/capstone/mobile-3-inventory.png',      caption: 'Inventory List (mobile)' },
    { src: 'assets/webprojects/capstone/mobile-4-transfer.png',       caption: 'Transfer Inventory (mobile)' },
  ],

  [
    { src: 'assets/webprojects/diwa/diwa-1-notes.png',     caption: 'Notes & Labels Board' },
    { src: 'assets/webprojects/diwa/diwa-2-checklist.png', caption: 'Interactive Checklist Modal' },
    { src: 'assets/webprojects/diwa/diwa-3-reminders.png', caption: 'Reminders' },
    { src: 'assets/webprojects/diwa/diwa-4-calendar.png',  caption: 'Calendar & Holidays' },
  ],

  [
    { src: 'assets/webprojects/banking/banking-1-accounts.png', caption: 'Accounts & Balance Inquiry' },
    { src: 'assets/webprojects/banking/banking-2-transfer.png', caption: 'Deposit, Withdraw & Transfer' },
    { src: 'assets/webprojects/banking/banking-3-history.png',  caption: 'Transaction History & Rotational Logs' },
  ],
];

const gallery = document.getElementById('galleryModal');
const galImg = gallery.querySelector('.gal-img');
const galCaption = gallery.querySelector('.gal-caption');
const galStage = gallery.querySelector('.gal-stage');
let galItems = [];
let galIndex = 0;

function showShot(i) {
  const n = galItems.length;
  galIndex = ((i % n) + n) % n;           // paikot
  const item = galItems[galIndex];
  galImg.classList.remove('zoomed');
  galImg.style.transformOrigin = '';
  galImg.src = item.src;
  galImg.alt = item.caption;
  galCaption.textContent = (galIndex + 1) + ' / ' + n + '  ·  ' + item.caption;
}

function openGallery(projectIndex) {
  galItems = webGalleries[projectIndex] || [];
  if (!galItems.length) return;
  showShot(0);
  gallery.classList.add('open');
  gallery.setAttribute('aria-hidden', 'false');
}

function closeGallery() {
  gallery.classList.remove('open');
  gallery.setAttribute('aria-hidden', 'true');
}

// buksan mula sa preview ng bawat project card
document.querySelectorAll('#webModal .wp-card').forEach((card, i) => {
  const count = card.querySelector('.wp-count');
  if (count && webGalleries[i]) count.textContent = webGalleries[i].length + ' screenshots';
  card.querySelector('.wp-preview').addEventListener('click', () => openGallery(i));
});

gallery.querySelector('.gal-prev').addEventListener('click', () => showShot(galIndex - 1));
gallery.querySelector('.gal-next').addEventListener('click', () => showShot(galIndex + 1));
gallery.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', closeGallery));

// zoom: click para palakihin sa pwesto ng cursor, click ulit para ibalik
galImg.addEventListener('click', (e) => {
  if (galImg.classList.contains('zoomed')) {
    galImg.classList.remove('zoomed');
    return;
  }
  const r = galImg.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * 100;
  const y = ((e.clientY - r.top) / r.height) * 100;
  galImg.style.transformOrigin = x + '% ' + y + '%';
  galImg.classList.add('zoomed');
});

// keyboard
window.addEventListener('keydown', (e) => {
  if (!gallery.classList.contains('open')) return;
  if (e.key === 'Escape') closeGallery();
  if (e.key === 'ArrowLeft') showShot(galIndex - 1);
  if (e.key === 'ArrowRight') showShot(galIndex + 1);
});

// swipe
let galStartX = null;
galStage.addEventListener('touchstart', (e) => {
  galStartX = e.touches[0].clientX;
}, { passive: true });
galStage.addEventListener('touchend', (e) => {
  if (galStartX === null) return;
  const dx = e.changedTouches[0].clientX - galStartX;
  if (Math.abs(dx) > 40) showShot(galIndex + (dx < 0 ? 1 : -1));
  galStartX = null;
});

// ===== Fixed nav backdrop & active section on scroll =====
const navEl = document.querySelector('.nav');
const navLinks = [...document.querySelectorAll('.nav-links a[href^="#"]')];
const navSections = navLinks
  .map((link) => ({ link, el: document.querySelector(link.getAttribute('href')) }))
  .filter((item) => item.el);

const syncNavState = () => {
  if (navEl) {
    navEl.classList.toggle('scrolled', window.scrollY > 20);
    const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollableHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollableHeight)) : 0;
    navEl.style.setProperty('--scroll-progress', progress.toFixed(4));
  }
  if (!navSections.length) return;

  const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
  let activeId = navSections[0].el.id;

  if (atBottom) {
    activeId = navSections[navSections.length - 1].el.id;
  } else {
    const line = (navEl ? navEl.offsetHeight : 64) + 120;
    let bestTop = -Infinity;
    for (const { el } of navSections) {
      const top = el.getBoundingClientRect().top;
      if (top <= line && top > bestTop) {
        bestTop = top;
        activeId = el.id;
      }
    }
  }

  navLinks.forEach((link) => {
    link.classList.toggle('active', link.getAttribute('href') === `#${activeId}`);
  });
};
syncNavState();
window.addEventListener('scroll', syncNavState, { passive: true });

// ===== Subtle pointer spotlight on primary cards and buttons =====
const spotlightTargets = document.querySelectorAll('.btn, .service-card, .exp-card');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reduceSpotlightMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (finePointer && !reduceSpotlightMotion) {
  spotlightTargets.forEach((target) => {
    target.addEventListener('pointermove', (event) => {
      const bounds = target.getBoundingClientRect();
      const x = ((event.clientX - bounds.left) / bounds.width) * 100;
      const y = ((event.clientY - bounds.top) / bounds.height) * 100;
      target.style.setProperty('--spot-x', `${x.toFixed(1)}%`);
      target.style.setProperty('--spot-y', `${y.toFixed(1)}%`);
    });
    target.addEventListener('pointerleave', () => {
      target.style.removeProperty('--spot-x');
      target.style.removeProperty('--spot-y');
    });
  });
}

// ===== Tool category filters =====
const toolFilters = [...document.querySelectorAll('.tool-filter')];
const tools = [...document.querySelectorAll('.tool')];
const skillsGroups = [...document.querySelectorAll('.skills-group')];

const clearToolSelection = () => {
  tools.forEach((tool) => {
    tool.classList.remove('is-selected');
    tool.setAttribute('aria-pressed', 'false');
  });
};

toolFilters.forEach((filter) => {
  filter.addEventListener('click', () => {
    const category = filter.dataset.filter;
    toolFilters.forEach((item) => {
      const active = item === filter;
      item.classList.toggle('active', active);
      item.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    clearToolSelection();

    tools.forEach((tool) => {
      const categories = (tool.dataset.category || '').split(/\s+/);
      tool.classList.toggle('is-filtered', category !== 'all' && !categories.includes(category));
    });

    skillsGroups.forEach((group) => {
      group.classList.remove('is-related');
    });
  });
});

const selectTool = (tool) => {
  const wasSelected = tool.classList.contains('is-selected');
  clearToolSelection();
  if (wasSelected) {
    skillsGroups.forEach((group) => group.classList.remove('is-related'));
    return;
  }

  tool.classList.add('is-selected');
  tool.setAttribute('aria-pressed', 'true');
  const relatedSkills = (tool.dataset.skills || '').split(/\s+/);
  skillsGroups.forEach((group) => {
    const label = group.querySelector('.skill-label');
    const groupType = label && label.textContent.toLowerCase().includes('video') ? 'video' : 'technical';
    group.classList.toggle('is-related', relatedSkills.includes(groupType));
  });
};

tools.forEach((tool) => {
  tool.addEventListener('click', () => selectTool(tool));
  tool.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      selectTool(tool);
    }
  });
});

// ===== Interactive hanging ID card (About) =====
const idStage = document.getElementById('aboutIdStage');
const idWrap = document.getElementById('idCard');
const idLanyard = document.getElementById('idLanyard');
const idHint = document.getElementById('idHint');
const idInner = idWrap ? idWrap.querySelector('.id-card') : null;

if (idStage && idWrap && idLanyard && idInner) {
  const idCanHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const idReduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let x = 0, y = 0;
  let vx = 0, vy = 0;
  let cardDeg = 0, vDeg = 0;
  let rx = 0, ry = 0;
  let targetRx = 0, targetRy = 0;
  let gx = 50, gy = 25;

  let dragging = false;
  let dragStartX = 0, dragStartY = 0;
  let originX = 0, originY = 0;
  let dragTargetX = 0, dragTargetY = 0;
  let rafId = null;

  const getMetric = (name, fallback) => {
    const val = parseFloat(getComputedStyle(idStage).getPropertyValue(name));
    return Number.isFinite(val) ? val : fallback;
  };

  const rubber = (val, limit, cap) => {
    const abs = Math.abs(val);
    if (abs <= limit) return val;
    const extra = Math.min(cap, limit + (abs - limit) * 0.34);
    return Math.sign(val) * extra;
  };

  const renderBadge = () => {
    const restY = getMetric('--id-rest-y', 92);
    const slotY = getMetric('--id-slot-y', 14);
    const dy = Math.max(24, restY + slotY + y + 4);
    const dx = x;
    const strapLen = Math.hypot(dx, dy);
    const strapDeg = -Math.atan2(dx, dy) * (180 / Math.PI);

    idLanyard.style.height = strapLen.toFixed(1) + 'px';
    idLanyard.style.transform = `translateX(-50%) rotate(${strapDeg.toFixed(2)}deg)`;

    idWrap.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${cardDeg.toFixed(2)}deg)`;
    idInner.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    idInner.style.setProperty('--gx', gx.toFixed(1) + '%');
    idInner.style.setProperty('--gy', gy.toFixed(1) + '%');

    return strapDeg;
  };

  const stepBadge = () => {
    const restY = getMetric('--id-rest-y', 92);
    const slotY = getMetric('--id-slot-y', 14);
    const dy = Math.max(24, restY + slotY + y + 4);
    const strapDeg = -Math.atan2(x, dy) * (180 / Math.PI);

    if (dragging) {
      const nextX = x + (dragTargetX - x) * 0.45;
      const nextY = y + (dragTargetY - y) * 0.45;
      vx = nextX - x;
      vy = nextY - y;
      x = nextX;
      y = nextY;
    } else {
      vx = (vx - x * 0.085) * 0.84;
      vy = (vy - y * 0.095) * 0.82;
      x += vx;
      y += vy;
    }

    const targetDeg = strapDeg * 0.72 + vx * 0.38;
    vDeg = (vDeg + (targetDeg - cardDeg) * 0.16) * 0.82;
    cardDeg += vDeg;

    if (dragging) {
      targetRx = Math.max(-14, Math.min(14, -vy * 0.7));
      targetRy = Math.max(-16, Math.min(16, vx * 0.7 + x * 0.05));
    }
    rx += (targetRx - rx) * 0.18;
    ry += (targetRy - ry) * 0.18;

    renderBadge();

    const settled =
      !dragging &&
      Math.abs(x) < 0.06 && Math.abs(y) < 0.06 &&
      Math.abs(vx) < 0.06 && Math.abs(vy) < 0.06 &&
      Math.abs(cardDeg) < 0.06 && Math.abs(vDeg) < 0.06 &&
      Math.abs(targetRx - rx) < 0.05 && Math.abs(targetRy - ry) < 0.05;

    if (settled) {
      x = 0; y = 0; vx = 0; vy = 0; cardDeg = 0; vDeg = 0;
      rx = targetRx; ry = targetRy;
      renderBadge();
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(stepBadge);
  };

  const wakeBadge = () => {
    if (!rafId) rafId = requestAnimationFrame(stepBadge);
  };

  idWrap.addEventListener('pointerdown', (e) => {
    if (e.button && e.button !== 0) return;
    dragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    originX = x;
    originY = y;
    dragTargetX = x;
    dragTargetY = y;
    idWrap.classList.add('is-dragging');
    if (idHint) idHint.classList.add('hidden');
    if (idWrap.setPointerCapture) idWrap.setPointerCapture(e.pointerId);
    wakeBadge();
  });

  idWrap.addEventListener('pointermove', (e) => {
    const r = idWrap.getBoundingClientRect();
    if (r.width && r.height) {
      gx = Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100));
      gy = Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100));
    }

    if (dragging) {
      const rawX = originX + (e.clientX - dragStartX);
      const rawY = originY + (e.clientY - dragStartY);
      const minY = -(getMetric('--id-rest-y', 92) - 24);
      dragTargetX = rubber(rawX, 145, 220);
      dragTargetY = rawY < minY ? minY : rubber(rawY, 105, 165);
      wakeBadge();
    } else if (idCanHover && r.width && r.height) {
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      targetRx = -ny * 12;
      targetRy = nx * 14;
      wakeBadge();
    }
  });

  const releaseBadge = () => {
    if (!dragging) return;
    dragging = false;
    idWrap.classList.remove('is-dragging');
    targetRx = 0;
    targetRy = 0;
    wakeBadge();
  };

  idWrap.addEventListener('pointerup', releaseBadge);
  idWrap.addEventListener('pointercancel', releaseBadge);
  idWrap.addEventListener('pointerleave', () => {
    if (!dragging) {
      targetRx = 0;
      targetRy = 0;
      gx = 50;
      gy = 25;
      wakeBadge();
    }
  });

  // Keyboard nudge support (Space/Enter swings the badge)
  idWrap.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      vx += 14;
      vy += 6;
      if (idHint) idHint.classList.add('hidden');
      wakeBadge();
    }
  });

  // Gentle sway when About scrolls into view
  if (!idReduceMotion && 'IntersectionObserver' in window) {
    let nudged = false;
    const idObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && !nudged) {
          nudged = true;
          vx = 7;
          vy = 3;
          wakeBadge();
        }
      });
    }, { threshold: 0.35 });
    idObserver.observe(idStage);
  }

  renderBadge();
}

// ===== 3D glass tilt on Education emblems =====
const eduHoverOk = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
if (eduHoverOk) {
  document.querySelectorAll('.edu-card').forEach((card) => {
    const glass = card.querySelector('.edu-glass');
    if (!glass) return;

    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      glass.style.transform = `rotateX(${(-ny * 22).toFixed(1)}deg) rotateY(${(nx * 24).toFixed(1)}deg)`;
    });

    card.addEventListener('pointerleave', () => {
      glass.style.transform = '';
    });
  });
}

// ===== Contact form (Web3Forms) =====
const contactForm = document.getElementById('contactForm');
const formStatus = document.getElementById('formStatus');

if (contactForm && formStatus) {
  const submitBtn = contactForm.querySelector('.form-submit');

  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const keyInput = contactForm.querySelector('input[name="access_key"]');
    const accessKey = keyInput ? keyInput.value.trim() : '';

    if (!accessKey || accessKey === 'YOUR_WEB3FORMS_ACCESS_KEY') {
      formStatus.className = 'form-status err';
      formStatus.textContent = 'Add your Web3Forms access key in index.html to enable direct sending.';
      return;
    }

    if (submitBtn) submitBtn.disabled = true;
    formStatus.className = 'form-status';
    formStatus.textContent = 'Sending...';

    try {
      const res = await fetch(contactForm.action, {
        method: 'POST',
        body: new FormData(contactForm),
      });
      const data = await res.json();
      if (data.success) {
        formStatus.className = 'form-status ok';
        formStatus.textContent = 'Message sent! I will get back to you soon.';
        contactForm.reset();
      } else {
        throw new Error(data.message || 'Failed to send');
      }
    } catch {
      formStatus.className = 'form-status err';
      formStatus.textContent = 'Could not send right now. Please email jethrodometita.work@gmail.com.';
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

// ===== Back to top =====
const toTop = document.getElementById('toTop');

if (toTop) {
  toTop.addEventListener('click', (e) => {
    cancelSmoothScroll();
    if (reduceMotionQuery.matches) {
      window.scrollTo(0, 0);
      return;
    }
    const r = toTop.getBoundingClientRect();
    const ox = e.clientX || (r.left + r.width / 2);
    const oy = e.clientY || (r.top + r.height / 2);
    playWarp(ox, oy);
    smoothScrollTo(0, WARP_MS);
  });
}

// ===== Hero parallax =====
const heroEl = document.querySelector('.hero');
const heroPhoto = document.querySelector('.hero-photo');
const heroCircle = document.querySelector('.hero-circle');

// para sa may mouse lang, at hindi sa mga ayaw ng galaw
const canParallax =
  window.matchMedia('(hover: hover) and (pointer: fine)').matches;

if (heroEl && heroPhoto && heroCircle && canParallax) {
  let targetX = 0, targetY = 0;   // saan papunta
  let curX = 0, curY = 0;         // nasaan ngayon

  heroEl.addEventListener('mousemove', (e) => {
    const r = heroEl.getBoundingClientRect();
    targetX = (e.clientX - r.left) / r.width - 0.5;    // -0.5 hanggang 0.5
    targetY = (e.clientY - r.top) / r.height - 0.5;
  });

  heroEl.addEventListener('mouseleave', () => {
    targetX = 0;
    targetY = 0;
  });

  function parallaxLoop() {
    // dahan-dahang lumalapit sa target para makinis
    curX += (targetX - curX) * 0.05;
    curY += (targetY - curY) * 0.05;

    heroPhoto.style.translate = (curX * -20) + 'px ' + (curY * -12) + 'px';
    heroCircle.style.translate = (curX * 40) + 'px ' + (curY * 25) + 'px';

    requestAnimationFrame(parallaxLoop);
  }
  parallaxLoop();
}

// ===== Water-drop scroll para sa mga link na #section =====
if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}
function forceTopIfNoSectionHash() {
  if (!window.location.hash || window.location.hash === '#home') {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
  }
}
forceTopIfNoSectionHash();
window.addEventListener('pageshow', (e) => {
  if (e.persisted || document.documentElement.classList.contains('is-loading')) {
    forceTopIfNoSectionHash();
  }
});

const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const warpEl = document.querySelector('.warp');
let loaderRevealed = !document.getElementById('loader') || reduceMotionQuery.matches;
if (loaderRevealed) {
  document.documentElement.classList.remove('is-loading');
}
const pendingReveals = new Set();
const pendingSlides = new Set();
let heroInView = false;
let triggerHeroReveal = () => {};

function revealAfterLoader() {
  if (loaderRevealed) return;
  loaderRevealed = true;
  forceTopIfNoSectionHash();
  triggerHeroReveal();
  pendingReveals.forEach((el) => el.classList.add('in'));
  pendingReveals.clear();
  pendingSlides.forEach((el) => el.classList.add('in'));
  pendingSlides.clear();
}
const WARP_MS = 600;          // halos tugma sa 0.9s sa CSS
let scrollFrame = null;

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function smoothScrollTo(targetY, duration) {
  const startY = window.scrollY;
  const distance = targetY - startY;
  let startTime = null;

  function frame(now) {
    if (startTime === null) startTime = now;
    const t = Math.min((now - startTime) / duration, 1);
    window.scrollTo(0, startY + distance * easeInOutCubic(t));
    if (t < 1) {
      scrollFrame = requestAnimationFrame(frame);
    } else {
      scrollFrame = null;
      pausedForWarp = false;               // tapos na: gumalaw ulit ang ripple
    }
  }
  scrollFrame = requestAnimationFrame(frame);
}

function cancelSmoothScroll() {
  if (scrollFrame) {
    cancelAnimationFrame(scrollFrame);
    scrollFrame = null;
  }
  pausedForWarp = false;
}
window.addEventListener('wheel', cancelSmoothScroll, { passive: true });
window.addEventListener('touchstart', cancelSmoothScroll, { passive: true });

// x, y = pwesto ng patak (kung saan nag-click)
function playWarp(x, y) {
  if (!warpEl) return;
  pausedForWarp = true;                    // pahingahin ang ripple canvas para gumaan
  warpEl.style.setProperty('--wx', x + 'px');
  warpEl.style.setProperty('--wy', y + 'px');
  warpEl.classList.remove('go');
  void warpEl.offsetWidth;                 // i-restart ang animation
  warpEl.classList.add('go');
}
if (warpEl) {
  warpEl.addEventListener('animationend', (e) => {
    if (e.animationName === 'drop-dim') warpEl.classList.remove('go');
  });
}

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (e) => {
    const id = link.getAttribute('href');
    if (id.length < 2) return;
    const target = document.querySelector(id);
    if (!target) return;

    e.preventDefault();
    cancelSmoothScroll();

    if (reduceMotionQuery.matches) {
      target.scrollIntoView();
      return;
    }

    const navOffset = id === '#home' || !navEl ? 0 : navEl.offsetHeight;
    const y = Math.max(0, target.getBoundingClientRect().top + window.scrollY - navOffset);
    if (Math.abs(y - window.scrollY) < 80) return;

    // kung keyboard ang pinindot (walang pwesto ng mouse), gitna ng link ang patak
    let ox = e.clientX, oy = e.clientY;
    if (!ox && !oy) {
      const r = link.getBoundingClientRect();
      ox = r.left + r.width / 2;
      oy = r.top + r.height / 2;
    }

    playWarp(ox, oy);
    smoothScrollTo(y, WARP_MS);
  });
});

// ===== Text reveal habang nag-i-scroll =====
// ang mga nasa loob ng popups at hero ay hindi kasama
const revealTargets = [...document.querySelectorAll('.eyebrow, .section-title')]
  .filter((el) => !el.closest('.modal, .hero'));

if (revealTargets.length && !reduceMotionQuery.matches && 'IntersectionObserver' in window) {
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.intersectionRatio >= 0.3) {
        if (loaderRevealed) entry.target.classList.add('in');       // pumasok sa screen: i-play
        else pendingReveals.add(entry.target);
      } else if (entry.intersectionRatio === 0) {
        pendingReveals.delete(entry.target);
        entry.target.classList.remove('in');    // tuluyang lumabas: i-reset para maulit
      }
    });
  }, { threshold: [0, 0.3], rootMargin: '0px 0px -8% 0px' });

  revealTargets.forEach((el) => {
    // title: hatiin sa mga linya (sa <br>) at balutin ng "mask"
    if (el.classList.contains('section-title')) {
      const lines = el.innerHTML.split(/<br\s*\/?>/i);
      el.innerHTML = lines
        .map((t, i) =>
          '<span class="line"><span class="line-in" style="--i:' + i + '">' + t.trim() + '</span></span>')
        .join('');
    }
    el.classList.add('reveal');
    revealObserver.observe(el);
  });
}

// ===== Hero intro animation =====
const heroContent = document.querySelector('.hero-content');
const heroTitleEl = document.querySelector('.hero-title');
const heroNameEl = document.querySelector('.hero-name');

if (heroContent && heroTitleEl && heroNameEl &&
    !reduceMotionQuery.matches && 'IntersectionObserver' in window) {

  // "PORTFOLIO": balutin sa "mask" para makadulas pataas
  heroTitleEl.innerHTML =
    '<span class="hmask"><span class="hmask-in">' + heroTitleEl.textContent.trim() + '</span></span>';

  // pangalan: hatiin sa letra, naka-grupo sa salita para hindi maputol sa gitna ng salita
  const fullName = heroNameEl.textContent.trim();
  heroNameEl.setAttribute('aria-label', fullName);      // para mabasa pa rin ng screen reader
  heroNameEl.innerHTML = '';
  let letterNo = 0;
  const words = fullName.split(' ');
  words.forEach((word, wi) => {
    const wordEl = document.createElement('span');
    wordEl.className = 'hn-word';
    wordEl.setAttribute('aria-hidden', 'true');
    [...word].forEach((ch) => {
      const letter = document.createElement('span');
      letter.className = 'hn-letter';
      letter.style.setProperty('--i', letterNo++);      // pagkakasunod-sunod ng letra
      letter.textContent = ch;
      wordEl.appendChild(letter);
    });
    heroNameEl.appendChild(wordEl);
    if (wi < words.length - 1) heroNameEl.appendChild(document.createTextNode(' '));
  });

  heroContent.classList.add('hero-anim');               // itago muna ang mga bahagi

  triggerHeroReveal = () => {
    const rect = heroContent.getBoundingClientRect();
    if (heroInView || (rect.bottom > 0 && rect.top < window.innerHeight * 0.85)) {
      heroContent.classList.add('hero-in');
    }
  };

  // i-play kapag nasa screen ang hero (pagkatapos ng loader), i-reset kapag tuluyang nawala (para maulit)
  const heroObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.intersectionRatio >= 0.3) {
        heroInView = true;
        if (loaderRevealed) heroContent.classList.add('hero-in');
      } else if (entry.intersectionRatio === 0) {
        heroInView = false;
        heroContent.classList.remove('hero-in');
      }
    });
  }, { threshold: [0, 0.3] });
  heroObserver.observe(heroContent);
}

// ===== Description: slide from right =====
// base = unang delay (ms), gap = dagdag na delay kada susunod na text
const slideGroups = [
  { sel: '.section-sub',                base: 100, gap: 0 },
  { sel: '.about-text p:not(.eyebrow)', base: 0,   gap: 90 },
  { sel: '.step p',                     base: 100, gap: 70 },
];

if (!reduceMotionQuery.matches && 'IntersectionObserver' in window) {
  const slideObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.intersectionRatio >= 0.1) {
        if (loaderRevealed) entry.target.classList.add('in');        // i-play
        else pendingSlides.add(entry.target);
      } else if (entry.intersectionRatio === 0) {
        pendingSlides.delete(entry.target);
        entry.target.classList.remove('in');  // i-reset
      }
    });
  }, { threshold: [0, 0.1] });

  slideGroups.forEach(({ sel, base, gap }) => {
    [...document.querySelectorAll(sel)]
      .filter((el) => !el.closest('.modal, .hero, .work-card, .work-folder'))   // hindi kasama ang popups at cards
      .forEach((el, i) => {
        el.style.setProperty('--sd', (base + i * gap) + 'ms');
        el.classList.add('slide-r');
        slideObserver.observe(el);
      });
  });
}

// ===== Loading screen =====
const loaderEl = document.getElementById('loader');
const loaderTimeEl = document.getElementById('loaderTime');
const loaderRainCanvas = document.getElementById('loaderRain');
const loaderBubblesCanvas = document.getElementById('loaderPlungeBubbles');

if (loaderEl && loaderTimeEl && !reduceMotionQuery.matches) {
  const MIN_MS = 1650;              // sakto lang ang bilis na may smooth ease-out
  const TIMELINE_FRAMES = 60;       // 60 frames sa 30fps = 2 segundo sa timecode
  const root = document.documentElement;

  let pageLoaded = document.readyState === 'complete';
  let startTime = null;
  let shownP = 0;
  let loaderActive = true;

  // Raindrop water-ripple background habang naglo-load
  let stopRain = () => {};
  let splashRain = () => {};
  if (loaderRainCanvas) {
    const rCtx = loaderRainCanvas.getContext('2d');
    const RAIN_SCALE = 3;
    const RAIN_DAMP = 0.972;
    let rw = 0;
    let rh = 0;
    let rCur, rPrev, rImg;
    let nextDropAt = 0;
    let rainRaf = 0;

    function resizeRain() {
      rw = Math.max(4, Math.ceil(window.innerWidth / RAIN_SCALE));
      rh = Math.max(4, Math.ceil(window.innerHeight / RAIN_SCALE));
      loaderRainCanvas.width = rw;
      loaderRainCanvas.height = rh;
      rCur = new Float32Array(rw * rh);
      rPrev = new Float32Array(rw * rh);
      rImg = rCtx.createImageData(rw, rh);
    }

    function dropRain(x, y, strength, radius = 3) {
      const cx = Math.floor(x / RAIN_SCALE);
      const cy = Math.floor(y / RAIN_SCALE);
      for (let j = -radius; j <= radius; j++) {
        for (let i = -radius; i <= radius; i++) {
          const px = cx + i;
          const py = cy + j;
          const d2 = i * i + j * j;
          if (px > 0 && px < rw - 1 && py > 0 && py < rh - 1 && d2 <= radius * radius) {
            const falloff = 1 - Math.sqrt(d2) / (radius + 0.5);
            rPrev[py * rw + px] += strength * falloff;
          }
        }
      }
    }

    function stepRain() {
      for (let y = 1; y < rh - 1; y++) {
        for (let x = 1; x < rw - 1; x++) {
          const i = y * rw + x;
          rCur[i] = ((rPrev[i - 1] + rPrev[i + 1] + rPrev[i - rw] + rPrev[i + rw]) * 0.5 - rCur[i]) * RAIN_DAMP;
        }
      }
      [rPrev, rCur] = [rCur, rPrev];
    }

    function renderRain() {
      const d = rImg.data;
      for (let y = 1; y < rh - 1; y++) {
        for (let x = 1; x < rw - 1; x++) {
          const i = y * rw + x;
          const slope = (rPrev[i - 1] - rPrev[i + 1]) + (rPrev[i - rw] - rPrev[i + rw]);
          const pos = Math.max(0, slope);
          const a = Math.min(185, pos * 0.95);
          const glint = Math.min(1, pos / 160);
          const p = i * 4;
          d[p] = 195 + Math.round(glint * 50);
          d[p + 1] = 32 + Math.round(glint * 95);
          d[p + 2] = 40 + Math.round(glint * 95);
          d[p + 3] = a;
        }
      }
      rCtx.putImageData(rImg, 0, 0);
    }

    function seedInitialDrops() {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const seeds = [
        [vw * 0.22, vh * 0.28, 175, 3, 14],
        [vw * 0.76, vh * 0.34, 155, 3, 9],
        [vw * 0.35, vh * 0.72, 165, 3, 5],
        [vw * 0.68, vh * 0.78, 145, 2, 2]
      ];
      let stepIdx = 0;
      for (let s = 16; s >= 1; s--) {
        seeds.forEach(([sx, sy, st, rad, atStep]) => {
          if (atStep === s) dropRain(sx, sy, st, rad);
        });
        stepRain();
        stepIdx++;
      }
      if (stepIdx > 0) renderRain();
    }

    function rainLoop(now) {
      if (!loaderActive) return;
      if (now >= nextDropAt) {
        const x = Math.random() * window.innerWidth;
        const y = Math.random() * window.innerHeight;
        const rad = Math.random() < 0.35 ? 2 : 3;
        const strength = 115 + Math.random() * 95;
        dropRain(x, y, strength, rad);
        nextDropAt = now + 170 + Math.random() * 210;
      }
      stepRain();
      renderRain();
      rainRaf = requestAnimationFrame(rainLoop);
    }

    const onRainMove = (e) => {
      if (!loaderActive) return;
      const speed = Math.min(26, Math.hypot(e.movementX || 0, e.movementY || 0));
      if (speed > 2) dropRain(e.clientX, e.clientY, speed * 5, 3);
    };

    window.addEventListener('resize', resizeRain);
    window.addEventListener('mousemove', onRainMove);
    resizeRain();
    seedInitialDrops();
    rainRaf = requestAnimationFrame(rainLoop);

    splashRain = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      dropRain(vw * 0.5, vh * 0.55, 360, 6);
      dropRain(vw * 0.44, vh * 0.62, 220, 4);
      dropRain(vw * 0.57, vh * 0.6, 220, 4);
    };

    stopRain = () => {
      loaderActive = false;
      cancelAnimationFrame(rainRaf);
      window.removeEventListener('resize', resizeRain);
      window.removeEventListener('mousemove', onRainMove);
    };
  }

  // Underwater bubbles para sa plunge transition ("parang nahulog sa madilim na tubig")
  let startPlungeBubbles = () => () => {};
  if (loaderBubblesCanvas) {
    const bCtx = loaderBubblesCanvas.getContext('2d');
    let bubbleRaf = 0;

    startPlungeBubbles = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      loaderBubblesCanvas.width = Math.floor(vw * dpr);
      loaderBubblesCanvas.height = Math.floor(vh * dpr);
      bCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const bubbles = Array.from({ length: 54 }, (_, i) => {
        const isLarge = i < 12;
        const r = isLarge ? 7 + Math.random() * 11 : 2 + Math.random() * 5.5;
        return {
          x: vw * (0.1 + Math.random() * 0.8),
          y: vh * (0.45 + Math.random() * 0.72),
          r,
          vy: -(3.2 + Math.random() * 5.2 + (isLarge ? 1.8 : 0)),
          wobbleAmp: 0.4 + Math.random() * 1.4,
          wobbleFreq: 0.004 + Math.random() * 0.006,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.35 + Math.random() * 0.48
        };
      });

      let running = true;
      let prevTime = performance.now();

      function drawBubbles(now) {
        if (!running) return;
        const dt = Math.min(32, now - prevTime) / 16.67;
        prevTime = now;

        bCtx.clearRect(0, 0, vw, vh);
        for (const b of bubbles) {
          b.y += b.vy * dt;
          b.vy *= Math.pow(0.988, dt);     // bahagyang bumabagal dahil sa water drag
          b.vy -= 0.04 * dt;               // patuloy na umaangat ang bubbles
          const x = b.x + Math.sin(now * b.wobbleFreq + b.phase) * b.wobbleAmp * 12;

          if (b.y + b.r < -20) continue;

          bCtx.save();
          bCtx.globalAlpha = b.alpha;

          // translucent dark-crimson bubble body
          const grad = bCtx.createRadialGradient(
            x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.1,
            x, b.y, b.r
          );
          grad.addColorStop(0, 'rgba(255, 235, 238, 0.38)');
          grad.addColorStop(0.55, 'rgba(179, 38, 45, 0.12)');
          grad.addColorStop(1, 'rgba(255, 195, 200, 0.45)');

          bCtx.beginPath();
          bCtx.arc(x, b.y, b.r, 0, Math.PI * 2);
          bCtx.fillStyle = grad;
          bCtx.fill();

          bCtx.lineWidth = Math.max(0.8, b.r * 0.11);
          bCtx.strokeStyle = 'rgba(255, 220, 224, 0.65)';
          bCtx.stroke();

          // crisp specular highlight dot
          bCtx.beginPath();
          bCtx.arc(x - b.r * 0.32, b.y - b.r * 0.32, Math.max(1, b.r * 0.22), 0, Math.PI * 2);
          bCtx.fillStyle = 'rgba(255, 255, 255, 0.85)';
          bCtx.fill();
          bCtx.restore();
        }

        bubbleRaf = requestAnimationFrame(drawBubbles);
      }

      bubbleRaf = requestAnimationFrame(drawBubbles);
      return () => {
        running = false;
        cancelAnimationFrame(bubbleRaf);
      };
    };
  }

  root.classList.add('is-loading');                          // i-lock ang scroll
  forceTopIfNoSectionHash();
  window.addEventListener('load', () => {
    pageLoaded = true;
    forceTopIfNoSectionHash();
  });
  setTimeout(() => { pageLoaded = true; }, 5000);            // kung may mabagal na file, huwag maghintay nang walang hanggan

  const pad = (n) => String(n).padStart(2, '0');
  function timecode(p) {
    const frames = Math.round(p * TIMELINE_FRAMES);
    return '00:00:' + pad(Math.floor(frames / 30)) + ':' + pad(frames % 30);
  }

  function finishLoader() {
    forceTopIfNoSectionHash();
    loaderEl.classList.add('plunge');                        // parang nahulog sa madilim na tubig habang unti-unting sumisilip ang page
    splashRain();
    const stopPlungeBubbles = startPlungeBubbles();

    // mag-iwan ng banayad na ripple sa main background habang nagmi-mix fade
    if (enabled && !pausedForWarp) {
      drop(window.innerWidth * 0.5, window.innerHeight * 0.5, 220);
      drop(window.innerWidth * 0.42, window.innerHeight * 0.58, 140);
      drop(window.innerWidth * 0.58, window.innerHeight * 0.54, 140);
    }

    setTimeout(() => {
      loaderEl.classList.add('done');                        // tuluyang lilinaw papasok sa portfolio
      revealAfterLoader();                                   // simulan ang hero/header text animations pagka-reveal ng page
      setTimeout(() => {
        stopRain();
        stopPlungeBubbles();
        loaderEl.remove();
        root.classList.remove('is-loading');                 // i-unlock ang scroll
        forceTopIfNoSectionHash();
        requestAnimationFrame(forceTopIfNoSectionHash);
        setTimeout(forceTopIfNoSectionHash, 60);
      }, 400);
    }, 280);
  }

  function loaderFrame(now) {
    if (startTime === null) startTime = now;
    const t = Math.min((now - startTime) / MIN_MS, 1);

    // smooth ease-out na hindi minamadali ang simula
    let target = 1 - Math.pow(1 - t, 1.8);

    // hihinto sa 90% hanggang hindi pa tapos mag-load ang page
    if (!pageLoaded) target = Math.min(target, 0.9);

    shownP = Math.max(shownP, target);                       // hindi umaatras
    loaderEl.style.setProperty('--p', shownP.toFixed(4));    // ito ang nagpapagalaw ng playhead at ng likido
    loaderTimeEl.textContent = timecode(shownP);

    if (shownP >= 1) {
      setTimeout(finishLoader, 150);                         // sandaling nakapuno ang JD bago lumubog sa tubig
      return;
    }
    requestAnimationFrame(loaderFrame);
  }
  requestAnimationFrame(loaderFrame);
}