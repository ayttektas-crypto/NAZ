(() => {
  const { gsap, ScrollTrigger, AOS, Lenis } = window;
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const root = document.documentElement;
  const intro = $('.intro');
  const firstView = root.classList.contains('opening');
  root.classList.remove('opening');

  // Never rely on animation to make the page usable.
  if (!gsap) {
    intro.hidden = true;
    return;
  }
  const motion = gsap.matchMedia();
  const ease = 'power3.out';

  function cover() {
    const playIntro = firstView && !intro.dataset.played;
    try { sessionStorage.setItem('fd-intro', 'seen'); } catch {}
    if (location.hash || scrollY > 10) return;
    const reveal = gsap.timeline();
    if (playIntro) {
      intro.hidden = false;
      intro.dataset.played = 'true';
      const finish = () => { intro.hidden = true; };
      setTimeout(finish, 2300);
      reveal.from('.intro svg', { clipPath: 'inset(100% 0 0)', y: 12, duration: .84, ease })
        .from('.intro span', { scaleX: 0, transformOrigin: 'left', duration: .78, ease: 'power2.inOut' }, .17)
        .to('.intro > *', { opacity: 0, y: -7, duration: .32 }, 1)
        .to(intro, { clipPath: 'inset(0 0 100%)', duration: .64, ease: 'power3.inOut', onComplete: finish }, 1.21);
    }
    const start = playIntro ? 1.48 : 0;
    const compact = matchMedia('(max-width: 900px)').matches;
    reveal.from('.hero-frame', { scale: compact ? 1.12 : 1.065, duration: compact ? 5 : 7, ease: 'power2.out' }, start)
      .from('.hero .eyebrow', { y: 14, opacity: 0, duration: .7, ease }, start)
      .fromTo('h1 > span > *', {
        yPercent: compact ? 56 : 32, opacity: 0, clipPath: 'inset(140% -15% -40%)'
      }, {
        yPercent: 0, opacity: 1, clipPath: 'inset(-10% -15% -40%)',
        duration: 1.06, ease, stagger: compact ? .18 : .13, clearProps: 'clipPath,transform,opacity'
      }, start + .05)
      .from('.summary, .hero .actions, .hero-base', {
        opacity: 0, y: 16, duration: .78, stagger: .1, ease, clearProps: 'transform,opacity'
      }, start + .36);
    return () => { intro.hidden = true; };
  }

  function scrollEffects() {
    const progress = $('.progress');
    gsap.fromTo(progress, { scaleX: 0 }, {
      scaleX: 1, ease: 'none',
      scrollTrigger: { start: 0, end: 'max', scrub: true }
    });
    progress.dataset.animated = '';
    const jobs = all('.job');
    let stops;
    let activeJob;
    function highlightJob(trigger) {
      if (!stops) return;
      const job = jobs[stops.findLastIndex(stop => stop <= trigger.progress)];
      if (activeJob === job) return;
      activeJob?.classList.remove('is-current');
      job?.classList.add('is-current');
      activeJob = job;
    }
    gsap.fromTo('.timeline-fill', { scaleY: 0 }, {
      scaleY: 1, ease: 'none',
      scrollTrigger: {
        trigger: '.timeline', start: 'top 64%', end: 'bottom 54%', scrub: .24,
        onUpdate: highlightJob,
        onRefresh(trigger) {
          const height = trigger.trigger.offsetHeight;
          stops = jobs.map(item => item.offsetTop / height);
          highlightJob(trigger);
        }
      }
    });
    return () => {
      activeJob?.classList.remove('is-current');
      delete progress.dataset.animated;
    };
  }

  function headingReveals() {
    const originals = new Map();
    for (const title of all('h2, .job h3')) {
      // Keep the heading stationary for measurements, and preserve em, br and wbr.
      const content = [...title.childNodes];
      originals.set(title, content);
      const line = document.createElement('span');
      line.className = 'heading-motion';
      line.setAttribute('aria-hidden', 'true');
      line.append(...content.map(node => node.cloneNode(true)));
      const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
      const texts = [];
      while (walker.nextNode()) texts.push(walker.currentNode);
      const letters = [];
      for (const text of texts) {
        text.replaceWith(...Array.from(text.data, char => {
          if (/\s/.test(char)) return char;
          const letter = document.createElement('span');
          letter.textContent = char;
          letters.push(letter);
          return letter;
        }));
      }
      title.setAttribute('aria-label', title.textContent.trim());
      title.replaceChildren(line);

      // One blur layer per heading. Only opacity changes on the inline letters.
      const job = title.matches('.job h3');
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: title, start: job ? 'top 101%' : 'top 98%',
          end: job ? 'top 81%' : 'top 66%', scrub: true
        }
      });
      const rise = line.querySelector('br') ? 13 : 26;
      timeline.fromTo(line, { yPercent: rise, filter: 'blur(.045em)' }, {
        yPercent: 0, filter: 'blur(0em)', duration: 1, ease: 'power1.out'
      }, 0).fromTo(letters, { opacity: .07 }, {
        opacity: 1, duration: .54, stagger: { amount: .46 }, ease: 'sine.inOut'
      }, 0);
    }

    return () => {
      for (const [title, content] of originals) {
        title.replaceChildren(...content);
        title.removeAttribute('aria-label');
      }
    };
  }

  // Lists and dates finish their entrance even if the reader pauses.
  function reveals(compact) {
    function entrance(trigger) {
      return {
        trigger, start: compact ? 'top 93%' : 'top 94%',
        toggleActions: 'play complete none reverse', fastScrollEnd: true
      };
    }

    for (const list of all('.job ul, .skills ul, .facts')) {
      gsap.from(list.children, {
        opacity: .14, y: compact ? 23 : 12, duration: .76,
        stagger: compact ? .095 : .065, ease: 'power2.out',
        scrollTrigger: entrance(list)
      });
    }
    all('.schools article').forEach(school => {
      gsap.from(school.children, {
        opacity: .12, x: compact ? -30 : -16, duration: .94, stagger: .14, ease,
        scrollTrigger: entrance(school)
      });
    });
    all('.photo').forEach(photo => {
      const work = photo.classList.contains('work-photo');
      gsap.fromTo(photo, {
        clipPath: compact ? 'inset(0% 9% 78% 9%)' : 'inset(0% 0% 100% 0%)'
      }, {
        clipPath: 'inset(0% 0% 0% 0%)', ease: compact ? 'power1.inOut' : 'power2.out',
        scrollTrigger: {
          trigger: work ? '.work-layout' : photo,
          start: 'top 96%', end: compact ? 'top 52%' : 'top 42%', scrub: compact ? .52 : .4
        }
      });
    });
  }

  function compactScroll() {
    // Move the image underneath its gradient. Keep text and controls in normal flow.
    gsap.to('.hero-frame', {
      yPercent: 16, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: .48 }
    });
    for (const [trigger, img] of [['.portrait', '.portrait img'], ['.contact', '.contact-photo img']]) {
      gsap.fromTo(img, { scale: 1.24, yPercent: -8 }, {
        scale: 1.1, yPercent: 4, ease: 'none',
        scrollTrigger: { trigger, start: 'top 96%', end: 'center 24%', scrub: .6 }
      });
    }
    // Vertical depth without taking over the gallery's horizontal touch gesture.
    gsap.fromTo('.strip figure', { yPercent: i => i % 2 ? -6 : 8 }, {
      yPercent: i => i % 2 ? 6 : -8, ease: 'none',
      scrollTrigger: { trigger: '.gallery', start: 'top bottom', end: 'bottom top', scrub: .55 }
    });
  }

  function phoneScroll() {
    // Let native sticky positioning follow the finger, animating only the photo inside.
    const photo = $('.work-photo');
    const image = photo.querySelector('img');
    photo.classList.add('panning');
    const travel = () => Math.min(0, photo.clientHeight - image.offsetHeight);
    gsap.fromTo(image, { y: () => travel() * .14, scale: 1.08 }, {
      y: () => travel() * .98, scale: 1, ease: 'none',
      scrollTrigger: {
        trigger: '.work-layout', start: 'top 55%', end: 'bottom 65%',
        scrub: .55, invalidateOnRefresh: true
      }
    });
    return () => photo.classList.remove('panning');
  }

  function desktopScroll() {
    gsap.to('.hero-frame', {
      yPercent: 8, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
    });
    for (const [trigger, img] of [['.profile','.portrait img'], ['.work-layout','.work-photo img'], ['.contact','.contact-photo img']]) {
      gsap.fromTo(img, { scale: 1.095, yPercent: -4 }, {
        scale: 1.095, yPercent: 4, ease: 'none',
        scrollTrigger: { trigger, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    }
  }

  // Input, not viewport width, decides whether the wheel needs interpolation.
  function wheelScroll() {
    const lenis = new Lenis({
      duration: 1.08, smoothWheel: true, syncTouch: false,
      virtualScroll: ({ deltaX, deltaY }) => Math.abs(deltaX) <= Math.abs(deltaY)
    });
    window.cvScroll = lenis;
    if (root.matches('.menu-open, .viewing')) lenis.stop();
    const tick = time => lenis.raf(time * 1000);
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      delete window.cvScroll;
    };
  }

  function gallery() {
    const gallery = $('.gallery');
    const strip = $('.strip');
    gallery.classList.add('pinned');
    const travel = () => Math.max(0, strip.scrollWidth - gallery.clientWidth);
    const pan = gsap.timeline({
      scrollTrigger: {
        trigger: gallery, pin: true, start: 'top top', end: () => '+=' + Math.min(innerHeight * .85, travel()),
        scrub: .5, invalidateOnRefresh: true
      }
    });
    pan.to(strip, { x: () => -travel(), ease: 'none', duration: 1 })
      .to('.strip figure', { yPercent: i => i % 2 ? 5 : -6, ease: 'none', duration: 1 }, 0);
    // Keep every focused photograph on screen when tabbing across the pinned strip.
    const followFocus = event => {
      if (!event.target.matches('.expand:focus-visible')) return;
      const item = event.target.parentElement;
      const center = item.offsetLeft + item.offsetWidth / 2;
      const fraction = gsap.utils.clamp(0, 1, (center - gallery.clientWidth / 2) / Math.max(1, travel()));
      const { start, end } = pan.scrollTrigger;
      const top = start + fraction * (end - start);
      if (window.cvScroll) window.cvScroll.scrollTo(top, { immediate: true });
      else scrollTo(0, top);
    };
    gallery.addEventListener('focusin', followFocus);
    return () => {
      gallery.removeEventListener('focusin', followFocus);
      gallery.classList.remove('pinned');
    };
  }

  function pointer() {
    const cursor = $('.cursor');
    const dot = $('.cursor i');
    const ring = $('.cursor b');
    const followX = gsap.quickTo(ring, 'x', { duration: .36, ease });
    const followY = gsap.quickTo(ring, 'y', { duration: .36, ease });
    const reset = () => root.classList.remove('custom-cursor');
    const controller = new AbortController();
    const options = { signal: controller.signal };
    document.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse') return reset();
      const { clientX: x, clientY: y } = event;
      if (!root.classList.contains('custom-cursor')) {
        gsap.set(ring, { x, y });
        root.classList.add('custom-cursor');
      }
      gsap.set(dot, { x, y });
      followX(x);
      followY(y);
      cursor.classList.toggle('over', !!event.target.closest('a,button,img'));
    }, options);
    document.addEventListener('pointerleave', reset, options);
    window.addEventListener('blur', reset, options);
    all('.button').forEach(button => {
      button.addEventListener('pointermove', event => {
        const box = button.getBoundingClientRect();
        gsap.to(button, {
          x: (event.clientX - box.left - box.width / 2) * .065,
          y: (event.clientY - box.top - box.height / 2) * .14,
          duration: .42, overwrite: 'auto', ease
        });
      }, options);
      button.addEventListener('pointerleave', () => gsap.to(button, { x: 0, y: 0, duration: .5, ease, overwrite: 'auto' }), options);
    });
    return () => {
      controller.abort();
      reset();
      gsap.set('.button', { clearProps: 'transform' });
    };
  }

  const allowed = '(prefers-reduced-motion: no-preference)';
  const desktop = allowed + ' and (min-width: 901px)';
  const compact = allowed + ' and (max-width: 900px)';
  motion.add(allowed, cover);
  if (ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    if (ScrollTrigger.isTouch === 1) ScrollTrigger.config({ ignoreMobileResize: true });
    if (Lenis) motion.add(allowed, wheelScroll);
    motion.add(allowed, scrollEffects);
    motion.add(allowed, headingReveals);
    motion.add(compact, () => {
      reveals(true);
      compactScroll();
    });
    motion.add(desktop, () => {
      reveals(false);
      desktopScroll();
    });
    motion.add(allowed + ' and (max-width: 720px) and (orientation: portrait)', phoneScroll);
    motion.add(desktop + ' and (pointer: fine) and (max-aspect-ratio: 2/1)', gallery);
    document.fonts.ready.then(() => ScrollTrigger.refresh());
    if (AOS) ScrollTrigger.addEventListener('refresh', () => AOS.refresh());
    window.addEventListener('afterprint', () => ScrollTrigger.refresh());
  }
  motion.add(desktop + ' and (pointer: fine) and (hover: hover)', pointer);

  if (AOS) {
    const targets = all('.bio p, .skills h3, .invite, address');
    targets.forEach(el => { el.dataset.aos = 'fade-up'; });
    try {
      AOS.init({ offset: 68, once: false, duration: 850, easing: 'ease-out-cubic', disableMutationObserver: true });
    } catch {
      targets.forEach(el => el.removeAttribute('data-aos'));
    }
  }
})();
