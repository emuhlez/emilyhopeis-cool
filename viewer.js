// Project viewer: a full-screen sequence of photos and videos with a short
// description. Tiles link to #<project-id>, so a viewer state is shareable.
(function () {
  // The planning clips were recorded without a pointer. These are the clicks
  // in each clip, as percentages of the 1600×900 frame, timed to the cuts.
  var CHAT_CURSOR = [
    { t: 0.00, x: 47.0, y: 49.3 },
    { t: 0.30, x: 41.5, y: 60.9 },
    { t: 0.45, x: 41.5, y: 60.9, click: true },
    { t: 0.62, x: 41.5, y: 60.9 },
    { t: 2.80, x: 60.0, y: 61.1 },
    { t: 3.28, x: 60.0, y: 61.1, click: true },
    { t: 3.46, x: 60.0, y: 61.1 },
    { t: 6.30, x: 43.8, y: 42.9 },
    { t: 7.12, x: 43.8, y: 42.9, click: true },
    { t: 7.30, x: 43.8, y: 42.9 },
    { t: 8.10, x: 43.8, y: 32.1 },
    { t: 8.68, x: 43.8, y: 32.1, click: true },
    { t: 8.86, x: 43.8, y: 32.1 },
    { t: 9.70, x: 43.8, y: 32.1 },
    { t: 10.28, x: 43.8, y: 32.1, click: true },
    { t: 10.46, x: 43.8, y: 32.1 },
    { t: 10.85, x: 53.3, y: 71.2 },
    { t: 11.08, x: 53.3, y: 71.2, click: true },
    { t: 11.26, x: 53.3, y: 71.2 },
    { t: 12.15, x: 43.8, y: 27.0 },
    { t: 12.62, x: 43.8, y: 27.0, click: true },
    { t: 12.80, x: 43.8, y: 27.0 },
    { t: 12.98, x: 43.8, y: 37.6 },
    { t: 13.15, x: 43.8, y: 37.6, click: true },
    { t: 13.33, x: 43.8, y: 37.6 },
    { t: 13.80, x: 53.3, y: 76.7 },
    { t: 14.06, x: 53.3, y: 76.7, click: true },
    { t: 14.24, x: 53.3, y: 76.7 },
    { t: 15.60, x: 51.1, y: 68.8 },
    { t: 16.34, x: 51.1, y: 68.8, click: true },
    { t: 16.52, x: 51.1, y: 68.8 },
    { t: 17.30, x: 56.0, y: 70.1 },
    { t: 18.40, x: 56.0, y: 70.1 }
  ].map(function (p) {
    // the clip is zoomed 1.25× around its center after these were measured
    return { t: p.t, x: 50 + (p.x - 50) * 1.25, y: 50 + (p.y - 50) * 1.25, click: p.click };
  });

  var QA_CURSOR = [
    { t: 0.25, x: 61.5, y: 70.0 },
    { t: 1.20, x: 43.1, y: 44.6 },
    { t: 2.05, x: 43.1, y: 44.6, click: true },
    { t: 2.24, x: 43.1, y: 44.6 },
    { t: 3.05, x: 43.8, y: 31.1 },
    { t: 3.55, x: 43.8, y: 31.1, click: true },
    { t: 3.74, x: 43.8, y: 31.1 },
    { t: 4.55, x: 42.5, y: 30.8 },
    { t: 5.12, x: 42.5, y: 30.8, click: true },
    { t: 5.30, x: 42.5, y: 30.8 },
    { t: 6.15, x: 54.1, y: 80.7 },
    { t: 6.64, x: 54.1, y: 80.7, click: true },
    { t: 6.82, x: 54.1, y: 80.7 },
    { t: 7.60, x: 41.9, y: 24.0 },
    { t: 8.25, x: 41.9, y: 24.0, click: true },
    { t: 8.42, x: 41.9, y: 24.0 },
    { t: 8.72, x: 41.9, y: 37.8, click: true },
    { t: 8.90, x: 41.9, y: 37.8 },
    { t: 9.70, x: 54.1, y: 87.6 },
    { t: 10.44, x: 54.1, y: 87.6, click: true },
    { t: 10.62, x: 54.1, y: 87.6 },
    { t: 11.45, x: 51.3, y: 73.8 },
    { t: 12.90, x: 51.3, y: 73.8 }
  ];

  function easeInOut(u) {
    return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  }

  var CURSOR_TRACKS = {
    'planning-mode-chat': CHAT_CURSOR,
    'planning-mode-qa': QA_CURSOR
  };

  function trackFor(src) {
    for (var name in CURSOR_TRACKS) {
      if ((src || '').indexOf(name) !== -1) return CURSOR_TRACKS[name];
    }
    return null;
  }

  function sampleCursor(track, time) {
    var a = track[0];
    for (var i = 1; i < track.length; i++) {
      var b = track[i];
      if (time <= b.t || i === track.length - 1) {
        var u = Math.max(0, Math.min(1, (time - a.t) / ((b.t - a.t) || 1)));
        var e = easeInOut(u);
        return {
          x: a.x + (b.x - a.x) * e,
          y: a.y + (b.y - a.y) * e,
          down: !!(a.click && time < a.t + 0.16)
        };
      }
      a = b;
    }
    return { x: a.x, y: a.y, down: false };
  }

  var CURSOR_SVG =
    '<svg viewBox="0 0 18 22" aria-hidden="true">' +
      '<path d="M2.1 1.1 L2.1 16.6 L5.6 13.3 L8.5 19.6 L10.8 18.5 L7.8 12.2 L13 12.2 Z" fill="#fff" stroke="#1a1a1a" stroke-width="1.2" stroke-linejoin="round"/>' +
    '</svg>';

  // Follows video.currentTime so the pointer stays on the clicks, including loops.
  function attachDemoCursor(host, video) {
    if (!host || !video || host.querySelector('.demo-cursor')) return;
    var el = document.createElement('span');
    el.className = 'demo-cursor';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = CURSOR_SVG;
    host.appendChild(el);

    var raf = 0;
    function track() {
      return trackFor(video.currentSrc || video.getAttribute('src'));
    }
    function matches() { return !!track(); }
    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      el.classList.remove('is-on', 'is-down');
    }
    function tick() {
      raf = requestAnimationFrame(tick);
      var tr = track();
      if (!video.isConnected || !tr || video.paused) { stop(); return; }
      var s = sampleCursor(tr, video.currentTime || 0);
      el.style.left = s.x + '%';
      el.style.top = s.y + '%';
      el.classList.toggle('is-down', s.down);
      el.classList.add('is-on');
    }
    function start() { if (matches() && !raf) tick(); }
    video.addEventListener('play', start);
    video.addEventListener('playing', start);
    video.addEventListener('pause', stop);
    if (!video.paused && matches()) tick();
  }
  var PROJECTS = {
    'planning-mode': {
      title: 'Planning Mode',
      client: 'Roblox Studio · 2026',
      description: "Giving Studio's AI Assistant a place to plan with the creator before it acts. Creators review and direct intent before anything gets built.",
      media: [
        { type: 'video', src: 'images/work/planning-mode-chat.mp4', dark: 'images/work/planning-mode-chat-dark.mp4', poster: 'images/work/planning-mode-chat.jpg', posterDark: 'images/work/planning-mode-chat-dark.jpg', alt: 'The Assistant asking clarifying questions about an obby before planning it' },
        { type: 'video', src: 'images/work/planning-mode-flow.mp4', dark: 'images/work/planning-mode-flow-dark.mp4', poster: 'images/work/planning-mode-built.jpg', posterDark: 'images/work/planning-mode-built-dark.jpg', alt: 'Roblox Studio going from a /plan prompt through questions and a task list to a built obby' },
        { type: 'video', src: 'images/work/planning-mode-card.mp4', dark: 'images/work/planning-mode-card-dark.mp4', poster: 'images/work/planning-mode.jpg', posterDark: 'images/work/planning-mode-dark.jpg' }
      ]
    },
    'skills': {
      title: 'Skills',
      client: 'Roblox Studio · 2025–26',
      description: 'A system for teaching the Assistant new abilities: the architecture, the settings, and the conventions that keep it legible to creators.',
      media: [
        { type: 'video', src: 'images/work/skills-card.mp4', dark: 'images/work/skills-card-dark.mp4', poster: 'images/work/skills.jpg', posterDark: 'images/work/skills-dark.jpg' },
        { type: 'image', src: 'images/work/skills.jpg', dark: 'images/work/skills-dark.jpg', alt: 'Roblox Studio with the Assistant creating a new skill' }
      ]
    },
    'build': {
      title: 'BUILD',
      client: 'Roblox · 2026',
      description: 'The new way to make games on Roblox. One prompt, and a player becomes a creator.',
      // Still private: the media sits behind a password.
      // The hash is sha256("builders").
      locked: 'a68dea7509a7f2dec7aef083c10c45c17f50dd1e625e310a241434762c84cb15',
      media: [
        { type: 'video', src: 'images/work/build-welcome.mp4', dark: 'images/work/build-welcome-dark.mp4', poster: 'images/work/build-welcome.jpg', posterDark: 'images/work/build-welcome-dark.jpg', alt: 'From the welcome video to a first game built from one prompt' },
        { type: 'video', src: 'images/work/build-playtest.mp4', dark: 'images/work/build-playtest-dark.mp4', poster: 'images/work/build-playtest.jpg', posterDark: 'images/work/build-playtest-dark.jpg', alt: 'From the games list into a playtest' },
        { type: 'video', src: 'images/work/build-prompting.mp4', dark: 'images/work/build-prompting-dark.mp4', poster: 'images/work/build-prompting.jpg', posterDark: 'images/work/build-prompting-dark.jpg', alt: 'Prompting changes to the game during a playtest' }
      ]
    },
    'emilys-desktop': {
      title: "Emily's Desktop",
      client: 'Personal · 2026',
      description: 'A living desktop of notes, tools, and experiments: a personal operating system for how I think and work.',
      link: { href: 'https://emilysdesk.top', label: 'Open Emily\u2019s Desktop' },
      media: [
        { type: 'video', src: 'images/work/emilys-desktop-card.mp4', dark: 'images/work/emilys-desktop-card-dark.mp4', poster: 'images/work/emilys-desktop.jpg', posterDark: 'images/work/emilys-desktop-dark.jpg', tile: 'alt' },
        { type: 'image', src: 'images/work/emilys-desktop.jpg', dark: 'images/work/emilys-desktop-dark.jpg', alt: "Emily's Desktop lock screen on a studio display", tile: 'alt' }
      ]
    }
  };

  var root = document.documentElement;
  var darkMq = window.matchMedia('(prefers-color-scheme: dark)');
  function isDark() {
    var t = root.getAttribute('data-theme');
    return t ? t === 'dark' : darkMq.matches;
  }
  function themed(item, key, darkKey) {
    return isDark() && item[darkKey] ? item[darkKey] : item[key];
  }

  var dialog = document.createElement('dialog');
  dialog.className = 'viewer';
  dialog.tabIndex = -1;
  dialog.setAttribute('aria-labelledby', 'viewer-title');
  dialog.innerHTML =
    '<div class="viewer-top">' +
      '<button type="button" class="viewer-back" data-viewer-close aria-label="Back to work">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>' +
      '</button>' +
      '<span class="viewer-count" aria-live="polite"></span>' +
    '</div>' +
    '<p class="viewer-hint" aria-hidden="true"><kbd>←</kbd><kbd>→</kbd> next <span></span> <kbd>Esc</kbd> back to work</p>' +
    '<div class="viewer-stage"><div class="viewer-media"></div></div>' +
    '<div class="viewer-info">' +
      '<h2 class="viewer-title" id="viewer-title"></h2>' +
      '<p class="viewer-client"></p>' +
      '<p class="viewer-desc"></p>' +
      '<a class="viewer-link" target="_blank" rel="noopener"></a>' +
    '</div>' +
    '<nav class="viewer-thumbs" aria-label="Choose media"></nav>';
  document.body.appendChild(dialog);

  var els = {
    count: dialog.querySelector('.viewer-count'),
    hint: dialog.querySelector('.viewer-hint'),
    stage: dialog.querySelector('.viewer-stage'),
    media: dialog.querySelector('.viewer-media'),
    title: dialog.querySelector('.viewer-title'),
    client: dialog.querySelector('.viewer-client'),
    desc: dialog.querySelector('.viewer-desc'),
    link: dialog.querySelector('.viewer-link'),
    thumbs: dialog.querySelector('.viewer-thumbs')
  };

  var current = null;
  var index = 0;
  var hintTimer = null;
  var pushed = false;

  function renderMedia() {
    var item = current.media[index];
    els.media.classList.toggle('viewer-media--alt', item.tile === 'alt');
    var node;
    if (item.type === 'video') {
      node = document.createElement('video');
      node.muted = true;
      node.loop = true;
      node.playsInline = true;
      node.autoplay = true;
      node.poster = themed(item, 'poster', 'posterDark');
      node.src = themed(item, 'src', 'dark');
      node.setAttribute('aria-label', current.title + ' walkthrough');
    } else {
      node = document.createElement('img');
      node.src = themed(item, 'src', 'dark');
      node.alt = item.alt || '';
    }
    node.className = 'viewer-asset';
    els.media.replaceChildren(node);
    if (node.play) {
      node.play().catch(function () {});
      if (trackFor(node.src)) attachDemoCursor(els.media, node);
    }

    els.count.textContent = (index + 1) + ' / ' + current.media.length;
    Array.prototype.forEach.call(els.thumbs.children, function (btn, i) {
      if (i === index) btn.setAttribute('aria-current', 'true');
      else btn.removeAttribute('aria-current');
    });
  }

  function renderThumbs() {
    els.thumbs.replaceChildren();
    current.media.forEach(function (item, i) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'viewer-thumb';
      btn.setAttribute('aria-label', 'Show item ' + (i + 1) + ' of ' + current.media.length);
      var img = document.createElement('img');
      img.src = item.type === 'video' ? themed(item, 'poster', 'posterDark') : themed(item, 'src', 'dark');
      img.alt = '';
      btn.appendChild(img);
      if (item.type === 'video') btn.classList.add('viewer-thumb--video');
      btn.addEventListener('click', function () { go(i); });
      els.thumbs.appendChild(btn);
    });
    els.thumbs.hidden = current.media.length < 2;
  }

  function go(i) {
    if (!current || !current.media.length) return;
    var n = current.media.length;
    index = (i + n) % n;
    renderMedia();
  }

  var bounceFrame = 0;
  var UNLOCK_KEY = 'build-unlocked';

  function isUnlocked(project) {
    try { return sessionStorage.getItem(UNLOCK_KEY) === project.locked; }
    catch (e) { return false; }
  }

  function sha256(text) {
    var data = new TextEncoder().encode(text);
    return crypto.subtle.digest('SHA-256', data).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
    });
  }

  function enterField() {
    dialog.classList.add('viewer--field');
    els.thumbs.replaceChildren();
    els.thumbs.hidden = true;
    els.count.textContent = '';
    dialog.classList.remove('show-hint');
  }

  function stopBounce() {
    if (bounceFrame) cancelAnimationFrame(bounceFrame);
    bounceFrame = 0;
  }

  function showLock(project) {
    enterField();
    els.media.className = 'viewer-media';
    els.media.replaceChildren();
    var lock = document.createElement('div');
    lock.className = 'viewer-lock';
    lock.innerHTML =
      '<p>This one is still private.</p>' +
      '<form>' +
        '<label class="visually-hidden" for="viewer-pass">Password</label>' +
        '<input id="viewer-pass" type="password" name="password" autocomplete="current-password" placeholder="Password" required>' +
        '<button type="submit">Enter</button>' +
      '</form>' +
      '<p class="viewer-lock-error" hidden>That password doesn\u2019t open this.</p>';
    els.stage.appendChild(lock);
    var form = lock.querySelector('form');
    var input = lock.querySelector('input');
    var error = lock.querySelector('.viewer-lock-error');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      sha256(input.value).then(function (hash) {
        if (hash !== project.locked) {
          error.hidden = false;
          lock.classList.remove('is-wrong');
          void lock.offsetWidth;
          lock.classList.add('is-wrong');
          input.select();
          return;
        }
        try { sessionStorage.setItem(UNLOCK_KEY, project.locked); } catch (err) {}
        lock.remove();
        if (project.bounce || !project.media.length) { showBounce(); return; }
        clearField();
        renderThumbs();
        renderMedia();
      });
    });
    input.focus();
  }

  var NEBULA =
    '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M9.35 2.63C11.37 1.44 13.14 1.08 13.96 1.89 15.26 3.18 13.64 6.95 10.32 10.31L10 10.63C9.61 11.01 9.2 11.38 8.8 11.72 9.57 12.26 10.32 12.69 11 12.98 11.7 13.28 12.27 13.42 12.69 13.43 13.11 13.45 13.27 13.34 13.33 13.28 13.39 13.22 13.49 13.06 13.47 12.64 13.45 12.22 13.31 11.65 13 10.96 12.85 10.62 12.66 10.27 12.45 9.91 12.34 9.72 12.35 9.48 12.49 9.31 12.71 9.05 13.12 9.08 13.29 9.37 14.49 11.39 14.85 13.17 14.04 13.98 12.75 15.29 8.98 13.66 5.61 10.35L5.3 10.03C5.01 9.73 4.73 9.43 4.47 9.13L4.21 8.82C3.67 9.6 3.24 10.35 2.95 11.03 2.65 11.73 2.51 12.3 2.49 12.72 2.48 13.13 2.58 13.3 2.64 13.36 2.71 13.42 2.87 13.52 3.29 13.5 3.71 13.48 4.28 13.34 4.97 13.03 5.3 12.88 5.65 12.69 6.01 12.48 6.2 12.37 6.44 12.38 6.61 12.52 6.87 12.74 6.84 13.15 6.55 13.32 4.53 14.52 2.76 14.88 1.94 14.07L1.88 14.01C0.69 12.66 2.32 8.95 5.58 5.64 6.08 5.13 6.59 4.66 7.1 4.24 6.33 3.69 5.58 3.26 4.9 2.97 4.29 2.71 3.78 2.57 3.37 2.53L3.21 2.52C2.79 2.5 2.63 2.61 2.57 2.67 2.51 2.73 2.41 2.9 2.43 3.31 2.45 3.73 2.59 4.3 2.9 4.99 3.07 5.37 3.28 5.76 3.52 6.16 3.66 6.39 3.6 6.69 3.38 6.85 3.15 7.01 2.83 6.95 2.68 6.71 1.42 4.63 1.03 2.8 1.86 1.97L1.92 1.91C3.27 0.71 6.97 2.34 10.29 5.61 10.79 6.11 11.26 6.62 11.69 7.13 12.24 6.35 12.66 5.6 12.95 4.93 13.25 4.23 13.39 3.66 13.41 3.24 13.42 2.82 13.31 2.66 13.25 2.6 13.19 2.54 13.03 2.44 12.61 2.46 12.19 2.48 11.62 2.62 10.93 2.93 10.6 3.08 10.25 3.26 9.89 3.47 9.7 3.58 9.47 3.57 9.3 3.43 9.04 3.21 9.06 2.8 9.35 2.63ZM7.93 4.85C7.38 5.3 6.83 5.8 6.29 6.34 5.75 6.89 5.26 7.45 4.83 8 5.27 8.54 5.77 9.09 6.32 9.63 6.86 10.18 7.42 10.67 7.97 11.1 8.52 10.66 9.07 10.16 9.61 9.61 10.15 9.06 10.64 8.51 11.07 7.96 10.63 7.41 10.13 6.86 9.58 6.32 9.03 5.78 8.48 5.29 7.93 4.85Z"/></svg>';

  function showBounce() {
    enterField();
    var field = document.createElement('div');
    field.className = 'viewer-field';
    var bouncer = document.createElement('div');
    bouncer.className = 'viewer-bouncer';
    bouncer.innerHTML = NEBULA;
    var inner = document.createElement('div');
    inner.className = 'viewer-bouncer-inner';
    while (bouncer.firstChild) inner.appendChild(bouncer.firstChild);
    bouncer.appendChild(inner);
    field.appendChild(bouncer);
    els.stage.appendChild(field);

    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var x = 0, y = 0, vx = 210, vy = 150;
    var squash = 0, squashV = 0, axis = 'x';
    var last = 0;

    function place() {
      var w = field.clientWidth, h = field.clientHeight;
      var bw = bouncer.offsetWidth, bh = bouncer.offsetHeight;
      if (reduce) {
        bouncer.style.transform = 'translate(' + ((w - bw) / 2) + 'px,' + ((h - bh) / 2) + 'px)';
        return;
      }
      x = Math.min(Math.max(x, 0), Math.max(w - bw, 0));
      y = Math.min(Math.max(y, 0), Math.max(h - bh, 0));
    }

    function frame(now) {
      bounceFrame = requestAnimationFrame(frame);
      var dt = Math.min((now - (last || now)) / 1000, 0.05);
      last = now;
      var w = field.clientWidth, h = field.clientHeight;
      var bw = bouncer.offsetWidth, bh = bouncer.offsetHeight;
      x += vx * dt;
      y += vy * dt;
      if (x <= 0) { x = 0; vx = Math.abs(vx); axis = 'x'; squashV = 9; }
      else if (x + bw >= w) { x = w - bw; vx = -Math.abs(vx); axis = 'x'; squashV = 9; }
      if (y <= 0) { y = 0; vy = Math.abs(vy); axis = 'y'; squashV = 9; }
      else if (y + bh >= h) { y = h - bh; vy = -Math.abs(vy); axis = 'y'; squashV = 9; }
      squashV += -squash * 260 * dt - squashV * 12 * dt;
      squash += squashV * dt;
      var s = squash * 0.018;
      var sx = axis === 'x' ? 1 - s : 1 + s * 0.6;
      var sy = axis === 'y' ? 1 - s : 1 + s * 0.6;
      bouncer.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      inner.style.transform = 'scale(' + sx + ',' + sy + ')';
    }

    x = field.clientWidth * 0.18;
    y = field.clientHeight * 0.22;
    place();
    if (!reduce) bounceFrame = requestAnimationFrame(frame);
  }

  function clearField() {
    stopBounce();
    dialog.classList.remove('viewer--field');
    var extra = els.stage.querySelector('.viewer-lock, .viewer-field');
    if (extra) extra.remove();
  }

  function open(id, opts) {
    var project = PROJECTS[id];
    if (!project) return;
    current = project;
    index = 0;
    els.title.textContent = project.title;
    els.client.textContent = project.client;
    els.desc.textContent = project.description;
    if (project.link) {
      els.link.hidden = false;
      els.link.href = project.link.href;
      els.link.textContent = project.link.label + ' \u2197';
    } else {
      els.link.hidden = true;
    }
    clearField();
    if (project.locked && !isUnlocked(project)) showLock(project);
    else if (project.bounce) showBounce();
    else {
      renderThumbs();
      renderMedia();
    }
    if (!dialog.open) {
      dialog.showModal();
      dialog.focus();
    }
    document.body.classList.add('is-viewing');
    if (!(opts && opts.fromHash)) {
      if (pushed) history.replaceState({ viewer: id }, '', '#' + id);
      else history.pushState({ viewer: id }, '', '#' + id);
      pushed = true;
    }

    dialog.classList.add('show-hint');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { dialog.classList.remove('show-hint'); }, 2800);
  }

  function close() {
    if (dialog.open) dialog.close();
  }

  // Closing undoes the history entry open() added, so the browser Back button
  // and Esc land in the same place.
  dialog.addEventListener('close', function () {
    clearField();
    els.media.replaceChildren();
    document.body.classList.remove('is-viewing');
    current = null;
    if (pushed) {
      pushed = false;
      history.back();
    } else if (PROJECTS[location.hash.slice(1)]) {
      history.replaceState(null, '', location.pathname + location.search);
    }
  });

  dialog.querySelector('[data-viewer-close]').addEventListener('click', function () { close(); });

  // Clicking the empty backdrop area (not the media, text, or controls) closes.
  dialog.addEventListener('click', function (e) {
    if (e.target === dialog || e.target === els.stage) close();
  });

  document.addEventListener('keydown', function (e) {
    if (!current || !current.media.length) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });
  dialog.addEventListener('cancel', function (e) {
    e.preventDefault();
    close();
  });

  // Swipe between items on touch screens.
  var touchX = null;
  els.stage.addEventListener('touchstart', function (e) { touchX = e.touches[0].clientX; }, { passive: true });
  els.stage.addEventListener('touchend', function (e) {
    if (touchX === null || !current) return;
    var dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
  });

  document.querySelectorAll('[data-video*="planning-mode-"]').forEach(function (card) {
    if (!trackFor(card.dataset.video)) return;
    var host = card.querySelector('.work-frame') || card.querySelector('.work-media');
    attachDemoCursor(host, card.querySelector('video'));
  });

  document.querySelectorAll('[data-open]').forEach(function (card) {
    card.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      open(card.getAttribute('data-open'));
    });
  });

  function syncToHash() {
    var id = location.hash.slice(1);
    if (PROJECTS[id]) open(id, { fromHash: true });
    else if (dialog.open) { pushed = false; dialog.close(); }
  }
  window.addEventListener('popstate', syncToHash);
  syncToHash();

  // Re-render with the right light/dark assets if the theme changes while open.
  function onTheme() { if (current) { renderThumbs(); renderMedia(); } }
  new MutationObserver(onTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  if (darkMq.addEventListener) darkMq.addEventListener('change', onTheme);
})();
