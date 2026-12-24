/**
 * mg_baseball.js (100倍対応・横画面フィット＆難易度調整完全版)
 * ミニゲーム：協力トス＆ホームランリレー（マルチタッチ同時プレイ・45秒）
 */
window.MiniGames = window.MiniGames || {};

window.MiniGames.baseball = function(container, context, onComplete) {
  const team = context.team || { name: 'テストチーム', members: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] };
  const members = team.members;
  const n = members.length;
  const hardMode = !!context.hardMode;
  const clearLine = hardMode ? 8 : 7;

  const totalFlyMs = hardMode ? 1950 : 2300;
  const segmentDurations = (n === 3)
    ? [totalFlyMs * 0.25, totalFlyMs * 0.375, totalFlyMs * 0.375]
    : [totalFlyMs * 0.25, totalFlyMs * 0.25,  totalFlyMs * 0.25,  totalFlyMs * 0.25];

  const TOOLS = ['🍳', '🎾', '🪵'];
  const W = 900;
  const H = 340;
  const GROUND_Y = 285;

  const cpuX = 70;
  const playerXs = members.map((_, i) => 220 + (i * (580 / Math.max(1, n - 1))));

  container.innerHTML = `
    <div style="position:relative;background:#0f172a;border:3px solid #10b981;border-radius:16px;padding:6px 10px;width:100%;max-width:980px;height:100%;display:flex;flex-direction:column;gap:6px;touch-action:none;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;flex-shrink:0;">
        <div style="font-size:clamp(14px,2.1vw,24px);font-weight:900;color:#fde047;">
          ⚾ 協力トス＆ホームラン！（目標 ${clearLine}点以上）
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <span id="bb-score" style="background:#059669;color:#fff;padding:3px 12px;border-radius:12px;font-weight:900;font-size:clamp(14px,2vw,20px);">現在 0 点</span>
          <span id="bb-timer" style="background:#dc2626;color:#fff;padding:3px 12px;border-radius:12px;font-weight:900;font-size:clamp(14px,2vw,20px);">残り 45.0秒</span>
        </div>
      </div>

      <div style="position:relative;flex:1;min-height:0;background:linear-gradient(to bottom,#38bdf8,#bae6fd 78%,#4ade80 78%);border-radius:12px;overflow:hidden;touch-action:none;">
        <canvas id="bb-canvas" width="${W}" height="${H}" style="width:100%;height:100%;display:block;"></canvas>
        <div id="bb-banner" class="hidden" style="position:absolute;top:24%;left:50%;transform:translate(-50%,-50%);font-size:clamp(22px,4.5vw,48px);font-weight:900;color:#fde047;text-shadow:0 3px 10px rgba(0,0,0,0.85);pointer-events:none;white-space:nowrap;"></div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(${n}, 1fr);gap:8px;height:clamp(54px,16vh,90px);flex-shrink:0;touch-action:none;">
        ${members.map((m, i) => {
          const isBatter = (i === n - 1);
          const icon = isBatter ? '🏏' : TOOLS[i % TOOLS.length];
          return `
            <button class="bb-pad-btn" data-idx="${i}" style="
              background:${isBatter ? 'linear-gradient(135deg,#dc2626,#991b1b)' : 'linear-gradient(135deg,#2563eb,#1d4ed8)'};
              color:#fff;border:2px solid #fde047;border-radius:12px;
              font-size:clamp(13px,1.9vw,19px);font-weight:900;touch-action:none;line-height:1.2;
            ">${icon} ${m.name}<br><small style="font-size:11px;">${isBatter ? 'バッター！' : 'トス役'}</small></button>
          `;
        }).join('')}
      </div>

      <div id="bb-intro" style="position:absolute;inset:0;background:rgba(15,23,42,0.92);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:14px;overflow-y:auto;z-index:20;">
        <h2 style="font-size:clamp(19px,3vw,32px);color:#fde047;margin-bottom:6px;">⚾ 協力トス＆ホームランリレー！</h2>
        <p style="font-size:clamp(12px,1.8vw,18px);line-height:1.45;margin-bottom:14px;">
          ボールが自分の<b>丸枠</b>に入った瞬間に下のボタンをタップ！<br>
          （ジャストで <b>HOME RUN +3点</b> / ヒット <b>+1点</b>・早すぎ遅すぎはアウト！）<br>
          45秒で <b>${clearLine}点以上</b> でクリア（最大 <b>${hardMode ? '120,000円' : '100,000円'}</b>）！
        </p>
        <button id="bb-start-btn" class="btn-primary btn-big">🔥 プレイボール！（45秒）</button>
      </div>
    </div>
  `;

  const canvas = document.getElementById('bb-canvas');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('bb-score');
  const timerEl = document.getElementById('bb-timer');
  const bannerEl = document.getElementById('bb-banner');

  let points = 0;
  let running = false;
  let ended = false;
  let gameStartMs = 0;
  const LIMIT_MS = 45000;

  let targetIdx = 0;
  let segStartX = cpuX;
  let segEndX = playerXs[0];
  let segStartMs = 0;
  let segDurMs = segmentDurations[0];
  let currentArc = 120;
  let swingAnim = new Array(n).fill(0);
  let hrBall = null;
  let rafId = null;

  AssetManager.speak(`協力トス＆ホームランリレー！${clearLine}点以上を目指して頑張ろう！`);

  function showBanner(text, color = '#fde047') {
    bannerEl.textContent = text;
    bannerEl.style.color = color;
    bannerEl.classList.remove('hidden');
    setTimeout(() => {
      if (!ended) bannerEl.classList.add('hidden');
    }, 680);
  }

  function startFromPitcher() {
    if (ended) return;
    targetIdx = 0;
    segStartX = cpuX;
    segEndX = playerXs[0];
    segStartMs = Date.now();
    const speedVar = 0.88 + Math.random() * 0.24;
    segDurMs = segmentDurations[0] * speedVar;
    currentArc = 85 + Math.random() * 75;
    hrBall = null;
  }

  function advanceToNextPlayer(fromIdx) {
    const nextIdx = fromIdx + 1;
    targetIdx = nextIdx;
    segStartX = playerXs[fromIdx];
    segEndX = playerXs[nextIdx];
    segStartMs = Date.now();
    const speedVar = 0.88 + Math.random() * 0.24;
    segDurMs = segmentDurations[nextIdx] * speedVar;
    currentArc = 85 + Math.random() * 75;
  }

  function getBallPos(now) {
    if (hrBall) {
      const t = (now - hrBall.start) / 600;
      return {
        x: hrBall.x + t * hrBall.vx,
        y: hrBall.y + t * hrBall.vy + 0.5 * 300 * t * t
      };
    }
    if (targetIdx < 0) return { x: -100, y: -100 };
    const p = Math.min(1.25, (now - segStartMs) / segDurMs);
    const x = segStartX + (segEndX - segStartX) * p;
    const baseY = GROUND_Y - 56;
    const y = baseY - Math.sin(Math.min(1, p) * Math.PI) * currentArc + (p > 1 ? (p - 1) * 260 : 0);
    return { x, y, p };
  }

  document.querySelectorAll('.bb-pad-btn').forEach(btn => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!running || ended) return;
      const idx = parseInt(btn.dataset.idx, 10);
      swingAnim[idx] = 10;

      if (idx !== targetIdx) return;

      const now = Date.now();
      const { p } = getBallPos(now);
      const diff = Math.abs(p - 1.0);
      const isBatter = (idx === n - 1);

      if (!isBatter) {
        if (diff <= 0.15) {
          AssetManager.playSE('step');
          advanceToNextPlayer(idx);
        } else {
          AssetManager.playSE('minus');
          showBanner('タイミングズレ！1から！', '#f87171');
          targetIdx = -1;
          setTimeout(startFromPitcher, 450);
        }
      } else {
        if (diff <= 0.065) {
          points += 3;
          scoreEl.textContent = `現在 ${points} 点`;
          AssetManager.playSE('fanfare');
          AssetManager.triggerFX('positive');
          showBanner('🔥 HOME RUN!! +3点', '#fde047');
          const cur = getBallPos(now);
          hrBall = { x: cur.x, y: cur.y, vx: 440, vy: -360, start: now };
          targetIdx = -1;
          setTimeout(startFromPitcher, 620);
        } else if (diff <= 0.15) {
          points += 1;
          scoreEl.textContent = `現在 ${points} 点`;
          AssetManager.playSE('plus');
          showBanner('⚾ HIT! +1点', '#34d399');
          const cur = getBallPos(now);
          hrBall = { x: cur.x, y: cur.y, vx: 320, vy: -180, start: now };
          targetIdx = -1;
          setTimeout(startFromPitcher, 560);
        } else {
          AssetManager.playSE('minus');
          showBanner('アウト…1から！', '#f87171');
          targetIdx = -1;
          setTimeout(startFromPitcher, 460);
        }
      }
    });
  });

  document.getElementById('bb-start-btn').onclick = () => {
    AssetManager.playSE('button');
    document.getElementById('bb-intro').classList.add('hidden');
    running = true;
    gameStartMs = Date.now();
    startFromPitcher();
    loop();
  };

  function finishBaseball() {
    if (ended) return;
    ended = true;
    running = false;
    cancelAnimationFrame(rafId);

    const success = points >= clearLine;
    let reward = 0;
    if (!hardMode) {
      if (points >= 18) reward = 100000;
      else if (points >= 12) reward = 60000;
      else if (points >= 7) reward = 30000;
    } else {
      if (points >= 19) reward = 120000;
      else if (points >= 13) reward = 70000;
      else if (points >= 8) reward = 40000;
    }

    AssetManager.playSE(success ? 'fanfare' : 'minus');
    showBanner(success ? `🎉 CLEAR! ${points}点！` : `タイムアップ ${points}点`, success ? '#34d399' : '#f87171');

    setTimeout(() => {
      onComplete({
        success,
        reward,
        score: points,
        message: `45秒で合計 ${points}点 獲得！（目標 ${clearLine}点）`
      });
    }, 1500);
  }

  function loop() {
    const now = Date.now();
    const remainMs = Math.max(0, LIMIT_MS - (now - gameStartMs));
    timerEl.textContent = `残り ${(remainMs / 1000).toFixed(1)}秒`;

    if (remainMs <= 0) {
      finishBaseball();
      return;
    }

    if (targetIdx >= 0) {
      const { p } = getBallPos(now);
      if (p > 1.22) {
        AssetManager.playSE('minus');
        showBanner('落下！1からやり直し！', '#f87171');
        targetIdx = -1;
        setTimeout(startFromPitcher, 420);
      }
    }

    ctx.clearRect(0, 0, W, H);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🤖', cpuX, GROUND_Y - 12);
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('ピッチャー', cpuX, GROUND_Y + 22);

    playerXs.forEach((px, i) => {
      const isBatter = (i === n - 1);
      const isTarget = (i === targetIdx);
      const zoneY = GROUND_Y - 56;

      ctx.save();
      ctx.strokeStyle = isTarget ? '#fde047' : 'rgba(255,255,255,0.55)';
      ctx.lineWidth = isTarget ? 5 : 2.5;
      ctx.beginPath();
      ctx.arc(px, zoneY, isBatter ? 24 : 22, 0, Math.PI * 2);
      ctx.stroke();

      if (isBatter && isTarget) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, zoneY, 10, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      if (swingAnim[i] > 0) swingAnim[i]--;
      const tool = isBatter ? '🏏' : TOOLS[i % TOOLS.length];
      ctx.save();
      ctx.translate(px, GROUND_Y - 20);
      ctx.font = 'bold 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isBatter ? '🧢' : '😀', 0, 0);

      ctx.save();
      ctx.translate(15, -10);
      ctx.rotate(swingAnim[i] > 0 ? -0.9 : 0.25);
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(tool, 0, 0);
      ctx.restore();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(members[i].name, 0, 42);
      ctx.restore();
    });

    const ballPos = getBallPos(now);
    if (ballPos.x > 0 && ballPos.x < W + 40) {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ballPos.x, ballPos.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    rafId = requestAnimationFrame(loop);
  }
};