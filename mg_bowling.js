/**
 * mg_bowling.js (チーム跨ぎ・交代ボタン待機対応・大改造完全版)
 * ミニゲーム：協力バンクショット・15ピンボウリング（Matter.js使用・3フレーム制）
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.bowling = function(container, context, onComplete) {
  const battleTeams = context.battleTeams || null;
  const isBattle = Array.isArray(battleTeams) && battleTeams.length > 0;
  const singleTeam = context.team || { name: 'テストチーム', members: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] };
  const teamsList = isBattle ? battleTeams : [singleTeam];

  if (typeof Matter === 'undefined') {
    container.innerHTML = `<div style="background:#fff;color:#000;padding:24px;border-radius:16px;text-align:center;">
      <p>物理エンジン(Matter.js)が読み込まれていません（オフライン等）</p>
      <button id="bw-err-ok" class="btn-primary" style="margin-top:12px;">進む</button>
    </div>`;
    document.getElementById('bw-err-ok').onclick = () => {
      if (isBattle) onComplete({ scores: teamsList.map((t, i) => ({ team: t, score: 80 - i * 10 })) });
      else onComplete({ success: true, reward: 50000, score: 85 });
    };
    return;
  }

  const LW = 480;
  const LH = 540;
  const BUMPER_W = 24;
  const PIN_R = 12;

  const BALL_TYPES = [
    { id: 'normal', name: '⚾ ノーマル球', radius: 16, density: 0.0080, speedMul: 1.00, color: '#dc2626', desc: '標準的なボール！' },
    { id: 'big',    name: '🔴 メガ球 (2倍サイズ)', radius: 29, density: 0.0064, speedMul: 0.84, color: '#ea580c', desc: '超デカい！ただし威力2割ダウン' },
    { id: 'split',  name: '💠 分裂ミラージュ球', radius: 9,  density: 0.0062, speedMul: 1.05, color: '#06b6d4', desc: '壁に当たると対称位置にも分裂し計4球に！' }
  ];

  function calcBowlingReward(score) {
    if (score < 50) return 0;
    return 10000 + Math.floor((score - 50) / 5) * 10000;
  }

  container.innerHTML = `
    <div style="position:relative;background:#0f172a;border:3px solid #38bdf8;border-radius:16px;padding:8px 10px;width:100%;max-width:980px;height:100%;display:flex;gap:12px;touch-action:none;overflow:hidden;">
      <!-- 左側：主役のボウリングレーン -->
      <div style="position:relative;height:100%;aspect-ratio:480/540;max-width:54%;background:#1e293b;border-radius:12px;overflow:hidden;border:3px solid #94a3b8;flex-shrink:0;touch-action:none;">
        <canvas id="bw-canvas" width="${LW}" height="${LH}" style="width:100%;height:100%;display:block;touch-action:none;"></canvas>
        <div id="bw-bank-banner" class="hidden" style="position:absolute;top:45%;left:50%;transform:translate(-50%,-50%);max-width:92%;padding:6px 14px;border-radius:14px;font-size:clamp(13px,2.1vw,21px);font-weight:900;color:#fff;pointer-events:none;text-shadow:0 2px 6px rgba(0,0,0,0.75);white-space:nowrap;"></div>
      </div>

      <!-- 右側：スコア表＆手番＆交代スタートボタン -->
      <div style="flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;justify-content:space-between;gap:5px;color:#fff;overflow-y:auto;">
        <div>
          <h2 style="font-size:clamp(14px,2vw,22px);color:#fde047;margin-bottom:2px;">
            🎳 ${isBattle ? 'チーム対抗！15ピンボウリング' : 'バンクショット・15ピンボウリング'}
          </h2>
          <div id="bw-ball-badge" style="background:#334155;border:2px solid #38bdf8;border-radius:10px;padding:4px 8px;font-size:clamp(11px,1.4vw,14px);font-weight:900;color:#e0f2fe;">
            今回の球：⚾ ノーマル球
          </div>
        </div>

        ${isBattle ? `<div id="bw-battle-board" style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;"></div>` : ''}

        <table style="width:100%;border-collapse:collapse;background:#1e293b;border:2px solid #64748b;text-align:center;font-weight:900;">
          <thead>
            <tr style="background:#334155;font-size:clamp(10px,1.3vw,13px);">
              <th style="padding:3px;border:1px solid #64748b;">1F</th>
              <th style="padding:3px;border:1px solid #64748b;">2F</th>
              <th style="padding:3px;border:1px solid #64748b;">3F(最大3球)</th>
              <th style="padding:3px;border:1px solid #64748b;color:#fde047;">★BNS</th>
              <th style="padding:3px;border:1px solid #64748b;color:#34d399;">合計</th>
            </tr>
          </thead>
          <tbody>
            <tr style="font-size:clamp(12px,1.8vw,18px);">
              <td id="bw-f1-rolls" style="padding:3px;border:1px solid #64748b;">-</td>
              <td id="bw-f2-rolls" style="padding:3px;border:1px solid #64748b;">-</td>
              <td id="bw-f3-rolls" style="padding:3px;border:1px solid #64748b;">-</td>
              <td id="bw-bonus-cell" rowspan="2" style="padding:3px;border:1px solid #64748b;color:#fde047;font-size:clamp(16px,2.3vw,24px);">+0</td>
              <td id="bw-total-cell" rowspan="2" style="padding:3px;border:1px solid #64748b;color:#34d399;font-size:clamp(18px,2.6vw,28px);">0</td>
            </tr>
            <tr style="font-size:clamp(12px,1.6vw,16px);color:#93c5fd;">
              <td id="bw-f1-sum" style="padding:2px;border:1px solid #64748b;">-</td>
              <td id="bw-f2-sum" style="padding:2px;border:1px solid #64748b;">-</td>
              <td id="bw-f3-sum" style="padding:2px;border:1px solid #64748b;">-</td>
            </tr>
          </tbody>
        </table>

        <div id="bw-turn-box" style="background:linear-gradient(135deg,#1e3a8a,#1d4ed8);border:2px solid #60a5fa;border-radius:12px;padding:6px 8px;text-align:center;">
          <div id="bw-turn-player" style="font-size:clamp(14px,2.1vw,22px);font-weight:900;color:#fde047;">準備中</div>
          <div id="bw-turn-rule" style="font-size:clamp(11px,1.4vw,14px);color:#bae6fd;font-weight:bold;margin-top:2px;">-</div>
          <div id="bw-timer" style="font-size:clamp(15px,2.2vw,24px);font-weight:900;color:#fff;margin-top:2px;">待機中</div>
          <button id="bw-handoff-btn" class="btn-primary hidden" style="margin-top:6px;padding:7px 18px;">▶️ 準備OK！投球開始</button>
        </div>

        <div style="font-size:11px;color:#94a3b8;text-align:center;">
          ${isBattle
            ? '対抗戦：1位 +100,000円 / 2位 +50,000円 / 3位 0円'
            : '報酬：50点〜10,000円（以降5点ごとに+10,000円！）'}
        </div>
      </div>

      <!-- ルール説明・スタート画面 -->
      <div id="bw-intro" style="position:absolute;inset:0;background:rgba(15,23,42,0.94);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:16px;overflow-y:auto;z-index:20;">
        <h2 style="font-size:clamp(18px,3vw,30px);color:#fde047;margin-bottom:6px;">
          🎳 ${isBattle ? 'チーム対抗！3フレーム・ボウリングバトル' : '協力バンクショット・15ピンボウリング'}
        </h2>
        <p style="font-size:clamp(12px,1.7vw,17px);line-height:1.45;margin-bottom:14px;">
          ① <b>15本揃っている時（1球目）</b>は左右の壁に1回当てないとピンをすり抜けます！<br>
          ② <b>2球目以降（残りピン時）</b>は自由投球！しかも<b>壁に当てると1バウンドごとに威力2倍！</b><br>
          ③ <b>ボールは3種類ランダム</b>（ノーマル / メガ球 / 壁で対称4球に増える分裂球！）<br>
          ④ 金色ボーナスピン（1〜2本）を倒すと1本 <b>+5点</b>！<br>
          ${isBattle
            ? '🔥 1フレームごとにチーム交代で3フレーム勝負！（渡してから「投球開始」でタイマー開始）'
            : '💰 <b>50点で10,000円</b>、以降<b>5点ごとに+10,000円</b>！'}
        </p>
        <button id="bw-start-btn" class="btn-primary btn-big">🎳 スタート！</button>
      </div>
    </div>
  `;

  const canvas = document.getElementById('bw-canvas');
  const ctx = canvas.getContext('2d');
  const bankBanner = document.getElementById('bw-bank-banner');
  const ballBadge = document.getElementById('bw-ball-badge');
  const handoffBtn = document.getElementById('bw-handoff-btn');

  const { Engine, World, Bodies, Body, Events } = Matter;
  const engine = Engine.create();
  engine.gravity.y = 0;

  const CAT_WALL = 0x0001;
  const CAT_BALL = 0x0002;
  const CAT_PIN  = 0x0004;

  const leftBumper = Bodies.rectangle(BUMPER_W / 2, LH / 2, BUMPER_W, LH, {
    isStatic: true, restitution: 0.92, friction: 0,
    collisionFilter: { category: CAT_WALL }
  });
  const rightBumper = Bodies.rectangle(LW - BUMPER_W / 2, LH / 2, BUMPER_W, LH, {
    isStatic: true, restitution: 0.92, friction: 0,
    collisionFilter: { category: CAT_WALL }
  });
  leftBumper._isBumper = true;
  rightBumper._isBumper = true;
  World.add(engine.world, [leftBumper, rightBumper]);

  const teamStates = teamsList.map(t => ({
    team: t,
    frameRolls: [[], [], []],
    allRollsFlat: [],
    bonusPoints: 0,
    playerIdx: 0
  }));

  let frame = 1;
  let activeTeamIdx = 0;
  let ballInFrame = 1;

  let pins = [];
  let activeBalls = [];
  let currentBallType = BALL_TYPES[0];
  let requireBank = true;
  let banked = false;
  let hasSplit = false;
  let leftGlow = 0;
  let rightGlow = 0;

  let phase = 'intro'; // intro, handoff, aim, rolling, settling, ended
  let aimStartMs = 0;
  let rollStartMs = 0;
  let rafId = null;

  let dragging = false;
  let swipeHistory = [];

  function spawnPins() {
    pins.forEach(p => World.remove(engine.world, p));
    pins = [];

    const rows = [5, 4, 3, 2, 1];
    const startY = 74;
    const gapY = 36;
    const gapX = 43;

    const bonusCount = Math.random() < 0.45 ? 2 : 1;
    const bonusSet = new Set();
    while (bonusSet.size < bonusCount) {
      bonusSet.add(Math.floor(Math.random() * 15));
    }

    let idx = 0;
    rows.forEach((cnt, r) => {
      const y = startY + r * gapY;
      const rowWidth = (cnt - 1) * gapX;
      for (let c = 0; c < cnt; c++) {
        const x = LW / 2 - rowWidth / 2 + c * gapX;
        const p = Bodies.circle(x, y, PIN_R, {
          restitution: 0.86,
          friction: 0.04,
          frictionAir: 0.024,
          density: 0.0018,
          collisionFilter: { category: CAT_PIN, mask: CAT_WALL | CAT_PIN | CAT_BALL }
        });
        p._initX = x;
        p._initY = y;
        p._isBonus = bonusSet.has(idx);
        pins.push(p);
        World.add(engine.world, p);
        idx++;
      }
    });
  }

  function clearBalls() {
    activeBalls.forEach(b => World.remove(engine.world, b));
    activeBalls = [];
  }

  function spawnBallForAim() {
    clearBalls();
    currentBallType = BALL_TYPES[Math.floor(Math.random() * BALL_TYPES.length)];
    requireBank = (pins.length === 15);
    banked = !requireBank;
    hasSplit = false;

    const mainBall = Bodies.circle(LW / 2, LH - 64, currentBallType.radius, {
      restitution: 0.88,
      friction: 0.005,
      frictionAir: 0.006,
      density: currentBallType.density,
      collisionFilter: { category: CAT_BALL, mask: banked ? (CAT_WALL | CAT_PIN) : CAT_WALL }
    });
    mainBall._isMain = true;
    mainBall._ballType = currentBallType;
    mainBall._powerMult = 1;
    activeBalls = [mainBall];
    World.add(engine.world, mainBall);

    ballBadge.innerHTML = `今回の球：<b>${currentBallType.name}</b><br><small style="color:#cbd5e1;">${currentBallType.desc}</small>`;
  }

  Events.on(engine, 'collisionStart', (evt) => {
    if (phase !== 'rolling') return;
    evt.pairs.forEach(pair => {
      const { bodyA, bodyB } = pair;
      const b = activeBalls.includes(bodyA) ? bodyA : activeBalls.includes(bodyB) ? bodyB : null;
      const wall = (b === bodyA && bodyB._isBumper) ? bodyB : (b === bodyB && bodyA._isBumper) ? bodyA : null;

      if (b && wall) {
        if (wall === leftBumper) leftGlow = 20;
        if (wall === rightBumper) rightGlow = 20;

        if (requireBank && !banked) {
          banked = true;
          activeBalls.forEach(ab => { ab.collisionFilter.mask = CAT_WALL | CAT_PIN; });
          AssetManager.playSE('plus');
          showBankMsg('BANK OK! 実体化!', '#10b981');
        } else if (!requireBank) {
          b._powerMult = Math.min(8, (b._powerMult || 1) * 2);
          Body.setDensity(b, b.density * 2);
          Body.setVelocity(b, { x: b.velocity.x * 1.12, y: b.velocity.y * 1.12 });
          AssetManager.playSE('plus');
          showBankMsg(`💥 バンパーブースト！威力 ×${b._powerMult}！`, '#f97316');
        } else {
          AssetManager.playSE('hit');
        }

        if (currentBallType.id === 'split' && !hasSplit) {
          hasSplit = true;
          AssetManager.playSE('happening');
          if (requireBank) showBankMsg('💠 4球に分裂＆対称出現!!', '#06b6d4');

          const vx = b.velocity.x;
          const vy = b.velocity.y;
          const speed = Math.hypot(vx, vy);
          const baseAngle = Math.atan2(vy, vx);
          const pos = b.position;

          Body.setVelocity(b, {
            x: Math.cos(baseAngle - 0.14) * speed,
            y: Math.sin(baseAngle - 0.14) * speed
          });

          const cloneOpt = {
            restitution: 0.88, friction: 0.005, frictionAir: 0.006,
            density: b.density,
            collisionFilter: { category: CAT_BALL, mask: CAT_WALL | CAT_PIN }
          };

          const b2 = Bodies.circle(pos.x, pos.y + 4, currentBallType.radius, cloneOpt);
          b2._ballType = currentBallType;
          b2._powerMult = b._powerMult;
          Body.setVelocity(b2, {
            x: Math.cos(baseAngle + 0.14) * speed,
            y: Math.sin(baseAngle + 0.14) * speed
          });

          const symX = Math.max(BUMPER_W + 12, Math.min(LW - BUMPER_W - 12, LW - pos.x));
          const symAngle = Math.atan2(vy, -vx);

          const b3 = Bodies.circle(symX, pos.y, currentBallType.radius, cloneOpt);
          b3._ballType = currentBallType;
          b3._powerMult = b._powerMult;
          Body.setVelocity(b3, {
            x: Math.cos(symAngle - 0.14) * speed,
            y: Math.sin(symAngle - 0.14) * speed
          });

          const b4 = Bodies.circle(symX, pos.y + 4, currentBallType.radius, cloneOpt);
          b4._ballType = currentBallType;
          b4._powerMult = b._powerMult;
          Body.setVelocity(b4, {
            x: Math.cos(symAngle + 0.14) * speed,
            y: Math.sin(symAngle + 0.14) * speed
          });

          activeBalls.push(b2, b3, b4);
          World.add(engine.world, [b2, b3, b4]);
        }
      }

      if ((bodyA.collisionFilter.category === CAT_PIN || bodyB.collisionFilter.category === CAT_PIN) && banked) {
        AssetManager.playSE('hit');
      }
    });
  });

  function showBankMsg(txt, bg) {
    bankBanner.textContent = txt;
    bankBanner.style.background = bg;
    bankBanner.classList.remove('hidden');
  }

  function startTurn(needHandoffBtn = true) {
    bankBanner.classList.add('hidden');
    spawnBallForAim();
    updateScoreBoard();

    const ts = teamStates[activeTeamIdx];
    const m = ts.team.members[ts.playerIdx % ts.team.members.length];
    const label = `${isBattle ? `[${ts.team.name}] ` : ''}F${frame}-${ballInFrame}球目：${m.name}`;

    if (needHandoffBtn) {
      // ★渡してからボタンを押して10秒タイマー開始！
      phase = 'handoff';
      document.getElementById('bw-turn-player').textContent = `🔄 次は ${label}`;
      document.getElementById('bw-turn-rule').textContent = 'スマホを渡したら下のボタンを押してね！';
      document.getElementById('bw-timer').textContent = '待機中…';
      handoffBtn.textContent = `▶️ ${m.name} 準備OK！（投球開始）`;
      handoffBtn.classList.remove('hidden');
      handoffBtn.onclick = () => {
        if (phase !== 'handoff') return;
        AssetManager.playSE('button');
        handoffBtn.classList.add('hidden');
        beginAim(ts, m, label);
      };
    } else {
      handoffBtn.classList.add('hidden');
      beginAim(ts, m, label);
    }
  }

  function beginAim(ts, m, label) {
    phase = 'aim';
    aimStartMs = Date.now();
    document.getElementById('bw-turn-player').textContent = `${label} の番！`;
    document.getElementById('bw-turn-rule').textContent = requireBank
      ? '⚠️ 15本あり：左右の壁に1回当ててから倒そう！'
      : '✨ 自由投球：直接狙ってもOK！壁当てで威力2倍！';
    AssetManager.speak(`${isBattle ? ts.team.name + '、' : ''}${frame}フレーム目、${m.name}さんの番です！`);
  }

  function launchBall(vx, vy) {
    const mainBall = activeBalls[0];
    if (phase !== 'aim' || !mainBall) return;
    phase = 'rolling';
    rollStartMs = Date.now();
    dragging = false;
    AssetManager.playSE('jump');
    const mul = currentBallType.speedMul;
    const clampedVy = Math.min(-11, Math.max(-26, vy)) * mul;
    const clampedVx = Math.max(-18, Math.min(18, vx)) * mul;
    Body.setVelocity(mainBall, { x: clampedVx, y: clampedVy });
  }

  function toLanePos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * LW,
      y: ((e.clientY - r.top) / r.height) * LH,
      t: Date.now()
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    const mainBall = activeBalls[0];
    if (phase !== 'aim' || !mainBall) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    dragging = true;
    const p = toLanePos(e);
    swipeHistory = [p];
    const rad = currentBallType.radius;
    const nx = Math.max(BUMPER_W + rad + 4, Math.min(LW - BUMPER_W - rad - 4, p.x));
    Body.setPosition(mainBall, { x: nx, y: LH - 64 });
  });

  canvas.addEventListener('pointermove', (e) => {
    const mainBall = activeBalls[0];
    if (!dragging || phase !== 'aim' || !mainBall) return;
    e.preventDefault();
    const p = toLanePos(e);
    swipeHistory.push(p);
    if (swipeHistory.length > 6) swipeHistory.shift();

    const rad = currentBallType.radius;
    const nx = Math.max(BUMPER_W + rad + 4, Math.min(LW - BUMPER_W - rad - 4, p.x));
    Body.setPosition(mainBall, { x: nx, y: LH - 64 });
  });

  canvas.addEventListener('pointerup', () => {
    if (!dragging || phase !== 'aim') return;
    dragging = false;
    if (swipeHistory.length >= 2) {
      const first = swipeHistory[0];
      const last = swipeHistory[swipeHistory.length - 1];
      const dt = Math.max(16, last.t - first.t);
      const dx = last.x - first.x;
      const dy = last.y - first.y;
      if (dy < -18) {
        const vx = (dx / dt) * 18;
        const vy = (dy / dt) * 20;
        launchBall(vx, vy);
      }
    }
  });

  function evaluateThrow() {
    if (phase === 'settling' || phase === 'ended') return;
    phase = 'settling';

    if (requireBank && !banked) {
      showBankMsg('NO BANK! (1球目は壁当て必須)', '#dc2626');
      AssetManager.playSE('minus');
    }

    const ts = teamStates[activeTeamIdx];
    let knocked = 0;
    const survivors = [];
    pins.forEach(p => {
      const dist = Math.hypot(p.position.x - p._initX, p.position.y - p._initY);
      const out = p.position.y < -10 || p.position.y > LH + 10;
      if (banked && (dist > 18 || out)) {
        knocked++;
        if (p._isBonus) {
          ts.bonusPoints += 5;
          showBankMsg('★BONUS PIN +5点!!', '#eab308');
          AssetManager.playSE('fanfare');
        }
        World.remove(engine.world, p);
      } else {
        Body.setVelocity(p, { x: 0, y: 0 });
        Body.setAngularVelocity(p, 0);
        survivors.push(p);
      }
    });
    pins = survivors;

    ts.frameRolls[frame - 1].push(knocked);
    ts.allRollsFlat.push(knocked);
    updateScoreBoard();

    setTimeout(() => advanceBowlingState(knocked), 1150);
  }

  function advanceBowlingState(lastKnocked) {
    const ts = teamStates[activeTeamIdx];
    ts.playerIdx++;
    const curRolls = ts.frameRolls[frame - 1];

    let frameFinishedForTeam = false;

    if (frame < 3) {
      if (ballInFrame === 1 && lastKnocked === 15) {
        frameFinishedForTeam = true;
      } else if (ballInFrame === 1) {
        ballInFrame = 2;
      } else {
        frameFinishedForTeam = true;
      }
    } else {
      if (ballInFrame === 1) {
        ballInFrame = 2;
        if (lastKnocked === 15) spawnPins();
      } else if (ballInFrame === 2) {
        const sum2 = curRolls[0] + curRolls[1];
        if (curRolls[0] === 15 || sum2 >= 15) {
          ballInFrame = 3;
          if (pins.length === 0) spawnPins();
        } else {
          frameFinishedForTeam = true;
        }
      } else {
        frameFinishedForTeam = true;
      }
    }

    if (frameFinishedForTeam) {
      if (isBattle && activeTeamIdx < teamStates.length - 1) {
        activeTeamIdx++;
        ballInFrame = 1;
        spawnPins();
      } else {
        if (frame >= 3) {
          finishBowling();
          return;
        }
        frame++;
        activeTeamIdx = 0;
        ballInFrame = 1;
        spawnPins();
      }
    }

    // 2球目・交代時は必ず「準備OK」ボタン待機を挟む！
    startTurn(true);
  }

  function calcScoreFor(ts) {
    let rIdx = 0;
    const fScores = [null, null, null];
    let running = 0;

    for (let f = 0; f < 2; f++) {
      const r = ts.frameRolls[f];
      if (r.length === 0) continue;
      if (r[0] === 15) {
        const n1 = ts.allRollsFlat[rIdx + 1] || 0;
        const n2 = ts.allRollsFlat[rIdx + 2] || 0;
        running += 15 + n1 + n2;
        fScores[f] = running;
        rIdx += 1;
      } else if (r.length >= 2) {
        const sum = r[0] + r[1];
        if (sum === 15) {
          const n1 = ts.allRollsFlat[rIdx + 2] || 0;
          running += 15 + n1;
        } else {
          running += sum;
        }
        fScores[f] = running;
        rIdx += 2;
      } else {
        running += r[0];
        fScores[f] = running;
        rIdx += 1;
      }
    }

    const r3 = ts.frameRolls[2];
    if (r3.length > 0) {
      running += r3.reduce((a, b) => a + b, 0);
      fScores[2] = running;
    }

    return { fScores, total: running + ts.bonusPoints };
  }

  function updateScoreBoard() {
    const curTs = teamStates[activeTeamIdx];
    const { fScores, total } = calcScoreFor(curTs);
    for (let f = 0; f < 3; f++) {
      const r = curTs.frameRolls[f];
      const txt = r.length === 0 ? '-' : r.map(v => v === 15 ? 'X' : v).join('|');
      document.getElementById(`bw-f${f + 1}-rolls`).textContent = txt;
      document.getElementById(`bw-f${f + 1}-sum`).textContent = fScores[f] !== null ? fScores[f] : '-';
    }
    document.getElementById('bw-bonus-cell').textContent = `+${curTs.bonusPoints}`;
    document.getElementById('bw-total-cell').textContent = total;

    if (isBattle) {
      const bb = document.getElementById('bw-battle-board');
      bb.innerHTML = teamStates.map((ts, idx) => {
        const sc = calcScoreFor(ts).total;
        const isAct = idx === activeTeamIdx;
        return `
          <div style="background:${isAct ? '#1e3a8a' : '#1e293b'};border:2px solid ${isAct ? '#fde047' : ts.team.color};border-radius:8px;padding:3px 6px;text-align:center;">
            <div style="font-size:10px;font-weight:bold;color:${ts.team.color || '#fff'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${ts.team.name}</div>
            <div style="font-size:15px;font-weight:900;color:#fff;">${sc}点</div>
          </div>
        `;
      }).join('');
    }
  }

  function finishBowling() {
    phase = 'ended';
    cancelAnimationFrame(rafId);
    handoffBtn.classList.add('hidden');

    if (isBattle) {
      const scores = teamStates.map(ts => ({ team: ts.team, score: calcScoreFor(ts).total }));
      const top = Math.max(...scores.map(s => s.score));
      AssetManager.playSE('fanfare');
      showBankMsg(`🏆 決着！最高 ${top}点！`, '#059669');
      setTimeout(() => onComplete({ scores }), 1600);
      return;
    }

    const total = calcScoreFor(teamStates[0]).total;
    const reward = calcBowlingReward(total);
    const success = reward > 0;

    AssetManager.playSE(success ? 'fanfare' : 'minus');
    showBankMsg(success ? `CLEAR!! ${total}点！` : `残念 ${total}点…`, success ? '#059669' : '#dc2626');

    setTimeout(() => {
      onComplete({
        success,
        reward,
        score: total,
        message: `3フレーム合計 ${total}点（うちボーナス+${teamStates[0].bonusPoints}点）でした！`
      });
    }, 1700);
  }

  document.getElementById('bw-start-btn').onclick = () => {
    AssetManager.playSE('button');
    document.getElementById('bw-intro').classList.add('hidden');
    spawnPins();
    startTurn(false); // 最初の1球目はスタート直後なのでそのまま開始
    rafId = requestAnimationFrame(loop);
  };

  function loop() {
    const now = Date.now();
    Engine.update(engine, 1000 / 60);

    if (phase === 'aim') {
      const rem = Math.max(0, 10 - (now - aimStartMs) / 1000);
      document.getElementById('bw-timer').textContent = `残り ${rem.toFixed(1)}秒`;
      if (rem <= 0) {
        const vx = Math.random() < 0.5 ? -10 : 10;
        launchBall(vx, -20);
      }
    } else if (phase === 'rolling' && activeBalls.length > 0) {
      document.getElementById('bw-timer').textContent = '転がり中！';
      const elapsed = now - rollStartMs;
      const allDone = activeBalls.every(b => {
        const spd = Math.hypot(b.velocity.x, b.velocity.y);
        const out = b.position.y < -25 || b.position.y > LH + 25;
        return out || (elapsed > 800 && spd < 0.7);
      });
      if (allDone || elapsed > 4300) {
        evaluateThrow();
      }
    } else if (phase === 'handoff') {
      document.getElementById('bw-timer').textContent = '交代待機中…';
    } else {
      document.getElementById('bw-timer').textContent = '集計中…';
    }

    ctx.clearRect(0, 0, LW, LH);

    ctx.fillStyle = '#fde68a';
    ctx.fillRect(BUMPER_W, 0, LW - BUMPER_W * 2, LH);
    ctx.strokeStyle = 'rgba(180, 83, 9, 0.15)';
    ctx.lineWidth = 2;
    for (let x = BUMPER_W + 30; x < LW - BUMPER_W; x += 38) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, LH); ctx.stroke();
    }

    if (leftGlow > 0) leftGlow--;
    if (rightGlow > 0) rightGlow--;
    ctx.fillStyle = leftGlow > 0 ? '#38bdf8' : '#0284c7';
    ctx.fillRect(0, 0, BUMPER_W, LH);
    ctx.fillStyle = rightGlow > 0 ? '#38bdf8' : '#0284c7';
    ctx.fillRect(LW - BUMPER_W, 0, BUMPER_W, LH);

    if (phase === 'aim' && activeBalls[0]) {
      const b = activeBalls[0];
      ctx.save();
      ctx.strokeStyle = requireBank ? 'rgba(220, 38, 38, 0.35)' : 'rgba(16, 185, 129, 0.45)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.position.x, b.position.y);
      ctx.lineTo(b.position.x, 190);
      ctx.stroke();
      ctx.restore();
    }

    pins.forEach(p => {
      ctx.save();
      ctx.translate(p.position.x, p.position.y);
      ctx.fillStyle = p._isBonus ? '#facc15' : '#ffffff';
      ctx.strokeStyle = p._isBonus ? '#b45309' : '#dc2626';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, PIN_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (p._isBonus) {
        ctx.fillStyle = '#92400e';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★', 0, 5);
      }
      ctx.restore();
    });

    activeBalls.forEach(b => {
      const rad = b._ballType ? b._ballType.radius : 16;
      const baseColor = b._ballType ? b._ballType.color : '#dc2626';
      ctx.save();
      ctx.globalAlpha = banked ? 1.0 : 0.42;
      ctx.fillStyle = banked ? (b._powerMult > 1 ? '#f97316' : baseColor) : '#64748b';
      ctx.strokeStyle = b._powerMult > 1 ? '#fde047' : (banked ? '#fde047' : '#ffffff');
      ctx.lineWidth = b._powerMult > 1 ? 5 : 3;
      ctx.beginPath();
      ctx.arc(b.position.x, b.position.y, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    rafId = requestAnimationFrame(loop);
  }
};