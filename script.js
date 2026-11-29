/* ============================================================
   Паровозовъ — прототип
   Поезд: два проезда, оба привязаны к скроллу.
   1) первый экран — локомотив уезжает влево по мере прокрутки;
   2) рельса между «Меню» и «Залом» — по ней проезжает локомотив
      с вагоном, который везёт напитки в гранёных стаканах.
   Колёса в обоих случаях катятся ровно на пройденное расстояние.
   ============================================================ */

(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };

  /* ---------- элементы ---------- */

  var heroLoco = document.getElementById('loco');
  var heroSvg = heroLoco ? heroLoco.querySelector('.loco') : null;
  var heroWheels = heroLoco
    ? Array.prototype.slice.call(heroLoco.querySelectorAll('.loco__wheel'))
    : [];

  var railBlock = document.getElementById('rail-divider');
  var railTrain = document.getElementById('rail-train');
  var railLocoSvg = railTrain ? railTrain.querySelector('.rail-train__loco') : null;
  var railWagonSvg = railTrain ? railTrain.querySelector('.rail-train__wagon') : null;
  var railLocoWheels = railTrain
    ? Array.prototype.slice.call(railTrain.querySelectorAll('.rt-wheel'))
    : [];
  var railWagonWheels = railTrain
    ? Array.prototype.slice.call(railTrain.querySelectorAll('.wg-wheel'))
    : [];

  /* ---------- геометрия (в единицах исходных рисунков) ---------- */

  var LOCO_R = 176;        // радиус ведущего колеса локомотива
  var LOCO_VB = 1800;      // ширина вьюбокса локомотива
  var WAGON_R = 100;       // внешний радиус колеса вагона
  var WAGON_VB = 800;      // ширина вьюбокса вагона

  var hero = { dist: 1400, radius: 60, x: 0, v: 0 };
  var rail = { start: 0, end: 0, radiusLoco: 40, radiusWagon: 40, x: 0, v: 0, topDoc: 0 };

  // жёсткость пружины, рад/с: меньше — плавнее и вальяжнее, больше — резче
  var SPRING = 9.5;
  var bobT = 0;

  function measure() {
    if (heroLoco) {
      var heroW = heroLoco.offsetWidth;
      var heroLeft = heroLoco.offsetLeft;
      hero.dist = heroLeft + heroW + 40;
      hero.radius = (LOCO_R * (heroSvg ? heroSvg.clientWidth || heroW : heroW)) / LOCO_VB;
    }

    if (railTrain) {
      var trainW = railTrain.offsetWidth;
      rail.start = window.innerWidth;
      rail.end = -(trainW + 20);
      rail.radiusLoco = (LOCO_R * (railLocoSvg ? railLocoSvg.clientWidth : 300)) / LOCO_VB;
      rail.radiusWagon = (WAGON_R * (railWagonSvg ? railWagonSvg.clientWidth : 130)) / WAGON_VB;
      if (railBlock) {
        rail.topDoc = railBlock.getBoundingClientRect().top + (window.scrollY || 0);
      }
      if (!rail.x) rail.x = rail.start;
    }

    measureMenu();
  }

  function spin(wheels, radius, x) {
    if (!radius) return;
    var deg = (Math.abs(x) / radius) * (180 / Math.PI);
    for (var i = 0; i < wheels.length; i++) {
      wheels[i].style.transform = 'rotate(' + deg.toFixed(2) + 'deg)';
    }
  }

  /* ---------- цели по скроллу ---------- */

  function smoothstep(p) { return p * p * (3 - 2 * p); }

  function heroTarget(vh, y) {
    // локомотив уходит, пока прокручивается первый экран
    var p = clamp(y / Math.max(420, vh * 0.82), 0, 1);
    return -hero.dist * smoothstep(p);
  }

  function railTarget(vh, y) {
    if (!railBlock) return rail.end;
    // 0 — рельса только показалась снизу, 1 — уже ушла наверх
    var top = rail.topDoc - y;
    var p = clamp((vh * 0.92 - top) / Math.max(280, vh * 0.8), 0, 1);
    return rail.start + (rail.end - rail.start) * smoothstep(p);
  }

  /* ---------- движение: критически задемпфированная пружина ---------- */
  /* Скорость нарастает плавно, а не с первого кадра, поэтому шаги колеса
     мыши превращаются в один непрерывный выезд, а не в рывок.            */

  function spring(state, target, dt) {
    if (reduceMotion) {
      state.x = target;
      state.v = 0;
      return;
    }
    var a = SPRING * SPRING * (target - state.x) - 2 * SPRING * state.v;
    state.v += a * dt;
    state.x += state.v * dt;

    if (Math.abs(target - state.x) < 0.1 && Math.abs(state.v) < 2) {
      state.x = target;
      state.v = 0;
    }
  }

  /* ---------- анимационный цикл ---------- */

  var running = false;
  var lastT = 0;

  function frame(now) {
    if (!now) now = performance.now();
    var dt = lastT ? (now - lastT) / 1000 : 1 / 60;
    lastT = now;
    if (dt > 0.05) dt = 0.05;   // вернулись на вкладку — не прыгаем

    var vh = window.innerHeight;
    var y = window.scrollY || window.pageYOffset || 0;

    var ht = heroTarget(vh, y);
    var rt = railTarget(vh, y);

    spring(hero, ht, dt);
    spring(rail, rt, dt);

    if (heroLoco) {
      heroLoco.style.transform = 'translate3d(' + hero.x.toFixed(2) + 'px,0,0)';
      spin(heroWheels, hero.radius, hero.x);

      if (heroSvg && !reduceMotion) {
        if (Math.abs(hero.v) > 14) {
          bobT += dt;
          heroSvg.style.transform =
            'translateY(' + (Math.sin(bobT * 8) * 0.8).toFixed(2) + 'px) rotate(' +
            (Math.sin(bobT * 5.5) * 0.12).toFixed(3) + 'deg)';
        } else if (heroSvg.style.transform) {
          heroSvg.style.transform = '';
        }
      }
    }

    if (railTrain) {
      railTrain.style.transform = 'translate3d(' + rail.x.toFixed(2) + 'px,0,0)';
      spin(railLocoWheels, rail.radiusLoco, rail.x);
      spin(railWagonWheels, rail.radiusWagon, rail.x);
    }

    var still = Math.abs(hero.v) < 2 && Math.abs(rail.v) < 2 &&
      Math.abs(ht - hero.x) < 0.2 && Math.abs(rt - rail.x) < 0.2;

    if (still) {
      running = false;
      lastT = 0;
      return;
    }
    requestAnimationFrame(frame);
  }

  function kick() {
    syncNav();
    syncChips();
    if (running) return;
    running = true;
    lastT = 0;
    requestAnimationFrame(frame);
  }

  window.addEventListener('scroll', kick, { passive: true });
  window.addEventListener('resize', function () {
    measure();
    kick();
  });
  window.addEventListener('orientationchange', function () {
    setTimeout(function () { measure(); kick(); }, 120);
  });

  // шрифты и картинки меняют высоту страницы — перемеряем позицию рельсы
  window.addEventListener('load', function () { measure(); kick(); });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { measure(); kick(); });
  }

  /* ---------- 1b. Лента категорий меню ---------- */

  var chips = document.querySelectorAll('.chips__link');
  var cats = document.querySelectorAll('.menu .cat');
  var panel = document.getElementById('menu-panel');
  var catTops = [];
  var activeIdx = -1;

  function measureMenu() {
    if (!cats || !cats.length || !panel) return;
    var top = panel.getBoundingClientRect().top;
    catTops = [];
    for (var i = 0; i < cats.length; i++) {
      catTops.push(cats[i].getBoundingClientRect().top - top + panel.scrollTop);
    }
  }

  function syncChips() {
    if (!chips || !chips.length || !catTops.length || !panel) return;
    var probe = panel.scrollTop + 72;
    var idx = 0;
    for (var i = 0; i < catTops.length; i++) {
      if (catTops[i] <= probe) idx = i;
    }
    if (idx === activeIdx) return;
    activeIdx = idx;
    for (var j = 0; j < chips.length; j++) {
      chips[j].classList.toggle('is-active', j === idx);
    }
    var chip = chips[idx];
    if (!chip) return;
    var nav = chip.parentNode;
    var left = chip.offsetLeft;
    if (left < nav.scrollLeft) {
      nav.scrollLeft = Math.max(0, left - 16);
    } else if (left + chip.offsetWidth > nav.scrollLeft + nav.clientWidth) {
      nav.scrollLeft = left + chip.offsetWidth - nav.clientWidth + 16;
    }
  }

  measureMenu();
  syncChips();

  /* ---------- 2. Бронь: отправка без сервера ---------- */

  var form = document.getElementById('booking-form');
  var accepted = document.getElementById('accepted');
  var acceptedText = document.getElementById('accepted-text');
  var againBtn = document.getElementById('again');
  var dateInput = document.getElementById('field-date');

  var plural = function (n) {
    var n10 = n % 10, n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return 'человек';
    if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return 'человека';
    return 'человек';
  };

  if (dateInput) {
    var today = new Date();
    var iso = today.getFullYear() + '-' +
      String(today.getMonth() + 1).padStart(2, '0') + '-' +
      String(today.getDate()).padStart(2, '0');
    dateInput.min = iso;
    dateInput.value = iso;
  }

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();

      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      var data = new FormData(form);
      var guests = data.get('guests') || '3';
      var time = data.get('time') || '18:00';
      var dateRaw = data.get('date');
      var dateText = '';

      if (dateRaw) {
        var parts = String(dateRaw).split('-');
        var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        dateText = d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) + ', ';
      }

      if (acceptedText) {
        acceptedText.textContent = dateText + time + ' · ' + guests + ' ' + plural(Number(guests)) +
          '. Позвоним, чтобы подтвердить.';
      }

      form.hidden = true;
      if (accepted) {
        accepted.hidden = false;
        var focusTarget = accepted.querySelector('.accepted__title');
        if (focusTarget) {
          focusTarget.setAttribute('tabindex', '-1');
          focusTarget.focus({ preventScroll: true });
        }
      }

      rideWagon();
    });
  }

  if (againBtn) {
    againBtn.addEventListener('click', function () {
      if (accepted) accepted.hidden = true;
      if (form) {
        form.hidden = false;
        var first = form.querySelector('input, select, button');
        if (first) first.focus({ preventScroll: true });
      }
    });
  }

  /* ---------- 3. Вагонетка после отправки ---------- */

  function rideWagon() {
    var railEl = document.getElementById('form-rail');
    var wagon = document.getElementById('wagon');
    if (!railEl || !wagon) return;

    var railW = railEl.clientWidth;
    var wagonW = wagon.offsetWidth;
    var distance = railW + wagonW + 40;

    // колесо вагонетки: 16px диаметр, катится без проскальзывания
    var wheelR = 8;
    var turns = distance / (2 * Math.PI * wheelR);

    wagon.style.setProperty('--turns', turns.toFixed(2));
    wagon.style.setProperty('--ride-to', (railW + 40) + 'px');

    wagon.classList.remove('is-riding');
    void wagon.offsetWidth;
    wagon.classList.add('is-riding');

    if (reduceMotion) {
      wagon.style.transform = 'translateX(' + (railW + 40) + 'px)';
    }
  }

  /* ---------- 4. Сворачивание категорий на телефоне ---------- */

  var catToggles = document.querySelectorAll('.cat__toggle');

  function initCollapse() {
    var narrow = window.matchMedia('(max-width: 760px)').matches;

    for (var i = 0; i < catToggles.length; i++) {
      var btn = catToggles[i];
      var cat = btn.closest('.cat');
      if (!cat) continue;

      var total = cat.querySelectorAll('.dish').length;
      var hidden = Math.max(0, total - 8);

      if (!narrow) {
        cat.classList.remove('is-collapsed');
        btn.setAttribute('aria-expanded', 'true');
        btn.hidden = true;
        continue;
      }

      btn.hidden = false;
      if (!cat.dataset.touched) cat.classList.add('is-collapsed');
      var collapsed = cat.classList.contains('is-collapsed');
      btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      var label = btn.querySelector('.cat__toggle-label');
      if (label) {
        label.textContent = collapsed ? 'ещё ' + hidden : 'свернуть';
      }
    }
  }

  for (var ti = 0; ti < catToggles.length; ti++) {
    catToggles[ti].addEventListener('click', function () {
      var cat = this.closest('.cat');
      if (!cat) return;
      cat.dataset.touched = '1';
      cat.classList.toggle('is-collapsed');
      initCollapse();
      measureMenu();
      kick();
    });
  }

  initCollapse();
  window.addEventListener('resize', initCollapse);

  /* ---------- 4b. Навбар и лента категорий ---------- */

  var topbar = document.getElementById('topbar');

  function syncNav() {
    if (!topbar) return;
    var stuck = (window.scrollY || 0) > 24;
    if (stuck !== topbar.classList.contains('is-stuck')) {
      topbar.classList.toggle('is-stuck', stuck);
    }
  }

  function jumpToChip(e) {
    var id = this.getAttribute('href');
    if (!id || !panel) return;
    var el = document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    var top = el.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop - 52;
    panel.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  for (var ci = 0; ci < chips.length; ci++) {
    chips[ci].addEventListener('click', jumpToChip);
  }
  if (panel) panel.addEventListener('scroll', kick, { passive: true });

  /* ---------- 5. Старт ---------- */

  measure();
  kick();
})();
