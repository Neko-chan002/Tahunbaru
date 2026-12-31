/* =========================================================
   Helpers
   ========================================================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isMobile = matchMedia('(max-width: 640px)').matches || matchMedia('(pointer: coarse)').matches;
const isTouch = matchMedia('(hover: none)').matches || 'ontouchstart' in window;
const vibrate = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch { /* */ } };

function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), ms);
}

/* =========================================================
   State
   ========================================================= */
let CONFIG = null;
let MEM = { kenangan: [], musik: null };
const S = {
  opened: false,
  newYear: false,
  scroll: 0,
  px: 0,
  py: 0,
  nextFw: 0,
  nextMeteor: 3,
  heroVisible: true,
};

/* =========================================================
   2D Aesthetic Night Sky Canvas (stars, aurora, sakura,
   fireworks, lanterns, confetti)
   ========================================================= */
const canvas = $('#scene');
const ctx = canvas.getContext('2d');
let W = innerWidth, H = innerHeight, DPR = 1;

function resize() {
  W = innerWidth;
  H = innerHeight;
  DPR = Math.min(devicePixelRatio || 1, isMobile ? 1.5 : 2);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
resize();
addEventListener('resize', resize);

// Glowing woodland fireflies
const fireflyCount = isMobile ? 26 : 46;
const fireflies = Array.from({ length: fireflyCount }, () => ({
  x: rand(0, W),
  y: rand(0, H),
  vx: rand(-14, 14),
  vy: rand(-12, 8),
  r: rand(1.4, 3.2),
  phase: rand(0, Math.PI * 2),
  speed: rand(1.2, 2.8),
  tint: pick(['255,232,148', '196,245,190', '255,205,222', '255,246,205']),
}));

// Fireworks
const fireworks = [];
const fwColors = ['#ff7eb6', '#ffd27a', '#9be7ff', '#c3a6ff', '#ff9ec6', '#fff2b2', '#8ef0b2'];
function launchFirework(opt = {}) {
  const x = opt.x != null ? opt.x : rand(W * 0.14, W * 0.86);
  const peakY = opt.y != null ? opt.y : rand(H * 0.14, H * 0.42);
  fireworks.push({
    stage: 'rise',
    x,
    y: H + 20,
    peakY,
    vy: -rand(460, 620),
    color: pick(fwColors),
    color2: pick(fwColors),
    heart: opt.heart ?? Math.random() < 0.26,
    trail: [],
  });
}
function explodeFirework(fw) {
  const N = isMobile ? 48 : 80;
  const parts = [];
  const scale = Math.min(W, H) * (isMobile ? 0.22 : 0.2);
  for (let i = 0; i < N; i++) {
    let vx, vy;
    if (fw.heart) {
      const t = (i / N) * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      const sp = scale * rand(0.055, 0.065);
      vx = hx * sp;
      vy = hy * sp;
    } else {
      const a = rand(0, Math.PI * 2);
      const sp = rand(scale * 0.35, scale * 1.15);
      vx = Math.cos(a) * sp;
      vy = Math.sin(a) * sp;
    }
    parts.push({ x: fw.x, y: fw.y, vx, vy, r: rand(1.6, 3.2), color: i % 3 === 0 ? fw.color2 : fw.color });
  }
  fw.stage = 'burst';
  fw.parts = parts;
  fw.life = 0;
  fw.max = rand(1.5, 2.2);
}
function fireworkShow(count = 10, spread = 3500) {
  for (let i = 0; i < count; i++) {
    setTimeout(() => launchFirework({ heart: i % 4 === 0 }), (i / count) * spread + rand(0, 260));
  }
}

// Lanterns
const lanterns = [];
function releaseLanterns(n = 8) {
  for (let i = 0; i < n; i++) {
    setTimeout(() => {
      lanterns.push({
        x: rand(W * 0.12, W * 0.88),
        y: H + rand(20, 70),
        vy: -rand(45, 80),
        size: rand(16, 26),
        phase: rand(0, Math.PI * 2),
        life: 0,
      });
    }, i * 320);
  }
}

// Confetti & hearts burst
const confetti = [];
const confColors = ['#ff7eb6', '#ffd27a', '#9be7ff', '#c3a6ff', '#ffffff', '#8ef0b2'];
function burstConfetti(cx = W / 2, cy = H / 2, n = isMobile ? 65 : 110) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2);
    const sp = rand(120, 420);
    confetti.push({
      x: cx,
      y: cy,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - rand(120, 260),
      w: rand(5, 9),
      h: rand(8, 14),
      rot: rand(0, Math.PI * 2),
      spin: rand(-6, 6),
      color: pick(confColors),
      heart: Math.random() < 0.28,
      life: 0,
      max: rand(2.2, 3.6),
    });
  }
}

function drawHeart(x, y, s, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0.35);
  ctx.bezierCurveTo(-0.5, -0.2, -1, 0.25, 0, 1);
  ctx.bezierCurveTo(1, 0.25, 0.5, -0.2, 0, 0.35);
  ctx.fill();
  ctx.restore();
}

// Parallax (mouse + phone gyro)
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  S.px = (e.clientX / W - 0.5) * 2;
  S.py = (e.clientY / H - 0.5) * 2;
});
function onOrient(e) {
  if (e.gamma == null) return;
  S.px = Math.max(-1, Math.min(1, e.gamma / 30));
  S.py = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
}
function enableGyro() {
  if (!isTouch || !window.DeviceOrientationEvent) return;
  const D = window.DeviceOrientationEvent;
  if (typeof D.requestPermission === 'function') {
    D.requestPermission().then((r) => r === 'granted' && addEventListener('deviceorientation', onOrient)).catch(() => {});
  } else addEventListener('deviceorientation', onOrient);
}

// Main 2D overlay loop (transparent over Enchanted Woodland video)
let lastTs = performance.now();
let elapsed = 0;
function animate(ts) {
  requestAnimationFrame(animate);
  const dt = Math.min((ts - lastTs) / 1000, 0.05);
  lastTs = ts;
  elapsed += dt;

  ctx.clearRect(0, 0, W, H);

  // 1. Woodland fireflies
  for (const f of fireflies) {
    f.x += (f.vx + Math.sin(elapsed * 0.9 + f.phase) * 12) * dt;
    f.y += (f.vy + Math.cos(elapsed * 0.7 + f.phase) * 10) * dt;
    if (f.x < -20) f.x = W + 20;
    if (f.x > W + 20) f.x = -20;
    if (f.y < -20) f.y = H + 20;
    if (f.y > H + 20) f.y = -20;
    const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(elapsed * f.speed + f.phase));
    const gx = f.x - S.px * 12, gy = f.y - S.py * 10;
    const gr = ctx.createRadialGradient(gx, gy, 0.5, gx, gy, f.r * 5.2);
    gr.addColorStop(0, `rgba(${f.tint},${(pulse * 0.9).toFixed(2)})`);
    gr.addColorStop(0.4, `rgba(${f.tint},${(pulse * 0.3).toFixed(2)})`);
    gr.addColorStop(1, `rgba(${f.tint},0)`);
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(gx, gy, f.r * 5.2, 0, Math.PI * 2); ctx.fill();
  }

  // 8. Floating sky lanterns
  for (let i = lanterns.length - 1; i >= 0; i--) {
    const l = lanterns[i];
    l.life += dt;
    l.y += l.vy * dt;
    const lx = l.x + Math.sin(l.life * 1.2 + l.phase) * 18;
    const glow = ctx.createRadialGradient(lx, l.y, 2, lx, l.y, l.size * 2.6);
    glow.addColorStop(0, 'rgba(255, 215, 130, 0.7)');
    glow.addColorStop(0.5, 'rgba(255, 150, 70, 0.22)');
    glow.addColorStop(1, 'rgba(255, 150, 70, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lx, l.y, l.size * 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(lx, l.y);
    ctx.rotate(Math.sin(l.life * 1.4 + l.phase) * 0.08);
    ctx.fillStyle = '#ffae52';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-l.size * 0.45, -l.size * 0.6, l.size * 0.9, l.size * 1.15, 6) : ctx.rect(-l.size * 0.45, -l.size * 0.6, l.size * 0.9, l.size * 1.15);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(0, l.size * 0.28, l.size * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (l.y < -80) lanterns.splice(i, 1);
  }

  // 9. Fireworks
  for (let i = fireworks.length - 1; i >= 0; i--) {
    const fw = fireworks[i];
    if (fw.stage === 'rise') {
      fw.trail.push({ x: fw.x, y: fw.y });
      if (fw.trail.length > 8) fw.trail.shift();
      fw.y += fw.vy * dt;
      ctx.strokeStyle = fw.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      fw.trail.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      if (fw.y <= fw.peakY) explodeFirework(fw);
    } else {
      fw.life += dt;
      const k = fw.life / fw.max;
      const alpha = Math.max(0, 1 - k * k);
      const drag = Math.pow(0.97, dt * 60);
      for (const pt of fw.parts) {
        pt.vx *= drag;
        pt.vy = pt.vy * drag + 85 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * (1 - k * 0.4), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (k >= 1) fireworks.splice(i, 1);
    }
  }
  if (S.opened && S.heroVisible && elapsed > S.nextFw) {
    launchFirework();
    S.nextFw = elapsed + (S.newYear ? rand(0.6, 1.5) : rand(3.2, 6));
  }

  // 10. Confetti & hearts
  for (let i = confetti.length - 1; i >= 0; i--) {
    const c = confetti[i];
    c.life += dt;
    c.vy += 320 * dt;
    c.vx *= Math.pow(0.985, dt * 60);
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.spin * dt;
    const alpha = Math.max(0, 1 - Math.max(0, (c.life / c.max - 0.65) / 0.35));
    if (c.heart) {
      drawHeart(c.x, c.y, c.w * 1.1, c.color, alpha);
    } else {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }
    if (c.life >= c.max) confetti.splice(i, 1);
  }
}

addEventListener('scroll', () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  S.scroll = max > 0 ? scrollY / max : 0;
}, { passive: true });

/* =========================================================
   Gift opening sequence
   ========================================================= */
function openGift() {
  if (S.opened) return;
  S.opened = true;
  vibrate([30, 40, 60]);
  enableGyro();

  const music = $('#bgm');
  if (MEM.musik) {
    music.volume = 0.6;
    music.play().then(() => $('#btnMusic').classList.add('playing')).catch(() => {});
  }

  const bgv = $('#bgVideo');
  if (bgv) bgv.play().catch(() => {});
  const giftEl = $('.intro-gift');
  if (giftEl) giftEl.classList.add('opening');
  burstConfetti(W / 2, H * 0.48);
  setTimeout(() => {
    $('#intro').classList.add('gone');
    document.body.classList.remove('locked');
    document.body.classList.add('opened');
    fireworkShow(6, 2200);
    S.nextFw = elapsed + 4;
  }, 450);
}

/* =========================================================
   Content (from config.json & data/memories.json)
   ========================================================= */
async function getJSON(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(url);
  return r.json();
}

function fillContent() {
  $$('[data-bind]').forEach((el) => {
    const v = CONFIG[el.dataset.bind];
    if (v != null) el.textContent = v;
  });
  document.title = `Selamat Tahun Baru ${CONFIG.tahunBaru}, ${CONFIG.namaKamu} 💖`;

  const toParas = (val) => {
    const raw = typeof val === 'string' ? val : (val || []).map((x) => (typeof x === 'string' ? x : x.isi)).join('\n\n');
    return raw.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  };

  // Bab 1: Terima Kasih (editorial botanical card dengan pull-quote penutup)
  const tk = toParas(CONFIG.terimaKasih);
  $('#thanksNote').innerHTML = `
    <div class="story-badge">✦ UNTUKMU ✦</div>
    <div class="story-body">${tk.slice(0, -1).map((p, i) => `<p class="${i === 0 ? 'lead' : ''}">${esc(p)}</p>`).join('')}</div>
    ${tk.length > 1 ? `<blockquote class="story-quote">${esc(tk[tk.length - 1])}</blockquote>` : ''}`;

  // Bab 3: Kesalahan & Maafku (velvet midnight confession dengan pembatas bintang & penutup lembut)
  const ap = toParas(CONFIG.kekesalan);
  $('#apologyNote').innerHTML = `
    <div class="story-badge">✦ PENGAKUAN &amp; MAAF ✦</div>
    <div class="story-body">${ap.slice(0, -1).map((p, i) => `<p class="${i === 0 ? 'lead' : ''}">${esc(p)}</p>${i === 3 || i === 7 ? '<div class="story-sep">· · ✦ · ·</div>' : ''}`).join('')}</div>
    ${ap.length > 1 ? `<div class="story-sign">${esc(ap[ap.length - 1])}</div>` : ''}`;

  // Bab 4: Harapan 2027 (timeline lampion bernomor)
  $('#wishList').innerHTML = (CONFIG.harapan || []).map((w, i) => `
    <li class="reveal" style="--d:${i * 75}ms">
      <div class="wish-node"><span class="lan">🏮</span><span class="wish-num">${String(i + 1).padStart(2, '0')}</span></div>
      <div class="wish-card"><p>${esc(w)}</p></div>
    </li>`).join('');

  buildGallery();
  buildNav();

  if (isTouch) {
    $$('#envHint').forEach((el) => (el.textContent = el.textContent.replace(/klik/g, 'ketuk')));
  }
}

/* ---------- Gallery + Lightbox ---------- */
function buildGallery() {
  const items = MEM.kenangan || [];
  const gal = $('#gallery');
  if (!items.length) {
    const ph = [['📸', 'Foto pertama kita'], ['🎬', 'Video lucu kamu'], ['🌅', 'Jalan-jalan sore'], ['🍰', 'Ulang tahun kamu'], ['🎡', 'Kencan seru'], ['🌙', 'Malam tahun baru']];
    gal.innerHTML = ph.map(([e, t], i) => `
      <figure class="polaroid reveal" style="--r:${rand(-4, 4).toFixed(1)}deg;--d:${(i % 3) * 100}ms">
        <div class="media-wrap ph">${e}</div>
        <figcaption>${t}<span>segera diisi 💕</span></figcaption>
      </figure>`).join('');
    gal.insertAdjacentHTML('afterend', `<p class="gallery-note reveal">Taruh foto &amp; video kalian di folder <code>kenangan/</code> (contoh nama: <code>2026-02-14_Valentine pertama.jpg</code>), lalu refresh halaman ini ✨</p>`);
    return;
  }
  const f = MEM.jumlahFoto || 0, v = MEM.jumlahVideo || 0;
  const label = f && v ? `${f} foto & ${v} video` : v ? `${v} video kenangan` : `${f} foto kenangan`;
  $('#memoryCount').textContent = `${label} yang pengin aku abadikan selamanya`;
  gal.classList.toggle('few', items.length < 3);
  gal.innerHTML = items.map((m, i) => {
    const media = m.tipe === 'video'
      ? `<div class="media-wrap"><video src="${m.src}#t=0.1" muted playsinline loop preload="metadata"></video><span class="play">▶</span></div>`
      : `<div class="media-wrap"><img src="${m.src}" loading="lazy" alt="${esc(m.judul)}"></div>`;
    return `<figure class="polaroid reveal" data-i="${i}" style="--r:${rand(-4, 4).toFixed(1)}deg;--d:${(i % 3) * 100}ms">
      ${media}
      <figcaption>${esc(m.judul || 'Kenangan kita')}${m.tanggal ? `<span>${esc(m.tanggal)}</span>` : ''}</figcaption>
    </figure>`;
  }).join('');
  $$('.polaroid', gal).forEach((fig) => {
    fig.addEventListener('click', () => openLightbox(+fig.dataset.i));
    const v = $('video', fig);
    if (v && !isTouch) {
      fig.addEventListener('mouseenter', () => v.play().catch(() => {}));
      fig.addEventListener('mouseleave', () => v.pause());
    }
  });
}

let lbIndex = 0;
function openLightbox(i) {
  const items = MEM.kenangan;
  lbIndex = (i + items.length) % items.length;
  const m = items[lbIndex];
  const lb = $('#lightbox');
  const stage = $('.lb-stage', lb);
  stage.innerHTML = m.tipe === 'video'
    ? `<video src="${m.src}" controls autoplay playsinline></video>`
    : `<img src="${m.src}" alt="${esc(m.judul)}">`;
  $('.lb-caption', lb).innerHTML = `
    ${m.tanggal ? `<div class="tgl">${esc(m.tanggal)}</div>` : ''}
    <h3>${esc(m.judul || 'Kenangan kita')}</h3>
    ${m.cerita ? `<p>${esc(m.cerita)}</p>` : ''}`;
  lb.classList.remove('hidden');
  $('#bgm').volume = m.tipe === 'video' ? 0.12 : 0.6;
}
function closeLightbox() {
  const lb = $('#lightbox');
  lb.classList.add('hidden');
  $('.lb-stage', lb).innerHTML = '';
  $('#bgm').volume = 0.6;
}
$('.lb-close').addEventListener('click', closeLightbox);
$('.lb-prev').addEventListener('click', () => openLightbox(lbIndex - 1));
$('.lb-next').addEventListener('click', () => openLightbox(lbIndex + 1));
$('#lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox' || e.target.classList.contains('lb-stage')) closeLightbox(); });
{
  let sx = 0, sy = 0;
  const lb = $('#lightbox');
  lb.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  lb.addEventListener('touchend', (e) => {
    if (e.target.tagName === 'VIDEO' && Math.abs(e.changedTouches[0].clientX - sx) < 80) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) openLightbox(lbIndex + (dx < 0 ? 1 : -1));
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) closeLightbox();
  });
}
addEventListener('keydown', (e) => {
  if ($('#lightbox').classList.contains('hidden')) return;
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'ArrowLeft') openLightbox(lbIndex - 1);
  if (e.key === 'ArrowRight') openLightbox(lbIndex + 1);
});

/* ---------- Nav dots & reveal ---------- */
function buildNav() {
  const nav = $('#dots');
  const panels = $$('.panel');
  nav.innerHTML = panels.map((p) => `<a href="#${p.id}" data-id="${p.id}"><span>${p.dataset.label}</span></a>`).join('');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        $$('a', nav).forEach((a) => a.classList.toggle('active', a.dataset.id === en.target.id));
        S.heroVisible = en.target.id === 'hero' || en.target.id === 'penutup';
      }
    });
  }, { threshold: 0.45 });
  panels.forEach((p) => io.observe(p));
}
function observeReveal() {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('show'); io.unobserve(en.target); }
    });
  }, { threshold: 0.12 });
  $$('.reveal').forEach((el) => io.observe(el));
}

/* ---------- Countdown ---------- */
function startCountdown() {
  const target = new Date(CONFIG.tahunBaru, 0, 1, 0, 0, 0).getTime();
  const pad = (n) => String(n).padStart(2, '0');
  const big = $('#bigCount');
  let lastBig = null;
  const setNewYear = () => {
    S.newYear = true;
    $('#countdown').classList.add('hidden');
    const lbl = $('#cd-label');
    lbl.classList.add('party');
    lbl.textContent = `🎉 Selamat Tahun Baru ${CONFIG.tahunBaru}! Tahun ini juga bareng kamu ya 💖`;
  };
  if (Date.now() >= target) { setNewYear(); return; }

  const tick = () => {
    const diff = target - Date.now();
    if (diff <= 0) {
      clearInterval(iv);
      setNewYear();
      big.className = 'big-count party';
      big.innerHTML = `🎉<br>${CONFIG.tahunBaru}<br>💖`;
      fireworkShow(24, 6500);
      releaseLanterns(8);
      setTimeout(() => big.classList.add('hidden'), 6500);
      return;
    }
    const d = Math.floor(diff / 864e5), h = Math.floor(diff / 36e5) % 24, m = Math.floor(diff / 6e4) % 60, s = Math.floor(diff / 1e3) % 60;
    $('#cd-d').textContent = d;
    $('#cd-days-box').classList.toggle('hidden', d === 0);
    $('#cd-h').textContent = pad(h);
    $('#cd-m').textContent = pad(m);
    $('#cd-s').textContent = pad(s);
    const sec = Math.ceil(diff / 1000);
    if (S.opened && sec <= 10 && sec !== lastBig) {
      lastBig = sec;
      big.className = 'big-count';
      void big.offsetWidth;
      big.classList.add('tick');
      big.textContent = sec;
      launchFirework({ y: H * 0.25 });
    }
  };
  const iv = setInterval(tick, 200);
  tick();
}

/* ---------- Letter ---------- */
let letterOpened = false;
function openLetter() {
  if (letterOpened) return;
  letterOpened = true;
  const env = $('#envelope');
  env.classList.add('open');
  $('#envHint').textContent = `dibaca pelan-pelan ya… (${isTouch ? 'ketuk' : 'klik'} suratnya buat langsung lihat semua)`;
  setTimeout(() => {
    env.classList.add('hidden');
    $('#letter').classList.remove('hidden');
    typeLetter();
  }, 1200);
}
function typeLetter() {
  const box = $('#letterText');
  const paras = String(CONFIG.surat || '').split(/\n\s*\n/);
  let pi = 0, ci = 0, p = null, skip = false;
  $('#letter').addEventListener('click', () => (skip = true));
  const done = () => {
    const last = (paras[paras.length - 1] || '').trim();
    if (!last.startsWith('Aku')) $('.letter-sign').classList.remove('hidden');
    launchFirework({ heart: true, x: W * 0.5, y: H * 0.22 });
    setTimeout(() => launchFirework({ heart: true, x: W * 0.25, y: H * 0.28 }), 450);
    setTimeout(() => launchFirework({ heart: true, x: W * 0.75, y: H * 0.28 }), 850);
  };
  const step = () => {
    if (skip) {
      box.innerHTML = paras.map((x) => `<p>${esc(x)}</p>`).join('');
      return done();
    }
    if (pi >= paras.length) return done();
    const txt = paras[pi];
    if (!p) { p = document.createElement('p'); p.className = 'typing'; box.append(p); }
    ci++;
    p.textContent = txt.slice(0, ci);
    if (ci >= txt.length) {
      p.classList.remove('typing');
      p = null; pi++; ci = 0;
      setTimeout(step, 260);
      return;
    }
    setTimeout(step, /[.,!?…:]/.test(txt[ci - 1]) ? 85 : 16);
  };
  step();
}

/* ---------- Buttons ---------- */
$('#btnOpen').addEventListener('click', openGift);
const giftEl = $('.intro-gift');
if (giftEl) giftEl.addEventListener('click', openGift);
$('#btnFireworks').addEventListener('click', () => {
  fireworkShow(16, 4500);
  toast('Selamat tahun baru, Sayang! 🎆💖');
});
$('#btnLantern').addEventListener('click', () => {
  const lis = $$('#wishList li');
  releaseLanterns(Math.max(6, lis.length));
  lis.forEach((li, i) => setTimeout(() => li.classList.add('flown'), i * 320));
  setTimeout(() => toast('Harapan kita udah terbang ke langit ✨🏮'), 600);
  window.scrollTo({ top: $('#harapan').offsetTop - 40, behavior: 'smooth' });
});
$('#envelope').addEventListener('click', openLetter);
$('#envelope').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') openLetter(); });
$('#btnMusic').addEventListener('click', () => {
  const a = $('#bgm'), b = $('#btnMusic');
  if (a.paused) { a.play().then(() => b.classList.add('playing')).catch(() => {}); }
  else { a.pause(); b.classList.remove('playing'); }
});

/* =========================================================
   Boot
   ========================================================= */
async function boot() {
  requestAnimationFrame(animate);
  try {
    CONFIG = await getJSON('config.json');
  } catch {
    $('#loaderText').innerHTML = 'Website ini harus dijalankan lewat Python ya 💡<br><br>Buka terminal di folder ini lalu ketik:<br><code>python server.py</code>';
    return;
  }
  try { MEM = await getJSON('data/memories.json'); } catch { /* belum ada kenangan */ }

  fillContent();
  observeReveal();
  startCountdown();
  if (MEM.musik) {
    $('#bgm').src = MEM.musik;
    $('#btnMusic').classList.remove('hidden');
  }
  setTimeout(() => $('#loader').classList.add('done'), 2200);
  if (new URLSearchParams(location.search).has('buka')) setTimeout(openGift, 2400);
}
boot();
