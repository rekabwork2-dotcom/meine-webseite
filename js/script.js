(function () {
  'use strict';

  // ---------- Öffnungszeiten (24h-Format, Minuten seit Mitternacht) ----------
  // 0 = Sonntag ... 6 = Samstag. null = geschlossen.
  var OPENING_HOURS = {
    0: null,
    1: { open: '09:00', close: '21:00' },
    2: { open: '09:00', close: '21:00' },
    3: { open: '09:00', close: '21:00' },
    4: { open: '09:00', close: '21:00' },
    5: { open: '09:00', close: '21:00' },
    6: { open: '09:00', close: '21:00' }
  };

  function toMinutes(hhmm) {
    var parts = hhmm.split(':');
    return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
  }

  function getStatus(now) {
    var day = now.getDay();
    var today = OPENING_HOURS[day];
    var nowMin = now.getHours() * 60 + now.getMinutes();

    if (today && nowMin >= toMinutes(today.open) && nowMin < toMinutes(today.close)) {
      var closeMin = toMinutes(today.close);
      var minsLeft = closeMin - nowMin;
      if (minsLeft <= 30) {
        return { open: true, label: 'Jetzt geöffnet · schließt in ' + minsLeft + ' Min.' };
      }
      return { open: true, label: 'Jetzt geöffnet · bis ' + today.close + ' Uhr' };
    }

    // Nächste Öffnungszeit suchen
    for (var i = 0; i <= 7; i++) {
      var checkDay = (day + i) % 7;
      var hours = OPENING_HOURS[checkDay];
      if (!hours) continue;
      if (i === 0 && nowMin >= toMinutes(hours.close)) continue;
      if (i === 0) {
        return { open: false, label: 'Geschlossen · öffnet um ' + hours.open + ' Uhr' };
      }
      var dayNames = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
      return { open: false, label: 'Geschlossen · öffnet ' + dayNames[checkDay] + ' um ' + hours.open + ' Uhr' };
    }
    return { open: false, label: 'Geschlossen' };
  }

  function updateStatus() {
    var status = getStatus(new Date());
    var pill = document.getElementById('status-pill');
    var text = document.getElementById('status-text');
    var mobileStatus = document.getElementById('mobile-order-status');

    if (pill && text) {
      pill.classList.toggle('is-open', status.open);
      pill.classList.toggle('is-closed', !status.open);
      text.textContent = status.label;
    }
    if (mobileStatus) {
      mobileStatus.textContent = status.label;
    }
  }

  function highlightToday() {
    var today = new Date().getDay();
    var row = document.querySelector('.hours-table tr[data-day="' + today + '"]');
    if (row) row.classList.add('is-today');
  }

  // ---------- Mobile Navigation ----------
  function initMobileNav() {
    var toggle = document.getElementById('nav-toggle');
    var menu = document.getElementById('mobile-nav');
    if (!toggle || !menu) return;

    toggle.addEventListener('click', function () {
      var isOpen = menu.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    menu.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        menu.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // ---------- Sprachumschalter (schwebende Flaggen-Buttons + Google Translate) ----------
  function getGoogTransCookieLang() {
    var match = document.cookie.match(/googtrans=\/auto\/(\w+)/);
    return match ? match[1] : 'de';
  }

  function setGoogTransCookie(lang) {
    var domain = window.location.hostname;
    var expired = 'expires=Thu, 01 Jan 1970 00:00:00 UTC;';
    // Alte Cookies immer zuerst löschen (auch domain-Variante), sonst greift Google manchmal die alte Sprache
    document.cookie = 'googtrans=; ' + expired + ' path=/;';
    if (domain) {
      document.cookie = 'googtrans=; ' + expired + ' path=/; domain=' + domain + ';';
    }

    if (lang !== 'de') {
      document.cookie = 'googtrans=/auto/' + lang + '; path=/;';
      if (domain) {
        document.cookie = 'googtrans=/auto/' + lang + '; path=/; domain=' + domain + ';';
      }
    }
  }

  function initLanguageSwitch() {
    var pills = document.querySelectorAll('.lang-pill');
    if (!pills.length) return;

    function setActivePill(lang) {
      pills.forEach(function (p) {
        p.classList.toggle('is-active', p.dataset.lang === lang);
      });
    }

    setActivePill(getGoogTransCookieLang());

    pills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        var lang = pill.dataset.lang;
        if (lang === getGoogTransCookieLang()) return;
        setGoogTransCookie(lang);
        window.location.reload();
      });
    });

    // Google setzt body.style.top dynamisch für seine Werbeleiste – laufend zurücksetzen
    // (nur CSS-Position korrigieren, NICHTS aus dem DOM entfernen – sonst kann
    // Google's eigenes Skript die Übersetzung nicht mehr fertigstellen)
    function stripGoogleBanner() {
      document.body.style.top = '0px';
      document.body.style.position = 'static';
    }
    stripGoogleBanner();
    if ('MutationObserver' in window) {
      new MutationObserver(stripGoogleBanner).observe(document.body, {
        attributes: true,
        attributeFilter: ['style']
      });
    }
  }

  // ---------- Navigation: aktiven Bereich beim Scrollen hervorheben ----------
  function initNavScrollSpy() {
    var navLinks = document.querySelectorAll('.main-nav a[href^="#"], .mobile-nav a[href^="#"]');
    if (!navLinks.length || !('IntersectionObserver' in window)) return;

    var sectionNavMap = {
      top: 'top',
      favoriten: 'speisekarte',
      speisekarte: 'speisekarte',
      team: 'team',
      standort: 'standort',
      kontakt: 'kontakt'
    };
    var sections = Object.keys(sectionNavMap)
      .map(function (id) { return document.getElementById(id); })
      .filter(Boolean);
    if (!sections.length) return;

    function setActive(id) {
      navLinks.forEach(function (link) {
        link.classList.toggle('is-active', link.getAttribute('href') === '#' + id);
      });
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            setActive(sectionNavMap[entry.target.id]);
          }
        });
      },
      { rootMargin: '-45% 0px -50% 0px', threshold: 0 }
    );

    sections.forEach(function (section) { observer.observe(section); });
  }

  // ---------- Kategorie-Pills: Aufbau + Filter (nur eine Kategorie sichtbar) ----------
  function initCategoryNav() {
    var scrollContainer = document.getElementById('category-scroll');
    var categories = document.querySelectorAll('.menu-category');
    if (!scrollContainer || !categories.length) return;

    var pills = [];
    categories.forEach(function (cat) {
      var pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'category-pill';
      pill.textContent = cat.dataset.category;
      pill.dataset.target = cat.id;
      scrollContainer.appendChild(pill);
      pills.push(pill);
    });

    function setActive(id, scrollPillIntoView) {
      pills.forEach(function (p) {
        p.classList.toggle('is-active', p.dataset.target === id);
      });
      categories.forEach(function (cat) {
        cat.classList.toggle('is-shown', cat.id === id);
      });
      if (scrollPillIntoView) {
        var activePill = scrollContainer.querySelector('.category-pill.is-active');
        if (activePill) {
          activePill.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
      }
      document.dispatchEvent(new CustomEvent('menu:categorychange'));
    }

    pills.forEach(function (p) {
      p.addEventListener('click', function () { setActive(p.dataset.target, true); });
    });

    setActive(categories[0].id, false);
  }

  // ---------- Speisekarte: Suche + Ernährungsfilter ----------
  function initMenuFilters() {
    var searchInput = document.getElementById('menu-search');
    var filterBoxes = document.querySelectorAll('#diet-filters input[type="checkbox"]');
    var emptyMessage = document.getElementById('menu-empty');
    var items = document.querySelectorAll('.menu-item');
    if (!items.length) return;

    function applyFilters() {
      var query = ((searchInput && searchInput.value) || '').trim().toLowerCase();
      var activeTags = Array.prototype.filter.call(filterBoxes, function (cb) { return cb.checked; })
        .map(function (cb) { return cb.value; });

      items.forEach(function (item) {
        var tags = (item.dataset.tags || '').split(' ');
        var text = item.textContent.toLowerCase();
        var matchesTags = activeTags.every(function (t) { return tags.indexOf(t) !== -1; });
        var matchesSearch = !query || text.indexOf(query) !== -1;
        item.classList.toggle('is-hidden', !(matchesTags && matchesSearch));
      });

      if (emptyMessage) {
        var activeCategory = document.querySelector('.menu-category.is-shown');
        var visibleCount = activeCategory
          ? activeCategory.querySelectorAll('.menu-item:not(.is-hidden)').length
          : 0;
        emptyMessage.hidden = visibleCount !== 0;
      }
    }

    if (searchInput) searchInput.addEventListener('input', applyFilters);
    filterBoxes.forEach(function (cb) { cb.addEventListener('change', applyFilters); });
    document.addEventListener('menu:categorychange', applyFilters);
  }

  // ---------- Hero-Hintergrundvideo ----------
  function initHeroVideo() {
    var video = document.getElementById('hero-video');
    if (!video) return;

    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      video.removeAttribute('autoplay');
      video.pause();
      return;
    }

    var START_TIME = 4;

    video.addEventListener('loadedmetadata', function () {
      video.currentTime = START_TIME;
    });

    video.addEventListener('timeupdate', function () {
      if (video.duration && video.currentTime >= video.duration - 0.15) {
        video.currentTime = START_TIME;
      }
    });
  }

  // ---------- Scroll-Reveal-Animationen ----------
  function initScrollReveal() {
    var items = document.querySelectorAll('.reveal, .slide-in');
    if (!items.length) return;

    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduceMotion || !('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: '0px 0px -60px 0px' }
    );

    items.forEach(function (el) { observer.observe(el); });
  }

  // ---------- Cookie-Banner (DSGVO: nur technisch notwendige Cookies) ----------
  function initCookieBanner() {
    var banner = document.getElementById('cookie-banner');
    var acceptBtn = document.getElementById('cookie-accept');
    var declineBtn = document.getElementById('cookie-decline');
    if (!banner) return;

    var consent = localStorage.getItem('kd_cookie_consent');
    if (!consent) {
      requestAnimationFrame(function () {
        banner.classList.add('is-visible');
      });
    }

    function hide(value) {
      localStorage.setItem('kd_cookie_consent', value);
      banner.classList.remove('is-visible');
    }

    if (acceptBtn) acceptBtn.addEventListener('click', function () { hide('accepted'); });
    if (declineBtn) declineBtn.addEventListener('click', function () { hide('necessary-only'); });
  }

  // ---------- Init ----------
  document.addEventListener('DOMContentLoaded', function () {
    updateStatus();
    setInterval(updateStatus, 60000);
    highlightToday();
    initMobileNav();
    initLanguageSwitch();
    initNavScrollSpy();
    initCategoryNav();
    initMenuFilters();
    initHeroVideo();
    initScrollReveal();
    initCookieBanner();

    var yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();
  });
})();
