(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Nav state + mobile menu
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('scrolled', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  const menuBtn = $('.menu-btn');
  menuBtn.addEventListener('click', () => {
    const open = document.body.classList.toggle('menu-open');
    menuBtn.setAttribute('aria-expanded', open);
  });
  $$('.nav-links a').forEach(a => a.addEventListener('click', () => {
    document.body.classList.remove('menu-open');
    menuBtn.setAttribute('aria-expanded', 'false');
  }));

  // Reveal on scroll
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      if (e.target.dataset.count !== undefined) countUp(e.target);
      $$('[data-count]', e.target).forEach(countUp);
      io.unobserve(e.target);
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
  $$('.reveal, .reveal-img, .section-drawing').forEach(el => io.observe(el));

  // Count-up stats
  function countUp(el) {
    if (el.dataset.done) return;
    el.dataset.done = 1;
    const target = +el.dataset.count, suffix = el.dataset.suffix || '';
    if (reduce) { el.textContent = target + suffix; return; }
    const t0 = performance.now(), dur = 1800;
    const tick = t => {
      const p = Math.min(1, (t - t0) / dur), v = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * v) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // Parallax
  const para = $$('[data-parallax]');
  if (!reduce && para.length) {
    let ticking = false;
    const update = () => {
      para.forEach(el => {
        const r = el.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) return;
        const off = (r.top + r.height / 2 - innerHeight / 2) * -(+el.dataset.parallax);
        el.style.transform = `translate3d(0, ${off.toFixed(1)}px, 0)`;
      });
      ticking = false;
    };
    addEventListener('scroll', () => { if (!ticking) { requestAnimationFrame(update); ticking = true; } }, { passive: true });
    update();
  }

  // Method rail: drag to scroll + progress bar
  const rail = $('#methodRail'), bar = $('#railBar');
  if (rail) {
    const prog = () => {
      const max = rail.scrollWidth - rail.clientWidth;
      bar.style.width = (max > 0 ? Math.max(8, (rail.scrollLeft / max) * 100) : 100) + '%';
    };
    rail.addEventListener('scroll', prog, { passive: true });
    addEventListener('resize', prog);
    prog();
    let down = false, sx = 0, sl = 0;
    rail.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = true; sx = e.clientX; sl = rail.scrollLeft; rail.classList.add('dragging'); });
    addEventListener('pointerup', () => { down = false; rail.classList.remove('dragging'); });
    addEventListener('pointermove', e => { if (down) rail.scrollLeft = sl - (e.clientX - sx) * 1.2; });
    // vertical wheel → horizontal on desktop when hovering the rail
    rail.addEventListener('wheel', e => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const max = rail.scrollWidth - rail.clientWidth;
      const atEdge = (e.deltaY < 0 && rail.scrollLeft <= 0) || (e.deltaY > 0 && rail.scrollLeft >= max - 1);
      if (atEdge) return;
      e.preventDefault();
      rail.scrollLeft += e.deltaY;
    }, { passive: false });
  }

  // Contact form → Cloudflare Worker (sends the email server-side)
  const form = $('#contactForm');
  const status = $('.form-status', form);
  const submitBtn = $('button[type="submit"]', form);
  const setStatus = (msg, kind) => { status.textContent = msg; status.dataset.kind = kind || ''; };
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    if (!d.name.trim()) return setStatus('Please enter your name.', 'error');
    if (!/^\S+@\S+\.\S{2,}$/.test(d.email.trim())) return setStatus('Please enter a valid email address.', 'error');
    submitBtn.disabled = true;
    setStatus('Sending…', 'pending');
    try {
      const res = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(d),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ok) throw new Error(out.error || 'Something went wrong. Please try again.');
      form.reset();
      setStatus('Thank you. Your enquiry has reached the studio, and we will be in touch soon.', 'ok');
    } catch (err) {
      setStatus(err.message && !/fetch/i.test(err.message) ? err.message : 'Network error. Please try again shortly.', 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });

  $('#year').textContent = new Date().getFullYear();
})();
