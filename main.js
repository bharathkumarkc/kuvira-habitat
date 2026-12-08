(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  // progress of an element scrolling through the viewport: 0 when its top hits the
  // viewport bottom… 1 when its bottom leaves the viewport top (or a custom span)
  const progress = (el, startOffset = 0, endOffset = 0) => {
    const r = el.getBoundingClientRect();
    const total = r.height - innerHeight + startOffset + endOffset;
    return clamp((startOffset - r.top) / (total || 1));
  };

  /* ---------- nav ---------- */
  const nav = $('#gnav');
  const menuBtn = $('.menu-btn');
  menuBtn.addEventListener('click', () => {
    const open = document.body.classList.toggle('menu-open');
    menuBtn.setAttribute('aria-expanded', open);
  });
  $$('.gnav-links a').forEach(a => a.addEventListener('click', () => {
    document.body.classList.remove('menu-open');
    menuBtn.setAttribute('aria-expanded', 'false');
  }));

  /* ---------- word-by-word reveal ---------- */
  const words = $('#revealWords');
  const accent = new Set(['thousand', 'stone', 'breathe,', 'courtyards', 'rain.', 'remembering']);
  words.innerHTML = words.textContent.trim().split(/\s+/).map(w =>
    `<span class="w${accent.has(w.toLowerCase()) ? ' accent' : ''}">${w}</span>`).join(' ');
  const wordEls = $$('.w', words);

  /* ---------- scroll-driven scenes ---------- */
  const heroStage = $('#heroStage'), heroFrame = $('#heroFrame'), heroImg = $('img', heroFrame);
  const scale = $('#scale'), scaleSticky = $('.scale-sticky', scale);
  let scaleCounted = false;

  function onScroll() {
    nav.classList.toggle('scrolled', scrollY > 10);
    if (reduce) return;

    // Hero: inset rounded frame grows to full-bleed
    const hp = progress(heroStage, innerHeight * 0.6, 0);
    const pad = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pad')) || 22;
    const inset = pad * (1 - clamp(hp * 1.6));
    heroFrame.style.width = `calc(100% - ${2 * inset}px)`;
    heroFrame.style.borderRadius = `${28 * (1 - clamp(hp * 1.6))}px`;
    heroImg.style.setProperty('--hs', (1.12 - 0.12 * hp).toFixed(4));

    // Statement: light up words as the paragraph crosses the viewport
    const wr = words.getBoundingClientRect();
    const wp = clamp((innerHeight * 0.85 - wr.top) / (wr.height + innerHeight * 0.35));
    const lit = Math.round(wp * wordEls.length);
    wordEls.forEach((w, i) => w.classList.toggle('on', i < lit));

    // Scale moment: zoom out the temple, fade in the number
    const sp = progress(scale);
    scaleSticky.style.setProperty('--ss', (1.25 - 0.25 * clamp(sp * 1.4)).toFixed(4));
    scaleSticky.style.setProperty('--sv', (0.3 + 0.7 * clamp((sp - 0.2) * 3)).toFixed(3));
    scaleSticky.style.setProperty('--so', clamp((sp - 0.25) * 3.2).toFixed(3));
    if (!scaleCounted && sp > 0.3) { scaleCounted = true; countUp($('[data-count]', scale), 1600); }
  }
  let ticking = false;
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { onScroll(); ticking = false; }); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
  if (reduce) { wordEls.forEach(w => w.classList.add('on')); scaleSticky.style.setProperty('--so', 1); }

  /* ---------- count-up ---------- */
  function countUp(el, dur = 1500) {
    if (!el || el.dataset.done) return;
    el.dataset.done = 1;
    const target = +el.dataset.count, suffix = el.dataset.suffix || '';
    const fmt = n => (target >= 1000 && target < 10000 ? String(n) : n.toLocaleString('en-IN')) + suffix;
    if (reduce) { el.textContent = fmt(target); return; }
    const t0 = performance.now();
    const tick = t => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt(Math.round(target * e));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ---------- generic reveals + counters + progress ---------- */
  $$('.section-head, .now, .tile, .lead, .spec, .siteplan, .progress-block, .contact-form').forEach(el => el.classList.add('rv'));
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    $$('[data-count]', e.target).forEach(c => { if (!c.closest('#scale')) countUp(c); });
    if (e.target.classList.contains('progress-block')) setTimeout(() => $('#progressFill').classList.add('go'), 250);
    io.unobserve(e.target);
  }), { threshold: 0.2 });
  $$('.rv').forEach(el => io.observe(el));

  /* ---------- five elements scrollytelling ---------- */
  const steps = $$('.scrolly-steps .step');
  const stepImgs = $$('.scrolly-sticky img');
  const dots = $$('.scrolly-dots i');
  const setStep = i => {
    steps.forEach((s, k) => s.classList.toggle('is-active', k === i));
    stepImgs.forEach((im, k) => im.classList.toggle('is-active', k === i));
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
  };
  const sio = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) setStep(+e.target.dataset.step);
  }), { rootMargin: '-45% 0px -45% 0px' });
  steps.forEach(s => sio.observe(s));
  setStep(0);

  /* ---------- craft gallery ---------- */
  const gal = $('#gallery'), prev = $('#galPrev'), next = $('#galNext');
  const cardStep = () => ($('.card', gal)?.getBoundingClientRect().width || 300) + 22;
  const updateCtrl = () => {
    prev.disabled = gal.scrollLeft < 8;
    next.disabled = gal.scrollLeft > gal.scrollWidth - gal.clientWidth - 8;
  };
  prev.addEventListener('click', () => gal.scrollBy({ left: -cardStep(), behavior: 'smooth' }));
  next.addEventListener('click', () => gal.scrollBy({ left: cardStep(), behavior: 'smooth' }));
  gal.addEventListener('scroll', updateCtrl, { passive: true });
  addEventListener('resize', updateCtrl);
  updateCtrl();

  /* ---------- modals ---------- */
  $$('.card[data-modal]').forEach(card => card.addEventListener('click', () => {
    const d = document.getElementById(card.dataset.modal);
    if (d?.showModal) { d.showModal(); document.body.style.overflow = 'hidden'; }
  }));
  $$('dialog.modal').forEach(d => {
    d.addEventListener('close', () => { document.body.style.overflow = ''; });
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    $('.modal-x', d).addEventListener('click', () => d.close());
  });

  /* ---------- process stepper (auto-advancing) ---------- */
  const stepper = $('#stepper');
  const sItems = $$('.stepper-list li', stepper);
  const sImgs = $$('.stepper-media img', stepper);
  const DUR = 6000;
  stepper.style.setProperty('--dur', DUR + 'ms');
  let cur = 0, timer = null, inView = false;
  const go = i => {
    cur = (i + sItems.length) % sItems.length;
    sItems.forEach((li, k) => {
      li.classList.toggle('is-active', k === cur);
      const bar = $('.bar i', li);           // restart the fill animation
      bar.style.animation = 'none'; bar.offsetWidth; bar.style.animation = '';
    });
    sImgs.forEach((im, k) => im.classList.toggle('is-active', k === cur));
    schedule();
  };
  const schedule = () => {
    clearTimeout(timer);
    if (inView && !reduce && !stepper.classList.contains('paused')) timer = setTimeout(() => go(cur + 1), DUR);
  };
  sItems.forEach((li, k) => $('button', li).addEventListener('click', () => go(k)));
  stepper.addEventListener('mouseenter', () => { stepper.classList.add('paused'); clearTimeout(timer); });
  stepper.addEventListener('mouseleave', () => { stepper.classList.remove('paused'); go(cur); });
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; if (inView) go(cur); else clearTimeout(timer); }, { threshold: 0.4 }).observe(stepper);

  /* ---------- site plan forests ---------- */
  $$('.siteplan .forest').forEach(f => {
    const toggle = () => { $$('.siteplan .forest').forEach(o => o !== f && o.classList.remove('on')); f.classList.toggle('on'); };
    f.addEventListener('click', toggle);
    f.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });

  /* ---------- enquiry form → Cloudflare Worker ---------- */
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
      const res = await fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ok) throw new Error(out.error || 'Something went wrong. Please try again.');
      form.reset();
      setStatus('Thank you. Your enquiry has reached KH Constructions, and we will be in touch soon.', 'ok');
    } catch (err) {
      setStatus(err.message && !/fetch|network|load failed/i.test(err.message) ? err.message : 'Network error. Please try again shortly.', 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });

  $('#year').textContent = new Date().getFullYear();
})();
