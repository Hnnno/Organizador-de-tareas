(function () {

  const cursor     = document.getElementById('cursor');
  const cursorRing = document.getElementById('cursorRing');
  const hoverNone = window.matchMedia('(hover: none)');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function customCursorAllowed() {
    return Boolean(cursor && cursorRing) && !hoverNone.matches && !reduceMotion.matches;
  }

  let mx = 0, my = 0, rx = 0, ry = 0;
  let rafId = 0;
  let cursorActive = false;
  let lastMove = 0;

  function setNativeCursorHidden(hidden) {
    document.body.classList.toggle('custom-cursor', hidden);
  }

  function stopCursorLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function loopRing() {
    rafId = 0;
    if (!cursorActive || document.hidden) return;
    rx += (mx - rx) * .12;
    ry += (my - ry) * .12;
    cursorRing.style.left = rx + 'px';
    cursorRing.style.top  = ry + 'px';
    const settled = Math.abs(mx - rx) < 0.2 && Math.abs(my - ry) < 0.2;
    const idle = Date.now() - lastMove > 120;
    if (settled && idle) return;
    rafId = requestAnimationFrame(loopRing);
  }

  function startCursorLoop() {
    if (!cursorActive || document.hidden || rafId) return;
    rafId = requestAnimationFrame(loopRing);
  }

  function enableCustomCursor() {
    if (!customCursorAllowed()) {
      disableCustomCursor();
      return;
    }
    cursorActive = true;
    cursor.style.display = '';
    cursorRing.style.display = '';
    setNativeCursorHidden(true);
  }

  function disableCustomCursor() {
    cursorActive = false;
    stopCursorLoop();
    setNativeCursorHidden(false);
    if (cursor) cursor.style.display = 'none';
    if (cursorRing) cursorRing.style.display = 'none';
  }

  if (cursor && cursorRing) {
    document.addEventListener('mousemove', e => {
      if (!cursorActive) return;
      mx = e.clientX; my = e.clientY;
      lastMove = Date.now();
      cursor.style.left = mx + 'px';
      cursor.style.top  = my + 'px';
      startCursorLoop();
    });

    document.querySelectorAll('a, button').forEach(el => {
      el.addEventListener('mouseenter', () => {
        if (!cursorActive) return;
        cursor.style.transform = 'translate(-50%,-50%) scale(2)';
        cursor.style.opacity   = '.6';
      });
      el.addEventListener('mouseleave', () => {
        if (!cursorActive) return;
        cursor.style.transform = 'translate(-50%,-50%) scale(1)';
        cursor.style.opacity   = '1';
      });
    });

    document.querySelectorAll('[data-dark], footer').forEach(el => {
      el.addEventListener('mouseenter', () => {
        if (!cursorActive) return;
        cursor.style.background        = '#c8deca';
        cursorRing.style.borderColor   = 'rgba(200,222,202,.4)';
      });
      el.addEventListener('mouseleave', () => {
        if (!cursorActive) return;
        cursor.style.background        = '#8ab89a';
        cursorRing.style.borderColor   = 'rgba(45,106,79,.3)';
      });
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopCursorLoop();
      else startCursorLoop();
    });

    const onPrefChange = () => {
      if (customCursorAllowed()) enableCustomCursor();
      else disableCustomCursor();
    };
    hoverNone.addEventListener('change', onPrefChange);
    reduceMotion.addEventListener('change', onPrefChange);
    onPrefChange();
  }

  const nav = document.getElementById('mainNav');
  if (nav) {
    window.addEventListener('scroll', () => {
      nav.classList.toggle('scrolled', window.scrollY > 10);
    });

    const toggle = nav.querySelector('.nav-toggle');
    const menu = document.getElementById('navMenu');
    if (toggle && menu) {
      const setOpen = (open) => {
        nav.classList.toggle('nav-open', open);
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
      };
      toggle.addEventListener('click', () => {
        setOpen(!nav.classList.contains('nav-open'));
      });
      menu.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => setOpen(false));
      });
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape') setOpen(false);
      });
    }
  }

  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('visible');
        io.unobserve(e.target);
      }
    });
  }, { threshold: .12 });

  document.querySelectorAll('.reveal').forEach(r => io.observe(r));

})();
