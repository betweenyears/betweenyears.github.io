// Between Years — small enhancements. The site works without this file.

(function () {
  document.querySelectorAll('[data-year]').forEach((el) => {
    el.textContent = new Date().getFullYear();
  });

  // Header border once scrolled.
  const header = document.querySelector('.site-header');
  const onScroll = () => header && header.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Fade sections in as they arrive.
  const items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach((el) => io.observe(el));
  } else {
    items.forEach((el) => el.classList.add('in'));
  }

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Question marquee: a second copy of the list makes the loop seamless.
  const track = document.querySelector('.track');
  if (track) {
    const copy = track.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    track.parentNode.appendChild(copy);
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // Hero phone: each year's card arrives and its answer is typed, as in the promo video.
  const home = document.querySelector('.phone-home');
  const years = home ? Array.from(home.querySelectorAll('.yr-item')) : [];
  const typers = years.map((item) => {
    const p = item.querySelector('[data-type]');
    if (!p || still) return () => Promise.resolve();
    const text = p.textContent;
    const shown = document.createElement('span');
    const caret = document.createElement('span');
    const rest = document.createElement('span');
    caret.className = 'caret';
    rest.className = 'rest';
    rest.textContent = text;
    p.textContent = '';
    p.append(shown, rest);
    return () => new Promise((done) => {
      p.insertBefore(caret, rest);
      let i = 0;
      const tick = setInterval(() => {
        i++;
        shown.textContent = text.slice(0, i);
        rest.textContent = text.slice(i);
        if (i >= text.length) { clearInterval(tick); caret.remove(); done(); }
      }, 26);
    });
  });
  const playHome = async () => {
    home.querySelectorAll('.p-streak, .prompt, .pill-nav').forEach((e) => e.classList.add('on'));
    if (still) {
      years.forEach((y) => { y.classList.add('on', 'out'); y.querySelector('.dot').classList.add('on'); });
      return;
    }
    await sleep(600);
    for (let i = 0; i < years.length; i++) {
      const item = years[i];
      item.classList.add('on');
      // The year before stops glowing once the next one arrives.
      if (i > 0) years[i - 1].querySelector('.dot').classList.add('dim');
      await sleep(650);
      await typers[i]();
      item.querySelector('.dot').classList.add('on');
      await sleep(450);
      // Room to write: its card slides out from under the year, then the next year comes.
      if (item.classList.contains('note-stack')) { item.classList.add('out'); await sleep(1000); }
    }
  };

  // Night sky: a score from 1 to 10 sets the colour of today's star.
  // Five flat colours and words, two scores to each, as in the app (mood_color.dart).
  const MOODS = ['#5149A6', '#7A97D8', '#88BAB2', '#F1DA92', '#F29B3F'];
  const WORDS = ['Heavy', 'Low', 'Okay', 'Good', 'Glowing'];
  const stepOf = (score) => Math.floor((Math.min(10, Math.max(1, score)) - 1) / 2);
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, t) => {
    const x = rgb(a), y = rgb(b);
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
  };
  // For words on the night sky: the dark colours lightened to read.
  const inkOf = (c) => {
    const [r, g, b] = rgb(c);
    return mix(c, '#FFFFFF', Math.min(1, Math.max(0, 0.62 - (0.30 * r + 0.59 * g + 0.11 * b) / 255)));
  };
  const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  // The colour deepened for glow, so a pastel still reads as colour on the night.
  const deepOf = (c) => {
    const [r, g, b] = rgb(c).map((v) => v / 255);
    const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo;
    const w = Math.min(1, d / 0.3);
    let l = (hi + lo) / 2, sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    let h = !d ? 0 : hi === r ? 60 * (((g - b) / d + 6) % 6) : hi === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
    if (h > 41 && h < 70) h += (41 - h) * w;
    sat = Math.min(1, sat + 0.15 * w);
    l *= 1 - 0.15 * w;
    const f = (n) => { const k = (n + h / 30) % 12; return 255 * (l - sat * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
    return hex([f(0), f(8), f(4)]);
  };

  // The app's horizon (mood_horizon.dart): slide the sun along a planet's rim to rate the day.
  const night = document.querySelector('.night');
  const horizon = document.querySelector('.horizon');
  if (horizon) {
    const canvas = horizon.querySelector('canvas'), ctx = canvas.getContext('2d');
    const label = horizon.querySelector('.h-score'), num = label.querySelector('b'), word = label.querySelector('span');
    const touch = horizon.querySelector('.h-touch'), range = horizon.querySelector('.mood-range');
    const placeOf = (score) => (score - 1) / 9;
    const lookOf = (score) => ({ place: placeOf(score), color: MOODS[stepOf(score)] });
    let score = +range.value, from = lookOf(score), to = from, began = -1e9, touched = false;
    let W = 0, H = 0, k = 1; // k: one app point, on a 390-wide screen

    const lookAt = (now) => {
      const u = still ? 1 : Math.min(1, (now - began) / 220), e = 1 - Math.pow(1 - u, 3);
      return { place: from.place + (to.place - from.place) * e, color: mix(from.color, to.color, e) };
    };
    const xAt = (place) => 28 * k + place * (W - 56 * k);
    const rimY = (x) => { const r = W * 2.4, dx = x - W / 2; return H * 0.8 + r - Math.sqrt(r * r - dx * dx); };
    const disc = (x, y, r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
    const glow = (x, y, r, color, a) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r), c = rgb(color).join();
      g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(0.5, `rgba(${c},${a * 0.35})`); g.addColorStop(1, `rgba(${c},0)`);
      disc(x, y, r, g);
    };

    const draw = (now) => {
      if (!W) return;
      const { place, color } = lookAt(now), light = deepOf(color);
      const breath = still ? 0.5 : (Math.sin(now / 3000 * 2 * Math.PI) + 1) / 2;
      const x = xAt(place), y = rimY(x), R = W * 2.4;
      ctx.clearRect(0, 0, W, H);
      // The better the day, the further its light reaches up the sky.
      glow(x, y, W * (0.3 + 0.5 * place), light, (0.2 + 0.28 * place) * (0.9 + 0.2 * breath));
      const ground = ctx.createLinearGradient(0, H * 0.8, 0, H);
      ground.addColorStop(0, '#0E0C1A'); ground.addColorStop(1, '#07060C');
      disc(W / 2, H * 0.8 + R, R, ground);
      const rim = ctx.createLinearGradient(0, 0, W, 0);
      MOODS.forEach((c, i) => rim.addColorStop(xAt((i * 2 + 0.5) / 9) / W, c));
      ctx.strokeStyle = rim;
      [[16, 0.07], [11, 0.12], [7, 0.22], [3, 1]].forEach(([w, a]) => {
        ctx.globalAlpha = a; ctx.lineWidth = w * k;
        ctx.beginPath(); ctx.arc(W / 2, H * 0.8 + R, R, -Math.PI / 2 - 0.25, -Math.PI / 2 + 0.25); ctx.stroke();
      });
      for (let s = 1; s <= 10; s++) {
        const dx = xAt(placeOf(s));
        ctx.globalAlpha = s === score ? 1 : 0.6;
        disc(dx, rimY(dx) + 20 * k, (s === score ? 3.5 : 2.2) * k, MOODS[stepOf(s)]);
      }
      ctx.globalAlpha = 1;
      glow(x, y, 34 * k, light, 0.75);
      disc(x, y, 12 * k, '#FFFFFF');
      disc(x, y, 9.5 * k, color);
      label.style.transform = `translate(${Math.min(W - 52 * k, Math.max(52 * k, x))}px, ${y - H * 0.8}px)`;
      num.style.color = inkOf(color);
      night.style.setProperty('--today', color);
      night.style.setProperty('--today-core', mix('#FFFFFF', color, 0.65)); // pale core, like the app's stars
    };

    const pick = (next) => {
      next = Math.min(10, Math.max(1, next));
      if (next === score) return;
      const now = performance.now();
      from = lookAt(now); to = lookOf(next); began = now; score = next;
      range.value = next;
      range.setAttribute('aria-valuetext', `${next}, ${WORDS[stepOf(next)]}`);
      num.textContent = next; word.textContent = WORDS[stepOf(next)];
      if (still) draw(now);
    };

    // Only draws while it is on screen.
    let shown = false, frame = 0;
    const loop = (now) => { draw(now); frame = shown && !still ? requestAnimationFrame(loop) : 0; };
    const fit = () => {
      const ratio = Math.min(3, window.devicePixelRatio || 1);
      W = canvas.clientWidth; H = canvas.clientHeight; k = W / 390;
      canvas.width = W * ratio; canvas.height = H * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw(performance.now());
    };
    fit();
    window.addEventListener('resize', fit);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        shown = entries[entries.length - 1].isIntersecting;
        if (shown && !frame) frame = requestAnimationFrame(loop);
      }).observe(canvas);
    } else { shown = true; loop(performance.now()); }

    // Keyboard and screen readers move the slider; a finger or mouse moves the sun.
    range.addEventListener('input', () => { touched = true; pick(+range.value); });
    range.addEventListener('keydown', () => { touched = true; });
    const scoreAt = (e) => 1 + Math.round(9 * (e.clientX - canvas.getBoundingClientRect().left - 28 * k) / (W - 56 * k));
    let startX = null, sliding = false;
    touch.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault();
      touched = true; startX = e.clientX;
      sliding = e.pointerType === 'mouse'; // a finger may only be scrolling past
      touch.setPointerCapture(e.pointerId);
      if (sliding) pick(scoreAt(e));
    });
    touch.addEventListener('pointermove', (e) => {
      if (startX === null) return;
      if (Math.abs(e.clientX - startX) > 6) sliding = true;
      if (sliding) pick(scoreAt(e));
    });
    touch.addEventListener('pointerup', (e) => {
      if (startX === null) return;
      pick(scoreAt(e)); startX = null;
    });
    touch.addEventListener('pointercancel', () => { startX = null; });

    // Once today's star has landed, the sun slides along once to show it can be moved.
    horizon.demo = async () => {
      if (still) return;
      await sleep(500);
      for (const stop of [2, 10, 8]) {
        while (score !== stop) {
          if (touched) return;
          pick(score + Math.sign(stop - score));
          await sleep(150);
        }
        await sleep(350);
      }
    };
  }

  // The sky phone shows today's date: the same date, across the years.
  const dateEl = document.querySelector('.c-date');
  if (dateEl) {
    dateEl.textContent = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }).toUpperCase();
  }

  // Play each phone's sequence once, when it comes into view.
  const play = (el) => {
    el.classList.add('play');
    if (el.classList.contains('phone-home')) playHome();
    if (el.classList.contains('phone-sky')) {
      if (horizon) horizon.classList.add('on');
      if (still) return;
      const motion = el.querySelector('animateMotion');
      if (motion && motion.beginElement) setTimeout(() => motion.beginElement(), 1000);
      if (horizon) setTimeout(horizon.demo, 3300);
    }
  };
  const phones = document.querySelectorAll('.phone-home, .phone-sky');
  if ('IntersectionObserver' in window) {
    const po = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { play(e.target); po.unobserve(e.target); }
      });
    }, { threshold: 0.35 });
    phones.forEach((el) => {
      // Already on screen at load: start now rather than wait for the observer.
      const r = el.getBoundingClientRect();
      const seen = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
      if (seen > r.height * 0.35) play(el); else po.observe(el);
    });
  } else {
    phones.forEach(play);
  }

  // A night sky in the app's mood colours.
  const sky = document.querySelector('.sky');
  if (sky) {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 90; i++) {
      const s = document.createElement('i');
      const star = i < 36;
      const size = star ? 2 + Math.random() * 3 : 1 + Math.random() * 1.2;
      s.className = star ? '' : 'dust';
      s.style.cssText =
        `left:${Math.random() * 100}%;top:${Math.random() * 100}%;` +
        `width:${size}px;height:${size}px;` +
        `color:${star ? MOODS[Math.floor(Math.random() * MOODS.length)] : '#F5EFE4'};` +
        `animation-delay:${(Math.random() * 4).toFixed(2)}s;animation-duration:${(3 + Math.random() * 3).toFixed(2)}s`;
      frag.appendChild(s);
    }
    sky.appendChild(frag);
  }
})();
