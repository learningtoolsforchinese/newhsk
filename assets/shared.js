(function () {
  const LEVELS = [
    { id: 1, zh: 'HSK 一级', short: '一级', km: 'កម្រិត 1' },
    { id: 2, zh: 'HSK 二级', short: '二级', km: 'កម្រិត 2' },
    { id: 3, zh: 'HSK 三级', short: '三级', km: 'កម្រិត 3' },
    { id: 4, zh: 'HSK 四级', short: '四级', km: 'កម្រិត 4' },
    { id: 5, zh: 'HSK 五级', short: '五级', km: 'កម្រិត 5' },
    { id: 6, zh: 'HSK 六级', short: '六级', km: 'កម្រិត 6' },
    { id: 7, zh: 'HSK 七—九级', short: '七—九级', km: 'កម្រិត 7-9' },
  ];

  const NAV_ITEMS = [
    { key: 'phonetic', href: 'phonetic.html', icon: '🔊', zh: '语音练习', km: 'សូរសព្ទ' },
    { key: 'characters', href: 'characters.html', icon: '✍️', zh: '汉字学习', km: 'អក្សរចិន' },
    { key: 'vocab', href: 'vocab.html', icon: '📖', zh: '词汇表', km: 'វាក្យសព្ទ' },
    { key: 'grammar', href: 'grammar.html', icon: '📘', zh: '语法课程', km: 'វេយ្យាករណ៍' },
  ];

  const AVATARS = ['🐼', '🦊', '🐯', '🐰', '🦁', '🎓'];

  function escHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function getUserProfile() {
    try {
      const raw = JSON.parse(localStorage.getItem('hsk_user_profile_v1') || '{}');
      return {
        name: typeof raw.name === 'string' ? raw.name.trim() : '',
        avatar: AVATARS.includes(raw.avatar) ? raw.avatar : AVATARS[0],
      };
    } catch (e) {
      return { name: '', avatar: AVATARS[0] };
    }
  }

  function saveUserProfile(name, avatar) {
    const clean = {
      name: String(name || '').trim().slice(0, 32),
      avatar: AVATARS.includes(avatar) ? avatar : AVATARS[0],
    };
    try {
      localStorage.setItem('hsk_user_profile_v1', JSON.stringify(clean));
    } catch (e) {}
    return clean;
  }

  function todayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function yesterdayStr() {
    const d = new Date(Date.now() - 86400000);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function recordStudyToday() {
    try {
      const raw = JSON.parse(localStorage.getItem('hsk_streak_v1') || '{"days":0,"last":""}');
      const t = todayStr();
      const y = yesterdayStr();
      if (raw.last !== t) {
        raw.days = raw.last === y ? (raw.days || 0) + 1 : 1;
        raw.last = t;
        localStorage.setItem('hsk_streak_v1', JSON.stringify(raw));
      }
      return { days: Math.max(1, raw.days || 1), todayDone: true };
    } catch (e) {
      return { days: 1, todayDone: true };
    }
  }

  function getGlobalProgress() {
    const countPrefix = (prefix) => {
      let total = 0;
      for (let i = 1; i <= 7; i++) {
        try {
          const arr = JSON.parse(localStorage.getItem(prefix + i) || '[]');
          if (Array.isArray(arr)) total += arr.length;
        } catch (e) {}
      }
      return total;
    };
    return {
      vocab: countPrefix('hsk_done_'),
      chars: countPrefix('hsk_char_done_'),
      phonetic: countPrefix('hsk_phonetic_done_'),
      grammar: countPrefix('hsk_grammar_done_'),
    };
  }

  function renderBentoRing(pct, color) {
    const p = Math.max(0, Math.min(100, pct || 0));
    const r = 23;
    const c = 2 * Math.PI * r;
    const offset = c - (p / 100) * c;
    const strokeColor = color || 'var(--ac2)';
    return (
      '<div class="bento-ring">' +
        '<svg width="58" height="58" viewBox="0 0 58 58">' +
          '<circle cx="29" cy="29" r="' + r + '" fill="none" stroke="rgba(24,24,27,0.1)" stroke-width="5.5"/>' +
          '<circle cx="29" cy="29" r="' + r + '" fill="none" stroke="' + strokeColor + '" stroke-width="5.5" stroke-linecap="round" ' +
            'stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + offset.toFixed(1) + '" transform="rotate(-90 29 29)"/>' +
        '</svg>' +
        '<span>' + p + '%</span>' +
      '</div>'
    );
  }

  function mountSidebarLayout() {
    const wrap = document.querySelector('.wrap');
    const nav = document.getElementById('topnav');
    if (!wrap || !nav || wrap.querySelector('.app-shell')) return;
    const tabs = wrap.querySelector('.tabs');
    if (!tabs) return;
    const bento = wrap.querySelector('#bentoStrip');

    const shell = document.createElement('div');
    shell.className = 'app-shell';

    const sidebar = document.createElement('aside');
    sidebar.className = 'level-sidebar';
    sidebar.setAttribute('aria-label', 'HSK 等级选择 / ជ្រើសរើសកម្រិត HSK');
    sidebar.innerHTML = '<div class="sidebar-title">HSK 等级<span class="km">កម្រិត HSK</span></div>';

    const content = document.createElement('div');
    content.className = 'app-content';

    let statsSidebar = null;
    if (bento) {
      statsSidebar = document.createElement('aside');
      statsSidebar.className = 'stats-sidebar';
      statsSidebar.setAttribute('aria-label', '学习统计 / ស្ថិតិរៀន');
      statsSidebar.appendChild(bento);
    }

    // Collect all sibling elements after #topnav before modifying DOM
    const siblings = [];
    let cur = nav.nextSibling;
    while (cur) {
      const next = cur.nextSibling;
      siblings.push(cur);
      cur = next;
    }

    for (const node of siblings) {
      if (node === tabs) {
        sidebar.appendChild(tabs);
      } else if (node === bento) {
        // Already moved into statsSidebar
      } else {
        content.appendChild(node);
      }
    }

    shell.appendChild(sidebar);
    shell.appendChild(content);
    if (statsSidebar) shell.appendChild(statsSidebar);
    nav.after(shell);
  }

  function renderFooter() {
    const host = document.querySelector('.app-content') || document.querySelector('.wrap') || document.getElementById('footer');
    if (!host || host.querySelector('.site-footer')) return;
    const footer = document.createElement('footer');
    footer.className = 'site-footer';
    footer.innerHTML =
      '<div>© 2026 HSK 1–9 Learning Tools · Chinese Proficiency Grading Standards for International Chinese Language Education (GF 0025—2021)</div>' +
      '<div class="authors">' +
        '<span>Created by @ Lun Sovathana</span>' +
        '<span>Compiled by @ Che WeiWei</span>' +
      '</div>';
    host.appendChild(footer);
  }

  let currentNavKey = 'home';

  function overallPct() {
    const gp = getGlobalProgress();
    const done = gp.vocab + gp.chars + gp.phonetic + gp.grammar;
    const total = 11092 + 3000 + 112 + 572;
    return Math.min(100, Math.max(0, Math.round((done * 100) / total)));
  }

  function openProfileModal(isFirstVisit) {
    let dlg = document.getElementById('profileDlg');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'profileDlg';
      dlg.className = 'studio-dlg profile-dlg';
      dlg.setAttribute('aria-labelledby', 'profTitle');
      dlg.setAttribute('closedby', 'any');
      document.body.appendChild(dlg);
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        let downOut = false;
        const out = (e) => {
          const r = dlg.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        dlg.addEventListener('pointerdown', (e) => { downOut = out(e); });
        dlg.addEventListener('pointerup', (e) => { if (downOut && out(e)) dlg.close(); downOut = false; });
      }
    }

    const prof = getUserProfile();
    let chosenAv = prof.avatar;

    dlg.innerHTML =
      '<div style="padding:22px 18px;text-align:center;max-width:440px;margin:0 auto">' +
        '<div style="font-size:34px;margin-bottom:6px">' + chosenAv + '</div>' +
        '<h2 id="profTitle" style="margin:0;font-size:21px;font-weight:800">' +
          (isFirstVisit ? '欢迎来到中文工坊！' : '个人学习档案') +
          '<span class="km" style="font-size:13.5px;color:#6b7280;margin-top:2px">' +
            (isFirstVisit ? 'សូមស្វាគមន៍មកកាន់ HSK Studio!' : 'ព័ត៌មានអ្នកសិក្សា') +
          '</span>' +
        '</h2>' +
        '<p style="font-size:13.5px;color:#52525b;line-height:1.5;margin:10px 0 14px">' +
          '请输入你的名字，你的学习进度将自动保存在当前浏览器中。' +
          '<span class="km" style="font-size:12.5px;color:#6b7280;margin-top:2px">បញ្ចូលឈ្មោះរបស់អ្នក — វឌ្ឍនភាពត្រូវបានរក្សាទុកក្នុងកម្មវិធីរុករករបស់អ្នក។</span>' +
        '</p>' +
        '<form id="profForm">' +
          '<input id="profNameInput" type="text" maxlength="32" value="' + escHtml(prof.name) + '" placeholder="你的名字 / ឈ្មោះរបស់អ្នក (e.g. Len)" autofocus ' +
            'style="width:100%;padding:11px 15px;border:1.5px solid #dcd5c5;border-radius:999px;font-size:16px;text-align:center;outline:none">' +
          '<div class="av-grid" id="profAvGrid">' +
            AVATARS.map((av) => '<button type="button" class="av-btn' + (av === chosenAv ? ' on' : '') + '" data-av="' + av + '">' + av + '</button>').join('') +
          '</div>' +
          '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:14px">' +
            '<button type="submit" class="btn-primary">开始学习 → / ចាប់ផ្ដើមរៀន</button>' +
            '<button type="button" class="btn-ghost" id="profSkip">稍后再说 / រំលង</button>' +
          '</div>' +
        '</form>' +
      '</div>';

    try { sessionStorage.setItem('hsk_name_prompted', '1'); } catch (e) {}
    if (!dlg.open) dlg.showModal();

    dlg.querySelectorAll('.av-btn').forEach((btn) => {
      btn.onclick = () => {
        chosenAv = btn.dataset.av;
        dlg.querySelectorAll('.av-btn').forEach((b) => b.classList.toggle('on', b === btn));
        dlg.querySelector('div > div').textContent = chosenAv;
      };
    });

    dlg.querySelector('#profSkip').onclick = () => dlg.close();
    dlg.querySelector('#profForm').onsubmit = (e) => {
      e.preventDefault();
      const nameVal = dlg.querySelector('#profNameInput').value.trim();
      saveUserProfile(nameVal || 'Learner', chosenAv);
      dlg.close();
      renderNav(currentNavKey);
      if (typeof window.onProfileUpdated === 'function') window.onProfileUpdated();
    };
  }

  const BOOKS = {
    1: { zh: '新HSK教程 1', en: 'New HSK Course 1', color: '#c83028' },
    2: { zh: '新HSK教程 2', en: 'New HSK Course 2', color: '#e5b800' },
    3: { zh: '新HSK教程 3', en: 'New HSK Course 3', color: '#d97236' },
    4: { zh: '新HSK教程 4', en: 'New HSK Course 4', color: '#218c44' },
    5: { zh: '新HSK教程 5', en: 'New HSK Course 5', color: '#8e3b8e' },
    6: { zh: '新HSK教程 6', en: 'New HSK Course 6', color: '#0077b6' },
    7: { zh: '新HSK教程 7–9', en: 'New HSK Course 7–9', color: '#7c3532' },
  };

  const MODULE_META = {
    phonetic:   { icon: '🔊', zh: '语音练习', en: 'Phonetics', glyph: '音' },
    characters: { icon: '✍️', zh: '汉字学习', en: 'Characters', glyph: '字' },
    vocab:      { icon: '📖', zh: '词汇表',   en: 'Vocabulary', glyph: '词' },
    grammar:    { icon: '📘', zh: '语法课程', en: 'Grammar', glyph: '语' },
  };

  let bookCanvasBound = false;
  function drawBookCanvas(activeKey) {
    const meta = MODULE_META[activeKey];
    if (!meta) return;
    const m = /\bl([1-7])\b/.exec(document.body.className);
    const lvl = m ? +m[1] : 1;
    const book = BOOKS[lvl] || BOOKS[1];

    const content = document.querySelector('.app-content');
    if (content) {
      let pill = document.getElementById('bookContextPill');
      if (!pill) {
        pill = document.createElement('div');
        pill.id = 'bookContextPill';
        pill.className = 'book-context-pill';
        const hero = content.querySelector('.hero-head');
        if (hero) content.insertBefore(pill, hero);
        else content.prepend(pill);
      }
      pill.innerHTML =
        '<span class="book-spine-tag">' + book.zh + ' · ' + book.en + '</span>' +
        '<span class="book-ctx-sep">/</span>' +
        '<span class="book-ctx-elem">' + meta.icon + ' ' + meta.zh + ' · ' + meta.en + '</span>';
    }

    let canvas = document.getElementById('hskBgCanvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'hskBgCanvas';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.prepend(canvas);
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (!w || !h) return;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Tilted canvas watermark repeating book title + active learning element
    const label = '《' + book.zh + '》 ' + book.en + '  ·  ' + meta.zh + ' ' + meta.en;
    ctx.save();
    ctx.fillStyle = book.color;
    ctx.globalAlpha = lvl === 2 ? 0.085 : 0.055;
    ctx.font = '700 14px -apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", sans-serif';
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-18 * Math.PI / 180);
    const stepX = 440;
    const stepY = 140;
    for (let y = -h; y <= h; y += stepY) {
      const shift = (Math.round(y / stepY) % 2) * (stepX / 2);
      for (let x = -w; x <= w; x += stepX) {
        ctx.fillText(label, x + shift, y);
      }
    }
    ctx.restore();

    // Subtle corner editorial emblem combining book + learning element character
    const glyphSize = w < 640 ? 96 : 156;
    ctx.save();
    ctx.fillStyle = book.color;
    ctx.globalAlpha = lvl === 2 ? 0.095 : 0.06;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.font = '800 ' + glyphSize + 'px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(meta.glyph, w - (w < 640 ? 14 : 26), h - (w < 640 ? 12 : 18));
    ctx.font = '700 ' + (w < 640 ? 13 : 18) + 'px -apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", sans-serif';
    ctx.fillText(book.zh + ' · ' + meta.zh, w - (w < 640 ? 18 : 34), h - (w < 640 ? 112 : 180));
    ctx.restore();
  }

  function initBookCanvas(activeKey) {
    if (!MODULE_META[activeKey]) return;
    drawBookCanvas(activeKey);
    if (!bookCanvasBound) {
      bookCanvasBound = true;
      const obs = new MutationObserver(() => drawBookCanvas(currentNavKey));
      obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      window.addEventListener('resize', () => drawBookCanvas(currentNavKey));
    }
  }

  function renderNav(activeKey) {
    currentNavKey = activeKey || 'home';
    const el = document.getElementById('topnav');
    if (!el) return;
    const streak = recordStudyToday();
    const prof = getUserProfile();
    const pct = overallPct();
    const displayName = prof.name || 'Learner';
    el.className = 'app-header';
    el.setAttribute('aria-label', '主导航 / ម៉ឺនុយមេ');
    el.innerHTML =
      '<a class="brand" href="index.html">' +
        '<span class="brand-logo">文</span>' +
        '<span class="brand-txt"><div class="brand-title">HSK Studio · 中文工坊</div><div class="brand-sub ekm">ថ្នាលរៀនភាសាចិន HSK 1–9</div></span>' +
      '</a>' +
      '<div class="nav-links">' +
        NAV_ITEMS.map((item) => {
          const cls = item.key === activeKey ? 'nav-item active' : 'nav-item';
          return (
            '<a class="' + cls + '" href="' + item.href + '">' +
              '<span>' + item.icon + ' ' + item.zh + '</span>' +
              '<span class="km">' + item.km + '</span>' +
            '</a>'
          );
        }).join('') +
      '</div>' +
      '<div class="header-right">' +
        '<div class="streak-pill" title="每日学习连续打卡">🔥 ' + streak.days + ' 天</div>' +
        '<button type="button" class="user-pill" id="userProfileBtn" title="点击修改名字 / កែឈ្មោះ">' +
          '<div class="user-meta">' +
            '<span class="user-greet">Hello ' + escHtml(displayName) + '</span>' +
            '<span class="user-mini-prog"><i style="width:' + Math.max(4, pct) + '%"></i></span>' +
          '</div>' +
          '<span class="user-avatar">' + prof.avatar + '</span>' +
        '</button>' +
      '</div>';
    const upBtn = document.getElementById('userProfileBtn');
    if (upBtn) upBtn.onclick = () => openProfileModal(false);
    mountSidebarLayout();
    renderFooter();
    initBookCanvas(currentNavKey);

    // Auto-prompt for name on first visit on inner pages
    if (activeKey && activeKey !== 'home' && !prof.name) {
      let prompted = false;
      try { prompted = sessionStorage.getItem('hsk_name_prompted') === '1'; } catch (e) {}
      if (!prompted) openProfileModal(true);
    }
  }

  function speakZh(text, rate) {
    if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(String(text).replace(/[|｜].*$/, '').trim());
      utter.lang = 'zh-CN';
      utter.rate = rate || 0.85;
      const voices = window.speechSynthesis.getVoices();
      const zhVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('zh'));
      if (zhVoice) utter.voice = zhVoice;
      window.speechSynthesis.speak(utter);
    } catch (e) {}
  }

  let audioCtx = null;
  function playTone(ok) {
    if (typeof window === 'undefined') return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      if (ok) {
        [523.25, 659.25].forEach((freq, idx) => {
          const osc = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.08);
          g.gain.setValueAtTime(0.001, now + idx * 0.08);
          g.gain.linearRampToValueAtTime(0.14, now + idx * 0.08 + 0.015);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.28);
          osc.connect(g);
          g.connect(audioCtx.destination);
          osc.start(now + idx * 0.08);
          osc.stop(now + idx * 0.08 + 0.3);
        });
      } else {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(125, now + 0.18);
        g.gain.setValueAtTime(0.16, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.22);
      }
    } catch (e) {}
  }

  function km(text) {
    return '<span class="km">' + text + '</span>';
  }

  window.HSK_UI = {
    LEVELS,
    AVATARS,
    getUserProfile,
    saveUserProfile,
    openProfileModal,
    renderNav,
    renderFooter,
    renderBentoRing,
    getGlobalProgress,
    recordStudyToday,
    speakZh,
    playTone,
    km,
  };
})();
