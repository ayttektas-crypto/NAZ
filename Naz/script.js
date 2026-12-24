(() => {
  const root = document.documentElement;
  if (self !== top && new URLSearchParams(location.search).get('visning') === 'mobil') {
    root.style.scrollbarWidth = 'none';
  }
  const $ = selector => document.querySelector(selector);
  const links = [...document.querySelectorAll('#menu a')];
  const sections = links.map(link => $(link.hash));
  const menu = $('.menu-toggle');
  const nav = $('#menu');
  const compact = matchMedia('(max-width: 900px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const progress = $('.progress');
  const print = $('.print');

  $('#year').textContent = new Date().getFullYear();
  print.addEventListener('click', () => window.print());
  print.hidden = false;

  function setMenu(open) {
    nav.inert = compact.matches && !open;
    menu.setAttribute('aria-expanded', String(open));
    menu.firstElementChild.textContent = open ? 'Luk' : 'Menu';
    root.classList.toggle('menu-open', open);
    for (const element of document.querySelectorAll('main,footer,.skip')) element.inert = open;
    if (open) window.cvScroll?.stop();
    else window.cvScroll?.start();
  }

  links.forEach((link, index) => link.style.setProperty('--i', index));
  menu.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  menu.hidden = false;
  setMenu(false);
  compact.addEventListener('change', () => setMenu(false));
  window.addEventListener('popstate', () => setMenu(false));
  document.addEventListener('keydown', event => {
    if (!root.classList.contains('menu-open')) return;
    if (event.key === 'Escape') {
      setMenu(false);
      menu.focus();
    }
    const first = $('.brand');
    if (event.key !== 'Tab') return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      links.at(-1).focus();
    } else if (!event.shiftKey && document.activeElement === links.at(-1)) {
      event.preventDefault();
      first.focus();
    }
  });

  // Preserve addressable sections and keyboard focus with either scroll engine.
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = document.getElementById(link.hash.slice(1));
      if (!target) return;
      event.preventDefault();
      if (root.classList.contains('menu-open')) setMenu(false);
      if (location.hash !== link.hash) history.pushState(null, '', link.hash);
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
      if (window.cvScroll) window.cvScroll.scrollTo(target, { duration: 1.22 });
      else target.scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth' });
    });
  });

  let active = links[0];
  let pending = false;
  function updateHeader() {
    pending = false;
    const current = sections.reduce((result, section, index) =>
      section.getBoundingClientRect().top <= innerHeight * .35 ? links[index] : result, links[0]);
    root.classList.toggle('scrolled', scrollY > 26);
    if (current !== active) {
      active.removeAttribute('aria-current');
      current.setAttribute('aria-current', 'location');
      active = current;
    }
    if (!progress.hasAttribute('data-animated')) {
      const total = root.scrollHeight - innerHeight;
      progress.style.transform = 'scaleX(' + (total > 0 ? Math.max(scrollY / total, 0) : 0) + ')';
    }
  }
  function queueHeader() {
    if (!pending) requestAnimationFrame(updateHeader);
    pending = true;
  }
  window.addEventListener('scroll', queueHeader, { passive: true });
  window.addEventListener('resize', queueHeader);
  window.addEventListener('pageshow', queueHeader);
  updateHeader();

  // A freshly pinned gallery can change the contact anchor after initial layout.
  const entry = sections.find(section => '#' + section.id === location.hash);
  if (entry && performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
    window.addEventListener('load', () => requestAnimationFrame(() => {
      if (scrollY !== 0 || location.hash !== '#' + entry.id) return;
      if (window.cvScroll) window.cvScroll.scrollTo(entry, { immediate: true });
      else entry.scrollIntoView();
    }), { once: true });
  }

  // An orientation change can move a whole section past the reading position.
  // Keep the relative position between landmarks, without hijacking toolbar resizes.
  if (matchMedia('(pointer: coarse)').matches) {
    const landmarks = [...document.querySelectorAll('main section, .job, .gallery, footer')];
    function measure() {
      const photo = $('.work-photo');
      const stacked = getComputedStyle(photo).order === '-1';
      const offset = 90 + (stacked ? photo.offsetHeight : 0);
      return landmarks.map(el => el.getBoundingClientRect().top + scrollY -
        (el.classList.contains('job') ? offset : 0));
    }

    let width = innerWidth;
    let positions = measure();
    let lastY = scrollY;
    window.addEventListener('scroll', () => {
      if (width === innerWidth) lastY = scrollY;
    }, { passive: true });
    document.fonts.ready.then(() => { positions = measure(); });
    window.addEventListener('resize', () => {
      if (width === innerWidth || matchMedia('print').matches) return;
      const next = measure();
      if (Math.abs(width - innerWidth) > 80) {
        let i = 0;
        while (i < positions.length - 2 && positions[i + 1] <= lastY) i++;
        const ratio = (lastY - positions[i]) / Math.max(positions[i + 1] - positions[i], 1);
        window.scrollTo(0, next[i] + ratio * (next[i + 1] - next[i]));
      }
      positions = next;
      width = innerWidth;
      lastY = scrollY;
    });
  }

  // Only decode the other cover photographs on request.
  const frame = $('.hero-frame');
  const pager = $('.hero .pager');
  const photos = [frame.firstElementChild, $('.portrait img'), $('.work-photo img'), $('.contact-photo img')];
  let requested = 0;
  let displayed = 0;
  let revision = 0;
  async function changePhoto(step) {
    requested = (requested + step + photos.length) % photos.length;
    const token = ++revision;
    // Other sections have their own transforms and crops. Only reuse the file.
    const source = photos[requested];
    const next = new Image();
    next.alt = source.alt;
    next.src = source.src;
    next.style.opacity = '0';
    try {
      await next.decode();
    } catch {
      if (revision === token) requested = displayed;
      return;
    }
    if (revision !== token) return;
    displayed = requested;
    const old = [...frame.children];
    frame.append(next);
    old.forEach(img => img.setAttribute('aria-hidden', 'true'));
    requestAnimationFrame(() => requestAnimationFrame(() => { next.style.opacity = '1'; }));
    setTimeout(() => old.forEach(img => img.remove()), reduced.matches ? 50 : 1100);
    $('.counter span').textContent = String(requested + 1).padStart(2, '0');
    $('.counter').style.setProperty('--fraction', (requested + 1) / photos.length);
    pager.querySelector('.sr-only').textContent = (requested + 1) + ' af ' + photos.length + '. ' + next.alt;
  }
  pager.querySelectorAll('button').forEach((button, index) => {
    button.addEventListener('click', () => changePhoto(index ? 1 : -1));
  });
  pager.hidden = false;

  // Passive touch listeners leave scrolling, zooming and edge navigation native.
  function swipe(element, step) {
    let start;
    element.addEventListener('touchstart', event => {
      const { clientX: x, clientY: y } = event.touches[0];
      start = event.touches.length === 1 && !event.target.closest('a,button') &&
        x > 28 && x < innerWidth - 28 ? { x, y } : null;
    }, { passive: true });
    element.addEventListener('touchcancel', () => { start = null; });
    element.addEventListener('touchend', event => {
      if (!start || window.visualViewport?.scale > 1) return;
      const end = event.changedTouches[0];
      const dx = end.clientX - start.x;
      const dy = end.clientY - start.y;
      start = null;
      if (Math.abs(dx) > Math.max(46, Math.abs(dy) * 2)) step(dx < 0 ? 1 : -1);
    }, { passive: true });
  }
  swipe($('.hero'), changePhoto);

  // Keep the native, horizontally scrollable strip usable without dialog support.
  const viewer = $('.viewer');
  if (!viewer.showModal) return;
  const strip = [...document.querySelectorAll('.strip img')];
  const stage = $('.viewer-stage');
  const label = $('.viewer-position');
  let current = 0;
  let opener;
  function show(index) {
    current = (index + strip.length) % strip.length;
    const image = new Image();
    image.src = strip[current].src;
    image.alt = photos.find(photo => photo.src === image.src).alt;
    stage.replaceChildren(image);
    label.textContent = [current + 1, strip.length].map(n => String(n).padStart(2, '0')).join(' / ');
    label.setAttribute('aria-label', (current + 1) + ' af ' + strip.length + '. ' + image.alt);
  }
  strip.forEach((image, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'expand';
    button.setAttribute('aria-haspopup', 'dialog');
    const source = photos.find(photo => photo.src === image.src);
    button.setAttribute('aria-label', 'Forstør billede ' + (index + 1) + '. ' + source.alt);
    button.addEventListener('click', () => {
      opener = button;
      show(index);
      root.classList.add('viewing');
      window.cvScroll?.stop();
      viewer.showModal();
    });
    image.after(button);
  });
  swipe(stage, step => show(current + step));
  viewer.querySelectorAll('.pager button').forEach((button, index) => {
    button.addEventListener('click', () => show(current + (index ? 1 : -1)));
  });
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(current + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  viewer.addEventListener('click', event => {
    if (event.target === viewer || event.target.closest('.dismiss')) viewer.close();
  });
  viewer.addEventListener('close', () => {
    root.classList.remove('viewing');
    window.cvScroll?.start();
    stage.replaceChildren();
    opener?.focus({ preventScroll: true });
  });
})();
