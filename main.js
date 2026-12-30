/**
 * main.js (チーム戦・ハンドベル導入＆爆速AI完全版)
 */

window.MiniGames = window.MiniGames || {};

const SugorokuApp = (() => {
  const state = {
    phase: 'title',
    players: [],
    teams: [],
    tiles: [],
    turnIdx: 0,
    isBusy: false,
    zoomOverview: false,
        pendingFollowFromIdx: null,
    stage2GoalCount: 0,
    rankedTeams: null,
    tradeDone: false,
    companion: { active: false, type: 'angel', teamIdx: -1, count: 5 }
  };


  const TEAM_COLORS = ['#dc2626', '#2563eb', '#059669'];

  let eventDecks = {};
  function resetEventDecks() { eventDecks = {}; }
  function drawFromDeck(key, list) {
    if (!eventDecks[key] || eventDecks[key].length === 0) eventDecks[key] = shuffleArr(list);
    return eventDecks[key].pop();
  }

  let navTimerId = null;
  let orderAnimTimerId = null;
  function stopNavigator() { if (navTimerId) { clearInterval(navTimerId); navTimerId = null; } }
  function stopOrderTimer() { if (orderAnimTimerId) { clearInterval(orderAnimTimerId); orderAnimTimerId = null; } }

    const SAVE_KEY = 'sugoroku_team_autosave_v1';

  function saveGame() {
    if (!['stage1', 'stage2'].includes(state.phase)) return;
    try {
            const data = {
        phase: state.phase, players: state.players, teams: state.teams,
        tiles: state.tiles, turnIdx: state.turnIdx,
        stage2GoalCount: state.stage2GoalCount, tradeDone: state.tradeDone, companion: state.companion
      };

      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      updateResumeButton();
    } catch (e) {}
  }

  function clearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    updateResumeButton();
  }

  function updateResumeButton() {
    const btn = document.getElementById('btn-resume-game');
    if (!btn) return;
    let raw = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) {}
    if (raw) {
      try {
        const d = JSON.parse(raw);
        const label = d.phase === 'stage1' ? 'ステージ1' : 'ステージ2';
        btn.textContent = `▶️ 続きから再開（${label}）`;
        btn.classList.remove('hidden');
      } catch (e) { btn.classList.add('hidden'); }
    } else {
      btn.classList.add('hidden');
    }
  }

  function resumeGame() {
    let raw = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) {}
    if (!raw) return;
    try {
      const d = JSON.parse(raw);
      stopNavigator(); stopOrderTimer(); resetEventDecks();
      state.phase = d.phase; state.players = d.players || []; state.teams = d.teams || [];
      state.tiles = d.tiles || []; state.turnIdx = d.turnIdx || 0;
            state.stage2GoalCount = d.stage2GoalCount || 0;
      state.tradeDone = !!d.tradeDone;
      state.companion = d.companion || { active: false, type: 'angel', teamIdx: -1, count: 5 };

      state.isBusy = false; state.pendingFollowFromIdx = null; state.zoomOverview = false;
      showScreen('screen-game');
      renderMap();
      renderStatusSidebar();
      AssetManager.playBGM(state.phase === 'stage1' ? 'stage1' : 'stage2');
      prepareTurn();
    } catch (e) {
      alert('セーブデータの読み込みに失敗しました');
      clearSave();
    }
  }

  function init() {
    AssetManager.init();
    bindUI();
    updateAISettingsButton();
    updateResumeButton();
    buildSetupCards();
    buildSandboxMenu();

    window.addEventListener('beforeunload', (e) => {
      if (['order', 'stage1', 'draw', 'stage2'].includes(state.phase)) {
        e.preventDefault(); e.returnValue = '';
      }
    });
  }


  function updateAISettingsButton() {
    const btn = document.getElementById('btn-ai-settings');
    if (!btn) return;
    const ok = (typeof AIHelper !== 'undefined' && AIHelper.hasApiKey());
    btn.textContent = ok ? '🔑 AI設定 (設定済み✅)' : '🔑 AI設定 (未設定)';
  }

    function bindUI() {
    const resumeBtn = document.getElementById('btn-resume-game');
    if (resumeBtn) {
      resumeBtn.onclick = () => {
        AssetManager.unlockAudio(); AssetManager.playSE('fanfare');
        resumeGame();
      };
    }
    document.getElementById('btn-start-setup').onclick = () => {
      AssetManager.unlockAudio(); AssetManager.playSE('button');
      buildSetupCards(); showScreen('screen-setup');
    };

    document.getElementById('btn-quick-test').onclick = () => {
      AssetManager.unlockAudio(); AssetManager.playSE('button');
      fillSamplePlayers(); collectPlayersAndGoOrder();
    };
    document.getElementById('btn-mg-sandbox').onclick = () => {
      AssetManager.unlockAudio(); AssetManager.playSE('button');
      document.getElementById('modal-mg-sandbox').classList.remove('hidden');
    };
    document.getElementById('btn-close-sandbox').onclick = () => {
      AssetManager.playSE('button');
      document.getElementById('modal-mg-sandbox').classList.add('hidden');
    };
    document.getElementById('btn-fill-sample').onclick = () => {
      AssetManager.playSE('button'); fillSamplePlayers();
    };
    document.getElementById('btn-begin-game').onclick = () => {
      AssetManager.unlockAudio(); AssetManager.playSE('fanfare');
      collectPlayersAndGoOrder();
    };
    document.getElementById('btn-zoom-toggle').onclick = () => {
      AssetManager.playSE('button');
      state.zoomOverview = !state.zoomOverview;
      document.getElementById('btn-zoom-toggle').textContent = state.zoomOverview ? '🎯 プレイヤー追従' : '🔍 全体マップ';
      updateCamera();
    };
    document.getElementById('btn-run-draw').onclick = runTeamDrawAnimation;
    document.getElementById('btn-go-stage2').onclick = startStage2;
    document.getElementById('btn-otoshidama').onclick = showOtoshidamaModal;
    document.getElementById('btn-close-otoshidama').onclick = () => {
      AssetManager.playSE('button');
      document.getElementById('modal-otoshidama').classList.add('hidden');
    };
    document.getElementById('btn-back-title').onclick = () => {
      AssetManager.playSE('button'); resetGameToTitle();
    };

    document.getElementById('btn-ai-settings').onclick = () => {
      AssetManager.playSE('button');
      const inp = document.getElementById('input-gemini-key');
      const st = document.getElementById('ai-key-status');
      if (typeof AIHelper !== 'undefined') inp.value = AIHelper.getApiKey();
      st.textContent = '';
      document.getElementById('modal-ai-key').classList.remove('hidden');
    };
    document.getElementById('btn-ai-save').onclick = async () => {
      AssetManager.playSE('button');
      const inp = document.getElementById('input-gemini-key');
      const st = document.getElementById('ai-key-status');
      if (typeof AIHelper === 'undefined') return;
      AIHelper.setApiKey(inp.value);
      updateAISettingsButton();
      if (!AIHelper.hasApiKey()) {
        st.style.color = '#dc2626'; st.textContent = '⚠️ APIキーが短すぎます。'; return;
      }
      st.style.color = '#2563eb'; st.textContent = '🔄 Gemini AIに接続テスト中…';
      try {
                await AIHelper.testConnection();
        AssetManager.playSE('button'); st.style.color = '#059669';

        st.textContent = '✅ 接続成功！AIハヤトがスタンバイ完了！';
      } catch (e) {
        AssetManager.playSE('minus'); st.style.color = '#dc2626';
        st.textContent = `❌ 接続失敗：${e.message}`;
      }
    };
    document.getElementById('btn-ai-clear').onclick = () => {
      AssetManager.playSE('button');
      if (typeof AIHelper !== 'undefined') AIHelper.setApiKey('');
      document.getElementById('input-gemini-key').value = '';
      document.getElementById('ai-key-status').textContent = '🗑️ キーを消去しました。';
      updateAISettingsButton();
    };
    document.getElementById('btn-ai-close').onclick = () => {
      AssetManager.playSE('button'); document.getElementById('modal-ai-key').classList.add('hidden');
    };

    document.getElementById('btn-reset-game').onclick = () => {
      AssetManager.playSE('button'); document.getElementById('modal-reset-confirm').classList.remove('hidden');
    };
    document.getElementById('btn-reset-yes').onclick = () => {
      AssetManager.playSE('button'); document.getElementById('modal-reset-confirm').classList.add('hidden');
      resetGameToTitle();
    };
    document.getElementById('btn-reset-no').onclick = () => {
      AssetManager.playSE('button'); document.getElementById('modal-reset-confirm').classList.add('hidden');
    };
  }

  function resetGameToTitle() {
    stopNavigator(); stopOrderTimer(); AssetManager.stopBGM(); AssetManager.stopSpeak(); resetEventDecks();
    ['modal-event', 'modal-invest', 'modal-otoshidama', 'modal-reset-confirm', 'modal-mg-sandbox', 'modal-minigame', 'modal-angel-devil', 'modal-ai-key']
      .forEach(id => { const el = document.getElementById(id); if (el) el.classList.add('hidden'); });
        state.phase = 'title'; state.players = []; state.teams = []; state.turnIdx = 0; state.isBusy = false;
        state.pendingFollowFromIdx = null; state.stage2GoalCount = 0; state.rankedTeams = null;
    state.tradeDone = false;
    state.companion = { active: false, type: 'angel', teamIdx: -1, count: 5 };

    clearSave();
    showScreen('screen-title');
  }


  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    const resetBtn = document.getElementById('btn-reset-game');
    if (resetBtn) {
      if (id === 'screen-title') resetBtn.classList.add('hidden');
      else resetBtn.classList.remove('hidden');
    }
  }

  function buildSetupCards() {
    const grid = document.getElementById('setup-grid');
    grid.innerHTML = '';
    const samples = getSampleList();
    for (let i = 0; i < 10; i++) {
      const card = document.createElement('div');
      card.className = 'setup-card';
      card.innerHTML = `
        <div class="setup-card-top"><span>プレイヤー ${i + 1}</span><span>200,000円</span></div>
        <input type="text" id="p-name-${i}" placeholder="なまえ" maxlength="8" value="${samples[i].name}">
        <div class="setup-age-row"><span>年齢:</span><input type="number" id="p-age-${i}" min="3" max="99" value="${samples[i].age}"><span>歳</span></div>
        <div class="token-picker" id="p-tokens-${i}"></div>
      `;
      grid.appendChild(card);

      const picker = card.querySelector(`#p-tokens-${i}`);
      AssetManager.TOKENS.forEach((tk, tIdx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'token-opt' + (tIdx === i ? ' selected' : '');
        btn.dataset.tokenId = tk.id;
        btn.innerHTML = AssetManager.renderTokenHTML(tk.id, 26);
        btn.onclick = () => {
          AssetManager.playSE('button');
          picker.querySelectorAll('.token-opt').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
        };
        picker.appendChild(btn);
      });
    }
  }

  function getSampleList() {
    return [
      { name: 'ゆうせい', age: 20 }, { name: 'こてつ', age: 18 }, { name: 'こじろう', age: 16 },
      { name: 'こうのすけ', age: 14 }, { name: 'ことこ', age: 11 }, { name: 'あいく', age: 13 },
      { name: 'けいと', age: 14 }, { name: 'きっぺい', age: 11 }, { name: 'りつき', age: 8 }, { name: 'きお', age: 6 }
    ];
  }

  function fillSamplePlayers() {
    getSampleList().forEach((s, i) => {
      document.getElementById(`p-name-${i}`).value = s.name;
      document.getElementById(`p-age-${i}`).value = s.age;
    });
  }

  function collectPlayersAndGoOrder() {
    resetEventDecks(); stopNavigator(); stopOrderTimer();
    state.players = [];
    for (let i = 0; i < 10; i++) {
      const name = document.getElementById(`p-name-${i}`).value.trim() || `P${i + 1}`;
      const age = Math.max(3, parseInt(document.getElementById(`p-age-${i}`).value, 10) || 10);
      const sel = document.querySelector(`#p-tokens-${i} .token-opt.selected`);
      const tokenId = sel ? parseInt(sel.dataset.tokenId, 10) : (i + 1);
      state.players.push({ id: i, name, age, tokenId, pos: 0, money: 200000, doubleDice: false, copyAura: false, goal: false, orderRoll: null });
    }
    state.phase = 'order';
    showScreen('screen-turn-order');
    setupTurnOrderUI();
  }

  function setupTurnOrderUI() {
    const grid = document.getElementById('order-grid'), descEl = document.getElementById('order-desc');
    const btnRoll = document.getElementById('btn-order-roll'), btnAll = document.getElementById('btn-order-all'), btnStart = document.getElementById('btn-order-start');
    const pool100 = []; for (let k = 1; k <= 100; k++) pool100.push(k);
    const uniqueRolls = shuffleArr(pool100).slice(0, 10);
    let curRollIdx = 0, rollingNow = false;

    btnRoll.classList.remove('hidden'); btnAll.classList.remove('hidden'); btnStart.classList.add('hidden');
    descEl.textContent = '数字が大きい人からスタート！1人ずつサイコロを振ってね！';

    function renderOrderGrid(sortedMode = false) {
      grid.innerHTML = '';
      state.players.forEach((p, idx) => {
        const tk = AssetManager.getTokenInfo(p.tokenId);
        const card = document.createElement('div');
        card.className = 'order-card' + (!sortedMode && idx === curRollIdx ? ' is-active' : '') + (p.orderRoll !== null ? ' is-done' : '');
        const badge = sortedMode ? `<div class="order-rank-badge">${idx === 0 ? '🥇 1番' : idx === 1 ? '🥈 2番' : idx === 2 ? '🥉 3番' : `${idx + 1}番`}</div>` : '';
        card.innerHTML = `${badge}<div class="order-player-row"><span style="display:inline-flex;width:24px;height:24px;border-radius:50%;background:${tk.bg};align-items:center;justify-content:center;">${AssetManager.renderTokenHTML(p.tokenId, 20)}</span><span>${p.name}</span></div><div id="order-val-${idx}" class="order-roll-val">${p.orderRoll !== null ? p.orderRoll : '🎲'}</div>`;
        grid.appendChild(card);
      });
    }

    function updateRollLabel() { if (curRollIdx < state.players.length) btnRoll.textContent = `🎲 ${state.players[curRollIdx].name} のサイコロを振る！`; }

    function finalizeOrderSort() {
      stopOrderTimer();
      state.players.sort((a, b) => b.orderRoll - a.orderRoll);
      state.players.forEach((p, idx) => { p.id = idx; });
      renderOrderGrid(true);
      btnRoll.classList.add('hidden'); btnAll.classList.add('hidden'); btnStart.classList.remove('hidden');
      descEl.textContent = `🎉 順番決定！1番は【${state.players[0].name}】からスタートです！`;
      AssetManager.playSE('fanfare'); AssetManager.triggerFX('confetti');
    }

    btnRoll.onclick = () => {
      if (rollingNow || curRollIdx >= state.players.length) return;
      rollingNow = true;
      const targetIdx = curRollIdx, valEl = document.getElementById(`order-val-${targetIdx}`);
      let ticks = 0;
      orderAnimTimerId = setInterval(() => {
        AssetManager.playSE('dice');
        if (valEl) valEl.textContent = 1 + Math.floor(Math.random() * 100);
        if (++ticks >= 8) {
          stopOrderTimer();
                    state.players[targetIdx].orderRoll = uniqueRolls[targetIdx];
          AssetManager.playSE('step'); curRollIdx++; rollingNow = false;

          if (curRollIdx >= state.players.length) finalizeOrderSort();
          else { renderOrderGrid(false); updateRollLabel(); }
        }
      }, 55);
    };

    btnAll.onclick = () => {
      if (rollingNow) return;
      stopOrderTimer();
      for (let i = curRollIdx; i < state.players.length; i++) state.players[i].orderRoll = uniqueRolls[i];
      curRollIdx = state.players.length; finalizeOrderSort();
    };
    btnStart.onclick = () => { AssetManager.playSE('fanfare'); startStage1Game(); };
    renderOrderGrid(false); updateRollLabel();
  }

  function startStage1Game() {
    generateAllTiles();
    state.phase = 'stage1'; state.turnIdx = 0; state.isBusy = false; state.pendingFollowFromIdx = null; state.zoomOverview = false;
    state.companion = { active: false, type: 'angel', teamIdx: -1, count: 5 };
    showScreen('screen-game'); renderMap(); renderStatusSidebar(); AssetManager.playBGM('stage1'); prepareTurn();
  }

  function shuffleArr(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function generateAllTiles() {
    const tiles = new Array(151);
    tiles[0] = { id: 0, type: 'start', label: 'START', icon: '🚩' };

    const s1First = shuffleArr([...Array(8).fill('plus'), ...Array(4).fill('minus'), ...Array(6).fill('happening'), ...Array(2).fill('again'), ...Array(5).fill('challenge')]);
    const s1Second = shuffleArr([...Array(7).fill('plus'), ...Array(4).fill('minus'), ...Array(6).fill('happening'), ...Array(2).fill('again'), ...Array(5).fill('challenge')]);
    [...s1First, ...s1Second].forEach((tp, idx) => { tiles[idx + 1] = makeTileObj(idx + 1, tp); });

    tiles[50] = { id: 50, type: 'goal', label: 'ST1ゴール', icon: '🏁' };

    const s2aFirst = shuffleArr([...Array(5).fill('plus'), ...Array(5).fill('minus'), ...Array(3).fill('happening'), ...Array(2).fill('challenge'), ...Array(8).fill('invest'), ...Array(1).fill('rest'), ...Array(1).fill('move')]);
    const s2aSecond = shuffleArr([...Array(5).fill('plus'), ...Array(5).fill('minus'), ...Array(2).fill('happening'), ...Array(3).fill('challenge'), ...Array(7).fill('invest'), ...Array(1).fill('rest'), ...Array(2).fill('move')]);
    [...s2aFirst, ...s2aSecond].forEach((tp, idx) => { tiles[51 + idx] = makeTileObj(51 + idx, tp); });

    const s2bFirst = shuffleArr([...Array(7).fill('plus'), ...Array(5).fill('minus'), ...Array(4).fill('happening'), ...Array(5).fill('challenge'), ...Array(2).fill('rest')]);
    const s2bSecond = shuffleArr([...Array(7).fill('plus'), ...Array(4).fill('minus'), ...Array(5).fill('happening'), ...Array(5).fill('challenge'), ...Array(1).fill('rest')]);
    const last4 = shuffleArr(['rest', 'plus', 'minus', 'happening']);
    [...s2bFirst, ...s2bSecond, ...last4].forEach((tp, idx) => { tiles[101 + idx] = makeTileObj(101 + idx, tp); });

    tiles[150] = { id: 150, type: 'goal', label: 'GOAL!', icon: '👑' };

    const cols = 12, gapX = 112, gapY = 115, padX = 90, padY = 90;
    tiles.forEach((t, i) => {
      const row = Math.floor(i / cols);
      let col = i % cols;
      if (row % 2 === 1) col = cols - 1 - col;
      t.x = padX + col * gapX; t.y = padY + row * gapY;
    });
    state.tiles = tiles;
  }

  function makeTileObj(id, type) {
    const map = {
      plus: { label: 'プラス', icon: '💰' }, minus: { label: 'マイナス', icon: '💸' },
      happening: { label: 'ハプニング', icon: '❓' }, again: { label: 'もう1回', icon: '🎲' },
      challenge: { label: 'チャレンジ', icon: '🔥' }, invest: { label: '投資', icon: '📈' },
      rest: { label: '1回休み', icon: '💤' }, move: { label: '±3移動', icon: '💨' }
    };
    const info = map[type] || { label: type, icon: '⬜' };
    return { id, type, label: info.label, icon: info.icon };
  }

  function renderMap() {
    const tilesDiv = document.getElementById('map-tiles'), linesSvg = document.getElementById('map-lines'), world = document.getElementById('map-world');
    tilesDiv.innerHTML = '';
    const maxX = Math.max(...state.tiles.map(t => t.x)) + 120, maxY = Math.max(...state.tiles.map(t => t.y)) + 120;
    world.style.width = `${maxX}px`; world.style.height = `${maxY}px`;
    linesSvg.setAttribute('width', maxX); linesSvg.setAttribute('height', maxY);
    let pathD = '';
    state.tiles.forEach((t, i) => { pathD += (i === 0 ? `M ${t.x} ${t.y} ` : `L ${t.x} ${t.y} `); });
    linesSvg.innerHTML = `<path d="${pathD}" fill="none" stroke="#eab308" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" opacity="0.55" /><path d="${pathD}" fill="none" stroke="#ffffff" stroke-width="4" stroke-dasharray="10 10" stroke-linecap="round" />`;
    state.tiles.forEach(t => {
      const el = document.createElement('div');
      el.className = `map-tile tile-${t.type}`;
      el.style.left = `${t.x}px`; el.style.top = `${t.y}px`;
      el.innerHTML = `<span class="t-num">${t.id === 0 ? '' : t.id}</span><span class="t-icon">${t.icon}</span><span class="t-label">${t.label}</span>`;
      tilesDiv.appendChild(el);
    });
    renderTokens(); updateCamera();
  }

  function renderTokens() {
    const tokDiv = document.getElementById('map-tokens');
    tokDiv.innerHTML = '';
    const units = state.phase === 'stage1' ? state.players : state.teams;
    const posGroups = {};
    units.forEach((u, idx) => { if (!posGroups[u.pos]) posGroups[u.pos] = []; posGroups[u.pos].push({ u, idx }); });
    units.forEach((u, idx) => {
      const tile = state.tiles[u.pos] || state.tiles[0], group = posGroups[u.pos];
      const rankInGroup = group.findIndex(g => g.idx === idx);
      const angle = (rankInGroup / Math.max(1, group.length)) * Math.PI * 2;
      const offsetR = group.length > 1 ? 18 : 0;
      const el = document.createElement('div');
      el.className = 'map-token' + (idx === state.turnIdx ? ' active-turn' : '');
      el.style.left = `${tile.x + Math.cos(angle) * offsetR}px`;
      el.style.top = `${tile.y + Math.sin(angle) * offsetR}px`;
      if (state.phase === 'stage1') {
        const tk = AssetManager.getTokenInfo(u.tokenId);
        el.style.background = tk.bg;
        el.innerHTML = `${AssetManager.renderTokenHTML(u.tokenId, 34)}<span class="token-name-tag">${u.name}</span>`;
      } else {
        const leaderTk = AssetManager.getTokenInfo(u.members[0].tokenId);
        el.style.background = u.color;
        el.innerHTML = `${AssetManager.renderTokenHTML(leaderTk.id, 34)}<span class="token-name-tag">${u.name}</span>`;
      }
      tokDiv.appendChild(el);
    });
  }

  function updateCamera() {
    const vp = document.getElementById('map-viewport'), world = document.getElementById('map-world');
    if (!vp || !world || state.tiles.length === 0) return;
    const vw = vp.clientWidth, vh = vp.clientHeight, ww = parseFloat(world.style.width) || 1400, wh = parseFloat(world.style.height) || 1600;
    if (state.zoomOverview) {
      const scale = Math.min(vw / ww, vh / wh) * 0.94;
      world.style.transform = `translate(${(vw - ww * scale) / 2}px, ${(vh - wh * scale) / 2}px) scale(${scale})`;
      return;
    }
    const units = state.phase === 'stage1' ? state.players : state.teams;
    const cur = units[state.turnIdx];
    const targetTile = cur ? (state.tiles[cur.pos] || state.tiles[0]) : state.tiles[0];
    const scale = 1.05;
    const tx = Math.min(80, Math.max(vw - ww * scale - 80, vw / 2 - targetTile.x * scale));
    const ty = Math.min(80, Math.max(vh - wh * scale - 80, vh / 2 - targetTile.y * scale));
    world.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
  }

  function renderStatusSidebar() {
    const list = document.getElementById('status-list'), title = document.getElementById('sidebar-title');
    list.innerHTML = '';
    if (state.phase === 'stage1') {
      title.textContent = '💰 ステージ1：個人ステータス';
      state.players.forEach((p, idx) => {
        const tk = AssetManager.getTokenInfo(p.tokenId), row = document.createElement('div');
        row.className = 'stat-row' + (idx === state.turnIdx ? ' is-turn' : '') + (p.goal ? ' is-goal' : '');
        row.innerHTML = `<div class="stat-left"><div class="stat-avatar" style="background:${tk.bg};">${AssetManager.renderTokenHTML(p.tokenId, 24)}</div><div style="min-width:0;"><div class="stat-name">${p.name} ${p.goal ? '🏁' : ''}</div><div class="stat-sub">${p.pos}/50マス ${p.doubleDice ? '🎲x2' : ''}${p.copyAura ? '🔮相乗' : ''}</div></div></div><div class="stat-money">${p.money.toLocaleString()}円</div>`;
        list.appendChild(row);
      });
    } else {
      title.textContent = '🚩 ステージ2：チーム状況';
      state.teams.forEach((t, idx) => {
        const card = document.createElement('div');
        card.className = 'team-stat-card' + (idx === state.turnIdx ? ' is-turn' : '');
        card.style.borderLeftWidth = '8px'; card.style.borderLeftColor = t.color;

        let compHtml = '';
        if (state.companion.active && state.companion.teamIdx === idx) {
          const isAng = state.companion.type === 'angel';
          const ico = AssetManager.getCharHTML(isAng ? 'angel' : 'devil', isAng ? '👼' : '😈', 26);
          compHtml = `<div class="companion-banner ${isAng ? 'is-angel' : 'is-devil'}"><span>${ico} ${isAng ? 'エンジェル同伴' : 'デビル同伴'}</span><span style="font-size:13px;">あと ${state.companion.count}回</span></div>`;
        }

        const moneyDisp = t.hideMoney ? '？？？円' : `${t.money.toLocaleString()}円`;
        const stockDisp = t.hideMoney ? '？？？' : `${t.stock.toLocaleString()}円`;
        const coinDisp  = t.hideMoney ? '？？？' : `${t.coin.toLocaleString()}円`;
        const memberPills = t.members.map(m => `<span class="member-pill">${m.name}(${m.age})</span>`).join('');
        card.innerHTML = `${compHtml}<div class="team-stat-head"><span class="team-stat-title" style="color:${t.color};">${t.name} ${t.goalRank ? `👑${t.goalRank}位` : ''}</span><span class="team-stat-money">${moneyDisp}</span></div><div class="team-assets"><span class="asset-tag">📊 株:${stockDisp}</span><span class="asset-tag">🪙 コイン:${coinDisp}</span><span class="asset-tag">📍 ${t.pos}/150</span>${t.restTurns > 0 ? '<span class="asset-tag" style="background:#fee2e2;color:#dc2626;">💤休み</span>' : ''}</div><div class="team-members-tags">${memberPills}</div>`;
        list.appendChild(card);
      });
    }
  }

    function prepareTurn() {
    saveGame();
    state.isBusy = false; renderTokens(); renderStatusSidebar(); updateCamera();

    if (state.phase === 'stage1') {
      const p = state.players[state.turnIdx];
      document.getElementById('stage-badge').textContent = 'ステージ1：個人戦 (1〜50マス)';
      document.getElementById('turn-banner').textContent = `${p.name} の番！`;
      if (p.goal) {
        state.isBusy = true; p.money += 20000; renderStatusSidebar();
        showEventPopup({ type: 'positive', badge: 'ゴール済みボーナス！', icon: '🏁', title: `${p.name} はもうゴールしてる！`, desc: `みんなを応援しながらお祝いボーナスをゲット！（ターンはスキップ）`, effectText: '+20,000円', onOk: () => finishTurn(true) });
        return;
      }
      if (p.copyAura) { p.copyAura = false; renderStatusSidebar(); }
      setupStage1Action(p);
    } else if (state.phase === 'stage2') {
      const t = state.teams[state.turnIdx];
      const inZoneB = t.pos >= 101;
      document.getElementById('stage-badge').textContent = inZoneB ? 'ステージ2 Bゾーン (101〜150マス)' : 'ステージ2 Aゾーン (51〜100マス)';
      document.getElementById('turn-banner').textContent = `${t.name} の番！`;
      if (t.goalRank) {
        state.isBusy = true;
        showEventPopup({ type: 'positive', badge: 'ゴール済み！', icon: '👑', title: `${t.name} は${t.goalRank}位でゴール済み！`, desc: `他のチームのゴールを待っています！（株とコインはまだ動きます）`, effectText: 'スキップ', onOk: () => finishTurn(true) });
        return;
      }
            if (t.restTurns > 0) {
        state.isBusy = true; t.restTurns--; renderStatusSidebar();
        const isCompRest = (state.companion.active && state.companion.teamIdx === state.turnIdx);
        showEventPopup({
          type: 'negative', badge: '1回休み！', icon: '💤',
          title: `${t.name} はお休みタイム…`,
          desc: isCompRest
            ? `このターンはお休みします！（※同伴キャラのカウントは1進みます）`
            : `このターンはお休みして体力を回復します！`,
          effectText: '1回休み',
          onOk: () => finishTurn(false, { restedTurn: true, wasCompOwner: isCompRest })
        });
        return;
      }

      setupStage2Action(t);
    }
  }

  function setupStage1Action(p) {
    const diceDisp = document.getElementById('dice-display'), msg = document.getElementById('action-msg'), btns = document.getElementById('action-buttons');
    diceDisp.textContent = p.doubleDice ? '🎲🎲' : '🎲';
    msg.textContent = p.doubleDice ? `${p.name} の番！今回はサイコロ2個（2〜16）振れるよ！` : `${p.name} の番！サイコロ（1〜8）を振ってね！`;
    btns.innerHTML = `<button id="btn-roll" class="btn-primary btn-roll">🎲 サイコロを振る</button>`;
    document.getElementById('btn-roll').onclick = () => { if (!state.isBusy) rollDiceStage1(p); };
  }

  function setupStage2Action(t) {
    const diceDisp = document.getElementById('dice-display'), msg = document.getElementById('action-msg'), btns = document.getElementById('action-buttons');
    diceDisp.textContent = '🎲';
    msg.textContent = `${t.name}：サイコロ（1〜6）を振ってね！`;
    btns.innerHTML = `<button id="btn-spin-s2" class="btn-primary btn-roll">🎲 サイコロを振る (1〜6)</button>`;
    document.getElementById('btn-spin-s2').onclick = () => { if (!state.isBusy) rollDiceStage2(); };
  }

  function rollDiceStage1(p) {
    state.isBusy = true; const isDouble = p.doubleDice; p.doubleDice = false;
    const disp = document.getElementById('dice-display'); disp.classList.add('rolling');
    document.getElementById('action-buttons').innerHTML = '';
    let ticks = 0;
    const timer = setInterval(() => {
      AssetManager.playSE('dice');
      disp.textContent = isDouble ? `${1 + Math.floor(Math.random() * 8)}+${1 + Math.floor(Math.random() * 8)}` : (1 + Math.floor(Math.random() * 8));
      if (++ticks >= 12) {
        clearInterval(timer); disp.classList.remove('rolling');
        const d1 = 1 + Math.floor(Math.random() * 8), d2 = isDouble ? (1 + Math.floor(Math.random() * 8)) : 0, total = d1 + d2;
        disp.textContent = isDouble ? `${d1}+${d2}=${total}` : total;
        document.getElementById('action-msg').textContent = `${total} が出た！進みます！`;
        moveCurrentUnit(total, true);
      }
    }, 65);
  }

  function rollDiceStage2() {
    state.isBusy = true;
    const disp = document.getElementById('dice-display'); disp.classList.add('rolling');
    document.getElementById('action-buttons').innerHTML = '';
    let ticks = 0;
    const timer = setInterval(() => {
      AssetManager.playSE('dice');
      disp.textContent = 1 + Math.floor(Math.random() * 6);
      if (++ticks >= 11) {
        clearInterval(timer); disp.classList.remove('rolling');
        const result = 1 + Math.floor(Math.random() * 6);
        disp.textContent = result;
        document.getElementById('action-msg').textContent = `${result} が出た！進みます！`;
        moveCurrentUnit(result, true);
      }
    }, 65);
  }

    function moveCurrentUnit(steps, triggerEffectOnStop) {
    const isS1 = state.phase === 'stage1', units = isS1 ? state.players : state.teams, unit = units[state.turnIdx];
    const followOwnerIdx = (isS1 && state.pendingFollowFromIdx !== null && state.pendingFollowFromIdx !== state.turnIdx) ? state.pendingFollowFromIdx : null;
    if (followOwnerIdx !== null) state.pendingFollowFromIdx = null;
    const isCompOwnerOnStart = (!isS1 && state.companion.active && state.companion.teamIdx === state.turnIdx);
    const hasActiveCompElsewhere = (!isS1 && state.companion.active && state.companion.teamIdx !== state.turnIdx && state.companion.teamIdx >= 0);
    let compDestTeamIdx = null;
    let remaining = Math.abs(steps), dir = steps >= 0 ? 1 : -1;

    function stepOnce() {
      if (remaining <= 0) {
        if (followOwnerIdx !== null && steps > 0) {
          const follower = state.players[followOwnerIdx];
          if (follower && !follower.goal) {
            follower.pos = Math.min(50, follower.pos + steps);
            if (follower.pos >= 50) follower.goal = true;
            renderTokens(); renderStatusSidebar();
          }
        }
        if (compDestTeamIdx !== null) state.companion.teamIdx = compDestTeamIdx;
        const turnMeta = { rolledDice: true, wasCompOwner: isCompOwnerOnStart, compDestTeamIdx };
        if (triggerEffectOnStop) handleLandedTile(unit.pos, turnMeta);
        else finishTurn(false, turnMeta);
        return;
      }

      if (isS1) {
        unit.pos = Math.max(0, Math.min(50, unit.pos + dir));
        if (unit.pos >= 50) remaining = 0; else remaining--;
      } else {
        if (dir > 0 && unit.pos >= 150) dir = -1;
        unit.pos = Math.max(50, unit.pos + dir); remaining--;
        if (isCompOwnerOnStart) {
          const met = state.teams.find((o, idx) => idx !== state.turnIdx && !o.goalRank && o.pos === unit.pos);
          if (met) compDestTeamIdx = met.id;
        } else if (hasActiveCompElsewhere) {
          const owner = state.teams[state.companion.teamIdx];
          if (owner && !owner.goalRank && owner.pos === unit.pos) compDestTeamIdx = state.turnIdx;
        }
      }
      AssetManager.playSE('step'); renderTokens(); renderStatusSidebar(); updateCamera();
      setTimeout(stepOnce, 240);
    }
    setTimeout(stepOnce, 250);
  }

  function teleportUnitOnly(unit, targetPos) {
    unit.pos = Math.max(state.phase === 'stage1' ? 0 : 50, Math.min(state.phase === 'stage1' ? 50 : 150, targetPos));
    if (state.phase === 'stage1' && unit.pos >= 50) unit.goal = true;
    renderTokens(); renderStatusSidebar(); updateCamera();
  }

  function handleLandedTile(tileId, turnMeta = {}) {
    const tile = state.tiles[tileId];
    if (!tile) { finishTurn(false, turnMeta); return; }
    if (state.phase === 'stage1') handleStage1Tile(tile);
    else handleStage2Tile(tile, turnMeta);
  }

  function handleStage1Tile(tile) {
    const p = state.players[state.turnIdx];
    if (tile.id >= 50 || tile.type === 'goal') {
      p.pos = 50; p.goal = true; AssetManager.playSE('fanfare'); AssetManager.triggerFX('confetti');
      showEventPopup({ type: 'positive', badge: 'ステージ1 ゴール！', icon: '🏁', title: `${p.name} が50マス目に到着！`, desc: `全員ゴールまで毎ターン +20,000円！`, effectText: 'GOAL! 🏁', onOk: () => finishTurn(true) });
      return;
    }
    switch (tile.type) {
      case 'plus': {
        const amt = (1 + Math.floor(Math.random() * 30)) * 1000, msg = CommentManager.draw('s1_plus');
        applyMoneyS1(p, amt); AssetManager.playSE('plus'); AssetManager.triggerFX('positive');
        showEventPopup({ type: 'positive', badge: 'プラスマス！', icon: '💰', title: `${p.name} ラッキー！`, desc: msg, effectText: `+${amt.toLocaleString()}円`, onOk: () => finishTurn(false) });
        break;
      }
      case 'minus': {
        const amt = (1 + Math.floor(Math.random() * 20)) * 1000, msg = CommentManager.draw('s1_minus');
        applyMoneyS1(p, -amt); AssetManager.playSE('minus'); AssetManager.triggerFX('negative');
        showEventPopup({ type: 'negative', badge: 'マイナスマス…', icon: '💸', title: `${p.name} ショック！`, desc: msg, effectText: `-${amt.toLocaleString()}円`, onOk: () => finishTurn(false) });
        break;
      }
      case 'again': {
        const msg = CommentManager.draw('s1_again'); AssetManager.playSE('plus'); AssetManager.triggerFX('confetti');
        showEventPopup({ type: 'positive', badge: 'もう一度振れるマス！', icon: '🎲', title: `${p.name} もう1回！`, desc: msg, effectText: 'サイコロもう1回！', onOk: () => prepareTurn() });
        break;
      }
      case 'happening': triggerStage1Happening(p); break;
      case 'challenge': runStage1Quiz(p); break;
      default: finishTurn(false);
    }
  }

  function applyMoneyS1(targetPlayer, delta) {
    targetPlayer.money += delta;
    state.players.forEach((o, idx) => { if (idx !== targetPlayer.id && o.copyAura) o.money += delta; });
    renderStatusSidebar();
  }

  function triggerStage1Happening(p) {
    AssetManager.playSE('happening'); AssetManager.triggerFX('confetti');
    const roll = drawFromDeck('s1_happening', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    let title = '', desc = '', eff = '';
    switch (roll) {
      case 0: { const e = Math.random() < 0.5 ? 1000 : 2000; let sum = 0; state.players.forEach(o => { if (o.id !== p.id) { o.money -= e; sum += e; } }); p.money += sum; title = 'みんなからお年玉カンパ！'; desc = `父上＆おかかの代理徴収！他全員から${e.toLocaleString()}円ずつ！`; eff = `+${sum.toLocaleString()}円`; break; }
      case 1: { const lw = [...state.players].filter(x => !x.goal).sort((a, b) => a.pos - b.pos)[0]; if (!lw || lw.id === p.id) { title = 'UMAに連れ去られかけた！'; desc = `自分が最下位だったので耐えた！`; eff = '変化なし'; } else { const tmp = p.pos; teleportUnitOnly(p, lw.pos); teleportUnitOnly(lw, tmp); title = '最下位と場所交換！！'; desc = `最下位の ${lw.name} と場所が入れ替わった！`; eff = `${lw.name} と交換！`; } break; }
      case 2: { const tp = [...state.players.filter(x => !x.goal)].sort((a, b) => b.pos - a.pos)[0]; if (!tp || tp.id === p.id) { title = '別班の秘密ルート！'; desc = `すでに自分が先頭だった！`; eff = 'すでに先頭！'; } else { teleportUnitOnly(p, tp.pos); title = '先頭へ大ワープ！！'; desc = `トップの ${tp.name}（${tp.pos}マス）へワープ！`; eff = `${tp.pos}マスへ！`; } break; }
      case 3: p.doubleDice = true; title = '次回サイコロ2個！！'; desc = `次回サイコロを2つ振れる！`; eff = '次回 🎲×2'; break;
      case 4: state.pendingFollowFromIdx = p.id; title = 'ピノにお散歩で引っ張られる！'; desc = `次の人が進んだ数だけ自分も進む！`; eff = '次の人に相乗り！'; break;
      case 5: p.copyAura = true; title = 'アーニャのテレパシー発動！'; desc = `一巡する間、他の人のプラス・マイナス効果が自分にも！`; eff = '一巡相乗り効果！'; break;
      case 6: state.players.forEach(x => { if (!x.goal) x.pos = Math.max(0, Math.min(49, x.pos + (Math.random() < 0.5 ? 1 : -1))); }); renderTokens(); updateCamera(); title = 'ピノ＆モル＆チャモの大暴走！'; desc = `ゴールしてない全員が1マス前後にズレた！`; eff = '全員±1マスズレ！'; break;
      case 7: p.money += 15000; title = 'ひつじんのまかないサービス！'; desc = `ででが特上ジンギスカンとお小遣いをくれた！`; eff = '+15,000円'; break;
      case 8: { const b = (5 + Math.floor(Math.random() * 20)) * 1000; p.money += b; title = 'おかか＆ひろみちゃんの福引タイム！'; desc = `おみくじを引いて臨時お小遣いゲット！`; eff = `+${b.toLocaleString()}円`; break; }
      default: state.players.forEach(x => { x.money += 3000; }); title = '父上の尺八（奇跡の演奏）！'; desc = `全員が幸せになって3,000円ずつゲット！`; eff = '全員 +3,000円';
    }
    renderStatusSidebar();
    showEventPopup({ type: 'happening', badge: 'ハプニングマス！', icon: '🌀', title, desc, effectText: eff, onOk: () => finishTurn(false) });
  }

  function runStage1Quiz(p) {
    launchMinigame('quiz', { player: p }, (res) => {
      if (res && res.success) {
        p.money += 10000; AssetManager.playSE('plus'); AssetManager.triggerFX('positive');
        showEventPopup({ type: 'positive', badge: 'チャレンジ成功！', icon: '🎉', title: `${p.name} 正解！`, desc: `スピード計算チャレンジクリア！`, effectText: '+10,000円', onOk: () => finishTurn(false) });
      } else {
        p.money -= 5000; AssetManager.playSE('minus'); AssetManager.triggerFX('negative');
        showEventPopup({ type: 'negative', badge: 'チャレンジ失敗…', icon: '💦', title: `${p.name} 残念！`, desc: `時間切れまたは不正解…`, effectText: '-5,000円', onOk: () => finishTurn(false) });
      }
    });
  }

  function handleStage2Tile(tile, turnMeta) {
    const t = state.teams[state.turnIdx];
    const inZoneB = tile.id >= 101;

    if (tile.id === 150 || tile.type === 'goal') {
      t.pos = 150; state.stage2GoalCount++; t.goalRank = state.stage2GoalCount;
      let bonus = t.goalRank === 1 ? 300000 : t.goalRank === 2 ? 100000 : 0;
      t.money += bonus; t.hideMoney = true;

      if (state.stage2GoalCount === 1 && state.companion.active) {
        state.companion.active = false; state.companion.teamIdx = -1;
      }

      AssetManager.playSE('fanfare'); AssetManager.triggerFX('confetti'); renderStatusSidebar();
      showEventPopup({
        type: 'positive', badge: `第${t.goalRank}位 ゴール！！`, icon: '👑',
        title: `${t.name} が150マス目ジャストゴール！`,
        desc: `${bonus > 0 ? `順位特典 +${bonus.toLocaleString()}円 を獲得！` : 'ゴールお疲れさま！'}\n※3チーム全員がゴールするまで所持金は「？？？円」に伏せられます！`,
        effectText: bonus > 0 ? `順位特典 +${bonus.toLocaleString()}円` : 'GOAL!!',
        onOk: () => finishTurn(true, turnMeta)
      });
      return;
    }

    switch (tile.type) {
      case 'plus': {
        const amt = !inZoneB ? Math.floor(Math.random() * 26) * 2000 : 30000 + Math.floor(Math.random() * 11) * 5000;
        const msg = !inZoneB ? (amt === 0 ? CommentManager.draw('s2a_plus_zero') : CommentManager.draw('s2a_plus')) : CommentManager.draw('s2b_plus');
        t.money += amt; renderStatusSidebar(); AssetManager.playSE(amt > 0 ? 'plus' : 'button');
        if (amt > 0) AssetManager.triggerFX('positive');
        showEventPopup({ type: 'positive', badge: amt === 0 ? 'スルーした！' : 'プラスマス！', icon: amt === 0 ? '😅' : '💰', title: `${t.name}`, desc: msg, effectText: `+${amt.toLocaleString()}円`, onOk: () => finishTurn(false, turnMeta) });
        break;
      }
      case 'minus': {
        const amt = !inZoneB ? Math.floor(Math.random() * 16) * 2000 : 10000 + Math.floor(Math.random() * 9) * 5000;
        const msg = !inZoneB ? (amt === 0 ? CommentManager.draw('s2a_minus_zero') : CommentManager.draw('s2a_minus')) : CommentManager.draw('s2b_minus');
        t.money -= amt; renderStatusSidebar(); AssetManager.playSE(amt > 0 ? 'minus' : 'button');
        if (amt > 0) AssetManager.triggerFX('negative');
        showEventPopup({ type: amt === 0 ? 'positive' : 'negative', badge: amt === 0 ? '回避した！' : 'マイナスマス…', icon: amt === 0 ? '😎' : '💸', title: `${t.name}`, desc: msg, effectText: amt === 0 ? '±0円' : `-${amt.toLocaleString()}円`, onOk: () => finishTurn(false, turnMeta) });
        break;
      }
      case 'rest':
        t.restTurns += 1; renderStatusSidebar(); AssetManager.playSE('minus');
        showEventPopup({ type: 'negative', badge: '1回休みマス！', icon: '💤', title: `${t.name} お昼寝タイム`, desc: `勝浦の温泉が気持ちよすぎて爆睡！次のターンは1回休み！`, effectText: '次回1回休み', onOk: () => finishTurn(false, turnMeta) });
        break;
      case 'move': {
        const d = [-3, -2, -1, 1, 2, 3][Math.floor(Math.random() * 6)];
        AssetManager.playSE('happening');
        showEventPopup({ type: 'happening', badge: '移動マス！', icon: d > 0 ? '🚀' : '🔙', title: `${d > 0 ? d + 'マス進む' : Math.abs(d) + 'マス戻る'}！`, desc: `(※移動先の効果・擦り付けは発動しません)`, effectText: `${d > 0 ? '+' : ''}${d}マス`, onOk: () => { teleportUnitOnly(t, Math.min(149, Math.max(50, t.pos + d))); finishTurn(false, turnMeta); } });
        break;
      }
      case 'invest': openInvestModal(t, turnMeta); break;
      case 'happening': if (!inZoneB) triggerStage2AHappening(t, turnMeta); else triggerStage2BHappening(t, turnMeta); break;
      case 'challenge': triggerStage2Challenge(t, inZoneB, turnMeta); break;
      default: finishTurn(false, turnMeta);
    }
  }

  function openInvestModal(t, turnMeta) {
    const modal = document.getElementById('modal-invest');
    if (t.money < 20000) {
      AssetManager.playSE('button');
      showEventPopup({ type: 'negative', badge: '投資マス', icon: '📈', title: `${t.name} 資金不足…`, desc: `20,000円に満たないため購入しませんでした！`, effectText: '購入せず', onOk: () => finishTurn(false, turnMeta) });
      return;
    }
    document.getElementById('invest-team-info').textContent = t.hideMoney ? `${t.name} の資金：？？？円` : `${t.name} の資金：${t.money.toLocaleString()}円（株:${t.stock.toLocaleString()}円 / コイン:${t.coin.toLocaleString()}円）`;
    modal.classList.remove('hidden');
    document.getElementById('btn-buy-stock').onclick = () => { modal.classList.add('hidden'); t.money -= 20000; t.stock += 20000; AssetManager.playSE('plus'); renderStatusSidebar(); finishTurn(false, turnMeta); };
    document.getElementById('btn-buy-coin').onclick = () => { modal.classList.add('hidden'); t.money -= 20000; t.coin += 20000; AssetManager.playSE('plus'); renderStatusSidebar(); finishTurn(false, turnMeta); };
    document.getElementById('btn-buy-none').onclick = () => { modal.classList.add('hidden'); AssetManager.playSE('button'); finishTurn(false, turnMeta); };
  }

  function triggerStage2AHappening(t, turnMeta) {
    AssetManager.playSE('happening'); AssetManager.triggerFX('confetti');
    const roll = drawFromDeck('s2a_happening', [0, 1, 2, 3, 4, 5, 6, 7, 8]);
    let title = '', desc = '', eff = '';
    switch (roll) {
      case 0: { const e = Math.random() < 0.5 ? 10000 : 20000; let sum = 0; state.teams.forEach(o => { if (o.id !== t.id) { o.money -= e; sum += e; } }); t.money += sum; title = '大和田連合の徴収タイム！'; desc = `他チームから${e.toLocaleString()}円ずつカンパしてもらった！`; eff = `+${sum.toLocaleString()}円`; break; }
      case 1: { const e = Math.random() < 0.5 ? 5000 : 15000; let sum = 0; state.teams.forEach(o => { if (o.id !== t.id) { o.money -= e; sum += e; } }); t.money -= sum; title = '勝浦ホテルで羽目を外した！'; desc = `他チームに${e.toLocaleString()}円ずつお詫び支払い…`; eff = `-${sum.toLocaleString()}円`; break; }
      case 2: { const tp = [...state.teams.filter(o => !o.goalRank)].sort((a, b) => b.pos - a.pos)[0]; if (!tp || tp.id === t.id) { title = 'ピノの落とし穴トラップ！'; desc = `自分が先頭だったので避けた！`; eff = '効果なし'; } else { teleportUnitOnly(tp, Math.max(50, tp.pos - 5)); title = '先頭チームを5マス戻す！'; desc = `${tp.name} が5マス後退！`; eff = `${tp.name} -5マス`; } break; }
      case 3: { const rc = [...state.teams].sort((a, b) => b.money - a.money)[0]; if (!rc || rc.id === t.id) { title = '別班の資金強奪！'; desc = `自分がトップだったため中止！`; eff = '効果なし'; } else { rc.money -= 30000; t.money += 30000; title = 'VIVANT別班の資金回収！'; desc = `${rc.name} から30,000円を奪った！`; eff = `${rc.name} から+30,000円`; } break; }
      case 4: { const nt = state.teams[(state.turnIdx + 1) % state.teams.length]; nt.restTurns += 1; title = 'あまちゃんの天然トラップ！'; desc = `次の ${nt.name} が1回休み！`; eff = `${nt.name} 1回休み`; break; }
      case 5: t.coin += 10000; title = 'ミホコイン採掘成功！'; desc = `ミホコインを10,000円分ゲット！`; eff = 'コイン+10,000円分'; break;
      case 6: t.stock += 10000; title = '一邦株の株主優待！'; desc = `一邦株を10,000円分プレゼント！`; eff = '株+10,000円分'; break;
      case 7: { const pr = [...state.teams].sort((a, b) => a.money - b.money)[0]; if (!pr || pr.id === t.id) { title = '助け合いお正月ボーナス！'; desc = `自分が最下位だったのでセーフ！`; eff = 'セーフ！'; } else { t.money -= 10000; pr.money += 10000; title = '困った時はお互い様！'; desc = `最下位の ${pr.name} に10,000円プレゼント！`; eff = `${pr.name} へ10,000円`; } break; }
      default: { let sum = 0; state.teams.forEach(o => { if (o.id !== t.id) { o.money -= 5000; sum += 5000; } }); t.money += sum; title = 'ダンス＆和太鼓フィーバー！'; desc = `他チームから5,000円ずつご祝儀！`; eff = `+${sum.toLocaleString()}円`; }
    }
    renderStatusSidebar();
    showEventPopup({ type: 'happening', badge: 'ハプニングマス！', icon: '🌀', title, desc, effectText: eff, onOk: () => finishTurn(false, turnMeta) });
  }

  function triggerStage2BHappening(t, turnMeta) {
    AssetManager.playSE('happening'); AssetManager.triggerFX('confetti');
    const roll = drawFromDeck('s2b_happening', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    let title = '', desc = '', eff = '';
    switch (roll) {
      case 0: t.stock = Math.round(t.stock * 1.1); title = '一邦株が10%上昇！'; desc = `持ち株10%アップ！`; eff = `株 +10%`; break;
      case 1: t.stock = Math.round(t.stock * 0.95); title = '一邦株が5%下落…'; desc = `持ち株5%ダウン！`; eff = `株 -5%`; break;
      case 2: t.stock = Math.round(t.stock * 1.2); title = '一邦株が20%急騰！！'; desc = `持ち株20%アップ！`; eff = `株 +20%`; break;
      case 3: t.coin = Math.round(t.coin * 1.2); title = 'ミホコインが20%上昇！'; desc = `持ちコイン20%アップ！`; eff = `コイン +20%`; break;
      case 4: t.coin = Math.round(t.coin * 1.4); title = 'ミホコインが40%大爆発！！'; desc = `持ちコイン40%アップ！`; eff = `コイン +40%`; break;
      case 5: t.coin = Math.round(t.coin * 0.9); title = 'ミホコインが10%下落…'; desc = `持ちコイン10%ダウン！`; eff = `コイン -10%`; break;
      case 6: { let sum = 0; state.teams.forEach(o => { if (o.id !== t.id) { o.money -= 30000; sum += 30000; } }); t.money += sum; title = '全チームから30,000円ずつ徴収！'; desc = `他全チームから30,000円ずつ貰った！`; eff = `+${sum.toLocaleString()}円`; break; }
      case 7: { let sum = 0; state.teams.forEach(o => { if (o.id !== t.id) { o.money -= 20000; sum += 20000; } }); t.money -= sum; title = '全チームに20,000円ずつお支払い！'; desc = `勝浦ホテルの大宴会代を負担！`; eff = `-${sum.toLocaleString()}円`; break; }
      case 8: { const tp = [...state.teams.filter(o => !o.goalRank)].sort((a, b) => b.pos - a.pos)[0] || t; tp.restTurns += 1; title = '先頭チームが1回休み！'; desc = `現在先頭の ${tp.name} が1回休み！`; eff = `${tp.name} 1回休み`; break; }
      case 9: { let got = 0; state.teams.forEach(o => { if (o.id !== t.id && o.stock >= 5000) { o.stock -= 5000; got += 5000; } }); t.stock += got; title = '全チームから一邦株を5,000円ずつ買収！'; desc = `合計${got.toLocaleString()}円分の株を吸収！`; eff = `株 +${got.toLocaleString()}円分`; break; }
      default: { let got = 0; state.teams.forEach(o => { if (o.id !== t.id && o.coin >= 5000) { o.coin -= 5000; got += 5000; } }); t.coin += got; title = '全チームからコインを5,000円ずつ吸収！'; desc = `合計${got.toLocaleString()}円分ゲット！`; eff = `コイン +${got.toLocaleString()}円分`; }
    }
    renderStatusSidebar();
    showEventPopup({ type: 'happening', badge: 'Bゾーン・ハプニング！', icon: '⚡', title, desc, effectText: eff, onOk: () => finishTurn(false, turnMeta) });
  }

    // ★単体チャレンジマス
  function triggerStage2Challenge(t, inZoneB, turnMeta) {
    const isSpecial = Math.random() < 0.4;
    let chosen;
    if (isSpecial) {
      chosen = drawFromDeck('mg_solo_special', ['draw', 'shout_ai', 'hint_ai']);
            } else {
      chosen = inZoneB
        ? drawFromDeck('mg_solo_b', ['stack', 'bowling', 'baseball', 'jingisukan'])
        : drawFromDeck('mg_solo_a', ['stack', 'bowling', 'baseball']);
    }



    launchMinigame(chosen, { team: t, hardMode: inZoneB }, (res) => {
      const reward = (res && res.reward) ? res.reward : 0;
      if (res && res.success && reward > 0) {
        t.money += reward; renderStatusSidebar();
        AssetManager.playSE('fanfare'); AssetManager.triggerFX('confetti');
        showEventPopup({ type: 'positive', badge: 'チャレンジクリア！', icon: '🏆', title: `${t.name} やったね！！`, desc: res.message || `見事クリアしました！`, effectText: `+${reward.toLocaleString()}円`, onOk: () => finishTurn(false, turnMeta) });
      } else {
        AssetManager.playSE('minus');
        showEventPopup({ type: 'negative', badge: 'チャレンジ失敗…', icon: '💦', title: `${t.name} おしい！`, desc: (res && res.message) || `今回は惜しくも失敗！`, effectText: '+0円', onOk: () => finishTurn(false, turnMeta) });
      }
    });
  }

    function finishTurn(skipSudden = false, turnMeta = {}) {
    if (state.phase === 'stage1') {
      if (state.players.every(p => p.goal)) { goToTeamDrawScreen(); return; }
      state.turnIdx = (state.turnIdx + 1) % state.players.length; prepareTurn(); return;
    }

    if (state.phase === 'stage2') {
      if (state.teams.every(t => t.goalRank > 0)) { finishGameAndShowResult(); return; }

      if (state.companion.active && (turnMeta.rolledDice || turnMeta.restedTurn)) {
        if (turnMeta.compDestTeamIdx !== null && turnMeta.compDestTeamIdx !== undefined) {
          const destTeam = state.teams[turnMeta.compDestTeamIdx];
          const isAng = state.companion.type === 'angel';
          const actionLabel = turnMeta.wasCompOwner ? '擦り付け・移動！' : 'すれ違い奪取！';
          renderStatusSidebar(); AssetManager.playSE('happening');
          showEventPopup({
            type: 'happening',
            badge: isAng ? `👼 エンジェル${actionLabel}` : `😈 デビル${actionLabel}`,
            icon: AssetManager.getCharHTML(isAng ? 'angel' : 'devil', isAng ? '👼' : '😈', 68),
            title: `${destTeam.name} に${isAng ? 'エンジェル' : 'デビル'}が移った！`,
            desc: `すれ違いにより、残りカウント「${state.companion.count}」のまま ${destTeam.name} へ移動しました！`,
            effectText: `残り ${state.companion.count}回`,
            onOk: () => proceedToSuddenCheck(skipSudden)
          });
          return;
        } else if (turnMeta.wasCompOwner) {
          state.companion.count = Math.max(0, state.companion.count - 1);
          renderStatusSidebar();
          if (state.companion.count === 0) {
            runCompanionRouletteEvent(() => proceedToSuddenCheck(skipSudden));
            return;
          }
        }
      }
      proceedToSuddenCheck(skipSudden);
    }
  }

  function proceedToSuddenCheck(skipSudden) {
    if (state.teams.every(t => t.goalRank > 0)) { finishGameAndShowResult(); return; }
    const curTeam = state.teams[state.turnIdx];
    if (!skipSudden && !curTeam.goalRank && Math.random() < 0.25) {
      const battleRatio = curTeam.pos >= 101 ? 0.60 : 0.72;
      if (Math.random() < battleRatio) {
        triggerSuddenBattleOnly();
      } else {
        triggerSuddenNonBattleEvent(curTeam.pos >= 101);
      }
      return;
    }
    state.turnIdx = (state.turnIdx + 1) % state.teams.length;
    prepareTurn();
  }

  function advanceAfterSuddenEvent() {
    if (state.teams.every(t => t.goalRank > 0)) { finishGameAndShowResult(); return; }
    state.turnIdx = (state.turnIdx + 1) % state.teams.length;
    prepareTurn();
  }

  function runCompanionDrawRoulette(onDone) {
    if (state.stage2GoalCount > 0) { if (onDone) onDone(); return; }
    const modal = document.getElementById('modal-angel-devil'), card = document.getElementById('ad-card');
    const badge = document.getElementById('ad-badge'), icon = document.getElementById('ad-icon');
    const title = document.getElementById('ad-title'), desc = document.getElementById('ad-desc'), box = document.getElementById('ad-roulette-box');
    const spinBtn = document.getElementById('ad-btn-spin'), okBtn = document.getElementById('ad-btn-ok');

    card.className = 'event-card fx-happening';
    badge.textContent = '✨ 同伴キャラ抽選会！'; badge.style.background = '#7c3aed';
    icon.innerHTML = `${AssetManager.getCharHTML('angel', '👼', 54)} ❓ ${AssetManager.getCharHTML('devil', '😈', 54)}`;
    title.textContent = 'エンジェル or デビル、誰に付く！？';
    desc.textContent = '前回のチームも含む全3チームからランダムで同伴チーム＆種類が決定！';
    box.textContent = '🎲 ボタンを押して抽選！';
    spinBtn.textContent = '🎰 同伴ルーレットを回す！';
    spinBtn.classList.remove('hidden'); okBtn.classList.add('hidden'); modal.classList.remove('hidden');

    spinBtn.onclick = () => {
      spinBtn.classList.add('hidden');
      let ticks = 0;
      const timer = setInterval(() => {
        AssetManager.playSE('dice');
        box.textContent = `${Math.random() < 0.5 ? '👼エンジェル' : '😈デビル'} → ${state.teams[Math.floor(Math.random() * 3)].name}`;
        if (++ticks >= 14) {
          clearInterval(timer);
                    const chosenTeamIdx = Math.floor(Math.random() * state.teams.length);
          const chosenType = Math.random() < 0.5 ? 'angel' : 'devil';
          const initCount = 3 + Math.floor(Math.random() * 2);
          state.companion = { active: true, type: chosenType, teamIdx: chosenTeamIdx, count: initCount };
          const isAng = chosenType === 'angel';
          card.className = `event-card ${isAng ? 'fx-angel' : 'fx-devil'}`;
          icon.innerHTML = AssetManager.getCharHTML(chosenType, isAng ? '👼' : '😈', 76);
          title.textContent = `${state.teams[chosenTeamIdx].name} に決定！！`;
          desc.textContent = isAng ? `カウント0で持ち現金の5〜20%が最大3倍になる大天使！` : `カウント0で強制ギャンブルの小悪魔！すれ違って擦り付けろ！`;
          box.textContent = `${isAng ? '👼 エンジェル' : '😈 デビル'} × ${state.teams[chosenTeamIdx].name}（${initCount}回）`;

          AssetManager.playSE(isAng ? 'fanfare' : 'alert'); renderStatusSidebar();
          okBtn.textContent = 'OK！ゲームへ'; okBtn.classList.remove('hidden');
          okBtn.onclick = () => { AssetManager.playSE('button'); modal.classList.add('hidden'); if (onDone) onDone(); };
        }
      }, 75);
    };
  }

  function runCompanionRouletteEvent(onDone) {
    const t = state.teams[state.companion.teamIdx], isAng = state.companion.type === 'angel';
    const modal = document.getElementById('modal-angel-devil'), card = document.getElementById('ad-card');
    const badge = document.getElementById('ad-badge'), icon = document.getElementById('ad-icon');
    const title = document.getElementById('ad-title'), desc = document.getElementById('ad-desc'), box = document.getElementById('ad-roulette-box');
    const spinBtn = document.getElementById('ad-btn-spin'), okBtn = document.getElementById('ad-btn-ok');

    card.className = `event-card ${isAng ? 'fx-angel' : 'fx-devil'}`;
    badge.textContent = isAng ? '👼 エンジェル・イベント発動！' : '😈 デビル・イベント発動！';
    badge.style.background = isAng ? '#ca8a04' : '#7e22ce';
    icon.innerHTML = AssetManager.getCharHTML(isAng ? 'angel' : 'devil', isAng ? '👼' : '😈', 76);
    title.textContent = `${t.name} の運命ルーレット！`;
    desc.textContent = isAng
      ? `持ち現金の 5%・10%・20% を賭けて、3倍(20%) / 2倍(40%) / 1倍(20%) / 0倍(20%)！`
      : `持ち現金の 5%・10%・20% を賭けて、2倍(20%) / 0.5倍(40%) / 1倍(20%) / 0倍(20%)！`;
    box.textContent = '運命のルーレットを回そう！';
    spinBtn.textContent = '🎰 賭け金＆倍率ルーレット！';
    spinBtn.classList.remove('hidden'); okBtn.classList.add('hidden'); modal.classList.remove('hidden');
    AssetManager.playSE('alert');

    spinBtn.onclick = () => {
      spinBtn.classList.add('hidden');
      const finalPct = [5, 10, 20][Math.floor(Math.random() * 3)];
      const r = Math.random();
      let finalMult = 1;
      if (isAng) finalMult = r < 0.20 ? 3 : r < 0.60 ? 2 : r < 0.80 ? 1 : 0;
      else finalMult = r < 0.20 ? 2 : r < 0.60 ? 0.5 : r < 0.80 ? 1 : 0;

      let ticks = 0;
      const multSample = isAng ? [3, 2, 1, 0] : [2, 0.5, 1, 0];
      const timer = setInterval(() => {
        AssetManager.playSE('dice');
        box.textContent = `賭け:${[5, 10, 20][Math.floor(Math.random() * 3)]}% × ${multSample[Math.floor(Math.random() * 4)]}倍！`;
        if (++ticks >= 16) {
          clearInterval(timer);
          const safeCash = Math.max(0, t.money);
          const betAmt = Math.round(safeCash * (finalPct / 100));
          const returnAmt = Math.round(betAmt * finalMult);
          const diff = returnAmt - betAmt;
          t.money += diff; renderStatusSidebar();
          box.textContent = `賭け:${finalPct}% (${betAmt.toLocaleString()}円) × ${finalMult}倍 ＝ ${diff >= 0 ? '+' : ''}${diff.toLocaleString()}円！`;
          AssetManager.playSE(diff > 0 ? 'fanfare' : diff < 0 ? 'minus' : 'button');
          if (diff > 0) AssetManager.triggerFX('positive');
          okBtn.textContent = '次へ（次の同伴チーム抽選）'; okBtn.classList.remove('hidden');
          okBtn.onclick = () => { AssetManager.playSE('button'); modal.classList.add('hidden'); runCompanionDrawRoulette(onDone); };
        }
      }, 75);
    };
  }

  // ★突発対抗ミニゲーム（ハンドベル・サバイバル脱落戦も参戦！）
          function triggerSuddenBattleOnly() {
    AssetManager.playSE('alert'); AssetManager.triggerFX('confetti');
    const isSpecial = Math.random() < 0.42;
                const battleKey = isSpecial
      ? drawFromDeck('sudden_ai_battles', ['battle_draw', 'battle_monomane', 'rep_draw', 'rep_monomane'])
      : drawFromDeck('sudden_nonai_battles', ['battle_bowling', 'battle_stack', 'battle_jingisukan', 'battle_timer', 'rep_timer']);



    if (battleKey === 'rep_timer') {
      showEventPopup({ type: 'sudden', badge: '⚔️ 代表者1名・一騎打ち！', icon: '⏱️', title: '代表者対決【体内時計ストップタイマー】！', desc: '各チーム代表1名が出場！一番誤差が小さい代表が優勝！（1位+10万円 / 2位+5万円）', effectText: '1位+10万円 / 2位+5万円', onOk: () => openRepSelectModal('timer_battle', '代表者・体内時計対決', '⏱️') });
    } else if (battleKey === 'rep_draw') {
      showEventPopup({ type: 'sudden', badge: '⚔️ 代表者1名・AI一騎打ち！', icon: '🎨', title: '代表者対決【10秒AIお絵描き】！', desc: '各チーム代表1名が10秒で描き切り、AIハヤトが順位判定！（1位+10万円 / 2位+5万円）', effectText: '1位+10万円 / 2位+5万円', onOk: () => openRepSelectModal('draw_battle_team', '代表者・10秒お絵描き対決', '🎨') });
    } else if (battleKey === 'rep_monomane') {
      showEventPopup({ type: 'sudden', badge: '⚔️ 代表者1名・AI一騎打ち！', icon: '🎭', title: '代表者対決【無茶振りモノマネ一騎打ち】！', desc: '各チーム代表1名が5秒全力モノマネ！AIハヤトが順位判定！（1位+10万円 / 2位+5万円）', effectText: '1位+10万円 / 2位+5万円', onOk: () => openRepSelectModal('monomane_ai', '代表者・モノマネ対決', '🎭') });
    } else if (battleKey === 'battle_timer') {
      showEventPopup({
        type: 'sudden', badge: '🚨 突発チーム対抗バトル！', icon: '⏱️',
        title: 'チーム対抗【体内時計ストップタイマー】！',
        desc: '5〜15秒の目標タイムを感覚で止めろ！平均誤差が小さいチームが優勝！（1位+10万円 / 2位+5万円）',
        effectText: '1位+10万円 / 2位+5万円',
        onOk: () => runTimerBattle()
      });
    } else if (battleKey === 'battle_draw') {
      showEventPopup({ type: 'sudden', badge: '🚨 突発 AI対抗バトル！', icon: '🎨', title: 'チーム対抗【ローテーションAIお絵描き】！', desc: '交代でリレー描画しAIハヤトが順位判定！（1位+10万円 / 2位+5万円）', effectText: '1位+10万円 / 2位+5万円', onOk: () => runDrawTeamBattle() });
    } else if (battleKey === 'battle_monomane') {

      showEventPopup({ type: 'sudden', badge: '🚨 突発 AI対抗バトル！', icon: '🎭', title: 'チーム対抗【無茶振りモノマネ対決】！', desc: '全チーム別のお題を5秒録音！AIハヤトがツンデレ採点！（1位+10万円 / 2位+5万円）', effectText: '1位+10万円 / 2位+5万円', onOk: () => runMonomaneBattle() });
    } else if (battleKey === 'battle_bowling') {
      showEventPopup({ type: 'sudden', badge: '🚨 突発チーム対抗バトル！', icon: '🎳', title: 'チーム対抗【3F・15ピンボウリング】！', desc: '1Fごとに交代で3F勝負！（1位+10万円 / 2位+5万円）', effectText: '1位+10万円 / 2位+5万円', onOk: () => runBowlingBattle() });
    } else if (battleKey === 'battle_rope') {
      showEventPopup({ type: 'sudden', badge: '🚨 突発チーム対抗バトル！', icon: '➰', title: 'チーム対抗【大縄跳び・2回合計勝負】！', desc: '計2回の合計回数勝負！（1位+10万円 / 2位+5万円）', effectText: '1位+10万円 / 2位+5万円', onOk: () => runRopeBattle() });
    } else if (battleKey === 'battle_stack') {
      showEventPopup({ type: 'sudden', badge: '🚨 突発チーム対抗バトル！', icon: '🐕', title: 'チーム対抗【ピノ・サドンデス・タワー】！', desc: '落としたチームは0円、生き残り2チームに+50,000円ずつ！', effectText: '生き残り2チーム +5万円', onOk: () => runStackBattle() });
    } else {
      showEventPopup({ type: 'sudden', badge: '🚨 突発チーム対抗バトル！', icon: '🐑', title: 'チーム対抗【ひつじん注文暗記サバイバル】！', desc: '2チームが間違えるまでサバイバル！（1位+10万円 / 2位+5万円）', effectText: '1位+10万円 / 2位+5万円', onOk: () => runJingisukanBattle() });
    }
  }

    function triggerSuddenNonBattleEvent(inZoneB) {
    AssetManager.playSE('alert'); AssetManager.triggerFX('confetti');
    const poolA = ['cash_plus30k', 'cash_plus20k', 'cash_minus20k'];
    const poolB = ['stock_up10', 'stock_up20', 'stock_down10', 'coin_up10', 'coin_up30', 'coin_down20', 'cash_plus30k', 'cash_plus20k', 'cash_minus20k', 'angel_rescue', 'robin_hood'];
    if (state.stage2GoalCount === 0 && !state.tradeDone) {
      poolA.push('member_trade');
      poolB.push('member_trade');
    }

    let evtKey = inZoneB ? drawFromDeck('sudden_b_nb', poolB) : drawFromDeck('sudden_a_nb', poolA);
    if (evtKey === 'member_trade' && (state.stage2GoalCount > 0 || state.tradeDone)) {
      evtKey = 'cash_plus30k';
    }

    let title = '', desc = '', eff = '', icon = '📢';
    switch (evtKey) {
      case 'member_trade': {
        state.tradeDone = true;
        const picks = state.teams.map(t => {
          const idx = 1 + Math.floor(Math.random() * (t.members.length - 1));
          return t.members.splice(idx, 1)[0];
        });
        state.teams[0].members.push(picks[2]);
        state.teams[1].members.push(picks[0]);
        state.teams[2].members.push(picks[1]);
        title = '【緊急電撃トレード】メンバー1名ずつ移籍！';
        desc = `${picks[0].name} → ${state.teams[1].name}へ！\n${picks[1].name} → ${state.teams[2].name}へ！\n${picks[2].name} → ${state.teams[0].name}へ！`;
        eff = '電撃トレード成立！';
        icon = '🔄';
        break;
      }
            case 'angel_rescue': {
        const active = state.teams.filter(t => !t.goalRank);
        const lastPosTeam = [...active].sort((a, b) => a.pos - b.pos)[0] || state.teams[0];
        const initCount = 3 + Math.floor(Math.random() * 2);
        state.companion = { active: true, type: 'angel', teamIdx: lastPosTeam.id, count: initCount };
        title = '【逆転救済】最下位にエンジェル降臨！！';
        desc = `現在位置（${lastPosTeam.pos}マス）が最下位の ${lastPosTeam.name} に大天使が${initCount}ターン同伴します！`;
        eff = `${lastPosTeam.name} に👼降臨！`;
        icon = '👼';
        break;
      }

      case 'robin_hood': {
        const openTeams = state.teams.filter(t => !t.hideMoney);
        if (openTeams.length >= 2) {
          const byAsset = [...openTeams].sort((a, b) => (b.money + b.stock + b.coin) - (a.money + a.stock + a.coin));
          const richest = byAsset[0], poorest = byAsset[byAsset.length - 1];
          const gift = Math.max(10000, Math.round(Math.max(0, richest.money) * 0.10 / 1000) * 1000);
          richest.money -= gift; poorest.money += gift;
          title = '【義賊イベント】トップから最下位へお年玉支援！';
          desc = `総資産1位の ${richest.name} から最下位の ${poorest.name} へ現金10%が贈られました！`;
          eff = `${poorest.name} +${gift.toLocaleString()}円`;
          icon = '🦸';
        } else {
          state.teams.forEach(t => t.money += 30000);
          title = '【緊急お年玉】父上＆おかか大盤振る舞い！';
          desc = `全チームに30,000円ずつプレゼント！`;
          eff = '全チーム +30,000円';
        }
        break;
      }
      case 'stock_up10': state.teams.forEach(t => t.stock = Math.round(t.stock * 1.1)); title = '【速報】一邦株が10%上昇！'; desc = `全チームの持ち株が10%上昇！`; eff = '全チーム 株+10%'; break;
      case 'stock_up20': state.teams.forEach(t => t.stock = Math.round(t.stock * 1.2)); title = '【速報】NVIDIA大爆発で一邦株+20%！'; desc = `全チームの一邦株が20%急上昇！`; eff = '全チーム 株+20%'; break;
      case 'stock_down10': state.teams.forEach(t => t.stock = Math.round(t.stock * 0.9)); title = '【速報】テントの陰謀！？一邦株-10%'; desc = `全チームの一邦株が10%下落…`; eff = '全チーム 株-10%'; break;
      case 'coin_up10': state.teams.forEach(t => t.coin = Math.round(t.coin * 1.1)); title = '【速報】ミホコインが10%上昇！'; desc = `全チームのコインが10%上昇！`; eff = '全チーム コイン+10%'; break;
      case 'coin_up30': state.teams.forEach(t => t.coin = Math.round(t.coin * 1.3)); title = '【速報】ブルーウォーカー絶賛！コイン+30%'; desc = `全チームのコインが30%上昇！`; eff = '全チーム コイン+30%'; break;
      case 'coin_down20': state.teams.forEach(t => t.coin = Math.round(t.coin * 0.8)); title = '【速報】ミホコイン20%大暴落…'; desc = `全チームのコインが20%ダウン！`; eff = '全チーム コイン-20%'; break;
      case 'cash_plus30k': state.teams.forEach(t => t.money += 30000); title = '【緊急お年玉】父上＆おかか大盤振る舞い！'; desc = `全チームに30,000円ずつプレゼント！`; eff = '全チーム +30,000円'; break;
      case 'cash_plus20k': state.teams.forEach(t => t.money += 20000); title = '【臨時ボーナス】ひつじん大感謝祭！'; desc = `全チームに20,000円ずつお年玉ボーナス！`; eff = '全チーム +20,000円'; break;
      default: state.teams.forEach(t => t.money -= 20000); title = '【緊急お詫び】勝浦ホテルの枕投げ事件！'; desc = `全チーム20,000円ずつ弁償！`; eff = '全チーム -20,000円';
    }
    renderStatusSidebar();
    showEventPopup({ type: 'sudden', badge: '🚨 突発イベント発生！', icon, title, desc, effectText: eff, onOk: () => advanceAfterSuddenEvent() });
  }


  function awardRankedBattle(scoresList, gameTitle) {
    const sorted = [...scoresList].sort((a, b) => b.score - a.score);
    const uniq = [...new Set(sorted.map(s => s.score))];
    const lines = [];
    sorted.forEach(s => {
      let prize = s.score === uniq[0] ? 100000 : (uniq.length >= 2 && s.score === uniq[1]) ? 50000 : 0;
      s.team.money += prize; lines.push(`${s.team.name}: ${s.score}点 (+${prize.toLocaleString()}円)`);
    });
    renderStatusSidebar(); AssetManager.playSE('fanfare'); AssetManager.triggerFX('confetti');
    showEventPopup({ type: 'happening', badge: `🏆 ${gameTitle} 結果発表！`, icon: '🏆', title: `1位は ${sorted[0].team.name}！`, desc: lines.join(' ／ '), effectText: '1位+10万円 / 2位+5万円', onOk: () => advanceAfterSuddenEvent() });
  }

  function finishRankingBattle(res, title, icon) {
    const ranking = (res && res.ranking) || state.teams;
    ranking[0].money += 100000;
    if (ranking[1]) ranking[1].money += 50000;
    renderStatusSidebar(); AssetManager.playSE('fanfare'); AssetManager.triggerFX('confetti');
    showEventPopup({
      type: 'happening', badge: `🏆 ${title} 結果発表！`, icon,
      title: `1位は ${ranking[0].name}！！`,
      desc: `${res.comment ? `AIハヤト「${res.comment}」\n` : ''}1位 ${ranking[0].name}(+10万円) / 2位 ${ranking[1]?.name || ''}(+5万円) / 3位 ${ranking[2]?.name || ''}(0円)`,
      effectText: `1位 +100,000円！`, onOk: () => advanceAfterSuddenEvent()
    });
  }

    function runBowlingBattle() { launchMinigame('bowling', { battleTeams: state.teams }, (res) => awardRankedBattle((res && res.scores) || state.teams.map(t => ({ team: t, score: 0 })), '対抗ボウリング')); }

  function runRopeBattle() {
    const totals = state.teams.map(t => ({ team: t, score: 0 })); let step = 0;
    function next() {
      if (step >= 6) { awardRankedBattle(totals, '対抗大縄跳び(2回合計)'); return; }
      const tIdx = step % 3, rn = Math.floor(step / 3) + 1, curT = state.teams[tIdx];
      showEventPopup({ type: 'sudden', badge: `大縄跳び ${rn}巡目`, icon: '➰', title: `${curT.name} の ${rn}回目！`, desc: `合計:${totals[tIdx].score}回`, effectText: `${rn}回目`, onOk: () => {
        launchMinigame('rope', { team: curT, hardMode: true, endlessRope: true }, (res) => { totals[tIdx].score += (res && typeof res.score === 'number') ? res.score : 0; step++; next(); });
      } });
    }
    next();
  }
  function runStackBattle() {
    launchMinigame('stack', { battleTeams: state.teams }, (res) => {
      const loser = res && res.loserTeam, winners = state.teams.filter(t => !loser || t.id !== loser.id);
      winners.forEach(w => w.money += 50000); renderStatusSidebar(); AssetManager.playSE('fanfare'); AssetManager.triggerFX('confetti');
      const winNames = winners.map(w => w.name).join('・');
      showEventPopup({ type: 'happening', badge: '🏆 対抗ピノタワー結果！', icon: '🐕', title: `${loser ? loser.name + ' が崩した！' : '決着！'}`, desc: `${winNames} に +50,000円ずつ！`, effectText: `${winNames} +50,000円！`, onOk: () => advanceAfterSuddenEvent() });
    });
  }
      function runTimerBattle() { launchMinigame('timer_battle', { battleTeams: state.teams }, (res) => finishRankingBattle(res, '対抗ストップタイマー', '⏱️')); }
  function runJingisukanBattle() { launchMinigame('jingisukan', { battleTeams: state.teams }, (res) => finishRankingBattle(res, 'ひつじんサバイバル', '🐑')); }
  function runDrawTeamBattle() { launchMinigame('draw_battle_team', { battleTeams: state.teams }, (res) => finishRankingBattle(res, '対抗AIお絵描き', '🎨')); }

    function runMonomaneBattle() { launchMinigame('monomane_ai', { battleTeams: state.teams }, (res) => finishRankingBattle(res, '無茶振りモノマネ対決', '🎭')); }

  function openRepSelectModal(gameId, titleLabel, icon, targetTeams = null, customDone = null) {
    const teamsSrc = targetTeams || state.teams;
    const modal = document.getElementById('modal-rep-pick');
    const titleEl = document.getElementById('rep-pick-title');
    const grid = document.getElementById('rep-pick-grid');
    const goBtn = document.getElementById('btn-rep-go');
    if (!modal || !grid) return;

    titleEl.textContent = `${icon} ${titleLabel}`;
    const selectedIdx = teamsSrc.map(() => 0);

    function renderGrid() {
      grid.innerHTML = teamsSrc.map((t, tIdx) => `
        <div style="background:#f8fafc;border:3px solid ${t.color};border-radius:12px;padding:8px;">
          <div style="font-weight:900;color:${t.color};font-size:14px;margin-bottom:6px;">${t.name}</div>
          <div style="display:flex;flex-direction:column;gap:5px;">
            ${t.members.map((m, mIdx) => {
              const isSel = selectedIdx[tIdx] === mIdx;
              return `<button type="button" class="rep-mem-btn" data-t="${tIdx}" data-m="${mIdx}" style="padding:6px 8px;border-radius:8px;border:2px solid ${isSel ? '#dc2626' : '#cbd5e1'};background:${isSel ? '#fee2e2' : '#fff'};font-weight:900;font-size:13px;">${isSel ? '🔥 ' : ''}${m.name}</button>`;
            }).join('')}
          </div>
        </div>
      `).join('');

      grid.querySelectorAll('.rep-mem-btn').forEach(btn => {
        btn.onclick = () => {
          AssetManager.playSE('button');
          selectedIdx[parseInt(btn.dataset.t, 10)] = parseInt(btn.dataset.m, 10);
          renderGrid();
        };
      });
    }

    renderGrid();
    modal.classList.remove('hidden');

    goBtn.onclick = () => {
      AssetManager.playSE('fanfare');
      modal.classList.add('hidden');
      const repTeams = teamsSrc.map((t, tIdx) => {
        const rep = t.members[selectedIdx[tIdx]];
        return {
          ...t,
          name: `${t.name}(${rep.name})`,
          members: [rep],
          _origTeam: t
        };
      });
            launchMinigame(gameId, { battleTeams: repTeams, isRep: true }, (res) => {

        const mappedRanking = ((res && res.ranking) || repTeams).map(rt => rt._origTeam || rt);
        const mappedRes = { ...res, ranking: mappedRanking };
        if (customDone) customDone(mappedRes);
        else finishRankingBattle(mappedRes, titleLabel, icon);
      });
    };
  }

  function goToTeamDrawScreen() {

    state.phase = 'draw'; AssetManager.stopBGM(); AssetManager.playSE('fanfare'); showScreen('screen-team-draw');
    document.getElementById('btn-run-draw').classList.remove('hidden'); document.getElementById('btn-go-stage2').classList.add('hidden');
    const sorted = [...state.players].sort((a, b) => b.age - a.age), leaders = sorted.slice(0, 3), others = shuffleArr(sorted.slice(3)), extraCounts = shuffleArr([2, 2, 3]);
    let offset = 0;
    state.teams = leaders.map((leader, idx) => {
      const cnt = extraCounts[idx], members = [leader, ...others.slice(offset, offset + cnt)]; offset += cnt;
      const avgMoney = Math.round(members.reduce((a, m) => a + m.money, 0) / members.length);
      return { id: idx, name: `${leader.name}チーム`, members, pos: 50, money: avgMoney, stock: 0, coin: 0, restTurns: 0, goalRank: 0, hideMoney: false, color: TEAM_COLORS[idx] };
    });
    const grid = document.getElementById('draw-teams-grid'); grid.innerHTML = '';
    state.teams.forEach((t, idx) => {
      const box = document.createElement('div'); box.className = 'draw-team-box';
      box.innerHTML = `<h3 style="color:${t.color};">${t.name}</h3><div id="draw-members-${idx}"><div class="draw-member-item"><span>👑 ${t.members[0].name} (${t.members[0].age}歳)</span><span>${t.members[0].money.toLocaleString()}円</span></div></div><div id="draw-avg-${idx}" class="draw-team-avg"></div>`;
      grid.appendChild(box);
    });
  }

  function runTeamDrawAnimation() {
    AssetManager.playSE('happening'); document.getElementById('btn-run-draw').classList.add('hidden');
    const queue = []; state.teams.forEach((t, tIdx) => { t.members.slice(1).forEach(m => queue.push({ tIdx, m })); });
    const shuffledQ = shuffleArr(queue); let i = 0;
    const timer = setInterval(() => {
      if (i >= shuffledQ.length) {
        clearInterval(timer);
        state.teams.forEach((t, idx) => { document.getElementById(`draw-avg-${idx}`).textContent = `開始資金(平均): ${t.money.toLocaleString()}円`; });
        AssetManager.playSE('fanfare'); AssetManager.triggerFX('confetti'); document.getElementById('btn-go-stage2').classList.remove('hidden'); return;
      }
      const item = shuffledQ[i++]; AssetManager.playSE('step');
      const row = document.createElement('div'); row.className = 'draw-member-item';
      row.innerHTML = `<span>${item.m.name} (${item.m.age}歳)</span><span>${item.m.money.toLocaleString()}円</span>`;
      document.getElementById(`draw-members-${item.tIdx}`).appendChild(row);
    }, 450);
  }

  function startStage2() {
    AssetManager.playSE('fanfare'); state.phase = 'stage2'; state.turnIdx = 0; state.stage2GoalCount = 0; state.isBusy = false; state.zoomOverview = false;
    state.companion = { active: false, type: 'angel', teamIdx: -1, count: 5 };
    showScreen('screen-game'); renderTokens(); renderStatusSidebar(); AssetManager.playBGM('stage2');
    runCompanionDrawRoulette(() => prepareTurn());
  }

    function finishGameAndShowResult() {
    clearSave();
    state.phase = 'result'; AssetManager.playBGM('result'); AssetManager.playSE('fanfare'); AssetManager.triggerFX('confetti');

    state.teams.forEach(t => {
      t.hideMoney = false;
      t.stockBonus = Math.round(t.stock * 1.1); t.coinBonus = Math.round(t.coin * 1.1);
      t.finalMoney = t.money + t.stockBonus + t.coinBonus;
    });
    const ranked = [...state.teams].sort((a, b) => b.finalMoney - a.finalMoney);
    state.rankedTeams = ranked;
    const podium = document.getElementById('result-podium'); podium.innerHTML = '';
    ranked.forEach((t, idx) => {
      const rank = idx + 1, card = document.createElement('div');
      card.className = `podium-card rank-${rank}`;
      card.innerHTML = `<div class="podium-rank">${rank === 1 ? '🥇 1位' : rank === 2 ? '🥈 2位' : '🥉 3位'}</div><div class="podium-name" style="color:${t.color};">${t.name}</div><div class="podium-money">${t.finalMoney.toLocaleString()}円</div><div class="podium-detail">現金 ${t.money.toLocaleString()}円<br>＋株精算 ${t.stockBonus.toLocaleString()}円 ＋コイン精算 ${t.coinBonus.toLocaleString()}円</div>`;
      podium.appendChild(card);
    });
    document.getElementById('btn-otoshidama').classList.add('hidden');
    showScreen('screen-result');
    startNavigatorDialogue(ranked);
  }

  function startNavigatorDialogue(ranked) {
    stopNavigator();
    const t1 = ranked[0], t2 = ranked[1], t3 = ranked[2], allM = [...state.players];
    const youngest = [...allM].sort((a, b) => a.age - b.age)[0], oldest = [...allM].sort((a, b) => b.age - a.age)[0];
    const pick1 = (t1.members[1] || t1.members[0]).name, pick2 = (t2.members[1] || t2.members[0]).name, pick3 = (t3.members[1] || t3.members[0]).name;

    const script = [
      { sec: 0,   char: 'nozaki',     emoji: '🚓', name: '野崎',            text: `「ついに全員ゴール＆結果が一斉に出たぞ！…優勝は ${t1.name} か！」` },
      { sec: 8,   char: 'bluewalker', emoji: '💻', name: 'ブルーウォーカー', text: `「最終資産 ${t1.finalMoney.toLocaleString()}円！まさに圧巻の結果ですね！」` },
      { sec: 16,  char: 'nogi',       emoji: '🕵️', name: '乃木',            text: `「おお、${t1.name} か！リーダーは ${t1.members[0].name} だったはず…見事な統率力だな！」` },
      { sec: 24,  char: 'kurosu',     emoji: '🕶️', name: '黒須',            text: `「乃木さん！${pick1} たちのチームワークも別班顔負けの連携でしたよ！」` },
      { sec: 33,  char: 'drum',       emoji: '📱', name: 'ドラム',          text: `「ピロリロリン♪『みんな凄かったよね！赤飯食べてお祝いしたいよね、野崎さん！』」` },
      { sec: 42,  char: 'nozaki',     emoji: '🚓', name: '野崎',            text: `「ふむふむ…2位の ${t2.name} も惜しかったな！${pick2} は良く頑張ってたなぁ！」` },
      { sec: 51,  char: 'bluewalker', emoji: '💻', name: 'ブルーウォーカー', text: `「3位の ${t3.name} のデータも熱かったですよ！${pick3} の追い上げ、お見事でした！」` },
      { sec: 60,  char: 'nogi',       emoji: '🕵️', name: '乃木',            text: `「ちょっと待て…メンバー表を見てくれ。小学生？中学生？高校生？大学生までいるのか…なるほどなぁ～」` },
      { sec: 69,  char: 'mrs',        emoji: '🍏', name: 'ミセス',          text: `「世代を超えて笑い合う姿、僕たちの『ケセラセラ』みたいに明るくて最高だったね！」` },
      { sec: 78,  char: 'yoasobi',    emoji: '🎤', name: 'YOASOBI',         text: `「まるで『アイドル』並みの輝きと『勇者』みたいな大冒険だったよ！感動した！」` },
      { sec: 87,  char: 'anya',       emoji: '🥜', name: 'アーニャ',        text: `「エンジェルとデビルもドキドキわくわくだった！…アーニャ、ピーナッツもほしい！」` },
      { sec: 96,  char: 'nozaki',     emoji: '🚓', name: '野崎',            text: `「おっ、最年少の ${youngest.name} も、最年長の ${oldest.name} も最後までよく走りきったぞ！」` },
      { sec: 105, char: 'drum',       emoji: '📱', name: 'ドラム',          text: `「ピロリロリン♪『ピノちゃんのおやつも、ひつじんのジンギスカンも美味しそうだったんだよね！』」` },
      { sec: 114, char: 'bluewalker', emoji: '💻', name: 'ブルーウォーカー', text: `「勝浦のホテルから大和田・大久保までの全データと、一邦株・ミホコインの精算も完了しました！」` },
      { sec: 123, char: 'kurosu',     emoji: '🕶️', name: '黒須',            text: `「しかし乃木さん、みんな一斉にお年玉を期待した目をしていますよ…！」` },
      { sec: 132, char: 'nogi',       emoji: '🕵️', name: '乃木',            text: `「よし！全チームの順位とそれぞれの頑張りを加味して、最終的なお年玉額を算出してくれ！」` },
      { sec: 141, char: 'bluewalker', emoji: '💻', name: 'ブルーウォーカー', text: `「了解です！ただいま特設サーバーで公平かつ激アツな配分を高速計算中…！」` },
      { sec: 150, char: 'mrs',        emoji: '🍏', name: 'ミセス',          text: `「2027年もみんなにとって素敵な一年になりますように！もうすぐ決まるよ！」` },
      { sec: 158, char: 'anya',       emoji: '🥜', name: 'アーニャ',        text: `「ドキドキ…お年玉いくらになるのかな！？ちちとははもびっくりするかな！？」` },
      { sec: 166, char: 'nozaki',     emoji: '🚓', name: '野崎',            text: `「おーい、みんな！心の準備はいいか！？セキュリティロック解除まで秒読みだぞ！」` },
      { sec: 173, char: 'bluewalker', emoji: '💻', name: 'ブルーウォーカー', text: `「全10名分のデータ照合完了！まもなくボタンが出現します…！」` },
      { sec: 180, char: 'nogi',       emoji: '🕵️', name: '乃木',            text: `「よし、それではみんなの賞金決定したよ～！下のボタンから確認してくれ！！」` }
    ];

    const avatarEl = document.getElementById('nav-avatar'), textEl = document.getElementById('nav-text'), timerEl = document.getElementById('nav-timer'), otoBtn = document.getElementById('btn-otoshidama');
    let nextScriptIdx = 0; const TOTAL_WAIT = 180, startMs = Date.now(); let unlocked = false;

    function showLine(line) {
      avatarEl.innerHTML = AssetManager.getCharHTML(line.char, line.emoji, 54);
      textEl.textContent = `${line.name} ${line.text}`;
      AssetManager.playSE('step');
    }

    function unlockOtoshidama() {
      if (unlocked) return;
      unlocked = true; stopNavigator(); showLine(script[script.length - 1]);
      timerEl.textContent = '✨ 審査完了！下の「お年玉」ボタンを押してね！'; timerEl.style.color = '#34d399';
      otoBtn.classList.remove('hidden'); AssetManager.playSE('fanfare'); AssetManager.triggerFX('confetti');
    }

    let tapCount = 0, tapReset = null;
    avatarEl.onclick = () => {
      tapCount++; clearTimeout(tapReset); tapReset = setTimeout(() => { tapCount = 0; }, 1200);
      if (tapCount >= 5) { tapCount = 0; unlockOtoshidama(); }
    };

    showLine(script[0]); nextScriptIdx = 1;
    navTimerId = setInterval(() => {
      const elapsedSec = Math.floor((Date.now() - startMs) / 1000), remainSec = Math.max(0, TOTAL_WAIT - elapsedSec);
      timerEl.textContent = `お年玉を審査中… あと ${Math.floor(remainSec / 60)}:${String(remainSec % 60).padStart(2, '0')}`;
      timerEl.style.color = '#94a3b8';
      while (nextScriptIdx < script.length - 1 && elapsedSec >= script[nextScriptIdx].sec) { showLine(script[nextScriptIdx++]); }
      if (remainSec <= 0) unlockOtoshidama();
    }, 500);
  }

  function showOtoshidamaModal() {
    AssetManager.playSE('fanfare'); AssetManager.triggerFX('confetti');
    const ranked = state.rankedTeams || [...state.teams].sort((a, b) => b.finalMoney - a.finalMoney);
    const safeTotals = ranked.map(t => Math.max(100, t.finalMoney)), grandTotal = safeTotals.reduce((a, b) => a + b, 0);
    let ratios = safeTotals.map(v => (v / grandTotal) * 100);
    if (ratios[0] > 45) { const ex = ratios[0] - 45; ratios[0] = 45; ratios[1] += ex / 2; ratios[2] += ex / 2; }
    if (ratios[2] < 25) { const sh = 25 - ratios[2]; ratios[2] = 25; ratios[0] -= sh / 2; ratios[1] -= sh / 2; }

    const topIs4 = ranked[0].members.length === 4, secondIs4 = ranked[1].members.length === 4, thirdIs4 = ranked[2].members.length === 4;
    const results = [];
    ranked.forEach((t, rankIdx) => {
      const ratioPercent = ratios[rankIdx];
      t.members.forEach((m, memberIdx) => {
        const isLeader = (memberIdx === 0), ageCoeff = getAgeCoefficient(m.age), baseAmt = Math.round(ratioPercent * ageCoeff);
        let rankAdj = 0;
        if (rankIdx === 0) rankAdj = topIs4 ? (isLeader ? 600 : 400) : thirdIs4 ? (isLeader ? 900 : 600) : secondIs4 ? (isLeader ? 800 : 600) : (isLeader ? 800 : 600);
        else if (rankIdx === 1) rankAdj = isLeader ? -300 : -200;
        else rankAdj = isLeader ? -500 : -300;
        results.push({ name: m.name, teamName: t.name, amount: Math.max(100, baseAmt + rankAdj) });
      });
    });

    const list = document.getElementById('otoshidama-list'); list.innerHTML = '';
    results.forEach(r => {
      const row = document.createElement('div'); row.className = 'oto-item';
      row.innerHTML = `<span>🧧 ${r.name} <small style="color:#64748b;">(${r.teamName})</small></span><span class="oto-money">${r.amount.toLocaleString()}円</span>`;
      list.appendChild(row);
    });
    document.getElementById('modal-otoshidama').classList.remove('hidden');
  }

  function getAgeCoefficient(age) {
    if (age <= 7) return 40; if (age <= 9) return 55; if (age <= 11) return 100; if (age <= 13) return 135;
    if (age <= 15) return 150; if (age <= 17) return 160; if (age <= 19) return 170; return 200;
  }

  function showEventPopup({ type, badge, icon, title, desc, effectText, speakText, onOk }) {
    const modal = document.getElementById('modal-event'), card = document.getElementById('event-card');
    card.className = 'event-card';
    if (type === 'positive') card.classList.add('fx-positive');
    else if (type === 'negative') card.classList.add('fx-negative');
    else if (type === 'happening') card.classList.add('fx-happening');
    else if (type === 'sudden') card.classList.add('fx-sudden');

    const bEl = document.getElementById('event-type-badge');
    bEl.textContent = badge;
    bEl.style.background = type === 'positive' ? '#059669' : type === 'negative' ? '#dc2626' : type === 'sudden' ? '#b91c1c' : '#7c3aed';

    const iconEl = document.getElementById('event-icon');
    if (typeof icon === 'string' && icon.includes('<img')) iconEl.innerHTML = icon;
    else iconEl.innerHTML = AssetManager.getEventIconHTML(`${title} ${desc}`, icon, 76);

    document.getElementById('event-title').textContent = title;
    document.getElementById('event-desc').innerHTML = desc.replace(/\n/g, '<br>');
    document.getElementById('event-effect-val').textContent = effectText;
    modal.classList.remove('hidden');
    if (speakText) AssetManager.speak(speakText);

    document.getElementById('btn-event-ok').onclick = () => {
      AssetManager.playSE('button'); AssetManager.stopSpeak(); modal.classList.add('hidden');
      if (onOk) onOk();
    };
  }

  function launchMinigame(gameId, context, onComplete) {
    const overlay = document.getElementById('modal-minigame'), container = document.getElementById('mg-container');
    container.innerHTML = ''; overlay.classList.remove('hidden'); AssetManager.stopSpeak();
    const finish = (result) => {
      overlay.classList.add('hidden'); container.innerHTML = '';
      if (state.phase === 'stage1') AssetManager.playBGM('stage1');
      else if (state.phase === 'stage2') AssetManager.playBGM('stage2');
      onComplete(result);
    };
    if (window.MiniGames && typeof window.MiniGames[gameId] === 'function') {
      AssetManager.playBGM('minigame');
      window.MiniGames[gameId](container, context, finish);
    } else {
      container.innerHTML = `<div style="background:#1e293b;border:4px solid #f59e0b;border-radius:24px;padding:30px;text-align:center;"><h2 style="color:#fbbf24;margin-bottom:10px;">🔥 ${gameId}</h2><button id="mg-fb-win" class="btn-primary">クリア (+50,000円)</button></div>`;
      document.getElementById('mg-fb-win').onclick = () => finish({ success: true, reward: 50000, score: 80 });
    }
  }

  function buildSandboxMenu() {
    const list = document.getElementById('sandbox-list');
    const dummyBattleTeams = [
      { id: 0, name: 'ゆうせいチーム', color: '#dc2626', members: [{name:'ゆうせい'},{name:'こうのすけ'},{name:'りつき'}] },
      { id: 1, name: 'こてつチーム',   color: '#2563eb', members: [{name:'こてつ'},{name:'あいく'},{name:'ことこ'}] },
      { id: 2, name: 'こじろうチーム', color: '#059669', members: [{name:'こじろう'},{name:'けいと'},{name:'きっぺい'},{name:'きお'}] }
    ];
    const items = [
      { id: 'quiz',             label: '🧮 計算クイズ (10歳例)',   ctx: { player: { name: 'テスト', age: 10 } } },
            { id: 'draw',             label: '🎨 AIお絵描き(単独)',     ctx: { team: dummyBattleTeams[0] } },
      { id: 'shout_ai',         label: '⚡ AI連想シャウト',       ctx: { team: dummyBattleTeams[0] } },
                  { id: 'timer_battle',     label: '⏱️ 対抗ストップタイマー', ctx: { battleTeams: dummyBattleTeams } },
      { id: 'draw_battle_team', label: '🎨 対抗AIお絵描き',       ctx: { battleTeams: dummyBattleTeams } },
      { id: 'monomane_ai',      label: '🎭 対抗モノマネバトル',   ctx: { battleTeams: dummyBattleTeams } },
      { id: 'rep_timer',        label: '⚔️ 代表者・体内時計',     ctx: { battleTeams: dummyBattleTeams } },
      { id: 'rep_draw',         label: '⚔️ 代表者・10秒お絵描き', ctx: { battleTeams: dummyBattleTeams } },
      { id: 'rep_monomane',     label: '⚔️ 代表者・モノマネ',     ctx: { battleTeams: dummyBattleTeams } },



      { id: 'stack',            label: '🐕 ピノタワー(通常)',     ctx: { team: dummyBattleTeams[0] } },
      { id: 'bowling',          label: '🎳 ボウリング(通常)',     ctx: { team: dummyBattleTeams[0] } },
      { id: 'rope',             label: '➰ 大縄跳び',             ctx: { team: dummyBattleTeams[0] } },
      { id: 'baseball',         label: '⚾ トス＆ホームラン',     ctx: { team: dummyBattleTeams[2] } },
      { id: 'dog',              label: '🐶 ミホコさんがころんだ', ctx: { team: dummyBattleTeams[0] } },
      { id: 'jingisukan',       label: '🍖 ひつじん注文(通常)',   ctx: { team: dummyBattleTeams[0] } },
      { id: 'bowling',          label: '⚔️ 対抗ボウリング',       ctx: { battleTeams: dummyBattleTeams } },
      { id: 'stack',            label: '⚔️ 対抗ピノタワー',       ctx: { battleTeams: dummyBattleTeams } },
      { id: 'jingisukan',       label: '⚔️ 対抗ジンギスカン',     ctx: { battleTeams: dummyBattleTeams } },
      { id: 'hint_ai', label: '🔮 3ヒントAI連想当て', ctx: { team: dummyBattleTeams[0] } },
    ];
    items.forEach(it => {
      const btn = document.createElement('button');
      btn.className = 'btn-secondary'; btn.textContent = it.label;
            btn.onclick = () => {
        document.getElementById('modal-mg-sandbox').classList.add('hidden');
        if (it.id.startsWith('rep_')) {
          const realId = it.id === 'rep_timer' ? 'timer_battle' : it.id === 'rep_draw' ? 'draw_battle_team' : 'monomane_ai';
          openRepSelectModal(realId, it.label, '⚔️', it.ctx.battleTeams, (res) => {
            const desc = res.ranking ? `1位：${res.ranking[0].name} ／ 2位：${res.ranking[1]?.name || ''} ／ 3位：${res.ranking[2]?.name || ''}` : '完了！';
            showEventPopup({ type: 'positive', badge: '代表者テスト結果', icon: '⚔️', title: `${it.label} 終了！`, desc, effectText: '1位+10万 / 2位+5万', onOk: () => {} });
          });
          return;
        }
        launchMinigame(it.id, it.ctx, (res) => {

          let eff = 'テスト完了', desc = '';
          if (res && typeof res.reward === 'number') {
            eff = `${res.reward >= 0 ? '+' : ''}${res.reward.toLocaleString()}円`;
            desc = res.message || `スコア：${res.score || 0}`;
          } else if (res && res.scores) {
            desc = res.scores.map(s => `${s.team.name}: ${s.score}点`).join(' ／ ');
          } else if (res && res.loserTeam) {
            desc = `崩したチーム：${res.loserTeam.name}`;
          } else if (res && res.ranking) {
            desc = `1位：${res.ranking[0].name} ／ 2位：${res.ranking[1]?.name || ''} ／ 3位：${res.ranking[2]?.name || ''}`;
          }
          showEventPopup({
            type: (res && res.success === false) ? 'negative' : 'positive',
            badge: '単体テスト結果', icon: '🕹️', title: `${it.label} 終了！`, desc: desc || '完了しました！', effectText: eff, onOk: () => {}
          });
        });
      };
      list.appendChild(btn);
    });
  }

    window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space') return;
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;

    const mgOv = document.getElementById('modal-minigame');
    if (mgOv && !mgOv.classList.contains('hidden')) return;

    const ids = ['btn-event-ok', 'ad-btn-spin', 'ad-btn-ok', 'btn-roll', 'btn-spin-s2', 'btn-order-roll', 'btn-order-start', 'btn-run-draw', 'btn-go-stage2'];
    for (const id of ids) {
      const btn = document.getElementById(id);
      const modal = btn?.closest('.modal');
      if (btn && !btn.classList.contains('hidden') && !btn.disabled && (!modal || !modal.classList.contains('hidden'))) {
        e.preventDefault();
        btn.click();
        return;
      }
    }
  });

  return { init };
})();

window.addEventListener('DOMContentLoaded', SugorokuApp.init);
