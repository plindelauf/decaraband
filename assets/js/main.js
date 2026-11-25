/* De Caraband – site scripts */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- nav ---------- */
  const nav = $('.nav');
  const toggle = $('.nav-toggle');
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
  });
  $$('.nav-links a').forEach(a => a.addEventListener('click', () => nav.classList.remove('open')));
  const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 20);
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  $('#year').textContent = new Date().getFullYear();

  /* ---------- reveal on scroll ---------- */
  const revealEls = $$('.gig, .over-text, .over-photo, .tv, .deck, .jcard, .form, .boeken-text');
  revealEls.forEach(el => el.classList.add('reveal'));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: .12 });
    revealEls.forEach(el => io.observe(el));
  } else revealEls.forEach(el => el.classList.add('in'));

  /* =====================================================
     CASSETTE PLAYER
     ===================================================== */
  const TRACKS = [
    { title: 'Lonely Boy', orig: 'orig. The Black Keys', src: 'assets/audio/lonely-boy.mp3' },
    { title: 'Waiting On The World To Change', orig: 'orig. John Mayer', src: 'assets/audio/waiting-for-the-world-to-change.mp3' },
    { title: 'Lion In The Morning Sun', orig: 'orig. Will and The People', src: 'assets/audio/lion-in-the-morning-sun.mp3' },
  ];

  const audio = $('#audio');
  const list = $('#tracklist');
  const btnPlay = $('#btnPlay'), btnPause = $('#btnPause'), btnStop = $('#btnStop'),
        btnPrev = $('#btnPrev'), btnNext = $('#btnNext');
  const packL = $('#packL'), packR = $('#packR'), spinL = $('#spinL'), spinR = $('#spinR');
  const counterDigits = $$('#counter span');
  const led = $('#led'), vuL = $('#vuL'), vuR = $('#vuR');
  const progress = $('#progress'), fill = $('#progressFill');
  const timeNow = $('#timeNow'), timeTotal = $('#timeTotal');
  const tapeLabel = $('#tapeLabel');
  const volume = $('#volume');

  const R_MIN = 20, R_MAX = 42;          // tape pack radius (svg units)
  const TAPE_SPEED = 75;                  // visual tape speed: svg units / second
  let current = 0, angleL = 0, angleR = 0, last = 0, spoolBoost = 0, spoolDir = 1;
  let vuValL = 0, vuValR = 0;

  const fmt = s => {
    if (!isFinite(s)) s = 0;
    const m = Math.floor(s / 60), sec = Math.floor(s % 60);
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  // tracklist
  TRACKS.forEach((t, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<button type="button"><span><span class="t-title">${t.title}</span><span class="t-orig">${t.orig}</span></span><span class="t-dur" data-dur>–:––</span></button>`;
    li.querySelector('button').addEventListener('click', () => { load(i, true); });
    list.appendChild(li);
    // fetch durations
    const probe = new Audio(); probe.preload = 'metadata'; probe.src = t.src;
    probe.addEventListener('loadedmetadata', () => { li.querySelector('[data-dur]').textContent = fmt(probe.duration); });
  });

  function markActive() {
    $$('#tracklist li').forEach((li, i) => li.classList.toggle('active', i === current));
    tapeLabel.textContent = TRACKS[current].title;
  }

  function load(i, autoplay) {
    const forward = i >= current;
    current = (i + TRACKS.length) % TRACKS.length;
    audio.src = TRACKS[current].src;
    audio.load();
    markActive();
    spool(forward ? 1 : -1);
    if (autoplay) play();
  }

  function play() { audio.play().catch(() => {}); }
  function pause() { audio.pause(); }
  function stop() { audio.pause(); audio.currentTime = 0; spool(-1); updateTime(); }

  // a quick fast-wind animation of the reels (rew / ffwd feel)
  function spool(dir) { spoolDir = dir; spoolBoost = 0.7; }

  function setKeys() {
    const playing = !audio.paused;
    btnPlay.classList.toggle('down', playing);
    btnPause.classList.toggle('down', audio.paused && audio.currentTime > 0);
    led.classList.toggle('on', playing);
    btnPlay.setAttribute('aria-pressed', playing);
  }

  btnPlay.addEventListener('click', play);
  btnPause.addEventListener('click', () => audio.paused ? (audio.currentTime > 0 && play()) : pause());
  btnStop.addEventListener('click', stop);
  btnNext.addEventListener('click', () => load(current + 1, !audio.paused));
  btnPrev.addEventListener('click', () => {
    if (audio.currentTime > 3) { audio.currentTime = 0; spool(-1); }
    else load(current - 1, !audio.paused);
  });
  volume.addEventListener('input', () => { audio.volume = +volume.value; });
  audio.volume = +volume.value;

  ['play', 'pause', 'ended', 'loadedmetadata', 'emptied'].forEach(ev => audio.addEventListener(ev, setKeys));
  audio.addEventListener('ended', () => {
    if (current < TRACKS.length - 1) load(current + 1, true);
    else { load(0, false); }
  });
  audio.addEventListener('loadedmetadata', updateTime);
  audio.addEventListener('timeupdate', updateTime);

  function ratio() { return audio.duration ? Math.min(1, audio.currentTime / audio.duration) : 0; }

  function updateTime() {
    const p = ratio();
    fill.style.width = (p * 100) + '%';
    progress.setAttribute('aria-valuenow', Math.round(p * 100));
    timeNow.textContent = fmt(audio.currentTime);
    timeTotal.textContent = fmt(audio.duration);
    const c = String(Math.floor(audio.currentTime) % 1000).padStart(3, '0');
    counterDigits.forEach((d, i) => { d.textContent = c[i]; });
  }

  // seek
  function seekFromEvent(e) {
    if (!audio.duration) return;
    const r = progress.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
    const p = Math.max(0, Math.min(1, x / r.width));
    spool(p * audio.duration > audio.currentTime ? 1 : -1);
    audio.currentTime = p * audio.duration;
  }
  progress.addEventListener('click', seekFromEvent);
  progress.addEventListener('keydown', e => {
    if (!audio.duration) return;
    if (e.key === 'ArrowRight') { audio.currentTime = Math.min(audio.duration, audio.currentTime + 5); spool(1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { audio.currentTime = Math.max(0, audio.currentTime - 5); spool(-1); e.preventDefault(); }
  });

  // spacebar toggles when deck focused
  $('#deck').addEventListener('keydown', e => {
    if (e.key === ' ' && e.target === progress) { e.preventDefault(); audio.paused ? play() : pause(); }
  });

  // animation loop: reels turn only while the music actually plays
  function frame(t) {
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
    last = t;
    const p = ratio();
    // constant tape area: r² interpolates between min² and max²
    const rL = Math.sqrt(R_MIN ** 2 + (1 - p) * (R_MAX ** 2 - R_MIN ** 2));
    const rR = Math.sqrt(R_MIN ** 2 + p * (R_MAX ** 2 - R_MIN ** 2));
    packL.setAttribute('r', rL.toFixed(2));
    packR.setAttribute('r', rR.toFixed(2));

    const playing = !audio.paused && !audio.ended && audio.readyState > 2;
    let speed = playing ? TAPE_SPEED : 0;
    let dir = 1;
    if (spoolBoost > 0) { speed = TAPE_SPEED * 9; dir = spoolDir; spoolBoost -= dt; }
    // angular velocity = linear speed / radius  → small reel spins faster
    // during play both reels turn counter-clockwise (tape runs left → right along the bottom)
    angleL -= dir * (speed / rL) * dt * (180 / Math.PI);
    angleR -= dir * (speed / rR) * dt * (180 / Math.PI);
    spinL.setAttribute('transform', `rotate(${angleL.toFixed(2)})`);
    spinR.setAttribute('transform', `rotate(${angleR.toFixed(2)})`);

    // VU meters: lively bounce while playing, rest when stopped
    const target = () => playing ? 0.45 + Math.random() * 0.5 * (audio.volume + .2) : 0;
    vuValL += (target() - vuValL) * (playing ? 0.35 : 0.15);
    vuValR += (target() - vuValR) * (playing ? 0.35 : 0.15);
    vuL.style.transform = `rotate(${-48 + vuValL * 92}deg)`;
    vuR.style.transform = `rotate(${-48 + vuValR * 92}deg)`;

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // initial track
  audio.src = TRACKS[0].src;
  markActive();
  setKeys();

  /* ---------- our own video in the CARA-VISION tv ----------
     4:3 picture tube; the 2:1 video sits centred with black bars.
     Knobs: AAN = play/pause, VOL = sound on/off, ⛶ = fullscreen. */
  const tvScreen = $('#tvScreen'), video = $('#tvVideo'), vidCover = $('#vidCover');
  const tvPlay = $('#tvPlay'), tvMute = $('#tvMute'), tvFull = $('#tvFull');
  const tvProgress = $('#tvProgress'), tvFill = $('#tvProgressFill');

  const vidToggle = () => { video.paused || video.ended ? video.play().catch(() => {}) : video.pause(); };
  const vidState = () => {
    const playing = !video.paused && !video.ended;
    tvScreen.classList.toggle('playing', playing);
    tvPlay.classList.toggle('on', playing);
  };
  ['play', 'pause', 'ended'].forEach(ev => video.addEventListener(ev, vidState));
  video.addEventListener('play', () => pause());            // video starts → cassette stops
  audio.addEventListener('play', () => video.pause());      // cassette starts → video stops
  video.addEventListener('ended', () => { video.currentTime = 0; tvFill.style.width = '0'; });
  video.addEventListener('timeupdate', () => {
    tvFill.style.width = video.duration ? (video.currentTime / video.duration * 100) + '%' : '0';
  });

  vidCover.addEventListener('click', vidToggle);
  video.addEventListener('click', () => { if (!video.controls) vidToggle(); });
  tvPlay.addEventListener('click', vidToggle);
  tvMute.addEventListener('click', () => {
    video.muted = !video.muted;
    tvMute.classList.toggle('on', video.muted);
  });
  tvProgress.addEventListener('click', e => {
    if (!video.duration) return;
    const r = tvProgress.getBoundingClientRect();
    video.currentTime = ((e.clientX - r.left) / r.width) * video.duration;
  });

  // fullscreen: the whole screen (video + progress strip) where supported,
  // the native iPhone player where not
  const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;
  tvFull.addEventListener('click', () => {
    if (fsElement()) return (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    if (tvScreen.requestFullscreen) tvScreen.requestFullscreen().catch(() => {});
    else if (tvScreen.webkitRequestFullscreen) tvScreen.webkitRequestFullscreen();
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();   // iOS Safari
  });
  video.addEventListener('dblclick', () => tvFull.click());
  // in fullscreen show the browser's own video controls as well
  const onFs = () => { video.controls = !!fsElement(); };
  document.addEventListener('fullscreenchange', onFs);
  document.addEventListener('webkitfullscreenchange', onFs);

  /* =====================================================
     GALLERY + LIGHTBOX
     ===================================================== */
  const PHOTOS = [45, 34, 2, 5, 25, 46, 1, 17, 32, 41, 47, 26, 10, 20, 14, 21, 28, 3, 33, 11, 36, 22, 7, 24, 30, 15,
                  37, 6, 44, 19, 9, 12, 23, 16, 13, 18, 27, 29, 31, 35, 38, 39, 40, 8, 4];
  const INITIAL = 16;
  const gallery = $('#gallery');
  const moreBtn = $('#moreBtn');
  PHOTOS.forEach((n, i) => {
    const id = String(n).padStart(2, '0');
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', `Bekijk foto ${i + 1} groot`);
    if (i >= INITIAL) b.classList.add('hidden');
    b.innerHTML = `<img src="assets/img/thumbs/foto-${id}.jpg" alt="De Caraband live, foto ${i + 1}" loading="lazy">`;
    b.addEventListener('click', () => openLb(i));
    gallery.appendChild(b);
  });
  moreBtn.addEventListener('click', () => {
    $$('.gallery .hidden').forEach(b => b.classList.remove('hidden'));
    moreBtn.style.display = 'none';
  });

  const lb = $('#lightbox'), lbImg = $('#lbImg'), lbCap = $('#lbCap');
  let lbIndex = 0, lastFocus = null;
  function showLb(i) {
    lbIndex = (i + PHOTOS.length) % PHOTOS.length;
    const id = String(PHOTOS[lbIndex]).padStart(2, '0');
    lbImg.src = `assets/img/gallery/foto-${id}.jpg`;
    lbImg.alt = `De Caraband live, foto ${lbIndex + 1}`;
    lbCap.textContent = `${lbIndex + 1} / ${PHOTOS.length}`;
  }
  function openLb(i) {
    lastFocus = document.activeElement;
    showLb(i);
    lb.classList.add('open'); lb.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    $('#lbClose').focus();
  }
  function closeLb() {
    lb.classList.remove('open'); lb.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    lastFocus && lastFocus.focus();
  }
  $('#lbClose').addEventListener('click', closeLb);
  $('#lbPrev').addEventListener('click', () => showLb(lbIndex - 1));
  $('#lbNext').addEventListener('click', () => showLb(lbIndex + 1));
  lb.addEventListener('click', e => { if (e.target === lb) closeLb(); });
  document.addEventListener('keydown', e => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') closeLb();
    if (e.key === 'ArrowLeft') showLb(lbIndex - 1);
    if (e.key === 'ArrowRight') showLb(lbIndex + 1);
  });
  // swipe
  let tx = null;
  lb.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => {
    if (tx === null) return;
    const dx = e.changedTouches[0].clientX - tx;
    if (Math.abs(dx) > 50) showLb(lbIndex + (dx < 0 ? 1 : -1));
    tx = null;
  });

  /* =====================================================
     CONTACT FORM  → FormSubmit (mailt naar decaraband@gmail.com)
     ===================================================== */
  const form = $('#contactForm');
  const status = $('#formStatus');
  const submitBtn = $('#submitBtn');
  const ENDPOINT = 'https://formsubmit.co/ajax/decaraband@gmail.com';

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (form._honey.value) return; // bot
    status.className = 'form-status';
    status.textContent = 'Bezig met versturen…';
    submitBtn.disabled = true;
    const data = Object.fromEntries(new FormData(form).entries());
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(data),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === 'false' || json.success === false) throw new Error(json.message || 'fout');
      status.classList.add('ok');
      status.textContent = 'Top, je aanvraag is verstuurd! We nemen snel contact met je op. 🌞';
      form.reset();
    } catch (err) {
      status.classList.add('err');
      status.innerHTML = 'Oeps, versturen lukte niet. Mail ons gerust direct via <a href="mailto:decaraband@gmail.com">decaraband@gmail.com</a>.';
    } finally {
      submitBtn.disabled = false;
    }
  });
})();
