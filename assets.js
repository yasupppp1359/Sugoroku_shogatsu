/**
 * assets.js (AIハヤト char_hayato 追加・完全版)
 */
const AssetManager = (() => {
  const voiceConfig = { pitch: 1.18, rate: 1.05, voiceIndex: 0 };

  const READ_DICT = [
    ['VIVANT', 'びばん、'], ['NVIDIA', 'えぬびでぃあ、'], ['YOASOBI', 'よあそび、'],
    ['Mrs. GREEN APPLE', 'みせす ぐりーんあっぷる、'], ['ミセス', 'みせす、'], ['UMA', 'ゆーま、'],
    ['SNS', 'えすえぬえす、'], ['Gが', 'ごきぶりが'], ['Gを', 'ごきぶりを'], ['G', 'ごきぶり'],
    ['大和田', 'おおわだ'], ['大久保', 'おおくぼ'], ['勝浦', 'かつうら'],
    ['一邦株', 'いっぽうかぶ'], ['ミホコイン', 'みほこいん'], ['ひつじん', 'ひつじん、'],
    ['でで', 'でで、'], ['おかか', 'おかか、'], ['父上', 'ちちうえ、'],
    ['ようこちゃん', 'ようこちゃん、'], ['いっちゃん', 'いっちゃん、'], ['ひろみちゃん', 'ひろみちゃん、'],
    ['じゅんくん', 'じゅんくん、'], ['あまちゃん', 'あまちゃん、'], ['みっちゃん', 'みっちゃん、'],
    ['ともちゃん', 'ともちゃん、'], ['ピノ', 'ぴの、'], ['モル', 'もる、'], ['チャモ', 'ちゃも、'],
    ['野崎', 'のざき、'], ['乃木', 'のぎ、'], ['黒須', 'くろす、'], ['ドラム', 'どらむ、'],
    ['別班', 'べっぱん、'], ['ブルーウォーカー', 'ぶるーうぉーかー、'],
    ['アーニャ', 'あーにゃ、'], ['ヨルさん', 'よるさん、'], ['ボンド', 'ぼんど、'],
    ['円', 'えん、'], ['マス', 'ます、'], ['％', 'ぱーせんと'], ['%', 'ぱーせんと']
  ];

  const CHARS = [
    { key: 'hayato',   keywords: ['ハヤト'],           file: 'char_hayato',   emoji: '🤖', loadedUrl: null },
    { key: 'angel',    keywords: ['エンジェル'],       file: 'char_angel',    emoji: '👼', loadedUrl: null },
    { key: 'devil',    keywords: ['デビル'],           file: 'char_devil',    emoji: '😈', loadedUrl: null },
    { key: 'hiromi',   keywords: ['ひろみ'],           file: 'char_hiromi',   emoji: '💐', loadedUrl: null },
    { key: 'dede',     keywords: ['でで'],             file: 'char_dede',     emoji: '😎', loadedUrl: null },
    { key: 'yoko',     keywords: ['ようこ'],           file: 'char_yoko',     emoji: '🔮', loadedUrl: null },
    { key: 'icchan',   keywords: ['いっちゃん'],       file: 'char_icchan',   emoji: '🍻', loadedUrl: null },
    { key: 'junkun',   keywords: ['じゅんくん'],       file: 'char_junkun',   emoji: '🎸', loadedUrl: null },
    { key: 'amachan',  keywords: ['あまちゃん'],       file: 'char_amachan',  emoji: '🎨', loadedUrl: null },
    { key: 'micchan',  keywords: ['みっちゃん'],       file: 'char_micchan',  emoji: '🥩', loadedUrl: null },
    { key: 'tomochan', keywords: ['ともちゃん'],       file: 'char_tomochan', emoji: '💄', loadedUrl: null },
    { key: 'pino',     keywords: ['ピノ'],             file: 'char_pino',     emoji: '🐕', loadedUrl: null },
    { key: 'moru',     keywords: ['モル'],             file: 'char_moru',     emoji: '🐩', loadedUrl: null },
    { key: 'chamo',    keywords: ['チャモ'],           file: 'char_chamo',    emoji: '🐶', loadedUrl: null },
    { key: 'chichiue', keywords: ['父上'],             file: 'char_chichiue', emoji: '⛰️', loadedUrl: null },
    { key: 'okaka',    keywords: ['おかか', 'ミホコ'], file: 'char_okaka',    emoji: '👵', loadedUrl: null },
    { key: 'nogi',       keywords: ['乃木'],             file: 'char_nogi',       emoji: '🕵️', loadedUrl: null },
    { key: 'nozaki',     keywords: ['野崎'],             file: 'char_nozaki',     emoji: '🚓', loadedUrl: null },
    { key: 'drum',       keywords: ['ドラム'],           file: 'char_drum',       emoji: '📱', loadedUrl: null },
    { key: 'kurosu',     keywords: ['黒須'],             file: 'char_kurosu',     emoji: '🕶️', loadedUrl: null },
    { key: 'bluewalker', keywords: ['ブルーウォーカー'], file: 'char_bluewalker', emoji: '💻', loadedUrl: null },
    { key: 'tent',       keywords: ['テント'],           file: 'char_tent',       emoji: '⛺', loadedUrl: null },
    { key: 'beppan',     keywords: ['別班'],             file: 'char_beppan',     emoji: '🇯🇵', loadedUrl: null },
    { key: 'vivant',     keywords: ['VIVANT', '別班', 'ドラム', '黒須', 'テント', 'ブルーウォーカー', '乃木', '野崎'], file: 'char_vivant', emoji: '🐪', loadedUrl: null },
    { key: 'anya', keywords: ['アーニャ'],       file: 'char_anya', emoji: '🥜', loadedUrl: null },
    { key: 'yor',  keywords: ['ヨルさん', 'ヨル'], file: 'char_yor',  emoji: '🌹', loadedUrl: null },
    { key: 'bond', keywords: ['ボンド'],         file: 'char_bond', emoji: '🐕', loadedUrl: null },
    { key: 'loid', keywords: ['ロイド'],         file: 'char_loid', emoji: '🕵️', loadedUrl: null },
    { key: 'spy',  keywords: ['アーニャ', 'ヨル', 'ボンド', 'ロイド', 'スパイファミリー'], file: 'char_spy', emoji: '🥜', loadedUrl: null },
    { key: 'mrs',     keywords: ['ミセス', 'Mrs. GREEN APPLE'], file: 'char_mrs',     emoji: '🍏', loadedUrl: null },
    { key: 'yoasobi', keywords: ['YOASOBI'],                    file: 'char_yoasobi', emoji: '🎤', loadedUrl: null },
    { key: 'nvidia',  keywords: ['NVIDIA'],                     file: 'char_nvidia',  emoji: '🖥️', loadedUrl: null }
  ];

  const TOKENS = [
    { id: 1, img: 'assets/img/token_1.png', emoji: '🐕', bg: '#fde68a', label: 'わんこ' },
    { id: 2, img: 'assets/img/token_2.png', emoji: '🐩', bg: '#fbcfe8', label: 'もこ犬' },
    { id: 3, img: 'assets/img/token_3.png', emoji: '🎍', bg: '#bbf7d0', label: '門松' },
    { id: 4, img: 'assets/img/token_4.png', emoji: '🐑', bg: '#fef08a', label: 'ひつじ' },
    { id: 5, img: 'assets/img/token_5.png', emoji: '🦁', bg: '#fed7aa', label: '獅子舞' },
    { id: 6, img: 'assets/img/token_6.png', emoji: '🍣', bg: '#fecaca', label: 'お寿司' },
    { id: 7, img: 'assets/img/token_7.png', emoji: '🍡', bg: '#e9d5ff', label: 'お団子' },
    { id: 8, img: 'assets/img/token_8.png', emoji: '🚀', bg: '#bae6fd', label: 'ロケット' },
    { id: 9, img: 'assets/img/token_9.png', emoji: '👑', bg: '#fef08a', label: '王冠' },
    { id: 10, img: 'assets/img/token_10.png', emoji: '⭐', bg: '#ddd6fe', label: 'お星さま' }
  ];

  const settings = { voice: false, se: true, bgm: true };
  let audioCtx = null;
  let audioUnlocked = false;
  const loadedSE = {};
  let currentBGM = null;
  let currentBGMName = null;

  const SE_FILES = ['dice', 'step', 'plus', 'minus', 'happening', 'fanfare', 'button', 'alert', 'jump', 'hit'];
  const BGM_FILES = {
    stage1: 'assets/bgm/stage1.mp3',
    stage2: 'assets/bgm/stage2.mp3',
    minigame: 'assets/bgm/minigame.mp3',
    result: 'assets/bgm/result.mp3'
  };

  function init() {
    const applyTitleBg = (url) => {
      const sc = document.getElementById('screen-title');
      if (sc) { sc.style.backgroundImage = `url('${url}')`; sc.style.backgroundSize = 'cover'; sc.style.backgroundPosition = 'center'; }
    };
    checkImage('assets/img/title_bg.jpg', (ok, url) => {
      if (ok) applyTitleBg(url); else checkImage('assets/img/title_bg.png', (ok2, url2) => { if (ok2) applyTitleBg(url2); });
    });

    checkImage('assets/img/title_logo.png', (ok, url) => {
      if (ok) {
        const wrap = document.getElementById('title-logo-wrap');
        if (wrap) wrap.innerHTML = `<img src="${url}" alt="お正月すごろく" style="max-width:95%;max-height:clamp(120px,42vh,200px);margin-bottom:6px;filter:drop-shadow(0 6px 14px rgba(0,0,0,0.28));">`;
      }
    });

    const applyMapBg = (url) => { const vp = document.getElementById('map-viewport'); if (vp) vp.style.backgroundImage = `url('${url}')`; };
    checkImage('assets/img/map_bg.jpg', (ok, url) => {
      if (ok) applyMapBg(url); else checkImage('assets/img/map_bg.png', (ok2, url2) => { if (ok2) applyMapBg(url2); });
    });

    CHARS.forEach(c => {
      checkImage(`assets/img/${c.file}.png`, (ok, url) => {
        if (ok) c.loadedUrl = url; else checkImage(`assets/img/${c.file}.jpg`, (ok2, url2) => { if (ok2) c.loadedUrl = url2; });
      });
    });

    TOKENS.forEach(t => { checkImage(t.img, (ok) => { t.hasImg = ok; }); });

    SE_FILES.forEach(name => {
      const audio = new Audio(`assets/se/${name}.mp3`);
      audio.addEventListener('canplaythrough', () => { loadedSE[name] = audio; }, { once: true });
      audio.addEventListener('error', () => { loadedSE[name] = null; }, { once: true });
    });

    setupControlButtons();
  }

  function checkImage(url, cb) { const img = new Image(); img.onload = () => cb(true, url); img.onerror = () => cb(false, url); img.src = url; }

  function getCharHTML(key, fallbackEmoji = '', sizePx = 56) {
    const c = CHARS.find(x => x.key === key);
    if (c && c.loadedUrl) {
      return `<img src="${c.loadedUrl}" style="width:${sizePx}px;height:${sizePx}px;border-radius:50%;object-fit:cover;border:3px solid #f59e0b;box-shadow:0 3px 8px rgba(0,0,0,0.25);vertical-align:middle;">`;
    }
    return `<span style="font-size:${Math.round(sizePx * 0.72)}px;line-height:1;">${fallbackEmoji || (c ? c.emoji : '')}</span>`;
  }

  function getEventIconHTML(text, fallbackEmoji, sizePx = 76) {
    const found = CHARS.find(c => c.loadedUrl && c.keywords.some(kw => text.includes(kw)));
    if (found) {
      return `<img src="${found.loadedUrl}" style="width:${sizePx}px;height:${sizePx}px;border-radius:50%;object-fit:cover;border:4px solid #f59e0b;box-shadow:0 4px 12px rgba(0,0,0,0.25);">`;
    }
    return fallbackEmoji;
  }

  function unlockAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC && !audioCtx) audioCtx = new AC();
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    } catch (e) {}
  }

  function renderTokenHTML(tokenId, sizePx = 32) {
    const t = TOKENS.find(x => x.id === tokenId) || TOKENS[0];
    if (t.hasImg) return `<img src="${t.img}" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">`;
    return `<span style="font-size:${Math.round(sizePx * 0.65)}px;line-height:1;">${t.emoji}</span>`;
  }

  function getTokenInfo(tokenId) { return TOKENS.find(x => x.id === tokenId) || TOKENS[0]; }

  function playSE(name) {
    if (!settings.se) return;
    unlockAudio();
    if (loadedSE[name]) { try { const c = loadedSE[name].cloneNode(); c.volume = 0.7; c.play().catch(() => {}); return; } catch (e) {} }
    playSynthSE(name);
  }

  function playSynthSE(name) {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = (type, f1, f2, dur, st = 0, vol = 0.2) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type; o.frequency.setValueAtTime(f1, now + st);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, now + st + dur);
      g.gain.setValueAtTime(vol, now + st); g.gain.exponentialRampToValueAtTime(0.001, now + st + dur);
      o.connect(g); g.connect(audioCtx.destination); o.start(now + st); o.stop(now + st + dur);
    };
    switch (name) {
      case 'button': osc('sine', 700, 950, 0.08, 0, 0.15); break;
      case 'step': osc('triangle', 420, 620, 0.09, 0, 0.18); break;
      case 'dice': osc('square', 280, 520, 0.06, 0, 0.08); break;
      case 'plus': osc('sine', 660, 880, 0.12, 0, 0.22); osc('sine', 880, 1320, 0.25, 0.1, 0.22); break;
      case 'minus': osc('sawtooth', 320, 150, 0.25, 0, 0.15); osc('sawtooth', 220, 95, 0.35, 0.18, 0.15); break;
      case 'happening': osc('triangle', 500, 900, 0.12, 0, 0.2); osc('triangle', 900, 450, 0.12, 0.12, 0.2); osc('triangle', 600, 1200, 0.25, 0.24, 0.2); break;
      case 'alert': osc('sawtooth', 880, 880, 0.15, 0, 0.18); osc('sawtooth', 660, 660, 0.2, 0.18, 0.18); break;
      case 'jump': osc('sine', 300, 750, 0.16, 0, 0.2); break;
      case 'hit': osc('square', 220, 90, 0.12, 0, 0.25); break;
      case 'fanfare': [523, 659, 784, 1046].forEach((f, idx) => { osc('triangle', f, f, idx === 3 ? 0.45 : 0.14, idx * 0.11, 0.22); }); break;
    }
  }

  function playBGM(name) {
    if (currentBGMName === name && currentBGM) return;
    stopBGM();
    currentBGMName = name;
    if (!settings.bgm || !BGM_FILES[name]) return;
    try {
      const bgm = new Audio(BGM_FILES[name]);
      bgm.loop = true; bgm.volume = 0.35;
      bgm.addEventListener('error', () => { currentBGM = null; }, { once: true });
      bgm.play().catch(() => {});
      currentBGM = bgm;
    } catch (e) {}
  }

  function stopBGM() { if (currentBGM) { currentBGM.pause(); currentBGM.currentTime = 0; currentBGM = null; } }

  function speak(text) {
    if (!settings.voice || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      let clean = text.replace(/[【】★☆♪！!？?➕➖＋－🎍💰🎲🪙📊⚡🏆💦🧧🌀📢⚔️🏁👑💤💨📈👼😈🤖]/g, '、');
      READ_DICT.forEach(([from, to]) => { clean = clean.split(from).join(to); });
      clean = clean.replace(/、+/g, '、').replace(/^、|、$/g, '').trim();
      if (!clean) return;
      const uttr = new SpeechSynthesisUtterance(clean);
      uttr.lang = 'ja-JP'; uttr.pitch = voiceConfig.pitch; uttr.rate = voiceConfig.rate;
      window.speechSynthesis.speak(uttr);
    } catch (e) {}
  }

  function stopSpeak() { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }

  let particles = [], fxAnimating = false;
  function triggerFX(type = 'confetti') {
    const canvas = document.getElementById('fx-canvas');
    if (!canvas) return;
    canvas.width = window.innerWidth; canvas.height = window.innerHeight;
    const colors = type === 'positive' ? ['#fde047', '#34d399', '#fbbf24', '#ffffff']
      : type === 'negative' ? ['#64748b', '#ef4444', '#475569']
      : ['#f43f5e', '#eab308', '#3b82f6', '#a855f7', '#10b981'];
    const count = type === 'negative' ? 28 : 75;
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * canvas.width, y: -20 - Math.random() * 120,
        vx: (Math.random() - 0.5) * 6, vy: 3 + Math.random() * 6,
        size: 6 + Math.random() * 8, color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * 360, vRot: (Math.random() - 0.5) * 12, life: 110 + Math.random() * 40
      });
    }
    if (!fxAnimating) runFXLoop();
  }

  function runFXLoop() {
    const canvas = document.getElementById('fx-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    fxAnimating = true;
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach(p => {
        p.x += p.vx; p.y += p.vy; p.rot += p.vRot; p.life--;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate((p.rot * Math.PI) / 180);
        ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      });
      particles = particles.filter(p => p.life > 0 && p.y < canvas.height + 30);
      if (particles.length > 0) requestAnimationFrame(tick);
      else { ctx.clearRect(0, 0, canvas.width, canvas.height); fxAnimating = false; }
    }
    requestAnimationFrame(tick);
  }

  function setupControlButtons() {
    const bVoice = document.getElementById('btn-toggle-voice');
    const bSE = document.getElementById('btn-toggle-se');
    const bBGM = document.getElementById('btn-toggle-bgm');
    if (bVoice) bVoice.onclick = () => {
      settings.voice = !settings.voice;
      bVoice.textContent = `🗣️ 読上:${settings.voice ? 'ON' : 'OFF'}`;
      bVoice.classList.toggle('off', !settings.voice);
      if (!settings.voice) stopSpeak();
    };
    if (bSE) bSE.onclick = () => {
      settings.se = !settings.se;
      bSE.textContent = `🔊 音:${settings.se ? 'ON' : 'OFF'}`;
      bSE.classList.toggle('off', !settings.se);
    };
    if (bBGM) bBGM.onclick = () => {
      settings.bgm = !settings.bgm;
      bBGM.textContent = `🎵 BGM:${settings.bgm ? 'ON' : 'OFF'}`;
      bBGM.classList.toggle('off', !settings.bgm);
      if (!settings.bgm) stopBGM();
      else if (currentBGMName) playBGM(currentBGMName);
    };
  }

  return {
    TOKENS, init, unlockAudio, renderTokenHTML, getTokenInfo,
    getCharHTML, getEventIconHTML, playSE, playBGM, stopBGM, speak, stopSpeak, triggerFX
  };
})();