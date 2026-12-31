/**
 * mg_bowling.js (スペース2回押し・ピンボール角度抽選・ミラクルショット完全版)
 * 3フレーム制・15ピン・チーム単独＆3チーム対抗対応
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.bowling = function(container, context, onComplete) {
  const battleTeams = context.battleTeams || null;
  const isBattle = Array.isArray(battleTeams) && battleTeams.length > 0;
  const singleTeam = context.team || { name: 'テストチーム', members: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] };
  const teamsList = isBattle ? battleTeams : [singleTeam];

  if (typeof Matter === 'undefined') {
    container.innerHTML = `<div style="background:#fff;color:#000;padding:24px;border-radius:16px;text-align:center;">
      <p>物理エンジン(Matter.js)が読み込まれていません</p>
      <button id="bw-err-ok" class="btn-primary" style="margin-top:12px;">進む</button>
    </div>`;
    document.getElementById('bw-err-ok').onclick = () => {
      if (isBattle) onComplete({ scores: teamsList.map((t, i) => ({ team: t, score: 80 - i * 10 })) });
      else onComplete({ success: true, reward: 50000, score: 85 });
    };
    return;
  }

  const LW = 480, LH = 540, BUMPER_W = 24, PIN_R = 12, BALL_R = 16;
  function calcBowlingReward(score) {
    return score < 50 ? 0 : 10000 + Math.floor((score - 50) / 5) * 10000;
  }

  container.innerHTML = `
    <div style="position:relative;background:#0f172a;border:3px solid #38bdf8;border-radius:16px;padding:8px 10px;width:100%;max-width:980px;height:100%;display:flex;gap:12px;overflow:hidden;">
      <div style="position:relative;height:100%;aspect-ratio:480/540;max-width:54%;background:#1e293b;border-radius:12px;overflow:hidden;border:3px solid #94a3b8;flex-shrink:0;">
        <canvas id="bw-canvas" width="${LW}" height="${LH}" style="width:100%;height:100%;display:block;"></canvas>
        <div id="bw-fx-banner" class="hidden" style="position:absolute;top:40%;left:50%;transform:translate(-50%,-50%);padding:8px 18px;border-radius:16px;font-size:clamp(22px,3.6vw,38px);font-weight:900;color:#fff;pointer-events:none;text-shadow:0 3px 10px rgba(0,0,0,0.85);white-space:nowrap;border:3px solid #fde047;"></div>
      </div>

      <div style="flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;justify-content:space-between;gap:6px;color:#fff;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px;">
          <h2 style="font-size:clamp(14px,2vw,22px);color:#fde047;">🎳 ${isBattle ? '対抗15ピンボウリング' : '協力15ピンボウリング'}</h2>
          <span id="bw-frame-badge" style="background:#dc2626;color:#fff;padding:3px 12px;border-radius:12px;font-weight:900;font-size:clamp(13px,1.8vw,18px);">1F - 1球目</span>
        </div>

        ${isBattle ? `<div id="bw-battle-board" style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;"></div>` : ''}

        <table style="width:100%;border-collapse:collapse;background:#1e293b;border:2px solid #64748b;text-align:center;font-weight:900;">
          <thead>
            <tr style="background:#334155;font-size:clamp(11px,1.4vw,14px);">
              <th style="padding:4px;border:1px solid #64748b;">1F</th>
              <th style="padding:4px;border:1px solid #64748b;">2F</th>
              <th style="padding:4px;border:1px solid #64748b;">3F(最大3球)</th>
              <th style="padding:4px;border:1px solid #64748b;color:#fde047;">★BNS</th>
              <th style="padding:4px;border:1px solid #64748b;color:#34d399;">合計</th>
            </tr>
          </thead>
          <tbody>
            <tr style="font-size:clamp(14px,2vw,20px);">
              <td id="bw-f1-rolls" style="padding:4px;border:1px solid #64748b;">-</td>
              <td id="bw-f2-rolls" style="padding:4px;border:1px solid #64748b;">-</td>
              <td id="bw-f3-rolls" style="padding:4px;border:1px solid #64748b;">-</td>
              <td id="bw-bonus-cell" rowspan="2" style="padding:4px;border:1px solid #64748b;color:#fde047;font-size:clamp(16px,2.3vw,24px);">+0</td>
              <td id="bw-total-cell" rowspan="2" style="padding:4px;border:1px solid #64748b;color:#34d399;font-size:clamp(20px,2.8vw,30px);">0</td>
            </tr>
            <tr style="font-size:clamp(13px,1.7vw,17px);color:#93c5fd;">
              <td id="bw-f1-sum" style="padding:3px;border:1px solid #64748b;">-</td>
              <td id="bw-f2-sum" style="padding:3px;border:1px solid #64748b;">-</td>
              <td id="bw-f3-sum" style="padding:3px;border:1px solid #64748b;">-</td>
            </tr>
          </tbody>
        </table>

        <div id="bw-turn-box" style="background:linear-gradient(135deg,#1e3a8a,#1d4ed8);border:3px solid #fde047;border-radius:14px;padding:8px 10px;text-align:center;">
          <div id="bw-turn-player" style="font-size:clamp(16px,2.3vw,24px);font-weight:900;color:#fde047;">準備中</div>
          <div id="bw-turn-rule" style="font-size:clamp(12px,1.6vw,16px);color:#fff;font-weight:bold;margin-top:3px;">-</div>
          <div id="bw-timer" style="font-size:clamp(16px,2.3vw,24px);font-weight:900;color:#38bdf8;margin-top:3px;">待機中</div>
          <button id="bw-action-btn" class="btn-primary" style="margin-top:6px;padding:8px 22px;font-size:clamp(14px,2vw,19px);border:2px solid #fde047;">▶️ 【スペース】開始！</button>
        </div>

        <div style="font-size:11px;color:#94a3b8;text-align:center;">
          ${isBattle ? '対抗戦：1位 +100,000円 / 2位 +50,000円 / 3位 0円' : '報酬：50点〜10,000円（以降5点ごとに+10,000円！）'}
        </div>
      </div>

      <div id="bw-intro" style="position:absolute;inset:0;background:rgba(15,23,42,0.94);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:16px;z-index:20;">
        <h2 style="font-size:clamp(20px,3.2vw,32px);color:#fde047;margin-bottom:8px;">🎳 ${isBattle ? 'チーム対抗！15ピンボウリング' : '協力！15ピンボウリング'}</h2>
        <p style="font-size:clamp(13px,1.9vw,19px);line-height:1.5;margin-bottom:16px;">
          操作はすべて<b>【スペースキー】</b>だけ！<br>
          ① <b>左右カーソル</b>を【スペース】で止めて投げ位置を決定！（5秒以内）<br>
          ② 右に出る<b>縦パワーゲージ</b>を【スペース】で止めて強さを決定！（5秒以内）<br>
          ✨ 投げた瞬間に<b>ストレート・変化球・ミラクルショット</b>のどれかが発動！！
        </p>
        <button id="bw-start-btn" class="btn-primary btn-big">🎳 【スペースキー】でスタート！</button>
      </div>
    </div>
  `;
  const canvas = document.getElementById('bw-canvas'), ctx = canvas.getContext('2d');
  const fxBanner = document.getElementById('bw-fx-banner'), frameBadge = document.getElementById('bw-frame-badge');
  const turnPlayerEl = document.getElementById('bw-turn-player'), turnRuleEl = document.getElementById('bw-turn-rule');
  const timerEl = document.getElementById('bw-timer'), actionBtn = document.getElementById('bw-action-btn');

  const { Engine, World, Bodies, Body, Events } = Matter;
  const engine = Engine.create();
  engine.gravity.y = 0;

  const CAT_WALL = 0x0001, CAT_BALL = 0x0002, CAT_PIN = 0x0004;
  const leftBumper = Bodies.rectangle(BUMPER_W / 2, LH / 2, BUMPER_W, LH, { isStatic: true, restitution: 0.94, friction: 0, collisionFilter: { category: CAT_WALL } });
  const rightBumper = Bodies.rectangle(LW - BUMPER_W / 2, LH / 2, BUMPER_W, LH, { isStatic: true, restitution: 0.94, friction: 0, collisionFilter: { category: CAT_WALL } });
  leftBumper._isBumper = true; rightBumper._isBumper = true;
  World.add(engine.world, [leftBumper, rightBumper]);

  const teamStates = teamsList.map(t => ({
    team: t, frameRolls: [[], [], []], allRollsFlat: [], bonusPoints: 0, playerIdx: 0
  }));

  let frame = 1, activeTeamIdx = 0, ballInFrame = 1;
  let pins = [], activeBall = null;
  let phase = 'intro'; // intro, handoff, aim_x, aim_power, rolling, settling, ended
  let stepStartMs = 0, rollStartMs = 0, rafId = null;

  let ballX = LW / 2, dirX = 1;
  let powerRatio = 0.2, dirP = 1;
  let shotEffect = 'straight'; // straight, curve30, curve45, miracle
  let curveSign = 1, leftGlow = 0, rightGlow = 0;

  function showBanner(txt, bg = '#dc2626') {
    fxBanner.textContent = txt;
    fxBanner.style.background = bg;
    fxBanner.classList.remove('hidden');
  }

  function spawnPins() {
    pins.forEach(p => World.remove(engine.world, p));
    pins = [];
        const rows = new Array(5, 4, 3, 2, 1);

    const startY = 74, gapY = 36, gapX = 43;
    const bonusCount = Math.random() < 0.45 ? 2 : 1;
    const bonusSet = new Set();
    while (bonusSet.size < bonusCount) bonusSet.add(Math.floor(Math.random() * 15));

    let idx = 0;
    rows.forEach((cnt, r) => {
      const y = startY + r * gapY;
      const rowWidth = (cnt - 1) * gapX;
      for (let c = 0; c < cnt; c++) {
        const x = LW / 2 - rowWidth / 2 + c * gapX;
        const p = Bodies.circle(x, y, PIN_R, {
          restitution: 0.88, friction: 0.03, frictionAir: 0.022, density: 0.0017,
          collisionFilter: { category: CAT_PIN, mask: CAT_WALL | CAT_PIN | CAT_BALL }
        });
        p._initX = x; p._initY = y; p._isBonus = bonusSet.has(idx);
        pins.push(p); World.add(engine.world, p); idx++;
      }
    });
  }

  function spawnBall() {
    if (activeBall) World.remove(engine.world, activeBall);
    ballX = LW / 2;
    dirX = Math.random() < 0.5 ? 1 : -1;
    activeBall = Bodies.circle(ballX, LH - 64, BALL_R, {
      restitution: 0.92, friction: 0.003, frictionAir: 0.005, density: 0.009,
      collisionFilter: { category: CAT_BALL, mask: CAT_WALL | CAT_PIN }
    });
    World.add(engine.world, activeBall);
  }

      Events.on(engine, 'collisionStart', (evt) => {
    if (phase !== 'rolling') return;
    evt.pairs.forEach(pair => {
      const { bodyA, bodyB } = pair;
      if (bodyA._isBumper || bodyB._isBumper) {
        const hitLeft = (bodyA === leftBumper || bodyB === leftBumper);
        const hitRight = (bodyA === rightBumper || bodyB === rightBumper);
        if (hitLeft) leftGlow = 18;
        if (hitRight) rightGlow = 18;
        AssetManager.playSE('step');

        if (activeBall && shotEffect !== 'miracle') {
          // Matter.jsの標準反射が終わった直後(16ms後)に角度を補正する
          setTimeout(() => {
            if (!activeBall || phase !== 'rolling') return;
            const speed = Math.max(13, Math.hypot(activeBall.velocity.x, activeBall.velocity.y));
            // 跳ね返り角度を「15度〜25度」のほどよい斜めに調整（ガーターにならずピンに届く角度）
            const bounceRad = ((16 + Math.random() * 10) * Math.PI) / 180;
            const dir = hitLeft ? 1 : -1;
            Body.setVelocity(activeBall, {
              x: Math.sin(bounceRad) * speed * dir,
              y: -Math.cos(bounceRad) * speed
            });
          }, 16);
        }
      }
      if (bodyA.collisionFilter.category === CAT_PIN || bodyB.collisionFilter.category === CAT_PIN) {
        AssetManager.playSE('hit');
      }
    });
  });

  function startTurn(needHandoff = true) {
    fxBanner.classList.add('hidden');
    spawnBall();
    updateScoreBoard();

    const ts = teamStates[activeTeamIdx];
    const m = ts.team.members[ts.playerIdx % ts.team.members.length];
    frameBadge.textContent = `${frame}フレーム目 - ${ballInFrame}球目`;

    if (needHandoff) {
      phase = 'handoff';
      turnPlayerEl.innerHTML = isBattle
        ? `🔄 次は <span style="color:#fff;">[${ts.team.name}]</span> <b>${m.name}</b> の番！`
        : `🔄 次は <b>${m.name}</b> の番！（${frame}F-${ballInFrame}球目）`;
      turnRuleEl.textContent = '交代したら【スペースキー】を押してスタート！';
      timerEl.textContent = '待機中';
      actionBtn.textContent = `▶️ 【スペース】${m.name} 投球開始！`;
      actionBtn.classList.remove('hidden');
    } else {
      beginAimX();
    }
  }

  function beginAimX() {
    const ts = teamStates[activeTeamIdx];
    const m = ts.team.members[ts.playerIdx % ts.team.members.length];
    phase = 'aim_x';
    stepStartMs = performance.now();
    turnPlayerEl.innerHTML = isBattle
      ? `🎳 <span style="color:#fff;">[${ts.team.name}]</span> <b>${m.name}</b> 投球中！`
      : `🎳 <b>${m.name}</b> 投球中！（${frame}F-${ballInFrame}球目）`;
    turnRuleEl.textContent = '① 左右に動く位置を見て【スペースキー】で決定！';
    actionBtn.textContent = '📍 【スペース】ここで位置決定！';
    actionBtn.classList.remove('hidden');
  }

  function beginAimPower() {
    phase = 'aim_power';
    stepStartMs = performance.now();
    powerRatio = 0.15;
    dirP = 1;
    AssetManager.playSE('button');
    turnRuleEl.textContent = '② 右のパワーゲージを見て【スペースキー】で投球！！';
    actionBtn.textContent = '🔥 【スペース】パワー決定＆投球！！';
  }

  function fireBall() {
    if (phase !== 'aim_power' || !activeBall) return;
    phase = 'rolling';
    rollStartMs = performance.now();
    actionBtn.classList.add('hidden');
    turnRuleEl.textContent = '🎳 投球中！行けーー！！';

    const r = Math.random();
    curveSign = Math.random() < 0.5 ? -1 : 1;
    let deg = 0;
            if (r < 0.50) {
      shotEffect = 'straight';
      deg = 0;
    } else if (r < 0.70) {
      shotEffect = 'curve30';
      deg = 28 * curveSign;
    } else if (r < 0.90) {
      shotEffect = 'curve45';
      deg = 36 * curveSign;
    } else {
      shotEffect = 'miracle';
      deg = 0;
    }



    if (shotEffect === 'miracle') {
      AssetManager.playSE('fanfare');
      Body.setPosition(activeBall, { x: LW / 2, y: LH - 64 });
      Body.scale(activeBall, 2.6, 2.6);
      Body.setDensity(activeBall, 0.08);
      Body.setVelocity(activeBall, { x: 0, y: -23 });
    } else {
      AssetManager.playSE('jump');
      const speed = 10.5 + powerRatio * 10.5;
      const rad = (deg * Math.PI) / 180;
      Body.setVelocity(activeBall, {
        x: Math.sin(rad) * speed,
        y: -Math.cos(rad) * speed
      });
    }
  }

  function handleSpaceOrBtn() {
    if (phase === 'intro') {
      AssetManager.playSE('button');
      document.getElementById('bw-intro').classList.add('hidden');
      spawnPins();
      startTurn(false);
      rafId = requestAnimationFrame(loop);
    } else if (phase === 'handoff') {
      AssetManager.playSE('button');
      beginAimX();
    } else if (phase === 'aim_x') {
      beginAimPower();
    } else if (phase === 'aim_power') {
      fireBall();
    }
  }

  const onKeyDown = (e) => {
    if (e.code === 'Space') { e.preventDefault(); handleSpaceOrBtn(); }
  };
  window.addEventListener('keydown', onKeyDown);
  document.getElementById('bw-start-btn').onclick = handleSpaceOrBtn;
  actionBtn.onclick = handleSpaceOrBtn;

  function evaluateThrow() {
    if (phase === 'settling' || phase === 'ended') return;
    phase = 'settling';

    const ts = teamStates[activeTeamIdx];
    const prevRolls = ts.frameRolls[frame - 1];
    let knocked = 0;
    const survivors = [];

    pins.forEach(p => {
      const dist = Math.hypot(p.position.x - p._initX, p.position.y - p._initY);
      const out = p.position.y < -10 || p.position.y > LH + 10;
      if (shotEffect === 'miracle' || dist > 18 || out) {
        knocked++;
        if (p._isBonus) {
          ts.bonusPoints += 5;
          AssetManager.playSE('plus');
        }
        World.remove(engine.world, p);
      } else {
        Body.setVelocity(p, { x: 0, y: 0 });
        Body.setAngularVelocity(p, 0);
        survivors.push(p);
      }
    });
    pins = survivors;

    const isStrike = (knocked === 15) && (ballInFrame === 1 || (frame === 3 && prevRolls.length >= 1 && (prevRolls[prevRolls.length - 1] === 15 || (prevRolls.length === 2 && prevRolls[0] + prevRolls[1] === 15))));
    const isSpare = !isStrike && (ballInFrame === 2 && (prevRolls[0] + knocked === 15));

    if (isStrike) {
      AssetManager.playSE('fanfare');
      AssetManager.triggerFX('confetti');
      showBanner(shotEffect === 'miracle' ? '🌟 MIRACLE STRIKE!! 🌟' : '🔥 STRIKE!! 🔥', '#dc2626');
    } else if (isSpare) {
      AssetManager.playSE('fanfare');
      AssetManager.triggerFX('positive');
      showBanner('✨ SPARE!! ✨', '#059669');
    }

    ts.frameRolls[frame - 1].push(knocked);
    ts.allRollsFlat.push(knocked);
    updateScoreBoard();

    setTimeout(() => advanceBowlingState(knocked), isStrike || isSpare ? 1500 : 1100);
  }

  function advanceBowlingState(lastKnocked) {
    const ts = teamStates[activeTeamIdx];
    ts.playerIdx++;
    const curRolls = ts.frameRolls[frame - 1];
    let frameFinished = false;

    if (frame < 3) {
      if (ballInFrame === 1 && lastKnocked === 15) frameFinished = true;
      else if (ballInFrame === 1) ballInFrame = 2;
      else frameFinished = true;
    } else {
      if (ballInFrame === 1) {
        ballInFrame = 2;
        if (lastKnocked === 15) spawnPins();
      } else if (ballInFrame === 2) {
        if (curRolls[0] === 15 || (curRolls[0] + curRolls[1] >= 15)) {
          ballInFrame = 3;
          if (pins.length === 0) spawnPins();
        } else frameFinished = true;
      } else frameFinished = true;
    }

    if (frameFinished) {
      if (isBattle && activeTeamIdx < teamStates.length - 1) {
        activeTeamIdx++; ballInFrame = 1; spawnPins();
      } else {
        if (frame >= 3) { finishBowling(); return; }
        frame++; activeTeamIdx = 0; ballInFrame = 1; spawnPins();
      }
    }
    startTurn(true);
  }

  function calcScoreFor(ts) {
    let rIdx = 0, running = 0;
    const fScores = [null, null, null];
    for (let f = 0; f < 2; f++) {
      const r = ts.frameRolls[f];
      if (r.length === 0) continue;
      if (r[0] === 15) {
        running += 15 + (ts.allRollsFlat[rIdx + 1] || 0) + (ts.allRollsFlat[rIdx + 2] || 0);
        fScores[f] = running; rIdx += 1;
      } else if (r.length >= 2) {
        const sum = r[0] + r[1];
        running += (sum === 15) ? 15 + (ts.allRollsFlat[rIdx + 2] || 0) : sum;
        fScores[f] = running; rIdx += 2;
      } else {
        running += r[0]; fScores[f] = running; rIdx += 1;
      }
    }
    const r3 = ts.frameRolls[2];
    if (r3.length > 0) { running += r3.reduce((a, b) => a + b, 0); fScores[2] = running; }
    return { fScores, total: running + ts.bonusPoints };
  }

  function updateScoreBoard() {
    const curTs = teamStates[activeTeamIdx];
    const { fScores, total } = calcScoreFor(curTs);
    for (let f = 0; f < 3; f++) {
      const r = curTs.frameRolls[f];
      document.getElementById(`bw-f${f + 1}-rolls`).textContent = r.length === 0 ? '-' : r.map(v => v === 15 ? 'X' : v).join('|');
      document.getElementById(`bw-f${f + 1}-sum`).textContent = fScores[f] !== null ? fScores[f] : '-';
    }
    document.getElementById('bw-bonus-cell').textContent = `+${curTs.bonusPoints}`;
    document.getElementById('bw-total-cell').textContent = total;

    if (isBattle) {
      document.getElementById('bw-battle-board').innerHTML = teamStates.map((ts, idx) => {
        const sc = calcScoreFor(ts).total, isAct = idx === activeTeamIdx;
        return `<div style="background:${isAct ? '#1e3a8a' : '#1e293b'};border:2px solid ${isAct ? '#fde047' : ts.team.color};border-radius:8px;padding:3px 6px;text-align:center;">
          <div style="font-size:11px;font-weight:bold;color:${ts.team.color || '#fff'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${ts.team.name}</div>
          <div style="font-size:15px;font-weight:900;color:#fff;">${sc}点</div>
        </div>`;
      }).join('');
    }
  }

  function finishBowling() {
    phase = 'ended';
    window.removeEventListener('keydown', onKeyDown);
    cancelAnimationFrame(rafId);
    actionBtn.classList.add('hidden');

    if (isBattle) {
      const scores = teamStates.map(ts => ({ team: ts.team, score: calcScoreFor(ts).total }));
      AssetManager.playSE('fanfare');
      showBanner(`🏆 決着！最高 ${Math.max(...scores.map(s => s.score))}点！`, '#059669');
      setTimeout(() => onComplete({ scores }), 1600);
      return;
    }
    const total = calcScoreFor(teamStates[0]).total;
    const reward = calcBowlingReward(total), success = reward > 0;
    AssetManager.playSE(success ? 'fanfare' : 'minus');
    showBanner(success ? `CLEAR!! ${total}点！` : `残念 ${total}点…`, success ? '#059669' : '#dc2626');
    setTimeout(() => onComplete({ success, reward, score: total, message: `3フレーム合計 ${total}点（うちボーナス+${teamStates[0].bonusPoints}点）でした！` }), 1600);
  }

  function loop() {
    const now = performance.now();
    Engine.update(engine, 1000 / 60);

    if (phase === 'aim_x') {
      ballX += dirX * 3.1;
      const minX = BUMPER_W + BALL_R + 8, maxX = LW - BUMPER_W - BALL_R - 8;
      if (ballX >= maxX) { ballX = maxX; dirX = -1; }
      if (ballX <= minX) { ballX = minX; dirX = 1; }
      if (activeBall) Body.setPosition(activeBall, { x: ballX, y: LH - 64 });
      const rem = Math.max(0, 5 - (now - stepStartMs) / 1000);
      timerEl.textContent = `位置決め：残り ${rem.toFixed(1)}秒`;
      if (rem <= 0) beginAimPower();
    } else if (phase === 'aim_power') {
      powerRatio += dirP * 0.022;
      if (powerRatio >= 1) { powerRatio = 1; dirP = -1; }
      if (powerRatio <= 0.1) { powerRatio = 0.1; dirP = 1; }
      const rem = Math.max(0, 5 - (now - stepStartMs) / 1000);
      timerEl.textContent = `強弱決め：残り ${rem.toFixed(1)}秒`;
      if (rem <= 0) fireBall();
        } else if (phase === 'rolling' && activeBall) {
      timerEl.textContent = '投球中！';
      // 左右のバンパーに当たったら確実にX速度を反転させて跳ね返す（ピンボール反射）
      const minX = BUMPER_W + BALL_R;
      const maxX = LW - BUMPER_W - BALL_R;
      if (activeBall.position.x <= minX && activeBall.velocity.x < 0) {
        Body.setPosition(activeBall, { x: minX, y: activeBall.position.y });
        Body.setVelocity(activeBall, { x: -activeBall.velocity.x, y: activeBall.velocity.y });
        leftGlow = 18;
        AssetManager.playSE('step');
      } else if (activeBall.position.x >= maxX && activeBall.velocity.x > 0) {
        Body.setPosition(activeBall, { x: maxX, y: activeBall.position.y });
        Body.setVelocity(activeBall, { x: -activeBall.velocity.x, y: activeBall.velocity.y });
        rightGlow = 18;
        AssetManager.playSE('step');
      }

      const elapsed = now - rollStartMs;
      const spd = Math.hypot(activeBall.velocity.x, activeBall.velocity.y);
      const out = activeBall.position.y < -25 || activeBall.position.y > LH + 25;
      if (out || (elapsed > 750 && spd < 0.7) || elapsed > 4000) evaluateThrow();
    }


    ctx.clearRect(0, 0, LW, LH);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(BUMPER_W, 0, LW - BUMPER_W * 2, LH);
    ctx.strokeStyle = 'rgba(180,83,9,0.15)'; ctx.lineWidth = 2;
    for (let x = BUMPER_W + 30; x < LW - BUMPER_W; x += 38) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, LH); ctx.stroke(); }

    if (leftGlow > 0) leftGlow--;
    if (rightGlow > 0) rightGlow--;
    ctx.fillStyle = leftGlow > 0 ? '#38bdf8' : '#0284c7'; ctx.fillRect(0, 0, BUMPER_W, LH);
    ctx.fillStyle = rightGlow > 0 ? '#38bdf8' : '#0284c7'; ctx.fillRect(LW - BUMPER_W, 0, BUMPER_W, LH);

    if ((phase === 'aim_x' || phase === 'aim_power') && activeBall) {
      ctx.save(); ctx.strokeStyle = 'rgba(220,38,38,0.5)'; ctx.setLineDash([7, 7]); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(activeBall.position.x, activeBall.position.y); ctx.lineTo(activeBall.position.x, 120); ctx.stroke(); ctx.restore();
    }

    if (phase === 'aim_power') {
      const gx = LW - BUMPER_W - 28, gy = 260, gw = 18, gh = 200;
      ctx.fillStyle = 'rgba(15,23,42,0.85)'; ctx.fillRect(gx - 3, gy - 3, gw + 6, gh + 6);
      const fillH = gh * powerRatio;
      const grad = ctx.createLinearGradient(0, gy + gh, 0, gy);
      grad.addColorStop(0, '#38bdf8'); grad.addColorStop(0.5, '#facc15'); grad.addColorStop(1, '#ef4444');
      ctx.fillStyle = grad; ctx.fillRect(gx, gy + gh - fillH, gw, fillH);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(gx, gy, gw, gh);
    }

    pins.forEach(p => {
      ctx.save(); ctx.translate(p.position.x, p.position.y);
      ctx.fillStyle = p._isBonus ? '#facc15' : '#ffffff'; ctx.strokeStyle = p._isBonus ? '#b45309' : '#dc2626'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, PIN_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (p._isBonus) { ctx.fillStyle = '#92400e'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('★', 0, 5); }
      ctx.restore();
    });

    if (activeBall) {
      const isMiracle = (phase === 'rolling' && shotEffect === 'miracle');
      ctx.save();
      ctx.fillStyle = isMiracle ? '#facc15' : '#dc2626';
      ctx.strokeStyle = isMiracle ? '#ef4444' : '#fde047';
      ctx.lineWidth = isMiracle ? 6 : 3;
      ctx.beginPath(); ctx.arc(activeBall.position.x, activeBall.position.y, isMiracle ? BALL_R * 2.2 : BALL_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    rafId = requestAnimationFrame(loop);
  }
};
;;