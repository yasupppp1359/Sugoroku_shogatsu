/**
 * mg_baseball.js (自分でトス→スペース×3→打つ！リズム変化・完全版)
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.baseball = function(container, context, onComplete) {
  const team = context.team || { name: 'テストチーム', members: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] };
  const members = team.members;
  const n = members.length;
  const hardMode = !!context.hardMode;

  const ballsPerPerson = (n >= 4) ? 3 : 4;
  const totalTeamBalls = ballsPerPerson * n;
  const clearLine = hardMode ? 14 : 12;

  const W = 880, H = 320, GROUND_Y = 268;
  const SPOT_XS =[130, 330, 530, 740];

; // 0:トス開始 → 1 → 2 → 3(バッター)
  const TOOLS = ['⚾', '🍳', '🎾', '🏏'];

  container.innerHTML = `
    <div style="position:relative;background:#0f172a;border:3px solid #10b981;border-radius:16px;padding:8px 12px;width:100%;max-width:960px;height:100%;display:flex;flex-direction:column;gap:6px;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;flex-shrink:0;">
        <div style="font-size:clamp(14px,2.1vw,23px);font-weight:900;color:#fde047;">
          ⚾ ${team.name} リズムトス＆ホームラン！（目標 ${clearLine}点以上）
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <span id="bb-speed-tag" style="background:#7c3aed;color:#fff;padding:3px 10px;border-radius:10px;font-weight:900;font-size:13px;">スピード: ふつう</span>
          <span id="bb-score" style="background:#059669;color:#fff;padding:3px 12px;border-radius:12px;font-weight:900;font-size:clamp(14px,2vw,20px);">合計 0 点</span>
          <span id="bb-remain" style="background:#2563eb;color:#fff;padding:3px 12px;border-radius:12px;font-weight:900;font-size:clamp(14px,2vw,20px);">準備中</span>
        </div>
      </div>

      <div style="position:relative;flex:1;min-height:0;background:linear-gradient(to bottom,#38bdf8,#bae6fd 78%,#4ade80 78%);border-radius:12px;overflow:hidden;">
        <canvas id="bb-canvas" width="${W}" height="${H}" style="width:100%;height:100%;display:block;"></canvas>
        <div id="bb-banner" class="hidden" style="position:absolute;top:24%;left:50%;transform:translate(-50%,-50%);font-size:clamp(22px,4.5vw,46px);font-weight:900;color:#fde047;text-shadow:0 3px 10px rgba(0,0,0,0.85);pointer-events:none;white-space:nowrap;"></div>
      </div>

      <button id="bb-main-btn" class="btn-primary" style="height:clamp(54px,14vh,82px);font-size:clamp(16px,2.5vw,24px);border:3px solid #fde047;flex-shrink:0;">
        ⚾ 【スペースキー】で自分でトス開始！
      </button>

      <div id="bb-overlay" style="position:absolute;inset:0;background:rgba(15,23,42,0.93);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:16px;z-index:20;">
        <h2 id="bb-ov-title" style="font-size:clamp(20px,3.2vw,34px);color:#fde047;margin-bottom:8px;">⚾ リズムトス＆ホームラン（全${totalTeamBalls}球）</h2>
        <p id="bb-ov-desc" style="font-size:clamp(13px,1.9vw,19px);line-height:1.5;margin-bottom:16px;">
          1人 <b>${ballsPerPerson}球ずつ</b> 挑戦！<br>
          <b>①【スペース】で自分でトス → ②枠に入ったら【スペース】→ ③【スペース】→ ④【スペース】で打つ！</b><br>
          （1球ごとに速さが変わります！HR <b>+3点</b> / ヒット <b>+1点</b>）<br>
          まずは <b>1人目：${members[0].name}</b> からスタート！
        </p>
        <button id="bb-ov-btn" class="btn-primary btn-big">🔥 【スペースキー】で打席へ！（${members[0].name}）</button>
      </div>
    </div>
  `;

  const canvas = document.getElementById('bb-canvas'), ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('bb-score'), remainEl = document.getElementById('bb-remain');
  const speedTag = document.getElementById('bb-speed-tag'), bannerEl = document.getElementById('bb-banner');
  const mainBtn = document.getElementById('bb-main-btn'), overlay = document.getElementById('bb-overlay');
  const ovTitle = document.getElementById('bb-ov-title'), ovDesc = document.getElementById('bb-ov-desc');
  const ovBtn = document.getElementById('bb-ov-btn');

  const SPEEDS = [
    { label: '⚡ 速い球！', segMs: hardMode ? 430 : 490, bg: '#dc2626' },
    { label: '🔥 ふつうの球', segMs: hardMode ? 560 : 640, bg: '#7c3aed' },
    { label: '🐢 ゆっくり変化球', segMs: hardMode ? 710 : 810, bg: '#0284c7' }
  ];

  let points = 0, playerIdx = 0, ballInTurn = 0;
  let phase = 'handoff'; // handoff, ready_toss, flying, cooldown, ended
  let segIdx = 0; // 1:枠1へ, 2:枠2へ, 3:バッター枠へ
  let segStartMs = 0, segDurMs = 600, currentArc = 100;
  let currentSpeed = SPEEDS[1];
  let swingAnim =[0, 0, 0, 0];
  let hrBall = null, rafId = null;

  function showBanner(text, color = '#fde047') {
    bannerEl.textContent = text;
    bannerEl.style.color = color;
    bannerEl.classList.remove('hidden');
    setTimeout(() => { if (phase !== 'ended') bannerEl.classList.add('hidden'); }, 750);
  }

  function updateStatusUI() {
    const left = ballsPerPerson - ballInTurn;
    remainEl.textContent = `${members[playerIdx].name}：あと ${left}球`;
    if (phase === 'ready_toss') {
      mainBtn.textContent = '⚾ 【スペースキー】で自分でトス開始！';
    } else if (phase === 'flying') {
      mainBtn.textContent = segIdx === 3 ? '🏏 【スペースキー】で打つ！！' : `✨ 【スペースキー】でトス！（${segIdx}/3）`;
    }
  }

  function startBatterTurn() {
    overlay.classList.add('hidden');
    ballInTurn = 0;
    AssetManager.speak(`${members[playerIdx].name}さんの番！`);
    prepareNextBall();
  }

  function prepareNextBall() {
    if (phase === 'ended') return;
    if (ballInTurn >= ballsPerPerson) {
      playerIdx++;
      if (playerIdx >= n) { finishBaseball(); return; }
      phase = 'handoff';
      ovTitle.textContent = `🔄 バッター交代！`;
      ovDesc.innerHTML = `現在のチーム合計：<b>${points}点</b>（目標 ${clearLine}点）<br>次は <b>${playerIdx + 1}人目：${members[playerIdx].name}</b>（${ballsPerPerson}球）に交代！`;
      ovBtn.textContent = `🔥 【スペースキー】で打席へ！（${members[playerIdx].name}）`;
      overlay.classList.remove('hidden');
      return;
    }

    currentSpeed = SPEEDS[Math.floor(Math.random() * SPEEDS.length)];
    speedTag.textContent = currentSpeed.label;
    speedTag.style.background = currentSpeed.bg;
    segIdx = 0;
    hrBall = null;
    phase = 'ready_toss';
    updateStatusUI();
  }

  function launchSegment(nextSeg) {
    segIdx = nextSeg;
    segStartMs = performance.now();
    segDurMs = currentSpeed.segMs * (0.92 + Math.random() * 0.16);
    currentArc = 80 + Math.random() * 55;
    phase = 'flying';
    updateStatusUI();
  }

  function getBallPos(now) {
    if (hrBall) {
      const t = (now - hrBall.start) / 600;
      return { x: hrBall.x + t * hrBall.vx, y: hrBall.y + t * hrBall.vy + 0.5 * 300 * t * t, p: 0 };
    }
    if (phase === 'ready_toss') return { x: SPOT_XS[0], y: GROUND_Y - 56, p: 0 };
    if (phase !== 'flying') return { x: -100, y: -100, p: 0 };
    const sx = SPOT_XS[segIdx - 1], ex = SPOT_XS[segIdx];
    const p = Math.min(1.25, (now - segStartMs) / segDurMs);
    const x = sx + (ex - sx) * p;
    const baseY = GROUND_Y - 56;
    const y = baseY - Math.sin(Math.min(1, p) * Math.PI) * currentArc + (p > 1 ? (p - 1) * 260 : 0);
    return { x, y, p };
  }
  function handleAction() {
    if (phase === 'handoff') {
      AssetManager.playSE('button');
      startBatterTurn();
      return;
    }
    if (phase === 'ready_toss') {
      ballInTurn++;
      swingAnim[0] = 10;
      AssetManager.playSE('dice');
      launchSegment(1);
      return;
    }
    if (phase !== 'flying') return;

    swingAnim[segIdx] = 10;
    const now = performance.now();
    const { x, y, p } = getBallPos(now);
    const diff = Math.abs(p - 1.0);

    if (segIdx < 3) {
      if (diff <= 0.19) {
        AssetManager.playSE('step');
        launchSegment(segIdx + 1);
      } else {
        AssetManager.playSE('minus');
        showBanner('トス失敗！次の球へ', '#f87171');
        phase = 'cooldown';
        setTimeout(prepareNextBall, 750);
      }
    } else {
      if (diff <= 0.075) {
        points += 3;
        scoreEl.textContent = `合計 ${points} 点`;
        AssetManager.playSE('fanfare');
        AssetManager.triggerFX('positive');
        showBanner('🔥 HOME RUN!! +3点', '#fde047');
        hrBall = { x, y, vx: -440, vy: -360, start: now };
        phase = 'cooldown';
        setTimeout(prepareNextBall, 850);
      } else if (diff <= 0.18) {
        points += 1;
        scoreEl.textContent = `合計 ${points} 点`;
        AssetManager.playSE('plus');
        showBanner('⚾ HIT! +1点', '#34d399');
        hrBall = { x, y, vx: -320, vy: -180, start: now };
        phase = 'cooldown';
        setTimeout(prepareNextBall, 800);
      } else {
        AssetManager.playSE('minus');
        showBanner('空振り！次の球へ', '#f87171');
        phase = 'cooldown';
        setTimeout(prepareNextBall, 750);
      }
    }
  }

  const onKeyDown = (e) => {
    if (e.code === 'Space') { e.preventDefault(); handleAction(); }
  };
  window.addEventListener('keydown', onKeyDown);
  ovBtn.onclick = handleAction;
  mainBtn.onpointerdown = (e) => { e.preventDefault(); handleAction(); };

  function finishBaseball() {
    if (phase === 'ended') return;
    phase = 'ended';
    window.removeEventListener('keydown', onKeyDown);
    cancelAnimationFrame(rafId);

    const success = points >= clearLine;
    let reward = 0;
    if (!hardMode) {
      if (points >= 20) reward = 100000;
      else if (points >= 15) reward = 60000;
      else if (points >= 12) reward = 30000;
    } else {
      if (points >= 22) reward = 120000;
      else if (points >= 17) reward = 70000;
      else if (points >= 14) reward = 40000;
    }

    AssetManager.playSE(success ? 'fanfare' : 'minus');
    showBanner(success ? `🎉 CLEAR! 合計 ${points}点！` : `終了… 合計 ${points}点`, success ? '#34d399' : '#f87171');
    setTimeout(() => {
      onComplete({ success, reward, score: points, message: `全員（計${totalTeamBalls}球）で合計 ${points}点 獲得！（目標 ${clearLine}点）` });
    }, 1500);
  }

  function loop() {
    const now = performance.now();
    if (phase === 'flying') {
      const { p } = getBallPos(now);
      if (p > 1.22) {
        AssetManager.playSE('minus');
        showBanner('落球！次の球へ', '#f87171');
        phase = 'cooldown';
        setTimeout(prepareNextBall, 700);
      }
    }

    ctx.clearRect(0, 0, W, H);
    const curName = members[playerIdx]?.name || '';

    SPOT_XS.forEach((sx, i) => {
      const zoneY = GROUND_Y - 56;
      const isTarget = (phase === 'ready_toss' && i === 0) || (phase === 'flying' && i === segIdx);
      ctx.save();
      ctx.strokeStyle = isTarget ? '#fde047' : 'rgba(255,255,255,0.55)';
      ctx.lineWidth = isTarget ? 5 : 2.5;
      ctx.beginPath(); ctx.arc(sx, zoneY, i === 3 ? 25 : 22, 0, Math.PI * 2); ctx.stroke();
      if (i === 3 && isTarget) {
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(sx, zoneY, 10, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();

      if (swingAnim[i] > 0) swingAnim[i]--;
      ctx.save();
      ctx.translate(sx, GROUND_Y - 20);
      ctx.font = 'bold 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(i === 3 ? '🧢' : '😀', 0, 0);
      ctx.save();
      ctx.translate(i === 3 ? -15 : 15, -10);
      ctx.rotate(swingAnim[i] > 0 ? (i === 3 ? 0.9 : -0.9) : 0.2);
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(TOOLS[i], 0, 0);
      ctx.restore();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(i === 0 ? `${curName}(開始)` : i === 3 ? `${curName}(打者)` : `トス${i}`, 0, 42);
      ctx.restore();
    });

    const bp = getBallPos(now);
    if (bp.x > -40 && bp.x < W + 40) {
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(bp.x, bp.y, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);
};
