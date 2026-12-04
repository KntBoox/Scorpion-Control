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
const onScroll = () => {
  const y = scrollY;
  const down = y > lastY && y > innerHeight * 0.6;
  if (!nav.classList.contains('nav--open')) nav.classList.toggle('nav--hidden', down);
  nav.classList.toggle('nav--solid', y > 24); // clear over the hero photo, solid once the page moves
  lastY = y;
};
addEventListener('scroll', onScroll, { passive: true });
onScroll();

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

/* ---------- Night: a blacklight sweep, driven by scroll ---------- */
// The stage pins for two screens of scroll: the slit opens, the beam walks the wall and rocks counting
// each scorpion it finds, then the whole wall lights. Reduced motion and no script keep the static, fully lit section.
const night = document.querySelector('[data-night]');
if (night && !reduce) {
  night.classList.add('night--pin');
  const $ = sel => night.querySelector(sel);
  const track = $('.night-track'), stage = $('.night-stage'), frame = $('.night-frame'), uv = $('[data-uv]');
  const lit = $('.uv-lit'), head = $('.night-head'), end = $('.night-end'), count = $('.night-count'), foundEl = $('[data-found]');
  // Photo coordinates (0 to 1) of each glowing scorpion, and the beam's route: from the torch lens, over the rocks, up the wall.
  const bugs = [[0.77, 0.19], [0.8, 0.32], [0.75, 0.47], [0.85, 0.56], [0.51, 0.66], [0.55, 0.64], [0.585, 0.645], [0.7, 0.75], [0.75, 0.8], [0.61, 0.825], [0.5, 0.915]];
  const route = [[0.35, 0.5], [0.55, 0.65], [0.5, 0.9], [0.62, 0.82], [0.73, 0.77], [0.85, 0.56], [0.75, 0.47], [0.8, 0.32], [0.77, 0.19], [0.68, 0.55]];
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const ramp = (p, a, b) => clamp((p - a) / (b - a));
  const ease = t => t * t * (3 - 2 * t);
  const along = t => {
    const f = t * (route.length - 1), i = Math.min(route.length - 2, Math.floor(f)), u = f - i;
    return [0, 1].map(k => route[i][k] + (route[i + 1][k] - route[i][k]) * u);
  };
  const found = new Set();
  let sx = route[0][0], sy = route[0][1], bx = sx, by = sy, aim = null, active = false, raf = 0;

  const tick = () => {
    const vw = stage.clientWidth, vh = stage.clientHeight, W = uv.offsetWidth, H = uv.offsetHeight;
    const p = clamp(-track.getBoundingClientRect().top / (track.offsetHeight - vh));
    const all = ease(ramp(p, 0.8, 0.9));
    const [tx, ty] = along(ramp(p, 0.22, 0.8));
    sx += (tx - sx) * 0.12; // the route point eases after the scroll: the beam has weight
    sy += (ty - sy) * 0.12;
    const [ax, ay] = aim || [sx, sy];
    bx += (ax - bx) * 0.12;
    by += (ay - by) * 0.12;

    // The camera follows the route, so the beam stays on screen on a narrow phone.
    const ox = clamp(vw / 2 - sx * W, vw - W, 0), oy = clamp(vh / 2 - sy * H, vh - H, 0);
    uv.style.transform = `translate3d(${ox.toFixed(1)}px, ${oy.toFixed(1)}px, 0)`;
    frame.style.clipPath = `inset(${(46 * (1 - ease(ramp(p, 0, 0.14)))).toFixed(2)}% 0)`;
    const r = Math.min(190, vw * 0.3) * ease(ramp(p, 0.1, 0.22)) + all * Math.hypot(W, H);
    lit.style.setProperty('--x', `${(bx * 100).toFixed(2)}%`);
    lit.style.setProperty('--y', `${(by * 100).toFixed(2)}%`);
    lit.style.setProperty('--r', `${r.toFixed(1)}px`);

    const out = ramp(p, 0.16, 0.24);
    head.style.opacity = 1 - out;
    head.style.transform = `translate3d(0, ${(-32 * out).toFixed(1)}px, 0)`;
    const show = ramp(p, 0.88, 0.96);
    end.style.opacity = show;
    end.style.pointerEvents = show > 0.5 ? '' : 'none';
    count.style.opacity = ramp(p, 0.2, 0.26);

    if (p < 0.2) found.clear();
    bugs.forEach((b, i) => { if (all > 0.5 || Math.hypot((b[0] - bx) * W, (b[1] - by) * H) < r * 0.55) found.add(i); });
    const n = String(found.size).padStart(2, '0');
    if (foundEl.textContent !== n) foundEl.textContent = n;

    const moving = Math.abs(tx - sx) + Math.abs(ty - sy) + Math.abs(ax - bx) + Math.abs(ay - by) > 0.0005;
    raf = active && moving ? requestAnimationFrame(tick) : 0;
  };
  const start = () => { if (!raf) raf = requestAnimationFrame(tick); };

  // A mouse can take the light during the sweep; the next scroll hands it back to the route.
  let px = -1, py = -1;
  if (finePointer.matches) {
    stage.addEventListener('pointermove', e => {
      if (e.clientX === px && e.clientY === py) return; // ignore the synthetic moves some browsers fire on scroll
      px = e.clientX; py = e.clientY;
      const box = uv.getBoundingClientRect();
      aim = [clamp((px - box.left) / box.width), clamp((py - box.top) / box.height)];
      start();
    });
    stage.addEventListener('pointerleave', () => { aim = null; start(); });
  }
  addEventListener('scroll', () => { aim = null; if (active) start(); }, { passive: true });
  addEventListener('resize', start);
  new IntersectionObserver(([entry]) => { active = entry.isIntersecting; if (active) start(); }).observe(track);
  tick();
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
