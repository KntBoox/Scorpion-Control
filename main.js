// Scorpion Control Casa Grande: motion and the few interactive parts.
// No dependencies. Every hidden state is armed by the .js class, so content shows without this file.
window.__scReady = true;

const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

/* ---------- Split headings into words that rise out of their line ---------- */
document.querySelectorAll('[data-split]').forEach(el => {
  let i = 0;
  const walk = node => {
    [...node.childNodes].forEach(child => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) return frag.append(part);
          const outer = document.createElement('span');
          const inner = document.createElement('span');
          outer.className = 'w';
          inner.textContent = part;
          inner.style.setProperty('--i', i++);
          outer.append(inner);
          frag.append(outer);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE && !child.classList.contains('thumb')) {
        walk(child);
      }
    });
  };
  walk(el);
});

/* ---------- Stagger: siblings inside a group enter 70ms apart ---------- */
document.querySelectorAll('[data-stagger]').forEach(group => {
  group.querySelectorAll('[data-reveal]').forEach((el, i) => {
    if (!el.style.getPropertyValue('--d')) el.style.setProperty('--d', `${i * 70}ms`);
  });
});
document.querySelectorAll('.months li, .rank-list li').forEach(li => {
  li.style.setProperty('--i', [...li.parentElement.children].indexOf(li));
});

/* ---------- Reveal once on entering the viewport ---------- */
const revealables = document.querySelectorAll('[data-reveal], [data-split]');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      io.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  revealables.forEach(el => io.observe(el));
} else {
  revealables.forEach(el => el.classList.add('is-in'));
}

/* ---------- Hero: open the slit once the photo is decoded ---------- */
const heroImg = document.querySelector('.hero-frame img');
let opened = false;
const openHero = () => {
  if (opened) return;
  opened = true;
  root.classList.add('is-loaded');
  // The hero's parts enter with the photo, even the ones sitting at the very bottom edge.
  document.querySelectorAll('.hero [data-reveal], .hero [data-split]').forEach(el => el.classList.add('is-in'));
};
if (heroImg && heroImg.decode) heroImg.decode().catch(() => {}).finally(openHero);
setTimeout(openHero, 1200);

/* ---------- Nav: hide on the way down, return on the way up ---------- */
const nav = document.querySelector('[data-nav]');
const toggle = nav.querySelector('.nav-toggle');
let lastY = scrollY;
addEventListener('scroll', () => {
  const y = scrollY;
  const down = y > lastY && y > innerHeight * 0.6;
  if (!nav.classList.contains('nav--open')) nav.classList.toggle('nav--hidden', down);
  lastY = y;
}, { passive: true });

const setMenu = open => {
  nav.classList.toggle('nav--open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.textContent = open ? 'Close' : 'Menu';
  document.body.style.overflow = open ? 'hidden' : '';
};
toggle.addEventListener('click', () => setMenu(!nav.classList.contains('nav--open')));
nav.querySelectorAll('.nav-links a').forEach(a => a.addEventListener('click', () => setMenu(false)));
addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('nav--open')) { setMenu(false); toggle.focus(); } });
matchMedia('(min-width: 900px)').addEventListener('change', () => setMenu(false));

/* ---------- Night: the blacklight torch ---------- */
const uv = document.querySelector('[data-uv]');
if (uv) {
  const lit = uv.querySelector('.uv-lit');
  let x = 0.22, y = 0.46, tx = x, ty = y;
  let wander = !reduce, visible = false, raf = 0;
  const paint = () => {
    lit.style.setProperty('--x', `${(x * 100).toFixed(2)}%`);
    lit.style.setProperty('--y', `${(y * 100).toFixed(2)}%`);
  };
  const tick = now => {
    if (wander) {
      const t = now / 1000;
      tx = 0.66 + 0.2 * Math.sin(t * 0.45);
      ty = 0.58 + 0.2 * Math.sin(t * 0.7 + 1.2);
    }
    const k = reduce ? 1 : 0.12; // spring-ish follow: the beam has weight
    x += (tx - x) * k;
    y += (ty - y) * k;
    paint();
    const moving = Math.abs(tx - x) + Math.abs(ty - y) > 0.0005;
    raf = visible && (wander || moving) ? requestAnimationFrame(tick) : 0;
  };
  const start = () => { if (!raf) raf = requestAnimationFrame(tick); };
  const clamp = v => Math.min(1, Math.max(0, v));
  const aim = e => {
    const r = uv.getBoundingClientRect();
    wander = false;
    tx = clamp((e.clientX - r.left) / r.width);
    ty = clamp((e.clientY - r.top) / r.height);
    start();
  };
  uv.addEventListener('pointermove', aim);
  uv.addEventListener('pointerdown', aim);
  uv.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    wander = false;
    tx = clamp(tx + d[0] * 0.06);
    ty = clamp(ty + d[1] * 0.06);
    start();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) start();
  }).observe(uv);
  if (reduce) { x = tx = 0.72; y = ty = 0.6; }
  paint();

  const tabs = document.querySelectorAll('.uv-tab');
  tabs.forEach(tab => tab.addEventListener('click', () => {
    uv.classList.toggle('uv--all', tab.dataset.mode === 'all');
    tabs.forEach(t => t.setAttribute('aria-pressed', String(t === tab)));
  }));
}

/* ---------- Season: mark this month ---------- */
const months = document.querySelectorAll('.months li');
const seasonNow = document.querySelector('[data-season-now]');
if (months.length === 12 && seasonNow) {
  const m = new Date().getMonth();
  const li = months[m];
  const level = li.querySelector('.sr').textContent;
  const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const advice = {
    Low: 'activity is low. A good month to seal up before spring.',
    Rising: 'activity is rising. Seal now, ahead of the summer peak.',
    Active: 'scorpions are active. Get the barrier in place before monsoon.',
    High: 'activity is high. If you’re seeing them, book an inspection now.',
    Peak: 'it’s peak season. If you’re seeing them inside, book an inspection now.',
    Falling: 'activity is falling. A good time to seal before next year.',
  };
  li.classList.add('is-now');
  li.setAttribute('aria-current', 'date');
  seasonNow.textContent = `Right now it’s ${names[m]}: ${advice[level]}`;
}

/* ---------- Contact: service chips, copy-email, and email app handoff ---------- */
const serviceChips = [...document.querySelectorAll('.service-chips .chip')];
let selectedService = serviceChips.find(c => c.getAttribute('aria-pressed') === 'true')?.dataset.service || 'Free night UV inspection';
serviceChips.forEach(chip => {
  chip.addEventListener('click', () => {
    serviceChips.forEach(c => c.setAttribute('aria-pressed', String(c === chip)));
    selectedService = chip.dataset.service || selectedService;
  });
});

document.querySelectorAll('[data-copy]').forEach(btn => {
  btn.addEventListener('click', async () => {
    const text = btn.dataset.copy;
    const label = btn.querySelector('span');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    btn.classList.add('is-copied');
    if (label) label.textContent = 'Copied';
    setTimeout(() => {
      btn.classList.remove('is-copied');
      if (label) label.textContent = 'Copy';
    }, 2200);
  });
});

const form = document.querySelector('[data-form]');
if (form) {
  form.addEventListener('submit', e => {
    e.preventDefault();
    const d = new FormData(form);
    const body = [
      `Service: ${selectedService}`,
      `Name: ${d.get('name')}`,
      `Phone: ${d.get('phone')}`,
      `Address: ${d.get('address') || '-'}`,
      '',
      d.get('message') || '',
    ].join('\n');
    const subject = `${selectedService}: ${d.get('name')}`;
    location.href = `mailto:info@scorpioncontrolcasagrande.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    form.querySelector('[data-form-status]').textContent =
      'Your email app should open with your request filled in. If not, click Copy above and send to info@scorpioncontrolcasagrande.com.';
  });
}

/* ---------- Footer year ---------- */
document.querySelectorAll('[data-year]').forEach(n => { n.textContent = new Date().getFullYear(); });
