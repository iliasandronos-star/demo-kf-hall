(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Number formatting (Greek locale grouping) ---------- */
  function formatNumber(n, decimals) {
    return n.toLocaleString('el-GR', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  /* ---------- Mobile nav toggle ---------- */
  function initNavToggle() {
    const toggle = document.getElementById('nav-toggle');
    const links = document.getElementById('nav-links');
    if (!toggle || !links) return;

    function closeMenu() {
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Άνοιγμα μενού');
      links.classList.remove('is-open');
    }
    function openMenu() {
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', 'Κλείσιμο μενού');
      links.classList.add('is-open');
    }

    toggle.addEventListener('click', () => {
      const isOpen = toggle.getAttribute('aria-expanded') === 'true';
      if (isOpen) closeMenu(); else openMenu();
    });

    links.addEventListener('click', (e) => {
      if (e.target instanceof HTMLElement && e.target.tagName === 'A') closeMenu();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        closeMenu();
        toggle.focus();
      }
    });

    document.addEventListener('click', (e) => {
      const target = e.target;
      if (
        toggle.getAttribute('aria-expanded') === 'true' &&
        target instanceof Node &&
        !links.contains(target) &&
        !toggle.contains(target)
      ) {
        closeMenu();
      }
    });
  }

  /* ---------- IntersectionObserver scroll reveals (baseline for .reveal, incl. kinetic headings) ---------- */
  function initReveal() {
    const targets = document.querySelectorAll('.reveal');
    if (!targets.length) return;

    if (!('IntersectionObserver' in window)) {
      targets.forEach((t) => t.classList.add('is-visible'));
      return;
    }

    const io = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0, rootMargin: '0px 0px 80px 0px' });

    targets.forEach((t) => io.observe(t));
  }

  /* ---------- Animated stat counters (kg, sessions, years) ---------- */
  function animateCounter(el) {
    const target = parseFloat(el.dataset.target);
    if (Number.isNaN(target)) return;

    if (prefersReducedMotion) {
      el.textContent = formatNumber(target, 0);
      return;
    }

    // HTML ships the final value (no-JS fallback); zero out here, right
    // before the count-up starts, so JS users see the animation from 0.
    el.textContent = formatNumber(0, 0);

    const duration = 1700;
    let startTime = null;

    function tick(ts) {
      if (startTime === null) startTime = ts;
      const progress = Math.min((ts - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = formatNumber(Math.round(target * eased), 0);
      if (progress < 1) {
        requestAnimationFrame(tick);
      } else {
        el.textContent = formatNumber(target, 0);
      }
    }
    requestAnimationFrame(tick);
  }

  function initCounters() {
    const counters = document.querySelectorAll('.counter[data-target]');
    if (!counters.length) return;

    if (!('IntersectionObserver' in window)) {
      counters.forEach((c) => { c.textContent = formatNumber(parseFloat(c.dataset.target), 0); });
      return;
    }

    const io = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0, rootMargin: '0px 0px 80px 0px' });

    counters.forEach((c) => io.observe(c));
  }

  /* ---------- Magnetic CTA buttons (fine pointers only) ---------- */
  function initMagnetic() {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    if (!mq.matches || prefersReducedMotion) return;

    document.querySelectorAll('[data-magnetic]').forEach((btn) => {
      let raf = null;

      btn.addEventListener('pointerenter', () => btn.classList.remove('is-releasing'));

      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.3;
        const y = (e.clientY - r.top - r.height / 2) * 0.3;
        if (raf) return;
        raf = requestAnimationFrame(() => {
          btn.style.transform = `translate(${x}px, ${y}px)`;
          raf = null;
        });
      });

      btn.addEventListener('pointerleave', () => {
        btn.classList.add('is-releasing');
        btn.style.transform = '';
      });
    });
  }

  /* ---------- Pause hero heartbeat + Ken Burns zoom off-screen / hidden tab (perf) ---------- */
  function initHeroMotionPause() {
    if (prefersReducedMotion) return;
    const hero = document.querySelector('.hero');
    const kinetic = document.querySelector('.hero__kinetic');
    const heroImg = document.querySelector('.photo--hero img');
    if (!hero) return;

    const targets = [kinetic, heroImg].filter(Boolean);
    if (!targets.length) return;

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          const state = entry.isIntersecting ? 'running' : 'paused';
          targets.forEach((t) => { t.style.animationPlayState = state; });
        });
      }, { threshold: 0 });
      io.observe(hero);
    }

    document.addEventListener('visibilitychange', () => {
      const state = document.hidden ? 'paused' : 'running';
      targets.forEach((t) => { t.style.animationPlayState = state; });
    });
  }

  /* ---------- Re-settle deep-link scroll position after late layout shifts (webfont swap etc.) ----------
     A hash like #apotelesmata is jumped to instantly on load, before web fonts swap in. Advent Pro/
     Geologica replacing the fallback font reflows every section above the target, so the page can end
     up scrolled to a stale position. Re-align once fonts (and layout) have settled. */
  function initHashScrollFix() {
    if (!location.hash) return;
    let target;
    try {
      target = document.querySelector(location.hash);
    } catch (err) {
      return;
    }
    if (!target) return;

    const settled = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    settled.then(() => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          target.scrollIntoView({ block: 'start', behavior: 'auto' });
        });
      });
    });
  }

  /* ---------- Trial-session form demo success state (no backend) ---------- */
  function initContactForm() {
    const form = document.getElementById('contact-form');
    const success = document.getElementById('form-success');
    const successName = document.getElementById('form-success-name');
    const resetBtn = document.getElementById('form-reset');
    if (!form || !success) return;

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      const nameField = form.elements.namedItem('name');
      const name = nameField && 'value' in nameField ? nameField.value.trim() : '';
      if (successName) successName.textContent = name ? `, ${name}` : '';

      form.hidden = true;
      success.hidden = false;
      success.focus();
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        form.reset();
        success.hidden = true;
        form.hidden = false;
        const nameInput = document.getElementById('f-name');
        if (nameInput) nameInput.focus();
      });
    }
  }

  initNavToggle();
  initReveal();
  initCounters();
  initMagnetic();
  initHeroMotionPause();
  initContactForm();
  initHashScrollFix();
})();
