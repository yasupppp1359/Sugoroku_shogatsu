/**
 * mg_jingisukan.js (チーム跨ぎ渡し待機 ＋ 3-3-4-4...10-10毎2ターン増加式・完全版)
 * ミニゲーム：ででの『ひつじん』注文暗記リレー
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.jingisukan = function(container, context, onComplete) {
  const battleTeams = context.battleTeams || null;
  const isBattle = Array.isArray(battleTeams) && battleTeams.length > 0;
  const singleTeam = context.team || { name: 'テストチーム', members: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] };

  const MENU = [
    { id: 'lamb',  icon: '🥩', name: '特上ラム' },
    { id: 'veg',   icon: '🥬', name: '焼き野菜' },
    { id: 'beer',  icon: '🍺', name: '生ビール' },
    { id: 'rice',  icon: '🍚', name: '大盛ライス' },
    { id: 'chop',  icon: '🍖', name: 'ラムチョップ' },
    { id: 'garlic',icon: '🧄', name: 'にんにく' },
    { id: 'tea',   icon: '🥤', name: '烏龍茶' },
    { id: 'miso',  icon: '🌶️', name: '辛味噌ダレ' }
  ];

  const NORMAL_ROUNDS = [
    { count: 3, viewMs: 3500 },
    { count: 4, viewMs: 4000 },
    { count: 5, viewMs: 4500 }
  ];

  let roundIdx = 0;
  let wins = 0;

  const alive = isBattle ? battleTeams.map(() => true) : [true];
  const eliminatedOrder = [];
  const teamMemberTurn = isBattle ? battleTeams.map(() => 0) : [0];
  let battleTurnCount = 0; // ★全体のプレイ回数（2回ごとにオーダー+1：3-3-4-4-5-5...10-10）
  let currentBattleTeamIdx = 0;

  let currentOrder = [];
  let inputStep = 0;
  let phase = 'intro'; // intro, handoff, memorize, answer, feedback, ended
  let viewTimer = null;

  const dedeIcon = AssetManager.getCharHTML('dede', '😎', 42);

  container.innerHTML = `
    <div style="position:relative;background:#0f172a;border:3px solid #ef4444;border-radius:16px;padding:8px 10px;width:100%;max-width:980px;height:100%;display:flex;flex-direction:column;justify-content:space-between;gap:6px;color:#fff;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;flex-shrink:0;">
        <div style="font-size:clamp(14px,2.1vw,22px);font-weight:900;color:#fde047;">
          🐑 ${isBattle ? 'チーム対抗！ひつじんサバイバル注文' : 'ででの『ひつじん』注文暗記リレー！'}
        </div>
        <div style="display:flex;gap:6px;align-items:center;">
          <span id="jg-round-badge" style="background:#dc2626;color:#fff;padding:3px 12px;border-radius:12px;font-weight:900;font-size:13px;">第1問</span>
          <span id="jg-win-badge" style="background:#059669;color:#fff;padding:3px 12px;border-radius:12px;font-weight:900;font-size:13px;">
            ${isBattle ? '残り 3チーム' : '成功: 0問'}
          </span>
        </div>
      </div>

      ${isBattle ? `<div id="jg-battle-status" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;flex-shrink:0;"></div>` : ''}

      <div id="jg-board" style="flex:1;min-height:0;overflow-y:auto;background:#fffbeb;color:#0f172a;border:3px solid #f59e0b;border-radius:14px;padding:6px 10px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;">
        <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:6px;">
          <span style="flex-shrink:0;">${dedeIcon}</span>
          <div id="jg-dede-msg" style="font-size:clamp(13px,1.9vw,21px);font-weight:900;color:#991b1b;">
            でで「お客さんの注文を順番通りに覚えて配膳してくれ！」
          </div>
        </div>

        <div id="jg-order-slots" style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;align-items:center;"></div>
        <div id="jg-sub-msg" style="font-size:clamp(12px,1.6vw,16px);font-weight:bold;color:#475569;margin-top:6px;"></div>

        <!-- チーム跨ぎ渡し待機ボタン -->
        <button id="jg-handoff-btn" class="btn-primary btn-big hidden" style="margin-top:10px;">🔥 準備OK！注文を見る！</button>
      </div>

      <div id="jg-menu-grid" style="display:grid;grid-template-columns:repeat(4, 1fr);gap:6px;flex-shrink:0;">
        ${MENU.map(m => `
          <button class="jg-menu-btn" data-id="${m.id}" style="
            background:#fff;color:#0f172a;border:2px solid #cbd5e1;border-radius:10px;
            padding:5px 4px;display:flex;align-items:center;justify-content:center;gap:4px;
            font-weight:900;font-size:clamp(11px,1.5vw,15px);
          ">
            <span style="font-size:clamp(18px,3vw,26px);line-height:1;">${m.icon}</span>
            <span>${m.name}</span>
          </button>
        `).join('')}
      </div>

      <div id="jg-intro" style="position:absolute;inset:0;background:rgba(15,23,42,0.92);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:16px;overflow-y:auto;z-index:20;">
        <div style="margin-bottom:6px;">${AssetManager.getCharHTML('dede', '🍖', 64)}</div>
        <h2 style="font-size:clamp(18px,3vw,30px);color:#fde047;margin-bottom:6px;">
          ${isBattle ? 'チーム交代制・ひつじんサバイバル！' : 'ジンギスカン注文暗記リレー！'}
        </h2>
        <p style="font-size:clamp(12px,1.8vw,18px);line-height:1.45;margin-bottom:14px;">
          ${isBattle
            ? 'チーム交代で注文を暗記＆配膳！（スマホを渡してから「注文を見る」で開始）<br>オーダー数は <b>3→3→4→4→5→5…最大10個</b> と2回ごとに増加！<br><b>2チームが間違えるまでサバイバル！</b>（1位:10万円 / 2位:5万円）'
            : '数秒間だけ表示される<b>注文の順番</b>をみんなで覚えてね！<br>隠れたら<b>1人目から順番に</b>下のメニューをタップ（相談OK）！<br>3問中 <b>2問成功で 40,000円 / 全問成功で 80,000円</b>！'}
        </p>
        <button id="jg-start-btn" class="btn-primary btn-big">🔥 営業スタート！</button>
      </div>
    </div>
  `;

  const roundBadge = document.getElementById('jg-round-badge');
  const winBadge = document.getElementById('jg-win-badge');
  const dedeMsg = document.getElementById('jg-dede-msg');
  const slotsEl = document.getElementById('jg-order-slots');
  const subMsg = document.getElementById('jg-sub-msg');
  const handoffBtn = document.getElementById('jg-handoff-btn');

  AssetManager.speak(isBattle
    ? 'チーム対抗ひつじんサバイバル！最後まで生き残ったチームが優勝です！'
    : 'ででのひつじん注文暗記リレー！注文の順番をみんなで覚えてね！');

  document.getElementById('jg-start-btn').onclick = () => {
    AssetManager.playSE('button');
    document.getElementById('jg-intro').classList.add('hidden');
    if (isBattle) showBattleHandoff();
    else startRound();
  };

  function updateBattleBoard() {
    if (!isBattle) return;
    const bs = document.getElementById('jg-battle-status');
    const aliveCount = alive.filter(Boolean).length;
    winBadge.textContent = `残り ${aliveCount}チーム`;
    bs.innerHTML = battleTeams.map((t, idx) => {
      const isAlive = alive[idx];
      const isTurn = isAlive && idx === currentBattleTeamIdx;
      return `
        <div style="background:${isTurn ? '#1e3a8a' : '#1e293b'};border:2px solid ${isTurn ? '#fde047' : (isAlive ? t.color : '#475569')};border-radius:8px;padding:3px 6px;text-align:center;opacity:${isAlive ? 1 : 0.48};">
          <span style="font-size:12px;font-weight:900;color:${isAlive ? '#fff' : '#94a3b8'};">
            ${isAlive ? (isTurn ? '🔥 ' : '💚 ') : '💀 脱落 '} ${t.name}
          </span>
        </div>
      `;
    }).join('');
  }

  function getActiveTeam() {
    return isBattle ? battleTeams[currentBattleTeamIdx] : singleTeam;
  }

  function showBattleHandoff() {
    phase = 'handoff';
    const count = Math.min(10, 3 + Math.floor(battleTurnCount / 2));
    const actTeam = getActiveTeam();
    roundBadge.textContent = `${battleTurnCount + 1}手目 (${count}品)`;
    updateBattleBoard();

    slotsEl.innerHTML = '';
    dedeMsg.textContent = `📱 【${actTeam.name}】にスマホを渡してね！`;
    subMsg.textContent = `次のオーダー数：${count}品（受け取ったらボタンを押してスタート！）`;
    handoffBtn.textContent = `🔥 ${actTeam.name} 準備OK！注文を見る (${count}品)`;
    handoffBtn.classList.remove('hidden');

    handoffBtn.onclick = () => {
      if (phase !== 'handoff') return;
      AssetManager.playSE('button');
      handoffBtn.classList.add('hidden');
      startRound();
    };
  }

  function startRound() {
    let count = 3;
    let viewMs = 3500;

    if (isBattle) {
      // ★3(T1)-3(T2)-4(T3)-4(T1)-5(T2)-5(T3)... 最大10個
      count = Math.min(10, 3 + Math.floor(battleTurnCount / 2));
      viewMs = 2400 + count * 460;
      roundBadge.textContent = `${battleTurnCount + 1}手目 (${count}品)`;
      updateBattleBoard();
    } else {
      const cfg = NORMAL_ROUNDS[roundIdx];
      count = cfg.count;
      viewMs = cfg.viewMs;
      roundBadge.textContent = `第${roundIdx + 1} / 3問`;
    }

    inputStep = 0;
    phase = 'memorize';

    currentOrder = [];
    for (let i = 0; i < count; i++) {
      currentOrder.push(MENU[Math.floor(Math.random() * MENU.length)]);
    }

    const actTeam = getActiveTeam();
    dedeMsg.textContent = isBattle
      ? `【${actTeam.name} の番！】この ${count}品 を順番通りに覚えて！`
      : `でで「第${roundIdx + 1}問！この ${count}品 を順番通りに覚えて！」`;
    renderSlots(true);
    AssetManager.playSE('happening');

    const startMs = Date.now();
    viewTimer = setInterval(() => {
      const rem = Math.max(0, viewMs - (Date.now() - startMs));
      subMsg.textContent = `⏳ 暗記タイム！あと ${(rem / 1000).toFixed(1)}秒…`;
      if (rem <= 0) {
        clearInterval(viewTimer);
        beginAnswerPhase();
      }
    }, 60);
  }

  function renderSlots(revealAll) {
    const compact = currentOrder.length >= 6;
    const wStyle = compact ? 'clamp(50px,9vw,72px)' : 'clamp(62px,11vw,84px)';
    const hStyle = compact ? 'clamp(52px,13vh,72px)' : 'clamp(64px,16vh,88px)';
    const icoSize = compact ? 'clamp(17px,4vh,25px)' : 'clamp(22px,5vh,30px)';

    slotsEl.innerHTML = currentOrder.map((item, idx) => {
      const show = revealAll || idx < inputStep;
      return `
        <div style="
          width:${wStyle};height:${hStyle};border-radius:10px;
          background:${show ? '#ffffff' : '#1e293b'};
          border:3px solid ${idx === inputStep && !revealAll ? '#dc2626' : '#f59e0b'};
          color:${show ? '#0f172a' : '#fde047'};
          display:flex;flex-direction:column;align-items:center;justify-content:center;
          font-weight:900;box-shadow:0 3px 8px rgba(0,0,0,0.12);padding:2px;
        ">
          <div style="font-size:9px;opacity:0.75;">${idx + 1}品</div>
          <div style="font-size:${icoSize};line-height:1.05;">${show ? item.icon : '❓'}</div>
          <div style="font-size:9px;white-space:nowrap;">${show ? item.name : '???'}</div>
        </div>
      `;
    }).join('');
  }

  function beginAnswerPhase() {
    phase = 'answer';
    renderSlots(false);
    updateAnswerPrompt();
  }

  function updateAnswerPrompt() {
    const actTeam = getActiveTeam();
    const members = actTeam.members;
    const baseOffset = isBattle ? teamMemberTurn[currentBattleTeamIdx] : 0;
    const picker = members[(baseOffset + inputStep) % members.length];
    dedeMsg.textContent = isBattle
      ? `🍽️ [${actTeam.name}] ${inputStep + 1}品目：${picker.name} がタップ！`
      : `🍽️ ${inputStep + 1}品目：${picker.name} がタップして配膳しよう！`;
    subMsg.textContent = `（チームみんなで相談してもOK！）`;
  }

  document.querySelectorAll('.jg-menu-btn').forEach(btn => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (phase !== 'answer') return;
      const pickedId = btn.dataset.id;
      const expected = currentOrder[inputStep];

            if (pickedId === expected.id) {
        AssetManager.playSE('step');
        inputStep++;

        renderSlots(false);

        if (inputStep >= currentOrder.length) {
          phase = 'feedback';
          AssetManager.playSE('fanfare');
          if (isBattle) {
            const actTeam = getActiveTeam();
            teamMemberTurn[currentBattleTeamIdx]++;
            dedeMsg.textContent = `😎 [${actTeam.name}] 全 ${currentOrder.length}品 完璧クリア！！`;
            subMsg.textContent = '生き残り成功！次のチームへ！';
            setTimeout(() => advanceBattleTurn(false), 1200);
          } else {
            wins++;
            winBadge.textContent = `成功: ${wins}問`;
            dedeMsg.textContent = `😎 でで「完璧だぜ！！（ドヤ顔）」`;
            subMsg.textContent = `第${roundIdx + 1}問 クリア！`;
            setTimeout(nextNormalRoundOrFinish, 1400);
          }
        } else {
          updateAnswerPrompt();
        }
      } else {
        phase = 'feedback';
        AssetManager.playSE('minus');
        renderSlots(true);

        if (isBattle) {
          const actTeam = getActiveTeam();
          dedeMsg.textContent = `💥 [${actTeam.name}] 注文ミス！（正解は ${expected.name}）`;
          subMsg.textContent = `${actTeam.name} 脱落！！`;
          setTimeout(() => advanceBattleTurn(true), 1500);
        } else {
          dedeMsg.textContent = `でで「あれっ！？注文は ${expected.name} だったぞ！」`;
          subMsg.textContent = `残念！第${roundIdx + 1}問 失敗…`;
          setTimeout(nextNormalRoundOrFinish, 1700);
        }
      }
    });
  });

  function advanceBattleTurn(didFail) {
    if (didFail) {
      alive[currentBattleTeamIdx] = false;
      eliminatedOrder.push(battleTeams[currentBattleTeamIdx]);
    }

    const aliveAfter = alive.filter(Boolean).length;
    if (aliveAfter <= 1) {
      const winnerIdx = alive.findIndex(Boolean);
      const winner = winnerIdx >= 0 ? battleTeams[winnerIdx] : battleTeams[0];
      const second = eliminatedOrder[eliminatedOrder.length - 1] || battleTeams[1];
      const third = eliminatedOrder[0] || battleTeams[2];
      phase = 'ended';
      clearInterval(viewTimer);
      AssetManager.playSE('fanfare');
      dedeMsg.textContent = `🏆 サバイバル優勝は ${winner.name}！！`;
      subMsg.textContent = `1位:${winner.name}(+10万円) / 2位:${second.name}(+5万円)`;
      updateBattleBoard();
      setTimeout(() => {
        onComplete({ ranking: [winner, second, third] });
      }, 1500);
      return;
    }

    battleTurnCount++; // ★1回プレイ終わるごとにカウント+1（2回ごとにオーダー数+1）

    let nextIdx = (currentBattleTeamIdx + 1) % battleTeams.length;
    while (!alive[nextIdx]) {
      nextIdx = (nextIdx + 1) % battleTeams.length;
    }
    currentBattleTeamIdx = nextIdx;
    showBattleHandoff();
  }

  function nextNormalRoundOrFinish() {
    roundIdx++;
    if (roundIdx >= NORMAL_ROUNDS.length) {
      finishNormal();
    } else {
      startRound();
    }
  }

  function finishNormal() {
    phase = 'ended';
    clearInterval(viewTimer);
    const success = wins >= 2;
    const reward = wins === 3 ? 80000 : wins === 2 ? 40000 : 0;

    AssetManager.playSE(success ? 'fanfare' : 'minus');
    setTimeout(() => {
      onComplete({
        success,
        reward,
        score: wins * 100,
        message: `全3問中 ${wins}問の注文を完璧に覚えました！`
      });
    }, 600);
  }
};
