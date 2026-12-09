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

// ===== Carousels: video popup at poster popup =====
function initCarousel(modalId, openSelector, options = {}) {
  const modal = document.getElementById(modalId);
  if (!modal) return;

  const stage = modal.querySelector('.stage');
  const slides = [...stage.querySelectorAll('.slide')];
  const dotsBox = modal.querySelector('.dots');
  const prevBtn = modal.querySelector('.car-prev');
  const nextBtn = modal.querySelector('.car-next');
  const videos = modal.querySelectorAll('video');

  let current = Math.floor((slides.length - 1) / 2);   // gitna ang unang makikita

  function pauseAll(except) {
    videos.forEach((v) => { if (v !== except) v.pause(); });
  }

  // layo ng bawat slide mula sa gitna, paikot (walang dulo)
  function wrapOffset(i) {
    const n = slides.length;
    let o = i - current;
    if (o > n / 2) o -= n;
    if (o < -n / 2) o += n;
    return o;
  }

  function renderCarousel() {
    slides.forEach((slide, i) => {
      const offset = wrapOffset(i);
      const abs = Math.abs(offset);
      slide.style.setProperty('--o', offset);
      slide.style.setProperty('--abs', abs);
      slide.style.zIndex = 10 - abs;
      slide.classList.toggle('hidden', abs > 2);
    });

    dotsBox.querySelectorAll('.dot').forEach((dot, i) => {
      dot.classList.toggle('active', i === current);
    });
  }

  function go(index) {
    const n = slides.length;
    current = ((index % n) + n) % n;   // paikot: pagkatapos ng huli, balik sa una
    pauseAll();
    renderCarousel();
  }

  function openModal() {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    pauseAll();
    if (options.onClose) options.onClose();
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  // buksan at isara
  document.querySelectorAll(openSelector).forEach((el) => {
    el.addEventListener('click', openModal);
  });
  modal.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', closeModal);
  });

  // dots (isa bawat slide)
  slides.forEach((_, i) => {
    const dot = document.createElement('button');
    dot.className = 'dot';
    dot.setAttribute('aria-label', 'Item ' + (i + 1));
    dot.addEventListener('click', () => go(i));
    dotsBox.appendChild(dot);
  });

  // click sa slide: kung nasa gilid, dalhin sa gitna.
  // kung nasa gitna: play/pause (video) o palakihin (poster)
  slides.forEach((slide, i) => {
    const video = slide.querySelector('video');
    const playBtn = slide.querySelector('.play-btn');

    slide.addEventListener('click', () => {
      if (i !== current) {
        go(i);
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

  // arrows, keyboard, at swipe
  prevBtn.addEventListener('click', () => go(current - 1));
  nextBtn.addEventListener('click', () => go(current + 1));

  window.addEventListener('keydown', (e) => {
    if (!modal.classList.contains('open')) return;
    if (e.key === 'Escape') {
      if (options.onEscape && options.onEscape()) return;   // isara muna ang zoom
      closeModal();
    }
    if (e.key === 'ArrowLeft') go(current - 1);
    if (e.key === 'ArrowRight') go(current + 1);
  });

  let startX = null;
  stage.addEventListener('touchstart', (e) => {
    startX = e.touches[0].clientX;
  }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 40) go(current + (dx < 0 ? 1 : -1));
    startX = null;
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

// ===== Back to top =====
const toTop = document.getElementById('toTop');

window.addEventListener('scroll', () => {
  // lalabas kapag lampas na sa isang screen ang na-scroll
  toTop.classList.toggle('show', window.scrollY > window.innerHeight * 0.8);
}, { passive: true });

toTop.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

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
const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const warpEl = document.querySelector('.warp');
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

    const y = target.getBoundingClientRect().top + window.scrollY;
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
        entry.target.classList.add('in');       // pumasok sa screen: i-play
      } else if (entry.intersectionRatio === 0) {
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

  // i-play kapag nasa screen ang hero, i-reset kapag tuluyang nawala (para maulit)
  const heroObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.intersectionRatio >= 0.3) heroContent.classList.add('hero-in');
      else if (entry.intersectionRatio === 0) heroContent.classList.remove('hero-in');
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
      if (entry.intersectionRatio >= 0.1) entry.target.classList.add('in');        // i-play
      else if (entry.intersectionRatio === 0) entry.target.classList.remove('in');  // i-reset
    });
  }, { threshold: [0, 0.1] });

  slideGroups.forEach(({ sel, base, gap }) => {
    [...document.querySelectorAll(sel)]
      .filter((el) => !el.closest('.modal, .hero, .work-card'))   // hindi kasama ang popups at cards
      .forEach((el, i) => {
        el.style.setProperty('--sd', (base + i * gap) + 'ms');
        el.classList.add('slide-r');
        slideObserver.observe(el);
      });
  });
}