/* Cars by CJ — shared site behaviour (all pages, no dependencies) */
(function () {
  'use strict';

  var CFG = window.CBC_CONFIG || {};
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var gallery = $('#delivery-photos');
  if (gallery) {
    var toggle = $('.delivery-head button');
    var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var track = $('.delivery-track', gallery);
    var copy = track.firstElementChild.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    function syncGallery() {
      toggle.hidden = motion.matches;
      gallery.classList.toggle('moving', !motion.matches);
      if (motion.matches) copy.remove();
      else {
        gallery.scrollLeft = 0;
        track.appendChild(copy);
      }
    }
    toggle.addEventListener('click', function () {
      toggle.textContent = gallery.classList.toggle('paused') ? 'Play photos' : 'Pause photos';
    });
    syncGallery();
    motion.addEventListener('change', syncGallery);
  }

  /* ---------- Small page bits ---------- */
  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  if (CFG.phoneDisplay && CFG.phoneHref) {
    $$('[data-phone-link]').forEach(function (a) { a.textContent = CFG.phoneDisplay; a.href = CFG.phoneHref; });
    $$('[data-phone-wrap]').forEach(function (el) { el.hidden = false; });
  }

  // Remember campaign parameters for lead attribution (no personal data).
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'];
  try {
    var params = new URLSearchParams(location.search);
    var found = {};
    UTM_KEYS.forEach(function (k) { if (params.get(k)) found[k] = params.get(k).slice(0, 200); });
    if (Object.keys(found).length) sessionStorage.setItem('cbc_attribution', JSON.stringify(found));
  } catch (e) { /* storage unavailable — ignore */ }

  /* ---------- Header ---------- */
  var header = $('.site-header, .apply-header');
  if (header) {
    var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 8); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  var menuBtn = $('.menu-btn');
  var menu = $('#mobile-menu');
  if (menuBtn && menu) {
    var setMenu = function (open) {
      menu.hidden = !open;
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      $('use', menuBtn).setAttribute('href', open ? '#i-x' : '#i-menu');
    };
    menuBtn.addEventListener('click', function () { setMenu(menu.hidden); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); }
    });
  }

  // Links that point at a FAQ item open it.
  $$('a[data-open-details]').forEach(function (a) {
    a.addEventListener('click', function () {
      var t = document.querySelector(a.getAttribute('href'));
      if (t && t.tagName === 'DETAILS') t.open = true;
    });
  });

  /* ---------- Mobile sticky CTA: appears after the hero, hides near the final CTA ---------- */
  var mobileCta = $('[data-mobile-cta]');
  var heroEl = $('.stock-hero') || $('.hero');
  var finalEl = $('.final');
  if (mobileCta && heroEl && hasIO) {
    var heroVisible = true, finalVisible = false;
    var sync = function () { mobileCta.classList.toggle('is-visible', !heroVisible && !finalVisible); };
    new IntersectionObserver(function (en) { heroVisible = en[0].isIntersecting; sync(); }).observe(heroEl);
    if (finalEl) new IntersectionObserver(function (en) { finalVisible = en[0].isIntersecting; sync(); }).observe(finalEl);
  }

  /* ---------- Chart animations (gauge sweep, line draw, number count-up) ---------- */
  function countUp(el) {
    var from = Number(el.getAttribute('data-count-from'));
    var to = Number(el.getAttribute('data-count-to'));
    var dur = 1400, start = null;
    function frame(t) {
      if (start === null) start = t;
      var p = Math.min(1, (t - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(from + (to - from) * eased);
      if (p < 1) requestAnimationFrame(frame);
    }
    el.textContent = from;
    requestAnimationFrame(frame);
  }

  function prime(root) {
    $$('.gauge-fill', root).forEach(function (p) { p.style.transition = 'none'; p.style.strokeDashoffset = '100'; });
    $$('[data-draw]', root).forEach(function (p) { p.style.transition = 'none'; p.style.strokeDasharray = '1'; p.style.strokeDashoffset = '1'; });
    root.classList.add('anim-ready');
  }

  function play(root) {
    // Force layout so the starting state is committed before animating.
    void root.getBoundingClientRect();
    $$('.gauge-fill', root).forEach(function (p) {
      p.style.transition = '';
      p.style.strokeDashoffset = p.getAttribute('data-to');
    });
    $$('[data-draw]', root).forEach(function (p) {
      p.style.transition = '';
      p.style.strokeDashoffset = '0';
    });
    $$('[data-count-to]', root).forEach(countUp);
    root.classList.add('anim-in');
  }

  var animRoots = $$('.stock-visual, .hero-visual, .journey-card, .apply-visual');
  if (!reduceMotion && hasIO && animRoots.length) {
    animRoots.forEach(prime);
    var animObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { play(en.target); animObserver.unobserve(en.target); }
      });
    }, { threshold: 0.35 });
    animRoots.forEach(function (r) { animObserver.observe(r); });
  } else {
    // Static final state.
    $$('.gauge-fill').forEach(function (p) { p.style.strokeDashoffset = p.getAttribute('data-to'); });
    animRoots.forEach(function (r) { r.classList.add('anim-in'); });
  }

  /* ---------- Subtle reveal for below-the-fold content ---------- */
  if (!reduceMotion && hasIO) {
    var revealEls = $$('.section-head, .steps, .bento, .journey, .about, .secure-card, .faq-list, .final-card, .forward-grid, .keys-cta, .stat-band');
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('revealed');
          en.target.classList.remove('pre-reveal');
          revealObserver.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach(function (el) {
      if (el.getBoundingClientRect().top > window.innerHeight) {
        el.classList.add('pre-reveal');
        revealObserver.observe(el);
      }
    });
  }
})();
